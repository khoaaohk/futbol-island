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
import {clamAt,clamLid,findBalls,findsShape,RELIC_AT} from './finds';
import {createBalls} from './balls';
import {createSwim,type SwimEvent,type SwimInput} from './swim';
import {createSubmarine,SEAT,SUB,type SubEvent,type Submarine} from './drive';
import type {Sub} from './sub';
import {DEEP,DEEP_NEAR,GLOW,GOAL_FIND,LIMIT,LOST,NAMES,ORIGIN,REEF_FINDS,START,STERN,GOAL,STRETCH_PIECES,VENTS,type FindId} from './stretch';
import {HUES,H as HUE} from './kinds';
import {PIECE,PIECE_X0,PIECE_Z0} from './seaRegions';
import type {Diver} from './diver';

export type Tier=0|1|2;
export type UnderEvent=SwimEvent|SubEvent|'breath'|/** A training ball is on board (how many now), or a swimmer found one too heavy to carry. */{deep:number}|'heavy'|{find:FindId;title:string;line:string;credit?:string}|{place:string};
export interface UnderOptions{/** The first piece, already on its way. */first?:Promise<Response>;base?:string;tier?:Tier;phone?:boolean;pixelRatio?:number;onEvent?:(e:UnderEvent)=>void;/** false: no diver (pictures of the sea alone). */diver?:boolean;reduced?:boolean}
const SCHOOLS:readonly School[]=[
 // the welcome: a gold school that runs along the first swim and opens round you
 {x:-2.5,y:-1.45,z:-.5,rx:5.5,rz:5,ry:.2,turn:.3,n:92,fill:.9,w:.62,speed:1.6,size:.44,tall:1.1,colours:['#ffb84a','#ffe08a','#ff8a4a'],mark:0,near:true},
 {x:7,y:-2.4,z:-4,rx:6,rz:7,ry:.3,turn:1.2,n:26,fill:.4,w:.6,speed:1.1,size:.42,tall:1.25,colours:['#3d7cf2','#6cc4ff','#ffd84a'],mark:0,near:true},
 // the banded ones shut round the bright coral ("close the space")
 {x:-7.1,y:-2.6,z:4.8,rx:1.9,rz:1.7,ry:.2,turn:0,n:22,fill:1,w:.45,speed:.75,size:.36,tall:1.45,colours:['#fff3d6','#ffffff','#22355c'],mark:1,near:true},
 {x:2,y:-6.2,z:31,rx:15,rz:10,ry:.8,turn:.8,n:110,fill:.52,w:1.5,speed:2,size:.33,tall:.85,colours:['#58a8ff','#e9fbff','#ffd34d'],mark:2},
 {x:-20,y:-10.0,z:50,rx:5.2,rz:5.2,ry:.6,turn:0,n:140,fill:1,w:2.0,speed:1.9,size:.36,tall:.95,colours:['#7fb7d8','#f2fdff','#ffffff'],mark:0},
 {x:38,y:-7.2,z:9,rx:9,rz:12,ry:1.2,turn:.2,n:60,fill:.45,w:1.2,speed:1.6,size:.36,tall:1.15,colours:['#ff8f7a','#ffc2ae','#fff0dc'],mark:1},
 {x:-44,y:-15.5,z:58,rx:9,rz:7,ry:1.5,turn:.5,n:50,fill:.4,w:1.1,speed:1.2,size:.34,tall:1.3,colours:['#8c6bf0','#e79ad8','#ffe27a'],mark:0},
];
/** The most a picture may hold, whatever is in view (a phone's heat: AGENTS.md). */
export const MAX_TRIANGLES=79000,MAX_DRAWS=42;
export async function createUnderWorld(canvas:HTMLCanvasElement,o:UnderOptions={}){
 const phone=o.phone??(typeof matchMedia!=='undefined'&&matchMedia('(pointer: coarse)').matches),base=o.base??'/under/',events=o.onEvent??(()=>{});
 let tier:Tier=o.tier??0;const first=performance.now();
 const load=(i:number,j:number,early?:Promise<Response>)=>(early??fetch(`${base}${i}_${j}.bin`)).then(r=>{if(!r.ok)throw new Error('sea piece '+i+'_'+j+': '+r.status);return r.arrayBuffer();}).then(b=>decodePiece(i,j,b));
 const firstPiece=load(...STRETCH_PIECES[0],o.first);firstPiece.catch(()=>{});
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,stencil:false,powerPreference:'low-power'});renderer.toneMapping=T.NoToneMapping;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(68,1,.12,700),U=waterUniforms(),paint=paintSea(renderer,phone?384:512);U.uTex.value=paint.sea;U.uCarpet.value=paint.carpet;U.uSwell.value=paint.swell;U.uLampAt.value.set(GLOW.x,-24.5,GLOW.z,.0075);
 const rays=tier===0?3:tier===1?2:1,surface=createSurface(U,rays),field=createField(U,Math.min(2,rays)),ground=groundMaterial(U,rays),plain=thingMaterial(U,Math.min(2,rays),{one:true});scene.add(surface.group,field.group);
 const pieces=new Map<string,Piece>(),grounds:T.Mesh[]=[],floors:{m:T.Mesh;x:number;z:number}[]=[];
 const jobs:(()=>void)[]=[];let running=false;
 /** Work that arrives while you swim is done in small bites, one a picture. */
 const bite=(f:()=>void)=>new Promise<void>(ok=>{const g=()=>{if(!gone)f();ok();};if(running)jobs.push(g);else g();});
 const settle=()=>{for(const f of settlers)f();},settlers:(()=>void)[]=[];
 const add=(p:Piece)=>{pieces.set(p.i+'_'+p.j,p);const m=new T.Mesh(groundGeometry(p),ground);m.name='under-ground';m.matrixAutoUpdate=false;m.renderOrder=2;grounds.push(m);floors.push({m,x:p.x0-ORIGIN.x+PIECE/2,z:p.z0-ORIGIN.z+PIECE/2});scene.add(m);census=true;const l=field.lights.length;field.add(p);for(let k=l;k<field.lights.length;k+=4)halos.add(field.lights[k],field.lights[k+1],field.lights[k+2],hue(field.lights[k+3]));};
 let census=true,gone=false;const hue=(i:number)=>new T.Color(HUES[i]??HUES[0]),halos=createHalos(U,160);scene.add(halos.points);
 /** y of the floor (local metres). Past the pieces that are here: the depth of the nearest one that is. */
 let lastFloor=-20;const floor=(x:number,z:number)=>{const ix=x+ORIGIN.x,iz=z+ORIGIN.z,p=pieces.get(Math.floor((ix-PIECE_X0)/PIECE)+'_'+Math.floor((iz-PIECE_Z0)/PIECE));if(p)lastFloor=-depthIn(p,ix,iz);return lastFloor;};
 add(await firstPiece);
 // ---- What you bump into: round things from the pieces (soft ones give way a little), boxes of the wrecks, the goal, the finds.
 let boxes:Solid[]=[];const q=new T.Vector3(),near=new Float32Array(5*240);let nearN=0,nearX=1e9,nearZ=1e9,nearOf=0;
 /** The round things within reach, listed again after every two metres. */
 const gather=(x:number,z:number)=>{const V=field.solids;if(Math.abs(x-nearX)+Math.abs(z-nearZ)<2&&nearOf===V.length)return;nearX=x;nearZ=z;nearOf=V.length;nearN=0;for(let i=0;i<V.length&&nearN<240;i+=5){const dx=V[i]-x,dz=V[i+2]-z,r=V[i+3]+9.5;if(dx*dx+dz*dz<r*r){for(let k=0;k<5;k++)near[nearN*5+k]=V[i+k];nearN++;}}};
 /** `eye`: soft things give way to it. `firm`: the submarine goes round everything. */
 const push=(p:{x:number;y:number;z:number},r:number,eye=false,firm=false)=>{for(let i=0,e=nearN*5;i<e;i+=5){const soft=firm?0:near[i+4];if(eye&&soft)continue;const dx=p.x-near[i],dy=p.y-near[i+1],dz=p.z-near[i+2],R=near[i+3]+(eye?r*1.7:r),d2=dx*dx+dy*dy+dz*dz;if(d2<R*R&&d2>1e-6){const d=Math.sqrt(d2),k=1+(R/d-1)*(soft?.30:.65);p.x=near[i]+dx*k;p.y=near[i+1]+dy*k;p.z=near[i+2]+dz*k;}}
  for(const s of boxes){q.set(p.x,p.y,p.z).applyMatrix4(s.inv);if(Math.abs(q.x)>8||Math.abs(q.z)>14)continue;let hit=false;for(const b of s.boxes){const ax=q.x-b[0],ay=q.y-b[1],az=q.z-b[2],ox=b[3]+r-Math.abs(ax),oy=b[4]+r-Math.abs(ay),oz=b[5]+r-Math.abs(az);if(ox<=0||oy<=0||oz<=0)continue;hit=true;if(ox<=oy&&ox<=oz)q.x+=Math.sign(ax||1)*ox;else if(oy<=oz)q.y+=Math.sign(ay||1)*oy;else q.z+=Math.sign(az||1)*oz;}if(hit){q.applyMatrix4(s.mat);p.x=q.x;p.y=q.y;p.z=q.z;}}};
 const input:SwimInput={x:0,y:0,hold:false},swim=createSwim({floor,push:(p,r)=>{push(p,r);aside(p,r);},vents:VENTS,limit:LIMIT},START,e=>events(e)),S=swim.state;
 // ---- The submarine: its numbers (drive.ts) are always here, what you see of it (sub.ts) comes with the diver.
 const craft:Submarine=createSubmarine({floor,push:(p,r)=>{if(Math.hypot(p.x-nearX,p.z-nearZ)<6)push(p,r,false,true);else{/* on its way from far off: the list round you does not reach there */const V=field.solids;for(let i=0;i<V.length;i+=5){const dx=p.x-V[i],dz=p.z-V[i+2],R=V[i+3]+r;if(dx*dx+dz*dz>R*R)continue;const dy=p.y-V[i+1],d=Math.hypot(dx,dy,dz);if(d<R&&d>1e-3){const k=1+(R/d-1)*.65;p.x=V[i]+dx*k;p.y=V[i+1]+dy*k;p.z=V[i+2]+dz*k;}}const n=nearN;nearN=0;push(p,r,false,true);nearN=n;}},limit:LIMIT},S,e=>events(e)),H=craft.state;let sub:Sub|null=null,inSub=0,wake=0,held=0,heavy=0,poolD=9;const aboard=DEEP.map(()=>-1),pt=new T.Vector3(),ray=new T.Vector3(),wheel={v:0},puppet={...S};
 /** The parked hull is solid for a swimmer. */
 const aside=(p:{x:number;y:number;z:number},r:number)=>{if(!H.here||H.mode!=='swim')return;const dx=p.x-H.x,dy=(p.y-H.y)*.9,dz=p.z-H.z,R=1.0+r,d=Math.hypot(dx,dy,dz);if(d<R&&d>.01){const k=1+(R/d-1)*.4;p.x=H.x+dx*k;p.y=H.y+(p.y-H.y)*k;p.z=H.z+dz*k;}};
 // ---- The rest of the scene: small parts first, the far ones when their floor is there.
 const share=tier===0?1:tier===1?.7:.45,fish=createFish(U,SCHOOLS,share);scene.add(fish.group);
 let diver:Diver|null=null;
 const single=(g:T.BufferGeometry,m:T.Matrix4,mat:T.Material,name:string)=>{const e=new T.Mesh(g,mat);e.matrixAutoUpdate=false;e.matrix.copy(m);e.matrixWorldNeedsUpdate=true;e.name='under-'+name;g.computeBoundingSphere();scene.add(e);grounds.push(e);return e;};
 const net=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:'attribute vec3 aP;varying vec3 vP;varying vec2 vU;uniform float uTime;void main(){vec4 w=modelMatrix*vec4(position,1.);w.xz+=vec2(sin(uTime*1.1+w.y*2.),cos(uTime*.9+w.x*2.))*.03;vP=w.xyz;vU=aP.xy;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:(plain.fragmentShader.slice(0,plain.fragmentShader.indexOf('varying vec3 vP')))+'varying vec3 vP;varying vec2 vU;void main(){vec2 q=abs(fract(vU)-.5),w=fwidth(vU)*.6;float a=max(smoothstep(.40-w.x,.44,q.x),smoothstep(.40-w.y,.44,q.y));if(a<.35)discard;gl_FragColor=vec4(inWater(vec3(.80,.86,.82)*(.35+.65*exp(vP.y*.05)),vP),1.);\n#include <colorspace_fragment>\n}'});
 // Everything is made at once, behind the first still picture; what stands on a floor that is not here yet takes its height when it is.
 const lostY=(b:typeof LOST[number])=>({x:b.x,y:b.id==='team'?floor(STERN.x,STERN.z)+b.up:floor(b.x,b.z)+b.up,z:b.z}),ventsNow=()=>VENTS.map(v=>({x:v.x,y:floor(v.x,v.z)+.05,z:v.z}));
 const r0=(n:number)=>{const v=Math.sin(n*127.1)*43758.5453;return v-Math.floor(v);},JELLIES=16,jelliesNow=()=>Array.from({length:JELLIES},(_,i)=>{const far=i>=11,x=far?[-9,-15,-28,-34,-4][i-11]:GLOW.x+6+(r0(i)-.5)*24,z=far?[43,47,46,53,52][i-11]:GLOW.z+(r0(i+40)-.5)*20;return[x,floor(x,z)+3.5+r0(i+80)*(far?4:8),z,.6+r0(i+9)*.75,[HUES[HUE.glow],'#ff9be4',HUES[HUE.glowViolet]][i%3]] as [number,number,number,number,string];});
 let f=wreckFrames(floor);boxes=[f.solids[1]];const bow=single(bowShape().geometry(),f.bow,plain,'bow'),still=new T.Matrix4(),reef=single(findsShape(floor).geometry(),still,plain,'finds'),lid=new T.Mesh(clamLid().geometry(),plain),clam=clamAt(floor);lid.name='under-lid';lid.position.set(clam.x,clam.y,clam.z);lid.rotation.order='YXZ';lid.rotation.y=clam.yaw;lid.scale.setScalar(clam.s);scene.add(lid);grounds.push(lid);
 for(const [id,r,up] of [['clam',1.0,.45],['hidden-ball',.72,.35]] as const){const c=REEF_FINDS.find(x=>x.id===id)!;field.solids.push(c.x,floor(c.x,c.z)+up,c.z,r,0);}field.solids.push(RELIC_AT.x,floor(RELIC_AT.x,RELIC_AT.z)+.35,RELIC_AT.z,.68,0);
 const ship=single(sternShape().geometry(),f.stern,plain,'ship'),goal=single(goalShape().geometry(),f.goal,plain,'goal'),mesh=single(goalNet().geometry(),f.goal,net,'net');
 const motes=createMotes(U,ventsNow(),LOST.map(lostY),tier===2?110:210),deepY=(b:typeof DEEP[number])=>({x:b.x,y:floor(b.x,b.z)+b.up,z:b.z}),balls=createBalls(U,LOST.map(lostY),floor,findBalls(floor),DEEP.map(deepY)),creatures=createCreatures(U,jelliesNow());scene.add(motes.points,balls.group,creatures.group);
 const deep0=halos.count;for(const b of DEEP.map(deepY))halos.add(b.x,b.y,b.z,new T.Color('#ffb04a'));
 /** A taken ball leaves no shine behind. */
 const shine=()=>halos.settle(deep0,DEEP.map((b,i)=>[b.x,aboard[i]>=0?999:deepY(b).y,b.z,1,'']));
 const lamp0=halos.count;for(const j of jelliesNow())halos.add(j[0],j[1],j[2],new T.Color(j[4]).multiplyScalar(.7));
 settlers.push(()=>{f=wreckFrames(floor);boxes=f.solids;const to=(m:T.Mesh,x:T.Matrix4)=>{m.matrix.copy(x);m.matrixWorldNeedsUpdate=true;};to(ship,f.stern);to(goal,f.goal);to(mesh,f.goal);goalInv=null;const j=jelliesNow();creatures.settle(j);halos.settle(lamp0,j);shine();DEEP.forEach((b,i)=>{if(aboard[i]<0){const p=deepY(b);balls.deep(i,p.x,p.y,p.z,.33,false);}});const l=LOST.map(lostY);balls.settle(l);motes.settle(ventsNow(),l);});
 /** The other pieces: each is unpacked, then its floor, then its plants, a picture apart. */
 const rest=async()=>{const ps=await Promise.allSettled(STRETCH_PIECES.slice(1).map(async([i,j])=>{const p=await load(i,j);await bite(()=>add(p));}));for(const r of ps)if(r.status==='rejected')console.warn(r.reason);await bite(settle);};
 // ---- The eye: close behind and a little to the side, eased; never in the floor, a wreck, a rock or the water line, never pressed against coral.
 // When you let go for a while it drifts round to show the diver's face; the next touch brings it back behind.
 const eye=new T.Vector3(),look=new T.Vector3(),want=new T.Vector3(),aim=new T.Vector3(),e0={x:0,y:0,z:0};let ready=false,tight=0,pull=1,calm=0,round=0,lean=.34;
 const follow=(dt:number)=>{gather(S.x,S.z);const tall=camera.aspect<1,dist=(tall?3.7:4.3)+(tall?1.55:1.7)*inSub+.25*S.effort-.3*(1-S.under),pt=S.pitch*.62,cp=Math.cos(pt),up=(tall?1.25:1.15)+.95*(1-S.under)+.85*inSub;
  calm=input.hold||S.atTop||craft.busy&&H.mode!=='sub'?0:calm+dt;tight-=dt;if(tight>0)calm=Math.min(calm,1.5);const rest=o.reduced?0:Math.max(0,Math.min(1,(calm-1.6)/1.4));round+=(rest-round)*(ready?1-Math.exp(-dt*(rest<round?4.5:.9)):1);
  lean+=((S.yawV>.25?-.36:S.yawV<-.25?.36:lean<0?-.32:.32)-lean)*(ready?1-Math.exp(-dt*.9):1);
  const ya=S.yaw+lean*(1-.35*inSub)+round*(lean<0?-1:1)*(.55+.55*inSub),bx=Math.sin(ya),bz=Math.cos(ya),fx=Math.sin(S.yaw),fz=Math.cos(S.yaw);
  want.set(S.x-bx*cp*dist,S.y-Math.sin(pt)*dist+up-.35*round,S.z-bz*cp*dist);
  // at the surface the eye floats over the water; under it, under the ceiling: in between it goes straight through
  const deep=Math.max(0,Math.min(1,(-S.y-.25-.45*inSub)/1.0)),k=deep*deep*(3-2*deep),roof=-.42;want.y=(1-k)*Math.max(want.y,.72+.75*inSub)+k*Math.min(want.y,roof);
  const f=Math.max(floor(want.x,want.z)+.75,floor((want.x+S.x)/2,(want.z+S.z)/2)+.55);if(want.y<f)want.y=Math.min(f,k>.5?roof:9);
  const ahead=(3.2+1.5*inSub)*(1-round)*(1-inSub*.5*(1-S.effort));aim.set(S.x+fx*cp*ahead,S.y+Math.sin(S.pitch*.8)*ahead+.30-.2*(1-k)-.15*round-.5*inSub*k,S.z+fz*cp*ahead);
  // big things near the eye: it steps aside and over them; something solid between it and the diver: it comes closer, quickly in, slowly out
  if(k>.5){push(want as unknown as {x:number;y:number;z:number},.55,true);if(want.y>roof)want.y=roof;}
  let free=1;for(let i=1;i<=6;i++){const t=i/7;e0.x=S.x+(want.x-S.x)*t;e0.y=S.y+.35*(1-t)+(want.y-S.y)*t;e0.z=S.z+(want.z-S.z)*t;const x=e0.x,y=e0.y,z=e0.z;push(e0,.16,true);if(Math.abs(e0.x-x)+Math.abs(e0.y-y)+Math.abs(e0.z-z)>.03){free=Math.max(.42+.10*inSub,(i-1)/7);break;}}
  // no room to look round here: it stays behind
  if(free<.98&&round>.03)tight=3;
  pull+=(free-pull)*(ready?1-Math.exp(-dt*(free<pull?9:1.4)):1);want.set(S.x+(want.x-S.x)*pull,S.y+.35*(1-pull)+(want.y-S.y)*pull,S.z+(want.z-S.z)*pull);
  eye.lerp(want,ready?1-Math.exp(-dt*4.6):1);
  // the hull glides past or lies there: the eye makes room for it
  if(H.here&&H.mode!=='sub'){const dx=eye.x-H.x,dy=eye.y-H.y-.3,dz=eye.z-H.z,d=Math.hypot(dx,dy,dz),R=2.3;if(d<R&&d>.01){const k=1+(R/d-1)*.28,y=eye.y;eye.set(H.x+dx*k,H.y+.3+dy*k,H.z+dz*k);if(y<=roof&&eye.y>roof)eye.y=roof;}}
  // and on its way it never cuts through a rock
  if(eye.y<=roof){e0.x=eye.x;e0.y=eye.y;e0.z=eye.z;for(let i=0;i<2;i++)push(e0,.09,true);eye.set(e0.x,Math.min(roof,e0.y),e0.z);}look.lerp(aim,ready?1-Math.exp(-dt*6.5):1);ready=true;
  const g=floor(eye.x,eye.z)+.45;if(eye.y<g)eye.y=g;camera.position.copy(eye);camera.lookAt(look);};
 const hemi=new T.HemisphereLight('#ffffff','#7fb6c4',2.2),sun=new T.DirectionalLight('#fff3d8',1.7);sun.position.copy(U.uSunDir.value).multiplyScalar(10);scene.add(hemi,sun);const fog=new T.Fog('#139fc6',4,60);scene.fog=fog;
 const got=new Set<FindId>();let where='',breathe=0,goalSide=0;const gp=new T.Vector3();let goalInv:T.Matrix4|null=null;
 /** What is in view besides the plants, so that they can be kept under the limits before anything is drawn. */
 const others:(T.Mesh|T.Points)[]=[],frustum=new T.Frustum(),PV=new T.Matrix4(),ball=new T.Sphere();let otherTris=0,otherDraws=0,lastClam=0;
 const shown=(m:T.Object3D|null)=>{while(m){if(!m.visible)return false;m=m.parent;}return true;};
 const weigh=()=>{if(census){census=false;others.length=0;scene.traverse(m=>{if((m instanceof T.Mesh||m instanceof T.Points)&&m.parent!==field.group)others.push(m);});}
  frustum.setFromProjectionMatrix(PV.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));otherTris=otherDraws=0;
  for(const m of others){if(!shown(m))continue;const g=m.geometry as T.InstancedBufferGeometry;if(m.frustumCulled){if(!g.boundingSphere)g.computeBoundingSphere();if(!frustum.intersectsSphere(ball.copy(g.boundingSphere!).applyMatrix4(m.matrixWorld)))continue;}
   otherDraws+=Array.isArray(m.material)?m.material.length:1;if(m instanceof T.Mesh)otherTris+=(g.index?g.index.count:g.getAttribute('position').count)/3*(g.isInstancedBufferGeometry?g.instanceCount:1);}};
  const WAKE=new T.Vector3(),NOSE=new T.Vector3();let rests:readonly (readonly [number,number,number])[]=[],restR=.2;
 /** What hangs on the hull: its picture, bubbles behind the screw, the lamp's round light where it falls, the shade under it, the balls on board. */
 const craftLook=(dt:number,t:number)=>{if(!sub)return;sub.frame(H,dt,t,!!o.reduced);if(!H.here){balls.deepOn(DEEP.some(b=>Math.hypot(b.x-S.x,b.z-S.z)<48));deepLook(dt,t);return;}
  const M=sub.root.matrixWorld,far=Math.hypot(H.x-S.x,H.y-S.y,H.z-S.z);sub.solid.visible=sub.clear.visible=far<U.uSight.value+3;
  wake-=dt*(H.speed*.9+H.power*3.2);if(wake<0&&H.y<SUB.rest-.1&&far<25){wake+=1;if(wake<0)wake=0;pt.copy(WAKE).applyMatrix4(M);motes.puff(pt.x,pt.y,pt.z,t,3,2.2);}
  // the light goes ahead and a little down until it meets the floor
  const lit=sub.lit;if(lit>.01){pt.copy(NOSE).applyMatrix4(M);ray.set(0,-.17,1).normalize().transformDirection(M);let d=5;while(d<12&&pt.y+ray.y*d>floor(pt.x+ray.x*d,pt.z+ray.z*d)+.4)d+=.75;poolD+=(d-poolD)*(1-Math.exp(-dt*5));U.uPool.value.set(pt.x+ray.x*poolD,pt.y+ray.y*poolD,pt.z+ray.z*poolD,.075-.0035*poolD);}U.uPoolCol.value.set(2.9,2.25,1.30).multiplyScalar(lit*(1-.035*poolD));
  U.uFloat.value.set(H.x,H.z,H.yaw,Math.max(0,1-(SUB.rest-H.y)/.35));
  const g=floor(H.x,H.z),up=H.y-g;U.uShade.value.set(H.x-U.uSlant.value.x*Math.min(up,2)*.5,g,H.z-U.uSlant.value.y*Math.min(up,2)*.5,.42*Math.max(0,1-(up-1)/5));
  balls.deepOn(held>0||DEEP.some(b=>Math.hypot(b.x-S.x,b.z-S.z)<48));deepLook(dt,t);};
 /** The training balls: only the submarine can take them; each flies to its rest over the stern and stays there. */
 const deepLook=(dt:number,t:number)=>{heavy-=dt;for(let i=0;i<DEEP.length;i++){const b=DEEP[i];if(aboard[i]<0){const X=b.x,Z=b.z,Y=floor(X,Z)+b.up,d=Math.hypot(S.x-X,S.y-Y,S.z-Z);
    if(H.mode==='sub'&&d<DEEP_NEAR){slots[i]=held++;aboard[i]=0;shine();diver?.cheer();motes.puff(X,Y,Z,t,12);events({deep:held});}else if(H.mode==='swim'&&d<2&&heavy<0&&S.under>.5){heavy=14;events('heavy');}continue;}
   if(!sub||!rests.length)continue;aboard[i]=Math.min(1,aboard[i]+dt/.75);const u=aboard[i],k=u*u*(3-2*u),Y=floor(b.x,b.z)+b.up,r=rests[slots[i]];pt.set(r[0],r[1],r[2]).applyMatrix4(sub.root.matrixWorld);balls.deep(i,b.x+(pt.x-b.x)*k,Y+(pt.y-Y)*k+1.3*Math.sin(Math.PI*u),b.z+(pt.z-b.z)*k,.33+(restR-.33)*k,u>=.98,H.yaw);}},slots=DEEP.map(()=>0);
 const stats={fps:0,worst:0,ms:0,draws:0,triangles:0,ratio:1,tier:tier as number,firstMs:performance.now()-first,pieces:1};
 const world={renderer,scene,camera,uniforms:U,input,swim,state:S,got,stats,field,surface,
  /** Set false to place the camera yourself (pictures). */
  autoCamera:true,
  /** 0..1: how near something to find is (the soft tone). */
  nearFind:0,creatures,
  /** Pictures: the diver stands here. */
  put(x:number,y:number,z:number,yaw:number,pitch=0){S.x=x;S.y=y;S.z=z;S.yaw=yaw;S.pitch=pitch;S.atTop=y>-.1;S.speed=0;S.vx=S.vy=S.vz=0;if(H.mode!=='swim'){H.mode='sub';H.x=x;H.y=Math.min(SUB.rest,y);H.z=z;H.yaw=yaw;H.pitch=pitch;H.speed=H.power=H.yawV=H.roll=0;}ready=false;pull=1;},
  /** The button: call the submarine and climb in, or climb out. */
  toggle(){if(!sub)return false;gather(S.x,S.z);craft.toggle(lean<0?-1:1);return true;},craft,
  /** The next training ball on the screen (-1..1, up is plus; `ahead` false = behind you), or null when there is none or you swim. */
  next(){if(H.mode!=='sub')return null;let i=-1,m=1e9;DEEP.forEach((b,k)=>{const d=Math.hypot(b.x-S.x,b.z-S.z);if(aboard[k]<0&&d<m){m=d;i=k;}});if(i<0)return null;const b=DEEP[i];pt.set(b.x,floor(b.x,b.z)+b.up,b.z).applyMatrix4(camera.matrixWorldInverse);if(pt.z>-.5)return{x:pt.x<0?-1:1,y:-.1,ahead:false};pt.applyMatrix4(camera.projectionMatrix);return{x:pt.x,y:pt.y,ahead:true};},
  /** Pictures and tests: sit in it at once. */
  sit(){H.here=true;H.mode='sub';world.put(S.x,S.y,S.z,S.yaw,S.pitch);inSub=1;},
  floor,
  step(dt:number){dt=Math.min(dt,.1);U.uTime.value+=dt;const t=U.uTime.value;if(dt>0){gather(S.x,S.z);const was=craft.busy;craft.step(dt,input);if(!was&&!craft.busy)swim.step(dt,input);}
   inSub+=((H.mode==='in'||H.mode==='sub'?1:0)-inSub)*(1-Math.exp(-dt*2.6));if(dt>0)craftLook(dt,t);
   if(world.autoCamera)follow(dt);camera.updateMatrixWorld();U.uCam.value.copy(camera.position);U.uDiver.value.set(S.x,S.y,S.z);setMood(U,-camera.position.y);setBeams(U,camera.getWorldDirection(eyeDir));
   {const d=Math.max(0,-S.y),k=Math.exp(-d*.045);hemi.intensity=1.25+1.05*k+(sub?sub.lit*inSub*.9:0);hemi.color.copy(fog.color).lerp(WHITE,.55+.25*k);hemi.groundColor.set('#6fa9bd');sun.intensity=.35+1.55*k;fog.color.setRGB(U.uAhead.value.x,U.uAhead.value.y,U.uAhead.value.z);fog.near=6;fog.far=70;}
   surface.frame(camera.position,camera,dt,!o.reduced);creatures.frame(t,S,dt);balls.frame(t,dt,S);
   // the clam opens slowly when you come near and wait
   {const d=Math.hypot(S.x-clam.x,S.y-clam.y,S.z-clam.z),w=d<4.2?1:.16;lastClam+=(w-lastClam)*(1-Math.exp(-dt*(w>lastClam?.55:1.4)));lid.rotation.x=-.95*lastClam-.03*Math.sin(t*.9);lid.visible=reef.visible=Math.hypot(camera.position.x,camera.position.z)<62;}
   {const d=Math.hypot(camera.position.x-STERN.x,camera.position.z-STERN.z);ship.visible=d<U.uSight.value+8;goal.visible=mesh.visible=Math.hypot(camera.position.x-GOAL.x,camera.position.z-GOAL.z)<46;bow.visible=Math.hypot(camera.position.x-2.4,camera.position.z+10.3)<62;}
   if(diver){if(!craft.busy)diver.frame(S,dt,!!o.reduced,lean<0?-1:1);else{const B=H.body;Object.assign(puppet,S);puppet.x=B.x;puppet.y=B.y;puppet.z=B.z;puppet.under=1;puppet.atTop=false;puppet.pitch=H.mode==='sub'?H.pitch:0;puppet.speed=H.mode==='sub'?H.speed:0;puppet.effort=H.mode==='out'?.5:0;
     if(B.seat>0&&sub){/* on the seat, whichever way the hull leans */pt.set(0,SEAT,.10).applyMatrix4(sub.root.matrixWorld);const k=H.mode==='sub'?1:B.seat;puppet.x+=(pt.x-B.x)*k*(H.mode==='sub'?1:seatNear(B));puppet.y+=(pt.y-B.y)*k*(H.mode==='sub'?1:seatNear(B));puppet.z+=(pt.z-B.z)*k*(H.mode==='sub'?1:seatNear(B));}
     wheel.v+=((H.mode==='sub'&&input.hold?input.x:0)-wheel.v)*(1-Math.exp(-dt*6));diver.frame(puppet,dt,!!o.reduced,1,{up:B.up,seat:B.seat,turn:sub?sub.root.quaternion:diver.root.quaternion,wheel:wheel.v});}}
   // a breath every few seconds, faster when kicking
   breathe-=dt*(.7+.7*S.effort);if(breathe<0&&S.under>.5&&!craft.busy){breathe=2.7;const m=diver?.mouth;motes.puff(m?m.x:S.x+Math.sin(S.yaw)*.62,m?m.y:S.y+.12,m?m.z:S.z+Math.cos(S.yaw)*.62,t,7);events('breath');}
   if(dt>0){let close=9;for(const h of REEF_FINDS){if(got.has(h.id))continue;const X=h.id==='relic'?RELIC_AT.x:h.x,Z=h.id==='relic'?RELIC_AT.z:h.z,d=Math.hypot(S.x-X,S.y-floor(X,Z)-h.up,S.z-Z);close=Math.min(close,d);if(S.under>.5&&d<h.near&&(h.id!=='clam'||lastClam>.72)){got.add(h.id);diver?.cheer();motes.puff(X,floor(X,Z)+h.up,Z,t,14);events({find:h.id,title:h.title,line:h.line,credit:h.credit});}}
    for(let i=0;i<LOST.length;i++){const l=LOST[i];close=Math.min(close,balls.near(i,S));if(!got.has(l.id)&&balls.near(i,S)<1.8){got.add(l.id);balls.take(i);diver?.cheer();motes.puff(balls.at(i).x,balls.at(i).y,balls.at(i).z,t,14);events({find:l.id,title:l.title,line:l.line});}}
    if(H.mode==='sub')for(let i=0;i<DEEP.length;i++)if(aboard[i]<0)close=Math.min(close,Math.hypot(S.x-DEEP[i].x,S.y-floor(DEEP[i].x,DEEP[i].z)-DEEP[i].up,S.z-DEEP[i].z)*.6);
    world.nearFind=S.under>.5?Math.max(0,1-close/9):0;
    // through the goal, between the posts and under the bar
    if(boxes.length>2){goalInv??=boxes[2].inv;gp.set(S.x,S.y,S.z).applyMatrix4(goalInv);const side=gp.z>0?1:-1;if(!got.has('goal')&&goalSide&&side!==goalSide&&Math.abs(gp.x)<2&&gp.y>-.2&&gp.y<1.95&&Math.abs(gp.z)<1){got.add('goal');diver?.cheer();motes.puff(S.x,S.y,S.z,t,14);events({find:'goal',title:GOAL_FIND.title,line:GOAL_FIND.line});}goalSide=side;}}
   {let n='';for(const p of NAMES)if(Math.hypot(S.x-p.x,S.z-p.z)<p.r){n=p.name;break;}if(n!==where){where=n;if(n)events({place:n});}}
   // a floor past your sight has the colour of the water: it is not drawn (from over the water you see further)
   {const c=camera.position,far=(U.uSight.value+2)*(c.y>-.05?2:1);for(const f of floors)f.m.visible=Math.hypot(Math.max(0,Math.abs(f.x-c.x)-PIECE/2),Math.max(0,Math.abs(f.z-c.z)-PIECE/2))<far;}
   weigh();field.look(camera,U.uSight.value,MAX_TRIANGLES-otherTris,MAX_DRAWS-1-otherDraws);renderer.render(scene,camera);stats.draws=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles;stats.pieces=pieces.size;},
  resize(){const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;stats.ratio=o.pixelRatio??Math.min(devicePixelRatio||1,phone?[1.5,1.3,1.1][tier]:2);renderer.setPixelRatio(stats.ratio);renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=w<h?70:56;camera.updateProjectionMatrix();motes.size(h*stats.ratio,camera.fov);halos.size(h*stats.ratio,camera.fov);},
  rest,
  async addDiver(){if(o.diver===false)return;const m=await import('./diver');if(gone)return;diver=m.createDiver();scene.add(diver.root);const c=await import('./sub').catch(e=>{console.warn(e);return null;});if(gone)return;if(c){sub=c.createSub(U,diver.colours);WAKE.copy(c.WAKE);NOSE.copy(c.NOSE);rests=c.RESTS;restR=c.REST_R;scene.add(sub.root);}diver.frame(S,0,true);census=true;},
  /** The first picture, as early as it can be: only what is seen from over the water, so few shaders have to be built for it. */
  still(){const late=[fish.group,creatures.group,motes.points,balls.group,halos.points,lid,ship,goal,mesh];for(const m of late)m.visible=false;world.step(0);for(const m of late)m.visible=true;halos.points.visible=halos.count>0;stats.firstMs=performance.now()-first;},
  /** Behind the first still picture: every shader is built, every model and picture is handed to the graphics chip, each drawn once. After
   *  this nothing new is ever made while you swim. The canvas shows the same still all the time. */
  async warm(){
   await import('../graphics/comicSky').then(m=>{if(gone)return;surface.addSky(m.createComicSky);census=true;surface.frame(camera.position,camera,0,false);}).catch(e=>console.warn(e));if(gone)return;
   const all:(T.Mesh|T.Points)[]=[];scene.traverse(m=>{if(m instanceof T.Mesh||m instanceof T.Points)all.push(m);});
   await renderer.compileAsync(scene,camera);if(gone)return;
   const was=all.map(m=>m.visible),cull=all.map(m=>m.frustumCulled),count=all.map(m=>(m.geometry as T.InstancedBufferGeometry).instanceCount),pause=()=>new Promise<void>(ok=>{document.hidden?setTimeout(ok,0):requestAnimationFrame(()=>ok());});
   const one=(i:number)=>{const m=all[i],g=m.geometry as T.InstancedBufferGeometry;for(const x of all)x.visible=false;m.visible=true;m.frustumCulled=false;if(g.isInstancedBufferGeometry)g.instanceCount=Math.max(1,count[i]);renderer.render(scene,camera);},back=()=>{all.forEach((m,i)=>{m.visible=was[i];m.frustumCulled=cull[i];const g=m.geometry as T.InstancedBufferGeometry;if(g.isInstancedBufferGeometry)g.instanceCount=count[i];});renderer.render(scene,camera);};
   const gl=renderer.getContext(),px=new Uint8Array(4);
   for(let i=0;i<all.length&&!gone;){const a=performance.now();do{one(i++);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);}while(i<all.length&&performance.now()-a<14);back();await pause();}
   if(diver&&!gone){diver.face('happy');renderer.render(scene,camera);diver.face('neutral');renderer.render(scene,camera);}
  },
  /** "Dive in": the welcome school starts its run now. */
  dive(){fish.meet(U.uTime.value);swim.dive();stats.worst=0;},
  get diver(){return diver;},get sub(){return sub;},get aboard(){return held;},
  start(){wanted=true;if(running||document.hidden)return;running=true;last=0;raf=requestAnimationFrame(tick);},
  stop(){wanted=false;halt();},
  dispose(){gone=true;world.stop();document.removeEventListener('visibilitychange',vis);removeEventListener('resize',world.resize);surface.dispose();field.dispose();fish.dispose();creatures.dispose();motes.dispose();balls.dispose();lid.geometry.dispose();halos.dispose();diver?.dispose();sub?.dispose();grounds.forEach(m=>m.geometry.dispose());ground.dispose();plain.dispose();net.dispose();paint.dispose();renderer.dispose();},
 };
 let raf=0,last=0,due=0,wanted=false,slow=0;
 const halt=()=>{running=false;cancelAnimationFrame(raf);},vis=()=>{if(document.hidden)halt();else if(wanted)world.start();},gap=phone?1000/30:1000/60;
 /** 30 pictures a second on phones. Too slow for two seconds: fewer pixels first, then less far. */
 const tick=(now:number)=>{if(!running)return;raf=requestAnimationFrame(tick);if(last&&now<due-3)return;const dt=last?(now-last)/1000:gap/1000;due=Math.max(now,due)+gap>now+gap*1.5?now+gap:Math.max(now-gap,due)+gap;last=now;
  const a=performance.now();jobs.shift()?.();world.step(dt);stats.ms+=(performance.now()-a-stats.ms)*.05;stats.fps+=(1/Math.max(dt,.001)-stats.fps)*.05;stats.worst=Math.max(stats.worst*.995,dt*1000);
  slow=dt*1000>gap*1.35?slow+dt:Math.max(0,slow-dt*.5);if(slow>2&&o.tier===undefined&&tier<2){slow=0;tier=(tier+1) as Tier;stats.tier=tier;U.uSight.value=tier===1?58:48;world.resize();}};
 document.addEventListener('visibilitychange',vis);addEventListener('resize',world.resize);world.resize();U.uSight.value=[SIGHT,58,48][tier];follow(0);
 return world;}
/** 1 on the seat, 0 a metre and a half away from it. */
const seatNear=(b:{seat:number})=>b.seat*b.seat;
const eyeDir=new T.Vector3(),WHITE=new T.Color('#ffffff');
export type UnderWorld=Awaited<ReturnType<typeof createUnderWorld>>;
