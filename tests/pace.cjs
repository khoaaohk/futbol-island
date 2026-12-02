#!/usr/bin/env node
// fl_pace (Dec 1 2026, PACE-HANDOFF.md): (1) the switch ships dark (off unless &fl_pace=1, both paths) and off = today's cadence
// (source pins: SETTLE_MS title start, 600 ms HUD, the link gate's gap, one warm slice per preload gate); (2) lib/graphics/paceBudget.ts
// on a fake clock / fake fence: a frame never passes its byte budget (one oversized slice excepted) or runs a step after its ms budget,
// never waits while under budget, holds while the fence is busy (at most FENCE_MAX_MS); (3) the link gate's paced mode: no idle gaps
// before frame 0, <= inflight links at once with KHR_parallel_shader_compile, one at a time without it, same programs linked.
// usage: node tests/pace.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),ts=req('typescript');
function tsLoad(file,stubs={}){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,id=>id==='three'?T:id in stubs?stubs[id]:req(id));return m.exports;}
const MB=1048576;

// ── 1. switch: ON by default since Dec 2 2026 (rc-on: owner tested everything-on on an iPhone XS on live), off with &fl_pace=0, any path ──
function fl(search,wanted,packs){globalThis.location={search};return tsLoad('lib/fastload.ts',{'./prebuiltPath':{prebuiltWanted:()=>wanted,prebuiltPathPacks:()=>packs}});}
for(const [w,p] of [[false,false],[true,false],[true,true]]){
 assert.equal(fl('',w,p).flOn('pace'),true,'on by default (rc-on)');assert.equal(fl('?fl_pace=0',w,p).flOn('pace'),false,'off with &fl_pace=0');assert.equal(fl('?prebuilt=1&fl_pace=0',w,p).flOn('pace'),false);
 assert.equal(fl('?fl_pace=1',w,p).flOn('pace'),true,'on with &fl_pace=1');}
assert.match(fl('?fl_pace=1',true,true).flSummary(),/Q$/);assert.match(fl('',true,true).flSummary(),/Q$/);assert.doesNotMatch(fl('?fl_pace=0',true,true).flSummary(),/Q$/);

