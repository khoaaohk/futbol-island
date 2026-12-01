import * as T from 'three';
/**
 * Comic texture test switch (Nov 30 2026, iOS frame-0 memory kill; ported from the Nov 29 bisect build 939e3761, `tex` part only).
 * `&cx=<one of>` changes every comic-only canvas / data texture where it is created (works in production builds):
 *   tex       half width and height (1/4 area), no mipmaps  (the Nov 29 `cx=tex` that kept the iPhone 13 alive)
 *   tex34     3/4 width and height, mipmaps kept
 *   texnomip  full size, no mipmaps
 * Writes console.info('cx:<name>') once. cxStats lists every texture it touched (name, size before / after) for the readout.
 */
export type CxPart='tex'|'tex34'|'texnomip'|'texfree';
export const CX_PARTS:readonly CxPart[]=['tex','tex34','texnomip','texfree'];
let parts:Set<string>|null=null;const said=new Set<string>();
export function cxList():string[]{
 if(!parts){parts=new Set();try{if(typeof window!=='undefined'&&window.location){const v=new URLSearchParams(window.location.search).get('cx')||'';for(const s of v.split(','))if((CX_PARTS as readonly string[]).includes(s.trim()))parts.add(s.trim());}}catch{/* off */}}
 return [...parts];
}
export function cxOn(name:CxPart):boolean{
 cxList();const on=parts!.has(name);
 if(on&&!said.has(name)){said.add(name);try{console.info('cx:'+name);}catch{}}
 return on;
}
export type CxStat={name:string;w:number;h:number;ow:number;oh:number;mips:boolean};
export const cxStats:CxStat[]=[];
/** The part in force for textures: scale and whether mipmaps stay, or null (nothing to do). */
function mode():{scale:number;mips:boolean}|null{
 if(cxOn('tex'))return {scale:.5,mips:false};if(cxOn('tex34'))return {scale:.75,mips:true};if(cxOn('texnomip'))return {scale:1,mips:false};return null;
}
/** Shrink / un-mip a comic-only texture (canvas or RGBA8 data) per `&cx=`; call right after creating it, before its upload. */
export function cxTex<X extends T.Texture>(t:X,name=t.name||'texture'):X{
 const m=mode();if(!m)return t;
 try{
  const im=t.image as {width:number;height:number;data?:ArrayLike<number>}|HTMLCanvasElement|null;if(!im)return t;
  const W=im.width,H=im.height,w=Math.max(1,Math.round(W*m.scale)),h=Math.max(1,Math.round(H*m.scale));
  if(!m.mips){t.generateMipmaps=false;if(t.minFilter!==T.NearestFilter)t.minFilter=T.LinearFilter;}
  if(m.scale!==1){
   if(typeof HTMLCanvasElement!=='undefined'&&im instanceof HTMLCanvasElement){
    const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
    if(g){g.imageSmoothingQuality='high';g.drawImage(im,0,0,w,h);t.image=c;im.width=im.height=1;}
   }else if((im as {data?:unknown}).data instanceof Uint8Array){
    const d=(im as unknown as {data:Uint8Array}).data,out=new Uint8Array(w*h*4);
    if(d.length===W*H*4){for(let y=0;y<h;y++){const sy=Math.min(H-1,Math.floor(y*H/h));for(let x=0;x<w;x++){const s=(sy*W+Math.min(W-1,Math.floor(x*W/w)))*4,o=(y*w+x)*4;out[o]=d[s];out[o+1]=d[s+1];out[o+2]=d[s+2];out[o+3]=d[s+3];}}
     t.image={data:out,width:w,height:h} as unknown as typeof t.image;}
   }
  }
  const nim=t.image as {width:number;height:number};
  cxStats.push({name,w:W,h:H,ow:nim.width,oh:nim.height,mips:t.generateMipmaps});
  t.needsUpdate=true;
  try{(window as unknown as {__cxTex?:CxStat[]}).__cxTex=cxStats;}catch{}
 }catch{/* keep the texture as it was */}
 return t;
}
/** Test readout (Nov 30 2026): `sharp:<ratio> <w>x<h> cx:<list>` to the console and as a pinned load-beacon line (the title shows it). */
export function sharpReport(renderer:{getPixelRatio():number;domElement:HTMLCanvasElement},when:string,beacon:(s:string)=>void){
 try{const r=renderer.getPixelRatio(),c=renderer.domElement,ratio=Math.round(r*100)/100,cx=cxList().join(',')||'none';
  console.info(`sharp:${ratio} canvas ${c.width}x${c.height}`);beacon(`sharp:${ratio} ${c.width}x${c.height} cx:${cx} ${when}`);}catch{/* readout only */}
}
/**
 * `&cx=texfree` on live (Nov 30 2026; COMIC-TEXTURES-NOV30.md: on iOS the cost is the KEPT 2D canvases, not the GPU textures).
 * Every canvas-backed texture, in both looks, has its source canvas set to 1x1 right after its upload (three calls onUpdate after
 * the upload and generateMipmap), whatever the mem_tex switch covers. Before the first frame Town uploads every scene texture
 * (cxFreeAll), so textures of objects out of view are released too. A canvas that is drawn into again later is restored on the
 * first 2D call (size and drawing state back, the texture then kept: it is a live one). Partial-redraw atlases opt out with
 * texture.userData.cxKeep. Data textures are untouched. texFreeStats counts released / restored.
 */
