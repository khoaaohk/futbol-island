/**
 * The under-water world: canvas in, a dive out. The page only talks to this file.
 *   const w = await createUnderWorld(canvas, {base:'/under/'}); w.start(); ... w.input.hold = true; ... w.dispose();
 * The first piece (the reef) is all it waits for; the others and the diver's rig come while you look and fade in out of the blue.
 */
import * as T from 'three';
import {paintSea} from './paint';
import {SIGHT,setBeams,setMood,waterUniforms} from './water';
import {decodePiece,depthIn,type Piece} from './tile';
import {groundGeometry,groundMaterial} from './ground';
import {createField,thingMaterial} from './field';
import {createSurface} from './surface';
import {createFish,type School} from './fish';
import {createCreatures} from './creatures';
import {createHalos,createMotes} from './motes';
import {bowShape,goalNet,goalShape,sternShape,wreckFrames,type Solid} from './wrecks';
import {createBalls} from './balls';
import {createSwim,type SwimEvent,type SwimInput} from './swim';
import {GLOW,GOAL,GOAL_FIND,LIMIT,LOST,NAMES,ORIGIN,START,STRETCH_PIECES,VENTS,type FindId} from './stretch';
import {HUES,H} from './kinds';
import {PIECE,PIECE_X0,PIECE_Z0} from './seaRegions';
import type {Diver} from './diver';

