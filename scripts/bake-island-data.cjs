#!/usr/bin/env node
// Prebuilt island, GAMEPLAY DATA + CHUNK METADATA bake (Nov 30 2026, lane "bake-data"; lib/town/prebuiltData.ts, prebuiltMeta.ts).
// Builds the island in Node (same vm loader as tests/mem-direct-merge.cjs / scripts/bake-island.cjs) and writes, next to the loader's
// pack manifest (public/island/<bakeId>/packs/), keyed by mergeIndex `i` like that manifest:
//   gameplay.json(.gz)     WorldDataV1 (serializeWorldData)
//   chunks-meta.json(.gz)  {v, keys:{order:'merge'}, cloth?, chunks:[ChunkMetaV1 + shadow + backdrop] in mergeIndex order}
//   world-index.json       what exists (files, sizes, hashes) so one fetch tells the device
// usage: node --expose-gc scripts/bake-island-data.cjs [--look=comic] [--out=<dir>] [--leftovers]
// opts.snap (snap-bake, Dec 1 2026): capture hooks of scripts/bake-island-snap.cjs {onModule(file,exports), begin(load), beacon(step,scene), end(world,scene)}:
// read-only observers (exports wrapped to record material recipes / handles); the build's bytes do not change (tests/snap-bake.cjs (e)).
// As a module: require('./bake-island-data.cjs').bakeWorld(search, opts) → {world, scene, chunks, load, data, meta, ...} (tests).
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib'),crypto=require('node:crypto');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),ts=req('typescript');
let utilsP=null;
let canvasSeq=0;
async function sandbox(search,hooks={}){
 const utils=await(utilsP??=import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'));
 const cache=new Map(),storage=new Map(),gradient={addColorStop(){}};let seed=12345;
 const M=Object.create(Math);M.random=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
 const ctx=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??(()=>{})});
 const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
 const win=search===null?{addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false})}:{location:{search},addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false})};
 const context=vm.createContext({atob,process:{env:{}}/* town-bake: modules Town loads after the world (scripts/bake-town.cjs) read process.env */,console,Math:M,Set,Map,WeakMap,Date,JSON,Promise,queueMicrotask,performance,structuredClone,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Int16Array,Int8Array,Array,Object,Number,String,Error,Symbol,URLSearchParams,
  window:win,CustomEvent:class{constructor(t,o){this.type=t;this.detail=o&&o.detail;}},Event:class{constructor(t){this.type=t;}},navigator:{locks:{request:(_k,fn)=>Promise.resolve().then(fn)}},crypto:{randomUUID:()=>'id-'+M.random().toString(36).slice(2)},localStorage,document:{createElement:()=>{const c={width:0,height:0,getContext:()=>ctx};if(hooks.decoders){/* snap-load: the snapshot bake records each canvas's creation order and its fills (rect / text, with the fill style and font at the call) for the device's standalone sign drawer; reads go to the same shared stub, so nothing a builder measures changes */c.__seq=canvasSeq++;c.__ops=[];const rec=new Proxy(ctx,{get:(o,k)=>k==='fillText'?(t,...a)=>{c.__ops.push(['text',String(t),o.fillStyle,o.font,...a]);}:k==='fillRect'?(...a)=>{c.__ops.push(['rect',o.fillStyle,...a]);}:o[k],set:(o,k,v)=>{o[k]=v;return true;}});c.getContext=()=>rec;}return c;}}});
 context.__fiBakeKeepStray=true;/* SEO-REL-21: the bake's chunk meta comes from the uncut island (islandPacksThree.ts strayCutMerged) */
 if(hooks.decoders)Object.assign(context,{TextDecoder,TextEncoder});// snap oracle: islandPacks.ts decodePack in this realm (only lib/town/islandPacks.ts / prebuiltIsland.ts read it)
 function load(name){
  let file=path.isAbsolute(name)?name:path.resolve(base,name);if(!fs.existsSync(file)||fs.statSync(file).isDirectory())for(const ext of ['.ts','.tsx','.js'])if(fs.existsSync(file+ext)){file+=ext;break;}
  if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
  const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,allowJs:true}}).outputText;
  const r=id=>id==='react'?{useSyncExternalStore:(_s,get)=>get(),useEffect(){},useState(){},useRef(){},createContext(){}}:id==='three'?T:id.includes('BufferGeometryUtils')?utils:id.startsWith('@/')?load(id.slice(2)):
   id.endsWith('.json')?JSON.parse(fs.readFileSync(path.resolve(path.dirname(file),id),'utf8')):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):req(id);
  vm.runInContext('(function(exports,module,require){'+code+'\n})',context,{filename:file})(mod.exports,mod,r);cache.set(file,mod.exports);if(hooks.onModule)hooks.onModule(file,mod.exports);return mod.exports;}
 // lag_stadium2 (Dec 10 2026, stadium-land): a switch-on search hands the west extension's numbers over before any island module loads
 // (components/root/gameLoader.ts does it on the page). Switch off: nothing is loaded and the realm is as before.
 if(load('lib/town/stadium2Gate.ts').stadium2On(search??'')){context.__fiStadium2Land=load('lib/town/stadium2Land.ts');(context.__fiBakeNoPlants=process.env.FI_SHORE==='1',require('./shore-hand.cjs')(load,search));/* ?shore=1 only */load('lib/town/stadium2Lazy.ts').setStadium2Mod(load('lib/town/stadium2/mount.ts'));}/* stadium-join: S1's bowl chunk in too (s2Cut: the old bowl is not baked) */
 return load;}
