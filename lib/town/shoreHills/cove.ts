// The south cove's rising beach (Dec 30 2026). Between the rails and the water the sand no longer lies flat: it climbs from the water's
// edge to a grassy crest 7 to 10 m off the rail and drops to the track behind it, so the beach has a back to it and the line runs in a shallow
// cutting. Low where a street looks out to sea (H in COVE_CREST), highest where the headland's shoulder takes over.
// PINNED: the rails and 4 m on the sea's side of them (the line's poles stand at 2.7 m), the water's edge, the town.
import {TRACK,ISLAND_SHORE,insidePolygon,ringDistance,smooth} from './deps';

/** The crest: [x, z, height m]. West to east, then along the south beach. */
export const COVE_CREST:readonly (readonly [number,number,number])[]=[
 [-126,129.4,0],[-112,125.5,.35],[-99,122.5,.2],[-90,119.6,.9],[-78,116,1.5],[-64,112.6,1.6],[-52,110.6,1.25],[-40,109.7,1],[-28,110,1.2],[-17,111.5,1.05],[-6,114.6,.6],[3,118.6,.45],[10,123.6,.6],[16,129.6,1.2],[21,137,1.7],[24.4,146,1.85],[26,156,1.7],[26.4,168,1.45],[26,180,1.5],[25.8,192,1.7],[26.8,203,1.8],[30.5,212,1.7],
 [36,221.5,1.4],[44,227.6,.9],[54,230.8,0]];
/** Where the rise starts (m from the rail's centre line); how far from the water the sand is up (m). */
export const COVE={clear:4,/** the waves run up this far (m from the old water's edge): the sand stays as it is there */wash:4,/** then the sand is up after this many metres */up:4.8,/** steepest bank on the rails' side */bank:.62} as const;
/** The bank in the lawn wedge behind the rails (between the line and the path at x 46): a round knoll with a low shoulder south of it. */
export const COVE_KNOLLS:readonly (readonly [number,number,number,number])[]=[[29,105.2,12.4,2.3],[38,122.5,7.4,1.15]];
export const COVE_BOX={minX:-130,maxX:60,minZ:90,maxZ:245} as const;

const near:number[]=[];
function rails(){if(near.length)return near;const B=COVE_BOX;for(let i=0;i<TRACK.n;i++){const x=TRACK.x[i],z=TRACK.z[i];if(x>B.minX-20&&x<B.maxX+20&&z>B.minZ-10&&z<B.maxZ)near.push(x,z,TRACK.tx[i],TRACK.tz[i]);}return near;}
/** Signed distance to the rail: positive on the sea's side. */
export function seaSide(x:number,z:number){const t=rails();let best=1e9,k=0;for(let i=0;i<t.length;i+=4){const d=(t[i]-x)**2+(t[i+1]-z)**2;if(d<best){best=d;k=i;}}
 const d=Math.sqrt(best),side=t[k+2]*(z-t[k+1])-t[k+3]*(x-t[k]);return side*SEA_SIGN()>=0?d:-d;}
let sign=0;
/** Which side of the track the sea lies on: read once at a spot on the sand. */
function SEA_SIGN(){if(sign)return sign;const t=rails();let best=1e9,k=0;const x=26,z=168;for(let i=0;i<t.length;i+=4){const d=(t[i]-x)**2+(t[i+1]-z)**2;if(d<best){best=d;k=i;}}return sign=(t[k+2]*(z-t[k+1])-t[k+3]*(x-t[k]))>=0?1:-1;}
/** Crest height for the nearest stretch of beach. */
export function crestHeight(x:number,z:number){let best=1e9,h=0;const c=COVE_CREST;for(let i=1;i<c.length;i++){const [ax,az,ah]=c[i-1],[bx,bz,bh]=c[i],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz))),d=(x-ax-t*dx)**2+(z-az-t*dz)**2;if(d<best){best=d;h=ah+(bh-ah)*smooth(t);}}return best<400?h:0;}
function openLift(x:number,z:number){const B=COVE_BOX;if(x<B.minX||x>B.maxX||z<B.minZ||z>B.maxZ)return 0;
 let h=0;for(const [kx,kz,r,H] of COVE_KNOLLS){const d=Math.hypot(x-kx,z-kz);if(d<r)h=Math.max(h,H*smooth((r-d)/r));}
 if(h>0)return h;if(!insidePolygon(ISLAND_SHORE,x,z))return 0;
 const d=seaSide(x,z);if(d<=COVE.clear||d>19)return 0;const H=crestHeight(x,z);if(H<=0)return 0;
 const w=ringDistance(ISLAND_SHORE,x,z)-COVE.wash;if(w<=0)return 0;return H*smooth((d-COVE.clear)/(H*1.5/COVE.bank))*smooth(w/COVE.up);}

/** The sand castle place on the town beach (sandArea.ts palm-coast) stays level, with its tools and its goal: 0 on it, 1 from 2 m beside it. */
const besideCastle=(x:number,z:number)=>smooth(Math.max(Math.abs(x+11)-7,Math.abs(z-118.4)-6)/2);
/** How high the bank and the knolls stand over the old, level ground at (x, z). */
export function coveLift(x:number,z:number){const h=openLift(x,z);return h>0?h*besideCastle(x,z):h;}
