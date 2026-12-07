// Comic look effects kit (Nov 29 2026, lib/graphics/comicFx.ts, coverage batch D). Run: node tests/comic-fx.cjs
// 1. OFF: without `?look=comic`, and with `?look=comic&fx=0`, comicFx() is false: no atlas is built, no kit material or quad is made,
//    and no effect carries a kit material (every effect is the shipped one).
// 2. ON: every converted effect uses the kit (a material marked userData.comicFx), none of its kit materials is additive or tone
//    mapped, and the whole set shares ONE atlas build.
// 3. Cost: each effect has exactly the same drawables as the shipped one (same meshes / sprites, same instanced pools with the same
//    capacity), so no effect can add a draw call; none starts with more visible drawables than shipped.
// 4. The atlas: 16 named cells in a 4 x 4 grid of one 512 px canvas; fxQuad's UVs stay inside their cell.
// No browser, no WebGL: the factories run on the real three.js with a fake canvas.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createLoader}=require('./summit-harness.cjs');
const T=require('three');
const ROOT=path.resolve(__dirname,'..');
let failed=0,n=0;const ok=(name,fn)=>{try{fn();n++;}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};

const ctx2d=new Proxy({},{get:(_t,k)=>k==='createRadialGradient'||k==='createLinearGradient'?()=>({addColorStop(){}}):k==='measureText'?()=>({width:10}):k==='getImageData'?(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{},set:()=>true});
let canvases=0;
function world(search){
 canvases=0;
 globalThis.window={location:{search},matchMedia:()=>({matches:false}),addEventListener(){},removeEventListener(){},devicePixelRatio:1};
 globalThis.document={createElement:()=>{canvases++;return {width:0,height:0,style:{},getContext:()=>ctx2d};},addEventListener(){},removeEventListener(){}};
 return createLoader();
}
/** [file, export, args(scene)] for every converted factory that builds without the game around it. */
const FACTORIES=[
 ['ballEffects','createBallEffects',()=>[]],['ballSparkles','createBallSparkles',()=>[]],['ballReactions','createBallReactions',s=>[s]],
 ['boundaryFeedback','createBoundaryFeedback',()=>[]],['characterArrival','createCharacterArrival',s=>[s]],
 ['coinEffects','createCoinEffects',()=>[new T.SphereGeometry(.3,8,6)]],['craterEffect','createCraterEffect',()=>[]],
 ['forceField','createForceFields',()=>[4]],['flightTrail','createFlightTrail',()=>[]],['goalFrameBurst','createGoalFrameBurst',()=>[]],
 ['jetExhaust','createJetExhaust',()=>[]],['remoteJets','createRemoteJets',()=>[]],['keeperMarkers','createKeeperMarkers',s=>[s]],
 ['joinMarkers','createJoinMarkers',s=>[s]],['knockoutHitEffects','createKnockoutHitEffects',s=>[s]],
 ['knockoutCountdown','createKnockoutCountdown',s=>[s]],['knockoutTelegraphs','createKnockoutTelegraphs',s=>[s]],
 ['knockoutBallTrails','createKnockoutBallTrails',s=>[s]],['knockoutQueueWalls','createKnockoutQueueWalls',s=>[s]],
 ['landingMarker','createLandingMarker',()=>[]],['landingDust','createLandingDust',()=>[]],['matchFxRings','createFxRings',()=>[]],
 ['parachuteTrail','createParachuteTrail',()=>[]],['npcHover','createNpcHover',s=>[s]],['rideChange','createRideChange',()=>[]],
 ['rideTrail','createRideTrail',()=>[]],['sonicBurst','createSonicBurst',()=>[]],
];
/** Files that need the game around them: checked by source (they must go through the switch). */
const SOURCE_ONLY=['activityGlow','liveKnockout','rideSplash','treeDebris','umbrellaReaction'];
/** These go through the switch without a kit material at build time: a drawn sprite (countdown), materials made
 *  on the first hit (ballReactions), its own shader (forceField). */
const NO_ATLAS=new Set(['knockoutCountdown','ballReactions','forceField']);

function build(load){
 const out={};
 for(const [file,name,args] of FACTORIES){
  const scene=new T.Group(),made=load('lib/graphics/'+file+'.ts')[name](...args(scene));
  for(const r of [made&&made.root,made&&made.mesh])if(r&&r.isObject3D&&!r.parent)scene.add(r);
  const draws=[],mats=new Set();
  scene.traverse(o=>{if(!(o.isMesh||o.isSprite||o.isLine||o.isPoints))return;let vis=true;for(let p=o;p&&p!==scene;p=p.parent)if(!p.visible)vis=false;
   draws.push({kind:o.isInstancedMesh?'instanced:'+o.instanceMatrix.count:o.isSprite?'sprite':o.isLine?'line':'mesh',name:o.name,vis});
   for(const m of [].concat(o.material))mats.add(m);});
  out[file]={draws,mats:[...mats]};
 }
 return out;
}

// ---- OFF (no look) and OFF (look on, &fx=0) ----
const shipped={};
for(const search of ['','?look=comic&fx=0']){
 const load=world(search),K=load('lib/graphics/comicFx.ts');
 ok(`OFF "${search}": comicFx() is false`,()=>assert.equal(K.comicFx(),false));
 const made=build(load);shipped[search]=made;
 ok(`OFF "${search}": no atlas, no kit material, no kit quad`,()=>assert.deepEqual({...K.fxStats},{atlasBuilds:0,materials:0,quads:0}));
 ok(`OFF "${search}": no effect carries a kit material`,()=>{for(const [f,v] of Object.entries(made))assert(!v.mats.some(m=>m.userData.comicFx),f);});
}
ok('OFF: &fx=0 builds the same drawables as no look at all',()=>{for(const f of Object.keys(shipped['']))assert.deepEqual(shipped['?look=comic&fx=0'][f].draws,shipped[''][f].draws,f);});

// ---- ON ----
const load=world('?look=comic'),K=load('lib/graphics/comicFx.ts');
ok('ON: comicFx() is true',()=>assert.equal(K.comicFx(),true));
const comic=build(load);
ok('ON: one atlas build for every effect',()=>assert.equal(K.fxStats.atlasBuilds,1));
ok('ON: the atlas is not rebuilt on a later use',()=>{const a=K.fxAtlas();K.fxMaterial();assert.equal(K.fxAtlas(),a);assert.equal(K.fxStats.atlasBuilds,1);});
for(const [file] of FACTORIES){
 const on=comic[file],off=shipped[''][file];
 ok(`ON ${file}: uses the kit`,()=>{if(NO_ATLAS.has(file))return assert(/comicFx\(\)/.test(fs.readFileSync(path.join(ROOT,'lib/graphics/'+file+'.ts'),'utf8')));assert(on.mats.some(m=>m.userData.comicFx),'no kit material');});
 ok(`ON ${file}: kit materials are flat (not additive, not tone mapped, no depth write)`,()=>{for(const m of on.mats.filter(m=>m.userData.comicFx)){assert.notEqual(m.blending,T.AdditiveBlending);assert.equal(m.toneMapped,false);assert.equal(m.depthWrite,false);}});
 ok(`ON ${file}: same drawables and pool sizes as shipped`,()=>assert.deepEqual(on.draws.map(d=>d.kind+'|'+d.name),off.draws.map(d=>d.kind+'|'+d.name)));
 ok(`ON ${file}: no more visible drawables at rest than shipped`,()=>assert(on.draws.filter(d=>d.vis).length<=off.draws.filter(d=>d.vis).length));
}
for(const file of SOURCE_ONLY)ok(`${file}: goes through the switch`,()=>assert(/comicFx\(\)/.test(fs.readFileSync(path.join(ROOT,'lib/graphics/'+file+'.ts'),'utf8'))));

// ---- the atlas ----
ok('atlas: 16 cells, 4 x 4, 512 px',()=>{assert.equal(K.FX_CELLS.length,16);assert.equal(new Set(K.FX_CELLS).size,16);assert.equal(K.FX_ATLAS.size,512);assert.equal(K.FX_ATLAS.cell*4,K.FX_ATLAS.size);});
ok('fxQuad: UVs stay inside their cell; two triangles',()=>{K.FX_CELLS.forEach((cell,i)=>{const g=K.fxQuad(cell),uv=g.getAttribute('uv'),u0=(i%4)/4,v0=1-(Math.floor(i/4)+1)/4;assert.equal(g.index.count,6);
 for(let k=0;k<4;k++){assert(uv.getX(k)>u0&&uv.getX(k)<u0+.25,cell+' u');assert(uv.getY(k)>v0&&uv.getY(k)<v0+.25,cell+' v');}});});
ok('fxCross: two quads, still one geometry',()=>{const g=K.fxCross('streak',1,.2);assert.equal(g.index.count,12);assert.equal(g.getAttribute('position').count,8);});
ok('timing helpers: on twos, snap envelope ends at 0',()=>{assert.equal(K.fxStep(.26),.25);assert.equal(K.fxSnap(0),0);assert.equal(K.fxSnap(1),0);assert(K.fxSnap(.14)>1);assert.equal(K.fxOn(.05),0);assert.equal(K.fxOn(.5),1);});
ok('fxMaterial: cut by default, a real fade only when asked (lag_progs: as uniforms; old defines: tests/lag-progs.cjs)',()=>{const KP=world('?look=comic&lag_progs=1')('lib/graphics/comicFx.ts')/* rc-lag2 FINAL: progs dark by default */,mode=o=>KP.fxMaterial(o).userData.fxSettings.uFxMode.value;assert.equal(mode().z,0);assert.equal(mode({fade:true}).z,1);assert.equal(mode({billboard:true}).x,1);});

// play-snags (Dec 7 2026): landingDust.warm() draws the puff once with nothing visible (every instance at scale 0), hidden on the 2nd update
for(const search of ['?look=comic','']){const D=world(search)('lib/graphics/landingDust.ts').createLandingDust();
 ok('landingDust.warm (look '+(search||'classic')+'): one invisible draw, then hidden; not while a puff plays',()=>{const m=D.root;assert.equal(m.visible,false);
  assert.equal(D.warm(),true);assert.equal(m.visible,true);assert(m.count>0);const e=m.instanceMatrix.array;
  for(let i=0;i<m.count;i++)for(let k=0;k<15;k++)assert.equal(e[i*16+k],0,'instance '+i+' at scale 0 (degenerate: no pixel)');
  D.update(1/60);assert.equal(m.visible,true,'drawn in the next frame');D.update(1/60);assert.equal(m.visible,false,'hidden after one drawn frame');
  D.trigger(0,0,0,.5,false);assert.equal(D.warm(),false,'never while a puff plays');for(let i=0;i<60;i++)D.update(1/30);assert.equal(m.visible,false);});}

console.log(failed?`comic-fx: ${failed} FAILED (${n} passed)`:`comic-fx: ${n} checks passed`);process.exit(failed?1:0);
