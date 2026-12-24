/** UNDER-ISLE (Dec 24 2026, OFF; `?under=1` = on): the switch, all that the first download carries of the under world. isle.ts tells the rest. */
export const underWanted=(q:string)=>/[?&]under=1(&|$)/.test(q);
