// Move-library quality gate (lib/graphics/skillClearance.ts; move polish + the Nov 26 2026 audit, skill-moves/audit/MOVES-AUDIT.md § 8.2).
// Owner: "the foot is going through the ball. this shouldn't happen" / "this should be smooth and accurate".
// Every built ground move and every solo ball skill, both foot sides, is played on the SOLVED house bean the way the viewer plays
// it (fixed 1/60 s steps, then the run-out; again at 1/240 s for slow motion), and measured on the row the limb shader draws from
// (the real boot frame with its yaw / roll / pitch, the real leg curve). Checks (audit ids):
//  A1  ball clearance: no boot / shin / thigh / body overlaps the ball as drawn (>= 5 mm of air), nor by more than 5 mm with the
//      legs 10 % thicker (CLEARANCE_MARGIN); the touching boot may press <= 8 mm inside its contact window; the leg that is not
//      playing keeps >= 20 mm; at each contact the boot really meets the ball (gap <= 20 mm); the viewer's safety net never fires.
//  A3  the ball never sinks into the grass.                A4  a planted (support) boot drifts <= 10 mm.
//  A5  no pops: per 1/60 s step, residual from the neighbours' midpoint: pelvis 8, head 12, hands 25, knees / ankles 35 mm.
//  A6  turn rate <= 540 deg/s, no support swap above 200 deg/s.
//  A7  the ball's speed jumps (> 1 m/s per step) only at a listed contact.
//  A8  the boot drives the ball: boot speed along the ball's exit = 0.8 to 1.3 x the launch speed, direction cosine >= 0.7 (sole 0.5).
//  A9  no overtaking: after a touch the ankle stays >= R + 7 cm from the ball centre until the ball is 0.5 m away or the next touch.
//  A10 contact surface: the ball centre in the boot's own frame is within 40 mm of the authored surface offset.
//  A11 live ball: the ball is dead (< 0.05 m/s) for <= 15 % of the move before the first touch.
//  A13 the defender challenges: comes within 0.6 m of the ball (not the nutmeg).   A14 and ends beaten.
//  A15 mirror: both feet measure the same (5 mm).  A16 solo loop seam (2 mm).  A19 no dead hold > 0.10 s inside the move.
//  A20 the touch AS DRAWN (polish 5): at each contact the patch of the drawn boot the contact names is on the ball (<= 6 mm; <= 8 mm on
//      every frame of a carried touch), faces it (<= 12 deg) and a sole sits on the crown (<= 20 deg). A1's "gap" is the NEAREST part of the boot.
//  A21 one boot path at any step (polish 5): at each touch and through a carried touch the 1/60 s and 1/240 s runs agree within 5 mm.
//  A22 ball truth between touches (dec4g): between touches the ball only rolls (slows 0.2-1.5 m/s^2, never speeds up or turns, rest is
//      rest); a velocity change sits on a listed touch whose patch is on the ball (<= 1.5 mm) and goes along the boot's motion.
//  A2  limb-limb (polish 2): shins, boots and knees of the two legs never overlap; a hand never enters a thigh.
//  A17 solo touch count (polish 2): the ball's bounces = the counter's touches.
//  A25 air ball truth (batch 4): a juggling clip's ball flies under one g between contacts, each contact's surface meets the ball
//      on the solved bean (8 mm in .. 6 mm off), apexes between knee and chest (see airTruth).
//  A26 leg vs body (batch 4c): in a juggling clip no knee, shin or drawn boot of either leg enters the body egg
//      (the bean's thighs sit inside the egg by construction).
// NOT automated here (see the polish-2 HANDOFF): A12 step assertions, A13 commit timing (needs an authored fake peak), A18 camera visibility.
// Run: node tests/skill-move-clearance.cjs [--report] [--a5tab] [--only=a,b] [--json=file] [--why] [--trace=move --from= --to= --every= --side=]
//      --report prints the tables and never fails;  MOVES_FILE=<path> measures another copy of skillMoves.ts (the "before" table).
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm'),path=require('node:path'),T=require('three');
const ROOT=path.resolve(__dirname,'..'),GRAPHICS=path.join(ROOT,'lib/graphics'),MOVES_TS=path.join(GRAPHICS,'librarySkillMoves.ts');
const loaded=new Map();
function load(file){file=path.resolve(file);if(loaded.has(file))return loaded.get(file);const m={exports:{}};loaded.set(file,m.exports);const dir=path.dirname(file);
 let src=fs.readFileSync(file===MOVES_TS&&process.env.MOVES_FILE?process.env.MOVES_FILE:file,'utf8');
 if(file===MOVES_TS&&!/export function skillSupport/.test(src))src+='\nexport function skillSupport(type:SkillMove,progress:number,side:-1|1):-1|0|1{const d=MOVES[type],hv=d.hold?kf(Math.min(1,Math.max(0,progress)),d.hold):0;return hv>.5?(-side as -1|1):hv<-.5?side:0;}\n';
 vm.runInNewContext(ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,require:n=>n.startsWith('.')?load(path.resolve(dir,n+'.ts')):require(n),console,Math,Map,WeakMap,Set,Float64Array,Float32Array,URLSearchParams});return m.exports;}
const style=load(path.join(GRAPHICS,'characterStyle.ts'));
const {createPlayer}=load(path.join(GRAPHICS,'libraryPlayer.ts'));
const S=load(MOVES_TS),SO=load(path.join(GRAPHICS,'soloSkills.ts')),FT=load(path.join(GRAPHICS,'freestyleTricks.ts'));
const B=load(path.join(GRAPHICS,'libraryBeanSkin.ts')),C=load(path.join(GRAPHICS,'skillClearance.ts'));
// The limbs are measured AS DRAWN with the owner's default look (Nov 26 2026: thigh +22 %, kneecap, upper arm +22 %; beanSkin LOOK_DEFAULT on the
// review branch). skillClearance reads the same uniform the limb shader does; on a base whose default is still 0 the gate sets it here. --look=0: the old thin limbs.
{const v=B.BEAN_FORM.uBeanLimb.value;if(process.argv.includes('--look=0'))B.setBeanLimbLook({thigh:0,knee:0,arm:0,elbow:0});else if(v.x+v.y+v.z+v.w===0)B.setBeanLimbLook({thigh:.22,knee:1,arm:.22,elbow:0});}
const LIMB_T=B.BEAN_FORM.uBeanLimb.value.x,SHIN2=.1*(1+LIMB_T*B.BEAN_LIMB_LOOK.calf); // A2: two shins (r 50 mm each, + the look's calf)
// RIG_ID=<id> (batch 2 + 4b, test-only): every bean is built with that rig id (e.g. RIG_ID=you, the viewer's own bean) instead of the per-move ids
const arg=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.split('=')[1],REPORT=process.argv.includes('--report'),ONLY=arg('only')?.split(',');
const FINE=process.argv.includes('--fine'),RATE=process.argv.includes('--rate'),TRACE=arg('trace'),TSTEP=Number(arg('every')??3),TSIDE=Number(arg('side')??1),WHY=process.argv.includes('--why'),FROM=Number(arg('from')??-1),TO=Number(arg('to')??9);
const GROUND=['cruyffTurn','stepover','dragBack','insideCut','bodyFeint','scissors','fakeShot','nutmeg','outsideCut','croqueta','roulette','elastico'];
// (dec4m) every touch of a move: its keyed contacts AND its touches in the gait (skillTouches: the run-out's second touch, p > 1)
// (dec4m) LAB = test-only moves (librarySkillMoves SKILL_LAB: the plain straight dribble), played and checked like a move, must pass everything
const LAB=Object.keys(S.SKILL_LAB??{}),SPEC=k=>S.SKILL_MOVES[k]??S.SKILL_LAB?.[k];
const ALLC=new Map([...GROUND,...LAB].map(k=>[SPEC(k),S.skillAllContacts?S.skillAllContacts(k):SPEC(k).contacts])),allc=sp=>ALLC.get(sp)??sp.contacts;
const UNDER_END=.6,R=S.SKILL_BALL_RADIUS,TAIL_S=.8,WARM=40,PARTS=C.CLEAR_PARTS,DT=1/60;
{const E=C.BOOT_ELLIPSOID,n=v=>String(v).replace('0.','.');assert(fs.readFileSync(path.join(GRAPHICS,'libraryBeanSkin.ts'),'utf8').includes(`ellipsoidPart(0,${n(E.cy)},${n(E.cz)},${n(E.rx)},${n(E.ry)},${n(E.rz)},`),'BOOT_ELLIPSOID mirrors beanSkin\'s boot');}
for(const k of GROUND)assert(S.SKILL_MOVES[k]?.steps,k+': a built library move');
assert(Object.keys(S.SKILL_MOVES).filter(k=>S.SKILL_MOVES[k].steps).every(k=>GROUND.includes(k)),'every library move (a move with steps) is in the list');

// --pins=<move>: for each contact, the ankle the touch needs (authored rig frame, side +1: x z, cm) at the touch and on the approach line 0.06 / 0.12 s before, and the ball's exit speed
if(arg('pins')){const k=arg('pins'),sp=S.SKILL_MOVES[k],sec=sp.seconds,loc=(p,w)=>{const f=S.skillFrame(k,p,1),c=Math.cos(f.heading),s=Math.sin(f.heading),dx=w.x-f.x,dz=w.z-f.z;return [dx*c-dz*s,dx*s+dz*c];};
 for(const c of sp.contacts){const b0={...S.skillBall(k,c.p,1)},e=2/60/sec,b1={...S.skillBall(k,c.p+e,1)},v=[(b1.x-b0.x)*30,(b1.z-b0.z)*30],off=S.skillSurfaceOffset(c.surface,c.leg==='s'?1:-1),a=S.skillFootYaw(k,c.p,c.leg)*(c.leg==='s'?1:-1),ox=off[0]*Math.cos(a)+off[2]*Math.sin(a),oz=-off[0]*Math.sin(a)+off[2]*Math.cos(a);
  const at=t=>{const p=c.p-t/sec,[x,z]=loc(p,{x:b0.x-v[0]*t*1.08,z:b0.z-v[1]*t*1.08});return `p ${p.toFixed(3)}: ${((x-ox)*100).toFixed(0)} ${((z-oz)*100).toFixed(0)}`;};
  console.log(`${k} ${c.p} ${c.leg} ${c.surface}: exit ${Math.hypot(...v).toFixed(1)} m/s | touch ${at(0)} | ${at(.06)} | ${at(.12)}`);}
 process.exit(0);}
