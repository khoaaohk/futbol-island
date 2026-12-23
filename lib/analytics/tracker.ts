/**
 * Browser side of the visit counter (Oct 7 2026). Mounted once by components/VisitTracker.tsx in production on Vercel.
 *
 * Privacy: no cookies, no localStorage. The only id is a random per-tab session id in sessionStorage (it dies with the tab,
 * and a tab idle for 30 min starts a new one). Nothing is sent under Do-Not-Track / Global Privacy Control, to automated
 * browsers (Playwright), in ?preview=all testing sessions or on the *-lab review pages.
 *
 * Requests: one `start` when a session begins, then a `beat` (foreground ms, area split, page views since the last beat)
 * on visibilitychange→hidden and pagehide, plus a safety beat every 3 min ±20% jitter while visible. That is ~3–6 small
 * sendBeacon writes per session; later page views ride along in the next beat instead of sending their own request.
 *
 * Heat budget: no render work (the component returns null). At most one timer, and only while the tab is visible and
 * someone touched it in the last 10 minutes; hidden or idle tabs hold no timer at all.
 *
 * Where on the island (Oct 8 2026): the same beat also carries foreground time per named place (`pl`), per activity (`ac`)
 * and seconds per 20 m heat-map cell (`c`, top MAX_BEAT_CELLS). No new requests, no timers, no frame loop: the island's
 * existing frame calls islandFrame() (two comparisons per frame; a position sample every ~5 s), components call
 * enterActivity() when they open (a module variable, like enterArea), and the split happens in flush(). Only totals per
 * fixed id leave the tab: never a position list, an order of places or a time per position. Time with no input or movement
 * for ACTIVITY_IDLE_MS is booked as `idle` and never counted toward a place or a cell.
 *
 * Learning counters (Oct 9 2026): count(id,n) adds n to a module map (no re-render, no timer, no request) at the moment a
 * learning event already happens (a lesson opens, a quiz answer is picked, a walkthrough step shows…). The map rides along in
 * the next beat as `k:{id:n}`: fixed ids from countIds.ts only, the busiest MAX_BEAT_COUNTS, and only as many as keep the
 * beacon under BEACON_BUDGET bytes; the rest carry to the next beat (a hide also drains up to MAX_DRAIN_BEATS extra small
 * beats, so a tab that closes keeps its counts). A session's start may carry `f`, coarse progress/settings buckets read once
 * by startFlags.ts (VisitTracker passes it in; this file reads no storage of the game's).
 */
import type {Area} from './core';
import {MAX_BEAT_COUNTS,MAX_COUNT_VALUE,isCountId,isPlayMode,type PlayMode,type StartFlags} from './countIds';
import {engineOf,searchId} from './searchIds';
import {ACTIVITY_IDS,ACTIVITY_IDLE_MS,MAX_BEAT_CELLS,PASSIVE_ACTIVITIES,SAMPLE_MAX_MS,SAMPLE_MS,cellOf,type ActivityId,type PlaceId} from './islandIds';

export const ENDPOINT='/api/visit';
export const PING_MS=180_000;
/** Nov 13 2026: a new session off the island, and the island once it can say its play mode, send one early beat this soon (not 3 min later), so the
 *  admin "On now" card knows the page and the mode from the first ping. At most one pending at a time; it is an ordinary beat. */
export const EARLY_BEAT_MS=3000;
export const PING_JITTER=0.2;
export const IDLE_MS=10*60_000;
export const SESSION_IDLE_MS=30*60_000;
export const MAX_PINGS=80;// 4 h of safety beats per session; the hide/pagehide beat still counts the rest
const SESSION_KEY='fi-visit',SKIP_KEY='fi-visit-off';
/** A beacon never grows past this (the server's MAX_BODY_BYTES is 4096; the rest is slack). Counts are fitted under it. */
export const BEACON_BUDGET=4000;
/** Extra count-only beats a hide may send when the counts did not all fit (each still one small sendBeacon). */
export const MAX_DRAIN_BEATS=2;

