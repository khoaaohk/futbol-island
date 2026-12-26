'use client';
import {phoneLayoutQuery} from '@/lib/ui/phoneLayout';
import {wearBackpack} from '@/lib/graphics/backpack';
import {useEffect,useRef,useState} from 'react';
import * as T from 'three';
import {createPlayer} from '@/lib/graphics/player';
import {beanSkinOf} from '@/lib/graphics/beanSkin';
import {createIslandLighting} from '@/lib/graphics/islandLighting';
import {createMatchBallTexture} from '@/lib/graphics/matchBallTexture';
import {applyCelebrationArms} from '@/lib/graphics/celebrations';
import {PREVIEW_MOVES,createPreviewDriver,moveBounds,stepBounds,type PreviewFrame,type PreviewProbe} from '@/lib/graphics/previewMoves';
import {CUSTOMIZATION_OPTIONS,MAIN_PLAYER_NUMBER,beanLookFor,playerOutfit,type CharacterCustomization} from '@/lib/town/customization';
import {installComicPreviewLook,PREVIEW_STAGE} from '@/lib/graphics/comicPreviewLook';
import {lagOn,lagLevel} from '@/lib/lagSwitches';
import {bootMark} from '@/lib/boot/perfMarks';
import {welcomeIslandBusy} from '@/lib/town/welcomeWarm';
import {applyDepthState,depthTwins} from '@/lib/graphics/depthTwins';
import styles from './CharacterCustomizer.module.css';
import stage from './ComicPreviewStage.module.css';

/** After an appearance change the rig keeps drawing briefly (so the idle settles), then the preview sleeps. */
const SETTLE_MS=900;
/** After a move's loops finish and it has settled into idle, the preview draws this long more, then sleeps. */
const IDLE_TAIL_MS=700;
const FPS=24;
/** Comic look only: the display stand's radius (the moves' travel stays on it). */
const STAND_R=1.7;
/** lag_lookkeep (lib/lagSwitches.ts, Dec 2 2026, LAG-RIGS-DEC2): the stage (renderer, scene, comic look, lights, stand) of the last closed
 * preview is kept, hidden, for the next opening or Look / Backpack switch, so its WebGL context and compiled shaders are reused instead of
 * created again (362-619 ms per open at 4x). At most ONE kept stage (one extra context while nothing shows it); released after 5 minutes
 * unused, when the page is hidden, or when its context is lost. Each opening gets a fresh rig, driver and frame state, so the picture is
 * the one a new stage draws; the old rig is disposed after the new one's first frame (its programs stay cached). `&lag_lookkeep=0` = old. */
type StageIO={appearance:{current:CharacterCustomization};moveRef:{current:number};refresh:{current:(()=>void)|null};selectMove:{current:((index:number)=>void)|null}};
type Stage={readonly light:boolean;/* welcome6 */prelight:(value:CharacterCustomization)=>void;readonly lightReady:boolean;readonly lightBusy:boolean;attach:(host:HTMLDivElement,io:StageIO)=>void;detach:()=>void;dispose:()=>void;warm:(value:CharacterCustomization,done:(r:WarmResult)=>void,draw?:boolean)=>()=>void;warmPaced:(value:CharacterCustomization)=>PacedWarm;readonly lost:boolean};
/** welcome2 (lag_welcomeprep=3): the stage warm as small steps, one per calm frame (prewarmCharacterPreviewPaced). */
type PacedWarm={step:()=>'more'|'wait'|'done'|'fail';readonly why:string;readonly programs:number;readonly textures:number};
const KEEP_MS=5*60_000;
let kept:Stage|null=null,keptTimer:ReturnType<typeof setTimeout>|0=0;
const hiddenRelease=()=>{if(document.hidden)releaseKept();};
function releaseKept(){const s=kept;kept=null;if(keptTimer)clearTimeout(keptTimer);keptTimer=0;document.removeEventListener('visibilitychange',hiddenRelease);s?.dispose();}
function takeKept():Stage|null{const s=kept;if(!s)return null;kept=null;if(keptTimer)clearTimeout(keptTimer);keptTimer=0;document.removeEventListener('visibilitychange',hiddenRelease);if(s.lost){s.dispose();return null;}return s;}
function parkKept(s:Stage):boolean{if(kept||s.lost||document.hidden)return false;kept=s;keptTimer=setTimeout(releaseKept,KEEP_MS);document.addEventListener('visibilitychange',hiddenRelease);return true;}
/** welcome-freeze: the warm's poll period, its give-up time, textures uploaded per slice, and how long an unused warmed stage is kept. */
const WARM_POLL_MS=40,WARM_MAX_MS=20_000,WARM_TEX_PER_SLICE=2,WARM_KEEP_MS=5*60_000;
/** welcome2 (lag_welcomeprep=3): programs in flight at most, textures per step at most, main-thread budget of one step (ms). */
const PACED_INFLIGHT=2,PACED_TEX=2,PACED_STEP_MS=8;
export type WarmResult={ok:boolean;programs:number;textures:number;ms:number;why:string};
export type PreviewWarmState='idle'|'busy'|'ready'|'failed';
let pacedWarm=false,warmStage:Stage|null=null,warmCancel:(()=>void)|null=null,warmKeep:ReturnType<typeof setTimeout>|0=0,warmState:PreviewWarmState='idle',warmAt=0;
const warmWaiters=new Set<()=>void>();
const warmSettle=(s:PreviewWarmState)=>{warmState=s;warmAt=performance.now();for(const f of [...warmWaiters])try{f();}catch{/* a waiter's own problem */}warmWaiters.clear();};
const warmHidden=()=>{if(document.hidden)releaseWarm();};
function releaseWarm(){const s=warmStage;warmStage=null;warmCancel?.();warmCancel=null;if(warmKeep)clearTimeout(warmKeep);warmKeep=0;document.removeEventListener('visibilitychange',warmHidden);s?.dispose();if(warmState==='busy')warmSettle('failed');}
/**
 * welcome-freeze (Dec 7 2026, real iPhone XS shift 11: the welcome's first frame held 15-16 program links, 32 compiles and 27 uploads in
 * ONE 3.1-3.5 s frame, all in THIS preview's own WebGL context, linked by its first `render` and read back synchronously): a first-ever
 * session builds the welcome's stage ahead (Town, during the island's download), compiles it in the background and parks it for the
 * welcome's first opening. Idempotent; `&lag_welcomeprep=0` turns it off (caller). Beacons `wl:warm <n>` / `wl:ready|wl:fail ...`.
 */
