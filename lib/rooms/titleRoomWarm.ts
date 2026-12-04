import type * as T from 'three';
import type {RoomSlice} from './roomHost';
import {RoomCancelled} from './roomHost';
/**
 * warm-miss part 2 (lag_warmmiss, Dec 3 2026; _recovery-nov20/WARM-MISS-DEC3.md PART 2): the Arcade ROOM's programs behind the TITLE.
 * Town's spawn is ~25 m from the Arcade door, so the room's proximity preparation starts ~1 s after game:interactive and links its ~22
 * programs (comic room look, tone mapping 0) then: the 13 Pro Max's 2.6 s "arriving at the Arcade cold" freeze. With the switch, once
 * the title's warm island is ready (its own compile + upload done), the room is built and prepared ONCE on the warm renderer in idle
 * slices (the same module + prepareGpu the door uses), then disposed. lag_roomkeep (default ON) keeps every program a preparation links,
 * so the proximity / door preparation after Play acquires them by key and links none. Play (the warm taken) cancels it at the next
 * slice (what is linked by then stays). Memory: the room's build while it runs (~16 MB GPU, freed at the dispose), title only.
 * Not needed: the background room warm after play (lib/rooms/roomWarm.ts) covers a cancelled one.
 */
let running=false,doneOnce=false;
export function titleRoomWarmState(){return {running,doneOnce};}
export function startTitleRoomWarm(renderer:T.WebGLRenderer,onTitle:()=>boolean,beacon:(s:string)=>void):boolean{
 if(running||doneOnce||typeof window==='undefined')return false;running=true;const t0=performance.now();
 const before=renderer.info.programs?.length??0;
 const idle=()=>new Promise<void>(res=>{const w=window as unknown as {requestIdleCallback?:(fn:()=>void,o:{timeout:number})=>number};if(w.requestIdleCallback)w.requestIdleCallback(()=>res(),{timeout:400});else setTimeout(res,40);});
 let start=performance.now();
 const slice:RoomSlice={get cancelled(){return !onTitle();},progress(){},async step(force?:boolean){if(!onTitle())throw new RoomCancelled();if(!force&&performance.now()-start<8)return;await idle();if(!onTitle())throw new RoomCancelled();start=performance.now();}};
 void (async()=>{let inst:{prepare(s:RoomSlice):Promise<void>;dispose():void}|null=null;let how='ok';
  try{const m=await import('./arcadeRoomModule');if(!onTitle())throw new RoomCancelled();inst=m.arcadeRoomModule.create({renderer});await inst.prepare(slice);}
  catch(e){how=e instanceof RoomCancelled?'cancel':'fail';}
  finally{try{inst?.dispose();}catch{/* best effort */}running=false;doneOnce=how==='ok';
   beacon(`room:titlewarm arcade ${how} ${Math.round(performance.now()-t0)}ms +${(renderer.info.programs?.length??0)-before}p`);}
 })();
 return true;
}
