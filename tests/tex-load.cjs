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
const mfFile=fs.readdirSync(PD).filter(f=>/^[0-9a-f]{16}\.json$/.test(f)).find(f=>{try{return JSON.parse(fs.readFileSync(path.join(PD,f),'utf8')).format==='fi-island-textures';}catch{return false;}});
assert.ok(mfFile,'no committed fi-island-textures manifest in public/island/p');
const MAN=JSON.parse(fs.readFileSync(path.join(PD,mfFile),'utf8'));
{const crypto=require('node:crypto');assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(PD,mfFile))).digest('hex').slice(0,16)+'.json',mfFile,'manifest not content-addressed');
 for(const a of MAN.atlases){const b=fs.readFileSync(path.join(base,'public',a.file));assert.equal(b.length,a.bytes,a.file);assert.equal(crypto.createHash('sha256').update(b).digest('hex').slice(0,16)+'.ktx2',path.basename(a.file));
  assert.equal(b.slice(0,12).toString('latin1'),'«KTX 20»\r\n\u001a\n','KTX2 magic '+a.file);}
 const fams=Object.keys(MAN.families).sort();assert.equal(fams.length,17,'17 family keys (the handoff counts 18 baked families count parking floor + signs twice; + the split café): '+fams);assert.equal(MAN.pictures,99);
 assert.ok(!fams.includes('departure-boards'),'the live boards have no entry');assert.ok(MAN.map['tex:cafe:signs'].liveRect,'café liveRect');
 for(const f of ['public/basis/r169/basis_transcoder.js','public/basis/r169/basis_transcoder.wasm']){const a=fs.readFileSync(path.join(base,f)),b=fs.readFileSync(path.join(base,'node_modules/three/examples/jsm/libs/basis',path.basename(f)));assert.ok(a.equals(b),f+' = three r169');}
 ok(`committed manifest ${mfFile}: ${MAN.pictures} pictures, ${MAN.atlases.length} KTX2 atlases (${(MAN.bytes/1048576).toFixed(2)} MB), transcoder = three's`);}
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
 Object.assign(context,{DecompressionStream,Blob,TextDecoder,TextEncoder,AbortController,setTimeout,clearTimeout,setImmediate,setInterval,clearInterval});
 const fetchCalls=[];context.fetch=async url=>{fetchCalls.push(url);return {ok:false,status:404};};
 const lb=load('lib/loadBeacon.ts'),steps=[],orig=lb.beacon;lb.beacon=(s,...r)=>{steps.push(s);return orig(s,...r);};
 const X=load('lib/town/islandTextures.ts');
 if(tex)X.__setIslandTexturesForTest(MAN,a=>tex.fail?.includes(a.name)?null:fakeAtlas(a),true);
 const worldMod=load('lib/town/world.ts');
 const scene=new T.Scene(),t0=Date.now(),gen=worldMod.buildTownSteps(scene);
 for(;;){const r=gen.next();if(r.done)break;if(r.value&&typeof r.value.then==='function')await r.value;else await new Promise(res=>setImmediate(res));}
 const chunks=[];scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('island-chunk-'))chunks.push(o);});chunks.sort((a,b)=>a.userData.mergeIndex-b.userData.mergeIndex);
 const PM=load('lib/town/prebuiltMeta.ts');const keys=PM.materialKeys(PM.chunkMaterialOrder(chunks));
 const compressed=new Set();scene.traverse(o=>{for(const m of [].concat(o.material||[]))for(const k of ['map','emissiveMap'])if(m[k]&&m[k].isCompressedTexture)compressed.add(m[k]);});
 return {chunks,keys:chunks.map(c=>PM.chunkKeyOf(c,{order:PM.chunkMaterialOrder(chunks),keys})),canvases,steps,fetchCalls,imports,state:X.islandTexturesState(),compressed,scene,ms:Date.now()-t0,X,load};
}
// 1. switch off / classic: nothing changes, nothing is requested
const A=await world('?look=comic',null);
assert.equal(A.fetchCalls.length,0,'switch off: no request');assert.equal(A.imports,0,'switch off: no KTX2Loader');assert.equal(A.state.on,false);assert.equal(A.compressed.size,0);
assert.ok(!A.steps.some(s=>s.startsWith('tex:')),'switch off: no tex beacon');
ok(`switch off: today's path (${A.chunks.length} chunks, ${A.canvases.length} canvases, no request / loader / tex beacon; ${A.ms} ms)`);
{const C=await world('?look=classic&pb_tex=1',null);assert.equal(C.state.on,false,'classic look: off');assert.equal(C.compressed.size,0);assert.equal(C.fetchCalls.length,0);ok('classic look with pb_tex=1: off (the bake is the comic island)');}
// 3. switch on, every atlas ready
const B=await world('?look=comic&pb_tex=1',{});
assert.equal(B.state.on,true);assert.deepEqual(B.state.fallbacks,{},'no fallback: '+JSON.stringify(B.state.missed));
assert.equal(B.chunks.length,A.chunks.length,'chunk count');
for(let i=0;i<A.chunks.length;i++){const a=A.chunks[i].geometry,b=B.chunks[i].geometry;assert.deepEqual(Object.keys(b.attributes).sort(),Object.keys(a.attributes).sort());
 for(const k in a.attributes){const x=a.attributes[k].array,y=b.attributes[k].array;assert.ok(Buffer.from(x.buffer,x.byteOffset,x.byteLength).equals(Buffer.from(y.buffer,y.byteOffset,y.byteLength)),'chunk '+i+' '+k);}
 assert.equal(B.keys[i],A.keys[i],'chunk key '+i+' (material fingerprint)');}
