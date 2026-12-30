#!/usr/bin/env node
// title-smooth exactness (Dec 2 2026, TITLE-SMOOTH-HANDOFF.md): 18 island builders became generators with `if(paceDue())yield;` pause points
// (scripts/dev/title-smooth/stepify.cjs) that pause mid-way only on an idle title slice. This test proves no builder reads shared state across
// a pause: the island built in three MODES, each asked for by name (WAYS below), and in each mode several ways
//   straight  : no pause point taken (paceDue() always false: Play / Town's own build)
//   every     : a pause at EVERY pause point (paceSlice(true,0) before each slice)
//   mixed<s>  : every pause point, with title-side work between slices (a second stepWarm-style no-op slice, a renderer.info-style read,
//               a scene walk) and a fake Play tap that turns pacing off for good at a random slice (5 seeds)
// must give IDENTICAL world data arrays, prop specs, final-scene hash (every non-chunk object's type / name / transform / counts) and chunk
// keys + bytes. Run scripts/bake-island.cjs first (image and snapshot mode). usage: node tests/title-smooth.cjs   (SEEDS=n, MODES=device,image,snapshot; TS_QUICK=1 = straight + one mixed
// build per mode, the suite's setting in tests/manifest.json).
// SPEED-1 (Dec 29 2026): every build must have taken the way it was asked for, else the test fails and names it. Since the snapshot is the default (Dec 2) all builds here threw it
// away (`snap:fallback materials snap: no texture`: Node cannot unpack the pictures) and both sides of each comparison were the same fallback. three's
// FileLoader says no to the first build of a process and never answers the next one (its list of running requests keeps the dead entry), so with stand-ins for late
// pictures the first build fell back and the second did not. Now: a made-up unpacker (`unpack`), the snapshot is a mode of its own, and so are the two it had hidden.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),crypto=require('node:crypto');
if(!process.env.TS_CHILD&&!process.execArgv.some(a=>a.includes('max-old-space'))){// two processes: the phone's own build takes as long as the other two modes together
 Promise.all((process.env.MODES?[process.env.MODES]:['device','image,snapshot']).map(m=>new Promise(done=>require('node:child_process').spawn(process.execPath,['--max-old-space-size=6144',__filename],{stdio:'inherit',env:{...process.env,TS_CHILD:'1',MODES:m}}).on('exit',c=>done(c??1)))))
  .then(c=>process.exit(Math.max(...c)));return;}
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
const crm=require(base+'/scripts/crMath.cjs');crm.install(Math);// Chrome's Math, as the bake uses (tests/prebuilt-image.cjs)
(async()=>{
const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
const JS=new Map(),KTX='three/examples/jsm/loaders/KTX2Loader.js';
/** The three ways to an island, and what a build that took one of them looks like. */
const WAYS={
 device:{search:'?look=comic&prebuilt=0',is:'the phone builds it, no pack'},
 image:{search:'?look=comic&prebuilt=1&pb_snap=0&pb_tex=0',is:'packs, the builders run and draw their pictures'},
 snapshot:{search:'?look=comic&prebuilt=1',is:'packs, no static builder (what a phone gets today)'}};
const wrongWay=(mode,R)=>{const fell=R.steps.filter(s=>/^(snap|pb):fallback/.test(s)),packs=R.fetchCalls.some(u=>/^\/island\/p\/[^.]+\.bin/.test(u)),snap=R.steps.includes('snap:placed');
 return fell.length?'FELL BACK: '+fell.join(' + '):packs!==(mode!=='device')?(packs?'took the packs':'took no pack'):snap!==(mode==='snapshot')?(snap?'took the snapshot':'took no snapshot'):'';};
const DATA=['walls','obstacles','roofObstacles','buildings','walkSurfaces','canopies','surfaceAreas','roads','roadJunctions','destinations','landingExclusions','assets','westPark','railAudit','signalHeads'];
// the harness of tests/prebuilt-image.cjs (world(search, poison)), with the slice driver taking a pacing plan
async function world(search,poison,plan){
const cache=new Map(),storage=new Map(),gradient={addColorStop(){}};let seed=12345;
// the pictures' unpacker on this made-up phone: plan.unpack 'first' = every picture is there before the build starts, 'middle' = it answers while the snapshot is
// being put together, 'never' = it does not answer at all (both: every picture is late, the snapshot goes on with stand-ins). It reads the size from the real file.
let answer;const answered=new Promise(r=>{answer=r;}),Unpacker={KTX2Loader:class{setTranscoderPath(){return this;}setWorkerLimit(){return this;}detectSupport(){return this;}init(){return answered;}dispose(){}
 parse(file,ok){const h=new DataView(file),w=h.getUint32(20,true),t=h.getUint32(24,true),lv=[[w,t],[w>>1,t>>1]].map(([width,height])=>({data:new Uint8Array(16),width,height}));ok(new T.CompressedTexture(lv,w,t,T.RGBA_ASTC_4x4_Format,T.UnsignedByteType));}}};
const M=Object.create(Math);M.random=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
const ctx=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??(()=>{})});
const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
const context=vm.createContext({console,Math:M,Set,Map,WeakMap,Date,JSON,Promise,queueMicrotask,performance,structuredClone,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Int16Array,Int8Array,Array,Object,Number,String,Error,Symbol,URLSearchParams,
  window:{location:{search},addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false})},CustomEvent:class{constructor(t,o){this.type=t;this.detail=o&&o.detail;}},Event:class{constructor(t){this.type=t;}},navigator:{locks:{request:(_k,fn)=>Promise.resolve().then(fn)}},crypto:{randomUUID:()=>'id-'+M.random().toString(36).slice(2)},localStorage,document:{createElement:()=>({width:0,height:0,getContext:()=>ctx})}});
