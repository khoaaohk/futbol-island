#!/usr/bin/env node
// mem_kit (Nov 30 2026, memory lane C part 2): lib/graphics/batchMeshes.ts batchRigidMeshes writes plain Float32 parts straight into
// arrays sized up front; it must give BIT-IDENTICAL merged geometries to the copy path (`mem_kit=0`: toNonIndexed / clone + JS arrays).
// Parts: indexed and non-indexed, with and without uv, rotated / non-uniformly scaled, several materials, one lone part (left alone).
// usage: node tests/mem-kit.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
function load(search,file='lib/graphics/batchMeshes.ts',name='batchRigidMeshes'){const cache=new Map(),ctx=vm.createContext({console,Math,Float32Array,Uint16Array,Uint32Array,Int16Array,Uint8Array,Int8Array,Array,Object,Number,String,Map,Set,URLSearchParams,Symbol,Error,JSON,window:{location:{search}}});
 const one=(file)=>{if(!file.endsWith('.ts'))file+='.ts';if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
  const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
  vm.runInContext('(function(exports,module,require){'+code+'\n})',ctx)(mod.exports,mod,id=>id==='three'?T:id.includes('BufferGeometryUtils')?utils:id.startsWith('@/')?one(path.join(base,id.slice(2))):id.startsWith('.')?one(path.resolve(path.dirname(file),id)):req(id));return mod.exports;};
 const m=one(path.join(base,file));return name?m[name]:m;}
const utils=req('three/examples/jsm/utils/BufferGeometryUtils.js');
function scene(){let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;const mats=[new T.MeshStandardMaterial(),new T.MeshStandardMaterial(),new T.MeshBasicMaterial()];
 const g=new T.Group();const geos=()=>{const noUv=new T.BoxGeometry(1,2,3).toNonIndexed();noUv.deleteAttribute('uv');return [new T.BoxGeometry(.3,.7,.2),new T.CylinderGeometry(.1,.2,1,10),new T.SphereGeometry(.4,12,8),noUv,new T.ConeGeometry(.2,.5,6)];};
 for(let i=0;i<60;i++){const list=geos(),m=new T.Mesh(list[i%list.length],mats[i%2]);m.position.set(r()*10,r()*5,r()*10);m.rotation.set(r()*6,r()*6,r()*6);m.scale.set(.5+r(),.5+r(),.5+r());m.castShadow=i%3===0;g.add(m);}
 g.add(new T.Mesh(new T.BoxGeometry(1,1,1),mats[2]));return g;}
const run=search=>{const g=scene(),removed=[];const owned=load(search)(g,removed);return {g,owned,removed};};
const A=run('?mem_kit=0'),B=run('');
assert.equal(B.owned.length,A.owned.length);assert.equal(B.removed.length,A.removed.length);assert.equal(B.g.children.length,A.g.children.length);
for(let i=0;i<A.owned.length;i++){const a=A.owned[i],b=B.owned[i];assert.deepEqual(Object.keys(b.attributes),Object.keys(a.attributes));
 for(const k in a.attributes){const x=a.attributes[k].array,y=b.attributes[k].array;assert.equal(y.constructor,x.constructor);assert.ok(Buffer.from(x.buffer,x.byteOffset,x.byteLength).equals(Buffer.from(y.buffer,y.byteOffset,y.byteLength)),k+' bit-identical');}
 assert.equal(b.index,a.index);assert.deepEqual(b.boundingSphere,a.boundingSphere);}
A.g.children.forEach((c,i)=>{const d=B.g.children[i];assert.equal(d.castShadow,c.castShadow);assert.equal(d.material.type,c.material.type);});
console.log('mem-kit: batchRigidMeshes ok ('+A.owned.length+' merged geometries bit-identical)');
// comicProps KitBuilder: every exported kit function, called with a few seeds, both ways: geometry, tint, cloth bit-identical.
{const KA=load('?mem_kit=0','lib/town/comicProps.ts',null),KB=load('','lib/town/comicProps.ts',null);let kits=0,tris=0;
 const same=(x,y,what)=>{assert.equal(y.constructor.name,x.constructor.name,what);assert.ok(Buffer.from(x.buffer,x.byteOffset,x.byteLength).equals(Buffer.from(y.buffer,y.byteOffset,y.byteLength)),what+' bit-identical');};
 for(const name of Object.keys(KA)){if(typeof KA[name]!=='function'||/^[A-Z]/.test(name)||name==='rnd'||name==='pick'||name==='seedAt'||name==='glowSpot')continue;
  for(const seed of [1,7.5,42,313]){let a,b;try{a=KA[name](seed);}catch{a=undefined;}try{b=KB[name](seed);}catch(e){if(a)throw e;}
   if(!a||!a.geometry){assert.ok(!b||!b.geometry,name);continue;}
   assert.deepEqual(Object.keys(b.geometry.attributes),Object.keys(a.geometry.attributes),name);for(const k in a.geometry.attributes)same(a.geometry.attributes[k].array,b.geometry.attributes[k].array,name+'('+seed+') '+k);
   assert.equal(b.geometry.index,a.geometry.index);same(a.tint,b.tint,name+' tint');assert.equal(!!b.cloth,!!a.cloth,name+' cloth');if(a.cloth)same(a.cloth,b.cloth,name+' cloth');assert.equal(b.triangles,a.triangles);kits++;tris+=a.triangles;}}
 assert.ok(kits>40,'kits '+kits);console.log('mem-kit: comicProps KitBuilder ok ('+kits+' kits, '+tris+' triangles bit-identical)');}
