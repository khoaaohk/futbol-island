#!/usr/bin/env node
// round4-Q8 (Dec 13 2026, owner: "this store is missing the white building outline on hover"): every walk-up place of the stadium world
// (the two facade shops, the ground ring's shop windows, the World Globe's kiosks) has an outline target (lib/town/stadium2/outline.ts,
// the island's comic highlight); the Matchday Store's covers its bay and is a shop front, not the stadium wall; the outline is lazy
// (no scene object before it is first shown), uses only the island highlight's programs, and is wired in the lazy chunks only.
// Run: node tests/stadium2-outline.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map(),read=p=>fs.readFileSync(path.join(base,p),'utf8');
function load(file){for(const c of [file,file+'.ts',file+'.tsx'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;
 if(file.endsWith('.json')){const m={exports:JSON.parse(fs.readFileSync(file,'utf8'))};cache.set(file,m);return m.exports;}
 const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,performance,process,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const SF=load(path.join(base,'lib/town/stadium2/storeFronts.ts')),O=load(path.join(base,'lib/town/stadium2/outline.ts')),CD=load(path.join(base,'lib/town/stadium2/concourseData.ts'));
const fronts=SF.contractMounts(),kiosks=CD.concourseMounts(),mounts=[...fronts,...kiosks],targets=mounts.map(SF.storeOutlineTarget);
const GL=load(path.join(base,"lib/town/stadium2/globe/globe.ts"));
const P=load(path.join(base,'lib/town/stadium2/globe/placement.ts')).globePlace();

ok('every stadium walk-up place has an outline target: >= 1 part, non-empty bounds, a unique id',()=>{
 assert.equal(fronts.length,2);assert.equal(JSON.stringify(fronts.map(m=>m.store).sort()),'["club-shop","matchday-store"]');assert.ok(kiosks.length>=1,'ring kiosks');
 const all=[...targets,...P.kiosks.map((k,i)=>GL?GL.globeKioskTarget(k,i,P.y):null).filter(Boolean)];
 if(GL)assert.equal(all.length,targets.length+P.kiosks.length);
 assert.equal(new Set(all.map(t=>t.id)).size,all.length);
 for(const t of all){assert.ok(t.parts.length>=1,t.id);const b=O.outlineTargetBounds(t);
  for(const k of ['x','y','z'])assert.ok(b[k+'1']-b[k+'0']>.1,t.id+' '+k+' extent');
  for(const p of t.parts){assert.ok(p.top>p.y0&&p.poly.length===4,t.id);}}
});
ok('the Matchday Store (and the Club Shop): the outline covers the bay (within 0.5 m), < 30 m wide, the shop front only',()=>{
 for(const store of ['matchday-store','club-shop']){const i=fronts.findIndex(m=>m.store===store),m=fronts[i],t=targets[i],b=O.outlineTargetBounds(t);
  // the bay in the world: its back-face middle (m.x, m.z) +- width/2 along the bay (east bays: along z), floor .. sign top
  const th=Math.PI-m.yaw,ax=Math.cos(th),az=-Math.sin(th),h=m.bay.width/2,e=[[m.x-ax*h,m.z-az*h],[m.x+ax*h,m.z+az*h]];
  const bx0=Math.min(e[0][0],e[1][0]),bx1=Math.max(e[0][0],e[1][0]),bz0=Math.min(e[0][1],e[1][1]),bz1=Math.max(e[0][1],e[1][1]);
  assert.ok(b.z0<=bz0+.5&&b.z1>=bz1-.5&&b.x0<=bx0+.5&&b.x1>=bx1-.5,store+' covers the bay: '+JSON.stringify(b));
  assert.ok(Math.abs(b.y0-m.y)<.01&&b.y1>=m.y+m.bay.sign.h1-.01,store+' floor .. sign top');
  const along=Math.abs(ax)>Math.abs(az)?b.x1-b.x0:b.z1-b.z0;assert.ok(along<30&&along>=m.bay.width-.5,store+' width '+along);
  const out=Math.abs(ax)>Math.abs(az)?b.z1-b.z0:b.x1-b.x0;assert.ok(out<m.bay.depth+SF.STORE_SIGN.box+SF.STORE_SIGN.blade.out+.5,store+' depth out '+out);
  assert.ok(b.y1-m.y<9,store+' height');}
 const a=targets[fronts.findIndex(m=>m.store==='matchday-store')],c=targets[fronts.findIndex(m=>m.store==='club-shop')];
 assert.equal(a.parts.length,c.parts.length,'the two shops get the same silhouette parts (bay, awning, name board, two blades)');assert.equal(a.parts.length,5);
});
ok('the globe kiosks: one target each on the kiosk body (1.8 x 2.9, on the ground)',()=>{
 const src=read('lib/town/stadium2/globe/globe.ts');assert.match(src,/createPlaceOutlines\(scene,renderer\.domElement,kioskTargets\)/);
 if(GL)P.kiosks.forEach((k,i)=>{const b=O.outlineTargetBounds(GL.globeKioskTarget(k,i,P.y));assert.ok(Math.abs(b.y1-b.y0-2.9)<.01);assert.ok(Math.hypot((b.x0+b.x1)/2-k.x,(b.z0+b.z1)/2-k.z)<.3);});
});
ok('lazy + same programs: outline.ts uses the island highlight (createComicHighlight) and builds no scene object at creation',()=>{
 const src=read('lib/town/stadium2/outline.ts');
 assert.match(src,/createComicHighlight\(root,\(\)=>t\.parts\)/);assert.doesNotMatch(src,/new T\.(Shader|Mesh\w*|Raw\w*)Material|new T\.Mesh\(|Texture\(/,'no material / mesh / texture of its own');
 const create=src.slice(src.indexOf('export function createPlaceOutlines'),src.indexOf('\n return {\n',src.indexOf('export function createPlaceOutlines')));
 assert.equal((create.match(/scene\.add/g)||[]).length,1,'the one scene.add is inside get() (first show)');assert.match(create,/const get=\(t:OutlineTarget\)=>\{let e=made\.get/);
 const sf=read('lib/town/stadium2/storeFronts.ts');assert.match(sf,/if\(!outlines&&\(live\|\|near\)\)outlines=createPlaceOutlines/);/* Dec 20: the door's prompt is hidden between the two */const end=sf.slice(sf.indexOf('dispose(){gone=true;'));assert.match(end,/^dispose\(\)\{gone=true;storeDoor\.enter=null;/);assert.match(end,/goEl\.hidden=true;\}goEl=null;near=null;outlines\?\.dispose\(\);outlines=null;/);
});
ok('first-load untouched: no first-load file imports outline.ts / storeFronts / globe (they ride the lazy stadium chunks)',()=>{
 for(const f of ['components/Town.tsx','lib/town/stadium2Land.ts','lib/graphics/buildingGlow.ts','lib/graphics/comicHighlight.ts'])
  assert.doesNotMatch(read(f),/from ['"][^'"]*stadium2\/(outline|storeFronts|globe\/globe)['"]/,f);
 assert.ok(read('lib/town/stadium2/mount.ts').includes("import('./storeFronts')"),'storeFronts stays a dynamic import');
});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('stadium2-outline: all ok');
