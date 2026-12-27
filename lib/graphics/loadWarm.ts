import * as T from 'three';
import {itemKey,depthStateOf} from './warmQueue';import {load2On,nearSpawnFirst,L2_NOT_YET} from './load2';
import {beacon as loadBeacon} from '../loadBeacon';import {poIssueBlocked,poTierAOnly} from './primeOrder';
import {lagOn} from '../lagSwitches';
import {nbMarkReady,essentialDraw,noBlockFor} from './noBlockPrograms';import type {FirstDraw} from './firstDraw';import {fv2DlBudget,fv2Log,FV2_LOG_SC} from './firstVisit2';import {fv3On,fv3ClassOf} from './firstVisit3';import {warmTrim,wtBudgetMs,WT_BUDGET3_MS,WT_FRONT_IDLE_MS,WT_TELEPORT_SPEED,WT_DEST_MS,WT_DEST_PER_FRAME,WT_DEST_IN_FLIGHT,wtName,wtPath,wtRule,wtLater,wtPlace,wtModeHit,wtNear,WT_A_MS,WT_LOG_MS,WT_CHECK_MS,WT_SIFT_MS,WT_SIFT_PLAY_MS,WT_BEAT_MS,WT_IN_FLIGHT,WT_GAP_FRAMES,type WarmTrim,type WtTrigger} from './warmTrim';import {warmPace,WP_SLOW_EVERY,WP_SLOW_BEAT_MS,WP_SLOW_IN_FLIGHT,WP_IDLE_STILL_MS,WP_LOG_MS,warmPaceFrontMs,essTierA,lwCapQuery,essReadyOn,type WarmPace} from './coldFreeze';

/**
 * lag_loadwarm (Dec 3 2026, _recovery-nov20/LOADWARM-DEC3.md; lib/lagSwitches.ts, DEFAULT OFF, `&lag_loadwarm=1` = on).
 *
 * Real iPhone 13 Pro Max (A15, iOS 27, REAL-13PM-DEC2.md): with a COLD Safari shader cache (first visit, and the first session after a
 * release that changes shader text) every program used at once freezes the game 200-500 ms. KHR_parallel_shader_compile exists there:
 * after linkProgram a COMPLETION_STATUS_KHR poll normally returns in 0-1 ms and a program completes in the background in 60-89 ms
 * (bean-body 393-699 ms); reading the status right after the link blocks 56-329 ms, and ONE poll after a big batch of links blocked 2.5 s.
 *
 * What this does (owner, Dec 3: "start at the title, tier the set, a 2 s cap"):
 *  1. THE SET is built from the real scene, not a list: every drawable object (hidden ones too) x its program-relevant kind under the
 *     current lights / fog (a light-only proxy scene, as lib/graphics/warmQueue.ts does), the shadow-depth twin of every caster, the
 *     lazily made kinds through their real factories (progWarm's PROG_RECIPES: bean rig, sky, arrival, jet, trails ...), the comic ink
 *     pass' full-screen programs, and whatever Town passes (highlight twins).
 *  2. START AT THE TITLE: the title warm (lib/town/islandWarm.ts) installs this on the island renderer at its creation; the world's
 *     materials join as the build makes them (with the warm's stand-in lights, the program keys Town's frame 0 uses) and are issued in
 *     idle callbacks (never requestAnimationFrame on the title), a few per tick. A device with the title warm switched off
 *     (fi2-titleoff-v1, lib/playSession.ts) gets no title warm, so nothing starts early there either.
 *  3. ISSUE + POLL RULES: at most LW_K new programs per tick within a slice; polls at the START of a tick (before new links are issued),
 *     only of programs issued in an earlier tick, oldest first, each at most every LW_POLL_GAP_MS, LW_POLL_BUDGET_MS per tick; never more
 *     than LW_MAX_IN_FLIGHT incomplete (no big batch). A poll over LW_SLOW_POLL_MS starts a back-off (LW_BACKOFF_MS): one poll per tick,
 *     none within LW_QUIET_MS of issuing, LW_BACKOFF_IN_FLIGHT in flight. Status is read ONLY through three's isReady
 *     (COMPLETION_STATUS_KHR); LINK_STATUS / uniforms are never touched here (first use happens at the first draw, complete by then).
 *  4. TIERS + HOLD (Town, before frame 0): tier A = what the first frames draw and cannot skip (objects in the spawn camera's view, the
 *     player, sky / sea / ground, the arrival + jet effects, the ink pass) and their shadow twins; the loading card waits ONLY for tier A,
 *     at most LW_CAP_MS (2 s) after the hold starts; tier B (hidden pools, the rest of the island, rig variants ...) continues after play
 *     starts, at most LW_K_PLAY per frame in light frames, never blocking (lag_noblock's gate if that switch is on).
 *  5. WARM CACHE: the first LW_WARM_N programs issued in frame ticks that complete at their FIRST poll within LW_WARM_MS mean a warm
 *     cache (a returning player): the hold ends at once, the rest completes in the background.
 *  6. No KHR_parallel_shader_compile: not installed (`lw:ext 0`): today's behaviour.
 * Beacons: `lw:ext`, `lw:start <items>`, `lw:tap <complete>/<issued>`, `lw:set <tierA> <tierB> <complete>/<issued>`,
 * `lw:hold <ms> <A done>/<A> clean|warm|cap`, `lw:cap <remaining>`, `lw:done <n> <ms> cold|warm`, `lw:late <name>` (first 2 s of play),
 * `lw:poll max <ms> slow <n>`. `loadWarmStats()` feeds the ?fps=1 readout.
 */
export const LW_CALM_SPEED=15,LW_CALM_FLIGHT=2,LW_K=3,LW_K_PLAY=1,LW_K_PLAY_FAST=2,LW_FAST_MS=20,LW_PLAY_BUSY_MS=34,LW_SLICE_MS=8,LW_TITLE_SLICE_MS=6,LW_PLAY_SLICE_MS=4,LW_TICK_MS=10,
 /* first-draw, a turn on the title: names asked for, and the driver's time for the draws */FD_ASK_MS=3,FD_TURN_MS=90,
 LW_POLLS=8,LW_POLL_GAP_MS=16,LW_POLL_BUDGET_MS=4,LW_SLOW_POLL_MS=4,LW_QUIET_MS=100,LW_BACKOFF_MS=1000,LW_MAX_IN_FLIGHT=12,LW_BACKOFF_IN_FLIGHT=4,
 LW_WARM_N=8,LW_WARM_MS=40,LW_WARM_TICK_MS=100,LW_CAP_MS=2000,LW_LATE_WINDOW_MS=2000,LW_LATE_MAX=16,LW_SCAN_MS=2,LW_IDLE_GAP_MS=50,LW_RESCAN_MS=400;

type Prog={name?:string;cacheKey?:string;isReady?:()=>boolean};
type DepthState=ReturnType<typeof depthStateOf>;
type Proxy={isScene:true;/** lib/graphics/sceneLights.ts: whose lights */lightsOf?:T.Object3D|null;fog:unknown;environment:unknown;background:unknown;traverseVisible:(cb:(o:T.Object3D)=>void)=>void};
export type LwItem={o:T.Object3D;proxy:Proxy|T.Object3D|null;camera:T.Camera;depth?:DepthState;screen?:boolean;rt?:boolean;tierA:boolean;src?:T.Object3D;f?:boolean;wt?:boolean;soon?:boolean;lead?:boolean;kit?:boolean;/** near the start, but not in the first picture (`ahead`) */near?:boolean};
/** calm-start: not in the first picture, but in the first second after it: the people in the street and the waves (`few`). Their four programs are the longest of all (half a second each on a phone with an empty shader
 *  cache; the waves' own sheet is not one of them: the first picture draws it), so before the first picture only on a driver that has nothing else to do, or that did QUICK_N programs so far in QUICK_MS each: there they stand in the street when the card goes. */
