// mem_calm admission queue (lib/calmQueue.ts). Run: node tests/calm-queue.cjs
// Order (rank, then admission), one job at a time with an idle gap between, nothing before the quiet window ends, a promise holds the
// queue, everything admitted runs, cancels and dispose, the switch (off = each job on its own timer), and the Town wiring.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript');
const load=f=>{const m={exports:{}};const code=ts.transpileModule(fs.readFileSync(path.join(base,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;new Function('exports','module','require',code)(m.exports,m,id=>id.startsWith('.')?load(path.join(path.dirname(f),id)+'.ts'):req(id));return m.exports;};
const Q=load('lib/calmQueue.ts'),S=load('lib/memSwitches.ts');let n=0;const ok=async(name,fn)=>{await fn();n++;console.log('ok   '+name);};
// A manual clock: timers and idle gaps run only when advanced.
function clock(){let now=0;const timers=[];const gaps=[];
 return {timers,gaps,get now(){return now;},
  setTimer:(fn,ms)=>{const t={at:now+ms,fn,dead:false};timers.push(t);return t;},clearTimer:t=>{if(t)t.dead=true;},
  gap:fn=>{const g={fn,dead:false};gaps.push(g);return ()=>{g.dead=true;};},
  async advance(ms){const end=now+ms;for(;;){const due=timers.filter(t=>!t.dead&&t.at<=end).sort((a,b)=>a.at-b.at)[0];if(!due)break;now=due.at;due.dead=true;due.fn();await Promise.resolve();}now=end;},
  async idle(){const g=gaps.shift();if(g&&!g.dead)g.fn();await Promise.resolve();await Promise.resolve();return !!g;}};}
const make=(calm,c,extra={})=>{const log=[];const q=Q.createCalmQueue({calm,beacon:s=>log.push(s),gap:c.gap,setTimer:c.setTimer,clearTimer:c.clearTimer,quietMs:10000,...extra});return {q,log};};
(async()=>{
await ok('calm: nothing before the quiet window; then rank order, admission order within a rank, one at a time',async()=>{
 const c=clock(),{q,log}=make(true,c),ran=[];
 q.admit('stepup',0,()=>{ran.push('stepup');},9);q.admit('train',5000,()=>{ran.push('train');});q.admit('splash',6000,()=>{ran.push('splash');});
 q.open();await c.advance(9999);assert.deepEqual(ran,[]);assert.deepEqual(log,['calm:quiet']);
 await c.advance(1);assert.deepEqual(ran,['train'],'first job at the window end');
 q.admit('late',0,()=>{ran.push('late');});
 assert.equal(c.gaps.length,1,'an idle gap before the next');await c.idle();assert.deepEqual(ran,['train','splash']);
 await c.idle();assert.deepEqual(ran,['train','splash','late'],'rank 0 admitted late still runs before rank 9');
 await c.idle();assert.deepEqual(ran,['train','splash','late','stepup']);
 assert.equal(await c.idle(),true);assert.equal(c.gaps.length,0,'drained');
 assert.deepEqual(log,['calm:quiet','calm:admit','s:train','e:train','s:splash','e:splash','s:late','e:late','s:stepup','e:stepup']);
 q.admit('after',0,()=>{ran.push('after');});assert.deepEqual(ran.slice(-1),['after'],'a job admitted after the drain runs at once');});
await ok('calm: a promise holds the queue until it settles (or JOB_WAIT_MS); before() runs ahead of each job; a throw never stops it',async()=>{
 const c=clock(),before=[],{q,log}=make(true,c,{before:n=>before.push(n)}),ran=[];let res;
 q.admit('a',0,()=>new Promise(r=>{res=r;ran.push('a');}));q.admit('b',0,()=>{ran.push('b');throw new Error('x');});q.admit('c',0,()=>new Promise(()=>{ran.push('c');}));q.admit('d',0,()=>{ran.push('d');});
 q.open();await c.advance(10000);assert.deepEqual(ran,['a']);assert.equal(c.gaps.length,0,'waiting for a');
 res();await Promise.resolve();await Promise.resolve();assert.ok(log.includes('e:a'));await c.idle();assert.deepEqual(ran,['a','b']);
 await c.idle();assert.deepEqual(ran,['a','b','c']);assert.equal(c.gaps.length,0,'c never settles');
 await c.advance(Q.JOB_WAIT_MS);assert.ok(log.includes('e:c'),'given up after JOB_WAIT_MS');await c.idle();assert.deepEqual(ran,['a','b','c','d']);
 assert.deepEqual(before,['a','b','c','d']);assert.deepEqual(q.log.map(r=>r.name),['a','b','c','d']);});
await ok('calm: cancel before start, dispose stops everything',async()=>{
 const c=clock(),{q}=make(true,c),ran=[];const cx=q.admit('x',0,()=>ran.push('x'));q.admit('y',0,()=>ran.push('y'));q.admit('z',0,()=>ran.push('z'));cx();
 q.open();await c.advance(10000);assert.deepEqual(ran,['y']);q.dispose();await c.idle();await c.advance(60000);assert.deepEqual(ran,['y']);
 q.admit('w',0,()=>ran.push('w'));await c.advance(60000);assert.deepEqual(ran,['y'],'no admission after dispose');});
await ok('switch off: each job on its own timer (delay from admission, no quiet window, no gap), still with beacons; cancel works',async()=>{
 const c=clock(),{q,log}=make(false,c),ran=[];q.admit('train',5000,()=>ran.push('train'));q.admit('splash',6000,()=>ran.push('splash'));const cs=q.admit('gone',1000,()=>ran.push('gone'));q.admit('step',0,()=>ran.push('step'),9);cs();
 q.open();await c.advance(0);assert.deepEqual(ran,['step']);await c.advance(5000);assert.deepEqual(ran,['step','train']);await c.advance(1000);assert.deepEqual(ran,['step','train','splash']);
 assert.equal(c.gaps.length,0);assert.ok(!log.includes('calm:quiet'));assert.deepEqual(log,['s:step','e:step','s:train','e:train','s:splash','e:splash']);});
await ok('mem_calm: a phone-default switch (=0 off, =1 on, mem=0 off); default quiet window 10 s',()=>{
 assert.equal(S.memPhoneOn('calm','?mem_calm=0'),false);assert.equal(S.memPhoneOn('calm','?mem_calm=1'),true);assert.equal(S.memPhoneOn('calm','?mem=0&mem_calm=1'),false);
 assert.equal(S.memPhoneOn('calm',''),false,'no window: not a phone');assert.equal(Q.QUIET_MS,10000);});
await ok('Town wiring: queue opened at game:interactive; jobs admitted; free:all passes behind calm',()=>{
 const t=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8');
 assert.match(t,/beacon\('game:interactive'\);markInteractive\(\);startAlivePlus\(\);calmQ\(\)\.open\(\);/);assert.match(t,/createCalmQueue\(\{calm:memPhoneOn\('calm'\)/);
 for(const j of ['train-warm','splash-warm','backdrop','stepup','guide','prefetch','public-world'])assert.match(t,new RegExp(`calmQ\\(\\)\\.admit\\('${j}'`),j);
 assert.match(t,/admit\('stepup',0,startStep,9\)/,'step-up last');assert.match(t,/free:all \$\{/);assert.match(t,/calmFrame\?\.\(true\)/);assert.match(t,/else calmFrame\?\.\(false\)/);
 assert.match(t,/\}else window\.setTimeout\(prep,8000\);/,'switch off: the 8 s backdrop timer as before');});
await ok('mem_links: linkKey (one object per program key) and the Town wiring (after the upload gate, before frame 0)',()=>{
 const t=fs.readFileSync(path.join(base,'lib/graphics/linkGate.ts'),'utf8').replace(/^import \* as T from 'three';/,'const T=null;');
 const m={exports:{}};new Function('exports','module','require',ts.transpileModule(t,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m.exports,m,req);const K=m.exports.linkKey;
 const a={uuid:'a'},b={uuid:'b'};assert.equal(K({},[a]),'m:a');assert.equal(K({isSkinnedMesh:true},[a]),'s:a');assert.equal(K({isInstancedMesh:true},[a,b]),'i:a,b');assert.equal(K({geometry:{morphAttributes:{position:[1]}}},[a]),'m+m:a');assert.equal(K({isPoints:true},[a]),'p:a');
 const town=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8');assert.match(town,/memPhoneOn\('links'\)\)\{try\{linkGate=createLinkGate\(/);assert.match(town,/if\(firstFrame&&\(flLinks\?linkGate\?\.pendingView\(\):linkGate\?\.pending\(\)\)&&!disposed\)\{frame=requestAnimationFrame\(animate\);if\(!document\.hidden&&!glGone\)linkGate\?\.step\(\);last=now;accumulator=0;return;\}/,'the first frames wait behind the fill while the gate links (fl_links: only the programs in view; the rest link after frame 0)');
 assert.equal(S.memPhoneOn('links','?mem_links=0'),false);assert.equal(S.memPhoneOn('links','?mem_links=1'),true);});
console.log(`calm-queue: ${n} passed`);
})().catch(e=>{console.error(e);process.exit(1);});
