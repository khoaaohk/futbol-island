'use client';
import {prebuiltWanted,prebuiltFailedThisBuild,pbAllActive,lineMbps,lineTurn,prebuiltSlowWhy} from '@/lib/prebuiltPath';import {load2On} from '@/lib/graphics/load2';
import {loadGameModule,onGameModuleLoaded,onIslandKnown,type GameModule} from './gameLoader';
import {onUnload} from '@/lib/memUnload';import {dlMark,dlOn,packFirst} from '@/lib/town/dlArea';
import {bootMark,warmError} from '@/lib/boot/perfMarks';import {armLastSpot} from '@/lib/town/lastSpotArm';import {preloadGameChunks} from './chunkWave';import {notePlayTap,notePackPrefetch,connSaysDevice,memoryWhyNow,cpuFactor,notePacksWarm} from '@/lib/town/prebuiltSignals';
import {clearLoading,crashMarked,markLoadStart,parkLoading,markIdleLoad,markTitleWarmStart,markTitleWarmDone,clearTitleWarm,judgeTitleWarm} from '@/lib/playSession';import {flOn,flFast,FAST_SLICE_MS,paceSlice,flNoteTitle,idlePaceMs,PACE_MS,paceWasCut,eagerPaceMs} from '@/lib/fastload';import {lagOn} from '@/lib/lagSwitches';import {loadSwitchOff} from '@/lib/loadSwitches';import {memOn,memPhone} from '@/lib/memSwitches';

/**
 * Loading the island while the player is still on the title screen (preload pass, Oct 9 2026; user: "the tan screen takes a while,
 * can that be more seamless. can we load while they are on the main page?"). Two stages, both driven from here:
 *
 *  a. prefetchIslandWhenSettled(): after the page has loaded and the title's entrance has played (SETTLE_MS), in an idle callback
 *     (requestIdleCallback with a timeout; a timer where it is missing, never rAF), the game's code and the island's first-frame
 *     picture (the vending ball atlas) go into the HTTP cache at idle priority: webpack's prefetch links (gamePrefetch.ts), or
 *     low-priority fetches where rel=prefetch is unsupported (Safari). Nothing is evaluated. Skipped on Save-Data and 2G.
 *
 *  b. warmIsland(intent): a clear intent to play builds the island off screen (lib/town/islandWarm.ts via the game module):
 *     - 'create' (Start · Get my save code): idle slices while the player makes and checks their code. Skipped on Save-Data / 2G
 *       (they warm at Play instead).
 *     - 'play' (any water-pill Play): the same, now eager (a task per slice, so the water keeps rising between them); the water fill
 *       waits for it (waterLaunch.ts), so Town takes a built island the moment the tan sheet covers the screen.
 *     - 'returning' (Nov 15 2026: the Welcome back card is up, TitleActions, after an idle callback): the prefetch at once, then the
 *       same idle build as 'create' (both of the card's choices, own island and Join friends, end in the water-pill Play). Skipped
 *       on Save-Data / 2G.
 *     - 'restore' (I have a save code / Use a different code): its Play applies the save and RELOADS the page, so only stage a helps.
 *     No work while the tab is hidden; no requestAnimationFrame anywhere (0 rAF at rest holds). A warm island nobody takes is
 *     disposed (WebGL context released) when the page goes for good (pagehide, not into the back-forward cache) or the player leaves
 *     the title for a room (fastload-2 fix, Dec 1 verify B1: no timed release any more: a release then a Play rebuilt a SECOND island
 *     while the first one's memory was still held, 2.8-3.0 GB on WebKit; a kept island costs nothing to Play).
 *  An in-game tab never mounts the title screen, so it never prefetches or warms anything here.
 */
type Connection={saveData?:boolean;effectiveType?:string};
const connection=():Connection|undefined=>typeof navigator==='undefined'?undefined:(navigator as Navigator&{connection?:Connection}).connection;
/** Speculative downloads are off on Save-Data and on 2G / slow-2G connections. */
export function prefetchAllowed(c:Connection|undefined=connection()):boolean{
 if(!c)return true;
 if(c.saveData)return false;
 return !/(^|-)2g$/.test(c.effectiveType??'');
}

