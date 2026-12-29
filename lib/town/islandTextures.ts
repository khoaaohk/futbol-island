import * as T from 'three';
import {beacon} from '../loadBeacon';
import {lagOn} from '../lagSwitches';
import {comicOn,urlSearch} from '../graphics/comicLook';
import {releaseAfterUpload,releaseAgain} from '../graphics/releaseAfterUpload';
import {resolveIslandBase,loadManifest,islandSideFile,pruneIslandSideFiles,type IslandManifest} from './islandPacks';
import {TEX_SIG_AS} from './texSigAs';import {dlTexWaitOk,packFirst,dlAfterCritical} from './dlArea';import {setTexSource} from './texSource';import {snapWanted} from './snapLoad';import {pbSwitchDefault} from '../prebuiltPath';
/**
 * tex-load (P1b, Dec 1 2026, `pb_tex`; DEFAULT ON on the pre-built path since Dec 2 2026: on for everyone; owner tested everything-on on an iPhone XS on live; off with `&pb_tex=0`): the island's static pictures DOWNLOADED instead of drawn.
 * The bake (scripts/bake-textures.cjs, on a Mac: the pictures depend on its system fonts) draws the 99 static pictures with the game's
 * own code, packs them into 19 KTX2 UASTC atlases (committed under public/island/p/, content-addressed) and a runtime manifest
 * (scripts/tex-bake/publish.cjs) that the island manifest v3 lists as the optional `textures` entry.
 *
 * Here: the manifest + atlases are fetched with the PACKS' resilience rules (islandPacks.islandSideFile: bounded tries, body timeout,
 * stall guard, Cache Storage read-through, a title download joined, reachability clean-up), transcoded by ONE shared KTX2Loader
 * (three r169; ASTC 4x4 on iPhones, BC7 / ETC2 elsewhere; transcoder same-origin at /basis/r169/; 1 worker on phones) and handed to
 * the builders by id: `bakedTexture('tex:<family>:<instance>')`. A builder that gets one SKIPS its canvas and its draw; a miss
 * (switch off, classic look, manifest / atlas missing, failed or not ready in time) returns null and the builder draws exactly as today,
 * per family (beacon `tex:fallback <family> <why>`). Beacon: `tex:choose`, `tex:ready <atlases> <ms> <MB>`, `tex:fail <why>`.
 *
 * A baked texture is a clone of its atlas (one GPU upload per atlas: three shares the source), flipY false (the bake stored the rows
 * bottom-up), the game's own wrap / filters / colour space / anisotropy / repeat from the manifest, the file's mips; a packed sign
 * plate samples its rect through offset / repeat (the plates keep their own materials and UVs: the baked chunks are unchanged). It
 * keys in the pre-built island as the canvas texture it replaces (texSigAs.ts). Its CPU copy is dropped after the upload (mem_tex).
 * The loader and its worker are disposed once every atlas is transcoded.
 */
export type TexFlags={wrapS:number;wrapT:number;magFilter:number;minFilter:number;colorSpace:string;anisotropy:number;generateMipmaps:boolean;premultiplyAlpha:boolean;
 format:number;type:number;flipY:boolean;repeat:[number,number];offset:[number,number];keepCanvas:boolean};
export type TexPicture={a:number;uv:[number,number,number,number];size:[number,number];flags:TexFlags;liveRect?:[number,number,number,number];/** sign plates: the sign() text */first?:string};
export type TexAtlas={name:string;w:number;h:number;file:string;bytes:number;fnv:string;gpu:number|null;
 /** tex-more (Dec 2 2026): 2 = a picture made outside the island build (Town / runtime modules: lib/town/texSource.ts); off alone with
  *  `&pb_tex2=0`. Fetched with the rest, but the build's wait (`texWaiting`) does not wait for these. */
 set?:number;
 /** 'raw-gz': gzip of the exact RGBA bytes three uploads today (data textures / masks: lossless, no transcode), else KTX2 UASTC */
 codec?:string;
 /** tex-more: shipped dark (not fetched, drawn as before) unless `&pb_texdark=1` (publish.cjs DARK says why) */
 dark?:number};
