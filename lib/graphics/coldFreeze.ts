import type * as T from 'three';
import {essentialDraw,noBlockFor,essMode,nbObjLabel} from './noBlockPrograms';
/**
 * coldfreeze (Dec 4 2026, _recovery-nov20/COLD-FREEZE-DEC4.md). Real iPhone XS, cold shader cache (live push 12, `&lag_load2=1`): the
 * first 90 s after frame 0 were frozen 6.4-9.0 s, ~80 % in the first ~27 s. Two causes, two DARK switches (LAG_DEFAULT_OFF):
 *
 * lag_essready (`&lag_essready=1`), CAUSE 1 (~4 s per run): a BLOCKING first use of a program still compiling.
 *  a. `nb:block ? essential` at game:interactive (1.0-1.3 s) and +2 s (0.2-0.33 s): an essential draw (sky / sea / ground / an object
 *     the camera is inside of / the player) met a program noblock had not seen complete. Two reasons: (1) the program was not made yet
 *     (hidden at frame 0, first shown at interactive); (2) noblock's polls are suppressed within ISSUE_QUIET_MS of ANY link and the load
 *     warm issues tier B every frame after the hold, so noblock never got to read the status and took the blocking path.
 *     With the switch: when the card would drop (Town's nb hold), every object that would be ESSENTIAL from the spawn camera (hidden ones
 *     too, except the player's hidden rig parts) gets its program made (`renderer.compile`, issued in parallel), then the card waits until
 *     each is complete AND first-used (polled + touched by noblock, a few per frame, budgeted), capped at ESS_CAP_MS; the load warm's
 *     tier-B issuing pauses meanwhile (a quiet GPU process). Beacon `ess:wait <ms> <programs> <left> done|cap`. After the card: an
 *     essential draw may read the status even inside the quiet window (a read is never worse than the block it replaces) and a program the
 *     load warm already saw complete counts as complete (shared `nbMarkReady`).
 *  b. 'out' mode first uses (a draw outside the island frame: a room's prepare draw): `gashapon-glass` at +9 s (0.76-1.33 s) is the
 *     Arcade room's glass, drawn by the comic room look's warm draw (lib/graphics/comicRoomLook.ts warm) when the tour nears the Arcade
 *     door. With the switch that warm draw is soft (lib/graphics/noBlockPrograms.ts noBlockSoft: a still-compiling program is skipped,
 *     the room's own first frame uses it complete); the plain (non-comic) room path was soft already.
 *
 * lag_warmpace (`&lag_warmpace=slow|idle|front`), CAUSE 2 (~3-5 s per run): the load warm's tier B links 173-203 programs after Play
 * (60-70 in the first 5 s) while the player walks; each burst stalls the main thread 100-900 ms until `lw:done` (~+27 s).
 *  slow   once the player controls: ONE program per WP_SLOW_EVERY frames, only after an on-beat frame, at most WP_SLOW_IN_FLIGHT compiling
 *  idle   only while the player stands still (WP_IDLE_STILL_MS); nothing while moving (polls continue)
 *  front  more of tier B behind the card: the hold keeps issuing (load pace) for up to WP_FRONT_MS after tier A ends, then today's pace
 * Every mode logs `wp:mode <m>` once and `lw:p5 +<s> i<issued> c<complete> q<left>` per 5 s after the hold until done, so the phone can
 * attribute stalls; `&lag_warmpace=log` = today's pace with the same lines. The warm itself is never removed (without it programs block
 * on first sight later).
 */