/** requestIdleCallback with a timeout, or a short timer where it is missing (Safari). Never requestAnimationFrame. Returns a cancel. */
export function whenIdle(run:()=>void,timeout=3000):()=>void{
 const w=window as Window&{requestIdleCallback?:(cb:()=>void,o?:{timeout:number})=>number;cancelIdleCallback?:(id:number)=>void};
 if(w.requestIdleCallback){const id=w.requestIdleCallback(()=>run(),{timeout});return()=>w.cancelIdleCallback?.(id);}
 const id=setTimeout(run,Math.min(timeout,250));return()=>clearTimeout(id);
}
/** Runs `run` now if the tab is visible, else on its next visibilitychange to visible (no work in a hidden tab). */
function whenVisible(run:()=>void):()=>void{
 if(!document.hidden){run();return()=>{};}
 const on=()=>{if(document.hidden)return;document.removeEventListener('visibilitychange',on);run();};
 document.addEventListener('visibilitychange',on);return()=>document.removeEventListener('visibilitychange',on);
}

// ── a. Idle prefetch ────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** The title's entrance (TitleScene starts its calm countdown CALM_MS + 1500 ms after mount): prefetching waits until it has played. */
export const SETTLE_MS=1500;
/** fl_fast: the title pre-start begins this soon after load (its entrance animation is compositor-driven; slices still wait while it moves). */
export const FAST_SETTLE_MS=300;
/** fl_pace: the longest wait for an idle moment on the title (Safari has no requestIdleCallback: this timer stands in for it). */
export const PACE_IDLE_MS=50;
let prefetchState:'none'|'scheduled'|'done'='none';

/** Stage a. Schedules the prefetch for when the title screen has settled; returns a cancel (TitleActions unmounting). */
export function prefetchIslandWhenSettled():()=>void{
 armLastSpot();/* lastspot (lib/town/lastSpot.ts): this page came through the title: the first manifest decides resume vs the square */
 // fastload-2 fix: back on the title after a room (its warm was released on the way out): the title warm builds again once settled
 if(prefetchState==='done'){if(!titlePacksOk||warm)return()=>{};let c2=()=>{};const t=setTimeout(()=>{c2=whenVisible(titlePacksReady);},flFast()?FAST_SETTLE_MS:SETTLE_MS);return()=>{clearTimeout(t);c2();leaveTitleWarm();};}
 if(prefetchState!=='none')return()=>{};
 if(!prefetchAllowed()){bootMark('prefetch:skipped');return()=>{};}
 prefetchState='scheduled';
 let cancel=()=>{};
 const fast=flFast(),afterLoad=()=>{
  // fl_pace (lib/graphics/paceBudget.ts): the first idle moment after the title's first paint and its entrance animation's first frame
  // (two animation frames), instead of SETTLE_MS (the entrance's length, from before the title warm was cut into PACE_MS slices)
  if(flOn('pace')&&typeof requestAnimationFrame==='function'){let id=requestAnimationFrame(()=>{id=requestAnimationFrame(()=>{cancel=whenVisible(()=>{cancel=whenIdle(prefetchIslandNow,PACE_IDLE_MS);});});});cancel=()=>cancelAnimationFrame(id);return;}
  const t=setTimeout(()=>{cancel=whenVisible(()=>{cancel=whenIdle(prefetchIslandNow,fast?200:4000);});},fast?FAST_SETTLE_MS:SETTLE_MS);cancel=()=>clearTimeout(t);};
 // load2 a (lib/graphics/load2.ts): the title chain starts at the title's own first frames, not at the window load event (every image /
 // font of the page: late on a phone); fl_pace's two animation frames + idle wait below still keep it out of the title's first paint
 if(document.readyState==='complete'||load2On('a')){if(document.readyState!=='complete')bootMark('l2:title-start');afterLoad();}
 else{const on=()=>afterLoad();window.addEventListener('load',on,{once:true});cancel=()=>window.removeEventListener('load',on);}
 return()=>{cancel();leaveTitleWarm();cancelPackPrefetch();if(prefetchState==='scheduled')prefetchState='none';};
}
const supportsPrefetch=()=>{try{return document.createElement('link').relList.supports('prefetch');}catch{return false;}};
/** Download-only, idle priority (Safari has no rel=prefetch). The body is read so the whole file lands in the HTTP cache. */
function lowFetch(url:string){
 const init:RequestInit&{priority?:string}={credentials:'same-origin',priority:'low'};
 void fetch(url,init).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
}
/** Prefetch now (the settle timer, or a restore intent). Respects Save-Data / 2G. */
export function prefetchIslandNow(){
 if(prefetchState==='done'||!prefetchAllowed())return;
 prefetchState='done';bootMark('prefetch:start');
 // chunkwave (ON since Dec 5 2026, `&lag_chunkwave=0` = off; chunkWave.ts): every game chunk is preloaded now, not in 10 serial waves. Then the Game chunk set's
 // own prefetch is skipped: Safari's low fetches below (and Chrome's prefetch links) were a SECOND download of the same files (headless
 // WebKit: 60 of 62 files fetched twice; the script tags of the stages ask while those fetches are still in flight).
 const cw=preloadGameChunks()>0;
 prefetchPrebuiltPacks();
 armTitleWarm();
 const native=supportsPrefetch();
 void (cw?import('./gameFirstFrame'):import('./gamePrefetch')).then(({FIRST_FRAME_IMAGES})=>{
  for(const src of FIRST_FRAME_IMAGES){const img=new Image() as HTMLImageElement&{fetchPriority?:string};img.decoding='async';img.fetchPriority='low';img.src=src;}
  if(native||cw)return;
  for(const link of document.querySelectorAll<HTMLLinkElement>('link[rel="prefetch"][as="script"]'))if(link.href.includes('/_next/static/'))lowFetch(link.href);
 },()=>{});
}

