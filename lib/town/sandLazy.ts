/**
 * SANDCASTLE (Dec 21 2026): Town's ONE hook for the sand castle game, dark behind `lag_sand` (default OFF: lib/lagSwitches.ts).
 * Switch off: this file is all the island loads (no request, `SAND.u` stays null: one null test a frame). Switch on: the island
 * side (lib/sand/sandIsland.ts: castle previews, the Build pill) loads as its own chunk after the island is built; the building
 * view and its HUD are two more chunks, loaded on Build.
 */
import type * as T from 'three';
import {lagOn} from '../lagSwitches';
import {surfArea} from '../surf/islandSwitch';
import {underWanted} from '../under/isleSwitch';
import {shoreOn} from './shoreHills/shoreGate';
import {cave} from '../cave/gate';
import type {createWaterState} from './water/waterState';
import type {WaterProbe} from './water/waterDepth';
import type {DiveRuntime} from './water/diveRuntime';
export type SandPromptArgs={x:number;z:number;onFoot:boolean;/** SAND-14: walking or swimming in the sea */wading?:boolean;canEnter:boolean;focusKey:string|null;camera:T.Camera;width:number;height:number;
 ui:<E extends HTMLElement>(selector:string)=>E|null|undefined;place:(el:HTMLElement,x:number,y:number)=>void;hide:(el:HTMLElement,hidden:boolean)=>void};
export type SandPorts={scene:T.Scene;renderer:T.WebGLRenderer;camera:T.PerspectiveCamera;onOpen:()=>void;/** SAND-9: the player, what they ride and the people near them: never seen while building */people?:()=>T.Object3D[];/** SAND-2: the island's ground obstacles (castle previews are solid) */obs?:{x:number;z:number;w:number;d:number;cornerRadius?:number}[];/** the house on stilts: solid between two heights (walls, rails; the lens keeps off them too) */solids?:{x:number;z:number;w:number;d:number;floor:number;top:number}[];/** surf: the player is in the air on the jetpack (a map trip then ends short of the deck) */fly?:()=>boolean;/** surf deck: off the bike, down from the air */walk?:()=>void;/** surf: the walk (its jump off an edge) */rt?:Pick<ReturnType<typeof import('./rooftopTravel').createRooftopTravel>,'hooks'|'state'>;/** surf: the islanders (the deck's teachers join them) */npcs?:Pick<ReturnType<typeof import('../graphics/islandNpcs').createIslandNpcs>,'add'|'entries'|'react'>;/** surf: its sound switch is the island's own */mute?:(m:boolean)=>void;/** under (?under=1): the swimmer, as Town knows them */sea?:SeaPorts};
export type SeaPorts={/** a tap on one of the other players opens their card (Wave, Hide, Report); the list of who is near is told where you are: the island's own, handed over, so that nothing of it is in two files */tap:typeof import('../../components/party/usePlayerTap').tapPlayer;near:typeof import('../../components/party/publicNear').publicTick;at:{x:number;z:number};prev:{x:number;z:number};seen:{x:number;z:number};v:{x:number;z:number};water:ReturnType<typeof createWaterState>;probe:WaterProbe;/** free water */allow(x:number,z:number):boolean;heat:{readonly tier:number};wake():void;/** the dive spots' own save, coins and cards */dive:Pick<DiveRuntime,'keep'|'ports'|'saved'>};
export type SandSlot={u:((c:SandPromptArgs)=>{key:string;distance:number}|null)|null;/** surf (?surf=1): The Point's prompts, asked first; 170 m from any castle */s?:SandSlot['u'];/** inside the surf (true) or the big sea (1): the island's keys rest */i?:boolean|1;/** surf: what the player's body does on the balance board */t?:import('../graphics/trickPose').TrickPose;/** under (?under=1): the Dive button goes there first; true = taken care of. There from the start, so the old dive room is never fetched */d?:(/** only asked: would it? */ask?:boolean)=>boolean;/** The big sea is being made or you are in it: no room is prepared in the background meanwhile */w?:boolean};
const UNDER=typeof location!=='undefined'&&underWanted(location.search);
export const SAND:SandSlot={u:null,...(UNDER?{d:()=>false}:{})};
export function sandBoot(p:SandPorts,onDispose:(f:()=>void)=>void){if(UNDER)void import('../under/isle').then(m=>onDispose(m.mountUnder(p,SAND))).catch(()=>{});if(shoreOn())void import('./stilt/mount').then(m=>onDispose(m.mountStilt(p,SAND))).catch(()=>{});if(cave())void import('../cave/mount').then(m=>onDispose(m.mountCave(p,SAND))).catch(()=>{});if(surfArea())void import('../surf/islandPlace').then(m=>onDispose(m.mountSurf(p,SAND))).catch(()=>{});if(lagOn('sand'))void import('../sand/sandIsland').then(m=>onDispose(m.mountSand(p,SAND))).catch(()=>{});}
