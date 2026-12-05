/**
 * lag_rt (lag4, Dec 2 2026; _recovery-nov20/LAG4-DEC2.md): the comic look's screen-size render targets kept per drawing size, so a
 * pixel-ratio change (standing <-> moving, the step-up, a heat / governor step) points the ink pass at a set that already exists instead
 * of `setSize` (dispose + re-create: colour + float depth + post smoother = 3 textures + 2 framebuffers, 11-15 MB, 124-460 ms on a phone).
 * Pure logic (no three, no window): the comic look supplies `alloc` / `free` and the clock; tests drive it directly.
 *  - `wanted` keys (the device's standing + moving size at the current tier, and a size Town is about to switch to) are allocated in
 *    idle time (`idle()`, called from a task after the island's frame), at most one set per call.
 *  - `get` never allocates; `take` allocates only on a miss (counted: `misses`), i.e. a size nobody announced.
 *  - a set neither wanted nor drawn for `freeMs` (60 s) is freed; at most RT_CAP (2) sets: an unwanted one makes room for a wanted one
 *    (in idle time, never in a switch frame); the set drawn last is never freed.
 */
export const RT_FREE_MS=60000;
/** At most this many sets (today = 1): the standing + the moving size. */
export const RT_CAP=2;
export type RtKey=string;
export const rtKey=(w:number,h:number):RtKey=>w+'x'+h;
/** Drawing size of the island viewport (CSS px) at `ratio`, as three computes it (WebGLRenderer.setViewport: multiplyScalar(ratio).round()). */
export function rtSize(cssW:number,cssH:number,ratio:number):[number,number]{return [Math.max(1,Math.round(cssW*ratio)),Math.max(1,Math.round(cssH*ratio))];}
/**
 * coldfreeze item 0 (Dec 4 2026, real XS: the comic targets flipped 656x1109 <-> 656x1110 every 0.5-1 s while walking, ~110
 * reallocations of 2.8 MB in 30 s). Cause: the comic pass read three's CURRENT viewport, which three rounds in setViewport
 * (`multiplyScalar(ratio).round()`) but floors in setRenderTarget(null) (`.floor()`): 634 css x 1.75 = 1109.5 -> 1110 after Town's
 * setViewport, 1109 after any target switch. The comic look now sizes its targets from the CSS viewport x ratio with rtSize (one
 * rounding everywhere) and keeps the current size for a +-RT_WOBBLE_PX change (hysteresis): a real resize (rotation, a ratio step)
 * moves far more than 1 px.
 */
export const RT_WOBBLE_PX=1;
export function rtStable(prev:readonly [number,number]|null,w:number,h:number):[number,number]{
 if(prev&&Math.abs(w-prev[0])<=RT_WOBBLE_PX&&Math.abs(h-prev[1])<=RT_WOBBLE_PX)return [prev[0],prev[1]];return [w,h];
}
/** Bytes of one set: colour RGBA8 (4) + float depth (4) [+ post smoother RGBA8 (4)]. */
export function rtSetBytes(w:number,h:number,post:boolean):number{return w*h*(post?12:8);}
export class TargetSets<S>{
 private sets=new Map<RtKey,{s:S;used:number}>();
 private want=new Set<RtKey>();
 misses=0;allocs=0;frees=0;last:RtKey|null=null;
 constructor(private alloc:(key:RtKey)=>S,private free:(s:S,key:RtKey)=>void,private freeMs=RT_FREE_MS,private cap=RT_CAP){}
 /** The sizes the device will draw at next (replaces the previous list; the old ones age out after freeMs). */
 setWanted(keys:readonly RtKey[]){if(keys.length===this.want.size&&keys.every(k=>this.want.has(k)))return;this.want=new Set(keys);}
 /** Add one size to the wanted list (Town is about to switch to it). */
 addWanted(key:RtKey){this.want.add(key);}
 has(key:RtKey){return this.sets.has(key);}
 /** The set without touching its clock or `last` (idle work). */
 peek(key:RtKey):S|undefined{return this.sets.get(key)?.s;}
 /** No allocation: the set if it exists. */
 get(key:RtKey,now:number):S|undefined{const e=this.sets.get(key);if(e){e.used=now;this.last=key;}return e?.s;}
 /** The draw path: the set, allocated here only on a miss (a size nobody announced: today's cost, once). */
 take(key:RtKey,now:number):S{const s=this.get(key,now);if(s!==undefined)return s;this.misses++;const n=this.make(key,now);this.last=key;return n;}
 private make(key:RtKey,now:number):S{const s=this.alloc(key);this.allocs++;this.sets.set(key,{s,used:now});return s;}
 /** A wanted size without a set (the next idle allocation), or null. */
 pending():RtKey|null{for(const k of this.want)if(!this.sets.has(k))return k;return null;}
 /** Idle work, ONE step per call: (1) free a set nobody wants or drew for freeMs, or the least recently drawn unwanted set when a wanted
  *  size needs room (at most `cap` sets: memory = today's largest set + one); (2) else allocate one missing wanted set. */
 idle(now:number):'alloc'|'free'|null{
  const k=this.pending();let lru:RtKey|null=null,lruAt=Infinity;
  for(const [key,e] of this.sets){if(key===this.last||this.want.has(key))continue;
   if(now-e.used>=this.freeMs){this.drop(key);return 'free';}
   if(e.used<lruAt){lruAt=e.used;lru=key;}}
  if(k===null)return null;
  if(this.sets.size>=this.cap){if(lru===null)return null;this.drop(lru);return 'free';}
  this.make(k,now);return 'alloc';
 }
 private drop(key:RtKey){const e=this.sets.get(key);if(!e)return;this.free(e.s,key);this.sets.delete(key);this.frees++;}
 get size(){return this.sets.size;}
 keys(){return [...this.sets.keys()];}
 each(fn:(s:S,key:RtKey)=>void){for(const [k,e] of this.sets)fn(e.s,k);}
 clear(){for(const [k,e] of this.sets)this.free(e.s,k);this.sets.clear();}
}
/** Town's side: a ratio change waits (at most `maxWaitMs`) until the comic look says its targets exist; the frame of the switch then
 *  allocates nothing (only the canvas resize remains). `ready` also announces the size, so the look allocates it in the next idle beat. */
export class RatioGate{
 pending=0;since=0;waits=0;
 constructor(private maxWaitMs=400){}
 /** `want`: the ratio MotionResolution returned this frame (0 = unchanged). Returns the ratio to apply now, or 0. */
 next(want:number,now:number,ready:(r:number)=>boolean):number{
  if(want){if(want!==this.pending){this.pending=want;this.since=now;}}
  if(!this.pending)return 0;
  if(ready(this.pending)||now-this.since>=this.maxWaitMs){const r=this.pending;this.pending=0;return r;}
  this.waits++;return 0;
 }
}