function bean(id){style.setCharacterStyle('bean');const r=createPlayer(id,'home');style.setCharacterStyle(undefined);const skin=B.beanSkinOf(r);assert(skin,'the house bean has a bean skin');return {r,skin};}
// --gait=<m/s>: the A5 residuals (mm per 1/60 s step) of the ordinary run at that speed, no skill move: the floor a run-out can reach
if(arg('gait')){const v=Number(arg('gait')),{r}=bean('clr-gait'),Wp=n=>r.root.getObjectByName(n).getWorldPosition(new T.Vector3()),F=[];let el=0,z=0;
 for(let i=0;i<200;i++){el+=1/60;const sp=Math.min(v,v*i/30);z+=sp/60;r.update(0,z,1/60,el,false,{facing:0});r.root.updateMatrixWorld(true);const a=new T.Vector3(),h=new T.Vector3();r.handPositions(a,h);if(i>60)F.push({ank:[Wp('left-ankle'),Wp('right-ankle')],knee:[Wp('left-knee'),Wp('right-knee')],pelvis:[Wp('player-pelvis')],head:[Wp('player-head')],hand:[a,h]});}
 const out={};for(const j of ['pelvis','head','hand','knee','ank']){let m=0,ymax=0;for(let i=1;i<F.length-1;i++)for(let s=0;s<F[i][j].length;s++){const a=F[i-1][j][s],q=F[i][j][s],c=F[i+1][j][s];m=Math.max(m,Math.hypot(q.x-(a.x+c.x)/2,q.y-(a.y+c.y)/2,q.z-(a.z+c.z)/2));ymax=Math.max(ymax,q.y);}out[j]=(m*1000).toFixed(0)+' mm (top '+(ymax*100).toFixed(0)+' cm)';}
 console.log('plain run at',v,'m/s:',JSON.stringify(out));process.exit(0);}
const inv=new T.Matrix4(),bv=new T.Vector3(),cm=C.createClearance(),c1=C.createClearance(),nudge={x:0,y:0,z:0};
const W=(r,n)=>r.root.getObjectByName(n).getWorldPosition(new T.Vector3());
// --trace: the solved timeline: ball and ankles in ROOT space (cm), each part's gap (mm), * = may touch
function trace({skin},p,mask){const d=skin.data,f=B.BD.frames,c=v=>(v*100).toFixed(0).padStart(4),an=k=>`${c(d[(f+3*k)*4+3])}${c(d[(f+3*k+2)*4+3])}${c(d[(f+3*k+1)*4+3])}`;
 console.log(`p ${p.toFixed(3)} ball x z y ${c(bv.x)}${c(bv.z)}${c(bv.y)} | ankL ${an(2)} | ankR ${an(3)} | `+PARTS.map((n,i)=>n+(mask>>i&1?'*':' ')+(cm.d[i]*1000).toFixed(0).padStart(4)).join(' '));}
function why(run,i,kind,d,p,{skin}){if(!WHY||run.dt<.01)return;const key=kind+PARTS[i],L=run.why,last=L.findLast(x=>x.key===key&&p-x.p1<.03);
 const c=v=>(v*100).toFixed(0),f=B.BD.frames+3*(2+(i%2)),D=skin.data,at=`ball ${c(bv.x)},${c(bv.z)} ank ${c(D[f*4+3])},${c(D[(f+2)*4+3])},y${c(D[(f+1)*4+3])}`;
 if(last){last.p1=p;if(d<last.d){last.d=d;last.pw=p;last.at=at;}}else L.push({key,p0:p,p1:p,d,pw:p,at});}
function measure(run,b,ball,mask,p,phase){
 const {r,skin}=b;r.root.updateMatrixWorld(true);skin.sync();inv.copy(r.root.matrixWorld).invert();bv.set(ball.x,ball.y,ball.z).applyMatrix4(inv);
 C.beanClearance(skin.data,bv.x,bv.y,bv.z,R,cm);C.beanClearance(skin.data,bv.x,bv.y,bv.z,R,c1,1);
 const fired=C.clearanceNudge(c1,mask,nudge);if(fired>run.net.depth)run.net={depth:fired,p,phase};
 for(let i=0;i<7;i++){
  const touching=mask>>i&1,d=Math.min(cm.d[i]+.005,c1.d[i]-.005),slot=touching?run.touch:run.free; // one number: < 0 breaks A1 (5 mm inside when 10 % thicker, or < 5 mm of air as drawn)
  if(touching){if(c1.d[i]<slot[i].d)slot[i]={d:c1.d[i],p,phase};if(c1.d[i]<-C.CONTACT_OVERLAP)why(run,i,'press ',c1.d[i],p,b);}
  else{if(d<slot[i].d)slot[i]={d,p,phase};if(d<0)why(run,i,'in ',d,p,b);}
  if(i<6&&!touching){const side=i%2,legBits=0b010101<<side,playing=run.legPlays[side],otherOn=mask&~legBits&63;if(!playing||otherOn){if(c1.d[i]<run.idle[i].d)run.idle[i]={d:c1.d[i],p,phase};if(c1.d[i]<.02&&d>=0)why(run,i,'near ',c1.d[i],p,b);}}
 }
 if(ball.y-R<run.grass.d)run.grass={d:ball.y-R,p,phase};
}
// A20: the touch on the boot AS DRAWN (skillClearance.ts bootSurfaceContact; uses the ball of the last measure()): the air between the ball and
// the patch of the drawn boot the contact NAMES, how squarely that patch faces the ball, and (sole) how far from the crown of the ball it sits
const bcon=C.createBootContact();
function drawn({skin},part,surface){C.bootSurfaceContact(skin.data,part,S.skillSurfaceOffset(surface,part?1:-1),bv.x,bv.y,bv.z,R,bcon);const k=Math.hypot(bcon.x-bv.x,bcon.y-bv.y,bcon.z-bv.z)||1;
 return {patch:bcon.patch,tilt:bcon.tilt,mesh:bcon.mesh,crown:Math.acos(Math.min(1,Math.max(-1,(bcon.y-bv.y)/k)))};}
const blank=()=>PARTS.map(()=>({d:Infinity,p:0,phase:''}));
const lbTmp={d:0,side:0,part:'thigh'};
const newRun=(name,side,legPlays,dt)=>({name,side,legPlays,dt,legBody:{d:Infinity,p:0,part:'',leg:''},free:blank(),touch:blank(),idle:blank(),grass:{d:Infinity,p:0},net:{depth:0,p:0},hits:[],drawn:[],carry:[],why:[],frames:[]});
function snap(run,{r,skin},p,ball,extra){if(run.dt<.01){run.frames.push({p,ball:{...ball},ank:[W(r,'left-ankle'),W(r,'right-ankle')]});return;}const a=new T.Vector3(),h=new T.Vector3();r.handPositions(a,h);
 const D=skin.data,f=B.BD.frames,fr=k=>{const o=f+3*k;return [0,1,2].map(i=>[D[(o+i)*4],D[(o+i)*4+1],D[(o+i)*4+2],D[(o+i)*4+3]]);};
 const toe=k=>{const M=fr(k);return r.root.localToWorld(new T.Vector3(M[0][3]+M[0][2]*.15+M[0][1]*-.03,M[1][3]+M[1][2]*.15+M[1][1]*-.03,M[2][3]+M[2][2]*.15+M[2][1]*-.03));};
 run.frames.push({p,toe:[toe(2),toe(3)],ball:{...ball},bl:bv.clone(),ank:[W(r,'left-ankle'),W(r,'right-ankle')],knee:[W(r,'left-knee'),W(r,'right-knee')],pelvis:W(r,'player-pelvis'),head:W(r,'player-head'),hand:[a,h],boot:[fr(2),fr(3)],...extra});}

