import * as T from 'three';import './safeCompileAsync';
import {createPlayer} from './player';import {defaultBeanLookFor,DEFAULT_CASUAL_OUTFIT} from './beanLook';import {createSkyDome} from './skyDome';
import {createCharacterArrival} from './characterArrival';import {createJetExhaust} from './jetExhaust';
import {createRideTrail} from './rideTrail';import {createFlightTrail} from './flightTrail';
import {createForceFields} from './forceField';import {createManholeCovers} from './manholeCovers';
import {createTeachingGround} from '../town/teachingGround';import {bindFarFade} from './farFade';import {applyGroundTint} from './groundTint';
import {comicWarmScenes} from './comicLook';
import {bootMark} from '@/lib/boot/perfMarks';

/**
 * prog-bg (Dec 1 2026, `fl_prog`, lib/fastload.ts; `&fl_prog=0` = fastload-2 behaviour): shader programs prepared in the background.
 *
 * Measured on fastload-2 (tests/_prog.cjs, WebKit iPhone profile): of ~131 programs, the island's ~72 compile in the warm's one
 * compileAsync, but ~40 more were made AFTER the warm, on the critical path: 14 linked one per frame by Town's link gate
 * (lib/graphics/linkGate.ts: a frame + an idle gap each, 0.84 s) and ~21 linked synchronously inside frame 0 (shadow-depth variants,
 * the comic composite + smoothers, the arrival / jet effects). Those are Town's OWN objects, which exist only after Town mounts.
 *
 * Here the warm makes them before the island exists, from its first slice (on the title while it idles; right after Play otherwise):
 * PROG_RECIPES builds each Town object kind with its REAL factory (so the material, its hooks and its object kind are the ones Town
 * makes: the program cache key matches) in a small off-screen scene with the warm's stand-in lights, background and horizon haze (the
 * same set Town's frame 0 has: islandWarm.ts), plus the shadow-depth twins of every shadow caster (depthTwins: the depth material
 * WebGLShadowMap would pick, compiled with a render target bound and a fog-free copy of the lights, as the shadow pass compiles it)
 * and the comic ink pass's full-screen programs (comicWarmScenes).
 *  - KHR_parallel_shader_compile: objects are compiled one at a time within SLICE_MS per warm slice (three's synchronous half: the
 *    source build + gl.compileShader / linkProgram issue); the driver compiles off the main thread; completion is polled with
 *    COMPLETION_STATUS_KHR only (never a synchronous status getter on an incomplete program).
 *  - Without it (the iPhone rule, mem_links): at most ONE new program per slice and at least GAP_MS between two, so the driver links
 *    them one at a time in the background; nothing waits on them (the first draw seconds later finds them linked).
 *  - Nothing is drawn, nothing uploaded (compile binds no geometry / texture). After the last one the proxy objects are dropped; their
 *    materials are NOT disposed (a dispose releases the program Town is about to share), so the programs stay in the renderer's cache.
 *  - Play pre-empts like every warm slice (it is stepped from the warm's own slices); a hidden tab runs no slices; a lost context
 *    makes these programs useless but harmless (three recompiles on demand).
 * The program list is this file's PROG_RECIPES (derived from the material factories) + whatever casts a shadow; the expected cache
 * keys of a normal load are in lib/graphics/progList.json (captured by tests/_prog.cjs; tests/prog-bg.cjs fails when it goes stale).
 */
