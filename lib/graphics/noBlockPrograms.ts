/**
 * lag_noblock (Dec 2 2026, _recovery-nov20/NOBLOCK-DEC2.md): the island frame can no longer freeze on a new shader program.
 *
 * Real iPhones (REAL-13PM-DEC2 / REAL-XS-DEC2): WebKit's linkProgram returns at once and the 200-500 ms wait (A15 / iOS 27) lands in the
 * first status read / uniform query of three's WebGLProgram first use. In three r169 that first use is `program.getUniforms()` (setProgram,
 * WebGLRenderer.js:1960, right after getProgram creates the program at :1689) and `program.getAttributes()` (WebGLBindingStates.setup);
 * both run `onFirstUse` (WebGLProgram.js:920: LINK_STATUS + info logs when debug.checkShaderErrors, then the uniform / attribute queries).
 * Every draw - main pass, ink / comic passes, the shadow map's depth materials (WebGLShadowMap.js:361/375) - goes through the PUBLIC
 * `renderer.renderBufferDirect` (renderObject calls `_this.renderBufferDirect`, WebGLRenderer.js:1617-1627).
 *
 * What this does (no fork of three; the instance is patched at renderer creation, guarded by REVISION '169'):
 *  1. every new WebGLProgram (caught at `renderer.info.programs.push`, the program cache's own array) gets a gate in front of its
 *     getUniforms / getAttributes. Compile + link were already issued by the constructor (with KHR_parallel_shader_compile they return
 *     at once).
 *  2. inside the island frame (`noBlockBegin` / `noBlockEnd` around Town's renderer.render) a draw whose program is not complete
 *     (three's own `isReady()` = COMPLETION_STATUS_KHR, cached by three, the ONE poller the warm queue also reads; each program polled at
 *     most once per POLL_GAP_MS, at most POLLS_PER_RENDER polls per renderer.render) throws a private sentinel out of setProgram before
 *     any GL state is touched; the renderBufferDirect wrapper catches it and the object is simply not drawn this frame (the material
 *     keeps the pending program as currentProgram, so the next frame tries again). When complete, first use runs (cheap) and draws.
 *  3. stand-in: if the same material already has a READY program for the same kind of object (instanced / skinned / batched / morph /
 *     vertex colours / tangents / screen-or-target), that program draws in the meantime (night lights switching on keep the DAY variant
 *     until the night one is ready). Essential objects (below) without a stand-in take today's blocking path.
 *  4. a program still pending after MAX_WAIT_MS takes the blocking path once (never invisible forever): `nb:block <name> timeout`.
 *  5. no KHR_parallel_shader_compile (COMPLETION_STATUS cannot be polled): at most ONE blocking first use per renderer.render and per
 *     SPREAD_MS; other new programs' objects wait (so one freeze never becomes five in a row).
 *  6. production: renderer.debug.checkShaderErrors = false (its LINK_STATUS read + three info logs are a synchronous wait); dev keeps it.
 *  Outside the island frame (bakes, previews, rooms, warm prepare draws, one-shot render-to-texture) nothing changes: today's path.
 *
 * Essential (never skipped; stand-in or block): full-screen / orthographic-camera draws (ink, final blit, HUD); anything under the
 * player's own character (`main-character`) or an object with `userData.nbEssential`; anything the camera is inside of or that spans
 * more than ESSENTIAL_SPAN of the view height (sky dome, sea surface, the ground chunk under / around the player, a building filling the
 * screen). Shadow-map draws (scene === null) are never essential: a late shadow for a few frames.
 *
 * noblock2 (Dec 3 2026, _recovery-nov20/NOBLOCK2-DEC2.md):
 *  - polls moved out of the draws: once per island frame (noBlockBegin) the waiting programs are polled oldest-first, POLLS_PER_RENDER
 *    per frame, each at most every POLL_GAP_MS, never within FRESH_MS of its link being issued, within POLL_BUDGET_MS (a WebKit status read
 *    can wait behind the GPU process); the draws only read the cached flag. The old in-draw budget starved programs late in draw order at
 *    low frame rates (100+ night variants), which then hit the 2 s timeout and froze. A stand-in-drawn object never times out.
 *  - prime (Town: frame 0 and the frames behind the loading card): nothing blocks, essentials included; the card drops after the first
 *    frame with no skip / stand-in (`noBlockClean`, cap NB_HOLD_MS in Town); `noBlockPreissue` links the hidden objects play needs at once.
 *  - soft (`noBlockSoft`: rooms' warm prepare draws, the stadium feed): a pending program is skipped, never waited for.
 *  - out of any frame (bakes, one-shot renders): one status read first, so a program that completed in the background is used at no cost.
 *  - a program three releases leaves the poll set; slow first uses (>= SLOW_FIRST_MS) are reported `nb:first <name> <ms> <mode>`.
 * Beacons: `nb:ext 0|1` (once per renderer, also with the switch off), `nb:skip <programs waited> <max ms an object waited>` (first three
 * finishes, then at most every 5 s), `nb:block <name> <essential|timeout|spread>` (capped). `noBlockStats()` feeds the ?fps=1 readout.
 */
import * as T from 'three';
import {beacon as loadBeacon} from '../loadBeacon';
import {lagOn} from '../lagSwitches';
import {fv2On} from './firstVisit2';import {fv3On} from './firstVisit3';

export const NB_THREE_REVISION='169';
/* noblock2: polls are rare and fair (POLL_GAP_MS per program, POLLS_PER_RENDER per island frame, oldest first, never a program issued
   less than FRESH_MS ago, at most POLL_BUDGET_MS of status reads per frame); MAX_WAIT_MS only for an object with no stand-in. */
export const MAX_WAIT_MS=2000,POLL_GAP_MS=50,FRESH_MS=50,EPISODE_GAP_MS=500,POLLS_PER_RENDER=4,PRIME_POLLS=24,POLL_BUDGET_MS=3,SPREAD_MS=250,ESSENTIAL_SPAN=.6,BLOCK_BEACONS=24,FIRST_BEACONS=16,SLOW_FIRST_MS=20,FIRST_PER_FRAME=2,SIZE_WAIT_MS=400,TOUCH_PER_FRAME=2,PRIME_TOUCH=8,TOUCH_BUDGET_MS=6,SKIP_BEACON_GAP_MS=5000,NEAR_M=40,NEAR_MIN_R=3,NEAR_SCREEN=.04,
 /* noblock3 batch rules (real iPhone 13 Pro Max, Dec 3: ONE COMPLETION_STATUS poll waited 2.5 s right after night fall issued dozens of links) */
 ESS_STARVE_MS=250,/** calm-start (Dec 26 2026): with essready=2 a thing that may come late (ESS_SOFT, or only big on the screen) never makes a picture wait while the driver works through a full queue: the sea's
  swell stood in the way for 0.35 to 0.39 s in each cold run, the stadium's flags for 1.1 s. After this long it is drawn at any price, as before. */SOFT_WAIT_MS=8000,ISSUE_PER_FRAME=2,ISSUE_PER_FAST_FRAME=4,FAST_FRAME_MS=20,ISSUE_QUIET_MS=100,SLOW_POLL_MS=4,SLOW_POLL_WINDOW_MS=1000,SLOW_POLL_BACKOFF_MS=250,POLL_BEACON_MS=10000;

