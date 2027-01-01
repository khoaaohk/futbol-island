// THE COVE'S SHORE LINE AND SHELF (Dec 30 2026). Water, palms and plants are built on these numbers: change them only together.
//  - the shore line: today's beach from the west to NORTH_JOIN (17, 181), then round the headland to SOUTH_JOIN (36, 234.4), then today's
//    beach again. `coveShore()` gives it whole, `onNewLand` / `newLandDistance` the part that is new.
//  - the shelf: off the town's beach (x -104..8) the sand falls 8.5 cm a metre for 14 m (1.2 m deep: wading, clear shallows), then drops away
//    to today's sea floor by 26 m out. None along the east beach and the headland: Mangrove Roots lies there, five metres deep, up to the sand.
//  - OUTSIDE THE LIMIT NOTHING CHANGES: every function here gives today's value back there, and eases into it over the last EDGE metres (EDGE_SOUTH in the south).
import {ISLAND_SHORE,insidePolygon,ringDistance,smooth} from './deps';
import {BIG_STONES,headland,ENDS,NORTH_JOIN,rockPair,SOUTH_JOIN} from './headland';
import {SEA,type P2,type Loft} from './loft';
/** The cove. */
export const COVE_LIMIT={minX:-130,maxX:60,minZ:85,maxZ:245} as const;
/** Metres from the limit in which today's values come back: the south side lies close to the headland, so it is quicker there. */
export const EDGE=12,EDGE_SOUTH=7;
export const inLimit=(x:number,z:number)=>{const L=COVE_LIMIT;return x>L.minX&&x<L.maxX&&z>L.minZ&&z<L.maxZ;};
/** 0 on the limit and outside it, 1 from EDGE (EDGE_SOUTH) metres inside. */
export const inside=(x:number,z:number)=>{const L=COVE_LIMIT;return smooth(Math.min((x-L.minX)/EDGE,(L.maxX-x)/EDGE,(z-L.minZ)/EDGE,(L.maxZ-z)/EDGE_SOUTH));};
let ring:P2[]|null=null,B={minX:0,maxX:0,minZ:0,maxZ:0};
/** Where a side of the hill goes through height y, from its foot up. */
const cross=(c:Loft['cols'][number],y:number):P2=>{for(let j=1;j<c.pts.length;j++){const a=c.pts[j-1],b=c.pts[j];if(b[1]>=y){const t=Math.max(0,Math.min(1,(y-a[1])/(b[1]-a[1]||1)));return {x:a[0]+(b[0]-a[0])*t,z:a[2]+(b[2]-a[2])*t};}}return {x:c.pts[0][0],z:c.pts[0][2]};};
/** The new land's outline (closed), drawn as the old coast is: where the sand stands .12 m under the island's level (a third of a metre over
 *  the sea; the skirt runs on under the water), and at the water line on rock. Inland its foot on the old sand. */
export function newLand():readonly P2[]{if(ring)return ring;const L=headland();ring=L.cols.map(c=>c.land?{x:c.pts[0][0],z:c.pts[0][2]}:cross(c,c.rock>1?SEA:-.12));
 B={minX:Math.min(...ring.map(p=>p.x)),maxX:Math.max(...ring.map(p=>p.x)),minZ:Math.min(...ring.map(p=>p.z)),maxZ:Math.max(...ring.map(p=>p.z))};return ring;}
