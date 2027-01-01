// CONTACT-1 (Dec 22 2026): how far (m) the drawn ground lies under the walk height at a spot; negative where it is drawn over it. See drawnFloor.ts.
// From the same shapes and constants the ground is built with (streets, paths, lawn and sand outlines, the causeway's frame, the Summit's own
// mesh), and, where those cannot know (plazas, boardwalks, the stadium's grounds), from plates made by scripts/gen-ground-drop.cjs: the 60 biggest places are
// here from the start, the small ones arrive later as their own chunk. No mesh is read, no ray is cast.
// It is kept on a 0.25 m lattice, computed where somebody walks and read back from there (four array reads and a blend a call): so it is smooth
// in space, the same for everybody on a spot, and nobody moves while standing. Beside a higher layer (a path in the lawn) a lattice point
// takes the higher one: a boot never sinks into the path's edge, the step down lies on the lawn, a quarter to half a metre long.
import {VENUES,fieldSurfaceHeight} from './venues';import {shore} from './shoreAll/gate';
import {DRAWN,depthLift,groundAt} from './townDepth';
import {INTERIOR_GRASS,SHORE_SAND} from './shoreline';
import {CAY_LAWN,ROUNDABOUT,SANDBARS,causewayFrame,onCourtBeach} from './coralCay';
import {SUMMIT_BOX,SUMMIT_FENCE,SUMMIT_PITCH,SUMMIT_VISUAL_DROP,summitGround,summitTrailDistance} from './summitIsle';
import {summitMeshHeight} from './summitDrawnHill';

type P={x:number;z:number};type Area=P&{w:number;d:number;kind?:string};
export type DropTable=readonly number[];
/** The biggest places of the island with the new stadium ride in its land chunk (stadium2Land.ts, there before the build); the old one's come with its table. */
export const s2LandPlaces=():DropTable=>(globalThis as {__fiStadium2Land?:{GROUND_PLACES?:DropTable}}).__fiStadium2Land?.GROUND_PLACES??[];
export type GroundDrop={(x:number,z:number):number;
 /** The table has arrived: it fades in over the next metres the player goes (at once before anybody has asked), never under a standing one. */
 table(rows:DropTable,first?:DropTable):void;walked(m:number):void;raw(x:number,z:number):number};
const LAWN=-DRAWN.lawn,PATH=-DRAWN.path,SAND=.105;
/** What the outlines carry: the bare land inside the sand ribbon, the main lawn's soft edge (this far out, m), the Cay lawn's rolled rim (over the
 *  walk height), the sand the beach court lies on, the causeway's banks, the Cay's roundabout, and the stadium side's paths (laid at 3.75 to 5 cm). */
const BEACH=.18,EDGE_MAIN=.092,EDGE_MAIN_OUT=1.55,RIM_CAY=-.02,RIM_CAY_OUT=1.4,SOFT=.6,BAR=.12,COURT=.06,BANK=.09,BANK_LOW=.05,BANK_CAY=.07,PATH_WEST=.045,RING=-.01;
/** The Cay lawn's edges (indices of CAY_LAWN) where no rim is drawn: beside the plaza, the huts and the paths to the beach. */
const RIM_BARE=[112,122,129,129,147,149,151,153,155,162,165,179,188,190,206,209];
/** The lattice (m); a neighbour this much higher is an edge (m); the drop's limits; way over which the table comes in (m). */
const S=.25,EDGE=.06,LOW=-.25,HIGH=.6,WAY=3,N=1<<12,CELL=8;
/** The Summit's trails: how far they lie over the hill (summitIsleWorld.ts PATH_LIFTS) and how far around they look for its highest point (PATH_REACH). */
const TRAIL_HALF=1,TRAIL_LIFT=.045,TRAIL_REACH=.3;

/** How far (m) a spot is from the outline, inside negative; further than `reach` (or beside one of the `bare` edges, given as pairs from, to) without end. */
function outline(pts:readonly P[],reach=0,bare:readonly number[]=[]){let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const p of pts){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z);}
 return (x:number,z:number)=>{if(x<x0-reach||x>x1+reach||z<z0-reach||z>z1+reach)return Infinity;let c=false,m=reach*reach,near=-1;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)c=!c;
   if(reach&&x>Math.min(a.x,b.x)-reach&&x<Math.max(a.x,b.x)+reach&&z>Math.min(a.z,b.z)-reach&&z<Math.max(a.z,b.z)+reach){const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1))),u=x-a.x-dx*t,w=z-a.z-dz*t,q=u*u+w*w;if(q<m){m=q;near=j;}}}
  for(let k=0;k<bare.length;k+=2)if(near>=bare[k]&&near<=bare[k+1])near=-1;const d=near<0?Infinity:Math.sqrt(m);return c?-d:d;};}
