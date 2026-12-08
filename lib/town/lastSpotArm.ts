/** lastspot (Dec 7 2026): the title's one-line arm (lib/town/lastSpot.ts reads it). Kept apart so the title bundle carries ~100 bytes,
 *  not the decision / saver code (that lives in the game chunks). */
export function armLastSpot(){try{(globalThis as unknown as {__fiLastSpotArmed?:boolean}).__fiLastSpotArmed=true;}catch{/* frozen global: no resume */}}
