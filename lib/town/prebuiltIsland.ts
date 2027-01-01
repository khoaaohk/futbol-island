import {noBlockFor} from '../graphics/noBlockPrograms';import * as T from 'three';
import {comicOn,urlSearch} from '../graphics/comicLook';import {playTapped,packPrefetchState,whenInteractive,connSaysDevice,memoryWhyNow,notePackProgress,cpuFactor,pbAllAfford,lineMbps,lineTurn,notePacksWarm} from './prebuiltSignals';
import {beacon} from '../loadBeacon';import {flFast,FAST_PACKS_AHEAD} from '../fastload';
import {prebuiltWanted,prebuiltDecision,prebuiltSlowWhy,pbAllActive,setPrebuiltPath,recordPrebuiltFailure,onPrebuiltWaitCap} from '../prebuiltPath';import {countStability} from '../analytics/stabilityEvents';
import {lagOn} from '../lagSwitches';import {updateWatch} from '../buildUpdate';import {machineTris} from './machineTris';
import {cove} from './shoreHills/gate';import {palmsCast} from './shoreHills/palmCast';import {shore} from './shoreAll/gate';import {packWeld,packSteps,yieldTask,fetchIslandFile,fetchIslandIndex,type LoadOptions,islandSupport,resolveIslandBase,loadManifest,streamPacks,resilientPacks,gunzipExact,cachedPackBytes,choosePackPath,pruneIslandCaches,prefetchMeter,prefetchIsland,holdPrefetch,releasePrefetch,abortPrefetch,type ConnInfo,PrebuiltUnavailable,type IslandManifest,type Pack,type PackStream,wholeManifest,type PackChunk} from './islandPacks';
import {beginAreaResidency,CALM_MS,areaPolicy,areaViewer,areaStats,packDistance,KEEP_R,FILL_R,type AreaSlotApi} from './areaResidency';/* stadium-fix1: not from './areaPacks' (keeps it concatenated into areaResidency) */
import {chunkToGeometry} from './islandPacksThree';import {gardenOn,raiseBoards} from './garden/gate';
import {snapWanted,startSnapLoad} from './snapLoad';import {dlAfterCritical,dlMark} from './dlArea';
import {applyChunkMeta,CHUNK_PREFIX,type ChunkMetaV1} from './prebuiltMeta';
import type {WorldDataV1} from './prebuiltData';import {townBakeCheck,townBakeOn,setTownBake,setShoreFieldFile} from './townBake';import {uploadOverride,releaseUploadOverride} from '../graphics/uploadBudget';
import {beginStaticShadowBatches,planStaticShadowBatches} from '../graphics/staticShadowBatches';
import {beginFishingBackdrop,planFishingBackdrop,backdropSources,backdropSourceInfo,setSharedBackdrop,createLazyBackdrop,primeBackdropColors,type BackdropSourceInfo,type FishingBackdrop} from '../graphics/fishingBackdrop';
import {freeUploadedNow,isFreed,keepCpu as keepCpuAttr,earlyKeptTris,gpuReadbackOn,freeUploadedAttribute} from '../graphics/geometryCopies';import {VENDING_MACHINES} from './vendingCatalog';

/**
 * Pre-built island, STREAMED (Nov 30 2026, integration lane 2; `?prebuilt=1`, comic only, default off; PREBUILT-ISLAND-PLAN.md §4, §5).
 *
 *  1. w:begin  `startPrebuiltManifest()`: current.json → packs/manifest5.json + world-index5.json → chunks-meta + gameplay (gzip, small),
 *     then `streamPacks(m, {maxAlive: 3})` is opened: at most 3 decoded packs (~3 MB each) wait while the builders run.
 *  2. world.ts runs the builders in IMAGE MODE (merged pieces' arrays freed at each step boundary; the geometry-only steps skipped).
 *  3. chunk-merge: `prebuiltSlots(scene, materialByKey)` makes every chunk mesh from its metadata (material by stable key, bounds,
 *     flags, hooks) with an empty geometry, so world.ts's region sets / bore trim / neon see them; `startPrebuiltStream()` then fills
 *     them pack by pack: chunkToGeometry (views on the pack) → applyChunkMeta → static shadow proxies + fishing backdrop take the chunk
 *     → GPU upload (the warm renderer, `setPrebuiltRenderer`) → CPU arrays freed → `release(pack)`. The build waits for the last pack
 *     ("island ready"), so Town only ever takes a complete island.
 *  Any failure (PrebuiltUnavailable, a key / count / consumer error) throws `PrebuiltFallback`: islandWarm.ts disposes the warm scene
 *  and builds the island on the device as before (`pb:fallback <reason>`); prebuilt stays off for the rest of the page.
 */
export class PrebuiltFallback extends Error{readonly reason:string;constructor(reason:string){super('prebuilt fallback: '+reason);this.name='PrebuiltFallback';this.reason=reason;}}
/** 'done' (flipfix, verify B1): this page's pre-built island is built (prebuiltDone); a later build on the page is a device build. */
type Phase='off'|'idle'|'loading'|'ready'|'done'|'failed';
let phase:Phase|null=null,why='';
let manifest:IslandManifest|null=null,meta:ChunkMetaV1[]=[],data:WorldDataV1|null=null,stream:PackStream|null=null,iter:AsyncIterator<Pack>|null=null,first:Promise<IteratorResult<Pack>>|null=null;
let renderer:T.WebGLRenderer|null=null;
const progressFns=new Set<(f:number)=>void>();let progress=0;

/** release-2: the DEFAULT on the comic look (the only baked look) unless lib/prebuiltPath.ts says otherwise (`?prebuilt=0`, the
 *  NEXT_PUBLIC_PREBUILT_DEFAULT=0 kill switch, this browser's failure record / a death in pre-built mode). Read once per page; a
 *  fallback turns it off for good. */
export function prebuiltOn():boolean{
 if(phase===null){let on=false;try{on=prebuiltWanted()&&comicOn()&&typeof fetch==='function';}catch{on=false;}phase=on?'idle':'off';if(!on){setPrebuiltPath('device');if(prebuiltDecision().why==='env')void pruneIslandCaches('');/* kill switch: no old bake left in Cache Storage */{let w='?';try{const d=prebuiltDecision();w=!d.on?d.why+(d.why==='slow'?' '+(prebuiltSlowWhy()??''):''):!comicOn()?'look':'nofetch';}catch{/* keep '?' */}beacon(('pb:off '+w).slice(0,72));/* rc-23: + the speed rule's answer */}/* rc-lag9 Dec 3 2026: a RULE decided against the pre-built island (early slow line, kill switch, died, classic...): one line, so live beacons tell a rule from a failure (pb:fallback) */}}
 return phase!=='off'&&phase!=='failed';
}
export const prebuiltState=()=>phase;
export const prebuiltWhy=()=>why;
/** The island warm-up's renderer: each streamed chunk is uploaded on it, then its CPU arrays go. Null (Node, no WebGL): kept. */
export function setPrebuiltRenderer(r:T.WebGLRenderer|null){renderer=r;}
/** Loading fill: fraction of the packs' bytes fetched (0..1). */
export function onPrebuiltProgress(fn:(f:number)=>void):()=>void{progressFns.add(fn);fn(progress);return()=>progressFns.delete(fn);}
export const prebuiltProgress=()=>progress;

