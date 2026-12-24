'use client';
import {prebuiltWanted} from '@/lib/prebuiltPath';
import type {ComponentType} from 'react';
import {bootMark} from '@/lib/boot/perfMarks';
import {secondLoadGate} from '@/lib/memUnload';
import {logChunkWaves} from './chunkWave';
import {pinGameChunks} from '@/lib/gameDeployPin';
import {beacon} from '@/lib/loadBeacon';
import {lagOn} from '@/lib/lagSwitches';
import {surfEnter} from '@/lib/surf/islandSwitch';
import {seaSurfEnter,seaSurfWanted} from '@/lib/graphics/seaSurf';
import {reefEnter} from '@/lib/town/water/reefSwitch';

// Dec 5 2026: the game's lazy chunks stay on the deployment that served this page (Vercel Skew Protection, lib/gameDeployPin.ts).
pinGameChunks();

/**
 * The game's code (Game.tsx → Town and its whole module graph), loaded once per page and shared by:
 *  - the title screen's preload (islandPreload.ts): a clear intent to play (Start, Play) imports it and warms the island;
 *  - the title screen's water fill (components/landing/waterLaunch.ts): the water rises while this (and the warm-up) finishes;
 *  - RootSwitch, which renders it the moment `/` switches to the game (already loaded after a Play, so the swap is synchronous).
 * A failed download clears the promise so the next call retries.
 */
type Game=ComponentType;
export type GameModule=typeof import('./Game');
let promise:Promise<GameModule|null>|null=null,loaded:GameModule|null=null;
/** ?prebuilt=1 (comic): the town modules' MODULE-LEVEL constants (track layout, tables, scatter seeds) must be computed with the
 *  correctly rounded Math the bake used (lib/crMath.ts; JavaScriptCore's sin / cos / atan2 differ in the last bit), so it is installed
 *  before the game chunk is evaluated and restored once it has loaded (builder slices install it again: world.ts buildTownSteps). */
function prebuiltMathWanted():boolean{try{const q=new URLSearchParams(location.search);return prebuiltWanted()&&q.get('pbmath')!=='0';}catch{return false;}}/* release-2: the resolver (lib/prebuiltPath.ts; classic, ?prebuilt=0, kill switch, failure record = not wanted) */
const loadedFns:(()=>void)[]=[];
/** release-2: run `fn` once the game JS has arrived (never starts the download itself; FIRST-VISIT-BYTES-DEC1 finding A). */
export function onGameModuleLoaded(fn:()=>void){if(loaded)fn();else loadedFns.push(fn);}
/** title-smooth (Dec 2 2026): an idle load (the title's own, islandPreload.ts armTitleWarmNow) evaluates the game's code in stages
 *  (gameStages.ts: one idle slot each, so no single task evaluates the whole graph); any other call (Play, Start, RootSwitch) is eager
 *  and promotes a staged load in flight (the rest evaluates at once). `&fl_stage=0` = one evaluation, as before. */
let promote:(()=>void)|null=null;
function stagesOn():boolean{try{return new URLSearchParams(location.search).get('fl_stage')!=='0';}catch{return true;}}
export function loadGameModule(idle=false):Promise<GameModule|null>{
 if(promise&&!idle){const p=promote;promote=null;p?.();}
 if(!promise)bootMark('game-chunk:start');
 if(!promise){let un:(()=>void)|null=null;const done=()=>{un?.();un=null;};/* site-push (Dec 1 2026): lib/crMathProbe + lib/crMath are fetched ONLY when the pre-built path is wanted, so the dark default's /play first load carries neither; installBakeMath returns null on engines whose Math is the bake's (Chrome, prebuilt-4). A failed probe download fails this load (retried like the game chunk) rather than evaluating the town with the wrong Math. */
  /* mem_unload (lib/memUnload.ts): a load right after this tab's previous game page went waits a moment, so the old page's memory goes first */
  const gate=secondLoadGate();if(gate)bootMark('mu:wait');
  const math0=prebuiltMathWanted()?(gate??Promise.resolve()).then(()=>import('@/lib/crMathProbe')).then(p=>{un=p.installBakeMath(Math);}):gate;
  /* lag_stadium2 (Dec 10 2026, stadium-land): the west extension's numbers (a lazy chunk) are handed over BEFORE the island's modules evaluate (their coast / rail / terrace tables read them at module load); switch off = not fetched */
  /* stadium-merge2 (first-load JS): the ONE stadium entry: a cheap URL test, then the lazy land chunk decides everything (stadium2Land.s2Enter: the exact switch, the switch-on bake, the bowl's chunk) BEFORE the island's modules evaluate; switch off = nothing fetched */
  const math1=!/[?&](lag_stadium2|lag)=0(&|$)/.test(location.search)?(math0??Promise.resolve()).then(()=>import('@/lib/town/stadium2Land')).then(m=>m.s2Enter(m,beacon,prebuiltWanted)):math0;
  /* island-sea-2 (Dec 23 2026): the old sea's shore text is fetched only with lag_islandsea off, BEFORE the island is built (lib/graphics/oldStrip.web.ts) */
  const math=lagOn('islandsea')?math1:(math1??Promise.resolve()).then(()=>import('@/lib/graphics/oldStrip.web')).then(m=>m.loadOldStrip());
  /* surf (Dec 23 2026, DARK): with ?surf=1 the surf sea's numbers, before the island's modules read them; without it nothing is fetched */const mathS=/[?&]surf=1(&|$)/.test(location.search)&&!/[?&]lag=0(&|$)/.test(location.search)?(math??Promise.resolve()).then(surfEnter):math;
  /* sea_surf (Dec 23 2026, DARK): the surf's water on the whole ocean, its shader text before the island is built; without it nothing is fetched */const mathW=seaSurfWanted(location.search)?(mathS??Promise.resolve()).then(()=>Promise.all([seaSurfEnter(),reefEnter()])).then(()=>{}):mathS;
  const staged=idle&&stagesOn()?(mathW??Promise.resolve()).then(()=>import('./gameStages')).then(S=>S.runGameStages(p=>{promote=p;})).catch(()=>{/* './Game' below loads it all */}).finally(()=>{promote=null;}):null;
  promise=(staged?staged.then(()=>import('./Game')):mathW?mathW.then(()=>import('./Game')):import('./Game')).then(m=>{done();bootMark('game-chunk:done');logChunkWaves();loaded=m;for(const f of loadedFns.splice(0))try{f();}catch{}return m;},()=>{done();promise=null;return null;});}
 return promise;
}
export function loadGame():Promise<Game|null>{return loadGameModule().then(m=>m?.default??null);}
export const loadedGame=():Game|null=>loaded?.default??null;
