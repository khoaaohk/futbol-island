#!/usr/bin/env node
// smooth-warm (Dec 2 2026): lag_warm, lib/graphics/warmQueue.ts on a fake renderer + a fake clock.
// (1) switch: default on, &lag_warm=0 / &lag=0 off; (2) per step never more than MAX_NEW new programs and never past SLICE_MS of work
// (each fake compile costs 1 ms of clock); (3) KHR: completion polled only with isReady (never getUniforms / a status getter), at most
// MAX_IN_FLIGHT unfinished; no KHR: one compile per step, its link forced (getUniforms) in a LATER step, TOUCH_GAP_MS apart;
// (4) busy / over-budget frames / before START_MS: no work; (5) island scan order (depth-first, as the scene) + dedupe by material x
// kind, depth twins for casters with the shadow map on, a new pass on a changed light set; (6) room jobs: one object at a time with
// enter / exit around each compile and the job's target bound, programs pinned (usedTimes + 1), promise after all ready, a stalled
// job compiles the rest at once; (7) late report: programs made between frameStart / frameEnd -> warm:late; (8) dispose unpins;
// (9) Town / rooms wiring pins (lag_warm=0 = today's compileAsync).
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),ts=req('typescript');
function tsLoad(file,stubs={}){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,id=>id==='three'?T:id in stubs?stubs[id]:req(id));return m.exports;}
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const W=tsLoad('lib/graphics/warmQueue.ts');
// fake renderer: compile(root, cam, target) walks root.traverse, makes one program per distinct (material uuid, kind, target-scene fog, bound target) not yet made
function fakeRenderer(parallel){
 let clock=0;const programs=[],byKey=new Map(),log=[];let rt=null;const r={programs,log,tick:ms=>{clock+=ms;},now:()=>clock,getUniformsCalls:0,isReadyCalls:0,
  info:{programs},shadowMap:{enabled:true},extensions:{get:n=>n==='KHR_parallel_shader_compile'&&parallel?{}:null},
  getRenderTarget:()=>rt,setRenderTarget:t=>{rt=t;},
  compile(root,cam,target){root.traverse(o=>{if(!o.material)return;clock+=1;for(const m of [].concat(o.material)){const k=m.type+':'+(m.name||m.uuid)+':'+(o.isSkinnedMesh?'S':'')+':'+(target&&target.fog?'f':'')+':'+(rt?'rt':'')+':'+(r.toneTag||'');log.push({k,rt,tone:r.toneTag});
   if(!byKey.has(k)){let ready=false;const p={name:m.name,cacheKey:k,usedTimes:1,isReady(){r.isReadyCalls++;return ready;},getUniforms(){r.getUniformsCalls++;ready=true;},_done(){ready=true;}};byKey.set(k,p);programs.push(p);}}});}};
 return r;}
const mesh=(name,opts={})=>{const m=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial({name}));Object.assign(m,opts);return m;};
ok('switch: lag_warm default ON off the 2024+ iPhone class (rc-lag2 Dec 2; class cases: tests/lag-switches.cjs), &lag_warm=0 off, &lag_warm=1&lag=0 off',()=>{const L=tsLoad('lib/lagSwitches.ts',{'./graphics/pxClass':tsLoad('lib/graphics/pxClass.ts')});assert.equal(L.lagOn('warm',''),true);assert.equal(L.lagOn('warm','?lag_warm=0'),false);assert.equal(L.lagOn('warm','?lag_warm=1'),true);assert.equal(L.lagOn('warm','?lag_warm=1&lag=0'),false);assert.equal(L.lagOn('warm','?lag=0'),false);assert.equal(L.lagOn('gov',''),true,'lag_gov default on (owner, Dec 2)');});
function island(n,parallel=true){const r=fakeRenderer(parallel);const scene=new T.Scene();scene.fog=new T.Fog(0xffffff,1,2);scene.add(new T.DirectionalLight());
 for(let i=0;i<n;i++)scene.add(mesh('m'+i));const q=W.createWarmQueue(r,{now:r.now,beacon:s=>r.log.push({beacon:s}),parallel});q.watch(scene,new T.PerspectiveCamera());return {r,q,scene};}
