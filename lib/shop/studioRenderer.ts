import * as T from 'three';
import {plainRender} from '../graphics/comicLook';
/**
 * Rooms R4 (Kit Shop in the island page, `room_inpage`): the three studios (jersey / boots / ball) each made their OWN WebGLRenderer.
 * In the island page that would be a second WebGL context alive next to the island's on a phone. While the in-page shop is the view,
 * setStudioHost(islandRenderer) makes studioRenderer() return a stand-in that draws the studio on the ISLAND's renderer instead:
 *  - the studio's "canvas" frame goes into an offscreen RGBA target (MSAA when the studio asked for antialias) sized to the studio's
 *    own canvas and pixel ratio, with the studio's clear colour / alpha, tone mapping, exposure and output colour space applied only
 *    for its own calls (the island's render state is put back after every call);
 *  - after each frame the pixels are copied into the studio's canvas through a 2D context (readPixels, un-premultiplied, row-flipped),
 *    so the transparent background, the CSS stage behind it and the exact design colours are as on the /shop page;
 *  - render() is the island renderer's PLAIN render (lib/graphics/comicLook.ts plainRender): no comic bands, no ink pass, like the
 *    studio's own renderer;
 *  - dispose / forceContextLoss free the target only (never the island renderer); renderLists.dispose is a no-op.
 * Cost (documented, heat): one readPixels + one putImageData per studio frame; studios draw on demand only (sleep at rest, 30 fps cap
 * on phones: lib/shop/studioFrameCap.ts). Without a host (the /shop page, the switch off) studioRenderer() is `new WebGLRenderer`.
 */
let host:T.WebGLRenderer|null=null;
export function setStudioHost(r:T.WebGLRenderer|null){host=r;}
export function studioHost(){return host;}
/** Live stand-ins (tests / probes): how many studio renderers draw through the island renderer right now. */
let live=0;export const studioHostedCount=()=>live;

export function studioRenderer(params:T.WebGLRendererParameters={}):T.WebGLRenderer{
 if(!host)return new T.WebGLRenderer(params);
 return hostedStudioRenderer(host,params);
}

