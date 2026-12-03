/**
 * mem_unload (Dec 3 2026, .claude/worktrees/_recovery-nov20/MEM-UNLOAD-DEC2.md): a real iPhone XS (4 GB, iOS 18) lost the page on a SECOND
 * game load in the same tab 3 of 3 times (reload, /privacy -> back, 90 s on about:blank), never on ~20 first loads. When the game page
 * goes (pagehide), it now gives back what it holds at once instead of waiting for the old page to be collected: the island's own
 * teardown (the same one a React unmount runs: stop the loop, every disposer, scene geometries / textures / render targets,
 * renderer.dispose + forceContextLoss), then WEBGL_lose_context on every other WebGL context the page made (room / preview / viewer
 * canvases), then the title warm. A page restored from the back / forward cache (pageshow persisted) after that reloads its route (a
 * clean re-entry; never a dead canvas). `&mem_unload=0` (or `&mem=0`) = today's behaviour (nothing torn down on pagehide).
 *
 * Order (owner rule: saves first): the teardown runs AFTER every pagehide listener of the page (the save sync, Town's departure /
 * play-mark writes, lib/playSession.ts load marks, analytics): pagehide only arms it; it runs on the hidden visibilitychange that the
 * browser fires right after pagehide when a document is unloaded or parked, or on `freeze` after pagehide (Chrome's cache entry), or
 * at once when the page was already hidden at pagehide (no visibilitychange follows). A plain tab switch (visibilitychange hidden with
 * no pagehide) or a `freeze` of a background tab tears nothing down. Idempotent. A pagehide is NOT a crash: nothing here writes a
 * crash / load mark; the island's context-lost listeners are removed by its disposers before its context is lost, the other
 * contexts' listeners only pause their own drawing.
 *
 * Second load: the tab's sessionStorage keeps when the last game page went (UNLOAD_AT_KEY); secondLoadWaitMs() tells the next load
 * in this tab how long to let the browser return the old page's memory before the heavy island build starts.
 */
import {memOn} from './memSwitches';

export const UNLOAD_AT_KEY='fi2-unload-at';
/** A second load this soon after the previous game page went waits (ms; see secondLoadWaitMs). */
export const SECOND_LOAD_WINDOW_MS=20_000,SECOND_LOAD_WAIT_MS=1_500;
export type UnloadStep='armed'|'teardown'|'contexts'|'extra'|'done'|'restore';
type Ctx={getExtension(n:string):unknown;isContextLost?():boolean};

let teardown:(()=>void)|null=null,armed=false,done=false,bound=false;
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
 trace.push('contexts');loseAllContexts();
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
export function registerIslandTeardown(f:()=>void):()=>void{
 let ran=false;const once=()=>{if(ran)return;ran=true;if(teardown===once)teardown=null;f();};
 if(!memUnloadOn())return once;
 trackContexts();bind();teardown=once;if(done)done=false;/* an in-page re-mount after nothing went: normal */return once;
}
/** Other holders (the title warm, module caches): released on the unload too. Returns an unregister. */
export function onUnload(f:()=>void):()=>void{extras.add(f);if(memUnloadOn()){trackContexts();bind();}return ()=>{extras.delete(f);};}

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
export function resetMemUnloadForTests(){teardown=null;armed=false;done=false;extras.clear();contexts.length=0;trace=[];}
export const _contextsForTests=contexts;
