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
// `?haze=1` / `?haze=2` (Dec 31 2026): three layers, medium and strong. Off = the text above, to the letter; on = the same line with numbers from two uniforms, and only above the sea.
for(const s of ['','?haze=0','?haze=3','?look=comic'])assert.equal(loadScene(s).look.comicChunks(T.ShaderChunk).fog_fragment,code,'off: the same text '+s);
assert(!code.includes('uAirFar')&&!chunks.common.includes('uAirFar'));
const steps={};
for(const level of [1,2]){const load=createLoader();global.window={location:{search:'?look=comic&haze='+level},matchMedia:()=>({matches:true}),devicePixelRatio:2};
const on=load('lib/graphics/comicLook.ts'),h=load('lib/graphics/horizonHaze.ts'),F=on.comicChunks(T.ShaderChunk).fog_fragment;assert.doesNotMatch(F,/texture|sampler/);
const text=F.slice(F.indexOf('float aY='),F.indexOf('#if NUM_DIR_LIGHTS')).replace(/float aY=[^,]*,viewMatrix\[1\]\.xyz\),/,'float ').replace(/vec3 aH=[^;]*;/,'').replace(/saturate\(2\.\*dot\([^)]*\)[^)]*\)\)/,'lamp').replace(/saturate\(((?:[^()]|\([^()]*\))*)\)/g,'clamp($1,0.,1.)').replace('uAir.x','strength');
const {far}=run('float far(float vFogDepth,float aY,float fogFar,float strength,vec4 uAirFar,vec4 uAirTone,float lamp){'+text+'return aK;}',{},{single:true});
const U=on.FAR_AIR_UNIFORMS,all=()=>[Object.values(U.uAirFar.value),Object.values(U.uAirTone.value)],at=(near,farEnd,k)=>{const s=new T.Scene();s.userData.air=on.newAir();s.userData.air.uAir.x=k;s.fog=new T.Fog('#f3a774',near,farEnd);on.airOf(s);return all();};
for(const hour of ['day','sunset','night']){const k=light.ISLAND_AIR[hour].uAir[0],r=h.hazeRange(12,500),u=at(r.near,r.far,k),v=(d,y=3,lamp=0)=>far(d,y,500,k,u[0],u[1],lamp);
 for(const d of [0,20,40])assert.equal(v(d),0,hour+': nothing nearer than 40 m, at '+d);
 assert(v(50)<.02,hour+': no edge where it begins');assert(v(80)>.05&&v(80)<v(120)-.08&&v(120)<v(200)-.12&&v(200)<v(350)-.05,hour+': four steps, each paler than the one before it');
 for(const d of [350,500,1000])assert(v(d)<=(level===2?.76:.6),hour+': the island never dissolves');
 assert(v(300,12,1)<.2*v(300,12,0),hour+': lit windows stay crisp');
 let prev=0;for(let d=0;d<=1000;d++){const q=v(d);assert(q>=prev-1e-7&&q-prev<.009,hour+': no seam at '+d);prev=q;}
 for(const d of [80,150,300,460])assert(Math.abs(v(d,-.6)-haze(d,-.6,500,k))<1e-6,hour+': the seabed keeps the old haze');
 const none=at(r.near,r.far,0);assert(none[0].every(q=>q===0)&&none[1].every((q,i)=>q===(i===3?.45:0)),'a scene without air: nothing added');
 const b=at(486,500,k);for(const d of [80,150,230])assert(Math.abs(far(d,3,500,k,b[0],b[1],1)-haze(d,3,500,k))<1e-6,hour+': the bowl from inside keeps the old haze');assert(b[1].slice(0,3).every(q=>q===0));
 for(const y of [0,30,110,200,320]){const q=h.hazeRange(y,500);assert.equal(at(q.near,q.far,k)[0][0],-30,'every outdoor height has the new one');}
 (steps[hour]??=[]).push(v(150));}}
for(const q of Object.values(steps))assert(q[1]>q[0]+.08,'strong is stronger than medium');
{const P=require('./glsl-program-cost.cjs'),cost=q=>{const c={...T.ShaderChunk,...loadScene(q).look.comicChunks(T.ShaderChunk)},r=P.patched(T,new T.MeshStandardMaterial({vertexColors:true}),'standard',undefined,c);return P.programCost(r.source,{...r.defines,USE_FOG:''});},a=cost('?look=comic'),b=cost('?look=comic&haze=1');
assert(b.alu-a.alu<=22&&b.tex===a.tex,'three layers: at most 22 sums a pixel more, no texture read');}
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
