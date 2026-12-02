'use client';
import {shopRoomDef} from '@/lib/rooms/rooms';
import {SHOP_DOOR} from '@/lib/shop/shopDoors';
import {retryImport} from '@/lib/retryImport';
import ShopDoorSlide from '../shop/ShopDoorSlide';
import type {RoomPlugin} from './roomPlugins';
/** Rooms R4 (rooms-all): the Kit Shop as an in-page room of the page's one RoomLayer (lib/rooms/shopRoomModule.ts + components/shop/ShopRoom.tsx ShopPluginUi). */
export const shopPlugin:RoomPlugin={
 id:'shop',label:'the Kit Shop',doors:{main:SHOP_DOOR},
 def:(_door,renderer)=>shopRoomDef(renderer) as never,
 loadUi:()=>retryImport(()=>import('../shop/ShopRoom')).then(m=>m.ShopPluginUi),
 Opening:()=><ShopDoorSlide mode="enter"/>,
};
