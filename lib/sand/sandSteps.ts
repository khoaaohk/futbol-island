/**
 * Opening a sand castle without a freeze (Dec 23 2026; it was one stop of 2.8 s): what makes the view (sandRoom.ts, sandEnginePhysics.ts,
 * sandPhysics.ts, sandFoam.ts) is written as steps. A plain `yield` = the page may draw here. `yield {mats}` or `yield {scene, cam}` = these
 * programs are drawn with next: they are asked for together, the graphics driver makes them beside the game, and the next step runs when they
 * are there. The island plays on meanwhile. `atOnce` runs the same steps in one go (tests, `?sand_at_once=1`): the same castle either way.
 */
import type * as T from 'three';
export type SandStep=void|{/** drawn on a target: the program does not depend on what else is in the scene */mats?:readonly T.Material[];/** or everything in a scene, hidden things too, as `cam` draws it */scene?:T.Scene;cam?:T.Camera;/** where it is drawn (left out: the canvas) */target?:T.WebGLRenderTarget;/** a thing of the island's own scene: its program is made inside an island frame (its lights, its target) */beside?:T.Object3D};
export type SandSteps<R>=Generator<SandStep,R,unknown>;
export function atOnce<R>(g:SandSteps<R>):R{for(;;){const r=g.next();if(r.done)return r.value;}}
type Prog={isReady?:()=>boolean;getUniforms:()=>unknown;getAttributes:()=>unknown};
export type SlowPorts={/** asks for the programs of `o` as part of `scene`, without waiting */compile:(o:T.Object3D,cam:T.Camera,scene:T.Scene)=>unknown;/** a scene that holds these materials */carry:(m:readonly T.Material[])=>{scene:T.Scene;cam:T.Camera};programs:(m:T.Material)=>Iterable<Prog>;target:(t:T.WebGLRenderTarget|null)=>void;beside?:(o:T.Object3D)=>Promise<void>;/** false = not wanted any more */wanted:()=>boolean;now?:()=>number;pause?:(ms:number)=>Promise<void>};
/** longest piece of work in one go (ms), and the longest wait for the driver: after it the next step waits itself, as before */
export const PIECE_MS=12,LINK_WAIT_MS=6000;
/** The steps, a little at a time. null = not wanted any more (the generator is closed: its `finally` blocks run). */
export async function slowly<R>(g:SandSteps<R>,p:SlowPorts):Promise<R|null>{
 const now=p.now??(()=>performance.now()),pause=p.pause??((ms:number)=>new Promise<void>(r=>setTimeout(r,ms)));let t=now();
 const rest=async(ms=0)=>{await pause(ms);t=now();};
 for(;;){const r=g.next();if(r.done)return r.value;const s=r.value;
  if(s&&s.beside){await p.beside?.(s.beside);await rest();if(!p.wanted()){g.return(undefined as never);return null;}}
  else if(s){const {scene,cam}=s.scene&&s.cam?{scene:s.scene,cam:s.cam}:p.carry(s.mats??[]),all:T.Mesh[]=[],mats=new Set<T.Material>();
   scene.traverse(o=>{const m=(o as T.Mesh).material;if(!m)return;all.push(o as T.Mesh);for(const q of Array.isArray(m)?m:[m])mats.add(q);});
   for(const o of all){p.target(s.target??null);try{const kids=o.children;o.children=[];try{p.compile(o,cam,scene);}finally{o.children=kids;}}finally{p.target(null);}if(now()-t>=PIECE_MS)await rest();}
   const left=new Set<Prog>();for(const m of mats)for(const q of p.programs(m))left.add(q);const from=now();
   while(left.size){for(const q of left){if(q.isReady&&!q.isReady()&&now()-from<LINK_WAIT_MS)continue;left.delete(q);q.getUniforms();q.getAttributes();/* the first use: cheap once it is there */if(now()-t>=PIECE_MS)break;}
    if(left.size)await rest(now()-t>=PIECE_MS?0:6);if(!p.wanted()){g.return(undefined as never);return null;}}}
  if(now()-t>=PIECE_MS){await rest();if(!p.wanted()){g.return(undefined as never);return null;}}}}
