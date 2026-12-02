'use client';
import {museumRoomDef} from '@/lib/rooms/rooms';
import {MUSEUM_DOOR} from '@/lib/museum/museumDoors';
import {retryImport} from '@/lib/retryImport';
import MuseumDoorSlide from '../MuseumDoorSlide';
import type {RoomPlugin} from './roomPlugins';
/** Rooms R4: the History Museum as an in-page room (lib/rooms/museumRoomModule.ts + components/MuseumRoom.tsx MuseumHosted). */
export const museumPlugin:RoomPlugin={
 id:'museum',label:'the History Museum',doors:{main:MUSEUM_DOOR},
 def:(_door,renderer)=>museumRoomDef(renderer) as never,
 loadUi:()=>retryImport(()=>import('../MuseumRoom')).then(m=>m.MuseumHosted),
 Opening:()=><MuseumDoorSlide mode="enter"/>,
};
