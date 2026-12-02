'use client';
import {arcadeRoomDef} from '@/lib/rooms/rooms';
import {ARCADE_DOOR} from '@/lib/town/venues';
import {retryImport} from '@/lib/retryImport';
import type {RoomPlugin} from './roomPlugins';
/** Rooms R5: the Arcade room as an in-page room (lib/rooms/arcadeRoomModule.ts + components/ArcadeRoom.tsx ArcadeHosted). The arcade
 *  GAMES keep their page (/arcade?game=<id>): a cabinet's Play navigates there, as from the /arcade page. */
export const arcadePlugin:RoomPlugin={
 id:'arcade',label:'the Arcade',doors:{main:{x:ARCADE_DOOR.x,front:ARCADE_DOOR.z}},
 def:(_door,renderer)=>arcadeRoomDef(renderer) as never,
 loadUi:()=>retryImport(()=>import('../ArcadeRoom')).then(m=>m.ArcadeHosted),
};
