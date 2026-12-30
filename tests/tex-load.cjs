#!/usr/bin/env node
// tex-load (P1b, Dec 1 2026, lib/town/islandTextures.ts, `&pb_tex=1`): the island's static pictures taken from the baked KTX2 atlases.
//  1. switch off (default) and the classic look: no request, no loader, bakedTexture null: today's path.
//  2. the committed runtime manifest (public/island/p/<sha16>.json) is well formed and lists every baked family's ids.
//  3. a whole comic build (Node, the prebuilt-image harness) with a fake manifest whose atlases are ready: the 18 families take the
//     baked texture and make NO canvas for it (canvas count drops by exactly the baked pictures), every chunk is bit-identical and
//     keeps its material fingerprint (= the pre-built island's chunk keys still match), the café gets its live chalkboard canvas.
//  4. one atlas failed: only that family draws (its canvas comes back), beacon `tex:fallback <family> atlas`.
//  5. a compressed texture's CPU copy is dropped after its upload (mem_tex) and a later request for that atlas draws instead (spent).
// usage: node tests/tex-load.cjs   (~1-2 min: three Node builds)
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
const crm=require(base+'/scripts/crMath.cjs');crm.install(Math);
let n=0;const ok=(name)=>{n++;console.log('ok   '+name);};
// ---- the committed runtime manifest
const PD=path.join(base,'public/island/p');
const NEW_FAMS=['job-labels','job-badge','coach-tag','fishing-sign','knockout','knockout-burst','vending','bean-face','sky','comic-fx','shirt-digits'];
const mfFile=fs.readdirSync(PD).filter(f=>/^[0-9a-f]{16}\.json$/.test(f)).find(f=>{try{return JSON.parse(fs.readFileSync(path.join(PD,f),'utf8')).format==='fi-island-textures';}catch{return false;}});
assert.ok(mfFile,'no committed fi-island-textures manifest in public/island/p');
const MAN=JSON.parse(fs.readFileSync(path.join(PD,mfFile),'utf8'));
{const crypto=require('node:crypto');assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(PD,mfFile))).digest('hex').slice(0,16)+'.json',mfFile,'manifest not content-addressed');
 for(const a of MAN.atlases){const b=fs.readFileSync(path.join(base,'public',a.file));assert.equal(b.length,a.bytes,a.file);
  // tex-more: raw-gz atlases (<sha16>.rgbz, gzip of the exact RGBA bytes) next to the KTX2 ones
  if(a.codec==='raw-gz'){assert.equal(crypto.createHash('sha256').update(b).digest('hex').slice(0,16)+'.rgbz',path.basename(a.file));assert.ok(b[0]===0x1f&&b[1]===0x8b,'gzip magic '+a.file);
   assert.equal(require('node:zlib').gunzipSync(b).length,a.w*a.h*4,'raw size '+a.file);assert.equal(a.set,2);continue;}
  assert.equal(crypto.createHash('sha256').update(b).digest('hex').slice(0,16)+'.ktx2',path.basename(a.file));
  assert.equal(b.slice(0,12).toString('latin1'),'«KTX 20»\r\n\u001a\n','KTX2 magic '+a.file);}
 const fams=Object.keys(MAN.families).sort();assert.equal(fams.length,17+NEW_FAMS.length,'17 family keys of the build (the handoff counts 18 baked families count parking floor + signs twice; + the split café) + tex-more\'s: '+fams);assert.equal(MAN.pictures,99+15);
 for(const f of NEW_FAMS){assert.ok(MAN.families[f],'tex-more family '+f);for(const id of MAN.families[f])assert.equal(MAN.atlases[MAN.map[id].a].set,2,'set 2: '+id);}
 // one GPU texture per atlas: every picture of a tex-more atlas samples it the same way (three keeps one WebGL texture per sampler setting
 // of a shared source; the CPU levels are released after the FIRST upload, so a second setting would upload empty levels)
 for(const [i,a] of MAN.atlases.entries()){if(a.set!==2)continue;const sig=new Set(Object.values(MAN.map).filter(p=>p.a===i).map(p=>['wrapS','wrapT','magFilter','minFilter','colorSpace','anisotropy','flipY','premultiplyAlpha'].map(k=>p.flags[k]).join('|')));assert.equal(sig.size,1,'one sampler setting per atlas: '+a.name+' '+[...sig]);}
 assert.equal(MAN.atlases.filter(a=>a.set!==2).length,19,'the 19 atlases of the build unchanged in number');assert.ok(MAN.map['tex:vending:atlas'].liveRect,'vending liveRect');
 assert.ok(!fams.includes('departure-boards'),'the live boards have no entry');assert.ok(MAN.map['tex:cafe:signs'].liveRect,'café liveRect');
 for(const f of ['public/basis/r169/basis_transcoder.js','public/basis/r169/basis_transcoder.wasm']){const a=fs.readFileSync(path.join(base,f)),b=fs.readFileSync(path.join(base,'node_modules/three/examples/jsm/libs/basis',path.basename(f)));assert.ok(a.equals(b),f+' = three r169');}
 ok(`committed manifest ${mfFile}: ${MAN.pictures} pictures, ${MAN.atlases.length} atlases (KTX2 + raw-gz) (${(MAN.bytes/1048576).toFixed(2)} MB), transcoder = three's`);}
