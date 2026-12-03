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
 /* rc-lag2 (lag-progs): npcShadowBatch imports progMerge (-> lagSwitches -> pxClass) */const tl=(f,map={})=>{const x={exports:{}};vm.runInNewContext(ts.transpileModule(read(f),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:x.exports,module:x,require:id=>map[id]||require(id),URLSearchParams});return x.exports;};const progMerge=tl('lib/graphics/progMerge.ts',{'../lagSwitches':tl('lib/lagSwitches.ts',{'./graphics/pxClass':tl('lib/graphics/pxClass.ts')})});
 const m={exports:{}};vm.runInNewContext(src,{exports:m.exports,module:m,require:id=>id==='./beanSkin'?{BeanDepthMaterial:class{},BD:{lumbar:1}}:id==='./progMerge'?progMerge:require(id)});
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
// 6. Heat trim 2 (HEAT-TRIM-2-NOV30.md): island-wide meshes as tiles. The tiles SHARE the source's attributes (never copied, never
//    written), each triangle lands in exactly one tile, the source geometry (index, draw range, attributes) is untouched, and each
//    tile's bounds hold its vertices (plus the pad for a shader that widens them). Wiring: comic only, behind comicTrim2.
{const vm=require('vm'),ts=require('typescript'),T=require('three');
 const src=ts.transpileModule(read('lib/graphics/comicHeatTrim.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};vm.runInNewContext(src,{exports:m.exports,module:m,URLSearchParams,require:id=>id==='three'?T:id==='./comicLook'?{comicOn:()=>false,comicDevFlag:()=>null,urlSearch:()=>''}:require(id)});
 assert.equal(m.exports.comicTrim2('tiles'),false,'trim 2 is off without the look');
 for(const indexed of [true,false]){const g0=new T.PlaneGeometry(400,300,40,30);g0.rotateX(-Math.PI/2);const g=indexed?g0:g0.toNonIndexed();
  const before={pos:g.getAttribute('position'),arr:g.getAttribute('position').array.slice(),index:g.getIndex()?g.getIndex().array.slice():null,range:{...g.drawRange}};
  const tiles=m.exports.comicTiles(g,120,1.5),tris=new Map();
  assert(tiles.length>=6,'tiles: '+tiles.length);
  for(const t of tiles){assert.equal(t.getAttribute('position'),before.pos,'attributes shared, not copied');const ix=t.getIndex().array,p=before.pos,v=new T.Vector3();
   for(let i=0;i<ix.length;i+=3){const k=[ix[i],ix[i+1],ix[i+2]].join(',');tris.set(k,(tris.get(k)||0)+1);}
   for(const i of ix){v.fromBufferAttribute(p,i);assert(t.boundingSphere.distanceToPoint(v)<=-1.5+1e-6,'bounds hold the vertices with the pad');}}
  const total=(indexed?before.index.length:before.pos.count)/3;assert.equal([...tris.values()].reduce((a,b)=>a+b,0),total,'every triangle in exactly one tile');assert(![...tris.values()].some(c=>c!==1));
  assert.deepEqual(g.getAttribute('position').array,before.arr,'source positions untouched');assert.deepEqual(g.getIndex()?g.getIndex().array:null,before.index);assert.deepEqual({...g.drawRange},before.range);}
 const fields=read('lib/town/fields.ts'),world2=read('lib/town/world.ts'),train=read('lib/town/trainWorld.ts');
 assert(/if\(comicTrim2\('tiles'\)\)\{lawn=new T\.Group\(\)/.test(fields),'lawn tiles behind comicTrim2');
 assert(/if\(comicTrim2\('tiles'\)\)\{for\(const geo of comicTiles\(g\.decal\.geometry/.test(world2),'grounding tiles behind comicTrim2');
 assert(/if\(cat&&comicTrim2\('tiles'\)\)/.test(train)&&/const catBore=comicTrim2\('bore'\)/.test(train),'wire tiles / bore hide behind comicTrim2');
 assert(/m\.onBeforeRender=cat\.onBeforeRender/.test(train),'wire tiles keep the comic width hook');
 for(const f of [fields,world2,train])assert(!/comicTiles[^\n]*(setDrawRange|\.material\.visible\s*=)/.test(f),'tiling never touches draw ranges or material visibility');}
// 7. Bore ride (trim 2): deep in the bore the ridden train's cars are frustum-tested one by one, behind comicTrim2('bore') and the
//    boreDepth port only; it skips riders (a `continue` before any write), never a shared geometry / material change. The cab-view wire
//    keeps its pencil width only for an eye BELOW the line (dy > -0.6): the play camera's floor stays 1.
{const pax=read('lib/town/trainPassengers.ts'),train=read('lib/town/trainWorld.ts');
 assert(/const boreCull=trimBore&&ridingK>=0&&\(ports\.boreDepth\?\.\(\)\?\?-1\)>BORE_HIDE\.depth;/.test(pax)&&/trimBore=comicTrim2\('bore'\)/.test(pax),'passenger bore cull gated');
 assert(/if\(boreCull&&k===ridingK\)\{carSph\.center\.set\([^}]*\);if\(!fr\.intersectsSphere\(carSph\)\)continue;\}/.test(pax),'per-car frustum skip only');
 assert(!/boreCull[^\n]*(setDrawRange|\.visible\s*=)/.test(pax));
 assert(/clamp\(cd\*1\.5\/\(projectionMatrix\[1\]\[1\]\*uCatH\*\$\{WIRE_R\.toFixed\(3\)\}\),dy>-\.6\?0\.:1\.,80\.\)/.test(train),'wire floor 1 from above, pencil width from below');}
console.log('comic-heat-trim: ok (tiles, bore ride; '+hooks.length+' bean shadow hook(s) sync only; far-people cut and shadow cache wiring)');
