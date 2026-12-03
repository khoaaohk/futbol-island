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

/** lag_vsync v2 (vsync2, Dec 3 2026; _recovery-nov20/VSYNC2-DEC2.md). v1 (pace-real, push 2) measured the display ONCE from the first 0.5 s
 *  of rAF deltas after the loop started, i.e. the heavy first frames after load (deltas ~33 ms): the real iPhone XS (60 Hz) was read
 *  as 'other' with a ~33 ms tick, then drew on every 60 Hz rAF (17 ms) or missed a 50.4 ms threshold by a hair (67 ms). v2:
 *  1. MEASURE continuously: a rolling window of the last 120 rAF deltas (4-250 ms). A known rate (144 / 120 / 90 / 60 Hz) is the
 *     smallest period whose single-period deltas make >= 5 % of the window (30 % above 60 Hz: a real fast display paced to 30 fps shows ~75 %) while >= 60 % of all deltas are whole multiples of it
 *     (a 33 ms delta on a 60 Hz screen = 2 periods of a busy main thread, not a 30 Hz screen). 30 Hz (iOS Low Power Mode, rAF itself
 *     throttled) only from >= 60 deltas over >= 2 s with no delta under 28 ms and >= 90 % on multiples of 33.3 ms. Anything else, or
 *     fewer than 30 deltas: unknown -> the time grid (frameCapSlot + lag_grid's late rule). A new verdict must hold for 1 s (checked
 *     every 10 callbacks) before it is used; while it waits, the time grid paces.
 *  2. COUNT: render when floor(elapsed / period + 0.45) reaches the target count (30 fps = 2 periods at 60 Hz, 4 at 120 Hz; the
 *     20 fps rest 3 / 6; a slot that is not whole periods rounds up; at 30 Hz the target rounds DOWN, so the rest stays at 30, never 15).
 *     The threshold sits between two vsyncs (0.45 period from one, 0.55 from the other), so timestamp jitter cannot move a frame by a
 *     period ("miss by a hair" is impossible), and after a stall the frame renders on the first eligible callback and counts from there.
 *  3. FAIL SAFE: every presented interval is judged against the requested slot: EARLY (< 80 % of it) or LATE BY THE PACER (the
 *     callback before it was already one the time grid would have drawn on). > 12 of the last 60, or 15 in a row -> 10 s of the time
 *     grid, window cleared, re-measured (`vs:fallback <why>`); 3 rate changes within 10 s -> `vs:fallback unstable`; after 3 fallbacks
 *     the pacer stays on the time grid for the session (`... off`).
 *  `slot()` keeps frameCapSlot's contract (returns the value to store as the previous frame, or -1 to skip), so the simulation's dt
 *  (real timestamps) and fixed-step interpolation are untouched. */
let tickNow=1000/60;
/** The display period the island loop paces against (ms): the pacer's measured period while it is pacing, else 16.7 (pacer off,
 *  measuring, unknown or in fallback). lag_gov2 counts a frame as MISSED when it came at least half a tick after its slot
 *  (lib/graphics/islandHeat.ts). */
