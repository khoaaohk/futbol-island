// (batch 4, Dec 5 2026) FRAMECHECK FOR THE AIR MOVES (the juggling foundation, lib/graphics/libraryJuggle.ts). The ground framing
// gate (skill-move-framing.cjs) is built on a move's root path, lead-in and run-out; an air move has none of them (the root never
// moves, the clip is a seamless loop of touches), so its checks are adapted here behind the `air` flag instead of weakening those.
// The camera is the viewer's own static solo fit (SkillMoveViewer fit(): the bean's 0.9 x 1.72 m box + the ball's whole reach up to
// its apex, the stage's safe band minus the control bar and the close row) at the move's default view (moveCams.ts SOLO_CAM),
// at the stage of a 390x844 and a 375x667 phone, both feet. The clip is played as the viewer plays it (1/60 s steps of clip time),
// TWICE (the loop: the second pass starts from the first pass's last frame, no reset).
// HARD CHECKS (move x foot x stage):
//  a  the whole bean (head top, boots, hands) inside the stage with >= 4 % margin (above the control bar) on EVERY frame
//  b  the ball inside the stage (above the bar), with its apex: every frame
//  c  at every touch +-3 frames: the touching surface (the boot's top for laces, the top of the thigh for thigh) >= 70 % visible
//     (samples ON the drawn surface facing the camera; hidden by the BALL itself, the other leg, the body or an arm = not visible;
//     batch 4b: the old point check passed a boot behind the ball), the contact near the ball's rim (camera <= 25 deg above the
//     contact's tangent plane), and the ball >= 70 % visible
//  e  the bean's height >= 45 % of the stage height at the touches
//  o  at the touches no arm / hand / head / body over the ball's disc > 5 %
//  f  (batch 4c) on every frame the ball's disc stays >= 2 px off the head's disc (never against the face)
//  l  the loop: the second pass's first frame = the first pass's last frame + one step (no visible reset: joints <= 35 mm apart, as A5)
// usage: node tests/skill-move-framing-air.cjs [id] [side] [390|375]   (SOLOCAM='dt,phi' tries another camera)
const path=require('node:path'),fs=require('node:fs'),ROOT=path.resolve(process.env.REPO||path.join(__dirname,'..')),ts=require(path.join(ROOT,'node_modules/typescript')),vm=require('node:vm'),T=require(path.join(ROOT,'node_modules/three'));
const G=path.join(ROOT,'lib/graphics'),loaded=new Map();
function load(file){file=path.resolve(file);if(loaded.has(file))return loaded.get(file);const m={exports:{}};loaded.set(file,m.exports);const dir=path.dirname(file);
 const src=fs.readFileSync(file,'utf8');vm.runInNewContext(ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,require:n=>n.startsWith('.')?load(path.resolve(dir,n+'.ts')):n.startsWith('@/')?load(path.join(ROOT,n.slice(2)+'.ts')):require(path.join(ROOT,'node_modules',n)),console,Math,Map,WeakMap,Set,Float64Array,Float32Array,Uint8Array,Int32Array,URLSearchParams,process});return m.exports;}
