import {beacon} from '../loadBeacon';
/**
 * Phone experiment switches (Nov 30 2026; iPhone 13 WebContent killed at its ~1.6 GB per-process high-water mark ~0.3 s after
 * `game:interactive`). All default off; ported from pb-f1 01b1c942 without its frame-1 diagnostics.
 *  - `?settle=<s>` (0-60): after the uploads / `pb:ready` and before Town's first frame, the loop STOPS for <s> seconds behind the
 *    loading fill (no rAF, no allocations) so JavaScriptCore's idle / full-collection timers can fire on the load's garbage.
 *    Beacons `settle:start` / `settle:end`.
 *  - `?gcnudge=1`: 0.5 s into the settle, 8 untouched 32 MB ArrayBuffers are created and dropped one per macrotask (JSC counts an
 *    ArrayBuffer's size as extra heap memory, which triggers a full collection; untouched pages are zero-fill so resident memory barely
 *    moves). Beacon `gcnudge:done`.
 *  - `?lean=1`: at the same point every reference the page can drop before the first frame is dropped (Town: settleLean).
 *  - `?late=1`: everything not needed for the first 10 s of play waits until after `alive+10` (Town: calm queue quiet window, prefetches).
 */
export type SettleFlags={sec:number;nudge:boolean;lean:boolean;late:boolean};
export function parseSettle(q:string):SettleFlags{
 try{const u=new URLSearchParams(q),v=Number(u.get('settle'));return {sec:Number.isFinite(v)&&v>0?Math.min(60,v):0,nudge:u.get('gcnudge')==='1',lean:u.get('lean')==='1',late:u.get('late')==='1'};}
 catch{return {sec:0,nudge:false,lean:false,late:false};}
}
let cached:SettleFlags|null=null;
export function settleFlags():SettleFlags{
 if(cached)return cached;let q='';try{q=typeof window!=='undefined'?window.location.search:'';}catch{}
 return cached=parseSettle(q);
}
/** `?late=1`: the extra time after `game:interactive` before deferred work may start (alive+10 plus a margin). */
export const LATE_MS=12_000;
let settleState:0|1|2=0;
/** Town calls this where frame 0 would start; true = settling (the caller returns WITHOUT requesting a frame). `resume` restarts the
 *  loop once. `onStart` runs once when the settle starts (or at once with no settle), e.g. the lean drop. */
export function frameSettle(resume:()=>void,onStart?:()=>void,q?:string):boolean{
 if(settleState===2)return false;if(settleState===1)return true;
 const {sec,nudge}=q===undefined?settleFlags():parseSettle(q);
 if(!sec){settleState=2;try{onStart?.();}catch{}return false;}
 settleState=1;beacon(`settle:start ${sec}s${nudge?' nudge':''}`);try{onStart?.();}catch{}
 if(nudge&&typeof setTimeout!=='undefined'){let i=0;const step=()=>{if(settleState!==1||i>=8){if(i>=8)beacon('gcnudge:done');return;}
   try{let b:ArrayBuffer|null=new ArrayBuffer(32*1048576);void b.byteLength;b=null;}catch{}i++;setTimeout(()=>setTimeout(step,50),0);};setTimeout(step,500);}
 if(typeof setTimeout!=='undefined')setTimeout(()=>{settleState=2;beacon('settle:end');try{resume();}catch{}},sec*1000);else settleState=2;
 return settleState===1;
}
/** Test hook. */
export function settleResetForTest(){settleState=0;cached=null;}
let interactiveAt=-1;
/** Town: `game:interactive` happened now (the `late` clock starts). */
export function markInteractive(now=Date.now()){if(interactiveAt<0)interactiveAt=now;}
/** When `game:interactive` happened (Date.now() ms), -1 before it. */
export const interactiveSince=()=>interactiveAt;
/** `?late=1`: run `fn` once LATE_MS have passed since `game:interactive` (at once when late is off or that time has passed; before
 *  interactive the wait is measured from interactive, polled once a second). Returns a cancel. */
export function lateRun(fn:()=>void,late=settleFlags().late):()=>void{
 if(!late||typeof setTimeout==='undefined'){fn();return()=>{};}
 let t:ReturnType<typeof setTimeout>|null=null,off=false;
 const check=()=>{if(off)return;const left=interactiveAt<0?1000:interactiveAt+LATE_MS-Date.now();if(interactiveAt>=0&&left<=0){fn();return;}t=setTimeout(check,Math.min(1000,Math.max(50,left)));};
 check();return()=>{off=true;if(t)clearTimeout(t);};
}
