import type * as T from 'three';
import type {KonbiniDoor} from '@/lib/konbini/konbiniDoors';
import type {RoomDef} from './roomHost';
import type {KonbiniRoomCtx} from './konbiniRoomModule';
/** Rooms R2: the in-page room definitions (the module chunks load on demand). Keys name the room + door: one prepared at a time. */
export const konbiniRoomKey=(door:KonbiniDoor)=>`konbini:${door}`;
export function konbiniRoomDef(door:KonbiniDoor,renderer:T.WebGLRenderer):RoomDef<KonbiniRoomCtx>{
 return {key:konbiniRoomKey(door),ctx:{renderer,door},load:()=>import('./konbiniRoomModule').then(m=>m.konbiniRoomModule)};
}
/** Proximity rule (R3 groundwork): prepare within PREPARE_M of a door, release beyond RELEASE_M (hysteresis), one room held. */
export const PREPARE_M=35,RELEASE_M=80;
/** Pure: which door to hold given the player's position, the held door and the doors. */
/** calm-start (Dec 26 2026): is a room needed now, so also in the first seconds after control? The player is at its door, or walks to it and is there in a moment. `d` metres to the door, `closing` metres a second. */
export const ROOM_NOW_M=14,ROOM_LEAD_S=4,ROOM_NOW_MS=12;
export const roomNow=(d:number,closing:number)=>d<ROOM_NOW_M||closing>1&&d/closing<ROOM_LEAD_S;
/** calm-start: up in the air and faster than this (m/s) the player flies past a door: no room is begun for it (it was, and broken off three seconds later). Slower, or down on the ground: as always. */
export const ROOM_PASS_MS=10;
export function proximityPick<D extends string>(x:number,z:number,held:D|null,doors:Record<D,{x:number;front:number}>,passing=false):{want:D|null;release:boolean}{
 let best:D|null=null,bd=Infinity;
 for(const d of Object.keys(doors) as D[]){const p=doors[d],dist=Math.hypot(x-p.x,z-p.front);if(dist<bd){bd=dist;best=d;}}
 const heldDist=held?Math.hypot(x-doors[held].x,z-doors[held].front):Infinity;
 if(!passing&&best&&bd<=PREPARE_M&&best!==held)return {want:best,release:held!==null};
 if(held&&heldDist>RELEASE_M)return {want:null,release:true};
 return {want:held,release:false};
}
/** Rooms R4: the History Museum (one door; lib/rooms/museumRoomModule.ts, own chunk). */
export const museumRoomDef=(renderer:T.WebGLRenderer):RoomDef<import('./museumRoomModule').MuseumRoomCtx>=>({key:'museum:main',ctx:{renderer},load:()=>import('./museumRoomModule').then(m=>m.museumRoomModule)});
/** Rooms R4: the Kit Shop (one door; lib/rooms/shopRoomModule.ts, its own chunk). */export function shopRoomDef(renderer:T.WebGLRenderer):RoomDef<import('./shopRoomModule').ShopRoomCtx>{return {key:'shop:main',ctx:{renderer},load:()=>import('./shopRoomModule').then(m=>m.shopRoomModule)};}
/** Rooms R5: the Arcade room (one door, lib/town/venues.ts ARCADE_DOOR; own chunk; the games keep /arcade?game=). */
export const arcadeRoomDef=(renderer:T.WebGLRenderer):RoomDef<import('./arcadeRoomModule').ArcadeRoomCtx>=>({key:'arcade:main',ctx:{renderer},load:()=>import('./arcadeRoomModule').then(m=>m.arcadeRoomModule)});
