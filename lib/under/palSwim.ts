/** A friend below, from what the relay tells of them: where they are, which way they face and how fast, a few times a second, smoothed and about
 *  .3 s late (multiplayer/interp.ts). They are carried on from there, so that whoever swims beside you is seen beside you. Out of that comes the state our own diver swims with (swim.ts), so the same body draws them: tilted up
 *  and down the way they go, leaning into a turn, legs going when they set off and long when they glide. Pure, no three.js: tests/under-pals.cjs. */
import {Mode} from '../../multiplayer/protocol';
import type {RemotePose} from '../multiplayer/interp';
import {RING_N,nearest,theRing} from './currentLine';
import {ORIGIN} from './stretch';
import {SWIM,type SwimState} from './swim';
/** The sea's surface in the island's height, and how far under it the feet of a swimmer lie: a diver is sent as SEA_LEVEL - 1 + their depth (isleRoom.ts). */
export const LIFT=1.43;
/** From this speed on something carries them (a manta, the submarine, the Current): nobody swims faster than 4.3. The relay does not say what it is. */
export const CARRIED=5.6;
/** A place further away than this from where they were drawn (m) is not swum to: they are there. */
const LEAP=12;
/** How hard the spring pulls (1/s); and whoever hangs still: their sway comes as a jump of 10 cm about once a second. */const PULL=9,REST=3;
/** The steepest they are drawn, as your own diver (rad). */const SWIM_TILT=SWIM.pitch;
/** On their way to the relay and from it to you (s). */const WIRE=.04;
/** That much of what the reports are late they are carried on (all of it: past every turn and stop), and how softly (1/s). */const AHEAD=.75,EASE=7;
const went={x:0,y:0,z:0,turn:0},line={x:0,y:0,z:0,sx:0,sz:0,yaw:0},soft=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
/** The stream's middle at a place of the ring (in samples), and level to the side of it. */
const middle=(k:number)=>{const {at,to:t}=theRing(),i=Math.floor(k),f=k-i,a=(i&(RING_N-1))*3,b=(i+1&(RING_N-1))*3,m=(q:Float32Array,e:number)=>q[a+e]+(q[b+e]-q[a+e])*f,x=m(t,0),z=m(t,2),h=Math.sqrt(x*x+z*z);line.x=m(at,0);line.y=m(at,1);line.z=m(at,2);line.sx=z/h;line.sz=-x/h;line.yaw=Math.atan2(x,z);};
/** From x, y, z (island metres) `m` metres on with the Current, as far off its middle as before: into `went`. False = this is not in it. */
export function downstream(x:number,y:number,z:number,m:number,o=went):boolean{const R=theRing(),k=nearest(R,x,y,z),i=k*3,at=k+((x-R.at[i])*R.to[i]+(y-R.at[i+1])*R.to[i+1]+(z-R.at[i+2])*R.to[i+2])/R.step;middle(at);const u=(x-line.x)*line.sx+(z-line.z)*line.sz,v=y-line.y,yaw=line.yaw;
 if(R.flow[k]<.05||Math.hypot(u,v)>R.wide[k]+1.2)return false;middle(at+m/R.step);o.x=line.x+line.sx*u;o.y=line.y+v;o.z=line.z+line.sz*u;o.turn=near(line.yaw-yaw);return true;}
