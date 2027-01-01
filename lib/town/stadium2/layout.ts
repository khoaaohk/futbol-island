// Stadium 2 (stadium-S1, Dec 10 2026; owner: "plan on expanding it ... make the island bigger westward"): THE LAYOUT, the one source
// of every dimension of the new two-deck stadium (the plan: ~/Desktop/Futbol Union Stadium research Dec 10.md, Concept B + section 3's
// heights). Pure data + helpers: no three.js, no DOM, so the tests, the colliders and the builder (build.ts) read the same numbers.
//
// ONE COORDINATE CONVENTION (build rule 7: the sponsor card once sat 4.2 m too high because the terrace height was added twice):
//  - every number in S2_PARAMS is LOCAL: metres from the stadium's centre spot (+x east, +z south) and metres ABOVE ITS GROUND;
//  - the ground's world height (S2_PARAMS.baseY) is added in exactly one place, `s2World` / `worldBox`; nothing else adds it;
//  - a side is described in its own frame: `d` = distance out from the centre (towards that side's back wall), `a` = along the side.
// SCALE (owner: "a lot of changes"): a stand section, a gate or a store bay is one entry in S2_PARAMS; every mesh, collider, anchor and
// pin is derived from it. The land (coast, railway, West station, ground height) belongs to the stadium-land job: its contract
// (_recovery-nov20/stadium/LAYOUT-CONTRACT.md) sets centre / footprint / baseY; until then these are the plan's Concept B numbers.

import {S2_STADIUM,S2_FORECOURT,S2_ALLOWED,inS2Allowed} from '../stadium2Land';
import {STADIUM_OLD} from '../westParkLayout';import {stadiumUp} from '../shoreAll/gate';/* ?shore=1: the whole bowl stands higher */
import {s2SkyboxCut,s2SkyboxWalk} from './skybox';/* stadium-skybox: called inside functions only (a cycle with skybox.ts, safe) */
import {s2RoofGardenRails} from './standsParts';/* ROUND3 R1: the rooftop garden's walk rails (called inside s2Decks only: a cycle with standsParts.ts, safe) */
import {S2N} from './night';/* night-n4: the floodlight banks' places (pure, import-free) */
export type SideId='east'|'west'|'north'|'south';
export type S2Side={id:SideId;axis:'x'|'z';out:1|-1;
 /** centre -> the front of the lower deck (pitch half + run-off) */inner:number;
 /** half the stand's length along the side */span:number;
 /** centre -> the outer (back) wall = half the footprint */wall:number;
 /** openings through the lower deck and the outer block at ground level (along-side centre, half width, clear height) */
 passages:readonly {id:string;name:string;a:number;half:number;h:number}[];
 /** store bays in this side's facade */stores:readonly S2StoreDef[];
 accent:string};
export type S2StoreDef={id:string;label:string;a0:number;a1:number};
export type S2GateDef={id:string;name:string;side:SideId;/** along the side */a:number;/** clear opening */width:number;/** a passage through a stand (no turnstiles) */passage?:boolean;
 /** stadium-shape: a corner gate (the tunnel through that corner stand): x sign, z sign */corner?:readonly [1|-1,1|-1]};

