/**
 * Arcade GAMES in the island page (Dec 2 2026, _recovery-nov20/ARCADE-GAMES-INPAGE-HANDOFF.md): the game host.
 *
 * Today a cabinet in the in-page Arcade room navigates to `/arcade?game=<id>` (the island unloads; coming back = the standalone room,
 * then a full island load). With the switch `game_inpage` a CONVERTED game instead opens over the paused arcade room in the same page:
 *  - 2D-canvas games (Kit Rush, Squad Snake, Air Futbol, ...) mount their own React component in an overlay (a 2D context is not a
 *    WebGL context; nothing else changes);
 *  - 3D games built on the shared arcade stage (Futbol Tennis, ...) draw with the ISLAND'S renderer onto the island canvas under a
 *    transparent game canvas (lib/arcade/islandGameRenderer.ts): one WebGL context for the page;
 *  - Back = the game's own onExit: the overlay unmounts (the game disposes as on its page) and the arcade room resumes where the
 *    player stood (no door arrival, no load).
 * Switch (DEFAULT ON for GAME_INPAGE_DEFAULT since Dec 2 2026, owner; it shipped dark first):
 *   absent                     the default list (GAME_INPAGE_DEFAULT; `[]` there = rollback for everyone).
 *   `game_inpage=0` / `off`    every cabinet navigates to `/arcade?game=<id>` exactly as before (tests/arcade-games-inpage.cjs pins it).
 *   `game_inpage=1`            every converted game (GAME_INPAGE_ALLOW) opens in-page.
 *   `game_inpage=tennis,snake` only those (comma list; only allow-listed ids count).
 *   `game_inpage=+lineup,keepyuppy` the default list PLUS those (Dec 4: how a phone tests the dark second batch, GAME_INPAGE_DARK).
 *   `game_inpage=-tennis`      the default list WITHOUT those (one game back to its page on one device).
 * In-page games also need the in-page arcade ROOM (`room_inpage`, lib/rooms/roomSwitch.ts): the standalone /arcade page is unchanged.
 *
 * The host itself is a small state machine with no React / three imports (Node-testable):
 *   idle -> loading (code chunk) -> ready -> playing -> idle ; `fail` at any load step -> the caller's fallback (today's navigation).
 * `load(id)` is idempotent and shared (the chunk promise is cached for the page), so a prefetch on room entry / at a cabinet and the tap
 * reuse one download. `enter(id)` resolves to 'playing' at once when ready, else waits for the load (the cabinet shows a small cue,
 * never a full-screen loader); a second tap while loading or playing is ignored; `cancel()` during the load returns to idle and the
 * late chunk never mounts; a failed load calls `onFallback(id)` once.
 */
export type GameRender='2d'|'island3d';
export type InpageGame='tennis'|'kitrush'|'snake'|'airhockey'|'lineup'|'trophydrop'|'keepyuppy'|'pinball'|'runner'|'rollball'|'flickit'|'popup'|'footgolf'|'ballblaster'|'puzzle';
export type GameDef={id:InpageGame;render:GameRender;load:()=>Promise<unknown>};
/** Games converted to the in-page host (first batch, Dec 2 2026). Order = conversion order. */
export const GAME_INPAGE_ALLOW:readonly InpageGame[]=['tennis','kitrush','snake','airhockey','lineup','trophydrop','keepyuppy','pinball','runner','rollball','flickit','popup','footgolf','ballblaster','puzzle'];
export const GAME_RENDER:Record<InpageGame,GameRender>={tennis:'island3d',kitrush:'2d',snake:'2d',airhockey:'2d',lineup:'2d',trophydrop:'2d',keepyuppy:'2d',pinball:'island3d',runner:'island3d',rollball:'island3d',flickit:'island3d',popup:'island3d',footgolf:'island3d',ballblaster:'island3d',puzzle:'island3d'};
/** SECOND BATCH (Dec 4 2026, _recovery-nov20/ARCADE-INPAGE2-DEC4.md): shipped DARK in push 10; ON for everyone in push 11 (below). The dark mechanism stays:
 * They open in-page only when the URL names them: `&game_inpage=+lineup` (the default list PLUS these), `&game_inpage=1` (every converted
 * game) or a plain comma list. To switch one ON for everyone: move it into GAME_INPAGE_DEFAULT below. */