function playMove(type,side,dt){
 const spec=SPEC(type),b=bean(process.env.RIG_ID||'clr-'+type),r=b.r,run=newRun(type,side,[0,1].map(i=>allc(spec).some(c=>((c.leg==='s'?side:-side)<0?0:1)===i)),dt);
 const start={x:0,z:0,yaw:0},at={x:0,z:0},ball={x:0,y:R,z:0},m={facing:0};let el=0;
 S.applySkill(m,type,0,side,start,at,ball);m.skill=undefined;
 // (dec4g) a move that starts mid-jog (entryV) warms up on its lead-in line at that speed, the move held at p 0 (skillLeadIn)
 const lead={x:0,z:0,facing:0},START=S.skillStart?S.skillStart(type):0;
 // (dec4n) a move with a solved lead-in dribble warms up on its own table (skillWarm .. skillStart, not measured) and is measured from skillStart
 if(START<0){const n0=Math.round(spec.seconds/dt),W0=S.skillWarm(type),iW=Math.round(W0*n0),iS=Math.round(START*n0);for(let i=iW;i<iS;i++){el+=dt;S.applySkill(m,type,i/n0,side,start,at,ball);m.resumePose=i===iW||undefined;r.update(at.x,at.z,dt,el,false,m);}m.resumePose=undefined;}
 else for(let i=0;i<WARM;i++){el+=DT;if(S.skillLeadIn?.(type,side,start,i,WARM,DT,lead))r.update(lead.x,lead.z,DT,el,false,{facing:lead.facing,turnSmoothing:60,skill:{type,progress:0,side},resumePose:i===0||undefined});else r.update(0,0,DT,el,false,{facing:0,turnSmoothing:60});}
 const n=Math.round(spec.seconds/dt),prev={x:0,z:0},prevB={x:0,y:0,z:0};let lastP=-1;
 // (dec4m) a move with a solved run-out (skillEnd > 1) plays ON through it with the skill field set (its touches in the gait live)
 const END=S.skillEnd?S.skillEnd(type):1,nEnd=Math.round(END*n);
 for(let i=Math.round(START*n);i<=nEnd;i++){const p=i<=n?Math.min(1,i/n):Math.min(END,i/n);
  if(i===n)S.applySkill(m,type,1-dt/spec.seconds,side,start,prev,prevB);
  const alive=S.applySkill(m,type,p,side,start,at,ball);el+=dt;r.update(at.x,at.z,dt,el,false,m);if(!alive&&p>=END-1e-9)m.skill=undefined;
  const mask=C.moveContactMask(allc(spec),spec.seconds,p,side);measure(run,b,ball,mask,p,p>1?'run-out':p<0?'lead-in':'move');
  snap(run,b,p,ball,{support:S.skillSupport(type,p,side),heading:S.skillFrame(type,p,side).heading,def:S.skillDefender(type,p,side)&&{...S.skillDefender(type,p,side)},root:{...at}});
  if(arg('lag')===type&&side>0&&dt>.01){const L=r.root.userData.bootLag;if((L[0]>.006||L[1]>.006)&&p>=FROM&&p<=TO)console.log(`lag p ${p.toFixed(3)} L ${(L[0]*1000).toFixed(0)} R ${(L[1]*1000).toFixed(0)} mm`);L[0]=L[1]=0;} // --lag=<move>: where the acceleration limit leaves a held boot behind its keyed target
  if(TRACE===type&&side===TSIDE&&(dt>.01)!==FINE&&i%(FINE?TSTEP*4:TSTEP)===0&&p>=FROM&&p<=TO)trace(b,p,mask);
  for(const c of allc(spec)){const part=(c.leg==='s'?side:-side)<0?0:1,at=Math.abs(p-c.p)<.5/n;let end=c.to??c.p;for(const x of allc(spec))if(x.p>c.p&&x.leg===c.leg&&x.surface===c.surface&&(x.p-c.p)*spec.seconds<C.CONTACT_CARRY){end=Math.max(end,x.p);break;}
   if(at)run.hits.push({p:c.p,part,gap:c1.d[part],c,i:run.frames.length-1});
   // A20 is read on the first frame AT OR AFTER the touch (a touch falls between two frames; on the frame before it the ball still has its old velocity and the boot is on its way in)
   const first=p>=c.p-1e-9&&lastP<c.p-1e-9;if(!first&&!(p>c.p&&p<=end+1e-9))continue;const d=drawn(b,part,c.surface);
   if(first)run.drawn.push({c,part,at:p,i:run.frames.length-1,...d});else if(!run.carry.some(x=>x.c===c&&x.patch>=d.patch))run.carry=[...run.carry.filter(x=>x.c!==c),{c,part,at:p,...d}];}
  lastP=p;
 }
 // the viewer's run-out: the end velocity of the root decays by exp(-2.4 t) for TAIL_S; the ball rolls on at SKILL_ROLL_DECEL (dec4g)
 const v={x:(at.x-prev.x)/dt,z:(at.z-prev.z)/dt,bx:(ball.x-prevB.x)/dt,bz:(ball.z-prevB.z)/dt};
 // (dec4i) the burst run-out (librarySkillMoves skillRunOut: the bean accelerates onto the ball's line, ends when it has caught up)
 const ro=END>1?null:S.skillRunOut?{x:at.x,z:at.z,vx:v.x,vz:v.z,bx:ball.x,bz:ball.z,bvx:v.bx,bvz:v.bz,t:0,face:m.facing??0,tmax:S.skillRunOutMax?.(type)}:null;
 for(let t=0;END>1?false:ro?!S.skillRunOutDone(ro):t<TAIL_S;t+=dt){el+=dt;if(ro){S.skillRunOut(ro,dt);at.x=ro.x;at.z=ro.z;ball.x=ro.bx;ball.z=ro.bz;m.facing=ro.face;}else{const k=Math.exp(-dt*2.4);at.x+=v.x*dt;at.z+=v.z*dt;v.x*=k;v.z*=k;if(S.skillRollTail)S.skillRollTail(v,dt);ball.x+=v.bx*dt;ball.z+=v.bz*dt;if(!S.skillRollTail){v.bx*=k;v.bz*=k;}}const p=1+(t+dt)/spec.seconds;
  r.update(at.x,at.z,dt,el,false,m);measure(run,b,ball,0,p,'run-out');snap(run,b,p,ball,{support:0,heading:S.skillFrame(type,1,side).heading,root:{...at}});
  if(TRACE===type&&side===TSIDE&&dt>.01&&Math.round(t/dt)%(TSTEP*2)===0&&p>=FROM&&p<=TO)trace(b,p,0);}
 r.dispose();return run;
}
function playSolo(id,side,dt){
 const sk=SO.SOLO_SKILLS[id],clip=sk.rep,b=bean(process.env.RIG_ID||'clr-'+id),r=b.r,legs=r.profile.legs,sc=Math.abs(r.root.scale.y)||1,pr=.88+(legs-1)*.83;
 const cx=SO.createSoloCtx({legs,pelvisRest:pr,headTop:r.headTop!==undefined?r.headTop/sc:pr+1.01,ground:r.root.userData.beanBody?.ground??FT.CLASSIC_GROUND}),f=SO.createSoloFrame();
 const beats=clip.def.beats,run=newRun(id,side,[0,1].map(i=>beats.some(q=>q.s!==0&&q.c!=='ground'&&(q.s*side>0?1:0)===i)),dt);
 const n=Math.round(clip.seconds/dt),m={facing:0},ball={x:0,y:0,z:0};
 SO.sampleSolo(clip,0,side,cx,f);m.trick=f.pose;for(let i=0;i<WARM;i++)r.update(0,0,DT,100,false,m);
 for(let i=0;i<=n;i++){const p=i/n;SO.sampleSolo(clip,p,side,cx,f);m.trick=f.pose;r.update(0,0,dt,100+p*clip.seconds,false,m);
  ball.x=f.ball.x;ball.y=f.ball.y;ball.z=f.ball.z;measure(run,b,ball,C.soloContactMask(beats,clip.def.starts,p*clip.seconds,side),p,'move');snap(run,b,p,ball,{});
  if(clip.jug){C.legBodyClearance(b.skin.data,lbTmp);if(lbTmp.d<run.legBody.d)run.legBody={d:lbTmp.d,p,part:lbTmp.part,leg:lbTmp.side?'right':'left'};}}
 r.dispose();return run;
}

// ------------------------------------------------------------------ the motion checks (1/60 s run)
function segseg(p1,q1,p2,q2){const d1=new T.Vector3().subVectors(q1,p1),d2=new T.Vector3().subVectors(q2,p2),r=new T.Vector3().subVectors(p1,p2),a=d1.dot(d1),e=d2.dot(d2),f=d2.dot(r);let s=0,t=0;
 if(a<1e-9&&e<1e-9)return r.length();if(a<1e-9)t=Math.min(1,Math.max(0,f/e));else{const c=d1.dot(r);if(e<1e-9)s=Math.min(1,Math.max(0,-c/a));else{const b=d1.dot(d2),den=a*e-b*b;s=den>1e-9?Math.min(1,Math.max(0,(b*f-c*e)/den)):0;t=(b*s+f)/e;if(t<0){t=0;s=Math.min(1,Math.max(0,-c/a));}else if(t>1){t=1;s=Math.min(1,Math.max(0,(b-c)/a));}}}
 return new T.Vector3().copy(p1).addScaledVector(d1,s).sub(new T.Vector3().copy(p2).addScaledVector(d2,t)).length();}