export const S2_PARAMS={
 /** world centre of the pitch (Concept B: ~40 m west of today's (-205, -30)) */
 centre:{x:S2_STADIUM.x as number,z:S2_STADIUM.z as number},
 /** world height of the stadium's ground (the new land's level; today's west terrace is 4.2 m: the contract confirms) */
 get baseY(){return 4.2+stadiumUp();},
 /** Concept B: about 165 x 205 m outside */
 footprint:{halfX:S2_STADIUM.bowlW/2,halfZ:S2_STADIUM.bowlL/2},
 pitch:{w:63,l:100},
 /** lower deck: 14 rows, 0.5 m rise -> back row 7.0 m (plan section 3) */
 lower:{rows:14,rowDepth:1,rise:.5},
 /** mid concourse: 6 m wide, floor 7.5 m (a slab over the ground concourse) */
 concourse:{width:6,top:7.5,thick:.5},
 /** upper deck: front row 14 m, 16 rows at 0.7 m (back row 25.2 m), hanging `overhang` m out over the lower deck's back rows.
  *  stadium-open (owner Dec 12, riding the mid concourse: "the ceiling is way too low. this should feel more open"): the whole upper deck
  *  starts 3.5 m higher (was front 10.5 / soffit 10 / back 21.7 / rim 22.6): the mid concourse has 6.0 m clear under the soffit (was 2.5)
  *  and the pitch-side opening between the parapet and the deck's front edge is 4.3 m tall (was 0.8); everything above follows */
 upper:{rows:16,rowDepth:1,rise:.7,frontY:14,soffit:13.5,overhang:6,parapet:1.1},
 /** the outer block (back of the stands, the facade) = the bowl's rim: stadium-shape (owner Dec 11: "i don't think we need the roofs")
  *  took the roofs off; its top is the highest part of the bowl, 0.9 m over the upper deck's back row (the rear wall) */
 outer:{top:26.1,
  /** stadium-shape2 (owner Dec 11: "we also need to be able to land on top of the stadium"): the top is a ROOFTOP WALK round the whole
   *  bowl (outerStart .. wall, straight + corners): a landable canopy at `top`, parapets on both edges `parapet` m high (the rear wall's
   *  cream cap inside, the facade's coping outside), and a stair down to the upper cross aisle on each deck side at `stairA` (rimStair) */
  parapet:1,stairA:-44,stairW:2.4},
 /** stadium-shape (owner Dec 11: "it's too rectangular"): the four CORNERS are stand sections that turn the corner, so the seating is
  *  continuous all the way round. Plan: each corner follows quarter-ellipses round the point (north/south span, east/west span) =
  *  local (38, 56): a profile depth d of the long side and of the end join exactly (row i of both = semi-axes 2+i / 1.5+i; the outer
  *  wall 44.5 / 46.5: a ~45 m outside corner radius), drawn as `facets` (degrees; 5 flat facets, the middle one centred on the
  *  diagonal). Gates A-D are TUNNELS through the middle facet: `tunnelHalf` (the gate's 10 m + its posts) through the outer block at
  *  ground level into the ground concourse ring, then a vomitory (`vomHalf`) through the lower deck to the pitch: its rows up to
  *  `vomCeil` m are cut (an open trench), the rows above bridge it. */
 corner:{facets:[0,18,36,54,72,90] as readonly number[],tunnelHalf:6,
  /* stadium-shape4 (owner Dec 11: "the corner entrances... too small... the space between the two stands is way too tight"): the passage
     from the ground ring to the pitch corner is 8 m between its side walls for its whole length (was 5.5 m, pinched to ~2.5 m at the
     pitch where the stand ends met), and EVERY lower-deck row is cut there (vomCeil = the back row's 7.0 m): an open mouth on the lower
     deck under the continuous mid concourse + upper deck; the portal from the ring is 8 m x 7.0 m (the slab) */
  vomHalf:4,/* stadium-fix9 (owner C, Dec 11: "seeing through the corners" / "able to see through the stands"): each corner entrance is a
   TUNNEL THROUGH A SOLID STAND: the rows whose tops are over 4.5 m are RESTORED over the passage (rows 9-13 bridge it: a flat ceiling
   4.5 m clear from u 9 to the ring, a lintel facing the pitch and one facing the ring); only the rows that would block it (tops <= 4.5)
   are cut: the open trench near the pitch (shape4's 7.0 cut every row: an open notch, the stand ends and the ring's wall seen raw) */
  vomCeil:4.5},
 /** a gate: posts + header + turnstile islands a player walks between (lanes >= 2.3 m: no pocket) */
 gate:{post:1,postH:5.2,headerY:4.4,/* stadium-shape4: the turnstiles stand against the posts (were 2.35 m off the axis: lanes 4 m + 2 x 2.3 m): the mouth's clear lane is 8.6 m */turnstile:{w:.7,d:1.4,off:4.65,h:1.05}},
 sides:[
  // stadium-shape (REVIEW-DEC11: "four flat-roofed office blocks, each with a different trim colour"): ONE trim colour round the bowl, the
  // east facade's red
  {id:'east',axis:'x',out:1,inner:40,span:56,wall:S2_STADIUM.bowlW/2,accent:'#d6453d',
   passages:[{id:'main',name:'MAIN ENTRANCE',a:0,half:6,h:6.4}],
   // the contract's store bands (forecourt z -103.5..-73.5 north, -33.5..-3.5 south): the shop fronts face them from the facade
   stores:[{id:'store-1',label:'STORE 1',a0:21,a1:47},{id:'store-2',label:'STORE 2',a0:-47,a1:-21}]},
  // the West station's way in (contract: "a west gate / opening at (-370, -53.5)"): a passage through the west stand like the main one
  {id:'west',axis:'x',out:-1,inner:40,span:56,wall:S2_STADIUM.bowlW/2,accent:'#d6453d',passages:[{id:'gate-w',name:'WEST GATE',a:0,half:5,h:6.4}],stores:[]},
  {id:'north',axis:'z',out:-1,inner:57.5,span:38,wall:S2_STADIUM.bowlL/2,accent:'#d6453d',passages:[],stores:[]},
  {id:'south',axis:'z',out:1,inner:57.5,span:38,wall:S2_STADIUM.bowlL/2,accent:'#d6453d',passages:[],stores:[]},
 ] as readonly S2Side[],
 /** the four corner gates (in the long walls, in the open corners) + the main entrance (the east passage) */
 gates:[
  // stadium-shape: at the corners still (A north-east, B south-east, C south-west, D north-west), now tunnels through the corner stands
  {id:'gate-a',name:'GATE A',side:'east',a:-79.25,width:10,corner:[1,-1]},
  {id:'gate-b',name:'GATE B',side:'east',a:79.25,width:10,corner:[1,1]},
  {id:'gate-c',name:'GATE C',side:'west',a:79.25,width:10,corner:[-1,1]},
  {id:'gate-d',name:'GATE D',side:'west',a:-79.25,width:10,corner:[-1,-1]},
 ] as readonly S2GateDef[],
 /** the store fronts (S2 builds the rooms): recess depth, window / door / sign zone sizes, the "Store partner" tag */
 store:{recess:1.5,window:{h0:.6,h1:4.4,margin:1.5},door:{w:2.4,h:3.2},sign:{h0:5.2,h1:7},tag:{w:3.2,h:.7}},
 /** "MLS GO Stadium" (was "DRIP FC Stadium") over the main entrance (the old gate sign, moved and scaled x2: 26 x 4.4 m) and the partner frames under it */
 fascia:{w:26,h:4.4,y:15.2,frame:.5},
 partnerFrames:[] as readonly {id:string;a:number;w:number;h:number;y:number}[],/* stadium-fix1: the two empty "Store partner" frames left the facade (meant to go in the join; the shops carry their own) */
 /** the fan plaza in front of the main entrance (Concept B: about 60 m deep) */
 forecourt:{minX:S2_FORECOURT.minX as number,maxX:S2_FORECOURT.maxX as number,minZ:S2_FORECOURT.minZ as number,maxZ:S2_FORECOURT.maxZ as number},
 /** the land's allowed area (contract): the bowl and its ring walk stay inside */
 allowed:{...S2_ALLOWED},
 /** far tiers / crowd LOD: beyond this the side meshes draw their shell only */
 lodFar:230,
 /** F3 (owner Dec 10): the stadium's own budget caps (plan section 5: fixed <= 130k triangles, crowd <= 40k, <= +6 draws, 0 new programs,
  *  0 new see-through area, <= 1 atlas (4 MB), geometry <= +6 MB). tests/stadium2-layout.cjs fails a build that exceeds them; the whole-frame
  *  GL caps per view (scripts/gfx-budget.cjs GFX_VIEWS=stadium2) are measured against `frame`. */
 budget:{fixedTris:130000,crowdTris:40000,outsideTris:60000,draws:7,newPrograms:0,transparentM2:0,atlasMB:4,geometryMB:6,
  frame:{plaza:{tris:180000,draws:80},inside:{tris:160000,draws:80}}},
 /** stadium-decks (Dec 11 2026; owner: "bottom and upper decks ... be able to walk between the decks, have spaces to hang out and interact
  *  with npcs"; plan sheet 4: "back of the stand: ... later ramps"). On the two long sides: ONE straight stair (ground concourse -> mid
  *  concourse) inside the outer block beside the passage (`stair`: from the passage edge, a `flat` metre, treads, a top `landing`; its
  *  inner `width` m of the outer block opened), the mid concourse walkable (its slab, a parapet on the pitch side), two vomitory stairs
  *  (`vom.at`, along-side centres) from the mid concourse up through the upper deck to a cross `aisle` (its two front rows made flat),
  *  and the hang-out spots (`spots`: two island benches + a parked coach, east only). Own counted budget (not the dress's): `budget`. */
 decks:{/* stadium-shape: the mid concourse and the upper cross aisle run on every side and through the corners (a full ring); the stairs,
  vomitories and hang-out spots stay on `stairs` */sides:['east','west','north','south'] as readonly SideId[],stairs:['east','west'] as readonly SideId[],stair:{width:4.5,flat:1,rise:.25,tread:.35,landing:3.5},
  /* stadium-shape4 (owner Dec 11, on the bike: "unable to go all the way around"): the vomitory stair no longer stands across the mid
     concourse: it runs ALONG it against the pitch parapet (`width` m from the slab's front edge, rising away from the middle of the side),
     its top landing (`landing` m) bridges back to the upper aisle; the concourse keeps 6.8 m clear behind it */
  /* stadium-open: the aisle is 3.5 m higher (7.2 m over the concourse): 28 treads (0.257 m rise, 0.33 m going) + a 2.6 m landing = 11.84 m
     along the parapet, placed between the lower deck's aisle heads and the upper deck's radial aisles on both sides (was 15 x 0.35 + 3 at
     +-30): the negative one rises from a -22.5 to -34.3, the positive one from 25.75 to 37.6 */
  vom:{at:[-28.42,31.67] as readonly number[],width:3,treads:28,tread:.33,landing:2.6},aisle:{depth:3,parapet:1},rail:{t:.2,h:1.1,below:.6},
  spots:[{side:'east',a:12,npc:'stadium-coach-mireille'},{side:'east',a:-12,npc:'stadium-coach-nkechi'},{side:'east',a:42,npc:'stadium-coach-gustavo'}] as readonly {side:SideId;a:number;npc:string}[],
  budget:{tris:5000,draws:0}},
 /** stadium-stands (Dec 11 2026; owner: "user should also be able to land on these stands and move around them. be able to sit and watch
  *  anywhere in the stadium", "also make sure to have access to the top of the stadium. add stairs"): the seat rows are walk surfaces
  *  (standsWalk.ts: an analytic field off these numbers, not boxes). Up / down only on RADIAL AISLES: the lower deck's are the island
  *  crowd's own seat-table aisles (S2_CROWD_TABLE: no seats, no fans there), a half step (`half`) on each row's back half and a `foot`
  *  step on the pitch-side walk; the upper deck's (`upper.aisles`, `upper.width` wide) start with `lead` steps in the back of the cross
  *  aisle, a half step on each row's back half, the top row in thirds, and come out on the ROOFTOP through a gap in its inner parapet;
  *  one more in every corner on the middle facet's axis. `colliderFrom`: the lower deck's plain colliders start at this row (rows
  *  above a walker's 1 m are elevated: never blocked by them). `rim`: the rooftop viewing benches (groups along the inner parapet). */
 stands:{lower:{aisles:{east:[-39,-21,21,39],west:[-39,-13,13,39],north:[-22,0,22],south:[-22,0,22]} as Readonly<Record<SideId,readonly number[]>>,width:2.2,half:.25,foot:.5},
  upper:{aisles:{/* clear of the vomitory slots (+-30), the rim stair (-44) and the ground stair's open shaft (passage .. +21) */east:[-37,-15,24.5,40],west:[-37,-15,24.5,40],north:[-19,19],south:[-19,19]} as Readonly<Record<SideId,readonly number[]>>,width:2,half:.35,lead:{n:5,tread:.22}},
  corner:{width:2},colliderFrom:2,step:.41,
  rim:{groups:{east:[-50,-26,33,50],west:[-50,-26,33,50],north:[-27,27],south:[-27,27]} as Readonly<Record<SideId,readonly number[]>>,cornerT:.28,benches:3,benchW:1.9,benchGap:.35,off:.25,depth:.55,seats:3,
   seatH:.64}},
};
export type S2Params=typeof S2_PARAMS;
let P:S2Params=S2_PARAMS;
/** The parameters in force. */
export const s2Params=():S2Params=>P;
/** Re-base the layout (the land contract's centre / baseY / footprint; tests move it): every helper below follows. */
export function s2Configure(patch:Partial<S2Params>|null){P=patch?{...S2_PARAMS,...patch}:S2_PARAMS;}
export const sideById=(id:SideId)=>P.sides.find(s=>s.id===id)!;
/** Lower deck back, concourse back, upper front / back, outer block start (all `d`, local). */
export function sideDepths(s:S2Side){
 const lowerBack=s.inner+P.lower.rows*P.lower.rowDepth,concourseBack=lowerBack+P.concourse.width;
 const upperFront=lowerBack-P.upper.overhang,upperBack=upperFront+P.upper.rows*P.upper.rowDepth;
 return {lowerBack,concourseBack,upperFront,upperBack,outerStart:Math.max(concourseBack,upperBack)};
}
/** Row i's top (local height). */
export const lowerRowTop=(i:number)=>P.lower.rise*(i+1);
export const upperRowTop=(i:number)=>P.upper.frontY+P.upper.rise*(i+1);

/** Local (side frame) -> world x / z, and a local height -> world y (THE one place baseY is added). */
export function s2World(s:S2Side,d:number,a:number,h=0){const c=P.centre;
 return s.axis==='x'?{x:c.x+d*s.out,z:c.z+a,y:P.baseY+h}:{x:c.x+a,z:c.z+d*s.out,y:P.baseY+h};}
/** A world box from a side-frame rectangle (d0..d1 out, a0..a1 along) and local heights h0..h1. */
export type WBox={x:number;z:number;w:number;d:number;y0:number;y1:number};
export function worldBox(s:S2Side,d0:number,d1:number,a0:number,a1:number,h0:number,h1:number):WBox{
 const p=s2World(s,(d0+d1)/2,(a0+a1)/2,h0),ext=Math.abs(d1-d0),along=Math.abs(a1-a0);
 return s.axis==='x'?{x:p.x,z:p.z,w:ext,d:along,y0:p.y,y1:P.baseY+h1}:{x:p.x,z:p.z,w:along,d:ext,y0:p.y,y1:P.baseY+h1};}
/** The yaw a plane needs to face OUT of a side (its +z normal pointing away from the pitch). */
export const outYaw=(s:S2Side)=>s.axis==='x'?(s.out>0?Math.PI/2:-Math.PI/2):(s.out>0?0:Math.PI);

/** Split [from, to] round the cuts (each [c0, c1]). */
export function spans(from:number,to:number,cuts:readonly (readonly [number,number])[]){const out:[number,number][]=[];let at=from;
 for(const [c0,c1] of [...cuts].sort((p,q)=>p[0]-q[0])){if(c0>at)out.push([at,Math.min(c0,to)]);at=Math.max(at,c1);}if(to>at)out.push([at,to]);return out.filter(([p,q])=>q-p>1e-6);}

/** stadium-shape: the corners are stands now (no low perimeter walls between the stands): kept for its callers, always empty. */
export function cornerRuns(_s:S2Side):[number,number][]{return [];}

/** stadium-shape: THE CORNERS. A corner q (x sign, z sign) joins the x-axis side (east / west) at t = 0 and the z-axis side (north /
 *  south) at t = 1. A profile point is given by its depth on BOTH sides (dE on the east/west side, dN on the north/south side: the same
 *  `delta` from each side's front row gives (inner + delta) on each); `cornerXZ` follows the facets (piecewise linear between points of
 *  the quarter-ellipse round (cx, cz) with semi-axes dE - cx, dN - cz). */