ok(`switch on: ${B.chunks.length} chunks bit-identical, every chunk key (material fingerprint) unchanged: the pre-built island's keys still match`);
const ids=new Set(Object.keys(MAN.map));assert.equal(B.state.used,ids.size,'every baked picture taken once: '+B.state.used+' / '+ids.size);
// canvases: the baked families make none (the café keeps its 512x384 chalkboard canvas instead of the atlas canvas)
const famOf=s=>/world\.ts:\d+:\d+\)? \| .*sign|drawSignPlate/.test(s)?'sign':null;void famOf;
const BAKED=99,drop=A.canvases.length-B.canvases.length;
console.log(`     canvases at build: off ${A.canvases.length}, on ${B.canvases.length} (-${drop}); compressed textures bound ${B.compressed.size}`);
assert.equal(drop,BAKED-1,'canvases: the 99 baked pictures make none; the café adds back its small chalkboard canvas (98 fewer)');
const rest=B.canvases.map(c=>c.stack).filter(s=>/drawSignPlate|drawArcadeHalo|paintRipples|parkingFloorTexture|parkingSignTexture|drawKitShopLettering|drawMuseumLettering|drawPlazaFlagAtlas|drawComicAtlas|stationAtlas|drawArt|trainWraps\.ts/.test(s));
assert.deepEqual(rest,[],'a baked family still made a canvas');
ok('switch on: no canvas for any baked family (98 fewer at build; the café keeps only its 512x384 chalkboard)');
// the café split: baked static art + the live board quad (ownDraw, not merged)
{let board=null,signs=null;B.scene.traverse(o=>{if(o.name==='half-time-cafe-board')board=o;if(o.name==='half-time-cafe-signs')signs=o;});
 assert.ok(board&&board.userData.ownDraw,'café board quad');assert.ok(!board.material.map.isCompressedTexture&&board.material.map.image.width===512&&board.material.map.image.height===384,'live board canvas 512x384');
 ok('café SPLIT: the static art from the atlas, the chalkboard a live 512x384 canvas on its own quad (ownDraw: the chunks are untouched)');}
// sign plates: offset / repeat into the atlas, flipY false; ripple keeps its data colour space and 44x repeat
{const t=[...B.compressed];const plate=t.find(x=>x.userData.texId==='tex:sign:community-park'),rip=t.find(x=>x.userData.texId==='tex:ripple:sea');
 const p=MAN.map['tex:sign:community-park'];assert.ok(plate&&!plate.flipY);assert.ok(Math.abs(plate.offset.x-p.uv[0])<1e-9&&Math.abs(plate.repeat.y-(p.uv[3]-p.uv[1]))<1e-9,'plate rect');
 assert.ok(rip&&rip.colorSpace===T.NoColorSpace&&rip.repeat.x===44&&rip.wrapS===T.RepeatWrapping,'ripple flags');
 const wraps=t.find(x=>x.userData.texId==='tex:train-wraps:atlas');assert.ok(wraps&&wraps.anisotropy===4&&wraps.colorSpace===T.SRGBColorSpace);
 const srcs=new Set(t.map(x=>x.source));assert.equal(srcs.size,MAN.atlases.length,'one source (one GPU upload) per atlas: '+srcs.size);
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
console.log(`${n} checks passed`);
})().catch(e=>{console.error(e);process.exit(1);});