const hd=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),d3=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),mmf=v=>(v*1000).toFixed(0);
function motionChecks(kind,k,side,run,fail){
 const F=run.frames,spec=kind==='move'?SPEC(k):null,sec=spec?spec.seconds:SO.SOLO_SKILLS[k].rep.seconds,out={};
 // A5 pops
 const lim={pelvis:.008,head:.012,hand:.025,knee:.035,ank:.035},pop={v:0};
 for(let i=1;i<F.length-1;i++)for(const j of Object.keys(lim))for(const [a,q,c] of (Array.isArray(F[i][j])?[0,1].map(s=>[F[i-1][j][s],F[i][j][s],F[i+1][j][s]]):[[F[i-1][j],F[i][j],F[i+1][j]]])){
  const res=Math.hypot(q.x-(a.x+c.x)/2,q.y-(a.y+c.y)/2,q.z-(a.z+c.z)/2);if(res/lim[j]>pop.v)pop.v=res/lim[j],pop.at=`${j} ${mmf(res)} mm at p ${F[i].p.toFixed(3)} (limit ${mmf(lim[j])})`;if(res>lim[j]&&res>(pop[j]?.r??0))pop[j]={r:res,p:F[i].p};}
 if(arg('ank')===k&&side>0)for(const f of F)if(f.p>=FROM&&f.p<=TO)console.log(`ank p ${f.p.toFixed(3)} sup ${f.support} L ${[f.ank[0].x,f.ank[0].y,f.ank[0].z].map(mmf).join(' ')} | R ${[f.ank[1].x,f.ank[1].y,f.ank[1].z].map(mmf).join(' ')} | pelvis ${[f.pelvis.x,f.pelvis.y,f.pelvis.z].map(mmf).join(' ')} | head ${(f.heading*57.3).toFixed(0)}`);
 if(arg('popsof')===k&&side>0)for(let i=1;i<F.length-1;i++){const o=[];for(const j of ['pelvis','head','hand'])for(const [a,q,c] of (Array.isArray(F[i][j])?[0,1].map(s=>[F[i-1][j][s],F[i][j][s],F[i+1][j][s]]):[[F[i-1][j],F[i][j],F[i+1][j]]])){const res=Math.hypot(q.x-(a.x+c.x)/2,q.y-(a.y+c.y)/2,q.z-(a.z+c.z)/2);if(res>lim[j]*.8)o.push(`${j} ${mmf(res)} (dx ${mmf(q.x-(a.x+c.x)/2)} dy ${mmf(q.y-(a.y+c.y)/2)} dz ${mmf(q.z-(a.z+c.z)/2)})`);}if(o.length)console.log(`popsof p ${F[i].p.toFixed(3)} ${o.join(' | ')}`);} // --popsof=<move>: pelvis / head / hand residuals near or over the limit
 if(process.argv.includes('--pops='+k)&&side>0)for(let i=1;i<F.length-1;i++){const r=j=>Math.max(...[0,1].map(s=>{const a=F[i-1][j][s],q=F[i][j][s],c=F[i+1][j][s];return Math.hypot(q.x-(a.x+c.x)/2,q.y-(a.y+c.y)/2,q.z-(a.z+c.z)/2);}));if(r('ank')>.035||r('knee')>.035)console.log(`pop p ${F[i].p.toFixed(3)} sup ${F[i-1].support}>${F[i].support}>${F[i+1].support} ank ${mmf(r('ank'))} knee ${mmf(r('knee'))} ankL y ${mmf(F[i].ank[0].y)} ankR y ${mmf(F[i].ank[1].y)}`);}
 if(pop.v>1)pop.at=Object.keys(lim).filter(j=>pop[j]).map(j=>`${j} ${mmf(pop[j].r)} mm @ ${pop[j].p.toFixed(3)}`).join(', ')+' (limits pelvis 8, head 12, hand 25, knee / ankle 35)';
 out.A5=pop.v<=1?'':pop.at;
 // A19 dead holds
 {let runLen=0,worst=0,at=0;for(let i=1;i<F.length;i++){if(F[i].p>1||F[i].p<.02){runLen=0;continue;}
   const still=['pelvis','head'].every(j=>d3(F[i][j],F[i-1][j])<.002)&&['ank','knee','hand'].every(j=>[0,1].every(s=>d3(F[i][j][s],F[i-1][j][s])<.002))&&d3(F[i].ball,F[i-1].ball)<.002;
   runLen=still?runLen+1:0;if(runLen>worst){worst=runLen;at=F[i].p;}}
  out.A19=worst*DT<=.1?'':`nothing moves for ${(worst*DT).toFixed(2)} s up to p ${at.toFixed(2)}`;}
 // A7 ball continuity (speed jump > 1 m/s per step away from a contact)
 const sp=F.map((f,i)=>i?d3(f.ball,F[i-1].ball)/DT:0);
 if(spec){let bad='';for(let i=2;i<F.length;i++){const dv=sp[i]-sp[i-1];if(Math.abs(dv)>1&&!allc(spec).some(c=>Math.abs(F[i].p-c.p)*sec<=2.2*DT)){bad=`ball speed ${sp[i-1].toFixed(1)} -> ${sp[i].toFixed(1)} m/s at p ${F[i].p.toFixed(3)} with no touch`;break;}}out.A7=bad;}
 // A2 limb-limb (radii with the drawn limb look: calf + 7.7 %, thigh + 22 % at the hip tapering to + 10 % at the knee): shins (r 50 mm), boots (ankle to toe, r 50), knees (r 55): the two legs never overlap; a hand (r 45) never enters a thigh's line (knee to pelvis side, r 70)
 {let worst=0,at='';const chk=(d,need,what,p)=>{if(need-d>worst){worst=need-d;at=`${what} overlap ${mmf(need-d)} mm at p ${p.toFixed(3)}`;}};
  for(const f of F){if(f.p>1)break;chk(segseg(f.knee[0],f.ank[0],f.knee[1],f.ank[1]),SHIN2,'shin / shin',f.p);chk(d3(f.knee[0],f.knee[1]),.11,'knee / knee',f.p);chk(segseg(f.ank[0],f.toe[0],f.ank[1],f.toe[1]),.1,'boot / boot',f.p);
   for(const s of [0,1]){chk(segseg(f.ank[s],f.toe[s],f.knee[1-s],f.ank[1-s]),.05+SHIN2/2,'boot / other shin',f.p);for(const h of [0,1]){const kx=f.knee[s].x-f.pelvis.x,ky=f.knee[s].y-f.pelvis.y,kz=f.knee[s].z-f.pelvis.z,u=Math.min(1,Math.max(0,((f.hand[h].x-f.pelvis.x)*kx+(f.hand[h].y-f.pelvis.y)*ky+(f.hand[h].z-f.pelvis.z)*kz)/(kx*kx+ky*ky+kz*kz)));chk(segseg(f.hand[h],f.hand[h],f.knee[s],f.pelvis),.07*(1+LIMB_T*(1+(B.BEAN_LIMB_LOOK.upper-1)*u))+.045-.03,'hand / thigh',f.p);}}}
  out.A2=worst>.002?at:'';}
 if(kind==='solo'){ // A17: the ball's bounces (down -> up above the grass) are the counter's touches
  const cl=SO.SOLO_SKILLS[k].rep;let n=0;
  // (batch 4) a touch can fall exactly between two frames (the two frames either side are level): count a turn from falling to
  // rising across such a level step too (same count as before for every clip whose touches are not mid-frame)
  {let dir=0;for(let i=1;i<F.length;i++){const v=F[i].ball.y-F[i-1].ball.y;if(Math.abs(v)<=1e-4)continue;if(dir<0&&v>0&&F[i-1].ball.y>R+.03)n++;dir=v>0?1:-1;}}
  out.A17=n===cl.touches.length?'':`the ball bounces ${n} times, the counter counts ${cl.touches.length}`;}
 if(kind==='solo'){const a=F[0],z=F[F.length-1],d=Math.max(d3(a.ball,z.ball),d3(a.pelvis,z.pelvis),...[0,1].map(s=>d3(a.ank[s],z.ank[s])));out.A16=d<=.002?'':`loop seam ${mmf(d)} mm`;return out;}
 // A4 planted drift: while a boot carries the weight and stands on the grass it stays where it stood (a lifted re-step is a step, not a drift)
 {let worst=0,at=0;for(const leg of [0,1]){let ref=null,n=0;for(let i=1;i<F.length;i++){const f=F[i];if(f.p>1)break;
   if(f.support!==(leg?1:-1)||f.ank[leg].y>.085){ref=null;n=0;continue;}if(++n<3)continue;if(!ref){ref=f.ank[leg];continue;}const d=hd(f.ank[leg],ref);if(d>worst){worst=d;at=f.p;}}}
  out.A4=worst<=.01?'':`support boot drifts ${mmf(worst)} mm (p ${at.toFixed(2)})`;}
 // (dec4m) A24 gait foot skate in the solved run-out (p > 1, the touches in the gait): a boot down on the grass (ankle <= 85 mm for 3+
 // frames) stays where it landed (<= 15 mm; the heel-toe roll lifts the ankle above 85 mm before the boot leaves). Window: from 0.3 s
 // before the first touch in the gait to the end (the plain run's own floor is 7 mm; the hand-back glide right after p 1, 30-42 mm
 // before dec4m too, is reported by --report as 'A24 hand-back' and not gated here)
 {const g0=Math.min(...allc(spec).filter(c=>c.gait).map(c=>c.p))-.3/sec;let worst=0,at=0,hb=0,hbAt=0;for(const leg of [0,1]){let ref=null,n=0;for(let i=1;i<F.length;i++){const f=F[i];if(f.p<=1){ref=null;n=0;continue;}
   if(f.ank[leg].y>.085){ref=null;n=0;continue;}if(++n<3)continue;if(!ref){ref=f.ank[leg];continue;}const d=hd(f.ank[leg],ref);if(f.p<g0){if(d>hb){hb=d;hbAt=f.p;}}else if(d>worst){worst=d;at=f.p;}}}
  // REPORTED, NOT GATED (dec4m): every built move reads 28-32 mm here and read 30-42 mm over its run-out before the touches in the gait
  // existed (the plain run: 7 mm), so it is an open run-out defect, not this feature's; printed with --report / --a24
  if(hb>.015)run.handBack={hb,hbAt};if(worst>.015&&(REPORT||process.argv.includes('--a24'))&&run.dt>.01)a24Rows.push(`${k} ${run.side>0?'+1':'-1'} A24 (not gated): run-out boot skates ${mmf(worst)} mm on the grass (p ${at.toFixed(3)})${hb>.015?`; hand-back glide ${mmf(hb)} mm (p ${hbAt.toFixed(3)})`:''}`);}
 // (dec4m) A23 ball under control: from the first touch in the gait to the clip's end the ball stays within 0.9 m of the hips and
 // AHEAD of them (along the bean's heading), and at the last frame within UNDER_END of the hips (centre, horizontal)
 {const g=allc(spec).filter(c=>c.gait).map(c=>c.p),p0=g.length?Math.min(...g):Infinity;let far=0,farAt=0,behind='',last=null;
  for(const f of F){if(f.p<p0-1e-9)continue;const dx=f.ball.x-f.pelvis.x,dz=f.ball.z-f.pelvis.z,d=Math.hypot(dx,dz),h=(f.heading??0)+0;if(d>far){far=d;farAt=f.p;}
   if(!behind&&dx*Math.sin(h)+dz*Math.cos(h)<=0)behind=`the ball is behind the hips at p ${f.p.toFixed(3)}`;last=d;}
  if(Number.isFinite(p0)){run.ctl={far,farAt,last};out.A23=far>.9?`ball ${mmf(far)} mm from the hips at p ${farAt.toFixed(3)} (max 900)`:behind?behind:last>UNDER_END?`ball ${mmf(last)} mm from the hips at the clip's end (max ${mmf(UNDER_END)})`:'';}}
 // A6 turn rate
 {let worst=0,at=0,swap='';for(let i=1;i<F.length;i++){if(F[i].p>1)break;const rate=Math.abs(F[i].heading-F[i-1].heading)/DT;if(rate>worst){worst=rate;at=F[i].p;}if(F[i].support!==F[i-1].support&&rate>200*Math.PI/180)swap=`support swap at p ${F[i].p.toFixed(2)} while turning ${(rate*180/Math.PI).toFixed(0)} deg/s`;}
  out.A6=worst>540*Math.PI/180?`turn ${(worst*180/Math.PI).toFixed(0)} deg/s at p ${at.toFixed(2)}`:swap;}
 // A8 boot drives the ball, A9 no overtaking, A10 contact surface
 out.A8=out.A9=out.A10='';
 for(const h of run.hits){const i=h.i,c=h.c;if(i<1||i+2>=F.length)continue;const leg=h.part,a=F[i].ank[leg],a0=F[i-1].ank[leg];
  const vx=(F[i+2].ball.x-F[i].ball.x)/(2*DT),vz=(F[i+2].ball.z-F[i].ball.z)/(2*DT),v=Math.hypot(vx,vz),bx=(a.x-a0.x)/DT,bz=(a.z-a0.z)/DT,bs=Math.hypot(bx,bz);
  if(v>.3){const along=(bx*vx+bz*vz)/v,ratio=along/v,cos=bs>1e-6?along/bs:0;if(ratio<.8||ratio>1.3||cos<(c.surface==='sole'?.5:.7))out.A8=out.A8||`touch p ${c.p}: boot ${bs.toFixed(1)} m/s (${along.toFixed(1)} along the exit, cos ${cos.toFixed(2)}) vs ball ${v.toFixed(1)} m/s`;}
  const next=Math.min(...allc(spec).filter(x=>x.p>c.p+1e-6).map(x=>x.p),9);
  for(let q=i+1;q<F.length&&F[q].p<next&&d3(F[q].ball,F[i].ball)<.5;q++){const d=d3(F[q].ank[leg],F[q].ball);if(d<R+.068){out.A9=out.A9||`after the touch p ${c.p} the ankle is ${mmf(d)} mm from the ball centre at p ${F[q].p.toFixed(3)} (min ${mmf(R+.07)})`;break;}}
  const M=F[i].boot[leg],px=F[i].bl.x-M[0][3],py=F[i].bl.y-M[1][3],pz=F[i].bl.z-M[2][3],loc=[0,1,2].map(col=>M[0][col]*px+M[1][col]*py+M[2][col]*pz),off=S.skillSurfaceOffset(c.surface,leg?1:-1),e=Math.hypot(loc[0]-off[0],loc[1]-off[1],loc[2]-off[2]);
  if(process.argv.includes('--a10')&&side>0){const yawOf=Math.atan2(M[0][2],M[2][2])-F[i].heading*0,pit=Math.asin(-M[1][2]);console.log(`a10 ${k} p ${c.p} ${c.surface}: ball in the drawn boot frame ${loc.map(mmf).join(' ')} | authored ${off.map(mmf).join(' ')} | miss ${mmf(e)} mm | boot yaw (root) ${(Math.atan2(M[0][2],M[2][2])*57.3).toFixed(1)} pitch ${(pit*57.3).toFixed(1)} roll ${(Math.asin(M[1][0])*57.3).toFixed(1)} authored yaw ${(S.skillFootYaw(k,c.p,c.leg)*57.3).toFixed(1)}`);}
  if(e>.04)out.A10=out.A10||`touch p ${c.p}: the ball is ${mmf(e)} mm from the ${c.surface} of the boot`;}
 // A11 live ball before the first touch
 {const first=Math.min(...allc(spec).map(c=>c.p),1);let dead=0,n=0;for(let i=1;i<F.length;i++){if(F[i].p>1)break;n++;if(F[i].p<first&&sp[i]<.05)dead++;}out.A11=dead/n<=.15?'':`ball dead for ${(dead/n*100).toFixed(0)} % of the move before the first touch`;}
 if(arg('def')===k&&side>0)for(const f of F)if(f.def&&Math.round(f.p*200)%8===0)console.log(`def p ${f.p.toFixed(2)} ball ${f.ball.x.toFixed(2)} ${f.ball.z.toFixed(2)} | def ${f.def.x.toFixed(2)} ${f.def.z.toFixed(2)} | root ${f.root.x.toFixed(2)} ${f.root.z.toFixed(2)} | def-ball ${hd(f.def,f.ball).toFixed(2)} def-root ${hd(f.def,f.root).toFixed(2)}`); // --def=<move>: the defender against the ball and the attacker
 // A13 the defender challenges, A14 ends beaten
 {let min=9;for(const f of F)if(f.def)min=Math.min(min,hd(f.def,f.ball));const e=F.findLast(f=>f.p<=1);
  out.A13=k==='nutmeg'||LAB.includes(k)||min<=.6?'':`the defender never comes within 0.6 m of the ball (closest ${min.toFixed(2)} m)`;
  out.A14=e.def&&hd(e.def,e.ball)<=hd(e.root,e.ball)?`at the end the defender is nearer the ball (${hd(e.def,e.ball).toFixed(2)} m) than the attacker`:'';}
 return out;
}


