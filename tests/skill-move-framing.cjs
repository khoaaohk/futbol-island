// (dec4p, audit dec4d: "builders judged from shot() strips and a visibility number; the child sees the PLAYING viewer")
// FRAMECHECK: what a child sees of a library move in the PLAYING phone viewer. The clip is stepped the way SkillMoveViewer plays it
// (reset with the lead-in warm-up, then one 1/60 s move step per 30 fps tick at the default 0.5x, to the clip end = the hold), the
// camera is the viewer's own phone path (components/site/moves/moveFraming.ts beanPath, from the same recorded frames the viewer
// records in buildTrail), at the stage size of a 390x844 and a 375x667 phone. Per frame: head top, boots, hands and the ball
// projected to the stage, the ghost defender (its scripted pose + the viewer's own fade rule), real 3D occlusion by rays.
// HARD CHECKS (each move x foot x stage):
//  a  the whole bean (head top to boot soles, hands) inside the stage with >= 4 % margin (above the control bar) on EVERY frame
//  b  the ball inside the stage (above the bar) on every frame
//  c  at every touch (lead-in tap, the move's contacts, the run-out touch) +-3 frames: the touching boot >= 70 % visible (not behind
//     the ball, the other leg, the body or the ghost) and the ball >= 70 % visible
//  d  the ghost never overlaps the ball or the touching boot on screen at the touches (+-3 frames; <= 10 % of the samples, any
//     depth, weighted by how solid it is drawn), and its visible body never sits under the control bar (any frame)
//  e  the bean's height >= 45 % of the stage height at the touches
//  f  at the last frame before the hold the ball <= 0.6 m from the hips
//  h  (dec4q) the foot switch: the camera path recorded after playing the other foot = the fresh path (<= 5 mm)
//  i  (dec4q) after the take-away (the move's last contact) the ball's disc never overlaps a ghost drawn at > 10 % (any depth);
//  o  (dec4r) at the touches no arm / hand / head / body over the ball's disc > 5 % (see evaluate)
//  ow (dec4s, audit dec4f: the outside cut's hand on the ball's edge at p .35-.37, before the +-3-frame window) from the move's first
//     touch - 0.15 s to its last touch + 0.15 s, on EVERY frame: no arm / hand drawn in front of the ball over its disc > 5 %
//  hh (dec4s, audit dec4f: the ball-side arm hanging beside the kicking leg read as a third leg) in the same window the hand on
//     the kicking leg's side never below that side's hip joint (the hip line); either hand >= 0.15 m from the ball (3D) and >= 0.1 ball
//     radii from its disc on screen; the kicking side's forearm / hand not drawn across that leg (below the top of the thigh) up to
//     the last touch + 0.1 s. Gated on HH_GATED (the outside cut); reported for all
//  al (dec4t, audit dec4g: the outside cut's forearm across the lifted thigh p .50-.80 read as an extra leg) on EVERY frame: each forearm +
//     hand vs every leg capsule on screen <= 5 % of its area unless that hand is above its hip on screen; from p .45 to .85 >= 0.25
//     forearm widths between each forearm and either thigh. Gated on AL_GATED (the outside cut) where the move's arm keys drive the
//     arm (skillArmWeight = 1); the rig's run gait (lead-in, run-out, hold) and the other four moves are reported. AL=1: per-frame rows
//     (dec4u) a gated move (the outside cut, armRun: its arms own the lead-in, hand-over and run-out) is gated on EVERY frame, the
//     clip-end frame the viewer holds included: no 'gait, reported' window
//  s  (dec4r) loops + foot switches in the viewer's own camera controller (see session)
//  gp (fix-dec5) a swing that stops short of the ball (GAP_STOP: the fake shot): the drawn boot never over the ball's outline from
//     the top of the backswing to the contact (+-1/60 s), and a visible gap >= 6 px at the stop for >= 1/30 s of the move
//  gs (fix-dec5) a GHOST_STAY move (the nutmeg): the attacker's silhouette never over the drawn defender's, gap >= GS_MIN px, and no
//     arm pointing at the defender's torso (< 25 deg) within 1 m of him
//  i2 on any frame, at most 3 % of the ball's disc over a ghost drawn at > 10 %. The ghost is the DRAWN mesh (ghostDefender.ts),
//     its weight = the viewer's thinning (ghostFade) x its fade-out after the take-away (ghostOut)
// usage: node tests/skill-move-framing.cjs                      the five moves' DEFAULT views, both feet, both phones (the gate)
//        node tests/skill-move-framing.cjs <move> <side> [view] [390|375] [ROWS=n]   one clip, a per-frame table
//        CAMS='dt,phi;dt,phi' node ... <move> <side> <view> 390   a camera search (adjustments on the view's base angles)
const path=require('node:path'),fs=require('node:fs'),ROOT=path.resolve(process.env.REPO||path.join(__dirname,'..')),ts=require(path.join(ROOT,'node_modules/typescript')),vm=require('node:vm'),T=require(path.join(ROOT,'node_modules/three'));
const G=path.join(ROOT,'lib/graphics'),loaded=new Map();
function load(file){file=path.resolve(file);if(loaded.has(file))return loaded.get(file);const m={exports:{}};loaded.set(file,m.exports);const dir=path.dirname(file);
 const src=fs.readFileSync(file,'utf8');vm.runInNewContext(ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,require:n=>n.startsWith('.')?load(path.resolve(dir,n+'.ts')):n.startsWith('@/')?load(path.join(ROOT,n.slice(2)+'.ts')):n.startsWith('three/examples/')?load(path.join(ROOT,'node_modules',n)):require(path.join(ROOT,'node_modules',n)),console,Math,Map,WeakMap,Set,Float64Array,Float32Array,Uint16Array,Uint32Array,Int32Array,Array,Object,Number,Symbol,URLSearchParams});return m.exports;}
const style=load(path.join(G,'characterStyle.ts')),{createPlayer}=load(path.join(G,'libraryPlayer.ts')),S=load(path.join(G,'librarySkillMoves.ts')),B=load(path.join(G,'libraryBeanSkin.ts'));
const C=load(path.join(ROOT,'components/site/moves/moveCams.ts')),F=load(path.join(ROOT,'components/site/moves/moveFraming.ts'));
{const v=B.BEAN_FORM.uBeanLimb.value;if(v.x+v.y+v.z+v.w===0)B.setBeanLimbLook({thigh:.22,knee:1,arm:.22,elbow:0});}
const V=T.Vector3,SIM_DT=1/60,WARM=40,R=S.SKILL_BALL_RADIUS;
/** the viewer's stage on a phone (px): width, height, control bar offsetHeight (the bar sits 6 px above the bottom) */
const STAGES={390:[358,448,106],375:[343,367,106]};
const JN=['player-pelvis','player-head','left-hip','left-knee','left-ankle','right-hip','right-knee','right-ankle','left-shoulder','left-elbow','left-hand','right-shoulder','right-elbow','right-hand'];
// ---- play one clip the way the viewer does; record per frame what the checks need
function play(type,sideFinal,opts={}){let side=opts.before??sideFinal;
 style.setCharacterStyle('bean');const rig=createPlayer('you','home');style.setCharacterStyle(undefined);
 const spec=S.SKILL_MOVES[type],q=SIM_DT/spec.seconds,START=S.skillStart(type),END=C.clipEnd(type);
 const motion={facing:0},start={x:0,z:0,yaw:0},at={x:0,z:0},bp={x:0,y:.19,z:.34},lead={x:0,z:0,facing:0};let p=0,elapsed=0;
 const reset=()=>{p=START;motion.skill=undefined;motion.facing=0;motion.turnSmoothing=60;
  if(START<0){const w0=S.skillWarm(type),nw=Math.round((START-w0)/q);for(let i=0;i<nw;i++){elapsed+=SIM_DT;S.applySkill(motion,type,START-(nw-i)*q,side,start,at,bp);motion.resumePose=i===0||undefined;rig.update(at.x,at.z,SIM_DT,elapsed,false,motion);}
   motion.resumePose=undefined;S.applySkill(motion,type,START,side,start,at,bp);return;}
  S.applySkill(motion,type,0,side,start,at,bp);motion.skill=undefined;
  for(let i=0;i<WARM;i++){elapsed+=SIM_DT;if(S.skillLeadIn(type,side,start,i,WARM,SIM_DT,lead))rig.update(lead.x,lead.z,SIM_DT,elapsed,false,{facing:lead.facing,turnSmoothing:60,skill:{type,progress:0,side},resumePose:i===0||undefined});
   else rig.update(0,0,SIM_DT,elapsed,false,{facing:0,turnSmoothing:60});}};
 // (dec4q item 2) SkillMoveViewer's snap(): buildTrail starts from a history-free rig (clock 0, one samplePose + resumePose frame at rest)
 const snap=()=>{elapsed=0;motion.skill=undefined;motion.facing=0;rig.update(0,0,SIM_DT,0,false,{facing:0,turnSmoothing:60,resumePose:true,samplePose:{speed:0,distance:0,heading:0}});};
 const stepSim=dp=>{p=Math.min(Math.max(1,END),p+dp);const alive=S.applySkill(motion,type,p,side,start,at,bp);rig.update(at.x,at.z,dp*spec.seconds,elapsed+=dp*spec.seconds,false,motion);if(!alive&&p>=END-1e-9)motion.skill=undefined;};
 const W=()=>{rig.root.updateMatrixWorld(true);const o={};for(const n of JN)o[n]=rig.root.getObjectByName(n).getWorldPosition(new V());return o;};
 // (dec4q item 2) HISTORY: opts.before = the other foot played first on the same rig (the viewer's side switch: reset + buildTrail on a
 // rig that has been playing), opts.loops of it; the viewer's foot switch then rebuilds the path (reset, buildTrail) like its init
 if(opts.before!==undefined){reset();for(let l=0;l<(opts.loops??2);l++){reset();let gq=0;while(p<END-1e-9&&gq++<900)stepSim(Math.min(q,END-p));}side=sideFinal;}
 // 1. buildTrail's run (the camera path's frames): reset, then full q steps to the clip end
 const samples=[];const samp=()=>{const j=W(),o=new Float32Array(F.SAMPLE_SPHERES*4);F.writeSample(o,j['player-head'],j['left-ankle'],j['right-ankle'],j['left-hand'],j['right-hand'],bp,motion.facing??0,.19);samples.push(o);};
 reset();/* the viewer's init (and foot switch): reset(), then buildTrail's snap() + reset() x2 + run, then reset() for playback */snap();reset();reset();samp();let g=0;while(p<END-1e-6&&g++<900){stepSim(Math.min(q,END-p));samp();}
 // 2. playback: reset, one tick per 1/30 s at 0.5x = 1/60 s of move per tick (seekTo: steps of q, the last one partial)
 reset();const frames=[];const dg={x:0,z:1.5,face:0,lunge:0,lean:0,chase:0,wide:0};
 const rec=()=>{const j=W(),hasD=!!S.skillDefender(type,p,side,dg),am={};for(const n of ['left-ankle','right-ankle'])am[n]=rig.root.getObjectByName(n).matrixWorld.clone();frames.push({p,j,am,ball:new V(bp.x,bp.y,bp.z),root:new V(rig.root.position.x,0,rig.root.position.z),facing:motion.facing??0,d:hasD?{...dg}:null});};
 rec();const md=(1/30)*.5/spec.seconds;g=0;while(p<END-1e-9&&g++<900){const target=Math.min(END,p+md);let gg=0;while(p<target-1e-6&&gg++<50)stepSim(Math.min(q,target-p));rec();}
 rig.dispose?.();
 const touches=S.skillAllContacts(type).map(c=>({p:c.p,ank:(c.leg==='s'?side:-side)<0?'left-ankle':'right-ankle',leg:c.leg})).filter(t=>t.p>=START-1e-9&&t.p<=END+1e-9);
 return {spec,q,START,END,samples,frames,touches};}