const fakeRaw=a=>{const u=new Uint8Array(a.w*a.h*4);for(let i=0;i<u.length;i++)u[i]=(i*31+a.w)&255;return u;};
const fakeAtlas=(a)=>{const lv=[];let w=a.w,h=a.h;for(let i=0;i<3;i++){lv.push({data:new Uint8Array(Math.ceil(w/4)*Math.ceil(h/4)*16),width:w,height:h});w=Math.max(1,w>>1);h=Math.max(1,h>>1);}
 const t=new T.CompressedTexture(lv,a.w,a.h,T.RGBA_ASTC_4x4_Format,T.UnsignedByteType);t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=false;t.colorSpace=T.SRGBColorSpace;return t;};

(async()=>{
const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
/** One Node build (the prebuilt-image harness). `tex`: null = no injection; {fail:[atlas names]} = the fake ready manifest. */
async function world(search,tex){
 const cache=new Map(),storage=new Map(),gradient={addColorStop(){}};let seed=12345;
 const M=Object.create(Math);M.random=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
 const ctx=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??(()=>{})});
 const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
 const canvases=[];let imports=0;
 const context=vm.createContext({console,Math:M,Set,Map,WeakMap,WeakSet,Date,JSON,Promise,queueMicrotask,performance,structuredClone,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Int16Array,Int8Array,Array,Object,Number,String,Error,Symbol,URLSearchParams,
  window:{location:{search},addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false})},location:{search},CustomEvent:class{constructor(t,o){this.type=t;this.detail=o&&o.detail;}},Event:class{constructor(t){this.type=t;}},navigator:{userAgent:'node',maxTouchPoints:0,locks:{request:(_k,fn)=>Promise.resolve().then(fn)}},crypto:{randomUUID:()=>'id-'+M.random().toString(36).slice(2)},localStorage,
  document:{createElement:(k)=>{const c={width:0,height:0,getContext:()=>ctx};if(k==='canvas')canvases.push({c,stack:new Error().stack.split('\n').slice(2,6).join(' | ')});return c;}}});
 function load(name){
  let file=path.isAbsolute(name)?name:path.resolve(base,name);if(!fs.existsSync(file)||fs.statSync(file).isDirectory())for(const ext of ['.ts','.tsx','.js'])if(fs.existsSync(file+ext)){file+=ext;break;}
  if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
  const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,allowJs:true}}).outputText;
  const r=id=>id==='react'?{useSyncExternalStore:(_s,get)=>get(),useEffect(){},useState(){},useRef(){},createContext(){}}:id==='three'?T:id.includes('BufferGeometryUtils')?utils:id.includes('KTX2Loader')?(imports++,{}):id.startsWith('@/')?load(id.slice(2)):
   id.endsWith('.json')?JSON.parse(fs.readFileSync(path.resolve(path.dirname(file),id),'utf8')):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):req(id);
  vm.runInContext('(function(exports,module,require){'+code+'\n})',context,{filename:file})(mod.exports,mod,r);cache.set(file,mod.exports);return mod.exports;}
 Object.assign(context,{process:{env:{}},DecompressionStream,Blob,TextDecoder,TextEncoder,AbortController,setTimeout,clearTimeout,setImmediate,setInterval,clearInterval});
 const fetchCalls=[];context.fetch=async url=>{fetchCalls.push(url);return {ok:false,status:404};};
 const lb=load('lib/loadBeacon.ts'),steps=[],orig=lb.beacon;lb.beacon=(s,...r)=>{steps.push(s);return orig(s,...r);};
 const X=load('lib/town/islandTextures.ts');
 if(tex)X.__setIslandTexturesForTest(MAN,a=>tex.fail?.includes(a.name)?null:a.codec==='raw-gz'?fakeRaw(a):fakeAtlas(a),true,tex.on2);
 const worldMod=load('lib/town/world.ts');
 const scene=new T.Scene(),t0=Date.now(),gen=worldMod.buildTownSteps(scene);
 for(;;){const r=gen.next();if(r.done)break;if(r.value&&typeof r.value.then==='function')await r.value;else await new Promise(res=>setImmediate(res));}
 const chunks=[];scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('island-chunk-'))chunks.push(o);});chunks.sort((a,b)=>a.userData.mergeIndex-b.userData.mergeIndex);
 const PM=load('lib/town/prebuiltMeta.ts');const keys=PM.materialKeys(PM.chunkMaterialOrder(chunks));
 const compressed=new Set();scene.traverse(o=>{for(const m of [].concat(o.material||[]))for(const k of ['map','emissiveMap'])if(m[k]&&m[k].isCompressedTexture)compressed.add(m[k]);});
 return {chunks,keys:chunks.map(c=>PM.chunkKeyOf(c,{order:PM.chunkMaterialOrder(chunks),keys})),canvases,steps,fetchCalls,imports,state:X.islandTexturesState(),compressed,scene,ms:Date.now()-t0,X,load};
}
// 1. switch off / classic: nothing changes, nothing is requested
const A=await world('?look=comic&pb_all=0',null);/* P6 flip (09823a813, PREBUILT_DEFAULT_ON=true): desktop now takes the pre-built path (pb_tex / pb_snap default ON there); &pb_all=0 = the pre-flip rules this case pins */
assert.equal(A.fetchCalls.length,0,'switch off: no request');assert.equal(A.imports,0,'switch off: no KTX2Loader');assert.equal(A.state.on,false);assert.equal(A.compressed.size,0);
assert.ok(!A.steps.some(s=>s.startsWith('tex:')),'switch off: no tex beacon');
ok(`switch off: today's path (${A.chunks.length} chunks, ${A.canvases.length} canvases, no request / loader / tex beacon; ${A.ms} ms)`);
{const C=await world('?look=classic&pb_tex=1',null);assert.equal(C.state.on,false,'classic look: off');assert.equal(C.compressed.size,0);assert.equal(C.fetchCalls.length,0);ok('classic look with pb_tex=1: off (the bake is the comic island)');}
// 3. switch on, every atlas ready
const B=await world('?look=comic&pb_tex=1&pb_texdark=1',{});// pb_texdark: also the 4 families shipped dark (section 6)
assert.equal(B.state.on,true);assert.deepEqual(B.state.fallbacks,{},'no fallback: '+JSON.stringify(B.state.missed));
assert.equal(B.chunks.length,A.chunks.length,'chunk count');
for(let i=0;i<A.chunks.length;i++){const a=A.chunks[i].geometry,b=B.chunks[i].geometry;assert.deepEqual(Object.keys(b.attributes).sort(),Object.keys(a.attributes).sort());
 for(const k in a.attributes){const x=a.attributes[k].array,y=b.attributes[k].array;assert.ok(Buffer.from(x.buffer,x.byteOffset,x.byteLength).equals(Buffer.from(y.buffer,y.byteOffset,y.byteLength)),'chunk '+i+' '+k);}
 assert.equal(B.keys[i],A.keys[i],'chunk key '+i+' (material fingerprint)');}