function fail(reason:string,e?:unknown){if(phase==='failed')return;phase='failed';why=reason;setPrebuiltPath('device');recordPrebuiltFailure(reason);try{countStability('pb_fallback');}catch{}let msg='';try{msg=e instanceof Error?(e.message||e.name):e?String(e):'';}catch{}beacon(('pb:fallback '+reason+(msg?' '+msg:'')).slice(0,72));try{console.warn('[prebuilt] fallback:',reason,e??'');}catch{}
 try{void iter?.return?.(undefined);}catch{}streamAbort?.abort();streamAbort=null;manifestAbort?.abort();manifestAbort=null;iter=null;first=null;stream=null;manifest=null;meta=[];data=null;gpuOnly=null;}
/** Turns prebuilt off (a fallback decided elsewhere, e.g. Town took the warm island before the packs were in). */
export function prebuiltFail(reason:string){fail(reason);}
// flip-2 (verify W1): the 120 s wait cap while the packs still load = a counted 'wait-cap' failure (Town then builds on the device)
onPrebuiltWaitCap(r=>{if(phase==='loading'||phase==='ready')fail(r);});

async function gzJson<V>(base:string,entry:{file:string;raw:number},o:LoadOptions={}):Promise<V>{
 if(!entry||typeof entry.file!=='string')throw new PrebuiltUnavailable('version-mismatch','world-index entry');
 const buf=await gunzipExact(await fetchIslandFile(entry.file.startsWith('/')?entry.file:base+entry.file/* packs-stable: /island/p/ */,o),entry.raw,entry.file);return JSON.parse(new TextDecoder().decode(buf)) as V;}
/** flipfix (Dec 1, verify B2 / all-blocked): the manifest step's NETWORK budget (current.json + manifest + world-index + chunks-meta +
 *  gameplay; the slow-network choice's wait for the Play tap is not counted). Past it the island is built on the device. Each file
 *  also has its own bounded tries (MANIFEST_IO: an error answers at once, a hang is cut by the timeout / stall guard). */
export const PB_MANIFEST_MS=12000;
const MANIFEST_IO:LoadOptions={retries:1,timeoutMs:6000,stallMs:4000,backoffMs:300};
let manifestAbort:AbortController|null=null;
/** `p`, or `fallback` after `ms` (a Cache Storage call that never answers). */
function within<V>(p:Promise<V>,ms:number,fallback:V):Promise<V>{return new Promise<V>(res=>{const t=setTimeout(()=>res(fallback),ms);p.then(v=>{clearTimeout(t);res(v);},()=>{clearTimeout(t);res(fallback);});});}

/** The pack stream (nearest first). `order`: only these packs (a restart after a failed attempt: the packs not yet in). */
let streamAbort:AbortController|null=null;
/** flip-2: the manifest the stream swapped to after a pack 404 (packs-stable refresh), else null. */
let swapped:IslandManifest|null=null;
/** pack-place (lag_packfast; `&pp_worker=0` = off for A/B): packs are gunzipped + decoded on a worker pool (islandPackDecode.ts, loaded
 *  on first use); any worker trouble = the main-thread decode as before. */
const packWorkerOn=()=>{if(!packFastOn())return false;try{return new URLSearchParams(urlSearch()).get('pp_worker')!=='0';}catch{return true;}};
let packDecodeMod:Promise<typeof import('./islandPackDecode')|null>|null=null;
const packDecode=async(gz:Uint8Array,raw:number,id:string)=>{const m=await (packDecodeMod??=import('./islandPackDecode').catch(()=>null));return m?m.decodeOffThread(gz,raw,id):null;};
function openPackStream(m:IslandManifest,order?:string[],whole?:IslandManifest):PackStream{
 streamAbort?.abort();const ac=new AbortController();streamAbort=ac;
 const want=order?new Set(order):null,before=want?m.packs.reduce((a,p)=>a+(want.has(p.id)?0:p.bytes),0):0;// a restart: the packs already in count as loaded
 const ahead=packsAhead();
 return streamPacks(m,{...(order?{order}:{}),...(packWorkerOn()?{decode:packDecode}:{}),pruneWith:whole??m,signal:ac.signal,maxAlive:ahead,concurrency:ahead>=FAST_PACKS_AHEAD?6:ahead>3?3:2,timeoutMs:180000,retries:2,backoffMs:500,stallMs:10000,/* flipfix: 2 quick retries per pack (0.5 s, 1 s), a stalled body retried after 10 s; the stream's own watchdogs bound the rest */onRetry:(k,e)=>beacon(`pb:retry ${k} ${e.slice(0,40)}`),/* Nov 30: a phone's pack body stalled and nothing retried for 180 s: no bytes for 15 s of running main thread = retry *//* a phone's main thread is blocked by builder slices for seconds: a short abort timer fires although the network is fine */onProgress:(l)=>{progress=m.bytes?Math.min(1,(before+l)/m.bytes):1;notePackProgress(progress);for(const f of progressFns)try{f(progress);}catch{}}});
}
/** prebuilt-4 (Dec 1 2026): packs alive at once (fetched + decoded, waiting for chunk-merge). `&pb_ahead=<n>` (1-64) sets it for
 *  measurement. Default 3 (prebuilt-3): 8 was tried (the merge idles ~0.45 s on pack reads) but measured 0.5-1 s SLOWER in Chrome 4x
 *  (the extra decodes run during the builders on the same thread) and held ~12 MB more. */
function packsAhead():number{try{const v=Number(new URLSearchParams(urlSearch()).get('pb_ahead'));if(v>=1&&v<=64)return Math.round(v);}catch{/* default */}return flFast()?FAST_PACKS_AHEAD:packWorkerOn()?LEAN_PACKS_AHEAD:3;}
/** load2 (Dec 4 2026, LOAD2-DEC4.md): packfast is ON in the LEAN setting: 3 packs ahead with the worker (real iPhone XS q15-pf-lean x3:
 *  tap->first 7.3 s vs 7.8 s default, ~0.6 s of decode off the main thread, safe; the full 6 ahead + 2 workers gave no faster load and holds
 *  more arrays). The full setting stays reachable: `&pp_workers=2&pb_ahead=6`. */
export const LEAN_PACKS_AHEAD=3;
/** pack-place: with the worker decoding, packs ahead cost no main-thread time (only their arrays, ~2.5 MB each): 6 (WebKit merge -> ready
 *  140-251 -> 118-160 ms, Chrome 4x pipeline wait 58 ms). */
export const WORKER_PACKS_AHEAD=6;
/** prebuilt-2 (Nov 30): a failed or stalled stream is opened again for the packs not yet in, up to STREAM_ATTEMPTS in all; only then
 *  does the island fall back to the device build (never both: the old iterator is closed before the new one opens). */
export const STREAM_ATTEMPTS=3;
/** pb5 (Dec 1): no pack byte at all this long after the stream opened (nothing cached either) = the device build at once, no restarts
 *  (a dead network took ~80 s: 3 attempts x 5 tries). Partial progress keeps the 3 attempts. Worst case Play -> fallback ~13-15 s. */
export const PB_NO_PROGRESS_MS=12000;
/** flipfix (Dec 1, verify F1 / F2): after some progress, no new pack byte for this long (network time) = the device build, no restarts
 *  (a pack that stalls mid-stream held the loading screen ~250 s). */
export const PB_STALL_MS=15000;
/** flipfix: no byte yet and this many refused / reset requests = the device build now (all packs blocked: 25 s -> ~2 s + the build). */
export const PB_FAST_ERRORS=4;
/** flip-2 (verify W1): no pack progress for this long by the wall clock while the page is visible = the device build (the backstop when
 *  main-thread blocks hide a stall from the network-time watchdogs). */