export type TexManifest={format:string;v:number;bytes:number;atlases:TexAtlas[];families:Record<string,string[]>;map:Record<string,TexPicture>};
export const TEX_FORMAT='fi-island-textures';
/** Build start waits at most this long for pictures still in flight (world.ts). Measured (headless WebKit, Mac, localhost): all 19
 *  atlases transcoded ~0.75 s after the Play tap; a phone's single worker is slower. The draws they replace cost ~0.5 s of a phone's main
 *  thread plus ~64 MB of canvases and ~63 MB more GPU (PREBUILT-STAGE2-DEC1), and on the pre-built path the build waits ~2 s for the
 *  packs anyway, so up to 1.2 s of waiting still pays; past it each family draws (and later families take an atlas that arrives). */
export const TEX_WAIT_MS=1200;
/** Download / transcode order = the order the build asks for them (ripple and the sign plates come first in world.ts, the train last). */
/* SPEED-1 (Dec 29 2026): what stands round the arrival square first, the far coasts last, the pictures made after the build at the very end. */
const ORDER=['ripple','facades','signs','plaza','kitshop','arcade','museum','parking','station','park','matchday','cafe','rail-comic','wraps','beach','harbour'];
const rank=(n:string)=>{const i=ORDER.findIndex(k=>n.includes(k));return i<0?ORDER.length:i;};
/** SPEED-1: a picture that is asked for before its atlas is here is no longer drawn on the phone (and downloaded all the same): the builder gets
 *  the texture it will be, showing one flat colour, and the atlas moves into that same object when it lands (`fill`). Most of these pictures are
 *  cut out of their quads by their alpha (lettering, posters, dressing): nothing shows there until then. The solid ones take the average colour of
 *  their atlas; a sign plate the colour of its board. Without this one late atlas cost a slow line the whole snapshot (about 10 s of a slow
 *  phone's work: the builders ran after all). */
const FLAT:Record<string,readonly [number,number,number,number]>={ripple:[0,0,0,255],'comic-facades':[130,128,120,255],parking:[150,152,140,255],sign:[121,132,107,255],'plaza-flags':[235,232,224,255],'station-board':[189,200,190,255],'rail-comic':[191,178,173,255]};
/** An atlas is asked for again over about a minute (1, 2, 4 .. 32 s): somebody shows its flat colour. */
export const LATE_IO={retries:6,backoffMs:1000};
/** A build waits this long for the LIST of the pictures (50 KB); the pictures themselves come when they come. */
export const LATE_LIST_MS=6000;
export const TRANSCODER_PATH='/basis/r169/';

let first:boolean|null|undefined;
/** true / false = the address says (`&pb_tex=1` / `&pb_tex=0`), null = the default (the path decides). */
const readParam=(q:string):boolean|null=>{try{const v=new URLSearchParams(q).get('pb_tex');return v==='1'?true:v==='0'?false:null;}catch{return false;}};
/** `pb_tex` and the comic look (the bake is the comic island). ON BY DEFAULT on the pre-built path (Dec 2 2026: on for everyone; owner
 *  tested everything-on on an iPhone XS on live; lib/prebuiltPath.ts pbSwitchDefault: the device-build path (Android, desktop,
 *  `?prebuilt=0`, a fallback) draws its pictures as before and downloads none); `&pb_tex=0` = drawn as before everywhere; `&pb_tex=1`
 *  = on on any path (as before). The address part of the page's first read is kept; the path part is read live. */
export function texOn(q?:string):boolean{
 if(q!==undefined){const v=readParam(q);return (v===null?pbSwitchDefault():v)&&comicOn();}
 let v:boolean|null;if(first!==undefined)v=first;else{v=readParam(urlSearch());if(typeof window!=='undefined')first=v;}
 return (v===null?pbSwitchDefault():v)&&comicOn();
}

/** snap-next: the atlases are DOWNLOADED when `pb_tex=1` or snapshot mode is wanted (`pb_snap=1`, comic): snapshot mode takes the
 *  pictures it has no standalone drawer for (kit shop, museum, the 6 comic dressers, ...) from the atlases (`atlasTexture`). Families
 *  that draw on their own keep drawing unless `pb_tex=1` (`bakedTexture` is gated by texOn alone). */
