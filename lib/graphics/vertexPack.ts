import * as T from 'three';
import {prebuiltPathPacks} from '../prebuiltPath';
/**
 * Compact vertex formats for the merged island chunks (Nov 30 2026, lane C of the memory job, audit/MEMLEDGER-NOV30.md item 1).
 * The chunks were stored all-Float32 (normal 41.7 / colour 40 / uv 27.8 MB on the GPU, the same again as CPU copies). Here the merge
 * writes them at the compact size from the start (no Float32 merged array is made for a packed attribute):
 *   normal -> Int16 normalized (error <= 1/65534 per component; the shader normalizes it again). A batch with a component outside
 *             [-1, 1] keeps Float32.
 *   colour -> Uint16 normalized when every value of the batch is inside [0, 1] (error <= 1/131070, far below one 8-bit level after
 *             lighting), else Float32 (the baked light lifts some tops above 1: never clamped).
 *   uv     -> half float when EVERY value of the batch survives the round trip exactly (zero-filled slots, simple weights), else
 *             Float32 (texture uv, far-fade feet in world metres, wind weights stay exact). A batch whose uv is all zeros and whose
 *             material samples no texture (and is no far-fade batch) drops the attribute; its material gets
 *             `defaultAttributeValues.uv=[0,0]` so three sets the generic attribute to 0 (the same value the zeros gave).
 * Positions and the index stay as mergeGeometries makes them. Switches (memOn): `mem_pack` normals + colours (default OFF, see
 * DEFAULT_ON), `mem_uv` the uv half float / drop (default on), `mem_direct` the direct merge in world.ts (default on).
 */
export type MemSwitch='pack'|'uv'|'free2'|'direct'|'kit';
/** Default per switch: `pack` (normals + colours) is OFF until the fishing backdrop reads normalized chunk attributes (lane B,
 *  fishingBackdrop.ts drops normalized colours / normals today); `&mem_pack=1` turns it on. The others are on unless `=0`. */
const DEFAULT_ON:Record<MemSwitch,boolean>={pack:false,uv:true,free2:true,direct:true,kit:true};// kit: shared primitives + direct rigid merge (Nov 30 lane C part 2)
const firstRead=new Map<MemSwitch,boolean|null>();
function searchNow():string{try{return typeof window==='undefined'||!window.location?'':String(window.location.search??'');}catch{return '';}}
/** `mem_<name>=0` off, `=1` on, else its default (the page's first read is kept). */
export function memOn(name:MemSwitch,q?:string):boolean{
 const v=q===undefined?(firstRead.has(name)?firstRead.get(name)!:readSwitch(name,searchNow())):readSwitch(name,q);
 if(q===undefined&&typeof window!=='undefined')firstRead.set(name,v);
 return v===null?prebuiltPathPacks():v;
}
/** prebuilt-3 merge (Nov 30): `kit` (pre-built line, not on the live line) defaults on only on the pre-built PATH (release-2:
 *  lib/prebuiltPath.ts prebuiltPathPacks, read live: decided at w:begin before any builder runs); else `&mem_kit=1`.
 *  null = "the path decides". */
function readSwitch(name:MemSwitch,q:string):boolean|null{try{const p=new URLSearchParams(q),v=p.get('mem_'+name);return v==='0'?false:v==='1'?true:name==='kit'?(p.get('prebuilt')==='0'?false:null):DEFAULT_ON[name];}catch{return name==='kit'?false:DEFAULT_ON[name];}}

