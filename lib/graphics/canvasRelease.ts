import * as T from 'three';
import {memOn} from '../memSwitches';
import {isReleaseManaged} from './releaseAfterUpload';
import {freeShaderTexts} from './shaderTexts';
/**
 * mem_canvas (Nov 30 2026; proven as `&cx=texfree` on a 4 GB iPhone 13 at full sharpness; audit/LIVE-CANVASES-NOV30.md and
 * COMIC-TEXTURES-NOV30.md). On iOS the cost that killed the page at frame 0 was the 2D canvases KEPT behind uploaded textures (151 canvases,
 * 92 MB on live, charged about 3x), not the GPU copies. Default ON for every device and both looks; `&mem_canvas=0` (or `&mem=0`) = today.
 *
 * What it does, for textures drawn by the ISLAND renderer only (bindCanvasRelease: Town's / the warm build's WebGLRenderer; the rooms, the
 * previews and the other small renderers never release, so a texture they share with the island is never uploaded from an empty canvas):
 *  - right after three uploads a canvas texture (Texture.onUpdate runs after the upload and generateMipmap) its canvas's backing store is set
 *    to 1x1. The canvas element stays the texture's source. While released:
 *      width / height read the ORIGINAL size (layout and UV maths, `ctx.fillRect(0,0,c.width,c.height)` in a redraw);
 *      the 2D context keeps its state (font, fills, transform: copied back after the resize), so measureText still measures right;
 *      `complete` reads false, so three never uploads the empty 1x1 canvas (a dispose + redraw, a lost context, another texture on the
 *      same canvas): it warns, keeps the GPU copy, and the attempt is counted as a miss (canvasReleaseStats.missed / missedNames);
 *      an 8x8 thumbnail is kept (canvasThumbnail) for the colour readers (the fishing backdrop's textureAverage).
 *  - the first drawing call on the canvas's 2D context (or a width / height assignment) restores it: full size, the context state as the
 *    redraw left it; the redraw then flags the texture and three uploads the new picture. A canvas restored twice is kept from then on
 *    (no release / restore churn for something redrawn every frame).
 *  - Town uploads every canvas texture of the visible island scene behind the loading fill before frame 0, in slices (createCanvasUploadGate),
 *    so textures of things out of view are released too. Textures used only by HIDDEN objects are not uploaded; a hidden one whose canvas is
 *    blank (a pool not drawn yet) is released losslessly (an upload asked for it before a redraw restores it blank and lets three go on).
 * Opt-outs: texture.userData.keepCanvas = true (keepCanvas(t)) for atlases redrawn in PART (vending, train boards, shop ball skin) and for
 * module-level caches that outlive one island renderer (Town remounts with a new WebGLRenderer after a room; a released cache would be
 * uploaded from an empty canvas there). Data textures, video / render-target / compressed textures and mem_tex's stubs are never touched.
 * After a lost context Town takes the resume path (canvasReleasedAny() joins geometryFreedAny / texturesReleasedAny), which rebuilds the
 * island from its creators; three's own re-upload from a released canvas is blocked by `complete`.
 */
