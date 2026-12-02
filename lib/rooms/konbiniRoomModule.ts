import type * as T from 'three';
import {createKonbiniScene,type KonbiniScene} from '@/lib/konbini/konbiniScene';
import type {KonbiniDoor} from '@/lib/konbini/konbiniDoors';
import type {RoomInstance,RoomModule,RoomSlice} from './roomHost';
import {roomLookSig} from './roomStale';
/**
 * Rooms R2: the Konbini as an in-page room module (lib/rooms/roomHost.ts). The SAME scene code as the /konbini page
 * (lib/konbini/konbiniScene.ts createKonbiniScene), given the island's renderer: it draws into the island canvas, builds once per
 * prepare and is kept between visits (activate / deactivate), so a second entry is a swap. This file is its own chunk (dynamic import
 * from lib/rooms/rooms.ts): nothing of the Konbini is parsed at island load.
 */
export type KonbiniRoomCtx={renderer:T.WebGLRenderer;door:KonbiniDoor};
export interface KonbiniRoomInstance extends RoomInstance{readonly scene:KonbiniScene|null;readonly door:KonbiniDoor;readonly buildMs:number}
export const konbiniRoomModule:RoomModule<KonbiniRoomCtx>={
 create({renderer,door}):KonbiniRoomInstance{
  let scene:KonbiniScene|null=null,buildMs=0,sig='',checkedAt=0,staleNow=false;
  return {door,get scene(){return scene;},get buildMs(){return buildMs;},
   async prepare(slice:RoomSlice){
    slice.progress(.1);await slice.step();
    // `&room_fail=1` (tests / the fallback check): the prepare fails, so the door falls back to the /konbini page as before
    try{if(new URLSearchParams(window.location.search).get('room_fail')==='1')throw new Error('room_fail test');}catch(e){if((e as Error).message==='room_fail test')throw e;}
    // One block: the scene builder is synchronous (geometry merge, atlas paint, product meshes). Splitting it is the room bake (R6).
    sig=roomLookSig();// R4: the outfit + time of day this build is dressed with (stale() below)
    const t0=performance.now();scene=createKonbiniScene(renderer.domElement,door,{},{renderer});buildMs=performance.now()-t0;
    slice.progress(.55);await slice.step();
    await scene.prepareGpu();slice.progress(1);await slice.step();
   },
   enter(){scene?.activate();},
   render(){scene?.renderNow();},
   leave(){scene?.deactivate();},
   dispose(){scene?.dispose();scene=null;},
   bytes(){return scene?.gpuBytes()??0;},
   stale(){const t=performance.now();if(t-checkedAt<500)return staleNow;checkedAt=t;staleNow=!!sig&&roomLookSig()!==sig;return staleNow;},
  };
 },
};
