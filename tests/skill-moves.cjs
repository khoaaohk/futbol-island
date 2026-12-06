// Skill moves (lib/graphics/skillMoves.ts, docs/player-moves/MOVES.md, contract "Skill moves lane").
// Run: node tests/skill-moves.cjs
// Covers: the reaction-channel layout, every move's phase data, boot-ball contact on the SOLVED rig, the
// weight-bearing boot staying planted, ground guard (classic meshes and the bean shape), limbs within reach,
// per-move key poses, fade-out, reduced motion, the host helpers, and parity when `skill` is absent.
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto'),T=require('three');
const ROOT=path.resolve(__dirname,'..'),GRAPHICS=path.join(ROOT,'lib/graphics');
const loaded=new Map();
function load(file,relativeDir){file=path.resolve(file);if(loaded.has(file))return loaded.get(file);const m={exports:{}};loaded.set(file,m.exports);const dir=relativeDir??path.dirname(file);
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,require:n=>n.startsWith('.')?load(path.resolve(dir,n+'.ts')):require(n),console,Math,Map,WeakMap,Set,Float64Array,Float32Array,URLSearchParams});return m.exports;}
const style=load(path.join(GRAPHICS,'characterStyle.ts'));
const {createPlayer,profileFor,REACT,setBeanMotion}=load(path.join(GRAPHICS,'libraryPlayer.ts'));
const S=load(path.join(GRAPHICS,'librarySkillMoves.ts'));
const DT=1/60,R=S.SKILL_BALL_RADIUS;
const J=(r,n)=>r.root.getObjectByName(n),W=(r,n)=>J(r,n).getWorldPosition(new T.Vector3());

// ---------------------------------------------------------------- 1. data
assert.deepEqual({...S.SKILL_CHANNELS},{...REACT},'skill channels mirror the rig\'s REACT layout');
// Feet, batch C (Nov 26 2026): the layout grew on purpose by ONE block appended after the legs: foot yaw + foot roll per leg
// (2 × 2 values at 34, size 34 → 38). Every older index is pinned unchanged, so reactions, signature moves and arcade rigs
// that write arms / legs by index keep working. Change these numbers only together with REACT and SKILL_CHANNELS.
assert.deepEqual({arm:REACT.arm,leg:REACT.leg,foot:REACT.foot,size:REACT.size},{arm:14,leg:22,foot:34,size:38},'pinned channel layout: arms 14, legs 22 (6 each), feet 34 (yaw, roll each), 38 values');
assert(S.SKILL_TYPES.length>=29,'at least 29 skill moves');
const BATCH2=['insideCut','outsideCut','fakeShot','nutmeg','chipShot','trivela','toePoke','finesseShot','knuckleball','blockTackle','pokeTackle','keeperThrow','keeperRoll','keeperPunt','airplane','kneeSlide','thankPasser'];
for(const k of ['bodyFeint','stepover','scissors','cruyffTurn','dragBack','croqueta','elastico','roulette','rainbowFlick','shield','shoulderCharge','scan',...BATCH2])assert(S.SKILL_TYPES.includes(k),k+' exists');
for(const k of S.SKILL_TYPES)assert(['dribble','shoot','defend','keeper','celebrate','vision'].includes(S.SKILL_MOVES[k].group),k+': a teaching group');
for(const k of BATCH2)assert.equal(S.SKILL_MOVES[k].ball,!['airplane','kneeSlide','thankPasser'].includes(k),k+': only the celebrations are ball-less');
for(const k of S.SKILL_TYPES){
 const s=S.SKILL_MOVES[k];
 assert(s.seconds>.5&&s.seconds<3,k+': a readable duration');
 assert(0<s.phases[0]&&s.phases[0]<s.phases[1]&&s.phases[1]<s.phases[2]&&s.phases[2]<1,k+': anticipation < action < follow-through < recovery');
 for(const c of s.contacts)assert(c.p>=s.phases[0]&&c.p<=s.phases[2],k+`: contact ${c.p} between the anticipation and the recovery`);
 assert(s.teach.length>20&&s.label&&s.trigger,k+': teaching line, label and trigger');
 assert([1,2,3].includes(s.priority),k+': priority');
 assert.equal(!!s.ball,S.skillBall(k,.5,1)!==false,k+': ball flag matches skillBall');
}

// Teaching steps (move library, Nov 26 2026): rising, inside the move, named, and every contact inside one step.
for(const k of S.SKILL_TYPES){
 const st=S.SKILL_MOVES[k].steps;if(!st)continue;
 assert(st.length>=3,k+': at least three teaching steps');
 assert.equal(st[0].p,0,k+': the first step starts the move');
 for(let i=0;i<st.length;i++){const x=st[i];
  assert(x.p>=0&&x.p<1,k+`: step ${x.name} inside the move`);
  if(i>0)assert(x.p>st[i-1].p,k+`: steps increase (${x.name})`);
  assert(x.name.length>2&&x.say.length>30&&x.say.length<220,k+`: step ${x.name} has a name and a kid-sized line`);
  const end=i+1<st.length?st[i+1].p:1;if(x.show!==undefined)assert(x.show>=x.p&&x.show<end,k+`: ${x.name} still inside its step`);}
 for(const c of S.SKILL_MOVES[k].contacts){const i=st.findIndex((x,j)=>x.p<=c.p&&c.p<(st[j+1]?.p??1));assert(i>=0,k+`: contact ${c.p} inside a step`);
  const first=Math.min(...S.SKILL_MOVES[k].contacts.filter(d=>d.p>=st[i].p&&d.p<(st[i+1]?.p??1)).map(d=>d.p));
  assert(first-st[i].p<.08,k+`: the first touch ${first} comes early in its step (${st[i].name}), so the step names the touch`);}
}
assert(S.SKILL_MOVES.cruyffTurn.steps?.length>=5,'cruyffTurn: named teaching steps');

