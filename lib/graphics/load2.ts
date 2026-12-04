import type * as T from 'three';
/**
 * lag_load2 (Dec 4 2026, _recovery-nov20/LOAD2-DEC4.md; DARK: LAG_DEFAULT_OFF until a real iPhone runs it). The first visit / cold load
 * on phones, from the real iPhone XS runs of Dec 4 afternoon (push 10). `&lag_load2=1` = all three parts; `&lag_load2=a,c` = some.
 *  a  the title's shader warm starts as soon as the title is up (not after the window load event + the whole pack download), its
 *     queue puts what is near the spawn first, and Town's tier-A hold starts at Town's first gate frame (overlapping the ground /
 *     upload / canvas gates) instead of after them, so its 2 s cap is no longer a pure wait at the end
 *  b  lag_warmmiss v2: everything lag_warmmiss does, EXCEPT its stand-ins jumping the queue (qF) ahead of the world's own programs:
 *     they queue after them and finish in the background; the title room warm only starts when the title queue is drained
 *  c  frame 0 primed behind the card: the full frame (comic scene + ink) drawn once into its real targets in no-block soft mode
 *     (programs still compiling are skipped, never waited for) while the card is still up, so the driver's first-use cost is not
 *     one frozen first frame
 * `&lag=0` turns it off with every other lag switch.
 */
export type Load2Part='a'|'b'|'c';
let cached:string|null|undefined;
function param(q?:string):string|null{
 if(q!==undefined){try{const p=new URLSearchParams(q);return p.get('lag')==='0'?null:p.get('lag_load2');}catch{return null;}}
 if(cached!==undefined)return cached;
 let v:string|null=null;try{if(typeof window!=='undefined'&&window.location){const p=new URLSearchParams(window.location.search);v=p.get('lag')==='0'?null:p.get('lag_load2');}}catch{v=null;}
 if(typeof window!=='undefined')cached=v;return v;
}
/** True when the `part` of lag_load2 is on (`q`: test a given query string instead of the page's). */
export function load2On(part:Load2Part,q?:string):boolean{
 const v=param(q);if(!v||v==='0')return false;if(v==='1')return true;
 return v.split(',').map(s=>s.trim()).includes(part);
}
/** load2 a: the spawn (lib/town/areaPacks.ts SPAWN_POINT) and the radius whose programs the title issues first. */
export const L2_SPAWN={x:103,z:-20},L2_NEAR_M=140;
/** load2 a: the title queue's order rule: a drawable whose bounds come within L2_NEAR_M of the spawn goes first (qF: never holds). */
export function nearSpawnFirst(o:T.Object3D):boolean{
 try{const e=o.matrixWorld.elements;const g=(o as T.Mesh).geometry as T.BufferGeometry|undefined,s=g?.boundingSphere;
  let x=e[12],z=e[14],r=0;
  if(s){const c=s.center;x=e[0]*c.x+e[4]*c.y+e[8]*c.z+e[12];z=e[2]*c.x+e[6]*c.y+e[10]*c.z+e[14];r=s.radius*Math.max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[8],e[9],e[10]));}
  return Math.hypot(x-L2_SPAWN.x,z-L2_SPAWN.z)-r<L2_NEAR_M;}catch{return false;}
}
/** load2 c: the frame-0 prime's slices (Town): the scene's top-level children in this many groups, one group per frame behind the card. */
export const L2_PRIME_SLICES=3;
