/**
 * CONTRACT: the floor of the whole sea. `floorAt(x, z)` = the height (y, island metres) of the sea floor at an island point; on land it
 * is the water line itself, and it never comes above the water. Deterministic and pure (no three.js, no DOM, no clock).
 *
 *   shore shelf    the first metres are the wading shelf the feet know (waterDepth.ts: .45 a metre), then it falls away: 2.5 m deep 4.5 m from land, so one can dive wherever one swims
 *   the landscape  relief.ts: sixteen areas, each with a depth character of its own, from 3 m lagoons to basins of 58 m, single sea mounts, and the grounds of the eight habitats
 *   the 7 reefs    diveSpots.ts diveDepthAt, laid on the island the way the shoal seen from above lies (diveLayoutToIsland)
 *   named places   seaRegions.ts SEA_PLACES (wreck bay, kelp forest, canyons, the Trench: 60 m, the deepest)
 *   the reefs      reefShape.ts: walls where the plan of the coral seen from the air says there is reef, canyons between them
 *   the open sand  fields of waves and low rises on all of it
 *   the surf coast a level lane along z = SURF_Z, east of x = -306, some twenty metres wide between the reefs of the shore and the ridges of the north, and a level disc under the surf deck: SURF_DEPTH; north of it never less water than that
 *
 * COST: about 35 us for a new spot near the shore (one distance to land). The game never calls it every frame: the pieces hold the
 * heights ready-made (tile.ts heightIn). Use this for baking, tests, and rare questions (may I dive here? how long is the line?).
 */
import {DIVE_ROOM_R,DIVE_SPOTS,diveBlobR,diveDepthAt,type DiveSpot} from '../town/water/diveSpots';
import {diveWreckIslandScale} from '../town/water/diveSpots';
import {distanceToOldShelf as distanceToShelfLand,onLand} from '../town/landmass';
import {cove} from '../town/shoreHills/gate';
import {caveCut,caveHill} from './seaPlaces';
import {patchReefs,reefInside,reefRise,type Patch} from './reefShape';
import {HABITATS} from './habitats';
import {bayAt} from './coveBay';
import {beach,clearOf,crownAt,hills,homeAt,nearSea,reliefAt,tiltAt} from './relief';
import {bankAt,bedAt} from './currentLine';
import {bankDepth,bankReef,bankShare} from './homeBank';
import {onFerryBoarding} from '../town/ferryBoarding';
import {onIsland} from '../town/shoreline';
import {SEA_LEVEL,SEA_PLACES,SURF_DECK,SURF_DEPTH,SURF_Z,type SeaPlace} from './seaRegions';

export {SEA_LEVEL,SEA_PLACES,SURF_DEPTH,SURF_Z} from './seaRegions';
export {hills} from './relief';
/** A piece's heights hold 63 m (tile.ts). */
export const FLOOR_MAX_DEPTH=62;
/** Dive anywhere: this much water is enough to go under. */
export const DIVE_MIN_DEPTH=1.7;
const sm=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};

