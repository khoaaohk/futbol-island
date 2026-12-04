/**
 * fastload-1 (Dec 1 2026): switches for the "feel faster" levers on the pre-built ("ready-made") island path.
 * Each lever is ON by default in pre-built mode only and is turned off with `&fl_<name>=0`; with the pre-built island off (the live
 * path, release-2's dark default) every lever is off, so that path behaves exactly as before.
 *   fl_title  : the warm island starts at title idle for every visitor whose pack path is "packs" (components/root/islandPreload.ts)
 *   fl_links  : frame 0 waits only for the programs the spawn view draws; the rest link after it, <= 1 per frame (lib/graphics/linkGate.ts)
 *   fl_npcs   : townsfolk beyond FL_NEAR_M are placed / rigged after frame 0, nearest first (lib/town/islandNpcs.ts)
 *   fl_shore  : the shore bake runs right after frame 0 instead of before it (components/Town.tsx)
 *   fl_order  : the pack stream requests packs in order of their chunks' distance to the spawn (lib/town/prebuiltIsland.ts)
 *   fl_pace   : (Dec 1 2026; ON for everyone since Dec 2 2026 (owner tested everything-on on an iPhone XS on live), off with &fl_pace=0; both paths) the load's waits paced by work done a frame instead of fixed
 *               sleeps: warm upload, link gate, title-warm start, HUD after frame 0 (lib/graphics/paceBudget.ts)
 *   fl_prog   : (prog-bg, Dec 1 2026; BOTH paths, like fl_fill; ON for everyone since Dec 2 2026, off with &fl_prog=0) Town's own shader programs (+ the comic composites and the shadow-depth
 *               variants) are compiled from the warm's first slice, before the island exists (lib/graphics/progWarm.ts)
 * `title` needs only "wanted" (it runs before the loader has chosen); the others need the page to be on the packs path.
 * Light module: no three, no React. Never throws.
 */
import {prebuiltWanted,prebuiltPathPacks} from './prebuiltPath';
export type FlLever='title'|'links'|'npcs'|'shore'|'order'|'seg'|'prelink'|'fill'|'slice'|'fast'|'prog'|'pace';
function param(name:string):string|null{try{return typeof location==='undefined'?null:new URLSearchParams(location.search).get('fl_'+name);}catch{return null;}}
/** The lever is on: pre-built wanted (title) or on the packs path (the rest), and not `&fl_<name>=0`. */
export function flOn(name:FlLever):boolean{
 try{if(name==='seg')return param('seg')==='1';if(name==='fast')return flFast();if(name==='fill')return param('fill')!=='0';/* both paths */if(name==='prog')return param('prog')!=='0';if(name==='pace')return param('pace')!=='0';/* fl_prog + fl_pace (Dec 2 2026: on for everyone; owner tested everything-on on an iPhone XS on live): ON by default on BOTH paths; off with &fl_prog=0 / &fl_pace=0 (PACE-HANDOFF.md, lib/graphics/progWarm.ts) */if(param(name)==='0')return false;return name==='title'?prebuiltWanted():prebuiltPathPacks();}catch{return false;}
}
/** Townsfolk / far systems within this distance of the spawn are ready for frame 0; the rest arrive right after it. */
export const FL_NEAR_M=60;
/** fastload-2: deferred post-frame-0 work (late links, far townsfolk, shore bake) starts this long after frame 0. */
export const FL_LATE_MS=1000;
/** Per frame after frame 0: the time the deferred townsfolk may take (a few rigs a frame). */
export const NPC_FILL_MS=8;
/** A deferred townsperson whose home is on screen and nearer than this waits until it is off screen (no pop) ... */
export const FL_HIDE_M=140;
/** town-bake (pb_town): a far townsperson is made once the player is within this distance of its home and the home is off screen
 *  (within FL_NEAR_M: at once). The rest are never made until the player comes near (lib/graphics/islandNpcs.ts fillFar). */