export const PB_WALL_MS=45000;
/** flipfix: the whole stream's network budget: past PB_BUDGET.minMs, give up when the measured rate cannot finish before maxMs. */
export const PB_BUDGET={minMs:30000,maxMs:75000} as const;
/** pb5: longest a warm build behind the title waits for the Play tap / the title prefetch before choosing. */
const CHOOSE_WAIT_MS=60000;
/** pb5: after a device build chosen for a slow network, the prefetch resumes this long after the island is built (frame 0 first). */
const BG_PREFETCH_DELAY_MS=15000;
let bgBase:string|null=null;
/** release-2: the background prefetch after a device build (for the NEXT visit) only on a connection that can afford it: never on
 *  Save-Data / 2g / 3g, and only at >= BG_MIN_MBPS (the Network Information downlink, or what the title prefetch measured); no data = no. */
export const BG_MIN_MBPS=6;
export function bgPrefetchAllowed(conn:ConnInfo|null,meter:{bytes:number;ms:number}=prefetchMeter()):boolean{
 if(conn?.saveData)return false;if(conn?.effectiveType&&/^(slow-2g|2g|3g)$/.test(conn.effectiveType))return false;
 const dl=conn&&typeof conn.downlink==='number'&&conn.downlink>0?conn.downlink:meter.bytes>=262144&&meter.ms>0?meter.bytes*8/(meter.ms*1000):0;
 return dl>=BG_MIN_MBPS;}
const offlineNow=()=>{try{return typeof navigator!=='undefined'&&navigator.onLine===false;}catch{return false;}};
/** pb5: `&pb_choose=0` = always the packs (no slow-network choice at Play). */
function chooseOn():boolean{try{return new URLSearchParams(urlSearch()).get('pb_choose')!=='0';}catch{return true;}}
function connInfo():ConnInfo|null{try{const c=(navigator as unknown as {connection?:ConnInfo}).connection;return c?{effectiveType:c.effectiveType,downlink:c.downlink,saveData:c.saveData,rtt:(c as {rtt?:number}).rtt}:null;}catch{return null;}}
/** Step 1 (w:begin). */
export function startPrebuiltManifest(){
 if(!prebuiltOn()||phase!=='idle')return;
 {const early=chooseOn()?connSaysDevice():null;if(early){beacon(('pb:choose device early '+early).slice(0,72));phase='off';why='slow';setPrebuiltPath('device');try{countStability('pb_choose_device');}catch{}holdPrefetch();abortPrefetch();return;}}
 phase='loading';
 {const sup=islandSupport();beacon('pb:support '+(sup.ok?'ok':sup.reason)+(typeof caches==='undefined'?' nocache':'')+(typeof isSecureContext!=='undefined'&&!isSecureContext?' insecure':''));}
 void (async()=>{
  try{
   const ac=new AbortController();manifestAbort=ac;let spent=0,cap=PB_MANIFEST_MS;const io0={...MANIFEST_IO,signal:ac.signal};
   /* flip-2: a function declaration (a generic arrow broke the tests' TS loaders: cafe-seat, comic-* ...) */
   async function io<V>(f:()=>Promise<V>):Promise<V>{const t0=Date.now();let timer:ReturnType<typeof setTimeout>|undefined;
    const fp=f();fp.catch(()=>{});/* fastload-2 fix (verify 7): the step that loses the race (aborted when the page leaves) never rejects unhandled */
    try{return await Promise.race([fp,new Promise<never>((_,rej)=>{timer=setTimeout(()=>{ac.abort();rej(new PrebuiltUnavailable('fetch-failed',`manifest step over ${cap/1000|0}s`));},Math.max(0,cap-spent));})]);}
    finally{clearTimeout(timer);spent+=Date.now()-t0;}}
   const base=await io(()=>resolveIslandBase('comic',io0));const m=await io(()=>loadManifest(base,io0));beacon('pb:manifest');
   // SPEED-1: the server has answered: silence from now on is a line that broke (a lift, a tunnel). It is waited for as long as the ready-made island saves on
   // this chip (a phone with little memory: as long as its download may take); the phone's own build after 12 s cost a slow one 15 s more
   if(pbAllActive())cap=Math.max(cap,memoryWhyNow()?45000:pbAllAfford(cpuFactor()));
   // pb5 (Dec 1): a slow first visit builds on the device THIS time (the download would cost more than the packs save); the title
   // prefetch goes on in the background (low priority, download only: nothing is decoded) so the next visit reads the cache.
   // A clear answer (mostly cached, or the Network Information API: Save-Data / 2g / 3g / downlink) is taken at once, also by a warm
   // build behind the title (its head start matters: measured Fast 4G, waiting for Play cost the device build 3.6 s). An answer that
   // rests on the title prefetch's measured throughput (Safari: no API) or on no data waits, idle, while that prefetch runs and Play
   // is not tapped (at most CHOOSE_WAIT_MS). No title (a resume): at once.
   if(chooseOn()){const t0=Date.now(),conn=connInfo();let cached=0;const decide=async()=>{cached=await within(cachedPackBytes(m),3000,0);const all=pbAllActive();return choosePackPath({total:m.bytes,cached,conn,meter:prefetchMeter(),memory:memoryWhyNow(),area:!!m.full,all,cpu:all?cpuFactor():null,line:lineMbps(),turn:lineTurn()});};
    let c=await decide();
    while(!c.sure&&(phase as Phase)==='loading'&&!playTapped()&&packPrefetchState()==='requested'&&Date.now()-t0<CHOOSE_WAIT_MS){await new Promise(r=>setTimeout(r,500));c=await decide();}
    if((phase as Phase)!=='loading')return;
    if(!c.packs){beacon(('pb:choose device '+(c.reason.startsWith('very-slow')?'':'slow ')+c.reason).slice(0,72));phase='off';why='slow';setPrebuiltPath('device',true);try{countStability('pb_choose_device');}catch{}
     // the prefetch (running or not) waits until the device build is done (prebuiltDone + BG_PREFETCH_DELAY_MS): no shared bandwidth
     holdPrefetch();abortPrefetch();/* release-2: the request in flight too, at once (FIRST-VISIT-BYTES-DEC1 finding A) */
     bgBase=bgPrefetchAllowed(conn)?base:null;if(!bgBase)beacon('pb:bg-prefetch off');return;}
    beacon(('pb:choose packs '+c.reason+' c'+Math.round(100*cached/Math.max(1,m.bytes))).slice(0,72));}
   const idx=await io(async()=>{let b:Uint8Array;try{b=await fetchIslandIndex(m.base,io0);}catch(e){if(e instanceof PrebuiltUnavailable&&e.reason==='aborted')throw e;throw new PrebuiltUnavailable('no-manifest','world-index');}
    return JSON.parse(new TextDecoder().decode(b)) as {files:Record<string,{file:string;raw:number}>};});
   if(!idx||!idx.files)throw new PrebuiltUnavailable('version-mismatch','world-index');
   // snap-load (P2b, `&pb_snap=1`, default off): the snapshot files start beside chunks-meta / gameplay (snapLoad.ts; world.ts waits
   // for them at the static region, bounded by their watchdog; any failure there = today's image mode, counted as 'snap')
   if(snapWanted())startSnapLoad(m.base,idx.files,io0);
   // town-bake (pb_town, lib/town/townBake.ts): the optional `town` block + `town-shore` planes; a failure only means today's computation
   const town=townBakeOn(),url=(f:string)=>f.startsWith('/')?f:m.base+f,ts=idx.files['town-shore'] as {file:string;raw:number;sha1?:string}|undefined,slow:LoadOptions={retries:1,timeoutMs:15000,stallMs:6000,backoffMs:300};
   const planes=async(o:LoadOptions)=>new Uint8Array(await gunzipExact(await fetchIslandFile(url(ts!.file),o),ts!.raw,ts!.file));let field:(()=>void)|null=null;
   // lag_shore (_recovery-nov20/SHORE-PREBAKE-DEC3.md): the pre-built shore field starts now, beside the packs, never awaited here
   // (lib/graphics/islandShore.ts decodes it in slices behind the cover; missing / failed / wrong = the field computed in slices from the
   // town-shore planes). It must belong to these planes (`src` = their sha1).
   if(town&&lagOn('shore')){const e=idx.files['shore-field'] as {file:string;raw:number;src?:string}|undefined;
    // dl-area (`&lag_dlarea=1`, DARK): the bake that reads this file runs after frame 0, so its 0.8 MB starts once the spawn packs are in
    // (lib/town/dlArea.ts dlAfterCritical: title prefetch done / phase 1 in / frame 0); the consumer awaits the promise (no fallback)
    if(e&&e.src&&e.src===ts?.sha1){const get=()=>fetchIslandFile(url(e.file),slow);
     field=()=>{const t0=Date.now();setShoreFieldFile(dlAfterCritical().then(get)
     .then(b=>gunzipExact(b,e.raw,e.file)).then(b=>{beacon(`shore:file in ${Date.now()-t0}ms`);return new Uint8Array(b);}));};}
    else if(e)beacon('shore:file src');}
   // The planes are only what the field is made from: while the field is on its way they stay where they are (170 KB gzip, 3.4 MB unzipped, of every first
   // visit until Dec 26 2026); townBake.ts asks for them if it does not come.
   const later=!!field&&!townBakeCheck(),townIn=town?(idx.files.town?Promise.all([gzJson<unknown>(m.base,idx.files.town,io0),ts&&!later?planes(io0):null]).catch(()=>null):Promise.resolve(null)):null;
   const [cm,gd,tb]=await io(()=>Promise.all([gzJson<{chunks:ChunkMetaV1[]}>(m.base,idx.files['chunks-meta'],io0),gzJson<WorldDataV1>(m.base,idx.files.gameplay,io0),townIn]));
   if(town)setTownBake(tb?.[0]??null,(idx.files.gameplay as unknown as {sha1?:string}|undefined)?.sha1,tb?.[1]??null,later?()=>planes(slow):null);
   (field as (()=>void)|null)?.();
   if(manifestAbort===ac)manifestAbort=null;
   if(!Array.isArray(cm.chunks)||cm.chunks.some((c,i)=>c.i!==i))throw new PrebuiltUnavailable('version-mismatch','chunks-meta order');
   const keys=new Set(wholeManifest(m).packs.flatMap(p=>p.chunks));/* area-load: a phase-1 view holds only the arrival packs */if(keys.size!==cm.chunks.length||cm.chunks.some(c=>!keys.has(String(c.i))&&!keys.has(c.key)/* packs-stable: v3 packs key chunks by their stable key */))throw new PrebuiltUnavailable('version-mismatch','packs vs meta');
   if((phase as Phase)!=='loading')return;
   manifest=m;meta=cm.chunks;data=gd;beacon('pb:data');
   swapped=null;
   // flip-2: after a swap the stream (and its end-of-stream Cache Storage clean-up) works on the NEW bake: pruning by the old manifest
   // deleted the packs just fetched from the new one; the lazy backdrop reads the new bake's packs too (the old ones are gone)
   stream=resilientPacks(m,(order,mm)=>openPackStream(mm??m,order,mm??m),{refresh:refreshManifest,onSwap:(id,n)=>{swapped=n;beacon('pb:swap '+id);},attempts:STREAM_ATTEMPTS,noProgressMs:PB_NO_PROGRESS_MS,offline:offlineNow,stallMs:PB_STALL_MS,wallMs:PB_WALL_MS,fastErrors:PB_FAST_ERRORS,budget:PB_BUDGET,onRestart:(k,reason,done)=>beacon(`pb:restart ${k}/${STREAM_ATTEMPTS} ${reason} ${done}/${m.packs.length}`)});
   iter=stream[Symbol.asyncIterator]();const f0=first=iter.next();
   // flipfix: the first pack failing while the builders still run (all packs refused / hung) is the device build NOW (world.ts bails at
   // the next slice), not at chunk-merge, where the stream's consumer would first have seen it
   f0.catch(e=>{if(!streaming&&first===f0&&(phase as Phase)==='ready')fail(e instanceof PrebuiltUnavailable?e.reason:'stream',e);});// opens the pump: the nearest packs download during the builders
   phase='ready';setPrebuiltPath('packs');// release-2: decided before any builder runs (world.ts waits at w:begin)
  }catch(e){fail(e instanceof PrebuiltUnavailable?e.reason:'manifest',e);}
 })();
}
export const prebuiltManifestWaiting=()=>phase==='loading';
export const prebuiltManifestReady=()=>phase==='ready';
/** The baked gameplay data (applyWorldData), once the manifest step is done. */
export const prebuiltWorldData=()=>data;
/**
 * kick-react3 (the dress props' memory job): chunks whose position only comic dressing props animate (spec.dress) and nothing else
 * (island props, gashapon swap). With GPU readback (geometryCopies gpuReadbackOn) their position keeps its attribute OBJECT (spec
 * identity, area-load refills) but not its CPU array: freed after each upload; propReactions reads the hit prop's run back from the GPU.
 * Empty (= keep everything, as before) until the world data is in.
 */