// off = today's cadence: every paced branch sits behind flOn('pace'); the old constants are kept on the other side
const src=f=>fs.readFileSync(path.join(base,f),'utf8');
{const pre=src('components/root/islandPreload.ts');
 assert.match(pre,/if\(flOn\('pace'\)&&typeof requestAnimationFrame==='function'\)\{[^\n]*return;\}\n  const t=setTimeout\(\(\)=>\{cancel=whenVisible\(\(\)=>\{cancel=whenIdle\(prefetchIslandNow,fast\?200:4000\);\}\);\},fast\?FAST_SETTLE_MS:SETTLE_MS\)/,'title start: SETTLE_MS unless fl_pace');
 assert.match(pre,/export const SETTLE_MS=1500;/);assert.match(pre,/export const GAP_MS=60;/);
 assert.match(pre,/const go=\(\)=>\{whenIdle\(\(\)=>\{void loadGameModule\(true\);[^}]*\},flFast\(\)\?100:flOn\('pace'\)\?PACE_IDLE_MS:3000\);\};/,'game module: 3000 ms idle unless fl_pace (fastload-2 go wrapper)');assert.match(pre,/whenIdle\(\(\)=>\{if\(!warm&&!document\.hidden\)warmIsland\('title'\);\},flFast\(\)\?100:flOn\('pace'\)\?PACE_IDLE_MS:3000\);\n\}/,'title warm: 3000 ms idle unless fl_pace');
 const town=src('components/Town.tsx');
 assert.match(town,/tanHandoff\(\)\?\(flOn\('pace'\)\?PACE_HUD_MS:600\):2050/,'HUD 600 ms unless fl_pace');
 assert.match(town,/gap:fn=>whenIdle\(fn,GAP_MS\),split:flLinks,names:segOn,\.\.\.\(flOn\('pace'\)\?\{pace:/,'link gap kept; pace only with the switch');
 const warm=src('lib/town/islandWarm.ts');
 assert.match(warm,/paceOk\?paceSliceBytes\(pb\):undefined/,'warm slices: UPLOAD_BUDGET_BYTES unless fl_pace');
 assert.match(warm,/if\(paceOk&&!paceIdle\(\)\)\{/);assert.match(warm,/gate\.step\(\);progStep\(\);slices\+\+;yield;if\(\(phase as Phase\)!=='compiling'\)\{gate\.dispose\(\);return false;\}\}/,'one slice per preload gate otherwise');}

// ── 2. budget logic ──
const P=tsLoad('lib/graphics/paceBudget.ts');
function fakeJob(sizes,costMs,clock){let i=0;return {done:()=>i,pending:()=>i<sizes.length,nextBytes:()=>sizes[i]??0,step(){clock.t+=costMs;i++;}};}
function fakeFence(){const f={inserted:0,signalled:true,busy(){return !f.signalled;},insert(){f.inserted++;f.signalled=false;},dispose(){}};return f;}
{// byte budget: 4 MB slices, 8 MB a frame -> 2 a frame; cheap steps
 const clock={t:0},job=fakeJob(Array(10).fill(4*MB),.1,clock),since={t:null};
 const per=[];while(job.pending()){const r=P.paceFrame(job,P.PACE_PHONE,()=>clock.t,null,since);assert.equal(r.held,false);assert.ok(r.bytes<=P.PACE_PHONE.bytes,'within bytes');per.push(r.steps);clock.t+=16;}
 assert.deepEqual(per,[2,2,2,2,2]);}
{// ms budget: 3 ms a step, 6 ms budget -> 2 a frame; never a step started after the budget
 const clock={t:0},job=fakeJob(Array(9).fill(1*MB),3,clock),since={t:null};const per=[];
 while(job.pending()){const t0=clock.t,r=P.paceFrame(job,P.PACE_PHONE,()=>clock.t,null,since);assert.ok(r.ms-3<P.PACE_PHONE.ms,'no step after the ms budget');per.push(r.steps);clock.t=t0+16;}
 assert.deepEqual(per,[2,2,2,2,1]);}
{// an oversized slice gets a frame of its own; the first step always runs
 const clock={t:0},job=fakeJob([20*MB,1*MB,1*MB],.1,clock),since={t:null};
 assert.equal(P.paceFrame(job,P.PACE_PHONE,()=>clock.t,null,since).steps,1);assert.equal(P.paceFrame(job,P.PACE_PHONE,()=>clock.t,null,since).steps,2);}
{// back-pressure: nothing while the fence is busy; resumes when signalled; gives up after FENCE_MAX_MS
 const clock={t:0},job=fakeJob(Array(6).fill(4*MB),.1,clock),fence=fakeFence(),since={t:null};
 let r=P.paceFrame(job,P.PACE_PHONE,()=>clock.t,fence,since);assert.equal(r.steps,2);assert.equal(fence.inserted,1);
 for(let k=0;k<5;k++){clock.t+=16;r=P.paceFrame(job,P.PACE_PHONE,()=>clock.t,fence,since);assert.equal(r.held,true);assert.equal(r.steps,0,'held while the GPU has not drained');}
 fence.signalled=true;clock.t+=16;r=P.paceFrame(job,P.PACE_PHONE,()=>clock.t,fence,since);assert.equal(r.steps,2);
 clock.t+=16;assert.equal(P.paceFrame(job,P.PACE_PHONE,()=>clock.t,fence,since).held,true);
 clock.t+=P.FENCE_MAX_MS+1;r=P.paceFrame(job,P.PACE_PHONE,()=>clock.t,fence,since);assert.equal(r.held,false);assert.equal(r.steps,2,'a fence that never signals cannot hold the load');}
// runPaced: no sleep between frames when under budget (one frame callback per frame, nothing else); cancels; disposes the fence
(async()=>{
 {const clock={t:0},job=fakeJob(Array(41).fill(4*MB),.2,clock);let frames=0,disposed=0;
  const fence={busy:()=>false,insert(){},dispose(){disposed++;}};
  const st=await P.runPaced(job,P.PACE_PHONE,{now:()=>clock.t,frame:fn=>{frames++;clock.t+=16;setImmediate(fn);},fence,cancelled:()=>false});
  assert.equal(job.done(),41);assert.equal(st.frames,21);assert.equal(st.held,0);assert.equal(frames,21,'one frame per two slices, no extra waits');assert.equal(disposed,1);}
 {const clock={t:0},job=fakeJob(Array(40).fill(4*MB),.2,clock);let stop=false,n=0;
  await P.runPaced(job,P.PACE_PHONE,{now:()=>clock.t,frame:fn=>{if(++n===3)stop=true;setImmediate(fn);},fence:null,cancelled:()=>stop});
  assert.ok(job.done()<=6,'cancelled (Town took the warm): no more uploads');}
 assert.equal(P.paceSliceBytes(P.PACE_PHONE),4*MB);assert.equal(P.paceSliceBytes(P.PACE_DESKTOP),16*MB);
 assert.ok(P.PACE_PHONE.bytes<12*MB,'phone frame budget below Town\'s 12 MB-a-frame gate that passes on the XS');
 {// webglFence over a fake WebGL2 context
  const gl={SYNC_GPU_COMMANDS_COMPLETE:1,SYNC_STATUS:2,SIGNALED:3,status:0,made:0,deleted:0,fenceSync(){this.made++;return {};},getSyncParameter(){return this.status;},deleteSync(){this.deleted++;},flush(){}};
  const f=P.webglFence(gl);assert.equal(f.busy(),false);f.insert();assert.equal(f.busy(),true);gl.status=3;assert.equal(f.busy(),false);assert.equal(gl.deleted,1);
  assert.equal(P.webglFence({}),null,'WebGL1: no fence');}

 // ── 3. link gate, paced ──
 async function links(search,{parallel,pace,late}){globalThis.location={search};const {createLinkGate}=tsLoad('lib/graphics/linkGate.ts');
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.1,500);cam.position.set(0,10,20);cam.lookAt(0,0,0);
  for(let i=0;i<60;i++){const mat=new T.MeshBasicMaterial();mat.userData.prog=i%12;const m=new T.Mesh(new T.BoxGeometry(1,1,1),mat);m.position.set(i%10-5,0,-Math.floor(i/10));scene.add(m);}
  const programs=[],have=new Set();let inFlight=0,maxInFlight=0;
  const compile=h=>{for(const o of h.children){const p=o.material.userData.prog;if(!have.has(p)){have.add(p);programs.push(p);}}};
  const renderer={info:{programs},extensions:{has:n=>parallel&&n==='KHR_parallel_shader_compile'},compile,compileAsync(h){compile(h);inFlight++;maxInFlight=Math.max(maxInFlight,inFlight);return new Promise(r=>setTimeout(()=>{inFlight--;r();},3));}};
  const beacons=[];let gaps=0;
  const g=createLinkGate(renderer,scene,cam,{x:0,z:0},{beacon:s=>beacons.push(s),gap:fn=>{gaps++;const t=setTimeout(fn,20);return()=>clearTimeout(t);},...(pace?{pace}:{})});
  let frames=0;while(g.pending()&&frames<5000){g.step(late);frames++;await new Promise(r=>setTimeout(r,1));}
  return {stats:g.stats,gaps,frames,maxInFlight,links:programs.length,beacons};}
 const off=await links('?prebuilt=1',{parallel:true,pace:null});
 const seq=await links('?prebuilt=1',{parallel:false,pace:P.PACE_LINKS_PHONE});
 const par=await links('?prebuilt=1',{parallel:true,pace:P.PACE_LINKS_PHONE});
 assert.equal(off.gaps,12,'off: an idle gap after every link (today)');assert.equal(off.maxInFlight,1);
 for(const r of [seq,par]){assert.equal(r.links,12);assert.equal(r.stats.links,12,'every new program counted once');assert.equal(r.stats.done,60);assert.equal(r.gaps,0,'no idle gaps');}
 assert.equal(seq.maxInFlight,1,'without KHR: one link at a time');
 assert.ok(par.maxInFlight>1&&par.maxInFlight<=P.PACE_LINKS_PHONE.inflight,'KHR: parallel, capped: '+par.maxInFlight);
 assert.ok(seq.frames<off.frames&&par.frames<seq.frames,`fewer frames: off ${off.frames} seq ${seq.frames} par ${par.frames}`);
 const lateRun=await links('?prebuilt=1',{parallel:true,pace:P.PACE_LINKS_PHONE,late:true});assert.equal(lateRun.gaps,12,'after frame 0 (step(true)): unchanged, gapped');
 console.log(`pace: ok (link frames off ${off.frames} / paced ${seq.frames} / paced+KHR ${par.frames}, max in flight ${par.maxInFlight})`);
})().catch(e=>{console.error(e);process.exit(1);});
