import type * as T from 'three';
import {beacon} from '@/lib/loadBeacon';
import type {InpageGame} from './gameHost';
/**
 * Arcade games in-page, the first-start freeze (Dec 2 2026, "on for everyone"): Futbol Tennis' first start per browser froze 3.4-3.6 s
 * (WebKit iPhone) / 3.35 s (Chrome 4x): 1.92 of 1.98 s was the court's shader programs linking synchronously on the island renderer
 * (getProgramInfoLog in its first frame). This compiles those programs AHEAD, while the player stands in the Arcade room:
 *  - the REAL game scene is built once off-screen (the game's own factory, so materials / object kinds / lights / fog are the ones its
 *    first frame draws: the program cache keys match) through the island stand-in renderer (lib/arcade/islandGameRenderer.ts: the game's
 *    tone mapping / colour space / shadow switch, the plain (non-comic) chunks) whose draw is switched off; nothing is drawn or uploaded;
 *  - its objects go through lib/graphics/progWarm.ts (the island's own background compiler): one object at a time in <= 8 ms slices
 *    with KHR_parallel_shader_compile (completion polled with COMPLETION_STATUS_KHR only, never a synchronous link), without it at most
 *    one new program per slice and >= 60 ms apart; + the shadow-depth twins of every caster;
 *  - slices run on idle callbacks (rAF when the player is waiting), never while a game layer is up; cancelled when the room leaves;
 *  - after it the throwaway scene is dropped WITHOUT disposing its materials (a dispose would release the programs the game is about to
 *    share); the game's own materials then find the programs cached (and keep them through its own dispose on Back).
 * Play before it is done: the cabinet's small ring shows (lib/../components/arcade/GameLayer.tsx) until it is (cap WAIT_CAP_MS).
 * `&game_warm=0` = no warm (today's in-page behaviour: the first start links in its first frame).
 */
export const WAIT_CAP_MS=4000;
type Factory=(canvas:HTMLCanvasElement,onSound:(goal:boolean,cue?:string)=>void,audio?:()=>AudioContext|null)=>{stage:{scene:T.Scene}};
/** Builds the game's REAL scene once (through the draw-less stand-in) in the state its first frame draws, and returns it. */
type Build=(canvas:HTMLCanvasElement)=>T.Scene;
const stageGame=(f:Factory):Build=>c=>f(c,()=>{},()=>null).stage.scene;
/** The `view.ts` games make their canvas inside a host element: a detached one here (nothing is laid out or drawn). */
const viewHost=()=>document.createElement('div');
const viewOpts=()=>({reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,mobile:matchMedia('(pointer: coarse)').matches});
/** 3D games drawn on the island renderer whose first start compiles more than ~150 ms of programs. */
const FACTORIES:Partial<Record<InpageGame,()=>Promise<Build>>>={
 tennis:()=>import('./games/tennisGame').then(m=>stageGame(m.createTennisGame as unknown as Factory)),
 // second batch (Dec 4 2026, dark): the other two shared-stage games, same factory signature
 pinball:()=>import('./games/pinballGame').then(m=>stageGame(m.createPinballGame as unknown as Factory)),
 runner:()=>import('./games/runnerGame3d').then(m=>stageGame(m.createRunnerGame3d as unknown as Factory)),
 // PART 2 (Dec 4, dark): the own-view games: the view, then the component's first-frame setup (maps / instances as its first draw has them)
 rollball:()=>Promise.all([import('./rollball/view'),import('./rollball/core')]).then(([v,c])=>(canvas:HTMLCanvasElement)=>{const w=v.createRollballView(canvas,viewOpts());w.render(c.createRollBall({seed:1}).state,0);return w.scene;}),
 flickit:()=>Promise.all([import('./flickit/view'),import('./flickit/core')]).then(([v,c])=>(canvas:HTMLCanvasElement)=>{void canvas;const w=v.createFlickitView(viewHost(),viewOpts());const idle=c.createFlickIt({mode:'stage',seed:1,stage:0});w.setStage(idle,false);w.render(idle,0);return w.scene;}),
 popup:()=>import('./popup/view').then(v=>(canvas:HTMLCanvasElement)=>{void canvas;const w=v.createPopupView(viewHost(),viewOpts());w.setArena(0,false);w.render(null,0);return w.scene;}),
 footgolf:()=>Promise.all([import('./footgolf/view'),import('./footgolf/core')]).then(([v,c])=>(canvas:HTMLCanvasElement)=>{void canvas;const w=v.createFootgolfView(viewHost(),viewOpts());const idle=c.createFootGolf({mode:'hole',seed:3,hole:0});w.setHole(idle);w.render(idle,0);return w.scene;}),
 ballblaster:()=>Promise.all([import('./ballblaster/view'),import('./ballblaster/core')]).then(([v,c])=>(canvas:HTMLCanvasElement)=>{void canvas;const w=v.createBallblasterView(viewHost(),viewOpts());w.render(c.createBallBlaster({seed:1}),0);return w.scene;}),
 // Pass Puzzles: shared stage made by its scene module; the level list's first puzzle is loaded (rigs, marks, pitch as its first frame)
 puzzle:()=>Promise.all([import('./passPuzzleScene'),import('../passPuzzle/catalog')]).then(([m,c])=>(canvas:HTMLCanvasElement)=>{const p=m.createPassPuzzleScene(canvas);try{if(c.ALL_SCENARIOS[0])p.load(c.ALL_SCENARIOS[0]);}catch{/* the bare stage is still worth warming */}return p.stage.scene;}),
};
export const gameNeedsWarm=(id:InpageGame)=>!!FACTORIES[id];
type Job={id:InpageGame;done:Promise<void>;resolve:()=>void;cancelled:boolean;hurry:boolean;stop:()=>void;t0:number};
const warmed=new Set<InpageGame>();let job:Job|null=null,paused=false;
/** Dec 4 2026: several 3D games can be on: ONE warm at a time, the others wait their turn here (a tap moves its game to the front). */
const queue:{id:InpageGame;real:T.WebGLRenderer;hurry:boolean}[]=[];
function next(){const n=queue.shift();if(n)startGameWarm(n.id,n.real,{hurry:n.hurry});}
const stats={id:'',state:'idle' as 'idle'|'build'|'compile'|'done'|'cancelled'|'failed',buildMs:0,ms:0,programs:0,items:0,parallel:false,waits:0};
if(typeof window!=='undefined')(window as unknown as {__gameWarm?:unknown}).__gameWarm={stats,warmed};// probe hook
const off=()=>{try{return new URLSearchParams(location.search).get('game_warm')==='0';}catch{return false;}};
/** True when this game's programs are ready (or it needs no warm / the warm is switched off). */
export const gameWarmReady=(id:InpageGame)=>!FACTORIES[id]||warmed.has(id)||off();
/* perf-dec23b: building one game's scene is a stop of 100-240 ms on a slow phone, and nine of them came while the player walked in. Now a scene is built
 * only while they stand still (or have tapped Play), the game they stand at first; the program slices (<= 8 ms) go on as before. */