const SOON=/^(?:(?:D:)?(?:bean-|sea-(?!swell|crest))|D:.*npc-shadow-batch|job-badges|manta-shadows|train-(?:glass|a$))/,/** without first-draw */SOON_OFF=/^(D:)?(bean-|sea-(?!swell|crest))/,QUICK_N=12,QUICK_MS=60,/* so many programs on their way at the most when one of them is handed over: from the tap on, and while the card waits */SOON_TAP=6,SOON_HOLD=4;
/** first-draw (Dec 27 2026): the sea creatures' kit (seaCreaturesKit.ts): each of its programs stopped a picture for 80 to 130 ms when its animal came into view for the first time (the rays 2 s after control, the first whale 8 s).
 *  Their pipelines are made before control (firstDraw.ts); they are handed over after the people. Not the zones' turtles and fish: the nearest swim 349 m from the start and are drawn within 160 m. */
export const FD_KIT=/^(?:(?:open-sea|summit)-(?:whale|humpback)(?!.*-shadow$)|swim-sea-core|humpback-blow|manta-(?:shadows|surfacing)|shark-bodies)/;
type Track={p:Prog;issuedAt:number;tick:number;lastPoll:number;polls:number;tierA:boolean;probe:boolean;dest?:boolean};
export type LwStats={items:number;issued:number;complete:number;tierA:number;tierADone:number;polls:number;pollMaxMs:number;slowPolls:number;inFlight:number;
 warm:-1|0|1;holdMs:number;holdWhy:string;late:number;doneMs:number;startedAt:number;tapComplete:number;tapIssued:number};
export type LoadWarm={
 /** The scene whose materials join the set (re-walked incrementally every LW_RESCAN_MS while it builds); `lights`: the light set to compile under (a proxy; null = the scene's own visible lights). */
 /** `spawn`: the camera stands where Town's first picture is taken from: what it sees comes first on the title. */
 watch(scene:T.Scene,camera:T.Camera,lights?:T.Object3D[]|null,spawn?:boolean):void;
 /** first-draw (lib/graphics/firstDraw.ts): who makes the pipelines of finished programs before control; asked once. */
 first(make:()=>FirstDraw|null):void;
 /** first-draw: the page builds the island now, about a second, and asks the driver nothing: the pipelines that are ready are made in that time. Not at the tap: behind them stood the textures that the card waits for
  *  (0.6 s longer), and a name asked for there waits for these textures (0.2 s). */
 drive():void;
 /** Lazily made object kinds (stand-ins): compiled under the watched scene's lights. `tierA`: the first frames need them. */
 add(objects:readonly T.Object3D[],tierA:boolean,first?:boolean):void;
 /** Full-screen / render-target programs (comic ink): compiled with their own scene + camera. */
 addScreen(scenes:readonly T.Object3D[],camera:T.Camera,rtFirst:boolean):void;
 /** One tick (idle callback, warm slice or animation frame): polls, then issues. `mode`: 'title' | 'load' | 'play'. */
 tick(mode?:'title'|'load'|'play',dt?:number,still?:boolean,calm?:number):void;
 /** coldfreeze lag_essready: no new issues while on (polls continue): Town's essential wait behind the card wants a quiet GPU process. */
 pause(on:boolean):void;
 /** calm-start (Dec 26 2026): the player waits: the tap (it calls this itself), or a page without a title. From here to the first picture only what that picture draws, then the people in the street (SOON);
  *  the rest comes in play, one at a time in calm pictures. The other 30 programs of the list stood in the driver's queue before the first picture's own draws: the card stayed 0.7 to 0.9 s longer for them. */
 few():void;
 /** calm-start: the driver is fast, or has this version's programs in its cache (QUICK_MS). */
 quick():boolean;
 /** Town, each frame before frame 0: true = keep the loading card up. The first call re-walks Town's real scene and fixes tier A. */
 hold(scene:T.Scene,camera:T.Camera,isTierA?:(o:T.Object3D)=>boolean):boolean;
 /** The Play tap (lib/loadProgress.ts startLoadProgress): logs how much was complete. */
 tap():void;
 frameStart():void;frameEnd():void;
 pending():number;
 /** lag_warmtrim (lib/graphics/warmTrim.ts): Town's player position, mode flags (WT_SWIM|WT_TRAIN|WT_RIDE), speed m/s, frame dt; every frame after the hold. */
 where(p:{x:number;y:number;z:number},flags:number,speed:number,dt?:number):void;
 /** lag_warmtrim: class-b programs parked until their place / mode is approached. */
 parked():number;
 /** round 2 (=3): map travel chose (x, z): its parked 'near' items go first, issued a few per frame for WT_DEST_MS; returns how many. */
 dest(x:number,z:number):number;
 /** round 2: destination items not issued yet + their programs still compiling. */
 destLeft():number;
 progress():[number,number];
 readonly stats:LwStats;
 dispose():void;
};
type R={getContext?:()=>unknown;compile:(s:any,c:any,t?:any)=>unknown;getRenderTarget:()=>unknown;setRenderTarget:(t:any)=>void;info:{programs?:Prog[]|null};properties:{get:(m:object)=>any};
 extensions:{has?:(n:string)=>boolean;get?:(n:string)=>unknown};shadowMap:{enabled:boolean}};

const progsOf=(r:R):Prog[]=>(r.info.programs as Prog[]|null|undefined)??[];
const drawable=(o:T.Object3D)=>{const m=o as T.Mesh&{isPoints?:boolean;isLine?:boolean;isSprite?:boolean};return !!(m.isMesh||m.isPoints||m.isLine||m.isSprite)&&!!m.material;};
const matsOf=(o:T.Object3D):T.Material[]=>{const m=(o as T.Mesh).material;return !m?[]:Array.isArray(m)?m:[m];};
const frustumOf=(c:T.Camera)=>{c.updateMatrixWorld();return new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));};
const visibleChain=(o:T.Object3D)=>{for(let x:T.Object3D|null=o;x;x=x.parent)if(!x.visible)return false;return true;};
const underNamed=(o:T.Object3D,name:string)=>{for(let x:T.Object3D|null=o;x;x=x.parent)if(x.name===name)return true;return false;};

/** Town's tier-A rule for one object at the hold: the player's own rig / `userData.nbEssential`, or visible and inside the spawn camera's
 *  frustum by three's own culling test (Frustum.intersectsObject: the bounding sphere frame 0 computes anyway) or never culled. */
export function tierAOf(o:T.Object3D,frustum:T.Frustum):boolean{
 if(underNamed(o,'main-character'))return true;
 for(let x:T.Object3D|null=o;x;x=x.parent)if(x.userData&&x.userData.nbEssential)return true;
 if(LW_A_NAMES.test(o.name||'')||matsOf(o).some(m=>LW_A_NAMES.test(m.name||'')))return true;// the arrival + jetpack effects (shown in the first second, pooled hidden)
 if(!visibleChain(o))return false;
 if(!o.frustumCulled)return true;
 try{return frustum.intersectsObject(o);}catch{return false;}
}
/** lag_warmmiss (lib/graphics/warmMiss.ts): objects under these names are issued right after tier A, before the rest of tier B (the first
 *  seconds of play draw them: trains driving in, the townsfolk, the job badges, the foot ring ...; WARM-MISS-DEC3.md inventory). */
export const WARM_MISS_FIRST=/^(island-line-trains|island-townsfolk|npc-shadow-batch|player-foot-ring|truck-landing-indicator|ride-change-light|island-jobs|beach-finds|island-shore-water|backpack-|warm-miss-)/;
export function warmMissFirst(o:T.Object3D):boolean{for(let x:T.Object3D|null=o;x;x=x.parent)if(x.name&&WARM_MISS_FIRST.test(x.name))return true;return false;}
/** Effects the first second of play shows (the arrival + jetpack; pooled hidden, so not in the camera test). */
export const LW_A_NAMES=/^(comic-fx-arrival|comic-fx-jet|jetpack-downwash|character-teleport-arrival|sky-dome)/;
/** Shadow twins: tier A when their caster is, or when a visible caster stands within this many metres of the camera (frame 0's shadow box). */
export const LW_SHADOW_A_M=90;