let gpuOnly:Set<string>|null=null,swapKeys:Set<string>|null=null;
function gpuOnlyKeys():ReadonlySet<string>{
 if(gpuOnly)return gpuOnly;if(!data||!gpuReadbackOn())return new Set();
 const dress=new Set<string>(),other=new Set<string>(),key=(r:unknown)=>(r as {c?:string}).c;
 for(const sp of data.propSpecs as unknown as {dress?:boolean;parts:{r:unknown}[]}[])for(const p of sp.parts){const c=key(p.r);if(c)(sp.dress?dress:other).add(c);}
 swapKeys=new Set();for(const [,runs] of data.gashapon)for(const r of runs){const c=key(r.r);if(c){other.add(c);swapKeys.add(c);}}
 gpuOnly=new Set([...dress].filter(k=>!other.has(k)));return gpuOnly;}
/** After an upload: drop the CPU array of each GPU-only position (first fill and area-load refills alike). */
function freeGpuOnly(meshes:readonly T.Mesh[]){for(const m of meshes)if(m.geometry.userData.gpuPos){const pos=m.geometry.getAttribute('position');if(pos)freeUploadedAttribute(pos as T.BufferAttribute,'prop-gpu:'+m.name);}}
/**
 * PLAY (Dec 27 2026): the other kept positions, for the island's own kicked things (a lamp, a palm, a bench): `fn` (propReactions.thin) takes
 * their own corners out and lets the piece's array go. It gets the pieces that are in now and each one that arrives later, always after its upload.
 * Not the pieces with a capsule machine (swapKeys): the swap folds the machine in the array itself.
 */
let ownRuns:((list:T.BufferAttribute[])=>void)|null=null;
const ownRunsOf=(list:readonly T.Object3D[])=>{const out:T.BufferAttribute[]=[];for(const o of list){const g=(o as T.Mesh).geometry as T.BufferGeometry|undefined;if(g?.userData.ownRuns)out.push(g.getAttribute('position') as T.BufferAttribute);}return out;};
export function onOwnRuns(scene:T.Scene,fn:(list:T.BufferAttribute[])=>void):()=>void{ownRuns=fn;fn(ownRunsOf(scene.children));return ()=>{if(ownRuns===fn)ownRuns=null;};}