// ---- the ghost defender AS DRAWN (dec4q item 1c): the viewer's own mesh (components/site/moves/ghostDefender.ts: the same merged
// geometry, the same 4 morph targets and influences, the same group transform), projected to the stage per frame. Coverage of a
// stage point = inside any projected triangle; depth = that triangle's NDC z at the point (z is affine across a projected triangle).
// (dec4p's capsules from visible.cjs under-counted the drawn ghost: legs, bean body and boots are wider than the capsules.)
const GD=load(path.join(ROOT,'components/site/moves/ghostDefender.ts')).createGhostDefender(),GG=GD.group.children[1].geometry,GB=GG.getAttribute('position').array,GT=GG.morphAttributes.position.map(a=>a.array),GN=GB.length/3;
const gScr=new Float32Array(GN*3),gBB=new Float32Array(GN/3*4),_gm=new T.Matrix4(),_gq=new T.Quaternion(),_gv=new T.Vector4(),_Y=new V(0,1,0);
/** project the drawn ghost for pose d (skillDefender), foot side, camera; returns {ymax} and fills gScr (px x, px y, ndc z) + gBB */
function ghostProject(d,side,cam,Wd,Ht){const w=[d.lunge,d.lean*side*Math.cos(d.face),d.chase,d.wide??0];
 _gm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(new T.Matrix4().compose(new V(d.x,0,d.z),_gq.setFromAxisAngle(_Y,d.face),new V(side,1,1)));const e=_gm.elements;let ymax=-1e9;
 for(let i=0;i<GN;i++){let x=GB[i*3],y=GB[i*3+1],z=GB[i*3+2];for(let k=0;k<4;k++)if(w[k]){const t=GT[k];x+=w[k]*(t[i*3]-GB[i*3]);y+=w[k]*(t[i*3+1]-GB[i*3+1]);z+=w[k]*(t[i*3+2]-GB[i*3+2]);}
  const cw=e[3]*x+e[7]*y+e[11]*z+e[15],nx=(e[0]*x+e[4]*y+e[8]*z+e[12])/cw,ny=(e[1]*x+e[5]*y+e[9]*z+e[13])/cw,nz=(e[2]*x+e[6]*y+e[10]*z+e[14])/cw;
  gScr[i*3]=(nx+1)/2*Wd;gScr[i*3+1]=(1-ny)/2*Ht;gScr[i*3+2]=nz;ymax=Math.max(ymax,gScr[i*3+1]);}
 let gx0=1e9,gx1=-1e9,gy0=1e9;for(let i=0;i<GN;i++){gx0=Math.min(gx0,gScr[i*3]);gx1=Math.max(gx1,gScr[i*3]);gy0=Math.min(gy0,gScr[i*3+1]);}
 for(let t=0;t<GN/3;t++){const a=t*9;gBB[t*4]=Math.min(gScr[a],gScr[a+3],gScr[a+6]);gBB[t*4+1]=Math.max(gScr[a],gScr[a+3],gScr[a+6]);gBB[t*4+2]=Math.min(gScr[a+1],gScr[a+4],gScr[a+7]);gBB[t*4+3]=Math.max(gScr[a+1],gScr[a+4],gScr[a+7]);}
 return {ymax,gx0,gx1,gy0};}
/** the drawn ghost's nearest NDC z at stage point (X, Y), Infinity where the ghost does not cover it */
function ghostAt(X,Y){let best=Infinity;for(let t=0;t<GN/3;t++){if(X<gBB[t*4]||X>gBB[t*4+1]||Y<gBB[t*4+2]||Y>gBB[t*4+3])continue;const a=t*9,x0=gScr[a],y0=gScr[a+1],x1=gScr[a+3],y1=gScr[a+4],x2=gScr[a+6],y2=gScr[a+7];
  const den=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2);if(Math.abs(den)<1e-9)continue;const l0=((y1-y2)*(X-x2)+(x2-x1)*(Y-y2))/den,l1=((y2-y0)*(X-x2)+(x0-x2)*(Y-y2))/den,l2=1-l0-l1;
  if(l0<0||l1<0||l2<0)continue;const z=l0*gScr[a+2]+l1*gScr[a+5]+l2*gScr[a+8];if(z<best)best=z;}return best;}
const ndcZ=(v,cam)=>v.clone().project(cam).z;
const rs=(o,d,c,rad)=>{const ox=o.x-c.x,oy=o.y-c.y,oz=o.z-c.z,b=ox*d.x+oy*d.y+oz*d.z,cc=ox*ox+oy*oy+oz*oz-rad*rad,h=b*b-cc;if(h<0)return Infinity;const t=-b-Math.sqrt(h);return t>0?t:Infinity;};
const rc=(o,d,a,bb,rad)=>{const ba=bb.clone().sub(a),oa=o.clone().sub(a),baba=ba.dot(ba),bard=ba.dot(d),baoa=ba.dot(oa),rdoa=d.dot(oa),oaoa=oa.dot(oa),A=baba-bard*bard,Bq=baba*rdoa-baoa*bard,Cq=baba*oaoa-baoa*baoa-rad*rad*baba,h=Bq*Bq-A*Cq;
 if(h>=0&&A>1e-9){const t=(-Bq-Math.sqrt(h))/A,y=baoa+t*bard;if(y>0&&y<baba&&t>0)return t;}return Math.min(rs(o,d,a,rad),rs(o,d,bb,rad));};
