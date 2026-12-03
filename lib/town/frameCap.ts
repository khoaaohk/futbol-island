/** Phone frame cap for the island render loop (see docs/performance-guide.md, "Phone 30 fps cap").
 *
 * Rendered frames sit on a fixed grid of `interval` ms slots. A rAF callback renders when it reaches the next slot
 * (minus a small tolerance for vsync jitter), and the slot then advances by exactly one interval, so the grid never
 * creeps toward `now` and the rate can never exceed 1000 / interval. After a missed slot (a long frame, a dropped
 * vsync run or waking from sleep) the grid restarts at `now` instead of bursting to catch up.
 *
 * Works for 60 Hz (every 2nd vsync), 90 Hz (every 3rd) and 120 Hz ProMotion (every 4th) timestamps. The simulation's
 * `dt` is still measured from the previous rendered frame's real timestamp, so physics timing does not change. */
export const PHONE_FRAME_MS = 1000 / 30;
/** Early-arrival allowance for jittery timestamps. Well below one 120 Hz vsync (8.3 ms), so the 3rd 120 Hz vsync
 * (25 ms after a slot) can never pass for the 33.3 ms slot. */
export const FRAME_SLOT_TOLERANCE_MS = 3;

/** Returns the slot to store when the frame at `now` should render, or -1 to skip it.
 * `slot` is the value returned for the previous rendered frame (0 before the first one). */
export function frameCapSlot(now: number, slot: number, interval = PHONE_FRAME_MS, tolerance = FRAME_SLOT_TOLERANCE_MS, late = Infinity): number {
  if (!(slot > 0) || !Number.isFinite(slot)) return now;
  const gap = now - slot;
  if (gap < interval - tolerance) return -1;
  if (gap < Math.min(2 * interval - tolerance, interval + late)) return slot + interval;
  return now;
}
/** lag_grid (Dec 2 2026, FEEL-PACING-HUD-DEC2.md finding 3; FIRST-STEP-DEC2.md): pass as `late` and a frame that arrives more than this
 *  many ms after its slot restarts the grid at `now` (as a missed slot always did) instead of keeping the old grid, where the next frame
 *  came one vsync early to catch up (60 Hz: 50 -> 17 ms pairs; 120 Hz: 42 -> 25). 4 ms: above the timestamp jitter of an on-time
 *  frame, below one vsync at 120 Hz (8.3 ms), so any frame late by a whole vsync (60 / 90 / 120 Hz) re-anchors. Default Infinity = the
 *  old grid (every caller but the island loop, and `&lag_grid=0`). */
export const FRAME_LATE_MS = 4;

/** Town's largest frame step (s). It was 0.05 (one 20 fps frame), so every frame later than that (a missed refresh at the 24 fps
 *  tier: 58 ms; at the 30 fps cap: 50 ms + a few ms of timestamp wobble) silently dropped the excess: the fixed 60 Hz simulation
 *  fell behind the frames shown, a small stutter in anything fast (the zipline's camera at 25 m/s, Oct 15 2026). 1/15 s keeps a
 *  stall from becoming a jump (at most four ticks in one frame) and covers every capped rate's late frame. */
export const FRAME_DT_MAX = 1 / 15;

/** lag_vsync (pace-real, Dec 2 2026; _recovery-nov20/REAL-17-DEC2.md, PACE-REAL-DEC2.md): the real iPhone 17 Pro Max runs Safari's rAF at
 *  60 Hz with timestamps that wobble a few ms around the 33.3 ms grid, so the time grid (above) skipped an on-time 2nd tick (50 ms) and
 *  then caught up (17 ms): only 45-78 % of frames at 33 ms. This pacer measures the display's rAF rate (median rAF delta over >= 0.5 s,
 *  re-measured after the page is hidden) and, at ~60 Hz or ~120 Hz, caps by COUNTING whole display ticks between rendered frames
 *  (elapsed / tick, rounded, so +-1/2 tick of timestamp jitter cannot move a frame): 30 fps = every 2nd 60 Hz tick (4th at 120 Hz),
 *  the 20 fps rest every 3rd (6th), 15 fps every 4th (8th). A slot that is not a whole number of ticks rounds UP (the 24 fps tier on 60 Hz
 *  = every 3rd tick, 20 fps: a heat tier must never draw more than it asks; 120 Hz: exactly every 5th). A frame that overruns its slot renders on
 *  the next tick it can and the count restarts there (no catch-up frame). Other rates (75, 90, 144, 165 Hz, Low Power 30 Hz) use the time
 *  grid's slot snapped to whole measured ticks and anchored on each frame shown (lag_grid's restart, every frame). While measuring: the time grid as before.
 *  `slot()` keeps frameCapSlot's contract (returns the value to store as the previous frame, or -1 to skip), so the simulation's dt
 *  (real timestamps) and fixed-step interpolation are untouched. */
