import {createContext,type ComponentType} from 'react';
import type {WebGLRenderer} from 'three';
import type {RoomDef,RoomInstance} from '@/lib/rooms/roomHost';
import type {IslandPartyBridge} from '../party/useRoomParty';
/**
 * Rooms R4: in-page rooms beyond the Konbini plug into the page's ONE RoomLayer (components/rooms/RoomLayer.tsx) as a RoomPlugin:
 * its doors (proximity preparation 35 m / 80 m and the door ring), its module def (the scene chunk), its UI chunk and the door slide
 * played during the swap. RoomLayer pre-mounts the plugin's UI HIDDEN while the room is prepared (`active` false: no effects that
 * count a visit, start sound or move the scene) and flips it visible + `active` at the swap, so entry never waits for a React mount.
 * After Back the UI is remounted fresh (hidden) a moment later for the next visit.
 */
export type RoomUiProps={instance:RoomInstance;active:boolean;onLeave:()=>void;
 /** rooms-door: the room hands the player to a real page (an arcade cabinet's game): RoomLayer draws the door light until it goes. */
 onDepart?:()=>void;islandParty:IslandPartyBridge|null;renderer:WebGLRenderer};
export type RoomPlugin={
 /** Registry id = the room host key prefix (`museum` -> keys `museum:<door>`) and the room_inpage id. */
 id:string;
 /** Spoken label for the ring / loader ("Opening the History Museum"). */
 label:string;
 doors:Readonly<Record<string,{readonly x:number;readonly front:number}>>;
 def(door:string,renderer:WebGLRenderer):RoomDef<unknown>;
 loadUi():Promise<ComponentType<RoomUiProps>>;
};
/** The island renderer for a room's sub-viewers (the museum's World Cup ball gallery, the 1891 penalty cabinet): null on the
 *  standalone pages, where each keeps its own renderer as before. */
export const HostRendererContext=createContext<WebGLRenderer|null>(null);
