/**
 * Streaming loader for the pre-built island (Nov 30 2026, lane "loader"; format written by scripts/bake-island-packs.cjs).
 * Framework-free and three.js-free: manifest -> packs (pre-gzipped bytes, `DecompressionStream('gzip')`) -> one ArrayBuffer per pack
 * -> typed-array VIEWS per chunk attribute (no copies). The three adapter is lib/town/islandPacksThree.ts.
 *
 * Memory discipline: at most `maxAlive` packs are held at once (being fetched / decoded / handed out and not yet released); the
 * consumer calls `release(packId)` once all of a pack's chunks are uploaded and their arrays freed, and only then is the next pack
 * fetched (back-pressure). A pack costs its compressed bytes (~1 MB, dropped after decode) + its raw buffer (~3 MB).
 *
 * Every failure the game should fall back on (build on the device) is ONE error type: `PrebuiltUnavailable` with a `reason`.
 */

export const ISLAND_FORMAT='fi-island-packs',ISLAND_VERSION=2;
/** Pack versions this loader decodes: 1 = plain attributes, 2 = filter 'q1' quantised attributes (pb-size, Nov 30 2026). Any other
 *  version is 'version-mismatch' -> the device builds the island as before. */
export const ISLAND_VERSIONS:readonly number[]=[1,2];
const MAGIC=0x31504946;// 'FIP1'

export type UnavailableReason='no-manifest'|'version-mismatch'|'fetch-failed'|'decode-unsupported'|'integrity'|'aborted';
export class PrebuiltUnavailable extends Error{
 readonly reason:UnavailableReason;readonly detail:string;
 constructor(reason:UnavailableReason,detail=''){super(`prebuilt island unavailable: ${reason}${detail?' ('+detail+')':''}`);this.name='PrebuiltUnavailable';this.reason=reason;this.detail=detail;}
}

export type PackEntry={id:string;file:string;bytes:number;raw:number;hash:string;chunks:string[];bounds:[number,number,number,number];dist:number};
export type IslandManifest={format:string;v:number;bakeId:string;look:string;spawn:{x:number;z:number};filter:string;encoding:'gzip';raw:number;bytes:number;packs:PackEntry[];
 /** set by loadManifest: the folder the manifest came from (ends with '/'). */ base:string};
export type ElemType='f32'|'f16'|'u16'|'u32'|'i16'|'u8'|'i8'|'i32';
export type ViewArray=Float32Array|Uint16Array|Uint32Array|Int16Array|Uint8Array|Int8Array|Int32Array;
export type ChunkAttribute={array:ViewArray;type:ElemType;itemSize:number;normalized:boolean};
export type PackChunk={key:string;packId:string;count:number;attributes:Record<string,ChunkAttribute>;index:{array:Uint16Array|Uint32Array;type:'u16'|'u32'}|null;
 drawRange:{start:number;count:number}|null;groups:{start:number;count:number;materialIndex?:number}[]|null;
 /** [cx,cy,cz,r] and [minX,minY,minZ,maxX,maxY,maxZ] from the bake: no bounds compute on the device. */ sphere:[number,number,number,number];box:[number,number,number,number,number,number];
 /** bake metadata passed through (today {i: merge index, tag, mat, cast}). */ meta:Record<string,unknown>|null};
export type Pack={id:string;bytes:number;raw:number;chunks:PackChunk[]};
export type FetchLike=(url:string,init?:RequestInit)=>Promise<Response>;
type CacheLike={match(url:string):Promise<Response|undefined>;put(url:string,r:Response):Promise<void>;delete(url:string):Promise<boolean>};
export type CachesLike={open(name:string):Promise<CacheLike>;keys():Promise<string[]>;delete(name:string):Promise<boolean>};

/** What the device can do. Without `DecompressionStream` (Safari < 16.4) the answer is decode-unsupported: build on the device. */
export function islandSupport():{ok:true}|{ok:false;reason:UnavailableReason}{
 if(typeof fetch!=='function')return {ok:false,reason:'fetch-failed'};
 if(typeof DecompressionStream!=='function'||typeof Blob!=='function')return {ok:false,reason:'decode-unsupported'};
 return {ok:true};
}

