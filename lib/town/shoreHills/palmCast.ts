import {shoreOn} from './shoreGate';
/**
 * The palms of West Beach throw their shadow (?shore=1; Dec 31 2026). The stadium's landscape keeps everything it makes out of the shadow pass (stadium2/landscapeBuild.ts, the heat of the old, flat park); on the
 * sand, with the sun low behind them, 48 palms without a shadow stood like stickers. Only chunks that hold palms AND a ready list of what casts (userData.shadowCount) are let in: four of them, 2,672 triangles in
 * all, and the sun's box never holds more than two. Asked where a chunk is made (world.ts), filled (prebuiltMeta.ts) and given its empty slot (prebuiltIsland.ts), so the ready-made island needs no new bake.
 */
export const palmsCast=(kinds:readonly string[],shadowCount:number|undefined):boolean=>shoreOn()&&shadowCount!==undefined&&kinds.includes('palm');
