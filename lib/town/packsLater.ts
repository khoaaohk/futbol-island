/**
 * Android, slow line (Dec 23 2026, PERF-DEC23.md): the early speed rule (lib/prebuiltPath.ts, 'slow') has the phone build the island itself, and a phone
 * never builds the new stadium: it got the OLD one, on every visit, because that path never fetched the packs. Now: once the island has stood for a
 * minute (markStable) what a pre-built arrival needs is fetched quietly for the NEXT visit: the arrival packs, their data files and pictures, one at a
 * time, low priority, bytes only (nothing is unpacked). Never with Save-Data; it stops while the tab is hidden and goes on when it is back (what is in
 * the cache is not asked for again). Only when all of it is there is this browser marked, for this build: after a new release the rule asks again, so
 * a phone never starts a pre-built load it would have to give up (it would then build the new stadium itself).
 */
import {prefetchIsland,loadManifest,islandSideFile,fetchIslandFile} from './islandPacks';import {notePacksWarm} from '../prebuiltPath';import {bootMark} from '../boot/perfMarks';
export type LaterPorts={phone:()=>boolean;saveData:()=>boolean;hidden:()=>boolean;/** resolves when the tab is seen again */seen:()=>Promise<void>;/** an aborter that fires when the tab hides or the page goes */watch:()=>{signal:AbortSignal;off:()=>void};/** fetches one group; false or a throw = not all of it */steps:readonly ((s:AbortSignal)=>Promise<boolean>)[];mark:()=>void;note:(s:string)=>void;pause:(ms:number)=>Promise<void>};
const TRIES=3;
/** True when everything is in the cache and the browser is marked. */
export async function fetchLater(p:LaterPorts):Promise<boolean>{
 if(!p.phone())return false;if(p.saveData()){p.note('pb:later savedata');return false;}
 let bad=0;for(let i=0;i<p.steps.length;){
  if(p.hidden())await p.seen();if(p.saveData()){p.note('pb:later savedata');return false;}
  const w=p.watch();let ok=false;try{ok=await p.steps[i](w.signal);}catch{ok=false;}const cut=w.signal.aborted;w.off();
  if(ok&&!cut){i++;continue;}if(cut)continue;/* hidden: this group again when the tab is back */
  if(++bad>=TRIES){p.note('pb:later fail '+i);return false;}await p.pause(15000*bad);}
 p.mark();p.note('pb:later done');return true;}
let on=false;
export function packsLater():void{
 if(on||typeof caches==='undefined'||/[?&]pf=0(&|$)/.test(location.search))return;on=true;
 let base='';const q=(s:AbortSignal)=>({signal:s}),get=async(f:string,s:AbortSignal)=>{await fetchIslandFile(f.startsWith('/')?f:base+f,q(s));};
 void fetchLater({phone:()=>matchMedia('(pointer:coarse)').matches,saveData:()=>!!(navigator as {connection?:{saveData?:boolean}}).connection?.saveData,hidden:()=>document.hidden,
  seen:()=>new Promise(r=>{const f=()=>{if(document.hidden)return;document.removeEventListener('visibilitychange',f);r();};document.addEventListener('visibilitychange',f);}),
  watch(){const a=new AbortController(),f=()=>{if(document.hidden)a.abort();},g=()=>a.abort();document.addEventListener('visibilitychange',f);window.addEventListener('pagehide',g);return {signal:a.signal,off(){document.removeEventListener('visibilitychange',f);window.removeEventListener('pagehide',g);}};},
  steps:[async s=>{/* the new island's own bake: this page runs on the old one (resolveIslandBase would name that) */const r=await fetch('/island/current-s2.json',{cache:'no-cache',signal:s});if(!r.ok)return false;const c=((await r.json()) as {comic?:string}).comic;if(!c)return false;base='/island/'+c+'/packs/';await import('./areaResidency');/* the arrival set, not the whole island */return true;},
   async s=>(await prefetchIsland(base,q(s))).ok,
   async s=>{const w=JSON.parse(new TextDecoder().decode(await fetchIslandFile(base+'world-index.json',q(s)))) as {files:Record<string,{file:string}>};for(const k in w.files)if(k!=='leftovers')await get(w.files[k].file,s);return true;},
   async s=>{const t=(await loadManifest(base,q(s))).textures as {file:string;bytes:number;fnv?:string}|undefined;if(!t)return true;const m=JSON.parse(new TextDecoder().decode(await islandSideFile(t.file,t.bytes,t.fnv??'',q(s)))) as {atlases:{file:string;bytes:number;fnv:string}[]};for(const a of m.atlases)await islandSideFile(a.file,a.bytes,a.fnv,q(s));return true;}],
  mark:()=>notePacksWarm(true),note:s=>bootMark(s),pause:ms=>new Promise(r=>setTimeout(r,ms))});}
