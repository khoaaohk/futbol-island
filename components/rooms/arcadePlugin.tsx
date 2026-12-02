'use client';
import {arcadeRoomDef} from '@/lib/rooms/rooms';
import {ARCADE_DOOR} from '@/lib/town/venues';
import {retryImport} from '@/lib/retryImport';
import type {RoomPlugin} from './roomPlugins';
/** The island's own Arcade departure fade (app/globals.css .arcade-departure-fade), played over the island during the 150 ms swap. */
function ArcadeOpening(){return <div className="arcade-departure-fade" aria-hidden="true"/>;}
/** Rooms R5: the Arcade room as an in-page room (lib/rooms/arcadeRoomModule.ts + components/ArcadeRoom.tsx ArcadeHosted). The arcade
 *  GAMES keep their page (/arcade?game=<id>): a cabinet's Play navigates there, as from the /arcade page. */
export const arcadePlugin:RoomPlugin={
 id:'arcade',label:'the Arcade',doors:{main:{x:ARCADE_DOOR.x,front:ARCADE_DOOR.z}},
 def:(_door,renderer)=>arcadeRoomDef(renderer) as never,
 loadUi:()=>retryImport(()=>import('../ArcadeRoom')).then(m=>m.ArcadeHosted),
 Opening:ArcadeOpening,
};