export type CornerQ={id:string;sx:1|-1;sz:1|-1};
export const s2Corners=():CornerQ[]=>[{id:'ne',sx:1,sz:-1},{id:'se',sx:1,sz:1},{id:'sw',sx:-1,sz:1},{id:'nw',sx:-1,sz:-1}];
export const cornerSides=(q:CornerQ)=>({xs:sideById(q.sx>0?'east':'west'),zs:sideById(q.sz>0?'south':'north')});
/** Local (unsigned) corner centre: the ends of the four straight stands. */
export const cornerC=(q:CornerQ)=>{const {xs,zs}=cornerSides(q);return {cx:zs.span,cz:xs.span};};
/** The depth pair of a common delta (from the front row). */
export const cornerWallD=(q:CornerQ):[number,number]=>{const {xs,zs}=cornerSides(q);return [xs.wall,zs.wall];};
export function cornerXZ(q:CornerQ,t:number,dE:number,dN:number){const F=P.corner.facets,n=F.length-1,u=Math.min(n-1e-9,Math.max(0,t*n)),k=Math.floor(u),f=u-k,{cx,cz}=cornerC(q);
 const e=(deg:number)=>{const th=deg*Math.PI/180;return [cx+Math.cos(th)*(dE-cx),cz+Math.sin(th)*(dN-cz)];},a=e(F[k]),b=e(F[k+1]);
 return {x:P.centre.x+q.sx*(a[0]+(b[0]-a[0])*f),z:P.centre.z+q.sz*(a[1]+(b[1]-a[1])*f)};}
/** The corner's gate axis: the middle facet's midpoint on the outer wall (world), its outward normal and its tangent (unit, world). */
const axes=new Map<string,{P:S2Params;a:ReturnType<typeof cornerAxis0>}>();
export function cornerAxis(q:CornerQ){const c=axes.get(q.id);if(c&&c.P===P)return c.a;const a=cornerAxis0(q);axes.set(q.id,{P,a});return a;}
function cornerAxis0(q:CornerQ){const [wE,wN]=cornerWallD(q),m=Math.floor((P.corner.facets.length-1)/2)/(P.corner.facets.length-1),
 m1=(Math.floor((P.corner.facets.length-1)/2)+1)/(P.corner.facets.length-1),a=cornerXZ(q,m,wE,wN),b=cornerXZ(q,m1,wE,wN),W=cornerXZ(q,(m+m1)/2,wE,wN);
 let tx=b.x-a.x,tz=b.z-a.z;const l=Math.hypot(tx,tz);tx/=l;tz/=l;let nx=tz,nz=-tx;if(nx*(W.x-P.centre.x)+nz*(W.z-P.centre.z)<0){nx=-nx;nz=-nz;}
 return {x:W.x,z:W.z,nx,nz,tx,tz,tMid:(m+m1)/2};}
/** Where the line at signed offset `off` (along the tangent) from the gate axis crosses the profile ring (dE, dN): its t (0..1). */
export function cornerCutT(q:CornerQ,dE:number,dN:number,off:number){const A=cornerAxis(q),g=(t:number)=>{const p=cornerXZ(q,t,dE,dN);return (p.x-A.x)*A.tx+(p.z-A.z)*A.tz-off;};
 let lo=0,hi=1;const glo=g(lo);if(glo*g(hi)>0)return Math.abs(glo)<Math.abs(g(hi))?0:1;for(let i=0;i<40;i++){const mid=(lo+hi)/2;if((g(mid)>0)===(glo>0))lo=mid;else hi=mid;}return (lo+hi)/2;}
/** A world point's corner (or null) and its corner delta (the profile ring through it: 0 = front row line; the wall is NOT on a common
 *  delta: test it with `inCornerWall`). Solves the faceted ring numerically (monotone in delta). */
export function cornerOf(x:number,z:number):CornerQ|null{const lx=x-P.centre.x,lz=z-P.centre.z;
 for(const q of s2Corners()){const {cx,cz}=cornerC(q);if(lx*q.sx>cx-1e-9&&lz*q.sz>cz-1e-9)return q;}return null;}
/** The corner RING family: u = the common delta from the front row up to the outer block's inner face (outerStart), then on to the
 *  outer wall over `wallU - outerStart` (the two sides' outer blocks differ in depth: 18.5 / 21 m). Every ring is a faceted ellipse. */
/** A corner's constants (cached per parameter set: the raster and the walk data call the ring maths tens of thousands of times). */
const kits=new Map<string,{P:S2Params;xi:number;zi:number;o:number;wE:number;wN:number;wU:number;cx:number;cz:number}>();
function kit(q:CornerQ){let k=kits.get(q.id);if(k&&k.P===P)return k;const {xs,zs}=cornerSides(q),o=sideDepths(sideById('east')).outerStart-sideById('east').inner;
 k={P,xi:xs.inner,zi:zs.inner,o,wE:xs.wall,wN:zs.wall,wU:((xs.wall-xs.inner)+(zs.wall-zs.inner))/2,cx:zs.span,cz:xs.span};kits.set(q.id,k);return k;}
export function cornerDU(q:CornerQ,u:number):[number,number]{const k=kit(q);
 if(u<=k.o)return [k.xi+u,k.zi+u];const f=(u-k.o)/(k.wU-k.o);return [k.xi+k.o+f*(k.wE-k.xi-k.o),k.zi+k.o+f*(k.wN-k.zi-k.o)];}
export const cornerWallU=(q:CornerQ)=>kit(q).wU;
/** A point's ring in corner q: u (bisection: monotone outward) and t (0..1 along the corner). */
export function cornerRing(q:CornerQ,x:number,z:number){const {cx,cz}=kit(q),lx=(x-P.centre.x)*q.sx-cx,lz=(z-P.centre.z)*q.sz-cz;
 const ang=Math.atan2(lz,lx)*180/Math.PI,F=P.corner.facets,n=F.length-1;let k=0;while(k<n-1&&ang>F[k+1])k++;
 const c0=Math.cos(F[k]*Math.PI/180),s0=Math.sin(F[k]*Math.PI/180),c1=Math.cos(F[k+1]*Math.PI/180),s1=Math.sin(F[k+1]*Math.PI/180);
 const K=kit(q),at=(u:number)=>{let dE:number,dN:number;if(u<=K.o){dE=K.xi+u;dN=K.zi+u;}else{const f=(u-K.o)/(K.wU-K.o);dE=K.xi+K.o+f*(K.wE-K.xi-K.o);dN=K.zi+K.o+f*(K.wN-K.zi-K.o);}
  const a0=c0*(dE-cx),a1=s0*(dN-cz),ex=c1*(dE-cx)-a0,ez=s1*(dN-cz)-a1;return (lx-a0)*ez-(lz-a1)*ex;};// > 0: outside that ring's chord (cornerDU inlined: hot)
 let lo=-1.4,hi=K.wU+30;for(let i=0;i<22;i++){const mid=(lo+hi)/2;if(at(mid)>0)lo=mid;else hi=mid;}
 return {u:(lo+hi)/2,t:(k+Math.max(0,Math.min(1,(ang-F[k])/(F[k+1]-F[k]))))/n};}
/** Inside the bowl's rounded outer wall (world), with a margin (> 0: that far inside it). */
export function inS2Bowl(x:number,z:number,m=0){const lx=Math.abs(x-P.centre.x),lz=Math.abs(z-P.centre.z),f=P.footprint;
 if(lx>f.halfX-m||lz>f.halfZ-m)return false;const q=cornerOf(x,z);if(!q)return true;return cornerRing(q,x,z).u<cornerWallU(q)-m;}

/** stadium-shape: the collision / walk-data RASTER of a corner region (all the island's colliders and walk rects are axis-aligned).
 *  The region (a test on the corner ring: `inside(s, t, x, z)`) is cut into z-strips of `step` m; each strip's x-runs are the boxes.
 *  mode 'in' = conservative (inside for every z of the strip: colliders never stand on walkable ground), 'any' = covering (floors, rails:
 *  no hole). Neighbouring strips with near-equal runs merge (the run kept conservative / covering). */
const fields=new Map<string,{P:S2Params;f:Float64Array;nx:number;nz:number}>();
/** The ring (u, t) on the raster's sample grid, once per corner (x every .3 m; z at every strip's two edges + middle). */
function cornerField(q:CornerQ,step:number){const key=q.id+'|'+step,c0=fields.get(key);if(c0&&c0.P===P)return c0;const k=kit(q),dx=.4,nx=Math.floor((k.wE+1-k.cx)/dx)+1,ns=Math.ceil((k.wN+1-k.cz)/step),nz=ns*3,f=new Float64Array(nx*nz*2);
 for(let j=0;j<ns;j++){const za=k.cz+j*step,zb=Math.min(k.wN+1,za+step),zs=[za+.01,(za+zb)/2,zb-.01];for(let m=0;m<3;m++)for(let i=0;i<nx;i++){const X=P.centre.x+q.sx*(k.cx+i*dx),Z=P.centre.z+q.sz*zs[m],r=cornerRing(q,X,Z),o=((j*3+m)*nx+i)*2;f[o]=r.u;f[o+1]=r.t;}}
 const v={P,f,nx,nz};fields.set(key,v);return v;}