/** FNV-1a 32 of the bytes, 8 hex chars (the manifest's per-pack `hash`). */
export function fnv1a(u8:Uint8Array):string{let h=0x811c9dc5;for(let i=0;i<u8.length;i++){h^=u8[i];h=Math.imul(h,0x01000193);}return (h>>>0).toString(16).padStart(8,'0');}

const ELEM:Record<ElemType,number>={f32:4,u32:4,i32:4,f16:2,u16:2,i16:2,u8:1,i8:1};
function view(buf:ArrayBuffer,t:ElemType,off:number,n:number):ViewArray{
 switch(t){case 'f32':return new Float32Array(buf,off,n);case 'u32':return new Uint32Array(buf,off,n);case 'i32':return new Int32Array(buf,off,n);
  case 'f16':case 'u16':return new Uint16Array(buf,off,n);case 'i16':return new Int16Array(buf,off,n);case 'u8':return new Uint8Array(buf,off,n);case 'i8':return new Int8Array(buf,off,n);}
 throw new PrebuiltUnavailable('integrity','type '+t);
}
/** Undoes the bake's index filter in place: byte-planar -> interleaved, then a running sum (mod 2^bits). One section-sized temp. */
function unfilterIndex(u8:Uint8Array,off:number,n:number,k:number,out:Uint16Array|Uint32Array){
 const tmp=u8.slice(off,off+n*k);let p=0;
 if(k===2){for(let i=0;i<n;i++){p=(p+(tmp[i]|(tmp[n+i]<<8)))&0xffff;out[i]=p;}}
 else{for(let i=0;i<n;i++){p=(p+((tmp[i]|(tmp[n+i]<<8)|(tmp[2*n+i]<<16))+tmp[3*n+i]*16777216))>>>0;out[i]=p;}}
}
// ---- v2 'q1' codec (pb-size, Nov 30 2026): mirror of scripts/island-pack-codec.cjs decodeAttr / expand (tests/pack-codec.cjs checks
// both, bit for bit). A section holds `ncomp` streams of u16 codes, byte-planar, 0xFFFF = escape to the next u32 of the exception
// list after the streams; signed streams are zig-zag deltas. Decodes to the same Float32 attributes as v1 (see the codec file).
type AttrCodec={k:'g';e:number;b:number[];x:number}|{k:'o';bits:number;x:number}|{k:'p';x:number;pl:{o:number;l:number}};
type Streams={u8:Uint8Array;o:number;e:number;end:number;n:number};
const streams=(u8:Uint8Array,off:number,ncomp:number,n:number,x:number,id:string):Streams=>{
 const end=off+ncomp*n*2+x*4;if(!Number.isInteger(n)||n<0||off<0||end>u8.length)throw new PrebuiltUnavailable('integrity',id+' q1 section');
 return {u8,o:off,e:off+ncomp*n*2,end,n};};
