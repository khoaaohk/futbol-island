import {startPointNow} from './lastSpot';
import * as T from 'three';import {installSafeCompileAsync} from '../graphics/safeCompileAsync';
import {lagOn} from '../lagSwitches';import {conductor} from '../conductor';import {driverQueue} from '../graphics/driverQueue';import {withCreatures} from '../graphics/seaCreatures';import {firstDraws} from '../graphics/firstDraw';import {SEA_SURF} from '../graphics/seaSurf';import {poOn,poLoadTap,poTownPhase} from '../graphics/primeOrder';import {nightWarmOn,installSpotGuard} from '../graphics/nightWarm';import {installNoBlock} from '../graphics/noBlockPrograms';import {addWarmMiss,warmMissOn} from '../graphics/warmMiss';import {load2On,l2View} from '../graphics/load2';
import {buildTownSteps,runSteps,type TownWorld} from './world';
import {gashaponGlassMaterial} from '@/lib/graphics/gashaponMesh';import {installUploadMarks} from '@/lib/graphics/geometryCopies';import {bindCanvasRelease} from '@/lib/graphics/canvasRelease';
import {attachHorizonHaze} from '@/lib/graphics/horizonHaze';
import '@/lib/graphics/shadowEdgeFade';// soft shadow-box edge, patched into three's chunk before the warm-up compile
import {createVendingMachines,type VendingMachines} from '@/lib/graphics/vendingMachines';
import {readArcadeWallet} from '@/lib/arcade/arcadeWallet';
import {graphicsQuality} from '@/lib/graphics/quality';
import {heatOptions} from '@/lib/graphics/heatTier';
import {applyLambertScenery} from '@/lib/graphics/lambertScenery';
import {applyGfxDevSwitches} from '@/lib/graphics/gfxDevSwitches';
import {bootMark,warmError} from '@/lib/boot/perfMarks';import {flOn,flFast,paceIdle} from '@/lib/fastload';import {PACE_PHONE,PACE_DESKTOP,paceSliceBytes,runPaced,webglFence} from '@/lib/graphics/paceBudget';import {prebuiltPathPacks} from '@/lib/prebuiltPath';import {createPlayer} from '@/lib/graphics/player';import {defaultBeanLookFor,DEFAULT_CASUAL_OUTFIT} from '@/lib/graphics/beanLook';import {createSkyDome} from '@/lib/graphics/skyDome';import {readTimeOfDay} from './fishing/timeOfDay';
import {createUploadGate,uploadOverride} from '@/lib/graphics/uploadBudget';import {WARM_MISS_RECIPES} from '@/lib/graphics/warmMiss';import {createBackpack,wornBackpackKind} from '@/lib/graphics/backpack';import {essReadyMode} from '@/lib/graphics/coldFreeze';import {fv3On} from '@/lib/graphics/firstVisit3';import {fv3DiveRecipe} from './fv3Recipes';import {createProgWarm,PROG_RECIPES,type ProgWarm} from '@/lib/graphics/progWarm';import {installLoadWarm,loadWarmFor,type LoadWarm} from '@/lib/graphics/loadWarm';import {installShaderSalt} from '@/lib/graphics/shaderSalt';import {setIslandTexturesRenderer} from './islandTextures';
import {memOn} from '@/lib/memSwitches';
import {comicFx,fxMaterial,fxQuad,fxStrokeMaterial} from '@/lib/graphics/comicFx';
import {comicOn} from '@/lib/graphics/comicLook';import {PrebuiltFallback,setPrebuiltRenderer,prebuiltFail,prebuiltOn,prebuiltReleaseWarm} from './prebuiltIsland';import {freeupEnabled,prepareBackdropForFree,freeChunksAfterUpload} from '@/lib/graphics/freeAtUpload';

