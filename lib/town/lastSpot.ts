/**
 * Last spot (owner, Dec 7 2026): "for returning players that have the island downloaded already, can we place them back to the spot
 * where they last left off the game?" Starts stay WALKING (owner: "jetpack is unlocked for everyone ... only want them to start off
 * walking").
 *
 * SAVE (Town, this device only, localStorage `fi2-last-spot-v1` = {v, x, z, yaw, bake, at}): the last SAFE ground point (walk or a
 * ride on the ground, not in water, not on the railway / a platform, not in a match / lesson / seat / truck / train / zipline / tunnel,
 * not during a map-travel hold, clear of every collider), written at most every LAST_SPOT_SAVE_MS when it moved, and on
 * visibilitychange hidden / pagehide. Flying / riding / swimming never overwrite it: the last ground point stays. Nothing leaves the device.
 * DECIDE (title only: `armLastSpot()` from lastSpotArm.ts; islandPacks.loadManifest awaits it once, BEFORE the phase-1 view / title prefetch): resume when
 * the player is returning (`fi2-welcome-v1` set), the save is valid, < 30 days old (and not from the future beyond a skew), its bake id
 * equals the manifest's, and EVERY pack of the phase-1 view at that spot is in Cache Storage (bounded by LAST_SPOT_DECIDE_MS; a timeout
 * = the square). Town reads the outcome once at mount (`takeLastSpotStart`), which also locks it (a decision still running = square).
 * `&lastspot=0` = today's square start; `&lastspot=1` = forced on any profile (still needs a valid save + cached packs).
 * Tiny, no imports (the title bundle reads it; islandPacks.ts reaches it via globalThis.__fiStartHook). Tests: tests/last-spot.cjs.
 */
/** stadium-S1 / S1b (MEMORY-RULES R12a): a guard the new stadium installs when it is mounted (stadium2Lazy.setStadium2Mounted): a spot
 *  inside the new bowl or on a gate threshold is offered as the Main Entrance plaza instead. No guard (switch off): unchanged. This module
 *  keeps no imports (tests/last-spot.cjs loads it bare). */
type SpotGuard=<P extends {x:number;z:number;yaw:number}>(p:P)=>P;
let spotGuard:SpotGuard|null=null;
export function setLastSpotGuard(g:SpotGuard|null){spotGuard=g;}
export const LAST_SPOT_KEY='fi2-last-spot-v1';
export const LAST_SPOT_WELCOME_KEY='fi2-welcome-v1';
export const LAST_SPOT_MAX_AGE_MS=30*864e5;
/** A save stamped later than now by more than this (a clock moved back) is not trusted. */
export const LAST_SPOT_SKEW_MS=10*60e3;
export const LAST_SPOT_SAVE_MS=5000;
/** The cache check's bound. Measured (Dec 7, cold PROCESS + warm cache, :9997): the FIRST Cache Storage use after a browser start costs
 *  238-271 ms on WebKit (iPhone 13 profile) and ~250 ms once on desktop Chrome (the store opening), then 1-4 ms; 150 ms timed out on
 *  4 of 6 first iPhone loads. That opening is paid by the title prefetch's first cache read anyway (it then finds the store open), so
 *  the bound only caps a hung store: 600 ms (a timeout = the square). */
export const LAST_SPOT_DECIDE_MS=600;
export const LAST_SPOT_NUDGE_M=5;
/** lastspot2: the saver writes nothing until the player has walked this far from the arrival point (the ring-moved start is never saved). */
export const LAST_SPOT_HOLD_M=1;
/** lastspot2: a resume's arrival ring (un-stacking players) is at most this far out, and must pass the resume check itself. */
export const LAST_SPOT_RING_M=2;
/** The town-square spawn (Town.tsx INITIAL_SPAWN). */
export const SQUARE_START={x:103,z:-20} as const;
export type LastSpot={v:1;x:number;z:number;yaw:number;bake:string;at:number};
export type LastSpotStart={x:number;z:number;yaw:number};
export type LastSpotWhy='ok'|'off'|'from'|'new'|'none'|'bad'|'old'|'future'|'bake'|'nocache'|'miss'|'timeout'|'locked'|'noview';

