/**
 * A lazy part's download that survives a dropped connection (QA robust pass, Nov 14 2026).
 *
 * Every panel, machine and lesson of the island is a next/dynamic chunk fetched on first use. Offline (a car, a lift, the edge of
 * the Wi-Fi), the first tap on one of them (the coin pocket, Settings, the map…) failed the download, React.lazy kept that
 * failure, and the whole island fell to the "No internet right now" error screen (app/error.tsx), whose only way back is a
 * reload. Wrapped as `dynamic(()=>retryImport(()=>import('./Panel')),{ssr:false})`, a failed download now waits instead:
 * offline, until the browser says it is back online, then it tries again; online (a blip), once more after a short pause.
 * While it waits the panel simply is not drawn yet (next/dynamic's Suspense fallback) and the island keeps running. A second
 * failure still rejects, so a real deploy mismatch reaches the error screen and its reload as before. Webpack forgets a failed
 * chunk (JS and CSS), so the retry really fetches again. No timers while online and loaded; one `online` listener while waiting.
 */
import {chunkFailedForUpdate} from './buildUpdate';
export const RETRY_IMPORT_PAUSE_MS=1500;
/** While the device says offline: a quiet retry this often as well as on the 'online' event (onLine can lie; Dec 3 2026). */
export const RETRY_IMPORT_OFFLINE_MS=5000;
/** How many lazy parts are waiting for the connection right now (components/NetSaveNotice.tsx shows "Waiting for internet…"). */
let waitingOffline=0;
const waitSubs=new Set<()=>void>();
const setWaiting=(d:number)=>{waitingOffline=Math.max(0,waitingOffline+d);waitSubs.forEach(f=>f());};
export const netWaitCount=()=>waitingOffline;
export function subscribeNetWait(f:()=>void){waitSubs.add(f);return()=>{waitSubs.delete(f);};}
export function retryImport<T>(load:()=>Promise<T>,pauseMs=RETRY_IMPORT_PAUSE_MS):Promise<T>{
 return load().catch(()=>new Promise<T>((resolve,reject)=>{
  // Second failure (Nov 20 2026): a chunk that is gone because a newer release is live never comes back, so instead of
  // the error screen the part just stays closed while "New update ready. Tap to refresh." shows (lib/buildUpdate.ts).
  // Any other failure still rejects, as before.
  const fail=(err:unknown)=>{chunkFailedForUpdate(err).then(update=>{if(!update)reject(err);},()=>reject(err));};
  const again=()=>{load().then(resolve,fail);};
  if(typeof window!=='undefined'&&typeof navigator!=='undefined'&&navigator.onLine===false){
   // Dec 3 2026: navigator.onLine is not trusted (a desktop Chrome that was online reported false for a whole session, so no
   // 'online' event ever came). Besides the event, a quiet retry every RETRY_IMPORT_OFFLINE_MS: success resolves; a failure keeps
   // waiting (never the error screen while the device says offline). The 'online' event still runs the normal retry at once.
   setWaiting(1);let over=false,tm:ReturnType<typeof setTimeout>|undefined;
   const finish=()=>{if(over)return false;over=true;setWaiting(-1);try{window.removeEventListener('online',onLine);}catch{}if(tm!==undefined)clearTimeout(tm);return true;};
   const onLine=()=>{if(finish())again();};
   const poll=()=>{if(over)return;load().then(v=>{if(finish())resolve(v);},()=>{if(!over)tm=setTimeout(poll,RETRY_IMPORT_OFFLINE_MS);});};
   window.addEventListener('online',onLine,{once:true});tm=setTimeout(poll,RETRY_IMPORT_OFFLINE_MS);
  }
  else setTimeout(again,pauseMs);
 }));
}
/** Offline prefetch noise (polish pass, Nov 14 2026): webpack prefetches the next JS and CSS chunks in the background and drops
 *  the promise, so offline each one logs an uncaught "Loading CSS chunk N failed" / "Loading chunk N failed". Nothing waits on
 *  those (a part the player opens goes through retryImport, which catches its own failure, and a render error still reaches
 *  app/error.tsx), so while offline such an unhandled rejection is quietly marked handled (components/NetSaveNotice.tsx).
 *  Online, or any other error, is left alone. */
export function isOfflineChunkNoise(reason:unknown,online:boolean):boolean{
 if(online||!(reason instanceof Error))return false;
 const code=(reason as Error&{code?:unknown}).code;
 return code==='CSS_CHUNK_LOAD_FAILED'||reason.name==='ChunkLoadError'||/^Loading (CSS )?chunk \S+ failed/.test(reason.message);
}
