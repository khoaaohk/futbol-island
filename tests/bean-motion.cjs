// Bean body mechanics, batches A (the run) and B (the bending bean), Nov 26 2026 (lib/graphics/player.ts BEAN_MOTION).
// Presentation only: these check the shape of the motion on the solved rig, and that the dev switch restores the old one.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),T=require('three');
const ROOT=path.resolve(__dirname,'..'),cache=new Map();
function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 new Function('module','exports','require',code)(m,m.exports,n=>{if(n.startsWith('.')||n.startsWith('@/')){const base=n.startsWith('@/')?path.join(ROOT,n.slice(2)):path.resolve(path.dirname(file),n);for(const ext of ['.ts','.tsx','/index.ts',''])if(fs.existsSync(base+ext)&&fs.statSync(base+ext).isFile())return load(base+ext);}return require(n);});
 return m.exports;}
const {createPlayer,setBeanMotion,beanMotionOn,BEAN_MOTION}=load(path.join(ROOT,'lib/graphics/libraryPlayer.ts'));
const DT=1/60,J=(r,n)=>r.root.getObjectByName(n),v=new T.Vector3(),q=new T.Quaternion();
// Grounding is judged by the SOLE, not the ankle (merge with the feet batch, Nov 26 2026): the boot now rolls heel → toe, so the ankle
// rises while the toe is still on the grass. Lowest sole point (heel or ball, ankle-local) + the flat boot's .08 keeps the old thresholds.
const ankleY=(r,s)=>{const m=J(r,s+'-ankle').matrixWorld;let y=Infinity;for(const pz of[-.06,.12])y=Math.min(y,v.set(0,-.08,pz).applyMatrix4(m).y);return y+.08;};
const pitchOf=(r,n)=>{J(r,n).getWorldQuaternion(q);v.set(0,1,0).applyQuaternion(q);return Math.atan2(v.z,v.y);};// facing 0: +z is forward
const rollOf=(r,n)=>{J(r,n).getWorldQuaternion(q);v.set(0,1,0).applyQuaternion(q);return Math.atan2(v.x,v.y);};
function run(seconds,speed,sample,motion=()=>({facing:0})){const r=createPlayer('bm','home',false),out=[];let x=0,z=0;
 for(let i=0;i<Math.round(seconds*60);i++){const t=i*DT,s=speed(t);if(typeof s==='number')z+=s*DT;else{x+=s[0]*DT;z+=s[1]*DT;}r.update(x,z,DT,t,false,motion(t));r.root.updateMatrixWorld(true);out.push(sample(r,t));}
 r.dispose();return out;}
const gait=r=>({top:pitchOf(r,'player-chest'),bottom:pitchOf(r,'armor-torso'),l:ankleY(r,'left'),r:ankleY(r,'right'),pelvis:J(r,'player-pelvis').position.y,elbow:-J(r,'left-elbow').rotation.x});
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,range=a=>Math.max(...a)-Math.min(...a);
const flight=s=>s.filter(f=>f.l>.095&&f.r>.095).length/s.length,steps=s=>{let n=0;for(let i=1;i<s.length;i++)for(const k of ['l','r'])if(s[i-1][k]>=.095&&s[i][k]<.095)n++;return n/(s.length*DT);};
assert.equal(beanMotionOn(),true,'the new motion is on by default');
for(const k of Object.keys(BEAN_MOTION))assert.equal(typeof BEAN_MOTION[k],'number','BEAN_MOTION.'+k+' is a tunable number');
const sprintClip=()=>run(4.5,t=>Math.min(6.9,t*6),gait),walkClip=()=>run(4,()=>1.4,gait),jogClip=()=>run(4,t=>Math.min(3.6,t*5),gait);
const sprint=sprintClip(),walk=walkClip(),jog=jogClip();
setBeanMotion(false);const oldSprint=sprintClip(),oldWalk=walkClip();setBeanMotion(true);
// A. Lean follows acceleration: hard on the first steps, modest at top speed; the old motion did the opposite.
const early=mean(sprint.slice(18,42).map(f=>f.top)),steady=mean(sprint.slice(210).map(f=>f.top)),oldSteady=mean(oldSprint.slice(210).map(f=>f.top));
assert(early>.3,'the first steps of a sprint lean hard: '+early.toFixed(3));
assert(steady>.12&&steady<.27,'top speed runs tall: '+steady.toFixed(3));
assert(early>steady+.15,'the lean eases as speed plateaus');
assert(oldSteady>steady+.15,'the old motion leaned by speed: '+oldSteady.toFixed(3));
assert(mean(walk.slice(120).map(f=>f.top))<.1,'a walk is nearly upright');
// A. Stride, cadence, flight and bob change with speed; a walk keeps a boot down.
assert(steps(sprint.slice(180))<steps(oldSprint.slice(180))-1,'a sprint takes longer, fewer steps: '+steps(sprint.slice(180)).toFixed(2)+' vs '+steps(oldSprint.slice(180)).toFixed(2));
assert(flight(sprint.slice(180))>.25&&flight(sprint.slice(180))>flight(oldSprint.slice(180))+.1,'a sprint has a real flight phase: '+flight(sprint.slice(180)).toFixed(2));
assert(flight(jog.slice(120))>.08&&flight(jog.slice(120))<flight(sprint.slice(180)),'a jog has a short flight phase: '+flight(jog.slice(120)).toFixed(2));
assert.equal(flight(walk.slice(120)),0,'a walk never leaves the ground');
assert(range(sprint.slice(180).map(f=>f.pelvis))>range(walk.slice(120).map(f=>f.pelvis))*1.8,'the bob grows with speed');
assert(range(sprint.slice(180).map(f=>f.pelvis))<.07,'the bob stays a bean-sized bounce');
// A. Feet still match the ground: a boot that stays down does not travel.
{const r=createPlayer('slip','home',false);let z=0,worst=0,prev;for(let i=0;i<300;i++){z+=Math.min(6.9,i*DT*6)*DT;r.update(0,z,DT,i*DT,false,{facing:0});r.root.updateMatrixWorld(true);const a=['left','right'].map(s=>J(r,s+'-ankle').getWorldPosition(new T.Vector3()));
  if(prev)for(let k=0;k<2;k++)if(a[k].y<.078&&prev[k].y<.078)worst=Math.max(worst,Math.hypot(a[k].x-prev[k].x,a[k].z-prev[k].z));prev=a;}r.dispose();
 assert(worst<.012,'a planted boot does not slide at any speed up to a sprint: '+worst.toFixed(4));}
