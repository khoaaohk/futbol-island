// mem_rigshare (Dec 1 2026, rig-share): createPlayer's body-part geometries are made once and shared by every rig through a
// reference-counted cache (lib/graphics/rigGeometryCache.ts); `&mem_rigshare=0` = one geometry set per rig as before.
// usage: node tests/rig-share.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),ts=require('typescript'),T=require('three');
const ROOT=path.join(__dirname,'..');
/** A fresh module graph; lib/memSwitches.ts is stubbed so mem_rigshare reads `share` (true = `&mem_rigshare=1`, false = the default / `=0`). */
function graph(share){const loaded=new Map(),stub=path.join(ROOT,'lib/memSwitches.ts');
 function load(file){file=path.resolve(ROOT,file);if(loaded.has(file))return loaded.get(file);
  if(file===stub){const real=load2(file);const m={...real,memOn:(n,q)=>n==='rigshare'?share:real.memOn(n,q)};loaded.set(file,m);return m;}
  return load2(file);}
 function load2(file){const key=file+(file===stub?'#real':'');if(loaded.has(key))return loaded.get(key);const m={exports:{}};loaded.set(key,m.exports);
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,
   {module:m,exports:m.exports,Math,URLSearchParams,require:id=>id.startsWith('.')?load(path.resolve(path.dirname(file),id+(fs.existsSync(path.resolve(path.dirname(file),id+'.ts'))?'.ts':'.tsx'))):require(id)});
  loaded.set(key,m.exports);return m.exports;}
 return {CS:load('lib/graphics/characterStyle.ts'),P:load('lib/graphics/player.ts'),C:load('lib/graphics/rigGeometryCache.ts'),M:load2(stub)};}
const ON=graph(true),OFF=graph(false);
let n=0;const t=(name,fn)=>{try{fn();n++;}catch(e){console.error('FAIL',name);throw e;}};
/** Every entry at zero users (idle), then the trim disposes them all: the cache is empty. */
const drain=()=>{for(const [k,u] of ON.C.rigGeometryEntries())assert.equal(u,0,'users left on '+k.slice(0,60));ON.C.trimRigGeometry();assert.equal(ON.C.rigGeometryEntries().size,0,'every entry trimmed');};
const geoms=root=>{const s=new Set();root.traverse(o=>{if(o.isMesh&&o.geometry)s.add(o.geometry);});return s;};
const build=(G,style,id,...a)=>{G.CS.setCharacterStyle(style);try{return G.P.createPlayer(id,'home',...a);}finally{G.CS.setCharacterStyle(undefined);}};
/** Count dispose() calls per geometry while fn runs. */
function disposals(fn){const seen=new Map(),orig=T.BufferGeometry.prototype.dispose;T.BufferGeometry.prototype.dispose=function(){seen.set(this,(seen.get(this)??0)+1);return orig.call(this);};try{fn();}finally{T.BufferGeometry.prototype.dispose=orig;}return seen;}

