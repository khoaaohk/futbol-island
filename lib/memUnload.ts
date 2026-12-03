/**
 * mem_unload (Dec 3 2026, .claude/worktrees/_recovery-nov20/MEM-UNLOAD-DEC2.md): a real iPhone XS (4 GB, iOS 18) lost the page on a SECOND
 * game load in the same tab 3 of 3 times (reload, /privacy -> back, 90 s on about:blank), never on ~20 first loads. Measured in WebKit
 * (iPhone profile): the old game page's JS heap (~500-900 MB, "WebKit malloc") stays in the SAME web process for 90 s+ and through the
 * next island load; the GPU memory goes with the document. The main fix is next.config.mjs: /play gets COOP same-origin, so entering
 * or leaving it from any other page gets a fresh web process. This module is the in-page part: when the game page goes, the island's
 * own teardown runs (its disposers, the scene sweep, renderer.dispose: loops stop, references drop) WITHOUT losing the WebGL context
 * (measured: WEBGL_lose_context at pagehide made WebKit keep ~350 MB of GPU memory after the page went; `&mu_lose=1` to try it), the
 * title warm is released, and a page restored from the back / forward cache after that reloads its route (never a dead canvas).
 * OPT-IN since Dec 3 (`&mem_unload=1`; `&mem=0` wins): measured, the teardown made a same-tab reload stack the old heap 2 of 3 times
 * (0 of 3 without it); COOP alone fixed every navigation kind.
 *
 * Order (owner rule: saves first): the teardown runs AFTER every pagehide listener of the page (the save sync, Town's departure /
 * play-mark writes, lib/playSession.ts load marks, analytics): pagehide only arms it; it runs on the hidden visibilitychange that the
 * browser fires right after pagehide when a document is unloaded or parked (seen in WebKit: +1 ms), or on `freeze` after pagehide
 * (Chrome's cache entry), or at once when the page was already hidden at pagehide. A plain tab switch (visibilitychange hidden with no
 * pagehide) or a `freeze` of a background tab tears nothing down. Idempotent. A pagehide is NOT a crash: nothing here writes a crash /
 * load mark; the island's context-lost listeners are removed by its disposers.
 *
 * Second load: the tab's sessionStorage keeps when the last game page went (UNLOAD_AT_KEY); secondLoadWaitMs() can hold the next load's
 * game chunk back (default 0: waiting did not shrink the old heap; `&mu_wait=<ms>` to measure).
 */
import {memOn} from './memSwitches';

export const UNLOAD_AT_KEY='fi2-unload-at';
/** A second load this soon after the previous game page went waits (ms; see secondLoadWaitMs). */
export const SECOND_LOAD_WINDOW_MS=20_000,SECOND_LOAD_WAIT_MS=0;/* measured: the old page's heap did not shrink in 90 s of waiting (no GC without allocation): no default wait; `&mu_wait=<ms>` to try one */
export type UnloadStep='armed'|'teardown'|'contexts'|'extra'|'done'|'restore';
type Ctx={getExtension(n:string):unknown;isContextLost?():boolean};

let teardown:(()=>void)|null=null,armed=false,done=false,bound=false,loseOnUnload=false;
const extras=new Set<()=>void>();
const contexts:Array<{deref():Ctx|undefined}>=[];
let trace:UnloadStep[]=[];
/** Tests: the steps taken so far, in order. */
export const unloadTrace=():readonly UnloadStep[]=>trace;
export const unloadDone=():boolean=>done;

export function memUnloadOn(q?:string):boolean{return memOn('unload',q);}

function sstore():Storage|null{try{return typeof sessionStorage!=='undefined'?sessionStorage:null;}catch{return null;}}

/** Every WebGL context made from now on is remembered (weakly) so the unload can lose it. Installed once, on the first bind. */
function trackContexts(){
 try{const P=(globalThis as {HTMLCanvasElement?:{prototype:{getContext:(...a:unknown[])=>unknown}}}).HTMLCanvasElement?.prototype;if(!P||(P.getContext as {fiTracked?:boolean}).fiTracked)return;
  const WR=(globalThis as {WeakRef?:new (o:object)=>{deref():Ctx|undefined}}).WeakRef;if(!WR)return;
  const g=P.getContext;const w=function(this:unknown,...a:unknown[]){const r=g.apply(this,a);try{if(r&&typeof a[0]==='string'&&a[0].startsWith('webgl')&&!done){if(contexts.length>64)prune();contexts.push(new WR(r as object));}}catch{/* never in the way */}return r;};
  (w as {fiTracked?:boolean}).fiTracked=true;P.getContext=w;
 }catch{/* none */}
}
function prune(){for(let i=contexts.length-1;i>=0;i--){const c=contexts[i].deref();if(!c||c.isContextLost?.())contexts.splice(i,1);}}

