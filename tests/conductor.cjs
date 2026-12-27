#!/usr/bin/env node
// The one conductor of background work (lib/conductor.ts, calm-start Dec 26 2026) on a fake clock: no two jobs share a picture, nothing starts in the first seconds after control, needed-now jumps the
// queue, everything is finished in the end (a player who never stands still, a phone that is never calm, a sleeping island), a hidden page, an island that goes during a job. Run: node tests/conductor.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript');
const load=(f,stubs={})=>{const m={exports:{}};new Function('exports','module','require',ts.transpileModule(fs.readFileSync(path.join(base,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m.exports,m,id=>id in stubs?stubs[id]:req(id));return m.exports;};
const C=load('lib/conductor.ts',{'./lagSwitches':{lagOn:()=>true}});let n=0;const ok=async(name,fn)=>{await fn();n++;console.log('ok   '+name);};
/** A page: a clock, timers, and pictures drawn every `beat` ms. A picture's own task ends before any timer runs; `spent` is what a job took of the time since the last picture. */
function page(){let now=0,seq=0,hidden=false;const timers=[],log=[];
 const c=C.createConductor({now:()=>now,setTimer:(fn,ms)=>{const t={at:now+ms,seq:seq++,fn,dead:false};timers.push(t);return t;},clearTimer:t=>{t.dead=true;},hidden:()=>hidden});
 const flush=async()=>{for(let i=0;i<4;i++)await Promise.resolve();};
 const run=async to=>{for(;;){const t=timers.filter(x=>!x.dead&&x.at<=to).sort((a,b)=>a.at-b.at||a.seq-b.seq)[0];if(!t)break;now=Math.max(now,t.at);t.dead=true;t.fn();await flush();}now=to;};
 const p={c,log,run,get now(){return now;},set hidden(v){hidden=v;},pic:0,last:0,
  /** pictures until `to`: beat may be a number or a function of the picture's number */
  async play(to,beat=16.7,stands=false){while(now<to){const b=typeof beat==='function'?beat(p.pic):beat;await run(Math.max(now,(now-p.last>500?now:p.last)+b));p.pic++;p.last=now;c.frame(stands);await flush();await run(now+1);/* the task after the picture */}},
  /** a job of `pieces` turns */
  job(name,pieces,o={}){const j={name,left:pieces,done:-1,gone:false};(async()=>{while(j.left>0){const ms=await c.turn(name,o);if(ms<0){j.gone=true;return;}log.push({name,ms,at:now,pic:p.pic});j.left--;}j.done=now;})();return j;}};
 return p;}
let ended=false;process.on('exit',code=>{if(!ended&&!code){console.error('stopped before the last line: a promise nobody settles');process.exitCode=1;}});
(async()=>{
await ok('nothing in the first HOLD_MS after control; then one turn per picture, never two jobs in one, each job to its end, lowest rank first',async()=>{
 const p=page();p.c.control();const b=p.job('b',12,{rank:4}),a=p.job('a',9,{rank:2}),d=p.job('d',5,{rank:4});
 await p.play(C.HOLD_MS-20);assert.equal(p.log.length,0,'quiet');assert.equal(p.c.quiet,true);await p.play(9000);assert.equal(p.c.quiet,false);
 assert.ok(a.done>0&&b.done>a.done&&d.done>b.done,'order '+[a.done,b.done,d.done]);assert.equal(p.log.length,26);assert.equal(new Set(p.log.map(x=>x.pic)).size,26,'one turn per picture');
 assert.ok(p.log.every(x=>x.at>=C.HOLD_MS&&x.ms===C.TURN_MS));assert.equal(p.log.map(x=>x.name).join(''),'a'.repeat(9)+'b'.repeat(12)+'d'.repeat(5),'one job to its end before the next of its rank');});
await ok('standing still: longer turns; after a late picture: none until CALM_PICTURES on time',async()=>{
 const p=page();p.c.control();await p.play(5000,16.7,true);const a=p.job('a',400);await p.play(5100,16.7,true);assert.ok(p.log.length>=4&&p.log.every(x=>x.ms===C.STILL_MS));
 const k=p.log.length;await p.play(p.now+60,60,true);assert.equal(p.log.length,k,'the late picture itself gives none');for(let i=1;i<C.CALM_PICTURES;i++){await p.play(p.now+16,16.7,true);assert.equal(p.log.length,k,'picture '+i+' after it');}
 await p.play(p.now+16,16.7,true);assert.equal(p.log.length,k+1,'calm again');assert.ok(a.left>0);});
await ok('needed now: in the quiet seconds, in a late picture, ahead of a lower rank, with the time it asks for; when it is no longer needed it waits like the others',async()=>{
 const p=page();p.c.control();let need=0;const a=p.job('low',50,{rank:1}),b=p.job('door',30,{rank:9,now:()=>need});await p.play(1000,40);assert.equal(p.log.length,0);
 need=20;await p.play(1400,i=>i%2?16:50);assert.ok(p.log.length>8&&p.log.every(x=>x.name==='door'&&x.ms===20),JSON.stringify(p.log.slice(0,3)));assert.equal(new Set(p.log.map(x=>x.pic)).size,p.log.length);
 need=0;const k=p.log.length;await p.play(3900);assert.equal(p.log.length,k,'quiet again');await p.play(9000);assert.ok(a.done>0&&b.done>a.done,'and everything ends');});
await ok('never calm (every third picture late) and never still: small turns, sooner and sooner, and all of it is finished',async()=>{
 const p=page();p.c.control();const a=p.job('a',60),b=p.job('b',40);await p.play(C.HOLD_MS+C.STARVE_MS-60,i=>i%3?16.7:70);assert.equal(p.log.length,0,'not before STARVE_MS after the quiet seconds');
 await p.play(30000,i=>i%3?16.7:70);assert.ok(a.done>0&&b.done>0,`left ${a.left} ${b.left}`);assert.ok(p.log.every(x=>x.ms===C.TURN_MS));const at=p.log.map(x=>x.at);assert.ok(at[1]-at[0]>600&&at[9]-at[8]<200,'sooner and sooner');});
await ok('steady 20 pictures a second is a calm phone (its own usual), 30 with a stray 60 ms one is not',async()=>{
 const p=page();p.c.control();const a=p.job('a',20);await p.play(6500,50);assert.ok(a.done>0&&a.done<C.HOLD_MS+20*50+200);
 const q=page();q.c.control();q.job('a',400);await q.play(6000,33.3);const k=q.log.length;await q.play(q.now+60,60);assert.equal(q.log.length,k);});
await ok('the island sleeps (map, settings): turns from a timer, not in the first seconds; hidden: none, and they go on when it is shown again',async()=>{
 const p=page();p.c.control();const a=p.job('a',30);await p.play(500);await p.run(C.HOLD_MS-10);assert.equal(p.log.length,0);await p.run(C.HOLD_MS+30*(C.AWAY_GAP_MS+4)+400);assert.ok(a.done>0,'left '+a.left);assert.ok(p.log.every(x=>x.ms===C.AWAY_MS));
 const q=page();q.c.control();const b=q.job('b',50);await q.play(4300);const k=q.log.length;assert.ok(k>0&&k<50);q.hidden=true;await q.run(60000);assert.equal(q.log.length,k,'hidden');q.hidden=false;await q.play(63000);assert.ok(b.done>0);});
await ok('before control: small pieces from a timer on the title; under the card one long turn per waiting picture; what is left over then waits its quiet seconds',async()=>{
 const p=page();const a=p.job('a',10);await p.run(300);assert.equal(p.log.length,0,'the title still prepares the island');p.c.title(true);await p.run(500);assert.ok(a.done>0&&p.log.every(x=>x.ms===C.TITLE_MS));for(let i=1;i<p.log.length;i++)assert.ok(p.log[i].at-p.log[i-1].at>=C.TITLE_GAP_MS,'the page may draw between');
 const b=p.job('b',40);p.c.title(false);p.log.length=0;await p.run(p.now+500);p.c.title(true);await p.run(p.now+500);assert.equal(p.log.length,0,'from the tap on the main thread belongs to the loading');for(let i=0;i<10;i++){p.c.card();await p.run(p.now+16.7);}assert.equal(p.log.length,10);assert.ok(p.log.every(x=>x.ms===C.CARD_MS));
 p.c.control();p.log.length=0;await p.play(p.now+C.HOLD_MS-40);assert.equal(p.log.length,0);assert.equal(b.left,30);await p.play(p.now+1500);assert.ok(b.done>0);});
await ok('while the title still prepares the island only the jobs of the first picture take turns (the sea); the others when it is at rest, nobody after the tap',async()=>{
 const p=page();p.c.title(true,0);const s=p.job('sea',400,{rank:0}),r=p.job('roofs',5,{rank:1}),t=p.job('train',5);await p.run(400);assert.ok(s.left<390,'the sea waits for the card');assert.deepEqual([r.left,t.left],[5,5]);assert.ok(p.log.every(x=>x.name==='sea'&&x.ms===C.TITLE_MS));
 const q=page();q.c.title(true,0);const u=q.job('train',5);await q.run(400);assert.equal(u.left,5);q.c.title(true);await q.run(q.now+400);assert.ok(u.done>0,'at rest: everybody');
 p.c.title(false);p.log.length=0;await p.run(p.now+400);p.c.title(true);await p.run(p.now+400);assert.equal(p.log.length,0,'tapped');p.c.card();await p.run(p.now+16);assert.deepEqual(p.log.map(x=>x.name),['sea']);
 const e=page();e.job('train',5);const w=e.job('sea',2,{rank:0});e.c.title(false);for(let i=0;i<5;i++){e.c.card(0);await e.run(e.now+16);}assert.ok(w.done>0);assert.ok(e.log.length===2&&e.log.every(x=>x.name==='sea'&&x.ms===C.CARD_MS),'the island is drawn behind the card: only what the first picture shows');assert.ok(C.CARD_SEA_MS>=200&&C.CARD_SEA_MS<=500,'most of the time for the work, not for pictures nobody sees');
 {const h=page(),t5=h.job('train',5),w=h.job('sea',30,{rank:0});h.c.title(false);h.c.card(0,C.CARD_SEA_MS);await h.run(h.now+60);/* one behind the other: nobody waits for a timer of 12 ms in between */assert.ok(w.done>=0&&h.log.every(x=>x.name==='sea'&&x.ms===C.CARD_SEA_MS),'the card waits for the sea only: its turns run on, no picture comes at all (a driver that stands still)');assert.equal(t5.done,-1);
  const late=h.job('sea',3,{rank:0});await h.run(h.now+100);assert.ok(late.done>=0,'also a part that is asked for later');h.c.card(0);const more=h.job('sea',9,{rank:0});await h.run(h.now+400);assert.equal(more.left,9,'a usual picture again: no turn without one');h.c.card(0);await h.run(h.now+400);assert.equal(more.left,8,'and one in each');h.c.reset();}
 {const h=page(),w=h.job('sea',9,{rank:0});h.c.card(0,C.CARD_SEA_MS);h.hidden=true;await h.run(h.now+5000);assert.ok(w.left>=8,'a hidden page: nothing');h.c.reset();}
 {const h=page(),w=h.job('sea',500,{rank:0,now:()=>C.TURN_MS});h.c.card(0,C.CARD_SEA_MS);await h.run(h.now+50);const k=h.log.length;assert.ok(k>1);h.c.control();await h.play(h.now+200);assert.ok(h.log.slice(k+1).every(x=>x.ms===C.TURN_MS),'control: short turns again');h.c.reset();}e.c.card();await e.run(e.now+16);assert.equal(e.log.at(-1).name,'train');p.c.reset();await p.run(p.now+50);});
await ok('the island goes during a job: every waiting job is told (-1), also one whose turn was on its way; the next island begins quiet',async()=>{
 const p=page();p.c.control();const a=p.job('a',500),b=p.job('b',500);await p.play(5000);p.c.frame(false);p.c.reset();await p.run(p.now+50);assert.ok(a.gone&&b.gone);assert.deepEqual([...p.c.waiting],[]);const k=p.log.length;
 const d=p.job('d',5);p.c.control();const t=p.now;await p.play(t+C.HOLD_MS-20);assert.equal(p.log.length,k);await p.play(t+C.HOLD_MS+400);assert.ok(d.done>0);});
await ok('a first draw waits until the driver has nothing left to compile and the others go on meanwhile; DRIVER_MS at most; needed now it goes at once; title, card and a sleeping island bear that nobody may have a turn',async()=>{
 const p=page();let links=1;p.c.driver(()=>links);p.c.control();const d=p.job('draw',2,{rank:1,draws:true}),o=p.job('other',4000,{rank:5});await p.play(5500);assert.ok(p.log.length>20&&p.log.every(x=>x.name==='other'),'the others go on');assert.equal(p.c.drawing,true);
 links=0;let k=p.log.length;await p.play(p.now+100);assert.equal(p.log[k].name,'draw');assert.equal(p.log[k+1].name,'draw');assert.ok(d.done>0);assert.equal(p.c.drawing,false);
 links=1;const e=p.job('late',1,{rank:1,draws:true}),t0=p.now;await p.play(t0+C.DRIVER_MS-60);assert.equal(e.done,-1,'still compiling');await p.play(t0+C.DRIVER_MS+200);assert.ok(e.done>0,'not for ever');
 const q=page();q.c.driver(()=>9);q.c.control();const f=q.job('door',2,{rank:1,draws:true,now:()=>30});await q.play(300);assert.ok(f.done>0&&q.log.every(x=>x.ms===30));
 const r=page();r.c.driver(()=>{throw new Error('lost');});r.c.control();const g=r.job('x',1,{draws:true});await r.play(4400);assert.ok(g.done>0,'a driver that cannot be asked counts as free');
 const s=page();s.c.driver(()=>1);const h=s.job('x',1,{draws:true});s.c.title(true);await s.run(400);s.c.title(false);for(let i=0;i<5;i++){s.c.card();await s.run(s.now+16);}assert.equal(s.log.length,0);s.c.control();await s.play(s.now+500);await s.run(s.now+C.HOLD_MS+400);assert.ok(h.done>0,'asleep');
 const u=page();u.c.driver(()=>1);u.c.control();u.job('only',1,{draws:true});await u.play(C.HOLD_MS+1200);assert.equal(u.log.length,0,'nobody else to go: the pictures go on');
 const v=page();let seen=true;v.c.driver(()=>0,()=>seen);assert.equal(v.c.drawing,true,'something in view waits');seen=false;assert.equal(v.c.drawing,false);v.c.rush=true;v.c.reset();assert.equal(v.c.rush,false);});
await ok('a failing `now` can wait; inTurns works a generator off within its milliseconds and stops when the island is gone',async()=>{
 const p=page();p.c.control();const a=p.job('a',3,{now(){throw new Error('gone');}});await p.play(4500);assert.ok(a.done>0);
 let i=0,given=0;const g={next(){i++;const t=performance.now();while(performance.now()-t<1);return {done:i>=12};}};assert.equal(await C.inTurns('g',g,{},{turn:async()=>{given++;return 3;}}),true);assert.equal(i,12);assert.ok(given>=3&&given<=6,'turns '+given);
 assert.equal(await C.inTurns('g',{next(){throw new Error('never');}},{},{turn:async()=>-1}),false);});
await ok('two pictures before the first turn ran (its timer came late): still one job at a time; a page hidden while its pictures still come (a window behind another): nothing',async()=>{
 const p=page();p.c.control();await p.play(5000);p.c.turn('a',{rank:1}).then(()=>p.log.push('a'));p.c.turn('b',{rank:2}).then(()=>p.log.push('b'));for(let i=0;i<4;i++)p.c.frame(false);assert.deepEqual(p.c.waiting,['b'],'b waits until a had its turn');await p.play(p.now+80);assert.deepEqual(p.log,['a','b']);
 p.hidden=true;p.c.turn('c').then(()=>p.log.push('c'));p.c.turn('d',{now:()=>9}).then(()=>p.log.push('d'));await p.play(p.now+3000);assert.equal(p.log.length,2,'hidden');p.hidden=false;await p.play(p.now+200);assert.equal(p.log.length,4);});
ended=true;console.log(`conductor: ${n} passed`);
})().catch(e=>{console.error(e);process.exit(1);});
