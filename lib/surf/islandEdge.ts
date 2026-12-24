/**
 * SURF-ISLE (Dec 23 2026): out of the water onto The Point, anywhere along its side. The game steps up 0.35 m at most and the deck is 0.76 m high:
 * for somebody who comes FROM the water the outer half metre is low and rises to the deck, so a swimmer hauls themselves up by swimming on.
 * Whoever stands on the deck has a flat floor to the very edge. Pure (tests/surf-isle.cjs).
 */
import {POINT} from './islandArea';
const BAND=.5,LOW=.3;
export function createEdge(){let out=false;
 /** m inside the deck's edge (negative = beside it). */
 const inset=(x:number,z:number)=>Math.min(POINT.w/2-Math.abs(x-POINT.x),POINT.d/2-Math.abs(z-POINT.z));
 return{/** The player's place, every frame. */at(x:number,z:number){const e=inset(x,z);if(e<0)out=e>-4;else if(e>BAND+.05)out=false;},
  height:(x:number,z:number)=>out?Math.min(POINT.y,LOW+Math.max(0,inset(x,z))*(POINT.y-LOW)/BAND):POINT.y};}
