'use client';
import {prebuiltWanted} from '@/lib/prebuiltPath';
import type {ComponentType} from 'react';
import {bootMark} from '@/lib/boot/perfMarks';
// flip-2: lib/crMathProbe (+ lib/crMath, ~11 kB of /play First Load JS) is imported ONLY when the pre-built path is wanted (below)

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
export function loadGameModule():Promise<GameModule|null>{
 if(!promise)bootMark('game-chunk:start');
 if(!promise){let un:(()=>void)|null=null;/* prebuilt-4: null on engines whose Math is the bake's (Chrome) */const done=()=>{un?.();un=null;};
  // flip-2: the probe's chunk is fetched and installed BEFORE the game chunk is evaluated (module-level constants); dark = no probe chunk
  const math=prebuiltMathWanted()?import('@/lib/crMathProbe').then(P=>{un=P.installBakeMath(Math);},()=>{}):Promise.resolve();
  promise=math.then(()=>import('./Game')).then(m=>{done();bootMark('game-chunk:done');loaded=m;for(const f of loadedFns.splice(0))try{f();}catch{}return m;},()=>{done();promise=null;return null;});}
 return promise;
}
export function loadGame():Promise<Game|null>{return loadGameModule().then(m=>m?.default??null);}
export const loadedGame=():Game|null=>loaded?.default??null;
