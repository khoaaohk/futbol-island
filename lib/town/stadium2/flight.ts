// stadium-S1b: the new bowl's flight rules (lazy chunk). Numbers pinned against layout.ts by tests/stadium2-flight.cjs.
import {FACE} from './faceGate';import {STADIUM} from '../westParkLayout';import {stadiumUp} from '../shoreAll/gate';
import type {FlightSolid,FlightSolidKind} from '../stadiumFlight';
import {setStadium2Flight} from '../stadium2Lazy';
import {installStadium2Ball} from './ballSurface';
// stadium-S1c: NOT imported from stadiumFlight.ts (a lazy-chunk import pulled it out of Town's module scope: +0.5 KB gzip first-frame JS).
// = stadiumFlight.ts FLIGHT_BODY (tests/stadium2-flight.cjs flies with that one: a mismatch fails its clearances).
const FLIGHT_BODY={r:.6,h:1.8} as const;
import {addFlightTall} from '../summitIsle';
import {S2_PARAMS,s2Corners,cornerOf,cornerRing,cornerXZ,cornerDU,cornerWallU,inS2Bowl,s2Params,sideById,sideDepths,deckFrame,s2RoofMasts,upperRowTop,inCornerCorridor,S2_ROOF_MAST} from './layout';
import {S2_SCREEN} from './parts';
import {globePlace,globeFlightBands} from './globe/placement';
import {s2StandsLandAt,s2SurfaceAt} from './standsWalk';
import {ringAt} from './interiorView';
import {S2RT} from '../stadium2Land';
// stadium-S1b (lag_stadium2; owner Dec 10: "fly higher near the stadium or else we run into it"). stadium-shape (Dec 11, owner: "i don't
// think we need the roofs"): the roofs are gone, so (1) the jetpack lift (summitIsle.ts addFlightTall) holds the feet S2_FLIGHT.clear m over
// the RIM (the outer block's top, 0.9 m over the upper deck's back row) above the stands and eases down a cone over the whole open bowl
// (a flyer may drop in onto the pitch from any side and climb out); the big screen on the south rim and the four corner floodlight masts
// get their own hold; (2) the bumps are the stands' masses (straight + the four corner stands, facet by facet), the screen and the masts.
export const S2_FLIGHT={base:4.2+stadiumUp(),
 ew:{inner:40,lowerBack:54,upperFront:48,outerStart:64,wall:82.5,span:56},ns:{inner:57.5,lowerBack:71.5,upperFront:65.5,outerStart:81.5,wall:102.5,span:38},
 lowerTop:7,soffit:S2_PARAMS.upper.soffit/* stadium-open: 13.5 (was 10) */,outerTop:S2_PARAMS.outer.top/* stadium-open: 26.1 (was 22.6) */,clear:6,cone:.25,ramp:110,rampGrade:.1,rimKeep:5,
 /** the screen on the south rim (local z, half width, top over the ground); stadium-shape4: the rim floodlight masts' bank half width
  *  and the bank's half height over its centre (layout.ts s2RoofMasts gives where) */
 screen:{z:S2_SCREEN.d,hw:14,/* night-merge: frame 28 m wide */top:S2_ROOF_MAST.screenTop},mast:{head:S2_ROOF_MAST.w/2+.3,half:1.6,deep:2.3},/* night-n4: the screens on BOTH end rims (z +-screen.z); the banks: half length, half height over the grid's centre, half depth (grid + struts) */
 /** stadium-shape4: the aisle (aisle) and the rim (rim) a flyer may land on: inset this far from their edges (the body's radius + 0.25) */
 landInset:.85} as const;