// A22 ball truth between touches (dec4g, after the Dec 4 independent audit: the ball sped up and braked with NO touch while A7 / A11
// stayed green). Both step rates (1/60 s and 1/240 s), the move and its run-out, the ball on the grass (y <= R + 5 mm; a ball in
// the air follows its flight, not this rule). Between touches the ball only ROLLS: it never speeds up (> 0.05 m/s^2), never
// changes direction (> 0.3 m/s^2 sideways above 0.1 m/s), slows at 0.2 to 1.5 m/s^2 (grass: rolling resistance mu*g, mu .02-.15;
// the band's ends +/- 0.05 for rounding), and a ball at rest (< 0.02 m/s) stays at rest. A velocity change is allowed only on the
// frames round a listed contact (the frame before / at / after the touch, and through a carried touch) and must be explained by
// that touch: the named patch of the drawn boot on the ball (<= 1.5 mm, A20's own measure) and the change along the boot's motion
// (cosine >= 0.5 with the boot's ground velocity; a boot moving < 0.3 m/s may only block: the ball leaves no faster than it came).
const A22_LIM={up:.05,side:.3,max:1.5,min:.2,tol:.05,rest:.02,patch:.0015};
function ballTruth(kind,k,side,run){
 const F=run.frames,dt=run.dt,spec=kind==='move'?SPEC(k):null,clip=spec?null:SO.SOLO_SKILLS[k].rep,sec=spec?spec.seconds:clip.seconds,L=A22_LIM,G=R+.005;
 const ends=spec?allc(spec).map(c=>{let e=c.to??c.p;for(const x of allc(spec))if(x.p>c.p&&x.leg===c.leg&&x.surface===c.surface&&(x.p-c.p)*sec<C.CONTACT_CARRY)e=Math.max(e,x.p);return [c.p*sec,e*sec,c];}):[];
 const touching=t=>spec?ends.some(([a,b])=>t>=a-2*dt-1e-9&&t<=b+2*dt+1e-9):[t-dt,t,t+dt].some(q=>C.soloContactMask(clip.def.beats,clip.def.starts,q,side));
 const v=F.map((f,i)=>i&&f.ball&&F[i-1].ball&&f.ball.y<=G&&F[i-1].ball.y<=G?{x:(f.ball.x-F[i-1].ball.x)/dt,z:(f.ball.z-F[i-1].ball.z)/dt}:null);
 const bad={};const note=(id,val,p,msg)=>{if(!bad[id]||val>bad[id].val)bad[id]={val,p,msg};};
 for(let i=2;i<F.length;i++){const a=v[i-1],b=v[i];if(!a||!b)continue;const t=F[i-1].p*sec;if(touching(t))continue;
  const s0=Math.hypot(a.x,a.z),s1=Math.hypot(b.x,b.z),p=F[i-1].p;
  if(s0<L.rest){if(s1>L.rest+1e-4)note('rest',s1,p,`a ball at rest starts to roll by itself (${s1.toFixed(2)} m/s at p ${p.toFixed(3)})`);continue;}
  const ax=(b.x-a.x)/dt,az=(b.z-a.z)/dt,ux=a.x/s0,uz=a.z/s0,dec=-(ax*ux+az*uz),lat=Math.abs(ax*uz-az*ux);
  if(dec<-L.up)note('up',-dec,p,`ball speeds up with no touch (+${(-dec).toFixed(1)} m/s^2, ${s0.toFixed(2)} m/s at p ${p.toFixed(3)})`);
  if(s0>.1&&lat>L.side)note('turn',lat,p,`ball turns with no touch (${lat.toFixed(1)} m/s^2 sideways at p ${p.toFixed(3)})`);
  if(s1>1e-6&&dec>L.max+L.tol)note('brake',dec,p,`ball brakes with no touch at ${dec.toFixed(1)} m/s^2 (max ${L.max}; ${s0.toFixed(2)} m/s at p ${p.toFixed(3)})`);
  if(dec>=-L.up&&dec<L.min-L.tol)note('creep',s0,p,`ball rolls without slowing (${dec.toFixed(2)} m/s^2, min ${L.min}; ${s0.toFixed(2)} m/s at p ${p.toFixed(3)})`);}
 if(spec)for(const [ta,tb,c] of ends){const part=(c.leg==='s'?side:-side)<0?0:1;let i=-1,j=-1;
  for(let q=1;q<F.length;q++){const t=F[q].p*sec;if(t<=ta+1e-9)i=q;if(j<0&&F[q-1].p*sec>=tb-1e-9)j=q;}
  if(i<1||j<1||!v[i]||!v[j])continue;const dvx=v[j].x-v[i].x,dvz=v[j].z-v[i].z,dv=Math.hypot(dvx,dvz);if(dv<.3)continue;
  const d=run.drawn.find(h=>h.c===c);if(d&&d.patch>L.patch)note('patch',d.patch,c.p,`the ball's velocity changes by ${dv.toFixed(1)} m/s at the touch p ${c.p} but the ${c.surface} is ${(d.patch*1000).toFixed(1)} mm off it (max ${L.patch*1000})`);
  const q=F.findIndex(f=>f.p*sec>=ta-1e-9),A0=F[Math.max(0,q-1)].ank[part],A1=F[q].ank[part],bx=(A1.x-A0.x)/dt,bz=(A1.z-A0.z)/dt,bs=Math.hypot(bx,bz);
  if(bs>=.3){const cos=(bx*dvx+bz*dvz)/(bs*dv);if(cos<.5)note('dir',1-cos,c.p,`touch p ${c.p}: the ball's change of velocity is ${(Math.acos(Math.max(-1,Math.min(1,cos)))*57.3).toFixed(0)} deg off the boot's motion (max 60)`);}
  else{const si=Math.hypot(v[i].x,v[i].z),sj=Math.hypot(v[j].x,v[j].z);if(sj>si+.2)note('dir',sj-si,c.p,`touch p ${c.p}: a still boot (${bs.toFixed(2)} m/s) sends the ball off faster (${si.toFixed(1)} -> ${sj.toFixed(1)} m/s)`);}}
 return ['up','turn','brake','creep','rest','patch','dir'].filter(x=>bad[x]).map(x=>bad[x].msg).join('; ');
}
// A25 AIR BALL TRUTH (batch 4, the juggling foundation; lib/graphics/libraryJuggle.ts). For a juggling clip (a solo clip with `jug`):
//  (1) between two contacts the ball's acceleration is one g straight down (<= 0.05 m/s^2 off, x / z <= 0.05), sampled at 1/240 s on
//      the clip itself: its velocity changes only at a contact;
//  (2) at every contact, on the SOLVED house bean posed at that exact instant (8 settle steps), the named surface meets the ball:
//      touching part (boot for laces, thigh for thigh) between 8 mm pressed and 6 mm of air;
//  (3) every apex (ball centre) between the bean's knee and its chest (pelvis + .5 m), or the move's own JuggleSpec.apexRange
//      (batch 4b; landmarks ankle / knee / chest / head on the bean at rest). Returns '' or the first failure; rows for --report.
const a25Rows=[],a26Rows=[];
function airTruth(k,side,run){
 const sk=SO.SOLO_SKILLS[k],clip=sk?.rep;if(!clip?.jug)return '';const J=clip.jug,TS=clip.seconds,{r,skin}=bean(process.env.RIG_ID||'a25-'+k),legs=r.profile.legs,sc=Math.abs(r.root.scale.y)||1,pr=.88+(legs-1)*.83;
 const cx=SO.createSoloCtx({legs,pelvisRest:pr,headTop:r.headTop!==undefined?r.headTop/sc:pr+1.01,ground:r.root.userData.beanBody?.ground??FT.CLASSIC_GROUND}),f=SO.createSoloFrame(),G=9.81;
 const at=p=>{SO.sampleSolo(clip,p,side,cx,f);return {...f.ball};},cts=clip.contacts.map(c=>c.p*TS),h=1/240,msgs=[];let worst=0;
 // (night2) a stall: the ball rests on the foot from the catch (a hold contact) to the pop: not a flight
 const holds=clip.contacts.map((c,i)=>c.hold?[c.p*TS,(clip.contacts[i+1]?.p??1)*TS]:null).filter(Boolean);
 for(let t=h;t<TS-h;t+=h){if(cts.some(c=>Math.abs(c-t)<=h*1.01)||holds.some(([a,b])=>t>=a-h*1.01&&t<=b+h*1.01))continue;const a=at((t-h)/TS),b=at(t/TS),c=at((t+h)/TS),ax=(a.x-2*b.x+c.x)/h/h,ay=(a.y-2*b.y+c.y)/h/h,az=(a.z-2*b.z+c.z)/h/h,e=Math.max(Math.abs(ay+G),Math.abs(ax),Math.abs(az));if(e>worst)worst=e;
  if(e>.05&&!msgs.length)msgs.push(`ball accelerates ${ax.toFixed(2)} ${ay.toFixed(2)} ${az.toFixed(2)} m/s^2 at p ${(t/TS).toFixed(3)} with no touch (one g down only)`);}
 let gaps=[];const inv=new T.Matrix4(),v=new T.Vector3(),cl=C.createClearance();
 for(const ct of clip.contacts){SO.sampleSolo(clip,ct.p,side,cx,f);for(let i=0;i<8;i++)r.update(0,0,DT,100+ct.p*TS,false,{facing:0,trick:f.pose});r.root.updateMatrixWorld(true);skin.sync();inv.copy(r.root.matrixWorld).invert();v.set(f.ball.x,f.ball.y,f.ball.z).applyMatrix4(inv);
  C.beanClearance(skin.data,v.x,v.y,v.z,R,cl,1);const σ=ct.s*side,leg=σ<0?0:1,part=ct.part==='thigh'?4+leg:leg,d=cl.d[part];gaps.push(d);
  if((d<-C.CONTACT_OVERLAP-.0005||d>.006)&&msgs.length<3)msgs.push(`contact p ${ct.p.toFixed(3)}: the ${ct.part} (${PARTS[part]}) is ${d<0?(-d*1000).toFixed(0)+' mm into':(d*1000).toFixed(0)+' mm off'} the ball (8 mm in .. 6 mm off)`);}
 for(let i=0;i<40;i++)r.update(0,0,DT,200+i*DT,false,{facing:0});r.root.updateMatrixWorld(true);const knee=Math.min(W(r,'right-knee').y,W(r,'left-knee').y),chest=W(r,'player-pelvis').y+.5,LM={ankle:Math.min(W(r,'right-ankle').y,W(r,'left-ankle').y),knee,chest,head:W(r,'player-head').y};r.dispose();
 // (batch 4b) a move may set its own apex band (JuggleSpec.apexRange: toe bounce = ankle .. knee); default knee .. chest
 const [ra,rb]=J.spec.apexRange??['knee','chest'],lo=LM[ra],hi=LM[rb];
 const tops=clip.flights.filter(x=>x.p0>0).map(x=>x.top),air=J.d;
 for(const y of tops)if((y<lo-.01||y>hi+.01)&&msgs.length<4)msgs.push(`apex ${y.toFixed(2)} m outside ${ra} ${lo.toFixed(2)} .. ${rb} ${hi.toFixed(2)} m`);
 // (4) around the world: in each 'atw' flight the touching foot (the drawn ankle, 1/60 s run) really goes AROUND the ball: its angle
 //     about the ball in the front plane sweeps >= 330 deg and the ankle rises above the ball's centre (over the top)
 let circ='';if(run)for(let i=1;i<clip.def.beats.length;i++){const b=clip.def.beats[i];if(b.fx!=='atw'&&b.fx!=='cross')continue;/* (batch 4b) crossover: the OTHER leg circles */const σ=(b.fx==='cross'?-1:1)*b.s*side,p0=clip.def.starts[i]/TS,p1=p0+b.d/TS,leg=σ<0?0:1;let sw=0,prev=null,up=-9;
  for(const f of run.frames){if(f.p<p0||f.p>p1)continue;const a=Math.atan2(f.ank[leg].y-f.ball.y,σ*(f.ank[leg].x-f.ball.x));if(prev!==null){let d=a-prev;d=Math.atan2(Math.sin(d),Math.cos(d));sw+=d;}prev=a;up=Math.max(up,f.ank[leg].y-f.ball.y);}
  circ+=` | circle p ${p0.toFixed(2)}: ${(Math.abs(sw)*57.3).toFixed(0)} deg, ankle up to ${(up*1000).toFixed(0)} mm over the ball centre`;
  if((Math.abs(sw)<330/57.3||up<.1)&&msgs.length<4)msgs.push(`${b.fx==='cross'?'crossover':'around the world'} p ${p0.toFixed(2)}: the foot sweeps ${(Math.abs(sw)*57.3).toFixed(0)} deg round the ball (min 330) and rises ${(up*1000).toFixed(0)} mm over its centre (min 100)`);}
 a25Rows.push(`${k.padEnd(19)} ${side>0?'+1':'-1'} | g error ${worst.toFixed(3)} m/s^2 | contact gaps ${gaps.map(d=>(d*1000).toFixed(1)).join(' ')} mm | air ${[...new Set(air.map(x=>x.toFixed(3)))].join(' / ')} s | apex ${[...new Set(tops.map(x=>x.toFixed(2)))].join(' / ')} m (${ra} ${lo.toFixed(2)} .. ${rb} ${hi.toFixed(2)})${circ}`);
 return msgs.join('; ');
}
// (nutmeg, Dec 5 2026; ids A28 / A29 since moves-next: the nutmeg lane called them A26 / A27, batch 4c's A26 = leg vs body) THE GHOST IS THE MOVE. For a through-the-legs move (GHOST_LEGS: the nutmeg) the ghost defender is measured AS
// DRAWN: components/site/moves/ghostDefender.ts builds each pose's two-bone legs (thigh capsule r .095, shin r .072, boot ellipsoid
// .08 x .06 x .155 at the ankle + .06 forward, .025 down) and its bean body (beanSkin's regular bean: x +-.255, y -.13..+.86 in body
// space, here a capsule r .255 from y .12 to .61) and the viewer blends the poses as morph targets (influences lunge, lean, chase,
// wide; group at the defender's x z, rotation face, scale.x = side). The same legs are rebuilt here from the same numbers (the pose
// table is asserted against the source) and blended by the same influences.
//  A28 ghost legs: on every frame of BOTH runs (1/60 s and 1/240 s), move and run-out, the ball keeps >= 30 mm of air from each of
//      the ghost's shins and boots (thighs >= 5 mm), and while the ball passes under the ghost (ghost-local |z| <= .3 m) the insides
//      of the two boots at the grass are >= 0.45 m apart (the gap is open).
//  A29 around, not through: on every frame of the 1/60 s run the bean's capsules (body pelvis -> head r .25, thighs r .07, shins r
//      .055, boots r .06 at the toe) keep >= 30 mm of air from the ghost's capsules (body, thighs, shins, boots).
const GHOST_LEGS=new Set(['nutmeg']);
const GHOST_SRC=fs.readFileSync(path.join(ROOT,'components/site/moves/ghostDefender.ts'),'utf8');
const GHOST_POSES={set:{h:.6,ox:0,pitch:.3,roll:0,yaw:.42,feet:[[-.24,.075,.22],[.22,.075,-.18]]},lunge:{h:.5,ox:0,pitch:.55,roll:0,yaw:.16,feet:[[-.12,.075,.55],[.2,.075,-.32]]},
 leanX:{h:.57,ox:.12,pitch:.24,roll:-.26,yaw:.3,feet:[[-.12,.075,.14],[.38,.075,-.04]]},wide:{h:.6,ox:0,pitch:.15,roll:0,yaw:0,feet:[[-.46,.075,.04],[.46,.075,-.04]]},
 chase:{h:.78,ox:0,pitch:.32,roll:0,yaw:0,feet:[[-.1,.075,.34],[.12,.22,-.3]]}};