const hit=(o,d,caps)=>{let t=Infinity;for(const c of caps)t=Math.min(t,c.length===3?rc(o,d,c[0],c[1],c[2]):rs(o,d,c[0],c[1]));return t;};
const NS=64,SUN=[];for(let i=0;i<NS;i++){const rr=Math.sqrt((i+.5)/NS),a=i*2.39996;SUN.push([rr*Math.cos(a),rr*Math.sin(a)]);}
// ---- evaluate one clip in one camera (theta, phi) at one stage
function evaluate(clip,type,side,theta,phi,stageKey,wantRows,arc){/* arc: p -> [dtheta, dphi], the clip's camera move (moveCams.camArc; dec4r item 3) */const A0=[0,0],arcP=arc||(()=>A0);
 const [Wd,Ht,BAR]=STAGES[stageKey],cam=new T.PerspectiveCamera(Wd/Ht<1.1?36:30,Wd/Ht,.1,60),tv=Math.tan(cam.fov/2*Math.PI/180);
 const path_=F.beanPath(clip.samples,theta,phi,tv,Wd/Ht,F.safeBand(Wd,Ht,BAR),12,i=>arcP(clip.START+i*clip.q)),barTop=Ht-BAR-6,mY=.04*Ht,mX=.04*Wd,tg=new V();
 const gStayT=!!C.GHOST_STAY[type];
 const res={a:[],b:[],c:[],d:[],dbar:[],e:[],i:[],i2:[],o:[],oMax:0,oPart:'',f:null,minMarg:Infinity,hgtT:[],bootV:[],ballV:[],ghostOv:[]},rows=[];
 const nearT=f=>clip.touches.find(t=>Math.abs(t.p-f.p)<=3*clip.q+1e-9);
 // (ow / hh, dec4s) the window around the move's own touches (not the lead-in tap or the run-out touch), and the kicking leg's side
 const MC=clip.spec.contacts,owA=MC[0].p-.15/clip.spec.seconds,owB=MC[MC.length-1].p+.15/clip.spec.seconds;
 // the leg-crossing gate (hh) runs to push-off: the last touch + 0.1 s (after it the planted leg reaches out under a raised arm)
 const hlB=MC[MC.length-1].p+.1/clip.spec.seconds;
 const kickAt=p=>{let c=MC[0];for(const m of MC)if(Math.abs(m.p-p)<Math.abs(c.p-p))c=m;return (c.leg==='s'?side:-side)<0?'left':'right';};
 res.al=[];res.alMax=0;res.alP=0;res.alS='';res.acMin=Infinity;res.acP=0;res.acS='';res.alRows=[];
 res.ow=[];res.owMax=0;res.owP=0;res.hh=[];res.hhMin=Infinity;res.hhP=0;res.hb=[];res.hbMin=Infinity;res.hbP=0;res.hsMin=Infinity;res.hsP=0;res.hlMin=Infinity;res.hlP=0;res.hlF={};res.hlG=Infinity;res.hlGP=0;
 // LIVECAM=<live/<slug>-<R|L>-cam.json>: use the REAL viewer's drawn camera (polled during a screencast of playback; position +
 // aim point by progress, linearly interpolated) instead of the computed path: framecheck on exactly what the child saw
 const live=process.env.LIVECAM?JSON.parse(fs.readFileSync(process.env.LIVECAM,'utf8')).log.map(q=>q.slice(2)).filter((q,i,A)=>!i||q[0]>A[i-1][0]):null;
 const liveAt=p=>{let i=0;while(i<live.length-2&&live[i+1][0]<p)i++;const a=live[i],b=live[i+1],u=Math.max(0,Math.min(1,(p-a[0])/Math.max(1e-9,b[0]-a[0])));return a.map((v,k)=>v+(b[k]-v)*u);};
 clip.frames.forEach((f,fi)=>{if(live){const q=liveAt(f.p);cam.position.set(q[1],q[2],q[3]);tg.set(q[4],q[5],q[6]);}else{const r=F.pathAt(path_,(f.p-clip.START)/clip.q,tg),ar=arcP(f.p),th_=theta+ar[0],ph_=phi+ar[1],sp=Math.sin(ph_);cam.position.set(tg.x+r*sp*Math.sin(th_),tg.y+r*Math.cos(ph_),tg.z+r*sp*Math.cos(th_));}cam.lookAt(tg);cam.updateMatrixWorld(true);
  const px=v=>{const q=v.clone().project(cam);return {x:(q.x+1)/2*Wd,y:(1-q.y)/2*Ht};},rpx=(c,rad)=>rad*(Ht/2)/(tv*cam.position.distanceTo(c));
  const J=f.j,fwd=new V(Math.sin(f.facing),0,Math.cos(f.facing)),boot=n=>J[n].clone().add(new V(0,-.03,0)).addScaledVector(fwd,.06),headC=J['player-head'].clone().add(new V(0,.12,0));
  // (a) the bean's silhouette extremes: head sphere r .17, boots r .09, hands r .06
  const parts=[[headC,.17],[boot('left-ankle'),.09],[boot('right-ankle'),.09],[J['left-hand'],.06],[J['right-hand'],.06]];let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  for(const [c,rad] of parts){const q=px(c),rp=rpx(c,rad);x0=Math.min(x0,q.x-rp);x1=Math.max(x1,q.x+rp);y0=Math.min(y0,q.y-rp);y1=Math.max(y1,q.y+rp);}
  const marg=Math.min(x0/Wd,(Wd-x1)/Wd,y0/Ht,(barTop-y1)/Ht);res.minMarg=Math.min(res.minMarg,marg);if(marg<.04)res.a.push(f.p);
  const bq=px(f.ball),br=rpx(f.ball,R);if(bq.x-br<0||bq.x+br>Wd||bq.y-br<0||bq.y+br>barTop)res.b.push(f.p);
  // the ghost + its fade (the viewer's ghostCover: ghost centre at 0.75 m, the root at .4 and 1, the ball)
  // the ghost's drawn weight: the viewer's thinning (ghostFade: 1 = full body, .12 = faint outline) x its fade-out after the take-away (ghostOut)
  let fade=0;if(f.d)fade=C.ghostThin(type,C.ghostFade(cam,new V(f.d.x,.75,f.d.z),[new V(f.root.x,.4,f.root.z),new V(f.root.x,1,f.root.z),f.ball]));const gOut=f.d?C.ghostOut(type,f.p):0,gW=f.d?(1-.92*fade)*gOut:0;
  if(f.d){res.gN=(res.gN??0)+1;if(gW>=.5)res.gSolidN=(res.gSolidN??0)+1;}
  const gp=f.d?ghostProject(f.d,side,cam,Wd,Ht):null,gz=(X,Y)=>gp?ghostAt(X,Y):Infinity;
  // its visible body under the control bar: more than its boots' depth (12 px) of the drawn ghost below the bar's top
  if(gp&&gW>.2&&gp.ymax>barTop+12)res.dbar.push(f.p);
  // (info, not a hard check) the ghost over the ball on ANY frame (audit dec4d: step-over .6-1.0): share of the ball's disc, any depth, x how solid
  //  i (dec4q item 1b) after the take-away (the move's last contact) the ball's screen disc never overlaps a ghost drawn at > 10 %
  //    (any depth, any sample of the disc); the info numbers: the drawn ghost over the ball on ANY frame (unweighted / x weight)
  // (nutmeg2) a GHOST_STAY move (the defender IS the move: drawn dark, the ball rolls to, between and past his feet): d counts only a
  //  ghost drawn IN FRONT of the ball / boot (a ball drawn over his legs reads), and i / i2 are replaced by ba (the ball >= 60 %
  //  visible on every frame with the ghost in front weighted by how solid it is drawn, except its short BALL_ALL window)
  const gStay=!!C.GHOST_STAY[type],bZ=gStay?ndcZ(f.ball,cam):0;
  if(gp){let r2=0;for(const [sx,sy] of SUN){const g=gz(bq.x+sx*br,bq.y+sy*br);if(isFinite(g)&&(!gStay||g<bZ))r2++;}const rv=r2/SUN.length,v=rv*gW;res.gAll=Math.max(res.gAll??0,v);if(rv>.1)(res.gRaw??=[]).push(f.p);if(v>.1)(res.gAllF??=[]).push(f.p);
   if(r2&&gW>.1)(res.gSolid??=[]).push(`${f.p.toFixed(2)}:${(rv*100).toFixed(0)}/${(gW*100).toFixed(0)}`);
   //  i2 (dec4q) and on ANY frame (outside cut .32-.38 before the cut): never more than 3 % of the ball's disc over a ghost drawn > 10 %
   if(rv>.03&&gW>.1&&!gStay)res.i2.push(`${f.p.toFixed(3)}(${(rv*100).toFixed(0)}% of the ball, ghost ${(gW*100).toFixed(0)}%)`);
   if(r2&&gW>.1&&!gStay&&f.p>clip.spec.contacts[clip.spec.contacts.length-1].p+1e-9)res.i.push(`${f.p.toFixed(3)}(${(rv*100).toFixed(0)}% of the ball, ghost ${(gW*100).toFixed(0)}%)`);}
  if(f.p>=owA-1e-9&&f.p<=owB+1e-9){
   // ow: the nearest drawn part along each ray through the ball's disc (body, head, both legs + boots, both arms); an arm / hand counts
   const nm=['body','head','left thigh','left shin','left boot','right thigh','right shin','right boot'],
    all=[[[J['player-pelvis'].clone().add(new V(0,.05,0)),J['player-head'],.22],'body'],[[headC,.17],'head'],...['left','right'].flatMap(s=>[[[J[s+'-hip'],J[s+'-knee'],.085],s+' thigh'],[[J[s+'-knee'],J[s+'-ankle'],.065],s+' shin'],[[boot(s+'-ankle'),.075],s+' boot']]),
     ...['left','right'].flatMap(s=>[[[J[s+'-shoulder'],J[s+'-elbow'],.055],s+' arm'],[[J[s+'-elbow'],J[s+'-hand'],.048],s+' arm'],[[J[s+'-hand'],.05],s+' arm']])];
   const ray=new T.Raycaster();let cov=0,nn=0;const by={};
   for(const [sx,sy] of SUN){const X=bq.x+sx*br,Y=bq.y+sy*br;ray.setFromCamera(new T.Vector2(X/Wd*2-1,1-Y/Ht*2),cam);const o=ray.ray.origin,d=ray.ray.direction,tb=rs(o,d,f.ball,R);if(!isFinite(tb))continue;nn++;
    let best=Infinity,who='';for(const [c,n2] of all){const h=hit(o,d,[c]);if(h<best){best=h;who=n2;}}if(best<tb&&who.endsWith(' arm')){cov++;by[who]=(by[who]??0)+1;}}
   const ov=nn?cov/nn:0;if(ov>res.owMax){res.owMax=ov;res.owP=f.p;}
   if(ov>.05)res.ow.push(`${f.p.toFixed(3)}(${(ov*100).toFixed(0)}%: ${Object.entries(by).map(([k,v])=>`${k} ${(v/nn*100).toFixed(0)}`).join('/')})`);
   // hh: the kicking side's hand vs its hip joint (m, + = above)
   const ks=kickAt(f.p),dh=J[ks+'-hand'].y-J[ks+'-hip'].y;if(dh<res.hhMin){res.hhMin=dh;res.hhP=f.p;}if(dh<0)res.hh.push(`${f.p.toFixed(3)}(${(dh*100).toFixed(0)} cm)`);
   //    the screen gap between either forearm + hand (r .05) and the ball's disc, in ball radii (reported: the 'hand on the ball' read)
   for(const hs of ['left','right'])for(let u=0;u<=1.001;u+=.25){const c=J[hs+'-elbow'].clone().lerp(J[hs+'-hand'],u),q=px(c),gs=(Math.hypot(q.x-bq.x,q.y-bq.y)-rpx(c,.05)-br)/br;if(gs<res.hsMin){res.hsMin=gs;res.hsP=f.p;}}
   //    the kicking side's hand + the hand half of its forearm vs that leg below the top quarter of the thigh, on screen (px gap between
   //    the discs; < 0 = drawn across the leg). The elbow beside the hip / shorts is not counted: from above any arm is there
   {const legPts=[];for(let u=0;u<=1.001;u+=.125){const a=J[ks+'-hip'].clone().lerp(J[ks+'-knee'],u),b=J[ks+'-knee'].clone().lerp(J[ks+'-ankle'],u);if(u>=.25)legPts.push([a,.085]);legPts.push([b,.065]);}
    const LP=legPts.map(([c,r])=>[px(c),rpx(c,r)]);for(let u=.5;u<=1.001;u+=.25){const c=J[ks+'-elbow'].clone().lerp(J[ks+'-hand'],u),q=px(c),rq=rpx(c,u>.99?.05:.048);
     for(const [lq,lr] of LP){const g=Math.hypot(q.x-lq.x,q.y-lq.y)-rq-lr;if(g<res.hlMin){res.hlMin=g;res.hlP=f.p;res.hlW=`arm u ${u.toFixed(2)} leg ${LP.findIndex(x=>x[0]===lq)}`;}if(f.p<=hlB+1e-9&&g<res.hlG){res.hlG=g;res.hlGP=f.p;}if(process.env.HL)res.hlF[f.p.toFixed(3)]=Math.min(res.hlF[f.p.toFixed(3)]??1e9,g);}}}
   //    and either hand's surface (r .05) >= 0.15 m from the ball's surface (3D)
   for(const hs of ['left','right']){const g3=J[hs+'-hand'].distanceTo(f.ball)-R-.05;if(g3<res.hbMin){res.hbMin=g3;res.hbP=f.p;}if(g3<.15)res.hb.push(`${f.p.toFixed(3)}(${hs} ${(g3*100).toFixed(0)} cm)`);}}
  // al (dec4t, audit dec4g: the outside cut's forearm lay across the lifted thigh p .50-.80, pink on pink = an extra bent leg) on EVERY
  //    frame (lead-in, move, run-out, hold): each forearm + hand (capsule r .048, hand disc r .05) and each leg (thigh r .085, shin r .065,
  //    boot r .075) projected as screen capsules; the share of the forearm + hand's screen area inside any leg's silhouette <= 5 %, except
  //    while that hand is above its own hip joint's screen height (a running arm swing passing the hip); and from p .45 to .85 the
  //    screen gap between each forearm + hand and either thigh >= 0.25 forearm widths (no exception). Gated on the frames the move's
  //    own arm keys fully drive (skillArmWeight = 1 on that arm); where the rig's run gait drives it or is blended in (lead-in, the
  //    0.15 s hand-over after p 1, run-out, hold: the 'normal running arm swing', the game's gait, not library code) it is measured and REPORTED as 'gait'
  {const sd=(P,A,B)=>{const dx=B.x-A.x,dy=B.y-A.y,L2=dx*dx+dy*dy,u=L2>1e-9?Math.max(0,Math.min(1,((P.x-A.x)*dx+(P.y-A.y)*dy)/L2)):0;return Math.hypot(P.x-A.x-u*dx,P.y-A.y-u*dy);};
   const legs=['left','right'].flatMap(s=>{const h=J[s+'-hip'],k=J[s+'-knee'],a=J[s+'-ankle'],b=boot(s+'-ankle');return [[px(h),px(k),rpx(h.clone().lerp(k,.5),.085),s+' thigh'],[px(k),px(a),rpx(k.clone().lerp(a,.5),.065),s+' shin'],[px(b),px(b),rpx(b,.075),s+' boot']];});
   for(const as of ['left','right']){const E=px(J[as+'-elbow']),H=px(J[as+'-hand']),rf=rpx(J[as+'-elbow'].clone().lerp(J[as+'-hand'],.5),.048),rh=rpx(J[as+'-hand'],.05),st=rf/5;
    let n=0,inn=0;const x0=Math.min(E.x-rf,H.x-rh),x1=Math.max(E.x+rf,H.x+rh),y0=Math.min(E.y-rf,H.y-rh),y1=Math.max(E.y+rf,H.y+rh);
    for(let X=x0;X<=x1;X+=st)for(let Y=y0;Y<=y1;Y+=st){const P={x:X,y:Y};if(sd(P,E,H)>rf&&Math.hypot(X-H.x,Y-H.y)>rh)continue;n++;if(legs.some(([A,B,r])=>sd(P,A,B)<=r))inn++;}
    const ov=n?inn/n:0,up=H.y<px(J[as+'-hip']).y,role=as===kickAt(f.p)?'ball-side':'free',gait=!AL_GATED.has(type)&&S.skillArmWeight(type,as===(side<0?'left':'right')?'s':'o',f.p)<.999;
    if(gait){if(!up&&ov>(res.agMax??0)){res.agMax=ov;res.agP=f.p;}if(!up&&ov>.05)res.agN=(res.agN??0)+1;}
    else{if(!up&&ov>res.alMax){res.alMax=ov;res.alP=f.p;res.alS=`${role} ${as}`;}if(!up&&ov>.05)res.al.push(`${f.p.toFixed(3)}(${role} ${(ov*100).toFixed(0)}%)`);}
    // (dec4u) a gated move, EVERY frame (lead-in, move, hand-over, run-out, the held clip end): the screen gap between each forearm +
    // hand and any leg capsule (thigh, shin, boot) >= 0.25 forearm widths
    if(AL_GATED.has(type)){let g=Infinity,who='';for(const [A,B,r,nm] of legs)for(let u=0;u<=1.001;u+=.1){const P={x:E.x+(H.x-E.x)*u,y:E.y+(H.y-E.y)*u},gg=(sd(P,A,B)-r-(u>.99?Math.max(rf,rh):rf))/(2*rf);if(gg<g){g=gg;who=nm;}}
     if(g<(res.awMin??Infinity)){res.awMin=g;res.awP=f.p;res.awS=`${role} ${as} / ${who}`;}if(g<.25)(res.aw??=[]).push(`${f.p.toFixed(3)}(${role} ${g.toFixed(2)} ${who})`);if(process.env.AL)res.alRows.push(`${f.p.toFixed(3)} ${role} AW ${g.toFixed(2)} (${who})`);}
    if(f.p>=.45-1e-9&&f.p<=.85+1e-9){let g=Infinity,who='';for(const [A,B,r,nm] of legs){if(!nm.endsWith('thigh'))continue;for(let u=0;u<=1.001;u+=.1){const P={x:E.x+(H.x-E.x)*u,y:E.y+(H.y-E.y)*u},gg=(sd(P,A,B)-r-(u>.99?Math.max(rf,rh):rf))/(2*rf);if(gg<g){g=gg;who=nm;}}}
     if(g<res.acMin){res.acMin=g;res.acP=f.p;res.acS=`${role} ${as} / ${who}`;}if(process.env.AL)res.alRows.push(`${f.p.toFixed(3)} ${role} ov ${(ov*100).toFixed(0)}%${up?' (hand above hip)':''} clear ${g.toFixed(2)} (${who})`);}
    if(process.env.ALG&&Math.abs(f.p-Number(process.env.ALG))<.009){const d=v=>cam.position.distanceTo(v).toFixed(2),pp=n=>{const q=px(J[n]);return `${n} ${q.x.toFixed(0)},${q.y.toFixed(0)} d${d(J[n])}`};res.alRows.push(`GEO ${f.p.toFixed(3)} ${as}: `+[as+'-shoulder',as+'-elbow',as+'-hand','left-hip','left-knee','left-ankle','right-hip','right-knee','right-ankle','player-pelvis'].map(pp).join(' | ')+` rf ${rf.toFixed(1)}`);}
    else if(process.env.AL)res.alRows.push(`${f.p.toFixed(3)} ${role} ov ${(ov*100).toFixed(0)}%${up?' (hand above hip)':''} hand-hip ${(px(J[as+'-hip']).y-H.y).toFixed(0)} px`);}}
  // ba: see below (ONE implementation since moves-next; was b3c's BALL_ALL block here)
  const t=nearT(f),hgt=(y1-y0)/Ht;
  // cv (scissors-dec5, audit dec5a: "the circle is small and low; the ball hides the boot for ~4 frames") a move that teaches a foot
  //    CIRCLING the ball (CIRCLE[type] = the progress window, the ACTIVE boot): on every frame of the window the circling boot >= 70 %
  //    visible (its camera-facing side vs the other leg, the body, the arms, the ball and a drawn ghost in front), the same samples as c
  if(CIRCLE[type]&&f.p>=CIRCLE[type][0]-1e-9&&f.p<=CIRCLE[type][1]+1e-9){const ank=side<0?'left-ankle':'right-ankle',own=ank.split('-')[0],bc=boot(ank),toCam=cam.position.clone().sub(bc).normalize();
   const others=[[J['player-pelvis'].clone().add(new V(0,.05,0)),J['player-head'],.22],[headC,.17],...[own==='left'?'right':'left'].flatMap(s=>[[J[s+'-hip'],J[s+'-knee'],.085],[J[s+'-knee'],J[s+'-ankle'],.065],[boot(s+'-ankle'),.075]])];
   const arms=['left','right'].flatMap(s=>[[J[s+'-shoulder'],J[s+'-elbow'],.055],[J[s+'-elbow'],J[s+'-hand'],.048],[J[s+'-hand'],.05]]);
   const u=new V().crossVectors(toCam,new V(0,1,0)).normalize(),w=new V().crossVectors(u,toCam);let bv=0,N=0;
   for(const [sx,sy] of SUN.slice(0,40)){const pt=bc.clone().addScaledVector(u,sx*.07).addScaledVector(w,sy*.06).addScaledVector(toCam,.05),d=pt.clone().sub(cam.position),L=d.length();d.normalize();N++;
    const q=px(pt);if(q.y>barTop)continue;const g=gz(q.x,q.y);if(Math.min(hit(cam.position,d,others),hit(cam.position,d,arms),rs(cam.position,d,f.ball,R))<L-.01)continue;bv+=g<ndcZ(pt,cam)?1-gW:1;}
   const v=bv/N;(res.cvAll??=[]).push(v);if(v<.7)(res.cv??=[]).push(`${f.p.toFixed(3)}(${(v*100).toFixed(0)}%)`);}
  // gp (fix-dec5, audit dec5d A: the fake shot's downswing boot came down OVER the ball, sole showing, and stopped ON its outline:
  //    "foot on the ball, then push it sideways") a move in GAP_STOP: from the top of the backswing to the cut contact, the drawn boot
  //    of the kicking leg (BOOT_ELLIPSOID in the ankle frame, 160 surface points projected) vs the ball's screen disc: overlap 0 px on
  //    every frame except within GAP_STOP.near s of the real contact; and >= GAP_STOP.minS s of the move (>= 4 frames at 0.25x) with a
  //    visible gap >= GAP_STOP.px px (390 stage) between the downswing's stop and the contact
  if(GAP_STOP[type]){const G_=GAP_STOP[type];if(f.p>=G_.top-1e-9&&f.p<=G_.contact+1e-9){const kn=kickAt(G_.contact)+'-ankle',M=f.am[kn];let gmin=Infinity;
   for(let i=0;i<16;i++)for(let k=1;k<10;k++){const th=i/16*2*Math.PI,ph=k/10*Math.PI,lp=new V(BOOT_E.rx*Math.sin(ph)*Math.cos(th),BOOT_E.cy+BOOT_E.ry*Math.cos(ph),BOOT_E.cz+BOOT_E.rz*Math.sin(ph)*Math.sin(th)).applyMatrix4(M),q=px(lp);gmin=Math.min(gmin,Math.hypot(q.x-bq.x,q.y-bq.y)-br);}
   const sc=STAGES[390][0]/Wd,gpx=gmin*sc,near=Math.abs(f.p-G_.contact)*clip.spec.seconds<=G_.near+1e-9;(res.gpAll??=[]).push([f.p,gpx]);
   if(gpx<0&&!near)(res.gp??=[]).push(`${f.p.toFixed(3)}(${gpx.toFixed(0)} px)`);if(f.p>=G_.stop-1e-9&&f.p<G_.contact-1e-9&&gpx>=G_.px)res.gpN=(res.gpN??0)+1;
   if(process.env.GP){const bc=new V(0,BOOT_E.cy,BOOT_E.cz).applyMatrix4(M).sub(f.ball);res.alRows.push(`GP ${f.p.toFixed(3)} boot-ball ${gpx.toFixed(1)} px${near?' (contact)':''} | boot centre - ball (m) x ${bc.x.toFixed(3)} y ${bc.y.toFixed(3)} z ${bc.z.toFixed(3)} | cam ${cam.position.clone().sub(f.ball).toArray().map(v=>v.toFixed(2)).join(',')}`);}}}
  // gs (fix-dec5, audit dec5d B: the nutmeg's near arm ended INSIDE the defender's body p .43-.66, a punch / shove, and the two figures
  //    merged on screen) a GHOST_STAY move, on every frame the ghost is drawn (> 10 %): the attacker's silhouette (body, head, legs,
  //    boots, arms as capsules) vs the DRAWN ghost's silhouette, on a 1 px grid of the stage: overlap 0 px, min gap >= GS_MIN px (390
  //    stage); arms: within 1 m of the ghost (hips to its centre, on the grass) no arm segment points within 25 deg of the direction to
  //    the ghost's torso
  if(gStay&&gp&&gW>.1){const caps=[[J['player-pelvis'].clone().add(new V(0,.05,0)),J['player-head'],.22],[headC,headC,.17],...['left','right'].flatMap(s=>[[J[s+'-hip'],J[s+'-knee'],.085],[J[s+'-knee'],J[s+'-ankle'],.065],[boot(s+'-ankle'),boot(s+'-ankle'),.09],[J[s+'-shoulder'],J[s+'-elbow'],.055],[J[s+'-elbow'],J[s+'-hand'],.048],[J[s+'-hand'],J[s+'-hand'],.06]])];
   const sd=(X,Y,A,B)=>{const dx=B.x-A.x,dy=B.y-A.y,L2=dx*dx+dy*dy,u=L2>1e-9?Math.max(0,Math.min(1,((X-A.x)*dx+(Y-A.y)*dy)/L2)):0;return Math.hypot(X-A.x-u*dx,Y-A.y-u*dy);};
   const PC=caps.map(([a,b,r])=>{const A=px(a),B2=px(b),rr=rpx(a.clone().lerp(b,.5),r);return [A,B2,rr];});let ax0=1e9,ax1=-1e9,ay0=1e9,ay1=-1e9;for(const [A,B2,rr] of PC){ax0=Math.min(ax0,A.x-rr,B2.x-rr);ax1=Math.max(ax1,A.x+rr,B2.x+rr);ay0=Math.min(ay0,A.y-rr,B2.y-rr);ay1=Math.max(ay1,A.y+rr,B2.y+rr);}
   const inA=(X,Y)=>{for(const [A,B2,rr] of PC)if(sd(X,Y,A,B2)<=rr)return true;return false;};
   // the attacker's outline points (1 px grid in his box) and the ghost's triangles: overlap = his pixels inside the ghost; gap = nearest ghost pixel
   const aEdge=[];let ov=0;for(let Y=Math.floor(ay0);Y<=ay1;Y++)for(let X=Math.floor(ax0);X<=ax1;X++){if(!inA(X,Y))continue;if(isFinite(gz(X,Y))){ov++;if(process.env.GS){const k=PC.findIndex(([A,B2,rr])=>sd(X,Y,A,B2)<=rr);(res._gsBy??={})[k]=(res._gsBy[k]??0)+1;}}if(!inA(X-1,Y)||!inA(X+1,Y)||!inA(X,Y-1)||!inA(X,Y+1))aEdge.push(X,Y);}
   let gmin=Infinity;if(!ov){const R0=40;for(let i=0;i<aEdge.length;i+=2){const X=aEdge[i],Y=aEdge[i+1];if(X<gp.gx0-R0||X>gp.gx1+R0||Y<gp.gy0-R0||Y>gp.ymax+R0)continue;
     for(let rr=1;rr<=Math.min(R0,gmin);rr++){let hitG=false;for(let a=0;a<16&&!hitG;a++){const an=a/16*2*Math.PI;if(isFinite(gz(X+rr*Math.cos(an),Y+rr*Math.sin(an))))hitG=true;}if(hitG){gmin=Math.min(gmin,rr);break;}}}}
   const sc=STAGES[390][0]/Wd,gsv=ov?-ov:gmin*sc;if(gsv<(res.gsMin??Infinity)){res.gsMin=gsv;res.gsP=f.p;}if(ov)(res.gs??=[]).push(`${f.p.toFixed(3)}(${ov} px over)`);else if(gmin*sc<GS_MIN)(res.gs??=[]).push(`${f.p.toFixed(3)}(gap ${(gmin*sc).toFixed(0)} px)`);
   const gc=new V(f.d.x,.75,f.d.z),hd=Math.hypot(J['player-pelvis'].x-f.d.x,J['player-pelvis'].z-f.d.z);if(hd<=1){for(const s of ['left','right'])for(const [a,b] of [[s+'-shoulder',s+'-elbow'],[s+'-elbow',s+'-hand']]){const v=J[b].clone().sub(J[a]).normalize(),w=gc.clone().sub(J[a]).normalize(),ang=Math.acos(Math.max(-1,Math.min(1,v.dot(w))))*180/Math.PI;
    if(ang<(res.gaMin??Infinity)){res.gaMin=ang;res.gaP=f.p;res.gaS=a.replace('-shoulder',' upper arm').replace('-elbow',' forearm');}if(ang<25)(res.ga??=[]).push(`${f.p.toFixed(3)}(${a} ${ang.toFixed(0)} deg)`);}}
   if(process.env.GSDUMP){const tri=[];for(let t2=0;t2<GN/3;t2+=1){const a=t2*9;tri.push([gScr[a],gScr[a+1],gScr[a+3],gScr[a+4],gScr[a+6],gScr[a+7]].map(v=>Math.round(v)));}(res._dump??=[]).push({p:f.p,ov,gap:gmin*sc,W:Wd,H:Ht,caps:PC.map(([A,B2,rr])=>[A.x,A.y,B2.x,B2.y,rr].map(v=>+v.toFixed(1))),ball:[bq.x,bq.y,br],tri});}
   if(process.env.GS){const NMg=['body','head','Lthigh','Lshin','Lboot','Lupper','Lfore','Lhand','Rthigh','Rshin','Rboot','Rupper','Rfore','Rhand'],byT=Object.entries(res._gsBy??{}).map(([k,v])=>NMg[k]+':'+v).join(' ');res._gsBy={};res.alRows.push(`GS ${f.p.toFixed(3)} ${ov?ov+' px OVER ['+byT+']':'gap '+(gmin*sc).toFixed(1)+' px'} ghost w ${gW.toFixed(2)} hips-ghost ${hd.toFixed(2)} m`);}}
  if(t){const body=[[J['player-pelvis'].clone().add(new V(0,.05,0)),J['player-head'],.22],[headC,.17],...['left','right'].flatMap(s=>[[J[s+'-hip'],J[s+'-knee'],.085],[J[s+'-knee'],J[s+'-ankle'],.065],[boot(s+'-ankle'),.075]])];
   const arms=['left','right'].flatMap(s=>[[J[s+'-shoulder'],J[s+'-elbow'],.055],[J[s+'-elbow'],J[s+'-hand'],.048],[J[s+'-hand'],.05]]);
   const ray=new T.Raycaster();let vis=0,gOv=0,n=0;
   for(const [sx,sy] of SUN){const X=bq.x+sx*br,Y=bq.y+sy*br;ray.setFromCamera(new T.Vector2(X/Wd*2-1,1-Y/Ht*2),cam);const o=ray.ray.origin,d=ray.ray.direction,tb=rs(o,d,f.ball,R);if(!isFinite(tb))continue;n++;
    const bl=hit(o,d,body)<tb||hit(o,d,arms)<tb||Y>barTop,g=gz(X,Y),gh=isFinite(g);vis+=bl?0:(gh&&g<ndcZ(o.clone().addScaledVector(d,tb),cam)?1-gW:1);gOv+=gh&&(!gStay||g<ndcZ(o.clone().addScaledVector(d,tb),cam))?gW:0;}
   const ballV=n?vis/n:0,ballG=n?gOv/n:0;
    //  o (dec4r item 2, audit dec4e: "the arm lies across the top of the ball at the cut") at the touches (+-3 frames) no part of the
    //    bean that is not a leg (arms, hands, head, body) covers the ball's screen disc (drawn in front of it) by > 5 %. Legs are
    //    reported, not gated ('leg' = the touching leg's thigh + shin, 'other' = the other leg): from any camera above the ball the
    //    touching shin lies over an outside / inside-foot touch and the standing leg is beside it (9-27 % on all five moves, incl. the
    //    three the auditor passed on the right foot), which reads as the feet playing the ball, not as a hand on it
    {const own=t.ank.split('-')[0],bootI=own==='left'?4:7,shinI=bootI-1,names=['body','head','left thigh','left shin','left boot','right thigh','right shin','right boot'];
     const parts=[...body.map((b,i)=>[names[i],b]).filter((_,i)=>i!==bootI),...arms.map((a,i)=>[(i<3?'left':'right')+' arm',a])];let cov=0,nn=0;const by={};
     for(const [sx,sy] of SUN){const X=bq.x+sx*br,Y=bq.y+sy*br;ray.setFromCamera(new T.Vector2(X/Wd*2-1,1-Y/Ht*2),cam);const o=ray.ray.origin,d=ray.ray.direction,tb=rs(o,d,f.ball,R);if(!isFinite(tb))continue;nn++;
      let best=Infinity,who='';for(const [nm,c] of parts){const h=hit(o,d,[c]);if(h<best){best=h;who=nm;}}if(best<tb){by[who]=(by[who]??0)+1;if(who==='body'||who==='head'||who.endsWith(' arm'))cov++;}}
     const legN=(by[own+' thigh']??0)+(by[own+' shin']??0),oth=own==='left'?'right':'left',othN=(by[oth+' thigh']??0)+(by[oth+' shin']??0)+(by[oth+' boot']??0);res.othMax=Math.max(res.othMax??0,nn?othN/nn:0);res.legMax=Math.max(res.legMax??0,nn?legN/nn:0);const ov=nn?cov/nn:0;if(ov>res.oMax){res.oMax=ov;res.oPart=Object.entries(by).filter(([k])=>k==='body'||k==='head'||k.endsWith(' arm')).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k} ${(v/nn*100).toFixed(0)}`).join('/');res.oP=f.p;}
     if(ov>.05)res.o.push(`${f.p.toFixed(3)}(${(ov*100).toFixed(0)}%: ${Object.entries(by).filter(([k])=>k==='body'||k==='head'||k.endsWith(' arm')).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k} ${(v/nn*100).toFixed(0)}`).join('/')})`);}
   // the touching boot: samples on its camera-facing side vs the other leg, the body, the arms, the ball (and the ghost in front)
   const bc=boot(t.ank),toCam=cam.position.clone().sub(bc).normalize(),own=t.ank.split('-')[0],others=body.filter((_,i)=>!(i>=2&&((own==='left'&&i>=2&&i<=4)||(own==='right'&&i>=5&&i<=7))));
   const u=new V().crossVectors(toCam,new V(0,1,0)).normalize(),w=new V().crossVectors(u,toCam);let bv=0,bg=0,N=0;
   for(const [sx,sy] of SUN.slice(0,40)){const pt=bc.clone().addScaledVector(u,sx*.07).addScaledVector(w,sy*.06).addScaledVector(toCam,.05),d=pt.clone().sub(cam.position),L=d.length();d.normalize();N++;
    const q=px(pt);if(q.y>barTop)continue;const g=gz(q.x,q.y);bg+=isFinite(g)&&(!gStay||g<ndcZ(pt,cam))?gW:0;if(Math.min(hit(cam.position,d,others),hit(cam.position,d,arms),rs(cam.position,d,f.ball,R))<L-.01)continue;bv+=g<ndcZ(pt,cam)?1-gW:1;}
   const bootV=bv/N,bootG=bg/N;res.bootV.push(bootV);res.ballV.push(ballV);(res.ballT??={})[t.p]=Math.min(res.ballT[t.p]??1,ballV);(res.bootT??={})[t.p]=Math.min(res.bootT[t.p]??1,bootV);res.ghostOv.push(Math.max(ballG,bootG));
   if(bootV<.7||ballV<.7)res.c.push(`${f.p.toFixed(3)}(boot ${(bootV*100).toFixed(0)} ball ${(ballV*100).toFixed(0)})`);
   if(Math.max(ballG,bootG)>.1)res.d.push(`${f.p.toFixed(3)}(${(Math.max(ballG,bootG)*100).toFixed(0)}%)`);
   if(Math.abs(t.p-f.p)<=.5*clip.q+1e-9||!res.hgtT.some(h=>h.t===t.p)){const k=res.hgtT.findIndex(h=>h.t===t.p);const e={t:t.p,h:hgt,dp:Math.abs(t.p-f.p)};if(k<0)res.hgtT.push(e);else if(e.dp<res.hgtT[k].dp)res.hgtT[k]=e;}}
  // (ba, batch3a Dec 5: the fake shot's run-up showed a bean jogging toward NOTHING, the ball behind his body p 0-.17, and c only
  //    looks at the touches) on EVERY frame of the clip: the share of the ball's disc not behind the bean (body, head, legs, boots,
  //    arms; the same rays as c), the ghost (x how solid it is drawn) or the stage edges / bar. Gated >= 60 % on BALL_ALL (with its window); reported for all
  {const bb=[[J['player-pelvis'].clone().add(new V(0,.05,0)),J['player-head'],.22],[headC,.17],...['left','right'].flatMap(s=>[[J[s+'-hip'],J[s+'-knee'],.085],[J[s+'-knee'],J[s+'-ankle'],.065],[boot(s+'-ankle'),.075]]),
    ...['left','right'].flatMap(s=>[[J[s+'-shoulder'],J[s+'-elbow'],.055],[J[s+'-elbow'],J[s+'-hand'],.048],[J[s+'-hand'],.05]])];
   const ray=new T.Raycaster();let vis=0,n=0;
   for(const [sx,sy] of SUN){const X=bq.x+sx*br,Y=bq.y+sy*br;ray.setFromCamera(new T.Vector2(X/Wd*2-1,1-Y/Ht*2),cam);const o=ray.ray.origin,d=ray.ray.direction,tb=rs(o,d,f.ball,R);if(!isFinite(tb))continue;n++;
    if(process.env.BAWHO&&Math.abs(f.p-Number(process.env.BAWHO))<.006){const nm=['body','head','L thigh','L shin','L boot','R thigh','R shin','R boot','L upper','L fore','L hand','R upper','R fore','R hand'];const w=bb.map((c,i)=>[hit(o,d,[c]),nm[i]]).filter(x=>x[0]<tb).map(x=>x[1]);if(w.length)(res.baWho??={})[w.join('+')]=((res.baWho??{})[w.join('+')]??0)+1;}
    if(hit(o,d,bb)<tb||Y>barTop||Y<0||X<0||X>Wd)continue;const g=gz(X,Y);vis+=isFinite(g)&&g<ndcZ(o.clone().addScaledVector(d,tb),cam)?1-gW:1;}
   const v=n?vis/n:0;if(v<(res.baMin??Infinity)){res.baMin=v;res.baP=f.p;}if(v<.6){const W_=BALL_ALL.get(type);if(W_&&f.p>=W_[0]-1e-9&&f.p<=W_[1]+1e-9)(res.baw??=[]).push(f.p);else(res.ba??=[]).push(`${f.p.toFixed(3)}(${(v*100).toFixed(0)}%)`);}}
  // (g) the knock across the body = the ball's sideways (start-frame x) travel between the touches; its share that the camera
  // shows (screen length / the length it would have square-on at that depth): 1 = straight across the screen, 0 = into it
  if(f.p>=clip.spec.contacts[0].p-1e-9&&!res.acrossA)res.acrossA={w:f.ball.clone(),cam:cam.clone()};
  if(f.p>=clip.spec.contacts[clip.spec.contacts.length-1].p-1e-9&&!res.acrossB){const A=res.acrossA.w,dx=f.ball.x-A.x,c2=res.acrossA.cam,q1=A.clone().project(c2),q2=A.clone().add(new V(dx,0,0)).project(c2),sq=Math.abs(dx)*(Ht/2)/(tv*c2.position.distanceTo(A));
   res.acrossB=Math.abs(dx)<.05?1:Math.hypot((q2.x-q1.x)*Wd/2,(q2.y-q1.y)*Ht/2)/Math.max(1e-6,sq);}
  if(wantRows)rows.push(`p ${f.p.toFixed(3)} head ${y0.toFixed(0)} boots ${y1.toFixed(0)} x ${x0.toFixed(0)}-${x1.toFixed(0)} bar ${barTop} | marg ${(marg*100).toFixed(1)}% | ball ${bq.x.toFixed(0)},${bq.y.toFixed(0)} r${br.toFixed(0)} | bean ${(hgt*100).toFixed(0)}% | ghost w ${gW.toFixed(2)}${process.env.GROWS&&gp?` box x ${gp.gx0.toFixed(0)}-${gp.gx1.toFixed(0)} y ${gp.gy0.toFixed(0)}-${gp.ymax.toFixed(0)} fade ${fade.toFixed(2)} out ${gOut.toFixed(2)}`:''}${t?' | TOUCH':''}`);
 });
 const across=typeof res.acrossB==='number'&&clip.spec.contacts.length>1?Math.min(1,res.acrossB):1;
 for(const h of res.hgtT)if(h.h<.45)res.e.push(`${h.t.toFixed(3)}(${(h.h*100).toFixed(0)}%)`);
 const L=clip.frames[clip.frames.length-1],gap=Math.hypot(L.ball.x-L.root.x,L.ball.z-L.root.z);res.f=gap;
 const fails=[BALL_ALL.has(type)&&res.ba?.length&&`ba: ball < 60 % visible on ${res.ba.length} frames outside the occlusion window: ${res.ba.slice(0,6).join(' ')}`,BALL_ALL.has(type)&&(BALL_ALL.get(type)[1]-BALL_ALL.get(type)[0])*clip.spec.seconds>.25+1e-9&&`ba: occlusion window longer than 0.25 s`,res.a.length&&`a: bean margin < 4 % on ${res.a.length} frames (${res.a[0].toFixed(2)}..${res.a[res.a.length-1].toFixed(2)}), min ${(res.minMarg*100).toFixed(1)} %`,
  res.b.length&&`b: ball off the stage on ${res.b.length} frames (${res.b[0].toFixed(2)}..)`,res.c.length&&`c: touch frames ${res.c.slice(0,40).join(' ')}${res.c.length>4?' ...':''}`,
  res.o.length&&`o: arm / hand / head / body over the ball at a touch on ${res.o.length} frames: ${res.o.slice(0,4).join(' ')}`,res.ow.length&&`ow: arm / hand over the ball within 0.15 s of the move's touches on ${res.ow.length} frames: ${res.ow.slice(0,6).join(' ')}`,HH_GATED.has(type)&&res.hsMin<.1&&`hh: a forearm / hand within 0.1 ball radii of the ball on screen (min ${res.hsMin.toFixed(2)} @${res.hsP.toFixed(3)})`,HH_GATED.has(type)&&res.hlG<0&&`hh: the kicking side's forearm / hand drawn across the kicking leg before push-off (${res.hlG.toFixed(0)} px @${res.hlGP.toFixed(3)})`,HH_GATED.has(type)&&res.hb.length&&`hh: a hand within 0.15 m of the ball on ${res.hb.length} frames: ${res.hb.slice(0,6).join(' ')}`,AL_GATED.has(type)&&res.al.length&&`al: a forearm / hand over a leg's silhouette > 5 % (hand below its hip) on ${res.al.length} frames: ${res.al.slice(0,6).join(' ')}`,AL_GATED.has(type)&&res.acMin<.25&&`al: forearm - thigh clearance p .45-.85 ${res.acMin.toFixed(2)} forearm widths < 0.25 @${res.acP.toFixed(3)} (${res.acS})`,AL_GATED.has(type)&&res.aw?.length&&`al: forearm / hand - leg clearance (whole clip) < 0.25 forearm widths on ${res.aw.length} frames: ${res.aw.slice(0,6).join(' ')}`,HH_GATED.has(type)&&res.hh.length&&`hh: the kicking side's hand below its hip (a third leg) on ${res.hh.length} frames: ${res.hh.slice(0,6).join(' ')}`,res.d.length&&`d: ghost over ball / boot ${res.d.slice(0,4).join(' ')}`,res.dbar.length&&`d: ghost under the control bar on ${res.dbar.length} frames (${res.dbar[0].toFixed(2)}..)`,
  res.e.length&&`e: bean < 45 % of the stage at ${res.e.join(' ')}`,res.gp?.length&&`gp: the kicking boot over the ball's outline before the contact on ${res.gp.length} frames: ${res.gp.slice(0,8).join(' ')}`,GAP_STOP[type]&&(res.gpN??0)*SIM_DT<GAP_STOP[type].minS-1e-9&&`gp: a visible gap >= ${GAP_STOP[type].px} px at the stop on ${res.gpN??0} frames (${(((res.gpN??0)*SIM_DT)*1000).toFixed(0)} ms of the move < ${GAP_STOP[type].minS*1000} ms)`,res.gs?.length&&`gs: the attacker over / too close to the drawn defender on ${res.gs.length} frames: ${res.gs.slice(0,8).join(' ')}`,res.ga?.length&&`gs: an arm pointing at the defender (< 25 deg, within 1 m) on ${res.ga.length} frames: ${res.ga.slice(0,6).join(' ')}`,res.cv?.length&&`cv: the circling boot < 70 % visible on ${res.cv.length} of ${res.cvAll.length} circle frames: ${res.cv.slice(0,8).join(' ')}`,res.i2.length&&`i2: the ball's disc over a ghost drawn > 10 % on ${res.i2.length} frames: ${res.i2.slice(0,4).join(' ')}`,res.i.length&&`i: the ball's disc over a ghost drawn > 10 % after the take-away on ${res.i.length} frames: ${res.i.slice(0,4).join(' ')}`,gap>.6&&`f: ball ${gap.toFixed(2)} m from the hips at the last frame`,across<(ACROSS[type]??0)&&`g: the knock between the touches runs ${(across*100).toFixed(0)} % across the screen (< ${ACROSS[type]*100} %)`].filter(Boolean);
 if(process.env.GSDUMP&&res._dump)fs.writeFileSync(process.env.GSDUMP,JSON.stringify(res._dump));
 res.gpLine=GAP_STOP[type]?`   gp (gated): boot - ball outline before the contact min ${Math.min(...(res.gpAll??[[0,0]]).filter(x=>Math.abs(x[0]-GAP_STOP[type].contact)*clip.spec.seconds>GAP_STOP[type].near+1e-9).map(x=>x[1])).toFixed(1)} px, overlap on ${(res.gp??[]).length} frames; gap >= ${GAP_STOP[type].px} px at the stop on ${res.gpN??0} frames (${(((res.gpN??0)*SIM_DT)*1000).toFixed(0)} ms of the move = ${(res.gpN??0)*2} frames at 0.25x)`:'';
 res.gsLine=gStayT?`   gs (gated): attacker - drawn defender min ${res.gsMin===undefined?'-':res.gsMin<0?(-res.gsMin)+' px OVERLAP':res.gsMin.toFixed(1)+' px gap'} @${(res.gsP??0).toFixed(3)}, ${(res.gs??[]).length} bad frames; arm to the defender's torso min ${res.gaMin===undefined?'- (never within 1 m)':res.gaMin.toFixed(0)+' deg @'+res.gaP.toFixed(3)+' '+res.gaS}`:'';
 res.baLine=(res.baWho?'   BAWHO '+JSON.stringify(res.baWho)+'\n':'')+`   ba ${BALL_ALL.has(type)?'(gated)':'(reported)'}: ball visible on every frame, min ${((res.baMin??1)*100).toFixed(0)} % @${(res.baP??0).toFixed(3)}, ${(res.ba??[]).length} frames < 60 %`;
 const mn=a=>a.length?Math.min(...a):1,mxv=a=>a.length?Math.max(...a):0;
 let baTxt='';if(BALL_ALL.has(type)){const w=BALL_ALL.get(type),bw=res.baw??[],ms=bw.length?(bw[bw.length-1]-bw[0])*clip.spec.seconds*1000+1000/60:0;
  baTxt='| ba ball every frame min '+((res.baMin??1)*100).toFixed(0)+'% @'+(res.baP??0).toFixed(3)+', < 60 % in the window '+w.map(x=>x.toFixed(3)).join('-')+' on '+bw.length+' frames ('+ms.toFixed(0)+' ms at 1x'+(bw.length?' p '+bw[0].toFixed(3)+'..'+bw[bw.length-1].toFixed(3):'')+') ';}
 const line=`${type} ${side<0?'R':'L'} ${stageKey} th ${theta.toFixed(2)} ph ${phi.toFixed(2)} | margin min ${(res.minMarg*100).toFixed(1)}% |${res.cvAll?` circle boot min ${(Math.min(...res.cvAll)*100).toFixed(0)}% (${res.cvAll.filter(v=>v>=.7).length}/${res.cvAll.length} frames >= 70 %) |`:''} touch boot min ${(mn(res.bootV)*100).toFixed(0)}% (${Object.values(res.bootT??{}).map(v=>(v*100).toFixed(0)).join('/')}) ball min ${(mn(res.ballV)*100).toFixed(0)}% (${Object.values(res.ballT??{}).map(v=>(v*100).toFixed(0)).join('/')}) ghost max ${(mxv(res.ghostOv)*100).toFixed(0)}% | bean at touches ${res.hgtT.map(h=>(h.h*100).toFixed(0)).join('/')}% | end gap ${gap.toFixed(2)} m | across ${(across*100).toFixed(0)}% | ghost over ball any frame max ${((res.gAll??0)*100).toFixed(0)}% (silhouette, unweighted, > 10 % on ${(res.gRaw??[]).length} frames${res.gRaw?` ${res.gRaw[0].toFixed(2)}..${res.gRaw[res.gRaw.length-1].toFixed(2)}`:''})${res.gAllF?` (>10 %: ${res.gAllF.length} frames ${res.gAllF[0].toFixed(2)}..${res.gAllF[res.gAllF.length-1].toFixed(2)})`:''} | ghost drawn >= 50 % on ${Math.round(100*(res.gSolidN??0)/Math.max(1,res.gN??0))} % of the frames${process.env.GSOLID&&res.gSolid?` [ball on a ghost drawn > 10 %, p:ball%/ghost%: ${res.gSolid.join(' ')}]`:''} ${baTxt}| ${fails.length?'FAIL':'PASS'} | over ball at touches max ${(res.oMax*100).toFixed(0)}% (${res.oPart||'-'} @${(res.oP??0).toFixed(3)}) leg ${((res.legMax??0)*100).toFixed(0)}% other ${((res.othMax??0)*100).toFixed(0)}% | ow arm over ball +-0.15 s max ${(res.owMax*100).toFixed(0)}% @${res.owP.toFixed(3)} | hh kick-side hand - hip min ${(res.hhMin*100).toFixed(1)} cm @${res.hhP.toFixed(3)}${res.hh.length?` (below on ${res.hh.length} frames${HH_GATED.has(type)?'':', reported'})`:''} | hand - ball min ${(res.hbMin*100).toFixed(1)} cm @${res.hbP.toFixed(3)} | forearm/hand - ball on screen min ${res.hsMin.toFixed(2)} radii @${res.hsP.toFixed(3)} | kick-side forearm/hand - kicking leg on screen min ${res.hlG.toFixed(0)} px to push-off @${res.hlGP.toFixed(3)}, ${res.hlMin.toFixed(0)} px in the window @${res.hlP.toFixed(3)}${process.env.HL?' ('+res.hlW+')':''}${process.env.HL?' ['+Object.entries(res.hlF).map(([k,v])=>k+':'+v.toFixed(0)).join(' ')+']':''} | al forearm over a leg (hand below hip) max ${(res.alMax*100).toFixed(0)}% @${res.alP.toFixed(3)}${res.alS?' '+res.alS:''}${res.al.length?` (> 5 % on ${res.al.length} frames${AL_GATED.has(type)?'':', reported'})`:''}; gait frames (lead-in / run-out, reported) max ${((res.agMax??0)*100).toFixed(0)}%${res.agN?` on ${res.agN} arm-frames`:''} | forearm - thigh p .45-.85 min ${res.acMin.toFixed(2)} widths @${res.acP.toFixed(3)} (${res.acS})${!AL_GATED.has(type)&&res.acMin<.25?' reported':''}${res.awMin!==undefined?` | forearm - leg whole clip min ${res.awMin.toFixed(2)} widths @${res.awP.toFixed(3)} (${res.awS})`:''}`;
 return {fails,line,baLine:res.baLine+(res.gpLine?'\n'+res.gpLine:'')+(res.gsLine?'\n'+res.gsLine:''),rows,alRows:res.alRows,score:mn(res.bootV)+mn(res.ballV)-mxv(res.ghostOv)+Math.min(.6,mn(res.hgtT.map(h=>h.h)))+Math.min(.04,res.minMarg)*5-(res.dbar.length?1:0)-(across<(ACROSS[type]??0)?1:0)+(res.cvAll?Math.min(...res.cvAll)-(res.cv?.length?1:0):0)};}
