// stadium-S1b: the new bowl's flight rules (lazy chunk). Numbers pinned against layout.ts by tests/stadium2-flight.cjs.
import {STADIUM} from '../westParkLayout';
import type {FlightSolid,FlightSolidKind} from '../stadiumFlight';
import {setStadium2Flight} from '../stadium2Lazy';
// stadium-S1c: NOT imported from stadiumFlight.ts (a lazy-chunk import pulled it out of Town's module scope: +0.5 KB gzip first-frame JS).
// = stadiumFlight.ts FLIGHT_BODY (tests/stadium2-flight.cjs flies with that one: a mismatch fails its clearances).
const FLIGHT_BODY={r:.6,h:1.8} as const;
import {addFlightTall} from '../summitIsle';
import {s2Corners,cornerOf,cornerRing,cornerXZ,cornerDU,cornerWallU,inS2Bowl} from './layout';
import {s2StandsLandAt} from './standsWalk';
import {S2_MAST,S2_SCREEN} from './parts';
// stadium-S1b (lag_stadium2; owner Dec 10: "fly higher near the stadium or else we run into it"). stadium-shape (Dec 11, owner: "i don't
// think we need the roofs"): the roofs are gone, so (1) the jetpack lift (summitIsle.ts addFlightTall) holds the feet S2_FLIGHT.clear m over
// the RIM (the outer block's top, 0.9 m over the upper deck's back row) above the stands and eases down a cone over the whole open bowl
// (a flyer may drop in onto the pitch from any side and climb out); the big screen on the south rim and the four corner floodlight masts
// get their own hold; (2) the bumps are the stands' masses (straight + the four corner stands, facet by facet), the screen and the masts.
export const S2_FLIGHT={base:4.2,
 ew:{inner:40,lowerBack:54,upperFront:48,outerStart:64,wall:82.5,span:56},ns:{inner:57.5,lowerBack:71.5,upperFront:65.5,outerStart:81.5,wall:102.5,span:38},
 lowerTop:7,soffit:10,outerTop:22.6,clear:6,cone:.25,ramp:110,rampGrade:.1,rimKeep:5,
 /** the screen on the south rim (local z, half width, top over the ground) and the masts (local +-x, +-z, top, head half width) */
 screen:{z:S2_SCREEN.d,hw:11.4,top:36.7},mast:{x:S2_MAST.x,z:S2_MAST.z,top:32.7,head:3.4}} as const;
/** The feet height the flight holds at (x, z) over the new bowl (-Infinity off its footprint). */
export function s2FlightNeed(x:number,z:number){const F=S2_FLIGHT,dx=Math.abs(x-STADIUM.x),dz=Math.abs(z-STADIUM.z),m=FLIGHT_BODY.r+2;
 const top=F.base+F.outerTop+F.clear,ox=Math.max(0,dx-F.ew.wall-m),oz=Math.max(0,dz-F.ns.wall-m),o=Math.hypot(ox,oz);
 // the screen and the masts: their own hold near them (a flyer at the rim's hold would meet them)
 let extra=-Infinity;const sz=Math.abs(z-STADIUM.z-F.screen.z),sx=Math.abs(x-STADIUM.x)-F.screen.hw-m,sd=Math.hypot(Math.max(0,sx),Math.max(0,sz-m));// a ramp up to the screen's hold, like the bowl's own
 if(sd<F.ramp)extra=F.base+F.screen.top+F.clear-F.rampGrade*2*Math.max(0,sd-4);
 const md=Math.hypot(dx-F.mast.x,dz-F.mast.z)-F.mast.head-m;if(md<F.ramp)extra=Math.max(extra,F.base+F.mast.top+F.clear-F.rampGrade*2*Math.max(0,md-4));
 if(o>0)return Math.max(extra,o>F.ramp?-Infinity:top-F.rampGrade*o);// the approach ramp: already climbing before the outer wall
 // stadium-shape3 (owner Dec 11: "when inside the stadium, make sure to disable flying"): NO drop-in any more: over the open bowl the hold
 // stays at rim + clear (was a cone down to the pitch); a flyer lands on the rim (s2LandAt) and walks down the rim stairs.
 if(dx<F.ew.upperFront&&dz<F.ns.upperFront)return Math.max(extra,top);
 /* stadium-shape2 (owner Dec 11: "we also need to be able to land on top of the stadium") */
 // stadium-shape2: over THE RIM (the outer block's top, straight or corner ring) the hold is the rim itself: a flyer comes down onto
 // the rooftop walk and lands (the canopy, layout.ts s2Decks); over the rows / the bowl it keeps the rim + clear hold and the cone
 const rim=F.base+F.outerTop,onRim=(dx>=F.ew.outerStart&&dx<=F.ew.wall&&dz<F.ew.span)||(dz>=F.ns.outerStart&&dz<=F.ns.wall&&dx<F.ns.span)||(()=>{const q=cornerOf(x,z);return !!q&&inS2Bowl(x,z,0)&&cornerRing(q,x,z).u>=F.ew.outerStart-F.ew.inner;})();
 if(onRim)return Math.max(sd<F.rimKeep||md<F.rimKeep?extra:-Infinity,rim-8/* summitIsle cruiseWant's smooth max adds up to 2 m within 8 m of the need: 8 under the rim, the rim canopy is the floor */);// (stadium-shape2) the screen's / masts' holds stand only within rimKeep m of them
 return Math.max(extra,top);}