// ── b. Warm on intent ───────────────────────────────────────────────────────────────────────────────────────────────────────────
export type WarmIntent='create'|'restore'|'play'|'returning'|'title';
/** mem_gap: the longest an eager (Play) slice waits for idle time. */
export const GAP_MS=60;
type Warm={mode:'idle'|'eager';done:Promise<void>;cancelled:boolean;wake:(()=>void)|null;title?:boolean;hold?:Promise<void>|null;parked?:boolean;marked?:boolean};
/** fastload-2: Play's press feedback (the pill's loading state, rendered in the tap's own task) is painted before the next warm slice
 *  blocks the thread: the slices wait PAINT_MS, past the next frame at 60 Hz (a timer, never rAF: the warm uses no rAF). */
export const PAINT_MS=24;
const afterPaint=():Promise<void>=>new Promise(r=>{setTimeout(r,PAINT_MS);});
let warm:Warm|null=null,game:GameModule|null=null,pagehideBound=false;

/** ?prebuilt=1: the baked island's packs into Cache Storage while the player is still on the title (Start / restore / Welcome
 *  back), so the stream at Play reads them locally. Not at 'play' itself: the stream starts then and would fetch them twice.
 *  Needs Cache Storage (a secure context: not on a plain-http LAN address). */
//  prebuilt-2 (Nov 30): also as soon as the title is idle (prefetchIslandNow), `&pf=0` turns it off; never on Save-Data / 2G; without
//  Cache Storage the packs go to the HTTP cache (immutable headers) instead; a stream started at Play joins the pack in flight
//  (islandPacks.ts), so nothing downloads twice. Cancelled when the player leaves (pagehide, or the title unmounts with no Play).
let packPrefetch=false,packAbort:AbortController|null=null;
function prefetchPrebuiltPacks(){
 if(packPrefetch||!prefetchAllowed())return;try{const q=new URLSearchParams(location.search);if(!prebuiltWanted()||q.get('pf')==='0')return;}catch{return;}/* release-2: the resolver (lib/prebuiltPath.ts) */
 packPrefetch=true;
 const ac=new AbortController();packAbort=ac;
 const leave=()=>ac.abort();window.addEventListener('pagehide',leave,{once:true});
 // release-2 (FIRST-VISIT-BYTES-DEC1 finding A): no pack byte before the game JS has arrived (they shared the line: Slow 4G JS +6 s),
 // and none at all when the connection already says "device build" (Save-Data, 2g / 3g, a downlink too slow for the rest: the same
 // choosePackPath the loader uses, on the manifest + what is cached). A device choice made later by the loader aborts it mid-request.
 // SPEED-1 (lag_packfirst): when the code has ARRIVED and the way is chosen (gameLoader.ts onIslandKnown), not after its evaluation.
 (packFirst()?onIslandKnown:onGameModuleLoaded)(()=>{if(ac.signal.aborted){window.removeEventListener('pagehide',leave);return;}
  {const early=connSaysDevice()??(prebuiltWanted()?null:prebuiltSlowWhy()??'device');if(early){bootMark(('pb:prefetch-skip '+early).slice(0,60));window.removeEventListener('pagehide',leave);return;}}
  notePackPrefetch('requested');bootMark('pb:prefetch'+(typeof caches==='undefined'?' http':''));
  let texLater:(()=>void)|null=null;/* dl-area: the pictures after this prefetch (unsure choice) */
  // webpackExports: what is not named there or imported by name elsewhere (the tests' helpers) stays out of the first download (SPEED-1)
  void import(/* webpackExports: ["areaOn","resolveIslandBase","loadManifest","choosePackPath","cachedPackBytes","prefetchIsland"] */'@/lib/town/islandPacks').then(async P=>{if(P.areaOn())await Promise.all([import('@/lib/town/areaResidency'),import('@/lib/town/lastSpot')]);/* area-load: registers the phase-1 manifest view first; lastspot: its decision hook */const base=await P.resolveIslandBase('comic',{signal:ac.signal});
   try{const m=await P.loadManifest(base,{signal:ac.signal,keep:packFirst()});const c=P.choosePackPath({total:m.bytes,cached:await P.cachedPackBytes(m),conn:connNow(),memory:memoryWhyNow(),area:!!m.full,all:pbAllActive(),cpu:pbAllActive()?cpuFactor():null,line:lineMbps(),turn:lineTurn()});
    if(c.sure&&!c.packs){bootMark(('pb:prefetch-skip '+c.reason).slice(0,60));return;}
    // load2 a: a SURE packs choice (mostly cached, or a connection that affords them) starts the title warm now: its build's stream joins
    // this prefetch's requests (islandPacks.ts in-flight map), so the shader warm no longer waits for the whole download
    if(load2On('a')&&c.packs&&c.sure){bootMark('l2:title-early');titlePacksReady();}
    // tex-load (`pb_tex`, on by default on the pre-built path since Dec 2 2026; `&pb_tex=0` off): the baked pictures start with the
    // packs (lib/town/islandTextures.ts startIslandTextures decides: nothing is requested with pb_tex AND pb_snap off). Not tied to
    // this prefetch's abort.
    // dl-area (`&lag_dlarea=1`, DARK): the pictures (4.5 MB) only serve the packs path; on an UNSURE choice they wait for this prefetch
    // to finish (a device choice aborts it: then none is downloaded; measured Pixel 9 Mbps: 4.5 MB of atlases fetched, then the device build)
    if(!(/[?&]pb_tex=0(?:&|$)/.test(location.search)&&/[?&]pb_snap=0(?:&|$)/.test(location.search)))/* snap-next: snapshot mode takes its dresser pictures from the atlases */{const tex=()=>void import(/* webpackExports: ["startIslandTextures"] */'@/lib/town/islandTextures').then(X=>X.startIslandTextures({manifest:m}),()=>{});
     // SPEED-1: that module reads the coast, the rails and the terraces when it is evaluated: never before the game's code (gameLoader.ts hands the
     // surf's, the walls' and the stadium's numbers over first). The pictures come after the packs anyway; their list is asked for with the small files.
     if(packFirst())onGameModuleLoaded(tex);else if(!dlOn()||c.packs&&c.sure)tex();else{texLater=tex;bootMark('dl:tex-after-prefetch');}}}catch{/* the prefetch reports its own failure */}
   const r=await P.prefetchIsland(base,{signal:ac.signal});bootMark(`pb:prefetch-${r.ok?'done':ac.signal.aborted?'cancel':'fail'} ${(r.cached/1048576).toFixed(1)}MB`);
   if(r.ok&&!ac.signal.aborted){dlMark('prefetch');/* dl-area (off: nothing) */const t=texLater;texLater=null;t?.();notePacksWarm();titlePacksReady();}},()=>{})
   .finally(()=>{notePackPrefetch('done');window.removeEventListener('pagehide',leave);if(packAbort===ac)packAbort=null;})
   .catch(()=>{bootMark(ac.signal.aborted?'pb:prefetch-cancel':'pb:prefetch-fail no-manifest');});/* flipfix (verify S1): a missing current.json / manifest or an abort rejected here unhandled */});
}
function connNow():{effectiveType?:string;downlink?:number;saveData?:boolean;rtt?:number}|null{try{const c=(navigator as unknown as {connection?:{effectiveType?:string;downlink?:number;saveData?:boolean}}).connection;return c?{effectiveType:c.effectiveType,downlink:c.downlink,saveData:c.saveData,rtt:(c as {rtt?:number}).rtt}:null;}catch{return null;}}
/** The title went away without a Play / Start intent (the player left): stop the pack prefetch. */
export function cancelPackPrefetch(){if(!warm)packAbort?.abort();}
export function warmIsland(intent:WarmIntent){
 armLastSpot();
 if(intent==='play')notePlayTap();
 if(intent!=='play')prefetchPrebuiltPacks();
 if(intent==='restore'){prefetchIslandNow();return;}
 if(loadSwitchOff('warm'))return;// ?warm=0 / ?bare=1 (lib/loadSwitches.ts): nothing is built behind the title
 // Nov 15 2026: 'returning' (the Welcome back card is up): the prefetch now, then the same idle build as 'create'.
 if(intent==='returning')prefetchIslandNow();
 if((intent==='create'||intent==='returning'||intent==='title')&&!prefetchAllowed())return;
 // Nov 30 2026 (lib/playSession.ts crashMarked): a device whose last game load died builds nothing behind the title until a tap.
 if((intent==='returning'||intent==='title')&&crashMarked())return;
 // Nov 30 2026 (audit/MEMLOAD-NOV30.md), OPT-IN via `&mem_warm=1` (off by default: phones build behind the title as on the live
 // site; the phone test showed skipping did not help and cost returning players ~5 s after Play): phones and tablets build nothing behind the title before a tap.
 // The returning player's idle build held ~1 GB at the title (78.9k geometries made, 22.8k kept: the rest garbage V8 had not
 // collected when Play was tapped), right under the load peak. They build at Play ('play', eager, behind the water fill) instead.
 if((intent==='create'||intent==='returning'||intent==='title')&&memOn('warm')&&memPhone()){bootMark(`warm:phone-skip-${intent}`);return;}
 bootMark(`warm:intent-${intent}`);
 const mode=intent==='play'?'eager':'idle';
 bindRelease();
 // fastload-2: Play joins the warm: the press feedback paints first (hold), then the slices run eager; a warm that was built and
 // parked on the title (no load mark while it waited) marks the load again now.
 if(warm){if(mode==='eager'&&warm.mode!=='eager'){const w0=warm;w0.mode='eager';w0.hold=afterPaint();void w0.hold.then(()=>w0.wake?.());}
  // fastload-2 fix (verify B2): a title warm (building or parked) holds no load mark until Play: Play writes both marks now
  if(mode==='eager'&&(warm.parked||!warm.marked)){warm.parked=false;warm.marked=true;markLoadStart();if(warm.title)clearTitleWarm();}return;}
 const w:Warm={mode,done:Promise.resolve(),cancelled:false,wake:null,title:intent==='title',hold:mode==='eager'?afterPaint():null};warm=w;
 if(w.title)flNoteTitle('s');
 // the warm build allocates like the game: a page killed now marks the device (lib/playSession.ts). fastload-2 fix (verify B2): not the
 // TITLE's own warm: nobody tapped anything, so it is an idle build the crash judge ignores (no load mark, pre-built mark stashed).
 if(w.title){markIdleLoad();markTitleWarmStart();}else{w.marked=true;markLoadStart();}
 // title-warm guard: the title mark goes TW_SETTLE_MS after a finished idle warm (alive), at once when it stopped without finishing
 w.done=run(w).then(ok=>{if(w.title&&warm===w&&w.mode==='idle'){if(ok)markTitleWarmDone();else clearTitleWarm();}},e=>{if(w.title)clearTitleWarm();throw e;});
}
/** Resolves when the warm-up has finished, failed or was never started (the water fill waits for it). */
export function islandWarmSettled():Promise<void>{return warm?.done??Promise.resolve();}

