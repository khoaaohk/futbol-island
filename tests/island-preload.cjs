// Title screen → island preload pass (Oct 9 2026): the ride-ramp planner's grid, buildTown's slices, the idle prefetch rules and
// the warm island (no rAF while warming, disposed when never used). See docs/performance-guide.md "Title-screen preload".
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const vm=require('node:vm');
const cjs=(file,requireMap={},extra={})=>{const mod={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,
 {exports:mod.exports,module:mod,Math,Map,Set,Object,Array,JSON,Number,String,Promise,setTimeout,clearTimeout,...extra,require:id=>{if(id in requireMap)return requireMap[id];throw new Error('unexpected import '+id+' in '+file);}});return mod.exports;};

// 1. planRideRamps: the obstacle grid returns a superset of the obstacles that can block a sample, so the plan is identical to the
//    old full scan. Same module twice: once with the real grid, once with a "grid" that returns every obstacle (the old behaviour).
{
 const grid=cjs('lib/town/obstacleGrid.ts');
 const insideObstacle=(x,z,o,padding=0)=>{if(o.w<=0||o.d<=0)return false;const dx=Math.abs(x-o.x),dz=Math.abs(z-o.z),r=o.cornerRadius??0;if(!r)return dx<o.w/2+padding&&dz<o.d/2+padding;
  const qx=Math.max(0,dx-(o.w/2-r)),qz=Math.max(0,dz-(o.d/2-r));return Math.hypot(qx,qz)<Math.max(0,r+padding);};
 const sim={blocked:(x,z,obs,radius=.32)=>Math.abs(x)>400||Math.abs(z)>400||obs.some(o=>insideObstacle(x,z,o,radius))};
 const deps=g=>({'./simulation':sim,'./obstacleGrid':g,'./shoreline':{onIsland:(x,z)=>Math.hypot(x,z)<380},'./elevation':{lateLift:()=>0},'./venues':{fieldSurfaceHeight:(x,z)=>Math.hypot(x-40,z-40)<12?.3:0,VENUES:[{x:-60,z:20,width:30,length:20}]},'./travelModes':{TRAVEL_MODES:{}}});
 const fast=cjs('lib/town/rideRamps.ts',deps(grid));
 const full=cjs('lib/town/rideRamps.ts',deps({createObstacleGrid:items=>({query:()=>items})}));
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 let placed=0;for(let world=0;world<6;world++){
  const roads=Array.from({length:8},(_,i)=>{const vertical=i%2===0;return {x:-250+rnd()*500,z:-250+rnd()*500,w:vertical?8:120+rnd()*260,d:vertical?120+rnd()*260:8,vertical};});
  const obstacles=Array.from({length:600+world*300},()=>({x:-300+rnd()*600,z:-300+rnd()*600,w:rnd()*9,d:rnd()*9,...(rnd()<.25?{cornerRadius:rnd()*2}:{})}));
  const paths=Array.from({length:20},()=>({x:-300+rnd()*600,z:-300+rnd()*600,w:2+rnd()*30,d:2+rnd()*4}));
  const a=fast.planRideRamps(roads,obstacles,paths),b=full.planRideRamps(roads,obstacles,paths);
  assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)),`ride-ramp plan ${world} matches the full scan`);placed+=a.length;
 }
 assert.ok(placed>=6,`the random worlds place ramps (${placed})`);
 assert.match(fs.readFileSync('lib/town/rideRamps.ts','utf8'),/createObstacleGrid\(obstacles\)/,'planRideRamps indexes the obstacles once');
}
console.log('island preload: ride ramps ok');

