import * as T from 'three';
/**
 * mem_links (Nov 30 2026; the iPhone XS dies 1-2 s after frame 0, right after 20-33 programs linked back to back in the last second of
 * the load, comic AND classic, any render-target size; a second load on the same origin, with WebKit's shader cache warm, survives).
 * Before frame 0, behind the loading fill, Town links the programs its first frames will draw ONE AT A TIME: one object per distinct
 * program key (material, skinned / instanced / morphed / points / lines), the ones the spawn camera sees or within NEAR_M of the spawn,
 * nearest first. Each goes through three's `renderer.compileAsync(object, camera, scene)` (the real scene's lights: the same program
 * a draw would make), the gate waits until it is done (three polls KHR_parallel_shader_compile, or links at once without it), then
 * for one idle gap before the next. `link:<k> done <ms>` is written for each new program. Nothing is drawn or hidden: the first frame
 * draws what it drew before, its programs just already exist. Programs three makes inside a render pass (shadow depth variants, the
 * comic composites drawn into render targets) are not reachable this way: they still link in frame 0.
 * Bounded: at most MAX_ITEMS objects and MAX_MS in all; a compile that never reports done is given up after ITEM_WAIT_MS.
 */
export const NEAR_M=50,MAX_ITEMS=160,MAX_MS=20_000,ITEM_WAIT_MS=3_000;
type Obj=T.Mesh|T.Points|T.Line|T.Sprite;
/** Pure: the program key of an object (one object per key is compiled). */
export function linkKey(o:{isSkinnedMesh?:boolean;isInstancedMesh?:boolean;isPoints?:boolean;isLine?:boolean;isSprite?:boolean;morphTargetInfluences?:unknown;geometry?:{morphAttributes?:Record<string,unknown>}},materials:readonly {uuid:string}[]):string{
 const kind=o.isSkinnedMesh?'s':o.isInstancedMesh?'i':o.isPoints?'p':o.isLine?'l':o.isSprite?'sp':'m';
 const morph=o.geometry?.morphAttributes&&Object.keys(o.geometry.morphAttributes).length?'+m':'';
 return kind+morph+':'+materials.map(m=>m.uuid).join(',');
}
export type LinkGate={pending():boolean;step():void;dispose():void;stats:{items:number;done:number;links:number;ms:number}};
export function createLinkGate(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,from:{x:number;z:number},deps:{beacon:(s:string)=>void;gap:(fn:()=>void)=>()=>void}):LinkGate{
 camera.updateMatrixWorld();
 const fr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 const seen=new Set<string>(),items:{o:Obj;d:number}[]=[],sphere=new T.Sphere(),p=new T.Vector3();
 const visit=(o:T.Object3D)=>{if(!o.visible)return;
  const r=o as Obj&{isMesh?:boolean;isPoints?:boolean;isLine?:boolean;isSprite?:boolean};
  if(r.isMesh||r.isPoints||r.isLine||r.isSprite){const mats=(Array.isArray(r.material)?r.material:[r.material]).filter(Boolean) as T.Material[];
   if(mats.length&&mats.some(m=>m.visible)){o.getWorldPosition(p);const d=Math.hypot(p.x-from.x,p.z-from.z);let inView=!o.frustumCulled;
    if(!inView){const g=(r as T.Mesh).geometry as T.BufferGeometry|undefined;if(g?.boundingSphere){sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);inView=fr.intersectsSphere(sphere);}else inView=fr.containsPoint(p);}
    if(inView||d<NEAR_M){const k=linkKey(r as never,mats);if(!seen.has(k)){seen.add(k);items.push({o:r,d});}}}}
  for(const c of o.children)visit(c);};
 try{scene.updateMatrixWorld();visit(scene);}catch{/* nothing gated */}
 items.sort((a,b)=>a.d-b.d);items.length=Math.min(items.length,MAX_ITEMS);
 const stats={items:items.length,done:0,links:0,ms:0},t0=performance.now(),holder=new T.Scene();holder.matrixWorldAutoUpdate=false;
 let busy=false,disposed=false,cancelGap:(()=>void)|null=null;
 const programs=()=>(renderer.info as unknown as {programs?:unknown[]}).programs?.length??0;
 return {stats,
  pending(){return !disposed&&(busy||stats.done<items.length)&&performance.now()-t0<MAX_MS;},
  step(){
   if(disposed||busy||stats.done>=items.length)return;
   const it=items[stats.done++],before=programs(),ts=performance.now();busy=true;
   let finished=false;const fin=()=>{if(finished)return;finished=true;clearTimeout(timer);
    const n=programs()-before;if(n>0){stats.links+=n;deps.beacon(`link:${stats.links} done ${Math.round(performance.now()-ts)}`);}
    stats.ms=Math.round(performance.now()-t0);if(disposed)return;cancelGap=deps.gap(()=>{cancelGap=null;busy=false;});};
   const timer=setTimeout(fin,ITEM_WAIT_MS);
   (holder as unknown as {children:T.Object3D[]}).children=[it.o];
   try{renderer.compileAsync(holder,camera,scene).then(fin,fin);}catch{fin();}
   finally{(holder as unknown as {children:T.Object3D[]}).children=[];}
  },
  dispose(){disposed=true;cancelGap?.();},
 };
}
