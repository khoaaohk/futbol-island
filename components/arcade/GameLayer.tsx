'use client';
import {useEffect,useLayoutEffect,useRef,useState,type ComponentType} from 'react';
import type {WebGLRenderer} from 'three';
import {createGameHost,gameFailForced,gameInpageOn,gameInpageOpenAllowed,GAME_INPAGE_ALLOW,GAME_RENDER,type GameHost,type InpageGame} from '@/lib/arcade/gameHost';
import {setGameRendererHost} from '@/lib/arcade/gameRendererHost';
import {openGameCanvasScope} from '@/lib/arcade/gameCanvas';
import {gameNeedsWarm,gameWarmReady,setGameWarmPaused,startGameWarm,waitGameWarm} from '@/lib/arcade/gameWarm';
import {beacon} from '@/lib/loadBeacon';
import {ARCADE_EXIT_EVENT} from '../RotateLock';
import styles from './GameLayer.module.css';
import {GamePowerOn} from './GameGlow';
/**
 * Arcade games in the island page (lib/arcade/gameHost.ts, switch `game_inpage`, DEFAULT OFF): the overlay a converted cabinet game
 * mounts in over the paused in-page Arcade room. ONE host per page (module singleton): the room's prefetch, the cabinet's approach and
 * the tap share its cached chunks. No full-screen loader anywhere: a game whose code is in opens at the tap behind a short cabinet
 * "power on" glow (<= 0.26 s, light, never dark); one that is not shows a small ring on the cabinet's Play prompt, after 2 s a compact
 * pill; a failed load navigates to `/arcade?game=<id>` exactly as today (the caller's fallback).
 * The game components are the SAME as on the /arcade page (components/games/*): their logic, saves (records, wallet, boards), analytics
 * counters and audio (each closes its own AudioContext on unmount) are untouched. 3D stage games draw with the island renderer through
 * lib/arcade/islandGameRenderer.ts (set as the stage's renderer factory only while the game mounts: lib/arcade/gameRendererHost.ts).
 */
type GameComponent=ComponentType<{onExit:()=>void;kind?:string}>;
const LOADERS:Record<InpageGame,()=>Promise<{default:GameComponent}>>={
 tennis:()=>import('../games/TennisGame3D') as Promise<{default:GameComponent}>,
 kitrush:()=>import('../games/KitRushGame') as Promise<{default:GameComponent}>,
 snake:()=>import('../games/SquadSnakeGame') as Promise<{default:GameComponent}>,
 airhockey:()=>import('../games/AirFutbolGame') as Promise<{default:GameComponent}>,
 // second batch (Dec 4 2026, DARK: gameHost GAME_INPAGE_DARK): 2D-canvas games, the same components as /arcade
 lineup:()=>import('../games/LineUpGame') as Promise<{default:GameComponent}>,
 trophydrop:()=>import('../games/TrophyDropGame') as Promise<{default:GameComponent}>,
 keepyuppy:()=>import('../games/KeepyUppyGame') as Promise<{default:GameComponent}>,
 pinball:()=>import('../games/PinballGame3D') as Promise<{default:GameComponent}>,// 3D shared stage: drawn by the island renderer (stand-in), programs warmed (gameWarm)
 runner:()=>import('../games/RunnerGame3D') as Promise<{default:GameComponent}>,// 3D shared stage, as pinball
 // Dec 4 PART 2 (DARK): the own-`view.ts` 3D games: their view asks gameRendererHost() for its renderer = the island stand-in while mounted
 rollball:()=>import('../games/RollBallGame') as Promise<{default:GameComponent}>,
 flickit:()=>import('../games/FlickItGame') as Promise<{default:GameComponent}>,
 popup:()=>import('../games/PopUpGame') as Promise<{default:GameComponent}>,
 footgolf:()=>import('../games/FootGolfGame') as Promise<{default:GameComponent}>,
 ballblaster:()=>import('../games/BallBlasterGame') as Promise<{default:GameComponent}>,
 puzzle:()=>import('../games/PassPuzzleGame') as Promise<{default:GameComponent}>,// shared stage (createArcadeStage), its own fit / setViewOffset inside the canvas rect
};
/** Each 3D game also needs the stand-in renderer module (three is already the island's). */
const islandRendererModule=()=>import('@/lib/arcade/islandGameRenderer');
let host:GameHost|null=null;
let gameHistPop:number|null=null;// the game's history entry, consumed just after the layer unmounts (see GameLayer)
export function arcadeGameHost():GameHost{
 if(host)return host;
 const fail=gameFailForced(),defs:Partial<Record<InpageGame,()=>Promise<unknown>>>={};
 for(const id of GAME_INPAGE_ALLOW)defs[id]=fail?()=>Promise.reject(new Error('game_fail')):GAME_RENDER[id]==='island3d'?()=>Promise.all([LOADERS[id](),islandRendererModule()]).then(([m])=>m):LOADERS[id];
 host=createGameHost(defs,{now:()=>performance.now(),onPhase:(p,id)=>{if(p==='playing')beacon(`game:enter ${id} ${Math.round(host?.stats.lastEnterMs??-1)}`);}});
 if(typeof window!=='undefined')(window as unknown as {__arcadeGames?:unknown}).__arcadeGames=host;// probe hook (phase, stats)
 return host;
}
/** True when the cabinet opens in-page (switch on + converted). */
export const gameOpensInpage=(id:string):id is InpageGame=>gameInpageOn(id);
/** The tap's decision: in-page unless the switch is off or the session cap (gameHost GAME_INPAGE_SESSION_CAP) is used up (then today's navigation). */
export const gameOpensInpageNow=(id:string):id is InpageGame=>gameInpageOpenAllowed(id,undefined,n=>beacon(`game:cap ${n}`));
/** Room entry: warm the enabled games' code on idle (small chunks: 45-190 KB gzip each; nothing is built). */
export function prefetchInpageGames(renderer?:WebGLRenderer|null){/* `&game_prep=0`: no warm-up (probe: cold taps) */try{if(new URLSearchParams(location.search).get('game_prep')==='0')return;}catch{}const h=arcadeGameHost();for(const id of GAME_INPAGE_ALLOW)if(gameInpageOn(id)){h.prefetch(id);
 /* Dec 2 (on for everyone): a 3D game's shader programs compiled ahead on idle frames once its code is in (lib/arcade/gameWarm.ts) */
 if(renderer&&gameNeedsWarm(id)&&!gameFailForced())h.load(id).then(()=>startGameWarm(id,renderer)).catch(()=>{});}}

