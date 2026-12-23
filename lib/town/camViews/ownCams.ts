/** OWN-CAM (Dec 23 2026; owner: "there seems to be issues when turning and the camera changes and is glitchy"). The stadium's inside camera
 *  (stadium2/interiorView.ts) and the Summit tunnel's (tunnelWalk.ts) take the picture over from Close / Behind you / Eye level and give it
 *  back. Both hand-overs went through Town's high Original pose: 6 m behind the player -> 42 m up -> 7 m behind them, in and out. Now
 *  each side starts at the pose LAST DRAWN (`last`) and the view is handed back in the very frame the other lets go (`handOver`: no 0.25 s
 *  hold, no foreign writer). `soft` tells those two cameras that they may (switch lag_turnback, with Behind you's own turn-round). */
export type LowCam={tun?:typeof bore;on:boolean;allow:boolean;soft?:boolean;last?:{dx:number;dy:number;dz:number;lx:number;ly:number;lz:number;fov:number;far:number}|null};
type Dir={view:string;last:LowCam['last'];claim(o:string):void;release(o:string):void;handOver():void};
type Tun={active:boolean;/** 0 = Behind you has it, 1 = the tunnel's camera has it, 2 = it lets go */low?:number}|undefined;
export function createOwnCams(soft:boolean){let st=false,tu=false;
 return (d:Dir,G:LowCam,tun:Tun,stadium:boolean)=>{G.soft=soft;if(!soft)return;G.tun=bore;const low=d.view!=='classic';G.last=low?d.last:null;
  const t=low&&tun?.low===1;/* not `active`: on its first tick the tunnel has drawn nothing yet (a moped from the side: one frame of the high pose, and the view turned round in it) */if(t!==tu){if(t)d.claim('tunnel');else d.release('tunnel');}
  if(low&&(tu&&!t||st&&!stadium))d.handOver();tu=t;st=stadium;};}
/** The Summit tunnel's camera (tunnelWalk.ts): an even turn (rad/s, rad/s^2), the way in from the pose drawn last (s), the cone of a pull round
 *  straight down (rad from up). */
export const TURN={max:5,acc:16,in:.6,cone:2.3} as const;
type V={x:number;y:number;z:number};type Bore={camA:number;camV:number;swingSide:number;camDir:0|1|-1;revT:number;camFlips:number;back:boolean;ang:number};
const last=()=>(globalThis as {__fiCamLow?:LowCam}).__fiCamLow?.last,e={t:9,x:0,y:0,z:0,a:0,b:0,c:0};
const bore={
 start(){e.t=0;},
 keep(x:number,y:number,z:number,cam:V,look:V){const L=last();if(!L)return false;cam.x=x+L.dx;cam.y=y+L.dy;cam.z=z+L.dz;look.x=x+L.lx;look.y=y+L.ly;look.z=z+L.lz;return true;},
 blend(x:number,y:number,z:number,dt:number,cam:V,look:V){const L=last();if(!L||e.t>=TURN.in)return;
  if(!e.t){e.x=x+L.dx-cam.x;e.y=y+L.dy-cam.y;e.z=z+L.dz-cam.z;/* the old view's line, as long as this one's */const d=Math.hypot(look.x-cam.x,look.y-cam.y,look.z-cam.z)/10;e.a=x+L.dx+(L.lx-L.dx)*d-look.x;e.b=y+L.dy+(L.ly-L.dy)*d-look.y;e.c=z+L.dz+(L.lz-L.dz)*d-look.z;}
  e.t+=dt;const q=Math.min(1,e.t/TURN.in),w=1-q*q*(3-2*q);cam.x+=e.x*w;cam.y+=e.y*w;cam.z+=e.z*w;look.x+=e.a*w;look.y+=e.b*w;look.z+=e.c*w;},
 swing(s:Bore,target:number,dt:number,fv:number){if(s.camA===target&&!s.camV)return;if(!s.camV&&(s.camA===0||s.camA===1))s.swingSide=Math.abs(fv)<.5?1:-Math.sign(fv);
  const r=(target-s.camA)*Math.PI,m=TURN.acc*dt;s.camV+=Math.max(-m,Math.min(m,Math.sign(r)*Math.min(TURN.max,Math.sqrt(1.6*TURN.acc*Math.abs(r)))-s.camV));s.camA+=s.camV*dt/Math.PI;
  if(Math.abs(target-s.camA)<.01&&Math.abs(s.camV)<1||s.camA<0||s.camA>1){s.camA=target;s.camV=0;}},
 /** a fresh pull, not a sweep round the rim */
 pull(s:Bore,held:boolean,sx:number,sy:number){const a=Math.atan2(sx,-sy),back=held&&Math.abs(a)>=TURN.cone;if(back&&!s.back&&(s.ang===9||Math.abs(Math.atan2(Math.sin(a-s.ang),Math.cos(a-s.ang)))>.6)){s.camDir=-s.camDir as 1|-1;s.revT=0;s.camFlips++;}s.back=back;s.ang=held?a:9;},
};
