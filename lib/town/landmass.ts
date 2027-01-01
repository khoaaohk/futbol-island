// All walkable ground: the main island (shoreline.ts), the ferry gangway and deck, and Coral Cay with its causeway and
// sandbars (coralCay.ts). Use these where "is this dry land?" should include the cay; shoreline.ts stays main-island only
// (fishing water, lamp placement, traffic nodes and the main maps' coast drawing depend on that).
import {onIsland,distanceToShore} from './shoreline';import {cove} from './shoreHills/gate';import './coveHook';
import {onFerryBoarding} from './ferryBoarding';
import {onCayLand,distanceToCayLand} from './coralCay';
import {onLandableDeck,distanceToLandableDeck,onFixedLandableDeck} from './landableDecks';
import {onSummitLand,distanceToSummitLand} from './summitIsle';
import './eastPier'; // The East Pier's decks count as land (registered once in eastPier.ts).
import './seasideCafe'; // The Café by the Sea's over-water deck counts as land (registered once in seasideCafe.ts).
export const onLand=(x:number,z:number)=>onIsland(x,z)||onFerryBoarding(x,z)||onCayLand(x,z)||onLandableDeck(x,z)||onSummitLand(x,z);
/** onLand without the floating decks (the moored deep-sea boats come and go with the camera): the island shore bake's land. */
export const onFixedLand=(x:number,z:number)=>onIsland(x,z)||onFerryBoarding(x,z)||onCayLand(x,z)||onFixedLandableDeck(x,z)||onSummitLand(x,z);
/** 0 on land; otherwise the distance to the nearest shore of either island, causeway or sandbar. */
export function distanceToLand(x:number,z:number){
 if(onIsland(x,z)||onCayLand(x,z)||onLandableDeck(x,z)||onSummitLand(x,z))return 0;
 return Math.min(distanceToShore(x,z),distanceToCayLand(x,z),distanceToLandableDeck(x,z),distanceToSummitLand(x,z));
}
/** distanceToLand without the floating decks (the moored boats): the shore distance the water's DEPTH follows (waterDepth.ts). The
 *  boats still count for the swim range and for landing (distanceToLand). */
export function distanceToShelfLand(x:number,z:number){const C=cove(),d=distanceToOldShelf(x,z);return C?C.shelfLand(x,z,d):d;/* ?cove=1 */}
/** The same without the cove's new land: today's coast, which the sea floor outside the cove keeps (lib/under/seaFloor.ts). */
export function distanceToOldShelf(x:number,z:number){
 if(onIsland(x,z)||onCayLand(x,z)||onSummitLand(x,z))return 0;
 return Math.min(distanceToShore(x,z),distanceToCayLand(x,z),distanceToLandableDeck(x,z,false),distanceToSummitLand(x,z));
}
