#!/usr/bin/env node
// Prebuilt WORLD IMAGE MODE (Nov 30 2026, PREBUILT-ISLAND-PLAN.md section 5): builds the island SLICED (as the warm build does) with `?look=comic&prebuilt=1` and a fetch that
// reads public/island/, with the freed piece arrays POISONED (any element read throws, POISON=0 turns it off), and checks every chunk the build makes is BIT-IDENTICAL (attributes, types, index) and has the same userData
// (pieces, shadowCount, lampLod) as a normal build (`?look=comic`). Run scripts/bake-island.cjs first.
// usage: node tests/prebuilt-island.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
require(base+'/scripts/crMath.cjs').install(Math);// Chrome's Math, as the bake uses (scripts/crMath.cjs; tests/prebuilt-exact.cjs)
(async()=>{
const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
async function world(search,poison){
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
 vm.runInContext('(function(exports,module,require){'+code+'\n})',context,{filename:file})(mod.exports,mod,r);cache.set(file,mod.exports);return mod.exports;}
 if(poison)context.__imgPoison=(arr,name)=>new Proxy(arr,{get(t,k){if(typeof k==='string'&&/^\d+$/.test(k))throw new Error('freed geometry read: '+name);const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v;}});
 if(process.env.PROBE&&search.includes('prebuilt'))context.__pbProbe=+process.env.PROBE;
 const fetchCalls=[];context.fetch=async url=>{fetchCalls.push(url);const file=path.join(base,'public',url.split('?')[0]);const b=fs.readFileSync(file);
  return {ok:true,json:async()=>JSON.parse(b.toString()),arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};};
 const mem=[];const lb=load('lib/loadBeacon.ts'),steps=[],orig=lb.beacon;lb.beacon=(s,...r)=>{steps.push(s);if(process.env.MEM&&global.gc&&/^w:|pb:done/.test(s)){global.gc();const m=process.memoryUsage();mem.push(s.padEnd(16)+' heap '+(m.heapUsed/1048576).toFixed(0)+' ab '+(m.arrayBuffers/1048576).toFixed(0));}return orig(s,...r);};
 const scene=new T.Scene(),t0=Date.now(),gen=load('lib/town/world.ts').buildTownSteps(scene);let waits=0;
 let W;for(;;){const r=gen.next();if(r.done){W=r.value;break;}await new Promise(res=>setImmediate(res));waits++;}
 const chunks=[];scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('island-chunk-'))chunks.push(o);});chunks.sort((a,b)=>a.userData.mergeIndex-b.userData.mergeIndex);
 const data={};for(const k of DATA)data[k]=JSON.stringify(W[k]);if(mem.length)console.log(search+'\n'+mem.join('\n'));return {chunks,ms:Date.now()-t0,steps,fetchCalls,state:load('lib/town/prebuiltIsland.ts').prebuiltState(),data};
}
const DATA=['walls','obstacles','roofObstacles','buildings','walkSurfaces','canopies','surfaceAreas','roads','roadJunctions','destinations','landingExclusions','assets','westPark','railAudit','signalHeads'];
const A=await world('?look=comic'),B=await world('?look=comic&prebuilt=1',process.env.POISON!=='0');
const freed=B.steps.filter(s=>s.startsWith('img:'));console.log('image mode: '+freed.join(' | '));assert.ok(freed.length>0,'image mode never freed');
for(const k of DATA)if(A.data[k]!==B.data[k])console.log('DATA DIFFERS: '+k);
console.log(`normal ${A.chunks.length} chunks ${A.ms} ms; prebuilt ${B.chunks.length} chunks ${B.ms} ms, state ${B.state}, fetches ${B.fetchCalls.length}; pb beacons: ${B.steps.filter(s=>s.startsWith('pb:')).slice(-3).join(' | ')}`);
assert.equal(B.state,'ready');assert.equal(A.fetchCalls.length,0);assert.equal(B.chunks.length,A.chunks.length);
const kind=a=>a.array.constructor.name+(a.normalized?'n':'')+(a.isFloat16BufferAttribute?'h':'');const buf=a=>Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength);
let views=0;
for(let i=0;i<A.chunks.length;i++){const a=A.chunks[i],b=B.chunks[i],ga=a.geometry,gb=b.geometry,tag=a.name.replace(a.material.uuid+':','');
 assert.equal(b.name.replace(b.material.uuid+':',''),tag);assert.equal(b.material.type,a.material.type);assert.equal(b.castShadow,a.castShadow);
 assert.deepEqual(Object.keys(gb.attributes).sort(),Object.keys(ga.attributes).sort(),tag);
 for(const k in ga.attributes){assert.equal(kind(gb.attributes[k]),kind(ga.attributes[k]),tag+' '+k);assert.equal(gb.attributes[k].itemSize,ga.attributes[k].itemSize);assert.ok(buf(gb.attributes[k]).equals(buf(ga.attributes[k])),tag+' '+k);}
 assert.equal(kind(gb.index),kind(ga.index));assert.ok(buf(gb.index).equals(buf(ga.index)),tag+' index');
 if(gb.attributes.position.array.buffer.byteLength>gb.attributes.position.array.byteLength)views++;
 assert.equal(JSON.stringify(b.userData.pieces),JSON.stringify(a.userData.pieces));assert.equal(b.userData.shadowCount,a.userData.shadowCount);assert.equal(JSON.stringify(b.userData.lampLod),JSON.stringify(a.userData.lampLod));
 assert.equal(!!b.onBeforeRender.toString().includes('setDrawRange'),!!a.onBeforeRender.toString().includes('setDrawRange'));
 assert.deepEqual(gb.boundingSphere.center.toArray(),ga.boundingSphere.center.toArray());}
console.log(`bit-identical: ${A.chunks.length}/${A.chunks.length} chunks; ${views} are views into a shared bin`);
for(const k of DATA)assert.equal(B.data[k],A.data[k],'world data '+k);
console.log('prebuilt-image: ok');
})().catch(e=>{console.error(e);process.exit(1);});