/**
 * Image mode: frees a geometry's arrays (bounding box / sphere computed first; counts, types and item sizes kept, so the batching
 * pass still keys and counts the piece). Returns the bytes freed. Node poison test (tests/prebuilt-image.cjs): `globalThis.
 * __imgPoison` makes the freed arrays throw on any element read, so a builder or handle that still reads them is caught.
 */
export function freeGeometryArrays(g:T.BufferGeometry):number{
 if(!g.boundingBox)g.computeBoundingBox();if(!g.boundingSphere)g.computeBoundingSphere();
 let bytes=0;const poison=(globalThis as unknown as {__imgPoison?:(a:ArrayLike<number>,name:string)=>ArrayLike<number>}).__imgPoison;
 const free=(a:T.BufferAttribute|null|undefined,name:string)=>{if(!a||!(a as T.BufferAttribute).isBufferAttribute||!a.array||!a.array.length)return;bytes+=a.array.byteLength;
  const empty=new (a.array.constructor as new(n:number)=>T.TypedArray)(0);(a as {array:T.TypedArray}).array=(poison?poison(empty,name+' '+(g.name||g.type)):empty) as T.TypedArray;};
 for(const k in g.attributes)free(g.attributes[k] as T.BufferAttribute,k);free(g.index,'index');
 g.userData.imgFreed=true;return bytes;
}

// ---- slots + stream ---------------------------------------------------------------------------------------------------------------
type Slot={mesh:T.Mesh;meta:ChunkMetaV1;neon:boolean;keepCpu:boolean;filled:boolean};
let slots:Slot[]=[],streamDone:Promise<void>|null=null,streaming=false,shadowB:ReturnType<typeof beginStaticShadowBatches>|null=null;
const placeholder=(m:ChunkMetaV1,pos?:T.BufferAttribute|null)=>{const g=new T.BufferGeometry();g.name='island-pack-slot';
 // area-load: a keepCpu slot (prop reactions / gashapon hold its POSITION attribute object: prebuiltData 'final') keeps that object while
 // empty (no data, count 0) and gets the arrived data moved into it (fillSlot), so the holders see the chunk when it is resident
 if(pos){pos.array=new Float32Array(0);(pos as {count:number}).count=0;g.setAttribute('position',pos);}
 g.boundingSphere=new T.Sphere(new T.Vector3(m.sphere[0],m.sphere[1],m.sphere[2]),m.sphere[3]);g.boundingBox=new T.Box3(new T.Vector3(m.box[0],m.box[1],m.box[2]),new T.Vector3(m.box[3],m.box[4],m.box[5]));return g;};
/** The empty slot: name, userData and flags as applyChunkMeta sets them (the hooks are bound when the geometry arrives). */
function slotMeta(mesh:T.Mesh,m:ChunkMetaV1){mesh.name=CHUNK_PREFIX+m.key;mesh.userData.mergeIndex=m.i;mesh.userData.pieces={starts:m.pieces.starts,kinds:m.pieces.kinds};if(m.shadowCount!==undefined)mesh.userData.shadowCount=m.shadowCount;
 mesh.castShadow=m.cast||palmsCast(m.pieces.kinds,m.shadowCount);mesh.receiveShadow=m.recv;mesh.matrixAutoUpdate=m.flags.mAuto;mesh.matrixWorldAutoUpdate=m.flags.mwAuto;mesh.visible=m.flags.vis;mesh.frustumCulled=m.flags.fc;mesh.renderOrder=m.flags.ro;}
/**
 * chunk-merge in image mode: one mesh per baked chunk (mergeIndex order), material found by stable chunk key, added to `scene`.
 * Throws PrebuiltFallback when a chunk's key has no material on this device (the bake does not fit this build).
 */
export function prebuiltSlots(scene:T.Scene,materialByKey:ReadonlyMap<string,T.Material>,materialByMatKey:ReadonlyMap<string,T.Material>):{mesh:T.Mesh;neon:boolean}[]{
 // flipfix (verify B1): never throw without failing first: a throw that leaves the phase 'ready' made islandWarm rebuild into the same throw
 if(phase!=='ready'||!meta.length){fail('not-ready');throw new PrebuiltFallback('not-ready');}
 // A chunk whose batch did not form on the device (its pieces come only from a step image mode skips) takes its material by key.
 const have=new Set(meta.map(m=>m.key)),mats=new Set(meta.map(m=>m.key.split(':').slice(2,m.key.endsWith(':cd')?-2:-1).join(':'))),/* folded (world.ts, Dec 29 2026): the bake put this no-shadow batch behind its casting twin; here the twin did not form, so the batch kept its own key: nothing is missing */folded=(k:string)=>k.endsWith(':false')&&have.has(k.slice(0,-5)+'true')||shore()!==null&&mats.has(k.split(':').slice(2,-1).join(':'))/* ?shore=1: a stone or a tuft at a plant's foot (grounding.ts). The page measures that foot from the plant's box, its points are freed, so a few lie in another cell than in the bake, and on the bare west coast such a cell has no batch to join. What is drawn is the bake's */,extra=[...materialByKey.keys()].filter(k=>!have.has(k)&&!folded(k)),mat=(m:ChunkMetaV1)=>materialByKey.get(m.key)??materialByMatKey.get(m.mat);
 const missing=meta.filter(m=>!mat(m));
 if(missing.length||extra.length){try{console.warn('[prebuilt] keys: missing',missing.map(m=>m.key).slice(0,3),'extra',extra.slice(0,3));}catch{}beacon(`pb:keys missing${missing.length} extra${extra.length}`);fail('keys');throw new PrebuiltFallback('keys');}
 if(materialByKey.size!==meta.length)beacon(`pb:keys by-material ${meta.length-materialByKey.size}`);
 slots=meta.map(m=>{const mesh=new T.Mesh(placeholder(m),mat(m)!);slotMeta(mesh,m);scene.add(mesh);return {mesh,meta:m,neon:!!m.neon,keepCpu:!!m.keepCpu,filled:false};});
 return slots.map(s=>({mesh:s.mesh,neon:s.neon}));
}
/** Upload one pack's meshes on the warm renderer (geometry buffers only: a colour-less override draw into a 1 px target). */
let up:{holder:T.Scene;target:T.WebGLRenderTarget;cam:T.OrthographicCamera}|null=null;
function ensureUp(){if(!up){const holder=new T.Scene();holder.matrixWorldAutoUpdate=false;holder.overrideMaterial=uploadOverride();up={holder,target:new T.WebGLRenderTarget(1,1,{depthBuffer:false}),cam:new T.OrthographicCamera()};}}
/** noblock2 (lag_noblock): the upload draw's one program is issued when the stream starts, so it links while the packs download instead
 *  of blocking the first pack's upload (a 0.4-2.1 s first use on the title, Mac WebKit). Same key as the draw: the override material,
 *  a position-only geometry, the 1 px target bound. */
function preissueUpload(){const r=renderer;if(!r||!noBlockFor(r))return;try{ensureUp();const u=up!;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
 const sc=new T.Scene(),m=new T.Mesh(g,u.holder.overrideMaterial as T.Material);sc.add(m);const prev=r.getRenderTarget();try{r.setRenderTarget(u.target);r.compile(sc,u.cam);}finally{r.setRenderTarget(prev);}sc.remove(m);g.dispose();}catch{/* the first upload links it as before */}}
