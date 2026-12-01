#!/usr/bin/env node
// Prebuilt WORLD IMAGE MODE (Nov 30 2026, PREBUILT-ISLAND-PLAN.md section 5): builds the island SLICED (as the warm build does) with `?look=comic&prebuilt=1` and a fetch that
// reads public/island/, with the freed piece arrays POISONED (any element read throws, POISON=0 turns it off), and checks every chunk the build makes is BIT-IDENTICAL (attributes, types, index) and has the same userData
// (pieces, shadowCount, lampLod) as a normal build (`?look=comic`). Run scripts/bake-island.cjs first.
// usage: node scripts/dev/_steps.cjs (measurement helper, not a test)
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'../..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
const crm=require(base+'/scripts/crMath.cjs');if(!process.env.NUDGE&&!process.env.NOCR)crm.install(Math);// Chrome's Math, as the bake uses (scripts/crMath.cjs; tests/prebuilt-exact.cjs)
// NUDGE=1: simulate ANOTHER engine (JavaScriptCore): sin / cos / atan2 / exp nudged by one ulp in ~2 % of calls. The reference A is a
// crMath build (= the bake); B (image mode) must still equal it (world.ts installs lib/crMath.ts around each builder slice); C (image
// mode with &pbmath=0, the engine's own Math) must differ.
function nudgeMath(){const f=new Float64Array(1),u=new Uint32Array(f.buffer),up=x=>{f[0]=x;if(x>=0){u[0]++;if(u[0]===0)u[1]++;}else{if(u[0]===0)u[1]--;u[0]--;}return f[0];};
 const bits=x=>{f[0]=x;return (u[0]^u[1]*31)>>>0;};for(const k of ['sin','cos','exp','atan2']){const o=Math[k];Math[k]=(a,b)=>{const r=o(a,b);return bits(a)%50===7?up(r):r;};}}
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
 Object.assign(context,{DecompressionStream,Blob,TextDecoder,TextEncoder,AbortController,setTimeout,clearTimeout,setImmediate});if(search.includes('prebuilt'))context.__pbKeepCpu=true;
 if(poison)context.__imgPoison=(arr,name)=>new Proxy(arr,{get(t,k){if(typeof k==='string'&&/^\d+$/.test(k))throw new Error('freed geometry read: '+name);const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v;}});
 if(process.env.PROBE&&search.includes('prebuilt'))context.__pbProbe=+process.env.PROBE;
 const fetchCalls=[];context.fetch=async url=>{fetchCalls.push(url);const file=path.join(base,'public',url.split('?')[0]);if(!fs.existsSync(file))return {ok:false,status:404};const b=fs.readFileSync(file);
  return {ok:true,status:200,json:async()=>JSON.parse(b.toString()),arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};};
 const mem=[];if(global.__beforeWorld)global.__beforeWorld(load,context);const lb=load('lib/loadBeacon.ts'),steps=[],orig=lb.beacon;lb.beacon=(s,...r)=>{steps.push(s);(steps.t||(steps.t=[])).push(performance.now());(steps.h||(steps.h=[])).push(Number(process.hrtime.bigint()/1000n));if(process.env.MEM&&global.gc&&/^w:|pb:done/.test(s)){global.gc();const m=process.memoryUsage();mem.push(s.padEnd(16)+' heap '+(m.heapUsed/1048576).toFixed(0)+' ab '+(m.arrayBuffers/1048576).toFixed(0));}return orig(s,...r);};
 // image mode: correctly rounded Math while the town MODULES load (module-level constants), as components/root/gameLoader.ts does
 const crLoad=search.includes('prebuilt=1')&&!search.includes('pbmath=0')?crm.install(Math):null;let worldMod;try{worldMod=load('lib/town/world.ts');}finally{crLoad&&crLoad();}
 const scene=new T.Scene(),t0=Date.now(),gen=worldMod.buildTownSteps(scene);let waits=0;
 let W;for(;;){const r=gen.next();if(r.done){W=r.value;break;}if(r.value&&typeof r.value.then==='function')await r.value;else await new Promise(res=>setImmediate(res));waits++;if(process.env.YIELDS){const st=[...steps].reverse().find(x=>x.startsWith('w:'))||'?';(globalThis.__y??={})[search]??={};globalThis.__y[search][st]=(globalThis.__y[search][st]||0)+1;}}
 if(process.env.YIELDS)console.log(search,JSON.stringify(globalThis.__y[search]));if(global.__afterWorld)global.__afterWorld(W,scene,search);
 const chunks=[];scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('island-chunk-'))chunks.push(o);});chunks.sort((a,b)=>a.userData.mergeIndex-b.userData.mergeIndex);
 const data={};for(const k of DATA)data[k]=JSON.stringify(W[k]);
 // final scene: every object that is not an island chunk (path, type, name, transform, geometry counts) + the prop specs by value
 const rnd=v=>Math.round(v*1e4)/1e4,objs=[];scene.traverse(o=>{if(o.name.startsWith('island-chunk-')||o.name.startsWith('fishing-backdrop-'))return;/* the backdrop: made during the stream in image mode, at Town's idle time otherwise */const g=o.geometry,p=g&&g.getAttribute&&g.getAttribute('position');
  objs.push([o.type,o.name,o.visible,...o.matrixWorld.elements.map(rnd),p?p.count:-1,g&&g.index?g.index.count:-1,o.material&&!Array.isArray(o.material)?o.material.type:''].join(','));});
 data.sceneObjects=objs.length;data.objList=objs;data.scene=require('node:crypto').createHash('md5').update(objs.join('\n')).digest('hex');
 data.propSpecs=JSON.stringify((W.propSpecs||[]).map(sp=>({k:sp.kind,n:sp.parts.length,c:sp.parts.reduce((a,p)=>a+p.count,0),min:sp.min,max:sp.max})));if(mem.length)console.log(search+'\n'+mem.join('\n'));return {cr:load('lib/crMath.ts'),scene,fb:load('lib/graphics/fishingBackdrop.ts'),chunks,ms:Date.now()-t0,steps,fetchCalls,state:load('lib/town/prebuiltIsland.ts').prebuiltState(),data};
}
const DATA=['walls','obstacles','roofObstacles','buildings','walkSurfaces','canopies','surfaceAreas','roads','roadJunctions','destinations','landingExclusions','assets','westPark','railAudit','signalHeads'];

