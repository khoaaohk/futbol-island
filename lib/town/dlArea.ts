/**
 * dl-area (Dec 5 2026, _recovery-nov20/DL-AREA-DEC5.md; DARK: `lagswitch dlarea` is in LAG_DEFAULT_OFF): the first-visit download, critical
 * bytes first. The ledger (DL-AREA-DEC5 part 1) showed that on a phone-like line (9 Mbps / 150 ms) the title dwell spends the line on
 * the 23 atlases, the side files and the 0.8 MB shore field while the spawn packs, the bytes frame 0 actually waits for, come one
 * request at a time (10 of 49 by the Play tap; the build then waits ~5 s at chunk-merge), and the title build draws three picture
 * families on the CPU because their atlases were not transcoded within TEX_WAIT_MS.
 *
 *   `&lag_dlarea=1`   the first-visit path: (a) the title pack prefetch runs DL_PACK_LANES requests at once, nearest first
 *                     (islandPacks.ts prefetchIsland; the measured throughput counts the lanes' busy wall time, not the sum);
 *                     (b) the shore-field file (needed only by the shore bake, which runs after frame 0) starts once the spawn packs
 *                     are in (title prefetch done / phase 1 in) or at frame 0 (prebuiltIsland.ts); (c) a build that starts on the
 *                     title (nobody waiting) waits for its pictures up to DL_TITLE_TEX_MS instead of drawing them on the CPU; after
 *                     the Play tap the old TEX_WAIT_MS rule applies from the tap (islandTextures.ts texWaiting); + the ledger lines.
 *   `&lag_dlarea=log` only the ledger lines (behaviour = default).
 *   off (default)     nothing here runs; no `dl:` line.
 * Ledger lines (beacon, kept after the 30 s marks): `dl:f0 <MB> <n> p<packs> t<pictures> j<js> s<side files> o<other>` = bytes that
 * finished arriving before frame 0 (Resource Timing; Cache Storage reads are not network); `dl:60 ...` the same for the 60 s after
 * frame 0 (+ a<audio>); `dl:wait packs <ms>` (the build waited at chunk-merge for the spawn packs), `dl:wait tex <ms>` (the build's
 * picture wait), each only when > DL_WAIT_REPORT_MS.
 */
import {beacon} from '../loadBeacon';
import {playTapped} from './prebuiltSignals';

export type DlMode='off'|'on'|'log';
/** `&lag_dlarea=1` = on, `=log` = ledger lines only; `&lag=0` forces off. Pure on a given query (tests). */
export function dlAreaModeOf(search:string):DlMode{let p:URLSearchParams;try{p=new URLSearchParams(search);}catch{return 'off';}
 if(p.get('lag')==='0')return 'off';const v=p.get('lag_dlarea');return v==='1'||v==='on'?'on':v==='log'?'log':'off';}
let mode:DlMode|undefined;
/** night-fixes (Dec 6 2026, real XS: arriving on /play by client-side navigation from /privacy ignored the switch): the root island
 *  preload imports this module on any page, so the mode is cached only once read ON /play (the URL at /play time); other pages read
 *  their own URL each call. */
export function dlAreaMode():DlMode{if(mode!==undefined)return mode;let s='',at='';try{const l=(globalThis as unknown as {location?:{search?:string;pathname?:string}}).location;s=l?.search??'';at=l?.pathname??'';}catch{/* none */}
 const m=dlAreaModeOf(typeof s==='string'?s:'');if(typeof window!=='undefined'&&typeof at==='string'&&/^\/play(\/|$)/.test(at)){mode=m;if(m!=='off')rtBuffer();}return m;}
/** SPEED-1 (Dec 29 2026, `lag_packfirst`, ON by default; `&lag_packfirst=0` or `&lag=0` = the order before): what a first visit downloads, in
 *  which order (docs/performance-guide.md, "The first download in the order the island needs it"): the packs start when the game's code is in,
 *  the small files before them, several packs at once, the pictures after them (each shows one flat colour until it lands), the shore field last. */