function upload(meshes:T.Mesh[]):boolean{
 const r=renderer;if(!r)return false;
 ensureUp();if(!up)return false;
 const saved=meshes.map(m=>({v:m.visible,f:m.frustumCulled,b:m.onBeforeRender}));const prev=r.getRenderTarget(),sh=r.shadowMap.enabled,ac=r.autoClear;
 for(const m of meshes){m.visible=true;m.frustumCulled=false;m.onBeforeRender=()=>{};}
 (up.holder as unknown as {children:T.Object3D[]}).children=meshes;
 try{r.shadowMap.enabled=false;r.autoClear=false;r.setRenderTarget(up.target);r.render(up.holder,up.cam);}
 finally{(up.holder as unknown as {children:T.Object3D[]}).children=[];r.setRenderTarget(prev);r.shadowMap.enabled=sh;r.autoClear=ac;meshes.forEach((m,i)=>{m.visible=saved[i].v;m.frustumCulled=saved[i].f;m.onBeforeRender=saved[i].b;});}
 return true;}
const tick=yieldTask;// prebuilt-5: a MessageChannel task (islandPacks.ts yieldTask), not a clamped setTimeout(0)
/** flipfix (Dec 1 2026, verify V1: the plaza machine's close-up lost its red base trim in pre-built mode). The vending close-up's occluder
 *  pass (lib/graphics/vendingMachines.ts clearView) reads the triangles of the chunks near a machine to lift its camera over a merged
 *  bench / kerb; on the device build its onBeforeFree reader keeps those triangles before the chunk arrays are freed, but the streamed
 *  chunks are freed DURING the build, before the machines (and that reader) exist, so it saw no blocker (lift 0 instead of 0.1 m).
 *  Keep, before the free, each chunk's local-space triangles within MACHINE_KEEP_M of any machine (geometryCopies earlyKeptTris; the
 *  reader's own zones are the close-up wedges, all inside this box). */
const MACHINE_KEEP_M=14,machineBoxes:T.Box3[]=[];
/** pack-place: lag_packfast read once per page (the stream's hot loops ask per chunk). */
let packFastQ:boolean|null=null;const packFastOn=()=>packFastQ??=lagOn('packfast');
export function keepMachineTris(meshes:T.Mesh[]){const t0=performance.now();try{keepMachineTrisIn(meshes);}finally{packSteps.machine+=performance.now()-t0;}}
function keepMachineTrisIn(meshes:T.Mesh[]){
 if(!machineBoxes.length)for(const m of VENDING_MACHINES)machineBoxes.push(new T.Box3(new T.Vector3(m.x-MACHINE_KEEP_M,m.y-2,m.z-MACHINE_KEEP_M),new T.Vector3(m.x+MACHINE_KEEP_M,m.y+9,m.z+MACHINE_KEEP_M)));
 const bb=new T.Box3();
 for(const mesh of meshes){const g=mesh.geometry,pos=g.getAttribute('position') as T.BufferAttribute|undefined,idx=g.index;if(!pos||earlyKeptTris.has(g)||isFreed(pos))continue;
  if(!g.boundingBox)g.computeBoundingBox();bb.copy(g.boundingBox!).applyMatrix4(mesh.matrixWorld);const near=machineBoxes.filter(z=>z.intersectsBox(bb));if(!near.length)continue;
  const out=machineTris(pos,idx,mesh.matrixWorld,near,packFastOn());if(out)earlyKeptTris.set(g,out);}
}
/** `&pblazy=0`: the backdrop built during the stream as before (A/B). */
const lazyBackdropOn=()=>{try{return new URLSearchParams(urlSearch()).get('pblazy')!=='0';}catch{return true;}};
/**
 * The streamed island's fishing backdrop, LAZY (fishingBackdrop.ts createLazyBackdrop): nothing at load; at a fishing session's first
 * focused frame the packs that hold a backdrop source are read again (HTTP cache / Cache Storage: no download on a warm cache), one
 * at a time, each chunk handed to the writer as a throwaway mesh (the slot's material, name and userData; views on the pack), then the
 * pack is dropped. The texture averages are taken NOW (the textures' pixels may be released later).
 */
function lazyPrebuiltBackdrop(scene:T.Scene,m:IslandManifest,meshes:T.Mesh[],infos:(BackdropSourceInfo|null)[],keys?:string[]){
 primeBackdropColors(new Set(meshes.map(x=>x.material as T.Material)));
 const need=new Set<string>();infos.forEach((b,i)=>{if(b){need.add(String(i));const k=keys?.[i];if(k)need.add(k);}});const keyIdx=new Map((keys??[]).map((k,i)=>[k,i] as [string,number]));
 const order=m.packs.filter(p=>p.chunks.some(c=>need.has(c))).map(p=>p.id),inOrder=new Set(order);
 let extras:T.Mesh[]=[];
 return createLazyBackdrop(scene,()=>{extras=backdropSources(scene).extras;return planFishingBackdrop([...infos,...extras.map((e,k)=>backdropSourceInfo(e,'extra:'+k))]);},
  async(add,signal)=>{
   extras.forEach((e,k)=>add(e,'extra:'+k));
   const st=resilientPacks(m,o=>streamPacks(m,{order:o?o.filter(id=>inOrder.has(id)):order,signal,maxAlive:2,concurrency:1,retries:2,stallMs:15000,timeoutMs:60000}),{attempts:2,signal,noProgressMs:PB_NO_PROGRESS_MS,stallMs:PB_STALL_MS,wallMs:PB_WALL_MS,fastErrors:PB_FAST_ERRORS});/* flipfix: the same watchdogs as the island stream */
   for await(const pack of st){
    for(const c of pack.chunks){if(!need.has(c.key))continue;const i=keyIdx.get(c.key)??Number(c.key),src=meshes[i];
     const tmp=new T.Mesh(chunkToGeometry(c),src.material as T.Material);tmp.name=src.name;tmp.userData=src.userData;add(tmp,i);}
    st.release(pack.id);await tick();if(signal.aborted)return;}
  },
  {onBuilt:(ms,b)=>beacon(`pb:backdrop ${ms}ms v${(b.vertices/1e6).toFixed(2)}M`),onFail:e=>{beacon(('pb:backdrop-fail '+String((e as Error)?.message??e)).slice(0,72));try{console.warn('[prebuilt] backdrop:',e);}catch{}}});
}
/** area-load: the slot's layer mask when filled (an EMPTY slot has mask 0: never drawn, never in the shadow pass; `visible` is never
 *  touched: scrollingShadowCache hashes visibility). */