// 2. buildTown is the same build in slices: the sync API runs every slice; the batching pass visits in traverse order and removes
//    the originals in one pass per parent (no quadratic splice).
{
 const world=fs.readFileSync('lib/town/world.ts','utf8');
 assert.match(world,/export function buildTown\(scene: T\.Scene\) \{return runSteps\(buildTownSteps\(scene\)\);\}/,'buildTown = all slices at once');
 assert.match(world,/export function\* buildTownSteps\(scene:T\.Scene\):Generator<unknown,BuiltTown,unknown>\{\n  const ctx=\{image:false,raised:!shore\(\)\};const inner=buildTownStepsInner\(scene,ctx\);/);assert.match(world,/function\* buildTownStepsInner\(scene: T\.Scene,ctx:\{image:boolean[^}]*\}=\{image:false[^}]*\}\) \{/);/* flipfix: the image-mode context */
 assert.ok((world.match(/\n\s*yield;/g)||[]).length>=8,'about a dozen slice points');
 assert.match(world,/town\.traverse\(o=>\{\(o\.userData\.guest===true\?guests:all\)\.push\(o\);\}\);for\(const o of guests\)all\.push\(o\);/,'batching: every object once, in the order of the town, the guests (roofs, lawns) after all others');assert.match(world,/const timed=image&&imgSliceOn\(\);[^\n]*\n   for\(let i=0;i<all\.length;i\+\+\)\{(?:if\(paceDue\(\)\)yield;)?batchObject\(all\[i\]\);if\(timed\?[^:]*:i%500===499\)\{yield;/,'batching: same order, sliced (500 objects off the pre-built image mode)');
 assert.match(world,/const byParent=new Map<T\.Object3D,Set<T\.Object3D>>\(\)/,'originals leave their parents in one pass each');
 assert.doesNotMatch(world,/original\.forEach\(m=>\{m\.removeFromParent\(\)/,'no splice per mesh');
 const runSrc=world.match(/export function runSteps<R>\(steps:Generator<unknown,R,unknown>\):R\{[^\n]*\}/)[0];
 const runSteps=vm.runInNewContext('('+ts.transpileModule(runSrc.replace(/^export /,''),{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText.trim().replace(/;$/,'')+')',{oneGo:0});/* release-2: runSteps counts one-go builds (oneGo, read only on the pre-built path) */
 let n=0;assert.equal(runSteps((function*(){for(;n<4;n++)yield;return 'built';})()),'built');assert.equal(n,4,'runSteps runs every slice');
}

// 3. Stage a: the idle prefetch. Fake browser: counts rAF (must stay 0), idle callbacks, timers, imports and images.
function fakeBrowser({connection,hidden=false,readyState='complete',rIC=true}={}){
 const log={raf:0,idle:[],timers:[],imports:[],images:[],fetches:[],listeners:{},docListeners:{},links:[],dispose:0,steps:0};
 const timers=[];let now=0;
 const win={requestAnimationFrame(){log.raf++;throw new Error('no rAF on the title screen');},
  setTimeout:(fn,ms)=>{const t={fn,at:now+(ms||0),id:timers.length+1};timers.push(t);log.timers.push(ms);return t.id;},clearTimeout:id=>{const t=timers.find(t=>t.id===id);if(t)t.fn=null;},
  addEventListener:(type,fn)=>{(log.listeners[type]??=[]).push(fn);},removeEventListener:(type,fn)=>{log.listeners[type]=(log.listeners[type]||[]).filter(f=>f!==fn);}};
 if(rIC){win.requestIdleCallback=(fn,o)=>{log.idle.push(o?.timeout);const id=timers.length+1;timers.push({fn,at:now+1,id});return id;};win.cancelIdleCallback=id=>win.clearTimeout(id);}
 const doc={hidden,readyState,createElement:()=>({relList:{supports:k=>k==='prefetch'}}),querySelectorAll:()=>log.links,
  addEventListener:(type,fn)=>{(log.docListeners[type]??=[]).push(fn);},removeEventListener:(type,fn)=>{log.docListeners[type]=(log.docListeners[type]||[]).filter(f=>f!==fn);}};
 const flush=async(ms=60000)=>{for(let guard=0;guard<500;guard++){await new Promise(r=>setImmediate(r));const due=timers.filter(t=>t.fn&&t.at<=now+ms).sort((a,b)=>a.at-b.at)[0];if(!due)break;now=Math.max(now,due.at);const fn=due.fn;due.fn=null;fn();}};
 return {log,win,doc,flush,navigator:{connection},
  Image:function(){const img={};log.images.push(img);return img;},fetch:url=>{log.fetches.push(url);return Promise.resolve({ok:true,arrayBuffer:()=>Promise.resolve(new ArrayBuffer(0))});}};
}
function loadPreload(env,game){
 const src=fs.readFileSync('components/root/islandPreload.ts','utf8');
 return cjs('components/root/islandPreload.ts',{
  './gameLoader':{loadGameModule:()=>{env.log.imports.push('game');return Promise.resolve(game??null);},onGameModuleLoaded:()=>{}},
  // release-2: the pre-built path DARK (the default for every visitor): no pack prefetch, so the title behaves as on live
  '@/lib/prebuiltPath':{prebuiltWanted:()=>false,prebuiltFailedThisBuild:()=>!!env.pbFail},'@/lib/town/prebuiltSignals':{notePlayTap:()=>{},notePackPrefetch:()=>{},connSaysDevice:()=>null,memoryWhyNow:()=>null},
  './gamePrefetch':{FIRST_FRAME_IMAGES:['/vending/products/balls-x.webp']},'./gameFirstFrame':{FIRST_FRAME_IMAGES:['/vending/products/balls-x.webp']},'./chunkWave':{preloadGameChunks:()=>env.cw||0},
  '@/lib/memUnload':{onUnload:()=>()=>{}},'@/lib/town/dlArea':{dlMark:()=>{},dlOn:()=>false},/* dl-area (Dec 5 2026): tests/dl-area.cjs *//* mem_unload (Dec 3): tests/mem-unload.cjs */
  '@/lib/graphics/load2':{load2On:()=>false},'@/lib/town/lastSpotArm':{armLastSpot:()=>{}},/* lastspot (Dec 7 2026): tests/last-spot.cjs */'@/lib/boot/perfMarks':{bootMark:m=>{(env.log.boot??=[]).push(m);}},'@/lib/fastload':{flOn:n=>n==='title'&&!!env.flTitle,flFast:()=>false,FAST_SLICE_MS:12,paceSlice:()=>{},paceWasCut:()=>false,eagerPaceMs:()=>40,flNoteTitle:()=>{},idlePaceMs:()=>16,PACE_MS:30},'@/lib/playSession':{crashMarked:()=>!!env.crash,markLoadStart:()=>{(env.log.marks??=[]).push('load');},parkLoading:()=>{(env.log.marks??=[]).push('park');},clearLoading:()=>{(env.log.marks??=[]).push('clear');},markIdleLoad:()=>{(env.log.marks??=[]).push('idle');},markTitleWarmStart:()=>{(env.log.marks??=[]).push('tw');},markTitleWarmDone:()=>{(env.log.marks??=[]).push('tw-done');},clearTitleWarm:()=>{(env.log.marks??=[]).push('tw-clear');},judgeTitleWarm:()=>Promise.resolve(env.twDied|0)},'@/lib/loadSwitches':{loadSwitchOff:()=>false},'@/lib/lagSwitches':{lagOn:()=>false}/* rc-lag9: load-time's lag_eagergap / lag_eagerpace (dark = off) */,'@/lib/memSwitches':{memOn:n=>n!=='warm'||env.memWarm===true,memPhone:()=>!!env.phone}},
  {window:env.win,document:env.doc,navigator:env.navigator,location:{search:env.search||''},URLSearchParams,Image:env.Image,fetch:env.fetch,performance:{now:()=>0},setTimeout:env.win.setTimeout,clearTimeout:env.win.clearTimeout,requestAnimationFrame:env.win.requestAnimationFrame,src});
}
(async()=>{
 // Network rules.
 {const env=fakeBrowser();const P=loadPreload(env);
  assert.equal(P.prefetchAllowed(undefined),true);assert.equal(P.prefetchAllowed({effectiveType:'4g'}),true);assert.equal(P.prefetchAllowed({effectiveType:'3g'}),true);
  assert.equal(P.prefetchAllowed({saveData:true,effectiveType:'4g'}),false,'Save-Data: no prefetch');
  assert.equal(P.prefetchAllowed({effectiveType:'2g'}),false,'2G: no prefetch');assert.equal(P.prefetchAllowed({effectiveType:'slow-2g'}),false,'slow-2G: no prefetch');}
 // Settled → idle → prefetch (the game's files via webpack prefetch, the first-frame picture), once, without rAF.
 {const env=fakeBrowser({connection:{effectiveType:'4g'}});env.log.imports.length=0;const P=loadPreload(env);env.log.imports.length=0;
  P.prefetchIslandWhenSettled();
  assert.deepEqual(env.log.timers,[P.SETTLE_MS],'waits for the title entrance first');assert.equal(env.log.idle.length,0);
  await env.flush();
  assert.deepEqual(env.log.idle,[4000],'then an idle callback with a timeout');
  assert.equal(env.log.images.length,1,'the first-frame picture');assert.equal(env.log.images[0].src,'/vending/products/balls-x.webp');assert.equal(env.log.images[0].fetchPriority,'low');
  assert.equal(env.log.raf,0,'no rAF');
  P.prefetchIslandWhenSettled();await env.flush();assert.equal(env.log.images.length,1,'once per page');}
 // Before load: waits for the load event.
 {const env=fakeBrowser({readyState:'loading'});const P=loadPreload(env);P.prefetchIslandWhenSettled();assert.equal(env.log.timers.length,0);assert.equal(env.log.listeners.load.length,1,'waits for load');}
 // Save-Data and 2G: nothing scheduled, nothing fetched.
 for(const connection of [{saveData:true},{effectiveType:'2g'},{effectiveType:'slow-2g'}]){
  const env=fakeBrowser({connection});const P=loadPreload(env);P.prefetchIslandWhenSettled();P.prefetchIslandNow();await env.flush();
  assert.equal(env.log.timers.length+env.log.idle.length+env.log.images.length+env.log.fetches.length,0,`no prefetch on ${JSON.stringify(connection)}`);}
 // Hidden tab: no work until it is visible again.
 {const env=fakeBrowser({hidden:true});const P=loadPreload(env);P.prefetchIslandWhenSettled();await env.flush();
  assert.equal(env.log.idle.length+env.log.images.length,0,'nothing while hidden');
  env.doc.hidden=false;for(const f of env.doc_listeners??env.log.docListeners.visibilitychange)f();await env.flush();assert.equal(env.log.images.length,1,'runs once visible');}
 // Safari (no rel=prefetch): the prefetch links' files are fetched at low priority instead.
 {const env=fakeBrowser();env.doc.createElement=()=>({relList:{supports:()=>false}});env.log.links.push({href:'http://x/_next/static/chunks/a.js'},{href:'http://x/_next/static/chunks/b.js'});
  const P=loadPreload(env);P.prefetchIslandNow();await env.flush();assert.deepEqual(env.log.fetches,['http://x/_next/static/chunks/a.js','http://x/_next/static/chunks/b.js']);}

 // 4. Stage b: warming on intent. A fake game module whose warm-up has 5 slices and one async compile.
 const fakeGame=env=>({warmIslandSteps:function*(){for(let i=0;i<5;i++){env.log.steps++;yield;}env.log.steps++;yield Promise.resolve();return true;},disposeWarmIsland:()=>{env.log.dispose++;},warmIslandInfo:()=>({phase:'ready'})});
 {const env=fakeBrowser({connection:{effectiveType:'4g'}});const P=loadPreload(env,fakeGame(env));
  P.warmIsland('create');await env.flush();
  assert.equal(env.log.steps,6,'Start builds every slice');assert.ok(env.log.idle.length>=6&&env.log.idle.every(t=>t===2000),'one idle callback per slice');
  assert.equal(env.log.raf,0,'no rAF while warming');
  await P.islandWarmSettled();
  assert.equal(P.UNUSED_MS,undefined,'fastload-2 fix (verify B1): no timed release of a warm island');assert.equal(env.log.listeners.pagehide.length,1,'released on pagehide');
  P.releaseIslandWarm();assert.equal(env.log.dispose,1,'released: disposed');}
 // fastload-2 fix (verify B1, 2.8-3.0 GB): a finished warm nobody took is KEPT while the page lives (long dwell, hidden, a bfcache
 // pagehide), disposed only on a real pagehide or when the title is left for a room; Play adopts it: never a second island.
 {const env=fakeBrowser();const P=loadPreload(env,fakeGame(env));P.warmIsland('create');await env.flush();assert.equal(env.log.dispose,0);
  await env.flush(Infinity);assert.equal(env.log.dispose,0,'long dwell on the title (> 180 s): kept');
  env.doc.hidden=true;for(const f of env.log.docListeners.visibilitychange??[])f();await env.flush(Infinity);assert.equal(env.log.dispose,0,'hidden: kept');
  env.doc.hidden=false;for(const f of env.log.docListeners.visibilitychange??[])f();
  for(const f of env.log.listeners.pagehide)f({persisted:true});assert.equal(env.log.dispose,0,'pagehide into the back-forward cache: kept');
  P.warmIsland('play');await env.flush();assert.equal(env.log.steps,6,'Play after all that adopts the kept island: no second build');assert.equal(env.log.dispose,0);
  for(const f of env.log.listeners.pagehide)f({persisted:false});assert.equal(env.log.dispose,1,'a real pagehide disposes it');}
 // Leaving the title for a room (TitleActions unmounts, no Play): the idle warm stops and is released; back on the title it re-warms;
 // Play after the trip builds ONE island (the old one disposed before the new build started).
 {const env=fakeBrowser();const order=[];const g=fakeGame(env);g.disposeWarmIsland=()=>{env.log.dispose++;order.push('dispose');};const steps=g.warmIslandSteps;g.warmIslandSteps=function(){order.push('build');return steps();};
  const P=loadPreload(env,g);P.warmIsland('create');await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
  P.leaveTitleWarm();assert.equal(env.log.dispose,1,'left for a room mid-build: released');const at=env.log.steps;await env.flush(Infinity);assert.equal(env.log.steps,at,'no slices inside the room');
  P.warmIsland('play');await env.flush();assert.deepEqual(order,['build','dispose','build'],'Play after the room: the old island went before the new one');
  P.leaveTitleWarm();assert.equal(env.log.dispose,1,'an eager (Play) warm is not released by the title unmounting');}
 // fastload-2 fix (verify B2): the TITLE's own warm is idle (no load mark) until Play; Start / Welcome back still mark as before.
 {const env=fakeBrowser();const P=loadPreload(env,fakeGame(env));P.warmIsland('title');await env.flush();
  assert.deepEqual(env.log.marks,['idle','tw','park','tw-done'],'title warm: idle, parked, never a load mark; its own title mark, settled after it finished');P.warmIsland('play');await env.flush();assert.deepEqual(env.log.marks,['idle','tw','park','tw-done','load','tw-clear'],'Play marks the load once (the title mark goes)');
  P.warmIsland('play');assert.deepEqual(env.log.marks,['idle','tw','park','tw-done','load','tw-clear'],'a second Play does not mark again');}
 {const env=fakeBrowser();const P=loadPreload(env,fakeGame(env));P.warmIsland('title');await new Promise(r=>setImmediate(r));P.warmIsland('play');await env.flush();
  assert.deepEqual(env.log.marks,['idle','tw','load','tw-clear'],'Play while the title warm still builds: marked at the tap, no title mark (no settle either)');}
 {const env=fakeBrowser();const P=loadPreload(env,fakeGame(env));P.warmIsland('title');await new Promise(r=>setImmediate(r));P.releaseIslandWarm();await env.flush();
  assert.deepEqual(env.log.marks.filter(m=>m.startsWith('tw')),['tw','tw-clear'],'title-warm guard: a released title warm drops its title mark at once');}
 {const env=fakeBrowser();const P=loadPreload(env,fakeGame(env));P.warmIsland('create');await env.flush();assert.deepEqual(env.log.marks,['load','park'],'Start: marked while it builds (unchanged)');}
 {const env=fakeBrowser({rIC:false});const P=loadPreload(env,fakeGame(env));
  P.warmIsland('play');await env.flush();assert.equal(env.log.steps,6,'Play: eager slices');assert.equal(env.log.idle.length,0,'eager: a task per slice, not idle');
  assert.equal(env.log.raf,0,'no rAF while warming');}
 {const env=fakeBrowser({connection:{saveData:true}});const P=loadPreload(env,fakeGame(env));
  P.warmIsland('create');await env.flush();assert.equal(env.log.imports.filter(x=>x==='game').length,0,'Save-Data: Start does not download the game');
  P.warmIsland('play');await env.flush();assert.equal(env.log.steps,6,'… Play still warms (the game is needed now)');}
 {const env=fakeBrowser();const P=loadPreload(env,fakeGame(env));
  P.warmIsland('restore');await env.flush();assert.equal(env.log.steps,0,'restore: its Play reloads the page, so no scene is built');assert.equal(env.log.images.length,1,'… only the prefetch');}
 {const env=fakeBrowser({hidden:true});const P=loadPreload(env,fakeGame(env));
  P.warmIsland('create');await env.flush();assert.equal(env.log.steps,0,'no warming in a hidden tab');}
 // Idle warm-up switched to eager by Play mid-way: it finishes without waiting for idle time.
 {const env=fakeBrowser();const P=loadPreload(env,fakeGame(env));
  P.warmIsland('create');await new Promise(r=>setImmediate(r));P.warmIsland('play');await env.flush();assert.equal(env.log.steps,6);}

 // mem_warm (Nov 30 2026, audit/MEMLOAD-NOV30.md), OPT-IN since release-mem1: by default a phone / tablet builds the island behind
 // the title (Start, Welcome back) as on the live site; `&mem_warm=1` makes it build nothing before a tap (its Play still warms,
 // eager, behind the water fill). A crash-marked device still skips the returning build. Desktop is unchanged.
 for(const intent of ['create','returning']){
  {const env=fakeBrowser();env.phone=true;const P=loadPreload(env,fakeGame(env));P.warmIsland(intent);await env.flush();
   assert.equal(env.log.steps,6,`phone default: ${intent} builds behind the title (live behaviour)`);}
  {const env=fakeBrowser();env.phone=true;env.memWarm=true;const P=loadPreload(env,fakeGame(env));P.warmIsland(intent);await env.flush();
   assert.equal(env.log.steps,0,`mem_warm=1: phone ${intent} builds nothing before a tap`);assert.equal(env.log.imports.filter(x=>x==='game').length,0,'… not even the game module');
   P.warmIsland('play');await env.flush();assert.equal(env.log.steps,6,'mem_warm=1: phone Play builds the island');}
  {const env=fakeBrowser();const P=loadPreload(env,fakeGame(env));P.warmIsland(intent);await env.flush();assert.equal(env.log.steps,6,`desktop: ${intent} unchanged`);}}
 {const env=fakeBrowser();env.phone=true;env.crash=true;const P=loadPreload(env,fakeGame(env));P.warmIsland('returning');await env.flush();
  assert.equal(env.log.steps,0,'crash-marked phone: returning builds nothing behind the title');
  P.warmIsland('play');await env.flush();assert.equal(env.log.steps,6,'crash-marked phone: Play builds the island');}

 // 5. The warm module: no frame loop, one compile, a released context when unused; Town takes it on mount.
 {const warm=fs.readFileSync('lib/town/islandWarm.ts','utf8'),code=warm.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,'');
  {// fl_pace (Dec 1): frames are used only in the paced upload branch, which runs after Play (never on an idle / title slice)
   const paced=code.indexOf('if(paceOk&&!paceIdle()){'),end=code.indexOf('continue;}',paced);assert.ok(paced>0&&end>paced,'paced branch present');
   assert.doesNotMatch(code.slice(0,paced)+code.slice(end),/requestAnimationFrame|setAnimationLoop|\.render\(/,'warming never renders or starts a loop');}
  assert.equal((code.match(/compileAsync\(/g)||[]).length,1,'one shader warm-up');
  assert.match(code,/r\.dispose\(\);r\.forceContextLoss\(\);/,'unused: the WebGL context is released');
  assert.match(code,/if\(compiling\)void compiling\.then\(release\);else release\(\);/,'never under an in-flight compile');
  const town=fs.readFileSync('components/Town.tsx','utf8');
  assert.match(town,/const warm=takeWarmIsland\(\);/);assert.match(town,/renderer=warm\?\.renderer\?\?new T\.WebGLRenderer/);
  assert.match(town,/const scene=warm\?\.scene\?\?new T\.Scene\(\);/);assert.match(town,/const world=warm\?\.world\?\?buildTown\(scene\),vending=warm\?\.vending\?\?createVendingMachines\(/);
  const pill=fs.readFileSync('components/landing/WaterPill.tsx','utf8'),actions=fs.readFileSync('components/landing/TitleActions.tsx','utf8');
  assert.match(pill,/warmIsland\(apply\?'restore':'play'\);/,'Play warms (a restore only prefetches)');
  assert.match(actions,/data-track="st:start"[^>]*onClick=\{e=>\{warmIsland\('create'\);void open\('create'/,'Start warms, analytics attribute kept');
  assert.match(actions,/data-track="st:have"[^>]*onClick=\{e=>\{warmIsland\('restore'\);/);
  assert.match(actions,/useEffect\(\(\)=>prefetchIslandWhenSettled\(\),\[\]\);/,'the title schedules the idle prefetch');
  assert.doesNotMatch(fs.readFileSync('components/root/islandPreload.ts','utf8'),/^import .*(mediaUrl|vendingBallAtlas|three|islandWarm)/m,'the title bundle stays small (no media helper, atlas or game code)');
  assert.match(fs.readFileSync('components/root/gamePrefetch.ts','utf8'),/import\(\/\* webpackPrefetch: true \*\/ '\.\/Game'\)/);
  // Owner, Dec 30 2026 (replaces "an in-game tab never warms", Oct 9): a page that skips the title prepares the island once, in slices; after Play never a second time (tests/no-title-island.cjs).
  const root=fs.readFileSync('components/root/RootSwitch.tsx','utf8');
  assert.equal((root.match(/warmIsland\(/g)||[]).length,1,'one place prepares the island');
  assert.match(root,/islandCovered\(\)\?loadGame\(\):\(warmIsland\('play'\),waitForGame\(\)\.then\(loadGame\)\)/,'only a page without the title prepares, and the game waits for it');}

 // 6. No wait cue on the tan sheet (user, Oct 10 2026: "remove the soccer ball when loading from the tan to the island").
 {assert.doesNotMatch(fs.readFileSync('components/IslandLoading.module.css','utf8'),/tanCue/);assert(!fs.existsSync('components/LoadingTanCue.tsx'));}
 // fastload-2 fix (verify B1): one island per page, and a dispose that leaves nothing of the dead island reachable.
 {const w=fs.readFileSync('lib/town/islandWarm.ts','utf8'),pi=fs.readFileSync('lib/town/prebuiltIsland.ts','utf8'),town=fs.readFileSync('components/Town.tsx','utf8');
  assert.match(w,/if\(townClaimed\)\{bootMark\('warm:skip-town'\);return false;\}/,'a warm never starts once Town holds the page island');
  assert.match(w,/if\(scene\)disposeWarmIsland\(\);\/\/ never two/,'anything left of an earlier warm goes before a new build');
  assert.match(w,/export function takeWarmIsland\(\):WarmIsland\|null\{\n townClaimed=true;/);assert.match(town,/const warm=takeWarmIsland\(\);disposers\.add\(townGone\);/,'Town claims on mount, gives back on unmount');
  assert.match(w,/try\{scene\?\.clear\(\);\}catch\{[^}]*\}\n try\{prebuiltReleaseWarm\(\);\}catch\{[^}]*\}setPrebuiltRenderer\(null\);prelinkKeep\.length=0;/,'dispose: children detached, pre-built refs and prelink stand-ins dropped');
  assert.match(pi,/export function prebuiltReleaseWarm\(\)\{\n shadowB=null;slotByKey=null;machineBoxes\.length=0;renderer=null;/,'the shadow proxies + slot map of a dead warm island are not held');}
 console.log('island preload ok');

 // title-warm guard (Dec 1 2026): the title warm arms only when no title-warm death of this build, no crash mark, no pre-built failure; fl_title=1 forces
 for(const [tag,o,want] of [['clean',{},'fl:title-arm'],['died',{twDied:1},'fl:title-off died'],['crash-marked',{crash:1},'fl:title-off crash'],['pre-built failure',{pbFail:1},'fl:title-off pb'],
   ['died + fl_title=1',{twDied:1,search:'?fl_title=1'},'fl:title-arm'],['crash + fl_title=1',{crash:1,search:'?fl_title=1'},'fl:title-arm']]){
  const env=fakeBrowser({connection:{effectiveType:'4g'}});Object.assign(env,{flTitle:true},o);const P=loadPreload(env,fakeGame(env));P.prefetchIslandNow();await env.flush();
  const b=(env.log.boot||[]).filter(m=>m.startsWith('fl:title'));assert.deepEqual(b,[want],`title warm ${tag}: ${want}`);}
})().catch(e=>{console.error(e);process.exit(1);});