/** tex-more (Dec 2 2026): this job's families (manifest atlases with `set:2`) follow `pb_tex`; `&pb_tex2=0` turns ONLY them off
 *  (troubleshooting): not fetched, drawn as before. Read once per page like `pb_tex`. */
let first2:boolean|undefined;
export function tex2On(q?:string):boolean{
 const rd=(x:string)=>{try{return new URLSearchParams(x).get('pb_tex2')!=='0';}catch{return true;}};
 if(q!==undefined)return rd(q)&&texOn(q);if(first2===undefined){const v=rd(urlSearch());if(typeof window!=='undefined')first2=v;return v&&texOn();}return first2&&texOn();
}
let firstDark:boolean|undefined;
/** `&pb_texdark=1`: also use the atlases shipped dark (troubleshooting / the deferred-fill follow-up). */
export function texDarkOn():boolean{if(firstDark===undefined){let v=false;try{v=new URLSearchParams(urlSearch()).get('pb_texdark')==='1';}catch{/* */}if(typeof window!=='undefined')firstDark=v;return v;}return firstDark;}
const isOff=(a:TexAtlas)=>(a.set===2&&!tex2On())||(!!a.dark&&!texDarkOn());
export function texFetchOn():boolean{return texOn()||(comicOn()&&snapWanted());}
type Entry={atlas:TexAtlas;state:'wait'|'bytes'|'ready'|'failed'|'off';tex:T.CompressedTexture|null;spent:boolean;why?:string;px?:Uint8Array|null;/** stand-ins waiting for this atlas */late?:{t:T.CompressedTexture;min:number}[]};
let man:TexManifest|null=null,entries:Entry[]=[],phase:'idle'|'loading'|'ready'|'failed'='idle',failWhy='',startP:Promise<void>|null=null;
let t0=0,readyMs=-1,netBytes=0,doneN=0;
const fallbacks=new Map<string,string>(),used=new Set<string>(),signCount=new Map<string,number>();
let renderer:T.WebGLRenderer|null=null;
const clock=()=>{try{return performance.now();}catch{return Date.now();}};
/** The island renderer (islandWarm / Town): KTX2Loader.detectSupport reads its extensions. Without one a probe context is used. */
export function setIslandTexturesRenderer(r:T.WebGLRenderer|null){renderer=r;if(r)void pump();}

// ---- the loader (dynamic import: none of this is in the bundle's first chunk, and nothing loads with the switch off) -------------
type Ktx2={init?():Promise<unknown>;setTranscoderPath(p:string):Ktx2;setWorkerLimit(n:number):Ktx2;detectSupport(r:unknown):Ktx2;parse(b:ArrayBuffer,ok:(t:T.CompressedTexture)=>void,err:(e:unknown)=>void):void;dispose():void};
let loaderP:Promise<Ktx2>|null=null,loaderMade=0;
function phone():boolean{try{const n=navigator as Navigator&{userAgentData?:{mobile?:boolean}};return !!n.userAgentData?.mobile||/iPhone|iPad|iPod|Android/i.test(n.userAgent)||(n.maxTouchPoints>1&&/Macintosh/.test(n.userAgent));}catch{return false;}}
/** detectSupport needs `extensions.has`: the island renderer's, or a throwaway WebGL2 context's (lost right after the read). */
function supportSource():unknown{
 if(renderer)return renderer;
 const c=document.createElement('canvas');c.width=c.height=1;const gl=c.getContext('webgl2');if(!gl)throw new Error('no webgl2');
 const has=new Map<string,boolean>(),exts=['WEBGL_compressed_texture_astc','WEBGL_compressed_texture_etc1','WEBGL_compressed_texture_etc','WEBGL_compressed_texture_s3tc','EXT_texture_compression_bptc','WEBGL_compressed_texture_pvrtc','WEBKIT_WEBGL_compressed_texture_pvrtc'];
 for(const e of exts)has.set(e,!!gl.getExtension(e));try{gl.getExtension('WEBGL_lose_context')?.loseContext();}catch{/* gone */}
 return {isWebGPURenderer:false,extensions:{has:(n:string)=>has.get(n)===true}};
}
/** SPEED-1: can the unpacker work here? undefined = not asked yet, null = on its way, false = no (a blocked or lost file, no WebAssembly): then nobody gets a
 *  stand-in and the phone draws its pictures itself, as before. A start that failed is tried again (it used to fail once for all pictures). The build asks
 *  when it starts and waits only where it chooses (the snapshot), UNPACK_MS after the question at most: a file that is not there says so in one round trip. */
