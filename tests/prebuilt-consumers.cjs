#!/usr/bin/env node
// Per-chunk consumers (Nov 30 2026, PREBUILT-ISLAND-PLAN.md section 4): the static shadow proxies (lib/graphics/staticShadowBatches.ts)
// and the fishing backdrop (lib/graphics/fishingBackdrop.ts) take the island one chunk at a time, so a streamed pre-built island can
// free each chunk's CPU arrays right after handing it over. The comic island is built in Node; then:
//  - the plan computed from per-chunk metadata alone (JSON round trip, keyed by mergeIndex as a manifest would carry it) equals the
//    plan computed from the live geometry;
//  - the incremental builders fed in natural, reversed and shuffled order, each chunk's arrays ZERO-FILLED right after its addChunk,
//    give byte-identical results to the all-at-once functions (proxy positions / index; backdrop positions / colours / normals,
//    cells, full + coarse draw index through select, stats).
// BASE=<git rev> also checks the all-at-once functions against that revision's implementation (before the refactor: 221fe1d8).
// MEASURE=1 prints raw / gzip / brotli sizes of both results (the "bake them instead" option).
// usage: node tests/prebuilt-consumers.cjs   (LOOK=classic for the classic island)
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib'),cp=require('node:child_process'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
require(base+'/scripts/crMath.cjs').install(Math);// Chrome's Math, as the bake uses (scripts/crMath.cjs)
(async()=>{
const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
const look=process.env.LOOK??'comic',search='?'+(look==='comic'?'look=comic':'');
const cache=new Map(),storage=new Map(),gradient={addColorStop(){}};let seed=12345;
const M=Object.create(Math);M.random=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
const ctx=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??(()=>{})});
const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
const context=vm.createContext({console,Math:M,Set,Map,WeakMap,Date,JSON,Promise,queueMicrotask,performance,structuredClone,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Int16Array,Int8Array,Array,Object,Number,String,Error,Symbol,URLSearchParams,
 window:{location:{search},addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false})},CustomEvent:class{constructor(t,o){this.type=t;this.detail=o&&o.detail;}},Event:class{constructor(t){this.type=t;}},navigator:{locks:{request:(_k,fn)=>Promise.resolve().then(fn)}},crypto:{randomUUID:()=>'id-'+M.random().toString(36).slice(2)},localStorage,document:{createElement:()=>({width:0,height:0,getContext:()=>ctx})}});
function load(name){
 let file=path.isAbsolute(name)?name:path.resolve(base,name);if(!fs.existsSync(file)||fs.statSync(file).isDirectory())for(const ext of ['.ts','.tsx','.js'])if(fs.existsSync(file+ext)){file+=ext;break;}
 if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,allowJs:true}}).outputText;
 const r=id=>id==='react'?{useSyncExternalStore:(_s,get)=>get(),useEffect(){},useState(){},useRef(){},createContext(){}}:id==='three'?T:id.includes('BufferGeometryUtils')?utils:id.startsWith('@/')?load(id.slice(2)):
  id.endsWith('.json')?JSON.parse(fs.readFileSync(path.resolve(path.dirname(file),id),'utf8')):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):req(id);
 vm.runInContext('(function(exports,module,require){'+code+'\n})',context)(mod.exports,mod,r);cache.set(file,mod.exports);return mod.exports;}
const scene=new T.Scene(),t0=Date.now();load('lib/town/world.ts').buildTown(scene);
const SB=load('lib/graphics/staticShadowBatches.ts'),FB=load('lib/graphics/fishingBackdrop.ts');
let OLD=null;
if(process.env.BASE){const tmp={};for(const f of ['staticShadowBatches','fishingBackdrop']){const p=path.join(base,'lib/graphics/.base-'+f+'.ts');fs.writeFileSync(p,cp.execFileSync('git',['show',process.env.BASE+':lib/graphics/'+f+'.ts'],{cwd:base}));try{tmp[f]=load(p);}finally{fs.unlinkSync(p);}}OLD=tmp;}
const chunks=scene.children.filter(o=>o.isMesh&&o.name.startsWith('island-chunk-'));
for(let i=1;i<chunks.length;i++)assert.ok(chunks[i].userData.mergeIndex>chunks[i-1].userData.mergeIndex,'scene order = mergeIndex order (a manifest sorted by mergeIndex gives the same plan)');
const {extras}=FB.backdropSources(scene);
console.log(`${look}: ${chunks.length} chunks, ${extras.length} extras, built in ${Date.now()-t0} ms`);
const buf=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const same=(a,b,tag)=>{assert.equal(a.constructor.name,b.constructor.name,tag+' type');assert.ok(buf(a).equals(buf(b)),tag+' bytes');};
/** Feeds one chunk through `add` with its geometry swapped for a private copy, zero-filled the moment `add` returns (= freed). */
const geoms=new Map(chunks.map(c=>[c,c.geometry]));
function feed(mesh,add){const g=geoms.get(mesh)??mesh.geometry,copy=new T.BufferGeometry();
 for(const k in g.attributes){const a=g.attributes[k],c=a.clone();copy.setAttribute(k,c);}if(g.index)copy.setIndex(g.index.clone());copy.drawRange={...g.drawRange};
 mesh.geometry=copy;try{return add();}finally{for(const k in copy.attributes)copy.attributes[k].array.fill(0);copy.index?.array.fill(0);mesh.geometry=g;}}