export function cornerRaster(q:CornerQ,inside:(u:number,t:number,x:number,z:number)=>boolean,mode:'in'|'any',step=.75,thin=false):{x:number;z:number;w:number;d:number}[]{
 const {cx,cz,wE,wN}=kit(q),c=P.centre,dx=.4,x0=cx,x1=wE+1,z0=cz,z1=wN+1,strips:{a:number;b:number;runs:[number,number][]}[]=[],F=cornerField(q,step);let j=-1;
 for(let za=z0;za<z1-1e-9;za+=step){j++;const zb=Math.min(z1,za+step),zs=[za+.01,(za+zb)/2,zb-.01];const runs:[number,number][]=[];let open:number|null=null;
  for(let i=0,lx=x0;i<F.nx;i++,lx=x0+i*dx){const hits=zs.map((lz,m)=>{const X=c.x+q.sx*(lx),Z=c.z+q.sz*lz,o=((j*3+m)*F.nx+i)*2;return inside(F.f[o],F.f[o+1],X,Z);}),on=mode==='in'?hits.every(Boolean):hits.some(Boolean);
   if(on&&open===null)open=lx;if(!on&&open!==null){runs.push([open,lx-dx]);open=null;}}
  if(open!==null)runs.push([open,x1]);
  // 'in' boxes stop half a sample short at their ends; 'any' boxes reach half a sample past them
  const pad=mode==='in'?0:thin?dx/2:dx;/* thin (rails): the hit samples only (.4 m apart: under a walker's .64 m) */strips.push({a:za,b:zb,runs:runs.map(([p,r])=>[Math.max(x0,p-pad),r+pad] as [number,number]).filter(([p,r])=>r-p>1e-6)});}
 // thin (rails): a run that does not touch the previous strip's nearest run is stretched to meet it (no diagonal gap a walker could find)
 if(thin)for(let i=1;i<strips.length;i++)for(const r of strips[i].runs){const prev=strips[i-1].runs;if(!prev.length)continue;
  const near=prev.reduce((b,p)=>Math.min(Math.abs(p[0]-r[1]),Math.abs(p[1]-r[0]))<Math.min(Math.abs(b[0]-r[1]),Math.abs(b[1]-r[0]))?p:b);
  if(near[1]<r[0])r[0]=near[1];else if(near[0]>r[1])r[1]=near[0];}
 // merge consecutive strips with the same number of runs whose ends move < .3 m
 const out:{x:number;z:number;w:number;d:number}[]=[];let cur:{a:number;b:number;runs:[number,number][]}|null=null;
 const flush=()=>{if(!cur)return;for(const [p,r] of cur.runs){const X0=c.x+q.sx*p,X1=c.x+q.sx*r,Z0=c.z+q.sz*cur.a,Z1=c.z+q.sz*cur.b;
  out.push({x:(X0+X1)/2,z:(Z0+Z1)/2,w:Math.abs(X1-X0),d:Math.abs(Z1-Z0)});}cur=null;};
 for(const st of strips){if(cur&&cur.runs.length===st.runs.length&&cur.runs.every(([p,r],i)=>Math.abs(p-st.runs[i][0])<.3&&Math.abs(r-st.runs[i][1])<.3)){
   cur={a:cur.a,b:st.b,runs:cur.runs.map(([p,r],i)=>mode==='in'?[Math.max(p,st.runs[i][0]),Math.min(r,st.runs[i][1])]:[Math.min(p,st.runs[i][0]),Math.max(r,st.runs[i][1])])};continue;}
  flush();cur={...st};}
 flush();return out.filter(b=>b.w>1e-3&&b.d>1e-3);}
/** Corner deltas (common to both sides): the lower deck, the mid concourse, the upper deck, the outer block. */
export function cornerDeltas(){const e=sideById('east'),D=sideDepths(e);return {lowerBack:D.lowerBack-e.inner,upperFront:D.upperFront-e.inner,upperBack:D.upperBack-e.inner,outerStart:D.outerStart-e.inner};}
/** Is (x, z) in corner q's gate corridor (the tunnel through the outer block: half `tunnelHalf`; the vomitory through the lower deck:
 *  half `vomHalf`)? `half` picks which. */
export function inCornerCorridor(q:CornerQ,x:number,z:number,half:number){const A=cornerAxis(q);return Math.abs((x-A.x)*A.tx+(z-A.z)*A.tz)<half&&(x-A.x)*A.nx+(z-A.z)*A.nz<.5;}

/** Gates: world anchor (the opening's centre on the wall line, on the ground), the way OUT (unit), the opening width. */
export type S2Gate=S2GateDef&{x:number;z:number;y:number;outX:number;outZ:number;alongX:number;alongZ:number};
export function s2Gates():S2Gate[]{
 const list:S2GateDef[]=[...P.gates,...P.sides.flatMap(s=>s.passages.map(p=>({id:p.id,name:p.name,side:s.id,a:p.a,width:p.half*2,passage:true})))];
 return list.map(g=>{if(g.corner){/* stadium-shape: the tunnel mouth on the corner's middle facet */const q=s2Corners().find(c=>c.sx===g.corner![0]&&c.sz===g.corner![1])!,A=cornerAxis(q);
   return {...g,x:A.x,z:A.z,y:P.baseY,outX:A.nx,outZ:A.nz,alongX:A.tx,alongZ:A.tz};}
  const s=sideById(g.side),p=s2World(s,s.wall,g.a),o=s2World(s,s.wall+1,g.a),q=s2World(s,s.wall,g.a+1);
  return {...g,x:p.x,z:p.z,y:p.y,outX:o.x-p.x,outZ:o.z-p.z,alongX:q.x-p.x,alongZ:q.z-p.z};});
}

/** Store fronts (for job S2: the rooms / tap panels hang off these): door, window, sign zone, partner tag; world, facing out. */
export type S2Store={id:string;label:string;side:SideId;yaw:number;
 door:{x:number;z:number;y:number;w:number;h:number};window:{x:number;z:number;y:number;w:number;h:number};
 sign:{x:number;z:number;y:number;w:number;h:number};tag:{x:number;z:number;y:number;w:number;h:number};
 /** the recess floor (where a player stands at the window) */front:{x:number;z:number;y:number}};
export function s2Stores():S2Store[]{const out:S2Store[]=[],S=P.store;
 for(const s of P.sides)for(const st of s.stores){const lo=Math.min(st.a0,st.a1),hi=Math.max(st.a0,st.a1),face=s.wall-S.recess,mid=(lo+hi)/2;
  // door at the end of the bay nearest the main entrance, window filling the rest
  const doorA=Math.abs(lo)<Math.abs(hi)?lo+S.window.margin+S.door.w/2:hi-S.window.margin-S.door.w/2,dir=Math.sign(mid-doorA);
  const w0=doorA+dir*(S.door.w/2+.8),w1=(dir>0?hi:lo)-dir*S.window.margin,wm=(w0+w1)/2,ww=Math.abs(w1-w0);
  const at=(a:number,h:number)=>s2World(s,face+.02,a,h);
  out.push({id:st.id,label:st.label,side:s.id,yaw:outYaw(s),
   door:{...at(doorA,S.door.h/2),w:S.door.w,h:S.door.h},window:{...at(wm,(S.window.h0+S.window.h1)/2),w:ww,h:S.window.h1-S.window.h0},
   sign:{...at(mid,(S.sign.h0+S.sign.h1)/2),w:hi-lo-1,h:S.sign.h1-S.sign.h0},
   tag:{...at(hi-.6-S.tag.w/2,S.sign.h0-.2-S.tag.h/2),w:S.tag.w,h:S.tag.h},
   front:s2World(s,s.wall+.8,mid,0)});}
 return out;}

/** The fascia (the MLS GO Stadium sign) and the empty partner frames, on the east facade, world, facing out. */
export function s2Facade(){const s=sideById('east'),F=P.fascia,at=(a:number,h:number)=>s2World(s,s.wall+.06,a,h);
 return {yaw:outYaw(s),sign:{...at(0,F.y),w:F.w,h:F.h},frame:{...s2World(s,s.wall+.03,0,F.y),w:F.w+2*F.frame,h:F.h+2*F.frame},
  partners:P.partnerFrames.map(f=>({id:f.id,label:'Store partner',...at(f.a,f.y),w:f.w,h:f.h}))};}

/** The forecourt (fan plaza) rectangle in front of the main entrance, world. */
export function s2Forecourt(){return {...P.forecourt,y:P.baseY};}

/** The whole footprint (world rectangle) and the stand-in platform under it (`&s1_platform=1`, until the new land exists). */
export function s2Footprint(){const c=P.centre,f=P.footprint;return {minX:c.x-f.halfX,maxX:c.x+f.halfX,minZ:c.z-f.halfZ,maxZ:c.z+f.halfZ};}
export function s2Platform(){const f=s2Footprint(),fc=s2Forecourt(),m=8;return {minX:f.minX-m,maxX:fc.maxX,minZ:f.minZ-m,maxZ:f.maxZ+m,y:P.baseY};}

/** stadium-decks: the walking route up, per deck side, in the SIDE frame (d out, a along, local heights): the stair cut in the outer
 *  block, its treads, the vomitories. `s2Decks()` turns them into the world's walk data. */
export function deckFrame(s:S2Side){const K=P.decks,D=sideDepths(s),A=s.passages[0]?.half??0,St=K.stair,n=Math.round(P.concourse.top/St.rise);
 const t0=A+St.flat,t1=t0+n*St.tread,a1=t1+St.landing,mid=P.concourse.top,aisleH=upperRowTop(0),aisleBack=D.upperFront+K.aisle.depth;
 const V=K.vom,run=V.treads*V.tread,len=run+V.landing;
 /* a vomitory (side frame): treads over d0..d1 (the parapet's back .. width), from `af` (foot, a) towards `dir` to `at` (the top), the landing
    at..ae over aisleBack..d1 at the aisle's height; a0..a1 its whole a range (the upper rows 6-8 are cut over it, rows 3-5 over the landing) */
 const voms=P.decks.stairs.includes(s.id)?V.at.map(va=>{const dir=(va<0?-1:1) as 1|-1,af=va-dir*len/2,at=af+dir*run,ae=af+dir*len;
  return {dir,af,at,ae,a0:Math.min(af,ae),a1:Math.max(af,ae),la0:Math.min(at,ae),la1:Math.max(at,ae),d0:D.lowerBack+K.rail.t,d1:D.lowerBack+V.width,
   /** tread k (1..treads): its a range */tread:(k:number)=>{const p=af+dir*(k-1)*V.tread,q=af+dir*k*V.tread;return [Math.min(p,q),Math.max(p,q)] as [number,number];}};}):[];
 return {D,mid,aisleH,aisleBack,stair:{d0:D.outerStart,d1:D.outerStart+St.width,a0:A,t0,t1,a1,n},
  voms,vomRise:(aisleH-mid)/V.treads,stairs:P.decks.stairs.includes(s.id)};}
export const deckSides=()=>P.sides.filter(s=>P.decks.sides.includes(s.id));
/** stadium-stands: a side's radial aisles (along-side spans): `lower` (the crowd table's) and `upper` (up to the rooftop). */
const aisleMemo=new Map<string,{P:S2Params;v:{lower:[number,number][];upper:[number,number][]}}>();
export function standAisles(s:S2Side){const c=aisleMemo.get(s.id);if(c&&c.P===P)return c.v;const v=standAisles0(s);aisleMemo.set(s.id,{P,v});return v;}
function standAisles0(s:S2Side){const L=P.stands.lower,U=P.stands.upper;
 return {lower:L.aisles[s.id].map(a=>[a-L.width/2,a+L.width/2] as [number,number]),upper:U.aisles[s.id].map(a=>[a-U.width/2,a+U.width/2] as [number,number])};}