export const packStats={direct:0,fallback:0,why:{} as Record<string,number>,batches:0,bytesFloat:0,bytesPacked:0,normal:{i16:0,f32:0},color:{u16:0,f32:0},uv:{f16:0,f32:0,dropped:0}};
const MAP_KEYS=['map','alphaMap','aoMap','lightMap','emissiveMap','bumpMap','normalMap','roughnessMap','metalnessMap','displacementMap','specularMap','clearcoatMap','sheenColorMap','transmissionMap','iridescenceMap','anisotropyMap','thicknessMap','specularIntensityMap','specularColorMap','envMap','matcap'] as const;
/** Does this material read a texture through uv (any map but envMap / matcap / gradientMap, which do not use uv)? */
export function samplesUv(material:T.Material):boolean{
 const m=material as unknown as Record<string,unknown>;
 for(const k of MAP_KEYS){if(k==='envMap'||k==='matcap')continue;if(m[k])return true;}
 return !!(material as T.ShaderMaterial).isShaderMaterial||!!(material as T.RawShaderMaterial).isRawShaderMaterial;
}
type Src=ArrayLike<number>;
const valuesOf=(a:T.BufferAttribute):Src=>{if(!a.normalized&&!(a as unknown as {isFloat16BufferAttribute?:boolean}).isFloat16BufferAttribute&&a.array instanceof Float32Array)return a.array;const n=a.count*a.itemSize,out=new Float32Array(n);for(let i=0;i<a.count;i++)for(let c=0;c<a.itemSize;c++)out[i*a.itemSize+c]=a.getComponent(i,c);return out;};
const f32=new Float32Array(1);
/** The half-float bits of v when it round-trips exactly, else -1. */
export function exactHalf(v:number):number{
 f32[0]=v;const x=f32[0];if(x===0)return Object.is(x,-0)?0x8000:0;if(!(Math.abs(x)<=65504))return -1;
 const h=T.DataUtils.toHalfFloat(x);return T.DataUtils.fromHalfFloat(h)===x?h:-1;
}
export const packNormal=(v:number)=>Math.round((v<-1?-1:v>1?1:v)*32767);
export const unpackNormal=(q:number)=>Math.max(q/32767,-1);
export const packUnit16=(v:number)=>Math.round((v<0?0:v>1?1:v)*65535);
export type PackPlan={normal:'i16'|'f32'|'none';color:'u16'|'f32'|'none';uv:'f16'|'drop'|'f32'|'none'};
/** The formats for one batch (every source must carry the same attribute set, as mergeGeometries requires). */
export function planPack(sources:readonly T.BufferGeometry[],o:{dropZeroUv:boolean}):PackPlan{
 const has=(k:string)=>sources.length>0&&sources.every(g=>{const a=g.getAttribute(k) as T.BufferAttribute|undefined;return !!a&&(a as unknown as {isInterleavedBufferAttribute?:boolean}).isInterleavedBufferAttribute!==true&&!(a as unknown as {isInstancedBufferAttribute?:boolean}).isInstancedBufferAttribute;});
 const scan=(k:string,ok:(v:number)=>boolean)=>{for(const g of sources){const v=valuesOf(g.getAttribute(k) as T.BufferAttribute);for(let i=0;i<v.length;i++)if(!ok(v[i]))return false;}return true;};
 const normal=!has('normal')||(sources[0].getAttribute('normal').itemSize!==3)?'none':scan('normal',v=>v>=-1&&v<=1)?'i16':'f32';
 const color=!has('color')||(sources[0].getAttribute('color').itemSize!==3&&sources[0].getAttribute('color').itemSize!==4)?'none':scan('color',v=>v>=0&&v<=1)?'u16':'f32';
 let uv:PackPlan['uv']='none';
 if(has('uv')&&sources[0].getAttribute('uv').itemSize===2){
  if(o.dropZeroUv&&scan('uv',v=>v===0&&!Object.is(v,-0)))uv='drop';else uv=scan('uv',v=>exactHalf(v)>=0)?'f16':'f32';
 }
 return {normal,color,uv};
}
/** mergeGeometries with the packed attributes written straight at their compact size (positions, index and anything else: as merge). */
export function mergePacked(sources:T.BufferGeometry[],merge:(g:T.BufferGeometry[])=>T.BufferGeometry|null,o:{dropZeroUv:boolean;material?:T.Material;nc?:boolean;uv?:boolean}):T.BufferGeometry|null{
 const plan=planPack(sources,o);if(o.nc===false){plan.normal=plan.normal==='i16'?'f32':plan.normal;plan.color=plan.color==='u16'?'f32':plan.color;}if(o.uv===false&&(plan.uv==='f16'||plan.uv==='drop'))plan.uv='f32';
 const packed:{name:string;kind:'i16'|'u16'|'f16'|'drop';list:T.BufferAttribute[]}[]=[];
 if(plan.normal==='i16')packed.push({name:'normal',kind:'i16',list:[]});
 if(plan.color==='u16')packed.push({name:'color',kind:'u16',list:[]});
 if(plan.uv==='f16'||plan.uv==='drop')packed.push({name:'uv',kind:plan.uv,list:[]});
 for(const p of packed)for(const g of sources){p.list.push(g.getAttribute(p.name) as T.BufferAttribute);g.deleteAttribute(p.name);}
 let merged:T.BufferGeometry|null=null;
 try{merged=merge(sources);}finally{for(const p of packed)sources.forEach((g,i)=>g.setAttribute(p.name,p.list[i]));}
 if(!merged)return null;
 packStats.batches++;
 for(const p of packed){
  const item=p.list[0].itemSize;let n=0;for(const a of p.list)n+=a.count;
  packStats.bytesFloat+=n*item*4;
  if(p.kind==='drop'){packStats.uv.dropped++;
   if(o.material){const m=o.material as T.Material&{defaultAttributeValues?:Record<string,number[]>};m.defaultAttributeValues??={};m.defaultAttributeValues.uv??=[0,0];}
   continue;}
  const out=p.kind==='i16'?new Int16Array(n*item):new Uint16Array(n*item);let w=0;
  for(const a of p.list){const v=valuesOf(a);
   if(p.kind==='i16')for(let i=0;i<v.length;i++)out[w++]=packNormal(v[i]);
   else if(p.kind==='u16')for(let i=0;i<v.length;i++)out[w++]=packUnit16(v[i]);
   else for(let i=0;i<v.length;i++)out[w++]=exactHalf(v[i]);}
  const attr=p.kind==='f16'?new T.Float16BufferAttribute(out as Uint16Array,item):new T.BufferAttribute(out,item,true);
  merged.setAttribute(p.name,attr);packStats.bytesPacked+=out.byteLength;
 }
 packStats.normal[plan.normal==='i16'?'i16':'f32']+=plan.normal==='none'?0:1;
 packStats.color[plan.color==='u16'?'u16':'f32']+=plan.color==='none'?0:1;
 if(plan.uv==='f16')packStats.uv.f16++;else if(plan.uv==='f32')packStats.uv.f32++;
 return merged;
}
/** Float scale for reading a chunk attribute's raw array (1 for float arrays; 1/max for normalized integers). */
export function attributeScale(a:T.BufferAttribute):number{
 if(!a.normalized)return 1;const arr=a.array;
 return arr instanceof Int16Array?1/32767:arr instanceof Uint16Array?1/65535:arr instanceof Int8Array?1/127:arr instanceof Uint8Array?1/255:1;
}
/**
 * One merged attribute from its Float32 values (a reused scratch: never kept), in the formats above: normal Int16n when every component
 * is inside [-1, 1]; colour Uint16n when every value is inside [0, 1]; uv dropped (all zeros, allowed) / half float (exact) / Float32.
 * pack=false: a Float32 copy (today's format). Returns null when the uv is dropped.
 */
