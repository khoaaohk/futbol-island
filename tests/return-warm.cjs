// Nov 10 2026 heat pass (docs/performance-guide.md "Room trips: warm return, Town cleanup"): the room-trip return builds the island
// in budgeted slices behind its loading screen and compiles the shaders before Town mounts; Town's unmount frees textures and the
// WebGL context; a warm renderer taken mid-compile loses its context only after the compile settles.
// Run: node -r ./scripts/test-ts-cache.cjs tests/return-warm.cjs
const assert=require('assert'),fs=require('fs');
const read=f=>fs.readFileSync(f,'utf8');
const ok=(name,fn)=>{fn();console.log('ok  ',name);};
ok('the return page mounts the warm wrapper, which hands Town the built island',()=>{
 assert.match(read('app/island-return/page.tsx'),/<IslandReturnWarm\/>/);assert(!/<Town /.test(read('app/island-return/page.tsx')));
 const w=read('components/IslandReturnWarm.tsx');
 assert(w.includes('warmIslandSteps()'),'reuses the title warm-up');assert(w.includes('<Town returningFromArcade/>')&&w.includes('<IslandReturnLoading/>'));
 assert(w.includes('new MessageChannel()')&&!/setTimeout\(resolve/.test(w),'no clamped timers between slices');
 assert(/performance\.now\(\)-t0<RETURN_SLICE_MS/.test(w),'slices batched to a time budget');
 assert(!/requestAnimationFrame/.test(w.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'')),'no rAF');assert(w.includes('document.hidden'),'no work in a hidden tab');
 assert(/let pb=false;try\{pb=prebuiltWanted\(\);\}catch\{\}/.test(w)&&/setTimeout\(\(\)=>\{if\(pb\)prebuiltWaitCap\(\);[^\n]*done\(\);\},pb\?PB_WAIT_CAP_MS:RETURN_WARM_MAX_MS\)/.test(w),'fallback: Town mounts anyway (how long: the rows on a made-up clock below)');assert(w.includes("get('returnWarm')==='0'"),'A/B escape');
 assert(/if\(!taken\)disposeWarmIsland\(\)/.test(w),'an untaken warm island is released');
 assert(/html\[data-return-warm\]\) \.signpost\{animation:none\}/.test(read('components/IslandReturnLoading.module.css')),'the sign does not replay on the hand-off');
});
ok('Town cleanup: textures, shadow-pass materials and the context',()=>{
 // Nov 10 2026 split: the sweep lives in lib/town/townCleanup.ts and runs after every registered disposer, before the renderer.
 const t=read('components/Town.tsx'),c=read('lib/town/townCleanup.ts'),i=t.indexOf('return registerIslandTeardown(()=>{disposers.runAll();disposeTownSceneResources(scene);')/* mem_unload (Dec 3): the same teardown, once (lib/memUnload.ts) */,tail=t.slice(i,t.indexOf('};',t.indexOf('renderer.domElement.remove();',i))+2);
 const sweep=c.slice(c.indexOf('export function disposeTownSceneResources('));
 assert(i>0);assert(t.includes('disposers.add(()=>{swimClear.dispose();clearWin.dispose();});'));assert(sweep.includes('textures.forEach(t=>t.dispose());'));assert(sweep.includes('object.customDepthMaterial,object.customDistanceMaterial'));
 assert(/for\(let i=list\.length-1;i>=0;i--\)list\[i\]\(\)/.test(c),'disposers run newest first');
 assert(/renderer\.dispose\(\);renderer\.forceContextLoss\(\);renderer\.domElement\.remove\(\);/.test(tail));
});
ok('a warm renderer taken mid-compile: dispose and context loss wait for the compile (three polls its programs)',()=>{
 const s=read('lib/town/islandWarm.ts');assert(s.includes('r.forceContextLoss=()=>{void job.then(lose);};'));assert(s.includes('r.dispose=()=>{void job.then(dispose);};'));
});

/** SPEED-1 (Dec 29 2026): the return page itself on a made-up clock. `steps(c)` is the island's build: c.work(ms) is work on the main thread, c.wait(ms) a
 *  wait (yield it), c.due() the build's question whether it should stop here (lib/fastload.ts paceDue, the real one). Gives when Town mounted, how many steps
 *  had ended by then, the longest piece of work without a turn for the page, what was said and whether the packs' failure was counted. */