ok(`switch on: ${B.chunks.length} chunks bit-identical, every chunk key (material fingerprint) unchanged: the pre-built island's keys still match`);
// Dec 30 2026: the owner had these two boards taken away; their pictures stay in the shared sheets until the sheets are baked again
const RETIRED=['tex:sign:beach-soccer-play-barefoot', 'tex:sign:kick-in-or-throw-in-your-choice'];for(const id of RETIRED)assert.ok(MAN.map[id]&&!B.canvases.some(c=>String(c).includes(id)),id+': still on the sheets, drawn by nobody');
const ids=new Set(Object.keys(MAN.map).filter(id=>MAN.atlases[MAN.map[id].a].set!==2&&!RETIRED.includes(id)));assert.equal(B.state.used,ids.size,'every baked picture of the build taken once: '+B.state.used+' / '+ids.size);
// canvases: the baked families make none (the café keeps its 512x384 chalkboard canvas instead of the atlas canvas)
const famOf=s=>/world\.ts:\d+:\d+\)? \| .*sign|drawSignPlate/.test(s)?'sign':null;void famOf;
const BAKED=97,/* 99 less the two retired boards */drop=A.canvases.length-B.canvases.length;
console.log(`     canvases at build: off ${A.canvases.length}, on ${B.canvases.length} (-${drop}); compressed textures bound ${B.compressed.size}`);
assert.equal(drop,BAKED-1,'canvases: the 97 baked pictures make none; the café adds back its small chalkboard canvas (96 fewer)');
const rest=B.canvases.map(c=>c.stack).filter(s=>/drawSignPlate|drawArcadeHalo|paintRipples|parkingFloorTexture|parkingSignTexture|drawKitShopLettering|drawMuseumLettering|drawPlazaFlagAtlas|drawComicAtlas|stationAtlas|drawArt|trainWraps\.ts/.test(s));
assert.deepEqual(rest,[],'a baked family still made a canvas');
ok('switch on: no canvas for any baked family (96 fewer at build; the café keeps only its 512x384 chalkboard)');
// the café split: baked static art + the live board quad (ownDraw, not merged)
{let board=null,signs=null;B.scene.traverse(o=>{if(o.name==='half-time-cafe-board')board=o;if(o.name==='half-time-cafe-signs')signs=o;});
 assert.ok(board&&board.userData.ownDraw,'café board quad');assert.ok(!board.material.map.isCompressedTexture&&board.material.map.image.width===512&&board.material.map.image.height===384,'live board canvas 512x384');
 ok('café SPLIT: the static art from the atlas, the chalkboard a live 512x384 canvas on its own quad (ownDraw: the chunks are untouched)');}
