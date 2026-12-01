// Load-progress beacon (lib/loadBeacon.ts, Nov 30 2026 diagnostic). Run: node tests/load-beacon.cjs
// Steps are kept in call order from the first START step, capped (head + latest tail), stop after alive:30s, never throw.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript');
const load=f=>{const m={exports:{}};const code=ts.transpileModule(fs.readFileSync(path.join(base,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 new Function('exports','module','require',code)(m.exports,m,req);return m.exports;};
const B=load('lib/loadBeacon.ts');let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok   '+name);};
const mem=()=>{const d=new Map();return {d,getItem:k=>d.has(k)?d.get(k):null,setItem:(k,v)=>d.set(k,String(v))};};

ok('steps before a start step are ignored; order and times kept',()=>{B.beaconResetForTest();const s=mem();
 B.beacon('prefetch:start',900,s,'b1');assert.equal(s.d.size,0);
 B.beacon('play',1000,s,'b1');B.beacon('warm:start',1010,s,'b1');B.beacon('w:begin',1250,s,'b1');B.beacon('w:roads',1500,s,'b1');
 const r=B.readBeacon(s);assert.equal(r.b,'b1');assert.equal(r.t0,1000);assert.equal(r.n,4);
 assert.deepEqual(r.steps,[['play',0],['warm:start',10],['w:begin',250],['w:roads',500]]);});
ok('names are cut to 32 chars',()=>{B.beaconResetForTest();const s=mem();B.beacon('play',0,s);B.beacon('x'.repeat(40),5,s);
 assert.equal(B.readBeacon(s).steps[1][0].length,32);});
ok('cap: at most 400 entries, the first 150 and the latest tail kept, total counted',()=>{B.beaconResetForTest();const s=mem();
 B.beacon('play',0,s);for(let i=1;i<600;i++)B.beacon('s'+i,i,s);const r=B.readBeacon(s);
 assert.equal(r.steps.length,B.BEACON_CAP);assert.equal(r.n,600);assert.equal(r.steps[0][0],'play');assert.equal(r.steps[149][0],'s149');
 assert.equal(r.steps.at(-1)[0],'s599');assert.equal(r.steps.at(-2)[0],'s598');
 for(let i=1;i<r.steps.length;i++)assert.ok(r.steps[i][1]>r.steps[i-1][1]);});
ok('recording stops after alive:30s',()=>{B.beaconResetForTest();const s=mem();B.beacon('play',0,s);B.beacon('alive:30s',30000,s);B.beacon('late',40000,s);
 assert.equal(B.readBeacon(s).steps.at(-1)[0],'alive:30s');});
ok('never throws when storage throws or is missing',()=>{B.beaconResetForTest();const bad={getItem(){throw new Error('x');},setItem(){throw new Error('QuotaExceeded');}};
 assert.doesNotThrow(()=>{B.beacon('play',0,bad);B.beacon('w:begin',1,bad);B.beacon('play',2,null);});
 assert.equal(B.readBeacon(bad),null);assert.equal(B.readBeacon(null),null);assert.equal(B.readBeacon({getItem:()=>'{bad json',setItem(){}}),null);});
ok('text: build, count and the last 24 steps in two columns (newest at the bottom right)',()=>{B.beaconResetForTest();const s=mem();B.beacon('play',0,s,'bX');for(let i=1;i<40;i++)B.beacon('s'+i,i*100,s,'bX');
 const t=B.beaconText(B.readBeacon(s)).split('\n');assert.match(t[0],/bX .* 40 steps/);assert.equal(t.length,20);/* + the first 6 steps pinned + a gap line (pb: lines are pinned too) */assert.match(t[1],/0\.00s play$/);assert.equal(t[7].trim(),'⋯');assert.match(t.at(-1),/2\.70s s27 +\| +3\.90s s39$/);assert.match(t[8],/1\.60s s16 +\| +2\.80s s28$/);
 B.beaconResetForTest();const s2=mem();B.beacon('play',0,s2,'bY');for(let i=1;i<5;i++)B.beacon('q'+i,i*100,s2,'bY');const t2=B.beaconText(B.readBeacon(s2)).split('\n');assert.equal(t2.length,4);assert.match(t2.at(-1),/0\.40s q4$/);
 assert.equal(B.beaconText(null),'load beacon: none');});
ok('the key is never synced (lib/saves/snapshot.ts NEVER_KEYS)',()=>{assert.ok(fs.readFileSync(path.join(base,'lib/saves/snapshot.ts'),'utf8').includes(`'${B.BEACON_KEY}'`));});
console.log(`\n${n} load-beacon checks passed`);
