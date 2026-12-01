#!/usr/bin/env node
// Direct chunk merge (Nov 30 2026, memory lane C; lib/town/world.ts mergeDirect + lib/graphics/vertexPack.ts): the island built three
// ways in Node with the same random seed: (a) `mem_direct=0&mem_pack=0&mem_uv=0` = the clone-per-piece + mergeGeometries path (today),
// (b) `mem_pack=0&mem_uv=0` = direct writer, Float32: every chunk must be BIT-IDENTICAL to (a) (positions, normals, colours, uv, index type and
// values, draw-range data, piece starts), (c) `mem_pack=1` = direct + packed: positions / index identical, normals within 1/65534, colours
// within 1/131070, uv exact (half float) or dropped only where all zero and the material samples no texture.
// Nov 30 part 2: every batch takes the direct path (extra shader attributes aVerge / aTree / aTrail... copied as merge does; no fallback);
// prebuilt-3: mem_kit (and the direct merge of extra attributes) defaults on only with ?prebuilt=1, so (b) / (c) set mem_kit=1.
// (a) also has `mem_kit=0` (no shared primitives) so (b) checks the kit changes too.
// usage: node tests/mem-direct-merge.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
(async()=>{
const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
function world(search){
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
 const stats=load('lib/graphics/vertexPack.ts').packStats;
 return {chunks:scene.children.filter(o=>o.isMesh&&o.name.startsWith('island-chunk-')),ms:Date.now()-t0,stats};
}
for(const look of (process.env.LOOKS??'classic,comic').split(',')){const L=look==='comic'?'look=comic&':'';
const A=world('?'+L+'mem_direct=0&mem_kit=0&mem_pack=0&mem_uv=0'),B=world('?'+L+'mem_kit=1&mem_pack=0&mem_uv=0'),C=world('?'+L+'mem_kit=1&mem_pack=1');console.log('== '+look+': direct batches '+B.stats.direct+', fallback '+B.stats.fallback+' '+JSON.stringify(B.stats.why));assert.equal(B.stats.fallback,0,'every batch direct');
console.log(`chunks ${A.chunks.length}; build ms: old ${A.ms}, direct ${B.ms}, direct+pack ${C.ms}`);
assert.equal(B.chunks.length,A.chunks.length);assert.equal(C.chunks.length,A.chunks.length);
const bytes=ch=>{let b=0;for(const c of ch){const g=c.geometry;for(const k in g.attributes)b+=g.attributes[k].array.byteLength;if(g.index)b+=g.index.array.byteLength;}return b;};
const kind=a=>a.array.constructor.name+(a.normalized?'n':'')+(a.isFloat16BufferAttribute?'h':'');
let exact=0,worstN=0,worstC=0,dropped=0,half=0;
for(let i=0;i<A.chunks.length;i++){const a=A.chunks[i],b=B.chunks[i],c=C.chunks[i],ga=a.geometry,gb=b.geometry,gc=c.geometry,tag=a.name.split(':').slice(0,2).join(':');
 assert.equal(b.name.split(':').slice(0,2).join(':'),tag);assert.equal(a.material.type,b.material.type);
 assert.deepEqual(Object.keys(gb.attributes).sort(),Object.keys(ga.attributes).sort(),tag+' attribute set');
 for(const k in ga.attributes){const x=ga.attributes[k],y=gb.attributes[k];assert.equal(kind(y),kind(x),tag+' '+k+' type');assert.equal(y.itemSize,x.itemSize);
  assert.ok(Buffer.from(x.array.buffer,x.array.byteOffset,x.array.byteLength).equals(Buffer.from(y.array.buffer,y.array.byteOffset,y.array.byteLength)),tag+' '+k+' bit-identical');}
 assert.equal(kind(gb.index),kind(ga.index),tag+' index type');assert.ok(Buffer.from(ga.index.array.buffer,ga.index.array.byteOffset,ga.index.array.byteLength).equals(Buffer.from(gb.index.array.buffer,gb.index.array.byteOffset,gb.index.array.byteLength)),tag+' index');
 assert.deepEqual(JSON.stringify(b.userData.pieces),JSON.stringify(a.userData.pieces));assert.equal(b.userData.shadowCount,a.userData.shadowCount);assert.deepEqual(JSON.stringify(b.userData.lampLod),JSON.stringify(a.userData.lampLod));
 exact++;
 // packed
 assert.ok(Buffer.from(ga.attributes.position.array.buffer).equals(Buffer.from(gc.attributes.position.array.buffer)),tag+' packed positions');
 assert.ok(Buffer.from(ga.index.array.buffer,ga.index.array.byteOffset,ga.index.array.byteLength).equals(Buffer.from(gc.index.array.buffer,gc.index.array.byteOffset,gc.index.array.byteLength)),tag+' packed index');
 for(const k of ['normal','color','uv']){const x=ga.attributes[k],y=gc.attributes[k];if(!x)continue;
  if(!y){assert.equal(k,'uv');for(let j=0;j<x.array.length;j++)assert.equal(x.array[j],0,tag+' dropped uv not zero');assert.ok(!c.material.map);dropped++;continue;}
  if(y.isFloat16BufferAttribute)half++;
  for(let v=0;v<x.count;v++)for(let q=0;q<x.itemSize;q++){const get=(z,w)=>w===0?z.getX(v):w===1?z.getY(v):w===2?z.getZ(v):z.getW(v),e=Math.abs(get(x,q)-get(y,q));/* getX..W decode half floats (getComponent does not) */if(k==='normal')worstN=Math.max(worstN,e);else if(k==='color')worstC=Math.max(worstC,e);else assert.equal(e,0,tag+' uv exact');}}
}
assert.ok(worstN<=1/65534+1e-9,'normal '+worstN);assert.ok(worstC<=1/131070+1e-9,'colour '+worstC);
const MB=b=>(b/1048576).toFixed(1);
console.log(`bit-identical (direct, Float32): ${exact}/${A.chunks.length} chunks; packed: normal err ${worstN.toExponential(2)}, colour err ${worstC.toExponential(2)}, uv dropped ${dropped}, uv half ${half}`);
console.log(`chunk bytes: old ${MB(bytes(A.chunks))} MB, direct ${MB(bytes(B.chunks))} MB, packed ${MB(bytes(C.chunks))} MB; pack stats ${JSON.stringify(C.stats)}`);
}
console.log('mem-direct-merge: ok');
})().catch(e=>{console.error(e);process.exit(1);});