export function prewarmCharacterPreview(value:()=>CharacterCustomization,beacon:(s:string)=>void=()=>{},draw=true):void{
 if(warmStage||warmState!=='idle'||typeof document==='undefined'||document.hidden)return;
 const s=buildStage();if(!s){warmSettle('failed');beacon('wl:fail build');return;}
 warmStage=s;warmState='busy';beacon('wl:warm');
 warmKeep=setTimeout(releaseWarm,WARM_KEEP_MS);document.addEventListener('visibilitychange',warmHidden);
 warmCancel=s.warm(value(),r=>{warmCancel=null;beacon(r.ok?`wl:ready ${r.ms} p${r.programs} t${r.textures}`:`wl:fail ${r.why} ${r.ms} p${r.programs} t${r.textures}`);warmSettle(r.ok?'ready':'failed');},draw);
}
/** welcome2 (lag_welcomeprep=3): skip a frame after a long one; give up after this long; the wait for a calm frame never ends the warm. */
const PACED_LONG_MS=50,PACED_MAX_MS=30_000;
/**
 * welcome2 (Dec 8 2026, DARK `&lag_welcomeprep=3`; the real XS, push 28: the `=1` warm during the load doubled the island's prime and froze
 * the loading card for 5 s). Started by Town right AFTER frame 0 (lib/town/welcomeWarm.ts welcomeAfterFrame0). One small step per CALM
 * animation frame: a frame is skipped when the previous one was long (> PACED_LONG_MS) or `islandBusy()` (its late links / load warm).
 * Steps: build the stage; compile ONE part at a time with KHR_parallel_shader_compile (at most 2 programs in flight, completion polled
 * with isReady, never a synchronous status read); upload 1-2 textures; run each new program's first-use lookups (now linked: cheap) one
 * program a frame; ONE off-screen draw. Beacons `wl:warm`, `wl:build <ms>`, `wl:ready <ms> p t`, `wl:steps <n> m<max step ms> k<skips>`.
 */
export function prewarmCharacterPreviewPaced(value:()=>CharacterCustomization,beacon:(s:string)=>void=()=>{},islandBusy:()=>boolean=()=>false):void{
 if(warmStage||warmState!=='idle'||typeof document==='undefined'||document.hidden||typeof requestAnimationFrame==='undefined')return;
 warmState='busy';pacedWarm=true;beacon('wl:warm');const t0=performance.now();
 let raf=0,last=0,steps=0,skips=0,max=0,paced:PacedWarm|null=null,over=false;
 const finish=(ok:boolean,why:string)=>{if(over)return;over=true;if(raf)cancelAnimationFrame(raf);raf=0;warmCancel=null;
  const ms=Math.round(performance.now()-t0),p=paced?.programs??0,t=paced?.textures??0;
  beacon(ok?`wl:ready ${ms} p${p} t${t}`:`wl:fail ${why} ${ms} p${p} t${t}`);beacon(`wl:steps ${steps} m${Math.round(max)} k${skips}`);warmSettle(ok?'ready':'failed');};
 const frame=(now:number)=>{raf=0;if(over)return;
  const gap=last?now-last:0;last=now;
  if(performance.now()-t0>PACED_MAX_MS){finish(false,'time');return;}
  let busy=false;try{busy=islandBusy();}catch{/* the probe's own problem */}
  if(gap>PACED_LONG_MS||busy||document.hidden){skips++;raf=requestAnimationFrame(frame);return;}
  const a=performance.now();
  if(!paced){const s=buildStage();if(!s){finish(false,'build');return;}
   warmStage=s;warmKeep=setTimeout(releaseWarm,WARM_KEEP_MS);document.addEventListener('visibilitychange',warmHidden);
   paced=s.warmPaced(value());const d=performance.now()-a;beacon(`wl:build ${Math.round(d)}`);steps++;max=Math.max(max,d);raf=requestAnimationFrame(frame);return;}
  const r=paced.step(),d=performance.now()-a;if(r!=='wait'){steps++;max=Math.max(max,d);}
  if(r==='done'){finish(true,'');return;}if(r==='fail'){finish(false,paced.why);return;}
  raf=requestAnimationFrame(frame);};
 warmCancel=()=>{if(!over){over=true;if(raf)cancelAnimationFrame(raf);raf=0;}};
 raf=requestAnimationFrame(frame);
}
/** welcome6 (DARK `&lag_welcomeprep=6`, WELCOME6-DEC10.md): the welcome's LIGHT stage built and linked after frame 0 (lib/town/welcomeWarm.ts
 *  arm6, on calm frames), so the card opens with its character ready; kept for Back; released (once its compile settled: no context loss
 *  mid-compile) when the welcome closes. Beacons `wl:pre6 start|fail`, `wl:light ready ... pre6`, `wl:take6 ready|busy`. */
let light6:Stage|null=null;
export function prelight6(value:()=>CharacterCustomization,beacon:(s:string)=>void=()=>{}):void{
 if(light6||typeof document==='undefined'||document.hidden)return;
 const s=buildStage(true);if(!s){beacon('wl:pre6 fail build');return;}light6=s;try{s.prelight(value());}catch{light6=null;s.dispose();beacon('wl:pre6 fail');}
}
export function light6Ready():boolean{return !!light6&&!light6.lost&&light6.lightReady;}
export function releaseLight6():void{const s=light6;light6=null;if(!s)return;let n=0;const go=()=>{if(s.lightBusy&&n++<100){setTimeout(go,100);return;}s.dispose();};go();}
/** The warm's state ('idle' = none started) and a one-shot wait for it to settle (ready / failed); returns an unsubscribe. */
export function characterPreviewWarm(){return {state:warmState,since:warmAt,onSettled(f:()=>void){if(warmState!=='busy'){f();return()=>{};}warmWaiters.add(f);return()=>{warmWaiters.delete(f);};}};}
/** The warmed stage for the welcome's first opening (a warm still running is stopped: whatever it compiled is kept). */
function takeWarm():Stage|null{const s=warmStage;if(!s){if(pacedWarm&&warmCancel){warmCancel();warmCancel=null;if(warmState==='busy')warmSettle('failed');}/* welcome2: a paced warm that has not built its stage yet stops */return null;}warmStage=null;if(warmKeep)clearTimeout(warmKeep);warmKeep=0;document.removeEventListener('visibilitychange',warmHidden);
 if(warmCancel){warmCancel();warmCancel=null;if(warmState==='busy')warmSettle('failed');}
 if(s.lost){s.dispose();return null;}return s;}
/** welcome3 (Dec 8 2026, DARK `&lag_welcomeprep=4`, WELCOME3-DEC8.md): the welcome's LIGHT preview. Same rig, comic shading and studio lights,
 *  but no shadow pass (no depth programs, no shadow map, no shadow catcher: the contact blob stays), no ink pass (no composite program, no
 *  MSAA target + depth texture; outlines are off game-wide since Dec 6) and the stand's lit sides share the ball's map program (a 1x1 white
 *  map). Nothing draws until its programs are linked: compileAsync (KHR_parallel_shader_compile, completion polled, no synchronous status
 *  read), then one texture upload per frame, then the first draw and the usual fade. The card's text and buttons work meanwhile. A look
 *  change compiles its new programs the same way (the old frame stays up until they link). The island's first-seconds GPU work goes first
 *  (welcomeIslandBusy, at most LIGHT_DEFER_MS). Beacons `wl:light ...` (first preview of the page only). */