/** search: '?look=comic' etc.; null = a window without location (tests/comic-inert.cjs's shipped island). */
async function bakeWorld(search='?look=comic',opts={}){
 // installed BEFORE any module loads: module-level constants (track layout, tables) are computed with it too
 const unMath=opts.nativeMath?()=>{}:require('./crMath.cjs').install(Math);
 const load=await sandbox(search,{onModule:opts.snap&&opts.snap.onModule,decoders:!!opts.snap}),t0=Date.now();if(opts.snap)opts.snap.begin(load);
 const PM=load('lib/town/prebuiltMeta.ts'),PD=load('lib/town/prebuiltData.ts'),LP=load('lib/town/lampPost.ts');
 const lb=load('lib/loadBeacon.ts'),orig=lb.beacon;let scene=null;const lampCandidates=[];let traversalOrder=null;const snaps={};
 const SNAP=['w:elev-drape','w:town-depth','w:canopies','w:batch-prep'];
 const town=()=>scene.children.find(c=>c.type==='Group'&&c.getObjectByName('southeast-ferry'));
 lb.beacon=(step,...rest)=>{
  if(step==='w:batch-objects'&&scene){const tw=town();tw.traverse(o=>{const n=o.userData&&o.userData.lampNear;if(n)lampCandidates.push(n);});traversalOrder=PM.traversalMaterialOrder(tw);}
  if(opts.leftovers&&scene&&SNAP.includes(step)){const m=new Map();scene.traverse(o=>{const p=o.geometry&&o.geometry.getAttribute&&o.geometry.getAttribute('position');m.set(o,{p:o.position.toArray(),q:o.quaternion.toArray(),s:o.scale.toArray(),g:o.geometry,a:p&&p.array,v:p&&p.version});});snaps[step]=m;}
  if(opts.snap)opts.snap.beacon(step,scene);
  return orig(step,...rest);};
 const TR=load('lib/town/trainRunning.ts'),origTR=TR.createTrainRunning;let obstaclesBeforeCleanup;
 TR.createTrainRunning=(sc,obstacles,...rest)=>{if(obstacles)obstaclesBeforeCleanup=obstacles.length;return origTR(sc,obstacles,...rest);};
 // Chrome's correctly rounded Math while the island builds (scripts/crMath.cjs, lane "exact"): the data must come from the island the packs hold
 scene=new T.Scene();let world;try{world=load('lib/town/world.ts').buildTown(scene);}finally{unMath();}const buildMs=Date.now()-t0;
 TR.createTrainRunning=origTR;lb.beacon=orig;if(opts.snap)opts.snap.end(world,scene);
 const chunks=[];scene.traverse(o=>{if(o.isMesh&&o.name.startsWith(PM.CHUNK_PREFIX)&&(process.env.FI_SHORE!=='1'||o.userData.mergeIndex!==undefined)/* the shore's own meshes are made on the page */)chunks.push(o);});chunks.sort((a,b)=>a.userData.mergeIndex-b.userData.mergeIndex);
 const keyCtx={order:PM.chunkMaterialOrder(chunks)};
 // lamp positions: the merge keeps them in a closure; read them back (prebuiltMeta.probeLampSpots) with lampNear2 replaced
 const origR2=LP.lampNear2;let r2=0;const setR2=v=>{r2=v;LP.lampNear2=()=>r2;};const spots=new Map();
 try{for(const c of chunks)if(c.userData.lampLod&&!c.userData.lampSpots)spots.set(c,PM.probeLampSpots(c,lampCandidates,setR2));}finally{LP.lampNear2=origR2;}
 const keepCpu=PD.propBuffers(world);
 const SB=load('lib/graphics/staticShadowBatches.ts'),FB=load('lib/graphics/fishingBackdrop.ts');
 // pb-size (pack v2 'q1'): the device gets QUANTISED positions, and the backdrop plan classifies pieces by size: plan it from the
 // positions the device will decode (scripts/island-pack-codec.cjs roundTrip), or its live check refuses chunks near a size threshold.
 const QC=require('./island-pack-codec.cjs'),asDecoded=(c,fn)=>{const a=c.geometry?.attributes?.position;if(!a||!(a.array instanceof Float32Array))return fn();
  const orig=a.array;a.array=QC.roundTrip('position',orig,a.itemSize);try{return fn();}finally{a.array=orig;}};
 const meta=chunks.map(c=>({...PM.serializeChunkMeta(c,{...keyCtx,lampSpots:m=>spots.get(m),keepCpu}),shadow:SB.shadowChunkInfo(c),backdrop:asDecoded(c,()=>FB.backdropSourceInfo(c))}));
 const data=PD.serializeWorldData(world,{scene,chunkKey:m=>PM.chunkKeyOf(m,keyCtx),obstaclesBeforeCleanup});
 let leftovers=null;
 if(opts.leftovers){const alive=new Set();scene.traverse(o=>alive.add(o));leftovers=[];const near=(a,b)=>a.every((x,i)=>Math.abs(x-b[i])<1e-9);
  for(const [step0,step1,label] of [['w:elev-drape','w:town-depth','elev-drape'],['w:town-depth','w:canopies','town-depth'],['w:canopies','w:batch-prep','canopies']]){const A=snaps[step0],B=snaps[step1];if(!A||!B)continue;
   for(const [o,b] of B){if(!alive.has(o)||o.name.startsWith(PM.CHUNK_PREFIX))continue;const a=A.get(o);
    if(!a){leftovers.push({step:label,what:'added',path:PD.objectPath(scene,o).join('/'),type:o.type});continue;}
    const moved=!near(a.p,b.p)||!near(a.q,b.q)||!near(a.s,b.s),geo=a.g!==b.g||a.a!==b.a||a.v!==b.v;
    if(moved||geo)leftovers.push({step:label,what:(moved?'moved':'')+(geo?' geometry':''),path:PD.objectPath(scene,o).join('/'),type:o.type,dy:+(b.p[1]-a.p[1]).toFixed(4),dxz:+Math.hypot(b.p[0]-a.p[0],b.p[2]-a.p[2]).toFixed(4),final:b.p});}}}
 return {world,scene,chunks,load,data,meta,keyCtx,traversalOrder,buildMs,obstaclesBeforeCleanup,leftovers,PM,PD};}
