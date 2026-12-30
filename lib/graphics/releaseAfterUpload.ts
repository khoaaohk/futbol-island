import type * as T from 'three';
/**
 * Release the CPU source of a texture once the GPU has it (Nov 30 2026, lane A of the memory job; ledger
 * .claude/worktrees/_recovery-nov20/comic-look/audit/MEMLEDGER-NOV30.md section 1: 46 MB of canvases / arrays stayed alive behind
 * textures that were uploaded once and never changed). The picture is the GPU copy; three only reads the source again when the
 * texture is flagged for update, when it is disposed and drawn again, or after a lost WebGL context.
 *
 * releaseAfterUpload(texture) chains texture.onUpdate (three calls it right after the upload and after generateMipmap, so the mip
 * chain is already on the GPU). There:
 *  - a canvas source is first shrunk to an 8x8 thumbnail (drawImage(src,0,0,8,8): the exact pixels the fishing backdrop's
 *    textureAverage reads, so its colours stay identical), then the canvas is set to 1x1 (frees its backing store at once, even if
 *    something else still holds the element);
 *  - a typed-array source (DataTexture) loses its array;
 *  - the texture's source becomes a stub that keeps width / height (and depth) and says `complete: false`, which three's
 *    setTexture2D treats as "not ready": a later upload attempt (dispose then draw, a restored context) warns and draws nothing,
 *    it never throws;
 *  - `needsUpdate = true` on the texture or its source is dropped (counted; one console warning in development): the GPU copy
 *    stays, so a missed writer draws the old picture, never a blank one.
 * texture.dispose() works as before (three deletes the GL texture; nothing here listens).
 * Only for textures drawn in ONE WebGL context (the island's renderer): a second renderer would find the stub.
 * After a lost WebGL context three cannot re-upload these: Town treats a released texture like freed geometry (texturesReleasedAny()
 * next to geometryCopies' freedAny()) and takes the resume path instead of waiting for a restore.
 * Switch: `&mem_tex=0` keeps every source (today's behaviour). Default ON on every device. The page's first read is kept.
 */
