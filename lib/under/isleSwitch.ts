/** UNDER-ISLE (ON since Dec 24 2026; `?under=0` or lag=0 = the old dive rooms): the switch, all that the first download carries of the under world. isle.ts tells the rest. */
export const underWanted=(q:string)=>!/[?&](under|lag)=0(&|$)/.test(q);
