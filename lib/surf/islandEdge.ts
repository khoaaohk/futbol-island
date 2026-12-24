/**
 * SURF-ISLE, the owner's rule (Dec 24 2026): one walks up The Point by its stairs (south, west, east), tread by tread, and nowhere else; whoever leaves the deck
 * beside them jumps into the water. For a swimmer the deck and the upper treads are a wall (seasideCafe.ts asks `wall`); the lowest dry tread is
 * the way in. Pure (tests/surf-isle.cjs).
 */
import {POINT} from './islandArea';
import type {RoofJumpPlan} from '../town/rooftopJump';
import type {TravelMode} from '../town/travelModes';
/** The drawn treads (islandLook.ts "steps into the water"): the first .2 m off the deck, .3 m apart and .3 m down each; the fourth lies under water. */
export const TREAD={n:3,first:.05,run:.3,rise:.3,top:.13} as const;
const LONG=TREAD.first+TREAD.n*TREAD.run;
/** Middle and size of a stair, from the deck's middle; along = the way down. */
export const STAIRS=[{id:'south',x:6,z:POINT.d/2+LONG/2,w:3,d:LONG},{id:'west',x:-POINT.w/2-LONG/2,z:2,w:LONG,d:2.4},{id:'east',x:POINT.w/2+LONG/2,z:1,w:LONG,d:2.4}] as const;
type P={x:number;z:number};
/** Which tread (0 = the top one) of a stair is at x, z; -1 = none. */
export function treadAt(x:number,z:number){const u=x-POINT.x,v=z-POINT.z;for(const s of STAIRS)if(Math.abs(u-s.x)<=s.w/2&&Math.abs(v-s.z)<=s.d/2){const out=s.id==='south'?v-POINT.d/2:Math.abs(u)-POINT.w/2;return Math.max(0,Math.min(TREAD.n-1,Math.floor((out-TREAD.first)/TREAD.run)));}return -1;}
export const treadY=(n:number)=>POINT.y-TREAD.top-n*TREAD.rise;
const onDeck=(x:number,z:number,pad=0)=>Math.abs(x-POINT.x)<=POINT.w/2+pad&&Math.abs(z-POINT.z)<=POINT.d/2+pad;
/** The jump off the side: over the band of tyres, into water a metre and a half out. */
export function edgeJump(p:P,v:P,mode:TravelMode,h:number):RoofJumpPlan|null{if(mode==='jetpack')return null;
 const u=p.x-POINT.x,w=p.z-POINT.z,ox=Math.abs(u)-POINT.w/2,oz=Math.abs(w)-POINT.d/2,nx=ox>=oz?Math.sign(u):0,nz=ox>=oz?0:Math.sign(w);let dx=v.x,dz=v.z;const sp=Math.hypot(dx,dz);
 // out from the side one leaves, a little the way one was going
 if(sp>.1){dx=nx+dx/sp*.6;dz=nz+dz/sp*.6;}else{dx=nx;dz=nz;}const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;const far=1.3+Math.min(sp,6)*.12;
 return{kind:'launch',fromX:p.x,fromZ:p.z,toX:p.x+dx*far,toZ:p.z+dz*far,h0:h,h1:.05,apex:.5,duration:.52,dirX:dx,dirZ:dz,speed:Math.max(sp,1.6),gap:far,drop:h,mode};}
export function createEdge(){let wet=false;
 return{/** The player's place, every frame: in the water by the deck? */at(x:number,z:number,swims:boolean){wet=swims&&!onDeck(x,z)&&treadAt(x,z)<0;},
  /** A wall to the swimmer: the deck with half a body, and the treads above the lowest. */
  wall:(x:number,z:number)=>{if(!wet||!onDeck(x,z,1.2))return false;const t=treadAt(x,z);return t>=0?t<TREAD.n-1:onDeck(x,z,.3);},
  /** The step just made ended beside the deck and off the stairs, from a height: jump. */
  off:(p:P,v:P,mode:TravelMode,h:number)=>onDeck(p.x,p.z,1.6)&&!onDeck(p.x,p.z)&&treadAt(p.x,p.z)<0&&h>.2&&h<1.2?edgeJump(p,v,mode,h):null};}