export function createLoadWarm(rendererIn:object,opts:{now?:()=>number;beacon?:(s:string)=>void;parallel?:boolean;idle?:(fn:()=>void)=>void;first?:((o:T.Object3D)=>boolean)|null;pace?:WarmPace|null;frontMs?:number;capMs?:number;essA?:boolean;trim?:WarmTrim|null;wtBudget?:number;/** calm-start: no front after a capped wait (default lag_calm) */calm?:boolean}={}):LoadWarm|null{
 const renderer=rendererIn as unknown as R;
 const now=opts.now??(()=>performance.now()),beacon=opts.beacon??((s:string)=>{try{loadBeacon(s);}catch{}});
 let parallel=opts.parallel;
 if(parallel===undefined){try{parallel=renderer.extensions.has?!!renderer.extensions.has('KHR_parallel_shader_compile'):renderer.extensions.get?.('KHR_parallel_shader_compile')!=null;}catch{parallel=false;}}
 beacon(`lw:ext ${parallel?1:0}`);if(!parallel)return null;
 const t0=now();
 const stats:LwStats={items:0,issued:0,complete:0,tierA:0,tierADone:0,polls:0,pollMaxMs:0,slowPolls:0,inFlight:0,warm:-1,holdMs:-1,holdWhy:'',late:0,doneMs:-1,startedAt:Math.round(t0),tapComplete:-1,tapIssued:-1};
 try{if(typeof window!=='undefined')(window as any).__fiLw=stats;}catch{}
 const firstRule=opts.first??null;/* lag_warmmiss: qF = issued right after tier A, before the rest of tier B (never holds the card) */
 const qA:LwItem[]=[],qF:LwItem[]=[],qB:LwItem[]=[],seen=new Set<string>(),inFlight:Track[]=[],known=new WeakSet<object>(),tierAProgs=new Set<Prog>();
 let disposed=false,tickNo=0,lastTick=-1e9,lastIssueAt=-1e9,backoffUntil=-1e9,holdStart=-1,holdEnd=-1,doneSaid=false,started=false,warmSamples=0,warmHits=0;
 /* coldfreeze lag_warmpace (lib/graphics/coldFreeze.ts): the tier-B pace after the hold; p5 = the per-5 s log window */
 const capMs=opts.capMs??lwCapQuery()??LW_CAP_MS,essA=opts.essA??essReadyOn();/* coldfreeze: &lw_cap=<ms>; essready: beach finds + backpack in tier A */
 const pace=opts.pace===undefined?warmPace():opts.pace,frontMs=opts.frontMs??(pace==='front'?warmPaceFrontMs():0);const lwpLog=fv2Log();let lwpSaid=0,dlSaid=false,paused=false,playFrames=0,stillSince=-1,frontStart=-1,frontIssued0=0,p5At=-1,p5I=0,p5C=0;
 let frameLen=-1,lateNames=new Set<string>(),scanStack:T.Object3D[]=[],scanAt=-1e9,idleArmed=false,pwMax=0,pwAt=t0;
 /* lag_warmtrim (lib/graphics/warmTrim.ts): the first-draw table (log), the parked class-b items, the approach queue qR */
 const trim=opts.trim===undefined?warmTrim():opts.trim,trimOn=trim==='1'||trim==='2'||trim==='3',wtBudget=opts.wtBudget??(trim==='2'?wtBudgetMs():trim==='3'?wtBudgetMs(undefined,WT_BUDGET3_MS):0);
 /* round 2 (=3): on the title, class a (by name) is issued right after load2's near-spawn items, ahead of the rest (qTA; moved to qB's head at the hold) */
 const qTA:LwItem[]=[];const destSet=new Set<LwItem>();let destUntil=-1e9;
 type WtRec={n:string;k:string;t:'A'|'F'|'B';ph:string;i:number;u:number;said?:boolean};type Park={it:LwItem;trig:WtTrigger;place:{x:number;y:number;z:number;r:number}|null};
 const wtRecs:WtRec[]=[],wtByGl=new WeakMap<object,WtRec>(),wtUsedQ:WtRec[]=[],wtLines:string[]=[],parkedL:Park[]=[],qR:LwItem[]=[];
 let wtDropped=0,wtParkedN=0,wtReleased=0,wtIssuedR=0,wtFrontStart=-1,wtFrontI0=0,wtFrontSaid=false,wtHoldPrev=-1,wtCheckAt=-1e9,wtLastDt=0,wtGap=0,wtSumSaid=false,wtParkSaid=false,wtCSaid=false;
 if(trim){beacon(`wt:mode ${trim}`);try{const gl=renderer.getContext?.() as {useProgram?:(p:unknown)=>void}|undefined;if(gl&&gl.useProgram){const u0=gl.useProgram;
  gl.useProgram=function(this:unknown,p:unknown){if(p&&typeof p==='object'){const r=wtByGl.get(p as object);if(r&&r.u<0){r.u=now();if(r.t!=='A')wtUsedQ.push(r);}}return u0.call(this,p);};}}catch{/* no table */}
  try{if(typeof window!=='undefined')(window as any).__fiWt={recs:wtRecs,get f0(){return holdEnd;},get t0(){return t0;},get parked(){return parkedL.map(x=>[wtName(x.it.o,x.it.src),x.trig,x.place?Math.round(x.place.x):null,x.place?Math.round(x.place.z):null]);},get stats(){return {dropped:wtDropped,parked:wtParkedN,released:wtReleased,issuedR:wtIssuedR,left:parkedL.length,qR:qR.length};}};}catch{}}
 const wtKey=(it:LwItem)=>wtName(it.o,it.src)+' '+wtPath(it.src??it.o);
 const wtNote=(made:Prog[],it:LwItem)=>{const n=wtName(it.o,it.src),k=wtPath(it.src??it.o),tt:'A'|'F'|'B'=it.tierA?'A':it.f?'F':'B';
  for(const p of made){const g=(p as {program?:unknown}).program;const r:WtRec={n,k,t:tt,ph:curMode[0],i:Math.round(now()-t0),u:-1};wtRecs.push(r);if(g&&typeof g==='object')wtByGl.set(g as object,r);}};
 /** From the hold on (trim 1 / 2): the next tier-F/B item to issue: class a by name, or a visible object near the spawn camera; other
  *  visible objects are parked by place ('near'), hidden ones by a mode rule (swim / train / ride); hidden ones with no rule (class c) dropped. */
 const wtKeep=(it:LwItem):boolean=>{if(it.wt||it.screen)return true;
  const rule=wtRule(wtKey(it));if(rule==='a'){it.wt=true;return true;}const place=wtPlace(it.src??it.o);
  if(place){if(W?.camPos&&wtNear(W.camPos,place,0)){it.wt=true;return true;}parkedL.push({it,trig:'near',place});wtParkedN++;return false;}
  if(rule){parkedL.push({it,trig:rule,place:null});wtParkedN++;return false;}wtDropped++;return false;};
 /** =3: a title-time tier-B item of class a (by name; before the hold only). */
 const titleA=(it:LwItem):boolean=>trim==='3'&&holdStart<0&&wtRule(wtKey(it))==='a';
 let fewOnly=false,busyMs=0;const soon=(x:LwItem)=>x.soon??=(fd?SOON:SOON_OFF).test(wtName(x.o,x.src)),pick=(is:(x:LwItem)=>boolean):LwItem|undefined=>{for(const q of [qF,qTA,qB]){const i=q.findIndex(is);if(i>=0)return q.splice(i,1)[0];}return undefined;},soonNext=()=>pick(soon);
 /** calm-start: the player waits (`few`): what is left of the first picture's own kinds, until Town looks for itself (`hold`); then the people and the waves, when they cost the card nothing */
 const kindF=():LwItem|undefined=>{let i=-1;/* first-draw: what the first picture sees before what only stands near the start, beside it or behind the camera: in a slow start three such programs stood in front of a third of the wait */if(fd)i=qF.findIndex(x=>!soon(x)&&!x.near);if(i<0&&(!fd||!fewOnly))i=qF.findIndex(x=>!soon(x));return i>=0?qF.splice(i,1)[0]:undefined;},
  nearNext=()=>{const i=holdStart<0?qF.findIndex(x=>!!x.near&&!soon(x)):-1;return i>=0?qF.splice(i,1)[0]:undefined;},
  fewNext=():LwItem|undefined=>(holdStart<0?kindF():undefined)??(lw.quick()||inFlight.length<(fd?holdStart<0?SOON_TAP:SOON_HOLD:+(holdStart<0))?soonNext()??(fd?nearNext()??kitNext():undefined):undefined);
 /** calm-start: not before the first picture. In Town's own scene only what is hidden there, and then the player's hidden parts too (the classic body under the bean: one program of the longest kind), but for the pack's flames */
 const later=(o:T.Object3D)=>calmOn&&trim==='3'&&(holdStart<0?wtLater(o):!visibleChain(o)&&(wtLater(o)||underNamed(o,'main-character')&&!/^backpack-/.test(wtName(o)))||notYet(o));
 /** short card (Dec 27 2026): groups that stand in the scene while Town is built and in none of its first pictures (load2.ts: Town's first step puts them away). The card waited for seven of their programs, one after the other in WebKit (0.3 to 0.6 s). */
 const notYet=(o:T.Object3D)=>{for(let x:T.Object3D|null=o;x;x=x.parent)if(L2_NOT_YET.test(x.name))return true;return false;};
 const nextB=():LwItem|undefined=>{if(fewOnly&&holdEnd<0)return fewNext();for(;;){const it=(calmOn&&trim==='3'?holdStart<0?kindF():soonNext():undefined)??qF.shift()??qTA.shift()??qB.shift();if(!it||!trimOn||holdStart<0)return it;if(wtKeep(it))return it;}};
 /** trim: classify the queues ahead of issuing (a time budget per tick), so tier B holds only what will be issued (=2's front ends when class a is done). */
 const wtSift=(until:number)=>{for(const q of [qF,qB]){let w=0;for(let i=0;i<q.length;i++){const it=q[i];if(!it.wt&&now()<until&&!wtKeep(it))continue;q[w++]=it;}q.length=w;}};
 let W:{scene:T.Scene;camera:T.Camera;proxy:Proxy;depthProxy:Proxy;lights:T.Object3D[]|null;tierRule:((o:T.Object3D)=>boolean)|null;camPos?:T.Vector3}|null=null;
 const near=(o:T.Object3D,c:T.Vector3)=>{const e=o.matrixWorld.elements,dx=e[12]-c.x,dy=e[13]-c.y,dz=e[14]-c.z;return dx*dx+dy*dy+dz*dz<LW_SHADOW_A_M*LW_SHADOW_A_M;};
 let rt:T.WebGLRenderTarget|null=null;const plainTarget=()=>rt??(rt=new T.WebGLRenderTarget(1,1,{depthBuffer:false}));
 const one=(o:T.Object3D)=>({traverse:(cb:(x:T.Object3D)=>void)=>cb(o),traverseVisible:()=>{}}) as unknown as T.Object3D;
 const proxyOf=(scene:T.Scene,lights:T.Object3D[]|null,depth:boolean):Proxy=>({isScene:true,lightsOf:lights?null:scene,get fog(){return depth?null:scene.fog;},get environment(){return depth?null:scene.environment;},get background(){return depth?null:scene.background;},
  traverseVisible:cb=>{if(lights){for(const l of lights)cb(l);return;}scene.traverseVisible(o=>{if((o as T.Light).isLight)cb(o);});}} as Proxy);
 const ready=(p:Prog)=>known.has(p as object);
 const watchProg=(p:Prog|undefined|null,tierA:boolean,isNew:boolean)=>{
  if(!p||typeof p!=='object')return;if(tierA&&!tierAProgs.has(p)){tierAProgs.add(p);stats.tierA++;if(ready(p))stats.tierADone++;}
  if(ready(p)||inFlight.some(x=>x.p===p)){if(tierA)for(const x of inFlight)if(x.p===p)x.tierA=true;return;}
  if(!isNew&&!p.isReady){known.add(p as object);stats.complete++;if(tierA)stats.tierADone++;return;}
  inFlight.push({p,issuedAt:now(),tick:tickNo,lastPoll:-1e9,polls:0,tierA,probe:isNew&&curMode!=='title'});};
 let curMode:'title'|'load'|'play'='load';
 /* first-draw (lib/graphics/firstDraw.ts): the pipelines of what is drawn first are made before control. `shows`: what a program will draw, until it is finished; at the hold every object of the first picture once more
  * (`own`: its own corners may be other ones than those of the first object with this material) */
 let fd:FirstDraw|null=null;const shows=new Map<Prog,[T.Object3D,T.Material,boolean,boolean][]>(),own=new WeakSet<T.Object3D>(),fin:Prog[]=[],kit=(x:LwItem)=>x.kit??=FD_KIT.test(wtName(x.o,x.src));
 /** the ones that stand far away or hidden, and so were put aside until the player comes near (wtKeep) */
 const kitNext=():LwItem|undefined=>{const i=parkedL.findIndex(x=>kit(x.it));return pick(kit)??(i>=0?parkedL.splice(i,1)[0].it:undefined);};
 const offer=(p:Prog)=>{const w=shows.get(p);if(!w||!fd)return;shows.delete(p);for(const x of w)try{fd.offer(p,...x);}catch{/* its first real draw makes it, as before */}};
 const wants=(p:Prog,o:T.Object3D,m:T.Material,shadow:boolean,sure:boolean)=>{const w=shows.get(p)??[];w.push([o,m,shadow,sure]);shows.set(p,w);if(ready(p)&&w.length===1)fin.push(p);};
 const fdEnd=()=>{shows.clear();twins.clear();views.length=fin.length=0;fd?.dispose();fd=null;},fdDone=()=>{if(fd)beacon(`fd:made ${fd.made} ${Math.round(fd.factor*100)}`);fdEnd();};/* the card goes */
 /** The page has work of its own (the title's pictures, the island's build after the tap) while the driver makes them: ask nothing, the answer would stand behind them and the page with it. */
 const making=(t:number)=>!!fd&&holdStart<0&&fd.busy(t);
 /** Finished programs get their corners (their names are asked for, a few ms each: about FD_ASK_MS a turn on the title, all behind the card), then about `ms` of the driver's time goes into drawing them. */
 const fdTurn=(title:boolean,ms:number)=>{view();const t=now();while(fin.length){offer(fin.shift()!);if(title&&now()-t>=FD_ASK_MS)break;}if(ms>0)fd!.step(ms,title);};
 /** The first picture's own corners: [object, material, in the shadow pass], until the material has its program. */
 let views:[T.Object3D,T.Material,boolean][]=[];
 const view=()=>{if(views.length)views=views.filter(([o,m,shadow])=>{const p=renderer.properties.get(m)?.currentProgram;if(p)wants(p,o,m,shadow,true);return !p;});};
 const again=(o:T.Object3D,inView:boolean)=>{if(!fd||holdStart<0||own.has(o))return;own.add(o);const c=o as Caster,shade=c.castShadow&&renderer.shadowMap.enabled&&(inView||!!W?.camPos&&visibleChain(o)&&near(o,W.camPos));
  for(const m of matsOf(o)){if(inView)views.push([o,m,false]);const d=shade?twins.get(twinKey(c,depthStateOf(m as never))):undefined;if(d)views.push([o,d,true]);}};
 /** Compile one item (cache hits make no program); returns the number of NEW programs. */
 const compileItem=(it:LwItem):number=>{
  const list=progsOf(renderer),b=list.length,prev=renderer.getRenderTarget();
  try{
   const target=it.depth||it.rt?plainTarget():null;if(target!==prev)renderer.setRenderTarget(target);
   if(it.depth){const m=(it.o as T.Mesh).material as any,s=it.depth;m.side=s.side;m.map=s.map;m.alphaMap=s.alphaMap;m.alphaTest=s.alphaTest;m.displacementMap=s.displacementMap;m.displacementScale=s.displacementScale;}
   if(it.screen)renderer.compile(it.o,it.camera,it.o);else renderer.compile(one(it.o),it.camera,it.proxy as T.Scene);
  }catch{/* links at its first draw, as before */}
  finally{try{if(renderer.getRenderTarget()!==prev)renderer.setRenderTarget(prev);}catch{}}
  const after=progsOf(renderer),made=after.length>b?after.slice(b):[];
  for(const p of made){stats.issued++;watchProg(p,it.tierA,true);}
  if(made.length&&lwpLog&&curMode==='play'&&lwpSaid<FV2_LOG_SC){lwpSaid++;beacon(`lwp:${made.map(p=>p.name||'?').join(',').slice(0,48)} ${(it.o.name||'-').slice(0,24)}`);}/* lag_fv2 / fv2_log: names the play-time background links (labels only) */
  if(trim&&made.length)wtNote(made,it);
  if(!it.screen){for(const m of matsOf(it.o)){let cp:Prog|undefined,all:Map<string,Prog>|undefined;try{const mp=renderer.properties.get(m);cp=mp?.currentProgram;all=mp?.programs;}catch{}if(cp&&!made.includes(cp))watchProg(cp,it.tierA,false);
   if(fd&&holdEnd<0&&(it.tierA||it.f||soon(it)||kit(it)||titleA(it)))all?.forEach(p=>{if(p===cp||made.includes(p))wants(p,it.o,m,!!it.depth,it.tierA||soon(it)||kit(it)||m.name==='sea-swell');});}}
  return made.length;
 };
 const fv3Dep=fv3On('dep');const calmOn=opts.calm??lagOn('calm');
 type Caster=T.Mesh&{customDepthMaterial?:T.Material;isSkinnedMesh?:boolean;isInstancedMesh?:boolean;isBatchedMesh?:boolean;instanceColor?:unknown;skeleton?:T.Skeleton;bindMatrix?:T.Matrix4};
 /** first-draw: the depth material of each kind of shadow */
 const twins=new Map<string,T.Material>();
 const twinKey=(o:Caster,depth:DepthState)=>{const custom=o.customDepthMaterial;return 'D'+[o.isSkinnedMesh?'S':'',o.isInstancedMesh?'I'+(o.instanceColor?'c':''):'','M'+Object.values(o.geometry?.morphAttributes??{}).map(a=>a.length)/* the shape's own targets decide the program (not the weights: a pack that nobody wears has one too, and stood for the worn one's shadow) */,custom?custom.uuid:'d',depth.side,depth.map?1:0,depth.alphaMap?1:0,depth.alphaTest>0?1:0,depth.displacementMap&&depth.displacementScale!==0?1:0,W?.lights?'t':'s'].join('|');};
 const twinFor=(o:Caster,m:T.Material,tierA:boolean):LwItem|null=>{
  if(!W||o.isBatchedMesh)return null;if(fv3Dep&&fv3ClassOf(o as never))return null;/* lag_fv3 dep: drawn with a shared depth class (made on the title by early) */const depth=depthStateOf(m as never),custom=o.customDepthMaterial,key=twinKey(o,depth);
  if(seen.has(key))return null;seen.add(key);
  const dm=(custom??new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})) as T.MeshDepthMaterial;let twin:T.Mesh;
  if(o.isSkinnedMesh&&o.skeleton){const s=new T.SkinnedMesh(o.geometry,dm);s.bind(o.skeleton,o.bindMatrix);twin=s;}
  else if(o.isInstancedMesh){const im=new T.InstancedMesh(o.geometry,dm,1);if(o.instanceColor)im.setColorAt(0,new T.Color(1,1,1));twin=im;}
  else{twin=new T.Mesh(o.geometry,dm);if(o.morphTargetInfluences){twin.morphTargetInfluences=o.morphTargetInfluences;twin.morphTargetDictionary=o.morphTargetDictionary;}}
  twin.name='lw-depth';if(fd)twins.set(key,dm);return {o:twin,proxy:W.depthProxy,camera:W.camera,depth,tierA,src:o};
 };
 /** calm-start: what can stop a picture while its program is missing (the player, the sky, the sea's sheets, a wall close by: never held back) is handed over before the rest of the first picture. The waves' sheet came as no. 18
  *  of 40 and stopped frame 0 for 160 to 510 ms in the model of a phone with an empty shader cache. */
 const putA=(it:LwItem)=>{let stops=false;if(calmOn&&trim==='3'&&holdStart>=0&&W&&!it.screen&&!it.depth)try{stops=it.o.name==='island-sea-crest'||essentialDraw(it.o,W.camera,W.scene);}catch{/* as before: in its turn */}
  if(!stops){qA.push(it);return;}it.lead=true;let i=0;while(i<qA.length&&qA[i].lead)i++;qA.splice(i,0,it);};
 /** short card (Dec 27 2026): what the title's camera sees when it stands where Town's first picture is taken from (islandWarm.ts): a chunk that only shows on the horizon was no thing "near the start", and the card waited for it. */
 let ahead:T.Frustum|null=null;
 /** The kinds (and kinds of shadow) queued on the title of which nothing in that picture was met yet. A kind is asked for once, for the first thing of it that the walk comes to, wherever that stands: when a thing in the picture
  *  follows, the kind moves up (the far half of the island and the ground chunks came only when Town stood, 1.8 s on the way in a slowed Chrome). */
 const unseen=new Map<string,LwItem>(),looked=new WeakSet<T.Object3D>(),
  toFront=(k:string)=>{const x=unseen.get(k);if(!x)return;unseen.delete(k);x.near=undefined;if(!x.f)for(const q of [qTA,qB]){const i=q.indexOf(x);if(i>=0){q.splice(i,1);x.f=true;qF.push(x);return;}}},
  met=(o:T.Object3D,k:string)=>{const c=o as T.Mesh,casts=c.castShadow&&renderer.shadowMap.enabled;if(!ahead||holdStart>=0||!unseen.has(k)&&!casts||looked.has(o)||later(o)||!tierAOf(o,ahead))return;looked.add(o);toFront(k);
   if(casts)for(const m of matsOf(o)){if(!m.visible)continue;const t=twinFor(c as never,m,false);if(t){t.f=true;qF.push(t);stats.items++;}else toFront(twinKey(c as never,depthStateOf(m as never)));}};
 /** Queue one object (+ its shadow twins) if its key is new under the current light set. */
 const enqueue=(o:T.Object3D,tierA:boolean,first=false)=>{
  if(!W||!drawable(o))return;if(o.name==='island-sea-crest'&&calmOn&&trim==='3'&&holdStart>=0)tierA=true;/* the shore waves: hidden until their columns are made, and part of the first picture (half a second after the card in two cold starts of four) */const k=itemKey(o)+(W.lights?'|t':'|s');
  if(seen.has(k)){met(o,k);if(tierA&&!later(o))promote(o);if(!later(o))again(o,tierA);return;}seen.add(k);
  const lt=later(o),away=lt&&holdStart>=0&&notYet(o);if(lt)tierA=false;if(away&&(o as T.InstancedMesh).isInstancedMesh&&!(o as T.InstancedMesh).count)return;/* rings and force fields of players who are not here: made when somebody comes */const seen_=first||!!ahead&&holdStart<0&&tierAOf(o,ahead),fq=!lt&&!tierA&&(seen_||!!firstRule&&firstRule(o)),near_=fq&&!seen_&&!!ahead||undefined;const q=tierA?qA:fq?qF:qB;
  const it0:LwItem={o,proxy:W.proxy,camera:W.camera,tierA,f:fq||undefined,near:near_};if(q===qA)putA(it0);else(q===qB&&!lt&&titleA(it0)?qTA:q).push(it0);stats.items++;const wait=!!ahead&&holdStart<0&&!tierA&&!seen_&&!lt;if(wait)unseen.set(k,it0);
  const c=o as T.Mesh;if(c.castShadow&&renderer.shadowMap.enabled&&!away/* or the first picture's shadow of the same kind would count as asked for */)for(const m of matsOf(o)){if(!m.visible)continue;const t=twinFor(c as never,m,tierA||(!!W.camPos&&visibleChain(o)&&near(o,W.camPos)));if(t){if(fq)t.f=true;t.near=near_;const tq=t.tierA?qA:fq?qF:qB;(tq===qB&&!lt&&titleA(t)?qTA:tq).push(t);if(wait)unseen.set(twinKey(c as never,t.depth!),t);stats.items++;}else if(seen_)toFront(twinKey(c as never,depthStateOf(m as never)));}
 };
 /** An object already queued in tier B (title walk) that Town's hold finds in view moves to tier A. */
 const promote=(o:T.Object3D)=>{for(const q of [qF,qB]){const i=q.findIndex(x=>x.o===o);if(i>=0){const it=q.splice(i,1)[0];it.tierA=true;putA(it);return;}}};
 const scan=(until:number)=>{
  if(!W)return;
  if(!scanStack.length){if(curMode==='play'||now()-scanAt<LW_RESCAN_MS)return;scanStack.push(W.scene);}// in play: no new passes (heat): the hold's walk is the set
  while(scanStack.length&&now()<until){const o=scanStack.pop()!;for(let i=o.children.length-1;i>=0;i--)scanStack.push(o.children[i]);
   if(o.name==='lw-depth'||o.name==='warm-depth')continue;enqueue(o,W.tierRule?W.tierRule(o):false);}
  if(!scanStack.length)scanAt=now();
 };
 const backoff=(t:number)=>t<backoffUntil;
 const pollRound=(t:number)=>{
  if(!inFlight.length||making(t))return;
  const bo=backoff(t);if(bo&&t-lastIssueAt<LW_QUIET_MS)return;
  const free=calmOn&&trim==='3',cap=bo&&!free?1:LW_POLLS;let t1=now(),n=0,slow=0;/* the first answer waits for all that the driver still has to do; asked again right after it, the driver is free: the other finished programs were not seen for up to a second */
  const due=inFlight.filter(x=>x.tick<tickNo&&t-x.lastPoll>=LW_POLL_GAP_MS).sort((a,b)=>(a.tierA===b.tierA?0:a.tierA?-1:1)||a.lastPoll-b.lastPoll||a.issuedAt-b.issuedAt);
  for(const x of due){if(n>=cap||now()-t1>=LW_POLL_BUDGET_MS)break;n++;
   const a=now();let ok=true;try{ok=!x.p.isReady||!!x.p.isReady();}catch{ok=true;}const d=now()-a,ours=!!fd?.answered(a,d);if(ours)t1=now();
   stats.polls++;if(d>stats.pollMaxMs)stats.pollMaxMs=d;if(d>pwMax)pwMax=d;x.polls++;
   if(x.probe&&x.polls===1&&warmSamples<LW_WARM_N){warmSamples++;if(ok&&(a-x.issuedAt<=LW_WARM_MS||x.tick===tickNo-1&&a-x.issuedAt<=LW_WARM_TICK_MS))warmHits++;/* complete at the very next tick: warm (slow frames: Chrome 4x ticks are 50+ ms apart) */if(warmSamples===LW_WARM_N&&stats.warm<0)stats.warm=warmHits===LW_WARM_N?1:0;}
   x.lastPoll=a;
   if(ok){known.add(x.p as object);nbMarkReady(x.p as object);stats.complete++;if(x.tierA)stats.tierADone++;inFlight.splice(inFlight.indexOf(x),1);if(shows.has(x.p))fin.push(x.p);}
   if(d>LW_SLOW_POLL_MS&&!ours){stats.slowPolls++;backoffUntil=now()+LW_BACKOFF_MS;if(free&&!slow++){t1=now();continue;}break;}}
  stats.inFlight=inFlight.length;
 };
 const issueRound=(t:number,k:number,sliceMs:number,capIn?:number)=>{
  const end=t+sliceMs,cap=capIn??(backoff(t)?LW_BACKOFF_IN_FLIGHT:LW_MAX_IN_FLIGHT);let made=0;
  if(poIssueBlocked())return;/* prime-order ord: the hold tick before a prime slice's draws issues nothing (off: false) */
  while(made<k&&inFlight.length<cap&&now()<end){const it=qA.shift()??(poTierAOnly()?undefined:nextB());/* prime-order lwq: tier A only from Town's build to frame 0 (off: false) */if(!it)break;const m=compileItem(it);if(m>0){made+=m;lastIssueAt=now();}}
  stats.inFlight=inFlight.length;
 };
 const maybeDone=()=>{
  if(doneSaid||!started||qA.length||qF.length||qB.length||inFlight.length||scanStack.length||holdEnd<0)return;
  doneSaid=true;stats.doneMs=Math.round(now()-t0);if(trimOn&&!wtParkSaid){wtParkSaid=true;beacon(`wt:park ${wtParkedN} ${wtDropped}`);}beacon(`lw:done ${stats.issued} ${stats.doneMs} ${stats.warm===1?'warm':'cold'}`);beacon(`lw:poll max ${Math.round(stats.pollMaxMs)} slow ${stats.slowPolls} n ${stats.polls}`);
 };
 const hidden=()=>{try{return typeof document!=='undefined'&&document.hidden;}catch{return false;}};
 const idleKick=()=>{// title / load ticks: idle callbacks (never requestAnimationFrame on the title), until Town's hold takes over
  if(idleArmed||disposed||holdEnd>=0)return;idleArmed=true;
  const run=()=>{idleArmed=false;if(disposed||holdEnd>=0)return;if(!hidden())lw.tick(holdStart<0&&W&&W.lights?'title':'load');if(lw.pending()||scanStack.length||!W)idleKick();};
  if(opts.idle)opts.idle(run);
  else{const w=(typeof window!=='undefined'?window:null) as (Window&{requestIdleCallback?:(cb:()=>void,o?:{timeout:number})=>number})|null;
   if(w&&w.requestIdleCallback)w.requestIdleCallback(run,{timeout:120});else setTimeout(run,LW_IDLE_GAP_MS);}
 };
 const lw:LoadWarm={stats,
  first(make){if(!fd&&!disposed&&holdEnd<0)try{fd=make();}catch{fd=null;}},
  drive(){if(!fd)return;for(const p of shows.keys())if(!fin.includes(p))try{if(!p.isReady||p.isReady())fin.push(p);}catch{/* later */}fdTurn(false,Infinity);},
  watch(scene,camera,lights=null,spawn=false){if(disposed)return;if(spawn&&calmOn&&trim==='3')ahead=frustumOf(camera);W={scene,camera,lights,proxy:proxyOf(scene,lights,false),depthProxy:proxyOf(scene,lights,true),tierRule:W?.tierRule??null};scanStack=[];scanAt=-1e9;
   if(!started){started=true;beacon(`lw:start ${stats.items}`);if(pace)beacon(`wp:mode ${pace}`);}idleKick();},
  add(objects,tierA,first=false){if(disposed||!W)return;for(const o of objects)o.traverse(x=>enqueue(x,tierA,first));idleKick();},
  addScreen(scenes,camera,rtFirst){if(disposed)return;scenes.forEach((s,i)=>{const k='screen:'+s.uuid;if(seen.has(k))return;seen.add(k);qA.push({o:s,proxy:null,camera,screen:true,tierA:true});stats.items++;
   if(rtFirst&&i===0){qA.push({o:s,proxy:null,camera,screen:true,rt:true,tierA:true});stats.items++;}});},
  tick(mode='load',dt,still,calm=0){
   if(disposed)return;const t=now();if(t-lastTick<LW_TICK_MS)return;const card=mode==='play'&&!!fd&&!!noBlockFor(renderer)?.behind();if(mode==='play'&&fd&&!card)fdDone();
   if(mode==='play'&&pace){playFrames++;if(still===true){if(stillSince<0)stillSince=t;}else if(still===false)stillSince=-1;
    if(p5At<0){p5At=t;p5I=stats.issued;p5C=stats.complete;}
    else if(t-p5At>=WP_LOG_MS){beacon(`lw:p5 +${Math.round((t-(holdEnd>=0?holdEnd:t0))/1000)} i${stats.issued-p5I} c${stats.complete-p5C} q${qA.length+qF.length+qB.length+inFlight.length}`);p5At=t;p5I=stats.issued;p5C=stats.complete;}}
   if(mode==='play'&&!card&&dt!==undefined&&dt>LW_PLAY_BUSY_MS&&pace!=='idle'){return;}// a heavy frame: issue in a lighter one
   if(inFlight.length&&!making(t)/* that is not the time of a program */)busyMs+=Math.min(250,t-lastTick);lastTick=t;tickNo++;curMode=mode;
   if(W)scan(t+(mode==='play'?.5:LW_SCAN_MS));
   pollRound(t);
   if(trimOn&&holdStart>=0&&(qF.length||qB.length))wtSift(now()+(mode==='play'?WT_SIFT_PLAY_MS:WT_SIFT_MS));
   let k=mode==='play'?(dt!==undefined&&dt<LW_FAST_MS?LW_K_PLAY_FAST:LW_K_PLAY):LW_K;
   if(mode==='play'&&pace==='slow'){k=playFrames%WP_SLOW_EVERY===0&&dt!==undefined&&dt<=WP_SLOW_BEAT_MS&&inFlight.length<WP_SLOW_IN_FLIGHT?1:0;}// one program per N frames, after an on-beat frame, few compiling
   else if(mode==='play'&&pace==='idle'){k=stillSince>=0&&t-stillSince>=WP_IDLE_STILL_MS&&(dt===undefined||dt<=LW_PLAY_BUSY_MS)?k:0;}// only while the player stands still
   /* calm-start (Dec 26 2026, lib/conductor.ts): nothing new for the driver in the first seconds after control (what a picture needs it links itself), then one program at a time */if(mode==='play'&&calm)k=calm<2&&tickNo%WP_SLOW_EVERY===0&&(dt===undefined||dt<=LW_PLAY_BUSY_MS)&&inFlight.length<LW_CALM_FLIGHT?1:0;
   if(paused)k=0;
   /* lag_fv2 dl (lib/graphics/firstVisit2.ts): after the tap, before the hold: the download is network time, link faster (off: null) */const dl=fv2DlBudget(stats.tapIssued>=0,holdStart>=0,mode);
   if(dl&&k>0){if(!dlSaid){dlSaid=true;beacon(`fv2:dl ${stats.complete}/${stats.issued} q ${qA.length+qF.length+qB.length}`);}issueRound(now(),dl.k,dl.sliceMs,dl.cap);}
   else if(k>0)issueRound(now(),k,mode==='title'?LW_TITLE_SLICE_MS:mode==='play'?LW_PLAY_SLICE_MS:LW_SLICE_MS);
   if(t-pwAt>10000&&pwMax>0){pwAt=t;beacon(`lw:poll max ${Math.round(pwMax)} slow ${stats.slowPolls} n ${stats.polls}`);pwMax=0;}
   if(fd&&!making(now())&&(holdStart>=0||!fewOnly))fdTurn(holdStart<0,holdStart>=0?Infinity:fd.title?FD_TURN_MS:0);/* first-draw: on the title in short turns; from the tap to the build (drive) nothing, not even a name asked for; behind the card all that are ready, until it goes */
   maybeDone();
  },
  hold(scene,camera,isTierA){
   if(disposed||holdEnd>=0)return false;const t=now();const holdGap=wtHoldPrev>=0?t-wtHoldPrev:0;wtHoldPrev=t;/* night-fixes: the last card frame's length */
   if(holdStart<0){holdStart=t;lw.few();if(qTA.length){qB.unshift(...qTA);qTA.length=0;}/* =3: class a left over from the title goes first */
    // Town's real scene, real lights, its spawn camera: what frame 0 draws is tier A (anything already issued under the same key is a cache hit)
    try{scene.updateMatrixWorld();}catch{}const fr=frustumOf(camera),cp=new T.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const rule=isTierA??((o:T.Object3D)=>tierAOf(o,fr)||essA&&essTierA(o));
    const tierRule=(o:T.Object3D)=>{try{return rule(o);}catch{return false;}};
    W={scene,camera,lights:null,proxy:proxyOf(scene,null,false),depthProxy:proxyOf(scene,null,true),tierRule,camPos:cp};
    scanStack=[scene];scan(now()+40);// one synchronous walk behind the card (bounded to 40 ms); the rest per tick
    started=true;beacon(`lw:set ${qA.length} ${qB.length} ${stats.complete}/${stats.issued}`);}
   const iPre=stats.issued,k0=tickNo;lw.tick('load');const quietTick=tickNo!==k0&&stats.issued===iPre;
   const aLeft=qA.length+inFlight.filter(x=>x.tierA).length;
   const why=aLeft===0?'clean':stats.warm===1?'warm':t-holdStart>=capMs?'cap':'';
   if(!why)return true;
   // lag_warmtrim=2: tier A is done (or capped): keep the card up while class a is issued, for up to wt_budget ms
   if((trim==='2'||trim==='3')&&why!=='warm'&&!wtFrontSaid&&!fewOnly&&!(trim==='3'&&why==='cap'&&calmOn)/* calm-start: the card has waited its two seconds; the rest comes in play, one at a time */){/* =3: the same front with a small budget (WT_BUDGET3_MS 400): class a was linked on the title */if(wtFrontStart<0){wtFrontStart=t;wtFrontI0=stats.issued;}const left=qF.length+qB.length+inFlight.length+(scanStack.length?1:0);
    /* ROUND 3 (real XS: `wt:front 903-1113 0 671-813`): class a was linked on the title, so the front often has nothing NEW to issue (cache
     hits, or the in-flight cap full of title links still compiling) while `left` still counts the unsifted class b / c items it will
     park: with =3 the front ends once WT_FRONT_IDLE_MS pass with no new program (beacon gets a 4th token ` idle`) */
    /* night-fixes (Dec 6, real XS round 3: `wt:front 869 / 1003 0 .. idle`, expected 150-400): the check runs once per card frame and a
       cold XS card frame is 400-1000 ms (and the front usually starts on the hold's FIRST frame, tier A already clean), so the 150 ms clock
       was read one whole card frame later. A card frame whose tick RAN and issued nothing, and that itself lasted >= WT_FRONT_IDLE_MS (or
       is the hold's first frame: the title already ran this queue), counts as the idle window: the front ends in that frame */
    const idle=trim==='3'&&left>0&&stats.issued===wtFrontI0&&(t-wtFrontStart>=WT_FRONT_IDLE_MS||quietTick&&(holdGap>=WT_FRONT_IDLE_MS||holdGap===0));
    if(left>0&&t-wtFrontStart<wtBudget&&!idle)return true;wtFrontSaid=true;beacon(`wt:front ${Math.round(t-wtFrontStart)} ${stats.issued-wtFrontI0} ${left}${idle?' idle':''}`);}
   // coldfreeze lag_warmpace=front: tier A is done (or capped): keep the card up and issue tier B at the load pace for up to WP_FRONT_MS
   if(pace==='front'&&why!=='warm'){if(frontStart<0){frontStart=t;frontIssued0=stats.issued;}const left=qF.length+qB.length+inFlight.length+(scanStack.length?1:0);
    if(left>0&&t-frontStart<frontMs)return true;beacon(`wp:front ${Math.round(t-frontStart)} ${stats.issued-frontIssued0} ${left}`);}
   holdEnd=now();stats.holdMs=Math.round(holdEnd-holdStart);stats.holdWhy=why;
   if(why==='cap')beacon(`lw:cap ${aLeft}`);
   beacon(`lw:hold ${stats.holdMs} ${stats.tierADone}/${stats.tierA} ${why}`);
   return false;
  },
  pause(on){paused=on;if(!on&&holdEnd>=0)fdDone();},few(){fewOnly=calmOn&&trim==='3';},quick:()=>stats.complete>=QUICK_N&&busyMs/stats.complete<=QUICK_MS,
  tap(){if(stats.tapIssued>=0)return;lw.few();stats.tapComplete=stats.complete;stats.tapIssued=stats.issued;beacon(`lw:tap ${stats.complete}/${stats.issued} q ${qA.length+qF.length+qB.length}`);},
  frameStart(){frameLen=holdEnd>=0&&now()-holdEnd<=LW_LATE_WINDOW_MS?progsOf(renderer).length:-1;},
  frameEnd(){if(frameLen<0)return;const list=progsOf(renderer);if(list.length>frameLen)for(const p of list.slice(frameLen)){stats.late++;const n=(p.name||String(p.cacheKey??'').slice(0,24)).slice(0,40);
   if(lateNames.size<LW_LATE_MAX&&!lateNames.has(n)){lateNames.add(n);beacon(`lw:late ${n}`);}}frameLen=-1;},
  pending(){return qA.length+qF.length+qTA.length+qB.length+qR.length+inFlight.length+(scanStack.length?1:0);},
  parked(){return parkedL.length;},
  dest(x,z){if(disposed||!trimOn||holdEnd<0)return 0;const at={x,y:0,z},hit:LwItem[]=[];
   for(let i=parkedL.length-1;i>=0;i--){const e=parkedL[i];if(e.trig==='near'&&e.place&&wtNear(at,e.place,0)){parkedL.splice(i,1);hit.push(e.it);wtReleased++;}}
   for(const it of hit)destSet.add(it);qR.unshift(...hit);destUntil=now()+WT_DEST_MS;return hit.length;},
  destLeft(){let n=0;for(const it of qR)if(destSet.has(it))n++;for(const x of inFlight)if(x.dest)n++;return n;},
  where(p,flags,speed,dt){
   if(disposed||!trim||holdEnd<0)return;const t=now(),late=dt!==undefined&&dt>WT_BEAT_MS,calm=!late&&wtLastDt<=WT_BEAT_MS;wtLastDt=dt??0;
   // releases: the place / mode is approached (checked every WT_CHECK_MS; one array walk over the parked items)
   // round 2 (=3): a teleport / map arrival reads as thousands of m/s for a frame: x 3-6 s of lead released everything (headless: 93 items
   // at the stadium arrival); above WT_TELEPORT_SPEED the speed counts as 0 (the destination warm covers map travel)
   const sp=trim==='3'&&speed>WT_TELEPORT_SPEED?0:speed;
   if(parkedL.length&&t-wtCheckAt>=WT_CHECK_MS){wtCheckAt=t;const hits:Record<string,number>={};
    for(let i=parkedL.length-1;i>=0;i--){const x=parkedL[i];const go=x.trig==='near'?!!x.place&&wtNear(p,x.place,sp,trim==='3'):wtModeHit(x.trig,flags);
     if(go){parkedL.splice(i,1);qR.push(x.it);wtReleased++;hits[x.trig]=(hits[x.trig]||0)+1;}}
    for(const k in hits)beacon(`wt:rel ${k} ${hits[k]}`);}
   // round 2 (=3): a map-travel destination: its items a few per frame for WT_DEST_MS (the "Loading area" moment), calm or not
   if(destSet.size&&t<destUntil&&!paused){let k=0;while(k<WT_DEST_PER_FRAME&&inFlight.length<WT_DEST_IN_FLIGHT&&qR.length&&destSet.has(qR[0])){const it=qR.shift()!;destSet.delete(it);const n0=inFlight.length,m=compileItem(it);for(let i=n0;i<inFlight.length;i++)inFlight[i].dest=true;if(m>0){wtIssuedR+=m;lastIssueAt=now();k++;}}}
   else if(destSet.size&&t>=destUntil)destSet.clear();
   // the approach queue: ONE new program on a calm frame (this one and the last on the beat), few compiling, never paused
   if(qR.length&&!paused&&(++wtGap)>=WT_GAP_FRAMES&&calm&&inFlight.length<WT_IN_FLIGHT){wtGap=0;while(qR.length){const it=qR.shift()!;const m=compileItem(it);if(m>0){wtIssuedR+=m;lastIssueAt=now();break;}}}
   // log: one first-draw line per frame; never-drawn (class c) at +180 s; the summary
   if(trim==='log'&&wtUsedQ.length){const r=wtUsedQ.shift()!;const ms=Math.round(r.u-holdEnd);r.said=true;beacon(`wt:${ms<WT_A_MS?'a':'b'} ${r.n} ${ms}`);}
   else if(wtLines.length)beacon(wtLines.shift()!);
   if(!wtSumSaid&&t-holdEnd>=WT_LOG_MS){wtSumSaid=true;let a=0,b=0,c=0;for(const r of wtRecs){if(r.t==='A')continue;if(r.u<0){c++;if(trim==='log'&&!wtCSaid)wtLines.push(`wt:c ${r.n} -`);}else if(r.u-holdEnd<WT_A_MS)a++;else b++;}wtCSaid=true;
    wtLines.push(`wt:sum a${a} b${b} c${c} park${parkedL.length} drop${wtDropped} rel${wtReleased} r${wtIssuedR}`);}
  },
  progress(){const a=stats.tierA+qA.length;return [Math.min(stats.tierADone,a),a];},
  dispose(){if(disposed)return;disposed=true;qA.length=0;qF.length=0;qTA.length=0;qB.length=0;qR.length=0;parkedL.length=0;inFlight.length=0;fdEnd();scanStack=[];W=null;try{rt?.dispose();}catch{}if(registry.get(rendererIn)===lw)registry.delete(rendererIn);if(last===lw)last=null;void lateNames;lateNames=new Set();},
 };
 return lw;
}

