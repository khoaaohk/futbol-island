// Loads the real island world (lib/town/world.ts buildTown) in Node, the same way tests/field-light-collisions.cjs does, plus the
// colliders Town.tsx adds at runtime (vending machines, fishing kiosks) and the rooftop/stair surface model (rooftopTravel.ts).
// Used by scripts/audit-island-connectivity.cjs and tests/island-connectivity.cjs. No browser, no WebGL.
const fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
/** Each fake canvas keeps the strings drawn on it (canvas.texts: the sign check names a board by its words).
 *  opts.onStep(scene, i): called at each buildTownSteps pause (i = 0, 1, ...) with the scene as built so far (the clearance check
 *  reads the meshes before the batching pass merges them). opts.search: the page's query string (`?look=comic` builds the comic look's world).
 *  opts.before(L): called with the loader before the world module loads.
 *  opts.sources: { 'lib/…/file.ts': source text } loads that text in place of the file (tests/walk-regress.cjs: the live collision code). */
async function loadIslandWorld(base=process.cwd(),opts={}){
 const T=require(path.join(base,'node_modules/three'));
 const utils=await import(path.join(base,'node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'));
 const cache=new Map(),gradient={addColorStop(){}};
 const ctx=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(Math.max(1,w*h*4))}),createImageData:(w,h)=>({data:new Uint8ClampedArray(Math.max(1,w*h*4))})},{get:(o,k)=>o[k]??(()=>{})});
 const storage={getItem:()=>null,setItem(){},removeItem(){}};
 const sandbox={console:{log(){},warn(){},error:console.error,info(){}},Math,URLSearchParams,performance,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Uint8ClampedArray,Float64Array,Map,Set,WeakMap,Date,JSON,Array,Object,Promise,
  window:{matchMedia:()=>({matches:false}),location:{search:opts.search||''},localStorage:storage,addEventListener(){},devicePixelRatio:1},localStorage:storage,navigator:{userAgent:'node'},
  document:{createElement:()=>{const c={width:0,height:0,style:{},texts:[]};c.getContext=()=>new Proxy(ctx,{get:(o,k)=>k==='fillText'?(t=>{c.texts.push(String(t));}):o[k]});return c;},addEventListener(){},dispatchEvent(){}},setTimeout,clearTimeout,queueMicrotask,atob,process:{env:{}}};
 const LOCALS='module,exports,require,Math,performance,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Map,Set,Date,JSON,Array,Object';
 function resolve(from,id){const p=id.startsWith('@/')?path.join(base,id.slice(2)):path.resolve(path.dirname(from),id);for(const c of [p+'.ts',p+'.tsx',path.join(p,'index.ts'),p])if(fs.existsSync(c)&&fs.statSync(c).isFile())return c;throw new Error('cannot resolve '+id+' from '+from);}
 function load(file){if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
  if(file.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(file,'utf8'));return m.exports;}
  const src=opts.sources&&opts.sources[path.relative(base,file)];const out=ts.transpileModule(src!=null?src:fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.React}}).outputText;
  // The module body runs inside a function that takes the shared globals as locals: a bare `Math` in a vm context is an interceptor call each
  // time (two thirds of a movement tick's cost here, Dec 22 2026); the results are the same.
  vm.runInNewContext('(function('+LOCALS+'){'+out+'\n})('+LOCALS+')',{...sandbox,module:m,exports:m.exports,require:id=>id==='three'?T:id.includes('BufferGeometryUtils')?utils:(id.startsWith('.')||id.startsWith('@/'))?load(resolve(file,id)):require(require.resolve(id,{paths:[base]}))},{filename:path.relative(base,file)});
  return m.exports;}
 const L=rel=>load(path.join(base,rel));
 // lag_stadium2 (Dec 10 2026, stadium-land): the west extension's numbers are handed over before any island module loads, as
 // components/root/gameLoader.ts does on the page (every module's context copies `sandbox`, so the global is seen by all of them).
 if(L('lib/town/stadium2Gate.ts').stadium2On(opts.search||''))sandbox.__fiStadium2Land=L('lib/town/stadium2Land.ts');
 require('./shore-hand.cjs')(L,opts.search);
 // stadium-join: with the land handed over, stadium-S1's lazy bowl chunk is handed in synchronously too (the page fetches it before the build)
 if(sandbox.__fiStadium2Land)L('lib/town/stadium2Lazy.ts').setStadium2Mod(L('lib/town/stadium2/mount.ts'));
 if(opts.before)opts.before(L);// stadium-S1: e.g. hand a lazily loaded module in before the build (`&lag_stadium2=1`)
 const worldMod=L('lib/town/world.ts'),sim=L('lib/town/simulation.ts'),venues=L('lib/town/venues.ts');
 const scene=new T.Scene();let world;
 if(opts.onStep){const it=worldMod.buildTownSteps(scene);for(let i=0;;i++){const r=it.next();if(r.done){world=r.value;break;}opts.onStep(scene,i,L);}}else world=worldMod.buildTown(scene);
 const extra=[];
 try{const v=L('lib/graphics/vendingMachines.ts').createVendingMachines(new T.Scene(),{coins:()=>0});extra.push(...v.obstacles);}catch(e){console.error('vending colliders not loaded:',e.message);}
 try{extra.push(...L('lib/town/fishing/fishingWorld.ts').fishingKioskObstacles());}catch(e){console.error('fishing kiosk colliders not loaded:',e.message);}
 const obstacles=[...world.obstacles,...extra];
 return {T,L,world,sim,venues,obstacles,extraObstacles:extra,scene};
}
module.exports={loadIslandWorld};