export const TOWN_SPAWN_M=200;
/** ... for at most this long after frame 0. */
export const FL_FORCE_MS=12_000;
/** Everything deferred has arrived: `fl:all` is written once all registered pieces called done(). */
let pending=0,armed=false,fired=false;const t0=typeof performance!=='undefined'?performance.now():0;
export function flDefer():()=>void{pending++;let once=false;return()=>{if(once)return;once=true;pending--;flCheck();};}
let beaconFn:((s:string)=>void)|null=null;
/** Town, after frame 0: from now on, the last done() writes `fl:all`. */
export function flArm(b:(s:string)=>void){beaconFn=b;armed=true;flCheck();}
function flCheck(){if(armed&&!fired&&pending<=0){fired=true;try{beaconFn?.(`fl:all ${Math.round(performance.now()-t0)}`);}catch{}}}
/** Tests only. */
export function _flReset(){pending=0;armed=false;fired=false;beaconFn=null;}

// ── fl_fast (Dec 1 2026; owner: "add the fast path for desktop. desktop should be instantaneous.") ────────────────────────────────────
// The loading path is PACED for 4 GB phones (idle waits between builder slices, one upload slice a frame, the canvas gate, deferred
// queues, a pack hold-ahead of 3). A desktop / laptop has the memory: on the fast path builder slices run back to back (a yield per
// FAST_SLICE_MS), the pacing memory switches are off (lib/memSwitches.ts: the live device path's behaviour), packs stream 8 ahead, the
// title pre-start does not wait for idle. WHO (fastDeviceRule): not a phone / tablet (coarse pointer or DPR > 2: the game's own test),
// AND navigator.deviceMemory >= 8 where reported, else (Safari / Firefox) a fine pointer + >= 8 cores, AND no crash mark and no
// pre-built failure record on this device: a load that dies on the fast path leaves the crash mark (lib/playSession.ts), so the next
// load is paced, until the crash mark's build resets it. `&fl_fast=0` off, `&fl_fast=1` forced (tests).
export const FAST_SLICE_MS=12,FAST_PACKS_AHEAD=8;
export type FastInputs={coarse:boolean;dpr:number;deviceMemory?:number|null;cores?:number|null;finePointer:boolean;crash:boolean;pbFail:boolean};
export function fastDeviceRule(i:FastInputs):boolean{
 if(i.crash||i.pbFail)return false;
 if(i.coarse||i.dpr>2)return false;
 if(typeof i.deviceMemory==='number'&&i.deviceMemory>0)return i.deviceMemory>=8;
 return i.finePointer&&(i.cores??0)>=8;
}
let fastCached:boolean|null=null;
export function flFast():boolean{
 if(fastCached!==null)return fastCached;
 try{
  const v=param('fast');if(v==='0')return fastCached=false;if(v==='1')return fastCached=true;
  if(typeof window==='undefined')return false;
  const mm=(q:string)=>typeof window.matchMedia==='function'&&window.matchMedia(q).matches;
  let crash=false,pbFail=false;try{const n=Number(localStorage.getItem('fi2-crash-v1')??0);crash=n>0;pbFail=!!localStorage.getItem('fi2-pb-fail-v1');}catch{/* no storage: paced */crash=true;}
  const nav=navigator as Navigator&{deviceMemory?:number};
  return fastCached=fastDeviceRule({coarse:mm('(pointer: coarse)'),dpr:window.devicePixelRatio||1,deviceMemory:nav.deviceMemory??null,cores:nav.hardwareConcurrency??null,finePointer:mm('(pointer: fine)'),crash,pbFail});
 }catch{return false;}
}
/** Tests only. */
export function _flFastReset(){fastCached=null;}