async function comeBack({wanted=false,steps}){
 const ts=require('typescript'),m={exports:{}},said=[],timers=[],tasks=[];let now=0,id=0,effect=null,mounted=null,capped=0,ended=0,longest=0;
 const c={work:ms=>{now+=ms;},wait:ms=>new Promise(r=>{timers.push({id:++id,at:now+ms,f:r});}),end:()=>{ended++;}};
 const map={'./root/s2Return':{},'./root/seaReturn':{},'./Town':{default:'Town'},'./IslandReturnLoading':{default:'Loading'},'react/jsx-runtime':{jsx:(t,p)=>({t,p})},
  react:{useState:v=>[v,()=>{mounted={at:now,ended};}],useEffect:f=>{effect=f;}},'@/lib/prebuiltPath':{prebuiltWanted:()=>wanted,prebuiltWaitCap:()=>{capped++;},PB_WAIT_CAP_MS:120_000},
  '@/lib/town/islandWarm':{warmIslandSteps:()=>steps(c),disposeWarmIsland(){}},'@/lib/boot/perfMarks':{bootMark(){},warmError:e=>said.push(String(e&&e.message||e))}};
 const g={performance:{now:()=>now},document:{hidden:false,documentElement:{dataset:{}},addEventListener(){},removeEventListener(){}},window:{location:{search:''}},
  location:{search:''},setTimeout:(f,ms)=>{timers.push({id:++id,at:now+ms,f});return id;},clearTimeout:i=>{const k=timers.findIndex(t=>t.id===i);if(k>=0)timers.splice(k,1);},
  MessageChannel:class{constructor(){const a=this.port1={close(){},onmessage:null};this.port2={postMessage(){tasks.push(()=>a.onmessage&&a.onmessage());}};}}};
 const load=(f,x)=>{const o={exports:{}};new Function('exports','module','require',...Object.keys(g),ts.transpileModule(read(f),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText)(o.exports,o,i=>{if(i in x)return {__esModule:true,...x[i]};throw new Error('import '+i+' in '+f);},...Object.values(g));return o.exports;};
 const pace=load('lib/fastload.ts',new Proxy({},{has:()=>true,get:(_,k)=>typeof k==='string'?new Proxy({},{get:()=>()=>false}):undefined}));c.due=pace.paceDue;map['@/lib/fastload']=pace;
 const page=load('components/IslandReturnWarm.tsx',map);page.default();effect();
 // a browser's loop: a timer whose time has come, else the next task, else the clock goes on to the next timer
 for(let k=0;k<200_000&&!mounted;k++){const at=now;for(let i=0;i<6;i++)await null;timers.sort((a,b)=>a.at-b.at);if(timers.length&&timers[0].at<=now)timers.shift().f();else if(tasks.length)tasks.shift()();else if(timers.length){now=timers[0].at;continue;}else break;for(let i=0;i<6;i++)await null;longest=Math.max(longest,now-at);}
 assert.equal(c.due(),false,'the pace ends with the page\'s own slices: Town\'s build is not cut');
 return {...mounted,said,capped,longest};
}
(async()=>{
 const aok=async(name,fn)=>{await fn();console.log('ok  ',name);};
 const slices=(n,ms)=>function*(c){for(let i=0;i<n;i++){c.work(ms);c.end();yield;}return true;};
 await aok('an island the phone builds itself is never cut off while it gets on: 35 s in slices, Town comes after the last one',async()=>{
  const r=await comeBack({steps:slices(70,500)});assert.equal(r.ended,70,`Town took the island after ${r.ended} of 70 slices (${r.at} ms): it would build the rest in one go`);assert.ok(r.at>=35_000&&r.at<35_100,r.at);assert.equal(r.capped,0);assert.deepEqual(r.said,[]);});
 await aok('a long step of the build (the roofs: 1.6 s) is cut where it asks: the page gets a turn every few hundredths of a second',async()=>{
  const r=await comeBack({steps:function*(c){for(let i=0;i<400;i++){c.work(4);if(c.due())yield;}c.end();return true;}});assert.equal(r.ended,1);assert.ok(r.longest<=40,`${r.longest} ms in one piece`);});
 await aok('a wait that hangs: Town comes 8 s after the last slice that ended',async()=>{
  const r=await comeBack({steps:function*(c){for(let i=0;i<10;i++){c.work(500);c.end();yield;}yield new Promise(()=>{});return true;}});assert.equal(r.at,13_000);});
 await aok('a build that never ends: two minutes and the 8 s, not longer',async()=>{
  const r=await comeBack({steps:slices(1e9,500)});assert.ok(r.at>=120_000&&r.at<=129_000,r.at);});
 await aok('with the packs nothing changes: two minutes in all, and it is counted',async()=>{
  const r=await comeBack({wanted:true,steps:function*(c){for(let i=0;i<100;i++){yield c.wait(1000);c.end();}yield new Promise(()=>{});return true;}});assert.equal(r.at,120_000);assert.equal(r.ended,100);assert.equal(r.capped,1);});
 await aok('a wait that fails is said and the next slice decides; three of them end the preparation; a step that throws, too',async()=>{
  const no=()=>Promise.reject(new Error('the line broke')),one=await comeBack({wanted:true,steps:function*(c){yield no();c.work(500);c.end();yield;c.work(500);c.end();return true;}});assert.equal(one.ended,2);assert.ok(one.at<1100,one.at);assert.deepEqual(one.said,['the line broke']);
  const three=await comeBack({wanted:true,steps:function*(c){for(;;){c.end();yield no();}}});assert.equal(three.ended,3);assert.equal(three.said.length,3);assert.ok(three.at<100);
  const thrown=await comeBack({steps:function*(){throw new Error('no context');}});assert.deepEqual(thrown.said,['no context']);assert.ok(thrown.at<100);});
 console.log('RETURN_WARM_PASS sliced warm return, Town frees textures and its context');
})().catch(e=>{console.error(e);process.exit(1);});
