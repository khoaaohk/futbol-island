'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import * as T from 'three';
import {createPlayer,type PlayerMotion} from '@/lib/graphics/libraryPlayer';
import {SKILL_MOVES,applySkill,skillBall,skillDefender,skillLeadIn,skillStart,skillWarm,skillRunOut,skillRunOutDone,skillRunOutMax,type SkillMove,type SkillRunOut,type SkillSpec} from '@/lib/graphics/librarySkillMoves';
import {CLASSIC_GROUND} from '@/lib/graphics/freestyleTricks';
import {SOLO_SKILLS,SOLO_GLOW_AT,SOLO_BALL_R,SOLO_LOOP_SECONDS,createSoloCtx,createSoloFrame,sampleSolo,soloBounds,soloClip,soloGlow,soloTouchCount,type SoloSkillId} from '@/lib/graphics/soloSkills';
import {DEFAULT_CUSTOMIZATION,MAIN_PLAYER_NUMBER,beanLookFor,playerOutfit,sanitizeLook,type CharacterCustomization} from '@/lib/town/customizationLooks';
import {createMatchBallTexture} from '@/lib/graphics/matchBallTexture';
import {addStageLights,createFootShadows} from '@/lib/graphics/beanFormStage';
import {beanFormOn,beanSkinOf} from '@/lib/graphics/libraryBeanSkin';
import {beanClearance,bootSurfaceContact,clearanceNudge,createBootContact,createClearance,moveContactMask,soloContactMask} from '@/lib/graphics/skillClearance';
import s from './moves.module.css';
import {VIEWER_WORDS,type ViewerLang} from './viewerWords';
import {createGhostDefender} from './ghostDefender';
import {MOVE_CAM,MOVE_VIEWS,SOLO_VIEWS,camAngles,soloCamAngles,camArc,clipEnd,ghostFade,ghostOut,ghostThin,type View} from './moveCams';
import {SAMPLE_SPHERES,beanPath,camFollow,camGlide,pathAt,safeBand,writeSample,type CamPath,type CamRig,type FrameSample} from './moveFraming';
/**
 * The move library's 3D viewer (Nov 26 2026): one bean (the visitor's own saved look, read-only, else the house bean) performs
 * one skill move (lib/graphics/skillMoves.ts) on a small grass disc, with the ball, a blob shadow, a ball-path trail, the touch
 * marker and an optional ghost defender. Loaded only on tap (MoveViewerLauncher), one canvas per page.
 * Heat (AGENTS.md): no shadow maps; frames only while playing, scrubbing, dragging or a camera glide; ≤30 fps; pixel ratio ≤1.5
 * on phones, 2 on desktop; asleep off-screen and in a hidden tab; stops after 3 plays until the visitor taps again; full dispose
 * and context loss on close. The move is simulated at a fixed 1/60 s of MOVE time, so 0.25× shows exactly the 1× poses, slower.
 */
const FPS=30,MAX_PLAYS=3,SIM_DT=1/60,WARM=40,SETTLE=6,HOLD_S=.45,FADE_S=.16;
/** (polish2) how long (s of the move) a touch mark rides with the ball after its contact while playing; a step still keeps it */
const MARK_RIDE_S=.3;
const STORAGE_KEY='futbol-island-customization-v1';
const SPEEDS=[.25,.5,1] as const;
const VIEWS:View[]=['front','side','behind','top'];
/** (batch 4) half-width of the bean's box in a juggling clip's framing (tests/skill-move-framing-air.cjs mirrors it) */
const JUG_BOX=.3,JUG_TOP=1.8;
/** (dec4i, audit dec4b V2 / V6) Per-move camera: the view a move opens in (the one that shows its key beat) and per-view nudges
 *  (theta mirrored with the foot side, radians; phi = the polar angle, smaller = higher). The view buttons stay the same.
 *  Croqueta: the ball crosses between the feet, so a high front three-quarter (the ghost thins when it is in the way); step-over:
 *  Behind (from the side its wide step reads as a forward lunge); the outside cut and the feint: Side.
 *  (dec4j) Inside cut: Behind, swung ~49 deg round to the side the ball is cut to (a rear three-quarter from the outside of the
 *  run-in). From Side the bean turned and ran AWAY from the camera after the cut and the chasing ghost filled the foreground; from
 *  here the run-in crosses the screen one way and the exit comes back across and TOWARD the camera (the cut reads as a V), and the
 *  defender stays on the far side of the bean the whole clip.
 *  (dec4k) Body feint: the same fault in Side (the exit runs away from the camera, the ghost fills the foreground, feet near the bar),
 *  so the same treatment: Behind swung ~43 deg toward the side the ball leaves to, a little lower (phi 1.0). The dip + wide step go
 *  ACROSS the screen (~0.7 of their length) and the 40 deg exit crosses back; Front-three-quarter was not chosen because the ghost
 *  stands between that camera and the bean through the whole sell. The lower camera also keeps the jogging hand off the ball.
 *  (dec4k, hand over the ball) Step-over's Behind is swung .3 (was .2) and a touch lower (phi .95, was .86), and the inside cut's
 *  is .75 / .85 (was .85 / .9): with the re-keyed arms (librarySkillMoves) no hand is drawn over the ball in any frame of either
 *  default view, both feet (tools/handball.cjs in resume-dec4k: step-over R hand -1.03 -> +0.22 ball radii, inside cut -0.76 -> +0.36). */