/** stadium-shape4: the rim masts (world: base, bank centre, bank top) once per parameter set */
/* night-n4: the floodlight banks: (cx, cz) = the middle of the grid + struts footprint, (c, s) = the bank's long axis */
let mastsC:{P:unknown;m:{x:number;z:number;hx:number;hz:number;cx:number;cz:number;c:number;s:number;top:number;screen:boolean}[]}|null=null;
const masts=()=>{const P=s2Params();if(!mastsC||mastsC.P!==P)mastsC={P,m:s2RoofMasts().map(m=>({x:m.x,z:m.z,hx:m.hx,hz:m.hz,cx:(m.x+m.hx)/2,cz:(m.z+m.hz)/2,c:Math.cos(m.yaw),s:-Math.sin(m.yaw),top:m.hy+S2_FLIGHT.mast.half,screen:m.onScreen}))};return mastsC.m;};
/** night-n4: (x, z) inside a bank's footprint (its long axis +- head, across +- deep) grown by m */
const inBank=(M:{cx:number;cz:number;c:number;s:number},x:number,z:number,m:number)=>{const dx=x-M.cx,dz=z-M.cz;return Math.abs(dx*M.c+dz*M.s)<S2_FLIGHT.mast.head+m&&Math.abs(-dx*M.s+dz*M.c)<S2_FLIGHT.mast.deep+m;};
/** stadium-shape4 (owner Dec 11, the final flight rule): THE ONE HOOK that both the flight hold and the landing read: the top walkable
 *  surface a flyer may land on at (x, z): its world height and kind, or null (none / covered / the pitch / the pitch-side walk). Surfaces
 *  come from PROVIDERS: the defaults are this branch's (the rim all the way round, the upper cross aisle all the way round); another
 *  module of the lazy chunk adds its own with `s2RegisterSurface(fn)` (stadium2-stands: the stand rows) and the highest answer wins. */
export type S2Surface={h:number;kind:string};
export type S2SurfaceProvider=(x:number,z:number)=>S2Surface|null;
const providers:S2SurfaceProvider[]=[];
/** Register a surface provider (returns its remover). */
export function s2RegisterSurface(fn:S2SurfaceProvider){providers.push(fn);return ()=>{const i=providers.indexOf(fn);if(i>=0)providers.splice(i,1);};}
export function s2WalkSurfaceAt(x:number,z:number):S2Surface|null{let best:S2Surface|null=null;for(const p of providers){const r=p(x,z);if(r&&(!best||r.h>best.h))best=r;}return best;}
/** The defaults: in the side frame (d out, a along) for the straight parts, the ring u for the corners. */
function sideLocal(x:number,z:number){const P=s2Params(),lx=x-P.centre.x,lz=z-P.centre.z,ax=Math.abs(lx),az=Math.abs(lz);
 const e=sideById(lx>=0?'east':'west'),n=sideById(lz>=0?'south':'north');
 if(az<e.span&&ax>=e.inner)return {s:e,d:ax,a:lz};if(ax<n.span&&az>=n.inner)return {s:n,d:az,a:lx};return null;}
const rimSurface:S2SurfaceProvider=(x,z)=>{const P=s2Params(),I=S2_FLIGHT.landInset,h=P.baseY+P.outer.top;
 for(const m of masts())if(inBank(m,x,z,.5))return null;/* night-n4: under a floodlight bank (its struts + grid) */
 const L=sideLocal(x,z);if(L){const D=sideDepths(L.s);if(L.d<D.outerStart+I||L.d>L.s.wall-I)return null;
  if((L.s.id==='south'||L.s.id==='north')&&L.d<S2_SCREEN.d+1.6&&Math.abs(L.a)<S2_FLIGHT.screen.hw+.8)return null;// the screens' footprints (night-n4: both ends)
  const F=deckFrame(L.s);if(F.stairs&&!S2RT.caps){const S=F.stair,sg=L.a;if(L.d<S.d1+.2+I&&sg>S.a0-I&&sg<S.a1+I)return null;}/* the E / W stair shaft: capped (fix9), but a floor only once roofPlanes.ts has laid it (STAIR_CAPS, S2RT.caps): no landing on it before */
  return {h,kind:'rim'};}
 const q=cornerOf(x,z);if(!q)return null;const r=cornerRing(q,x,z),o=sideDepths(sideById('east')).outerStart-sideById('east').inner;
 return r.u>=o+I&&r.u<=cornerWallU(q)-I?{h,kind:'rim'}:null;};
