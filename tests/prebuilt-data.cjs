#!/usr/bin/env node
// Prebuilt island, gameplay data + chunk metadata (Nov 30 2026, lane "bake-data"; lib/town/prebuiltData.ts, lib/town/prebuiltMeta.ts,
// scripts/bake-island-data.cjs). Two islands built in two fresh sandboxes (A = the bake, B = "the device"):
//  1. data round trip: serialise A → JSON → apply onto B whose arrays were emptied / scrambled first ('pre' then 'final') → every
//     field deep-equals A (propSpecs / gashapon runs compared by stable reference), array identities unchanged, aliases kept;
//  2. metadata round trip per chunk: a fresh mesh on B's chunk geometry + A's metadata equals B's merged chunk (userData, flags, draw
//     range, bounds) and its hooks behave the same (shadow pass, lamp LOD at probe cameras, far fade, shadow cut);
//  3. stable keys: A and B give identical key sets, one key per chunk; the device rule (traversal order at batch-objects) gives the
//     same material keys as the bake's merge order;
//  4. look off (tests/comic-inert.cjs's shipped island): after the round trip the comic-inert EXPECT hashes still match.
// usage: node --expose-gc tests/prebuilt-data.cjs   (SKIP_INERT=1 skips 4)
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),T=require('node:module').createRequire(path.resolve(__dirname,'../package.json'))('three');
const {bakeWorld}=require('../scripts/bake-island-data.cjs');
const DATA_FIELDS=['buildings','roofObstacles','obstacles','walkSurfaces','canopies','landingExclusions','surfaceAreas','roads','roadJunctions','destinations','assets','signalHeads','walls'];
const OBJECTS=['squareArrival','arcadeDoor','storeDoor','railAudit'];
const plain=x=>JSON.parse(JSON.stringify(x));
function scramble(w){const ids={};for(const k of DATA_FIELDS){const a=w[k];ids[k]=a;const keep=a.filter((_,i)=>i%3===0).reverse();a.length=0;a.push(...keep);a.unshift({x:-1,z:-1,w:0,d:0,junk:true});/* in front, not in place of a row: replacing the last kept roof obstacle while `walls` still held it broke their shared identity in the test only (Dec 23 2026) */}
 for(const k of OBJECTS){if(k==='railAudit'){w[k].rails.length=0;w[k].posts.length=1;}else{w[k].x=0;w[k].junk=1;}}w.propSpecs.length=0;return ids;}
function specView(w,PD,PM,keyCtx,scene){const owners=new Map();scene.traverse(o=>{const p=o.geometry&&o.geometry.getAttribute&&o.geometry.getAttribute('position');if(p&&!owners.has(p))owners.set(p,o);});
 const ref=o=>o.name.startsWith('island-chunk-')?'c:'+PM.chunkKeyOf(o,keyCtx):'o:'+PD.objectPath(scene,o).join('/');
 return [...w.propSpecs].map(s=>JSON.stringify({...s,parts:s.parts.map(p=>({...p,attribute:ref(owners.get(p.attribute))})),...(s.light?{light:{...s.light,mesh:ref(s.light.mesh)}}:{})}));}
