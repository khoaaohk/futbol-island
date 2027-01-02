'use client';
import {caveWanted} from '@/lib/cave/gate';
import {coveWanted,setCove} from '@/lib/town/shoreHills/gate';import {setShore,shoreWanted} from '@/lib/town/shoreAll/gate';
import {seaMatchWanted,setSeaMatch} from '@/lib/graphics/seaMatchGate';
import {prebuiltWanted,lineKnown} from '@/lib/prebuiltPath';
import type {ComponentType} from 'react';
import {bootMark,warmError} from '@/lib/boot/perfMarks';
import {secondLoadGate} from '@/lib/memUnload';
import {logChunkWaves,chunksIn} from './chunkWave';
import {pinGameChunks} from '@/lib/gameDeployPin';
import {beacon} from '@/lib/loadBeacon';
import {lagOn} from '@/lib/lagSwitches';
import {surfEnter,surfWanted} from '@/lib/surf/islandSwitch';
import {seaSurfEnter,seaSurfWanted} from '@/lib/graphics/seaSurf';
import {reefEnter} from '@/lib/town/water/reefSwitch';
import {wallsEnter} from '@/lib/town/walls.web';
import {animalsEnter,animalsWanted} from '@/lib/town/animals/gate';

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
/** SPEED-1: run `fn` once the code has ARRIVED and the page knows which island it loads (at the latest when the code has been evaluated). */
export function onIslandKnown(fn:()=>void){if(loaded||known)fn();else knownFns.push(fn);}
let known=false;const knownFns:(()=>void)[]=[];
const islandKnown=()=>{known=true;for(const f of knownFns.splice(0))try{f();}catch{/* its own */}};
/** title-smooth (Dec 2 2026): an idle load (the title's own, islandPreload.ts armTitleWarmNow) evaluates the game's code in stages
 *  (gameStages.ts: one idle slot each, so no single task evaluates the whole graph); any other call (Play, Start, RootSwitch) is eager
 *  and promotes a staged load in flight (the rest evaluates at once). `&fl_stage=0` = one evaluation, as before. */
let promote:(()=>void)|null=null;
function stagesOn():boolean{try{return new URLSearchParams(location.search).get('fl_stage')!=='0';}catch{return true;}}
export function loadGameModule(idle=false):Promise<GameModule|null>{
 if(!idle){hurry=true;const p=promote;promote=null;p?.();}
 if(!promise)bootMark('game-chunk:start');
 if(!promise)promise=attempt(idle,0);
 return promise;
}
/** SPEED-1 (Dec 29 2026, first-visit speed): a load that fails is said (`warm:error <why>`) and tried again after RETRY_MS, or as soon as a
 *  lost line is back. It used to answer null without a word: the preparation behind the title ended there, and the next caller's own load
 *  brought the game with nothing prepared, so Town built the whole island in one go (seen once in 96 visits: one 11 s stop, 40 s in all, no
 *  signal at all). `null` still means: every try failed (RootSwitch then asks once more, and shows its "couldn't load" card). */
export const RETRY_MS=[600,2500,6000],OFFLINE_MS=30000;
let hurry=false;
const lineBack=(ms:number)=>new Promise<void>(r=>{const go=()=>{clearTimeout(t);window.removeEventListener('online',go);r();},t=setTimeout(go,navigator.onLine===false?OFFLINE_MS:ms);window.addEventListener('online',go);});
const attempt=(idle:boolean,k:number):Promise<GameModule|null>=>loadOnce(idle&&!hurry).catch(e=>{warmError(e);
 if(k<RETRY_MS.length)return lineBack(RETRY_MS[k]).then(()=>attempt(idle,k+1));
 promise=null;return null;});
