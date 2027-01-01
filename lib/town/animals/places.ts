/** Where the island's animals live: at the places the still ones stood (places.data.ts), with ground, perches and air of their own. */
import type {Herd} from './life';
import {shoreOn} from '../shoreHills/shoreGate';
import {STILL} from './places.data';
import {lateLift,regionLift} from '../elevation';
import {TOWN_SQUARE} from '../comicPlazaDress';
import {PARK_POND,POND_Y,pondInset,inPondWater,onPondJetty,pondQ,nearPond} from '../westParkLayout';
import {fieldSurfaceHeight} from '../venues';
import {distanceToShore,onIsland} from '../shoreline';
import {distanceToCayShore,onCay} from '../coralCay';
type Row=readonly number[];const {hypot}=Math;
const of=(k:keyof typeof STILL):readonly Row[]=>STILL[k];
/** The plaza's floor as drawn; it goes up with the town when that is raised. */
const lift=(x:number,z:number)=>regionLift(x,z);
/** Heights of the table (posts, roofs) are those of the island as it was: what the raised town (?shore=1) adds under them comes on top, here and in index.ts cutsNow. 0 without it. */
const up=lateLift;
export function islandHerds():Herd[]{const out:Herd[]=[];
 // ---- Town Square: one flock on the paving, five places it likes; it circles over the square. Out to 1.2 m from the kerb, never on the road
 {const S=TOWN_SQUARE,x0=S.x-S.w/2+1.2,x1=S.x+S.w/2-1.2,z0=S.z-S.d/2+1.2,z1=S.z+S.d/2-1.2;
  out.push({kind:'pigeon',start:of('pigeon').map(p=>[p[0],p[2],p[3],p[4]]),spots:[[85.2,-28.6],[78.4,-41.6],[70.6,-35.2],[99.4,-25.6],[104.6,-41.4],[74.2,-27],[92.8,-33.6]],roam:3.6,box:[x0,x1,z0,z1],
   free:(x,z)=>x>x0&&x<x1&&z>z0&&z<z1&&hypot(x-82.5,z+36)>3.1/* the fountain and its benches' feet */&&hypot(x-96.6,z+41.2)>1.9/* the busker's rug */,floor:(x,z)=>S.floor+lift(x,z),air:[85,-35,10.5,8.4],
   tall:[[59.8,-38.7,2.8,6.6],[91.9,-25.3,2.6,6.2],[97.6,-44.3,2.9,6.8],[104.6,-30.9,2.7,6.4],[63.2,-41,3,4.4],[82.5,-36,1.6,3.4],[91,-44.6,1,4.2],[67.7,-39.3,1.7,3],[68.5,-43,1.7,3],[71.3,-41.1,1.7,3],[98.7,-22.4,.9,4.6]]});}
 // ---- Boardwalk and the East Jetty: gulls on the posts, over the water when somebody comes close
 {const g=of('gull'),walk=g.filter(p=>p[0]<300),jetty=g.filter(p=>p[0]>300),herd=(l:readonly Row[],air:readonly [number,number,number,number],more:readonly (readonly [number,number,number])[]):Herd=>{const P=[...l.map(p=>[p[0],p[1],p[2]] as const),...more].map(p=>[p[0],p[1]+.012+up(p[0],p[2]),p[2]] as const),xs=P.map(p=>p[0]),zs=P.map(p=>p[2]);
   return {kind:'gull',start:l.map(p=>[p[0],p[2],p[3],0]),spots:[[l[0][0],l[0][2]]],roam:1,box:[Math.min(...xs)-1,Math.max(...xs)+1,Math.min(...zs)-1,Math.max(...zs)+1],free:()=>false,floor:up,perches:P,air};};
  /* the long rail is three stretches, each with a circle of its own */for(const [a,b] of [[40,125],[125,170],[170,230]]){const l=walk.filter(p=>p[0]>=a&&p[0]<b);if(l.length){const y=l[0][1],z=l[0][2],m=l.reduce((s,p)=>s+p[0],0)/l.length;out.push(herd(l,[m,z+13,9,8],l.flatMap(p=>[[p[0]-8,y,z],[p[0]+8,y,z]] as const).filter(p=>p[0]!==147&&p[0]!==210/* no post there, or a lower one */)));}}
  if(jetty.length)out.push(herd(jetty,[jetty[0][0]-6,jetty[0][2]+9,9,8],[]));
  /* the mooring posts of the house on stilts (?shore=1, lib/town/stilt/plan.ts POSTS: tests/stilt-house.cjs holds them together) */if(shoreOn()){const at=(u:number,y:number,v:number)=>[-211+u,y,-289+v] as const;out.push(herd([[...at(-.11,1.59,-8.98),2.6],[...at(12.58,1.25,-2),1.2],[...at(-5.76,1.48,-8.98),4.4],[...at(13.55,1.45,2.85),.6]],[-196,-306,9,8],[at(5.41,1.57,-8.98),at(11.07,1.64,-8.98),at(-7.26,1.4,10.57),at(4.19,1.4,10.57)]));}}
 // ---- Stadium Park pond: ducks on the water and on the bank
 {const P=PARK_POND,wet=(x:number,z:number)=>inPondWater(x,z)&&pondInset(x,z)>.25,land=(x:number,z:number)=>(pondInset(x,z)>-2.05?-.042/* the sandy ring */:-.118/* the grass behind it */)+lift(x,z),h=[...of('duckWater').map(p=>[p[0],p[2],p[3],p[4],1]),...of('duckBank').map(p=>[p[0],p[2],p[3],p[4],0])];
  const mid=(l:readonly Row[]):[number,number]=>[l.reduce((s,p)=>s+p[0],0)/l.length,l.reduce((s,p)=>s+p[1],0)/l.length],bank=h.filter(p=>!p[4]),west=h.filter(p=>p[4]&&p[0]<P.x),south=h.filter(p=>p[4]&&p[0]>=P.x);
  const group=(l:readonly Row[],spots:readonly (readonly [number,number])[],roam:number,dry:number):Herd=>{const xs=spots.map(s=>s[0]),zs=spots.map(s=>s[1]),e=roam+1;return {kind:'duck',start:l.map(p=>[p[0],p[1],p[2],p[3]]),spots,roam,wet,box:[Math.min(...xs)-e,Math.max(...xs)+e,Math.min(...zs)-e,Math.max(...zs)+e],
   free:(x,z)=>nearPond(x,z,6)&&!onPondJetty(x,z,.6)&&(pondInset(x,z)>1.1||dry>0&&pondQ(x,z,dry)<1),floor:(x,z)=>wet(x,z)?POND_Y+lift(P.x,P.z):land(x,z)};};
  const into=(m:readonly [number,number],d:number):[number,number]=>{const l=hypot(P.x-m[0],P.z-m[1])||1;return [m[0]+(P.x-m[0])/l*d,m[1]+(P.z-m[1])/l*d];};
  for(const [l,d,dry] of [[west,5,0],[south,5,0],[bank,3.5,4.2]] as const)if(l.length){const m=mid(l);out.push(group(l,dry?[m,into(m,6)]:[m,into(m,d)],dry?3.4:5.5,dry));}}
 // ---- the little birds of the bird boxes: the roof, the ground round the post, back again
 for(const p of of('songbird')){const y=p[1]+up(p[0],p[2]);out.push({kind:'songbird',start:[[p[0],p[2],p[3],p[4]]],spots:[[p[0]+1.4,p[2]+1.2],[p[0]-1.5,p[2]-1]],roam:1.5,box:[p[0]-4,p[0]+4,p[2]-4,p[2]+4],free:(x,z)=>!nearPond(x,z,1)&&(p[0]<680||x<p[0]+.3/* a path lies east of the farm's box */),floor:(x,z)=>-.1+lift(x,z)-.008,perches:[[p[0],y-.02,p[2]]]});}
 // ---- crabs at the tide line: one place each, two or three metres of sand
 for(const p of of('crab')){const cay=onCay(p[0],p[2]),land=(x:number,z:number)=>cay?onCay(x,z)&&distanceToCayShore(x,z)>1.2:onIsland(x,z)&&distanceToShore(x,z)>1.2;out.push({kind:'crab',start:[[p[0],p[2],p[3],p[4]]],spots:[[p[0],p[2]]],roam:2.4,box:[p[0]-3.4,p[0]+3.4,p[2]-3.4,p[2]+3.4],free:(x,z)=>land(x,z)&&Math.abs(fieldSurfaceHeight(x,z)-fieldSurfaceHeight(p[0],p[2]))<.3,floor:(x,z)=>-.098/* the sand is drawn that much under the walked height */+Math.max(0,fieldSurfaceHeight(x,z))});}
 return out;}