/** stadium-stands: (x, z) on corner q's upper-deck aisle (the middle facet's axis, P.stands.corner.width wide; + m). */
export function inCornerAisle(q:CornerQ,x:number,z:number,m=0){const A=cornerAxis(q);return Math.abs((x-A.x)*A.tx+(z-A.z)*A.tz)<P.stands.corner.width/2+m;}
export type DeckRect={x:number;z:number;w:number;d:number;id:string};
/** The walk data (world): `surfaces` = the stair's treads + landing (walk surfaces AND obstacles: nothing walkable under them, the island's
 *  stair mechanism, stepAccess); `canopies` = floors over walkable ground (mid concourse over the ground concourse, the vomitories' treads,
 *  the aisle: a floor only from its own level, CANOPY_STEP); `rails` = height bands (floor..top, world) that block only a walker between
 *  them: parapets, the back walls at the decks' levels, the stair sides, the bench footprints (thin: never a landing surface). */
/** stadium-fix6: the deck back / end walls' rail bands stop 2.5 m over their floor (they were the outer block's full 22.6 m): blocking is
 *  unchanged (a walker's jump apex is 1.15 m), but the walk camera's occlusion probe reads the same boxes (world.walls), and a
 *  22.6 m box over the mid concourse / aisle showed the "you are hidden" arrow over a visible player (the stand above is dropped out). */
export const WALL_OCC=2.5;
/** stadium-shape2: the stair from the rim down to the upper cross aisle on deck side s (local d / a, heights over the base): a strip
 *  `stairW` wide at a = `stairA`. From the aisle's back line it climbs 16 steps (0.35 m rise) through a slot cut in rows 3-7 to row 8's
 *  top, then each row is a step plus a half-step on its back half (row 15: two thirds), the last 0.3 m onto the rim. Each step is a
 *  canopy (CANOPY_STEP 0.4: stood on from the one below); `geo` = the step blocks drawn (parts.ts), the row tops carry the rest. */
export function rimStair(s:S2Side){const D=sideDepths(s),F=deckFrame(s),U=P.upper,O=P.outer,a0=O.stairA-O.stairW/2,a1=O.stairA+O.stairW/2;
 const steps:{d0:number;d1:number;h:number;geo:boolean}[]=[],firstRow=Math.round((F.aisleBack-D.upperFront)/U.rowDepth),slotRows=5,slotEnd=F.aisleBack+slotRows*U.rowDepth;
 const n=Math.round((upperRowTop(firstRow+slotRows)-F.aisleH)/.35),dd=(slotEnd-F.aisleBack)/n;
 for(let k=0;k<n;k++)steps.push({d0:F.aisleBack+k*dd,d1:F.aisleBack+(k+1)*dd,h:F.aisleH+(upperRowTop(firstRow+slotRows)-F.aisleH)*(k+1)/n,geo:true});
 for(let i=firstRow+slotRows;i<U.rows;i++){const d0=D.upperFront+i*U.rowDepth,T=upperRowTop(i);
  if(i<U.rows-1){steps.push({d0,d1:d0+.5,h:T,geo:false},{d0:d0+.5,d1:d0+1,h:T+U.rise/2,geo:true});}
  else{const r=(O.top-T)/3;steps.push({d0,d1:d0+1/3,h:T,geo:false},{d0:d0+1/3,d1:d0+2/3,h:T+r,geo:true},{d0:d0+2/3,d1:d0+1,h:T+2*r,geo:true});}}
 return {a0,a1,slotEnd,steps};}
