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
assert.doesNotMatch(code,/texture|sampler/);
// Dec 28 2026, owner: "a light warm haze with distance ... the near and middle town stay clear; stadium, Summit and lighthouse stay easy to recognise". Until then this test held the haze at 18 % (which nobody could see).
// three's own fade into the far clip stays as it was, after the haze.
assert(code.endsWith(original.slice(original.indexOf('#ifdef USE_FOG')+'#ifdef USE_FOG'.length)),'the far clip fade is three\'s own, untouched');
const block=code.slice(code.indexOf('{vec3 aC='),code.indexOf('#if NUM_DIR_LIGHTS')),worldY='(cameraPosition.y-dot(vViewPosition,viewMatrix[1].xyz))';
assert(block.includes(worldY)&&block.includes('uAir.x'));
const {haze}=run('float haze(float vFogDepth,float worldY,float fogFar,float strength){'+block.replace(/\{vec3 aC=[^;]*;/,'').replace('saturate('+worldY,'clamp('+worldY).replace(worldY,'worldY').replace(/(clamp\(worldY\*[\d.]+)\)/,'$1,0.,1.)').replace('uAir.x','strength')+'return aK;}',{},{single:true});
for(const hour of ['day','sunset','night']){const k=light.ISLAND_AIR[hour].uAir[0];
 for(const d of [0,5,30,70])assert.equal(haze(d,0,1000,k),0,hour+': the near town is clear at '+d+' m');
 assert(haze(110,0,1000,k)<.02,hour+': the middle town is clear');
 assert(haze(300,0,1000,k)>.15,hour+': the far town wears the horizon\'s colour');
 for(const d of [300,460,900])assert(haze(d,0,1000,k)<=.56,hour+': the island never dissolves');
 assert(haze(460,45,1000,k)<.7*haze(460,0,1000,k),hour+': tall landmarks stand out of the haze');
 let prev=0;for(let d=0;d<=1000;d++){const v=haze(d,3,1000,k);assert(v>=prev&&v-prev<.006,hour+': no seam at '+d);prev=v;}
 for(const d of [40,100,175])assert.equal(haze(d,0,175,k),0,'none in a short view (rooms, tunnels)');}
assert(haze(300,0,1000,light.ISLAND_AIR.sunset.uAir[0])>haze(300,0,1000,light.ISLAND_AIR.night.uAir[0]));
// One write reaches every material, and only the island has air: the dive room, the surf, the shops and the rooms keep the light they had.
{const {look,light}=loadScene('?look=comic');// a copy of its own: the sea above brought a second one
for(const k of ['uAir','uAirLit','uAirShade'])for(const lib of ['standard','physical','lambert','phong','toon'])assert.equal(T.UniformsUtils.clone(T.ShaderLib[lib].uniforms)[k].value,look.AIR_UNIFORMS[k].value,lib+' '+k);
const island=new T.Scene();island.background=new T.Color();const lighting=light.createIslandLighting(island,new T.HemisphereLight(),new T.DirectionalLight(),{toneMappingExposure:1});lighting.update('sunset',0,true);
look.airOf(island);assert.deepEqual(Object.values(look.AIR_UNIFORMS.uAir.value),[...light.ISLAND_AIR.sunset.uAir]);
look.airOf(new T.Scene());for(const u of Object.values(look.AIR_UNIFORMS))assert.deepEqual(Object.values(u.value),[0,0,0,0]);}
// The stronger haze behind `?haze=1|2` was turned down by the owner for good (its code is gone since Jan 1 2027): the address changes nothing in the text.
for(const q of ['','?haze=0','?haze=3','?look=comic','?look=comic&haze=1','?look=comic&haze=2'])assert.deepEqual(loadScene(q).look.comicChunks(T.ShaderChunk),chunks,'the same text '+q);
assert(!/uAirFar|uAirTone/.test(Object.values(chunks).join('')));
const sky=light.ISLAND_SUN_POSITION, land=shadows.SUN_OFFSET;
assert.deepEqual([...sky],[-288,252,198]);
assert.equal(sky[0],land[0]);assert.equal(sky[2],land[2]);
// golden low light at sunset, a higher sun by day and a moon at night; the sky's own sun disc does not move
assert.equal(land[1],210);assert.equal(shadows.setSunHour('sunset'),true);assert.equal(land[1],150);assert.equal(shadows.setSunHour('sunset'),false);assert.equal(shadows.setSunHour('night'),true);assert.equal(land[1],210);assert.equal(shadows.setSunHour('day'),false);
assert(Math.abs(shadows.sunBasis().depth.y+210/Math.hypot(288,210,198))<1e-9);
assert.equal(light.ISLAND_SUNSET.sky,'#f3a774');
assert.deepEqual([...loadScene('?look=classic').shadows.SUN_OFFSET],[...sky]);
assert.deepEqual([...loadScene('?look=comic&sun=low').shadows.SUN_OFFSET],[-288,150,198]);
console.log('Town atmosphere passed. Clear foreground, gradual distance haze, intact short lenses and sky, longer cast shadows.');