for(const [k,P] of Object.entries(GHOST_POSES)){const n=v=>String(v).replace(/^(-?)0\./,'$1.'),f=P.feet.map(a=>`[${a.map(n).join(',')}]`).join(',');
 assert(GHOST_SRC.includes(`${k}:{h:${n(P.h)},ox:${n(P.ox)},pitch:${n(P.pitch)},roll:${n(P.roll)},yaw:${n(P.yaw)},feet:[${f}]`),`A28: the ${k} pose mirrors ghostDefender.ts`);}
assert(/limb\(hip,knee,\.095\);limb\(knee,foot,\.072\)/.test(GHOST_SRC)&&GHOST_SRC.includes('new T.Vector3(.08,.06,.155)'),'A28: the leg radii and the boot mirror ghostDefender.ts');
function ghostPoseParts(P){const body=new T.Matrix4().compose(new T.Vector3(P.ox,P.h,0),new T.Quaternion().setFromEuler(new T.Euler(P.pitch,P.yaw,P.roll,'YXZ')),new T.Vector3(1,1,1));
 const fwd=new T.Vector3(Math.sin(P.yaw),0,Math.cos(P.yaw)),pts=[new T.Vector3(0,.12,0).applyMatrix4(body),new T.Vector3(0,.61,0).applyMatrix4(body)];
 P.feet.forEach((f,i)=>{const hip=new T.Vector3(i?.108:-.108,0,0).applyMatrix4(body),ank=new T.Vector3(...f),d=ank.clone().sub(hip),L=Math.min(d.length(),.43+.40-.005);d.normalize();
  const along=(L*L+.43*.43-.40*.40)/(2*L),up=Math.sqrt(Math.max(0,.43*.43-along*along)),sd=fwd.clone().addScaledVector(d,-fwd.dot(d)).normalize();
  const knee=hip.clone().addScaledVector(d,along).addScaledVector(sd,up),foot=hip.clone().addScaledVector(d,L);
  pts.push(hip,knee,foot,foot.clone().add(new T.Vector3(fwd.x*.06,-.025,fwd.z*.06)),fwd.clone());});return pts;}
const GHOST_PARTS=Object.fromEntries(Object.entries(GHOST_POSES).map(([k,P])=>[k,ghostPoseParts(P)]));
// the drawn ghost at progress p (world): body capsule, per leg {hip, knee, foot, boot centre, boot forward}
function ghostAt(type,p,side){const g=S.skillDefender(type,p,side);if(!g)return null;const w=[g.lunge,g.lean*side*Math.cos(g.face),g.chase,g.wide??0],B0=GHOST_PARTS.set,TG=[GHOST_PARTS.lunge,GHOST_PARTS.leanX,GHOST_PARTS.chase,GHOST_PARTS.wide];
 const M=new T.Matrix4().compose(new T.Vector3(g.x,0,g.z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),g.face),new T.Vector3(side,1,1));
 const P=B0.map((v,i)=>{const o=v.clone();TG.forEach((t,j)=>o.addScaledVector(t[i].clone().sub(v),w[j]));return o;});
 const W=i=>P[i].clone().applyMatrix4(M),dir=i=>P[i].clone().multiply(new T.Vector3(side,1,1)).applyAxisAngle(new T.Vector3(0,1,0),g.face).normalize();
 return {g,body:[W(0),W(1)],legs:[0,1].map(l=>{const o=2+l*5;return {hip:W(o),knee:W(o+1),foot:W(o+2),boot:W(o+3),fwd:dir(o+4)};})};}
