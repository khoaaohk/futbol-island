/** OWN-CAM (Dec 23 2026; owner: "there seems to be issues when turning and the camera changes and is glitchy"). The stadium's inside camera
 *  (stadium2/interiorView.ts) and the Summit tunnel's (tunnelWalk.ts) take the picture over from Close / Behind you / Eye level and give it
 *  back. Both hand-overs went through Town's high Original pose: 6 m behind the player -> 42 m up -> 7 m behind them, in and out. Now
 *  each side starts at the pose LAST DRAWN (`last`) and the view is handed back in the very frame the other lets go (`handOver`: no 0.25 s
 *  hold, no foreign writer). `soft` tells those two cameras that they may (switch lag_turnback, with Behind you's own turn-round). */
export type LowCam={on:boolean;allow:boolean;soft?:boolean;last?:{dx:number;dy:number;dz:number;lx:number;ly:number;lz:number;fov:number;far:number}|null};
type Dir={view:string;last:LowCam['last'];claim(o:string):void;release(o:string):void;handOver():void};
type Tun={active:boolean;/** 0 = Behind you has it, 1 = the tunnel's camera has it, 2 = it lets go */low?:number}|undefined;
export function createOwnCams(soft:boolean){let st=false,tu=false;
 return (d:Dir,G:LowCam,tun:Tun,stadium:boolean)=>{G.soft=soft;if(!soft)return;const low=d.view!=='classic';G.last=low?d.last:null;
  const t=low&&tun?.low===1;/* not `active`: on its first tick the tunnel has drawn nothing yet (a moped from the side: one frame of the high pose, and the view turned round in it) */if(t!==tu){if(t)d.claim('tunnel');else d.release('tunnel');}
  if(low&&(tu&&!t||st&&!stadium))d.handOver();tu=t;st=stadium;};}