type Prog={name?:string;id?:number;cacheKey?:string;isReady?:()=>boolean;getUniforms:()=>unknown;getAttributes:()=>unknown;destroy?:()=>void};
type PState={/** its first draw is done */drawn?:boolean;/** when a picture first asked for that draw */wantAt?:number;/** the picture that last held it back */heldAt?:number;gu?:()=>unknown;ga?:()=>unknown;born:number;done:boolean;ready:boolean;dead:boolean;lastPoll:number;firstSkip:number;lastSkip:number;hitRender:number;kind:number;p:Prog;inv?:boolean;maxFrac?:number;minDist?:number;obj?:string};
type R={info:{programs:Prog[];render?:{frame:number}};renderBufferDirect:(...a:any[])=>void;properties:{get:(m:object)=>any};compile?:(s:any,c:any,t?:any)=>unknown;
 extensions:{has?:(n:string)=>boolean;get?:(n:string)=>unknown};getRenderTarget:()=>unknown;debug?:{checkShaderErrors:boolean};render?:unknown};
export type NbOpts={now?:()=>number;beacon?:(s:string)=>void;parallel?:boolean;production?:boolean;revision?:string;on?:boolean;near?:boolean;ess?:boolean;ess2?:boolean;fv2Soft?:boolean;/** calm-start: first draws one at a time (default: with essready=2 and the conductor) */paced?:boolean};
export type NbStats={slowPolls:number;issued:number;deferred:number;queueMax:number;ext:number;waited:number;maxWaitMs:number;skippedDraws:number;standIns:number;blocks:number;timeouts:number;pending:number;pollMs:number;pollMaxMs:number;polls:number;touches:number;touchMs:number;touchMaxMs:number;firstUseMs:number;firstUseMaxMs:number;slowFirst:number;softSkips:number;primeSkips:number;/** first draws held back for a later picture */paced:number};
export type NbHandle={begin:()=>void;end:()=>void;stats:NbStats;dispose:()=>void;isEssential:(o:T.Object3D,cam:T.Camera,scene:unknown,geo?:T.BufferGeometry)=>boolean;
 prime:(on:boolean)=>void;clean:()=>boolean;soft:<X>(fn:()=>X)=>X;primeSoft:<X>(fn:()=>X)=>X;waiting:()=>number;
 /** calm-start (lib/conductor.ts): how many programs, whoever asked for them, the driver has and has not reported complete; whether something in view waits for its program or its first draw (`wanted(true)`: for its first draw only, its program is there). */
 linking:()=>number;wanted:(ready?:boolean)=>boolean;
 /** round 2: true while noblock has not first-used this program (ess:left names). */
 pendingOf:(p:object)=>boolean;
 /** first-draw (lib/graphics/firstDraw.ts): its pipeline is made: nothing of it waits for a turn. */
 drawn:(p:object)=>void;/** the loading card is still up: frame 0 and the pictures behind it */behind:()=>boolean;
 /** coldfreeze lag_essready (lib/graphics/coldFreeze.ts): behind the card, poll (up to `polls`) and first-use (up to `touches`) these
  *  programs within `budgetMs`; returns how many are not first-used yet. */
 settle:(progs:readonly object[],polls:number,touches:number,budgetMs:number)=>number};

/* X3-load N7 (Dec 15 2026): the skip sentinel is ONE pre-made Error (identity checks only, as before). Chrome with an inspector attached
   (every automated profile: the audits' "1.1-1.3 s program gate") captures a detailed stack trace for each throw of a NON-Error value
   (~100-200 us at the game's stack depth: 2.3-6.7k skips over load + 10 s = 0.5-1.3 s); an Error carries its own stack, so the throw is
   plain again: gate self time 0.9-1.1 s -> 0 in m2e (x3/m2*.json). WebKit / JSC: 1.7 us a throw either way (m5). NB_ERROR_SENTINEL=false = the old object. */
const NB_ERROR_SENTINEL=true,PENDING:object=NB_ERROR_SENTINEL?Error('nb'):{nbPending:true};
/** coldfreeze `lag_essready` (2 = round 2, COLD-FREEZE-DEC4.md "ROUND 2"; the DEFAULT in the browser since Dec 26 2026, `&lag_essready=0` = off): 0 off, 1 = round 1, 2 = v2 (named list, early start,
 *  decor demoted to the non-blocking path). Parsed here (the lowest module) so noblock, the load warm and the room warm share it. */
export function essMode(q?:string):0|1|2{
 let s='';if(q!==undefined)s=q;else{try{if(typeof window==='undefined'||!window.location)return 0;s=window.location.search;}catch{return 0;}}
 try{const p=new URLSearchParams(s);if(p.get('lag')==='0')return 0;const v=p.get('lag_essready');return v===null||v==='2'?2:v==='1'?1:0;}catch{return 0;}
}
/** essready=2 (1d): what an essential draw may SKIP after interactive instead of blocking (a few frames late, never a freeze). The real
 *  iPhone 13 Pro Max blockers (live push 14, nb_log): beach-finds-main (camera inside the beach's instanced sphere), backpack-flame (the
 *  player's jetpack flame, hidden until the first take-off), stadium-stand-flags / stadium-sponsors-ring (big on screen: the size rule's
 *  400 ms wait then a block, +40 / +95 s). Decor, gear effects and instanced props spread over an area are never what makes the frame
 *  wrong; the sky, the sea, the ground chunks, the player's own body, the full-screen passes stay essential. */
/* ROUND 3 (Dec 5 night, real XS 3/4 runs: `nb:block clear-window-seabed essential` 306-316 ms at the tour's landing ~f0+51 s): the
 *  clear-window seabed / water (a swim-mode or by-place parked item, not warmed before a boost landing) skips until complete too. */
export const ESS_SOFT=/^(beach-finds|beach-sparkles|backpack-flame|stadium-|gashapon-|pickup-|plaza-flags|vending-|comic-fx-|jetpack-|lantern-|train-|clear-window-|surrounding-ocean-swell|island-sea-crest|island-shore-water)/;
/** lag_fv2 pre (lib/graphics/firstVisit2.ts): softEssential + the shore sheet made at the bake (island-shore-water: XS `BLOCK essential
 *  island-shore-water` in the game:interactive frame, 629-827 ms): skips until complete, polled, the 2 s timeout still bounds it. */
