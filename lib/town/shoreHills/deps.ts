// What the cove needs from the island's own modules, handed in by them (coveHook.ts) while they evaluate. So this lazy chunk imports no
// island module and pulls nothing forward. Types only from there.
import type * as Rail from '../trainTrack';
import type * as Shore from '../shoreline';
import type * as Elev from '../elevation';
export let TRACK:typeof Rail.TRACK,ISLAND_SHORE:typeof Shore.ISLAND_SHORE,INTERIOR_GRASS:typeof Shore.INTERIOR_GRASS,insidePolygon:typeof Elev.insidePolygon,ringDistance:typeof Elev.ringDistance;
export type ShoreDeps={TRACK:typeof TRACK;ISLAND_SHORE:typeof ISLAND_SHORE;INTERIOR_GRASS:typeof INTERIOR_GRASS;insidePolygon:typeof insidePolygon;ringDistance:typeof ringDistance};
export function setShoreDeps(d:ShoreDeps){({TRACK,ISLAND_SHORE,INTERIOR_GRASS,insidePolygon,ringDistance}=d);}
export const smooth=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
