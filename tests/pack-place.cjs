// pack-place (Dec 3 2026, _recovery-nov20/PACK-PLACE-DEC3.md): lag_packfast, ON by default since Dec 4 2026 in the LEAN setting (LOAD2-DEC4.md). Same numbers on and off:
//   1. static shadow batches: the identity-matrix memcpy path == the per-vertex path (positions + indices), a moved chunk still transforms
//   2. machine triangles (lib/town/machineTris.ts): raw-array path == the Box3 path (random chunks, indexed / not, near zones)
//   3. the pack worker (lib/town/islandPackWorker.ts) on real arrival packs == decodePack on this thread, bit for bit; every array's buffer
//      is in the transfer list; a corrupt pack answers 'integrity'
//   4. wiring pins: LAG_DEFAULT_OFF has 'packfast'; the stream asks for the worker only behind it (and `pp_worker=0`)
const fs=require('fs'),path=require('path'),zlib=require('zlib'),ts=require('typescript'),assert=require('node:assert/strict');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
const cache=new Map();
function load(rel,extra={}){const file=path.resolve(base,rel);if(cache.has(file))return cache.get(file);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
 const mod={exports:{}};cache.set(file,mod.exports);
 const r=id=>id==='three'?T:id.startsWith('./')||id.startsWith('../')?load(path.relative(base,path.resolve(path.dirname(file),id))+'.ts'):req(id);
 new Function('exports','module','require','self',code)(mod.exports,mod,r,extra.self);return mod.exports;}
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
// ---- 1. static shadow batches ----
{const S=load('lib/graphics/staticShadowBatches.ts');
 const mk=(id,nv,ni,moved)=>{const g=new T.BufferGeometry();const p=new Float32Array(nv*3).map(()=>(rnd()-.5)*200);g.setAttribute('position',new T.BufferAttribute(p,3));
  if(ni){const ix=nv>65535?new Uint32Array(ni):new Uint16Array(ni);for(let i=0;i<ni;i++)ix[i]=Math.floor(rnd()*nv);g.setIndex(new T.BufferAttribute(ix,1));}
  const m=new T.Mesh(g,new T.MeshStandardMaterial());m.name='island-chunk-'+id;m.userData.mergeIndex=id;m.castShadow=true;if(moved){m.position.set(3,1,-2);m.rotation.y=.3;}m.updateMatrixWorld(true);return m;};
 const run=fast=>{seed=11;const meshes=[mk(0,300,900),mk(1,70000,90000),mk(2,50,0),mk(3,200,600,true),mk(4,120,300)];for(const m of meshes)m.name='island-chunk-0:0';
  const plan=S.planStaticShadowBatches(meshes.map(S.shadowChunkInfo));const b=S.beginStaticShadowBatches(plan,fast);for(const m of meshes)b.addChunk(m);
  const scene=new T.Scene();b.finish({shadowMap:{render(){}}},scene,true);return scene.children.filter(o=>o.name==='static-shadow-batch').map(o=>[o.geometry.attributes.position.array,o.geometry.index.array]);};
 const a=run(false),f=run(true);assert.equal(a.length,f.length);assert.ok(a.length>=1);
 for(let i=0;i<a.length;i++){assert.deepEqual(Buffer.from(f[i][0].buffer),Buffer.from(a[i][0].buffer),'positions bit-identical');assert.deepEqual([...f[i][1]],[...a[i][1]],'indices identical');}
 console.log('shadow: ok ('+a[0][0].length/3+' verts)');}
// ---- 2. machine triangles ----
{const M=load('lib/town/machineTris.ts');
 const zones=[new T.Box3(new T.Vector3(-14,-2,-14),new T.Vector3(14,9,14)),new T.Box3(new T.Vector3(30,-2,5),new T.Vector3(58,9,33))];
 let kept=0;
 for(let k=0;k<20;k++){const nv=200+Math.floor(rnd()*3000),pos=new T.BufferAttribute(new Float32Array(nv*3).map(()=>(rnd()-.4)*80),3);
  let idx=null;if(k%3){const ni=3*Math.floor(rnd()*2000);const a=k%2?new Uint32Array(ni):new Uint16Array(ni);for(let i=0;i<ni;i++)a[i]=Math.floor(rnd()*nv);idx=new T.BufferAttribute(a,1);}
  const mw=new T.Matrix4();const slow=M.machineTris(pos,idx,mw,zones,false),fast=M.machineTris(pos,idx,mw,zones,true);
  assert.deepEqual(fast?[...fast]:null,slow?[...slow]:null,'machine tris same set, same order ('+k+')');kept+=slow?slow.length/9:0;
  const moved=new T.Matrix4().makeTranslation(2,0,1);assert.deepEqual([...(M.machineTris(pos,idx,moved,zones,true)??[])],[...(M.machineTris(pos,idx,moved,zones,false)??[])],'a moved chunk takes the Box3 path');}
 assert.ok(kept>100,'the test keeps triangles');console.log('machine tris: ok ('+kept+' kept)');}
