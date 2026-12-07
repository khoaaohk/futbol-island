import {lagOn} from '../lagSwitches';
/**
 * lag_fv2 (Dec 6 2026, _recovery-nov20/FIRSTVISIT2-DEC6.md). DARK (LAG_DEFAULT_OFF): `&lag_fv2=1` turns every part on, `&fv2_off=dl,sh`
 * turns single parts off again (A/B per part on the phone). From the real iPhone XS cold first visits on live push 22 (REAL-XS-DEC2.md
 * "DEC 6 SHIFT 6" item 4):
 *  dl   after the Play tap and until Town's tier-A hold, the load warm (lib/graphics/loadWarm.ts) issues links faster (FV2_DL_K a tick,
 *       FV2_DL_IN_FLIGHT in flight even in its slow-poll back-off): the pack download is network time, the GPU process can compile then
 *       (XS: lw:tap 42/52 -> lw:set .. 56/68: only ~16-31 programs issued in the 5 s between the tap and town:built, then ~190 tier-A
 *       programs were linked + first used by the prime frames behind the card, 4.8-5.8 s).
 *  sh   the sun's shadow pass gets a card frame of its own before load2 c's first prime slice, drawn with the WHOLE scene visible: the
 *       sun's 1536x1536 shadow map (PHONE_SHADOW_SIZE; the upload gates draw with shadows off, so the first shadowed render allocates it:
 *       `texImage2D raw 1536x1536`, null data = a render target, not a texture that could be KTX2) and the casters' depth programs are
 *       paid there, not inside the prime slice (XS: the 2.7-3.4 s pre-frame-0 frame = `l2:prime1` with that allocation + the first FIRST).
 *  (slices REMOVED before hand-back: 6 prime groups made near-empty frames on the Mac (one top-level group holds most materials) and
 *  the static shadow cache (lib/graphics/staticShadowCache.ts) builds on the 3rd stable frame: with 6 slices that frame had only one
 *  group visible, so the cache could keep a partial set of static casters while the camera stays still. 3 slices = primef builds it.)
 *  pre  noblock2's preissue set (dive previews, the ocean hole) is compiled when the prime starts, behind the card, instead of after
 *       frame 0; and after frame 0 an essential draw of decor / gear (essready=2's softEssential list: beach-finds, backpack-flame,
 *       comic-fx- ..., instanced props) or of the shore sheet made at the bake (island-shore-water) skips until its program is complete
 *       (polled, 2 s timeout) instead of blocking the frame. XS: `BLOCK essential island-shore-water` + the dive programs in the
 *       game:interactive frame (629-827 ms), `nb:block essential beach-finds-main` / backpack-flame in every run.
 *       (A first version compiled + drew the warm-miss stand-ins in the prime: on the Mac it pushed the tier-A hold to its cap: dropped.)
 * Labels (`&lag_fv2=1` or `&fv2_log=1`, which changes nothing else): `sc:<n> <ms>` for the first FV2_LOG_SC static shadow cache
 * builds (`sc:<why> <ms>` with the scrolling cache, &shcache=1), `lwp:<programs> <object>` for the first FV2_LOG_SC background links
 * in play, `fv2:dl <complete>/<issued> q <queued>` (at the tap), `fv2:sh <ms>`, `fv2:pre <preissued>`.
 * Default (no param): nothing here runs; every caller checks fv2On / fv2Log first.
 */
export type Fv2Part='dl'|'sh'|'pre';
export const FV2_PARTS:readonly Fv2Part[]=['dl','sh','pre'];
export const FV2_DL_K=6,FV2_DL_IN_FLIGHT=16,FV2_DL_SLICE_MS=10,FV2_LOG_SC=16;
function search(q?:string):string{if(q!==undefined)return q;try{return typeof window!=='undefined'&&window.location&&typeof window.location.search==='string'?window.location.search:'';}catch{return '';}}
function param(name:string,q?:string):string|null{try{return new URLSearchParams(search(q)).get(name);}catch{return null;}}
const cache=new Map<string,boolean>();
/** True when lag_fv2 is on and `part` is not listed in `&fv2_off=`. `q`: test a given query string instead of the page's. */
export function fv2On(part:Fv2Part,q?:string):boolean{
 if(q===undefined){const c=cache.get(part);if(c!==undefined)return c;}
 let v=false;if(lagOn('fv2',q)){const off=(param('fv2_off',q)??'').split(',').map(s=>s.trim());v=!off.includes(part);}
 if(q===undefined&&typeof window!=='undefined')cache.set(part,v);return v;
}
/** Labels only (beacons): on with lag_fv2 or `&fv2_log=1` (no behaviour change). */
export function fv2Log(q?:string):boolean{
 if(q===undefined){const c=cache.get('log');if(c!==undefined)return c;}
 const v=lagOn('fv2',q)||param('fv2_log',q)==='1';if(q===undefined&&typeof window!=='undefined')cache.set('log',v);return v;
}
/** dl: the load warm's issue budget for one title / load tick after the tap and before Town's hold (null: today's numbers). */
export function fv2DlBudget(tapped:boolean,holdStarted:boolean,mode:string,on=fv2On('dl')):{k:number;cap:number;sliceMs:number}|null{
 if(!on||!tapped||holdStarted||mode==='play')return null;return {k:FV2_DL_K,cap:FV2_DL_IN_FLIGHT,sliceMs:FV2_DL_SLICE_MS};
}
