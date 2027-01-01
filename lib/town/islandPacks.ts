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

/** area-load: manifest v3 arrival set (areaPacks.ts ArrivalSet; this file stays import-free: tests load it alone). */
type ArrivalSet={x:number;z:number;packs:string[];bytes:number;raw:number;arr?:number};
export const ISLAND_FORMAT='fi-island-packs',ISLAND_VERSION=2;
/** Pack versions this loader decodes: 1 = plain attributes, 2 = filter 'q1' quantised attributes (pb-size, Nov 30 2026). Any other
 *  version is 'version-mismatch' -> the device builds the island as before. */
export const ISLAND_VERSIONS:readonly number[]=[1,2,3,4,5];// packs-stable: 3 = MANIFEST v3 (stable keys, content-addressed /island/p/ files; scripts/bake-island-stable.cjs); 4 / 5 = the same, its packs have header v3 / v4
/** flip-2: the PACK header versions this decoder reads. 3 (Dec 29 2026) = an attribute may have a dedupe of its own (`r`, `spread` below).
 *  4 (Dec 29 2026) = the same numbers in lanes: islandPackV4.ts reads it (packWeld.d4). */
export const PACK_VERSIONS:readonly number[]=[1,2,3];
const MAGIC=0x31504946;// 'FIP1'

export type UnavailableReason='no-manifest'|'version-mismatch'|'fetch-failed'|'decode-unsupported'|'integrity'|'aborted'|'stale-bake';
export class PrebuiltUnavailable extends Error{
 readonly reason:UnavailableReason;readonly detail:string;
 constructor(reason:UnavailableReason,detail=''){super(`prebuilt island unavailable: ${reason}${detail?' ('+detail+')':''}`);this.name='PrebuiltUnavailable';this.reason=reason;this.detail=detail;}
}

export type PackEntry={id:string;file:string;bytes:number;raw:number;hash:string;chunks:string[];bounds:[number,number,number,number];dist:number;
 /** area-packs (v3 'areas' layout): 'global' | 't<tx>_<tz>', the tile / cell box, decoded bytes, in the spawn's arrival set */area?:string;tb?:[number,number,number,number]|null;arr?:number;arrival?:boolean};
export type IslandManifest={format:string;v:number;bakeId:string;look:string;spawn:{x:number;z:number};filter:string;encoding:'gzip';raw:number;bytes:number;packs:PackEntry[];
 /** tex-load (optional, v3): the pictures' runtime manifest (lib/town/islandTextures.ts); older clients ignore it */textures?:{file:string;hash:string;bytes:number;v:number;fnv?:string;pictures?:number;atlasBytes?:number};
 /** set by loadManifest: the folder the manifest came from (ends with '/'). */ base:string;
 /** packs-stable (v3): 'rings' | 'areas'; 'sha256-raw' = pack files named by content under /island/p/ (absolute `file`), shared by
  *  every bake; `ch` = each chunk's content hash (stable key -> hash). */ layout?:string;content?:string;ch?:Record<string,string>;
 /** area-packs: baked arrival sets by point name */arrival?:Record<string,ArrivalSet>;
 /** area-load (`&pb_area=1`): this object is the PHASE-1 view (arrival packs only); `full` = the whole manifest, `areaPoint` = the baked point used (null = by rule) */full?:IslandManifest;areaPoint?:string|null};
export type ElemType='f32'|'f16'|'u16'|'u32'|'i16'|'u8'|'i8'|'i32';
export type ViewArray=Float32Array|Uint16Array|Uint32Array|Int16Array|Uint8Array|Int8Array|Int32Array;
export type ChunkAttribute={array:ViewArray;type:ElemType;itemSize:number;normalized:boolean;/** lag_vfmt: numbers from one vertex to the next in `array` (a spare 4th keeps every vertex on a 4 byte step); none = itemSize */step?:number};
export type PackChunk={key:string;packId:string;count:number;attributes:Record<string,ChunkAttribute>;index:{array:Uint16Array|Uint32Array;type:'u16'|'u32'}|null;
 drawRange:{start:number;count:number}|null;groups:{start:number;count:number;materialIndex?:number}[]|null;
 /** [cx,cy,cz,r] and [minX,minY,minZ,maxX,maxY,maxZ] from the bake: no bounds compute on the device. */ sphere:[number,number,number,number];box:[number,number,number,number,number,number];
 /** bake metadata passed through (today {i: merge index, tag, mat, cast}). */ meta:Record<string,unknown>|null;
 /** WELD-1 (lag_weld): the remap of a chunk left unexpanded (attributes = its stored vertices); chunkToGeometry finishes it */w?:Int32Array|null|false};
/** WELD-1 (lag_weld, DARK; _recovery-nov20/WELD-1.md): islandPackWeld.ts sets `on` (a remapped chunk is then left unexpanded), `f`
 *  (finish one: weld or expand) and `r` (prebuiltData hands it each prop / gashapon vertex run to re-point). Empty = today. */
export const packWeld:{on?:boolean;release?:()=>void;f?:(c:PackChunk,meta?:unknown)=>PackChunk;r?:(run:{start:number;count:number},ref:unknown)=>void;/** lag_vfmt (islandPackSmall.ts): decodes a normal / colour section straight to its compact form (null = decode as floats); u undoes it for a reader of floats */v?:(u8:Uint8Array,start:number,name:string,a:SmallSection,id:string)=>ChunkAttribute|null;u?:(c:PackChunk)=>PackChunk;/** pack v4 (islandPackV4.ts decodeV4) */d4?:(buffer:ArrayBuffer,head:{v:number;z?:number[];chunks:unknown[]},start:number,len:number,id:string)=>Iterable<PackChunk|null>}={};
export type SmallSection={s:number;o:number;l:number;q:AttrCodec};
export type Pack={id:string;bytes:number;raw:number;chunks:PackChunk[];/** area-load pool: call once nothing views the decode buffer any more */done?:()=>void};
export type FetchLike=(url:string,init?:RequestInit)=>Promise<Response>;
type CacheLike={match(url:string):Promise<Response|undefined>;put(url:string,r:Response):Promise<void>;delete(url:string|Request):Promise<boolean>;keys?():Promise<readonly (Request|{url:string})[]>};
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
// The scratch views overlap. Borrow them only while decoding ONE synchronous section,
// never a returned attribute, remap, or anything kept across a yield. The compact normal
// needs two distinct lanes. 448 KiB covers the island's largest stream. Larger sections
// use one-off storage. Share the area pool's idle release, including on the worker.
const LANE=56*1024;
function makeScratch(){
 const f=new Float64Array(LANE),b=f.buffer;
 return {f,second:f.subarray(LANE/2),x:new Int32Array(b,0,LANE),y:new Int32Array(b,LANE*4),bytes:new Uint8Array(b)};
}
let scratch:ReturnType<typeof makeScratch>|undefined;
function borrow(){
 if(!scratch){
  scratch=makeScratch();
  // The synchronous bake can decode in a timerless VM. It releases storage with the VM.
  if(!poolTimer&&typeof setTimeout==='function'&&typeof clearTimeout==='function')armPoolRelease();
 }
 return scratch;
}
export function intLane(n:number,second=false){
 return n>LANE?new Int32Array(n):second?borrow().y:borrow().x;
}
/** Undoes the bake's index filter in place: byte-planar -> interleaved, then a running sum (mod 2^bits). */
function unfilterIndex(u8:Uint8Array,off:number,n:number,k:number,out:Uint16Array|Uint32Array){
 const length=n*k,tmp=length>LANE*8?u8.slice(off,off+length):borrow().bytes;
 if(length<=LANE*8)tmp.set(u8.subarray(off,off+length));let p=0;
 if(k===2){for(let i=0;i<n;i++){p=(p+(tmp[i]|(tmp[n+i]<<8)))&0xffff;out[i]=p;}}
 else{for(let i=0;i<n;i++){p=(p+((tmp[i]|(tmp[n+i]<<8)|(tmp[2*n+i]<<16))+tmp[3*n+i]*16777216))>>>0;out[i]=p;}}
}
// ---- v2 'q1' codec (pb-size, Nov 30 2026): mirror of scripts/island-pack-codec.cjs decodeAttr / expand (tests/pack-codec.cjs checks
// both, bit for bit). A section holds `ncomp` streams of u16 codes, byte-planar, 0xFFFF = escape to the next u32 of the exception
// list after the streams; signed streams are zig-zag deltas. Decodes to the same Float32 attributes as v1 (see the codec file).
export type AttrCodec=({k:'g';e:number;b:number[];x:number}|{k:'o';bits:number;x:number}|{k:'p';x:number;pl:{o:number;l:number}})&{/** pack v3: the streams hold only the `u` different items; `spread` puts them back */r?:{o:number;x:number;u:number}};
export type Streams={u8:Uint8Array;o:number;e:number;end:number;n:number};
export const streams=(u8:Uint8Array,off:number,ncomp:number,n:number,x:number,id:string):Streams=>{
 const end=off+ncomp*n*2+x*4;if(!Number.isInteger(n)||n<0||off<0||end>u8.length)throw new PrebuiltUnavailable('integrity',id+' q1 section');
 return {u8,o:off,e:off+ncomp*n*2,end,n};};
