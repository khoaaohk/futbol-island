import * as T from 'three';
import {createPlayer} from './player';import {defaultBeanLookFor,DEFAULT_CASUAL_OUTFIT} from './beanLook';import {createSkyDome} from './skyDome';
import {createCharacterArrival} from './characterArrival';import {createJetExhaust} from './jetExhaust';
import {createRideTrail} from './rideTrail';import {createFlightTrail} from './flightTrail';
import {createForceFields} from './forceField';import {createManholeCovers} from './manholeCovers';
import {createTeachingGround} from '../town/teachingGround';import {bindFarFade} from './farFade';import {applyGroundTint,comicSandGlsl,SAND_TILE,COMIC_GROUND,BEACH_WET} from './groundTint';import {comicGrassToneGlsl,comicTileUv,comicTileBias,comicGroundTile} from './comicGround';import {cove} from '../town/shoreHills/gate';import {buildVehicleGeometry,createVehicleMaterial,CAR_STYLES} from './trafficVehicles';
import {comicWarmScenes,comicOn} from './comicLook';import {softLineGeometry,softLines} from './softLines';import {pitchTurf} from './comicGround';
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
export type ProgRecipe={id:string;/** the first picture draws it, and only Town makes it: in front on the title */first?:true;make:(c:ProgCtx)=>T.Object3D[]};
/** ?cove=1 and ?shore=1: the ground of the new shore and the rock of the west cliffs (with their plants and the wind) are one program, the first thing in the picture there. */
function coveSkin():T.Object3D[]{const C=cove();if(!C)return [];const g=new T.BoxGeometry(),n=g.getAttribute('position').count,put=(k:string,s:number)=>g.setAttribute(k,new T.BufferAttribute(new Float32Array(n*s),s));put('color',3);put('aMix',4);put('aShore',1);
 const m=new T.Mesh(g,C.skinMaterial(T,{applyGroundTint,comicSandGlsl,SAND_TILE,COMIC_GROUND,BEACH_WET,comicGrassToneGlsl,comicTileUv,comicTileBias,comicGroundTile}));m.castShadow=m.receiveShadow=true;return [m];}
/** Town's own object kinds whose programs the first frames need (link gate + frame 0 on fastload-2). Each recipe uses the real factory. */
export const PROG_RECIPES:readonly ProgRecipe[]=[
 {id:'bean-rig',make:()=>{const rig=createPlayer('warm-prog','home',true,true);rig.setBeanLook(defaultBeanLookFor('warm-prog'),DEFAULT_CASUAL_OUTFIT);/* dressed like every rig (tests/bean-looks.cjs): the bean programs Town's dressed player links */return [rig.root];}},// BeanMaterial x4 kinds + their depth materials
 {id:'sky',make:c=>{const dot=new T.DataTexture(new Uint8Array(4),1,1);dot.needsUpdate=true;return [createSkyDome(c.scene.background as T.Color,dot).mesh];}},// its program only: the picture of the clouds (4 MB, worked out point by point) is Town's to make
 {id:'arrival',make:c=>{const a=createCharacterArrival(c.scene);const r=a.root;r.removeFromParent();return [r];}},// comic-fx-arrival / -spark
 // comic-fx-jet / jetpack-downwash: the link gate compiles it before any puff is coloured, frame 0 after (instanceColor is in the key): both
 {id:'jet',make:()=>{const a=createJetExhaust().root,b=createJetExhaust().root;b.setColorAt(0,new T.Color());return [a,b];}},
 {id:'ride-trail',make:()=>[createRideTrail().root]},
 {id:'flight-trail',make:()=>[createFlightTrail().root]},
 {id:'force-field',make:()=>[createForceFields(1).mesh]},// remote-force-fields (ShaderMaterial, instanced)
 {id:'teaching',make:()=>[createTeachingGround().mesh]},
 // lib/town/fields.ts: goal nets (transparent) and fieldRuntime's marker line; the continuous sandy shore
 {id:'field-lines',make:()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0],3));
  return [new T.LineSegments(g,new T.LineBasicMaterial({color:'#c6d4cc',transparent:true,opacity:.68})),new T.LineSegments(g,new T.LineBasicMaterial({color:'#e9c66d'}))];}},
 {id:'sand',make:()=>[new T.Mesh(new T.BoxGeometry(),applyGroundTint(new T.MeshStandardMaterial({color:'#f1d6a1',roughness:1,side:T.DoubleSide}),'beach'))]},
 {id:'manhole',make:()=>[createManholeCovers([{x:0,z:0}]).root]},
 // shadow casters of the frame-0 shadow pass that are not Town objects: the static shadow proxies (three's shared depth material) and
 // the far-fade batches (customDepthMaterial 'far-fade-depth'); only their depth twins are new (the main programs are the island's)
 {id:'casters',make:()=>{const g=new T.BoxGeometry(),a=new T.Mesh(g,new T.MeshStandardMaterial()),b=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true}));bindFarFade(b);a.castShadow=b.castShadow=true;return [a,b];}},
 // short card (Dec 27 2026): the last things the loading card waited for: asked for only when the island was built. The land base, the lawn and (Dec 29 2026: 1.06 s of card in five first visits of eight) the soft pitch lines (fields.ts), a street car and the signals' lamps (streetTraffic.ts)
 {id:'ground',make:()=>{const g=new T.BoxGeometry();g.setAttribute('aEdge',new T.BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2));return [new T.Mesh(g,applyGroundTint(new T.MeshStandardMaterial({color:'#f1d6a1',roughness:1}),'land')),new T.Mesh(g,applyGroundTint(new T.MeshStandardMaterial({color:'#608870',roughness:.94}),'grass')),...(comicOn()?[new T.Mesh(softLineGeometry([0,0,1,0],0,1),softLines(new T.MeshStandardMaterial({roughness:.94})))]:[]),...(pitchTurf()?[new T.Mesh(g,applyGroundTint(new T.MeshStandardMaterial({roughness:.94,vertexColors:true}),'pitch'))]:[]),...coveSkin()];},first:true},
 {id:'street',make:()=>{const car=new T.Mesh(buildVehicleGeometry(CAR_STYLES[0],'#bb6857'),createVehicleMaterial().material),lens=new T.CircleGeometry(.2,3),lamps=new T.InstancedMesh(lens,new T.MeshBasicMaterial({toneMapped:false,fog:false,vertexColors:true,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor})/* trafficSignalLamps.ts */,1);lens.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(20),4));lens.deleteAttribute('normal');lens.deleteAttribute('uv');car.castShadow=car.receiveShadow=true;lamps.setColorAt(0,new T.Color());return [car,lamps];},first:true},
];
export {DEPTH_SIDE,depthKey,depthTwins,applyDepthState} from './depthTwins';import {depthTwins,applyDepthState} from './depthTwins';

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