export type PalSwim={/** How far they are carried on (m). */gx:number;gz:number;/** 0..1: the Current has them; how far a metre of it takes them, and how much it turns them. */flow:number;ax:number;ay:number;az:number;at:number;s:SwimState;/** Were they drawn at all yet? */set:boolean;/** 0 = off, 1 = on: mask and fins, on when they go under. */gear:number;/** 0..1: something fast carries them. */carried:number;/** How hard the spring pulls just now. */pull:number};
export const palSwim=(offset=0):PalSwim=>({gx:0,gz:0,flow:0,ax:0,ay:0,az:0,at:0,s:{x:0,y:SWIM.rest,z:0,yaw:0,pitch:0,roll:0,speed:0,yawV:0,breath:1,under:0,lifting:false,effort:0,time:offset,vx:0,vy:0,vz:0,atTop:true,edge:0,wing:0,air:false,leaps:false,boost:0,surge:0,spin:0,loop:0,kx:0,ky:0,kz:0},set:false,gear:0,carried:0,pull:PULL});
const near=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),to=(a:number,b:number,rate:number,dt:number)=>a+(b-a)*(1-Math.exp(-rate*dt)),hold=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;
const led={x:0,y:0,z:0};
/** One picture on; `late` = how old the reports are (s); `keep` = out of the ground and the rocks: where they are carried on to nobody has been yet. True = they are somewhere else at once (nothing in between was drawn). */
export function palStep(o:PalSwim,p:RemotePose,dt:number,late=.25,keep?:(p:{x:number;y:number;z:number})=>void):boolean{const s=o.s;let x=p.x-ORIGIN.x,y=Math.min(SWIM.rest,p.y+LIFT),z=p.z-ORIGIN.z,yaw=p.yaw;
 /* half a second late a swimmer would be 2 m behind whoever swims beside them, a manta 7, in the Current 13: out of each other's sight. So they are drawn about where they are by now: on the way they
    face, and in the Current, whose way is known, along it with all their speed. It is as long as they are fast: they stop where they stop. Not up and down: nobody is told how fast that is, and worked out from the reports it was three times as jerky.
    (Busy: the wire has no speed then, but what they do) */
 {const v=p.mode===Mode.Busy?0:p.speed,m=v*(late+2/PULL+WIRE),on=v>4&&downstream(p.x,p.y+LIFT,p.z,m),w=on?soft(4,14,v):0,new_=!o.set||p.fade<.05;if(on){o.ax=(went.x-p.x)/m;o.ay=(went.y-p.y-LIFT)/m;o.az=(went.z-p.z)/m;o.at=went.turn/m;}
  o.flow=new_?w:to(o.flow,w,w>o.flow?2:1.3,dt);const k=m*o.flow,g=(m-k)*AHEAD,e=new_?1e3:EASE;o.gx=to(o.gx,Math.sin(p.yaw)*g,e,dt||1);o.gz=to(o.gz,Math.cos(p.yaw)*g,e,dt||1);x+=o.ax*k+o.gx;y=Math.min(SWIM.rest,y+o.ay*k);z+=o.az*k+o.gz;yaw+=o.at*k;if(keep&&o.flow<.5&&g>.15){led.x=x;led.y=y;led.z=z;keep(led);x=led.x;y=Math.min(SWIM.rest,led.y);z=led.z;}}
 const far=(x-s.x)**2+(y-s.y)**2+(z-s.z)**2;
 const leap=!o.set||p.fade<.05||far>LEAP*LEAP;
 if(leap){const first=!o.set,v=p.mode===Mode.Busy?0:p.speed;o.set=true;s.x=x;s.y=y;s.z=z;/* on their way already, if they swim */s.vx=Math.sin(yaw)*v;s.vy=0;s.vz=Math.cos(yaw)*v;s.yaw=yaw;s.yawV=s.roll=s.pitch=0;s.speed=0;s.atTop=y>-.3;if(first)o.gear=y<-.6?1:0;}
 else if(dt>0){/* a soft spring (critically damped, exact for any dt) draws them to where the reports say: whatever those do from one to the next, their speed never jumps. It keeps them another fifth of a second behind, which nobody sees */
  const idle=p.speed<.4&&far<.1,w=o.pull=to(o.pull,idle?REST:PULL,idle?1.5:12,dt),h=Math.exp(-w*dt),a=s.x-x,b=s.y-y,c=s.z-z,u=(s.vx+w*a)*dt,q=(s.vy+w*b)*dt,r=(s.vz+w*c)*dt;s.vx=(s.vx-w*u)*h;s.vy=(s.vy-w*q)*h;s.vz=(s.vz-w*r)*h;s.x=x+(a+u)*h;s.y=Math.min(SWIM.rest,y+(b+q)*h);s.z=z+(c+r)*h;
  const e=near(s.yaw-yaw),g=(s.yawV+PULL*e)*dt,i=Math.exp(-PULL*dt);s.yawV=(s.yawV-PULL*g)*i;s.yaw=near(yaw+(e+g)*i);}
 const flat=Math.hypot(s.vx,s.vz),v=Math.hypot(flat,s.vy);s.speed=v;s.time+=dt;
 /* up and down as they go; next to nothing at next to no speed: a friend who hangs still is not tilted by a wobble of the numbers *//* straight up or down nobody stands on their head: your own diver leans .33 then */const most=.36+(SWIM_TILT-.36)*Math.min(1,flat/1.2),want=s.atTop?0:hold(Math.atan2(s.vy,Math.max(flat,.9)),-most,most)*Math.min(1,v/.8);
 s.pitch=leap?want:to(s.pitch,want,5,dt);s.roll=to(s.roll,-s.yawV*.34*Math.min(1,s.speed/2.5),4,dt);
 const deep=-s.y;s.under=hold((deep-.12)/.75,0,1);if(s.atTop?deep>.44:deep<.09)s.atTop=!s.atTop;
 o.carried=leap?(v>CARRIED?1:0):to(o.carried,s.speed>CARRIED?1:s.speed<CARRIED-1.2?0:o.carried>.5?1:0,3,dt);
 /* legs: what the speed asks for; carried, they are long and still. Setting off shows more than going on (as with your own diver, whose effort is your thumb) */
 const work=s.speed<.35?0:hold(.35+s.speed/5,0,1)*(1-.9*o.carried);s.effort=leap?work:to(s.effort,work,work>s.effort?6:3,dt);
 const on=deep>.75?1:deep<.35?0:o.gear>.5?1:0;o.gear=leap&&on===1&&deep>1.5?1:hold(o.gear+(on>o.gear?1:-1)*(on===o.gear?0:dt/.45),0,1);
 return leap;}