// Ghost defender tracks (move library viewer pass 2, Nov 26 2026): every move with teaching steps (a library move) has one; keys
// rise from 0 to 1; over the whole move and the viewer's run-out, on both foot sides, the defender's body, and its stabbing foot
// in the lunge, stay clear of the ball and the attacker (nothing passes through the ghost).
{const POSES=new Set(['set','lunge','lean+','lean-','chase','wide']),THROUGH_LEGS=new Set(['nutmeg']);let n=0;
 for(const k of S.SKILL_TYPES){const st=S.SKILL_MOVES[k].steps;if(!st)continue;const d=S.SKILL_MOVES[k].defender;
  assert(d&&d.keys.length>=4,k+': a library move has a defender track');n++;
  assert.equal(d.keys[0][0],0,k+': the defender track starts the move');assert.equal(d.keys[d.keys.length-1][0],1,k+': the defender track ends with the move');
  d.keys.forEach((x,i)=>{assert(POSES.has(x[4]),k+`: defender pose ${x[4]}`);if(i)assert(x[0]>d.keys[i-1][0],k+': defender keys rise');});
  for(const side of [1,-1]){const sec=S.SKILL_MOVES[k].seconds,q=1/60,K=(1-Math.exp(-2.4*.8))/2.4;
   const a1=S.skillFrame(k,1,side),a0=S.skillFrame(k,1-q/sec,side),b1=S.skillBall(k,1,side),b0=S.skillBall(k,1-q/sec,side);
   const runOut={x:a1.x+(a1.x-a0.x)/q*K,z:a1.z+(a1.z-a0.z)/q*K},ballOut={x:b1.x+(b1.x-b0.x)/q*K,z:b1.z+(b1.z-b0.z)/q*K};
   let minBall=9,minBody=9,minFoot=9,through=false;
   for(let i=0;i<=121;i++){const p=Math.min(1,i/120),g=S.skillDefender(k,p,side),a=i>120?runOut:S.skillFrame(k,p,side),b=i>120?ballOut:S.skillBall(k,p,side);
    const tip={x:g.x+(Math.sin(g.face)*.55+Math.cos(g.face)*-.12*side)*g.lunge,z:g.z+(Math.cos(g.face)*.55-Math.sin(g.face)*-.12*side)*g.lunge};
    // The nutmeg (batch C) is the one track the ball goes THROUGH: it may pass the centre only rolling on the grass, between
    // the feet of the planted stance (dec4d: the nutmeg uses the square-on `wide` stance, ankles at local x ±.46; the ball within
    // .04 m of the middle line; the real capsule clearance, 32 mm at worst, is measured by resume-dec4d/tools/nutlegs.cjs).
    // (nutmeg2, Dec 5) once the ball has gone through the middle (within .1 m of his centre), a defender still in his planted stance
    // may start to turn (too late) while it leaves; the real clearance is gated by A26 in tests/skill-move-clearance.cjs (the ghost
    // AS DRAWN, >= 30 mm, 60 + 240 fps).
    const still=THROUGH_LEGS.has(k)&&g.lunge<.02&&Math.abs(g.lean)<.02&&g.chase<.02&&(b.y===undefined||b.y<R+.02),mid=Math.abs((b.x-g.x)*Math.cos(g.face)-(b.z-g.z)*Math.sin(g.face))<.04;
    if(still&&mid&&Math.hypot(g.x-b.x,g.z-b.z)<.1)through=true;const legs=still&&(mid||through);
    if(!legs)minBall=Math.min(minBall,Math.hypot(g.x-b.x,g.z-b.z));minBody=Math.min(minBody,Math.hypot(g.x-a.x,g.z-a.z));
    if(g.lunge>.05)minFoot=Math.min(minFoot,Math.hypot(tip.x-b.x,tip.z-b.z),Math.hypot(tip.x-a.x,tip.z-a.z)-.2);}
   assert(minBall>=.5,k+` side ${side}: the defender stays clear of the ball (${minBall.toFixed(2)} m)`);
   assert(minBody>=.75,k+` side ${side}: the defender stays clear of the attacker (${minBody.toFixed(2)} m)`);
   assert(minFoot>=.25,k+` side ${side}: the lunging foot misses the ball and the attacker (${minFoot.toFixed(2)} m)`);}}
 assert(n>=6,'the six library moves have defender tracks');}

// ---------------------------------------------------------------- helpers
function beanLowest(r){
 r.root.updateMatrixWorld(true);let low=Infinity;const p=new T.Vector3();
 const seg=(a,b,ra,rb)=>{for(let k=0;k<=8;k++){const t=k/8;p.lerpVectors(a,b,t);low=Math.min(low,p.y-(ra+(rb-ra)*t));}};
 const torso=J(r,'armor-torso');for(let k=0;k<=20;k++){const u=k/20;p.set(0,-.13+u*1.15,0);torso.localToWorld(p);low=Math.min(low,p.y-.32*Math.pow(Math.max(0,1-Math.pow(Math.abs(2*u-1),2.2)),1/2.2));}
 for(const s of ['left','right']){
  const sh=W(r,s+'-shoulder'),el=W(r,s+'-elbow'),hand=J(r,s+'-elbow').localToWorld(new T.Vector3(0,-.265,0));seg(sh,el,.058,.05);seg(el,hand,.05,.045);low=Math.min(low,hand.y-.06);
  const hip=W(r,s+'-hip'),kn=W(r,s+'-knee');seg(hip,kn,.068,.06);
 }
 return low;
}
function classicLowest(r){
 r.root.updateMatrixWorld(true);let body=Infinity;const v=new T.Vector3();
 r.root.traverse(o=>{if(!o.isMesh)return;for(let q=o;q;q=q.parent)if(!q.visible)return;if(/-ankle$/.test(o.parent?.name??''))return;const pos=o.geometry.attributes.position;for(let i=0;i<pos.count;i+=3){v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);body=Math.min(body,v.y);}});
 return body;
}
const finite=r=>{let ok=true;r.root.updateMatrixWorld(true);r.root.traverse(o=>{for(const e of o.matrixWorld.elements)if(!Number.isFinite(e))ok=false;});return ok;};
// Boot surface point (ankle + the surface offset in the body's heading frame).
// The offset turns with the boot's authored yaw (feet, batch C): a toe-in inside hook meets the ball behind the boot.
function surfacePoint(r,legSide,surface,moveSide,footYaw=0,tilt=[0,0]){
 // (move polish 3, Nov 26 2026) the surface turns with the boot's authored pitch and roll too (a sole with the toe up has the ball ahead of the ankle), as the driver's pins now do
 const an=W(r,legSide<0?'left-ankle':'right-ankle'),sg=legSide*moveSide,off=S.skillSurfaceOffset(surface,sg),yaw=r.root.rotation.y,v=new T.Vector3(off[0],off[1],off[2]).applyEuler(new T.Euler(tilt[0],footYaw*sg,tilt[1]*sg,'YXZ')),ox=v.x*moveSide,oz=v.z;
 return new T.Vector3(an.x+ox*Math.cos(yaw)+oz*Math.sin(yaw),an.y+v.y,an.z-ox*Math.sin(yaw)+oz*Math.cos(yaw));
}
// Plays one move with a host driving root + facing + ball through applySkill (start at (sx,0) facing `yaw`).
function play(type,side,{st='classic',reduced=false,yaw=0,role='mid',tail=24,sample}={}){
 style.setCharacterStyle(st);const r=createPlayer('skill-'+type+side+st,'home',false);r.setProfile(profileFor(role,5));style.setCharacterStyle(undefined);
 const start={x:1.5,z:-2,yaw},root={x:start.x,z:start.z},ball={x:0,y:0,z:0},m={facing:yaw};
 for(let i=0;i<40;i++)r.update(start.x,start.z,DT,i*DT,reduced,{facing:yaw});
 const spec=S.SKILL_MOVES[type],n=Math.round(spec.seconds/DT),frames=[];
 for(let i=0;i<=n+tail;i++){
  const p=i/n;let alive=true;
  if(p<=1)alive=S.applySkill(m,type,p,side,start,root,ball);else{m.skill=undefined;}
  r.update(root.x,root.z,DT,(40+i)*DT,reduced,m);
  const f={p,i,alive,finite:finite(r),root:{...root},yaw:r.root.rotation.y,ball:{...ball},ankles:[W(r,'left-ankle'),W(r,'right-ankle')],hips:[W(r,'left-hip'),W(r,'right-hip')],pelvis:W(r,'player-pelvis'),head:W(r,'player-head'),
   torsoQ:J(r,'armor-torso').getWorldQuaternion(new T.Quaternion()),knees:[J(r,'left-knee').rotation.x,J(r,'right-knee').rotation.x],squash:J(r,'armor-torso').scale.y,
   kneeW:[W(r,'left-knee'),W(r,'right-knee')],shoulders:[W(r,'left-shoulder'),W(r,'right-shoulder')],handsW:(()=>{const a=new T.Vector3(),b=new T.Vector3();r.handPositions(a,b);return [a,b];})()};
  for(const c of spec.contacts)if(p<=1&&Math.abs(p-c.p)<.5/n){const legSide=c.leg==='s'?side:-side;f.contact=(f.contact??[]);const fy=S.skillFootYaw(type,c.p,c.leg),q=J(r,legSide<0?'left-ankle':'right-ankle').getWorldQuaternion(new T.Quaternion()),fwd=new T.Vector3(0,0,1).applyQuaternion(q);
   // the boot's real heading relative to the body (toe out + for that leg), to compare with the authored yaw
   let turn=(Math.atan2(fwd.x,fwd.z)-r.root.rotation.y)*legSide;turn-=2*Math.PI*Math.round(turn/(2*Math.PI));
   f.contact.push({c,fy,turn,err:surfacePoint(r,legSide,c.surface,side,fy,S.skillFootTilt(type,c.p,c.leg)).distanceTo(new T.Vector3(ball.x,ball.y,ball.z))});}
  if(sample)sample(r,f);
  frames.push(f);
 }
 return {r,frames,spec,n};
}
const at=(frames,p)=>frames.reduce((a,b)=>Math.abs(b.p-p)<Math.abs(a.p-p)?b:a);
const upOf=q=>new T.Vector3(0,1,0).applyQuaternion(q);
// Rig-local x of a world direction (the rig's +x for yaw y is (cos y, −sin y)).
const localX=(v,yaw)=>v.x*Math.cos(yaw)-v.z*Math.sin(yaw);