const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
/** `lastspot` query: 0 = off, 1 = forced, null = default (returning players). */
export function lastSpotParam(search:string):0|1|null{const m=/[?&]lastspot=([01])(?:&|$)/.exec(search||'');return m?(m[1]==='1'?1:0):null;}
/** Should this title consider a resume at all? Never for a room / arcade / crash return (`from=`: they have their own start). */
export function wantLastSpot(o:{search:string;welcomeSeen:()=>boolean}):LastSpotWhy|true{
 const p=lastSpotParam(o.search);if(p===0)return 'off';
 if(/[?&]from=[^&]/.test(o.search||''))return 'from';
 if(p===1)return true;
 try{return o.welcomeSeen()?true:'new';}catch{return 'new';}
}
/** Structural check + age + bake. */
export function lastSpotVerdict(raw:string|null|undefined,now:number,bake:string|null):{spot:LastSpot|null;why:LastSpotWhy}{
 if(!raw)return {spot:null,why:'none'};
 let v:LastSpot;try{v=JSON.parse(raw) as LastSpot;}catch{return {spot:null,why:'bad'};}
 if(!v||v.v!==1||!finite(v.x)||!finite(v.z)||!finite(v.yaw)||!finite(v.at)||typeof v.bake!=='string'||!v.bake||Math.abs(v.x)>1500||Math.abs(v.z)>1500)return {spot:null,why:'bad'};
 if(v.at>now+LAST_SPOT_SKEW_MS)return {spot:null,why:'future'};
 if(now-v.at>LAST_SPOT_MAX_AGE_MS)return {spot:null,why:'old'};
 if(bake!==null&&v.bake!==bake)return {spot:null,why:'bake'};
 return {spot:v,why:'ok'};
}
/** The title decision proper: every url cached (checked in parallel), within `timeoutMs`; anything else = null (the square). */
export async function decideLastSpot(o:{saved:LastSpot;urls:string[]|null;has:((url:string)=>Promise<boolean>)|null;timeoutMs?:number}):Promise<{start:LastSpotStart|null;why:LastSpotWhy}>{
 if(!o.has)return {start:null,why:'nocache'};
 if(!o.urls||!o.urls.length)return {start:null,why:'noview'};
 let timer:ReturnType<typeof setTimeout>|undefined;
 const all=Promise.all(o.urls.map(u=>o.has!(u).catch(()=>false))).then(r=>r.every(Boolean)?'ok' as const:'miss' as const);
 // the deadline gets ONE more task turn: a main thread busy past the deadline (game code evaluating) has the cache's answers already
 // queued behind the timer; they win if they are there (measured: 96 matches take ~6 ms on desktop Chrome; the misses were load)
 const out=await Promise.race([all,new Promise<'timeout'>(r=>{timer=setTimeout(()=>{timer=setTimeout(()=>r('timeout'),0);},o.timeoutMs??LAST_SPOT_DECIDE_MS);})]);
 clearTimeout(timer);
 return out==='ok'?{start:{x:o.saved.x,z:o.saved.z,yaw:o.saved.yaw},why:'ok'}:{start:null,why:out};
}
/** Town, at load: the saved point if free, else the nearest free point on 0.25 m rings out to `maxR`; null = none (use the square). */
export function resolveStartSpot(p:{x:number;z:number},bad:(x:number,z:number)=>boolean,maxR=LAST_SPOT_NUDGE_M):{x:number;z:number}|null{
 try{if(!bad(p.x,p.z))return {x:p.x,z:p.z};
  for(let r=.25;r<=maxR+1e-6;r+=.25){const n=Math.max(8,Math.ceil(r*2*Math.PI/.25));for(let i=0;i<n;i++){const a=i/n*Math.PI*2,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;if(!bad(x,z))return {x,z};}}}catch{/* a broken test = no resume */}
 return null;
}