/** The tap. Resolves the start: the caller mounts <GameLayer> on 'playing'; `onCue` drives the small cabinet cue while loading. */
export function useInpageGameStart(onPlaying:(id:InpageGame)=>void,onFallback:(id:InpageGame)=>void,renderer?:()=>WebGLRenderer|null|undefined){
 const [pending,setPending]=useState<{id:InpageGame;pill:boolean}|null>(null),live=useRef(true),waiting=useRef(0);
 useEffect(()=>()=>{live.current=false;arcadeGameHost().cancel();},[]);
 useEffect(()=>{if(!pending||pending.pill)return;const t=setTimeout(()=>setPending(p=>p&&{...p,pill:true}),2000);return()=>clearTimeout(t);},[pending]);
 const start=(id:InpageGame)=>{const h=arcadeGameHost(),fb0=h.stats.fallbacks;
  /* a 3D game whose programs are not compiled yet (lib/arcade/gameWarm.ts): the cabinet ring until they are (never a frozen frame) */
  if(!gameFailForced()&&!gameWarmReady(id)){if(waiting.current)return;const r=renderer?.();if(r){const tok=++waiting.current;setPending({id,pill:false});beacon(`game:warmwait ${id}`);
   h.prefetch(id);startGameWarm(id,r,{hurry:true});waitGameWarm(id).then(()=>{if(waiting.current!==tok)return;waiting.current=0;if(live.current)go();});return;}}
  go();
  function go(){if(!h.isLoaded(id))setPending({id,pill:false});
  h.enter(id).then(r=>{if(!live.current)return;setPending(null);if(r==='playing')onPlaying(id);
   else if(h.stats.fallbacks>fb0){beacon(`game:fallback ${id}`);onFallback(id);}/* a failed load: today's navigation; an ignored double tap / a cancel: nothing */});}};
 const cancel=()=>{if(waiting.current){waiting.current=0;setPending(null);}if(arcadeGameHost().cancel())setPending(null);};
 return {start,cancel,pending};
}
/** The small cue at the cabinet (a ring on the Play prompt; after 2 s a compact pill). Never full-screen. */
export function GameStartCue({pending,name}:{pending:{id:InpageGame;pill:boolean}|null;name:string}){
 if(!pending)return null;
 return pending.pill?<div className={styles.pill} role="status" data-game-cue="pill"><span className={styles.ring}/>Starting {name}…</div>:<div className={styles.cue} role="status" aria-label={`Starting ${name}`} data-game-cue="ring"><span className={styles.ring}/></div>;
}
type RoomScene={deactivate():void;resume():void};
/** Free the pixel buffers of a closed game's canvases (detached ones only; a 3D game's canvas never had a context: no-op). Exported for tests. */
export function releaseGameCanvases(root:ParentNode):number{let n=0;
 try{root.querySelectorAll('canvas').forEach(c=>{if(c.isConnected||(c.width<=1&&c.height<=1))return;c.width=1;c.height=1;n++;});}catch{/* nothing to free */}
 try{const w=window as unknown as {__gameCanvasFreed?:number};w.__gameCanvasFreed=(w.__gameCanvasFreed??0)+n;/* probe hook */}catch{}return n;}
