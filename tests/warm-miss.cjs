#!/usr/bin/env node
// warm-miss (Dec 3 2026, _recovery-nov20/WARM-MISS-DEC3.md): lag_warmmiss. (1) switch default OFF; (2) the load warm's first-after-tier-A
// queue (WARM_MISS_FIRST names + stand-ins) issues before the rest of tier B and never holds the card; off = today's order; (3) the room
// job stall rule ignores a late timer tick (a blocked thread) with blockAware, and still fires for a paused loop; off = today's;
// (4) the inventory fixture: every entry has a fix that exists in code; (5) wiring pins.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),ts=req('typescript');
function tsLoad(file,stubs={}){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,id=>id==='three'?T:id in stubs?stubs[id]:req(id));return m.exports;}
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const src=f=>fs.readFileSync(path.join(base,f),'utf8');
const pxClass=tsLoad('lib/graphics/pxClass.ts'),L=tsLoad('lib/lagSwitches.ts',{'./graphics/pxClass':pxClass});
const WQ=tsLoad('lib/graphics/warmQueue.ts');
const L2=tsLoad('lib/graphics/load2.ts');/* load2 (Dec 4 2026) */
const CF=tsLoad('lib/graphics/coldFreeze.ts',{'../lagSwitches':L,'./noBlockPrograms':{essentialDraw:()=>false,noBlockFor:()=>null,essMode:()=>0,nbObjLabel:()=>''}/* rc-18: stale mock, coldFreeze.ts imports essMode + nbObjLabel since coldfreeze2 (failed on main too) */});
const LW=tsLoad('lib/graphics/loadWarm.ts',{/* prime-order (off) */'./primeOrder':{poIssueBlocked:()=>false,poTierAOnly:()=>false},'./firstVisit2':tsLoad('lib/graphics/firstVisit2.ts',{'../lagSwitches':L}),'./firstVisit3':tsLoad('lib/graphics/firstVisit3.ts',{'../lagSwitches':L}),'./load2':L2,'./warmQueue':WQ,'../loadBeacon':{beacon(){}},'../lagSwitches':L,'./noBlockPrograms':{nbMarkReady(){}},'./coldFreeze':CF,'./warmTrim':tsLoad('lib/graphics/warmTrim.ts')});/* coldfreeze (Dec 4 2026) */

ok('switch: warmmiss default OFF, &lag_warmmiss=1 on, lag=0 off; listed in LAG_DEFAULT_OFF',()=>{
 assert.equal(L.lagOn('warmmiss',''),false);assert.equal(L.lagOn('warmmiss','?lag_warmmiss=1'),true);assert.equal(L.lagOn('warmmiss','?lag=0'),false);
 assert.ok(L.LAG_DEFAULT_OFF.includes('warmmiss'));
});

function fake(first){
 let clock=0;const programs=[],props=new WeakMap(),beacons=[],idle=[],order=[];
 const r={info:{programs},extensions:{has:()=>true},shadowMap:{enabled:false},rt:null,beacons,programs,order,
  getRenderTarget:()=>r.rt,setRenderTarget:t=>{r.rt=t;},properties:{get(m){let p=props.get(m);if(!p){p={};props.set(m,p);}return p;}},
  now:()=>clock,tick(ms){clock+=ms;},
  compile(target,cam,scene){target.traverse(o=>{const ms=o.material?[o.material]:[];for(const m of ms){let p=programs.find(x=>x.cacheKey===m.uuid);if(!p){const born=clock;p={name:m.name,cacheKey:m.uuid,isReady(){return clock-born>=40;}};programs.push(p);order.push(m.name);}r.properties.get(m).currentProgram=p;}});}};
 r.lw=LW.createLoadWarm(r,{now:r.now,beacon:s=>beacons.push(s),parallel:true,idle:fn=>idle.push(fn),first});
 return r;}
const mesh=(name,{visible=true,pos=[0,0,-10]}={})=>{const m=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({name}));m.name=name;m.visible=visible;m.position.set(...pos);m.updateMatrixWorld();return m;};
const cam=()=>{const c=new T.PerspectiveCamera(50,1,.1,1000);c.updateMatrixWorld();return c;};
const world=()=>{const s=new T.Scene();for(let i=0;i<6;i++)s.add(mesh('far'+i,{visible:false}));const tr=new T.Group();tr.name='island-line-trains';tr.add(mesh('train-c',{visible:false}));s.add(tr);s.updateMatrixWorld();return s;};

