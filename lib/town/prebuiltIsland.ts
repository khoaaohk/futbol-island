import * as T from 'three';
import {comicOn,urlSearch} from '../graphics/comicLook';
import {beacon} from '../loadBeacon';

/**
 * Prebuilt island SPIKE (Nov 30 2026, `?prebuilt=1`, default off). The island's final merged chunk geometries are baked in Node
 * (scripts/bake-island.cjs -> public/island/<bakeId>/manifest.json + g<k>.bin) and fetched here, so lib/town/world.ts's chunk-merge
 * step takes each chunk's geometry from the bake (typed-array VIEWS into the fetched bins: no copy, no merge) instead of writing it
 * on the device. Every batch is still keyed and checked (tag + vertex count) against the bake; any mismatch turns the bake off for
 * the rest of the load and the normal merge runs. Materials, draw-range hooks, userData and everything else are the build's own.
 */
type Attr={t:string;s:number;n?:boolean;bin:number;off:number;len:number};
type Chunk={i:number;tag:string;count:number;attrs:Record<string,Attr>;index:{t:string;bin:number;off:number;len:number}|null};
type Manifest={bakeId:string;look:string;chunks:Chunk[];bins:{file:string;bytes:number}[];data?:Record<string,unknown[]>};
let state:'off'|'idle'|'loading'|'ready'|'failed'|'mismatch'|null=null,manifest:Manifest|null=null,byIndex:Map<number,Chunk>|null=null;
let bins:(ArrayBuffer|null)[]=[],used=0,countDiffs=0;
export const prebuiltCountDiffs=()=>countDiffs;

/** `?prebuilt=1` on the comic look (the only baked look). Read once per page. */
export function prebuiltOn():boolean{
 if(state===null){let on=false;try{on=new URLSearchParams(urlSearch()).get('prebuilt')==='1'&&comicOn()&&typeof fetch==='function';}catch{on=false;}state=on?'idle':'off';}
 return state!=='off';
}
let mState:'idle'|'loading'|'ready'|'failed'='idle',bakeId='';
/** Step 1 (w:begin): the manifest only (0.5 MB). Image mode starts only once it is here. */
export function startPrebuiltManifest(){
 if(!prebuiltOn()||mState!=='idle')return;mState='loading';
 void (async()=>{
  try{
   const cur=await (await fetch('/island/current.json',{cache:'no-cache'})).json() as Record<string,string>;const id=cur.comic;if(!id)throw new Error('no bake');
   const m=await (await fetch(`/island/${id}/manifest.json`)).json() as Manifest;manifest=m;bakeId=id;byIndex=new Map(m.chunks.map(c=>[c.i,c]));bins=m.bins.map(()=>null);
   mState='ready';beacon('pb:manifest');
  }catch(e){mState='failed';beacon('pb:failed manifest');try{console.warn('[prebuilt] off:',e);}catch{}}
 })();
}
export const prebuiltManifestWaiting=()=>mState==='loading';
export const prebuiltManifestReady=()=>mState==='ready';
/** Step 2 (w:batch-prep, after the builders): the bins one after another, each retried 4 times. Safe to call more than once. */
export function startPrebuiltFetch(){
 if(!prebuiltOn()||state!=='idle')return;
 if(mState!=='ready'){state='failed';return;}
 state='loading';const m=manifest!;
 void (async()=>{
  try{
   for(let k=0;k<m.bins.length;k++){let buf:ArrayBuffer|null=null;
    for(let t=0;t<4&&!buf;t++){try{const r=await fetch(`/island/${bakeId}/${m.bins[k].file}`);if(r.ok)buf=await r.arrayBuffer();}catch{}if(!buf)await new Promise(res=>setTimeout(res,500*(t+1)));}
    if(!buf)throw new Error('bin '+k);bins[k]=buf;beacon(`pb:bin ${k} ${(buf.byteLength/1048576).toFixed(1)}`);if(state!=='loading')return;}
   state='ready';
  }catch(e){if(state==='loading')state='failed';beacon('pb:failed');try{console.warn('[prebuilt] off:',e);}catch{}}
 })();
}
/**
 * Image mode: frees a geometry's arrays (bounding box / sphere computed first; counts, types and item sizes kept, so the batching
 * pass still keys and counts the piece). Returns the bytes freed. Node poison test (tests/prebuilt-image.cjs): `globalThis.
 * __imgPoison` makes the freed arrays throw on any element read, so a builder or handle that still reads them is caught.
 */
