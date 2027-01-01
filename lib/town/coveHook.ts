// The south cove's rising shore (?cove=1, lib/town/shoreHills/gate.ts): hands it the island's coast and rails, and gives its ground to the one
// height function and its new land to everything that asks for land. Nothing with the switch off. Imported by venues.ts (fieldSurfaceHeight).
import {cove} from './shoreHills/gate';
import {TRACK} from './trainTrack';
import {ISLAND_SHORE,INTERIOR_GRASS} from './shoreline';
import {insidePolygon,ringDistance,registerRegion,setLate,type Region} from './elevation';
import {shore} from './shoreAll/gate';
import {registerLandableDeck} from './landableDecks';
const C=cove();
if(C){C.setShoreDeps({TRACK,ISLAND_SHORE,INTERIOR_GRASS,insidePolygon,ringDistance});registerRegion(C.REGION as Region);registerLandableDeck(C.headlandDeck());if(C.WEST){for(const r of C.WEST.regions())registerRegion(r as Region);for(const d of C.WEST.decks())registerLandableDeck(d as never);}/* ?shore=1: the west cliffs */}
// The raised town (?shore=1) lies on top of it all (elevation.ts setLate).
{const U=shore();if(U){setLate(U.REGION);U.greenNorth(INTERIOR_GRASS);}}
