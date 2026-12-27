#!/usr/bin/env node
// lib/graphics/geometryCopies.ts (Nov 30 2026): frees only uploaded, settled, unchanged, static, plain attributes; computes bounds
// first; skips excluded subtrees, instanced / interleaved / dynamic / changed / tiny / never-uploaded ones and instances with their
// own onUploadCallback; counts reads after the free; keeps the array type (three's upload code checks it).
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..');const T=require('three');
const src=ts.transpileModule(fs.readFileSync(path.join(ROOT,'lib/graphics/geometryCopies.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
let now=0;const m={exports:{}};
vm.runInNewContext(src,{module:m,exports:m.exports,require:id=>id==='three'?T:id==='../loadSwitches'?{loadSwitchOff:()=>false}:{},performance:{now:()=>now},process:{env:{NODE_ENV:'production'}},console,Object,Error,URLSearchParams,WeakMap,WeakSet,Set,Map,Infinity,String,Date});
const G=m.exports;G.installUploadMarks();
const big=n=>new Float32Array(n*3).map((_,i)=>i%7);
const mesh=(geo)=>new T.Mesh(geo,new T.MeshBasicMaterial());
const upload=geo=>{for(const k in geo.attributes)geo.attributes[k].onUploadCallback();if(geo.index)geo.index.onUploadCallback();};
const scene=new T.Scene();
const a=new T.BufferGeometry();a.setAttribute('position',new T.BufferAttribute(big(2000),3));a.setIndex(new T.BufferAttribute(new Uint16Array(6000),1));upload(a);scene.add(mesh(a));
const dyn=new T.BufferGeometry();dyn.setAttribute('position',new T.BufferAttribute(big(2000),3).setUsage(T.DynamicDrawUsage));upload(dyn);scene.add(mesh(dyn));
const changed=new T.BufferGeometry();changed.setAttribute('position',new T.BufferAttribute(big(2000),3));upload(changed);changed.attributes.position.needsUpdate=true;scene.add(mesh(changed));
const notUp=new T.BufferGeometry();notUp.setAttribute('position',new T.BufferAttribute(big(2000),3));scene.add(mesh(notUp));
const tiny=new T.BufferGeometry();tiny.setAttribute('position',new T.BufferAttribute(big(10),3));upload(tiny);scene.add(mesh(tiny));
const inst=new T.BufferGeometry();inst.setAttribute('position',new T.BufferAttribute(big(2000),3));inst.setAttribute('off',new T.InstancedBufferAttribute(big(2000),3));upload(inst);scene.add(mesh(inst));
const own=new T.BufferGeometry();const ownAttr=new T.BufferAttribute(big(2000),3);ownAttr.onUpload(()=>{});own.setAttribute('position',ownAttr);ownAttr.onUploadCallback();scene.add(mesh(own));
const player=new T.Group();const pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(big(2000),3));upload(pg);player.add(mesh(pg));scene.add(player);
// keepCpu: a marked subtree, a marked geometry, a marked attribute; an attribute shared with a kept subtree is kept everywhere
const rig=G.keepCpu(new T.Group());const rg=new T.BufferGeometry();rg.setAttribute('position',new T.BufferAttribute(big(2000),3));upload(rg);rig.add(mesh(rg));scene.add(rig);
const kg=G.keepCpu(new T.BufferGeometry());kg.setAttribute('position',new T.BufferAttribute(big(2000),3));upload(kg);scene.add(mesh(kg));
const ka=new T.BufferGeometry();ka.setAttribute('position',G.keepCpu(new T.BufferAttribute(big(2000),3)));upload(ka);scene.add(mesh(ka));
const shared=new T.BufferGeometry();shared.setAttribute('position',rg.attributes.position);scene.add(mesh(shared));
const ig=new T.BufferGeometry();ig.setAttribute('position',new T.BufferAttribute(big(2000),3));upload(ig);const im=new T.InstancedMesh(ig,new T.MeshBasicMaterial(),3);scene.add(im);
const imBefore=im.instanceMatrix.array.length;
// a reader takes what it needs first (onBeforeFree sees every user of the geometry before anything is freed)
const seenBefore=[];const unhook=G.onBeforeFree((g,objects)=>{seenBefore.push([g,objects.length,g.attributes.position.array.length]);});
const twice=new T.BufferGeometry();twice.setAttribute('position',new T.BufferAttribute(big(2000),3));upload(twice);scene.add(mesh(twice));scene.add(mesh(twice));
// not settled yet: nothing freed
now=G.SETTLE_MS-1;assert.equal(G.freeGeometryCopies(scene,[player],now),0,'settle time');
now=G.SETTLE_MS+1;const freed=G.freeGeometryCopies(scene,[player],now);
assert.equal(freed,2000*3*4+6000*2+2000*3*4+2000*3*4+2000*3*4,'plain static uploaded attributes only (a: position + index; inst: its plain position; the instanced mesh geometry; twice)');
assert.equal(a.attributes.position.array.length,0);assert.ok(a.attributes.position.array instanceof Float32Array,'same array type');assert.ok(a.index.array instanceof Uint16Array);
assert.ok(a.boundingSphere&&a.boundingSphere.radius>0,'bounds computed before the free');
for(const [g,n] of [[dyn,'dynamic'],[changed,'changed'],[notUp,'never uploaded'],[tiny,'tiny'],[own,'own callback'],[pg,'excluded player'],[rg,'kept subtree'],[kg,'kept geometry'],[ka,'kept attribute'],[shared,'shared with a kept subtree']])assert.ok(g.attributes.position.array.length>0,n);
assert.ok(inst.attributes.off.array.length>0,'instanced attribute kept');assert.equal(inst.attributes.position.array.length,0);
assert.equal(im.instanceMatrix.array.length,imBefore,'instance matrices are never freed');assert.ok(im.instanceMatrix.usage===T.DynamicDrawUsage||im.instanceMatrix.array.length>0);
const tw=seenBefore.find(r=>r[0]===twice);assert.ok(tw&&tw[1]===2&&tw[2]>0,'the hook sees both users with the data still there');unhook();
assert.equal(G.isFreed(a.attributes.position),true);assert.equal(G.geometryFreeStats.keptBytes,4*2000*3*4,'keptBytes: what the keep marks and the player exclusion held back (player, rig, kept geometry, kept attribute; the shared one once)');assert.equal(G.isFreed(rg.attributes.position),false);
// bounds survive a later recompute (culling and bounds-only picks keep working)
const r0=a.boundingSphere.radius,readsPre=G.geometryFreeStats.reads;a.computeBoundingSphere();a.computeBoundingBox();assert.equal(a.boundingSphere.radius,r0,'sphere kept');assert.ok(!a.boundingBox.isEmpty(),'box kept');
// a shape made after the corners were given back, sharing them (Dec 27 2026: its box and sphere were NaN and three complained in the console): the bounds of the corners, its own copies of them
{const later=new T.BufferGeometry();later.setAttribute('position',a.attributes.position);later.computeBoundingBox();later.computeBoundingSphere();
 assert.ok(later.boundingBox.equals(a.boundingBox)&&later.boundingBox!==a.boundingBox,'a later shape on the same corners has their box');assert.ok(later.boundingSphere.equals(a.boundingSphere)&&later.boundingSphere!==a.boundingSphere,'and their sphere');
 const m=new T.Mesh(later);m.position.x=5;m.updateMatrixWorld(true);const all=new T.Box3().expandByObject(m);assert.ok(Number.isFinite(all.min.x)&&all.min.x===a.boundingBox.min.x+5,'a box over it is a real one');}
const reads0=G.geometryFreeStats.reads;assert.equal(reads0,readsPre,'the recompute guard did not read the freed array');
// the trap: a read, a clone and a raycast of a freed geometry are counted, with a place; a later needsUpdate is dropped (no throw in three)
void a.attributes.position.array;a.clone();
const rc=new T.Raycaster(new T.Vector3(0,0,50),new T.Vector3(0,0,-1));rc.intersectObject(scene.children[0],false);
assert.ok(G.geometryFreeStats.reads>reads0,'touches counted');assert.ok(G.geometryFreeStats.readers.length>=1&&G.geometryFreeStats.readers[0].where.startsWith('read'),'first place recorded');
const v=a.attributes.position.version;a.attributes.position.needsUpdate=true;assert.equal(a.attributes.position.version,v,'needsUpdate on a freed attribute is dropped');
assert.ok(G.geometryFreeStats.readers.some(r=>r.where.startsWith('needsUpdate')),'and recorded');
assert.equal(G.freedAny(),true);
// default: phones and tablets under the comic look; &geofree=0 off, &geofree=1 forced on
const phone={comic:true,coarse:true},desk={comic:true,coarse:false},classicPhone={comic:false,coarse:true};
assert.equal(G.geometryFreeEnabled('',phone),true);assert.equal(G.geometryFreeEnabled('?geofree=0',phone),false);
assert.equal(G.geometryFreeEnabled('',desk),false);assert.equal(G.geometryFreeEnabled('',classicPhone),false);
assert.equal(G.geometryFreeEnabled('?geofree=1',desk),true);assert.equal(G.geometryFreeEnabled('?look=comic'),false);
// a second pass frees nothing new; a replaced array is kept and a needsUpdate then counts again
assert.equal(G.freeGeometryCopies(scene,[player],now+1e6),0);
const fresh=big(5);a.attributes.position.array=fresh;assert.equal(a.attributes.position.array,fresh);
// Town wires it (default from comic + coarse pointer; the backdrop first; player excluded; a lost context goes straight to the resume path)
const town=fs.readFileSync(path.join(ROOT,'components/Town.tsx'),'utf8');
assert.match(town,/geometryFreeEnabled\(window\.location\.search,\{comic:comicOn\(\),coarse:window\.matchMedia\('\(pointer: coarse\)'\)\.matches\}\)/);
assert.match(town,/focus\.prepareBackdrop\(8\)/);assert.match(town,/freeGeometryCopies\(scene,held\(\)\)/);assert.match(town,/if\(ready\)return out;for\(const o of scene\.children\)if\(isChunk\(o\)\)out\.push\(o\)/,'chunks held until the fishing backdrop is built');
assert.match(town,/if\(freedAny\(\)\)\{glCard\(\);if\(autoResume\(\)\)backToIslandRef\.current\?\.\(\);return;\}/);
assert.match(fs.readFileSync(path.join(ROOT,'lib/town/islandWarm.ts'),'utf8'),/installUploadMarks\(\);try\{renderer=new T\.WebGLRenderer/);
// the known readers keep or snapshot what they read (GEOFREE-NOV30.md)
assert.match(fs.readFileSync(path.join(ROOT,'lib/graphics/player.ts'),'utf8'),/const root = keepCpu\(new T\.Group\(\)\)/,'character rigs');
const vend=fs.readFileSync(path.join(ROOT,'lib/graphics/vendingMachines.ts'),'utf8');
assert.match(vend,/const root=keepCpu\(new T\.Group\(\)\);root\.name='vending-machines'/,'cabinets (cutFront)');assert.match(vend,/onBeforeFree\(/,'occluder triangles');assert.match(vend,/unhookFree\(\)/);
// lag_free (Dec 1 2026): the sliceable job frees exactly what the one-task pass frees, yielding between chunks
{const mk=()=>{const sc=new T.Scene();const keepG=G.keepCpu(new T.Group());sc.add(keepG);const gs=[];for(let i=0;i<120;i++){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(big(2000),3));upload(g);gs.push(g);(i%10===0?keepG:sc).add(mesh(g));}return {sc,gs};};
 now+=1e6;const A=mk(),B=mk();now+=G.SETTLE_MS+1;
 const syncBytes=G.freeGeometryCopies(A.sc,[]);
 const job=G.freeGeometryCopiesJob(B.sc,[]);let yields=0,r=job.next();while(!r.done){yields++;r=job.next();}
 assert.equal(r.value,syncBytes,'same bytes');assert.ok(yields>=4,'yields between chunks: '+yields);
 assert.deepEqual(B.gs.map(g=>g.attributes.position.array.length===0),A.gs.map(g=>g.attributes.position.array.length===0),'same attributes freed');
 assert.equal(A.gs.filter(g=>g.attributes.position.array.length>0).length,12,'kept subtree untouched');}
// lag-2 (Dec 1 2026): no requestIdleCallback (Safari / iOS) and every frame "late": the frame path must not starve (at most maxSkips
// skipped frames in a row), and an eager driver slices after every frame.
{const run=(eager)=>{let clock=0,frames=0;const raf=[],tmo=[];
  const ctx={module:{exports:{}},require:id=>id==='three'?T:id==='../loadSwitches'?{loadSwitchOff:()=>false}:{},performance:{now:()=>clock},process:{env:{NODE_ENV:'production'}},console,Object,Error,URLSearchParams,WeakMap,WeakSet,Set,Map,Infinity,Math,Array,JSON,Number,String,Promise,
   requestAnimationFrame:cb=>{raf.push(cb);return raf.length;},cancelAnimationFrame:()=>{},window:{setTimeout:cb=>{tmo.push(cb);return tmo.length;}},clearTimeout:()=>{}};
  ctx.exports=ctx.module.exports;vm.runInNewContext(src,ctx);const R=ctx.module.exports;
  let steps=0,done=false;function* job(){for(let i=0;i<10;i++){clock+=1;steps++;yield;}return 7;}
  R.runIdleSlices(job(),v=>{done=v===7;},4,500,12,eager,8);
  while(!done&&frames<200){frames++;const f=raf.splice(0);clock+=1;const t0=clock;for(const cb of f)cb(t0);clock+=20;/* the frame's own work: always late */const q=tmo.splice(0);for(const cb of q)cb();}
  return {done,frames};};
 const lazy=run(false),eager=run(true);
 assert.ok(lazy.done&&lazy.frames<=40,'late frames do not starve the job: '+JSON.stringify(lazy));
 assert.ok(eager.done&&eager.frames<=4,'eager: a slice after every frame: '+JSON.stringify(eager));}
console.log('geometry-copies: ok');
