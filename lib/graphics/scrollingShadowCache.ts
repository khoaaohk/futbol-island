import * as T from 'three';
/**
 * Comic look heat saving 1 (Nov 29 2026, SHADOW-CACHE-NOV29.md): static shadow reuse that keeps working while the player walks,
 * rides and turns (the older `staticShadowCache.ts` only helps a desktop camera at rest; the shipped look keeps using it).
 *
 * The sun never moves within a time of day and the scenery never moves, so the static casters' depth is drawn ONCE into a cache map
 * that is the sun's shadow box PLUS `PAD` texels on every side. Each frame the sun's real map starts as a texel-exact copy of the
 * cache's sub-rectangle under this frame's box (colour = packed depth AND the depth buffer, so the people, the player, balls,
 * vehicles and the train are then depth-tested against the scenery exactly as in a full draw) and only the dynamic casters are drawn.
 *
 * Why the copy is exact: `islandShadows.ts` snaps the box centre to whole texels on a grid anchored at the light-space origin and
 * changes the box size only in steps, so between steps the shadow camera only TRANSLATES by whole texels across the light. The cache
 * keeps an absolute depth range (the frame's near/far are re-expressed against it for the draw; the range only ever covers more),
 * so the stored depth of a static point is the same number in both maps. Shadow receivers use the matrix three computes inside this
 * same pass, so the map and its lookup always agree; nothing is a frame late.
 *
 * Rebuild (same frame, before anything samples the map: a rebuild can never show an empty or stale map): map size, box size or
 * shape, sun direction, the scenery's visible / casting set, the depth range leaving the cached one, the box leaving the padded
 * area, `invalidate()` (resize, context restore). Static = an `island-chunk-*` mesh that casts at creation, with no custom depth
 * material (far-fade batches shrink with the eye) and either three's default shadow hook or the constant kerb / lamp draw-range
 * hook (`userData.shadowCount`); the comic dressing batches with the 45 m distance cut-off stay dynamic.
 * Statics hidden for this one render by the view gate (`userData.viewGated`) are drawn into a rebuild, so a camera turn needs none.
 */