const aisleSurface:S2SurfaceProvider=(x,z)=>{const P=s2Params(),I=S2_FLIGHT.landInset,h=P.baseY+upperRowTop(0),dep=P.decks.aisle.depth;
 const L=sideLocal(x,z);if(L){const D=sideDepths(L.s);return L.d>=D.upperFront+.3+I-.25&&L.d<=D.upperFront+dep-.2-I+.25?{h,kind:'aisle'}:null;}
 const q=cornerOf(x,z);if(!q)return null;const e=sideById('east'),uf=sideDepths(e).upperFront-e.inner,u=cornerRing(q,x,z).u;
 return u>=uf+.3+I-.25&&u<=uf+dep-.2-I+.25?{h,kind:'aisle'}:null;};
/* stadium-stands: the seat rows (standsWalk.ts: the analytic field's top surface, rows only: not the aisle steps, never under the upper deck) */
const standsSurface:S2SurfaceProvider=(x,z)=>{const r=s2SurfaceAt(x,z);return r&&r.kind==='row'?{h:r.y,kind:'row'}:null;};
providers.push(rimSurface,aisleSurface,standsSurface);
/** The feet height the flight holds at (x, z) over the new bowl (-Infinity off its footprint). */
/** plaza-globe (Dec 12 2026): the World Globe on the north plaza (globe/placement.ts) is as tall as the rim: a flyer is lifted over it
 *  (its top + GLOBE_FLY_CLEAR, ramping down 1 in 5 from its edge) and bumps off its body (round solids per latitude band, s2Solids). */
export const GLOBE_FLY_CLEAR=2.5;
/** AUDIT20-FIX item 7 (owner Dec 20: "allow flying through the globe and not bounce off because it's a hologram"): GLOBE_HOLO = the
 *  sphere is no flight solid and no lift-over (s2FlightNeed / s2HoverFloor / s2Solids); the plinth stays solid. false = the old lift + bands. */
export const GLOBE_HOLO=true;
export function s2FlightNeed(x:number,z:number){const n=s2FlightNeed0(x,z);if(GLOBE_HOLO)return n;const g=globePlace(),d=Math.hypot(x-g.x,z-g.z)-g.r-FLIGHT_BODY.r;
 return d<40?Math.max(n,g.y+g.top+GLOBE_FLY_CLEAR-S2_FLIGHT.rampGrade*2*Math.max(0,d)):n;}
/** round3-finish (the hover latch, summitIsle.ts): the lowest a hovering flyer is held at: 2 m over a solid's top (the rim / screens / banks
 *  / the approach ramp: the cruise hold less its 6 m comfort) and the globe's own clearance; -Infinity away from them. */
export function s2HoverFloor(x:number,z:number){const n=s2FlightNeed0(x,z)-S2_FLIGHT.clear+2;if(GLOBE_HOLO)return n;const g=globePlace(),d=Math.hypot(x-g.x,z-g.z)-g.r-FLIGHT_BODY.r;
 return d<40?Math.max(n,g.y+g.top+GLOBE_FLY_CLEAR-S2_FLIGHT.rampGrade*2*Math.max(0,d)):n;}
/** round3-finish (owner: "it should keep the same flying height"): the hover rule summitIsle.ts's lift asks inside the tall box (first-load
 *  JS: the rule lives here, in the lazy chunk). A flyer that WAS moving and then brakes (round4-q0: any braking, a turning stop too) or slows under 4 m/s is
 *  LATCHED at the height it had at that instant: returned > 0, no easing down at all; raised only where
 *  a solid needs it (s2HoverFloor). Otherwise a near-stopped flyer keeps the height it slowed at as a hold (flight-hover: returned as its
 *  negative; the take-off from a standstill), NaN when moving. */