export const textureReleaseStats={released:0,bytes:0,blockedUpdates:0,warned:0};
const released=new WeakSet<object>(),managed=new WeakSet<object>();
/** True for a texture handed to releaseAfterUpload while mem_tex is on (lib/graphics/canvasRelease.ts leaves it to this file). */
export const isReleaseManaged=(t:unknown)=>!!t&&managed.has(t as object);
const THUMB=8;
let first:boolean|undefined;
function search():string{try{if(typeof window==='undefined'||!window.location)return '';const s=window.location.search;return typeof s==='string'?s:'';}catch{return '';}}
function read(q:string):boolean{try{return new URLSearchParams(q).get('mem_tex')!=='0';}catch{return true;}}
/** On unless `mem_tex=0` (in `q`, or the page's query: first read kept). */
export function textureReleaseEnabled(q?:string):boolean{
 if(q!==undefined)return read(q);
 if(first!==undefined)return first;const v=read(search());if(typeof window!=='undefined')first=v;return v;
}
export const texturesReleasedAny=()=>textureReleaseStats.released>0;
export const isTextureReleased=(t:unknown)=>!!t&&released.has(t as object);
const dev=()=>{try{return typeof process!=='undefined'&&process.env.NODE_ENV!=='production';}catch{return false;}};
type CanvasLike={width:number;height:number;getContext:(id:string)=>unknown};
type DataLike={width:number;height:number;depth?:number;data:ArrayBufferView|null};
const isCanvas=(x:unknown):x is CanvasLike=>!!x&&typeof (x as CanvasLike).getContext==='function'&&typeof (x as CanvasLike).width==='number';
const isData=(x:unknown):x is DataLike=>!!x&&ArrayBuffer.isView((x as DataLike).data);
function thumbnail(src:CanvasLike):object|null{
 try{let c:CanvasLike|null=null;
  if(typeof document!=='undefined')c=document.createElement('canvas') as unknown as CanvasLike;
  else if(typeof OffscreenCanvas!=='undefined')c=new OffscreenCanvas(THUMB,THUMB) as unknown as CanvasLike;
  if(!c)return null;c.width=c.height=THUMB;const x=c.getContext('2d') as CanvasRenderingContext2D|null;if(!x)return null;
  x.drawImage(src as unknown as CanvasImageSource,0,0,THUMB,THUMB);return c;
 }catch{return null;}
}
function blockUpdates(target:object,label:string){
 Object.defineProperty(target,'needsUpdate',{configurable:true,get:()=>false,set:(v:boolean)=>{if(!v)return;textureReleaseStats.blockedUpdates++;
  if(dev()&&textureReleaseStats.warned++<4)console.warn(`releaseAfterUpload: needsUpdate on a released texture (${label}) was dropped: its source is gone; the GPU copy stays.`);}});
}
/** Free the texture's source now (it must already be on the GPU). Exported for tests; the game calls releaseAfterUpload. */
export function releaseSource(texture:T.Texture):boolean{
 if(released.has(texture))return false;
 const t=texture as T.Texture&{isRenderTargetTexture?:boolean;isVideoTexture?:boolean;isCompressedTexture?:boolean};
 if(t.isRenderTargetTexture||t.isVideoTexture)return false;
 // tex-load (Dec 1 2026): a baked picture (lib/town/islandTextures.ts) is a CompressedTexture with no canvas: its transcoded mip
 // levels are the CPU copy. They are emptied in place (the clones of one atlas share these level objects and its GPU texture, so the
 // first upload frees them for all); the image keeps its size and stays `complete` (the other clones bind the shared GL texture).
 if(t.isCompressedTexture){let bytes=0;for(const m of (t.mipmaps??[]) as {data?:ArrayBufferView}[]){if(m&&m.data){bytes+=m.data.byteLength;m.data=new Uint8Array(0);}}
  if(!bytes)return false;released.add(t);textureReleaseStats.released++;textureReleaseStats.bytes+=bytes;return true;}
 const src=t.source,img=src.data as unknown;let stub:object|null=null,bytes=0;
 if(isCanvas(img)){const w=img.width,h=img.height;bytes=w*h*4;
  stub=thumbnail(img)??{};try{img.width=1;img.height=1;}catch{/* a transferred canvas */}
  Object.defineProperties(stub,{width:{value:w,configurable:true},height:{value:h,configurable:true},complete:{value:false,configurable:true},released:{value:true}});
 }else if(isData(img)){bytes=img.data!.byteLength;stub={width:img.width,height:img.height,depth:img.depth,data:null,complete:false,released:true};}
 else return false;
 src.data=stub;if(Array.isArray(t.mipmaps)&&t.mipmaps.length)t.mipmaps=[];
 blockUpdates(t,t.name||'');blockUpdates(src,t.name||'');
 released.add(t);textureReleaseStats.released++;textureReleaseStats.bytes+=bytes;return true;
}
/** Release `texture`'s source right after its first upload (see the top of this file). Returns its argument. */
export function releaseAfterUpload<X extends T.Texture>(texture:X):X{
 if(!texture||!textureReleaseEnabled())return texture;
 managed.add(texture);
 const prev=texture.onUpdate as unknown as ((t:T.Texture)=>void)|null;
 texture.onUpdate=(function(this:unknown,tex:T.Texture){if(prev)prev.call(this,tex);releaseSource(texture);}) as unknown as T.Texture['onUpdate'];
 return texture;
}
/** A texture that gets a NEW source after its first one was released (lib/town/islandTextures.ts: a stand-in becomes its picture): the
 *  release is armed again for the new one, and only for it. */
export function releaseAgain<X extends T.Texture>(texture:X):X{released.delete(texture);texture.onUpdate=null as unknown as T.Texture['onUpdate'];return releaseAfterUpload(texture);}