export type TrackerEnv={
 window:Pick<Window,'addEventListener'|'removeEventListener'|'setTimeout'|'clearTimeout'|'location'>&{doNotTrack?:string|null};
 document:Pick<Document,'addEventListener'|'removeEventListener'|'visibilityState'|'referrer'>;
 navigator:{doNotTrack?:string|null;globalPrivacyControl?:boolean;webdriver?:boolean;maxTouchPoints?:number;sendBeacon?:(url:string,data:BodyInit)=>boolean};
 storage:Pick<Storage,'getItem'|'setItem'>|null;
 now:()=>number;
 random:(n:number)=>Uint8Array;
 fetch?:typeof fetch;
 /** Coarse progress/settings buckets for the session's start (lib/analytics/startFlags.ts). Called once per new session. */
 flags?:()=>StartFlags|null;
 /** Oct 15 2026 (live sessions): two yes/no marks for the start (lib/analytics/deviceMarks.ts readDeviceMarks). Once per new session. */
 marks?:()=>{returning:boolean;hasCode:boolean}|null;
 /** Oct 16 2026 (players): the start's one player key, a save code or the install id (lib/analytics/deviceMarks.ts readPlayerKey). */
 player?:()=>{ph:string}|{pi:string}|null;
 allowLocalhost?:boolean;
 /** Nov 13 2026: this device is staff (lib/analytics/staff.ts, set by /admin): the tracker sends nothing at all. */
 staff?:()=>boolean;
};

/** Nov 13 2026: how the island is being played, read once per beat (`m`: 's' Just me, 'w' With other players, 'p' With friends).
 *  The island (components/Town.tsx) registers the reader; other pages have none and send no `m`. Returns the cleanup. */
let playModeSource:(()=>PlayMode|null)|null=null;
export function setPlayModeSource(fn:()=>PlayMode|null):()=>void{playModeSource=fn;live?.soon();return()=>{if(playModeSource===fn)playModeSource=null;};}
/** The letter for the next beat, or null (no reader, a reader that threw, or a value off the list). */
export function playModeNow():PlayMode|null{try{const m=playModeSource?.()??null;return isPlayMode(m)?m:null;}catch{return null;}}

let currentOverride:Area|null=null;
const overrideListeners=new Set<()=>void>();
/** Lets a surface without its own route (the Paths menu over the island) attribute its foreground time. Returns a cleanup. */
export function enterArea(area:Area):()=>void{
 for(const l of overrideListeners)l();currentOverride=area;
 return()=>{if(currentOverride!==area)return;for(const l of overrideListeners)l();currentOverride=null;};
}

/** Activities pushed by open components (top wins); `frameMode` is what the island's frame says the player is doing. */
const activityStack:{id:ActivityId}[]=[];
let frameMode:ActivityId|null=null;
let live:{flush():void;sample(x:number,z:number,lookup:(x:number,z:number)=>PlaceId):void;now():number;soon():void}|null=null;
let nextSample=-Infinity;
const VALID_ACTIVITY=new Set<string>(ACTIVITY_IDS);
/** A component that is open (pop-up book, arcade game, exhibit, menu…) attributes its time to `id`. Returns a cleanup. */
export function enterActivity(id:ActivityId):()=>void{
 if(!VALID_ACTIVITY.has(id))id='other';
 const token={id};live?.flush();activityStack.push(token);localChanged();
 return()=>{const i=activityStack.indexOf(token);if(i<0)return;live?.flush();activityStack.splice(i,1);localChanged();};
}
/**
 * Nov 14 2026 (smart welcome, lib/welcome/tallyLive.ts): the SAME activity classification, read on the device. A watcher is told
 * when the open activity changes (a component opened or closed, the island frame's base mode changed); it reads localActivity().
 * Works with the tracker off (dev, DNT, localhost) and never sends anything: the tally stays in this browser (and in a save code).
 */
const localWatchers=new Set<()=>void>();
function localChanged(){for(const w of localWatchers)try{w();}catch{}}
export function watchLocalActivity(fn:()=>void):()=>void{localWatchers.add(fn);return()=>{localWatchers.delete(fn);};}
/** The top open component's activity, else the island frame's base mode, else null (the caller falls back to the page). */
export const localActivity=():ActivityId|null=>activityStack.length?activityStack[activityStack.length-1].id:frameMode;
/**
 * Called from the island's existing frame (components/Town.tsx), never from a loop of its own. `mode` is the frame's base
 * activity (walk/ride/fly/lesson/quiz/watch); `lookup` maps x/z to a place (lib/analytics/islandPlaces.ts, island bundle
 * only). Does nothing when the tracker is off (dev, DNT, preview…). Per frame: a comparison; every SAMPLE_MS: one sample.
 */
