/** The sea cave with what one rides in it (dev only, no Next build): the real swimmer, craft, manta, lens, rock, plants and animals. node scripts/under/cave-rides-lab.cjs */
import './cave-lab';
import * as T from 'three';
import {PLAN} from '../../lib/cave/cavePlan';
import {WAY_LENGTH,pastMouth} from '../../lib/cave/cavePlan';
import type {createCaveSea} from '../../lib/cave/caveSea';
import {ORIGIN,SEA_LIMIT} from '../../lib/under/stretch';
import {createSwim,SWIM} from '../../lib/under/swim';
import {createSubmarine,SUB} from '../../lib/under/drive';
import {createTravel} from '../../lib/under/travel';
import {createEye} from '../../lib/under/eye';
import {createDiver} from '../../lib/under/diver';
import {createDeepSkin} from '../../lib/under/deepLight';
import {createSailfish,SEAT_AT,LEAN} from '../../lib/under/sailfish';
import {createSub} from '../../lib/under/sub';
import {createManta} from '../../lib/under/manta';
import {setMood,setBeams,type WaterUniforms,type HourMix} from '../../lib/under/water';
type Parts={R:T.WebGLRenderer;U:WaterUniforms;scene:T.Scene;cam:T.PerspectiveCamera;sea:ReturnType<typeof createCaveSea>;cave:{frame(t:number,dt:number,a:unknown,b:unknown,c?:T.Camera):unknown};surface:{group:T.Group;frame(...a:unknown[]):void};around:T.Object3D[];hour():HourMix;alone():boolean};
const P=(globalThis as unknown as {labParts:Parts}).labParts,{R,U,scene,cam,sea:CV,cave,surface}=P,N=PLAN.nodes;
const diver=createDiver(),sub=createSub(U,{...diver.colours,pack:diver.pack} as never),sail=createSailfish(U,{...diver.colours,pack:diver.pack} as never),manta=createManta(U,{colour:diver.colours.colour});createDeepSkin(diver.root,{...U,uKey:U.uSkinKey}).put();
const hemi=new T.HemisphereLight('#ffffff','#7fb6c4',1.2);scene.add(diver.root,sub.root,sail.root,manta.root,hemi);
const cabins={sub:{body:sub,seat:new T.Vector3(0,SUB.seat,.10),lean:new T.Quaternion()},sailfish:{body:sail,seat:new T.Vector3(...SEAT_AT),lean:new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-LEAN)}};
type Ride='swim'|'manta'|'sub'|'sailfish';
const world=(x:number,y:number,z:number,yaw:number)=>{const mine=(a:number,b:number)=>{const f=CV.floor(a,b);return f===f?f:-8.5;},push=(p:{x:number;y:number;z:number},r:number,eye=false)=>{CV.push(p,r,eye);};
 const place={floor:mine,push:(p:never,r:number)=>push(p,r),limit:SEA_LIMIT,top:(a:number,b:number,gap:number,high=SWIM.rest,deep=-1.05)=>Math.max(deep,Math.min(high,mine(a,b)+gap+.12)),most:()=>S.wing>.5||craft.busy?CV.rides.most():99,mayLeap:()=>false,cave:CV.rides};
 const swim=createSwim({...place,vents:CV.springs,leastBreath:CV.leastBreath} as never,{x:x-ORIGIN.x,z:z-ORIGIN.z,yaw}),S=swim.state,craft=createSubmarine({...place,made:()=>true} as never,S,()=>{}),H=craft.state,travel=createTravel(craft,S),eye=createEye(cam,S,{floor:mine,push:(p:never,r:number)=>push(p,r,true),sight:(a:T.Vector3,b:T.Vector3,r:number)=>CV.me.close?CV.sight(a,b,r):1,roof:CV.roof,reach:CV.reach,sealed:()=>true} as never);S.y=y;S.atTop=false;S.under=1;
 return{swim,S,craft,H,travel,eye,inSub:0,wheel:0};};