/** Next component stream -> out (n values). */
export function readStream(st:Streams,signed:boolean,out:Float64Array|Int32Array,id:string){
 const {u8,o,n}=st;let e=st.e,p=0;
 for(let i=0;i<n;i++){let z=u8[o+i]|(u8[o+n+i]<<8);
  if(z===0xffff){if(e+4>st.end)throw new PrebuiltUnavailable('integrity',id+' q1 escapes');z=(u8[e]|(u8[e+1]<<8)|(u8[e+2]<<16))+u8[e+3]*16777216;e+=4;
   if(signed){p+=(z%2)?-(z+1)/2:z/2;out[i]=p;}else out[i]=z;continue;}
  if(signed){p+=(z>>>1)^-(z&1);out[i]=p;}else out[i]=z;}
 st.e=e;st.o=o+2*n;
}
/** Pack v3, an attribute's own dedupe: the different items wait in order of first use at the END of `w` (`s` words each, n vertices); each vertex
 *  takes the next one (0) or the item used d vertices before it. In place: a write can never pass an item that still waits. */
export function spread(u8:Uint8Array,start:number,r:{o:number;x:number;u:number},w:Uint32Array,s:number,n:number,id:string){
 const st=streams(u8,start+r.o,1,n,r.x,id),t=intLane(n);let j=n-r.u;readStream(st,false,t,id);
 for(let i=0,o=0;i<n;i++){const d=t[i],f=d?i-d:j++;if(f<0||f>=n)throw new PrebuiltUnavailable('integrity',id+' own dedupe');for(let k=0,q=f*s;k<s;k++)w[o++]=w[q++];}
 if(j!==n)throw new PrebuiltUnavailable('integrity',id+' own dedupe count');
}
/** How many items the streams of an attribute hold (n vertices): all of them, or the different ones. */
export function itemsOf(q:AttrCodec,n:number,id:string):number{const u=q.r?q.r.u:n;if(!(u>=0&&u<=n))throw new PrebuiltUnavailable('integrity',id+' own dedupe size');return u;}
/** Pure: one 'q1' attribute section -> a new Float32Array (`l` floats). Throws PrebuiltUnavailable('integrity') on bad sections. */
export function decodeQ1Attr(u8:Uint8Array,start:number,a:{s:number;o:number;l:number;q:AttrCodec},id='?'):Float32Array{
 const q=a.q,s=a.s,all=a.l/s,n=itemsOf(q,all,id),raw=new Float32Array(a.l),out=n<all?raw.subarray((all-n)*s):raw,tmp=n>LANE?new Float64Array(n):borrow().f;
 if(q.k==='g'){const st=streams(u8,start+a.o,s,n,q.x,id),sc=2**-q.e;
  for(let c=0;c<s;c++){readStream(st,true,tmp,id);const b=q.b[c];for(let i=0;i<n;i++)out[i*s+c]=(b+tmp[i])*sc;}}
 else if(q.k==='o'){if(s!==3)throw new PrebuiltUnavailable('integrity',id+' oct');const st=streams(u8,start+a.o,2,n,q.x,id),t2=n>LANE/2?new Float64Array(n):borrow().second;readStream(st,true,tmp,id);readStream(st,true,t2,id);
  const m=(1<<(q.bits-1))-1;
  for(let i=0;i<n;i++){let x=tmp[i]/m,y=t2[i]/m;const z=1-Math.abs(x)-Math.abs(y);
   if(z<0){const tx=(1-Math.abs(y))*(x>=0?1:-1),ty=(1-Math.abs(x))*(y>=0?1:-1);x=tx;y=ty;}
   const l=Math.sqrt(x*x+y*y+z*z)||1;out[i*3]=x/l;out[i*3+1]=y/l;out[i*3+2]=z/l;}}
 else if(q.k==='p'){const st=streams(u8,start+a.o,1,n,q.x,id);if(q.pl.o%4||q.pl.o<0||start+q.pl.o+q.pl.l*4>u8.length)throw new PrebuiltUnavailable('integrity',id+' palette');
  const pal=new Float32Array(u8.buffer,u8.byteOffset+start+q.pl.o,q.pl.l),np=q.pl.l/s;readStream(st,true,tmp,id);
  for(let i=0;i<n;i++){const v=tmp[i];if(!(v>=0&&v<np))throw new PrebuiltUnavailable('integrity',id+' palette index');for(let k=0;k<s;k++)out[i*s+k]=pal[v*s+k];}}
 else throw new PrebuiltUnavailable('version-mismatch',id+' codec '+(q as {k:string}).k);
 if(q.r)spread(u8,start,q.r,new Uint32Array(raw.buffer),s,all,id);
 return raw;
}
/** Vertex dedupe (chunk `r`): rebuilds `count` vertices of itemSize s from `u` stored ones, in the original order. */
export function expandRemap(src:ViewArray,s:number,map:Int32Array,u:number,id:string):ViewArray{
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
 const out:PackChunk[]=[];for(const step of decodePackSteps(buffer,id))if(step)out.push(step);return out;
}
/** decodePack, yielding to the event loop every ~6 ms of decode work (pb-size: v2 decode runs on the main thread inside the stream). */
/** prebuilt-5 (Dec 1 2026): yield to the event loop with a MessageChannel task (setTimeout(0) is clamped to >= 4 ms once nested, on
 *  every pack slice and chunk of the stream); setTimeout where there is none (Node vm tests) or with `&pb_mc=0`. Scheduling only. */
export function yieldTask():Promise<void>{
 if(MC_ON===null){try{MC_ON=typeof MessageChannel==='function'&&!(typeof location!=='undefined'&&new URLSearchParams(location.search).get('pb_mc')==='0');}catch{MC_ON=false;}}
 if(!MC_ON)return new Promise<void>(r=>setTimeout(r,0));
 return new Promise<void>(r=>{const ch=new MessageChannel();ch.port1.onmessage=()=>{ch.port1.close();r();};ch.port2.postMessage(0);});
}
let MC_ON:boolean|null=null;
export async function decodePackSliced(buffer:ArrayBuffer,id='?',budgetMs=6,len=buffer.byteLength):Promise<PackChunk[]>{
 if(!packWeld.d4&&len>13&&new Uint8Array(buffer,13,1)[0]===52)packWeld.d4=(await import('./islandPackV4')).decodeV4;/* `{"v":4`, and no worker module on this page (a switch, or no Worker) */
 const out:PackChunk[]=[],now=()=>(typeof performance!=='undefined'?performance.now():Date.now());let t=now(),busy=0;
 for(const step of decodePackSteps(buffer,id,len)){if(step)out.push(step);if(now()-t>budgetMs){busy+=now()-t;await yieldTask();t=now();}}
 busy+=now()-t;packSteps.decode+=busy;
 return out;
}
/** pack-place (Dec 3 2026): main-thread ms per placement step, summed over the stream (diagnostics: the `pb:steps` beacon line). */
export const packSteps:Record<string,number>={gunzip:0,decode:0,geom:0,shadow:0,machine:0,upload:0,unview:0,wait:0,worker:0};
/** `len`: the pack's bytes at the start of `buffer` (area-load pool: a pooled buffer may be longer). */
function* decodePackSteps(buffer:ArrayBuffer,id:string,len:number=buffer.byteLength):Generator<PackChunk|null>{
 if(len<8)throw new PrebuiltUnavailable('integrity',id+' short');
 const dv=new DataView(buffer);if(dv.getUint32(0,true)!==MAGIC)throw new PrebuiltUnavailable('integrity',id+' magic');
 const hl=dv.getUint32(4,true),start=8+hl;if(start>len||start%4)throw new PrebuiltUnavailable('integrity',id+' header');
 let head:{v:number;chunks:HeadChunk[]};
 try{head=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,hl)));}catch{throw new PrebuiltUnavailable('integrity',id+' header json');}
 if(head.v===4&&packWeld.d4){yield* packWeld.d4(buffer,head,start,len,id);return;}
 if(!PACK_VERSIONS.includes(head.v))throw new PrebuiltUnavailable('version-mismatch',id+' v'+head.v);
 const u8=new Uint8Array(buffer,0,len);
 const check=(o:number,l:number,t:ElemType)=>{if(o%4||start+o+l*ELEM[t]>len)throw new PrebuiltUnavailable('integrity',id+' section');};
 for(const c of head.chunks){const attributes:Record<string,ChunkAttribute>={};
  if((c.r||Object.values(c.a).some(a=>a.q))&&head.v<2)throw new PrebuiltUnavailable('integrity',id+' q1 in v'+head.v);
  const map=c.r?readRemap(u8,start,c.r,c.count,id):null,W=packWeld.on&&map;
  for(const name in c.a){const a=c.a[name],sm=a.q&&packWeld.v?packWeld.v(u8,start,name,a as SmallSection,id):null;let arr:ViewArray;
   if(sm)arr=sm.array;else if(a.q){if(a.t!=='f32')throw new PrebuiltUnavailable('integrity',id+' q1 type');arr=decodeQ1Attr(u8,start,a as Parameters<typeof decodeQ1Attr>[2],id);}
   else{check(a.o,a.l,a.t);arr=view(buffer,a.t,start+a.o,a.l);}
   if(map&&!W)arr=expandRemap(arr,sm?4:a.s,map,c.r!.u,id);
   attributes[name]=sm?{...sm,array:arr}:{array:arr,type:a.t,itemSize:a.s,normalized:!!a.n};}
  let index:PackChunk['index']=null;
  if(c.x){const x=c.x;check(x.o,x.l,x.t);const arr=view(buffer,x.t,start+x.o,x.l) as Uint16Array|Uint32Array;if(x.f==='d')unfilterIndex(u8,start+x.o,x.l,ELEM[x.t],arr);index={array:arr,type:x.t};}
  yield {key:c.key,packId:id,count:c.count,attributes,index,drawRange:c.draw?{start:c.draw[0],count:c.draw[1]}:null,groups:c.groups??null,sphere:c.sphere,box:c.box,meta:c.m??null,w:W};}
}

