// The manhole covers' two pictures (lib/graphics/manholeCovers.ts, worked out on the device): Dec 26 2026 painted once per page. The shader
// warm-up (progWarm.ts) and the coin hunt both build covers, and each had painted the same pictures for itself.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),T=require(path.join(base,'node_modules/three'));
global.location={search:''};global.window={location,addEventListener(){},removeEventListener(){},matchMedia:()=>({matches:false}),devicePixelRatio:2};
const cache=new Map();let made=0;global.__coversPainted=()=>{made++;};
function load(file){file=path.resolve(file);for(const e of ['','.ts','.tsx','/index.ts'])if(fs.existsSync(file+e)&&fs.statSync(file+e).isFile()){file+=e;break;}
 if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
 let src=fs.readFileSync(file,'utf8');if(file.endsWith('manholeCovers.ts')){const was=src;src=src.replace('function paintCovers(size:number,width:number){','function paintCovers(size:number,width:number){(globalThis as any).__coversPainted();');assert.notEqual(src,was,'the painter is counted');}
 const code=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
 const r=id=>id==='three'?T:id.startsWith('@/')?load(path.join(base,id.slice(2))):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):require(id);
 new Function('exports','module','require',code)(mod.exports,mod,r);cache.set(file,mod.exports);return mod.exports;}
const M=load(path.join(base,'lib/graphics/manholeCovers.ts'));
const pictures=c=>{let m=null;c.root.traverse(o=>{if(o.material&&o.material.bumpMap)m=o.material;});assert.ok(m,'a cover with its two pictures');return [m.map,m.bumpMap];};

const warm=M.createManholeCovers([{x:0,z:0}]),hunt=M.createManholeCovers([{x:4,z:2},{x:9,z:-3}]);assert.equal(made,1,'painted once for both');
const a=pictures(warm),b=pictures(hunt);
for(const i of [0,1]){assert.notEqual(a[i],b[i],'each set has textures of its own');assert.equal(a[i].image.data,b[i].image.data,'over the same pixels');assert.equal(a[i].image.data.length,256*128*4);}
// letting the first set go must not touch the second one's pixels
warm.dispose();assert.equal(b[0].image.data.length,256*128*4);
const sum=t=>crypto.createHash('sha256').update(t.image.data).digest('hex').slice(0,20);
// the pictures as they were before the change (a wanted change of the covers: put the new sums here)
assert.deepEqual([sum(b[0]),sum(b[1])],['95ba5e09731d4b396e56','6238517cdfed165ec0a7'],'the covers are not the ones they were');
hunt.dispose();console.log('manhole covers: the same two pictures, painted once');