/** A lawn `d` m from its outline: flat, then over its last SOFT metres up (or down) to its edge strip, `out` wide; beyond it NaN. */
const turf=(d:number,edge:number,out:number)=>d<=-SOFT?LAWN:d<0?LAWN+(edge-LAWN)*(1+d/SOFT):d<out?edge:NaN;
/** The curved paths of the west are strings of squares over a smooth strip: without their corners. */
const bend=(a:Area)=>a.x<-20&&a.w>3&&a.d>3&&a.w<9&&a.d<9;
function rects(list:readonly Area[]){const m=new Map<number,Area[]>(),at=(i:number,j:number)=>i*4096+j,c=(v:number)=>Math.floor(v/CELL);
 for(const a of list)for(let i=c(a.x-a.w/2);i<=c(a.x+a.w/2);i++)for(let j=c(a.z-a.d/2);j<=c(a.z+a.d/2);j++){const k=at(i,j),l=m.get(k);if(l)l.push(a);else m.set(k,[a]);}
 return (x:number,z:number)=>{const l=m.get(at(c(x),c(z)));if(l)for(let i=0;i<l.length;i++){const a=l[i],u=Math.abs(x-a.x)*2/a.w,w=Math.abs(z-a.z)*2/a.d;if(u<1&&w<1&&(u*u+w*w<1||!bend(a)))return true;}return false;};}

/** What the shapes say. */
function shapes(world:{surfaceAreas:readonly Area[];roads:readonly Area[]}){
 const lawn=outline(INTERIOR_GRASS,EDGE_MAIN_OUT),beach=outline(SHORE_SAND.map(s=>s.inner)),cayLawn=outline(CAY_LAWN,RIM_CAY_OUT,RIM_BARE),bars=SANDBARS.map(b=>outline(b.walk)),path=rects(world.surfaceAreas.filter(a=>a.kind==='path'&&!(a.w>75&&a.d>55)/* the park pond's box */)),road=rects(world.roads);
 const summit=(x:number,z:number)=>{if(Math.abs(x-SUMMIT_PITCH.x)<SUMMIT_FENCE.halfX&&Math.abs(z-SUMMIT_PITCH.z)<SUMMIT_FENCE.halfZ)return -.02;/* the terrace's paving round its pitch */
  const h=summitMeshHeight(x,z);if(!(h>-1e3))return SAND;const walk=fieldSurfaceHeight(x,z);
  if(summitTrailDistance(x,z)<TRAIL_HALF){const e=TRAIL_REACH,g=Math.hypot(summitGround(x+e,z)-summitGround(x-e,z),summitGround(x,z+e)-summitGround(x,z-e))/2;return walk-(Math.max(h,summitGround(x,z)-SUMMIT_VISUAL_DROP)+g+TRAIL_LIFT);}
  return walk-h;};
 const isles=shore();return (x:number,z:number)=>{
  for(let i=0;i<VENUES.length;i++){const v=VENUES[i];if(Math.abs(x-v.x)<=v.width/2+3&&Math.abs(z-v.z)<=v.length/2+3)return 0;}/* pitches are drawn at the height they are walked at */
  if(x>=SUMMIT_BOX.minX-4&&x<=SUMMIT_BOX.maxX+4&&z>=SUMMIT_BOX.minZ-4)return summit(x,z);
  if(x>235&&x<512&&z<-80){const f=causewayFrame(x,z),d=Math.abs(f.d);if(d<4.1)return -DRAWN.asphalt;if(d<7.1)return -DRAWN.pave;if(isles&&isles.islesLift(x,z)>.3)return isles.onGreen(x,z)?.015:BANK;/* ?shore=1: grass on the raised road's banks and the islets */if(x>330&&x<470&&d<60)return d<16?BANK:BANK_LOW;if(x>=470&&x<505&&d<14)return BANK_CAY;}
  if(x<330){if(x>200&&road(x,z))return -DRAWN.asphalt;const g=groundAt(x,z);
   if(g&&g.y!==DRAWN.path)return depthLift(x,z)-g.y;if(path(x,z))return x<-130?PATH_WEST:g?depthLift(x,z)+PATH:PATH;const l=turf(lawn(x,z),EDGE_MAIN,EDGE_MAIN_OUT);return l===l?l:beach(x,z)<0?BEACH:SAND;}
  const rx=x-ROUNDABOUT.x,rz=z-ROUNDABOUT.z,r=rx*rx+rz*rz;if(r<ROUNDABOUT.roadOuter**2&&r>ROUNDABOUT.roadInner**2)return RING;if(path(x,z))return PATH;if(onCourtBeach(x,z))return COURT;const l=turf(cayLawn(x,z),RIM_CAY,RIM_CAY_OUT);if(l===l)return l;for(let i=0;i<bars.length;i++)if(bars[i](x,z)<0)return BAR;return SAND;};
}