let unpack:boolean|null|undefined,askedAt=0;
export const UNPACK_MS=1500;
const asking=()=>{if(unpack===undefined)void loader().catch(()=>{});return unpack===null&&clock()-askedAt<UNPACK_MS;};
function loader():Promise<Ktx2>{
 if(!loaderP)askedAt=clock();
 return loaderP??=(async()=>{for(let k=0;;k++){let L:Ktx2|undefined;unpack??=null;try{
  if(typeof WebAssembly==='undefined')throw new Error('no WebAssembly');
  const M=await import('three/examples/jsm/loaders/KTX2Loader.js');loaderMade++;
  L=new (M.KTX2Loader as unknown as new()=>Ktx2)();L.setTranscoderPath(TRANSCODER_PATH).setWorkerLimit(phone()&&!texParOn()?1:TEX_PAR_LANES);/* load-time lag_texpar: 2 workers on phones too */L.detectSupport(supportSource());
  await L.init?.();unpack=true;return L;}
  catch(e){unpack=false;try{L?.dispose();}catch{/* nothing started */}if(!packFirst()||k>=LATE_IO.retries)throw e;await new Promise(r=>setTimeout(r,LATE_IO.backoffMs*2**k));}}})();
}
function disposeLoader(){const p=loaderP;loaderP=null;if(p)void p.then(L=>{try{L.dispose();}catch{/* workers gone */}},()=>{});}

// load-time (Dec 3 2026, `&lag_texpar=1`, DARK: _recovery-nov20/LOAD-TIME-DEC3.md): the transcodes ran ONE at a time (one awaited parse per
// loop turn), so even the desktop's 2 workers never overlapped and a phone's 23 atlases took ~1.3-2.0 s back to back (iPhone XS
// `tex:ready 23 1320..2035`), while the island build waits for them at w:begin (world.ts texWaiting) and the Play tap often lands in
// that wait. On: TEX_PAR_LANES transcodes in flight on TEX_PAR_LANES workers (phones too; the loader and its workers are disposed at
// tex:ready as before). Same files, same order of preference, same textures. Off = exactly the old single lane.
export const TEX_PAR_LANES=2;
export const texParOn=():boolean=>{try{return lagOn('texpar');}catch{return false;}};
let pumping=0;const claimed=new Set<Entry>();
/** Transcodes atlases whose bytes are here: one lane (old), or TEX_PAR_LANES lanes with lag_texpar. */
function pump():void{
 const lanes=texParOn()?TEX_PAR_LANES:1;
 while(pumping<lanes&&entries.some(x=>x.state==='bytes'&&!claimed.has(x))){pumping++;void lane();}
}
async function lane(){
 try{for(;;){const e=entries.filter(x=>x.state==='bytes'&&!claimed.has(x)).sort((a,b)=>rank(a.atlas.name)-rank(b.atlas.name))[0];if(!e)break;claimed.add(e);const bytes=pending.get(e);pending.delete(e);
   try{
   if(e.atlas.codec==='raw-gz'){try{e.px=await gunzip(bytes!);if(e.px.byteLength!==e.atlas.w*e.atlas.h*4)throw new Error('size '+e.px.byteLength);e.state='ready';}
    catch(err){e.state='failed';e.why='raw';e.px=null;try{console.warn('pb_tex: '+e.atlas.name+' failed',err);}catch{/* */}}settle();continue;}
   try{const L=await loader();const buf=bytes!.byteOffset===0&&bytes!.byteLength===bytes!.buffer.byteLength?bytes!.buffer as ArrayBuffer:bytes!.slice().buffer as ArrayBuffer;
    e.tex=await new Promise<T.CompressedTexture>((ok,err)=>L.parse(buf,ok,err));e.tex.name='tex:'+e.atlas.name;
    if(e.tex.image.width!==e.atlas.w||e.tex.image.height!==e.atlas.h)throw new Error('size '+e.tex.image.width+'x'+e.tex.image.height);e.state='ready';}
   catch(err){e.tex=null;lost(e,'transcode');try{console.warn('pb_tex: '+e.atlas.name+' failed',err);}catch{/* */}}
   fill(e);settle();}
   finally{claimed.delete(e);}}}
 finally{pumping--;}/* synchronous with the last check: a pump() right after sees the lane gone */
}
const pending=new Map<Entry,Uint8Array>();
let lateN=0,lateFilled=0;
/** The atlas of these stand-ins is here: each becomes its picture. The texture OBJECT stays, so every material, copy of a material and uniform that
 *  holds it follows without being told, and no program changes. */
