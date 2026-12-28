// The comic look is inert without `?look=comic` (Nov 28 2026, comic-rail release gate). Run: node tests/comic-inert.cjs
// 1. Flag readers: every comic URL flag reader (lib/graphics/comicLook.ts, urlSearch()) reads "off" and never throws with no window, a
//    stub window with no `location`, `location` without `search`, or no matchMedia; called twice (the cached second read used to throw).
// 2. The shipped island: buildTown() with a stub window that has NO location (Node, like the other world sandboxes) builds, and its
//    walls, obstacles, roof obstacles, buildings, prop specs and every drawn mesh (name minus material ids, vertex / index / instance
//    counts, a sample of positions and vertex colours, material colour / emissive / blend state) hash to the values below.
//    Recorded with the look off on comic-rail, Nov 28 2026, and checked equal to main 8ce155fe / 74ab2901 (same script on that tree).
//    If a SHIPPED change is intended, re-record (node tests/comic-inert.cjs --print) and say so in the commit; a comic-only change must
//    not move these at all.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),ts=req('typescript');
// Nov 30 2026 (memory lane C, vertexPack.ts): with `mem_pack=1` (packed colours, error <= 7.6e-6) this meshes hash reads 51756693128d
// (its 0.001 rounding flips); the default (direct merge + uv compaction) keeps it: the direct merge is bit-identical (tests/mem-direct-merge.cjs).
// Dec 27, ferry change 7a2080fcb. Removing only matchday-ferry-locked and ferry-lock-particles from the
// 4fe7a280d reference (1116 meshes, 016e2b35e71e, 1268135 tris) reproduces a8d890154 row for row.
// The counter drops by 468 triangles and 12 particle vertices / 3. All other geometry, transforms and lists match.
const EXPECT={walls:[743,'c356d391d832']/* look-fixes-3 Dec 23 2026, on purpose (flat boxes are joinery, softBox.ts): diffed row by row against 582828ccd, 26 roof boxes and seats end at their flat top, 6 to 14 cm under the puffed crown they had (roofObstacles: the same 26), 97 propSpecs (benches, tubs, tables) by the same crowns, obstacles and buildings identical, 12036 triangles fewer (the garage's parked cars have 2 more each, the dark under a car). was walls a76b3f686c1f, roofObstacles 784e67558a7d, propSpecs 59e76af62f03, meshes 950826002b41, tris 1276097 */,obstacles:[3512,'e14f384967d1']/* bugs Dec 23 2026, on purpose, diffed row by row against 21cfbfa0d: the tree in the COMMUNITY PARK sign (-8, -48) gone, the lamp in a tree's crown (131, -103.9) 2 m south, the LILY POND board and nine other free-standing boards lettered on their backs, every other row identical. was obstacles 3513 46c92f5b6edd, propSpecs 908 ead2c58ebcf4, meshes 1116 5548b1c5d2d8, tris 1266965 *//* look-fixes Dec 22 2026 (c4c8ca736), on purpose: same count, one box moved together with what is drawn in it, the garden fence beside the Coral Cay station (580.6, z -86.9 to -88.6: 1.7 m further from the platform), was 5ec17277fc0d *//* GROUND-FIX Dec 22 2026: -3 = the konbini car park's wheel stops (ridden / walked over, colliderFixes.ts), was [3516,'c279670bcff0'] *//* bench-fixes Dec 9 2026: same count, the Konbini bench 1.5 m south + the stadium-plaza north bench 2 m west (BENCH-FIXES-DEC9.md), was edaa3efbb41e. */ /* play-snags Dec 7 2026: +1 = the box closing the 0.34 m slot by Kwame's bench (world.ts) */,roofObstacles:[679,'e95c38404fb5'],buildings:[63,'03f257d3b733'],propSpecs:[907,'e88714fb99a7']/* Dec 23 2026: look-fixes-2 merged onto the live foundations (a239e09a4), same count *//* Dec 22 2026, on purpose: the same 908 props in the same places. Seating (contact-fixes f5de3c779 to 74b8140c6): 374 of them reach the DRAWN ground now, feet at most 0.22 m lower, tops as before except what sinks whole (trees, bushes, the Cay bicycles: 0.12 m at most). look-fixes (up to a012255f4): 35 signs, planters, benches, crates, bushes, posts and bicycles seated or moved by 0.15 m at most, two post feet 0.35 m longer. Nothing on a floor, deck, roof, court or stair moved (compared piece by piece). Was 374a2fd9ab92 *//* bench-fixes Dec 9 2026: the two moved benches, was f29cd52b1808 */,meshes:[1114,'ba01dc6bb3f6']/* Dec 23 2026: look-fixes-2, 8 more before merging *//* Dec 22 2026, on purpose, the drawn side of the same two changes: still 1108 meshes. +3328 triangles from look-fixes (mostly on Coral Cay and the hill), -190 from the seating (-208 the two Coral Cay house floors that stay level, uncut, -60 contact shade, the rest small). Was 724af764489a, 1273249 triangles *//* Dec 22 2026, on purpose: the sand castle beaches are on by default (fewer weed and shell marks where the castles stand), the four ornament castles gone: was 1109, c190dae71d4e, 1273883 triangles *//* mls-go Dec 11 2026: same 1109 meshes and triangles, the gate sign plane 13 x 3 m (was 2.2 m tall), its material black + emissive picture, and the centre mark's quad 13.1 x 6.9 m (was the 9.6 x 12.1 m drop): was c6a253c08ddd */ /* bench-fixes Dec 9 2026: the two moved benches, was 12397416aafb */,tris:1267663/* Dec 23 2026: look-fixes-2, 290 fewer */};// Dec 6 2026 (benches3, _recovery-nov20/BENCHES3-DEC6.md): the bench audit's 33 seats: 9v9 ring benches to the verges, turned benches' colliders 4 boxes (+9 obstacles), 3 Coral Cay sets nudged (walls = their canopy rows), the Konbini bench turned (-60 tris: its soft boxes); scatter (decals, park trees) identical to main.
// was: const EXPECT={walls:[743,'98113d724ae1'],obstacles:[3506,'afd71ca62eda'],roofObstacles:[679,'d3d247d6ecb2'],buildings:[63,'03f257d3b733'],propSpecs:[908,'f40f39833ff8'],meshes:[1109,'7ffb51ae839f'],tris:1273943};// Dec 6 2026 (benches + benches2, owner-approved, _recovery-nov20/BENCHES2-DEC6.md): every island bench faces its view, 5 moved, North Beach lounger sets mirrored to the sea. Diffed row by row against main 7de5fb5cc: obstacles +18 = 9 diagonal benches as 3 boxes (27 square bench boxes -> 18 square + 27 diagonal), 14 lounger boxes moved; propSpecs 908 (28 bench specs re-posed, nothing else); meshes: only the 23 island-chunk meshes holding a changed seat (tris +54); ground decals and park trees identical (scatterFootprint.ts). Before: obstacles [3488,'f51051f2c295'], propSpecs [908,'af131ceb2ca9'], meshes [1109,'66a6e51ab345'], tris 1273889.// Nov 29 2026 (STADIUM-HEAT-NOV29.md, a deliberate SHIPPED fix): the stadium apron has a hole under the pitch ring (pitch flicker from a high camera), +6 triangles; the pitch layers moved apart (heights only).// Nov 28 2026 (lighting 2, a deliberate SHIPPED correctness fix, owner shot 305): the three train meshes cast (castShadow true: one closed shell per car in the shadow pass); checked: with that flag back to false the hash is 07a93ffad505 again, so nothing else in the shipped world moved. Before that:// main 74ab2901 gave meshes b0bb33b3b0ef / 1273835 tris; Nov 28 2026 (track-hump, a deliberate SHIPPED change): the Island Line's hump over the Starfish Sandbar boardwalk moves the trestle's drawn vertices there (track, girders, piers, poles, wire) and its taller bents get X braces (+48 tris); walls, obstacles, roof obstacles, buildings and prop specs unchanged
let failed=0;const ok=async(name,fn)=>{try{await fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
(async()=>{
const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
function sandbox(win){
 const cache=new Map(),storage=new Map(),gradient={addColorStop(){}};
 const ctx=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??(()=>{})});
 const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
 const g={console,Math,Set,Map,WeakMap,Date,JSON,Promise,queueMicrotask,performance,structuredClone,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Array,Object,Number,String,Error,Symbol,
  CustomEvent:class{constructor(t,o){this.type=t;this.detail=o&&o.detail;}},Event:class{constructor(t){this.type=t;}},navigator:{locks:{request:(_k,fn)=>Promise.resolve().then(fn)}},crypto:{randomUUID:()=>'id-'+Math.random().toString(36).slice(2)},localStorage,document:{createElement:()=>({width:0,height:0,getContext:()=>ctx})}};
 if(win!==undefined)g.window=win;
 const context=vm.createContext(g);
 function load(name){
  let file=path.isAbsolute(name)?name:path.resolve(base,name);if(!fs.existsSync(file)||fs.statSync(file).isDirectory())for(const ext of ['.ts','.tsx','.js'])if(fs.existsSync(file+ext)){file+=ext;break;}
  if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
  const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,allowJs:true}}).outputText;
  const r=id=>id==='react'?{useSyncExternalStore:(_s,get)=>get(),useEffect(){},useState(){},useRef(){},createContext(){}}:id==='three'?T:id.includes('BufferGeometryUtils')?utils:id.startsWith('@/')?load(id.slice(2)):
   id.endsWith('.json')?JSON.parse(fs.readFileSync(path.resolve(path.dirname(file),id),'utf8')):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):req(id);
  vm.runInContext('(function(exports,module,require){'+code+'\n})',context)(mod.exports,mod,r);cache.set(file,mod.exports);return mod.exports;}
 return load;}