export const SLICE_MS=8,GAP_MS=60,DONE_WAIT_MS=8000;
export type ProgCtx={scene:T.Scene};
export type ProgRecipe={id:string;make:(c:ProgCtx)=>T.Object3D[]};
/** Town's own object kinds whose programs the first frames need (link gate + frame 0 on fastload-2). Each recipe uses the real factory. */
export const PROG_RECIPES:readonly ProgRecipe[]=[
 {id:'bean-rig',make:()=>{const rig=createPlayer('warm-prog','home',true,true);rig.setBeanLook(defaultBeanLookFor('warm-prog'),DEFAULT_CASUAL_OUTFIT);/* dressed like every rig (tests/bean-looks.cjs): the bean programs Town's dressed player links */return [rig.root];}},// BeanMaterial x4 kinds + their depth materials
 {id:'sky',make:c=>[createSkyDome(c.scene.background as T.Color).mesh]},
 {id:'arrival',make:c=>{const a=createCharacterArrival(c.scene);const r=a.root;r.removeFromParent();return [r];}},// comic-fx-arrival / -spark
 // comic-fx-jet / jetpack-downwash: the link gate compiles it before any puff is coloured, frame 0 after (instanceColor is in the key): both
 {id:'jet',make:()=>{const a=createJetExhaust().root,b=createJetExhaust().root;b.setColorAt(0,new T.Color());return [a,b];}},
 {id:'ride-trail',make:()=>[createRideTrail().root]},
 {id:'flight-trail',make:()=>[createFlightTrail().root]},
 {id:'force-field',make:()=>[createForceFields(1).mesh]},// remote-force-fields (ShaderMaterial, instanced)
 {id:'teaching',make:()=>[createTeachingGround().mesh]},
 // lib/town/fields.ts: the pitch lines (cream), goal nets (transparent) and fieldRuntime's marker line; the continuous sandy shore
 {id:'field-lines',make:()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0],3));
  return [new T.LineSegments(g,new T.LineBasicMaterial({color:'#f5eed5'})),new T.LineSegments(g,new T.LineBasicMaterial({color:'#c6d4cc',transparent:true,opacity:.68})),new T.LineSegments(g,new T.LineBasicMaterial({color:'#e9c66d'}))];}},
 {id:'sand',make:()=>[new T.Mesh(new T.BoxGeometry(),applyGroundTint(new T.MeshStandardMaterial({color:'#f1d6a1',roughness:1,side:T.DoubleSide}),'beach'))]},
 {id:'manhole',make:()=>[createManholeCovers([{x:0,z:0}]).root]},
 // shadow casters of the frame-0 shadow pass that are not Town objects: the static shadow proxies (three's shared depth material) and
 // the far-fade batches (customDepthMaterial 'far-fade-depth'); only their depth twins are new (the main programs are the island's)
 {id:'casters',make:()=>{const g=new T.BoxGeometry(),a=new T.Mesh(g,new T.MeshStandardMaterial()),b=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true}));bindFarFade(b);a.castShadow=b.castShadow=true;return [a,b];}},
];
/** Pure: the shadow pass's depth-material side for a material side (WebGLShadowMap, non-VSM). */
export const DEPTH_SIDE:Record<number,number>={[T.FrontSide]:T.BackSide,[T.BackSide]:T.FrontSide,[T.DoubleSide]:T.DoubleSide};
type Caster=T.Mesh&{customDepthMaterial?:T.Material;isInstancedMesh?:boolean;isSkinnedMesh?:boolean;isBatchedMesh?:boolean;instanceColor?:unknown};
/** Pure: the depth program's distinguishing state for one caster + material (one twin per distinct key). */
export function depthKey(o:{isInstancedMesh?:boolean;isSkinnedMesh?:boolean;instanceColor?:unknown;customDepthMaterial?:{uuid:string};geometry?:{morphAttributes?:Record<string,unknown[]>}},m:{side:number;shadowSide:number|null;map?:unknown;alphaMap?:unknown;alphaTest:number;displacementMap?:unknown;displacementScale?:number}):string{
 const side=m.shadowSide!==null&&m.shadowSide!==undefined?m.shadowSide:DEPTH_SIDE[m.side];
 const morph=o.geometry?.morphAttributes?Object.values(o.geometry.morphAttributes).map(a=>(a as unknown[]).length).join('.'):'';
 return [o.isInstancedMesh?'i'+(o.instanceColor?'c':''):'m',o.customDepthMaterial?o.customDepthMaterial.uuid:'d',side,m.map?1:0,m.alphaMap?1:0,m.alphaTest>0?1:0,m.displacementMap&&m.displacementScale!==0?1:0,morph].join('|');
}
/** The shadow-depth twins of `root`'s visible shadow casters: one object per distinct depthKey, sharing the caster's geometry, with
 *  the depth material the shadow pass would use (customDepthMaterial, or a MeshDepthMaterial RGBA-packed like three's own) and its
 *  per-caster state (side / map / alphaMap / alphaTest / displacement). Skinned and batched casters are skipped (none at frame 0). */
