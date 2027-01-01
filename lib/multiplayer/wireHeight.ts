/**
 * Heights on the wire (?shore=1 / ?cove=1, Dec 30 2026). The relay and every page without the switch know the OLD, flat island. A page with the raised one
 * sends its height MINUS what the ground was raised here and adds the same to what it hears, so each of the two sees everybody standing on its own
 * ground, on a roof, in the air at the same height over it. Between two new pages the two cancel: both ask at the place itself. No relay change.
 *  - town: all of it (shoreAll). Over a low wall the step is spread over WALL m to either side: a friend's place is drawn between two of their poses, and a
 *    step in between would make them hop.
 *  - cove and cliffs: only where the old island has land, fading out towards its shore; NEW land in the old sea sends its true height, as there is no old
 *    ground to stand on (and under the arch somebody swims at the same spot).
 * Indoors and on the train nothing is raised: those poses are not asked about (rails lie at 0).
 */
import {lateLift,insidePolygon,ringDistance} from '../town/elevation';
import {ISLAND_SHORE} from '../town/shoreline';
import {cove} from '../town/shoreHills/gate';
import {shore} from '../town/shoreAll/gate';
const WALL=1.25/* Dec 31 2026: the wall behind the Beach Kitchen is 2.3 m at the raised street */,FADE=6;
/** Metres the ground under (x, z) lies over the old island's, as the wire counts them. 0 without the switches. */
export function wireLift(x:number,z:number){
 const C=cove(),S=shore();if(!C&&!S)return 0;let h=0;
 if(S){const w=S.wallNear(x,z,WALL);if(w){const X=w.axis==='x',t=((X?x-w.at:z-w.at)+WALL)/(2*WALL),a=X?lateLift(w.at-WALL,z):lateLift(x,w.at-WALL),b=X?lateLift(w.at+WALL,z):lateLift(x,w.at+WALL);
   // towards the wall's ends the spread goes back to the ground as it is, so that nothing jumps there either
   const v=X?z:x,k=Math.max(0,Math.min(1,Math.min(v-w.from+WALL,w.to+WALL-v)/WALL)),g=lateLift(x,z);h=g+(a+(b-a)*t-g)*k;}else h=lateLift(x,z);}
 const c=C?.coveGround(x,z)??0;if(c>0&&insidePolygon(ISLAND_SHORE,x,z)){const t=Math.min(1,ringDistance(ISLAND_SHORE,x,z)/FADE);h+=c*t*t*(3-2*t);}
 return h;}