const show=(W,label)=>{const out=[];for(let k=0;k<W.steps.length;k++){const st=W.steps[k];if(!/^w:|^pb:(data|ready|pack 0)/.test(st))continue;out.push(st.split(' ')[0]+(st.startsWith('pb:pack')?'0':'')+'@'+Math.round(W.steps.t[k]-W.steps.t[0]));}console.log(label+' total '+W.ms+' ms: '+out.join(' '));};
if(process.env.CRSKIP){const un=crm.install(Math);const A=await world('?look=comic',false);un();nudgeMath();
 const cmp=(B,label)=>{const d=Object.keys(A.data).filter(k=>k!=='objList'&&A.data[k]!==B.data[k]);const a=new Set(A.data.objList);const extra=B.data.objList.filter(x=>!a.has(x));
  console.log(label.padEnd(40),B.ms+'ms',d.length?'DIFF '+d.join(','):'same',extra.length?extra.length+' objs e.g. '+extra.slice(0,2).map(x=>x.slice(0,80)).join(' | '):'');};
 for(const x of process.env.CRSKIP.split(';')){const B=await world('?look=comic&prebuilt=1'+(x==='none'?'':'&pb_crskip='+x),false);cmp(B,x);}
 return;}
const insp=require('node:inspector');
for(const q of (process.env.Q||'?look=comic&prebuilt=1,?look=comic&prebuilt=1&pbmath=0,?look=comic').split(',')){let ses;if(process.env.PROF){ses=new insp.Session();ses.connect();await new Promise(r=>ses.post('Profiler.enable',r));await new Promise(r=>ses.post('Profiler.setSamplingInterval',{interval:200},r));await new Promise(r=>ses.post('Profiler.start',r));}
 const W=await world(q,false);show(W,q);
 if(ses){const prof=await new Promise(r=>ses.post('Profiler.stop',(e,x)=>r(x.profile)));fs.writeFileSync(process.env.PROF,JSON.stringify({prof,steps:W.steps.map((s,i)=>[s,W.steps.h[i]])}));}}
})().catch(e=>{console.error(e);process.exit(1);});
