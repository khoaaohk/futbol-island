/**
 * pack-place (Dec 3 2026, lag_packfast; _recovery-nov20/PACK-PLACE-DEC3.md): a pack's gunzip + decode OFF the main thread.
 * In: {id, gz (ArrayBuffer, transferred), raw, pack}. Out: {id, chunks} with every array's buffer TRANSFERRED (the pack's decoded
 * buffer when the index / v1 views sit on it, and each new list the codec made), or {id, err:{reason, msg}}.
 * The very same functions as the main-thread path (islandPacks.ts gunzipExact + decodePack): same bytes out.
 */
import {gunzipExact,decodePack,PrebuiltUnavailable,packWeld,type PackChunk} from './islandPacks';import {decodeSmall} from './islandPackSmall';import {decodeV4} from './islandPackV4';

type In={id:number;gz:ArrayBuffer;raw:number;pack:string;/** WELD-1 (lag_weld): leave remapped chunks unexpanded (`w`) */w?:boolean;/** lag_vfmt: normals and colours in their compact form */v?:boolean};
const scope=self as unknown as {onmessage:((e:MessageEvent<In>)=>void)|null;postMessage(m:unknown,t?:Transferable[]):void};
packWeld.d4=decodeV4;
scope.onmessage=async(e)=>{const {id,gz,raw,pack}=e.data;packWeld.on=!!e.data.w;packWeld.v=e.data.v?decodeSmall:undefined;
 try{const buf=await gunzipExact(new Uint8Array(gz),raw,pack);const chunks:PackChunk[]=decodePack(buf,pack);
  const bufs=new Set<ArrayBuffer>();/* the pack's own buffer goes along only when a list looks into it (v3: the triangles; v4: nothing does) */
  for(const c of chunks){for(const k in c.attributes)bufs.add(c.attributes[k].array.buffer as ArrayBuffer);if(c.index)bufs.add(c.index.array.buffer as ArrayBuffer);if(c.w)bufs.add(c.w.buffer as ArrayBuffer);}
  scope.postMessage({id,chunks},[...bufs]);}
 catch(err){const reason=err instanceof PrebuiltUnavailable?err.reason:'integrity';scope.postMessage({id,err:{reason,msg:String((err as Error)?.message??err).slice(0,120)}});}
};
