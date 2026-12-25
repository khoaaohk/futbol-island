/**
 * CONTRACT: the floor of the whole sea. `floorAt(x, z)` = the height (y, island metres) of the sea floor at an island point; on land it
 * is the water line itself, and it never comes above the water. Deterministic and pure (no three.js, no DOM, no clock).
 *
 *   shore shelf    the first 3.5 m are exactly today's shelf (waterDepth.ts: .45 a metre down to 1.6), then on down past the beaches
 *   the 7 reefs    diveSpots.ts diveDepthAt, laid on the island the way the shoal seen from above lies (diveLayoutToIsland)
 *   named places   seaRegions.ts SEA_PLACES (wreck bay, kelp forest, canyons), 13 to 30 m
 *   the reefs      reefShape.ts: walls where the plan of the coral seen from the air says there is reef, canyons between them
 *   the open sea   12 to 24 m, plains of sand with long, low swells
 *   the surf coast north of z = SURF_Z: flat, SURF_DEPTH
 *
 * COST: about 35 us for a new spot near the shore (one distance to land). The game never calls it every frame: the pieces hold the
 * heights ready-made (tile.ts heightIn). Use this for baking, tests, and rare questions (may I dive here? how long is the line?).
 */
import {DIVE_ROOM_R,DIVE_SPOTS,diveBlobR,diveDepthAt,type DiveSpot} from '../town/water/diveSpots';
import {diveWreckIslandScale} from '../town/water/diveSpots';
import {distanceToShelfLand,onLand} from '../town/landmass';
import {caveCut,caveHill} from './seaPlaces';
import {patchReefs,reefRise,type Patch} from './reefShape';
import {SEA_LEVEL,SEA_PLACES,SURF_DEPTH,SURF_Z,type SeaPlace} from './seaRegions';

