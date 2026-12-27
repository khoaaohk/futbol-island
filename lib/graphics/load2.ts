import type * as T from 'three';
/**
 * lag_load2 (Dec 4 2026, _recovery-nov20/LOAD2-DEC4.md). The first visit / cold load on phones, from the real iPhone XS runs of Dec 4
 * afternoon (push 10). Dec 5 2026: ON after two real iPhones on live push 12: XS (A12), 14 loads all alive: Play -> controllable cold
 * 5 s dwell 14.5-15.8 -> 8.9-10.6 s, 10 s dwell 15.4 -> 8.2 s, warm 7.9 -> 5.9 s, no added freezing; 13 Pro Max (A15), cold:
 * 10.2 / 16.3 -> 10.1 / 8.6 s, 10 s dwell 8.3 -> 5.9 s; frame-0 gap halves on both (RC-LAG16B-DEC5.md). Default (no param) = all three
 * parts; `&lag_load2=0` (or `&lag=0`) = the push 12 path; `&lag_load2=a,c` = some parts.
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
 if(q!==undefined){try{const p=new URLSearchParams(q);return p.get('lag')==='0'?'0':p.get('lag_load2');}catch{return null;}}
 if(cached!==undefined)return cached;
 let v:string|null=null;try{if(typeof window!=='undefined'&&window.location){const p=new URLSearchParams(window.location.search);v=p.get('lag')==='0'?'0':p.get('lag_load2');}}catch{v=null;}
 if(typeof window!=='undefined')cached=v;return v;
}
/** True when the `part` of lag_load2 is on (`q`: test a given query string instead of the page's). */
export function load2On(part:Load2Part,q?:string):boolean{
 const v=param(q);if(v===null||v==='1'||v==='')return true;/* ON by default since Dec 5 2026 */if(v==='0')return false;
 return v.split(',').map(s=>s.trim()).includes(part);
}
/** load2 a: the spawn (lib/town/areaPacks.ts SPAWN_POINT) and the radius whose programs the title issues first. */
export const L2_SPAWN={x:103,z:-20},L2_NEAR_M=140;
/** lastspot (Dec 7 2026): the decided start point (a resume spot, lib/town/lastSpot.ts via its global hook: this file stays import-free), else L2_SPAWN. */
export function l2Start():{x:number;z:number}{try{const p=(globalThis as unknown as {__fiStartHook?:{point?:()=>{x:number;z:number}}}).__fiStartHook?.point?.();if(p&&Number.isFinite(p.x)&&Number.isFinite(p.z))return p;}catch{/* none */}return L2_SPAWN;}
/** first-draw (Dec 27 2026): where Town's first picture is taken from and what it looks at (Town.tsx, `initialFlying`): 28 m up with the jetpack; on the ground in a device's first session, at a saved spot and on the way back from
 *  a game. A guess, for the order of the title's list only. */
export function l2View(at:{x:number;z:number}=l2Start(),search?:string,welcome?:string|null){let foot=at.x!==L2_SPAWN.x||at.z!==L2_SPAWN.z;try{foot||=/[?&]from=/.test(search??location.search)||(welcome===undefined?localStorage.getItem('fi2-welcome-v1'):welcome)===null;}catch{foot=true;}
 const h=foot?0:28;return {from:[at.x+(foot?18:16),23+h,at.z+(foot?30:33)] as const,to:[at.x+(foot?2:0),h,at.z-(foot?3:0)] as const};}
/** load2 a: the title queue's order rule: a drawable whose bounds come within L2_NEAR_M of the spawn goes first (qF: never holds). */
export function nearSpawnFirst(o:T.Object3D,at:{x:number;z:number}=l2Start()):boolean{
 try{const e=o.matrixWorld.elements;const g=(o as T.Mesh).geometry as T.BufferGeometry|undefined,s=g?.boundingSphere;
  let x=e[12],z=e[14],r=0;
  if(s){const c=s.center;x=e[0]*c.x+e[4]*c.y+e[8]*c.z+e[12];z=e[2]*c.x+e[6]*c.y+e[10]*c.z+e[14];r=s.radius*Math.max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[8],e[9],e[10]));}
  return Math.hypot(x-at.x,z-at.z)-r<L2_NEAR_M;}catch{return false;}
}
/** load2 c: the frame-0 prime's slices (Town): the scene's top-level children in this many groups, one group per frame behind the card. */
export const L2_PRIME_SLICES=3;
/** calm-start (Dec 26 2026): groups of the scene that stand there visible when Town is built and that its first step puts away (or that hold nobody yet). Those pictures behind the card drew them, and the card waited for
 *  their five programs (half a second in the model of a phone with an empty shader cache). None of them holds a light. */
export const L2_NOT_YET=/^(live-rooftop-knockout|lesson-cues|open-sea-rays|remote-avatars)$/;
