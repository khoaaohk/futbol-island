/** A friend below, from what the relay tells of them: where they are, which way they face and how fast, a few times a second, smoothed and drawn
 *  about .3 s late (multiplayer/interp.ts). Out of that comes the state our own diver swims with (swim.ts), so the same body draws them: tilted up
 *  and down the way they go, leaning into a turn, legs going when they set off and long when they glide. Pure, no three.js: tests/under-pals.cjs. */
import type {RemotePose} from '../multiplayer/interp';
import {ORIGIN} from './stretch';
import {SWIM,type SwimState} from './swim';
/** The sea's surface in the island's height, and how far under it the feet of a swimmer lie: a diver is sent as SEA_LEVEL - 1 + their depth (isleRoom.ts). */
export const LIFT=1.43;
/** From this speed on something carries them (a manta, the submarine, the Current): nobody swims faster than 4.3. The relay does not say what it is. */
export const CARRIED=5.6;
/** A place further away than this from where they were drawn (m) is not swum to: they are there. */
const LEAP=12;
/** How hard the spring pulls (1/s). */const PULL=9;
/** The steepest they are drawn, as your own diver (rad). */const SWIM_TILT=SWIM.pitch;
export type PalSwim={s:SwimState;/** Were they drawn at all yet? */set:boolean;/** 0 = off, 1 = on: mask and fins, on when they go under. */gear:number;/** 0..1: something fast carries them. */carried:number};
export const palSwim=(offset=0):PalSwim=>({s:{x:0,y:SWIM.rest,z:0,yaw:0,pitch:0,roll:0,speed:0,yawV:0,breath:1,under:0,lifting:false,effort:0,time:offset,vx:0,vy:0,vz:0,atTop:true,edge:0,wing:0,air:false,leaps:false,boost:0,surge:0,spin:0,loop:0,kx:0,ky:0,kz:0},set:false,gear:0,carried:0});
const near=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),to=(a:number,b:number,rate:number,dt:number)=>a+(b-a)*(1-Math.exp(-rate*dt)),hold=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;
/** One picture on. True = they are somewhere else at once (nothing in between was drawn). */
export function palStep(o:PalSwim,p:RemotePose,dt:number):boolean{const s=o.s,x=p.x-ORIGIN.x,y=Math.min(SWIM.rest,p.y+LIFT),z=p.z-ORIGIN.z,far=(x-s.x)**2+(y-s.y)**2+(z-s.z)**2;
 const leap=!o.set||p.fade<.05||far>LEAP*LEAP;
 if(leap){const first=!o.set;o.set=true;s.x=x;s.y=y;s.z=z;s.vx=s.vy=s.vz=0;s.yaw=p.yaw;s.yawV=s.roll=s.pitch=0;s.speed=0;s.atTop=y>-.3;if(first)o.gear=y<-.6?1:0;}
 else if(dt>0){/* a soft spring (critically damped, exact for any dt) draws them to where the reports say: whatever those do from one to the next, their speed never jumps. It keeps them another fifth of a second behind, which nobody sees */
  const w=PULL,h=Math.exp(-w*dt),a=s.x-x,b=s.y-y,c=s.z-z,u=(s.vx+w*a)*dt,q=(s.vy+w*b)*dt,r=(s.vz+w*c)*dt;s.vx=(s.vx-w*u)*h;s.vy=(s.vy-w*q)*h;s.vz=(s.vz-w*r)*h;s.x=x+(a+u)*h;s.y=Math.min(SWIM.rest,y+(b+q)*h);s.z=z+(c+r)*h;
  const e=near(s.yaw-p.yaw),g=(s.yawV+w*e)*dt;s.yawV=(s.yawV-w*g)*h;s.yaw=near(p.yaw+(e+g)*h);}
 const flat=Math.hypot(s.vx,s.vz),v=Math.hypot(flat,s.vy);s.speed=v;s.time+=dt;
 /* up and down as they go; next to nothing at next to no speed: a friend who hangs still is not tilted by a wobble of the numbers *//* straight up or down nobody stands on their head: your own diver leans .33 then */const most=.36+(SWIM_TILT-.36)*Math.min(1,flat/1.2),want=s.atTop?0:hold(Math.atan2(s.vy,Math.max(flat,.9)),-most,most)*Math.min(1,v/.8);
 s.pitch=leap?want:to(s.pitch,want,5,dt);s.roll=to(s.roll,-s.yawV*.34*Math.min(1,s.speed/2.5),4,dt);
 const deep=-s.y;s.under=hold((deep-.12)/.75,0,1);if(s.atTop?deep>.44:deep<.09)s.atTop=!s.atTop;
 o.carried=leap?(v>CARRIED?1:0):to(o.carried,s.speed>CARRIED?1:s.speed<CARRIED-1.2?0:o.carried>.5?1:0,3,dt);
 /* legs: what the speed asks for; carried, they are long and still. Setting off shows more than going on (as with your own diver, whose effort is your thumb) */
 const work=s.speed<.35?0:hold(.35+s.speed/5,0,1)*(1-.9*o.carried);s.effort=to(s.effort,work,work>s.effort?6:3,dt);
 const on=deep>.75?1:deep<.35?0:o.gear>.5?1:0;o.gear=leap&&on===1&&deep>1.5?1:hold(o.gear+(on>o.gear?1:-1)*(on===o.gear?0:dt/.45),0,1);
 return leap;}
