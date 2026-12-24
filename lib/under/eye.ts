/**
 * The eye: all the camera code of the under-water world. Close behind and a little to the side, eased; never in the floor, a wreck, a rock or the
 * water line, never pressed against coral, and always with a free line to you: when something solid is in between it goes round or over it, and
 * comes closer meanwhile. When you let go for a while it drifts round to show the diver's face; the next touch brings it back behind.
 * Views (the camera button): behind, close, your own eyes (in the submarine from under the dome), wide (submarine only). They change nothing about
 * steering: the thumb always turns YOU. A second finger looks round (`orbit`); it comes back behind you as you go on. The horizon never tilts.
 */
import * as T from 'three';
import type {Travel} from './drive';
import type {SwimState} from './swim';
export type EyePlace={floor(x:number,z:number):number;/** Out of rocks and wrecks (writes p); soft plants do not count. */push(p:{x:number;y:number;z:number},r:number):void;/** 0..1: how far you see from a toward b. *//** The highest the lens may be here (under a cave's roof). */roof?(x:number,z:number):number;/** Joined to the island: the lens may not leave the water (only a leap takes it out). */sealed?():boolean;sight(a:T.Vector3,b:T.Vector3,r:number,/** More room at a's end: all of you must show, not a tip. */wide:number):number};
export type EyeNow={/** Steered now. */hold:boolean;/** Neither swimming freely nor driving. */changing:boolean;/** 0 swimming .. 1 in the submarine. */craft:number;reduced:boolean;/** In the submarine: where your eyes are (world). */seat?:T.Vector3|null};
export type EyeView='behind'|'close'|'eyes'|'wide';
/** In the order of the button. `far`, `up` stretch the usual place; `in` = from inside. */
export const EYE_VIEWS:readonly {id:EyeView;name:string;far:number;up:number;in:number;only?:readonly Travel[]}[]=[
 {id:'behind',name:'Behind you',far:1,up:1,in:0},{id:'close',name:'Close',far:.66,up:.66,in:0},{id:'eyes',name:'Your eyes',far:.66,up:.66,in:1},{id:'wide',name:'Wide',far:1.95,up:2.1,in:0,only:['sub']}];
