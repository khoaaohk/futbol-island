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
import {bowShape,goalNet,goalShape,sternShape,wreckFrames,wreckPush,wreckSight,type Solid} from './wrecks';
import {clamAt,clamLid,findBalls,findsShape,RELIC_AT} from './finds';
import {createBalls} from './balls';
import {createSwim,type SwimEvent,type SwimInput} from './swim';
import {createSubmarine,SEAT,SUB,type SubEvent,type Submarine} from './drive';
import {createEye,nextView,viewIn,type EyeView} from './eye';
import {createTravel,type TravelEvent} from './travel';
import {actionsFor,createPing,createRush,passPower,type Act,type ActId,type ActScene} from './actions';
import {createOwnBall,flyBall,type Flying,type OwnEvent} from './ballPlay';
import {type SeaMark} from './seaMap';
import type {Sub} from './sub';
import type {Manta} from './manta';
import {MANTA} from './swim';
import {DEEP,DEEP_NEAR,GLOW,GOAL_FIND,LIMIT,LOST,NAMES,ORIGIN,REEF_FINDS,START,STERN,GOAL,STRETCH_PIECES,VENTS,type FindId} from './stretch';
import {HUES,H as HUE} from './kinds';
import {PIECE,PIECE_X0,PIECE_Z0} from './seaRegions';
import type {Diver} from './diver';

