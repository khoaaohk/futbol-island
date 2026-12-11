/**
 * area-load (P5b, Dec 1 2026): the island by AREA, near first, phase 2 + residency (`&pb_area=1`, default OFF; AREA-LOAD-HANDOFF.md).
 *
 * State machine (one per page; prebuiltIsland.ts drives the start):
 *   off ── pb_area=1 + areas manifest ──> phase1 (loadManifest returned the arrival view; the stream fills only those packs; frame 0)
 *   phase1 ── frame 0 (game:interactive) + CALM_MS ──> phase2 (fill: packs nearest the player / its future position first)
 *   phase2 ── nothing left to fetch ──> resident (keeps planning: fill at FILL_R + prediction, release past RELEASE_R on low memory)
 * Failures in phase 2 retry with backoff (1 s .. 30 s) and are NEVER a fallback or a load failure: the island is already playable.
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
};
/** Phase 2 waits this long after the first frame (the plan: nothing in the first 3 s). */
export const CALM_MS=3000;
/** Decoded bytes uploaded per frame at most, and the frame time over which nothing is uploaded (at most MAX_SKIPS frames in a row). */
export const FRAME_UPLOAD_BYTES=2*1048576,LATE_FRAME_MS=40,MAX_SKIPS=8;
/** Pack requests at once, the plan timer, the travel hold cap, the retry backoff. */
export const AREA_REQUESTS=2,PLAN_MS=400,TRAVEL_HOLD_MS=6000,RETRY_MIN_MS=1000,RETRY_MAX_MS=30000;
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
 *  unless resident bytes pass AIR_RELEASE_OVER x the budget (a release frees memory the next turn refills; releases are past 300 m,
 *  beyond the haze), and an over-budget release is still rate limited to RELEASE_MAX packs a tick unless past 2 x the budget. */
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
export const AREA_FILL_MS=4,AREA_BEAT_BYTES=1048576,AIR_Y=8,FAST_MS=6,AIR_RELEASE_OVER=1.5;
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
const S={phase:'off' as Phase,m:null as IslandManifest|null,api:null as AreaSlotApi|null,packs:[] as (AreaPack&{arr?:number})[],byId:new Map<string,{id:string;chunks:string[];arr?:number;bytes:number}>(),
 resident:new Set<string>(),pending:new Set<string>(),fails:new Map<string,{n:number;at:number}>(),
 queue:[] as {pack:string;chunks:PackChunk[];k:number;done?:()=>void}[],px:NaN,pz:NaN,py:0,vx:0,vz:0,lt:0,train:false,
 viewers:new Map<string,{x:number;z:number;r:number}>(),holds:[] as Hold[],popLog:[] as [string,string,number,number][],guard:{packs:new Set<string>(),until:0},shore:null as null|(()=>void),
 timer:null as ReturnType<typeof setInterval>|null,unsub:null as null|(()=>void),paused:false,raf:0,lastRaf:0,skips:0,low:false,keep:false,churn:true,filledAt:new Map<string,number>(),lastRel:-1e9,
 stats:{fills:0,releases:0,fails:0,popin:0,bytesIn:0,lastBeacon:0,stuck:0,stuckMax:0},townAt:-1e9,townGap:1000/30,beats:0,
 log:[] as [number,string,string][],urgent:new Set<string>() as ReadonlySet<string>,waitSince:new Map<string,number>(),lastWait:'',lastStuckBeacon:-1e9,soon:false};

/** Called by prebuiltIsland.ts once phase 1 is in (the slots of the arrival packs are filled): remembers the whole manifest, the packs
 *  already resident and the slot API; phase 2 starts with `startAreaPhase2` (after the first frame + CALM_MS). */