export function freeGeometryArrays(g:T.BufferGeometry):number{
 if(!g.boundingBox)g.computeBoundingBox();if(!g.boundingSphere)g.computeBoundingSphere();
 let bytes=0;const poison=(globalThis as unknown as {__imgPoison?:(a:ArrayLike<number>,name:string)=>ArrayLike<number>}).__imgPoison;
 const free=(a:T.BufferAttribute|null|undefined,name:string)=>{if(!a||!(a as T.BufferAttribute).isBufferAttribute||!a.array||!a.array.length)return;bytes+=a.array.byteLength;
  const empty=new (a.array.constructor as new(n:number)=>T.TypedArray)(0);(a as {array:T.TypedArray}).array=(poison?poison(empty,name+' '+(g.name||g.type)):empty) as T.TypedArray;};
 for(const k in g.attributes)free(g.attributes[k] as T.BufferAttribute,k);free(g.index,'index');
 g.userData.imgFreed=true;return bytes;
}
/** True while the chunk geometries are still downloading (the sliced build waits; a one-go build does not). */
export function prebuiltWaiting():boolean{return state==='loading';}
const VIEW:Record<string,(b:ArrayBuffer,o:number,n:number)=>ArrayLike<number>>={f32:(b,o,n)=>new Float32Array(b,o,n),f16:(b,o,n)=>new Uint16Array(b,o,n),u16:(b,o,n)=>new Uint16Array(b,o,n),
 u32:(b,o,n)=>new Uint32Array(b,o,n),i16:(b,o,n)=>new Int16Array(b,o,n),u8:(b,o,n)=>new Uint8Array(b,o,n),i8:(b,o,n)=>new Int8Array(b,o,n),i32:(b,o,n)=>new Int32Array(b,o,n)};
/**
 * The baked geometry for merge number `i` whose key without the material uuid is `tag` and whose vertex total is `count`, or null
 * (not baked, not ready, or a mismatch: then the bake is off for the rest of this load).
 */
export function prebuiltGeometry(i:number,tag:string,count:number,material:T.Material):T.BufferGeometry|null{
 if(state!=='ready'||!byIndex)return null;const c=byIndex.get(i);
 // SPIKE: same batch (tag) but another vertex total = a piece built differently on this device than in Node (Chrome: two comicRoads
 // `place` pieces at x 51.9 in chunk 1:0 are missing, root cause open): the baked chunk is used anyway (its pieces were freed).
 if(c&&c.tag===tag&&c.count!==count){countDiffs++;beacon(`pb:count ${i} ${count}/${c.count}`);try{console.warn('[prebuilt] count differs at',i,tag,count,c.count);}catch{}}
 else if(!c||c.tag!==tag){state='mismatch';beacon(`pb:mismatch ${i}`);try{console.warn('[prebuilt] mismatch at',i,tag,count,c&&c.tag,c&&c.count);}catch{}return null;}
 const g=new T.BufferGeometry();
 for(const name in c.attrs){const a=c.attrs[name],arr=VIEW[a.t](bins[a.bin]!,a.off,a.len) as unknown as T.TypedArray;const attr=new T.BufferAttribute(arr,a.s,!!a.n);
  if(a.t==='f16')(attr as T.BufferAttribute&{isFloat16BufferAttribute:boolean}).isFloat16BufferAttribute=true;// view kept (T.Float16BufferAttribute would copy)
  g.setAttribute(name,attr);}
 if(c.index)g.setIndex(new T.BufferAttribute(VIEW[c.index.t](bins[c.index.bin]!,c.index.off,c.index.len) as unknown as T.TypedArray,1));
 // the uv the bake dropped (all zero, no texture): the same generic-attribute default the packer sets (vertexPack.ts)
 if(!c.attrs.uv){const m=material as T.Material&{defaultAttributeValues?:Record<string,number[]>};m.defaultAttributeValues??={};m.defaultAttributeValues.uv??=[0,0];}
 if(++used%100===0)beacon(`pb:chunk ${used}`);
 return g;
}
/** End of the merge pass: drop this module's references to the bins (the geometries' views keep what they still need). */
export function prebuiltDone(){if(state==='ready'){beacon(`pb:done ${used}`);}bins=[];byIndex=null;manifest=null;}
export function prebuiltState(){return state;}
/** Gameplay data the image mode does not compute on the device (the bake's world.roofObstacles / world.canopies). */
export function prebuiltData():{roofObstacles:unknown[];canopies:unknown[]}|null{const d=manifest?.data;return d&&d.roofObstacles&&d.canopies?{roofObstacles:d.roofObstacles,canopies:d.canopies}:null;}
