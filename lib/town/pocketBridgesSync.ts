// rc-28 (Dec 8 2026): the pocket-bridge rows, synchronously. Node (the island bake, tests, scripts) loads this file as it is; the CLIENT
// webpack build swaps it for pocketBridgesSync.web.ts (null) in next.config.mjs, so the 383 rows leave the JS before the first frame and
// arrive as their own small chunk (pocketBridges.ts startPocketBridges).
export {POCKET_BRIDGES as POCKET_BRIDGES_SYNC} from './pocketBridges.data';
// stadium2-land (Dec 10 2026): the switch-on island's rows (lag_stadium2; scripts/gen-pocket-bridges.cjs with STADIUM2=1).
export {POCKET_BRIDGES as POCKET_BRIDGES_S2_SYNC} from './pocketBridges.s2.data';
// GROUND-FIX (Dec 22 2026): the collider corrections' generated rows (colliderFixes.ts) travel the same way.
export {COLLIDER_FIXES as COLLIDER_FIXES_SYNC} from './colliderFixes.data';