/**
 * The warm island (preload pass, Oct 9 2026; user: "the tan screen takes a while … can we load while they are on the main page?").
 *
 * When a player shows they are about to play (Start · Get my save code, or Play), the title screen builds the island's heavy,
 * static part here, in slices it schedules in idle time (components/root/islandPreload.ts): the WebGL renderer, the scene with the
 * whole static world (lib/town/world.ts buildTownSteps, ~12 slices) and the vending machines (their ball atlas starts downloading
 * and decoding), then ONE renderer.compileAsync for the world's shaders. Town takes all of it on mount (takeWarmIsland) instead of
 * building it while the tan sheet waits.
 *
 *  - No render loop: nothing here calls requestAnimationFrame or renders a frame; compileAsync polls with setTimeout (three.js) and
 *    the canvas is never attached, so the title screen stays at 0 rAF at rest. Geometry and textures are not uploaded (no render).
 *  - The compile uses stand-in lights shaped like Town's (one hemisphere + one shadow-casting sun, same shadow map type, colour
 *    space and tone mapping), so Town's first frame finds the same programs; they are removed before the hand-over.
 *  - Never used (no Play): disposeWarmIsland() releases the WebGL context (dispose + forceContextLoss) and drops the scene.
 *  - A Play before the build has finished: takeWarmIsland() runs the remaining slices synchronously (no work is thrown away); only
 *    the shader warm-up is skipped (Town's first frame compiles as before).
 */
export type WarmIsland={renderer:T.WebGLRenderer|null;scene:T.Scene;world:TownWorld;vending:VendingMachines};
export type WarmInfo={phase:Phase;slices:number;programs:number;geometries:number;textures:number;ms:number};
type Phase='idle'|'building'|'compiling'|'ready'|'taken'|'disposed';

let phase:Phase='idle',slices=0,startedAt=0,builtMs=0;
let renderer:T.WebGLRenderer|null=null,antialias=false,scene:T.Scene|null=null,world:TownWorld|null=null,vending:VendingMachines|null=null;
let build:Generator<unknown,TownWorld,unknown>|null=null;
/** The in-flight shader compile and its stand-in lights (removed the moment Town takes the scene). */
let compiling:Promise<unknown>|null=null,standIns:T.Object3D[]=[];
const dropStandIns=()=>{for(const o of standIns){o.removeFromParent();if((o as T.Light).isLight)(o as T.Light).dispose?.();}standIns=[];};
/** fl_prelink stand-ins kept alive (their programs stay in the renderer's cache for Town). */
const prelinkKeep:unknown[]=[];
/** fastload-2 fix (verify B1): ONE island per page. Town claims the page's island on mount (takeWarmIsland, taken or not) until it is gone
 *  (townGone): a warm that has not started building by then never starts (it would be a second island next to Town's own). */
let townClaimed=false;
/** Islands this module has made and not yet handed over or disposed (0 or 1; tests / __fiWarmInfo). */
export const liveWarmIslands=():number=>scene?1:0;
/** Town unmounted: a later warm on this page (a room return, the title again) may build. */
/** title-smooth: a title (idle) slice links programs for at most this long (one new program can take longer: it is never split). */
export const COMPILE_SLICE_MS=8;
export function townGone(){townClaimed=false;}
/** prog-bg fl_prog (lib/graphics/progWarm.ts): Town's own programs, compiled from the warm's first slice. */
let prog:ProgWarm|null=null;
/** lag_loadwarm (lib/graphics/loadWarm.ts): the load set's compiles + links, issued a few per tick from the renderer's creation (title). */
let lw:LoadWarm|null=null;
// Stepped in idle (title) slices, and in eager slices only on the packs path, where the build waits on the pack stream: on the device
// path an eager build is CPU-bound and three's synchronous half of each compile (source assembly, 10-40 ms a program at 4x CPU) was a
// straight loss (Chrome Pixel 4x dwell 0: +1.7 to +6 s, measured); there the queue simply waits for the next idle slice or Town's gate.
const progStep=()=>{if(lw)try{lw.tick(paceIdle()?'title':'load');}catch{/* best effort */}if(!prog||!(paceIdle()||prebuiltPathPacks()))return;try{prog.step();}catch{prog.dispose();prog=null;}};
/** The stand-in lights Town's frame 0 has (one hemisphere + one shadow-casting sun; at night with fl_prelink the 4-spot stadium pool). */
/**
 * essready=2 (1c, COLD-FREEZE-DEC4.md "ROUND 2"): the programs the first seconds of play draw and would block on, issued FIRST on the
 * title (tier-A queue of the title's load warm, ahead of the world): the beach finds, the backpack (mesh + the jetpack flame, hidden until
 * the first take-off: the 13 Pro Max blocked on it at +1.5-3 s, program made 0 ms before), the arrival + jet effects come with
 * PROG_RECIPES' tier A. Plus the upload gate's override (13 Pro Max: `nb:first upload-override 500-1000 out` on the TITLE page): linked in
 * the background at the renderer's creation, with the gate's own key (empty scene, a render target, ortho camera).
 */
