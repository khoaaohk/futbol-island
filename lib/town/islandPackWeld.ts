/**
 * WELD-1 (Dec 18 2026, `lag_weld`, DARK; _recovery-nov20/WELD-1.md): keep each stored pack vertex ONCE.
 *
 * A v2 pack stores a chunk's distinct vertices once plus a remap stream (expanded vertex -> stored vertex); the loader used to expand
 * them back into copies (islandPacks.ts expandRemap: 3.65 M vertices from 2.57 M stored). With the switch on, decode leaves such a
 * chunk unexpanded (`w` = the remap) and `chunkToGeometry` hands it here:
 *  - weld: the triangles, their order and every corner's attribute values stay exactly the same (two expanded vertices share one
 *    welded vertex only when the pack itself stored them as ONE vertex = every attribute bit-identical); only the copies go. Vertices
 *    are shared only inside a SEGMENT: the chunk is cut at every piece start (meta.pieces) and at both ends of every prop / gashapon
 *    vertex run of the baked data, so a run's welded vertices are one contiguous range [f(start), f(end)) that no other piece uses
 *    (prop reactions and the gashapon hide write positions by run: a shared vertex would move another piece). Runs of props too big to
 *    animate today (> MAX_PROP_VERTICES, and the stall, which grows at run time) keep their vertices one per corner, so their vertex
 *    count (the animatable test) is unchanged. Index order is unchanged, so draw ranges, groups, the shadow-pass prefix
 *    (shadowCount) and the lamp LOD ranges (index ranges) hold as they are. The index is 16-bit when the welded chunk has <= 65,535
 *    vertices, else 32-bit.
 *  - expand (today's arrays, bit for bit): no meta (the lazy fishing backdrop and any other direct reader: they read piece ranges in
 *    the expanded layout), the arcade neon (its colours are rewritten), the eager backdrop A/B (`&pblazy=0`), and chunks with runs when the switch came on after
 *    the baked data may already have been applied (`late`: their runs were never handed here).
 * The runs (prebuiltData weldRun -> `register`) are re-pointed in place when their chunk is welded (and on every refill: the weld is
 * deterministic, so the numbers are the same each time).
 * Loaded with the pack worker module (islandPackDecode.ts) when `lag_weld` is on: nothing of it is in the first-load code.
 */
import {packWeld,type PackChunk,type ChunkAttribute,type ViewArray} from './islandPacks';
import {prebuiltWorldData,prebuiltChunkMap} from './prebuiltIsland';
import {MAX_PROP_VERTICES} from '../graphics/propReactions';
import type {ChunkMetaV1} from './prebuiltMeta';

type Run={start:number;count:number};
type DataRun={r:unknown;s:number;n:number};
type KeyPlan={bounds:number[];keep:number[]};
/** Diagnostics + tests: chunks welded / expanded, vertices before -> after, bytes of the welded attributes + index, ms spent. */
export const weldStats={welded:0,expanded:0,vertsIn:0,vertsOut:0,bytesIn:0,bytesOut:0,idxIn:0,idxOut:0,ms:0,runsMoved:0,runMiss:0,late:false};

let planData=new WeakSet<object>();
const plans=new Map<string,KeyPlan>();
/** One weld's boundary table: welded position of each cut (fv[i] at cuts[i]), 0 at 0, W at n. */
export type Moved={cuts:Int32Array;fv:Int32Array;n:number;W:number};
/** chunk key -> its last weld's boundary table */
const moved=new Map<string,Moved>();
/** chunk key -> registered runs and their expanded [start, count] */
const runsOf=new Map<string,Map<Run,[number,number]>>();
let eager:boolean|null=null;
const eagerBackdrop=()=>eager??=(()=>{try{return new URLSearchParams(location.search).get('pblazy')==='0';}catch{return false;}})();

const chunkRef=(ref:unknown):string|null=>ref&&typeof ref==='object'&&typeof (ref as {c?:unknown}).c==='string'?(ref as {c:string}).c:null;
/** Per chunk key: the run boundaries and the ranges kept one vertex per corner, from the baked data (kept for the session: the data
 *  object is dropped by prebuiltDone while area-load phase 2 still fills chunks). */