// sign plates: offset / repeat into the atlas, flipY false; ripple keeps its data colour space and 44x repeat
{const t=[...B.compressed];const plate=t.find(x=>x.userData.texId==='tex:sign:community-park'),rip=t.find(x=>x.userData.texId==='tex:ripple:sea');
 const p=MAN.map['tex:sign:community-park'];assert.ok(plate&&!plate.flipY);assert.ok(Math.abs(plate.offset.x-p.uv[0])<1e-9&&Math.abs(plate.repeat.y-(p.uv[3]-p.uv[1]))<1e-9,'plate rect');
 assert.ok(rip&&rip.colorSpace===T.NoColorSpace&&rip.repeat.x===44&&rip.wrapS===T.RepeatWrapping,'ripple flags');
 const wraps=t.find(x=>x.userData.texId==='tex:train-wraps:atlas');assert.ok(wraps&&wraps.anisotropy===4&&wraps.colorSpace===T.SRGBColorSpace);
 const srcs=new Set(t.map(x=>x.source));assert.equal(srcs.size,MAN.atlases.filter(a=>a.set!==2).length,'one source (one GPU upload) per atlas: '+srcs.size);
 ok(`bindings: ${t.length} compressed textures over ${srcs.size} sources (one upload per atlas); plates sample their rect (offset / repeat), flipY false; ripple data / 44x repeat`);}