const sleep=(ms:number,signal?:AbortSignal)=>new Promise<void>((res,rej)=>{const t=setTimeout(res,ms);signal?.addEventListener('abort',()=>{clearTimeout(t);rej(new PrebuiltUnavailable('aborted'));},{once:true});});
const aborted=(s?:AbortSignal)=>{if(s?.aborted)throw new PrebuiltUnavailable('aborted');};
/** packs-stable: an absolute `file` (/island/p/<hash>.bin) is used as is. */
export const joinUrl=(base:string,file:string)=>file.startsWith('/')?file:base.endsWith('/')?base+file:base+'/'+file;

/** gunzips `gz` into a buffer of exactly `raw` bytes (no growth copies). */
export async function gunzipExact(gz:Uint8Array,raw:number,id='?',into?:ArrayBuffer):Promise<ArrayBuffer>{
 if(typeof DecompressionStream!=='function')throw new PrebuiltUnavailable('decode-unsupported');
 const out=into?new Uint8Array(into,0,raw):new Uint8Array(raw);let n=0;
 try{
  // area-load pool (`into`): the source is a plain ReadableStream, not a Blob (WebKit registers every Blob with its blob registry)
  const src=into?new ReadableStream<Uint8Array>({start(c){c.enqueue(gz);c.close();}}):new Blob([gz as BlobPart]).stream();
  const reader=src.pipeThrough(new DecompressionStream('gzip')).getReader();
  for(;;){const r=await reader.read();if(r.done)break;const v=r.value as Uint8Array;if(n+v.length>raw)throw new PrebuiltUnavailable('integrity',id+' too long');out.set(v,n);n+=v.length;}
 }catch(e){if(e instanceof PrebuiltUnavailable)throw e;throw new PrebuiltUnavailable('integrity',id+' gunzip');}
 if(n!==raw)throw new PrebuiltUnavailable('integrity',id+' length '+n);
 return out.buffer;
}

/** packs-stable: content-addressed packs share ONE cache across bakes ('fi-island-p'); older layouts one cache per bake id. */
export const SHARED_CACHE='fi-island-p';
const cacheKey=(m:IslandManifest)=>m.content?'p':m.bakeId;
/** area-load: the whole manifest behind a phase-1 view (the clean-up must keep every pack, not just the arrival set). */
export const wholeManifest=(m:IslandManifest):IslandManifest=>m.full??m;
async function openCache(bakeId:string,cs?:CachesLike|null):Promise<CacheLike|null>{
 try{const c=cs===undefined?(typeof caches!=='undefined'?(caches as unknown as CachesLike):null):cs;if(!c)return null;return await c.open('fi-island-'+bakeId);}catch{return null;}
}
/** snap-load (Dec 1 2026): other immutable files of the current bake kept in the shared cache (the snapshot files, snapLoad.ts):
 *  reachable too, so the clean-up by reachability below keeps them. */
const keptUrls=new Set<string>();
export function keepIslandUrls(urls:readonly string[]){for(const u of urls)keptUrls.add(u);}
/** snap-load: one small immutable bake file through the shared Cache Storage (by reachability, like the packs): a hit of the right
 *  size is used, anything else is fetched with fetchIslandFile's bounded tries and stored. Never throws for the cache itself. */
export async function cachedIslandFile(url:string,bytes:number,o:LoadOptions={},cs?:CachesLike|null):Promise<Uint8Array>{
 const a=takeAhead(url);if(a)try{const b=await a;if(b.length===bytes)return b;}catch{/* its own request below */}
 return throughCache(url,bytes,o,cs);}
async function throughCache(url:string,bytes:number,o:LoadOptions={},cs?:CachesLike|null):Promise<Uint8Array>{
 let cache:CacheLike|null=null;try{const c=cs===undefined?(typeof caches!=='undefined'?(caches as unknown as CachesLike):null):cs;cache=c?await c.open(SHARED_CACHE):null;}catch{cache=null;}
 if(cache){try{const hit=await cache.match(url);if(hit){const b=new Uint8Array(await hit.arrayBuffer());if(b.length===bytes)return b;await cache.delete(url);}}catch{/* cache broken: network */}}
 const b=await fetchIslandFile(url,o);if(b.length!==bytes)throw new PrebuiltUnavailable('integrity',`${url}: ${b.length} bytes`);
 if(cache){try{await cache.put(url,new Response(b as BodyInit,{headers:{'content-type':'application/octet-stream'}}));}catch{/* quota / private mode */}}
 return b;
}
/** Drops every `fi-island-*` cache except the current bake's. Never throws. */
export async function pruneIslandCaches(which:string|IslandManifest,cs?:CachesLike|null):Promise<void>{
 if(typeof which!=='string')which=wholeManifest(which);// area-load: never prune by a phase-1 view
 try{const c=cs===undefined?(typeof caches!=='undefined'?(caches as unknown as CachesLike):null):cs;if(!c)return;
  const keep='fi-island-'+(typeof which==='string'?which:cacheKey(which));
  for(const k of await c.keys())if(k.startsWith('fi-island-')&&k!==keep)await c.delete(k);
  // packs-stable: clean-up by REACHABILITY: in the shared cache, every entry the current manifest no longer references goes (a pack
  // that changed in this release); unchanged packs stay (same URL). Bounded: one pass over the cache's entries (~65-130).
  if(typeof which!=='string'&&which.content){const cache=await c.open(SHARED_CACHE);if(!cache.keys)return;
   const live=new Set([...which.packs.map(p=>joinUrl(which.base,p.file)),...keptUrls]);
   for(const r of await cache.keys()){let u=r.url;try{u=new URL(r.url,'http://x').pathname;}catch{/* relative */}if(!live.has(u)&&!SIDE_FILE.test(u))await cache.delete(r as Request);}}/* tex-load: side files have their own pass (pruneIslandSideFiles) */
 }catch{/* private mode etc. */}
}

export type LoadOptions={fetchImpl?:FetchLike;signal?:AbortSignal;retries?:number;timeoutMs?:number;backoffMs?:number;
 /** abort a try (then retry) when no bytes arrive for this long while the main thread runs (a blocked thread's time is not counted) */stallMs?:number;
 /** called before each retry with the try number and the error */onRetry?:(k:number,err:string)=>void;
 /** pb5 (Dec 1): called for every body chunk read (0 when the headers arrive) */onBytes?:(n:number)=>void;
 /** SPEED-1: loadManifest leaves the file it read for the next caller */keep?:boolean;/** resolveIslandBase asks the server, not this page's memory (after a release) */fresh?:boolean};

/** Dec 3 2026: navigator.onLine === false is not trusted alone: resilientPacks' offline give-up waits this long with no bytes first. */
export const PACKS_OFFLINE_GRACE_MS=3000;
const clock=()=>{try{return performance.now();}catch{return Date.now();}};
/** pb5 (Dec 1): calls `onStall` once when `last()` (the time bytes last arrived) is more than `ms` old while the main thread runs
 *  (a gap of over 2 s between ticks is a blocked thread, not a stall, and is not counted). Returns a stop. */
function watchStall(ms:number|undefined,last:()=>number,onStall:()=>void):()=>void{
 if(!ms||typeof setInterval!=='function')return()=>{};
 let seen=last(),from=seen,tick=clock();
 const wd=setInterval(()=>{const t=clock(),l=last();if(l!==seen){seen=l;from=l;}if(t-tick>2000)from+=t-tick;tick=t;if(t-from>ms){clearInterval(wd);onStall();}},Math.min(1000,Math.max(50,ms/4)));
 return()=>clearInterval(wd);
}

/** One try, the BODY included in the timeout (Nov 30: a phone's pack body stalled mid-read and the stream hung until the 180 s abort;
 *  the timer used to stop once the headers arrived, so a stalled body was never retried). */
async function fetchOnce(url:string,o:LoadOptions,init:RequestInit={}):Promise<Uint8Array>{
 const f=o.fetchImpl??((u:string,i?:RequestInit)=>fetch(u,i));const ac=new AbortController();const onAbort=()=>ac.abort();o.signal?.addEventListener('abort',onAbort,{once:true});
 const timer=setTimeout(()=>ac.abort(),o.timeoutMs??30000);
 let lastProg=clock();const stop=watchStall(o.stallMs,()=>lastProg,()=>ac.abort());
 try{const r=await f(url,{...init,signal:ac.signal});if(!r.ok)throw new Error('HTTP '+r.status);lastProg=clock();o.onBytes?.(0);
  const body=(r as {body?:ReadableStream<Uint8Array>|null}).body;if(!o.stallMs||!body||typeof body.getReader!=='function'){const b=new Uint8Array(await r.arrayBuffer());o.onBytes?.(b.byteLength);return b;}
  const rd=body.getReader(),parts:Uint8Array[]=[];let n=0;for(;;){const {done,value}=await rd.read();if(done)break;if(value){parts.push(value);n+=value.byteLength;lastProg=clock();o.onBytes?.(value.byteLength);}}
  if(parts.length===1)return parts[0];const out=new Uint8Array(n);let o2=0;for(const p of parts){out.set(p,o2);o2+=p.byteLength;}return out;}
 finally{stop();clearTimeout(timer);o.signal?.removeEventListener('abort',onAbort);}
}
const is404=(e:unknown)=>/HTTP 404/.test(String((e as Error)?.message??e)??'');
async function fetchBytes(url:string,o:LoadOptions,init:RequestInit={}):Promise<Uint8Array>{
 const tries=1+(o.retries??2);let last:unknown;
 for(let k=0;k<tries;k++){aborted(o.signal);
  try{return await fetchOnce(url,o,init);}catch(e){last=e;aborted(o.signal);if(is404(e))break;/* flip-2: an immutable file that is gone stays gone (a release went out): no retries, the caller refetches the manifest */if(k<tries-1){try{o.onRetry?.(k+1,String((e as Error)?.message??e));}catch{}}if(k<tries-1)await sleep((o.backoffMs??400)*2**k,o.signal);}}
 throw new PrebuiltUnavailable('fetch-failed',url+': '+String((last as Error)?.message??last));
}