function fill(e:Entry){const l=e.late,a=e.tex;if(!l||!a)return;e.late=undefined;
 for(const {t,min} of l){t.dispose();t.source=a.source;t.mipmaps=a.mipmaps;t.format=a.format;t.type=a.type;t.internalFormat=a.internalFormat;
  t.minFilter=((a.mipmaps?.length??0)>1?min:T.LinearFilter) as T.MinificationTextureFilter;arm(t,e);t.needsUpdate=true;}
 lateFilled+=l.length;if(lateFilled>=lateN)beacon(`tex:late ${lateN} ${Math.round(clock()-t0)}`);}
/** An atlas that never came: said when somebody shows its flat colour. */
function lost(e:Entry,why:string){e.state='failed';e.why=why;if(e.late)beacon(('tex:lost '+e.atlas.name).slice(0,40));}
/** The CPU copy goes after the upload, and the entry knows (`spent`). */
function arm(t:T.Texture,e:Entry){releaseAgain(t);const prev=t.onUpdate as unknown as ((x:T.Texture)=>void)|null;
 t.onUpdate=(function(this:unknown,x:T.Texture){if(prev)prev.call(this,x);if(!x.mipmaps?.length||(x.mipmaps[0] as {data?:ArrayBufferView}).data?.byteLength===0)e.spent=true;}) as unknown as T.Texture['onUpdate'];}
/** One pixel of flat colour that already says the atlas' size (whoever reads `image.width` gets the same answer as later). */
function flat(id:string,a:TexAtlas,colour?:string):T.CompressedTexture{const c=new T.Color(),px=new Uint8Array(FLAT[fam(id)]??[0,0,0,0]);
 if(colour){c.setStyle(colour,T.LinearSRGBColorSpace);px.set([c.r*255,c.g*255,c.b*255,255]);}
 return new T.CompressedTexture([{data:px,width:1,height:1}] as unknown as ImageData[],a.w,a.h,T.RGBAFormat as unknown as T.CompressedPixelFormat);}
/** raw-gz atlases: the browser's own gzip (DecompressionStream: iOS 16.4+, Chrome 80+); missing = that atlas fails = drawn as before. */
async function gunzip(b:Uint8Array):Promise<Uint8Array>{
 const DS=(globalThis as {DecompressionStream?:new(f:string)=>TransformStream<Uint8Array,Uint8Array>}).DecompressionStream;if(!DS)throw new Error('no DecompressionStream');
 return new Uint8Array(await new Response(new Blob([b as BlobPart]).stream().pipeThrough(new DS('gzip'))).arrayBuffer());
}
function settle(){
 doneN=entries.filter(e=>e.state==='ready'||e.state==='failed'||e.state==='off').length;
 if(man&&doneN===entries.length&&phase==='loading'){const ok=entries.filter(e=>e.state==='ready').length;phase=ok?'ready':'failed';if(!ok)failWhy='atlases';readyMs=clock()-t0;
  beacon(ok?`tex:ready ${ok} ${Math.round(readyMs)} ${(netBytes/1048576).toFixed(1)}`:'tex:fail atlases');disposeLoader();}
}

