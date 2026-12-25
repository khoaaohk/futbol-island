// The coral heads and stones one sees from above at the seven dive spots (lib/graphics/divePreview.ts). Run: node tests/dive-heads.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm'),path=require('node:path');
const base=path.resolve(__dirname,'..'),T=require(base+'/node_modules/three');
const G={Math,Map,Set,WeakMap,Uint8Array,Uint16Array,Uint32Array,Int8Array,Int16Array,Int32Array,Float32Array,Float64Array,console,JSON,Number,Object,Array,String,Symbol,Error,Promise,Date,RegExp,isFinite,parseFloat,parseInt,Infinity,NaN,URLSearchParams,process:{env:{NEXT_PUBLIC_LOOK_DEFAULT:'comic'}},location:{search:'?look=comic'},window:{location:{search:'?look=comic'}}};
const loaded=new Map();function load(file){file=path.resolve(base,file);if(loaded.has(file))return loaded.get(file);const mod={exports:{}};loaded.set(file,mod.exports);
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText,{...G,exports:mod.exports,module:mod,
  require:id=>id==='three'?T:id.startsWith('@/')?load(resolveTs(path.resolve(base,id.slice(2)))):id.startsWith('.')?load(resolveTs(path.resolve(path.dirname(file),id))):require('module').createRequire(base+'/package.json')(id)});loaded.set(file,mod.exports);return mod.exports;}
const resolveTs=p=>fs.existsSync(p+'.ts')?p+'.ts':fs.existsSync(p+'.tsx')?p+'.tsx':p+'/index.ts';
const read=f=>fs.readFileSync(path.join(base,f),'utf8');

const P=load('lib/graphics/divePreview.ts'),D=load('lib/town/water/diveSpots.ts'),S=load('lib/town/water/reefSwitch.ts'),C=load('lib/graphics/comicLook.ts');
assert(C.comicOn(),'the look players see');
S.REEF_ON.m={};for(const s of D.DIVE_SPOTS){const g=P.buildDivePreview(s),p=g.getAttribute('position').array,c=g.getAttribute('color').array;let up=0,teal=0;
 for(let i=0;i<p.length;i+=9){const a=[p[i+3]-p[i],p[i+4]-p[i+1],p[i+5]-p[i+2]],b=[p[i+6]-p[i],p[i+7]-p[i+1],p[i+8]-p[i+2]],n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],y=Math.abs(n[1])/(Math.hypot(...n)||1);if(y>.75)continue;up++;
  const r=(c[i]+c[i+3]+c[i+6])/3,q=(c[i+1]+c[i+4]+c[i+7])/3,l=(c[i+2]+c[i+5]+c[i+8])/3;if(q>r*1.3&&l>q*.7&&q>.55)teal++;}
 assert(up>400,s.id+' '+up);assert.equal(teal,0,s.id+': '+teal+' bright teal faces');}
console.log('ok   no bright teal coral head stands at a dive spot in the new sea (they glowed in the turquoise water, Dec 24 2026)');