let tickNow=1000/60;
/** The display's rAF tick as last measured by a VsyncPacer (ms; 16.7 until measured). lag_gov2 counts a frame as MISSED when it came
 *  at least half a tick after its slot (lib/graphics/islandHeat.ts). */
export const displayTickMs=()=>tickNow;
export type VsyncClass=0|60|90|120|'other';
export const VSYNC_MEASURE_MS=500,VSYNC_MIN_DELTAS=20;
export function classifyRate(medianDeltaMs:number):VsyncClass{
 if(!(medianDeltaMs>0))return 0;const hz=1000/medianDeltaMs;
 return hz>=54&&hz<=66?60:hz>=84&&hz<=96?90:hz>=110&&hz<=130?120:'other';
}
/** Whole ticks a slot of `interval` ms takes (rounded up; 2.5 -> 3, 2.0 -> 2), never under 1. */
export const ticksFor=(interval:number,tick:number)=>Math.max(1,Math.ceil(interval/tick-.05));
export class VsyncPacer{
 rate:VsyncClass=0;tick=0;private d:number[]=[];private prev=-1;private t0=-1;
 /** Every rAF callback of the loop (rendered or skipped), before slot(). */
 observe(now:number){
  if(this.prev>=0&&this.rate===0){const dt=now-this.prev;if(dt>2&&dt<100){if(this.t0<0)this.t0=this.prev;this.d.push(dt);if(now-this.t0>=VSYNC_MEASURE_MS&&this.d.length>=VSYNC_MIN_DELTAS)this.classify();}}
  this.prev=now;
 }
 /** Page hidden / loop asleep for long: measure again on return (a monitor change, Low Power Mode, a ProMotion policy change). */
 reset(){this.rate=0;this.tick=0;this.d.length=0;this.prev=-1;this.t0=-1;}
 private classify(){
  const s=[...this.d].sort((a,b)=>a-b),med=s[s.length>>1];this.rate=classifyRate(med);
  if(this.rate===60||this.rate===120||this.rate===90)this.tick=1000/this.rate;
  else{const near=s.filter(x=>Math.abs(x-med)<=med*.25);this.tick=near.reduce((a,b)=>a+b,0)/Math.max(1,near.length);}
  this.d.length=0;if(this.tick>0)tickNow=this.tick;
 }
 /** frameCapSlot's contract: the value to store for this rendered frame, or -1 to skip. */
 slot(now:number,last:number,interval=PHONE_FRAME_MS,tolerance=FRAME_SLOT_TOLERANCE_MS,late=FRAME_LATE_MS):number{
  if(this.rate===60||this.rate===120){
   if(!(last>0)||!Number.isFinite(last))return now;
   return Math.round((now-last)/this.tick)>=ticksFor(interval,this.tick)?now:-1;
  }
  if(this.rate!==0&&this.tick>0){if(!(last>0)||!Number.isFinite(last))return now;return now-last>=(ticksFor(interval,this.tick)-.5)*this.tick?now:-1;}/* other rates: the slot snapped to whole measured ticks, anchored on the frame shown (the late rule's restart, always: no drift of an estimated tick against the grid) */
  return frameCapSlot(now,last,interval,tolerance,late);
 }
}
