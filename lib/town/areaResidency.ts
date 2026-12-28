/**
 * area-load (P5b, Dec 1 2026): the island by AREA, near first, phase 2 + residency (`&pb_area=1`, default OFF; AREA-LOAD-HANDOFF.md).
 *
 * State machine (one per page; prebuiltIsland.ts drives the start):
 *   off ── pb_area=1 + areas manifest ──> phase1 (loadManifest returned the arrival view; the stream fills only those packs; frame 0)
 *   phase1 ── frame 0 (game:interactive) + CALM_MS ──> phase2 (fill: packs nearest the player / its future position first)
 *   phase2 ── nothing left to fetch ──> resident (keeps planning: fill at FILL_R + prediction, release past RELEASE_R on low memory)
 * Failures in phase 2 are asked again (area-net below) and are NEVER a fallback or a load failure: the island is already playable.
 * The tab hidden = no new request and no upload (rAF stops; the plan timer skips). Town's frame loop sleeping does not stop it: the
 * plan runs on its own timer and uploads on its own rAF (only while there is something to upload).
 *
 * Three.js-free: the slot work (geometry in / out, upload, free) is prebuiltIsland.ts's, handed in as `AreaSlotApi`.
 */
import {fetchAreaPack,wholeManifest,setAreaView,type IslandManifest,type PackChunk,type Pack} from './islandPacks';
import {AREA_CAM,pickArrival,arrivalView,areaPack,planResidency,packDistance,frustumPlanes,followPose,sphereInFrustum,travelArrivalPoint,packsByRule,KEEP_R,FILL_R,NEAR_BUDGET,type AreaPack} from './areaPacks';
import {beacon} from '../loadBeacon';
import {townShoreReady} from './townBake';
import {isVideoPlaying,subscribeVideoPlayback} from '../videoPlayback';
import {flOn,flFast} from '../fastload';
import {PACE_PHONE,PACE_DESKTOP,paceSliceBytes} from '../graphics/paceBudget';

export type AreaSlotApi={
 /** put one chunk into its slot (geometry, meta hooks, layer mask back); returns the decoded bytes moved, or -1 (no slot / already in) */
 fill(c:PackChunk):number;
 /** upload the slots filled this frame and free their CPU arrays (the existing upload budget path) */
 flush():void;
 /** empty a slot (geometry.dispose + placeholder, layer mask 0); returns the decoded bytes released (0 when it was empty) */
 release(key:string):number;
 filled(key:string):boolean;
 /** chunk bounding spheres by key (chunks-meta) */
 spheres:ReadonlyMap<string,[number,number,number,number]>;
 /** area-net: a pack's file is gone from the server (404: a newer release went out while this page was open) */
 gone?():void;
};
/** Phase 2 waits this long after the first frame (the plan: nothing in the first 3 s). */
export const CALM_MS=3000;
/** Decoded bytes uploaded per frame at most, and the frame time over which nothing is uploaded (at most MAX_SKIPS frames in a row). */
export const FRAME_UPLOAD_BYTES=2*1048576,LATE_FRAME_MS=40,MAX_SKIPS=8;
/** Pack requests at once, the plan timer, the travel hold cap, the wait before a file that is gone (404) is asked for again. */
export const AREA_REQUESTS=2,PLAN_MS=400,TRAVEL_HOLD_MS=6000,RETRY_MIN_MS=1000,RETRY_MAX_MS=30000;
/** area-net (Dec 22 2026, _recovery-nov20/AREA-REFILL-DEC22.md): one shared network state instead of a private wait per pack (1 .. 30 s each:
 *  a 40 s drop left the town empty for up to 29 s after the network was back, with 4 failing requests in the air all the time).
 *  A failure = the network is DOWN (S.downAt) until a pack arrives over it. While it is down: a pack never asked for is asked once (it may be
 *  in Cache Storage), and of those that failed ONE at a time is tried, the one that failed least and is needed most, after a quarter of the
 *  time the drop has lasted (RETRY_MIN_MS .. NET_MAX_MS). The first that arrives ends every wait. 'online', the tab coming back and a jump try at
 *  once. HANG_TICKS plan ticks (10 s) with requests in the air and not one byte = they are dropped and asked again. It all runs
 *  on the plan tick there already was: no timer, no polling, nothing at all to do while everything is loaded. */
export const NET_MAX_MS=8000,HANG_TICKS=25;
/** Train: the known route is ahead along the track; its velocity predicts it TRAIN_LEAD_S seconds ahead. Walking / riding LEAD 4 s. */
export const TRAIN_LEAD_S=8,WALK_LEAD_S=4;
/** Churn fix (Dec 1 night, AREA-LOAD-HANDOFF "Churn"): a pack stays at least MIN_RES_MS after its fill; distance release only while the
 *  resident bytes pass PRESSURE x the budget, past CHURN_RELEASE_R (+ height); at most RELEASE_MAX packs per RELEASE_GAP_MS (an over-budget
 *  overflow past 1.2 x is not rate limited). `&pb_area_churn=0` = the first build's rules (fill 220 / release 260 at once, no floor). */
export const MIN_RES_MS=20000,PRESSURE=.75,CHURN_RELEASE_R=300,RELEASE_MAX=3,RELEASE_GAP_MS=0,ARRIVAL_GUARD_MS=10000;

const q=(k:string)=>{try{return new URLSearchParams((globalThis as unknown as {location?:{search?:string}}).location?.search??'').get(k);}catch{return null;}};
/** `&pb_area_keep=1`: never release (debugging). */
export const areaKeep=()=>q('pb_area_keep')==='1';
export const areaChurnFix=()=>q('pb_area_churn')!=='0';
/** lag_area (smooth-15, Dec 2 2026; lib/lagSwitches.ts, default ON; `&lag_area=0` or `&lag=0` = rc-on): area streaming stays out of the
 *  frames the island draws in. (1) Phase-2 uploads run only in an animation frame right after Town's rendered frame (at the 30 fps cap
 *  that is the spare 60 Hz beat), never in the beat Town is about to draw in; at most AREA_FILL_MS of fills per beat plus their flush
 *  (the GPU upload, which fl_pace's cap does not count) and AREA_BEAT_BYTES; after MAX_SKIPS beats without a spare one a single chunk
 *  goes anyway (fills always finish). (2) While the player flies (AIR_Y m up) or moves faster than FAST_MS m/s, nothing is released
 *  until resident bytes exceed AIR_RELEASE_OVER times the budget, or TRAIN_RELEASE_OVER on rails. This avoids reloading distant
 *  scenery with every turn. Even under pressure, release at most RELEASE_MAX packs per tick through twice the budget. */
