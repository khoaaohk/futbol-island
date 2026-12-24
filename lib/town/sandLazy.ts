/**
 * SANDCASTLE (Dec 21 2026): Town's ONE hook for the sand castle game, dark behind `lag_sand` (default OFF: lib/lagSwitches.ts).
 * Switch off: this file is all the island loads (no request, `SAND.u` stays null: one null test a frame). Switch on: the island
 * side (lib/sand/sandIsland.ts: castle previews, the Build pill) loads as its own chunk after the island is built; the building
 * view and its HUD are two more chunks, loaded on Build.
 */
import type * as T from 'three';
import {lagOn} from '../lagSwitches';
import {surfArea} from '../surf/islandSwitch';
export type SandPromptArgs={x:number;z:number;onFoot:boolean;/** SAND-14: walking or swimming in the sea */wading?:boolean;canEnter:boolean;focusKey:string|null;camera:T.Camera;width:number;height:number;
 ui:<E extends HTMLElement>(selector:string)=>E|null|undefined;place:(el:HTMLElement,x:number,y:number)=>void;hide:(el:HTMLElement,hidden:boolean)=>void};
export type SandPorts={scene:T.Scene;renderer:T.WebGLRenderer;camera:T.PerspectiveCamera;onOpen:()=>void;/** SAND-9: the player, what they ride and the people near them: never seen while building */people?:()=>T.Object3D[];/** SAND-2: the island's ground obstacles (castle previews are solid) */obs?:{x:number;z:number;w:number;d:number;cornerRadius?:number}[];/** surf: the player is in the air on the jetpack (a map trip then ends short of the deck) */fly?:()=>boolean;/** surf: the walk (its jump off an edge) */rt?:Pick<ReturnType<typeof import('./rooftopTravel').createRooftopTravel>,'hooks'|'state'>;/** surf: its sound switch is the island's own */mute?:(m:boolean)=>void};
export type SandSlot={u:((c:SandPromptArgs)=>{key:string;distance:number}|null)|null;/** surf (?surf=1): The Point's prompts, asked first; 170 m from any castle */s?:SandSlot['u'];/** inside the surf: the island's keys rest */i?:boolean};
export const SAND:SandSlot={u:null};
export function sandBoot(p:SandPorts,onDispose:(f:()=>void)=>void){if(surfArea())void import('../surf/islandPlace').then(m=>onDispose(m.mountSurf(p,SAND))).catch(()=>{});if(lagOn('sand'))void import('../sand/sandIsland').then(m=>onDispose(m.mountSand(p,SAND))).catch(()=>{});}