function load(name){
 let file=path.isAbsolute(name)?name:path.resolve(base,name);if(!fs.existsSync(file)||fs.statSync(file).isDirectory())for(const ext of ['.ts','.tsx','.js'])if(fs.existsSync(file+ext)){file+=ext;break;}
 if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
 if(!JS.has(file))JS.set(file,ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,allowJs:true}}).outputText);const code=JS.get(file);
 const r=id=>id==='react'?{useSyncExternalStore:(_s,get)=>get(),useEffect(){},useState(){},useRef(){},createContext(){}}:id==='three'?T:id===KTX&&plan.unpack?Unpacker:id.includes('BufferGeometryUtils')?utils:id.startsWith('@/')?load(id.slice(2)):
  id.endsWith('.json')?JSON.parse(fs.readFileSync(path.resolve(path.dirname(file),id),'utf8')):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):req(id);
 vm.runInContext('(function(exports,module,require){'+code+'\n})',context,{filename:file})(mod.exports,mod,r);cache.set(file,mod.exports);return mod.exports;}
 Object.assign(context,{DecompressionStream,Blob,TextDecoder,TextEncoder,AbortController,setTimeout,clearTimeout,setImmediate});if(search.includes('prebuilt'))context.__pbKeepCpu=true;
 if(poison)context.__imgPoison=(arr,name)=>new Proxy(arr,{get(t,k){if(typeof k==='string'&&/^\d+$/.test(k))throw new Error('freed geometry read: '+name);const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v;}});
 if(process.env.PROBE&&search.includes('prebuilt'))context.__pbProbe=+process.env.PROBE;
 const fetchCalls=[];context.fetch=async url=>{fetchCalls.push(url);const file=path.join(base,'public',url.split('?')[0]);if(!fs.existsSync(file))return {ok:false,status:404};const b=fs.readFileSync(file);
  return {ok:true,status:200,json:async()=>JSON.parse(b.toString()),arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};};
 const mem=[];const lb=load('lib/loadBeacon.ts'),steps=[],orig=lb.beacon;lb.beacon=(s,...r)=>{steps.push(s);if(process.env.MEM&&global.gc&&/^w:|pb:done/.test(s)){global.gc();const m=process.memoryUsage();mem.push(s.padEnd(16)+' heap '+(m.heapUsed/1048576).toFixed(0)+' ab '+(m.arrayBuffers/1048576).toFixed(0));}return orig(s,...r);};
 const X=load('lib/town/islandTextures.ts'),turn=()=>new Promise(r=>setImmediate(r)),pictures=async()=>{while(X.islandTexturesState().phase==='loading')await turn();return X.islandTexturesState();};
 if(plan.unpack==='first'){answer();load('lib/town/dlArea.ts').dlMark('prefetch');void X.startIslandTextures();const p=await pictures();assert.ok(p.phase==='ready'&&p.ready>10&&!p.failed.length,'the pictures are there first: '+JSON.stringify(p));}
 // image mode: correctly rounded Math while the town MODULES load (module-level constants), as components/root/gameLoader.ts does
 const crLoad=search.includes('prebuilt=1')&&!search.includes('pbmath=0')?crm.install(Math):null;let worldMod;try{worldMod=load('lib/town/world.ts');}finally{crLoad&&crLoad();}
 const fl=load('lib/fastload.ts'),scene=new T.Scene(),t0=Date.now(),gen=worldMod.buildTownSteps(scene);let waits=0,paused=0,slice=0,played=false,chose=0,came=0;
 let W;for(;;){if(plan.play!=null&&slice>=plan.play)played=true;fl.paceSlice(plan.pace&&!played,0);const r=gen.next();fl.paceSlice(false);slice++;if(r.done){W=r.value;break;}if(plan.unpack==='middle'&&!came){chose||=steps.some(s=>s.startsWith('snap:materials'))?slice:0;if(chose&&slice>=chose+plan.after){came=slice;answer();}}if(r.value===undefined&&plan.pace&&!played)paused++;if(plan.between&&!played)plan.between(scene,fl);if(r.value&&typeof r.value.then==='function')await r.value;else await new Promise(res=>setImmediate(res));waits++;}
 if(plan.unpack){const late=()=>steps.find(s=>s.startsWith('tex:late'))||'';if(plan.unpack==='middle'){assert.ok(came&&came<slice,`the unpacker answered in the middle (chose at ${chose}, answer at ${came}, end ${slice})`);await pictures();}
  assert.equal(!!late(),plan.unpack==='middle','late pictures: '+plan.unpack+' '+late());plan.said=`, pictures ${plan.unpack}${came?` (answer ${came-chose} slices after the choice, ${slice-came} before the end; ${late()})`:''}`;}
 const chunks=[];scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('island-chunk-'))chunks.push(o);});chunks.sort((a,b)=>a.userData.mergeIndex-b.userData.mergeIndex);
 const data={};for(const k of DATA)data[k]=JSON.stringify(W[k]);
 // final scene: every object that is not an island chunk (path, type, name, transform, geometry counts) + the prop specs by value
 const rnd=v=>Math.round(v*1e4)/1e4,objs=[];scene.traverse(o=>{if(o.name.startsWith('island-chunk-')||o.name.startsWith('fishing-backdrop-'))return;/* the backdrop: made during the stream in image mode, at Town's idle time otherwise */const g=o.geometry,p=g&&g.getAttribute&&g.getAttribute('position');
  objs.push([o.type,o.name,o.visible,...o.matrixWorld.elements.map(rnd),p?p.count:-1,g&&g.index?g.index.count:-1,o.material&&!Array.isArray(o.material)?o.material.type:''].join(','));});
 data.sceneObjects=objs.length;data.objList=objs;data.scene=require('node:crypto').createHash('md5').update(objs.join('\n')).digest('hex');
 data.propSpecs=JSON.stringify((W.propSpecs||[]).map(sp=>({k:sp.kind,n:sp.parts.length,c:sp.parts.reduce((a,p)=>a+p.count,0),min:sp.min,max:sp.max})));if(mem.length)console.log(search+'\n'+mem.join('\n'));return {scene,fb:load('lib/graphics/fishingBackdrop.ts'),chunks,ms:Date.now()-t0,steps,fetchCalls,state:load('lib/town/prebuiltIsland.ts').prebuiltState(),data,paused,slices:slice};
}
const md5=s=>crypto.createHash('md5').update(s).digest('hex');
function digest(R){const buf=a=>Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength);
 const keys=[],h=crypto.createHash('md5');for(const c of R.chunks){const g=c.geometry,tag=c.userData.mergeIndex+':'+c.name.replace(c.material.uuid+':','')+':'+c.material.type+':'+c.castShadow;keys.push(tag);h.update(tag);
  for(const k of Object.keys(g.attributes).sort()){h.update(k+g.attributes[k].itemSize);h.update(buf(g.attributes[k]));}if(g.index)h.update(buf(g.index));
  h.update(JSON.stringify([c.userData.pieces,c.userData.shadowCount,c.userData.lampLod]));}
 const d={chunkKeys:md5(keys.join('\n')),chunkBytes:h.digest('hex'),chunks:R.chunks.length};for(const k of [...DATA,'propSpecs'])d[k]=md5(R.data[k]??'');d.scene=R.data.scene;d.sceneObjects=R.data.sceneObjects;return {d,objList:R.data.objList,steps:R.steps};}