export function packFirst():boolean{if(first!==undefined)return first;let s='',at='';try{const l=(globalThis as unknown as {location?:{search?:string;pathname?:string}}).location;s=l?.search??'';at=l?.pathname??'';}catch{/* none */}
 let v=true;try{const q=new URLSearchParams(s);v=q.get('lag')!=='0'&&q.get('lag_packfirst')!=='0';}catch{/* on */}if(/^\/play(\/|$)/.test(at))first=v;return v;}
let first:boolean|undefined;
/** the behaviour changes (a, b, c) */
export const dlOn=()=>dlAreaMode()==='on';
/** the critical gate below is in use */
const gated=()=>dlOn()||packFirst();
/** the ledger lines */
export const dlLog=()=>dlAreaMode()!=='off';
export const DL_PACK_LANES=3;
/** a title build (no Play tap yet) waits this long for its pictures before drawing them (TEX_WAIT_MS after the tap) */
export const DL_TITLE_TEX_MS=12000;
export const DL_WAIT_REPORT_MS=1000;
/** the deferred files start at the latest this long after the first request for one (no phase-1 signal at all) */
export const DL_CRITICAL_CAP_MS=30000;
/** Safari keeps 250 Resource Timing entries by default: a first visit makes ~250 requests before frame 0 */
/* night-fixes (Dec 6): set when the mode is read ON on /play (was: at import, i.e. on the first page). NOTE (XS Dec 6, "+10-14 packs per
   session"): that is THIS buffer, not more downloads: the default arm's Resource Timing stops at Safari's 250 entries (~21 s, 58 packs
   seen); the ON arm records ~310 entries. Counted over the default's window, ON fetched the same 58 packs (b22 dla3 / dlb3 / dla0 JSON). */
let rtSet=false;
function rtBuffer(){if(rtSet)return;rtSet=true;try{if(typeof performance!=='undefined'&&typeof performance.setResourceTimingBufferSize==='function')performance.setResourceTimingBufferSize(2000);}catch{/* none */}}
try{if(dlLog())rtBuffer();}catch{/* none */}

// ---- the critical gate: the spawn packs are in (title prefetch done or phase 1 in) or frame 0 has been drawn ----------------------
let critical=false,waiters:(()=>void)[]=[],capTimer:ReturnType<typeof setTimeout>|null=null;
const marks=new Map<string,number>();
const clock=()=>{try{return performance.now();}catch{return Date.now();}};
function open(why:string){if(critical)return;critical=true;if(capTimer)clearTimeout(capTimer);capTimer=null;const w=waiters;waiters=[];if(dlLog())beacon(('dl:critical '+why).slice(0,72));for(const f of w){try{f();}catch{/* caller's */}}}
/** Resolves when the critical set is in (at once when it is, or with the switch off). */
export function dlAfterCritical():Promise<void>{
 if(critical||!gated())return Promise.resolve();
 return new Promise(r=>{waiters.push(r);if(!capTimer&&typeof setTimeout==='function')capTimer=setTimeout(()=>open('cap'),DL_CRITICAL_CAP_MS);});
}
/** Load milestones: 'prefetch' (title pack prefetch done), 'merge' (the build reached chunk-merge), 'phase1' (spawn packs in), 'f0'. */
export function dlMark(name:'prefetch'|'merge'|'phase1'|'f0'){
 if(packFirst()&&(name==='prefetch'||name==='phase1'||name==='f0'))open(name);
 if(!dlLog())return;const t=clock();if(!marks.has(name))marks.set(name,t);
 if(name==='prefetch'||name==='phase1'||name==='f0')open(name);
 if(name==='phase1'){const m=marks.get('merge');if(m!==undefined&&t-m>DL_WAIT_REPORT_MS)beacon(`dl:wait packs ${Math.round(t-m)}ms`);}
 if(name==='f0'){ledgerLine('f0',0,Infinity);if(typeof setTimeout==='function'){const f0=performance.timeOrigin+t;setTimeout(()=>ledgerLine('60',f0,f0+60000),60500);}}
}
/** The build's picture wait ended after `ms` (world.ts). */
export function dlTexWait(ms:number){if(dlLog()&&ms>DL_WAIT_REPORT_MS)beacon(`dl:wait tex ${Math.round(ms)}ms`);}
let tapSeen=0;
/** How long the build may still wait for its pictures (islandTextures.texWaiting): `base` = TEX_WAIT_MS. With the switch on, a build that
 *  started before the Play tap waits up to DL_TITLE_TEX_MS while nobody waits, then at most `base` from the tap. */