export const lagArea=()=>q('lag')!=='0'&&q('lag_area')!=='0';
/** area-refill (Dec 4 2026, AREA-REFILL-DEC4.md). Dec 5 2026: ON: real iPhone XS (Dec 4, 2 pairs of 8-min flights + stands on live
 *  push 11: standing fills / releases 22-24 pairs + ~3 MB per 2 min -> none) and real iPhone 13 Pro Max (Dec 5, push 12: far empties
 *  after a train ride refill by +2 s instead of +30 s; ring / view 0 either way). Was DARK in pushes 11-14. `&lag_arearefill=0` (or
 *  `&lag=0`) = the old push 9 rules. The island-presence waiver arearefill-dark-B was deleted from the gate in the same commit (rc-lag19).
 *  resident packs the player needs now (keep ring round the player and its landing prediction, or in view) are urgent = never released,
 *  and under the budget the nearest packs win (planResidency `evict`: a pack in fill range releases packs further away to fit). */
export const areaRefill=()=>q('lag')!=='0'&&q('lag_arearefill')!=='0';
/** area-ride (Dec 5 2026, AREA-RIDE-DEC5.md; ON since push 16, `&lag_arearide=0` = off; was DARK `&lag_arearide=1`): requests started ONLY on the PLAN_MS tick, AREA_REQUESTS (2) per
 *  tick. A pack arrives + uploads in ~50 ms (cache) so the slots sat idle ~350 of every 400 ms: refill ran at 5 packs/s. After a far ride
 *  (train from south / summit: the low-memory budget released ~25 town packs while the player was 250-500 m away) and a jump home, the keep
 *  ring took 5 s to refill (urgent, not pending, not queued = waiting for the next tick) and the release gate's B (2 s) saw 6 empty chunks.
 *  On: missing URGENT packs (keep ring / view) are requested at once, nearest first, up to URGENT_REQUESTS pending, on a jump (> JUMP_M), on
 *  every finished upload and on each tick (a chain; no release / plan is run for it: urgent packs already ignore the budget in
 *  planResidency, releases stay on the tick), and jump the upload queue (jobs not started yet). Non-urgent fills keep the old pace. */
/* Dec 5 2026 (push 16): ON by default. Real iPhone XS on live push 15, def / ar / ar / def far rides (south / summit train, map travel
 *  back): the "Loading area" pill 5.7-6.0 s -> 3.1-3.2 s, far-ring empties at arrival 17 -> 0, ring / view 0 in every run; the real 13 Pro
 *  Max saw no holes either way. `&lag_arearide=0` (or `&lag=0`) restores the tick-only requests. */
export const areaRide=()=>q('lag')!=='0'&&q('lag_arearide')!=='0';
export const URGENT_REQUESTS=4,JUMP_M=40,STUCK_MS=1000;
export const AREA_FILL_MS=4,AREA_BEAT_BYTES=1048576,AIR_Y=8,FAST_MS=6,AIR_RELEASE_OVER=1.5,TRAIN_RELEASE_OVER=1.3;
/** Low-memory residency (release past RELEASE_R, NEAR budget): touch devices (every iPhone / iPad, Android phones); desktop keeps all.
 *  `&pb_area_release=1|0` forces it. */
export function areaLowMemory():boolean{
 const f=q('pb_area_release');if(f==='1')return true;if(f==='0')return false;
 try{if(typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches)return true;}catch{/* below */}
 /* P6 (Dec 2 2026, pb_all: desktops take the packs too): a small-memory laptop / Chromebook (deviceMemory <= 4, Chrome-family only) gets the phone budget */
 try{const dm=(navigator as unknown as {deviceMemory?:number}).deviceMemory;return typeof dm==='number'&&dm>0&&dm<=4;}catch{return false;}
}

// the phase-1 manifest view (islandPacks.ts loadManifest applies it when pb_area=1): arrival set of where the player appears
/* rc-27: the short FILL_R rule (lastspot2) only where the residency is low-memory (phones never fetch view tiles past FILL_R); a
   desktop keeps the whole camera reach (500 m, live's rule): its phase 2 caches the whole island, and the short set left 2 empty view
   cells at a Summit resume's first frame (filled from cache 2.3 s later: the town below popped in) */
setAreaView((m,at)=>{const a=pickArrival(m,at.x,at.z,areaLowMemory()?{}:{far:AREA_CAM.far});return arrivalView(m,a.packs,a.name) as IslandManifest;});

type Phase='off'|'phase1'|'phase2'|'resident';
/** measurement read-out (release toolkit / area harness): `window.__fiArea()` = areaStats(). */
try{(globalThis as unknown as {__fiArea?:unknown}).__fiArea=()=>areaStats();}catch{/* frozen global */}
/** area-refill read-out (island-presence `__ipEmpty`): for chunk keys whose slot is empty, their pack's planner state. */
try{(globalThis as unknown as {__fiAreaWhy?:unknown}).__fiAreaWhy=(keys:string[])=>areaWhy(keys);}catch{/* frozen global */}
/** area-ride read-out: the planner's event log (ring of LOG_MAX: [ms, kind, text]); `__fiAreaLog(sinceMs)`. Events only (fetch start / got /
 *  uploaded / release / jump / pause), plus a tick line when the urgent-but-waiting set changes: no per-frame cost. */