let movedAt=-1e9;export const WARM_STILL_MS=600;
/** The room, every frame: is the player walking? */
export function gameWarmWalking(on:boolean,now=performance.now()){if(on)movedAt=now;}
export const gameWarmStill=(now=performance.now())=>now-movedAt>=WARM_STILL_MS;
/** The player stands at this game: it is next in line, also before one whose scene is not built yet. */
export function preferGameWarm(id:string){const k=queue.findIndex(q=>q.id===id);if(k<0)return;const [q]=queue.splice(k,1),j=job;queue.unshift(q);
 if(j&&!j.hurry&&stats.state==='build'){queue.push({id:j.id,real:q.real,hurry:false});j.cancelled=true;j.stop();job=null;j.resolve();next();}}
/** A game layer is up: no slices (its own frames come first). */
export function setGameWarmPaused(p:boolean){paused=p;}
/** Start (or hurry) the warm of `id` on the island renderer. Idempotent. */
export function startGameWarm(id:InpageGame,real:T.WebGLRenderer,opts:{hurry?:boolean}={}):void{
 if(gameWarmReady(id))return;
 if(job){if(job.id===id){if(opts.hurry)job.hurry=true;return;}
  const q=queue.find(x=>x.id===id);if(q){if(opts.hurry){q.hurry=true;queue.splice(queue.indexOf(q),1);queue.unshift(q);job.hurry=true;}}
  else if(opts.hurry){queue.unshift({id,real,hurry:true});job.hurry=true;}else queue.push({id,real,hurry:false});return;}
 let resolve!:()=>void;const done=new Promise<void>(r=>{resolve=r;});
 let timer:number|null=null,idle:number|null=null,raf:number|null=null,warm:{step():void;pending():boolean;dispose():void;stats:{programs:number;items:number;parallel:boolean}}|null=null,stand:T.WebGLRenderer|null=null;
 const w=window as Window&{requestIdleCallback?:(cb:()=>void,o?:{timeout:number})=>number;cancelIdleCallback?:(h:number)=>void};
 const stop=()=>{if(timer!==null)clearTimeout(timer);if(idle!==null)w.cancelIdleCallback?.(idle);if(raf!==null)cancelAnimationFrame(raf);timer=idle=raf=null;try{warm?.dispose();}catch{}try{stand?.dispose();}catch{}warm=null;stand=null;};
 const j:Job={id,done,resolve,cancelled:false,hurry:!!opts.hurry,stop,t0:performance.now()};job=j;
 Object.assign(stats,{id,state:'build',buildMs:0,ms:0,programs:0,items:0});beacon(`gw:start ${id}${j.hurry?' h':''}`);
 const schedule=(fn:()=>void)=>{if(j.cancelled)return;if(j.hurry){raf=requestAnimationFrame(()=>{raf=null;fn();});return;}
  if(w.requestIdleCallback)idle=w.requestIdleCallback(()=>{idle=null;fn();},{timeout:500});else timer=window.setTimeout(()=>{timer=null;fn();},40);};
 const end=(state:'done'|'failed')=>{if(job!==j)return;stats.state=state;stats.ms=Math.round(performance.now()-j.t0);if(warm){stats.programs=warm.stats.programs;stats.items=warm.stats.items;}
  if(state==='done')warmed.add(id);beacon(`gw:${state} ${id} ${stats.programs}p ${stats.ms}ms`);stop();job=null;resolve();next();};
 Promise.all([FACTORIES[id]!(),import('./islandGameRenderer'),import('../graphics/progWarm'),import('./gameRendererHost')]).then(([create,isl,pw,host])=>{
  const build=()=>{if(j.cancelled)return;if(paused&&!j.hurry){schedule(build);return;}
   if(!j.hurry&&!gameWarmStill()){/* a tap (hurry) goes on within one of these waits */timer=window.setTimeout(()=>{timer=null;build();},100);return;}
   const tb=performance.now(),prev=host.gameRendererHost();let scene:T.Scene;
   // the game's own factory, its stage made through a draw-less stand-in (synchronous: the factory point is restored before any other code runs)
   host.setGameRendererHost(p=>{const r=isl.islandGameRenderer(real,p);(r as unknown as {render:()=>void}).render=()=>{};stand=r;return r;});
   try{scene=create(document.createElement('canvas'));}catch{host.setGameRendererHost(prev);end('failed');return;}
   host.setGameRendererHost(prev);
   const lights:T.Light[]=[],objs:T.Object3D[]=[];for(const o of [...scene.children])((o as T.Light).isLight?lights:objs).push(o);
   warm=pw.createProgWarm(stand!,(scene.background as T.Color)??null,scene.fog,lights,{recipes:[{id:`game-${id}`,make:()=>objs}],beacon:s=>beacon(`gw:${s}`)});
   stats.buildMs=Math.round(performance.now()-tb);stats.parallel=warm.stats.parallel;stats.state='compile';
   const tick=()=>{if(j.cancelled||!warm)return;if(!paused||j.hurry){warm.step();stats.programs=warm.stats.programs;}if(!warm.pending()){end('done');return;}schedule(tick);};
   schedule(tick);};
  schedule(build);
 }).catch(()=>end('failed'));
}
/** The room left (or the page): stop; programs already made stay cached (harmless, reused next time). */
export function cancelGameWarm(){queue.length=0;const j=job;if(!j)return;j.cancelled=true;j.stop();job=null;stats.state='cancelled';beacon(`gw:cancel ${j.id}`);j.resolve();}
/** Play was tapped: hurry the warm and resolve when it is done (or after WAIT_CAP_MS: then the rest links in the first frame). */
export function waitGameWarm(id:InpageGame,cap=WAIT_CAP_MS):Promise<void>{
 if(gameWarmReady(id)||!job)return Promise.resolve();
 if(job.id!==id){/* queued behind another game's warm (Dec 4): hurry both, wait for this one (or the cap) */if(!queue.some(q=>q.id===id))return Promise.resolve();job.hurry=true;stats.waits++;
  return new Promise<void>(r=>{const t0=performance.now();const poll=()=>{if(gameWarmReady(id)||(!job&&!queue.some(q=>q.id===id))||performance.now()-t0>cap){if(!gameWarmReady(id))beacon(`gw:cap ${id}`);r();return;}setTimeout(poll,50);};poll();});}
 job.hurry=true;stats.waits++;const d=job.done;
 return new Promise<void>(r=>{const t=setTimeout(()=>{beacon(`gw:cap ${id}`);r();},cap);d.then(()=>{clearTimeout(t);r();});});
}