let hvHold=NaN,hvMv=0,hvPx=0,hvPz=0,hvY=NaN;/* hvY: the height last latched (a lift that does not continue from it is another flight: start afresh) */
export function s2Hover(x:number,z:number,vx:number,vz:number,y:number,v:number,dt:number,rising:boolean,base:number){const F=S2_FLIGHT,m=F.ramp+5,s2=vx*vx+vz*vz,p2=hvPx*hvPx+hvPz*hvPz;
 const inBox=Math.abs(x-STADIUM.x)<=F.ew.wall+m&&Math.abs(z-STADIUM.z)<=F.ns.wall+m,slow=(s2<16||s2<p2*.97)&&inBox;/* round4-q0: ANY braking (straight or a turning stop: the stick let go mid-turn) latches at once */hvPx=vx;hvPz=vz;if(!slow)hvMv=1;
 if(hvHold>=0&&!(Math.abs(y-hvY)<.5))hvHold=NaN;
 if(slow&&hvMv&&!rising){if(!(hvHold>=0))hvHold=Math.max(base,y);/* round4-q0: the height AT the release (no carried climb); up only for a solid (s2HoverFloor) */hvHold=Math.max(hvHold,s2HoverFloor(x,z));return hvY=y+(hvHold-y)*(1-Math.exp(-dt*12));}
 hvHold=slow?hvHold>=0?hvHold:y:NaN;hvY=y;return -hvHold;}
function s2FlightNeed0(x:number,z:number){const F=S2_FLIGHT,dx=Math.abs(x-STADIUM.x),dz=Math.abs(z-STADIUM.z),m=FLIGHT_BODY.r+2;
 const top=F.base+F.outerTop+F.clear,ox=Math.max(0,dx-F.ew.wall-m),oz=Math.max(0,dz-F.ns.wall-m),o=Math.hypot(ox,oz);
 // the screen and the masts: their own hold near them (a flyer at the rim's hold would meet them)
 let extra=-Infinity;const sz=Math.abs(Math.abs(z-STADIUM.z)-F.screen.z)/* night-n4: either end's screen */,sx=Math.abs(x-STADIUM.x)-F.screen.hw-m,sd=Math.hypot(Math.max(0,sx),Math.max(0,sz-m));// a ramp up to the screen's hold, like the bowl's own
 if(sd<F.ramp)extra=F.base+F.screen.top+F.clear-F.rampGrade*2*Math.max(0,sd-4);
 for(const M of masts()){const d=Math.hypot(x-M.cx,z-M.cz)-F.mast.head-m;if(d<F.ramp)extra=Math.max(extra,M.top+F.clear-F.rampGrade*2*Math.max(0,d-4));}/* night-n4: the eight rim banks */
 if(o>0)return Math.max(extra,o>F.ramp?-Infinity:top-F.rampGrade*o);// the approach ramp: already climbing before the outer wall
 /* flight-hover (Dec 12 2026, owner: "when flying above the stadium roof and floating there, it should not lower the player, it should keep
    the same flying height"): over the WHOLE footprint (the rim, the aisle, the rows, the pitch) the hold is the rim + clear plateau (and
    the screen / masts over it), as before stadium-shape2. Shape2..fix9 let it fall to surface - 8 m over a landable surface and to nothing
    over the open bowl ("a flyer may come down"), but Town never lowers its base (the 28 m cruise): a flyer only comes down by the land
    control (s2LandAt, then Town's 0.95 s ease to the floor) or the parachute, neither of which reads this hold. So the low hold only
    pulled a hovering flyer DOWN to the 28 m cruise: 2 m inside the rim block (30.3 m). Landing on the rim / a row / the pitch is unchanged;
    the hover itself is held by summitIsle.ts (the lift keeps the height a near-stopped flyer stopped at, inside the tall box). */
 return Math.max(extra,top);}
