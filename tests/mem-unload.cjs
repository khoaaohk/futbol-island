// mem_unload (lib/memUnload.ts, MEM-UNLOAD-DEC2.md): the game page gives its memory back when it goes. Run: node tests/mem-unload.cjs
// Order: the page's pagehide listeners (saves) -> island teardown (loop stop + disposers + dispose + forceContextLoss) -> lose every other
// WebGL context -> extras (title warm); idempotent; a tab switch / background freeze tears nothing down; a persisted restore re-enters.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript');
const load=(f,g={})=>{const m={exports:{}};const code=ts.transpileModule(fs.readFileSync(path.join(base,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const saved={};for(const k of Object.keys(g)){saved[k]=globalThis[k];globalThis[k]=g[k];}
 const rq=id=>id.startsWith('.')?load(path.join(path.dirname(f),id)+'.ts'):req(id);
 try{new Function('exports','module','require',code)(m.exports,m,rq);}finally{for(const k of Object.keys(g))globalThis[k]=saved[k];}return m.exports;};
const r=f=>fs.readFileSync(path.join(base,f),'utf8');let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok   '+name);};
const store=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),m};};
const M=load('lib/memUnload.ts');
globalThis.window={location:{search:'?mem_unload=1'}};/* opt-in since Dec 3: the tests below run with it on */
const ctx=log=>({lost:false,isContextLost(){return this.lost;},getExtension(n){return n==='WEBGL_lose_context'?{loseContext:()=>{this.lost=true;log.push('lose');}}:null;}});
ok('switch: opt-in (mem_unload=1); off by default, =0, mem=0',()=>{const w=globalThis.window;delete globalThis.window;try{assert.equal(M.memUnloadOn(''),false);assert.equal(M.memUnloadOn('?mem_unload=0'),false);assert.equal(M.memUnloadOn('?mem_unload=1&mem=0'),false);assert.equal(M.memUnloadOn('?mem_unload=1'),true);}finally{globalThis.window=w;}});
ok('order: pagehide only arms (save listeners run first); the hidden visibilitychange runs teardown -> contexts (mu_lose) -> extras; idempotent',()=>{
 M.resetMemUnloadForTests(true);const log=[];const once=M.registerIslandTeardown(()=>log.push('teardown'));const c=ctx(log);M._contextsForTests.push({deref:()=>c});M.onUnload(()=>log.push('extra'));
 M.unloadHandlers.pagehide(false);log.push('save-listener');assert.deepEqual(log,['save-listener'],'nothing torn down inside pagehide');
 M.unloadHandlers.visibility(true);assert.deepEqual(log,['save-listener','teardown','lose','extra']);assert.deepEqual([...M.unloadTrace()],['armed','teardown','contexts','extra','done']);
 M.unloadHandlers.visibility(true);M.unloadHandlers.freeze();M.unloadNow();once();assert.equal(log.filter(x=>x==='teardown').length,1,'teardown once (React cleanup after it is a no-op)');});
ok('a tab switch (hidden with no pagehide) or a background freeze tears nothing down',()=>{
 M.resetMemUnloadForTests();const log=[];M.registerIslandTeardown(()=>log.push('teardown'));M.unloadHandlers.visibility(true);M.unloadHandlers.freeze();M.unloadHandlers.visibility(false);
 assert.deepEqual(log,[]);assert.equal(M.unloadDone(),false);});
ok('freeze after pagehide (Chrome cache entry) and pagehide of an already hidden page tear down',()=>{
 M.resetMemUnloadForTests();let k=0;M.registerIslandTeardown(()=>k++);M.unloadHandlers.pagehide(false);M.unloadHandlers.freeze();assert.equal(k,1);
 M.resetMemUnloadForTests();k=0;M.registerIslandTeardown(()=>k++);M.unloadHandlers.pagehide(true);assert.equal(k,1);});
ok('persisted restore after an unload re-enters (reload); a restore with nothing torn down does not',()=>{
 M.resetMemUnloadForTests();let reloads=0;M.registerIslandTeardown(()=>{});M.unloadHandlers.pagehide(false);M.unloadHandlers.visibility(true);
 assert.equal(M.unloadHandlers.pageshow(false,()=>reloads++),false);assert.equal(M.unloadHandlers.pageshow(true,()=>reloads++),true);assert.equal(reloads,1);
 M.resetMemUnloadForTests();assert.equal(M.unloadHandlers.pageshow(true,()=>reloads++),false);assert.equal(reloads,1);});
