/**
 * stadium-land-b (Dec 10 2026; _recovery-nov20/stadium/MEMORY-RULES.md R4 / R8 / R11, plan L1-L3): the west extension's residency
 * wiring. Loaded ONLY with lag_stadium2 on and the pre-built area path running (prebuiltIsland.ts imports it lazily after
 * beginAreaResidency), so the default page never fetches or runs it.
 *  - R8 / L1: registers the west area (areaWestRect): on a release-mode (low-memory) device the west packs go 30 s after the player is
 *    away; a beacon line `s2w:+n / -n r<MB> p<west packs>` on each west fill / release.
 *  - R4: stadiumView 'inside' (stadium-S1 sets it) -> areaFocus(bowl, gates): after 10 s everything but the bowl, the gate rings and the
 *    player's keep ring releases; any other view -> areaFocus(null): the usual paced refill.
 *  - L2: approaching the West station on the train (within TRAIN_LEAD_S of it at the train's speed) or choosing the stadium / West station
 *    on the travel map (Town.tsx) = stadiumPrepare('outside') once (stadium-S1's prepareStadium, guarded if absent) + an area viewer
 *    at the station so its packs fill (paced, by the plan) before arrival; the viewer goes when the player is there or has turned away.
 */
import type {AreaPlanState} from './areaResidency';
import type {AreaPack} from './areaPacks';
/** stadium-join (bundle): the residency functions come in from the first-frame caller (prebuiltIsland.ts) instead of static imports, so
 *  this lazy chunk does not split areaResidency / areaPacks out of the first frame's concatenated module (+0.8 KB gzip measured). */
export type S2AreaDeps={areaStats?:()=>{residentMB:number};areaPolicy:typeof import('./areaResidency').areaPolicy;areaViewer:typeof import('./areaResidency').areaViewer;packDistance:typeof import('./areaPacks').packDistance;KEEP_R:number;FILL_R:number;beacon:(s:string)=>void};
let D:S2AreaDeps=null as unknown as S2AreaDeps;
export function setS2AreaDeps(d:S2AreaDeps){D=d;}
import {onStadiumView,stadiumPrepare,type S2Land} from './stadium2Gate';
import {lastSpotBake,LAST_SPOT_KEY} from './lastSpot';

export const S2_PREP_LEAD_S=12,S2_PREP_R=120,S2_PREP_DONE_M=60,S2_PREP_FAR_M=520,/** ms not heading for the station any more = turned away */S2_PREP_IDLE_MS=20000;
export type FocusRect={x0:number;z0:number;x1:number;z1:number};
/** R4 / R8 timings: the inside keep set applies FOCUS_HOLD_MS after 'inside'; a FOCUS_GATE_R ring round each gate stays; AWAY = farther
 *  than AWAY_R from the bowl for AWAY_MS (release-mode devices only: elsewhere the plan keeps every pack resident by design). */
export const FOCUS_HOLD_MS=10000,FOCUS_GATE_R=40,AWAY_MS=30000,AWAY_R=260;
/** Distance from a pack's tile box to a rect (0 = they meet); global packs = 0. Pure. */
export function rectPackDistance(p:AreaPack,r:FocusRect):number{if(!p.tile)return 0;const b=p.tb??p.bounds;if(!b)return 0;
 return Math.hypot(Math.max(r.x0-b[2],0,b[0]-r.x1),Math.max(r.z0-b[3],0,b[1]-r.z1));}
const rectPointDistance=(r:FocusRect,x:number,z:number)=>Math.hypot(Math.max(r.x0-x,0,x-r.x1),Math.max(r.z0-z,0,z-r.z1));
/** The INSIDE keep set (pure): global packs, packs meeting the bowl rect, within gateR of a gate or keepR of the player. */
export function focusKeepSet(packs:readonly AreaPack[],rect:FocusRect,gates:readonly {x:number;z:number}[],px:number,pz:number,gateR=FOCUS_GATE_R,keepR=D.KEEP_R):Set<string>{
 const out=new Set<string>();for(const p of packs){if(!p.tile||rectPackDistance(p,rect)===0||D.packDistance(p,px,pz)<=keepR||gates.some(g=>D.packDistance(p,g.x,g.z)<=gateR))out.add(p.id);}return out;}
/** West packs (tile box meets the west rect) that may go AWAY: resident, beyond AWAY_KEEP past the fill radius (Dec 22 2026: 220 in / 260
 *  out like the budget's own rule: at 220 / 220 a pack whose edge is in view at 200 m loaded and went with every turn of the camera). Pure. */
