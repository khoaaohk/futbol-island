/**
 * Other players of the shared public island on the sea's large map (owner, Dec 29 2026: "if there are multiple players they show on both maps"): the very dots of the island's side
 * (components/PlayerMapDots.tsx), from the same store and by the same rules. What the relay says is how many are in a cell of 25 m, whoever swims, dives or surfs among them; never who, and
 * never where exactly. So there is no name and nothing to tap, the cell you are in is left out, and in a party ("Just me" too) there is nobody. No new message, no timer: the map hears of a
 * change while it is open, every 5 s at most. The small round map leaves them out, as the island's small one does: it shows what is really round you, and a dot of this map is a square of 25 m that may be five seconds old. Whoever is near you in the sea you see there yourself (pals.ts).
 */
import {publicDraw} from '../graphics/remotePublic';
import {multiplayerEnabled} from '../multiplayer/config';
import {mapDots} from '../multiplayer/mapDots';
import {playerDots,type PlayerDot} from '../town/playerMarks';
import {SEA_EDGE} from './seaRegions';
const EDGE={minX:SEA_EDGE.x-SEA_EDGE.rx,maxX:SEA_EDGE.x+SEA_EDGE.rx,minZ:SEA_EDGE.z-SEA_EDGE.rz,maxZ:SEA_EDGE.z+SEA_EDGE.rz};
export type Crowd={dots():readonly PlayerDot[];/** Hears of a change until the returned function is called. */watch(changed:()=>void):()=>void};
export const otherPlayers=(you:()=>{x:number;z:number}):Crowd|undefined=>multiplayerEnabled()?{dots:()=>publicDraw.isPublic()?playerDots(mapDots.get(),you(),EDGE):[],watch:mapDots.subscribe}:undefined;