function essTitleFirst():T.Object3D[]{const out:T.Object3D[]=[];
 try{const bf=WARM_MISS_RECIPES.find(r=>r.id==='beach-finds');if(bf)out.push(...bf.make());}catch{/* links later */}
 try{const b=createBackpack();if(b&&b.root){out.push(b.root);if(conductor.on)out.push(wornBackpackKind(b));/* calm-start: this one is empty until a rig wears it, and an empty one has another program */}}catch{/* links later */}
 try{const g=new T.Mesh(new T.BoxGeometry(1,1,1),gashaponGlassMaterial());g.name='gashapon-glass';out.push(g);}catch{/* links later */}// ROUND 3: the Arcade street's gashapon glass (XS: 1.4-2.4 s first use on the walk)
 out.push(...essTitleFx());// night-fixes (Dec 6): the comic effects of the first walk (XS: 1.2-1.35 s LATE first draw, both arms)
 for(const o of out)o.updateMatrixWorld(true);return out;}
/** night-fixes (Dec 6 2026, real XS round 3: `LATE comic-fx-match-ring` / ball-trail-ribbon / hit-pulse / player-foot-ring / hit-star
 *  1.2-1.35 s on the home-street walk): stand-ins with the SAME material recipes (program keys) as lib/graphics/matchFxRings.ts (instanced,
 *  instance colours), ballEffects.ts (the trail stroke), ballReactions.ts (hit star, hit pulse) and Town's player-foot-ring, so their links
 *  run on the title. Comic effects only in the comic look (comicFx). */
function essTitleFx():T.Object3D[]{const out:T.Object3D[]=[];
 try{if(comicFx()){
  const ring=new T.InstancedMesh(fxQuad('ring',1.04),fxMaterial({zfade:true,dash:.46,dashN:9,cut:.09,name:'comic-fx-match-ring'}),1);ring.setColorAt(0,new T.Color(1,1,1));ring.name='match-fx-rings';out.push(ring);
  const rib=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(9),3)),fxStrokeMaterial('#fff1b3'));rib.name='ball-trail-ribbon';out.push(rib);
  const star=new T.Mesh(fxQuad('star',.2),fxMaterial({color:'#ffe17b',name:'comic-fx-hit-star'}));star.name='ball-hit-stars';out.push(star);
  const pulse=new T.Mesh(fxQuad('ring',1.06),fxMaterial({color:'#ffffff',opacity:.8,dash:.42,dashN:9,cut:.12,name:'comic-fx-hit-pulse'}));pulse.name='ball-hit-stars';out.push(pulse);}}catch{/* links later */}
 try{const foot=new T.Mesh(new T.RingGeometry(.48,.54,48),new T.MeshBasicMaterial({color:'#fff0b7',transparent:true,opacity:.8,side:T.DoubleSide,forceSinglePass:true}));foot.name='player-foot-ring';out.push(foot);}catch{/* links later */}
 return out;}
function essUploadKey(r:T.WebGLRenderer){
 const h=new T.Scene(),g=new T.BoxGeometry(1,1,1),m=uploadOverride(),rt=new T.WebGLRenderTarget(1,1,{depthBuffer:false}),prev=r.getRenderTarget();
 h.add(new T.Mesh(g,m),new T.InstancedMesh(g,m,1));
 try{r.setRenderTarget(rt);r.compile(h,new T.OrthographicCamera());}catch{/* links at the gate */}finally{try{r.setRenderTarget(prev);}catch{}rt.dispose();g.dispose();}
}
function standInLights(shadowSize:number):T.Object3D[]{
 const hemi=new T.HemisphereLight('#ffe0aa','#9b785c',1.6),sun=new T.DirectionalLight('#ffc477',3.4);// intensities mirror the day preset (Nov 10 2026); they do not change the program
 sun.castShadow=true;sun.shadow.mapSize.set(shadowSize,shadowSize);const out:T.Object3D[]=[hemi,sun,sun.target];
 // fl_prelink: at night Town's first frame also has the stadium spot pool (lib/town/fieldLighting.ts: 4 spots, no shadows) in every lit program
 if(flOn('prelink')&&readTimeOfDay()==='night'||nightWarmOn()&&installSpotGuard())/* lag_nightwarm: Town's pool is in the light set day and night */for(let i=0;i<(lagOn('lights')?1:4);i++){/* lag_lights: Town's pool is one spot */const sp=new T.SpotLight('#fff0d5',0,180,1.18,.72,2);sp.castShadow=false;out.push(sp,sp.target);}
 return out;
}