for(const style of ['classic','bean'])t(`${style}: N identical rigs make each body-part geometry once and share it`,()=>{
 const made0=ON.C.rigGeometryStats.made,a=build(ON,style,'share-a',true),after1=ON.C.rigGeometryStats.made-made0;
 const rigs=[a,...Array.from({length:7},(_,i)=>build(ON,style,'share-'+i,true))];
 assert.equal(ON.C.rigGeometryStats.made-made0,after1,'no new geometry after the first rig');
 assert.ok(after1>=12&&after1<=20,`${after1} distinct shared geometries`);
 const shared=[...geoms(a.root)].filter(g=>ON.C.isSharedRigGeometry(g));assert.ok(shared.length>=10,'the rig draws shared geometries');
 for(const r of rigs.slice(1)){const mine=geoms(r.root);for(const g of shared)assert.ok(mine.has(g),'every rig holds the same objects');}
 const early=disposals(()=>rigs.forEach(r=>r.dispose()));for(const g of shared)assert.ok(!early.has(g),'idle until the trim');
 const gone=disposals(drain);
 for(const g of shared)assert.equal(gone.get(g),1,'a shared geometry is disposed exactly once');
 for(const [g,k] of gone)assert.equal(k,1,'nothing disposed twice');
});
t('looks / options: appearances share the same set; different parameters are distinct entries',()=>{
 const a=build(ON,'classic','look-a',true),b=build(ON,'classic','look-b',true);
 b.setAppearance({character:'female',face:'deep',clothing:'sunset',body:'strong'});a.setAppearance({character:'captain',face:'light',clothing:'coast',body:'slim'});
 const ga=[...geoms(a.root)].filter(g=>ON.C.isSharedRigGeometry(g)),gb=geoms(b.root);for(const g of ga)assert.ok(gb.has(g),'looks are materials / scales, not geometry');
 const before=new Set(ON.C.rigGeometryEntries().keys()),c=build(ON,'classic','hands-off',true,false),added=[...ON.C.rigGeometryEntries().keys()].filter(k=>!before.has(k));
 assert.ok(added.length>=1&&added.every(k=>k.startsWith('merge')),'mitten-less arms merge into a distinct elbow geometry: '+added.length);
 const x=ON.C.acquireRigGeometry('Sphere:1,8,6',()=>new T.SphereGeometry(1,8,6)),y=ON.C.acquireRigGeometry('Sphere:1,8,7',()=>new T.SphereGeometry(1,8,7));
 assert.notEqual(x,y);assert.equal(ON.C.acquireRigGeometry('Sphere:1,8,6',()=>{throw new Error('made twice');}),x);
 assert.ok(ON.C.releaseRigKey('Sphere:1,8,6')&&ON.C.releaseRigKey('Sphere:1,8,6')&&ON.C.releaseRigKey('Sphere:1,8,7'));assert.equal(ON.C.releaseRigKey('Sphere:1,8,7'),false);
 [a,b,c].forEach(r=>r.dispose());drain();
});
t('merged joints are bit-identical to the unshared build (same picture)',()=>{
 for(const style of ['classic','bean']){const on=build(ON,style,'px',true),off=build(OFF,style,'px',true);
  const merged=r=>{const out=[];r.root.traverse(o=>{if(o.isMesh&&!o.geometry.index&&!o.geometry.parameters&&o.geometry.getAttribute('position')?.count>300)out.push(o);});return out;};
  const a=merged(on),b=merged(off);assert.equal(a.length,b.length);assert.ok(a.length>=3);
  a.forEach((m,i)=>{for(const k of ['position','normal','uv'])assert.deepEqual(Array.from(m.geometry.getAttribute(k).array),Array.from(b[i].geometry.getAttribute(k).array),k);
   assert.equal(m.parent.name,b[i].parent.name);assert.equal(m.castShadow,b[i].castShadow);});
  const shape=r=>{const out=[];r.root.traverse(o=>{if(o.isMesh)out.push(o.name+'|'+o.geometry.type+'|'+o.geometry.getAttribute('position')?.count+'|'+o.visible+'|'+o.position.toArray()+'|'+o.scale.toArray()+'|'+o.userData.playerId);});return out.join('\n');};
  assert.equal(shape(on),shape(off),style+': the same meshes, positions, scales, flags');
  on.dispose();off.dispose();}
 drain();
});
t('copy on write: a part edited for one character does not reach another',()=>{
 const a=build(ON,'classic','cow-a',true),b=build(ON,'classic','cow-b',true);
 const find=r=>{let m;r.root.traverse(o=>{if(!m&&o.isMesh&&o.name===''&&o.geometry.type==='CylinderGeometry')m=o;});return m;};
 const ma=find(a),mb=find(b);assert.equal(ma.geometry,mb.geometry);const shared=mb.geometry,y0=shared.getAttribute('position').getY(0);
 const own=ON.P.ownRigPart(a.root,ma);assert.notEqual(own,shared);own.getAttribute('position').setY(0,9);
 assert.equal(mb.geometry.getAttribute('position').getY(0),y0,'the other rig keeps the shared shape');assert.ok(ON.C.isSharedRigGeometry(shared));
 const gone=disposals(()=>{b.dispose();a.dispose();drain();});assert.equal(gone.get(shared),1);assert.equal(gone.get(own),1,'the clone goes with its rig');
});
t('bridges: releaseRigPart lets one bean rig drop its hidden classic body while another keeps it',()=>{
 const a=build(ON,'bean','bridge-a',true),b=build(ON,'bean','bridge-b',true),EMPTY=new T.BufferGeometry();let k=0;
 const gone=disposals(()=>a.root.traverse(o=>{if(o.isMesh&&o.userData.beanHidden){ON.P.releaseRigPart(a.root,o.geometry);o.geometry=EMPTY;k++;}}));
 assert.ok(k>20);const held=[...geoms(b.root)].filter(g=>ON.C.isSharedRigGeometry(g));assert.ok(held.length>=10);
 for(const g of held)assert.ok(!gone.has(g),'still used by the other rig: not disposed');
 a.dispose();b.dispose();drain();
});
t('townsfolk churn: rigs that release their hidden body right after the build still make the set once (idle entries reused)',()=>{
 const made0=ON.C.rigGeometryStats.made,EMPTY=new T.BufferGeometry();
 for(let i=0;i<6;i++){const r=build(ON,'bean','churn-'+i,true);r.root.traverse(o=>{if(o.isMesh&&o.userData.beanHidden){ON.P.releaseRigPart(r.root,o.geometry);o.geometry=EMPTY;}});
  if(i===0)var first=ON.C.rigGeometryStats.made-made0;r.dispose();}
 assert.ok(first>=12);assert.equal(ON.C.rigGeometryStats.made-made0,first,'made by the first rig only');
 drain();const again=build(ON,'classic','after-trim',true);assert.ok(ON.C.rigGeometryStats.made-made0>first,'made again after a trim');again.dispose();drain();
});
t('mem_rigshare=0: one geometry set per rig, as before',()=>{
 const a=build(OFF,'classic','off-a',true),b=build(OFF,'classic','off-b',true),ga=geoms(a.root);
 const part=g=>/^(Sphere|Cylinder|Box|Tube)Geometry$/.test(g.type)||!g.index&&!g.parameters&&g.getAttribute('position')?.count>300;
 const parts=[...geoms(b.root)].filter(part);assert.ok(parts.length>=20);for(const g of parts)assert.ok(!ga.has(g),'no body-part geometry shared');
 assert.equal(OFF.C.rigGeometryStats.made,0);const gone=disposals(()=>{a.dispose();b.dispose();});assert.ok(gone.size>=2*20,'each rig disposes its own set');
});
t('switch documented in lib/memSwitches.ts',()=>{const s=fs.readFileSync(path.join(ROOT,'lib/memSwitches.ts'),'utf8');assert.match(s,/'rigshare'/);assert.match(s,/mem_rigshare=0  ON for everyone since Dec 2 2026/);assert.doesNotMatch(s,/new Set<MemSwitch>\(\['warm','rigshare'\]\)/,'rigshare is not opt-in');});
t('ON by default (rc-on Dec 2 2026) on every path, off with &mem_rigshare=0, mem=0 wins',()=>{const M=graph(true).M;
 for(const q of ['?mem_rigshare=0','?mem_rigshare=1&mem=0','?mem=0','?mem_rigshare=0&prebuilt=1'])assert.equal(M.memOn('rigshare',q),false,'off: '+q);
 for(const q of ['','?prebuilt=1','?prebuilt=0','?mem_rigshare=1','?mem_rigshare=1&prebuilt=0'])assert.equal(M.memOn('rigshare',q),true,'on: '+q);
 assert.match(fs.readFileSync(path.join(ROOT,'lib/graphics/player.ts'),'utf8'),/const share=memOn\('rigshare'\);/,'createPlayer reads the switch');});
console.log(`rig-share: ${n} checks passed`);
