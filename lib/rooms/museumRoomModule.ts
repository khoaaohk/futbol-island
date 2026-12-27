import type * as T from 'three';
import {buildMuseumScene,type MuseumScene} from '@/lib/museum/museumScene';
import {EXHIBITS,exhibitState} from '@/lib/endgame/museum';
import {certificateIds,type CertificateId} from '@/lib/endgame/certificate';
import {readGraduations} from '@/lib/endgame/graduationStore';
import {readMuseumCounts} from '@/lib/museum/useMuseumCounts';
import {roomLookSig} from './roomStale';import {roomPieces} from './roomPieces';
import type {RoomInstance,RoomModule,RoomSlice} from './roomHost';
/**
 * Rooms R4: the History Museum as an in-page room module (lib/rooms/roomHost.ts). The SAME scene code as the /museum page
 * (lib/museum/museumScene.ts: createMuseumScene runs buildMuseumScene straight through), given the island's renderer: it draws into
 * the island canvas, builds once per prepare in idle slices (one generator piece per slice: the page's single block split at its
 * section boundaries) and is kept between visits (activate / deactivate), so a second entry is a swap. The cases are frozen open or
 * covered at prepare from the same stores the page reads (readMuseumCounts); a change there, in the outfit or the time of day makes
 * the prepared hall `stale()` and RoomLayer prepares it again. Own chunk (dynamic import from lib/rooms/rooms.ts).
 */
export type MuseumRoomCtx={renderer:T.WebGLRenderer};
export interface MuseumRoomInstance extends RoomInstance{readonly scene:MuseumScene|null;readonly sig:string;readonly open:Readonly<Record<string,boolean>>;readonly earned:readonly CertificateId[];
 /** Sum of the build's synchronous pieces (ms), the longest single piece (ms), how many pieces, each piece (ms). */readonly buildMs:number;readonly maxSliceMs:number;readonly slices:number;readonly pieceMs:readonly number[]}
/** Which cases are open now (the page's `frozen.open` rule, outside React). */
export function museumOpenNow():Record<string,boolean>{const c=readMuseumCounts();return Object.fromEntries(EXHIBITS.map(e=>[e.id,exhibitState(e,c).open]));}
const openKey=(o:Readonly<Record<string,boolean>>)=>EXHIBITS.map(e=>o[e.id]?1:0).join('');
export const museumRoomModule:RoomModule<MuseumRoomCtx>={
 create({renderer}):MuseumRoomInstance{
  let scene:MuseumScene|null=null,open:Record<string,boolean>={},earned:CertificateId[]=[],sig='',buildMs=0,maxSliceMs=0,slices=0,checkedAt=0,staleNow=false;const pieceMs:number[]=[];
  return {get scene(){return scene;},get open(){return open;},get earned(){return earned;},get buildMs(){return buildMs;},get sig(){return sig;},/* rooms-all probe: what the build was dressed with */get maxSliceMs(){return maxSliceMs;},get slices(){return slices;},pieceMs,
   async prepare(slice:RoomSlice){
    slice.progress(.05);await slice.step();
    // `&room_fail=1` (tests / the fallback check): the prepare fails, so the door falls back to the /museum page as before
    try{if(new URLSearchParams(window.location.search).get('room_fail')==='1')throw new Error('room_fail test');}catch(e){if((e as Error).message==='room_fail test')throw e;}
    open=museumOpenNow();earned=certificateIds(readGraduations());sig=roomLookSig(openKey(open));
    const it=buildMuseumScene(renderer.domElement,{open},{},{renderer});
    // One generator piece per slice (each `yield` in the builder), a real yield between pieces: no long task on the island.
    for(let i=0;;i++){const t0=performance.now();let r:IteratorResult<undefined,MuseumScene>;
     r=it.next();
     const dt=performance.now()-t0;buildMs+=dt;maxSliceMs=Math.max(maxSliceMs,dt);slices++;pieceMs.push(Math.round(dt*10)/10);
     if(r.done){scene=r.value;break;}
     slice.progress(.05+Math.min(.5,i*.03));
     try{await slice.step(true);}catch(e){try{it.return(undefined as never);}catch{/* half-built: nothing on the GPU yet */}throw e;}}
    const built=scene as MuseumScene|null;if(!built)throw new Error('museum build');
    slice.progress(.6);await slice.step(true);
    await built.prepareGpu(roomPieces(slice));slice.progress(1);await slice.step();
   },
   enter(){scene?.activate();},
   render(){scene?.renderNow();},
   leave(){scene?.deactivate();},
   dispose(){scene?.dispose();scene=null;},
   bytes(){return scene?.gpuBytes()??0;},
   // At most one read every 0.5 s (localStorage + JSON reads).
   stale(){const t=performance.now();if(t-checkedAt<500)return staleNow;checkedAt=t;staleNow=!!sig&&roomLookSig(openKey(museumOpenNow()))!==sig;return staleNow;},
  };
 },
};