export function depthTwins(root:T.Object3D,seen=new Set<string>(),hidden=false):{twins:T.Object3D[];skipped:number}{
 const twins:T.Object3D[]=[];let skipped=0;
 const visit=(o:T.Object3D)=>{if(!o.visible&&!hidden)return;const c=o as Caster;
  if(c.isMesh&&c.castShadow){
   if(c.isSkinnedMesh||c.isBatchedMesh)skipped++;
   else for(const m of (Array.isArray(c.material)?c.material:[c.material]) as (T.Material&{map?:T.Texture|null;alphaMap?:T.Texture|null;displacementMap?:T.Texture|null;displacementScale?:number})[]){
    if(!m||!m.visible)continue;const k=depthKey(c as never,m as never);if(seen.has(k))continue;seen.add(k);
    const custom=c.customDepthMaterial;
    // a custom depth material keeps its own instance (its hook is part of the key); three's shared one is mirrored by a fresh one
    const dm=(custom??new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})) as T.MeshDepthMaterial;
    const side=m.shadowSide!==null&&m.shadowSide!==undefined?m.shadowSide:DEPTH_SIDE[m.side] as T.Side;
    const twin=c.isInstancedMesh?new T.InstancedMesh(c.geometry,dm,1):new T.Mesh(c.geometry,dm);
    if(c.isInstancedMesh&&c.instanceColor)(twin as T.InstancedMesh).setColorAt(0,new T.Color(1,1,1));
    twin.userData.progDepth={side,map:m.map??null,alphaMap:m.alphaMap??null,alphaTest:m.alphaTest,displacementMap:m.displacementMap??null,displacementScale:m.displacementScale??1};
    twin.frustumCulled=false;twin.name='prog-depth';twins.push(twin);}}
  for(const ch of o.children)visit(ch);};
 try{visit(root);}catch{/* best effort */}
 return {twins,skipped};
}
/** Applies a twin's depth state to its (possibly shared, custom) depth material, as WebGLShadowMap.getDepthMaterial does per caster. */
export function applyDepthState(t:T.Object3D){const s=t.userData.progDepth;if(!s)return;const m=(t as T.Mesh).material as T.MeshDepthMaterial;
 m.side=s.side;m.map=s.map;m.alphaMap=s.alphaMap;m.alphaTest=s.alphaTest;m.displacementMap=s.displacementMap;m.displacementScale=s.displacementScale;}

