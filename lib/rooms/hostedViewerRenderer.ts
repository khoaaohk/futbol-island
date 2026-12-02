import * as T from 'three';
import {plainRender} from '../graphics/comicLook';
/**
 * Rooms R5 (Arcade room in the island page, `room_inpage`): a stand-in renderer for an in-room 3D viewer (the gashapon toy viewer,
 * lib/gashapon/toyViewer.ts) that would otherwise make its OWN WebGLRenderer = a second WebGL context alive next to the island's on a
 * phone. Same idea as the Kit Shop studios' stand-in (rooms-shop lib/shop/studioRenderer.ts; merge: fold that one into this file), plus
 * what the toy viewer needs on top: its comic preview look ASSIGNS renderer.render / renderer.compile (kept on the stand-in, never on the
 * island renderer), it reads getCurrentViewport (the stand-in's own size) and it turns shadows on with its own type (a virtual shadowMap,
 * applied only for its own calls).
 *  - frames go to an offscreen RGBA target (MSAA when antialias was asked) at the viewer canvas's own size / pixel ratio, with its clear
 *    colour / alpha, tone mapping, exposure, colour space and shadow settings applied only for its calls (the island's put back after);
 *  - after each frame to the "canvas" the pixels are copied into the viewer's canvas through a 2D context (readPixels, un-premultiplied,
 *    row-flipped): the transparent background and the CSS stage behind it look as with its own renderer;
 *  - render() is the island renderer's PLAIN render (comicLook plainRender: no island bands / ink pass), like the viewer's own renderer;
 *  - dispose / forceContextLoss free the target only (never the island renderer).
 * Cost (documented, heat): one readPixels + putImageData per viewer frame at the viewer's drawing-buffer size (the toy viewer is
 * full-screen: ~0.74 Mpx at 1.5x on a 390x844 phone, ~3 MB per frame); the viewer sleeps at rest and caps its frame rate, and the room
 * and island draw nothing while it covers them.
 */