/** The mounted game over the paused room. `scene` = the in-page Arcade room scene (paused while the game is up, resumed on Back). */
export default function GameLayer({id,renderer,scene,color,onExit}:{id:InpageGame;renderer:WebGLRenderer;scene:RoomScene|null;color?:string;onExit:()=>void}){
 const h=arcadeGameHost(),mod=h.module(id) as {default:GameComponent}|undefined,island3d=GAME_RENDER[id]==='island3d';
 const backed=useRef(false),[ready,setReady]=useState(!island3d),layerEl=useRef<HTMLDivElement>(null);
 // the game's offscreen canvases (lib/arcade/gameCanvas.ts): recorded from its first render (child effects run before this layer's)
 const canvasScope=useRef<(()=>number)|null>(null);if(!canvasScope.current)canvasScope.current=openGameCanvasScope();
 // 3D: the stage's renderer factory points at the island renderer only for this mount (set before the child's effect creates the stage).
 useLayoutEffect(()=>{if(!island3d)return;let dead=false;islandRendererModule().then(({islandGameRenderer})=>{if(dead)return;setGameRendererHost(p=>{const r=islandGameRenderer(renderer,p);(window as unknown as {__islandGame?:unknown}).__islandGame=r;/* probe: islandFrames */return r;});setReady(true);});
  return()=>{dead=true;setGameRendererHost(null);};},[island3d,renderer]);
 useEffect(()=>{const t0=performance.now(),el=layerEl.current;scene?.deactivate();setGameWarmPaused(true);/* the room sleeps (no loop, no listeners); its scene stays built */
  return()=>{setGameWarmPaused(false);const back=backed.current;h.leave();beacon(`game:leave ${id} ${Math.round(performance.now()-t0)}`);
   /* Dec 4 2026 (ARCADE-INPAGE2-DEC4.md, the per-visit memory): the game's canvases are detached now; their pixel buffers (a 2D game:
    * two full-screen canvases, ~10 MB at dpr 2) were only freed when WebKit's lazy GC got round to the dead game tree (measured: 1-2 dead
    * trees held, freed at random later visits). Shrinking them frees the buffers NOW, whatever the GC does. After the game's own cleanup. */
   const closeScope=canvasScope.current;setTimeout(()=>{if(el)releaseGameCanvases(el);closeScope?.();},0);
   if(back)setTimeout(()=>scene?.resume(),0);/* after the game's own cleanup (its stage disposed): the room wakes where the player stood */};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 // Swipe-back / browser Back during a game closes the GAME only (verify Dec 2): the game pushes one same-URL entry on top of the room's
 // ({...room state, fiGame:1}); popping it = the game's own Back (the room wakes where the player stood). RoomLayer's popstate handler
 // ignores it (the state under it still carries fiRoom:1). Any other close consumes the entry with history.back() (RoomLayer again sees
 // fiRoom:1 and stays).
 const exitRef=useRef(onExit);exitRef.current=onExit;
 useEffect(()=>{let pushed=false;const st=()=>window.history.state as {fiGame?:number}|null;
  // a remount right after an unmount (React strict mode in dev) keeps the entry instead of popping and pushing it again
  if(gameHistPop!==null&&st()?.fiGame===1){clearTimeout(gameHistPop);gameHistPop=null;pushed=true;}
  else try{window.history.pushState({...(window.history.state??{}),fiGame:1},'');pushed=true;}catch{/* no history: Back closes the room as before */}
  const on=()=>{if(!pushed||st()?.fiGame===1)return;pushed=false;beacon(`game:hist back ${id}`);backed.current=true;exitRef.current();};
  window.addEventListener('popstate',on);
  // the shared exit event (RotateLock's Back, ArcadeRoom's listener calls `back` directly) is the game's Back too: the room must wake
  const exitEv=()=>{backed.current=true;};window.addEventListener(ARCADE_EXIT_EVENT,exitEv);
  return()=>{window.removeEventListener('popstate',on);window.removeEventListener(ARCADE_EXIT_EVENT,exitEv);if(pushed&&st()?.fiGame===1)gameHistPop=window.setTimeout(()=>{gameHistPop=null;try{if(st()?.fiGame===1)window.history.back();}catch{}},0);};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 if(!mod){/* never mounted without its code (the start resolves first); defensive */return null;}
 const Game=mod.default;
 // DOOR-TRANSITION: the cabinet "power on" glow below (components/arcade/GameGlow.tsx, <= 0.26 s, light) is shared with the /arcade page's
 // games; leaving plays its mirror (ArcadeRoom exitGame, lib/arcade/gameExit.ts). Swap a door transition in there (one module).
 return <div ref={layerEl} className={styles.layer} data-game-layer={id} data-render={GAME_RENDER[id]} style={color?{['--cab' as string]:color}:undefined}>
  {ready&&<Game kind={id} onExit={()=>{backed.current=true;onExit();}}/>}
  <GamePowerOn color={color}/>
 </div>;
}