/** The table's plates over them: [x0, z0, width, depth, drop] in quarter metres and half centimetres; a later one lies over an earlier one. */
function plates(rows:DropTable,under:(x:number,z:number)=>number){const n=rows.length/5|0,m=new Map<number,number[]>(),c=(v:number)=>Math.floor(v/CELL);
 for(let r=0;r<n;r++){const x=rows[r*5]*S,z=rows[r*5+1]*S;for(let i=c(x);i<=c(x+rows[r*5+2]*S);i++)for(let j=c(z);j<=c(z+rows[r*5+3]*S);j++){const k=i*4096+j,l=m.get(k);if(l)l.push(r);else m.set(k,[r]);}}
 return (x:number,z:number)=>{const l=m.get(c(x)*4096+c(z));if(l)for(let i=l.length-1;i>=0;i--){const r=l[i]*5,a=x-rows[r]*S,b=z-rows[r+1]*S;if(a>=0&&b>=0&&a<rows[r+2]*S&&b<rows[r+3]*S)return rows[r+4]/200;}return under(x,z);};}

/** `f` on the lattice: computed once a point (a direct-mapped cache of N points), blended between them. */
function lattice(f:(x:number,z:number)=>number){const rk=new Int32Array(N),rv=new Float32Array(N),ek=new Int32Array(N),ev=new Float32Array(N);
 const key=(i:number,j:number)=>(i+4096)*8192+(j+4096),slot=(i:number,j:number)=>i*67+j&N-1;
 const raw=(i:number,j:number)=>{const k=key(i,j),s=slot(i,j);if(rk[s]===k)return rv[s];const v=f(i*S,j*S);rk[s]=k;return rv[s]=v<LOW?LOW:v>HIGH?HIGH:v;};
 const point=(i:number,j:number)=>{const k=key(i,j),s=slot(i,j);if(ek[s]===k)return ev[s];const v=raw(i,j);const m=Math.min(raw(i-1,j),raw(i+1,j),raw(i,j-1),raw(i,j+1));ek[s]=k;return ev[s]=v-m>EDGE?m:v;};
 return (x:number,z:number)=>{const i=Math.floor(x/S),j=Math.floor(z/S),u=x/S-i,w=z/S-j;return (point(i,j)*(1-u)+point(i+1,j)*u)*(1-w)+(point(i,j+1)*(1-u)+point(i+1,j+1)*u)*w;};}

export function createGroundDrop(world:{surfaceAreas:readonly Area[];roads:readonly Area[]},places:DropTable|null):GroundDrop{
 const under=shapes(world);let base=places?plates(places,under):()=>0,raw=base,now=lattice(base),next:typeof now|null=null,w=0,asked=false;
 return Object.assign((x:number,z:number)=>{asked=true;const a=now(x,z);return next?a+(next(x,z)-a)*w:a;},{
  table(rows:DropTable,first?:DropTable){if(first)base=plates(first,under);/* without places from the start (the island with the old stadium): no drop until both are here */raw=plates(rows,base);if(asked){next=lattice(raw);w=0;}else now=lattice(raw);},
  walked(m:number){if(next&&(w+=m/WAY)>=1){now=next;next=null;}},raw:(x:number,z:number)=>raw(x,z)});
}