export const canvasReleaseStats={released:0,bytes:0,restored:0,kept:0,missed:0,missedNames:[] as string[],preuploaded:0,gate:{slices:0,textures:0,bytes:0,ms:0,maxSliceMs:0,maxSliceBytes:0,blank:0}};
/** On unless `&mem_canvas=0` / `&mem=0` (lib/memSwitches.ts). `&cx=texfree` (the phone test's name) is a no-op alias: on is the default. */
export const canvasReleaseEnabled=(q?:string)=>memOn('canvas',q);
export const canvasReleasedAny=()=>canvasReleaseStats.released>0;
/** Opt a texture out: its canvas is never released (partial redraws, caches shared beyond one island renderer). Returns it. */
export function keepCanvas<X extends T.Texture>(t:X):X{t.userData.keepCanvas=true;return t;}
/** Restores after which a canvas is kept for good. */
export const KEEP_AFTER_RESTORES=2;
type Rel={w:number;h:number;name:string;g:CanvasRenderingContext2D|null;blank:boolean};
const REL=new WeakMap<HTMLCanvasElement,Rel>(),RESTORES=new WeakMap<HTMLCanvasElement,number>(),THUMB=new WeakMap<HTMLCanvasElement,HTMLCanvasElement>();
const isCanvas=(x:unknown):x is HTMLCanvasElement=>typeof HTMLCanvasElement!=='undefined'&&x instanceof HTMLCanvasElement&&!Object.prototype.hasOwnProperty.call(x,'released');// mem_tex's 8x8 stub is not a source
const CTX_PROPS=['fillStyle','strokeStyle','font','textAlign','textBaseline','lineWidth','lineCap','lineJoin','miterLimit','lineDashOffset','globalAlpha','globalCompositeOperation','shadowBlur','shadowColor','shadowOffsetX','shadowOffsetY','imageSmoothingEnabled','imageSmoothingQuality','direction','filter','letterSpacing','wordSpacing','fontKerning'] as const;
/** The 2D calls that start a redraw (state-only calls such as measureText do not restore). */
const DRAW_CALLS=['clearRect','fillRect','strokeRect','fillText','strokeText','drawImage','putImageData','getImageData','beginPath','moveTo','lineTo','rect','roundRect','arc','arcTo','ellipse','quadraticCurveTo','bezierCurveTo','closePath','fill','stroke','clip','save','restore','translate','rotate','scale','transform','setTransform','resetTransform','createPattern','setLineDash','reset'] as const;
const protoSize=():{w:PropertyDescriptor|undefined;h:PropertyDescriptor|undefined}=>({w:Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,'width'),h:Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,'height')});
function setRealSize(c:HTMLCanvasElement,w:number,h:number){const d=protoSize();if(d.w?.set&&d.h?.set){d.w.set.call(c,w);d.h.set.call(c,h);}else{c.width=w;c.height=h;}}
type Snap={p:Record<string,unknown>;m:DOMMatrix|null};
function snap(g:CanvasRenderingContext2D):Snap{const G=g as unknown as Record<string,unknown>,p:Record<string,unknown>={};for(const k of CTX_PROPS)if(k in g)p[k]=G[k];let m:DOMMatrix|null=null;try{m=g.getTransform();}catch{}return {p,m};}
function apply(g:CanvasRenderingContext2D,s:Snap){const G=g as unknown as Record<string,unknown>;for(const k of Object.keys(s.p))try{G[k]=s.p[k];}catch{}if(s.m)try{g.setTransform(s.m);}catch{}}
function thumbnail(c:HTMLCanvasElement){try{const t=document.createElement('canvas');t.width=t.height=8;const x=t.getContext('2d');if(!x)return;x.drawImage(c,0,0,8,8);THUMB.set(c,t);}catch{/* no thumbnail: the reader falls back */}}
/** An 8x8 copy of a released texture's canvas taken just before its release (null when its canvas is not released). */
export function canvasThumbnail(t:T.Texture|null|undefined):HTMLCanvasElement|null{const c=t?.source?.data;return isCanvas(c)&&REL.has(c)?THUMB.get(c)??null:null;}
export const isCanvasReleased=(c:unknown)=>isCanvas(c)&&REL.has(c);
/** Put the canvas back: real size, context state as the redraw left it. `byResize`: the caller assigns a new size itself. */
function restore(c:HTMLCanvasElement,byResize=false){
 const r=REL.get(c);if(!r)return;REL.delete(c);THUMB.delete(c);
 for(const k of ['width','height','complete'])delete (c as unknown as Record<string,unknown>)[k];
 const g=r.g,s=g?snap(g):null;
 if(g)for(const k of DRAW_CALLS)delete (g as unknown as Record<string,unknown>)[k];
 if(!byResize){setRealSize(c,r.w,r.h);if(g&&s)apply(g,s);}
 const n=(RESTORES.get(c)??0)+1;RESTORES.set(c,n);canvasReleaseStats.restored++;if(n>=KEEP_AFTER_RESTORES)canvasReleaseStats.kept++;
}
function miss(c:HTMLCanvasElement){
 const r=REL.get(c);canvasReleaseStats.missed++;const name=r?.name||'texture';
 if(canvasReleaseStats.missedNames.length<20&&!canvasReleaseStats.missedNames.includes(name)){canvasReleaseStats.missedNames.push(name);
  try{console.warn(`mem_canvas: "${name}" was asked for again after its canvas was released; the GPU copy stays (opt it out with keepCanvas if it is reused).`);}catch{}}
}
/** Release `t`'s canvas now (it must be on the GPU already). Returns true when released. Exported for tests. */
export function releaseCanvas(t:T.Texture,blank=false):boolean{
 const tt=t as T.Texture&{isRenderTargetTexture?:boolean;isVideoTexture?:boolean;isCompressedTexture?:boolean};
 if(!t||t.userData?.keepCanvas||tt.isRenderTargetTexture||tt.isVideoTexture||tt.isCompressedTexture)return false;
 const c=t.source?.data as unknown;if(!isCanvas(c)||REL.has(c))return false;
 const own=c as unknown as Record<string,unknown>;
 if(isReleaseManaged(t)||Object.prototype.hasOwnProperty.call(own,'released')||Object.prototype.hasOwnProperty.call(own,'width')||own.complete===false)return false;// mem_tex's stub / not ours
 if(c.isConnected)return false;// on the page: the player sees it
 if((RESTORES.get(c)??0)>=KEEP_AFTER_RESTORES)return false;
 const w=c.width,h=c.height;if(w*h<=64)return false;
 thumbnail(c);
 let g:CanvasRenderingContext2D|null=null;try{g=c.getContext('2d');}catch{g=null;}
 const s=g?snap(g):null;
 setRealSize(c,1,1);if(g&&s)apply(g,s);
 const r:Rel={w,h,name:t.name||'',g,blank};REL.set(c,r);
 Object.defineProperty(c,'width',{configurable:true,get:()=>r.w,set:(v:number)=>{restore(c,true);setRealSize(c,v,r.h);}});
 Object.defineProperty(c,'height',{configurable:true,get:()=>r.h,set:(v:number)=>{restore(c,true);setRealSize(c,r.w,v);}});
 Object.defineProperty(c,'complete',{configurable:true,get:()=>{if(r.blank){restore(c);return undefined;}miss(c);return false;}});// a blank release is lossless: put it back and let three upload it
 if(g){const P=Object.getPrototypeOf(g) as Record<string,unknown>,G=g as unknown as Record<string,unknown>;
  for(const k of DRAW_CALLS){const f=P[k];if(typeof f!=='function')continue;
   Object.defineProperty(G,k,{configurable:true,writable:true,value:function(this:CanvasRenderingContext2D,...a:unknown[]){restore(c);return (f as (...x:unknown[])=>unknown).apply(this,a);}});}}
 canvasReleaseStats.released++;canvasReleaseStats.bytes+=w*h*4;return true;
}
/** Uploads inside the island renderer's own calls (depth > 0) release; any other renderer's do not. */
let islandDepth=0,installed=false;
const UPLOADED=new WeakSet<T.Texture>();
function install(){
 if(installed||typeof window==='undefined')return;installed=true;
 const OWN=Symbol('canvasReleaseOnUpdate'),P=T.Texture.prototype as unknown as Record<string|symbol,unknown>;
 Object.defineProperty(P,'onUpdate',{configurable:true,
  get(this:T.Texture&Record<symbol,unknown>){
   const own=(this[OWN] as ((t:T.Texture)=>void)|null|undefined)??null,self=this;
   if(self.userData?.keepCanvas||isReleaseManaged(self)||!isCanvas(self.source?.data))return own;
   return function(this:unknown,tx:T.Texture){if(own)own.call(this,tx);if(islandDepth>0){UPLOADED.add(self);releaseCanvas(self);}};
  },
  set(this:Record<symbol,unknown>,v:unknown){this[OWN]=v;}});
 // needsUpdate on a texture whose canvas is still released (flagged without a redraw, or a clone's copy()): dropped and counted as a miss,
 // so three keeps the GPU copy instead of warning every frame about an incomplete image
 const nu=Object.getOwnPropertyDescriptor(P,'needsUpdate');
 if(nu?.set){const set=nu.set;Object.defineProperty(P,'needsUpdate',{configurable:true,get:nu.get,set(this:T.Texture,v:boolean){
  if(v===true){const c=this.source?.data;if(isCanvas(c)&&REL.has(c)){if(REL.get(c)!.blank)restore(c);else{miss(c);return;}}}set.call(this,v);}});}
 try{(window as unknown as {__canvasRelease?:typeof canvasReleaseStats}).__canvasRelease=canvasReleaseStats;}catch{}
}
const BOUND=new WeakSet<object>();
/** Mark `renderer` as the island's: its render / initTexture calls release what they upload. Call right after creating it, before anything
 *  captures `renderer.render`. No-op when mem_canvas is off or for a renderer already bound. */
