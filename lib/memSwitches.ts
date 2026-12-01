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
 */
export type MemSwitch='warm'|'scratch'|'backdrop'|'gap'|'upload'|'canvas';
function search():string{try{if(typeof window==='undefined'||!window.location)return '';const s=window.location.search;return typeof s==='string'?s:'';}catch{return '';}}
const OPT_IN:ReadonlySet<MemSwitch>=new Set<MemSwitch>(['warm']);
function read(name:MemSwitch,q:string):boolean{try{const p=new URLSearchParams(q);if(p.get('mem')==='0')return false;return OPT_IN.has(name)?p.get('mem_'+name)==='1':p.get('mem_'+name)!=='0';}catch{return !OPT_IN.has(name);}}
const first=new Map<MemSwitch,boolean>();
/** True when the `name` memory saving is on (the default, except opt-in mem_warm). `q`: test a given query string instead of the page's. */
export function memOn(name:MemSwitch,q?:string):boolean{
 if(q!==undefined)return read(name,q);
 const c=first.get(name);if(c!==undefined)return c;
 const v=read(name,search());if(typeof window!=='undefined')first.set(name,v);return v;
}
/** Phones and tablets: the same test as lib/graphics/quality.ts dynamicResolutionEnabled (coarse pointer or DPR over 2), kept here so
 *  the title screen does not import the graphics module. False without a window. */
export function memPhone():boolean{
 try{if(typeof window==='undefined')return false;const coarse=typeof window.matchMedia==='function'&&window.matchMedia('(pointer: coarse)').matches;return coarse||(window.devicePixelRatio||1)>2;}catch{return false;}
}