/** The rock's foot: nobody climbs out of the water there (up to .5 m in front of it). */
export function atRock(x:number,z:number){const r=newLand();let best=1e9,hit=false;for(let i=0;i<r.length;i++){const j=(i+1)%r.length,a=r[i],b=r[j],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1))),d=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;if(d<best){best=d;hit=rockPair(i);}}return hit;}
/** Rock is drawn between columns (rockPair); beside a column where it ends in sand it stands knee-high for this many metres, and one gets past. */
const LOW_END=.9;
/** Metres to the water line of the rock as it is drawn (its low ends left out), 99 where there is none within 6 m. */
export function toRock(x:number,z:number){const r=newLand();if(x<B.minX-6||x>B.maxX||z<B.minZ-6||z>B.maxZ+6)return 99;let best=36;for(let i=0;i<r.length;i++){if(!rockPair(i))continue;const j=(i+1)%r.length,a=r[i],b=r[j],dx=b.x-a.x,dz=b.z-a.z,e=LOW_END/Math.hypot(dx,dz),t=Math.max(ENDS.includes(i)?e:0,Math.min(ENDS.includes(j)?1-e:1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));best=Math.min(best,(x-a.x-t*dx)**2+(z-a.z-t*dz)**2);}return best<36?Math.sqrt(best):99;}
export function rockWall(x:number,z:number){newLand();if(x<B.minX-3||x>B.maxX||z<B.minZ-3||z>B.maxZ+3)return false;for(const [u,w,q] of BIG_STONES)if((x-u)**2+(z-w)**2<q*q)return true;return toRock(x,z)<.5;}
export function onNewLand(x:number,z:number){const r=newLand();return x>B.minX&&x<B.maxX&&z>B.minZ&&z<B.maxZ&&insidePolygon(r,x,z);}
/** Metres to the new land, 0 on it. */
export const newLandDistance=(x:number,z:number)=>onNewLand(x,z)?0:ringDistance(newLand(),x,z);
/** The cove's whole water's edge, west to east: today's beach, the headland, today's beach. */
export function coveShore():P2[]{const S=ISLAND_SHORE,r=newLand(),near=(l:readonly P2[],p:P2)=>{let b=1e9,k=0;l.forEach((q,i)=>{const d=(q.x-p.x)**2+(q.z-p.z)**2;if(d<b){b=d;k=i;}});return k;};
 const L=COVE_LIMIT,a=near(S,{x:L.minX,z:145}),b=near(S,NORTH_JOIN),c=near(S,SOUTH_JOIN),d=near(S,{x:L.maxX,z:241}),walk=(l:readonly P2[],i:number,j:number,up:number)=>{const o:P2[]=[];for(let k=i;;k=(k+up+l.length)%l.length){o.push(l[k]);if(k===j)break;}return o;};
 const up=((a-b+S.length)%S.length)<=((b-a+S.length)%S.length)?-1:1,i=near(r,NORTH_JOIN),j=near(r,SOUTH_JOIN),one=walk(r,i,j,1),two=walk(r,i,j,-1),sea=one.some(p=>p.x<-30)?one:two;
 return [...walk(S,a,b,up),...sea,...walk(S,c,d,up)];}
/** The main island's whole coast with the new land in it (maps). */
export function wholeCoast():P2[]{const S=ISLAND_SHORE,c=coveShore(),k=(p:P2)=>S.findIndex(q=>q.x===p.x&&q.z===p.z),a=k(c[0]),d=k(c[c.length-1]),n=S.length,up=((k(c[1])-a+n)%n)===1?1:-1,o=[...c];for(let i=(d+up+n)%n;i!==a;i=(i+up+n)%n)o.push(S[i]);return o;}
/** Two distances to shore as one, without a crease where they meet. */
const soft=(a:number,b:number,k:number)=>{const h=Math.max(0,1-Math.abs(a-b)/k);return Math.min(a,b)-h*h*k*.25;};
/** Metres to the shore with the new land, from today's distance `d` (over the water): today's outside the limit, eased in over EDGE. */
export function shoreWith(x:number,z:number,d:number){if(!inLimit(x,z))return d;const n=newLandDistance(x,z);if(n>=d+10)return d;const v=Math.max(0,n===0?0:soft(d,n,Math.min(10,2*Math.min(d,n)))),k=inside(x,z);return d+(v-d)*k;}
export const SHELF={/** sand falls this much a metre */fall:.085,/** out to here, m */out:14,/** today's floor again from here, m */back:26,west0:-122,west1:-104} as const;
/** 0..1: how much of a shelf there is off this stretch of beach. */
export function shelfAt(x:number,z:number){if(!inLimit(x,z))return 0;const q=Math.hypot((x+10)/34,(z-171)/25);return smooth((x-SHELF.west0)/(SHELF.west1-SHELF.west0))*smooth((q-1.02)/.33)*(z<200?1:0)*smooth((30-x)/14);}
/** The distance that has the shelf's depth under today's rules (depth = .45 a metre to 1.6 m, then the landscape). `d` = metres to the shore. */
export function shelfDistance(x:number,z:number,d:number){if(d<=0||d>=SHELF.back)return d;const k=shelfAt(x,z);if(k<=0)return d;const slow=SHELF.fall/.45,a=slow*Math.min(d,SHELF.out),t=smooth((d-SHELF.out)/(SHELF.back-SHELF.out)),v=d<=SHELF.out?a:a+(d-a)*t;return d+(v-d)*k;}
/** Both: what the depth of the water and the sea floor follow in the cove. */
export const seaDistance=(x:number,z:number,d:number)=>{if(!inLimit(x,z))return d;const s=shoreWith(x,z,d);return shelfDistance(x,z,s);};
