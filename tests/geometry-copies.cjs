#!/usr/bin/env node
// lib/graphics/geometryCopies.ts (Nov 30 2026): frees only uploaded, settled, unchanged, static, plain attributes; computes bounds
// first; skips excluded subtrees, instanced / interleaved / dynamic / changed / tiny / never-uploaded ones and instances with their
// own onUploadCallback; counts reads after the free; keeps the array type (three's upload code checks it).
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..');const T=require('three');
const src=ts.transpileModule(fs.readFileSync(path.join(ROOT,'lib/graphics/geometryCopies.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
let now=0;const m={exports:{}};
vm.runInNewContext(src,{module:m,exports:m.exports,require:id=>id==='three'?T:{},performance:{now:()=>now},process:{env:{NODE_ENV:'production'}},console,Object,Error,URLSearchParams,WeakMap,WeakSet,Set,Infinity});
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
// not settled yet: nothing freed
now=G.SETTLE_MS-1;assert.equal(G.freeGeometryCopies(scene,[player],now),0,'settle time');
now=G.SETTLE_MS+1;const freed=G.freeGeometryCopies(scene,[player],now);
assert.equal(freed,2000*3*4+6000*2+2000*3*4,'only plain static uploaded attributes (a: position + index; inst: its plain position)');
assert.equal(a.attributes.position.array.length,0);assert.ok(a.attributes.position.array instanceof Float32Array,'same array type');assert.ok(a.index.array instanceof Uint16Array);
assert.ok(a.boundingSphere&&a.boundingSphere.radius>0,'bounds computed before the free');
for(const [g,n] of [[dyn,'dynamic'],[changed,'changed'],[notUp,'never uploaded'],[tiny,'tiny'],[own,'own callback'],[pg,'excluded player']])assert.ok(g.attributes.position.array.length>0,n);
assert.ok(inst.attributes.off.array.length>0,'instanced attribute kept');assert.equal(inst.attributes.position.array.length,0);
assert.equal(G.geometryFreeStats.reads,4,'the reads above are counted');
assert.equal(G.freedAny(),true);assert.equal(G.geometryFreeEnabled('?geofree=1'),true);assert.equal(G.geometryFreeEnabled('?look=comic'),false,'off by default: fishing backdrop, vending close-ups and clones read the arrays');
// a second pass frees nothing new; a replaced array is kept
assert.equal(G.freeGeometryCopies(scene,[player],now+1e6),0);
const fresh=big(5);a.attributes.position.array=fresh;assert.equal(a.attributes.position.array,fresh);
// Town wires it (player excluded; the lost-context card at once when copies are freed) and the warm island marks uploads too
const town=fs.readFileSync(path.join(ROOT,'components/Town.tsx'),'utf8');
assert.match(town,/freeGeometryCopies\(scene,\[player\.root\]\)/);assert.match(town,/freedAny\(\)\?0:GL_RESTORE_WAIT_MS/);
assert.match(fs.readFileSync(path.join(ROOT,'lib/town/islandWarm.ts'),'utf8'),/installUploadMarks\(\);try\{renderer=new T\.WebGLRenderer/);
console.log('geometry-copies: ok');
