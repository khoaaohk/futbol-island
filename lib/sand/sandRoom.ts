/**
 * SANDCASTLE "Hold the Line" (Dec 21 2026, `lag_sand`; plan: _recovery-nov20/SANDCASTLE-PLAN.md): the building view.
 *
 * Owner: it is NOT another place. The camera zooms in on the real stretch of beach at the castle spot and from then on the view
 * BEHAVES like a room: the island's frame loop, simulation and sound are paused (lib/videoPlayback holdIslandCover, the rooms'
 * mechanism; the HUD hides by the rooms' class), and this module alone draws: the frozen island scene (same renderer, a near far
 * plane, no shadow-map pass), then, over it, the plot: sand + water from the height-field sim (lib/sand/sandSim.ts) with its rim
 * fading into the island's own beach and sea (their two colours are read back from the island's frame on entry). Leaving zooms back
 * out to the island's untouched camera and resumes it: position, view and ride are exactly as they were.
 *
 * Heat / cost (docs/performance-guide.md): one sim step per 1/30 s at most 2 a frame, one field texture upload per step, 4 small
 * programs, ~8 draws + the frozen island; the sim sleeps when the sea is calm, the loop then drops to an ambient beat and stops after
 * IDLE_STOP_S without input or with the tab hidden. Nothing here runs or is loaded outside the view.
 *
 * Input (phone first): ONE finger always builds (the brush sits ahead of the finger so it is not hidden); TWO fingers = camera
 * (pinch zoom, drag to slide, twist to turn). Mouse: left builds, wheel zooms, right-drag slides, Q / E turn.
 */
import * as T from 'three';
import {holdIslandCover} from '@/lib/videoPlayback';
import {plainRender} from '@/lib/graphics/comicLook';
import {creditRun} from '@/lib/arcade/arcadeWallet';
import {groundAt,createSandSim,GRID_FINE,GRID_LIGHT,GRID_ULTRA,SAND_W,SAND_D,BEACH,GOAL,TOWER,WAVES,BUCKET,BUILD,CRUMBS,baseAt,type SandGrid,type SandSim,type SandSnapshot,type SandResult,type WallSize} from './sandSim';
import {loadSpot,saveSpot,clearSpot,applyPreset,coachLine,sandCoins,takePaidRun,type SandSpot,type CoachLine} from './sandSpots';
import {createSandDetail,pickDetailFormat,detailCaps,DETAIL_FINE,DETAIL_ULTRA,type SandDetail} from './sandDetail';
import {createSandSurface} from './sandSurface';
import {viewsFor,sandCamera} from './sandCamera';
import {SAND_VERT,SAND_FRAG,WATER_VERT,WATER_FRAG,OUTER_VERT,OUTER_FRAG,PROP_VERT,PROP_FRAG} from './sandShaders';

export type SandTool='tower'|'wall'|'dig'|'pile'|'smooth'|'flag';
export type SandView={phase:'in'|'play'|'out';tool:SandTool;size:WallSize;/** buckets of sand left */sand:number;waves:boolean;wave:number;
 canUndo:boolean;note:string|null;result:(CoachLine&{held:number;coins:number;clean:boolean})|null;title:string;place:string;lesson:string;mine:boolean};
export type SandRoomPorts={scene:T.Scene;renderer:T.WebGLRenderer;camera:T.PerspectiveCamera;spot:SandSpot;onClosed:()=>void};
/** The island's sea surface (lib/town/trainLayout.ts SEA_Y): the plot's sea at rest sits on it. */
const ISLAND_SEA_Y=-.43,STEP=1/30,IN_S=1.25,OUT_S=.9,IDLE_STOP_S=45,AMBIENT_MS=80,FINGER_AHEAD=38,UNDO_MAX=6;
export const FLAG_COLOURS=['#e5484d','#f5b83d','#3d7ef5','#2fa86a','#f08ac0','#f4f1e6'] as const;
const NOTE={sand:'Out of sand. Dig a moat to get more.',where:'Build on the dry sand, between the sea and your goal.',
 tower:'Tap the sand to stand a tower.',wall:'Drag to draw a wall. Start on a tower to link it.',dig:'Drag to dig a moat. You get the sand back.',
 pile:'Hold and drag to pile sand up.',smooth:'Drag to smooth the sand.',flag:'Tap a tower to change its flag.'} as const;

function mergeGeo(parts:{g:T.BufferGeometry;c:[number,number,number];m?:T.Matrix4}[]){
 const P:number[]=[],N:number[]=[],C:number[]=[];
 for(const {g,c,m} of parts){const q=g.index?g.toNonIndexed():g;if(m)q.applyMatrix4(m);const p=q.getAttribute('position'),n=q.getAttribute('normal');
  for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));N.push(n.getX(i),n.getY(i),n.getZ(i));C.push(c[0],c[1],c[2]);}if(q!==g)q.dispose();g.dispose();}
 const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(P,3));out.setAttribute('normal',new T.Float32BufferAttribute(N,3));out.setAttribute('color',new T.Float32BufferAttribute(C,3));return out;}
const at=(x:number,y:number,z:number)=>new T.Matrix4().makeTranslation(x,y,z);