export function islandFrame(x:number,z:number,mode:ActivityId,lookup:(x:number,z:number)=>PlaceId){
 if(mode!==frameMode){live?.flush();frameMode=mode;localChanged();}
 if(!live)return;
 const t=live.now();if(t<nextSample)return;nextSample=t+SAMPLE_MS;
 live.sample(x,z,lookup);
}

/** Dec 22 2026 (sandEvents.ts): one open surface gets the same ACTIVE foreground ms flush() books (hidden and idle time left out), on
 *  top of the area / place / activity split, which is not changed: nothing is moved or counted twice there. No timer, no request. */
let activeSink:((ms:number)=>void)|null=null;
/** Start timing (the time before it is booked first). `settle()` books the time up to now; `stop()` settles and ends it. */
export function timeActive(fn:(ms:number)=>void):{settle():void;stop():void}{
 live?.flush();activeSink=fn;
 return {settle(){if(activeSink===fn)live?.flush();},stop(){if(activeSink!==fn)return;live?.flush();activeSink=null;}};
}

/** Hooks run at the start of a real pagehide (the tab closing or navigating away), before its final beat, so a last count()
 *  still rides it (lib/analytics/partyEvents.ts: the host's party bands). Not run on a mere hide. Returns the cleanup. */
const pageHideHooks=new Set<()=>void>();
/** The `rt` mark this tab's current session started with (1 = the device had played here before, 0 = new device, null = not sent).
 *  Read by lib/analytics/partyRetentionEvents.ts for `mp:guest_new` (Phase C, off by default). Never leaves the device on its own. */
let startRt:0|1|null=null;
export const sessionStartRt=():0|1|null=>startRt;
/** Nov 20 2026 (siteFunnelIds.ts sf:rs_): the session this page load STARTED came from a search engine or AI assistant. A module
 *  variable only (no storage), so it is false again after a reload; read at a Play tap on a site page. Never sent on its own. */
let startSearch=false;
export const sessionFromSearch=():boolean=>startSearch;
export function onPageHide(fn:()=>void):()=>void{pageHideHooks.add(fn);return()=>{pageHideHooks.delete(fn);};}
/** Dec 2 2026 (lag field, lib/perf/frameStats.ts): hooks run at the start of every beat (timer, hide, pagehide), so totals kept
 *  outside the counter map are counted just in time to ride that beat. Never throw into the beat. Returns the cleanup. */
const beforeBeatHooks=new Set<()=>void>();
export function onBeforeBeat(fn:()=>void):()=>void{beforeBeatHooks.add(fn);return()=>{beforeBeatHooks.delete(fn);};}
/** Learning counters waiting for the next beat (id → n). Only filled while a tracker runs. */
const countAcc=new Map<string,number>();
/** Nov 13 2026 (scripts/smoke-fishing.mjs, the "can a kid fish" release check): a test-only tally of every count() whose id
 *  passes the same allowlist the beat uses, kept even while the tracker is off (localhost, automation), so a headless check can
 *  see that fi:start / fi:cast / fi:land were really counted. Null (and never touched) unless startCountProbe() runs, which
 *  components/Town.tsx does only off a production host AND when the page opted in (lib/dev/debugHooks.ts countProbeAllowed). */
let probe:Map<string,number>|null=null;
/** Start the probe (idempotent); returns a reader of the totals so far. Sends nothing. */
export function startCountProbe():()=>Record<string,number>{const p=probe??=new Map();return()=>Object.fromEntries(p);}
/**
 * Count a learning event: a map increment and nothing else (no state, no timer, no request). Unknown ids are ignored, so a
 * lesson that is not in the generated allowlist (a Learning Journey's practice scene) is simply not counted.
 */
