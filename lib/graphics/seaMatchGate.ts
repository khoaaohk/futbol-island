/**
 * The trial's switch (Dec 30 2026; owner: "We need to make sure all surfaces match with what's below the water too"): `?seamatch=1`, off by default. As lib/town/shoreHills/gate.ts does it: with the switch on
 * components/root/gameLoader.ts fetches ./seaMatch (a lazy chunk) before the ocean's program is made; without it not a letter of any program changes and nothing is fetched.
 */
import {newIsland} from '../newIsland';
const KEY='__fiSeaMatch';
type M=typeof import('./seaMatch');
export const seaMatchWanted=(q:string)=>newIsland(q,'seamatch')&&!/[?&](sea_surf|lag|lag_islandsea)=0(&|$)/.test(q);
export const seaMatch=():M|null=>(globalThis as {[KEY]?:M})[KEY]??null;
export function setSeaMatch(m:M|null){(globalThis as {[KEY]?:M|null})[KEY]=m;}