/** The view after this one, for the way you travel. */
export function nextView(v:EyeView,way:Travel):EyeView{const n=EYE_VIEWS.length;let i=EYE_VIEWS.findIndex(e=>e.id===v);for(let k=0;k<n;k++){i=(i+1)%n;const e=EYE_VIEWS[i];if(!e.only||e.only.includes(way))return e.id;}return'behind';}
/** What a chosen view is while you travel this way: Wide waits for the submarine. */
export const viewIn=(v:EyeView,way:Travel):EyeView=>{const e=EYE_VIEWS.find(x=>x.id===v)!;return!e.only||e.only.includes(way)?v:'behind';};
/** Ways round something: turned by, raised by. */
const ROUND:readonly (readonly [number,number])[]=[[0,0],[.5,0],[-.5,0],[0,1.5],[1,.2],[-1,.2],[.6,1.5],[-.6,1.5],[1.6,.5],[-1.6,.5]];
const soft=(x:number)=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export function createEye(camera:T.PerspectiveCamera,S:SwimState,place:EyePlace){
 const eye=new T.Vector3(),look=new T.Vector3(),want=new T.Vector3(),aim=new T.Vector3(),me=new T.Vector3(),tryAt=new T.Vector3(),head=new T.Vector3(),hop=new T.Vector3(),was=new T.Vector3(),roof=-.42,E=(a:number,b:number,k:number,dt:number)=>a+(b-a)*(1-Math.exp(-dt*k));
 let ready=false,tight=0,pull=1,calm=0,round=0,lean=.34,turn=0,rise=0,pick=0,next=1,since=9,view:EyeView='behind',far=1,high=1,within=0,ox=0,oy=0,idle=9,lens=70,wasFov=0,yaw0=S.yaw,seated=false,bulk=0,/** Less motion: a leap does not lift the eye. */less=false,/** 0 = kept under the line .. 1 = as free as it was: while you fly. */out=0;const free=ROUND.map(()=>1);
 /** Where the eye would like to be, turned by `yaw` and raised by `up`. */
 const at=(o:T.Vector3,yaw:number,dist:number,pt:number,up:number)=>{const cp=Math.cos(pt);o.set(S.x-Math.sin(yaw)*cp*dist,(less?Math.min(0,S.y):S.y)-Math.sin(pt)*dist+up,S.z-Math.cos(yaw)*cp*dist);};
 const bound=(o:T.Vector3,k:number,over:number)=>{o.y=(1-k)*Math.max(o.y,over)+k*Math.min(o.y,roof);if(k>.9&&place.roof)o.y=Math.min(o.y,Math.max(S.y+.25,Math.min(place.roof(o.x,o.z),place.roof((o.x+S.x)/2,(o.z+S.z)/2))));const f=Math.max(place.floor(o.x,o.z)+.75,place.floor((o.x+S.x)/2,(o.z+S.z)/2)+.55);if(o.y<f)o.y=Math.min(f,k>.5?roof:9);if(k>.5){place.push(o,.55);if(o.y>roof)o.y=roof;}};
 return{/** On which side of you it is. */get side(){return lean<0?-1:1;},/** At once, without a way there. */cut(){ready=false;out=0;pull=1;turn=rise=0;pick=0;},
  get view(){return view;},set view(v:EyeView){view=v;},/** 0 outside .. 1 you look out of your own eyes. */get within(){return within;},/** Where the look-round finger points: turned (as yaw), tilted (up is plus). */get turned(){return ox;},get tilted(){return within>.5?-oy:oy;},
  /** The lens for this screen (degrees up and down). */set lens(v:number){lens=v;wasFov=0;},
  /** A finger looks round: by how much (rad). */
  orbit(a:number,b:number){ox=Math.max(-2.6,Math.min(2.6,ox+a));oy=Math.max(-.7,Math.min(.9,oy+b));idle=0;},
  frame(dt:number,N:EyeNow){less=N.reduced;const w=N.craft,V=EYE_VIEWS.find(e=>e.id===view)!,k1=ready,shut=!!place.sealed?.(),tall=camera.aspect<1;
   far=k1?E(far,V.far,5,dt):V.far;high=k1?E(high,V.up,5,dt):V.up;/* while something unfolds or folds you see it from outside *//* in shallow water the dome stands out of the sea: you see it from outside, under the line */const dry=shut&&!!N.seat&&w>.02&&N.seat.y>(within>.5?-.42:-.52);out=!shut?1:S.air?E(out,1,16,dt):E(out,0,9,dt);if(shut&&out<.02)out=0;const to_=V.in&&!N.changing&&!dry?1:0,step=dt/(N.reduced?.12:.42);within=k1?to_>within?Math.min(to_,within+step):Math.max(to_,within-step):to_;
   idle+=dt;{/* you turn to where the finger looks: the eye keeps its place meanwhile */let d=S.yaw-yaw0;d=Math.atan2(Math.sin(d),Math.cos(d));yaw0=S.yaw;if(N.hold&&ox*d>0)ox-=Math.sign(ox)*Math.min(Math.abs(ox),Math.abs(d));}if(idle>.9){ox=E(ox,0,N.hold||idle>5?1.2:0,dt);/* going on where you look: it levels out by itself only after a while */oy=E(oy,0,N.hold?(idle>2.5?.35:0):idle>5?2.2:0,dt);}
   // a big thing unfolds round you or folds away: room for it first, whatever the view; the room goes slowly
   bulk=N.changing?(k1?E(bulk,1,14,dt):1):E(bulk,0,1.6,dt);
   const rush=N.reduced?0:S.boost,g=S.wing,B=Math.max(w,bulk),dist=((tall?3.7:4.3)+(tall?1.55:1.7)*Math.max(w,bulk*1.25)+(tall?2.5:2.1)*g+.25*S.effort-.3*(1-S.under))*Math.max(far,.72*(w>.5?1:0),bulk)*(1+.17*rush),own=S.pitch-(within>.5?-oy:oy)*Math.min(1,S.effort),pt=own*.62+oy,cp=Math.cos(own*.62),up=((tall?1.25:1.15)+.95*(1-S.under)+.85*B+.55*g)*Math.max(high,bulk);
   calm=N.hold||S.atTop||N.changing||S.jet>.1||g>.1||idle<4?0:calm+dt;tight-=dt;if(tight>0)calm=Math.min(calm,1.5);const rest=N.reduced||within>0?0:Math.max(0,Math.min(1,(calm-1.6)/1.4));round=k1?E(round,rest,rest<round?4.5:.9,dt):rest;
   const to=S.yawV>.25?-.36:S.yawV<-.25?.36:lean<0?-.32:.32;lean=k1?E(lean,to,.9,dt):to;
   // at the surface the eye floats over the water; under it, under the ceiling: in between it goes straight through
   const deep=Math.max(0,Math.min(1,(-S.y-.25-.45*w)/1.0)),k0=deep*deep*(3-2*deep),k=1-(1-k0)*out,over=.72+.75*w,ya=S.yaw+ox+lean*(1-.35*w)+round*(lean<0?-1:1)*(.55+.55*w),lift=up-.35*round;
   me.set(S.x,S.y+.35+.25*w,S.z);const see=(i:number)=>{at(tryAt,ya+ROUND[i][0],dist,pt,lift+ROUND[i][1]);bound(tryAt,k,over);free[i]=place.sight(me,tryAt,.22,.12+.45*w);};
   // the way it takes now and two others a picture: it changes only when its own is shut, or the straight one is free again for a while
   if(k1){see(0);if(pick)see(pick);if(free[0]<1||pick)for(let n=0;n<2;n++){next=next%(ROUND.length-1)+1;if(next!==pick)see(next);}
    since=free[0]>=1?since+dt:0;if(pick&&since>.35)pick=0;else if(free[pick]<1){let best=pick,m=free[pick]*3-.6;for(let i=0;i<ROUND.length;i++){const c=free[i]*3-Math.abs(ROUND[i][0]-turn)*.45-Math.abs(ROUND[i][1]-rise)*.18-Math.abs(ROUND[i][0])*.1;if(c>m){m=c;best=i;}}pick=best;}
    turn=E(turn,ROUND[pick][0],3.4,dt);rise=E(rise,ROUND[pick][1],3.4,dt);}
   at(want,ya+turn,dist,pt,lift+rise);bound(want,k,over);
   const ahead=(3.2+1.5*w+1.8*g)*(1-round)*(1-w*.5*(1-S.effort))*(1-.35*Math.min(1,Math.abs(turn)))*Math.max(0,Math.cos(ox))*(1-Math.min(1,Math.abs(oy)));aim.set(S.x+Math.sin(S.yaw)*cp*ahead,S.y+Math.sin(S.pitch*.8)*ahead+.30-.2*(1-k)-.15*round-.5*w*k,S.z+Math.cos(S.yaw)*cp*ahead);
   // still something in between: it comes closer, quickly in, slowly out
   const open=place.sight(me,want,.2,.10+.40*w),near=open>=1?1:Math.max(.42-.04*w,open-.03);if(open<1&&round>.03)tight=3;/* no room to look round here: it stays behind */
   pull=k1?E(pull,near,near<pull?11:1.4,dt):near;want.lerpVectors(me,want,pull);
   if(k1){tryAt.subVectors(want,eye).multiplyScalar(1-Math.exp(-dt*4.6)).clampLength(0,Math.max(13,S.speed*1.5)*dt);eye.add(tryAt);}else eye.copy(want);
   if(k1&&k>.9&&eye.y>roof)eye.y=Math.max(E(eye.y,roof,9,dt),eye.y-9*dt);// you dive: the eye goes through the water line with you, it does not ride on it
   // and on its way it never cuts through a rock or a hull
   if(eye.y<=roof){for(let i=0;i<2;i++)place.push(eye,.2);eye.y=Math.min(roof,eye.y);}look.lerp(aim,k1?1-Math.exp(-dt*6.5):1);ready=true;
   const bed=place.floor(eye.x,eye.z)+.45;if(eye.y<bed)eye.y=bed;if(shut&&!S.air&&eye.y>roof){eye.y=Math.max(roof,eye.y-14*dt);if(out===0)eye.y=roof;}camera.position.copy(eye);
   if(within<=0){hop.set(0,0,0);seated=!!N.seat&&w>.02;}if(within>0){const u=soft(within),a=S.yaw+ox,p=Math.max(-1.3,Math.min(1.3,own-oy)),c=Math.cos(S.pitch);
    if(N.seat&&w>.02)head.copy(N.seat);else{head.set(S.x+Math.sin(S.yaw)*c*.52,S.y+.2+Math.sin(S.pitch)*.52,S.z+Math.cos(S.yaw)*c*.52);place.push(head,.16);const f=place.floor(head.x,head.z)+.3;if(head.y<f)head.y=f;/* never along the water line: quickly through it */if(head.y>-.16)head.y=-.16+(head.y+.16)*1.8;}
    // from your own head to the seat (and back) in one soft move
    const sits=!!N.seat&&w>.02;if(sits!==seated&&hop.lengthSq()<9)hop.add(was).sub(head).clampLength(0,3);seated=sits;hop.multiplyScalar(Math.exp(-dt*7));was.copy(head);head.add(hop);
    camera.position.lerp(head,u);if(!N.reduced)camera.position.y+=(.45+(sits?.55:0))*Math.sin(Math.PI*u)*(camera.position.y<-1.6?1:0);/* over the backpack behind the seat, not through it */tryAt.set(head.x+Math.sin(a)*Math.cos(p)*6,head.y+Math.sin(p)*6,head.z+Math.cos(a)*Math.cos(p)*6);tryAt.lerpVectors(look,tryAt,u);camera.lookAt(tryAt);}
   else camera.lookAt(look);if(out===0&&camera.position.y>roof)camera.position.y=roof;
   const fov=lens+(tall?4:8)*soft(within)+5.5*rush;if(Math.abs(fov-wasFov)>.03){wasFov=fov;camera.fov=fov;camera.updateProjectionMatrix();}}};}
export type Eye=ReturnType<typeof createEye>;