export const texFreeStats={released:0,bytes:0,restored:0,preuploaded:0};
const RELEASED=new WeakMap<object,{w:number;h:number;t:T.Texture}>();
const isHtmlCanvas=(x:unknown):x is HTMLCanvasElement=>typeof HTMLCanvasElement!=='undefined'&&x instanceof HTMLCanvasElement;
function freeCanvasOf(t:T.Texture){
 const c=(t.source as {data:unknown}).data;if(!isHtmlCanvas(c)||RELEASED.has(c)||c.width*c.height<=64)return;
 RELEASED.set(c,{w:c.width,h:c.height,t});texFreeStats.released++;texFreeStats.bytes+=c.width*c.height*4;c.width=c.height=1;
}
const CTX_PROPS=['fillStyle','strokeStyle','font','textAlign','textBaseline','lineWidth','lineCap','lineJoin','miterLimit','globalAlpha','globalCompositeOperation','shadowBlur','shadowColor','shadowOffsetX','shadowOffsetY','imageSmoothingEnabled','direction','filter'] as const;
function restore(g:CanvasRenderingContext2D){
 const c=g.canvas,r=c&&RELEASED.get(c);if(!r)return;RELEASED.delete(c);
 const keep:Record<string,unknown>={};const G=g as unknown as Record<string,unknown>;for(const k of CTX_PROPS)keep[k]=G[k];const m=g.getTransform();
 c.width=r.w;c.height=r.h;for(const k of CTX_PROPS)try{G[k]=keep[k];}catch{}g.setTransform(m);
 r.t.userData.cxKeep=true;texFreeStats.restored++;
}
let texFreeOn=false;
function installTexFree(){
 if(texFreeOn||typeof window==='undefined')return;texFreeOn=true;
 const OWN=Symbol('cxOnUpdate'),P=T.Texture.prototype as unknown as Record<string|symbol,unknown>;
 Object.defineProperty(P,'onUpdate',{configurable:true,
  get(this:T.Texture&Record<symbol,unknown>&{isRenderTargetTexture?:boolean;isVideoTexture?:boolean;isCompressedTexture?:boolean}){
   const own=(this[OWN] as ((t:T.Texture)=>void)|null|undefined)??null,self=this;
   if(self.userData?.cxKeep||self.isRenderTargetTexture||self.isVideoTexture||self.isCompressedTexture)return own;
   return function(this:unknown,tx:T.Texture){if(own)own.call(this,tx);if(!self.userData?.cxKeep)freeCanvasOf(self);};
  },
  set(this:Record<symbol,unknown>,v:unknown){this[OWN]=v;}});
 try{const C=CanvasRenderingContext2D.prototype as unknown as Record<string,unknown>;
  for(const k of ['clearRect','fillRect','strokeRect','fillText','strokeText','drawImage','putImageData','beginPath','fill','stroke','save','translate','setTransform','scale','rotate','createLinearGradient','createRadialGradient','measureText','rect','arc','moveTo','roundRect']){
   const f=C[k] as ((...a:unknown[])=>unknown)|undefined;if(typeof f!=='function')continue;
   C[k]=function(this:CanvasRenderingContext2D,...a:unknown[]){if(this.canvas&&RELEASED.has(this.canvas))restore(this);return f.apply(this,a);};}
 }catch{/* no 2D context class */}
 try{(window as unknown as {__texFree?:typeof texFreeStats}).__texFree=texFreeStats;}catch{}
}
if(typeof window!=='undefined'&&cxOn('texfree'))installTexFree();
/** Before the first frame (`&cx=texfree`): upload every canvas texture the scene uses, so each one is released at once. */
export function cxFreeAll(renderer:{initTexture?:(t:T.Texture)=>void},scene:T.Object3D){
 if(!texFreeOn||typeof renderer.initTexture!=='function')return;
 const seen=new Set<T.Texture>();
 scene.traverse(o=>{const m=(o as T.Mesh).material as T.Material|T.Material[]|undefined;if(!m)return;
  for(const mat of Array.isArray(m)?m:[m])for(const v of Object.values(mat as unknown as Record<string,unknown>)){const t=v as T.Texture;
   if(t&&(t as {isTexture?:boolean}).isTexture&&!seen.has(t)&&isHtmlCanvas((t.source as {data:unknown}).data)){seen.add(t);try{renderer.initTexture!(t);texFreeStats.preuploaded++;}catch{}}}});
}