export const FV2_SOFT=/^island-shore-water$/;
export function fv2SoftEssential(o:any):boolean{if(softEssential(o))return true;for(let a=o,i=0;a&&i<24;a=a.parent,i++)if(a.name&&FV2_SOFT.test(a.name))return true;return false;}
/** calm-start: pictures between two first draws while few things wait; from so many on, one in every picture; from so many, two (nightfall: every program of the island is new); the sheets under and around the player, which are never held back. */
export const /** a first draw waits this long at most while the driver still compiles: it would stand behind all of that, and the picture with it */DRAW_LINK_MS=250,FIRST_DRAW_GAP=2,FIRST_DRAW_MANY=4,FIRST_DRAW_CROWD=12,SHEETS=/^(surrounding-ocean|island-shore|continuous-sandy|fishing-shore|dive-surface|sea-swell)/;
/** calm-start (Dec 26 2026): behind the loading card an essential draw waits for its program, so that frame 0 is whole. A mesh spread over the sea counts as essential there (the camera stands inside its sphere): the
 *  mantas' shadows kept the card up for 270 to 1050 ms. These come a moment later, like the rest of the soft things; the sea's own sheets still wait. */
export const PRIME_SOFT=/^(manta-|clear-window-|comic-fx-|beach-sparkles|backpack-flame|jetpack-|pickup-)/;
/** See-through things never count as essential, but the first picture is not whole without the shore waves: behind the card they wait for their program like the swell. Mostly it is ready long before (asked for by name in the
 *  hold); a hold that ended before their mesh existed asked nobody, and they came .39 s after control (1 start of 22, the processor 6 x slower, Dec 26 2026). */
export const PRIME_HARD=/^island-sea-crest/;
const primeSoft=(o:any):boolean=>{let soft=false;for(let a=o,i=0;a&&i<24;a=a.parent,i++){if(a.name==='main-character')return false;/* what the player wears is whole at once */soft||=!!a.name&&PRIME_SOFT.test(a.name);}return soft;};
export function softEssential(o:any):boolean{
 if(!o)return false;let inPlayer=false;
 for(let a=o,i=0;a&&i<24;a=a.parent,i++){if(a.name&&ESS_SOFT.test(a.name))return true;if(a.name==='main-character')inPlayer=true;}
 if(inPlayer)return false;// the player's own body: essential
 return !!(o.isInstancedMesh||o.isBatchedMesh||o.isPoints||o.isLine);// spread over an area: the camera inside its sphere is not 'on screen'
}
/** A short label for the drawn object (nb:block's third token): its name, else its first named ancestor, else its three type. */
export function nbObjLabel(o:any,mat?:any):string{
 try{for(let a=o,i=0;a&&i<6;a=a.parent,i++)if(a.name)return String(a.name).slice(0,28);if(mat&&mat.name)return String(mat.name).slice(0,28);return o&&o.type?String(o.type):'-';}catch{return '-';}
}
/** coldfreeze lag_essready: programs another poller (the load warm) has seen COMPLETE; noblock counts them ready without its own read. */
const knownReady=new WeakSet<object>();
export function nbMarkReady(p:object|null|undefined){if(p&&typeof p==='object')knownReady.add(p);}
let lastStats:NbStats|null=null;
const handles=new WeakMap<object,NbHandle>();
/** Live counters of the most recently installed island renderer (the ?fps=1 readout line); null when not installed. */
export function noBlockStats():NbStats|null{return lastStats;}

/** Kind of object a program is compiled for (three's program key parts that depend on the object, not the material). */
export function kindOf(o:any,g:any,rt:unknown):number{
 const ma=g&&g.morphAttributes||{},ca=g&&g.attributes&&g.attributes.color,mc=(ma.position||ma.normal||ma.color||[]).length|0;
 return (o.isInstancedMesh?1:0)|(o.isSkinnedMesh?2:0)|(o.isBatchedMesh?4:0)|(o.instanceColor?8:0)|(o.morphTexture?16:0)|(ma.position?32:0)|(ma.normal?64:0)|
  (ma.color?128:0)|(ca&&ca.itemSize===4?256:0)|(g&&g.attributes&&g.attributes.tangent?512:0)|(rt?1024:0)|(Math.min(mc,255)<<11);
}

const _s=new T.Sphere(),_c=new T.Vector3();
/** noblock2: the last essentialDraw() was true only by on-screen size (not the player, not ortho, not around the camera). */
export let lastBySize=false;
/** The essential rule (see the header). Cheap enough: it only runs for a draw whose program is pending. */
export function essentialDraw(o:any,cam:any,scene:unknown,geo?:any,mat?:any):boolean{
 lastBySize=false;
 if(scene===null||scene===undefined)return false;// shadow map / depth passes
 if(cam&&cam.isOrthographicCamera)return true;// full-screen passes, HUD
 for(let a=o,i=0;a&&i<24;a=a.parent,i++){if(a.name==='main-character'||(a.userData&&a.userData.nbEssential))return true;}
 // by size only an opaque Mesh (sky, sea, ground, a wall): never transparent decals / sparkles / glints, points or lines spread over an area
 const m=mat||o.material;if(!o.isMesh||!m||(Array.isArray(m)?m.some((x:any)=>x&&x.transparent):m.transparent))return false;
 const g=geo||o.geometry;if(!g||!cam)return false;
 try{
  if(!g.boundingSphere)g.computeBoundingSphere();const bs=g.boundingSphere;if(!bs||!(bs.radius>=0))return false;
  _s.copy(bs).applyMatrix4(o.matrixWorld);_c.setFromMatrixPosition(cam.matrixWorld);
  const d=_c.distanceTo(_s.center),r=_s.radius;if(d<=r*1.05)return true;// the camera is inside (sky, sea, ground under the player)
  if(cam.isPerspectiveCamera){const tanHalf=Math.tan(cam.fov*Math.PI/360)/(cam.zoom||1);if(r/Math.sqrt(Math.max(1e-6,d*d-r*r))>ESSENTIAL_SPAN*tanHalf){lastBySize=true;return true;}}
 }catch{}
 return false;
}