// ---------------------------------------------------------------- 2. every move, both feet, both styles
const standY={};
for(const st of ['classic','bean']){
 const r=createPlayer('stand','home',false);style.setCharacterStyle(st);style.setCharacterStyle(undefined);for(let i=0;i<40;i++)r.update(0,0,DT,i*DT,false,{facing:0});standY[st]=Math.min(W(r,'left-ankle').y,W(r,'right-ankle').y);r.dispose();
}
for(const type of S.SKILL_TYPES)for(const side of [1,-1])for(const st of ['classic','bean']){
 const tag=`${type} side ${side} ${st}`;
 const {r,frames,spec,n}=play(type,side,{st,yaw:.6,sample:(r,f)=>{f.low=st==='bean'?beanLowest(r):classicLowest(r);}});
 assert(frames.every(f=>f.finite),tag+': no NaN');
 // Boot meets ball at every contact (solved rig, not just the keyframes).
 for(const c of spec.contacts){const f=frames.find(f=>f.contact?.some(x=>x.c===c));assert(f,tag+': contact frame sampled');const e=f.contact.find(x=>x.c===c).err;assert(e<.07,tag+`: ${c.leg} ${c.surface} meets the ball at ${c.p} (${e.toFixed(3)} m)`);
  // Feet, batch C: the boot on the solved rig is really turned the authored amount at the touch (so the SURFACE that meets the
  // ball is the named one), within the rig's own small toe-out and the cross-fade.
  const x=f.contact.find(x=>x.c===c);assert(Math.abs(x.turn-x.fy)<.22,tag+`: boot turned ${x.turn.toFixed(2)} rad at ${c.p}, authored ${x.fy.toFixed(2)}`);}
 // Ground guard: nothing under the pitch; boots never below their flat standing depth.
 const low=Math.min(...frames.map(f=>f.low));assert(low>-.006,tag+`: body and limbs stay above the pitch (${low.toFixed(3)})`);
 const boot=Math.min(...frames.flatMap(f=>f.ankles.map(a=>a.y)));assert(boot>standY.classic-.004,tag+`: boots never sink (${boot.toFixed(3)})`);
 // Limbs never overstretch or fold backwards (noodle limbs cannot break).
 for(const f of frames){for(let i=0;i<2;i++){assert(f.ankles[i].distanceTo(f.hips[i])<.83*1.06*1.02+.01,tag+': leg within reach');assert(f.knees[i]>-.02&&f.knees[i]<2.95,tag+': knee bends the right way');}}
 // Weight-bearing boot is world-planted while the move holds it (pivots included): no skating.
 // (Ankle travel between frames while both are within 1.5 cm of standing height. The rig's own kick-support re-step,
 // a low quick shuffle, measures up to ~6 cm; a real skid is 10–40 cm.)
 let skate=0;for(let i=1;i<frames.length;i++){if(frames[i].p>1)break;for(let k=0;k<2;k++){const a=frames[i].ankles[k],b=frames[i-1].ankles[k];if(a.y<.09&&b.y<.09)skate=Math.max(skate,Math.hypot(a.x-b.x,a.z-b.z));}}
 assert(skate<.075,tag+`: grounded boots do not skate (${skate.toFixed(3)} m/frame)`);
 // Recovers: after the host clears the field the pose fades (~.15 s) and the root holds still.
 const last=frames[frames.length-1];assert(Math.abs(upOf(last.torsoQ).y)>.95,tag+': upright again after the move');
 assert.equal(frames.find(f=>f.p>=1)?.alive,false,tag+': applySkill reports the end');
 // Squash fires on a contact (ball moves) or the charge.
 const q=S.SKILL_MOVES[type];if(type!=='scan'&&type!=='shield')assert(frames.some(f=>Math.abs(f.squash-1)>.01),tag+': squash impulse');
 r.dispose();
}