export function essReadyOn(q?:string):boolean{return essMode(q)>0;}
/** 1 = round 1 (the whole tier-A camera set, cap ESS_CAP_MS), 2 = round 2 (ESS2 list, cap `&ess_cap`, decor demoted in noblock). */
export function essReadyMode(q?:string):0|1|2{return essMode(q);}
/**
 * ROUND 2 (`&lag_essready=2`, Dec 5 2026; real iPhone 13 Pro Max, live push 14: round 1's wait ran into its cap in EVERY run
 * (`ess:wait 2600 34 5 cap`), +2.3 s of card for no gain). v2 waits ONLY for what the first seconds draw AND would block, by name (the
 * phone's nb_log blockers at +0.2-8 s): the beach finds, the backpack (its flame shows at the first take-off, program made 0 ms before
 * the block = never issued: the hold was capped / paused), the arrival + jet effects. Their compiles start FIRST on the title
 * (lib/town/islandWarm.ts, ahead of the world), so the wait is normally 0; cap ESS2_CAP_MS (`&ess_cap=<ms>` 100..4000). Everything else
 * that is still compiling at first use goes through noblock's non-blocking path (lib/graphics/noBlockPrograms.ts softEssential).
 */
/* ROUND 3 (Dec 5 night, real XS: `nb:first gashapon-glass 1351-2353 soft` at f0+7-8 s on the home-street walk, the worst frame of every
 *  round-2 run): the gashapon machines' glass by the Arcade (seen within seconds of spawn) joins the list: made on the title (islandWarm
 *  essTitleFirst) and compiled + FIRST-USED with Town's real key behind the card, so the walk never pays its link / first use. */
/* night-fixes (Dec 6 2026, real XS round 3: the worst frame of BOTH arms became a 1.2-1.35 s first draw of the comic effects on the
 *  home-street walk, nb_log `LATE comic-fx-match-ring` / ball-trail-ribbon / hit-pulse / player-foot-ring / hit-star): their pools join the
 *  list the same way the glass did (compiled + first-used with Town's key behind the card; made first on the title in islandWarm). NOTE
 *  `ess:set2 5 4` (doc expected 6 5): the island's gashapon glass meshes are batched into the island chunks by the world merge (the swap
 *  works on chunk ranges, prebuiltData `gashapon` runs), so no object named gashapon-glass exists at the hold; the glass program is made
 *  on the title instead (XS: `nb:first gashapon-glass .. soft` gone). The counts are objects / programs found by name. */
export const ESS2_SRC='^(beach-finds|backpack-|comic-fx-arrival|comic-fx-jet|jetpack-downwash|gashapon-glass|match-fx-rings|ball-trail-ribbon|ball-hit-stars|player-foot-ring)';
export const ESS2_RE=new RegExp(ESS2_SRC);
export const ESS2_CAP_MS=800;
export function essCapMs(q?:string):number{
 let s='';try{s=q!==undefined?q:typeof window!=='undefined'&&window.location?window.location.search:'';}catch{s='';}
 let v:string|null=null;try{v=new URLSearchParams(s).get('ess_cap');}catch{v=null;}if(!v||!/^\d+$/.test(v))return ESS2_CAP_MS;return Math.max(100,Math.min(4000,+v));
}
const ess2Of=(o:T.Object3D)=>{for(let x:T.Object3D|null=o;x;x=x.parent)if(x.name&&ESS2_RE.test(x.name))return true;return false;};
export type WarmPace='slow'|'idle'|'front'|'log';
let paceCached:WarmPace|null|undefined;
export function warmPace(q?:string):WarmPace|null{
 const parse=(s:string):WarmPace|null=>{try{const p=new URLSearchParams(s);if(p.get('lag')==='0')return null;const v=(p.get('lag_warmpace')||'').split(':')[0];if(v==='1')return 'slow';return v==='slow'||v==='idle'||v==='front'||v==='log'?v:null;}catch{return null;}};
 if(q!==undefined)return parse(q);if(paceCached!==undefined)return paceCached;
 let v:WarmPace|null=null;try{if(typeof window!=='undefined'&&window.location)v=parse(window.location.search);}catch{v=null;}
 if(typeof window!=='undefined')paceCached=v;return v;
}
/** `&lag_warmpace=front:<ms>`: the front budget (default WP_FRONT_MS, clamped to WP_FRONT_MIN_MS..WP_FRONT_MAX_MS). Real XS (coordinator,
 *  Dec 4 night): a 20 s title dwell was the best arm (102 links after frame 0 vs 173-203, frozen 4.58 s vs 6.4-9.0): what links before
 *  Play does not freeze the game, so the phone tries several budgets. */