/** (g, dec4p) a move whose teaching beat is a sideways knock must show it ACROSS the screen (croqueta: the ball between the feet) */
const ACROSS={croqueta:.6};
/** (cv, scissors-dec5) moves whose teaching beat is the ACTIVE boot circling the ball: the progress window of the circle (out past
 *  the ball, round its front, landing across); the boot is gated >= 70 % visible on every frame of it in the default view */
const CIRCLE={scissors:[.2,.43]};
/** (gp, fix-dec5) moves whose teaching beat is a swing that STOPS SHORT of the ball: top = top of the backswing, stop = the downswing's
 *  end (the check), contact = the real cut; near = s either side of the contact where the boot may meet the ball; px / minS = the
 *  visible gap at the stop (390 stage px) for >= minS s of the move (1/30 s = 4 frames at 0.25x) */
const GAP_STOP={fakeShot:{top:.35,stop:.42,contact:.5,near:1/60,px:6,minS:1/30}};
/** (gs, fix-dec5) min gap (390 stage px) between the attacker and the drawn defender of a GHOST_STAY move */
const GS_MIN=8;
const BOOT_E=load(path.join(G,'skillClearance.ts')).BOOT_ELLIPSOID;
/** (hh, dec4s) moves gated on the kicking side's hand above its hip in the touch window (the others are reported) */
const HH_GATED=new Set(['outsideCut']);
/** (al, dec4t) moves gated on 'arm reads as an arm' over the whole clip (the others are reported) */
const FIVE=['outsideCut','bodyFeint','croqueta','insideCut','stepover'];
/** (moves-next, Dec 5) ONE gated list: every finished move after the five (was BATCH2 / BATCH2R / BATCH3 / BATCH3A / BATCH3C / NUTMEG2 in the lanes):
 *  default views, both feet, both phones, the session, al (and o) gated on the whole clip. Add a finished move HERE. */