export function dlTexWaitOk(since:number,now:number,base:number):boolean{
 if(!dlOn())return now-since<base;
 let tapped=false;try{tapped=playTapped();}catch{tapped=true;}
 if(!tapped)return now-since<DL_TITLE_TEX_MS;
 if(!tapSeen)tapSeen=now;if(tapSeen<=since)return now-since<base;/* the build started after the tap: the old rule */
 return now-since<DL_TITLE_TEX_MS&&now-tapSeen<base;
}

// ---- the ledger (Resource Timing) -------------------------------------------------------------------------------------------------
export type DlBucket='p'|'t'|'j'|'s'|'a'|'o';
/** The ledger bucket of a URL: p = island packs, t = pictures (KTX2 / raw atlases / the basis transcoder), j = JS, s = other island files
 *  (manifest, side files, snapshot leftovers, shore field), a = audio, o = the rest (HTML, CSS, fonts, images, API). Pure. */
export function dlBucket(url:string):DlBucket{
 const u=String(url).split('?')[0];
 if(/\/island\/p\/[0-9a-f]{16}\.bin$/.test(u))return 'p';
 if(/\.(ktx2|rgbz)$/.test(u)||/\/basis\//.test(u))return 't';
 if(/\/island\//.test(u))return 's';
 if(/\/_next\/static\/.*\.js$/.test(u))return 'j';
 if(/\.(mp3|m4a|aac|ogg|wav|opus)$/.test(u))return 'a';
 return 'o';
}
/** One ledger line from entries {name, transferSize, encodedBodySize, responseEnd (page clock)}: bytes that ended in (from, to] (epoch ms). Pure. */
export function dlLedger(entries:readonly {name:string;transferSize?:number;encodedBodySize?:number;responseEnd:number}[],origin:number,from:number,to:number){
 const b:Record<DlBucket,number>={p:0,t:0,j:0,s:0,a:0,o:0};let n=0,all=0;
 for(const e of entries){const end=origin+e.responseEnd;if(!(end>from&&end<=to))continue;const by=e.transferSize||e.encodedBodySize||0;if(!by)continue;
  b[dlBucket(e.name)]+=by;all+=by;n++;}
 return {all,n,b};
}
const mb=(x:number)=>(x/1048576).toFixed(x>=1048576*10?0:1).replace(/^0\./,'.');
export function dlLedgerText(tag:string,l:ReturnType<typeof dlLedger>):string{
 return `dl:${tag} ${mb(l.all)}MB ${l.n} p${mb(l.b.p)} t${mb(l.b.t)} j${mb(l.b.j)} s${mb(l.b.s)}${tag==='f0'?'':' a'+mb(l.b.a)} o${mb(l.b.o)}`;
}
function ledgerLine(tag:string,from:number,to:number){
 try{const P=performance;const es=P.getEntriesByType('resource') as PerformanceResourceTiming[];
  beacon(dlLedgerText(tag,dlLedger(es,P.timeOrigin,from,to===Infinity?P.timeOrigin+P.now():to)));}catch{/* no Resource Timing */}
}
/** Tests only. */
export function __dlResetForTest(m?:DlMode,pf=false){mode=m;first=pf;critical=false;waiters=[];if(capTimer)clearTimeout(capTimer);capTimer=null;marks.clear();tapSeen=0;}
