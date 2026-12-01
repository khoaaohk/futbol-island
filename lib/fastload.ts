/**
 * fastload-1 (Dec 1 2026): switches for the "feel faster" levers on the pre-built ("ready-made") island path.
 * Each lever is ON by default in pre-built mode only and is turned off with `&fl_<name>=0`; with the pre-built island off (the live
 * path, release-2's dark default) every lever is off, so that path behaves exactly as before.
 *   fl_title  : the warm island starts at title idle for every visitor whose pack path is "packs" (components/root/islandPreload.ts)
 *   fl_links  : frame 0 waits only for the programs the spawn view draws; the rest link after it, <= 1 per frame (lib/graphics/linkGate.ts)
 *   fl_npcs   : townsfolk beyond FL_NEAR_M are placed / rigged after frame 0, nearest first (lib/town/islandNpcs.ts)
 *   fl_shore  : the shore bake runs right after frame 0 instead of before it (components/Town.tsx)
 *   fl_order  : the pack stream requests packs in order of their chunks' distance to the spawn (lib/town/prebuiltIsland.ts)
 * `title` needs only "wanted" (it runs before the loader has chosen); the others need the page to be on the packs path.
 * Light module: no three, no React. Never throws.
 */
import {prebuiltWanted,prebuiltPathPacks} from './prebuiltPath';
export type FlLever='title'|'links'|'npcs'|'shore'|'order'|'seg';
function param(name:string):string|null{try{return typeof location==='undefined'?null:new URLSearchParams(location.search).get('fl_'+name);}catch{return null;}}
/** The lever is on: pre-built wanted (title) or on the packs path (the rest), and not `&fl_<name>=0`. */
export function flOn(name:FlLever):boolean{
 try{if(name==='seg')return param('seg')==='1';if(param(name)==='0')return false;return name==='title'?prebuiltWanted():prebuiltPathPacks();}catch{return false;}
}
/** Townsfolk / far systems within this distance of the spawn are ready for frame 0; the rest arrive right after it. */
export const FL_NEAR_M=60;
/** Per frame after frame 0: the time the deferred townsfolk may take (a few rigs a frame). */
export const NPC_FILL_MS=8;
/** A deferred townsperson whose home is on screen and nearer than this waits until it is off screen (no pop) ... */
export const FL_HIDE_M=140;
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