// ---- 3. the worker ----
(async()=>{
 const P=require('../scripts/pack-decoder.cjs').addV4(load('lib/town/islandPacks.ts'));const posted=[];const self={postMessage:(m,t)=>posted.push({m,t})};
 load('lib/town/islandPackWorker.ts',{self});assert.equal(typeof self.onmessage,'function');
 const dir=path.join(base,'public/island');const cur=JSON.parse(fs.readFileSync(path.join(dir,'current.json'),'utf8'));
 const m=JSON.parse(fs.readFileSync(path.join(dir,cur.comic,'packs/manifest5.json'),'utf8'));
 const list=m.packs.slice(0,Number(process.env.PP_PACKS||12));let chunks=0;
 for(const [k,p] of list.entries()){const gz=fs.readFileSync(path.join(base,'public',p.file));const u=zlib.gunzipSync(gz),ref=P.decodePack(u.buffer.slice(u.byteOffset,u.byteOffset+u.length),p.id);
  const ab=gz.buffer.slice(gz.byteOffset,gz.byteOffset+gz.length);await self.onmessage({data:{id:k,gz:ab,raw:p.raw,pack:p.id}});const {m:out,t}=posted.pop();
  assert.equal(out.id,k);assert.ok(!out.err,'decoded '+(out.err&&out.err.msg));assert.equal(out.chunks.length,ref.length);const tr=new Set(t);
  for(let i=0;i<ref.length;i++){const a=ref[i],b=out.chunks[i];assert.equal(b.key,a.key);assert.equal(b.count,a.count);assert.deepEqual(Object.keys(b.attributes),Object.keys(a.attributes));
   for(const n in a.attributes){const x=a.attributes[n],y=b.attributes[n];assert.equal(y.array.constructor,x.array.constructor);assert.equal(y.itemSize,x.itemSize);assert.equal(y.normalized,x.normalized);
    assert.ok(Buffer.from(y.array.buffer,y.array.byteOffset,y.array.byteLength).equals(Buffer.from(x.array.buffer,x.array.byteOffset,x.array.byteLength)),p.id+' '+a.key+' '+n);assert.ok(tr.has(y.array.buffer),'transferred '+n);}
   if(a.index){assert.ok(Buffer.from(b.index.array.buffer,b.index.array.byteOffset,b.index.array.byteLength).equals(Buffer.from(a.index.array.buffer,a.index.array.byteOffset,a.index.array.byteLength)));assert.ok(tr.has(b.index.array.buffer));}
   assert.deepEqual(b.sphere,a.sphere);assert.deepEqual(b.box,a.box);assert.deepEqual(b.groups,a.groups);assert.deepEqual(b.drawRange,a.drawRange);assert.deepEqual(b.meta,a.meta);chunks++;}}
 {const p=list[0],gz=Buffer.from(fs.readFileSync(path.join(base,'public',p.file)));gz[gz.length>>1]^=0x5a;await self.onmessage({data:{id:99,gz:gz.buffer.slice(gz.byteOffset,gz.byteOffset+gz.length),raw:p.raw,pack:p.id}});
  const {m:out}=posted.pop();assert.equal(out.id,99);assert.equal(out.err&&out.err.reason,'integrity','a corrupt pack: integrity');}
 console.log('worker: ok ('+list.length+' packs, '+chunks+' chunks bit-identical)');
 // ---- 4. wiring ----
 const lag=fs.readFileSync(path.join(base,'lib/lagSwitches.ts'),'utf8'),pb=fs.readFileSync(path.join(base,'lib/town/prebuiltIsland.ts'),'utf8'),ip=fs.readFileSync(path.join(base,'lib/town/islandPacks.ts'),'utf8');
 assert.ok(/\|'packfast'/.test(lag)&&!/LAG_DEFAULT_OFF:readonly LagSwitch\[\]=\[[^;]*'packfast'/.test(lag),'packfast registered and ON by default (load2, Dec 4 2026: the XS approved the lean setting)');
 {const dec=fs.readFileSync(path.join(base,'lib/town/islandPackDecode.ts'),'utf8');assert.ok(/catch\{\/\* default \*\/\}return 1;\}/.test(dec),'LEAN: 1 worker by default (pp_workers=2 = full)');
  assert.ok(/packWorkerOn\(\)\?LEAN_PACKS_AHEAD:3;\}/.test(pb)&&/export const LEAN_PACKS_AHEAD=3;/.test(pb),'LEAN: 3 packs ahead with the worker (pb_ahead=6 = full)');}
 assert.ok(/const packWorkerOn=\(\)=>\{if\(!packFastOn\(\)\)return false;/.test(pb)&&/get\('pp_worker'\)!=='0'/.test(pb),'worker only behind packfast');
 assert.ok(/\.\.\.\(packWorkerOn\(\)\?\{decode:packDecode\}:\{\}\)/.test(pb),'stream gets the worker decode behind the switch');
 assert.ok(/let chunks=o\.decode\?await o\.decode\(gz,p\.raw,p\.id\):null;\n\s*if\(!chunks\)\{/.test(ip),'no worker = the main-thread decode');
 assert.ok(/import\('\.\/islandPackDecode'\)/.test(pb)&&!/from '\.\/islandPackDecode'/.test(pb),'the pool (import.meta) is loaded lazily only');
 console.log('pack-place: ok');
})().catch(e=>{console.error(e);process.exit(1);});