// A. Arms: elbows near 90 degrees running, loose walking.
{const e=sprint.slice(180).map(f=>f.elbow),w=walk.slice(120).map(f=>f.elbow);assert(Math.min(...e)>1.1&&Math.max(...e)<1.95,'running elbows stay near 90 degrees: '+Math.min(...e).toFixed(2)+'..'+Math.max(...e).toFixed(2));assert(Math.max(...w)<.85,'walking arms hang loose: '+Math.max(...w).toFixed(2));}
// B. The bean bends: in a hard start the top leans further than the bottom; in a cut the waist and chest carry part of the bank.
{const f=sprint[36];assert(f.top>f.bottom+.05,'the body curls into the acceleration: top '+f.top.toFixed(3)+' bottom '+f.bottom.toFixed(3));
 const o=oldSprint[36];assert(Math.abs(o.top-o.bottom)<.03,'the old body tipped as one piece');}
{const cut=on=>{setBeanMotion(on);const s=run(2.2,t=>{const h=t<1.2?0:Math.min(Math.PI/2,(t-1.2)*3.6);return [Math.sin(h)*5,Math.cos(h)*5];},(r,t)=>({t,lumbar:J(r,'player-lumbar').rotation.z,chest:J(r,'player-chest').rotation.z,hips:J(r,'player-pelvis').rotation.y,head:J(r,'player-head').rotation.y}),t=>({facing:t<1.2?0:Math.min(Math.PI/2,(t-1.2)*3.6),intentHeading:t>1.05?Math.PI/2:0})).filter(f=>f.t>1.1);setBeanMotion(true);
  return {bend:Math.max(...s.map(f=>Math.abs(f.lumbar+f.chest))),hips:Math.max(...s.map(f=>f.hips)),head:Math.max(...s.map(f=>f.head))};};
 const a=cut(true),b=cut(false);
 assert(a.bend>.2&&a.bend>b.bend+.12,'a cut bends the bean sideways: '+a.bend.toFixed(3)+' (was '+b.bend.toFixed(3)+')');
 assert(a.hips>b.hips+.1,'the hips lead the turn: '+a.hips.toFixed(3)+' (was '+b.hips.toFixed(3)+')');
 assert(a.head>b.head+.05,'the head looks into the turn: '+a.head.toFixed(3)+' (was '+b.head.toFixed(3)+')');}
// The rest pose is untouched (no lean, bend or squash standing still).
{const s=run(1,()=>0,r=>[J(r,'armor-torso').rotation.x,J(r,'player-lumbar').rotation.x,J(r,'player-chest').rotation.z,J(r,'armor-torso').scale.y-1]).pop();for(const x of s)assert(Math.abs(x)<.02,'standing still is unchanged: '+x);}
console.log('BEAN_MOTION_PASS',JSON.stringify({early:+early.toFixed(3),steady:+steady.toFixed(3),oldSteady:+oldSteady.toFixed(3),sprintSteps:+steps(sprint.slice(180)).toFixed(2),flight:+flight(sprint.slice(180)).toFixed(2)}));