try{(globalThis as unknown as {__fiAreaLog?:unknown}).__fiAreaLog=(since=0)=>S.log.filter(e=>e[0]>=since);}catch{/* frozen global */}
const LOG_MAX=400;
function alog(kind:string,txt:string){S.log.push([Math.round(now()),kind,txt]);if(S.log.length>LOG_MAX)S.log.splice(0,S.log.length-LOG_MAX);}
type Hold={packs:Set<string>;all:Set<string>;until:number;commit:()=>void;name:string;t0:number};
const emptySession=()=>({phase:'off' as Phase,disposePolicy:null as null|(()=>void),m:null as IslandManifest|null,api:null as AreaSlotApi|null,packs:[] as (AreaPack&{arr?:number})[],byId:new Map<string,{id:string;chunks:string[];arr?:number;bytes:number}>(),
 resident:new Set<string>(),pending:new Set<string>(),fails:new Map<string,{n:number;at:number}>(),
 queue:[] as {pack:string;chunks:PackChunk[];k:number;done?:()=>void}[],px:NaN,pz:NaN,py:0,vx:0,vz:0,lt:0,train:false,
 viewers:new Map<string,{x:number;z:number;r:number}>(),holds:[] as Hold[],popLog:[] as [string,string,number,number][],guard:{packs:new Set<string>(),until:0},shore:null as null|(()=>void),
 timer:null as ReturnType<typeof setInterval>|null,unsub:null as null|(()=>void),paused:false,raf:0,lastRaf:0,skips:0,low:false,keep:false,churn:true,filledAt:new Map<string,number>(),lastRel:-1e9,
 stats:{fills:0,releases:0,fails:0,popin:0,bytesIn:0,lastBeacon:0,stuck:0,stuckMax:0},townAt:-1e9,townGap:1000/30,beats:0,
 log:[] as [number,string,string][],urgent:new Set<string>() as ReadonlySet<string>,waitSince:new Map<string,number>(),lastWait:'',lastStuckBeacon:-1e9,soon:false,
 cam:null as AreaCam|null,air:new Map<string,AbortController>(),downAt:0,probeAt:0,quiet:0,jump:false});
const S=emptySession();
/** Town's THREE camera, as far as the view test reads it. */
export type AreaCam={matrixWorld:{elements:ArrayLike<number>};fov:number;aspect:number};

/** Called by prebuiltIsland.ts once phase 1 is in (the slots of the arrival packs are filled): remembers the whole manifest, the packs
 *  already resident and the slot API; phase 2 starts with `startAreaPhase2` (after the first frame + CALM_MS). */
