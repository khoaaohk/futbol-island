import * as T from 'three';
import {rtJobs,rtFlipInto,rtDownsample,rtMipSizes,RT_MIN_PX} from './roomTex';
import type {RsStrip} from './roomSlice';
/**
 * roomtex (Dec 6 2026; only with `&lag_roomslice=1`): a room's big canvas texture uploaded in strips (lib/rooms/roomTex.ts says why).
 * A DataTexture with the SAME sampling (colour space, filters, wraps, anisotropy) and its full mip chain is allocated (texStorage2D,
 * nothing uploaded: source.dataReady=false), takes the canvas texture's place in the room's materials (`swap`), then each strip is one
 * `renderer.copyTextureToTexture` (texSubImage2D from bytes: no canvas readback in the GPU process, no flip / unpremultiply there, no
 * generateMipmap). Null = not a big plain RGBA canvas texture (uploaded as before).
 */
export function canvasTexStrips(renderer:T.WebGLRenderer,src:T.Texture,swap:(dst:T.Texture)=>void):RsStrip[]|null{
 const img=src.image as HTMLCanvasElement|null;
 if(!img||typeof (img as {getContext?:unknown}).getContext!=='function'||!(img.width>0&&img.height>0)||img.width*img.height<RT_MIN_PX)return null;
 if(!src.flipY||src.premultiplyAlpha||src.format!==T.RGBAFormat||src.type!==T.UnsignedByteType||(src.mipmaps?.length??0)>0||typeof renderer.copyTextureToTexture!=='function')return null;
 let ctx:CanvasRenderingContext2D|null=null;try{ctx=img.getContext('2d',{willReadFrequently:true});}catch{ctx=null;}if(!ctx)return null;
 const w=img.width,h=img.height,mipped=src.generateMipmaps&&src.minFilter!==T.NearestFilter&&src.minFilter!==T.LinearFilter;
 const sizes=mipped?rtMipSizes(w,h):[{w,h}],data=sizes.map(s=>new Uint8Array(s.w*s.h*4));
 const dst=new T.DataTexture(data[0],w,h,T.RGBAFormat,T.UnsignedByteType);
 dst.mipmaps=sizes.map((s,i)=>({data:data[i],width:s.w,height:s.h})) as unknown as T.DataTexture['mipmaps'];
 dst.name=src.name;dst.colorSpace=src.colorSpace;dst.anisotropy=src.anisotropy;dst.wrapS=src.wrapS;dst.wrapT=src.wrapT;dst.magFilter=src.magFilter;dst.minFilter=src.minFilter;
 dst.offset.copy(src.offset);dst.repeat.copy(src.repeat);dst.center.copy(src.center);dst.rotation=src.rotation;dst.matrixAutoUpdate=src.matrixAutoUpdate;dst.matrix.copy(src.matrix);
 dst.flipY=false;dst.premultiplyAlpha=false;dst.unpackAlignment=4;dst.generateMipmaps=false;dst.source.dataReady=false;dst.needsUpdate=true;
 const srgb=src.colorSpace===T.SRGBColorSpace,pos=new T.Vector2();let dead=false,started=false;
 const put=(level:number,y0:number,y1:number)=>{const s=sizes[level],rb=s.w*4,strip=new T.DataTexture(data[level].subarray(y0*rb,y1*rb),s.w,y1-y0,T.RGBAFormat,T.UnsignedByteType);
  pos.set(0,y0);renderer.copyTextureToTexture(strip,dst,null,pos,level);};
 return rtJobs(w,h,sizes.length).map((jobs,i,all)=>({px:jobs.reduce((a,j)=>a+sizes[j.level].w*(j.y1-j.y0),0),kind:jobs.some(j=>j.level===0)?'t' as const:'m' as const/* roomslice3 beacon */,run(){
  if(dead)return;
  try{
   if(!started){started=true;renderer.initTexture(dst);/* storage only (dataReady=false) */swap(dst);}
   for(const j of jobs){const s=sizes[j.level];
    if(j.level===0){const c0=h-j.y1,rows=j.y1-j.y0,id=ctx!.getImageData(0,c0,w,rows);rtFlipInto(id.data,w,rows,c0,h,data[0]);}
    else rtDownsample(data[j.level-1],sizes[j.level-1].w,sizes[j.level-1].h,data[j.level],s.w,j.y0,j.y1,srgb);
    put(j.level,j.y0,j.y1);}
   if(i===all.length-1){dst.source.dataReady=true;/* a context restore re-uploads from the bytes */try{img.width=img.height=0;}catch{/* all uploaded: the canvas' 4 MB freed */}}
  }catch{dead=true;/* the rest do nothing; the canvas texture goes back (uploaded by the warm draw, as without roomtex) */if(started)try{swap(src);dst.dispose();}catch{/* none */}}}}));
}
