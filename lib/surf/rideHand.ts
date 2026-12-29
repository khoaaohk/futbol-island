/** The hand in the wall of the tunnel. Pure (tested in node), nothing allocated: where on the real surface an arm of this length can reach. */
import {waveAt,wavePoint,type Vec3Like} from './waveShape';
import type {RideSim} from './rideSim';
const p=wavePoint();
/** `on` 0..1, the point under the surface, the way out of the water there, and how far the body has to lean to get there (m). */
export const handTouch=()=>({on:0,x:0,y:0,z:0,nx:0,ny:1,nz:0,t:0,D:0,lean:0});
export type HandTouch=ReturnType<typeof handTouch>;
/** Shoulder to the middle of the hand, a little bent. */
export const REACH=.5;
export function reachWall(s:RideSim['state'],shoulder:Vec3Like,dt:number,o:HandTouch){
 let want=s.phase==='ride'&&s.inTunnel&&s.tube>.2&&s.t>=0;if(!want&&!o.on)return;
 // a little behind the shoulder
 const D=s.D-.16/s.spec.H;let far=0,bt=s.t;if(want){let best=1e9;
 // up the wall from the board (t falls) or a little down it, never the water under the board itself: standing off a wall that is upright the hand went through the legs to the deck
 for(let i=-8;i<19;i++){const t=s.t-i*.011;if(i>-2&&i<2||t<0||t>1)continue;waveAt(D,t,s.waveTime,s.spec,p);const d=Math.hypot(p.pos.x-shoulder.x,p.pos.y-shoulder.y,p.pos.z-shoulder.z),below=p.pos.y<shoulder.y-.3?.25:0,k=Math.abs(d-REACH*.93)+below;if(k<best){best=k;far=d;bt=t;}}
  // a new place takes hold at once while the hand is still away; when the nearest place leaps the hand lets go first and reaches again: it swept through the air towards points 3 to 11 m off (Dec 29 2026)
  if(far>REACH+(o.on<.02?.2:.4)-o.lean)want=false;/* out of reach even with the hips: the arm is only held out to it */else if(o.on<.02)o.t=bt;else if(Math.abs(bt-o.t)>.07)want=false;else o.t+=(bt-o.t)*(1-Math.exp(-dt*14));}
 const near=want?1-Math.max(0,Math.min(1,(far-REACH*1.12)/.12)):0;/* the hand is in the water only where the arm really gets to it */o.on+=(near-o.on)*(1-Math.exp(-dt*(near>o.on?9:14)));if(!want&&o.on<.02){o.on=0;o.lean=0;return;}
 o.D=D;waveAt(D,o.t,s.waveTime,s.spec,p);
 const deep=.035+.03*s.stall+.012*Math.sin(s.time*23)*Math.sin(s.time*7.3);o.nx=p.normal.x;o.ny=p.normal.y;o.nz=p.normal.z;o.x=p.pos.x-p.normal.x*deep;o.y=p.pos.y-p.normal.y*deep;o.z=p.pos.z-p.normal.z*deep;
 if(!want)return;const d=Math.max(0,Math.min(.3,o.lean+far-REACH*.97));o.lean+=(d-o.lean)*(1-Math.exp(-dt*(d<o.lean?14:9)));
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
