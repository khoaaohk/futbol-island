// stadium-S1 (Dec 10 2026) / stadium-merge2 (Dec 11 2026, first-load JS): the new two-deck stadium's bridges. NOT first-frame JS any
// more: only the lazy chunk (stadium2/mount, flight) and Node tools (bake, headless gates) import this file. The slots live on the land
// module's object (stadium2Land.ts S2RT), which first-frame readers reach INLINE through the one handed-over global `__fiStadium2Land`
// (world.ts, Town.tsx, stadiumFlight.ts, stadiumSit.ts, prebuiltIsland.ts): with the switch off nothing is handed over, every read is
// undefined and every reader keeps today's path.
import {S2RT,type S2Runtime} from './stadium2Land';
type S2=typeof import('./stadium2/mount');
export type S2Mounted=NonNullable<S2Runtime['hub']>;
/** The chunk once it is here (null: switch off, or failed). */
export const stadium2Mod=():S2|null=>S2RT.mod??null;
/** Node tools (bake, headless gates) hand the chunk in synchronously before the island builds (the page: stadium2Land.s2Enter). */
export function setStadium2Mod(m:S2|null){S2RT.mod=m;}
/** The mounted bowl's bridges (crowd gate F7, updater gates F1, warm steps F8). Set by the lazy chunk when the new bowl is mounted. */
export function setStadium2Mounted(m:S2Mounted|null){S2RT.hub=m;}
export const stadium2Mounted=():S2Mounted|null=>S2RT.hub??null;
/** stadium-S1b flight: the new bowl's solids + roof ceiling (read by stadiumFlight.ts). */
export function setStadium2Flight(h:S2Runtime['flight']){S2RT.flight=h;}
export const stadium2Flight=()=>S2RT.flight??null;