/** Town's renderer settings (components/Town.tsx), applied before the compile so the program keys match. */
export function configureIslandRenderer(r:T.WebGLRenderer){
 installShaderSalt();// ?shader_salt=<n> only (phone cold tests, lib/graphics/shaderSalt.ts); nothing without the parameter
 installNoBlock(r);driverQueue(r);// lag_noblock: gate every program this renderer makes from its first one (lib/graphics/noBlockPrograms.ts)
 bindCanvasRelease(r);// mem_canvas: this renderer's uploads release their canvases (before anything captures r.render)
 installSafeCompileAsync(r);
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.0;
 applyGfxDevSwitches(r);// dev-only ?gfx= A/B switches (tone curve, shadow filter); a no-op without a flag and in production
}

/**
 * The warm-up as slices: each next() does one bounded piece; a yielded promise (the shader compile) is awaited by the scheduler.
 * Restartable after a dispose. Returns false from the generator when WebGL is unavailable (Town then shows its own error).
 */
export function* warmIslandSteps():Generator<void|Promise<unknown>,boolean,unknown>{
 if(phase!=='idle'&&phase!=='disposed')return phase!=='taken';
 if(townClaimed){bootMark('warm:skip-town');return false;}// Town builds (or holds) the island: never a second one
 if(scene)disposeWarmIsland();// never two: anything left of an earlier warm goes first
 phase='building';slices=0;startedAt=performance.now();bootMark('warm:start');
 // load2 (Dec 4 2026): when the warm started on the page clock (s): now, window load, title prefetch, game code in, packs in, first paint;
 // the beacon restarts at warm:start, so the phone's title chain is otherwise lost (LOAD2-DEC4.md)
 try{const g=(n:string)=>{const e=performance.getEntriesByName(n);return e.length?(e[0].startTime/1000).toFixed(1):'-';},nv=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined;
  bootMark(`wat ${(performance.now()/1000).toFixed(1)} L${nv&&nv.loadEventStart>0?(nv.loadEventStart/1000).toFixed(1):'-'} P${g('fi:prefetch:start')} G${g('fi:game-chunk:done')} D${g('fi:pb:prefetch-done')} F${g('first-contentful-paint')}`);}catch{/* a mark only */}
 const quality=graphicsQuality();antialias=quality.antialias;
 installUploadMarks();try{renderer=new T.WebGLRenderer({antialias,powerPreference:'default'});configureIslandRenderer(renderer);lw=installLoadWarm(renderer);if(poOn('log'))poLoadTap(renderer);/* prime-order log: the GL tap from the title on (off: skipped) */lw?.first(firstDraws(renderer));if(conductor.on){if(!paceIdle())lw?.few();/* no title, or its tap came first */SEA_SURF.m?.seaAhead(renderer);conductor.title(paceIdle(),0);const g=globalThis as {__fiLwTap?:()=>void},was=g.__fiLwTap;g.__fiLwTap=()=>{conductor.title(false);was?.();};/* the tap (lib/loadProgress.ts) */}/* calm-start: the sea's four pictures */}catch{renderer=null;}
 slices++;yield;
 // fl_prog: Town's own programs start compiling now (before the island exists), stepped once per warm slice below
 if(renderer&&!lw&&flOn('prog')&&(paceIdle()||prebuiltPathPacks()))try{const bg=new T.Color('#e8b98b'),tmp=new T.Scene();tmp.background=bg;const fog=attachHorizonHaze(tmp);
  prog=createProgWarm(renderer,bg,fog,standInLights(quality.shadowSize).filter(o=>(o as T.Light).isLight) as T.Light[]);progStep();slices++;yield;}catch{prog=null;}
 scene=new T.Scene();scene.background=new T.Color('#e8b98b');attachHorizonHaze(scene);// compiled with the haze Town uses (no recompile)
 // lag_loadwarm: the world's materials join as the build makes them, under the stand-in lights (Town's frame-0 keys); Town's own object
 // kinds through their real factories (progWarm's recipes) first
 if(lw)try{const v=l2View(),lc=new T.PerspectiveCamera(70,window.innerWidth/window.innerHeight*.52,1,2000);lc.position.set(...v.from);lc.lookAt(...v.to);/* short card: what Town's first pictures see: as wide as its camera (40 degrees), but up to the horizon: it comes down behind the player before the card goes */lw.watch(scene,lc,standInLights(quality.shadowSize).filter(o=>(o as T.Light).isLight),true);
  if(essReadyMode()===2){try{essUploadKey(renderer!);}catch{}lw.add(essTitleFirst(),true);bootMark('ess:title');}/* essready=2 (1c): first on the title */
  for(const r of PROG_RECIPES){try{const objs=r.make({scene});for(const o of objs)o.updateMatrixWorld(true);lw.add(objs,r.id==='bean-rig'||r.id==='sky'||r.id==='arrival'||r.id==='jet',r.first);}catch{/* that kind links at its first draw */}}if(fv3On('pre2'))try{const d=fv3DiveRecipe();lw.add(d,false);bootMark(`fv3:pre2 ${d.length}`);}catch{/* after frame 0 as before */}/* lag_fv3 pre2: the dive kinds on the title */if(fv3On('early')){const fr=renderer!,fl=standInLights(quality.shadowSize);void import('@/lib/graphics/fv3Early').then(m=>m.fv3EarlyStart(fr,fl,bootMark)).catch(()=>{});}/* rc-27: its own chunk (bundle budget; only lag_fv3 loads it) *//* lag_fv3 early: the depth programs on the title */if(!load2On('b'))addWarmMiss(lw);/* load2 b: after the world (warm:built) *//* lag_warmmiss: kinds made after the hold (shore sheet, beach finds, crowd bean rows, truck indicator) */if(lagOn('firstdraw'))withCreatures(k=>{if(k)lw?.add([k.humpbackProgram()],false);});/* first-draw */lw.tick('title');}catch{/* today's path */}
 setPrebuiltRenderer(renderer);setIslandTexturesRenderer(renderer);build=buildTownSteps(scene);
 // ?prebuilt=1 (lib/town/prebuiltIsland.ts): the build may yield the pack stream's promise (it waits for the last pack); any prebuilt
 // failure throws PrebuiltFallback: the half-built scene is disposed and the island is built on the device as before.
 for(let again=0;;){if(currentPhase()!=='building')return false;let r:IteratorResult<unknown,TownWorld>;
  try{r=build.next() as IteratorResult<unknown,TownWorld>;}catch(e){if(e instanceof PrebuiltFallback)bootMark('warm:pb-fallback');else{/* SPEED-1: any other error: said, and the build starts once more here, in slices (it ended the preparation without a word, and Town built it all in one go) */if(again++)throw e;warmError(e);if(prebuiltOn())prebuiltFail('warm');}disposeSceneOnly(scene!);scene=new T.Scene();scene.background=new T.Color('#e8b98b');attachHorizonHaze(scene);build=buildTownSteps(scene);slices++;yield;continue;}
  slices++;if(r.done){world=r.value;break;}progStep();yield r.value instanceof Promise?r.value:undefined;}
 setPrebuiltRenderer(null);setIslandTexturesRenderer(null);
 build=null;
 if(paceIdle()){slices++;yield;}/* title-smooth: the build's end, the vending machines and the scenery swap each get their own title slice */
 vending=createVendingMachines(scene,{coins:()=>readArcadeWallet().balance});slices++;
 if(paceIdle()){slices++;yield;}
 if(quality.phone&&heatOptions().lambertScenery)applyLambertScenery(scene);
 builtMs=performance.now()-startedAt;bootMark('warm:built');
 if(lw&&load2On('b'))try{addWarmMiss(lw);}catch{/* they link at their first draw */}/* load2 b: the warm-miss stand-ins queue AFTER the world's own programs (lag_warmmiss put them first: the XS linked 18 world programs before frame 0) */
 if(renderer&&conductor.on)world.islandShore.early(renderer,scene);/* calm-start: the strip and the waves are in the scene when the card's list of programs is made */
 yield;
 if(currentPhase()!=='building')return false;
 if(renderer){
  phase='compiling';bootMark('warm:compile-start');
  const camera=new T.PerspectiveCamera(40,1,1,500);standIns=standInLights(quality.shadowSize);
  scene.add(...standIns);
  // fl_prog: the island's shadow-depth programs join the background queue (frame 0's shadow pass linked them synchronously)
  if(prog&&!lw)try{bootMark(`prog:island-depth ${prog.addDepth(scene)}`);}catch{/* frame 0 links them as before */}
  // fl_prelink: programs Town's first frame draws that the static world does not hold: the bean rig's four kinds (BeanMaterial,
  // customProgramCacheKey bean-<kind>-v3) and the sky dome. One hidden-from-play stand-in each, compiled with the world, removed
  // before the hand-over and NEVER disposed (a dispose would release the program Town is about to reuse; they are small).
  if(flOn('prelink')&&!prog&&!lw)try{const rig=createPlayer('warm-prelink','home',true,true);rig.setBeanLook(defaultBeanLookFor('warm-prelink'),DEFAULT_CASUAL_OUTFIT);/* dressed like every rig (tests/bean-looks.cjs): the bean programs Town's dressed player links */rig.root.name='warm-prelink-rig';standIns.push(rig.root);prelinkKeep.push(rig);
   const sky=createSkyDome(scene.background as T.Color);standIns.push(sky.mesh);prelinkKeep.push(sky);scene.add(rig.root,sky.mesh);bootMark('warm:prelink');}catch{/* the gate links them as before */}
   if(paceIdle()){slices++;yield;if((phase as Phase)!=='compiling')return false;}/* title-smooth: the stand-ins (bean rig, sky) and the first program links in separate title slices */
  // title-smooth (Dec 2 2026): on the title (idle slices) the programs link one object's material at a time, a few ms of work per
  // slice (WebKit has no parallel-compile extension: compileAsync linked every program in ONE ~130 ms task). After Play (eager)
  // compileAsync takes whatever is left in one call, as before; it finds the sliced programs in three's cache.
  if(paceIdle()&&!lw){const sc=scene!,seen=new Set<string>(),objs:T.Object3D[]=[];
   sc.traverseVisible(o=>{const m=(o as T.Mesh).material;if(!m)return;const k=(Array.isArray(m)?m.map(x=>x.id).join('.'):String(m.id))+o.type;if(!seen.has(k)){seen.add(k);objs.push(o);}});
   let i=0;while(i<objs.length&&paceIdle()){const t=performance.now();while(i<objs.length&&performance.now()-t<COMPILE_SLICE_MS){try{renderer.compile(objs[i],camera,sc);}catch{/* compileAsync below */}i++;}
    if(i<objs.length){slices++;yield;if((phase as Phase)!=='compiling')return false;}}
   bootMark(`warm:compile-sliced ${i}/${objs.length}`);}
  // lag_loadwarm: no one-batch compileAsync (every world program issued at once): the load warm issues them a few per tick
  const job=(lw?Promise.resolve():renderer.compileAsync(scene,camera)).catch(()=>undefined).finally(()=>{if(compiling===job)compiling=null;bootMark('warm:compile-end');});
  compiling=job;yield job;
  if((phase as Phase)!=='compiling')return false;
  dropStandIns();
  // mem_upload (Nov 30 2026, lib/graphics/uploadBudget.ts): the static island goes to the GPU in budgeted slices now, one per gate
  // (idle gap), nearest Town's first spawn (Town.tsx INITIAL_SPAWN) first, instead of in ONE task at Town's mount (the shore bake's
  // top-down render of every ground chunk: 165 MB) and the first frame. Taken mid-way: Town's own gate uploads the rest.
  // mem_freeup (lib/graphics/freeAtUpload.ts): the fishing backdrop copies the chunks first (sliced), then each warm slice frees its
  // chunks' normals / colours / uvs right after their upload (positions + index wait for Town's static shadow proxies).
  const freeup=memOn('upload')&&freeupEnabled(comicOn());
  if(freeup){bootMark('warm:backdrop');while(!prepareBackdropForFree(scene!,8)){slices++;progStep();yield;if((phase as Phase)!=='compiling')return false;}bootMark('warm:backdrop-ok');}
  if(memOn('upload')){const sc=scene!,r=renderer;
   // fl_pace (lib/graphics/paceBudget.ts): after Play (eager), every animation frame uploads slices until its ms / byte budget is spent,
   // behind a WebGL2 fence (nothing new until the GPU has drained the previous frame's), instead of one slice per 60 ms preload gate.
   // Slices on the title (idle) stay one per gate (no rAF on the title); a Play mid-way switches the rest to paced frames.
   const paceOk=flOn('pace')&&typeof window!=='undefined',pb=flFast()?PACE_DESKTOP:PACE_PHONE;
   const gate=createUploadGate(r,r.render,sc,null,startPointNow()/* lastspot: the decided start (resume spot or the square) */,{textures:false,view:null},paceOk?paceSliceBytes(pb):undefined,freeup?m=>freeChunksAfterUpload(sc,m,true):undefined);bootMark('warm:upload-start');if(lagOn('primeorder'))poTownPhase(true);/* prime-order lwq: tier A only from the warm gate to frame 0 (off: skipped) */
   while(gate.pending()){
    if(paceOk&&!paceIdle()){let fence:ReturnType<typeof webglFence>=null;try{fence=webglFence(r.getContext());}catch{fence=null;}
     yield runPaced(gate,pb,{now:()=>performance.now(),frame:fn=>{requestAnimationFrame(()=>fn());},fence,cancelled:()=>currentPhase()!=='compiling',onFrame:()=>{progStep();slices++;}})
      .then(st=>{bootMark(`pace:warm ${st.frames}f ${st.held}h ${st.steps}sl ${fence?'fence':'nofence'}`);});
     if((phase as Phase)!=='compiling'){gate.dispose();return false;}continue;}
    gate.step();progStep();slices++;yield;if((phase as Phase)!=='compiling'){gate.dispose();return false;}}
   gate.dispose();bootMark('warm:upload-end');}
 }
 // fl_prog: a warm that finished on the title keeps preparing programs in its idle slices; Play (an eager slice) ends this at once
 while(prog&&prog.pending()&&paceIdle()&&(phase as Phase)==='compiling'){progStep();slices++;yield;}
 phase='ready';bootMark('warm:ready');conductor.title(paceIdle());/* calm-start: a title with nothing left to prepare gives everybody turns (from its first step on it gave the sea some) */
 // lag_warmmiss part 2 (lib/rooms/titleRoomWarm.ts): the Arcade room's programs behind the title (kept by lag_roomkeep), cancelled by Play
 if(warmMissOn()&&lagOn('roomkeep')&&renderer){const r=renderer,l2=load2On('b');
  // load2 b: the room warm starts only once the title's program queue is drained (the load warm's set first: Town's tier A is in it),
  // re-checked every L2_ROOM_POLL_MS while the warm stays parked on the title; Play before that = no room build started, nothing wasted
  const go=()=>{void import('../rooms/titleRoomWarm').then(m=>{if(currentPhase()==='ready'&&renderer===r)m.startTitleRoomWarm(r,()=>currentPhase()==='ready'&&renderer===r,bootMark);}).catch(()=>{});};
  if(!l2)go();else{const t0=performance.now();const wait=()=>{if(currentPhase()!=='ready'||renderer!==r){bootMark('room:titlewarm arcade skip play');return;}const q=lw?.pending()??0;if(q>0){setTimeout(wait,L2_ROOM_POLL_MS);return;}bootMark(`room:titlewarm wait ${Math.round(performance.now()-t0)}`);go();};wait();}}
 return true;
}
const currentPhase=()=>phase;
/** load2 b: how often a parked title warm re-checks that its program queue is drained before the room warm starts. */
export const L2_ROOM_POLL_MS=300;