/** Next component stream -> out (n values). */
function readStream(st:Streams,signed:boolean,out:Float64Array|Int32Array,id:string){
 const {u8,o,n}=st;let e=st.e,p=0;
 for(let i=0;i<n;i++){let z=u8[o+i]|(u8[o+n+i]<<8);
  if(z===0xffff){if(e+4>st.end)throw new PrebuiltUnavailable('integrity',id+' q1 escapes');z=(u8[e]|(u8[e+1]<<8)|(u8[e+2]<<16))+u8[e+3]*16777216;e+=4;
   if(signed){p+=(z%2)?-(z+1)/2:z/2;out[i]=p;}else out[i]=z;continue;}
  if(signed){p+=(z>>>1)^-(z&1);out[i]=p;}else out[i]=z;}
 st.e=e;st.o=o+2*n;
}
/** Pure: one 'q1' attribute section -> a new Float32Array (`l` floats). Throws PrebuiltUnavailable('integrity') on bad sections. */
export function decodeQ1Attr(u8:Uint8Array,start:number,a:{s:number;o:number;l:number;q:AttrCodec},id='?'):Float32Array{
 const q=a.q,s=a.s,n=a.l/s,out=new Float32Array(a.l),tmp=new Float64Array(n);
 if(q.k==='g'){const st=streams(u8,start+a.o,s,n,q.x,id),sc=2**-q.e;
  for(let c=0;c<s;c++){readStream(st,true,tmp,id);const b=q.b[c];for(let i=0;i<n;i++)out[i*s+c]=(b+tmp[i])*sc;}}
 else if(q.k==='o'){if(s!==3)throw new PrebuiltUnavailable('integrity',id+' oct');const st=streams(u8,start+a.o,2,n,q.x,id),t2=new Float64Array(n);readStream(st,true,tmp,id);readStream(st,true,t2,id);
  const m=(1<<(q.bits-1))-1;
  for(let i=0;i<n;i++){let x=tmp[i]/m,y=t2[i]/m;const z=1-Math.abs(x)-Math.abs(y);
   if(z<0){const tx=(1-Math.abs(y))*(x>=0?1:-1),ty=(1-Math.abs(x))*(y>=0?1:-1);x=tx;y=ty;}
   const l=Math.sqrt(x*x+y*y+z*z)||1;out[i*3]=x/l;out[i*3+1]=y/l;out[i*3+2]=z/l;}}
 else if(q.k==='p'){const st=streams(u8,start+a.o,1,n,q.x,id);if(q.pl.o%4||q.pl.o<0||start+q.pl.o+q.pl.l*4>u8.length)throw new PrebuiltUnavailable('integrity',id+' palette');
  const pal=new Float32Array(u8.buffer,u8.byteOffset+start+q.pl.o,q.pl.l),np=q.pl.l/s;readStream(st,true,tmp,id);
  for(let i=0;i<n;i++){const v=tmp[i];if(!(v>=0&&v<np))throw new PrebuiltUnavailable('integrity',id+' palette index');for(let k=0;k<s;k++)out[i*s+k]=pal[v*s+k];}}
 else throw new PrebuiltUnavailable('version-mismatch',id+' codec '+(q as {k:string}).k);
 return out;
}
/** Vertex dedupe (chunk `r`): rebuilds `count` vertices of itemSize s from `u` stored ones, in the original order. */
function expandRemap(src:ViewArray,s:number,map:Int32Array,u:number,id:string):ViewArray{
 const n=map.length,out=new (src.constructor as {new(n:number):ViewArray})(n*s);if(src.length!==u*s)throw new PrebuiltUnavailable('integrity',id+' remap size');
 if(s===3){for(let i=0;i<n;i++){const f=map[i]*3,o=i*3;out[o]=src[f];out[o+1]=src[f+1];out[o+2]=src[f+2];}}
 else for(let i=0;i<n;i++){const f=map[i]*s;for(let j=0;j<s;j++)out[i*s+j]=src[f+j];}
 return out;
}
function readRemap(u8:Uint8Array,start:number,r:{o:number;x:number;u:number},n:number,id:string):Int32Array{
 const st=streams(u8,start+r.o,1,n,r.x,id),code=new Int32Array(n);readStream(st,false,code,id);let next=0;
 for(let i=0;i<n;i++){const k=code[i],f=k===0?next++:next-k;if(f<0||f>=r.u)throw new PrebuiltUnavailable('integrity',id+' remap');code[i]=f;}
 if(next!==r.u)throw new PrebuiltUnavailable('integrity',id+' remap count');
 return code;
}
type HeadChunk={key:string;count:number;a:Record<string,{t:ElemType;s:number;n?:number;o:number;l:number;q?:AttrCodec}>;r?:{o:number;x:number;u:number};x:{t:'u16'|'u32';o:number;l:number;f?:'d'}|null;
 draw?:[number,number];groups?:PackChunk['groups'];sphere:PackChunk['sphere'];box:PackChunk['box'];m?:Record<string,unknown>};
/** Pure: a decoded (gunzipped) pack -> chunks whose arrays are views on `buffer` (v1) or new Float32Arrays decoded from it (v2 'q1'
 *  attributes, and every attribute of a deduped chunk; the index stays a view). Throws PrebuiltUnavailable('integrity' /
 *  'version-mismatch'). */