// 4. one atlas failed: that family draws, the rest stay baked
const F=await world('?look=comic&pb_tex=1',{fail:['atlas-park-comic-park']});
assert.deepEqual(F.state.fallbacks,{'comic-park':'atlas'});assert.ok(F.steps.includes('tex:fallback comic-park atlas'),'beacon');assert.equal(F.canvases.length,B.canvases.length+1,'park draws its canvas again');
for(let i=0;i<A.chunks.length;i++)assert.equal(F.keys[i],A.keys[i]);
ok('a failed atlas: only that family draws (one canvas back), beacon "tex:fallback comic-park atlas", chunk keys unchanged');
// 5. CPU copy released after upload -> spent
{const X=B.X,RA=B.load('lib/graphics/releaseAfterUpload.ts');const t=X.bakedTexture('tex:museum:lettering');assert.ok(t);
 t.onUpdate(t);assert.equal(t.mipmaps[0].data.byteLength,0,'levels emptied');assert.ok(RA.isTextureReleased(t));
 assert.equal(X.bakedTexture('tex:museum:lettering'),null,'spent atlas: draw instead');assert.equal(X.islandTexturesState().fallbacks.museum,'spent');
 ok('after its upload a baked atlas drops its CPU levels (mem_tex); a later request for it draws (spent), never a blank texture');}
// 6. tex-more: the pictures made outside the build (Town / runtime modules), through the game's own entry points in the same page
/** Calls the makers the way Town does; returns the canvases made by them, the textures they bound and the beacon steps after. */
function extras(W){const L=W.load,c0=W.canvases.length,s0=W.steps.length,out={};
 out.face=L('lib/graphics/beanSkin.ts').beanFaceAtlas();out.digits=L('lib/graphics/shirtNumbers.ts').shirtDigitAtlas();out.fx=L('lib/graphics/comicFx.ts').fxAtlas();
 out.sky=L('lib/graphics/comicSky.ts').createComicSky(new T.Color(),new T.Vector3(0,1,0)).mesh.material.uniforms.uAtlas.value;
 const g=new T.Group();L('lib/town/jobs/jobBadges.ts').createJobBadges(g,[]);out.badge=g.children[0].material.map;
 const k=L('lib/graphics/knockoutCountdown.ts').createKnockoutCountdown(new T.Group());out.knock=[];k.root.traverse(o=>{if(o.isSprite)out.knock.push(o.material.map);});
 out.vend=null;{const sc=new T.Scene();L('lib/graphics/vendingMachines.ts').createVendingMachines(sc,{coins:()=>42});sc.traverse(o=>{if(o.isMesh&&/^vending-/.test(o.name)&&o.material.map)out.vend=o.material;});}
 out.labels=L('lib/town/texSource.ts').bakedTex('tex:job-labels:atlas');out.coach=L('lib/town/texSource.ts').bakedNth('coach-tag',0,512,160);out.fish=L('lib/town/texSource.ts').bakedTex('tex:fishing-sign:rosa');
 return {...out,canvases:W.canvases.slice(c0).map(x=>x.c.width+'x'+x.c.height),steps:W.steps.slice(s0),state:W.X.islandTexturesState()};}
{const E=extras(B);
 for(const [k,t] of Object.entries({face:E.face,digits:E.digits,fx:E.fx,sky:E.sky}))assert.ok(t&&t.isDataTexture&&t.image.data&&t.image.data[1]===((31+t.image.width)&255)&&t.flipY===false,'raw picture from the download: '+k);
 assert.equal(E.face.image.width,1120);assert.ok(E.face.generateMipmaps&&E.face.colorSpace===T.NoColorSpace,'face flags as today');assert.ok(E.fx.generateMipmaps&&E.fx.anisotropy===2&&E.fx.colorSpace===T.NoColorSpace,'fx flags');
 assert.ok(E.badge&&E.badge.isCompressedTexture&&E.badge.userData.texId==='tex:job-badge:pin','badge baked');assert.equal(E.knock.length,2);assert.ok(E.knock.every(t=>t.isCompressedTexture),'knockout label + burst baked');
 assert.ok(E.labels&&E.coach&&E.fish,'job labels / coach tag / fishing sign baked');
 assert.ok(E.vend&&E.vend.map.isCompressedTexture&&E.vend.customProgramCacheKey().startsWith('vending-printed-face-v1-coin|'),'vending: baked art + live coin sampler');
 // the canvases made: only the vending coin readout (116x105: 112x101 + 2 px pad); none for the baked families
 assert.deepEqual(E.canvases.filter(c=>c!=='116x105'),[],'tex-more families made a canvas: '+E.canvases);
 assert.deepEqual(Object.keys(E.state.fallbacks).filter(f=>NEW_FAMS.includes(f)),[],'no tex-more fallback '+JSON.stringify(E.state.missed));
 ok(`tex-more switch on: bean face / digits / FX / sky from the lossless download, badge / knockout / labels / coach / fishing / vending art baked; canvases made: ${E.canvases.join(' ')||'none'} (the vending coin readout only)`);}
{const E2=extras(A);assert.ok(E2.canvases.length>=8,'switch off draws them: '+E2.canvases);assert.ok(!E2.badge.isCompressedTexture&&!E2.vend.map.isCompressedTexture&&E2.vend.customProgramCacheKey().startsWith('vending-printed-face-v1|'),'switch off: today');
 ok(`switch off: they draw as today (${E2.canvases.length} canvases: ${[...new Set(E2.canvases)].join(' ')})`);}
