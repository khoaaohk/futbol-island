/**
 * UNDER-ISLE (Dec 24 2026, on; `?under=0` or lag=0 = off): the big sea (lib/under) joined to the island. This file is the island's side and light: it listens to
 * the island's own swimming, and fetches the sea (isleRoom.ts) the moment you wade in, never before. Then it is made ready a bite a picture, so
 * the Dive button takes you under at once. Pressed too early the island's own short dive carries you until the sea is there. Back on land for a
 * while = everything is given back. Data saving, a 2G line and the Battery saver switch: nothing is fetched until you press Dive.
 */
import type {SandPorts,SandSlot} from '../town/sandLazy';
import {waterStore} from '../town/water/waterHud';
import {batterySaverOn} from '../graphics/heatTier';
import {retryImport} from '../retryImport';
import {seaHere} from './isleSeam';
import {tapHaptic} from '../town/haptics';
import {islandDay} from '../analytics/seaDays';
import {DIVE_SPOTS} from '../town/water/diveSpots';
import type {SeaPorts} from '../town/sandLazy';
import type {UnderRoom} from './isleRoom';
/** s on land before the sea is given back; between two tries after a failed download. */
const TIDY=25,AGAIN=6;
/** The island's own short dive: the splash and the first metre. */
export const duck=(s:SeaPorts)=>{s.water.press('dive','tap');s.wake();};
/** A find of a dive spot taken in the big sea is the same find: one save, its coins once, its card. The coins (0 = had it). */
export function give(s:SeaPorts,spot:string,find:string){const q=DIVE_SPOTS.find(q=>q.id===spot),f=q?.finds.find(f=>f.id===find);if(!q||!f||s.dive.saved().spots[spot]?.includes(find))return 0;const coins=f.coins??0;s.dive.keep(q,f,coins);s.dive.ports.found(f,true,q);return coins;}
/** What was found on the island's dives, `spot:find`. */
export const had=(s:SeaPorts)=>Object.entries(s.dive.saved().spots).flatMap(([q,l])=>l.map(f=>q+':'+f));
export function mountUnder(ports:SandPorts,slot:SandSlot):()=>void{
 const sea=ports.sea!;let room:UnderRoom|null=null,making=false,gone=false,want=false,off:ReturnType<typeof setTimeout>|undefined,fail=0;
 const saving=()=>{try{const c=(navigator as unknown as {connection?:{saveData?:boolean;effectiveType?:string}}).connection;return batterySaverOn()||!!c&&(!!c.saveData||/2g/.test(c.effectiveType??''));}catch{return false;}};
 const swims=()=>{const w=sea.water;return w.inWater&&w.state.phase==='swim'&&!waterStore.get().riding&&!sea.probe.pond;};
 const make=async()=>{if(room||making||gone||performance.now()<fail)return;making=true;try{const m=await retryImport(()=>import('./isleRoom'));if(!gone&&waterStore.get().inWater)room=m.createUnderRoom(ports,slot,()=>{room=null;want=false;});}catch(e){console.error('under: download',e);fail=performance.now()+AGAIN*1000;}making=false;/* Dive was pressed before this file had arrived: it waits for the sea now */if(room&&want){if((room as UnderRoom).dive())want=false;else (room as UnderRoom).wait(true);}};
 const drop=()=>{if(room&&!room.inside){room.dispose();room=null;}want=false;};
 const water=()=>{const v=waterStore.get();if(v.inWater){clearTimeout(off);off=undefined;if(!sea.probe.pond&&!saving()&&seaHere(sea.at.x,sea.at.z))void make();}else if(!off&&!room?.inside)off=setTimeout(()=>{off=undefined;drop();},TIDY*1000);};
 /** The Dive button and the dive spots' own button. true = taken care of. Wherever one swims in the sea, in any depth: the floor below falls to swimming depth right after the wading strip (relief.ts beach). `ask` = only tell. */
 slot.d=ask=>{if(room?.inside)return true;if(!swims()||!seaHere(sea.at.x,sea.at.z))return false;if(ask)return true;
  if(sea.water.diveActive&&want){want=false;room?.wait(false);return false;/* pressed again while waiting: up, as always */}
  tapHaptic();if(room?.dive()){want=false;return true;}/* not ready yet: the island's own dive meanwhile */want=true;room?.wait(true);void make();if(!sea.water.diveActive)duck(sea);return true;};
 islandDay();const end=waterStore.subscribe(water);water();if(typeof window!=='undefined')Object.defineProperty(window,'__underIsle',{configurable:true,get:()=>({room,making})});
 return()=>{gone=true;end();clearTimeout(off);slot.d=()=>false;room?.dispose();room=null;delete (window as unknown as {__underIsle?:unknown}).__underIsle;};
}
