// Ball clearance of the move library (lib/graphics/skillClearance.ts; move polish, Nov 26 2026).
// Owner: "the foot is going through the ball. this shouldn't happen". Every built ground move and every solo ball skill, both
// foot sides, is played on the SOLVED house bean the way the viewer plays it (fixed steps, then the run-out), at two step sizes
// (1x and slow motion), and the ball is measured against each boot, shin, thigh and the body egg on the row the limb shader
// draws from. Rules:
//   1. nothing overlaps the ball by more than 5 mm with the legs measured 10 % thicker (CLEARANCE_MARGIN), and nothing overlaps
//      it at all as drawn, EXCEPT the touching part inside its contact window (<= 8 mm: a pressed ball);
//   2. the leg that is not playing the ball stays >= 2 cm clear (a leg with no contact in the move: always; otherwise during
//      the other leg's contact windows);
//   3. at each contact the touching boot really meets the ball (gap <= 2 cm);
//   4. the ball never sinks into the grass;
//   5. the viewer's safety net (clearanceNudge) never fires for the house bean.
// Run: node tests/skill-move-clearance.cjs [--report] [--only=a,b] [--json=file]   (--report prints the table and never fails)
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm'),path=require('node:path'),T=require('three');
const ROOT=path.resolve(__dirname,'..'),GRAPHICS=path.join(ROOT,'lib/graphics');
const loaded=new Map();
function load(file,relativeDir){file=path.resolve(file);if(loaded.has(file))return loaded.get(file);const m={exports:{}};loaded.set(file,m.exports);const dir=relativeDir??path.dirname(file);
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,require:n=>n.startsWith('.')?load(path.resolve(dir,n+'.ts')):require(n),console,Math,Map,WeakMap,Set,Float64Array,Float32Array,URLSearchParams});return m.exports;}
const style=load(path.join(GRAPHICS,'characterStyle.ts'));
const {createPlayer}=load(path.join(GRAPHICS,'player.ts'));
const S=load(path.join(GRAPHICS,'skillMoves.ts')),SO=load(path.join(GRAPHICS,'soloSkills.ts')),FT=load(path.join(GRAPHICS,'freestyleTricks.ts'));
const B=load(path.join(GRAPHICS,'beanSkin.ts')),C=load(path.join(GRAPHICS,'skillClearance.ts'));
const arg=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.split('=')[1],REPORT=process.argv.includes('--report'),ONLY=arg('only')?.split(',');
const TRACE=arg('trace'),TSTEP=Number(arg('every')??3),TSIDE=Number(arg('side')??1);
const GROUND=['cruyffTurn','stepover','dragBack','insideCut','bodyFeint','scissors','fakeShot','nutmeg','outsideCut','croqueta','roulette','elastico'];
const R=S.SKILL_BALL_RADIUS,TAIL_S=.8,WARM=40,PARTS=C.CLEAR_PARTS;
// the boot the module measures is the boot the skin draws
{const E=C.BOOT_ELLIPSOID;assert(fs.readFileSync(path.join(GRAPHICS,'beanSkin.ts'),'utf8').includes(`ellipsoidPart(0,${String(E.cy).replace('0.','.')},${String(E.cz).replace('0.','.')},${String(E.rx).replace('0.','.')},${String(E.ry).replace('0.','.')},${String(E.rz).replace('0.','.')},`),'BOOT_ELLIPSOID mirrors beanSkin\'s boot');}
for(const k of GROUND)assert(S.SKILL_MOVES[k]?.steps,k+': a built library move');
assert(Object.keys(S.SKILL_MOVES).filter(k=>S.SKILL_MOVES[k].steps).every(k=>GROUND.includes(k)),'every library move (a move with steps) is in the clearance list');

function bean(id){style.setCharacterStyle('bean');const r=createPlayer(id,'home');style.setCharacterStyle(undefined);const skin=B.beanSkinOf(r);assert(skin,'the house bean has a bean skin');return {r,skin};}
const inv=new T.Matrix4(),bv=new T.Vector3(),cm=C.createClearance(),c1=C.createClearance(),nudge={x:0,y:0,z:0};
function measure(run,{r,skin},ball,mask,p,phase){
 r.root.updateMatrixWorld(true);skin.sync();inv.copy(r.root.matrixWorld).invert();bv.set(ball.x,ball.y,ball.z).applyMatrix4(inv);
 C.beanClearance(skin.data,bv.x,bv.y,bv.z,R,cm);C.beanClearance(skin.data,bv.x,bv.y,bv.z,R,c1,1);
 const fired=C.clearanceNudge(c1,mask,nudge);if(fired>run.net.depth)run.net={depth:fired,p,phase};
 for(let i=0;i<7;i++){
  const touching=mask>>i&1,d=cm.d[i],slot=touching?run.touch:run.free;
  if(d<slot[i].d)slot[i]={d,p,phase};
  // the other leg while a boot is on the ball (or always, for a leg that never plays): 2 cm of air
  if(i<6&&!touching){const side=i%2,legBits=0b010101<<side,playing=run.legPlays[side],otherOn=mask&~legBits&63;if((!playing||otherOn)&&d<run.idle[i].d)run.idle[i]={d,p,phase};}
 }
 if(ball.y-R<run.grass.d)run.grass={d:ball.y-R,p,phase};
}
// --trace=<move>: the solved timeline (side +1, 1/60 s steps): ball and ankles in ROOT space (cm), each part's gap (mm), * = may touch
function trace({skin},p,mask){const d=skin.data,f=B.BD.frames,c=v=>(v*100).toFixed(0).padStart(4),an=k=>`${c(d[(f+3*k)*4+3])}${c(d[(f+3*k+2)*4+3])}${c(d[(f+3*k+1)*4+3])}`;
 console.log(`p ${p.toFixed(3)} ball x z y ${c(bv.x)}${c(bv.z)}${c(bv.y)} | ankL ${an(2)} | ankR ${an(3)} | `+PARTS.map((n,i)=>n+(mask>>i&1?'*':' ')+(cm.d[i]*1000).toFixed(0).padStart(4)).join(' '));}