/**
 * Starts the downloads (idempotent; nothing at all when the switch is off). `manifest`: the island manifest when the caller already
 * has it (the title prefetch), else current.json + manifest are fetched (both small, no-cache).
 */
export function startIslandTextures(o:{manifest?:IslandManifest|null;signal?:AbortSignal}={}):Promise<void>|null{
 if(!texFetchOn())return null;if(startP)return startP;
 phase='loading';t0=clock();beacon(texOn()?'tex:choose on':'tex:choose snap');
 startP=(async()=>{
  const m=o.manifest??await loadManifest(await resolveIslandBase('comic',{signal:o.signal}),{signal:o.signal,retries:1,timeoutMs:8000,stallMs:5000});
  const ent=m.textures;if(!ent||ent.v!==1||typeof ent.file!=='string')throw new Error('no-entry');
  const raw=await islandSideFile(ent.file,ent.bytes,ent.fnv??'',{signal:o.signal,onBytes:n=>{netBytes+=n;}});
  const tm=JSON.parse(new TextDecoder().decode(raw)) as TexManifest;
  if(!tm||tm.format!==TEX_FORMAT||tm.v!==1||!Array.isArray(tm.atlases)||!tm.map)throw new Error('version');
  man=tm;entries=tm.atlases.map(a=>({atlas:a,state:isOff(a)?'off':'wait',tex:null,spent:false}));
  void pruneIslandSideFiles(new Set([ent.file,...tm.atlases.map(a=>a.file)]));
  // 3 downloads at a time, in the manifest's order (the bake lists the atlases by area)
  const order=entries.map((_,i)=>i).filter(i=>entries[i].state==='wait').sort((a,b)=>rank(entries[a].atlas.name)-rank(entries[b].atlas.name));
  // SPEED-1: the packs first (nothing stands without them), then the pictures: they arrive while the phone puts the island together
  const wanted=()=>{if(packFirst()&&!texFetchOn())throw new Error('device');};/* a phone that ended up building the island itself draws its pictures */
  if(packFirst()){await dlAfterCritical();wanted();if(renderer)await loader().catch(()=>{});/* 0.26 MB, alone on the line: the builder waits for this answer */}
  let next=0;const lane=async()=>{for(;;){const k=next++;if(k>=order.length)return;wanted();const e=entries[order[k]];
   try{const b=await islandSideFile(e.atlas.file,e.atlas.bytes,e.atlas.fnv,{signal:o.signal,onBytes:n=>{netBytes+=n;},...(packFirst()?LATE_IO:{})});pending.set(e,b);e.state='bytes';void pump();}
   catch{lost(e,'fetch');settle();}}};
  await Promise.all([lane(),lane(),lane()]);settle();
 })().catch(e=>{phase='failed';failWhy=String((e as Error)?.message??e).slice(0,20);beacon(('tex:fail '+failWhy).slice(0,32));disposeLoader();});
 return startP;
}

/** Build start (world.ts): resets the per-build sign counters. */
export function beginTexBuild(){signCount.clear();}
/** True while the build should keep waiting (pictures in flight, under `TEX_WAIT_MS` since `since`). */
/** dl-area (`&lag_dlarea=1`, DARK): a build started on the title waits longer (dlArea.ts dlTexWaitOk); off = now - since < TEX_WAIT_MS. */
export function texWaiting(since:number,now=clock()):boolean{if(packFirst()){if(man&&texOn()&&phase==='loading')asking();return texOn()&&phase==='loading'&&!man&&now-since<LATE_LIST_MS;}return texOn()&&phase==='loading'&&dlTexWaitOk(since,now,TEX_WAIT_MS)&&(!man||entries.some(e=>e.atlas.set!==2&&(e.state==='wait'||e.state==='bytes')));}

const fam=(id:string)=>id.split(':')[1]??'?';
const missed:string[]=[];
function miss(id:string,why:string):null{const f=fam(id);if(missed.length<24)missed.push(id+' '+why);if(!fallbacks.has(f)){fallbacks.set(f,why);beacon(('tex:fallback '+f+' '+why).slice(0,32));}return null;}
/** The baked picture for `id`, or null (draw as today). Never throws. */
export function bakedTexture(id:string,colour?:string):T.Texture|null{return texOn()?atlasPicture(id,colour):null;}
/** snap-next: snapshot mode's picture source (world.ts setSnapTextureSource): the baked picture whenever the atlases are downloaded
 *  (`pb_tex=1` or `pb_snap=1`), else null (snapshot mode then falls back to image mode for the load). */
