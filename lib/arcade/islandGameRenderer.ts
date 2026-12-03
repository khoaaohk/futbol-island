import * as T from 'three';
import {plainCompile,plainRender} from '../graphics/comicLook';
/**
 * Arcade games in-page (lib/arcade/gameHost.ts): a stand-in WebGLRenderer for a FULL-SCREEN 3D arcade game (the shared arcade stage,
 * lib/arcade/arcadeStage.ts) that draws DIRECTLY onto the island's canvas with the island's renderer. One WebGL context for the page
 * (iPhones lose or refuse a second one next to the island's ~1 GB), no copy per frame (unlike lib/rooms/hostedViewerRenderer.ts, which
 * reads pixels back into a small viewer's 2D canvas: fine for a toy, ~3 MB per frame for a full-screen game).
 * How: the game keeps its own <canvas> (layout, pointer picking, focus) but never takes a context on it, so it is transparent; the
 * island canvas under it (the arcade room is paused: its loop sleeps) shows what the game draws. Each of the game's render / clear /
 * compile calls runs with the GAME's render state (tone mapping, exposure, colour space, clear colour, shadow switch) and a viewport +
 * scissor on the game canvas's rectangle inside the island canvas; the island's state is put back after every call, so the island and
 * the room find their renderer exactly as they left it.
 * Size: the drawing buffer is the island's (its own pixel ratio / render scale: heat budget); setSize / setPixelRatio are virtual, and
 * getPixelRatio / getDrawingBufferSize report what is really drawn, so pixel-based shaders (tennis sky, comic dots) stay right.
 * dispose / forceContextLoss free nothing of the island's (the game's own geometries / materials / textures are disposed by its stage).
 */
