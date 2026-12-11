// stadium-S1b: the new bowl's flight rules (lazy chunk). Numbers pinned against layout.ts by tests/stadium2-flight.cjs.
import {STADIUM} from '../westParkLayout';
import type {FlightSolid,FlightSolidKind} from '../stadiumFlight';
import {setStadium2Flight} from '../stadium2Lazy';
// stadium-S1c: NOT imported from stadiumFlight.ts (a lazy-chunk import pulled it out of Town's module scope: +0.5 KB gzip first-frame JS).
// = stadiumFlight.ts FLIGHT_BODY (tests/stadium2-flight.cjs flies with that one: a mismatch fails its clearances).
const FLIGHT_BODY={r:.6,h:1.8} as const;
import {addFlightTall} from '../summitIsle';
// stadium-S1b (lag_stadium2; owner Dec 10: "fly higher near the stadium or else we run into it"). The new bowl (stadium2/layout.ts, a
// lazy chunk: these few numbers are pinned against it by tests/stadium2-flight.cjs) is 26-28 m tall over the 4.2 m terrace, today's
// cruise is 28 m: (1) the jetpack lift (summitIsle.ts addFlightTall) holds the feet S2_FLIGHT.clear m over the truss tops above the
// stands and eases down a cone over the open roof hole (so a flyer can drop in onto the pitch and climb out without meeting the roof
// edge); (2) the bumps below are the new stands' masses, roof and overhang (not the old bowl's pieces).
export const S2_FLIGHT={base:4.2,
 ew:{inner:40,lowerBack:54,upperFront:48,roofFront:44,wall:82.5,span:56},ns:{inner:57.5,lowerBack:71.5,upperFront:65.5,roofFront:61.5,wall:102.5,span:38},
 lowerTop:7,soffit:10,outerTop:22.6,roofUnder:25.4,roofTop:26.6,trussTop:28,clear:6,cone:.25,ramp:110,rampGrade:.1} as const;
/** The feet height the flight holds at (x, z) over the new bowl (-Infinity off its footprint). */
export function s2FlightNeed(x:number,z:number){const F=S2_FLIGHT,dx=Math.abs(x-STADIUM.x),dz=Math.abs(z-STADIUM.z),m=FLIGHT_BODY.r+2;
 const top=F.base+F.trussTop+F.clear,ox=Math.max(0,dx-F.ew.wall-m),oz=Math.max(0,dz-F.ns.wall-m),o=Math.hypot(ox,oz);
 if(o>0)return o>F.ramp?-Infinity:top-F.rampGrade*o;// the approach ramp: already climbing before the outer wall
 if(dx<F.ew.roofFront&&dz<F.ns.roofFront)return top-F.cone*Math.min(F.ew.roofFront-dx,F.ns.roofFront-dz);
 return top;}
export function s2Solids():FlightSolid[]{const F=S2_FLIGHT,out:FlightSolid[]=[],B=F.base;
 const add=(kind:FlightSolidKind,x0:number,x1:number,z0:number,z1:number,y0:number,y1:number)=>{const hw=(x1-x0)/2,hd=(z1-z0)/2;
  out.push({kind,x:STADIUM.x+(x0+x1)/2,z:STADIUM.z+(z0+z1)/2,hw,hd,c:1,s:0,y0,y1,round:false,flag:-1,reach:Math.hypot(hw,hd)});};
 for(const [ax,D] of [['x',F.ew],['z',F.ns]] as const)for(const sg of [-1,1]){
  const band=(d0:number,d1:number,y0:number,y1:number,kind:FlightSolidKind)=>{const a=sg>0?[d0,d1]:[-d1,-d0];
   if(ax==='x')add(kind,a[0],a[1],-D.span,D.span,y0,y1);else add(kind,-D.span,D.span,a[0],a[1],y0,y1);};
  band(D.inner,D.lowerBack,B,B+F.lowerTop,'stand');// the lower deck (its rows are not landing floors in S1b: no walk surface)
  band(D.lowerBack,D.wall,B,B+F.roofUnder,'stand');// mid concourse, upper deck, outer block
  band(D.upperFront,D.lowerBack,B+F.soffit,B+F.roofUnder,'stand');// the upper deck hanging over the lower one
  band(D.roofFront,D.wall,B+F.roofUnder,B+F.trussTop,'roof');}// roof slab + trusses
 return out;}
/** Under the new roof (between its front edge and the back wall) a flyer that is below it stays below the underside. */
const S2_CEILING=S2_FLIGHT.base+S2_FLIGHT.roofUnder-FLIGHT_BODY.h-.15,S2_SOFFIT=S2_FLIGHT.base+S2_FLIGHT.soffit-FLIGHT_BODY.h-.15;
export function s2Ceiling(x:number,z:number,was:number){if(was>S2_CEILING+.05)return Infinity;const F=S2_FLIGHT,R=FLIGHT_BODY.r,dx=Math.abs(x-STADIUM.x),dz=Math.abs(z-STADIUM.z);
 if(dx>F.ew.wall+R||dz>F.ns.wall+R)return Infinity;
 /* stadium-decks: under the upper deck (its soffit over the lower deck's back rows and the walkable mid concourse) a flyer below it stays
    below it: a take-off from the mid concourse is pushed out of the stand's mass to the bowl side and flies out under the overhang
    (tests/stadium2-flight.cjs); the upper aisle stands above the soffit (its take-off is pushed out over the pitch, under the roof) */
 if(was<=S2_SOFFIT+.05&&(dx>F.ew.upperFront-R&&dz<F.ew.span+R||dz>F.ns.upperFront-R&&dx<F.ns.span+R))return S2_SOFFIT;
 if(dx<F.ew.roofFront-R&&dz<F.ns.roofFront-R)return Infinity;
 const ewRoof=dx>F.ew.roofFront-R&&dz<F.ew.span+R,nsRoof=dz>F.ns.roofFront-R&&dx<F.ns.span+R;return ewRoof||nsRoof?S2_CEILING:Infinity;}
let installed=false;
/** world.ts calls this when the new bowl is mounted: the bumps, the ceiling and the lift envelope go live together. */
export function installStadium2Flight(){if(installed)return;installed=true;setStadium2Flight({solids:s2Solids,ceiling:s2Ceiling});
 const F=S2_FLIGHT,m=F.ramp+5;addFlightTall({minX:STADIUM.x-F.ew.wall-m,maxX:STADIUM.x+F.ew.wall+m,minZ:STADIUM.z-F.ns.wall-m,maxZ:STADIUM.z+F.ns.wall+m,need:s2FlightNeed});}
