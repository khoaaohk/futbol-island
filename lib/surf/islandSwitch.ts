/**
 * SURF-ISLE (Dec 23 2026): the switch and the hand-over, all that the first download carries of the surf. `?surf=1` turns it on (OFF by
 * default; `lag=0` keeps it off). islandArea.tsx tells the rest.
 */
type G={__fiSurf?:typeof import('./islandArea')};
/** The surf sea's numbers and map pin, or undefined: switch off, a server, a test. */
export const surfArea=()=>(globalThis as G).__fiSurf;
/** gameLoader.ts, before the island's modules are evaluated. A failed download = no surf today, the island as always. */
export const surfEnter=()=>import('./islandArea').then(m=>{(globalThis as G).__fiSurf=m;},()=>{});
