import * as T from 'three';
import {comicOn,urlSearch,airOf,comicChunks,comicAaMode,COMIC_COMPOSITE_FRAG,COMIC_SMOOTH_FRAG,COMIC_GRAIN,COMIC_DEPTH} from './comicLook';
import {COMIC_LIGHT_PRESETS} from './islandLighting';
import {effectiveTier,subscribeHeatTier} from './heatTier';
/**
 * The comic look for SMALL PREVIEW canvases (Nov 29 2026, coverage audit batch A): the character preview (title / creator /
 * wardrobe / position guide), the shop / backpack / costume pictures and the gashapon toy viewer. One call:
 *
 *   const look=installComicPreviewLook(renderer,scene,{ink:'pass',lights:{hemi,key},height:()=>host.clientHeight});
 *   ...renderer.render(scene,camera) as before...            look?.dispose() with the renderer
 *
 * It returns null without `?look=comic` (comicOn(): the same switch as the island and the rooms; every preview lives on a page that
 * already carries it), so with the look off a preview is byte for byte what it was. With it on:
 * - SHADING: the island's own shader path. `renderer.render` / `compile` are wrapped so the look's chunks (comicChunks: banded sun,
 *   tinted shade, +12 % saturation) and its AgX curve are in place around every draw: a bean, costume, ride, ball or toy here is the
 *   one the comic island draws. Nothing is graded afterwards, so a player's kit / ball / boot colours are the island's.
 * - LIGHTS: a studio set in the look's Day preset: hemisphere fill, a key (the caller's own lights are adopted, so its shadow set-up
 *   stays) and a warm rim from behind (a banded edge light).
 * - INK, by cost: `ink:'pass'` (ONE hero-size canvas: the character preview, the toy viewer) = the island's composite program on
 *   one render target, with the line width taken from the canvas height (comicPreviewInkPx) and the picture's alpha kept, so a CSS
 *   stage shows behind a transparent scene. Dropped at heat tier >= 2 / Battery saver (bands stay), as on the island.
 *   `ink:'none'` (default: thumbnails, pictures rendered once to an image) adds NO render pass and no target: the snapshot is inked
 *   in 2D afterwards (comicCutoutInk: its silhouette, on the picture's own canvas).
 * - No extra WebGL context, no extra canvas: it lives on the preview's own renderer (pooled / temporary renderers included) and
 *   works with `toDataURL` snapshots with or without preserveDrawingBuffer (the composite lands in the same task as the draw).
 * - STAGE: `ground` adds a flat contact shade, `plinth` a low inked display stand (navy drum, orange lip, cream top: the Kit Shop
 *   plinth, StudioComicStage). The backdrop stays transparent by default: components/ComicPreviewStage.module.css paints the
 *   halftone stage behind the canvas. Nothing here animates, so reduced motion needs no branch.
 */
