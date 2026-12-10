// rc-28 (Dec 8 2026, bundle trim): the walk-pocket bridge rows (PLAY-SNAGS2, pocketBridges.data.ts, ~3 KB gzip / ~10 KB raw) are no longer
// in the JS before the first frame. Node (bake / tests): synchronous as before (pocketBridgesSync.ts). Browser: a lazy chunk started when
// world.ts is evaluated (the Game chunk, long before the build reaches the bridge step); a sliced build waits for it at that step
// (world.ts), the prebuilt path gets the same rows from the baked gameplay pack anyway.
import {POCKET_BRIDGES_SYNC,POCKET_BRIDGES_S2_SYNC} from './pocketBridgesSync';
/** stadium2-land (Dec 10 2026): with lag_stadium2 the switch-on island's own rows (pocketBridges.s2.data.ts, its own lazy chunk). */
const S2P=!!((globalThis as {__fiStadium2Land?:unknown}).__fiStadium2Land);
export type PocketBridgeRows=readonly (readonly [number,number,number,number])[];
let rows:PocketBridgeRows|null=S2P?POCKET_BRIDGES_S2_SYNC:POCKET_BRIDGES_SYNC;let pending:Promise<void>|null=null;let failed=false;
/** Starts the lazy load once (no-op in Node, where the rows are already here). */
export function startPocketBridges():void{if(rows||pending)return;
 pending=(S2P?import('./pocketBridges.s2.data'):import('./pocketBridges.data')).then(m=>{rows=m.POCKET_BRIDGES;},()=>{failed=true;});}
export const pocketBridgesNow=():PocketBridgeRows|null=>rows;
export const pocketBridgesFailed=():boolean=>failed;
/** world.ts: the longest a sliced build waits at the bridge step (then it goes on without them and says so). */
export const POCKET_BRIDGES_WAIT_MS=8000;
/** rc-28b: the longest Town waits for the rows before a ONE-GO build (runSteps cannot yield, so world.ts could not wait there). */
export const POCKET_BRIDGES_ONEGO_WAIT_MS=500;
/** rc-28b (Dec 8 2026): runs `go` (Town's mount) at once when no one-go build is coming, or the rows are here / failed (the normal case:
 *  the ~3.5 KB chunk started when world.ts was evaluated, long before the Play tap). Otherwise waits for the chunk, at most `capMs`, then
 *  runs `go` either way; beacon `w:bridges onego wait <ms>|failed <ms>|cap <ms>` (cap: world.ts then logs `w:bridges none one-go`).
 *  Returns a cancel (unmount before `go` ran). */
export function beforeOneGoBuild(needed:boolean,go:()=>void,o:{capMs?:number;beacon?:(s:string)=>void}={}):()=>void{
 if(!needed||rows||failed){go();return()=>{};}
 startPocketBridges();if(rows||failed||!pending){go();return()=>{};}
 let done=false;const t0=performance.now(),cap=o.capMs??POCKET_BRIDGES_ONEGO_WAIT_MS;
 const fin=(why:string)=>{if(done)return;done=true;clearTimeout(timer);try{o.beacon?.(`w:bridges onego ${why} ${Math.round(performance.now()-t0)}`);}catch{/* report only */}go();};
 const timer=setTimeout(()=>fin('cap'),cap);
 void pending.then(()=>fin(rows?'wait':'failed'));
 return()=>{done=true;clearTimeout(timer);};
}
