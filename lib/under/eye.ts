/**
 * The eye: all the camera code of the under-water world. Close behind and a little to the side, eased; never in the floor, a wreck, a rock or the
 * water line, never pressed against coral, and always with a free line to you: when something solid is in between it goes round or over it, and
 * comes closer meanwhile. When you let go for a while it drifts round to show the diver's face; the next touch brings it back behind.
 */
import * as T from 'three';
import type {SwimState} from './swim';
export type EyePlace={floor(x:number,z:number):number;/** Out of rocks and wrecks (writes p); soft plants do not count. */push(p:{x:number;y:number;z:number},r:number):void;/** 0..1: how far you see from a toward b. */sight(a:T.Vector3,b:T.Vector3,r:number,/** More room at a's end: all of you must show, not a tip. */wide:number):number};
export type EyeNow={/** Steered now. */hold:boolean;/** Neither swimming freely nor driving. */changing:boolean;/** 0 swimming .. 1 in the submarine. */craft:number;reduced:boolean};
/** Ways round something: turned by, raised by. */
const ROUND:readonly (readonly [number,number])[]=[[0,0],[.5,0],[-.5,0],[0,1.5],[1,.2],[-1,.2],[.6,1.5],[-.6,1.5],[1.6,.5],[-1.6,.5]];
export function createEye(camera:T.PerspectiveCamera,S:SwimState,place:EyePlace){
 const eye=new T.Vector3(),look=new T.Vector3(),want=new T.Vector3(),aim=new T.Vector3(),me=new T.Vector3(),tryAt=new T.Vector3(),roof=-.42,E=(a:number,b:number,k:number,dt:number)=>a+(b-a)*(1-Math.exp(-dt*k));
 let ready=false,tight=0,pull=1,calm=0,round=0,lean=.34,turn=0,rise=0,pick=0,next=1,since=9;const free=ROUND.map(()=>1);
 /** Where the eye would like to be, turned by `yaw` and raised by `up`. */
 const at=(o:T.Vector3,yaw:number,dist:number,pt:number,up:number)=>{const cp=Math.cos(pt);o.set(S.x-Math.sin(yaw)*cp*dist,S.y-Math.sin(pt)*dist+up,S.z-Math.cos(yaw)*cp*dist);};
 const bound=(o:T.Vector3,k:number,over:number)=>{o.y=(1-k)*Math.max(o.y,over)+k*Math.min(o.y,roof);const f=Math.max(place.floor(o.x,o.z)+.75,place.floor((o.x+S.x)/2,(o.z+S.z)/2)+.55);if(o.y<f)o.y=Math.min(f,k>.5?roof:9);if(k>.5){place.push(o,.55);if(o.y>roof)o.y=roof;}};
 return{/** On which side of you it is. */get side(){return lean<0?-1:1;},/** At once, without a way there. */cut(){ready=false;pull=1;turn=rise=0;pick=0;},
  frame(dt:number,N:EyeNow){const w=N.craft,tall=camera.aspect<1,dist=(tall?3.7:4.3)+(tall?1.55:1.7)*w+.25*S.effort-.3*(1-S.under),pt=S.pitch*.62,cp=Math.cos(pt),up=(tall?1.25:1.15)+.95*(1-S.under)+.85*w,k1=ready;
   calm=N.hold||S.atTop||N.changing?0:calm+dt;tight-=dt;if(tight>0)calm=Math.min(calm,1.5);const rest=N.reduced?0:Math.max(0,Math.min(1,(calm-1.6)/1.4));round=k1?E(round,rest,rest<round?4.5:.9,dt):rest;
   const to=S.yawV>.25?-.36:S.yawV<-.25?.36:lean<0?-.32:.32;lean=k1?E(lean,to,.9,dt):to;
   // at the surface the eye floats over the water; under it, under the ceiling: in between it goes straight through
   const deep=Math.max(0,Math.min(1,(-S.y-.25-.45*w)/1.0)),k=deep*deep*(3-2*deep),over=.72+.75*w,ya=S.yaw+lean*(1-.35*w)+round*(lean<0?-1:1)*(.55+.55*w),lift=up-.35*round;
   me.set(S.x,S.y+.35+.25*w,S.z);const see=(i:number)=>{at(tryAt,ya+ROUND[i][0],dist,pt,lift+ROUND[i][1]);bound(tryAt,k,over);free[i]=place.sight(me,tryAt,.22,.12+.45*w);};
   // the way it takes now and two others a picture: it changes only when its own is shut, or the straight one is free again for a while
   if(k1){see(0);if(pick)see(pick);if(free[0]<1||pick)for(let n=0;n<2;n++){next=next%(ROUND.length-1)+1;if(next!==pick)see(next);}
    since=free[0]>=1?since+dt:0;if(pick&&since>.35)pick=0;else if(free[pick]<1){let best=pick,m=free[pick]*3-.6;for(let i=0;i<ROUND.length;i++){const c=free[i]*3-Math.abs(ROUND[i][0]-turn)*.45-Math.abs(ROUND[i][1]-rise)*.18-Math.abs(ROUND[i][0])*.1;if(c>m){m=c;best=i;}}pick=best;}
    turn=E(turn,ROUND[pick][0],3.4,dt);rise=E(rise,ROUND[pick][1],3.4,dt);}
   at(want,ya+turn,dist,pt,lift+rise);bound(want,k,over);
   const ahead=(3.2+1.5*w)*(1-round)*(1-w*.5*(1-S.effort))*(1-.35*Math.min(1,Math.abs(turn)));aim.set(S.x+Math.sin(S.yaw)*cp*ahead,S.y+Math.sin(S.pitch*.8)*ahead+.30-.2*(1-k)-.15*round-.5*w*k,S.z+Math.cos(S.yaw)*cp*ahead);
   // still something in between: it comes closer, quickly in, slowly out
   const open=place.sight(me,want,.2,.10+.40*w),near=open>=1?1:Math.max(.42-.04*w,open-.03);if(open<1&&round>.03)tight=3;/* no room to look round here: it stays behind */
   pull=k1?E(pull,near,near<pull?11:1.4,dt):near;want.lerpVectors(me,want,pull);
   if(k1){tryAt.subVectors(want,eye).multiplyScalar(1-Math.exp(-dt*4.6)).clampLength(0,13*dt);eye.add(tryAt);}else eye.copy(want);
   // and on its way it never cuts through a rock or a hull
   if(eye.y<=roof){for(let i=0;i<2;i++)place.push(eye,.2);eye.y=Math.min(roof,eye.y);}look.lerp(aim,k1?1-Math.exp(-dt*6.5):1);ready=true;
   const g=place.floor(eye.x,eye.z)+.45;if(eye.y<g)eye.y=g;camera.position.copy(eye);camera.lookAt(look);}};}
export type Eye=ReturnType<typeof createEye>;