/** noblock3: [share of the screen area 0..1, distance from the camera m] of an object's bounding sphere (perspective cameras), or null. */
export function screenShare(o:any,cam:any,geo?:any):[number,number]|null{
 try{const g=geo||o.geometry;if(!g||!cam||!cam.isPerspectiveCamera)return null;if(!g.boundingSphere)g.computeBoundingSphere();const bs=g.boundingSphere;if(!bs||!(bs.radius>=0))return null;
  _s.copy(bs).applyMatrix4(o.matrixWorld);_c.setFromMatrixPosition(cam.matrixWorld);const d=_c.distanceTo(_s.center),r=_s.radius;if(d<=r)return [1,0];
  const tanHalf=Math.tan(cam.fov*Math.PI/360)/(cam.zoom||1),rp=r/Math.sqrt(d*d-r*r)/tanHalf,asp=cam.aspect||1;// radius in half-view-heights
  return [Math.min(1,Math.PI*rp*rp/(4*asp)),Math.max(0,d-r)];}catch{return null;}
}
/** noblock3 near-essential (opt-in `near`): an OPAQUE mesh close to the camera and big (a building, a street) or covering > NEAR_SCREEN of the view. */
export function nearEssential(o:any,cam:any,scene:unknown,geo?:any,mat?:any):boolean{
 if(scene===null||scene===undefined||!o||!o.isMesh)return false;const m=mat||o.material;if(!m||(Array.isArray(m)?m.some((x:any)=>x&&x.transparent):m.transparent))return false;
 const ss=screenShare(o,cam,geo);if(!ss)return false;if(ss[0]>NEAR_SCREEN)return true;
 return ss[1]<NEAR_M&&_s.radius>=NEAR_MIN_R;
}