/** Loses every remembered WebGL context (the GPU memory goes now, not at the next collection). */
export function loseAllContexts(list:Array<{deref():Ctx|undefined}>=contexts):number{
 let n=0;for(const r of list){try{const c=r.deref();if(!c||c.isContextLost?.())continue;const e=c.getExtension('WEBGL_lose_context') as {loseContext():void}|null;if(e){e.loseContext();n++;}}catch{/* already gone */}}
 list.length=0;return n;
}

/** Runs the unload now (idempotent). Exported for tests and for the tab-hidden-at-pagehide case. */
export function unloadNow(now=Date.now(),s:Storage|null=sstore()){
 if(done)return;done=true;armed=false;
 try{s?.setItem(UNLOAD_AT_KEY,String(now));}catch{/* private mode */}
 const t=teardown;teardown=null;
 trace.push('teardown');try{t?.();}catch{/* a half-built scene: keep going */}
 trace.push('contexts');if(loseOnUnload)loseAllContexts();/* measured: WEBGL_lose_context at pagehide made WebKit KEEP ~350 MB of GPU memory after the page went (a lost context is freed at its collection; an intact one with the document): off unless `&mu_lose=1` */
 trace.push('extra');for(const f of [...extras]){try{f();}catch{/* none */}}extras.clear();
 trace.push('done');
}

/** Tests: the event handlers, without a window. */
export const unloadHandlers={
 pagehide(hidden:boolean){if(done)return;armed=true;trace.push('armed');if(hidden)unloadNow();},
 visibility(hidden:boolean){if(armed&&hidden)unloadNow();},
 freeze(){if(armed)unloadNow();},
 pageshow(persisted:boolean,reload:()=>void){if(persisted&&done){trace.push('restore');reload();return true;}if(persisted)armed=false;return false;},
};

function bind(){
 if(bound||typeof window==='undefined'||typeof document==='undefined')return;bound=true;
 try{
  window.addEventListener('pagehide',()=>unloadHandlers.pagehide(document.visibilityState==='hidden'));
  document.addEventListener('visibilitychange',()=>unloadHandlers.visibility(document.visibilityState==='hidden'));
  document.addEventListener('freeze',()=>unloadHandlers.freeze());
  window.addEventListener('pageshow',e=>{unloadHandlers.pageshow(!!(e as PageTransitionEvent).persisted,()=>{try{window.location.reload();}catch{/* none */}});});
 }catch{/* none */}
}

/** Town: the island's teardown (its React cleanup). Returns a once-only wrapper for that cleanup; with mem_unload on, the page's
 *  pagehide (see the header) runs it too. A re-mount registers its own. */
export function registerIslandTeardown(f:()=>void,onUnloadOnly?:()=>void):()=>void{
 let ran=false;const once=()=>{if(ran)return;ran=true;if(teardown===unload)teardown=null;f();};
 /* the page is going: the teardown WITHOUT losing the WebGL context (see loseOnUnload); a later React cleanup does nothing */
 const unload=()=>{if(ran)return;ran=true;teardown=null;(onUnloadOnly??f)();};
 if(!memUnloadOn())return once;
 try{if(typeof location!=='undefined')loseOnUnload=new URLSearchParams(location.search).get('mu_lose')==='1';}catch{loseOnUnload=false;}
 if(loseOnUnload)trackContexts();bind();teardown=unload;return once;
}
/** Other holders (the title warm, module caches): released on the unload too. Returns an unregister. */
export function onUnload(f:()=>void):()=>void{extras.add(f);if(memUnloadOn())bind();return ()=>{extras.delete(f);};}

/** How long a load starting now should wait before its heavy build (ms): SECOND_LOAD_WAIT_MS when the previous game page in this tab
 *  went less than SECOND_LOAD_WINDOW_MS ago, else 0. Clears the mark (one wait per hand-over). */
export function secondLoadWaitMs(now=Date.now(),s:Storage|null=sstore(),q?:string):number{
 if(!memUnloadOn(q))return 0;
 try{const v=Number(s?.getItem(UNLOAD_AT_KEY)??0);s?.removeItem(UNLOAD_AT_KEY);if(!(v>0))return 0;const ago=now-v;if(!(ago>=0&&ago<SECOND_LOAD_WINDOW_MS))return 0;
  const o=new URLSearchParams(q??(typeof location!=='undefined'?location.search:'')).get('mu_wait');/* measurement override, ms (0 = none) */
  return o!==null&&/^\d{1,5}$/.test(o)?Number(o):SECOND_LOAD_WAIT_MS;}catch{return 0;}
}
/** The game chunk's loader (components/root/gameLoader.ts): resolves after secondLoadWaitMs (at once on a first load). */
export function secondLoadGate():Promise<void>|null{const ms=secondLoadWaitMs();return ms>0?new Promise(r=>setTimeout(r,ms)):null;}

/** Tests only. */
export function resetMemUnloadForTests(lose=false){teardown=null;armed=false;done=false;loseOnUnload=lose;extras.clear();contexts.length=0;trace=[];}
export const _contextsForTests=contexts;
