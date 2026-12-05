#!/usr/bin/env node
// lag_warmlist (lag3, Dec 2 2026; _recovery-nov20/LAG3-DEC2.md): warmQueue `order: true`.
// (1) off (no `order`): scan order + deadline compile-the-rest unchanged (smooth-warm.cjs pins the rest);
// (2) on: island items nearest to the camera first (depth twins by their caster's place);
// (3) on: a room job past its deadline while the island loop steps turns urgent: one object per step even on busy / over-budget
//     frames, never the rest at once, resolves once its programs are ready; a hard cap at URGENT_CAP_X x the deadline compiles the rest;
// (4) on: add() puts stand-ins at the front of the island queue, deduped; (5) Town / highlight wiring pins.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),ts=req('typescript');
function tsLoad(file){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,id=>id==='three'?T:req(id));return m.exports;}
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const W=tsLoad('lib/graphics/warmQueue.ts');
function fakeRenderer(){let clock=0;const programs=[],byKey=new Map(),log=[];let rt=null;
 const r={programs,log,tick:ms=>{clock+=ms;},now:()=>clock,info:{programs},shadowMap:{enabled:false},extensions:{get:()=>({})},getRenderTarget:()=>rt,setRenderTarget:t=>{rt=t;},
  compile(root,cam,target){root.traverse(o=>{if(!o.material)return;for(const m of [].concat(o.material)){const k=m.name+(rt?':rt':'');if(!byKey.has(k)){const p={name:m.name,cacheKey:k,usedTimes:1,ready:false,isReady(){return this.ready;}};byKey.set(k,p);programs.push(p);}}});}};return r;}
const mesh=(name,x=0)=>{const m=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({name}));m.position.set(x,0,0);m.updateMatrixWorld(true);return m;};
function make(order,xs){const r=fakeRenderer();const scene=new T.Scene();scene.add(new T.DirectionalLight());xs.forEach((x,i)=>scene.add(mesh('m'+i,x)));scene.updateMatrixWorld(true);
 const cam=new T.PerspectiveCamera();cam.position.set(100,0,0);cam.updateMatrixWorld(true);const q=W.createWarmQueue(r,{now:r.now,beacon:s=>r.log.push(s),parallel:true,order});q.watch(scene,cam);return {r,q,scene,cam};}
const run=(r,q,n,dt=33,busy=false)=>{for(let i=0;i<n;i++){r.tick(dt);q.step(dt,busy);for(const p of r.programs)p.ready=true;}};
ok('off: depth-first scene order (as today)',()=>{const {r,q}=make(false,[0,50,100]);r.tick(W.START_MS);run(r,q,10);assert.deepEqual(r.programs.map(p=>p.name),['m0','m1','m2']);});
ok('on: nearest to the camera first',()=>{const {r,q}=make(true,[0,50,100]);r.tick(W.START_MS);run(r,q,10);assert.deepEqual(r.programs.map(p=>p.name),['m2','m1','m0']);});
function roomJob(order){const t=make(order,[]);const room=new T.Scene();for(let i=0;i<12;i++)room.add(mesh('r'+i));let done=false;t.q.compileAsync(room,new T.PerspectiveCamera(),{tag:'arcade'}).then(()=>{done=true;});return {...t,isDone:()=>done};}
ok('off: past the deadline the rest compiles at once (today)',()=>{const {r,q}=roomJob(false);r.tick(W.START_MS);run(r,q,2);const before=r.programs.length;run(r,q,Math.ceil(W.JOB_DEADLINE_MS/33)+2,33,true);assert.equal(r.programs.length,12);assert(r.programs.length-before>2,'rest at once');assert(!r.log.some(l=>/warm:urgent/.test(l)));});
{const {r,q,isDone}=roomJob(true);r.tick(W.START_MS);run(r,q,2);const n0=r.programs.length;let maxPer=0;
 for(let i=0;i<Math.ceil(W.JOB_DEADLINE_MS/33)+40;i++){const p0=r.programs.length;r.tick(33);q.step(33,true);for(const p of r.programs)p.ready=true;maxPer=Math.max(maxPer,r.programs.length-p0);}
 ok('on: urgent job: <= 1 new program per step on busy frames, all 12 made, beacon warm:urgent',()=>{assert(n0<=2);assert.equal(maxPer,1);assert.equal(r.programs.length,12);assert(r.log.some(l=>/^warm:urgent arcade \d+$/.test(l)),r.log.join('|'));});
 setTimeout(()=>ok('on: the urgent job resolves after its programs are ready',()=>{assert(isDone());assert(r.log.some(l=>/warm:job arcade 12 \d+ms$/.test(l)),r.log.join('|'));}),0);}
{const {r,q}=roomJob(true);r.tick(W.START_MS);run(r,q,1);r.tick(W.JOB_DEADLINE_MS+1);q.step(33,true);// past the deadline, loop stepping -> urgent
 ok('on: urgent hard cap (2 x deadline) compiles the rest as today',()=>{r.tick(W.JOB_DEADLINE_MS*W.URGENT_CAP_X);q.step(33,true);assert.equal(r.programs.length,12);for(const p of r.programs)p.ready=true;});}