function dataPlans():Map<string,KeyPlan>{
 const d=prebuiltWorldData() as {propSpecs?:{kind?:unknown;parts?:DataRun[]}[];gashapon?:[string,DataRun[]][]}|null;
 if(!d||planData.has(d))return plans;
 // A new bake replaces the whole registration set. A null data pointer after prebuiltDone
 // is different: distant chunks can still be filled. Keep the plans without pinning the bake.
 releaseWeld();planData.add(d);
 const add=(k:string,s:number,n:number,keep:boolean)=>{let p=plans.get(k);if(!p)plans.set(k,p={bounds:[],keep:[]});p.bounds.push(s,s+n);if(keep)p.keep.push(s,s+n);};
 for(const sp of d.propSpecs??[]){const parts=sp.parts;if(!Array.isArray(parts))continue;
  const keep=parts.reduce((a,p)=>a+p.n,0)>MAX_PROP_VERTICES||sp.kind==='stall';
  for(const p of parts){const k=chunkRef(p.r);if(k)add(k,p.s,p.n,keep);}}
 for(const [,runs] of d.gashapon??[])for(const r of runs){const k=chunkRef(r.r);if(k)add(k,r.s,r.n,false);}
 return plans;
}
/** Welded position of expanded boundary x (a cut, 0 or n), else undefined. */
export function posOf(f:Moved,x:number):number|undefined{
 if(x===0)return 0;if(x===f.n)return f.W;let lo=0,hi=f.cuts.length-1;
 while(lo<=hi){const mid=(lo+hi)>>1,v=f.cuts[mid];if(v===x)return f.fv[mid];if(v<x)lo=mid+1;else hi=mid-1;}
 return undefined;}
function releaseWeld(){
 runsOf.clear();moved.clear();plans.clear();planData=new WeakSet();
}
function moveRun(run:Run,s:number,n:number,f:Moved|undefined){
 if(!f){run.start=s;run.count=n;return;}
 const a=posOf(f,s),b=posOf(f,s+n);if(a===undefined||b===undefined){weldStats.runMiss++;return;}
 run.start=a;run.count=b-a;weldStats.runsMoved++;
}
function moveRuns(key:string){
 const list=runsOf.get(key);if(!list)return;const f=moved.get(key);
 for(const [run,[s,n]] of list)moveRun(run,s,n,f);
}
/** A prop reaction and a machine's hide/show swap can own the same expanded range.
 * Keep both objects in sync on every refill. A late registration needs only its own remap. */
export function register(run:Run,ref:unknown){
 const key=chunkRef(ref);if(!key)return;dataPlans();
 let list=runsOf.get(key);if(!list)runsOf.set(key,list=new Map());
 if(list.has(run))return;
 list.set(run,[run.start,run.count]);
 const f=moved.get(key);if(f)moveRun(run,run.start,run.count,f);
}

/** Today's expansion (islandPacks.ts expandRemap), the index untouched. Touches no run (a reader's own copy, e.g. the lazy backdrop). */
export function expandChunk(c:PackChunk):PackChunk{
 const map=c.w as Int32Array,attributes:Record<string,ChunkAttribute>={};
 for(const name in c.attributes){const a=c.attributes[name],src=a.array,s=a.step??a.itemSize,n=map.length,out=new (src.constructor as {new(n:number):ViewArray})(n*s);
  if(s===3){for(let i=0;i<n;i++){const f=map[i]*3,o=i*3;out[o]=src[f];out[o+1]=src[f+1];out[o+2]=src[f+2];}}
  else for(let i=0;i<n;i++){const f=map[i]*s;for(let j=0;j<s;j++)out[i*s+j]=src[f+j];}
  attributes[name]={...a,array:out};}
 weldStats.expanded++;
 return {...c,attributes,w:null};
}

/** Pure weld of one unexpanded chunk: `cuts` = sorted expanded vertex positions where a new segment starts, `keep` = sorted [a, b)
 *  pairs kept one vertex per corner. Returns the welded chunk, f (the boundary table) and nw (expanded vertex -> welded vertex). */
