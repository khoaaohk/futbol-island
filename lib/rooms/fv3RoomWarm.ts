import type * as T from 'three';
import type {RoomSlice} from './roomHost';
import {RoomCancelled} from './roomHost';
import {FV3_ROOM_CAP_MS} from '../graphics/firstVisit3';
/**
 * lag_fv3 room (Dec 7 2026, _recovery-nov20/FIRSTVISIT3-DEC7.md; lib/graphics/firstVisit3.ts): the Arcade room's own preparation (its
 * module + prepareGpu: the room's lights, look target and draw, so the glass / arcade-dress pipelines are the room's own) run ONCE behind
 * the loading card, after the last prime slice and before frame 0 (Town holds the card while this runs). The same build + prepare as
 * lib/rooms/titleRoomWarm.ts (which only runs on a long title); lag_roomkeep keeps every program it links, so the proximity / door
 * preparation on the walk finds them linked and first-drawn. Stepped once per animation frame (the card is up: rAF is fine here) with a
 * per-step budget; cancelled at FV3_ROOM_CAP_MS (what is linked by then stays). Disposed at the end (its ~16 MB GPU freed).
 */
export const FV3_ROOM_STEP_MS=12;
export async function fv3RoomWarm(renderer:T.WebGLRenderer,gone:()=>boolean,beacon:(s:string)=>void):Promise<void>{
 const t0=performance.now(),before=renderer.info.programs?.length??0;let start=t0,how='ok';
 const stop=()=>gone()||performance.now()-t0>FV3_ROOM_CAP_MS;
 const frame=()=>new Promise<void>(res=>{requestAnimationFrame(()=>res());});
 const slice:RoomSlice={get cancelled(){return stop();},progress(){},urgent:true,
  async step(force?:boolean){if(stop())throw new RoomCancelled();if(!force&&performance.now()-start<FV3_ROOM_STEP_MS)return;await frame();if(stop())throw new RoomCancelled();start=performance.now();}};
 let inst:{prepare(s:RoomSlice):Promise<void>;dispose():void}|null=null;
 try{const m=await import('./arcadeRoomModule');if(stop())throw new RoomCancelled();inst=m.arcadeRoomModule.create({renderer});await inst.prepare(slice);}
 catch(e){how=e instanceof RoomCancelled?(gone()?'gone':'cap'):'fail';}
 finally{try{inst?.dispose();}catch{/* best effort */}
  beacon(`fv3:room ${how} ${Math.round(performance.now()-t0)} +${(renderer.info.programs?.length??0)-before}p`);}
}
