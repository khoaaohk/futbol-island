/**
 * SURF-ISLE (Dec 23 2026): the sums of the move between the island and the ride. Pure, no three.js (tests/surf-isle.cjs).
 * The two worlds are laid over each other: the surfer's place in the ride (it moves all the time) always lies on one fixed place in the
 * island's sea, turned so that the ride looks the way the island's camera looked. Both are drawn with the SAME camera, so the horizon,
 * the sea and the surfer agree while one picture opens inside the other.
 */
export const SEAM={/** seconds in and out */in:1.75,out:1.05,/** the hop into the water (share of `in`) */hop:[.05,.48],/** the ring of new water opens (share of `in`) */open:[.3,.98],sea:-.43,/** m: the camera rises over the gate and down on the other side */over:5.2} as const;
export const ease=(u:number)=>u<=0?0:u>=1?1:u*u*u*(u*(u*6-15)+10);
export const part=(t:number,[a,b]:readonly [number,number]|readonly number[])=>Math.max(0,Math.min(1,(t-a)/(b-a)));
export type V={x:number;y:number;z:number};
/** yaw of a look direction: 0 = +z. */
export const yawOf=(x:number,z:number)=>Math.atan2(x,z);
/** The turn that lays the ride's look on the island's. */
export const turnFor=(ride:number,island:number)=>{let a=island-ride;while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;};
export function toIsland(p:V,me:V,start:{x:number;z:number},turn:number,out:V){const x=p.x-me.x,z=p.z-me.z,c=Math.cos(turn),s=Math.sin(turn);out.x=start.x+x*c+z*s;out.z=start.z-x*s+z*c;out.y=p.y+SEAM.sea;return out;}
export function toRide(p:V,me:V,start:{x:number;z:number},turn:number,out:V){const x=p.x-start.x,z=p.z-start.z,c=Math.cos(turn),s=Math.sin(turn);out.x=me.x+x*c-z*s;out.z=me.z+x*s+z*c;out.y=p.y-SEAM.sea;return out;}
/** How sharp the ride is drawn: as the water's own rule (surfHeat.ts): 1.5, older and warm phones less, and one step down when pictures keep coming late. */
export const RATIOS=[1.5,1.4,1.25] as const;
export function firstRatio(phone:boolean,old:boolean,heat:number,dpr:number,now:number){if(!phone)return Math.min(2,dpr);const want=heat>=2?1.25:old||heat===1?1.4:1.5;return Math.min(want,dpr,Math.max(now,1.25));}
export function lateGuard(gap:number){let late=0,n=0;return(ms:number)=>{if(ms>250){late=n=0;return false;}n++;if(ms>gap*1.45)late++;if(n<150)return false;const bad=late>n*.3;late=n=0;return bad;};}
/** Done (or Escape): never lost. On the way in it is kept and answered the moment the camera is down; twice is once. */
export const onLeave=(phase:string):'now'|'later'|'no'=>phase==='play'?'now':phase==='in'?'later':'no';
export type Visit={rides:number;points:number;/** s, the longest */tunnel:number};
/** What The Point says when you are back: the best ride of this visit, nothing without one. */
export const bestLine=(v:Visit|null|undefined)=>{if(!v||v.rides<1)return '';const tube=v.tunnel>=.3?`${v.tunnel.toFixed(1)} s in the tunnel`:'';return v.points>0?`Best ride: ${String(Math.round(v.points)).replace(/\B(?=(\d{3})+$)/g,',')/* as points() in rideCoach.ts: no language tables in a ride */} points${tube?`, ${tube}`:''}`:tube?`Best ride: ${tube}`:'';};
/** The ride's own count as the island says it. */
export const visitOf=(b:{rides:number;points:number;tunnel:number}|null|undefined):Visit|null=>b&&b.rides>0?{rides:b.rides,points:b.points,tunnel:b.tunnel}:null;