export function decodePack(buffer:ArrayBuffer,id='?'):PackChunk[]{
 const out:PackChunk[]=[];for(const step of decodePackSteps(buffer,id))out.push(step);return out;
}
/** decodePack, yielding to the event loop every ~6 ms of decode work (pb-size: v2 decode runs on the main thread inside the stream). */
export async function decodePackSliced(buffer:ArrayBuffer,id='?',budgetMs=6):Promise<PackChunk[]>{
 const out:PackChunk[]=[],now=()=>(typeof performance!=='undefined'?performance.now():Date.now());let t=now();
 for(const step of decodePackSteps(buffer,id)){out.push(step);if(now()-t>budgetMs){await new Promise<void>(r=>setTimeout(r,0));t=now();}}
 return out;
}
function* decodePackSteps(buffer:ArrayBuffer,id:string):Generator<PackChunk>{
 if(buffer.byteLength<8)throw new PrebuiltUnavailable('integrity',id+' short');
 const dv=new DataView(buffer);if(dv.getUint32(0,true)!==MAGIC)throw new PrebuiltUnavailable('integrity',id+' magic');
 const hl=dv.getUint32(4,true),start=8+hl;if(start>buffer.byteLength||start%4)throw new PrebuiltUnavailable('integrity',id+' header');
 let head:{v:number;chunks:HeadChunk[]};
 try{head=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,hl)));}catch{throw new PrebuiltUnavailable('integrity',id+' header json');}
 if(!ISLAND_VERSIONS.includes(head.v))throw new PrebuiltUnavailable('version-mismatch',id+' v'+head.v);
 const u8=new Uint8Array(buffer);
 const check=(o:number,l:number,t:ElemType)=>{if(o%4||start+o+l*ELEM[t]>buffer.byteLength)throw new PrebuiltUnavailable('integrity',id+' section');};
 for(const c of head.chunks){const attributes:Record<string,ChunkAttribute>={};
  if((c.r||Object.values(c.a).some(a=>a.q))&&head.v<2)throw new PrebuiltUnavailable('integrity',id+' q1 in v'+head.v);
  const map=c.r?readRemap(u8,start,c.r,c.count,id):null;
  for(const name in c.a){const a=c.a[name];let arr:ViewArray;
   if(a.q){if(a.t!=='f32')throw new PrebuiltUnavailable('integrity',id+' q1 type');arr=decodeQ1Attr(u8,start,a as Parameters<typeof decodeQ1Attr>[2],id);}
   else{check(a.o,a.l,a.t);arr=view(buffer,a.t,start+a.o,a.l);}
   if(map)arr=expandRemap(arr,a.s,map,c.r!.u,id);
   attributes[name]={array:arr,type:a.t,itemSize:a.s,normalized:!!a.n};}
  let index:PackChunk['index']=null;
  if(c.x){const x=c.x;check(x.o,x.l,x.t);const arr=view(buffer,x.t,start+x.o,x.l) as Uint16Array|Uint32Array;if(x.f==='d')unfilterIndex(u8,start+x.o,x.l,ELEM[x.t],arr);index={array:arr,type:x.t};}
  yield {key:c.key,packId:id,count:c.count,attributes,index,drawRange:c.draw?{start:c.draw[0],count:c.draw[1]}:null,groups:c.groups??null,sphere:c.sphere,box:c.box,meta:c.m??null};}
}

const sleep=(ms:number,signal?:AbortSignal)=>new Promise<void>((res,rej)=>{const t=setTimeout(res,ms);signal?.addEventListener('abort',()=>{clearTimeout(t);rej(new PrebuiltUnavailable('aborted'));},{once:true});});
const aborted=(s?:AbortSignal)=>{if(s?.aborted)throw new PrebuiltUnavailable('aborted');};
const joinUrl=(base:string,file:string)=>base.endsWith('/')?base+file:base+'/'+file;

