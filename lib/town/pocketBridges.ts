// rc-28 (Dec 8 2026, bundle trim): the walk-pocket bridge rows (PLAY-SNAGS2, pocketBridges.data.ts, ~3 KB gzip / ~10 KB raw) are no longer
// in the JS before the first frame. Node (bake / tests): synchronous as before (pocketBridgesSync.ts). Browser: a lazy chunk started when
// world.ts is evaluated (the Game chunk, long before the build reaches the bridge step); a sliced build waits for it at that step
// (world.ts), the prebuilt path gets the same rows from the baked gameplay pack anyway.
import {POCKET_BRIDGES_SYNC} from './pocketBridgesSync';
export type PocketBridgeRows=readonly (readonly [number,number,number,number])[];
let rows:PocketBridgeRows|null=POCKET_BRIDGES_SYNC;let pending:Promise<void>|null=null;let failed=false;
/** Starts the lazy load once (no-op in Node, where the rows are already here). */
export function startPocketBridges():void{if(rows||pending)return;
 pending=import('./pocketBridges.data').then(m=>{rows=m.POCKET_BRIDGES;},()=>{failed=true;});}
export const pocketBridgesNow=():PocketBridgeRows|null=>rows;
export const pocketBridgesFailed=():boolean=>failed;
/** world.ts: the longest a sliced build waits at the bridge step (then it goes on without them and says so). */
export const POCKET_BRIDGES_WAIT_MS=8000;