// ---------------------------------------------------------------- 3. key poses per move (classic, right foot, facing +z)
{
 const K=(type,side=1)=>play(type,side,{yaw:0});
 // Body feint: the shoulder drops toward the fake side, then the exit goes the other way.
 for(const side of [1,-1]){const {frames}=K('bodyFeint',side),dip=at(frames,.4),end=at(frames,1);
  assert(localX(upOf(dip.torsoQ),0)*side>.2,`bodyFeint ${side}: chest leans to the fake side at the dip`);
  assert((end.root.x-1.5)*side<-.4,`bodyFeint ${side}: exit goes the other way`);}
 // Stepover (dec4g, the Dec 4 audit's reference): the active boot goes LOW round the FRONT of the rolling ball (ankle <= 25 cm, in
 // front of the ball's centre along the travel line) without touching it; it no longer rises over the top.
 {const {frames}=K('stepover');const over=frames.filter(f=>f.p>.26&&f.p<.35);
  assert(over.some(f=>f.ankles[1].z>f.ball.z+R),'stepover: the boot passes round the front of the ball');
  assert(over.every(f=>f.ankles[1].y<.25),'stepover: the step stays low (ankle under 25 cm)');
  const clear=Math.min(...frames.filter(f=>f.p>.18&&f.p<.44).map(f=>Math.hypot(f.ankles[1].x-f.ball.x,f.ankles[1].y-f.ball.y,f.ankles[1].z-f.ball.z)));
  assert(clear>R+.05,`stepover: the circling boot never hits the ball (${clear.toFixed(3)})`);}
 // Cruyff turn: faces the other way by the end; the ball ends up behind where he started.
 {const {frames}=K('cruyffTurn');const end=at(frames,1);assert(Math.abs(Math.abs(end.yaw)-Math.PI)<.25,`cruyff: turned ~180° (${end.yaw.toFixed(2)})`);assert(end.ball.z< -2-.3,'cruyff: ball goes back the way he came'); // (b3c) the re-keyed drag sends it 146 deg back from p .49 (1.2 m back by p 1)
  const kick=at(frames,.33);/* (b3c, Dec 5 2026) the re-keyed wind-up peaks at .32-.34 (was .24) */assert(kick.ankles[1].z-kick.pelvis.z<-.15&&kick.ankles[1].y>.25,'cruyff: the kicking leg winds back first (the fake)');
  // Feet, batch C: the hook. The toe is turned in more than 60° and the ball is BEHIND the boot (inside of the foot facing back).
  const hook=frames.find(f=>f.contact?.some(x=>x.c.p===.49)); // (b3c) one inside drag at .49 (was .36 + .44)assert(hook.contact[0].turn<-1.05,'cruyff: the boot hooks toe-in at the drag ('+hook.contact[0].turn.toFixed(2)+' rad)');
  assert(hook.ball.z<hook.ankles[1].z-.08,'cruyff: the ball sits behind the hooked boot');}
 {const {frames}=K('elastico');const out=frames.find(f=>f.contact?.some(x=>x.c.p===.2833)).contact[0],inn=frames.find(f=>f.contact?.some(x=>x.c.p===.4833)).contact[0];
  assert(out.turn<0&&inn.turn>.2,'elastico: toe in for the outside touch, then toe out for the inside snap of the same boot');}
 // Drag-back: sole on top of the ball, then it rolls back under the body.
 {const {frames}=K('dragBack');const top=at(frames,.26);assert(top.ankles[1].y>.4,'dragBack: sole on top of the ball');assert(at(frames,.5).ball.z<top.ball.z-.3,'dragBack: the ball rolls back');} // (batch3a) the re-keyed drag back releases at .38: read the roll-back at .5
 // La Croqueta: the ball crosses from one foot to the other.
 {const {frames}=K('croqueta');assert(at(frames,.3).ball.x-at(frames,.56).ball.x>.3,'croqueta: the ball crosses between the feet');}
 // Elastico: out, then back in with the same boot.
 {const {frames}=K('elastico');const a=at(frames,.2833).ball.x,b=at(frames,.4833).ball.x,c=at(frames,1).ball.x;assert(b>a+.08&&c<b-.5,'elastico: out, then snapped back across');}
 // Roulette: a full turn.
 {const {frames}=K('roulette');let turned=0;for(let i=1;i<frames.length;i++){turned+=Math.atan2(Math.sin(frames[i].yaw-frames[i-1].yaw),Math.cos(frames[i].yaw-frames[i-1].yaw));}assert(Math.abs(turned)>5.8,`roulette: spins a full circle (${turned.toFixed(2)})`);}
 // Rainbow flick: rolled up the back of the calf, flicked over the head, lands in front.
 {const {frames}=K('rainbowFlick');const calf=at(frames,.36);
  assert(calf.ball.y>.35&&calf.ball.z<calf.ankles[1].z,'rainbow: ball rolled up the back of the calf (behind the heel)');
  const flick=at(frames,.5);assert(flick.ankles[1].y>.3&&flick.ankles[1].z<flick.pelvis.z,'rainbow: the heel flicks up behind');
  // Up the back, clear of the round body, then over the head (the bean crown is ~.25 above the head joint).
  const over=frames.filter(f=>f.p>.43&&f.p<.9&&Math.abs(f.ball.z-f.head.z)<.2);assert(over.length&&over.every(f=>f.ball.y>f.head.y+.25+R),'rainbow: the ball clears the head');
  assert(frames.filter(f=>f.p>.43&&f.p<.6&&f.ball.y>1&&f.ball.y<1.7).every(f=>f.ball.z<f.pelvis.z-.35),'rainbow: it rises behind the back, not through the body');
  assert(frames.filter(f=>f.p>.8&&f.p<.97&&f.ball.y<1.2).every(f=>f.ball.z>f.pelvis.z+.4),'rainbow: it drops in front of the chest');
  const land=at(frames,.97);assert(Math.abs(land.ball.y-R)<.04&&land.ball.z>land.root.z+.3,'rainbow: lands in front of the player');}
 // Shield: low and wide, the arm out; turned away from the defender side.
 {const {frames}=K('shield');const stand=frames[0],hold=at(frames,.5);assert(hold.pelvis.y<stand.pelvis.y-.08,'shield: hips low');assert(Math.abs(hold.ankles[0].x-hold.ankles[1].x)>.45,'shield: wide base');}
 // Shoulder charge: leans into the opponent with the arm tucked in (fair charge).
 {const r=createPlayer('charge','home',false);const m={},root={x:0,z:0},start={x:0,z:0,yaw:0};for(let i=0;i<30;i++)r.update(0,0,DT,i*DT,false,{facing:0});
  const n=Math.round(S.SKILL_MOVES.shoulderCharge.seconds/DT);let lean=0,hand=9;for(let i=0;i<=n;i++){S.applySkill(m,'shoulderCharge',i/n,1,start,root);r.update(root.x,root.z,DT,i*DT,false,m);if(Math.abs(i/n-.36)<.02){lean=upOf(J(r,'armor-torso').getWorldQuaternion(new T.Quaternion())).x;const h=J(r,'right-elbow').localToWorld(new T.Vector3(0,-.265,0)),sh=W(r,'right-shoulder');hand=Math.hypot(h.x-sh.x,h.z-sh.z);}}
  assert(lean>.25,`shoulderCharge: leans into the opponent (${lean.toFixed(2)})`);assert(hand<.3,'shoulderCharge: the arm stays in (no pushing)');r.dispose();}
 // Scan: the chest (where the bean face lives) turns over each shoulder, the head further; legs untouched.
 {const {frames}=K('scan');const a=at(frames,.3),b=at(frames,.76);const yawOf=q=>{const f=new T.Vector3(0,0,1).applyQuaternion(q);return Math.atan2(f.x,f.z);};
  assert(yawOf(a.torsoQ)>.45&&yawOf(b.torsoQ)<-.45,'scan: looks over one shoulder, then the other');
  assert(frames.every(f=>f.ankles.every(x=>x.y<.09)),'scan: feet stay on the grass');}
}