/** rc-28b: true when takeWarmIsland() + Town would build the island in ONE GO now (no warm, or a warm still building the world): Town
 *  then waits briefly for the pocket-bridge rows first (pocketBridges.ts beforeOneGoBuild). */
export function warmOneGoNeeded():boolean{return phase==='idle'||phase==='taken'||phase==='disposed'||!scene||phase==='building'&&!world;}
/** Town, on mount: the warm island, finishing any slices still to run. Null when nothing was warmed (a reload, /island-return). */
export function takeWarmIsland():WarmIsland|null{
 townClaimed=true;
 if(phase==='idle'||phase==='taken'||phase==='disposed'||!scene){if(scene)disposeWarmIsland();return null;}
 if(phase==='building'){
  if(!world&&build){try{world=runSteps(build);}catch(e){if(!(e instanceof PrebuiltFallback))throw e;prebuiltFail('taken-early');setPrebuiltRenderer(null);disposeWarmIsland();return null;}}
  build=null;
  if(!vending&&world)vending=createVendingMachines(scene,{coins:()=>readArcadeWallet().balance});
  const quality=graphicsQuality();if(quality.phone&&heatOptions().lambertScenery)applyLambertScenery(scene);
 }
 if(!world||!vending){disposeWarmIsland();return null;}
 // compiling: the in-flight compile's stand-in lights are removed when it settles; Town's own lights match them, so the programs
 // being compiled are the ones its first frame uses.
 dropStandIns();phase='taken';bootMark('warm:taken');lw?.drive();/* first-draw */lw=null;/* lag_loadwarm: Town takes it with the renderer (loadWarmFor) */
 // fl_prog: what is still queued is left to Town's link gate (it compiles the real objects); compiled programs stay cached
 if(prog){if(prog.pending())bootMark(`prog:taken ${prog.stats.done}/${prog.stats.items}`);prog.dispose();prog=null;}
 // A renderer made with another antialias setting than Town would choose now (quality changed in between) is not reused.
 let r=renderer;if(r&&antialias!==graphicsQuality().antialias){loadWarmFor(r)?.dispose();r.dispose();r.forceContextLoss();r=null;}
 // Taken mid-compile: three's compileAsync still polls this renderer's programs, so a dispose (Town's cleanup, e.g. React's dev
 // double mount) waits for it to settle instead of pulling the properties out from under the poll.
 const job=compiling;if(r&&job){const dispose=r.dispose.bind(r),lose=r.forceContextLoss.bind(r);r.dispose=()=>{void job.then(dispose);};r.forceContextLoss=()=>{void job.then(lose);};}// lose after dispose (registration order)
 const out={renderer:r,scene,world,vending};
 renderer=null;scene=null;world=null;vending=null;
 return out;
}