ok('first queue: WARM_MISS_FIRST names + add(first) stand-ins issue right after tier A, before the rest of tier B; off = walk order',()=>{
 for(const on of [true,false]){
  const r=fake(on?LW.warmMissFirst:null);const s=world();r.lw.watch(s,cam(),[new T.HemisphereLight()]);
  const stand=new T.Mesh(new T.BoxGeometry(),new T.MeshLambertMaterial({name:'stand-in'}));stand.name='warm-miss-x';
  for(let i=0;i<40;i++){r.tick(20);r.lw.tick('title');if(i===0)r.lw.add([stand],false,on);}
  const iT=r.order.indexOf('train-c'),iS=r.order.indexOf('stand-in'),iF=r.order.indexOf('far0');
  assert.ok(iT>=0&&iS>=0&&iF>=0,JSON.stringify(r.order));
  if(on){assert.ok(iT<iF,'train before the far walk: '+r.order);assert.ok(iS<r.order.indexOf('far5'),'stand-in early: '+r.order);}
  else assert.ok(iT>iF,'off: walk order (train last): '+r.order);
 }
});
ok('first queue never holds the card: the hold waits for tier A only',()=>{
 const r=fake(LW.warmMissFirst);const s=world();const a=mesh('in-view');s.add(a);s.updateMatrixWorld();r.lw.watch(s,cam(),null);
 let held=0;for(let i=0;i<200;i++){r.tick(16);if(!r.lw.hold(s,cam()))break;held++;}
 assert.ok(r.beacons.some(b=>/^lw:hold \d+ 1\/1 clean/.test(b)),r.beacons.join('|'));assert.ok(r.lw.pending()>0||r.lw.stats.issued>=1);
});

function stallRig(blockAware){
 let clock=0,timer=null;const g=globalThis,si=g.setInterval,ci=g.clearInterval,st=g.setTimeout;
 g.setInterval=(fn)=>{timer=fn;return 1;};g.clearInterval=()=>{timer=null;};g.setTimeout=()=>0;
 const beacons=[];const programs=[];
 const r={info:{programs},extensions:{get:()=>({})},shadowMap:{enabled:false},getRenderTarget:()=>null,setRenderTarget(){},
  compile(t){t.traverse(o=>{if(o.material){const p={name:'p',cacheKey:o.material.uuid+programs.length,usedTimes:1,isReady:()=>false};programs.push(p);}});}};
 const q=WQ.createWarmQueue(r,{now:()=>clock,beacon:s=>beacons.push(s),parallel:true,blockAware});
 const room=new T.Scene();for(let i=0;i<10;i++)room.add(mesh('r'+i));
 q.compileAsync(room,cam(),{tag:'arcade'});
 const restore=()=>{g.setInterval=si;g.clearInterval=ci;g.setTimeout=st;};
 return {q,beacons,programs,adv:ms=>{clock+=ms;},fire:()=>timer&&timer(),restore};
}
ok('stall rule: blockAware ignores a late tick after a freeze; a paused loop (timer on time) still stalls; off = today (stalls after the freeze)',()=>{
 for(const ba of [true,false]){const R=stallRig(ba);try{
   R.adv(3000);R.q.step(16);// first island frame step (past START_MS), one program
   const n0=R.programs.length;
   R.adv(300);R.fire();R.adv(1500);/* a 1.5 s freeze: the loop could not step */R.fire();
   const after=R.programs.length;
   if(ba)assert.equal(after,n0,'blockAware: no compile-the-rest after the freeze');else assert.ok(after>n0,'off: the rest compiled at once after the freeze');
   if(ba){R.adv(300);R.fire();R.adv(300);R.fire();R.adv(300);R.fire();assert.ok(R.programs.length>n0,'paused loop (ticks on time, no step for > 600 ms): stall fires');}
  }finally{R.restore();}}
});

ok('inventory fixture: every start-area miss has a fix that exists in code (recipe id / WARM_MISS_FIRST / prime / stall) or a documented open item',()=>{
 const inv=JSON.parse(src('tests/fixtures/warm-miss-inventory.json')).entries;const wm=src('lib/graphics/warmMiss.ts'),town=src('components/Town.tsx'),wq=src('lib/graphics/warmQueue.ts');
 assert.ok(inv.length>=15);
 for(const e of inv){const f=e.fix;
  if(f.startsWith('recipe:'))assert.ok(wm.includes(`{id:'${f.slice(7)}'`),'recipe missing: '+f);
  else if(f==='first'){const names=e.obj.split('<');assert.ok(names.some(n=>LW.WARM_MISS_FIRST.test(n)),'WARM_MISS_FIRST misses '+e.obj);}
  else if(f==='prime')assert.ok(/flOn\('prelink'\)\|\|warmMissOn\(\)\)fields\.primeLighting/.test(town));
  else if(f==='stall')assert.ok(/blockAware===true/.test(wq));
  else if(f==='upload-override')assert.ok(src('lib/graphics/uploadBudget.ts').includes('const override=uploadOverride();'));
  else if(f==='roomwarm')assert.ok(src('components/rooms/RoomLayer.tsx').includes('roomWarmNext(')&&src('lib/rooms/roomWarm.ts').includes("'arcade:main'"));
  else if(f==='shadowbatch')assert.ok(wm.includes('beanShadowBatchStandIns(rig.root,tex)'));
  else assert.ok(f.startsWith('open:')&&f.length>8,'unknown fix '+f);}
});