const style=load(path.join(G,'characterStyle.ts')),{createPlayer}=load(path.join(G,'libraryPlayer.ts')),SO=load(path.join(G,'soloSkills.ts')),FT=load(path.join(G,'freestyleTricks.ts')),B=load(path.join(G,'libraryBeanSkin.ts'));
const C=load(path.join(ROOT,'components/site/moves/moveCams.ts')),MF=load(path.join(ROOT,'components/site/moves/moveFraming.ts'));
{const v=B.BEAN_FORM.uBeanLimb.value;if(v.x+v.y+v.z+v.w===0)B.setBeanLimbLook({thigh:.22,knee:1,arm:.22,elbow:0});}
const V=T.Vector3,DT=1/60,R=SO.SOLO_BALL_R;
/** stage (px): width, height, control bar offsetHeight; the close row (.top: 10 px + 44 px buttons) */
const STAGES={390:[358,448,106],375:[343,367,106]},TOP=54,JUG_BOX=.3,JUG_TOP=1.8; // JUG_BOX / JUG_TOP: SkillMoveViewer.tsx
/** the air moves this gate holds (juggling clips that pass the motion gate); the rest are reported with `id` on the command line */
const AIR_GATED=['lacesKeepUps','thighKeepUps','alternatingKeepUps','aroundWorld','footThighLadder','toeBounce'];
const JN=['player-pelvis','player-head','left-hip','left-knee','left-ankle','right-hip','right-knee','right-ankle','left-shoulder','left-elbow','left-hand','right-shoulder','right-elbow','right-hand'];
const rs=(o,d,c,rad)=>{const ox=o.x-c.x,oy=o.y-c.y,oz=o.z-c.z,b=ox*d.x+oy*d.y+oz*d.z,cc=ox*ox+oy*oy+oz*oz-rad*rad,h=b*b-cc;if(h<0)return Infinity;const t=-b-Math.sqrt(h);return t>0?t:Infinity;};
const rc=(o,d,a,bb,rad)=>{const ba=bb.clone().sub(a),oa=o.clone().sub(a),baba=ba.dot(ba),bard=ba.dot(d),baoa=ba.dot(oa),rdoa=d.dot(oa),oaoa=oa.dot(oa),A=baba-bard*bard,Bq=baba*rdoa-baoa*bard,Cq=baba*oaoa-baoa*baoa-rad*rad*baba,h=Bq*Bq-A*Cq;
 if(h>=0&&A>1e-9){const t=(-Bq-Math.sqrt(h))/A,y=baoa+t*bard;if(y>0&&y<baba&&t>0)return t;}return Math.min(rs(o,d,a,rad),rs(o,d,bb,rad));};
const hit=(o,d,caps)=>{let t=Infinity;for(const c of caps)t=Math.min(t,c.length===3?rc(o,d,c[0],c[1],c[2]):rs(o,d,c[0],c[1]));return t;};
const BOOT={cy:-.03,cz:.052,rx:.072,ry:.058,rz:.132},CONTACT_ELEV=+(process.env.CONTACT_ELEV||25),SURF_MIN=+(process.env.SURF_MIN||.7); // BOOT = skillClearance.ts BOOT_ELLIPSOID
const NS=64,SUN=[];for(let i=0;i<NS;i++){const rr=Math.sqrt((i+.5)/NS),a=i*2.39996;SUN.push([rr*Math.cos(a),rr*Math.sin(a)]);}

function play(id,side){
 style.setCharacterStyle('bean');const rig=createPlayer(process.env.RIG_ID||'you','home');style.setCharacterStyle(undefined);
 const sk=SO.SOLO_SKILLS[id],clip=sk.rep,legs=rig.profile.legs,sc=Math.abs(rig.root.scale.y)||1,pr=.88+(legs-1)*.83;
 const ctx=SO.createSoloCtx({legs,pelvisRest:pr,headTop:rig.headTop!==undefined?rig.headTop/sc:pr+1.01,ground:rig.root.userData.beanBody?.ground??FT.CLASSIC_GROUND}),f=SO.createSoloFrame(),m={facing:0};
 const W=()=>{rig.root.updateMatrixWorld(true);const o={};for(const n of JN)o[n]=rig.root.getObjectByName(n).getWorldPosition(new V());return o;};
 SO.sampleSolo(clip,0,side,ctx,f);m.trick=f.pose;for(let i=0;i<40;i++)rig.update(0,0,DT,100,false,m);
 const n=Math.round(clip.seconds/DT),frames=[];
 for(let pass=0;pass<2;pass++)for(let i=pass?1:0;i<=n;i++){const p=i/n;SO.sampleSolo(clip,p,side,ctx,f);m.trick=f.pose;rig.update(0,0,DT,100+(pass+p)*clip.seconds,false,m);frames.push({p,pass,j:W(),ball:new V(f.ball.x,f.ball.y,f.ball.z),toe:[f.pose.legs[0].toe,f.pose.legs[1].toe]});}
 const bb=SO.soloBounds(clip,side,ctx);rig.dispose?.();
 return {sk,clip,ctx,frames,bb,touches:clip.contacts.map(c=>({p:c.p,part:c.part,leg:(c.s*side)<0?'left':'right'})),q:1/n};}

