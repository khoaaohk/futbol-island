/**
 * What stands or lies on the sand without a collider of its own size: a parasol's collider is its pole, a towel has none. Circles for
 * digRules.ts `things`. From the beach tables only (never from what this phone happens to draw), so the marks are the same for everybody.
 */
import {COMIC_BEACHES,shoreRows,edgeRows,type BeachKitName} from '../comicBeachDress';
import {PALM_COAST_UMBRELLAS} from '../beachLoungers';
import {NORTH_BEACH_UMBRELLAS} from '../shoreline';
import type {Thing} from './digRules';
const R:Partial<Record<BeachKitName,number>>={pitch:5.5,parasol:1.3,lounger:1.5,deckChair:1,lifeguard:1.8,surfRack:2.2,sign:1.6,iceStand:1.7,tree:.9,castle:1,towel:1.4,kite:1,patch:1.4,shell:.3,starfish:.3,pebbles:.5,crab:.3,gull:.4};
/** Found by measuring every place against what is drawn there (tests/digging.cjs part 3): the cay roundabout's laid edge, 10 cm over the sand,
 *  and a bush of the raised shore that has no collider. */
const MEASURED:readonly Thing[]=[{x:524,z:-152,r:25},{x:-37.6,z:109.1,r:1.5}];
export type DigAsset={kind?:string;x:number;z:number};
/** `assets`: world.assets (the umbrellas with their two loungers stand where the builder nudged them). */
export function digThings(assets:readonly DigAsset[]=[]):Thing[]{const out:Thing[]=[...MEASURED];
 for(const b of COMIC_BEACHES)for(const r of [...b.rows,...shoreRows(b),...edgeRows(b)])out.push({x:r[1],z:r[2],r:R[r[0]]??.7});
 for(const u of [...PALM_COAST_UMBRELLAS,...NORTH_BEACH_UMBRELLAS])out.push({x:u.x+1,z:u.z+.6,r:3.2});
 for(const a of assets)if(a.kind==='beach-umbrella')out.push({x:a.x,z:a.z,r:2.9});
 return out;}