export const AWAY_KEEP=40;
export function westAwayRelease(packs:readonly AreaPack[],resident:ReadonlySet<string>,west:FocusRect,px:number,pz:number,fillR=D.FILL_R+AWAY_KEEP):string[]{
 return packs.filter(p=>p.tile&&resident.has(p.id)&&rectPackDistance(p,west)===0&&D.packDistance(p,px,pz)>fillR).map(p=>p.id);}
/** The west area (R8): everything west of the terrace's east edge (x -128) out to the chunk region's west edge. */
export function westRect(L:Pick<S2Land,'S2_TERRACE'|'S2_WEST_REGION_MIN_X'>):FocusRect{const T=L.S2_TERRACE;return {x0:L.S2_WEST_REGION_MIN_X,z0:-330,x1:T.x+T.w/2,z1:240};}
/** The bowl footprint (S2_ALLOWED) and its 6 gates (A-D at the corners, the Main Entrance east, the West Gate): the defaults until S1 hands
 *  over its own (stadium2Gate setStadiumShape). */
export function bowlShape(L:Pick<S2Land,'S2_ALLOWED'|'S2_STADIUM'|'S2_WEST_GATE'>):{rect:FocusRect;gates:{x:number;z:number}[]}{
 const A=L.S2_ALLOWED,S=L.S2_STADIUM,hx=S.bowlW/2,hz=S.bowlL/2;
 return {rect:{x0:A.x-A.w/2,z0:A.z-A.d/2,x1:A.x+A.w/2,z1:A.z+A.d/2},gates:[{x:S.x-hx,z:S.z-hz},{x:S.x+hx,z:S.z-hz},{x:S.x+hx,z:S.z+hz},{x:S.x-hx,z:S.z+hz},{x:S.x+hx,z:S.z},{x:L.S2_WEST_GATE.x,z:L.S2_WEST_GATE.z}]};
}
/** L2 (pure): the player (on the train, or walking) is due at the station within leadS seconds at the current speed, heading for it. */
export function approachDue(p:{x:number;z:number;vx:number;vz:number},st:{x:number;z:number},leadS=S2_PREP_LEAD_S):boolean{
 const dx=st.x-p.x,dz=st.z-p.z,d=Math.hypot(dx,dz),v=Math.hypot(p.vx,p.vz);if(d<=S2_PREP_DONE_M)return false;
 const closing=(p.vx*dx+p.vz*dz)/Math.max(d,1e-6);return closing>.5&&d<Math.max(v,1)*leadS+40/* the line curves: a little slack */;
}
let installed:(()=>void)|null=null;
/** stadium-fix2 (quit inside -> reload on a phone started at the square, `lastspot:square miss`): the resume spot (S2_ARRIVAL, the
 *  guard's target) is judged by its baked arrival set being in Cache Storage (lastSpot.ts / islandPacks loadManifest), but inside the
 *  bowl R4 lets only the bowl's packs be fetched, so a phone never held that set. Once a page, at the stadium, the missing packs of that
 *  set go INTO the cache only (one at a time, nothing decoded or kept in memory; the clean-up keeps them: they are in the manifest). */
let resumeDone=false;
/** x1-phone-flow (audit B4, Dec 15: 5 of 5 phone reloads in the stadium world started at the town square, `lastspot:square miss`). Causes:
 *  (1) the live s2 bake's stadium arrival point is the OLD one (map-stadium -196.5, -36): S2_ARRIVAL (-184, -95) is 60.3 m from it, past
 *  ARRIVAL_SNAP_M (60), so this cache step found no set and cached NOTHING, and the title judged the spot by the rule (FILL_R ring + view),
 *  never cached as a whole; (2) a spot outside the bowl (shop fronts, the road) was saved whatever its set held. Now: the SAME url list and
 *  Cache Storage test the next title uses (lastSpot.ts hook.rs, captured at this page's title) decide; the arrival's set is made complete once
 *  a page (as before: one pack at a time, into the cache only); every other safe spot is only CHECKED (no download: the loader already put
 *  every pack it fetched into Cache Storage), throttled (RESUME_CHECK), and the guard saves the nearest VERIFIED spot within RESUME_NEAR_M,
 *  else the arrival when its set is complete, else the spot itself (the title's own rule then decides: the square is the last resort). */
