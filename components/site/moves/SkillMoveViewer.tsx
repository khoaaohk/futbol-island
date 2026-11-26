'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import * as T from 'three';
import {createPlayer,type PlayerMotion} from '@/lib/graphics/player';
import {SKILL_MOVES,applySkill,skillBall,skillDefender,type SkillMove} from '@/lib/graphics/skillMoves';
import {DEFAULT_CUSTOMIZATION,MAIN_PLAYER_NUMBER,beanLookFor,playerOutfit,sanitizeLook,type CharacterCustomization} from '@/lib/town/customizationLooks';
import {createMatchBallTexture} from '@/lib/graphics/matchBallTexture';
import {addStageLights,createFootShadows} from '@/lib/graphics/beanFormStage';
import {beanFormOn} from '@/lib/graphics/beanSkin';
import s from './moves.module.css';
import {VIEWER_WORDS,type ViewerLang} from './viewerWords';
import {createGhostDefender} from './ghostDefender';
/**
 * The move library's 3D viewer (Nov 26 2026): one bean (the visitor's own saved look, read-only, else the house bean) performs
 * one skill move (lib/graphics/skillMoves.ts) on a small grass disc, with the ball, a blob shadow, a ball-path trail, the touch
 * marker and an optional ghost defender. Loaded only on tap (MoveViewerLauncher), one canvas per page.
 * Heat (AGENTS.md): no shadow maps; frames only while playing, scrubbing, dragging or a camera glide; ≤30 fps; pixel ratio ≤1.5
 * on phones, 2 on desktop; asleep off-screen and in a hidden tab; stops after 3 plays until the visitor taps again; full dispose
 * and context loss on close. The move is simulated at a fixed 1/60 s of MOVE time, so 0.25× shows exactly the 1× poses, slower.
 */
