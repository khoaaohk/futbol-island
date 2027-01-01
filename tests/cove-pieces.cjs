#!/usr/bin/env node
// The south cove (?cove=1, lib/town/shoreHills): the island's ready-made pieces, laid over the raised beach as the page does it
// (prebuiltIsland.ts fillSlot), keep everything but their height. Every real piece of the baked island goes through the lift, in the packed form
// the game reads (lag_vfmt: colours as half floats on an 8 byte step, normals as signed bytes) and as plain floats.
//  1. a piece that is lifted keeps the form of every list, the very bits of its old corners, and no colour is brighter than the piece had
//  2. the index counts of its meta (piece starts, shadow part, lamp parts, draw range) still cut it between the same triangles
//  3. old corners rise by the bank under them, no more, no less   4. pieces beside the cove are not touched
// Dec 30 2026: the first real build read the half floats as whole numbers: rail bed, kerbs, posts and a tree in town were burnt white.
// usage: node tests/cove-pieces.cjs [-v]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),ts=require('typescript'),T=require('three');
const base=path.resolve(__dirname,'..'),seen=new Map(),at=p=>[p+'.ts',p+'.tsx',p+'/index.ts',p].find(q=>fs.existsSync(q)&&fs.statSync(q).isFile());
function load(f){f=path.resolve(base,f);if(seen.has(f))return seen.get(f).exports;const m={exports:{}};seen.set(f,m);if(f.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(f,'utf8'));return m.exports;}
 new Function('exports','module','require',ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText)(m.exports,m,id=>id.startsWith('@/')?load(at(path.join(base,id.slice(2)))):id.startsWith('.')?load(at(path.resolve(path.dirname(f),id))):require(id));return m.exports;}
