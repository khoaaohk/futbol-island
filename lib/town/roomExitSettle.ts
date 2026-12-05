/** game-smalls (Dec 4 2026; _recovery-nov20/GAME-SMALLS-DEC4.md, CARD-OFFER-RESUME-DEC4.md): a card offer earned inside a room
 *  (arcade, museum, kit shop, konbini; e.g. "Play arcade games" completed) used to open in the SAME render as the room's Exit, so the
 *  dimmed picture behind it was the last room frame (cabinets + the ARCADE sign): it looked as if you were still inside. Now the offer
 *  stays blocked after ANY room closes until the island has drawn ROOM_SETTLE_FRAMES frames (the loop's own counter, renderStats.rendered)
 *  AND ROOM_SETTLE_MS have passed; ROOM_SETTLE_MAX_MS is a safety net (a loop that never draws, e.g. a hidden tab, never holds the offer
 *  forever). The offer itself is unchanged: modal, must be picked. */
import {useEffect,useState} from 'react';

export const ROOM_SETTLE_MS=800,ROOM_SETTLE_FRAMES=3,ROOM_SETTLE_MAX_MS=5000,ROOM_SETTLE_POLL_MS=50;
/** Pure rule: may the offer open now, `elapsedMs` after the room closed with `frames` island frames drawn since? */
export function roomSettleDone(elapsedMs:number,frames:number):boolean{
 return elapsedMs>=ROOM_SETTLE_MAX_MS||elapsedMs>=ROOM_SETTLE_MS&&frames>=ROOM_SETTLE_FRAMES;
}
/** True from the render in which `roomOpen` turns false (set DURING that render, so a child's effect in the same commit already sees
 *  it) until roomSettleDone. `frames` reads the island loop's rendered-frame counter. */
export function useRoomExitSettle(roomOpen:boolean,frames:()=>number):boolean{
 const [prev,setPrev]=useState(roomOpen),[settling,setSettling]=useState(false);
 let now=settling;
 if(prev!==roomOpen){setPrev(roomOpen);if(!roomOpen){setSettling(true);now=true;}}
 useEffect(()=>{if(!settling||roomOpen)return;const t0=performance.now(),f0=frames();
  const id=window.setInterval(()=>{if(roomSettleDone(performance.now()-t0,frames()-f0)){window.clearInterval(id);setSettling(false);}},ROOM_SETTLE_POLL_MS);
  return()=>window.clearInterval(id);},[settling,roomOpen,frames]);
 return now;
}