const FPS=30,MAX_PLAYS=3,SIM_DT=1/60,TAIL_S=.8,WARM=40;
const STORAGE_KEY='futbol-island-customization-v1';
type View='front'|'side'|'behind'|'top';
const SPEEDS=[.25,.5,1] as const;
const VIEWS:View[]=['front','side','behind','top'];
const HOUSE:CharacterCustomization={...DEFAULT_CUSTOMIZATION};
function savedLook():{look:CharacterCustomization;own:boolean}{
 // Read-only on purpose: loadCustomization() would SAVE a random look for a first-time visitor.
 try{const raw=localStorage.getItem(STORAGE_KEY);if(raw)return {look:sanitizeLook(JSON.parse(raw)),own:true};}catch{/* private mode or bad JSON */}
 return {look:HOUSE,own:false};
}
type Api={toggle():void;play():void;pause():void;replay():void;seek(p:number):void;stepTo(i:number):void;speed(v:number):void;side(v:-1|1):void;view(v:View):void;defender(on:boolean):void;trail(on:boolean):void;feet(on:boolean):void;zoom(f:number):void};
export default function SkillMoveViewer({move,onClose,labels,lang='en',name}:{move:SkillMove;onClose:()=>void;/** the page's own words for each step (the Spanish page), same order as the move's steps */labels?:readonly {name:string;say:string}[];
 /** the viewer's own control words (Spanish pages: 'es') and the move's name in that language (aria labels) */lang?:ViewerLang;name?:string}){
 const spec=SKILL_MOVES[move],W=VIEWER_WORDS[lang],moveName=name??spec.label;
 // eslint-disable-next-line react-hooks/exhaustive-deps
 const steps=useMemo(()=>{const b=spec.steps??[{p:0,name:spec.label,say:spec.teach}];return labels?b.map((x,i)=>({...x,...(labels[i]??{})})):b;},[move,labels]);
 const host=useRef<HTMLDivElement>(null),scrub=useRef<HTMLInputElement>(null),api=useRef<Api|null>(null),root=useRef<HTMLDivElement>(null);
 const reduced=typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const [playing,setPlaying]=useState(!reduced),[speed,setSpeed]=useState<number>(.5),[side,setSide]=useState<-1|1>(-1),[view,setView]=useState<View>('side');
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
  // Ground: a grass disc with a lighter mown ring, both flat colour; blob shadows instead of a shadow map.
  const own:{dispose():void}[]=[];const keep=<X extends {dispose():void}>(x:X)=>{own.push(x);return x;};
  const grass=new T.Mesh(keep(new T.CircleGeometry(2.6,64)),keep(new T.MeshLambertMaterial({color:'#7fae62'})));grass.rotation.x=-Math.PI/2;grass.position.y=-.012;scene.add(grass);
  const ring=new T.Mesh(keep(new T.RingGeometry(2.45,2.6,64)),keep(new T.MeshLambertMaterial({color:'#93bd75'})));ring.rotation.x=-Math.PI/2;ring.position.y=-.01;scene.add(ring);
  const blobCanvas=document.createElement('canvas');blobCanvas.width=blobCanvas.height=64;{const g=blobCanvas.getContext('2d');if(g){const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(24,48,30,.42)');r.addColorStop(.6,'rgba(24,48,30,.16)');r.addColorStop(1,'rgba(24,48,30,0)');g.fillStyle=r;g.fillRect(0,0,64,64);}}
  const blobMap=keep(new T.CanvasTexture(blobCanvas)),blobGeo=keep(new T.PlaneGeometry(1,1)),blobMat=keep(new T.MeshBasicMaterial({map:blobMap,transparent:true,depthWrite:false}));
  const blob=new T.Mesh(blobGeo,blobMat);blob.rotation.x=-Math.PI/2;blob.position.y=-.004;blob.scale.set(.95,.75,1);blob.renderOrder=-1;scene.add(blob);
  if(beanFormOn()){blob.material=keep(blobMat.clone());blob.material.opacity=.6;}// the body's soft shadow steps back: each boot now has its own contact shadow
  const ballBlob=new T.Mesh(blobGeo,blobMat);ballBlob.rotation.x=-Math.PI/2;ballBlob.position.y=-.003;ballBlob.scale.set(.42,.42,1);ballBlob.renderOrder=-1;scene.add(ballBlob);
  const ballMap=keep(createMatchBallTexture()),ball=new T.Mesh(keep(new T.SphereGeometry(.19,24,16)),keep(new T.MeshStandardMaterial({map:ballMap,roughness:.8})));scene.add(ball);
  // Teaching aids: the ball's path (a thin tube on the grass) and a gold marker where the boot touches the ball.
  const marks:T.Mesh[]=[];const markGeo=keep(new T.SphereGeometry(.045,14,10)),markMat=keep(new T.MeshBasicMaterial({color:'#ffd451'}));
  const haloGeo=keep(new T.RingGeometry(.07,.095,28)),haloMat=keep(new T.MeshBasicMaterial({color:'#fff2cd',side:T.DoubleSide,transparent:true,opacity:.9,depthWrite:false}));
  for(const _ of spec.contacts){void _;const m=new T.Mesh(markGeo,markMat);const h=new T.Mesh(haloGeo,haloMat);h.rotation.x=-Math.PI/2;m.add(h);m.visible=false;scene.add(m);marks.push(m);}
  // Ghost defender (viewer pass 2): the bean's own body on short bent legs, one translucent tint with a Fresnel edge, 2 draws;
  // it follows the move's own scripted track (skillMoves.ts DEFENDERS: hold, step in / lunge, bite on the fake, turn late and chase).
  const ghostDef=createGhostDefender(),ghost=ghostDef.group;own.push(ghostDef);scene.add(ghost);
  const rig=createPlayer('you','home');const {look,own:mine}=savedLook();setOwn(mine);
  // A contact shadow under each boot (shadow set-up; updated as the scene renders, after the rig's matrices are current).
  if(beanFormOn()){const feet=keep(createFootShadows(scene,rig.root,stageLights.key.position));scene.onBeforeRender=()=>feet.update();}
  rig.setAppearance(look);rig.setBeanLook(beanLookFor(look),playerOutfit(look));rig.setShirtNumber(MAIN_PLAYER_NUMBER);rig.setExpression('focused');scene.add(rig.root);

  // ---------------------------------------------------------------- the deterministic simulation
  // Foot side (viewer pass 2): sd is the move's rig side. The rig's `right-*` leg (+x) is the bean's anatomical LEFT (the bean
  // faces +z; beanSkin.ts: "π/2 = the bean's left, x+"), so the visitor's "Right foot" is sd −1. Default: the right foot.
  let sd:-1|1=-1,p=0,tail=0,elapsed=0,plays=0,playingNow=!reduced,rate=.5;
  const motion:PlayerMotion={facing:0},start={x:0,z:0,yaw:0},at={x:0,z:0},bp={x:0,y:.19,z:.34},prevBall=new T.Vector3();
  const ankle=new T.Vector3(),touch=new T.Vector3();
  const placeBall=()=>{ball.position.set(bp.x,bp.y,bp.z);const dx=bp.x-prevBall.x,dz=bp.z-prevBall.z;ball.rotation.x+=dz/.19;ball.rotation.z-=dx/.19;prevBall.copy(ball.position);ballBlob.position.set(bp.x,-.003,bp.z);
   const lift=Math.max(0,bp.y-.19);ballBlob.scale.setScalar(.42*(1+lift*.8));};
  const reset=()=>{
   p=0;tail=0;motion.skill=undefined;motion.facing=0;motion.turnSmoothing=60;applySkill(motion,move,0,sd,start,at,bp);motion.skill=undefined;
   for(let i=0;i<WARM;i++){elapsed+=SIM_DT;rig.update(0,0,SIM_DT,elapsed,false,{facing:0,turnSmoothing:60});}
   prevBall.set(bp.x,bp.y,bp.z);placeBall();for(const m of marks)m.visible=false;blob.position.set(0,-.004,0);
  };
  const stepSim=(dp:number)=>{
   const before=p;p=Math.min(1,p+dp);const alive=applySkill(motion,move,p,sd,start,at,bp);
   rig.update(at.x,at.z,dp*spec.seconds,elapsed+=dp*spec.seconds,false,motion);
   if(!alive)motion.skill=undefined;
   spec.contacts.forEach((c,i)=>{if(before<c.p&&p>=c.p){rig.root.updateMatrixWorld(true);rig.root.getObjectByName((c.leg==='s'?sd:-sd)<0?'left-ankle':'right-ankle')?.getWorldPosition(ankle);
    touch.set(bp.x,bp.y,bp.z);const dir=ankle.clone().sub(touch);dir.y=0;dir.normalize();touch.addScaledVector(dir,.2);touch.y=Math.max(.09,Math.min(bp.y,ankle.y+.06));marks[i].position.copy(touch);}});
   placeBall();blob.position.set(rig.root.position.x,-.004,rig.root.position.z);
  };
  // After the move the player keeps running out (the move hands over at full speed) and the ball keeps rolling, both easing off.
  const vel={x:0,z:0,bx:0,bz:0},prevAt={x:0,z:0},prevBp={x:0,z:0};
  const stepTail=(dt:number)=>{
   if(tail===0){const q=SIM_DT;applySkill(motion,move,1-q/spec.seconds,sd,start,prevAt,bp);const px=prevAt.x,pz=prevAt.z;applySkill(motion,move,1,sd,start,at,bp);
    vel.x=(at.x-px)/q;vel.z=(at.z-pz)/q;void prevBp;skillBall(move,1-q/spec.seconds,sd,tmpB);vel.bx=(bp.x-tmpB.x)/q;vel.bz=(bp.z-tmpB.z)/q;}
   tail+=dt;motion.skill=undefined;elapsed+=dt;const k=Math.exp(-dt*2.4);
   at.x+=vel.x*dt;at.z+=vel.z*dt;vel.x*=k;vel.z*=k;bp.x+=vel.bx*dt;bp.z+=vel.bz*dt;vel.bx*=k;vel.bz*=k;placeBall();
   rig.update(at.x,at.z,dt,elapsed,false,motion);blob.position.set(rig.root.position.x,-.004,rig.root.position.z);};
  const tmpB={x:0,y:0,z:0};
  /** Advance the move to progress `target` in fixed 1/60 s move-time steps (a backward seek replays from the start). */
  const seekTo=(target:number)=>{target=Math.max(0,Math.min(1,target));if(target<p-1e-6||tail>0)reset();const q=SIM_DT/spec.seconds;let guard=0;while(p<target-1e-6&&guard++<400)stepSim(Math.min(q,target-p));};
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
  const buildTrail=()=>{
   if(pathMesh){scene.remove(pathMesh,xrayMesh!);pathMesh.geometry.dispose();}
   // 1. run the move once and record both boots (x, z, progress)
   reset();const rec:{L:number[][];R:number[][]}={L:[],R:[]},w=new T.Vector3(),q=SIM_DT/spec.seconds;
   const grab=()=>{rig.root.updateMatrixWorld(true);for(const [k,n] of [['R','left-ankle'],['L','right-ankle']] as const)/* R / L = the bean's own right / left foot (the rig's names are mirrored) */{rig.root.getObjectByName(n)?.getWorldPosition(w);rec[k].push([w.x,w.z,p]);}};
   grab();let guard=0;while(p<1-1e-6&&guard++<600){stepSim(Math.min(q,1-p));grab();}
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
   const o={x:0,y:0,z:0},bpts:number[][]=[];for(let i=0;i<=60;i++){if(skillBall(move,i/60,sd,o))bpts.push([o.x,o.z,i/60]);}
   if(bpts.length>2)stroke(bpts,CREAM,.055,.7,0,1,.012);
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(A.position,3));g.setAttribute('aCol',new T.Float32BufferAttribute(A.aCol,3));
   for(const n of ['aT','aV','aD','aU','aFade','aK','aDash','aHead','aBall'])g.setAttribute(n,new T.Float32BufferAttribute(A[n],1));g.setIndex(idx);
   pathMesh=new T.Mesh(g,pathMat);pathMesh.renderOrder=1;pathMesh.frustumCulled=false;xrayMesh=new T.Mesh(g,xrayMat);xrayMesh.renderOrder=.5;xrayMesh.frustumCulled=false;scene.add(pathMesh,xrayMesh);
  };
  let ghostOn=true;
  const dg={x:0,z:1.5,face:Math.PI,lunge:0,lean:0,chase:0};
  const placeGhost=()=>{if(!skillDefender(move,tail>0?1:p,sd,dg)){dg.x=0;dg.z=1.5;dg.face=Math.PI;dg.lunge=dg.lean=dg.chase=0;}ghostDef.set(dg,sd);ghost.visible=ghostOn;};

  // ---------------------------------------------------------------- camera: orbit around the move's middle
  const target=new T.Vector3(-.03,.8,-.05),goalT=target.clone();let theta=Math.PI/2,phi=1.08,radius=4.1,maxR=7.5,curView:View='side';const goal={theta,phi,radius};let gliding=false;
  // Default framing (owner, Nov 26 2026: "zoom out more to see the entire move"): fitted from the move's own extents, so every
  // move frames itself. The points: the bean (a 0.7 m wide, 1.7 m tall box) along its whole root path, the ball along its path,
  // the run-out after the move (the tail's eased travel), and the ghost defender. Fitted per view to the frame's SAFE area: the
  // frame minus the control bar at the bottom and the close button's row at the top (both overlay the canvas), with a margin.
  const extents=():T.Vector3[]=>{
   const out:T.Vector3[]=[],m:PlayerMotion={facing:0},r={x:0,z:0},b={x:0,y:.19,z:.34},st={x:0,z:0,yaw:0},q=1/60;
   const box=(x:number,z:number,w:number,y0:number,y1:number)=>{for(const dx of [-w,w])for(const dz of [-w,w])for(const y of [y0,y1])out.push(new T.Vector3(x+dx,y,z+dz));};
   for(let i=0;i<=60;i++){applySkill(m,move,i/60,sd,st,r,b);box(r.x,r.z,.35,0,1.7);box(b.x,b.z,.19,Math.max(0,b.y-.19),b.y+.19);}
   // the run-out: the tail decays its end velocity by exp(-2.4 t) for TAIL_S seconds of move time
   const k=(1-Math.exp(-2.4*TAIL_S))/2.4,r0={x:0,z:0},b0={x:0,y:0,z:0};applySkill(m,move,1-q/spec.seconds,sd,st,r0,b0);applySkill(m,move,1,sd,st,r,b);
   box(r.x+(r.x-r0.x)/q*k,r.z+(r.z-r0.z)/q*k,.35,0,1.7);box(b.x+(b.x-b0.x)/q*k,b.z+(b.z-b0.z)/q*k,.19,0,.38);
   const d={x:0,z:1.5,face:0,lunge:0,lean:0,chase:0};for(let i=0;i<=20;i++){if(!skillDefender(move,i/20,sd,d))d.x=0;box(d.x,d.z,.42,0,1.55);}
   return out;};
  let pts3=extents();
  const safe=()=>{const h=el.clientHeight||1,w=el.clientWidth||1,bar=el.querySelector<HTMLElement>('[data-bar]')?.offsetHeight??0,top=el.querySelector<HTMLElement>('[data-top]')?.offsetHeight??0;
   const m=.1;return {lo:Math.min(-.2,-1+2*(bar+10)/h+m),hi:Math.max(.2,1-2*top/h-m),mx:1-m*h/w};};
  const fit=(th:number,ph:number)=>{
   const sp=Math.sin(ph),back=new T.Vector3(sp*Math.sin(th),Math.cos(ph),sp*Math.cos(th)),right=new T.Vector3().crossVectors(back.clone().negate(),new T.Vector3(0,1,0));
   if(right.lengthSq()<1e-6)right.set(Math.cos(th),0,-Math.sin(th));right.normalize();const up=new T.Vector3().crossVectors(right,back.clone().negate()).normalize();
   const tv=Math.tan(T.MathUtils.degToRad(camera.fov/2)),th_=tv*camera.aspect,{lo,hi,mx}=safe();
   const c=new T.Box3().setFromPoints(pts3).getCenter(new T.Vector3());let r=4;const rel=new T.Vector3();
   for(let it=0;it<6;it++){
    r=0;for(const q of pts3){rel.subVectors(q,c);const a=rel.dot(back),x=rel.dot(right),y=rel.dot(up);
     r=Math.max(r,a+Math.abs(x)/(mx*th_),y>0?a+y/(hi*tv):a+y/(lo*tv),a+.5);}
    let y0=Infinity,y1=-Infinity,x0=Infinity,x1=-Infinity;for(const q of pts3){rel.subVectors(q,c);const d=r-rel.dot(back),ny=rel.dot(up)/(tv*d),nx=rel.dot(right)/(th_*d);y0=Math.min(y0,ny);y1=Math.max(y1,ny);x0=Math.min(x0,nx);x1=Math.max(x1,nx);}
    c.addScaledVector(up,((y0+y1)/2-(lo+hi)/2)*tv*r).addScaledVector(right,((x0+x1)/2)*th_*r);}
   return {c,r};};
  const viewAngles=(v:View)=>v==='front'?{theta:0,phi:1.1}:v==='side'?{theta:sd*Math.PI/2,phi:1.08}:v==='behind'?{theta:Math.PI,phi:1.05}:{theta:sd*.35,phi:.16};
  const placeCamera=()=>{const sp=Math.sin(phi);camera.position.set(target.x+radius*sp*Math.sin(theta),target.y+radius*Math.cos(phi),target.z+radius*sp*Math.cos(theta));camera.lookAt(target);};
  const setView_=(v:View,snap=false)=>{curView=v;const a=viewAngles(v);let d=a.theta-theta;d=Math.atan2(Math.sin(d),Math.cos(d));goal.theta=theta+d;goal.phi=a.phi;
   const f=fit(a.theta,a.phi);goal.radius=f.r;goalT.copy(f.c);maxR=Math.max(7.5,f.r*1.35);
   if(snap||reduced){theta=goal.theta;phi=goal.phi;radius=goal.radius;target.copy(goalT);placeCamera();gliding=false;}else gliding=true;};

  // ---------------------------------------------------------------- the frame loop (sleeps whenever nothing changes)
  let reveal=-1,uFeetOn=true;const stepEnd=(i:number)=>(steps[i+1]?.p??1.001)-.002;
  let slot=0,cost=0,costN=0,frames=0,visible=true,disposed=false,raf=0,timer:ReturnType<typeof setTimeout>|0=0,last=0,shownStep=-1,uiP=-1;
  const awake=()=>!disposed&&visible&&!document.hidden;
  // The caption, the n/N counter and the active dot follow the step whose START (p) the move has passed; synced on every seek
  // as well as every frame (a sleeping or off-screen viewer draws nothing, and the caption kept the old step's words).
  const syncStep=()=>{const i=stepAt(p);if(i!==shownStep){shownStep=i;setStep(i);}};
  const render=()=>{placeGhost();const shown=tail>0?1:reveal>=0?Math.max(p,reveal):p;pathMat.uniforms.uP.value=shown;
   spec.contacts.forEach((c,i)=>{marks[i].visible=uFeetOn&&tail===0&&shown>=c.p&&stepAt(shown)===stepAt(c.p);});placeCamera();renderer.render(scene,camera);frames++;
   syncStep();const v=Math.round(p*1000);if(v!==uiP&&scrub.current){uiP=v;scrub.current.value=String(v);}};
  const stop=()=>{cancelAnimationFrame(raf);raf=0;if(timer)clearTimeout(timer);timer=0;};
  const wants=()=>playingNow||gliding;
  const tick=(time:number)=>{
   raf=0;if(!awake())return;const t0=performance.now();void time;/* one clock for dt (wake() seeds `last` from performance.now; the rAF stamp can sit behind it, e.g. after CPU throttling, which gave dt < 0 and a move stuck at its end, drawing forever) */const dt=Math.max(0,Math.min(.1,(t0-last)/1000));last=t0;slot=t0;
   if(playingNow){const md=dt*rate;
    if(p<1)seekTo(p+md/spec.seconds);
    else{stepTail(md);if(tail>=TAIL_S){plays++;if(plays>=MAX_PLAYS){playingNow=false;setPlaying(false);setEnded(true);}else seekTo(0);}}}
   if(gliding){const k=1-Math.exp(-dt*7);theta+=(goal.theta-theta)*k;phi+=(goal.phi-phi)*k;radius+=(goal.radius-radius)*k;target.lerp(goalT,k);if(Math.abs(goal.theta-theta)+Math.abs(goal.phi-phi)+Math.abs(goal.radius-radius)+target.distanceTo(goalT)<.002){theta=goal.theta;phi=goal.phi;radius=goal.radius;target.copy(goalT);gliding=false;}}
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
   if(pts.size===2){const [a,b]=[...pts.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch>0)radius=clampR(radius*pinch/d);pinch=d;}
   goal.theta=theta;goal.phi=phi;goal.radius=radius;drawOnce();};
  const up=(e:PointerEvent)=>{pts.delete(e.pointerId);pinch=0;};
  const wheel=(e:WheelEvent)=>{e.preventDefault();radius=clampR(radius*Math.exp(e.deltaY*.0012));goal.radius=radius;drawOnce();};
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
   play(){reveal=-1;if(p>=1)seekTo(0);plays=0;playingNow=true;setPlaying(true);setEnded(false);wake();},
   pause(){playingNow=false;setPlaying(false);drawOnce();},
   replay(){reveal=-1;setView_(curView);reset();plays=0;playingNow=true;setPlaying(true);setEnded(false);wake();},
   seek(t){reveal=-1;playingNow=false;setPlaying(false);seekTo(t);syncStep();drawOnce();},
   stepTo(i){playingNow=false;setPlaying(false);seekTo(steps[i].show??steps[i].p);reveal=stepEnd(i);syncStep();drawOnce();},
   speed(v){rate=v;},
   side(v){const was=p;sd=v;pts3=extents();reset();buildTrail();seekTo(was);setView_(curView);drawOnce();if(wants())wake();},
   view(v){setView_(v);wake();},
   defender(on){ghostOn=on;drawOnce();},
   trail(on){pathMat.uniforms.uBall.value=on?1:0;drawOnce();},
   feet(on){uFeetOn=on;pathMat.uniforms.uFeet.value=on?1:0;drawOnce();},
   zoom(f){goal.radius=clampR(radius*f);gliding=true;wake();},
  };
  reset();buildTrail();setView_('side',true);resize();
  if(reduced)seekTo(steps[0].show??steps[0].p);
  render();if(playingNow)wake();
  // Test hook (strips, idle proof): frames drawn so far, seek + capture one still, the loop's state.
  (window as unknown as {__fiMoveViewer?:unknown}).__fiMoveViewer={get frames(){return frames;},get tickMs(){return costN?cost/costN:0;},resetCost(){cost=0;costN=0;},get playing(){return playingNow;},get sleeping(){return raf===0&&timer===0;},get progress(){return p;},
   still(t:number,v?:View,r?:number,th?:number,ph?:number){stop();playingNow=false;setPlaying(false);seekTo(t);if(v){setView_(v,true);}if(r){radius=goal.radius=r;}if(th!==undefined){theta=goal.theta=th;}if(ph!==undefined){phi=goal.phi=ph;}render();return canvas.toDataURL('image/webp',.86);},
   /** Stills tool (_recovery-nov20/skill-moves/tools/stills.cjs): the pose at progress p in a view, framed by the view's own fitted
       default (the whole move) times k (k < 1 moves in), the extras on or off; returns a WebP data URL of the canvas. */
   shot(o:{p:number;view?:View;k?:number;theta?:number;phi?:number;defender?:boolean;feet?:boolean;trail?:boolean;stepArrows?:boolean}){stop();playingNow=false;setPlaying(false);
    if(o.defender!==undefined)ghostOn=o.defender;if(o.feet!==undefined){uFeetOn=o.feet;pathMat.uniforms.uFeet.value=o.feet?1:0;}if(o.trail!==undefined)pathMat.uniforms.uBall.value=o.trail?1:0;
    seekTo(o.p);reveal=o.stepArrows===false?-1:stepEnd(stepAt(o.p));setView_(o.view??curView,true);if(o.theta!==undefined)theta=goal.theta=o.theta;if(o.phi!==undefined)phi=goal.phi=o.phi;radius=goal.radius=goal.radius*(o.k??1);render();return canvas.toDataURL('image/webp',.9);},
   get steps(){return steps.map(x=>({p:x.show??x.p,name:x.name}));},get stepStarts(){return steps.map(x=>x.p);},get side(){return sd;}};
  return()=>{disposed=true;stop();cancelAnimationFrame(once);ro.disconnect();io.disconnect();document.removeEventListener('visibilitychange',vis);
   canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',moveP);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('wheel',wheel);
   delete (window as unknown as {__fiMoveViewer?:unknown}).__fiMoveViewer;api.current=null;
   if(pathMesh)pathMesh.geometry.dispose();own.forEach(x=>x.dispose());rig.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove();};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[move]);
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
 const cur=steps[step];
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
   <div className={s.top} data-top="">
    <button ref={fullBtn} type="button" className={s.icon} onClick={toggleFull} aria-label={full?W.exitFull:W.full} aria-pressed={full} data-ctl="full">{full?<Ico d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>:<Ico d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>}</button>
    <button type="button" className={s.icon} onClick={onClose} aria-label={W.close} data-ctl="close"><Ico d="M6 6l12 12M18 6L6 18"/></button>
   </div>
   <div className={s.bar} data-bar="">
    <button type="button" className={`${s.icon} ${s.play}`} onClick={()=>api.current?.toggle()} aria-label={playLabel} data-ctl="play">
     {playing?<Ico d="M8 5v14M16 5v14" w={3.4}/>:ended?<Ico d="M5 12a7 7 0 1 0 2.1-5M5 4v4h4"/>:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>}
    </button>
    <div className={s.stepper} role="group" aria-label={W.steps}>
     <button type="button" className={s.icon} onClick={()=>go(step-1)} disabled={step===0} aria-label={W.prev} data-ctl="prev"><Ico d="M15 5l-7 7 7 7"/></button>
     <span className={s.count} aria-hidden="true">{step+1}/{steps.length}</span>
     <button type="button" className={s.icon} onClick={()=>go(step+1)} disabled={step===steps.length-1} aria-label={W.next} data-ctl="next"><Ico d="M9 5l7 7-7 7"/></button>
    </div>
    <div className={s.scrubBox}>
     <input ref={scrub} className={s.scrub} type="range" min={0} max={1000} step={1} defaultValue={0} aria-label={W.timeline} aria-valuetext={`${cur.name}`} onInput={e=>api.current?.seek(Number((e.target as HTMLInputElement).value)/1000)} data-ctl="scrub"/>
     <div className={s.ticks} aria-hidden="true">{steps.map((x,i)=><span key={x.name} className={i===step?`${s.tick} ${s.tickOn}`:s.tick} ref={el=>{if(el)el.style.left=`${x.p*100}%`;}}/* set by ref: tests/seo-design.cjs bans inline style props in site templates *//>)}</div>
    </div>
    <div className={s.menus}>
     <Menu id="speed" open={menu} setOpen={setMenu} label={W.speed(speed)} btn={<>{W.speedBtn(speed)}<Chev/></>} sections={[{items:SPEEDS.map(v=>({ctl:`speed-${v}`,label:W.speedItem(v),on:speed===v,act:()=>setSpeed(v)}))}]}/>
     <Menu id="view" open={menu} setOpen={setMenu} label={W.view(W.views[view])} btn={<>{W.views[view]}<Chev/></>} sections={[{items:VIEWS.map(v=>({ctl:`view-${v}`,label:W.views[v],on:view===v,act:()=>pick(v)}))}]}/>
     <Menu id="more" open={menu} setOpen={setMenu} label={W.more} icon btn={<Ico d="M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4"/>} sections={[
      {title:W.foot,items:([[-1,W.right],[1,W.left]] as const).map(([v,l])=>({ctl:`foot-${v}`,label:l,on:side===v,act:()=>foot(v)}))},
      {title:W.show,items:[{ctl:'defender',label:W.defender,on:defender,check:true,act:()=>{setDefender(!defender);api.current?.defender(!defender);}},{ctl:'feet',label:W.feet,on:feet,check:true,act:()=>{setFeet(!feet);api.current?.feet(!feet);}},{ctl:'trail',label:W.ball,on:trail,check:true,act:()=>{setTrail(!trail);api.current?.trail(!trail);}}]},
      {items:[{ctl:'replay',label:W.over,act:()=>api.current?.replay()}]}]}/>
    </div>
   </div>
  </div>
  <p className={s.caption} aria-live="polite" data-step-caption=""><strong>{step+1}/{steps.length} · {cur.name}.</strong> {cur.say}</p>
  <p className={s.note}>{own?W.own:W.make} {W.legend}<span className={s.keys}>{W.keys}</span></p>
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
