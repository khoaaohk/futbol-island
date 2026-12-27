import type * as T from 'three';
import {createArcadeRoomSceneSliced,type ArcadeRoomScene} from '@/lib/arcade/arcadeRoomScene';
import type {RoomInstance,RoomModule,RoomSlice} from './roomHost';
import {roomLookSig} from './roomStale';import {conductor} from '../conductor';import {finishRoom} from './roomEnd';
import {lagOn} from '@/lib/lagSwitches';import {fv3On} from '@/lib/graphics/firstVisit3';
import {beacon} from '@/lib/loadBeacon';import {firstUse6Line} from './roomFirstUse6';import {lagLevel} from '@/lib/lagSwitches';
const welcome6=()=>lagOn('welcomeprep')&&lagLevel('welcomeprep')!>'5';/* =6, y3 =7 */
import {roomSliceStep,roomSliceBeacon,roomSliceWorst,roomSliceProgs} from './roomSlice';import {roomSliceFineOn,roomSliceFineLines,type RfResult} from './roomSliceFine';import {roomSliceBusy} from './roomSliceBusy';
/**
 * Rooms R5: the Arcade ROOM as an in-page room module (lib/rooms/roomHost.ts). The SAME scene code as the /arcade page
 * (lib/arcade/arcadeRoomScene.ts: createArcadeRoomScene runs the build generator in one go; createArcadeRoomSceneSliced runs it with the
 * host's idle slices between its parts), given the island's renderer: it draws into the island canvas, builds once per prepare and is
 * kept between visits (activate / deactivate), so a second entry is a swap. Own chunk (dynamic import from lib/rooms/rooms.ts).
 * The arcade GAMES keep their page (/arcade?game=<id>): a cabinet's Play navigates there, as from the /arcade page.
 * A plugin of the one RoomLayer (components/rooms/arcadePlugin.tsx); stale() = the outfit / time-of-day refresh (lib/rooms/roomStale.ts).
 */
export type ArcadeRoomCtx={renderer:T.WebGLRenderer};
export interface ArcadeRoomInstance extends RoomInstance{readonly scene:ArcadeRoomScene|null;readonly buildMs:number;readonly slices:number;readonly longestSliceMs:number;readonly parts:readonly number[];readonly renderer:T.WebGLRenderer}
export const arcadeRoomModule:RoomModule<ArcadeRoomCtx>={
 create({renderer}):ArcadeRoomInstance{
  let scene:ArcadeRoomScene|null=null,buildMs=0,longest=0,dead=false,sig='',checkedAt=0,staleNow=false;const parts:number[]=[];
  return {renderer,get scene(){return scene;},get buildMs(){return buildMs;},get slices(){return parts.length;},get longestSliceMs(){return longest;},get parts(){return parts;},
   async prepare(slice:RoomSlice){
    slice.progress(.05);sig=roomLookSig();/* what the build dresses the player + light with */await slice.step();
    // `&room_fail=1` (tests / the fallback check): the prepare fails, so the door falls back to the /arcade page as before
    try{if(new URLSearchParams(window.location.search).get('room_fail')==='1')throw new Error('room_fail test');}catch(e){if((e as Error).message==='room_fail test')throw e;}
    // The build in parts (the scene's `yield`s): the host's step() between them; each part is timed (longest = the slice budget check).
    const total=26;
    const built=await createArcadeRoomSceneSliced(renderer.domElement,{renderer},async()=>{slice.progress(.05+.6*Math.min(1,parts.length/total));await slice.step(true);/* one build part per idle slice (rooms-museum step(force)) */},()=>dead,
     ms=>{parts.push(+ms.toFixed(1));buildMs+=ms;longest=Math.max(longest,ms);},finishRoom);
    if(!built)throw new Error('arcade build cancelled');
    scene=built;slice.progress(.7);await slice.step();
    // roomslice (DARK &lag_roomslice=1, lib/rooms/roomSlice.ts): the GPU warm in slices, one per calm frame; beacon `rs:` before room:ready
    // calm-start (Dec 26 2026): on with the conductor (roomPieces.ts says why); the Arcade keeps its own ports: the comic look's target, the glass alone
    await scene.prepareGpu(conductor.on||lagOn('roomslice')||fv3On('room')/* fv3-pre2: fv3's room part after frame 0 = the roomslice path */?{step:roomSliceStep(()=>!!slice.urgent,()=>slice.step(true),roomSliceBusy/* roomtex: not while flying */),done:r=>{beacon(roomSliceBeacon(r));const wl=roomSliceWorst(r);if(wl)beacon(wl);},progs:roomSliceProgs(window.location.search),urgent:()=>!!slice.urgent,progress:f=>slice.progress(.7+.3*f)/* roomslice3: the door ring moves while slicing */,...(roomSliceFineOn(window.location.search)?{fine:(r:RfResult)=>{for(const l of roomSliceFineLines(r))beacon(l);}}/* phone-prep (DARK &rs_fine=1): count-sized slices, per-slice counts */:{})}:undefined,welcome6()?{urgent:()=>!!slice.urgent,done:r=>beacon(firstUse6Line(r))}/* welcome6 (DARK &lag_welcomeprep=6): lib/rooms/roomFirstUse6.ts */:undefined);slice.progress(1);await slice.step();
   },
   enter(){scene?.activate();},
   render(){scene?.renderNow();},
   leave(){scene?.deactivate();},
   dispose(){dead=true;scene?.dispose();scene=null;},
   bytes(){return scene?.gpuBytes()??0;},
   /** The outfit / time of day the prepared room was dressed with changed (lib/rooms/roomStale.ts): RoomLayer prepares it again. */
   stale(){const t=performance.now();if(t-checkedAt<500)return staleNow;checkedAt=t;staleNow=!!sig&&roomLookSig()!==sig;return staleNow;},
  };
 },
};