export function bindCanvasRelease(renderer:T.WebGLRenderer){
 if(renderer)freeShaderTexts(renderer);/* lag_shtext: the same for its finished programs */
 if(!renderer||BOUND.has(renderer)||!canvasReleaseEnabled())return;BOUND.add(renderer);install();
 const R=renderer as unknown as Record<string,unknown>;
 for(const k of ['render','initTexture']){const f=R[k];if(typeof f!=='function')continue;
  R[k]=function(this:unknown,...a:unknown[]){islandDepth++;try{return (f as (...x:unknown[])=>unknown).apply(this,a);}finally{islandDepth--;}};}
}
/** Canvas textures of the visible scene (meshes, sprites, points, lines; material slots and shader uniforms), each once. */
/** True when the canvas holds no pixel at all (never drawn, or cleared): releasing it loses nothing. Reads it back once. */
export function canvasBlank(c:HTMLCanvasElement):boolean{
 try{const g=c.getContext('2d');if(!g)return false;const d=g.getImageData(0,0,c.width,c.height).data;for(let i=3;i<d.length;i+=4)if(d[i]!==0)return false;return true;}catch{return false;}
}
/** Canvas textures used ONLY by hidden objects of the scene (pools shown on an event: speech bubbles, goal bursts), each once. */
export function hiddenCanvasTextures(scene:T.Object3D,visible:readonly T.Texture[]):T.Texture[]{
 const shown=new Set(visible),out:T.Texture[]=[],seen=new Set<T.Texture>();
 const take=(v:unknown)=>{const t=v as T.Texture;if(!t||!t.isTexture||seen.has(t)||shown.has(t))return;seen.add(t);if(isCanvas(t.source?.data))out.push(t);};
 scene.traverse(o=>{const m=(o as T.Mesh).material as T.Material|T.Material[]|undefined;if(!m)return;
  for(const mat of Array.isArray(m)?m:[m]){if(!mat)continue;for(const k of Object.keys(mat))take((mat as unknown as Record<string,unknown>)[k]);}});
 return out;
}
export function sceneCanvasTextures(scene:T.Object3D):T.Texture[]{
 const out:T.Texture[]=[],seen=new Set<T.Texture>(),perCanvas=new Map<HTMLCanvasElement,number>();
 const take=(v:unknown)=>{const t=v as T.Texture;if(!t||!t.isTexture||seen.has(t))return;seen.add(t);const c=t.source?.data;if(!isCanvas(c))return;perCanvas.set(c,(perCanvas.get(c)??0)+1);out.push(t);};
 scene.traverseVisible(o=>{const m=(o as T.Mesh).material as T.Material|T.Material[]|undefined;if(!m)return;
  for(const mat of Array.isArray(m)?m:[m]){if(!mat)continue;for(const k of Object.keys(mat))take((mat as unknown as Record<string,unknown>)[k]);
   const u=(mat as T.ShaderMaterial).uniforms;if(u)for(const k of Object.keys(u))take(u[k]?.value);}});
 // one canvas behind two textures (two Sources): the second upload would find it released; keep both
 for(const t of out){const c=t.source.data as HTMLCanvasElement;if((perCanvas.get(c)??0)>1)keepCanvas(t);}
 return out;
}
export const CANVAS_SLICE_BYTES=12*1048576,CANVAS_SLICE_MS=40;
const texBytes=(t:T.Texture)=>{const c=t.source.data as HTMLCanvasElement;return c.width*c.height*4*(t.generateMipmaps?1.34:1);};
export type CanvasUploadGate={pending():boolean;step():void;stats:typeof canvasReleaseStats.gate};
/** Before frame 0: upload (and so release) every canvas texture of the visible island scene not uploaded yet, one slice per call of at most
 *  CANVAS_SLICE_BYTES and CANVAS_SLICE_MS (a single larger texture gets a slice of its own). Collected at the first step, after the
 *  geometry gate's slices. Null when mem_canvas is off. */