const blank=()=>PARTS.map(()=>({d:Infinity,p:0,phase:''}));
const newRun=(name,side,legPlays)=>({name,side,legPlays,free:blank(),touch:blank(),idle:blank(),grass:{d:Infinity,p:0},net:{depth:0,p:0},hits:[]});

function playMove(type,side,dt){
 const spec=S.SKILL_MOVES[type],b=bean('clr-'+type+side+dt),r=b.r,run=newRun(type,side,[0,1].map(i=>spec.contacts.some(c=>((c.leg==='s'?side:-side)<0?0:1)===i)));
 const start={x:0,z:0,yaw:0},at={x:0,z:0},ball={x:0,y:R,z:0},m={facing:0};let el=0;
 S.applySkill(m,type,0,side,start,at,ball);m.skill=undefined;
 for(let i=0;i<WARM;i++){el+=1/60;r.update(0,0,1/60,el,false,{facing:0,turnSmoothing:60});}
 const n=Math.round(spec.seconds/dt),prev={x:0,z:0},prevB={x:0,y:0,z:0};
 for(let i=0;i<=n;i++){const p=Math.min(1,i/n);
  if(i===n){S.applySkill(m,type,1-dt/spec.seconds,side,start,prev,prevB);}
  const alive=S.applySkill(m,type,p,side,start,at,ball);el+=dt;r.update(at.x,at.z,dt,el,false,m);if(!alive)m.skill=undefined;
  const mask=C.moveContactMask(spec.contacts,spec.seconds,p,side);measure(run,b,ball,mask,p,'move');
  if(TRACE===type&&side===TSIDE&&dt>.01&&i%TSTEP===0)trace(b,p,mask);
  for(const c of spec.contacts)if(Math.abs(p-c.p)<.5/n){const part=(c.leg==='s'?side:-side)<0?0:1;run.hits.push({p:c.p,part,gap:cm.d[part]});}
 }
 // the viewer's run-out: the end velocity of root and ball decays by exp(-2.4 t) for TAIL_S
 const v={x:(at.x-prev.x)/dt,z:(at.z-prev.z)/dt,bx:(ball.x-prevB.x)/dt,bz:(ball.z-prevB.z)/dt};
 for(let t=0;t<TAIL_S;t+=dt){const k=Math.exp(-dt*2.4);el+=dt;at.x+=v.x*dt;at.z+=v.z*dt;v.x*=k;v.z*=k;ball.x+=v.bx*dt;ball.z+=v.bz*dt;v.bx*=k;v.bz*=k;
  r.update(at.x,at.z,dt,el,false,m);measure(run,b,ball,0,1+t/spec.seconds,'run-out');if(TRACE===type&&side===TSIDE&&dt>.01&&Math.round(t/dt)%(TSTEP*2)===0)trace(b,1+t/spec.seconds,0);}
 r.dispose();return run;
}
function playSolo(id,side,dt){
 const sk=SO.SOLO_SKILLS[id],clip=sk.rep,b=bean('clr-'+id+side+dt),r=b.r,legs=r.profile.legs,sc=Math.abs(r.root.scale.y)||1,pr=.88+(legs-1)*.83;
 const cx=SO.createSoloCtx({legs,pelvisRest:pr,headTop:r.headTop!==undefined?r.headTop/sc:pr+1.01,ground:r.root.userData.beanBody?.ground??FT.CLASSIC_GROUND}),f=SO.createSoloFrame();
 const beats=clip.def.beats,run=newRun(id,side,[0,1].map(i=>beats.some(q=>q.s!==0&&q.c!=='ground'&&(q.s*side>0?1:0)===i)));
 const n=Math.round(clip.seconds/dt),m={facing:0},ball={x:0,y:0,z:0};
 SO.sampleSolo(clip,0,side,cx,f);m.trick=f.pose;for(let i=0;i<WARM;i++)r.update(0,0,1/60,100,false,m);
 for(let i=0;i<=n;i++){const p=i/n;SO.sampleSolo(clip,p,side,cx,f);m.trick=f.pose;r.update(0,0,dt,100+p*clip.seconds,false,m);
  ball.x=f.ball.x;ball.y=f.ball.y;ball.z=f.ball.z;measure(run,b,ball,C.soloContactMask(beats,clip.def.starts,p*clip.seconds,side),p,'move');}
 r.dispose();return run;
}

