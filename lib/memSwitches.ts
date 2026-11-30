/**
 * Load-peak memory switches (Nov 30 2026, audit/MEMLOAD-NOV30.md: an iPhone XS / iOS 18 loses the /play page at the LOAD PEAK; the
 * settled game fits). Each one lowers what the page holds while the island loads, with the same end state and picture. All default ON;
 * `&mem_<name>=0` restores today's behaviour for that one, `&mem=0` for all of them. The page's first read is kept (a later
 * history.replaceState that drops the query does not flip a switch mid-session); never throws (no window reads as "on").
 *   mem_warm=0      phones / tablets build the island behind the title again (Start / the Welcome back card), before any tap
 *   mem_scratch=0   builder scratch data (Summit Isle's vertex lists, the rail wire lists) is kept after its build
 *   mem_gap=0       the Play build's slices run back to back (next task) instead of waiting for an idle period (<= 60 ms) between them
 *   mem_backdrop=0  the fishing backdrop's per-region draw index is made at its build (~8 s after load) again, not at the first fishing session
 *   mem_upload=0    the first frame uploads every buffer / texture it draws at once again, instead of budgeted slices behind the loading fill (lib/graphics/uploadBudget.ts)
 *   mem_freeup=0    an island chunk's CPU copy waits for the 15 s free passes again, instead of going right after its own upload slice
 *                   (lib/graphics/freeAtUpload.ts; only where geometry freeing is on: phones / tablets under comic)
 *   mem_slices=0    the shore bake draws (and so uploads) every ground chunk not yet on the GPU in ONE task again, instead of Town
 *                   uploading them in budgeted slices first (phones / tablets only unless `=1`; memPhoneOn)
 *   mem_calm=0      the first seconds of play start every deferred system on its own timer again (lib/calmQueue.ts), and geometry CPU
 *                   copies wait for the 15 s passes again instead of a pass right after frame 0 and after each uploading frame
 *                   (phones / tablets only unless `=1`; memPhoneOn)
 *   mem_links=0     the first frame links its programs all at once again, instead of one at a time behind the loading fill
 *                   (lib/graphics/linkGate.ts; phones / tablets only unless `=1`; memPhoneOn)
 */
export type MemSwitch='warm'|'scratch'|'backdrop'|'gap'|'upload'|'freeup'|'slices'|'calm'|'links';
function search():string{try{if(typeof window==='undefined'||!window.location)return '';const s=window.location.search;return typeof s==='string'?s:'';}catch{return '';}}
function read(name:MemSwitch,q:string):boolean{try{const p=new URLSearchParams(q);return p.get('mem_'+name)!=='0'&&p.get('mem')!=='0';}catch{return true;}}
const first=new Map<MemSwitch,boolean>();
/** True (the default) when the `name` memory saving is on. `q`: test a given query string instead of the page's. */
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
/** A phone-default switch: `mem_<name>=1` on, `=0` / `mem=0` off, else on for phones and tablets only. */
export function memPhoneOn(name:MemSwitch,q?:string):boolean{
 if(!memOn(name,q))return false;
 try{const v=new URLSearchParams(q??search()).get('mem_'+name);if(v==='1')return true;}catch{}
 return memPhone();
}