export function s2Decks(){const K=P.decks,R=K.rail,surfaces:(DeckRect&{height:number;stepAccess?:true})[]=[],canopies:(DeckRect&{height:number})[]=[],rails:(DeckRect&{floor:number;top:number})[]=[];
 const B=P.baseY,rect=(s:S2Side,d0:number,d1:number,a0:number,a1:number,id:string):DeckRect=>{const b=worldBox(s,d0,d1,a0,a1,0,1);return {x:b.x,z:b.z,w:b.w,d:b.d,id};};
 for(const s of deckSides()){const F=deckFrame(s),{D,mid,aisleH}=F,S=F.stair,St=K.stair,id=s.id;
  const band=(lo:number,hi:number)=>({floor:B+lo+.2,top:B+hi});// a walker is blocked while floor-.2 <= height < top (rooftopTravel props)
  const midBand=band(mid-R.below-.2,mid+R.h),highBand=band(mid-R.below-.2,mid+WALL_OCC),aisleBand=band(aisleH-R.below-.2,aisleH+R.h),aisleHigh=band(aisleH-R.below-.2,aisleH+WALL_OCC),stairBand=band(.4,mid+R.h);
  if(F.stairs){
  // ground -> mid: treads + landing in the outer block (side open to the ground concourse at the foot, a rail along it from the third tread)
  for(let k=1;k<=S.n;k++)surfaces.push({...rect(s,S.d0,S.d1,S.t0+(k-1)*St.tread,S.t0+k*St.tread,id+'-tread-'+k),height:B+St.rise*k,stepAccess:true});
  surfaces.push({...rect(s,S.d0,S.d1,S.t1,S.a1,id+'-landing'),height:B+mid});
  const edge=S.t0+2*St.tread;
  rails.push({...rect(s,S.d0-R.t,S.d0,-s.span,edge,id+'-mid-back-n'),...highBand},{...rect(s,S.d0-R.t,S.d0,edge,S.t1,id+'-stair-edge'),...stairBand},
   {...rect(s,S.d0-R.t,S.d0,S.a1,s.span,id+'-mid-back-s'),...highBand},{...rect(s,S.d1-R.t,S.d1,S.a0,S.a1,id+'-stair-side'),...stairBand,top:B+mid+WALL_OCC}/* stadium-shape: fix6's recipe (the wrong 'hidden' arrow at the landing) */,
   {...rect(s,S.d0,S.d1,S.a1-R.t,S.a1,id+'-landing-end'),...highBand});}
  else rails.push({...rect(s,D.outerStart-R.t,D.outerStart,-s.span,s.span,id+'-mid-back'),...highBand});
  // the mid concourse (over the ground concourse) + its pitch parapet. stadium-shape: no end walls: it runs on through the corners
  canopies.push({...rect(s,D.lowerBack,D.outerStart,-s.span,s.span,id+'-mid'),height:B+mid});
  const SA=standAisles(s);for(const [a0,a1] of spans(-s.span,s.span,SA.lower))rails.push({...rect(s,D.lowerBack,D.lowerBack+R.t,a0,a1,id+'-parapet'),...midBand});/* stadium-stands: open at the lower aisles' heads */
  // vomitories: treads up from the mid concourse to a landing that joins the aisle; side walls enclose the space under them
  /* stadium-shape4: the vomitory stairs run along the concourse against the parapet (deckFrame voms): treads + landing are canopies; rails
     (fix6's recipe: tread segments, each topped 1.1 m over its highest tread) on the concourse side and the pitch side, across the landing's
     far end and along its edge over the void beside the treads; the space under them is closed by those rails + the parapet */
  for(const [j,v] of F.voms.entries()){const T=K.vom.treads;for(let k=1;k<=T;k++){const [p,q]=v.tread(k);canopies.push({...rect(s,v.d0,v.d1,p,q,id+'-vom'+j+'-'+k),height:B+mid+F.vomRise*k});}
   canopies.push({...rect(s,F.aisleBack,v.d1,v.la0,v.la1,id+'-vom'+j+'-landing'),height:B+aisleH});
   /* stadium-shape4: one segment per tread (the fix6 recipe made finer: each topped 1.1 m over its own tread, so a deck player next to
      the stair is not "hidden" by rail box that stands up to 1 m over the drawn handrail) */
   for(let k0=0;k0<T;k0+=1){const k1=Math.min(T,k0+1),[p0,p1]=v.tread(k0+1),[q0,q1]=v.tread(k1),a0=Math.min(p0,q0),a1=Math.max(p1,q1),b=band(mid-R.below-.2,mid+F.vomRise*k1+R.h);
    rails.push({...rect(s,v.d1-R.t,v.d1,a0,a1,id+'-vom'+j+'-side'),...b},{...rect(s,v.d0-R.t,v.d0,a0,a1,id+'-vom'+j+'-edge'),...b});}
   const lb=band(mid-R.below-.2,aisleH+R.h),endA=v.dir>0?[v.ae,v.ae+R.t]:[v.ae-R.t,v.ae],nearA=v.dir>0?[v.at-.4,v.at]:[v.at,v.at+.4];/* .4 m: it overlaps the top tread's edge rail (no gap between the two) */
   rails.push({...rect(s,v.d1-R.t,v.d1,v.la0,v.la1,id+'-vom'+j+'-side'),...lb},{...rect(s,F.aisleBack,v.d1,endA[0],endA[1],id+'-vom'+j+'-end'),...lb},
    {...rect(s,F.aisleBack,v.d0,nearA[0],nearA[1],id+'-vom'+j+'-edge'),...band(aisleH-R.below-.2,aisleH+R.h)});}
  // the upper deck's cross aisle (its front rows made flat), the front parapet, the rows behind (no ends: the corners continue it)
  canopies.push({...rect(s,D.upperFront,F.aisleBack,-s.span,s.span,id+'-aisle'),height:B+aisleH});
  rails.push({...rect(s,D.upperFront-.3,D.upperFront,-s.span-.6,s.span+.6,id+'-aisle-front'),...aisleBand});/* stadium-shape4: on the drawn parapet (as the corners': no seam gap) */
  const RS=F.stairs?rimStair(s):null,stairCut=RS?[[RS.a0,RS.a1] as const]:[];for(const [a0,a1] of spans(-s.span-3,s.span+3,[...F.voms.map(v=>[v.la0,v.la1] as const),...stairCut,...SA.upper,...s2SkyboxCut(s)/* stadium-stands: aisle heads; stadium-skybox: its doors */]))rails.push({...rect(s,F.aisleBack,F.aisleBack+.3,a0,a1,id+'-aisle-back'),...band(aisleH-R.below-.2,aisleH+R.h+.1)});/* stadium-shape4: occluder band floor+1.2 *//* stadium-shape4: 3 m into the corners (no seam gap with their raster: behind the curving line), on the first row's riser */
  /* stadium-shape2: THE RIM on this side (canopy at the top; the E / W stair shaft stays an open hole with a rail round it), its two
     parapets, and the stair down to the aisle (canopy steps, a rail along both sides from the aisle to the rim) */
  {const top=P.outer.top,rimBand=band(top-R.below-.2,top+R.h),S2=F.stairs?F.stair:null;
   if(S2){canopies.push({...rect(s,S2.d1,s.wall,-s.span,s.span,id+'-rim-out'),height:B+top});for(const [a0,a1] of spans(-s.span,s.span,[[S2.a0,S2.a1]]))canopies.push({...rect(s,D.outerStart,S2.d1,a0,a1,id+'-rim-in'),height:B+top});
    rails.push({...rect(s,S2.d1,S2.d1+R.t,S2.a0,S2.a1,id+'-rim-shaft'),...rimBand},{...rect(s,D.outerStart,S2.d1,S2.a0-R.t,S2.a0,id+'-rim-shaft'),...rimBand},{...rect(s,D.outerStart,S2.d1,S2.a1,S2.a1+R.t,id+'-rim-shaft'),...rimBand});}
   else canopies.push({...rect(s,D.outerStart,s.wall,-s.span,s.span,id+'-rim'),height:B+top});
   rails.push({...rect(s,s.wall-R.t,s.wall,-s.span,s.span,id+'-rim-outer'),...rimBand});
   for(const [a0,a1] of spans(-s.span,s.span,[...stairCut,...SA.upper]))rails.push({...rect(s,D.outerStart,D.outerStart+R.t,a0,a1,id+'-rim-inner'),...rimBand});/* stadium-stands: + the upper aisles' stair heads */
   if(RS){for(const [k,st] of RS.steps.entries())canopies.push({...rect(s,st.d0,st.d1,RS.a0,RS.a1,id+'-rim-stair-'+k),height:B+st.h});
   /* stadium-open (stair cameras): the side bands follow the steps in 4 pieces (one band up to the rim + 1.1 m showed the "hidden" arrow over
      a visible walker while the stair camera eased in at the foot); a piece's band covers its steps' lowest .. highest + rail height */
   const L4=(D.outerStart-F.aisleBack)/4;for(let k=0;k<4;k++){const d0=F.aisleBack+k*L4,d1=d0+L4,hs=RS.steps.filter(st=>st.d1>d0-.3&&st.d0<d1+.3).map(st=>st.h),lo=Math.min(aisleH,...hs),hi=k===3?top:Math.max(...hs);
    for(const [a0,a1] of [[RS.a0-R.t,RS.a0],[RS.a1,RS.a1+R.t]])rails.push({...rect(s,d0,d1,a0,a1,id+'-rim-stair-side'),...band(lo-R.below,hi+R.h)});}}}
  // hang-out benches (the island bench, two side by side facing the pitch): one footprint each spot
  for(const sp of K.spots)if(sp.side===s.id)rails.push({...rect(s,deckBenchD(s),deckBenchD(s)+.7,sp.a-2,sp.a+2,id+'-bench'),...midBand});}
 // stadium-shape: THE CORNERS carry both levels on round (the raster: axis-aligned rects over the faceted rings): the mid concourse floor
 // (lowerBack .. outerStart) with its parapet on the lower deck's back line and the outer block's face behind; the upper aisle (upperFront ..
 // aisle back) with its front parapet and the rows behind it
 {const e=sideById('east'),DE=sideDepths(e),C=cornerDeltas(),aisleU=DE.upperFront-e.inner+K.aisle.depth,mid=P.concourse.top,aisleH=upperRowTop(0);
  const band=(lo:number,hi:number)=>({floor:B+lo+.2,top:B+hi}),line=(u0:number,w:number)=>(u:number)=>u>u0-w&&u<u0+w;
  for(const q of s2Corners()){const id='corner-'+q.id;
   for(const r of cornerRaster(q,u=>u>C.lowerBack-.2&&u<C.outerStart+.2,'any'))canopies.push({...r,id:id+'-mid',height:B+mid});
   for(const r of cornerRaster(q,line(C.lowerBack+R.t/2,.25),'any',.5,true))rails.push({...r,id:id+'-parapet',...band(mid-R.below-.2,mid+R.h)});
   for(const r of cornerRaster(q,line(C.outerStart-R.t/2,.25),'any',.5,true))rails.push({...r,id:id+'-mid-back',...band(mid-R.below-.2,mid+WALL_OCC)});
   for(const r of cornerRaster(q,u=>u>C.upperFront-.2&&u<aisleU+.2,'any'))canopies.push({...r,id:id+'-aisle',height:B+aisleH});
   /* stadium-shape4 (owner on the bike: "unable to go all the way around"): the aisle's rails in the corners are drawn thin (a .3 m band
      on the drawn parapet / the first row's riser, finer strips; was .5 inside the walk: the raster's staircase ate the 3 m aisle down to 1.6 m) */
   for(const r of cornerRaster(q,line(C.upperFront-.15,.22),'any',.35,true))rails.push({...r,id:id+'-aisle-front',...band(aisleH-R.below-.2,aisleH+R.h)});/* on the drawn parapet (uf-.3 .. uf) */
   for(const r of cornerRaster(q,(u,_t,x,z)=>line(aisleU+.12,.22)(u)&&!inCornerAisle(q,x,z,.35),'any',.35,true))rails.push({...r,id:id+'-aisle-back',...band(aisleH-R.below-.2,aisleH+WALL_OCC)});/* on the first row's riser */
   /* stadium-shape2: the rim round the corner (its ring from the outer block's inner face to the wall) and its two parapets */
   const top=P.outer.top,wU=cornerWallU(q),rimBand=band(top-R.below-.2,top+R.h);
   /* stadium-stands: the rim's corner floor no longer overhangs the top seat row: conservative ('in') at the inner edge, covering ('any') from
      1.5 m out; the first 1.5 m behind the rear wall is the stands field's own rim strip (standsWalk.ts), exact on the faceted ring */
   for(const r of cornerRaster(q,u=>u>C.outerStart&&u<wU-.05,'in'))canopies.push({...r,id:id+'-rim',height:B+top});
   for(const r of cornerRaster(q,u=>u>C.outerStart+1.5&&u<wU-.05,'any'))canopies.push({...r,id:id+'-rim',height:B+top});
   /* night-n4: no floodlight on the corners any more (the banks stand on the east / west rims): the outer parapet alone */
   for(const r of cornerRaster(q,u=>line(wU-R.t/2,.25)(u),'any',.5,true))rails.push({...r,id:id+'-rim-outer',...rimBand});
   for(const r of cornerRaster(q,(u,_t,x,z)=>line(C.outerStart+R.t/2,.25)(u)&&!inCornerAisle(q,x,z),'any',.5,true))rails.push({...r,id:id+'-rim-inner',...rimBand});}}
 /* night-n4 (owner Dec 12: "two screens. one on the north and south end"): the same footprint on both end rims */
 for(const id of ['south','north'] as const){const s=sideById(id),R=K.rail,top=P.outer.top;rails.push({...rect(s,sideDepths(s).outerStart,S2_SCREEN_D+1,-S2_SCREEN_HW,S2_SCREEN_HW,id+'-rim-screen'),floor:B+top-R.below,top:B+top+17.6});}
 /* night-n4: the floodlight banks' strut feet (the only collider they have below the lamp grid, which hangs >= 3 m over the rim floor) */
 for(const m of s2RoofMasts())m.feet.forEach((f,k)=>rails.push({x:f.x,z:f.z,w:.85,d:.85,id:m.id+'-foot'+k,floor:B+P.outer.top-K.rail.below,top:B+P.outer.top+3}));
 {const k=s2SkyboxWalk();canopies.push(...k.canopies);rails.push(...k.rails);}/* stadium-skybox (skybox.ts): the VIP terrace behind the east aisle */
 rails.push(...s2RoofGardenRails());/* ROUND3 R1: the rooftop garden is solid (hedge rows, tree trunks, parasol poles, the two tactics boards) */
 /* round3-merge (R2 3): the West hall's glazed screen centre panel (entrances.ts WEST_SCREEN: d -1, a -2..2, 2.8 m clear) is solid; its two
    glass doorways (a +-2..+-4.6) stay open. Same frame as entranceMouths() (gate centre, out / along unit vectors). */
 {const g=s2Gates().find(q=>q.id==='gate-w');if(g){const l=Math.hypot(g.outX,g.outZ),m=Math.hypot(g.alongX,g.alongZ),ox=g.outX/l,oz=g.outZ/l,ax=g.alongX/m,az=g.alongZ/m,d=-1;
  rails.push({x:g.x+ox*d,z:g.z+oz*d,w:Math.abs(ox)*.2+Math.abs(ax)*4,d:Math.abs(oz)*.2+Math.abs(az)*4,id:'gate-w-screen-panel',floor:B-.5,top:B+2.8});}}
 return {surfaces,canopies,rails};}
/** the big screen on the south rim (parts.ts S2_SCREEN: d 83, legs +-7, frame 21.6 m wide): the rim walk goes round it */
const S2_SCREEN_D=83,S2_SCREEN_HW=14;/* night-merge: the frame +25 % (28 m) */
/** The hang-out bench line (d of the benches' front edge) and the NPC's standing point on the mid concourse (world, with its floor). */
export const deckBenchD=(s:S2Side)=>sideDepths(s).outerStart-2;/* stadium-shape4: against the back wall (was lowerBack + 4: on the concourse's walking line) */
export function s2DeckSpots(){return P.decks.spots.map(sp=>{const s=sideById(sp.side),D=sideDepths(s),p=s2World(s,D.lowerBack+2.2,sp.a+.6,P.concourse.top);
 return {...sp,x:p.x,z:p.z,floor:p.y,yaw:outYaw(s)+Math.PI};});}

/** The camera / region boxes of each side's tall part (upper deck + outer block), world (y absolute). stadium-shape: each side's tall
 *  mesh carries its half of the two corners next to it (t < .5 joins the east / west side, t > .5 the north / south side): its box
 *  reaches over them (the AABB of its straight part + the two half-corners' rings from the upper front to the wall). */
