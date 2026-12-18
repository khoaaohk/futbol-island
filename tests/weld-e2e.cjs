#!/usr/bin/env node
// WELD-1 end to end (Dec 18 2026; _recovery-nov20/WELD-1.md): the pre-built island built twice in Node (image mode, the harness of
// tests/prebuilt-image.cjs, area-load off so every chunk goes through the main stream's fillSlot), weld OFF (A) and ON (B, the weld
// installed before the build as islandPackDecode.ts does). Checks on the REAL world objects:
//  - every chunk: the same triangles in the same order with bit-identical corner attributes; draw range, groups, userData equal;
//  - every prop spec part / gashapon run (prebuiltData 'final' objects, re-pointed by the weld): its welded vertices are exactly the
//    distinct vertices of the expanded run (positions as a set), big props keep their counts, kinds and order unchanged;
//  - gashapon hide / show on the welded world folds and restores exactly the run's vertices.
// Needs public/island (a prebuilt bake). usage: node tests/weld-e2e.cjs   (~40 s, two island builds)
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
const crm=require(base+'/scripts/crMath.cjs');crm.install(Math);
if(!fs.existsSync(path.join(base,'public/island/current.json'))){console.log('weld-e2e: SKIPPED (no bake in public/island)');process.exit(0);}
(async()=>{
const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
async function world(search,weld){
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
 Object.assign(context,{DecompressionStream,Blob,TextDecoder,TextEncoder,AbortController,setTimeout,clearTimeout,setImmediate,__pbKeepCpu:true});
 context.fetch=async url=>{const file=path.join(base,'public',url.split('?')[0]);if(!fs.existsSync(file))return {ok:false,status:404};const b=fs.readFileSync(file);
  return {ok:true,status:200,json:async()=>JSON.parse(b.toString()),arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};};
 const lb=load('lib/loadBeacon.ts'),steps=[],orig=lb.beacon;lb.beacon=(s,...r)=>{steps.push(s);return orig(s,...r);};
 const un=crm.install(Math);let worldMod,Wm=null;try{worldMod=load('lib/town/world.ts');if(weld){Wm=load('lib/town/islandPackWeld.ts');Wm.installPackWeld();}}finally{un();}
 const scene=new T.Scene(),gen=worldMod.buildTownSteps(scene);let W;
 for(;;){const r=gen.next();if(r.done){W=r.value;break;}if(r.value&&typeof r.value.then==='function')await r.value;else await new Promise(res=>setImmediate(res));}
 await load('lib/town/prebuiltIsland.ts').prebuiltStreamPromise()?.catch(()=>{});
 const chunks=[];scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('island-chunk-'))chunks.push(o);});chunks.sort((a,b)=>a.userData.mergeIndex-b.userData.mergeIndex);
 return {W,chunks,steps,stats:Wm&&Wm.weldStats};
}
const Q='?look=comic&prebuilt=1&pb_snap=0&pb_tex=0&pb_town=0&pb_area=0';
const A=await world(Q,false),B=await world(Q,true);
for(const X of [A,B])assert.ok(!X.steps.some(s=>s.startsWith('pb:fallback')),'fallback: '+X.steps.filter(s=>s.startsWith('pb:')).join(' '));
assert.equal(B.chunks.length,A.chunks.length);
const bits=a=>a instanceof Float32Array?new Uint32Array(a.buffer,a.byteOffset,a.length):a;
let welded=0,vA=0,vB=0;
A.chunks.forEach((a,k)=>{const b=B.chunks[k],ga=a.geometry,gb=b.geometry;assert.equal(b.name,a.name);
 assert.deepEqual([gb.drawRange.start,gb.drawRange.count,JSON.stringify(gb.groups)],[ga.drawRange.start,ga.drawRange.count,JSON.stringify(ga.groups)],a.name);
 assert.deepEqual(Object.keys(b.userData).sort(),Object.keys(a.userData).sort());assert.equal(JSON.stringify(b.userData.pieces),JSON.stringify(a.userData.pieces));/* two vm realms: compare by value */
 const ia=ga.index.array,ib=gb.index.array;assert.equal(ib.length,ia.length,a.name+' index');
 const na=ga.attributes.position.count,nb=gb.attributes.position.count;vA+=na;vB+=nb;if(nb<na)welded++;
 for(const n in ga.attributes){const s=ga.attributes[n].itemSize,X=bits(ga.attributes[n].array),Y=bits(gb.attributes[n].array);assert.ok(gb.attributes[n],n);
  for(let q=0;q<ia.length;q++){const i=ia[q]*s,j=ib[q]*s;for(let c=0;c<s;c++)if(X[i+c]!==Y[j+c])throw new Error(`${a.name} ${n} corner ${q} differs`);}}});
