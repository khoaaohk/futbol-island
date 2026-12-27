import type * as T from 'three';

/**
 * three.js r169's `WebGLRenderer.compileAsync` polls the compiled materials every 10 ms with
 * `properties.get(material).currentProgram.isReady()`. A material disposed while that poll still holds it (its properties are
 * removed on 'dispose', so `currentProgram` is undefined), or a renderer disposed under it, throws
 * "Cannot read properties of undefined (reading 'isReady')" inside a setTimeout: an uncaught page error, not a rejected promise,
 * so the callers' `.catch` never sees it. Seen intermittently in headless captures in both looks (Nov 28 2026): the warm-up's
 * compile (islandWarm.ts) and Town's one-off warms (the train, the ride splash) poll while the island swaps or frees materials.
 *
 * Three r169 assigns compileAsync in its constructor. Install the guard on each island renderer before the shadow kernel
 * captures the method, and preserve that wrapper when Town takes the title's renderer.
 */
type IslandRenderer=T.WebGLRenderer&{__safeCompileAsync?:true;__busy?:()=>boolean};
export function installSafeCompileAsync(r:IslandRenderer){
 if(r.__safeCompileAsync)return;
 r.__safeCompileAsync=true;
 r.compileAsync=(scene,camera,targetScene=null)=>{
  const materials=r.compile(scene,camera,targetScene),props=r.properties;
  return new Promise<T.Object3D>(resolve=>{
   let skips=100; // Defer status queries for up to 100 poll intervals while firstDraw.ts occupies the driver.
   const check=()=>{
    if(materials.size&&skips>0&&r.__busy?.()){skips--;setTimeout(check,10);return;}
    materials.forEach(m=>{
     try{
      const p=(props.get(m) as {currentProgram?:{isReady:()=>boolean}}).currentProgram;
      if(p&&!p.isReady())return;
     }catch{/* This material or its renderer was released during the wait. */}
     materials.delete(m);
    });
    if(materials.size===0)resolve(scene);
    else setTimeout(check,10);
   };
   if(r.extensions.get('KHR_parallel_shader_compile')!==null)check();
   else setTimeout(check,10);
  });
 };
}