const stubWin=()=>({addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false})});

// ---- 1. Flag readers -------------------------------------------------------------------------------------------------------------
const READERS=['comicOn','comicGrade2','comicPaperOld','comicDofOn','comicSeaOn','lowCamOn','comicTimeOverride','comicSeaMode'];
for(const [label,win] of [['no window',undefined],['window without location',stubWin()],['location without search',{...stubWin(),location:{}}],['no matchMedia',{location:{search:''}}],['empty object',{}]])
 await ok('flag readers off, no throw: '+label,()=>{const C=sandbox(win)('lib/graphics/comicLook.ts');
  for(let k=0;k<2;k++){for(const f of READERS)if(typeof C[f]==='function'){const v=C[f]();assert.ok(v===false||v===null||v==='live',`${f}() = ${v}`);}
   assert.deepEqual([...C.islandSunOffset()],[-288,252,198],'the live sun');assert.equal(C.urlSearch(),'');assert.equal(C.comicDevFlag('x'),null);}});
await ok('the shared reader is the only place comicLook.ts touches location.search',()=>{const src=fs.readFileSync(path.join(base,'lib/graphics/comicLook.ts'),'utf8');
 assert.equal((src.match(/window\.location\.search/g)||[]).length,1,'only urlSearch() reads window.location.search');});

