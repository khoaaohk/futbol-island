/**
 * The way to a place you picked on the large map, in the water itself: small clouds of bubbles run ahead of you towards it (the round map keeps
 * its flag). And: is something worth seeing far below you? Pure (no three.js, no DOM, no clock).
 */
export const LEAD={/** Seconds between two clouds. */every:.28,near:4,far:10,step:1.5,/** Never further to the side than this (rad): a place behind you calls from the edge of the picture. */side:.62,/** Here the place itself is in sight. */there:16} as const;
/** Where the next cloud rises: `n` counts them, `out` = local metres. False = you are there. */
export function leadAt(n:number,s:{x:number;y:number;z:number;yaw:number},to:{x:number;z:number},out:{x:number;y:number;z:number},floor:(x:number,z:number)=>number,/** Half the width of the picture (rad): narrow on an upright phone. */half=9){
 const side=Math.min(LEAD.side,half*.62),dx=to.x-s.x,dz=to.z-s.z,d=Math.hypot(dx,dz);if(d<LEAD.there)return false;let a=Math.atan2(dx,dz)-s.yaw;a=Math.atan2(Math.sin(a),Math.cos(a));a=s.yaw+Math.max(-side,Math.min(side,a));
 const steps=Math.round((LEAD.far-LEAD.near)/LEAD.step)+1,r=Math.min(d,LEAD.near+n%steps*LEAD.step);out.x=s.x+Math.sin(a)*r;out.z=s.z+Math.cos(a)*r;out.y=Math.max(floor(out.x,out.z)+.6,Math.min(-1.2,s.y-.5));return true;}
/** The Down button calls when a named place lies far below you, until you have gone down there once. */
export const BELOW={gap:9,done:5} as const;
export function createBelow(){const known=new Set<string>();let y0=0,was='';return{
 step(place:string,y:number,floor:number,under:number){if(!place||under<.4){was='';return false;}if(place!==was){was=place;y0=y;}if(y<y0-BELOW.done)known.add(place);return !known.has(place)&&y-floor>BELOW.gap;}};}