ok('default: no context is lost on unload (WebKit keeps a lost context\'s GPU memory); the unload-only teardown is used, once',()=>{
 M.resetMemUnloadForTests();const log=[];const once=M.registerIslandTeardown(()=>log.push('full'),()=>log.push('unload'));const c=ctx(log);M._contextsForTests.push({deref:()=>c});
 M.unloadHandlers.pagehide(false);M.unloadHandlers.visibility(true);once();assert.deepEqual(log,['unload']);assert.equal(c.lost,false);});
ok('a throwing teardown still loses the contexts (mu_lose); React cleanup before pagehide = nothing left to tear down',()=>{
 M.resetMemUnloadForTests(true);const log=[];M.registerIslandTeardown(()=>{throw new Error('half built');});const c=ctx(log);M._contextsForTests.push({deref:()=>c});M.unloadNow();assert.deepEqual(log,['lose']);
 M.resetMemUnloadForTests();let k=0;const once=M.registerIslandTeardown(()=>k++);once();M.unloadNow();assert.equal(k,1);});
ok('loseAllContexts skips collected / already lost contexts',()=>{const log=[];const a=ctx(log),b=ctx(log);b.lost=true;assert.equal(M.loseAllContexts([{deref:()=>a},{deref:()=>b},{deref:()=>undefined}]),1);assert.deepEqual(log,['lose']);});
ok('second-load mark: written on unload, wait only within the window, read once (default wait 0: measured no gain)',()=>{
 M.resetMemUnloadForTests();const s=store();M.unloadNow(1000,s);assert.equal(s.getItem(M.UNLOAD_AT_KEY),'1000');assert.equal(M.SECOND_LOAD_WAIT_MS,0);
 assert.equal(M.secondLoadWaitMs(1000+M.SECOND_LOAD_WINDOW_MS-1,s,'?mem_unload=1&mu_wait=700'),700);assert.equal(M.secondLoadWaitMs(1001,s),0,'read once');
 s.setItem(M.UNLOAD_AT_KEY,'1000');assert.equal(M.secondLoadWaitMs(1000+M.SECOND_LOAD_WINDOW_MS,s),0);assert.equal(M.secondLoadWaitMs(5,store()),0);});
ok('second-load wait: mu_wait override (ms, 0 = none), off with mem_unload=0; wired before the game chunk import',()=>{
 const s=store();s.setItem(M.UNLOAD_AT_KEY,'1000');assert.equal(M.secondLoadWaitMs(2000,s,'?mem_unload=1&mu_wait=0'),0);s.setItem(M.UNLOAD_AT_KEY,'1000');assert.equal(M.secondLoadWaitMs(2000,s,'?mem_unload=1&mu_wait=4000'),4000);
 s.setItem(M.UNLOAD_AT_KEY,'1000');assert.equal(M.secondLoadWaitMs(2000,s,'?mem_unload=0'),0);
 const g=r('components/root/gameLoader.ts');assert.match(g,/const gate=secondLoadGate\(\);/);assert.match(g,/:gate;/);});
ok('nothing here writes a crash / load mark (a pagehide is not a crash)',()=>{const src=r('lib/memUnload.ts');for(const k of ['fi2-crash','fi2-loading','fi2-ld2','fi2-died','CRASH_KEY','LOAD_KEY','localStorage'])assert.ok(!src.includes(k),k);});
ok('wiring pins: Town returns its teardown through registerIslandTeardown (unmount: same steps as before; page going: no forceContextLoss); title warm on unload; COOP on /play',()=>{
 const t=r('components/Town.tsx');assert.match(t,/return registerIslandTeardown\(\(\)=>\{disposers\.runAll\(\);disposeTownSceneResources\(scene\);renderer\.dispose\(\);renderer\.forceContextLoss\(\);renderer\.domElement\.remove\(\);\},\(\)=>\{disposers\.runAll\(\);disposeTownSceneResources\(scene\);renderer\.dispose\(\);/);
 const nc=r('next.config.mjs');assert.match(nc,/source: '\/play', \.\.\.\(COOP_PLAY_FOR_EVERYONE \? \{\} : \{ has: \[\{ type: 'query', key: 'mu_coop', value: '1' \}\] \}\), headers: \[\{ key: 'Cross-Origin-Opener-Policy', value: 'same-origin' \}\]/);assert.match(nc,/const COOP_PLAY_FOR_EVERYONE = false;/,'COOP is dark until a real iPhone ran it');assert.match(nc,/\.\.\.cacheStatic, \.\.\.playProcessHeaders\]/);assert.match(nc,/MEM_UNLOAD_COOP === '0' \? \[\]/);
 assert.match(r('components/root/islandPreload.ts'),/onUnload\(releaseIslandWarm\)/);});
console.log(`mem-unload: ${n} passed`);