export {SEA_LEVEL,SEA_PLACES,SURF_DEPTH,SURF_Z} from './seaRegions';
export const FLOOR_MAX_DEPTH=38.8;
/** Dive anywhere: this much water is enough to go under. */
export const DIVE_MIN_DEPTH=1.7;
const sm=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const hash=(i:number,j:number,s:number)=>{let h=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(s,2246822519);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
/** Smooth value noise, -1..1. */
export function hills(x:number,z:number,size:number,seed:number){const u=x/size,v=z/size,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,p=a*a*a*(a*(a*6-15)+10),q=b*b*b*(b*(b*6-15)+10);
 return ((hash(i,j,seed)*(1-p)+hash(i+1,j,seed)*p)*(1-q)+(hash(i,j+1,seed)*(1-p)+hash(i+1,j+1,seed)*p)*q)*2-1;}

// ---- Distance to land, softened away from the beach (its creases would show as ridges on the floor).
const CELL=8,lattice=new Map<number,number>();
const raw=(i:number,j:number)=>{const k=(i+4096)*8192+(j+4096);let v=lattice.get(k);if(v===undefined){const x=i*CELL,z=j*CELL;v=onLand(x,z)?0:distanceToShelfLand(x,z);lattice.set(k,v);}return v;};
const soft=(i:number,j:number)=>(raw(i,j)*4+(raw(i-1,j)+raw(i+1,j)+raw(i,j-1)+raw(i,j+1))*2+raw(i-1,j-1)+raw(i+1,j-1)+raw(i-1,j+1)+raw(i+1,j+1))/16;
/** Metres to the shore: exact near it, softened further out. 0 on land. */
export function shoreDistance(x:number,z:number){
 const u=x/CELL,v=z/CELL,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
 const far=(soft(i,j)*(1-a)+soft(i+1,j)*a)*(1-b)+(soft(i,j+1)*(1-a)+soft(i+1,j+1)*a)*b;
 if(far>30)return far;
 if(onLand(x,z))return 0;
 const near=distanceToShelfLand(x,z),k=sm(12,26,near);return near+(far-near)*k;
}
/** Depth by distance to the shore alone. */
export function shelfDepth(d:number){return Math.min(1.6,.45*d)+1.3*sm(4,26,d)+3.3*sm(20,52,d)+8.4*sm(38,96,d)+4*sm(90,190,d)+3*sm(170,320,d);}

/** 0 outside .. 1 in the middle of a place. */
export function placeMask(p:SeaPlace,x:number,z:number){
 const c=Math.cos(p.yaw),s=Math.sin(p.yaw),dx=x-p.x,dz=z-p.z,u=dx*s+dz*c,v=dx*c-dz*s-(p.kind==='canyon'?9*Math.sin(u*.045+p.x):0);
 const q=Math.hypot(u/p.rx,v/p.rz)*(1+.09*hills(x,z,15,71));
 /* the walls of a canyon step in by turns, now from the left, now from the right: you wind between them, with a wall always in sight */if(p.kind==='canyon'){const w=Math.sin(u*.112+(v>0?0:Math.PI)+p.z);return sm(1.22,.62,q+(w>0?Math.min(.30,6.5/p.rz)*w*w*sm(0,.30,Math.abs(v)/p.rz)*sm(1.12,.80,Math.abs(u)/p.rx):0));}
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
/** The floor before anything grew on it: shelf and long swells. */
const bare=(x:number,z:number,d:number)=>{const open=sm(26,90,d);return shelfDepth(d)+open*(1.5*hills(x,z,64,3)+.35*hills(x,z,21,9))+sm(8,40,d)*.14*hills(x,z,7.5,21);};
/** Room for a patch reef: no named place, no dive reef, no surf. */
const freeSand=(x:number,z:number,r:number)=>z>SURF_Z+30&&!SEA_PLACES.some(p=>placeMask(p,x,z)>.02)&&!DIVE_SPOTS.some(s=>Math.hypot(x-s.x,z-s.z)<diveBlobR(s,Math.atan2(z-s.z,x-s.x))+18+r);
export const patchList=():readonly Patch[]=>patchReefs((x,z)=>bare(x,z,shoreDistance(x,z)),shoreDistance,freeSand);
/** Do the plan's reefs lift the floor here by more than a mound? */
export function wallAt(x:number,z:number){seaDepthAt(x,z);return RISE.up>2;}
/** 0..1: how much of the floor here is reef (the plan's, or a patch). Written by the last seaDepthAt too. */
export function reefShare(x:number,z:number){seaDepthAt(x,z);return RISE.reef;}
/** Metres of water at an island point (0 on land). */
export function seaDepthAt(x:number,z:number){
 RISE.up=RISE.reef=0;const surf=sm(SURF_Z+22,SURF_Z,z);if(surf>=1)return SURF_DEPTH;/* flat, no sand waves: the surf coast stands on it (tests/sea-floor.cjs) */
 const d=shoreDistance(x,z);if(d<=0)return 0;
 let y=bare(x,z,d),coral=1;/* before the reefs rise: their walls stand on it, their tops stay where they are */if(y>6)y-=waves(x,z)*sm(6,11,y)*sm(30,70,d);
 if(d>12){reefRise(x,z,y,d,hills,patchList(),RISE);/* round the wreck bay and the Glow Corner the sand stays open */const k=sm(SURF_Z+30,SURF_Z+64,z)*(Math.abs(x-309)<95&&Math.abs(z-287)<80?sm(34,62,Math.hypot((x-309)*.86,z-287)):1);y-=RISE.up*k;RISE.reef*=k;}
 for(const p of SEA_PLACES){const m=placeMask(p,x,z)*sm(24,60,d);if(m>0)y+=(p.depth+(p.kind==='flat'?.10*hills(x,z,9,33):p.kind==='dunes'?dune(x,z):.7*hills(x,z,13,33))-y)*m;if(m>0)coral=p.kind==='canyon'?Math.max(coral*(1-m),sm(.05,.20,m)*sm(.97,.82,m)*sm(-.42,.05,hills(x,z,21,61))):Math.min(coral,1-m);}
 for(const s of DIVE_SPOTS){if(Math.abs(x-s.x)>60||Math.abs(z-s.z)>60)continue;reefAt(s,x,z,R0);if(R0.w>0){y+=(R0.d-y)*R0.w;coral=Math.min(coral,1-R0.w);}}
 {const g=caveCut(x,z);if(g>0)y+=(Math.max(y,17)-y)*g;const m=caveHill(x,z)*(1-g);if(m>0)y-=m*(5.4+1.5*hills(x,z,8,51)+.6*hills(x,z,3.4,5));coral=Math.min(coral,1-Math.max(g,m));}
 RISE.reef*=coral;
 y+=(SURF_DEPTH-y)*surf;
 return Math.max(Math.min(1,d*.45),Math.min(FLOOR_MAX_DEPTH,y));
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