export const RESUME_CHECK={ms:1000,m:2} as const,RESUME_NEAR_M=6;/* the gate row resumes within 6 m: the last check is <= 2 m / 1 s of walking behind the stop */
type RsHook=()=>[(p:{x:number;z:number})=>string[]|null,((u:string)=>Promise<boolean>)|null]|null;
const rsHook=():ReturnType<RsHook>=>{try{return (globalThis as unknown as {__fiStartHook?:{rs?:RsHook}}).__fiStartHook?.rs?.()??null;}catch{return null;}};
/** Every url of the title's set at p in Cache Storage (null = cannot tell: no hook / no cache). */
export async function resumeSetCached(p:{x:number;z:number},rs=rsHook()):Promise<boolean|null>{const u=rs?.[0](p),h=rs?.[1];if(!u||!u.length||!h)return null;
 for(const x of u)if(!await h(x).catch(()=>false))return false;return true;}
let arrivalOk=false,checking=false,lastCheck={x:NaN,z:NaN,t:-1e9};const verified:{x:number;z:number}[]=[];
/** Tests only. */export function _resetResume(arrival=false){arrivalOk=arrival;worldT=-1e9;checking=false;lastCheck={x:NaN,z:NaN,t:-1e9};verified.length=0;resumeDone=false;}
const idle=(f:()=>void)=>{const w=globalThis as unknown as {requestIdleCallback?:(f:()=>void,o:{timeout:number})=>void};if(w.requestIdleCallback)w.requestIdleCallback(f,{timeout:2000});else setTimeout(f,50);};
/** The saver's guard step (mount.ts s2SpotGuard), synchronous: `g` = the guarded safe spot, `arr` = S2_ARRIVAL. */
export function s2ResumeGuard<P extends {x:number;z:number;yaw:number}>(g:P,arr:{x:number;z:number;yaw:number},now=Date.now()):P{
 if(g.x===arr.x&&g.z===arr.z)return g;
 let best:{x:number;z:number}|null=null,bd=RESUME_NEAR_M;for(const v of verified){const d=Math.hypot(v.x-g.x,v.z-g.z);if(d<=bd){bd=d;best=v;}}
 if(!checking&&(now-lastCheck.t>=RESUME_CHECK.ms||!(Math.hypot(g.x-lastCheck.x,g.z-lastCheck.z)<RESUME_CHECK.m))&&!(best&&bd<1)){checking=true;lastCheck={x:g.x,z:g.z,t:now};const at={x:g.x,z:g.z};
  idle(()=>{void resumeSetCached(at).then(ok=>{if(ok){verified.push(at);if(verified.length>12)verified.shift();}}).finally(()=>{checking=false;});});}
 if(best)return best.x===g.x&&best.z===g.z?g:{...g,x:best.x,z:best.z};
 return arrivalOk?{...g,x:arr.x,z:arr.z,yaw:arr.yaw}:g;}
/** Tests: the guard's view of the arrival set. */export const s2ArrivalOk=()=>arrivalOk;
/** x6-majors (NIGHT-F M3, Dec 15 2026): a player who reached a seat / the rooftop / the VIP deck WITHOUT walking in the stadium world (flew
 *  straight from the square, map travel / teleport then sat) offers Town's saver no safe ground (it keeps the last one: the square), so the
 *  reload started at the town square. Now, every plan tick (throttled to RESUME_CHECK.ms) while the player is within S2_WORLD_R of the bowl
 *  (inside it, any tier, the rooftop, over the plaza, flying or riding), a stored spot that is NOT in the stadium world (or none) is replaced
 *  by the stadium arrival, once its set is cached (arrivalOk; else the title's own rule, the square last). A stadium-world spot the saver
 *  wrote (guarded: nearest verified within 6 m, else the arrival) is left as is. Lazy only: the saver (first-load lastSpot.ts) is untouched;
 *  its next ground offer writes over this as before. */
export const S2_WORLD_R=230;
let worldT=-1e9;
export function s2WorldResume(p:{x:number;z:number},stadium:{x:number;z:number},arr:{x:number;z:number;yaw:number},now=Date.now(),
 store:Pick<Storage,'getItem'|'setItem'>|null=(()=>{try{return localStorage;}catch{return null;}})()):boolean{
 if(now-worldT<RESUME_CHECK.ms||!arrivalOk||!store||Math.hypot(p.x-stadium.x,p.z-stadium.z)>=S2_WORLD_R)return false;worldT=now;
 const b=lastSpotBake();if(!b)return false;
 try{const r=JSON.parse(store.getItem(LAST_SPOT_KEY)||'null') as {x?:number;z?:number;bake?:string}|null;
  if(r&&r.bake===b&&Math.hypot((r.x??1e9)-stadium.x,(r.z??1e9)-stadium.z)<S2_WORLD_R)return false;
  store.setItem(LAST_SPOT_KEY,JSON.stringify({v:1,x:arr.x,z:arr.z,yaw:arr.yaw,bake:b,at:now}));return true;}catch{return false;}}
