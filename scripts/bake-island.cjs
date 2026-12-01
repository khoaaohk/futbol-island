#!/usr/bin/env node
// Prebuilt island SPIKE (Nov 30 2026): bakes the island's FINAL merged chunk geometries (lib/town/world.ts chunk-merge, comic look,
// default switches) in Node with the same vm loader the tests use (tests/mem-direct-merge.cjs), so a phone can fetch them instead
// of merging them itself (?prebuilt=1, lib/town/prebuiltIsland.ts).
// Output: public/island/<bakeId>/manifest.json + g<k>.bin (raw typed-array bytes, 4-byte aligned, ~8 MB per bin, spawn-distance order).
// usage: node --expose-gc scripts/bake-island.cjs [--look=comic] [--mem]   (--mem: retained-memory table per load beacon)
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib'),crypto=require('node:crypto'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
const args=process.argv.slice(2),look=(args.find(a=>a.startsWith('--look='))||'--look=comic').slice(7),memTable=args.includes('--mem');
const SPAWN={x:103,z:-20},BIN_TARGET=8*1048576;
(async()=>{
const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
const t0=Date.now();
const cache=new Map(),storage=new Map(),gradient={addColorStop(){}};let seed=12345;
const M=Object.create(Math);M.random=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
const measured=new Map();// BAKE_TRACE_MEASURE=1: who calls measureText during the build
const ctx=new Proxy({measureText(t){if(process.env.BAKE_TRACE_MEASURE){const st=(new Error().stack||'').split('\n').slice(2,4).map(l=>l.trim()).join(' < ');measured.set(st,(measured.get(st)||0)+1);}return {width:t.length*20};},createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??(()=>{})});
const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
const search='?look='+look;
const context=vm.createContext({console,Math:M,Set,Map,WeakMap,Date,JSON,Promise,queueMicrotask,performance,structuredClone,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Int16Array,Int8Array,Array,Object,Number,String,Error,Symbol,URLSearchParams,
  window:{location:{search},addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false})},CustomEvent:class{constructor(t,o){this.type=t;this.detail=o&&o.detail;}},Event:class{constructor(t){this.type=t;}},navigator:{locks:{request:(_k,fn)=>Promise.resolve().then(fn)}},crypto:{randomUUID:()=>'id-'+M.random().toString(36).slice(2)},localStorage,document:{createElement:()=>({width:0,height:0,getContext:()=>ctx})}});
// --phone: what a phone's build sees (coarse pointer, DPR 3, 393x852): the bake must match the device that loads it.
if(args.includes('--phone')){Object.assign(context.window,{matchMedia:q=>({matches:/coarse/.test(q)&&!/fine/.test(q),addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}),devicePixelRatio:3,innerWidth:393,innerHeight:852});context.navigator.userAgent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)';context.navigator.maxTouchPoints=5;}
if(process.env.BAKE_PROBE)process.on('exit',()=>{});
function load(name){
 let file=path.isAbsolute(name)?name:path.resolve(base,name);if(!fs.existsSync(file)||fs.statSync(file).isDirectory())for(const ext of ['.ts','.tsx','.js'])if(fs.existsSync(file+ext)){file+=ext;break;}
 if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,allowJs:true}}).outputText;
 const r=id=>id==='react'?{useSyncExternalStore:(_s,get)=>get(),useEffect(){},useState(){},useRef(){},createContext(){}}:id==='three'?T:id.includes('BufferGeometryUtils')?utils:id.startsWith('@/')?load(id.slice(2)):
  id.endsWith('.json')?JSON.parse(fs.readFileSync(path.resolve(path.dirname(file),id),'utf8')):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):req(id);
 vm.runInContext('(function(exports,module,require){'+code+'\n})',context)(mod.exports,mod,r);cache.set(file,mod.exports);return mod.exports;}
