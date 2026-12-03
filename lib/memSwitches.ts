/**
 * Load-peak memory switches (Nov 30 2026, audit/MEMLOAD-NOV30.md: an iPhone XS / iOS 18 loses the /play page at the LOAD PEAK; the
 * settled game fits). Each one lowers what the page holds while the island loads, with the same end state and picture. All default ON
 * except mem_warm (OPT-IN since Nov 30 release-mem1: the phone test showed skipping the title pre-build did not help and cost returning
 * players ~5 s after Play); `&mem_<name>=0` restores today's behaviour for that one, `&mem_warm=1` turns warm on, `&mem=0` turns all off. The page's first read is kept (a later
 * history.replaceState that drops the query does not flip a switch mid-session); never throws (no window reads as "on").
 *   mem_warm=1      OPT-IN (default off = phones / tablets build the island behind the title, as on the live site): phones / tablets
 *                   build nothing behind the title (Start / the Welcome back card) before a tap; their Play builds it
 *   mem_scratch=0   builder scratch data (Summit Isle's vertex lists, the rail wire lists) is kept after its build
 *   mem_gap=0       the Play build's slices run back to back (next task) instead of waiting for an idle period (<= 60 ms) between them
 *   mem_backdrop=0  the fishing backdrop's per-region draw index is made at its build (~8 s after load) again, not at the first fishing session
 *   mem_upload=0    the first frame uploads every buffer / texture it draws at once again, instead of budgeted slices behind the loading fill (lib/graphics/uploadBudget.ts)
 *   mem_canvas=0    canvas textures keep their 2D canvas after the island renderer uploads them, and out-of-view ones upload when first seen
 *                   (lib/graphics/canvasRelease.ts; on = released to 1x1 after upload, restored on a redraw; `&cx=texfree` is a no-op alias)
 *   mem_lazyfx=0    the 11 driver reaction bubbles (768x192) and the goal effects (lightning / badge) are drawn and uploaded at island start-up again,
 *                   instead of the first time each is needed (lib/graphics/streetTraffic.ts, lib/town/matchEffects.ts)
 *   mem_rigshare=0  ON for everyone since Dec 2 2026 (dark Dec 1; owner tested everything-on on an iPhone XS on live): every character rig (createPlayer) shares one reference-counted set of body-part geometries
 *                   (lib/graphics/rigGeometryCache.ts; same picture, fewer objects and buffers); off / mem_rigshare=0 = its own ~40 per rig (live)
 *   mem_freeup=0    an island chunk's CPU copy waits for the 15 s free passes again, instead of going right after its own upload slice
 *                   (lib/graphics/freeAtUpload.ts; only where geometry freeing is on: phones / tablets under comic)
 *   mem_slices=0    the shore bake draws (and so uploads) every ground chunk not yet on the GPU in ONE task again, instead of Town
 *                   uploading them in budgeted slices first (phones / tablets only unless `=1`; memPhoneOn)
 *   mem_calm=0      the first seconds of play start every deferred system on its own timer again (lib/calmQueue.ts), and geometry CPU
 *                   copies wait for the 15 s passes again instead of a pass right after frame 0 and after each uploading frame
 *                   (phones / tablets only unless `=1`; memPhoneOn)
 *   mem_links=0     the first frame links its programs all at once again, instead of one at a time behind the loading fill
 *                   (lib/graphics/linkGate.ts; phones / tablets only unless `=1`; memPhoneOn)
 *   mem_unload=1    OPT-IN (Dec 3 2026): when the game page goes (pagehide, after its saves) the island's teardown runs and a back / forward
 *                   restore reloads the route (lib/memUnload.ts); off by default (it made a same-tab reload worse); the default fix is COOP on /play
 *   The four pre-built-line switches above (freeup / slices / calm / links, prebuilt-3 merge Nov 30) are ON by default ONLY while the
 *   island actually took the pre-built PATH (lib/prebuiltPath.ts prebuiltPathPacks, release-2: decided before any builder runs; a
 *   fallback turns it off before the device rebuilds); a device-built page (chosen, fallen back, `?prebuilt=0`, kill switch) has them
 *   off unless `&mem_<name>=1`, so it is the live release-canvas path. The URL part is read once; the path part is read live.
 */