/** flipfix (Dec 1, verify B2): one small bake file (world-index / chunks-meta / gameplay) with the same bounded tries as the manifest:
 *  every try has a timeout that covers the body and a stall guard. Throws PrebuiltUnavailable('fetch-failed' | 'aborted'). */
export function fetchIslandFile(url:string,o:LoadOptions={}):Promise<Uint8Array>{const own=()=>fetchBytes(url,{retries:1,timeoutMs:8000,stallMs:5000,backoffMs:300,...o}),a=takeAhead(url);return a?a.catch(own):own();}
/** Dec 30 2026: the two lists of a baked island are named by the form they list. A page that was open when the lanes came out (manifest v5) still asks for
 *  `manifest.json` and `world-index.json` and finds the form it can read there (scripts/island-lists.cjs); this one has names of its own, and takes the old
 *  ones where it finds no others (the site went back to the release before). */
export const MANIFEST_FILE='manifest5.json',INDEX_FILE='world-index5.json';
const orOld=(get:(u:string)=>Promise<Uint8Array>,u:string)=>get(u).catch(e=>{if(!is404(e))throw e;return get(u.replace('5.json','.json'));});
/** The list of the data files of a bake (`base` = its packs folder). */
export const fetchIslandIndex=(base:string,o?:LoadOptions)=>orOld(u=>fetchIslandFile(u,o),base+INDEX_FILE);
/** SPEED-1 (Dec 29 2026, `lag_packfirst`): files the title asks for ahead of whoever needs them. The next request for the same address takes the answer,
 *  or the download on its way, instead of asking again (the manifest was fetched three times a first visit, one after the other). */
const ahead=new Map<string,Promise<Uint8Array>>();
const setAhead=(url:string,p:Promise<Uint8Array>)=>{p.catch(()=>{});ahead.set(url,p);};
function takeAhead(url:string){const p=ahead.get(url);if(p)ahead.delete(url);return p;}
/** The small files a build needs before it can place one pack (the list, the world's data, the snapshot: 0.7 MB), asked for while a slow phone still
 *  evaluates the code. Never rejects: whoever needs a file that failed asks for it himself. */
async function smallFilesAhead(m:IslandManifest,o:LoadOptions):Promise<void>{
 const x=m.textures;if(x&&typeof x.file==='string')void islandSideFile(x.file,x.bytes,x.fnv??'',o).catch(()=>{});/* the list of the pictures */
 try{const u=joinUrl(m.base,INDEX_FILE),io:LoadOptions={...o,retries:2,timeoutMs:30000,stallMs:8000,backoffMs:400},b=await fetchBytes(u,io);setAhead(u,Promise.resolve(b));
  const f=(JSON.parse(new TextDecoder().decode(b)) as {files?:Record<string,{file?:string;gzip?:number}>}).files??{};
  await Promise.all(['gameplay','chunks-meta','town',...(areaQ('pb_snap')==='0'?[]:['materials','handles','leftovers'])].map(k=>{const e=f[k];if(!e||typeof e.file!=='string')return null;
   const url=joinUrl(m.base,e.file),p=k==='gameplay'||k==='chunks-meta'||k==='town'||e.gzip===undefined?fetchBytes(url,io):throughCache(url,e.gzip,io);setAhead(url,p);return p.catch(()=>null);}));
 }catch{/* the loader asks itself */}}

/**
 * `/island/current.json` -> the folder of the current bake's packs for a look, e.g. `/island/comic-cfd82a5e55/packs/`.
 * current.json is the one mutable file (fetched no-cache); everything under the bake folder is immutable.
 */
/** ?shore=1 (shoreAll/gate.ts, not imported here): that island's own bake stands in the same pointer as '<look>@up'; none there = the device build. */
/* lib/newIsland.ts says it; its words again here, because this file is loaded alone */let NEW_ISLAND=false;try{NEW_ISLAND=process.env.NEXT_PUBLIC_NEW_ISLAND==='1';}catch{/* no process */}
const shorePage=()=>{try{return !!(globalThis as {__fiShore?:unknown}).__fiShore||(/[?&]shore=1(&|$)/.test(location.search)||NEW_ISLAND&&!/[?&]shore=0(&|$)/.test(location.search))&&!/[?&]lag=0(&|$)/.test(location.search);}catch{return false;}};
export async function resolveIslandBase(look:string,o:LoadOptions&{root?:string}={}):Promise<string>{
 if(!look.endsWith('@up')&&shorePage())return resolveIslandBase(look+'@up',o);const root=o.root??'/island/';let cur:Record<string,string>;
 /* stadium2-land (Dec 10 2026): with lag_stadium2 the switch-on island's own bake (scripts/bake-island.cjs FI_STADIUM2=1: pointer current-s2.json, packs shared in /island/p/); none there = PrebuiltUnavailable = the device build, as for any missing bake */
 /* s2t: lag_stadium2 asked for and the west numbers NOT handed over yet (title prefetch; = stadium2Gate stadium2On()). A missing switch-on
  * pointer / bake then gets the same answer as the loader's stadium2BakeGate: the switch is ignored, the default bake is the right one. */
 const G=globalThis as {__fiStadium2Land?:unknown;__fiStadium2Off?:boolean;__fiS2Ptr?:Promise<{ok:boolean;j:Record<string,string>|null}|null>};let s2t=false;try{const q=location.search;s2t=!G.__fiStadium2Land&&!G.__fiStadium2Off&&!/[?&](lag_stadium2|lag)=0(&|$)/.test(q);}catch{/* no page */}
 const ptr=G.__fiStadium2Land||s2t?'current-s2.json':'current.json',up=look.endsWith('@up'),off=()=>{if(up)throw new PrebuiltUnavailable('no-manifest','no bake for '+look);G.__fiStadium2Off=true;return resolveIslandBase(look,o);};
 /* SPEED-1: the pointer the page has read already (stadium2Land.s2Pointer) */const known=ptr==='current-s2.json'&&!o.fresh&&!o.root?await (G.__fiS2Ptr?.catch(()=>null)):null;
 try{cur=known?.ok&&known.j&&typeof known.j[look]==='string'?known.j:JSON.parse(new TextDecoder().decode(await fetchBytes(joinUrl(root,ptr),{...o,retries:o.retries??1},{cache:'no-cache'})));}
 catch(e){if(e instanceof PrebuiltUnavailable&&e.reason==='aborted')throw e;if(s2t)return off();throw new PrebuiltUnavailable('no-manifest','current.json');}
 if(!cur||typeof cur[look]!=='string'){if(s2t)return off();throw new PrebuiltUnavailable('no-manifest','no bake for '+look);}
 return joinUrl(root,cur[look]+'/packs/');
}

/** lastspot (lib/town/lastSpot.ts installs it on globalThis: this file stays import-free): the bake note + the title's resume decision. */
type StartHook={armed:()=>boolean;note:(bake:string)=>void;decide:(bake:string,urlsAt:(p:{x:number;z:number})=>string[]|null,has:((u:string)=>Promise<boolean>)|null)=>Promise<{x:number;z:number}|null>};
/** Fetches and checks the manifest. Throws PrebuiltUnavailable no-manifest / version-mismatch / aborted. */
export async function loadManifest(baseUrl:string,o:LoadOptions={}):Promise<IslandManifest>{
 let m:IslandManifest;
 const mu=joinUrl(baseUrl,MANIFEST_FILE);
 try{const raw=await takeAhead(mu)?.catch(()=>null)||await orOld(u=>fetchBytes(u,o),mu);if(o.keep)setAhead(mu,Promise.resolve(raw));m=JSON.parse(new TextDecoder().decode(raw));}
 catch(e){if(e instanceof PrebuiltUnavailable&&e.reason==='aborted')throw e;throw new PrebuiltUnavailable('no-manifest',String((e as Error)?.message??e));}
 if(!m||m.format!==ISLAND_FORMAT||!ISLAND_VERSIONS.includes(m.v)||!Array.isArray(m.packs))throw new PrebuiltUnavailable('version-mismatch',`${m?.format} v${m?.v}`);
 m.base=baseUrl.endsWith('/')?baseUrl:baseUrl+'/';
 // lastspot (Dec 7 2026, lib/town/lastSpot.ts): the title's resume decision, once per page, BEFORE the phase-1 view (so the title
 // prefetch, the warm build and Town all take the same start point). Not armed (no title, `from=` returns) = nothing happens.
 const hook=(globalThis as unknown as {__fiStartHook?:StartHook}).__fiStartHook;try{hook?.note(m.bakeId);}catch{/* a note only */}
 if(hook&&hook.armed()&&areaOn()&&m.layout==='areas'&&m.arrival&&!m.full&&areaViewFn){const whole=m,view=areaViewFn;let cP:Promise<CacheLike|null>|undefined;
  let start:{x:number;z:number}|null=null;try{start=await hook.decide(m.bakeId,p=>{const v=view(whole,p);return v===whole?null:v.packs.map(q=>joinUrl(whole.base,q.file));},
   typeof caches==='undefined'?null:async u=>{const c=await (cP??=openCache(cacheKey(whole)));if(!c)return false;try{return !!(await c.match(u));}catch{return false;}});}catch{start=null;}
  if(start)setAreaStart({x:start.x,z:start.z});}
 return areaManifestView(m);
}
// ---- area-load (P5b, Dec 1 2026): `pb_area` = island by area, near first (AREA-LOAD-HANDOFF.md). DEFAULT ON since Dec 2 2026 (on for
// everyone; owner tested everything-on on an iPhone XS on live; only the pre-built path reads a manifest, so the device-build path is
// untouched); `&pb_area=0` = off: the manifest is
// returned whole, exactly as before (all packs before frame 0). On: loadManifest returns the PHASE-1 view (arrival packs + global),
// so the title prefetch, choosePackPath, the water fill and the stream all price / fetch only the arrival set; `full` keeps the rest.
const areaQ=(k:string)=>{try{return new URLSearchParams((globalThis as unknown as {location?:{search?:string}}).location?.search??'').get(k);}catch{return null;}};
/** dl-area (`&lag_dlarea=1`, DARK, lib/town/dlArea.ts DL_PACK_LANES; read here: this module stays import-free): title prefetch lanes. */
export const dlPackLanes=()=>areaQ('lag')==='0'?1:packsFirst()?PACK_LANES:areaQ('lag_dlarea')==='1'?3:1;
/** SPEED-1 (`lag_packfirst`, on; = dlArea.ts packFirst): so many packs at once. One at a time used less than half of a 5 Mbit/s line (every request
 *  waits for the line's delay, then for a slow phone to put the file away). */