let W:ReturnType<typeof world>|null=null;const input={x:0,y:0,hold:false,rise:0,aim:0,tilt:0,boost:false},puppet={} as Record<string,unknown>,pt=new T.Vector3(),leant=new T.Quaternion(),WORN=new T.Matrix4();
const step=(dt:number,draw:boolean)=>{const w=W!,{S,H,craft,travel}=w,t=(U.uTime.value+=dt);CV.look(S,dt);travel.step(dt);const was=craft.busy;craft.step(dt,input);if(!was&&!craft.busy)w.swim.step(dt,input);else w.swim.still();
 w.inSub+=((H.mode==='in'||H.mode==='sub'?1:0)-w.inSub)*(1-Math.exp(-dt*(H.mode==='in'||H.mode==='out'?2.2:3.2)));w.eye.frame(dt,{hold:input.hold,changing:craft.busy&&H.mode!=='sub',craft:w.inSub,slim:+(H.hull==='sailfish'),size:CV.rides.size(craft.busy?H.hull:'manta'),reduced:false,seat:null});CV.lens(cam.position,S);
 const c=H.here?cabins[H.hull]:null;sub.root.visible=c?.body===sub;sail.root.visible=c?.body===sail;if(c)c.body.frame(H,dt,t,false,CV.me.deep>.5?true:null);
 if(!craft.busy){const g=S.wing;if(g>0){Object.assign(puppet,S);puppet.atTop=false;puppet.effort=S.effort*(1-g);diver.frame(puppet as never,dt,false,1,null,g);}else diver.frame(S,dt,false,1);}else{const B=H.body;Object.assign(puppet,S);puppet.effort=S.effort*(1-B.up);if(c){pt.copy(c.seat).applyMatrix4(c.body.root.matrixWorld);leant.copy(c.body.root.quaternion).multiply(c.lean);for(const [k,v] of [['x',pt.x],['y',pt.y],['z',pt.z]] as const)puppet[k]=S[k]+(v-S[k])*B.on;}w.wheel+=(input.x-w.wheel)*(1-Math.exp(-dt*6));diver.frame(puppet as never,dt,false,1,{k:H.k,up:B.up,seat:B.seat,turn:c?leant:diver.root.quaternion,wheel:w.wheel,low:H.hull==='sailfish',size:H.size,on:B.on} as never);
  if(c){const m=diver.packMesh;if(m&&H.here)m.updateWorldMatrix(true,false);c.body.open(H,m?.parent?WORN.makeTranslation(m.position.x,m.position.y,m.position.z).premultiply(m.parent.matrixWorld):null,false);}}
 manta.frame(S,diver.root,dt,false);cave.frame(t,dt,S,cam.position,draw?cam:undefined);};
const shot=()=>{U.uCam.value.copy(cam.position);cam.updateMatrixWorld();setMood(U,-cam.position.y,P.hour());CV.water(U as never,cam.position,1);const a=cave.frame(U.uTime.value,0,W!.S,cam.position,cam) as {alone?:boolean};for(const m of P.around)m.visible=!a?.alone;const d=new T.Vector3();cam.getWorldDirection(d);setBeams(U,d);surface.frame(cam.position,cam,0,false,P.hour());surface.group.visible=!(CV.alone(cam.position)&&cam.position.y<-.7);
 hemi.color.setRGB(U.uAbove.value.x,U.uAbove.value.y,U.uAbove.value.z);R.info.autoReset=false;R.info.reset();R.render(scene,cam);const S=W!.S,s=new T.Vector3(S.x,S.y,S.z).project(cam);return{draws:R.info.render.calls,tris:R.info.render.triangles,at:[s.x,s.y].map(v=>+v.toFixed(2)),far:+Math.hypot(cam.position.x-S.x,cam.position.y-S.y,cam.position.z-S.z).toFixed(1),is:[S.x+ORIGIN.x,S.y,S.z+ORIGIN.z].map(v=>+v.toFixed(1)),now:W!.travel.now,size:+CV.rides.size(W!.H.hull).toFixed(2)};};