// ---- Distance to land, softened away from the beach (its creases would show as ridges on the floor).
const CELL=8,lattice=new Map<number,number>();
/** Land, as the sea floor has it: the ferry floats at its quay, so the water goes on under it (Dec 30 2026: a block of sand stood there up to its deck). */
const dry=(x:number,z:number)=>onLand(x,z)&&(!onFerryBoarding(x,z)||onIsland(x,z));
const raw=(i:number,j:number)=>{const k=(i+4096)*8192+(j+4096);let v=lattice.get(k);if(v===undefined){const x=i*CELL,z=j*CELL;v=dry(x,z)&&!cove()?.standsOnHeadland(x,z)?0:distanceToShelfLand(x,z);lattice.set(k,v);}return v;};
/** Metres to the shore: exact near it, softened further out. 0 on land. (?cove=1: with the cove's new land and shelf, inside its limit only.) */
export function shoreDistance(x:number,z:number){const C=cove(),v=oldShoreDistance(x,z);return C?C.floorDistance(x,z,v):v;}
function oldShoreDistance(x:number,z:number){
 const u=x/CELL,v=z/CELL,i=Math.floor(u),j=Math.floor(v),w=(f:number)=>[(1-f)**3/6,(3*f**3-6*f*f+4)/6,(-3*f**3+3*f*f+3*f+1)/6,f**3/6],X=w(u-i),Z=w(v-j);let far=0;/* a smooth sheet: the walls of the landscape follow it, and every crease of it stood in them */for(let b=0;b<4;b++)for(let a=0;a<4;a++)far+=X[a]*Z[b]*raw(i+a-1,j+b-1);
 if(far>30)return far;
 if(dry(x,z)&&!cove()?.standsOnHeadland(x,z))return 0;
 const near=distanceToShelfLand(x,z),k=sm(12,26,near);return near+(far-near)*k;
}
/** The Trench goes down in two flights: the canyon it was, 40 m, and a second drop along its middle to 60. */
let inner=0;
/** 0 outside .. 1 in the middle of a place. */
export function placeMask(p:SeaPlace,x:number,z:number){
 const c=Math.cos(p.yaw),s=Math.sin(p.yaw),dx=x-p.x,dz=z-p.z,u=dx*s+dz*c,v=dx*c-dz*s-(p.kind==='canyon'?9*Math.sin(u*.045+p.x):0);
 const q=Math.hypot(u/p.rx,v/p.rz)*(1+.09*hills(x,z,15,71));
 /* the walls of a canyon step in by turns, now from the left, now from the right: you wind between them, with a wall always in sight */if(p.kind==='canyon'){const w=Math.sin(u*.112+(v>0?0:Math.PI)+p.z),e=q+(w>0?Math.min(.30,6.5/p.rz)*w*w*sm(0,.30,Math.abs(v)/p.rz)*sm(1.12,.80,Math.abs(u)/p.rx):0);if(p.id==='trench'){/* two flights; the ship, the gate and the eleven defenders stand on the flat of the lower one */inner=sm(1.02,.50,e);return sm(1.48,.98,e);}inner=1;return sm(1.22,.62,e);}
 return p.kind==='flat'?sm(1.6,1.02,q):sm(1.5,.45,q);
}
/** Long dunes: a gentle back, a steeper face, bent and broken like real ones. */
function dune(x:number,z:number){const q=(x*.35+z*.94)/15.5+1.1*hills(x,z,38,17),f=q-Math.floor(q),up=f<.62?f/.62:(1-f)/.38;return 1.4-2.8*up*up*(3-2*up)*(.62+.38*hills(x,z,27,19));}
/** The open floor is no table: fields of sand waves, each with a long back and a steeper face, their crests bent; low rises one swims over; calm flats between them. Metres up. */
export function waves(x:number,z:number){const rise=1.7*sm(.02,.62,hills(x,z,52,211)),f=sm(-.14,.36,hills(x,z,78,203));if(f<=0)return rise;const q=(x*.47+z*.88)/17+1.15*hills(x,z,41,207),t=q-Math.floor(q),up=t<.62?t/.62:(1-t)/.38;return rise+f*(.62+.38*hills(x,z,29,209))*1.05*(up*up*(3-2*up)-.5);}
/** How much a point belongs to a reef (1 = exactly today's reef) and the reef's own depth there. */
function reefAt(s:DiveSpot,x:number,z:number,out:{w:number;d:number}){
 const k=diveWreckIslandScale(s),dx=x-s.x,dz=z-s.z,r=Math.hypot(dx,dz),R=diveBlobR(s,Math.atan2(dz,dx));
 out.w=1-sm(R*.94,R+24,r);if(out.w<=0)return out;
 // Past the old room the reef's own curve would run away: hold it a little outside the room.
 const rr=r/k,cap=DIVE_ROOM_R+6,f=rr>cap?cap/rr:1;out.d=diveDepthAt(dx/k*f,dz/k*f,s.floor)+Math.max(0,rr-cap)*.14;return out;
}
const R0={w:0,d:0},RISE={up:0,reef:0};
/** Metres a place lies over the ground round it: an edge, a hill top; under 0 in a hollow. */
export const edgeAt=(x:number,z:number)=>crownAt(x,z,shoreDistance);
/** The floor before anything grew on it: the landscape (relief.ts) and small swells. */
const bare=(x:number,z:number,d:number)=>reliefAt(x,z,d,shoreDistance)+sm(8,40,d)*.14*hills(x,z,7.5,21);
/** Room for a patch reef: no named place, no dive reef, no surf. */
const freeSand=(x:number,z:number,r:number)=>(z>SURF_Z+16+r||z<SURF_Z-34&&(x<-330||surfShare(x,z)<.01&&bare(x,z,shoreDistance(x,z))>SURF_DEPTH+2.2))&&!HABITATS.some(h=>Math.hypot(x-h.x,z-h.z)<h.r+(h.id==='drop-off'?16:4)+r)&&!SEA_PLACES.some(p=>placeMask(p,x,z)>.02)&&!DIVE_SPOTS.some(s=>Math.hypot(x-s.x,z-s.z)<diveBlobR(s,Math.atan2(z-s.z,x-s.x))+18+r);
export const patchList=():readonly Patch[]=>patchReefs((x,z)=>bare(x,z,shoreDistance(x,z)),shoreDistance,freeSand);
/** Do the plan's reefs lift the floor here by more than a mound? */
export function wallAt(x:number,z:number){seaDepthAt(x,z);return RISE.up>2;}
/** 0..1: how much of the floor here is reef (the plan's, or a patch). Written by the last seaDepthAt too. */
export function reefShare(x:number,z:number){seaDepthAt(x,z);return RISE.reef;}
/** 1 = the flat floor under the surf coast. Its rim wanders (Dec 25 2026: it was the corner of a rectangle, two straight lines on the floor and on the map): in the north west up to 118 m out into the terraces, in the south
 *  up to 13 m towards the shore, 4 m where a named place lies (RIM: their x) and never into a beach. */