export function atlasTexture(id:string,colour?:string):T.Texture|null{return texFetchOn()?atlasPicture(id,colour):null;}
/** The atlases are still coming (snapshot mode waits for them, bounded, before it decides). */
export function atlasesLoading():boolean{return phase==='loading'&&(packFirst()?!man||asking():true);}
/** The picture's size in its atlas ([w, h] px), or null. */
export function atlasPictureSize(id:string):[number,number]|null{const p=man?.map[id];return p?[p.size[0],p.size[1]]:null;}
function atlasPicture(id:string,colour?:string):T.Texture|null{
 try{
  const p=man?.map[id];if(!man)return miss(id,phase==='failed'?'fail':'late');if(!p)return miss(id,'unknown');
  const e=entries[p.a];if(e&&e.state==='off')return null;if(!e||e.state==='failed')return miss(id,'atlas');if(e.atlas.codec==='raw-gz')return miss(id,'codec');const late=!e.tex&&packFirst()&&unpack!==false&&e.atlas.set!==2;if(!e.tex&&!late)return miss(id,'late');if(e.spent)return miss(id,'spent');
  const f=p.flags,t=late?flat(id,e.atlas,colour):e.tex!.clone() as T.CompressedTexture;
  t.name='';t.flipY=false;t.generateMipmaps=false;t.premultiplyAlpha=false;
  t.wrapS=f.wrapS as T.Wrapping;t.wrapT=f.wrapT as T.Wrapping;t.magFilter=f.magFilter as T.MagnificationTextureFilter;
  t.minFilter=((e.tex?.mipmaps?.length??0)>1?f.minFilter:T.LinearFilter) as T.MinificationTextureFilter;t.anisotropy=f.anisotropy;t.colorSpace=(f.colorSpace||T.NoColorSpace) as T.ColorSpace;
  const [u0,v0,u1,v1]=p.uv,full=u0===0&&v0===0&&u1===1&&v1===1;
  if(full){t.repeat.set(f.repeat[0],f.repeat[1]);t.offset.set(f.offset[0],f.offset[1]);}else{t.repeat.set(u1-u0,v1-v0);t.offset.set(u0,v0);}
  TEX_SIG_AS.set(t,{tex:'canvas',fmt:f.format,type:f.type,flipY:f.flipY,mips:f.generateMipmaps,pma:f.premultiplyAlpha,min:f.minFilter,rep:f.repeat,off:f.offset,ud:f.keepCanvas?{keepCanvas:true}:{}});
  t.userData.texId=id;Object.defineProperty(t.userData,'texId',{enumerable:false});// not part of the material fingerprint
  if(late){lateN++;(e.late??=[]).push({t,min:f.minFilter});}else arm(t,e);
  used.add(id);return t;
 }catch{return miss(id,'error');}
}
/** Sign plates (world.ts `sign`): the id of the next plate with this text in build order (`~2`, `~3` for repeats), checked against the
 *  canvas size the plate would get. Counted even when it misses, so later plates keep their ids. */
const slug=(s:string)=>String(s).normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'x';
let signIdx:Map<string,string[]>|null=null,signIdxOf:TexManifest|null=null;
/** text slug -> the plates whose sign() text it is, in build order (the manifest's order) */
function signIndex():Map<string,string[]>{if(signIdx&&signIdxOf===man)return signIdx;signIdx=new Map();signIdxOf=man;
 if(man)for(const [id,p] of Object.entries(man.map)){if(!id.startsWith('tex:sign:'))continue;const k=p.first!==undefined?(p.first?slug(p.first):'blank'):id.slice(9).replace(/~\d+$/,'');let l=signIdx.get(k);if(!l)signIdx.set(k,l=[]);l.push(id);}
 return signIdx;}