// ---- page state (one decision per page) -------------------------------------------------------------------------------------------
type Store=Pick<Storage,'getItem'|'setItem'>;
const local=():Store|null=>{try{return localStorage;}catch{return null;}};/* x1: no global = a ReferenceError = null (the typeof test was dead) */
const search=()=>{try{return (globalThis as unknown as {location?:{search?:string}}).location?.search??'';}catch{return '';}};
const G=globalThis as unknown as {__fiLastSpotArmed?:boolean};
/** x1-phone-flow (B4): the title's own set + cache test, kept for the stadium's lazy chunk (stadium2Area.ts s2ResumeGuard) so it checks
 *  EXACTLY what the next title will check (hook.rs). */
let rs:[(p:{x:number;z:number})=>string[]|null,((url:string)=>Promise<boolean>)|null]|null=null;
let decideMs=-1,decided:LastSpotStart|null|undefined,why:LastSpotWhy='off',pending:Promise<LastSpotStart|null>|null=null,bakeNow:string|null=null;
/** The title screen: this page may resume (the decision itself runs with the first manifest). */
export function armLastSpot(){try{G.__fiLastSpotArmed=true;}catch{/* frozen */}}
export const lastSpotArmed=()=>{try{return G.__fiLastSpotArmed===true;}catch{return false;}};
/** The current bake id (islandPacks.loadManifest notes it; Town stamps saves with it; null = unknown: nothing is saved). */
/** stadium-merge2 (Dec 11 2026, journey 11): NO layout tag. The '+s2' tag was added here but the title's decision (islandPacks.loadManifest
 *  -> __fiStartHook.decide(m.bakeId)) compared the RAW bake id, so a spot saved with lag_stadium2 on never matched and the reload started
 *  at the square. The switch-on island has its own bake id (comics2-...), so the bake check alone keeps the layouts apart (an old '+s2'
 *  spot or a switch-on spot opened with the switch off fails it: the square, walking). */
export function noteLastSpotBake(id:string|null|undefined){if(typeof id==='string'&&id)bakeNow=id;}
export const lastSpotBake=()=>bakeNow;
/** islandPacks.loadManifest (once per page, memoized): decide on the WHOLE manifest. `urlsAt(spot)` = the phase-1 view's pack urls
 *  there (null = no area view); `has(url)` = a Cache Storage hit (null = no Cache Storage). */
export function lastSpotDecision(bake:string,urlsAt:(p:{x:number;z:number})=>string[]|null,has:((url:string)=>Promise<boolean>)|null,o:{store?:Store|null;now?:number;search?:string}={}):Promise<LastSpotStart|null>{
 rs=[urlsAt,has];if(decided!==undefined)return Promise.resolve(decided);
 if(pending)return pending;
 pending=(async()=>{
  const fin=(s:LastSpotStart|null,w:LastSpotWhy)=>{if(decided===undefined){decided=s;why=w;}return decided;};
  if(!lastSpotArmed())return fin(null,'off');
  const st=o.store===undefined?local():o.store;
  const want=wantLastSpot({search:o.search??search(),welcomeSeen:()=>st?.getItem(LAST_SPOT_WELCOME_KEY)!=null});if(want!==true)return fin(null,want);
  let raw:string|null=null;try{raw=st?.getItem(LAST_SPOT_KEY)??null;}catch{/* stays null */}
  const v=lastSpotVerdict(raw,o.now??Date.now(),bake);if(!v.spot)return fin(null,v.why);
  let urls:string[]|null=null;try{urls=urlsAt(v.spot);}catch{urls=null;}
  const t0=Date.now();const r=await decideLastSpot({saved:v.spot,urls,has});decideMs=Date.now()-t0;return fin(r.start,r.why);
 })();
 return pending;
}
/** Town, once at mount: the resume start, or null (the square). Locks the decision: one still running ends as the square. */
export function takeLastSpotStart():LastSpotStart|null{if(decided===undefined){decided=null;why='locked';}return decided;}
/** The start point the title warm / load2 order / upload gate follow (the decided resume spot, else the square). */
export function startPointNow():{x:number;z:number}{return decided?{x:decided.x,z:decided.z}:SQUARE_START;}
/** The outcome for the load beacon: why + the cache check's ms (-1 = no check ran). */
export const lastSpotWhy=()=>why+(decideMs>=0?' '+decideMs+'ms':'');
// islandPacks.ts (import-free) reaches this module through one global hook.
try{(globalThis as unknown as {__fiStartHook?:unknown}).__fiStartHook={armed:lastSpotArmed,point:()=>startPointNow(),note:noteLastSpotBake,decide:(b:string,u:(p:{x:number;z:number})=>string[]|null,h:((u:string)=>Promise<boolean>)|null)=>lastSpotDecision(b,u,h),rs:()=>rs};}catch{/* frozen global: no resume */}
/** Tests only. */
export function _resetLastSpot(){decideMs=-1;try{G.__fiLastSpotArmed=false;}catch{}decided=undefined;why='off';pending=null;bakeNow=null;rs=null;}

