import type * as T from 'three';
import {createShopSceneSliced,type ShopScene} from '@/lib/shop/shopScene';
import type {RoomInstance,RoomModule,RoomSlice} from './roomHost';
/**
 * Rooms R4: the Kit Shop as an in-page room module (lib/rooms/roomHost.ts). The SAME scene code as the /shop page
 * (lib/shop/shopScene.ts: createShopScene runs the build generator in one go; createShopSceneSliced runs it with the host's idle slices
 * between its parts), given the island's renderer: it draws into the island canvas, builds once per prepare and is kept between visits
 * (activate / deactivate), so a second entry is a swap. Own chunk (dynamic import from lib/rooms/rooms.ts).
 * Merge note (rooms-museum owns these in shared code): refreshing a prepared room's outfit / time of day on enter, and mounting the room
 * UI hidden during prepare. The shop's player is dressed from loadCustomization() at build (as on the page) and its light from
 * comicRoomTime(): the shared refresh applies as for the Konbini; its UI (ShopHosted) needs only `scene` + `renderer` to pre-mount.
 */
export type ShopRoomCtx={renderer:T.WebGLRenderer};
export interface ShopRoomInstance extends RoomInstance{readonly scene:ShopScene|null;readonly buildMs:number;readonly slices:number;readonly longestSliceMs:number;readonly renderer:T.WebGLRenderer}
export const shopRoomModule:RoomModule<ShopRoomCtx>={
 create({renderer}):ShopRoomInstance{
  let scene:ShopScene|null=null,buildMs=0,slices=0,longest=0,dead=false;
  return {renderer,get scene(){return scene;},get buildMs(){return buildMs;},get slices(){return slices;},get longestSliceMs(){return longest;},
   async prepare(slice:RoomSlice){
    slice.progress(.05);await slice.step();
    // `&room_fail=1` (tests / the fallback check): the prepare fails, so the door falls back to the /shop page as before
    try{if(new URLSearchParams(window.location.search).get('room_fail')==='1')throw new Error('room_fail test');}catch(e){if((e as Error).message==='room_fail test')throw e;}
    // The build in parts (lib/shop/shopScene.ts `yield`s): the host's step() between them; each part is timed (longest = the slice
    // budget check). What cannot be split further: one boot wall row / the atlases paint / one townsfolk rig per part.
    let t=performance.now();const parts=20;
    const built=await createShopSceneSliced(renderer.domElement,{},{renderer},async()=>{const d=performance.now()-t;buildMs+=d;longest=Math.max(longest,d);slices++;
     slice.progress(.05+.6*Math.min(1,slices/parts));await slice.step();t=performance.now();},()=>dead);
    if(!built){throw new Error('shop build cancelled');}
    const d=performance.now()-t;buildMs+=d;longest=Math.max(longest,d);scene=built;
    slice.progress(.7);await slice.step();
    await scene.prepareGpu();slice.progress(1);await slice.step();
   },
   enter(){scene?.activate();},
   render(){scene?.renderNow();},
   leave(){scene?.deactivate();},
   dispose(){dead=true;scene?.dispose();scene=null;},
   bytes(){return scene?.gpuBytes()??0;},
  };
 },
};
