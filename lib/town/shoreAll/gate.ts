/**
 * The raised town's switch (Dec 30 2026): `?shore=1`, off by default, brings the cove with it. No imports, a few hundred bytes. With the switch on
 * components/root/gameLoader.ts fetches ./index (a lazy chunk) BEFORE the island's modules evaluate and hands it over on a global, as the cove does.
 */
import {newIsland} from '../../newIsland';
export const SHORE_KEY='__fiShore';
export type ShoreAll=typeof import('./index');
export const shoreWanted=(q:string)=>newIsland(q,'shore')&&!/[?&]lag=0(&|$)/.test(q);
export const shore=():ShoreAll|null=>(globalThis as {[SHORE_KEY]?:ShoreAll})[SHORE_KEY]??null;
/** Metres the whole stadium stands higher than its 4.2 m terrace: THE one number of its rise (Dec 30 2026, owner: "yeah the stadium needs to rise too").
 *  The bowl's own heights (stadium2/layout.ts baseY, flight.ts base, westElevation.ts STADIUM_BASE) hold it from the start; the land round it and the old
 *  builder's pitch pieces are built on 4.2 m and go up with the town (raise.ts). 0 without ?shore=1. */
export const stadiumUp=():number=>shore()?.LEVEL??0;
export function setShore(h:ShoreAll|null){(globalThis as {[SHORE_KEY]?:ShoreAll|null})[SHORE_KEY]=h;}
/** The ground's paint for the lazy chunk (groundTint.ts puts it here as it loads, isleBanks.ts takes it when it builds): no order of loading to get wrong. */
export const TINT:{f?:typeof import('../../graphics/groundTint').tintGroundMesh}={};
