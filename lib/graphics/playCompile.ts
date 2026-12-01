import type * as T from 'three';

/**
 * lag_compile (lib/lagSwitches.ts, comic-look audit HITCHES-DEC1 item 2): shader programs first compiled in play cost 0.4-0.9 s of
 * hitches per session and a 900 ms first frame. The title-screen warm (lib/town/islandWarm.ts) compiles the WARM scene only; Town's
 * own characters, effects, match rings, the train glass and so on were compiled at their first draw.
 *
 * Right after Town's first frame (so the lights, fog and night pools are in the state the frame drew them with: a compile before
 * frame 0 saw the night floodlights' 4 spot lights, which the first update hides, and every program key missed), with the loading card
 * held up: one `compileAsync` of the island's pooled materials (`isPoolMaterialObject`: comic effects, bean rigs, pickup glints, shirt
 * numbers), visible or hidden. Measured in a phone-profile probe (Dec 1): +63 programs; every NAMED program first compiled in play went
 * away (bean rigs of match players, comic-fx jet / sparkle / stroke / match-ring / knockout-ring / shock / frame-burst, pickup-glint);
 * ~33 unnamed ones (shadow depth variants, area meshes) remain. A whole-scene compile removed ~28 more but added +115 programs, ~87 of
 * which a 3-minute route never drew (GPU / driver memory on the phone), so it is not used.
 * Without KHR_parallel_shader_compile (iOS) the GPU driver's link wait is paid at the program's first use, so the new programs are then
 * "touched" (getUniforms: the link status + uniform read three does at first use) in 30 ms slices, one slice per animation frame, until
 * all are done or the time cap is reached; what is left links at its first draw as before. Beacon: `compile:<n> <ms>`.
 *
 * Programs that still appear during play are logged once each by material name on non-production hosts (`watchNewPrograms`), so the
 * list of pools to add can be completed.
 */
type Prog={name?:string;cacheKey?:string;getUniforms?:()=>unknown;getAttributes?:()=>unknown};
const programs=(r:T.WebGLRenderer):Prog[]=>((r.info as unknown as {programs?:Prog[]|null}).programs)??[];
export const COMPILE_CAP_MS=1500, COMPILE_SLICE_MS=30;
export type PlayCompile={pending:()=>boolean;dispose:()=>void};
const POOL_MATERIAL=/^(comic-fx|bean-|pickup-glint|shirt-number)/;
/** The pooled materials compiled ahead (by material name). */
export function isPoolMaterialObject(o:T.Object3D):boolean{
 const m=(o as T.Mesh).material as T.Material|T.Material[]|undefined;if(!m)return false;
 if(Array.isArray(m)){for(const x of m)if(POOL_MATERIAL.test(x.name||''))return true;return false;}
 return POOL_MATERIAL.test(m.name||'');
}
/** `want`: which meshes to compile (all of the scene's, visible or not, that pass it), with the scene's current lights / fog. */
export function createPlayCompile(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,report:(line:string)=>void,want:(o:T.Object3D)=>boolean=()=>true,capMs=COMPILE_CAP_MS):PlayCompile{
 let state:0|1|2|3=0,t0=0,before=0,queue:Prog[]=[],disposed=false;
 const finish=(why:string)=>{if(state===3)return;state=3;queue=[];const n=programs(renderer).length-before;try{report(`compile:${n} ${Math.round(performance.now()-t0)}${why}`);}catch{}};
 return {
  pending(){
   if(state===3||disposed)return false;
   const now=performance.now();
   if(state===0){
    state=1;t0=now;before=programs(renderer).length;
    let job:Promise<unknown>;
    try{
     // three's compile(scene, camera, targetScene) gathers the lights from targetScene and walks `scene.traverse` for meshes: a
     // stand-in whose traverse yields only the wanted meshes (its own traverseVisible, used for extra lights, yields nothing)
     const only={traverse:(cb:(o:T.Object3D)=>void)=>scene.traverse(o=>{if(want(o))cb(o);}),traverseVisible:()=>{}} as unknown as T.Object3D;
     job=renderer.compileAsync(only,camera,scene);
    }catch{finish(' err');return false;}
    job.then(()=>{if(state===1){state=2;queue=programs(renderer).slice(before);}},()=>{if(state===1)finish(' err');});
    return true;
   }
   if(now-t0>=capMs){finish(' cap');return false;}
   if(state===2){
    const end=now+COMPILE_SLICE_MS;
    while(queue.length&&performance.now()<end){const p=queue.shift()!;try{p.getUniforms?.();p.getAttributes?.();}catch{}}
    if(!queue.length){finish('');return false;}
   }
   return true;
  },
  dispose(){disposed=true;},
 };
}
/** Non-production hosts: every `everyMs`, log programs created since the last look (once each, by material name or cache key). A
 *  1 s interval over an array of ~100-130 programs: dev hosts only, never on the live site. */
export function watchNewPrograms(renderer:T.WebGLRenderer,log:(names:string[])=>void,everyMs=1000):()=>void{
 const seen=new WeakSet<Prog>();for(const p of programs(renderer))seen.add(p);
 const id=setInterval(()=>{try{const fresh:string[]=[];for(const p of programs(renderer))if(!seen.has(p)){seen.add(p);fresh.push(p.name||('#'+String(p.cacheKey??'').slice(0,48)));}if(fresh.length)log(fresh);}catch{}},everyMs);
 return ()=>clearInterval(id);
}