/* Dec 4 2026 (push 11): EMPTY: the 11 second-batch games moved into GAME_INPAGE_DEFAULT below. A future converted game starts here, dark. */
export const GAME_INPAGE_DARK:readonly InpageGame[]=[];
/** ON FOR EVERYONE (owner, Dec 2 2026): the games that open in the island page with no `game_inpage` in the URL. ROLLBACK for everyone:
 * `[]` here (every cabinet navigates to /arcade?game=<id> as before). One device: `&game_inpage=0`. */
/* Dec 4 2026 (push 11, _recovery-nov20/RC-LAG14-DEC4.md): ALL 15 ON. The 11 second-batch games (lineup ... puzzle) joined after the real
 * iPhone XS (4 GB) opened all 15 in one session on live push 10: no death in 15 opens, Play -> playable 15-197 ms, no page load, exit glow +
 * lands at the cabinet, the island resumes after leaving the room (walked 66 m). Why it matters: returning from a SEPARATE-PAGE game kills
 * the tab on 4 GB iPhones (XS 3/3, iPhone 13 7/7). Un-flip: revert this one commit; one game: `&game_inpage=-<id>`; all: `&game_inpage=0`. */
export const GAME_INPAGE_DEFAULT:readonly InpageGame[]=['tennis','kitrush','snake','airhockey','lineup','trophydrop','keepyuppy','pinball','runner','rollball','flickit','popup','footgolf','ballblaster','puzzle'];
function search():string{try{if(typeof window==='undefined'||!window.location)return '';const s=window.location.search;return typeof s==='string'?s:'';}catch{return '';}}
/** Pure: which games a query string turns on. */
export function gamesInpageAt(q:string):ReadonlySet<InpageGame>{
 let v:string|null=null;try{v=new URLSearchParams(q).get('game_inpage');}catch{v=null;}
 if(v===null||v==='')return new Set(GAME_INPAGE_DEFAULT);/* Dec 2: default ON */
 if(v==='0'||v==='off')return new Set();
 if(v==='1'||v==='on'||v==='all')return new Set(GAME_INPAGE_ALLOW);
 const ids=(t:string)=>t.split(',').map(s=>s.trim()).filter((s):s is InpageGame=>(GAME_INPAGE_ALLOW as readonly string[]).includes(s));
 /* Dec 4: `+a,b` = the default list plus a, b (a phone test of the dark ports); `-a,b` = the default list without a, b (one game back to its page) */
 if(v[0]==='+'||v[0]===' ')return new Set([...GAME_INPAGE_DEFAULT,...ids(v.slice(1))]);/* a raw `+` in a query string reads as a space */
 if(v[0]==='-'){const off=new Set(ids(v.slice(1)));return new Set(GAME_INPAGE_DEFAULT.filter(g=>!off.has(g)));}
 return new Set(ids(v));
}
let first:ReadonlySet<InpageGame>|null=null;
/** True when cabinet `id` opens in the island page. `q`: test a given query string instead of the page's (first read kept). */
export function gameInpageOn(id:string,q?:string):id is InpageGame{
 if(q!==undefined)return gamesInpageAt(q).has(id as InpageGame);
 if(!first){const s=gamesInpageAt(search());if(typeof window!=='undefined')first=s;return s.has(id as InpageGame);}
 return first.has(id as InpageGame);
}
/** SAFETY VALVE (Dec 2 2026; RAISED 6 -> 24 on Dec 4, _recovery-nov20/ARCADE-INPAGE2-DEC4.md): the ~5-7 MB per open measured on Dec 2 was not
 * a held reference: Chrome (forced GC) is flat for every in-page game over 10 opens / visits; WebKit kept 1-2 DEAD game trees (canvas buffers
 * included) until its lazy GC ran; GameLayer now frees a closed game's canvas buffers at once. The valve stays for anything still unmeasured on
 * a real phone: after this many in-page opens in one page session, further opens use today's path (navigation to /arcade?game=<id>; its return
 * reloads the island). ROLLBACK of the valve only: set to 0 (= no cap); back to Dec 2: 6. One device: `&game_inpage_cap=<n>` (0 = no cap). */
export const GAME_INPAGE_SESSION_CAP=24;
let inpageOpens=0,capNoted=false;
/** Pure: the cap a query string asks for (`game_inpage_cap=<n>` overrides; bad value = the constant). */
export function gameInpageCapAt(q:string):number{let v:string|null=null;try{v=new URLSearchParams(q).get('game_inpage_cap');}catch{v=null;}
 if(v===null||!/^\d{1,4}$/.test(v))return GAME_INPAGE_SESSION_CAP;return parseInt(v,10);}
