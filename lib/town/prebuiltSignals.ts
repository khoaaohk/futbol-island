/** pb5 (Dec 1 2026): tiny title -> loader signals for the packs-or-device choice (prebuiltIsland.ts). Kept apart from islandPacks.ts so
 *  the title bundle (components/root/islandPreload.ts) does not import the pack decoder. */
import {currentDeviceFamily,isIosFamily} from '../analytics/deviceFamily';import {crashLevel,DIED_KEY} from '../playSession';import {parseFailRecord,PB_FAIL_KEY,pbAllActive} from '../prebuiltPath';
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

/** P6 (`pb_all`): the island bytes before frame 0 on a first visit (arrival packs 5.6 MiB x PB_ALL_BYTES_X: pictures + snapshot ride
 *  along; islandPacks.ts prices the real manifest later) and the per-CPU-unit saving (islandPacks.ts PB_ALL_GAIN_MS). Kept here so the
 *  title bundle does not import the pack decoder; islandPacks.ts re-exports them. */
export const PB_ALL_GAIN_MS=2600,PB_ALL_CPU_MIN=1,PB_ALL_CPU_MAX=8,PB_ALL_BYTES_X=1.9,PB_ALL_FIRST_BYTES=5.6*1048576*1.9;
/** set once this browser has had every arrival pack in its cache (title prefetch done, or a pre-built load ready): the early "device"
 *  answer below is never given then (a warm cache wins on any line: the manifest is asked). Value = when. */
export const PB_WARM_KEY='fi2-pb-warm-v1';
export const notePacksWarm=()=>{try{localStorage.setItem(PB_WARM_KEY,String(Date.now()));}catch{/* private mode: the manifest decides */}};
const packsWarmSeen=()=>{try{return !!localStorage.getItem(PB_WARM_KEY);}catch{return false;}};
export const pbAllAfford=(cpu:number|null|undefined)=>PB_ALL_GAIN_MS*Math.min(PB_ALL_CPU_MAX,Math.max(PB_ALL_CPU_MIN,typeof cpu==='number'&&cpu>0&&isFinite(cpu)?cpu:PB_ALL_CPU_MIN));
/** Chrome's answer before it has any sample of its own (measured: headless Chrome on every line, 1.45-1.75 Mbps, rtt 100, '4g'). */
export const noSampleEstimate=(c:{effectiveType?:string;downlink?:number;rtt?:number}|null|undefined)=>!!c&&c.effectiveType==='4g'&&c.rtt===100&&typeof c.downlink==='number'&&c.downlink>=1.2&&c.downlink<=1.9;
/** P6 (measured Fast 4G, Pixel 4x: choosing the device build only after current.json + the manifest cost ~3-7 s against the dark
 *  device path): a first visit whose connection estimate (trusted: below Chrome's 10 Mbps cap, not the no-sample answer) cannot download
 *  the first-visit bytes within the CPU-scaled saving takes the device build AT ONCE, before any island request. Pure + page reader. */
export function pbAllEarlyRule(i:{all:boolean;warm:boolean;conn:{effectiveType?:string;downlink?:number;rtt?:number}|null;cpu:number|null}):string|null{
 if(!i.all||i.warm||!i.conn||noSampleEstimate(i.conn))return null;
 const dl=i.conn.downlink;if(typeof dl!=='number'||!(dl>0)||dl>=10)return null;
 const eta=PB_ALL_FIRST_BYTES*8/(dl*1000),a=pbAllAfford(i.cpu);
 return eta>a?`est eta ${(eta/1000).toFixed(1)}s dl ${dl} a${(a/1000).toFixed(1)}`:null;}
function pbAllEarly(c:{effectiveType?:string;downlink?:number;rtt?:number}):string|null{
 try{if(typeof location!=='undefined'&&/[?&]pb_choose=(0|speed)(&|$)/.test(location.search))return null;const all=pbAllActive();if(!all)return null;
  return pbAllEarlyRule({all,warm:packsWarmSeen(),conn:c,cpu:cpuFactor()});}catch{return null;}}
