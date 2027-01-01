// The island's butterflies, bees and fireflies as the game has them today: the west cliffs and the lily-pond park with ?shore=1, the south cove's flowers with ?cove=1 too. Fetched by the cove's own chunk
// (shoreHills/index.ts insects), so without the switch nothing of it is loaded. The garden and the greenhouse add their places to the same pool: `addInsectPlaces(...)`, here or from anywhere, before or after.
import {createInsects,type Flowers,type Glow,type InsectOptions,type Places,type Solid} from './life';
import {COVE_F,COVE_G,PARK_F,PARK_G,WEST_F,WEST_G} from './places.data';
import {cove} from '../shoreHills/gate';
import {shoreOn} from '../shoreHills/shoreGate';
import {regionLift} from '../elevation';
import type * as T from 'three';
const {hypot,max}=Math;
export {KINDS} from './kinds';export {createInsects} from './life';export type {Flowers,Glow,Places,InsectFrame,Insects,Box} from './life';
type Obstacle={x:number;z:number;w:number;d:number;over?:number;floor?:number;top?:number};
/** Trunks and posts near a place, out of the game's own lists (walls and beds are no post). */
export const solidsFrom=(lists:readonly (readonly Obstacle[])[])=>(x:number,z:number,r:number):Solid[]=>{const o:Solid[]=[];for(const l of lists)for(const p of l){const w=max(p.w,p.d)/2;if(w<=.6&&(p.x-x)**2+(p.z-z)**2<(r+w)**2)o.push({x:p.x,z:p.z,r:w,top:p.top??p.over??99,low:p.floor??-99});}return o;};
/** The cliffs' kinds: a mix that differs from group to group; the big slow ones up in the green, the peacock and the sulphur in the park. */
const WEST=[[0,1,2,6,4,3],[1,6,0,2,5,4],[2,0,6,1,4,5]],PARK=[[1,3,6,2,3,6],[3,6,2,1,6,3]];
type Ground=(x:number,z:number)=>number;
/** The packed places (scripts/insects/places.cjs): x;y;z;r in tenths, then three letters a blossom. `lift`: heights count from the ground there (the park's moves with the town). */
const read=(l:string,lift?:Ground)=>l.split('\n').map((s,i)=>{const [x,y,z,r,on]=s.split(';'),X=+x/10,Z=+z/10,Y=+y/10+(lift?.(X,Z)??0),at=(k:number)=>(on.charCodeAt(k)-80)*.04;return {i,x:X,y:Y,z:Z,r:+r/10,h:+on/10,/* a thicket has its height there */on:Array.from({length:on.length/3|0},(_,k)=>[X+at(k*3),Y+.9+at(k*3+1),Z+at(k*3+2),.2] as const)};});
export function islandPlaces():Places{const C=cove();if(!C)return {};const flowers:Flowers[]=[],glow:Glow[]=[],put=(f:string,g:string,kinds:number[][],flies:number,bees:number,n:number,ground:Ground,lift?:Ground)=>{for(const p of read(f,lift))flowers.push({...p,kinds:kinds[p.i%kinds.length],flies,bees,ground,bush:kinds===WEST?p.r-1.6:0});for(const p of read(g,lift))glow.push({...p,n,ground});
  /* flowers far from any thicket have a few of their own: where butterflies were by day, fireflies rise at night */for(const p of flowers)if(p.ground===ground&&!glow.some(q=>hypot(q.x-p.x,q.z-p.z)<7))glow.push({x:p.x,y:p.y,z:p.z,r:3.2,h:1.8,n:12,ground});};
 put(COVE_F,COVE_G,PARK,4,2,14,C.drawn);if(shoreOn()){/* as for a body high up: on the arch grass, not the sea under it, wherever the player is */put(WEST_F,WEST_G,WEST,6,3,20,(x,z)=>(C.WEST?.groundFor(x,z,99)??0)-.1);put(PARK_F,PARK_G,PARK,5,2,14,(x,z)=>regionLift(x,z)-.1,regionLift);}
 return {flowers,glow};}
let live:ReturnType<typeof createInsects>|null=null;const wanted=new Map<Places,(()=>void)|null>();
/** Places of another part of the island, in the same pool (no more draws): the garden, the greenhouse. The answer takes them out again. */
export function addInsectPlaces(p:Places){wanted.set(p,live?live.add(p):null);return ()=>{wanted.get(p)?.();wanted.delete(p);};}
export function startInsects(scene:T.Object3D,o:InsectOptions&{lists?:readonly (readonly Obstacle[])[]}){const I=live=createInsects(scene,{...o,solids:o.solids??(o.lists?solidsFrom(o.lists):undefined)});I.add(islandPlaces());for(const p of wanted.keys())wanted.set(p,I.add(p));
 return {...I,dispose(){I.dispose();if(live===I){live=null;for(const p of wanted.keys())wanted.set(p,null);}}};}