/** Patch one renderer (idempotent). Returns null when the switch is off or three is not r169 (then: today's path, loudly). */
export function installNoBlock(rendererIn:object,opts:NbOpts={}):NbHandle|null{
 const renderer=rendererIn as unknown as R;// a T.WebGLRenderer (typed loosely: the program internals are not in three's typings)
 const prev=handles.get(renderer);if(prev)return prev;
 const now=opts.now??(()=>performance.now()),beacon=opts.beacon??((s:string)=>{try{loadBeacon(s);}catch{}});
 let parallel=opts.parallel;
 if(parallel===undefined){try{parallel=renderer.extensions.has?!!renderer.extensions.has('KHR_parallel_shader_compile'):renderer.extensions.get?.('KHR_parallel_shader_compile')!=null;}catch{parallel=false;}}
 beacon(`nb:ext ${parallel?1:0}`);
 const on=opts.on??lagOn('noblock');if(!on)return null;
 const essOn=opts.ess??essMode()>0,ess2=opts.ess2??essMode()===2,fv2Soft=opts.fv2Soft??(fv2On('pre')||fv3On('pre2'));/* coldfreeze (lib/graphics/coldFreeze.ts): shared completion + an essential draw may read the status inside the quiet window */
 let near=!!opts.near;try{if(opts.near===undefined&&typeof window!=='undefined')near=/[?&]nb_near=1/.test(window.location.search);}catch{}
 const rev=opts.revision??T.REVISION;
 if(rev!==NB_THREE_REVISION){console.error(`lag_noblock: built for three r${NB_THREE_REVISION}, found r${rev}: NOT installed (re-check WebGLRenderer setProgram / WebGLProgram onFirstUse)`);beacon(`nb:rev ${rev}`);return null;}
 const programs=renderer.info&&renderer.info.programs;
 if(!Array.isArray(programs)||typeof renderer.renderBufferDirect!=='function'){console.error('lag_noblock: renderer shape changed: NOT installed');beacon('nb:shape');return null;}
 const production=opts.production??(typeof process!=='undefined'&&process.env&&process.env.NODE_ENV==='production');
 if(production&&renderer.debug)renderer.debug.checkShaderErrors=false;
 const stats:NbStats={slowPolls:0,issued:0,deferred:0,queueMax:0,ext:parallel?1:0,waited:0,maxWaitMs:0,skippedDraws:0,standIns:0,blocks:0,timeouts:0,pending:0,pollMs:0,pollMaxMs:0,polls:0,touches:0,touchMs:0,touchMaxMs:0,firstUseMs:0,firstUseMaxMs:0,slowFirst:0,softSkips:0,primeSkips:0,paced:0};lastStats=stats;
 let log:unknown[][]|null=null;try{if(typeof window!=='undefined'){(window as any).__fiNb=stats;if(/[?&]nb_log=1/.test(window.location.search))log=(window as any).__fiNbLog=[];}}catch{}// the measurement harness reads the counters (tiny, read-only use)
 const states=new WeakMap<Prog,PState>(),waiting=new Set<PState>(),held=new Set<PState>(),paced=!!parallel&&(opts.paced??(ess2&&lagOn('calm')));let firstDrawAt=-1e9,firstDraws=0;const took=()=>{if(firstDrawAt!==renderNo){firstDrawAt=renderNo;firstDraws=0;}firstDraws++;};
 let l2p=0;/* load2 c: the frame-0 prime (Town) */let active=0,soft=0,prime=false,inDraw=false,cCam:any=null,cScene:unknown=null,cObj:any=null,cMat:any=null,cGeo:any=null,pendingHit:PState|null=null;
 let firstLeft=FIRST_PER_FRAME,renderNo=0,spreadAt=-1e9,spreadRender=-1,blockBeacons=0,firstBeacons=0,finishes=0,skipBeaconAt=-1e9,frameMisses=0,lastMisses=-1,frameEss=0,lastEss=-1;
 let lastPollAt=-1e9,issuedThisFrame=0,lastIssueAt=-1e9,lastSlowPollAt=-1e9,pollBackoffUntil=-1e9,pwMax=0,pwN=0,pwAt=-1e9,lastFrameAt=-1e9,frameDt=1e9,curDefer=false,curShaders:any[]=[];
 const deferred=new Map<any,any[]>();// gl program -> its shaders, compile + link not issued yet (issued a few per frame at the frame start)
 let glc:any=null,compile0:any=null,link0:any=null;
 const mode=()=>soft?'soft':!active?'out':prime?'prime':'frame';
 /** behind the loading card: a draw the picture is not whole without */
 const needed=(o:any,cam:any,scene:unknown,geo:any,mat:any):boolean=>ess2&&scene!==null&&PRIME_HARD.test(o?.name||'')||essentialDraw(o,cam,scene,geo,mat)&&!(ess2&&primeSoft(o));
 const noteBlock=(S:PState,why:string)=>{stats.blocks++;if(log&&log.length<600)log.push([Math.round(now()),'BLOCK',S.p.name||'',why,Math.round(now()-S.born),cObj&&cObj.name||'']);if(why==='timeout')stats.timeouts++;if(blockBeacons<BLOCK_BEACONS){blockBeacons++;/* round 2 (1a): the drawn object's name too (the phone's '? essential' was unnamed: most materials have no name) */const ol=cObj?nbObjLabel(cObj,cMat):'';const pn=S.p.name||cMat&&cMat.name||'?';beacon(`nb:block ${pn} ${why}${ol&&ol!==pn?' '+ol:''}`);}};
 const finish=(S:PState,t:number)=>{
  if(S.done)return;if(S.p&&deferred.has((S.p as any).program))issue((S.p as any).program);S.done=true;waiting.delete(S);stats.pending=Math.max(0,stats.pending-1);if(cObj)S.kind=kindOf(cObj,cGeo,renderer.getRenderTarget());
  if(S.firstSkip>=0){const w=(t-S.lastSkip<=EPISODE_GAP_MS?t:S.lastSkip)-S.firstSkip;if(w>stats.maxWaitMs)stats.maxWaitMs=w;finishes++;
   if(log&&log.length<900&&S.maxFrac!==undefined)log.push([Math.round(t),'LATE',S.p.name||'',Math.round(w),+(100*S.maxFrac).toFixed(2),Math.round(S.minDist??-1),S.obj||'',S.inv?'inv':'stand']);
   if(finishes<=3||t-skipBeaconAt>=SKIP_BEACON_GAP_MS){skipBeaconAt=t;beacon(`nb:skip ${stats.waited} ${Math.round(stats.maxWaitMs)}`);beacon(`nb:wait poll ${Math.round(stats.pollMaxMs)}/${Math.round(stats.pollMs)}/${stats.polls} first ${Math.round(stats.firstUseMaxMs)}/${Math.round(stats.firstUseMs)}`);}}
 };
 /** A ready program of the same material for the same kind of object (the most recent one), or null. */
 const standIn=(pending:PState):PState|null=>{
  if(!cMat)return null;let mp:any;try{mp=renderer.properties.get(cMat);}catch{return null;}
  const map:Map<string,Prog>|undefined=mp&&mp.programs;if(!map||map.size<2)return null;
  const k=kindOf(cObj,cGeo,renderer.getRenderTarget());let best:PState|null=null;
  map.forEach(p=>{const S=states.get(p);if(S&&S!==pending&&S.done&&!S.dead&&S.kind===k&&(!best||(!paced||!S.drawn===!best.drawn?(S.p.id??0)>(best.p.id??0):!!S.drawn)))best=S;});
  return best;
 };
 /** COMPLETION_STATUS_KHR through three's cached isReady (the one poller), timed: on WebKit a status read can wait behind the GPU process' queue. */
 const poll=(S:PState,t:number):boolean=>{S.lastPoll=t;if(S.p&&deferred.has((S.p as any).program))return false;const t0=now();let ready=true;try{ready=!S.p.isReady||!!S.p.isReady();}catch{ready=true;}const dt=now()-t0;stats.polls++;stats.pollMs+=dt;if(dt>stats.pollMaxMs)stats.pollMaxMs=dt;pwN++;if(dt>pwMax)pwMax=dt;if(dt>SLOW_POLL_MS){lastSlowPollAt=now();pollBackoffUntil=lastSlowPollAt+SLOW_POLL_BACKOFF_MS;stats.slowPolls++;}if(ready)S.ready=true;return ready;};
 /** noblock3: may a status read run now? Not within ISSUE_QUIET_MS of issuing links, not during the back-off after a slow read. */
 const pollOk=(t:number)=>t-lastIssueAt>=ISSUE_QUIET_MS&&t>=pollBackoffUntil;
 /** noblock3: issue one deferred program's compiles + link now. */
 const issue=(glp:any)=>{const sh=deferred.get(glp);if(!sh)return;deferred.delete(glp);try{for(const x of sh)compile0.call(glc,x);link0.call(glc,glp);}catch{}lastIssueAt=now();stats.issued++;};
 /** Once per island frame, before it draws: poll the waiting programs fairly (oldest poll first), a few per frame, a frame after their links
  *  were issued (never in the task that issued a burst), within POLL_BUDGET_MS. The draws then only read the cached flag. */
 const pollRound=()=>{
  const tf=now();frameDt=tf-lastFrameAt;lastFrameAt=tf;issuedThisFrame=0;
  if(pwN&&tf-pwAt>=POLL_BEACON_MS){pwAt=tf;beacon(`nb:poll max ${Math.round(pwMax)} n ${pwN} slow ${stats.slowPolls} defer ${stats.deferred} qmax ${stats.queueMax}`);pwMax=0;pwN=0;}
  if(deferred.size){const ic=frameDt<FAST_FRAME_MS?ISSUE_PER_FAST_FRAME:ISSUE_PER_FRAME;let k=0;for(const glp of Array.from(deferred.keys())){if(k++>=ic)break;issue(glp);issuedThisFrame++;}}// oldest first (Map order)
  if(!parallel||!waiting.size)return;const t=now(),slow=t-lastSlowPollAt<SLOW_POLL_WINDOW_MS;
  // coldfreeze lag_essready: the load warm links tier B every frame after the hold, so the quiet window never ended and noblock never polled
  // (XS / headless: programs born 7-9 s earlier still 'pending' -> nb:block timeout): starved longer than ESS_STARVE_MS = one read per frame
  const cap=!pollOk(t)?(essOn&&t>=pollBackoffUntil&&t-lastPollAt>=ESS_STARVE_MS?1:0):slow?1:prime?PRIME_POLLS:POLLS_PER_RENDER;const due:PState[]=[],ready:PState[]=[];
  waiting.forEach(S=>{if(S.dead||S.done)return;if(essOn&&!S.ready&&knownReady.has(S.p))S.ready=true;if(S.ready)ready.push(S);else if(t-S.lastPoll>=POLL_GAP_MS&&t-S.born>=FRESH_MS)due.push(S);});
  const hot=(S:PState)=>S.hitRender>=renderNo-3?0:1;// programs an object is waiting for right now come first
  if(due.length){due.sort((a,b)=>hot(a)-hot(b)||a.lastPoll-b.lastPoll||a.born-b.born);
   const t0=now();if(cap>0)lastPollAt=t;for(let i=0;i<due.length&&i<cap;i++){if(poll(due[i],t))ready.push(due[i]);if(now()<pollBackoffUntil)break;if(now()-t0>=(prime?3*POLL_BUDGET_MS:POLL_BUDGET_MS))break;}}
  // the first use of a COMPLETED program (three's uniform + attribute queries) still waits for the GPU process to drain whatever this
  // frame queued before it (20-270 ms on Mac WebKit mid-frame): it runs HERE, before the frame queues any draw, a few per frame
  if(ready.length){ready.sort((a,b)=>hot(a)-hot(b)||a.born-b.born);const t1=now(),tc=prime?PRIME_TOUCH:TOUCH_PER_FRAME;
   for(let i=0;i<ready.length&&i<tc;i++){touch(ready[i]);if(now()-t1>=(prime?3*TOUCH_BUDGET_MS:TOUCH_BUDGET_MS))break;}}
 };
 const touch=(S:PState)=>{const t0=now();try{S.gu?.call(S.p);S.ga?.call(S.p);}catch{}const dt=now()-t0;stats.touches++;stats.touchMs+=dt;if(dt>stats.touchMaxMs)stats.touchMaxMs=dt;finish(S,now());};
 const remember=(S:PState,t:number)=>{if(!waiting.has(S)){waiting.add(S);}S.hitRender=renderNo;void t;};
 /** The gate in front of a pending program's first use. Returns normally = go ahead (first use runs); throws PENDING = skip. */
 const gate=(S:PState)=>{
  const t=now(),m=mode();
  if(essOn&&!S.ready&&knownReady.has(S.p))S.ready=true;// coldfreeze: the load warm saw it complete
  // load2 c (lib/graphics/load2.ts): Town's frame-0 prime behind the card: a COMPLETE program (one status read) is first-used now (its
  // driver first-use cost paid here, not in frame 0); one still compiling is skipped, never waited for
  if(l2p&&soft){if(S.ready||parallel&&poll(S,t)){finish(S,t);return;}remember(S,t);pendingHit=S;throw PENDING;}
  if(S.ready){
   // a completed program's first use still costs its uniform / attribute queries (20-120 ms on Mac WebKit behind a busy GPU process):
   // at most FIRST_PER_FRAME per island frame; the rest wait a frame (stand-in or skip), essentials never wait
   if(m==='frame'&&parallel&&(firstLeft<=0||waiting.has(S))&&!essentialDraw(cObj,cCam,cScene,cGeo,cMat)){remember(S,t);pendingHit=S;throw PENDING;}// touched at the next frame's start (pollRound)
   finish(S,t);return;}
  if(m==='out'){// a one-shot draw outside any frame (bake, preview, room frame): one status read; ready = a cheap first use, else today's wait
   if(parallel&&t-S.lastPoll>=1&&pollOk(t)&&poll(S,t)){finish(S,t);return;}finish(S,t);return;}
  if(!parallel){
   if(m==='prime'){finish(S,t);return;}// behind the loading card: link now
   const f=renderNo;if(f!==spreadRender&&t-spreadAt>=SPREAD_MS){spreadAt=t;spreadRender=f;finish(S,t);return;}// no KHR: one per render and per SPREAD_MS
   if(m==='soft'){remember(S,t);pendingHit=S;throw PENDING;}
   if(standIn(S)){remember(S,t);pendingHit=S;throw PENDING;}
   if(essentialDraw(cObj,cCam,cScene,cGeo,cMat)){spreadAt=t;spreadRender=f;finish(S,t);noteBlock(S,'spread');return;}
   remember(S,t);pendingHit=S;throw PENDING;
  }
  remember(S,t);
  if(m==='soft'&&t-S.lastPoll>=POLL_GAP_MS&&t-S.born>=FRESH_MS&&pollOk(t)&&poll(S,t)){finish(S,t);return;}// rooms prepare with the island loop paused: their own gap-limited read
  if(m==='prime'&&needed(cObj,cCam,cScene,cGeo,cMat)){finish(S,t);return;}// noblock3: behind the card an ESSENTIAL draw links now (hidden, as OFF does), so frame 0 is whole and the card drops at once
  if(m==='soft'||m==='prime'){pendingHit=S;throw PENDING;}// warm draws, feeds, the frames behind the loading card: never wait, never block
  if(standIn(S)){pendingHit=S;throw PENDING;}// drawn with the stand-in meanwhile: no timeout needed (it is on screen)
  if(S.firstSkip>=0&&t-S.lastSkip<=EPISODE_GAP_MS&&t-S.firstSkip>=(ess2&&m==='frame'&&(!essentialDraw(cObj,cCam,cScene,cGeo,cMat)||lastBySize||softEssential(cObj))?SOFT_WAIT_MS:MAX_WAIT_MS)){finish(S,t);noteBlock(S,'timeout');return;}
  // essready=2 (1d): decor / gear / instanced props skip until complete (polled meanwhile; the 2 s timeout above still bounds them), and a
  // draw essential only by its size on screen keeps skipping (no SIZE_WAIT_MS block: the stadium flags / sponsor ring on the phone)
  if(ess2&&m==='frame'&&essentialDraw(cObj,cCam,cScene,cGeo,cMat)&&(lastBySize||softEssential(cObj))){pendingHit=S;throw PENDING;}
  if(fv2Soft&&m==='frame'&&essentialDraw(cObj,cCam,cScene,cGeo,cMat)&&fv2SoftEssential(cObj)){pendingHit=S;throw PENDING;}/* lag_fv2 pre: the same skip for decor / gear + the shore sheet (off: never) */
  if(essentialDraw(cObj,cCam,cScene,cGeo,cMat)||(near&&nearEssential(cObj,cCam,cScene,cGeo,cMat))){if(S.lastPoll<t&&t-S.born>=1&&(pollOk(t)||essOn)&&poll(S,t)){finish(S,t);return;}// essential: one status read before blocking (coldfreeze: even in the quiet window: a read is never worse than the block)
   if(lastBySize&&(S.firstSkip<0||t-S.firstSkip<SIZE_WAIT_MS)){pendingHit=S;throw PENDING;}// big on screen only (a stand, a wall): up to SIZE_WAIT_MS late, then it blocks
   finish(S,t);noteBlock(S,'essential');return;}
  pendingHit=S;throw PENDING;
 };
 /** calm-start (Dec 26 2026; `&lag_calm=0` = as before): true = this finished program's first DRAW waits for a later picture. The first draw with a program is when the graphics process makes its
  *  pipeline (20 to 90 ms on a slow phone, not to be split): four things coming into view together stood the picture still for 100 to 266 ms. One such thing a picture, FIRST_DRAW_GAP pictures apart
  *  while few wait. Drawn at once all the same: whatever `essentialDraw` says, a wall close by, the water and beach sheets, shadows, everything outside the island's own picture. */
 const say=(what:string,S:PState,n:number)=>{if(log&&log.length<900)log.push([Math.round(now()),what,S.p.name||'',nbObjLabel(cObj,cMat),n,...(screenShare(cObj,cCam,cGeo)??[]).map(v=>+v.toFixed(3))]);};/* &nb_log=1: how much of the view it covers (0..1), how far off (m) */
 const linking=()=>{let n=0;waiting.forEach(S=>{if(!S.ready&&!S.done&&!S.dead&&!knownReady.has(S.p)&&!deferred.has((S.p as any).program))n++;});return n;};
 const hold=(S:PState):boolean=>{const m=mode();
  if(!S.done)return false;/* the gate decides */
  if(!paced||m!=='frame'||cScene===null||cScene===undefined){S.drawn=true;return false;}
  let n=-1;/* (it does not wait) */
  if(!(SHEETS.test(cObj&&cObj.name||'')||essentialDraw(cObj,cCam,cScene,cGeo,cMat)||nearEssential(cObj,cCam,cScene,cGeo,cMat))){
   n=0;held.forEach(x=>{if(x.dead||x.drawn||renderNo-(x.heldAt??0)>30)held.delete(x);else if(renderNo-(x.heldAt??0)<2)n++;});
   const t=now();S.wantAt??=t;
   if((n>=FIRST_DRAW_CROWD?renderNo===firstDrawAt&&firstDraws>1:renderNo-firstDrawAt<=(n>=FIRST_DRAW_MANY?0:FIRST_DRAW_GAP))||t-S.wantAt<DRAW_LINK_MS&&linking()>0){if(S.heldAt===undefined)say('HOLD1',S,n);S.heldAt=renderNo;held.add(S);stats.paced++;return true;}}
  took();S.drawn=true;held.delete(S);say('DRAW1',S,n);return false;};
 const wrap=(p:Prog)=>{
  if(!p||states.has(p))return;const S:PState={born:now(),done:false,ready:false,dead:false,lastPoll:-1e9,firstSkip:-1,lastSkip:-1e9,hitRender:-1,kind:-1,p};states.set(p,S);stats.pending++;
  const gu=p.getUniforms,ga=p.getAttributes,de=p.destroy,ir=p.isReady;S.gu=gu;S.ga=ga;
  /* Dec 26 2026: a program whose links still wait in `deferred` answered "complete" to every other poller (the load warm, the warm queue, compileAsync): COMPLETION_STATUS of a program that was never linked is TRUE, in Chrome
     and in WebKit, and three keeps the answer. The next frame then took it for ready, linked it and waited for the whole compile behind everything in the queue: 0.4 to 2.5 s in the cold model. Not ready until it is issued, whoever asks. */
  if(typeof ir==='function')p.isReady=function(this:Prog){return deferred.has((S.p as any).program)?false:ir.call(this);};
  waiting.add(S);/* every new program is polled in the background from birth (issue now, use when complete) */
  p.getUniforms=function(this:Prog){if(!S.drawn&&inDraw&&hold(S)){pendingHit=S;throw PENDING;}if(!S.done){gate(S);if(inDraw){S.drawn=true;if(mode()==='frame')took();}const m=mode();if(m==='frame')firstLeft--;const t0=now(),u=gu.call(this),dt=now()-t0;stats.firstUseMs+=dt;if(dt>stats.firstUseMaxMs)stats.firstUseMaxMs=dt;
    if(dt>=SLOW_FIRST_MS){stats.slowFirst++;if(log&&log.length<600){let st='';try{st=String(new Error().stack||'').split('\n').slice(2,20).map(x=>x.trim().slice(-70)).join(' < ');}catch{}log.push([Math.round(t0),'FIRST',S.p.name||'',Math.round(dt),m,cObj&&cObj.name||'',st]);}
     if(firstBeacons<FIRST_BEACONS){firstBeacons++;beacon(`nb:first ${S.p.name||'?'} ${Math.round(dt)} ${m}`);}}
    if(S.kind<0&&cObj)S.kind=kindOf(cObj,cGeo,renderer.getRenderTarget());return u;}
   if(S.kind<0&&cObj)S.kind=kindOf(cObj,cGeo,renderer.getRenderTarget());return gu.call(this);};
  p.getAttributes=function(this:Prog){if(!S.done)gate(S);return ga.call(this);};
  if(typeof de==='function')p.destroy=function(this:Prog){S.dead=true;deferred.delete((S.p as any).program);if(!S.done){S.done=true;stats.pending=Math.max(0,stats.pending-1);}waiting.delete(S);return de.call(this);};// released by three: never polled again
 };
 const push0=programs.push;
 for(const p of programs)wrap(p);// created before install (normally none): gate them too
 (programs as any).push=function(this:Prog[],...ps:Prog[]){for(const p of ps)wrap(p);return push0.apply(this,ps);};
 const rbd0=renderer.renderBufferDirect;
 /** The same thing with a ready program of its material (standIn). false = there is none. */
 const instead=(S:PState,self:unknown,camera:any,scene:any,geometry:any,material:any,object:any,group:any):boolean=>{
  const alt=standIn(S);if(!alt)return false;let mp:any=null;try{mp=renderer.properties.get(material);}catch{}
  if(mp&&mp.currentProgram===S.p){mp.currentProgram=alt.p;mp.uniformsList=null;stats.standIns++;
   try{rbd0.call(self,camera,scene,geometry,material,object,group);}catch(e2){if(e2!==PENDING)throw e2;pendingHit=null;}
   finally{if(mp.currentProgram===alt.p)mp.currentProgram=S.p;mp.uniformsList=null;}}
  return true;};
 const rbd=function(this:unknown,camera:any,scene:any,geometry:any,material:any,object:any,group:any){
  if(!active&&!soft)return rbd0.call(this,camera,scene,geometry,material,object,group);
  const pc=cCam,ps=cScene,po=cObj,pm=cMat,pg=cGeo,pi=inDraw;cCam=camera;cScene=scene;cObj=object;cMat=material;cGeo=geometry;inDraw=true;
  try{rbd0.call(this,camera,scene,geometry,material,object,group);}
  catch(e){
   if(e!==PENDING)throw e;
   const S=pendingHit;pendingHit=null;const t=now(),m=mode();
   if(S&&S.done){/* its first draw waits a picture or two: with the program it had until now where it has one */if(!instead(S,this,camera,scene,geometry,material,object,group)&&S.kind<0)S.kind=kindOf(object,geometry,renderer.getRenderTarget());return;}
   if(m==='soft'){stats.softSkips++;return;}// a warm / feed draw: nothing on screen depends on it
   if(m==='prime')stats.primeSkips++;else stats.skippedDraws++;
   frameMisses++;
   if(m==='prime'&&needed(object,camera,scene,geometry,material))frameEss++;
   if(S&&log&&scene!==null){const ss=screenShare(object,camera,geometry);if(ss&&(S.maxFrac===undefined||ss[0]>S.maxFrac)){S.maxFrac=ss[0];S.obj=object&&object.name||material&&material.name||'';}if(ss&&(S.minDist===undefined||ss[1]<S.minDist))S.minDist=ss[1];}
   if(S&&S.firstSkip>=0&&t-S.lastSkip>EPISODE_GAP_MS)S.firstSkip=t;// a new episode (the object was out of view meanwhile)
   if(S)S.lastSkip=t;
   if(S&&S.firstSkip<0){S.firstSkip=t;stats.waited++;if(log&&log.length<600)log.push([Math.round(t),object&&object.name||'',material&&material.name||'',S.p.name||'',scene===null?'shadow':'',m]);}
   if(S&&!instead(S,this,camera,scene,geometry,material,object,group)&&scene!==null)S.inv=true;
  }
  finally{cCam=pc;cScene=ps;cObj=po;cMat=pm;cGeo=pg;inDraw=pi;}
 };
 renderer.renderBufferDirect=rbd;
 // noblock3: never issue a big batch of compiles + links in one island frame (night fall, a room, a match make dozens at once): the first
 // ISSUE_PER_FRAME go now, the rest queue and go a few per frame at the frame start (pollRound); stand-ins draw meanwhile. Only in 'frame' mode
 // with KHR_parallel_shader_compile; behind the card, warm draws and one-shot renders issue at once as before.
 try{const gl=(renderer as any).getContext?.();if(parallel&&gl&&typeof gl.compileShader==='function'&&typeof gl.linkProgram==='function'){glc=gl;compile0=gl.compileShader;link0=gl.linkProgram;
  gl.compileShader=function(this:any,sh:any){if(!curShaders.length)curDefer=mode()==='frame'&&issuedThisFrame>=(frameDt<FAST_FRAME_MS?ISSUE_PER_FAST_FRAME:ISSUE_PER_FRAME);
   if(curDefer){curShaders.push(sh);return;}curShaders.push(null);return compile0.call(this,sh);};
  gl.linkProgram=function(this:any,glp:any){const sh=curShaders.filter(x=>x);const d=curDefer;curShaders=[];curDefer=false;
   if(d){deferred.set(glp,sh);stats.deferred++;if(deferred.size>stats.queueMax)stats.queueMax=deferred.size;return;}
   issuedThisFrame++;lastIssueAt=now();return link0.call(this,glp);};}}catch{}
 const h:NbHandle={
  begin(){if(active===0){renderNo++;frameMisses=0;frameEss=0;firstLeft=FIRST_PER_FRAME;pollRound();}active++;},
  end(){if(active>0){active--;if(active===0){lastMisses=frameMisses;lastEss=frameEss;}}},
  stats,
  isEssential:(o,cam,scene,geo)=>essentialDraw(o,cam,scene,geo),
  /** Behind the loading card: nothing blocks (essentials wait too), polls are generous. */
  prime(on:boolean){prime=on;},
  /** The last island frame drew every object with its own program (no skip, no stand-in). */
  clean(){return lastEss===0;},// noblock3: clean = no ESSENTIAL draw skipped (sky, sea, ground, player, ink); the rest appears as it completes
  /** Draws whose picture nobody sees this frame (warm prepare draws, a feed refreshed every frame): a pending program is skipped, never waited for. */
  soft<X>(fn:()=>X):X{soft++;try{return fn();}finally{soft--;}},
  primeSoft<X>(fn:()=>X):X{soft++;l2p++;try{return fn();}finally{soft--;l2p--;}},
  waiting:()=>waiting.size,linking,
  wanted(ready=false){let w=false;held.forEach(x=>{if(!x.dead&&!x.drawn&&renderNo-(x.heldAt??0)<3)w=true;});if(!ready)waiting.forEach(S=>{if(!S.done&&!S.dead&&S.hitRender>=renderNo-2)w=true;});return w;},
  pendingOf:(p:object)=>{const S=states.get(p as Prog);return !!S&&!S.done&&!S.dead;},
  drawn(p){const S=states.get(p as Prog);if(S){S.drawn=true;held.delete(S);}},behind:()=>prime,
  settle(list,maxPolls,maxTouch,budgetMs){const t0=now();let polls=0,touches=0,left=0;
   for(const p of list){const S=states.get(p as Prog);if(!S||S.done||S.dead)continue;
    const glp=(S.p as any).program;if(deferred.has(glp))issue(glp);
    if(!S.ready&&knownReady.has(S.p))S.ready=true;
    if(!S.ready&&parallel&&polls<maxPolls&&now()-t0<budgetMs&&now()-S.born>=FRESH_MS){polls++;poll(S,now());}
    if((S.ready||!parallel)&&touches<maxTouch&&now()-t0<budgetMs){touches++;touch(S);continue;}// behind the card: first use now (no KHR: the link wait too)
    S.hitRender=renderNo;left++;}
   return left;},
  dispose(){if(renderer.renderBufferDirect===rbd)renderer.renderBufferDirect=rbd0;try{delete (programs as any).push;}catch{}handles.delete(renderer);if(lastStats===stats)lastStats=null;},
 };
 handles.set(renderer,h);return h;
}
export function noBlockFor(renderer:object):NbHandle|null{return handles.get(renderer)??null;}
/** Town's island frame: `noBlockBegin(r); r.render(scene, camera); noBlockEnd(r)`. No-ops when not installed. */
export function noBlockBegin(renderer:object){handles.get(renderer)?.begin();}
export function noBlockEnd(renderer:object){handles.get(renderer)?.end();}
/** Frames behind the loading card (Town: frame 0 until the first clean frame): nothing blocks, the card hides the gaps. */
export function noBlockPrime(renderer:object,on:boolean){handles.get(renderer)?.prime(on);}
/** True when noblock is installed and the last island frame drew everything with its own program. */
export function noBlockClean(renderer:object):boolean{const h=handles.get(renderer);return !h||h.clean();}
/** A draw nobody looks at this frame (a room's warm prepare draw, the stadium feed): a pending program is skipped. Plain call when not installed. */
export function noBlockSoft<X>(renderer:object,fn:()=>X):X{const h=handles.get(renderer);return h?h.soft(fn):fn();}
/** load2 c: Town's frame-0 prime: like noBlockSoft, but a program that is complete (one status read) is first-used now. */
export function noBlockPrimeSoft<X>(renderer:object,fn:()=>X):X{const h=handles.get(renderer);return h?h.primeSoft(fn):fn();}
/**
 * Issue (compile + link, no first use) the programs of objects the first frames do not draw but play will need at once: every object under
 * `scene` with `userData.nbPreissue` (dive previews, the ocean's see-through hole). With KHR_parallel_shader_compile they link in the
 * background; the gate finds them complete by the time they show. Returns the number of objects issued. No-op when not installed.
 */