function fitCam(bb,theta,phi,Wd,Ht,BAR){const cam=new T.PerspectiveCamera(Wd/Ht<1.1?36:30,Wd/Ht,.1,60),tv=Math.tan(cam.fov/2*Math.PI/180),th_=tv*cam.aspect;
 const P=[];const box=(x,z,w,y0,y1)=>{for(const dx of [-w,w])for(const dz of [-w,w])for(const y of [y0,y1])P.push(new V(x+dx,y,z+dz));};box(0,0,JUG_BOX,0,JUG_TOP);
 for(const x of [bb.x0-.19,bb.x1+.19])for(const z of [bb.z0-.19,bb.z1+.19])for(const y of [0,bb.top+.12])P.push(new V(x,y,z));
 const {lo,hi,mx}=MF.safeBand(Wd,Ht,BAR); // the viewer's jugSafe() on a phone
 const sp=Math.sin(phi),back=new V(sp*Math.sin(theta),Math.cos(phi),sp*Math.cos(theta)),right=new V().crossVectors(back.clone().negate(),new V(0,1,0)).normalize(),up=new V().crossVectors(right,back.clone().negate()).normalize();
 const c=new T.Box3().setFromPoints(P).getCenter(new V());let r=4;const rel=new V();
 for(let it=0;it<6;it++){r=0;for(const q of P){rel.subVectors(q,c);const a=rel.dot(back),x=rel.dot(right),y=rel.dot(up);r=Math.max(r,a+Math.abs(x)/(mx*th_),y>0?a+y/(hi*tv):a+y/(lo*tv),a+.5);}
  let y0=Infinity,y1=-Infinity,x0=Infinity,x1=-Infinity;for(const q of P){rel.subVectors(q,c);const d=r-rel.dot(back),ny=rel.dot(up)/(tv*d),nx=rel.dot(right)/(th_*d);y0=Math.min(y0,ny);y1=Math.max(y1,ny);x0=Math.min(x0,nx);x1=Math.max(x1,nx);}
  c.addScaledVector(up,((y0+y1)/2-(lo+hi)/2)*tv*r).addScaledVector(right,((x0+x1)/2)*th_*r);}
 cam.position.set(c.x+r*sp*Math.sin(theta),c.y+r*Math.cos(phi),c.z+r*sp*Math.cos(theta));cam.lookAt(c);cam.updateMatrixWorld(true);return {cam,tv};}

