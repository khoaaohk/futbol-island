// Y6 (owner Dec 15 2026, live shots 193 / 194 / 196): riding the Island Line, no world prompt ("Go" at a station drink machine,
// "Enter" at a building), no hover outline / pointer, no world tap, no Emotes button; the ride's own Get off, camera, horn, Recenter,
// Walk / Sit and passenger Talk stay; all of it comes back the frame the ride ends. And the dazed stars no longer float in the car.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const load=f=>{const mod={exports:{}};new Function('exports','module','require',ts.transpileModule(read(f),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(mod.exports,mod,require);return mod.exports;};
const {createFocusArbiter,eligible}=load('lib/ui/hudStack.ts');
const walk={ridingTruck:false,flying:false,jobActive:false,inGarden:false};
const world=[{kind:'enter',key:'caykonbini',distance:-1},{kind:'vending',key:'south-drinks',distance:1,pri:1},{kind:'job-offer',key:'farm-harvest',distance:2},
 {kind:'fish',distance:1},{kind:'spot',distance:0},{kind:'hint',distance:0},{kind:'learn',key:'7v7',distance:Infinity}];

// ---- the gate: riding → no world candidate wins; the ride's own passenger Talk still can; off the train → everything back ----
{const a=createFocusArbiter(),train={...walk,train:true};
 assert.equal(a.choose(world,train,0),null,'riding: no world prompt (Enter, Go, job sign, fish, Spot it, hint, Learn Plays)');
 for(const c of world)assert.equal(eligible(c.kind,train),false,`riding: ${c.kind} is not eligible`);
 assert.equal(a.choose([...world,{kind:'talk',key:'kenji',distance:1}],train,1)?.kind,'talk','riding: a passenger Talk is the ride\'s own');
 a.reset();assert.equal(a.choose(world,walk,2)?.kind,'job-offer','off the train: the same candidates compete again at once (the job sign tier wins)');a.reset();assert.equal(a.choose(world.slice(0,2),walk,3)?.kind,'enter','off the train: the hovered Enter is back');
 assert.equal(eligible('vending',walk),true);}

// ---- Town wiring (source checks: the frame loop is not runnable in Node) ----
{const T=read('components/Town.tsx');
 assert(/const canEnter=active&&!fieldMenu\.current&&!lessonRef\.current&&!trainRide\.active(?:&&![\w.]+)*;/.test(T),'canEnter (every world prompt, hover outline, pointer cursor, near-door Enter) is off while riding; per frame, so back the frame you get off');
 const uses=(T.match(/\bcanEnter\b/g)||[]).length;assert(uses>=35,`the hover / outline / prompt paths still read canEnter (${uses})`);
 assert(/const buildingHover=!!hoverPoint&&canEnter&&/.test(T)&&/const overMuseum=!!\(hoverPoint&&canEnter&&/.test(T),'building outlines read canEnter');
 assert(/vending\.update\(\{[^;]*hoverRay:hoverPoint&&canEnter\?/.test(T),'the station drink machine ("Go") reads canEnter');
 assert(/focusArbiter\.choose\(cands,\{[^}]*train:trainRide\.active\}/.test(T),'the arbiter gets the ride (one gate for every focus prompt)');
 assert(/if\(fieldMenu\.current\|\|trainRide\.active\)return;\/\*[^*]*\*\/const rect=renderer\.domElement/.test(T),'a tap never reaches the world while riding (NPC / machine / gashapon / stamp / café)');
 assert(/\{trainRiding\?null:<EmoteControl ride=\{rideMode\}\/>/.test(T),'no Emotes button on a train');
 assert(/data-train-actions=\{trainRiding\?'':undefined\}>\{trainCluster\?null:/.test(T),'the ride cluster (horn, Recenter, Walk / Sit) replaces kick / juggle / travel');
 assert(/trainRide\.holdPlayer\(input\.current\.x,input\.current\.z,keys\)\)\{velocity\.x=velocity\.z=rooftop\.state\.recovery=0;return;\}/.test(T),'boarding clears a dizzy spell (the hold skips rooftop.update: the dazed stars froze in the car)');
 assert(/dizzyStars\.visible=\(crash>0\|\|wallSplat\|\|tunnelDizzy>0\)/.test(T),'the dazed stars follow rooftop recovery (crash)');}

// ---- the ride's own controls stay ----
{const {trainButtons,trainKeyAction}=require('./lib/tsLoad.cjs').L('lib/town/trainRide.ts');
 const ids=trainButtons(false,false).map(b=>b.id);assert.deepEqual(ids,['horn','recenter','walk'],'on a train: horn, Recenter, Walk / Sit');
 assert.equal(trainKeyAction('KeyE','e'),'getoff','E is the ride\'s (Get off), never a world prompt');assert.equal(trainKeyAction('Space',' '),'horn');}
console.log('train-no-world-prompts: ok');