export const SHADOW_CACHE_PAD=.25;// of the map size, each side (1024 map: 256 texels, ~25-30 m of walking at the phone's box)
const DEPTH_MARGIN=16,STATIC_LAYER=29;
export type ScrollingShadowCacheHooks={/** Around a rebuild: culling that follows the view must be off (the cache outlives the view). */build?(on:boolean):void};
type Key={n:number;l:number;r:number;t:number;b:number;dx:number;dy:number;dz:number;sig:number};
const defaultShadowHook=T.Object3D.prototype.onBeforeShadow;
export function staticShadowCaster(o:T.Object3D):o is T.Mesh{
 const m=o as T.Mesh;
 return !!m.isMesh&&m.name.startsWith('island-chunk-')&&m.castShadow&&!m.customDepthMaterial&&!Array.isArray(m.material)&&
  (m.onBeforeShadow===defaultShadowHook||m.userData.shadowCount!==undefined);
}
export function createScrollingShadowCache(renderer:T.WebGLRenderer,scene:T.Scene,sun:T.DirectionalLight,hooks:ScrollingShadowCacheHooks={}){
 const gl=renderer.getContext() as WebGL2RenderingContext;
 const original=renderer.shadowMap.render;
 // The island is built in slices: the static list is re-read whenever the scene's top level changes (then the cache rebuilds).
 let statics:T.Mesh[]=[],proxies:T.Object3D[]=[],childCount=-1;
 function rescan(){for(const o of [...statics,...proxies])o.layers.disable(STATIC_LAYER);
  const next=scene.children.filter(staticShadowCaster),nextProxies=scene.children.filter(o=>o.name==='static-shadow-batch');// phones' merged static depth proxies (staticShadowBatches.ts)
  const same=next.length===statics.length&&next.every((o,i)=>o===statics[i])&&nextProxies.length===proxies.length&&nextProxies.every((o,i)=>o===proxies[i]);
  statics=next;proxies=nextProxies;for(const o of [...statics,...proxies])o.layers.enable(STATIC_LAYER);childCount=scene.children.length;if(!same){force=true;stats.rescans++;}}
 const buildCamera=new T.PerspectiveCamera();buildCamera.layers.set(STATIC_LAYER);
 const stats={hits:0,builds:0,rescans:0,fallbacks:0,fallbackWhy:'',reasons:{} as Record<string,number>,lastBuildMs:0,offset:[0,0]};
 let running=true,cache:T.WebGLRenderTarget|null=null,key:Key|null=null,force=true;
 let cacheX=0,cacheY=0,depthNear=0,depthFar=0,pad=0,appBias:number|null=null,lastBias=NaN;
 const dir=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(),basis=new T.Matrix4(),yUp=new T.Vector3(0,1,0);
 const invalidate=()=>{force=true;};renderer.domElement.addEventListener('webglcontextrestored',invalidate);
 const framebuffer=(target:T.WebGLRenderTarget)=>{renderer.initRenderTarget(target);return (renderer.properties.get(target) as {__webglFramebuffer:WebGLFramebuffer}).__webglFramebuffer;};
 const muted:T.Mesh[]=[],shown:T.Mesh[]=[];
 const reason=(r:string)=>{stats.reasons[r]=(stats.reasons[r]??0)+1;};
 /** The scenery's visible / casting set as one number (a region, lesson or bore hide changes it; the view gate does not). */
 function signature(){let h=0;for(let i=0;i<statics.length;i++){const o=statics[i];if(o.castShadow&&(o.visible||o.userData.viewGated===true)&&(o.material as T.Material).visible)h=(h*31+i+1)|0;}return h;}
 function restoreFrom(map:T.WebGLRenderTarget,x:number,y:number){
  const n=map.width,source=framebuffer(cache!),destination=framebuffer(map);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,source);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,destination);
  gl.blitFramebuffer(x,y,x+n,y+n,0,0,n,n,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,destination);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,destination);// three's bound target
 }
 function build(sm:T.WebGLShadowMap,lights:T.Light[],world:T.Scene,camera:T.Camera,map:T.WebGLRenderTarget,lightDepth:number){
  const t0=performance.now(),shadow=sun.shadow,cam=shadow.camera,n=map.width;pad=Math.round(n*SHADOW_CACHE_PAD);const w=n+2*pad;
  if(!cache||cache.width!==w){cache?.dispose();cache=new T.WebGLRenderTarget(w,w,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});cache.texture.name='sun.shadowCache';}
  const tx=(cam.right-cam.left)/n,ty=(cam.top-cam.bottom)/n;
  const saved={l:cam.left,r:cam.right,t:cam.top,b:cam.bottom,near:cam.near,far:cam.far,map:shadow.map,size:shadow.mapSize.clone(),sm:sm.needsUpdate,sh:shadow.needsUpdate};
  depthNear=lightDepth+cam.near-DEPTH_MARGIN;depthFar=lightDepth+cam.far+DEPTH_MARGIN;
  cam.left-=pad*tx;cam.right+=pad*tx;cam.bottom-=pad*ty;cam.top+=pad*ty;cam.near=depthNear-lightDepth;cam.far=depthFar-lightDepth;cam.updateProjectionMatrix();
  shadow.map=cache;shadow.mapSize.set(w,w);
  for(const o of statics)if(!o.visible&&o.userData.viewGated===true){o.visible=true;shown.push(o);}
  buildCamera.matrixWorld.copy(camera.matrixWorld);buildCamera.matrixWorldInverse.copy(camera.matrixWorldInverse);buildCamera.projectionMatrix.copy((camera as T.PerspectiveCamera).projectionMatrix);
  hooks.build?.(true);
  try{sm.needsUpdate=true;shadow.needsUpdate=true;original.call(sm,lights,world,buildCamera);}
  finally{hooks.build?.(false);for(const o of shown)o.visible=false;shown.length=0;
   shadow.map=saved.map;shadow.mapSize.copy(saved.size);sm.needsUpdate=saved.sm;shadow.needsUpdate=saved.sh;
   Object.assign(cam,{left:saved.l,right:saved.r,top:saved.t,bottom:saved.b,near:saved.near,far:saved.far});cam.updateProjectionMatrix();}
  cacheX=sun.position.dot(right);cacheY=sun.position.dot(up);stats.builds++;stats.lastBuildMs=performance.now()-t0;
 }
 renderer.shadowMap.render=function(this:T.WebGLShadowMap,lights:T.Light[],world:T.Scene,camera:T.Camera){
  const sm=this,shadow=sun.shadow,map=shadow.map,cam=shadow.camera;
  // A frame that reuses the map (islandHeat / shadowSkip every-2nd cadence, stadium feed, shore water): three returns at once.
  if(!sm.enabled||(!sm.autoUpdate&&!sm.needsUpdate)||!lights.includes(sun)||(!shadow.autoUpdate&&!shadow.needsUpdate))return original.call(this,lights,world,camera);// (no sun: the ink composite's quad scene)
  if(appBias!==null&&shadow.bias===lastBias){shadow.bias=appBias;}appBias=null;lastBias=NaN;// the app's bias for anything but a cached draw
  if(!running||world!==scene||lights.length!==1||lights[0]!==sun||!map||map.width!==map.height||map.width!==shadow.mapSize.x||typeof gl.blitFramebuffer!=='function'||sm.type!==T.PCFSoftShadowMap){
   stats.fallbacks++;stats.fallbackWhy=!running?'off':world!==scene?'scene':lights.length!==1||lights[0]!==sun?'lights:'+lights.length:!map?'nomap':'other';
   force=true;return original.call(this,lights,world,camera);}
  if(scene.children.length!==childCount)rescan();
  dir.subVectors(sun.target.position,sun.position).normalize();
  const n=map.width,tx=(cam.right-cam.left)/n,ty=(cam.top-cam.bottom)/n;
  const turned=!key||Math.abs(dir.x-key.dx)+Math.abs(dir.y-key.dy)+Math.abs(dir.z-key.dz)>1e-7;// the fit's light position carries float noise
  if(turned){basis.lookAt(sun.position,sun.target.position,yUp);right.setFromMatrixColumn(basis,0);up.setFromMatrixColumn(basis,1);}
  const lightDepth=sun.position.dot(dir),sig=signature();
  const ox=(sun.position.dot(right)-cacheX)/tx,oy=(sun.position.dot(up)-cacheY)/ty,ix=Math.round(ox),iy=Math.round(oy);
  let why='';
  if(force||!cache||!key)why='first';
  else if(key.n!==n||key.l!==cam.left||key.r!==cam.right||key.t!==cam.top||key.b!==cam.bottom)why='box';
  else if(turned)why='sun';
  else if(key.sig!==sig)why='scenery';
  else if(lightDepth+cam.near<depthNear||lightDepth+cam.far>depthFar)why='depth';
  else if(Math.abs(ix)>pad||Math.abs(iy)>pad)why='walk';
  else if(Math.abs(ox-ix)>1e-3||Math.abs(oy-iy)>1e-3)why='subtexel';
  if(why){reason(why);build(sm,lights,world,camera,map,lightDepth);key={n,l:cam.left,r:cam.right,t:cam.top,b:cam.bottom,dx:dir.x,dy:dir.y,dz:dir.z,sig};force=false;
   return draw(this,lights,world,camera,map,lightDepth,pad,pad);}
  return draw(this,lights,world,camera,map,lightDepth,pad+ix,pad+iy);
 };
 function draw(sm:T.WebGLShadowMap,lights:T.Light[],world:T.Scene,camera:T.Camera,map:T.WebGLRenderTarget,lightDepth:number,x:number,y:number){
  const shadow=sun.shadow,cam=shadow.camera,near=cam.near,far=cam.far,clear=renderer.clear;stats.offset[0]=x-pad;stats.offset[1]=y-pad;
  cam.near=depthNear-lightDepth;cam.far=depthFar-lightDepth;cam.updateProjectionMatrix();// the cache's absolute depth range (covers the fit's)
  // shadow.bias is in depth-range units: re-scaled so it stays the same in metres (the receivers read it after this pass; the next
  // frame starts from the app's own value again).
  if(appBias===null||shadow.bias!==lastBias)appBias=shadow.bias;lastBias=shadow.bias=appBias*(far-near)/(depthFar-depthNear);
  for(const o of statics)if(o.castShadow){o.castShadow=false;muted.push(o);}
  renderer.clear=function(this:T.WebGLRenderer,color?:boolean,depth?:boolean,stencil?:boolean){
   if(renderer.getRenderTarget()===map&&color!==false&&depth!==false){restoreFrom(map,x,y);return;}clear.call(renderer,color,depth,stencil);};
  try{original.call(sm,lights,world,camera);stats.hits++;}
  finally{renderer.clear=clear;for(const o of muted)o.castShadow=true;muted.length=0;cam.near=near;cam.far=far;cam.updateProjectionMatrix();}
 }
 return {stats,invalidate,
  get statics(){return statics.length;},
  setEnabled(value:boolean){running=value;force=true;},
  dispose(){renderer.shadowMap.render=original;if(appBias!==null&&sun.shadow.bias===lastBias)sun.shadow.bias=appBias;cache?.dispose();cache=null;for(const o of [...statics,...proxies])o.layers.disable(STATIC_LAYER);renderer.domElement.removeEventListener('webglcontextrestored',invalidate);}};
}
