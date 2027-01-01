import type * as T from 'three';
import type {RoomInstance,RoomModule,RoomSlice} from '../roomHost';
import {roomLookSig} from '../roomStale';import {roomPieces} from '../roomPieces';import {finishRoom} from '../roomEnd';
import {homeBody,type HomeScene} from './homeScene';
import type {HomeStart} from './homeLayout';
/** Nando's home as a module of the page's ONE room host (lib/rooms/roomHost.ts; the stadium shops' module is the pattern). Own chunk: nothing of it is parsed before one stands near his door. */
export type HomeCtx={renderer:T.WebGLRenderer;start:HomeStart};
export interface HomeInstance extends RoomInstance{readonly scene:HomeScene|null;readonly buildMs:number;readonly slices:number;readonly maxSliceMs:number}
export const homeRoomModule:RoomModule<HomeCtx>={
 create({renderer,start}):HomeInstance{
  let scene:HomeScene|null=null,buildMs=0,slices=0,maxSliceMs=0,sig='',checkedAt=0,staleNow=false,dead=false;
  return {get scene(){return scene;},get buildMs(){return buildMs;},get slices(){return slices;},get maxSliceMs(){return maxSliceMs;},
   async prepare(slice:RoomSlice){
    slice.progress(.04);sig=roomLookSig();const it=homeBody(renderer.domElement,renderer,start);
    for(let i=0;;i++){const t0=performance.now(),r=it.next(),d=performance.now()-t0;buildMs+=d;maxSliceMs=Math.max(maxSliceMs,d);slices++;if(r.done){scene=r.value;break;}
     slice.progress(.05+Math.min(.65,i*.014));try{await slice.step(true);}catch(e){/* called off half-built: run it out, so dispose() frees what was made */finishRoom(it);throw e;}}
    if(dead){scene.dispose();scene=null;throw new Error('home disposed');}
    slice.progress(.75);await slice.step(true);await scene.prepareGpu(()=>slice.step(true),roomPieces(slice));slice.progress(1);await slice.step();},
   enter(){scene?.activate();},render(){scene?.renderNow();},leave(){scene?.deactivate();},dispose(){dead=true;scene?.dispose();scene=null;},bytes(){return scene?.gpuBytes()??0;},
   stale(){const t=performance.now();if(t-checkedAt<500)return staleNow;checkedAt=t;staleNow=!!sig&&roomLookSig()!==sig;return staleNow;}};}};
