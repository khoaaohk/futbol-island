/**
 * SURF-ISLE (Dec 23 2026): the switch and the hand-over, all that the first download carries of the surf. ON since Dec 24 2026; `?surf_sea=0`
 * or `lag=0` turns it off (`surf` in the address is the older switch of the lawn's soft edges: lib/town/surfaceEdges.ts). islandArea.tsx tells the rest.
 */
type G={__fiSurf?:typeof import('./islandArea')};
/** The surf sea's numbers and map pin, or undefined: switch off, a server, a test. */
export const surfArea=()=>(globalThis as G).__fiSurf;
export const surfWanted=(q:string)=>!/[?&](surf_sea|lag)=0(&|$)/.test(q);
/** gameLoader.ts, before the island's modules are evaluated. A failed download = no surf today, the island as always. */
export const surfEnter=()=>import('./islandArea').then(m=>{(globalThis as G).__fiSurf=m;},()=>{});
