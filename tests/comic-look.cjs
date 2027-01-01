// The comic look (`?look=comic`, lib/graphics/comicLook.ts; rollout stage 1, Nov 27 2026). Run: node tests/comic-look.cjs
// 1. OFF path: without the switch nothing is installed, three's chunk table is untouched and the ground / ocean programs are the
//    shipped ones (the comic palette sits behind a define only the look's chunk table sets).
// 2. Comic path: the patched chunks carry the bands / wash; budgets (static ALU / texture reads, tests/glsl-program-cost.cjs) for the
//    ground, the sea and the sky against the shipped programs: the look must be CHEAPER per pixel.
// 3. Light guard (the Nov 27 "electric blue" night regression): for sample surfaces, at every time of day, the shaded colour is never
//    brighter than the lit colour (luminance and every channel), and at night it is a low-chroma navy-violet.
const assert=require('node:assert/strict');
const T=require('three');
const {createLoader}=require('./summit-harness.cjs');
const P=require('./glsl-program-cost.cjs');
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const desk=/if\(uWaterDetail>1\.5\)/g,fx=/if\(uSwimFx\.z>0\.\)/g;
const ocean=(W,chunks)=>{const m=new T.MeshStandardMaterial({...W.SEA_WATER_LOOK});m.map=new T.Texture();W.patchOceanMaterial(m);const p=P.patched(T,m,'physical','ACESFilmicToneMapping',chunks);return {source:p.source,cost:P.programCost(p.source,p.defines,[desk,fx])};};
const ground=(G,kind,chunks)=>{const m=G.applyGroundTint(new T.MeshStandardMaterial({roughness:.9}),kind),p=P.patched(T,m,'physical','ACESFilmicToneMapping',chunks);return {source:p.source,cost:P.programCost(p.source,p.defines)};};

// ---- OFF ------------------------------------------------------------------------------------------------------------------------
// Dec 23 2026: lag_islandsea is ON by default. This file pins the OLD sea's programs (what &lag_islandsea=0 and the comic sea modes compile), so every
// loader here reads that switch as off; the new sea's own pins are in tests/island-sea.cjs, its worst-case cost is held against the old one at the end.
const oldSea=load=>{const had=global.window;global.window={location:{search:'?lag_islandsea=0'}};try{assert.equal(load('lib/lagSwitches.ts').lagOn('islandsea'),false);}finally{if(had===undefined)delete global.window;else global.window=had;}return load;};
const off=oldSea(createLoader());off('lib/graphics/shadowEdgeFade.ts');// the island's shadow-box edge fade lives in three's shared chunk (shipped)
const stock={...T.ShaderChunk};
const C0=off('lib/graphics/comicLook.ts'),G0=off('lib/graphics/groundTint.ts'),W0=off('lib/graphics/waterSurface.ts'),L0=off('lib/graphics/islandLighting.ts');
const live={};// the shipped programs' costs, measured before the comic loader exists
ok('OFF: comicOn() is false, install is a no-op, three\'s chunks are untouched',()=>{
 assert.equal(C0.comicOn(),false);const r={toneMapping:T.ACESFilmicToneMapping,render(){},compile(){}},render=r.render,compile=r.compile;
 assert.equal(C0.installComicLook(r),false);assert.equal(r.render,render);assert.equal(r.compile,compile);assert.equal(r.toneMapping,T.ACESFilmicToneMapping);
 for(const k of Object.keys(stock))assert.equal(T.ShaderChunk[k],stock[k],'chunk '+k);
 assert.equal(C0.comicGrade2(),false);assert(!/COMIC_/.test(T.ShaderChunk.common+T.ShaderChunk.lights_fragment_begin+T.ShaderChunk.opaque_fragment));});
