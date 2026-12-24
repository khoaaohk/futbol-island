/** The hand in the wall of the tunnel. Pure (tested in node), nothing allocated: where on the real surface an arm of this length can reach. */
import {tOfHeight,waveAt,wavePoint,type Vec3Like} from './waveShape';
import type {RideSim} from './rideSim';
const p=wavePoint();
/** `on` 0..1, the point under the surface, the way out of the water there, and how far the body has to lean to get there (m). */
export const handTouch=()=>({on:0,x:0,y:0,z:0,nx:0,ny:1,nz:0,t:0,D:0,lean:0});
export type HandTouch=ReturnType<typeof handTouch>;
/** Shoulder to the middle of the hand, a little bent. */
export const REACH=.5;
export function reachWall(s:RideSim['state'],shoulder:Vec3Like,dt:number,o:HandTouch){
 const want=s.phase==='ride'&&s.inTunnel&&s.tube>.2&&s.t>=0?1:0;o.on+=((want?1:0)-o.on)*(1-Math.exp(-dt*(want?11:16)));if(o.on<.004){o.on=0;o.lean=0;return;}
 if(!want)return;
 // a little behind the shoulder, up the wall from the board: the first place the arm can reach, else the nearest there is
 const D=s.D-.16/s.spec.H,up=tOfHeight(.5,s.stage)<s.t?-1:1;let best=1e9,far=0,bt=s.t;
 for(let i=0;i<26;i++){const t=s.t+up*i*.011;if(t<0||t>1)break;waveAt(D,t,s.waveTime,s.spec,p);const d=Math.hypot(p.pos.x-shoulder.x,p.pos.y-shoulder.y,p.pos.z-shoulder.z),below=p.pos.y<shoulder.y-.3?.25:0,k=Math.abs(d-REACH*.93)+below;if(k<best){best=k;far=d;bt=t;}}
 o.t+=(bt-o.t)*(o.on<.1?1:1-Math.exp(-dt*14));o.D=D;waveAt(D,o.t,s.waveTime,s.spec,p);
 const deep=.035+.03*s.stall+.012*Math.sin(s.time*23)*Math.sin(s.time*7.3);o.nx=p.normal.x;o.ny=p.normal.y;o.nz=p.normal.z;o.x=p.pos.x-p.normal.x*deep;o.y=p.pos.y-p.normal.y*deep;o.z=p.pos.z-p.normal.z*deep;
 const d=Math.max(0,Math.min(.3,o.lean+far-REACH*.97));o.lean+=(d-o.lean)*(1-Math.exp(-dt*8));
}

const o=wavePoint(),w=wavePoint(),FEET=[.36,-.42,.78,-.86] as const;
export const boardSeat=()=>({lift:0});
/**
 * How far the board has to come out of the wall (m along its up) so that the deck stays dry under both feet. The wall of a small tunnel is
 * rounder than the board is long: lying on one point, nose and tail would be deep inside it. `f` nose, `n` up of the board as it is drawn,
 * `deck` = height of its deck over `at`.
 */
export function seatBoard(s:RideSim['state'],at:Vec3Like,f:Vec3Like,n:Vec3Like,deck:number,dt:number,seat:{lift:number},open=0/** what the open sea asks for (rideFloat.ts) */){
 let need=open;const quiet=s.phase==='sit'||s.phase==='paddle'||s.phase==='kickout';if(s.t>=0&&s.phase!=='air'&&s.phase!=='fall'){
  const W=s.waveTime,h=s.t>.97?-.012:.012;waveAt(s.D,s.t,W,s.spec,o);waveAt(s.D,s.t+h,W,s.spec,w);const tx=(w.pos.x-o.pos.x)/h,ty=(w.pos.y-o.pos.y)/h,tz=(w.pos.z-o.pos.z)/h;waveAt(s.D+.03,s.t,W,s.spec,w);const dx=(w.pos.x-o.pos.x)/.03,dy=(w.pos.y-o.pos.y)/.03,dz=(w.pos.z-o.pos.z)/.03,a=tx*tx+ty*ty+tz*tz,b=tx*dx+ty*dy+tz*dz,c=dx*dx+dy*dy+dz*dz,det=a*c-b*b||1;
  for(let i=0;i<4;i++){const m=FEET[i],qx=at.x+f.x*m-o.pos.x,qy=at.y+f.y*m-o.pos.y,qz=at.z+f.z*m-o.pos.z,x=qx*tx+qy*ty+qz*tz,y=qx*dx+qy*dy+qz*dz,t=Math.max(0,Math.min(1,s.t+(x*c-y*b)/det));waveAt(s.D+(y*a-x*b)/det,t,W,s.spec,w);
   const up=w.normal,k=Math.max(.35,up.x*n.x+up.y*n.y+up.z*n.z),over=((w.pos.x-at.x-f.x*m)*up.x+(w.pos.y-at.y-f.y*m)*up.y+(w.pos.z-at.z-f.z*m)*up.z)/k;need=Math.max(need,over-deck+(i<2||quiet?.03:-.04));}}
 need=Math.min(need,.6);seat.lift+=(need-seat.lift)*(1-Math.exp(-dt*(need>seat.lift?40:quiet?16:9)));return seat.lift;
}