async function cacheResumeSet(a:{x:number;z:number}){if(resumeDone)return;resumeDone=true;
 try{if(typeof caches==='undefined')return;if(await resumeSetCached(a)){arrivalOk=true;return;}
  const ptr=await (await fetch('/island/current-s2.json',{cache:'no-cache'})).json() as {comic?:string}|null,id=ptr&&ptr.comic;if(!id)return;
  type M={content?:string;bakeId:string;packs:{id:string;file:string;bytes:number;area?:string}[];arrival?:Record<string,{x:number;z:number;packs:string[]}>};
  const m=await (await fetch('/island/'+id+'/packs/manifest5.json'/* islandPacks.ts MANIFEST_FILE */)).json() as M,rs=rsHook(),urls=rs?.[0](a);let want:Set<string>;
  if(urls&&urls.length)want=new Set(urls.map(u=>u.replace(/^https?:\/\/[^/]+/,'')));/* x1: the title's own list (absolute or root paths) */
  else{let best:{packs:string[]}|null=null,bd=1e9;for(const v of Object.values(m.arrival??{})){const d=Math.hypot(v.x-a.x,v.z-a.z);if(d<bd){bd=d;best=v;}}if(!best||bd>60)return;/* areaPacks ARRIVAL_SNAP_M */
   want=new Set();for(const p of m.packs)if(best.packs.includes(p.id)||p.area==='global')want.add(p.file);}
  const c=await caches.open('fi-island-'+(m.content?'p':m.bakeId));let n=0;/* islandPacks cacheKey / SHARED_CACHE; keys = the pack file, as the loader's */
  for(const p of m.packs){if(!want.has(p.file)||!p.file.startsWith('/')||await c.match(p.file))continue;const r=await fetch(p.file);if(!r.ok)continue;const b=await r.arrayBuffer();
   if(b.byteLength!==p.bytes)continue;await c.put(p.file,new Response(b,{headers:{'content-type':'application/octet-stream'}}));n++;}
  arrivalOk=(await resumeSetCached(a))!==false;D.beacon(('s2:resume +'+n+(arrivalOk?' ok':' miss')).slice(0,32));}catch{/* best effort: a miss only means the square, as before */}}
/** Map travel (Town.tsx go): the stadium / West station chosen = prepare now (once per trip). */
export function stadium2TravelPrepare(to:string){if(!installed)return;if(to==='stadium'||to==='station-west'){stadiumPrepare('outside');}}
let seenDone=false;
export function installStadium2Area(L:S2Land,deps?:S2AreaDeps):()=>void{if(deps)D=deps;
 installed?.();
 const west=westRect(L),st={x:L.S2_WEST_STATION.x,z:L.S2_WEST_STATION.z},now=()=>{try{return performance.now();}catch{return Date.now();}};
 let inside:{rect:FocusRect;gates:{x:number;z:number}[];t:number}|null=null,farSince=-1,dueAt=-1,prepping=false,packs:readonly AreaPack[]=[];
 const unView=onStadiumView(v=>{const sh=bowlShape(L);/* stadium-join: S1's bowl = the contract's (the shape seam left the first-frame gate) */const was=!!inside;inside=v==='inside'?{rect:{...sh.rect},gates:sh.gates.map(g=>({x:g.x,z:g.z})),t:now()}:null;if(was!==!!inside)D.beacon(inside?'s2v:in focus':'s2v:out focus');});
 const isWest=(id:string)=>{const p=packs.find(q=>q.id===id);return !!p&&!!p.tile&&rectPackDistance(p,west)===0;};
const P:S2Policy={
  keep:(s,ps)=>{packs=ps;return inside&&s.t-inside.t>=FOCUS_HOLD_MS?focusKeepSet(ps,inside.rect,inside.gates,s.x,s.z):null;},
  more:(s,ps,res)=>{packs=ps;if(inside||!s.low)return [];const away=bowlShape(L).rect;
   if(rectPointDistance(away,s.x,s.z)<=AWAY_R){farSince=-1;return [];}if(farSince<0)farSince=s.t;return s.t-farSince>=AWAY_MS?westAwayRelease(ps,res,west,s.x,s.z):[];},
  /* stadium-fix3 (first load with the switch on): a low-memory device away from the bowl never FETCHES a west pack the plan did not mark
   *  urgent (the phase-2 fill took t-2_0, 366 KB, at the square; R8 released it 30 s later): the west fills on approach (urgent / within AWAY_R) */
  skip:(s,id)=>s.low&&!inside&&isWest(id)&&rectPointDistance(bowlShape(L).rect,s.x,s.z)>AWAY_R,
  moved:(sign,ids,mb,res)=>{const n=ids.filter(isWest).length;if(!n)return;let w=0;for(const id of res)if(isWest(id))w++;D.beacon(`s2w:${sign}${n} r${mb.toFixed(0)} p${w}`.slice(0,32));},
  tick:s=>{const d=Math.hypot(st.x-s.x,st.z-s.z);if(!resumeDone&&Math.hypot(s.x-L.S2_STADIUM.x,s.z-L.S2_STADIUM.z)<170)void cacheResumeSet(L.S2_ARRIVAL);/* at the stadium only */
   if(s2WorldResume(s,L.S2_STADIUM,L.S2_ARRIVAL))D.beacon('s2:resume world');/* x6 M3 */
   /* X5 (Dec 15 2026): the first time the player is at the stadium (within 120 m of the centre: the arrival spot is 111 m, the facade 82.5 m;
      by map, train or on foot) the travel map's "NEW" on its pin goes (IslandTravelMap.tsx STADIUM_SEEN_KEY: the same string). Once a page. */
   if(!seenDone&&Math.hypot(s.x-L.S2_STADIUM.x,s.z-L.S2_STADIUM.z)<120){seenDone=true;try{localStorage.setItem('fi2-stadium-seen-v1','1');}catch{/* private mode: NEW stays */}}
   if(approachDue(s,st))dueAt=s.t;/* Dec 22 2026: a flight past the station and a landing in town (480 m away) kept the viewer for good */
   if(!prepping&&dueAt===s.t){prepping=true;D.areaViewer('s2-west',{x:st.x,z:st.z,r:S2_PREP_R});stadiumPrepare('outside');}
   else if(prepping&&(d<=S2_PREP_DONE_M||d>S2_PREP_FAR_M||s.t-dueAt>S2_PREP_IDLE_MS)){prepping=false;D.areaViewer('s2-west',null);}},
 };
 D.areaPolicy(s2PolicyEngine(P));
 installed=()=>{unView();D.areaPolicy(null);D.areaViewer('s2-west',null);installed=null;};
 return installed;
}