const AREA_MASK='areaMask';
function hideSlot(s:Slot){if(s.mesh.userData[AREA_MASK]===undefined)s.mesh.userData[AREA_MASK]=s.mesh.layers.mask;s.mesh.layers.mask=0;}
function showSlot(s:Slot){const k=s.mesh.userData[AREA_MASK];if(typeof k==='number')s.mesh.layers.mask=k;}
const arrBytesOf=(c:PackChunk)=>{let n=c.index?.array.byteLength??0;for(const k in c.attributes)n+=c.attributes[k].array.byteLength;return n;};
/** One chunk into its slot (the stream's per-chunk body; phase 2 uses it too). Returns the new geometry. */
function fillSlot(s:Slot,c:PackChunk,sp:{addChunk(m:T.Mesh):boolean}|null,fp:{addChunk(m:T.Mesh):void}|null):T.BufferGeometry{
 let g=chunkToGeometry(c,s.meta),meta=s.meta;const old=s.mesh.geometry;
 if(gardenOn()){const p=c.attributes.position;if(p)raiseBoards(g.getAttribute('position') as T.BufferAttribute|undefined,c.box,p.array,T.DataUtils,(x,z)=>shore()?.townLift(x,z)??0);}/* ?garden=1: the name boards over its gate and the greenhouse's door hang higher */
 {const C=shore()?null/* ?shore=1: its own bake holds all of it */:cove();if(C){s.mesh.updateMatrixWorld(true);const r=C.liftChunk(T,g,s.mesh.matrixWorld,meta);if(r){g=r.geometry;meta=r.meta;}}}/* ?cove=1: the pieces of the south beach follow its bank, before anybody holds on to their lists */
 // area-load: move the data into the slot's kept position attribute object (see placeholder)
 const kept=old.userData.areaPos as T.BufferAttribute|undefined,np=g.getAttribute('position') as T.BufferAttribute|undefined;
 if(kept&&np&&!(np as unknown as {isInterleavedBufferAttribute?:boolean}).isInterleavedBufferAttribute){kept.array=np.array;(kept as {count:number}).count=np.count;kept.itemSize=np.itemSize;kept.normalized=np.normalized;kept.needsUpdate=true;g.setAttribute('position',kept);}
 s.mesh.geometry=g;applyChunkMeta(s.mesh,meta);old.dispose();showSlot(s);
 if(!g.getAttribute('uv')){const m=s.mesh.material as T.Material&{defaultAttributeValues?:Record<string,number[]>};m.defaultAttributeValues??={};m.defaultAttributeValues.uv??=[0,0];}// the uv the bake dropped (all zero)
 // prop reactions / gashapon swap read only the POSITION of these chunks (on the device createPropReactions keepCpu's just that
 // attribute and the rest is freed: measured Nov 30, whole-geometry keep held 103 MB vs 6 MB); the arcade neon rewrite reads all.
 if(s.neon)g.userData.keepCpu=true;else if(s.keepCpu){const pos=g.getAttribute('position');if(pos){if(gpuOnlyKeys().has(s.meta.key))g.userData.gpuPos=true;else{keepCpuAttr(pos as T.BufferAttribute);if(swapKeys&&!swapKeys.has(s.meta.key))g.userData.ownRuns=true;}g.userData.areaPos=pos;}}
 s.mesh.updateMatrixWorld(true);if(sp){const t=performance.now();sp.addChunk(s.mesh);packSteps.shadow+=performance.now()-t;packSteps.geom-=performance.now()-t;}fp?.addChunk(s.mesh);s.filled=true;return g;
}
/** Copies out every array still held that is a VIEW into a pack's decoded buffer (one survivor keeps the whole pack alive). */
function unview(meshes:T.Mesh[]){for(const m of meshes){const g=m.geometry;for(const a of [...Object.values(g.attributes),g.index] as (T.BufferAttribute|null)[]){if(!a||isFreed(a))continue;const arr=a.array as T.TypedArray|undefined;
 if(a&&arr&&arr.length&&arr.buffer.byteLength>arr.byteLength)(a as {array:T.TypedArray}).array=arr.slice();}}}
/** area-load (`&pb_area=1`): the slot API phase 2 / residency (areaResidency.ts) works through. Holds its own slot list (prebuiltDone
 *  drops this module's) and the renderer (the warm renderer becomes Town's; islandWarm clears ours after the build). */
function areaSlotApi(list:Slot[],r:T.WebGLRenderer|null):AreaSlotApi{
 const byKey=new Map(list.map(s=>[s.meta.key,s]));let batch:T.Mesh[]=[];
 const spheres=new Map(list.map(s=>[s.meta.key,s.meta.sphere as unknown as [number,number,number,number]]));
 return {spheres,filled:k=>!!byKey.get(k)?.filled,gone(){void updateWatch()?.check(true);}/* area-net (Dec 22 2026): a 404 = a newer release: "New update ready. Tap to refresh." */,
  fill(c){const s=byKey.get(c.key);if(!s||s.filled)return -1;const n=arrBytesOf(c);fillSlot(s,c,null,null);batch.push(s.mesh);return n;},
  flush(){const meshes=batch;batch=[];if(!meshes.length)return;keepMachineTris(meshes);const prev=renderer;renderer=r;
   try{if(upload(meshes)){freeUploadedNow(meshes.filter(m=>!m.geometry.userData.keepCpu));freeGpuOnly(meshes);ownRuns?.(ownRunsOf(meshes));}}catch{/* a lost context: drawn (uploaded) at first use */}finally{renderer=prev;}
   unview(meshes);},
  release(k){const s=byKey.get(k);if(!s||!s.filled)return 0;const old=s.mesh.geometry;let n=old.index?.count?(old.index.array.byteLength):0;for(const a in old.attributes)n+=(old.attributes[a] as T.BufferAttribute).count*(old.attributes[a] as T.BufferAttribute).itemSize*4;
   const kept=old.userData.areaPos as T.BufferAttribute|undefined;const ph=placeholder(s.meta,kept??null);if(kept)ph.userData.areaPos=kept;
   s.mesh.geometry=ph;hideSlot(s);s.filled=false;old.dispose();return n;}};
}
/**
 * Fills the slots pack by pack (nearest the spawn first). `coarse`: phone → static shadow proxies are fed (today's `enabled` test).
 * `keepCpu` (tests): never free. Resolves when every chunk is in; rejects with PrebuiltFallback.
 */
