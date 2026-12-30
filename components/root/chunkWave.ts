'use client';
/**
 * chunkwave (Dec 4 2026, _recovery-nov20/CHUNK-WAVE-DEC4.md; ON by default since Dec 5 2026 (push 16), `&lag_chunkwave=0` = off).
 *
 * The real iPhone XS loaded the game's code (`game-chunk:start` -> done) as 10 SERIAL network waves: gameStages.ts imports its stages
 * one after another and './Game' last, so each stage's files were requested only after the previous stage arrived (9 extra round trips,
 * ~0.9 s of idle gaps on good Wi-Fi, 5-6 s in all on poor Wi-Fi). The build writes the list of every chunk of those waves into this file
 * (scripts/chunk-wave-plugin.mjs replaces the literal below), and at the title's prefetch (P, islandPreload.ts prefetchIslandNow) every
 * file is requested AT ONCE with `<link rel="preload" as="script">`: the same URL webpack's own script tag uses (public path +
 * __webpack_require__.u, which carries Vercel's `?dpl=`), no `crossorigin` (as webpack's tags), so the later import() takes the
 * preloaded response instead of fetching again. Wave 0-1 files get fetchpriority=high. Nothing is evaluated here.
 *
 * default / `&lag_chunkwave=1` = preload + log; `&lag_chunkwave=0` = today's prefetch path (no preloads, no cw: lines); `&lag_chunkwave=log` = only log the waves (`cw:` beacons at game-chunk:done); `&lag=0` = off.
 * Safe failure: no list (placeholder left), no webpack runtime, no rel=preload support = nothing happens (today's behaviour).
 */
import {bootMark} from '@/lib/boot/perfMarks';

declare const __webpack_require__:{p:string;u:(id:string|number)=>string}|undefined;
/** Replaced at build by the chunk list (a JSON string: [[wave 0 chunk ids], [wave 1 ...], ...]). */
const LIST:string='__FI_CHUNKWAVE_LIST__';
export type ChunkWaveMode='off'|'on'|'log';
/** How many preloads are in flight at once. HTTP/2 multiplexes them on one connection, and the game needs every file before it can
 *  start (G), so all of them go at once (a lower cap only adds round trips on a slow first byte); wave 0-1 carry fetchpriority=high.
 *  `&cw_conc=<n>` overrides it (phone experiments). */
export const CW_CONCURRENCY=96;
function concurrency():number{try{const v=Number(new URLSearchParams(location.search).get('cw_conc'));return v>0?v:CW_CONCURRENCY;}catch{return CW_CONCURRENCY;}}
/** The waves whose files are asked for with fetchpriority=high (the first stages: the ones an early Play needs first). */
export const CW_HIGH_WAVES=2;