export function count(id:string,n=1){
 if(!Number.isInteger(n)||n<1||!isCountId(id))return;
 if(probe)probe.set(id,(probe.get(id)||0)+n);
 if(!live)return;
 countAcc.set(id,Math.min(10_000,(countAcc.get(id)||0)+n));
}
/** Take the busiest counts that fit in `room` bytes (≤ MAX_BEAT_COUNTS ids, ≤ MAX_COUNT_VALUE each); the rest stay for later.
 *  (Exported for tests: the heaviest real beat, every place + every activity + 64 cells + 64 count ids, is ~3.9 KB, so this
 *  byte guard only binds on beats heavier than the game produces today.) */
export function takeCounts(room:number):Record<string,number>|null{
 if(!countAcc.size)return null;
 const sorted=[...countAcc].sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:a[0]>b[0]?1:0)).slice(0,MAX_BEAT_COUNTS);
 const out:Record<string,number>={};let bytes=6;// ,"k":{}
 for(const [id,n] of sorted){const v=Math.min(n,MAX_COUNT_VALUE),add=id.length+String(v).length+4;if(bytes+add>room)break;bytes+=add;out[id]=v;}
 if(!Object.keys(out).length)return null;
 for(const [id,v] of Object.entries(out)){const left=(countAcc.get(id)||0)-v;if(left>0)countAcc.set(id,left);else countAcc.delete(id);}
 return out;
}

const areaOf=(path:string):Area=>{const top='/'+(path.split('/')[1]||'');return top==='/play'?'island':top==='/arcade'?'arcade':top==='/museum'?'museum':top==='/konbini'?'konbini':top==='/shop'?'shop':top==='/controller'?'controller':'other';};

/** Why this browser sends nothing, or null when it may count. */
export function skipReason(env:TrackerEnv):string|null{
 const n=env.navigator;
 if(n.doNotTrack==='1'||n.doNotTrack==='yes'||env.window.doNotTrack==='1'||n.globalPrivacyControl===true)return 'dnt';
 if(n.webdriver)return 'automation';
 try{if(env.staff?.())return 'staff';}catch{}
 const {hostname,pathname,search}=env.window.location;
 if(!env.allowLocalhost&&/^(localhost|127\.|0\.0\.0\.0|\[::1\]|192\.168\.|10\.)/.test(hostname))return 'local';
 if(/-lab(\/|$)/.test(pathname))return 'lab';
 // Oct 12 2026: an admin tab stays off for good (like ?preview=all), so reloading the game from the dashboard's tab (Back,
 // then a refresh) does not count the admin as a player. sessionStorage only: it ends with the tab.
 if(/^\/admin(\/|$)/.test(pathname)){try{env.storage?.setItem(SKIP_KEY,'1');}catch{}return 'admin';}
 const q=new URLSearchParams(search);
 if(q.get('preview')==='all'||q.has('unlock')||q.has('testCoins')){try{env.storage?.setItem(SKIP_KEY,'1');}catch{}return 'preview';}
 try{if(env.storage?.getItem(SKIP_KEY)==='1')return 'preview';}catch{}
 return null;
}

/** The referring site's HOST only (never its path or query), or null for no referrer, an unparseable one or our own site. */
export function referrerHost(referrer:string|null|undefined,ownHost:string):string|null{
 try{if(!referrer)return null;const u=new URL(referrer);if(u.protocol!=='http:'&&u.protocol!=='https:')return null;const h=u.hostname.toLowerCase();return h&&h!==ownHost.toLowerCase()?h:null;}catch{return null;}
}
/** The `?from=` tag of a printed or shared link (or `utm_source`), sanitised: letters, digits and dashes, at most 24, lower case.
 *  The game's own return trips (?from=arcade|konbini|museum|shop, next.config.mjs) are not campaigns and give null. */
export const RETURN_FROM=['arcade','konbini','museum','shop'] as const;
export function campaignTag(search:string):string|null{
 let q:URLSearchParams;try{q=new URLSearchParams(search);}catch{return null;}
 for(const key of ['from','utm_source']){
  const v=(q.get(key)||'').trim().toLowerCase();
  if(!v||(key==='from'&&(RETURN_FROM as readonly string[]).includes(v)))continue;
  return /^[a-z0-9-]{1,24}$/.test(v)?v:null;
 }
 return null;
}

/** Rooms R2 (lib/rooms): an in-page room has no route change, so it reports its page view itself: '/konbini' on entry, '/play' on
 *  the way back: the same two page views (and area time) a trip through the room PAGE counts. No-op without a running tracker. */
