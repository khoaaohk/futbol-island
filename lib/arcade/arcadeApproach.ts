/** Dec 4 2026 (rc-lag12): where a tap-to-walk approaches an upright cabinet from. walkTo() (arcadeRoomScene.ts) walks to a point 1.3 m
 *  out in front of the play spot, then onto the spot. FootGolf Island's front point (west wall, turned 60 degrees) fell INSIDE the air
 *  hockey table, so a tap from the east walked the player into the table and stopped there (no Play prompt; walking up by hand worked).
 *  When the usual front is blocked, the approach direction turns in 30 degree steps (nearest first) until the front point is free, the
 *  line from it to the play spot is free, and (when the walk comes along the aisle) the line from the aisle to it is free. Null = no
 *  free approach (the caller keeps the old route). `free(x,z)` = the room's static floor test (walls, cabinets, colliders). */
export type Pt={x:number;z:number};
export function arcadeLineFree(a:Pt,b:Pt,free:(x:number,z:number)=>boolean,step=.25,skip=0):boolean{
 const d=Math.hypot(b.x-a.x,b.z-a.z);if(d<1e-6)return free(a.x,a.z);
 for(let t=Math.min(skip,d);t<d;t+=step)if(!free(a.x+(b.x-a.x)*t/d,a.z+(b.z-a.z)*t/d))return false;return free(b.x,b.z);}
/** `from` (the direct walk, no aisle): the line from the player to the front must be free too (its first .6 m is not checked: the
 *  player may stand close to something). Null from a direct walk = take the aisle route instead (arcadeRoomScene.ts walkTo). */
export function arcadeApproachFront(yaw:number,dest:Pt,free:(x:number,z:number)=>boolean,aisleX:number|null,out=1.3,from:Pt|null=null):Pt|null{
 const at=(a:number):Pt=>({x:dest.x+Math.sin(a)*out,z:dest.z+Math.cos(a)*out});
 const ok=(f:Pt)=>free(f.x,f.z)&&arcadeLineFree(f,dest,free)&&(aisleX===null||arcadeLineFree({x:aisleX,z:f.z},f,free))&&(!from||arcadeLineFree(from,f,free,.25,.6));
 const f0=at(yaw);if(free(f0.x,f0.z))return f0;/* the usual front: unchanged for every cabinet whose front is free */
 for(let k=1;k<=5;k++)for(const s of [1,-1]){const f=at(yaw+s*k*Math.PI/6);if(ok(f))return f;}
 return null;}
