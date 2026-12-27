import type * as T from 'three';
import {buildKonbiniScene,type KonbiniScene} from '@/lib/konbini/konbiniScene';
import type {KonbiniDoor} from '@/lib/konbini/konbiniDoors';
import type {RoomInstance,RoomModule,RoomSlice} from './roomHost';
import {roomLookSig} from './roomStale';import {roomPieces} from './roomPieces';
/**
 * Rooms R2: the Konbini as an in-page room module (lib/rooms/roomHost.ts). The SAME scene code as the /konbini page
 * (lib/konbini/konbiniScene.ts createKonbiniScene), given the island's renderer: it draws into the island canvas, builds once per
 * prepare and is kept between visits (activate / deactivate), so a second entry is a swap. This file is its own chunk (dynamic import
 * from lib/rooms/rooms.ts): nothing of the Konbini is parsed at island load.
 */
export type KonbiniRoomCtx={renderer:T.WebGLRenderer;door:KonbiniDoor};
export interface KonbiniRoomInstance extends RoomInstance{readonly scene:KonbiniScene|null;readonly sig:string;readonly door:KonbiniDoor;readonly buildMs:number;readonly maxSliceMs:number;readonly slices:number}
export const konbiniRoomModule:RoomModule<KonbiniRoomCtx>={
 create({renderer,door}):KonbiniRoomInstance{
  let scene:KonbiniScene|null=null,buildMs=0,maxSliceMs=0,slices=0,sig='',checkedAt=0,staleNow=false;
  return {door,get scene(){return scene;},get buildMs(){return buildMs;},get sig(){return sig;},/* rooms-all probe: what the build was dressed with */get maxSliceMs(){return maxSliceMs;},get slices(){return slices;},
   async prepare(slice:RoomSlice){
    slice.progress(.1);await slice.step();
    // `&room_fail=1` (tests / the fallback check): the prepare fails, so the door falls back to the /konbini page as before
    try{if(new URLSearchParams(window.location.search).get('room_fail')==='1')throw new Error('room_fail test');}catch(e){if((e as Error).message==='room_fail test')throw e;}
    // rooms-all: the builder in pieces (lib/konbini/konbiniScene.ts buildKonbiniScene: shell, atlas, one fixture each, merge,
    // characters, state); one piece per slice, a real yield between them (no long task on the island). A cancel mid-build abandons it.
    sig=roomLookSig();// R4: the outfit + time of day this build is dressed with (stale() below)
    const it=buildKonbiniScene(renderer.domElement,door,{},{renderer});
    for(let i=0;;i++){const t0=performance.now();const r=it.next();const dt=performance.now()-t0;buildMs+=dt;maxSliceMs=Math.max(maxSliceMs,dt);slices++;
     if(r.done){scene=r.value;break;}
     slice.progress(.1+Math.min(.4,i*.02));
     try{await slice.step(true);}catch(e){try{it.return(undefined as never);}catch{/* half-built: nothing on the GPU yet */}throw e;}}
    slice.progress(.55);await slice.step();
    await scene.prepareGpu(roomPieces(slice));slice.progress(1);await slice.step();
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
