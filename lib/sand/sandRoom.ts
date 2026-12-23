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
 * programs, ~8 draws + the frozen island. SAND-3: the waves never end (owner), so the sim works for as long as the view is open; it
 * stops with the tab hidden and when the view closes. Nothing here runs or is loaded outside the view.
 *
 * Input (phone first): ONE finger always builds (the brush sits ahead of the finger so it is not hidden); TWO fingers = camera
 * (pinch zoom, drag to slide, twist to turn). Mouse: left builds, wheel zooms, right-drag slides, Q / E turn.
 */
import * as T from 'three';
import {rippleTile} from './beachLook';
import {createProbe,islandSun,type RGB} from './sandLight';/* SAND-20 */
import {holdIslandCover} from '@/lib/videoPlayback';
import {plainRender,plainCompile,islandSunOffset} from '@/lib/graphics/comicLook';
import {SAND_W,SAND_D,BEACH,GOAL,goalHome,TOWER,TOWER_IN,SMALL_TOWER,towerSize,towerLift,flagSize,wallEdge,CRUMBS,standingLines,WALL_FRONT,type SandReport,type SandSim,type SandTower,type WallSize} from './sandSim';
import {fresh,seen as hintSeen,type SandSpot} from './sandSpots';
import {createClassicEngine,type SandEngine,type SandEngineCtx,type SandObstacle} from './sandEngine';/* SAND-9 */
import {createSandSound,type SandSoundSim} from './sandSound';/* SAND-8 */
import {createSandProps} from './sandProps';import {createHeldTools,TOOL_SHADE_VERT,TOOL_SHADE_FRAG} from './sandTools';import {createWallGhost} from './sandGhost';
import {createSandGrab,type DrawnFlag} from './sandGrab';/* SAND-10 */
import {sentWave,CHARGE_S} from './sandSea';
import {standingOn,hidePeople} from './sandStanding';
import {createDress,dressFor} from './sandDressRoom';
import {openShore} from './sandPhysicsCore';
import {foamSteps} from './sandFoam';import {atOnce,slowly,type SandSteps,type SandStep} from './sandSteps';
import {sandCamera} from './sandCamera';
import {createSandShade} from './sandShade';
import {SAND_VERT,SAND_FRAG,WATER_VERT,WATER_FRAG,OUTER_VERT,OUTER_FRAG,DRUM_VERT,TOWER_VERT,TOWER_FRAG,PROP_VERT,PROP_FRAG} from './sandShaders';

/** The way to the island's sun in plot axes (x along the shore, z inland). */
const sunHere=(s:SandSpot)=>{const [x,y,z]=islandSunOffset();return new T.Vector3(z*s.sx-x*s.sz,y,-x*s.sx-z*s.sz).normalize();};
export type SandTool='tower'|'wall'|'dig'|'pile'|'smooth'|'flag';
/** SAND-24 (owner, Dec 22): every tool makes two things. 0 = the first, plain one. */
export type SandChoice=0|1;export type SandKit='wall'|'tower'|'dig'|'pile'|'smooth';
/** what was chosen last, kept while the page is open */
const kept:Record<SandKit,SandChoice>={wall:0,tower:0,dig:0,pile:0,smooth:0};
export type SandView={phase:'in'|'play'|'out';tool:SandTool;/** what each tool makes now, and whose two pictures are open */choice:Readonly<Record<SandKit,SandChoice>>;pair:SandKit|null;size:WallSize;canUndo:boolean;/** the Wave button: being held */charging:boolean;/** resting for this many seconds (0 = ready) */rest:number;/** first visit: the Hold bubble */holdHint:boolean;/** after the first giant wave: point at Undo */undoHint:boolean;/** first visit: the hand that draws a wall, until the first touch */hand:boolean;title:string;/** SAND-10: a flag is in the hand: the bin shows (`hot` = the flag is over it) */bin:{hot:boolean;colour:string}|null};
/** What the player just did to the castle (undo and reset change it too). */
export type SandBuilt=SandTool|'undo'|'reset'|/** SAND-10: the goal, the ball or a flag was moved */'move';
export type SandRoomPorts={/** the player and company (hidden while the room is open) */people?:()=>T.Object3D[];scene:T.Scene;renderer:T.WebGLRenderer;camera:T.PerspectiveCamera;spot:SandSpot;onClosed:()=>void;/** SAND-9: another engine (null from it = this device cannot run it) and what stands on the beach there */engine?:(c:SandEngineCtx)=>SandEngine|null|SandSteps<SandEngine|null>;obstacles?:readonly SandObstacle[]};
/** The island's sea surface (lib/town/trainLayout.ts SEA_Y): the plot's sea at rest sits on it. */
const ISLAND_SEA_Y=-.43,IN_S=1.25,OUT_S=.9,IDLE_STOP_S=45,AMBIENT_MS=80,FINGER_AHEAD=28/* SAND-4: 38 felt loose; at 28 the ring still shows past a fingertip */;
export const FLAG_COLOURS=['#e5484d','#f5b83d','#3d7ef5','#2fa86a','#f08ac0','#f4f1e6'] as const;
function mergeGeo(parts:{g:T.BufferGeometry;c:[number,number,number];m?:T.Matrix4}[]){
 const P:number[]=[],N:number[]=[],C:number[]=[];
 for(const {g,c,m} of parts){const q=g.index?g.toNonIndexed():g;if(m)q.applyMatrix4(m);const p=q.getAttribute('position'),n=q.getAttribute('normal');
  for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));N.push(n.getX(i),n.getY(i),n.getZ(i));C.push(c[0],c[1],c[2]);}if(q!==g)q.dispose();g.dispose();}
 const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(P,3));out.setAttribute('normal',new T.Float32BufferAttribute(N,3));out.setAttribute('color',new T.Float32BufferAttribute(C,3));return out;}
const at=(x:number,y:number,z:number)=>new T.Matrix4().makeTranslation(x,y,z);

export const createSandRoom=(ports:SandRoomPorts)=>atOnce(sandRoomSteps(ports));
/** The room a little at a time while the island plays on (sandSteps.ts); null = `wanted` said no on the way. `?sand_at_once=1` = in one go, as before. */
export async function sandRoomSoon(ports:SandRoomPorts,wanted:()=>boolean,/** makes a program in an island frame (sandIsland.ts) */beside?:(o:T.Object3D)=>Promise<void>):Promise<SandRoom|null>{
 if(/[?&]sand_at_once=1/.test(location.search))return createSandRoom(ports);
 const r=ports.renderer,cam=new T.OrthographicCamera(-1,1,1,-1,0,1),geo=new T.PlaneGeometry(2,2),compile=plainCompile(r);
 return slowly(sandRoomSteps(ports),{wanted,beside,/* asked for as it is drawn (draw(): no tone curve), else a second program is made in the first picture */compile(o,c,s){const tone=r.toneMapping;r.toneMapping=T.NoToneMapping;try{compile(o,c,s);}finally{r.toneMapping=tone;}},target:t=>r.setRenderTarget(t),
  carry(mats){const scene=new T.Scene();for(const m of mats)scene.add(new T.Mesh(geo,m));return {scene,cam};},
  programs(m){const q=r.properties.get(m) as {programs?:Map<string,{isReady():boolean;getUniforms():unknown;getAttributes():unknown}>};return q.programs?.values()??[];}});}