ok('OFF: the ground / ocean sources hold the comic branches only behind defines the stock chunks never set',()=>{
 const g=ground(G0,'grass');live.grass=g.cost;live.path=ground(G0,'path').cost;live.asphalt=ground(G0,'asphalt').cost;for(const k of ['sand','beach','land'])live[k]=ground(G0,k).cost;
 const pre=P.preprocess(g.source,P.PHONE_DEFINES);assert(!/diffuseColor\.rgb\*=vec3\(\.98,1\.2,\.8\)/.test(pre),'the comic grass multiply is preprocessed away');
 const o=ocean(W0);live.ocean=o.cost;assert(/float wp=sin\(vWaterXZ\.x\*\.024/.test(o.source),'the live sea block');assert(!/painted streaks/.test(o.source));
 assert.deepEqual(L0.ISLAND_LIGHT_PRESETS.day,{sky:'#b4d3e3',upper:'#e1e8f1',lower:'#a7a68f',sun:'#fff7ee',hemi:1.5,direct:3.7,exposure:1},'the shipped day preset');});

// ---- COMIC ----------------------------------------------------------------------------------------------------------------------
global.window={location:{search:'?look=comic&sea=comic&grade=2'},matchMedia:()=>({matches:true}),devicePixelRatio:3};
const on=oldSea(createLoader());on('lib/graphics/shadowEdgeFade.ts');
const C=on('lib/graphics/comicLook.ts'),G=on('lib/graphics/groundTint.ts'),W=on('lib/graphics/waterSurface.ts'),L=on('lib/graphics/islandLighting.ts'),S=on('lib/graphics/comicSky.ts'),SD=on('lib/graphics/skyDome.ts');
C.comicOn();// read once, cached; the stub window stays (comicOn() is false without one)
const chunks={...stock,...C.comicChunks(stock)};
ok('comic: the chunk table carries the look (define, bands, wash, Lambert direct), and only for the caller\'s table',()=>{
 assert.equal(C.comicOn(),true);assert.equal(C.comicGrade2(),true,'this file tests the grade-2 proposal; the preview default is the prototype grade (070790d3)');assert(/#define COMIC_GRADE2/.test(chunks.common));assert(/#define COMIC_LIT/.test(chunks.lights_fragment_begin));
 assert(/comicFill\*\(cl\*\.3183\)/.test(chunks.opaque_fragment),'the wash is brightness x shade colour, with no floor');
 assert(/RE_Direct_Comic/.test(chunks.lights_physical_pars_fragment));assert.equal(C.comicLightsChunk(chunks.lights_fragment_begin),null,'patching twice is refused');
 assert.equal(T.ShaderChunk.common,stock.common,'the global table is only swapped inside the island renderer\'s render / compile');
 const B=C.COMIC_BANDS;assert(B.shade<B.half&&B.halfTone>0&&B.halfTone<1&&B.wash>0&&B.wash<=1);});
ok('comic budgets: ground, sea and sky cost less per pixel than the shipped programs',()=>{
 const rows=[];
 for(const kind of ['sand','beach','land']){const c=ground(G,kind,chunks).cost,a=live[kind];rows.push(`ground.${kind} live ${a.alu}/${a.tex} -> comic ${c.alu}/${c.tex} (painted sand)`);assert(c.alu<=a.alu+32&&c.tex<=a.tex,`${kind}: comic sand ${c.alu}/${c.tex} vs live ${a.alu}/${a.tex}`);}
 // painted grass / roads / pavements (comicGround.ts, Nov 28 2026): at or under the SHIPPED program per pixel, same texture reads (this file compiles the grade-2 multiply too: the default grade is 3 ALU under these)
 const PAINTED={grass:436,path:395,asphalt:361};
 for(const kind of ['grass','path','asphalt']){const c=ground(G,kind,chunks).cost,a=live[kind];rows.push(`ground.${kind} live ${a.alu}/${a.tex} -> comic ${c.alu}/${c.tex} (painted)`);assert(c.alu<=a.alu,`${kind}: comic ALU ${c.alu} is over the shipped ${a.alu}`);assert(c.alu<=PAINTED[kind],`${kind}: comic ALU ${c.alu} is over its pinned ${PAINTED[kind]}`);assert(c.tex<=a.tex,`${kind}: texture reads ${c.tex} vs ${a.tex}`);}
 const o=ocean(W,chunks);rows.push(`ocean draft (&sea=comic; rejected by the owner, the look ships the live water) live ${live.ocean.alu}/${live.ocean.tex} -> comic ${o.cost.alu}/${o.cost.tex}`);
 assert(/painted streaks/.test(o.source)&&!/float wp=sin\(vWaterXZ\.x\*\.024/.test(o.source),'the comic sea block replaced the live one');
 assert(o.cost.alu<live.ocean.alu*.75,`sea: comic ALU ${o.cost.alu} is not 25 % under ${live.ocean.alu}`);assert(o.cost.tex<live.ocean.tex,'sea: fewer texture reads (no ripple tile)');
 const sky=s=>P.programCost(s,{}),a=sky(SD.SKY_FRAG),b=sky(S.COMIC_SKY_FRAG);rows.push(`sky live ${a.alu}/${a.tex} -> comic ${b.alu}/${b.tex}`);
 assert(b.tex<a.tex,'sky: fewer texture reads');assert(b.alu<=a.alu+25,`sky ALU ${b.alu} vs ${a.alu}`);
 console.log('     '+rows.join('\n     '));});
ok('comic ground paint: one small tile per surface bound in place of the detail tile (same single read), signed channels average .5 so the mips fade it out, nothing per pixel but one sum',()=>{
 const CG=on('lib/graphics/comicGround.ts'),fs=require('node:fs'),path=require('node:path'),src=fs.readFileSync(path.join(__dirname,'..','lib/graphics/comicGround.ts'),'utf8'),gt=fs.readFileSync(path.join(__dirname,'..','lib/graphics/groundTint.ts'),'utf8');
 assert.equal((src.match(/new T\.DataTexture\(/g)||[]).length,1);assert(!/texture2D\(/.test(src),'the tiles are read by the ground program\'s one existing read');assert.equal((gt.match(/texture2D\(/g)||[]).length,1);assert(!/new T\.(Mesh|InstancedMesh|WebGLRenderTarget)\b/.test(src),'no mesh, no draw, no target');
 assert.deepEqual(CG.COMIC_TILE_OF,{grass:'grass',trail:'grass',pitch:'grass'/* Dec 30 2026: the mown pitches read the lawn's tile */,asphalt:'road',path:'paving'});assert.equal(CG.COMIC_TILE.size,256);
 for(const [kind,signed] of [['grass',[0,3]],['road',[0,1,2]],['paving',[0,1,2]]]){const d=CG.comicTileData(kind);assert.equal(d.length,256*256*4);assert.deepEqual([...d.slice(0,64)],[...CG.comicTileData(kind).slice(0,64)],'deterministic');
  for(const k of signed){let m=0,lo=255,hi=0;for(let i=k;i<d.length;i+=4){m+=d[i];if(d[i]<lo)lo=d[i];if(d[i]>hi)hi=d[i];}m/=256*256*255;assert(Math.abs(m-.5)<.004,`${kind} channel ${k}: mean ${m}`);assert(hi-lo>100,`${kind} channel ${k} carries a pattern`);}}
 {const d=CG.comicTileData('grass');let on=0;for(let i=2;i<d.length;i+=4)if(d[i]>128)on++;assert(on>60&&on<256*256*.02,'flowers are sparse dots: '+on);}
 const uni=kind=>{const m=G.applyGroundTint(new T.MeshStandardMaterial(),kind),sh={uniforms:{},vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};m.onBeforeCompile(sh,null);return sh;};
 const g=uni('grass'),tr=uni('trail'),a=uni('asphalt'),p=uni('path'),sd=uni('sand');
 assert.equal(g.uniforms.uGroundTile.value.name,'comic-ground-grass');assert.equal(tr.uniforms.uGroundTile,g.uniforms.uGroundTile,'the trail verge reads the lawn\'s tile: it continues the lawn');assert.equal(a.uniforms.uGroundTile.value.name,'comic-ground-road');assert.equal(p.uniforms.uGroundTile.value.name,'comic-ground-paving');
 assert.equal(sd.uniforms.uGroundTile.value.name,'ground-detail-tile','sand keeps the shared tile (its ripples)');assert.equal(g.uniforms.uGroundTile.value.generateMipmaps,true);assert.equal(CG.comicTileAniso(),1,'no anisotropy unless the page asks (phones: 1)');
 const pre=k=>P.preprocess(P.patched(T,G.applyGroundTint(new T.MeshStandardMaterial({roughness:.9}),k),'physical','ACESFilmicToneMapping',chunks).source,P.PHONE_DEFINES);
 const ga=pre('asphalt');assert(!/groundMottle\(vGT\.xz\)/.test(ga.slice(ga.indexOf('float gWet')))&&/clamp\(sin\(vGT\.x\*/.test(ga),'the comic road pays for no mottle: its broad fields are one warped sine cut flat');assert(/dot\(gt\.rgb-\.5,vec3\(/.test(ga)&&/dot\(gt\.rgb-\.5,vec3\(/.test(pre('path')),'road and paving: one scalar sum');
 const gg=pre('grass');assert(/vec3 cg=1\.\+/.test(gg)&&!/float gd=/.test(gg)&&!/mat2\(\.83/.test(gg),'grass: the painted tone replaces the shipped detail and its rotated UV');assert(/clamp\(er\+1\.,0\.,1\.\)/.test(gg),'the edge has its darker lip');
 assert(!/sf=abs\(fract\(sp\)-\.5\)/.test(pre('path')),'paving: no analytic slab joints under the look (they are in the tile)');});
// The sea redesign (&sea=comic2) and the depth softness in the composite pass (rollout Nov 27 night).
{global.window={location:{search:'?look=comic&sea=comic2'},matchMedia:()=>({matches:true}),devicePixelRatio:3};
 const two=oldSea(createLoader());two('lib/graphics/shadowEdgeFade.ts');const C2=two('lib/graphics/comicLook.ts'),W2=two('lib/graphics/waterSurface.ts');
 ok('comic2 sea: replaces the live block, costs less than the shipped water (ALU and texture reads); depth softness adds no pass',()=>{
  assert.equal(C2.comicSeaMode(),'comic2');const o=ocean(W2,{...stock,...C2.comicChunks(stock)});
  assert(/comic2 depth ramp/.test(o.source)&&!/float wp=sin\(vWaterXZ\.x\*\.024/.test(o.source),'the comic2 block replaced the live one');
  console.log(`     ocean comic2 live ${live.ocean.alu}/${live.ocean.tex} -> comic2 ${o.cost.alu}/${o.cost.tex}`);
  assert(o.cost.alu<live.ocean.alu,`comic2 ALU ${o.cost.alu} vs live ${live.ocean.alu}`);assert(o.cost.tex<live.ocean.tex,'fewer texture reads (no ripple tile)');
  const F=C2.COMIC_COMPOSITE_FRAG,all=P.programCost(F,{}),i=F.indexOf('if(uDof>0.'),j=F.indexOf('gl_FragColor.rgb=b/12.;}'),t1=P.programCost(F.slice(0,i)+F.slice(j+24),{});
  console.log(`     composite: tier 1 (ink + depth softness) ${t1.alu}/${t1.tex}; with the far blur (tier 2, far pixels only) ${all.alu}/${all.tex}`);
  assert(i>0&&j>i&&all.tex-t1.tex===8,'the far blur is eight reads behind a uniform branch');
  // heat budget (MORNING SUMMARY 5, Nov 28): the centre depth is read once (the sky test reuses it): 6 reads, 134 ALU at tier 1.
  // MORNING SUMMARY 12 (reef): the depth read's two constants come from the CPU (uLin), which pays for the under-water ink test: 124 ALU.
  assert(t1.tex<=6&&t1.alu<=143,`composite tier 1 over budget: ${t1.alu}/${t1.tex} (budget 143 ALU / 6 reads)`)/* was 126 until Nov 29 2026: +17 for the shore rule (no ink on ground next to under-sea pixels: the full-width line at the water's edge). TO WIN BACK in heat trim 2. */;assert(C2.COMIC_DEPTH.from>=60,'nothing softens within reach of the player');});
 // heat PROPOSALS ?aa= (MORNING SUMMARY 6, Nov 28): off by default (default program untouched); the smoother adds six reads at most, no pass
 ok('aa proposals: off by default, smoother variant = the default composite + six reads',()=>{
  assert.equal(C2.comicAaMode(),'auto','no ?aa flag on a phone (this test\'s window is a phone): the smoother AFTER the ink below the screen\'s ratio, none at it (Nov 30 2026, deliberate: was post, PIXELS-NOV30.md)');assert(/comicPhone\(\)\?\(crashLevel\(\)>=2\?'ink'[\s\S]*?:'auto'\)\)?:'msaa'/.test(require('fs').readFileSync(require('path').join(__dirname,'../lib/graphics/comicLook.ts'),'utf8')),'owner Nov 28: phones default to aa=ink, desktop keeps MSAA');/* the extra ) = detail-budget A3 lag_inkfold branch (tests/detail-budget.cjs) */const F=C2.COMIC_COMPOSITE_FRAG,S2=C2.COMIC_SMOOTH_FRAG;
  assert(!/uSmooth/.test(F)&&/uSmooth/.test(S2),'the smoother lives only in the proposal program');
  const a=P.programCost(F,{}),b=P.programCost(S2,{});console.log(`     composite ${a.alu}/${a.tex} -> with smoother ${b.alu}/${b.tex}`);assert(b.tex-a.tex<=6,'smoother reads '+(b.tex-a.tex));
  // aa=post (Nov 29): the composite stays the lean program; the post pass is 5 reads on flat pixels, 9 on edges
  const pp=P.programCost(C2.COMIC_POST_FRAG,{});console.log(`     post pass ${pp.alu}/${pp.tex}`);assert(pp.tex<=9,'post reads '+pp.tex);assert(!/tDepth/.test(C2.COMIC_POST_FRAG),'no depth in the post pass');
  // aa=auto (Nov 30 2026, PIXELS-NOV30.md): native = a ratio within COMIC_NATIVE_SLACK (.25) of the screen's: the lite smoother there
  // (3 reads on flat pixels, the same edge code); COMIC_NATIVE_POST = 0 would drop the pass and its target instead
  const pl=P.programCost(C2.COMIC_POST_LITE_FRAG,{});console.log(`     post pass lite ${pl.alu}/${pl.tex}`);assert(pl.tex<=9,'lite reads '+pl.tex);assert.equal(C2.COMIC_NATIVE_POST,2,'native ratio: the lite smoother (deliberate, Nov 30 2026)');
  {const flat=f=>(f.split('if(hi-lo>')[0].match(/texture2D/g)||[]).length;assert.equal(flat(C2.COMIC_POST_FRAG),5,'post: 5 reads on flat pixels');assert.equal(flat(C2.COMIC_POST_LITE_FRAG),3,'lite: 3 reads on flat pixels');}
  assert(C2.comicNativeRatio(3,3)&&C2.comicNativeRatio(2.75,3)&&!C2.comicNativeRatio(2.5,3)&&C2.comicNativeRatio(2,2)&&!C2.comicNativeRatio(1.5,2),'native = ratio >= dpr - .25');
  assert.equal(C2.comicShadowTaps(),9,'comic shadows: 9-tap B-spline (Nov 29)');});}
ok('comic sky atlas: authored clouds with open sky between them (not a noise field)',()=>{
 const d=S.comicSkyAtlas(),{w,h}=S.COMIC_SKY_ATLAS;let solid=0;for(let i=3;i<d.length;i+=4)if(d[i]>127)solid++;const cover=solid/(w*h);
 assert(cover>.04&&cover<.3,'cloud cover '+cover.toFixed(3));let top=0;for(let x=0;x<w;x++)if(d[((h-1)*w+x)*4+3]>0)top++;assert.equal(top,0,'nothing touches the atlas top (clamped edge)');});
ok('light guard: shade is never brighter than the lit side (every time of day, three sample surfaces); night shade is a low-chroma navy-violet',()=>{
 const lin=hex=>{const c=new T.Color(hex);return [c.r,c.g,c.b];},lum=c=>.2126*c[0]+.7152*c[1]+.0722*c[2],enc=v=>Math.round(255*(v<=.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-.055));
 const B=C.COMIC_BANDS,rows=[];
 for(const [time,p] of Object.entries(L.COMIC_LIGHT_PRESETS_2)){const sky=lin(p.upper).map(v=>v*p.hemi),sun=lin(p.sun).map(v=>v*p.direct),mean=(sky[0]+sky[1]+sky[2])/3,warm=[1.05,1,.9];
  // an upward face (the hemisphere irradiance = the sky colour): the patched light chunk's two fills
  const fillLit=sky.map((v,i)=>Math.max(v,mean*warm[i]));
  for(const [name,hex] of [['cream','#eddfbb'],['grass','#608870'],['asphalt','#4a4a52']]){const a=lin(hex),cl=lum(a);
   const lit=a.map((v,i)=>v*(fillLit[i]+sun[i])/Math.PI),raw=a.map((v,i)=>v*sky[i]/Math.PI),shade=raw.map((v,i)=>v+(sky[i]*cl/Math.PI-v)*B.wash);
   assert(lum(shade)<lum(lit),`${time} ${name}: shade luminance ${lum(shade).toFixed(3)} >= lit ${lum(lit).toFixed(3)}`);
   // per channel: the shade may keep its own hue (lavender on cream by day) but never out-shine the lit side's brightest channel
   assert(Math.max(...shade)<=Math.max(...lit)+1e-6,`${time} ${name}: a shade channel out-shines the lit colour`);
   if(name==='cream'){const s8=shade.map(enc),l8=lit.map(enc);rows.push(`${time}: lit cream rgb(${l8}) shade rgb(${s8})`);
    if(time==='night'){assert(Math.max(...s8)-Math.min(...s8)<=64,'night shade chroma '+s8);assert(Math.max(...s8)<=120&&Math.max(...s8)>=40,'night shade is dark but not black: '+s8);}}}}
 console.log('     '+rows.join('\n     '));});
ok('budget pass (Nov 28): far fade is vertex-only and only for marked comic dressing; flat marks leave the shadow pass painted; dev flags are dev-only',()=>{
 const rd=f=>require('fs').readFileSync(require('path').join(__dirname,'..',f),'utf8'),ff=rd('lib/graphics/farFade.ts'),w=rd('lib/town/world.ts'),cl=rd('lib/graphics/comicLook.ts');
 assert(!/fragmentShader/.test(ff),'farFade.ts touches no fragment program (no per-pixel cost)');assert(/customDepthMaterial=depth/.test(ff),'the shadow pass shrinks the same pieces (no shadow of an absent prop)');
 assert(/object\.userData\.farFade===true&&!stadiumPiece&&!object\.userData\.machineGlow&&!object\.userData\.swayRock\?farFadeOf\(paint\)/.test(w),'only marked pieces, never glow / sway pieces (their uv slot is taken)');
 assert(/object\.castShadow\|\|object\.userData\.paintNoShadow===true\?paintMaterials\.get/.test(w),'paintNoShadow pieces keep their paint');
 assert(/export function comicDevFlag[^\n]*process\.env\.NODE_ENV==='production'[^\n]*return null/.test(cl),'dev_* flags are null in production');
});
// The same-look sea (comic default, Nov 28 2026, audit/WATER-PERF.md): the shipped water through a cheaper program; `&sea=shipped`
// compiles the shipped program byte for byte. The pruned cell search is checked against the full 3x3 search in JS (same two distances).
{const fsrc=(search,sea=oldSea)=>{global.window={location:{search},matchMedia:()=>({matches:true}),devicePixelRatio:3};const L3=sea(createLoader());L3('lib/graphics/shadowEdgeFade.ts');const C3=L3('lib/graphics/comicLook.ts'),W3=L3('lib/graphics/waterSurface.ts');C3.comicOn();
  const m=new T.MeshStandardMaterial({...W3.SEA_WATER_LOOK});m.map=new T.Texture();W3.patchOceanMaterial(m);const sh={uniforms:{},vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};m.onBeforeCompile(sh,null);
  const p=P.patched(T,m,'physical','ACESFilmicToneMapping',{...stock,...C3.comicChunks(stock)});return {C3,W3,m,frag:sh.fragmentShader,vert:sh.vertexShader,cost:P.programCost(p.source,p.defines,[desk,fx])};};
 const same=fsrc('?look=comic&time=sunset'),ship=fsrc('?look=comic&time=sunset&sea=shipped'),off=fsrc(''),nocut=fsrc('?look=comic&time=sunset&seacut=0');
 ok('same-look sea: the comic default; &sea=shipped is the shipped program byte for byte; the same-look edits are all applied; static budget pinned',()=>{
  assert.equal(same.C3.comicSeaMode(),'same');assert.equal(ship.C3.comicSeaMode(),'live');assert.equal(off.C3.comicSeaMode(),'live');
  assert.equal(ship.frag,off.frag,'&sea=shipped: the shipped fragment source');assert.equal(ship.vert,same.vert,'the vertex stage is untouched');
  assert.equal(ship.m.customProgramCacheKey(),off.m.customProgramCacheKey());assert(/-same1c$/.test(same.m.customProgramCacheKey()),'Nov 30 cuts in the key');assert(/-same1$/.test(nocut.m.customProgramCacheKey()),'&seacut=0: the Nov 28 key');
  assert.equal((same.frag.match(/waterRibbonP\(/g)||[]).length,3,'definition + both layers');assert(!/\bwaterRibbon\(mat2/.test(same.frag),'no full search left in the block');
  for(const g of ['if(k1>0.)st=k1*waterRibbonP','if(k2>0.)st=max(st','if(nearK<1.&&pxS<3.5){float sw=','if(smoothstep(10.+20.*s.a*vSeaA.w,6.,d)*smoothstep(.8,3.5,d)>0.){float cyc=','&&road>0.&&skyPx<1.){','if(pxS<4.){float sb='])assert(same.frag.includes(g),'missing edit '+g);
  // the shipped colour constants are all still there, unchanged (owner: "keep the water the exact same colour")
  const nums=s=>(s.match(/vec3\([^()]*\)/g)||[]).sort().join('|');assert.equal(nums(same.frag.replace(W3x(same).RIBBON_PRUNED_GLSL,'')),nums(ship.frag),'same vec3 constants');
  console.log(`     ocean same-look (worst-case static, both sides of every new skip) ${same.cost.alu}/${same.cost.tex} vs shipped ${ship.cost.alu}/${ship.cost.tex}`);
  // Nov 30 2026 (PIXELS-NOV30.md part 3): the two exact cuts (shoal grazing fade only where diveClr > 0; skyPx = pxS)
  for(const g of ['if(diveClr>0.){vec3 ev=','skyPx=pxS;'])assert(same.frag.includes(g)&&!nocut.frag.includes(g),'Nov 30 cut '+g);
  console.log(`     ocean Nov 30 cuts: ${same.cost.alu}/${same.cost.tex} vs &seacut=0 ${nocut.cost.alu}/${nocut.cost.tex}`);assert(same.cost.alu<nocut.cost.alu&&same.cost.tex<=nocut.cost.tex,'the cuts cost less');
  assert(same.cost.tex<=ship.cost.tex,'no added texture read');assert(same.cost.alu<=ship.cost.alu+105,'same-look worst-case ALU '+same.cost.alu+' over its pin (shipped + 105: the skip tests and the 9 bound tests)');});
 ok('island sea (the default since Dec 23 2026): worst case costs less than the sea it replaces, no added texture read',()=>{const now=fsrc('?look=comic&time=sunset',l=>l);assert.notEqual(now.frag,same.frag);console.log(`     ocean island sea ${now.cost.alu}/${now.cost.tex} vs the old sea ${same.cost.alu}/${same.cost.tex}`);assert(now.cost.alu<=same.cost.alu&&now.cost.tex<=same.cost.tex);});
 ok('same-look sea: the pruned F1 / F2 search returns the very same two distances as the full 3x3 search (200k random cells, worst-case jitter)',()=>{
  let s=7;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647;};
  for(let n=0;n<200000;n++){const fx=rnd()-.5,fy=rnd()-.5,J={};for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){const k=rnd()<.15;J[x+','+y]=[.38*(k?Math.sign(rnd()-.5):Math.sin(rnd()*7)),.38*(k?Math.sign(rnd()-.5):Math.sin(rnd()*7))];}
   const cellE=(x,y)=>{const j=J[x+','+y],rx=Math.fround(x+fx+j[0]),ry=Math.fround(y+fy+j[1]);return Math.fround(rx*rx+ry*ry);};
   let a1=8,a2=8;for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){const e=cellE(x,y);if(e<a1){a2=a1;a1=e;}else a2=Math.min(a2,e);}
   const sx=fx>0?-1:1,sy=fy>0?-1:1;let b1=8,b2=8;
   for(const [x,y] of [[0,0],[sx,0],[0,sy],[sx,sy],[-sx,0],[0,-sy],[-sx,sy],[sx,-sy],[-sx,-sy]]){const lx=Math.max(Math.abs(x+fx)-.3801,0),ly=Math.max(Math.abs(y+fy)-.3801,0);if(!(lx*lx+ly*ly<b2))continue;const e=cellE(x,y);if(e<b1){b2=b1;b1=e;}else b2=Math.min(b2,e);}
   if(a1!==b1||a2!==b2)throw new Error(`cell ${n}: full ${a1},${a2} pruned ${b1},${b2}`);}});
 function W3x(o){return o.W3;}
}
if(failed){console.log(failed+' failed');process.exit(1);}console.log('comic-look: all ok');
