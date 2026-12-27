#!/usr/bin/env node
// Stadium stores (S2, Dec 10 2026; DARK lag_stadium2): the catalogue schema, kid-safe words, the neutral-brand fixture, the panel's
// view-only source and the lazy-only wiring in Town. Run: node tests/stadium2-stores.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript'),crypto=require('crypto');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const cat=JSON.parse(read('lib/town/stadium2/storeCatalog.json'));
const C=(()=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(read('lib/town/stadium2/storeCatalog.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,
 {module:m,exports:m.exports,require:n=>n==='./storeCatalog.json'?cat:{}});return m.exports;})();
const strings=[];for(const s of cat.stores){strings.push(s.name,s.zone);for(const i of s.items)strings.push(i.name,i.text);}

ok('catalogue: validateCatalog passes; two stores, 4-6 items each, ids unique across the file',()=>{
 assert.equal(JSON.stringify(C.validateCatalog(cat)),'[]');assert.equal(cat.stores.length,2);
 const ids=[];for(const s of cat.stores){assert.ok(s.items.length>=4&&s.items.length<=6,s.id);ids.push(s.id,...s.items.map(i=>i.id));}
 assert.equal(new Set(ids).size,ids.length);
});
ok('catalogue: descriptions 1-2 sentences under DESCRIPTION_MAX; kinds the game draws or a picture card; partner slots empty',()=>{
 for(const s of cat.stores){assert.equal(s.partner,null);for(const i of s.items){assert.ok(i.text.length<=C.DESCRIPTION_MAX,i.id);assert.equal(i.partner,null);
  assert.ok(['jersey','ball','boots'].includes(i.kind)?i.asset.startsWith(i.kind+':'):i.asset.startsWith('toy:'),i.id);}}
});
ok('catalogue: every asset is existing art (a Kit Shop preset or a gashapon toy icon)',()=>{
 const jersey=read('lib/shop/jersey.ts'),ball=read('lib/shop/ball.ts'),boots=read('lib/shop/boots.ts'),toys=fs.readdirSync(path.join(ROOT,'lib/gashapon/toyIcons')).map(f=>read('lib/gashapon/toyIcons/'+f)).join('\n');
 for(const s of cat.stores)for(const i of s.items){const [k,id]=i.asset.split(':');const src={jersey,ball,boots,toy:toys}[k];
  assert.ok(k==='toy'?src.includes(`'${id}':`):src.includes(`{id:'${id}',`),i.asset);}
});
ok('kid-safe words: none of buy / price / $ / shop now / order (or the other sale words) in any store text; the checker catches them',()=>{
 for(const w of ['buy','price','$','shop now','order'])assert.ok(C.FORBIDDEN_WORDS.includes(w),w);
 for(const t of strings)assert.equal(C.forbiddenIn(t),null,t);
 for(const t of ['Buy it now','Price: 5','Only $3','Shop now!','Order today','Ordering is easy'])assert.ok(C.forbiddenIn(t),t);
 for(const t of ['a border of stripes','Supporters sing'])assert.equal(C.forbiddenIn(t),null,t);
 const bad=JSON.parse(JSON.stringify(cat));bad.stores[0].items[0].text='Buy this shirt for the best price.';assert.ok(C.validateCatalog(bad).some(e=>/forbidden/.test(e)));
});
ok('neutral brand: no word or 2-3 word phrase of any store text, file name or panel label is on the hashed fixture list',()=>{
 const H=new Set(JSON.parse(read('tests/fixtures/store-words.json')).sha256),h=w=>crypto.createHash('sha256').update(w).digest('hex');
 const extra=['Store partner','Look inside',...fs.readdirSync(path.join(ROOT,'lib/town/stadium2')),...fs.readdirSync(path.join(ROOT,'components/stadium2'))];
 for(const t of [...strings,...extra]){const w=t.toLowerCase().split(/[^a-z0-9']+/).filter(Boolean);
  for(let i=0;i<w.length;i++)for(let n=1;n<=3&&i+n<=w.length;n++)assert.ok(!H.has(h(w.slice(i,i+n).join(' '))),'banned phrase in: '+t);}
 assert.ok(H.size>=3);
});
ok('panel is view-only: no link, form, input, price or buy in the panel / HUD / store-front sources; the partner strip is empty',()=>{
 for(const f of ['components/stadium2/StorePanel.tsx','components/stadium2/StoreHud.tsx','lib/town/stadium2/storeFronts.ts']){const src=read(f).replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'');
  assert.ok(!/<a[\s>]|href=|<form|<input|window\.open|location\.href/.test(src),f+': link / form');
  for(const m of src.matchAll(/>([^<>{}]+)</g)){assert.equal(C.forbiddenIn(m[1]),null,f+': '+m[1]);}
  assert.ok(!/['"`](Buy|Price|Order|Shop now)/i.test(src),f);}
 assert.match(read('components/stadium2/StorePanel.tsx'),/partnerSlot\} aria-hidden="true"\/>/);
 assert.equal(C.PARTNER_LABEL,'Store partner');
});
ok('panel opens no WebGL context (2D art only) and frees its canvases',()=>{
 const p=read('components/stadium2/StorePanel.tsx')+read('lib/town/stadium2/itemArt.ts');
 assert.ok(!/WebGLRenderer|getContext\(['"]webgl|from 'three'/.test(p));assert.match(p,/shrink\(c\)/);assert.match(p,/cancelAnimationFrame/);
});
ok('Town wiring: lazy only, behind the live lag_stadium2 switch (land handed over); fronts at contractMounts; no static import of the stadium2 modules',()=>{
 const t=read('components/Town.tsx');
 assert.ok(!/from ['"][^'"]*stadium2\//.test(t),'no static import of the lazy stadium2/ folder (stadium-join: the first-frame seams stadium2Gate / stadium2Lazy are allowed)');
 assert.ok(!/stadium2\/StoreHud/.test(t),'stadium-merge2: the HUD is mounted by the lazy chunk (mount.ts s2Stores), not by Town');
 assert.ok(!/s2DemoOn/.test(t));assert.match(read('lib/town/stadium2/mount.ts'),/mounts:\[\.\.\.m\.contractMounts\(\),\.\.\.concourseMounts\(\)\]/);/* stadium-concourse: + the ground ring's windows / lesson spots */assert.ok(!/s2_demo'\)/.test(t));
 assert.match(t,/const s2Stores=S2G\(\)\?\.st\?\.\(\{scene,renderer,onOpen:\(\)=>resetInputs\(\)\}\)\?\?null;/);assert.match(read('lib/town/stadium2/mount.ts'),/import\('\.\/storeFronts'\)/);assert.match(read('lib/town/stadium2/mount.ts'),/import\('\.\.\/\.\.\/\.\.\/components\/stadium2\/StoreHud'\)/);
 // The stadium switch must remain opt-in even as other switches are added.
 const switches={exports:{}};
 vm.runInNewContext(ts.transpileModule(read('lib/lagSwitches.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,
  {module:switches,exports:switches.exports,URLSearchParams,require:n=>{assert.equal(n,'./graphics/pxClass');return {strongIphonePage:()=>false,xsClassPage:()=>false};}});
 const {LAG_DEFAULT_OFF,lagOn}=switches.exports;
 for(const key of ['primeorder','stadium2'])assert.ok(LAG_DEFAULT_OFF.includes(key),key+' must default off');
 for(const [query,on] of [['',false],['?lag_stadium2=1',true],['?lag_stadium2=0',false],['?lag_stadium2=2',false],['?lag_stadium2=1&lag=0',false]]){
  assert.equal(lagOn('stadium2',query),on,'stadium2 switch '+query);
 }
});
ok('store fronts: one merged mesh, opaque, no shadow casting, a reused linked program; the anchor contract is documented',()=>{
 const s=read('lib/town/stadium2/storeFronts.ts');
 assert.match(s,/ANCHOR CONTRACT/);assert.match(s,/STORE_FRONT=\{awning:2\.2,walk:2\.8,solid:\.95\}/);/* stadium-shape: the shops fill the east facade's store bays */
 assert.match(s,/castShadow=false/);assert.ok(!/transparent:true|opacity:\s*0?\./.test(s));assert.match(s,/currentProgram/);
});

ok('the store panel / HUD / fronts are reached only from Town (never from site / marketing code); the shops fill the east facade store bays',()=>{
 const walk=d=>fs.readdirSync(path.join(ROOT,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?(['node_modules','.next'].some(x=>e.name.startsWith(x))?[]:walk(path.join(d,e.name))):/\.(tsx?|mjs|cjs|js)$/.test(e.name)?[path.join(d,e.name)]:[]);
 const users=['app','components','lib'].flatMap(walk).filter(f=>!f.includes('stadium2')&&/stadium2\/(StoreHud|StorePanel|storeFronts|storeCatalog|itemArt|storePanelState)/.test(read(f)));
 assert.deepEqual(users,[]);/* stadium-merge2: only the bowl's lazy chunk (lib/town/stadium2/mount.ts s2Stores) reaches them; Town calls s2Stores */
 const s=read('lib/town/stadium2/storeFronts.ts');assert.ok(!/-177\.5/.test(s),'stadium-shape: the forecourt kiosk anchors are gone');
 assert.match(s,/makeRotationY\(Math\.PI-m\.yaw\)/);assert.match(s,/return s2Stores\(\)\.filter/,'the anchors come from the bowl layout (s2Stores), never retyped');
 /* stadium-shape (Dec 11 2026, owner: "the stores / virtual shops should be here and not in the plaza"): each shop fills its east facade bay */
 const SF=require('./stadium2-coplanar-lib.cjs').load(path.join(ROOT,'lib/town/stadium2/storeFronts.ts')),ms=SF.contractMounts(),by=Object.fromEntries(ms.map(m=>[m.store,m]));
 assert.deepEqual([...ms.map(m=>m.store)].sort(),['club-shop','matchday-store']);
 for(const m of ms){assert.ok(Math.abs(m.x+206.48)<.005&&m.y===4.2&&Math.abs(m.yaw-Math.PI/2)<1e-9,m.store+' on the bay back, facing out of the east wall');
  assert.equal(m.bay.width,26);assert.ok(m.bay.window.x1-m.bay.window.x0>19,'a wide window');assert.deepEqual([m.bay.window.h0,m.bay.window.h1,m.bay.sign.h0,m.bay.sign.h1],[.6,4.4,5.2,7]);}
 assert.equal(by['club-shop'].z,-87.5,'Club Shop: the north bay (its kiosk stood north)');assert.equal(by['matchday-store'].z,-19.5,'Matchday Store: the south bay');
 {const mt=read('lib/town/stadium2/mount.ts');/* the fronts are solid: mount.ts S2_STORE_BOXES = storeFrontBoxes() (each bay's front, 0.95 m deep) */
  const lit=(mt.match(/S2_STORE_BOXES[^=]*=(\[[^;]*\]);/)||[])[1];assert.ok(lit,'S2_STORE_BOXES literal');const got=vm.runInNewContext('('+lit+')');
  const key=b=>[b.x,b.z,b.w,b.d].map(v=>+(+v).toFixed(3)).join(','),want=SF.storeFrontBoxes().map(key).sort();assert.deepEqual([...got.map(key)].sort(),[...want],'mount.ts S2_STORE_BOXES = storeFrontBoxes()');
  assert.match(mt,/for\(const b of S2_STORE_BOXES\)obstacles\.push/);}assert.ok(!/demoMounts|s2_demo/.test(s),'stadium-join: the demo mounts are gone');
});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('stadium2-stores: ok');
