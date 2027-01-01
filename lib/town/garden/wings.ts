/** Butterflies, bees and, at night, fireflies in the Community Garden and its greenhouse (GREENHOUSE, Dec 31 2026): where they live, for the island's one pool (lib/town/insects). Fetched with the garden (mount.ts). */
type Places=import('../insects').Places;type Flowers=import('../insects').Flowers;type Glow=import('../insects').Glow;
import {FLOWER_PLACES,GLOW_PLACES,HIVE_PLACE} from './gardenLife';
import {FLOOR} from './plan';
import {gardenLift,type Lift} from './lift';
import {FIRST,HOUSE} from './glass';
/** Kinds by number: 0 blue morpho, 1 monarch, 2 swallowtail, 3 peacock, 4 glasswing, 5 owl, 6 sulphur. Outside the garden's own ones, never the same row twice beside each other. */
const OUT=[[1,3,6,2],[6,2,1,3],[3,6,2,1],[2,1,3,6],[1,6,3,2]];
/** The glass as a straight box: under the rafters 6.6 m either way of the ridge; on the raised town the lower end counts. */
export function glassBox(at:Lift){const c=[[HOUSE.x0,HOUSE.z0],[HOUSE.x1,HOUSE.z0],[HOUSE.x0,HOUSE.z1],[HOUSE.x1,HOUSE.z1]].map(([x,z])=>at(x,z)),low=Math.min(...c);return {x0:HOUSE.x0+.1,x1:HOUSE.x1-.1,y0:low+HOUSE.floor,y1:low+5.2,z0:HOUSE.z-6.6,z1:HOUSE.z+6.6};}
/** blooms / plots: the drawn garden's open flowers, already up where they stand (lift.ts raisePen). */
export function gardenPlaces(blooms:readonly (readonly [number,number,number,number])[],plots:readonly number[],at:Lift):Places{const lawn=(x:number,z:number)=>at(x,z)+FLOOR.y,inside=(x:number,z:number)=>at(x,z)+HOUSE.floor,box=glassBox(at),hive={x:HIVE_PLACE.x-.42,y:gardenLift(at,HIVE_PLACE.x,HIVE_PLACE.z)+.33,z:HIVE_PLACE.z};
 const flowers:Flowers[]=FLOWER_PLACES.map((p,i)=>({x:p.x,y:lawn(p.x,p.z),z:p.z,r:Math.max(1.6,p.r),on:p.on.map(([x,y,z,r])=>[x,y+gardenLift(at,x,z),z,r] as const),flies:p.way?3:4,bees:2,kinds:OUT[i%5],ground:lawn,...(Math.hypot(p.x-hive.x,p.z-hive.z)<16?{hive}:{})}));
 const on:(readonly [number,number,number,number])[]=[];blooms.forEach((b,i)=>{if(plots[i]<FIRST||b[1]>box.y1-.35||b[2]<box.z0+.2||b[2]>box.z1-.2||b[0]<box.x0+.2||b[0]>box.x1-.2||on.some(o=>Math.hypot(o[0]-b[0],o[1]-b[1],o[2]-b[2])<.34))return;on.push(b);});
 flowers.push({x:HOUSE.x,y:inside(HOUSE.x,HOUSE.z),z:HOUSE.z,r:9,on,flies:24,bees:5,kinds:[0,1,2,3,4,5,6],box,reach:32,ground:inside});
 const glow:Glow[]=GLOW_PLACES.map(p=>({x:p.x,y:p.y+gardenLift(at,p.x,p.z),z:p.z,r:p.r,h:p.h,n:14,ground:lawn}));/* both halves of the pool, round whoever is inside */for(const e of [-4,4])glow.push({x:HOUSE.x+e,y:inside(HOUSE.x+e,HOUSE.z)+.35,z:HOUSE.z,r:9,h:e<0?2.2:3.4,n:24,box,ground:inside});return {flowers,glow};}
