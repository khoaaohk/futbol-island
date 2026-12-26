/**
 * Where the animals of the sea book can be met: read from where the cast, the shoals and the great ones really live, so a hint stays true when
 * somebody moves house. LOCAL metres. Part of the book's own file (seaBook.ts), nothing of it in the first download.
 */
import {CAST} from './castList';
import {SHOALS} from './shoals';
import {SEA_NAMES} from './seaFinds';
import {ORIGIN} from './stretch';
import {idOf,type SeaId} from './seaIds';
export type Home={x:number;z:number;/** Its name on the sea's map. */place:string};
/** The places by the names of the large map. */
const PLACES=[{name:'Ball Crate Reef',x:0,z:0,r:44},...SEA_NAMES],/** So far round a place still counts as there (m). */ROUND=20;
/** The great ones have no home: one at a time they pass where it is deep and open (cast.ts), away from the Current. Some such spots all round the island. */
export const DEEP='Deep water',GREAT:readonly SeaId[]=['whale-shark','humpback','manta'];
export const DEEP_SPOTS:readonly (readonly [number,number])[]=[[-40,90],[50,160],[300,110],[460,180],[550,0],[540,-140],[620,-480],[-20,-300],[-450,30]];
const placeAt=(x:number,z:number)=>{let b='',d=ROUND;for(const p of PLACES){const q=Math.hypot(p.x-x,p.z-z)-p.r;if(q<d){d=q;b=p.name;}}return b;};
let all:Map<SeaId,Home[]>|null=null;
/** Every home of an animal that has a name on the map. */
export function homesOf(id:SeaId):readonly Home[]{if(!all){all=new Map();const put=(kind:string,x:number,z:number)=>{const i=idOf(kind),place=placeAt(x,z);if(i&&place)all!.set(i,[...all!.get(i)??[],{x,z,place}]);};for(const c of CAST)put(c.kind,c.x-ORIGIN.x,c.z-ORIGIN.z);for(const s of SHOALS)put(s.kind,s.x,s.z);for(const g of GREAT)all.set(g,DEEP_SPOTS.map(([x,z])=>({x,z,place:DEEP})));}return all.get(id)??[];}
/** Its homes, the nearest to you first, each place once. */
export function nearest(id:SeaId,you:{x:number;z:number}):Home[]{const far=(h:Home)=>Math.hypot(h.x-you.x,h.z-you.z),out:Home[]=[];for(const h of [...homesOf(id)].sort((a,b)=>far(a)-far(b)))if(!out.some(o=>o.place===h.place))out.push(h);return out;}
/** The name for a small card. */
export const brief=(place:string)=>place.replace(/ Wreck$/,'');