let modeCache:ChunkWaveMode|null=null;
/** lag_chunkwave from the query (`q` to test one); the tab's sessionStorage keeps it for a /play reached from another page. */
export function chunkWaveMode(q?:string):ChunkWaveMode{
 if(q===undefined&&modeCache)return modeCache;
 let v:string|null=null;
 try{const p=new URLSearchParams(q??(typeof location!=='undefined'?location.search:''));if(p.get('lag')==='0')v='0';else v=p.get('lag_chunkwave');}catch{v=null;}
 if(q===undefined){try{if(v!==null)sessionStorage.setItem('fi_lag_chunkwave',v);else v=sessionStorage.getItem('fi_lag_chunkwave');}catch{/* private mode */}}
 const m:ChunkWaveMode=v==='0'?'off':v==='log'?'log':'on';/* Dec 5 2026: ON by default (lib/lagSwitches.ts comment); &lag_chunkwave=0 (or &lag=0) = the old prefetch path */
 if(q===undefined)modeCache=m;
 return m;
}
/** The build's list, or null (placeholder not replaced / malformed). `raw` to test a given string. */
export function chunkWaveList(raw:string=LIST):(string|number)[][]|null{
 if(raw.startsWith('__FI_'))return null;
 try{const a=JSON.parse(raw) as unknown;if(!Array.isArray(a)||!a.length)return null;
  for(const w of a)if(!Array.isArray(w)||!w.every(x=>typeof x==='number'||typeof x==='string'))return null;
  return a as (string|number)[][];}catch{return null;}
}
function chunkUrl(id:string|number):string|null{
 try{if(typeof __webpack_require__==='undefined'||typeof __webpack_require__.u!=='function')return null;
  return new URL(__webpack_require__.p+__webpack_require__.u(id),location.href).href;}catch{return null;}
}
let started=false,allIn:Promise<void>|null=null;
/** SPEED-1: resolves when every file of the game's code has arrived (or failed); null while nobody asked for them this way. */
export const chunksIn=()=>allIn;
/** P: request every game chunk now (lag_chunkwave on, the default since Dec 5 2026). Returns how many preloads were started. */
export function preloadGameChunks():number{
 if(started)return 0;
 const mode=chunkWaveMode();if(mode!=='on')return 0;
 started=true;
 const waves=chunkWaveList();if(!waves){bootMark('cw:nolist');return 0;}
 let ok=false;try{ok=document.createElement('link').relList.supports('preload');}catch{ok=false;}
 if(!ok){bootMark('cw:nopreload');return 0;}
 const have=new Set<string>();
 try{for(const e of performance.getEntriesByType('resource'))have.add(e.name);for(const s of document.querySelectorAll<HTMLScriptElement>('script[src]'))have.add(s.src);for(const l of document.querySelectorAll<HTMLLinkElement>('link[rel="preload"][as="script"]'))have.add(l.href);}catch{/* best effort */}
 const queue:{url:string;high:boolean;id:string|number}[]=[];
 waves.forEach((w,i)=>{for(const id of w){const url=chunkUrl(id);if(url&&!have.has(url)){have.add(url);queue.push({url,high:i<CW_HIGH_WAVES,id});}}});
 if(!queue.length){bootMark('cw:none');allIn=Promise.resolve();return 0;}
 let fin=()=>{};allIn=new Promise(r=>{fin=r;});
 let inFlight=0,next=0;const t0=performance.now(),cap=concurrency();
 const pump=()=>{
  while(inFlight<cap&&next<queue.length){
   const {url,high,id}=queue[next++];inFlight++;
   const l=document.createElement('link') as HTMLLinkElement&{fetchPriority?:string};
   l.rel='preload';l.as='script';if(high)l.fetchPriority='high';l.href=url;l.dataset.cw=String(id);/* tests/chunk-wave.cjs: preloaded vs loaded chunk ids */
   const done=()=>{inFlight--;if(next>=queue.length&&inFlight===0){bootMark(`cw:preloaded ${queue.length} ${Math.round(performance.now()-t0)}ms`);fin();}pump();};
   l.onload=done;l.onerror=done;document.head.appendChild(l);
  }
 };
 bootMark(`cw:preload ${queue.length}`);pump();
 return queue.length;
}
/** game-chunk:done: the JS requests between `fi:game-chunk:start` and now, grouped in waves the way the phone analyser does (a request
 *  that starts within 60 ms of a wave's first one joins it). One beacon per wave + a summary (any lag_chunkwave value). */
export function logChunkWaves():void{
 if(chunkWaveMode()==='off')return;
 try{
  const g=performance.getEntriesByName('fi:game-chunk:start')[0]?.startTime;if(g===undefined)return;
  const pre=performance.getEntriesByName('fi:prefetch:start')[0];
  const st=started&&pre?Math.min(g,pre.startTime):g;/* on: the window opens at the preloads (P) */
  const now=performance.now();
  const js=(performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter(e=>/\/_next\/static\/chunks\/.*\.js/.test(e.name)&&e.responseEnd>=st&&e.startTime<=now).sort((a,b)=>a.startTime-b.startTime);
  const waves:PerformanceResourceTiming[][]=[];
  for(const e of js){const w=waves[waves.length-1];if(w&&e.startTime-w[0].startTime<=60)w.push(e);else waves.push([e]);}
  let prevEnd=st,idle=0;
  waves.forEach((w,i)=>{const s=w[0].startTime,e=Math.max(...w.map(x=>x.responseEnd)),kb=Math.round(w.reduce((a,x)=>a+(x.transferSize||x.encodedBodySize||0),0)/1024);
   const gap=Math.max(0,s-prevEnd);idle+=gap;prevEnd=Math.max(prevEnd,e);
   bootMark(`cw:w${i+1} +${Math.round(s-st)}..${Math.round(e-st)} ${w.length}f ${kb}KB i${w.filter(x=>x.initiatorType==='link').length}`);});
  bootMark(`cw:waves ${waves.length} files ${js.length} idle ${Math.round(idle)}ms span ${Math.round(now-st)}ms`);
 }catch{/* log only */}
}