// &pb_tex2=0: the build's 97 stay baked, this job's families draw, and their atlases are not fetched / not counted
{const P=await world('?look=comic&pb_tex=1&pb_tex2=0',{on2:false});const E=extras(P);assert.equal(P.state.used,97);assert.ok(!E.badge.isCompressedTexture,'pb_tex2=0: badge drawn');assert.ok(E.face.image.data?.[1]!==((31+1120)&255),'pb_tex2=0: face drawn');
 assert.ok(E.canvases.length>=8,'pb_tex2=0: tex-more families draw');assert.deepEqual(E.state.fallbacks,{},'pb_tex2=0 is not a fallback (no beacon)');assert.ok(!E.steps.some(s=>s.startsWith('tex:fallback')));
 ok(`&pb_tex2=0: the build's 97 pictures stay baked, the tex-more families draw (${E.canvases.length} canvases), no fallback beacon`);}
// default: the 4 lossless families are shipped DARK (the title warm-up makes them before any download lands): drawn, not fetched, no beacon
{const D=await world('?look=comic&pb_tex=1',{});const E=extras(D);
 {const X=D.X;X.__setIslandTexturesForTest(null);assert.equal(X.bakedPixels('tex:bean-face:atlas'),null);assert.deepEqual(X.islandTexturesState().fallbacks,{},'dark + no manifest yet: no late beacon');X.__setIslandTexturesForTest(MAN,a=>a.codec==='raw-gz'?fakeRaw(a):fakeAtlas(a));}
 assert.deepEqual(MAN.atlases.filter(a=>a.dark).map(a=>a.name).sort(),['atlas-extra-bean-face','atlas-extra-comic-fx','atlas-extra-shirt-digits','atlas-extra-sky'],'dark atlases');
 assert.equal(E.canvases.filter(c=>c==='1120x640').length,4,'face drawn (dark)');assert.ok(E.badge.isCompressedTexture&&E.vend.map.isCompressedTexture,'the 11 canvas pictures stay baked');
 assert.ok(!E.steps.some(s=>s.startsWith('tex:fallback')),'dark is not a fallback: '+E.steps);
 ok(`default: bean face / sky / FX / digits dark (drawn as before, ${E.canvases.length} canvases incl. the 4 face layers), the 11 canvas pictures baked, no fallback beacon`);}
// one tex-more atlas failed: only that family draws, beacon
{const P=await world('?look=comic&pb_tex=1&pb_texdark=1',{fail:['atlas-extra-bean-face']});const E=extras(P);assert.ok(!E.face.image.data||E.face.image.width!==1120||E.face.image.data[1]!==((31+1120)&255),'bean face drawn');
 assert.equal(E.canvases.filter(c=>c==='1120x640').length,4,'the 4 face layer canvases come back');assert.ok(E.steps.includes('tex:fallback bean-face atlas'),'beacon '+E.steps);assert.ok(E.badge.isCompressedTexture,'others stay baked');
 ok('a failed tex-more atlas (bean face): only it draws (its 4 layer canvases), beacon "tex:fallback bean-face atlas"');}
console.log(`${n} checks passed`);
})().catch(e=>{console.error(e);process.exit(1);});