// ── fastload-2 (Dec 1 2026): title responsiveness ─────────────────────────────────────────────────────────────────────────────────────
// The island build (lib/town/world.ts buildTownStepsInner) carries `if(paceDue())yield;` after its top-level statements. While a warm
// builds behind the title in idle slices (components/root/islandPreload.ts sets pacing at each slice start), paceDue() is true once the
// slice has run PACE_MS, so a single builder step (300-460 ms on WebKit) is cut at its statement boundaries into ~PACE_MS tasks and a tap
// is handled within about one of them. After Play (eager) or in Town's own build, pacing is off: paceDue() is false, no extra yields.
export const PACE_MS=30;
let paceOn=false,paceAt=0,paceMs=PACE_MS,paceIdleOn=false,paceCut=false;const pnow=()=>typeof performance!=='undefined'?performance.now():Date.now();
/** A warm slice starts (on = an idle title slice that should cut itself every `ms`, PACE_MS unless the caller says). load-time
 *  lag_eagerpace: `idle` false = an EAGER slice (after Play) that is paced too; paceIdle() stays false for it. */
export function paceSlice(on:boolean,ms:number=PACE_MS,idle:boolean=on){paceOn=on;paceAt=pnow();paceMs=ms;paceIdleOn=on&&idle;paceCut=false;}
/** In the build: true when this slice has run its budget and should yield now. */
export function paceDue():boolean{if(!paceOn)return false;const d=pnow()-paceAt>=paceMs;if(d)paceCut=true;return d;}
/** load-time: the slice that just ended was cut by paceDue (not a step boundary of the build). */
export function paceWasCut():boolean{return paceCut;}
/** load-time lag_eagerpace (DARK, lib/lagSwitches.ts): an eager slice's budget. Long enough that the yields cost little (~40 of them
 *  over the XS's ~1.5 s of world steps after Play), short enough that the loading card keeps animating (`&ep_ms=<ms>` measurements). */
export const EAGER_PACE_MS=40;
export function eagerPaceMs():number{try{const v=Number(new URLSearchParams(location.search).get('ep_ms'));return v>0?v:EAGER_PACE_MS;}catch{return EAGER_PACE_MS;}}
/** title-smooth (Dec 2 2026): an idle (title) slice's budget. 30 ms slices plus one statement's overrun made 50-90 ms frames; a short
 *  slice leaves the frame its turn (`&ts_pace=<ms>` for measurements). */
export const IDLE_PACE_MS=24;
export function idlePaceMs():number{try{const v=Number(new URLSearchParams(location.search).get('ts_pace'));return v>0?v:IDLE_PACE_MS;}catch{return IDLE_PACE_MS;}}
/** title-smooth (Dec 2 2026): run a builder generator (a `fn__steps` made by scripts/dev/title-smooth/stepify.cjs) to the end in one call. */
export function drainSteps<R>(g:Generator<unknown,R,unknown>):R{for(;;){const r=g.next();if(r.done)return r.value;}}
/** prog-bg: this slice is an idle (title) slice, not an eager one after Play. */
export function paceIdle():boolean{return paceIdleOn;}

// ── fl:fast beacon: which fast-path parts ran on this load (lib/loadBeacon.ts readout, `?beacon=1`) ─────────────────────────────────
// title: '-' off / 'a' armed / 's' warm started on the title / 'r' warm ready before the tap
let titleNote:'-'|'a'|'s'|'r'='-';
export function flNoteTitle(n:'a'|'s'|'r'){const o={'-':0,a:1,s:2,r:3};if(o[n]>o[titleNote])titleNote=n;}
/** e.g. `fl:fast 1 p tr L N S P F` = fast path on, packs path, title warm ready at the tap, links / npcs / shore / prelink / fill levers on. */
export function flSummary():string{
 try{const path=prebuiltPathPacks()?'p':prebuiltWanted()?'w':'d';
  const lv=(['links','npcs','shore','prelink','fill'] as FlLever[]).map(n=>flOn(n)?n[0].toUpperCase():'').join('')+(flOn('prog')?'G':'')+(flOn('pace')?'Q':'');
  return `fl:fast ${flFast()?1:0} ${path} t${titleNote} ${lv||'-'}`;}catch{return 'fl:fast ?';}
}
/** Tests only. */
export function _flPaceReset(){paceOn=false;paceAt=0;paceIdleOn=false;paceCut=false;titleNote='-';}