/** stadium-merge2 (Dec 11 2026, first-load JS): what areaResidency.ts used to do with the policy (it now only calls plan / after /
 *  fill): keep set (inside: only it may be urgent / fetched, the rest resident releases), the away release, the tick, the s2w note. */
type S2Policy={keep?(s:AreaPlanState,packs:readonly AreaPack[]):Set<string>|null;skip?(s:AreaPlanState,id:string):boolean;more?(s:AreaPlanState,packs:readonly AreaPack[],resident:ReadonlySet<string>):string[];
 tick?(s:AreaPlanState):void;moved?(sign:'+'|'-',ids:readonly string[],residentMB:number,resident:ReadonlySet<string>):void};
export function s2PolicyEngine(P:S2Policy):import('./areaResidency').AreaPolicy{let res:Set<string>=new Set();
 const moved=(sign:'+'|'-',ids:readonly string[])=>{if(P.moved&&ids.length)try{P.moved(sign,ids,D.areaStats?.().residentMB??0,res);}catch{/* a note only */}};
 return {plan(S,t,x,z,urgent){const s:AreaPlanState={t,x,z,y:S.py,vx:S.vx,vz:S.vz,train:S.train,low:S.low&&!S.keep&&(globalThis as {__fiWhole?:boolean}).__fiWhole!==true/* REL-10: the strong tier keeps the west packs too */},packs=S.packs,resident=S.resident;/* stadium-trim: built here, not in first-load areaResidency */res=resident;let fk:Set<string>|null=null;try{fk=P.keep?.(s,packs)??null;}catch{fk=null;}
   if(fk)for(const id of [...urgent])if(!fk.has(id))urgent.delete(id);
   return {skip:id=>!urgent.has(id)&&(fk?!fk.has(id):!!P.skip?.(s,id)),after(plan,protect,rel,released){if(fk){for(const id of protect)fk.add(id);plan.fetch=plan.fetch.filter(id=>fk!.has(id));}
     else if(P.skip)try{plan.fetch=plan.fetch.filter(id=>urgent.has(id)||protect.has(id)||!P.skip!(s,id));}catch{/* the plan's own list */}
     let more:string[]=[];try{more=fk?[...resident].filter(id=>!fk!.has(id)):(P.more?.(s,packs,resident)??[]);}catch{more=[];}
     for(const id of more)if(resident.has(id))rel(id);moved('-',released);try{P.tick?.(s);}catch{/* the land's hook never stops the plan */}}};},
  fill(id){moved('+',[id]);}};}