const steps=(r,q,n,dt=33,busy=false,each)=>{for(let i=0;i<n;i++){r.tick(dt);const c0=r.now(),p0=r.programs.length;q.step(dt,busy);each&&each(r.programs.length-p0,r.now()-c0);}};
ok('nothing before START_MS after creation; busy / over-budget frames do nothing',()=>{const {r,q}=island(5);steps(r,q,Math.floor(W.START_MS/33)-1);assert.equal(r.programs.length,0);
 r.tick(W.START_MS);steps(r,q,5,33,true);assert.equal(r.programs.length,0,'busy');steps(r,q,5,W.OVER_MS+1);assert.equal(r.programs.length,0,'over budget');});
ok('KHR: <= MAX_NEW new programs and <= SLICE_MS (+1 compile) of work per step; completion only through isReady; all warmed in scene order',()=>{const {r,q}=island(12);r.tick(W.START_MS);
 let n=0;while(q.pending()||n<3){steps(r,q,1,33,false,(made,ms)=>{assert(made<=W.MAX_NEW,'made '+made);assert(ms<=W.SLICE_MS+1+1,'ms '+ms);});for(const p of r.programs)p._done();if(++n>200)break;}
 assert.equal(r.programs.length,12+0,'one program per material (+ depth twins only for casters)');assert.equal(r.getUniformsCalls,0,'never a sync link');
 assert.deepEqual(r.programs.map(p=>p.name),Array.from({length:12},(_,i)=>'m'+i),'scene order');
 assert(r.log.some(x=>x.beacon&&/^warm:queue \d+/.test(x.beacon)));assert(r.log.some(x=>x.beacon&&/^warm:done 12 \d+ms/.test(x.beacon)));});
ok('KHR: never more than MAX_IN_FLIGHT unfinished links',()=>{const {r,q}=island(20);r.tick(W.START_MS);steps(r,q,40);assert.equal(r.programs.length,W.MAX_IN_FLIGHT);assert.equal(r.getUniformsCalls,0);
 for(const p of r.programs)p._done();steps(r,q,40);assert.equal(r.programs.length,2*W.MAX_IN_FLIGHT);});
ok('no KHR: one compile per step, its link forced in a later step, TOUCH_GAP_MS apart',()=>{const {r,q}=island(4,false);r.tick(W.START_MS);
 const trace=[];for(let i=0;i<60;i++){r.tick(33);const p0=r.programs.length,g0=r.getUniformsCalls;q.step(33);trace.push([r.now(),r.programs.length-p0,r.getUniformsCalls-g0]);}
 for(const [,made,touched] of trace)assert(!(made&&touched),'never compile and force a link in the same step');
 const touches=trace.filter(t=>t[2]).map(t=>t[0]);assert.equal(touches.length,4);for(let i=1;i<touches.length;i++)assert(touches[i]-touches[i-1]>=W.TOUCH_GAP_MS-33);});
ok('calm-start: warmFlight says how many programs may be on their way: none while a first draw waits, one, or four again',()=>{const {r,q}=island(12);r.tick(W.START_MS);let n=0;W.warmFlight(()=>n);
 const go=k=>{for(let i=0;i<k;i++){r.tick(33);q.step(33);}return r.programs.length;};assert.equal(go(8),0);n=1;assert.equal(go(8),1,'one, until it is complete');r.programs[0]._done();assert.equal(go(8),2);n=4;assert.equal(go(12),5);n=0;for(const p of r.programs)p._done();assert.equal(go(8),5);W.warmFlight(()=>W.MAX_IN_FLIGHT);assert.equal(go(8),5+W.MAX_IN_FLIGHT);});
ok('dedupe: shared materials compile once; casters get a depth twin with a plain target bound and no fog; a changed light set re-warms',()=>{
 const r=fakeRenderer(true);const scene=new T.Scene();scene.fog=new T.Fog(0xffffff,1,2);const l=new T.DirectionalLight();scene.add(l);const mat=new T.MeshStandardMaterial({name:'shared'});
 for(let i=0;i<5;i++){const m=new T.Mesh(new T.BufferGeometry(),mat);m.castShadow=i===0;scene.add(m);}
 const q=W.createWarmQueue(r,{now:r.now,parallel:true});q.watch(scene,new T.PerspectiveCamera());r.tick(W.START_MS);for(let i=0;i<30;i++){r.tick(33);q.step(33);for(const p of r.programs)p._done();}
 const keys=r.programs.map(p=>p.cacheKey);assert.equal(keys.filter(k=>k.startsWith('MeshStandardMaterial:shared')).length,1);
 const depth=r.log.filter(x=>x.k&&x.k.startsWith('MeshDepthMaterial'));assert(depth.length>=1);assert(depth.every(x=>x.rt&&!/:f:/.test(x.k)),'depth twin: target bound, fog-free');
 assert(r.log.filter(x=>x.k&&x.k.startsWith('MeshStandardMaterial')).every(x=>!x.rt&&/:f:/.test(x.k)),'main: no target, island fog');
 const c0=r.log.length;scene.add(new T.PointLight());r.tick(W.PASS_GAP_MS+10);for(let i=0;i<30;i++){r.tick(33);q.step(33);}assert(r.log.slice(c0).some(x=>x.k&&x.k.startsWith('MeshStandardMaterial')),'new pass after the light change');});