// (dec4l) MOVE_CAM / BEHIND / the view angles live in ./moveCams (the visibility tool reads the same numbers).
// Owner Nov 26 2026: the house bean wears no hair and no hat in the viewer (the brown cap hid the head's shape and tilt).
const HOUSE:CharacterCustomization={...DEFAULT_CUSTOMIZATION,hair:'none',headwear:'none'};
function savedLook():{look:CharacterCustomization;own:boolean}{
 // Read-only on purpose: loadCustomization() would SAVE a random look for a first-time visitor.
 try{const raw=localStorage.getItem(STORAGE_KEY);if(raw)return {look:sanitizeLook(JSON.parse(raw)),own:true};}catch{/* private mode or bad JSON */}
 return {look:HOUSE,own:false};
}
type Api={toggle():void;play():void;pause():void;replay():void;seek(p:number):void;stepTo(i:number):void;speed(v:number):void;side(v:-1|1):void;view(v:View):void;defender(on:boolean):void;trail(on:boolean):void;air(on:boolean):void;glow(on:boolean):void;feet(on:boolean):void;zoom(f:number):void};
export default function SkillMoveViewer({move,solo,onClose,labels,lang='en',name}:{/** a keyframed skill move (skillMoves.ts) ... */move?:SkillMove|null;/** ... or a solo ball skill (soloSkills.ts: freestyle-trick beats played through the rig's trick pose) */solo?:SoloSkillId;onClose:()=>void;/** the page's own words for each step (the Spanish page), same order as the move's steps */labels?:readonly {name:string;say:string}[];
 /** the viewer's own control words (Spanish pages: 'es') and the move's name in that language (aria labels) */lang?:ViewerLang;name?:string}){
 // Solo ball skills (air-ball foundation): the same viewer plays a second kind of clip. `loop` = keep-ups with a touch counter
 // (one play, capped at ~20 touches or 30 s); off = one repetition with its teaching steps.
 const soloSkill=solo?SOLO_SKILLS[solo]:null,W=VIEWER_WORDS[lang];
 const [loop,setLoop]=useState(false);
 const looping=!!soloSkill?.loop&&loop,clipNow=soloSkill?soloClip(soloSkill.id,looping):null;
 const spec:Pick<SkillSpec,'label'|'teach'|'seconds'|'contacts'|'steps'>=soloSkill?{label:soloSkill.label,teach:soloSkill.teach,seconds:clipNow!.seconds,contacts:[],steps:clipNow!.steps}:SKILL_MOVES[move!];
 const moveName=name??spec.label;
 // eslint-disable-next-line react-hooks/exhaustive-deps
 const steps=useMemo(()=>{if(looping)return [{p:0,name:W.loopName,say:W.loopSay}];const b=spec.steps??[{p:0,name:spec.label,say:spec.teach}];return labels?b.map((x,i)=>({...x,...(labels[i]??{})})):b;},[move,solo,looping,labels]);
 const host=useRef<HTMLDivElement>(null),scrub=useRef<HTMLInputElement>(null),endRef=useRef(1),startRef=useRef(0),api=useRef<Api|null>(null),root=useRef<HTMLDivElement>(null);
 const reduced=typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const [playing,setPlaying]=useState(!reduced),[speed,setSpeed]=useState<number>(.5),[side,setSide]=useState<-1|1>(-1),[view,setView]=useState<View>(soloSkill?.view??(move?MOVE_CAM[move]?.view:undefined)??'side');
 const [air,setAir]=useState(true),[glow,setGlow]=useState(true),[touches,setTouches]=useState(0);
 const [step,setStep]=useState(0),[defender,setDefender]=useState(true),[trail,setTrail]=useState(true),[feet,setFeet]=useState(true),[failed,setFailed]=useState(false),[own,setOwn]=useState(false),[ended,setEnded]=useState(false);
 const stepAt=useCallback((p:number)=>{let i=0;for(let k=0;k<steps.length;k++)if(p>=steps[k].p-1e-6)i=k;return i;},[steps]);
 useEffect(()=>{
  const el=host.current;if(!el)return;
  let renderer:T.WebGLRenderer;
  const phone=window.matchMedia('(pointer:coarse)').matches||window.innerWidth<700;
  try{renderer=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});}catch{setFailed(true);return;}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,phone?1.5:2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  const canvas=renderer.domElement;canvas.className=s.canvas;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',W.canvas(moveName));el.appendChild(canvas);
  const scene=new T.Scene();scene.background=new T.Color('#cfe3dc');
  const camera=new T.PerspectiveCamera(30,1,.1,40);
  // Bean form (Nov 26 2026): key + soft fill + a gentle warm rim (lib/graphics/beanFormStage.ts); ?form=0 = the flat set-up before.
  const stageLights=addStageLights(scene);
  // Ground: a flat-colour grass disc that fades out at its rim; blob shadows instead of a shadow map.
  const own:{dispose():void}[]=[];const keep=<X extends {dispose():void}>(x:X)=>{own.push(x);return x;};
  // (dec4k) The disc is 16 m across its radius and its outer half fades (alpha) into the backdrop, so a long run-out never shows a
  // hard edge from any default view, phone or desktop (the old 4.6 m disc and its mown edge ring showed behind the burst).
  const fadeCanvas=document.createElement('canvas');fadeCanvas.width=fadeCanvas.height=128;{const g=fadeCanvas.getContext('2d');if(g){const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'#fff');r.addColorStop(.45,'#fff');r.addColorStop(.8,'#555');r.addColorStop(1,'#000');g.fillStyle=r;g.fillRect(0,0,128,128);}}
  const grass=new T.Mesh(keep(new T.CircleGeometry(16,96)),keep(new T.MeshLambertMaterial({color:'#7fae62',transparent:true,alphaMap:keep(new T.CanvasTexture(fadeCanvas))})));grass.rotation.x=-Math.PI/2;grass.position.y=-.012;grass.renderOrder=-1;scene.add(grass);
  const blobCanvas=document.createElement('canvas');blobCanvas.width=blobCanvas.height=64;{const g=blobCanvas.getContext('2d');if(g){const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(24,48,30,.42)');r.addColorStop(.6,'rgba(24,48,30,.16)');r.addColorStop(1,'rgba(24,48,30,0)');g.fillStyle=r;g.fillRect(0,0,64,64);}}
  const blobMap=keep(new T.CanvasTexture(blobCanvas)),blobGeo=keep(new T.PlaneGeometry(1,1)),blobMat=keep(new T.MeshBasicMaterial({map:blobMap,transparent:true,depthWrite:false}));
  const blob=new T.Mesh(blobGeo,blobMat);blob.rotation.x=-Math.PI/2;blob.position.y=-.004;blob.scale.set(.95,.75,1);blob.renderOrder=-1;scene.add(blob);
  if(beanFormOn()){blob.material=keep(blobMat.clone());blob.material.opacity=.6;}// the body's soft shadow steps back: each boot now has its own contact shadow
  const ballBlob=new T.Mesh(blobGeo,blobMat);ballBlob.rotation.x=-Math.PI/2;ballBlob.position.y=-.003;ballBlob.scale.set(.42,.42,1);ballBlob.renderOrder=-1;scene.add(ballBlob);
  const ballMap=keep(createMatchBallTexture()),ball=new T.Mesh(keep(new T.SphereGeometry(.19,24,16)),keep(new T.MeshStandardMaterial({map:ballMap,roughness:.8})));scene.add(ball);
  // Teaching aids: the ball's path (a thin tube on the grass) and a gold marker where the boot touches the ball.
  const marks:T.Mesh[]=[];const markGeo=keep(new T.SphereGeometry(.045,14,10)),markMat=keep(new T.MeshBasicMaterial({color:'#ffd451'}));
  const haloGeo=keep(new T.RingGeometry(.07,.095,28)),haloMat=keep(new T.MeshBasicMaterial({color:'#fff2cd',side:T.DoubleSide,transparent:true,opacity:.9,depthWrite:false}));
  const markOff=spec.contacts.map(()=>new T.Vector3());
  for(const _ of spec.contacts){void _;const m=new T.Mesh(markGeo,markMat);const h=new T.Mesh(haloGeo,haloMat);h.rotation.x=-Math.PI/2;m.add(h);m.visible=false;scene.add(m);marks.push(m);}
  // Ghost defender (viewer pass 2): the bean's own body on short bent legs, one translucent tint with a Fresnel edge, 2 draws;
  // it follows the move's own scripted track (skillMoves.ts DEFENDERS: hold, step in / lunge, bite on the fake, turn late and chase).
  const clip=clipNow;// a solo stage has no defender
  const ghostDef=clip?null:createGhostDefender(),ghost=ghostDef?.group;if(ghostDef&&ghost){own.push(ghostDef);scene.add(ghost);}
  const rig=createPlayer('you','home');const {look,own:mine}=savedLook();setOwn(mine);
  // A contact shadow under each boot (shadow set-up; updated as the scene renders, after the rig's matrices are current).
  // Updated in render() BEFORE the renderer refreshes world matrices: from scene.onBeforeRender the quads moved after their
  // matrices were computed, so each shadow drew where the boot was one render earlier (a still depended on the seek before it).
  let feetUpdate:(()=>void)|null=null;if(beanFormOn()){const feet=keep(createFootShadows(scene,rig.root,stageLights.key.position));feetUpdate=()=>{rig.root.updateMatrixWorld(true);feet.update();};}
  rig.setAppearance(look);rig.setBeanLook(beanLookFor(look),playerOutfit(look));rig.setShirtNumber(MAIN_PLAYER_NUMBER);rig.setExpression('focused');scene.add(rig.root);

  // ---------------------------------------------------------------- the deterministic simulation
  // Foot side (viewer pass 2): sd is the move's rig side. The rig's `right-*` leg (+x) is the bean's anatomical LEFT (the bean
  // faces +z; beanSkin.ts: "π/2 = the bean's left, x+"), so the visitor's "Right foot" is sd −1. Default: the right foot.
  // (dec4l item 1) the clip's end: a ground move stops on the take-away + 0.25 s and fades (moveCams.clipEnd); 1 = play on + run-out
  const END=clip?1:clipEnd(move!);endRef.current=END;
  // (dec4n) a move with a solved lead-in dribble starts BEFORE p 0 (skillStart < 0): the clip shows the jog and the touch in stride
  const START=clip?0:skillStart(move!);startRef.current=START;
  let sd:-1|1=side,p=0,lap=0,tail=0,hold=0,elapsed=0,plays=0,playingNow=!reduced,rate=speed,loopClock=0;setPlaying(playingNow);setEnded(false);
  // The clip source (adapter): a keyframed skill move, or a solo ball skill sampled from the freestyle-trick format. Both are pure
  // functions of progress; the solo one poses the rig through `motion.trick` and never moves the root.
  const legsK=rig.profile.legs,rootS=Math.abs(rig.root.scale.y)||1,pelvisRest=.88+(legsK-1)*.83;
  const sctx=createSoloCtx({legs:legsK,pelvisRest,headTop:rig.headTop!==undefined?rig.headTop/rootS:pelvisRest+1.01,ground:(rig.root.userData.beanBody as {ground?:number[]}|undefined)?.ground??CLASSIC_GROUND});
  const sframe=createSoloFrame();
  type XZ={x:number;z:number};type XYZ={x:number;y:number;z:number};
  const apply=(m:PlayerMotion,q:number,sd_:-1|1,st:{x:number;z:number;yaw:number},a:XZ,b:XYZ):boolean=>{
   if(!clip)return applySkill(m,move!,q,sd_,st,a,b);
   sampleSolo(clip,q,sd_,sctx,sframe);m.skill=undefined;m.trick=sframe.pose;a.x=0;a.z=0;b.x=sframe.ball.x;b.y=sframe.ball.y;b.z=sframe.ball.z;return true;};
  const ballAt=(q:number,sd_:-1|1,o:XYZ):boolean=>{if(!clip)return !!skillBall(move!,q,sd_,o);sampleSolo(clip,q,sd_,sctx,sframe);o.x=sframe.ball.x;o.y=sframe.ball.y;o.z=sframe.ball.z;return true;};
  const motion:PlayerMotion={facing:0},start={x:0,z:0,yaw:0},at={x:0,z:0},bp={x:0,y:.19,z:.34},prevBall=new T.Vector3();
  const ankle=new T.Vector3(),touch=new T.Vector3();
  const placeBall=()=>{ball.position.set(bp.x,bp.y,bp.z);const dx=bp.x-prevBall.x,dz=bp.z-prevBall.z;
   // a solo clip's ball spin is a pure function of where the ball is (rolls with z / x, turns gently with height), so a seek from any direction shows the same ball
   if(clip){ball.rotation.x=bp.z/.19+bp.y*1.6;ball.rotation.z=-bp.x/.19;}else{ball.rotation.x+=dz/.19;ball.rotation.z-=dx/.19;}prevBall.copy(ball.position);ballBlob.position.set(bp.x,-.003,bp.z);
   const lift=Math.max(0,bp.y-.19);ballBlob.scale.setScalar(.42*(1+lift*.8));
   if(drop){drop.visible=airOn&&lift>.06;drop.position.set(bp.x,0,bp.z);drop.scale.y=Math.max(.01,bp.y-SOLO_BALL_R);}};
  const lead={x:0,z:0,facing:0};
  const reset=()=>{
   p=START;tail=0;roDone=false;hold=0;motion.skill=undefined;motion.facing=0;motion.turnSmoothing=60;
   // (dec4n) the lead-in's own table warms the rig up (skillWarm .. START, not shown): the stride steering brings the touching boot round
   if(START<0){const q=SIM_DT/spec.seconds,w0=skillWarm(move!),nw=Math.round((START-w0)/q);for(let i=0;i<nw;i++){elapsed+=SIM_DT;apply(motion,START-(nw-i)*q,sd,start,at,bp);motion.resumePose=i===0||undefined;rig.update(at.x,at.z,SIM_DT,elapsed,false,motion);}
    motion.resumePose=undefined;apply(motion,START,sd,start,at,bp);prevBall.set(bp.x,bp.y,bp.z);placeBall();for(const m of marks)m.visible=false;blob.position.set(rig.root.position.x,-.004,rig.root.position.z);return;}
   apply(motion,0,sd,start,at,bp);motion.skill=undefined;
   // (dec4g) a move that starts mid-jog warms up on its lead-in line at that speed, the move held at p 0 (same as the gate)
   for(let i=0;i<WARM;i++){elapsed+=SIM_DT;if(!clip&&skillLeadIn(move!,sd,start,i,WARM,SIM_DT,lead))rig.update(lead.x,lead.z,SIM_DT,elapsed,false,{facing:lead.facing,turnSmoothing:60,skill:{type:move!,progress:0,side:sd},resumePose:i===0||undefined});
    else rig.update(0,0,SIM_DT,elapsed,false,clip?motion:{facing:0,turnSmoothing:60});}
   prevBall.set(bp.x,bp.y,bp.z);placeBall();for(const m of marks)m.visible=false;blob.position.set(0,-.004,0);
  };
  // (dec4q item 2) The camera path must not depend on what played before: after a foot switch the path was recorded on a rig that had
  // been playing the other foot (its gait phase, clock and smoothers), 7-109 mm mean / up to 0.65 m off the fresh viewer's path. snap()
  // puts the rig in a history-free state (clock 0, one samplePose + resumePose frame at rest: gait phase = the rig's seed, every
  // smoother reset); buildTrail starts from it, so a foot switch records exactly the fresh viewer's path (and playback after it
  // continues exactly as after the first load). Mirrored in tests/skill-move-framing.cjs (check h: <= 5 mm).
  const SNAP_POSE={speed:0,distance:0,heading:0};
  const snap=()=>{elapsed=0;motion.skill=undefined;motion.facing=0;rig.update(0,0,SIM_DT,0,false,{facing:0,turnSmoothing:60,resumePose:true,samplePose:SNAP_POSE});};
  const stepSim=(dp:number)=>{
   const before=p;p=Math.min(Math.max(1,END),p+dp);const alive=apply(motion,p,sd,start,at,bp); // (dec4m) END > 1: the move's solved run-out (touch in stride) plays on with the skill field set
   rig.update(at.x,at.z,dp*spec.seconds,clip?(elapsed=100+(p+lap)*spec.seconds):(elapsed+=dp*spec.seconds),false,motion);
   if(!alive&&p>=END-1e-9)motion.skill=undefined;
   spec.contacts.forEach((c,i)=>{if(before<c.p&&p>=c.p){rig.root.updateMatrixWorld(true);rig.root.getObjectByName((c.leg==='s'?sd:-sd)<0?'left-ankle':'right-ankle')?.getWorldPosition(ankle);
    touch.set(bp.x,bp.y,bp.z);const dir=ankle.clone().sub(touch);dir.y=0;dir.normalize();touch.addScaledVector(dir,.2);touch.y=Math.max(.09,Math.min(bp.y,ankle.y+.06));marks[i].position.copy(touch);
    /* (polish2, audits dec5d A / dec5f: the ring stayed at the boot after the ball had left, sat at the ball's lower side for a sole) the
       mark sits on the ball's surface toward the touching ankle (in 3D: under a sole on top) and rides with the ball (markOff) */
    markOff[i].copy(ankle).sub(touch.set(bp.x,bp.y,bp.z)).normalize().multiplyScalar(.2);if(bp.y+markOff[i].y<.09)markOff[i].y=.09-bp.y;marks[i].position.set(bp.x,bp.y,bp.z).add(markOff[i]);}});
   placeBall();blob.position.set(rig.root.position.x,-.004,rig.root.position.z);
  };
  // After the move (dec4i, audit dec4b V1): the run-out is a real burst. The bean accelerates onto the ball's line while the ball
  // rolls on (librarySkillMoves skillRunOut, the same rule the gate plays), and the clip ENDS the moment the bean has caught up with
  // the ball (its next stride would touch it): it never eases off and lets the ball go. Fixed 1/60 s steps, like the gate.
  const runo:SkillRunOut={x:0,z:0,vx:0,vz:0,bx:0,bz:0,bvx:0,bvz:0,t:0,face:0};let roAcc=0,roDone=false;const prevAt={x:0,z:0};
  const stepTail=(dt:number)=>{
   if(tail===0){const q=SIM_DT;apply(motion,1-q/spec.seconds,sd,start,prevAt,bp);const px=prevAt.x,pz=prevAt.z;ballAt(1-q/spec.seconds,sd,tmpB);apply(motion,1,sd,start,at,bp);
    Object.assign(runo,{x:at.x,z:at.z,vx:(at.x-px)/q,vz:(at.z-pz)/q,bx:bp.x,bz:bp.z,bvx:(bp.x-tmpB.x)/q,bvz:(bp.z-tmpB.z)/q,t:0,face:motion.facing??0,calm:undefined,tmax:clip?undefined:skillRunOutMax(move!)});roAcc=0;roDone=false;}
   tail+=dt;motion.skill=undefined;roAcc+=dt;
   while(roAcc>=SIM_DT-1e-9&&!roDone){roAcc-=SIM_DT;elapsed+=SIM_DT;skillRunOut(runo,SIM_DT);at.x=runo.x;at.z=runo.z;bp.x=runo.bx;bp.z=runo.bz;if(!clip)motion.facing=runo.face;
    rig.update(at.x,at.z,SIM_DT,elapsed,false,motion);roDone=skillRunOutDone(runo);}
   placeBall();blob.position.set(rig.root.position.x,-.004,rig.root.position.z);};
  const tmpB={x:0,y:0,z:0};
  /** Advance the move to progress `target` in fixed 1/60 s move-time steps (a backward seek replays from the start). */
  const seekTo=(target:number)=>{target=Math.max(START,Math.min(END,target));const q=SIM_DT/spec.seconds;
   // A solo clip is a pure function of p (the trick pose is absolute), so any jump lands 6 fixed steps before the target and
   // settles there: a 12 s keep-up loop scrubs backward at the cost of 6 steps, and forward / backward seeks give the same frame.
   if(clip){if(target<p-1e-6||target-p>8*q||tail>0){tail=0;p=Math.max(0,target-6*q);elapsed=100+(p+lap)*spec.seconds;apply(motion,p,sd,start,at,bp);motion.resumePose=true;rig.update(0,0,SIM_DT,elapsed,false,motion);motion.resumePose=undefined;for(let i=0;i<SETTLE;i++)rig.update(0,0,SIM_DT,elapsed,false,motion);/* snap: the rig drops its smoothed state, so the frame does not depend on where the seek came from */prevBall.set(bp.x,bp.y,bp.z);placeBall();}}
   else if(target<p-1e-6||tail>0)reset();let guard=0;while(p<target-1e-6&&guard++<400)stepSim(Math.min(q,target-p));};
  // Foot paths + ball path (owner, Nov 26 2026: "arrows that show the movement of the feet ... see through ... draw out the
  // direction"): one ribbon mesh on the grass, built once per move / foot side from the solved boot positions (the rig is run
  // through the move once, off-screen), and revealed by ONE uniform (uP = move progress) in the fragment shader: a stroke grows
  // from where the foot lifts to where it lands, ends in a soft arrowhead, and fades at the next step; scrubbing back un-draws.
  // Right foot = solid gold, left foot = dashed mint (told apart without colour), ball = cream; the stroke carrying a touch on
  // the ball is wider and stronger. One draw call, no per-frame allocation, no extra pass.
  // Pass 2: the ribbons write depth and each stroke sinks a hair along its length, so where a path crosses itself (the step-over's
  // and the scissors' circling arcs) or another stroke, the later layer is hidden instead of doubling the colour (no dark knots).
  const pathMat=keep(new T.ShaderMaterial({transparent:true,depthWrite:true,depthFunc:T.LessDepth,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
   uniforms:{uP:{value:0},uFeet:{value:1},uBall:{value:1}},
   vertexShader:`attribute float aT,aV,aD,aU,aFade,aK,aDash,aHead,aBall;attribute vec3 aCol;varying float vT,vV,vD,vU,vFade,vK,vDash,vHead,vBall;varying vec3 vCol;
    void main(){vT=aT;vV=aV;vD=aD;vU=aU;vFade=aFade;vK=aK;vDash=aDash;vHead=aHead;vBall=aBall;vCol=aCol;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform float uP,uFeet,uBall;varying float vT,vV,vD,vU,vFade,vK,vDash,vHead,vBall;varying vec3 vCol;
    void main(){if(uP<vT)discard;float a=vK*mix(uFeet,uBall,vBall)*(1.-smoothstep(vFade,vFade+.05,uP));
     if(vHead>.5)a*=smoothstep(vT,vT+.035,uP);
     else{a*=1.-smoothstep(.45,1.,abs(vV));a*=smoothstep(0.,.07,vD)*mix(.4,1.,vU);if(vDash>.5&&fract(vD/.13)>.58)discard;}
     if(a<.01)discard;gl_FragColor=vec4(vCol,a);}`}));
  // X-ray pass (pass 2): where the ball, a boot or the bean hides a stroke (the step-over's arc runs under the ball; from Top the
  // head hides the feet), the hidden part still shows faintly: same geometry and uniforms, drawn only where something is in front.
  const xrayMat=keep(pathMat.clone());xrayMat.uniforms=pathMat.uniforms;xrayMat.depthWrite=false;xrayMat.depthFunc=T.GreaterDepth;
  xrayMat.fragmentShader=pathMat.fragmentShader.replace('gl_FragColor=vec4(vCol,a);','gl_FragColor=vec4(vCol,a*.4);');
  let pathMesh:T.Mesh|null=null,xrayMesh:T.Mesh|null=null;
  const GOLD=new T.Color('#ffe066'),MINT=new T.Color('#b8f0e0'),CREAM=new T.Color('#fff6dc');
  // (dec4p) one recorded frame's spheres for the phone camera path (moveFraming.ts): head, boots, hands, ball
  let samples:FrameSample[]=[],tailSamples:FrameSample[]=[];const _sj=[0,1,2,3,4].map(()=>new T.Vector3());
  const sample=(into:FrameSample[]=samples)=>{rig.root.updateMatrixWorld(true);['player-head','left-ankle','right-ankle','left-hand','right-hand'].forEach((n,i)=>rig.root.getObjectByName(n)?.getWorldPosition(_sj[i]));
   const o=new Float32Array(SAMPLE_SPHERES*4);writeSample(o,_sj[0],_sj[1],_sj[2],_sj[3],_sj[4],bp,motion.facing??0,.19);into.push(o);};
  const buildTrail=()=>{
   if(clip){reset();buildAir();return;}
   if(pathMesh){scene.remove(pathMesh,xrayMesh!);pathMesh.geometry.dispose();}
   // 1. run the move once and record both boots (x, z, progress)
   snap();reset();reset();const rec:{L:number[][];R:number[][]}={L:[],R:[]},w=new T.Vector3(),q=SIM_DT/spec.seconds;
   const grab=()=>{rig.root.updateMatrixWorld(true);for(const [k,n] of [['R','left-ankle'],['L','right-ankle']] as const)/* R / L = the bean's own right / left foot (the rig's names are mirrored) */{rig.root.getObjectByName(n)?.getWorldPosition(w);rec[k].push([w.x,w.z,p]);}};
   samples=[];tailSamples=[];grab();sample();let guard=0;while(p<END-1e-6&&guard++<900){stepSim(Math.min(q,END-p));if(p<=1+1e-9)grab();sample();}
   if(END===1){while(!roDone&&guard++<1400){stepTail(SIM_DT);sample(tailSamples);}}
   reset();
   const stepEnds=steps.map(x=>x.p).slice(1);const fadeAt=(t:number)=>stepEnds.find(e=>e>t+1e-4)??9;
   const A:Record<string,number[]>={position:[],aT:[],aV:[],aD:[],aU:[],aFade:[],aK:[],aDash:[],aHead:[],aBall:[],aCol:[]};const idx:number[]=[];
   const smooth=(pts:number[][])=>{ // resample every 4 cm along the path, then two 3-tap smoothing passes (no per-frame jaggies)
    const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
    const L=cum[cum.length-1],n=Math.max(2,Math.ceil(L/.03)),out:number[][]=[];let j=1;
    for(let k=0;k<=n;k++){const at=L*k/n;while(j<pts.length-1&&cum[j]<at)j++;const a=pts[j-1],b=pts[j],f=cum[j]>cum[j-1]?(at-cum[j-1])/(cum[j]-cum[j-1]):1;
     out.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f]);}
    for(let k=0;k<3;k++)for(let i=1;i<out.length-1;i++){out[i]=[(out[i-1][0]+2*out[i][0]+out[i+1][0])/4,(out[i-1][1]+2*out[i][1]+out[i+1][1])/4,out[i][2]];}
    return out;};
   const stroke=(raw:number[][],col:T.Color,width:number,k:number,dash:number,ball:number,y:number)=>{
    const pts=smooth(raw);if(pts.length<3)return;const t1=pts[pts.length-1][2],fade=ball?9:fadeAt(t1);let d=0;const total=pts.reduce((s,x,i)=>i?s+Math.hypot(x[0]-pts[i-1][0],x[1]-pts[i-1][1]):0,0);
    const base=A.position.length/3,push=(x:number,z:number,t:number,v:number,dd:number,u:number,head:number)=>{A.position.push(x,y-dd*.0006,z);A.aT.push(t);A.aV.push(v);A.aD.push(dd);A.aU.push(u);A.aFade.push(fade);A.aK.push(k);A.aDash.push(dash);A.aHead.push(head);A.aBall.push(ball);A.aCol.push(col.r,col.g,col.b);};
    let tx=0,tz=1;const headL=Math.min(.16,total*.35),stop=total-headL*.6;let n=0;
    for(let i=0;i<pts.length;i++){if(i)d+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);if(d>stop&&i>1)break;
     const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];tx=b[0]-a[0];tz=b[1]-a[1];const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;
     const nx=-tz*width/2,nz=tx*width/2;push(pts[i][0]+nx,pts[i][1]+nz,pts[i][2],-1,d,d/total,0);push(pts[i][0]-nx,pts[i][1]-nz,pts[i][2],1,d,d/total,0);
     if(n)idx.push(base+2*n-2,base+2*n-1,base+2*n,base+2*n-1,base+2*n+1,base+2*n);n++;}
    // the arrowhead: from the ribbon's end to the landing point, in the direction of travel
    const e=pts[pts.length-1],hb=A.position.length/3,bx=e[0]-tx*headL,bz=e[1]-tz*headL,hw=width*1.5,th=Math.max(0,t1-.035);
    push(bx-tz*hw,bz+tx*hw,th,0,total,1,1);push(bx+tz*hw,bz-tx*hw,th,0,total,1,1);push(e[0]+tx*.02,e[1]+tz*.02,th,0,total,1,1);idx.push(hb,hb+1,hb+2);};
   // 2. each boot's strokes: the stretches where it travels (≥0.35 m/s of move time, ≥10 cm), short pauses bridged
   const touchP=spec.contacts.map(c=>c.p);
   for(const k of ['R','L'] as const){const r=rec[k];let a=-1;const spd=(i:number)=>i?Math.hypot(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1])/(SIM_DT):0;
    const moving=r.map((_,i)=>spd(i)>.35);for(let i=1;i<moving.length-2;i++)if(!moving[i]&&moving[i-1]&&(moving[i+1]||moving[i+2]))moving[i]=true;
    for(let i=0;i<=r.length;i++){if(i<r.length&&moving[i]){if(a<0)a=Math.max(0,i-1);continue;}
     if(a>=0){const seg=r.slice(a,i);const len=seg.reduce((s,x,j)=>j?s+Math.hypot(x[0]-seg[j-1][0],x[1]-seg[j-1][1]):0,0);
      if(len>.1){const key=touchP.some(t=>t>=seg[0][2]-.02&&t<=seg[seg.length-1][2]+.02);const right=(k==='R');
       stroke(seg,right?GOLD:MINT,key?.12:.065,key?1:.72,right?0:1,0,key?.024:.018);}a=-1;}}}
   // 3. the ball's path, same language, drawn out with the move
   const o={x:0,y:0,z:0},bpts:number[][]=[];for(let i=0;i<=60;i++){if(ballAt(i/60,sd,o))bpts.push([o.x,o.z,i/60]);}
   if(bpts.length>2)stroke(bpts,CREAM,.055,.7,0,1,.012);
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(A.position,3));g.setAttribute('aCol',new T.Float32BufferAttribute(A.aCol,3));
   for(const n of ['aT','aV','aD','aU','aFade','aK','aDash','aHead','aBall'])g.setAttribute(n,new T.Float32BufferAttribute(A[n],1));g.setIndex(idx);
   pathMesh=new T.Mesh(g,pathMat);pathMesh.renderOrder=1;pathMesh.frustumCulled=false;xrayMesh=new T.Mesh(g,xrayMat);xrayMesh.renderOrder=.5;xrayMesh.frustumCulled=false;scene.add(pathMesh,xrayMesh);
  };
  // ---------------------------------------------------------------- air-ball language (solo skills)
  // The ground arrows cannot show a ball in the air, so a solo clip draws, in the same calm palette: a soft cream HEIGHT TRAIL
  // along each flight that draws itself out with the ball and fades after it lands; a small gold up-arrow where each lift starts;
  // a cream apex bar at the top of each flight; a thin drop line from the ball to its ground shadow (height reads from any
  // angle); and a gentle gold glow on the part of the body that touches the ball. One mesh for trail + arrows + bars (camera-facing
  // in the vertex shader, revealed by the one progress uniform, built once per clip / foot side), one for the drop line, one
  // sprite for the glow: 3 draws, nothing allocated per frame.
  let airOn=air,glowOn=glow;
  // (fix-air, audit dec5d C: "the height marker is drawn THROUGH the ball" in alternating / thigh / toe bounce) The trail is a
  // camera-facing ribbon through the ball's centre: near a touch the part of it on the camera's side of the ball is NEARER than the
  // ball's front, so drawn after the ball it passed the depth test and showed as a cream arch / pole / sliver inside the ball. Every
  // helper overlay (trail, up-arrows, drop line, touch glow, the ground path + x-ray, the gold touch marks) now draws BEFORE the
  // ball, and the ball (opaque, depth written) covers all of them wherever it is on screen (tests/skill-move-ball-occludes.cjs).
  const AIR_ORDER=1.6,DROP_ORDER=1.4;
  const airMat=keep(new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uP:{value:0},uFade:{value:.25/spec.seconds},uBody:{value:new T.Vector3(0,.9,0)}},
   vertexShader:`uniform vec3 uBody;attribute vec3 aTan,aCol;attribute vec2 aOff,aUv;attribute float aT,aEnd,aKind,aSide;varying vec2 vUv;varying float vT,vEnd,vKind;varying vec3 vCol;
    void main(){vUv=aUv;vT=aT;vEnd=aEnd;vKind=aKind;vCol=aCol;vec4 mv=modelViewMatrix*vec4(position,1.);
     if(aKind<.5){vec3 t=(modelViewMatrix*vec4(aTan,0.)).xyz;vec2 n=vec2(-t.y,t.x);float l=length(n);n=l>1e-4?n/l:vec2(1.,0.);mv.xy+=n*aSide*.034;}else{/* (fix-air) the up-arrow sits on the side of the ball AWAY from the body on screen (never over a shin / knee) */vec4 bv=modelViewMatrix*vec4(uBody,1.);float sg=mv.x>=bv.x?1.:-1.;mv.xy+=vec2(aOff.x*sg,aOff.y);}
     gl_Position=projectionMatrix*mv;}`,
   fragmentShader:`uniform float uP,uFade;varying vec2 vUv;varying float vT,vEnd,vKind;varying vec3 vCol;
    void main(){float a=1.-smoothstep(vEnd,vEnd+uFade,uP);
     if(vKind<.5){if(uP<vT)discard;a*=.78*(1.-smoothstep(.4,1.,abs(vUv.x)));}
     else{a*=smoothstep(vT,vT+uFade*.3,uP);float u=abs(vUv.x),v=vUv.y;
      if(vKind<1.5){float head=1.-smoothstep(.13,.22,abs(v-(.62-u*.9)));head*=step(u,.78);float stem=(1.-smoothstep(.07,.14,u))*step(-.85,v)*step(v,.5);a*=.9*max(head,stem);}
      else a*=.85*(1.-smoothstep(.1,.2,abs(v)))*(1.-smoothstep(.8,.95,u));}
     if(a<.01)discard;gl_FragColor=vec4(vCol,a);}`}));
  let airMesh=new T.Mesh(keep(new T.BufferGeometry()),airMat);airMesh.visible=false;
  const AIR_CREAM=new T.Color('#fff6dc'),AIR_GOLD=new T.Color('#ffe066');
  const buildAir=()=>{
   if(!clip)return;scene.remove(airMesh);airMesh.geometry.dispose();
   const A:Record<string,number[]>={position:[],aTan:[],aCol:[],aOff:[],aUv:[],aT:[],aEnd:[],aKind:[],aSide:[]},idx:number[]=[],o={x:0,y:0,z:0},o2={x:0,y:0,z:0};
   const v=(x:number,y:number,z:number,tan:number[],col:T.Color,off:number[],uv:number[],t:number,end:number,kind:number,sideV:number)=>{A.position.push(x,y,z);A.aTan.push(tan[0],tan[1],tan[2]);A.aCol.push(col.r,col.g,col.b);A.aOff.push(off[0],off[1]);A.aUv.push(uv[0],uv[1]);A.aT.push(t);A.aEnd.push(end);A.aKind.push(kind);A.aSide.push(sideV);return A.position.length/3-1;};
   const quad=(x:number,y:number,z:number,cx:number,cy:number,h:number,col:T.Color,t:number,end:number,kind:number)=>{const b=[[-1,-1],[1,-1],[1,1],[-1,1]].map(c=>v(x,y,z,[0,0,0],col,[cx+c[0]*h,cy+c[1]*h],c,t,end,kind,0));idx.push(b[0],b[1],b[2],b[0],b[2],b[3]);};
   for(const f of clip.flights){const N=22;let prev=-1;
    for(let i=0;i<=N;i++){const q=f.p0+(f.p1-f.p0)*i/N;ballAt(q,sd,o);ballAt(Math.min(1,q+(f.p1-f.p0)/N*.5),sd,o2);let tx=o2.x-o.x,ty=o2.y-o.y,tz=o2.z-o.z;const l=Math.hypot(tx,ty,tz);if(l<1e-5){tx=0;ty=i<N/2?1:-1;tz=0;}else{tx/=l;ty/=l;tz/=l;}
     const a=v(o.x,o.y,o.z,[tx,ty,tz],AIR_CREAM,[0,0],[-1,i/N],q,f.p1,0,-1);v(o.x,o.y,o.z,[tx,ty,tz],AIR_CREAM,[0,0],[1,i/N],q,f.p1,0,1);if(prev>=0)idx.push(prev,prev+1,a,prev+1,a+1,a);prev=a;}
    ballAt(f.p0,sd,o);quad(o.x,o.y+.1,o.z,.34,0,.11,AIR_GOLD,f.p0,Math.min(f.pTop,f.p1-airMat.uniforms.uFade.value),1);/* (fix-air) gone by the next touch: a quick flight (thigh) never shows two arrows */// the up-arrow beside the ball where the lift starts
    }// (batch 4c, audit dec5b) no apex bar any more: the pale bar over the apex read as a stick in the hand / a plank across the chest; the trail's top shows the height
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(A.position,3));g.setAttribute('aTan',new T.Float32BufferAttribute(A.aTan,3));g.setAttribute('aCol',new T.Float32BufferAttribute(A.aCol,3));
   g.setAttribute('aOff',new T.Float32BufferAttribute(A.aOff,2));g.setAttribute('aUv',new T.Float32BufferAttribute(A.aUv,2));for(const n of ['aT','aEnd','aKind','aSide'])g.setAttribute(n,new T.Float32BufferAttribute(A[n],1));g.setIndex(idx);
   airMesh=new T.Mesh(g,airMat);airMesh.renderOrder=AIR_ORDER;airMesh.frustumCulled=false;airMesh.visible=airOn;scene.add(airMesh);
  };
  const drop=clip?new T.Mesh(keep(new T.CylinderGeometry(.007,.007,1,6).translate(0,.5,0)),keep(new T.MeshBasicMaterial({color:'#fff6dc',transparent:true,opacity:.5,depthWrite:false}))):null;if(drop){drop.visible=false;drop.renderOrder=DROP_ORDER;scene.add(drop);}
  const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=64;{const g=glowCanvas.getContext('2d');if(g){const r=g.createRadialGradient(32,32,0,32,32,32);/* (fix-air, audit dec5d C: the glow turned the black boot cream for 2-3 frames) a thin ring only: the middle stays clear, so the boot under it stays black */r.addColorStop(0,'rgba(255,221,90,0)');r.addColorStop(.48,'rgba(255,221,90,0)');r.addColorStop(.62,'rgba(255,221,90,.85)');r.addColorStop(.74,'rgba(255,221,90,.75)');r.addColorStop(.88,'rgba(255,221,90,0)');g.fillStyle=r;g.fillRect(0,0,64,64);}}
  const glowMat=keep(new T.SpriteMaterial({map:keep(new T.CanvasTexture(glowCanvas)),transparent:true,depthTest:false,depthWrite:false,toneMapped:false,opacity:0})),glowSprite=new T.Sprite(glowMat);glowSprite.visible=false;glowSprite.renderOrder=1.5;if(clip)scene.add(glowSprite);
  // (batch 4c, audit dec5b "foot inside the ball") the glow draws through the body (depthTest off) but NEVER over the ball: the ball
  // is queued after it (transparent queue, opacity 1, depth written and tested), so it covers the glow wherever the ball is in front
  ball.material.transparent=true;ball.renderOrder=1.8;
  let ghostOn=defender;
  const dg={x:0,z:1.5,face:Math.PI,lunge:0,lean:0,chase:0,wide:0};
  const placeGhost=()=>{if(!ghostDef||!ghost)return;if(!skillDefender(move!,tail>0?1:p,sd,dg)){dg.x=0;dg.z=1.5;dg.face=Math.PI;dg.lunge=dg.lean=dg.chase=dg.wide=0;}ghostDef.set(dg,sd);ghost.visible=ghostOn;ghostDef.fade(ghostOn?ghostThin(move!,ghostCover()):0);ghostDef.out(ghostOut(move!,tail>0?9:p));};
  // (dec4i, audit V3) How much the ghost hides the move from the camera, 0..1, a continuous function of this frame's geometry (a
  // still or a seek gives the same value): the ghost is nearer the camera than the bean / ball and its body overlaps them on screen.
  const _gc=new T.Vector3();
  const _gb=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  const ghostCover=()=>{if(!ghost)return 0;camera.updateMatrixWorld();ghost.getWorldPosition(_gc);_gc.y=.75;
   _gb[0].set(rig.root.position.x,.4,rig.root.position.z);_gb[1].set(rig.root.position.x,1,rig.root.position.z);_gb[2].set(bp.x,bp.y,bp.z);return ghostFade(camera,_gc,_gb);};

  // ---------------------------------------------------------------- camera: orbit around the move's middle
  const target=new T.Vector3(-.03,.8,-.05),goalT=target.clone();const _shotA=new T.Vector3(),_shotB=new T.Vector3();let theta=Math.PI/2,phi=1.08,radius=4.1,maxR=7.5,curView:View=view;const goal={theta,phi,radius};let gliding=false;
  // (dec4r item 1) the shared camera controller (moveFraming.ts camGlide / camFollow) works on these same variables
  const camS:CamRig={get theta(){return theta;},set theta(v){theta=v;},get phi(){return phi;},set phi(v){phi=v;},get radius(){return radius;},set radius(v){radius=v;},target,get gliding(){return gliding;},set gliding(v){gliding=v;}};
  // Default framing (owner, Nov 26 2026: "zoom out more to see the entire move"): fitted from the move's own extents, so every
  // move frames itself. The points: the bean (a 0.7 m wide, 1.7 m tall box) along its whole root path, the ball along its path,
  // the run-out after the move (the tail's eased travel), and the ghost defender. Fitted per view to the frame's SAFE area: the
  // frame minus the control bar at the bottom and the close button's row at the top (both overlay the canvas), with a margin.
  const extents=():T.Vector3[]=>{
   const out:T.Vector3[]=[],m:PlayerMotion={facing:0},r={x:0,z:0},b={x:0,y:.19,z:.34},st={x:0,z:0,yaw:0},q=1/60;
   const box=(x:number,z:number,w:number,y0:number,y1:number)=>{for(const dx of [-w,w])for(const dz of [-w,w])for(const y of [y0,y1])out.push(new T.Vector3(x+dx,y,z+dz));};
   // solo stage: the bean (arms out) where it stands and the ball's whole reach up to its highest point, so head-height balls are in frame
   if(clip){const bb=soloBounds(clip,sd,sctx);/* (batch 4) a juggling clip frames the bean tighter (arms out sit inside .3 m in its front views; tests/skill-move-framing-air.cjs) */box(0,0,clip.jug?JUG_BOX:.45,0,clip.jug?JUG_TOP:1.72);for(const x of [bb.x0-.19,bb.x1+.19])for(const z of [bb.z0-.19,bb.z1+.19])for(const y of [0,bb.top+.12])out.push(new T.Vector3(x,y,z));return out;}
   for(let i=0;i<=60;i++){apply(m,START+i/60*(END-START),sd,st,r,b);box(r.x,r.z,.35,0,1.7);box(b.x,b.z,.19,Math.max(0,b.y-.19),b.y+.19);}
   // the run-out (dec4i): played with the same burst rule as the viewer and the gate; the bean's box every 0.1 s, the ball's end
   if(END===1){const r0={x:0,z:0},b0={x:0,y:0,z:0};apply(m,1-q/spec.seconds,sd,st,r0,b0);apply(m,1,sd,st,r,b);
    const o:SkillRunOut={x:r.x,z:r.z,vx:(r.x-r0.x)/q,vz:(r.z-r0.z)/q,bx:b.x,bz:b.z,bvx:(b.x-b0.x)/q,bvz:(b.z-b0.z)/q,t:0,face:0,tmax:skillRunOutMax(move!)};
    for(let i=1;i<200&&!skillRunOutDone(o);i++){skillRunOut(o,q);if(i%6===0)box(o.x,o.z,.35,0,1.7);}box(o.x,o.z,.35,0,1.7);box(o.bx,o.bz,.19,0,.38);}
   const d={x:0,z:1.5,face:0,lunge:0,lean:0,chase:0,wide:0};for(let i=0;i<=20;i++){if(!skillDefender(move!,i/20,sd,d))d.x=0;box(d.x,d.z,.42,0,1.55);}
   return out;};
  let pts3=extents();
  // (dec4i, audit V5) Phone framing: a phone-size frame (< 640 px wide) no longer fits the whole move path (the bean was a fifth of
  // the canvas, feet and ball tiny). It frames a window round the feet + ball (about 1.7 m wide, the grass to the shoulders) and
  // follows the move's own track: a smoothed mix of the root and the ball, a pure function of progress (stills and seeks agree).
  // The head may leave the top briefly; the feet and ball stay in the safe area above the control bar. Desktop keeps the fit.
  // (dec4p, audit dec4d: head out of frame through the lead-in / sell) the phone camera path: fitted per recorded frame to the whole
  // bean (head top, boots, hands) + the ball inside the stage minus the control bar (moveFraming.ts; the framecheck tool uses it too)
  let camPath:CamPath={n:0,cx:new Float32Array(0),cy:new Float32Array(0),cz:new Float32Array(0),r:new Float32Array(0)},tailPath=camPath,userK=1;
  const followOn=()=>!clip&&(el.clientWidth||0)>0&&el.clientWidth<640;const qS=SIM_DT/spec.seconds;
  const followR=()=>(tail>0&&tailPath.n?pathAt(tailPath,runo.t*60-1,goalT):pathAt(camPath,(p-START)/qS,goalT))*userK;
  const safe=()=>{const h=el.clientHeight||1,w=el.clientWidth||1,bar=el.querySelector<HTMLElement>('[data-bar]')?.offsetHeight??0,top=el.querySelector<HTMLElement>('[data-top]')?.offsetHeight??0;
   const m=.1;return {lo:Math.min(-.2,-1+2*(bar+10)/h+m),hi:Math.max(.2,1-2*top/h-m),mx:1-m*h/w};};
  /** (batch 4) a juggling clip on a phone fits the phone band the ground moves' follow path uses (the close row overlays only a
   *  corner): the bean >= 45 % of the stage (tests/skill-move-framing-air.cjs) */
  const jugSafe=()=>{const w=el.clientWidth||0;return clip?.jug&&w>0&&w<640?safeBand(w,el.clientHeight||1,el.querySelector<HTMLElement>('[data-bar]')?.offsetHeight??0):safe();};
  const fit=(th:number,ph:number,P:T.Vector3[]=pts3)=>{
   const sp=Math.sin(ph),back=new T.Vector3(sp*Math.sin(th),Math.cos(ph),sp*Math.cos(th)),right=new T.Vector3().crossVectors(back.clone().negate(),new T.Vector3(0,1,0));
   if(right.lengthSq()<1e-6)right.set(Math.cos(th),0,-Math.sin(th));right.normalize();const up=new T.Vector3().crossVectors(right,back.clone().negate()).normalize();
   const tv=Math.tan(T.MathUtils.degToRad(camera.fov/2)),th_=tv*camera.aspect,{lo,hi,mx}=jugSafe();
   const c=new T.Box3().setFromPoints(P).getCenter(new T.Vector3());let r=4;const rel=new T.Vector3();
   for(let it=0;it<6;it++){
    r=0;for(const q of P){rel.subVectors(q,c);const a=rel.dot(back),x=rel.dot(right),y=rel.dot(up);
     r=Math.max(r,a+Math.abs(x)/(mx*th_),y>0?a+y/(hi*tv):a+y/(lo*tv),a+.5);}
    let y0=Infinity,y1=-Infinity,x0=Infinity,x1=-Infinity;for(const q of P){rel.subVectors(q,c);const d=r-rel.dot(back),ny=rel.dot(up)/(tv*d),nx=rel.dot(right)/(th_*d);y0=Math.min(y0,ny);y1=Math.max(y1,ny);x0=Math.min(x0,nx);x1=Math.max(x1,nx);}
    c.addScaledVector(up,((y0+y1)/2-(lo+hi)/2)*tv*r).addScaledVector(right,((x0+x1)/2)*th_*r);}
   return {c,r};};
  const viewAngles=(v:View)=>solo&&clip?.jug?soloCamAngles(solo,v,sd):camAngles(move??undefined,v,sd,!!clip);
  // (dec4r item 3) on a phone the default view's clip arc (moveCams.camArc) turns the camera with the move's progress
  const placeCamera=()=>{const ar=!clip&&followOn()?camArc(move??undefined,curView,tail>0?END:p,sd):null,th=theta+(ar?ar[0]:0),ph=phi+(ar?ar[1]:0),sp=Math.sin(ph);camera.position.set(target.x+radius*sp*Math.sin(th),target.y+radius*Math.cos(ph),target.z+radius*sp*Math.cos(th));camera.lookAt(target);};
  const setView_=(v:View,snap=false)=>{curView=v;const a=viewAngles(v);let d=a.theta-theta;d=Math.atan2(Math.sin(d),Math.cos(d));goal.theta=theta+d;goal.phi=a.phi;
   const fo=followOn();userK=1;if(fo){const h=el.clientHeight||1,w=el.clientWidth||1,sf=safeBand(w,h,el.querySelector<HTMLElement>('[data-bar]')?.offsetHeight??0),tv=Math.tan(T.MathUtils.degToRad(camera.fov/2));
    /* (dec4r item 3) the clip's camera move (croqueta's gentle arc) is part of the path: each frame solved in its own camera */const mv=move??undefined;
    camPath=beanPath(samples,a.theta,a.phi,tv,camera.aspect,sf,12,i=>camArc(mv,v,START+i*qS,sd));tailPath=beanPath(tailSamples,a.theta,a.phi,tv,camera.aspect,sf,12,()=>camArc(mv,v,END,sd));goal.radius=followR();maxR=Math.max(7.5,goal.radius*1.6);}
   else{const f=fit(a.theta,a.phi,pts3);goal.radius=f.r;goalT.copy(f.c);maxR=Math.max(7.5,f.r*1.35);}
   if(snap||reduced){theta=goal.theta;phi=goal.phi;radius=goal.radius;target.copy(goalT);placeCamera();gliding=false;}else gliding=true;};

  // ---------------------------------------------------------------- the frame loop (sleeps whenever nothing changes)
  let reveal=-1,uFeetOn=feet;pathMat.uniforms.uFeet.value=feet?1:0;pathMat.uniforms.uBall.value=trail?1:0;const stepEnd=(i:number)=>(steps[i+1]?.p??1.001)-.002;
  let slot=0,cost=0,costN=0,frames=0,visible=true,disposed=false,raf=0,timer:ReturnType<typeof setTimeout>|0=0,last=0,shownStep=-1,uiP=-1;
  const awake=()=>!disposed&&visible&&!document.hidden;
  // The caption, the n/N counter and the active dot follow the step whose START (p) the move has passed; synced on every seek
  // as well as every frame (a sleeping or off-screen viewer draws nothing, and the caption kept the old step's words).
  const syncStep=()=>{const i=stepAt(p);if(i!==shownStep){shownStep=i;setStep(i);}};
  const gl={k:0,i:-1};let shownTouches=-1;
  // Last-resort safety net (owner, Nov 26 2026: "the foot is going through the ball. this shouldn't happen"): the moves are keyed
  // and tested to clear the ball on the house bean (tests/skill-move-clearance.cjs), so this normally does nothing. If a boot,
  // shin, thigh or the body that is NOT in a contact still overlaps the ball by a hair (a visitor's own build, a numerical edge),
  // the DRAWN ball is moved out along the contact normal by that overlap. Viewer only: the move, the paths and the game never see it.
  const skinNet=beanSkinOf(rig),clr=createClearance(),nud={x:0,y:0,z:0},invRoot=new T.Matrix4(),bq=new T.Vector3();let netLog=-1;
  const clearanceNet=()=>{
   if(!skinNet)return;rig.root.updateMatrixWorld(true);skinNet.sync();invRoot.copy(rig.root.matrixWorld).invert();bq.set(bp.x,bp.y,bp.z).applyMatrix4(invRoot);
   beanClearance(skinNet.data,bq.x,bq.y,bq.z,.19/rootS,clr,1);
   const mask=tail>0?0:clip?soloContactMask(clip.def.beats,clip.def.starts,p*clip.seconds,sd):moveContactMask(spec.contacts,spec.seconds,p,sd),over=clearanceNudge(clr,mask,nud);
   if(over<=0){ball.position.set(bp.x,bp.y,bp.z);return;}
   const len=Math.hypot(nud.x,nud.y,nud.z);bq.set(nud.x,nud.y,nud.z).transformDirection(rig.root.matrixWorld).multiplyScalar(len*rootS);
   ball.position.set(bp.x+bq.x,Math.max(bp.y+bq.y,.19),bp.z+bq.z);ballBlob.position.set(ball.position.x,-.003,ball.position.z);
   if(process.env.NODE_ENV!=='production'&&Math.abs(p-netLog)>.02){netLog=p;console.debug(`[move viewer] clearance net: ${(over*1000).toFixed(1)} mm at p ${p.toFixed(3)}${tail>0?' (run-out)':''}`);}
  };
  const render=()=>{if(followOn()){goal.radius=followR();camFollow(camS,goal,goalT);}placeCamera();placeGhost();clearanceNet();const shown=tail>0?1:reveal>=0?Math.max(p,reveal):p;pathMat.uniforms.uP.value=shown;
   if(clip){airMat.uniforms.uP.value=shown;const n=soloTouchCount(clip,tail>0?1:p);if(n!==shownTouches){shownTouches=n;setTouches(n);}
    soloGlow(clip,tail>0?1:p,gl);const on=glowOn&&gl.i>=0&&gl.k>.01;glowSprite.visible=on;
    if(on){const o=SOLO_GLOW_AT[clip.contacts[gl.i].part];/* (fix-air, audit dec5d C: the glow turned the black boot cream) a foot touch's ring is depth-tested: it shows round the boot, never over it; the thigh's stays on top of the thigh */glowMat.depthTest=clip.contacts[gl.i].part==='thigh'?false:true;glowSprite.position.set(bp.x+o[0],bp.y+o[1],bp.z+o[2]);glowMat.opacity=.7*Math.min(1,gl.k*1.6);glowSprite.scale.setScalar((.46-.14*gl.k)*(clip.contacts[gl.i].part==='thigh'?.62:1));}}
   spec.contacts.forEach((c,i)=>{marks[i].visible=uFeetOn&&tail===0&&shown>=c.p&&stepAt(shown)===stepAt(c.p)&&(reveal>=0||(p-c.p)*spec.seconds<=MARK_RIDE_S);if(marks[i].visible&&reveal<0)marks[i].position.set(bp.x,bp.y,bp.z).add(markOff[i]);});placeCamera();feetUpdate?.();renderer.render(scene,camera);frames++;
   syncStep();const v=Math.round((p-START)/(END-START)*1000);if(v!==uiP&&scrub.current){uiP=v;scrub.current.value=String(v);}};
  const stop=()=>{cancelAnimationFrame(raf);raf=0;if(timer)clearTimeout(timer);timer=0;};
  const wants=()=>playingNow||gliding;
  const tick=(time:number)=>{
   raf=0;if(!awake())return;const t0=performance.now();void time;/* one clock for dt (wake() seeds `last` from performance.now; the rAF stamp can sit behind it, e.g. after CPU throttling, which gave dt < 0 and a move stuck at its end, drawing forever) */const dt=Math.max(0,Math.min(.1,(t0-last)/1000));last=t0;slot=t0;
   if(playingNow&&looping){loopClock+=dt;if(loopClock>=SOLO_LOOP_SECONDS){playingNow=false;setPlaying(false);setEnded(true);}}
   if(playingNow){const md=dt*rate;
    // (batch 4b) a seamless clip (juggling: frame 0 = the last frame) wraps straight on: no hold, no dip, the rig is NOT reset (its
    // last frame IS the first), the clock runs on (lap); each wrap is a play. Ground moves keep the hold + dip below.
    if(clip?.seamless&&p+md/spec.seconds>=END-1e-9){const over=p+md/spec.seconds-END;seekTo(END);plays++;
     if(plays>=(looping?1:MAX_PLAYS)){playingNow=false;setPlaying(false);setEnded(true);}else{p=START;lap++;seekTo(START+Math.min(over,.5));}}
    else if(p<END-1e-9)seekTo(p+md/spec.seconds);
    else if(END===1&&!roDone)stepTail(md);
    // the burst's last frame: the last play stops on it; a replay holds it a beat, dips the picture out and back in (no pop)
    else{if(hold===0){plays++;hold=1e-6;}if(plays>=(looping?1:MAX_PLAYS)){playingNow=false;setPlaying(false);setEnded(true);}
     else{hold+=dt;/* (dec4p item 4, audit dec4d: the full fade to the backdrop read as a flash) a quick dip, never to full */if(hold>=HOLD_S-FADE_S&&!reduced)canvas.style.opacity='.6';if(hold>=HOLD_S){seekTo(START);canvas.style.opacity='';}}}}
   camGlide(camS,goal,goalT,dt,followOn());
   render();cost+=performance.now()-t0;costN++;if(wants())schedule();
  };
  const schedule=()=>{if(raf||timer||disposed)return;timer=setTimeout(()=>{timer=0;if(awake())raf=requestAnimationFrame(tick);},Math.max(0,1000/FPS-(performance.now()-slot)));};
  const wake=()=>{if(!awake()){stop();return;}if(!raf&&!timer){last=performance.now();raf=requestAnimationFrame(tick);}};
  let once=0;const drawOnce=()=>{if(once||!awake())return;once=requestAnimationFrame(()=>{once=0;if(!raf&&!timer&&awake())render();});};

  // ---------------------------------------------------------------- input: drag to orbit, pinch / wheel to zoom
  const pts=new Map<number,{x:number;y:number}>();let pinch=0;
  const clampR=(r:number)=>Math.max(1.8,Math.min(maxR,r));
  const down=(e:PointerEvent)=>{if(e.button>0)return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);gliding=false;if(pts.size===2){const [a,b]=[...pts.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y);}};
  const moveP=(e:PointerEvent)=>{const q=pts.get(e.pointerId);if(!q)return;
   if(pts.size===1){theta-=(e.clientX-q.x)*.009;phi=Math.max(.12,Math.min(1.5,phi-(e.clientY-q.y)*.007));}
   q.x=e.clientX;q.y=e.clientY;
   if(pts.size===2){const [a,b]=[...pts.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch>0){if(followOn())userK=Math.max(.5,Math.min(2.5,userK*pinch/d));else radius=clampR(radius*pinch/d);}pinch=d;}
   goal.theta=theta;goal.phi=phi;goal.radius=radius;drawOnce();};
  const up=(e:PointerEvent)=>{pts.delete(e.pointerId);pinch=0;};
  const wheel=(e:WheelEvent)=>{e.preventDefault();if(followOn())userK=Math.max(.5,Math.min(2.5,userK*Math.exp(e.deltaY*.0012)));else{radius=clampR(radius*Math.exp(e.deltaY*.0012));goal.radius=radius;}drawOnce();};
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',moveP);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('wheel',wheel,{passive:false});
  const resize=()=>{const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;
   // A tall (phone) frame keeps the whole move in view: back the camera off a little.
   const tall=w/h<1.1;camera.fov=tall?36:30;camera.updateProjectionMatrix();
   // a new frame shape re-fits the default framing of the current view (rotating a phone, the bar wrapping to two rows)
   const shape=`${w}x${h}x${el.querySelector<HTMLElement>('[data-bar]')?.offsetHeight??0}`;if(shape!==wasShape){wasShape=shape;setView_(curView,true);}drawOnce();};let wasShape='';
  const ro=new ResizeObserver(resize);ro.observe(el);
  const io=new IntersectionObserver(es=>{visible=es[0]?.isIntersecting??true;if(visible){if(wants())wake();else drawOnce();}else stop();});io.observe(el);
  const vis=()=>{if(document.hidden)stop();else if(wants())wake();};document.addEventListener('visibilitychange',vis);

  api.current={
   toggle(){if(playingNow)this.pause();else this.play();},
   play(){reveal=-1;if(p>=END-1e-9)seekTo(START);plays=0;loopClock=0;playingNow=true;setPlaying(true);setEnded(false);wake();},
   pause(){playingNow=false;setPlaying(false);drawOnce();},
   replay(){reveal=-1;setView_(curView);reset();plays=0;loopClock=0;playingNow=true;setPlaying(true);setEnded(false);wake();},
   seek(t){reveal=-1;playingNow=false;setPlaying(false);seekTo(t);syncStep();drawOnce();},
   stepTo(i){playingNow=false;setPlaying(false);seekTo(steps[i].show??steps[i].p);reveal=stepEnd(i);syncStep();drawOnce();},
   speed(v){rate=v;},
   side(v){const was=p;sd=v;pts3=extents();reset();buildTrail();seekTo(was);/* (dec4r item 1) a new clip: the mirrored view snaps (no glide across the bean) */setView_(curView,true);drawOnce();if(wants())wake();},
   view(v){setView_(v);wake();},
   defender(on){ghostOn=on;drawOnce();},
   air(on){airOn=on;airMesh.visible=on;placeBall();drawOnce();},
   glow(on){glowOn=on;drawOnce();},
   trail(on){pathMat.uniforms.uBall.value=on?1:0;drawOnce();},
   feet(on){uFeetOn=on;pathMat.uniforms.uFeet.value=on?1:0;drawOnce();},
   zoom(f){if(followOn())userK=Math.max(.5,Math.min(2.5,userK*f));else goal.radius=clampR(radius*f);gliding=true;wake();},
  };
  reset();buildTrail();setView_(view,true);resize();
  if(reduced)seekTo(steps[0].show??steps[0].p);
  render();if(playingNow)wake();
  // Test hook (strips, idle proof): frames drawn so far, seek + capture one still, the loop's state.
  (window as unknown as {__fiMoveViewer?:unknown}).__fiMoveViewer={get frames(){return frames;},/* dev-only handle for the gate-truth captures (polish 5): the drawn rig, ball, camera and the clearance maths */...(process.env.NODE_ENV!=='production'?{dbg:{T,rig,ball,camera,scene,renderer,canvas,skin:beanSkinOf(rig),beanClearance,createClearance,bootSurfaceContact,createBootContact,draw:()=>{feetUpdate?.();renderer.render(scene,camera);return canvas.toDataURL('image/png');}}}:{}),get tickMs(){return costN?cost/costN:0;},resetCost(){cost=0;costN=0;},get playing(){return playingNow;},get sleeping(){return raf===0&&timer===0;},get progress(){return p;},/* (dec4p) the drawn camera (framecheck parity: tests/skill-move-framing.cjs) */get cam(){return [p,camera.position.x,camera.position.y,camera.position.z,target.x,target.y,target.z,radius];},get touches(){return shownTouches;},get mode(){return clip?(looping?'loop':'rep'):'move';},get hasDefender(){return !!ghostDef;},
   /** framing proof (tests): the ball's highest point in normalised screen coordinates, with the safe band of the frame */
   apexFrame(v?:View){if(!clip)return null;if(v)setView_(v,true);placeCamera();camera.updateMatrixWorld(true);const bb=soloBounds(clip,sd,sctx),q=new T.Vector3((bb.x0+bb.x1)/2,bb.top,(bb.z0+bb.z1)/2).project(camera),sf=safe();return {x:q.x,y:q.y,lo:sf.lo,hi:sf.hi,mx:sf.mx};},
   still(t:number,v?:View,r?:number,th?:number,ph?:number){stop();playingNow=false;setPlaying(false);seekTo(t);if(v){setView_(v,true);}if(r){radius=goal.radius=r;}if(th!==undefined){theta=goal.theta=th;}if(ph!==undefined){phi=goal.phi=ph;}render();return canvas.toDataURL('image/webp',.86);},
   /** Stills tool (_recovery-nov20/skill-moves/tools/stills.cjs): the pose at progress p in a view, framed by the view's own fitted
       default (the whole move) times k (k < 1 moves in), the extras on or off; returns a WebP data URL of the canvas. */
   shot(o:{p:number;view?:View;k?:number;theta?:number;phi?:number;defender?:boolean;feet?:boolean;trail?:boolean;air?:boolean;stepArrows?:boolean;/** Dec 4 2026 (B1 item 4): 'bean' aims the camera at the bean + ball of THIS frame (keeps the view's direction), `dist` metres away */target?:'bean'|'defender';dist?:number;/** Dec 4 2026 (resume-dec4b): the aim point's height (m; 'bean' default .55, 'defender' .2): a low auditor view, e.g. through the defender's legs */ty?:number;/** -1 right foot (default), 1 left */side?:-1|1;/** (dec4i) seconds into the run-out after p 1 (captures of the burst) */tail?:number}){stop();playingNow=false;setPlaying(false);
    if(o.side!==undefined&&o.side!==sd){sd=o.side;pts3=extents();reset();buildTrail();}
    if(o.air!==undefined){airOn=o.air;airMesh.visible=o.air;}if(o.defender!==undefined)ghostOn=o.defender;if(o.feet!==undefined){uFeetOn=o.feet;pathMat.uniforms.uFeet.value=o.feet?1:0;}if(o.trail!==undefined)pathMat.uniforms.uBall.value=o.trail?1:0;
    seekTo(o.p);if(o.tail&&o.p>=1&&!clip&&END===1){stepTail(o.tail);}reveal=o.stepArrows===false?-1:stepEnd(stepAt(o.p));setView_(o.view??curView,true);if(o.theta!==undefined)theta=goal.theta=o.theta;if(o.phi!==undefined)phi=goal.phi=o.phi;radius=goal.radius=goal.radius*(o.k??1);if(followOn()){userK=o.k??1;}
    if(o.target==='bean'||o.target==='defender'&&ghost){const r=_shotA,bp=_shotB;if(o.target==='defender'&&ghost){ghost.getWorldPosition(r);r.y=o.ty??.2;}else{rig.root.getWorldPosition(r);ball.getWorldPosition(bp);r.multiplyScalar(.55).addScaledVector(bp,.45);r.y=o.ty??.55;}target.copy(r);goalT.copy(r);if(o.dist)radius=goal.radius=o.dist;placeCamera();camera.updateMatrixWorld(true);}
    render();return canvas.toDataURL('image/webp',.9);},
   /* (dec4l) the clip's end progress */get end(){return END;},/* (dec4n) its start (< 0: the lead-in dribble) */get start(){return START;},get steps(){return steps.map(x=>({p:x.show??x.p,name:x.name}));},/* (dec4i) the run-out's length for captures */get runOut(){if(clip||END!==1)return 0;const r:SkillRunOut={x:0,z:0,vx:0,vz:0,bx:0,bz:0,bvx:0,bvz:0,t:0,face:0};const m:PlayerMotion={facing:0},st={x:0,z:0,yaw:0},a={x:0,z:0},b={x:0,y:0,z:0},a0={x:0,z:0},b0={x:0,y:0,z:0},q=1/60;apply(m,1-q/spec.seconds,sd,st,a0,b0);apply(m,1,sd,st,a,b);Object.assign(r,{x:a.x,z:a.z,vx:(a.x-a0.x)/q,vz:(a.z-a0.z)/q,bx:b.x,bz:b.z,bvx:(b.x-b0.x)/q,bvz:(b.z-b0.z)/q,tmax:skillRunOutMax(move!)});let i=0;while(!skillRunOutDone(r)&&i++<200)skillRunOut(r,q);return r.t;},get stepStarts(){return steps.map(x=>x.p);},get side(){return sd;}};
  return()=>{disposed=true;stop();cancelAnimationFrame(once);ro.disconnect();io.disconnect();document.removeEventListener('visibilitychange',vis);
   canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',moveP);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('wheel',wheel);
   delete (window as unknown as {__fiMoveViewer?:unknown}).__fiMoveViewer;api.current=null;
   if(pathMesh)pathMesh.geometry.dispose();airMesh.geometry.dispose();own.forEach(x=>x.dispose());rig.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove();};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[move,solo,looping]);
 useEffect(()=>{api.current?.speed(speed);},[speed]);
 const go=(i:number)=>{const k=Math.max(0,Math.min(steps.length-1,i));api.current?.stepTo(k);setStep(k);};
 const key=(e:React.KeyboardEvent)=>{
  if((e.target as HTMLElement).tagName==='INPUT'&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))return;
  if(e.key===' '&&(e.target as HTMLElement).tagName!=='BUTTON'){e.preventDefault();api.current?.toggle();}
  else if(e.key==='ArrowLeft'){e.preventDefault();go(step-1);}else if(e.key==='ArrowRight'){e.preventDefault();go(step+1);}
  else if(e.key==='['){const i=SPEEDS.indexOf(speed as typeof SPEEDS[number]);setSpeed(SPEEDS[Math.max(0,i-1)]);}
  else if(e.key===']'){const i=SPEEDS.indexOf(speed as typeof SPEEDS[number]);setSpeed(SPEEDS[Math.min(SPEEDS.length-1,i+1)]);}
  else if(e.key==='r'||e.key==='R'){api.current?.replay();}
  else if(e.key==='+'||e.key==='='){api.current?.zoom(.85);}else if(e.key==='-'){api.current?.zoom(1.18);}
  else if(e.key==='f'||e.key==='F'){toggleFull();}
  else if(e.key==='Escape'){if(full)exitFull();else onClose();}
 };
 useEffect(()=>{root.current?.focus({preventScroll:true});},[]);
 // Full screen (Nov 26 2026: on a phone held sideways the page's sticky header + side nav covered most of the viewer). The
 // Fullscreen API on the viewer itself where it exists; else (iPhone Safari has no element full screen) the viewer is pinned over
 // the page with position:fixed and the page's scroll is locked. Esc, the button or F leave it; focus stays on the button. The
 // stage's ResizeObserver re-fits the camera to the new frame, so rotating the phone in full screen re-frames too. No extra frames:
 // the loop only draws when it already would.
 const [full,setFull]=useState(false);const fullBtn=useRef<HTMLButtonElement>(null),pinned=useRef(false);
 type FsDoc=Document&{webkitFullscreenElement?:Element|null;webkitExitFullscreen?:()=>void};type FsEl=HTMLElement&{webkitRequestFullscreen?:()=>void};
 const fsEl=()=>document.fullscreenElement??(document as FsDoc).webkitFullscreenElement??null;
 const pin=(on:boolean)=>{pinned.current=on;document.documentElement.classList.toggle(s.fullLock,on);setFull(on);};
 const enterFull=()=>{const el=root.current as FsEl|null;if(!el)return;
  try{if(el.requestFullscreen){el.requestFullscreen({navigationUI:'hide'}).catch(()=>pin(true));return;}if(el.webkitRequestFullscreen){el.webkitRequestFullscreen();return;}}catch{/* refused: pin instead */}
  pin(true);};
 const exitFull=()=>{if(pinned.current){pin(false);}else if(fsEl()){const d=document as FsDoc;if(d.exitFullscreen)d.exitFullscreen().catch(()=>{});else d.webkitExitFullscreen?.();}
  requestAnimationFrame(()=>fullBtn.current?.focus({preventScroll:true}));};
 const toggleFull=()=>{if(full)exitFull();else enterFull();};
 useEffect(()=>{
  const sync=()=>{if(pinned.current)return;setFull(fsEl()===root.current);requestAnimationFrame(()=>fullBtn.current?.focus({preventScroll:true}));};
  document.addEventListener('fullscreenchange',sync);document.addEventListener('webkitfullscreenchange',sync);
  return()=>{document.removeEventListener('fullscreenchange',sync);document.removeEventListener('webkitfullscreenchange',sync);
   // closing the viewer while full: leave full screen and unlock the page
   document.documentElement.classList.remove(s.fullLock);if(fsEl()&&fsEl()===root.current){const d=document as FsDoc;if(d.exitFullscreen)d.exitFullscreen().catch(()=>{});else d.webkitExitFullscreen?.();}};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 const cur=steps[Math.min(step,steps.length-1)];
 const [menu,setMenu]=useState<string|null>(null);
 const pick=(v:View)=>{setView(v);api.current?.view(v);};
 const foot=(v:-1|1)=>{setSide(v);api.current?.side(v);};
 // Controls live INSIDE the 3D frame (owner, Nov 26 2026: "move all the btns into the viewer area ... combine many into
 // dropdowns"): a top row with Close, a bottom bar with Play/Pause/Replay, the timeline, the step arrows and three menus
 // (Speed, View, More: foot + defender + ball path + start over). Only the controls take pointer events: drags, pinch and
 // wheel on the rest of the frame still reach the canvas. The default framing is fitted to the frame minus these two rows.
 const playLabel=playing?W.pause:ended?W.replay:W.play;
 return <div ref={root} className={full?`${s.viewer} ${s.full}`:s.viewer} data-full={full||undefined} tabIndex={-1} onKeyDown={key} role="group" aria-label={W.group(moveName)} data-move-viewer="">
  <div ref={host} className={s.stage}>
   {failed&&<p className={s.fail}>{W.fail}</p>}
   {looping&&<p className={s.counter} data-touch-count={touches} aria-label={W.touchCount(touches)}><span className={s.counterN} aria-hidden="true">{touches}</span><span className={s.counterL} aria-hidden="true">{W.touches}</span></p>}
   <div className={s.top} data-top="">
    <button ref={fullBtn} type="button" className={s.icon} onClick={toggleFull} aria-label={full?W.exitFull:W.full} aria-pressed={full} data-ctl="full">{full?<Ico d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>:<Ico d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>}</button>
    <button type="button" className={s.icon} onClick={onClose} aria-label={W.close} data-ctl="close"><Ico d="M6 6l12 12M18 6L6 18"/></button>
   </div>
   <div className={s.bar} data-bar="">
    <button type="button" className={`${s.icon} ${s.play}`} onClick={()=>api.current?.toggle()} aria-label={playLabel} data-ctl="play">
     {playing?<Ico d="M8 5v14M16 5v14" w={3.4}/>:ended?<Ico d="M5 12a7 7 0 1 0 2.1-5M5 4v4h4"/>:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>}
    </button>
    {steps.length>1&&<div className={s.stepper} role="group" aria-label={W.steps}>
     <button type="button" className={s.icon} onClick={()=>go(step-1)} disabled={step===0} aria-label={W.prev} data-ctl="prev"><Ico d="M15 5l-7 7 7 7"/></button>
     <span className={s.count} aria-hidden="true">{step+1}/{steps.length}</span>
     <button type="button" className={s.icon} onClick={()=>go(step+1)} disabled={step===steps.length-1} aria-label={W.next} data-ctl="next"><Ico d="M9 5l7 7-7 7"/></button>
    </div>}
    <div className={s.scrubBox}>
     <input ref={scrub} className={s.scrub} type="range" min={0} max={1000} step={1} defaultValue={0} aria-label={W.timeline} aria-valuetext={`${cur.name}`} onInput={e=>api.current?.seek(Number((e.target as HTMLInputElement).value)/1000*(endRef.current-startRef.current)+startRef.current)} data-ctl="scrub"/>
     <div className={s.ticks} aria-hidden="true">{steps.map((x,i)=><span key={x.name} className={i===step?`${s.tick} ${s.tickOn}`:s.tick} ref={el=>{if(el)el.style.left=`${x.p*100}%`;}}/* set by ref: tests/seo-design.cjs bans inline style props in site templates *//>)}</div>
    </div>
    <div className={s.menus}>
     <Menu id="speed" open={menu} setOpen={setMenu} label={W.speed(speed)} btn={<>{W.speedBtn(speed)}<Chev/></>} sections={[{items:SPEEDS.map(v=>({ctl:`speed-${v}`,label:W.speedItem(v),on:speed===v,act:()=>setSpeed(v)}))}]}/>
     <Menu id="view" open={menu} setOpen={setMenu} label={W.view(W.views[view])} btn={<>{W.views[view]}<Chev/></>} sections={[{items:(move&&MOVE_VIEWS[move]||soloSkill&&SOLO_VIEWS[soloSkill.id]||VIEWS).map(v=>({ctl:`view-${v}`,label:W.views[v],on:view===v,act:()=>pick(v)}))}]}/>
     <Menu id="more" open={menu} setOpen={setMenu} label={W.more} icon btn={<Ico d="M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4"/>} sections={[
      {title:W.foot,items:([[-1,W.right],[1,W.left]] as const).map(([v,l])=>({ctl:`foot-${v}`,label:l,on:side===v,act:()=>foot(v)}))},
      ...(soloSkill?.loop?[{title:W.mode,items:[{ctl:'mode-rep',label:W.modeRep,on:!looping,act:()=>{setStep(0);setLoop(false);}},{ctl:'mode-loop',label:W.modeLoop,on:looping,act:()=>{setStep(0);setLoop(true);}}]}]:[]),
      soloSkill?{title:W.show,items:[{ctl:'air',label:W.air,on:air,check:true,act:()=>{setAir(!air);api.current?.air(!air);}},{ctl:'glow',label:W.glow,on:glow,check:true,act:()=>{setGlow(!glow);api.current?.glow(!glow);}}]}:
      {title:W.show,items:[{ctl:'defender',label:W.defender,on:defender,check:true,act:()=>{setDefender(!defender);api.current?.defender(!defender);}},{ctl:'feet',label:W.feet,on:feet,check:true,act:()=>{setFeet(!feet);api.current?.feet(!feet);}},{ctl:'trail',label:W.ball,on:trail,check:true,act:()=>{setTrail(!trail);api.current?.trail(!trail);}}]},
      {items:[{ctl:'replay',label:W.over,act:()=>api.current?.replay()}]}]}/>
    </div>
   </div>
  </div>
  <p className={s.caption} aria-live="polite" data-step-caption=""><strong>{steps.length>1?`${step+1}/${steps.length} · `:''}{cur.name}.</strong> {cur.say}</p>
  <p className={s.note}>{own?W.own:W.make} {soloSkill?W.legendAir:W.legend}<span className={s.keys}>{W.keys}</span></p>
 </div>;
}

function Ico({d,w=2.4}:{d:string;w?:number}){return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"/></svg>;}
function Chev(){return <svg className={s.chev} viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"/></svg>;}
type Item={ctl:string;label:string;on?:boolean;check?:boolean;act:()=>void};
/** A menu button + a menu that opens upward (one open at a time): arrows / Home / End move, Enter or Space picks, Escape and a
 *  click outside close it and focus returns to the button. Radio items close the menu; toggles keep it open. */
function Menu({id,open,setOpen,label,btn,icon,sections}:{id:string;open:string|null;setOpen:(v:string|null)=>void;label:string;btn:React.ReactNode;icon?:boolean;sections:{title?:string;items:Item[]}[]}){
 const wrap=useRef<HTMLDivElement>(null),b=useRef<HTMLButtonElement>(null),on=open===id,first=useRef<'first'|'last'|null>(null);
 const items=()=>[...(wrap.current?.querySelectorAll<HTMLButtonElement>('[role^=menuitem]')??[])];
 useEffect(()=>{
  if(!on)return;const all=items();const k=first.current==='last'?all.length-1:first.current==='first'?0:Math.max(0,all.findIndex(x=>x.getAttribute('aria-checked')==='true'));first.current=null;all[k]?.focus({preventScroll:true});
  const out=(e:PointerEvent)=>{if(!wrap.current?.contains(e.target as Node))setOpen(null);};document.addEventListener('pointerdown',out);return()=>document.removeEventListener('pointerdown',out);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[on]);
 const close=()=>{setOpen(null);b.current?.focus({preventScroll:true});};
 const onKey=(e:React.KeyboardEvent)=>{
  if(!on){if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();e.stopPropagation();first.current=e.key==='ArrowUp'?'last':'first';setOpen(id);}return;}
  e.stopPropagation();
  if(e.key==='Escape'){e.preventDefault();close();return;}
  if(e.key==='Tab'){setOpen(null);return;}
  const all=items(),i=all.indexOf(document.activeElement as HTMLButtonElement);
  const to=e.key==='ArrowDown'?(i+1)%all.length:e.key==='ArrowUp'?(i-1+all.length)%all.length:e.key==='Home'?0:e.key==='End'?all.length-1:-1;
  if(to>=0){e.preventDefault();all[to]?.focus();}
 };
 return <div ref={wrap} className={s.menuWrap} onKeyDown={onKey}>
  <button ref={b} type="button" className={icon?s.icon:s.menuBtn} aria-haspopup="menu" aria-expanded={on} aria-controls={`mv-${id}`} aria-label={label} onClick={()=>setOpen(on?null:id)} data-ctl={`menu-${id}`}>{btn}</button>
  {on&&<div id={`mv-${id}`} className={s.menu} role="menu" aria-label={label}>
   {sections.map((g,gi)=><div key={gi} role="group" aria-label={g.title} className={s.menuGroup}>
    {g.title&&<p className={s.menuTitle} aria-hidden="true">{g.title}</p>}
    {g.items.map(x=><button key={x.ctl} type="button" tabIndex={-1} role={x.on===undefined?'menuitem':x.check?'menuitemcheckbox':'menuitemradio'} aria-checked={x.on===undefined?undefined:x.on} className={s.item}
     onClick={()=>{x.act();if(!x.check)close();}} data-ctl={x.ctl}>
     <span className={s.mark} aria-hidden="true">{x.on&&<Ico d="M5 12.5l4.5 4.5L19 7"/>}</span>{x.label}</button>)}
   </div>)}
  </div>}
 </div>;
}