const LIGHT_DEFER_MS=3000,LIGHT_CAP_MS=10_000;let lightLines=0;
const lightMark=(s:string)=>{if(lightLines<8){lightLines++;bootMark('wl:light '+s);}};
function buildStage(light=false):Stage|null{
  let element:HTMLDivElement|null=null,appearance!:StageIO['appearance'],moveRef!:StageIO['moveRef'],io:StageIO|null=null,lost=false,uses=0,oldRig:{rig:ReturnType<typeof createPlayer>;pack:ReturnType<typeof wearBackpack>}|null=null;
  const dropOldRig=()=>{if(!oldRig)return;oldRig.pack?.dispose();oldRig.rig.dispose();oldRig=null;};
  let self:Stage|null=null;
  let renderer:T.WebGLRenderer;
  // y3 (Dec 15 2026, DARK `&lag_welcomeprep=7`): the welcome6 path (built + linked after frame 0, before the card opens) with the FULL
  // look (shadow pass + catcher, ink pass, blob mips, separate bean programs): the card is the default card, pixel for pixel.
  const lv=light?lagLevel('welcomeprep'):null,full=lv==='7',fullLook=!light||full;
  try{renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});}catch{return null;}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=fullLook;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const canvas=renderer.domElement;canvas.setAttribute('aria-hidden','true');canvas.dataset.characterPreview='true';canvas.style.touchAction='pan-y';canvas.style.opacity='0';canvas.style.transition=window.matchMedia('(prefers-reduced-motion: reduce)').matches?'none':'opacity .24s ease-out';canvas.addEventListener('webglcontextlost',()=>{lost=true;if(kept===self)releaseKept();});
  let revealed=false,warmedKey='';
  const scene=new T.Scene();scene.background=new T.Color('#e8b98b');
  const camera=new T.PerspectiveCamera(32,1,.1,20);camera.position.set(2.2,1.85,4.7);camera.lookAt(0,.9,0);
  const hemi=new T.HemisphereLight(),sun=new T.DirectionalLight();sun.position.set(-3,6,4);sun.castShadow=fullLook;sun.shadow.mapSize.set(512,512);Object.assign(sun.shadow.camera,{left:-2.2,right:2.2,top:2.2,bottom:-2.2,near:.1,far:15});sun.shadow.bias=-.001;scene.add(hemi,sun);
  createIslandLighting(scene,hemi,sun,renderer).update('sunset',0,true);
  const turntable=new T.Group();
  // `?look=comic` (lib/graphics/comicPreviewLook.ts): the island's banded shading, studio lights
  // and a display stand, no ink; the backdrop becomes a CSS halftone stage behind a transparent scene. Null without the switch.
  const comic=installComicPreviewLook(renderer,scene,{ink:'none'/* no black lines round the character (owner Dec 26 2026) */,lights:{hemi,key:sun},plinth:{radius:STAND_R,height:.16,y:-.012,parent:turntable},height:()=>element?element.clientHeight:0});
  if(comic)scene.background=null;
  let rig=createPlayer('you','home');let pack:ReturnType<typeof wearBackpack>=null;rig.setShirtNumber(MAIN_PLAYER_NUMBER);rig.setExpression('neutral');turntable.add(rig.root);scene.add(turntable);
  // No coloured ground (user, Sep 26 2026): the bean stands on the plain background. An invisible shadow catcher keeps
  // the sun's soft shadows (feet and ball), and a small radial blob under the player gives a contact shadow.
  const groundGeometry=new T.CircleGeometry(2.1,48),groundMaterial=new T.ShadowMaterial({color:comic?PREVIEW_STAGE.shade:'#1d3b33',opacity:comic?.3:.22});// comic: the look's lavender shade
  const ground=new T.Mesh(groundGeometry,groundMaterial);ground.rotation.x=-Math.PI/2;ground.position.y=-.01;ground.receiveShadow=true;if(fullLook)turntable.add(ground);if(comic)ground.scale.setScalar(STAND_R/2.1);// the shadow catcher ends with the stand's top
  const blobCanvas=document.createElement('canvas');blobCanvas.width=blobCanvas.height=64;{const g=blobCanvas.getContext('2d');if(g){const r=g.createRadialGradient(32,32,0,32,32,32);const c=comic?'74,58,128':'29,59,51';r.addColorStop(0,`rgba(${c},.34)`);r.addColorStop(.55,`rgba(${c},.16)`);r.addColorStop(1,`rgba(${c},0)`);g.fillStyle=r;g.fillRect(0,0,64,64);}}
  const blobMap=new T.CanvasTexture(blobCanvas),blobGeometry=new T.PlaneGeometry(1,1),blobMaterial=new T.MeshBasicMaterial({map:blobMap,transparent:true,depthWrite:false});
  const blob=new T.Mesh(blobGeometry,blobMaterial);blob.rotation.x=-Math.PI/2;blob.position.y=-.005;blob.scale.set(.95,.7,1);blob.renderOrder=-1;turntable.add(blob);
  // light: no mip chain for the soft blob; the stand's lit sides get a white map so they use the ball's program (same defines)
  let white:T.DataTexture|null=null;
  if(!fullLook){blobMap.generateMipmaps=false;blobMap.minFilter=T.LinearFilter;
   if(comic?.plinth){white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);white.colorSpace=T.SRGBColorSpace;white.needsUpdate=true;const w=white;
    comic.plinth.traverse(o=>{const m=(o as T.Mesh).material as T.MeshStandardMaterial|undefined;if(m&&(m as T.MeshStandardMaterial).isMeshStandardMaterial&&!m.map){m.map=w;m.needsUpdate=true;}});}}
  const ballMap=createMatchBallTexture(),ballGeometry=new T.SphereGeometry(.19,20,14),ballMaterial=new T.MeshStandardMaterial({map:ballMap,roughness:.8});
  const ball=new T.Mesh(ballGeometry,ballMaterial);ball.castShadow=true;ball.visible=false;ball.name='preview-ball';turntable.add(ball);
  let driver=createPreviewDriver();
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const phone=window.matchMedia(phoneLayoutQuery(700));
  // Live limbs in the turntable's space, for the touches that follow a boot or the gloves.
  const tmpA=new T.Vector3(),tmpB=new T.Vector3();
  const probe:PreviewProbe={
   ankle:(side,out)=>{rig.root.getObjectByName(side<0?'left-ankle':'right-ankle')!.getWorldPosition(tmpA);turntable.worldToLocal(tmpA);out.x=tmpA.x;out.y=tmpA.y;out.z=tmpA.z;return out;},
   hands:out=>{rig.handPositions(tmpA,tmpB);tmpA.add(tmpB).multiplyScalar(.5);turntable.worldToLocal(tmpA);out.x=tmpA.x;out.y=tmpA.y;out.z=tmpA.z;return out;},
  };
  const syncProbe=()=>{probe.headTop=rig.headTop;probe.juggleHead=rig.juggleHead;};
  // Framing: the standing rig (tall ears, horns, oversized heads) united with the move's own box (bicycle height,
  // dive width, travel). Refit after appearance, viewport or move changes, never while turning.
  let needsFit=true,needsAppearance=true,needsMeasure=true,cameraSnap=true,framedStep=-9;
  let lightState:'idle'|'compiling'|'upload'|'ready'=light?'idle':'ready',lightAt=0,lightOpen=0,lightGen=0;
  // phone-prep (DARK `&lag_welcomeprep=5`, lib/graphics/beanMerged.ts by dynamic import): one bean program, one unlit program, visible parts only
  const w6=lv==='6'||full,merged=lv==='5'||lv==='6';let pre=false;/* welcome6: built + linked before the card opened (prelight6) */let mm:typeof import('@/lib/graphics/beanMerged')|null=null,mmFail=false,mmStand=false;
  if(merged)void import('@/lib/graphics/beanMerged').then(m=>{mm=m;},()=>{mmFail=true;});
  const bounds=new T.Box3(),center=new T.Vector3(),offset=new T.Vector3(2.2,.95,4.7).normalize(),corner=new T.Vector3(),size=new T.Vector3(),rigBox=new T.Box3();
  const right=new T.Vector3().crossVectors(camera.up,offset).normalize(),up=new T.Vector3().crossVectors(offset,right).normalize();
  const goal={position:new T.Vector3(),target:new T.Vector3(),far:20},look=new T.Vector3(0,.9,0);
  const measureRig=()=>{
   const yaw=turntable.rotation.y;turntable.rotation.y=0;turntable.updateMatrixWorld(true);rigBox.makeEmpty();
   // Bean meshes carry loose culling boxes (their shape is set in the vertex shader), so frame the bean by the
   // classic joints' meshes it follows, hidden or not. Costumes render classic and use their visible meshes.
   const bean=beanSkinOf(rig)&&(appearance.current.costume??'none')==='none';
   if(bean)rig.root.traverse(object=>{if(object instanceof T.Mesh&&!object.name.startsWith('bean-')&&object.name!=='character-selection-glow')rigBox.expandByObject(object);});
   else rig.root.traverseVisible(object=>{if(object instanceof T.Mesh)rigBox.expandByObject(object);});
   turntable.rotation.y=yaw;turntable.updateMatrixWorld(true);
   // Relative to the rig's own position, so a mid-move refit does not shift the frame.
   if(!rigBox.isEmpty()){rigBox.min.x-=rig.root.position.x;rigBox.max.x-=rig.root.position.x;rigBox.min.z-=rig.root.position.z;rigBox.max.z-=rig.root.position.z;}
  };
  const fit=()=>{
   if(needsMeasure){measureRig();needsMeasure=false;}
   // The long chained showcase follows its current step (and the next); single moves keep one stable frame.
   const id=PREVIEW_MOVES[moveRef.current]?.id??'showcase',box=id==='showcase'&&!reduced.matches?stepBounds(id,framedStep=driver.stepIndex):moveBounds(id);
   bounds.min.set(box.minX,box.minY,box.minZ);bounds.max.set(box.maxX,box.maxY,box.maxZ);
   // Tall ears, horns and oversized costume heads keep their headroom (and width) through every move.
   if(!rigBox.isEmpty()){bounds.max.y+=Math.max(0,rigBox.max.y-1.95);const wide=Math.max(0,Math.max(-rigBox.min.x,rigBox.max.x)-.42);bounds.min.x-=wide;bounds.max.x+=wide;}
   // Phones (user, Sep 26 2026: "enlarge the player"): frame tighter. Moves whose box stops at the generic 1.95 body top
   // use the rig's measured height plus a little headroom; tall moves (keep-ups, rainbow, bicycle, header, keeper,
   // celebrations) keep their own taller box, so only they zoom out. Desktop/tablet framing is unchanged.
   const tight=phone.matches;
   if(tight&&!rigBox.isEmpty()&&box.maxY<=1.951)bounds.max.y=Math.min(bounds.max.y,Math.max(1.5,rigBox.max.y+.14));
   const pad=tight?1.03:1.1;
   bounds.getCenter(center);const tan=Math.tan(T.MathUtils.degToRad(camera.fov/2));let distance=0;
   for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
    corner.set(x,y,z).sub(center);const depth=corner.dot(offset);
    distance=Math.max(distance,depth+Math.abs(corner.dot(up))*pad/tan,depth+Math.abs(corner.dot(right))*pad/(tan*camera.aspect));
   }
   goal.position.copy(center).addScaledVector(offset,Math.max(2,distance));goal.target.copy(center);goal.far=Math.max(20,distance+bounds.getSize(size).length()+5);
   if(cameraSnap){camera.position.copy(goal.position);look.copy(goal.target);cameraSnap=false;}
   camera.far=goal.far;camera.updateProjectionMatrix();camera.lookAt(look);
  };
  /** Eases the camera toward the current framing (a move change reframes smoothly while it plays). */
  const easeCamera=(dt:number)=>{const k=dt>0?1-Math.exp(-dt*5):1;camera.position.lerp(goal.position,k);look.lerp(goal.target,k);camera.lookAt(look);};
  let frame=0,last=0,elapsed=0,wakeUntil=0,idleSince=-1,visible=true,disposed=false,expression='neutral',still=false;
  const awake=()=>!disposed&&!document.hidden&&visible;
  const apply=(f:PreviewFrame,dt:number,calm:boolean)=>{
   rig.update(f.x,f.z,dt,elapsed,calm,f.motion);blob.position.x=f.x;blob.position.z=f.z;
   if(f.celebrate>=0)applyCelebrationArms(rig.root,f.celebrate);
   ball.visible=f.ballVisible;if(f.ballVisible){const px=ball.position.x,pz=ball.position.z;ball.position.set(f.ball.x,f.ball.y,f.ball.z);ball.rotation.x+=(f.ball.z-pz)/.19;ball.rotation.z-=(f.ball.x-px)/.19;}
   if(f.expression!==expression){expression=f.expression;rig.setExpression(f.expression);}
  };
  /** Reduced motion: the move's still key pose, settled with a few calm updates, drawn once. */
  const poseStill=()=>{syncProbe();const f=driver.still(PREVIEW_MOVES[moveRef.current]?.id??'showcase',probe);for(let i=0;i<12;i++){elapsed+=1/60;apply(f,1/60,true);}still=true;};
  const applyAppearance=()=>{const value=appearance.current,male=value.character!=='female';if(comic){if(element)element.dataset.comicTone=male?'sky':'coral';}else scene.background=new T.Color(male?'#a9cfe5':'#e8b6aa');rig.setAppearance(value);rig.setBeanLook(beanLookFor(value),playerOutfit(value));/* Oct 21 2026: the always-worn pack follows the kit (docs/backpack.md) */if(pack)pack.refresh(playerOutfit(value));else pack=wearBackpack(rig.root,playerOutfit(value));needsAppearance=false;syncProbe();};
  // light: compile (KHR, polled) -> one upload per frame -> ready; the first preview of a page waits for the island's busy seconds first
  const lightProgs=()=>((renderer.info as unknown as {programs?:unknown[]}).programs??[]).length;
  const lightTextures=()=>{const seen=new Set<T.Texture>();scene.traverseVisible(o=>{const m=(o as T.Mesh).material;if(!m)return;for(const x of Array.isArray(m)?m:[m]){
    for(const v of Object.values(x as unknown as Record<string,unknown>))if(v instanceof T.Texture)seen.add(v);
    for(const u of [(x as T.ShaderMaterial).uniforms,(x as unknown as {beanUniforms?:Record<string,{value:unknown}>}).beanUniforms])if(u)for(const k in u){const v=u[k]?.value;if(v instanceof T.Texture)seen.add(v);}}});
   return [...seen].filter(t=>!(t as T.Texture&{isRenderTargetTexture?:boolean}).isRenderTargetTexture&&!(t as T.DepthTexture).isDepthTexture&&!(t as T.DataTexture&{userData:{beanRow?:boolean}}).userData?.beanRow);};
  // RC-34 (Dec 9 2026): three's compileAsync polls properties.get(material).currentProgram.isReady() with no guard; a material disposed
  // while it polls (an appearance change mid-compile swaps the rig's materials; a stage disposed) has no program and the timer threw
  // `s.get(e).currentProgram.isReady` (a page error; the promise never settled, so the character waited for LIGHT_CAP_MS). The same
  // poll (renderer.compile, then COMPLETION_STATUS_KHR every 10 ms), where a material without a program is done and a disposed stage stops.
  const fullCompile=()=>new Promise<void>(done=>{const progs=()=>(renderer.info as unknown as {programs?:{isReady:()=>boolean}[]}).programs??[],p0=progs().length;
    const bv=ball.visible;ball.visible=true;try{if(comic)comic.warmCompile(scene,camera);else renderer.compile(scene,camera);
     const {twins}=depthTwins(turntable);if(twins.length){const holder=new T.Scene(),rt=new T.WebGLRenderTarget(1,1,{depthBuffer:false}),prev=renderer.getRenderTarget();
      try{for(const t of twins){applyDepthState(t);holder.children=[t];renderer.setRenderTarget(rt);renderer.compile(holder,camera,scene);}}finally{holder.children=[];renderer.setRenderTarget(prev);rt.dispose();}}}
    finally{ball.visible=bv;}
    const left=progs().slice(p0);const check=()=>{if(disposed){done();return;}for(let i=left.length-1;i>=0;i--){let ok=true;try{ok=left[i].isReady();}catch{/* lost context: done */}if(ok)left.splice(i,1);}
     if(!left.length)done();else setTimeout(check,10);};check();});
  const lightCompile=()=>full?fullCompile():new Promise<void>(done=>{const mats=mm?mm.visibleCompile(renderer,scene,camera):renderer.compile(scene,camera) as Set<T.Material>,props=(renderer as unknown as {properties:{get:(m:T.Material)=>{currentProgram?:{isReady:()=>boolean}}}}).properties;
    const check=()=>{if(disposed){done();return;}
    for(const m of mats){let ok=true;try{const p=props.get(m).currentProgram;ok=!p||p.isReady();}catch{/* lost context: done */}if(ok)mats.delete(m);}
    if(!mats.size)done();else setTimeout(check,10);};check();});
  const lightKick=()=>{
   if(lightState!=='idle'||disposed)return;
   const fresh=lightOpen!==-1;if(fresh&&!lightOpen){lightOpen=performance.now();lightAt=lightOpen;}
   if(fresh&&!w6&&welcomeIslandBusy()&&performance.now()-lightOpen<LIGHT_DEFER_MS){requestAnimationFrame(()=>{if(!disposed&&lightState==='idle')lightKick();});return;}
   if(merged&&!mm&&!mmFail){requestAnimationFrame(()=>{if(!disposed&&lightState==='idle')lightKick();});return;}/* =5: the merge module first */
   if(mm){mm.mergeBeanMaterials(scene);if(!mmStand&&white){mmStand=true;mm.unlitShare(comic?.plinth,white,blob,comic?[74,58,128]:[29,59,51]);}}
   if(fresh&&performance.now()-lightOpen>32)lightMark(`wait ${Math.round(performance.now()-lightOpen)}`);
   const p0=lightProgs(),t0=performance.now(),g=lightGen;lightState='compiling';
   if(needsFit){fit();needsFit=false;}scene.updateMatrixWorld(true);
   let settled=false;const cap=setTimeout(()=>{if(!settled){settled=true;lightMark('cap');lightState='ready';run(SETTLE_MS);}},LIGHT_CAP_MS);
   lightCompile().then(()=>{
    if(settled)return;settled=true;clearTimeout(cap);if(disposed&&!element)return;
    const made=lightProgs()-p0,ms=Math.round(performance.now()-t0);
    if(!fresh){if(made)lightMark(`look p${made} ${ms}`);lightState=lightGen!==g?'idle':'ready';run(SETTLE_MS);return;}/* a newer look came in meanwhile: compile again */
    // first showing: upload the visible textures one per frame, then draw (the canvas fades in on its first real frame)
    const bv=ball.visible;if(full)ball.visible=true;const ups=lightTextures();ball.visible=bv;let n=0;lightState='upload';
    const up=()=>{if(disposed){lightState='ready';return;}const x=ups.shift();if(x){try{renderer.initTexture(x);n++;}catch{/* uploads at the draw */}requestAnimationFrame(up);return;}
     lightOpen=-1;lightState=lightGen!==g?'idle':'ready';lightMark(`ready ${Math.round(performance.now()-lightAt)} p${made} t${n} c${ms} m${(renderer.info.memory.textures)}${mm?' v5':''}${pre&&!element?' pre6':''}`);cameraSnap=true;if(pre&&!element){draw(0);return;}/* welcome6: one off-screen first draw, no loop until attached */resume();};
    requestAnimationFrame(up);
   },()=>{if(!settled){settled=true;clearTimeout(cap);lightState='ready';run(SETTLE_MS);}});
  };
  const draw=(dt=0)=>{
   if(!awake())return;
   if(needsAppearance){applyAppearance();if(light){lightGen++;if(lightState==='ready')lightState='idle';}}
   if(lightState!=='ready'){lightKick();return;}// light: nothing draws before its programs linked (lightKick)
   if(reduced.matches){if(!still)poseStill();}
   else{still=false;elapsed+=dt;syncProbe();apply(driver.step(dt,probe),dt,false);if(driver.id==='showcase'&&driver.stepIndex!==framedStep)needsFit=true;}
   if(needsFit){fit();needsFit=false;}
   if(!reduced.matches)easeCamera(dt);else{camera.position.copy(goal.position);look.copy(goal.target);camera.lookAt(look);}
   renderer.render(scene,camera);dropOldRig();/* lag_lookkeep: the previous opening's rig goes only after the new one drew (its programs stay cached) */
   // Fade the canvas in only once it holds a real frame (no blank or black flash while Make it yours opens).
   if(!revealed){revealed=true;requestAnimationFrame(()=>{canvas.style.opacity='1';});}
  };
  // ≤24 fps while the move plays or a settle window is open; stops on its own once the move rests in idle.
  // Paced at ≤24 fps: a timeout waits for the next frame slot, then one rAF draws (≈24 callbacks/s, not 60).
  // Once the move rests in idle (and any settle window closed) nothing is scheduled at all: no timer, no rAF.
  let timer:ReturnType<typeof setTimeout>|0=0;
  const stop=()=>{cancelAnimationFrame(frame);frame=0;if(timer)clearTimeout(timer);timer=0;};
  const schedule=()=>{if(frame||timer||disposed)return;timer=setTimeout(()=>{timer=0;if(awake())frame=requestAnimationFrame(tick);},Math.max(0,1000/FPS-(performance.now()-last)));};
  const tick=(time:number)=>{
   frame=0;if(!awake())return;
   const dt=Math.min((time-last)/1000,.1);last=time;draw(dt);
   const resting=reduced.matches||driver.finished;
   if(resting&&idleSince<0)idleSince=time;if(!resting)idleSince=-1;
   const settled=resting&&time-idleSince>IDLE_TAIL_MS;
   if(settled&&!reduced.matches&&lightState==='ready'){camera.position.copy(goal.position);look.copy(goal.target);camera.lookAt(look);renderer.render(scene,camera);}
   if(!reduced.matches&&(!settled||time<wakeUntil))schedule();
  };
  const run=(ms=0)=>{wakeUntil=Math.max(wakeUntil,performance.now()+ms);if(!awake())return;if(reduced.matches){draw();return;}idleSince=-1;if(!frame&&!timer){last=performance.now();frame=requestAnimationFrame(tick);}};
  const resume=()=>{if(!awake()){stop();return;}draw();run(SETTLE_MS);};
  const resize=()=>{if(!element)return;const width=element.clientWidth,height=element.clientHeight;if(!width||!height)return;renderer.setSize(width,height);camera.aspect=width/height;camera.updateProjectionMatrix();needsFit=true;cameraSnap=true;draw();};
  // Appearance hot-swap (user, Sep 26 2026): Male/Female, colours, hair or face change the look on the running rig; the
  // move keeps its playback time and the camera keeps its frame. Only costume/build/headwear (which change the rig's
  // size) remeasure and reframe. Asleep: the short settle window redraws the new look, then sleeps again.
  const sizeKey=(v:CharacterCustomization)=>`${v.costume??'none'}|${v.build}|${v.headwear}`;let fittedKey='';
  const doRefresh=()=>{const key=sizeKey(appearance.current);if(key!==fittedKey){fittedKey=key;needsFit=true;needsMeasure=true;}needsAppearance=true;still=false;run(SETTLE_MS);if(!frame)draw();};
  // Arrows: switch at once (the driver walks back to the middle and blends into the new move) and reframe.
  const doSelect=(index:number)=>{const id=PREVIEW_MOVES[index]?.id;if(!id)return;if(!reduced.matches)driver.set(id);still=false;idleSince=-1;needsFit=true;if(reduced.matches){cameraSnap=true;draw();}else run();};
  // Drag to turn: one coalesced frame per pointer move, nothing when idle.
  let dragX:number|null=null,pointer=-1,turnFrame=0;
  const turn=()=>{turnFrame=0;if(frame||timer||lightState!=='ready')return;renderer.render(scene,camera);};
  const down=(e:PointerEvent)=>{if(e.button>0)return;dragX=e.clientX;pointer=e.pointerId;};
  const move=(e:PointerEvent)=>{if(dragX===null||e.pointerId!==pointer)return;const dx=e.clientX-dragX;if(Math.abs(dx)<1)return;if(!canvas.hasPointerCapture(pointer)&&Math.abs(dx)>4)canvas.setPointerCapture(pointer);turntable.rotation.y+=dx*.012;dragX=e.clientX;if(!turnFrame&&awake())turnFrame=requestAnimationFrame(turn);};
  const release=(e:PointerEvent)=>{if(e.pointerId===pointer){dragX=null;pointer=-1;}};
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);
  const observer=new ResizeObserver(resize);
  const intersection=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??true;resume();});
  const motionChange=()=>{still=false;if(!reduced.matches)driver.set(PREVIEW_MOVES[moveRef.current]?.id??'showcase');resume();};
  const attach=(host:HTMLDivElement,stageIO:StageIO)=>{
   element=host;io=stageIO;appearance=stageIO.appearance;moveRef=stageIO.moveRef;
   if(uses++>0){// a kept stage: everything an opening reads starts as on a new stage (fresh rig, driver, camera, frame state)
    oldRig={rig,pack};turntable.remove(rig.root);rig=createPlayer('you','home');pack=null;rig.setShirtNumber(MAIN_PLAYER_NUMBER);rig.setExpression('neutral');turntable.add(rig.root);
    driver=createPreviewDriver();turntable.rotation.y=0;ball.visible=false;ball.position.set(0,0,0);ball.rotation.set(0,0,0);blob.position.set(0,-.005,0);
    camera.position.set(2.2,1.85,4.7);look.set(0,.9,0);camera.lookAt(look);
    needsFit=true;needsAppearance=true;needsMeasure=true;cameraSnap=true;framedStep=-9;
    frame=0;last=0;elapsed=0;wakeUntil=0;idleSince=-1;visible=true;expression='neutral';still=false;timer=0;dragX=null;pointer=-1;turnFrame=0;
    revealed=false;canvas.style.opacity='0';
   }
   if(light&&!pre){lightAt=0;lightOpen=0;lightState='idle';}pre=false;/* welcome6: a prelit stage keeps its (linked or linking) state */
   if(warmedKey){if(JSON.stringify(stageIO.appearance.current)!==warmedKey)needsAppearance=true;else if(comic)host.dataset.comicTone=stageIO.appearance.current.character!=='female'?'sky':'coral';warmedKey='';}// a warmed stage already wears this look (the host's stage tone is set here: the warm had no host)
   disposed=false;if(comic)host.classList.add(stage.stage);host.appendChild(canvas);
   fittedKey=sizeKey(appearance.current);stageIO.refresh.current=doRefresh;stageIO.selectMove.current=doSelect;
   observer.observe(host);intersection.observe(host);
   document.addEventListener('visibilitychange',resume);reduced.addEventListener('change',motionChange);
  driver.set(PREVIEW_MOVES[moveRef.current]?.id??'showcase');
  resize();resume();
  // Dev/test hook (strips): seek the current move to t seconds and draw one frame.
  (window as unknown as {__fiPreview?:unknown}).__fiPreview={seek:(t:number)=>{stop();driver.set(PREVIEW_MOVES[moveRef.current].id);for(let s=0;s<t;s+=1/30){elapsed+=1/30;syncProbe();apply(driver.step(1/30,probe),1/30,false);}needsFit=true;cameraSnap=true;fit();renderer.render(scene,camera);},get sleeping(){return frame===0&&timer===0;},get step(){return driver.finished?'idle':'playing';}};
  };
  const detach=()=>{disposed=true;if(comic&&element){element.classList.remove(stage.stage);delete element.dataset.comicTone;}if(io){io.refresh.current=null;io.selectMove.current=null;}io=null;stop();cancelAnimationFrame(turnFrame);turnFrame=0;observer.disconnect();intersection.disconnect();document.removeEventListener('visibilitychange',resume);reduced.removeEventListener('change',motionChange);delete (window as unknown as {__fiPreview?:unknown}).__fiPreview;canvas.remove();element=null;dropOldRig();};
  const dispose=()=>{disposed=true;if(comic)comic.dispose();canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',release);canvas.removeEventListener('pointercancel',release);canvas.removeEventListener('lostpointercapture',release);dropOldRig();pack?.dispose();rig.dispose();groundGeometry.dispose();groundMaterial.dispose();blobGeometry.dispose();blobMaterial.dispose();blobMap.dispose();ballGeometry.dispose();ballMaterial.dispose();ballMap.dispose();white?.dispose();sun.shadow.map?.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove();};
  // welcome-freeze (Dec 7 2026): prepare this stage before it is shown (prewarmCharacterPreview). Everything the first opening's frame
  // would make is made here, off screen, in timed slices (setTimeout, no rAF): the look applied, every program compiled as the draw will
  // make it (scene through the ink pass's target + composite, the shadow-depth twins with a target bound), link completion polled ONLY
  // with COMPLETION_STATUS_KHR (three's isReady), then the textures uploaded WARM_TEX_PER_SLICE per slice, then ONE off-screen draw (its
  // uniform lookups now hit linked programs). The rig drawn here is the one the first attach shows (no fresh rig on a warmed stage).
  const warm=(value:CharacterCustomization,done:(r:WarmResult)=>void,drawToo=true)=>{
   const t0=performance.now(),gl=renderer.getContext(),parallel=renderer.extensions.get('KHR_parallel_shader_compile')!==null;
   let timer:ReturnType<typeof setTimeout>|0=0,cancelled=false;const r:WarmResult={ok:false,programs:0,textures:0,ms:0,why:''};
   const end=(ok:boolean,why:string)=>{if(cancelled)return;cancelled=true;if(timer)clearTimeout(timer);timer=0;r.ok=ok;r.why=why;r.ms=Math.round(performance.now()-t0);done(r);};
   const later=(f:()=>void,ms=WARM_POLL_MS)=>{timer=setTimeout(()=>{timer=0;if(cancelled)return;if(disposed&&uses>0){end(false,'taken');return;}if(lost||gl.isContextLost()){end(false,'lost');return;}try{f();}catch{end(false,'error');}},ms);};
   if(!parallel){end(false,'no-khr');return()=>{cancelled=true;};}
   const progs=()=>(renderer.info as unknown as {programs?:{isReady:()=>boolean}[]}).programs??[];
   const p0=progs().length;let textures:T.Texture[]=[];
   const compileAll=()=>{
    appearance={current:value};applyAppearance();warmedKey=JSON.stringify(value);ball.visible=true;scene.updateMatrixWorld(true);
    if(comic)comic.warmCompile(scene,camera);else renderer.compile(scene,camera);
    const {twins}=depthTwins(turntable);
    if(twins.length){const holder=new T.Scene(),rt=new T.WebGLRenderTarget(1,1,{depthBuffer:false}),prev=renderer.getRenderTarget();
     try{for(const t of twins){applyDepthState(t);holder.children=[t];renderer.setRenderTarget(rt);renderer.compile(holder,camera,scene);}}
     finally{holder.children=[];renderer.setRenderTarget(prev);rt.dispose();}}
    ball.visible=false;r.programs=progs().length-p0;
    const seen=new Set<T.Texture>();
    scene.traverse(o=>{const m=(o as T.Mesh).material;if(!m)return;for(const x of Array.isArray(m)?m:[m]){for(const v of Object.values(x as unknown as Record<string,unknown>))if(v instanceof T.Texture)seen.add(v);
     const u=(x as T.ShaderMaterial).uniforms;if(u)for(const k in u){const v=u[k]?.value;if(v instanceof T.Texture)seen.add(v);}}});
    textures=[...seen].filter(t=>!(t as T.Texture&{isRenderTargetTexture?:boolean}).isRenderTargetTexture&&!(t as T.DepthTexture).isDepthTexture);
    later(waitLinks);};
   const waitLinks=()=>{
    if(progs().some(p=>{try{return !p.isReady();}catch{return false;}})){if(performance.now()-t0>WARM_MAX_MS){end(false,'links');return;}later(waitLinks);return;}
    later(upload,0);};
   const upload=()=>{
    for(let i=0;i<WARM_TEX_PER_SLICE&&textures.length;i++){const t=textures.shift()!;try{renderer.initTexture(t);r.textures++;}catch{/* uploads at first draw as before */}}
    if(textures.length){later(upload);return;}
    if(!drawToo){end(true,'');return;}// lag_welcomeprep=2: no off-screen draw (its uniform lookups + the rest of the uploads stay in the opening's frame)
    later(firstDraw);};
   const firstDraw=()=>{
    // off screen (the canvas is not in the page and still transparent): the first draw's shadow map, ink target and uniform lookups
    ball.visible=true;renderer.render(scene,camera);ball.visible=false;end(true,'');};
   later(compileAll,0);
   return()=>{if(!cancelled){cancelled=true;if(timer)clearTimeout(timer);timer=0;}};
  };
  // welcome2 (lag_welcomeprep=3): the same preparation as `warm`, cut into steps that each fit a calm frame (prewarmCharacterPreviewPaced
  // calls step() at most once per frame). Parts are compiled one object at a time (children before parents, so each step makes ~1 new
  // program), never more than PACED_INFLIGHT programs pending; the shadow-depth twins and the ink composite are parts too.
  const warmPaced=(value:CharacterCustomization):PacedWarm=>{
   const gl=renderer.getContext(),parallel=renderer.extensions.get('KHR_parallel_shader_compile')!==null;
   type Prog={isReady:()=>boolean;getUniforms:()=>unknown;getAttributes:()=>unknown};
   const progs=()=>(renderer.info as unknown as {programs?:Prog[]}).programs??[];
   const p0=progs().length,used=new Set<Prog>();
   let phase:'setup'|'compile'|'links'|'upload'|'use'|'draw'='setup',why='',programs=0,textures=0;
   let parts:(T.Object3D|'composite'|{twin:T.Object3D})[]=[],uploads:T.Texture[]=[];
   const pending=()=>progs().some(p=>{try{return !p.isReady();}catch{return false;}});
   const rt=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
   const compilePart=(part:typeof parts[number])=>{
    if(part==='composite'){comic?.warmCompilePart(null,camera,scene);return;}
    if('twin' in part){const holder=new T.Scene(),prev=renderer.getRenderTarget();applyDepthState(part.twin);holder.children=[part.twin];
     try{renderer.setRenderTarget(rt);renderer.compile(holder,camera,scene);}finally{holder.children=[];renderer.setRenderTarget(prev);}return;}
    if(comic)comic.warmCompilePart(part,camera,scene);
    else{const holder=new T.Scene();holder.children=[part];try{renderer.compile(holder,camera,scene);}finally{holder.children=[];}}};
   const step=():'more'|'wait'|'done'|'fail'=>{
    if(lost||gl.isContextLost()){why='lost';return 'fail';}
    if(disposed&&uses>0){why='taken';return 'fail';}
    try{
     if(phase==='setup'){
      if(!parallel){why='no-khr';return 'fail';}
      appearance={current:value};applyAppearance();warmedKey=JSON.stringify(value);ball.visible=true;scene.updateMatrixWorld(true);
      const objs:T.Object3D[]=[];const visit=(o:T.Object3D)=>{for(const c of o.children)visit(c);if((o as T.Mesh).material)objs.push(o);};visit(scene);
      const {twins}=depthTwins(turntable);ball.visible=false;
      parts=[...objs,...(comic?['composite' as const]:[]),...twins.map(t=>({twin:t}))];phase='compile';return 'more';}
     if(phase==='compile'){
      if(pending())return 'wait';/* at most PACED_INFLIGHT in flight: the island's own links stay first in the GPU queue */
      const before=progs().length,t=performance.now();
      while(parts.length&&progs().length-before<PACED_INFLIGHT&&performance.now()-t<PACED_STEP_MS){const part=parts.shift()!;ball.visible=true;try{compilePart(part);}finally{ball.visible=false;}}
      if(!parts.length)phase='links';return 'more';}
     if(phase==='links'){
      if(pending())return 'wait';
      programs=progs().length-p0;const seen=new Set<T.Texture>();
      scene.traverse(o=>{const m=(o as T.Mesh).material;if(!m)return;for(const x of Array.isArray(m)?m:[m]){for(const v of Object.values(x as unknown as Record<string,unknown>))if(v instanceof T.Texture)seen.add(v);
       const u=(x as T.ShaderMaterial).uniforms;if(u)for(const k in u){const v=u[k]?.value;if(v instanceof T.Texture)seen.add(v);}}});
      uploads=[...seen].filter(t=>!(t as T.Texture&{isRenderTargetTexture?:boolean}).isRenderTargetTexture&&!(t as T.DepthTexture).isDepthTexture);
      phase='upload';return 'more';}
     if(phase==='upload'){
      const t=performance.now();
      for(let i=0;i<PACED_TEX&&uploads.length&&(i===0||performance.now()-t<PACED_STEP_MS/2);i++){const x=uploads.shift()!;try{renderer.initTexture(x);textures++;}catch{/* uploads at first draw as before */}}
      if(!uploads.length)phase='use';return 'more';}
     if(phase==='use'){
      // first use of each new program: three's uniform / attribute lookups (+ its status check); the program reported complete, so cheap
      const p=progs().slice(p0).find(x=>!used.has(x));
      if(p){used.add(p);p.getUniforms();p.getAttributes();return 'more';}
      phase='draw';return 'more';}
     // ONE off-screen draw (the canvas is not in the page, still transparent): shadow map, ink target, the uniform uploads
     ball.visible=true;try{renderer.render(scene,camera);}finally{ball.visible=false;}rt.dispose();return 'done';
    }catch{why='error';rt.dispose();return 'fail';}};
   return {step,get why(){return why;},get programs(){return programs;},get textures(){return textures;}};
  };
  const prelight=(value:CharacterCustomization)=>{if(!light||lightState!=='idle')return;pre=true;appearance={current:value};if(!moveRef)moveRef={current:0};/* the welcome's first move until attach */applyAppearance();warmedKey=JSON.stringify(value);lightKick();};
  self={light,attach,detach,dispose,warm,warmPaced,prelight,get lightReady(){return lightState==='ready';},get lightBusy(){return lightState==='compiling'||lightState==='upload';},get lost(){return lost;}};return self;
}