// ---- one per renderer: the title warm installs it at the renderer's creation, Town finds it (or installs it on its own renderer)
const registry=new WeakMap<object,LoadWarm>();let last:LoadWarm|null=null;
export function loadWarmFor(renderer:object):LoadWarm|null{return registry.get(renderer)??null;}
export function loadWarmStats():LwStats|null{return last?.stats??null;}
/** Install on a renderer when lag_loadwarm is on (idempotent; null without the switch or KHR_parallel_shader_compile). */
export function installLoadWarm(renderer:object,on=lagOn('loadwarm')):LoadWarm|null{
 if(!on)return null;const prev=registry.get(renderer);if(prev)return prev;
 const lw=createLoadWarm(renderer,{first:load2On('a')?nearSpawnFirst/* load2 a: what is near the spawn first */:load2On('b')?null/* load2 b: no queue jumping */:lagOn('warmmiss')?warmMissFirst:null});if(!lw)return null;registry.set(renderer,lw);last=lw;
 try{if(typeof globalThis!=='undefined')(globalThis as any).__fiLwTap=()=>{try{lw.tap();}catch{}};}catch{}
 return lw;
}
/** Town's main island render (around warmQ.frameStart / frameEnd): `lw:late` in the first 2 s of play and the background tier-B tick. */
const frameAt=new WeakMap<object,number>();
/** `calm`: 0 = as before, 1 = one program at a time, 2 = none (the first seconds after control; an approach at speed still counts). */
export function loadWarmFrameStart(renderer:object,still?:boolean,pos?:{x:number;y:number;z:number},flags=0,speed=0,calm=0){const lw=registry.get(renderer);if(!lw)return;try{const t=performance.now(),p=frameAt.get(lw);frameAt.set(lw,t);if(lw.stats.holdMs>=0&&lw.pending())lw.tick('play',p===undefined?undefined:t-p,still,calm);if(pos&&lw.stats.holdMs>=0&&(calm!==2||speed>LW_CALM_SPEED)/* 3 = a first draw waits for the driver: no background program, but what the player comes near goes on */)lw.where(pos,flags,speed,p===undefined?undefined:t-p);lw.frameStart();}catch{}}
/**
 * round 2 (=3, item 3): map travel to (x, z). The trim parks a place's programs until the player is within WT_NEAR_M; map travel
 * arrives at once (13 Pro Max push 14: the first stadium arrival linked 3-12 programs, 0.8-1.6 s of freezes in 3 of 5 trim runs). The
 * destination's parked items are released at once and issued a few per frame; `commit` (the arrival) waits until they are linked and
 * complete or `maxMs` (WT_DEST_MS 600), after the area pill's own pack wait. Without =3 (or no load warm): commit at once.
 * Beacon `wt:dest <items> <ms> <left>`.
 */
export function loadWarmDest(x:number,z:number,commit:()=>void,maxMs=WT_DEST_MS){
 const lw=last;let n=0;try{n=lw&&warmTrim()==='3'?lw.dest(x,z):0;}catch{n=0;}
 if(!lw||n===0){commit();return;}
 const t0=performance.now();const step=()=>{let left=0;try{left=lw.destLeft();}catch{left=0;}const ms=performance.now()-t0;
  if(left===0||ms>=maxMs){try{loadBeacon(`wt:dest ${n} ${Math.round(ms)} ${left}`);}catch{}commit();return;}setTimeout(step,50);};
 setTimeout(step,50);
}
/** coldfreeze lag_essready: pause / resume the load warm's issuing (Town's essential wait behind the card). */
export function loadWarmPause(renderer:object,on:boolean){try{registry.get(renderer)?.pause(on);}catch{}}
export function loadWarmFrameEnd(renderer:object){try{registry.get(renderer)?.frameEnd();}catch{}}
