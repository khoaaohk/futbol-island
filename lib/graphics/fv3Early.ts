import * as T from 'three';
import {fv3DepthClasses,FV3_EARLY_CAP_MS,FV3_EARLY_POLL_MS,FV3_EARLY_RT} from './firstVisit3';
import {PROG_RECIPES,depthTwins,applyDepthState} from './progWarm';import {createBackpack} from './backpack';import {WARM_MISS_RECIPES} from './warmMiss';
/**
 * lag_fv3 early (Dec 7 2026, lib/graphics/firstVisit3.ts): the island's shadow-depth programs made and first-used on the TITLE.
 * The set: fv3's three shared depth classes (dep: plain / instanced / instanced + colour) + the depth twins of the title recipes that keep
 * their own depth program (the bean rig's custom depth materials, the instanced bean rows' (townsfolk shadow batch / crowd), the far-fade
 * batches' 'far-fade-depth', Town's backpack morph depth).
 * 1. compile: FV3_EARLY_PER_TICK a tick, under Town's stand-in light set (`lights`: the keys frame 0 uses), into a FV3_EARLY_RT square
 *    target of the shadow map's own kind (RGBA8 colour + depth renderbuffer, nearest filters: WebGLShadowMap's map) with
 *    KHR_parallel_shader_compile (the link runs in the background; nothing reads its status but three's isReady below).
 * 2. wait: every FV3_EARLY_POLL_MS (setTimeout, never rAF on the title) until every program reports complete (COMPLETION_STATUS_KHR).
 * 3. first use: one tiny draw per idle tick into that target (the uniform fetch + the driver's pipeline for that target format), the
 *    shadow pass itself off for that draw (autoUpdate / needsUpdate false: no title shadow map).
 * Stops at FV3_EARLY_CAP_MS or a lost context. Beacon `fv3:early <links> <drawn>/<n> <ms>` (`fv3:early nokhr` without the extension).
 */
export const FV3_EARLY_PER_TICK=2;
type Item={o:T.Object3D;mats:T.Material[]};
const idle=(fn:()=>void)=>{const w=window as unknown as {requestIdleCallback?:(f:()=>void,o:{timeout:number})=>number};if(w.requestIdleCallback)w.requestIdleCallback(fn,{timeout:400});else setTimeout(fn,40);};
export function fv3EarlyStart(renderer:T.WebGLRenderer,lights:T.Object3D[],beacon:(s:string)=>void):boolean{
 if(typeof window==='undefined')return false;
 if(!renderer.extensions.get('KHR_parallel_shader_compile')){beacon('fv3:early nokhr');return false;}
 const t0=performance.now(),p0=renderer.info.programs?.length??0;
 const scene=new T.Scene();scene.matrixWorldAutoUpdate=false;
 for(const l of lights){const c=l.clone() as T.Light&{shadow?:T.LightShadow};const src=l as T.Light&{shadow?:T.LightShadow};if(src.shadow&&c.shadow)c.shadow.mapSize.copy(src.shadow.mapSize);if((c as T.Light).isLight)scene.add(c);}
 scene.updateMatrixWorld(true);const lightKids=[...scene.children];
 const cam=new T.OrthographicCamera(-50,50,50,-50,-100,100);cam.updateMatrixWorld();
 const rt=new T.WebGLRenderTarget(FV3_EARLY_RT,FV3_EARLY_RT,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
 const items:Item[]=[];
 try{const C=fv3DepthClasses(),g=new T.BoxGeometry(.5,.5,.5);
  const p=new T.Mesh(g,C.p),i=new T.InstancedMesh(g,C.i,1),ic=new T.InstancedMesh(g,C.ic,1);ic.setColorAt(0,new T.Color(1,1,1));
  for(const m of [p,i,ic]){m.material.side=T.BackSide;m.frustumCulled=false;m.updateMatrixWorld(true);items.push({o:m,mats:[m.material as T.Material]});}}catch{/* classes link at the first shadow draw */}
 try{const seen=new Set<string>();
  const makers:((sc:T.Scene)=>T.Object3D[])[]=PROG_RECIPES.filter(r=>r.id==='bean-rig'||r.id==='casters').map(r=>(sc:T.Scene)=>r.make({scene:sc}));
  makers.push(()=>WARM_MISS_RECIPES.find(r=>r.id==='bean-rows')?.make()??[]);/* the townsfolk / crowd bean rows: instanced bean depth (body / limbs / hat, with and without colour) */
  makers.push(()=>{const b=createBackpack() as unknown as {root?:T.Object3D};return b&&b.root?[b.root]:[];});/* Town's worn backpack: its own morph count */
  for(const make of makers){const holder=new T.Scene();
   for(const o of make(holder)){holder.add(o);}holder.updateMatrixWorld(true);
   const {twins}=depthTwins(holder,seen,true);
   for(const t of twins){const mesh=t as T.Mesh&{isInstancedMesh?:boolean};const geo=mesh.geometry as T.BufferGeometry;
    const m=mesh.material as T.Material,P=T.Material.prototype;
    const keep=m.onBeforeCompile!==P.onBeforeCompile||m.customProgramCacheKey!==P.customProgramCacheKey||!!m.name||Object.keys(geo.morphAttributes??{}).length>0;
    if(!keep)continue;/* plain three-depth twins: the classes cover them */
    t.updateMatrixWorld(true);items.push({o:t,mats:[mesh.material as T.Material]});}}
 }catch{/* recipes link as before */}
 const n=items.length;let k=0,d=0,phase:'compile'|'wait'|'draw'='compile';
 const holder=new T.Scene();holder.matrixWorldAutoUpdate=false;
 const withItem=(it:Item,fn:()=>void)=>{const prev=renderer.getRenderTarget();(holder as unknown as {children:T.Object3D[]}).children=[...lightKids,it.o];
  try{applyDepthState(it.o);renderer.setRenderTarget(rt);fn();}catch{/* that one links at its first shadow draw */}
  finally{(holder as unknown as {children:T.Object3D[]}).children=[];renderer.setRenderTarget(prev);}};
 const end=(why:string)=>{beacon(`fv3:early ${(renderer.info.programs?.length??0)-p0} ${d}/${n} ${Math.round(performance.now()-t0)}${why}`);try{rt.dispose();}catch{}items.length=0;};
 const ready=()=>{for(const it of items)for(const m of it.mats){try{const p=(renderer.properties.get(m) as {currentProgram?:{isReady:()=>boolean}}).currentProgram;if(p&&!p.isReady())return false;}catch{/* treat as ready */}}return true;};
 const tick=()=>{
  try{if((renderer.getContext() as WebGL2RenderingContext).isContextLost()){end(' lost');return;}}catch{end(' lost');return;}
  if(performance.now()-t0>FV3_EARLY_CAP_MS){end(' cap');return;}
  if(phase==='compile'){for(let j=0;j<FV3_EARLY_PER_TICK&&k<n;j++,k++)withItem(items[k],()=>renderer.compile(holder,cam));if(k>=n)phase='wait';idle(tick);return;}
  if(phase==='wait'){if(!ready()){setTimeout(()=>idle(tick),FV3_EARLY_POLL_MS);return;}phase='draw';}
  if(d<n){const sm=renderer.shadowMap,au=sm.autoUpdate,nu=sm.needsUpdate;sm.autoUpdate=false;sm.needsUpdate=false;
   try{withItem(items[d],()=>renderer.render(holder,cam));}finally{sm.autoUpdate=au;sm.needsUpdate=nu;}d++;}
  if(d>=n){end('');return;}idle(tick);};
 idle(tick);return true;
}
