#!/usr/bin/env node
// flipfix (Dec 1 2026): the findings that blocked switching the pre-built island on (_recovery-nov20/RELEASE-2-VERIFY-DEC1.md).
//  F1 / F2: a stream that stalls after some packs, or keeps resetting, gives up on PROGRESS (stallMs since the last byte), all packs
//           refused gives up in ~2 s (fastErrors), a slow trickle gives up on the stream budget; a stream waiting for its consumer is
//           not stalled.
//  B1: prebuiltSlots fails before it throws; prebuiltDone ends in phase 'done' (a second build is a device build, no not-ready loop).
//  B2: a warm build waiting for a hung manifest, then taken by runSteps (one go), finishes as a device build (no endless spin), and
//      the manifest step gives up on its own after PB_MANIFEST_MS.
//  early bail: image mode stops at the next slice once the stream failed (islandWarm rebuilds at once).
//  S2 / S4: the died mark is per tab (another tab's fresh mark is not a death) and cleared when the tab hides; version-mismatch /
//           taken-early are not counted.
// usage: node tests/prebuilt-flipfix.cjs   (the B2 / early-bail parts need public/island: node scripts/bake-island-build.cjs)
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
const ok=async(name,f)=>{const t=Date.now();await f();console.log(`ok ${name} (${Date.now()-t} ms)`);};

// ---- a sandbox that loads the app's TS modules (as tests/prebuilt-image.cjs does) -------------------------------------------------
async function sandbox(search,{fetch,storage=new Map(),session=null,doc=null}={}){
 const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
 const cache=new Map(),gradient={addColorStop(){}};const ctx=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??(()=>{})});
 const store=m=>m&&{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};
 const localStorage=store(storage),sessionStorage=store(session);const listeners=[];
 const document=doc??{visibilityState:'visible',addEventListener:(t,f)=>listeners.push([t,f]),createElement:()=>({width:0,height:0,getContext:()=>ctx})};
 const context=vm.createContext({console,Math,Set,Map,WeakMap,Date,JSON,Promise,queueMicrotask,performance,structuredClone,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Int16Array,Int8Array,Array,Object,Number,String,Error,Symbol,URLSearchParams,
  window:{location:{search,hostname:'localhost'},localStorage,sessionStorage,addEventListener:(t,f)=>listeners.push([t,f]),removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false})},
  CustomEvent:class{constructor(t,o){this.type=t;this.detail=o&&o.detail;}},Event:class{constructor(t){this.type=t;}},navigator:{onLine:true,locks:{request:(_k,fn)=>Promise.resolve().then(fn)}},
  crypto:{randomUUID:()=>'id-'+Math.random().toString(36).slice(2)},localStorage,document,process:{env:{NEXT_PUBLIC_BUILD_ID:'B1',NEXT_PUBLIC_LOOK_DEFAULT:'comic'}},
  DecompressionStream,Blob,TextDecoder,TextEncoder,AbortController,DOMException,setTimeout,clearTimeout,setInterval,clearInterval,setImmediate,Response});
 context.fetch=fetch;context.__pbKeepCpu=true;
 function load(name){
  let file=path.isAbsolute(name)?name:path.resolve(base,name);if(!fs.existsSync(file)||fs.statSync(file).isDirectory())for(const ext of ['.ts','.tsx','.js'])if(fs.existsSync(file+ext)){file+=ext;break;}
  if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
  const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,allowJs:true}}).outputText;
  const r=id=>id==='react'?{useSyncExternalStore:(_s,get)=>get(),useEffect(){},useState(){},useRef(){},createContext(){}}:id==='three'?T:id.includes('BufferGeometryUtils')?utils:id.startsWith('@/')?load(id.slice(2)):
   id.endsWith('.json')?JSON.parse(fs.readFileSync(path.resolve(path.dirname(file),id),'utf8')):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):req(id);
  vm.runInContext('(function(exports,module,require,process){'+code+'\n})',context,{filename:file})(mod.exports,mod,r,context.process);cache.set(file,mod.exports);return mod.exports;}
 return {load,context,listeners,document};
}
// a fetch over public/ with per-URL behaviour: 'hang' never answers, 'error' rejects at once
function diskFetch(rule=()=>null,log=[]){return async(url,init={})=>{log.push(url);const how=rule(url);
 if(how==='hang')return new Promise((_,rej)=>init.signal?.addEventListener('abort',()=>rej(new DOMException('aborted','AbortError')),{once:true}));
 if(how==='error')throw new TypeError('Failed to fetch');
 const file=path.join(base,'public',url.split('?')[0]);if(!fs.existsSync(file))return new Response('nf',{status:404});return new Response(fs.readFileSync(file));};}
