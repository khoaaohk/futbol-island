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
// usage: node tests/skill-move-framing.cjs                      the five moves' DEFAULT views, both feet, both phones (the gate)
//        node tests/skill-move-framing.cjs <move> <side> [view] [390|375] [ROWS=n]   one clip, a per-frame table
//        CAMS='dt,phi;dt,phi' node ... <move> <side> <view> 390   a camera search (adjustments on the view's base angles)
const path=require('node:path'),fs=require('node:fs'),ROOT=path.resolve(process.env.REPO||path.join(__dirname,'..')),ts=require(path.join(ROOT,'node_modules/typescript')),vm=require('node:vm'),T=require(path.join(ROOT,'node_modules/three'));
const G=path.join(ROOT,'lib/graphics'),loaded=new Map();
function load(file){file=path.resolve(file);if(loaded.has(file))return loaded.get(file);const m={exports:{}};loaded.set(file,m.exports);const dir=path.dirname(file);
 const src=fs.readFileSync(file,'utf8');vm.runInNewContext(ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,require:n=>n.startsWith('.')?load(path.resolve(dir,n+'.ts')):n.startsWith('@/')?load(path.join(ROOT,n.slice(2)+'.ts')):require(path.join(ROOT,'node_modules',n)),console,Math,Map,WeakMap,Set,Float64Array,Float32Array,URLSearchParams});return m.exports;}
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
 const rec=()=>{const j=W(),hasD=!!S.skillDefender(type,p,side,dg);frames.push({p,j,ball:new V(bp.x,bp.y,bp.z),root:new V(rig.root.position.x,0,rig.root.position.z),facing:motion.facing??0,d:hasD?{...dg}:null});};
 rec();const md=(1/30)*.5/spec.seconds;g=0;while(p<END-1e-9&&g++<900){const target=Math.min(END,p+md);let gg=0;while(p<target-1e-6&&gg++<50)stepSim(Math.min(q,target-p));rec();}
 rig.dispose?.();
 const touches=S.skillAllContacts(type).map(c=>({p:c.p,ank:(c.leg==='s'?side:-side)<0?'left-ankle':'right-ankle',leg:c.leg})).filter(t=>t.p>=START-1e-9&&t.p<=END+1e-9);
 return {spec,q,START,END,samples,frames,touches};}
// ---- the ghost defender's capsules (ghostDefender.ts POSES + its joint maths, morphs blended linearly like the mesh)
const POSES={set:{h:.6,ox:0,pitch:.3,roll:0,yaw:.42,feet:[[-.24,.075,.22],[.22,.075,-.18]],hands:[[-.48,.62,.2],[.48,.68,-.04]]},lunge:{h:.5,ox:0,pitch:.55,roll:0,yaw:.16,feet:[[-.12,.075,.55],[.2,.075,-.32]],hands:[[-.44,.6,.32],[.46,.84,-.2]]},
 leanX:{h:.57,ox:.12,pitch:.24,roll:-.26,yaw:.3,feet:[[-.12,.075,.14],[.38,.075,-.04]],hands:[[-.5,.8,.12],[.52,.56,.04]]},wide:{h:.6,ox:0,pitch:.15,roll:0,yaw:0,feet:[[-.46,.075,.04],[.46,.075,-.04]],hands:[[-.5,.66,.16],[.5,.66,.16]]},
 chase:{h:.78,ox:0,pitch:.32,roll:0,yaw:0,feet:[[-.1,.075,.34],[.12,.22,-.3]],hands:[[-.3,.78,-.16],[.28,.98,.26]]}};