// the gap to the boot ellipsoid (radial approximation, as resume-dec4d/tools/nutlegs.cjs): the ellipsoid in its own frame (forward = fwd)
function bootGap(pt,leg){const l=pt.clone().sub(leg.boot),f=leg.fwd,x=l.x*f.z-l.z*f.x,z=l.x*f.x+l.z*f.z,k=Math.hypot(x/.08,l.y/.06,z/.155);return Math.hypot(x,l.y,z)*(1-1/k);}
const segP=(p,a,b)=>{const ab=b.clone().sub(a),t=Math.max(0,Math.min(1,p.clone().sub(a).dot(ab)/Math.max(1e-12,ab.lengthSq())));return p.distanceTo(a.clone().addScaledVector(ab,t));};
function ghostChecks(k,side,runs){const out={A28:'',A29:''},sec=SPEC(k).seconds;let wl={d:9},wt={d:9},gapMin={d:9},wb={d:9};const bv=new T.Vector3();
 for(const run of runs)for(const f of run.frames){const G=ghostAt(k,f.p,side);if(!G)continue;bv.set(f.ball.x,f.ball.y,f.ball.z);
  for(const [l,L] of G.legs.entries()){const sh=segP(bv,L.knee,L.foot)-.072-R,bo=bootGap(bv,L)-R,th=segP(bv,L.hip,L.knee)-.095-R;
   if(Math.min(sh,bo)<wl.d)wl={d:Math.min(sh,bo),p:f.p,part:(sh<bo?'shin':'boot')+(l?'+':'-'),fps:run.dt<.01?240:60};if(th<wt.d)wt={d:th,p:f.p,fps:run.dt<.01?240:60};}
  // under the ghost: ghost-local z of the ball
  const lz=(bv.x-G.g.x)*Math.sin(G.g.face)+(bv.z-G.g.z)*Math.cos(G.g.face);
  if(Math.abs(lz)<=.3&&f.ball.y<R+.03){const a=G.legs[0],b=G.legs[1],ins=a.foot.distanceTo(b.foot)-2*.08;if(ins<gapMin.d)gapMin={d:ins,p:f.p};}
  if(run.dt>.01&&f.pelvis){const caps=[[f.pelvis.clone().add(new T.Vector3(0,.12,0)),f.head,.25,'body'],...[0,1].flatMap(s=>[[f.pelvis,f.knee[s],.07,'thigh'],[f.knee[s],f.ank[s],.055,'shin'],[f.toe[s],f.toe[s],.06,'boot']])];
   const gc=[[G.body[0],G.body[1],.255,'ghost body'],...G.legs.flatMap(L=>[[L.hip,L.knee,.095,'ghost thigh'],[L.knee,L.foot,.072,'ghost shin'],[L.foot,L.boot.clone().addScaledVector(L.fwd,.09),.06,'ghost boot']])];
   for(const [a0,a1,ra,na] of caps)for(const [b0,b1,rb,nb] of gc){const d=segseg(a0,a1,b0,b1)-ra-rb;if(d<wb.d)wb={d,p:f.p,what:`bean ${na} / ${nb}`};}}}
 if(wl.d<.03)out.A28=`the ball passes ${mmf(wl.d)} mm from the ghost's ${wl.part} at p ${wl.p.toFixed(3)} (${wl.fps} fps; needs 30)`;
 else if(wt.d<.005)out.A28=`the ball passes ${mmf(wt.d)} mm from a ghost thigh at p ${wt.p.toFixed(3)} (needs 5)`;
 else if(gapMin.d<.45)out.A28=`the ghost's boots are ${mmf(gapMin.d)} mm apart (insides) while the ball passes under it at p ${gapMin.p.toFixed(3)} (needs 450)`;
 if(wb.d<.03)out.A29=`${wb.what}: ${mmf(wb.d)} mm of air at p ${wb.p.toFixed(3)} (needs 30)`;
 ghostRows.push(`${k} ${side>0?'+1':'-1'} ghost legs: ball to shin / boot min ${mmf(wl.d)} mm (${wl.part} p ${(wl.p??0).toFixed(3)}, ${wl.fps} fps), to thigh ${mmf(wt.d)} mm, boots' insides under the ball ${gapMin.d<9?mmf(gapMin.d)+' mm':'-'}; bean to ghost min ${mmf(wb.d)} mm (${wb.what} p ${(wb.p??0).toFixed(3)})`);
 return out;}