// (fix2-dec5) the nutmeg is HELD (out of the gate, hidden as on the live site): at this tip it fails gs (the two figures merge on
// screen, audit dec5d B); no version found that passes gs + ba + d + al + the motion gate together (_recovery-nov20/skill-moves/
// fix2-dec5/HANDOFF.md, nutmeg-wip/candidate-B.patch). It is still MEASURED: `node tests/skill-move-framing.cjs nutmeg -1`.
// (nutmeg2-dec6) the nutmeg is back IN the gate: restaged (attacker round the camera side, side camera that swings to the front as
// he goes round); its ba window is the frames the ball is within .25 m of the ghost's centre (p .438-.565, 0.22 s at 1x).
const GATED_NEW=['fakeShot','cruyffTurn','scissors','roulette','dragBack','nutmeg'];
const AL_GATED=new Set(['outsideCut',...GATED_NEW]);
const GATED=[...FIVE,...GATED_NEW];
/** (ba: ONE implementation, moves-next Dec 5; b3c's name, b3d's rays incl. the stage edges + BAWHO, roulette2's window) the ball's
 *  visible share on EVERY frame is measured for every move (reported: the '   ba (reported)' line); the moves in BALL_ALL are GATED
 *  >= 60 % on every frame, each with its ONE named occlusion window [p0, p1] (<= 0.25 s at 1x) where the body may turn over the ball
 *  (reported, not failed); [1, 0] = none */
