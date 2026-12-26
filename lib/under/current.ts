/**
 * The Current as the sea uses it (underWorld.ts): the ride (currentRide.ts), its lens (currentEye.ts) and its look (currentLook.ts, currentLife.ts) in one place, made after the
 * way down is open. Heat: far from the ring nothing of it is drawn or worked out but one look at the distance; well inside the tunnel, with no mouth in sight, nothing of the
 * sea outside is drawn (the wall hides it), so the ride is the cheapest picture of the dive.
 */
import * as T from 'three';
import {HULLS,type SubState} from './drive';
import {createCurrentEye} from './currentEye';
import {createIdle,type IdleWay} from './currentIdle';
import {createCurrentLife} from './currentLife';
import {POOLS} from './currentLine';
import {createCurrentLook} from './currentLook';
import {createRide,glide,type RideInput,type RideSpot} from './currentRide';
import type {EyeView} from './isleViews';
import {createTurtle} from './life/turtle';
import {MANTA,SWIM,type SwimState} from './swim';
import type {HourMix,WaterUniforms} from './water';
export type CurrentEvent='stream-in'|'stream-out'|'stream-pool'|/** You came too near the end of one: it threw you back. */'stream-push';
export type CurrentHost={renderer:T.WebGLRenderer;scene:T.Scene;camera:T.PerspectiveCamera;U:WaterUniforms;tier:0|1|2;reduced:boolean;S:SwimState;H:SubState;
 floor(x:number,z:number):number;push(p:{x:number;y:number;z:number},r:number):void;edge(x:number,z:number,o:{q:number;nx:number;nz:number}):{q:number;nx:number;nz:number};on(e:CurrentEvent):void;/** What is seen with you in the tunnel: you, what you ride, the lights. */with():(T.Object3D|null|undefined)[];/** Your own ball is at your feet. */ball?():boolean};
