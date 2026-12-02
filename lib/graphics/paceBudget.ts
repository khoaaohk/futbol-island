/**
 * fl_pace (Dec 1 2026, PACE-HANDOFF.md): pace the load's GPU uploads by WORK DONE per animation frame instead of by fixed sleeps.
 *
 * Before (still the default; `&fl_pace=1` turns this on): the warm island's GPU upload (lib/town/islandWarm.ts) ran ONE slice of at
 * most UPLOAD_BUDGET_BYTES per preload gate, and an eager gate in Safari / WebKit (no requestIdleCallback) is a 60 ms timer
 * (components/root/islandPreload.ts GAP_MS, mem_gap): 20 slices x ~64 ms = ~1.3 s of which ~0.02 s was work (WHERE-TIME-GOES-DEC1).
 * With fl_pace each animation frame uploads slices until the frame's budget (ms of main-thread time OR bytes) is spent, then waits
 * for the next frame; there is no sleep when the frame was under budget. Memory safety valve: after each frame's uploads a WebGL2
 * fence is inserted; the next frame uploads nothing until the GPU has passed that fence (the GPU process never has more than one
 * frame's budget queued; at most FENCE_MAX_MS, so a driver that never signals cannot hold the load).
 *
 * Budgets (why these numbers): Town's own gate (lib/graphics/uploadBudget.ts, mem_upload) already sends one 12 MB slice per animation
 * frame on phones, back to back, behind the loading fill, and the iPhone XS / plain 13 pass with it (live, 3 of 3). The phone budget
 * here is BELOW that (8 MB a frame, and never more than the GPU has drained, by the fence), so the warm stage is never burstier than
 * the stage that already passes. 6 ms of main-thread time leaves >= 10 ms of a 60 Hz frame for the water fill's animation.
 * Desktop / laptop (fl_fast's device rule) has the memory: 32 MB / 12 ms.
 *
 * Pure module (no three, no DOM): the frame loop gets its clock, frame scheduler and fence from the caller (tests use fakes).
 */
export type PaceBudget={ms:number;bytes:number};
const MB=1048576;
export const PACE_PHONE:PaceBudget={ms:6,bytes:8*MB},PACE_DESKTOP:PaceBudget={ms:12,bytes:32*MB};
/** The slice size the gate is planned with under fl_pace (half the frame's bytes: a frame packs >= 2 slices when the GPU keeps up). */
export const paceSliceBytes=(b:PaceBudget)=>Math.max(1*MB,Math.floor(b.bytes/2));
/** A fence that never signals is given up after this long (ms): uploads go on, one budget a frame. */
export const FENCE_MAX_MS=1000;
export type PaceJob={pending():boolean;/** bytes the next step() will upload (0 when unknown) */nextBytes():number;step():void};
export type PaceFence={/** a fence was inserted and the GPU has not passed it yet */busy():boolean;insert():void;dispose():void};
export type PaceFrameResult={steps:number;bytes:number;ms:number;held:boolean};
/**
 * One frame of paced work: nothing while the previous frame's fence is still busy (back-pressure, at most FENCE_MAX_MS); else steps
 * until the next one would pass the byte budget or the ms budget is spent. The first step of a frame always runs (an item larger than
 * the budget gets a frame of its own). A fence is inserted after any frame that uploaded.
 */
export function paceFrame(job:PaceJob,budget:PaceBudget,now:()=>number,fence:PaceFence|null,heldSince:{t:number|null}):PaceFrameResult{
 const t0=now();
 if(fence&&fence.busy()){if(heldSince.t===null)heldSince.t=t0;if(t0-heldSince.t<FENCE_MAX_MS)return {steps:0,bytes:0,ms:0,held:true};}
 heldSince.t=null;
 let steps=0,bytes=0;
 while(job.pending()){
  const nb=Math.max(0,job.nextBytes()||0);
  if(steps>0&&(bytes+nb>budget.bytes||now()-t0>=budget.ms))break;
  job.step();steps++;bytes+=nb;
 }
 if(steps>0&&fence)fence.insert();
 return {steps,bytes,ms:now()-t0,held:false};
}
/** Runs paceFrame once per frame (`frame` = requestAnimationFrame in the page) until the job is done or `cancelled()`; resolves then.
 *  `onFrame` runs after each frame's work (fl_prog's queue step, beacons). */
export function runPaced(job:PaceJob,budget:PaceBudget,deps:{now:()=>number;frame:(fn:()=>void)=>void;fence:PaceFence|null;cancelled:()=>boolean;onFrame?:(r:PaceFrameResult)=>void}):Promise<{frames:number;held:number;steps:number}>{
 return new Promise(resolve=>{
  const out={frames:0,held:0,steps:0},since={t:null as number|null};
  const finish=()=>{try{deps.fence?.dispose();}catch{/* lost context */}resolve(out);};
  const tick=()=>{
   if(deps.cancelled()||!job.pending()){finish();return;}
   let r:PaceFrameResult;try{r=paceFrame(job,budget,deps.now,deps.fence,since);}catch{finish();return;}
   out.frames++;if(r.held)out.held++;out.steps+=r.steps;
   try{deps.onFrame?.(r);}catch{/* a diagnostic */}
   if(deps.cancelled()||!job.pending()){finish();return;}
   deps.frame(tick);};
  deps.frame(tick);
 });
}
/** WebGL2 fence (SYNC_GPU_COMMANDS_COMPLETE), polled without blocking; null on WebGL1 / no fence support (then: flush only). */
export function webglFence(gl:unknown):PaceFence|null{
 const g=gl as {fenceSync?:(c:number,f:number)=>unknown;getSyncParameter?:(s:unknown,p:number)=>number;deleteSync?:(s:unknown)=>void;flush?:()=>void;SYNC_GPU_COMMANDS_COMPLETE:number;SYNC_STATUS:number;SIGNALED:number};
 if(!g||typeof g.fenceSync!=='function'||typeof g.getSyncParameter!=='function')return null;
 let sync:unknown=null;
 const drop=()=>{if(sync){try{g.deleteSync?.(sync);}catch{}sync=null;}};
 return {
  busy(){if(!sync)return false;let done=true;try{done=g.getSyncParameter!(sync,g.SYNC_STATUS)===g.SIGNALED;}catch{done=true;}if(done)drop();return !done;},
  insert(){drop();try{sync=g.fenceSync!(g.SYNC_GPU_COMMANDS_COMPLETE,0);g.flush?.();}catch{sync=null;}},
  dispose:drop};
}
/** Link gate under fl_pace: programs whose link may be in flight at once (KHR_parallel_shader_compile) and the ms budget a frame for
 *  issuing them (three's synchronous half of a compile). Without the extension: one at a time, but no idle gap after each. */
export const PACE_LINKS_PHONE={ms:6,inflight:3},PACE_LINKS_DESKTOP={ms:12,inflight:8};
/** fl_pace, Town after loadingComplete on the tan hand-off: the HUD (wallet, pocket) mounts when the loading sheet's exit animation
 *  (0.48 s, IslandLoading.module.css .exiting) has played, instead of a 600 ms timer. */
export const PACE_HUD_MS=480;
