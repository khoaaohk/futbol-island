// Which way an island bench faces (benches job, Dec 6 2026; audit _recovery-nov20/PROPS-AUDIT-DEC6.md part 2).
// Owner: "make sure the benches are facing the right direction, for example benches should be facing towards the fields" and "make sure
// they are not facing trees and awkwardly placed". Before this, world.ts's bench(x, z) had no direction, so every island bench faced south.
//
// Convention (same as the comic dress rows and three.js rotation.y): a bench with yaw y has its seat looking along (sin y, cos y);
// yaw 0 = the sitter looks south (+z), π = north, π/2 = east, -π/2 = west. The backrest is on the other side.
//
// Every bench call states its facing (no default): 'auto' runs the rule below on the bench's FINAL world position; anything else is an
// override (a compass point, a point to look at, or a yaw in radians) for places the rule picks badly or has no data for (a sea view,
// a path it sits along, a plaza row). The rule, first match wins:
//   1. a pitch / court it sits beside (nearest touchline point within 40 m): look at that nearest point;
//   2. water within 40 m (the Lily Pond): look at the water's centre;
//   3. a plaza centre within 25 m: look at it.
// No match = an error in the build log and the bench keeps facing south: tests/bench-facing.cjs fails on any such bench.
import {LIVE_VENUES} from './venues';
import {PARK_POND} from './westParkLayout';

export type Compass='N'|'S'|'E'|'W'|'NE'|'NW'|'SE'|'SW';
export type BenchFace='auto'|Compass|{toward:readonly [number,number]}|{yaw:number};

const COMPASS:Record<Compass,number>={S:0,N:Math.PI,E:Math.PI/2,W:-Math.PI/2,SE:Math.PI/4,SW:-Math.PI/4,NE:3*Math.PI/4,NW:-3*Math.PI/4};

/** Pitches and courts as world rectangles (centre, x extent w, z extent d). */
export const BENCH_PITCHES:readonly {name:string;x:number;z:number;w:number;d:number}[]=[
 ...LIVE_VENUES.map(v=>{const q=Math.abs(Math.sin(v.yaw??0))>.5;return {name:v.id,x:v.x,z:v.z,w:q?v.length:v.width,d:q?v.width:v.length};}),
 {name:'volleyball court',x:72,z:198,w:24,d:16},
 {name:'street court',x:86,z:-59,w:20,d:12},
];
export const BENCH_WATER:readonly {name:string;x:number;z:number}[]=[{name:'Lily Pond',x:PARK_POND.x,z:PARK_POND.z}];
/** The town square's centre (its fountain is at 82.5, -36): the square's benches look at it. */
export const BENCH_SQUARE=[86,-36] as const;
export const BENCH_PLAZAS:readonly {name:string;x:number;z:number}[]=[{name:'town square',x:BENCH_SQUARE[0],z:BENCH_SQUARE[1]}];

const toward=(x:number,z:number,tx:number,tz:number)=>Math.atan2(tx-x,tz-z);

/** The rule's pick for a bench at world (x, z): the yaw and what it looks at, or null (no point of interest near). */
export function benchRule(x:number,z:number):{yaw:number;target:string}|null{
 let best:{d:number;yaw:number;target:string}|null=null;
 for(const p of BENCH_PITCHES){const px=Math.min(Math.max(x,p.x-p.w/2),p.x+p.w/2),pz=Math.min(Math.max(z,p.z-p.d/2),p.z+p.d/2),d=Math.hypot(px-x,pz-z);
  if(d>0&&d<=40&&(!best||d<best.d))best={d,yaw:toward(x,z,px,pz),target:p.name};}
 if(best)return best;
 for(const w of BENCH_WATER){const d=Math.hypot(w.x-x,w.z-z);if(d<=40&&(!best||d<best.d))best={d,yaw:toward(x,z,w.x,w.z),target:w.name};}
 if(best)return best;
 for(const p of BENCH_PLAZAS){const d=Math.hypot(p.x-x,p.z-z);if(d<=25&&(!best||d<best.d))best={d,yaw:toward(x,z,p.x,p.z),target:p.name};}
 return best;
}

/** Benches 'auto' could not place (the build logs them; tests/bench-facing.cjs requires none). */
export const BENCH_AUTO_MISSES:{x:number;z:number}[]=[];

/** A bench's yaw at its FINAL world position (x, z). */
export function benchYaw(x:number,z:number,face:BenchFace):number{
 if(face==='auto'){const r=benchRule(x,z);if(r)return r.yaw;BENCH_AUTO_MISSES.push({x,z});console.error('[benchFacing] no point of interest near the bench at',x,z);return 0;}
 if(typeof face==='string')return COMPASS[face];
 if('toward' in face)return toward(x,z,face.toward[0],face.toward[1]);
 return face.yaw;
}

/** Where a seated townsperson sits on a bench (x, z, yaw): 5 cm forward of the bench centre, looking where the bench looks. */
export function benchSeat(x:number,z:number,yaw:number){return {x:x+.05*Math.sin(yaw),z:z+.05*Math.cos(yaw),yaw};}
