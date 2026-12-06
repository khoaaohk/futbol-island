// The comic look's cost inside a walk-in ROOM (Nov 28 2026, room heat; lib/graphics/comicRoomLook.ts). Pins what the look adds to a
// room frame so a later change cannot quietly bring back the old price (comic / current GPU 1.7-2.1 before, see docs/comic-style.md):
// - the room canvas has NO MSAA of its own under the look (it only receives the one full-screen composite triangle); it keeps it
//   without the switch, and when the room opens at heat tier 2 / Battery saver (the scene then goes straight to the canvas);
// - the look's target: no MSAA with the phone edge smoother, 4x otherwise; ONE target, ONE full-screen triangle, the scene drawn once;
// - the composite's texture reads per pixel: 5 depth + 1 colour (+ 6 for the smoother on phones); the far blur's 8 reads sit behind
//   uDof, which a room sets to 0, and the depth softness (uSoft) is 0 indoors;
// - the three rooms (Konbini, Museum, Arcade) build their renderer through comicRoomCanvasAntialias().
// usage: node tests/comic-room-cost.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const base=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const {L}=await loadIslandWorld(base);
 const R=L('lib/graphics/comicRoomLook.ts');
 // 1. samples and the canvas
 assert.equal(R.roomTargetSamples(true),0,'phones (edge smoother): no MSAA target');
 assert.equal(R.roomTargetSamples(false),4,'desktop: the 4x target (the island rule)');
 assert.equal(R.comicRoomCanvasAntialias(),true,'without ?look=comic the room canvas keeps its MSAA (shipped look unchanged)');
 const look=read('lib/graphics/comicRoomLook.ts');
 assert.match(look,/comicRoomCanvasAntialias\(\):boolean\{if\(!comicOn\(\)\|\|!comicInkOn\(\)[^|]*\|\|effectiveTier\(\)>=2\)return true;/,'canvas MSAA kept off the look and when the room opens hot');
 assert.match(look,/get\('roomaa'\)==='canvas'/,'the comparison switch is the only other way to the canvas MSAA');
 // 2. one target, one triangle, the scene once
 const count=(s,re)=>(s.match(re)||[]).length;
 assert.equal(count(look,/new T\.WebGLRenderTarget\(/g),2,'one render target (+ the outlines-off warm throw-away)');assert.match(look,/if\(!inkOn\)\{[^\n]*const t=new T\.WebGLRenderTarget\([^\n]*t\.dispose\(\);\}return;\}/,'outlines off (Dec 6 2026): the warm draws into a throw-away target, disposed at once, no composite compiled');
 assert.match(look,/samples:roomTargetSamples\(smooth\)/,'the target takes its samples from roomTargetSamples');
 assert.equal(count(look,/inner\(quadScene,quadCam\)/g),1,'one full-screen triangle per frame');
 assert.equal(count(look,/inner\(scene,camera\)/g),2,'the scene is drawn once per frame (pass or fallback, never both)');
 assert.match(look,/setRenderTarget\(target\);inner\(scene,camera\);[^;]*;renderer\.setRenderTarget\(null\);/,'the scene goes into the target, then the composite to the canvas');
 // 3. texture reads per pixel, and nothing far-field indoors
 for(const smooth of [false,true]){const f=R.roomCompositeFrag(smooth);assert.ok(f,'the orthographic depth swap applies');
  const total=count(f,/texture2D\(/g),dof=8,depth=count(f,/texture2D\(tDepth/g),iz=count(f,/\biz\(vUv/g);
  assert.equal(depth,2,'depth read: the centre + the iz() helper');assert.equal(iz,4,'four depth neighbours');
  assert.equal(total-dof,smooth?9:3,`${smooth?'phone':'desktop'}: read sites outside the far blur (depth centre, iz, colour${smooth?', 6 smoother':''})`);
  assert.match(f,/if\(uDof>0\.&&fw>\.02\)/,'the far blur stays behind uDof');}
 assert.match(look,/uSoft:\{value:0\},uDof:\{value:0\}/,'no depth softness and no far blur indoors');
 // 4. both rooms build their renderer through the switch
 for(const f of ['lib/konbini/konbiniScene.ts','lib/museum/museumScene.ts','lib/arcade/arcadeRoomScene.ts']){const s=read(f);
  assert.match(s,/new T\.WebGLRenderer\(\{canvas,antialias:comicRoomCanvasAntialias\(\),powerPreference:'low-power'\}\)/,f+': renderer antialias from comicRoomCanvasAntialias()');
  assert.equal(count(s,/installComicRoomLook\(renderer\)/g),1,f+': the room look installed once');}
 console.log('comic room cost: ok (canvas MSAA off under the look; target 0 / 4 samples; 1 target, 1 triangle; reads 6 desktop / 12 phone per pixel)');
})().catch(e=>{console.error(e);process.exit(1);});