export const PACK_LANES=5;
const packsFirst=()=>areaQ('lag')!=='0'&&areaQ('lag_packfirst')!=='0';
export const areaOn=()=>{const l=(globalThis as unknown as {location?:{search?:unknown}}).location;if(!l||typeof l.search!=='string')return false;/* no page (server / Node sandboxes without a location): off */return areaQ('pb_area')!=='0';};
let areaStartAt:{x:number;z:number}|null=null;
/** Where the player will appear (tests / a caller that knows better); null = the default rule (areaStartPoint). */
export function setAreaStart(p:{x:number;z:number}|null){areaStartAt=p;}
/** The default spawn, or the island-return position (/play?from=arcade|konbini|museum|shop|resume renders the island at the position
 *  saved in sessionStorage 'fi2-arcade-departure-v1', lib/arcade/islandReturnPosition.ts). */
const SPAWN_POINT={x:103,z:-20};
export function areaStartPoint():{x:number;z:number}{
 if(areaStartAt)return areaStartAt;
 try{if(/^(arcade|konbini|museum|shop|resume)$/.test(areaQ('from')??'')){const v=JSON.parse(sessionStorage.getItem('fi2-arcade-departure-v1')??'null') as {x?:unknown;z?:unknown}|null;
  if(v&&typeof v.x==='number'&&typeof v.z==='number'&&Number.isFinite(v.x)&&Number.isFinite(v.z))return {x:v.x,z:v.z};}}catch{/* no storage */}
 return SPAWN_POINT;
}
/** The view maker (areaResidency.ts registers it at load: pickArrival + arrivalView from areaPacks.ts). */
let areaViewFn:((m:IslandManifest,at:{x:number;z:number})=>IslandManifest)|null=null;
export function setAreaView(f:typeof areaViewFn){areaViewFn=f;}
/** The phase-1 view of an areas manifest when `pb_area=1` (else `m` itself, also when the view maker is not loaded). */
export function areaManifestView(m:IslandManifest):IslandManifest{
 if(!areaOn()||m.layout!=='areas'||!m.arrival||m.full||!areaViewFn)return m;
 return areaViewFn(m,areaStartPoint());
}
/** area-load phase 2: ONE pack, fetched (Cache Storage first, joins a running request), unzipped and decoded in slices. Throws
 *  PrebuiltUnavailable like the stream; the caller retries with backoff (never a fallback). */
export async function fetchAreaPack(m:IslandManifest,id:string,o:LoadOptions&{caches?:CachesLike|null}={}):Promise<Pack>{
 const w=wholeManifest(m),p=w.packs.find(q=>q.id===id);if(!p)throw new PrebuiltUnavailable('integrity','no pack '+id);
 const cache=await openCache(cacheKey(w),o.caches);
 const gz=await packBytes(w,p,cache,{retries:1,timeoutMs:60000,stallMs:15000,backoffMs:500,...o},{priority:'low'} as RequestInit);
 // Cache Storage reads can finish after this island closes. Cancel only this reader before borrowing a buffer or checking the pack for corruption.
 aborted(o.signal);
 if(!areaPoolOn()){const buf=await gunzipExact(gz,p.raw,p.id);return {id:p.id,bytes:p.bytes,raw:p.raw,chunks:await decodePackSliced(buf,p.id)};}
 // churn fix (Dec 1 night): the decode buffer comes from a small pool and goes back when the caller is done (Pack.done)
 const into=poolTake(p.raw);let ok=false;
 try{const buf=await gunzipExact(gz,p.raw,p.id,into);const chunks=await decodePackSliced(buf,p.id,6,p.raw);ok=true;
  let back=false;return {id:p.id,bytes:p.bytes,raw:p.raw,chunks,done:()=>{if(!back){back=true;poolGive(into);}}};}
 /* Dec 22 2026: right length but broken inside: it must not stay in Cache Storage (every retry and every later visit read the same bytes) */
 finally{if(!ok){poolGive(into);try{await cache?.delete(joinUrl(w.base,p.file));}catch{/* cache broken */}}}
}
/** area-load decode buffer pool: at most POOL_MAX buffers (2 requests + 2 queued), sized up to a 512 KiB step; `&pb_area_pool=0` = off.
 *  Dec 26 2026: 20 s without a pack and the pool lets go of them (5.8 MB on a phone that stands or plays in one place). */
const POOL_MAX=4,POOL_STEP=512*1024,POOL_IDLE_MS=20000,pool:ArrayBuffer[]=[];let poolTimer:ReturnType<typeof setTimeout>|undefined;
export const areaPoolOn=()=>areaQ('pb_area_pool')!=='0';
export const areaPoolStats={taken:0,made:0,given:0};
function poolTake(raw:number):ArrayBuffer{areaPoolStats.taken++;let best=-1;for(let i=0;i<pool.length;i++)if(pool[i].byteLength>=raw&&(best<0||pool[i].byteLength<pool[best].byteLength))best=i;
 if(best>=0)return pool.splice(best,1)[0];areaPoolStats.made++;return new ArrayBuffer(Math.ceil(raw/POOL_STEP)*POOL_STEP);}
function poolGive(b:ArrayBuffer){areaPoolStats.given++;pool.push(b);if(pool.length>POOL_MAX){pool.sort((x,y)=>x.byteLength-y.byteLength);pool.shift();}
 armPoolRelease();}
function armPoolRelease(){
 clearTimeout(poolTimer);poolTimer=setTimeout(()=>{pool.length=0;scratch=poolTimer=undefined;},POOL_IDLE_MS);(poolTimer as unknown as {unref?:()=>void}).unref?.();/* node (tests) */}

/** prebuilt-4 (Dec 1 2026): the FNV hash of every compressed pack (~21 MB, ~0.4 s throttled) is skipped by default: the file names are
 *  content-hashed inside a bakeId folder, the length is still checked and gunzip's CRC-32 catches a corrupt body (-> 'integrity', the
 *  stream retries). `&pb_skiphash=0` checks the hash again (prebuilt-3). */
function packHashCheck():boolean{try{return new URLSearchParams((globalThis as unknown as {location?:{search?:string}}).location?.search??'').get('pb_skiphash')==='0';}catch{return false;}}
/** One pack's compressed bytes, Cache Storage first (read-through), with the integrity check; a bad file is refetched once. */
/** Pack downloads in flight by URL (a title prefetch and the stream join each other's instead of fetching a pack twice), and the
 *  packs already fetched this page (the prefetch skips them). */
type Shared={p:Promise<Uint8Array>;last:number;killed:boolean;abort:()=>void;retry:Set<(k:number,err:string)=>void>};
const prefetching=new Map<string,Shared>(),fetchedPacks=new Set<string>();
/** pb5 (Dec 1): compressed pack bytes that have arrived this page (network body chunks of ANY pack request, title prefetch included,
 *  plus Cache Storage hits). resilientPacks's no-progress guard watches it. */
let packBytesSeen=0;
export const packBytesArrived=()=>packBytesSeen;
/** flipfix (Dec 1): pack request errors this page (each failed try, network or HTTP; not our own aborts). resilientPacks tells a network
 *  that ERRORS FAST (every request refused: give up in ~2 s) from one that silently hangs (the no-progress / stall watchdogs). */
let packErrs=0;
export const packErrors=()=>packErrs;
/** pb5 (Dec 1, pb4 verify finding 2): wait for a pack request someone else started (the title prefetch) with OUR stall guard: no bytes
 *  on it for `o.stallMs` = it is aborted (its owner re-joins or refetches) and null is returned (the caller fetches it itself). Its
 *  retries are reported to our onRetry too. Null also when it fails or our signal fires. */