let livePageview:((p:string)=>void)|null=null;
export function virtualPageview(path:string){try{livePageview?.(path);}catch{/* never breaks the room */}}
export function startTracker(env:TrackerEnv){
 if(skipReason(env))return null;
 const {window:w,document:d,navigator:n}=env;
 let session='',isNew=false,path='/',lastPv={path:'',at:-1e9};
 let visibleSince:number|null=d.visibilityState==='visible'?env.now():null,lastInput=env.now();
 let timer:number|null=null,pings=0;
 let acc=0,pend=0;const areaAcc:Partial<Record<Area,number>>={};
 // Where on the island: the current place (from the last sample), per-place / per-activity ms and per-cell ms since the last beat.
 let place:PlaceId|null=null,lastActive=env.now(),lastSampleAt=-1,lastX=NaN,lastZ=NaN;
 const placeAcc:Partial<Record<PlaceId,number>>={},activityAcc:Partial<Record<ActivityId,number>>={},cellAcc=new Map<number,number>();
 const add=<K extends string>(o:Partial<Record<K,number>>,k:K,ms:number)=>{o[k]=(o[k]||0)+ms;};
 /** What the player is doing now: the top open component, else the island frame's base, else the page. */
 function activityNow(area:Area):ActivityId{
  if(activityStack.length)return activityStack[activityStack.length-1].id;
  switch(area){
   case 'island':return frameMode==='walk'&&place==='deep_sea_boat'?'boat':frameMode??'other';
   case 'paths':return 'paths';case 'arcade':return 'arcade_lobby';case 'museum':return 'museum_hall';
   case 'konbini':return 'konbini_shop';case 'shop':return 'kit_shop';case 'controller':return 'controller';default:return 'other';
  }
 }
 /** Place time and heat-map cells count only in the island's world view: not in menus or Paths, and never idle. */
 const inWorld=(area:Area)=>area==='island'&&!activityStack.some(a=>a.id==='menu'||a.id==='paths');
 const idleCut=(act:ActivityId)=>PASSIVE_ACTIVITIES.includes(act)?IDLE_MS:ACTIVITY_IDLE_MS;

 const newId=()=>{let s='';for(const x of env.random(22))s+='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[x&63];return s;};
 function loadSession(){
  const wall=Date.now();
  try{const raw=env.storage?.getItem(SESSION_KEY);if(raw){const o=JSON.parse(raw);if(typeof o.id==='string'&&wall-o.at<SESSION_IDLE_MS){session=o.id;isNew=false;return;}}}catch{}
  session=newId();isNew=true;pings=0;
 }
 const touchSession=()=>{try{env.storage?.setItem(SESSION_KEY,JSON.stringify({id:session,at:Date.now()}));}catch{}};

 function send(body:Record<string,unknown>){
  const json=JSON.stringify(body);touchSession();
  try{if(n.sendBeacon&&n.sendBeacon(ENDPOINT,json))return;}catch{}
  try{void env.fetch?.(ENDPOINT,{method:'POST',body:json,keepalive:true,headers:{'Content-Type':'text/plain'}}).catch(()=>{});}catch{}
 }
 /** Move the visible-and-active time since the last flush into the counters, attributed to the current area. */
 function flush(){
  if(visibleSince===null)return;
  const t=env.now(),end=Math.min(t,lastInput+IDLE_MS),from=visibleSince,ms=Math.max(0,end-from);
  visibleSince=t;if(!ms)return;
  acc+=ms;const area=currentOverride??areaOf(path);areaAcc[area]=(areaAcc[area]||0)+ms;
  // Split the same span into active (→ activity, and place when in the world) and idle (no input/movement for a while).
  const act=activityNow(area),activeMs=Math.max(0,Math.min(end,Math.max(from,lastActive+idleCut(act)))-from);
  if(activeMs>0){add(activityAcc,act,activeMs);if(place&&inWorld(area))add(placeAcc,place,activeMs);activeSink?.(activeMs);}
  if(ms-activeMs>0)add(activityAcc,'idle',ms-activeMs);
 }
 /** Input or movement: book any idle stretch before it ends. */
 function markActive(t:number){if(t-lastActive>ACTIVITY_IDLE_MS)flush();lastActive=t;}
 /** One island sample (every ~5 s from the island's frame): movement counts as activity, the place may change, and the
  *  time since the last sample (capped, so a sleeping frame loop adds nothing) goes to the 20 m cell under the player. */
 function sample(x:number,z:number,lookup:(x:number,z:number)=>PlaceId){
  const t=env.now();
  if(Number.isFinite(lastX)&&Math.hypot(x-lastX,z-lastZ)>1)markActive(t);
  lastX=x;lastZ=z;
  const p=lookup(x,z);if(p!==place){flush();place=p;}
  const gap=lastSampleAt<0?SAMPLE_MS:Math.min(SAMPLE_MAX_MS,t-lastSampleAt);lastSampleAt=t;
  const area=currentOverride??areaOf(path);
  if(visibleSince===null||!inWorld(area)||t-lastActive>idleCut(activityNow(area)))return;
  const c=cellOf(x,z);if(c>=0)cellAcc.set(c,(cellAcc.get(c)||0)+gap);
 }
 /** Send what accumulated since the last beat; nothing at all when there is under a second and no page view. */
 function beat(){
  for(const f of beforeBeatHooks)try{f();}catch{}
  flush();
  if(acc<1000&&!pend&&!countAcc.size)return;
  const round=(o:Record<string,number|undefined>)=>{const r:Record<string,number>={};for(const [k,v] of Object.entries(o)){const n=Math.round(v||0);if(n>0)r[k]=n;}return r;};
  const a=round(areaAcc),body:Record<string,unknown>={v:1,t:'beat',s:session,p:path,e:Math.round(acc),a,n:Math.min(pend,100)};
  const pl=round(placeAcc),ac=round(activityAcc);if(Object.keys(pl).length)body.pl=pl;if(Object.keys(ac).length)body.ac=ac;
  const m=playModeNow();if(m)body.m=m;
  // Heat-map cells: whole seconds, the busiest MAX_BEAT_CELLS only (keeps the beacon small).
  const cells=[...cellAcc].map(([k,ms])=>[k,Math.round(ms/1000)] as const).filter(([,s])=>s>0).sort((x,y)=>y[1]-x[1]||x[0]-y[0]).slice(0,MAX_BEAT_CELLS);
  if(cells.length)body.c=Object.fromEntries(cells);
  const k=takeCounts(BEACON_BUDGET-JSON.stringify(body).length);if(k)body.k=k;
  send(body);
  acc=0;pend=0;for(const o of [areaAcc,placeAcc,activityAcc] as Record<string,number>[])for(const k of Object.keys(o))delete o[k];cellAcc.clear();
 }
 const stopTimer=()=>{if(timer!==null){w.clearTimeout(timer);timer=null;}};
 let early:number|null=null;
 const soon=()=>{if(early!==null||d.visibilityState!=='visible')return;early=w.setTimeout(()=>{early=null;beat();},EARLY_BEAT_MS);};
 const stopEarly=()=>{if(early!==null){w.clearTimeout(early);early=null;}};
 function schedule(){
  if(timer!==null||d.visibilityState!=='visible'||pings>=MAX_PINGS||env.now()-lastInput>IDLE_MS)return;
  const jitter=1-PING_JITTER+2*PING_JITTER*(env.random(1)[0]/255);
  timer=w.setTimeout(()=>{timer=null;pings++;beat();schedule();},Math.round(PING_MS*jitter));
 }
 /** The tab is on screen and not a prerender (Chrome speculation rules, Safari's preload). */
 let waiting=false;
 const shown=()=>d.visibilityState==='visible'&&!(d as {prerendering?:boolean}).prerendering;
 function pageview(p:string){
  const t=env.now();
  if(p===lastPv.path&&t-lastPv.at<1000)return;// React strict-mode double effects
  if(/^\/admin(\/|$)|-lab(\/|$)/.test(p))return;
  flush();path=p;lastPv={path:p,at:t};
  if(!isNew){pend++;schedule();return;}// rides along in the next beat
  // Nov 13 2026 (owner: returning players with 0–11 s): a tab opened or restored in the BACKGROUND, or a page the browser
  // prerenders, is not a visit until someone sees it. Its start waits for the tab to be shown (onVisibility starts it then).
  if(!shown()){waiting=true;return;}
  waiting=false;
  const body:Record<string,unknown>={v:1,t:'start',s:session,p};
  {
   isNew=false;
   const r=referrerHost(d.referrer,w.location.hostname);if(r)body.r=r;
   const q=new URLSearchParams(w.location.search),u:Record<string,string>={};
   for(const k of ['source','medium','campaign']){const v=q.get('utm_'+k);if(v)u[k]=v.slice(0,100);}
   // A printed link's tag (Oct 15 2026: the QR card is https://futbolisland.app/?from=flyer) rides as the source when no utm_source.
   const tag=campaignTag(w.location.search);if(tag&&!u.source)u.source=tag;
   if(Object.keys(u).length)body.u=u;
   // Nov 10 2026 (searchIds.ts): an arrival from a search engine or AI assistant counts once per (landing page, engine name),
   // on the next beat. The engine comes from the referrer host above, else from a link's utm_source; no query text is read.
   {const eng=engineOf(r)||engineOf(u.source);if(eng)count(searchId(p,eng));startSearch=!!eng;}
   startRt=null;try{const m=env.marks?.();if(m){body.rt=m.returning?1:0;body.hc=m.hasCode?1:0;startRt=body.rt as 0|1;}}catch{}
   try{const k=env.player?.();if(k)Object.assign(body,'ph' in k?{ph:k.ph}:{pi:k.pi});}catch{}
   if((n.maxTouchPoints||0)>1)body.tp=1;
   try{const f=env.flags?.();if(f&&Object.keys(f).length)body.f=f;}catch{}
  }
  send(body);schedule();if(areaOf(p)!=='island')soon();// the island asks once it can say its mode (setPlayModeSource)
 }
 const onInput=()=>{const t=env.now();if(visibleSince!==null&&t-lastInput>IDLE_MS){flush();visibleSince=t;}lastInput=t;markActive(t);schedule();};
 /** Counts that did not fit the hide beat go out in up to MAX_DRAIN_BEATS small count-only beats (no time, no page views). */
 const drain=()=>{for(let i=0;i<MAX_DRAIN_BEATS&&countAcc.size;i++){const body:Record<string,unknown>={v:1,t:'beat',s:session,p:path};const k=takeCounts(BEACON_BUDGET-JSON.stringify(body).length);if(!k)break;body.k=k;send(body);}};
 const onHide=(e?:Event)=>{if(e?.type==='pagehide')for(const f of pageHideHooks)try{f();}catch{}beat();drain();visibleSince=null;stopTimer();};
 function onVisibility(){
  if(d.visibilityState==='visible'){
   if(visibleSince!==null){if(waiting&&shown()){lastPv={path:'',at:-1e9};pageview(path);}return;}
   const old=session;loadSession();
   lastInput=lastActive=env.now();visibleSince=env.now();
   if(session!==old||waiting){lastPv={path:'',at:-1e9};pageview(path);}else schedule();
  }else onHide();
 }
 overrideListeners.add(flush);
 live={flush,sample,now:env.now,soon};nextSample=-Infinity;
 loadSession();livePageview=pageview;
 d.addEventListener('visibilitychange',onVisibility);
 d.addEventListener('prerenderingchange',onVisibility);
 w.addEventListener('pagehide',onHide);
 w.addEventListener('pointerdown',onInput,{capture:true,passive:true});
 w.addEventListener('keydown',onInput,{capture:true,passive:true});
 return {
  pageview,
  stop(){if(livePageview===pageview)livePageview=null;overrideListeners.delete(flush);live=null;countAcc.clear();stopTimer();stopEarly();d.removeEventListener('visibilitychange',onVisibility);d.removeEventListener('prerenderingchange',onVisibility);w.removeEventListener('pagehide',onHide);w.removeEventListener('pointerdown',onInput,{capture:true});w.removeEventListener('keydown',onInput,{capture:true});},
  /** Test hooks. */
  state:()=>({session,timer:timer!==null,acc,pend,pings,path,place,activity:activityNow(currentOverride??areaOf(path)),cells:cellAcc.size,counts:Object.fromEntries(countAcc)}),
 };
}