const RIM=[186,306,512,814] as const;
function surfShare(x:number,z:number){if(z>SURF_Z+118||x<-492||x>960)return 0;const west=-306-118*sm(-.80,.85,hills(x*.25,z,74,612)+.5*hills(x,z,27,613));if(x<=west-66)return 0;
 let room=1;for(const X of RIM)room=Math.min(room,sm(32,78,Math.abs(x-X)));const south=SURF_Z+2+(2+9*room)*sm(-.80,.85,hills(x,z*.25,78,614)+.5*hills(x,z,27,615));
 const deck=Math.hypot(x-SURF_DECK.x,z-SURF_DECK.z)+3*hills(x,z,33,616),end=SURF_Z-9-3*hills(x*.4,z,58,617);/* the lane ends some ten metres beyond the line, on both sides: from there on the sea has a landscape again (a table of sixty metres' width until the habitats: bare and flat right off the beach) */
 return sm(south+38+14*hills(x,z,70,611),south,z)*sm(west-66,west,x)*/* past Coral Cay there is no coast any more */sm(948,868,x+30*hills(x,z,52,618))*Math.max(sm(end-32,end,z),sm(SURF_DECK.r+36,SURF_DECK.r,deck));}
/** Metres of water at an island point (0 on land). */
export function seaDepthAt(x:number,z:number){
 RISE.up=RISE.reef=0;let surf=surfShare(x,z),bed=0;if(surf>=1)return SURF_DEPTH;/* flat, no sand waves: the surf coast stands on it (tests/sea-floor.cjs) */
 const d=shoreDistance(x,z);if(d<=0)return 0;if(z>SURF_Z)surf*=sm(20,52,d);
 const h=homeAt(x,z),place=h.k,bald=h.bare,lava=h.lava;let y=bare(x,z,d),coral=1,own=0;/* before the reefs rise: their walls stand on it, their tops stay where they are */if(y>6)y-=waves(x,z)*sm(6,11,y)*sm(30,70,d)*(1-place);
 if(d>12){reefRise(x,z,y,d,hills,patchList(),RISE);/* round the wreck bay and the Glow Corner the sand stays open, off the surf coast too */const k=(1-Math.max(sm(SURF_Z+54,SURF_Z+14,z)*sm(-372,-306,x)*sm(SURF_Z-36,SURF_Z-14,z),sm(.1,.55,surf)))*(Math.abs(x-309)<95&&Math.abs(z-287)<80?sm(34,62,Math.hypot((x-309)*.86,z-287)):1);if(RISE.up>0)RISE.up*=1-.78*sm(.30,1.6,tiltAt(x,z,shoreDistance));/* on a steep slope a reef is a crust, no second wall on the wall; the habitats have ground of their own */RISE.up*=(1-place)*(1-bayAt(x,z)/* no reef in the cove that one does not see from above */);if(place>0)RISE.reef*=1-place;y-=RISE.up*k;
  /* corals crown the edges and the tops of hills and mounts, thinner in the deep, with gaps between them */if(d>26){const c=edgeAt(x,z);if(c>.4)RISE.reef=Math.max(RISE.reef,sm(.8,1.75,c)*sm(-.24,.16,hills(x,z,19,621)+.4*hills(x,z,8,622))*clearOf(x,z)*sm(26,40,d)*(1-.45*sm(30,46,y))/* near the island only where the painting seen from the air has them too */*Math.max(1-nearSea(x,z),place,sm(-8.5,-4.5,reefInside(x,z))));}RISE.reef=Math.max(RISE.reef*k*(1-bald),lava);}
 for(const p of SEA_PLACES){const m=placeMask(p,x,z)*sm(24,60,d);if(m>0)y+=(p.depth-(p.id==='trench'?20*(1-inner):0)+(p.kind==='flat'?.10*hills(x,z,9,33):p.kind==='dunes'?dune(x,z):.7*hills(x,z,13,33))-y)*m;if(m>0)coral=p.kind==='canyon'?Math.max(coral*(1-m),sm(.05,.20,m)*sm(.97,.82,m)*sm(-.42,.05,hills(x,z,21,61))):Math.min(coral,1-m);}
 for(const s of DIVE_SPOTS){if(Math.abs(x-s.x)>60||Math.abs(z-s.z)>60)continue;reefAt(s,x,z,R0);if(R0.w>0){own=Math.max(own,R0.w);y+=(R0.d-y)*R0.w;coral=Math.min(coral,1-R0.w);}}
 {const g=caveCut(x,z);if(g>0)y+=(Math.max(y,17)-y)*g;const m=caveHill(x,z)*(1-g);if(m>0)y-=m*(5.4+1.5*hills(x,z,8,51)+.6*hills(x,z,3.4,5));coral=Math.min(coral,1-Math.max(g,m));}
 RISE.reef*=coral*(1-bayAt(x,z));/* room to swim everywhere: 2.45 m and more from 5 m off the land on, but over the dive spots' own reefs */if(own<=0&&d>4)y=Math.max(y,Math.min(2.5,beach(d)));
 /* the Current has worn itself a bed: a level lane with banks wherever the ground came too near, and what it dug out lies beside it (currentLine.ts) */{const b=bed=bedAt(x,z,hills(x,z,11,701));if(y>6&&z>400){const k=bankAt(x,z);if(k>0)y-=3.9*k*sm(-.34,-.04,hills(x,z,29,703))*sm(6,13.4,y)*sm(30,18,y)*sm(-130,-90,x)*sm(460,430,x);}if(b>y-2.4&&b>0){const k=Math.max(0,2.4-Math.abs(b-y));RISE.reef*=1-.8*sm(-.6,.8,b-y);y=Math.max(y,b)+k*k/9.6;}}
 /* off the surf coast there is never less water than on it: this first, then the level lane, or the lane ended in a kerb a metre high */if(z<SURF_Z&&x>-330&&x<900&&y<SURF_DEPTH+4){const q=Math.max(0,y-SURF_DEPTH+4);y+=(SURF_DEPTH+q*q/16-y)*sm(SURF_Z,SURF_Z-6,z)*sm(-330,-306,x)*sm(900,860,x);}y+=(SURF_DEPTH-y)*Math.max(surf*(1-own),sm(.94,1,surf));/* lane and deck run out into the bed of the Current, they do not fill it */if(bed>y)y=bed;
 y=Math.max(Math.min(1,d*.45),Math.min(FLOOR_MAX_DEPTH,y));const W=cove()?.WEST;if(W){/* ?shore=1: the sand bank the house on stilts stands on */const b=bankShare(x,z);if(b>0){y+=(Math.min(y,bankDepth(x,z,hills(x,z,11,83)))-y)*b;RISE.reef=Math.max(RISE.reef*(1-b),bankReef(x,z)*b);}}/* ?shore=1: at the foot of the west cliffs lies an apron, half as deep; inside the rock it climbs to the top */if(!W)return y;const k=W.floorShare(x,z);return k<.5?y*k:Math.max(y*k,Math.min(y,3.2));/* room to swim and to jump in */
}
export const floorAt=(x:number,z:number)=>SEA_LEVEL-seaDepthAt(x,z);
/** Which way is up on the floor (unit normal), from a small step. */
export function floorNormalAt(x:number,z:number,out:[number,number,number]=[0,1,0],e=.6):[number,number,number]{
 const a=floorAt(x-e,z)-floorAt(x+e,z),b=floorAt(x,z-e)-floorAt(x,z+e),l=Math.hypot(a,2*e,b);out[0]=a/l;out[1]=2*e/l;out[2]=b/l;return out;}
/** The name of the water at a point: a reef, a place of the deep, or null (open sea). */
export function seaNameAt(x:number,z:number):{id:string;name:string}|null{
 for(const s of DIVE_SPOTS){const dx=x-s.x,dz=z-s.z;if(Math.hypot(dx,dz)<diveBlobR(s,Math.atan2(dz,dx))+3)return s;}
 let best:SeaPlace|null=null,m=.3;for(const p of SEA_PLACES){const k=placeMask(p,x,z)*(p.id==='glow-corner'?1.6:1);if(k>m){m=k;best=p;}}
 return best;
}
