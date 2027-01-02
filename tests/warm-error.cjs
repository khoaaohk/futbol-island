#!/usr/bin/env node
'use strict';
// SPEED-1 (Dec 29 2026): the silent first visit (1 of 96: no signal, one 11 s stop, 40 s in all). Every way the island's preparation behind
// the title can end without an island now says `warm:error <why>`, and none of them ends it at the first error:
//  1. the signal: name + words, no address, short;
//  2. components/root/gameLoader.ts: a file of the game's code that does not come is asked for again (after RETRY_MS, or when the line is back);
//  3. … and its order: the line is measured, then the island's shape is chosen, then its files start, then the code runs;
//  4. components/root/islandPreload.ts: a step that throws, a wait that fails, no code at all;
//  5. lib/town/islandWarm.ts: an error in the build = once more, in slices.
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),assert=require('node:assert/strict');
const base=path.resolve(__dirname,'..'),src=f=>fs.readFileSync(path.join(base,f),'utf8');
const js=f=>ts.transpileModule(src(f),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
let n=0;const ok=async(name,fn)=>{await fn();n++;console.log('ok   '+name);};
const run=(f,map,globals={})=>{const m={exports:{}},g={performance:{mark(){},now:()=>Date.now(),getEntriesByType:()=>[]},...globals};
 new Function('exports','module','require',...Object.keys(g),js(f))(m.exports,m,id=>{if(id in map){const x=map[id];return typeof x==='function'?x():x;}throw new Error('import '+id+' in '+f);},...Object.values(g));return m.exports;};
const tick=async(k=20)=>{for(let i=0;i<k;i++)await new Promise(r=>setImmediate(r));};
const marks=said=>run('lib/boot/perfMarks.ts',{'@/lib/loadBeacon':{beacon:s=>said.push(s)}});
const chunkError=()=>Object.assign(new Error('Loading chunk 88292 failed. (error: https://play.example/_next/static/chunks/88292-ab12.js?x=1)'),{name:'ChunkLoadError'});

/** gameLoader.ts with a made-up rest. `game`: called for './Game' (throw = the file did not come). */
function loader({game=()=>({__esModule:true,default:'Game'}),order=[],chunks=Promise.resolve(),line=()=>Promise.resolve(),online=true,land}={}){
 const said=[],timers=[],listeners={},nav={onLine:online},ES={__esModule:true};
 const L=run('components/root/gameLoader.ts',{'@/lib/prebuiltPath':{prebuiltWanted:()=>true,lineKnown:async p=>{assert.equal(p,chunks);await line();order.push('line');}},'@/lib/boot/perfMarks':marks(said),'@/lib/memUnload':{secondLoadGate:()=>null},'./chunkWave':{logChunkWaves(){},chunksIn:()=>chunks},'@/lib/gameDeployPin':{pinGameChunks(){}},'@/lib/town/shoreHills/gate':{coveWanted:()=>false,setCove(){}},'@/lib/cave/gate':{caveWanted:()=>false},'@/lib/town/shoreAll/gate':{shoreWanted:()=>false,setShore(){}},'@/lib/graphics/seaMatchGate':{seaMatchWanted:()=>false,setSeaMatch(){}},
  '@/lib/loadBeacon':{beacon:s=>said.push(s)},'@/lib/lagSwitches':{lagOn:()=>true},'@/lib/surf/islandSwitch':{surfWanted:()=>false},'@/lib/town/animals/gate':{animalsWanted:()=>false,animalsEnter:async()=>{}},'@/lib/graphics/seaSurf':{seaSurfWanted:()=>true,seaSurfEnter:async()=>{}},'@/lib/town/water/reefSwitch':{reefEnter:async()=>{}},'@/lib/town/walls.web':{wallsEnter:async()=>{}},
  '@/lib/crMathProbe':{...ES,installBakeMath:()=>()=>order.push('math back')},'@/lib/town/stadium2Land':land??{...ES,s2Enter:async()=>{order.push('shape');}},'./gameStages':{...ES,runGameStages:async()=>{}},'./Game':()=>{const g=game();order.push('code runs');return g;}},
  {navigator:nav,location:{search:''},window:{addEventListener:(k,f)=>{(listeners[k]??=new Set()).add(f);},removeEventListener:(k,f)=>listeners[k]?.delete(f)},setTimeout:(f,ms)=>{const t={f,ms,on:true};timers.push(t);return t;},clearTimeout:t=>{if(t)t.on=false;}});
 return {L,said,timers,listeners,nav,order,due:()=>timers.filter(t=>t.on),fire(){for(const t of timers.splice(0))if(t.on)t.f();}};}

(async()=>{
 await ok('the signal: the error\'s name and words, no address, at most 60 characters',()=>{
  const said=[],M=marks(said);M.warmError(chunkError());M.warmError(null);M.warmError(new TypeError('x'.repeat(200)));M.warmError('why');
  assert.match(said[0],/^warm:error ChunkLoadError Loading chunk 88292 failed/);assert.ok(!/https?:|example|_next/.test(said[0]),said[0]);assert.match(said[1],/^warm:error object$/);assert.equal(said[2].length,60);assert.match(said[3],/^warm:error string$/);});
 await ok('the code that does not come is asked for again: said each time, the same promise for everybody, the game in the end',async()=>{
  let k=0;const p=loader({game:()=>{if(k++<2)throw chunkError();return {__esModule:true,default:'Game'};}}),a=p.L.loadGameModule(),b=p.L.loadGame();
  await tick();assert.equal(k,1);assert.deepEqual(p.due().map(t=>t.ms),[p.L.RETRY_MS[0]]);p.fire();await tick();assert.equal(k,2);assert.deepEqual(p.due().map(t=>t.ms),[p.L.RETRY_MS[1]]);p.fire();
  assert.equal((await a).default,'Game');assert.equal(await b,'Game');assert.equal(p.L.loadedGame(),'Game');assert.equal(p.said.filter(s=>/^warm:error ChunkLoadError/.test(s)).length,2);assert.equal(p.said.filter(s=>s==='game-chunk:start').length,1);assert.equal(p.said.filter(s=>s==='game-chunk:done').length,1);
  assert.equal(p.order.filter(x=>x==='math back').length,3,'Math is given back after every try');});
 await ok('it never comes: null after every try (RootSwitch shows its card), and the next call starts again',async()=>{
  let k=0;const p=loader({game:()=>{k++;throw chunkError();}}),a=p.L.loadGameModule();for(let i=0;i<p.L.RETRY_MS.length;i++){await tick();p.fire();}
  assert.equal(await a,null);assert.equal(k,p.L.RETRY_MS.length+1);p.L.loadGameModule();await tick();assert.equal(k,p.L.RETRY_MS.length+2);});
 await ok('no line: it waits for the line, not for a clock, and a step before the code counts the same',async()=>{
  let k=0;const p=loader({online:false,land:()=>{if(!k++)throw chunkError();return {__esModule:true,s2Enter:async()=>{}};}}),a=p.L.loadGameModule();await tick();assert.deepEqual(p.due().map(t=>t.ms),[p.L.OFFLINE_MS]);
  p.nav.onLine=true;for(const f of [...p.listeners.online])f();assert.equal((await a).default,'Game');assert.equal(p.due().length,0,'its clock is off');assert.equal(p.listeners.online.size,0);});
 await ok('the order: the line is known, the shape is chosen, the island\'s files start when all of the code is in, the code runs',async()=>{
  let inNow,lineNow;const chunks=new Promise(r=>{inNow=r;}),order=[],p=loader({order,chunks,line:()=>new Promise(r=>{lineNow=r;})});p.L.onIslandKnown(()=>order.push('files'));p.L.onGameModuleLoaded(()=>order.push('evaluated'));const a=p.L.loadGameModule();
  await tick();assert.deepEqual(order,[]);inNow();await tick();assert.deepEqual(order,[],'the shape waits for the line, the files for the shape');lineNow();await a;await tick();
  assert.deepEqual(order.slice(0,2),['line','shape']);assert.ok(order.indexOf('files')>order.indexOf('shape'));assert.ok(order.indexOf('files')<=order.indexOf('code runs')+1&&order.indexOf('files')<order.indexOf('evaluated'),order.join());assert.equal(order.filter(x=>x==='files').length,1,'once');
  // no code wave (a page without its title): the files start when the code has been evaluated, as before
  const o2=[],q=loader({order:o2,chunks:null});q.L.onIslandKnown(()=>o2.push('files'));await q.L.loadGameModule();assert.ok(o2.indexOf('files')>o2.indexOf('code runs'));});

 // ---- islandPreload.ts: the runner
 function preload(module_){const said=[],calls=[];const quiet=new Proxy({},{get:(_,k)=>k==='__esModule'?true:k==='flOn'?()=>false:()=>undefined});
  const M=marks(said),game=typeof module_==='function'?module_:()=>module_;
  const X=run('components/root/islandPreload.ts',{'@/lib/prebuiltPath':quiet,'@/lib/graphics/load2':quiet,'./gameLoader':{loadGameModule:async()=>{calls.push('load');return game();},onGameModuleLoaded(){},onIslandKnown(){}},'@/lib/memUnload':quiet,'@/lib/town/dlArea':quiet,'@/lib/boot/perfMarks':M,'@/lib/town/lastSpotArm':quiet,'./chunkWave':quiet,'@/lib/town/prebuiltSignals':quiet,'@/lib/playSession':quiet,'@/lib/fastload':quiet,'@/lib/lagSwitches':quiet,'@/lib/loadSwitches':quiet,'@/lib/memSwitches':quiet},
   {window:{addEventListener(){},removeEventListener(){},requestIdleCallback:f=>{setTimeout(f,0);return 1;},cancelIdleCallback(){},requestAnimationFrame:f=>setTimeout(f,0)},document:{hidden:false,visibilityState:'visible',addEventListener(){},removeEventListener(){}},navigator:{},location:{search:''},requestAnimationFrame:f=>setTimeout(f,0),requestIdleCallback:f=>setTimeout(f,0)});return {X,said,calls};}
 const errors=p=>p.said.filter(s=>/^warm:error/.test(s));
 await ok('a step that throws: said, and the water is let go (Town goes on); a wait that fails: said, and the build goes on',async()=>{
  let p=preload({warmIslandSteps:function*(){yield;throw new RangeError('Invalid array length');}});p.X.warmIsland('play');await p.X.islandWarmSettled();assert.deepEqual(errors(p),['warm:error RangeError Invalid array length']);
  let built=0;p=preload({warmIslandSteps:function*(){yield Promise.reject(new Error('context lost'));built=1;return true;}});p.X.warmIsland('play');await p.X.islandWarmSettled();assert.equal(built,1);assert.deepEqual(errors(p),['warm:error Error context lost']);
  let turns=0;p=preload({warmIslandSteps:function*(){for(;;){turns++;yield Promise.reject(new Error('again'));}}});p.X.warmIsland('play');await p.X.islandWarmSettled();assert.equal(turns,3,'not for ever');});
 await ok('no code at all: the preparation is not kept: the next Play starts a new one, and it is built',async()=>{
  let k=0,built=0;const p=preload(()=>k++?{warmIslandSteps:function*(){built++;return true;}}:null);p.X.warmIsland('play');await p.X.islandWarmSettled();await tick();assert.equal(built,0);p.X.warmIsland('play');await p.X.islandWarmSettled();assert.equal(built,1);assert.deepEqual(p.calls,['load','load']);
  p.X.warmIsland('play');await p.X.islandWarmSettled();assert.equal(built,1,'a good one is joined');});
 await ok('islandWarm.ts: an error inside the build is said and the build starts once more in slices, without the ready-made island if that was in use; a second one is passed on',()=>{
  const w=src('lib/town/islandWarm.ts');assert.match(w,/for\(let again=0;;\)\{/);assert.match(w,/catch\(e\)\{if\(e instanceof PrebuiltFallback\)bootMark\('warm:pb-fallback'\);else\{[^\n]*if\(again\+\+\)throw e;warmError\(e\);if\(prebuiltOn\(\)\)prebuiltFail\('warm'\);\}/);});
 console.log(`warm-error: PASS (${n})`);
})().catch(e=>{console.error('warm-error: FAIL',e&&e.stack||e);process.exit(1);});