let live=0;export const islandGameRendererCount=()=>live;
export function islandGameRenderer(real:T.WebGLRenderer,params:T.WebGLRendererParameters):T.WebGLRenderer{
 const canvas=(params.canvas as HTMLCanvasElement|undefined)??document.createElement('canvas');
 const base=plainRender(real),island=real.domElement;
 let dead=false,logical:T.WebGLRenderTarget|null=null,vw=1,vh=1;live++;
 const clear=new T.Color(0,0,0);let clearAlpha=params.alpha?0:1;
 const own={toneMapping:T.NoToneMapping as T.ToneMapping,toneMappingExposure:1,outputColorSpace:T.SRGBColorSpace as T.ColorSpace,autoClear:true};
 const shadow={enabled:false,type:real.shadowMap.type,autoUpdate:true,needsUpdate:false};
 const islandSize=new T.Vector2(),keepVp=new T.Vector4(),keepSc=new T.Vector4(),keepColor=new T.Color();
 /** Island pixels per CSS pixel actually drawn (the island's drawing buffer over its canvas's layout size). */
 const ratio=()=>{real.getDrawingBufferSize(islandSize);return island.clientWidth>0?islandSize.x/island.clientWidth:real.getPixelRatio();};
 /** The game canvas's rectangle in the island renderer's own units (CSS px of its setSize; y from the bottom, as setViewport wants). */
 function rect(){const g=canvas.getBoundingClientRect(),i=island.getBoundingClientRect();real.getSize(islandSize);
  const sx=i.width>0?islandSize.x/i.width:1,sy=i.height>0?islandSize.y/i.height:1;
  return {x:(g.left-i.left)*sx,y:(i.bottom-g.bottom)*sy,w:Math.max(1,g.width*sx),h:Math.max(1,g.height*sy)};}
 function run<R>(fn:()=>R,toCanvas:boolean):R{
  const sm=real.shadowMap,prev={target:real.getRenderTarget(),tone:real.toneMapping,exposure:real.toneMappingExposure,space:real.outputColorSpace,autoClear:real.autoClear,
   sh:{enabled:sm.enabled,type:sm.type,autoUpdate:sm.autoUpdate,needsUpdate:sm.needsUpdate},alpha:real.getClearAlpha(),scissor:real.getScissorTest()};
  real.getClearColor(keepColor);const keep=keepColor.clone();real.getViewport(keepVp);real.getScissor(keepSc);const vp=keepVp.clone(),sc=keepSc.clone();
  try{real.toneMapping=own.toneMapping;real.toneMappingExposure=own.toneMappingExposure;real.outputColorSpace=own.outputColorSpace;real.autoClear=own.autoClear;
   sm.enabled=shadow.enabled;sm.type=shadow.type;sm.autoUpdate=shadow.autoUpdate;sm.needsUpdate=shadow.needsUpdate;real.setClearColor(clear,clearAlpha);
   real.setRenderTarget(logical);
   if(toCanvas&&!logical){const r=rect();real.setViewport(r.x,r.y,r.w,r.h);real.setScissor(r.x,r.y,r.w,r.h);real.setScissorTest(true);}
   return fn();}
  finally{shadow.needsUpdate=sm.needsUpdate;real.setRenderTarget(prev.target);real.setViewport(vp);real.setScissor(sc);real.setScissorTest(prev.scissor);
   real.toneMapping=prev.tone;real.toneMappingExposure=prev.exposure;real.outputColorSpace=prev.space;real.autoClear=prev.autoClear;
   sm.enabled=prev.sh.enabled;sm.type=prev.sh.type;sm.autoUpdate=prev.sh.autoUpdate;sm.needsUpdate=prev.sh.needsUpdate;real.setClearColor(keep,prev.alpha);}
 }
 let frames=0;
 const ownRender=(scene:T.Object3D,camera:T.Camera)=>{if(dead)return;run(()=>base(scene,camera),true);if(!logical)frames++;};
 /* plain chunks (as `base` draws) and the target scene passed on (lib/arcade/gameWarm.ts compiles one object at a time against the
  * game scene's lights: dropping it compiled 0-light programs) */
 const ownCompile=(scene:T.Object3D,camera:T.Camera,targetScene:T.Object3D|null=null)=>run(()=>plainCompile(real)(scene,camera,targetScene as T.Scene|null),false);
 const assignable:Record<string,unknown>={render:ownRender,compile:ownCompile};
 const overrides:Record<string|symbol,unknown>={
  domElement:canvas,shadowMap:shadow,
  setPixelRatio(){/* the island's drawing buffer is used as it is */},getPixelRatio(){return ratio();},
  setSize(width:number,height:number){vw=Math.max(1,width);vh=Math.max(1,height);},
  getSize(t:T.Vector2){return t.set(vw,vh);},getDrawingBufferSize(t:T.Vector2){const k=ratio();return t.set(Math.max(1,Math.round(vw*k)),Math.max(1,Math.round(vh*k)));},
  setClearColor(c:T.ColorRepresentation,a?:number){clear.set(c);if(a!==undefined)clearAlpha=a;},getClearColor(t:T.Color){return t.copy(clear);},
  getClearAlpha(){return clearAlpha;},setClearAlpha(a:number){clearAlpha=a;},
  setRenderTarget(t:T.WebGLRenderTarget|null){logical=t;},getRenderTarget(){return logical;},
  clear(color=true,depth=true,stencil=true){if(dead)return;run(()=>real.clear(color,depth,stencil),true);},
  compileAsync(scene:T.Object3D,camera:T.Camera,targetScene:T.Object3D|null=null){ownCompile(scene,camera,targetScene);return Promise.resolve(scene);},
  renderLists:{dispose(){/* the island's lists stay */},get:(...a:unknown[])=>(real.renderLists.get as (...x:unknown[])=>unknown)(...a)},
  dispose(){if(dead)return;dead=true;live--;},
  forceContextLoss(){/* never the island's context */},
  /** Probe hooks: true = this game draws through the island renderer; frames drawn to the island canvas. */
  isIslandGameStandIn:true,get islandFrames(){return frames;},
 };
 const props=new Set(['toneMapping','toneMappingExposure','outputColorSpace','autoClear']);
 return new Proxy(real,{
  get(t,k){if(props.has(k as string))return own[k as keyof typeof own];if(k in assignable)return assignable[k as string];if(k in overrides)return k==='islandFrames'?frames:overrides[k];const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v;},
  set(t,k,v){if(props.has(k as string)){(own as Record<string,unknown>)[k as string]=v;return true;}if(k in assignable){assignable[k as string]=v;return true;}if(k in overrides)return true;return Reflect.set(t,k,v,t);},
 }) as T.WebGLRenderer;
}