// ---- saving (Town) ----------------------------------------------------------------------------------------------------------------
/** Town's saver: `offer` the current SAFE ground point (or null when the player is not on safe ground: the last one stays), each HUD
 *  tick; it writes at most every `everyMs` when the point moved (> 0.5 m or turned > 0.3 rad), and on `flush` (hidden / pagehide). */
export function createLastSpotSaver(o:{store?:()=>Store|null;bake?:()=>string|null;now?:()=>number;everyMs?:number}={}){
 const store=o.store??local,bake=o.bake??lastSpotBake,now=o.now??(()=>Date.now()),every=o.everyMs??LAST_SPOT_SAVE_MS;
 let cur:LastSpotStart|null=null,written:LastSpotStart|null=null,lastWrite=-Infinity,writes=0,held:{x:number;z:number}|null=null;
 const moved=()=>!!cur&&(!written||Math.hypot(cur.x-written.x,cur.z-written.z)>.5||Math.abs(cur.yaw-written.yaw)>.3);
 const write=(t:number)=>{const b=bake();if(!cur||!b)return false;
  const rec:LastSpot={v:1,x:Math.round(cur.x*100)/100,z:Math.round(cur.z*100)/100,yaw:Math.round(cur.yaw*1000)/1000,bake:b,at:t};
  try{const s=store();if(!s)return false;s.setItem(LAST_SPOT_KEY,JSON.stringify(rec));}catch{return false;/* private mode / quota: no resume, never an error */}
  written={...cur};lastWrite=t;writes++;return true;};
 return {
  /** lastspot2: the arrival point (after the public ring). Nothing is offered / written until the player is > LAST_SPOT_HOLD_M from it:
   *  the stored record stays the pre-ring point (6 reloads without a step used to walk the spot 12 m away, one ring each). */
  hold(p:{x:number;z:number}){if(finite(p.x)&&finite(p.z)){held={x:p.x,z:p.z};cur=null;}},
  offer(p:LastSpotStart|null,t:number=now()){if(p&&spotGuard)p=spotGuard(p);/* stadium-S1 (MEMORY-RULES R12a): never inside the new bowl: a resume starts at the Main Entrance plaza */if(p&&finite(p.x)&&finite(p.z)&&finite(p.yaw)){if(held&&Math.hypot(p.x-held.x,p.z-held.z)<=LAST_SPOT_HOLD_M)return;held=null;cur={x:p.x,z:p.z,yaw:p.yaw};}if(t-lastWrite>=every&&moved())write(t);},
  flush(t:number=now()){if(moved())write(t);},
  get writes(){return writes;},get current(){return cur;},
 };
}