type Item={o:T.Object3D;mode:'scene'|'depth'|'rt'|'screen';camera?:T.Camera;target?:T.Scene};
export type ProgWarm={
 /** One warm slice: compile within SLICE_MS (KHR) or at most one new program after GAP_MS (no KHR). */
 step():void;
 /** Add more objects (the island's shadow-depth twins at the warm's compile). */
 addDepth(root:T.Object3D):number;
 pending():boolean;
 stats:{items:number;done:number;programs:number;ms:number;parallel:boolean;skipped:number};
 dispose():void;
};
/** The warm's proxy scene + queue. `lights`: the warm's stand-in lights (cloned here; the warm keeps its own for the island). */
export function createProgWarm(renderer:T.WebGLRenderer,bg:T.Color,fog:T.Scene['fog'],lights:T.Light[],opts:{recipes?:readonly ProgRecipe[];beacon?:(s:string)=>void}={}):ProgWarm{
 const beacon=opts.beacon??bootMark;
 const parallel=renderer.extensions.get('KHR_parallel_shader_compile')!==null;
 const scene=new T.Scene();scene.background=bg;scene.fog=fog;scene.matrixWorldAutoUpdate=false;
 // the shadow pass compiles with no scene (no fog, no environment) but the frame's lights: a fog-free scene with the same lights
 const lightScene=new T.Scene();
 const cloneLight=(l:T.Light)=>{const c=l.clone() as T.Light&{target?:T.Object3D;shadow?:T.LightShadow};const src=l as T.Light&{shadow?:T.LightShadow};if(src.shadow&&c.shadow)c.shadow.mapSize.copy(src.shadow.mapSize);return c;};
 for(const l of lights){scene.add(cloneLight(l));lightScene.add(cloneLight(l));}
 const camera=new T.PerspectiveCamera(40,1,1,500);camera.updateMatrixWorld();
 const rt=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
 const items:Item[]=[],seen=new Set<string>(),holder=new T.Scene();holder.matrixWorldAutoUpdate=false;
 const stats={items:0,done:0,programs:0,ms:0,parallel,skipped:0};const t0=performance.now();
 const progCount=()=>(renderer.info as unknown as {programs?:unknown[]}).programs?.length??0;
 const watch:T.Material[]=[];let lastNew=-1e9,disposed=false,ended=false;
 const recipes=opts.recipes??PROG_RECIPES;
 for(const r of recipes){try{const objs=r.make({scene});for(const o of objs){scene.add(o);o.updateMatrixWorld(true);items.push({o,mode:'scene'});}}catch{beacon(`prog:skip ${r.id}`);}}
 // recipe objects: hidden parts too (a costume part hidden on the stand-in, e.g. the hat, is shown on Town's player)
 try{const {twins,skipped}=depthTwins(scene,seen,true);stats.skipped+=skipped;for(const t of twins)items.push({o:t,mode:'depth'});}catch{/* none */}
 const cw=comicWarmScenes(renderer);
 if(cw)for(const s of cw.scenes){items.push({o:s,mode:'screen',camera:cw.camera,target:s});if(cw.post&&s===cw.scenes[0])items.push({o:s,mode:'rt',camera:cw.camera,target:s});}
 stats.items=items.length;beacon(`prog:start ${items.length}${parallel?' k':' s'}`);
 const compileOne=(it:Item)=>{
  const prevT=renderer.getRenderTarget();
  try{
   if(it.mode==='screen'||it.mode==='rt'){if(it.mode==='rt')renderer.setRenderTarget(rt);renderer.compile(it.o,it.camera!,it.target);}
   else{(holder as unknown as {children:T.Object3D[]}).children=[it.o];
    if(it.mode==='depth'){applyDepthState(it.o);renderer.setRenderTarget(rt);renderer.compile(holder,camera,lightScene);}
    else renderer.compile(holder,camera,scene);}
  }catch{/* this one links at first draw as before */}
  finally{(holder as unknown as {children:T.Object3D[]}).children=[];if(renderer.getRenderTarget()!==prevT)renderer.setRenderTarget(prevT);}
  if(parallel)it.o.traverse(o=>{const m=(o as T.Mesh).material;if(m)for(const x of Array.isArray(m)?m:[m])watch.push(x);});
 };
 const finish=()=>{if(ended)return;ended=true;stats.ms=Math.round(performance.now()-t0);
  beacon(`prog:end ${stats.programs} ${stats.ms}ms`);
  // drop the proxies (nothing was uploaded); materials are kept un-disposed so their programs stay cached
  scene.clear();lightScene.clear();items.length=0;watch.length=0;try{rt.dispose();}catch{}};
 // with KHR: poll completion (COMPLETION_STATUS_KHR via three's isReady, non-blocking) only for the report and the proxies' release
 const ready=()=>{const props=renderer.properties;for(let i=watch.length-1;i>=0;i--){let ok=true;try{const p=(props.get(watch[i]) as {currentProgram?:{isReady:()=>boolean}}).currentProgram;ok=!p||p.isReady();}catch{ok=true;}if(ok)watch.splice(i,1);}return watch.length===0;};
 return {stats,
  step(){
   if(disposed||ended)return;
   if(stats.done>=items.length){if(!parallel||ready()||performance.now()-t0>DONE_WAIT_MS)finish();return;}
   const t1=performance.now();
   if(!parallel&&t1-lastNew<GAP_MS)return;
   while(stats.done<items.length&&performance.now()-t1<SLICE_MS){
    const b=progCount();compileOne(items[stats.done++]);const n=progCount()-b;
    if(n>0){stats.programs+=n;lastNew=performance.now();if(!parallel)break;}}
  },
  addDepth(root){if(disposed||ended)return 0;const {twins,skipped}=depthTwins(root,seen);stats.skipped+=skipped;for(const t of twins)items.push({o:t,mode:'depth'});stats.items=items.length;return twins.length;},
  pending(){return !disposed&&!ended;},
  dispose(){if(disposed)return;disposed=true;if(!ended){ended=true;scene.clear();lightScene.clear();items.length=0;watch.length=0;try{rt.dispose();}catch{}}},
 };
}