export function warmPaceFrontMs(q?:string):number{
 let s='';try{s=q!==undefined?q:typeof window!=='undefined'&&window.location?window.location.search:'';}catch{s='';}
 let v:string|null=null;try{v=new URLSearchParams(s).get('lag_warmpace');}catch{v=null;}
 const m=v?/^front:(\d+)$/.exec(v):null;if(!m)return WP_FRONT_MS;return Math.max(WP_FRONT_MIN_MS,Math.min(WP_FRONT_MAX_MS,+m[1]));
}
/** lag_essready: tier-A names (real XS, Dec 4 night: beach-finds-main blocked 0.88-1.38 s at +0.2-0.4 s in 7 of 8 runs = the worst frame;
 *  backpack-flame 0.22-0.33 s at +1.5-2.2 s): the load warm's hold waits for them too (hidden pools: not in the camera test). */
export const ESS_TIER_A=/^(beach-finds|backpack-)/;
export function essTierA(o:T.Object3D):boolean{for(let x:T.Object3D|null=o;x;x=x.parent)if(x.name&&ESS_TIER_A.test(x.name))return true;return false;}
/** `&lw_cap=<ms>` (measurement query, any build): the load warm hold's cap instead of LW_CAP_MS (clamped 500..8000). */
export function lwCapQuery(q?:string):number|null{let s='';try{s=q!==undefined?q:typeof window!=='undefined'&&window.location?window.location.search:'';}catch{s='';}
 let v:string|null=null;try{v=new URLSearchParams(s).get('lw_cap');}catch{v=null;}if(!v||!/^\d+$/.test(v))return null;return Math.max(500,Math.min(8000,+v));}
export const WP_FRONT_MIN_MS=250,WP_FRONT_MAX_MS=10000;
export const ESS_CAP_MS=2000,ESS_POLLS=6,ESS_TOUCH=4,ESS_BUDGET_MS=12,ESS_MAX_OBJECTS=400,
 WP_SLOW_EVERY=4,WP_SLOW_BEAT_MS=36,WP_SLOW_IN_FLIGHT=3,WP_IDLE_STILL_MS=400,WP_FRONT_MS=2500,WP_LOG_MS=5000;

type Prog=object;
const drawable=(o:T.Object3D)=>{const m=o as T.Mesh&{isPoints?:boolean;isLine?:boolean;isSprite?:boolean};return !!(m.isMesh||m.isPoints||m.isLine||m.isSprite)&&!!m.material;};
const visibleChain=(o:T.Object3D)=>{for(let x:T.Object3D|null=o;x;x=x.parent)if(!x.visible)return false;return true;};
const playerOwn=(o:T.Object3D)=>{for(let x:T.Object3D|null=o;x;x=x.parent)if(x.name==='main-character'||x.userData&&x.userData.nbEssential)return true;return false;};
/** The ess set rule for one object: essential from `camera` (noblock's own rule); the player's rig / nbEssential parts only when shown
 *  (its many hidden variants would make the wait long for nothing); size / camera-inside draws (sky, sea, ground, island-wide instanced
 *  props) even when hidden at frame 0 (they show at interactive). Pure enough for node tests. */
export function essObject(o:T.Object3D,camera:T.Camera,scene:T.Object3D):boolean{
 if(!drawable(o))return false;
 if(playerOwn(o))return visibleChain(o);
 try{return essentialDraw(o,camera,scene);}catch{return false;}
}
type R={compile:(s:any,c:any,t?:any)=>unknown;info:{programs?:Prog[]|null};properties:{get:(m:object)=>any}};
export type EssWait={programs:number;objects:number;step:()=>boolean;left:number;ms:number};
/**
 * Town (lag_essready): made once when the nb hold starts (frame 0 drawn, card still up). `step()` once per hold frame: polls + touches
 * the set's programs through noblock (budgeted); true = keep the card up. Ends when every program is first-used or at ESS_CAP_MS.
 */
