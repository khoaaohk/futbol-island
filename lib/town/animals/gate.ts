/**
 * The live animals' switch (Dec 30 2026): `?animals=1`, off by default; `?lag=0` keeps it off. No imports: the default page carries these lines and nothing else.
 * With it components/root/gameLoader.ts fetches ./index (a lazy piece) before the island's modules, because the still animals are taken out of the ready-made
 * pieces as those are read (islandPacksThree.ts). A failed download = the island as it is without the switch.
 */
import {newIsland} from '../../newIsland';
export const ANIMALS:{m:typeof import('./index')|null}={m:null};
export const animalsWanted=(q:string)=>newIsland(q,'animals')&&!/[?&]lag=0(&|$)/.test(q);
/** Hands the piece over: here, and on the global for islandPacksThree.ts. */
export const animalsGive=(m:typeof import('./index'))=>{ANIMALS.m=m;(globalThis as {__fiAnimals?:unknown}).__fiAnimals=m;};
export const animalsEnter=()=>import('./index').then(animalsGive,()=>{/* as without it */});
