/**
 * THE NEW ISLAND'S ONE SWITCH (Jan 1 2027). The raised shore, the west cliffs, Nando's home, the sea that shows what lies below, the garden, the living animals and the sailfish's splash were built behind `?shore=1`, `?seamatch=1`,
 * `?garden=1`, `?animals=1` and `?leap=1`. A build with NEXT_PUBLIC_NEW_ISLAND=1 has them all on without any word in the address; `?shore=0` gives the island as it was before (its own bake is still made), `?garden=0` and the others
 * take out one piece. Since Jan 2 2027 also `hands` (fishing anywhere, digging) and `cave` (the sea cave at Hidden Beach). A build without the setting, Node's checks and the bakes go by the address alone, as before. No imports: every gate reads it.
 */
let ALL=false;try{ALL=process.env.NEXT_PUBLIC_NEW_ISLAND==='1';}catch{/* a sandbox with no `process` (tests): off */}
export const NEW_ISLAND=ALL;
export const newIsland=(q:string,key:'shore'|'seamatch'|'garden'|'animals'|'leap'|'hands'|'cave',all:boolean=NEW_ISLAND)=>new RegExp('[?&]'+key+'=1(&|$)').test(q)||all&&!new RegExp('[?&](shore|'+key+')=0(&|$)').test(q);