export function s2Solids():FlightSolid[]{const F=S2_FLIGHT,out:FlightSolid[]=[],B=F.base;
 const add=(kind:FlightSolidKind,x0:number,x1:number,z0:number,z1:number,y0:number,y1:number)=>{const hw=(x1-x0)/2,hd=(z1-z0)/2;
  out.push({kind,x:STADIUM.x+(x0+x1)/2,z:STADIUM.z+(z0+z1)/2,hw,hd,c:1,s:0,y0,y1,round:false,flag:-1,reach:Math.hypot(hw,hd)});};
 for(const [ax,D] of [['x',F.ew],['z',F.ns]] as const)for(const sg of [-1,1]){
  const band=(d0:number,d1:number,y0:number,y1:number,kind:FlightSolidKind)=>{const a=sg>0?[d0,d1]:[-d1,-d0];
   if(ax==='x')add(kind,a[0],a[1],-D.span,D.span,y0,y1);else add(kind,-D.span,D.span,a[0],a[1],y0,y1);};
  band(D.inner,D.lowerBack,B,B+F.lowerTop,'stand');// the lower deck
  band(D.lowerBack,D.wall,B,B+F.outerTop,'stand');// mid concourse, upper deck, outer block (to the rim)
  band(D.upperFront,D.lowerBack,B+F.soffit,B+F.outerTop,'stand');}// the upper deck hanging over the lower one
 // the corners, facet by facet: oriented boxes over the same three masses (a facet's trapezoid, its longer chord)
 for(const q of s2Corners()){const n=5;for(let k=0;k<n;k++){const t0=k/n,t1=(k+1)/n,ob=(u0:number,u1:number,y0:number,y1:number)=>{
   const P=(t:number,u:number)=>{const [dE,dN]=cornerDU(q,u);return cornerXZ(q,t,dE,dN);},a0=P(t0,u0),b0=P(t1,u0),a1=P(t0,u1),b1=P(t1,u1);
   let tx=b1.x-a1.x,tz=b1.z-a1.z;const L=Math.hypot(tx,tz);tx/=L;tz/=L;const cx=(a0.x+b0.x+a1.x+b1.x)/4,cz=(a0.z+b0.z+a1.z+b1.z)/4,nx=-tz,nz=tx;
   const ds=[a0,b0,a1,b1].map(p=>(p.x-cx)*nx+(p.z-cz)*nz),hd=Math.max(...ds.map(Math.abs)),hw=L/2+.5;
   out.push({kind:'stand',x:cx,z:cz,hw,hd,c:tx,s:tz,y0:B+y0,y1:B+y1,round:false,flag:-1,reach:Math.hypot(hw,hd)});};
  ob(0,F.ew.lowerBack-F.ew.inner,0,F.lowerTop);ob(F.ew.lowerBack-F.ew.inner,cornerWallU(q),0,F.outerTop);ob(F.ew.upperFront-F.ew.inner,F.ew.lowerBack-F.ew.inner,F.soffit,F.outerTop);}}
 // the screen (frame + legs) and the masts (poles + heads)
 out.push({kind:'stand',x:STADIUM.x,z:STADIUM.z+F.screen.z,hw:F.screen.hw,hd:.6,c:1,s:0,y0:B+F.outerTop,y1:B+F.screen.top,round:false,flag:-1,reach:F.screen.hw});// kind 'stand' (a bump)
 for(const sx of [-1,1])for(const sz of [-1,1]){const x=STADIUM.x+sx*F.mast.x,z=STADIUM.z+sz*F.mast.z;out.push({kind:'mast',x,z,hw:.6,hd:.6,c:1,s:0,y0:B,y1:B+F.mast.top-2,round:true,flag:-1,reach:.6});
  out.push({kind:'head',x,z,hw:F.mast.head,hd:F.mast.head,c:1,s:0,y0:B+F.mast.top-3.5,y1:B+F.mast.top,round:true,flag:-1,reach:F.mast.head});}
 return out;}
