/** pb5 (Dec 1 2026): tiny title -> loader signals for the packs-or-device choice (prebuiltIsland.ts). Kept apart from islandPacks.ts so
 *  the title bundle (components/root/islandPreload.ts) does not import the pack decoder. */
import {currentDeviceFamily,isIosFamily} from '../analytics/deviceFamily';import {crashLevel,DIED_KEY} from '../playSession';import {parseFailRecord,PB_FAIL_KEY} from '../prebuiltPath';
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
 if(c.saveData)return 'savedata';if(c.effectiveType&&(memory?/^(slow-2g|2g)$/:/^(slow-2g|2g|3g)$/).test(c.effectiveType))return 'ect-'+c.effectiveType;
 if(memory)return null;/* a memory-constrained device takes the packs on 3g / a slow downlink too (memoryWhy below) */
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
/** P6 everyone (Dec 2 2026): a quick CPU probe for the packs-or-device choice (islandPacks.ts choosePackPath `all`). Counts how many
 *  iterations of a fixed float loop fit in CPU_PROBE_MS (bounded: never more than ~CPU_PROBE_MS of main thread, once per page) and
 *  divides the reference count by it: 1 = the reference desktop, 4 = four times slower. Timer coarsening (Safari / Firefox 1 ms) costs
 *  at most ~1 / CPU_PROBE_MS of error. `&pb_cpu=<n>` pins the factor (tests). Never throws; null when it cannot run. */
export const CPU_PROBE_MS=8,CPU_PROBE_REF_ITERS=900_000/* headless Chrome + WebKit on the reference Mac (M-series, 10 cores), Dec 2: 0.86-0.99 M; Chrome 2x 0.42 M, 4x 0.22 M, 6x 0.15 M */;
let cpuF:number|null|undefined;let probeSink=0;
export function cpuProbeIters(ms:number=CPU_PROBE_MS,now:()=>number=()=>performance.now()):number{
 const t0=now();let n=0,x=0.5;
 for(;;){for(let k=0;k<1024;k++){x=x*1.0000001+Math.sqrt(k+x)*1e-9;}n+=1024;if(now()-t0>=ms)break;if(n>1e9)break;}
 probeSink+=x;return n*ms/Math.max(ms,now()-t0);}
export function cpuFactor():number|null{
 if(cpuF!==undefined)return cpuF;
 try{const p=typeof location!=='undefined'?new URLSearchParams(location.search).get('pb_cpu'):null;if(p&&Number(p)>0)return cpuF=Number(p);
  if(typeof performance==='undefined')return cpuF=null;
  cpuProbeIters(1);/* warm the loop (JIT) first; the better of two halves (a GC / another task in one half) */const it=2*Math.max(cpuProbeIters(CPU_PROBE_MS/2),cpuProbeIters(CPU_PROBE_MS/2));cpuF=it>0?CPU_PROBE_REF_ITERS/it:null;}
 catch{cpuF=null;}
 return cpuF;}
export const _cpuReset=()=>{cpuF=undefined;};