function hostedStudioRenderer(real:T.WebGLRenderer,params:T.WebGLRendererParameters):T.WebGLRenderer{
 const canvas=(params.canvas as HTMLCanvasElement|undefined)??document.createElement('canvas');
 const ctx=canvas.getContext('2d');
 const draw=plainRender(real);
 let pr=1,w=1,h=1,dead=false,logical:T.WebGLRenderTarget|null=null;
 const clear=new T.Color(0,0,0);let clearAlpha=params.alpha?0:1;
 const own={toneMapping:T.NoToneMapping as T.ToneMapping,toneMappingExposure:1,outputColorSpace:T.SRGBColorSpace as T.ColorSpace,autoClear:true};
 let present:T.WebGLRenderTarget|null=null,buf:Uint8Array|null=null,img:ImageData|null=null;
 const bw=()=>Math.max(1,Math.round(w*pr)),bh=()=>Math.max(1,Math.round(h*pr));
 function target(){const W=bw(),H=bh();
  if(!present){present=new T.WebGLRenderTarget(W,H,{samples:params.antialias?4:0,depthBuffer:true,colorSpace:T.SRGBColorSpace});present.texture.internalFormat='RGBA8';
   // flagged XR so three writes the finished picture (tone curve + output colour space) as it would to a canvas
   (present as unknown as {isXRRenderTarget:boolean}).isXRRenderTarget=true;live++;}
  else if(present.width!==W||present.height!==H)present.setSize(W,H);
  present.texture.colorSpace=own.outputColorSpace;return present;}
 // The island's render state around every studio call.
 const keepColor=new T.Color();
 function run<R>(fn:()=>R):R{
  const prev={target:real.getRenderTarget(),tone:real.toneMapping,exposure:real.toneMappingExposure,space:real.outputColorSpace,autoClear:real.autoClear,shadows:real.shadowMap.enabled,alpha:real.getClearAlpha()};real.getClearColor(keepColor);
  const keep=keepColor.clone();
  try{real.toneMapping=own.toneMapping;real.toneMappingExposure=own.toneMappingExposure;real.outputColorSpace=own.outputColorSpace;real.autoClear=own.autoClear;real.shadowMap.enabled=false;real.setClearColor(clear,clearAlpha);
   real.setRenderTarget(logical??target());return fn();}
  finally{real.setRenderTarget(prev.target);real.toneMapping=prev.tone;real.toneMappingExposure=prev.exposure;real.outputColorSpace=prev.space;real.autoClear=prev.autoClear;real.shadowMap.enabled=prev.shadows;real.setClearColor(keep,prev.alpha);}
 }
 /** The present target's pixels into the studio canvas (premultiplied in the target -> straight alpha for ImageData; GL rows bottom-up). */
 function blit(){if(!present||!ctx)return;const W=present.width,H=present.height;
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;img=null;}
  if(!buf||buf.length!==W*H*4)buf=new Uint8Array(W*H*4);if(!img)img=ctx.createImageData(W,H);
  real.readRenderTargetPixels(present,0,0,W,H,buf);
  const out=img.data,row=W*4;
  for(let y=0;y<H;y++){const s=(H-1-y)*row,d=y*row;for(let i=0;i<row;i+=4){const a=buf[s+i+3];
   if(a===255||a===0){out[d+i]=buf[s+i];out[d+i+1]=buf[s+i+1];out[d+i+2]=buf[s+i+2];out[d+i+3]=a;}
   else{const k=255/a;out[d+i]=Math.min(255,buf[s+i]*k);out[d+i+1]=Math.min(255,buf[s+i+1]*k);out[d+i+2]=Math.min(255,buf[s+i+2]*k);out[d+i+3]=a;}}}
  ctx.putImageData(img,0,0);}
 const overrides:Record<string|symbol,unknown>={
  domElement:canvas,
  setPixelRatio(v:number){pr=v||1;},
  getPixelRatio(){return pr;},
  setSize(width:number,height:number,updateStyle=true){w=Math.max(1,width);h=Math.max(1,height);if(updateStyle){canvas.style.width=`${width}px`;canvas.style.height=`${height}px`;}if(present)target();},
  getSize(t:T.Vector2){return t.set(w,h);},
  getDrawingBufferSize(t:T.Vector2){return t.set(bw(),bh());},
  setClearColor(c:T.ColorRepresentation,a?:number){clear.set(c);if(a!==undefined)clearAlpha=a;},
  getClearColor(t:T.Color){return t.copy(clear);},
  getClearAlpha(){return clearAlpha;},
  setClearAlpha(a:number){clearAlpha=a;},
  setRenderTarget(t:T.WebGLRenderTarget|null){logical=t;},
  getRenderTarget(){return logical;},
  render(scene:T.Object3D,camera:T.Camera){if(dead)return;const toCanvas=!logical;run(()=>draw(scene,camera));if(toCanvas)blit();},
  clear(color=true,depth=true,stencil=true){if(dead)return;run(()=>real.clear(color,depth,stencil));},
  compile(scene:T.Object3D,camera:T.Camera){return run(()=>real.compile(scene,camera));},
  readRenderTargetPixels(...a:Parameters<T.WebGLRenderer['readRenderTargetPixels']>){return real.readRenderTargetPixels(...a);},
  copyTextureToTexture(...a:Parameters<T.WebGLRenderer['copyTextureToTexture']>){return real.copyTextureToTexture(...a);},
  renderLists:{dispose(){/* the island's lists stay */},get:(...a:unknown[])=>(real.renderLists.get as (...x:unknown[])=>unknown)(...a)},
  dispose(){if(dead)return;dead=true;if(present){present.dispose();present=null;live--;}buf=null;img=null;},
  forceContextLoss(){/* never the island's context */},
  /** Probe hook: true = this studio draws through the island renderer. */
  isStudioStandIn:true,
 };
 const props=new Set(['toneMapping','toneMappingExposure','outputColorSpace','autoClear']);
 return new Proxy(real,{
  get(t,k){if(props.has(k as string))return own[k as keyof typeof own];if(k in overrides)return overrides[k];const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v;},
  set(t,k,v){if(props.has(k as string)){(own as Record<string,unknown>)[k as string]=v;return true;}return Reflect.set(t,k,v,t);},
 }) as T.WebGLRenderer;
}