function joinShared(sh:Shared,o:LoadOptions):Promise<Uint8Array|null>{
 return new Promise(res=>{let done=false;const rf=o.onRetry?(k:number,e:string)=>o.onRetry!(k,e):null;if(rf)sh.retry.add(rf);
  const fin=(b:Uint8Array|null)=>{if(done)return;done=true;stop();if(rf)sh.retry.delete(rf);o.signal?.removeEventListener('abort',onAb);res(b);};
  const onAb=()=>fin(null);o.signal?.addEventListener('abort',onAb,{once:true});
  const stop=watchStall(o.stallMs,()=>sh.last,()=>{sh.killed=true;try{o.onRetry?.(1,'stall (shared request)');}catch{}sh.abort();fin(null);});
  sh.p.then(fin,()=>fin(null));});
}
async function packBytes(m:IslandManifest,p:PackEntry,cache:CacheLike|null,o:LoadOptions,init:RequestInit={},onHit?:()=>void,side=false):Promise<Uint8Array>{
 const url=joinUrl(m.base,p.file),ok=(b:Uint8Array)=>b.length===p.bytes&&(!packHashCheck()||fnv1a(b)===p.hash);
 // A title prefetch of this very pack still downloading: share its bytes instead of a second download (prebuilt-2, Nov 30).
 const pending=prefetching.get(url);if(pending&&!init.cache){const b=await joinShared(pending,o);if(b&&ok(b)){onHit?.();return b;}}
 if(cache){try{const hit=await cache.match(url);if(hit){const b=new Uint8Array(await hit.arrayBuffer());if(ok(b)){if(!side)packBytesSeen+=b.length;onHit?.();return b;}await cache.delete(url);}}catch{/* cache broken: network */}}
 aborted(o.signal);
 const ac=new AbortController(),fwd=()=>ac.abort();o.signal?.addEventListener('abort',fwd,{once:true});
 const rec:Shared={p:null as unknown as Promise<Uint8Array>,last:clock(),killed:false,abort:()=>ac.abort(),retry:new Set()};
 const o2:LoadOptions={...o,signal:ac.signal,onBytes:n=>{rec.last=clock();if(!side)packBytesSeen+=n;o.onBytes?.(n);},
  onRetry:(k,e)=>{rec.last=clock();if(!side&&!/abort/i.test(e))packErrs++;o.onRetry?.(k,e);for(const f of rec.retry)try{f(k,e);}catch{/* a joiner's beacon */}}};
 rec.p=(async()=>{let b=await fetchBytes(url,o2,init);
  if(!ok(b)){b=await fetchBytes(url,o2,{...init,cache:'reload'});if(!ok(b))throw new PrebuiltUnavailable('integrity',`${p.file}: ${b.length} bytes`);}return b;})();
 prefetching.set(url,rec);
 let b:Uint8Array;
 try{b=await rec.p;}
 catch(e){// a joiner's stall guard killed our request (not our own signal): join its new request, or fetch again
  if(rec.killed&&!o.signal?.aborted)return packBytes(m,p,cache,o,init,onHit,side);if(!side&&!o.signal?.aborted&&!(e instanceof PrebuiltUnavailable&&/HTTP 404/.test(e.detail)))packErrs++;/* flip-2: a 404 is a release, not an erroring network */throw e;}
 finally{o.signal?.removeEventListener('abort',fwd);if(prefetching.get(url)===rec)prefetching.delete(url);}
 if(!side)fetchedPacks.add(url);
 if(cache){try{await cache.put(url,new Response(b as BodyInit,{headers:{'content-type':'application/octet-stream'}}));}catch{/* quota / private mode */}}
 return b;
}
/** tex-load (Dec 1 2026, lib/town/islandTextures.ts): one immutable content-addressed side file of the island (a picture atlas, the
 *  pictures' manifest) with the PACKS' rules: a title download in flight is joined, Cache Storage (the shared `fi-island-p`) is read
 *  through, every try has a timeout that covers the body and a stall guard, bounded retries, a wrong length is refetched once. Its bytes
 *  and errors are NOT counted as pack progress / pack errors (resilientPacks' watchdogs stay about packs). */
export async function islandSideFile(file:string,bytes:number,hash:string,o:LoadOptions&{caches?:CachesLike|null}={}):Promise<Uint8Array>{
 const cache=await openCache('p',o.caches);
 return packBytes({base:'/'} as IslandManifest,{id:file,file,bytes,raw:bytes,hash,chunks:[],bounds:[0,0,0,0],dist:0},cache,{retries:2,timeoutMs:30000,stallMs:8000,backoffMs:400,...o},{priority:'low'} as RequestInit,undefined,true);
}
/** tex-load: side files in the shared cache (`/island/p/<sha16>.ktx2|.json`) that `live` no longer lists go (the pictures' own
 *  reachability pass; pruneIslandCaches leaves them to this). Never throws. */
export async function pruneIslandSideFiles(live:ReadonlySet<string>,cs?:CachesLike|null):Promise<number>{let n=0;
 try{const cache=await openCache('p',cs);if(!cache||!cache.keys)return 0;
  for(const r of await cache.keys()){let u=r.url;try{u=new URL(r.url,'http://x').pathname;}catch{/* relative */}if(SIDE_FILE.test(u)&&!live.has(u)){await cache.delete(r as Request);n++;}}}catch{/* private mode */}
 return n;}
export const SIDE_FILE=/^\/island\/p\/[0-9a-f]{16}\.(?:ktx2|rgbz|json)$/;

export type StreamOptions=LoadOptions&{
 /** pack ids in the order to load (default: the manifest's order = nearest the spawn first). Ids not listed are skipped. */ order?:string[];
 /** called for every chunk of a pack when the pack is handed out (before the iterator yields it). */ onChunk?:(c:PackChunk)=>void;
 /** compressed bytes done / total (for the loading fill). */ onProgress?:(loaded:number,total:number)=>void;
 /** parallel fetches (default 2). */ concurrency?:number;
 /** packs alive at once: fetching + decoded + handed out and not released (default 3; Infinity = hold everything). */ maxAlive?:number;
 caches?:CachesLike|null;
 /** packs-stable: the manifest the end-of-stream clean-up keeps (a stream of a SUBSET of the packs must pass the whole one). */pruneWith?:IslandManifest;
 /** pack-place (lag_packfast): gunzip + decode elsewhere (a worker); null = not available here, decode on this thread as before. */decode?:(gz:Uint8Array,raw:number,id:string)=>Promise<PackChunk[]|null>};
export type PackStream=AsyncIterable<Pack>&{
 /** the consumer is done with a pack (all its chunks uploaded and freed): lets the next pack be fetched. */ release(packId:string):void;
 /** packs alive now and the most ever alive at once; `inflight` = pack requests running now (0 = the stream waits for its consumer). */ stats():{alive:number;peakAlive:number;loaded:number;total:number;fromCache:number;inflight?:number};
 /** pb5: fail the stream now with `e` (the iterator throws it; no more packs are fetched). */ kill?(e:PrebuiltUnavailable):void};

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
    try{const cache=await (cachePromise??=openCache(cacheKey(m),o.caches));
     const gz=await packBytes(m,p,cache,o,{},()=>{fromCache++;});let chunks=o.decode?await o.decode(gz,p.raw,p.id):null;
     if(!chunks){const tg=clock();const buf=await gunzipExact(gz,p.raw,p.id);packSteps.gunzip+=clock()-tg;chunks=await decodePackSliced(buf,p.id);}else packSteps.worker++;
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
   void pruneIslandCaches(o.pruneWith??m,o.caches);
  }finally{o.signal?.removeEventListener('abort',onAbort);results.clear();if(!failed&&next<list.length)failed=new PrebuiltUnavailable('aborted','iterator closed');}
 };
 return {[Symbol.asyncIterator]:it,release(id:string){if(alive.delete(id))pump();},stats:()=>({alive:alive.size,peakAlive:peak,loaded,total,fromCache,inflight}),
  kill(e:PrebuiltUnavailable){failed??=e;ready();}};
}

/**
 * prebuilt-2 (Nov 30): a stream that survives a failed attempt. `open(order)` opens one attempt (order = the packs not yet delivered;
 * undefined the first time); when an attempt fails (fetch-failed after its per-pack retries, a stalled body, integrity), the next one
 * opens for the remaining packs after `delayMs * attempt`, up to `attempts` in all; then the last error is thrown (the caller falls
 * back). 'aborted' and 'decode-unsupported' are never retried. Only one attempt is open at a time (open() aborts the previous one).
 */