export function sideTallBox(s:S2Side){const D=sideDepths(s),b=worldBox(s,D.upperFront-.3,s.wall+.6,-s.span-1,s.span+1,P.upper.soffit-.5,P.outer.top+1.2);
 let x0=b.x-b.w/2,x1=b.x+b.w/2,z0=b.z-b.d/2,z1=b.z+b.d/2;const C=cornerDeltas();
 for(const q of s2Corners()){const {xs,zs}=cornerSides(q);if(xs.id!==s.id&&zs.id!==s.id)continue;const t0=xs.id===s.id?0:.5,t1=xs.id===s.id?.5:1;
  for(let k=0;k<=10;k++){const t=t0+(t1-t0)*k/10;for(const u of [C.upperFront-.3,cornerWallU(q)+.6]){const [dE,dN]=cornerDU(q,u),p=cornerXZ(q,t,dE,dN);x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z);}}}
 return {x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,y0:b.y0,y1:b.y1};}

/** Named parts for the fly-around presence list (used only with the switch on): world centre + top height. */
export function s2PresenceParts(){const out:{id:string;x:number;z:number;top:number}[]=[];
 for(const s of P.sides){const D=sideDepths(s),u=s2World(s,(D.upperFront+D.upperBack)/2,0),r=s2World(s,(D.outerStart+s.wall)/2,0);
  out.push({id:'upper-deck-'+s.id,x:u.x,z:u.z,top:P.baseY+upperRowTop(P.upper.rows-1)},{id:'rim-'+s.id,x:r.x,z:r.z,top:P.baseY+P.outer.top});}
 /* stadium-shape: the four corner stands */
 for(const q of s2Corners()){const C=cornerDeltas(),[dE,dN]=cornerDU(q,(C.upperFront+C.upperBack)/2),p=cornerXZ(q,.5,dE,dN);out.push({id:'corner-'+q.id,x:p.x,z:p.z,top:P.baseY+upperRowTop(P.upper.rows-1)});}
 for(const g of s2Gates())out.push({id:g.id,x:g.x,z:g.z,top:g.y+P.gate.postH});
 for(const st of s2Stores())out.push({id:st.id,x:st.sign.x,z:st.sign.z,top:st.sign.y+st.sign.h/2});
 const f=s2Facade();out.push({id:'fascia',x:f.sign.x,z:f.sign.z,top:f.sign.y+f.sign.h/2});
 return out;}

/** stadium-S1b (INTEGRATION F7; S1c moved it here from pocketBridges.ts, which must keep no imports: tests/bundle-trim.cjs): the generated
 *  walk-pocket boxes that closed gaps between the OLD bowl's / old gate's colliders (not built with the switch on) are dropped: inside the
 *  new stadium's allowed area or the old bowl's footprint + 6 m (41 of 383 on Dec 7's table). The new bowl's own colliders leave no
 *  pocket (tests/stadium2-walk.cjs). world.ts applies it at the bridge step when the new bowl is mounted. */
export const s2BridgeDropped=(x:number,z:number)=>inS2Allowed(x,z)||Math.abs(x-STADIUM_OLD.x)<STADIUM_OLD.bowlW/2+6&&Math.abs(z-STADIUM_OLD.z)<STADIUM_OLD.bowlL/2+6;
export const s2Bridges=<R extends readonly [number,number,number,number]>(rows:readonly R[]):readonly R[]=>rows.filter(b=>!s2BridgeDropped(b[0],b[1]));

/** stadium-shape3 (owner Dec 11: "the roof top will be updated later with greenery and gardens"): the rooftop's planting zones, DATA ONLY
 *  (unused today: no plants). Per straight side (local side frame: d from the centre, a along) and per corner (ring u from the front row):
 *  the INNER strip along the inner parapet is the walkway, kept clear >= 4 m wide; the OUTER strip up to the facade parapet is the
 *  reserved "garden zone". The walk surface, parapets and rim stairs (s2Decks) stay independent of any later decoration; a garden must
 *  keep clear of the rim stairs (a = stairA +- stairW / 2 + 1 on E / W) and the screen's footprint on the south rim. */
export function s2RooftopZones(){const K=P.outer,WALK=4.5+(P.stands.rim.off+P.stands.rim.depth)/* stadium-stands: the bench strip along the parapet + 4.5 m clear */,masts=s2RoofMasts().flatMap(m=>m.feet.map(f=>({x:f.x,z:f.z,r:S2_ROOF_MAST.keep})))/* night-n4: the banks' strut feet */,
 out:{id:string;kind:'side'|'corner';walk:{d0:number;d1:number};garden:{d0:number;d1:number};a0?:number;a1?:number;keepOut?:{a0:number;a1:number}[];
  /** stadium-shape4: the floodlight mast bases on the outer edge (world, radius): nothing planted / placed within r */mastKeepOut:{x:number;z:number;r:number}[]}[]=[];
 for(const s of P.sides){const D=sideDepths(s),d0=D.outerStart+.35,d1=s.wall-.3;
  out.push({id:s.id,kind:'side',walk:{d0,d1:d0+WALK},garden:{d0:d0+WALK,d1},a0:-s.span,a1:s.span,keepOut:[...(s.id==='east'||s.id==='west'?[{a0:K.stairA-K.stairW/2-1,a1:K.stairA+K.stairW/2+1}]:[]),...standAisles(s).upper.map(([a0,a1])=>({a0:a0-1,a1:a1+1}))/* stadium-stands: the aisles' stair heads */],mastKeepOut:masts});}
 const Cd=cornerDeltas();for(const q of s2Corners()){const u0=Cd.outerStart+.35;out.push({id:q.id,kind:'corner',walk:{d0:u0,d1:u0+WALK},garden:{d0:u0+WALK,d1:cornerWallU(q)-.3},keepOut:[{a0:-P.stands.corner.width/2-1,a1:P.stands.corner.width/2+1}]/* stadium-stands: the corner stair head, metres across the gate axis */,mastKeepOut:masts});}
 return out;}

/** night-n4 (owner Dec 12: "are the lights on top of the building enough and positioned correctly to light up the field?"; agreed: no
 *  more masts, bigger lamp BANKS tilted at the pitch, evenly placed; NIGHT-SPEC.md section 3 / night.ts S2N.bank): EIGHT floodlight banks,
 *  four on the EAST rim and four on the WEST rim at a = S2N.bank.a (the pitch's quarter centres), none on the ends (the two big screens)
 *  or the corners. Each: a wide lamp grid (`w` x 2`hh`, 8 x 3 lenses = two of fieldLighting.ts's 4 x 3 grids side by side `lens` m off
 *  the centre: stadiumSeats.ts MASTS lists both halves, stadium2Land.ts s2Masts) on two raked struts whose feet stand on the rim `strutD`
 *  m out (just past the 4.5 m rooftop walk: the lane stays clear) `strutHalf` m either side; the grid's centre `h` m over the rim, `lean`
 *  m in from the feet, facing straight across the pitch, tilted `tilt` rad down (38 deg: at the near touchline; its lower edge >= 3 m over
 *  the rim floor and its face clear of the inner parapet seen from the centre spot). `keep` = a foot's keep-out radius. `screenTop` /
 *  `screenD` = the two big screens' frame top (local) and their d on the end rims (parts.ts S2_SCREEN). Returned per bank (world):
 *  base = between the feet, head = the grid's centre, `lenses` = the two lens-grid centres, `feet`. `onScreen` stays false (old field). */
export const S2_ROOF_MAST={strutD:71.6,strutHalf:2.5,lean:2.4,h:5.2,hh:1.75,w:12,lens:2.84,tilt:.6632/* 38 deg */,keep:1.2,screenTop:43.62/* night-n4: the frame lifted clear of the parapet (was 40.2) */,screenD:83} as const;
export function s2RoofMasts(){const M=S2_ROOF_MAST,out:{id:string;x:number;z:number;hx:number;hz:number;y0:number;hy:number;yaw:number;onScreen:boolean;tilt:number;feet:{x:number;z:number}[];lenses:{x:number;z:number}[]}[]=[];
 for(const id of ['east','west'] as const){const s=sideById(id);for(const a of S2N.bank.a){const b=s2World(s,M.strutD,a),h=s2World(s,M.strutD-M.lean,a);
  out.push({id:'bank-'+id+(a<0?'-n':'-s')+Math.abs(a),x:b.x,z:b.z,hx:h.x,hz:h.z,y0:P.baseY+P.outer.top,hy:P.baseY+P.outer.top+M.h,yaw:Math.atan2(-s.out,0),onScreen:false,tilt:M.tilt,
   feet:[-1,1].map(k=>{const p=s2World(s,M.strutD,a+k*M.strutHalf);return {x:p.x,z:p.z};}),lenses:[-1,1].map(k=>{const p=s2World(s,M.strutD-M.lean,a+k*M.lens);return {x:p.x,z:p.z};})});}}
 return out;}
/** stadium-open (coordinator Dec 12: one place the sibling jobs read the bowl's levels from; local heights over baseY; world = + baseY):
 *  ground ring floor, the mid concourse floor + its clear height, the upper deck's soffit / cross aisle / back row, the rim (rooftop)
 *  and its parapet top (the crown), the corner tunnels' ceiling, the passages' portal height. */
export function s2Levels(){const p=s2Params();return {base:p.baseY,ring:0,ringCeil:p.concourse.top-p.concourse.thick,mid:p.concourse.top,midClear:p.upper.soffit-p.concourse.top,
 soffit:p.upper.soffit,aisle:upperRowTop(0),backRow:upperRowTop(p.upper.rows-1),rim:p.outer.top,crown:p.outer.top+p.outer.parapet,tunnelCeil:p.corner.vomCeil,tunnelHalf:p.corner.vomHalf,
 portal:Math.max(...p.sides.flatMap(s=>s.passages.map(q=>q.h)))};}

/* ---------------------------------------------------------------------------------------------------------------------------------
 * stadium-corners (owner Dec 12, three reports: the corner "doesn't look right" (a blank slab, ragged row ends, green slivers); in a corner
 * tunnel "the walls blend in with the floor ... a triangle shape on the left. remove that"; the hall stair unfinished). THE CORNER TUNNEL is
 * one straight BOX in its gate axis frame (offset `o` along the facet tangent, distance `s` in from the outer wall's mid point A):
 *  - the TRENCH: the lower rows up to vomCeil are cut between two straight WING WALLS (o = +-vomHalf, `wing` m thick into the rows, top a
 *    clean slope `rail` m over the rows' rake) from the stands' front line (u = 0) to the MOUTH: a flat plane across the axis at `sM`, where
 *    both walls' u = the first bridged row's front (rectangular: 8 m x vomCeil, a solid LINTEL from vomCeil to the wing top, `lintelD` deep);
 *  - the TUNNEL: floor, the two wall planes, a flat ceiling at vomCeil, from the mouth to the ground ring (u = lowerBack, faceted).
 * Every number the drawing (corners.ts), the walk / seat tables and the other branches need comes from here (s2CornerTunnels).
 * --------------------------------------------------------------------------------------------------------------------------------- */