/**
 * Uses the exact island rig (bean style by default). One small renderer exists only while the host is open (lag_lookkeep: the last
 * one is kept hidden for the next opening; see buildStage).
 * The rig performs the selected move in place (lib/graphics/previewMoves.ts): a few loops, then idle.
 * Heat: frames are drawn at ≤24 fps only while a move plays (or briefly after a change/resize/drag), never while the
 * page or the preview is hidden; once the move settles into idle the preview sleeps (no rAF). Reduced motion shows
 * one still key pose per move and never loops.
 */
export default function CharacterPreview({open,value,move=0,light=false}:{open:boolean;value:CharacterCustomization;move?:number;light?:boolean}){
 const host=useRef<HTMLDivElement>(null),appearance=useRef(value),refresh=useRef<(()=>void)|null>(null),selectMove=useRef<((index:number)=>void)|null>(null),moveRef=useRef(move);
 const [failed,setFailed]=useState(false);
 appearance.current=value;moveRef.current=move;
 // Wake only on a real appearance change: a parent re-render with an equal value object must not wake the loop.
 const valueKey=JSON.stringify(value);
 useEffect(()=>{refresh.current?.();},[valueKey]);
 useEffect(()=>{selectMove.current?.(move);},[move]);
 useEffect(()=>{
  const element=host.current;if(!open||!element)return;
  setFailed(false);
  if(light){const p6=light6&&!light6.lost?light6:null,l=p6??buildStage(true);if(!l){setFailed(true);return;}if(p6)bootMark(`wl:take6 ${p6.lightReady?'ready':'busy'}`);l.attach(element,{appearance,moveRef,refresh,selectMove});return()=>{l.detach();if(l!==light6)l.dispose();/* welcome6: the prelit stage stays for Back until the welcome closes (releaseLight6) */};}/* welcome3 (=4): a light stage, never warmed / kept */
  const st=characterPreviewWarm(),keep=lagOn('lookkeep'),warmed=takeWarm(),s=warmed??(keep?takeKept():null)??buildStage();
  if(st.state!=='idle')bootMark(`${pacedWarm?'wl:take':'wl:open'} ${warmed?st.state:'cold'} ${st.state==='busy'?0:Math.round(performance.now()-st.since)}`);/* welcome2: the =3 gate writes wl:open itself */
  if(!s){setFailed(true);return;}
  s.attach(element,{appearance,moveRef,refresh,selectMove});
  return()=>{s.detach();if(!keep||!parkKept(s))s.dispose();};
 },[open]);
 const option=(key:keyof CharacterCustomization)=>CUSTOMIZATION_OPTIONS[key].find(item=>item.id===value[key])?.label.toLowerCase();
 const name=value.character==='female'?'female':'male',kit=option('clothing');
 const description=`${name} character with a ${option('bodyColor')} body, ${option('skinTone')} face, ${option('hair')} hair${value.headwear!=='none'?`, ${option('headwear')}`:''} and the ${kit}, number ${MAIN_PLAYER_NUMBER}`;
 const moveLabel=PREVIEW_MOVES[move]?.label.toLowerCase();
 return <div ref={host} className={styles.preview} role="img" aria-label={`3D preview: ${description}${moveLabel?`, showing: ${moveLabel}`:''}.`}>{failed&&<p className={styles.previewFallback}>Your {description}. The 3D preview is unavailable on this device; your choices still update on the island.</p>}</div>;
}