const to=(x:number,y:number,z:number)=>{const S=W!.S,d=Math.atan2(x-ORIGIN.x-S.x,z-ORIGIN.z-S.z)-S.yaw,w=Math.atan2(Math.sin(d),Math.cos(d)),a=Math.max(-1,Math.min(1,-w*1.6));input.hold=true;input.x=a;input.y=Math.sqrt(Math.max(.05,1-a*a));input.rise=Math.max(-1,Math.min(1,(y-S.y)*.9));};
/** On along the whole way, in the cave or out of it. */
let way=0;const drive=(secs:number,back:boolean)=>{for(let t=0;t<secs;t+=1/30){const S=W!.S,x=S.x+ORIGIN.x,z=S.z+ORIGIN.z,a=PLAN.along(x,z);way=back?Math.min(way,a):Math.max(way,a);const g=PLAN.at(Math.max(0,Math.min(1,way+(back?-1:1)*5.5/WAY_LENGTH)));if(!back&&pastMouth(x,z)>4)to(N.O.x+16,-4.5,N.O.z-24);else to(g.x,g.y,g.z);step(1/30,false);}};
Object.assign(globalThis,{rides:{
 /** At `from` (0 pool .. 1 mouth) in this one; then it goes `secs` on. */
 go(w:Ride,from:number,secs:number,back=false){const d=back?-.01:.01,p=PLAN.at(from),q=PLAN.at(Math.max(0,Math.min(1,from+d)));W=world(p.x,p.y,p.z,Math.atan2(q.x-p.x,q.z-p.z));way=from;const S=W.S;CV.look(S,0);if(w!=='swim'){W.travel.cut(w);if(w!=='manta'){W.craft.cut(w);Object.assign(W.H,{x:S.x,y:S.y,z:S.z,yaw:S.yaw,pitch:0});}}drive(secs,back);return shot();},
 /** Something else, on the move; then picture by picture. */change(w:Ride){W!.travel.go(w);},on(secs:number,hold=true){if(hold)drive(secs,false);else{input.hold=false;input.x=input.y=input.rise=0;for(let t=0;t<secs;t+=1/30)step(1/30,false);}return shot();},
 /** The whole way and back, and a slow turn in every cavern: the dearest pictures. */dear(w:Ride){const top:{tris:number;draws:number;is:unknown;yaw:number;who:string}[]=[],F=new T.Frustum(),M=new T.Matrix4(),note=()=>{const r=shot();F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));const who:string[]=[];scene.traverseVisible(o=>{const m=o as T.Mesh;if(m.isMesh&&(!m.frustumCulled||F.intersectsObject(m)))who.push((m.name||o.parent?.name||'?')+' '+Math.round((Math.min(m.geometry.drawRange.count,m.geometry.index?.count??m.geometry.attributes.position.count))/3*((m as unknown as T.InstancedMesh).count??(m.geometry as T.InstancedBufferGeometry).instanceCount??1)));});top.push({tris:r.tris,draws:r.draws,is:r.is,yaw:+W!.S.yaw.toFixed(1),who:who.join(', ')});};
  for(const back of [false,true]){this.go(w,back?.97:.02,0,back);for(let i=0;i<70;i++){drive(.5,back);note();}}for(const k of ['A','B','C','D','G'] as const){this.go(w,PLAN.along(N[k].x,N[k].z),0);for(let i=0;i<24;i++){input.hold=true;input.x=.9;input.y=.1;input.rise=0;for(let t=0;t<.25;t+=1/30)step(1/30,false);note();}}
  const most=Math.max(...top.map(q=>q.draws));top.sort((a,b)=>b.tris-a.tris);return{most,over:top.filter(q=>q.tris>40000).length+' of '+top.length,/* (without the sea's own floor and cliffs: in the game stream.ts chooses how fine they are) */inside:Math.max(...top.map(q=>q.tris-q.who.split(', ').reduce((n,v)=>n+(/^(floor|under-cliff)/.test(v)?+v.split(' ')[1]:0),0))),first:top.slice(0,2)};},
 along:(k:keyof typeof N)=>PLAN.along(N[k].x,N[k].z),tell:()=>{const o:[string,number,number][]=[];scene.traverseVisible(m=>{const g=(m as T.Mesh).geometry;if((m as T.Mesh).isMesh&&!/cave|floor|wall/.test(m.name))o.push([m.name||m.parent?.name||'?',1,Math.round((g.index?.count??g.attributes.position.count)/3)]);});return o;}}});
