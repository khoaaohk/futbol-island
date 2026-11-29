// Comic heat trim (Nov 29 2026, lib/graphics/comicHeatTrim.ts) guards. Run: node tests/comic-heat-trim.cjs
// 1. People geometry is SHARED by every bean and lib/graphics/npcShadowBatch.ts calls a bean mesh's onBeforeShadow by hand (to sync
//    its rows) without onAfterShadow: a shadow hook on a bean must never change the geometry's draw range (Nov 29 regression: a
//    far-people shadow cut did, and every near body vanished from the main view). beanSkin.ts's hooks may only sync.
// 2. The trims read "off" without the look (no window: Node).
// 3. The trim hooks stay where they are documented (world.ts shadow rule / bore hide, trainWorld.ts boreDepth).
const fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const bean=read('lib/graphics/beanSkin.ts');
const hooks=[...bean.matchAll(/onBeforeShadow\s*=([^;]*;)/g)].map(m=>m[1]);
assert(hooks.length>=1,'bean shadow hook not found');
for(const h of hooks)assert(!/setDrawRange|drawRange/.test(h),'a bean onBeforeShadow hook touches the shared draw range: '+h);
assert(!/onAfterShadow\s*=/.test(bean),'beanSkin.ts must not pair shadow hooks (npcShadowBatch calls onBeforeShadow alone)');
const trim=read('lib/graphics/comicHeatTrim.ts');
assert(/comicOn\(\)/.test(trim)&&/return false/.test(trim),'comicTrim must return false when the look is off');
const world=read('lib/town/world.ts');
assert(/comicTrim\('shadow'\)/.test(world)&&/comicTrim\('tunnel'\)/.test(world),'world.ts trims missing');
assert(/get boreDepth\(\)/.test(read('lib/town/trainWorld.ts')),'trainWorld.ts boreDepth missing');
// 4. Saving 2 (SHADOW-CACHE-NOV29.md): far people leave the shadow pass INSIDE npcShadowBatch, per mesh castShadow for that pass only;
//    shared geometry / materials untouched, everything restored; near people unchanged; off (Infinity) = the old behaviour.
{const vm=require('vm'),ts=require('typescript'),T=require('three');
 const src=ts.transpileModule(read('lib/graphics/npcShadowBatch.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};vm.runInNewContext(src,{exports:m.exports,module:m,require:id=>id==='./beanSkin'?{BeanDepthMaterial:class{},BD:{lumbar:1}}:require(id)});
 const npc=read('lib/graphics/npcShadowBatch.ts');assert(!/farCast[^\n]*(setDrawRange|drawRange\.count|material\.visible\s*=)/.test(npc),'the far cut must not touch shared state');
 // NPC-SHADOW-BATCH-NOV29: the upload skip only compares and writes the batch's OWN instance buffer / row textures; nothing in the
 // batch may change a (shared) geometry's draw range or a source material's visibility.
 assert(!/setDrawRange|drawRange\.(count|start)\s*=|\.material[^;\n]*\.visible\s*=/.test(npc),'npcShadowBatch must not touch draw ranges or material visibility');
 assert(/function writeMatrix[^]*?if\(array\[o\+k\]!==v\)/.test(npc)&&/if\(hi>=0\)\{instance\.instanceMatrix\.clearUpdateRanges\(\)/.test(npc),'instance matrices are uploaded only when changed');
 for(const far of [35,Infinity]){
  const scene=new T.Scene(),root=new T.Group();scene.add(root);const geo=[1,2,3].map(s=>new T.BoxGeometry(s,s,s)),mat=new T.MeshStandardMaterial();
  const units=[[0,0,10],[0,0,60],[0,0,-34]].map(([x,y,z],i)=>{const u=new T.Group();u.position.set(x,y,z);const mesh=new T.Mesh(geo[i],mat);mesh.castShadow=true;u.add(mesh);root.add(u);return {u,mesh};});
  scene.updateMatrixWorld(true);const camera=new T.PerspectiveCamera();camera.updateMatrixWorld(true);let seen=null;
  const renderer={shadowMap:{enabled:true,autoUpdate:true,needsUpdate:false,render(){seen=units.map(x=>x.mesh.castShadow);}}};
  const batch=m.exports.createNpcShadowBatch(renderer,scene,true,far);batch.addRoots([root]);
  const ranges=geo.map(g=>g.drawRange.count);renderer.shadowMap.render.call(renderer.shadowMap,[new T.DirectionalLight()],scene,camera);
  assert.deepEqual(seen,far===35?[true,false,true]:[true,true,true],'far '+far+': who casts inside the pass');
  assert.deepEqual(units.map(x=>x.mesh.castShadow),[true,true,true],'castShadow restored after the pass');
  assert.deepEqual(geo.map(g=>g.drawRange.count),ranges,'shared geometry draw ranges untouched');assert.equal(mat.visible,true);
  assert.equal(batch.stats.farMuted,far===35?1:0);}
}
// 5. Saving 1 wiring: the comic look only (comicTrim('cache')), the shipped look keeps the at-rest desktop cache; the cache never
//    changes a geometry's draw range or a material, and restores castShadow / the renderer's clear in finally.
{const town=read('components/Town.tsx'),cache=read('lib/graphics/scrollingShadowCache.ts');
 assert(/comicTrim\('cache'\)\?createScrollingShadowCache\([^]*?:createStaticShadowCache\(/.test(town),'Town: scrolling cache only behind comicTrim(\'cache\')');
 assert(/comicTrim\('farcast'\)\?FAR_PEOPLE_SHADOW:Infinity/.test(town),'Town: far people cut only behind comicTrim(\'farcast\')');
 assert(!/setDrawRange|\.material\.visible\s*=/.test(cache),'the cache must not touch shared geometry / material state');
 assert(/finally\{restoreMesh\.visible=false;for\(const o of muted\)o\.castShadow=true;/.test(cache),'cache hides its restore quad and restores castShadow in finally');
 assert(/viewGated=true/.test(read('lib/graphics/viewGate.ts')),'viewGate must tag the statics it hides (the cache draws them into a rebuild)');}
console.log('comic-heat-trim: ok ('+hooks.length+' bean shadow hook(s) sync only; far-people cut and shadow cache wiring)');