export function createEssWait(rendererIn:object,scene:T.Scene,camera:T.Camera,opts:{now?:()=>number;beacon?:(s:string)=>void;extra?:{scenes:readonly T.Object3D[];camera:T.Camera}|null;mode?:1|2;capMs?:number;/** calm-start: named, but in no early picture: not waited for */skip?:((o:T.Object3D)=>boolean)|null}={}):EssWait{
 const renderer=rendererIn as unknown as R,now=opts.now??(()=>performance.now()),beacon=opts.beacon??(()=>{});const v2=opts.mode===2,cap=opts.capMs??(v2?ESS2_CAP_MS:ESS_CAP_MS);
 const t0=now(),progs=new Set<Prog>(),list=renderer.info.programs??[],label=new Map<Prog,string>();let objects=0;
 const take=(o:T.Object3D)=>{const ms=(o as T.Mesh).material;for(const m of Array.isArray(ms)?ms:[ms]){if(!m)continue;try{const p=renderer.properties.get(m)?.currentProgram;if(p){progs.add(p);if(!label.has(p))label.set(p,nbObjLabel(o,m));}}catch{}}};
 const objs:T.Object3D[]=[];try{scene.updateMatrixWorld();camera.updateMatrixWorld();}catch{}
 const hiddenOwn:T.Object3D[]=[];
 if(v2)scene.traverse(o=>{if(objs.length<ESS_MAX_OBJECTS&&drawable(o)&&ess2Of(o)&&!opts.skip?.(o))objs.push(o);});// round 2: the named list only, hidden ones too (compiled with Town's scene: the real key)
 else scene.traverse(o=>{if(objs.length<ESS_MAX_OBJECTS&&essObject(o,camera,scene))objs.push(o);else if(drawable(o)&&playerOwn(o))hiddenOwn.push(o);});
 for(const o of objs){const b=list.length;try{renderer.compile(o,camera,scene);}catch{}objects++;for(let i=b;i<list.length;i++){progs.add(list[i]);if(!label.has(list[i]))label.set(list[i],nbObjLabel(o));}take(o);}// a cache hit makes nothing: its existing program is taken
 for(const o of hiddenOwn)take(o);// the player's hidden parts: never compiled here, but a program they already made (the backpack flame, XS +0.2 s) is waited for
 if(opts.extra&&!v2)for(const s of opts.extra.scenes){const b=list.length;try{renderer.compile(s,opts.extra.camera);}catch{}for(let i=b;i<list.length;i++)progs.add(list[i]);s.traverse(take);}
 const all=[...progs];let done=false;
 const w:EssWait={programs:all.length,objects,left:all.length,ms:0,
  step(){if(done)return false;const nb=noBlockFor(rendererIn);const left=nb?nb.settle(all,ESS_POLLS,ESS_TOUCH,ESS_BUDGET_MS):0;w.left=left;const t=now();w.ms=Math.round(t-t0);
   if(left===0||t-t0>=cap){done=true;beacon(`ess:wait ${w.ms} ${all.length} ${left} ${left===0?'done':'cap'}`);
    // round 2 (1a): which programs were still pending at the cap (the phone's 5 of 34 were unnamed)
    if(left>0&&nb){const names:string[]=[];for(const p of all)if(nb.pendingOf(p))names.push((p as {name?:string}).name||label.get(p)||'?');beacon(`ess:left ${[...new Set(names)].join(',')}`.slice(0,72));}
    return false;}return true;},
 };
 beacon(`ess:set${v2?'2':''} ${objects} ${all.length}`);
 return w;
}