/** Wait for the next slice: idle time (create) or the next task (play); never while the tab is hidden. `wake` cuts an idle wait short. */
function gate(w:Warm):Promise<void>{
 return new Promise(resolve=>{
  let cancel=()=>{};const go=()=>{cancel();w.wake=null;resolve();};
  w.wake=go;
  // mem_gap (Nov 30 2026, audit/MEMLOAD-NOV30.md): eager slices wait for an idle period (at most GAP_MS) instead of the next task, so
  // the engine can run its idle-time garbage collection between the build's big slices (`&mem_gap=0` = the next task, as before).
  // fl_fast (lib/fastload.ts): a desktop with the memory: no idle waits; run() yields only every FAST_SLICE_MS (a 0 ms timer here)
  // title-smooth (Dec 2 2026): only EAGER slices (after Play) run back to back on the fast path; idle ones (title, Start, Welcome back) are
  // paced like the phone's (an idle gap between slices: back-to-back 30 ms slices froze the desktop title for up to 0.7-1 s)
  if(flFast()&&w.mode==='eager'){cancel=whenVisible(()=>{const t=setTimeout(go,0);cancel=()=>clearTimeout(t);});return;}
  if(w.title&&w.mode==='idle'&&titleBusy()){const t=setTimeout(()=>{cancel();w.wake=null;resolve(gate(w));},TITLE_BUSY_WAIT_MS);cancel=()=>clearTimeout(t);return;}
  cancel=whenVisible(()=>{cancel=w.mode==='eager'?(memOn('gap')&&!(eagerGapOn()&&!('requestIdleCallback' in window))/* load-time lag_eagergap (DARK): Safari has no idle callback, so this was a fixed 60 ms timer per eager slice */?whenIdle(go,GAP_MS):(()=>{const t=setTimeout(go,0);return()=>clearTimeout(t);})()):whenIdle(go,!('requestIdleCallback' in window)?titleGapMs():2000)/* fastload-2: every idle warm is paced now (Start / Welcome back too), so Safari's gap is the short one for all */;});
 });
}
/** load-time lag_eagerpace: the next task (a MessageChannel message: not a clamped timer, not an idle wait). */
function nextTask():Promise<void>{return new Promise(r=>{try{const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();r();};c.port2.postMessage(0);}catch{setTimeout(r,0);}});}
const eagerPaceOn=():boolean=>{try{return lagOn('eagerpace');}catch{return false;}};
/** load-time lag_eagergap (DARK): without requestIdleCallback (Safari / iOS) an eager slice's mem_gap wait is the next task instead of
 *  whenIdle's fixed GAP_MS (60 ms) timer: ~6-10 such waits after the Play tap = 0.35-0.6 s of a load spent idle (headless WebKit
 *  `&mem_gap=0`: tap -> frame 0 2.42 -> 2.04 s). The GC window mem_gap gave is a real-phone memory question: test the peak first. */