export type MemSwitch='warm'|'scratch'|'backdrop'|'gap'|'upload'|'canvas'|'freeup'|'slices'|'calm'|'links'|'lazyfx'|'rigshare'|'unload';
function search():string{try{if(typeof window==='undefined'||!window.location)return '';const s=window.location.search;return typeof s==='string'?s:'';}catch{return '';}}
import {prebuiltPathPacks} from './prebuiltPath';import {flFast} from './fastload';
/** fastload-1 fl_fast (lib/fastload.ts): a desktop / laptop with the memory loads unpaced: these switches are off unless `mem_<name>=1`. */
const FAST_OFF:ReadonlySet<MemSwitch>=new Set<MemSwitch>(['gap','upload','canvas','freeup','slices','calm','links']);
const OPT_IN:ReadonlySet<MemSwitch>=new Set<MemSwitch>(['warm','unload']);/* unload: OPT-IN since Dec 3 (measured: the pagehide teardown made a same-tab RELOAD stack the old heap 2 of 3 times, 0 of 3 without it; COOP on /play in next.config.mjs is the default fix) *//* rigshare: shipped dark Dec 1; ON for everyone since Dec 2 2026 (owner tested everything-on on an iPhone XS on live), every path; off with &mem_rigshare=0 (mem=0 wins) */
/** On by default only on the pre-built path (see above). */
const PB_DEFAULT:ReadonlySet<MemSwitch>=new Set<MemSwitch>(['freeup','slices','calm','links']);
/** true / false, or null = "the path decides" (PB_DEFAULT with no explicit `mem_<name>`; `?prebuilt=0` = off as before). */
function read(name:MemSwitch,q:string):boolean|null{try{const p=new URLSearchParams(q);if(p.get('mem')==='0')return false;const v=p.get('mem_'+name);if(OPT_IN.has(name))return v==='1';if(FAST_OFF.has(name)&&v!=='1'&&(p.get('fl_fast')==='1'||p.get('fl_fast')!=='0'&&flFast()))return false;if(PB_DEFAULT.has(name)){if(v==='1')return true;if(v==='0'||p.get('prebuilt')==='0')return false;return null;}return v!=='0';}catch{return !OPT_IN.has(name)&&!PB_DEFAULT.has(name);}}
const pathDefault=(v:boolean|null)=>v===null?prebuiltPathPacks():v;
/** Tests: a query string and a path (default: the page's). */
export function memOnAt(name:MemSwitch,q:string,packs:boolean):boolean{const v=read(name,q);return v===null?packs:v;}
const first=new Map<MemSwitch,boolean|null>();
/** True when the `name` memory saving is on (the default, except opt-in mem_warm). `q`: test a given query string instead of the page's. */
export function memOn(name:MemSwitch,q?:string):boolean{
 if(q!==undefined)return pathDefault(read(name,q));
 const c=first.get(name);if(c!==undefined)return pathDefault(c);
 const v=read(name,search());if(typeof window!=='undefined')first.set(name,v);return pathDefault(v);
}
/** Phones and tablets: the same test as lib/graphics/quality.ts dynamicResolutionEnabled (coarse pointer or DPR over 2), kept here so
 *  the title screen does not import the graphics module. False without a window. */
export function memPhone():boolean{
 try{if(typeof window==='undefined')return false;const coarse=typeof window.matchMedia==='function'&&window.matchMedia('(pointer: coarse)').matches;return coarse||(window.devicePixelRatio||1)>2;}catch{return false;}
}
/** A phone-default switch: `mem_<name>=1` on, `=0` / `mem=0` off, else on for phones and tablets only. */
export function memPhoneOn(name:MemSwitch,q?:string):boolean{
 if(!memOn(name,q))return false;
 try{const v=new URLSearchParams(q??search()).get('mem_'+name);if(v==='1')return true;}catch{}
 return memPhone();
}
