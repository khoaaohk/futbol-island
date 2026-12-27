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
export type LinkGate={pending():boolean;step(late?:boolean):void;dispose():void;stats:{items:number;done:number;links:number;ms:number;skipped:number;view:number}
 /** fastload-1 (split): the items the spawn view draws are done; frame 0 may go (the rest link after it, step(true) once a frame). */
 pendingView():boolean};
/** fastload-1 fl_links: after frame 0 an item that links nothing is passed within LATE_SKIP_MS per frame (the frame is on screen). */
export const LATE_SKIP_MS=3;
/** prebuilt-4: items that link nothing are passed within one step, up to SKIP_MS (`&pb_linkskip=0` = one item per step, prebuilt-3). */
export const SKIP_MS=40;/* behind the loading fill: the frames are not seen */
function linkSkipOn(){try{return new URLSearchParams(typeof location!=='undefined'?location.search:'').get('pb_linkskip')!=='0';}catch{return true;}}
// fastload-1 (Dec 1 2026, `split`, Town passes it when fl_links is on): items the spawn camera's frustum holds come first (nearest first),
// then the ones only within NEAR_M (behind / beside the camera: frame 0 does not draw them); pendingView() lets frame 0 go once the
// first group is done, and Town keeps calling step(true) after frame 0, at most one new link per frame with the same idle gap.
export function createLinkGate(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,from:{x:number;z:number},deps:{beacon:(s:string)=>void;gap:(fn:()=>void)=>()=>void;split?:boolean;names?:boolean;
 /** fl_pace (lib/graphics/paceBudget.ts): before frame 0, no idle gap after a link; with KHR_parallel_shader_compile up to `inflight`
  *  links at once, issued while the frame's `ms` budget lasts (without it: one at a time). After frame 0 (step(true)) unchanged. */
 pace?:{ms:number;inflight:number};
 /** short card (Dec 27 2026): groups with such a name are not entered: Town's first step puts them away (load2.ts L2_NOT_YET). The gate asked for the very seven programs that the load warm had just left out (0.13 s of card, and more behind it). */
 away?:RegExp}):LinkGate{
 camera.updateMatrixWorld();
 const fr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 const seen=new Set<string>(),items:{o:Obj;d:number;v:boolean}[]=[],sphere=new T.Sphere(),p=new T.Vector3();
 const visit=(o:T.Object3D)=>{if(!o.visible||deps.away?.test(o.name))return;
  const r=o as Obj&{isMesh?:boolean;isPoints?:boolean;isLine?:boolean;isSprite?:boolean};
  if(r.isMesh||r.isPoints||r.isLine||r.isSprite){const mats=(Array.isArray(r.material)?r.material:[r.material]).filter(Boolean) as T.Material[];
   if(mats.length&&mats.some(m=>m.visible)){o.getWorldPosition(p);const d=Math.hypot(p.x-from.x,p.z-from.z);let inView=!o.frustumCulled;
    if(!inView){const g=(r as T.Mesh).geometry as T.BufferGeometry|undefined;if(g?.boundingSphere){sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);inView=fr.intersectsSphere(sphere);}else inView=fr.containsPoint(p);}
    if(inView||d<NEAR_M){const k=linkKey(r as never,mats);if(!seen.has(k)){seen.add(k);items.push({o:r,d,v:inView});}}}}
  for(const c of o.children)visit(c);};
 try{scene.updateMatrixWorld();visit(scene);}catch{/* nothing gated */}
 const split=!!deps.split;items.sort(split?(a,b)=>(a.v===b.v?a.d-b.d:a.v?-1:1):(a,b)=>a.d-b.d);items.length=Math.min(items.length,MAX_ITEMS);
 const viewN=split?items.filter(i=>i.v).length:items.length;
 const stats={items:items.length,done:0,links:0,ms:0,skipped:0,view:viewN},t0=performance.now(),holder=new T.Scene();holder.matrixWorldAutoUpdate=false;
 const skipOn=linkSkipOn();let busy=false,disposed=false,cancelGap:(()=>void)|null=null,inflight=0;
 let parallel=false;try{parallel=!!(renderer as unknown as {extensions?:{has?:(n:string)=>boolean}}).extensions?.has?.('KHR_parallel_shader_compile');}catch{parallel=false;}
 const programs=()=>(renderer.info as unknown as {programs?:unknown[]}).programs?.length??0;
 // &fl_seg=1: what makes a new program's key differ from the nearest program that existed when the gate began (warm island's)
 const progList=()=>((renderer.info as unknown as {programs?:{cacheKey:string}[]}).programs??[]);
 const startKeys=deps.names?progList().map(p=>p.cacheKey.split(',')):[];
 const keyDiff=(from:number)=>{try{const k=progList()[from]?.cacheKey.split(',');if(!k)return '';let best:string[]|null=null,bd=1e9;
  for(const o of startKeys){if(o.length!==k.length||o[0]!==k[0])continue;let d=0;for(let i=0;i<k.length;i++)if(o[i]!==k[i])d++;if(d<bd){bd=d;best=o;}}
  if(!best)return ' new';const out:string[]=[];for(let i=0;i<k.length&&out.length<4;i++)if(best[i]!==k[i])out.push(i+':'+best[i].slice(0,8)+'>'+k[i].slice(0,8));return ' d'+bd+' '+out.join(' ');}catch{return '';}};
 // fl_pace: items that link nothing pass within SKIP_MS (as prebuilt-4); an item that makes a new program is awaited (KHR poll) with
 // NO idle gap after it; with KHR_parallel_shader_compile further new programs are issued in the same frame while the frame's ms budget
 // lasts and fewer than `inflight` are linking (their links run in parallel in the GPU process); without it, one at a time.
 function paced(p:{ms:number;inflight:number}){
  if(disposed||busy)return;const max=parallel?Math.max(1,p.inflight):1;
  const t1=performance.now();let issued=0;
  while(stats.done<viewN&&inflight<max){
   const el=performance.now()-t1;if(el>=SKIP_MS||issued>0&&el>=p.ms)break;
   const it=items[stats.done],b0=programs();
   (holder as unknown as {children:T.Object3D[]}).children=[it.o];
   if(skipOn){try{renderer.compile(holder,camera,scene);}catch{/* compileAsync below reports it */}
    if(programs()===b0){(holder as unknown as {children:T.Object3D[]}).children=[];stats.done++;stats.skipped++;continue;}}
   stats.done++;inflight++;issued++;const ts=performance.now();let finished=false,made=-1;
   const fin=()=>{if(finished)return;finished=true;clearTimeout(timer);inflight--;const n=made>=0?made:programs()-b0;
    if(n>0){stats.links+=n;deps.beacon(`link:${stats.links} done ${Math.round(performance.now()-ts)}${parallel?' p'+(inflight+1):''}${deps.names?' '+(it.o.name||it.o.type).slice(0,14)+(it.v?'':' n'):''}`);}
    stats.ms=Math.round(performance.now()-t0);};
   const timer=setTimeout(fin,ITEM_WAIT_MS);
   try{const job=renderer.compileAsync(holder,camera,scene);made=programs()-b0;job.then(fin,fin);}catch{fin();}
   finally{(holder as unknown as {children:T.Object3D[]}).children=[];}
  }
  stats.ms=Math.round(performance.now()-t0);
 }
 return {stats,
  pending(){return !disposed&&(busy||inflight>0||stats.done<items.length)&&performance.now()-t0<MAX_MS;},
  pendingView(){return !disposed&&(busy||inflight>0||stats.done<viewN)&&performance.now()-t0<MAX_MS;},
  step(late=false){
   if(deps.pace&&!late){paced(deps.pace);return;}
   if(disposed||busy||inflight>0||stats.done>=items.length)return;
   const limit=late?items.length:viewN,budget=late?LATE_SKIP_MS:SKIP_MS;if(stats.done>=limit)return;
   // prebuilt-4 (Dec 1 2026): items whose programs already exist link nothing; they used to cost a frame + a 10 ms poll + an idle gap
   // each (158 items for 41 links: 4.5 s in Chrome 4x, 11 s in WebKit, where the gap is a timer). The synchronous half of compileAsync
   // (renderer.compile: makes or reuses the programs) runs for such items back to back within SKIP_MS; the first item that makes a NEW
   // program is awaited (KHR poll) and followed by the idle gap as before, so programs still link one at a time.
   let pre=-1;
   if(skipOn){const t1=performance.now();
    while(stats.done<limit&&performance.now()-t1<budget){const it=items[stats.done],b0=programs();
     (holder as unknown as {children:T.Object3D[]}).children=[it.o];
     try{renderer.compile(holder,camera,scene);}catch{/* compileAsync below reports it */}finally{(holder as unknown as {children:T.Object3D[]}).children=[];}
     if(programs()!==b0){pre=b0;break;}stats.done++;stats.skipped++;}
    if(pre<0){stats.ms=Math.round(performance.now()-t0);return;}}/* all passed, or the budget is spent: the next frame goes on */
   const it=items[stats.done++],before=pre>=0?pre:programs(),ts=performance.now();busy=true;
   let finished=false;const fin=()=>{if(finished)return;finished=true;clearTimeout(timer);
    const n=programs()-before;if(n>0){stats.links+=n;deps.beacon(`link:${stats.links} done ${Math.round(performance.now()-ts)}${deps.names?' '+(it.o.name||it.o.type).slice(0,14)+(it.v?'':' n')+keyDiff(before):''}`);}
    stats.ms=Math.round(performance.now()-t0);if(disposed)return;cancelGap=deps.gap(()=>{cancelGap=null;busy=false;});};
   const timer=setTimeout(fin,ITEM_WAIT_MS);
   (holder as unknown as {children:T.Object3D[]}).children=[it.o];
   try{renderer.compileAsync(holder,camera,scene).then(fin,fin);}catch{fin();}
   finally{(holder as unknown as {children:T.Object3D[]}).children=[];}
  },
  dispose(){disposed=true;cancelGap?.();},
 };
}
