// Load-progress beacon (lib/loadBeacon.ts, Nov 30 2026 diagnostic). Run: node tests/load-beacon.cjs
// Steps are kept in call order from the first START step, capped (head + latest tail), stop after alive:30s, never throw.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript');
const load=f=>{const m={exports:{}};const code=ts.transpileModule(fs.readFileSync(path.join(base,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 new Function('exports','module','require',code)(m.exports,m,x=>x==='./loadProgress'?load('lib/loadProgress.ts'):req(x));return m.exports;};/* fl_fill: loadBeacon feeds lib/loadProgress.ts */
const B=load('lib/loadBeacon.ts');let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok   '+name);};
const mem=()=>{const d=new Map();return {d,getItem:k=>d.has(k)?d.get(k):null,setItem:(k,v)=>d.set(k,String(v))};};

ok('steps before a start step are ignored; order and times kept',()=>{B.beaconResetForTest();const s=mem();
 B.beacon('prefetch:start',900,s,'b1');assert.equal(s.d.size,0);
 B.beacon('play',1000,s,'b1');B.beacon('warm:start',1010,s,'b1');B.beacon('w:begin',1250,s,'b1');B.beacon('w:roads',1500,s,'b1');
 const r=B.readBeacon(s);assert.equal(r.b,'b1');assert.equal(r.t0,1000);assert.equal(r.n,4);
 assert.deepEqual(r.steps,[['play',0],['warm:start',10],['w:begin',250],['w:roads',500]]);});
ok('names are cut to 32 chars',()=>{B.beaconResetForTest();const s=mem();B.beacon('play',0,s);B.beacon('x'.repeat(40),5,s);
 assert.equal(B.readBeacon(s).steps[1][0].length,32);});
ok('cap: at most BEACON_CAP entries (1200 since prebuilt-4: a pre-built load writes ~400), the first BEACON_HEAD and the latest tail kept, total counted',()=>{B.beaconResetForTest();const s=mem();const N=B.BEACON_CAP+200;
 B.beacon('play',0,s);for(let i=1;i<N;i++)B.beacon('s'+i,i,s);const r=B.readBeacon(s);
 assert.equal(r.steps.length,B.BEACON_CAP);assert.equal(r.n,N);assert.equal(r.steps[0][0],'play');assert.equal(r.steps[B.BEACON_HEAD-1][0],'s'+(B.BEACON_HEAD-1));
 assert.equal(r.steps.at(-1)[0],'s'+(N-1));assert.equal(r.steps.at(-2)[0],'s'+(N-2));
 for(let i=1;i<r.steps.length;i++)assert.ok(r.steps[i][1]>r.steps[i-1][1]);});
ok('rc-lag2: game:cap / game:fallback are kept after the 30 s marks (other game: lines are not)',()=>{B.beaconResetForTest();const s=mem();B.beacon('play',0,s);B.beacon('alive:30s',30000,s);B.beacon('game:enter snake 0',40000,s);B.beacon('game:cap 6',50000,s);B.beacon('game:fallback snake load',60000,s);const r=JSON.parse(s.getItem(B.BEACON_KEY));const n=r.steps.map(x=>x[0]);assert(n.includes('game:cap 6'));assert(n.some(x=>x.startsWith('game:fallback')));assert(!n.includes('game:enter snake 0'));});
ok('rc-lag3: nb: lines (lag_noblock skip / wait / block) are kept after the 30 s marks',()=>{B.beaconResetForTest();const s=mem();B.beacon('play',0,s);B.beacon('alive:30s',30000,s);B.beacon('nb:skip 4 312',90000,s);B.beacon('nb:block ocean essential',95000,s);B.beacon('vs:fallback unstable',97000,s);B.beacon('late',99000,s);
 assert.deepEqual(B.readBeacon(s).steps.map(x=>x[0]).slice(-3),['nb:skip 4 312','nb:block ocean essential','vs:fallback unstable']);/* + vsync2's vs: lines (rate re-measures / fallbacks can come minutes in; capped by frameCap.ts) */});
ok('Dec 5: fps60: and cw: lines (switches on only) are kept after the 30 s marks; other late lines still are not',()=>{B.beaconResetForTest();const s=mem();B.beacon('play',0,s);B.beacon('alive:30s',30000,s);B.beacon('fps60:on p95 9.1',84000,s);B.beacon('fps60:sw 60 30 area 34',90000,s);B.beacon('cw:waves 1 files 80 idle 2ms',95000,s);B.beacon('fps60x',96000,s);B.beacon('late',99000,s);
 assert.deepEqual(B.readBeacon(s).steps.map(x=>x[0]).slice(-3),['fps60:on p95 9.1','fps60:sw 60 30 area 34','cw:waves 1 files 80 idle 2ms']);});
ok('rc-23: rs: lines keep the roomtex suffix past 32 chars (u<px> j<strips>)',()=>{B.beaconResetForTest();const s=mem();B.beacon('play',0,s);B.beacon('rs:31 1027 2.5 17 17 c17 u262144 j10',5000,s);
 assert.deepEqual(B.readBeacon(s).steps.map(x=>x[0]).slice(-1),['rs:31 1027 2.5 17 17 c17 u262144 j10']);});
ok('Dec 6: tabpx: lines (tablets: lag_tabpx ON by default since Dec 6 2026; a rotation re-sends one) are kept after the 30 s marks',()=>{B.beaconResetForTest();const s=mem();B.beacon('play',0,s);B.beacon('alive:30s',30000,s);B.beacon('tabpx:1.125 1 1.22 820x1180',60000,s);B.beacon('late',99000,s);
 assert.deepEqual(B.readBeacon(s).steps.map(x=>x[0]).slice(-1),['tabpx:1.125 1 1.22 820x1180']);});
ok('xs-nostepup (Dec 6 2026): the px:nostepup line (the step-up moment, 20 s+ of calm play) is kept after the 30 s marks',()=>{B.beaconResetForTest();const s=mem();B.beacon('play',0,s);B.beacon('alive:30s',30000,s);B.beacon('px:nostepup',41000,s);B.beacon('late',99000,s);
 assert.deepEqual(B.readBeacon(s).steps.map(x=>x[0]).slice(-1),['px:nostepup']);});
ok('recording stops after alive:30s',()=>{B.beaconResetForTest();const s=mem();B.beacon('play',0,s);B.beacon('alive:30s',30000,s);B.beacon('late',40000,s);
 assert.equal(B.readBeacon(s).steps.at(-1)[0],'alive:30s');});
ok('never throws when storage throws or is missing',()=>{B.beaconResetForTest();const bad={getItem(){throw new Error('x');},setItem(){throw new Error('QuotaExceeded');}};
 assert.doesNotThrow(()=>{B.beacon('play',0,bad);B.beacon('w:begin',1,bad);B.beacon('play',2,null);});
 assert.equal(B.readBeacon(bad),null);assert.equal(B.readBeacon(null),null);assert.equal(B.readBeacon({getItem:()=>'{bad json',setItem(){}}),null);});
ok('text: build, count and the last 24 steps in two columns (newest at the bottom right)',()=>{B.beaconResetForTest();const s=mem();B.beacon('play',0,s,'bX');for(let i=1;i<40;i++)B.beacon('s'+i,i*100,s,'bX');
 const t=B.beaconText(B.readBeacon(s)).split('\n');assert.match(t[0],/bX .* 40 steps/);assert.equal(t.length,20);/* + the first 6 steps pinned + a gap line (pb: lines are pinned too) */assert.match(t[1],/0\.00s play$/);assert.equal(t[7].trim(),'⋯');assert.match(t.at(-1),/2\.70s s27 +\| +3\.90s s39$/);assert.match(t[8],/1\.60s s16 +\| +2\.80s s28$/);
 B.beaconResetForTest();const s2=mem();B.beacon('play',0,s2,'bY');for(let i=1;i<5;i++)B.beacon('q'+i,i*100,s2,'bY');const t2=B.beaconText(B.readBeacon(s2)).split('\n');assert.equal(t2.length,4);assert.match(t2.at(-1),/0\.40s q4$/);
 assert.equal(B.beaconText(null),'load beacon: none');});
ok('load diag labels (lib/graphics/loadDiag.ts)',()=>{const m={exports:{}};new Function('exports','module','require',ts.transpileModule(fs.readFileSync(path.join(base,'lib/graphics/loadDiag.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m.exports,m,x=>x==='../loadBeacon'?B:req(x));const D=m.exports;
 assert.equal(D.drawLabel({name:'chunk-3',type:'Mesh'},{type:'MeshLambertMaterial'}),'g:chunk-3');assert.equal(D.drawLabel({name:'',type:'Mesh'},{name:'',type:'ShaderMaterial'}),'g:ShaderMaterial');
 assert.equal(D.texLabel('texStorage2D',[3553,10,0x8058,1024,512]),'tex:1024x512 8058');assert.equal(D.texLabel('texImage2D',[3553,0,0x1908,0x1908,0x1401,{width:64,height:32}]),'tex:64x32 1908');
 assert.equal(D.texLabel('texImage2D',[3553,0,0x1908,8,4,0,0x1908,0x1401,null]),'tex:8x4 1908');});
ok('the key is never synced (lib/saves/snapshot.ts NEVER_KEYS)',()=>{assert.ok(fs.readFileSync(path.join(base,'lib/saves/snapshot.ts'),'utf8').includes(`'${B.BEACON_KEY}'`));});
ok('pb-settle: settle / gcnudge / lean / late parser, one-shot settle, pinned lines, alive+ series',()=>{
 const m={exports:{}};const code=ts.transpileModule(fs.readFileSync(path.join(base,'lib/graphics/settle.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 new Function('exports','module','require',code)(m.exports,m,x=>x==='../loadBeacon'?B:req(x));const S=m.exports;
 assert.deepEqual(S.parseSettle('?prebuilt=1&settle=8'),{sec:8,nudge:false,lean:false,late:false});assert.deepEqual(S.parseSettle('?settle=99&gcnudge=1&lean=1&late=1'),{sec:60,nudge:true,lean:true,late:true});
 assert.deepEqual(S.parseSettle('?settle=x'),{sec:0,nudge:false,lean:false,late:false});
 let started=0;S.settleResetForTest();assert.equal(S.frameSettle(()=>{},()=>started++,''),false);assert.equal(started,1);assert.equal(S.frameSettle(()=>{},()=>started++,'?settle=5'),false);assert.equal(started,1);// decided once per page
 B.beaconResetForTest();const st=mem();const realBeacon=B.beacon;const g=globalThis.setTimeout;const timers=[];globalThis.setTimeout=(f,ms)=>{timers.push([f,ms]);return 0;};
 const lsDesc=Object.getOwnPropertyDescriptor(globalThis,'localStorage');Object.defineProperty(globalThis,'localStorage',{configurable:true,value:st});
 let resumed=0;try{B.beacon('play');S.settleResetForTest();assert.equal(S.frameSettle(()=>resumed++,()=>started++,'?settle=3&gcnudge=1'),true);assert.equal(started,2);assert.equal(S.frameSettle(()=>resumed++,undefined,'?settle=3'),true);
  for(let i=0;i<40&&timers.some(t=>t[1]!==3000);i++){const k=timers.findIndex(t=>t[1]!==3000);const [f]=timers.splice(k,1)[0];f();}
  const end=timers.find(t=>t[1]===3000);assert.ok(end);end[0]();
  B.startAlivePlus();B.startAlivePlus();const plus=timers.filter(t=>t[1]>=2000&&t[1]<=30000&&t[1]!==3000);assert.equal(plus.length,15);for(const [f] of plus)f();
 }finally{globalThis.setTimeout=g;if(lsDesc)Object.defineProperty(globalThis,'localStorage',lsDesc);else delete globalThis.localStorage;}
 assert.equal(resumed,1);assert.equal(S.frameSettle(()=>resumed++,undefined,'?settle=3'),false);
 const names=B.readBeacon(st).steps.map(x=>x[0]);assert.deepEqual(names.slice(0,4),['play','settle:start 3s nudge','gcnudge:done','settle:end']);assert.equal(names.at(-1),'alive+30');
 const r={b:'x',t0:0,n:60,steps:[['play',0],['settle:start 3s',1],['gcnudge:done',2],['settle:end',3],...Array.from({length:50},(_,i)=>['s'+i,10+i])]};r.steps.splice(1,0,['a',0],['b',0],['c',0],['d',0],['e',0]);
 const txt=B.beaconText(r);for(const l of ['settle:start','gcnudge:done','settle:end'])assert.ok(txt.includes(l),l);
 B.beaconResetForTest();S.settleResetForTest();});
console.log(`\n${n} load-beacon checks passed`);