// cruyffTurn (b3c), fakeShot + dragBack (batch3a/3d): no window. roulette: >= 94 % visible on every frame from its fixed side view: none.
// nutmeg: its window is the ball rolling between the defender's feet, p .438-.565 (0.22 s at 1x; nutmeg2-dec6; was .374-.4755).
const BALL_ALL=new Map([['cruyffTurn',[1,0]],['roulette',[1,0]],['fakeShot',[1,0]],['dragBack',[1,0]],['nutmeg',[.438,.565]]]);
/** (parity with the real viewer) the camera framecheck uses at progress p, for a stage w x h with bar height `bar` */
function camAt(clip,type,side,w,h,bar){const cam=C.MOVE_CAM[type],a=C.camAngles(type,cam.view,side),arc=p=>C.camArc(type,cam.view,p,side),tv=Math.tan((w/h<1.1?36:30)/2*Math.PI/180),P=F.beanPath(clip.samples,a.theta,a.phi,tv,w/h,F.safeBand(w,h,bar),12,i=>arc(clip.START+i*clip.q)),tg=new V();
 return p=>{const r=F.pathAt(P,(p-clip.START)/clip.q,tg),ar=arc(p),th=a.theta+ar[0],ph=a.phi+ar[1],sp=Math.sin(ph);return [tg.x+r*sp*Math.sin(th),tg.y+r*Math.cos(ph),tg.z+r*sp*Math.cos(th),r];};}