export function beginAreaResidency(m:IslandManifest,have:Iterable<string>,api:AreaSlotApi){
 stopAreaResidency();const w=wholeManifest(m);
 S.m=w;S.api=api;S.packs=w.packs.map(p=>({...areaPack(p),arr:p.arr}));S.byId=new Map(w.packs.map(p=>[p.id,p]));
 S.resident=new Set(have);S.churn=areaChurnFix();S.filledAt=new Map([...S.resident].map(id=>[id,now()]));S.lastRel=-1e9;S.pending.clear();S.fails.clear();S.queue=[];S.low=areaLowMemory()&&!areaKeep();S.keep=areaKeep();S.phase='phase1';
 S.stats={fills:0,releases:0,fails:0,popin:0,bytesIn:0,lastBeacon:0,stuck:0,stuckMax:0};S.waitSince.clear();S.urgent=new Set();
 beacon(`area:phase1 ${S.resident.size}/${w.packs.length} ${m.areaPoint??'rule'}${S.low?' low':''}`);
}
export function startAreaPhase2(){
 if(S.phase!=='phase1'||!S.m)return;S.phase='phase2';beacon('area:phase2');
 // rc-area (rooms in-page / films / full-screen covers): while the island is paused (lib/videoPlayback isVideoPlaying: room_inpage's
 // RoomLayer holds an island cover) no pack request starts and nothing is uploaded (the room may be drawing on the shared renderer);
 // in-flight fetches land in the queue and are uploaded after the cover goes (area:pause / area:resume)
 try{S.unsub=subscribeVideoPlayback(p=>{if(p===S.paused||S.phase==='off')return;S.paused=p;beacon(p?'area:pause':'area:resume');alog(p?'pause':'resume',`q${S.queue.length} p${S.pending.size}`);if(!p)S.waitSince.clear();/* area-ride: a room cover pauses requests on purpose: the stuck clock restarts */if(!p){if(S.queue.length)kick();planTick();}});}catch{S.unsub=null;}
 if(typeof setInterval==='function')S.timer=setInterval(planTick,PLAN_MS);planTick();
}
export function stopAreaResidency(){if(S.timer)clearInterval(S.timer);S.timer=null;try{S.unsub?.();}catch{/* listener gone */}S.unsub=null;S.paused=false;if(S.raf&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(S.raf);S.raf=0;S.phase='off';S.queue=[];S.holds=[];S.api=null;S.m=null;}
export const areaPhase=()=>S.phase;
export const areaActive=()=>S.phase!=='off';

/** Town's frame (Town.tsx, after positionStore.frame): the player's position, height and whether it rides the train. */
export function areaFrame(x:number,z:number,y=0,train=false){
 if(S.phase==='off')return;const t=now();
 if(Number.isFinite(S.px)){const dt=(t-S.lt)/1000;if(dt>0&&dt<1){const jx=(x-S.px)/dt,jz=(z-S.pz)/dt;if(Math.hypot(x-S.px,z-S.pz)>40){S.vx=0;S.vz=0;}else{S.vx+=(jx-S.vx)*.2;S.vz+=(jz-S.vz)*.2;}}}
 const jump=Number.isFinite(S.px)?Math.hypot(x-S.px,z-S.pz):0;
 S.px=x;S.pz=z;S.py=y;S.lt=t;S.train=train;
 if(jump>JUMP_M){alog('jump',`${Math.round(jump)}m to ${Math.round(x)},${Math.round(z)} y${Math.round(y)}${train?' train':''}`);
  // area-ride: an arrival (teleport, map travel, train exit) requests the ring's missing packs now, not on the next PLAN_MS tick
  if(areaRide())refillSoon();}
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
 * pitches, the lighthouse) never arrived and stayed missing. A truly offline device costs only failed fetches, which already back off
 * (RETRY_MIN_MS .. RETRY_MAX_MS), so the flag bought nothing. */
const offline=()=>false;
/** Packs holding a missing chunk the player needs NOW: within KEEP_R (ring) or in the walk camera's padded frustum within FILL_R.
 *  area-refill (Dec 4 2026, AREA-REFILL-DEC4.md; ON since Dec 4 2026: `&lag_arearefill=0` = the old rule): RESIDENT packs the player needs now count too
 *  (fetch order only looks at missing packs, so this changes releases, not fetches). planResidency never
 *  releases an urgent pack, so the pack a release would empty in front of the player stays; before, a resident pack in view was
 *  released past 300 m / over the budget, came back as urgent the next tick and squeezed a nearer pack out = the 20 s churn of
 *  emptied town chunks after a long flight (iPhone 13 / XS, 6 of 414). */
function urgentPacks():Set<string>{
 const out=new Set<string>(),api=S.api;if(!api||!Number.isFinite(S.px))return out;const all=areaRefill();
 const pose=followPose(S.px,S.pz,S.py,{far:FILL_R}),pl=frustumPlanes(pose);
 for(const p of S.packs){if((!all&&S.resident.has(p.id))||!p.tile)continue;
  for(const k of p.chunks){const s=api.spheres.get(k);if(!s)continue;const d=Math.hypot(s[0]-S.px,s[2]-S.pz)-s[3];if(d<=KEEP_R||sphereInFrustum(pl,s[0],s[1],s[2],s[3])){out.add(p.id);break;}}}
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
/* stadium-land-b (Dec 10 2026, MEMORY-RULES R4 / R8 / R11; nothing calls these with lag_stadium2 off = no change):
 *  areaFocus(rect, gates): the player is INSIDE the new bowl (stadium-S1's stadiumView calls it; null = left). After FOCUS_HOLD_MS the
 *    keep set = packs whose tile box meets the bowl rect, a FOCUS_GATE_R ring round each gate, the KEEP_R ring round the player and the
 *    global packs; every other resident pack releases (RELEASE_MAX a tick, never a protected / pending one) WITHOUT the pressure
 *    condition, and nothing outside the keep set is fetched while inside. Leaving = the usual paced fill (AREA_FILL_MS / FRAME_UPLOAD_BYTES).
 *  areaWestRect(rect): the land registers the west extension's area; on a low-memory device (release mode) the west packs release
 *    AWAY_MS after the player is farther than RELEASE_R from it and beyond FILL_R from each pack (so the plan does not refetch them).
 *  Beacon `s2w:+<n> r<MB> p<west>` / `s2w:-<n> r<MB> p<west>` (<= 32 chars, counts only) when west packs fill / release. */
export type FocusRect={x0:number;z0:number;x1:number;z1:number};
export const FOCUS_HOLD_MS=10000,FOCUS_GATE_R=40,AWAY_MS=30000,AWAY_R=260;
const F={rect:null as FocusRect|null,gates:[] as {x:number;z:number}[],t:-1e9,west:null as FocusRect|null,awayFrom:null as FocusRect|null,farSince:-1e9};
export function areaFocus(rect:FocusRect|null,gates:readonly {x:number;z:number}[]=[]){
 const was=!!F.rect;F.rect=rect?{...rect}:null;F.gates=rect?gates.map(g=>({x:g.x,z:g.z})):[];F.t=now();
 if(was!==!!rect){alog('focus',rect?'in':'out');beacon(rect?'s2v:in focus':'s2v:out focus');}
}
/** `awayFrom` (the bowl): AWAY counts while the player is farther than AWAY_R from it (default: the west rect itself). */
export function areaWestRect(rect:FocusRect|null,awayFrom?:FocusRect|null){F.west=rect?{...rect}:null;F.awayFrom=rect&&awayFrom?{...awayFrom}:null;F.farSince=-1e9;}
/** stadium-land-b L2: one hook run at the end of every plan tick (PLAN_MS) with the player's state; null clears. No new timer. */
export type AreaPlanState={t:number;x:number;z:number;y:number;vx:number;vz:number;train:boolean};
let planHook:((s:AreaPlanState)=>void)|null=null;
export function areaPlanHook(fn:((s:AreaPlanState)=>void)|null){planHook=fn;}
/** Distance from a pack's tile box to a rect (0 = they meet); global packs = 0. Pure. */
export function rectPackDistance(p:AreaPack,r:FocusRect):number{if(!p.tile)return 0;const b=p.tb??p.bounds;if(!b)return 0;
 const dx=Math.max(r.x0-b[2],0,b[0]-r.x1),dz=Math.max(r.z0-b[3],0,b[1]-r.z1);return Math.hypot(dx,dz);}
const rectPointDistance=(r:FocusRect,x:number,z:number)=>Math.hypot(Math.max(r.x0-x,0,x-r.x1),Math.max(r.z0-z,0,z-r.z1));
/** The INSIDE keep set (pure): global packs, packs meeting the bowl rect, within gateR of a gate or keepR of the player. */
export function focusKeepSet(packs:readonly AreaPack[],rect:FocusRect,gates:readonly {x:number;z:number}[],px:number,pz:number,gateR=FOCUS_GATE_R,keepR=KEEP_R):Set<string>{
 const out=new Set<string>();for(const p of packs){if(!p.tile||rectPackDistance(p,rect)===0||packDistance(p,px,pz)<=keepR||gates.some(g=>packDistance(p,g.x,g.z)<=gateR))out.add(p.id);}return out;}
/** West packs (tile box meets the west rect) that may go AWAY: resident, beyond fillR of the player. Pure. */
export function westAwayRelease(packs:readonly AreaPack[],resident:ReadonlySet<string>,west:FocusRect,px:number,pz:number,fillR=FILL_R):string[]{
 return packs.filter(p=>p.tile&&resident.has(p.id)&&rectPackDistance(p,west)===0&&packDistance(p,px,pz)>fillR).map(p=>p.id);}
const isWest=(id:string)=>{const p=S.byId.get(id) as AreaPack|undefined;if(!F.west||!p)return false;const q=S.packs.find(x=>x.id===id);return !!q&&!!q.tile&&rectPackDistance(q,F.west)===0;};
function westBeacon(sign:string,n:number){if(!F.west||!n)return;let w=0;for(const id of S.resident)if(isWest(id))w++;beacon(`s2w:${sign}${n} r${areaStats().residentMB.toFixed(0)} p${w}`.slice(0,32));}
/** The keep set while the INSIDE focus has held FOCUS_HOLD_MS, else null. */
function focusKeep(t:number,px:number,pz:number):Set<string>|null{if(!F.rect||t-F.t<FOCUS_HOLD_MS)return null;return focusKeepSet(S.packs,F.rect,F.gates,px,pz);}
export function planTick(){
 const api=S.api;if(!api||S.phase==='off'||S.phase==='phase1')return;
 const t=now();
 // travel holds: commit when in or past the cap
 for(const h of [...S.holds]){for(const id of h.packs)if(S.resident.has(id))h.packs.delete(id);
  if(!h.packs.size||t>=h.until){S.holds.splice(S.holds.indexOf(h),1);S.guard={packs:new Set([...(t<S.guard.until?S.guard.packs:[]),...h.all]),until:t+ARRIVAL_GUARD_MS};beacon(`area:travel ${h.name} ${Math.round(t-h.t0)}ms miss${h.packs.size}`);try{h.commit();}catch{/* Town's own */}}}
 if(!S.holds.length&&!extPill)pill(false);
 if(hidden()||islandPaused()){if(S.lastWait!=='paused'){S.lastWait='paused';alog('skip',hidden()?'hidden':'paused');}return;}
 const px=Number.isFinite(S.px)?S.px:(S.m?.spawn?.x??103),pz=Number.isFinite(S.pz)?S.pz:(S.m?.spawn?.z??-20);
 const lead=S.train?TRAIN_LEAD_S:WALK_LEAD_S,urgent=urgentPacks();for(const h of S.holds)for(const id of h.packs)urgent.add(id);
 const fk=focusKeep(t,px,pz);if(fk)for(const id of [...urgent])if(!fk.has(id))urgent.delete(id);// stadium-land-b R4: inside the bowl only the keep set is urgent
 const ride=areaRide();S.urgent=urgent;if(ride&&S.queue.length>1)urgentFirst();
 // the WHOLE arrival set of a pending hold (not only its missing packs) and, for ARRIVAL_GUARD_MS after the commit, the set just arrived
 // in: the player is still at the departure point, so the budget release would otherwise free the destination's packs first
 const protect=landingKeep(lead);for(const h of S.holds)for(const id of h.all)protect.add(id);if(t<S.guard.until)for(const id of S.guard.packs)protect.add(id);
 if(fk)for(const id of protect)fk.add(id);// the keep ring by chunk sphere (landingKeep), a travel hold's set and the arrival guard stay too
 const plan=planResidency({packs:S.packs,resident:S.resident,pending:S.pending,px,pz,vx:S.vx,vz:S.vz,lead,
  extraR:.5*Math.max(0,S.py),points:[...S.viewers.values()],urgent,release:S.low&&!S.keep,evict:areaRefill()&&!airborne(),
  young:S.churn?new Set([...youngPacks(t),...protect]):protect,...(S.churn?{pressure:PRESSURE,releaseR:CHURN_RELEASE_R}:{})});
 // release (never what a hold waits on, never a pack being filled); churn fix: rate limited unless far over the budget
 let freedArr=0,freedN=0;const cap=releaseCap(S.churn,residentArr(),t-S.lastRel,lagArea(),airborne());
 let relW=0;for(const id of plan.release){if(freedN>=cap)break;if(protect.has(id)||S.pending.has(id))continue;const p=S.byId.get(id);if(!p)continue;
  if(isWest(id))relW++;for(const k of p.chunks)freedArr+=api.release(k);S.resident.delete(id);S.filledAt.delete(id);freedN++;}westBeacon('-',relW);
 if(fk)plan.fetch=plan.fetch.filter(id=>fk.has(id));// R4: nothing outside the keep set is fetched while inside
 // R4 inside: release what the keep set does not hold (no pressure condition); R8 away: the west packs on a release-mode device
 {let more:string[]=[];if(fk)more=[...S.resident].filter(id=>!fk.has(id));
  else if(F.west&&S.low&&!S.keep&&!F.rect){if(rectPointDistance(F.awayFrom??F.west,px,pz)>AWAY_R){if(F.farSince<0)F.farSince=t;if(t-F.farSince>=AWAY_MS)more=westAwayRelease(S.packs,S.resident,F.west,px,pz);}else F.farSince=-1e9;}
  let wn=0;for(const id of more){if(freedN>=RELEASE_MAX)break;if(protect.has(id)||S.pending.has(id)||!S.resident.has(id))continue;const p=S.byId.get(id);if(!p)continue;
   if(isWest(id))wn++;for(const k of p.chunks)freedArr+=api.release(k);S.resident.delete(id);S.filledAt.delete(id);freedN++;}
  if(more.length)alog('focusrel',`${fk?'in':'away'} ${more.length}`);westBeacon('-',wn);}
 if(freedN)S.lastRel=t;
 if(freedN){S.stats.releases+=freedN;beacon(`area:release ${freedN} ${(freedArr/1048576).toFixed(1)}MB`);alog('rel',`${plan.release.filter(id=>!S.resident.has(id)).slice(0,freedN).join(',')} p ${Math.round(px)},${Math.round(pz)}`);}
 // fetch (offline: wait; failed packs wait for their backoff)
 // area-ride: missing urgent packs first, up to URGENT_REQUESTS pending (then the plan's AREA_REQUESTS as before)
 if(!offline()){if(ride)urgentRefill(urgent);for(const id of plan.fetch){if(S.pending.size>=AREA_REQUESTS)break;if(S.pending.has(id))continue;const f=S.fails.get(id);if(f&&t<f.at)continue;startFetch(id,urgent.has(id));}}
 waitCheck(t,urgent);
 if(S.phase==='phase2'&&!S.pending.size&&!S.queue.length&&!plan.fetch.length){S.phase='resident';beacon(`area:phase2-done ${S.resident.size}/${S.packs.length}`);}
 if(S.shore&&allResident()){const f=S.shore;S.shore=null;beacon('area:shore-bake');try{f();}catch{/* Town's own */}}
 if(planHook)try{planHook({t,x:px,z:pz,y:S.py,vx:S.vx,vz:S.vz,train:S.train});}catch{/* the land's hook never stops the plan */}
 if(t-S.stats.lastBeacon>5000){S.stats.lastBeacon=t;const st=areaStats();beacon(`area:resident ${st.residentMB.toFixed(1)}MB ${st.chunks} x${st.popin}`);}
}
/** Packs a plan tick may release. rc-on: no cap without the churn fix or past 1.2 x the budget, else RELEASE_MAX (RELEASE_GAP_MS apart).
 *  lag_area: none while airborne unless past AIR_RELEASE_OVER x the budget; the over-budget burst is capped too unless past 2 x. Pure. */
export function releaseCap(churn:boolean,arr:number,sinceRel:number,lag:boolean,air:boolean):number{
 let cap=!churn||arr>1.2*NEAR_BUDGET?Infinity:sinceRel<RELEASE_GAP_MS?0:RELEASE_MAX;
 if(lag){if(air&&arr<=AIR_RELEASE_OVER*NEAR_BUDGET)cap=0;else if(cap===Infinity&&churn&&arr<=2*NEAR_BUDGET)cap=RELEASE_MAX;}
 return cap;
}
/** lag_area: the player is flying (AIR_Y m over the ground... y is the height Town reports) or moving faster than walking. */
function airborne(){return S.py>AIR_Y||Math.hypot(S.vx,S.vz)>FAST_MS;}
/** area-ride invariant: an urgent pack (keep ring / view) that is neither resident nor pending (fetching or queued) and not waiting for a
 *  retry backoff, for more than STUCK_MS = `ar:stuck <n>` (beacon, at most every 5 s; `stats.stuck` now, `stats.stuckMax`). Logs the set. */
function waitCheck(t:number,urgent:ReadonlySet<string>){
 const wait:string[]=[];for(const id of urgent){if(S.resident.has(id)||S.pending.has(id)){S.waitSince.delete(id);continue;}const f=S.fails.get(id);if(f&&t<f.at){S.waitSince.delete(id);continue;}if(!S.waitSince.has(id))S.waitSince.set(id,t);wait.push(id);}
 for(const id of [...S.waitSince.keys()])if(!wait.includes(id))S.waitSince.delete(id);
 let stuck=0;for(const id of wait)if(t-S.waitSince.get(id)!>STUCK_MS)stuck++;S.stats.stuck=stuck;if(stuck>S.stats.stuckMax)S.stats.stuckMax=stuck;
 const line=wait.length?`wait ${wait.join(',')} | pend ${[...S.pending].map(id=>id+(S.queue.some(j=>j.pack===id)?'q':'')+(urgent.has(id)?'!':'')).join(',')} | p ${Math.round(S.px)},${Math.round(S.pz)} y${Math.round(S.py)}${S.train?' train':''}${airborne()?' air':''}`:'';
 if(line!==S.lastWait){S.lastWait=line;alog('tick',line||'no wait');}
 if(stuck&&t-S.lastStuckBeacon>5000){S.lastStuckBeacon=t;beacon(`ar:stuck ${stuck}`);}
}
/** area-ride: request the missing urgent packs (nearest first, not pending, not in a retry backoff) up to URGENT_REQUESTS pending. No plan,
 *  no release: urgent packs are fetched past the budget by planResidency anyway; the tick's releases bring memory back. Cheap (the
 *  urgentPacks sphere scan, ~1000 chunks). */
function urgentRefill(urg?:ReadonlySet<string>){
 if(!S.api||S.phase==='off'||S.phase==='phase1'||offline()||hidden()||islandPaused()||S.pending.size>=URGENT_REQUESTS)return;
 const u=urg??urgentPacks();S.urgent=u;const t=now(),miss:{id:string;d:number}[]=[];
 for(const p of S.packs){if(!u.has(p.id)||S.resident.has(p.id)||S.pending.has(p.id))continue;const f=S.fails.get(p.id);if(f&&t<f.at)continue;miss.push({id:p.id,d:packDistance(p,S.px,S.pz)});}
 miss.sort((a,b)=>a.d-b.d||(a.id<b.id?-1:1));for(const m of miss){if(S.pending.size>=URGENT_REQUESTS)break;startFetch(m.id,true);}
}
/** area-ride: one urgentRefill after the current task (a jump seen in Town's frame, an upload finished in the area rAF). */
function refillSoon(){if(S.soon||typeof setTimeout!=='function')return;S.soon=true;setTimeout(()=>{S.soon=false;try{urgentRefill();}catch{/* next tick */}},0);}
/** area-ride: queue jobs not started yet, urgent first (stable); a started job keeps its place (its slots are half filled). */
function urgentFirst(){const head=S.queue.filter(j=>j.k>0),rest=S.queue.filter(j=>j.k===0);const u=rest.filter(j=>S.urgent.has(j.pack)),o=rest.filter(j=>!S.urgent.has(j.pack));S.queue=[...head,...u,...o];}
function youngPacks(t:number){const y=new Set<string>();for(const [id,at] of S.filledAt)if(t-at<MIN_RES_MS)y.add(id);return y;}
function residentArr(){let n=0;for(const id of S.resident)n+=S.byId.get(id)?.arr??0;return n;}
function startFetch(id:string,urg=false){
 const m=S.m;if(!m)return;S.pending.add(id);const t0=now();alog('start',`${id}${urg?' !':''} p${S.pending.size} q${S.queue.length}`);
 fetchAreaPack(m,id).then((pack:Pack)=>{if(!S.m||S.m!==m){return;}S.stats.bytesIn+=pack.bytes;S.fails.delete(id);
  S.queue.push({pack:id,chunks:pack.chunks,k:0,done:pack.done});beacon(`area:fill ${id} ${Math.round(now()-t0)}ms`);alog('got',`${id} ${Math.round(now()-t0)}ms ${pack.chunks.length}c q${S.queue.length}`);if(areaRide()&&S.queue.length>1)urgentFirst();kick();},
 (e:unknown)=>{if(S.m!==m)return;S.pending.delete(id);S.stats.fails++;alog('fail',id);const f=S.fails.get(id)??{n:0,at:0};f.n++;f.at=now()+Math.min(RETRY_MAX_MS,RETRY_MIN_MS*2**(f.n-1));S.fails.set(id,f);
  beacon(('area:retry '+id+' '+f.n+' '+String((e as Error)?.message??e)).slice(0,72));});
}
function kick(){if(S.raf||typeof requestAnimationFrame!=='function'){if(typeof requestAnimationFrame!=='function')while(S.queue.length)uploadSlice(Infinity);return;}S.lastRaf=now();S.raf=requestAnimationFrame(frame);}
function frame(){
 S.raf=0;if(islandPaused())return;/* rc-area: resumed by the cover listener (startAreaPhase2) */const t=now(),dt=t-S.lastRaf;S.lastRaf=t;
 if(lagArea()){const b=frameBudget(),plan=beatPlan(t-S.townAt,S.townGap,dt,S.skips,b);if(plan.skip)S.skips++;else{S.skips=0;S.beats++;uploadSlice(plan.bytes,plan.ms);}}
 else if(dt>LATE_FRAME_MS&&S.skips<MAX_SKIPS){S.skips++;}else{S.skips=0;const b=frameBudget();uploadSlice(b.bytes,b.ms);}
 if(S.queue.length)S.raf=requestAnimationFrame(frame);
}
/** lag_area: this animation frame's upload plan. `since` = ms since Town's last rendered frame, `gap` = Town's frame interval (EMA).
 *  Town not drawing (no frame for 250 ms: a menu, a cover) = every beat is spare. A beat right after Town's frame (since < 0.6 x gap)
 *  is spare: AREA_FILL_MS / AREA_BEAT_BYTES (or less: the pace budget). Otherwise (Town draws in this beat) or a late frame: skip, at
 *  most MAX_SKIPS in a row, then ONE chunk (bytes 1: the first fill of a slice always runs). Pure (tests). */
export function beatPlan(since:number,gap:number,dt:number,skips:number,b:{bytes:number;ms:number}):{skip:boolean;bytes:number;ms:number}{
 const spare=since>=250||since<Math.max(4,gap*.6),late=dt>LATE_FRAME_MS;
 if(spare&&!late)return {skip:false,bytes:Math.min(b.bytes,AREA_BEAT_BYTES),ms:Math.min(b.ms,AREA_FILL_MS)};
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
  if(job.k>=job.chunks.length){S.queue.shift();job.chunks=[];S.pending.delete(job.pack);S.resident.add(job.pack);S.filledAt.set(job.pack,now());S.stats.fills++;done++;if(F.west&&isWest(job.pack))westBeacon('+',1);alog('up',`${job.pack}${S.urgent.has(job.pack)?' !':''} q${S.queue.length}`);if(job.done)finished.push(job.done);}}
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