const haveBake=fs.existsSync(path.join(base,'public/island/current.json'));
const W=require(path.join(base,'scripts/bake-island-packs.cjs'));

(async()=>{
if(process.argv[2]==='--b2'){// child: B2 (an endless spin would hang this process; the parent kills it on a timeout)
 const {load}=await sandbox('?look=comic&prebuilt=1&pb_choose=0',{fetch:diskFetch(u=>/current\.json/.test(u)?'hang':null)});
 const w=load('lib/town/world.ts'),pb=load('lib/town/prebuiltIsland.ts');
 const scene=new T.Scene(),gen=w.buildTownSteps(scene);let n=0;
 for(;;){const r=gen.next();n++;if(pb.prebuiltState()==='loading'&&n>3)break;assert.ok(!r.done);await new Promise(r=>setImmediate(r));}
 const t=Date.now();const world=w.runSteps(gen);// Town takes the warm build mid-wait
 assert.ok(world&&world.obstacles,'device build finished');assert.equal(pb.prebuiltState(),'failed');assert.equal(pb.prebuiltWhy(),'taken-early');
 let img=0;scene.traverse(o=>{if(o.isMesh&&o.geometry&&o.geometry.userData.imgFreed)img++;});assert.equal(img,0,'no image-mode freeing in the one-go build');
 console.log(`b2-child: one-go after the manifest wait built in ${Date.now()-t} ms, phase failed / taken-early`);process.exit(0);}

// ---- F1 / F2 / all-blocked: resilientPacks watchdogs (synthetic packs) --------------------------------------------------------------
const {load:loadA}=await sandbox('',{fetch:async()=>{throw new Error('unused');}});
const L=loadA('lib/town/islandPacks.ts');
const os=require('node:os'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'flipfix-'));
try{
 // the real bake's packs (65, ~9.7 MB), served through a fake fetch
 assert.ok(haveBake,'run node scripts/bake-island-build.cjs first');
 const fileOf=(dir,u)=>u.startsWith('/island/p/')?path.join(base,'public/island/p',path.basename(u))/* flip-2: v3 packs live in the shared /island/p/ */:path.join(dir,path.basename(u));const BASE='/island/x/packs/';
 const cur=JSON.parse(fs.readFileSync(path.join(base,'public/island/current.json'),'utf8')),pdir0=path.join(base,'public/island',cur.comic,'packs');
 const m=await L.loadManifest(BASE,{fetchImpl:async u=>new Response(fs.readFileSync(fileOf(pdir0,u)))});
 const pdir=pdir0,real=async(u,i)=>{await new Promise(r=>setTimeout(r,2));if(i&&i.signal&&i.signal.aborted)throw new DOMException('aborted','AbortError');return new Response(fs.readFileSync(fileOf(pdir,u)));};
 const hang=(u,i)=>new Promise((_,rej)=>i.signal.addEventListener('abort',()=>rej(new DOMException('aborted','AbortError')),{once:true}));
 const acs=[];const open=f=>order=>{const ac=new AbortController();acs.push(ac);return L.streamPacks(m,{order,fetchImpl:f,caches:null,retries:2,backoffMs:50,stallMs:400,maxAlive:3,concurrency:2,signal:ac.signal});};
 const W8={attempts:3,delayMs:50,noProgressMs:1500,stallMs:900,fastErrors:4};
 const run=async(f,o=W8,consume=async()=>{})=>{const restarts=[];const s=L.resilientPacks(m,open(f),{...o,onRestart:(k,r)=>restarts.push(k+' '+r)});const t=Date.now();let n=0,err=null;
  try{for await(const p of s){n++;await consume(n);s.release(p.id);}}catch(e){err=e;}acs.splice(0).forEach(a=>a.abort());return {err,n,ms:Date.now()-t,restarts};};
 const P=m.packs.length;assert.ok(P>=6,'packs '+P);

 await ok('F1: packs after #3 never answer -> gives up on the stall guard (no 3 x 5 tries)',async()=>{let k=0;
  const r=await run((u,i)=>++k>3?hang(u,i):real(u,i));
  assert.ok(r.err&&/stalled/.test(r.err.message),String(r.err));assert.equal(r.n,3);assert.ok(r.ms<2500,'gave up in '+r.ms);});
 await ok('F2: connection resets after 4 packs -> gives up after quick retries (no long waits)',async()=>{let k=0;
  const r=await run((u,i)=>{if(++k>4)throw new TypeError('net::ERR_CONNECTION_RESET');return real(u,i);});
  assert.ok(r.err instanceof L.PrebuiltUnavailable,String(r.err));assert.ok(r.ms<2500,'gave up in '+r.ms);assert.equal(r.n,4);});
 await ok('all packs refused -> gives up on fastErrors in ~1.5 s, not noProgressMs',async()=>{
  // production-like retries (0.5 s, 1 s backoff, 1 s / 2 s between attempts: ~7.5 s to exhaust 3 attempts): fastErrors decides at ~1.5 s
  const acs2=[];const openP=order=>{const ac=new AbortController();acs2.push(ac);return L.streamPacks(m,{order,fetchImpl:async()=>{throw new TypeError('Failed to fetch');},caches:null,retries:2,backoffMs:500,maxAlive:3,concurrency:2,signal:ac.signal});};
  const t=Date.now();let err=null;try{for await(const p of L.resilientPacks(m,openP,{attempts:3,delayMs:1000,noProgressMs:60000,fastErrors:4}))void p;}catch(e){err=e;}const ms=Date.now()-t;acs2.forEach(a=>a.abort());
  assert.ok(err&&/no-progress errors/.test(err.message),String(err));assert.ok(ms>=1400&&ms<2500,'gave up in '+ms);});
 await ok('all packs hang -> gives up on noProgressMs',async()=>{
  const r=await run(hang);assert.ok(r.err&&/no-progress \d+s/.test(r.err.message),String(r.err));assert.ok(r.ms<2500,'gave up in '+r.ms);});
 await ok('a consumer that does not pull for 3 x stallMs is NOT a stall (maxAlive reached, nothing in flight)',async()=>{
  const r=await run(real,W8,async n=>{if(n===1)await new Promise(res=>setTimeout(res,2800));});
  assert.equal(r.err,null,String(r.err));assert.equal(r.n,P);});
 await ok('a slow trickle past the budget gives up (budget), a healthy stream does not',async()=>{
  const slow=async(u,i)=>{await new Promise(res=>setTimeout(res,300));return real(u,i);};
  const r=await run(slow,{...W8,budget:{minMs:600,maxMs:1500}});assert.ok(r.err&&/budget/.test(r.err.message),String(r.err));assert.ok(r.ms<2600,'gave up in '+r.ms);
  const r2=await run(real,{...W8,budget:{minMs:600,maxMs:30000}});assert.equal(r2.err,null,String(r2.err));assert.equal(r2.n,P);});
 // flip-2 (verify W1): main-thread blocks of 2.2 s every 2.6 s used to hide a stall (every gap over 2 s was dropped)
 const blocking=async f=>{const blk=setInterval(()=>{const t=Date.now();while(Date.now()-t<2200);},2600);try{return await f();}finally{clearInterval(blk);}};
 await ok('W1: stall + 2.2 s blocks every 2.6 s -> still gives up on the stall guard (a visible gap counts half)',async()=>{let k=0;
  const r=await blocking(()=>run((u,i)=>++k>3?hang(u,i):real(u,i),{...W8,stallMs:3000}));
  assert.ok(r.err&&/stalled/.test(r.err.message),String(r.err));assert.ok(r.ms<12000,'gave up in '+r.ms+' ms (dropping every gap: ~20 s)');});
 await ok('W1: wall-clock ceiling: no progress for wallMs while visible = give up, whatever the gaps',async()=>{let k=0;
  const r=await blocking(()=>run((u,i)=>++k>3?hang(u,i):real(u,i),{...W8,stallMs:600000,wallMs:4000}));
  assert.ok(r.err&&/wall/.test(r.err.message),String(r.err));assert.ok(r.ms<9000,'gave up in '+r.ms);});
 await ok('W1: while the page is HIDDEN the gaps are not counted (no give-up); shown again -> the guards run',async()=>{let k=0;
  const doc={hidden:true,visibilityState:'hidden',addEventListener(){},createElement:()=>({width:0,height:0,getContext:()=>null})};
  const L2=(await sandbox('',{fetch:async()=>{throw new Error('unused');},doc})).load('lib/town/islandPacks.ts');
  const f=(u,i)=>++k>3?hang(u,i):real(u,i),ac=new AbortController();setTimeout(()=>{doc.hidden=false;doc.visibilityState='visible';},3000);
  const s2=L2.resilientPacks(m,order=>L2.streamPacks(m,{order,fetchImpl:f,caches:null,retries:2,backoffMs:50,stallMs:400,maxAlive:3,concurrency:2,signal:ac.signal}),{...W8,stallMs:900,wallMs:900});
  const t=Date.now();let err=null;try{for await(const p of s2)s2.release(p.id);}catch(e){err=e;}const ms=Date.now()-t;ac.abort();
  assert.ok(err&&/stalled|wall/.test(err.message),String(err));assert.ok(ms>=3000&&ms<6000,'gave up '+ms+' ms (after shown)');});
 await ok('a transient failure (one pack down for its first 4 tries) still restarts and completes',async()=>{const bad=m.packs[2].file;let down=4;
  const r=await run((u,i)=>{if(u.endsWith(bad)&&down-->0)throw new TypeError('down');return real(u,i);},{...W8,fastErrors:0});
  assert.equal(r.err,null,String(r.err));assert.equal(r.n,P);assert.ok(r.restarts.length>=1);});
}finally{fs.rmSync(tmp,{recursive:true,force:true});}

// ---- S2 / S4: the died mark ------------------------------------------------------------------------------------------------------
await ok('S2: another tab\'s fresh mark is not a death (and is left for it); a stale one is; ours is; hidden clears ours',async()=>{
 const storage=new Map(),sA=new Map(),sB=new Map();
 const A=await sandbox('?pb_all=0',{fetch:null,storage,session:sA});const PA=A.load('lib/prebuiltPath.ts');
 assert.equal(PA.prebuiltWanted(),false,'dark rules (rc-lag2 flip: &pb_all=0)');// defaultOn false: exercise the mark helpers directly
 PA.setPrebuiltPath('packs');const v=storage.get('fi2-pb-loading-v1');assert.match(v,/^B1\|\w+\|\d+\|\w+$/);
 const tabA=sA.get('fi2-tab-v1');assert.ok(tabA);
 assert.equal(PA.markIsDeath(v,'B1','other',Date.now()),false,'other tab, fresh');
 assert.equal(PA.markIsDeath(v,'B1','other',Date.now()+PA.PB_MARK_STALE_MS+1),true,'other tab, stale');
 assert.equal(PA.markIsDeath(v,'B1',tabA,Date.now()),true,'same tab (a reload after a kill)');
 assert.equal(PA.markIsDeath('B1','B1','x',Date.now()),true,'legacy mark');assert.equal(PA.markIsDeath(v,'B2',tabA,Date.now()),false,'another build');
 // tab B (forced on) reads A's fresh mark: not a death, mark kept for A
 const B=await sandbox('?prebuilt=1&look=comic',{fetch:null,storage,session:sB});const PB=B.load('lib/prebuiltPath.ts');
 assert.equal(PB.prebuiltDecision().why,'forced');assert.equal(storage.get('fi2-pb-loading-v1'),v,'A\'s mark kept');
 const B2=await sandbox('',{fetch:null,storage,session:new Map()});const PB2=B2.load('lib/prebuiltPath.ts');
 B2.context.window.location.search='';assert.notEqual(PB2.prebuiltDecision().why,'died');
 // A hides: its mark goes
 A.document.visibilityState='hidden';for(const [t,f] of A.listeners)if(t==='visibilitychange')f();assert.equal(storage.has('fi2-pb-loading-v1'),false,'hidden clears');
 for(const k of ['version-mismatch','taken-early','aborted','no-manifest','slow'])assert.ok(PA.PB_FAIL_IGNORED.includes(k),k);
 assert.equal(PA.recordPrebuiltFailure('taken-early'),null);assert.equal(PA.recordPrebuiltFailure('version-mismatch'),null);
});

if(!haveBake){console.log('prebuilt-flipfix: no bake (public/island/current.json): B1 / B2 / early-bail skipped');console.log('prebuilt-flipfix: ok');return;}

// ---- B1: prebuiltSlots / prebuiltDone --------------------------------------------------------------------------------------------
await ok('B1: prebuiltSlots fails before throwing; prebuiltDone -> phase done (a second build is a device build, no not-ready loop)',async()=>{
 const {load}=await sandbox('?look=comic&prebuilt=1&pb_choose=0',{fetch:diskFetch()});const pb=load('lib/town/prebuiltIsland.ts');
 assert.equal(pb.prebuiltOn(),true);pb.startPrebuiltManifest();const t=Date.now();while(pb.prebuiltManifestWaiting()&&Date.now()-t<10000)await new Promise(r=>setTimeout(r,10));
 assert.equal(pb.prebuiltState(),'ready');
 pb.prebuiltDone();assert.equal(pb.prebuiltState(),'done');assert.equal(pb.prebuiltManifestReady(),false,'no image mode for a second build');assert.equal(pb.prebuiltOn(),true);
 pb.startPrebuiltManifest();assert.equal(pb.prebuiltState(),'done','no second manifest');
 assert.throws(()=>pb.prebuiltSlots(new T.Scene(),new Map(),new Map()),e=>e.reason==='not-ready');assert.equal(pb.prebuiltState(),'failed','failed before the throw');
 assert.equal(pb.prebuiltOn(),false);
});
await ok('V1: streamed chunks near a vending machine keep their triangles for the close-up occluder pass (freed before its reader exists)',async()=>{
 const {load}=await sandbox('?look=comic&prebuilt=1',{fetch:diskFetch()});const pb=load('lib/town/prebuiltIsland.ts'),gc=load('lib/graphics/geometryCopies.ts');
 const quad=(x,z,y=0.1)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([x,y,z, x+1,y,z, x,y,z+1, x+40,y,z+40, x+41,y,z+40, x+40,y,z+41],3));const m=new T.Mesh(g);m.updateMatrixWorld(true);return m;};
 const near=quad(71,-50),far=quad(-200,-200);pb.keepMachineTris([near,far]);
 const kept=gc.earlyKeptTris.get(near.geometry);assert.ok(kept&&kept.length===9,'one triangle near the plaza machine kept, the far one dropped: '+(kept&&kept.length));
 assert.equal(gc.earlyKeptTris.has(far.geometry),false);
 assert.match(fs.readFileSync(path.join(base,'lib/graphics/vendingMachines.ts'),'utf8'),/keptTris\.get\(g\)\?\?earlyKeptTris\.get\(g\)/,'the occluder pass reads them');
 assert.match(fs.readFileSync(path.join(base,'lib/town/prebuiltIsland.ts'),'utf8'),/if\(!keepCpu\)keepMachineTris\(meshes\);\n\s*if\(!keepCpu&&upload\(meshes\)\)\{?freed\+=freeUploadedNow/,'kept before the free');
});
await ok('B2: a hung current.json -> the manifest step gives up by itself (PB_MANIFEST_MS)',async()=>{
 const {load}=await sandbox('?look=comic&prebuilt=1&pb_choose=0',{fetch:diskFetch(u=>/current\.json/.test(u)?'hang':null)});const pb=load('lib/town/prebuiltIsland.ts');
 pb.startPrebuiltManifest();const t=Date.now();while(pb.prebuiltManifestWaiting()&&Date.now()-t<30000)await new Promise(r=>setTimeout(r,50));
 const ms=Date.now()-t;assert.equal(pb.prebuiltState(),'failed');assert.ok(ms<=pb.PB_MANIFEST_MS+1500,'gave up in '+ms);console.log(`   manifest hang -> failed in ${ms} ms (${pb.prebuiltWhy()})`);
});
await ok('B2: an erroring current.json -> no-manifest at once',async()=>{
 const {load}=await sandbox('?look=comic&prebuilt=1&pb_choose=0',{fetch:diskFetch(u=>/current\.json/.test(u)?'error':null)});const pb=load('lib/town/prebuiltIsland.ts');
 pb.startPrebuiltManifest();const t=Date.now();while(pb.prebuiltManifestWaiting()&&Date.now()-t<30000)await new Promise(r=>setTimeout(r,20));
 assert.equal(pb.prebuiltWhy(),'no-manifest');assert.ok(Date.now()-t<2000,'took '+(Date.now()-t));
});
await ok('B2: warm build waiting for a hung manifest, then runSteps (one go) -> a device build, no spin (child, 240 s cap)',async()=>{
 const r=require('node:child_process').spawnSync(process.execPath,['--max-old-space-size=4096',__filename,'--b2'],{encoding:'utf8',timeout:240000});
 assert.equal(r.status,0,'child: '+(r.error?r.error.message:'')+(r.stderr||'').slice(-600));process.stdout.write('   '+r.stdout.trim().split('\n').pop()+'\n');
});
await ok('early bail: image-mode build whose packs are all refused throws PrebuiltFallback at the next slice (not at chunk-merge)',async()=>{
 const {load}=await sandbox('?look=comic&prebuilt=1&pb_choose=0',{fetch:diskFetch(u=>/\/packs\/p\d+-|\/island\/p\/[0-9a-f]{16}\.bin/.test(u)?'error':null)/* flip-2: v2 and v3 pack paths */});
 const lb=load('lib/loadBeacon.ts'),seen=[],ob=lb.beacon;lb.beacon=(x,...r)=>{seen.push(x);return ob(x,...r);};
 const w=load('lib/town/world.ts'),pb=load('lib/town/prebuiltIsland.ts');const scene=new T.Scene(),gen=w.buildTownSteps(scene);let steps=0,err=null;const t=Date.now();
 try{for(;;){const r=gen.next();steps++;if(r.done)break;if(r.value&&typeof r.value.then==='function')await r.value;else await new Promise(res=>setTimeout(res,700));/* the watchdogs do not count a blocked main thread (a gap over 2 s): Node slices are long, so the idle gaps carry the time */}}catch(e){err=e;}
 assert.ok(err&&err.name==='PrebuiltFallback',String(err&&err.stack||err));assert.equal(pb.prebuiltState(),'failed');
 assert.ok(!seen.includes('w:chunk-merge'),'bailed before chunk-merge');const ws=seen.filter(x=>/^w:/.test(x));
 console.log(`   fell back after ${steps} slices, ${Date.now()-t} ms (${pb.prebuiltWhy()}), last step ${ws[ws.length-1]}`);
});
console.log('prebuilt-flipfix: ok');
})().catch(e=>{console.error(e);process.exit(1);});