const isl=path.join(base,'public/island');if(!fs.existsSync(path.join(isl,'current-s2.json'))){console.log('SKIPPED: no public/island (npm run prebuild)');process.exit(0);}
load('lib/town/shoreHills/island.ts');const C=load('lib/town/shoreHills/index.ts'),L=require('../scripts/pack-decoder.cjs').addV4(load('lib/town/islandPacks.ts')),S=load('lib/town/islandPackSmall.ts'),G=load('lib/town/islandPacksThree.ts');
const dir=path.join(isl,JSON.parse(fs.readFileSync(path.join(isl,'current-s2.json'),'utf8')).comic,'packs'),man=JSON.parse(fs.readFileSync(path.join(dir,'manifest5.json'),'utf8')),file=f=>f.startsWith('/')?path.join(base,'public',f):path.join(dir,f);
const raw=f=>{let b=fs.readFileSync(file(f));if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length);};
const cm=JSON.parse(fs.readFileSync(path.join(dir,'chunks-meta.json'),'utf8')),list=Array.isArray(cm)?cm:cm.chunks??cm.meta??Object.values(cm).find(Array.isArray),metas=new Map(list.map(m=>[m.key,m]));
const arr=a=>a.isInterleavedBufferAttribute?a.data.array:a.array,step=a=>a.isInterleavedBufferAttribute?a.data.stride:a.itemSize,half=a=>!!(a.isFloat16BufferAttribute||a.data?.isFloat16BufferAttribute),I=new T.Matrix4();
let lifted=0,same=0,corners=0,cut=0,noMeta=0,before=0,after=0;const names=[];
for(const small of [true,false]){L.packWeld.on=undefined;L.packWeld.v=small?S.decodeSmall:undefined;L.packWeld.u=undefined;
 for(const p of man.packs)for(const c of L.decodePack(raw(p.file),p.id)){const m=metas.get(c.key);if(!m){noMeta++;continue;}const g=G.chunkToGeometry(c,m),was={};for(const k in g.attributes)was[k]=arr(g.attributes[k]).slice();
  const box=g.boundingBox,out=box.max.x<C.COVE_BOX.minX||box.min.x>C.COVE_BOX.maxX||box.max.z<C.COVE_BOX.minZ||box.min.z>C.COVE_BOX.maxZ,r=C.liftChunk(T,g,I,m);
  if(!r){same++;continue;}assert.ok(!out,'a piece beside the cove was lifted: '+c.key);lifted++;if(small)names.push(c.key.split(':').slice(0,3).join(':')+' +'+r.added);const n=g.attributes.position.count,q=r.geometry,N=q.attributes.position.count;corners+=n;cut+=r.added;assert.deepEqual(Object.keys(q.attributes).sort(),Object.keys(g.attributes).sort());
  for(const k in g.attributes){const a=g.attributes[k],b=q.attributes[k];assert.equal(b.count,N,c.key+' '+k);if(small){before+=was[k].byteLength;after+=arr(b).byteLength;}if(k==='position')continue;
   assert.equal(arr(b).constructor,arr(a).constructor,c.key+' '+k+' changed its form');assert.equal(step(b),step(a));assert.equal(half(b),half(a));assert.equal(b.normalized,a.normalized);assert.equal(b.itemSize,a.itemSize);
   if(k!=='normal')for(let i=0;i<was[k].length;i++)if(arr(b)[i]!==was[k][i])assert.fail(c.key+' '+k+' '+i);
   const v=(x,i,j)=>{const w=arr(x)[i*step(x)+j];return half(x)?T.DataUtils.fromHalfFloat(w):w;};for(let j=0;j<a.itemSize;j++){let hi=-1e9,lo=1e9,h2=-1e9,l2=1e9;for(let i=0;i<n;i++){const w=v(a,i,j);hi=Math.max(hi,w);lo=Math.min(lo,w);}for(let i=0;i<N;i++){const w=v(b,i,j);h2=Math.max(h2,w);l2=Math.min(l2,w);}if(k!=='normal')assert.ok(h2<=hi+Math.abs(hi)*.001+1e-6&&l2>=lo-Math.abs(lo)*.001-1e-6,`${c.key} ${k}: ${lo}..${hi} became ${l2}..${h2}`);if(k==='color')assert.ok(h2<2,'burnt: '+h2);}}
  const A=g.attributes.position,B=q.attributes.position;for(let i=0;i<n;i++){const up=C.bank(A.getX(i),A.getZ(i));if(Math.abs(B.getX(i)-A.getX(i))>1e-4||Math.abs(B.getZ(i)-A.getZ(i))>1e-4||Math.abs(B.getY(i)-A.getY(i)-up)>2e-4)assert.fail(c.key+' corner '+i+' up '+(B.getY(i)-A.getY(i))+' bank '+up);}
  // the counts: what lies before a mark is the same triangles' ground as before (its area seen from above)
  const oi=g.index?.array??Uint32Array.from({length:n},(_,i)=>i),ni=q.index.array,area=(P,ix,a,b)=>{let s=0;for(let t=a;t<b;t+=3){const [x,y,z]=[ix[t],ix[t+1],ix[t+2]],e=(u,w)=>[P.getX(w)-P.getX(u),P.getZ(w)-P.getZ(u)],[p1,p2]=[e(x,y),e(x,z)];s+=Math.abs(p1[0]*p2[1]-p1[1]*p2[0])/2;}return s;},ends=(M,len)=>[...M.pieces.starts,len,...(M.shadowCount===undefined?[]:[M.shadowCount]),...(M.lampLod?[M.lampLod.farIdx,M.lampLod.nearIdx]:[]),M.draw[0],M.draw[0]+Math.max(0,M.draw[1])];
  const e0=ends(m,oi.length),e1=ends(r.meta,ni.length);assert.equal(e0.length,e1.length);for(let i=0;i<e0.length;i++){assert.equal(e1[i]%3,0);if(i%Math.ceil(e0.length/12)&&i<e0.length-6)continue;const u=area(A,oi,0,e0[i]),w=area(B,ni,0,e1[i]);assert.ok(Math.abs(u-w)<=1e-3+u*2e-5,`${c.key}: mark ${i} (${e0[i]} -> ${e1[i]}) cuts at another place: ${u} ${w}`);}
 }}
if(process.argv.includes('-v'))console.log(names.join('\n'));
assert.ok(lifted/2>=8,'only '+lifted/2+' pieces lifted: the bank or the pieces moved?');console.log(`cove-pieces: ok, ${lifted/2} pieces lifted (${corners/2} corners, ${cut/2} triangles added), ${same/2} left alone${noMeta?', '+noMeta/2+' without meta':''}; lists ${(before/1024).toFixed(0)} -> ${(after/1024).toFixed(0)} KB`);
