#!/usr/bin/env node
// far-packs (FAR-1, Dec 17 2026): after a build's prebuild, the far layer's ADD-ON files (scripts/bake-island-far.cjs) are present, match
// the bakes they were made from, and stay inside their caps; the bakes themselves do not reference them (additive: nothing re-downloaded).
//  1. public/island/far/current.json names the CURRENT default bake (current.json) and, when made, the s2 bake (current-s2.json)
//  2. each far file exists, its gzip size / fnv hash equal the pointer, it decodes (gunzip + the runtime's parseFar) and its tiles sum
//     to the pointer's triangles
//  3. caps: <= 24 draws (super tiles) for the whole island, <= 60,000 triangles, <= 700 KB gzip, <= 2.5 MB GPU per world; every tile <= 6,000 triangles and its box <= 240 m across (100 m tile + pieces up to 120 m that start in it)
//  4. additive: no bake manifest / chunks-meta mentions /island/far/ (the default + s2 packs and ids are what they are without it)
// usage: node tests/far-packs.cjs [--root=public/island]
const fs=require('fs'),path=require('path'),zlib=require('zlib'),assert=require('assert/strict'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),arg=(k,d)=>{const a=process.argv.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;};
const root=path.resolve(base,arg('root','public/island'));
const CAP={tris:60000,gzip:700*1024,gpu:2.5*1048576,tileTris:6000,tileSpan:240};
const src=ts.transpileModule(fs.readFileSync(path.join(base,'lib/town/camViews/far.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const m={exports:{}};new Function('exports','module','require',src)(m.exports,m,require);const F=m.exports;
const B=require(path.join(base,'scripts/bake-island-packs.cjs'));
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message));}};
const ptrF=path.join(root,'far/current.json');
if(!fs.existsSync(ptrF)){console.log('FAIL no far pointer '+path.relative(base,ptrF));process.exit(1);}
const ptr=JSON.parse(fs.readFileSync(ptrF,'utf8'));
const cur=w=>{const f=path.join(root,w==='s2'?'current-s2.json':'current.json');return fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')).comic:null;};
ok('1 the pointer names the current bakes',()=>{assert.equal(ptr.format,'fi-island-far');assert.equal(ptr.v,1);assert.equal(ptr.comic?.bakeId,cur('comic'),'default');
 if(cur('s2'))assert.equal(ptr.s2?.bakeId,cur('s2'),'s2');});
for(const w of ['comic','s2']){const e=ptr[w];if(!e)continue;
 ok(`2 ${w}: file present, size + hash as the pointer, decodes, tiles add up`,()=>{const f=path.join(root,e.file.replace(/^\/island\//,''));const gz=fs.readFileSync(f);
  assert.equal(gz.length,e.bytes);assert.equal(B.fnv1a(gz),e.hash);const raw=zlib.gunzipSync(gz);assert.equal(raw.length,e.raw);
  const tiles=F.parseFar(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));const mem=tiles.flatMap(t=>t.m);assert.equal(mem.length,e.tiles);assert.equal(tiles.length,e.supers);assert.equal(tiles.reduce((s,t)=>s+t.n/3,0),e.tris);
  console.log(`     ${w} ${e.bakeId}: ${e.tiles} tiles in ${e.supers} draws, ${e.tris} triangles, ${(e.bytes/1024).toFixed(0)} KB gzip, ${(e.raw/1024).toFixed(0)} KB decoded, GPU ${(e.gpu/1048576).toFixed(2)} MB`);
  ok(`3 ${w}: caps (triangles, gzip, GPU, per tile)`,()=>{assert.ok(e.tris<=CAP.tris,'triangles '+e.tris);assert.ok(e.bytes<=CAP.gzip,'gzip '+e.bytes);assert.ok(e.gpu<=CAP.gpu,'gpu '+e.gpu);
   assert.ok(e.supers<=24,'draws '+e.supers);for(const q of mem){assert.ok(q.n/3<=CAP.tileTris,q.k+' '+q.n/3);const sp=Math.max(q.b[2]-q.b[0],q.b[3]-q.b[1]);assert.ok(sp<=CAP.tileSpan,q.k+' span '+sp.toFixed(0));}});});}
ok('4 additive: no bake file references the far layer',()=>{for(const w of ['comic','s2']){const id=cur(w);if(!id)continue;for(const f of ['manifest.json','chunks-meta.json']){const p=path.join(root,id,'packs',f);if(fs.existsSync(p))assert.ok(!fs.readFileSync(p,'utf8').includes('/island/far/'),id+' '+f);}}});
console.log(failed?`\n${failed} FAILED`:'\nall ok');process.exit(failed?1:0);
