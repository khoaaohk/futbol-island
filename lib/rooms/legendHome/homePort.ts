import type * as T from 'three';
import {STILT_AT,STILT_LEVELS} from '@/lib/town/stilt/door';
/** What the island lends to Nando's home (components/Town.tsx sets globalThis.__fiHomePort with ?shore=1): where the player is, the way back out, and the island itself for the view (homeWorld.ts). */
export interface HomePort{at():{x:number;y:number;z:number;busy:boolean};put(x:number,y:number,z:number,yaw:number):void;
 isle?:{scene:T.Scene;camera:T.PerspectiveCamera;/** water, wind and clouds go on by dt; still = reduced motion */step(dt:number,still:boolean):void;/** the player and what they carry */own():T.Object3D[];/** the game's own night (WATER_UNIFORMS.uWaterNight.value.y): the lamps' switch asks it */nightY():number}}
export const homePort=():HomePort|undefined=>(globalThis as {__fiHomePort?:HomePort}).__fiHomePort;
/** The room's origin in the world: the middle of the house, on the floor of the deck. */
export const HOME_AT={x:STILT_AT.x,y:STILT_LEVELS.deck,z:STILT_AT.z} as const;
