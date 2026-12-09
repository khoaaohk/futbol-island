import type * as T from 'three';import {lagOn} from '../lagSwitches';
/**
 * prime-order (Dec 8 2026, PRIME-ORDER-DEC8.md): the GPU work queued before the island's frame 0 on older iPhones.
 * Real XS (FIRSTVISIT3 section 0, REAL-XS shifts 9 / 10 / 13): `l2:prime1` (2.1-2.7 s) is mostly ONE first draw of an island chunk that waits
 * at the first synchronous point for the GPU process to drain what was queued just before it (the Town upload gate's textures, the shadow
 * map, the load-warm compiles); any extra GPU work issued during the load made that wait longer (fv2 sh, fv3 room, welcomeprep).
 * DARK behind `&lag_primeorder=1`; parts turned off with `&po_off=<part,...>`:
 *  - log : `po:` beacon lines (the inventory, on the phone; module ./primeOrderTap loaded on demand): `po:t <textures> <MB>M u<drawn by f0>
 *          <MB>M m<device mipmaps>`, `po:p <links before f0> u<of them drawn by f0> f<programs f0 drew> s<sync calls>`, `po:s P<getProgramParameter>
 *          U<getActiveUniform> A<getActiveAttrib> g<getParameter>`; tex adds `po:defer ..` / `po:drip ..`.
 *  - tex : Town's upload gate uploads only the textures of what the REAL spawn view can draw (the spawn camera's own frustum, widened a
 *          little, + PO_NEAR_M around the camera + alpha-tested casters in the sun's box); the rest (the gate's old widened 75 deg / 2.2-aspect
 *          view + 120 m ring) is uploaded after frame 0, PO_DRIP_BYTES per calm frame. three uploads any texture at its first draw, so a
 *          texture frame 0 needs is never missing (frame 0's pixels cannot change), at worst it is uploaded in that draw as before the gate.
 *  - mix : Town's upload gate slices of PO_SLICE_BYTES (4 MB) instead of 12 MB: smaller batches between card frames.
 *  - lwq : from the warm's upload gate (after the packs: CPU / GPU time, no longer network time) to frame 0 the load warm issues tier A
 *          only (tier B / class-a title leftovers wait until play): no compile frame 0 does not draw is queued in front of the prime's first
 *          draws (Mac inventory, live build: 22-32 programs linked between the warm gate and frame 0 that frame 0 never draws).
 *  - ord : prime 1's frame (the first sync point after the gates) issues no new load-warm link (polls still run): no compile is issued
 *          right in front of its first draws; the next card frame issues as before.
 * Off: nothing here is called (every caller checks poOn first). */
export type PoPart='log'|'tex'|'mix'|'lwq'|'ord';
export const PO_PARTS:readonly PoPart[]=['log','tex','mix','lwq','ord'];
export const PO_SLICE_BYTES=4*1048576;
function search(q?:string):string{if(q!==undefined)return q;try{return typeof window!=='undefined'&&window.location&&typeof window.location.search==='string'?window.location.search:'';}catch{return '';}}
function param(name:string,q?:string):string|null{try{return new URLSearchParams(search(q)).get(name);}catch{return null;}}
const cache=new Map<string,boolean>();
/** True when lag_primeorder is on and `part` is not listed in `&po_off=`. `q`: test a given query string instead of the page's. */
export function poOn(part:PoPart,q?:string):boolean{
 if(q===undefined){const c=cache.get(part);if(c!==undefined)return c;}
 let v=false;if(lagOn('primeorder',q)){const off=(param('po_off',q)??'').split(',').map(s=>s.trim());v=!off.includes(part);}
 if(q===undefined&&typeof window!=='undefined')cache.set(part,v);return v;
}
let beaconFn:(s:string)=>void=()=>{};
/** Town hands its beacon in (no import of the beacon module here: tests load this file alone). */
export function poBeacon(fn:(s:string)=>void):void{beaconFn=fn;}

// ---- lwq / ord: the load warm's issue rules (read by lib/graphics/loadWarm.ts issueRound; both false when off) ----
let townPhase=false,noIssue=false;
/** lwq: the warm's upload gate / Town's renderer (true) / frame 0 drawn (false). */
export function poTownPhase(on:boolean):void{townPhase=on&&poOn('lwq');}
/** True while the load warm may issue tier A only (lwq, Town's build -> frame 0). */
export function poTierAOnly():boolean{return townPhase;}
/** ord: around the hold tick that runs before a prime slice's draws. */
export function poNoIssue(on:boolean):void{noIssue=on&&poOn('ord');}
export function poIssueBlocked():boolean{return noIssue;}
/** ord: prime 1's frame (the first frame whose draws first-use the island's programs) issues no new load-warm link; polls still run.
 *  Cleared after the current task (a microtask): the next card frame issues as before. */
export function poQuietFrame():void{if(!poOn('ord'))return;noIssue=true;queueMicrotask(()=>{noIssue=false;});}

// ---- tex: the first-view texture rule + the drip live in ./primeOrderTex (rc-33 bundle trim: dynamic import, no bytes in the default
// bundle); fetched when this file is evaluated with the part on (the title, long before Town's upload gate). Not here by then: that session
// runs as with tex off and says `po:tex miss`. ----
type TexMod=typeof import('./primeOrderTex');let texMod:TexMod|null=null;
/** Town's upload gate scope for tex: {texView, texRule, onDefer} once the module is here; {} (+ `po:tex miss`) if not. */
export function poTexScope(view:T.Camera):{texView?:T.Camera;texRule?:TexMod;onDefer?:(list:{t:T.Texture;bytes:number}[])=>void}{
 if(!texMod){beaconFn('po:tex miss');return {};}return {texView:view,texRule:texMod,onDefer:list=>texMod?.poDeferTextures(list)};}
export function poDeferredCount():number{return texMod?texMod.poDeferredCount():0;}
export function poStartDrip(renderer:T.WebGLRenderer,gone:()=>boolean):void{texMod?.poStartDrip(renderer,gone);}

// ---- log: the GL tap lives in ./primeOrderTap (dynamic import: no bytes in the default bundle) ----
type TapMod=typeof import('./primeOrderTap');let tapMod:TapMod|null=null;let tapLoad:Promise<TapMod>|null=null;
/** Installs the GL tap on this renderer (log part; the module loads on demand, a few ms after the call). */
export function poLoadTap(renderer:T.WebGLRenderer):void{if(!tapLoad)tapLoad=import('./primeOrderTap').then(m=>{m.poTapBeacon(s=>beaconFn(s));tapMod=m;return m;});void tapLoad.then(m=>m.poInstallTap(renderer)).catch(()=>{/* no tap */});}
export function poFrame0Start(renderer:T.WebGLRenderer):void{tapMod?.poFrame0Start(renderer);}
export function poFrame0End(renderer:T.WebGLRenderer):void{tapMod?.poFrame0End(renderer);}
if(typeof window!=='undefined'&&poOn('tex'))import('./primeOrderTex').then(m=>{m.poTexBeacon(s=>beaconFn(s));texMod=m;},()=>{/* tex stays off */});