export function noBlockPreissue(rendererIn:object,scene:T.Object3D,camera:T.Camera,target:T.Object3D=scene,/** first-draw (Dec 27 2026): the conductor: what is marked `'late'` (the dive's own three programs) comes one a turn after the first seconds. Handed over just before the card went, they stood in Safari's one queue in
 *  front of the people of the street. The sea's hole is always issued immediately. With no conductor or lag_firstdraw=0, issue the dive programs immediately too. What shows before its turn asks for its program itself. */turns:{turn(name:string,o?:{rank?:number}):Promise<number>}|null=null):number{
 const renderer=rendererIn as unknown as R;if(!handles.get(renderer)||typeof renderer.compile!=='function')return 0;
 const objs:T.Object3D[]=[];scene.traverse(o=>{if(o.userData&&o.userData.nbPreissue)objs.push(o);});
 const late=turns&&lagOn('firstdraw')?objs.filter(o=>o.userData.nbPreissue==='late'):[],next=()=>{const o=late.shift();if(o)void turns!.turn('dive programs',{rank:4}).then(ms=>{if(ms<0)return;one(o);next();});},
  one=(o:T.Object3D)=>{try{renderer.compile!(o,camera,target);}catch{}};
 for(const o of objs)if(!late.includes(o))one(o);next();
 return objs.length;
}