function loadOnce(idle:boolean):Promise<GameModule>{
 let un:(()=>void)|null=null;const done=()=>{un?.();un=null;};/* site-push (Dec 1 2026): lib/crMathProbe + lib/crMath are fetched ONLY when the pre-built path is wanted, so the dark default's /play first load carries neither; installBakeMath returns null on engines whose Math is the bake's (Chrome, prebuilt-4). A failed probe download fails this load (retried like the game chunk) rather than evaluating the town with the wrong Math. */
  /* mem_unload (lib/memUnload.ts): a load right after this tab's previous game page went waits a moment, so the old page's memory goes first */
  const gate=secondLoadGate();if(gate)bootMark('mu:wait');
  const math0=prebuiltMathWanted()?(gate??Promise.resolve()).then(()=>import('@/lib/crMathProbe')).then(p=>{un=p.installBakeMath(Math);}):gate;
  /* lag_stadium2 (Dec 10 2026, stadium-land): the west extension's numbers (a lazy chunk) are handed over BEFORE the island's modules evaluate (their coast / rail / terrace tables read them at module load); switch off = not fetched */
  /* stadium-merge2 (first-load JS): the ONE stadium entry: a cheap URL test, then the lazy land chunk decides everything (stadium2Land.s2Enter: the exact switch, the switch-on bake, the bowl's chunk) BEFORE the island's modules evaluate; switch off = nothing fetched */
  const math1=!/[?&](lag_stadium2|lag)=0(&|$)/.test(location.search)?(math0??Promise.resolve()).then(()=>import('@/lib/town/stadium2Land')).then(m=>lineKnown(chunksIn()).then(()=>m.s2Enter(m,beacon,prebuiltWanted))):math0;
  /* ?cove=1 (Dec 30 2026): the south cove's rising shore, handed over before the island's modules read their coast; switch off = not fetched */
  const mathC=coveWanted(location.search)?(math1??Promise.resolve()).then(()=>import('@/lib/town/shoreHills')).then<unknown>(m=>shoreWanted(location.search)?Promise.all([import('@/lib/town/shoreWest/join'),import('@/lib/town/shoreAll'),caveWanted(location.search)&&import('@/lib/cave/land')/* ?cave=1: the sea cave behind the cliff */]).then(([J,T,K])=>{const c=J.withCliffs(m);setCove(K?K.enterCave(c):c);setShore(T);return import('@/lib/town/coveHook');}):setCove(m)):math1;/* ?shore=1: the west cliffs, and the raised town known to the one height function before any list of things asks for its ground */
  /* SPEED-1: which island it is stands now; its files start as soon as the code is in, not after a slow phone has evaluated it (1-2 s of an idle line) */
  {const all=chunksIn();if(all)void Promise.all([math1,all]).then(islandKnown,()=>{});}
  /* island-sea-2 (Dec 23 2026): the old sea's shore text is fetched only with lag_islandsea off, BEFORE the island is built (lib/graphics/oldStrip.web.ts) */
  const math=lagOn('islandsea')?mathC:(mathC??Promise.resolve()).then(()=>import('@/lib/graphics/oldStrip.web')).then(m=>m.loadOldStrip());
  /* surf + sea_surf (on since Dec 24 2026): the surf sea's numbers and the ocean's shader text, before the island's modules read them; side by side, not one after the other */
  const q=location.search,surf=surfWanted(q)&&surfEnter(),walls=lagOn('walls')&&wallsEnter(),animals=animalsWanted(q)&&animalsEnter(),mathW=surf||walls||animals||seaSurfWanted(q)?(math??Promise.resolve()).then(()=>Promise.all<unknown>([surf,walls,animals,...(seaSurfWanted(q)?[seaSurfEnter(),reefEnter(),...(seaMatchWanted(q)/* a trial, off: the sea's tones follow its depth */?[import('@/lib/graphics/seaMatch').then(setSeaMatch,()=>{/* the sea as it is */})]:[])]:[])])):math;
  const staged=idle&&stagesOn()?(mathW??Promise.resolve()).then(()=>import('./gameStages')).then(S=>S.runGameStages(p=>{promote=p;})).catch(()=>{/* './Game' below loads it all */}).finally(()=>{promote=null;}):null;
  return (staged?staged.then(()=>import('./Game')):mathW?mathW.then(()=>import('./Game')):import('./Game')).then(m=>{done();bootMark('game-chunk:done');logChunkWaves();loaded=m;islandKnown();for(const f of loadedFns.splice(0))try{f();}catch{}return m;},e=>{done();throw e;});
}
export function loadGame():Promise<Game|null>{return loadGameModule().then(m=>m?.default??null);}
export const loadedGame=():Game|null=>loaded?.default??null;
