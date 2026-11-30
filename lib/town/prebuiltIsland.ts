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
type Manifest={bakeId:string;look:string;chunks:Chunk[];bins:{file:string;bytes:number}[]};
let state:'off'|'idle'|'loading'|'ready'|'failed'|'mismatch'|null=null,manifest:Manifest|null=null,byIndex:Map<number,Chunk>|null=null;
let bins:(ArrayBuffer|null)[]=[],used=0;

/** `?prebuilt=1` on the comic look (the only baked look). Read once per page. */
export function prebuiltOn():boolean{
 if(state===null){let on=false;try{on=new URLSearchParams(urlSearch()).get('prebuilt')==='1'&&comicOn()&&typeof fetch==='function';}catch{on=false;}state=on?'idle':'off';}
 return state!=='off';
}
/** Starts the downloads (manifest, then the bins one after another). Safe to call more than once. */
export function startPrebuiltFetch(){
 if(!prebuiltOn()||state!=='idle')return;state='loading';
 void (async()=>{
  try{
   const cur=await (await fetch('/island/current.json',{cache:'no-cache'})).json() as Record<string,string>;const id=cur.comic;if(!id)throw new Error('no bake');
   const m=await (await fetch(`/island/${id}/manifest.json`)).json() as Manifest;manifest=m;byIndex=new Map(m.chunks.map(c=>[c.i,c]));bins=m.bins.map(()=>null);
   beacon('pb:manifest');
   for(let k=0;k<m.bins.length;k++){const r=await fetch(`/island/${id}/${m.bins[k].file}`);if(!r.ok)throw new Error('bin '+k);bins[k]=await r.arrayBuffer();beacon(`pb:bin ${k} ${(bins[k]!.byteLength/1048576).toFixed(1)}`);if(state!=='loading')return;}
   state='ready';
  }catch(e){if(state==='loading')state='failed';beacon('pb:failed');try{console.warn('[prebuilt] off:',e);}catch{}}
 })();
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
 if(!c||c.tag!==tag||c.count!==count){state='mismatch';beacon(`pb:mismatch ${i}`);try{console.warn('[prebuilt] mismatch at',i,tag,count,c&&c.tag,c&&c.count);}catch{}return null;}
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