// ---------------------------------------------------------------- 3b. batch 2 key poses (classic, facing +z, both feet)
{
 const K=(type,side=1,opt={})=>play(type,side,{yaw:0,...opt});
 const B=f=>new T.Vector3(f.ball.x,f.ball.y,f.ball.z);
 for(const side of [1,-1]){
  // Inside cut: the ball is cut across the body and he leaves toward the other foot's side; outside cut: the active side.
  {const {frames}=K('insideCut',side),end=at(frames,1);/* (polish, Nov 26 2026) the cut goes diagonally forward-across (about 45 degrees), so the ball passes in FRONT of the standing boot instead of through it */assert(end.yaw*side<-.7,`insideCut ${side}: turns toward the other foot (${end.yaw.toFixed(2)})`);assert((end.ball.x-1.5)*side<-.75,`insideCut ${side}: the ball goes across the body`);}
  {const {frames}=K('outsideCut',side),end=at(frames,1);assert(end.yaw*side>.8,`outsideCut ${side}: turns toward the active foot`);assert((end.ball.x-1.5)*side>.9,`outsideCut ${side}: the ball goes away with the outside`);}
  // Fake shot: a real back-swing, the boot swings through close to the ball without moving it, then the cut.
  {const {frames}=K('fakeShot',side),ank=f=>f.ankles[side<0?0:1],wind=at(frames,.36);
   // (polish, Nov 26 2026, audit 3.3) redesigned: full wind-up at p .36 (heel up behind: ankle >= .45 m up and >= .45 m behind the hips), the ball rolls
   // slowly beside the plant foot until the cut at .6, the downswing STOPS short of it (.46 to .5), then the cut goes forward-across past the standing boot.
   assert(ank(wind).z-wind.pelvis.z<-.45&&ank(wind).y>.45,`fakeShot ${side}: the leg winds back like a shot`);
   const sell=frames.filter(f=>f.p>.28&&f.p<.49);assert(sell.every(f=>B(f).distanceTo(B(sell[0]))<.06),`fakeShot ${side}: the ball is not struck during the fake`);
   const near=Math.min(...frames.filter(f=>f.p>.43&&f.p<.47).map(f=>ank(f).distanceTo(B(f))));assert(near<.5&&near>.3,`fakeShot ${side}: the downswing stops just short of the ball (${near.toFixed(2)})`);
   const end=at(frames,1);assert(end.yaw*side<-.7,`fakeShot ${side}: cuts away from the fake`);}
  // Nutmeg: the ball goes straight on (through the legs) while he runs round and collects it.
  // (nutmeg2, Dec 5) redesigned: the poke sends the ball through the legs at an angle (~14 deg toward his passing side) on ONE straight
  // line; he takes one side-step past the defender's shoulder and runs STRAIGHT onto it; the solved run-out touch (p > 1) collects it.
  {const {frames}=K('nutmeg',side),end=at(frames,1),pk=S.SKILL_MOVES.nutmeg.contacts[0].p,a=at(frames,pk+.02);assert(end.ball.z-frames[0].ball.z>2,`nutmeg ${side}: the ball goes on through`);
   const ux=end.ball.x-a.ball.x,uz=end.ball.z-a.ball.z,L=Math.hypot(ux,uz);
   assert(Math.max(...frames.filter(f=>f.p>=pk+.02).map(f=>Math.abs((f.ball.x-a.ball.x)*uz-(f.ball.z-a.ball.z)*ux)/L))<.02,`nutmeg ${side}: in a straight line`);
   assert(Math.abs(Math.atan2(ux,uz))<.35,`nutmeg ${side}: forward, a little across`);
   assert(Math.max(...frames.map(f=>Math.abs(f.root.x-1.5)))>.7,`nutmeg ${side}: he runs round the defender`);
   // (nutmeg2-dec6) restaged: he goes round on the CAMERA side (wide of the defender) and runs a straight diagonal back onto the ball's
   // line, so at p 1 he is still converging (ball ahead, up to ~0.8 m across); the same 'ahead on his line' rule is asserted at the
   // collecting touch in stride (the run-out), where he has reached the line.
   const gap=end.ball.z-end.root.z;assert(gap>.3&&gap<1.1,`nutmeg ${side}: the ball is ahead of him at p 1 (${gap.toFixed(2)})`);
   {const tc=S.skillAllContacts('nutmeg').find(c=>c.p>1&&c.gait),fr=S.skillFrame('nutmeg',tc.p,side),bl=S.skillBall('nutmeg',tc.p,side),dx=bl.x-fr.x,dz=bl.z-fr.z;assert(dz>.3&&dz<1.1&&Math.abs(dx)<.3,`nutmeg ${side}: the ball is ahead on his line at the collect (${dz.toFixed(2)}, across ${dx.toFixed(2)})`);}
   assert(S.skillAllContacts('nutmeg').some(c=>c.p>1&&c.gait),`nutmeg ${side}: he collects it with a touch in stride`);}
  // Chip: the ball rises high (over a keeper) and drops well out; the body leans back after the stab.
  {const {frames}=K('chipShot',side),apex=Math.max(...frames.map(f=>f.ball.y));assert(apex>1.8&&apex<3.2,`chipShot ${side}: a high floated arc (${apex.toFixed(2)} m)`);
   assert(at(frames,1).ball.z-frames[0].ball.z>6,`chipShot ${side}: drops well out`);assert(new T.Vector3(0,0,1).dot(upOf(at(frames,.42).torsoQ))<.05,`chipShot ${side}: leans back`);}
  // Curl and trivela bend opposite ways: the inside of the foot bows the flight toward the kicking side and curls it
  // back across; the outside of the foot bows it the other way and swerves it toward the kicking side.
  for(const [type,sign] of [['finesseShot',1],['trivela',-1]]){const {frames,spec}=K(type,side),c=spec.contacts[0].p,a=at(frames,c),e=at(frames,.9),m=at(frames,c+(.9-c)/2);
   const mid=(a.ball.x+e.ball.x)/2;assert((m.ball.x-mid)*side*sign>.7,`${type} ${side}: the flight bends (${(m.ball.x-mid).toFixed(2)})`);assert((e.ball.x-a.ball.x)*side*sign<-.8,`${type} ${side}: finishes on the other side`);}
  // Toe poke: no back-lift (the boot never goes behind the hips) and a low, hard ball.
  {const {frames}=K('toePoke',side),ank=f=>f.ankles[side<0?0:1];assert(frames.filter(f=>f.p<.3).every(f=>ank(f).z>f.pelvis.z-.06),`toePoke ${side}: no back-lift`);
   assert(Math.max(...frames.map(f=>f.ball.y))<.55,`toePoke ${side}: a low shot`);}
  // Knuckleball: a short stab (the boot stops low after contact) and a flight that darts side to side.
  {const {frames,spec}=K('knuckleball',side),c=spec.contacts[0].p,ank=f=>f.ankles[side<0?0:1];assert(frames.filter(f=>f.p>c&&f.p<.6).every(f=>ank(f).y<.4),`knuckleball ${side}: almost no follow-through`);
   const fl=frames.filter(f=>f.p>c&&f.p<.9);let turns=0;for(let i=2;i<fl.length;i++){const a=fl[i-1].ball.x-fl[i-2].ball.x,b=fl[i].ball.x-fl[i-1].ball.x;if(a*b<0&&Math.abs(a)+Math.abs(b)>1e-3)turns++;}assert(turns>=2,`knuckleball ${side}: the flight wobbles (${turns} darts)`);}
  // Block tackle: the ball arrives at pace and stops dead at the boot; the defender is low.
  {const {frames,spec}=K('blockTackle',side),c=spec.contacts[0].p,b=at(frames,c-.08),a=at(frames,c),z=at(frames,c+.3);
   assert((b.ball.z-a.ball.z)/(.08*spec.seconds)>2,`blockTackle ${side}: the ball comes in at pace`);assert(B(z).distanceTo(B(a))<.2,`blockTackle ${side}: it stops at the block`);
   assert(a.pelvis.y<frames[0].pelvis.y-.08,`blockTackle ${side}: low, knees bent`);}
  // Poke tackle: the toe pokes the ball away to the side while the standing boot stays planted.
  {const {frames,spec}=K('pokeTackle',side),c=spec.contacts[0].p;assert((at(frames,.8).ball.x-at(frames,c).ball.x)*side>.5,`pokeTackle ${side}: poked away`);}
  // Keeper: the ball stays in the hands (active hand for the throw and roll) until the release.
  for(const [type,rel] of [['keeperThrow',.5],['keeperRoll',.46],['keeperPunt',.27]]){const {frames}=K(type,side);
   const worst=Math.max(...frames.filter(f=>f.p>.1&&f.p<=rel).map(f=>Math.min(B(f).distanceTo(f.handsW[0]),B(f).distanceTo(f.handsW[1]))));
   assert(worst<.3,`${type} ${side}: the ball stays in the hands until the release (${worst.toFixed(2)} m)`);}
  {const {frames}=K('keeperThrow',side);assert(at(frames,.36).ball.z<at(frames,.36).pelvis.z-.1&&at(frames,.36).ball.y>1.3,`keeperThrow ${side}: the ball goes back behind the head`);
   assert(at(frames,.5).ball.y>1.6,`keeperThrow ${side}: released high over the top`);assert(at(frames,1).ball.z>8,`keeperThrow ${side}: a long throw`);}
  {const {frames}=K('keeperRoll',side);assert(at(frames,.46).ball.y<.3&&frames.filter(f=>f.p>.5).every(f=>Math.abs(f.ball.y-R)<.02),`keeperRoll ${side}: released at the grass and rolls without bouncing`);
   assert(at(frames,.42).pelvis.y<frames[0].pelvis.y-.2,`keeperRoll ${side}: bends low`);}
  {const {frames,spec}=K('keeperPunt',side),c=spec.contacts[0].p;assert(at(frames,c).ball.y>.35,`keeperPunt ${side}: struck before it bounces`);assert(frames.filter(f=>f.p>c&&f.p<1).every(f=>f.ball.y>.4),`keeperPunt ${side}: kicked up and away`);}
 }
 // Celebrations: wings out level, a slide on both knees with the arms up, a point and a clap for the passer.
 {const {frames}=K('airplane'),f=at(frames,.4),span=f.handsW[0].distanceTo(f.handsW[1]);assert(span>1&&f.handsW.every((h,i)=>Math.abs(h.y-f.shoulders[i].y)<.25),`airplane: arms out like wings (${span.toFixed(2)} m)`);
  let turned=0;for(let i=1;i<frames.length;i++)turned+=Math.atan2(Math.sin(frames[i].yaw-frames[i-1].yaw),Math.cos(frames[i].yaw-frames[i-1].yaw));assert(turned>3.5,'airplane: banks round a circle');}
 {const {frames}=K('kneeSlide'),f=at(frames,.5);assert(f.kneeW.every(k=>k.y<.2)&&f.handsW.every(h=>h.y>f.head.y),'kneeSlide: on both knees, arms up');assert(at(frames,.5).root.z-at(frames,.35).root.z>.2,'kneeSlide: slides on the grass');}
 {const {frames}=K('thankPasser'),p=at(frames,.4),a=at(frames,.56),c=at(frames,.6),fw=(h,f)=>(h.x-f.pelvis.x)*Math.sin(f.yaw)+(h.z-f.pelvis.z)*Math.cos(f.yaw);
  assert(p.handsW.every(h=>fw(h,p)>.35),'thankPasser: both arms point at the passer');assert(c.handsW[0].distanceTo(c.handsW[1])<a.handsW[0].distanceTo(a.handsW[1])-.25,'thankPasser: a clap');}
}