export function signTexId(text:string):string{const k=text?slug(text):'blank',n=(signCount.get(k)??0)+1;signCount.set(k,n);
 return signIndex().get(k)?.[n-1]??('tex:sign:'+k+(n>1?'~'+n:''));}
export function bakedSign(text:string,w:number,h:number,colour?:string):T.Texture|null{
 if(!texOn())return null;const id=signTexId(text),p=man?.map[id];
 if(p&&(p.size[0]!==512||p.size[1]!==Math.round(512*h/w)))return miss(id,'size');return bakedTexture(id,colour);
}
/** tex-more: the exact RGBA bytes of a raw-gz picture (bean face, sky, FX mask, shirt digits), handed over ONCE (the loader drops its
 *  copy: the caller's texture owns it), or null = compute / draw as before. Rows as three uploads them for that texture (data
 *  textures top-down as made; canvas pictures bottom-up so the DataTexture uploads with flipY false). */
export function bakedPixels(id:string):Uint8Array|null{
 // every raw-gz family ships dark (publish.cjs DARK): answer before the manifest is here, so an early caller is not a 'late' fallback
 if(!texOn()||!texDarkOn())return null;
 try{const p=man?.map[id];if(!man)return miss(id,phase==='failed'?'fail':'late');if(!p)return miss(id,'unknown');
  const e=entries[p.a];if(e&&e.state==='off')return null;if(!e||e.state==='failed')return miss(id,'atlas');if(e.atlas.codec!=='raw-gz')return miss(id,'codec');
  if(e.spent)return miss(id,'spent');if(!e.px)return miss(id,'late');
  if(p.size[0]!==e.atlas.w||p.size[1]!==e.atlas.h)return miss(id,'size');const px=e.px;e.px=null;e.spent=true;used.add(id);return px;}
 catch{return miss(id,'error');}
}
/** tex-more: the id of the n-th picture of `family` in build order (coach tags, knockout labels), checked against its canvas size. */
export function nthTexId(family:string,n:number,w:number,h:number):string|null{
 if(!texOn())return null;if(!man)return miss('tex:'+family+':'+n,phase==='failed'?'fail':'late');
 const id=man.families[family]?.[n],p=id?man.map[id]:null;if(!id||!p)return miss('tex:'+family+':'+n,'unknown');
 if(p.size[0]!==w||p.size[1]!==h)return miss(id,'size');return id;
}
setTexSource({texture:bakedTexture,pixels:bakedPixels,nth:nthTexId});
/** The café's live rect (the chalkboard Town redraws) in the café atlas, px top-down, or null. */
export function liveRectOf(id:string):[number,number,number,number]|null{return man?.map[id]?.liveRect??null;}

/** What happened, for tests / the dev overlay / measurements. */
export function islandTexturesState(){return {on:texOn(),phase,failWhy,atlases:entries.length,ready:entries.filter(e=>e.state==='ready').length,failed:entries.filter(e=>e.state==='failed').map(e=>e.atlas.name+':'+(e.why??'')),
 used:used.size,fallbacks:Object.fromEntries(fallbacks),missed:[...missed],netBytes,readyMs:Math.round(readyMs),loaders:loaderMade,loaderAlive:!!loaderP};}
/** Tests only: a manifest + ready atlases without network or WebGL. `make(atlas)` returns the atlas texture (or null = failed). */
export function __setIslandTexturesForTest(m:TexManifest|null,make?:(a:TexAtlas)=>T.CompressedTexture|Uint8Array|null,on?:boolean,on2?:boolean){
 man=m;missed.length=0;fallbacks.clear();used.clear();signCount.clear();startP=m?Promise.resolve():null;pending.clear();loaderP=null;unpack=undefined;netBytes=0;
 if(on!==undefined)first=on;if(on2!==undefined)first2=on2;
 entries=m?m.atlases.map(a=>{if(isOff(a))return {atlas:a,state:'off',tex:null,spent:false} as Entry;const t=make?make(a):null,raw=t instanceof Uint8Array;
  return {atlas:a,state:t?'ready':'failed',tex:raw?null:t,px:raw?t:null,spent:false,why:t?undefined:'test'} as Entry;}):[];
 phase=m?'ready':'idle';
}
