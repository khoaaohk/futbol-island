/**
 * The detailed sea creatures (Dec 23 2026, owner: "the whale looks flat and doesn't look right", "make sure these sea creatures look
 * detailed"), behind `?sea_surf=1` like the water they swim in. This file is all the game carries without the switch: with it, the
 * models and their paint (seaCreaturesKit.ts, a lazy piece) are fetched as soon as the island's code is read, long before the first
 * animal is placed. Nothing goes into the first download. A failed download = the animals as they are without the switch.
 */
import {SEA_SURF} from './seaSurf';
export type CreatureKit=typeof import('./seaCreaturesKit');
export const CREATURES:{kit:CreatureKit|null;wait:Promise<unknown>|null}={kit:null,wait:null};
/** `use` gets the kit at once if it is here, later if it is on its way, or null (switch off, or the download failed). */
export function withCreatures(use:(kit:CreatureKit|null)=>void):void{
 if(CREATURES.kit||!SEA_SURF.m){use(CREATURES.kit);return;}
 (CREATURES.wait??=import('./seaCreaturesKit').then(m=>{CREATURES.kit=m;},()=>{/* the old animals */})).then(()=>use(CREATURES.kit));
}
/** Asked for early, while the island is still being built. */
if(SEA_SURF.m)withCreatures(()=>{});
