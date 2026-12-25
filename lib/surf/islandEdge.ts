/**
 * SURF-ISLE, the owner's rule (Dec 24 2026): one walks up The Point by its stairs (south, west, east), tread by tread, and nowhere else; whoever leaves the deck
 * beside them jumps into the water. For a swimmer the deck and the upper treads are a wall (seasideCafe.ts asks `wall`); the lowest treads are
 * the way in. Dec 25 2026 (owner: "a little jumpy ... going through the steps and not walking on top"): thirteen low treads, down to where one
 * swims, and the feet go along the line over the treads' front edges: never under a tread, never a jump, and into the water without a drop. Pure (tests/surf-isle.cjs).
 */
import {POINT} from './islandArea';
import type {RoofJumpPlan} from '../town/rooftopJump';
import type {TravelMode} from '../town/travelModes';
/** The drawn treads (islandLook.ts "steps into the water"): the first .05 m off the deck, .25 m deep and .16 m down each. */
export const TREAD={n:13,first:.05,run:.25,rise:.16} as const;
/** The feet of one who swims (waterDepth.ts SWIM_ROOT_Y): the walk ends exactly there, .17 m past the last tread. */
export const FOOT_END=-1.43,GRADE=TREAD.rise/TREAD.run,LONG=TREAD.first+(POINT.y-FOOT_END)/GRADE;
/** Middle and size of a stair, from the deck's middle; along = the way down. */
export const STAIRS=[{id:'south',x:6,z:POINT.d/2+LONG/2,w:3,d:LONG},{id:'west',x:-POINT.w/2-LONG/2,z:2,w:LONG,d:2.4},{id:'east',x:POINT.w/2+LONG/2,z:1,w:LONG,d:2.4}] as const;
type P={x:number;z:number};
/** Which tread (0 = the top one) of a stair is at x, z; -1 = none. */
export function treadAt(x:number,z:number){const u=x-POINT.x,v=z-POINT.z;for(const s of STAIRS)if(Math.abs(u-s.x)<=s.w/2&&Math.abs(v-s.z)<=s.d/2){const out=s.id==='south'?v-POINT.d/2:Math.abs(u)-POINT.w/2;return Math.max(0,Math.min(TREAD.n-1,Math.floor((out-TREAD.first)/TREAD.run)));}return -1;}
/** How far (m) x, z is down a stair from the deck's edge; -1 = on none. */
export function stairOut(x:number,z:number){const u=x-POINT.x,v=z-POINT.z;for(const s of STAIRS)if(Math.abs(u-s.x)<=s.w/2&&Math.abs(v-s.z)<=s.d/2)return Math.max(0,s.id==='south'?v-POINT.d/2:Math.abs(u)-POINT.w/2);return -1;}
/** The feet there: over the front edges of the treads. */
export const stairY=(x:number,z:number)=>Math.max(FOOT_END,POINT.y-Math.max(0,stairOut(x,z)-TREAD.first)*GRADE);
/** A swimmer gets on from the end or beside the last three treads. */
const WAY_IN=TREAD.first+(TREAD.n-3)*TREAD.run;
/** The top of a drawn tread. */
export const treadY=(n:number)=>POINT.y-(n+1)*TREAD.rise;
const onDeck=(x:number,z:number,pad=0)=>Math.abs(x-POINT.x)<=POINT.w/2+pad&&Math.abs(z-POINT.z)<=POINT.d/2+pad;
/** The jump off the side: over the band of tyres, into water a metre and a half out. */
export function edgeJump(p:P,v:P,mode:TravelMode,h:number):RoofJumpPlan|null{if(mode==='jetpack')return null;
 const u=p.x-POINT.x,w=p.z-POINT.z,ox=Math.abs(u)-POINT.w/2,oz=Math.abs(w)-POINT.d/2,nx=ox>=oz?Math.sign(u):0,nz=ox>=oz?0:Math.sign(w);let dx=v.x,dz=v.z;const sp=Math.hypot(dx,dz);
 // out from the side one leaves, a little the way one was going
 if(sp>.1){dx=nx+dx/sp*.6;dz=nz+dz/sp*.6;}else{dx=nx;dz=nz;}let l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;const far=2.1+Math.min(sp,6)*.14;
 if(stairOut(p.x+dx*far,p.z+dz*far)>=0||stairOut(p.x+dx*far*.6,p.z+dz*far*.6)>=0){dx=nx;dz=nz;l=1;}// not onto a stair: straight out beside it

 return{kind:'launch',fromX:p.x,fromZ:p.z,toX:p.x+dx*far,toZ:p.z+dz*far,h0:h,h1:-.2,apex:.42,duration:.6,dirX:dx,dirZ:dz,speed:Math.max(sp,1.6),gap:far,drop:h,mode};}
export function createEdge(){let wet=false;
 return{/** The player's place, every frame: in the water by the deck? */at(x:number,z:number,swims:boolean){wet=swims&&!onDeck(x,z)&&treadAt(x,z)<0;},
  /** A wall to the swimmer: the deck with half a body, and the treads above the lowest. */
  wall:(x:number,z:number)=>{if(!wet||!onDeck(x,z,LONG))return false;const o=stairOut(x,z);return o>=0?o<WAY_IN:onDeck(x,z,.3);},
  /** The step just made ended beside the deck and off the stairs, from a height: jump. */
  off:(p:P,v:P,mode:TravelMode,h:number)=>onDeck(p.x,p.z,1.6)&&!onDeck(p.x,p.z)&&treadAt(p.x,p.z)<0&&h>.2&&h<1.2?edgeJump(p,v,mode,h):null};}