export function createSandRoom(ports:SandRoomPorts){
 const {scene:island,renderer,spot}=ports,town=ports.camera;
 // ---- the sim: the finest grid this device steps comfortably (a 16-step timing with a wave running)
 const timeGrid=(g:SandGrid)=>{const s=createSandSim(g);s.startWaves();for(let i=0;i<24;i++)s.step(STEP);const t=performance.now();for(let i=0;i<16;i++)s.step(STEP);return (performance.now()-t)/16;};
 let grid:SandGrid=GRID_FINE,stepMs=timeGrid(GRID_FINE);
 try{const force=new URLSearchParams(window.location.search).get('sand_grid');
  if(force==='light'||(!force&&stepMs>3.2)){grid=GRID_LIGHT;stepMs=timeGrid(grid);}
  else if(force==='ultra'||(!force&&stepMs<1.1)){const u=timeGrid(GRID_ULTRA);if(force==='ultra'||u<2.6){grid=GRID_ULTRA;stepMs=u;}}}catch{/* no window: the default */}
 const sim:SandSim=createSandSim(grid);
 const {cols,rows}=grid,n=cols*rows;
 const coarse=(()=>{try{return matchMedia('(pointer:coarse)').matches;}catch{return false;}})();

 // ---- the plot's frame on the island: x along the shore, z inland, the sea at rest on the island's sea
 const ix=-spot.sx,iz=-spot.sz,ax=iz,az=-ix;
 const root=new T.Group();root.name='sand-plot';root.matrixAutoUpdate=false;
 root.matrix.makeBasis(new T.Vector3(ax,0,az),new T.Vector3(0,1,0),new T.Vector3(ix,0,iz)).setPosition(spot.x-ax*8-ix*9.5,ISLAND_SEA_Y-BEACH.sea,spot.z-az*8-iz*9.5);
 const view=new T.Scene();view.add(root);root.updateMatrixWorld(true);
 const toWorld=(v:T.Vector3)=>v.applyMatrix4(root.matrix),inv=root.matrix.clone().invert();

 // ---- the field texture (SAND-6, sandSurface.ts: the last two sim states blended for every drawn frame, and the foam the water carries)
 const floatOk=(()=>{try{return renderer.extensions.has('OES_texture_float_linear');}catch{return false;}})();
 // ---- SAND-2: the GPU detail layer (2-3 cm) on WebGL2 devices that do not need the light grid; `&sand_gpu=0|half|float` forces
 const gpuForce=(()=>{try{return new URLSearchParams(window.location.search).get('sand_gpu');}catch{return null;}})();
 const detailFormat=grid===GRID_LIGHT&&gpuForce!=='half'&&gpuForce!=='float'?null:(()=>{try{return pickDetailFormat(detailCaps(renderer.getContext()),gpuForce);}catch{return null;}})();
 const plainR=plainRender(renderer);
 const surf=createSandSurface({renderer,render:plainR,sim,floatOk,targets:(()=>{try{const c=detailCaps(renderer.getContext());return c.webgl2&&(c.colorHalf||c.colorFloat);}catch{return false;}})()}),field=surf.raw;
 let detail:SandDetail|null=null;
 if(detailFormat)try{detail=createSandDetail({renderer,render:plainR,sim,coarse:field,format:detailFormat,size:grid===GRID_ULTRA?DETAIL_ULTRA:DETAIL_FINE});sim.setHook(detail.hook);}catch(e){console.error('sand detail off',e);detail=null;}
 let mine=loadSpot(sim,spot);
 surf.push(0);

 // ---- materials (4 programs)
 const U={uField:{value:surf.field},uFoam:{value:surf.foam},uRaw:{value:field},uPlot:{value:new T.Vector2(SAND_W,SAND_D)},uEdge:{value:surf.edge},uDetail:{value:(detail?detail.texture:field) as T.Texture},uDCell:{value:detail?detail.cellF:sim.cell},uCell:{value:new T.Vector2(1/cols,1/rows)},uCellM:{value:sim.cell},uTime:{value:0},uSea:{value:BEACH.sea as number},uWetTo:{value:BEACH.sea+.05},uAppear:{value:0},
  uSandCol:{value:new T.Vector3(.93,.85,.66)},uSeaCol:{value:new T.Vector3(.16,.6,.74)},uSun:{value:new T.Vector3(-.52,.62,-.58).normalize()}};
 const mk=(vertexShader:string,fragmentShader:string,o:T.ShaderMaterialParameters={})=>new T.ShaderMaterial({uniforms:U,vertexShader,fragmentShader,toneMapped:false,...o});
 const DEF:T.ShaderMaterialParameters={defines:{...(detail?{DETAIL:''}:{}),...(surf.ok?{SURFACE:''}:{})}};
 const sandMat=mk(SAND_VERT,SAND_FRAG,DEF),waterMat=mk(WATER_VERT,WATER_FRAG,{...DEF,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),outerMat=mk(OUTER_VERT,OUTER_FRAG,{...DEF,transparent:true,depthWrite:false}),
  propMat=mk(PROP_VERT,PROP_FRAG,{vertexColors:true});
 // ---- meshes
 const plane=(sx:number,sz:number,x0:number,z0:number,w:number,d:number)=>{const g=new T.BufferGeometry(),pos=new Float32Array((sx+1)*(sz+1)*3),idx:number[]=[];
  for(let z=0;z<=sz;z++)for(let x=0;x<=sx;x++){const k=(z*(sx+1)+x)*3;pos[k]=x0+x/sx*w;pos[k+1]=0;pos[k+2]=z0+z/sz*d;}
  for(let z=0;z<sz;z++)for(let x=0;x<sx;x++){const a=z*(sx+1)+x,b=a+1,c=a+sx+1,e=c+1;idx.push(a,c,b,b,c,e);}
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(idx);return g;};
 const innerGeo=plane(cols-1,rows-1,0,0,SAND_W,SAND_D),outerGeo=plane(68,72,-9,-15,34,36);/* SAND-2: 0.5 m (a 1 m grid drew saw-teeth along the plot's sides) */
 // GPU tier: the sand mesh is finer than the sim (6.25 cm on phones, 4.2 cm on desktops; normals come from the 2-3 cm texture)
 const sandGeo=detail?(coarse?plane(255,191,0,0,SAND_W,SAND_D):plane(383,287,0,0,SAND_W,SAND_D)):innerGeo;
 const add=<M extends T.Object3D>(m:M,order=0)=>{m.frustumCulled=false;m.matrixAutoUpdate=false;m.renderOrder=order;root.add(m);return m;};
 const sandMesh=add(new T.Mesh(sandGeo,sandMat)),waterMesh=add(new T.Mesh(innerGeo,waterMat),1),outerMesh=add(new T.Mesh(outerGeo,outerMat),2);
 // towers: a tapered drum with battlements; flags: a pole and a pennant
 const SANDC:[number,number,number]=[1,1,1];
 const towerGeo=mergeGeo([{g:new T.CylinderGeometry(.4,.47,1,14,1,false),c:SANDC,m:at(0,.5,0)},
  ...Array.from({length:6},(_,i)=>({g:new T.BoxGeometry(.15,.13,.13),c:SANDC,m:new T.Matrix4().makeRotationY(i/6*Math.PI*2).multiply(at(0,1.06,.31))}))]);
 const MAXT=28,towersMesh=add(new T.InstancedMesh(towerGeo,propMat,MAXT));
 const pennant=new T.BufferGeometry();{const v=[0,.78,0, 0,.56,0, .36,.67,0, 0,.78,0, .36,.67,0, 0,.56,0];pennant.setAttribute('position',new T.Float32BufferAttribute(v,3));pennant.setAttribute('normal',new T.Float32BufferAttribute([0,.6,.8,0,.6,.8,0,.6,.8,0,.6,-.8,0,.6,-.8,0,.6,-.8],3));}
 const flagGeo=mergeGeo([{g:new T.BoxGeometry(.035,.8,.035),c:[.42,.3,.2],m:at(0,.4,0)},{g:pennant,c:[1,1,1]}]);
 const flagsMesh=add(new T.InstancedMesh(flagGeo,propMat,MAXT));
 // the goal and its ball
 const gy=groundAt(GOAL.x,GOAL.z),WH:[number,number,number]=[.98,.98,.96],bar=(w:number,h:number,d:number,x:number,y:number,z:number)=>({g:new T.BoxGeometry(w,h,d),c:WH,m:at(GOAL.x+x,gy+y,GOAL.z+z)});
 const ball=new T.IcosahedronGeometry(.17,2).toNonIndexed(),by=groundAt(GOAL.x,GOAL.z-.25)+.17;
 // SAND-2: a football's 12 dark patches (round the icosahedron's 12 corners); a contact shadow so it sits on the sand
 const shadowDisc=new T.CircleGeometry(.21,18).rotateX(-Math.PI/2);
 const goalGeo=mergeGeo([bar(.08,.86,.08,-.9,.43,.1),bar(.08,.86,.08,.9,.43,.1),bar(1.88,.08,.08,0,.86,.1),bar(.06,.06,.62,-.9,.04,.4),bar(.06,.06,.62,.9,.04,.4),bar(1.88,.06,.06,0,.04,.7),
  bar(.05,.05,.98,-.9,.45,.4),bar(.05,.05,.98,.9,.45,.4),bar(1.88,.05,.05,0,.45,.7),{g:shadowDisc,c:[.56,.48,.36],m:at(GOAL.x+.03,by-.165,GOAL.z-.22)},{g:ball,c:WH,m:at(GOAL.x,by,GOAL.z-.25)}]);
 {const c=goalGeo.getAttribute('color') as T.BufferAttribute,p=goalGeo.getAttribute('position') as T.BufferAttribute,start=c.count-ball.getAttribute('position').count,F=(1+Math.sqrt(5))/2;
  const corners=[[0,1,F],[0,1,-F],[0,-1,F],[0,-1,-F],[1,F,0],[1,-F,0],[-1,F,0],[-1,-F,0],[F,0,1],[F,0,-1],[-F,0,1],[-F,0,-1]].map(v=>new T.Vector3(...v).normalize()),q=new T.Vector3(),w3=new T.Vector3();
  for(let f=start;f<c.count;f+=3){q.set(0,0,0);for(let k=0;k<3;k++)q.add(w3.set(p.getX(f+k)-GOAL.x,p.getY(f+k)-by,p.getZ(f+k)-GOAL.z+.25));q.normalize();
   if(corners.some(v=>v.dot(q)>.955))for(let k=0;k<3;k++)c.setXYZ(f+k,.16,.2,.3);}}
 const goalMesh=add(new T.Mesh(goalGeo,propMat));
 const crumbMesh=add(new T.InstancedMesh(mergeGeo([{g:new T.IcosahedronGeometry(.032,0),c:SANDC}])/* SAND-2: soft lumps, not little cubes */,propMat,CRUMBS));crumbMesh.count=0;
 const ring=add(new T.Mesh(mergeGeo([{g:new T.RingGeometry(.86,1,28).rotateX(-Math.PI/2),c:[1,1,1]}]),propMat),3);ring.visible=false;
 const sandInst=new T.Color(),tmpM=new T.Matrix4(),tmpV=new T.Vector3(),tmpQ=new T.Quaternion(),tmpS=new T.Vector3(),tmpC=new T.Color();
 const fall=new Map<object,number>();// a tower that just fell: seconds since
 function syncTowers(dt:number){let k=0;
  for(const t of sim.towers){if(k>=MAXT)break;let s=1;
   if(!t.alive){const a=(fall.get(t)??0)+dt;fall.set(t,a);if(a>.45)continue;s=1-a/.45;}
   const hp=sim.towerHealth(t),top=t.g+t.h*Math.max(.35,hp),lean=(1-hp)*.5;
   tmpQ.setFromAxisAngle(tmpV.set(.6,0,.8).normalize(),lean*(t.x>GOAL.x?1:-1));tmpS.set(s,(top-t.g+.12)*s,s);tmpM.compose(tmpV.set(t.x,t.g-.12,t.z),tmpQ,tmpS);towersMesh.setMatrixAt(k,tmpM);towersMesh.setColorAt(k,sandInst);
   tmpS.set(s,s,s);tmpM.compose(tmpV.set(t.x,top-.02,t.z),tmpQ,tmpS);flagsMesh.setMatrixAt(k,tmpM);flagsMesh.setColorAt(k,tmpC.set(FLAG_COLOURS[t.flag%FLAG_COLOURS.length]));k++;}
  towersMesh.count=flagsMesh.count=k;towersMesh.instanceMatrix.needsUpdate=flagsMesh.instanceMatrix.needsUpdate=true;
  if(towersMesh.instanceColor)towersMesh.instanceColor.needsUpdate=true;if(flagsMesh.instanceColor)flagsMesh.instanceColor.needsUpdate=true;}
 // crumbs: grains thrown off where packed sand breaks
 const grains=Array.from({length:CRUMBS},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,life:0}));let seen=sim.crumbCount,liveGrains=0;
 function syncCrumbs(dt:number){
  while(seen<sim.crumbCount){const k=(seen%CRUMBS)*3,g=grains[seen%CRUMBS],a=seen*2.399;g.x=sim.crumbs[k];g.y=sim.crumbs[k+1]+.05;g.z=sim.crumbs[k+2];g.vx=Math.cos(a)*.5;g.vz=Math.sin(a)*.5;g.vy=1.1+(seen%3)*.3;g.life=.7;seen++;if(sim.crumbCount-seen>CRUMBS)seen=sim.crumbCount-CRUMBS;}
  let k=0;for(const g of grains){if(g.life<=0)continue;g.life-=dt;g.vy-=6*dt;g.x+=g.vx*dt;g.y+=g.vy*dt;g.z+=g.vz*dt;const s=Math.max(.2,g.life/.7);tmpS.set(s,s,s);tmpM.compose(tmpV.set(g.x,g.y,g.z),tmpQ.identity(),tmpS);crumbMesh.setMatrixAt(k,tmpM);crumbMesh.setColorAt(k,sandInst);k++;}
  liveGrains=k;crumbMesh.count=k;if(k){crumbMesh.instanceMatrix.needsUpdate=true;if(crumbMesh.instanceColor)crumbMesh.instanceColor.needsUpdate=true;}}

 // ---- the camera: an angled view over the plot; yaw / zoom / slide by two fingers
 const cam=town.clone();cam.matrixAutoUpdate=true;
 // SAND-2 (owner, with a reference picture): look from the SEA side towards the land, at an angle: beach top left, open water
 // right and bottom, the shoreline running diagonally, the castle in the middle; lower than before so towers show their sides
 // SAND-2 camera views (owner: a camera button): 1 the reference angle (beach top left, sea right), 2 its mirror (beach top right,
 // sea left), 3 from above (drawing shapes), 4 low and close from the land side, the waves coming at the castle. Turn / pinch limits
 // are centred on the current view; a change glides in 0.4 s (instant with reduced motion). The view always opens in view 1.
 // SAND-6: the poses and the framing live in sandCamera.ts (one set for wide screens, one for tall ones).
 let aspect=town.aspect,blend=0;const VIEWS=()=>viewsFor(aspect),V0=viewsFor(aspect)[0];
 let viewIdx=0,yawC:number=V0.yaw,glide:{from:{yaw:number;pitch:number;zoom:number;tx:number;tz:number};t:number}|null=null;
 const reduced=(()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches;}catch{return false;}})();
 const pose={...V0},from={p:town.position.clone(),q:town.quaternion.clone(),fov:town.fov,near:town.near,far:town.far},goalP=new T.Vector3(),goalQ=new T.Quaternion(),aim=new T.PerspectiveCamera();
 const eye:number[]=[];
 function target(){const fov=sandCamera(pose,aspect,eye),t=tmpV.set(eye[3],eye[4],eye[5]);aim.position.set(eye[0],eye[1],eye[2]);
  toWorld(aim.position);aim.up.set(0,1,0);aim.lookAt(toWorld(t.clone()));goalP.copy(aim.position);goalQ.copy(aim.quaternion);return fov;}
 function placeCamera(){const fov=target(),e=blend*blend*(3-2*blend);cam.position.lerpVectors(from.p,goalP,e);cam.quaternion.slerpQuaternions(from.q,goalQ,e);
  cam.fov=from.fov+(fov-from.fov)*e;cam.near=.5;cam.far=from.far+(140-from.far)*Math.min(1,e*3);cam.aspect=aspect;cam.updateProjectionMatrix();cam.updateMatrixWorld();}

 // ---- the HUD's view of things
 const listeners=new Set<()=>void>();
 let state:SandView={phase:'in',tool:'tower',size:'m',sand:Math.floor(sim.sand/BUCKET+1e-6),waves:false,wave:-1,canUndo:false,note:NOTE.tower,result:null,title:spot.title,place:spot.place,lesson:spot.lesson,mine};
 const set=(p:Partial<SandView>)=>{let ch=false;for(const k in p)if(!Object.is((state as Record<string,unknown>)[k],(p as Record<string,unknown>)[k])){ch=true;break;}if(!ch)return;state={...state,...p};listeners.forEach(f=>f());};
 let noteUntil=0;const say=(note:string,ms=2600)=>{noteUntil=performance.now()+ms;set({note});};

 // ---- undo + strokes
 const undo:SandSnapshot[]=[];let preWaves:SandSnapshot|null=null,dirty=false,dirtyEver=false;
 const pushUndo=()=>{undo.push(sim.snapshot());if(undo.length>UNDO_MAX)undo.shift();set({canUndo:true});};
 const dropUndo=()=>{undo.pop();set({canUndo:undo.length>0});};
 type Stroke={id:number;tool:SandTool;x:number;z:number;lx:number;lz:number;did:boolean;t0:number;touch:boolean;ok:boolean};
 let stroke:Stroke|null=null;const ray=new T.Raycaster(),ndc=new T.Vector2(),o=new T.Vector3(),d=new T.Vector3();
 /** Screen point -> plot metres on the sand (the ray against the height field, refined). */
 function pick(cx:number,cy:number):{x:number;z:number}|null{const r=el?.getBoundingClientRect();if(!r)return null;ndc.set((cx-r.left)/r.width*2-1,-((cy-r.top)/r.height*2-1));ray.setFromCamera(ndc,cam);
  o.copy(ray.ray.origin).applyMatrix4(inv);d.copy(ray.ray.direction).transformDirection(inv);if(d.y>-.05)return null;let y=.2,x=0,z=0;
  for(let i=0;i<5;i++){const t=(y-o.y)/d.y;x=o.x+d.x*t;z=o.z+d.z*t;if(x<0||x>SAND_W||z<0||z>SAND_D)break;const cx2=Math.min(cols-1,Math.floor(x/sim.cell)),cz2=Math.min(rows-1,Math.floor(z/sim.cell));y=sim.h[cz2*cols+cx2];}
  return {x,z};}
 const brushR=(tool:SandTool)=>tool==='tower'?TOWER.r:tool==='wall'?.24:tool==='flag'?.3:tool==='smooth'?.6:.42;
 function showRing(p:{x:number;z:number}|null,tool:SandTool){if(!p||p.x<0||p.x>SAND_W||p.z<0||p.z>SAND_D){ring.visible=false;return;}
  const r=brushR(tool),cx2=Math.min(cols-1,Math.floor(p.x/sim.cell)),cz2=Math.min(rows-1,Math.floor(p.z/sim.cell));ring.visible=true;ring.matrix.compose(tmpV.set(p.x,Math.max(sim.h[cz2*cols+cx2],sim.sea)+.06,p.z),tmpQ.identity(),tmpS.set(r,1,r));ring.matrixWorldNeedsUpdate=true;}
 const refused=(r:number|null,p:{x:number;z:number})=>{if(r!==null&&Number.isNaN(r)){say(NOTE.sand);return true;}if(r===null&&!sim.canAdd(p.x,p.z)){say(NOTE.where);return true;}return r===null;};
 function begin(id:number,cx:number,cy:number,touch:boolean){if(state.phase!=='play'||state.result)return;const p=pick(cx,cy-(touch?FINGER_AHEAD:0));if(!p)return;
  const tool=state.tool;pushUndo();stroke={id,tool,x:p.x,z:p.z,lx:p.x,lz:p.z,did:false,t0:performance.now(),touch,ok:true};
  if(tool==='wall'){const t=sim.snap(p.x,p.z,.75);if(t){stroke.lx=t.x;stroke.lz=t.z;}}
  showRing(p,tool);wake();}
 function move(cx:number,cy:number){const s=stroke;if(!s)return;const p=pick(cx,cy-(s.touch?FINGER_AHEAD:0));if(!p)return;s.x=p.x;s.z=p.z;showRing(p,s.tool);
  if(s.tool==='wall'&&s.ok&&Math.hypot(p.x-s.lx,p.z-s.lz)>=.22){const r=sim.wall(s.lx,s.lz,p.x,p.z,state.size);if(r!==null&&Number.isNaN(r)){say(NOTE.sand);s.ok=false;}else{if(r===null&&!sim.canAdd(p.x,p.z))say(NOTE.where,1600);if(r)s.did=true;s.lx=p.x;s.lz=p.z;}}
  wake();}
 function end(cancel=false){const s=stroke;if(!s)return;stroke=null;ring.visible=false;
  if(cancel){if(s.did){sim.restore(undo[undo.length-1]);}dropUndo();touched();return;}
  const p={x:s.x,z:s.z};
  if(s.tool==='tower'){const r=sim.tower(p.x,p.z,sim.towers.length%FLAG_COLOURS.length);if(!refused(r,p))s.did=true;}
  else if(s.tool==='wall'){if(s.ok){const t=sim.snap(p.x,p.z,.75);const ex=t?t.x:p.x,ez=t?t.z:p.z;if(Math.hypot(ex-s.lx,ez-s.lz)>.05){const r=sim.wall(s.lx,s.lz,ex,ez,state.size);if(r&&!Number.isNaN(r))s.did=true;else if(!s.did)refused(r,p);}}}
  else if(s.tool==='flag'){const t=sim.flagAt(p.x,p.z);if(t){t.flag=(t.flag+1)%FLAG_COLOURS.length;s.did=true;}}
  if(!s.did)dropUndo();touched();}
 /** dig / pile / smooth work while the finger is down, at the sim's beat */
 function hold(dt:number){const s=stroke;if(!s)return;
  if(s.tool==='dig'){if(sim.dig(s.x,s.z,.42,.85*dt))s.did=true;}
  else if(s.tool==='pile'){const r=sim.pile(s.x,s.z,.42,.55*dt);if(r!==null&&Number.isNaN(r)){if(performance.now()>noteUntil)say(NOTE.sand);}else if(r)s.did=true;else if(!sim.canAdd(s.x,s.z)&&performance.now()>noteUntil)say(NOTE.where,1600);}
  else if(s.tool==='smooth'){if(sim.smooth(s.x,s.z,.6,Math.min(1,9*dt))!==null)s.did=true;}}
 function touched(){dirty=true;set({sand:Math.floor(sim.sand/BUCKET+1e-6)});wake();}

 // ---- pointers: one builds, two move the camera
 let el:HTMLElement|null=null;const pts=new Map<number,{x:number;y:number}>();let pinch:{d:number;a:number;cx:number;cy:number}|null=null,pan:{x:number;y:number}|null=null;
 const two=()=>{const [a,b]=[...pts.values()];return {d:Math.hypot(a.x-b.x,a.y-b.y),a:Math.atan2(b.y-a.y,b.x-a.x),cx:(a.x+b.x)/2,cy:(a.y+b.y)/2};};
 function slide(dx:number,dy:number){const k=18*pose.zoom/Math.max(320,el?.clientHeight??700),c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);pose.tx=Math.max(2.5,Math.min(13.5,pose.tx-(dx*c+dy*s)*k));pose.tz=Math.max(4,Math.min(11.5,pose.tz-(dy*c-dx*s)*k*1.3));}
 const down=(e:PointerEvent)=>{if(e.pointerType==='mouse'&&e.button===2){pan={x:e.clientX,y:e.clientY};el?.setPointerCapture(e.pointerId);return;}if(e.pointerType==='mouse'&&e.button!==0)return;
  pts.set(e.pointerId,{x:e.clientX,y:e.clientY});try{el?.setPointerCapture(e.pointerId);}catch{/* a synthetic pointer */}
  if(pts.size===1)begin(e.pointerId,e.clientX,e.clientY,e.pointerType!=='mouse');
  else if(pts.size===2){if(stroke)end(performance.now()-stroke.t0<320||!stroke.did);pinch=two();}wake();e.preventDefault();};
 const moved=(e:PointerEvent)=>{if(pan){slide(e.clientX-pan.x,e.clientY-pan.y);pan={x:e.clientX,y:e.clientY};wake();return;}const p=pts.get(e.pointerId);if(!p)return;p.x=e.clientX;p.y=e.clientY;
  if(pts.size>=2&&pinch){const t=two();pose.zoom=Math.max(.42,Math.min(1.7,pose.zoom*pinch.d/Math.max(20,t.d)));let da=t.a-pinch.a;if(da>Math.PI)da-=2*Math.PI;if(da<-Math.PI)da+=2*Math.PI;pose.yaw=Math.max(yawC-.7,Math.min(yawC+.7,pose.yaw-da));slide(t.cx-pinch.cx,t.cy-pinch.cy);pinch=t;wake();}
  else if(stroke&&stroke.id===e.pointerId)move(e.clientX,e.clientY);};
 const up=(e:PointerEvent)=>{if(pan){pan=null;return;}if(!pts.delete(e.pointerId))return;if(pts.size<2)pinch=null;if(stroke&&stroke.id===e.pointerId)end(e.type==='pointercancel');wake();};
 const wheel=(e:WheelEvent)=>{pose.zoom=Math.max(.42,Math.min(1.7,pose.zoom*Math.exp(e.deltaY*.0012)));e.preventDefault();wake();};
 const menu=(e:Event)=>e.preventDefault();
 const TOOL_KEYS:SandTool[]=['tower','wall','dig','pile','smooth','flag'];
 const key=(e:KeyboardEvent)=>{if(state.phase!=='play'||e.metaKey||e.ctrlKey||e.altKey)return;const k=e.key.toLowerCase();
  if(k==='q'||k==='e'){pose.yaw=Math.max(yawC-.7,Math.min(yawC+.7,pose.yaw+(k==='q'?.2:-.2)));wake();}
  else if(k>='1'&&k<='6')api.setTool(TOOL_KEYS[+k-1]);else if(k==='z')api.undo();else if(k===' '){e.preventDefault();if(state.waves)api.stopWaves();else api.startWaves();}else if(k==='escape')api.exit();};
 const resize=()=>{const c=renderer.domElement;aspect=(c.clientWidth||1)/(c.clientHeight||1);wake();};
 const vis=()=>{if(!document.hidden)wake();};

 // ---- the loop
 let hideCss:HTMLStyleElement|null=null;
 let frame=0,last=0,acc=0,slot=0,idle=0,time=0,disposed=false,cover:(()=>void)|null=null,shadowAuto=true,wetTo=BEACH.sea+.05,outT=0,appliedState=false;
 const gaps=new Float32Array(900);let gapN=0;
 const stats={islandDraws:0,frames:0,simSteps:0,workMs:0,workMax:0,gapMax:0,calls:0,tris:0,islandCalls:0,asleepFrames:0};
 // SAND-6: drawn at the screen's 60 (the sim's two states are blended, so 30 steps a second do not show); 30 on the light grid, and for
 // the rest of the visit on a device that does not keep up
 let frameMs=coarse&&grid===GRID_LIGHT?33:16,slowT=0,slowN=0;
 const keep={tone:renderer.toneMapping,auto:renderer.autoClear};
 // The island behind the plot is frozen, so its picture only changes when this camera moves: while the camera is still the island is
 // NOT drawn again: its last frame is kept in a texture (one copy when the camera stops) and laid down as one quad.
 const bgMat=new T.ShaderMaterial({uniforms:{t:{value:null as T.Texture|null}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D t;varying vec2 v;void main(){gl_FragColor=vec4(texture2D(t,v).rgb,1.);}',depthTest:false,depthWrite:false,toneMapped:false});
 const bgScene=new T.Scene(),bgCam=new T.OrthographicCamera(-1,1,1,-1,0,1),bgQuad=new T.Mesh(new T.PlaneGeometry(2,2),bgMat);bgQuad.frustumCulled=false;bgScene.add(bgQuad);
 let bg:T.FramebufferTexture|null=null,bgKey='',camKey='',still=0;const zero=new T.Vector2(0,0);
 const plain=plainR;/* the comic look wraps renderer.render (lib/graphics/comicLook.ts): the island draws through it, the plot straight onto the canvas after it */
 function draw(){
  const gl=renderer.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,key=`${pose.yaw},${pose.pitch},${pose.zoom},${pose.tx},${pose.tz},${aspect},${blend},${W},${H}`;
  if(key!==camKey){camKey=key;still=0;}else still++;
  renderer.setRenderTarget(null);renderer.autoClear=true;
  if(still>=2&&bg&&bgKey===key){plain(bgScene,bgCam);stats.islandCalls=0;}
  else{renderer.render(island,cam);stats.islandCalls=renderer.info.render.calls;stats.islandDraws++;
   if(still>=1){try{renderer.setRenderTarget(null);if(!bg||bg.image.width!==W||bg.image.height!==H){bg?.dispose();bg=new T.FramebufferTexture(W,H);bg.minFilter=bg.magFilter=T.NearestFilter;bgMat.uniforms.t.value=bg;}renderer.copyFramebufferToTexture(bg,zero);bgKey=key;}catch{bgKey='';}}}
  const tone=renderer.toneMapping;renderer.toneMapping=T.NoToneMapping;renderer.autoClear=false;renderer.clearDepth();
  try{plain(view,cam);}finally{renderer.toneMapping=tone;renderer.autoClear=keep.auto;}
  stats.calls=renderer.info.render.calls;stats.tris=renderer.info.render.triangles;}
 function tick(now:number){frame=0;if(disposed)return;
  const live=!sim.asleep||!!stroke||!!glide||blend<1||state.phase!=='play'||liveGrains>0||pinch!==null||pan!==null;
  const interval=live?frameMs:AMBIENT_MS;if(now-slot<interval-2){frame=requestAnimationFrame(tick);return;}
  const gap=last?now-last:0,dt=Math.min(.1,gap/1000);if(last&&live){if(gap>stats.gapMax)stats.gapMax=gap;gaps[gapN++%gaps.length]=gap;
   if(coarse&&frameMs<33&&state.phase==='play'){slowT+=Math.min(gap,80);if(++slowN>=150){if(slowT/slowN>21)frameMs=33;slowT=slowN=0;}}}last=now;slot=now;const t0=performance.now();
  time+=dt;U.uTime.value=time;
  if(state.phase==='in'){blend=Math.min(1,blend+dt/IN_S);U.uAppear.value=Math.min(1,blend*1.8);if(blend>=1){set({phase:'play'});noteUntil=performance.now()+4000;}}
  else if(state.phase==='out'){outT+=dt;blend=Math.max(0,1-outT/OUT_S);U.uAppear.value=Math.min(1,blend*1.6);if(blend<=0){close();return;}}
  // the sim: at most 2 steps a frame
  acc=Math.min(acc+dt,STEP*2);let stepped=false;
  let simDt=0;while(acc>=STEP){acc-=STEP;hold(STEP);if(sim.step(STEP)){stepped=true;stats.simSteps++;simDt+=STEP;}else if(stroke)stepped=true;}
  if(stroke&&(stroke.tool==='dig'||stroke.tool==='pile'||stroke.tool==='smooth')&&stroke.did)touchedSoft();
  if(stepped||dirty){surf.push(simDt);dirty=false;syncTowers(dt);}else if(fall.size)syncTowers(dt);
  if(detail){detail.flush(simDt);U.uDetail.value=detail.texture;}
  surf.frame(acc,dt);U.uField.value=surf.field;U.uFoam.value=surf.foam;
  syncCrumbs(dt);
  U.uSea.value+=(sim.sea-U.uSea.value)*Math.min(1,dt*4);wetTo=Math.max(sim.sea+.04,wetTo-dt*.012);U.uWetTo.value=wetTo;
  // waves: the HUD's counters, the result
  if(sim.waves){if(state.wave!==sim.wave)set({wave:sim.wave,waves:true});}
  else if(state.waves){const r=sim.result;if(r)finish(r);else set({waves:false,wave:-1});}
  if(state.note&&state.phase==='play'&&performance.now()>noteUntil&&state.note!==NOTE[state.tool])set({note:NOTE[state.tool]});
  if(glide){glide.t=Math.min(1,glide.t+dt/.4);const v=VIEWS()[viewIdx],e=glide.t*glide.t*(3-2*glide.t),f=glide.from;
   pose.yaw=f.yaw+(v.yaw-f.yaw)*e;pose.pitch=f.pitch+(v.pitch-f.pitch)*e;pose.zoom=f.zoom+(v.zoom-f.zoom)*e;pose.tx=f.tx+(v.tx-f.tx)*e;pose.tz=f.tz+(v.tz-f.tz)*e;if(glide.t>=1)glide=null;}
  placeCamera();draw();
  const w=performance.now()-t0;stats.frames++;stats.workMs+=w;if(w>stats.workMax&&stats.frames>3)stats.workMax=w;
  if(live)idle=0;else{idle+=dt;stats.asleepFrames++;}
  if(!live&&(idle>IDLE_STOP_S||document.hidden)){last=0;return;}// stopped: an input wakes it
  frame=requestAnimationFrame(tick);}
 let softAt=0;function touchedSoft(){const t=performance.now();if(t-softAt>120){softAt=t;set({sand:Math.floor(sim.sand/BUCKET+1e-6)});}dirty=true;}
 function wake(){idle=0;if(!frame&&!disposed&&!document.hidden){last=0;slot=0;frame=requestAnimationFrame(tick);}}

 function finish(r:SandResult){const line=coachLine(r);let coins=0;
  try{if(sandCoins(r)>0){const d=new Date(),day=`${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;if(takePaidRun(day)){coins=sandCoins(r);void creditRun(`sand:${Date.now().toString(36)}`,'island',coins,`Sand castle · held ${r.held} of ${WAVES.length} waves`);}}}catch{/* no wallet: no coins */}
  saveSpot(sim,spot,r.held);mine=true;set({waves:false,wave:-1,result:{...line,held:r.held,coins,clean:r.conceded===null},mine:true});}
 /** The island's own displayed sand and sea colours at this beach: the plot is drawn in them, so its rim disappears into the island. */
 function sampleIsland(){try{const gl=renderer.getContext(),px=new Uint8Array(4),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;
   const save={b:blend};blend=1;placeCamera();renderer.setRenderTarget(null);renderer.autoClear=true;renderer.render(island,cam);
   renderer.setRenderTarget(null);const read=(pts2:[number,number][])=>{const got:number[][]=[];for(const [x,z] of pts2){tmpV.set(x,z<0?BEACH.sea:baseAt(Math.min(12,z)),z);toWorld(tmpV).project(cam);if(Math.abs(tmpV.x)>.98||Math.abs(tmpV.y)>.98)continue;
      gl.readPixels(Math.round((tmpV.x*.5+.5)*W),Math.round((tmpV.y*.5+.5)*H),1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);if(px[3]>0)got.push([px[0]/255,px[1]/255,px[2]/255]);}
    got.sort((a,b)=>(a[0]+a[1]+a[2])-(b[0]+b[1]+b[2]));return got.length?got[got.length>>1]:null;};
   const s=read([[2.5,11.2],[13.5,11.2],[1.2,9.5],[14.8,9.5],[8,11.7],[4,10.6],[12,10.6]]),w=read([[8,-7],[2,-8],[14,-8],[5,-10],[11,-10],[8,-4.5]]);
   // only believable colours are taken (a prop or a person under a sample point would tint the whole beach)
   if(s&&s[0]>.55&&s[0]>=s[2])U.uSandCol.value.set(s[0],s[1],s[2]);if(w&&w[2]>w[0]+.08)U.uSeaCol.value.set(w[0],w[1],w[2]);
   blend=save.b;}catch{/* keep the defaults */}
  const c=U.uSandCol.value;sandInst.setRGB(c.x*1.03,c.y*.97,c.z*.88);}
 function close(){if(disposed)return;disposed=true;cancelAnimationFrame(frame);frame=0;
  el?.removeEventListener('pointerdown',down);el?.removeEventListener('pointermove',moved);el?.removeEventListener('pointerup',up);el?.removeEventListener('pointercancel',up);el?.removeEventListener('wheel',wheel);el?.removeEventListener('contextmenu',menu);
  window.removeEventListener('keydown',key);window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',vis);
  detail?.dispose();sim.setHook(null);for(const g of [sandGeo,innerGeo,outerGeo,towerGeo,flagGeo,goalGeo,crumbMesh.geometry,ring.geometry])g.dispose();for(const m of [sandMat,waterMat,outerMat,propMat,bgMat])m.dispose();surf.dispose();bg?.dispose();bgQuad.geometry.dispose();
  if(appliedState){renderer.shadowMap.autoUpdate=shadowAuto;renderer.toneMapping=keep.tone;renderer.autoClear=keep.auto;}
  document.querySelector('.town-app')?.classList.remove('room-inpage-inside');hideCss?.remove();
  const c=cover;cover=null;c?.();/* the island's loop and sound come back; its camera never moved */
  delete (window as unknown as {__sand?:unknown}).__sand;ports.onClosed();}

 const api={
  get view(){return state;},subscribe(f:()=>void){listeners.add(f);return()=>{listeners.delete(f);};},
  /** The island pauses and the camera starts its move in. */
  open(){cover=holdIslandCover();document.querySelector('.town-app')?.classList.add('room-inpage-inside');
   // the rooms' class hides the island HUD by visibility; a few of its children set their own (the minimap's arrow): they go too
   hideCss=document.createElement('style');hideCss.textContent='.town-app.room-inpage-inside>:not(.town-scene):not([data-room-layer]) *{visibility:hidden!important}';document.head.appendChild(hideCss);shadowAuto=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;appliedState=true;
   aspect=town.aspect;sampleIsland();syncTowers(0);window.addEventListener('keydown',key);window.addEventListener('resize',resize);document.addEventListener('visibilitychange',vis);wake();},
  /** The HUD's input surface. */
  attach(node:HTMLElement|null){if(el===node)return;el=node;if(!node)return;node.addEventListener('pointerdown',down);node.addEventListener('pointermove',moved);node.addEventListener('pointerup',up);node.addEventListener('pointercancel',up);node.addEventListener('wheel',wheel,{passive:false});node.addEventListener('contextmenu',menu);},
  setTool(tool:SandTool){if(stroke)end(true);noteUntil=0;set({tool,note:NOTE[tool]});},
  setSize(size:WallSize){set({size});},
  /** SAND-2: the camera button: the next of the 4 views (a stroke in progress ends normally first). Returns the view (0..3). */
  nextView(){if(stroke)end();const vs=VIEWS();viewIdx=(viewIdx+1)%vs.length;const v=vs[viewIdx];yawC=v.yaw;
   // turn the short way round
   let fy=pose.yaw;while(fy-v.yaw>Math.PI)fy-=2*Math.PI;while(v.yaw-fy>Math.PI)fy+=2*Math.PI;pose.yaw=fy;
   if(reduced){Object.assign(pose,{yaw:v.yaw,pitch:v.pitch,zoom:v.zoom,tx:v.tx,tz:v.tz});glide=null;}else glide={from:{yaw:pose.yaw,pitch:pose.pitch,zoom:pose.zoom,tx:pose.tx,tz:pose.tz},t:0};
   wake();return viewIdx;},
  get viewIndex(){return viewIdx;},
  undo(){if(stroke||!undo.length||sim.waves)return;sim.restore(undo.pop()!);fall.clear();set({canUndo:undo.length>0});touched();},
  startWaves(){if(state.phase!=='play'||sim.waves||state.result)return;if(stroke)end();preWaves=sim.snapshot();undo.length=0;sim.startWaves();wetTo=BEACH.sea+.05;set({waves:true,wave:0,canUndo:false,note:null});wake();},
  stopWaves(){if(!sim.waves)return;sim.stopWaves();set({waves:false,wave:-1,note:NOTE[state.tool]});wake();},
  /** After a result: your castle as it was before the waves, or keep what the sea left. */
  again(){if(preWaves){sim.restore(preWaves);fall.clear();}sim.clearResult();set({result:null,note:NOTE[state.tool]});touched();},
  keep(){sim.clearResult();preWaves=null;set({result:null,note:NOTE[state.tool]});wake();},
  /** The coach's shape back (your castle at this spot is dropped). */
  coach(){if(sim.waves)return;pushUndo();applyPreset(sim,spot.preset);fall.clear();clearSpot(spot);mine=false;set({mine:false,result:null});touched();},
  exit(){if(state.phase==='out')return;if(stroke)end(true);if(sim.waves)sim.stopWaves();if(mine||undo.length||dirtyEver)saveSpot(sim,spot);ring.visible=false;outT=0;from.p.copy(town.position);from.q.copy(town.quaternion);set({phase:'out',result:null,note:null});wake();},
  /** Measurements (the probes): grid, step cost, frame work, draws. */
  get stats(){const g=Array.from(gaps.subarray(0,Math.min(gapN,gaps.length))).sort((a,b)=>a-b);return {...stats,gapAvg:g.length?+(g.reduce((a,b)=>a+b,0)/g.length).toFixed(1):0,gapP95:g.length?+g[Math.floor(g.length*.95)].toFixed(1):0,over50:g.filter(x=>x>50).length,gapN:g.length,grid:`${cols}x${rows}`,stepMs:+stepMs.toFixed(2),avgWorkMs:stats.frames?+(stats.workMs/stats.frames).toFixed(2):0,asleep:sim.asleep,sand:sim.sand,towers:sim.towers.filter(t=>t.alive).length,wave:sim.wave,float:floatOk,detail:detail?{...detail.stats,grid:`${detail.cols}x${detail.rows}`}:null,sandCol:U.uSandCol.value.toArray(),seaCol:U.uSeaCol.value.toArray()};},
  /** Plot metres -> client px (the probes drive real touches with it). */
  screenOf(x:number,z:number){const r=el?.getBoundingClientRect();if(!r)return null;const cx=Math.min(cols-1,Math.max(0,Math.floor(x/sim.cell))),cz=Math.min(rows-1,Math.max(0,Math.floor(z/sim.cell)));tmpV.set(x,sim.h[cz*cols+cx],z);toWorld(tmpV).project(cam);return {x:r.left+(tmpV.x*.5+.5)*r.width,y:r.top+(1-(tmpV.y*.5+.5))*r.height};},
  /** SAND-2 probes: the GPU detail layer's sample (null on the CPU-only tier) */detailProbe(){return detail?detail.probe():null;},
  resetStats(){gapN=0;stats.frames=0;stats.workMs=0;stats.workMax=0;stats.gapMax=0;stats.simSteps=0;stats.asleepFrames=0;},
  sim,
 };
 listeners.add(()=>{if(state.canUndo)dirtyEver=true;});
 (window as unknown as {__sand?:unknown}).__sand=api;
 return api;
}
export type SandRoom=ReturnType<typeof createSandRoom>;