const joints=P=>{const body=new T.Matrix4().compose(new V(P.ox,P.h,0),new T.Quaternion().setFromEuler(new T.Euler(P.pitch,P.yaw,P.roll,'YXZ')),new V(1,1,1)),atp=v=>new V(...v).applyMatrix4(body),out=[];
 out.push(atp([0,.05,0]),atp([0,.62,0]));const fwd=new V(Math.sin(P.yaw),0,Math.cos(P.yaw));
 P.feet.forEach((f,i)=>{const hip=atp([i?.108:-.108,0,0]),ank=new V(...f),d=ank.clone().sub(hip),L=Math.min(d.length(),.825);d.normalize();const along=(L*L+.43*.43-.4*.4)/(2*L),up=Math.sqrt(Math.max(0,.43*.43-along*along)),sd2=fwd.clone().addScaledVector(d,-fwd.dot(d)).normalize();
  out.push(hip,hip.clone().addScaledVector(d,along).addScaledVector(sd2,up),hip.clone().addScaledVector(d,L));});
 P.hands.forEach((h,i)=>{const sh=atp([i?.235:-.235,.45,0]),hand=new V(...h),d=hand.clone().sub(sh),L=Math.min(d.length(),.53);d.normalize();const along=(L*L+.28*.28-.255*.255)/(2*L),off=Math.sqrt(Math.max(0,.28*.28-along*along)),o0=new V(i?1:-1,-.6,0),o=o0.clone().addScaledVector(d,-o0.dot(d)).normalize();
  out.push(sh,sh.clone().addScaledVector(d,along).addScaledVector(o,off),sh.clone().addScaledVector(d,L));});return out;};
const JP={};for(const k in POSES)JP[k]=joints(POSES[k]);
const defCaps=(d,side)=>{const w=[d.lunge,d.lean*side*Math.cos(d.face),d.chase,d.wide??0],keys=['lunge','leanX','chase','wide'],J=JP.set.map((b,i)=>{const v=b.clone();keys.forEach((k,j)=>v.addScaledVector(JP[k][i].clone().sub(b),w[j]));return v;});
 const M=new T.Matrix4().compose(new V(d.x,0,d.z),new T.Quaternion().setFromAxisAngle(new V(0,1,0),d.face),new V(side,1,1));J.forEach(v=>v.applyMatrix4(M));
 return [[J[0],J[1],.27],[J[2],J[3],.095],[J[3],J[4],.072],[J[5],J[6],.095],[J[6],J[7],.072],[J[8],J[9],.068],[J[9],J[10],.054],[J[11],J[12],.068],[J[12],J[13],.054],[J[4],.11],[J[7],.11]];}; // + the boots (the mesh's foot ellipsoids, missed by visible.cjs)
const rs=(o,d,c,rad)=>{const ox=o.x-c.x,oy=o.y-c.y,oz=o.z-c.z,b=ox*d.x+oy*d.y+oz*d.z,cc=ox*ox+oy*oy+oz*oz-rad*rad,h=b*b-cc;if(h<0)return Infinity;const t=-b-Math.sqrt(h);return t>0?t:Infinity;};
const rc=(o,d,a,bb,rad)=>{const ba=bb.clone().sub(a),oa=o.clone().sub(a),baba=ba.dot(ba),bard=ba.dot(d),baoa=ba.dot(oa),rdoa=d.dot(oa),oaoa=oa.dot(oa),A=baba-bard*bard,Bq=baba*rdoa-baoa*bard,Cq=baba*oaoa-baoa*baoa-rad*rad*baba,h=Bq*Bq-A*Cq;
 if(h>=0&&A>1e-9){const t=(-Bq-Math.sqrt(h))/A,y=baoa+t*bard;if(y>0&&y<baba&&t>0)return t;}return Math.min(rs(o,d,a,rad),rs(o,d,bb,rad));};
