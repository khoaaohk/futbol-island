import * as T from 'three';

/**
 * three.js r169's `WebGLRenderer.compileAsync` polls the compiled materials every 10 ms with
 * `properties.get(material).currentProgram.isReady()`. A material disposed while that poll still holds it (its properties are
 * removed on 'dispose', so `currentProgram` is undefined), or a renderer disposed under it, throws
 * "Cannot read properties of undefined (reading 'isReady')" inside a setTimeout: an uncaught page error, not a rejected promise,
 * so the callers' `.catch` never sees it. Seen intermittently in headless captures in both looks (Nov 28 2026): the warm-up's
 * compile (islandWarm.ts) and Town's one-off warms (the train, the ride splash) poll while the island swaps or frees materials.
 *
 * Same behaviour, one guard: a material with no program left is dropped from the poll (nothing to wait for). Installed once on the
 * prototype at import (before any renderer is made), so every caller and the shadow-kernel / comic wrappers get it.
 */
type Poll=T.WebGLRenderer&{__safeCompileAsync?:true;/** lib/graphics/firstDraw.ts: the driver makes pipelines: an answer would stand behind them, and the page with it (Safari's title stood still for 70 to 140 ms at each question) */__busy?:()=>boolean};
const proto=T.WebGLRenderer.prototype as Poll;
if(!proto.__safeCompileAsync){proto.__safeCompileAsync=true;
 proto.compileAsync=function(this:T.WebGLRenderer,scene:T.Object3D,camera:T.Camera,targetScene:T.Scene|null=null){
  const materials=this.compile(scene,camera,targetScene),props=this.properties,parallel=this.extensions.get('KHR_parallel_shader_compile')!==null;
  return new Promise<T.Object3D>(resolve=>{let later=100;/* a second at most */
   const check=()=>{if((this as Poll).__busy?.()&&later-->0){setTimeout(check,10);return;}materials.forEach(m=>{let ready=true;try{const p=(props.get(m) as {currentProgram?:{isReady:()=>boolean}}).currentProgram;ready=!p||p.isReady();}catch{ready=true;}if(ready)materials.delete(m);});
    if(materials.size===0){resolve(scene);return;}setTimeout(check,10);};
   if(parallel)check();else setTimeout(check,10);});
 } as T.WebGLRenderer['compileAsync'];}
export const safeCompileAsyncInstalled=()=>proto.__safeCompileAsync===true;