// retained memory per beacon (gc first): what a phone holds at each stage of the builders
const marks=[];
const lb=load('lib/loadBeacon.ts'),orig=lb.beacon;lb.beacon=(step,...rest)=>{if(memTable){global.gc&&global.gc();const m=process.memoryUsage();marks.push([step,Date.now()-t0,m.heapUsed,m.arrayBuffers]);}return orig(step,...rest);};
// typed-array allocation count (three's BufferAttribute is constructed from typed arrays made in this realm or three's)
if(process.env.BAKE_COUNT_MATH){const fns=['sin','cos','tan','exp','log','pow','atan2','atan','asin','acos','cbrt','log2','log10','expm1','log1p','sinh','cosh','tanh','hypot','asinh','acosh','atanh'];const cnt={};for(const f of fns){const o=Math[f];cnt[f]=0;Math[f]=function(){cnt[f]++;return o.apply(null,arguments);};M[f]=Math[f];}process.on('exit',()=>console.log('math calls',JSON.stringify(cnt)));}
// Chrome's Math (correctly rounded sin / cos / tan / exp / log / atan / atan2 / asin / acos / cbrt / pow): the builders and three.js use this
// realm's Math (the sandbox's Math inherits from it), so Node builds the bytes Chrome builds (scripts/crMath.cjs; --native-math = Node's own).
const crMath=require('./crMath.cjs');const uninstallMath=args.includes('--native-math')?()=>{}:crMath.install(Math);
if(process.env.BAKE_COUNT_MATH){const ex={};const op=Math.pow;Math.pow=(a,b)=>{const k=Number.isInteger(b)?'int'+b:'frac '+(new Error().stack||'').split('\n')[2].trim().replace(/\(.*\//,'(');ex[k]=(ex[k]||0)+1;return op(a,b);};process.on('exit',()=>console.log('pow exponents',JSON.stringify(ex)));}
let W;const scene=new T.Scene();const world=load('lib/town/world.ts');const tb=Date.now();W=world.buildTown(scene);const buildMs=Date.now()-tb;uninstallMath();if(crMath.stats.ambiguous||crMath.stats.big)console.warn(`crMath: ${crMath.stats.ambiguous} ambiguous, ${crMath.stats.big} huge-argument calls fell back to Node's Math`);
if(process.env.BAKE_PROBE){const c=[];scene.traverse(o=>{if(o.isMesh&&o.userData.mergeIndex===+process.env.BAKE_PROBE)c.push(o);});console.log('probe',c.map(o=>o.name+' '+o.geometry.attributes.position.count));process.exit(0);}
// --digest=<file>: per-chunk digest only (scripts/pbexact-digest.cjs; compared with Chrome's by scripts/pbexact-dump.cjs / tests/prebuilt-exact.cjs), no bins.
for(const [k,v] of measured)console.log('measureText',v,k);
const digestArg=args.find(a=>a.startsWith('--digest='));if(digestArg){const d=require('./pbexact-digest.cjs').digestScene(scene);fs.writeFileSync(digestArg.slice(9),JSON.stringify(d));const raw=args.find(a=>a.startsWith('--raw='));if(raw)fs.writeFileSync(digestArg.slice(9)+'.raw.json',JSON.stringify(require('./pbexact-digest.cjs').rawSlices(scene,raw.slice(6).split(','))));const det=args.find(a=>a.startsWith('--detail='));if(det)fs.writeFileSync(digestArg.slice(9)+'.detail.json',JSON.stringify(require('./pbexact-digest.cjs').pieceDetail(scene,det.slice(9).split(',').map(Number))));console.log(`digest ${d.length} chunks -> ${digestArg.slice(9)} (build ${(buildMs/1000).toFixed(1)} s)`);process.exit(0);}
const chunks=[];scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('island-chunk-'))chunks.push(o);});
chunks.sort((a,b)=>a.userData.mergeIndex-b.userData.mergeIndex);
const missing=[];const seen=new Set(chunks.map(c=>c.userData.mergeIndex));const maxI=Math.max(...seen);for(let i=0;i<=maxI;i++)if(!seen.has(i))missing.push(i);
// layout
const kindOf=a=>a.isFloat16BufferAttribute?'f16':({Float32Array:'f32',Uint16Array:'u16',Uint32Array:'u32',Int16Array:'i16',Uint8Array:'u8',Int8Array:'i8',Int32Array:'i32'})[a.array.constructor.name];
const items=chunks.map(m=>{const g=m.geometry,c=g.boundingSphere.center,key=m.name.slice('island-chunk-'.length).replace(m.material.uuid+':','');
 if(g.morphAttributes&&Object.keys(g.morphAttributes).length)throw new Error(m.name+' has morph attributes');
 for(const k in g.attributes){if(g.attributes[k].isInterleavedBufferAttribute)throw new Error(m.name+' interleaved '+k);}
 return {m,g,dist:Math.hypot(c.x-SPAWN.x,c.z-SPAWN.z),tag:key};});
const order=[...items].sort((a,b)=>a.dist-b.dist);
const bins=[[]];let binBytes=0;const attrBytes={};let raw=0;
const outChunks=new Array(items.length);
const bakeDirTmp=path.join(base,'public/island/_tmp');fs.rmSync(bakeDirTmp,{recursive:true,force:true});fs.mkdirSync(bakeDirTmp,{recursive:true});
const binBufs=[[]];
for(const it of order){const {m,g}=it;const parts=[];
 const put=(name,a)=>{const bytes=Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength);if(binBytes>0&&binBytes+bytes.length>BIN_TARGET&&parts.length===0){bins.push([]);binBufs.push([]);binBytes=0;}
  const off=binBytes;binBufs[binBufs.length-1].push(bytes);binBytes+=bytes.length;const pad=(4-binBytes%4)%4;if(pad){binBufs[binBufs.length-1].push(Buffer.alloc(pad));binBytes+=pad;}
  attrBytes[name]=(attrBytes[name]||0)+bytes.length;raw+=bytes.length;parts.push(name);
  return {bin:bins.length-1,off,len:a.array.length};};
 const attrs={};for(const k in g.attributes){const a=g.attributes[k];attrs[k]={t:kindOf(a),s:a.itemSize,n:a.normalized||undefined,...put(k,a)};}
 const index=g.index?{t:kindOf(g.index),...put('index',g.index)}:null;
 const bb=new T.Box3().setFromBufferAttribute(g.attributes.position);
 outChunks[items.indexOf(it)]={i:m.userData.mergeIndex,tag:it.tag,mat:m.material.name||m.material.type,cast:m.castShadow,count:g.attributes.position.count,
  attrs,index,draw:g.drawRange.start||g.drawRange.count!==Infinity?[g.drawRange.start,g.drawRange.count]:undefined,groups:g.groups.length?g.groups:undefined,
  sphere:[...g.boundingSphere.center.toArray(),g.boundingSphere.radius],box:[...bb.min.toArray(),...bb.max.toArray()],dist:Math.round(it.dist)};
 bins[bins.length-1].push(m.userData.mergeIndex);}