const hit=(o,d,caps)=>{let t=Infinity;for(const c of caps)t=Math.min(t,c.length===3?rc(o,d,c[0],c[1],c[2]):rs(o,d,c[0],c[1]));return t;};
const NS=64,SUN=[];for(let i=0;i<NS;i++){const rr=Math.sqrt((i+.5)/NS),a=i*2.39996;SUN.push([rr*Math.cos(a),rr*Math.sin(a)]);}
// ---- evaluate one clip in one camera (theta, phi) at one stage
function evaluate(clip,type,side,theta,phi,stageKey,wantRows){
 const [Wd,Ht,BAR]=STAGES[stageKey],cam=new T.PerspectiveCamera(Wd/Ht<1.1?36:30,Wd/Ht,.1,60),tv=Math.tan(cam.fov/2*Math.PI/180);
 const path_=F.beanPath(clip.samples,theta,phi,tv,Wd/Ht,F.safeBand(Wd,Ht,BAR)),barTop=Ht-BAR-6,mY=.04*Ht,mX=.04*Wd,tg=new V(),sp=Math.sin(phi);
 const res={a:[],b:[],c:[],d:[],dbar:[],e:[],f:null,minMarg:Infinity,hgtT:[],bootV:[],ballV:[],ghostOv:[]},rows=[];
 const nearT=f=>clip.touches.find(t=>Math.abs(t.p-f.p)<=3*clip.q+1e-9);
 // LIVECAM=<live/<slug>-<R|L>-cam.json>: use the REAL viewer's drawn camera (polled during a screencast of playback; position +
 // aim point by progress, linearly interpolated) instead of the computed path: framecheck on exactly what the child saw
 const live=process.env.LIVECAM?JSON.parse(fs.readFileSync(process.env.LIVECAM,'utf8')).log.map(q=>q.slice(2)).filter((q,i,A)=>!i||q[0]>A[i-1][0]):null;
 const liveAt=p=>{let i=0;while(i<live.length-2&&live[i+1][0]<p)i++;const a=live[i],b=live[i+1],u=Math.max(0,Math.min(1,(p-a[0])/Math.max(1e-9,b[0]-a[0])));return a.map((v,k)=>v+(b[k]-v)*u);};
 clip.frames.forEach((f,fi)=>{if(live){const q=liveAt(f.p);cam.position.set(q[1],q[2],q[3]);tg.set(q[4],q[5],q[6]);}else{const r=F.pathAt(path_,(f.p-clip.START)/clip.q,tg);cam.position.set(tg.x+r*sp*Math.sin(theta),tg.y+r*Math.cos(phi),tg.z+r*sp*Math.cos(theta));}cam.lookAt(tg);cam.updateMatrixWorld(true);
  const px=v=>{const q=v.clone().project(cam);return {x:(q.x+1)/2*Wd,y:(1-q.y)/2*Ht};},rpx=(c,rad)=>rad*(Ht/2)/(tv*cam.position.distanceTo(c));
  const J=f.j,fwd=new V(Math.sin(f.facing),0,Math.cos(f.facing)),boot=n=>J[n].clone().add(new V(0,-.03,0)).addScaledVector(fwd,.06),headC=J['player-head'].clone().add(new V(0,.12,0));
  // (a) the bean's silhouette extremes: head sphere r .17, boots r .09, hands r .06
  const parts=[[headC,.17],[boot('left-ankle'),.09],[boot('right-ankle'),.09],[J['left-hand'],.06],[J['right-hand'],.06]];let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  for(const [c,rad] of parts){const q=px(c),rp=rpx(c,rad);x0=Math.min(x0,q.x-rp);x1=Math.max(x1,q.x+rp);y0=Math.min(y0,q.y-rp);y1=Math.max(y1,q.y+rp);}
  const marg=Math.min(x0/Wd,(Wd-x1)/Wd,y0/Ht,(barTop-y1)/Ht);res.minMarg=Math.min(res.minMarg,marg);if(marg<.04)res.a.push(f.p);
  const bq=px(f.ball),br=rpx(f.ball,R);if(bq.x-br<0||bq.x+br>Wd||bq.y-br<0||bq.y+br>barTop)res.b.push(f.p);
  // the ghost + its fade (the viewer's ghostCover: ghost centre at 0.75 m, the root at .4 and 1, the ball)
  const dc=f.d?defCaps(f.d,side):[];let fade=0;if(f.d)fade=C.ghostFade(cam,new V(f.d.x,.75,f.d.z),[new V(f.root.x,.4,f.root.z),new V(f.root.x,1,f.root.z),f.ball]);const gW=f.d?1-.88*fade:0;
  if(f.d&&gW>.2&&dc.some(c=>(c.length===3?[c[0],c[1]]:[c[0]]).some(e=>px(e).y+rpx(e,c.length===3?c[2]:c[1])*.5>barTop)))res.dbar.push(f.p);
  // (info, not a hard check) the ghost over the ball on ANY frame (audit dec4d: step-over .6-1.0): share of the ball's disc, any depth, x how solid
  if(f.d&&gW>.05){const ray=new T.Raycaster();let g2=0,n2=0,r2=0;for(const [sx,sy] of SUN.slice(0,32)){ray.setFromCamera(new T.Vector2((bq.x+sx*br)/Wd*2-1,1-(bq.y+sy*br)/Ht*2),cam);if(!isFinite(rs(ray.ray.origin,ray.ray.direction,f.ball,R)))continue;n2++;if(isFinite(hit(ray.ray.origin,ray.ray.direction,dc))){g2+=gW;r2++;}}
   const v=n2?g2/n2:0;res.gAll=Math.max(res.gAll??0,v);const rv=n2?r2/n2:0;if(rv>.1)(res.gRaw??=[]).push(f.p);if(v>.1)(res.gAllF??=[]).push(f.p);}
  const t=nearT(f),hgt=(y1-y0)/Ht;
  if(t){const body=[[J['player-pelvis'].clone().add(new V(0,.05,0)),J['player-head'],.22],[headC,.17],...['left','right'].flatMap(s=>[[J[s+'-hip'],J[s+'-knee'],.085],[J[s+'-knee'],J[s+'-ankle'],.065],[boot(s+'-ankle'),.075]])];
   const arms=['left','right'].flatMap(s=>[[J[s+'-shoulder'],J[s+'-elbow'],.055],[J[s+'-elbow'],J[s+'-hand'],.048],[J[s+'-hand'],.05]]);
   const ray=new T.Raycaster();let vis=0,gOv=0,n=0;
   for(const [sx,sy] of SUN){const X=bq.x+sx*br,Y=bq.y+sy*br;ray.setFromCamera(new T.Vector2(X/Wd*2-1,1-Y/Ht*2),cam);const o=ray.ray.origin,d=ray.ray.direction,tb=rs(o,d,f.ball,R);if(!isFinite(tb))continue;n++;
    const bl=hit(o,d,body)<tb||hit(o,d,arms)<tb||Y>barTop,gh=isFinite(hit(o,d,dc));vis+=bl?0:(gh&&hit(o,d,dc)<tb?1-gW:1);gOv+=gh?gW:0;}
   const ballV=n?vis/n:0,ballG=n?gOv/n:0;
   // the touching boot: samples on its camera-facing side vs the other leg, the body, the arms, the ball (and the ghost in front)
   const bc=boot(t.ank),toCam=cam.position.clone().sub(bc).normalize(),own=t.ank.split('-')[0],others=body.filter((_,i)=>!(i>=2&&((own==='left'&&i>=2&&i<=4)||(own==='right'&&i>=5&&i<=7))));
   const u=new V().crossVectors(toCam,new V(0,1,0)).normalize(),w=new V().crossVectors(u,toCam);let bv=0,bg=0,N=0;
   for(const [sx,sy] of SUN.slice(0,40)){const pt=bc.clone().addScaledVector(u,sx*.07).addScaledVector(w,sy*.06).addScaledVector(toCam,.05),d=pt.clone().sub(cam.position),L=d.length();d.normalize();N++;
    const q=px(pt);if(q.y>barTop)continue;const gh=hit(cam.position,d,dc);bg+=isFinite(gh)?gW:0;if(Math.min(hit(cam.position,d,others),hit(cam.position,d,arms),rs(cam.position,d,f.ball,R))<L-.01)continue;bv+=gh<L-.01?1-gW:1;}
   const bootV=bv/N,bootG=bg/N;res.bootV.push(bootV);res.ballV.push(ballV);(res.ballT??={})[t.p]=Math.min(res.ballT[t.p]??1,ballV);res.ghostOv.push(Math.max(ballG,bootG));
   if(bootV<.7||ballV<.7)res.c.push(`${f.p.toFixed(3)}(boot ${(bootV*100).toFixed(0)} ball ${(ballV*100).toFixed(0)})`);
   if(Math.max(ballG,bootG)>.1)res.d.push(`${f.p.toFixed(3)}(${(Math.max(ballG,bootG)*100).toFixed(0)}%)`);
   if(Math.abs(t.p-f.p)<=.5*clip.q+1e-9||!res.hgtT.some(h=>h.t===t.p)){const k=res.hgtT.findIndex(h=>h.t===t.p);const e={t:t.p,h:hgt,dp:Math.abs(t.p-f.p)};if(k<0)res.hgtT.push(e);else if(e.dp<res.hgtT[k].dp)res.hgtT[k]=e;}}
  // (g) the knock across the body = the ball's sideways (start-frame x) travel between the touches; its share that the camera
  // shows (screen length / the length it would have square-on at that depth): 1 = straight across the screen, 0 = into it
  if(f.p>=clip.spec.contacts[0].p-1e-9&&!res.acrossA)res.acrossA={w:f.ball.clone(),cam:cam.clone()};
  if(f.p>=clip.spec.contacts[clip.spec.contacts.length-1].p-1e-9&&!res.acrossB){const A=res.acrossA.w,dx=f.ball.x-A.x,c2=res.acrossA.cam,q1=A.clone().project(c2),q2=A.clone().add(new V(dx,0,0)).project(c2),sq=Math.abs(dx)*(Ht/2)/(tv*c2.position.distanceTo(A));
   res.acrossB=Math.abs(dx)<.05?1:Math.hypot((q2.x-q1.x)*Wd/2,(q2.y-q1.y)*Ht/2)/Math.max(1e-6,sq);}
  if(wantRows)rows.push(`p ${f.p.toFixed(3)} head ${y0.toFixed(0)} boots ${y1.toFixed(0)} x ${x0.toFixed(0)}-${x1.toFixed(0)} bar ${barTop} | marg ${(marg*100).toFixed(1)}% | ball ${bq.x.toFixed(0)},${bq.y.toFixed(0)} r${br.toFixed(0)} | bean ${(hgt*100).toFixed(0)}% | ghost w ${gW.toFixed(2)}${t?' | TOUCH':''}`);
 });
 const across=typeof res.acrossB==='number'&&clip.spec.contacts.length>1?Math.min(1,res.acrossB):1;
 for(const h of res.hgtT)if(h.h<.45)res.e.push(`${h.t.toFixed(3)}(${(h.h*100).toFixed(0)}%)`);
 const L=clip.frames[clip.frames.length-1],gap=Math.hypot(L.ball.x-L.root.x,L.ball.z-L.root.z);res.f=gap;
 const fails=[res.a.length&&`a: bean margin < 4 % on ${res.a.length} frames (${res.a[0].toFixed(2)}..${res.a[res.a.length-1].toFixed(2)}), min ${(res.minMarg*100).toFixed(1)} %`,
  res.b.length&&`b: ball off the stage on ${res.b.length} frames (${res.b[0].toFixed(2)}..)`,res.c.length&&`c: touch frames ${res.c.slice(0,40).join(' ')}${res.c.length>4?' ...':''}`,
  res.d.length&&`d: ghost over ball / boot ${res.d.slice(0,4).join(' ')}`,res.dbar.length&&`d: ghost under the control bar on ${res.dbar.length} frames (${res.dbar[0].toFixed(2)}..)`,
  res.e.length&&`e: bean < 45 % of the stage at ${res.e.join(' ')}`,gap>.6&&`f: ball ${gap.toFixed(2)} m from the hips at the last frame`,across<(ACROSS[type]??0)&&`g: the knock between the touches runs ${(across*100).toFixed(0)} % across the screen (< ${ACROSS[type]*100} %)`].filter(Boolean);
 const mn=a=>a.length?Math.min(...a):1,mxv=a=>a.length?Math.max(...a):0;
 const line=`${type} ${side<0?'R':'L'} ${stageKey} th ${theta.toFixed(2)} ph ${phi.toFixed(2)} | margin min ${(res.minMarg*100).toFixed(1)}% | touch boot min ${(mn(res.bootV)*100).toFixed(0)}% ball min ${(mn(res.ballV)*100).toFixed(0)}% (${Object.values(res.ballT??{}).map(v=>(v*100).toFixed(0)).join('/')}) ghost max ${(mxv(res.ghostOv)*100).toFixed(0)}% | bean at touches ${res.hgtT.map(h=>(h.h*100).toFixed(0)).join('/')}% | end gap ${gap.toFixed(2)} m | across ${(across*100).toFixed(0)}% | ghost over ball any frame max ${((res.gAll??0)*100).toFixed(0)}% (silhouette, unweighted, > 10 % on ${(res.gRaw??[]).length} frames${res.gRaw?` ${res.gRaw[0].toFixed(2)}..${res.gRaw[res.gRaw.length-1].toFixed(2)}`:''})${res.gAllF?` (>10 %: ${res.gAllF.length} frames ${res.gAllF[0].toFixed(2)}..${res.gAllF[res.gAllF.length-1].toFixed(2)})`:''} | ${fails.length?'FAIL':'PASS'}`;
 return {fails,line,rows,score:mn(res.bootV)+mn(res.ballV)-mxv(res.ghostOv)+Math.min(.6,mn(res.hgtT.map(h=>h.h)))+Math.min(.04,res.minMarg)*5-(res.dbar.length?1:0)-(across<(ACROSS[type]??0)?1:0)};}