export type Tier=0|1|2;
/** Lost footballs you pick up with your hands; the other finds speak when you come near. */
export const PICKED:ReadonlySet<FindId>=new Set<FindId>(['scan','pace','team','hidden-ball']);
export type UnderEvent=SwimEvent|SubEvent|TravelEvent|'breath'|/** Something you did. */{did:ActId;/** kick: 0 soft .. 1 firm */power?:number}|{own:OwnEvent}|/** A ball went through the sunken goal. */'goal-ball'|/** A training ball is on board (how many now), or a swimmer found one too heavy to carry. */{deep:number}|'heavy'|{find:FindId;title:string;line:string;credit?:string}|{place:string};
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
/** A big rock's skin stands out past the round thing you bump into: the eye must stay clear of what is drawn. */
 const bulge=(R:number)=>R*.24*Math.max(0,Math.min(1,R-1.5));
 /** `eye`: soft things give way to it. `firm`: the submarine goes round everything. */
 const push=(p:{x:number;y:number;z:number},r:number,eye=false,firm=false)=>{for(let i=0,e=nearN*5;i<e;i+=5){const soft=firm?0:near[i+4];if(eye&&soft)continue;const dx=p.x-near[i],dy=p.y-near[i+1],dz=p.z-near[i+2],R=near[i+3]+(eye?r*1.7+bulge(near[i+3]):r),d2=dx*dx+dy*dy+dz*dz;if(d2<R*R&&d2>1e-6){const d=Math.sqrt(d2),k=1+(R/d-1)*(soft?.30:.65);p.x=near[i]+dx*k;p.y=near[i+1]+dy*k;p.z=near[i+2]+dz*k;}}
  for(const s of boxes){q.set(p.x,p.y,p.z).applyMatrix4(s.inv);if(Math.abs(q.x)>8||Math.abs(q.z)>14)continue;if(wreckPush(s,q,r)){q.applyMatrix4(s.mat);p.x=q.x;p.y=q.y;p.z=q.z;}}};
 /** How far you see from a toward b (0..1) before a rock, a wreck or anything else hard is in the way. */
 const sight=(a:T.Vector3,b:T.Vector3,r:number,wide:number)=>{let m=1;const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,L=dx*dx+dy*dy+dz*dz;if(L<1e-6)return 1;for(let i=0,e=nearN*5;i<e;i+=5){if(near[i+4])continue;const x=near[i]-a.x,y=near[i+1]-a.y,z=near[i+2]-a.z,t=(x*dx+y*dy+z*dz)/L,R=near[i+3]+r+wide*Math.max(0,1-Math.max(0,t))+bulge(near[i+3])*Math.min(1,Math.max(0,t));if(t<=0)continue;const d2=x*x+y*y+z*z-t*t*L;if(d2>=R*R)continue;const k=t-Math.sqrt((R*R-d2)/L);if(k<m)m=Math.max(0,k);}for(const s of boxes)m=Math.min(m,wreckSight(s,a,b,r,wide));return m;};
 const input:SwimInput={x:0,y:0,hold:false,rise:0,aim:0,tilt:0,boost:false,brake:false},swim=createSwim({floor,push:(p,r)=>push(p,r),vents:VENTS,limit:LIMIT},START,e=>{if(e==='leap'||e==='splash'){foam=1;foamX=S.x;foamZ=S.z;motes.puff(S.x,-.35,S.z,U.uTime.value,e==='leap'?22:36,3.4);}events(e);}),S=swim.state;let foam=0,foamX=0,foamZ=0;
 // ---- The submarine: its numbers (drive.ts) are always here, what you see of it (sub.ts) comes with the diver.
 const craft:Submarine=createSubmarine({floor,push:(p,r)=>push(p,r,false,true),limit:LIMIT},S,e=>{if(e==='sub-tight')travel.refused();events(e);},!!o.reduced),H=craft.state;let sub:Sub|null=null,manta:Manta|null=null,rayWake=0,inSub=0,wake=0,held=0,heavy=0,poolD=9;const aboard=DEEP.map(()=>-1),pt=new T.Vector3(),ray=new T.Vector3(),wheel={v:0},puppet={...S};
 // ---- How you travel (travel.ts), what you can do in it (actions.ts), your own ball and balls on their way (ballPlay.ts).
 const travel=createTravel(craft,S,e=>events(e),!!o.reduced),rush=createRush(),ping=createPing(),solid={floor,push:(p:{x:number;y:number;z:number},r:number)=>push(p,r)},own=createOwnBall(solid,S,e=>events({own:e})),lie:(Flying&{live:boolean}|null)[]=DEEP.map(()=>null),won=DEEP.map(()=>false),sides=[0,0,0,0,0,0,0],scene_:ActScene={way:'swim',ball:false,find:false,deep:false,held:0,lamp:false,dark:false,boosting:false,braking:false,pingRest:false,under:0};
 let lamp:boolean|null=null,brake=false,charge=-1,reach=-1,reachDeep=-1,wayWas='swim',seen:EyeView='behind';const seat=new T.Vector3();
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
 const shine=()=>halos.settle(deep0,DEEP.map((b,i)=>[b.x,won[i]?999:deepY(b).y,b.z,1,'']));
 const lamp0=halos.count;for(const j of jelliesNow())halos.add(j[0],j[1],j[2],new T.Color(j[4]).multiplyScalar(.7));
 settlers.push(()=>{f=wreckFrames(floor);boxes=f.solids;const to=(m:T.Mesh,x:T.Matrix4)=>{m.matrix.copy(x);m.matrixWorldNeedsUpdate=true;};to(ship,f.stern);to(goal,f.goal);to(mesh,f.goal);goalInv=null;const j=jelliesNow();creatures.settle(j);halos.settle(lamp0,j);shine();DEEP.forEach((b,i)=>{if(aboard[i]<0&&!won[i]){const p=deepY(b);balls.deep(i,p.x,p.y,p.z,.33,false);}});const l=LOST.map(lostY);balls.settle(l);motes.settle(ventsNow(),l);});
 /** The other pieces: each is unpacked, then its floor, then its plants, a picture apart. */
 const rest=async()=>{const ps=await Promise.allSettled(STRETCH_PIECES.slice(1).map(async([i,j])=>{const p=await load(i,j);await bite(()=>add(p));}));for(const r of ps)if(r.status==='rejected')console.warn(r.reason);await bite(settle);};
 // ---- The eye: all of it is in eye.ts.
 const eyes=createEye(camera,S,{floor,push:(p,r)=>push(p,r,true),sight}),follow=(dt:number)=>{gather(S.x,S.z);eyes.frame(dt,{hold:input.hold,changing:craft.busy&&H.mode!=='sub',craft:inSub,reduced:!!o.reduced,seat:sub&&H.here?seat.set(0,SEAT+.32,-.02).applyMatrix4(sub.root.matrixWorld):null});};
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
 const craftLook=(dt:number,t:number)=>{if(!sub)return;sub.frame(H,dt,t,!!o.reduced,lamp);if(!H.here){U.uFloat.value.w=0;U.uShade.value.w=0;U.uPoolCol.value.setScalar(0);balls.deepOn(nearDeep());deepLook(dt,t);return;}
  const M=sub.root.matrixWorld;
  wake-=dt*(H.speed*.9*H.k+H.power*3.2+H.boost*9+(H.mode==='sub'?0:o.reduced?4:11));if(wake<0&&H.y<SUB.rest-.1){wake+=1;if(wake<0)wake=0;pt.copy(WAKE).applyMatrix4(M);motes.puff(pt.x,pt.y,pt.z,t,3,2.2+1.6*H.boost);}
  // the light goes ahead and a little down until it meets the floor
  const lit=sub.lit;if(lit>.01){pt.copy(NOSE).applyMatrix4(M);ray.set(0,-.17,1).normalize().transformDirection(M);let d=5;while(d<12&&pt.y+ray.y*d>floor(pt.x+ray.x*d,pt.z+ray.z*d)+.4)d+=.75;poolD+=(d-poolD)*(1-Math.exp(-dt*5));U.uPool.value.set(pt.x+ray.x*poolD,pt.y+ray.y*poolD,pt.z+ray.z*poolD,.075-.0035*poolD);}U.uPoolCol.value.set(2.9,2.25,1.30).multiplyScalar(lit*(1-.035*poolD));
  U.uFloat.value.set(H.x,H.z,H.yaw,H.k*Math.max(0,1-(SUB.rest-H.y)/.35));
  const g=floor(H.x,H.z),up=H.y-g;U.uShade.value.set(H.x-U.uSlant.value.x*Math.min(up,2)*.5,g,H.z-U.uSlant.value.y*Math.min(up,2)*.5,.42*H.k*Math.max(0,1-(up-1)/5));
  balls.deepOn(held>0||nearDeep());deepLook(dt,t);};
 /** Where a training ball lies now. */
 const lies=(i:number)=>{const l=lie[i],b=DEEP[i];return l??pt2.set(b.x,floor(b.x,b.z)+b.up,b.z);},pt2=new T.Vector3(),nearDeep=()=>DEEP.some((_,i)=>{const p=lies(i);return Math.hypot(p.x-S.x,p.z-S.z)<48;});
 const grab=(i:number)=>{const p=lies(i);from[i].set(p.x,p.y,p.z);lie[i]=null;slots[i]=held++;aboard[i]=0;motes.puff(p.x,p.y,p.z,U.uTime.value,12);diver?.cheer();if(!won[i]){won[i]=true;shine();events({deep:won.filter(v=>v).length});}},from=DEEP.map(()=>new T.Vector3());
 /** The last ball on board leaves over the nose. */
 const fire=()=>{if(!sub||!held)return false;const i=slots.findIndex((s,k)=>s===held-1&&aboard[k]>=.98);if(i<0)return false;held--;aboard[i]=-1;ray.set(0,.03,1).normalize().transformDirection(sub.root.matrixWorld);pt.set(0,.12,1.75).applyMatrix4(sub.root.matrixWorld);const v=15+H.speed*.6;lie[i]={x:pt.x,y:pt.y,z:pt.z,vx:ray.x*v,vy:ray.y*v,vz:ray.z*v,r:.3,turn:0,live:true};sides[i+2]=0;H.speed*=.55;motes.puff(pt.x,pt.y,pt.z,U.uTime.value,16,2.4);return true;};
 /** A ball between the posts and under the bar? `k` = which ball (0 = you). */
 const through=(k:number,x:number,y:number,z:number)=>{if(boxes.length<3)return false;goalInv??=boxes[2].inv;gp.set(x,y,z).applyMatrix4(goalInv);const side=gp.z>0?1:-1,was=sides[k];sides[k]=side;return!!was&&side!==was&&Math.abs(gp.x)<2&&gp.y>-.2&&gp.y<1.95&&Math.abs(gp.z)<1;};
 /** The training balls: the submarine takes them on board; each flies to its rest over the stern, until you fire it. */
 let wash=0;const scored=(x:number,y:number,z:number)=>{motes.puff(x,y,z,U.uTime.value,24,3);diver?.cheer();events('goal-ball');},deepLook=(dt:number,t:number)=>{heavy-=dt;let deepD=99;reachDeep=-1;for(let i=0;i<DEEP.length;i++){const b=DEEP[i];if(aboard[i]<0){const l=lie[i];if(l?.live){if(dt>0){const v=flyBall(l,dt,solid,.9);if(through(i+2,l.x,l.y,l.z))scored(l.x,l.y,l.z);if(v>3){wash-=dt*9;if(wash<0){wash=1;motes.puff(l.x,l.y,l.z,t,2,1.4);}}if(v<.15&&l.y<=floor(l.x,l.z)+l.r)l.live=false;balls.deep(i,l.x,l.y,l.z,l.r,true,l.turn);}}
    const p=lies(i),d=Math.hypot(S.x-p.x,S.y-p.y,S.z-p.z);if(H.mode==='sub'){if(d<DEEP_NEAR+1&&!l?.live&&d<deepD){deepD=d;reachDeep=i;}}else if(H.mode==='swim'&&d<2&&heavy<0&&S.under>.5){heavy=14;events('heavy');}continue;}
   if(!sub||!rests.length)continue;if(!H.here||H.k<.62){balls.deep(i,S.x,S.y,S.z,0,false);continue;}aboard[i]=Math.min(1,aboard[i]+dt/.75);const u=aboard[i],k=u*u*(3-2*u),f=from[i],r=rests[slots[i]];pt.set(r[0],r[1],r[2]).applyMatrix4(sub.root.matrixWorld);balls.deep(i,f.x+(pt.x-f.x)*k,f.y+(pt.y-f.y)*k+1.3*Math.sin(Math.PI*u),f.z+(pt.z-f.z)*k,(.33+(restR-.33)*k)*Math.min(1,(H.k-.62)/.3),u>=.98,H.yaw);}},slots=DEEP.map(()=>0);
 /** What your hands can take: the lost balls, and the stitched one in the chest. */
 const catches:{id:FindId;x:number;z:number;y:()=>number;take:()=>void}[]=[...LOST.map((l,i)=>({id:l.id,x:l.x,z:l.z,y:()=>balls.at(i).y,take(){got.add(l.id);balls.take(i);const p=balls.at(i);diver?.cheer();motes.puff(p.x,p.y,p.z,U.uTime.value,14);events({find:l.id,title:l.title,line:l.line});}})),...REEF_FINDS.filter(h=>PICKED.has(h.id)).map(h=>({id:h.id as FindId,x:h.x,z:h.z,y:()=>floor(h.x,h.z)+h.up,take(){got.add(h.id);diver?.cheer();motes.puff(h.x,floor(h.x,h.z)+h.up,h.z,U.uTime.value,14);events({find:h.id,title:h.title,line:h.line,credit:h.credit});}}))];
 const stats={fps:0,worst:0,ms:0,draws:0,triangles:0,ratio:1,tier:tier as number,firstMs:performance.now()-first,pieces:1};
 const world={renderer,scene,camera,uniforms:U,input,swim,state:S,got,stats,field,surface,
  /** Set false to place the camera yourself (pictures). */
  autoCamera:true,
  /** 0..1: how near something to find is (the soft tone). */
  nearFind:0,creatures,
  /** Pictures: the diver stands here. */
  put(x:number,y:number,z:number,yaw:number,pitch=0){S.x=x;S.y=y;S.z=z;S.yaw=yaw;S.pitch=pitch;S.atTop=y>-.1;S.speed=0;S.vx=S.vy=S.vz=0;if(H.mode!=='swim'){H.mode='sub';H.k=1;H.x=x;H.y=Math.min(SUB.rest,y);H.z=z;H.yaw=yaw;H.pitch=pitch;H.speed=H.power=H.yawV=H.roll=0;H.body.seat=H.body.up=H.body.on=1;}for(let i=0;i<sides.length;i++)sides[i]=0;eyes.cut();},
  /** The mode button: the next way to travel, at any moment. */
  nextWay(){if(!sub)return travel.goal;gather(S.x,S.z);return travel.next();},
  /** Straight to the submarine or back to swimming (pictures, tests). */
  toggle(){if(!sub)return false;gather(S.x,S.z);travel.go(travel.goal==='sub'?'swim':'sub');return true;},craft,travel,own,ping,
  /** The buttons that do something right now. */
  actions():Act[]{const s=scene_;s.way=travel.now;s.ball=own.ready;s.find=reach>=0;s.deep=reachDeep>=0;s.held=held;s.lamp=!!sub?.lampOn;s.dark=S.y<-7;s.boosting=rush.on;s.braking=brake;s.pingRest=ping.rests;s.leap=!S.air&&S.speed>MANTA.leap&&S.y>-7;s.under=S.under;return actionsFor(s);},
  /** A button goes down; false = it does nothing now. */
  press(id:ActId):boolean{if(!world.actions().some(a=>a.id===id))return false;const t=U.uTime.value;
   if(id==='boost'){rush.press();events({did:id});}else if(id==='brake'){brake=true;rush.off();events({did:id});}
   else if(id==='kick')charge=0;
   else if(id==='roll'){const loop=travel.now==='jet'&&(input.rise??0)>0&&S.y<-2.4&&S.y-floor(S.x,S.z)>1.2;if(!swim.trick(loop?'loop':'roll',input.x))return false;motes.puff(S.x,S.y,S.z,t,12,3);events({did:id});}
   else if(id==='leap'){if(!swim.leap())return false;}
   else if(id==='take'){const c=catches[reach];if(!c)return false;c.take();}
   else if(id==='ping'){if(!ping.fire(S.x,S.y,S.z))return false;events({did:id});}
   else if(id==='lamp'){lamp=!sub?.lampOn;events({did:id});}
   else if(id==='grab'){if(reachDeep<0)return false;grab(reachDeep);}
   else if(id==='fire'){if(!fire())return false;events({did:id});}
   return true;},
  /** ... and up again. */
  release(id:ActId){if(id==='boost')rush.release();else if(id==='brake')brake=false;else if(id==='kick'&&charge>=0){const p=passPower(charge);charge=-1;if(own.kick(p)){diver?.kick();sides[1]=0;const b=own.state;motes.puff(b.x,b.y,b.z,U.uTime.value,8,1.6);events({did:id,power:p});}}},
  /** 0..1: how far a pass is filled while the button is held; -1 = not. */
  get charge(){return charge<0?-1:passPower(charge);},
  /** The camera button. The choice holds for the whole dive. */
  nextView(){seen=nextView(viewIn(seen,travel.goal),travel.goal);eyes.view=seen;return seen;},setView(v:EyeView){seen=v;eyes.view=viewIn(v,travel.goal);},get view(){return eyes.view;},get within(){return eyes.within;},orbit:eyes.orbit,
  /** What the map shows besides its places: the next ball to look for, and what the sonar has passed. */
  marks():SeaMark[]{const l:SeaMark[]=[];const inSub_=travel.goal==='sub';let m=1e9,n=-1;if(inSub_)DEEP.forEach((b,i)=>{const d=Math.hypot(b.x-S.x,b.z-S.z);if(!won[i]&&d<m){m=d;n=i;}});else catches.forEach((c,i)=>{const d=Math.hypot(c.x-S.x,c.z-S.z);if(!got.has(c.id)&&d<m){m=d;n=i;}});
   if(n>=0){const c=inSub_?DEEP[n]:catches[n];l.push({id:'next',kind:inSub_?'deep':'ball',x:c.x,z:c.z,edge:true});}
   if(ping.r<200){for(const c of catches)if(!got.has(c.id)&&ping.shows(c.x,c.z)&&!(n>=0&&!inSub_&&catches[n]===c))l.push({id:c.id,kind:'ball',x:c.x,z:c.z,found:true});for(const h of REEF_FINDS)if(!PICKED.has(h.id)&&!got.has(h.id)&&ping.shows(h.x,h.z))l.push({id:h.id,kind:'find',x:h.x,z:h.z,found:true});DEEP.forEach((_,i)=>{const p=lies(i);if(aboard[i]<0&&!(n===i&&inSub_)&&ping.shows(p.x,p.z))l.push({id:'deep'+i,kind:'deep',x:p.x,z:p.z,found:true});});}return l;},
  /** The pieces that are here (the map is painted from them). */
  pieces,bite,
  /** The next training ball on the screen (-1..1, up is plus; `ahead` false = behind you), or null when there is none or you swim. */
  next(){if(H.mode!=='sub')return null;let i=-1,m=1e9;DEEP.forEach((b,k)=>{const d=Math.hypot(b.x-S.x,b.z-S.z);if(!won[k]&&d<m){m=d;i=k;}});if(i<0)return null;const b=DEEP[i];pt.set(b.x,floor(b.x,b.z)+b.up,b.z).applyMatrix4(camera.matrixWorldInverse);if(pt.z>-.5)return{x:pt.x<0?-1:1,y:-.1,ahead:false};pt.applyMatrix4(camera.projectionMatrix);return{x:pt.x,y:pt.y,ahead:true};},
  /** Pictures and tests: sit in it at once. */
  sit(){travel.cut('sub');H.here=true;H.mode='sub';world.put(S.x,S.y,S.z,S.yaw,S.pitch);inSub=1;},
  floor,
  step(dt:number){dt=Math.min(dt,.1);U.uTime.value+=dt;const t=U.uTime.value;if(dt>0){gather(S.x,S.z);if(travel.goal!==wayWas){wayWas=travel.goal;rush.off();brake=false;charge=-1;lamp=null;eyes.view=viewIn(seen,travel.goal);}if(charge>=0)charge+=dt;ping.step(dt);
    input.boost=rush.step(dt)&&travel.goal!=='swim';input.brake=brake&&travel.goal==='jet';input.aim=eyes.turned;input.tilt=eyes.tilted;travel.step(dt);const was=craft.busy;craft.step(dt,input);if(!was&&!craft.busy)swim.step(dt,input);else{swim.still();S.boost=H.boost;}
    own.step(dt,travel.now==='swim'&&S.under>.3,eyes.within>.5?2.3:1.12);const b=own.state;balls.own(b.x,b.y,b.z,b.r*b.k,S.yaw,b.turn);if(b.at==='free'){if(through(1,b.x,b.y,b.z))scored(b.x,b.y,b.z);const v=Math.hypot(b.vx,b.vy,b.vz);if(v>2.5){wash-=dt*7;if(wash<0){wash=1;motes.puff(b.x,b.y,b.z,t,1);}}}
    {const g=ping.glow;U.uPing.value.set(ping.x,ping.y,ping.z,ping.r);U.uPingCol.value.set(1.1,2.7,2.6).multiplyScalar(ping.live?Math.min(1,g*1.6):0);}}
   inSub+=((H.mode==='in'||H.mode==='sub'?1:0)-inSub)*(1-Math.exp(-dt*(H.mode==='in'||H.mode==='out'?2.2:3.2)));if(dt>0)craftLook(dt,t);
   if(world.autoCamera)follow(dt);{const n=eyes.within;if(sub)sub.uniforms.uIn.value=n>.35?1:0;}camera.updateMatrixWorld();U.uCam.value.copy(camera.position);U.uDiver.value.set(S.x,S.y,S.z);setMood(U,-camera.position.y);setBeams(U,camera.getWorldDirection(eyeDir));
   {const d=Math.max(0,-S.y),k=Math.exp(-d*.045);hemi.intensity=1.25+1.05*k+(sub?sub.lit*inSub*.9:0);hemi.color.copy(fog.color).lerp(WHITE,.55+.25*k);hemi.groundColor.set('#6fa9bd');sun.intensity=.35+1.55*k;fog.color.setRGB(U.uAhead.value.x,U.uAhead.value.y,U.uAhead.value.z);fog.near=6;fog.far=70;}
   surface.frame(camera.position,camera,dt,!o.reduced);creatures.frame(t,S,dt);balls.frame(t,dt,S);
   // the clam opens slowly when you come near and wait
   {const d=Math.hypot(S.x-clam.x,S.y-clam.y,S.z-clam.z),w=d<4.2?1:.16;lastClam+=(w-lastClam)*(1-Math.exp(-dt*(w>lastClam?.55:1.4)));lid.rotation.x=-.95*lastClam-.03*Math.sin(t*.9);lid.visible=reef.visible=Math.hypot(camera.position.x,camera.position.z)<62;}
   {const d=Math.hypot(camera.position.x-STERN.x,camera.position.z-STERN.z);ship.visible=d<U.uSight.value+8;goal.visible=mesh.visible=Math.hypot(camera.position.x-GOAL.x,camera.position.z-GOAL.z)<46;bow.visible=Math.hypot(camera.position.x-2.4,camera.position.z+10.3)<62;}
   if(diver){if(!craft.busy){const g=S.wing;if(g>0){Object.assign(puppet,S);puppet.under=S.under+(1-S.under)*g;puppet.atTop=S.atTop&&g<.4;puppet.effort=S.effort*(1-g);diver.frame(puppet,dt,!!o.reduced,eyes.side,null,g);}else diver.frame(S,dt,!!o.reduced,eyes.side);}else{const B=H.body;Object.assign(puppet,S);puppet.under=S.under+(1-S.under)*B.up;puppet.atTop=S.atTop&&H.k<.3;puppet.effort=S.effort*(1-B.up);
     if(sub){/* to the seat, whichever way the hull leans */pt.set(0,SEAT,.10).applyMatrix4(sub.root.matrixWorld);puppet.x+=(pt.x-S.x)*B.on;puppet.y+=(pt.y-S.y)*B.on;puppet.z+=(pt.z-S.z)*B.on;}
     wheel.v+=((H.mode==='sub'&&input.hold?input.x:0)-wheel.v)*(1-Math.exp(-dt*6));diver.frame(puppet,dt,!!o.reduced,1,{k:H.k,up:B.up,seat:B.seat,turn:sub?sub.root.quaternion:diver.root.quaternion,wheel:wheel.v});}
    if(sub){const m=diver.packMesh;if(m&&H.here)m.updateWorldMatrix(true,false);sub.open(H,m?.parent?WORN.makeTranslation(m.position.x,m.position.y,m.position.z).premultiply(m.parent.matrixWorld):null,!!o.reduced);}}
   if(diver){diver.root.visible=eyes.within<.45||!world.autoCamera;
    // the tanks push water: two strings of bubbles, thick when you boost
    if(dt>0&&S.jet>.8&&!craft.busy){jetWake-=dt*(3+7*S.effort+13*S.boost+6*S.brake);if(jetWake<0&&S.under>.4){jetWake+=1;if(jetWake<0)jetWake=0;for(const n of diver.nozzles)motes.puff(n.x,n.y,n.z,t,1+Math.round(S.boost),1.3);}}}
   if(manta&&diver){manta.frame(S,diver.root,dt,!!o.reduced);manta.uniforms.uIn.value=eyes.within>.35?1:0;const g=S.wing;
    // two strings of water behind it, and the shade it draws over the sand
    if(g>.5){const fl=floor(S.x,S.z),up=S.y-fl;U.uShade.value.set(S.x-U.uSlant.value.x*Math.min(up,2)*.5,fl,S.z-U.uSlant.value.y*Math.min(up,2)*.5,.36*g*Math.max(0,1-(up-1)/6));if(dt>0&&!S.air&&S.under>.4){rayWake-=dt*(2+.35*S.speed+15*S.boost);if(rayWake<0){rayWake+=1;if(rayWake<0)rayWake=0;for(const n of manta.jets)motes.puff(n.x,n.y,n.z,t,1+Math.round(S.boost),1.6);}}}}
   if(foam>0){foam=Math.max(0,foam-dt/1.3);if(!H.here)U.uFloat.value.set(foamX,foamZ,S.yaw,foam);}
   // a breath every few seconds, faster when kicking
   breathe-=dt*(.7+.7*S.effort);if(breathe<0&&S.under>.5&&!craft.busy){breathe=2.7;const m=diver?.mouth;motes.puff(m?m.x:S.x+Math.sin(S.yaw)*.62,m?m.y:S.y+.12,m?m.z:S.z+Math.cos(S.yaw)*.62,t,7);events('breath');}
   if(dt>0){let close=9;for(const h of REEF_FINDS){if(got.has(h.id)||PICKED.has(h.id))continue;const X=h.id==='relic'?RELIC_AT.x:h.x,Z=h.id==='relic'?RELIC_AT.z:h.z,d=Math.hypot(S.x-X,S.y-floor(X,Z)-h.up,S.z-Z);close=Math.min(close,d);if(S.under>.5&&d<h.near&&(h.id!=='clam'||lastClam>.72)){got.add(h.id);diver?.cheer();motes.puff(X,floor(X,Z)+h.up,Z,t,14);events({find:h.id,title:h.title,line:h.line,credit:h.credit});}}
    reach=-1;{let m=H.mode==='sub'?3.5:2.6;catches.forEach((c,i)=>{if(got.has(c.id))return;const d=Math.hypot(S.x-c.x,S.y-c.y(),S.z-c.z);close=Math.min(close,d);if(S.under>.5&&d<m&&!craft.busy&&S.wing===0||H.mode==='sub'&&d<m){m=d;reach=i;}});}
    if(H.mode==='sub')for(let i=0;i<DEEP.length;i++)if(!won[i])close=Math.min(close,Math.hypot(S.x-DEEP[i].x,S.y-floor(DEEP[i].x,DEEP[i].z)-DEEP[i].up,S.z-DEEP[i].z)*.6);
    world.nearFind=S.under>.5?Math.max(0,1-close/9):0;
    // through the goal, between the posts and under the bar
    if(boxes.length>2){goalInv??=boxes[2].inv;gp.set(S.x,S.y,S.z).applyMatrix4(goalInv);const side=gp.z>0?1:-1;if(!got.has('goal')&&goalSide&&side!==goalSide&&Math.abs(gp.x)<2&&gp.y>-.2&&gp.y<1.95&&Math.abs(gp.z)<1){got.add('goal');diver?.cheer();motes.puff(S.x,S.y,S.z,t,14);events({find:'goal',title:GOAL_FIND.title,line:GOAL_FIND.line});}goalSide=side;}}
   {let n='';for(const p of NAMES)if(Math.hypot(S.x-p.x,S.z-p.z)<p.r){n=p.name;break;}if(n!==where){where=n;if(n)events({place:n});}}
   // a floor past your sight has the colour of the water: it is not drawn (from over the water you see further)
   {const c=camera.position,far=(U.uSight.value+2)*(c.y>-.05?2:1);for(const f of floors)f.m.visible=Math.hypot(Math.max(0,Math.abs(f.x-c.x)-PIECE/2),Math.max(0,Math.abs(f.z-c.z)-PIECE/2))<far;}
   weigh();field.look(camera,U.uSight.value,MAX_TRIANGLES-otherTris,MAX_DRAWS-1-otherDraws);renderer.render(scene,camera);stats.draws=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles;stats.pieces=pieces.size;},
  resize(){const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;stats.ratio=o.pixelRatio??Math.min(devicePixelRatio||1,phone?[1.5,1.3,1.1][tier]:2);renderer.setPixelRatio(stats.ratio);renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=w<h?70:56;camera.updateProjectionMatrix();eyes.lens=camera.fov;motes.size(h*stats.ratio,camera.fov);halos.size(h*stats.ratio,camera.fov);},
  rest,
  async addDiver(){if(o.diver===false)return;const m=await import('./diver');if(gone)return;diver=m.createDiver();scene.add(diver.root);const c=await import('./sub').catch(e=>{console.warn(e);return null;});if(gone)return;if(c){sub=c.createSub(U,{...diver.colours,pack:diver.pack});WAKE.copy(c.WAKE);NOSE.copy(c.NOSE);rests=c.RESTS;restR=c.REST_R;scene.add(sub.root);const r=await import('./manta').catch(e=>{console.warn(e);return null;});if(gone)return;if(r){manta=r.createManta(U,diver.colours);scene.add(manta.root);}}diver.frame(S,0,true);census=true;},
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
  dispose(){gone=true;world.stop();document.removeEventListener('visibilitychange',vis);removeEventListener('resize',world.resize);surface.dispose();field.dispose();fish.dispose();creatures.dispose();motes.dispose();balls.dispose();lid.geometry.dispose();halos.dispose();diver?.dispose();sub?.dispose();manta?.dispose();grounds.forEach(m=>m.geometry.dispose());ground.dispose();plain.dispose();net.dispose();paint.dispose();renderer.dispose();},
 };
 let jetWake=0,raf=0,last=0,due=0,wanted=false,slow=0;
 const halt=()=>{running=false;cancelAnimationFrame(raf);},vis=()=>{if(document.hidden)halt();else if(wanted)world.start();},gap=phone?1000/30:1000/60;
 /** 30 pictures a second on phones. Too slow for two seconds: fewer pixels first, then less far. */
 const tick=(now:number)=>{if(!running)return;raf=requestAnimationFrame(tick);if(last&&now<due-3)return;const dt=last?(now-last)/1000:gap/1000;due=Math.max(now,due)+gap>now+gap*1.5?now+gap:Math.max(now-gap,due)+gap;last=now;
  const a=performance.now();jobs.shift()?.();world.step(dt);stats.ms+=(performance.now()-a-stats.ms)*.05;stats.fps+=(1/Math.max(dt,.001)-stats.fps)*.05;stats.worst=Math.max(stats.worst*.995,dt*1000);
  slow=dt*1000>gap*1.35?slow+dt:Math.max(0,slow-dt*.5);if(slow>2&&o.tier===undefined&&tier<2){slow=0;tier=(tier+1) as Tier;stats.tier=tier;U.uSight.value=tier===1?58:48;world.resize();}};
 document.addEventListener('visibilitychange',vis);addEventListener('resize',world.resize);world.resize();U.uSight.value=[SIGHT,58,48][tier];follow(0);
 return world;}
const WORN=new T.Matrix4(),eyeDir=new T.Vector3(),WHITE=new T.Color('#ffffff');
export type UnderWorld=Awaited<ReturnType<typeof createUnderWorld>>;
