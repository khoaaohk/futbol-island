// release-2 (Dec 1 2026): the pre-built island is the DEFAULT. lib/prebuiltPath.ts: the one "wanted?" resolver, the failure record
// (fi2-pb-fail-v1, per build id, 2 = device build), the died-in-pre-built mark (fi2-pb-loading-v1, device build once), the path that the
// memory switches follow, and every call site uses the resolver (no raw `get('prebuilt')==='1'` left). Run: node tests/prebuilt-path.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript');
const src=f=>fs.readFileSync(path.join(base,f),'utf8');
function load(f,env={},c=null){if(c&&c[f])return c[f];const m={exports:{}};if(c)c[f]=m.exports;const code=ts.transpileModule(src(f),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const saved={...process.env};Object.assign(process.env,env);try{new Function('exports','module','require','process',code)(m.exports,m,id=>id.startsWith('.')?load(path.join(path.dirname(f),id)+'.ts',env,c):req(id),process);}finally{for(const k of Object.keys(env))if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k];}return m.exports;}
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok   '+name);};
const P=load('lib/prebuiltPath.ts');
const R=(o)=>P.resolvePrebuilt({search:'',env:'',classic:false,build:'B1',fail:null,died:false,defaultOn:true,...o});

ok('ROLLOUT: P6 flipped ON for everyone (rc-lag2, owner Dec 2: PREBUILT_DEFAULT_ON=true); the dark rules (pb_all=0 / defaultOn false) stay as before; rollback = that one constant',()=>{
 assert.equal(P.PREBUILT_DEFAULT_ON,true,'rc-lag2: on for everyone');assert.match(src('lib/prebuiltPath.ts'),/^export const PREBUILT_DEFAULT_ON=true;$/m);
 assert.deepEqual(P.resolvePrebuilt({search:'',env:'',classic:false,build:'B1'}),{on:true,why:'default'},'no defaultOn input = the constant = on');
 const D=o=>P.resolvePrebuilt({search:'',env:'',classic:false,build:'B1',defaultOn:false,...o});
 assert.deepEqual(D({}),{on:false,why:'dark'});assert.deepEqual(D({search:'?prebuilt=1'}),{on:true,why:'forced'});assert.deepEqual(D({env:'1'}),{on:true,why:'default'});
 assert.deepEqual(D({search:'?prebuilt=0',env:'1'}),{on:false,why:'param'});assert.deepEqual(D({classic:true,search:'?prebuilt=1'}),{on:false,why:'classic'});
 assert.deepEqual(D({defaultOn:true}),{on:true,why:'default'},'after the flip');
});
ok('resolver (default ON state): default ON; ?prebuilt=0 / env 0 / classic / 2 failures this build / died = off; ?prebuilt=1 forces (not classic)',()=>{
 assert.deepEqual(R({}),{on:true,why:'default'});
 assert.deepEqual(R({search:'?look=comic&x=1'}),{on:true,why:'default'});
 assert.deepEqual(R({search:'?prebuilt=0'}),{on:false,why:'param'});
 assert.deepEqual(R({env:'0'}),{on:false,why:'env'});assert.deepEqual(R({env:' 0 '}),{on:false,why:'env'});assert.equal(R({env:'1'}).on,true);assert.equal(R({env:'false'}).on,true);
 assert.deepEqual(R({classic:true}),{on:false,why:'classic'});assert.deepEqual(R({classic:true,search:'?prebuilt=1'}),{on:false,why:'classic'});
 assert.deepEqual(R({fail:{b:'B1',n:2,r:'integrity'}}),{on:false,why:'failed'});
 assert.equal(R({fail:{b:'B1',n:1,r:'integrity'}}).on,true,'one failure: still tried');
 assert.equal(R({fail:{b:'B0',n:9,r:'integrity'}}).on,true,'another build: fresh try');
 assert.deepEqual(R({died:true}),{on:false,why:'died'});
 for(const o of [{env:'0'},{fail:{b:'B1',n:5,r:'x'}},{died:true}])assert.deepEqual(R({...o,search:'?prebuilt=1'}),{on:true,why:'forced'});
 assert.equal(R({search:'?prebuilt=0',env:'1'}).on,false);assert.equal(R({search:'?prebuilt=2'}).on,true,'other values = default');
});
ok('failure record: per build, capped, reasons; ignored reasons are not counted',()=>{
 let r=P.bumpFailRecord(null,'B1','integrity');assert.deepEqual(r,{b:'B1',n:1,r:'integrity'});
 r=P.bumpFailRecord(r,'B1','stream');assert.deepEqual(r,{b:'B1',n:2,r:'stream'});
 assert.deepEqual(P.bumpFailRecord(r,'B2','keys'),{b:'B2',n:1,r:'keys'},'a new build starts again');
 assert.equal(P.parseFailRecord('{bad'),null);assert.equal(P.parseFailRecord(null),null);assert.deepEqual(P.parseFailRecord(JSON.stringify(r)),r);
 for(const k of ['aborted','no-manifest','slow'])assert.ok(P.PB_FAIL_IGNORED.includes(k));
 assert.equal(P.PB_FAIL_KEY,'fi2-pb-fail-v1');assert.equal(P.PB_FAIL_LIMIT,2);
});
function page(search,{env={},store=new Map(),look='comic',flipped=false}={}){
 if(!flipped&&env.NEXT_PUBLIC_PREBUILT_DEFAULT===''&&!/pb_all=/.test(search))search+=(search?'&':'?')+'pb_all=0';// rc-lag2 flip: the 'dark build' rows = today's rules = &pb_all=0
 const ls={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const g=globalThis.window;globalThis.window={location:{search,hostname:'localhost'},localStorage:ls};
 const c={},M=load('lib/prebuiltPath.ts',{NEXT_PUBLIC_BUILD_ID:'B1',NEXT_PUBLIC_LOOK_DEFAULT:look,NEXT_PUBLIC_PREBUILT_DEFAULT:'1',...env},c);
 return {M,S:c['lib/playSession.ts'],store,done:()=>{globalThis.window=g;}};}
ok('page: two recorded failures in this build = device build until the build id changes; ignored reasons do not count',()=>{
 const store=new Map();
 for(let i=0;i<2;i++){const p=page('',{store});assert.equal(p.M.prebuiltWanted(),true,'try '+i);p.M.recordPrebuiltFailure('aborted');p.M.recordPrebuiltFailure('no-manifest');p.M.recordPrebuiltFailure('integrity');p.done();}
 assert.deepEqual(JSON.parse(store.get('fi2-pb-fail-v1')),{b:'B1',n:2,r:'integrity'});
 let p=page('',{store});assert.equal(p.M.prebuiltWanted(),false);assert.equal(p.M.prebuiltDecision().why,'failed');assert.equal(p.M.prebuiltPath(),'device');p.done();
 p=page('?prebuilt=1',{store});assert.equal(p.M.prebuiltWanted(),true,'forced');p.done();
 p=page('',{store,env:{NEXT_PUBLIC_BUILD_ID:'B2'}});assert.equal(p.M.prebuiltWanted(),true,'new build');p.done();
});
ok('fastload-2 fix (verify B2): a death during the TITLE warm (no Play), building or parked, writes no pre-built mark: n=0; after Play it counts once',()=>{
 for(const parked of [false,true]){const store=new Map();
  let p=page('',{store});p.S.markIdleLoad(globalThis.window.localStorage,null);p.M.prebuiltDecision();p.M.setPrebuiltPath('packs');if(parked)p.S.parkLoading();
  assert.equal(store.has('fi2-pb-loading-v1'),false,'title warm decided packs: stashed, not written');p.done();// killed on the title
  p=page('',{store});assert.equal(p.M.prebuiltWanted(),true,'next load: still pre-built');assert.notEqual(p.M.prebuiltDecision().why,'died');assert.equal(store.has('fi2-pb-fail-v1'),false,'no failure record (n=0)');
  p.S.markIdleLoad(globalThis.window.localStorage,null);p.M.setPrebuiltPath('packs');if(parked)p.S.parkLoading();p.S.markLoadStart(Date.now(),globalThis.window.localStorage,null);
  assert.ok(String(store.get('fi2-pb-loading-v1')).startsWith('B1'),'Play: the pre-built mark is written at the tap');{const keep=new Map(store);p.S.clearLoading(globalThis.window.localStorage);/* stops the heartbeat timer */for(const [k,v] of keep)store.set(k,v);}p.done();// killed after Play
  p=page('',{store});assert.equal(p.M.prebuiltDecision().why,'died','a death after Play counts');assert.deepEqual(JSON.parse(store.get('fi2-pb-fail-v1')),{b:'B1',n:1,r:'died'},'once');p.done();}
});
ok('page: a death while loading pre-built = the device build ONCE (and one failure); a device-path death changes nothing',()=>{
 const store=new Map();
 let p=page('',{store});assert.equal(p.M.prebuiltWanted(),true);p.M.setPrebuiltPath('packs');assert.equal(store.get('fi2-pb-loading-v1'),'B1');p.done();// the page dies here
 p=page('',{store});assert.equal(p.M.prebuiltWanted(),false);assert.equal(p.M.prebuiltDecision().why,'died');assert.equal(store.has('fi2-pb-loading-v1'),false);
 assert.deepEqual(JSON.parse(store.get('fi2-pb-fail-v1')),{b:'B1',n:1,r:'died'});p.done();
 p=page('',{store});assert.equal(p.M.prebuiltWanted(),true,'once only');p.M.setPrebuiltPath('packs');p.M.clearPrebuiltLoading();p.done();// stable: no mark
 p=page('',{store});assert.equal(p.M.prebuiltWanted(),true);p.M.setPrebuiltPath('packs');p.M.setPrebuiltPath('device');assert.equal(store.has('fi2-pb-loading-v1'),false,'fallback clears the mark');p.done();
 p=page('',{store});assert.equal(p.M.prebuiltWanted(),true,'device death: no change');p.done();
 store.set('fi2-pb-loading-v1','B0');p=page('',{store});assert.equal(p.M.prebuiltWanted(),true,'a mark from another build: fresh try');p.done();
});
ok('page (dark build): no env, no param = device path from the start, no mark, no record; ?prebuilt=1 = wanted',()=>{
 const store=new Map();let p=page('',{store,env:{NEXT_PUBLIC_PREBUILT_DEFAULT:'',NEXT_PUBLIC_PREBUILT_RESCUE:'0'}});assert.equal(p.M.prebuiltWanted(),false);assert.equal(p.M.prebuiltDecision().why,'dark');assert.equal(p.M.prebuiltPath(),'device');assert.equal(store.size,0);p.done();
 p=page('?prebuilt=1',{store,env:{NEXT_PUBLIC_PREBUILT_DEFAULT:'',NEXT_PUBLIC_PREBUILT_RESCUE:'0'}});assert.equal(p.M.prebuiltWanted(),true);assert.equal(p.M.prebuiltPath(),'undecided');p.done();
});
ok('rc-lag2 FLIP (owner Dec 2): no env, no param = the ready-made island for every device (why default); &pb_all=0 = today\'s dark rules',()=>{
 const E={NEXT_PUBLIC_PREBUILT_DEFAULT:'',NEXT_PUBLIC_PREBUILT_RESCUE:'0'};
 let p=page('',{env:E,flipped:true});assert.equal(p.M.prebuiltWanted(),true);assert.equal(p.M.prebuiltDecision().why,'default');p.done();
 p=page('?pb_all=0',{env:E,flipped:true});assert.equal(p.M.prebuiltWanted(),false);assert.equal(p.M.prebuiltDecision().why,'dark');p.done();
 p=page('?prebuilt=0',{env:E,flipped:true});assert.equal(p.M.prebuiltWanted(),false);p.done();
 p=page('',{env:{...E,NEXT_PUBLIC_PREBUILT_DEFAULT:'0'},flipped:true});assert.equal(p.M.prebuiltWanted(),false,'kill switch still wins');p.done();
});
ok('page: classic look, ?prebuilt=0 and the kill switch = device path from the start',()=>{
 for(const [q,env,look] of [['?look=classic',{},'comic'],['',{},''],['?prebuilt=0',{},'comic'],['',{NEXT_PUBLIC_PREBUILT_DEFAULT:'0'},'comic']]){
  const p=page(q,{env,look});assert.equal(p.M.prebuiltWanted(),false,q+JSON.stringify(env)+look);assert.equal(p.M.prebuiltPath(),'device');assert.equal(p.M.prebuiltPathPacks(),false);p.done();}
 const p=page('',{env:{NEXT_PUBLIC_PREBUILT_DEFAULT:'0'}});assert.equal(p.M.prebuiltDecision().why,'env');p.done();
});
ok('memory switches follow the path: freeup / slices / calm / links + mem_kit on only on the packs path',()=>{
 const store=new Map(),p=page('',{store});const S=load('lib/memSwitches.ts'),V=load('lib/graphics/vertexPack.ts');
 // the loaded copies share no state with p.M: use their own prebuiltPath module through memOnAt / the URL parts
 for(const k of ['freeup','slices','calm','links']){assert.equal(S.memOnAt(k,'',true),true,k);assert.equal(S.memOnAt(k,'',false),false,k);assert.equal(S.memOnAt(k,'?prebuilt=0',true),false,k);}
 assert.equal(V.memOn('kit',''),false,'kit: path undecided = off');assert.equal(V.memOn('kit','?mem_kit=1'),true);assert.equal(V.memOn('kit','?prebuilt=1'),false,'the param alone no longer turns kit on');
 p.done();
});
ok('wiring: every former ?prebuilt=1 check uses the resolver / the path; the outcomes are recorded',()=>{
 for(const f of ['components/root/gameLoader.ts','components/root/islandPreload.ts','components/landing/waterLaunch.ts','components/IslandReturnWarm.tsx','lib/memSwitches.ts','lib/graphics/vertexPack.ts','lib/town/prebuiltIsland.ts','components/Town.tsx']){
  const s=src(f);assert.doesNotMatch(s,/get\('prebuilt'\)===?'1'/,f);}
 for(const f of ['components/root/gameLoader.ts','components/root/islandPreload.ts','components/landing/waterLaunch.ts','components/IslandReturnWarm.tsx'])assert.match(src(f),/prebuiltWanted\(\)/,f);
 const pi=src('lib/town/prebuiltIsland.ts');
 assert.match(pi,/on=prebuiltWanted\(\)&&comicOn\(\)&&typeof fetch==='function';\}catch\{on=false;\}phase=on\?'idle':'off';if\(!on\)\{setPrebuiltPath\('device'\);if\(prebuiltDecision\(\)\.why==='env'\)void pruneIslandCaches\(''\);/);
 assert.match(pi,/phase='failed';why=reason;setPrebuiltPath\('device'\);recordPrebuiltFailure\(reason\);try\{countStability\('pb_fallback'\);\}catch\{\}/);
 assert.match(pi,/why='slow';setPrebuiltPath\('device'\);try\{countStability\('pb_choose_device'\);\}catch\{\}/);
 assert.match(pi,/phase='ready';setPrebuiltPath\('packs'\);/);assert.match(pi,/countStability\('pb_ok'\)/);
 const list=/STABILITY_IDS:readonly string\[\]='([^']+)'\.split\(' '\)/.exec(src('lib/analytics/countIds.ts'))[1].split(' '),names=src('lib/analytics/countNames.ts');for(const e of ['pb_ok','pb_fallback','pb_choose_device']){assert.ok(list.includes(e),e+' is counted');assert.match(names,new RegExp(`\\['${e}',`),e+' has a name (since Dec 2026 in a file that only the admin loads)');}
 const ps=src('lib/playSession.ts');assert.match(ps,/export function clearLoading\(.*clearPbLoading\(l\)/,'cleared with the load flag');assert.match(ps,/export function markStable[^\n]*clearLoading\(l\)/,'stable');assert.match(ps,/export function markSteppingUp[^\n]*clearLoading\(l\)/,'step-up');assert.match(ps,/function hideLoad\(\)\{[^\n]*PB_LOADING_KEY/,'hidden / pagehide: taken down (and back when shown: crashmark-fix)');
 const snap=src('lib/saves/snapshot.ts');assert.match(snap,/'fi2-pb-fail-v1','fi2-pb-loading-v1'/);
 assert.match(src('components/Town.tsx'),/const pbLine=\(prebuiltOn\(\)\|\|prebuiltState\(\)==='failed'\)&&\(!isProductionHost\(window\.location\.hostname\)\|\|/);
});
ok('first visit (FIRST-VISIT-BYTES-DEC1 finding A): no pack byte before the game JS, a device choice aborts the prefetch mid-request, background prefetch only after interactive on a fast line',()=>{
 const pre=src('components/root/islandPreload.ts'),pi=src('lib/town/prebuiltIsland.ts'),ip=src('lib/town/islandPacks.ts'),gl=src('components/root/gameLoader.ts');
 assert.match(pre,/onGameModuleLoaded\(\(\)=>\{if\(ac\.signal\.aborted\)/);assert.match(pre,/if\(c\.sure&&!c\.packs\)\{bootMark\(\('pb:prefetch-skip '/);
 assert.match(gl,/export function onGameModuleLoaded\(fn:\(\)=>void\)\{if\(loaded\)fn\(\);else loadedFns\.push\(fn\);\}/);assert.doesNotMatch(gl.slice(gl.indexOf('function onGameModuleLoaded'),gl.indexOf('function onGameModuleLoaded')+120),/import\(/);
 assert.match(pi,/holdPrefetch\(\);abortPrefetch\(\);/);assert.match(pi,/whenInteractive\(\(\)=>setTimeout\(/);
 assert.match(ip,/o=\{\.\.\.o,signal:own\.signal,stallMs:o\.stallMs\?\?15000\};/);assert.match(ip,/export function abortPrefetch\(\)\{pfAbort\?\.abort\(\);\}/);
 assert.match(src('components/Town.tsx'),/calmQ\(\)\.open\(\);noteInteractive\(\);/);
 // the rule itself (pure part of prebuiltIsland is heavy to load: re-evaluate the function text)
 const fn=pi.slice(pi.indexOf('export function bgPrefetchAllowed'),pi.indexOf('return dl>=BG_MIN_MBPS;}')+'return dl>=BG_MIN_MBPS;}'.length).replace('export ','').replace(/:ConnInfo\|null/,'').replace(/:\{bytes:number;ms:number\}=prefetchMeter\(\)/,'').replace('):boolean{','){');
 const f=new Function('BG_MIN_MBPS',fn+';return bgPrefetchAllowed;')(6),M0={bytes:0,ms:0};
 assert.equal(f({downlink:10},M0),true);assert.equal(f({downlink:5},M0),false);assert.equal(f({downlink:50,saveData:true},M0),false);assert.equal(f({downlink:50,effectiveType:'3g'},M0),false);
 assert.equal(f(null,M0),false,'no data = no');assert.equal(f(null,{bytes:1e6,ms:1000}),true,'8 Mbps measured');assert.equal(f(null,{bytes:1e6,ms:2000}),false,'4 Mbps measured');
});
ok('a connection that already says device: no island request at all (connSaysDevice, before current.json)',()=>{
 const sig=src('lib/town/prebuiltSignals.ts');const body=sig.slice(sig.indexOf('export function connSaysDevice'));const fnTxt=body.slice(0,body.indexOf('return null;}catch{return null;}}')+'return null;}catch{return null;}}'.length).replace('export ','').replace(/:string\|null/,'').replace(/navigator as unknown as \{connection\?:\{effectiveType\?:string;downlink\?:number;saveData\?:boolean\}\}/,'navigator');
 const f=(c,warm=false)=>new Function('navigator','packsWarmSeen',fnTxt+';return connSaysDevice();')({connection:c},()=>warm);
 assert.equal(f(undefined),null);assert.equal(f({downlink:1.45}),'downlink 1.45');assert.equal(f({downlink:7.7}),null);assert.equal(f({saveData:true,downlink:10}),'savedata');assert.equal(f({effectiveType:'3g',downlink:10}),'ect-3g');
 assert.match(src('lib/town/prebuiltIsland.ts'),/const early=chooseOn\(\)\?connSaysDevice\(!!memoryWhyNow\(\)\):null;if\(early\)\{beacon\(\('pb:choose device early '/);assert.match(src('components/root/islandPreload.ts'),/const early=connSaysDevice\(!!memoryWhyNow\(\)\);if\(early\)\{bootMark\(\('pb:prefetch-skip '/);
});
ok('rc-23: a WARM device skips the early speed rules (pb:off slow on a warm offline reload: Chrome said 3g on a busy Mac)',()=>{
 const E={NEXT_PUBLIC_PREBUILT_DEFAULT:'',NEXT_PUBLIC_PREBUILT_RESCUE:'0'},nav=Object.getOwnPropertyDescriptor(globalThis,'navigator');
 const setNav=v=>Object.defineProperty(globalThis,'navigator',{value:v,configurable:true,writable:true});
 try{setNav({connection:{effectiveType:'3g',downlink:10,rtt:400},userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/158.0.0.0',maxTouchPoints:0,deviceMemory:8});
  let p=page('',{env:E,flipped:true});assert.equal(p.M.prebuiltDecision().why,'slow','cold + 3g: the device build (unchanged)');assert.equal(p.M.prebuiltSlowWhy(),'ect-3g');p.done();
  const store=new Map([['fi2-pb-warm-v1','1']]);p=page('',{env:E,flipped:true,store});assert.equal(p.M.prebuiltDecision().why,'default','warm + 3g: the packs (from the cache)');p.done();}
 finally{if(nav)Object.defineProperty(globalThis,'navigator',nav);else delete globalThis.navigator;}
 const sig=src('lib/town/prebuiltSignals.ts');const body=sig.slice(sig.indexOf('export function connSaysDevice'));const fnTxt=body.slice(0,body.indexOf('return null;}catch{return null;}}')+'return null;}catch{return null;}}'.length).replace('export ','').replace(/:string\|null/,'').replace(/navigator as unknown as \{connection\?:\{effectiveType\?:string;downlink\?:number;saveData\?:boolean\}\}/,'navigator');
 const f=(c,warm)=>new Function('navigator','packsWarmSeen',fnTxt+';return connSaysDevice();')({connection:c},()=>warm);
 assert.equal(f({effectiveType:'3g',downlink:10},false),'ect-3g');assert.equal(f({effectiveType:'3g',downlink:10},true),null,'warm: ask the manifest');
});
ok('RESCUE switch (PREBUILT_RESCUE_ON, shipped true): pre-built only for a device that just failed on the device build',()=>{
 assert.equal(P.PREBUILT_RESCUE_ON,true,'rescue ON since Dec 1 (push 2)');assert.match(src('lib/prebuiltPath.ts'),/^export const PREBUILT_RESCUE_ON=true;$/m);
 const D=o=>P.resolvePrebuilt({search:'',env:'',classic:false,build:'B1',defaultOn:false,...o}),F2={b:'B1',n:2,r:'died'};
 assert.deepEqual(D({rescueOn:false,crashed:true}),{on:false,why:'dark'},'rescue off: dark = today, even with a crash mark');
 assert.deepEqual(D({}),{on:false,why:'dark'},'shipped (constant true): unmarked device = dark');
 assert.deepEqual(D({crashed:true}),{on:true,why:'rescue'},'shipped: crash-marked device = rescue');
 assert.deepEqual(D({crashed:true,fail:F2}),{on:false,why:'failed'},'shipped: mark + 2 failures = device');
 assert.deepEqual(D({crashed:true,search:'?prebuilt=0'}),{on:false,why:'param'},'shipped: ?prebuilt=0');
 assert.deepEqual(D({rescueOn:true}),{on:false,why:'dark'},'rescue on, no mark: dark');
 assert.deepEqual(D({rescueOn:true,crashed:true}),{on:true,why:'rescue'},'rescue on + mark: packs wanted');
 assert.deepEqual(D({rescueOn:true,crashed:true,fail:F2}),{on:false,why:'failed'},'+ fail record: device');
 assert.deepEqual(D({rescueOn:true,crashed:true,died:true}),{on:true,why:'rescue'},'flip-2: died in pre-built (counted in fail): stays pre-built');assert.deepEqual(D({rescueOn:true,rescued:true,died:true}),{on:true,why:'rescued'});assert.deepEqual(D({rescueOn:true,rescued:true,died:true,fail:F2}),{on:false,why:'failed'},'at the limit: device');
 assert.deepEqual(D({rescueOn:true,crashed:true,search:'?prebuilt=0'}),{on:false,why:'param'});
 assert.deepEqual(D({rescueOn:true,crashed:true,env:'0'}),{on:false,why:'env'},'kill switch wins');
 assert.deepEqual(D({rescueEnv:'1',crashed:true}),{on:true,why:'rescue'},'NEXT_PUBLIC_PREBUILT_RESCUE=1');assert.deepEqual(D({rescueOn:true,rescueEnv:'0',crashed:true}),{on:false,why:'dark'},'=0');
 assert.deepEqual(D({rescueOn:true,crashed:true,classic:true}),{on:false,why:'classic'});
 // the page reads a crash mark of THIS build only (crashBuildReset first) or this tab's load death
 assert.match(src('lib/prebuiltPath.ts'),/if\(re==='1'\|\|\(re!=='0'&&PREBUILT_RESCUE_ON\)\)try\{crashBuildReset\(l\);crashed=crashLevel\(l\)>0\|\|window\.sessionStorage\.getItem\(DIED_KEY\)==='load';/);
 assert.match(src('lib/prebuiltPath.ts'),/RESCUE_ENV=process\.env\.NEXT_PUBLIC_PREBUILT_RESCUE\?\?'';/);
});
ok('crashmark-fix: a device that needed rescue STAYS on the pre-built island for the build (iPhone XS Dec 1: die -> rescue -> 120 s cleared the mark -> device build -> died)',()=>{
 const E={NEXT_PUBLIC_PREBUILT_DEFAULT:'',NEXT_PUBLIC_PREBUILT_RESCUE:'1'};
 for(const ua of ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1','Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36']){
  const store=new Map([['fi2-crash-v1','1'],['fi2-crash-build-v1','B1']]);const P2=(q='',env=E)=>{const pg=page(q,{store,env});globalThis.window.navigator={userAgent:ua};return pg;};
  let p=P2();assert.deepEqual(p.M.prebuiltDecision(),{on:true,why:'rescue'},'death -> rescue');p.M.setPrebuiltPath('packs');p.M.notePrebuiltStable(globalThis.window.localStorage);p.M.clearPrebuiltLoading(globalThis.window.localStorage);p.done();
  assert.equal(store.get('fi2-pb-rescued-v1'),'B1','a stable rescue load is remembered (build id)');
  store.delete('fi2-crash-v1');// 120 s of play: clearCrashMark (sharpness / card back to normal)
  p=P2();assert.deepEqual(p.M.prebuiltDecision(),{on:true,why:'rescued'},'next visit: still the pre-built island ('+ua.slice(13,20)+')');p.M.setPrebuiltPath('packs');p.M.notePrebuiltStable(globalThis.window.localStorage);p.M.clearPrebuiltLoading(globalThis.window.localStorage);p.done();
  p=P2();p.M.setPrebuiltPath('device');p.M.notePrebuiltStable(globalThis.window.localStorage);p.M.clearPrebuiltLoading(globalThis.window.localStorage);p.done();assert.equal(store.get('fi2-pb-rescued-v1'),'B1','kept');
  p=P2('?prebuilt=0');assert.equal(p.M.prebuiltWanted(),false);p.done();assert.equal(store.has('fi2-pb-rescued-v1'),false,'?prebuilt=0 clears it');
  store.set('fi2-pb-rescued-v1','B1');p=P2('',{...E,NEXT_PUBLIC_BUILD_ID:'B2'});assert.deepEqual(p.M.prebuiltDecision(),{on:false,why:'dark'},'new build: the flag is gone');p.done();assert.equal(store.has('fi2-pb-rescued-v1'),false);
  store.set('fi2-pb-rescued-v1','B1');store.set('fi2-pb-fail-v1',JSON.stringify({b:'B1',n:2,r:'died'}));p=P2();assert.equal(p.M.prebuiltWanted(),false,'two pre-built failures: device');p.done();assert.equal(store.has('fi2-pb-rescued-v1'),false,'and the flag is cleared');
  store.clear();p=P2();assert.deepEqual(p.M.prebuiltDecision(),{on:false,why:'dark'},'never rescued, no mark: dark');p.M.setPrebuiltPath('device');p.M.notePrebuiltStable(globalThis.window.localStorage);p.M.clearPrebuiltLoading(globalThis.window.localStorage);p.done();assert.equal(store.has('fi2-pb-rescued-v1'),false,'a device-build success writes nothing');}
 assert.match(src('lib/playSession.ts'),/clearLoading\(l\);decayCrashMark\(l\);try\{stableHook\?\.\(\);\}catch\{\}\}/,'markStable tells prebuiltPath');
 assert.match(src('lib/prebuiltPath.ts'),/registerStableHook\(\(\)=>notePrebuiltStable\(\)\)/);
 const D=o=>P.resolvePrebuilt({search:'',env:'',classic:false,build:'B1',defaultOn:false,...o});assert.deepEqual(D({rescueOn:true,rescued:true}),{on:true,why:'rescued'});assert.deepEqual(D({rescueOn:false,rescued:true}),{on:false,why:'dark'},'rescue off: nothing');
});
ok('page (dark build, NEXT_PUBLIC_PREBUILT_RESCUE=1): a crash mark of THIS build = wanted (rescue); an older build\'s mark is cleared first',()=>{
 const E={NEXT_PUBLIC_PREBUILT_DEFAULT:'',NEXT_PUBLIC_PREBUILT_RESCUE:'1'};
 let store=new Map([['fi2-crash-v1','1'],['fi2-crash-build-v1','B1']]);let p=page('',{store,env:E});assert.deepEqual(p.M.prebuiltDecision(),{on:true,why:'rescue'});p.done();
 store=new Map([['fi2-crash-v1','1'],['fi2-crash-build-v1','B0']]);p=page('',{store,env:E});assert.equal(p.M.prebuiltDecision().why,'dark','old build mark: cleared, dark');assert.equal(store.has('fi2-crash-v1'),false);p.done();
 store=new Map([['fi2-crash-v1','1'],['fi2-crash-build-v1','B1']]);p=page('',{store,env:{NEXT_PUBLIC_PREBUILT_DEFAULT:'',NEXT_PUBLIC_PREBUILT_RESCUE:'0'}});assert.equal(p.M.prebuiltDecision().why,'dark','env rescue=0: dark even with a mark');p.done();
});
ok('page (SHIPPED state: constant true, no rescue env): unmarked = dark/device; mark of this build = rescue; older mark cleared; ?prebuilt=0 and failure record win',()=>{
 const E={NEXT_PUBLIC_PREBUILT_DEFAULT:''};
 let store=new Map();let p=page('',{store,env:E});assert.deepEqual(p.M.prebuiltDecision(),{on:false,why:'dark'});assert.equal(p.M.prebuiltWanted(),false);assert.equal(p.M.prebuiltPath(),'device');console.log('unmarked /play store keys:',JSON.stringify([...store.keys()]));p.done();
 store=new Map([['fi2-crash-v1','1'],['fi2-crash-build-v1','B1']]);p=page('',{store,env:E});assert.deepEqual(p.M.prebuiltDecision(),{on:true,why:'rescue'});p.done();
 store=new Map([['fi2-crash-v1','1'],['fi2-crash-build-v1','B0']]);p=page('',{store,env:E});assert.equal(p.M.prebuiltWanted(),false,'older build mark: not wanted');assert.equal(store.has('fi2-crash-v1'),false);p.done();
 store=new Map([['fi2-crash-v1','1'],['fi2-crash-build-v1','B1']]);p=page('?prebuilt=0',{store,env:E});assert.equal(p.M.prebuiltDecision().why,'param');p.done();
});
ok('MEMORY rule (release-2 Dec 1): who counts as memory-constrained; the early skip and both choosers take it',()=>{
 const S=load('lib/town/prebuiltSignals.ts'),W=o=>S.memoryWhy({family:'desktop',crash:0,died:false,search:'',...o});
 assert.equal(W({}),null);assert.equal(W({family:'iphone_61'}),'ios');assert.equal(W({family:'ipad_large'}),'ios');assert.equal(W({family:'android_phone',deviceMemory:4}),'mem4');
 assert.equal(W({family:'android_phone',deviceMemory:8}),null);assert.equal(W({crash:1}),'crash');assert.equal(W({died:true}),'died');
 assert.equal(W({family:'iphone_61',search:'?prebuilt=1&pb_choose=speed'}),null,'&pb_choose=speed = the old speed-only rule');
 const sig=src('lib/town/prebuiltSignals.ts');const body=sig.slice(sig.indexOf('export function connSaysDevice'));const fnTxt=body.slice(0,body.indexOf('return null;}catch{return null;}}')+'return null;}catch{return null;}}'.length).replace('export ','').replace(/:string\|null/,'').replace(/navigator as unknown as \{connection\?:\{effectiveType\?:string;downlink\?:number;saveData\?:boolean\}\}/,'navigator');
 const f=(c,mem,warm=false)=>new Function('navigator','packsWarmSeen',fnTxt+';return connSaysDevice('+mem+');')({connection:c},()=>warm);
 assert.equal(f({effectiveType:'3g',downlink:1},true),null,'memory: 3g asks the manifest');assert.equal(f({downlink:1.45},true),null);assert.equal(f({effectiveType:'2g'},true),'ect-2g');assert.equal(f({saveData:true},true),'savedata');
 assert.equal(f({effectiveType:'3g'},false),'ect-3g','others unchanged');
 const pi=src('lib/town/prebuiltIsland.ts'),pre=src('components/root/islandPreload.ts');
 assert.match(pi,/connSaysDevice\(!!memoryWhyNow\(\)\)/);assert.match(pi,/choosePackPath\(\{total:m\.bytes,cached,conn,meter:prefetchMeter\(\),memory:memoryWhyNow\(\)(?:,area:!!m\.full)?(?:,all,cpu:all\?cpuFactor\(\):null)?\}\)/);
 assert.match(pi,/beacon\(\('pb:choose device '\+\(c\.reason\.startsWith\('very-slow'\)\?'':'slow '\)\+c\.reason\)/);assert.match(pi,/notePackProgress\(progress\)/);
 assert.match(pre,/connSaysDevice\(!!memoryWhyNow\(\)\)/);assert.match(pre,/conn:connNow\(\),memory:memoryWhyNow\(\)(?:,area:!!m\.full)?(?:,all:pbAllActive\(\),cpu:pbAllActive\(\)\?cpuFactor\(\):null)?\}\)/);
 // the fill: bytes keep the water moving on the pre-built path only (null = the live fill)
 assert.match(src('components/landing/waterLaunch.ts'),/const pk=pbFill&&prebuiltPath\(\)!=='device'\?packProgress\(\)\?\?0:null;/);
});
ok('bake: world JSON named by content and cached immutable',()=>{assert.match(src('scripts/bake-island-data.cjs'),/file=`\$\{name\}-\$\{sha1\}\.json\.gz`/);assert.match(src('next.config.mjs'),/\(\?:gameplay\|chunks-meta\)-\[0-9a-f\]\{12\}\\\\\.json\\\\\.gz\)', headers: \[\{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' \}/);});
ok('iOS DEFAULT (flip-2, owner Dec 1 "all iphones"): PREBUILT_IOS_ON=true, PREBUILT_DEFAULT_ON stays false; iPhone / iPad = wanted (why ios), Android / desktop = dark; every override wins',()=>{
 assert.equal(P.PREBUILT_DEFAULT_ON,true/* rc-lag2 flip; the iOS rule below = the dark (pb_all=0) rules */);assert.equal(P.PREBUILT_IOS_ON,true);assert.match(src('lib/prebuiltPath.ts'),/^export const PREBUILT_IOS_ON=true;$/m);
 const D=o=>P.resolvePrebuilt({search:'',env:'',classic:false,build:'B1',defaultOn:false,...o}),F2={b:'B1',n:2,r:'stall'};
 assert.deepEqual(D({ios:true}),{on:true,why:'ios'});assert.deepEqual(D({ios:false}),{on:false,why:'dark'},'Android / desktop');
 assert.deepEqual(D({ios:true,search:'?prebuilt=0'}),{on:false,why:'param'});assert.deepEqual(D({ios:true,env:'0'}),{on:false,why:'env'},'kill switch');
 assert.deepEqual(D({ios:true,classic:true}),{on:false,why:'classic'});assert.deepEqual(D({ios:true,fail:F2}),{on:false,why:'failed'});assert.deepEqual(D({ios:true,died:true}),{on:true,why:'ios'},'flip-2: a death stays pre-built (counted)');assert.deepEqual(D({ios:true,died:true,fail:F2}),{on:false,why:'failed'});
 assert.deepEqual(D({ios:true,fail:{...F2,b:'B0'}}),{on:true,why:'ios'},'an older build\'s record = a fresh try');
 assert.deepEqual(D({ios:true,iosEnv:'0'}),{on:false,why:'dark'},'NEXT_PUBLIC_PREBUILT_IOS=0');assert.deepEqual(D({ios:false,search:'?prebuilt=1'}),{on:true,why:'forced'},'?prebuilt=1 still forces');
 assert.deepEqual(D({ios:true,iosOn:false}),{on:false,why:'dark'});assert.deepEqual(D({ios:true,iosOn:false,iosEnv:'1'}),{on:true,why:'ios'},'NEXT_PUBLIC_PREBUILT_IOS=1');
 // the page: the device family from the real navigator (lib/analytics/deviceFamily.ts, the memory rule's test)
 const UA={iphone:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  ipados:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  android:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  desktop:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'};
 const dev=(ua,touch,w,h,fn)=>{const keep={};for(const k of ['navigator','matchMedia','screen'])keep[k]=Object.getOwnPropertyDescriptor(globalThis,k);
  Object.defineProperty(globalThis,'navigator',{value:{userAgent:ua,maxTouchPoints:touch,platform:''},configurable:true,writable:true});
  Object.defineProperty(globalThis,'matchMedia',{value:()=>({matches:touch>0}),configurable:true,writable:true});Object.defineProperty(globalThis,'screen',{value:{width:w,height:h},configurable:true,writable:true});
  try{fn();}finally{for(const k of Object.keys(keep))if(keep[k])Object.defineProperty(globalThis,k,keep[k]);else delete globalThis[k];}};
 const E={NEXT_PUBLIC_PREBUILT_DEFAULT:''};
 for(const [k,touch,w,h,want] of [['iphone',5,390,844,true],['ipados',5,820,1180,true],['android',5,412,915,false],['desktop',0,1440,900,false]])dev(UA[k],touch,w,h,()=>{
  const store=new Map();let p=page('',{store,env:E});const d=p.M.prebuiltDecision();assert.deepEqual(d,want?{on:true,why:'ios'}:{on:false,why:'dark'},k);
  assert.equal(p.M.prebuiltPath(),want?'undecided':'device',k+' path');if(!want)assert.deepEqual([...store.keys()].filter(x=>/pb/.test(x)),[],k+': dark writes no pre-built keys');p.done();
  if(want){for(const [q,env,why] of [['?prebuilt=0',E,'param'],['',{NEXT_PUBLIC_PREBUILT_DEFAULT:'0'},'env'],['?look=classic',E,'classic'],['',{...E,NEXT_PUBLIC_PREBUILT_IOS:'0'},'dark']]){p=page(q,{env});assert.equal(p.M.prebuiltDecision().why,why,k+' '+why);assert.equal(p.M.prebuiltWanted(),false);p.done();}
   p=page('',{store:new Map([['fi2-pb-fail-v1',JSON.stringify({b:'B1',n:2,r:'stall'})]]),env:E});assert.equal(p.M.prebuiltDecision().why,'failed',k+' failed');p.done();
   {const st=new Map([['fi2-pb-loading-v1','B1']]);p=page('',{store:st,env:E});assert.deepEqual(p.M.prebuiltDecision(),{on:true,why:'ios'},k+' died #1: still pre-built');assert.equal(JSON.parse(st.get('fi2-pb-fail-v1')).n,1);p.done();
    st.set('fi2-pb-loading-v1','B1');p=page('',{store:st,env:E});assert.deepEqual(p.M.prebuiltDecision(),{on:false,why:'failed'},k+' died #2: device');assert.equal(JSON.parse(st.get('fi2-pb-fail-v1')).n,2);p.done();}}});
});
ok('P6 everyone (pb_all, Dec 2 2026): DARK switch; the decision table per device class x failure state, pb_all on and off',()=>{
 assert.match(src('lib/prebuiltPath.ts'),/^export const PREBUILT_DEFAULT_ON=true;$/m,'the flip is this one constant (+ this pin); rc-lag2: ON');
 assert.equal(P.pbAllFor(''),true,'no param: the constant (rc-lag2: on)');assert.equal(P.pbAllFor('',false),false,'dark constant: off');assert.equal(P.pbAllFor('?pb_all=1'),true);assert.equal(P.pbAllFor('?pb_all=0',true),false,'pb_all=0 after the flip = the dark rules');assert.equal(P.pbAllFor('',true),true,'after the flip');
 const D=(o)=>P.resolvePrebuilt({search:'',env:'',classic:false,build:'B1',defaultOn:false,...o}),ALL=o=>D({defaultOn:P.pbAllFor(o.search??'?pb_all=1'),...o,search:o.search??'?pb_all=1'});
 const F1={b:'B1',n:1,r:'stall'},F2={b:'B1',n:2,r:'stall'};
 // [class, inputs] x [failure state] -> pb_all off, pb_all on
 const T=[
  ['desktop / Android, clean',{},{on:false,why:'dark'},{on:true,why:'default'}],
  ['desktop / Android, 1 failure',{fail:F1},{on:false,why:'dark'},{on:true,why:'default'}],
  ['desktop / Android, 2 failures',{fail:F2},{on:false,why:'dark'},{on:false,why:'failed'}],
  ['desktop / Android, died loading pre-built',{died:true,fail:F1},{on:false,why:'dark'},{on:false,why:'died'}],
  ['desktop / Android, crash mark (rescue)',{crashed:true},{on:true,why:'rescue'},{on:true,why:'default'}],
  ['desktop / Android, crash mark + died',{crashed:true,died:true,fail:F1},{on:true,why:'rescue'},{on:true,why:'rescue'}],
  ['iPhone, clean',{ios:true},{on:true,why:'ios'},{on:true,why:'default'}],
  ['iPhone, died',{ios:true,died:true,fail:F1},{on:true,why:'ios'},{on:true,why:'ios'}],
  ['iPhone, 2 failures',{ios:true,fail:F2},{on:false,why:'failed'},{on:false,why:'failed'}],
 ];
 for(const [k,o,off,on] of T){assert.deepEqual(D(o),off,k+': pb_all off');assert.deepEqual(ALL(o),on,k+': pb_all=1');}
 for(const o of [{},{ios:true}]){assert.deepEqual(ALL({...o,search:'?pb_all=1&prebuilt=0'}),{on:false,why:'param'});assert.deepEqual(ALL({...o,env:'0'}),{on:false,why:'env'},'kill switch wins');assert.deepEqual(ALL({...o,classic:true}),{on:false,why:'classic'});}
 assert.deepEqual(D({search:'?pb_all=0',defaultOn:false}),{on:false,why:'dark'});
 // P6 slow first visit (the early rule's answer, read by prebuiltDecision): the device build from the start = the dark device path
 assert.deepEqual(ALL({slow:'est eta 24.8s dl 3.6 a12.0'}),{on:false,why:'slow'});
 for(const o of [{ios:true},{lowMem:true},{crashed:true},{rescued:true}])assert.equal(ALL({...o,slow:'ect-3g'}).on,true,'safer-path devices keep the packs + memory rule: '+JSON.stringify(o));
 assert.deepEqual(ALL({slow:'x',search:'?pb_all=1&prebuilt=1'}),{on:true,why:'forced'});assert.deepEqual(D({slow:'x'}),{on:false,why:'dark'},'pb_all off: unchanged');
});
ok('P6 page: Android / desktop with &pb_all=1 = wanted (default) and the P6 chooser active; without it nothing changes',()=>{
 const UA={android:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',desktop:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'};
 const dev=(ua,touch,fn)=>{const keep={};for(const k of ['navigator','matchMedia','screen'])keep[k]=Object.getOwnPropertyDescriptor(globalThis,k);
  Object.defineProperty(globalThis,'navigator',{value:{userAgent:ua,maxTouchPoints:touch,platform:''},configurable:true,writable:true});
  Object.defineProperty(globalThis,'matchMedia',{value:()=>({matches:touch>0}),configurable:true,writable:true});Object.defineProperty(globalThis,'screen',{value:touch?{width:412,height:915}:{width:1440,height:900},configurable:true,writable:true});
  try{fn();}finally{for(const k of Object.keys(keep))if(keep[k])Object.defineProperty(globalThis,k,keep[k]);else delete globalThis[k];}};
 const E={NEXT_PUBLIC_PREBUILT_DEFAULT:''};
 for(const [k,touch] of [['android',5],['desktop',0]])dev(UA[k],touch,()=>{
  let st=new Map(),p=page('',{store:st,env:E});assert.deepEqual(p.M.prebuiltDecision(),{on:false,why:'dark'},k+' off');assert.equal(p.M.pbAllActive(),false);assert.equal(p.M.prebuiltPath(),'device');p.done();
  p=page('?pb_all=1',{store:new Map(),env:E});assert.deepEqual(p.M.prebuiltDecision(),{on:true,why:'default'},k+' pb_all=1');assert.equal(p.M.pbAllActive(),true);assert.equal(p.M.prebuiltPath(),'undecided');p.done();
  st=new Map([['fi2-pb-loading-v1','B1']]);p=page('?pb_all=1',{store:st,env:E});assert.deepEqual(p.M.prebuiltDecision(),{on:false,why:'died'},k+' died: the device build once');p.done();
  p=page('?pb_all=1',{store:st,env:E});assert.deepEqual(p.M.prebuiltDecision(),{on:true,why:'default'},k+' then pre-built again (1 failure)');p.done();
  {const nav=globalThis.navigator;nav.connection={effectiveType:'4g',downlink:3.6,rtt:150};
   let q=page('?pb_all=1&pb_cpu=4',{store:new Map(),env:E});assert.deepEqual(q.M.prebuiltDecision(),{on:false,why:'slow'},k+' Fast 4G first visit: device from the start');assert.equal(q.M.prebuiltPath(),'device');q.done();
   q=page('?pb_all=1&pb_cpu=4',{store:new Map([['fi2-pb-warm-v1','1']]),env:E});assert.deepEqual(q.M.prebuiltDecision(),{on:true,why:'default'},k+' warm cache: pre-built (the manifest prices the rest)');q.done();
   nav.connection={effectiveType:'3g',downlink:1.35,rtt:550};q=page('?pb_all=1',{store:new Map(),env:E});assert.equal(q.M.prebuiltDecision().why,'slow',k+' 3g');q.done();
   nav.connection={saveData:true,downlink:10};q=page('?pb_all=1',{store:new Map(),env:E});assert.equal(q.M.prebuiltDecision().why,'slow',k+' Save-Data');q.done();
   nav.connection={effectiveType:'4g',downlink:1.5,rtt:100};q=page('?pb_all=1',{store:new Map(),env:E});assert.equal(q.M.prebuiltDecision().why,'default',k+' no-sample answer: pre-built, the prefetch measures');q.done();
   nav.deviceMemory=4;nav.connection={effectiveType:'3g',downlink:1.35,rtt:550};q=page('?pb_all=1',{store:new Map(),env:E});assert.equal(q.M.prebuiltDecision().why,'default',k+' 4 GB: memory rule, not slow');q.done();
   delete nav.connection;delete nav.deviceMemory;}
  st.set('fi2-pb-fail-v1',JSON.stringify({b:'B1',n:2,r:'stall'}));p=page('?pb_all=1',{store:st,env:E});assert.deepEqual(p.M.prebuiltDecision(),{on:false,why:'failed'},k+' 2 failures: device');p.done();});
});
ok('P6 chooser arithmetic (choosePackPath all): arrival bytes / downlink or the title prefetch meter vs PB_ALL_GAIN_MS x CPU factor',()=>{
 const L=load('lib/town/islandPacks.ts'),C=L.choosePackPath,A=5.6*1048576,G=L.PB_ALL_GAIN_MS,eta=mbps=>A*8/(mbps*1000);
 const c=(o)=>C({total:A,cached:0,all:true,area:true,...o});
 assert.equal(L.pbAllAffordMs(1),G);assert.equal(L.pbAllAffordMs(4),4*G);assert.equal(L.pbAllAffordMs(50),L.PB_ALL_CPU_MAX*G,'clamped high');assert.equal(L.pbAllAffordMs(0.3),G,'a faster CPU than the reference = the reference');assert.equal(L.pbAllAffordMs(null),G);assert.equal(L.pbAllAffordMs(NaN),G);
 const X=L.PB_ALL_BYTES_X;assert.ok(X>1.5&&X<2.5,'pictures + snapshot ride with the arrival packs');
 for(const [cpu,dl] of [[1,3.8],[1,9.9],[4,1.4],[4,3.8],[6,1.4],[2,3.8],[2,9.9],[8,9.9]]){const r=c({cpu,conn:{effectiveType:'4g',downlink:dl,rtt:150}});
  const win=X*eta(dl)<=L.pbAllAffordMs(cpu);assert.equal(r.packs,win,`cpu ${cpu} dl ${dl}`);assert.equal(r.sure,true);assert.match(r.reason,/^eta [\d.]+s dl [\d.]+ cpu [\d.]+ a[\d.]+$/);}
 // measured table (P6-EVERYONE-DEC2.md): Fast 4G (dl ~4.1) at 2x / 4x CPU = device; Slow 4G (3g label) = device; desktop at the 10 cap = measured
 for(const cpu of [2,4])assert.equal(c({cpu,conn:{effectiveType:'4g',downlink:4.15,rtt:150}}).packs,false,'Fast 4G '+cpu+'x: device');
 assert.equal(c({cpu:4,conn:{effectiveType:'3g',downlink:1.35,rtt:550}}).packs,false,'Slow 4G: device');
 // Chrome's no-sample answer (headless: 1.5 Mbps, rtt 100, 4g) says nothing: the measured prefetch decides
 assert.equal(L.noSampleEstimate({effectiveType:'4g',downlink:1.5,rtt:100}),true);assert.equal(L.noSampleEstimate({effectiveType:'4g',downlink:1.75,rtt:100}),true,'Chrome noise (seen 1.75)');assert.equal(L.noSampleEstimate({effectiveType:'4g',downlink:1.5,rtt:150}),false);assert.equal(L.noSampleEstimate({effectiveType:'3g',downlink:1.5,rtt:100}),false);
 // Dec 26 2026: 1 start of 4 says 1.75 Mbps, rtt 150: the same answer, the noise in the other number. Its neighbours are real answers.
 for(const [downlink,rtt,want] of [[1.75,150,true],[1.7,150,true],[1.8,150,true],[1.65,150,false],[1.85,150,false],[1.75,200,false],[1.75,50,false],[4.15,150,false]])assert.equal(L.noSampleEstimate({effectiveType:'4g',downlink,rtt}),want,downlink+' / '+rtt);
 assert.equal(L.noSampleEstimate({effectiveType:'3g',downlink:1.75,rtt:150}),false);{const n2={effectiveType:'4g',downlink:1.75,rtt:150},r=c({cpu:1,conn:n2});assert.deepEqual([r.packs,r.sure],[true,false]);assert.match(r.reason,/^nosample/);
  assert.equal(c({cpu:1,conn:n2,meter:{bytes:1048576,ms:2000}}).packs,false,'a line that is slow is measured slow: device');}
 {const ns={effectiveType:'4g',downlink:1.45,rtt:100};const r=c({cpu:1,conn:ns});assert.deepEqual([r.packs,r.sure],[true,false]);assert.match(r.reason,/^nosample/);
  assert.equal(c({cpu:1,conn:ns,meter:{bytes:4*1048576,ms:100}}).packs,true,'fast measured: packs');assert.equal(c({cpu:1,conn:ns,meter:{bytes:1048576,ms:2000}}).packs,false,'slow measured: device');}
 // the title prefetch's throughput when the API says nothing (Safari / Firefox: no conn; Chrome at its 10 Mbps cap)
 for(const conn of [null,{effectiveType:'4g',downlink:10}]){const fast=c({cpu:2,conn,meter:{bytes:2*1048576,ms:400}});assert.equal(fast.packs,true);assert.equal(fast.sure,false);assert.match(fast.reason,/measured 41\.9/);
  const slow=c({cpu:2,conn,meter:{bytes:1048576,ms:4000}});assert.equal(slow.packs,L.PB_ALL_BYTES_X*eta(2.097152)<=2*G*L.PB_ALL_METER_X);
  assert.equal(c({cpu:1,conn,cached:0.18*A,meter:{bytes:22.9e6/8,ms:1000}}).packs,true,'routing run: desktop localhost measured 22.9 Mbps, eta 3.2 s = packs (3.4 s vs 7.5 s measured)');assert.match(slow.reason,/measured 2\.1/);
  assert.equal(c({cpu:2,conn,meter:{bytes:1000,ms:1}}).reason.startsWith('nodata'),true,'a tiny sample says nothing');}
 assert.deepEqual(c({conn:{saveData:true,downlink:10}}),{packs:false,reason:'savedata',sure:true});
 for(const t of ['2g','slow-2g'])assert.equal(c({conn:{effectiveType:t}}).packs,false);
 assert.deepEqual(c({conn:{effectiveType:'3g'}}),{packs:false,reason:'ect-3g',sure:true},'3g with nothing measured: device');
 assert.equal(c({cpu:1,conn:{effectiveType:'3g'},meter:{bytes:4*1048576,ms:500}}).packs,true,'3g label but a fast measured prefetch: packs');
 assert.equal(c({cached:0.81*A,conn:{effectiveType:'4g',downlink:0.5}}).packs,true,'mostly cached (warm): packs whatever the line');
 assert.equal(c({cached:0.5*A,cpu:1,conn:{downlink:9}}).packs,L.PB_ALL_BYTES_X*0.5*A*8/9000<=G,'Play after a while on the title: only the REMAINING bytes are priced');
 assert.equal(c({memory:'mem4',conn:{effectiveType:'4g',downlink:1.4}}).packs,true,'memory rule (deviceMemory <= 4, iPhone) wins: packs');
 // off: exactly the area rule as before
 assert.equal(C({total:A,cached:0,area:true,conn:{downlink:3.6}}).packs,eta(3.6)<=L.PB_AREA_AFFORD_MS);assert.equal(C({total:A,cached:0,area:true,conn:{downlink:3.6},cpu:9}).reason.includes('cpu'),false);
 // the probe: a fixed loop counted against a clock; the factor = reference / counted; &pb_cpu pins it
 const S=load('lib/town/prebuiltSignals.ts');let t=0;const it=S.cpuProbeIters(8,()=>(t+=0.5));assert.ok(it>0&&it<1e9);
 assert.equal(S.CPU_PROBE_MS,8);assert.ok(S.CPU_PROBE_REF_ITERS>0);
 const g=globalThis.location;globalThis.location={search:'?pb_cpu=3.5'};try{S._cpuReset();assert.equal(S.cpuFactor(),3.5);}finally{if(g===undefined)delete globalThis.location;else globalThis.location=g;S._cpuReset();}
 const f=S.cpuFactor();assert.ok(f===null||(f>0&&isFinite(f)),'a real probe in Node: '+f);
 // the early rule (prebuiltSignals.ts, title bundle): same constants; a first visit whose trusted estimate cannot afford the first-visit bytes = device at once
 for(const k of ['PB_ALL_GAIN_MS','PB_ALL_CPU_MIN','PB_ALL_CPU_MAX','PB_ALL_BYTES_X'])assert.equal(S[k],L[k],k+' equal in both modules');
 const E=o=>S.pbAllEarlyRule({all:true,warm:false,cpu:4,...o});
 assert.match(E({conn:{effectiveType:'4g',downlink:3.65,rtt:150}})||'',/^est eta 2\d\.\ds dl 3\.65 a10\.4$/,'Fast 4G 4x: device early');
 assert.equal(E({conn:{effectiveType:'4g',downlink:3.65,rtt:150},warm:true}),null,'a warm cache: ask the manifest');
 assert.equal(E({conn:{effectiveType:'4g',downlink:1.5,rtt:100}}),null,'no-sample answer: measure');assert.equal(E({conn:{effectiveType:'4g',downlink:10,rtt:50}}),null,'at the cap: measure');
 assert.equal(E({conn:{effectiveType:'4g',downlink:1.75,rtt:150}}),null,'the no-sample answer with the noise in the other number (Dec 26 2026): measure');assert.match(E({conn:{effectiveType:'4g',downlink:1.5,rtt:150}})||'',/^est eta /,'1.5 / 150 is a real answer: device early');
 for(const ect of ['4g','3g'])for(let d=10;d<=60;d++)for(const rtt of [0,50,100,150,200]){const x={effectiveType:ect,downlink:d/20,rtt};assert.equal(S.noSampleEstimate(x),L.noSampleEstimate(x),'the same rule in both modules: '+JSON.stringify(x));}
 assert.equal(E({conn:null}),null,'Safari / Firefox: measure');assert.equal(E({all:false,conn:{effectiveType:'4g',downlink:3.65,rtt:150}}),null,'pb_all off: unchanged');
 assert.equal(E({cpu:8,conn:{effectiveType:'4g',downlink:9,rtt:50}}),null,'a slow CPU on a 9 Mbps line: packs possible');
 assert.match(src('lib/town/prebuiltSignals.ts'),/if\(memory\)return null;[^\n]*\n \{let e=null;try\{e=pbAllEarly\(c\);\}catch\{e=null;\}if\(e\)return e;\}/,'after Save-Data / 2g / 3g and the memory rule');
 assert.match(src('lib/town/prebuiltIsland.ts'),/notePacksWarm\(\)/);assert.match(src('components/root/islandPreload.ts'),/notePacksWarm\(\)/);
 // wiring: both choosers pass all + cpu only under pb_all; the area budget for a small-memory desktop
 assert.match(src('lib/town/prebuiltIsland.ts'),/const all=pbAllActive\(\);return choosePackPath\(\{[^}]*,all,cpu:all\?cpuFactor\(\):null\}\)/);
 assert.match(src('components/root/islandPreload.ts'),/all:pbAllActive\(\),cpu:pbAllActive\(\)\?cpuFactor\(\):null\}\)/);
 assert.match(src('lib/town/areaResidency.ts'),/dm>0&&dm<=4/);
});
ok('W1 (flip-2): the 120 s wait cap is a COUNTED failure (wait-cap), not the ignored taken-early',()=>{
 assert.ok(!P.PB_FAIL_IGNORED.includes('wait-cap'));const store=new Map();let p=page('?prebuilt=1',{store,env:{NEXT_PUBLIC_PREBUILT_DEFAULT:''}});
 assert.equal(p.M.prebuiltPath(),'undecided');p.M.prebuiltWaitCap();assert.deepEqual(JSON.parse(store.get('fi2-pb-fail-v1')),{b:'B1',n:1,r:'wait-cap'});assert.equal(p.M.prebuiltPath(),'device');
 p.M.prebuiltWaitCap();assert.equal(JSON.parse(store.get('fi2-pb-fail-v1')).n,1,'once (path is device)');p.done();
 let seen=null;p=page('?prebuilt=1',{store:new Map(),env:{NEXT_PUBLIC_PREBUILT_DEFAULT:''}});p.M.onPrebuiltWaitCap(r=>{seen=r;});p.M.prebuiltWaitCap();assert.equal(seen,'wait-cap','the loader fails itself (beacon + record)');p.done();
 assert.match(src('components/landing/waterLaunch.ts'),/setTimeout\(\(\)=>\{capped=true;r\(\);\},timeoutMs\)\)\]\)\.then\(\(\)=>\{if\(capped&&pb\)prebuiltWaitCap\(\);\}\)/);
 assert.match(src('components/IslandReturnWarm.tsx'),/setTimeout\(\(\)=>\{if\(pb\)prebuiltWaitCap\(\);/);assert.match(src('lib/town/prebuiltIsland.ts'),/onPrebuiltWaitCap\(r=>\{if\(phase==='loading'\|\|phase==='ready'\)fail\(r\);\}\);/);
 assert.match(src('lib/town/prebuiltIsland.ts'),/wallMs:PB_WALL_MS/);
});
// flip-2 fix (verify S3): iOS / rescue deaths stay pre-built until PB_FAIL_LIMIT; a duplicated tab's false death is given back (Web Lock).
const IPH='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
function withDev(ua,touch,locks,fn){const keep={};for(const k of ['navigator','matchMedia','screen'])keep[k]=Object.getOwnPropertyDescriptor(globalThis,k);
 Object.defineProperty(globalThis,'navigator',{value:{userAgent:ua,maxTouchPoints:touch,platform:'',locks},configurable:true,writable:true});
 Object.defineProperty(globalThis,'matchMedia',{value:()=>({matches:touch>0}),configurable:true,writable:true});Object.defineProperty(globalThis,'screen',{value:{width:390,height:844},configurable:true,writable:true});
 const restore=()=>{for(const k of Object.keys(keep))if(keep[k])Object.defineProperty(globalThis,k,keep[k]);else delete globalThis[k];};return Promise.resolve().then(fn).finally(restore);}
const ss=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
// a page of tab `tab` (sessionStorage copied by a duplicate), with window events for the title re-read
function tabPage(store,sess,env){const p=page('',{store,env});const ev=[];Object.assign(globalThis.window,{sessionStorage:sess,dispatchEvent:e=>ev.push(e.type)});p.ev=ev;return p;}
const flush=()=>new Promise(r=>setTimeout(r,0));
(async()=>{
 const E={NEXT_PUBLIC_PREBUILT_DEFAULT:''};
 await withDev(IPH,5,undefined,()=>{// iOS default, real flow: packs -> die (same tab) -> wanted, n=1 -> packs -> die -> device ('failed')
  const store=new Map(),sess=ss();let p=tabPage(store,sess,E);assert.deepEqual(p.M.prebuiltDecision(),{on:true,why:'ios'});p.M.setPrebuiltPath('packs');
  assert.equal(store.get('fi2-pb-loading-v1').split('|').length,4,'mark = build|tab|at|page');p.done();
  p=tabPage(store,sess,E);assert.deepEqual(p.M.prebuiltDecision(),{on:true,why:'ios'},'iOS death #1: the next load stays pre-built');assert.equal(JSON.parse(store.get('fi2-pb-fail-v1')).n,1);
  store.set('fi2-crash-v1','1');store.set('fi2-crash-build-v1','B1');assert.equal(p.M.prebuiltLighterPath(),false,'the crash-level settings apply once pre-built has died');p.M.setPrebuiltPath('packs');p.done();
  p=tabPage(store,sess,E);assert.deepEqual(p.M.prebuiltDecision(),{on:false,why:'failed'},'death #2: device build');assert.equal(JSON.parse(store.get('fi2-pb-fail-v1')).n,2);assert.equal(p.M.prebuiltPath(),'device');p.done();
  console.log('ok   flip-2: iOS pre-built death #1 -> pre-built (n=1, crash-level graphics); #2 -> device (failed)');n++;
 });
 await withDev(IPH,5,undefined,()=>{const store=new Map([['fi2-crash-v1','1'],['fi2-crash-build-v1','B1']]);let p=tabPage(store,ss(),E);
  assert.equal(p.M.prebuiltLighterPath(),true,'crash mark, no pre-built failure: normal graphics on the pre-built try');p.done();});
 {// rescue / rescued (Android): the same rule
  const UA='Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36',RE={NEXT_PUBLIC_PREBUILT_DEFAULT:'',NEXT_PUBLIC_PREBUILT_RESCUE:'1'};
  await withDev(UA,5,undefined,()=>{for(const [k0,why] of [['fi2-crash-v1','rescue'],['fi2-pb-rescued-v1','rescued']]){
   const store=new Map(k0==='fi2-crash-v1'?[['fi2-crash-v1','1'],['fi2-crash-build-v1','B1']]:[['fi2-pb-rescued-v1','B1']]),sess=ss();
   let p=tabPage(store,sess,RE);assert.equal(p.M.prebuiltDecision().why,why);p.M.setPrebuiltPath('packs');p.done();
   p=tabPage(store,sess,RE);assert.deepEqual(p.M.prebuiltDecision(),{on:true,why},why+' death #1: stays pre-built');p.M.setPrebuiltPath('packs');p.done();
   p=tabPage(store,sess,RE);assert.deepEqual(p.M.prebuiltDecision(),{on:false,why:why==='rescue'?'failed':'dark'},why+' death #2: device (the rescued flag goes at the limit)');p.done();}});
  console.log('ok   flip-2: rescue / rescued deaths stay pre-built until the limit');n++;
 }
 {// non-iOS default-on path unchanged: died -> device ONCE
  const store=new Map(),sess=ss();let p=tabPage(store,sess,{});assert.equal(p.M.prebuiltDecision().why,'default');p.M.setPrebuiltPath('packs');p.done();
  p=tabPage(store,sess,{});assert.deepEqual(p.M.prebuiltDecision(),{on:false,why:'died'},'default-on: device once');p.done();
  p=tabPage(store,sess,{});assert.equal(p.M.prebuiltDecision().why,'default');p.done();
  console.log('ok   flip-2: default-on path unchanged (died -> device once)');n++;
 }
 {// duplicate x2 while the original loads (its Web Lock held): given back, n stays 0, still pre-built, the title is told
  const held=new Set(),locks={query:()=>Promise.resolve({held:[...held].map(name=>({name}))})};
  await withDev(IPH,5,locks,async()=>{
   const store=new Map(),sess=ss();let o=tabPage(store,sess,E);o.M.prebuiltDecision();o.M.setPrebuiltPath('packs');const mark=store.get('fi2-pb-loading-v1');held.add('fi2-load:'+mark.split('|')[3]);o.done();
   for(let i=0;i<2;i++){const d=tabPage(store,sess,E);assert.deepEqual(d.M.prebuiltDecision(),{on:true,why:'ios'});await flush();await flush();
    assert.equal(store.has('fi2-pb-fail-v1'),false,'dup '+i+': not counted');assert.equal(store.get('fi2-pb-loading-v1'),mark,'the opener keeps its mark');assert.ok(d.ev.includes('fi2-crash-undo'));
    assert.equal(d.M.prebuiltLighterPath(),true);d.done();}
   const p=tabPage(store,sess,E);assert.deepEqual(p.M.prebuiltDecision(),{on:true,why:'ios'},'still pre-built');await flush();p.done();
   held.clear();const q=tabPage(store,sess,E);q.M.prebuiltDecision();await flush();await flush();assert.equal(JSON.parse(store.get('fi2-pb-fail-v1')).n,1,'lock not held: a real death is counted');q.done();
  });
  await withDev(IPH,5,{query:()=>Promise.resolve({held:[{name:'fi2-load:zzzz'}]})},async()=>{// a fail record that already had n=1 is put back as it was
   const store=new Map([['fi2-pb-fail-v1',JSON.stringify({b:'B1',n:1,r:'stall'})],['fi2-pb-loading-v1','B1|t1|'+Date.now()+'|zzzz']]),sess=ss();sess.setItem('fi2-tab-v1','t1');
   const d=tabPage(store,sess,E);assert.deepEqual(d.M.prebuiltDecision(),{on:false,why:'failed'},'provisional: at the limit');await flush();await flush();
   assert.deepEqual(JSON.parse(store.get('fi2-pb-fail-v1')),{b:'B1',n:1,r:'stall'});assert.deepEqual(d.M.prebuiltDecision(),{on:true,why:'ios'},'re-made: pre-built again');assert.equal(d.M.prebuiltPath(),'undecided');d.done();});
  console.log('ok   flip-2: a duplicated tab (opener still holds fi2-load:<page>) is not a pre-built death; n stays 0');n++;
 }
 assert.match(src('lib/playSession.ts'),/^let PAGE_ID='';$/m,'PAGE is lazy (no Math.random at import: tests/flight-turning.cjs)');assert.doesNotMatch(src('lib/playSession.ts'),/const PAGE=rid\(\)/);
 ok('rc-lag9: prebuiltOn() logs ONE beacon pb:off <why> (<= 32 chars) when a rule decides against the pre-built island',()=>{const s=src('lib/town/prebuiltIsland.ts');const m=s.match(/export function prebuiltOn\(\):boolean\{[\s\S]*?\n\}/);assert.ok(m);
  assert.match(m[0],/if\(phase===null\)\{[^\n]*if\(!on\)\{[^\n]*beacon\(\('pb:off '\+w\)\.slice\(0,(32|72)\)\)/,'inside the once-per-page branch, only when off');assert.match(m[0],/w=!d\.on\?d\.why(\+\(d\.why==='slow'\?' '\+\(prebuiltSlowWhy\(\)\?\?''\):''\))?:!comicOn\(\)\?'look':'nofetch'/,'why = the decision rule, else look / nofetch');
  for(const w of ['slow','died','failed','env','dark','classic','default','look','nofetch'])assert.ok(('pb:off '+w).length<=32);});
 console.log(`prebuilt-path: ${n} passed`);
})().catch(e=>{console.error(e);process.exit(1);});