export function createCanvasUploadGate(renderer:T.WebGLRenderer,scene:T.Object3D,now:()=>number=()=>performance.now()):CanvasUploadGate|null{
 if(!canvasReleaseEnabled()||!BOUND.has(renderer))return null;
 let list:T.Texture[]|null=null,hidden:T.Texture[]=[],i=0,h=0;const stats=canvasReleaseStats.gate;
 return {stats,
  pending(){return list===null||i<list.length||h<hidden.length;},
  step(){
   if(list===null){const vis=sceneCanvasTextures(scene),free=(t:T.Texture)=>!UPLOADED.has(t)&&!isCanvasReleased(t.source.data)&&!t.userData.keepCanvas;
    list=vis.filter(free);hidden=hiddenCanvasTextures(scene,vis).filter(free);}
   if(i>=list.length&&h>=hidden.length)return;const t0=now();let bytes=0,n=0,hc=0;
   while(i<list.length){const t=list[i],b=texBytes(t);if(n&&(bytes+b>CANVAS_SLICE_BYTES||now()-t0>CANVAS_SLICE_MS))break;
    i++;n++;bytes+=b;try{renderer.initTexture(t);canvasReleaseStats.preuploaded++;}catch{/* the first frame uploads it, as before */}}
   // then the hidden-only ones: never uploaded here (they may never be shown); a blank one (a pool not drawn yet) is released losslessly
   while(i>=list.length&&h<hidden.length&&(n===0||now()-t0<=CANVAS_SLICE_MS)){const t=hidden[h++];n++;hc++;const c=t.source.data as HTMLCanvasElement;
    if(c.width*c.height>64&&canvasBlank(c)&&releaseCanvas(t,true))stats.blank++;}
   const ms=now()-t0;stats.slices++;stats.textures+=n-hc;stats.bytes+=bytes;stats.ms+=ms;stats.maxSliceMs=Math.max(stats.maxSliceMs,ms);stats.maxSliceBytes=Math.max(stats.maxSliceBytes,bytes);
   try{renderer.getContext().flush();}catch{}
  }};
}
