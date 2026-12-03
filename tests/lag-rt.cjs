#!/usr/bin/env node
// lag_rt (lag4, Dec 2 2026; _recovery-nov20/LAG4-DEC2.md): lib/graphics/rtSets.ts target-set manager (allocate ahead in idle time, a
// switch to an announced size allocates nothing, free after 60 s unused, memory per device class), Town's RatioGate, the wiring
// behind the switch (off = today's setSize path). Run: node tests/lag-rt.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const load=p=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,Math,Map,Set,Number,String});return m.exports;};
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const R=load('lib/graphics/rtSets.ts');
const LS=(()=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(read('lib/lagSwitches.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,require:()=>({strongIphonePage:()=>false}),URLSearchParams});return m.exports;})();
ok('lag_rt ships DARK in push 3 (Dec 3: phone check first): default off, lag_rt=1 on; lag_rt=0 and lag=0 off (today\'s path)',()=>{assert.equal(LS.lagOn('rt',''),false);assert.equal(LS.lagOn('rt','?lag_rt=1'),true);assert.equal(LS.lagOn('rt','?lag_rt=0'),false);assert.equal(LS.lagOn('rt','?lag=0'),false);});
const mk=()=>{const log=[];const S=new R.TargetSets(k=>{log.push('alloc '+k);return {k};},(s,k)=>log.push('free '+k));return {S,log};};

ok('sizes as three rounds them; bytes per set (colour + float depth + post = 12 B/px)',()=>{
 assert.deepEqual([...R.rtSize(375,812,2.5)],[938,2030]);assert.deepEqual([...R.rtSize(375,812,2)],[750,1624]);
 assert.equal(R.rtSetBytes(750,1624,true),750*1624*12);assert.equal(R.rtSetBytes(750,1624,false),750*1624*8);assert.equal(R.rtKey(3,4),'3x4');
});

ok('stand -> walk -> stop x10 with both sizes announced: allocations only in idle(), none in the draw path',()=>{
 const {S,log}=mk();const a=R.rtKey(938,2030),b=R.rtKey(750,1624);
 S.take(a,0);assert.equal(S.misses,1,'frame 0 allocates its own set (as today)');
 S.setWanted([a,b]);assert.equal(S.pending(),b);assert.equal(S.idle(10),'alloc');assert.equal(S.pending(),null);
 const before=log.length;let t=100;
 for(let i=0;i<10;i++){S.take(b,t+=33);S.take(b,t+=33);S.take(a,t+=33);S.take(a,t+=33);}
 assert.equal(log.length,before,'no alloc / free on any switch');assert.equal(S.misses,1);assert.equal(S.allocs,2);
});

ok('an unannounced size is allocated once on the draw path (today\'s cost) and counted',()=>{
 const {S}=mk();S.take('1x1',0);S.take('2x2',1);assert.equal(S.misses,2);S.take('2x2',2);assert.equal(S.misses,2);
});

ok('free: unwanted and undrawn for 60 s -> freed in idle; the last drawn and the wanted sets are kept',()=>{
 const {S,log}=mk();S.take('a',0);S.take('b',0);S.take('c',0);S.setWanted(['b']);/* last drawn = c */
 assert.equal(S.idle(59999),null);assert.equal(S.idle(60000),'free');assert.deepEqual(log.filter(x=>x.startsWith('free')),['free a']);
 assert.deepEqual([...S.keys()].sort(),['b','c']);
 S.setWanted([]);S.take('b',61000);/* last = b */assert.equal(S.idle(200000),'free');assert.deepEqual([...S.keys()],['b']);
});

ok('heat tier / step-up: never more than 2 sets; an unwanted set makes room in idle time; the switch frame allocates nothing',()=>{
 const {S,log}=mk();let peak=0;const tick=t=>{S.idle(t);peak=Math.max(peak,S.size);};
 // before the step-up: 2.0 standing / 1.75 moving
 S.take('s20',0);S.setWanted(['s20','s175']);tick(1);S.take('s175',2);S.take('s20',3);
 // step-up: 2.5 / 2.0 wanted; 1.75 (unwanted, not last) is freed first, then 2.5 is made; then the switch to 2.5 allocates nothing
 S.setWanted(['s25','s20']);assert.equal(S.idle(4),'free');assert.equal(S.idle(5),'alloc');const n=log.length;S.take('s25',6);S.take('s20',7);S.take('s25',8);assert.equal(log.length,n);
 // a heat step down to 2.0 / 1.75 while standing at 2.5: 2.0 exists (switch at once), 2.5 then makes room for 1.75
 S.setWanted(['s20','s175']);S.take('s20',9);tick(10);tick(11);assert.deepEqual([...S.keys()].sort(),['s175','s20']);
 assert.ok(peak<=2,'peak '+peak);assert.equal(S.misses,1,'only frame 0');
 // the 60 s rule still frees a lone unwanted set
 S.setWanted(['s20']);S.take('s20',12);assert.equal(S.idle(60000),null);assert.equal(S.idle(60011),'free');assert.deepEqual([...S.keys()],['s20']);
});

ok('RatioGate: waits until ready (one frame), applies at once when ready, gives up after 400 ms',()=>{
 const g=new R.RatioGate();let ready=false;
 assert.equal(g.next(2,0,()=>ready),0);assert.equal(g.next(0,33,()=>ready),0);ready=true;assert.equal(g.next(0,66,()=>ready),2);assert.equal(g.next(0,99,()=>ready),0);
 assert.equal(g.next(2.5,100,()=>true),2.5,'ready = same frame');
 assert.equal(g.next(1.5,200,()=>false),0);assert.equal(g.next(0,599,()=>false),0);assert.equal(g.next(0,600,()=>false),1.5,'400 ms cap');
 assert.equal(g.next(2,700,()=>false),0);assert.equal(g.next(2.5,710,()=>false),0);assert.equal(g.pending,2.5,'the latest request wins');
});

ok('memory per device class (extra over today = the second set; post on in aa=auto)',()=>{
 const rows=[['XS',375,812,2.5,2],['13 Pro Max',428,926,2.5,2],['15 Plus',430,932,2.5,2],['17 Pro Max',440,956,3,2.5]];
 const out={};for(const [n,w,h,s,m] of rows){const [a,b]=R.rtSize(w,h,s),[c,d]=R.rtSize(w,h,m);out[n]={today:R.rtSetBytes(a,b,true),extra:R.rtSetBytes(c,d,true)};}
 assert.ok(out.XS.extra<=16*1024*1024,'XS <= +16 MB');console.log('     '+JSON.stringify(Object.fromEntries(Object.entries(out).map(([k,v])=>[k,(v.extra/1048576).toFixed(1)+' MiB extra'])))) ;
});

ok('wiring: comicLook uses the sets only behind lagOn(\'rt\'); off keeps today\'s setSize path; Town gates the switch behind rtOn',()=>{
 const c=read('lib/graphics/comicLook.ts'),t=read('components/Town.tsx'),l=read('lib/lagSwitches.ts');
 assert.match(c,/const rt=lagOn\('rt'\)\?new TargetSets/);assert.match(c,/if\(rt\)\{rtRender\(scene,camera,cam,w,h\);return;\}/);
 assert.match(c,/else if\(targetNo\.width!==w\|\|targetNo\.height!==h\)targetNo\.setSize\(w,h\);/,'off path unchanged');
 assert.match(t,/const rtOn=lagOn\('rt'\)&&comicOn\(\)/);assert.match(t,/else if\(resolution\)\{renderer\.setPixelRatio\(resolution\);/);
 assert.match(l,/'rt'/);
});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('all ok');
