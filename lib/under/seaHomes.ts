/**
 * Where the animals of the sea book can be met: read from where the cast, the shoals and the great ones really live, so a hint stays true when
 * somebody moves house. LOCAL metres. Part of the book's own file (seaBook.ts), nothing of it in the first download.
 */
import {around} from './castList';
import {SHOALS} from './shoals';
import {SEA_NAMES} from './seaFinds';
import {ORIGIN} from './stretch';
import {BAY} from './coveBay';
import {BOOK,idOf,MORE,type SeaId} from './seaIds';
export type Home={x:number;z:number;/** Its name on the sea's map. */place:string};
/** The places by the names of the large map. */
const PLACES=[{name:'Ball Crate Reef',x:0,z:0,r:44},...SEA_NAMES],/** So far round a place still counts as there (m). */ROUND=20;
/** The great ones have no home: one at a time they pass where it is deep and open (cast.ts), away from the Current. Some such spots all round the island. */
export const DEEP='Deep water',GREAT:readonly SeaId[]=['whale-shark','humpback','manta'];
export const DEEP_SPOTS:readonly (readonly [number,number])[]=[[-40,90],[50,160],[300,110],[460,180],BAY?[484,14]/* the wood stands in the strait */:[550,0],[540,-140],[620,-480],[-20,-300],[-450,30]];
const placeAt=(x:number,z:number)=>{let b='',d=ROUND;for(const p of PLACES){const q=Math.hypot(p.x-x,p.z-z)-p.r;if(q<d){d=q;b=p.name;}}return b;};
let all:Map<SeaId,Home[]>|null=null;
/** Every home of an animal that has a name on the map: whoever the cast has round the places (castList.ts `around`: all of its lists). */
export function homesOf(id:SeaId):readonly Home[]{if(!all){all=new Map();const been=new Set<string>(),put=(key:string,kind:string,x:number,z:number)=>{if(been.has(key))return;been.add(key);const i=idOf(kind),place=placeAt(x,z);if(!i||!place)return;const l=all!.get(i);if(l)l.push({x,z,place});else all!.set(i,[{x,z,place}]);};
  for(const p of PLACES)for(const c of around(p.x+ORIGIN.x,p.z+ORIGIN.z,p.r+ROUND))put(c.id,c.kind,c.x-ORIGIN.x,c.z-ORIGIN.z);SHOALS.forEach((s,i)=>put('shoal'+i,s.kind,s.x,s.z));for(const g of GREAT)all.set(g,DEEP_SPOTS.map(([x,z])=>({x,z,place:DEEP})));for(const h of MORE?.homes??[])all.set(h.id,[{x:h.x-ORIGIN.x,z:h.z-ORIGIN.z,place:h.place}]);}return all.get(id)??[];}
/** Its homes, the nearest to you first, each place once. */
export function nearest(id:SeaId,you:{x:number;z:number}):Home[]{const far=(h:Home)=>Math.hypot(h.x-you.x,h.z-you.z),out:Home[]=[];for(const h of [...homesOf(id)].sort((a,b)=>far(a)-far(b)))if(!out.some(o=>o.place===h.place))out.push(h);return out;}
/** The name for a small card. */
export const brief=(place:string)=>place.replace(/^The (?=.{12})| Wreck$/g,'');
/** Who of them swims in the sea, in the order of the book: whose home is nearest to the first reef comes first, for that one you find soon. The great ones only pass now and then: last. */
export function team(ids:readonly SeaId[]):SeaId[]{const far=(id:SeaId)=>GREAT.includes(id)?1e6:Math.min(1e5,...homesOf(id).map(h=>Math.hypot(h.x,h.z)));return ids.filter(id=>BOOK.includes(id)).map(id=>({id,d:far(id)})).sort((a,b)=>a.d-b.d).map(q=>q.id);}
