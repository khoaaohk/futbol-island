/** REEF-TROPICAL (with sea_surf only): the hand-over, all that the first download carries. reefTropical.ts tells the rest; `m` is filled by components/root/gameLoader.ts before the island is built. */
export const REEF_ON:{m:typeof import('./reefTropical')|null}={m:null};
export const reefEnter=()=>import('./reefTropical').then(m=>{REEF_ON.m=m;},()=>{/* a failed download = the reef as it is without the switch */});
