/**
 * Digging in the grass (owner, Jan 1 2027: "Not only in sand but grassy areas too, but not in the town in the mainland"). Pure, no three.js.
 * Where: the lawns of Coral Cay and Summit Isle, and on the mainland the green west (Stadium Park round the stadium and the west cliffs) and the
 * green hills behind the north beach. Never in `mainlandTown`, nor on what `offGrass` names.
 * The places were MEASURED once on the built island (scripts/bake-dig-grass.cjs -> ./grass.data.ts): bare lawn for 1.3 m around, nothing standing
 * there, level enough, no edge to fall from, a way to walk there; the marks' spots carry the height and lean of the drawn grass. A phone only reads
 * the list, so the marks are the same for everybody and cost no search. Bake again when a lawn, a path or a tree moves; tests/digging.cjs says so.
 */
import {onIsland,INTERIOR_GRASS} from '../shoreline';
import {CAY_LAWN,onCay,FARM,CAY_PLAZA,CAY_BOULEVARD,ROUNDABOUT,onCourtBeach} from '../coralCay';
import {SUMMIT_LAWN,onSummitIsle,summitTrailDistance,insidePolygon,SUMMIT_FENCE,SUMMIT_PITCH} from '../summitIsle';
import {VENUES,fieldSurfaceHeight} from '../venues';
import {inStadiumFootprint,inShuttleCorridor,onParkPaving,pondQ,POND_RIM} from '../westParkLayout';
import {trackNearest} from '../trainTrack';
import {shore} from '../shoreAll/gate';
import type {BeachCandidate,BeachIsland,BeachWorld} from '../beachcombing';
import {GRASS_CELL,GRASS_MASKS,GRASS_SPOTS} from './grass.data';
export const GRASS_ZONES=[{id:'cay-grass',island:'cay'},{id:'summit-grass',island:'summit'},{id:'west-grass',island:'main'},{id:'north-grass',island:'main'}] as const satisfies readonly {id:string;island:BeachIsland}[];
export type GrassZone=typeof GRASS_ZONES[number]['id'];
/**
 * The mainland's TOWN, where nobody digs: everything east of x = -96 (the shuttle line between Stadium Plaza and the old town's west street), from the
 * north street down to the south promenade: Old Town, After Hours, Palm Coast, the square, the town's pitches, the garden, the museum and library
 * lawns, the house gardens and the strips between the streets. NOT town: the green hills north of the north street (z < -168), up to the
 * houses at their east end (x 104), and Stadium Park and the cliffs in the west.
 */
export const TOWN_WEST=-96,TOWN_NORTH=-168,HILLS_EAST=104;
export const mainlandTown=(x:number,z:number)=>onIsland(x,z)&&x>TOWN_WEST&&!(z<TOWN_NORTH&&x<HILLS_EAST);
/** The digging lawn at (x, z); '' in the town, on sand and in the sea. */
export function grassZone(x:number,z:number):GrassZone|''{
 if(onSummitIsle(x,z))return insidePolygon(SUMMIT_LAWN,x,z)?'summit-grass':'';
 if(onCay(x,z))return insidePolygon(CAY_LAWN,x,z)?'cay-grass':'';
 if(!onIsland(x,z)||mainlandTown(x,z)||!insidePolygon(INTERIOR_GRASS,x,z))return '';
 return x<=TOWN_WEST?'west-grass':'north-grass';
}
const inRect=(x:number,z:number,cx:number,cz:number,hw:number,hd:number)=>Math.abs(x-cx)<hw&&Math.abs(z-cz)<hd;
/** Pitches with their run-off, the stadium with 10 m round it, its plaza and paths, the shuttle line, the pond, the rails, the trails, the farm, the
 *  cay's plaza, boulevard and roundabout. `pad`: metres more. */
export function offGrass(x:number,z:number,pad=0):boolean{
 if(VENUES.some(v=>inRect(x,z,v.x,v.z,v.width/2+3+pad,v.length/2+3+pad))||trackNearest(x,z,4.9+pad))return true;
 if(onSummitIsle(x,z))return summitTrailDistance(x,z)<1.8+pad||inRect(x,z,SUMMIT_PITCH.x,SUMMIT_PITCH.z,SUMMIT_FENCE.halfX+1+pad,SUMMIT_FENCE.halfZ+1+pad);
 if(onCay(x,z))return insidePolygon(FARM.fence,x,z)||onCourtBeach(x,z)||inRect(x,z,CAY_PLAZA.x,CAY_PLAZA.z,CAY_PLAZA.w/2+pad,CAY_PLAZA.d/2+pad)||x<CAY_BOULEVARD.x1+pad&&Math.abs(z-CAY_BOULEVARD.z)<CAY_BOULEVARD.half+2+pad||Math.hypot(x-ROUNDABOUT.x,z-ROUNDABOUT.z)<ROUNDABOUT.walkOuter+pad;
 return x<=TOWN_WEST&&(inStadiumFootprint(x,z,10+pad)||inShuttleCorridor(x,z,pad)||onParkPaving(x,z,.5+pad)||pondQ(x,z,POND_RIM+1+pad)<1);
}
/** The height of the drawn grass: the feet walk 10.5 cm over it everywhere (on the summit's hill Town lays the walk on the drawn hill). */
export const grassHeight=(x:number,z:number)=>fieldSurfaceHeight(x,z)-.105;
export const grassSlope=(x:number,z:number)=>Math.hypot(grassHeight(x+.6,z)-grassHeight(x-.6,z),grassHeight(x,z+.6)-grassHeight(x,z-.6))/1.2;
export const GRASS_STEEP=.3;
/** The measured lawns fit the raised island only (?shore=1): on the old one there are no marks in the grass and nobody digs there. */
export const grassOn=()=>!!shore();
const bits=new Map<string,Uint8Array>();
function clean(zone:GrassZone,x:number,z:number){const m=GRASS_MASKS[zone],i=Math.floor((x-m.x0)/GRASS_CELL),j=Math.floor((z-m.z0)/GRASS_CELL);if(i<0||j<0||i>=m.nx)return false;let b=bits.get(zone);if(!b){const s=atob(m.bits);b=Uint8Array.from(s,c=>c.charCodeAt(0));bits.set(zone,b);}const k=j*m.nx+i;return k>>3<b.length&&!!(b[k>>3]&1<<(k&7));}
/** Open grass you may put a shovel in. */
export function digGrass(x:number,z:number,w:BeachWorld|null):boolean{const zone=grassOn()&&grassZone(x,z);
 return !!zone&&clean(zone,x,z)&&!offGrass(x,z)&&grassSlope(x,z)<GRASS_STEEP&&!(w&&(w.blocked(x,z,.5)||w.paved(x,z,.6)));}
/** How a mark lies: the drawn height at its middle and the lean of the grass there (m per m). */
export type Lie={y:number;gx:number;gz:number};
export type GrassCandidate=BeachCandidate&{lie:Lie};
export const lieHeight=(s:{x:number;z:number;lie:Lie},x:number,z:number)=>s.lie.y+(x-s.x)*s.lie.gx+(z-s.z)*s.lie.gz;
/** A lawn's places for marks. */
export function grassSpots(zone:GrassZone):GrassCandidate[]{if(!grassOn())return [];const a=GRASS_SPOTS[zone],out:GrassCandidate[]=[];
 for(let i=0;i<a.length;i+=5)out.push({key:`${zone}:${i/5}`,zone,x:a[i]/10,z:a[i+1]/10,y:a[i+2]/100,sx:0,sz:1,lie:{y:a[i+2]/100,gx:a[i+3]/1000,gz:a[i+4]/1000}});return out;}