const ghostRows=[];
// RATCHET (Nov 26 2026). The polish pass removed the gross interpenetration (worst 80 to 230 mm before, see skill-moves/polish/before.txt)
// but no move passes EVERY check yet. KNOWN lists, per move, the checks that still fail and the worst penetration (mm, the
// larger foot, rounded up + 2). The test fails when a move breaks a check that is NOT listed, penetrates deeper than its number,
// or passes a listed check (then delete it here: the list only ever shrinks). A move is DONE when its entry is {fails:[],pen:0}.
// dec4g: A22 (ball truth between touches) is new; every ground move failed it on the day it was added (resume-dec4g/HANDOFF.md, the
// 22-move table): listed here so the ratchet blocks NEW failures and each fixed move must delete it.
const KNOWN={
 cruyffTurn:{fails:[],pen:0},
 dragBack:{fails:[],pen:0},
 fakeShot:{fails:[],pen:0},
 croqueta:{fails:[],pen:0},
 roulette:{fails:[],pen:0},
 elastico:{fails:[],pen:2},// b5: every check passes on all rig ids; the run-out touch presses 6 mm (A1 allows 8; this metric counts presses past 5 mm)
 toeFlick:{fails:['A1', 'A5', 'A19'],pen:46},
 heelFlick:{fails:['A1', 'A5', 'A19'],pen:46},
};
const A5TAB=process.argv.includes('--a5tab'),a5Rows=[],a22Rows=[],a24Rows=[];
const mm=d=>d===Infinity?'   -':(d*1000).toFixed(0).padStart(4),surfRows=[],rateRows=[],rows=[],fails=[],json={},verdict=[],ratchet=[];
// (dec4m) the LAB dribble runs with --lab (it does not pass yet: resume-dec4m/HANDOFF.md)
const moves=[...GROUND.map(k=>['move',k]),...(process.argv.includes('--lab')||ONLY?.some(k=>LAB.includes(k))?LAB.map(k=>['move',k]):[]),...SO.SOLO_SKILL_IDS.map(k=>['solo',k])].filter(([,k])=>!ONLY||ONLY.includes(k));
for(const [kind,k] of moves){const perSide={},bad=new Set();
 for(const side of [1,-1]){
  const runs=[DT,1/240].map(dt=>kind==='move'?playMove(k,side,dt):playSolo(k,side,dt)),tag=`${k} ${side>0?'+1':'-1'}`,fail=(id,msg)=>{fails.push(`${tag} ${id}: ${msg}`);bad.add(id);};
  if(RATE&&side>0&&kind==='move'){let m=0,at=0,all=0;const A=runs[0].frames,Bf=runs[1].frames,sp=SPEC(k);for(let i=0;i<A.length&&i*4<Bf.length;i++)for(const l of [0,1]){const d=d3(A[i].ank[l],Bf[i*4].ank[l]);if(A[i].p<=1&&d>all)all=d;if(sp.contacts.some(c=>((c.leg==='s'?1:-1)<0?0:1)===l&&A[i].p>=c.p-.12/sp.seconds&&A[i].p<=(c.to??c.p)+.05/sp.seconds)&&d>m){m=d;at=A[i].p;}}console.log(`rate ${k}: touching boot within 0.12 s of its contacts: 1/60 s vs 1/240 s differ by up to ${mmf(m)} mm (p ${at.toFixed(3)}); any ankle over the move ${mmf(all)} mm`);} // --rate: step-rate independence of the solved boots
  const worst=(slot,i)=>runs.map(r=>r[slot][i]).reduce((a,b)=>b.d<a.d?b:a);
  let wf={d:Infinity},wfi=0,wt={d:Infinity},wti=0,wi={d:Infinity},wii=0;
  for(let i=0;i<7;i++){const f=worst('free',i),t=worst('touch',i),id=worst('idle',i);if(f.d<wf.d){wf=f;wfi=i;}if(t.d<wt.d){wt=t;wti=i;}if(id.d<wi.d){wi=id;wii=i;}
   if(f.d<0)fail('A1',`${PARTS[i]} is ${(5-f.d*1000).toFixed(0)} mm short of 5 mm clear of the ball at p ${f.p.toFixed(3)} (${f.phase})`);
   if(t.d<-C.CONTACT_OVERLAP-.0005)fail('A1',`touching ${PARTS[i]} presses ${(-t.d*1000).toFixed(0)} mm into the ball at p ${t.p.toFixed(3)} (max 8)`);
   if(i<6&&id.d<.02)fail('A1',`the non-playing ${PARTS[i]} is ${(id.d*1000).toFixed(0)} mm from the ball at p ${id.p.toFixed(3)} (${id.phase}; needs 20)`);}
  const grass=runs.map(r=>r.grass).reduce((a,b)=>b.d<a.d?b:a),net=runs.map(r=>r.net).reduce((a,b)=>b.depth>a.depth?b:a);
  if(grass.d<-.002)fail('A3',`the ball is ${(-grass.d*1000).toFixed(0)} mm in the grass at p ${grass.p.toFixed(3)}`);
  if(net.depth>0)fail('A1',`the viewer's safety net would fire (${(net.depth*1000).toFixed(1)} mm at p ${net.p.toFixed(3)}, ${net.phase})`);
  let gapMax=-Infinity;for(const r of runs)for(const h of r.hits){gapMax=Math.max(gapMax,h.gap);if(h.gap>.02)fail('A1',`at the contact p ${h.p} the ${PARTS[h.part]} is ${(h.gap*1000).toFixed(0)} mm short of the ball`);}
  { // A20 the touch as drawn, both step rates: the named patch of the drawn boot is on the ball (<= 6 mm of air, <= 8 mm on every frame of a carried touch), faces it (<= 12 deg), and a sole sits on the crown (<= 20 deg)
   const deg=r=>(r*180/Math.PI).toFixed(0);let w={patch:-Infinity},wt={tilt:0},wc={patch:-Infinity},wk={crown:0};
   for(const r of runs){for(const h of r.drawn){if(h.patch>w.patch)w=h;if(h.tilt>wt.tilt)wt=h;if(h.c.surface==='sole'&&h.crown>wk.crown)wk=h;}for(const h of r.carry){if(h.patch>wc.patch)wc=h;if(h.c.surface==='sole'&&h.crown>wk.crown)wk=h;}}
   if(w.patch>.006)fail('A20',`touch p ${w.c.p}: the ${w.c.surface} of the drawn boot is ${(w.patch*1000).toFixed(0)} mm off the ball (max 6; nearest part of the boot ${(w.mesh*1000).toFixed(0)} mm)`);
   if(wc.patch>.008)fail('A20',`carried touch from p ${wc.c.p}: the ${wc.c.surface} leaves the ball by ${(wc.patch*1000).toFixed(0)} mm at p ${wc.at.toFixed(3)} (max 8)`);
   if(wt.tilt>12*Math.PI/180)fail('A20',`touch p ${wt.c.p}: the ${wt.c.surface} faces ${deg(wt.tilt)} deg off the ball (max 12)`);
   if(wk.crown>20*Math.PI/180)fail('A20',`touch p ${wk.c.p}: the sole sits ${deg(wk.crown)} deg off the crown of the ball (max 20)`);
   // A21 one boot path at any step (polish 5): at each touch, and on every frame of a carried touch, the touching ankle of the 1/60 s run and of the 1/240 s run (the 0.25x playback) agree within 5 mm
   {let m=0,at=0;const A=runs[0].frames,Bf=runs[1].frames;for(const h of [...runs[0].drawn,...runs[0].carry]){const i=A.findIndex(f=>Math.abs(f.p-h.at)<1e-9);if(i<0||i*4>=Bf.length)continue;const d=d3(A[i].ank[h.part],Bf[i*4].ank[h.part]);if(d>m){m=d;at=h.at;}}
    if(m>.005)fail('A21',`the touching boot is ${(m*1000).toFixed(0)} mm apart between the 1/60 s and the 1/240 s step at p ${at.toFixed(3)} (max 5)`);rateRows.push(`${k.padEnd(12)} ${side>0?'+1':'-1'} ${(m*1000).toFixed(1)} mm`);}
   surfRows.push(`${k.padEnd(12)} ${side>0?'+1':'-1'} | `+runs[0].drawn.map(h=>`${h.c.surface} p ${h.c.p}: patch ${(h.patch*1000).toFixed(0)} mesh ${(h.mesh*1000).toFixed(0)} mm tilt ${deg(h.tilt)}${h.c.surface==='sole'?' crown '+deg(h.crown):''}`).join(' | ')+(wc.c?` | carry worst ${(wc.patch*1000).toFixed(0)} mm @ ${wc.at.toFixed(2)}`:''));}
  if(A5TAB){const res=(F,j)=>{let m=0,at=0;for(let i=1;i<F.length-1;i++)for(const s of (Array.isArray(F[i][j])?[0,1]:[-1])){const g=f=>s<0?f[j]:f[j][s],a=g(F[i-1]),q=g(F[i]),c=g(F[i+1]),r=Math.hypot(q.x-(a.x+c.x)/2,q.y-(a.y+c.y)/2,q.z-(a.z+c.z)/2);if(r>m){m=r;at=F[i].p;}}return [m,at];};
   const r30=kind==='move'?playMove(k,side,1/30):playSolo(k,side,1/30),cell=(F,j)=>{const [m,at]=res(F,j);return `${mmf(m).padStart(3)}@${at.toFixed(2)}`;};
   a5Rows.push(`${k.padEnd(19)} ${side>0?'+1':'-1'} | 60fps knee ${cell(runs[0].frames,'knee')} ank ${cell(runs[0].frames,'ank')} pelvis ${cell(runs[0].frames,'pelvis')} head ${cell(runs[0].frames,'head')} | 30fps knee ${cell(r30.frames,'knee')} ank ${cell(r30.frames,'ank')}`);}
  {const t=runs.map(r=>ballTruth(kind,k,side,r));if(t[0]||t[1])fail('A22',(t[0]?'60 fps: '+t[0]:'')+(t[0]&&t[1]?' | ':'')+(t[1]?'240 fps: '+t[1]:''));a22Rows.push(`${k.padEnd(19)} ${side>0?'+1':'-1'} | ${t[0]||'ok'}${t[1]&&t[1]!==t[0]?' || 240: '+t[1]:''}`);}
  const mc=motionChecks(kind,k,side,runs[0],fail);for(const [id,msg] of Object.entries(mc))if(msg)fail(id,msg);
  if(kind==='solo'){const m=airTruth(k,side,runs[0]);if(m)fail('A25',m);}
  // A26 (batch 4c) LEG vs BODY for the air moves: no knee, shin or drawn boot inside the body egg (face included),
  // 1/60 s and 1/240 s, as drawn (audit dec5b: around the world's leg went into the belly over the top of the circle)
  if(kind==='solo'&&SO.SOLO_SKILLS[k].rep.jug){const w=runs.map(r=>r.legBody).reduce((a,b)=>b.d<a.d?b:a);a26Rows.push(`${k.padEnd(19)} ${side>0?'+1':'-1'} | closest leg-body ${(w.d*1000).toFixed(1)} mm (${w.leg} ${w.part}, p ${w.p.toFixed(3)})`);
   if(w.d<0)fail('A26',`the ${w.leg} ${w.part} is ${(-w.d*1000).toFixed(0)} mm inside the body at p ${w.p.toFixed(3)} (min 0)`);}
  if(kind==='move'&&GHOST_LEGS.has(k))for(const [id,msg] of Object.entries(ghostChecks(k,side,runs)))if(msg)fail(id,msg); // (nutmeg) A28 / A29 (were A26 / A27 in the nutmeg lane)
  const pen=Math.max(0,5e-3-wf.d,-wt.d),at=5e-3-wf.d>=-wt.d?wf:wt,ati=5e-3-wf.d>=-wt.d?wfi:wti;
  if(WHY)for(const r of runs)for(const w of r.why)console.log(`  ${tag} ${w.key} p ${w.p0.toFixed(2)}-${w.p1.toFixed(2)} worst ${(w.d*1000).toFixed(0)} mm at ${w.pw.toFixed(3)} (${w.at})`);
  rows.push(`${k.padEnd(19)} ${side>0?'+1':'-1'} | ${(pen>.005?(pen-.005)*1000:0).toFixed(0).padStart(4)} mm ${pen>.005?PARTS[ati].padEnd(6)+' p '+at.p.toFixed(2):'              '} | free ${mm(wf.d+.005)} ${PARTS[wfi].padEnd(6)} | touch ${mm(wt.d)} | idle leg ${mm(wi.d)} | contact gap ${gapMax===-Infinity?'   -':mm(gapMax)} | net ${(net.depth*1000).toFixed(1).padStart(5)}`);
  perSide[side]={free:Math.min(.05,wf.d),gap:gapMax,run:runs[0]};
  json[tag]={pen:+(Math.max(0,pen-.005)*1000).toFixed(1),part:pen>.005?PARTS[ati]:null,p:pen>.005?+at.p.toFixed(3):null,free:+((wf.d+.005)*1000).toFixed(1),touch:wt.d===Infinity?null:+(wt.d*1000).toFixed(1),idle:wi.d===Infinity?null:+(wi.d*1000).toFixed(1),net:+(net.depth*1000).toFixed(1),motion:mc};
 }
 if(Math.abs(perSide[1].free-perSide[-1].free)>.005||(Number.isFinite(perSide[1].gap)&&Math.abs(perSide[1].gap-perSide[-1].gap)>.005)){fails.push(`${k} A15: the two feet measure differently (clearance ${mm(perSide[1].free)} / ${mm(perSide[-1].free)} mm, contact gap ${mm(perSide[1].gap)} / ${mm(perSide[-1].gap)} mm)`);bad.add('A15');}
 if(arg('mirror')===k){const A=perSide[1].run.frames,Bm=perSide[-1].run.frames,mir=v=>({x:-v.x,y:v.y,z:v.z});let shown=0; // --mirror=<move>: where the two feet's solved rigs part (side -1 mirrored onto +1)
  for(let i=0;i<A.length&&shown<Number(arg('rows')??40);i++){const a=A[i],b=Bm[i],e={pelvis:d3(a.pelvis,mir(b.pelvis)),head:d3(a.head,mir(b.head)),ankS:d3(a.ank[1],mir(b.ank[0])),ankO:d3(a.ank[0],mir(b.ank[1])),kneeS:d3(a.knee[1],mir(b.knee[0])),kneeO:d3(a.knee[0],mir(b.knee[1])),ball:d3(a.ball,mir(b.ball)),root:Math.hypot(a.root.x+b.root.x,a.root.z-b.root.z)};
   if(Math.max(...Object.values(e))>Number(arg('tol')??.002)){shown++;console.log(`mirror p ${a.p.toFixed(3)} sup ${a.support}/${b.support} `+Object.entries(e).map(([n,v])=>n+' '+mmf(v)).join(' '));if(arg('xyz'))console.log('   +1 pelvis',[a.pelvis.x,a.pelvis.y,a.pelvis.z].map(v=>v.toFixed(3)).join(' '),'ankS',[a.ank[1].x,a.ank[1].y,a.ank[1].z].map(v=>v.toFixed(3)).join(' '),'| -1 pelvis',[-b.pelvis.x,b.pelvis.y,b.pelvis.z].map(v=>v.toFixed(3)).join(' '),'ankS',[-b.ank[0].x,b.ank[0].y,b.ank[0].z].map(v=>v.toFixed(3)).join(' '),'root',a.root.x.toFixed(3),a.root.z.toFixed(3),b.root.x.toFixed(3),b.root.z.toFixed(3));}}}
 {const kn=KNOWN[k]??{fails:[],pen:0},pen=Math.max(json[k+' +1'].pen,json[k+' -1'].pen),extra=[...bad].filter(x=>!kn.fails.includes(x)),fixed=kn.fails.filter(x=>!bad.has(x));
  if(extra.length)ratchet.push(`${k}: new failures ${extra.join(' ')}:\n  `+fails.filter(f=>f.startsWith(k+' ')&&extra.some(x=>f.includes(' '+x+':'))).join('\n  '));
  if(fixed.length)ratchet.push(`${k}: ${fixed.join(' ')} now pass${fixed.length>1?'':'es'}: delete ${fixed.length>1?'them':'it'} from KNOWN in tests/skill-move-clearance.cjs`);
  if(pen>kn.pen)ratchet.push(`${k}: worst penetration ${pen} mm is deeper than the recorded ${kn.pen} mm`);}
 verdict.push(`${k.padEnd(19)} ${bad.size?'FAIL '+[...bad].sort((a,b)=>+a.slice(1)-+b.slice(1)).join(' '):'PASS'}`);json[k]={fails:[...bad]};
}
console.log('move                side | worst penetration        | closest free part (mm) | touching part | non-playing leg | boot at contact | safety net (mm)');
console.log(rows.join('\n'));console.log('\nverdict (all checks, both feet):\n'+verdict.join('\n'));
if(process.argv.includes('--surf'))console.log('\nA21, the touching boot at its touches, 1/60 s vs 1/240 s:\n'+rateRows.join('\n'));
if(process.argv.includes('--surf'))console.log('\nA20, the touch as drawn (1/60 s run):\n'+surfRows.join('\n'));
if(process.argv.includes('--known'))console.log(moves.map(([,k])=>` ${k}:{fails:[${json[k].fails.sort((a,b)=>+a.slice(1)-+b.slice(1)).map(x=>`'${x}'`).join(', ')}],pen:${Math.max(json[k+' +1'].pen,json[k+' -1'].pen)>0?Math.ceil(Math.max(json[k+' +1'].pen,json[k+' -1'].pen))+2:0}},`).join('\n'));
if(process.argv.includes('--a22'))console.log('\nA22 ball truth between touches (60 fps; 240 fps when it differs):\n'+a22Rows.join('\n'));
if(REPORT||process.argv.includes('--a25'))if(a25Rows.length)console.log('\nA25 air ball truth (juggling clips):\n'+a25Rows.join('\n'));
if(REPORT||process.argv.includes('--a25'))if(a26Rows.length)console.log('\nA26 leg vs body (juggling clips, 60 + 240 fps):\n'+a26Rows.join('\n'));
if(a24Rows.length)console.log('\n'+a24Rows.join('\n'));
if(ghostRows.length&&(REPORT||process.argv.includes('--ghost')))console.log('\n'+ghostRows.join('\n'));
if(A5TAB)console.log('\nA5 table (max residual mm from the neighbours\' midpoint per frame; limits at 60 fps knee / ankle 35, pelvis 8, head 12):\n'+a5Rows.join('\n'));
if(arg('json'))fs.writeFileSync(arg('json'),JSON.stringify(json,null,1));
// (dec4p) the gate also runs FRAMECHECK (tests/skill-move-framing.cjs): the five moves' DEFAULT views in the PLAYING viewer, both
// feet, 390x844 + 375x667, checks a-f(+g). A failing move fails the gate (it has no known-failures list).
{const r=require('node:child_process').spawnSync(process.execPath,[require('node:path').join(__dirname,'skill-move-framing.cjs')],{encoding:'utf8'});const last=(r.stdout||'').trim().split('\n').pop();
 console.log(last);if(r.status!==0)ratchet.push('framecheck: '+last);}
if(REPORT){console.log(`\n${fails.length} check failures`+(process.argv.includes('--quiet')?'':':\n'+fails.join('\n')));}
else{assert.equal(ratchet.length,0,'move-quality ratchet:\n'+ratchet.join('\n'));
 const done=verdict.filter(v=>v.endsWith('PASS')).length;
 console.log(`skill-move-clearance: ${moves.length} moves x 2 foot sides on the solved bean; ${done} pass every check, ${moves.length-done} are held by the ratchet (no new failure, no deeper penetration) — ok`);}