/** gunzips `gz` into a buffer of exactly `raw` bytes (no growth copies). */
export async function gunzipExact(gz:Uint8Array,raw:number,id='?'):Promise<ArrayBuffer>{
 if(typeof DecompressionStream!=='function')throw new PrebuiltUnavailable('decode-unsupported');
 const out=new Uint8Array(raw);let n=0;
 try{
  const reader=new Blob([gz as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  for(;;){const r=await reader.read();if(r.done)break;const v=r.value as Uint8Array;if(n+v.length>raw)throw new PrebuiltUnavailable('integrity',id+' too long');out.set(v,n);n+=v.length;}
 }catch(e){if(e instanceof PrebuiltUnavailable)throw e;throw new PrebuiltUnavailable('integrity',id+' gunzip');}
 if(n!==raw)throw new PrebuiltUnavailable('integrity',id+' length '+n);
 return out.buffer;
}

async function openCache(bakeId:string,cs?:CachesLike|null):Promise<CacheLike|null>{
 try{const c=cs===undefined?(typeof caches!=='undefined'?(caches as unknown as CachesLike):null):cs;if(!c)return null;return await c.open('fi-island-'+bakeId);}catch{return null;}
}
/** Drops every `fi-island-*` cache except the current bake's. Never throws. */
export async function pruneIslandCaches(bakeId:string,cs?:CachesLike|null):Promise<void>{
 try{const c=cs===undefined?(typeof caches!=='undefined'?(caches as unknown as CachesLike):null):cs;if(!c)return;
  for(const k of await c.keys())if(k.startsWith('fi-island-')&&k!=='fi-island-'+bakeId)await c.delete(k);}catch{/* private mode etc. */}
}

export type LoadOptions={fetchImpl?:FetchLike;signal?:AbortSignal;retries?:number;timeoutMs?:number;backoffMs?:number;
 /** abort a try (then retry) when no bytes arrive for this long while the main thread runs (a blocked thread's time is not counted) */stallMs?:number;
 /** called before each retry with the try number and the error */onRetry?:(k:number,err:string)=>void};

/** One try, the BODY included in the timeout (Nov 30: a phone's pack body stalled mid-read and the stream hung until the 180 s abort;
 *  the timer used to stop once the headers arrived, so a stalled body was never retried). */
async function fetchOnce(url:string,o:LoadOptions,init:RequestInit={}):Promise<Uint8Array>{
 const f=o.fetchImpl??((u:string,i?:RequestInit)=>fetch(u,i));const ac=new AbortController();const onAbort=()=>ac.abort();o.signal?.addEventListener('abort',onAbort,{once:true});
 const timer=setTimeout(()=>ac.abort(),o.timeoutMs??30000);
 const clock=()=>{try{return performance.now();}catch{return Date.now();}};let lastProg=clock(),lastTick=lastProg;
 const wd=o.stallMs&&typeof setInterval==='function'?setInterval(()=>{const t=clock();if(t-lastTick>2000)lastProg+=t-lastTick;/* the thread was blocked: not a stall */lastTick=t;if(t-lastProg>o.stallMs!)ac.abort();},1000):null;
 try{const r=await f(url,{...init,signal:ac.signal});if(!r.ok)throw new Error('HTTP '+r.status);lastProg=clock();
  const body=(r as {body?:ReadableStream<Uint8Array>|null}).body;if(!o.stallMs||!body||typeof body.getReader!=='function')return new Uint8Array(await r.arrayBuffer());
  const rd=body.getReader(),parts:Uint8Array[]=[];let n=0;for(;;){const {done,value}=await rd.read();if(done)break;if(value){parts.push(value);n+=value.byteLength;lastProg=clock();}}
  if(parts.length===1)return parts[0];const out=new Uint8Array(n);let o2=0;for(const p of parts){out.set(p,o2);o2+=p.byteLength;}return out;}
 finally{if(wd)clearInterval(wd);clearTimeout(timer);o.signal?.removeEventListener('abort',onAbort);}
}
async function fetchBytes(url:string,o:LoadOptions,init:RequestInit={}):Promise<Uint8Array>{
 const tries=1+(o.retries??2);let last:unknown;
 for(let k=0;k<tries;k++){aborted(o.signal);
  try{return await fetchOnce(url,o,init);}catch(e){last=e;aborted(o.signal);if(k<tries-1){try{o.onRetry?.(k+1,String((e as Error)?.message??e));}catch{}}if(k<tries-1)await sleep((o.backoffMs??400)*2**k,o.signal);}}
 throw new PrebuiltUnavailable('fetch-failed',url+': '+String((last as Error)?.message??last));
}

/**
 * `/island/current.json` -> the folder of the current bake's packs for a look, e.g. `/island/comic-cfd82a5e55/packs/`.
 * current.json is the one mutable file (fetched no-cache); everything under the bake folder is immutable.
 */
export async function resolveIslandBase(look:string,o:LoadOptions&{root?:string}={}):Promise<string>{
 const root=o.root??'/island/';let cur:Record<string,string>;
 try{cur=JSON.parse(new TextDecoder().decode(await fetchBytes(joinUrl(root,'current.json'),{...o,retries:o.retries??1},{cache:'no-cache'})));}
 catch(e){if(e instanceof PrebuiltUnavailable&&e.reason==='aborted')throw e;throw new PrebuiltUnavailable('no-manifest','current.json');}
 if(!cur||typeof cur[look]!=='string')throw new PrebuiltUnavailable('no-manifest','no bake for '+look);
 return joinUrl(root,cur[look]+'/packs/');
}

/** Fetches and checks the manifest. Throws PrebuiltUnavailable no-manifest / version-mismatch / aborted. */
export async function loadManifest(baseUrl:string,o:LoadOptions={}):Promise<IslandManifest>{
 let m:IslandManifest;
 try{m=JSON.parse(new TextDecoder().decode(await fetchBytes(joinUrl(baseUrl,'manifest.json'),o)));}
 catch(e){if(e instanceof PrebuiltUnavailable&&e.reason==='aborted')throw e;throw new PrebuiltUnavailable('no-manifest',String((e as Error)?.message??e));}
 if(!m||m.format!==ISLAND_FORMAT||!ISLAND_VERSIONS.includes(m.v)||!Array.isArray(m.packs))throw new PrebuiltUnavailable('version-mismatch',`${m?.format} v${m?.v}`);
 m.base=baseUrl.endsWith('/')?baseUrl:baseUrl+'/';return m;
}

/** prebuilt-4 (Dec 1 2026): the FNV hash of every compressed pack (~21 MB, ~0.4 s throttled) is skipped by default: the file names are
 *  content-hashed inside a bakeId folder, the length is still checked and gunzip's CRC-32 catches a corrupt body (-> 'integrity', the
 *  stream retries). `&pb_skiphash=0` checks the hash again (prebuilt-3). */
function packHashCheck():boolean{try{return new URLSearchParams((globalThis as unknown as {location?:{search?:string}}).location?.search??'').get('pb_skiphash')==='0';}catch{return false;}}
/** One pack's compressed bytes, Cache Storage first (read-through), with the integrity check; a bad file is refetched once. */
/** Pack downloads in flight by URL (a title prefetch and the stream join each other's instead of fetching a pack twice), and the
 *  packs already fetched this page (the prefetch skips them). */
const prefetching=new Map<string,Promise<Uint8Array>>(),fetchedPacks=new Set<string>();
async function packBytes(m:IslandManifest,p:PackEntry,cache:CacheLike|null,o:LoadOptions,init:RequestInit={},onHit?:()=>void):Promise<Uint8Array>{
 const url=joinUrl(m.base,p.file),ok=(b:Uint8Array)=>b.length===p.bytes&&(!packHashCheck()||fnv1a(b)===p.hash);
 // A title prefetch of this very pack still downloading: share its bytes instead of a second download (prebuilt-2, Nov 30).
 const pending=prefetching.get(url);if(pending&&!init.cache){try{const b=await pending;if(ok(b)){onHit?.();return b;}}catch{/* aborted / failed: own fetch */}}
 if(cache){try{const hit=await cache.match(url);if(hit){const b=new Uint8Array(await hit.arrayBuffer());if(ok(b)){onHit?.();return b;}await cache.delete(url);}}catch{/* cache broken: network */}}
 aborted(o.signal);
 const net=(async()=>{let b=await fetchBytes(url,o,init);
  if(!ok(b)){b=await fetchBytes(url,o,{...init,cache:'reload'});if(!ok(b))throw new PrebuiltUnavailable('integrity',`${p.file}: ${b.length} bytes`);}return b;})();
 if(!prefetching.has(url))prefetching.set(url,net);
 let b:Uint8Array;try{b=await net;}finally{if(prefetching.get(url)===net)prefetching.delete(url);}
 fetchedPacks.add(url);
 if(cache){try{await cache.put(url,new Response(b as BodyInit,{headers:{'content-type':'application/octet-stream'}}));}catch{/* quota / private mode */}}
 return b;
}

export type StreamOptions=LoadOptions&{
 /** pack ids in the order to load (default: the manifest's order = nearest the spawn first). Ids not listed are skipped. */ order?:string[];
 /** called for every chunk of a pack when the pack is handed out (before the iterator yields it). */ onChunk?:(c:PackChunk)=>void;
 /** compressed bytes done / total (for the loading fill). */ onProgress?:(loaded:number,total:number)=>void;
 /** parallel fetches (default 2). */ concurrency?:number;
 /** packs alive at once: fetching + decoded + handed out and not released (default 3; Infinity = hold everything). */ maxAlive?:number;
 caches?:CachesLike|null};
export type PackStream=AsyncIterable<Pack>&{
 /** the consumer is done with a pack (all its chunks uploaded and freed): lets the next pack be fetched. */ release(packId:string):void;
 /** packs alive now and the most ever alive at once. */ stats():{alive:number;peakAlive:number;loaded:number;total:number;fromCache:number}};

/**
 * Streams the packs nearest-first. Iterate with `for await (const pack of s)`; release each pack when its chunks are on the GPU.
 * The iterator throws PrebuiltUnavailable on failure (after 2 retries per pack) or 'aborted' when `signal` fires.
 * On success (every pack delivered) older `fi-island-*` caches are deleted.
 */
export function streamPacks(m:IslandManifest,o:StreamOptions={}):PackStream{
 const sup=islandSupport();
 const list=o.order?o.order.map(id=>{const p=m.packs.find(q=>q.id===id);if(!p)throw new PrebuiltUnavailable('integrity','no pack '+id);return p;}):m.packs.slice();
 const total=list.reduce((s,p)=>s+p.bytes,0),maxAlive=Math.max(1,o.maxAlive??3),conc=Math.max(1,Math.min(o.concurrency??2,maxAlive));
 const alive=new Set<string>();let peak=0,loaded=0,fromCache=0,next=0,inflight=0,wake:(()=>void)|null=null,failed:unknown=null;
 const results=new Map<number,Pack>();const ready=()=>{const w=wake;wake=null;w?.();};
 let cachePromise:Promise<CacheLike|null>|null=null;
 const pump=()=>{
  while(!failed&&next<list.length&&inflight<conc&&alive.size<maxAlive){
   const k=next++,p=list[k];alive.add(p.id);peak=Math.max(peak,alive.size);inflight++;
   void (async()=>{
    try{const cache=await (cachePromise??=openCache(m.bakeId,o.caches));
     const gz=await packBytes(m,p,cache,o,{},()=>{fromCache++;});const buf=await gunzipExact(gz,p.raw,p.id);const chunks=await decodePackSliced(buf,p.id);
     loaded+=p.bytes;try{o.onProgress?.(loaded,total);}catch{}results.set(k,{id:p.id,bytes:p.bytes,raw:p.raw,chunks});}
    catch(e){// a body that passed the length check but failed gunzip / decode (pb_skiphash: no hash) must not stay in Cache Storage,
     // or every restart (and every later visit) reads the same bad bytes and falls back
     if(e instanceof PrebuiltUnavailable&&e.reason==='integrity'){try{const c=await cachePromise;await c?.delete(joinUrl(m.base,p.file));}catch{/* cache broken */}}
     failed??=e;}finally{inflight--;ready();pump();}
   })();}
 };
 const it=async function*():AsyncGenerator<Pack>{
  if(!sup.ok)throw new PrebuiltUnavailable(sup.reason);
  const onAbort=()=>{failed??=new PrebuiltUnavailable('aborted');ready();};o.signal?.addEventListener('abort',onAbort,{once:true});
  try{
   aborted(o.signal);pump();
   for(let k=0;k<list.length;k++){
    while(!results.has(k)){if(failed)throw failed instanceof PrebuiltUnavailable?failed:new PrebuiltUnavailable('fetch-failed',String(failed));await new Promise<void>(r=>{wake=r;});}
    if(failed)throw failed;
    const pack=results.get(k)!;results.delete(k);
    if(o.onChunk)for(const c of pack.chunks)o.onChunk(c);
    yield pack;
   }
   void pruneIslandCaches(m.bakeId,o.caches);
  }finally{o.signal?.removeEventListener('abort',onAbort);results.clear();if(!failed&&next<list.length)failed=new PrebuiltUnavailable('aborted','iterator closed');}
 };
 return {[Symbol.asyncIterator]:it,release(id:string){if(alive.delete(id))pump();},stats:()=>({alive:alive.size,peakAlive:peak,loaded,total,fromCache})};
}

/**
 * prebuilt-2 (Nov 30): a stream that survives a failed attempt. `open(order)` opens one attempt (order = the packs not yet delivered;
 * undefined the first time); when an attempt fails (fetch-failed after its per-pack retries, a stalled body, integrity), the next one
 * opens for the remaining packs after `delayMs * attempt`, up to `attempts` in all; then the last error is thrown (the caller falls
 * back). 'aborted' and 'decode-unsupported' are never retried. Only one attempt is open at a time (open() aborts the previous one).
 */
export function resilientPacks(m:IslandManifest,open:(order?:string[])=>PackStream,o:{attempts?:number;delayMs?:number;signal?:AbortSignal;onRestart?:(attempt:number,reason:string,delivered:number)=>void}={}):PackStream{
 const attempts=Math.max(1,o.attempts??3),done=new Set<string>();let cur:PackStream|null=null,tries=0;
 const it=async function*():AsyncGenerator<Pack>{
  for(;;){
   tries++;cur=open(tries===1?undefined:m.packs.filter(p=>!done.has(p.id)).map(p=>p.id));
   try{for await(const pack of cur){done.add(pack.id);yield pack;}return;}
   catch(e){const reason=e instanceof PrebuiltUnavailable?e.reason:'';
    if(!reason||reason==='aborted'||reason==='decode-unsupported'||tries>=attempts||o.signal?.aborted)throw e;
    try{o.onRestart?.(tries+1,reason,done.size);}catch{}
    await sleep((o.delayMs??1000)*tries,o.signal);}
  }
 };
 return {[Symbol.asyncIterator]:it,release(id:string){cur?.release(id);},
  stats:()=>{const s=cur?cur.stats():{alive:0,peakAlive:0,loaded:0,total:m.bytes,fromCache:0};return {...s,attempts:tries} as ReturnType<PackStream['stats']>;}};
}

/**
 * Title-screen prefetch (Play intent): fills Cache Storage with the packs, nearest first, one at a time, at low fetch priority.
 * No decode, nothing kept in memory. Resolves with the bytes now cached; never throws (failures just leave the cache partial).
 * Without Cache Storage it fills the HTTP cache (immutable pack headers); `ok` is then true too. A stream started meanwhile joins the
 * pack being downloaded (no double fetch).
 */
export async function prefetchIsland(baseUrl:string,o:LoadOptions&{caches?:CachesLike|null}={}):Promise<{cached:number;total:number;ok:boolean}>{
 let cached=0,total=0;
 try{const m=await loadManifest(baseUrl,o);total=m.bytes;const cache=await openCache(m.bakeId,o.caches);
  // No Cache Storage (a plain-http LAN address, private mode): the body is still read whole, so the immutable pack lands in the
  // HTTP cache and the stream's fetch at Play is served from it (prebuilt-2, Nov 30).
  for(const p of m.packs){aborted(o.signal);if(cache||!fetchedPacks.has(joinUrl(m.base,p.file)))await packBytes(m,p,cache,o,{priority:'low'} as RequestInit);cached+=p.bytes;}
  void pruneIslandCaches(m.bakeId,o.caches);return {cached,total,ok:true};
 }catch{return {cached,total,ok:false};}
}