const eagerGapOn=():boolean=>{try{return lagOn('eagergap');}catch{return false;}};
async function run(w:Warm):Promise<boolean>{
 game=await loadGameModule(w.mode==='idle');/* title-smooth: an idle warm never promotes a staged load (Play's own loadGame does) */
 if(!game&&warm===w){if(w.title)clearTitleWarm();warm=null;}/* SPEED-1: the code did not come (gameLoader.ts said so, after its retries): the next Play prepares anew; it used to join this dead one, and Town then built everything in one go */
 if(!game||w.cancelled)return false;
 const steps=game.warmIslandSteps();
 let cutLast=false,sliceAt=-1e9,bad=0;
 for(;;){
  const fast=flFast()&&w.mode==='eager';/* title-smooth: idle slices are paced on the fast path too */
  if(!(fast&&performance.now()-sliceAt<FAST_SLICE_MS)){if(cutLast)await nextTask();else await gate(w);if(w.hold){const h=w.hold;w.hold=null;await h;}sliceAt=performance.now();}if(w.cancelled)return false;
  let r:IteratorResult<void|Promise<unknown>,boolean>;
  // fastload-2: an idle (title) slice cuts itself every PACE_MS at the build's statement boundaries (lib/fastload.ts paceDue)
  const ep=w.mode==='eager'&&!fast&&eagerPaceOn();/* load-time lag_eagerpace (DARK): eager slices are paced too, and a cut one resumes in the next task (no idle gate) */
  paceSlice(w.mode==='idle'||ep,w.mode==='idle'?idlePaceMs():ep?eagerPaceMs():PACE_MS,w.mode==='idle');/* title-smooth: short idle slices */// fastload-2 fix (verify 5): the desktop fast path's idle slices are paced like the phone's (they ran unsplit: 0.6-1 s blocks)
  try{r=steps.next();}catch(e){paceSlice(false);warmError(e);return false;}/* SPEED-1: said; Town takes what is built or builds it itself */
  cutLast=ep&&paceWasCut();paceSlice(false);
  if(r.done){
   // fastload-2: built behind the title and still waiting for Play: no load is running, so the page holds no load mark (a second tab,
   // an iOS kill while the player reads the title are not load deaths: the owner's phone showed false crash marks this way, Dec 1).
   // Play re-marks it (warmIsland above), Town marks its own load (markLoading).
   if(w.mode==='idle'&&warm===w&&!w.cancelled){w.parked=true;parkLoading();if(w.title)flNoteTitle('r');bootMark('warm:parked');}
   return true;}
  // SPEED-1: a wait that fails is said and the next slice decides (it rejected `done`, and the water waits for that)
  if(r.value)try{await r.value;}catch(e){warmError(e);if(++bad>2)return false;}
 }
}
/** fastload-2 fix (verify B1): the warm island lives as long as the page (visible or hidden: an iOS kill of a hidden tab is not counted),
 *  and goes only when the page goes for good: pagehide that is NOT into the back-forward cache (a restored page keeps its island). */
