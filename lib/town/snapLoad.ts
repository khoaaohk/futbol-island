import {urlSearch} from '../graphics/comicLook';
import {beacon} from '../loadBeacon';
import {cachedIslandFile,fetchIslandFile,gunzipExact,decodePack,joinUrl,keepIslandUrls,PrebuiltUnavailable,type LoadOptions,type PackChunk} from './islandPacks';
import type {MaterialTable} from './materialRecipes';
import {decodeSnapValue,type SnapHandlesV1} from './snapData';
import {recordSnapFailure,snapFailedHere,pbSwitchDefault} from '../prebuiltPath';

/**
 * SNAPSHOT MODE loader (Dec 1 2026, snap-load, DOWNLOAD-ONLY-PLAN-DEC1.md P2b; `pb_snap`; DEFAULT ON on the pre-built path since Dec 2 2026: on for everyone; owner tested everything-on on an iPhone XS on live; off with `&pb_snap=0`).
 *
 * With the pre-built island in use and `pb_snap` on, the island's three snapshot files (scripts/bake-island-snap.cjs: the material
 * table, the handles, the leftovers pack; world-index entries `materials` / `handles` / `leftovers`) are fetched beside the manifest
 * step, with the packs' resilience (bounded tries with a body timeout + stall guard: fetchIslandFile; the shared Cache Storage kept by
 * reachability: cachedIslandFile + keepIslandUrls; exact gunzip length; version / look / chunk-count checks) and a watchdog
 * (SNAP_WAIT_MS from the request). world.ts waits for them at the start of the static region; with them it SKIPS every static
 * builder (world.ts snapRegion) and assembles the island from the table, the handles and the leftovers.
 *
 * ANY failure (a file missing from the world index, a fetch / gunzip / decode error, a version or look mismatch, a texture that
 * cannot be made, a rebuilt material whose fingerprint is not its table key, the watchdog) = today's image mode for this load
 * (`snap:fallback <why>`), never a crash or a half-built island; it is counted in this browser's snapshot failure record
 * (prebuiltPath.ts recordSnapFailure, reason `snap`; PB_FAIL_LIMIT failures in one build turn snapshot mode off for that build;
 * a snapshot failure never counts against the packs themselves). Success: `snap:ready <ms>`.
 */
export const SNAP_WAIT_MS=20000;/* SPEED-1 (Dec 29 2026): was 10 s. They are asked for before the packs now, and without them a slow phone builds for about 10 s more, on every later visit too once this has failed twice: on a slow line waiting is the cheaper way */
/** snap-next: after the snap files, the decision waits at most this long for the baked atlases still downloading (all 19 are ready
 *  ~0.4-0.6 s after the tap on the Mac profiles); later = snap:fallback materials (today's image mode for this load). */
export const SNAP_TEX_WAIT_MS=3000;
export type SnapEntry={file:string;raw:number;gzip?:number;sha1?:string;kind?:string;filter?:string;chunks?:number};
export type SnapData={table:MaterialTable;handles:SnapHandlesV1;leftovers:Map<string,PackChunk>;ms:number};
type State='off'|'loading'|'ready'|'failed';
let state:State='off',why='',data:SnapData|null=null,t0=0,watchdog:ReturnType<typeof setTimeout>|null=null,ac:AbortController|null=null;

/** `pb_snap`: ON BY DEFAULT on the pre-built path (Dec 2 2026: on for everyone; owner tested everything-on on an iPhone XS on live;
 *  lib/prebuiltPath.ts pbSwitchDefault: the device-build path never loads it); `&pb_snap=0` = off (image mode, as before);
 *  `&pb_snap=1` = on. And not failed PB_FAIL_LIMIT times in this build on this browser. */
export function snapWanted(q?:string):boolean{
 let on=false;try{const v=new URLSearchParams(q??urlSearch()).get('pb_snap');on=v==='1'||(v!=='0'&&pbSwitchDefault());}catch{on=false;}
 return on&&!snapFailedHere();
}
export const snapState=()=>state;
export const snapWhy=()=>why;
/** world.ts: true while the files are still on their way (it yields; the watchdog bounds the wait). */
export const snapLoading=()=>state==='loading';
/** The decoded files once ready (null otherwise). */
export const snapData=()=>state==='ready'?data:null;
/** Fallback to today's image mode for this load (counted; `snap:fallback <why>`). Safe to call more than once. */
export function snapFallback(reason:string,e?:unknown){
 if(state==='failed')return;state='failed';why=reason;data=null;ac?.abort();ac=null;if(watchdog)clearTimeout(watchdog);watchdog=null;
 let msg='';try{msg=e instanceof Error?(e.message||e.name):e?String(e):'';}catch{msg='';}
 try{recordSnapFailure('snap '+reason);}catch{/* storage */}
 beacon(('snap:fallback '+reason+(msg?' '+msg:'')).slice(0,72));try{console.warn('[snap] fallback:',reason,e??'');}catch{/* no console */}
}
/** After the build: drop the decoded files (the leftovers' arrays now live in their geometries; the table / handles are not kept). */
export function snapRelease(){if(state==='ready'){data=null;state='off';}}
/** Tests: back to the start. */
export function _resetSnap(){state='off';why='';data=null;ac?.abort();ac=null;if(watchdog)clearTimeout(watchdog);watchdog=null;}