function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
const fakeInfo={memory:{geometries:0,textures:0},render:{calls:0,triangles:0},programs:[]};
const between=(r)=>(scene,fl)=>{const x=r();// what can run on the title between two warm slices
 if(x<.3){fl.paceSlice(true,0);fl.paceDue();fl.paceIdle();fl.paceSlice(false);}// a second stepWarm while one is running: a no-op slice
 else if(x<.6){void (fakeInfo.memory.geometries+fakeInfo.render.calls+fakeInfo.programs.length);}// renderer.info read
 else{let n=0;scene.traverse(()=>{n++;});}};// a walk over the scene so far (the compile slice's object list)
const modes=(process.env.MODES||'device,image,snapshot').split(','),quick=process.env.TS_QUICK==='1',seeds=quick?1:+(process.env.SEEDS||5),fails=[],ways=[];
for(const mode of modes){const {search,is}=WAYS[mode],snapshot=mode==='snapshot';
 if(mode!=='device')assert.ok(fs.existsSync(path.join(base,'public/island/current.json')),'run scripts/bake-island.cjs first');
 const runs=[];const go=async(name,plan)=>{const t=Date.now(),R=await world(search,false,plan),wrong=wrongWay(mode,R);runs.push({name,...digest(R),paused:R.paused,slices:R.slices});
  console.log(`${mode} ${name.padEnd(9)} ${R.chunks.length} chunks, ${R.data.sceneObjects} objects, ${R.slices} slices, ${R.paused} pauses taken, ${((Date.now()-t)/1000).toFixed(0)} s${plan.said??''}${wrong?'  <-- '+wrong:''}`);
  if(wrong)ways.push(`${mode} ${name}: ${wrong} (asked for: ${is})`);};
 await go('straight',{pace:false,unpack:snapshot&&'first'});if(!quick)await go('every',{pace:true,unpack:snapshot&&'first'});
 const every=runs[1]||{slices:150000};if(!quick)assert.ok(every.paused>runs[0].paused+100,mode+': the paced build took no pause points ('+every.paused+')');
 for(let s=1;s<=seeds;s++){const r=rng(s*7919);await go('mixed'+s,{pace:true,between:between(r),...(snapshot?{unpack:'middle',after:1+Math.floor(r()*40)}:{play:Math.floor(r()*every.slices)})});}
 if(snapshot)await go('never',{pace:true,unpack:'never'});
 assert.ok(runs.slice(1).every(r=>r.paused>100),mode+': a paced build took no pause points');
 const A=runs[0];for(const B of runs.slice(1))for(const k of Object.keys(A.d))if(A.d[k]!==B.d[k]){fails.push(`${mode} ${B.name}: ${k} differs`);
  if(k==='scene'){const a=new Set(A.objList),b=new Set(B.objList);console.log('  only straight:',A.objList.filter(x=>!b.has(x)).slice(0,4).map(x=>x.slice(0,140)),'\n  only '+B.name+':',B.objList.filter(x=>!a.has(x)).slice(0,4).map(x=>x.slice(0,140)));}}
 console.log(`${mode}: ${runs.length} builds, scene ${A.d.scene}, chunks ${A.d.chunks} (${A.d.chunkBytes.slice(0,10)}), ${DATA.length} data arrays + prop specs: ${fails.filter(f=>f.startsWith(mode)).length?'DIFFER':'identical'}`);}
assert.deepEqual(ways,[],'a build did not take the way it was asked for, so comparing it says nothing about the pause points:\n'+ways.join('\n')+'\n');
assert.deepEqual(fails,[],'pause points changed the island:\n'+fails.join('\n'));
console.log('title-smooth: ok');process.exit(0);
})().catch(e=>{console.error(e&&e.stack||e);process.exit(1);});