/** Writes gameplay.json(.gz), chunks-meta.json(.gz) and world-index.json into `out` (the pack folder). */
function writeWorldFiles(r,out,look){
 fs.mkdirSync(out,{recursive:true});
 const files={gameplay:JSON.stringify(r.data),'chunks-meta':JSON.stringify({v:1,look,keys:{order:'merge'},chunks:r.meta})};const index={v:1,look,made:new Date().toISOString(),files:{}};
 for(const [name,txt] of Object.entries(files)){const raw=Buffer.from(txt),gz=require('./island-gzip.cjs').gzipIsland(raw);fs.writeFileSync(path.join(out,name+'.json'),raw);const sha1=crypto.createHash('sha1').update(raw).digest('hex').slice(0,12),file=`${name}-${require('./island-gzip.cjs').nameOf(gz)}.json.gz`;/* release-2: content-hashed name, cached immutable (next.config.mjs) */
  fs.writeFileSync(path.join(out,file),gz);
  index.files[name]={file,raw:raw.length,gzip:gz.length,sha1};
  console.log(`${name}: raw ${(raw.length/1024).toFixed(0)} KB, gzip ${(gz.length/1024).toFixed(0)} KB`);}
 fs.writeFileSync(path.join(out,'world-index.json'),JSON.stringify(index,null,1));
 return index;}
module.exports={bakeWorld,sandbox,writeWorldFiles};
if(require.main===module)(async()=>{
 const args=process.argv.slice(2),look=(args.find(a=>a.startsWith('--look='))||'--look=comic').slice(7);
 const r=await bakeWorld('?look='+look,{leftovers:args.includes('--leftovers')});
 let out=(args.find(a=>a.startsWith('--out='))||'').slice(6);
 if(!out){const cur=path.join(base,'public/island/current.json');const id=fs.existsSync(cur)?JSON.parse(fs.readFileSync(cur,'utf8'))[look]:null;out=id?path.join(base,'public/island',id,'packs'):path.join(base,'public/island/_data-'+look);}
 const index=writeWorldFiles(r,out,look);
 const parts={};for(const k of Object.keys(r.data.fields))parts[k]=JSON.stringify(r.data.fields[k]).length;parts.propSpecs=JSON.stringify(r.data.propSpecs).length;parts.gashapon=JSON.stringify(r.data.gashapon).length;parts.cloth=JSON.stringify(r.data.cloth).length;
 console.log('gameplay parts (KB): '+Object.entries(parts).map(([k,v])=>k+' '+(v/1024).toFixed(0)).join(', '));
 fs.writeFileSync(path.join(out,'world-index.json'),JSON.stringify(index,null,1));
 console.log(`bake-island-data ${look}: ${r.chunks.length} chunks, build ${(r.buildMs/1000).toFixed(1)} s, cleanup obstacles ${r.data.cleanupObstacles}, lamp chunks ${r.meta.filter(m=>m.lampLod).length} → ${path.relative(base,out)}`);
 if(r.leftovers){const by={};for(const l of r.leftovers){const k=l.step+' '+l.what;by[k]=(by[k]||0)+1;}console.log('leftover changes in skipped steps: '+JSON.stringify(by));
  for(const l of r.leftovers.slice(0,200))console.log(`  ${l.step.padEnd(10)} ${l.what.padEnd(16)} ${l.type.padEnd(13)} dy ${l.dy} dxz ${l.dxz}  ${l.path}`);}
})().catch(e=>{console.error(e);process.exit(1);});