const entryOk=(e:unknown):e is SnapEntry=>!!e&&typeof (e as SnapEntry).file==='string'&&Number.isFinite((e as SnapEntry).raw);
/**
 * Starts the three fetches (prebuiltIsland.ts startPrebuiltManifest, beside chunks-meta / gameplay). `files` = the world index's
 * `files`; `base` = the bake's packs folder. Missing entries = fallback 'missing <name>' (an older bake: today's image mode).
 */
export function startSnapLoad(base:string,files:Record<string,unknown>,io:LoadOptions={}):void{
 if(state!=='off')return;
 const m=files.materials,h=files.handles,l=files.leftovers;
 const missing=[['materials',m],['handles',h],['leftovers',l]].filter(([,e])=>!entryOk(e)).map(([n])=>n);
 if(missing.length){state='loading';snapFallback('missing '+missing.join(','));return;}
 const em=m as SnapEntry,eh=h as SnapEntry,el=l as SnapEntry;
 if(el.kind!=='pack'||!Number.isInteger(el.chunks)){state='loading';snapFallback('version leftovers entry');return;}
 state='loading';t0=Date.now();ac=new AbortController();const signal=ac.signal;
 if(io.signal)io.signal.addEventListener('abort',()=>ac?.abort(),{once:true});
 const o:LoadOptions={...io,signal};
 const urls=[em,eh,el].map(e=>joinUrl(base,e.file));keepIslandUrls(urls.filter(u=>u.startsWith('/island/p/')));
 watchdog=setTimeout(()=>{if(state==='loading')snapFallback('timeout',`over ${SNAP_WAIT_MS/1000}s`);},SNAP_WAIT_MS);
 const gz=async(e:SnapEntry,url:string)=>new Uint8Array(await gunzipExact(await cachedIslandFile(url,e.gzip??-1,o).catch(async err=>{
   // an entry without its gzip size (older index) cannot be size-checked in the cache: plain bounded fetch
   if(e.gzip===undefined)return fetchIslandFile(url,o);throw err;}),e.raw,e.file));
 void (async()=>{
  try{
   const [mb,hb,lb]=await Promise.all([gz(em,urls[0]),gz(eh,urls[1]),gz(el,urls[2])]);
   if(state!=='loading')return;
   const dec=new TextDecoder(),table=JSON.parse(dec.decode(mb)) as MaterialTable,rawH=JSON.parse(dec.decode(hb)) as SnapHandlesV1;
   if(!table||table.v!==1||table.look!=='comic'||!Array.isArray(table.recipes)||!table.textures)throw new PrebuiltUnavailable('version-mismatch','materials');
   if(!rawH||rawH.v!==1||rawH.look!=='comic'||!Array.isArray(rawH.leftovers)||!Array.isArray(rawH.lampSites))throw new PrebuiltUnavailable('version-mismatch','handles');
   const handles=decodeSnapValue<SnapHandlesV1>(rawH);
   const chunks=decodePack((lb.byteLength===lb.buffer.byteLength?lb.buffer:lb.buffer.slice(lb.byteOffset,lb.byteOffset+lb.byteLength)) as ArrayBuffer/* 5.6 MB: a copy only when it must be */,'leftovers');
   if(chunks.length!==el.chunks)throw new PrebuiltUnavailable('version-mismatch',`leftovers ${chunks.length} chunks`);
   const leftovers=new Map(chunks.map(c=>[c.key,c]));
   for(const r of handles.leftovers)if(r.chunk&&!leftovers.has(r.chunk))throw new PrebuiltUnavailable('version-mismatch','leftover '+r.chunk);
   const keys=new Set(table.recipes.map(e=>e.mat));for(const r of handles.leftovers)for(const k of ([] as (string|undefined)[]).concat(r.mat))if(k&&!r.live&&!keys.has(k))throw new PrebuiltUnavailable('version-mismatch','leftover mat');
   if(state!=='loading')return;
   if(watchdog)clearTimeout(watchdog);watchdog=null;ac=null;
   data={table,handles,leftovers,ms:Date.now()-t0};state='ready';beacon('snap:ready '+data.ms+'ms');
  }catch(e){snapFallback(e instanceof PrebuiltUnavailable?e.reason:'load',e);}
 })();
}