export function weldWith(c:PackChunk,cuts:Int32Array,keep:Int32Array):{chunk:PackChunk;f:Moved;nw:Int32Array}{
 const map=c.w as Int32Array,n=map.length,names=Object.keys(c.attributes),a0=c.attributes[names[0]],u=a0.array.length/(a0.step??a0.itemSize);
 const segOf=new Int32Array(u),idOf=new Int32Array(u),src=new Int32Array(n),nw=new Int32Array(n),fv=new Int32Array(cuts.length);
 let W=0,seg=1,ci=0,ki=0;// segments count from 1: segOf 0 = not seen yet
 for(let i=0;i<n;i++){
  if(ci<cuts.length&&cuts[ci]===i){fv[ci]=W;seg++;ci++;}
  while(ki<keep.length&&keep[ki+1]<=i)ki+=2;
  const s=map[i];
  if(ki<keep.length&&i>=keep[ki]){src[W]=s;nw[i]=W++;continue;}
  if(segOf[s]!==seg){segOf[s]=seg;idOf[s]=W;src[W]=s;nw[i]=W++;}else nw[i]=idOf[s];}
 const f:Moved={cuts,fv,n,W};
 const attributes:Record<string,ChunkAttribute>={};
 for(const name of names){const a=c.attributes[name],from=a.array,s=a.step??a.itemSize,out=new (from.constructor as {new(n:number):ViewArray})(W*s);
  if(s===3){for(let k=0;k<W;k++){const q=src[k]*3,o=k*3;out[o]=from[q];out[o+1]=from[q+1];out[o+2]=from[q+2];}}
  else for(let k=0;k<W;k++){const q=src[k]*s,o=k*s;for(let j=0;j<s;j++)out[o+j]=from[q+j];}
  attributes[name]={...a,array:out};}
 const old=c.index?.array,len=old?old.length:n,ix=W>65535?new Uint32Array(len):new Uint16Array(len);
 if(old)for(let k=0;k<len;k++)ix[k]=nw[old[k]];else for(let k=0;k<len;k++)ix[k]=nw[k];
 return {chunk:{...c,attributes,index:{array:ix,type:W>65535?'u32':'u16'},w:null},f,nw};
}
/** The cut list of one chunk: its piece starts + the run boundaries (data and registered runs), inside (0, count). */
export function cutsFor(count:number,starts:readonly number[],plan:KeyPlan|undefined,extra?:Iterable<[number,number]>):{cuts:Int32Array;keep:Int32Array}{
 let cuts:Int32Array;const ex=extra?[...extra]:[];
 if(!plan&&!ex.length){// the common case: the piece starts alone (ascending; empty pieces repeat a start)
  const out=new Int32Array(starts.length);let k=0;for(const x of starts)if(x>0&&x<count&&(k===0||out[k-1]!==x))out[k++]=x;cuts=out.slice(0,k);}
 else{const set=new Set<number>(starts);if(plan)for(const b of plan.bounds)set.add(b);for(const [s,n] of ex){set.add(s);set.add(s+n);}
  cuts=Int32Array.from([...set].filter(x=>x>0&&x<count)).sort();}
 const kp=plan?plan.keep.slice():[],pairs:[number,number][]=[];for(let i=0;i<kp.length;i+=2)pairs.push([kp[i],kp[i+1]]);pairs.sort((x,y)=>x[0]-y[0]);
 const keep:number[]=[];for(const [a,b] of pairs){if(keep.length&&a<=keep[keep.length-1])keep[keep.length-1]=Math.max(keep[keep.length-1],b);else keep.push(a,b);}
 return {cuts,keep:Int32Array.from(keep)};
}
const bytesOf=(c:PackChunk)=>{let b=0;for(const k in c.attributes)b+=c.attributes[k].array.byteLength;return b;};
let late=false;
/** chunkToGeometry's hook: finish an unexpanded chunk (weld, or expand where a reader needs the expanded layout). */
export function finishChunk(c:PackChunk,m?:unknown):PackChunk{
 const t0=performance.now();
 try{
  const meta=m as ChunkMetaV1|undefined,plan=dataPlans().get(c.key);
  if(!meta||!meta.pieces)return expandChunk(c);
  // a slot filled expanded: its runs point at the expanded layout again (a chunk welded earlier and refilled expanded: not expected)
  if(meta.neon||eagerBackdrop()||(late&&plan)){if(moved.delete(c.key))moveRuns(c.key);return expandChunk(c);}
  const {cuts,keep}=cutsFor(c.count,meta.pieces.starts,plan,runsOf.get(c.key)?.values());
  const {chunk,f}=weldWith(c,cuts,keep);
  weldStats.welded++;weldStats.vertsIn+=c.count;weldStats.vertsOut+=f.W;for(const k in c.attributes){const x=c.attributes[k];weldStats.bytesIn+=x.array.BYTES_PER_ELEMENT*(x.step??x.itemSize)*c.count;}
  weldStats.bytesOut+=bytesOf(chunk);weldStats.idxIn+=c.index?.array.byteLength??0;weldStats.idxOut+=chunk.index!.array.byteLength;
  moved.set(c.key,f);moveRuns(c.key);
  return chunk;}
 finally{weldStats.ms+=performance.now()-t0;}
}
/** Turn the weld on in this thread (islandPackDecode.ts at load, when lag_weld is on). `late`: the baked data may already have been
 *  applied (the slots exist), so runs were never registered: chunks with runs are expanded for this session. */
export function installPackWeld(){
 if(packWeld.on)return;
 try{late=prebuiltChunkMap().size>0;}catch{late=true;}weldStats.late=late;
 packWeld.f=finishChunk;packWeld.r=register;packWeld.release=releaseWeld;packWeld.on=true;
}
