/** SEA-SURF (ON since Dec 24 2026; `?sea_surf=0` or lag=0 = the sea before it): the switch and the hand-over, all that the first download carries. seaSurfText.ts tells the rest; `m` is filled by components/root/gameLoader.ts before the island is built. */
export const SEA_SURF:{m:typeof import('./seaSurfText')|null;/** the swell's height (m) under a swimmer / anywhere; set by seaSwell.ts */lift?:(x:number,z:number,seen?:boolean)=>number}={m:null};
export const seaSurfWanted=(q:string)=>!/[?&](sea_surf|lag|lag_islandsea)=0(&|$)/.test(q);
export const seaSurfEnter=()=>import('./seaSurfText').then(m=>{SEA_SURF.m=m;},()=>{/* a failed download = the sea as it is without the switch */});