export function beginAreaResidency(m:IslandManifest,have:Iterable<string>,api:AreaSlotApi){
 stopAreaResidency();const w=wholeManifest(m);
 S.m=w;S.api=api;S.packs=w.packs.map(p=>({...areaPack(p),arr:p.arr}));S.byId=new Map(w.packs.map(p=>[p.id,p]));
 S.resident=new Set(have);S.churn=areaChurnFix();S.filledAt=new Map([...S.resident].map(id=>[id,now()]));S.low=areaLowMemory()&&!areaKeep();S.keep=areaKeep();S.phase='phase1';
 beacon(`area:phase1 ${S.resident.size}/${w.packs.length} ${m.areaPoint??'rule'}${S.low?' low':''}`);
 // A title timer or a lazy stadium import can finish after a second island has mounted.
 // Capture only the request map, whose identity already separates late pack completions.
 const owner=S.air;
 return {
  start:()=>{if(owner===S.air)startAreaPhase2();},
  install:(attach:()=>undefined|(()=>void))=>{if(owner===S.air)S.disposePolicy=attach()??null;},
 };
}
export function startAreaPhase2(){
 if(S.phase!=='phase1'||!S.m)return;S.phase='phase2';beacon('area:phase2');
 // rc-area (rooms in-page / films / full-screen covers): while the island is paused (lib/videoPlayback isVideoPlaying: room_inpage's
 // RoomLayer holds an island cover) no pack request starts and nothing is uploaded (the room may be drawing on the shared renderer);
 // in-flight fetches land in the queue and are uploaded after the cover goes (area:pause / area:resume)
 try{S.unsub=subscribeVideoPlayback(p=>{if(p===S.paused||S.phase==='off')return;S.paused=p;beacon(p?'area:pause':'area:resume');alog(p?'pause':'resume',`q${S.queue.length} p${S.pending.size}`);if(!p)S.waitSince.clear();/* area-ride: a room cover pauses requests on purpose: the stuck clock restarts */if(!p){if(S.queue.length)kick();planTick();}});}catch{S.unsub=null;}
 try{addEventListener('online',wake);document.addEventListener('visibilitychange',wake);}catch{/* no page (tests) */}
 if(typeof setInterval==='function')S.timer=setInterval(planTick,PLAN_MS);planTick();
}
/** area-net: the device is online again / the tab is back: try now; requests still in the air get two more ticks to show a byte. */
function wake(){if(hidden())return;S.probeAt=0;S.quiet=HANG_TICKS-2;planTick();}
export function stopAreaResidency(){
 if(S.phase==='off')return;
 if(S.timer)clearInterval(S.timer);
 if(S.raf&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(S.raf);
 try{removeEventListener('online',wake);document.removeEventListener('visibilitychange',wake);}catch{/* no page */}
 try{S.unsub?.();}catch{/* listener gone */}
 try{S.disposePolicy?.();}catch{/* already detached */}policy=null;
 // Drop the manifest, pending counts, viewers, motion and deferred shore bake before cancelling
 // the old requests. A later camera checks pending even if this loader is off.
 const air=S.air;
 Object.assign(S,emptySession());
 upMsAcc=0;
 areaPillHold(false);
 for(const a of air.values())a.abort();
 air.clear();
}
export const areaPhase=()=>S.phase;
export const areaActive=()=>S.phase!=='off';

/** Town's frame (Town.tsx, after positionStore.frame): the player's position, height, whether it rides the train, and the camera that drew it. */
export function areaFrame(x:number,z:number,y=0,train=false,cam:AreaCam|null=null){
 if(S.phase==='off'||!Number.isFinite(x+z)/* one such frame would stay in the speed for good: nothing released any more */)return;const t=now();S.cam=cam;
 if(Number.isFinite(S.px)){const dt=(t-S.lt)/1000;if(dt>0&&dt<1){const jx=(x-S.px)/dt,jz=(z-S.pz)/dt;if(Math.hypot(x-S.px,z-S.pz)>40){S.vx=0;S.vz=0;}else{S.vx+=(jx-S.vx)*.2;S.vz+=(jz-S.vz)*.2;}}}
 const jump=Number.isFinite(S.px)?Math.hypot(x-S.px,z-S.pz):0;
 S.px=x;S.pz=z;S.py=y;S.lt=t;S.train=train;
 if(jump>JUMP_M){alog('jump',`${Math.round(jump)}m to ${Math.round(x)},${Math.round(z)} y${Math.round(y)}${train?' train':''}`);
  // area-ride: an arrival (teleport, map travel, train exit) requests the ring's missing packs now, not on the next PLAN_MS tick
  if(areaRide()){S.jump=true;refillSoon();}}
 const gap=t-S.townAt;if(gap>0&&gap<250)S.townGap+=(gap-S.townGap)*.2;S.townAt=t;
}
/** An extra viewer (stadium big screen, paint easel camera) while it is active: its near set stays resident. */
export function areaViewer(id:string,at:{x:number;z:number;r?:number}|null){if(at)S.viewers.set(id,{x:at.x,z:at.z,r:at.r??KEEP_R});else S.viewers.delete(id);}

/**
 * Travel (Town.tsx go()): with phase 2 running and the destination's baked arrival set not all resident, fetch it first and hold the
 * transition (a small "Loading area" pill) until it is in, at most TRAVEL_HOLD_MS; then `commit` (late chunks are behind the haze).
 * Returns false when nothing needs holding (the caller commits at once).
 */
export function areaHoldTravel(to:string,commit:()=>void):boolean{
 if(S.phase!=='phase2'&&S.phase!=='resident'||!S.m)return false;const name=travelArrivalPoint(to),a=name?S.m.arrival?.[name]:null;if(!a)return false;
 const need=new Set(a.packs.filter(id=>!S.resident.has(id)));if(!need.size)return false;
 const t0=now();S.holds.push({packs:need,all:new Set(a.packs),until:t0+TRAVEL_HOLD_MS,commit,name:name!,t0});pill(true);beacon(`area:hold ${name} ${need.size}`);planTick();return true;
}

/** Travel to a point with no baked arrival set (field travel `goField`, any caller that knows the destination): the same hold, with the
 *  rule set of that point (packsByRule: tile + chunk box union, near ring + walk frustum). Returns false when nothing needs holding. */
export function areaHoldPoint(x:number,z:number,name:string,commit:()=>void):boolean{
 if(S.phase!=='phase2'&&S.phase!=='resident'||!S.m||!Number.isFinite(x)||!Number.isFinite(z))return false;
 let ids:string[];try{ids=packsByRule(S.m as Parameters<typeof packsByRule>[0],x,z);}catch{return false;}
 const need=new Set(ids.filter(id=>!S.resident.has(id)));if(!need.size)return false;
 const t0=now();S.holds.push({packs:need,all:new Set(ids),until:t0+TRAVEL_HOLD_MS,commit,name,t0});pill(true);beacon(`area:hold ${name} ${need.size}`.slice(0,72));planTick();return true;
}

/** The shore bake (Town.tsx bakeShore) samples every ground chunk on the GPU: with pb_area it waits until all slots are filled (desktop:
 *  after phase 2); on low-memory devices that never happens and the water keeps its neutral (no shore field) look. The town-bake shore
 *  file (pb_town) removes the need: when its planes are in (townShoreReady) the bake reads them and never touches the chunks. */
export function areaShoreHold(bake:()=>void):boolean{
 if(S.phase==='off'||!S.m)return false;if(townShoreReady()){beacon('area:shore-baked-file');return false;}if(allResident())return false;S.shore=bake;beacon('area:shore-held');return true;
}
const allResident=()=>S.resident.size>=S.packs.length;

/** Counters (the beacon carries them; tests read them). */
/** lag_warm (smooth-warm2): true while area packs are being fetched / uploaded: the shader warm waits (no compile while streaming). */
/** lag_fps60 round 2 (FPS60-DEC4.md ROUND 2, `fps60_sw`): main-thread ms spent in uploadSlice (fills + GPU upload) since the last call.
 *  The 60 fps governor treats an area as heavy only when a fill actually ran this long, not while a pack is merely fetched / queued. */
let upMsAcc=0;export function areaUploadMsTake():number{const v=upMsAcc;upMsAcc=0;return v;}
export function areaFilling():boolean{return S.phase!=='off'&&(S.queue.length>0||S.pending.size>0);}
export function areaStats(){let arr=0,chunks=0;for(const id of S.resident){const p=S.byId.get(id);if(p){arr+=p.arr??0;chunks+=p.chunks.length;}}
 return {phase:S.phase,resident:S.resident.size,packs:S.packs.length,residentMB:arr/1048576,chunks,pending:S.pending.size,queue:S.queue.length,...S.stats,popLog:S.popLog.slice(-12)};}

export function areaWhy(keys:readonly string[]){const of=new Map<string,string>();for(const p of S.packs)for(const k of p.chunks)of.set(k,p.id);
 const urg=S.api&&S.phase!=='off'?urgentPacks():new Set<string>(),out:Record<string,{n:number;resident:boolean;pending:boolean;queued:boolean;urgent:boolean;failed:number;ageS:number|null}>={};
 for(const k of keys){const id=of.get(k)??'?';const o=out[id]??(out[id]={n:0,resident:S.resident.has(id),pending:S.pending.has(id),queued:S.queue.some(j=>j.pack===id),urgent:urg.has(id),failed:S.fails.get(id)?.n??0,ageS:S.filledAt.has(id)?Math.round((now()-S.filledAt.get(id)!)/1000):null});o.n++;}
 return out;}

// ---- internals ------------------------------------------------------------------------------------------------------------------
const now=()=>{try{return performance.now();}catch{return Date.now();}};
const hidden=()=>{try{return typeof document!=='undefined'&&!!document.hidden;}catch{return false;}};
const islandPaused=()=>{try{return isVideoPlaying();}catch{return false;}};
/* Dec 3 2026: navigator.onLine is NOT trusted any more. A desktop Chrome that was online reported onLine === false for a whole session
 * (seen on the owner's Mac): the planner then never fetched one pack after the arrival set, so 47 of 96 packs (the town's buildings, the
 * pitches, the lighthouse) never arrived and stayed missing. Only what the requests themselves do counts (area-net above). */
/** area-net: may this missing pack be asked for now? Read again before every request (a try in the air holds the others back). */
const may=(id:string,t:number)=>{const f=S.fails.get(id);return !f||t>=f.at&&(!S.downAt||t>=S.probeAt&&!S.air.size);},failsOf=(id:string)=>S.fails.get(id)?.n??0;
/** Packs holding a missing chunk the player needs NOW: within KEEP_R (ring), or within FILL_R and in the padded frustum of the camera that
 *  draws the picture (Dec 22 2026: it was a fixed "looking north-west from above" pose and no distance limit. Since the default view turns
 *  with the player, Dec 18, packs in the real view were not known as needed and stayed empty for good once the budget was full, while the
 *  huge bounding spheres of packs 300-470 m behind the haze were; without a camera (tests) the old pose, with the limit).
 *  area-refill (Dec 4 2026, AREA-REFILL-DEC4.md; ON since Dec 4 2026: `&lag_arearefill=0` = the old rule): RESIDENT packs the player needs now count too
 *  (fetch order only looks at missing packs, so this changes releases, not fetches). planResidency never
 *  releases an urgent pack, so the pack a release would empty in front of the player stays; before, a resident pack in view was
 *  released past 300 m / over the budget, came back as urgent the next tick and squeezed a nearer pack out = the 20 s churn of
 *  emptied town chunks after a long flight (iPhone 13 / XS, 6 of 414). */
function urgentPacks():Set<string>{
 const out=new Set<string>(),api=S.api;if(!api||!Number.isFinite(S.px))return out;const all=areaRefill();
 const c=S.cam,e=c?.matrixWorld.elements,pl=frustumPlanes(c&&e?{at:{x:S.px,z:S.pz},eye:[e[12],e[13],e[14]],dir:[-e[8],-e[9],-e[10]],fov:c.fov,far:1000,aspect:c.aspect}:followPose(S.px,S.pz,S.py),{aspect:1/* a narrow phone picture: room to turn */});
 for(const p of S.packs){if((!all&&S.resident.has(p.id))||!p.tile)continue;
  for(const k of p.chunks){const s=api.spheres.get(k);if(!s)continue;const d=Math.hypot(s[0]-S.px,s[2]-S.pz)-s[3];if(d<=KEEP_R||d<=FILL_R&&sphereInFrustum(pl,s[0],s[1],s[2],s[3])){out.add(p.id);break;}}}
 return out;
}
/** area-refill: RESIDENT packs with a chunk within KEEP_R of where the player will be `lead` s ahead (the landing spot of a flight):
 *  never released (protected like a travel hold's set); not fetched early because of it (no budget bypass while flying). */
function landingKeep(lead:number):Set<string>{
 const out=new Set<string>(),api=S.api;if(!api||!areaRefill()||!Number.isFinite(S.px))return out;const fx=S.px+S.vx*lead,fz=S.pz+S.vz*lead;
 for(const p of S.packs){if(!S.resident.has(p.id)||!p.tile)continue;
  for(const k of p.chunks){const s=api.spheres.get(k);if(s&&Math.hypot(s[0]-fx,s[2]-fz)-s[3]<=KEEP_R){out.add(p.id);break;}}}
 return out;
}
/* stadium-land-b (Dec 10 2026, MEMORY-RULES R4 / R8 / R11) / stadium-merge2 (Dec 11 2026, first-load JS): ONE optional residency
 * policy, set only by lag_stadium2's lazy lib/town/stadium2Area.ts (nothing sets it with the switch off = no change). Its logic (the
 * keep set inside the bowl, the west packs' release away, the approach prepare, the s2w beacon) lives in that chunk: here only
 * plan() once a tick (it may drop urgent packs), after() once the budget release ran (it may filter the fetch list and release more
 * through rel(): never protected / pending, RELEASE_MAX a tick) and fill() per filled pack. */
export type AreaPlanState={t:number;x:number;z:number;y:number;vx:number;vz:number;train:boolean;low:boolean};
export type AreaPolicyTick={/** never fetched now (planResidency) */skip?:(id:string)=>boolean;after(plan:{fetch:string[]},protect:Set<string>,rel:(id:string)=>void,released:readonly string[]):void};
/** stadium-trim: plan() gets the residency state itself (the lazy policy builds its AreaPlanState from it: first-load JS) */
export type AreaPolicyState={py:number;vx:number;vz:number;train:boolean;low:boolean;keep:boolean;packs:readonly AreaPack[];resident:Set<string>};
export type AreaPolicy={plan(S:AreaPolicyState,t:number,x:number,z:number,urgent:Set<string>):AreaPolicyTick;fill(id:string):void};
let policy:AreaPolicy|null=null;
export function areaPolicy(p:AreaPolicy|null){policy=p;}
/** stadium-fix1 (first-frame JS): prebuiltIsland.ts hands these to the lazy stadium2Area from HERE, never by importing areaPacks itself: a
 *  second importer outside this module kept webpack from concatenating areaPacks into it (+0.8 KB gzip and a split chunk, JOIN-DEC10). */
export {packDistance,KEEP_R,FILL_R};
export function planTick(){
 const api=S.api;if(!api||S.phase==='off'||S.phase==='phase1')return;
 const t=now();
 // travel holds: commit when in or past the cap
 for(const h of [...S.holds]){for(const id of h.packs)if(S.resident.has(id))h.packs.delete(id);
  if(!h.packs.size||t>=h.until){S.holds.splice(S.holds.indexOf(h),1);S.guard={packs:new Set([...(t<S.guard.until?S.guard.packs:[]),...h.all]),until:t+ARRIVAL_GUARD_MS};beacon(`area:travel ${h.name} ${Math.round(t-h.t0)}ms miss${h.packs.size}`);try{h.commit();}catch{/* Town's own */}}}
 if(!S.holds.length&&!extPill)pill(false);
 if(hidden()||islandPaused()){S.stats.stuck=0;if(S.lastWait!=='paused'){S.lastWait='paused';alog('skip',hidden()?'hidden':'paused');}return;}
 S.jump=false;if(!S.air.size)S.quiet=Math.min(S.quiet,0);else if(++S.quiet>HANG_TICKS){S.quiet=0;for(const a of S.air.values())a.abort();}// area-net: not one byte for 10 s
 const px=Number.isFinite(S.px)?S.px:(S.m?.spawn?.x??103),pz=Number.isFinite(S.pz)?S.pz:(S.m?.spawn?.z??-20);
 const lead=S.train?TRAIN_LEAD_S:WALK_LEAD_S,urgent=urgentPacks();for(const h of S.holds)for(const id of h.packs)urgent.add(id);
 const pol=policy?.plan(S,t,px,pz,urgent);// stadium-land-b R4: inside the new bowl only the keep set is urgent
 const ride=areaRide();S.urgent=urgent;if(ride&&S.queue.length>1)urgentFirst();
 // the WHOLE arrival set of a pending hold (not only its missing packs) and, for ARRIVAL_GUARD_MS after the commit, the set just arrived
 // in: the player is still at the departure point, so the budget release would otherwise free the destination's packs first
 const protect=landingKeep(lead);for(const h of S.holds)for(const id of h.all)protect.add(id);if(t<S.guard.until)for(const id of S.guard.packs)protect.add(id);
 const plan=planResidency({packs:S.packs,resident:S.resident,pending:S.pending,px,pz,vx:S.vx,vz:S.vz,lead,
  extraR:.5*Math.max(0,S.py),points:[...S.viewers.values()],urgent,release:S.low&&!S.keep&&(globalThis as {__fiWhole?:boolean}).__fiWhole!==true/* REL-10: the strong tier (camViews tier.ts) keeps what it loaded: a passed area is still there on the way back */,evict:areaRefill()&&!airborne(),skip:pol?.skip,
  young:S.churn?new Set([...youngPacks(t),...protect]):protect,...(S.churn?{pressure:PRESSURE,releaseR:CHURN_RELEASE_R}:{})});
 // release (never what a hold waits on, never a pack being filled); churn fix: rate limited unless far over the budget
 let freedArr=0,freedN=0;const cap=releaseCap(S.churn,residentArr(),t-S.lastRel,lagArea(),airborne(),S.train);
 const relIds:string[]=[],rel=(id:string,max=RELEASE_MAX)=>{if(freedN>=max||urgent.has(id)/* Dec 22 2026: whoever asks: a pack the next tick fetches again (R8 did: 2.5 times a second, for good) */||protect.has(id)||S.pending.has(id))return;const p=S.byId.get(id);if(!p)return;
  relIds.push(id);for(const k of p.chunks)freedArr+=api.release(k);S.resident.delete(id);S.filledAt.delete(id);freedN++;};
 for(const id of plan.release){if(freedN>=cap)break;rel(id,cap);}
 if(pol)pol.after(plan,protect,rel,relIds);// R4 inside / R8 away (switch-on only): the policy's fetch filter + extra releases
 if(freedN)S.lastRel=t;
 if(freedN){S.stats.releases+=freedN;beacon(`area:release ${freedN} ${(freedArr/1048576).toFixed(1)}MB`);alog('rel',`${plan.release.filter(id=>!S.resident.has(id)).slice(0,freedN).join(',')} p ${Math.round(px)},${Math.round(pz)}`);}
 // area-ride: missing urgent packs first, up to URGENT_REQUESTS pending (then the plan's AREA_REQUESTS as before); what failed goes last
 if(ride)urgentRefill(urgent);if(S.fails.size)plan.fetch.sort((a,b)=>failsOf(a)-failsOf(b));
 for(const id of plan.fetch){if(S.pending.size>=AREA_REQUESTS)break;if(!S.pending.has(id)&&may(id,t))startFetch(id,urgent.has(id));}
 waitCheck(t,urgent);
 if(S.phase==='phase2'&&!S.pending.size&&!S.queue.length&&!plan.fetch.length){S.phase='resident';beacon(`area:phase2-done ${S.resident.size}/${S.packs.length}`);}
 if(S.shore&&allResident()){const f=S.shore;S.shore=null;beacon('area:shore-bake');try{f();}catch{/* Town's own */}}
 if(t-S.stats.lastBeacon>5000){S.stats.lastBeacon=t;const st=areaStats();beacon(`area:resident ${st.residentMB.toFixed(1)}MB ${st.chunks} x${st.popin}`);}
}
/** Packs a plan tick may release. rc-on: no cap without the churn fix or past 1.2 x the budget, else RELEASE_MAX (RELEASE_GAP_MS apart).
 *  A fast train has a predictable route. Release distant packs sooner on rails, keeping the usual flight margin for free turns.
 *  Only lower the threshold with churn protection on. It keeps young packs and caps bursts through twice the budget. */
export function releaseCap(churn:boolean,arr:number,sinceRel:number,lag:boolean,air:boolean,train=false):number{
 let cap=!churn||arr>1.2*NEAR_BUDGET?Infinity:sinceRel<RELEASE_GAP_MS?0:RELEASE_MAX;
 if(lag){if(air&&arr<=(train&&churn?TRAIN_RELEASE_OVER:AIR_RELEASE_OVER)*NEAR_BUDGET)cap=0;else if(cap===Infinity&&churn&&arr<=2*NEAR_BUDGET)cap=RELEASE_MAX;}
 return cap;
}
/** lag_area: the player is flying (AIR_Y m over the ground... y is the height Town reports) or moving faster than walking. */
function airborne(){return S.py>AIR_Y||Math.hypot(S.vx,S.vz)>FAST_MS;}
/** area-ride invariant: an urgent pack (keep ring / view) that is neither resident nor pending (fetching or queued) and not waiting for the
 *  network (area-net), for more than STUCK_MS = `ar:stuck <n>` (beacon, at most every 5 s; `stats.stuck` now, `stats.stuckMax`). Logs the set. */
function waitCheck(t:number,urgent:ReadonlySet<string>){
 const wait:string[]=[];for(const id of urgent){if(S.resident.has(id)||S.pending.has(id)||!may(id,t)){S.waitSince.delete(id);continue;}if(!S.waitSince.has(id))S.waitSince.set(id,t);wait.push(id);}
 for(const id of [...S.waitSince.keys()])if(!wait.includes(id))S.waitSince.delete(id);
 let stuck=0;for(const id of wait)if(t-S.waitSince.get(id)!>STUCK_MS)stuck++;S.stats.stuck=stuck;if(stuck>S.stats.stuckMax)S.stats.stuckMax=stuck;
 const line=wait.length?`wait ${wait.join(',')} | pend ${[...S.pending].map(id=>id+(S.queue.some(j=>j.pack===id)?'q':'')+(urgent.has(id)?'!':'')).join(',')} | p ${Math.round(S.px)},${Math.round(S.pz)} y${Math.round(S.py)}${S.train?' train':''}${airborne()?' air':''}`:'';
 if(line!==S.lastWait){S.lastWait=line;alog('tick',line||'no wait');}
 if(stuck&&t-S.lastStuckBeacon>5000){S.lastStuckBeacon=t;beacon(`ar:stuck ${stuck}`);}
}
/** area-ride: request the missing urgent packs (what failed last, nearest first, not pending) up to URGENT_REQUESTS pending. No plan, no
 *  release: urgent packs are fetched past the budget by planResidency anyway; the tick's releases bring memory back. */
function urgentRefill(u:ReadonlySet<string>){
 if(!S.api||S.phase==='off'||S.phase==='phase1'||hidden()||islandPaused())return;const t=now();
 for(const m of S.packs.filter(p=>u.has(p.id)&&!S.resident.has(p.id)&&!S.pending.has(p.id)).map(p=>({id:p.id,n:failsOf(p.id),d:packDistance(p,S.px,S.pz)})).sort((a,b)=>a.n-b.n||a.d-b.d||(a.id<b.id?-1:1)))
  if(S.pending.size<URGENT_REQUESTS&&may(m.id,t))startFetch(m.id,true);
}
/** area-ride: after the current task: a jump seen in Town's frame = the whole plan now; an upload finished = the next urgent pack of the last
 *  plan (its set: what the stadium policy took out must not come back in between, and no second sphere scan per upload). */
function refillSoon(){if(S.soon||typeof setTimeout!=='function')return;S.soon=true;const owner=S.air;setTimeout(()=>{if(owner!==S.air)return;S.soon=false;try{if(S.jump){S.probeAt=0;planTick();}else urgentRefill(S.urgent);}catch{/* next tick */}},0);}
/** area-ride: queue jobs not started yet, urgent first (stable); a started job keeps its place (its slots are half filled). */
function urgentFirst(){const head=S.queue.filter(j=>j.k>0),rest=S.queue.filter(j=>j.k===0);const u=rest.filter(j=>S.urgent.has(j.pack)),o=rest.filter(j=>!S.urgent.has(j.pack));S.queue=[...head,...u,...o];}
function youngPacks(t:number){const y=new Set<string>();for(const [id,at] of S.filledAt)if(t-at<MIN_RES_MS)y.add(id);return y;}
function residentArr(){let n=0;for(const id of S.resident)n+=S.byId.get(id)?.arr??0;return n;}
function startFetch(id:string,urg=false){
 const m=S.m;if(!m)return;S.pending.add(id);const t0=now(),ac=new AbortController(),air=S.air;let net=false;air.set(id,ac);alog('start',`${id}${urg?' !':''} p${S.pending.size} q${S.queue.length}`);
 fetchAreaPack(m,id,{signal:ac.signal,onBytes:()=>{if(S.air===air){net=true;S.quiet=0;}}}).then((pack:Pack)=>{if(S.air!==air)return;air.delete(id);S.stats.bytesIn+=pack.bytes;S.fails.delete(id);if(net)S.downAt=0;/* it came over the network */
  S.queue.push({pack:id,chunks:pack.chunks,k:0,done:pack.done});beacon(`area:fill ${id} ${Math.round(now()-t0)}ms`);alog('got',`${id} ${Math.round(now()-t0)}ms ${pack.chunks.length}c q${S.queue.length}`);if(areaRide()&&S.queue.length>1)urgentFirst();kick();},
 (e:unknown)=>{if(S.air!==air)return;air.delete(id);S.pending.delete(id);S.stats.fails++;const t=now(),why=String((e as Error)?.message??e),n=failsOf(id)+1,gone=why.includes('HTTP 404');alog('fail',id+' '+why.slice(-60));
  S.fails.set(id,{n,at:gone?t+RETRY_MAX_MS:0});if(gone)S.api?.gone?.();else{if(t0>S.probeAt+2e3)S.downAt=0;/* nothing was tried for a while: a new drop, short waits first */S.downAt||=t;S.probeAt=t0+Math.min(NET_MAX_MS,Math.max(RETRY_MIN_MS,(t-S.downAt)/4));/* from the START of the request that failed: a silent one has waited already */}
  beacon(('area:retry '+id+' '+n+' '+why).slice(0,72));});
}
function kick(){if(S.raf||typeof requestAnimationFrame!=='function'){if(typeof requestAnimationFrame!=='function')while(S.queue.length)uploadSlice(Infinity);return;}S.lastRaf=now();S.raf=requestAnimationFrame(frame);}
function frame(){
 S.raf=0;if(islandPaused())return;/* rc-area: resumed by the cover listener (startAreaPhase2) */const t=now(),dt=t-S.lastRaf;S.lastRaf=t;
 if(lagArea()){const b=frameBudget(),plan=beatPlan(t-S.townAt,S.townGap,dt,S.skips,b,S.holds.length?2:S.queue.some(j=>S.urgent.has(j.pack))?1:0);if(plan.skip)S.skips++;else{S.skips=0;S.beats++;uploadSlice(plan.bytes,plan.ms);}}
 else if(dt>LATE_FRAME_MS&&S.skips<MAX_SKIPS){S.skips++;}else{S.skips=0;const b=frameBudget();uploadSlice(b.bytes,b.ms);}
 if(S.queue.length)S.raf=requestAnimationFrame(frame);
}
/** lag_area: this animation frame's upload plan. `since` = ms since Town's last rendered frame, `gap` = Town's frame interval (EMA).
 *  Town not drawing (no frame for 250 ms: a menu, a cover) = every beat is spare. A beat right after Town's frame (since < 0.6 x gap)
 *  is spare: AREA_FILL_MS / AREA_BEAT_BYTES (or less: the pace budget). Otherwise (Town draws in this beat) or a late frame: skip, at
 *  most MAX_SKIPS in a row, then ONE chunk (bytes 1: the first fill of a slice always runs). Pure (tests).
 *  Dec 22 2026 `need`: 1 = a pack of the ring / the view waits in the queue: at most ONE beat is skipped, then a normal slice; 2 = the
 *  "Loading area" pill is up: none, and the whole pace budget. A phone that draws slower than 25 frames a second has no beat that is not
 *  "late": it got one chunk in nine frames, so after a train ride the ring took 50-110 s to fill and every map travel ran into the 6 s cap. */
export function beatPlan(since:number,gap:number,dt:number,skips:number,b:{bytes:number;ms:number},need=0):{skip:boolean;bytes:number;ms:number}{
 const spare=since>=250||since<Math.max(4,gap*.6),late=dt>LATE_FRAME_MS;
 if(need>1)return {skip:false,bytes:b.bytes,ms:b.ms};if(spare&&!late||need&&skips)return {skip:false,bytes:Math.min(b.bytes,AREA_BEAT_BYTES),ms:Math.min(b.ms,AREA_FILL_MS)};
 if(skips<MAX_SKIPS)return {skip:true,bytes:0,ms:0};
 return {skip:false,bytes:1,ms:AREA_FILL_MS};
}
/** rc-area: with `fl_pace=1` a phase-2 frame stays inside fl_pace's per-frame upload budget (lib/graphics/paceBudget.ts: bytes per slice
 *  and the frame's ms), never more than FRAME_UPLOAD_BYTES; without it FRAME_UPLOAD_BYTES and no time cap (as area-load-2). */
export function frameBudget():{bytes:number;ms:number}{
 let pace=false;try{pace=flOn('pace');}catch{pace=false;}if(!pace)return {bytes:FRAME_UPLOAD_BYTES,ms:Infinity};
 let pb=PACE_PHONE;try{pb=flFast()?PACE_DESKTOP:PACE_PHONE;}catch{pb=PACE_PHONE;}
 return {bytes:Math.min(FRAME_UPLOAD_BYTES,paceSliceBytes(pb)),ms:pb.ms};
}
/** Fill chunks from the queue until `budget` decoded bytes moved (or `ms` passed: fl_pace), upload them, mark finished packs resident.
 *  Exported for tests. */
export function uploadSlice(budget:number,ms=Infinity){
 const api=S.api;if(!api)return;let used=0,done=0;const finished:(()=>void)[]=[],t0=now(),inTime=()=>used===0||now()-t0<ms;
 while(S.queue.length&&used<budget&&inTime()){const job=S.queue[0];
  while(job.k<job.chunks.length&&used<budget&&inTime()){const c=job.chunks[job.k++];const s=api.spheres.get(c.key);const n=api.fill(c);if(n>0){used+=n;
   if(s&&Number.isFinite(S.px)&&Math.hypot(s[0]-S.px,s[2]-S.pz)-s[3]<KEEP_R){S.stats.popin++;S.popLog.push([c.key,job.pack,Math.round(Math.hypot(s[0]-S.px,s[2]-S.pz)-s[3]),Math.round(now())]);if(S.popLog.length>40)S.popLog.shift();}}}
  if(job.k>=job.chunks.length){S.queue.shift();job.chunks=[];S.pending.delete(job.pack);S.resident.add(job.pack);S.filledAt.set(job.pack,now());S.stats.fills++;done++;if(policy)policy.fill(job.pack);alog('up',`${job.pack}${S.urgent.has(job.pack)?' !':''} q${S.queue.length}`);if(job.done)finished.push(job.done);}}
 if(used)api.flush();upMsAcc+=now()-t0;/* lag_fps60 round 2 (fps60_sw): main-thread ms of fills + upload, read by areaUploadMsTake */
 if(done&&areaRide())refillSoon();// area-ride: a slot is free: the next missing urgent pack now
 // the pack's decode buffer goes back to the pool only after the flush (upload + free + unview: no array views it any more)
 for(const f of finished)try{f();}catch{/* pool */}
}

// ---- the travel pill (tiny, plain DOM; the UI sans at 800 like the game's buttons) ----------------------------------------------
let pillEl:HTMLElement|null=null,extPill=false;
/** arrive (Dec 5 2026, lib/town/arrivePrep.ts, DARK `&lag_beachpre=1` / `&lag_stadpre=2`): the same pill held by the arrival prep
 *  (after the pack hold, until the destination is ready). */
export function areaPillHold(on:boolean){extPill=on;if(on)pill(true);else if(!S.holds.length)pill(false);}
function pill(on:boolean){
 try{if(typeof document==='undefined')return;
  if(!on){if(pillEl){pillEl.remove();pillEl=null;}return;}if(pillEl)return;
  const el=document.createElement('div');el.setAttribute('role','status');el.setAttribute('aria-live','polite');el.dataset.areaHold='1';el.textContent='Loading area';
  el.style.cssText='position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 14px);transform:translateX(-50%);z-index:60;padding:7px 14px;border-radius:999px;background:rgba(18,22,30,.82);color:#fff;font:800 13px/1.2 system-ui,-apple-system,sans-serif;letter-spacing:.01em;pointer-events:none';
  document.body.appendChild(el);pillEl=el;}catch{/* no DOM */}
}