function bindRelease(){
 if(!pagehideBound){pagehideBound=true;window.addEventListener('pagehide',e=>{if(!(e as PageTransitionEvent|undefined)?.persisted)releaseIslandWarm();});onUnload(releaseIslandWarm);/* mem_unload: also when parked in the back / forward cache (a restore reloads) */}
}
/** Dispose a warm island that was never taken (no-op once Town has it) and allow a later intent to warm again. */
export function releaseIslandWarm(){
 if(warm){warm.cancelled=true;warm.wake?.();if(warm.title)clearTitleWarm();warm=null;clearLoading();titleReleased=true;}
 game?.disposeWarmIsland();
}
/** fastload-2 fix (verify 6 / 4a): the title went away WITHOUT a Play (TitleActions unmounted: a room via the router, the arcade): an idle
 *  warm stops at once (it no longer builds inside the room) and is released, so the room has the memory; back on the title it re-warms. */
export function leaveTitleWarm(){if(warm&&warm.mode==='idle')releaseIslandWarm();}
/** Measurements (scratchpad/preload) and checks: where the warm-up is and what it holds. */
if(typeof window!=='undefined'){(window as Window&{__fiWarmInfo?:()=>unknown}).__fiWarmInfo=()=>game?.warmIslandInfo()??null;
 /* fastload-2 fix: measurements (verify-fastload2 mt.cjs): release an untaken warm on demand to check the footprint comes back */
 (window as Window&{__fiWarmRelease?:()=>void}).__fiWarmRelease=()=>{if(!warm||warm.mode==='idle')releaseIslandWarm();};}