let flag:boolean|null=null;
/** The switch: the look's own (`?look=comic`, comicOn()). `&previews=0` shows the previews as they were (review: before / after). */
export function comicPreviewOn():boolean{if(!comicOn())return false;if(flag===null){try{flag=new URLSearchParams(urlSearch()).get('previews')!=='0';}catch{flag=true;}}return flag;}
export const PREVIEW_INK='#231a2e';
export const PREVIEW_STAGE={navy:'#1f2a44',orange:'#ef5a2f',cream:'#fff6e2',shade:'#4a3a80'} as const;
/** The ink line's full width in CSS px for a canvas `h` CSS px tall: about 1 % of a 100 px thumbnail, 0.45 % of a 480 px hero. */
export function comicPreviewInkPx(h:number):number{return Math.min(3,Math.max(1,.1*Math.sqrt(Math.max(1,h))));}
/** Dev / test counters (tests/comic-previews.cjs, scripts/check-comic-previews-browser.cjs): installs, frames with and without the pass. */
export const COMIC_PREVIEW_STATS={installs:0,live:0,passFrames:0,directFrames:0,targets:0,cutouts:0};
if(typeof window!=='undefined'&&typeof process!=='undefined'&&process.env.NODE_ENV!=='production'){try{(window as unknown as {__fiComicPreview?:typeof COMIC_PREVIEW_STATS}).__fiComicPreview=COMIC_PREVIEW_STATS;}catch{}}
/** The island composite, keeping the picture's alpha (transparent stage) and inking the cut-out's outer edge. Null if its last line moved. */
export function previewCompositeFrag(smooth:boolean):string|null{
 const src=smooth?COMIC_SMOOTH_FRAG:COMIC_COMPOSITE_FRAG,end=src.lastIndexOf('}');
 if(end<0||!src.includes('vec4 px=texture2D(tColor,vUv);')||!src.includes('float lap='))return null;
 return src.slice(0,end)+' gl_FragColor.a=max(px.a,e*.88);\n}';
}
export type ComicPreviewOpts={
 /** 'pass': the island's ink composite (ONE hero-size canvas only). 'none' (default): no pass; ink a snapshot with comicCutoutInk. */
 ink?:'pass'|'none';
 /** Adopt the preview's own lights (their positions and shadow set-up stay); missing ones are created. `false`: leave the lights alone. */
 lights?:{hemi?:T.HemisphereLight;key?:T.DirectionalLight}|false;
 /** The rim light (default on with lights). */
 rim?:boolean;
 /** A flat contact shade under the subject (radius in scene units), added to `parent` (default: the scene). */
 ground?:{radius:number;y?:number;parent?:T.Object3D}|false;
 /** A low display stand: its top sits at `y` (default 0). */
 plinth?:{radius:number;height?:number;y?:number;parent?:T.Object3D}|false;
 /** The canvas height in CSS px (ink width). Default: the renderer's canvas clientHeight. */
 height?:()=>number;
};
export type ComicPreviewLook={hemi:T.HemisphereLight|null;key:T.DirectionalLight|null;rim:T.DirectionalLight|null;ground:T.Mesh|null;plinth:T.Group|null;
 /** True when the last frame went through the ink pass. */
 readonly pass:boolean;
 /** welcome-freeze (Dec 7 2026): compile (never draw) `s`'s programs exactly as the next `render(s, camera)` will make them: with the ink
  *  pass on, into the pass's own target (created here at 1x1; the first draw resizes it) plus the composite; otherwise straight. Programs
  *  link in the background with KHR_parallel_shader_compile; nothing here reads a link status. */
 warmCompile(s:T.Object3D,camera:T.Camera):void;
 /** welcome2 (lag_welcomeprep=3): ONE part of warmCompile: `part` (one object, compiled under `scene`'s lights exactly as warmCompile
  *  compiles it: into the pass target when the pass is on), or null = the pass composite only. */
 warmCompilePart(part:T.Object3D|null,camera:T.Camera,scene:T.Scene):void;
 dispose():void};
/** Studio light strengths as shares of the look's Day sun. The island's sun rakes across a walking bean; a studio key meets the
 *  subject head on, so it runs a little under the island's sun (whites stay white, a kit is not washed out). */