let rs=7;const rnd=()=>{rs=(rs*1103515245+12345)%2147483648;return rs/2147483648;};
const orders={natural:a=>a.slice(),reversed:a=>a.slice().reverse(),shuffled:a=>{const b=a.slice();for(let i=b.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;}};

// ---------- static shadow proxies
const renderer={shadowMap:{render(){}}};
const proxies=()=>scene.children.filter(o=>o.name==='static-shadow-batch');
function shadowSnapshot(batch){const out=proxies().map(p=>({pos:p.geometry.attributes.position.array.slice(),idx:p.geometry.index.array.slice(),side:p.material.side,shadowSide:p.material.shadowSide,sphere:p.geometry.boundingSphere.center.toArray().concat(p.geometry.boundingSphere.radius)}));
 const stats={groups:batch.stats.groups,casters:batch.stats.casters};batch.dispose();assert.equal(proxies().length,0);return {out,stats};}
const shadowA=shadowSnapshot(SB.createStaticShadowBatches(renderer,scene,true));
const cmpShadow=(x,tag)=>{assert.deepEqual(x.stats,shadowA.stats,tag+' stats');assert.equal(x.out.length,shadowA.out.length);
 x.out.forEach((p,i)=>{same(p.pos,shadowA.out[i].pos,tag+' proxy '+i+' positions');same(p.idx,shadowA.out[i].idx,tag+' proxy '+i+' index');assert.deepEqual([p.side,p.shadowSide,p.sphere],[shadowA.out[i].side,shadowA.out[i].shadowSide,shadowA.out[i].sphere]);});};
if(OLD)cmpShadow(shadowSnapshot(OLD.staticShadowBatches.createStaticShadowBatches(renderer,scene,true)),'base '+process.env.BASE);
// metadata: what a manifest would carry per chunk (by mergeIndex), JSON round trip, no geometry
const shadowMeta=JSON.parse(JSON.stringify(chunks.map(c=>SB.shadowChunkInfo(c)).sort((a,b)=>a.id-b.id)));
const shadowPlan=SB.planStaticShadowBatches(scene.children.map(SB.shadowChunkInfo)),shadowPlanMeta=SB.planStaticShadowBatches(shadowMeta);
assert.deepEqual(shadowPlanMeta,shadowPlan,'shadow plan from metadata = plan from geometry');
for(const [name,order] of Object.entries(orders)){
 const b=SB.beginStaticShadowBatches(shadowPlanMeta);let added=0;
 for(const c of order(chunks))if(feed(c,()=>b.addChunk(c)))added++;
 assert.equal(b.pending,0);cmpShadow(shadowSnapshot(b.finish(renderer,scene,true)),'shadow '+name);
 console.log(`shadow proxies ${name}: ${added} chunks fed + freed, ${shadowA.stats.groups} groups byte-identical`);}
assert.equal(renderer.shadowMap.render.name,'render');

// ---------- fishing backdrop
const backdrops=()=>scene.children.filter(o=>o.name.startsWith('fishing-backdrop-'));
function backdropSnapshot(bd){
 assert.ok(bd.ready);const meshes=[...bd.meshes.entries()];const g0=meshes[0][1].geometry;
 const snap={regions:meshes.map(([r,m])=>r+':'+m.geometry.userData.indexCount),pos:g0.attributes.position.array.slice(),col:g0.attributes.color.array.slice(),nrm:g0.attributes.normal.array.slice(),
  cells:JSON.stringify(bd.cells().map(c=>[c.key,c.region,c.box.min.toArray(),c.box.max.toArray(),c.start,c.count,c.cstart,c.ccount])),
  stats:JSON.stringify({...bd.stats,workMs:0,buildMs:0,drawnTriangles:0}),draws:[]};
 for(const m of meshes)assert.equal(m[1].geometry.attributes.position.array,g0.attributes.position.array,'one shared vertex buffer');
 // full index (every cell drawn, fine), then all coarse (angler far away), then a mixed session at the spawn with near cells kept real
 const near=new Set(bd.cells().slice(0,6).map(c=>c.key));
 for(const [n,from] of [[new Set(),undefined],[new Set(),{x:1e6,z:1e6}],[near,{x:103,z:-20}]]){bd.select(n,undefined,from);
  for(const [,m] of meshes){const g=m.geometry;snap.draws.push(g.index.array.slice(0,g.drawRange.count));}snap.drawn=bd.stats.drawnTriangles;}
 bd.dispose();assert.equal(backdrops().length,0);return snap;}
const cmpBackdrop=(x,y,tag)=>{assert.deepEqual(x.regions,y.regions,tag+' regions');same(x.pos,y.pos,tag+' positions');same(x.col,y.col,tag+' colours');same(x.nrm,y.nrm,tag+' normals');
 assert.equal(x.cells,y.cells,tag+' cells');assert.equal(x.stats,y.stats,tag+' stats');assert.equal(x.draws.length,y.draws.length);x.draws.forEach((d,i)=>same(d,y.draws[i],tag+' draw index '+i));};
const mk=mod=>{const bd=mod.createFishingBackdrop(scene);bd.step(Infinity);return bd;};
const fbA=backdropSnapshot(mk(FB));
if(OLD)cmpBackdrop(backdropSnapshot(mk(OLD.fishingBackdrop)),fbA,'base '+process.env.BASE);
const sources=[...chunks.map(c=>({mesh:c,id:c.userData.mergeIndex})),...extras.map((m,k)=>({mesh:m,id:'extra:'+k}))];
const fbMetaChunks=JSON.parse(JSON.stringify(chunks.map(c=>FB.backdropSourceInfo(c)??{i:c.userData.mergeIndex,skip:true}).sort((a,b)=>(a.id??a.i)-(b.id??b.i))));
const fbInfosMeta=[...fbMetaChunks.map(x=>x.skip?null:x),...extras.map((m,k)=>FB.backdropSourceInfo(m,'extra:'+k))];/* extras are device-built: analysed live */
const fbPlanGeo=FB.planFishingBackdrop(sources.map(s=>FB.backdropSourceInfo(s.mesh,s.id))),fbPlanMeta=FB.planFishingBackdrop(fbInfosMeta);
const planJson=p=>JSON.stringify(p,(k,v)=>v instanceof Map?[...v]:v);
assert.equal(planJson(fbPlanMeta),planJson(fbPlanGeo),'backdrop plan from metadata = plan from geometry');
for(const [name,order] of Object.entries(orders)){
 const b=FB.beginFishingBackdrop(scene,fbPlanMeta);let added=0;
 for(const s of order(sources))if(geoms.has(s.mesh)?feed(s.mesh,()=>b.addChunk(s.mesh,s.id)):b.addChunk(s.mesh,s.id))added++;
 assert.equal(b.pending,0);cmpBackdrop(backdropSnapshot(b.finish()),fbA,'backdrop '+name);
 console.log(`backdrop ${name}: ${added} sources fed + freed, ${fbA.pos.length/3} vertices, ${fbA.draws[0].length/3|0}+ triangles byte-identical`);}
assert.throws(()=>FB.beginFishingBackdrop(scene,fbPlanMeta).finish(),/never added/);
assert.throws(()=>SB.beginStaticShadowBatches(shadowPlanMeta).finish(renderer,scene,true),/never added/);

if(process.env.MEASURE){
 const sizes=list=>{const raw=Buffer.concat(list.map(buf));return [raw.length,zlib.gzipSync(raw,{level:9}).length,zlib.brotliCompressSync(raw,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:9}}).length];};
 const MB=n=>(n/1048576).toFixed(1);
 const fbFull=fbA.draws.slice(0,fbA.regions.length),fbCoarse=fbA.draws.slice(fbA.regions.length,2*fbA.regions.length);
 const rows=[['backdrop positions F32',[fbA.pos]],['backdrop colour U8 + normal I8',[fbA.col,fbA.nrm]],['backdrop full index U32',fbFull],['backdrop coarse index U32',fbCoarse],
  ['backdrop total',[fbA.pos,fbA.col,fbA.nrm,...fbFull,...fbCoarse]],['shadow proxies positions F32',shadowA.out.map(p=>p.pos)],['shadow proxies index U32',shadowA.out.map(p=>p.idx)],['shadow proxies total',shadowA.out.flatMap(p=>[p.pos,p.idx])]];
 for(const [name,list] of rows){const [r,g,b]=sizes(list);console.log(`${name.padEnd(32)} raw ${MB(r).padStart(6)} MB  gzip ${MB(g).padStart(6)} MB  brotli ${MB(b).padStart(6)} MB`);}
}
console.log('prebuilt-consumers: ok');
})().catch(e=>{console.error(e);process.exit(1);});