/** Drop a warm island nobody took: free the WebGL context and every geometry, material and texture made for it. */
/** A failed prebuilt warm build: its scene's geometries / materials / textures (the renderer stays for the device build). */
function disposeSceneOnly(sc:T.Scene){const textures=new Set<T.Texture>();
 sc.traverse(o=>{const m=o as T.Mesh;m.geometry?.dispose?.();for(const mat of m.material?(Array.isArray(m.material)?m.material:[m.material]):[]){for(const v of Object.values(mat))if(v instanceof T.Texture)textures.add(v);mat.dispose();}});
 textures.forEach(t=>t.dispose());sc.clear();}
export function disposeWarmIsland(){
 if(phase==='taken'||phase==='idle'&&!scene)return;
 phase='disposed';build=null;prog?.dispose();prog=null;lw?.dispose();lw=null;
 SEA_SURF.m?.seaDrop();conductor.reset();/* calm-start: its sea pictures and everything that waits for a turn go with it (nobody else waits now: Town holds no island) */
 try{vending?.dispose();}catch{/* best effort */}
 try{world?.dispose();}catch{/* best effort */}
 const textures=new Set<T.Texture>();
 scene?.traverse(o=>{const m=o as T.Mesh;m.geometry?.dispose?.();
  for(const mat of m.material?(Array.isArray(m.material)?m.material:[m.material]):[]){for(const v of Object.values(mat))if(v instanceof T.Texture)textures.add(v);mat.dispose();}});
 textures.forEach(t=>t.dispose());
 dropStandIns();
 // fastload-2 fix (verify B1: the footprint did not come back after a dispose): nothing may keep the dead island reachable: the scene's
 // children are detached, the pre-built module's shadow proxies / slot map go, the prelink stand-ins (their programs die with the renderer)
 try{scene?.clear();}catch{/* best effort */}
 try{prebuiltReleaseWarm();}catch{/* best effort */}setPrebuiltRenderer(null);prelinkKeep.length=0;
 // three's compileAsync keeps polling its programs until they are ready: release the context only after that, never under it.
 const r=renderer,release=()=>{if(r){try{r.renderLists.dispose();}catch{/* best effort */}r.dispose();r.forceContextLoss();}};
 if(compiling)void compiling.then(release);else release();
 renderer=null;scene=null;world=null;vending=null;bootMark('warm:disposed');
}

/** For measurements and tests (scratchpad/preload): where the warm-up is and what it holds. */
export function warmIslandInfo():WarmInfo{
 const info=renderer?.info;
 return {phase,slices,programs:info?.programs?.length??0,geometries:info?.memory.geometries??0,textures:info?.memory.textures??0,ms:Math.round(builtMs)};
}