/** Further from the ring than this nothing of it can be seen (m); from here to the next mouth the sea outside shows through it. */
const FAR=74,OPEN=62,ease=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
export function* currentSteps(h:CurrentHost){
 const look=createCurrentLook(h.renderer,h.U,h.tier);yield;look.paint();yield;const life=createCurrentLife(look.shared);yield;let mates:ReturnType<typeof createTurtle>|null=null;
 const {S,H,camera,reduced}=h,group=new T.Group(),ride=createRide({floor:h.floor,push:h.push,edge:h.edge},e=>{if(e==='in')bring();h.on(('stream-'+e) as CurrentEvent);},reduced),eye=createCurrentEye(camera,ride),r=ride.state,L=ride.ring.length,spot:RideSpot={s:0,u:0,v:0,off:99,wide:4.5,bend:0,flow:0},ways=new T.Vector3(),mouth={on:0,back:0},own=look.own,/* what you do while it carries you and you let go of everything; the turtle that then comes beside you, on the side with more room */idle=createIdle(reduced),friend={x:0,y:0,z:0},near={x:0,v:0};let side=-1,seen=true,stirred=false;
 group.name='current';group.add(look.wall,look.far,look.skin,life.mesh);group.visible=false;for(const m of group.children)m.layers.enable(1);
 /* two sea turtles ride along: you catch up with them, they stay ahead of you, and before a mouth they are off again */
 let lead=0,size=0;if(h.tier<2){mates=createTurtle({U:h.U,tier:h.tier,n:2,scale:1.12,seed:5,carry:(i,t,_dt,m)=>{const c=i?0:near.x,d=lead+(i?4.4:0)+1.3*Math.sin(t*.37+i*1.9),e=ride.at(spot.s+d+c*(((r.s-spot.s)%L+L*1.5)%L-L/2+1.2-d)),a=(i?-.42:2.62)+.5*Math.sin(t*(i?.29:.21)+i),q=e.wide*(i?.50:.53),u=Math.cos(a)*q*(1-c)+c*Math.max(-.66*e.wide,Math.min(.66*e.wide,r.u+side*2.3)),v=Math.sin(a)*q*(1-c)+c*Math.min(.5*e.wide,r.v+.75);m.x=e.x+e.sx*u+e.ux*v;m.y=e.y+e.uy*v;m.z=e.z+e.sz*u+e.uz*v;if(!i){friend.x=m.x;friend.y=m.y;friend.z=m.z;}
   const w=(i?.29:.21)*.5*Math.cos(t*(i?.29:.21)+i),z=i&&!reduced?Math.max(0,(t*.085%1-.8)/.2):0,/* the small one turns a somersault now and then */flip=z*z*(3-2*z)*Math.PI*2;m.yaw=Math.atan2(e.tx,e.tz)+w*Math.sin(a)*.9;m.pitch=Math.asin(e.ty)+w*Math.cos(a)*.9+.05*Math.sin(t*.7+i);m.roll=(reduced?0:e.bend*7)+.14*Math.sin(t*.43+i)+flip;m.turn=w;return size*(i?.62:1);}});mates.group.name='current-mates';mates.group.traverse(o=>o.layers.enable(1));mates.group.visible=false;group.add(mates.group);yield;}
 let shake=0,anew=0,way='',share=0,sealed=false,/* the wall is all round you, no mouth in sight */shut=false,told:HourMix={from:'day',to:'day',k:-1},reef=0,pace=0;const opens={x:0,v:0};
 /** What rides along is drawn when the sea outside is not (veils that are switched off stay off). */
 function bring(){for(const o of h.with())o?.traverse(q=>{q.layers.mask=q.layers.mask&1?3:0;});}
 const seal=(v:boolean)=>{if(v===sealed)return;sealed=v;if(v)bring();camera.layers.set(v?1:0);};
 return{group,look,life,ride,eye,state:r,/** What you do in it when you do nothing. */idle,/** Where the turtle is that comes beside you. */friend,/** A button was pressed: you swim again. */stir(){stirred=true;},
  /** 1 = it carries you, 2 = you glide out of it. */get mode(){return r.mode;},/** It runs on from what it was, in and out: at one stroke the lens leapt by six degrees. */get boost(){return r.boost;},/** How much further ahead your ball rolls (m): the ball does the running in here; it goes there and comes back with the one movement. */get ahead(){return r.grip>0?1.5*r.grip+Math.max(0,S.speed-4.3)/9*Math.min(1,r.grip*4):0;},/** How the water round you runs (m/s). */water:ride.water,/** You are in the tunnel and nothing of the sea outside is drawn. */get sealed(){return sealed;},/** 0..1: how much the tunnel is round the lens. */get inside(){return share;},/** Triangles the plants do without while the tube is in the picture, so that no view gets dearer. */get dear(){return group.visible&&!sealed?shut?14000:9000:0;},/** Metres from the lens to the middle of the nearest stream. */get off(){return spot.off;},
  /** Before the swim and the submarine: true = it moves you now. */
  step(dt:number,i:RideInput,travel:string):boolean{const sub=H.mode==='sub',b=sub?H:S;if(travel!==way){way=travel;if(r.mode===1)anew=1.5;if(r.mode)ride.drop();}const push=sub?H.boost:S.boost,free=r.mode===0,may=sub||H.mode==='swim'&&S.under>.55&&!S.air;/* you changed what you ride: the water stands still for you till that is done, then it takes you along again */if(anew>0&&may&&(anew-=dt)<=0)ride.again();
   const x=b.x,y=b.y,z=b.z,wing=S.wing>.5,go=ride.step(dt,i,b,sub?1.35:wing?1.5:.5,sub?HULLS[H.hull].top:SWIM.top+(MANTA.top-SWIM.top)*S.wing,may,sub?HULLS[H.hull].coast:SWIM.drag+(MANTA.drag-SWIM.drag)*S.wing);
   {/* four seconds without a finger on anything: you turn round and wave, lie back, spin ... */const c=camera.position,p=idle.step(dt,go&&r.mode===1&&r.grip>.9&&seen,stirred||!!i.boost||!!i.rise||Math.hypot(i.x,i.y)>.12,travel as IdleWay,!!h.ball?.(),size>=1&&lead<16,Math.atan2(c.x-x,c.z-z)-b.yaw,r.left/Math.max(12,r.ds));stirred=false;if(near.x<.02)side=r.u<-.8?1:-1;glide(near,p.near?1:0,2.6,dt);}if(!go)return false;if(free)r.boost=push;
   const e=1-Math.exp(-dt*4);if(sub){H.power+=(.35+.6*r.boost-H.power)*e;H.boost=r.boost;/* (one and the same: your own craft goes on from here) */H.blocked=0;S.x=H.x;S.y=H.y;S.z=H.z;S.yaw=H.yaw;S.pitch=H.pitch;S.yawV=H.yawV;S.speed=H.speed;S.roll=0;}
   S.time+=dt;if(dt>0){S.vx=(b.x-x)/dt;S.vy=(b.y-y)/dt;S.vz=(b.z-z)/dt;if(sub){H.vx=S.vx;H.vy=S.vy;H.vz=S.vz;}}S.under=Math.max(0,Math.min(1,(-S.y-.12)/.75));S.atTop=false;S.lifting=false;S.edge=0;S.effort+=((sub?H.power:.16)-S.effort)*e;/* it does the work: you get your breath back */S.breath=Math.min(1,S.breath+dt/11);return true;},
  /** After the sea's own lens. */
  lens(dt:number,view:EyeView,turned:number,tilted:number,upright:number){seen=view!=='eye';/* you feel the water: the picture trembles where a stream shoots out (not where it draws you in: that is to be soft) */{const k=r.mode===0&&!reduced?r.shove:0;shake+=(k-shake)*(1-Math.exp(-dt*5));if(shake>.004){const t=S.time;camera.rotateZ(shake*(.020*Math.sin(t*11.3)+.013*Math.sin(t*17.9+1)));camera.rotateX(shake*.011*Math.sin(t*14.1+2));camera.updateMatrixWorld();}}if(r.mode===0){if(eye.share===0&&r.grip<.0001)return;/* where you are after your own stroke, not before it */ride.locate(S.x,S.y,S.z,r);}eye.frame(dt,view,S.x,S.y,S.z,turned,tilted,H.k>.5?1:S.wing,upright,reduced);},
  /** After the colours of the water are set. */
  look_(dt:number,t:number,hour:HourMix){const c=camera.position;ride.locate(c.x,c.y,c.z,spot);if(spot.off>FAR||c.y>-.2){if(group.visible){group.visible=false;seal(false);}share=opens.x=opens.v=0;shut=false;return;}group.visible=true;
   if(hour.k!==told.k||hour.from!==told.from||hour.to!==told.to){told={from:hour.from,to:hour.to,k:hour.k};look.hour(told);}
   const at=ride.at(spot.s);camera.getWorldDirection(ways);const on=ways.x*at.tx+ways.y*at.ty+ways.z*at.tz>=0?1:-1,in_=spot.wide-spot.off;
   look.place(spot.s,t,c,on);ride.mouths(spot.s,mouth);const stream=mouth.on<1e4;own.uCaps.value.x=stream?-mouth.back:-1e3;own.uCaps.value.y=stream?mouth.on:1e3;
   {let a=-1e4,b=1e4;for(const p of POOLS){const d=((p-spot.s)%L+L*1.5)%L-L/2;if(d<=0)a=Math.max(a,d);else b=Math.min(b,d);}own.uPools.value.set(a,b);}
   // the wall opens round you with the one movement of the ride, as far as the lens is in it; it has gone again before the lens goes out through it, however near that is in each of the four views
   const F=own.uFeel.value;let k=in_<=0?0:Math.min(ease(0,.6,in_),glide(opens,(r.mode===1?ease(.04,.90,eye.share):ease(Math.min(.93,Math.max(.3,eye.through+.24)),.995,eye.share)*ease(r.wide+1.2,r.wide-1,r.off))*ease(0,.9,in_)*ease(.5,.8,spot.flow),r.mode===1?9:13,dt));if(k>.999&&opens.x>.999)k=1;if(in_<=0)opens.x=opens.v=0;share=F.x=k;
   const g=h.floor(at.x,at.z);reef+=(Math.max(0,Math.min(1,1-(at.y-at.wide-g-2)/11))-reef)*(1-Math.exp(-dt*1.6));F.w=reef;F.z=Math.max(0,Math.min(.9,(-at.y-7.5)*.055));
   shut=k>=1&&eye.share>=1&&Math.min(mouth.on,mouth.back)>OPEN;seal(shut&&!look.clear);
   if(mates){const on=shut&&mouth.on>OPEN+34;if(size<=0)lead=on?52:0;else lead+=on?(9.2-lead)*(1-Math.exp(-dt*.75)):dt*26;size=Math.max(0,Math.min(1,size+(shut?dt/.5:-dt/.12)));mates.group.visible=size>0;if(size>0)mates.update(t,dt,S);}
   look.wall.visible=k>0;/* from the side one skin of water is enough; its far side is seen near the wall and where you look into it (heat: half of what the tube costs) */const thin=Math.max(1-ease(1.5,5,-in_),stream?1-ease(24,40,Math.min(mouth.on,mouth.back)):1);own.uThin.value=/* it goes as the wall round you comes: no picture in which it is suddenly gone */look.clear&&Math.min(mouth.on,mouth.back)>=42?thin*(1-k):thin;look.far.visible=!shut&&size<=0&&own.uThin.value>.01&&(k<1||Math.min(mouth.on,mouth.back)<42)/* behind the closed wall nobody sees it */;own.uShow.value=stream?ease(.3,2.6,-in_):1;look.skin.visible=stream?in_<-.3:true;pace+=((r.mode?r.ds:0)-pace)*(1-Math.exp(-dt*4));life.place(spot.s,t,pace,reduced,1-ease(0,.6,k));},
  /** Pictures and tests: you ride here at once, with all of it round you. */
  board(s:number,u=0,v=0){const a=ride.at(s),b=H.mode==='sub'?H:S;b.x=a.x+a.sx*u+a.ux*v;b.y=a.y+a.uy*v;b.z=a.z+a.sz*u+a.uz*v;b.yaw=Math.atan2(a.tx,a.tz);b.pitch=b.roll=b.yawV=0;S.x=b.x;S.y=b.y;S.z=b.z;S.yaw=b.yaw;S.under=1;ride.put(s,u,v);eye.set(1);share=opens.x=1;opens.v=0;bring();},
  /** Let go at once: you go up to the island, or you are put somewhere else. */
  drop(){anew=0;idle.cut();near.x=near.v=0;ride.drop(true);eye.cut();share=opens.x=opens.v=0;shut=false;seal(false);},
  dispose(){seal(false);h.scene.remove(group);look.dispose();life.dispose();mates?.dispose();}};}
export type Current=ReturnType<typeof currentSteps> extends Generator<void,infer C>?C:never;