export const displayTickMs=()=>tickNow;
export const VSYNC_RATES=[144,120,90,60,30] as const;
export const VSYNC_WINDOW=120,VSYNC_MIN_SAMPLES=30,VSYNC_HOLD_MS=1000,VSYNC_EVAL_EVERY=10,VSYNC_FALLBACK_MS=10000,VSYNC_MAX_FALLBACKS=3;
const tolFor=(p:number)=>p*(p>15?.2:.15);
/** The display rate (Hz) a window of `n` rAF deltas shows, or 0 when it is not clearly one of VSYNC_RATES. `spanMs`: time the window covers. */
export function measureRate(d:ArrayLike<number>,n:number,spanMs:number):number{
 if(n<VSYNC_MIN_SAMPLES)return 0;
 for(const hz of VSYNC_RATES){
  const P=1000/hz,tol=tolFor(P);let one=0,fit=0,under=0;
  for(let i=0;i<n;i++){const x=d[i],k=Math.round(x/P);if(k===1&&Math.abs(x-P)<=tol)one++;if(k>=1&&Math.abs(x-k*P)<=tol)fit++;if(x<28)under++;}
  if(one<Math.max(3,n*(hz>60?.3:.05)))continue;
  if(hz===30)return n>=60&&spanMs>=2000&&under===0&&fit>=n*.9?30:0;
  if(fit>=n*.6)return hz;
 }
 return 0;
}
/** Whole periods a slot of `interval` ms takes (rounded up; 2.5 -> 3, 2.0 -> 2), never under 1. */
export const ticksFor=(interval:number,tick:number)=>Math.max(1,Math.ceil(interval/tick-.05));
let activePacer:VsyncPacer|null=null;
/** `?fps=1` readout line ('' while lag_vsync is off). */
export const vsyncStatus=()=>activePacer?activePacer.status():'';
export class VsyncPacer{
 /** The decided display rate (Hz; 0 = unknown / measuring) and its period (ms). */
 hz=0;P=0;fallbacks=0;fallbackUntil=-1;lastFallback='';
 private d=new Float64Array(VSYNC_WINDOW);private at=new Float64Array(VSYNC_WINDOW);private head=0;private n=0;
 private prev=-1;private prevCb=-1;private evalN=0;private pend=-1;private pendAt=0;private changes:number[]=[];
 private err=new Uint8Array(60);private errHead=0;private errN=0;private errSum=0;private errRun=0;private lastRec=-1;
 private hit=new Uint8Array(120);private hitHead=0;private hitN=0;private hitSum=0;
 constructor(private log:(line:string)=>void=()=>{}){activePacer=this;tickNow=1000/60;}
 /** Pacing by counting now (else the time grid: no verdict, a different verdict waiting out its 1 s hold, a fallback). */
 pacing(now:number){return this.hz>0&&this.pend<0&&this.fallbacks<VSYNC_MAX_FALLBACKS&&now>=this.fallbackUntil;}
 /** Every rAF callback of the loop (rendered or skipped), before slot(). */
 observe(now:number){
  const dt=this.prev>=0?now-this.prev:-1;this.prevCb=this.prev;this.prev=now;
  if(dt<4||dt>250||this.fallbacks>=VSYNC_MAX_FALLBACKS)return;
  this.d[this.head]=dt;this.at[this.head]=now;this.head=(this.head+1)%VSYNC_WINDOW;if(this.n<VSYNC_WINDOW)this.n++;
  if(++this.evalN<VSYNC_EVAL_EVERY)return;this.evalN=0;
  const span=now-this.at[(this.head-this.n+VSYNC_WINDOW)%VSYNC_WINDOW],c=measureRate(this.d,this.n,span);
  if(c===this.hz){this.pend=-1;return;}
  if(c!==this.pend){this.pend=c;this.pendAt=now;return;}
  if(now-this.pendAt<VSYNC_HOLD_MS)return;
  const was=this.hz;this.hz=c;this.P=c?1000/c:0;this.pend=-1;this.clearChecks();
  if(c)this.log(`vs:rate ${c} ${this.n}`);else if(was)this.log('vs:fallback unknown');
  if(was){this.changes.push(now);while(this.changes.length&&now-this.changes[0]>VSYNC_FALLBACK_MS)this.changes.shift();if(this.changes.length>=3){this.changes.length=0;this.fallback(now,'unstable');}}
 }
 /** Page hidden / loop asleep: measure again on return (a monitor change, Low Power Mode, a ProMotion policy change). */
 reset(){this.hz=0;this.P=0;this.n=0;this.head=0;this.prev=-1;this.prevCb=-1;this.evalN=0;this.pend=-1;this.clearChecks();tickNow=1000/60;}
 private clearChecks(){this.err.fill(0);this.errHead=this.errN=this.errSum=this.errRun=0;this.hit.fill(0);this.hitHead=this.hitN=this.hitSum=0;}
 private fallback(now:number,why:string){
  this.fallbacks++;this.fallbackUntil=now+VSYNC_FALLBACK_MS;this.hz=0;this.P=0;this.n=0;this.head=0;this.pend=-1;this.clearChecks();this.lastFallback=why;tickNow=1000/60;
  this.log(`vs:fallback ${why}${this.fallbacks>=VSYNC_MAX_FALLBACKS?' off':''}`);
 }
 /** Target count of periods for a slot of `interval` ms. */
 target(interval:number){return this.hz===30?Math.max(1,Math.floor(interval/this.P+.05)):ticksFor(interval,this.P);}
 /** frameCapSlot's contract: the value to store for this rendered frame, or -1 to skip. */
 slot(now:number,last:number,interval=PHONE_FRAME_MS,tolerance=FRAME_SLOT_TOLERANCE_MS,late=FRAME_LATE_MS):number{
  if(!this.pacing(now)){tickNow=1000/60;return frameCapSlot(now,last,interval,tolerance,late);}
  tickNow=this.P;
  if(!(last>0)||!Number.isFinite(last))return now;
  const tgt=this.target(interval);
  if(Math.floor((now-last)/this.P+.45)<tgt)return -1;
  if(now!==this.lastRec){this.lastRec=now;this.check(now,last,interval,tgt);}
  return now;
 }
 /** The fail-safe: judge the presented interval against the requested slot. */
 private check(now:number,last:number,interval:number,tgt:number){
  const dt=now-last,T=tgt*this.P,want=Math.min(interval,T);
  if(dt>250)return;// a stall (hidden, blocked main thread): not the pacer's doing
  const early=dt<want*.8,late=!early&&this.prevCb>last&&this.prevCb-last>=want-4,e=early||late?1:0;
  const on=Math.abs(dt-T)<=.45*this.P?1:0;this.hitSum+=on-this.hit[this.hitHead];this.hit[this.hitHead]=on;this.hitHead=(this.hitHead+1)%120;if(this.hitN<120)this.hitN++;
  this.errSum+=e-this.err[this.errHead];this.err[this.errHead]=e;this.errHead=(this.errHead+1)%60;if(this.errN<60)this.errN++;
  this.errRun=e?this.errRun+1:0;
  if(this.errRun>=15||(this.errN>=60&&this.errSum>12))this.fallback(now,`${early?'early':'late'} ${Math.round(this.errSum/this.errN*100)}%`);
 }
 /** Share of the last 120 presented frames on their target count (0..1; NaN before any). */
 onTarget(){return this.hitN?this.hitSum/this.hitN:NaN;}
 status(){
  const t=typeof performance!=='undefined'?performance.now():0;
  if(this.fallbacks>=VSYNC_MAX_FALLBACKS)return `vsync off (${this.lastFallback}) · time grid`;
  if(t<this.fallbackUntil)return `vsync fallback ${this.lastFallback} · time grid`;
  if(!this.hz)return `vsync measuring (${this.n}) · time grid`;
  const s=this.onTarget();return `vsync ${this.hz} Hz · on target ${Number.isNaN(s)?'-':Math.round(s*100)+'%'} (${this.hitN})`;
 }
}
