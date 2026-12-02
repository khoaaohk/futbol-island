#!/usr/bin/env node
// lib/graphics/releaseAfterUpload.ts (Nov 30 2026, memory lane A): a texture's source is released once, right after its first upload
// (three's onUpdate), keeps width / height, never re-uploads (needsUpdate dropped, stub says complete:false so three skips it),
// dispose still works, &mem_tex=0 keeps today's behaviour; every upload-once site calls it; Town's lost-context test counts it.
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..');const T=require('three');
const src=ts.transpileModule(fs.readFileSync(path.join(ROOT,'lib/graphics/releaseAfterUpload.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
function load(search,env='development'){const m={exports:{}},warns=[];
 vm.runInNewContext(src,{module:m,exports:m.exports,require:id=>id==='three'?T:{},URLSearchParams,ArrayBuffer,Object,Array,
  window:{location:{search}},process:{env:{NODE_ENV:env}},console:{warn:(...a)=>warns.push(a.join(' '))}});
 return Object.assign(m.exports,{warns});}
// A canvas stand-in: width / height, getContext; drawImage records the thumbnail call.
const canvas=(w,h)=>{const c={width:w,height:h,draws:[],getContext:()=>({drawImage:(s,x,y,dw,dh)=>c.draws.push([s,x,y,dw,dh])})};return c;};
// three's upload, as WebGLTextures.uploadTexture ends: source version recorded, then onUpdate(texture).
const upload=t=>{if(t.onUpdate)t.onUpdate(t);};
// three's setTexture2D gate (0.169): uploads only if version>0, versions differ, image not null and image.complete!==false.
const wouldUpload=(t,uploadedVersion)=>t.version>0&&uploadedVersion!==t.version&&t.image!==null&&t.image.complete!==false;

// 1. canvas texture: released once, after the upload, with its size kept
{const R=load('?look=comic');const cv=canvas(2048,1024);const t=new T.CanvasTexture(cv);let prevCalls=0;t.onUpdate=()=>prevCalls++;
 R.releaseAfterUpload(t);assert.equal(t.image,cv,'nothing happens before the upload');assert.equal(R.textureReleaseStats.released,0);
 upload(t);assert.equal(prevCalls,1,'an existing onUpdate still runs');
 assert.notEqual(t.image,cv,'source replaced');assert.equal(t.image.width,2048);assert.equal(t.image.height,1024);assert.equal(t.image.complete,false);
 assert.equal(cv.width,1);assert.equal(cv.height,1,'the canvas backing store is shrunk to 1x1');
 assert.equal(R.isTextureReleased(t),true);assert.equal(R.texturesReleasedAny(),true);
 assert.equal(R.textureReleaseStats.bytes,2048*1024*4);
 const v=t.version;upload(t);assert.equal(R.textureReleaseStats.released,1,'released once');
 // 2. never re-uploaded: needsUpdate is dropped (warned in development), and three's gate skips the stub anyway
 t.needsUpdate=true;t.source.needsUpdate=true;assert.equal(t.version,v,'version unchanged');assert.equal(R.textureReleaseStats.blockedUpdates,2);
 assert.ok(R.warns.some(w=>/released texture/.test(w)),'dev warning');assert.equal(wouldUpload(t,v),false);
 // 3. dispose still works, and a draw after dispose (three lost its GL copy) is skipped by three, not a throw
 let disposed=0;t.addEventListener('dispose',()=>disposed++);t.dispose();assert.equal(disposed,1);assert.equal(wouldUpload(t,undefined),false);}

// 4. data texture: the array goes, size kept
{const R=load('');const t=new T.DataTexture(new Uint8Array(64*32*4),64,32,T.RGBAFormat);t.needsUpdate=true;R.releaseAfterUpload(t);upload(t);
 assert.equal(t.image.data,null);assert.equal(t.image.width,64);assert.equal(t.image.height,32);assert.equal(t.image.complete,false);
 assert.equal(R.textureReleaseStats.bytes,64*32*4);assert.equal(R.warns.length,0);}

// 5. production: still dropped, no console noise
{const R=load('','production');const t=new T.CanvasTexture(canvas(16,16));R.releaseAfterUpload(t);upload(t);t.needsUpdate=true;
 assert.equal(R.textureReleaseStats.blockedUpdates,1);assert.equal(R.warns.length,0);}

// 6. the switch: &mem_tex=0 keeps the source (today); anything else is on; the page's first read is kept
{const R=load('?look=comic&mem_tex=0');const cv=canvas(256,256);const t=new T.CanvasTexture(cv);R.releaseAfterUpload(t);upload(t);
 assert.equal(t.image,cv);assert.equal(cv.width,256);assert.equal(R.texturesReleasedAny(),false);
 const v=t.version;t.needsUpdate=true;assert.equal(t.version,v+1,'updates work as before');
 assert.equal(R.textureReleaseEnabled('?mem_tex=0'),false);assert.equal(R.textureReleaseEnabled('?mem_tex=1'),true);assert.equal(R.textureReleaseEnabled(''),true);}

// 7. never touches render-target textures or unknown sources
{const R=load('');const rt=new T.WebGLRenderTarget(4,4);assert.equal(R.releaseSource(rt.texture),false);
 const t=new T.Texture({width:4,height:4});assert.equal(R.releaseSource(t),false);}

// 8. the sites: every upload-once texture calls it; redrawn ones (live boards, labels, wraps, vending) do not
const read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
for(const f of ['lib/town/comicFacadesDress.ts','lib/town/comicBeachDress.ts','lib/town/comicParkDress.ts','lib/town/comicPlazaDress.ts','lib/town/comicHarbourDress.ts',
 'lib/town/comicMatchdayDress.ts','lib/graphics/comicSky.ts','lib/town/jobs/jobScene.ts','lib/graphics/islandShore.ts','lib/town/kitShopExterior.ts','lib/town/museumExterior.ts',
 'lib/town/plazaFlags.ts','lib/town/world.ts'])assert.match(read(f),/releaseAfterUpload\(/,f);
assert.equal((read('lib/town/parkingGarage.ts').match(/releaseAfterUpload\(/g)||[]).length,2);
assert.match(read('lib/town/world.ts'),/boardMaterial:\((canvas|draw,texId)\)=>\{[^}]*releaseAfterUpload\(texture\)/,'station boards + rail art (tex-load: baked picture or drawn, either way released after upload)');
for(const f of ['lib/town/trainRunning.ts','lib/town/trainWraps.ts','lib/graphics/vendingMachines.ts','lib/town/seasideCafeWorld.ts','lib/graphics/beanSkin.ts','lib/graphics/shirtNumbers.ts'])
 assert.doesNotMatch(read(f),/releaseAfterUpload/,f+' is redrawn or drawn in two WebGL contexts: keeps its source');
// 9. Town: a released texture counts as freed for the lost-context decision
const town=read('components/Town.tsx');assert.match(town,/const freedAny=\(\)=>geometryFreedAny\(\)\|\|texturesReleasedAny\(\)(\|\|canvasReleasedAny\(\))?;/);
console.log('mem-tex-release: ok');
