// Comic look in the fishing view (lib/graphics/comicFishing.ts, Nov 29 2026, coverage audit batch I #17). Node, no browser:
// 1. The switch: on with ?look=comic, off without it and with &fishing=0 (before / after), never throws without a window.
// 2. The stalls (fishingKiosk.ts) and the Deep Sea Boats (deepSeaBoat.ts): repainted only; same vertices, positions and triangles, every
//    stall / boat; identical to the shipped mesh without the look and with &fishing=0.
// 3. The catch models (fishModels.ts): same triangles and positions, smooth normals under the look only.
// 4. One draw each, as shipped: the overlay (water signs, splashes: the comic fragment, no additive, the target's alpha kept), the
//    ambient fish (own cache key, no facets, same instance count) and the deep column (no additive glow); nothing new in the scene.
// 5. Source rules: the WATER is not touched (owner's hard rule: no water shader / tone map / palette / grading change), no light, no
//    shadow caster added, no per-frame allocation in the comic code, the dev hook is dev only.
//    usage: node tests/comic-fishing.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),T=require(path.join(base,'node_modules/three')),read=f=>fs.readFileSync(path.join(base,f),'utf8');
(async()=>{
 const utils=await import(path.join(base,'node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'));
 // a small module loader (the pattern of scripts/island-world-load.cjs, without building the town): one context per look
 const loader=search=>{const cache=new Map(),storage={getItem:()=>null,setItem(){},removeItem(){}};
  const sandbox={console:{log(){},warn(){},error:console.error,info(){}},Math,URLSearchParams,performance,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Uint8ClampedArray,Float64Array,Map,Set,WeakMap,WeakSet,Date,JSON,Array,Object,Promise,Number,String,Symbol,Error,
   window:{matchMedia:()=>({matches:false}),location:{search},localStorage:storage,addEventListener(){},devicePixelRatio:1},localStorage:storage,navigator:{userAgent:'node'},document:{createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({data:new Uint8ClampedArray(4),addColorStop(){}})}),style:{}}),addEventListener(){}},setTimeout,clearTimeout,queueMicrotask,process:{env:{}}};
  const resolve=(from,id)=>{const p=id.startsWith('@/')?path.join(base,id.slice(2)):path.resolve(path.dirname(from),id);for(const c of [p+'.ts',p+'.tsx',path.join(p,'index.ts'),p])if(fs.existsSync(c)&&fs.statSync(c).isFile())return c;throw new Error('cannot resolve '+id+' from '+from);};
  const load=file=>{if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);if(file.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(file,'utf8'));return m.exports;}
   const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.React}}).outputText;
   vm.runInNewContext(out,{...sandbox,module:m,exports:m.exports,require:id=>id==='three'?T:id.includes('BufferGeometryUtils')?utils:(id.startsWith('.')||id.startsWith('@/'))?load(resolve(file,id)):require(require.resolve(id,{paths:[base]}))});return m.exports;};
  return rel=>load(path.join(base,rel));};
 const LC=loader('?look=comic'),LS=loader(''),LO=loader('?look=comic&fishing=0');
 let checks=0;const ok=(name,fn)=>{fn();checks++;console.log('ok   '+name);};
 const arr=(g,a)=>Array.from(g.getAttribute(a).array),same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 ok('switch: on with the look, off without it and with &fishing=0',()=>{
  assert.equal(LC('lib/graphics/comicFishing.ts').comicFishing(),true);assert.equal(LS('lib/graphics/comicFishing.ts').comicFishing(),false);assert.equal(LO('lib/graphics/comicFishing.ts').comicFishing(),false);});
 const rows=[];
 ok('stalls: every post repainted, same geometry; shipped without the look and with &fishing=0',()=>{
  const spots=LS('lib/town/fishing/fishSpots.ts').FISH_SPOTS.filter(s=>!s.boat);let changed=0;
  for(const s of spots){const g={};for(const [k,L] of [['c',LC],['s',LS],['o',LO]]){const K=L('lib/town/fishing/fishingKiosk.ts'),v=L('lib/graphics/comicFishing.ts').comicKioskPaint(K.kioskVariant(s.id)),a=K.kioskAt(s);g[k]=K.buildKioskGeometry(v,a.x,a.z,v.yaw);}
   assert.ok(same(arr(g.c,'position'),arr(g.s,'position')),s.id+': same positions');assert.ok(same(arr(g.o,'color'),arr(g.s,'color')),s.id+': &fishing=0 is the shipped paint');
   if(!same(arr(g.c,'color'),arr(g.s,'color')))changed++;}
  assert.equal(changed,spots.length,'every stall repainted under the look');rows.push(`${spots.length} stalls repainted`);
  const P=LC('lib/graphics/comicFishing.ts').COMIC_KIOSK_PALETTES,src=read('lib/town/fishing/fishingKiosk.ts');
  for(const [type,sets] of Object.entries(P)){const m=new RegExp('\\n '+type+':\\[(.*)\\],?\\n').exec(src);assert.ok(m,type+': shipped palettes found');assert.equal(sets.length,(m[1].match(/\]\s*,\s*(\/\*[^*]*\*\/\s*)?\[/g)||[]).length+1,type+': as many comic palettes as shipped');for(const p of sets)assert.equal(p.length,5,type+': five slots');}});
 ok('boats: repainted, same triangles and positions; shipped without the look',()=>{
  for(const look of LS('lib/town/fishing/deepSeaBoatData.ts').BOAT_LOOKS){const c=LC('lib/town/fishing/deepSeaBoat.ts').boatGeometry(look),s=LS('lib/town/fishing/deepSeaBoat.ts').boatGeometry(look),o=LO('lib/town/fishing/deepSeaBoat.ts').boatGeometry(look);
   assert.ok(same(arr(c,'position'),arr(s,'position')),look.key+': same positions');assert.ok(!same(arr(c,'color'),arr(s,'color')),look.key+': repainted');assert.ok(same(arr(o,'color'),arr(s,'color')),look.key+': &fishing=0 shipped');
   rows.push(`${look.key} ${c.getAttribute('position').count/3} triangles`);}});
 ok('catch models: same triangles and positions, smooth normals under the look only',()=>{
  const ids=['brown-shrimp','mackerel','blue-shark','octopus','manta-ray'].filter(id=>LS('lib/town/fishing/fishCatalog.ts').fishById(id));assert.ok(ids.length>=3,'a few species to compare');
  for(const id of ids){const c=LC('lib/town/fishing/fishModels.ts').speciesModel(id),s=LS('lib/town/fishing/fishModels.ts').speciesModel(id),o=LO('lib/town/fishing/fishModels.ts').speciesModel(id);
   assert.equal(c.triangles,s.triangles,id+': same triangles');assert.ok(same(arr(c.geometry,'position'),arr(s.geometry,'position')),id+': same positions');
   assert.ok(!same(arr(c.geometry,'normal'),arr(s.geometry,'normal')),id+': smoothed');assert.ok(same(arr(o.geometry,'normal'),arr(s.geometry,'normal')),id+': &fishing=0 shipped');}});
 const build=(L,fn)=>{const scene=new T.Scene();fn(L,scene);const out={};scene.traverse(o=>{if(o.isMesh)out[o.name]=o;});return out;};
 const parts=(L,s)=>{L('lib/town/fishing/fishingOverlay.ts').createFishingOverlay(s);L('lib/town/fishing/fishSchools.ts').createFishSchools(s,false);L('lib/town/fishing/deepSeaScene.ts').createDeepSeaScene(s,false);};
 ok('one draw each, as shipped: overlay, ambient fish, deep column',()=>{
  const c=build(LC,parts),s=build(LS,parts),o=build(LO,parts),F=LC('lib/graphics/comicFishing.ts');
  assert.deepEqual(Object.keys(c).sort(),Object.keys(s).sort(),'the same meshes');assert.deepEqual(Object.keys(c).sort(),['fishing-ambient-fish','fishing-deep-column','fishing-water-signs']);
  for(const n of Object.keys(s)){assert.ok(!Array.isArray(c[n].material),n+': one material');assert.equal(c[n].count??1,s[n].count??1,n+': same instance count');
   assert.equal(c[n].geometry.getAttribute('position').count,s[n].geometry.getAttribute('position').count,n+': same vertices');assert.equal(c[n].renderOrder,s[n].renderOrder);}
  const ov=c['fishing-water-signs'].material;assert.equal(ov.fragmentShader,F.COMIC_OVERLAY_FRAG,'overlay: the comic marks');assert.notEqual(s['fishing-water-signs'].material.fragmentShader,F.COMIC_OVERLAY_FRAG);
  assert.equal(o['fishing-water-signs'].material.fragmentShader,s['fishing-water-signs'].material.fragmentShader,'&fishing=0: shipped overlay');
  for(const n of ['fishing-water-signs','fishing-deep-column']){const m=c[n].material;assert.notEqual(m.blending,T.AdditiveBlending,n+': no additive glow');assert.equal(m.depthWrite,false);assert.equal(m.blendDstAlpha,T.OneFactor,n+': keeps the target alpha (no ink)');}
  assert.equal(s['fishing-deep-column'].material.blending,T.AdditiveBlending,'shipped column still additive');
  const fish=c['fishing-ambient-fish'].material,sf=s['fishing-ambient-fish'].material;assert.equal(fish.flatShading,false);assert.equal(sf.flatShading,true);assert.notEqual(fish.customProgramCacheKey(),sf.customProgramCacheKey(),'own program');
  assert.equal(o['fishing-ambient-fish'].material.customProgramCacheKey(),sf.customProgramCacheKey());
  for(const n of Object.keys(c))assert.equal(c[n].castShadow,false,n+': casts no shadow');
  const kinds=F.COMIC_OVERLAY_FRAG.match(/vKind[<>]\d+\.5/g).length;assert.equal(kinds,read('lib/town/fishing/fishingOverlay.ts').match(/vKind[<>]\d+\.5/g).length,'every shipped overlay kind has its drawn branch');});
 ok('source rules: water untouched, no light / tone map, dev-only hook, nothing per frame',()=>{
  const comic=read('lib/graphics/comicFishing.ts');
  assert.ok(!/toneMapping|outputColorSpace|Light\(|castShadow\s*=\s*true/.test(comic),'no tone map, light or shadow in the comic code');
  for(const f of ['lib/town/fishing/shoreWater.ts','lib/town/fishing/waterMood.ts','lib/graphics/waterSurface.ts','lib/town/fishing/underwater.ts'])if(fs.existsSync(path.join(base,f)))assert.ok(!/comicFishing/.test(read(f)),f+': the water is not touched by the fishing look');
  for(const f of ['lib/town/fishing/fishingVisuals.ts','lib/town/fishing/fishingOverlay.ts','lib/town/fishing/fishSchools.ts','lib/town/fishing/deepSeaScene.ts','lib/town/fishing/fishingWorld.ts','lib/town/fishing/deepSeaBoat.ts','lib/town/fishing/fishModels.ts'])
   assert.ok(/comicFishing|comicOverlayMaterial|comicDeepMaterial|comicKioskPaint/.test(read(f)),f+': behind the switch');
  const vis=read('lib/town/fishing/fishingVisuals.ts');assert.match(vis,/flatShading:!comic/);assert.match(vis,/\+\(comic\?'-comic':''\)/,'catch: its own program cache key');
  assert.match(vis,/LINE_WHITE=new T\.Color\(comicKit\?COMIC_FISHING_PAINT\.line:'#f5f1e4'\)/,'the line keeps its strain red');
  assert.equal((vis.match(/new T\.[A-Za-z]*Light\(/g)||[]).length,0);
  assert.match(read('components/Town.tsx'),/if\(debugMove\)\(window as unknown as \{__fi2:Record<string,unknown>\}\)\.__fi2\.openFishing=/,'openFishing is a dev hook');
  assert.ok(!/new T\.|\[\]|\{\}/.test(comic.split('export function comicOverlayMaterial')[0].replace(/new T\.Color\(h\)/,'')),'no allocation outside the builders');});
 ok('owner Nov 29: no ink line at the water edge, no crab squares, light gulls',()=>{
  assert.match(read('lib/graphics/islandShore.ts'),/if\(comicOn\(\)\)comicKeepTargetAlpha\(material\)/,'island shore sheet keeps the ground marker');
  assert.match(read('lib/town/fishing/shoreWater.ts'),/if\(comicOn\(\)\)comicKeepTargetAlpha\(material\)/,'fishing shore sheet keeps the ground marker');
  assert.equal((read('lib/town/coralCayWorld.ts').match(/comicOn\(\)\?'sand':undefined/g)||[]).length,2,'causeway wet slopes are ground');
  assert.match(read('lib/graphics/comicLook.ts'),/step\(zf\*vUwRow,uUw\.x\)/,'ground over the seabed seen through water is not inked');
  assert.match(read('lib/town/fishing/fishSchools.ts'),/comic\?'if\(cov<\.5\)discard;/,'shadow quads discard outside the drawn shadow');
  assert.match(read('lib/graphics/comicFishing.ts'),/a gull[^\n]*\n[^\n]*\n[^\n]*q=vec2\(abs\(d\.x\),d\.y\)\*1\.3/,'slimmer gull');});
 console.log(rows.join(', '));console.log(`comic-fishing ok (${checks} checks)`);
})().catch(e=>{console.error(e);process.exit(1);});