export function packValues(kind:'normal'|'color'|'uv',values:Float32Array,item:number,o:{pack:boolean;dropZeroUv:boolean;material?:T.Material}):T.BufferAttribute|null{
 const n=values.length;packStats.bytesFloat+=n*4;
 const float=()=>{packStats.bytesPacked+=n*4;return new T.BufferAttribute(values.slice(),item);};
 if(!o.pack)return float();
 let ok=true;
 if(kind==='normal'){for(let i=0;i<n;i++){const v=values[i];if(!(v>=-1&&v<=1)){ok=false;break;}}
  if(!ok){packStats.normal.f32++;return float();}
  const out=new Int16Array(n);for(let i=0;i<n;i++)out[i]=packNormal(values[i]);packStats.normal.i16++;packStats.bytesPacked+=out.byteLength;return new T.BufferAttribute(out,item,true);}
 if(kind==='color'){for(let i=0;i<n;i++){const v=values[i];if(!(v>=0&&v<=1)){ok=false;break;}}
  if(!ok){packStats.color.f32++;return float();}
  const out=new Uint16Array(n);for(let i=0;i<n;i++)out[i]=packUnit16(values[i]);packStats.color.u16++;packStats.bytesPacked+=out.byteLength;return new T.BufferAttribute(out,item,true);}
 if(o.dropZeroUv){let zero=true;for(let i=0;i<n;i++)if(values[i]!==0||Object.is(values[i],-0)){zero=false;break;}
  if(zero){packStats.uv.dropped++;if(o.material){const m=o.material as T.Material&{defaultAttributeValues?:Record<string,number[]>};m.defaultAttributeValues??={};m.defaultAttributeValues.uv??=[0,0];}return null;}}
 const out=new Uint16Array(n);for(let i=0;i<n;i++){const h=exactHalf(values[i]);if(h<0){ok=false;break;}out[i]=h;}
 if(!ok){packStats.uv.f32++;return float();}
 packStats.uv.f16++;packStats.bytesPacked+=n*2;return new T.Float16BufferAttribute(out,item);
}