export const S2_TUNNEL={wing:.35,rail:1} as const;
/** A world point's depth `u` in the lower stands next to corner q (0 = the front row's front; the corner's faceted ring inside the corner
 *  square, the straight stand's depth outside it). */
export function standU(q:CornerQ,x:number,z:number){const {xs,zs}=cornerSides(q),{cx,cz}=cornerC(q),lx=(x-P.centre.x)*q.sx,lz=(z-P.centre.z)*q.sz;
 if(lx>cx&&lz>cz)return cornerRing(q,x,z).u;return lx<=cx?lz-zs.inner:lx-xs.inner;}
/** The wing wall's top (local height) at stand depth u: the rake (the row whose front is at u) + `rail`. */
export const wingTop=(u:number)=>P.lower.rise*(u/P.lower.rowDepth+1)+S2_TUNNEL.rail;
type Tunnel={q:CornerQ;A:{x:number;z:number;nx:number;nz:number;tx:number;tz:number};half:number;W:(o:number,s:number)=>{x:number;z:number};
 sM:(o:number)=>number;gap:number;lintelD:number;mouthU:number;backU:number;lintelTop:number;front:{o:number;s:number}[];back:{o:number;s:number}[];wingS:(o:number)=>number[]};
const tunnels=new Map<string,{P:S2Params;t:Tunnel}>();
export function cornerTunnel(q:CornerQ):Tunnel{const c=tunnels.get(q.id);if(c&&c.P===P)return c.t;
 const A=cornerAxis(q),K=P.corner,half=K.vomHalf,W=(o:number,s:number)=>({x:A.x+A.tx*o-A.nx*s,z:A.z+A.tz*o-A.nz*s});
 const sAt=(o:number,u:number)=>{let lo=0,hi=90;for(let i=0;i<40;i++){const m=(lo+hi)/2,p=W(o,m);if(standU(q,p.x,p.z)>u)lo=m;else hi=m;}return (lo+hi)/2;};
 const mouthU=Math.ceil(K.vomCeil/P.lower.rise-1e-9)*P.lower.rowDepth,backU=cornerDeltas().lowerBack,sMm=sAt(-half,mouthU),sMp=sAt(half,mouthU),
  /* the mouth's plane is the CHORD of the first bridged row's front between the two walls (the corner is not symmetric about its axis: the
     two sides' rows meet it at different depths, so the plane is ~10 deg off square: still a flat 8 m x vomCeil rectangle) */
  sM=(o:number)=>sMm+(o+half)/(2*half)*(sMp-sMm);
 /* the edges' offsets: the two walls plus the faceted ring's vertices between them (so every floor / ceiling strip edge is straight) */
 const offs=(u:number)=>{const [dE,dN]=cornerDU(q,u),n=P.corner.facets.length-1,o=[-half,half];for(let k=0;k<=n;k++){const p=cornerXZ(q,k/n,dE,dN),v=(p.x-A.x)*A.tx+(p.z-A.z)*A.tz;if(Math.abs(v)<half-.05)o.push(v);}return o.sort((a,b)=>a-b);};
 const front=offs(0).map(o=>({o,s:sAt(o,0)})),back=offs(backU).map(o=>({o,s:sAt(o,backU)}));
 const wingS=(o:number)=>{const s0=sAt(o,0),n=4;return Array.from({length:n+1},(_,k)=>s0+(sM(o)-s0)*k/n);};
 let gap=0;for(let k=0;k<=16;k++){const o=-half+2*half*k/16;gap=Math.max(gap,sM(o)-sAt(o,mouthU));}/* the arc of the first bridged row bulges this far behind the chord */
 const t:Tunnel={q,A,half,W,sM,gap,lintelD:gap+.06,mouthU,backU,lintelTop:wingTop(mouthU)+.25/* off the treads' .5 m levels: its coping is never coplanar with a row behind it */,front,back,wingS};tunnels.set(q.id,{P,t});return t;}
/** EXPORTED DESCRIPTORS (stadium-corners) for the surface / ground / ball branches: world x / z, heights world (base included).
 *  Per corner tunnel: the centre line (pitch end -> ring end), width, floor / ceiling y, the two wall planes (a point + the normal INTO the
 *  tunnel), the pitch-side mouth (the lintel plane: centre, width, y0..y1, the lintel's top) and the ring-side mouth, the trench (the
 *  open cut from the stands' front to the mouth) with its wing walls' tops, and the gate's facade mouth. */
export function s2CornerTunnels(){const B=P.baseY;return s2Corners().map(q=>{const T=cornerTunnel(q),{A,half,W}=T,sM=T.sM(0),g=s2Gates().find(x=>x.corner&&x.corner[0]===q.sx&&x.corner[1]===q.sz)!,
  sF=Math.max(...T.front.map(f=>f.s)),sB=Math.min(...T.back.map(f=>f.s)),pitchEnd=W(0,sF),ringEnd=W(0,sB),m=W(0,sM);
  return {id:q.id,gate:g.name,width:2*half,floorY:B+.06,ceilY:B+P.corner.vomCeil,dir:{x:-A.nx,z:-A.nz},
   centreLine:{pitch:pitchEnd,ring:ringEnd},
   walls:[-1,1].map(e=>{const p=W(e*half,T.sM(e*half));return {x:p.x,z:p.z,nx:-e*A.tx,nz:-e*A.tz};}),
   mouthPitch:{x:m.x,z:m.z,ends:[W(-half,T.sM(-half)),W(half,T.sM(half))],w:2*half,y0:B+.06,y1:B+P.corner.vomCeil,lintelTop:B+T.lintelTop,lintelDepth:T.lintelD},
   mouthRing:{x:ringEnd.x,z:ringEnd.z,w:2*half,y0:B+.06,y1:B+P.corner.vomCeil},
   trench:{from:pitchEnd,to:m,wing:S2_TUNNEL.wing,wingTop:{pitch:B+wingTop(0),mouth:B+T.lintelTop}},
   gateMouth:{x:g.x,z:g.z,w:2*P.corner.tunnelHalf}};});}
/** Per straight passage (Main Entrance, West Gate): the centre line (pitch end -> facade), width, floor / ceiling y (the mid slab's
 *  underside over the ground ring; open to the sky over the lower deck), the two wall planes (normal into the passage), the pitch-side
 *  mouth (the lower deck's front) and the ring-side mouth (the lower deck's back line). */
export function s2PassageMouths(){const B=P.baseY;return P.sides.flatMap(s=>s.passages.map(p=>{const D=sideDepths(s),w=(d:number,a:number)=>{const v=s2World(s,d,a,0);return {x:v.x,z:v.z};},
  al=w(0,1),o=w(0,0),ax=al.x-o.x,az=al.z-o.z;
  return {id:p.id,name:p.name,side:s.id,width:2*p.half,floorY:B+.06,ceilY:B+P.concourse.top-P.concourse.thick,
   centreLine:{pitch:w(s.inner,p.a),facade:w(s.wall,p.a)},
   walls:[-1,1].map(e=>({...w(s.inner,p.a+e*p.half),nx:-e*ax,nz:-e*az})),
   mouthPitch:{...w(s.inner,p.a),w:2*p.half,y0:B+.06,wingTop:{pitch:B+wingTop(0),ring:B+Math.min(wingTop(D.lowerBack-s.inner),P.concourse.top)}},
   mouthRing:{...w(D.lowerBack,p.a),w:2*p.half,y0:B+.06,y1:B+P.concourse.top-P.concourse.thick}};}));}
/** Per stair (the hall stairs ground -> mid, the vomitories mid -> upper aisle, the rim stairs upper aisle -> rooftop): its foot and top
 *  (world, on the walk line's centre), width, and the two side planes (a point + the normal OUT of the stair). */
export function s2StairBodies(){const B=P.baseY,out:{id:string;kind:'hall'|'vom'|'rim';foot:{x:number;y:number;z:number};top:{x:number;y:number;z:number};width:number;sides:{x:number;z:number;nx:number;nz:number}[]}[]=[];
 for(const s of P.sides){if(!P.decks.stairs.includes(s.id))continue;const F=deckFrame(s),S=F.stair,w=(d:number,a:number,h:number)=>{const v=s2World(s,d,a,h);return {x:v.x,y:v.y,z:v.z};};
  const o=w(0,0,0),dX=w(1,0,0),aX=w(0,1,0),nd={x:dX.x-o.x,z:dX.z-o.z},na={x:aX.x-o.x,z:aX.z-o.z},side=(d:number,a:number,n:{x:number;z:number},e:number)=>{const p=w(d,a,0);return {x:p.x,z:p.z,nx:n.x*e,nz:n.z*e};};
  const dm=(S.d0+S.d1)/2;out.push({id:s.id+'-hall',kind:'hall',foot:w(dm,S.t0,0),top:w(dm,S.t1,F.mid),width:S.d1-S.d0,sides:[side(S.d0,S.t0,nd,-1),side(S.d1,S.t0,nd,1)]});
  for(const v of F.voms){const vm=(v.d0+v.d1)/2;out.push({id:s.id+'-vom'+(v.dir>0?'+':'-'),kind:'vom',foot:w(vm,v.af,F.mid),top:w(vm,v.at,F.aisleH),width:v.d1-v.d0,sides:[side(v.d0,v.af,nd,-1),side(v.d1,v.af,nd,1)]});}
  const R=rimStair(s),am=(R.a0+R.a1)/2,last=R.steps[R.steps.length-1];out.push({id:s.id+'-rim',kind:'rim',foot:w(F.aisleBack,am,F.aisleH),top:w(last.d1,am,P.outer.top),width:R.a1-R.a0,sides:[side(F.aisleBack,R.a0,na,-1),side(F.aisleBack,R.a1,na,1)]});}
 return out;}