ok('wiring: title warm + Town queue the stand-ins once; Town primes the pool for the hold and passes blockAware; loadWarm first rule only with the switch',()=>{
 const town=src('components/Town.tsx'),iw=src('lib/town/islandWarm.ts'),lw=src('lib/graphics/loadWarm.ts'),wm=src('lib/graphics/warmMiss.ts');
 assert.ok(/addWarmMiss\(lw\)/.test(iw));assert.ok(/addWarmMiss\(lwH\)/.test(town));
 assert.equal((town.match(/flOn\('prelink'\)\|\|warmMissOn\(\)/g)||[]).length,2);
 assert.ok(town.includes("blockAware:lagOn('warmmiss')"));
 assert.ok(lw.includes(":lagOn('warmmiss')?warmMissFirst:null"));/* load2 (Dec 4 2026): a / b rules come first, see tests/load2.cjs */
 assert.ok(/if\(!on\|\|!lw\|\|added\.has\(lw\)\)return false/.test(wm),'addWarmMiss: off = nothing, once per warm');
 for(const f of ['lib/graphics/islandShore.ts','lib/graphics/beachFinds.ts'])assert.ok(/export function (shoreWaterMaterial|beachFindsMaterial)/.test(src(f)));
 assert.ok(src('lib/graphics/islandShore.ts').includes('material=shoreWaterMaterial(noise);'),'the real sheet uses the same factory');
 assert.ok(src('lib/graphics/beachFinds.ts').includes('const mat=beachFindsMaterial();'));
});

// ---- PART 2 (Dec 3 2026): the shared upload override, the background room warm, the shadow-batch bean depth stand-ins ----
function uploadMod(on){const Lq={lagOn:(n)=>n==='warmmiss'?on:L.lagOn(n,'')};return tsLoad('lib/graphics/uploadBudget.ts',{'./primeOrder':{poViewFrustum:()=>null,poNeedsTextures:()=>true},'./load2':{...L2,load2On:()=>false}/* load2 ON by default since Dec 5 2026 (its b shares the override): this part tests warmmiss alone */,'../loadBeacon':{beacon(){}},'./loadDiag':{loadDiag:()=>null,DIAG_OBJECT_CAP:0},'../lagSwitches':Lq});}
/** three r169's program cache, modelled: a program per cache key, used by the materials drawn with it, deleted when its last material
 *  is disposed (WebGLPrograms.releaseProgram via the material's dispose event); a draw with a key not in the cache links. */
function programCache(){const progs=new Map();let links=0;const users=new Map();
 return {get links(){return links;},draw(m,key){if(users.has(m))return;let p=progs.get(key);if(!p){p={users:0};progs.set(key,p);links++;}p.users++;users.set(m,key);
  m.addEventListener('dispose',()=>{const k=users.get(m);users.delete(m);const q=progs.get(k);if(q&&--q.users===0)progs.delete(k);});}};}
function uploadSession(U){// the pack stream's up, the title warm gate, Town's ground gate, Town's upload gate: one after the other
 const cache=programCache();for(let i=0;i<4;i++){const m=U.uploadOverride();cache.draw(m,'basic,highp,srgb-linear,upload');U.releaseUploadOverride(m);}return cache.links;}