(async()=>{
const t0=Date.now();
// ---- comic: A (bake) and B (device) -----------------------------------------------------------------------------------------------
const A=await bakeWorld('?look=comic');const json=JSON.stringify(A.data),metaJson=JSON.stringify(A.meta);
const B=await bakeWorld('?look=comic');
console.log(`built A ${A.buildMs} ms, B ${B.buildMs} ms; gameplay ${(json.length/1024).toFixed(0)} KB, meta ${(metaJson.length/1024).toFixed(0)} KB`);
// 3. stable keys ------------------------------------------------------------------------------------------------------------------
const keysA=A.chunks.map(c=>A.PM.chunkKeyOf(c,A.keyCtx)),keysB=B.chunks.map(c=>B.PM.chunkKeyOf(c,B.keyCtx));
assert.equal(new Set(keysA).size,A.chunks.length,'one key per chunk');assert.deepEqual(keysB,keysA,'same keys in mergeIndex order in two sandboxes');
{const dev={order:[...A.traversalOrder,...A.keyCtx.order]};let n=0;for(const c of A.chunks){assert.equal(A.PM.stableMaterialKey(c.material,dev),A.PM.stableMaterialKey(c.material,A.keyCtx),'device order key '+c.name);n++;}
 console.log(`ok 3 stable keys: ${keysA.length} chunks, ${A.keyCtx.order.length} materials, device traversal order agrees (${n})`);}
// 1. data round trip ---------------------------------------------------------------------------------------------------------------
const wA=A.world,wB=B.world,data=JSON.parse(json);
const before={};for(const k of DATA_FIELDS)before[k]=plain(wA[k]);for(const k of OBJECTS)before[k]=plain(wA[k]);
const gashaA=plain(A.data.gashapon),specA=specView(wA,A.PD,A.PM,A.keyCtx,A.scene);
const ids=scramble(wB);
// 'pre' onto the plain arrays (world.ts locals at batch-prep): obstacles without the cleanup rows, walls untouched
{const pre={};for(const k of DATA_FIELDS)pre[k]=[];for(const k of OBJECTS)pre[k]=plain(wA[k]);B.PD.applyWorldData(pre,data,'pre');
 assert.equal(pre.obstacles.length,wA.obstacles.length-data.cleanupObstacles);assert.deepEqual(plain(pre.obstacles),before.obstacles.slice(0,pre.obstacles.length));assert.equal(pre.walls.length,0,'pre leaves walls');
 assert.deepEqual(plain(pre.roofObstacles),before.roofObstacles);}
const chunksB=new Map(B.chunks.map(c=>[B.PM.chunkKeyOf(c,B.keyCtx),c]));
B.PD.applyWorldData(wB,data,'final',{scene:B.scene,chunks:chunksB});
for(const k of DATA_FIELDS){assert.equal(wB[k],ids[k],k+' same array');assert.deepEqual(plain(wB[k]),before[k],k);}
for(const k of OBJECTS)assert.deepEqual(plain(wB[k]),before[k],k);
{const roof=new Set(wB.roofObstacles);const aliased=wB.walls.filter(o=>roof.has(o)).length,want=wA.walls.filter(o=>new Set(wA.roofObstacles).has(o)).length;assert.equal(aliased,want,'walls alias roofObstacles');}
{const vB=specView(wB,B.PD,B.PM,B.keyCtx,B.scene);const bad=vB.findIndex((v,i)=>v!==specA[i]);if(bad>=0||vB.length!==specA.length){console.log('propSpecs differ at',bad,vB.length,specA.length,'\n B',(vB[bad]||'').slice(0,400),'\n A',(specA[bad]||'').slice(0,400));}assert.deepEqual(vB,specA,'propSpecs re-linked');}
{const gs=wB.gashaponStatic;let ids2=0;for(const [id,runs] of gashaA){assert.ok(gs.has(id));const r=runs[0],a=chunksB.get(r.r.c).geometry.getAttribute('position'),x0=a.array[(r.s+1)*3];gs.hide(id);assert.equal(a.array[(r.s+1)*3],a.array[r.s*3]);gs.show(id);assert.equal(a.array[(r.s+1)*3],x0);ids2++;}
 console.log(`ok 1 data round trip: ${DATA_FIELDS.length} arrays + ${OBJECTS.length} objects deep-equal, same identities; ${specA.length} propSpecs re-linked; ${ids2} gashapon machines hide/show; cleanup obstacles ${data.cleanupObstacles}`);}
// 2. metadata round trip -----------------------------------------------------------------------------------------------------------
{const meta=JSON.parse(metaJson),cam=new T.PerspectiveCamera();let lamps=0,fades=0,cuts=0,counts=0;
 for(let i=0;i<B.chunks.length;i++){const b=B.chunks[i],m=meta[i];assert.equal(m.i,b.userData.mergeIndex);assert.equal(m.key,keysB[i]);
  const mesh=new T.Mesh(b.geometry.clone(),b.material);const r=B.PM.applyChunkMeta(mesh,m);
  assert.equal(JSON.stringify(mesh.userData.pieces),JSON.stringify(b.userData.pieces));assert.equal(mesh.userData.shadowCount,b.userData.shadowCount);assert.equal(JSON.stringify(mesh.userData.lampLod),JSON.stringify(b.userData.lampLod));
  for(const k of ['castShadow','receiveShadow','matrixAutoUpdate','matrixWorldAutoUpdate','visible','frustumCulled','renderOrder'])assert.equal(mesh[k],b[k],k+' '+m.key);
  assert.deepEqual([mesh.geometry.drawRange.start,mesh.geometry.drawRange.count],[b.geometry.drawRange.start,b.geometry.drawRange.count]);
  assert.ok(mesh.geometry.boundingSphere.equals(b.geometry.boundingSphere));assert.ok(mesh.geometry.boundingBox.equals(b.geometry.boundingBox));
  assert.equal(r.region,B.PM.chunkRegion(b));assert.equal(!!mesh.customDepthMaterial,!!b.customDepthMaterial,'far fade');
  assert.equal(mesh.onBeforeShadow===T.Mesh.prototype.onBeforeShadow,b.onBeforeShadow===T.Mesh.prototype.onBeforeShadow,'shadow hook');assert.equal(mesh.onBeforeRender===T.Mesh.prototype.onBeforeRender,b.onBeforeRender===T.Mesh.prototype.onBeforeRender,'render hook');
  const run=(o,fn,...p)=>{o.geometry.setDrawRange(0,Infinity);o[fn](null,null,cam,o.geometry,o.material,null);return [o.geometry.drawRange.start,o.geometry.drawRange.count];};
  for(const at of [[103,8,-20],[0,30,0],[400,20,100],...(m.lampLod?[m.lampLod.spots.slice(0,3)]:[]),[b.geometry.boundingSphere.center.x,5,b.geometry.boundingSphere.center.z]]){cam.matrixWorld.makeTranslation(at[0],at[1],at[2]);
   assert.deepEqual(run(mesh,'onBeforeRender'),run(b,'onBeforeRender'),'render hook '+m.key);assert.deepEqual(run(mesh,'onBeforeShadow'),run(b,'onBeforeShadow'),'shadow hook '+m.key);}
  b.geometry.setDrawRange(0,Infinity);
  if(m.lampLod)lamps++;if(m.fade)fades++;if(m.cut)cuts++;if(m.shadowCount!==undefined)counts++;mesh.geometry.dispose();}
 const reg=k=>meta.filter(m=>m.region===k).length;assert.equal(reg('cay'),wA.cayChunkCount,'cay set');assert.equal(reg('west'),wA.westChunkCount,'west set');
 assert.equal(meta.filter(m=>m.neon).length,1,'one arcade neon chunk');
 console.log(`ok 2 chunk meta: ${meta.length} chunks (lamp LOD ${lamps}, shadowCount ${counts}, far fade ${fades}, shadow cut ${cuts}, keepCpu ${meta.filter(m=>m.keepCpu).length}, regions cay ${reg('cay')} isle ${reg('isle')} west ${reg('west')}, shadow ${meta.filter(m=>m.shadow).length}, backdrop ${meta.filter(m=>m.backdrop).length})`);}
// 4. look off: comic-inert hashes after the round trip ---------------------------------------------------------------------------
if(!process.env.SKIP_INERT){const src=fs.readFileSync(path.join(__dirname,'comic-inert.cjs'),'utf8'),EXPECT=eval('('+src.match(/const EXPECT=(\{[^;]*\});/)[1]+')');
 const h=x=>crypto.createHash('md5').update(JSON.stringify(x,(k,v)=>typeof v==='number'?Math.round(v*1000)/1000:v)).digest('hex').slice(0,12);
 const strip=a=>(a||[]).map(o=>{const r={};for(const [k,v] of Object.entries(o))if(typeof v!=='function'&&(typeof v!=='object'||v===null||k==='min'||k==='max'))r[k]=v;return r;});
 const C=await bakeWorld(null,{nativeMath:true}),D=await bakeWorld(null,{nativeMath:true});/* comic-inert's hashes are Node-native-Math values */const dd=JSON.parse(JSON.stringify(C.data));scramble(D.world);
 D.PD.applyWorldData(D.world,dd,'final',{scene:D.scene,chunks:new Map(D.chunks.map(c=>[D.PM.chunkKeyOf(c,D.keyCtx),c]))});
 for(const k of ['walls','obstacles','roofObstacles','buildings','propSpecs'])assert.deepEqual([D.world[k].length,h(strip(D.world[k]))],EXPECT[k],k+' comic-inert hash');
 console.log('ok 4 look off: comic-inert walls / obstacles / roofObstacles / buildings / propSpecs hashes match after the round trip');}
console.log(`prebuilt-data: ok (${((Date.now()-t0)/1000).toFixed(0)} s)`);
})().catch(e=>{console.error(e);process.exit(1);});