export const STUDIO={key:.9,rim:.3} as const;
type Chunks=Record<string,string>;
const hooked=new WeakMap<object,ComicPreviewLook>();
/** The studio light set in the look's Day preset. Adopts `hemi` / `key` when given. */
export function comicStudioLights(scene:T.Object3D,own:{hemi?:T.HemisphereLight;key?:T.DirectionalLight}={},rim=true){
 const D=COMIC_LIGHT_PRESETS.day,made:T.Light[]=[];
 const hemi=own.hemi??new T.HemisphereLight(),key=own.key??new T.DirectionalLight();
 if(!own.hemi){made.push(hemi);scene.add(hemi);}if(!own.key){key.position.set(-3,5,4);made.push(key);scene.add(key);}
 hemi.color.set(D.upper);hemi.groundColor.set(D.lower);hemi.intensity=D.hemi;key.color.set(D.sun);key.intensity=D.direct*STUDIO.key;
 let back:T.DirectionalLight|null=null;
 if(rim){back=new T.DirectionalLight('#fff1dc',D.direct*STUDIO.rim);back.position.set(3.2,2.6,-4.4);made.push(back);scene.add(back);}
 return {hemi,key,rim:back,made};
}
/** The display stand (Kit Shop plinth colours): cream top, orange lip, navy drum. Top at y = 0 of the returned group. */
export function comicPlinth(radius:number,height=.16):{group:T.Group;dispose():void}{
 const group=new T.Group(),lip=Math.min(.035,height*.28),seg=48;group.name='comic-preview-plinth';
 const mats:T.Material[]=[new T.MeshBasicMaterial({color:PREVIEW_STAGE.cream,toneMapped:false}),new T.MeshStandardMaterial({color:PREVIEW_STAGE.orange,roughness:1}),new T.MeshStandardMaterial({color:PREVIEW_STAGE.navy,roughness:1})];
 const geos=[new T.CylinderGeometry(radius,radius,lip*.5,seg).translate(0,-lip*.25,0),new T.CylinderGeometry(radius*1.012,radius*1.012,lip,seg).translate(0,-lip*1,0),new T.CylinderGeometry(radius*.985,radius*.985,height-lip*1.5,seg).translate(0,-lip*1.5-(height-lip*1.5)/2,0)];
 geos.forEach((g,i)=>{group.add(new T.Mesh(g,mats[i]));});
 return {group,dispose(){geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());}};
}
export function installComicPreviewLook(renderer:T.WebGLRenderer,scene:T.Object3D,opts:ComicPreviewOpts={}):ComicPreviewLook|null{
 if(!comicPreviewOn())return null;
 const table=T.ShaderChunk as unknown as Chunks;if(!comicChunks(table))return null;// the chunk markers moved: stay on the shipped look
 const before=hooked.get(renderer);if(before)return before;
 const D=COMIC_LIGHT_PRESETS.day;
 // shading: the look's chunks + AgX around every render / compile of THIS renderer (programs are cached per renderer)
 let cacheSrc:string[]|null=null,cacheOut:Partial<Chunks>|null=null;
 const patched=()=>{const src=[table.common,table.lights_fragment_begin,table.opaque_fragment,table.color_fragment,table.lights_physical_pars_fragment];
  if(!cacheSrc||src.some((v,i)=>v!==cacheSrc![i])){cacheSrc=src;cacheOut=comicChunks(table);}return cacheOut;};
 const withLook=<A extends unknown[],R>(fn:(...a:A)=>R)=>(...a:A):R=>{
  if(table.lights_fragment_begin.includes('#define COMIC_LIT'))return fn(...a);// nested: already inside a patched draw
  const p=patched();if(!p)return fn(...a);
  const keep:Partial<Chunks>={},tone=renderer.toneMapping,exposure=renderer.toneMappingExposure;
  airOf(a[0] as unknown as T.Object3D);for(const k of Object.keys(p)){keep[k]=table[k];table[k]=p[k]!;}renderer.toneMapping=T.AgXToneMapping;renderer.toneMappingExposure=D.exposure;
  try{return fn(...a);}finally{for(const k of Object.keys(keep))table[k]=keep[k]!;renderer.toneMapping=tone;renderer.toneMappingExposure=exposure;}
 };
 const ownRender=renderer.render,ownCompile=renderer.compile,inner=renderer.render.bind(renderer);
 // stage pieces
 const lights=opts.lights===false?null:comicStudioLights(scene,opts.lights??{},opts.rim!==false);
 let ground:T.Mesh|null=null,plinth:ReturnType<typeof comicPlinth>|null=null;
 if(opts.ground){ground=new T.Mesh(new T.CircleGeometry(opts.ground.radius,40),new T.MeshBasicMaterial({color:PREVIEW_STAGE.shade,transparent:true,opacity:.2,depthWrite:false,toneMapped:false}));
  ground.name='comic-preview-ground';ground.rotation.x=-Math.PI/2;ground.position.y=opts.ground.y??.003;ground.renderOrder=-2;(opts.ground.parent??scene).add(ground);}
 if(opts.plinth){plinth=comicPlinth(opts.plinth.radius,opts.plinth.height);plinth.group.position.y=opts.plinth.y??0;(opts.plinth.parent??scene).add(plinth.group);}
 // ink pass (hero canvases only)
 const aa=comicAaMode(),smooth=aa==='ink'||aa==='moveink',frag=opts.ink==='pass'?previewCompositeFrag(smooth):null;
 let passOn=effectiveTier()<2,drew=false,target:T.WebGLRenderTarget|null=null,disposed=false;
 const unsub=frag?subscribeHeatTier(()=>{passOn=effectiveTier()<2;}):null;
 let quadScene:T.Scene|null=null,quadCam:T.OrthographicCamera|null=null,geo:T.BufferGeometry|null=null,mat:T.ShaderMaterial|null=null;
 if(frag){
  quadScene=new T.Scene();quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1);geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  mat=new T.ShaderMaterial({toneMapped:false,depthTest:false,depthWrite:false,blending:T.NoBlending,vertexShader:'varying vec2 vUv;varying float vUwRow;void main(){vUv=position.xy*.5+.5;vUwRow=0.;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:frag,
   uniforms:{tColor:{value:null},tDepth:{value:null},uTexel:{value:new T.Vector2()},uNear:{value:.1},uFar:{value:20},uLin:{value:new T.Vector2(10,9.95)},uRange:{value:new T.Vector4(COMIC_DEPTH.from,COMIC_DEPTH.to,90,220)},uUw:{value:new T.Vector4(-1e9,0,.75,COMIC_DEPTH.mix)},uW:{value:1},uGrain:{value:COMIC_GRAIN.clean},uOld:{value:1},uInk:{value:new T.Vector3(0x23/255,0x1a/255,0x2e/255)},uSoft:{value:0},uDof:{value:0},uHaze:{value:new T.Vector3(.8,.85,.95)},...(smooth?{uSmooth:{value:1}}:{})}});
  const quad=new T.Mesh(geo,mat);quad.frustumCulled=false;quadScene.add(quad);
 }
 const vp=new T.Vector4();
 // as the island's target: flagged XR so every program writes the finished picture (tone curve + sRGB) into plain RGBA8
 const makeTarget=(w:number,h:number)=>{const t=new T.WebGLRenderTarget(w,h,{samples:smooth?0:4,depthBuffer:true,colorSpace:T.SRGBColorSpace});t.texture.internalFormat='RGBA8';
  (t as unknown as {isXRRenderTarget:boolean}).isXRRenderTarget=true;t.depthTexture=new T.DepthTexture(w,h,T.FloatType);COMIC_PREVIEW_STATS.targets++;return t;};
 const render=(s:T.Object3D,camera:T.Camera)=>{
  const cam=camera as T.PerspectiveCamera;
  if(!mat||!passOn||renderer.getRenderTarget()!==null||!cam.isPerspectiveCamera||!(s as T.Scene).isScene||s===quadScene){drew=false;if(renderer.getRenderTarget()===null)COMIC_PREVIEW_STATS.directFrames++;return inner(s,camera);}
  renderer.getCurrentViewport(vp);const w=Math.max(1,vp.z|0),h=Math.max(1,vp.w|0);
  if(!target)target=makeTarget(w,h);
  else if(target.width!==w||target.height!==h)target.setSize(w,h);
  renderer.setRenderTarget(target);inner(s,camera);const calls=renderer.info.render.calls,tris=renderer.info.render.triangles;renderer.setRenderTarget(null);
  const u=mat.uniforms,ratio=renderer.getPixelRatio(),cssH=opts.height?.()||renderer.domElement.clientHeight||h/ratio;
  u.tColor.value=target.texture;u.tDepth.value=target.depthTexture;u.uTexel.value.set(1/w,1/h);u.uNear.value=cam.near;u.uFar.value=cam.far;u.uLin.value.set(1/cam.near,(cam.far-cam.near)/(cam.near*cam.far));
  u.uW.value=Math.max(1,comicPreviewInkPx(cssH)*ratio*.5);
  // the composite replaces the canvas (no blend): its alpha is what the scene left in the target, plus the ink
  inner(quadScene!,quadCam!);renderer.info.render.calls+=calls;renderer.info.render.triangles+=tris;drew=true;COMIC_PREVIEW_STATS.passFrames++;
 };
 renderer.render=withLook(render) as typeof renderer.render;
 renderer.compile=withLook(renderer.compile.bind(renderer)) as typeof renderer.compile;
 COMIC_PREVIEW_STATS.installs++;COMIC_PREVIEW_STATS.live++;
 const look:ComicPreviewLook={hemi:lights?.hemi??null,key:lights?.key??null,rim:lights?.rim??null,ground,plinth:plinth?.group??null,get pass(){return drew;},
  warmCompile(s,camera){if(disposed)return;const prev=renderer.getRenderTarget();
   try{if(mat&&passOn&&(camera as T.PerspectiveCamera).isPerspectiveCamera&&(s as T.Scene).isScene){if(!target)target=makeTarget(1,1);renderer.setRenderTarget(target);renderer.compile(s,camera);renderer.setRenderTarget(null);renderer.compile(quadScene!,quadCam!);}
    else renderer.compile(s,camera);}
   finally{if(renderer.getRenderTarget()!==prev)renderer.setRenderTarget(prev);}},
  warmCompilePart(part,camera,scene){if(disposed)return;const prev=renderer.getRenderTarget(),pass=!!mat&&passOn&&(camera as T.PerspectiveCamera).isPerspectiveCamera;
   if(!part){if(pass){renderer.setRenderTarget(null);try{renderer.compile(quadScene!,quadCam!);}finally{renderer.setRenderTarget(prev);}}return;}
   const holder=new T.Scene();holder.children=[part];/* not re-parented: compile only walks it */
   try{if(pass){if(!target)target=makeTarget(1,1);renderer.setRenderTarget(target);}renderer.compile(holder,camera,scene);}
   finally{holder.children=[];if(renderer.getRenderTarget()!==prev)renderer.setRenderTarget(prev);}},
  dispose(){if(disposed)return;disposed=true;COMIC_PREVIEW_STATS.live--;hooked.delete(renderer);unsub?.();renderer.render=ownRender;renderer.compile=ownCompile;
   target?.depthTexture?.dispose();target?.dispose();target=null;geo?.dispose();mat?.dispose();
   for(const l of lights?.made??[]){l.removeFromParent();l.dispose();}
   if(ground){ground.removeFromParent();ground.geometry.dispose();(ground.material as T.Material).dispose();}
   if(plinth){plinth.group.removeFromParent();plinth.dispose();}}};
 hooked.set(renderer,look);
 return look;
}
/**
 * Ink a rendered cut-out in 2D (pictures rendered once to an image: shop / backpack / costume thumbnails). Draws `src` onto a canvas
 * with its silhouette in the house ink underneath (eight offset copies) and returns that canvas: no WebGL pass, no second context.
 * `cssH`: the height the picture is SHOWN at (CSS px), `h`: its pixel height: the line keeps comicPreviewInkPx(cssH) on screen.
 * The picture's own pixels are drawn last, untouched: colours stay exact.
 */
export function comicCutoutInk(src:HTMLCanvasElement|HTMLImageElement,w:number,h:number,cssH=h):HTMLCanvasElement{
 const px=Math.max(1,comicPreviewInkPx(cssH)*h/Math.max(1,cssH));
 const out=document.createElement('canvas');out.width=w;out.height=h;const c=out.getContext('2d')!,tint=document.createElement('canvas');tint.width=w;tint.height=h;const t=tint.getContext('2d')!;
 t.drawImage(src,0,0,w,h);t.globalCompositeOperation='source-in';t.fillStyle=PREVIEW_INK;t.fillRect(0,0,w,h);
 c.globalAlpha=.9;for(let i=0;i<8;i++){const a=i*Math.PI/4;c.drawImage(tint,Math.cos(a)*px,Math.sin(a)*px);}c.globalAlpha=1;c.drawImage(src,0,0,w,h);tint.width=tint.height=1;
 COMIC_PREVIEW_STATS.cutouts++;return out;
}