export type Tier=0|1|2;
export type UnderEvent=SwimEvent|{find:FindId;title:string;line:string}|{place:string};
export interface UnderOptions{/** The first piece, already on its way. */first?:Promise<Response>;base?:string;tier?:Tier;phone?:boolean;pixelRatio?:number;onEvent?:(e:UnderEvent)=>void;/** false: no diver (pictures of the sea alone). */diver?:boolean;reduced?:boolean}
const SCHOOLS:readonly School[]=[
 {x:-2,y:-1.9,z:3,rx:12,rz:9,ry:.35,turn:.3,n:64,fill:.42,w:.85,speed:1.5,size:.34,tall:1,colours:['#ffb52e','#ffd95e','#ff7a2f'],mark:0,near:true},
 {x:7,y:-2.2,z:-3,rx:6,rz:8,ry:.3,turn:1.2,n:34,fill:.5,w:.7,speed:1.1,size:.40,tall:1.25,colours:['#2f7bff','#53c2ff','#ffd84a'],mark:0,near:true},
 {x:-9,y:-2.0,z:9,rx:5,rz:4,ry:.25,turn:0,n:18,fill:.8,w:.9,speed:.7,size:.42,tall:1.45,colours:['#fff3d6','#ffffff','#1c2b4a'],mark:1,near:true},
 {x:2,y:-6.2,z:31,rx:15,rz:10,ry:.8,turn:.8,n:120,fill:.52,w:1.5,speed:2,size:.33,tall:.85,colours:['#58a8ff','#e9fbff','#ffd34d'],mark:2},
 {x:-20,y:-10.5,z:52,rx:4.6,rz:4.6,ry:.6,turn:0,n:150,fill:1,w:2.1,speed:1.9,size:.36,tall:.95,colours:['#7fb7d8','#f2fdff','#ffffff'],mark:0},
 {x:38,y:-7.2,z:9,rx:9,rz:12,ry:1.2,turn:.2,n:70,fill:.45,w:1.2,speed:1.6,size:.36,tall:1.15,colours:['#ff6f61','#ffb199','#fff0dc'],mark:1},
 {x:-44,y:-15.5,z:58,rx:9,rz:7,ry:1.5,turn:.5,n:60,fill:.4,w:1.1,speed:1.2,size:.34,tall:1.3,colours:['#8c5bff','#ff8ad8','#ffe27a'],mark:0},
];
export async function createUnderWorld(canvas:HTMLCanvasElement,o:UnderOptions={}){
 const phone=o.phone??(typeof matchMedia!=='undefined'&&matchMedia('(pointer: coarse)').matches),base=o.base??'/under/',events=o.onEvent??(()=>{});
 let tier:Tier=o.tier??0;const first=performance.now();
 const load=(i:number,j:number,early?:Promise<Response>)=>(early??fetch(`${base}${i}_${j}.bin`)).then(r=>{if(!r.ok)throw new Error('sea piece '+i+'_'+j+': '+r.status);return r.arrayBuffer();}).then(b=>decodePiece(i,j,b));
 const firstPiece=load(...STRETCH_PIECES[0],o.first);firstPiece.catch(()=>{});
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,stencil:false,powerPreference:'low-power'});renderer.toneMapping=T.NoToneMapping;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(68,1,.12,700),U=waterUniforms(),paint=paintSea(renderer,phone?384:512);U.uTex.value=paint.sea;U.uCarpet.value=paint.carpet;U.uSwell.value=paint.swell;U.uLampAt.value.set(GLOW.x,-24.5,GLOW.z,.0075);
 const rays=tier===0?3:tier===1?2:1,surface=createSurface(U,rays),field=createField(U,Math.min(2,rays)),ground=groundMaterial(U,rays),plain=thingMaterial(U,Math.min(2,rays),{one:true});scene.add(surface.group,field.group);
 const pieces=new Map<string,Piece>(),grounds:T.Mesh[]=[];
 const add=(p:Piece)=>{pieces.set(p.i+'_'+p.j,p);const m=new T.Mesh(groundGeometry(p),ground);m.name='under-ground';m.matrixAutoUpdate=false;m.renderOrder=2;grounds.push(m);scene.add(m);const l=field.lights.length;field.add(p);for(let k=l;k<field.lights.length;k+=4)halos.add(field.lights[k],field.lights[k+1],field.lights[k+2],hue(field.lights[k+3]));};
 const hue=(i:number)=>new T.Color(HUES[i]??HUES[0]),halos=createHalos(U,160);scene.add(halos.points);
 /** y of the floor (local metres). Past the pieces that are here: the depth of the nearest one that is. */
 let lastFloor=-20;const floor=(x:number,z:number)=>{const ix=x+ORIGIN.x,iz=z+ORIGIN.z,p=pieces.get(Math.floor((ix-PIECE_X0)/PIECE)+'_'+Math.floor((iz-PIECE_Z0)/PIECE));if(p)lastFloor=-depthIn(p,ix,iz);return lastFloor;};
 add(await firstPiece);
 // ---- What you bump into: round things from the pieces, boxes of the wrecks and the goal.
 let solids:Solid[]=[];const q=new T.Vector3();
 const push=(p:{x:number;y:number;z:number},r:number)=>{const S=field.solids;for(let i=0;i<S.length;i+=4){const dx=p.x-S[i],dy=p.y-S[i+1],dz=p.z-S[i+2],R=S[i+3]+r,d2=dx*dx+dy*dy+dz*dz;if(d2<R*R&&d2>1e-6){const k=R/Math.sqrt(d2);p.x=S[i]+dx*k;p.y=S[i+1]+dy*k;p.z=S[i+2]+dz*k;}}
  for(const s of solids){q.set(p.x,p.y,p.z).applyMatrix4(s.inv);if(Math.abs(q.x)>8||Math.abs(q.z)>14)continue;let hit=false;for(const b of s.boxes){const ax=q.x-b[0],ay=q.y-b[1],az=q.z-b[2],ox=b[3]+r-Math.abs(ax),oy=b[4]+r-Math.abs(ay),oz=b[5]+r-Math.abs(az);if(ox<=0||oy<=0||oz<=0)continue;hit=true;if(ox<=oy&&ox<=oz)q.x+=Math.sign(ax||1)*ox;else if(oy<=oz)q.y+=Math.sign(ay||1)*oy;else q.z+=Math.sign(az||1)*oz;}if(hit){q.applyMatrix4(s.mat);p.x=q.x;p.y=q.y;p.z=q.z;}}};
 const input:SwimInput={x:0,y:0,hold:false},swim=createSwim({floor,push,vents:VENTS,limit:LIMIT},START,e=>events(e)),S=swim.state;
 // ---- The rest of the scene: small parts first, the far ones when their floor is there.
 const share=tier===0?1:tier===1?.7:.45,fish=createFish(U,SCHOOLS,share);scene.add(fish.group);
 let creatures:ReturnType<typeof createCreatures>|null=null,motes:ReturnType<typeof createMotes>|null=null,balls:ReturnType<typeof createBalls>|null=null,diver:Diver|null=null,gone=false;
 const single=(g:T.BufferGeometry,m:T.Matrix4,mat:T.Material,name:string)=>{const e=new T.Mesh(g,mat);e.matrixAutoUpdate=false;e.matrix.copy(m);e.matrixWorldNeedsUpdate=true;e.name='under-'+name;g.computeBoundingSphere();scene.add(e);grounds.push(e);return e;};
 const net=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:'attribute vec3 aP;varying vec3 vP;varying vec2 vU;uniform float uTime;void main(){vec4 w=modelMatrix*vec4(position,1.);w.xz+=vec2(sin(uTime*1.1+w.y*2.),cos(uTime*.9+w.x*2.))*.03;vP=w.xyz;vU=aP.xy;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:(plain.fragmentShader.slice(0,plain.fragmentShader.indexOf('varying vec3 vP')))+'varying vec3 vP;varying vec2 vU;void main(){vec2 q=abs(fract(vU)-.5),w=fwidth(vU)*.6;float a=max(smoothstep(.40-w.x,.44,q.x),smoothstep(.40-w.y,.44,q.y));if(a<.35)discard;gl_FragColor=vec4(inWater(vec3(.80,.86,.82)*(.35+.65*exp(vP.y*.05)),vP),1.);\n#include <colorspace_fragment>\n}'});
 let bowMesh:T.Mesh|null=null;
 {const f=wreckFrames(floor);solids=[f.solids[1]];bowMesh=single(bowShape().geometry(),f.bow,plain,'bow');}
 const seen={x:0,y:0,z:0},rest=async()=>{
  const ps=await Promise.allSettled(STRETCH_PIECES.slice(1).map(async([i,j])=>{const p=await load(i,j);if(!gone)add(p);}));if(gone)return;for(const r of ps)if(r.status==='rejected')console.warn(r.reason);
  const f=wreckFrames(floor);solids=f.solids;single(sternShape().geometry(),f.stern,plain,'stern');single(goalShape().geometry(),f.goal,plain,'goal');single(goalNet().geometry(),f.goal,net,'net');
  const vents=VENTS.map(v=>({x:v.x,y:floor(v.x,v.z)+.05,z:v.z})),lost=LOST.map(b=>({x:b.x,y:floor(b.x,b.z)+b.up,z:b.z}));
  motes=createMotes(U,vents,lost,tier===2?110:210);scene.add(motes.points);balls=createBalls(U,lost,floor);scene.add(balls.group);
  const r=(n:number)=>{const v=Math.sin(n*127.1)*43758.5453;return v-Math.floor(v);},jl:[number,number,number,number,string][]=[];for(let i=0;i<13;i++){const x=GLOW.x+6+(r(i)-.5)*24,z=GLOW.z+(r(i+40)-.5)*20;jl.push([x,floor(x,z)+3.5+r(i+80)*8,z,.55+r(i+9)*.75,[HUES[H.glow],'#ff8be0',HUES[H.glowViolet]][i%3]]);}
  creatures=createCreatures(U,jl);scene.add(creatures.group);for(const j of jl)halos.add(j[0],j[1],j[2],new T.Color(j[4]).multiplyScalar(.7));world.resize();
 };
 // ---- The eye: behind and a little over the diver, eased; never in the floor, a wreck, a rock or the water line.
 const eye=new T.Vector3(),look=new T.Vector3(),want=new T.Vector3(),aim=new T.Vector3(),e0={x:0,y:0,z:0};let ready=false,pull=1;
 const follow=(dt:number)=>{const tall=camera.aspect<1,dist=(tall?4.5:5.1)-.7*(1-S.under),pt=S.pitch*.62,cp=Math.cos(pt),fx=Math.sin(S.yaw),fz=Math.cos(S.yaw),up=(tall?1.95:1.7)+.55*(1-S.under);
  want.set(S.x-fx*cp*dist,S.y-Math.sin(pt)*dist+up,S.z-fz*cp*dist);
  // at the surface the eye floats over the water; under it, under the ceiling: in between it goes straight through
  const deep=Math.max(0,Math.min(1,(-S.y-.25)/1.0)),k=deep*deep*(3-2*deep),roof=-.42;want.y=(1-k)*Math.max(want.y,.72)+k*Math.min(want.y,roof);
  const f=Math.max(floor(want.x,want.z)+.55,floor((want.x+S.x)/2,(want.z+S.z)/2)+.45);if(want.y<f)want.y=Math.min(f,k>.5?roof:9);
  aim.set(S.x+fx*cp*3.4,S.y+Math.sin(S.pitch*.8)*3.4+.30-.2*(1-k),S.z+fz*cp*3.4);
  // something solid between the diver and the eye: the eye comes closer, quickly in, slowly out
  let free=1;for(let i=1;i<=7;i++){const t=i/7;e0.x=S.x+(want.x-S.x)*t;e0.y=S.y+.35*(1-t)+(want.y-S.y)*t;e0.z=S.z+(want.z-S.z)*t;const x=e0.x,y=e0.y,z=e0.z;push(e0,.28);if(Math.abs(e0.x-x)+Math.abs(e0.y-y)+Math.abs(e0.z-z)>.02){free=Math.max(.24,(i-1)/7);break;}}
  pull+=(free-pull)*(ready?1-Math.exp(-dt*(free<pull?12:1.6)):1);want.set(S.x+(want.x-S.x)*pull,S.y+.35*(1-pull)+(want.y-S.y)*pull,S.z+(want.z-S.z)*pull);
  eye.lerp(want,ready?1-Math.exp(-dt*4.2):1);look.lerp(aim,ready?1-Math.exp(-dt*6.5):1);ready=true;
  const g=floor(eye.x,eye.z)+.42;if(eye.y<g)eye.y=g;camera.position.copy(eye);camera.lookAt(look);};
 const hemi=new T.HemisphereLight('#ffffff','#7fb6c4',2.2),sun=new T.DirectionalLight('#fff3d8',1.7);sun.position.copy(U.uSunDir.value).multiplyScalar(10);scene.add(hemi,sun);const fog=new T.Fog('#139fc6',4,60);scene.fog=fog;
 const got=new Set<FindId>();let where='',breathe=0,goalSide=0;const gp=new T.Vector3();let goalInv:T.Matrix4|null=null;
 let detail=1;const MAX_TRIANGLES=76000;
 const stats={fps:0,worst:0,ms:0,draws:0,triangles:0,ratio:1,tier:tier as number,firstMs:performance.now()-first,pieces:1};
 const world={renderer,scene,camera,uniforms:U,input,swim,state:S,got,stats,field,surface,
  /** Set false to place the camera yourself (pictures). */
  autoCamera:true,
  /** Pictures: the diver stands here. */
  put(x:number,y:number,z:number,yaw:number,pitch=0){S.x=x;S.y=y;S.z=z;S.yaw=yaw;S.pitch=pitch;S.atTop=y>-.1;S.speed=0;ready=false;pull=1;},
  floor,
  step(dt:number){dt=Math.min(dt,.1);U.uTime.value+=dt;const t=U.uTime.value;if(dt>0)swim.step(dt,input);
   if(world.autoCamera)follow(dt);camera.updateMatrixWorld();U.uCam.value.copy(camera.position);U.uDiver.value.set(S.x,S.y,S.z);setMood(U,-camera.position.y);setBeams(U,camera.getWorldDirection(eyeDir));
   {const d=Math.max(0,-S.y),k=Math.exp(-d*.045);hemi.intensity=1.25+1.05*k;hemi.color.copy(fog.color).lerp(WHITE,.55+.25*k);hemi.groundColor.set('#6fa9bd');sun.intensity=.35+1.55*k;fog.color.setRGB(U.uAhead.value.x,U.uAhead.value.y,U.uAhead.value.z);fog.near=6;fog.far=70;}
   surface.frame(camera.position);creatures?.frame(t,S);balls?.frame(t,dt,S);
   if(diver)diver.frame(S,dt,!!o.reduced);
   // a breath every few seconds, faster when kicking
   breathe-=dt*(.7+.7*S.effort);if(breathe<0&&S.under>.5&&motes){breathe=3.1;motes.puff(S.x+Math.sin(S.yaw)*.62,S.y+.12,S.z+Math.cos(S.yaw)*.62,t,6);}
   if(balls&&dt>0){for(let i=0;i<LOST.length;i++){const l=LOST[i];if(!got.has(l.id)&&balls.near(i,S)<1.7){got.add(l.id);balls.take(i);diver?.cheer();motes?.puff(balls.at(i).x,balls.at(i).y,balls.at(i).z,t,14);events({find:l.id,title:l.title,line:l.line});}}
    // through the goal, between the posts and under the bar
    if(solids.length>2){goalInv??=solids[2].inv;gp.set(S.x,S.y,S.z).applyMatrix4(goalInv);const side=gp.z>0?1:-1;if(!got.has('goal')&&goalSide&&side!==goalSide&&Math.abs(gp.x)<2&&gp.y>-.2&&gp.y<1.95&&Math.abs(gp.z)<1){got.add('goal');diver?.cheer();motes?.puff(S.x,S.y,S.z,t,14);events({find:'goal',title:GOAL_FIND.title,line:GOAL_FIND.line});}goalSide=side;}}
   {let n='';for(const p of NAMES)if(Math.hypot(S.x-p.x,S.z-p.z)<p.r){n=p.name;break;}if(n!==where){where=n;if(n)events({place:n});}}
   field.look(camera,U.uSight.value,detail);renderer.render(scene,camera);stats.draws=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles;
   // the triangle budget: a heavy view gives up full models from the far end
   if(stats.triangles>MAX_TRIANGLES)detail=Math.max(.4,detail*.93);else if(stats.triangles<MAX_TRIANGLES*.84)detail=Math.min(1,detail*1.02);stats.pieces=pieces.size;},
  resize(){const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;stats.ratio=o.pixelRatio??Math.min(devicePixelRatio||1,phone?[1.5,1.3,1.1][tier]:2);renderer.setPixelRatio(stats.ratio);renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=w<h?70:56;camera.updateProjectionMatrix();motes?.size(h*stats.ratio,camera.fov);halos.size(h*stats.ratio,camera.fov);},
  rest,
  async addDiver(){if(o.diver===false)return;const m=await import('./diver');if(gone)return;diver=m.createDiver();scene.add(diver.root);diver.frame(S,0,true);},
  get diver(){return diver;},
  start(){wanted=true;if(running||document.hidden)return;running=true;last=0;raf=requestAnimationFrame(tick);},
  stop(){wanted=false;halt();},
  dispose(){gone=true;world.stop();document.removeEventListener('visibilitychange',vis);removeEventListener('resize',world.resize);surface.dispose();field.dispose();fish.dispose();creatures?.dispose();motes?.dispose();balls?.dispose();halos.dispose();diver?.dispose();grounds.forEach(m=>m.geometry.dispose());ground.dispose();plain.dispose();net.dispose();paint.dispose();renderer.dispose();},
 };
 let raf=0,last=0,due=0,running=false,wanted=false,slow=0;
 const halt=()=>{running=false;cancelAnimationFrame(raf);},vis=()=>{if(document.hidden)halt();else if(wanted)world.start();},gap=phone?1000/30:1000/60;
 /** 30 pictures a second on phones. Too slow for two seconds: fewer pixels first, then less far. */
 const tick=(now:number)=>{if(!running)return;raf=requestAnimationFrame(tick);if(last&&now<due-3)return;const dt=last?(now-last)/1000:gap/1000;due=Math.max(now,due)+gap>now+gap*1.5?now+gap:Math.max(now-gap,due)+gap;last=now;
  const a=performance.now();world.step(dt);stats.ms+=(performance.now()-a-stats.ms)*.05;stats.fps+=(1/Math.max(dt,.001)-stats.fps)*.05;stats.worst=Math.max(stats.worst*.995,dt*1000);
  slow=dt*1000>gap*1.35?slow+dt:Math.max(0,slow-dt*.5);if(slow>2&&o.tier===undefined&&tier<2){slow=0;tier=(tier+1) as Tier;stats.tier=tier;U.uSight.value=tier===1?58:48;world.resize();}};
 document.addEventListener('visibilitychange',vis);addEventListener('resize',world.resize);world.resize();U.uSight.value=[SIGHT,58,48][tier];follow(0);void seen;void GOAL;void bowMesh;
 return world;}
const eyeDir=new T.Vector3(),WHITE=new T.Color('#ffffff');
export type UnderWorld=Awaited<ReturnType<typeof createUnderWorld>>;