// ---------------------------------------------------------------- 4. reduced motion, scan while running, host helpers
for(const type of ['stepover','cruyffTurn','rainbowFlick']){const {frames,spec}=play(type,1,{reduced:true});assert(frames.every(f=>f.finite),type+' reduced: finite');
 for(const c of spec.contacts){const f=frames.find(f=>f.contact?.some(x=>x.c===c));assert(f.contact.find(x=>x.c===c).err<.08,type+' reduced: boot still meets the ball');}}
{
 // Scan overlays a jog: the gait keeps going (feet alternate) while the chest turns.
 const r=createPlayer('scan-run','home',false),m={runIntensity:.4,facing:0};let z=0;for(let i=0;i<60;i++){z+=3*DT;r.update(0,z,DT,i*DT,false,m);}
 const n=Math.round(S.SKILL_MOVES.scan.seconds/DT);let lifts=0,prev=null;for(let i=0;i<=n;i++){z+=3*DT;m.skill={type:'scan',progress:i/n,side:1};r.update(0,z,DT,(60+i)*DT,false,m);const hi=W(r,'left-ankle').y>W(r,'right-ankle').y;if(prev!==null&&hi!==prev)lifts++;prev=hi;}
 assert(lifts>=4,'scan while jogging: the legs keep running');r.dispose();
}
{
 const f=S.skillFrame('cruyffTurn',1,-1);assert(Math.abs(f.heading-2.9)<1e-9&&f.x>0,'skillFrame mirrors the side'); // (b3c) the Cruyff turn ends turned 166 deg (-2.9 for side +1)
 const out={x:0,z:0};S.skillToWorld({x:10,z:5,yaw:Math.PI/2},{x:0,z:1},1,out);assert(Math.abs(out.x-11)<1e-9&&Math.abs(out.z-5)<1e-9,'skillToWorld: +z is the facing direction');
 const m={};const root={x:0,z:0},ball={x:0,y:0,z:0};S.applySkill(m,'bodyFeint',.3,1,{x:0,z:0,yaw:0},root,ball);const obj=m.skill;S.applySkill(m,'bodyFeint',.4,1,{x:0,z:0,yaw:0},root,ball);assert.equal(m.skill,obj,'applySkill reuses the motion object');
 assert.equal(S.skillBall('scan',.5,1),false,'body-only moves have no ball');
 for(const k of S.SKILL_TYPES)for(let p=0;p<=1;p+=.05){const b=S.skillBall(k,p,1);if(b)assert(Number.isFinite(b.x+b.y+b.z)&&b.y>=R-1e-6,k+': ball path finite and on or above the grass');const fr=S.skillFrame(k,p,1);assert(Number.isFinite(fr.x+fr.z+fr.heading),k+': frame finite');}
}