export function* sandRoomSteps(ports:SandRoomPorts){
 const {scene:island,renderer,spot}=ports,town=ports.camera;
 const coarse=(()=>{try{return matchMedia('(pointer:coarse)').matches;}catch{return false;}})();

 // ---- the plot's frame on the island: x along the shore, z inland, the sea at rest on the island's sea
 const ix=-spot.sx,iz=-spot.sz,ax=iz,az=-ix;
 const root=new T.Group();root.name='sand-plot';root.matrixAutoUpdate=false;
 root.matrix.makeBasis(new T.Vector3(ax,0,az),new T.Vector3(0,1,0),new T.Vector3(ix,0,iz)).setPosition(spot.x-ax*8-ix*9.5,ISLAND_SEA_Y-BEACH.sea,spot.z-az*8-iz*9.5);
 const view=new T.Scene();view.add(root);root.updateMatrixWorld(true);
 const toWorld=(v:T.Vector3)=>v.applyMatrix4(root.matrix),inv=root.matrix.clone().invert();

 // ---- SAND-9: what moves the sand and the water (sandEngine.ts): the classic 16 x 12 m plot, or the wide GPU simulation
 const plainR=plainRender(renderer),engineCtx={renderer,render:plainR,spot,coarse,aspect:town.aspect,obstacles:ports.obstacles,...dressFor(spot,town.aspect<1)/* SAND-13: the beach's own stones */};
 /* SAND-14: this beach's own coast and sea */let shore=openShore(ports.engine&&!spot.bar?spot:null),made:SandEngine|null=null;if(ports.engine)try{const e=ports.engine(engineCtx);made=e&&'next' in e?yield* e:e;}catch(e){console.error('sand engine off',e);}if(!made)shore=openShore(null);
 const eng:SandEngine=made??createClassicEngine(engineCtx),sim=eng.play,plan=eng.plan,A=eng.area,AX=A.x0+A.w,AZ=A.z0+A.d;
 const sound=createSandSound();/* SAND-8: the sea and the sand; sound.frame in tick follows the sim's waves, falling towers and the stroke */
 const heardSim:SandSoundSim={under:eng.under,towers:sim.towers,get crumbCount(){return sim.crumbCount;},get seaTime(){return sim.seaTime;},get seaState(){return sim.seaState;}};

 // ---- materials (5 programs)
 yield;const froth=yield* foamSteps(renderer,plainR);/* SAND-6 */
 const U={...eng.uniforms,uShore:{value:[0,4,8].map(i=>new T.Vector4(shore[i],shore[i+1],shore[i+2],shore[i+3]))},uLace:{value:froth.texture},uEye:{value:new T.Vector3()},uToPlot:{value:inv},uProp:{value:0},uPlot:{value:new T.Vector2(SAND_W,SAND_D)},/* the Wave button is held: the far sea gathers */uSwell:{value:0},/* tall screens: plain sand covers the umbrellas, chairs and rails behind the plot (owner: only the castle) */uAlone:{value:0},uTime:{value:0},uSea:{value:BEACH.sea as number},uWetTo:{value:BEACH.sea+.05},uAppear:{value:0},
  uSandCol:{value:new T.Vector3(.93,.85,.66)},uSeaCol:{value:new T.Vector3(.564,.719,.743)},uDeepCol:{value:new T.Vector3(.557,.714,.745)},uLight:{value:new T.Vector3(1,1,1)},/* SAND-20: see beachLook.ts, sandLight.ts */uPlace:{value:new T.Vector4(spot.x-ax*8-ix*9.5,spot.z-az*8-iz*9.5,ax,az)},uRipple:{value:rippleTile()},uShadeK:{value:new T.Vector3(.69,.68,.78)},uDim:{value:new T.Vector3(.6,.6,.72)},uSky:{value:new T.Vector3(.7,.87,.95)},uDay:{value:1},/* Dec 22: the island's own sun, turned into this plot's axes: light and shadows fall as they do on the island (it was one fixed sun over the sea) */uSun:{value:sunHere(spot)}};
 const mk=(vertexShader:string,fragmentShader:string,o:T.ShaderMaterialParameters={})=>new T.ShaderMaterial({uniforms:U,vertexShader,fragmentShader,toneMapped:false,...o});
 /* SAND-4: the shadows' texture; `goalAt` = where the goal stands */const goalAt=new T.Vector2(GOAL.x,goalHome(!!spot.bar).z),shade='SURFACE' in eng.defines?createSandShade({renderer,render:plainR,uniforms:Object.assign(U,{uGoalAt:{value:goalAt},uShade:{value:null as T.Texture|null}}),defines:eng.defines,w:A.w,d:A.d,coarse}):null;let shadeDue=true;
 if(shade)(U as unknown as {uShade:T.IUniform}).uShade.value=shade.texture;
 const DEF:T.ShaderMaterialParameters={defines:{...eng.defines,...(shade?{BAKED:''}:{})}};
 const sandMat=mk(SAND_VERT,SAND_FRAG,DEF),waterMat=mk(WATER_VERT,WATER_FRAG,{...DEF,transparent:'PHYS' in eng.defines,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),outerMat=mk(OUTER_VERT,OUTER_FRAG,{...DEF,transparent:true,depthWrite:false}),
  towerMat=eng.kind==='physics'?mk(TOWER_VERT,TOWER_FRAG,{...DEF,defines:eng.defines})/* SAND-9: the drum follows the sand */:mk(DRUM_VERT,TOWER_FRAG,DEF),propMat=mk(PROP_VERT,PROP_FRAG,{...DEF,vertexColors:true,uniforms:{...U,uProp:{value:1}}});/* SAND-6: what stands in the water is seen through it */
 const dress=yield* createDress({spot,items:engineCtx.items,uniforms:U,defines:eng.defines,vert:PROP_VERT,frag:PROP_FRAG,ground:eng.ground,sun:U.uSun.value});/* SAND-13 */yield;
 // ---- meshes
 const plane=(sx:number,sz:number,x0:number,z0:number,w:number,d:number)=>{const g=new T.BufferGeometry(),pos=new Float32Array((sx+1)*(sz+1)*3),idx:number[]=[];
  for(let z=0;z<=sz;z++)for(let x=0;x<=sx;x++){const k=(z*(sx+1)+x)*3;pos[k]=x0+x/sx*w;pos[k+1]=0;pos[k+2]=z0+z/sz*d;}
  for(let z=0;z<sz;z++)for(let x=0;x<sx;x++){const a=z*(sx+1)+x,b=a+1,c=a+sx+1,e=c+1;idx.push(a,c,b,b,c,e);}
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(idx);return g;};
 const innerGeo=plane(...eng.waterMesh,A.x0,A.z0,A.w,A.d),outerGeo=(()=>{/* SAND-6: 0.5 m round the plot (a 1 m grid drew saw-teeth along its sides), then ever wider steps out to where the sea leaves the picture */
  const line=(a:number,b:number,lo:number,hi:number)=>{const q:number[]=[];for(let v=a;v<=b+1e-6;v+=.5)q.push(v);for(let v=a,s=1;v>lo;s*=1.35){v=Math.max(lo,v-s);q.unshift(v);}for(let v=b,s=1;v<hi;s*=1.35){v=Math.min(hi,v+s);q.push(v);}return q;};
  const xs=line(A.x0-7,AX+7,A.x0-34,AX+34),zs=line(A.z0-7,AZ+(A.bar?7:5),A.z0-46,AZ+(A.bar?46:13)),g=plane(xs.length-1,zs.length-1,0,0,1,1),p=g.attributes.position;
  for(let z=0,i=0;z<zs.length;z++)for(let x=0;x<xs.length;x++,i++)p.setXYZ(i,xs[x],0,zs[z]);return g;})();
 // GPU tier: the sand mesh is finer than the sim (6.25 cm on phones, 4.2 cm on desktops; normals come from the 2-3 cm texture)
 const sandGeo=eng.sandMesh[0]===eng.waterMesh[0]?innerGeo:plane(...eng.sandMesh,A.x0,A.z0,A.w,A.d);
 yield;const add=<M extends T.Object3D>(m:M,order=0)=>{m.frustumCulled=false;m.matrixAutoUpdate=false;m.renderOrder=order;root.add(m);return m;};
 const sandMesh=add(new T.Mesh(sandGeo,sandMat)),waterMesh=add(new T.Mesh(innerGeo,waterMat),1),outerMesh=add(new T.Mesh(outerGeo,outerMat),2);
 for(const m of dress.meshes)add(m,m.userData.order as number);
 // towers: a tapered drum with battlements; flags: a pole and a pennant
 const SANDC:[number,number,number]=[1,1,1];
 /** a battlement with rounded edges (half sizes) */
 const softBox=(a:number,b:number,c:number)=>{const g=new T.BoxGeometry(2,2,2,3,3,3),p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){const v=[p.getX(i),p.getY(i),p.getZ(i)],k=v.reduce((s,q)=>s+q**8,0)**(-1/8),w=v.map(q=>q*k),m=w.map((q,j)=>q**7/[a,b,c][j]),l=Math.hypot(m[0],m[1],m[2]);p.setXYZ(i,w[0]*a,w[1]*b,w[2]*c);n.setXYZ(i,m[0]/l,m[1]/l,m[2]/l);}return g;};
 const towerGeo=mergeGeo([{g:new T.LatheGeometry([[.475,0],[.465,.2],[.455,.35],[.445,.5],[.43,.7],[.415,.9],[.405,.96],[.385,.99],[.35,1],[.001,1]].map(q=>new T.Vector2(q[0],q[1])),28)/* a rounded rim, as the walls' */,c:SANDC},
  ...Array.from({length:6},(_,i)=>({g:softBox(.095,.085,.085),c:SANDC,m:new T.Matrix4().makeRotationY(i/6*Math.PI*2).multiply(at(0,1.06,.31))}))]);
 yield;const MAXT=eng.maxTowers/* sand is unlimited: children stand many */,towersMesh=add(new T.InstancedMesh(towerGeo,towerMat,MAXT));
 const pennant=new T.BufferGeometry();{/* Dec 22: longer and taller (it was .36 x .22: hard to see beside its pole from the cameras); sandPreview.ts draws the same size */const v=[0,.79,0, 0,.49,0, .52,.64,0, 0,.79,0, .52,.64,0, 0,.49,0];pennant.setAttribute('position',new T.Float32BufferAttribute(v,3));/* Dec 22: thin cloth, the light comes through: the same from both sides whatever way the beach faces (half the beaches had black flags) */pennant.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0],3));}
 /** SAND-20: a flag in display colours, as the island's light leaves it; sampleIsland measures it, this is midday */
 const flagTints=FLAG_COLOURS.map(c=>new T.Color(c).convertLinearToSRGB().multiply(new T.Color(.74,.83,.76)));
 const flagGeo=mergeGeo([{g:new T.BoxGeometry(.035,.8,.035),c:[-.68,.46,.34]/* Dec 22: it read as black by day */,m:at(0,.4,0)},{g:pennant,c:[1,1,1]}]);
 const flagsMesh=add(new T.InstancedMesh(flagGeo,propMat,MAXT),2);
 /* SAND-21: the soft dark under a flag that lies on the sand (pole and pennant), draped over it; no draw while none lies. Its matrix's y scale = its strength */
 const lieGeo=new T.PlaneGeometry(.72,1.1,8,12).rotateX(Math.PI/2).translate(.17,0,.4),lieMat=new T.ShaderMaterial({uniforms:U,defines:DEF.defines,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,
  vertexShader:PROP_VERT.slice(0,PROP_VERT.indexOf('uniform vec3 uSun;'))+'varying vec3 vL;void main(){vec3 q=(instanceMatrix*vec4(position,1.)).xyz;q.y=sandH(q.xz)+.012;vL=vec3(position.xz,length(instanceMatrix[1].xyz)*(1.-smoothstep(.02,.08,fieldAt(q.xz).g)));vPos=q;vec4 w=modelMatrix*vec4(q,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:'varying vec3 vL;void main(){float a=length(vec2(vL.x,vL.y-clamp(vL.y,.0,.8))),k=clamp(vL.x/.36,0.,1.),b=length(vec2(vL.x-k*.36,max(0.,abs(vL.y-.67)-.11*(1.-k))));gl_FragColor=vec4(.26,.18,.12,vL.z*max(.55*(1.-smoothstep(.0,.075,a)),.42*(1.-smoothstep(-.02,.07,b))));}'}),lieMesh=add(new T.InstancedMesh(lieGeo,lieMat,MAXT),1);lieMesh.count=0;lieMesh.visible=false;
 yield;const groundAt=eng.ground,baseAt=eng.base;
 const crumbMesh=add(new T.InstancedMesh(mergeGeo([{g:new T.IcosahedronGeometry(.032,0),c:SANDC}])/* SAND-2: soft lumps, not little cubes */,propMat,CRUMBS),2);crumbMesh.count=0;
 // SAND-4: the cursor ring, the wall's line and the dashed guide lie over everything; the ghost tower is a see-through drum (all the props' program)
 const overMat=mk(PROP_VERT,PROP_FRAG,{...DEF,vertexColors:true,depthTest:false,depthWrite:false,side:T.DoubleSide}),ghostMat=mk(PROP_VERT,PROP_FRAG,{...DEF,vertexColors:true,transparent:true,blending:T.CustomBlending,blendSrc:T.ConstantAlphaFactor,blendDst:T.OneMinusConstantAlphaFactor,blendAlpha:.62});
 const ghost=add(new T.Mesh(towerGeo,ghostMat),2);ghost.visible=false;
 const wallGhost=createWallGhost(ghostMat,(x,z)=>groundAt(x,z),(x,z)=>sim.canAdd(x,z));add(wallGhost.mesh,2);/* SAND-19 */
 const ring=add(new T.Mesh(mergeGeo([{g:new T.RingGeometry(.86,1,28).rotateX(-Math.PI/2),c:[1,1,1]}]),overMat),3);ring.visible=false;
 const RIB=900,ribGeo=()=>{const g=new T.BufferGeometry(),f=(v:number)=>new T.BufferAttribute(new Float32Array(RIB*18).fill(v),3);const up=f(0);for(let i=0;i<up.count;i++)up.setY(i,1);g.setAttribute('position',f(0));g.setAttribute('normal',up);g.setAttribute('color',f(1));g.setDrawRange(0,0);return g;};
 const lineMesh=add(new T.Mesh(ribGeo(),overMat),3),guideMesh=add(new T.Mesh(ribGeo(),overMat),3);lineMesh.visible=guideMesh.visible=false;
 const sandInst=new T.Color(),tmpM=new T.Matrix4(),tmpV=new T.Vector3(),tmpQ=new T.Quaternion(),tmpS=new T.Vector3(),tmpC=new T.Color();
 /** SAND-4: a tower the sea melts sinks away over about a second; its flag stays on what is left of the mound, a little lower and more
  * tilted with it, until its sand is dug away (or Undo / Reset). Without a mound it lies on the sand (sandSim.ts watch). A tap on it with the Tower tool builds the tower again (towerSpot). */
 const flagSand=(t:SandTower)=>eng.cellHeight(t.x,t.z);
 /** Where a tower's drum starts: under the lowest sand round it (it may stand on a wall, or beside a moat). */
 const footOf=(t:SandTower)=>{let y=t.g;for(let i=0;i<8;i++){const a=i*Math.PI/4,r=.47*towerSize(t);y=Math.min(y,eng.cellHeight(t.x+Math.cos(a)*r,t.z+Math.sin(a)*r));}return y-.4*towerSize(t)/* deep: a leaning drum or a slope never shows its underside */;};
 /** The highest sand inside its rim: none of it may stick out of the drum's top. */
 const sandIn=(t:SandTower)=>{let y=flagSand(t);for(let i=0;i<6;i++){const a=i*Math.PI/3,r=.27*towerSize(t);y=Math.max(y,eng.cellHeight(t.x+Math.cos(a)*r,t.z+Math.sin(a)*r));}return y;};
 /** SAND-9, the wide engine: the drum follows the sand by itself (TOWER_VERT); the flag stands in what is left and leans to where the sand went */
 const poles=new WeakMap<SandTower,{y:number;a:number;b:number;/** SAND-21: which way it lies (radians) */way?:number}>();
 /* SAND-10 */const drawnFlags:DrawnFlag[]=[];
 function syncWide(dt:number){let k=0,f=0,lying=0;drawnFlags.length=0;for(const t of sim.towers){if(k>=MAXT||f>=MAXT)break;const pop=t.up===undefined?1:Math.max(.02,1+2.2*(t.up-1)**3+1.2*(t.up-1)**2),hp=sim.towerHealth(t),foot=footOf(t),top=t.g+t.h*pop;
   if((hp>.12&&!t.away)||t.up!==undefined){{const S=towerSize(t);tmpS.set(S,Math.max(.02,top-foot),S);}tmpM.compose(tmpV.set(t.x,foot,t.z),tmpQ.identity(),tmpS);towersMesh.setMatrixAt(k,tmpM);towersMesh.setColorAt(k,sandInst);k++;}
   if(t.flag<0||grab.hides(t))continue;/* SAND-10 */
   const h=(x:number,z:number)=>eng.height(t.x+x,t.z+z),loss=Math.max(0,1-hp),want=t.up!==undefined?top-.05:Math.min(top-.05,Math.max(h(0,0),h(.1,0),h(-.1,0),h(0,.1),h(0,-.1))-.02),lean=(d:number)=>Math.max(-.42,Math.min(.42,d*.9*Math.min(1,loss*2)));
   let p=poles.get(t);if(!p||t.up!==undefined)poles.set(t,p={y:want,a:0,b:0});const u=1-Math.exp(-dt*5);p.y+=(want-p.y)*u;p.a+=(lean(h(-.25,0)-h(.25,0))-p.a)*u*.5;p.b+=(lean(h(0,-.25)-h(0,.25))-p.b)*u*.5;
   tmpQ.setFromUnitVectors(tmpV.set(0,1,0),tmpV2.set(p.a,1,p.b).normalize());let y=p.y;
   if(t.tip){/* SAND-4: its mound is gone: it falls over and lies on the sand, then a wave takes it. SAND-18: along the sand (or the water that is there) under its whole length: laid level, its end hung in the air over a slope */
    /* SAND-21: it turns (as the wet sand gives way under it) until its whole length has sand or water below it: across the edge of a mound its end stood out in the air, which looked like a flag hanging at a slant */
    const e=t.tip*t.tip,bed=(a:number,r:number)=>{const X=-Math.sin(a)*r,Z=Math.cos(a)*r,w=eng.under(t.x+X,t.z+Z).water;return h(X,Z)+(w>.04?w:0);},y0=bed(0,0),drop=(a:number)=>Math.max(-.35,Math.min(.35,Math.min((y0-bed(a,.8))/.8,(y0-bed(a,.4))/.4))),gap=(a:number)=>{const s=drop(a);return Math.max(0,y0-s*.8-bed(a,.8))+Math.max(0,y0-s*.4-bed(a,.4))+.25*Math.abs(s);};
    let a=p.way??=t.x*7+t.z*3;{const g=gap(a),l=gap(a-.3),r=gap(a+.3);if(Math.min(l,r)<g-.006)a=p.way+=(l<r?-1:1)*Math.min(.25,dt*1.5);}
    /* the pennant lies flat too: it is turned along the axis the pole falls about */tmpQ.setFromAxisAngle(tmpV.set(Math.cos(a),0,Math.sin(a)),(Math.PI/2+Math.atan(drop(a)))*e).multiply(lieQ.setFromAxisAngle(tmpV.set(0,1,0),-Math.atan2(Math.sin(a),Math.cos(a))*e));p.y+=(y0-p.y)*e*u;y=p.y+(y0-p.y)*e+.022*t.tip-(t.away??0)*.12;
    if(e>.3){tmpM.compose(tmpV.set(t.x,0,t.z),lieQ.setFromAxisAngle(tmpV2.set(0,1,0),-a),tmpS.set(1,Math.max(.001,(e-.3)/.7*(1-(t.away??0))),1));lieMesh.setMatrixAt(lying++,tmpM);}}
   drawnFlags.push({t,x:t.x,y,z:t.z});tmpS.setScalar((1-(t.away??0)*.6)*flagSize(t));tmpM.compose(tmpV.set(t.x,y,t.z),tmpQ,tmpS);flagsMesh.setMatrixAt(f,tmpM);flagsMesh.setColorAt(f,flagTints[t.flag%FLAG_COLOURS.length]);f++;}
  lieMesh.count=lying;lieMesh.visible=lying>0;if(lying)lieMesh.instanceMatrix.needsUpdate=true;towersMesh.count=k;flagsMesh.count=f;towersMesh.instanceMatrix.needsUpdate=flagsMesh.instanceMatrix.needsUpdate=true;if(towersMesh.instanceColor)towersMesh.instanceColor.needsUpdate=true;if(flagsMesh.instanceColor)flagsMesh.instanceColor.needsUpdate=true;}
 const tmpV2=new T.Vector3(),lieQ=new T.Quaternion();
 function syncTowers(dt:number){if(eng.kind==='physics')return syncWide(dt);let k=0,f=0;drawnFlags.length=0;
  for(const t of sim.towers){if(k>=MAXT||f>=MAXT)break;let s=1;
   if(!t.alive){const a=t.sunk=(t.sunk??0)+dt;s=Math.max(0,1-a/.9);s=s*s*(3-2*s);if(flagSand(t)<Math.min(t.g,groundAt(t.x,t.z))-.08)continue;}
   const pop=t.up===undefined?1:Math.max(.02,1+2.2*(t.up-1)**3+1.2*(t.up-1)**2)/* it pops up a little past its height */,hp=sim.towerHealth(t),sandTop=flagSand(t),
    stand=t.alive&&!t.up?Math.max(t.g+t.h*Math.max(.35,hp)*pop,sandIn(t)+TOWER_IN)/* never lower than its own sand */:t.g+t.h*Math.max(.35,hp)*pop,top=sandTop+(stand-sandTop)*s,side=t.x>GOAL.x?1:-1,lean=(1-hp)*(t.alive?.3:.42);
   tmpQ.setFromAxisAngle(tmpV.set(.6,0,.8).normalize(),lean*side);
   if(s>.02){const foot=footOf(t);const S=towerSize(t)*(.6+.4*s);tmpS.set(S,Math.max(.02,top-foot),S);tmpM.compose(tmpV.set(t.x,foot,t.z),tmpQ,tmpS);towersMesh.setMatrixAt(k,tmpM);k++;}
   if(t.flag<0||grab.hides(t))continue;drawnFlags.push({t,x:t.x,y:top-.05,z:t.z});/* SAND-10 */
   if(t.tip){/* its mound is gone: it falls over and lies on the sand, then a wave takes it */const a=t.x*7+t.z*3,e=t.tip*t.tip;tmpQ.setFromAxisAngle(tmpV.set(Math.cos(a),0,Math.sin(a)),lean+(1.5-lean)*e);}
   tmpS.setScalar((1-(t.away??0)*.6)*flagSize(t));tmpM.compose(tmpV.set(t.x,t.tip?Math.max(top-.05*(1-t.tip)+.03*t.tip,t.away?sim.sea:-9)-(t.away??0)*.12:top-.05,t.z),tmpQ,tmpS);flagsMesh.setMatrixAt(f,tmpM);flagsMesh.setColorAt(f,flagTints[t.flag%FLAG_COLOURS.length]);f++;}
  towersMesh.count=k;flagsMesh.count=f;towersMesh.instanceMatrix.needsUpdate=flagsMesh.instanceMatrix.needsUpdate=true;
  if(flagsMesh.instanceColor)flagsMesh.instanceColor.needsUpdate=true;}
 // crumbs: grains thrown off where packed sand breaks
 const grains=Array.from({length:CRUMBS},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,life:0}));let seen=sim.crumbCount,liveGrains=0;
 /** SAND-19: a few grains of the player's own: thrown aside by the spade, poured from the hand, shaken off where a wall or a tower comes up. They share the
  * sea's grains (one instanced draw, only while some fly). */
 let mine=0;const spray=(x:number,y:number,z:number,vx:number,vy:number,vz:number,life=.6)=>{const g=grains[mine=(mine+7)%CRUMBS];g.x=x;g.y=y;g.z=z;g.vx=vx;g.vy=vy;g.vz=vz;g.life=life;liveGrains++;},rnd=(a:number)=>(Math.random()-.5)*a;
 /** metres since the last grain */let shed=0;
 function shake(s:Stroke,went:number){shed+=went;const n=Math.min(3,Math.floor(shed/.09));if(!n)return;shed=0;for(let i=0;i<n;i++){const x=s.qx+rnd(.3),z=s.qz+rnd(.3),y=heightAt(s.qx,s.qz);if(y<sim.sea)return;
   if(s.tool==='pile')spray(x,y+.5+rnd(.2),z,0,-.4,0,.42);else if(s.tool==='dig'){const e=Math.random()<.5?1:-1;spray(x,y+.1,z,-s.tz*e*(.7+rnd(.5))-s.tx*.3,1.2+rnd(.5),s.tx*e*(.7+rnd(.5))-s.tz*.3,.55);}}}
 /** the wall that rises now: its line, metres and seconds */let climb:{line:readonly P2[];len:number;t:number;secs:number;at:number}|null=null;
 function climbing(dt:number){const c=climb;if(!c)return;c.t+=dt;const front=Math.min(1,c.t/c.secs)*(c.len+WALL_FRONT)-WALL_FRONT*.6/* where the wall is half up (sandEnginePhysics.ts rise) */;while(c.at<Math.min(front,c.len)){let d=c.at,i=1;while(i<c.line.length-1){const L=Math.hypot(c.line[i][0]-c.line[i-1][0],c.line[i][1]-c.line[i-1][1]);if(d<=L)break;d-=L;i++;}const a=c.line[i-1],b=c.line[i],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,e=Math.random()<.5?1:-1,x=a[0]+(b[0]-a[0])*Math.min(1,d/L),z=a[1]+(b[1]-a[1])*Math.min(1,d/L),nx=-(b[1]-a[1])/L*e,nz=(b[0]-a[0])/L*e;
   spray(x+nx*.2,groundAt(x,z)+.3,z+nz*.2,nx*(.5+rnd(.3)),.8+rnd(.5),nz*(.5+rnd(.3)));c.at+=Math.max(.16,c.len/22);}if(c.t>=c.secs)climb=null;}
 function syncCrumbs(dt:number){climbing(dt);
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
 let aspect=town.aspect,blend=0;const VIEWS=()=>eng.views(aspect),V0=VIEWS()[0];
 const fit=()=>{if(!glide)eng.fit?.(pose,aspect);};/* SAND-9: the picture never shows the plot's end */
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
 let state:SandView={phase:'in',tool:'wall',choice:{...kept},pair:null,size:kept.wall?'l':'m',canUndo:false,charging:false,rest:0,holdHint:fresh('hold'),undoHint:false,hand:fresh('hand'),title:spot.title,bin:null};
 const set=(p:Partial<SandView>)=>{let ch=false;for(const k in p)if(!Object.is((state as Record<string,unknown>)[k],(p as Record<string,unknown>)[k])){ch=true;break;}if(!ch)return;state={...state,...p};listeners.forEach(f=>f());};

 // ---- undo + strokes (sandPlan.ts records what the sim's tools do from plan.begin on: the castle as built, and each stroke's own undo)
 let dirty=false,/** told to onBuilt once the wall or tower has come up */later:SandBuilt|null=null;
 const built=()=>{if(later&&!sim.rising){const w=later;later=null;onBuilt.forEach(f=>f(w));}};
 // SAND-4: one stroke. Pointer events only collect points (strokeMove); the drawn frame works them off once (work), so the sand or the
 // line follows in the very next frame at any drag speed.
 //  - the picked point never depends on the sand the stroke itself moves: the cursor's ray meets the beach (plane + relief) raised by
 //    `lift`, and lift follows the sand as it was at pointer-down, blurred, over ~1 m of travel (a ray against the live height field
 //    jumped by up to a wall's width);
 //  - Wall: only a white line while dragging; on release one even wall rises along it (sim.wallPath). Tower: a ghost, lands on release;
 //  - Dig / Pile / Smooth: dabs evenly spaced along the path, the same amount a metre at any speed, plus a slower part at rest. Their pen
 //    trails the cursor by a few cm, so a child's wobble comes out as a smooth groove.
 type P2=[number,number];
 type Stroke={/** SAND-19: it began on a tower or a wall and is still inside it */out?:boolean;id:number;tool:SandTool;/** the cursor on the sand */x:number;z:number;lift:number;/** the sand at pointer-down */was:(x:number,z:number)=>number;/** new since the last drawn frame: client pixels, then sand */px:number[];path:number[];/** where the pointer is heading (the ring and the line only) */ahead:P2|null;
  /** the cursor at the last drawn frame */ox:number;oz:number;/** the pen */qx:number;qz:number;/** where the sand was last worked */lx:number;lz:number;/** the pen's direction, the cursor's speed */tx:number;tz:number;v:number;
  /** the wall's line as drawn */line:P2[];/** it began on a wall or tower, or the spade was led into one: it may cut into it */meant:boolean;/** metres worked so far */gone:number;first:boolean;did:boolean;/** SAND-10: wall pieces before it */walls:number;t0:number;touch:boolean};
 let stroke:Stroke|null=null;const ray=new T.Raycaster(),ndc=new T.Vector2(),o=new T.Vector3(),d=new T.Vector3();
 /** Per tool: brush radius, depth of one pass (m; smooth: dabs), the first dab, per second at rest, how far the pen trails (m). */
 /** how much deeper the spade bites in a wall or tower: a pass is .32 m, a wall .56 m high */const DIG_WALL=2.2;
 const BRUSH={dig:[{r:.46,pass:.32,tap:.18,rest:.6,trail:.07},{r:.25,pass:.27,tap:.17,rest:.45,trail:.04}/* SAND-24: the small shovel: thin moats, windows, gates */],
  pile:[{r:.72,pass:.3,tap:.5,rest:.9,trail:.07}/* one tap: a mound wider than a tower (it slides to its own slope) */,{r:.23,pass:.11,tap:.09,rest:.3,trail:.04}/* a handful */],
  smooth:[{r:.6,pass:4,tap:1,rest:6,trail:.03},{r:.6,pass:4,tap:1,rest:6,trail:.06}/* the rake (without one: the smoother) */]} as const;
 const brushOf=(tool:'dig'|'pile'|'smooth')=>BRUSH[tool][state.choice[tool]],raking=(tool:SandTool)=>tool==='smooth'&&state.choice.smooth===1&&!!sim.rake,towerNow=()=>state.choice.tower?SMALL_TOWER:1;
 /** The input surface on the screen: read at a press and on a resize, never per move. */
 let box:{left:number;top:number;width:number;height:number}|null=null;const measure=()=>{box=el?el.getBoundingClientRect():null;};
 const heightAt=eng.height,inPlot=(x:number,z:number)=>x>=A.x0&&x<=AX&&z>=A.z0&&z<=AZ;
 /** The cursor's ray in plot metres (o, d); false = it does not go down to the beach. */
 function aimRay(cx:number,cy:number){const r=box;if(!r)return false;ndc.set((cx-r.left)/r.width*2-1,-((cy-r.top)/r.height*2-1));ray.setFromCamera(ndc,cam);
  o.copy(ray.ray.origin).applyMatrix4(inv);d.copy(ray.ray.direction).transformDirection(inv);return d.y-BEACH.slope*d.z<-.04;}
 /** ...where it meets the untouched beach raised by `lift`. */
 const meet=(lift:number)=>{let x=0,z=0,bump=0;for(let i=0;i<6;i++){const t=(baseAt(o.z)+lift+bump-o.y)/(d.y-BEACH.slope*d.z);x=o.x+d.x*t;z=o.z+d.z*t;bump=(inPlot(x,z)?groundAt(x,z):baseAt(z))-baseAt(o.z)-BEACH.slope*(z-o.z);/* SAND-13: the beach as it is (a bent one or a sandbar), not one slope */}return {x,z};};
 /** Screen point -> the first sand its ray hits (towers and walls hide what is behind them). */
 function pick(cx:number,cy:number):{x:number;z:number;lift:number}|null{if(!aimRay(cx,cy))return null;const dt=.05/Math.max(.05,Math.hypot(d.x,d.z));let t=Math.max(0,(1.6-o.y)/Math.min(-.02,d.y)),gap=1;
  for(let i=0;i<400;i++,t+=dt){const x=o.x+d.x*t,y=o.y+d.y*t,z=o.z+d.z*t,g=y-(inPlot(x,z)?heightAt(x,z):baseAt(z));
   if(g<=0){const q=t-dt*(g/(g-gap)),X=o.x+d.x*q,Z=o.z+d.z*q;return {x:X,z:Z,lift:o.y+d.y*q-(inPlot(X,Z)?groundAt(X,Z):baseAt(Z))};}gap=g;}
  return {...meet(0),lift:0};}
 // ---- SAND-10: the goal, the ball and the flags can be picked up with any tool (sandGrab.ts; where they may stand: sandProps.ts)
 const props=createSandProps({area:A,sea:BEACH.sea,ground:groundAt,up:eng.up,clear:eng.clear,bar:A.bar,towers:sim.towers,walls:sim.walls,place:sim.place});plan.props=props.port;
 let binEl:HTMLElement|null=null;const softMat=mk(PROP_VERT,PROP_FRAG,{vertexColors:true,depthTest:false,depthWrite:false,side:T.DoubleSide,transparent:true,blending:T.CustomBlending,blendSrc:T.ConstantAlphaFactor,blendDst:T.OneMinusConstantAlphaFactor,blendAlpha:.7});
 const toScreen=(x:number,y:number,z:number,out:{x:number;y:number})=>{const r=box;toWorld(tmpV.set(x,y,z)).project(cam);out.x=(r?.left??0)+(tmpV.x*.5+.5)*(r?.width??1);out.y=(r?.top??0)+(.5-tmpV.y*.5)*(r?.height??1);};
 const grab=createSandGrab({props,towers:sim.towers,colours:FLAG_COLOURS,add:(m,order=2)=>add(m,order)/* SAND-6: after the water: seen through it */,merge:mergeGeo,flagGeo,solid:propMat,soft:softMat,height:heightAt,flow:eng.flow,rest:(x,z)=>BEACH.sea-groundAt(x,z),
  home(x,z){const q={x:0,y:0},r=box;if(!r)return null;toScreen(x,heightAt(x,z),z,q);if(q.x>r.left+24&&q.x<r.left+r.width-24&&q.y>r.top+24&&q.y<r.top+r.height-110)return null;const u=pose.tx-x,v=pose.tz-z,L=Math.hypot(u,v);return L>.5?{x:u/L,z:v/L}:null;},drawn:drawnFlags,sync:()=>syncTowers(0),bin:bin=>set({bin}),
  ground:(cx,cy)=>aimRay(cx,cy)?meet(0):null,screen:toScreen,
  hidden(x,y,z){const at={x:0,y:0},far=toWorld(tmpV.set(x,y,z)).distanceTo(cam.position);toScreen(x,y,z,at);const p=pick(at.x,at.y);return !!p&&toWorld(tmpV.set(p.x,heightAt(p.x,p.z),p.z)).distanceTo(cam.position)<far-.45;},
  binAt(){const q=binEl?.getBoundingClientRect();return q&&q.width?{x:q.left+q.width/2,y:q.top+q.height/2,r:64}:null;}});
 const cursor=(c:string)=>{if(el&&el.style.cursor!==c)el.style.cursor=c;};
 /** The hand opens (`cancel`: the thing goes back; `away`: the flag is thrown out). One undo step if something changed. */
 function letGo(cancel=false,away=false){const was=grab.release(cancel,away);if(!was)return;lastInput=performance.now();cursor('');plan.end(was.did);sound.built('flag',0);if(was.did)changedProps();wake();}
 function changedProps(){touched();onBuilt.forEach(f=>f('move'));}
 /** Delete / Backspace: the flag in the hand, or the one under the mouse. */
 function throwAway(){const f=grab.marked;if(!f)return false;if(grab.held){letGo(false,true);return true;}if(stroke)return false;plan.begin();props.moveFlag(f,null);plan.end(true);syncTowers(0);sound.built('flag',0);changedProps();cursor('');wake();return true;}
 /** Dec 22: the rake and the smoothing board in your hand (sandTools.ts). */
 const toolShadeMat=new T.ShaderMaterial({uniforms:{...U,uFoot:{value:new T.Vector3()},uTool:{value:new T.Matrix4()}},defines:DEF.defines,vertexShader:TOOL_SHADE_VERT(PROP_VERT.slice(0,PROP_VERT.indexOf('uniform vec3 uSun;'))),fragmentShader:TOOL_SHADE_FRAG,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor});
 const held=createHeldTools({merge:mergeGeo,mat:propMat,shadow:toolShadeMat,add:(m,order)=>{add(m,order);},height:(x,z)=>inPlot(x,z)?heightAt(x,z):baseAt(z),grooves:()=>({half:sim.rakeR??.45,gap:sim.rakeGap??.18}),board:BRUSH.smooth[0].r});let handAt:P2|null=null;
 /** once a drawn frame, after the stroke's work: with the pen while it works, under a waiting mouse a little above the sand */
 function holdTool(dt:number){const s=stroke,on=state.phase==='play'&&!grab.held&&(s?s.tool==='smooth':state.tool==='smooth'&&!!handAt),p=s?[s.qx,s.qz]:handAt;if(!on||!p||!inPlot(p[0],p[1])){if(held.shown)held.hide();return;}
  held.show({kind:raking('smooth')?'rake':'board',x:p[0],z:p[1],tx:s?.tx??0,tz:s?.tz??0,down:!!s},dt,pose.yaw);}
 const brushR=(tool:SandTool)=>raking(tool)?sim.rakeR??.45:tool==='dig'||tool==='pile'||tool==='smooth'?brushOf(tool).r:tool==='flag'?.3:tool==='wall'?wallEdge(state.size)*.5:.55*towerNow();
 function showRing(p:{x:number;z:number;lift?:number}|null,tool:SandTool){if(!p||tool==='smooth'/* the tool itself shows how wide it is */||!inPlot(p.x,p.z)){ring.visible=false;return;}
  const r=brushR(tool);ring.visible=true;ring.matrix.compose(tmpV.set(p.x,p.lift===undefined?heightAt(p.x,p.z):groundAt(p.x,p.z)+p.lift,p.z),tmpQ.identity(),tmpS.set(r,1,r));ring.matrixWorldNeedsUpdate=true;}

 // ---- the wall's line, the dashed guide, the ghost tower
 /** A white ribbon lying on the sand along `pts` (`dash` = metres on and off, 0 = whole), `px` screen pixels wide. */
 function ribbon(m:T.Mesh,pts:readonly P2[],px:number,dash:number){const g=m.geometry,pos=g.getAttribute('position') as T.BufferAttribute,A=pos.array as Float32Array,H=Math.max(1,box?.height??700);let k=0,s=0;
  const wide=2*Math.tan(cam.fov*Math.PI/360)/H*px*.5,y=(x:number,z:number)=>(inPlot(x,z)?Math.max(heightAt(x,z),sim.sea):baseAt(z))+.01;
  for(let i=1;i<pts.length&&k<RIB*6;i++){const [x0,z0]=pts[i-1],[bx,bz]=pts[i],L=Math.hypot(bx-x0,bz-z0);if(L<1e-4)continue;const n=Math.max(1,Math.ceil(L/(dash?.05:.12))),ux=(bx-x0)/L,uz=(bz-z0)/L;
   for(let j=0;j<n&&k<RIB*6;j++){const ax2=x0+ux*L*j/n,az2=z0+uz*L*j/n,ex=x0+ux*L*(j+1)/n,ez=z0+uz*L*(j+1)/n;s+=L/n;if(dash&&s%(dash*2)>dash)continue;
    const ya=y(ax2,az2),yb=y(ex,ez),w=wide*toWorld(tmpV.set(ax2,ya,az2)).distanceTo(cam.position),nx=-uz*w,nz=ux*w,cx=ux*w*.6,cz=uz*w*.6;
    A.set([ax2-cx+nx,ya,az2-cz+nz, ex+cx+nx,yb,ez+cz+nz, ax2-cx-nx,ya,az2-cz-nz, ax2-cx-nx,ya,az2-cz-nz, ex+cx+nx,yb,ez+cz+nz, ex+cx-nx,yb,ez+cz-nz],k*3);k+=6;}}
  g.setDrawRange(0,k);pos.needsUpdate=true;m.visible=k>0;}
 /** A drawn line without its wobble: even steps, each point the mean of its neighbours; both ends stay where they are. */
 function soften(raw:readonly P2[]):P2[]{if(raw.length<3)return raw.slice();const p:P2[]=[raw[0]],gap=Math.max(.05,lineLen(raw)/600);let run=0;
  for(let i=1;i<raw.length;i++){const [x0,z0]=raw[i-1],[x1,z1]=raw[i],L=Math.hypot(x1-x0,z1-z0);let u=gap-run;while(u<=L){p.push([x0+(x1-x0)*u/L,z0+(z1-z0)*u/L]);u+=gap;}run=L-(u-gap);}
  p.push(raw[raw.length-1]);const n=p.length,sum=new Float64Array((n+1)*2);for(let i=0;i<n;i++){sum[i*2+2]=sum[i*2]+p[i][0];sum[i*2+3]=sum[i*2+1]+p[i][1];}
  return p.map((q,i):P2=>{const w=Math.min(4,i,n-1-i),a=(i-w)*2,b=(i+w+1)*2,m=2*w+1;return w?[(sum[b]-sum[a])/m,(sum[b+1]-sum[a+1])/m]:q;});}
 /** SAND-19: the line as it is built: its ends stop where sand cannot stand (in the goal, off the beach) instead of sliding along the edge, and it
  * runs straight into what it joins. */
 function neat(l:P2[],join:P2|null):P2[]{let a=0,b=l.length;while(a<b&&!sim.canAdd(l[a][0],l[a][1]))a++;while(b>a&&!sim.canAdd(l[b-1][0],l[b-1][1]))b--;const o=b-a>1?l.slice(a,b):l;
  if(join){while(o.length>1&&Math.hypot(o[o.length-1][0]-join[0],o[o.length-1][1]-join[1])<.45)o.pop();o.push(join);}return o;}
 const lineLen=(p:readonly P2[])=>{let L=0;for(let i=1;i<p.length;i++)L+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);return L;};
 /** SAND-19: the wall that stands here: its nearest end, else the nearest point of its line. A stroke that begins or ends on a wall grows out of it, without a crack. */
 function onWall(x:number,z:number):P2|null{let best:P2|null=null,d=.5,mid:P2|null=null,m=.36;for(const l of standingLines(sim.walls,eng.up))for(let i=0;i<l.length;i++){const q=l[i];
   if(i===0||i===l.length-1){const far=Math.hypot(q[0]-x,q[1]-z);if(far<d){d=far;best=[q[0],q[1]];}}if(i){const a=l[i-1],u=q[0]-a[0],v=q[1]-a[1],k=Math.max(0,Math.min(1,((x-a[0])*u+(z-a[1])*v)/(u*u+v*v||1))),px=a[0]+u*k,pz=a[1]+v*k,far=Math.hypot(px-x,pz-z);if(far<m){m=far;mid=[px,pz];}}}
  return best??mid;}
 /** Where a line that ends here would join: its own start (the shape closes) or a tower near by. */
 function joinAt(s:Stroke):P2|null{const a=s.line[0],long=lineLen(s.line)>1.6;if(long&&Math.hypot(s.x-a[0],s.z-a[1])<.6)return [a[0],a[1]];const t=sim.snap(s.x,s.z,.6);if(t)return long||Math.hypot(t.x-a[0],t.z-a[1])>.7?[t.x,t.z]:null;const w=onWall(s.x,s.z);return w&&Math.hypot(w[0]-a[0],w[1]-a[1])>.7?w:null;}
 /** Where a tower would land: on the tower under the cursor (its flag changes), on a wall's corner or end, on its line, or right here. */
 function towerSpot(p:{x:number;z:number}):{x:number;z:number;on:SandTower|null;guide:P2[]|null}|null{
  const size=towerNow();let on:SandTower|null=null,bd=.5;for(const t of sim.towers)if(t.alive||flagSand(t)>=Math.min(t.g,groundAt(t.x,t.z))-.08){const q=Math.hypot(t.x-p.x,t.z-p.z);if(q<bd*(towerSize(t)<1?.76:1)){bd=q;on=t;}}if(on)return {x:on.x,z:on.z,on,guide:null};
  let best:P2|null=null,guide:P2[]|null=null,cd=.75,ld=.55,mid:P2|null=null,midG:P2[]|null=null;const free=(q:P2)=>sim.canAdd(q[0],q[1])&&sim.towerFits(q[0],q[1],size);
  for(const l of standingLines(sim.walls,eng.up))for(let i=0;i<l.length;i++){const q=l[i],far=Math.hypot(q[0]-p.x,q[1]-p.z);
    if(far<cd){let turn=9;if(i>0&&i<l.length-1){let a=i-1,b=i+1;while(a>0&&Math.hypot(l[a][0]-q[0],l[a][1]-q[1])<.3)a--;while(b<l.length-1&&Math.hypot(l[b][0]-q[0],l[b][1]-q[1])<.3)b++;
       const e=Math.atan2(q[1]-l[a][1],q[0]-l[a][0])-Math.atan2(l[b][1]-q[1],l[b][0]-q[0]);turn=Math.abs(Math.atan2(Math.sin(e),Math.cos(e)));}
      if(turn>.6&&free(q)){cd=far;best=q;guide=l;}}
    if(i){const a=l[i-1],dx=q[0]-a[0],dz=q[1]-a[1],t=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[1])*dz)/(dx*dx+dz*dz||1))),c:P2=[a[0]+dx*t,a[1]+dz*t],e=Math.hypot(c[0]-p.x,c[1]-p.z);if(e<ld&&free(c)){ld=e;mid=c;midG=l;}}}
  if(best)return {x:best[0],z:best[1],on:null,guide};if(mid)return {x:mid[0],z:mid[1],on:null,guide:midG};const q=sim.towerPlace(p.x,p.z,undefined,size);return q&&{...q,on:null,guide:null};}
 let hoverAt=0,lastInput=-1e4;
 function hidePreview(){handAt=null;wallGhost.hide();ghost.visible=guideMesh.visible=lineMesh.visible=ring.visible=false;}
 /** The tower that would land here: its ring, a pale ghost, and the wall it joins as a dashed line. */
 function preview(cx:number,cy:number){hoverAt=performance.now();const p=pick(cx,cy),t=p&&towerSpot(p);if(!t){hidePreview();return;}
  const S=towerNow(),g=Math.min(heightAt(t.x,t.z),baseAt(t.z)+towerLift(S)),low=Math.min(g,groundAt(t.x,t.z))-.04;ghost.visible=!t.on?.alive;ghost.matrix.compose(tmpV.set(t.x,low,t.z),tmpQ.identity(),tmpS.set(S,g+TOWER.h*S-low,S));ghost.matrixWorldNeedsUpdate=true;
  showRing({x:t.x,z:t.z,lift:Math.max(0,sim.sea-groundAt(t.x,t.z))},'tower');if(t.guide)ribbon(guideMesh,t.guide,4,.14);else guideMesh.visible=false;}

 const ahead=(touch:boolean)=>touch?FINGER_AHEAD:0;
 function begin(id:number,cx:number,cy:number,touch:boolean){if(state.phase!=='play')return;measure();lastInput=performance.now();hidePreview();if(state.pair)set({pair:null});/* SAND-24: the same touch builds */
  if(grab.press(id,cx,cy,touch)){/* SAND-10: it began on the ball, the goal or a flag */plan.begin();built();cursor('grabbing');wake();return;}
  const wallsWere=sim.walls.length;const p=pick(cx,cy-ahead(touch));if(!p)return;
  const tool=state.tool;plan.begin();built();stroke={id,tool,x:p.x,z:p.z,lift:p.lift,was:eng.frozen(),px:[],path:[],ahead:null,ox:p.x,oz:p.z,qx:p.x,qz:p.z,lx:p.x,lz:p.z,tx:0,tz:0,v:0,line:[[p.x,p.z]],first:true,meant:sim.onBuilt(p.x,p.z),gone:0,did:false,walls:wallsWere,t0:performance.now(),touch};
  if(tool==='wall'){const t=sim.snap(p.x,p.z,.6);const w=t?null:onWall(p.x,p.z);if(t||w){stroke.line=[t?[t.x,t.z]:w!];stroke.out=true;}/* it leaves from there: no kink back to where the finger came down */}
  if(tool==='tower')preview(cx,cy-ahead(touch));else showRing(p,tool);wake();sound.press(stroke,heardSim);/* SAND-8 */}
 /** One point of the stroke, on the sand. */
 function move(s:Stroke,cx:number,cy:number){const y=cy-ahead(s.touch);
  if(s.tool==='tower'){preview(cx,y);const p=pick(cx,y);if(p){s.x=p.x;s.z=p.z;}return;}
  if(!aimRay(cx,y))return;const a=meet(s.lift),far=Math.hypot(a.x-s.x,a.z-s.z);
  let to=0;if(s.tool!=='wall'&&s.tool!=='flag')for(let i=0;i<9;i++){const x=a.x+(i%3-1)*.3,z=a.z+(Math.floor(i/3)-1)*.3;if(inPlot(x,z))to+=(s.was(x,z)-groundAt(x,z))/9;}
  s.lift+=(to-s.lift)*(1-Math.exp(-far/.9));const p=meet(s.lift);s.x=p.x;s.z=p.z;s.path.push(p.x,p.z);}
 /** Every position the mouse / finger passed since the last event (fast curves stay curves). Only kept here: the frame that draws them works
  * them out with that frame's camera, just before it renders. */
 function strokeMove(e:PointerEvent){const s=stroke;if(!s)return;lastInput=performance.now();const all=s.tool==='tower'?[]:e.getCoalescedEvents?.()??[];if(all.length>1)for(const c of all)s.px.push(c.clientX,c.clientY);else s.px.push(e.clientX,e.clientY);
  const next=e.getPredictedEvents?.()??[],n=next[next.length-1];s.ahead=null;if(n){const dx=n.clientX-e.clientX,dy=n.clientY-e.clientY,L=Math.hypot(dx,dy),k=Math.min(1,24/Math.max(1,L))*.6;s.ahead=[e.clientX+dx*k,e.clientY+dy*k];}wake();}
 /** The stroke's cursor for this frame: its newest point, a little ahead where the browser can tell. */
 function tip(s:Stroke):{x:number;z:number;lift:number}{if(s.ahead&&aimRay(s.ahead[0],s.ahead[1]-ahead(s.touch)))return {...meet(s.lift),lift:s.lift};return s;}
 function dab(s:Stroke,x:number,z:number,amount:number,still:boolean){if(!(amount>0))return;
  if(raking(s.tool)){if(still&&s.gone>0)return;const r=sim.rake!(x,z,still);sound.dab(r!==null);if(r!==null&&!still){s.did=true;dirty=true;}return;}
  // the spade goes through what it is led into (owner, Dec 22): once the finger is on a wall or tower the stroke may cut, and one pass is
  // deep enough for a gap. Digging a moat beside a wall still leaves the wall alone.
  if(s.tool==='dig'&&sim.onBuilt(x,z)){s.meant=true;amount*=DIG_WALL;}const R=s.tool==='wall'||s.tool==='tower'||s.tool==='flag'?.3:brushOf(s.tool).r;
  const r=s.tool==='dig'?sim.dig(x,z,R,amount,still?0:s.tx,still?0:s.tz,s.meant):s.tool==='pile'?sim.pile(x,z,R,amount):sim.smooth(x,z,R,amount,s.meant);sound.dab(r!==null);/* SAND-8 */if(r!==null){s.did=true;dirty=true;}}
 /** Work the stroke's new points in (once a drawn frame; `last` = the pointer went up). */
 function work(dt:number,last=false){if(sim.rising&&sim.rise(dt))dirty=true;built();const s=stroke;if(!s){if(wallGhost.mesh.visible&&!sim.rising)wallGhost.hide();return;}
  for(let i=0;i<s.px.length;i+=2)move(s,s.px[i],s.px[i+1]);if(!s.px.length)s.ahead=null;s.px.length=0;const at=tip(s);if(s.tool==='tower')return;if(!last)showRing(at,s.tool);if(s.tool==='flag')return;
  if(s.tool==='wall'){for(let i=0;i<s.path.length;i+=2){const e=s.line[s.line.length-1],far=Math.hypot(s.path[i]-e[0],s.path[i+1]-e[1]);if(s.out&&far<.45)continue;s.out=false;if(far>.015)s.line.push([s.path[i],s.path[i+1]]);}s.path.length=0;
   if(!last){const l=soften(s.line);l.push([at.x,at.z]);ribbon(lineMesh,l,coarse?5:7,0);wallGhost.show(l,state.size);const j=joinAt(s);if(j)showRing({x:j[0],z:j[1]},'flag');}return;}
  const B=brushOf(s.tool),Q:number[]=[];let px=s.ox,pz=s.oz,went=0;
  const step=(k:number,x:number,z:number)=>{const nx=s.qx+(x-s.qx)*k,nz=s.qz+(z-s.qz)*k,L=Math.hypot(nx-s.qx,nz-s.qz);if(L<1e-5)return;
   const w=s.tx===0&&s.tz===0?1:1-Math.exp(-L/.2),ax=s.tx+((nx-s.qx)/L-s.tx)*w,az=s.tz+((nz-s.qz)/L-s.tz)*w,A=Math.hypot(ax,az);if(A>.05){s.tx=ax/A;s.tz=az/A;}s.qx=nx;s.qz=nz;Q.push(nx,nz);};
  for(let i=0;i<s.path.length;i+=2){const x=s.path[i],z=s.path[i+1],L=Math.hypot(x-px,z-pz);went+=L;const n=Math.min(60,Math.ceil(L/.03));for(let k=1;k<=n;k++)step(1-Math.exp(-L/n/B.trail),px+(x-px)*k/n,pz+(z-pz)*k/n);px=x;pz=z;}
  if(!s.path.length)step(1-Math.exp(-dt*14),s.x,s.z);if(last)step(1,s.x,s.z);s.path.length=0;s.ox=s.x;s.oz=s.z;
  if(s.first){s.first=false;dab(s,s.lx,s.lz,B.tap,true);}
  let total=0;for(let i=0,x=s.lx,z=s.lz;i<Q.length;i+=2){total+=Math.hypot(Q[i]-x,Q[i+1]-z);x=Q[i];z=Q[i+1];}
  if(total>1e-4){const n=Math.min(64,Math.ceil(total/(B.r*.25))),gap=total/n,amount=B.pass/(1.067*B.r)*gap;let next=gap*.5,run=0,x=s.lx,z=s.lz;
   for(let i=0;i<Q.length;i+=2){const ex=Q[i],ez=Q[i+1],L=Math.hypot(ex-x,ez-z);while(L>0&&next<=run+L+1e-9){const u=(next-run)/L;dab(s,x+(ex-x)*u,z+(ez-z)*u,s.tool==='smooth'?amount:amount*Math.min(1,.5+.5*s.gone/B.r)/* the first tap already did part of it: no deep spot where a stroke began */,false);s.gone+=gap;next+=gap;}run+=L;x=ex;z=ez;}
   s.lx=x;s.lz=z;}
  if(last&&raking(s.tool)&&s.gone<.05){/* a tap: a short row of lines, towards you */const u=Math.sin(pose.yaw)*.22,v=Math.cos(pose.yaw)*.22;sim.rake!(s.qx-u,s.qz-v,true);for(let k=-1;k<=2;k++)sim.rake!(s.qx+u*k/2,s.qz+v*k/2);s.did=dirty=true;}
  shake(s,went);if(dt>0){s.v+=(went/dt-s.v)*Math.min(1,dt*12);dab(s,s.qx,s.qz,Math.max(0,1-s.v/.5)*B.rest*dt,true);}}
 function end(cancel=false){const s=stroke;if(!s)return;if(!cancel)work(0,true);stroke=null;hidePreview();if(s.tool==='smooth'&&!s.touch)handAt=[s.x,s.z];sound.lift();/* SAND-8 */
  if(cancel){plan.end(s.did);if(s.did)plan.undo();touched();return;}
  if(s.tool==='tower'){const t=towerSpot(s);if(t?.on&&!t.on.alive){/* a flag on a melted mound: its tower comes back */if(sim.tower(t.x,t.z,Math.max(0,t.on.flag),true,.3,towerNow())!==null)s.did=true;}
   else if(t?.on){t.on.flag=(t.on.flag<0?sim.towers.indexOf(t.on)/* SAND-10: a bare tower gets a flag */:t.on.flag+1)%FLAG_COLOURS.length;s.did=true;}else if(t&&sim.tower(t.x,t.z,sim.towers.length%FLAG_COLOURS.length,true,.3,towerNow())!==null)s.did=true;
   if(s.did&&t&&!t.on?.alive)for(let i=0;i<9;i++){const a=i*.698+rnd(.4),c=Math.cos(a),q=Math.sin(a);spray(t.x+c*.5*towerNow(),groundAt(t.x,t.z)+.12,t.z+q*.5*towerNow(),c*(.8+rnd(.4)),.9+rnd(.5),q*(.8+rnd(.4)),.5);}
   if(s.did)sound.built(t?.on?.alive?'flag':'tower',.3);/* SAND-8 */}
  else if(s.tool==='wall'){const j=joinAt(s);let l=neat(soften(s.line),j);
   if(lineLen(l)<.35){/* a tap: a short piece of wall along the shore (longer from the middle of a tower, or it could not be seen) */const p=sim.nearest(s.x,s.z,1),half=sim.snap(s.x,s.z,TOWER.r)?.9:.45;l=p?[[p.x-half,p.z],[p.x+half,p.z]]:[];}
   if(l.length>1&&sim.wallPath(l,state.size,Math.min(.7,.4+lineLen(l)*.03))!==null){s.did=true;wallGhost.show(l,state.size,true);/* the wall rises in it */climb={line:l,len:lineLen(l),t:0,secs:Math.min(.7,.4+lineLen(l)*.03),at:0};sound.built('wall',Math.min(.7,.4+lineLen(l)*.03));/* SAND-8 */}}
  else if(s.tool==='flag'){const t=sim.flagAt(s.x,s.z);if(t){t.flag=(t.flag+1)%FLAG_COLOURS.length;s.did=true;}}
  if(s.did&&(s.tool==='tower'||s.tool==='wall')&&props.makeRoom(Math.min(s.walls,sim.walls.length)))syncTowers(0);/* SAND-10: the ball or a flag under it hops aside */
  plan.end(s.did);touched();if(s.did){later=s.tool;built();}}
 function touched(){dirty=true;set({canUndo:plan.canUndo});wake();}

 // ---- pointers: one builds, two move the camera
 /** hovering asks for the surface's place once after a resize, not per move */let sized=true;const measureOnce=()=>{if(sized||!box){sized=false;measure();}};
 let el:HTMLElement|null=null;const pts=new Map<number,{x:number;y:number}>();let pinch:{d:number;a:number;cx:number;cy:number}|null=null,pan:{x:number;y:number}|null=null;
 const two=()=>{const [a,b]=[...pts.values()];return {d:Math.hypot(a.x-b.x,a.y-b.y),a:Math.atan2(b.y-a.y,b.x-a.x),cx:(a.x+b.x)/2,cy:(a.y+b.y)/2};};
 function slide(dx:number,dy:number){const k=18*pose.zoom/Math.max(320,el?.clientHeight??700),c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);pose.tx=Math.max(2.5,Math.min(13.5,pose.tx-(dx*c+dy*s)*k));pose.tz=Math.max(4,Math.min(11.5,pose.tz-(dy*c-dx*s)*k*1.3));fit();}
 const down=(e:PointerEvent)=>{if(e.pointerType==='mouse'&&e.button===2){pan={x:e.clientX,y:e.clientY};el?.setPointerCapture(e.pointerId);return;}if(e.pointerType==='mouse'&&e.button!==0)return;
  pts.set(e.pointerId,{x:e.clientX,y:e.clientY});try{el?.setPointerCapture(e.pointerId);}catch{/* a synthetic pointer */}
  if(pts.size===1)begin(e.pointerId,e.clientX,e.clientY,e.pointerType!=='mouse');
  else if(pts.size===2){if(grab.held)letGo(grab.held.t<.32||!grab.held.moved);if(stroke)end(performance.now()-stroke.t0<320||!stroke.did);pinch=two();}wake();e.preventDefault();};
 const moved=(e:PointerEvent)=>{if(pan){slide(e.clientX-pan.x,e.clientY-pan.y);pan={x:e.clientX,y:e.clientY};wake();return;}const p=pts.get(e.pointerId);
  if(!p){if(e.pointerType==='mouse'&&state.phase==='play'){measureOnce();if(grab.hoverAt(e.clientX,e.clientY)){cursor('grab');hidePreview();wake();return;}cursor('');}
   if(e.pointerType==='mouse'&&state.tool==='tower'&&state.phase==='play'){preview(e.clientX,e.clientY);wake();}else if(e.pointerType==='mouse'&&state.tool==='smooth'&&state.phase==='play'){const q=pick(e.clientX,e.clientY);handAt=q&&[q.x,q.z];wake();}return;}p.x=e.clientX;p.y=e.clientY;
  if(pts.size>=2&&pinch){const t=two();pose.zoom=Math.max(.42,Math.min(1.7,pose.zoom*pinch.d/Math.max(20,t.d)));let da=t.a-pinch.a;if(da>Math.PI)da-=2*Math.PI;if(da<-Math.PI)da+=2*Math.PI;pose.yaw=Math.max(yawC-.7,Math.min(yawC+.7,pose.yaw-da));slide(t.cx-pinch.cx,t.cy-pinch.cy);pinch=t;fit();wake();}
  else if(grab.held?.id===e.pointerId){grab.move(e.clientX,e.clientY);lastInput=performance.now();wake();}/* SAND-10 */
  else if(stroke&&stroke.id===e.pointerId)strokeMove(e);};
 const up=(e:PointerEvent)=>{if(pan){pan=null;return;}if(!pts.delete(e.pointerId))return;if(pts.size<2)pinch=null;if(grab.held?.id===e.pointerId){if(e.type!=='pointercancel')grab.move(e.clientX,e.clientY);letGo(e.type==='pointercancel');}if(stroke&&stroke.id===e.pointerId)end(e.type==='pointercancel');wake();};
 const left=()=>{grab.leave();if(!grab.held)cursor('');if(!stroke){hidePreview();wake();}};
 const wheel=(e:WheelEvent)=>{pose.zoom=Math.max(.42,Math.min(1.7,pose.zoom*Math.exp(e.deltaY*.0012)));fit();e.preventDefault();wake();};
 const menu=(e:Event)=>e.preventDefault();
 const TOOL_KEYS:SandKit[]=['wall','tower','dig','pile','smooth'];
 const key=(e:KeyboardEvent)=>{if(state.phase!=='play'||e.metaKey||e.ctrlKey||e.altKey)return;const k=e.key.toLowerCase();
  if(k==='q'||k==='e'){pose.yaw=Math.max(yawC-.7,Math.min(yawC+.7,pose.yaw+(k==='q'?.2:-.2)));fit();wake();}
  else if(k>='1'&&k<='5'){if(e.repeat)return;const t=TOOL_KEYS[+k-1];if(state.tool===t)api.choose(t,state.choice[t]?0:1);else {api.setTool(t);api.showPair(t);}}else if(k==='delete'||k==='backspace'){if(throwAway())e.preventDefault();}/* SAND-10 */else if(k==='z')api.undo();else if(k==='b'){if(!e.repeat)api.chargeWave();}else if(k==='c')api.nextView();else if(k==='escape')api.exit();};
 const keyUp=(e:KeyboardEvent)=>{if(e.key.toLowerCase()==='b')api.releaseWave();},blur=()=>api.cancelWave();
 const resize=()=>{measure();sized=true;const c=renderer.domElement;aspect=(c.clientWidth||1)/(c.clientHeight||1);fit();wake();};
 /** Tab hidden: the sea stands still (no frames) and the castle as built is saved. */
 const vis=()=>{if(document.hidden){api.cancelWave();if(grab.held)letGo(true);sim.settle();}else wake();};


 // ---- the loop
 let hideCss:HTMLStyleElement|null=null;
 let frame=0,last=0,slot=0,idle=0,time=0,disposed=false,cover:(()=>void)|null=null,shadowAuto=true,wetTo=BEACH.sea+.05,outT=0,appliedState=false;
 const gaps=new Float32Array(900);let gapN=0;
 const stats={islandDraws:0,frames:0,workMs:0,workMax:0,gapMax:0,calls:0,tris:0,islandCalls:0,asleepFrames:0};
 let stepsAt=0;const frameMs=coarse?33:16;/* SAND-4 owns the frame-rate rule; the field blending below works at any rate */
 const keep={tone:renderer.toneMapping,auto:renderer.autoClear};
 // The island behind the plot is frozen, so its picture only changes when this camera moves: while the camera is still the island is
 // NOT drawn again: its last frame is kept in a texture (one copy when the camera stops) and laid down as one quad.
 const bgMat=new T.ShaderMaterial({uniforms:{t:{value:null as T.Texture|null}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D t;varying vec2 v;void main(){gl_FragColor=vec4(texture2D(t,v).rgb,1.);}',depthTest:false,depthWrite:false,toneMapped:false});
 const bgScene=new T.Scene(),bgCam=new T.OrthographicCamera(-1,1,1,-1,0,1),bgQuad=new T.Mesh(new T.PlaneGeometry(2,2),bgMat);bgQuad.frustumCulled=false;bgScene.add(bgQuad);
 let bg:T.FramebufferTexture|null=null,bgKey='',camKey='',still=0;const zero=new T.Vector2(0,0);
 let standing:T.Scene|null=null,showPeople:(()=>void)|null=null,slow=0;/* SAND-9: palms and huts on the building ground; the governor's count of slow frames */
 const plain=plainR;/* the comic look wraps renderer.render (lib/graphics/comicLook.ts): the island draws through it, the plot straight onto the canvas after it */
 function draw(){
  const gl=renderer.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,key=`${pose.yaw},${pose.pitch},${pose.zoom},${pose.tx},${pose.tz},${aspect},${blend},${W},${H}`;
  if(key!==camKey){camKey=key;still=0;}else still++;
  renderer.setRenderTarget(null);renderer.autoClear=true;
  if(still>=2&&bg&&bgKey===key){plain(bgScene,bgCam);stats.islandCalls=0;}
  else{renderer.render(island,cam);stats.islandCalls=renderer.info.render.calls;stats.islandDraws++;
   if(still>=1){try{renderer.setRenderTarget(null);if(!bg||bg.image.width!==W||bg.image.height!==H){bg?.dispose();bg=new T.FramebufferTexture(W,H);bg.minFilter=bg.magFilter=T.NearestFilter;bgMat.uniforms.t.value=bg;}renderer.copyFramebufferToTexture(bg,zero);bgKey=key;}catch{bgKey='';}}}
  const tone=renderer.toneMapping;renderer.toneMapping=T.NoToneMapping;renderer.autoClear=false;renderer.clearDepth();
  try{if(standing?.children.length)plain(standing,cam);/* SAND-9 */plain(view,cam);}finally{renderer.toneMapping=tone;renderer.autoClear=keep.auto;}
  stats.calls=renderer.info.render.calls;stats.tris=renderer.info.render.triangles;}
 function tick(now:number){frame=0;if(disposed)return;if(document.hidden){last=0;return;}/* vis wakes it */
  const live=!sim.asleep||!!stroke||grab.busy||sim.rising>0||now-hoverAt<150||!!glide||blend<1||state.phase!=='play'||liveGrains>0||pinch!==null||pan!==null;
  const busy=!!stroke||grab.busy||now-lastInput<500||sim.rising>0/* SAND-4: with a finger on the sand every device draws at 60; a phone falls back to 30 half a second after */,interval=live?(busy?16:frameMs):AMBIENT_MS;if(now-slot<interval-2){frame=requestAnimationFrame(tick);return;}
  const gap=last?now-last:0,dt=Math.min(.1,gap/1000);if(last&&live){if(gap>stats.gapMax)stats.gapMax=gap;gaps[gapN++%gaps.length]=gap;}last=now;slot=now;const t0=performance.now();
  time+=dt;U.uTime.value=time;
  if(state.phase==='in'){blend=Math.min(1,blend+dt/IN_S);U.uAppear.value=Math.min(1,blend*1.8);if(blend>=1){set({phase:'play'});sim.startWaves((Math.random()*4294967296)>>>0);}}
  else if(state.phase==='out'){outT+=dt;blend=Math.max(0,1-outT/OUT_S);U.uAppear.value=Math.min(1,blend*1.6);if(blend<=0){close();return;}}
  work(dt);// SAND-4: the tools work every drawn frame, not at the sim's beat
  if(eng.advance(dt,!!stroke,dirty)){dirty=false;shadeDue=true;syncTowers(dt);}else if(sim.towers.some(t=>!t.alive&&(t.sunk??0)<1))syncTowers(dt);
  if(state.phase==='play'&&props.flags.length)props.tide((x,z)=>eng.under(x,z).water,dt,grab.held?.flag??null);
  if(shade&&shadeDue){shadeDue=false;shade.update();}
  syncCrumbs(dt);sound.frame(dt,heardSim,stroke);/* SAND-8 */
  U.uSea.value+=(sim.sea-U.uSea.value)*Math.min(1,dt*4);U.uSwell.value=sim.seaState?.drawn??0;U.uAlone.value=aspect<1?1:0;wetTo=Math.max(sim.sea+.04,wetTo-dt*.012);U.uWetTo.value=wetTo;
  if(state.phase==='play'){if(state.rest&&sim.seaState?.ready(sim.seaTime))set({rest:0});if(state.charging)sim.seaState?.hold(charge(now));if(state.undoHint&&now>undoHintTo)set({undoHint:false});const r=sim.takeReport();if(r)judged(r);}
  if(glide){glide.t=Math.min(1,glide.t+dt/.4);const v=VIEWS()[viewIdx],e=glide.t*glide.t*(3-2*glide.t),f=glide.from;
   pose.yaw=f.yaw+(v.yaw-f.yaw)*e;pose.pitch=f.pitch+(v.pitch-f.pitch)*e;pose.zoom=f.zoom+(v.zoom-f.zoom)*e;pose.tx=f.tx+(v.tx-f.tx)*e;pose.tz=f.tz+(v.tz-f.tz)*e;if(glide.t>=1)glide=null;}
  holdTool(dt);placeCamera();grab.frame(dt);/* SAND-10: with this picture's camera and the newest pointer position */if(Math.hypot(grab.goalAt.x-goalAt.x,grab.goalAt.z-goalAt.y)>.005){goalAt.set(grab.goalAt.x,grab.goalAt.z);shade?.update();}/* its shadow goes along, in the hand too */U.uEye.value.copy(cam.position).applyMatrix4(inv);draw();
  // SAND-9: frames that keep coming late while only the plot runs: a lighter tier (the field, the water and the undo steps move over)
  if(eng.fit&&state.phase==='play'&&live&&gap>0&&still>3){slow=gap>interval*1.65?slow+1:Math.max(slow<0?slow:0,slow-.35);if(slow<0)slow++;if(slow>40&&!stroke&&!grab.held&&!sim.rising)slow=eng.lighter()?-150:0;}

  const w=performance.now()-t0;stats.frames++;stats.workMs+=w;if(w>stats.workMax&&stats.frames>3)stats.workMax=w;
  if(live)idle=0;else{idle+=dt;stats.asleepFrames++;}
  if(!live&&(idle>IDLE_STOP_S||document.hidden)){last=0;return;}// stopped: an input wakes it
  frame=requestAnimationFrame(tick);}
 function wake(){idle=0;if(!frame&&!disposed&&!document.hidden){last=0;slot=0;frame=requestAnimationFrame(tick);}}

 // ---- the Wave button: hold to charge, let go to send
 const CHARGE_TAP_MS=150;let chargeAt=0,undoHintTo=0;const charge=(now:number)=>Math.max(0,Math.min(1,(now-chargeAt-CHARGE_TAP_MS)/(CHARGE_S*1000-CHARGE_TAP_MS)));
 // ---- after a bigger wave: the listeners (the football goals)
 const onBuilt=new Set<(what:SandBuilt)=>void>(),onWave=new Set<(r:SandReport)=>void>();
 function judged(r:SandReport){const now=performance.now();
  if(r.strength>.9&&r.touched&&fresh('undo')){hintSeen('undo');undoHintTo=now+7000;set({undoHint:true});}if(!stroke&&!grab.held)sim.settle();onWave.forEach(f=>f(r));}
 const makeProbe=()=>{const sun=islandSun(island),WHITE:RGB=[.98,.98,.96],TAN:RGB=[.86,.75,.6];return sun?createProbe([{c:WHITE},{c:WHITE,shade:true},{c:TAN},{c:TAN,shade:true},...FLAG_COLOURS.map(f=>({c:new T.Color(f).convertLinearToSRGB().toArray() as RGB}))],cam,sun):null;};
 /** The island's own displayed sand and sea colours at this beach: the plot is drawn in them, so its rim disappears into the island. */
 function sampleIsland(){try{const gl=renderer.getContext(),px=new Uint8Array(4),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;
   const save={b:blend};blend=1;placeCamera();renderer.setRenderTarget(null);renderer.autoClear=true;renderer.render(island,cam);
   renderer.setRenderTarget(null);const read=(pts2:[number,number][])=>{const got:number[][]=[];for(const [x,z] of pts2){tmpV.set(x,z<0?BEACH.sea:baseAt(Math.min(12,z),x),z);toWorld(tmpV).project(cam);if(Math.abs(tmpV.x)>.98||Math.abs(tmpV.y)>.98)continue;
      gl.readPixels(Math.round((tmpV.x*.5+.5)*W),Math.round((tmpV.y*.5+.5)*H),1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);if(px[3]>0)got.push([px[0]/255,px[1]/255,px[2]/255]);}
    got.sort((a,b)=>(a[0]+a[1]+a[2])-(b[0]+b[1]+b[2]));return got.length?got[got.length>>1]:null;};
   const s=read([[2.5,11.2],[13.5,11.2],[1.2,9.5],[14.8,9.5],[8,11.7],[4,10.6],[12,10.6]]);
   // SAND-6: the sand view looks down past the open sea, so the water is read from where a player stands and looks out
   const far=cam.far;cam.far=140;toWorld(cam.position.set(8,BEACH.sea+5,9));toWorld(tmpV.set(8,BEACH.sea,-14));cam.lookAt(tmpV);cam.updateMatrixWorld();cam.updateProjectionMatrix();
   /* SAND-20: known colours in the island's own light: white and sand in the sun and in the shade, then the flags */const probe=makeProbe();if(probe)island.add(probe.mesh);
   let seen:(RGB|null)[]=[],skyNow:RGB|null=null;try{renderer.render(island,cam);renderer.setRenderTarget(null);if(probe)seen=probe.read(gl,W,H);
    const q:number[][]=[];for(const [u,v] of [[.2,.9],[.35,.9],[.5,.9],[.65,.9],[.8,.9]]){gl.readPixels(Math.round(u*W),Math.round(v*H),1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);if(px[3])q.push([px[0]/255,px[1]/255,px[2]/255]);}q.sort((a,b)=>a[0]+a[1]+a[2]-b[0]-b[1]-b[2]);skyNow=(q[q.length>>1] as RGB|undefined)??null;}finally{if(probe){island.remove(probe.mesh);probe.dispose();}}
   const w=read([[8,-6],[4,-7],[12,-7],[6,-9],[10,-9],[2,-9],[14,-9]]),o=read([[8,-34],[0,-36],[16,-36],[4,-42],[12,-42],[-6,-40],[22,-40]]);cam.far=far;cam.updateProjectionMatrix();placeCamera();
   // only believable colours are taken (a prop or a person under a sample point would tint the whole beach)
   const fresh=!!s&&s[0]>.2&&s[0]>=s[2]-.06/* moonlit sand is a cool grey */;if(s&&fresh)U.uSandCol.value.set(s[0],s[1],s[2]);
   {const c=U.uSandCol.value,k=(v:number,day:number)=>Math.max(.35,Math.min(1,v/day)),L=U.uLight.value,D=U.uDim.value,S=U.uShadeK.value,[wl,ws,tl,ts,...fl]=seen,ok=!!(wl&&ws&&tl&&ts)&&wl.every((v,i)=>v>.2&&v>=ws[i]-.03);
    U.uDay.value=k(c.x,.8);L.set(U.uDay.value,k(c.y,.71),k(c.z,.6));/* SAND-6: foam, flags and the goal stand in the same light as the beach */if(skyNow&&skyNow[0]+skyNow[1]+skyNow[2]>.15)U.uSky.value.set(skyNow[0],skyNow[1],skyNow[2]);
    if(ok){/* SAND-20: measured, not guessed. The shade a touch softer than the island's: the sand stays pleasant */const soft=(q:number)=>Math.max(.4,Math.min(1,q+.05*(1-q)));L.set(wl![0]/.98,wl![1]/.98,wl![2]/.96);D.set(ws![0]/.98,ws![1]/.98,ws![2]/.96);S.set(soft(ts![0]/tl![0]),soft(ts![1]/tl![1]),soft(ts![2]/tl![2]));}
    else D.copy(L).multiply(tmpV.set(.62,.61,.72));
    fl.forEach((f,i)=>{if(ok&&f)flagTints[i].setRGB(f[0]/L.x,f[1]/L.y,f[2]/L.z);});}
   /* the sand keeps the island's own colour, untinted (owner, Dec 22) */
   /* Dec 22: these are read along the sea from the look-out, where a beach's sky and glare change them (blue here, lilac there); looked down on, as in this view, the island's sea has one hue by day and at
    * sunset (144,182,190 and 131,165,170 of 255, measured in pairs of both views): that hue, as bright as this beach's own reading. By night the reading stays. */
   const seen2=(v:readonly number[]|null|undefined,to:T.Vector3,r:number)=>{if(!v||!(v[2]>v[0]+.08))return;const B=Math.min(.765,v[2]),k=Math.max(0,Math.min(1,(v[2]-.58)/.07));to.set(v[0]+(r*B-v[0])*k,v[1]+(.963*B-v[1])*k,v[2]+(B-v[2])*k);};
   seen2(w,U.uSeaCol.value,.785);seen2(o,U.uDeepCol.value,.765);
   blend=save.b;}catch{/* keep the defaults */}
  const c=U.uSandCol.value;const l=U.uLight.value;sandInst.setRGB(c.x/l.x,c.y/l.y,c.z/l.z);}
 function close(){if(disposed)return;disposed=true;freePlates();showPeople?.();showPeople=null;sound.close();/* SAND-8 */cancelAnimationFrame(frame);frame=0;
  el?.removeEventListener('pointerdown',down);el?.removeEventListener('pointermove',moved);el?.removeEventListener('pointerup',up);el?.removeEventListener('pointercancel',up);el?.removeEventListener('pointerleave',left);el?.removeEventListener('wheel',wheel);el?.removeEventListener('contextmenu',menu);
  window.removeEventListener('keydown',key);window.removeEventListener('keyup',keyUp);window.removeEventListener('blur',blur);window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',vis);
  eng.dispose();openShore(null);shade?.dispose();froth.dispose();U.uRipple.value.dispose();(standing?.userData.free as (()=>void)|undefined)?.();for(const g of [lieGeo,sandGeo,innerGeo,outerGeo,towerGeo,flagGeo,crumbMesh.geometry,ring.geometry,lineMesh.geometry,guideMesh.geometry])g.dispose();for(const m of [lieMat,sandMat,waterMat,outerMat,towerMat,propMat,overMat,ghostMat,softMat,bgMat])m.dispose();grab.dispose();wallGhost.dispose();held.dispose();toolShadeMat.dispose();dress.dispose();bg?.dispose();bgQuad.geometry.dispose();
  if(appliedState){renderer.shadowMap.autoUpdate=shadowAuto;renderer.toneMapping=keep.tone;renderer.autoClear=keep.auto;}
  document.querySelector('.town-app')?.classList.remove('room-inpage-inside');hideCss?.remove();
  sharpenPixels();
  const c=cover;cover=null;c?.();/* the island's loop and sound come back; its camera never moved */
  delete (window as unknown as {__sand?:unknown}).__sand;ports.onClosed();}

 // Sharpness (Dec 22 2026): only the island's loop steps the pixel ratio down, and it sleeps in here, so a phone that came in cool stayed at up
 // to 3.0 for the whole visit, at 30-60 frames a second. A phone builds at 2.0 at most (44 % of the pixels of 3.0) and gets its own ratio
 // back at Done, with one picture drawn at once so no empty canvas shows. `?sandpx=0` = as before.
 const SAND_PX=2;let ratioWas=0;const viewWas=new T.Vector4();
 const setRatio=(r:number)=>{renderer.getViewport(viewWas);renderer.setPixelRatio(r);renderer.setViewport(viewWas);};
 const softenPixels=()=>{const r=renderer.getPixelRatio();if(!coarse||r<=SAND_PX||/[?&]sandpx=0/.test(location.search))return;ratioWas=r;setRatio(SAND_PX);};
 const sharpenPixels=()=>{if(!ratioWas)return;const r=ratioWas;ratioWas=0;try{setRatio(r);renderer.setRenderTarget(null);renderer.render(island,cam);}catch(e){console.error('sand: ratio',e);}};
 /* every program is there before the first picture. A colour per piece is part of a program, and three makes that list at its first use */for(const m of [towersMesh,flagsMesh,crumbMesh])if(!m.instanceColor)m.setColorAt(0,new T.Color(1,1,1));
 yield {scene:view,cam};if(shade)yield {scene:shade.scene,cam:shade.cam,target:shade.target};yield {scene:bgScene,cam:bgCam};
 /* ... also the colour plates' (sampleIsland): this one keeps their program until they were read */let plates=makeProbe();if(plates)yield {beside:plates.mesh};const freePlates=()=>{plates?.dispose();plates=null;};
 /* SAND-24 */let pairOff=0;
 const api={
  spotId:spot.id,/** made, but not wanted any more */close,
  get view(){return state;},subscribe(f:()=>void){listeners.add(f);return()=>{listeners.delete(f);};},
  /** The island pauses and the camera starts its move in. */
  open(){/* the player may have moved while it was made */from.p.copy(town.position);from.q.copy(town.quaternion);from.fov=town.fov;from.near=town.near;from.far=town.far;cover=holdIslandCover();try{showPeople=hidePeople(island,ports.people?.()??[]);}catch(e){console.error('sand: people',e);}/* owner: the character never shows here */setTimeout(()=>{if(!disposed)sound.open();},0);/* SAND-8; on its own: 45 ms on a slow phone */document.querySelector('.town-app')?.classList.add('room-inpage-inside');
   // the rooms' class hides the island HUD by visibility; a few of its children set their own (the minimap's arrow): they go too
   hideCss=document.createElement('style');hideCss.textContent='.town-app.room-inpage-inside>:not(.town-scene):not([data-room-layer]) *{visibility:hidden!important}';document.head.appendChild(hideCss);shadowAuto=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;appliedState=true;softenPixels();
   aspect=town.aspect;if(eng.fit&&aspect>=1)try{standing=standingOn(island,root.matrix,A);eng.clearGround?.((standing?.userData.stands as ((x:number,z:number,r:number)=>boolean)|undefined)??(()=>false));}catch(e){console.error('sand: what stands on the beach',e);}sampleIsland();freePlates();syncTowers(0);
   if(eng.kind==='physics')try{const all=root.children.filter(o=>!o.visible)/* SAND-19: the hand's ring and marks too */,was=all.map(o=>o.visible),n=crumbMesh.count;for(const o of all)o.visible=true;crumbMesh.count=1;placeCamera();const tone=renderer.toneMapping;renderer.toneMapping=T.NoToneMapping;/* as draw() */try{plain(view,cam);}finally{renderer.toneMapping=tone;}all.forEach((o,i)=>{o.visible=was[i];});crumbMesh.count=n;}catch{/* not warmed */}/* SAND-9: every program is ready before the first frame */
   window.addEventListener('keydown',key);window.addEventListener('keyup',keyUp);window.addEventListener('blur',blur);window.addEventListener('resize',resize);document.addEventListener('visibilitychange',vis);wake();},
  /** The HUD's input surface. */
  attach(node:HTMLElement|null){if(el===node)return;el=node;measure();if(!node)return;node.addEventListener('pointerdown',down);node.addEventListener('pointermove',moved);node.addEventListener('pointerup',up);node.addEventListener('pointercancel',up);node.addEventListener('pointerleave',left);node.addEventListener('wheel',wheel,{passive:false});node.addEventListener('contextmenu',menu);},
  /** SAND-10: the HUD's bin (null = gone); the goal, ball and flags (probes) */bin(node:HTMLElement|null){binEl=node;},props,
  /** Called after every finished stroke, undo and reset; `api.sim` / `api.castle` hold the result. Returns the unsubscribe. */
  onBuilt(f:(what:SandBuilt)=>void){onBuilt.add(f);return()=>{onBuilt.delete(f);};},
  /** Called when a bigger wave has passed and drained: `sent` = the Wave button's, `strength` = how long it was held 0..1 (count a goal from about .5 up), `dry` = the ball stayed dry. Returns the unsubscribe. */
  onBigWave(f:(r:SandReport)=>void){onWave.add(f);return()=>{onWave.delete(f);};},
  /** The castle as the player built it (sandPlan.ts), whether it is the player's, and the spot. */
  get castle(){return plan.castle;},get mine(){return plan.mine;},spot,
  setTool(tool:SandTool){if(grab.held)letGo(true);if(stroke)end(true);hidePreview();set({tool,pair:null});},
  setSize(size:WallSize){set({size,choice:{...state.choice,wall:size==='l'?1:0}});},
  /** SAND-24: a tool's button: it is taken at once with its last choice and shows its two; on the tool in hand the two open and close. */
  tapTool(tool:SandKit){const open=state.tool!==tool||state.pair!==tool;if(state.tool!==tool)api.setTool(tool);api.showPair(open?tool:null);},
  showPair(pair:SandKit|null){clearTimeout(pairOff);set({pair});},
  /** One of the two pictures: it is taken; they close by themselves a moment later. */
  choose(tool:SandKit,i:SandChoice){if(grab.held)letGo(true);if(stroke)end();hidePreview();kept[tool]=i;set({tool,pair:tool,choice:{...state.choice,[tool]:i},size:(tool==='wall'?i:state.choice.wall)?'l':'m'});clearTimeout(pairOff);pairOff=window.setTimeout(()=>{if(!disposed&&state.pair===tool)set({pair:null});},700);},
  /** SAND-2: the camera button: the next of the 4 views (a stroke in progress ends normally first). Returns the view (0..3). */
  nextView(){if(grab.held)letGo();if(stroke)end();const vs=VIEWS();viewIdx=(viewIdx+1)%vs.length;const v=vs[viewIdx];yawC=v.yaw;
   // turn the short way round
   let fy=pose.yaw;while(fy-v.yaw>Math.PI)fy-=2*Math.PI;while(v.yaw-fy>Math.PI)fy+=2*Math.PI;pose.yaw=fy;
   if(reduced){Object.assign(pose,{yaw:v.yaw,pitch:v.pitch,zoom:v.zoom,tx:v.tx,tz:v.tz});glide=null;}else glide={from:{yaw:pose.yaw,pitch:pose.pitch,zoom:pose.zoom,tx:pose.tx,tz:pose.tz},t:0};
   wake();return viewIdx;},
  get viewIndex(){return viewIdx;},
  /** Takes back the last stroke (or the last Reset) while the waves roll on. */
  undo(){if(stroke||grab.held||state.phase!=='play'||!plan.undo())return;touched();syncTowers(0);set({undoHint:false});onBuilt.forEach(f=>f('undo'));},
  /** The Wave button goes down: the sea starts to draw back. Building goes on under another finger. */
  chargeWave(){if(state.phase!=='play'||state.charging||!sim.seaState?.ready(sim.seaTime))return;chargeAt=performance.now();set({charging:true});sound.charge();/* SAND-8 */wake();},
  /** ... comes up: one wave, as strong as it was held. Undo brings the castle back as it was now. */
  releaseWave(){if(!state.charging)return;if(grab.held)letGo();const k=charge(performance.now());if(state.holdHint)hintSeen('hold');plan.mark();sim.bigWave(k);sound.send(k);/* SAND-8 */set({charging:false,rest:sentWave(k).rest,canUndo:true,holdHint:false});wake();},
  /** ... is taken away (a system gesture, the tab hides): no wave. */
  cancelWave(){if(!state.charging)return;sim.seaState?.hold(0);sound.cancel();/* SAND-8 */set({charging:false});},
  /** The castle as you built it; with nothing to mend, the shape this beach started with. Undo brings it back. */
  reset(){if(state.phase!=='play')return;if(grab.held)letGo(true);if(stroke)end(true);plan.reset(spot.preset);syncTowers(0);touched();onBuilt.forEach(f=>f('reset'));},
  /** Any touch: the first-visit hand goes (for good). */
  hush(){if(state.hand)hintSeen('hand');if(state.hand)set({hand:false});},
  exit(){if(state.phase==='out')return;api.cancelWave();if(grab.held)letGo(true);if(stroke)end(true);sim.stopWaves();sim.settle();sound.leave();/* SAND-8 */ring.visible=false;outT=0;from.p.copy(town.position);from.q.copy(town.quaternion);set({phase:'out',hand:false});wake();},
  /** Measurements (the probes): grid, step cost, frame work, draws. */
  get stats(){const g=Array.from(gaps.subarray(0,Math.min(gapN,gaps.length))).sort((a,b)=>a-b);return {...stats,gapAvg:g.length?+(g.reduce((a,b)=>a+b,0)/g.length).toFixed(1):0,gapP95:g.length?+g[Math.floor(g.length*.95)].toFixed(1):0,over50:g.filter(x=>x>50).length,gapN:g.length,engine:eng.kind,simSteps:eng.simSteps-stepsAt,avgWorkMs:stats.frames?+(stats.workMs/stats.frames).toFixed(2):0,asleep:sim.asleep,towers:sim.towers.filter(t=>t.alive).length,wavesSoFar:sim.seaState?.born??0,...eng.stats(),standing:standing?.children.length??0,sandCol:U.uSandCol.value.toArray(),seaCol:U.uSeaCol.value.toArray(),/* SAND-20: what was measured in the island's light */light:{deep:U.uDeepCol.value.toArray(),white:U.uLight.value.toArray(),dim:U.uDim.value.toArray(),shade:U.uShadeK.value.toArray(),sky:U.uSky.value.toArray(),flags:flagTints.map(c=>c.toArray())}};},
  /** Plot metres -> client px (the probes drive real touches with it). */
  screenOf(x:number,z:number){const r=el?.getBoundingClientRect();if(!r)return null;tmpV.set(x,eng.cellHeight(x,z),z);toWorld(tmpV).project(cam);return {x:r.left+(tmpV.x*.5+.5)*r.width,y:r.top+(1-(tmpV.y*.5+.5))*r.height};},
  /** SAND-10 probes: any plot point -> client px; the drawn ball */pointOf(x:number,y:number,z:number){const o={x:0,y:0};measure();toScreen(x,y,z,o);return o;},ballMesh:grab.ballMesh,/** SAND-14 probes: the press took the ball, the goal or a flag in the hand */get holds(){return !!grab.held;},
  /** SAND-2 probes: the GPU detail layer's sample (null on the CPU-only tier) */detailProbe(){return eng.probe();},
  resetStats(){gapN=0;stats.frames=0;stats.workMs=0;stats.workMax=0;stats.gapMax=0;stepsAt=eng.simSteps;stats.asleepFrames=0;},
  /** the engine's own model (the classic sim, or the wide one's probes) and the engine */sim:(eng.kind==='classic'?eng.sim:eng.play) as SandSim,engine:eng,/** probes: which sand a screen point picks */pick(x:number,y:number){measure();return pick(x,y);},pose,
 };
 (window as unknown as {__sand?:unknown}).__sand=api;
 return api;
}
export type SandRoom=ReturnType<typeof createSandRoom>;
