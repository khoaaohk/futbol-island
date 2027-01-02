/**
 * The sea cave's switch (Jan 1 2027): `?cave=1` = on, `?cave=0` = off, without either newIsland.ts decides; and only together with the new shore (`?shore=1`): the cliff it is cut into is there only then. Not `?cove=1`, the south beach.
 * With it on, components/root/gameLoader.ts fetches ./land (a lazy chunk, with the plan) BEFORE the island's modules evaluate and hands it over here. Everybody else asks `cave()`: undefined = there is no cave, do as always.
 */
import {newIsland} from '../newIsland';
import {shoreWanted} from '../town/shoreAll/gate';
import type {CaveDry,CaveHub} from './types';
type Part=import('../town/shoreWest/mesh').Part;
/** The hub of types.ts, and what only the way in needs of it (./land, ./caveWalk). */
export type CaveOne=Omit<CaveHub,'dry'>&{dry:(CaveDry&{/** Town's follow camera back to where it was before the last picture */back(c:CamLike):void;/** the last word on a picture's camera */lens(c:CamLike,x:number,y:number,z:number,yaw:number,dt:number,calm:boolean):void;/** the stick by the picture: turns the move `o` by what the lens has swung round the player (sx right, sy down) */steer(sx:number,sy:number,dt:number,o:{x:number;z:number}):void;/** the frame's look after `here`; `sea`: the big sea has the player */watch(x:number,z:number,sea:boolean):boolean})|null;
 /** the cliffs with the arch cut out */cut(parts:readonly Part[]):Part[];
 /** while the player is inside: dry ground (true), water or rock (false); undefined = ask the island */land(x:number,z:number):boolean|undefined;
 /** ... metres of water to the nearest dry ground, as the shelf counts them */reach(x:number,z:number):number|undefined};
export type CamLike={position:{x:number;y:number;z:number;set(x:number,y:number,z:number):unknown};quaternion:{x:number;y:number;z:number;w:number;set(x:number,y:number,z:number,w:number):unknown};lookAt(x:number,y:number,z:number):void};
type Holder={__fiCave?:CaveOne};
export const caveWanted=(q:string)=>newIsland(q,'cave')&&shoreWanted(q);
export const cave=():CaveOne|undefined=>(globalThis as Holder).__fiCave;
/** This page's player is inside, dry or wet. */
export const caveHere=():boolean=>(globalThis as Holder).__fiCave?.here===true;
/** The cave exists from here on. undefined takes it away (tests). */
export function setCave(c:CaveOne|undefined){(globalThis as Holder).__fiCave=c;}
const SEEN='fi2-cave-seen';
export const caveSeen=():boolean=>{try{return localStorage.getItem(SEEN)==='1';}catch{return false;}};
export const markCaveSeen=()=>{try{localStorage.setItem(SEEN,'1');}catch{/* private window: not on the map */}};