// ---------------------------------------------------------------- 5. parity when absent
// No `skill` field ⇒ the rig is frame-for-frame the rig of tests/fixtures/player-motion-parity.json (lane B's golden;
// the skill lane's arm-swing and plant-step fine-tunes are in it, see the contract). Same scenarios as player-dive-jump.
{
 const JOINTS=['player-pelvis','armor-torso','player-lumbar','player-chest','player-head','left-shoulder','right-shoulder','left-elbow','right-elbow','left-hand','right-hand','left-hip','right-hip','left-knee','right-knee','left-ankle','right-ankle'];
 const jointState=r=>{const v=[];for(const n of JOINTS){const o=J(r,n);v.push(o.position.x,o.position.y,o.position.z,o.quaternion.x,o.quaternion.y,o.quaternion.z,o.quaternion.w,o.scale.x,o.scale.y,o.scale.z);}v.push(r.root.position.x,r.root.position.z,r.root.rotation.y);return v;};
 const SC={
  sprintBrake:{role:'fwd',frames:170,m:(i,s)=>{const v=i<70?Math.min(7,i*.12):Math.max(0,7-(i-70)*.2);s.z+=v*DT;return {facing:0,runIntensity:v/7,brake:i>70&&v>0?1:0};}},
  pass:{role:'mid',frames:100,m:(i,s)=>{const k=i<30?undefined:Math.min(1,(i-30)/40);return {facing:0,kick:k,actionKind:'pass',kickSide:1,strikeX:.14,strikeZ:.6};}},
  walkIdle:{role:'you',frames:140,m:(i,s)=>{s.z+=(i<80?1.3:0)*DT;return {runIntensity:i<80?.2:0,scanYaw:.4*Math.sin(i*.05)};}},
 };
 const golden=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/player-motion-parity.json'),'utf8'));
 // Body mechanics A / B (Nov 26 2026) change the gait on purpose; the fixture is the previous motion, which the dev switch
 // (`?motion=0`, setBeanMotion(false)) must still reproduce joint for joint. So the parity runs with the switch off.
 // moves-on-main3b (Dec 4 2026): the game's rig is main's lib/graphics/player.ts again (the library's motion lives in libraryPlayer.ts),
 // so the parity fixture is checked on the GAME rig, exactly as main checks it.
 const GP=load(path.join(GRAPHICS,'player.ts'));
 for(const [name,sc] of Object.entries(SC)){
  const r=GP.createPlayer('parity-'+name,name.length%2?'home':'away',false),s={x:0,z:0},h=crypto.createHash('sha256');r.setProfile(GP.profileFor(sc.role,name.length*7));
  for(let i=0;i<sc.frames;i++){const m=sc.m(i,s);m.skill=undefined;r.update(s.x,s.z,DT,i*DT,false,m);if(i%2===0)h.update(jointState(r).map(v=>(Math.abs(v)<5e-10?0:v).toFixed(8)).join(','));}
  assert.equal(h.digest('hex'),golden[name],name+': no skill field ⇒ identical joints to the parity fixture');r.dispose();
 }
}
// ---------------------------------------------------------------- solo ball skills (air-ball foundation, lib/graphics/soloSkills.ts)
// The viewer's second clip source: freestyle-trick beats sampled as a pure function of progress. Checks: steps, determinism
// (the same state after seeking forward and back), the touch counter against the trick data, the loop cap, the apex inside the
// bounds the viewer frames, contacts on the SOLVED rig, and that a solo stage has no defender.
{
 const SO=load(path.join(GRAPHICS,'soloSkills.ts')),FT=load(path.join(GRAPHICS,'freestyleTricks.ts'));
 const COUNTED=['laces','thigh','head','chest'],snap=f=>JSON.stringify([f.ball,f.pose,f.contact,f.air]);
 assert(SO.SOLO_SKILL_IDS.length>=4,'four solo skills');
 for(const id of SO.SOLO_SKILL_IDS){
  const sk=SO.SOLO_SKILLS[id],ctx=SO.createSoloCtx();
  for(const [kind,c] of [['rep',sk.rep],['loop',sk.loop]]){if(!c)continue;const tag=`${id} ${kind}`;
   assert(Math.abs(c.seconds-c.def.beats.reduce((s,b)=>s+b.d,0))<1e-9,tag+': seconds = the beats');
   // only the game's own beat vocabulary: every beat is a contact the freestyle sampler knows
   for(const b of c.def.beats)assert(['laces','thigh','sole','scoop','ground','heel'].includes(b.c)&&(!b.fx||['atw','cross','late'].includes(b.fx)),tag+': beats from the existing trick vocabulary');
   // determinism: forward, backward and shuffled seeks give byte-identical frames; and it IS the game's sampler
   const N=90,fwd=[],f=SO.createSoloFrame();for(let i=0;i<=N;i++)fwd.push(snap(SO.sampleSolo(c,i/N,1,ctx,f)));
   for(let i=N;i>=0;i--)assert.equal(snap(SO.sampleSolo(c,i/N,1,ctx,f)),fwd[i],tag+': the same frame after seeking back to '+i/N);
   for(const i of [37,3,88,0,61,12,90,45])assert.equal(snap(SO.sampleSolo(c,i/N,1,ctx,f)),fwd[i],tag+': the same frame after a jump');
   // (batch 4) a juggling clip (libraryJuggle.ts) is sampled by its own ballistic sampler, not the game's tricks; its beats are a twin for masks / counter
   const g=FT.createTrickFrame();if(!c.jug)for(const i of [0,17,44,90])assert.equal(snap(FT.sampleTrick(c.def,i/N*c.seconds,1,ctx,g)),fwd[i],tag+': the adapter plays the game\'s own sampleTrick');
   // mirror: the other foot is the same clip mirrored in x
   const a=SO.sampleSolo(c,.4,1,ctx,SO.createSoloFrame()).ball,b=SO.sampleSolo(c,.4,-1,ctx,SO.createSoloFrame()).ball;assert(Math.abs(a.x+b.x)<1e-9&&a.y===b.y&&a.z===b.z,tag+': mirrored for the other foot');
   // touch counter = the trick data: one per counted, non-held contact beat, never decreasing, the same from either direction
   const want=c.def.beats.filter(b=>!b.hold&&COUNTED.includes(b.c)).length;assert.equal(c.touches.length,want,tag+': touch times from the beats');
   assert.equal(SO.soloTouchCount(c,1),want,tag+': the counter ends on the beat count');assert.equal(SO.soloTouchCount(c,0),0,tag+': the counter starts at 0');
   let prev=0;for(let i=0;i<=400;i++){const n=SO.soloTouchCount(c,i/400);assert(n>=prev&&n-prev<=1,tag+': the count rises one touch at a time');prev=n;}
   c.touches.forEach((p,i)=>{assert.equal(SO.soloTouchCount(c,p-1e-4),i,tag+': not counted before touch '+(i+1));assert.equal(SO.soloTouchCount(c,p+1e-4),i+1,tag+': counted at touch '+(i+1));});
   if(!c.jug)for(const t of FT.trickContacts(c.def).filter(x=>!x.hold&&COUNTED.includes(x.c)))assert(c.touches.some(p=>Math.abs(p*c.seconds-t.t)<1e-9),tag+': every trickContacts touch is counted');
   // flights and framing: the bounds the viewer fits contain every apex (ball top), for both feet
   assert(c.flights.length>=1,tag+': at least one flight');
   for(const sd of [1,-1]){const bb=SO.soloBounds(c,sd,ctx);for(const fl of c.flights){assert(fl.p0<fl.pTop&&fl.pTop<=fl.p1+1e-9,tag+': apex inside its flight');assert(bb.top>=fl.top+SO.SOLO_BALL_R-1e-6,tag+': framing bounds contain the apex');}
    const q=SO.sampleSolo(c,c.flights[0].pTop,sd,ctx,f).ball;assert(q.x>=bb.x0-1e-9&&q.x<=bb.x1+1e-9&&q.z>=bb.z0-1e-9&&q.z<=bb.z1+1e-9,tag+': apex inside the horizontal bounds');}
   // the glow: on at each contact, off between touches
   const gl={k:0,i:-1};for(const [i,ct] of c.contacts.entries()){SO.soloGlow(c,ct.p,gl);assert(gl.k>.95&&gl.i===i&&SO.SOLO_GLOW_AT[ct.part],tag+': glow at contact '+i);}
   // starts and ends standing with the sole on the ball (so reps and loops chain)
   const s0=SO.sampleSolo(c,0,1,ctx,SO.createSoloFrame()).ball,s1=SO.sampleSolo(c,1,1,ctx,SO.createSoloFrame()).ball;assert(Math.hypot(s0.x-s1.x,s0.y-s1.y,s0.z-s1.z)<1e-6&&(c.jug||Math.abs(s0.y-SO.SOLO_BALL_R)<1e-6),tag+': loops cleanly (same rest at both ends; a juggling clip: the same apex at both ends, mid-air)');
  }
  // the teaching rep: 5-7 steps, rising from 0, `show` inside its step, every contact inside a step, unique names
  const st=sk.rep.steps;assert(st.length>=5&&st.length<=7&&st[0].p===0,id+': 5-7 steps from p 0');assert.equal(new Set(st.map(x=>x.name)).size,st.length,id+': step names unique');
  st.forEach((x,i)=>{const end=st[i+1]?.p??1;assert(i===0||x.p>st[i-1].p,id+': steps rise');assert(x.show===undefined||(x.show>=x.p-1e-9&&x.show<end),`${id}: step ${i+1} shows a pose inside itself`);assert(x.name.split(' ').length<=4&&x.say.length<=170,id+': kid-sized step '+(i+1));});
  assert(sk.rep.touches.length>=1&&(sk.rep.jug?sk.rep.touches.every(p=>p>st[0].p):sk.rep.touches.every(p=>p>st[1].p-1e-9)),id+': the first step is the lift, the touches come after it (a juggling clip starts mid-air at the apex)');
  // the loop: capped at about 20 touches and well inside 30 s at the default half speed
  if(sk.loop){assert(sk.loop.touches.length>=16&&sk.loop.touches.length<=SO.SOLO_LOOP_TOUCHES,id+': loop capped at about 20 touches');assert(sk.loop.seconds*2<=SO.SOLO_LOOP_SECONDS,id+': the loop fits 30 s at 0.5x');}
  // contacts on the SOLVED bean rig (the viewer's own set-up: the rig's measurements feed the context, the pose goes in as motion.trick)
  {const r=createPlayer('solo-'+id,'home',false),legs=r.profile.legs,sc=Math.abs(r.root.scale.y)||1,pr=.88+(legs-1)*.83;
   const cx=SO.createSoloCtx({legs,pelvisRest:pr,headTop:r.headTop!==undefined?r.headTop/sc:pr+1.01,ground:r.root.userData.beanBody?.ground??FT.CLASSIC_GROUND}),f=SO.createSoloFrame();
   for(const sd of [1,-1])for(const ct of sk.rep.contacts){if(ct.s===0)continue;
    SO.sampleSolo(sk.rep,ct.p,sd,cx,f);for(let i=0;i<8;i++)r.update(0,0,DT,100+ct.p*sk.rep.seconds,false,{facing:0,trick:f.pose});r.root.updateMatrixWorld(true);
    const leg=ct.s*sd>0?'right':'left',ball=new T.Vector3(f.ball.x,f.ball.y,f.ball.z).multiplyScalar(sc),d=W(r,leg+(ct.part==='thigh'?'-knee':'-ankle')).distanceTo(ball);
    assert(d<(ct.part==='thigh'?.5:.42)*sc,`${id}: ${ct.part} contact at p ${ct.p.toFixed(2)} (side ${sd}) meets the ball on the solved rig (${d.toFixed(2)} m)`);
    assert(Math.abs(r.root.position.x)<1e-6&&Math.abs(r.root.position.z)<1e-6,id+': a solo skill never moves the root');}
   r.dispose();}
 }
 // the viewer: a solo stage has no defender (none is built, the menu shows no Defender item), frames from the ball's bounds, and caps the loop
 const V=fs.readFileSync(path.join(ROOT,'components/site/moves/SkillMoveViewer.tsx'),'utf8');
 assert(/const ghostDef=clip\?null:createGhostDefender\(\)/.test(V),'viewer: no ghost defender is created for a solo clip');
 assert(/soloSkill\?\{title:W\.show,items:\[\{ctl:'air'/.test(V)&&/if\(clip\)\{const bb=soloBounds\(clip,sd,sctx\)/.test(V),'viewer: solo menu without the Defender item; framing from the ball\'s highest point');
 assert(/loopClock>=SOLO_LOOP_SECONDS/.test(V)&&/plays>=\(looping\?1:MAX_PLAYS\)/.test(V),'viewer: the loop stops after one run or 30 s');
 const PG=load(path.join(ROOT,'lib/site/skillMovePages.ts'));for(const c of PG.MOVE_CATALOG.filter(c=>c.solo))assert(c.move===null&&SO.SOLO_SKILLS[c.solo],c.slug+': a solo catalog move has no keyframed move, so no defender track');
}
console.log('skill-moves: data, contacts on the solved rig, planted support, ground guard, reach, key poses, fade-out, reduced motion, helpers, parity, solo ball skills — all passed');