// ---- (dec4r item 1, audit dec4e: "LEFT FOOT, every loop: for the first ~0.1 of the clip the camera is not on the bean") SESSION:
// the viewer as a child uses it. A fresh phone viewer (init: reset, buildTrail, snapped view) plays the clip in 1/30 s ticks through
// loop restarts (hold HOLD_S, then back to the start; after 3 plays it stops and the child presses Play), with the menu's foot switch
// MID-LOOP (side(): reset, buildTrail, seek back to the same progress, the view re-set) and a speed change, exactly the sequence of
// the auditor's rec2.cjs: R 0.5x -> L 0.5x -> L 0.25x -> R 0.25x, >= 3 loops each. The camera is the viewer's OWN controller
// (moveFraming.ts camGlide / camFollow, ticked like SkillMoveViewer's tick + render). Check s: the whole bean (head top, boots,
// hands) inside the stage with >= 4 % margin (above the bar) and the ball inside, on EVERY frame, from frame 0 of every loop.
// LEGACY_CAM=1 replays the dec4q controller (aim point + radius lerped while gliding, followed only when not gliding; the foot switch
// glides): it must FAIL on the left foot (that is the blocker the auditor saw), proof the check catches it.
/** (sim) the least mean screen distance (px) between two gated moves' boot + ball paths (see the gate) */
const SIM_MIN=12;
const HOLD_S=.45,MAX_PLAYS=3;
function session(type,stageKey,legacy){
 style.setCharacterStyle('bean');const rig=createPlayer('you','home');style.setCharacterStyle(undefined);
 const spec=S.SKILL_MOVES[type],q=SIM_DT/spec.seconds,START=S.skillStart(type),END=C.clipEnd(type);
 const motion={facing:0},start={x:0,z:0,yaw:0},at={x:0,z:0},bp={x:0,y:.19,z:.34},lead={x:0,z:0,facing:0};let p=0,elapsed=0,side=-1,hold=0,plays=0,rate=.5;
 const reset=()=>{p=START;hold=0;motion.skill=undefined;motion.facing=0;motion.turnSmoothing=60;
  if(START<0){const w0=S.skillWarm(type),nw=Math.round((START-w0)/q);for(let i=0;i<nw;i++){elapsed+=SIM_DT;S.applySkill(motion,type,START-(nw-i)*q,side,start,at,bp);motion.resumePose=i===0||undefined;rig.update(at.x,at.z,SIM_DT,elapsed,false,motion);}
   motion.resumePose=undefined;S.applySkill(motion,type,START,side,start,at,bp);return;}
  S.applySkill(motion,type,0,side,start,at,bp);motion.skill=undefined;
  for(let i=0;i<WARM;i++){elapsed+=SIM_DT;if(S.skillLeadIn(type,side,start,i,WARM,SIM_DT,lead))rig.update(lead.x,lead.z,SIM_DT,elapsed,false,{facing:lead.facing,turnSmoothing:60,skill:{type,progress:0,side},resumePose:i===0||undefined});
   else rig.update(0,0,SIM_DT,elapsed,false,{facing:0,turnSmoothing:60});}};
 const snap=()=>{elapsed=0;motion.skill=undefined;motion.facing=0;rig.update(0,0,SIM_DT,0,false,{facing:0,turnSmoothing:60,resumePose:true,samplePose:{speed:0,distance:0,heading:0}});};
 const stepSim=dp=>{p=Math.min(Math.max(1,END),p+dp);const alive=S.applySkill(motion,type,p,side,start,at,bp);rig.update(at.x,at.z,dp*spec.seconds,elapsed+=dp*spec.seconds,false,motion);if(!alive&&p>=END-1e-9)motion.skill=undefined;};
 const seekTo=t=>{t=Math.max(START,Math.min(END,t));if(t<p-1e-6)reset();let g=0;while(p<t-1e-6&&g++<400)stepSim(Math.min(q,t-p));};
 let samples=[];const W=()=>{rig.root.updateMatrixWorld(true);const o={};for(const n of JN)o[n]=rig.root.getObjectByName(n).getWorldPosition(new V());return o;};
 const samp=()=>{const j=W(),o=new Float32Array(F.SAMPLE_SPHERES*4);F.writeSample(o,j['player-head'],j['left-ankle'],j['right-ankle'],j['left-hand'],j['right-hand'],bp,motion.facing??0,.19);samples.push(o);};
 const buildTrail=()=>{snap();reset();reset();samples=[];samp();let g=0;while(p<END-1e-6&&g++<900){stepSim(Math.min(q,END-p));samp();}reset();};
 const [Wd,Ht,BAR]=STAGES[stageKey],cam=new T.PerspectiveCamera(Wd/Ht<1.1?36:30,Wd/Ht,.1,60),tv=Math.tan(cam.fov/2*Math.PI/180),sf=F.safeBand(Wd,Ht,BAR),barTop=Ht-BAR-6;
 const c={theta:Math.PI/2,phi:1.08,radius:4.1,target:new V(-.03,.8,-.05),gliding:false},goal={theta:c.theta,phi:c.phi,radius:c.radius},goalT=c.target.clone();let P=null;
 const view=C.MOVE_CAM[type].view,followR=()=>F.pathAt(P,(p-START)/q,goalT);
 const setView=snapIt=>{const a=C.camAngles(type,view,side);let d=a.theta-c.theta;d=Math.atan2(Math.sin(d),Math.cos(d));goal.theta=c.theta+d;goal.phi=a.phi;
  P=F.beanPath(samples,a.theta,a.phi,tv,Wd/Ht,sf,12,i=>C.camArc(type,view,START+i*q,side));goal.radius=followR();if(snapIt){c.theta=goal.theta;c.phi=goal.phi;c.radius=goal.radius;c.target.copy(goalT);c.gliding=false;}else c.gliding=true;};
 const glide=dt=>{if(!legacy)return F.camGlide(c,goal,goalT,dt,true);if(!c.gliding)return;const k=1-Math.exp(-dt*7);c.theta+=(goal.theta-c.theta)*k;c.phi+=(goal.phi-c.phi)*k;c.radius+=(goal.radius-c.radius)*k;c.target.lerp(goalT,k);
  if(Math.abs(goal.theta-c.theta)+Math.abs(goal.phi-c.phi)+Math.abs(goal.radius-c.radius)+c.target.distanceTo(goalT)<.002){c.theta=goal.theta;c.phi=goal.phi;c.radius=goal.radius;c.target.copy(goalT);c.gliding=false;}};
 const out={frames:0,bad:[],loopStarts:[],minMarg:Infinity,seg:''};let loopIdx=0,fresh=true;
 const render=()=>{goal.radius=followR();if(legacy){if(!c.gliding){c.target.copy(goalT);c.radius=goal.radius;}}else F.camFollow(c,goal,goalT);{const ar=C.camArc(type,view,p,side);F.camPlace(c,cam.position,ar[0],ar[1]);}cam.lookAt(c.target);cam.updateMatrixWorld(true);
  const J=W(),fwd=new V(Math.sin(motion.facing??0),0,Math.cos(motion.facing??0)),boot=n=>J[n].clone().add(new V(0,-.03,0)).addScaledVector(fwd,.06);
  const px=v=>{const r=v.clone().project(cam);return {x:(r.x+1)/2*Wd,y:(1-r.y)/2*Ht};},rpx=(v,rad)=>rad*(Ht/2)/(tv*cam.position.distanceTo(v));
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const [v,rad] of [[J['player-head'].clone().add(new V(0,.12,0)),.17],[boot('left-ankle'),.09],[boot('right-ankle'),.09],[J['left-hand'],.06],[J['right-hand'],.06]]){const r=px(v),rp=rpx(v,rad);x0=Math.min(x0,r.x-rp);x1=Math.max(x1,r.x+rp);y0=Math.min(y0,r.y-rp);y1=Math.max(y1,r.y+rp);}
  const marg=Math.min(x0/Wd,(Wd-x1)/Wd,y0/Ht,(barTop-y1)/Ht),bv=new V(bp.x,bp.y,bp.z),bq=px(bv),br=rpx(bv,R),ballOut=bq.x-br<0||bq.x+br>Wd||bq.y-br<0||bq.y+br>barTop;
  out.frames++;out.minMarg=Math.min(out.minMarg,marg);if(fresh){out.loopStarts.push(`${out.seg}#${loopIdx}:${(marg*100).toFixed(1)}`);fresh=false;}
  if(marg<.04||ballOut)out.bad.push(`${out.seg} loop ${loopIdx} p ${p.toFixed(3)} marg ${(marg*100).toFixed(1)}%${ballOut?' ball out':''}`);};
 const tick=dt=>{if(p<END-1e-9)seekTo(p+dt*rate/spec.seconds);
  else{if(hold===0){plays++;hold=1e-6;}if(plays>=MAX_PLAYS){/* the viewer stopped; the child presses Play: play() seeks to the start */seekTo(START);plays=0;loopIdx++;fresh=true;}
   else{hold+=dt;if(hold>=HOLD_S){seekTo(START);loopIdx++;fresh=true;}}}
  glide(dt);render();};
 const runLoops=(n,thenTo)=>{const L0=loopIdx;let g=0;while(loopIdx<L0+n&&g++<20000)tick(1/30);if(thenTo!==undefined){g=0;while(p<thenTo&&g++<2000)tick(1/30);}};
 const footSwitch=v=>{const was=p;side=v;reset();buildTrail();seekTo(was);setView(!legacy);loopIdx++;fresh=true;render();};
 // init (fresh page, right foot): reset, buildTrail, the snapped view (and resize's snapped re-fit)
 reset();buildTrail();setView(true);setView(true);out.seg='R0.5';render();
 const mid=START+.5*(END-START);
 runLoops(3,mid);out.seg='L0.5';footSwitch(1);runLoops(3);out.seg='L0.25';rate=.25;runLoops(3,mid);out.seg='R0.25';footSwitch(-1);runLoops(3);
 rig.dispose?.();return out;}