/** Under the upper deck (its soffit over the lower deck's back rows and the walkable mid concourse; straight or corner) a flyer below it
 *  stays below it: a take-off from the mid concourse is pushed out to the bowl side and flies out under the overhang. Nothing else is
 *  overhead any more (no roof). */
const S2_SOFFIT=S2_FLIGHT.base+S2_FLIGHT.soffit-FLIGHT_BODY.h-.15;
export function s2Ceiling(x:number,z:number,was:number){if(was>S2_SOFFIT+.05)return Infinity;const F=S2_FLIGHT,R=FLIGHT_BODY.r,dx=Math.abs(x-STADIUM.x),dz=Math.abs(z-STADIUM.z);
 if(!inS2Bowl(x,z,-R))return Infinity;
 if(dx>F.ew.upperFront-R&&dz<F.ew.span+R||dz>F.ns.upperFront-R&&dx<F.ns.span+R)return S2_SOFFIT;
 const q=cornerOf(x,z);if(q&&cornerRing(q,x,z).u>F.ew.upperFront-F.ew.inner-R)return S2_SOFFIT;
 return Infinity;}
/** stadium-shape3: is (x, z, feet y) ON FOOT INSIDE the new stadium (inside the outer wall, below the rim)? Then the jetpack is off
 *  (Town: the tunnel's no-fly rule, its greyed ride badge and note). Hysteresis 1 m either side of the wall line (the gates' lines): in at
 *  1 m inside, out at 1 m outside. The rim (feet over rim - 0.5 m) is outside the rule: landing on it and taking off from it stay allowed. */
let noFlyIn=false;
export function s2NoFly(x:number,z:number,y:number){const F=S2_FLIGHT;if(y>F.base+F.outerTop-(noFlyIn?.5:1.05)){noFlyIn=false;return false;}/* stadium-stands: hysteresis over the stair heads' top two steps (in below rim - 1.05, out above rim - 0.5) */
 noFlyIn=inS2Bowl(x,z,noFlyIn?-1:1);return noFlyIn;}
/** stadium-shape3: a landing asked over the bowl (inside the rim's inner edge: the stands, aisles, pitch) goes to the nearest rim
 *  point instead (the middle of the rim walk), clear of the E / W rim stair shafts and the screen on the south rim. null = not over it. */
export function s2LandAt(x:number,z:number):{x:number;z:number}|null{const F=S2_FLIGHT,lx=x-STADIUM.x,lz=z-STADIUM.z,dx=Math.abs(lx),dz=Math.abs(lz);
 if(!inS2Bowl(x,z,0))return null;
 {const r=s2StandsLandAt(x,z);if(r)return r;}/* stadium-stands (owner: "user should also be able to land on these stands"): over a seat row the landing is that row's middle */const ex=dx>=F.ew.outerStart&&dx<=F.ew.wall&&dz<F.ew.span,ez=dz>=F.ns.outerStart&&dz<=F.ns.wall&&dx<F.ns.span;if(ex||ez)return null;
 const q=cornerOf(x,z);if(q&&cornerRing(q,x,z).u>=F.ew.outerStart-F.ew.inner)return null;// already over a corner's rim
 if(dx/F.ew.outerStart>=dz/F.ns.outerStart){let a=Math.max(-F.ew.span+4,Math.min(F.ew.span-4,lz));if(Math.abs(a+44)<4)a=-38;return {x:STADIUM.x+Math.sign(lx||1)*(F.ew.outerStart+F.ew.wall)/2,z:STADIUM.z+a};}
 let a=Math.max(-F.ns.span+4,Math.min(F.ns.span-4,lx));if(lz>0&&Math.abs(a)<F.screen.hw+4)a=(a<0?-1:1)*(F.screen.hw+4);return {x:STADIUM.x+a,z:STADIUM.z+Math.sign(lz||1)*(F.ns.outerStart+F.ns.wall)/2};}
let installed=false;
/** world.ts calls this when the new bowl is mounted: the bumps, the ceiling and the lift envelope go live together. */
export function installStadium2Flight(){if(installed)return;installed=true;setStadium2Flight({solids:s2Solids,ceiling:s2Ceiling,noFly:s2NoFly,landAt:s2LandAt});
 const F=S2_FLIGHT,m=F.ramp+5;addFlightTall({minX:STADIUM.x-F.ew.wall-m,maxX:STADIUM.x+F.ew.wall+m,minZ:STADIUM.z-F.ns.wall-m,maxZ:STADIUM.z+F.ns.wall+m,need:s2FlightNeed});}