export function s2Solids():FlightSolid[]{const F=S2_FLIGHT,out:FlightSolid[]=[],B=F.base;
 const add=(kind:FlightSolidKind,x0:number,x1:number,z0:number,z1:number,y0:number,y1:number)=>{const hw=(x1-x0)/2,hd=(z1-z0)/2;
  out.push({kind,x:STADIUM.x+(x0+x1)/2,z:STADIUM.z+(z0+z1)/2,hw,hd,c:1,s:0,y0,y1,round:false,flag:-1,reach:Math.hypot(hw,hd)});};
 for(const [ax,D] of [['x',F.ew],['z',F.ns]] as const)for(const sg of [-1,1]){
  const band=(d0:number,d1:number,y0:number,y1:number,kind:FlightSolidKind)=>{const a=sg>0?[d0,d1]:[-d1,-d0];
   if(ax==='x')add(kind,a[0],a[1],-D.span,D.span,y0,y1);else add(kind,-D.span,D.span,a[0],a[1],y0,y1);};
  band(D.inner,D.lowerBack,B,B+F.lowerTop,'stand');// the lower deck
  /* stadium-shape4: the upper deck as its rake (the aisle is landable: nothing over it): the aisle (soffit .. its floor), the rows in
     front of the mid concourse, the rows over its front, then the back rows + outer block to the rim */
  band(D.upperFront,D.upperFront+AISLE,B+F.soffit,B+AISLE_H,'stand');band(D.upperFront+AISLE,D.lowerBack,B+F.soffit,B+ROW5,'stand');
  band(D.lowerBack,D.wall,B,B+ROW9,'stand');band(D.lowerBack+4,D.wall,B+ROW9,B+F.outerTop,'stand');}
 // the corners, facet by facet: oriented boxes over the same three masses (a facet's trapezoid, its longer chord)
 for(const q of s2Corners()){const n=5;for(let k=0;k<n;k++){const t0=k/n,t1=(k+1)/n,ob=(u0:number,u1:number,y0:number,y1:number)=>{
   const P=(t:number,u:number)=>{const [dE,dN]=cornerDU(q,u);return cornerXZ(q,t,dE,dN);},a0=P(t0,u0),b0=P(t1,u0),a1=P(t0,u1),b1=P(t1,u1);
   let tx=b1.x-a1.x,tz=b1.z-a1.z;const L=Math.hypot(tx,tz);tx/=L;tz/=L;const cx=(a0.x+b0.x+a1.x+b1.x)/4,cz=(a0.z+b0.z+a1.z+b1.z)/4,nx=-tz,nz=tx;
   const ds=[a0,b0,a1,b1].map(p=>(p.x-cx)*nx+(p.z-cz)*nz),hd=Math.max(...ds.map(Math.abs)),hw=L/2+.5;
   out.push({kind:'stand',x:cx,z:cz,hw,hd,c:tx,s:tz,y0:B+y0,y1:B+y1,round:false,flag:-1,reach:Math.hypot(hw,hd)});};
  const lb=F.ew.lowerBack-F.ew.inner,uf=F.ew.upperFront-F.ew.inner;
  ob(0,lb,0,F.lowerTop);ob(uf,uf+AISLE,F.soffit,AISLE_H);ob(uf+AISLE,lb,F.soffit,ROW5);ob(lb,cornerWallU(q),0,ROW9);ob(lb+4,cornerWallU(q),ROW9,F.outerTop);}}
 // the screen (frame + legs) and the masts (poles + heads)
 for(const sg of [1,-1])out.push({kind:'stand',x:STADIUM.x,z:STADIUM.z+sg*F.screen.z,hw:F.screen.hw,hd:.6,c:1,s:0,y0:B+F.outerTop,y1:B+F.screen.top,round:false,flag:-1,reach:F.screen.hw});// kind 'stand' (a bump); night-n4: both end screens
 for(const M of masts())out.push({kind:'head',x:M.cx,z:M.cz,hw:F.mast.head,hd:F.mast.deep,c:M.c,s:M.s,y0:B+F.outerTop,y1:M.top,round:false,flag:-1,reach:Math.hypot(F.mast.head,F.mast.deep)});/* night-n4: the eight rim banks (struts + grid: one box from the rim to the grid's top) */
 /* ?shore=1: the skin, its struts and the bows over the corner gates (face.ts) */if(FACE.m)for(const q of FACE.m.faceBoxes())out.push({kind:'stand',x:q.x,z:q.z,hw:q.hw,hd:q.hd,c:q.c,s:q.s,y0:B+q.h0,y1:B+q.h1,round:false,flag:-1,reach:Math.hypot(q.hw,q.hd)});
 /* plaza-globe: the globe's body (an upright drum per latitude band) and its plinth */
 {const g=globePlace();if(!GLOBE_HOLO)for(const b of globeFlightBands())out.push({kind:'stand',x:g.x,z:g.z,hw:b.r,hd:b.r,c:1,s:0,y0:b.y0,y1:b.y1,round:true,flag:-1,reach:b.r});
  out.push({kind:'stand',x:g.x,z:g.z,hw:g.R,hd:g.R,c:1,s:0,y0:g.y,y1:g.y+1.6,round:true,flag:-1,reach:g.R});}
 return out;}
