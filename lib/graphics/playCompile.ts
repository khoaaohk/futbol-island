import type * as T from 'three';

/**
 * lag_compile (lib/lagSwitches.ts, comic-look audit HITCHES-DEC1 item 2): shader programs first compiled in play cost 0.4-0.9 s of
 * hitches per session and a 900 ms first frame. The title-screen warm (lib/town/islandWarm.ts) compiles the WARM scene only; Town's
 * own characters, effects, match rings, the train glass and so on were compiled at their first draw.
 *
 * Before Town's first frame, behind the loading card: one `compileAsync(scene, camera)` on Town's REAL scene. three r169's compile
 * walks every mesh whether visible or not (hidden pools included), with the frame's real lights, so the program keys match the first
 * draws. Without KHR_parallel_shader_compile (iOS) the GPU driver's link wait is paid at the program's first use, so the new programs
 * are then "touched" (getUniforms: the link status + uniform read three does at first use) in 30 ms slices, one slice per animation
 * frame, until all are done or the time cap is reached; what is left links at its first draw as before. Beacon: `compile:<n> <ms>`.
 *
 * Programs that still appear during play are logged once each by material name on non-production hosts (`watchNewPrograms`), so the
 * list of pools to add can be completed.
 */
type Prog={name?:string;cacheKey?:string;getUniforms?:()=>unknown;getAttributes?:()=>unknown};
const programs=(r:T.WebGLRenderer):Prog[]=>((r.info as unknown as {programs?:Prog[]|null}).programs)??[];
export const COMPILE_CAP_MS=1500, COMPILE_SLICE_MS=30;
export type PlayCompile={pending:()=>boolean;dispose:()=>void};
/** `extras`: objects outside the scene graph to compile with it (each compiled with the scene's lights). */
export function createPlayCompile(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,report:(line:string)=>void,extras:()=>T.Object3D[]=()=>[],capMs=COMPILE_CAP_MS):PlayCompile{
 let state:0|1|2|3=0,t0=0,before=0,queue:Prog[]=[],touched=0,disposed=false;
 const finish=(why:string)=>{if(state===3)return;state=3;queue=[];const n=programs(renderer).length-before;try{report(`compile:${n} ${Math.round(performance.now()-t0)}${why}`);}catch{}};
 return {
  pending(){
   if(state===3||disposed)return false;
   const now=performance.now();
   if(state===0){
    state=1;t0=now;before=programs(renderer).length;
    let job:Promise<unknown>;
    try{
     const jobs:Promise<unknown>[]=[renderer.compileAsync(scene,camera)];
     for(const o of extras())if(o&&!o.parent)jobs.push(renderer.compileAsync(o,camera,scene));
     job=Promise.all(jobs);
    }catch{finish(' err');return false;}
    job.then(()=>{if(state===1){state=2;queue=programs(renderer).slice(before);}},()=>{if(state===1)finish(' err');});
    return true;
   }
   if(now-t0>=capMs){finish(' cap');return false;}
   if(state===2){
    const end=now+COMPILE_SLICE_MS;
    while(queue.length&&performance.now()<end){const p=queue.shift()!;try{p.getUniforms?.();p.getAttributes?.();touched++;}catch{}}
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
