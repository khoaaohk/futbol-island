'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import * as T from 'three';
import {createPlayer,type PlayerMotion} from '@/lib/graphics/player';
import {SKILL_MOVES,applySkill,skillBall,type SkillMove} from '@/lib/graphics/skillMoves';
import {DEFAULT_CUSTOMIZATION,MAIN_PLAYER_NUMBER,beanLookFor,playerOutfit,sanitizeCustomization,type CharacterCustomization} from '@/lib/town/customization';
import {createMatchBallTexture} from '@/lib/graphics/matchBallTexture';
import s from './moves.module.css';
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
const VIEWS:{id:View;label:string}[]=[{id:'front',label:'Front'},{id:'side',label:'Side'},{id:'behind',label:'Behind'},{id:'top',label:'Top'}];
const HOUSE:CharacterCustomization={...DEFAULT_CUSTOMIZATION};
function savedLook():{look:CharacterCustomization;own:boolean}{
 // Read-only on purpose: loadCustomization() would SAVE a random look for a first-time visitor.
 try{const raw=localStorage.getItem(STORAGE_KEY);if(raw)return {look:sanitizeCustomization(JSON.parse(raw)),own:true};}catch{/* private mode or bad JSON */}
 return {look:HOUSE,own:false};
}
type Api={toggle():void;play():void;pause():void;replay():void;seek(p:number):void;speed(v:number):void;side(v:-1|1):void;view(v:View):void;defender(on:boolean):void;trail(on:boolean):void;zoom(f:number):void};
export default function SkillMoveViewer({move,onClose}:{move:SkillMove;onClose:()=>void}){
 const spec=SKILL_MOVES[move],steps=spec.steps??[{p:0,name:spec.label,say:spec.teach}];
 const host=useRef<HTMLDivElement>(null),scrub=useRef<HTMLInputElement>(null),api=useRef<Api|null>(null),root=useRef<HTMLDivElement>(null);
 const reduced=typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const [playing,setPlaying]=useState(!reduced),[speed,setSpeed]=useState<number>(.5),[side,setSide]=useState<-1|1>(1),[view,setView]=useState<View>('side');
 const [step,setStep]=useState(0),[defender,setDefender]=useState(true),[trail,setTrail]=useState(true),[failed,setFailed]=useState(false),[own,setOwn]=useState(false),[ended,setEnded]=useState(false);
 const stepAt=useCallback((p:number)=>{let i=0;for(let k=0;k<steps.length;k++)if(p>=steps[k].p-1e-6)i=k;return i;},[steps]);
 useEffect(()=>{
  const el=host.current;if(!el)return;
  let renderer:T.WebGLRenderer;
  const phone=window.matchMedia('(pointer:coarse)').matches||window.innerWidth<700;
  try{renderer=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});}catch{setFailed(true);return;}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,phone?1.5:2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  const canvas=renderer.domElement;canvas.className=s.canvas;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',`3D view: a bean player doing the ${spec.label}. Drag to turn the camera, pinch or scroll to zoom.`);el.appendChild(canvas);
  const scene=new T.Scene();scene.background=new T.Color('#cfe3dc');
  const camera=new T.PerspectiveCamera(30,1,.1,40);
  scene.add(new T.HemisphereLight('#fff6e0','#5d7a52',2.1));const sun=new T.DirectionalLight('#fff1d6',2.2);sun.position.set(-3,6,4);scene.add(sun);
  // Ground: a grass disc with a lighter mown ring, both flat colour; blob shadows instead of a shadow map.
  const own:{dispose():void}[]=[];const keep=<X extends {dispose():void}>(x:X)=>{own.push(x);return x;};
  const grass=new T.Mesh(keep(new T.CircleGeometry(2.6,64)),keep(new T.MeshLambertMaterial({color:'#7fae62'})));grass.rotation.x=-Math.PI/2;grass.position.y=-.012;scene.add(grass);
  const ring=new T.Mesh(keep(new T.RingGeometry(2.45,2.6,64)),keep(new T.MeshLambertMaterial({color:'#93bd75'})));ring.rotation.x=-Math.PI/2;ring.position.y=-.01;scene.add(ring);
  const blobCanvas=document.createElement('canvas');blobCanvas.width=blobCanvas.height=64;{const g=blobCanvas.getContext('2d');if(g){const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(24,48,30,.42)');r.addColorStop(.6,'rgba(24,48,30,.16)');r.addColorStop(1,'rgba(24,48,30,0)');g.fillStyle=r;g.fillRect(0,0,64,64);}}
  const blobMap=keep(new T.CanvasTexture(blobCanvas)),blobGeo=keep(new T.PlaneGeometry(1,1)),blobMat=keep(new T.MeshBasicMaterial({map:blobMap,transparent:true,depthWrite:false}));
  const blob=new T.Mesh(blobGeo,blobMat);blob.rotation.x=-Math.PI/2;blob.position.y=-.004;blob.scale.set(.95,.75,1);blob.renderOrder=-1;scene.add(blob);
  const ballBlob=new T.Mesh(blobGeo,blobMat);ballBlob.rotation.x=-Math.PI/2;ballBlob.position.y=-.003;ballBlob.scale.set(.42,.42,1);ballBlob.renderOrder=-1;scene.add(ballBlob);
  const ballMap=keep(createMatchBallTexture()),ball=new T.Mesh(keep(new T.SphereGeometry(.19,24,16)),keep(new T.MeshStandardMaterial({map:ballMap,roughness:.8})));scene.add(ball);
  // Teaching aids: the ball's path (a thin tube on the grass) and a gold marker where the boot touches the ball.
  const trailMat=keep(new T.MeshBasicMaterial({color:'#ffd451',transparent:true,opacity:.95,depthWrite:false}));let trailMesh:T.Mesh|null=null;
  const marks:T.Mesh[]=[];const markGeo=keep(new T.SphereGeometry(.045,14,10)),markMat=keep(new T.MeshBasicMaterial({color:'#ffd451'}));
  const haloGeo=keep(new T.RingGeometry(.07,.095,28)),haloMat=keep(new T.MeshBasicMaterial({color:'#fff2cd',side:T.DoubleSide,transparent:true,opacity:.9,depthWrite:false}));
  for(const _ of spec.contacts){void _;const m=new T.Mesh(markGeo,markMat);const h=new T.Mesh(haloGeo,haloMat);h.rotation.x=-Math.PI/2;m.add(h);m.visible=false;scene.add(m);marks.push(m);}
  // Ghost defender: a soft see-through bean shape ahead of the ball that bites on the fake.
  const ghostMat=keep(new T.MeshLambertMaterial({color:'#c4475a',transparent:true,opacity:.2,depthWrite:false}));
  const ghost=new T.Group();{const body=new T.Mesh(keep(new T.CapsuleGeometry(.3,.55,6,16)),ghostMat);body.position.y=.62;const head=new T.Mesh(keep(new T.SphereGeometry(.26,18,12)),ghostMat);head.position.y=1.42;
   const legGeo=keep(new T.CapsuleGeometry(.09,.28,4,10));const l=new T.Mesh(legGeo,ghostMat),r=new T.Mesh(legGeo,ghostMat);l.position.set(-.14,.2,0);r.position.set(.14,.2,0);ghost.add(body,head,l,r);}
  scene.add(ghost);
  const rig=createPlayer('you','home');const {look,own:mine}=savedLook();setOwn(mine);
  rig.setAppearance(look);rig.setBeanLook(beanLookFor(look),playerOutfit(look));rig.setShirtNumber(MAIN_PLAYER_NUMBER);rig.setExpression('focused');scene.add(rig.root);

  // ---------------------------------------------------------------- the deterministic simulation
  let sd:-1|1=1,p=0,tail=0,elapsed=0,plays=0,playingNow=!reduced,rate=.5;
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
    touch.set(bp.x,bp.y,bp.z);const dir=ankle.clone().sub(touch);dir.y=0;dir.normalize();touch.addScaledVector(dir,.2);touch.y=Math.max(.09,Math.min(bp.y,ankle.y+.06));marks[i].position.copy(touch);marks[i].visible=true;}});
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
  const buildTrail=()=>{
   if(trailMesh){scene.remove(trailMesh);trailMesh.geometry.dispose();}
   const pts:T.Vector3[]=[];const o={x:0,y:0,z:0};for(let i=0;i<=60;i++){if(skillBall(move,i/60,sd,o))pts.push(new T.Vector3(o.x,.012,o.z));}
   trailMesh=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),90,.028,6,false),trailMat);trailMesh.renderOrder=-1;trailMesh.visible=trailOn;scene.add(trailMesh);
  };
  let trailOn=true,ghostOn=true;
  const placeGhost=()=>{const k=Math.max(0,Math.min(1,(p-.14)/.24)),bite=k*k*(3-2*k);ghost.position.set(sd*(.05+.32*bite),0,1.2-.15*bite);ghost.rotation.set(-.12*bite,Math.PI,sd*.22*bite);ghost.visible=ghostOn;};

  // ---------------------------------------------------------------- camera: orbit around the move's middle
  const target=new T.Vector3(-.03,.8,-.05);let theta=Math.PI/2,phi=1.3,radius=4.1;const goal={theta,phi,radius};let gliding=false;
  const viewAngles=(v:View)=>v==='front'?{theta:0,phi:1.3}:v==='side'?{theta:sd*Math.PI/2,phi:1.32}:v==='behind'?{theta:Math.PI,phi:1.25}:{theta:sd*.35,phi:.16};
  const placeCamera=()=>{const sp=Math.sin(phi);camera.position.set(target.x+radius*sp*Math.sin(theta),target.y+radius*Math.cos(phi),target.z+radius*sp*Math.cos(theta));camera.lookAt(target);};
  const setView_=(v:View,snap=false)=>{const a=viewAngles(v);let d=a.theta-theta;d=Math.atan2(Math.sin(d),Math.cos(d));goal.theta=theta+d;goal.phi=a.phi;goal.radius=v==='top'?5:radius;if(snap||reduced){theta=goal.theta;phi=goal.phi;radius=goal.radius;placeCamera();gliding=false;}else gliding=true;};

  // ---------------------------------------------------------------- the frame loop (sleeps whenever nothing changes)
  let slot=0,cost=0,costN=0,frames=0,visible=true,disposed=false,raf=0,timer:ReturnType<typeof setTimeout>|0=0,last=0,shownStep=-1,uiP=-1;
  const awake=()=>!disposed&&visible&&!document.hidden;
  const render=()=>{placeGhost();placeCamera();renderer.render(scene,camera);frames++;
   const i=stepAt(p);if(i!==shownStep){shownStep=i;setStep(i);}
   const v=Math.round(p*1000);if(v!==uiP&&scrub.current){uiP=v;scrub.current.value=String(v);}};
  const stop=()=>{cancelAnimationFrame(raf);raf=0;if(timer)clearTimeout(timer);timer=0;};
  const wants=()=>playingNow||gliding;
  const tick=(time:number)=>{
   raf=0;if(!awake())return;const t0=performance.now();const dt=Math.min(.1,(time-last)/1000);last=time;slot=t0;
   if(playingNow){const md=dt*rate;
    if(p<1)seekTo(p+md/spec.seconds);
    else{stepTail(md);if(tail>=TAIL_S){plays++;if(plays>=MAX_PLAYS){playingNow=false;setPlaying(false);setEnded(true);}else seekTo(0);}}}
   if(gliding){const k=1-Math.exp(-dt*7);theta+=(goal.theta-theta)*k;phi+=(goal.phi-phi)*k;radius+=(goal.radius-radius)*k;if(Math.abs(goal.theta-theta)+Math.abs(goal.phi-phi)+Math.abs(goal.radius-radius)<.002){theta=goal.theta;phi=goal.phi;radius=goal.radius;gliding=false;}}
   render();cost+=performance.now()-t0;costN++;if(wants())schedule();
  };
  const schedule=()=>{if(raf||timer||disposed)return;timer=setTimeout(()=>{timer=0;if(awake())raf=requestAnimationFrame(tick);},Math.max(0,1000/FPS-(performance.now()-slot)));};
  const wake=()=>{if(!awake()){stop();return;}if(!raf&&!timer){last=performance.now();raf=requestAnimationFrame(tick);}};
  let once=0;const drawOnce=()=>{if(once||!awake())return;once=requestAnimationFrame(()=>{once=0;if(!raf&&!timer&&awake())render();});};

  // ---------------------------------------------------------------- input: drag to orbit, pinch / wheel to zoom
  const pts=new Map<number,{x:number;y:number}>();let pinch=0;
  const clampR=(r:number)=>Math.max(1.8,Math.min(7.5,r));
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
   const tall=w/h<1.1;camera.fov=tall?36:30;if(tall!==wasTall){wasTall=tall;radius=goal.radius=tall?5.1:4.1;}camera.updateProjectionMatrix();drawOnce();};let wasTall=false;
  const ro=new ResizeObserver(resize);ro.observe(el);
  const io=new IntersectionObserver(es=>{visible=es[0]?.isIntersecting??true;if(visible){if(wants())wake();else drawOnce();}else stop();});io.observe(el);
  const vis=()=>{if(document.hidden)stop();else if(wants())wake();};document.addEventListener('visibilitychange',vis);

  api.current={
   toggle(){if(playingNow)this.pause();else this.play();},
   play(){if(p>=1)seekTo(0);plays=0;playingNow=true;setPlaying(true);setEnded(false);wake();},
   pause(){playingNow=false;setPlaying(false);drawOnce();},
   replay(){reset();plays=0;playingNow=true;setPlaying(true);setEnded(false);wake();},
   seek(t){playingNow=false;setPlaying(false);seekTo(t);drawOnce();},
   speed(v){rate=v;},
   side(v){const was=p;sd=v;reset();buildTrail();seekTo(was);const a=viewAngles('side');if(Math.abs(Math.abs(theta)-Math.PI/2)<.4)setView_('side');void a;drawOnce();if(wants())wake();},
   view(v){setView_(v);wake();},
   defender(on){ghostOn=on;drawOnce();},
   trail(on){trailOn=on;if(trailMesh)trailMesh.visible=on;drawOnce();},
   zoom(f){goal.radius=clampR(radius*f);gliding=true;wake();},
  };
  reset();buildTrail();setView_('side',true);resize();
  if(reduced)seekTo(steps[0].show??steps[0].p);
  render();if(playingNow)wake();
  // Test hook (strips, idle proof): frames drawn so far, seek + capture one still, the loop's state.
  (window as unknown as {__fiMoveViewer?:unknown}).__fiMoveViewer={get frames(){return frames;},get tickMs(){return costN?cost/costN:0;},resetCost(){cost=0;costN=0;},get playing(){return playingNow;},get sleeping(){return raf===0&&timer===0;},get progress(){return p;},
   still(t:number,v?:View,r?:number,th?:number,ph?:number){stop();playingNow=false;setPlaying(false);seekTo(t);if(v){setView_(v,true);}if(r){radius=goal.radius=r;}if(th!==undefined){theta=goal.theta=th;}if(ph!==undefined){phi=goal.phi=ph;}render();return canvas.toDataURL('image/webp',.86);}};
  return()=>{disposed=true;stop();cancelAnimationFrame(once);ro.disconnect();io.disconnect();document.removeEventListener('visibilitychange',vis);
   canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',moveP);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('wheel',wheel);
   delete (window as unknown as {__fiMoveViewer?:unknown}).__fiMoveViewer;api.current=null;
   if(trailMesh)trailMesh.geometry.dispose();own.forEach(x=>x.dispose());rig.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove();};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[move]);
 useEffect(()=>{api.current?.speed(speed);},[speed]);
 const go=(i:number)=>{const k=Math.max(0,Math.min(steps.length-1,i));api.current?.seek(steps[k].show??steps[k].p);setStep(k);};
 const key=(e:React.KeyboardEvent)=>{
  if((e.target as HTMLElement).tagName==='INPUT'&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))return;
  if(e.key===' '&&(e.target as HTMLElement).tagName!=='BUTTON'){e.preventDefault();api.current?.toggle();}
  else if(e.key==='ArrowLeft'){e.preventDefault();go(step-1);}else if(e.key==='ArrowRight'){e.preventDefault();go(step+1);}
  else if(e.key==='['){const i=SPEEDS.indexOf(speed as typeof SPEEDS[number]);setSpeed(SPEEDS[Math.max(0,i-1)]);}
  else if(e.key===']'){const i=SPEEDS.indexOf(speed as typeof SPEEDS[number]);setSpeed(SPEEDS[Math.min(SPEEDS.length-1,i+1)]);}
  else if(e.key==='r'||e.key==='R'){api.current?.replay();}
  else if(e.key==='+'||e.key==='='){api.current?.zoom(.85);}else if(e.key==='-'){api.current?.zoom(1.18);}
  else if(e.key==='Escape'){onClose();}
 };
 useEffect(()=>{root.current?.focus({preventScroll:true});},[]);
 const cur=steps[step];
 return <div ref={root} className={s.viewer} tabIndex={-1} onKeyDown={key} role="group" aria-label={`${spec.label} in 3D`} data-move-viewer="">
  <div ref={host} className={s.stage}>{failed&&<p className={s.fail}>The 3D view could not start on this device. The steps below show every part of the move.</p>}</div>
  <p className={s.caption} aria-live="polite" data-step-caption=""><strong>{step+1}/{steps.length} · {cur.name}.</strong> {cur.say}</p>
  <div className={s.scrubRow}>
   <button type="button" className={s.btnMain} onClick={()=>api.current?.toggle()} aria-label={playing?'Pause':'Play'} data-ctl="play">{playing?'Pause':ended?'Play again':'Play'}</button>
   <div className={s.scrubBox}>
    <input ref={scrub} className={s.scrub} type="range" min={0} max={1000} step={1} defaultValue={0} aria-label="Move timeline" aria-valuetext={`${cur.name}`} onInput={e=>api.current?.seek(Number((e.target as HTMLInputElement).value)/1000)} data-ctl="scrub"/>
    <div className={s.ticks} aria-hidden="true">{steps.map((x,i)=><span key={x.name} className={i===step?`${s.tick} ${s.tickOn}`:s.tick} style={{left:`${x.p*100}%`}}/>)}</div>
   </div>
  </div>
  <div className={s.controls}>
   <div className={s.group} role="group" aria-label="Steps">
    <button type="button" className={s.btn} onClick={()=>go(step-1)} disabled={step===0} data-ctl="prev">Previous step</button>
    <button type="button" className={s.btn} onClick={()=>go(step+1)} disabled={step===steps.length-1} data-ctl="next">Next step</button>
   </div>
   <div className={s.group} role="group" aria-label="Speed">
    {SPEEDS.map(v=><button key={v} type="button" className={s.btn} aria-pressed={speed===v} onClick={()=>setSpeed(v)} data-ctl={`speed-${v}`}>{v===1?'1×':`${v}×`}</button>)}
   </div>
   <div className={s.group} role="group" aria-label="Camera">
    {VIEWS.map(v=><button key={v.id} type="button" className={s.btn} aria-pressed={view===v.id} onClick={()=>{setView(v.id);api.current?.view(v.id);}} data-ctl={`view-${v.id}`}>{v.label}</button>)}
   </div>
   <div className={s.group} role="group" aria-label="Foot">
    {([[1,'Right foot'],[-1,'Left foot']] as const).map(([v,l])=><button key={v} type="button" className={s.btn} aria-pressed={side===v} onClick={()=>{setSide(v);api.current?.side(v);}} data-ctl={`foot-${v}`}>{l}</button>)}
   </div>
   <div className={s.group} role="group" aria-label="Show">
    <button type="button" className={s.btn} aria-pressed={defender} onClick={()=>{setDefender(!defender);api.current?.defender(!defender);}} data-ctl="defender">Defender</button>
    <button type="button" className={s.btn} aria-pressed={trail} onClick={()=>{setTrail(!trail);api.current?.trail(!trail);}} data-ctl="trail">Ball path</button>
    <button type="button" className={s.btn} onClick={()=>api.current?.replay()} data-ctl="replay">Replay</button>
    <button type="button" className={s.btn} onClick={onClose} data-ctl="close">Close 3D</button>
   </div>
  </div>
  <p className={s.note}>{own?'This is your own player from the island.':'Make your own player on the island and it shows up here.'} Keys: Space plays, ← → step, [ ] speed, R replays.</p>
 </div>;
}
