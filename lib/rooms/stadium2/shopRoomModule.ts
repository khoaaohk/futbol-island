import type * as T from 'three';
import type {RoomInstance,RoomModule,RoomSlice} from '../roomHost';
import {roomLookSig} from '../roomStale';import {roomPieces} from '../roomPieces';import {finishRoom} from '../roomEnd';
import {shopRoomLayout} from './shopRoomLayout';
import {STORE_CATALOG} from '@/lib/town/stadium2/storeCatalog';
import {atlasJobs,atlasCanvas,loadShopPictures} from './shopRoomAtlas';
import {shopRoomBody,type ShopRoomScene} from './shopRoomScene';
/**
 * stadium-shoprooms (Dec 11 2026): the stadium's two shops as in-page room modules of the page's ONE room host (lib/rooms/roomHost.ts),
 * the Kit Shop / Konbini module pattern. Own chunk (dynamic import from the plugin in lib/town/stadium2/mount.ts): nothing of it is
 * parsed at island load or while the player is elsewhere; the plugin registers a shop's door only once the player stands at that
 * shopfront, so the host prepares it there, in its idle slices (urgent once Enter is tapped), and releases it beyond 80 m / at the
 * other shop's door (one room held, the host's rule).
 * Prepare: the shop's MLS GO picture (fetch + off-thread decode) -> the shared atlas, one piece per slice -> the build generator, one
 * piece per slice -> the atlas upload -> programs (the Kit Shop's materials: linked already if the Kit Shop was visited) -> one warm draw.
 */
export type S2ShopRoomCtx={renderer:T.WebGLRenderer;store:string};
export interface S2ShopRoomInstance extends RoomInstance{readonly scene:ShopRoomScene|null;readonly store:string;readonly buildMs:number;readonly slices:number;readonly maxSliceMs:number;readonly sig:string}
export const s2ShopRoomModule:RoomModule<S2ShopRoomCtx>={
 create({renderer,store}):S2ShopRoomInstance{
  let scene:ShopRoomScene|null=null,buildMs=0,slices=0,maxSliceMs=0,sig='',checkedAt=0,staleNow=false,dead=false;
  const timed=(f:()=>void)=>{const t0=performance.now();f();const d=performance.now()-t0;buildMs+=d;maxSliceMs=Math.max(maxSliceMs,d);slices++;};
  return {store,get scene(){return scene;},get buildMs(){return buildMs;},get slices(){return slices;},get maxSliceMs(){return maxSliceMs;},get sig(){return sig;},
   async prepare(slice:RoomSlice){
    const L=shopRoomLayout(store),cat=STORE_CATALOG.stores.find(s=>s.id===store);if(!L||!cat)throw new Error('no shop room '+store);
    // `&room_fail=1` (tests / the fallback check): the prepare fails, so the door falls back to the item panel as before
    try{if(new URLSearchParams(window.location.search).get('room_fail')==='1')throw new Error('room_fail test');}catch(e){if((e as Error).message==='room_fail test')throw e;}
    slice.progress(.05);sig=roomLookSig();
    await loadShopPictures(L.brand);await slice.step(true);
    for(const job of atlasJobs(store,L.brand,cat.sign)){timed(job);slice.progress(.05+Math.min(.25,slices*.03));await slice.step(true);}
    const it=shopRoomBody(renderer.domElement,renderer,L,atlasCanvas()!);
    for(let i=0;;i++){let r!:IteratorResult<unknown,ShopRoomScene>;timed(()=>{r=it.next();});
     if(r.done){scene=r.value;break;}
     slice.progress(.3+Math.min(.4,i*.04));
     try{await slice.step(true);}catch(e){/* cancelled half-built: run out in turns, so dispose() frees what was made (../roomEnd.ts) */finishRoom(it);throw e;}}
    if(dead){scene.dispose();scene=null;throw new Error('shop room disposed');}
    slice.progress(.75);await slice.step(true);
    await scene.prepareGpu(()=>slice.step(true),roomPieces(slice));slice.progress(1);await slice.step();
   },
   enter(){scene?.activate();},
   render(){scene?.renderNow();},
   leave(){scene?.deactivate();},
   dispose(){dead=true;scene?.dispose();scene=null;},
   bytes(){return scene?.gpuBytes()??0;},
   stale(){const t=performance.now();if(t-checkedAt<500)return staleNow;checkedAt=t;staleNow=!!sig&&roomLookSig()!==sig;return staleNow;},
  };
 },
};
