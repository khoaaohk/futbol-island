// PRESENTATION ONLY (Nov 26 2026). The owner's rule for all movement work: animation never changes gameplay. Positions, speeds,
// ball physics, hit timing, AI decisions and network leads must be the same whatever the rig shows.
//
// Why this test exists: on Nov 26 six tests that pass on live (9b0ce430) failed on the merged motion work and nobody saw it,
// because each lane ran a subset. The Cruyff turn had been re-keyed for a close-up (a plant step and a second push contact) and
// lib/town/match/combos.ts read its last contact, ball exit and body travel straight from lib/graphics/skillMoves.ts: every
// AI-only match changed. The sim now reads lib/town/match/skillSim.ts (pinned), and this test fails fast when either side leaks.
//
// It loads the sim and the rig TWICE, in separate module graphs: every presentation switch ON (the default) and every switch OFF
// (`?motion=0&feet=0&form=0&math=0`, exactly as the URL sets them), and asserts:
//  1. short seeded AI-only matches are byte-identical between ON and OFF, and equal to hashes recorded from live 9b0ce430;
//  2. the skill numbers the sim reads (seconds, contact, exit, travel, launch height, network lead) equal live's, ON and OFF;
//  3. scripted strikes (pass / shot / loft, each role, both feet): the boot's ball-contact point at the contact frame is the
//     same ON and OFF and sits on the ball; the kick contact phase is live's.
// A failure here means gameplay moved. Fix the code. Never re-record LIVE below for a motion change.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto'),ts=require('typescript'),T=require('three');
const ROOT=process.env.PRESENTATION_ROOT?path.resolve(process.env.PRESENTATION_ROOT):path.resolve(__dirname,'..'); // PRESENTATION_ROOT=<a checkout of live> PRESENTATION_PRINT=1 prints LIVE
const OFF='?motion=0&feet=0&form=0&math=0';
function graph(search){
 const cache=new Map();
 const load=file=>{file=path.resolve(file);if(cache.has(file))return cache.get(file);const m={exports:{}};cache.set(file,m.exports);
  const ctx={module:m,exports:m.exports,Math,Number,Set,Map,WeakMap,Infinity,NaN,console,URLSearchParams,
   require:id=>id.startsWith('.')?(id.endsWith('.json')?require(path.resolve(path.dirname(file),id)):load(path.resolve(path.dirname(file),id+'.ts'))):require(id)};
  if(search!==null)ctx.location={search};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,ctx);return m.exports;};
 return file=>load(path.join(ROOT,file));
}
const ON=graph(null),NO=graph(OFF);

// The switches really are in the two states (a renamed query key would otherwise turn this test into ON against ON).
{
 const a=ON('lib/graphics/player.ts'),b=NO('lib/graphics/player.ts'),sa=ON('lib/graphics/skillMoves.ts'),sb=NO('lib/graphics/skillMoves.ts'),ka=ON('lib/graphics/beanSkin.ts'),kb=NO('lib/graphics/beanSkin.ts');
 if(a.beanMotionOn){ // live has none of the switches: the reference run skips this block
  assert.deepEqual([a.beanMotionOn(),a.beanMathOn(),sa.FEET,ka.beanFormOn()],[true,true,true,true],'every presentation switch is on by default');
  assert.deepEqual([b.beanMotionOn(),b.beanMathOn(),sb.FEET,kb.beanFormOn()],[false,false,false,false],'?motion=0&feet=0&form=0&math=0 turns every presentation switch off');
 }
}