/** the upper deck's rake for the solids: the aisle (depth, floor), row 5's top (in front of the mid concourse), row 9's top (over its front) */
const AISLE=3,AISLE_H=upperRowTop(0),ROW5=upperRowTop(5),ROW9=upperRowTop(9);/* stadium-open: from the layout (were 11.2 / 14.7 / 17.5) */
/** Under the upper deck (its soffit over the lower deck's back rows and the walkable mid concourse; straight or corner) a flyer below it
 *  stays below it: a take-off from the mid concourse is pushed out to the bowl side and flies out under the overhang. Nothing else is
 *  overhead any more (no roof). */
const S2_SOFFIT=S2_FLIGHT.base+S2_FLIGHT.soffit-FLIGHT_BODY.h-.15;
export function s2Ceiling(x:number,z:number,was:number){if(was>S2_SOFFIT+.05)return Infinity;const F=S2_FLIGHT,R=FLIGHT_BODY.r,dx=Math.abs(x-STADIUM.x),dz=Math.abs(z-STADIUM.z);
 if(!inS2Bowl(x,z,-R))return Infinity;
 if(dx>F.ew.upperFront-R&&dz<F.ew.span+R||dz>F.ns.upperFront-R&&dx<F.ns.span+R)return S2_SOFFIT;
 const q=cornerOf(x,z);if(q&&cornerRing(q,x,z).u>F.ew.upperFront-F.ew.inner-R)return S2_SOFFIT;
 return Infinity;}
/** stadium-fix9 (owner E, Dec 11, the FINAL flight rule: "only place i can't fly is inside the stadium itself where there is a ceiling. if
 *  there's not ceiling, i can still fly"): ONE real ceiling test. Is there built structure over the point (x, feet y, z)? The ground ring
 *  (the mid slab), the passages / gate tunnels / shops / stair shafts (the outer block), the mid concourse and the lower rows under the
 *  upper deck's overhang (its soffit), the corner passages under their restored rows. OPEN SKY (false): the rooftop, the upper deck's rows,
 *  cross aisle and skybox terrace, the lower rows in front of the overhang, the pitch side, the pitch, the open part of the corner
 *  passages, the vomitory slots, anything outside the outer wall. */
export function s2CeilingAt(x:number,y:number,z:number):boolean{if(!inS2Bowl(x,z,0))return false;const P=s2Params(),h=y-P.baseY;
 if(h>=P.outer.top-.6)return false;/* the rooftop */
 const r=ringAt(x,z),d=r.d,uf=S2_FLIGHT.ew.upperFront-S2_FLIGHT.ew.inner;if(d<0)return false;/* the pitch, the pitch side */
 if(d>=r.oS-.05)return true;/* the outer block: gates, passages, tunnels, shops, the (capped) stair shafts */
 if(h>=P.upper.soffit-.3)return false;/* on the upper deck: rows, the cross aisle, the skybox terrace */
 if(d>=uf){/* under the upper deck: the ground ring, the mid concourse, the back lower rows; the vomitory slots are open to the sky */
  if(!r.q){const L=sideLocal(x,z);if(L){const F=deckFrame(L.s),D=sideDepths(L.s);for(const v of F.voms){if(L.d>=D.lowerBack&&L.d<=v.d1&&L.a>=v.a0&&L.a<=v.a1&&h>=P.concourse.top-.3)return false;
   if(L.d>=F.aisleBack&&L.d<D.lowerBack&&L.a>=v.la0&&L.a<=v.la1&&h>=P.concourse.top-.3)return false;}}}
  return true;}
 return !!r.q&&cornerRoofed(r.q,x,z,h,d);}
/** stadium-fix9 (owner C): the corner passages run under the restored lower-deck rows (the bridge: u >= vomCeil's row, 4.5 m clear) to the ring */
function cornerRoofed(q:NonNullable<ReturnType<typeof cornerOf>>,x:number,z:number,h:number,u:number){const P=s2Params(),K=P.corner,b0=Math.ceil(K.vomCeil/P.lower.rise-1e-9)*P.lower.rowDepth;
 return u>=b0-.05&&h<K.vomCeil&&inCornerCorridor(q,x,z,K.vomHalf+.05);}