function evaluate(run,id,side,stageKey){
 const [Wd,Ht,BAR]=STAGES[stageKey],view=run.sk.view,a=process.env.SOLOCAM?(()=>{const [dt,ph]=process.env.SOLOCAM.split(',').map(Number),b=C.viewBase(view,side);b.theta+=side*dt;b.phi=ph;return b;})():C.soloCamAngles(id,view,side),{cam,tv}=fitCam(run.bb,a.theta,a.phi,Wd,Ht,BAR),barTop=Ht-BAR-6;
 const px=v=>{const q=v.clone().project(cam);return {x:(q.x+1)/2*Wd,y:(1-q.y)/2*Ht};},rpx=(c,rad)=>rad*(Ht/2)/(tv*cam.position.distanceTo(c));
 const res={a:[],b:[],c:[],e:[],o:[],f:[],fMin:Infinity,minMarg:Infinity,surf:[],elev:[],ballV:[],hgt:[],oMax:0};const ray=new T.Raycaster();
 run.frames.forEach(f=>{const J=f.j,boot=n=>J[n].clone().add(new V(0,-.03,.06)),headC=J['player-head'].clone().add(new V(0,.12,0));
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const [c,rad] of [[headC,.17],[boot('left-ankle'),.09],[boot('right-ankle'),.09],[J['left-hand'],.06],[J['right-hand'],.06]]){const q=px(c),rp=rpx(c,rad);x0=Math.min(x0,q.x-rp);x1=Math.max(x1,q.x+rp);y0=Math.min(y0,q.y-rp);y1=Math.max(y1,q.y+rp);}
  const marg=Math.min(x0/Wd,(Wd-x1)/Wd,y0/Ht,(barTop-y1)/Ht);res.minMarg=Math.min(res.minMarg,marg);if(marg<.04)res.a.push(f.p);
  const bq=px(f.ball),br=rpx(f.ball,R);if(bq.x-br<0||bq.x+br>Wd||bq.y-br<0||bq.y+br>barTop)res.b.push(f.p);
  // f (batch 4c, audit dec5b: the thigh keep-ups' ball sat against the face at its apex): on EVERY frame the ball's disc stays off the
  // head's disc in the picture (head = the same .17 m sphere as check a), with a 2 px gap
  {const hq=px(headC),hr=rpx(headC,.17),gap=Math.hypot(bq.x-hq.x,bq.y-hq.y)-br-hr;if(gap<res.fMin)res.fMin=gap;if(gap<2)res.f.push(f.p);}
  const t=run.touches.find(t=>Math.abs(t.p-f.p)<=3*run.q+1e-9);if(!t)return;
  const hgt=(y1-y0)/Ht;res.hgt.push(hgt);if(hgt<.45)res.e.push(f.p);
  const body=[[J['player-pelvis'].clone().add(new V(0,.05,0)),J['player-head'],.22],[headC,.17],...['left','right'].flatMap(s=>[[J[s+'-hip'],J[s+'-knee'],.085],[J[s+'-knee'],J[s+'-ankle'],.065],[boot(s+'-ankle'),.075]])];
  const arms=['left','right'].flatMap(s=>[[J[s+'-shoulder'],J[s+'-elbow'],.055],[J[s+'-elbow'],J[s+'-hand'],.048],[J[s+'-hand'],.05]]);
  // the ball: visible share, and arms / head / body over it (o)
  let vis=0,cov=0,n=0;for(const [sx,sy] of SUN){const X=bq.x+sx*br,Y=bq.y+sy*br;ray.setFromCamera(new T.Vector2(X/Wd*2-1,1-Y/Ht*2),cam);const o=ray.ray.origin,d=ray.ray.direction,tb=rs(o,d,f.ball,R);if(!isFinite(tb))continue;n++;
   const hb=hit(o,d,body),ha=hit(o,d,arms);if(Math.min(hb,ha)>=tb&&Y<=barTop)vis++;const nonLeg=Math.min(ha,hit(o,d,body.slice(0,2)));if(nonLeg<tb)cov++;}
  const ballV=n?vis/n:0,ov=n?cov/n:0;res.ballV.push(ballV);if(ov>res.oMax)res.oMax=ov;if(ov>.05)res.o.push(`${f.p.toFixed(3)}(${(ov*100).toFixed(0)}%)`);
  // the touching surface AS THE VIEWER SHOWS IT (batch 4b, Dec 5): samples ON the drawn surface (the boot's top: skillClearance
  // BOOT_ELLIPSOID in the ankle frame pitched by the toe; the thigh's top: a band along the outer half of hip -> knee, the hip end sits in the body egg), lifted 6 mm, the ones under
  // the ball (inside it + 4 mm) left out; a sample counts only when it faces the camera AND the ray to it misses the BALL (a laces
  // touch seen from the front at ball height hides the boot behind the ball: that now fails), the other leg, the body and the arms.
  // Plus the contact itself must sit near the ball's rim in the picture: the camera's elevation above the contact's tangent plane
  // <= CONTACT_ELEV (a camera looking down on the top of the ball hides the touch under it).
  const own=t.leg,li=own==='left'?0:1,others=[body[0],body[1],...['left','right'].filter(s=>s!==own).flatMap(s=>[[J[s+'-hip'],J[s+'-knee'],.085],[J[s+'-knee'],J[s+'-ankle'],.065],[boot(s+'-ankle'),.075]])];
  const S=[];let nrm;
  if(t.part==='thigh'){const h=J[own+'-hip'],k=J[own+'-knee'],ax=k.clone().sub(h),Lx=ax.length();ax.normalize();const side=new V().crossVectors(ax,new V(0,1,0)).normalize(),up=new V().crossVectors(side,ax).normalize();if(up.y<0)up.negate();nrm=up;
   for(let a=.5;a<=1.001;a+=.0625)for(const l of [-.6,-.3,0,.3,.6]){const r=.095,ang=l;S.push({p:h.clone().addScaledVector(ax,a*Lx).addScaledVector(up,r*Math.cos(ang)+.006).addScaledVector(side,r*Math.sin(ang)),n:up.clone().multiplyScalar(Math.cos(ang)).addScaledVector(side,Math.sin(ang))});}}
  else{const A=J[own+'-ankle'],a=f.toe[li],E=BOOT,fw=new V(0,-Math.sin(a),Math.cos(a)),up=new V(0,Math.cos(a),Math.sin(a)),sx=new V(1,0,0);nrm=up;
   for(let lz=E.cz-E.rz*.85;lz<=E.cz+E.rz*.9;lz+=.025)for(const lx of [-.045,-.02,0,.02,.045]){const q=1-(lx/E.rx)**2-((lz-E.cz)/E.rz)**2;if(q<=.05)continue;const ly=E.cy+E.ry*Math.sqrt(q),n=new V(lx/E.rx**2,(ly-E.cy)/E.ry**2,(lz-E.cz)/E.rz**2).normalize();
    const wn=sx.clone().multiplyScalar(n.x).addScaledVector(up,n.y).addScaledVector(fw,n.z);S.push({p:A.clone().addScaledVector(sx,lx).addScaledVector(up,ly).addScaledVector(fw,lz).addScaledVector(wn,.006),n:wn});}}
  let sv=0,N=0;
  for(const s of S){if(s.p.distanceTo(f.ball)<R+.004)continue;const d=s.p.clone().sub(cam.position),L=d.length();d.normalize();if(-d.dot(s.n)<.05)continue;N++;
   const q=px(s.p);if(q.y>barTop)continue;if(Math.min(hit(cam.position,d,others),hit(cam.position,d,arms),rs(cam.position,d,f.ball,R))<L-.005)continue;sv++;}
  const cp=f.ball.clone().addScaledVector(nrm,-R),elev=Math.asin(Math.max(-1,Math.min(1,cam.position.clone().sub(cp).normalize().dot(nrm))))*180/Math.PI;res.elev.push(elev);if(elev>CONTACT_ELEV)res.c.push(`${f.p.toFixed(3)}(${t.part} contact elev ${elev.toFixed(0)}deg)`);
  const surfV=N?sv/N:0;res.surf.push(surfV);if(surfV<SURF_MIN||ballV<.7)res.c.push(`${f.p.toFixed(3)}(${t.part} ${(surfV*100).toFixed(0)} ball ${(ballV*100).toFixed(0)})`);});
 // l: the loop seam (pass 1's last frame -> pass 2's first frame moves like any other step)
 const i1=run.frames.findIndex(f=>f.pass===1),A=run.frames[i1-1],Bf=run.frames[i1],Cf=run.frames[i1+1];let seam=0;
 for(const nme of JN){const a=A.j[nme],b=Bf.j[nme],c=Cf.j[nme];seam=Math.max(seam,Math.hypot(b.x-(a.x+c.x)/2,b.y-(a.y+c.y)/2,b.z-(a.z+c.z)/2));}
 // (batch 4b) the BALL across the viewer's seam (SkillMoveViewer wraps a seamless clip straight from p 1 to p 0): at 0.5x and 0.25x
 // (one drawn frame at 30 fps = 1/60 s / 1/120 s of clip time) the frame across the seam moves like its neighbours: position
 // second difference vs the in-flight one (g h^2) <= 1 mm, velocity jump (one-sided differences) <= 0.05 m/s.
 let bSeam=0,vSeam=0;if(run.clip.seamless){const ff=SO.createSoloFrame(),ctx=run.ctx,at=p=>{SO.sampleSolo(run.clip,p,side,ctx,ff);return new V(ff.ball.x,ff.ball.y,ff.ball.z);};
  for(const rate of [.5,.25]){const h=rate/30,q=h/run.clip.seconds,a=at(1-q),b=at(1),c=at(q),b0=at(0);
   bSeam=Math.max(bSeam,b.distanceTo(b0),Math.abs(c.clone().add(a).sub(b.clone().multiplyScalar(2)).length()-9.81*h*h));
   const va=b.clone().sub(a).divideScalar(h),vc=c.clone().sub(b0).divideScalar(h);vSeam=Math.max(vSeam,va.distanceTo(vc)-9.81*h);}}
 res.bSeam=bSeam;res.vSeam=vSeam;
 const mn=a=>a.length?Math.min(...a):1,fails=[];
 if(bSeam>.001||vSeam>.05)fails.push(`l: ball seam ${(bSeam*1000).toFixed(2)} mm / ${vSeam.toFixed(3)} m/s (max 1 mm / 0.05)`);
 if(res.a.length)fails.push(`a: bean margin < 4 % on ${res.a.length} frames (min ${(res.minMarg*100).toFixed(1)} %)`);if(res.b.length)fails.push(`b: ball out on ${res.b.length} frames`);
 if(res.f.length)fails.push(`f: ball over the head's disc on ${res.f.length} frames (closest ${res.fMin.toFixed(1)} px)`);
 if(res.c.length)fails.push(`c: ${res.c.slice(0,4).join(' ')}`);if(res.e.length)fails.push(`e: bean < 45 % at ${res.e.length} touch frames`);if(res.o.length)fails.push(`o: ${res.o.slice(0,4).join(' ')}`);
 if(seam>.035)fails.push(`l: loop seam residual ${(seam*1000).toFixed(0)} mm (max 35)`);
 const line=`${id} ${side<0?'R':'L'} ${stageKey} ${view} th ${a.theta.toFixed(2)} ph ${a.phi.toFixed(2)} | margin min ${(res.minMarg*100).toFixed(1)}% | touch surface min ${(mn(res.surf)*100).toFixed(0)}% ball min ${(mn(res.ballV)*100).toFixed(0)}% | contact elev max ${Math.max(...res.elev).toFixed(0)}deg | o max ${(res.oMax*100).toFixed(0)}% | bean ${(mn(res.hgt)*100).toFixed(0)}% | head gap ${res.fMin.toFixed(0)} px | seam ${(seam*1000).toFixed(1)} mm, ball ${(res.bSeam*1000).toFixed(2)} mm ${res.vSeam.toFixed(3)} m/s`;
 return {fails,line};}

module.exports={play,evaluate,AIR_GATED};
if(require.main===module){
 const [idA,sideA,stA]=process.argv.slice(2),ids=idA?[idA]:AIR_GATED,bad=[];
 for(const id of ids)for(const side of (sideA?[Number(sideA)]:[-1,1])){const run=play(id,side);for(const st of (stA?[stA]:['390','375'])){const e=evaluate(run,id,side,st);console.log(e.line);for(const x of e.fails)console.log('   '+x);if(e.fails.length)bad.push(`${id} ${side<0?'R':'L'} ${st}`);}}
 if(bad.length){console.log(`skill-move-framing-air: FAIL ${bad.length}: ${bad.join(', ')}`);process.exit(idA?0:1);}
 console.log(`skill-move-framing-air: ${ids.join(', ')} pass a, b, c, e, f, o, l in their default views, both feet, 390x844 + 375x667`);}