// ---- 2. The shipped island, look off -------------------------------------------------------------------------------------------
await ok('buildTown with a stub window that has no location: builds, and the shipped world hashes are unchanged',()=>{
 const load=sandbox(stubWin()),scene=new T.Scene(),w=load('lib/town/world.ts').buildTown(scene);
 const h=x=>crypto.createHash('md5').update(JSON.stringify(x,(k,v)=>typeof v==='number'?Math.round(v*1000)/1000:v)).digest('hex').slice(0,12);
 const strip=a=>(a||[]).map(o=>{const r={};for(const [k,v] of Object.entries(o))if(typeof v!=='function'&&(typeof v!=='object'||v===null||k==='min'||k==='max'))r[k]=v;return r;});
 const got={};for(const k of ['walls','obstacles','roofObstacles','buildings','propSpecs']){assert.ok(Array.isArray(w[k]),k+' is a list');got[k]=[w[k].length,h(strip(w[k]))];}
 const meshes=[];scene.updateMatrixWorld(true);
 scene.traverse(o=>{if(!(o.isMesh||o.isLine||o.isPoints))return;const g=o.geometry,p=g&&g.getAttribute&&g.getAttribute('position'),c=g&&g.getAttribute&&g.getAttribute('color'),n=p?p.count:0;let s=0,cs=0;
  if(p)for(let i=0;i<n;i+=Math.max(1,n>>6))s+=p.getX(i)*1.3+p.getY(i)*1.7+p.getZ(i)*1.9;if(c)for(let i=0;i<c.count;i+=Math.max(1,c.count>>6))cs+=c.getX(i)*1.1+c.getY(i)*1.3+c.getZ(i)*1.7;
  const mat=Array.isArray(o.material)?o.material[0]:o.material;
  meshes.push([o.name.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g,'U'),o.type,n,g&&g.index?g.index.count:0,o.isInstancedMesh?o.count:1,Math.round(s*100)/100,o.visible,o.castShadow,o.renderOrder,Array.isArray(o.material)?o.material.length:(o.material&&o.material.type),
   Math.round(cs*100)/100,mat&&mat.color?mat.color.getHexString():'',mat&&mat.emissive?mat.emissive.getHexString():'',mat?[mat.transparent,mat.opacity,mat.side,mat.depthWrite,mat.vertexColors]:0]);});
 got.meshes=[meshes.length,h(meshes)];got.tris=meshes.reduce((a,m)=>a+(m[3]?m[3]/3:m[2]/3)*m[4],0);
 assert.ok(!scene.getObjectByProperty('name','comic')&&!w.comicBeaches,'no comic dressing on the shipped island');
 for(const k of ['comicBeaches','comicFacades','comicPlazas','comicMatchday','comicHarbour','comicPark'])scene.traverse(o=>assert.ok(!(o.userData&&o.userData[k]),k+' is only set under the look'));
 if(process.argv.includes('--print')){console.log(JSON.stringify(got));return;}
 for(const [k,v] of Object.entries(EXPECT))assert.deepEqual(got[k],v,`${k}: ${JSON.stringify(got[k])}, recorded ${JSON.stringify(v)}`);
});
if(failed){console.log(`comic-inert: ${failed} failed`);process.exit(1);}
console.log('PASS comic-inert: flag readers safe without a window / location, shipped island unchanged with the look off');
})().catch(e=>{console.error(e);process.exit(1);});