let live=0;export const hostedViewerCount=()=>live;
export function hostedViewerRenderer(real:T.WebGLRenderer,params:T.WebGLRendererParameters):T.WebGLRenderer{
 const canvas=(params.canvas as HTMLCanvasElement|undefined)??document.createElement('canvas');
 const ctx=canvas.getContext('2d');
 const base=plainRender(real);
 let pr=1,w=1,h=1,dead=false,logical:T.WebGLRenderTarget|null=null;
 const clear=new T.Color(0,0,0);let clearAlpha=params.alpha?0:1;
 const own={toneMapping:T.NoToneMapping as T.ToneMapping,toneMappingExposure:1,outputColorSpace:T.SRGBColorSpace as T.ColorSpace,autoClear:true};
 const shadow={enabled:false,type:real.shadowMap.type,autoUpdate:true,needsUpdate:false};
 let present:T.WebGLRenderTarget|null=null,buf:Uint8Array|null=null,img:ImageData|null=null;
 const bw=()=>Math.max(1,Math.round(w*pr)),bh=()=>Math.max(1,Math.round(h*pr));
 function target(){const W=bw(),H=bh();
  if(!present){present=new T.WebGLRenderTarget(W,H,{samples:params.antialias?4:0,depthBuffer:true,colorSpace:T.SRGBColorSpace});present.texture.internalFormat='RGBA8';
   (present as unknown as {isXRRenderTarget:boolean}).isXRRenderTarget=true;live++;}// XR-flagged: three writes the finished picture as to a canvas
  else if(present.width!==W||present.height!==H)present.setSize(W,H);
  present.texture.colorSpace=own.outputColorSpace;return present;}
 const keepColor=new T.Color();
 function run<R>(fn:()=>R):R{
  const sm=real.shadowMap,prev={target:real.getRenderTarget(),tone:real.toneMapping,exposure:real.toneMappingExposure,space:real.outputColorSpace,autoClear:real.autoClear,
   sh:{enabled:sm.enabled,type:sm.type,autoUpdate:sm.autoUpdate,needsUpdate:sm.needsUpdate},alpha:real.getClearAlpha()};real.getClearColor(keepColor);const keep=keepColor.clone();
  try{real.toneMapping=own.toneMapping;real.toneMappingExposure=own.toneMappingExposure;real.outputColorSpace=own.outputColorSpace;real.autoClear=own.autoClear;
   sm.enabled=shadow.enabled;sm.type=shadow.type;sm.autoUpdate=shadow.autoUpdate;sm.needsUpdate=shadow.needsUpdate;real.setClearColor(clear,clearAlpha);
   real.setRenderTarget(logical??target());return fn();}
  finally{shadow.needsUpdate=sm.needsUpdate;real.setRenderTarget(prev.target);real.toneMapping=prev.tone;real.toneMappingExposure=prev.exposure;real.outputColorSpace=prev.space;real.autoClear=prev.autoClear;
   sm.enabled=prev.sh.enabled;sm.type=prev.sh.type;sm.autoUpdate=prev.sh.autoUpdate;sm.needsUpdate=prev.sh.needsUpdate;real.setClearColor(keep,prev.alpha);}
 }
 function blit(){if(!present||!ctx)return;const W=present.width,H=present.height;
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;img=null;}
  if(!buf||buf.length!==W*H*4)buf=new Uint8Array(W*H*4);if(!img)img=ctx.createImageData(W,H);
  real.readRenderTargetPixels(present,0,0,W,H,buf);
  const out=img.data,row=W*4;
  for(let y=0;y<H;y++){const s=(H-1-y)*row,d=y*row;for(let i=0;i<row;i+=4){const a=buf[s+i+3];
   if(a===255||a===0){out[d+i]=buf[s+i];out[d+i+1]=buf[s+i+1];out[d+i+2]=buf[s+i+2];out[d+i+3]=a;}
   else{const k=255/a;out[d+i]=Math.min(255,buf[s+i]*k);out[d+i+1]=Math.min(255,buf[s+i+1]*k);out[d+i+2]=Math.min(255,buf[s+i+2]*k);out[d+i+3]=a;}}}
  ctx.putImageData(img,0,0);}
 /** The stand-in's own render / compile (a look may replace them: see `assignable`). */
 const ownRender=(scene:T.Object3D,camera:T.Camera)=>{if(dead)return;const toCanvas=!logical;run(()=>base(scene,camera));if(toCanvas)blit();};
 const ownCompile=(scene:T.Object3D,camera:T.Camera)=>run(()=>real.compile(scene,camera));
 const assignable:Record<string,unknown>={render:ownRender,compile:ownCompile};
 const overrides:Record<string|symbol,unknown>={
  domElement:canvas,shadowMap:shadow,
  setPixelRatio(v:number){pr=v||1;},getPixelRatio(){return pr;},
  setSize(width:number,height:number,updateStyle=true){w=Math.max(1,width);h=Math.max(1,height);if(updateStyle){canvas.style.width=`${width}px`;canvas.style.height=`${height}px`;}if(present)target();},
  getSize(t:T.Vector2){return t.set(w,h);},getDrawingBufferSize(t:T.Vector2){return t.set(bw(),bh());},
  getCurrentViewport(t:T.Vector4){const lt=logical;return lt?t.copy(lt.viewport):t.set(0,0,bw(),bh());},
  setClearColor(c:T.ColorRepresentation,a?:number){clear.set(c);if(a!==undefined)clearAlpha=a;},getClearColor(t:T.Color){return t.copy(clear);},
  getClearAlpha(){return clearAlpha;},setClearAlpha(a:number){clearAlpha=a;},
  setRenderTarget(t:T.WebGLRenderTarget|null){logical=t;},getRenderTarget(){return logical;},
  clear(color=true,depth=true,stencil=true){if(dead)return;run(()=>real.clear(color,depth,stencil));},
  compileAsync(scene:T.Object3D,camera:T.Camera){ownCompile(scene,camera);return Promise.resolve(scene);},
  readRenderTargetPixels(...a:Parameters<T.WebGLRenderer['readRenderTargetPixels']>){return real.readRenderTargetPixels(...a);},
  renderLists:{dispose(){/* the island's lists stay */},get:(...a:unknown[])=>(real.renderLists.get as (...x:unknown[])=>unknown)(...a)},
  dispose(){if(dead)return;dead=true;if(present){present.dispose();present=null;live--;}buf=null;img=null;},
  forceContextLoss(){/* never the island's context */},
  /** Probe hook: true = this viewer draws through the island renderer. */
  isViewerStandIn:true,
 };
 const props=new Set(['toneMapping','toneMappingExposure','outputColorSpace','autoClear']);
 return new Proxy(real,{
  get(t,k){if(props.has(k as string))return own[k as keyof typeof own];if(k in assignable)return assignable[k as string];if(k in overrides)return overrides[k];const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v;},
  set(t,k,v){if(props.has(k as string)){(own as Record<string,unknown>)[k as string]=v;return true;}if(k in assignable){assignable[k as string]=v;return true;}if(k in overrides)return true;return Reflect.set(t,k,v,t);},
 }) as T.WebGLRenderer;
}