// write
const binData=binBufs.map(b=>Buffer.concat(b));
const hash=crypto.createHash('sha1');for(const b of binData)hash.update(b);const bakeId=look+'-'+hash.digest('hex').slice(0,10);
const dir=path.join(base,'public/island',bakeId);fs.rmSync(dir,{recursive:true,force:true});fs.renameSync(bakeDirTmp,dir);
binData.forEach((b,k)=>fs.writeFileSync(path.join(dir,`g${k}.bin`),b));
const plain=(v,at)=>{if(v===null||typeof v!=='object')return;const p=Object.getPrototypeOf(v);const cn=p&&p.constructor&&p.constructor.name;if(p!==null&&cn!=='Object'&&cn!=='Array')throw new Error('not plain data at '+at+': '+(p.constructor&&p.constructor.name));for(const k in v)plain(v[k],at+'.'+k);};
const data={roofObstacles:W.roofObstacles,canopies:W.canopies};for(const k in data)plain(data[k],k);
const manifest={data,v:1,bakeId,look,spawn:SPAWN,made:new Date().toISOString(),chunks:outChunks,bins:binData.map((b,k)=>({file:`g${k}.bin`,bytes:b.length,chunks:bins[k].length})),missing};
fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(manifest));
fs.writeFileSync(path.join(base,'public/island/current.json'),JSON.stringify({[look]:bakeId}));
let gz=0,br=0;for(const b of binData){gz+=zlib.gzipSync(b,{level:6}).length;br+=zlib.brotliCompressSync(b,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:9}}).length;}
const MB=b=>(b/1048576).toFixed(1);
console.log(`bake ${bakeId}: ${chunks.length} chunks (missing merge indices ${missing.length}), ${binData.length} bins; build ${(buildMs/1000).toFixed(1)} s, total ${((Date.now()-t0)/1000).toFixed(1)} s`);
console.log(`raw ${MB(raw)} MB, gzip ${MB(gz)} MB, brotli ${MB(br)} MB; manifest ${MB(fs.statSync(path.join(dir,'manifest.json')).size)} MB`);
console.log('by attribute: '+Object.entries(attrBytes).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k} ${MB(v)}`).join(', '));
const kinds={};for(const c of outChunks){for(const k in c.attrs){const t=k+':'+c.attrs[k].t;kinds[t]=(kinds[t]||0)+1;}if(c.index){kinds['index:'+c.index.t]=(kinds['index:'+c.index.t]||0)+1;}}console.log('types: '+JSON.stringify(kinds));
if(memTable){console.log('beacon               s     heapMB  arrayBufMB');for(const [n,ms,h,a] of marks)console.log(`${n.padEnd(20)} ${(ms/1000).toFixed(1).padStart(5)} ${MB(h).padStart(8)} ${MB(a).padStart(9)}`);}
})().catch(e=>{console.error(e);process.exit(1);});