const mm=d=>d===Infinity?'   -':(d*1000).toFixed(0).padStart(4),rows=[],fails=[],json={};
const moves=[...GROUND.map(k=>['move',k]),...SO.SOLO_SKILL_IDS.map(k=>['solo',k])].filter(([,k])=>!ONLY||ONLY.includes(k));
for(const [kind,k] of moves)for(const side of [1,-1]){
 // two step sizes: the viewer's 1/60 s step and a slow-motion step, so no overlap hides between samples (>= 120 samples a move)
 const runs=[1/60,1/240].map(dt=>kind==='move'?playMove(k,side,dt):playSolo(k,side,dt)),tag=`${k} ${side>0?'+1':'-1'}`;
 const worst=(slot,i)=>runs.map(r=>r[slot][i]).reduce((a,b)=>b.d<a.d?b:a);
 let wf={d:Infinity},wfi=0,wt={d:Infinity},wti=0,wi={d:Infinity},wii=0;
 for(let i=0;i<7;i++){const f=worst('free',i),t=worst('touch',i),id=worst('idle',i);if(f.d<wf.d){wf=f;wfi=i;}if(t.d<wt.d){wt=t;wti=i;}if(id.d<wi.d){wi=id;wii=i;}
  if(f.d<-.005)fails.push(`${tag}: ${PARTS[i]} is ${(-f.d*1000).toFixed(0)} mm inside the ball at p ${f.p.toFixed(3)} (${f.phase})`);
  if(t.d<-C.CONTACT_OVERLAP-.0005)fails.push(`${tag}: touching ${PARTS[i]} presses ${(-t.d*1000).toFixed(0)} mm into the ball at p ${t.p.toFixed(3)} (max 8)`);
  if(i<6&&id.d<.02)fails.push(`${tag}: the non-playing ${PARTS[i]} is ${(id.d*1000).toFixed(0)} mm from the ball at p ${id.p.toFixed(3)} (${id.phase}; needs 20)`);}
 const grass=runs.map(r=>r.grass).reduce((a,b)=>b.d<a.d?b:a),net=runs.map(r=>r.net).reduce((a,b)=>b.depth>a.depth?b:a);
 if(grass.d<-.002)fails.push(`${tag}: the ball is ${(-grass.d*1000).toFixed(0)} mm in the grass at p ${grass.p.toFixed(3)}`);
 if(net.depth>0)fails.push(`${tag}: the viewer's safety net would fire (${(net.depth*1000).toFixed(1)} mm at p ${net.p.toFixed(3)}, ${net.phase})`);
 let gapMax=-Infinity;for(const r of runs)for(const h of r.hits){gapMax=Math.max(gapMax,h.gap);if(h.gap>.02)fails.push(`${tag}: at the contact p ${h.p} the ${PARTS[h.part]} is ${(h.gap*1000).toFixed(0)} mm short of the ball`);}
 const pen=Math.max(0,-wf.d,-wt.d),at=-wf.d>=-wt.d?wf:wt,ati=-wf.d>=-wt.d?wfi:wti;
 rows.push(`${k.padEnd(19)} ${side>0?'+1':'-1'} | ${(pen*1000).toFixed(0).padStart(4)} mm ${pen>0?PARTS[ati].padEnd(6)+' p '+at.p.toFixed(2):'              '} | free ${mm(wf.d)} ${PARTS[wfi].padEnd(6)} p ${wf.p?.toFixed(2)} | touch ${mm(wt.d)} | idle leg ${mm(wi.d)} ${wi.d===Infinity?'':PARTS[wii].padEnd(6)+' p '+wi.p.toFixed(2)} | contact gap ${gapMax===-Infinity?'   -':mm(gapMax)} | net ${(net.depth*1000).toFixed(1)}`);
 json[tag]={pen:+(pen*1000).toFixed(1),part:pen>0?PARTS[ati]:null,p:pen>0?+at.p.toFixed(3):null,free:+(wf.d*1000).toFixed(1),touch:wt.d===Infinity?null:+(wt.d*1000).toFixed(1),idle:wi.d===Infinity?null:+(wi.d*1000).toFixed(1),net:+(net.depth*1000).toFixed(1)};
}
console.log('move                side | worst penetration        | closest free part (mm, legs +10 %) | touching part | non-playing leg | boot at contact | safety net (mm)');
console.log(rows.join('\n'));
if(arg('json'))fs.writeFileSync(arg('json'),JSON.stringify(json,null,1));
if(REPORT){console.log(`\n${fails.length} rule breaks:\n`+fails.join('\n'));}
else{assert.equal(fails.length,0,fails.length+' clearance rule breaks:\n'+fails.join('\n'));console.log('skill-move-clearance: '+moves.length+' moves x 2 foot sides, boots / shins / thighs / body clear of the ball, contacts meet, safety net silent — all passed');}
