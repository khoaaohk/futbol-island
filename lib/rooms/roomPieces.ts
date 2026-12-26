import type * as T from 'three';import {conductor} from '../conductor';import {beacon} from '../loadBeacon';import type {RoomSlice} from './roomHost';
import {roomSliceBeacon,roomSliceStep,roomSliceWorst,runRoomSlices} from './roomSlice';import {roomSliceBusy} from './roomSliceBusy';import {roomSlicePorts} from './roomSlicePorts';
/**
 * calm-start (Dec 26 2026; `&lag_calm=0` = as before): the last moment at which preparing a room still stopped the island.
 * The warm draw at the end of a preparation draws the whole room once into a small target: every texture goes up and every program is drawn for the first time in ONE picture (400 to 520 ms about 16 s after
 *    control, for every player: the Arcade is prepared in the background; 1.3 to 2.3 s on the real iPhone XS). roomSlice.ts (Dec 6, measured on that phone: 1432-1892 -> 69-140 ms) does the same work in
 *    pieces, each in a picture of its own; it now runs for every room and in the conductor's turns. The whole draw after it finds everything done.
 */
export type RoomPieces=(scene:T.Scene,renderer:T.WebGLRenderer,draw:()=>void)=>Promise<void>;
export function roomPieces(slice:RoomSlice):RoomPieces|undefined{if(!conductor.on)return undefined;
 return async(scene,renderer,draw)=>{const r=await runRoomSlices(roomSlicePorts(scene,renderer,draw),roomSliceStep(()=>!!slice.urgent,()=>slice.step(true),roomSliceBusy));try{beacon(roomSliceBeacon(r));const w=roomSliceWorst(r);if(w)beacon(w);}catch{/* a line only */}};}
