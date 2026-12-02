// Node helpers for the island AREA packs (Dec 1 2026, areas-c): loads lib/town/areaPacks.ts (pure) through the TypeScript transpiler,
// and the real ground height (lib/town/venues.ts fieldSurfaceHeight) for camera poses. Used by scripts/island-area-plan.cjs (arrival sets)
// and tests/area-packs.cjs (area-packs, Dec 1 2026; from areas-c).
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json');
const cache=new Map();
function loadTs(name){
 let file=path.isAbsolute(name)?name:path.resolve(base,name);
 if(!fs.existsSync(file)||fs.statSync(file).isDirectory())for(const ext of ['.ts','.tsx','.js','/index.ts'])if(fs.existsSync(file+ext)){file+=ext;break;}
 if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const r=id=>id==='three'?req('three'):id.startsWith('@/')?loadTs(id.slice(2)):id.endsWith('.json')?JSON.parse(fs.readFileSync(path.resolve(path.dirname(file),id),'utf8')):id.startsWith('.')?loadTs(path.resolve(path.dirname(file),id)):req(id);
 new Function('exports','module','require',code)(mod.exports,mod,r);cache.set(file,mod.exports);return mod.exports;
}
const A=loadTs('lib/town/areaPacks.ts');
let groundFn=null;
/** fieldSurfaceHeight(x, z) from the game's own code; null when it cannot load in Node. */
function realGround(){
 if(groundFn!==null)return groundFn||null;
 const g=globalThis;g.window??={location:{search:''},addEventListener(){},removeEventListener(){},matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),devicePixelRatio:1,innerWidth:1280,innerHeight:800};
 g.localStorage??={getItem:()=>null,setItem(){},removeItem(){}};
 try{groundFn=loadTs('lib/town/venues.ts').fieldSurfaceHeight;}catch(e){if(process.env.AREA_DEBUG)console.warn('ground:',e.message);groundFn=false;}
 return groundFn||null;
}
/** Ground height at (x, z): the game's function, else 0. */
function groundFromChunks(){const f=realGround();return (x,z)=>{try{const y=f?f(x,z):0;return Number.isFinite(y)?y:0;}catch{return 0;}};}
module.exports={...A,loadTs,realGround,groundFromChunks,
 /** chunk records -> AreaChunk-like (key, sphere). */
 arrivalChunks:(chunks,pose,o)=>A.arrivalChunks(chunks,pose,o),ringChunks:(chunks,x,z,R)=>A.ringChunks(chunks,x,z,R)};
