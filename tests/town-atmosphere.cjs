// Evaluate the actual Three.js linear fog fragment used by the island. Check the short
// lens, existing far plane and material exclusions as well as the island shadow fit.
const assert=require('node:assert/strict');
const T=require('three');
const {createLoader}=require('./summit-harness.cjs');
const {run}=require('./glsl-eval.cjs');
function loadScene(search){
 global.window={location:{search},matchMedia:()=>({matches:true}),devicePixelRatio:2};
 const load=createLoader();
 return {look:load('lib/graphics/comicLook.ts'),shadows:load('lib/graphics/islandShadows.ts'),light:load('lib/graphics/islandLighting.ts')};
}
const {look,shadows,light}=loadScene('?look=comic');
const ocean=new T.MeshStandardMaterial();
createLoader()('lib/graphics/waterSurface.ts').patchOceanMaterial(ocean);
assert.equal(ocean.defines.FI_OPEN_WATER,1);
assert.equal(ocean.defines.STANDARD,'');
const original=T.ShaderChunk.fog_fragment;
const chunks=look.comicChunks(T.ShaderChunk);
const code=chunks.fog_fragment;
assert.equal(T.ShaderChunk.fog_fragment,original);
assert.match(code,/defined\( COMIC_LIT \) && !defined\( COMIC_SKIP \) && !defined\( FI_OPEN_WATER \)/);
assert.doesNotMatch(code,/texture|sampler|uniform/);
const linear=code.split('#else')[1].split('#endif')[0].replace(/^\s*#if.*$/gm,'');
const {fog}=run('float fog(float fogNear,float fogFar,float vFogDepth){'+linear+'return fogFactor;}',{},{single:true});
for(const d of [0,5,30])assert.equal(fog(440,1000,d),0);
assert(fog(440,1000,100)>.025 && fog(440,1000,100)<.06);
assert(Math.abs(fog(440,1000,250)-.18)<.00001);
assert.equal(fog(110,175,100),0);
assert.equal(fog(110,175,175),1);
for(const [near,far] of [[440,1000],[104,500],[110,175]]){
 let prev=0;
 for(let d=0;d<=far+1;d++){
  const v=fog(near,far,d);
  assert(v>=prev && v<=1,'no seams or overshoot at '+d);
  prev=v;
 }
 assert.equal(prev,1);
}
const sky=light.ISLAND_SUN_POSITION, land=shadows.SUN_OFFSET;
assert.deepEqual([...sky],[-288,252,198]);
assert.equal(sky[0],land[0]);assert.equal(sky[2],land[2]);
assert.equal(sky[1]/land[1],1.2);
assert.equal(light.ISLAND_SUNSET.sky,'#f3a774');
assert.deepEqual([...loadScene('?look=classic').shadows.SUN_OFFSET],[...sky]);
assert.deepEqual([...loadScene('?look=comic&sun=low').shadows.SUN_OFFSET],[-288,150,198]);
console.log('Town atmosphere passed. Clear foreground, gradual distance haze, intact short lenses and sky, longer cast shadows.');