ok('on: hidden objects (pooled effects at the origin) come before visible near ones',()=>{const {r,q,scene}=make(true,[0,90,100]);scene.children.filter(c=>c.isMesh)[0].visible=false;r.tick(W.START_MS);run(r,q,10);assert.deepEqual(r.programs.map(p=>p.name),['m0','m2','m1']);});
ok('on: urgent slice takes cached objects freely until ONE new program (12 objects, 3 materials -> done in <= 3 steps)',()=>{const t=make(true,[]);const room=new T.Scene();for(let i=0;i<12;i++)room.add(mesh('s'+(i%3)));t.q.compileAsync(room,new T.PerspectiveCamera(),{tag:'x'});t.r.tick(W.START_MS);t.q.step(33,true);t.r.tick(W.JOB_DEADLINE_MS+1);t.q.step(33,true);
 let n=0;while(t.q.pending()>0&&n<20){for(const p of t.r.programs)p.ready=true;t.r.tick(33);t.q.step(33,true);n++;}for(const p of t.r.programs)p.ready=true;assert.equal(t.r.programs.length,3);assert(n<=4,'steps '+n);});
ok('on: rescan gap 4 s (off 15 s)',()=>{assert.equal(W.PASS_GAP_ORDER_MS,4000);assert(W.PASS_GAP_MS>W.PASS_GAP_ORDER_MS);const {r,q,scene}=make(true,[100]);r.tick(W.START_MS);run(r,q,5);scene.add(mesh('late',100));scene.updateMatrixWorld(true);run(r,q,Math.ceil(W.PASS_GAP_ORDER_MS/33)+5);assert(r.programs.some(p=>p.name==='late'),'picked up by the 4 s pass');
 const o=make(false,[100]);o.r.tick(W.START_MS);run(o.r,o.q,5);o.scene.add(mesh('late',100));run(o.r,o.q,Math.ceil(W.PASS_GAP_ORDER_MS/33)+5);assert(!o.r.programs.some(p=>p.name==='late'),'off: waits for the 15 s pass');});
ok('on: add() puts stand-ins first, deduped by material x kind',()=>{const {r,q,cam}=make(true,[100,101]);const a=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({name:'hi'}));q.add([a,a]);r.tick(W.START_MS);run(r,q,10);assert.equal(r.programs[0].name,'hi');assert.equal(r.programs.filter(p=>p.name==='hi').length,1);});
ok('highlight stand-ins: outline (BackSide), compact edge (DoubleSide), marks',()=>{const H=tsLoad('lib/graphics/comicHighlight.ts');const objs=H.highlightWarmObjects();assert.equal(objs.length,3);
 assert.deepEqual(objs.map(o=>[o.material.name,o.material.side]),[['comic-highlight-outline',T.BackSide],['comic-highlight-outline',T.DoubleSide],['comic-highlight-marks',T.FrontSide]]);});
ok('switch: warmlist default OFF (dark), &lag_warmlist=1 on',()=>{const sw=fs.readFileSync(path.join(base,'lib/lagSwitches.ts'),'utf8');assert.match(sw,/LAG_DEFAULT_OFF:readonly LagSwitch\[\]=\[[^\]]*'warmlist'/);/* push 3 (Dec 3): music ships dark until a real iPhone has run it */assert.match(sw.match(/LAG_DEFAULT_OFF:readonly LagSwitch\[\]=\[[^\]]*\]/)[0],/'music'/);});
ok('Town wiring: order + stand-ins behind lagOn(warmlist)',()=>{const town=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8');assert.match(town,/createWarmQueue\(renderer,\{beacon,order:lagOn\('warmlist'\)(,blockAware:lagOn\('warmmiss'\)(\|\|load2On\('b'\))?)?\}\)/);assert.match(town,/if\(lagOn\('warmlist'\)&&comicOn\(\)&&comicDevFlag\('hover'\)!=='old'\)warmQ\.add\(highlightWarmObjects\(\)\)/);});
setTimeout(()=>{if(failed){console.log(failed+' failed');process.exit(1);}console.log('lag-warmlist: ok');},5);
