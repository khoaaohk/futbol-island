import type * as T from 'three';
import type {RoomPlugin} from '@/components/rooms/roomPlugins';
import type {RoomDef} from '../roomHost';
import type {S2ShopRoomCtx} from './shopRoomModule';
/**
 * stadium-shoprooms (Dec 11 2026): the two stadium shops as ONE plugin of the island page's RoomLayer (components/rooms/roomPlugins.ts),
 * id `s2shop`, doors = the store ids. Made by the bowl's lazy chunk (lib/town/stadium2/mount.ts s2Stores), never at island load: Town
 * only hands over its plugin list and a request setter (`__fiS2Rooms`, registered when the Kit Shop opens in-page, the same rule).
 * DOORS APPEAR ONLY AT THE SHOPFRONT: a shop's door is added to `doors` the first time the player stands in that front's "Enter" zone,
 * so the RoomLayer's proximity rule (prepare within 35 m, release beyond 80 m / at another door, one room held) prepares it there and
 * not at island load or on the way past (lesson of real-XS shift 19: a room prepared in the background delays the next room's ready).
 */
export type S2RoomsBridge={plugins:RoomPlugin[];request:(store:string|null)=>void;fallback?:()=>void};
export const S2SHOP_ID='s2shop';
export const s2RoomsBridge=():S2RoomsBridge|null=>{try{return (globalThis as {__fiS2Rooms?:S2RoomsBridge}).__fiS2Rooms??null;}catch{return null;}};
export function s2ShopPlugin():RoomPlugin&{doors:Record<string,{x:number;front:number}>}{
 const doors:Record<string,{x:number;front:number}>={};
 return {id:S2SHOP_ID,label:'the shop',doors,
  def:(store:string,renderer:T.WebGLRenderer):RoomDef<unknown>=>({key:`${S2SHOP_ID}:${store}`,ctx:{renderer,store} satisfies S2ShopRoomCtx,
   load:()=>import('./shopRoomModule').then(m=>m.s2ShopRoomModule as never)}),
  loadUi:()=>import('../../../components/stadium2/ShopRoomUi').then(m=>m.S2ShopRoomUi)};
}