export function resilientPacks(m:IslandManifest,open:(order?:string[],mm?:IslandManifest)=>PackStream,o:{attempts?:number;
 /** packs-stable: a pack 404s (a new release deleted it mid-load): fetch the current manifest once; continue with it if every chunk
  *  still needed is byte-identical there (`ch`), else 'stale-bake' (the caller falls back; not counted as a device failure). */refresh?:()=>Promise<IslandManifest|null>;onSwap?:(bakeId:string,m:IslandManifest)=>void;delayMs?:number;signal?:AbortSignal;onRestart?:(attempt:number,reason:string,delivered:number)=>void;
 /** pb5 (Dec 1, pb4 verify finding 3): give up at once (no restarts) when NO pack byte (network or cache) has arrived this long after the
  *  stream opened. Progress decides, not attempts: a dead network used to take 3 attempts x 5 tries (~80 s) to fall back. */noProgressMs?:number;
 /** pb5: true = the device says it is offline (navigator.onLine false): give up at once if nothing has arrived. */offline?:()=>boolean;/** ms with no bytes before `offline` gives up (default PACKS_OFFLINE_GRACE_MS). */offlineGraceMs?:number;
 /** flipfix (Dec 1, verify F1 / F2): give up (no restarts) when no new pack byte and no new pack has arrived for this long AFTER some
  *  progress (a pack that stalls mid-stream, a connection that keeps resetting). Only time with a pack request running counts (a stream
  *  waiting for its consumer, maxAlive reached, is not stalled) and a blocked main thread (a gap of over 2 s) is not counted. */stallMs?:number;
 /** flipfix: no byte yet and this many request errors (refused / reset at once, not hung) = give up now (an "errors fast" network). */fastErrors?:number;
 /** flipfix: the whole stream's budget (network time, as stallMs counts it): past `maxMs` = give up; past `minMs`, give up when the
  *  measured rate cannot bring the remaining bytes in before `maxMs`. */budget?:{minMs:number;maxMs:number};
 /** flip-2 (verify W1): WALL-CLOCK ceiling: no pack progress for this long while the page is visible = give up, however the timer gaps
  *  were counted (a main thread blocked 2.2 s every 2.6 s kept every gap uncounted and held the fill to the 120 s cap). */wallMs?:number}={}):PackStream{
 const attempts=Math.max(1,o.attempts??3),done=new Set<string>(),got=new Set<string>();let cur:PackStream|null=null,tries=0,dead:PrebuiltUnavailable|null=null,mm=m,refreshed=false;
 const wake=new AbortController();
 const it=async function*():AsyncGenerator<Pack>{
  const n0=packBytesSeen,e0=packErrs;let from=clock(),tick=from,last=from,wall=from,net=0,seenB=n0,seenD=0,refreshing=false;
  const check=()=>{if(dead)return;const t=clock(),gap=t-tick;tick=t;
   // flip-2 (verify W1): a gap is excluded only while the page is HIDDEN (timers paused / throttled: not the network's time); a long gap
   // while visible (builder slices blocking the main thread) counts HALF (it used to count nothing: repeated 2.2 s blocks hid a stall)
   let hidden=false;try{hidden=typeof document!=='undefined'&&!!document.hidden;}catch{hidden=false;}
   const skip=hidden?gap:gap>2000?gap/2:0;if(skip){from+=skip;last+=skip;}if(hidden)wall+=gap;
   const busy=refreshing/* flip-2: a manifest refetch after a 404 is network time (stall + budget apply) */||!cur||(cur.stats().inflight??1)>0||done.size===0;if(busy)net+=gap-skip;else{last=t;wall=t;}// waiting for the consumer: not a stall
   if(packBytesSeen!==seenB||done.size!==seenD){seenB=packBytesSeen;seenD=done.size;last=t;wall=t;}
   const any=packBytesSeen!==n0||done.size>0;let why='';
   if(!any){const errs=packErrs-e0;
    if(o.offline?.()&&t-from>(o.offlineGraceMs??PACKS_OFFLINE_GRACE_MS))why='offline';/* Dec 3 2026: onLine can lie (a desktop Chrome online with onLine false): give up only after a grace with no bytes */
    else if(o.noProgressMs&&t-from>o.noProgressMs)why=`no-progress ${Math.round((t-from)/1000)}s`;
    else if(o.fastErrors&&errs>=o.fastErrors&&t-from>=1500)why=`no-progress errors ${errs}`;}
   else if(o.stallMs&&t-last>o.stallMs)why=`stalled ${Math.round((t-last)/1000)}s ${done.size}/${mm.packs.length}`;
   if(!why&&o.wallMs&&!hidden&&t-wall>o.wallMs)why=`no-progress wall ${Math.round((t-wall)/1000)}s ${done.size}/${mm.packs.length}`;
   if(!why&&o.budget&&any&&net>o.budget.minMs){const got=packBytesSeen-n0,rem=Math.max(0,mm.bytes-got),eta=got>0?rem/(got/net):Infinity;
    if(net>o.budget.maxMs||net+eta>o.budget.maxMs)why=`budget ${Math.round(net/1000)}s eta ${Number.isFinite(eta)?Math.round(eta/1000):'-'}s ${done.size}/${mm.packs.length}`;}
   if(why){dead=new PrebuiltUnavailable('fetch-failed',why);cur?.kill?.(dead);wake.abort();}};
  const wd=(o.noProgressMs||o.offline||o.stallMs||o.budget||o.fastErrors||o.wallMs)&&typeof setInterval==='function'?setInterval(check,250):null;
  const onAbort=()=>wake.abort();o.signal?.addEventListener('abort',onAbort,{once:true});
  try{
   for(;;){
    if(dead)throw dead;
    tries++;cur=open(tries===1?undefined:mm.packs.filter(p=>!done.has(p.id)&&p.chunks.some(k=>!got.has(k))).map(p=>p.id),mm===m?undefined:mm);
    try{for await(const pack of cur){done.add(pack.id);if(mm!==m)pack.chunks=pack.chunks.filter(c=>!got.has(c.key));for(const c of pack.chunks)got.add(c.key);yield pack;}return;}
    catch(e){if(dead)throw dead;const reason=e instanceof PrebuiltUnavailable?e.reason:'';
     if(!refreshed&&o.refresh&&reason==='fetch-failed'&&/HTTP 404/.test((e as PrebuiltUnavailable).detail)&&!o.signal?.aborted){refreshed=true;
      // flip-2: the refetch is bounded by the stream's own watchdogs (a death wakes it) as well as the refresh's own timeout
      refreshing=true;let n:IslandManifest|null=null;
      try{n=await Promise.race([o.refresh().catch(()=>null),new Promise<null>(r=>{if(wake.signal.aborted)r(null);else wake.signal.addEventListener('abort',()=>r(null),{once:true});})]);}finally{refreshing=false;}
      if(dead)throw dead;
      if(n&&n.bakeId!==mm.bakeId){const need=m.packs.flatMap(p=>p.chunks).filter(k=>!got.has(k));
       if(!need.every(k=>!!m.ch?.[k]&&n.ch?.[k]===m.ch[k]))throw new PrebuiltUnavailable('stale-bake',`${mm.bakeId} -> ${n.bakeId}`);
       mm=n;try{o.onSwap?.(n.bakeId,n);}catch{}tries--;continue;}}
     if(!reason||reason==='aborted'||reason==='decode-unsupported'||tries>=attempts||o.signal?.aborted)throw e;
     try{o.onRestart?.(tries+1,reason,done.size);}catch{}
     try{await sleep((o.delayMs??1000)*tries,wake.signal);}catch(e2){throw dead??e2;}}
   }
  }finally{if(wd)clearInterval(wd);o.signal?.removeEventListener('abort',onAbort);}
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
 if(pfMeter.running)return {cached,total,ok:false};
 // release-2 (FIRST-VISIT-BYTES-DEC1 finding A): abortPrefetch() stops the request in flight at once (a device build was chosen)
 const own=new AbortController(),outer=o.signal,fwd=()=>own.abort();if(outer?.aborted)own.abort();else outer?.addEventListener('abort',fwd,{once:true});pfAbort=own;
 // pb5: the same 15 s no-bytes guard as the stream (a stalled pack used to hold the prefetch, and a stream joining it, for 30 s)
 o={...o,signal:own.signal,stallMs:o.stallMs??15000};
 pfMeter.running=true;
 try{const m=await loadManifest(baseUrl,{...o,keep:packsFirst()});total=m.bytes;const cache=await openCache(cacheKey(m),o.caches);
  const small=packsFirst()?smallFilesAhead(m,o):null;
  // No Cache Storage (a plain-http LAN address, private mode): the body is still read whole, so the immutable pack lands in the
  // HTTP cache and the stream's fetch at Play is served from it (prebuilt-2, Nov 30).
  // dl-area (`&lag_dlarea=1`, DARK; lib/town/dlArea.ts): DL_PACK_LANES requests at once in the manifest's (nearest-first) order; the
  // meter then counts the lanes' BUSY WALL time (a union of the request intervals), so the measured throughput stays comparable with
  // the single lane's (summing three overlapping requests would read a third of the line and could flip choosePackPath to the device)
  // + night-fixes (Dec 6): each request's hidden time to first byte x (lanes-1)/lanes (a slow line read fast = packs chosen, +5 MB)
  const lanes=dlPackLanes();let busy=0,busyT0=0;
  const one=async(p:IslandManifest['packs'][number])=>{aborted(o.signal);/* flipfix (wait audit): the hold ends on release OR on our abort (a device build with no background prefetch never releases it) */
   if(pfGate){const sig=o.signal,g=pfGate;await new Promise<void>(r=>{void g.then(()=>r());sig?.addEventListener('abort',()=>r(),{once:true});});}aborted(o.signal);
   if(cache||!fetchedPacks.has(joinUrl(m.base,p.file))){const t=clock();let hit=false;
    if(lanes>1){if(!busy++)busyT0=t;let first=-1;const o3:LoadOptions={...o,onBytes:n=>{if(first<0)first=clock();o.onBytes?.(n);}};
     try{await packBytes(m,p,cache,o3,{priority:'low'} as RequestInit,()=>{hit=true;});}finally{if(!--busy)pfMeter.ms+=clock()-busyT0;}
     /* night-fixes (Dec 6, RC-18 Pixel slow line: the 3-lane meter read the line as fast and pb chose PACKS, +5 MB): the lanes hide each
        request's wait for its first byte (the RTT), which one lane pays in full; add the hidden part, (lanes-1)/lanes of each request's
        time to headers, so the speed choosePackPath sees is the single lane's */
     if(!hit){pfMeter.bytes+=p.bytes;if(first>=0)pfMeter.ms+=(first-t)*(lanes-1)/lanes;}}
    else{await packBytes(m,p,cache,o,{priority:'low'} as RequestInit,()=>{hit=true;});
    if(!hit){pfMeter.bytes+=p.bytes;pfMeter.ms+=clock()-t;}}}
   cached+=p.bytes;};
  if(lanes<=1)for(const p of m.packs)await one(p);
  else{let next=0;const lane=async(_:unknown,n:number)=>{if(n)await small;/* the first lane keeps the line full meanwhile */try{for(;;){const k=next++;if(k>=m.packs.length)return;await one(m.packs[k]);}}catch(e){own.abort();/* the other lanes stop too */throw e;}};await Promise.all(Array.from({length:lanes},lane));}
  void pruneIslandCaches(m,o.caches);return {cached,total,ok:true};
 }catch{return {cached,total,ok:false};}
 finally{pfMeter.running=false;outer?.removeEventListener('abort',fwd);if(pfAbort===own)pfAbort=null;}
}
let pfAbort:AbortController|null=null;
/** release-2: stop the title / background prefetch now, mid-request (the device build was chosen: no shared bandwidth). */
export function abortPrefetch(){pfAbort?.abort();}
/** pb5: what the title prefetch has downloaded over the network this page (bytes, ms spent on those requests) and whether it runs. */
const pfMeter={bytes:0,ms:0,running:false};
let pfGate:Promise<void>|null=null,pfOpen:(()=>void)|null=null;
/** pb5: pause the prefetch between packs (a device build chosen for a slow network must not share the bandwidth) / let it go on. */
export function holdPrefetch(){if(!pfGate)pfGate=new Promise<void>(r=>{pfOpen=r;});}
export function releasePrefetch(){const f=pfOpen;pfGate=null;pfOpen=null;f?.();}
export const prefetchMeter=()=>({...pfMeter});

/** pb5 (Dec 1): compressed bytes of this bake's packs already in Cache Storage (or fetched this page when there is none). Never throws. */
export async function cachedPackBytes(m:IslandManifest,cs?:CachesLike|null):Promise<number>{
 let n=0;try{const c=await openCache(cacheKey(m),cs);
  for(const p of m.packs){const u=joinUrl(m.base,p.file);let have=!c&&fetchedPacks.has(u);if(c){try{have=!!(await c.match(u));}catch{/* broken cache */}}if(have)n+=p.bytes;}}catch{/* none */}
 return n;
}

/**
 * pb5 (Dec 1, pb4 verify NOTE "slow first visit"): at Play, packs or the device build? On a slow first visit the 9.7 MB download costs
 * more than the pre-built path saves (Fast 4G, empty cache: 26.8 s vs 21.7 s). The pre-built path can afford PB_AFFORD_MS of download:
 * the device build's time minus the pre-built time with a warm cache (Chrome iPhone 13 4x CPU, measured Dec 1: see PB_AFFORD_MS).
 */
// Break-even, Chrome iPhone 13 4x CPU on localhost (pb4 verify Dec 1, 3 runs each, title prefetch done = warm): device build 21.3 /
// 21.5 / 21.5 s, pre-built 17.6 / 17.6 / 18.8 s -> 21.4 - 18.0 = 3.4 s. (WebKit: 16.9 - 10.6 = 6.3 s: Safari could afford more; the
// 4x Chrome figure is the conservative one.) Fast 4G check: empty cache 26.8 s vs warm 16.6 s = 10.2 s for 9.7 MB at 9 Mbps (8.6 s of
// pure download): the download barely overlaps the builders, so ETA = remaining bytes / throughput is compared with this straight.
export const PB_AFFORD_MS=3400;
/** at least this fraction of the bytes cached = packs, whatever the network. */
export const PB_MOSTLY_CACHED=0.8;
/** Network Information `downlink` under this (Mbps) = slow. Chrome caps `downlink` at 10: at the cap it says nothing, the measured
 *  prefetch throughput is used instead. */
export const PB_SLOW_DOWNLINK_MBPS=6,PB_DOWNLINK_CAP_MBPS=10;
/** the title prefetch's throughput is trusted from this many bytes on. */
export const PB_MIN_SAMPLE_BYTES=256*1024;
export type ConnInfo={effectiveType?:string;downlink?:number;saveData?:boolean;rtt?:number};
/** release-2: a memory-constrained device (prebuiltSignals.ts memoryWhy) takes the packs unless the download would take longer than this. */
export const PB_MEMORY_MAX_MS=45000;
/** area-load (`&pb_area=1`, `area: true` = the bytes are the ARRIVAL set): the device build is not picked for a slow downlink alone; the
 *  packs win while the arrival bytes download within this long (Dec 1, Chrome Pixel 4x CPU: Fast 4G arrival 5.4 MiB ~12.6 s of download
 *  -> control 41.9 s vs device 45.7 s; Slow 4G ~32 s -> 75.0 vs 44.1 s: break-even ~16 s of download, 15 s taken). */
export const PB_AREA_AFFORD_MS=15000;
/** P6 everyone (`pb_all`): what the ready-made island saves over building it on this chip, per step of chip slowness: the download it can afford.
 *  SPEED-1 (Dec 29 2026): measured again through real slow lines (docs/performance-guide.md "Packs or the phone's own build: the line is
 *  measured"); the page chooses before this module is here (lib/prebuiltPath.ts lineKnown), this is the same rule on the manifest's own bytes, for the
 *  loader. The same constants in both (this module stays import-free; tests/prebuilt-path.cjs pins them equal). */
export const PB_ALL_GAIN_MS=10000,PB_ALL_CPU_MIN=1,PB_ALL_CPU_MAX=8;
/** The small files a first visit needs besides the packs before its first picture (the world's data, the snapshot). */
export const PB_SMALL_BYTES=.72*1048576;
export const pbAllAffordMs=(cpu:number|null|undefined)=>PB_ALL_GAIN_MS*Math.min(PB_ALL_CPU_MAX,Math.max(PB_ALL_CPU_MIN,typeof cpu==='number'&&cpu>0&&isFinite(cpu)?cpu:PB_ALL_CPU_MIN));
export function choosePackPath(i:{total:number;cached:number;conn?:ConnInfo|null;meter?:{bytes:number;ms:number}|null;affordMs?:number;memory?:string|null;area?:boolean;all?:boolean;cpu?:number|null;/** what the line carries (Mbit/s, lib/prebuiltPath.ts lineMbps) */line?:number|null;/** how much longer than `affordMs` the rest may take (lineTurn) */turn?:number}):{packs:boolean;reason:string;sure:boolean}{
 const rem=Math.max(0,i.total-i.cached),afford=i.affordMs??(i.all?pbAllAffordMs(i.cpu):i.area?PB_AREA_AFFORD_MS:PB_AFFORD_MS),c=i.conn??null;
 if(!i.total||i.cached/i.total>=PB_MOSTLY_CACHED)return {packs:true,reason:'cached',sure:true};
 if(c?.saveData)return {packs:false,reason:'savedata',sure:true};
 const g=c?.effectiveType??'';if(/2g$/.test(g)||g==='3g'&&!i.all&&!i.memory)return {packs:false,reason:'ect-'+g,sure:true};
 const eta=(mbps:number)=>rem*8/(mbps*1000);// ms
 const mt0=i.meter,line=i.line??(mt0&&mt0.bytes>=PB_MIN_SAMPLE_BYTES&&mt0.ms>0?mt0.bytes*8/(mt0.ms*1000):0);
 // `pb_all`: the packs still to come + the small files, on what the line carries, against the time they save on this chip. Nothing measured = the
 // packs. 2g / Save-Data = the phone's own build. A phone with little memory (iPhone / iPad, deviceMemory <= 4, a crash or death mark) keeps the
 // memory rule below. SPEED-1 (Dec 29 2026): Chrome's own estimate has no say any more, the pictures are not waited for and not counted, and the
 // answer is final (`sure`): it was given on the title from the same line, so only a line that has collapsed since turns it round.
 if(i.all&&!i.memory){const tag=` cpu ${(afford/PB_ALL_GAIN_MS).toFixed(1)} a${(afford/1000).toFixed(1)}`;
  if(!(line>0))return {packs:true,reason:'nodata'+tag,sure:true};
  const e=eta(line)+PB_SMALL_BYTES*8/(line*1000);return {packs:e<=afford*(i.turn??1),reason:`eta ${(e/1000).toFixed(1)}s line ${line.toFixed(1)}`+tag,sure:true};}
 // MEMORY rule (release-2, Dec 1): the device build is what kills a 4 GB iPhone, so the packs win unless 2g / slow-2g or very slow
 if(i.memory){const why='memory '+i.memory;
  if(line>0){const e=eta(line),r=`eta ${(e/1000).toFixed(1)}s measured ${line.toFixed(1)}`;/* SPEED-1: the whole page's line when it is known: the packs' own meter read a fifth of it while the pictures ran beside them, and sent iPhones on 3 to 5 Mbit/s to the build that kills them */
   return e>PB_MEMORY_MAX_MS?{packs:false,reason:'very-slow '+r,sure:false}:{packs:true,reason:why+' '+r,sure:true};}
  const dl=c&&typeof c.downlink==='number'&&c.downlink>0?c.downlink:0;
  if(dl){const e=eta(dl),r=`eta ${(e/1000).toFixed(1)}s dl ${dl}`;return e>PB_MEMORY_MAX_MS?{packs:false,reason:'very-slow '+r,sure:true}:{packs:true,reason:why+' '+r,sure:true};}
  return {packs:true,reason:why,sure:true};}
 const dl=c&&typeof c.downlink==='number'&&c.downlink>0&&c.downlink<PB_DOWNLINK_CAP_MBPS?c.downlink:0;
 if(dl){if(dl<PB_SLOW_DOWNLINK_MBPS&&!i.area)return {packs:false,reason:`downlink ${dl}`,sure:true};const e=eta(dl),r=`eta ${(e/1000).toFixed(1)}s dl ${dl}`;return {packs:e<=afford,reason:r,sure:true};}
 if(line>0){const e=eta(line);return {packs:e<=afford,reason:`eta ${(e/1000).toFixed(1)}s measured ${line.toFixed(1)}`,sure:false};}
 return {packs:true,reason:'nodata',sure:false};
}