/** In-page opens that actually started playing this page session (module level: only a real page load resets it). */
export const gameInpageOpens=()=>inpageOpens;
/** True when cabinet `id` should open in-page NOW: the switch is on for it AND the session cap is not used up. `onCap` fires once, the first time the cap sends an open to the fallback. */
export function gameInpageOpenAllowed(id:string,q?:string,onCap?:(n:number)=>void):id is InpageGame{
 if(!gameInpageOn(id,q))return false;const cap=gameInpageCapAt(q??search());
 if(cap>0&&inpageOpens>=cap){if(!capNoted){capNoted=true;onCap?.(inpageOpens);}return false;}return true;}
/** `&game_fail=1`: every in-page load fails (probe: proves the fallback navigation). */
export const gameFailForced=(q?:string)=>{try{return new URLSearchParams(q??search()).get('game_fail')==='1';}catch{return false;}};

export type GamePhase='idle'|'loading'|'ready'|'playing';
export type GameHostEvents={onPhase?:(phase:GamePhase,id:InpageGame|null)=>void;onFallback?:(id:InpageGame,why:string)=>void;now?:()=>number};
export function createGameHost(defs:Partial<Record<InpageGame,()=>Promise<unknown>>>,ev:GameHostEvents={}){
 const now=ev.now??(()=>Date.now());
 const chunks=new Map<InpageGame,Promise<unknown>>(),loaded=new Map<InpageGame,unknown>(),failed=new Set<InpageGame>();
 let phase:GamePhase='idle',current:InpageGame|null=null,token=0,disposed=false;
 const stats={loads:0,enters:0,fallbacks:0,ignored:0,lastEnterMs:-1,lastLoadMs:-1};
 const set=(p:GamePhase,id:InpageGame|null)=>{phase=p;current=id;ev.onPhase?.(p,id);};
 /** Fetch a game's code (idempotent; shared by prefetch, cabinet and tap). Resolves to the module, rejects on failure. */
 function load(id:InpageGame):Promise<unknown>{
  let c=chunks.get(id);if(c)return c;const def=defs[id];
  if(!def){const e=Promise.reject(new Error('no-def'));e.catch(()=>{});return e;}
  const t0=now();stats.loads++;
  c=def().then(m=>{loaded.set(id,m);stats.lastLoadMs=now()-t0;return m;},e=>{chunks.delete(id);failed.add(id);throw e;});
  c.catch(()=>{});chunks.set(id,c);return c;}
 /** Warm the code without changing the phase (room entry / walking up to a cabinet). Errors are swallowed (the tap retries). */
 function prefetch(id:InpageGame){if(!disposed)void load(id).catch(()=>{});}
 /** Tap: 'playing' now when the code is in, else after the load; null when ignored (busy) or the load failed (fallback called). */
 async function enter(id:InpageGame):Promise<'playing'|null>{
  if(disposed||phase==='loading'||phase==='playing'){stats.ignored++;return null;}
  const my=++token,t0=now();stats.enters++;
  if(!loaded.has(id)){set('loading',id);try{await load(id);}catch(e){if(my!==token)return null;set('idle',null);stats.fallbacks++;ev.onFallback?.(id,`load:${(e as Error)?.message??'error'}`);return null;}
   if(my!==token||disposed)return null;/* cancelled while loading */}
  stats.lastEnterMs=now()-t0;set('playing',id);inpageOpens++;return 'playing';}
 /** The game's Back: idle again (its code stays loaded for the next tap). */
 function leave(){if(phase!=='playing')return false;token++;set(loaded.size?'ready':'idle',null);return true;}
 /** Leave during the load (Exit, walking out): the late chunk never mounts. */
 function cancel(){if(phase!=='loading')return false;token++;set('idle',null);return true;}
 /** Fail the current game after mount (e.g. the 3D stand-in could not draw): back to idle + today's navigation. */
 function fail(why:string){const id=current;if(!id)return;token++;set('idle',null);stats.fallbacks++;ev.onFallback?.(id,why);}
 function dispose(){disposed=true;token++;phase='idle';current=null;}
 return {load,prefetch,enter,leave,cancel,fail,dispose,module:(id:InpageGame)=>loaded.get(id),isLoaded:(id:InpageGame)=>loaded.has(id),
  get phase(){return phase;},get current(){return current;},get disposed(){return disposed;},stats};
}
export type GameHost=ReturnType<typeof createGameHost>;