module.exports={play,evaluate,camAt,session,STAGES,FIVE};
if(require.main===module){
 const [type,sideA,viewA,stA]=process.argv.slice(2);
 if(type&&process.env.SESSION){for(const st of (stA?[stA]:['390','375'])){const o=session(type,st,!!process.env.LEGACY_CAM);console.log(`${type} ${st} s: ${o.frames} frames, min margin ${(o.minMarg*100).toFixed(1)}%, loop starts ${o.loopStarts.join(' ')}`);for(const b of o.bad.slice(0,12))console.log('   '+b);if(o.bad.length)console.log(`   FAIL ${o.bad.length} frames`);}process.exit(0);}
 if(type){const side=Number(sideA??-1),cam=C.MOVE_CAM[type]||{view:'side'},view=viewA&&viewA!=='default'?viewA:cam.view,clip=play(type,side);
  if(process.env.CAMS){const base=C.viewBase(view,side);const out=[];for(const s of process.env.CAMS.split(';')){const [dt,ph]=s.split(',').map(Number);for(const st of (stA?[stA]:['390','375'])){const e=evaluate(clip,type,side,base.theta+side*dt,ph,st,false);out.push({s,st,e});}}
   for(const o of out.sort((a,b)=>b.e.score-a.e.score))console.log(`[${o.s}] score ${o.e.score.toFixed(2)} ${o.e.line}${o.e.fails.length?' :: '+o.e.fails.join(' ; '):''}`);process.exit(0);}
  const a=C.camAngles(type,view,side);for(const st of (stA?[stA]:['390','375'])){const e=evaluate(clip,type,side,a.theta,a.phi,st,!!process.env.ROWS,view===cam.view?p=>C.camArc(type,view,p,side):undefined);
   if(process.env.AL||process.env.GP||process.env.GS)console.log(e.alRows.join('\n'));if(process.env.ROWS)console.log(e.rows.filter((_,i)=>i%Number(process.env.ROWS)===0).join('\n'));console.log(e.line);console.log(e.baLine);for(const x of e.fails)console.log('   '+x);}process.exit(0);}
 // the gate: the five moves' DEFAULT views, both feet, both phones. A failing move fails visibly (no known-failures list).
 const bad=[];for(const m of GATED)for(const side of [-1,1]){const clip=play(m,side),cam=C.MOVE_CAM[m],a=C.camAngles(m,cam.view,side);
  // (h, dec4q item 2) the foot switch: this foot's camera path recorded on a rig that played the OTHER foot first = the fresh path (<= 5 mm)
  {const hc=play(m,side,{before:-side}),A=camAt(clip,m,side,...STAGES[390]),Bc=camAt(hc,m,side,...STAGES[390]);let mx=0;for(const f of clip.frames){const u=A(f.p),v=Bc(f.p);mx=Math.max(mx,Math.hypot(u[0]-v[0],u[1]-v[1],u[2]-v[2]));}
   console.log(`${m} ${side<0?'R':'L'} h: camera after the other foot vs fresh, max ${(mx*1000).toFixed(1)} mm`);if(mx>.005)bad.push(`${m} ${side<0?'R':'L'} h (${(mx*1000).toFixed(0)} mm)`);}
  for(const st of ['390','375']){const e=evaluate(clip,m,side,a.theta,a.phi,st,false,p=>C.camArc(m,cam.view,p,side));console.log(e.line);console.log(e.baLine);for(const x of e.fails){console.log('   '+x);}if(e.fails.length)bad.push(`${m} ${side<0?'R':'L'} ${st}`);}}
 // (s, dec4r item 1) the session: loops + foot switches through the viewer's own camera controller, from frame 0 of every loop
 for(const m of GATED)for(const st of ['390','375']){const o=session(m,st,!!process.env.LEGACY_CAM);const segs=[...new Set(o.bad.map(b=>b.split(' ')[0]))];
  console.log(`${m} ${st} s: ${o.frames} frames over loops + 2 foot switches, min margin ${(o.minMarg*100).toFixed(1)}%, loop-start margins min ${Math.min(...o.loopStarts.map(x=>+x.split(':')[1])).toFixed(1)}%${o.bad.length?` FAIL ${o.bad.length} frames (${segs.join(', ')}): ${o.bad.slice(0,3).join(' ; ')}`:''}`);
  if(o.bad.length)bad.push(`${m} ${st} s (${segs.join('/')})`);}
 // (sim, scissors-dec5, audit dec5a: the scissors shipped as the step-over's animation with other arms) SIMILARITY: no two gated
 // moves may be the same animation. Each clip (right foot) is sampled at 61 progress steps over the move (p 0..1); the kicking boot,
 // the other boot and the ball, each relative to the hips (x z on the grass, y up), are projected by ONE fixed camera (behind the
 // start frame, the same for every move, so no camera choice can hide a copy) to a 390x844 phone stage; the distance (px) between the
 // two moves' points, averaged over the steps and the three points, must be >= SIM_MIN. Matrix printed; a pair under it fails.
 {const [Wd,Ht]=STAGES[390],cam=new T.PerspectiveCamera(36,Wd/Ht,.1,60);cam.position.set(0,1.5,-2.6);cam.lookAt(0,.3,.4);cam.updateMatrixWorld(true);
  const pr=v=>{const q=v.clone().project(cam);return [(q.x+1)/2*Wd,(1-q.y)/2*Ht];},N=60,tr={};
  for(const m of GATED){const c=play(m,-1),fr=c.frames;tr[m]=[];for(let i=0;i<=N;i++){const p=i/N;let f=fr[0];for(const g of fr)if(Math.abs(g.p-p)<Math.abs(f.p-p))f=g;
   const rel=v=>pr(new V(v.x-f.root.x,v.y,v.z-f.root.z));tr[m].push([rel(f.j['left-ankle']),rel(f.j['right-ankle']),rel(f.ball)]);}}
  const d=(a,b)=>{let t=0;for(let i=0;i<=N;i++)for(let k=0;k<3;k++)t+=Math.hypot(a[i][k][0]-b[i][k][0],a[i][k][1]-b[i][k][1]);return t/(3*(N+1));};
  console.log('sim: mean screen distance (px, 390 stage, fixed camera) of kicking boot + other boot + ball over the move, every pair (min '+SIM_MIN+'):');
  console.log('            '+GATED.map(m=>m.slice(0,10).padStart(11)).join(''));
  for(const a of GATED){console.log(a.slice(0,11).padEnd(12)+GATED.map(b=>(a===b?'-':d(tr[a],tr[b]).toFixed(1)).padStart(11)).join(''));}
  for(let i=0;i<GATED.length;i++)for(let j=i+1;j<GATED.length;j++){const v=d(tr[GATED[i]],tr[GATED[j]]);if(v<SIM_MIN)bad.push(`sim ${GATED[i]} ~ ${GATED[j]} (${v.toFixed(1)} px < ${SIM_MIN})`);}}
 if(bad.length){console.log(`skill-move-framing: FAIL ${bad.length} (move x foot x phone, h = foot-switch camera): ${bad.join(', ')}`);process.exit(1);}
 console.log('skill-move-framing: the five moves pass a-f + o (no arm / hand / head / body over the ball at a touch) + ow (no arm / hand over the ball within 0.15 s of the move touches) + hh on the outside cut (kicking-side hand above the hip, hands clear of the ball and of the kicking leg) in their default views, both feet, 390x844 + 375x667 (20 of 20) + h: the foot-switch camera = the fresh one (<= 5 mm, 10 of 10) + s: loops and foot switches in the viewer\'s own camera, whole bean from frame 0 of every loop (10 of 10)');}
module.exports={play,evaluate,STAGES,C,S,F,T,GAP_STOP};
