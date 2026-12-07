/** pb5 (Dec 1 2026): tiny title -> loader signals for the packs-or-device choice (prebuiltIsland.ts). Kept apart from islandPacks.ts so
 *  the title bundle (components/root/islandPreload.ts) does not import the pack decoder. */
import {currentDeviceFamily,isIosFamily} from '../analytics/deviceFamily';import {crashLevel,DIED_KEY} from '../playSession';import {parseFailRecord,PB_FAIL_KEY,pbAllActive,cpuFactor,pbAllEarlyRule,packsWarmSeen} from '../prebuiltPath';
let playAt=0,pf:'none'|'requested'|'done'='none';
/** the Play pill was tapped (warmIsland 'play'). */
export const notePlayTap=()=>{if(!playAt)playAt=Date.now();};
export const playTapped=()=>playAt>0;
/** the title's pack prefetch: requested (starting / running) or done (finished, failed or cancelled). */
export const notePackPrefetch=(s:'requested'|'done')=>{pf=s;};
export const packPrefetchState=()=>pf;
/** release-2: a connection that says "device build" on its own, before any island request (Save-Data, 2g / 3g, a Network Information
 *  downlink under 6 Mbps: the same rules as islandPacks.ts choosePackPath, which would reject the packs anyway; below 6 Mbps nothing
 *  is ever prefetched, so the cache cannot be warm). Measured Slow 4G: waiting for current.json + manifest cost the device build ~4 s.
 *  Returns the reason, or null (no clear answer: ask the manifest). Never throws. */
export function connSaysDevice(memory=false):string|null{try{const c=(navigator as unknown as {connection?:{effectiveType?:string;downlink?:number;saveData?:boolean}}).connection;if(!c)return null;
 if(packsWarmSeen())return null;/* rc-23: a warm device asks the manifest (choosePackPath: 'cached' = the packs from Cache Storage, whatever the line says) */
 if(c.saveData)return 'savedata';if(c.effectiveType&&(memory?/^(slow-2g|2g)$/:/^(slow-2g|2g|3g)$/).test(c.effectiveType))return 'ect-'+c.effectiveType;
 if(memory)return null;/* a memory-constrained device takes the packs on 3g / a slow downlink too (memoryWhy below) */
 {let e=null;try{e=pbAllEarly(c);}catch{e=null;}if(e)return e;}
 if(typeof location!=='undefined'&&!/[?&]pb_area=0(&|$)/.test(location.search))return null;/* area-load (`pb_area`, on by default since Dec 2 2026; off with `&pb_area=0`): the downlink alone says nothing; choosePackPath prices the ARRIVAL bytes */
 if(typeof c.downlink==='number'&&c.downlink>0&&c.downlink<6)return 'downlink '+c.downlink;return null;}catch{return null;}}
/** release-2 (Dec 1, a real iPhone XS on home Wi-Fi chose the device build as "too slow" and was then killed for memory): the pre-built
 *  path exists for MEMORY. A memory-constrained device takes the packs even when the download is slower than the speed rule affords
 *  (islandPacks.ts choosePackPath `memory`), unless Save-Data / 2g / slow-2g or a measured ETA over PB_MEMORY_MAX_MS. Memory-constrained =
 *  an iPhone / iPad (touch WebKit: lib/analytics/deviceFamily.ts, iOS reports no memory size), navigator.deviceMemory <= 4, a crash mark
 *  (lib/playSession.ts crashLevel) or a "died while loading" record (this tab's death mark, or a pre-built 'died' failure record).
 *  `&pb_choose=speed` = the speed rule only (tests). Pure rule here; memoryWhyNow() reads the page. */
export type MemoryInputs={family:string;deviceMemory?:number;crash:number;died:boolean;search:string};
export function memoryWhy(i:MemoryInputs):string|null{
 try{if(new URLSearchParams(i.search).get('pb_choose')==='speed')return null;}catch{/* default */}
 if(isIosFamily(i.family))return 'ios';
 if(typeof i.deviceMemory==='number'&&i.deviceMemory>0&&i.deviceMemory<=4)return 'mem'+i.deviceMemory;
 if(i.crash>0)return 'crash';if(i.died)return 'died';return null;
}
let memWhy:string|null|undefined;
export function memoryWhyNow():string|null{
 if(memWhy!==undefined)return memWhy;
 try{let died=false;try{died=sessionStorage.getItem(DIED_KEY)==='load'||parseFailRecord(localStorage.getItem(PB_FAIL_KEY))?.r==='died';}catch{died=false;}
  memWhy=memoryWhy({family:currentDeviceFamily().family,deviceMemory:(navigator as unknown as {deviceMemory?:number}).deviceMemory,crash:crashLevel(),died,search:typeof location==='undefined'?'':location.search});}
 catch{memWhy=null;}
 return memWhy;
}
/** release-2: the Play stream's share of the pack bytes in (0..1), null before it opens (the title's water fill follows it). */
let packFrac:number|null=null;
export const notePackProgress=(f:number)=>{packFrac=Math.max(0,Math.min(1,f));};
export const packProgress=()=>packFrac;
/** release-2: the game is interactive (Town's first frame is up and the card gone): the device path's background prefetch waits for it. */
let interactive=false;const onI:(()=>void)[]=[];
export const noteInteractive=()=>{if(interactive)return;interactive=true;for(const f of onI.splice(0))try{f();}catch{}};
export const whenInteractive=(f:()=>void)=>{if(interactive)f();else onI.push(f);};
/** P6: the CPU probe, the early rule and the warm marker live in lib/prebuiltPath.ts (the resolver uses them); re-exported here. */
export {CPU_PROBE_MS,CPU_PROBE_REF_ITERS,cpuProbeIters,cpuFactor,_cpuReset,PB_ALL_GAIN_MS,PB_ALL_CPU_MIN,PB_ALL_CPU_MAX,PB_ALL_BYTES_X,PB_ALL_FIRST_BYTES,PB_WARM_KEY,notePacksWarm,pbAllAfford,noSampleEstimate,pbAllEarlyRule} from '../prebuiltPath';
function pbAllEarly(c:{effectiveType?:string;downlink?:number;rtt?:number}):string|null{
 try{if(typeof location!=='undefined'&&/[?&]pb_choose=(0|speed)(&|$)/.test(location.search))return null;const all=pbAllActive();if(!all)return null;
  return pbAllEarlyRule({all,warm:packsWarmSeen(),conn:c,cpu:cpuFactor()});}catch{return null;}}