ok('part 2: the upload key links ONCE per scripted session with the switch (shared override, never disposed); off = a re-link per gate',()=>{
 const on=uploadMod(true),off=uploadMod(false);
 assert.equal(uploadSession(on),1,'identical-key relink with the switch');
 assert.equal(uploadSession(off),4,'off: today (each gate disposes its own)');
 assert.equal(on.uploadOverride(),on.uploadOverride(),'one material');assert.notEqual(off.uploadOverride(),off.uploadOverride());
 const m=on.uploadOverride();assert.equal(m.colorWrite,false);assert.equal(m.depthWrite,false);assert.equal(m.depthTest,false);
 const b=src('lib/graphics/uploadBudget.ts'),pb=src('lib/town/prebuiltIsland.ts');
 assert.ok(b.includes('const override=uploadOverride();')&&b.includes('releaseUploadOverride(holder.overrideMaterial)'),'gates use the shared override');
 assert.ok(pb.includes('holder.overrideMaterial=uploadOverride();')&&pb.includes('releaseUploadOverride(up.holder.overrideMaterial)'),'the pack stream too');
 assert.ok(!/new T\.MeshBasicMaterial\(\{colorWrite:false,depthWrite:false,depthTest:false\}\);(holder|up)/.test(b+pb),'no private override left');
});
const RW=tsLoad('lib/rooms/roomWarm.ts');
ok('part 2: background room warm: the Arcade queued, only after the load warm + play time, host idle, no door wanted, not blocked; once',()=>{
 assert.ok(RW.ROOM_WARM_KEYS.includes('arcade:main'));assert.equal(RW.ROOM_WARM_KEYS[0],'arcade:main');
 const s={on:true,sinceStartMs:RW.ROOM_WARM_AFTER_MS,lwPending:0,phase:'idle',want:null,blocked:false,done:new Set()};
 assert.equal(RW.roomWarmNext(s),'arcade:main');
 for(const [k,v] of [['on',false],['sinceStartMs',RW.ROOM_WARM_AFTER_MS-1],['lwPending',3],['phase','prepared'],['phase','preparing'],['want','konbini:front'],['blocked',true]])
  assert.equal(RW.roomWarmNext({...s,[k]:v}),null,k+'='+v);
 assert.equal(RW.roomWarmNext({...s,done:new Set(['arcade:main'])}),null,'once');
 assert.equal(RW.roomWarmHolds('arcade:main','arcade:main','preparing',null),true);assert.equal(RW.roomWarmHolds('arcade:main','arcade:main','prepared',null),false,'prepared: the proximity rule releases it');
 assert.equal(RW.roomWarmHolds('arcade:main','arcade:main','loading','konbini:front'),false,'another door wins');assert.equal(RW.roomWarmHolds(null,'arcade:main','loading',null),false);
 const rl=src('components/rooms/RoomLayer.tsx');
 assert.ok(rl.indexOf('if(roomWarmHolds(warming,h.key,h.phase,pick.want))return;')<rl.indexOf("h.release('far')"),'hold before the far release');
 assert.ok(rl.includes("warmOn=lagOn('warmmiss')")&&rl.includes('beacon(`room:warm ${k}`)')&&rl.includes('loadWarmFor(b.renderer)?.pending()'));
 assert.ok(/export function keepRoomPrograms/.test(src('lib/graphics/roomKeep.ts'))&&src('lib/arcade/arcadeRoomScene.ts').includes('keepRoomPrograms(renderer'),'roomkeep keeps what the warm prepare links');
});
ok('part 2: the npc shadow batch bean depth stand-ins follow npcShadowBatch build() (basic colour-less, BeanDepthMaterial(kind), white instanceColor)',()=>{
 const wm=src('lib/graphics/warmMiss.ts'),nb=src('lib/graphics/npcShadowBatch.ts');
 assert.ok(wm.includes('out.push(...beanShadowBatchStandIns(rig.root,tex));'));
 for(const frag of ['new T.MeshBasicMaterial({side:m.side,colorWrite:false});material.shadowSide=m.shadowSide;','new BeanDepthMaterial(kind)','whiteInstanceColor(instance)'])assert.ok(nb.includes(frag),'npcShadowBatch changed: re-check the stand-in ('+frag+')');
 assert.ok(wm.includes("new T.MeshBasicMaterial({side:m.side,colorWrite:false});material.shadowSide=m.shadowSide;")&&wm.includes('if(progsOn())whiteInstanceColor(inst)'));
});
ok('part 2: title room warm: the Arcade room prepared once on the warm renderer at warm:ready (switch + roomkeep), cancelled by Play, disposed after',()=>{
 const iw=src('lib/town/islandWarm.ts'),tw=src('lib/rooms/titleRoomWarm.ts');
 assert.ok(/if\(warmMissOn\(\)&&lagOn\('roomkeep'\)&&renderer\)/.test(iw),'switch + roomkeep gate');/* load2 b: warmMissOn() = lag_warmmiss || load2 b */
 assert.ok(iw.indexOf("bootMark('warm:ready');")<iw.indexOf("import('../rooms/titleRoomWarm')"),'after the warm is ready');
 assert.ok(iw.includes("()=>currentPhase()==='ready'&&renderer===r"),'Play (taken) / dispose cancels');
 assert.ok(tw.includes("import('./arcadeRoomModule')")&&tw.includes('inst?.dispose()')&&tw.includes('throw new RoomCancelled()'));
 assert.ok(/doneOnce=how==='ok'/.test(tw),'once per page when it completed');
});
console.log(failed?`\n${failed} FAILED`:'\nall ok');process.exit(failed?1:0);