export function startPrebuiltStream(scene:T.Scene,{coarse=false,keepCpu=false}:{coarse?:boolean;keepCpu?:boolean}={}):Promise<void>{
 if(streamDone)return streamDone;
 streaming=true;const t0=performance.now();preissueUpload();
 streamDone=(async()=>{
  try{
   if(!iter||!first||!stream)throw new PrebuiltFallback('no-stream');
   const area=!!manifest?.full,inP1=new Set(manifest!.packs.flatMap(p=>p.chunks));
   // area-load: empty slots until their pack arrives (mask 0); a keepCpu slot keeps its position attribute object (placeholder)
   if(area)for(const s of slots){if(s.keepCpu&&!s.neon&&!inP1.has(s.meta.key)){const pos=new T.BufferAttribute(new Float32Array(0),3),old=s.mesh.geometry;s.mesh.geometry=placeholder(s.meta,pos);s.mesh.geometry.userData.areaPos=pos;old.dispose();}if(!inP1.has(s.meta.key))hideSlot(s);}
   // area-load: the static shadow proxies batch the phase-1 chunks only (a later chunk casts its own shadow; the sun's box is +-35 m)
   const sp=coarse?beginStaticShadowBatches(planStaticShadowBatches(meta.map(c=>!area||inP1.has(c.key)?(c as unknown as {shadow:never}).shadow:null)),packFastOn()):null;
   // prebuilt-2: the fishing backdrop is LAZY (built from the packs at the first fishing session, released after): `&pblazy=0` = the
   // Nov 30 build during the stream (held all session, ~180 MB of CPU arrays).
   const lazyBd=lazyBackdropOn(),m0=manifest!;
   const {extras}=lazyBd?{extras:[] as T.Mesh[]}:backdropSources(scene);
   const fp=lazyBd?null:beginFishingBackdrop(scene,planFishingBackdrop([...meta.map(c=>(c as unknown as {backdrop:never}).backdrop),...extras.map((m,k)=>backdropSourceInfo(m,'extra:'+k))]));
   extras.forEach((m,k)=>fp!.addChunk(m,'extra:'+k));
   let r=await first;first=null;let n=0,k=0,freed=0;
   while(!r.done){const pack=r.value,meshes:T.Mesh[]=[];
    let ts=performance.now();const lap=(k:string)=>{const t=performance.now();packSteps[k]+=t-ts;ts=t;};
    for(const c of pack.chunks){const s=slotOf(c.key);if(!s||s.filled)throw new PrebuiltFallback('chunk '+c.key);
     if(c.count!==(s.meta as unknown as {count?:number}).count&&(s.meta as unknown as {count?:number}).count!==undefined)throw new PrebuiltFallback('count '+c.key);
     fillSlot(s,c,sp,fp);meshes.push(s.mesh);n++;}
    lap('geom');const m0=packSteps.machine;
    if(!keepCpu)keepMachineTris(meshes);
    if(!keepCpu&&upload(meshes)){freed+=freeUploadedNow(meshes.filter(m=>!m.geometry.userData.keepCpu));freeGpuOnly(meshes);}
    lap('upload');packSteps.upload-=packSteps.machine-m0;
    // Every array still held (keepCpu chunks, small / skipped attributes) is a VIEW into the pack's whole decoded buffer (~2.4 MB):
    // one survivor would keep the pack alive for the session (measured Nov 30: ~+80 MB steady, renderer). Copy them out.
    if(!keepCpu)unview(meshes);
    lap('unview');
    stream.release(pack.id);const st=stream.stats();beacon(`pb:pack ${k++} gz${(pack.bytes/1048576).toFixed(2)} raw${(pack.raw/1048576).toFixed(1)} alive${st.alive}`);
    await tick();ts=performance.now();r=await iter.next();lap('wait');}
   const want=area?inP1.size:slots.length;if(n!==want)throw new PrebuiltFallback(`chunks ${n}/${want}`);
   // area-load: phase 1 is in (frame 0 may go); phase 2 (the rest, nearest first) starts after the first frame + CALM_MS
   dlMark('phase1');/* dl-area ledger + critical gate (off: nothing) */if(area){const done=new Set((swapped??m0).packs.map(p=>p.id));
    const session=beginAreaResidency(swapped??m0,done,areaSlotApi(slots.slice(),renderer));
    whenInteractive(()=>setTimeout(session.start,CALM_MS));
    {const L=(globalThis as {__fiStadium2Land?:{S2RT:import('./stadium2Land').S2Runtime}|null}).__fiStadium2Land,R=L&&L.S2RT;if(R)void Promise.resolve(R.wait).then(()=>session.install(()=>R.mod?.s2Area({areaPolicy,areaViewer,packDistance,KEEP_R,FILL_R,beacon,areaStats})));}/* stadium-land-b R4 / R8 / L2: lag_stadium2 only (the bowl's lazy chunk: stadium-merge2) */}
   // the lazy fishing backdrop reads its packs itself, from the WHOLE manifest (area-load: not only the arrival set)
   setSharedBackdrop(scene,fp?fp.finish():lazyPrebuiltBackdrop(scene,wholeManifest(swapped??m0),slots.map(x=>x.mesh),meta.map(c=>(c as unknown as {backdrop:BackdropSourceInfo|null}).backdrop??null),meta.map(c=>c.key)) as unknown as FishingBackdrop);shadowB=sp;
   beacon(`pb:chunks ${n}`);{const S=packSteps,r=Math.round;beacon(`pb:steps w${r(S.wait)} d${r(S.decode)} g${r(S.gunzip)} u${r(S.upload)} m${r(S.machine)} s${r(S.shadow)} G${r(S.geom)} v${r(S.unview)} k${S.worker}`);}try{countStability('pb_ok');}catch{}notePacksWarm();beacon(`pb:ready ${Math.round(performance.now()-t0)}ms f${(freed/1048576).toFixed(0)}MB`);
  }catch(e){const reason=e instanceof PrebuiltFallback?e.reason:e instanceof PrebuiltUnavailable?e.reason:'stream';try{if((globalThis as unknown as {__imgPoison?:unknown}).__imgPoison)console.warn((e as Error)?.stack);}catch{}fail(reason,e);throw e instanceof PrebuiltFallback?e:new PrebuiltFallback(reason);}
  finally{void packDecodeMod?.then(m=>m?.stopPackWorkers());streaming=false;iter=null;stream=null;manifest=null;if(up){up.target.dispose();releaseUploadOverride(up.holder.overrideMaterial);up=null;}}
 })();
 streamDone.catch(()=>{});
 return streamDone;
}
export const prebuiltStreaming=()=>streaming;
/** packs-stable: a pack chunk's slot: by stable key (v3 packs), else by merge index (v1 / v2). */
let slotByKey:Map<string,Slot>|null=null;
function slotOf(key:string):Slot|undefined{if(!slotByKey||slotByKey.size!==slots.length)slotByKey=new Map(slots.map(s=>[s.meta.key,s]));return slotByKey.get(key)??slots[Number(key)];}
/** packs-stable: the current manifest again (a pack 404'd mid-load: a new release went out). */
/** packs-stable: the current manifest after a pack 404 (a release went out mid-load). flip-2: bounded like the manifest step (MANIFEST_IO
 *  tries + one PB_MANIFEST_MS cap) and cut by the stream's abort; null on any failure (the stream then falls back). */
async function refreshManifest():Promise<IslandManifest|null>{const ac=new AbortController(),outer=streamAbort?.signal,stop=()=>ac.abort();
 if(outer?.aborted)return null;outer?.addEventListener('abort',stop,{once:true});const t=setTimeout(stop,PB_MANIFEST_MS);
 try{const io={...MANIFEST_IO,signal:ac.signal,fresh:true};return await loadManifest(await resolveIslandBase('comic',io),io);}catch{return null;}
 finally{clearTimeout(t);outer?.removeEventListener('abort',stop);}}
export const prebuiltStreamPromise=()=>streamDone;
/** The stable-key → chunk mesh map (applyWorldData 'final'). */
export function prebuiltChunkMap():Map<string,T.Mesh>{return new Map(slots.map(s=>[s.meta.key,s.mesh]));}
/** Town (Town.tsx static shadow proxies): the incremental proxies fed during the stream, once. */
export function takePrebuiltShadows(){const s=shadowB;shadowB=null;return s;}
/** fastload-2 fix (verify B1): a warm island nobody took was disposed (lib/town/islandWarm.ts): drop every reference this module still
 *  held into it (the static shadow proxies' position copies of the whole island, the slot map's meshes, the machine boxes), and let the
 *  next build on this page use the packs again (they are cached) instead of a device build. Not while a stream still fills its slots. */
export function prebuiltReleaseWarm(){
 shadowB=null;slotByKey=null;machineBoxes.length=0;renderer=null;
 if(streaming)return;packWeld.release?.();slots=[];meta=[];data=null;streamDone=null;if(phase==='done'){phase=null;why='';}
}
/** End of the build: drop this module's references (the meshes stay in the scene). */
export function prebuiltDone(){
 // release-2: after the first frame (game:interactive) + BG_PREFETCH_DELAY_MS + an idle moment, never before (finding A)
 if(bgBase){const base=bgBase;bgBase=null;whenInteractive(()=>setTimeout(()=>{const go=()=>{releasePrefetch();if(!prefetchMeter().running)void prefetchIsland(base).then(r=>beacon(`pb:bg-prefetch ${r.ok?'done':'fail'} ${(r.cached/1048576).toFixed(1)}MB`));};
  const ric=(globalThis as {requestIdleCallback?:(f:()=>void,o?:{timeout:number})=>number}).requestIdleCallback;if(ric)ric(go,{timeout:10000});else go();},BG_PREFETCH_DELAY_MS));}
slots=[];meta=[];data=null;streamDone=null;
 // flipfix (verify B1): the pre-built island is built; a later build on this page (a second Town, a return warm) builds on the device
 if(phase==='ready')phase='done';}