/** (g, dec4p) a move whose teaching beat is a sideways knock must show it ACROSS the screen (croqueta: the ball between the feet) */
const ACROSS={croqueta:.6};
const FIVE=['outsideCut','bodyFeint','croqueta','insideCut','stepover'];
/** (parity with the real viewer) the camera framecheck uses at progress p, for a stage w x h with bar height `bar` */
function camAt(clip,type,side,w,h,bar){const cam=C.MOVE_CAM[type],a=C.camAngles(type,cam.view,side),tv=Math.tan((w/h<1.1?36:30)/2*Math.PI/180),P=F.beanPath(clip.samples,a.theta,a.phi,tv,w/h,F.safeBand(w,h,bar)),tg=new V(),sp=Math.sin(a.phi);
 return p=>{const r=F.pathAt(P,(p-clip.START)/clip.q,tg);return [tg.x+r*sp*Math.sin(a.theta),tg.y+r*Math.cos(a.phi),tg.z+r*sp*Math.cos(a.theta),r];};}
module.exports={play,evaluate,camAt,STAGES,FIVE};
if(require.main===module){
 const [type,sideA,viewA,stA]=process.argv.slice(2);
 if(type){const side=Number(sideA??-1),cam=C.MOVE_CAM[type]||{view:'side'},view=viewA&&viewA!=='default'?viewA:cam.view,clip=play(type,side);
  if(process.env.CAMS){const base=C.viewBase(view,side);const out=[];for(const s of process.env.CAMS.split(';')){const [dt,ph]=s.split(',').map(Number);for(const st of (stA?[stA]:['390','375'])){const e=evaluate(clip,type,side,base.theta+side*dt,ph,st,false);out.push({s,st,e});}}
   for(const o of out.sort((a,b)=>b.e.score-a.e.score))console.log(`[${o.s}] score ${o.e.score.toFixed(2)} ${o.e.line}${o.e.fails.length?' :: '+o.e.fails.join(' ; '):''}`);process.exit(0);}
  const a=C.camAngles(type,view,side);for(const st of (stA?[stA]:['390','375'])){const e=evaluate(clip,type,side,a.theta,a.phi,st,!!process.env.ROWS);
   if(process.env.ROWS)console.log(e.rows.filter((_,i)=>i%Number(process.env.ROWS)===0).join('\n'));console.log(e.line);for(const x of e.fails)console.log('   '+x);}process.exit(0);}
 // the gate: the five moves' DEFAULT views, both feet, both phones. A failing move fails visibly (no known-failures list).
 const bad=[];for(const m of FIVE)for(const side of [-1,1]){const clip=play(m,side),cam=C.MOVE_CAM[m],a=C.camAngles(m,cam.view,side);
  // (h, dec4q item 2) the foot switch: this foot's camera path recorded on a rig that played the OTHER foot first = the fresh path (<= 5 mm)
  {const hc=play(m,side,{before:-side}),A=camAt(clip,m,side,...STAGES[390]),Bc=camAt(hc,m,side,...STAGES[390]);let mx=0;for(const f of clip.frames){const u=A(f.p),v=Bc(f.p);mx=Math.max(mx,Math.hypot(u[0]-v[0],u[1]-v[1],u[2]-v[2]));}
   console.log(`${m} ${side<0?'R':'L'} h: camera after the other foot vs fresh, max ${(mx*1000).toFixed(1)} mm`);if(mx>.005)bad.push(`${m} ${side<0?'R':'L'} h (${(mx*1000).toFixed(0)} mm)`);}
  for(const st of ['390','375']){const e=evaluate(clip,m,side,a.theta,a.phi,st,false);console.log(e.line);for(const x of e.fails){console.log('   '+x);}if(e.fails.length)bad.push(`${m} ${side<0?'R':'L'} ${st}`);}}
 if(bad.length){console.log(`skill-move-framing: FAIL ${bad.length} (move x foot x phone, h = foot-switch camera): ${bad.join(', ')}`);process.exit(1);}
 console.log('skill-move-framing: the five moves pass a-f in their default views, both feet, 390x844 + 375x667 (20 of 20) + h: the foot-switch camera = the fresh one (<= 5 mm, 10 of 10)');}
