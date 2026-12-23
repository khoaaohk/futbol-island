#!/usr/bin/env node
// FIX-1221 item 2: FLOAT SCAN. Builds the island like scripts/bake-island.cjs (same vm loader, look, FI_STADIUM2=1 = the switch-on island) and lists every
// rigid / anchored prop group whose flat base floats > 5 cm over the lowest ground under its footprint (elevationDrape.ts groupFloat), by kind
// and area. SCAN_ON=1 also turns SLOPE_SEAT on (the fix as the next island version would bake it) and scans again after it. Writes nothing to public/.
// usage: FI_STADIUM2=1 [SCAN_ON=1] node --max-old-space-size=8192 scripts/float-scan.cjs [--out=<json>]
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
// stadium2-land (Dec 10 2026, L1 / MEMORY-RULES R8): FI_STADIUM2=1 bakes the lag_stadium2 (west extension) island as its OWN bake:
// id '<look>s2-<hash>' (never matches the default's '<look>-' cleanup), pointer current-s2.json (current.json is not touched), packs in the
// shared content-addressed /island/p/ store, so every tile that did not change is the default's own file (0 new bytes) and only the
// west tiles are new. FI_BAKE_ROOT moves the whole thing elsewhere (measurements).
const S2BAKE=process.env.FI_STADIUM2==='1';
const search='?look='+look+(S2BAKE?'&lag_stadium2=1':'');
const context=vm.createContext({console,Math:M,Set,Map,WeakMap,Date,JSON,Promise,queueMicrotask,performance,structuredClone,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Int16Array,Int8Array,Array,Object,Number,String,Error,Symbol,URLSearchParams,
  window:{location:{search},addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false})},CustomEvent:class{constructor(t,o){this.type=t;this.detail=o&&o.detail;}},Event:class{constructor(t){this.type=t;}},navigator:{locks:{request:(_k,fn)=>Promise.resolve().then(fn)}},crypto:{randomUUID:()=>'id-'+M.random().toString(36).slice(2)},localStorage,document:{createElement:()=>({width:0,height:0,getContext:()=>ctx})}});
// --phone: what a phone's build sees (coarse pointer, DPR 3, 393x852): the bake must match the device that loads it.
if(args.includes('--phone')){Object.assign(context.window,{matchMedia:q=>({matches:/coarse/.test(q)&&!/fine/.test(q),addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}),devicePixelRatio:3,innerWidth:393,innerHeight:852});context.navigator.userAgent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)';context.navigator.maxTouchPoints=5;}
if(process.env.BAKE_PROBE)process.on('exit',()=>{});
context.__fiBakeKeepStray=true;/* SEO-REL-21: record the uncut island (islandPacksThree.ts strayCutMerged; the cut runs at load) */
let s2Pending=S2BAKE;
function load(name){
 if(s2Pending){s2Pending=false;context.__fiStadium2Land=load('lib/town/stadium2Land.ts');load('lib/town/stadium2Lazy.ts').setStadium2Mod(load('lib/town/stadium2/mount.ts'));/* stadium-join: the packs world gets S1's cut too (same as bake-island-data.cjs) */}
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
const ED=load('lib/town/elevationDrape.ts'),EL=load('lib/town/elevation.ts'),GLOBE={x:-165,z:-89};
const area=(x,z)=>Math.hypot(x-GLOBE.x,z-GLOBE.z)<70?'globe-slope':x<-140?'stadium-west':x>440?'summit-isle':Math.abs(x)>380||Math.abs(z)>230?'coast':'town-hills';
const scan=()=>{const groups=new Map();for(const p of EL.elevBuild.pieces)if(p.group&&p.anchored){let l=groups.get(p.group);if(!l)groups.set(p.group,l=[]);l.push(p);}
 const out=[];for(const list of groups.values()){const f=ED.groupFloat(list);if(!f)continue;const k=(list.find(p=>p.mesh.userData.propTag)?.mesh.userData.propTag?.kind)||'untagged';
  if(f.float>.05)out.push({kind:k,area:area(f.x,f.z),x:+f.x.toFixed(1),z:+f.z.toFixed(1),float:+f.float.toFixed(3),fall:+f.fall.toFixed(2),w:+f.w.toFixed(1),d:+f.d.toFixed(1),h:+(f.top-f.min).toFixed(2)});}
 return {groups:groups.size,floating:out};};
const sum=r=>{const by={},ar={};for(const o of r.floating){by[o.kind]=(by[o.kind]||0)+1;ar[o.area]=(ar[o.area]||0)+1;}return {groups:r.groups,floating:r.floating.length,byKind:by,byArea:ar,max:r.floating.reduce((m,o)=>Math.max(m,o.float),0)};};
const R={};const os=ED.seatProps,ol=ED.slopeSeat;if(process.env.SCAN_ON==='1')ED.SLOPE_SEAT.on=true;
ED.seatProps=function(){const r=os.apply(this,arguments);R.before=scan();return r;};
ED.slopeSeat=function(){const r=ol.apply(this,arguments);R.fix=r;R.after=scan();return r;};
const scene=new T.Scene();load('lib/town/world.ts').buildTown(scene);uninstallMath();
const rep={island:process.env.FI_STADIUM2==='1'?'s2':'default',before:R.before&&sum(R.before),after:R.after&&sum(R.after),fix:R.fix,top:(R.before?.floating||[]).sort((a,b)=>b.float-a.float).slice(0,40),afterTop:(R.after?.floating||[]).sort((a,b)=>b.float-a.float).slice(0,15)};
const o=args.find(a=>a.startsWith('--out='));if(o)fs.writeFileSync(o.slice(6),JSON.stringify(rep,null,1));console.log(JSON.stringify({before:rep.before,after:rep.after,fix:rep.fix}));process.exit(0);
})();