console.log(`chunks: ${A.chunks.length}, welded ${welded}, vertices ${vA} -> ${vB}; corners bit-identical`);
// runs: prop specs (kind order equal) and their parts
const key=p=>p.attribute;const sa=A.W.propSpecs,sb=B.W.propSpecs;assert.equal(sb.length,sa.length);let parts=0,moved=0,big=0;
const triples=(attr,s,n)=>{const a=attr.array,set=new Set();for(let v=s;v<s+n;v++)set.add(a[v*3]+','+a[v*3+1]+','+a[v*3+2]);return set;};
sa.forEach((x,i)=>{const y=sb[i];assert.equal(y.kind,x.kind);assert.equal(y.parts.length,x.parts.length);
 const tot=x.parts.reduce((a,p)=>a+p.count,0);
 x.parts.forEach((p,j)=>{const q=y.parts[j];parts++;if(q.start!==p.start||q.count!==p.count)moved++;if(!p.attribute||!p.attribute.array||!p.attribute.array.length)return;
  if(tot>8000||x.kind==='stall'){assert.equal(q.count,p.count,'big prop keeps its count');big++;}
  const ta=triples(p.attribute,p.start,p.count),tb=triples(q.attribute,q.start,q.count);
  assert.equal(tb.size,ta.size,x.kind+' part '+j+' distinct positions');for(const t of ta)if(!tb.has(t))throw new Error(x.kind+' part '+j+' lost a position');
  assert.ok(q.count<=p.count);});});
console.log(`prop parts: ${parts}, re-pointed ${moved}, big kept ${big}; every welded run = the expanded run's distinct positions`);
// gashapon: hide folds exactly the run, show restores
const gs=B.W.gashaponStatic;
const mids=[];for(const id of ['gs-square-snacks','gs-eleven','gs-sharks','gs-westbeach','gs-cay-sweets','gs-summit'])if(gs&&gs.has(id))mids.push(id);
for(const id of mids){const arrs=new Set();for(const sp of B.W.propSpecs.filter(s=>s.kind==='gashapon'))for(const p of sp.parts)arrs.add(p.attribute);
 const inRun=(a,v)=>B.W.propSpecs.some(s=>s.kind==='gashapon'&&s.parts.some(p=>p.attribute===a&&v>=p.start&&v<p.start+p.count));
 const snap=[...arrs].map(a=>a.array.slice());gs.hide(id);[...arrs].forEach((a,k)=>{for(let i=0;i<a.array.length;i++)if(a.array[i]!==snap[k][i]&&!inRun(a,Math.floor(i/3)))throw new Error(id+' hide moved a vertex outside the gashapon runs');});const changed=[...arrs].map((a,k)=>{let n=0;for(let i=0;i<a.array.length;i++)if(a.array[i]!==snap[k][i])n++;return n;});gs.show(id);
 [...arrs].forEach((a,k)=>{for(let i=0;i<a.array.length;i++)if(a.array[i]!==snap[k][i])throw new Error(id+' show did not restore');});assert.ok(changed.some(n=>n>0),id+' hide folds something');}
console.log(`gashapon hide / show: ${mids.length} machines fold and restore exactly`);
console.log('weld stats',JSON.stringify(B.stats));
console.log('weld-e2e: ok');
})().catch(e=>{console.log('weld-e2e: FAIL',e&&e.stack?e.stack.split('\n').slice(0,4).join('\n'):e);process.exit(1);});