// ---- 1. AI-only matches: the whole simulation state, every step, at full precision ----
const MATCHES=[['futsal',29],['futsal',5],['7v7',11],['11v11',45]],SECONDS=45,DT=1/30; // the futsal seeds contain Cruyff turns and drag-backs on live
function playMatch(load,format,seed){
 const {MatchSim}=load('lib/town/match/matchSim.ts'),sim=new MatchSim(seed,format),h=crypto.createHash('sha256'),buf=new Float64Array(8);
 const put=(...v)=>{for(let i=0;i<v.length;i++)buf[i]=v[i];h.update(Buffer.from(buf.buffer,0,v.length*8));};
 for(let t=1,n=Math.round(SECONDS/DT);t<=n;t++){sim.step(DT);
  for(const id of sim.ids){const p=sim.players[id];put(p.x,p.y,p.vx,p.vy);}
  const b=sim.ball;put(b.x,b.y,b.vx,b.vy,b.height,sim.kicks,sim.touchSerial,sim.score.gold*16+sim.score.blue);}
 const c=sim.combos?sim.combos.counts:{};
 return {hash:h.digest('hex').slice(0,16),kicks:sim.kicks,touches:sim.touchSerial,takeOns:c.takeOn??0,cruyff:c.cruyff??0};
}
// ---- 2. what the sim reads about a skill ----
function skillNumbers(load){
 const C=load('lib/town/match/combos.ts'),S=load('lib/graphics/skillMoves.ts'),out={};
 for(const k of Object.keys(C.SKILL_TIMING)){const t=C.SKILL_TIMING[k],m=C.SKILL_MOVE[k];
  // Live computed the exit and travel inline from the move's last frame; the pinned table must give the same numbers.
  let sim;try{sim=load('lib/town/match/skillSim.ts').skillSim;}catch{sim=null;}
  const e=m?(sim?sim(m):(()=>{const b=S.skillBall(m,1,1,{x:0,y:0,z:0})||{x:0,y:0,z:1},f=S.skillFrame(m,1,1),c=S.skillBall(m,t.contact,1,{x:0,y:0,z:0});return {endX:b.x,endZ:b.z,runX:f.x,runZ:f.z,contactY:c?c.y:0};})()):null;
  out[k]=[t.seconds,t.contact,C.skillLead(k,1),C.skillLead(k,.8),...(e?[e.endX,e.endZ,e.runX,e.runZ,e.contactY]:[])];}
 return out;
}
// ---- 3. scripted strikes on the rig ----
function strikes(load){
 const {createPlayer,ROLE_PROFILES,PLAYER_KICK_CONTACT}=load('lib/graphics/player.ts'),out={contact:PLAYER_KICK_CONTACT,points:[]};let worst=0;
 for(const role of ['you','fwd','def','gk'])for(const kind of ['pass','shot','loft'])for(const side of [-1,1]){
  const r=createPlayer('strike','home',false);r.setProfile(ROLE_PROFILES[role]);const facing=.7;
  r.update(2,3,0,0,false,{facing,kick:PLAYER_KICK_CONTACT,kickSide:side,actionKind:kind,shotPower:1,samplePose:{speed:0,distance:0,heading:facing}});
  const p=r.ballContact(side,new T.Vector3()),s=r.root.scale.x;
  worst=Math.max(worst,p.distanceTo(new T.Vector3(2+s*(side*.14*Math.cos(facing)+.65*Math.sin(facing)),s*.19,3+s*(.65*Math.cos(facing)-side*.14*Math.sin(facing)))));
  out.points.push([p.x,p.y,p.z]);r.dispose();}
 out.worst=worst;return out;
}

// Recorded from live 9b0ce430 with this file (PRESENTATION_ROOT=<live checkout> PRESENTATION_PRINT=1 node tests/presentation-only.cjs).
const LIVE=require('./fixtures/presentation-only-live.json');

const on={matches:MATCHES.map(([f,s])=>playMatch(ON,f,s)),skills:skillNumbers(ON),strikes:strikes(ON)};
if(process.env.PRESENTATION_PRINT){console.log(JSON.stringify({matches:on.matches,skills:on.skills,kickContact:on.strikes.contact},null,1));process.exit(0);}
const off={matches:MATCHES.map(([f,s])=>playMatch(NO,f,s)),skills:skillNumbers(NO),strikes:strikes(NO)};

assert.deepEqual(on.matches,off.matches,'AI-only matches are byte-identical with every presentation switch on and off');
assert.deepEqual(on.matches,LIVE.matches,'AI-only matches are byte-identical to live 9b0ce430 (a presentation change moved the simulation: fix the code, never this fixture)');
assert(on.matches.reduce((n,m)=>n+m.takeOns,0)>=5&&on.matches.reduce((n,m)=>n+m.cruyff,0)>=2,'the matches include take-ons and Cruyff turns, so skill timing is exercised');
assert.deepEqual(on.skills,off.skills,'skill seconds / contact / exit / travel / network lead are the same on and off');
assert.deepEqual(on.skills,LIVE.skills,'skill seconds / contact / exit / travel / network lead equal live 9b0ce430 (re-keying a move must not move its touch: the sim reads lib/town/match/skillSim.ts)');
assert.equal(on.strikes.contact,LIVE.kickContact,'the kick contact phase is live\'s');
assert.equal(off.strikes.contact,LIVE.kickContact);
assert(on.strikes.worst<1e-6&&off.strikes.worst<1e-6,`the boot meets the ball at the contact frame, on and off (${on.strikes.worst}, ${off.strikes.worst})`);
for(let i=0;i<on.strikes.points.length;i++)for(let k=0;k<3;k++)assert(Math.abs(on.strikes.points[i][k]-off.strikes.points[i][k])<1e-6,'strike '+i+': the ball-contact point is the same on and off');
// The pinned table itself: one hash, so an edit is a visible, deliberate act.
{
 const {SKILL_SIM}=ON('lib/town/match/skillSim.ts');
 assert.equal(crypto.createHash('md5').update(JSON.stringify(SKILL_SIM)).digest('hex'),LIVE.skillSimMd5,'lib/town/match/skillSim.ts is the table frozen from live (changing it changes gameplay: owner decision + new live-match fixture)');
}
console.log('PRESENTATION_ONLY_PASS',JSON.stringify({matches:on.matches.map(m=>m.hash),takeOns:on.matches.map(m=>m.takeOns),skills:Object.keys(on.skills).length,strikes:on.strikes.points.length}));
