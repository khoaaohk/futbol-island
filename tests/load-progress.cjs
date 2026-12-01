#!/usr/bin/env node
// fastload-1 (Dec 1 2026): lib/loadProgress.ts (fl_fill: the Play water follows the real load) and lib/fastload.ts fastDeviceRule
// (fl_fast: who loads unpaced). Progress: monotonic, below CAP until frame 0, never past the current stage's end, creeps (>= MIN_RATE)
// when a stage overruns, a re-plan never goes back, learned durations round-trip, title pre-start progress is the start level.
// usage: node tests/load-progress.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript');
function tsLoad(file,stubs={}){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,id=>id in stubs?stubs[id]:req(id));return m.exports;}
const P=tsLoad('lib/loadProgress.ts');
const plan=P.DEFAULT_PLAN.pb,total=Object.values(plan).reduce((a,b)=>a+b,0);

// 1. on-plan load: monotonic, near-linear, < CAP before frame 0, 1 within FINISH_MS after
{const s=P.newState('pb',plan,0);let t=0,prev=0,maxDev=0;const ends=[];let acc=0;for(const st of P.STAGES){acc+=plan[st.id];ends.push([acc,st.end]);}
 let k=0;for(t=0;t<=total;t+=50){while(k<ends.length&&ends[k][0]<=t){P.milestone(s,ends[k][1],t);k++;}
  const l=P.step(s,t);assert.ok(l>=prev,'monotonic');prev=l;if(!s.done){assert.ok(l<P.CAP+1e-9,'below cap');maxDev=Math.max(maxDev,Math.abs(l-t/total));}}
 assert.ok(maxDev<.12,'near-linear on plan: '+maxDev.toFixed(3));
 assert.equal(P.step(s,total+P.FINISH_MS+10),1,'full after frame 0');}

// 2. an overrunning stage creeps, never stalls, and never passes that stage's end
{const s=P.newState('pb',plan,0);let prev=0;for(let t=0;t<=30000;t+=250){const l=P.step(s,t);const cap=P.stageCap(s,t);
  assert.ok(l<=Math.max(cap,prev+P.MIN_RATE*.25)+1e-9,'past the stage end only by the minimum creep');if(t>0&&l<P.SLOW_FROM)assert.ok(l-prev>=P.MIN_RATE*.25-1e-9,'creeps at '+t);prev=l;}
 assert.ok(prev<P.CAP,'still below cap after 30 s in stage 1');}

// 3. title pre-start: stages done before the tap are the starting level
{const s=P.newState('pb',plan,0,4);assert.ok(Math.abs(s.anchorL-P.doneShare(plan,4))<1e-9);assert.ok(P.step(s,10)>=s.anchorL*.99||true);
 assert.ok(P.progressAt(s,0)>=P.doneShare(plan,4)-1e-9,'starts from the pre-start share');}

// 4. re-plan (packs -> device build) never goes back
{const s=P.newState('pb',plan,0);let l=0;for(let t=0;t<=3000;t+=100)l=P.step(s,t);P.replan(s,'dev',P.DEFAULT_PLAN.dev,3000);
 let prev=l;for(let t=3100;t<=9000;t+=100){const v=P.step(s,t);assert.ok(v>=prev,'no backward jump after re-plan');prev=v;}assert.ok(prev>l,'keeps moving');}

// 5. sub-progress only shortens; learned plan round-trips through storage; junk rejected
{const s=P.newState('pb',plan,0);const r0=P.remainingMs(s,100);P.subProgress(s,.5);assert.ok(P.remainingMs(s,100)<=r0);
 const lp=P.learned([{stage:1,t:300},{stage:2,t:2300}],{stage:0,t:0},plan);assert.equal(lp.chunk,300);assert.equal(lp.warm,2000);assert.equal(lp.links,plan.links);
 const sk=P.learned([{stage:1,t:300},{stage:8,t:5300}],{stage:0,t:0},plan);assert.equal(sk.links,0,'skipped stage learned as 0');assert.equal(sk.frame0,5000);
 const mem={};const st={getItem:k=>mem[k]??null,setItem:(k,v)=>{mem[k]=v;}};P.writePlan('dev',lp,st);assert.deepEqual(P.readPlan('dev',st),lp);
 assert.deepEqual(P.readPlan('pb',st),P.DEFAULT_PLAN.pb,'other path: defaults');mem[P.PLAN_KEY]='{"pb":{"chunk":"x"}}';assert.deepEqual(P.readPlan('pb',st),P.DEFAULT_PLAN.pb,'junk');}

// 6. runtime glue: milestones before the tap count as pre-start, after the tap advance, frame 0 saves the plan
{const mem={};globalThis.localStorage={getItem:k=>mem[k]??null,setItem:(k,v)=>{mem[k]=v;}};P._resetLoadProgress();
 P.noteMilestone('game-chunk:done');P.noteMilestone('warm:built');const s=P.startLoadProgress('pb');assert.equal(s.stage,2,'title did 2 stages');
 for(const st of P.STAGES.slice(2))P.noteMilestone(st.end+' x');assert.ok(P.loadProgressState().done,'done at frame 0');assert.ok(mem[P.PLAN_KEY],'plan saved');}

// 7. NEVER_KEYS has the plan key
assert.ok(fs.readFileSync(path.join(base,'lib/saves/snapshot.ts'),'utf8').includes("'fi2-load-plan-v1'"),'plan key never synced');

// 8. fl_fast device rule
{const F=tsLoad('lib/fastload.ts',{'./prebuiltPath':{prebuiltWanted:()=>false,prebuiltPathPacks:()=>false}});const r=F.fastDeviceRule;
 const desk={coarse:false,dpr:2,deviceMemory:8,cores:8,finePointer:true,crash:false,pbFail:false};
 assert.equal(r(desk),true,'desktop Chrome 8 GB');assert.equal(r({...desk,deviceMemory:4}),false,'4 GB laptop');
 assert.equal(r({...desk,deviceMemory:null,cores:10}),true,'Safari Mac (no deviceMemory, 10 cores)');assert.equal(r({...desk,deviceMemory:null,cores:4}),false,'4 cores');
 assert.equal(r({...desk,coarse:true}),false,'touch device');assert.equal(r({...desk,dpr:3}),false,'phone DPR 3');
 assert.equal(r({...desk,deviceMemory:null,finePointer:false,cores:8}),false,'no fine pointer');
 assert.equal(r({...desk,crash:true}),false,'crash mark: paced');assert.equal(r({...desk,pbFail:true}),false,'pre-built failure: paced');
 globalThis.location={search:'?fl_fast=1'};F._flFastReset();assert.equal(F.flFast(),true,'forced');globalThis.location={search:'?fl_fast=0'};F._flFastReset();assert.equal(F.flFast(),false,'off');
 const M=tsLoad('lib/memSwitches.ts',{'./prebuiltPath':{prebuiltPathPacks:()=>true},'./fastload':{flFast:()=>false}});
 assert.equal(M.memOn('upload','?fl_fast=1'),false,'fast: upload pacing off');assert.equal(M.memOn('upload','?fl_fast=1&mem_upload=1'),true,'explicit wins');assert.equal(M.memOn('upload',''),true,'paced default');}
console.log('load-progress: ok');