(async()=>{
 await (async()=>{const n='room job: ordering, state, pin, resolve';try{
  const r=fakeRenderer(true);const room=new T.Scene();for(let i=0;i<6;i++)room.add(mesh('r'+(i%3)));const target={isTarget:1};
  const q=W.createWarmQueue(r,{now:r.now,parallel:true});let inRoom=false,enters=0;
  let resolved=false;const pr=q.compileAsync(room,new T.PerspectiveCamera(),{target,enter:()=>{inRoom=true;enters++;r.toneTag='room';},exit:()=>{inRoom=false;r.toneTag='';},tag:'t'});pr.then(()=>{resolved=true;});
  let steps0=0;while(!resolved&&steps0<100){r.tick(33);const p0=r.programs.length;q.step(33);assert(r.programs.length-p0<=1);for(const p of r.programs)p._done();steps0++;await null;}
  assert(resolved,'resolved');assert.equal(r.programs.length,3,'three distinct');assert(r.log.filter(x=>x.k).every(x=>x.rt===target&&x.tone==='room'),'room state + target on every compile');assert.equal(inRoom,false);assert(enters>=6);
  assert(r.programs.every(p=>p.usedTimes===2),'pinned');q.dispose();assert(r.programs.every(p=>p.usedTimes===1),'unpinned on dispose');console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e.stack||e));}})();
 await (async()=>{const n='room job: island loop not stepping for STALL_MS -> the rest compiled at once, resolved once linked (a door never waits, its draw never freezes)';try{
  const r=fakeRenderer(true);const room=new T.Scene();for(let i=0;i<6;i++)room.add(mesh('s'+i));const q=W.createWarmQueue(r,{now:r.now,parallel:true});
  let resolved=false;q.compileAsync(room,new T.PerspectiveCamera(),{tag:'s'}).then(()=>{resolved=true;});r.tick(33);q.step(33);assert.equal(r.programs.length,1);
  r.tick(W.STALL_MS+1);await new Promise(res=>setTimeout(res,W.STALL_MS/2+60));assert.equal(r.programs.length,6,'rest at once');await new Promise(res=>setTimeout(res,W.DRAIN_MS*2));assert.equal(resolved,false,'not resolved while links are pending (its first draw would wait on them)');for(const p of r.programs)p._done();await new Promise(res=>setTimeout(res,W.DRAIN_MS*3));assert.equal(resolved,true,'resolved once linked');q.dispose();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e.stack||e));}})();
 ok('late report: programs made inside frameStart / frameEnd are named once in warm:late',()=>{const r=fakeRenderer(true);const lines=[];const q=W.createWarmQueue(r,{now:r.now,beacon:s=>lines.push(s),parallel:true});
  q.frameStart();r.compile(mesh('late-one'),null,null);q.frameEnd();q.frameStart();r.compile(mesh('fine'),null,null);r.programs.pop();q.frameEnd();assert.deepEqual(lines.filter(l=>l.startsWith('warm:late')),['warm:late late-one']);assert.equal(q.stats.late,1);});
 ok('wiring: Town creates / steps / reports the queue behind lagOn(warm); rooms route prepareGpu through warmCompileAsync only with lag_warm',()=>{
  const town=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8');assert.match(town,/lagOn\('warm'\)&&!warmQ\)try\{warmQ=createWarmQueue/);assert.match(town,/warmQ\?\.frameStart\(\);(?:loadWarmFrameStart\(renderer[^)]*\);(?:\/\*[^*]*\*\/)?)?(?:noBlockBegin\(renderer\);try\{)?renderer\.render\(scene,camera\);(?:\}finally\{noBlockEnd\(renderer\);\}(?:\/\*[^*]*\*\/)?)?warmQ\?\.frameEnd\(\)/);assert.match(town,/warmQ\.step\(undefined,/);
  for(const f of ['lib/museum/museumScene.ts','lib/konbini/konbiniScene.ts','lib/arcade/arcadeRoomScene.ts','lib/shop/shopScene.ts']){const s=fs.readFileSync(path.join(base,f),'utf8');assert.match(s,/lagOn\('warm'\)\??[^;]*warmCompileAsync\(renderer,scene,camera,\{target:/,f);assert.match(s,/renderer\.compileAsync\(scene,camera\)/,f+': lag_warm=0 keeps compileAsync');}});
 ok('headroom (smooth-warm2): no compile when this frame used more than max(ELAPSED_MS, ELAPSED_RATIO x average) before the step',()=>{const {r,q}=island(80);r.tick(W.START_MS);
  r.tick(33);q.step(33,false,r.now()-W.ELAPSED_MS-1);assert.equal(r.programs.length,0,'a heavy frame compiles nothing');
  r.tick(33);q.step(33,false,r.now()-5);assert.equal(r.programs.length,1,'a light frame compiles one');
  for(let i=0;i<40;i++){r.tick(33);q.step(40,false,r.now()-22);for(const p of r.programs)p._done();}const n0=r.programs.length;r.tick(33);q.step(33,false,r.now()-24);assert.equal(r.programs.length,n0+1,'a slow device: an ordinary frame (24 ms, average 22) compiles');
  r.tick(33);q.step(33,false,r.now()-30);assert.equal(r.programs.length,n0+1,'a frame 1.36x its average compiles nothing');
  const src=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8');assert.match(src,/trainRideStore\.get\(\)\.riding,now\);\/\* lag_warm/,'Town passes the frame start');});
 ok('Town: the warm pauses only while a ride moves faster than WARM_RIDE_SPEED (the opening hover warms); &warm_fly=1 = headroom rule alone',()=>{const src=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8');assert.match(src,/\(!warmFly&&rideRef\.current!=='walk'&&warmSpeed>WARM_RIDE_SPEED\)/);assert.match(src,/warmSpeed=Math\.max\(speed,warmSpeed\*(\.95\)|\(f60\?F6!\.decay30\(\.95,dt\):\.95\))/)/* night-trim (Dec 9 2026): lag_fps60 (4a111a09a, DARK) decays per 30 fps frame when on; default (f60 null) keeps .95 */;assert.match(src,/\(!warmFly&&areaFilling\(\)\)/);assert.equal(W.WARM_RIDE_SPEED>7&&W.WARM_RIDE_SPEED<20,true);});
 ok('room job completion is O(pending): counted per job, no scan of every made program',()=>{const src=fs.readFileSync(path.join(base,'lib/graphics/warmQueue.ts'),'utf8');assert.doesNotMatch(src,/made\.every\(p=>!inFlight/);assert.match(src,/j\.out<=0/);});
 ok('lag_roomkeep (smooth-warm2): default ON, &lag_roomkeep=0 / &lag=0 off; programs a room prepare links get +1 use, once; off = untouched',()=>{
  const L=tsLoad('lib/lagSwitches.ts',{'./graphics/pxClass':tsLoad('lib/graphics/pxClass.ts')});assert.equal(L.lagOn('roomkeep',''),true);assert.equal(L.lagOn('roomkeep','?lag_roomkeep=0'),false);assert.equal(L.lagOn('roomkeep','?lag=0'),false);
  const K=tsLoad('lib/graphics/roomKeep.ts',{'@/lib/lagSwitches':L});const old={usedTimes:1};const r={info:{programs:[old]}};
  const made=()=>{const p={usedTimes:1};r.info.programs.push(p);return p;};
  const a=K.keepRoomPrograms(r,made,true);assert.equal(a.usedTimes,2);assert.equal(old.usedTimes,1,'programs from before are not kept');
  K.keepRoomPrograms(r,()=>{a.usedTimes++;},true);assert.equal(a.usedTimes,3,'a kept program is never kept twice');assert.equal(K.keptRoomPrograms(r),1);
  const b=K.keepRoomPrograms(r,made,false);assert.equal(b.usedTimes,1,'switch off: untouched');
  for(const f of ['lib/museum/museumScene.ts','lib/konbini/konbiniScene.ts','lib/arcade/arcadeRoomScene.ts','lib/shop/shopScene.ts']){const src=fs.readFileSync(path.join(base,f),'utf8');assert.ok((src.match(/keepRoomPrograms\(renderer,/g)||[]).length>=2,f+' wraps its prepare compile + warm draw');}});
 console.log(failed?`\n${failed} FAILED`:'\nall ok');process.exit(failed?1:0);
})();
