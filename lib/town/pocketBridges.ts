// rc-28 (Dec 8 2026, bundle trim): the walk-pocket bridge rows (PLAY-SNAGS2, pocketBridges.data.ts, ~3 KB gzip / ~10 KB raw) are no longer
// in the JS before the first frame. Node (bake / tests): synchronous as before (pocketBridgesSync.ts). Browser: a lazy chunk started when
// world.ts is evaluated (the Game chunk, long before the build reaches the bridge step); a sliced build waits for it at that step
// (world.ts), the prebuilt path gets the same rows from the baked gameplay pack anyway.
import {POCKET_BRIDGES_SYNC} from './pocketBridgesSync';
import {STADIUM2,STADIUM_OLD} from './westParkLayout';
import {inS2Allowed} from './stadium2Land';
export type PocketBridgeRows=readonly (readonly [number,number,number,number])[];
/** stadium-S1b (lag_stadium2; INTEGRATION F7): the generated boxes that closed gaps between the OLD bowl's / old gate's colliders (removed
 *  with the switch on) are dropped: inside the new stadium's allowed area or the old bowl's footprint + 6 m (41 of 383 on Dec 7's table).
 *  The new bowl's own colliders leave no pocket (tests/stadium2-walk.cjs). Switch off: the table as generated. */
export const s2BridgeDropped=(x:number,z:number)=>STADIUM2&&(inS2Allowed(x,z)||Math.abs(x-STADIUM_OLD.x)<STADIUM_OLD.bowlW/2+6&&Math.abs(z-STADIUM_OLD.z)<STADIUM_OLD.bowlL/2+6);
const s2Rows=(r:PocketBridgeRows|null):PocketBridgeRows|null=>r&&STADIUM2?r.filter(b=>!s2BridgeDropped(b[0],b[1])):r;
let rows:PocketBridgeRows|null=s2Rows(POCKET_BRIDGES_SYNC);let pending:Promise<void>|null=null;let failed=false;
/** Starts the lazy load once (no-op in Node, where the rows are already here). */
export function startPocketBridges():void{if(rows||pending)return;
 pending=import('./pocketBridges.data').then(m=>{rows=s2Rows(m.POCKET_BRIDGES);},()=>{failed=true;});}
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
