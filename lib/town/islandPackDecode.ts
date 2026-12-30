/**
 * pack-place (Dec 3 2026, lag_packfast; _recovery-nov20/PACK-PLACE-DEC3.md): the worker pool that gunzips + decodes packs off the main
 * thread (islandPackWorker.ts). Loaded with a dynamic import only when the switch is on (the tests' CommonJS loaders never see the
 * `import.meta` below). `decodeOffThread` resolves the chunks, rejects with PrebuiltUnavailable for a bad pack (the stream's integrity
 * handling as before), or resolves null when no worker can run here (the caller decodes on the main thread).
 */
import {PrebuiltUnavailable,packWeld,type PackChunk,type UnavailableReason} from './islandPacks';import {decodeSmall,plainChunk} from './islandPackSmall';import {decodeV4} from './islandPackV4';
import {lagOn} from '../lagSwitches';import {installPackWeld} from './islandPackWeld';
/** WELD-1 (lag_weld, DARK; _recovery-nov20/WELD-1.md): with the switch on the weld comes on here, before this module's first decode
 *  (the main stream's first pack), on this thread and in the workers (`w` in each job: a remapped chunk comes back unexpanded). */
const WELD=lagOn('weld');if(WELD)installPackWeld();
/** lag_vfmt (islandPackSmall.ts): on from this module's first decode too, here (a page without the worker) and in the worker. */
packWeld.d4=decodeV4;/* pack v4: here (the packs of a flight) and in the worker */
const SMALL=lagOn('vfmt');if(SMALL){packWeld.v=decodeSmall;packWeld.u=plainChunk;}

type Job={res:(c:PackChunk[]|null)=>void;rej:(e:unknown)=>void;w:Worker};
let pool:Worker[]|null=null,dead=false,next=0,seq=0;const jobs=new Map<number,Job>();const busy=new Map<Worker,number>();
function size():number{try{const v=Number(new URLSearchParams(location.search).get('pp_workers'));if(v>=1&&v<=4)return Math.round(v);}catch{/* default */}return 1;}/* load2 (Dec 4 2026): LEAN default = 1 worker (real XS q15-pf-lean: safe, same load time as 2); `&pp_workers=2` = the old full setting */
function start():Worker[]|null{
 if(pool||dead)return pool;
 try{if(typeof Worker!=='function')throw new Error('no Worker');const n=size(),ws:Worker[]=[];
  for(let i=0;i<n;i++){const w=new Worker(new URL('./islandPackWorker.ts',import.meta.url));
   w.onmessage=(e:MessageEvent<{id:number;chunks?:PackChunk[];err?:{reason:UnavailableReason;msg:string}}>)=>{const j=jobs.get(e.data.id);if(!j)return;jobs.delete(e.data.id);busy.set(w,(busy.get(w)??1)-1);
    if(e.data.err)j.rej(new PrebuiltUnavailable(e.data.err.reason,e.data.err.msg));else j.res(e.data.chunks!);};
   w.onerror=(ev)=>{ev.preventDefault?.();kill();};// a worker that cannot load / crashes: every open job decodes on the main thread
   busy.set(w,0);ws.push(w);}
  pool=ws;}
 catch{dead=true;pool=null;}
 return pool;
}
function kill(){dead=true;const open=[...jobs.values()];jobs.clear();for(const w of pool??[])try{w.terminate();}catch{/* gone */}pool=null;for(const j of open)j.res(null);}
/** Drop the workers (the stream is over; area phase 2 decodes on the main thread as before). */
export function stopPackWorkers(){if(!pool)return;const p=pool;pool=null;for(const j of jobs.values())j.res(null);jobs.clear();for(const w of p)try{w.terminate();}catch{/* gone */}}
export function decodeOffThread(gz:Uint8Array,raw:number,pack:string):Promise<PackChunk[]|null>{
 const ws=start();if(!ws||!ws.length)return Promise.resolve(null);
 let w=ws[next++%ws.length];for(const x of ws)if((busy.get(x)??0)<(busy.get(w)??0))w=x;// the least busy worker
 const id=++seq,copy=gz.slice();// a copy: the caller's bytes may be shared (prefetch / Cache Storage readers)
 return new Promise<PackChunk[]|null>((res,rej)=>{jobs.set(id,{res,rej,w});busy.set(w,(busy.get(w)??0)+1);
  try{w.postMessage({id,gz:copy.buffer,raw,pack,w:WELD,v:SMALL},[copy.buffer]);}catch{jobs.delete(id);res(null);}});
}