/** Town's no-fly hook (on foot and on every ride): a ceiling over the walker, with ~1 m of hysteresis at its edges (in at the edge, out
 *  1 m past it). A live match keeps the old stadium's rule (Town does not ask while joined). */
let noFlyIn=false;
export function s2NoFly(x:number,z:number,y:number){const C=(px:number,pz:number)=>s2CeilingAt(px,y+.1,pz);
 noFlyIn=C(x,z)||noFlyIn&&(C(x+1,z)||C(x-1,z)||C(x,z+1)||C(x,z-1));return noFlyIn;}
/** stadium-fix9: may a landing from the sky come down at (x, z)? Where the ground there is open (the pitch, the pitch side, the open rows,
 *  a corner passage's open part) yes; where it is covered only onto a walk surface on top (the rim, the aisle, a row). */
const skyLandOk=(x:number,z:number)=>!s2CeilingAt(x,s2Params().baseY+.5,z)||!!s2WalkSurfaceAt(x,z);
/** stadium-shape4: where a landing asked at (x, z) over the new bowl goes: the point itself when s2WalkSurfaceAt has a surface there (the rim
 *  anywhere on its flat width, the aisle, a registered row); otherwise (the pitch, the pitch-side walk, the rows, covered spans, the rim's
 *  stair shafts / screen / mast bases) the NEAREST point that has one (rings of 1 m, 32 directions). null = not over the bowl. */
export function s2LandAt(x:number,z:number,ok?:(x:number,z:number)=>boolean):{x:number;z:number}|null{if(!inS2Bowl(x,z,0))return null;
 /* stadium-fix7 (owner Dec 11, three times: "land on top of the stadium and not place me inside"): every answer is a spot the walker can
    really stand on: a row point is snapped to its row's middle (s2StandsLandAt), and Town's own landing test (`ok` = rooftop.canLand from
    the sky) must pass. The ring search used to hand back raw row-edge points; Town's canLand refused them and fell back to the island's
    findLanding, which put the flyer on the PITCH. */
 const at=(px:number,pz:number)=>{if(!inS2Bowl(px,pz,0))return null;const r=s2StandsLandAt(px,pz);/* stadium-stands: over a seat row: that row's middle */
  const q=r??(skyLandOk(px,pz)?{x:px,z:pz}:null);return q&&(!ok||ok(q.x,q.z))?q:null;};/* stadium-fix9: anywhere open (the pitch too) */
 {const q=at(x,z);if(q)return q;}
 for(let r=1;r<=100;r+=1)for(let k=0;k<32;k++){const a=k/32*Math.PI*2,q=at(x+Math.cos(a)*r,z+Math.sin(a)*r);if(q)return q;}
 return null;}
/** stadium-fix7: may a flyer touch down at (x, z)? null = not over the bowl (the island's rules); inside it only where s2WalkSurfaceAt has a
 *  surface (the rim, the upper aisle, a seat row): never the pitch, the pitch-side walk, a stair shaft or a covered span. rooftopTravel.canLand
 *  reads it for every landing from the sky (the parachute, a fall, findLanding's search), so no path can put a flyer on the pitch. */
export function s2SkyOk(x:number,z:number):boolean|null{return inS2Bowl(x,z,0)?skyLandOk(x,z):null;}
let installed=false;
/** world.ts calls this when the new bowl is mounted: the bumps, the ceiling and the lift envelope go live together. */
export function installStadium2Flight(){if(installed)return;installed=true;installStadium2Ball();/* stadium-ball: the player's ball on the bowl's floors */setStadium2Flight({solids:s2Solids,ceiling:s2Ceiling,noFly:s2NoFly,landAt:s2LandAt,skyOk:s2SkyOk,ceilingAt:s2CeilingAt});
 const F=S2_FLIGHT,m=F.ramp+5;addFlightTall({minX:STADIUM.x-F.ew.wall-m,maxX:STADIUM.x+F.ew.wall+m,minZ:STADIUM.z-F.ns.wall-m,maxZ:STADIUM.z+F.ns.wall+m,need:s2FlightNeed,hover:s2Hover});}