// ── c. fastload-1 lever 1 (Dec 1 2026): the warm island starts at TITLE IDLE ──────────────────────────────────────────────────────────
// For every visitor in pre-built mode whose pack path is "packs" (the title's pack prefetch ran: never on Save-Data / 2G / a connection
// that says "device" (connSaysDevice + choosePackPath on the manifest + cache, as before), never after a crash mark or a pre-built
// failure record (prebuiltWanted is off then)), the title's idle prefetch also loads the game module, and once the packs are in the
// cache the warm island builds in idle slices ('title' intent: the same build as 'create', which then joins it). A slice waits within
// TITLE_INPUT_MS of a tap / key (fastload-2: the title has no parallax any more, owner decision, so there is no motion signal to wait for),
// and each idle slice cuts itself every PACE_MS (lib/fastload.ts paceDue), so a tap is handled within ~one short task.
// Same release rules as every warm: pagehide (not persisted) or leaving the title for a room; a restored page keeps it. `&fl_title=0` = off.
export const TITLE_INPUT_MS=200,TITLE_BUSY_WAIT_MS=120;
/** Safari has no requestIdleCallback: a title-warm slice waits this long (a timer) instead of whenIdle's 250 ms fallback. */
export const TITLE_GAP_MS=16;/* fastload-2: was 60 ms; the slices are now ~PACE_MS (30 ms) long instead of up to 460 ms, so a 60 ms gap would triple the warm's wall time; 16 ms still leaves every input / frame a turn between slices */
/** title-smooth: `&ts_gap=<ms>` overrides TITLE_GAP_MS (measurements). */
export const IDLE_GAP_MS=8;/* title-smooth: with IDLE_PACE_MS (24 ms) slices an 8 ms timer still leaves each frame its turn and keeps the warm's wall time */
function titleGapMs():number{try{const v=Number(new URLSearchParams(location.search).get('ts_gap'));return v>0?v:IDLE_GAP_MS;}catch{return IDLE_GAP_MS;}}
let titleWanted=false,titleReleased=false,titlePacksOk=false,lastInput=-1e9,inputBound=false;
function titleBusy():boolean{try{return performance.now()-lastInput<TITLE_INPUT_MS;}catch{return false;}}
// title-warm guard (Dec 1 2026, lib/playSession.ts judgeTitleWarm): a phone killed during a title warm of this build never warms on the title
// again for the build (the island loads after Play, as on live); a crash-marked device or a pre-built failure of this build skips it up
// front. `&fl_title=1` forces it past these three (testing), `&fl_title=0` = off.
let titleArming=false,titlePacksSeen=false;
function titleForced():boolean{try{return new URLSearchParams(location.search).get('fl_title')==='1';}catch{return false;}}
function armTitleWarm(){
 if(titleWanted||titleArming||!flOn('title')||loadSwitchOff('warm')||!prefetchAllowed()||connSaysDevice())return;
 const force=titleForced();
 if(!force){if(crashMarked()){bootMark('fl:title-off crash');return;}if(prebuiltFailedThisBuild()){bootMark('fl:title-off pb');return;}}
 titleArming=true;
 void judgeTitleWarm().then(n=>n,()=>0).then(n=>{if(n>0&&!force){bootMark('fl:title-off died');return;}armTitleWarmNow();});
}
function armTitleWarmNow(){
 titleWanted=true;bootMark('fl:title-arm');flNoteTitle('a');
 if(!inputBound){inputBound=true;const mark=()=>{lastInput=performance.now();};for(const ev of ['pointerdown','keydown','input'])window.addEventListener(ev,mark,{capture:true,passive:true});
  window.addEventListener('pageshow',e=>{if((e as PageTransitionEvent).persisted&&titleWanted&&!warm)titlePacksReady();});
  // released (a room) while the tab was away: coming back to the title re-warms (never a rebuild loop on an open title)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&titleReleased&&titleWanted&&!warm&&document.querySelector('[data-title-start]')){titleReleased=false;titlePacksReady();}});}
 // the pack prefetch waits for the game module (release-2): load it now, in an idle callback (download is already prefetched)
 // fastload-2 fix (verify 5): the module's evaluation (one 0.3-0.7 s block) never lands in the title's entrance: the fast path waits for it too
 // fl_pace (dark): the idle timeout shortens to PACE_IDLE_MS; the fastload-2 wait / guard logic is the same for every path
 const go=()=>{whenIdle(()=>{void loadGameModule(true);/* title-smooth: idle = evaluated in stages (gameStages.ts) */},flFast()?100:flOn('pace')?PACE_IDLE_MS:3000);};if(flFast())setTimeout(go,SETTLE_MS-FAST_SETTLE_MS);else go();
 if(titlePacksSeen)titlePacksReady();/* the packs landed while the guard was judging */
}
function titlePacksReady(){
 titlePacksSeen=true;titlePacksOk=titleWanted;
 if(!titleWanted||warm||document.hidden)return;
 whenIdle(()=>{if(!warm&&!document.hidden)warmIsland('title');},flFast()?100:flOn('pace')?PACE_IDLE_MS:3000);
}
