/**
 * SURF-ISLE (Dec 23 2026): when the surf game's download starts. Pure (tests/surf-isle.cjs). Yes: over the open sea past the beach AND
 * going north at more than a swimmer's or walker's pace for half a second, or close to the deck however you came (map trip, parachute).
 * No: on the beach, along the coast, swimming off the sand, sailing south.
 */
import {POINT} from './islandArea';
export const TRIGGER={/** 20 m off North Beach. */z:-262,/** m/s to the north. */speed:6,hold:.5,/** the deck is this near (m) */near:120} as const;
export function createSurfTrigger(){let lx=NaN,lz=NaN,held=0;
 /** `dt` = seconds since the last call (about .25). */
 return(x:number,z:number,dt:number,land:boolean)=>{const v=(lz-z)/Math.max(dt,.001),jump=!(Math.hypot(x-lx,z-lz)<60);lx=x;lz=z;
  if(Math.hypot(x-POINT.x,z-POINT.z)<TRIGGER.near)return true;
  if(land||jump||z>TRIGGER.z||v<TRIGGER.speed){held=0;return false;}held+=dt;return held>=TRIGGER.hold;};}
