#!/usr/bin/env node
// Prebuilt island SPIKE (Nov 30 2026): bakes the island's FINAL merged chunk geometries (lib/town/world.ts chunk-merge, comic look,
// default switches) in Node with the same vm loader the tests use (tests/mem-direct-merge.cjs), so a phone can fetch them instead
// of merging them itself (?prebuilt=1, lib/town/prebuiltIsland.ts).
// Output: public/island/<bakeId>/packs/ = manifest5.json + world-index5.json (and the same island for pages of before: island-lists.cjs); made from p<k>-<sha>.bin (gzipped streaming packs, bake-island-packs.cjs) + gameplay /
// chunks-meta (.json.gz, bake-island-data.cjs); public/island/current.json last. No raw bins. In `npm run build`: bake-island-build.cjs.
// usage: node --expose-gc scripts/bake-island.cjs [--look=comic] [--mem]   (--mem: retained-memory table per load beacon)
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib'),crypto=require('node:crypto'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
const args=process.argv.slice(2),look=(args.find(a=>a.startsWith('--look='))||'--look=comic').slice(7),memTable=args.includes('--mem');
const SPAWN={x:103,z:-20},BIN_TARGET=8*1048576;
(async()=>{
const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
const t0=Date.now();
const cache=new Map(),storage=new Map(),gradient={addColorStop(){}};let seed=12345;
const M=Object.create(Math);M.random=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
const measured=new Map();// BAKE_TRACE_MEASURE=1: who calls measureText during the build
const ctx=new Proxy({measureText(t){if(process.env.BAKE_TRACE_MEASURE){const st=(new Error().stack||'').split('\n').slice(2,4).map(l=>l.trim()).join(' < ');measured.set(st,(measured.get(st)||0)+1);}return {width:t.length*20};},createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??(()=>{})});
const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
// stadium2-land (Dec 10 2026, L1 / MEMORY-RULES R8): FI_STADIUM2=1 bakes the lag_stadium2 (west extension) island as its OWN bake:
// id '<look>s2-<hash>' (never matches the default's '<look>-' cleanup), pointer current-s2.json (current.json is not touched), packs in the
// shared content-addressed /island/p/ store, so every tile that did not change is the default's own file (0 new bytes) and only the
// west tiles are new. FI_BAKE_ROOT moves the whole thing elsewhere (measurements).
// FI_SHORE=1 (Dec 30 2026, ?shore=1): with FI_STADIUM2=1, the island with the raised town, the south cove and the west cliffs as a THIRD bake, after the stadium's:
// id '<look>s2up-<hash>', named in the same pointer (current-s2.json) under '<look>@up'; packs in the shared store; the two other bakes are not touched.
const SHORE=process.env.FI_SHORE==='1',S2BAKE=SHORE||process.env.FI_STADIUM2==='1',S2TAG=S2BAKE?SHORE?'s2up':'s2':'',SLOT=SHORE?look+'@up':look;
// stadium-land-b (Dec 10 2026): the switch-on bake runs in a filesystem jail: it can never delete / rename / change the default bake (scripts/bake-s2-jail.cjs)
if(S2BAKE)require('./bake-s2-jail.cjs').install(path.join(base,'public/island'),look);
const search='?look='+look+(S2BAKE?'&lag_stadium2=1':'')+(SHORE?'&shore=1':'');
const context=vm.createContext({atob,console,Math:M,Set,Map,WeakMap,Date,JSON,Promise,queueMicrotask,performance,structuredClone,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Int16Array,Int8Array,Array,Object,Number,String,Error,Symbol,URLSearchParams,
  window:{location:{search},addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false})},CustomEvent:class{constructor(t,o){this.type=t;this.detail=o&&o.detail;}},Event:class{constructor(t){this.type=t;}},navigator:{locks:{request:(_k,fn)=>Promise.resolve().then(fn)}},crypto:{randomUUID:()=>'id-'+M.random().toString(36).slice(2)},localStorage,document:{createElement:()=>({width:0,height:0,getContext:()=>ctx})}});
// --phone: what a phone's build sees (coarse pointer, DPR 3, 393x852): the bake must match the device that loads it.
if(args.includes('--phone')){Object.assign(context.window,{matchMedia:q=>({matches:/coarse/.test(q)&&!/fine/.test(q),addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}),devicePixelRatio:3,innerWidth:393,innerHeight:852});context.navigator.userAgent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)';context.navigator.maxTouchPoints=5;}
if(process.env.BAKE_PROBE)process.on('exit',()=>{});
context.__fiBakeKeepStray=true;/* SEO-REL-21: record the uncut island (islandPacksThree.ts strayCutMerged; the cut runs at load) */
let s2Pending=S2BAKE;
function load(name){
 if(s2Pending){s2Pending=false;context.__fiStadium2Land=load('lib/town/stadium2Land.ts');if(SHORE)(context.__fiBakeNoPlants=process.env.FI_SHORE==='1',require('./shore-hand.cjs')(load,search));load('lib/town/stadium2Lazy.ts').setStadium2Mod(load('lib/town/stadium2/mount.ts'));/* stadium-join: the packs world gets S1's cut too (same as bake-island-data.cjs) */}
 let file=path.isAbsolute(name)?name:path.resolve(base,name);if(!fs.existsSync(file)||fs.statSync(file).isDirectory())for(const ext of ['.ts','.tsx','.js'])if(fs.existsSync(file+ext)){file+=ext;break;}
 if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,allowJs:true}}).outputText;
 const r=id=>id==='react'?{useSyncExternalStore:(_s,get)=>get(),useEffect(){},useState(){},useRef(){},createContext(){}}:id==='three'?T:id.includes('BufferGeometryUtils')?utils:id.startsWith('@/')?load(id.slice(2)):
  id.endsWith('.json')?JSON.parse(fs.readFileSync(path.resolve(path.dirname(file),id),'utf8')):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):req(id);
 vm.runInContext('(function(exports,module,require){'+code+'\n})',context)(mod.exports,mod,r);cache.set(file,mod.exports);return mod.exports;}
// retained memory per beacon (gc first): what a phone holds at each stage of the builders
const marks=[];
const lb=load('lib/loadBeacon.ts'),orig=lb.beacon;lb.beacon=(step,...rest)=>{if(memTable){global.gc&&global.gc();const m=process.memoryUsage();marks.push([step,Date.now()-t0,m.heapUsed,m.arrayBuffers]);}return orig(step,...rest);};
// typed-array allocation count (three's BufferAttribute is constructed from typed arrays made in this realm or three's)
if(process.env.BAKE_COUNT_MATH){const fns=['sin','cos','tan','exp','log','pow','atan2','atan','asin','acos','cbrt','log2','log10','expm1','log1p','sinh','cosh','tanh','hypot','asinh','acosh','atanh'];const cnt={};for(const f of fns){const o=Math[f];cnt[f]=0;Math[f]=function(){cnt[f]++;return o.apply(null,arguments);};M[f]=Math[f];}process.on('exit',()=>console.log('math calls',JSON.stringify(cnt)));}
// Chrome's Math (correctly rounded sin / cos / tan / exp / log / atan / atan2 / asin / acos / cbrt / pow): the builders and three.js use this
// realm's Math (the sandbox's Math inherits from it), so Node builds the bytes Chrome builds (scripts/crMath.cjs; --native-math = Node's own).
const crMath=require('./crMath.cjs');const uninstallMath=args.includes('--native-math')?()=>{}:crMath.install(Math);
if(process.env.BAKE_COUNT_MATH){const ex={};const op=Math.pow;Math.pow=(a,b)=>{const k=Number.isInteger(b)?'int'+b:'frac '+(new Error().stack||'').split('\n')[2].trim().replace(/\(.*\//,'(');ex[k]=(ex[k]||0)+1;return op(a,b);};process.on('exit',()=>console.log('pow exponents',JSON.stringify(ex)));}
let W;const scene=new T.Scene();const world=load('lib/town/world.ts');const tb=Date.now();W=world.buildTown(scene);const buildMs=Date.now()-tb;uninstallMath();if(crMath.stats.ambiguous||crMath.stats.big)console.warn(`crMath: ${crMath.stats.ambiguous} ambiguous, ${crMath.stats.big} huge-argument calls fell back to Node's Math`);
if(process.env.BAKE_PROBE){const c=[];scene.traverse(o=>{if(o.isMesh&&o.userData.mergeIndex===+process.env.BAKE_PROBE)c.push(o);});console.log('probe',c.map(o=>o.name+' '+o.geometry.attributes.position.count));process.exit(0);}
// --digest=<file>: per-chunk digest only (scripts/pbexact-digest.cjs; compared with Chrome's by scripts/pbexact-dump.cjs / tests/prebuilt-exact.cjs), no bins.
for(const [k,v] of measured)console.log('measureText',v,k);
const digestArg=args.find(a=>a.startsWith('--digest='));if(digestArg){/* What a page shows: the bake keeps the stray bunting over the landing ramp (above: __fiBakeKeepStray) and every page folds it at load,
 a device build too (islandPacksThree.ts strayCutMerged). Fold it here as well, or the chunk that holds it differs from Chrome's in its index (Dec 22 2026: #593). */
 context.__fiBakeKeepStray=false;const cut=load('lib/town/islandPacksThree.ts').strayCutMerged;scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('island-chunk-'))cut(o.geometry);});
 const d=require('./pbexact-digest.cjs').digestScene(scene);fs.writeFileSync(digestArg.slice(9),JSON.stringify(d));const raw=args.find(a=>a.startsWith('--raw='));if(raw)fs.writeFileSync(digestArg.slice(9)+'.raw.json',JSON.stringify(require('./pbexact-digest.cjs').rawSlices(scene,raw.slice(6).split(','))));const det=args.find(a=>a.startsWith('--detail='));if(det)fs.writeFileSync(digestArg.slice(9)+'.detail.json',JSON.stringify(require('./pbexact-digest.cjs').pieceDetail(scene,det.slice(9).split(',').map(Number))));console.log(`digest ${d.length} chunks -> ${digestArg.slice(9)} (build ${(buildMs/1000).toFixed(1)} s)`);process.exit(0);}
const chunks=[];scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('island-chunk-')&&(!SHORE||o.userData.mergeIndex!==undefined)/* the cove, the cliffs and their palms are made on the page, as with ?cove=1 */)chunks.push(o);});
chunks.sort((a,b)=>a.userData.mergeIndex-b.userData.mergeIndex);
const missing=[];const seen=new Set(chunks.map(c=>c.userData.mergeIndex));const maxI=Math.max(...seen);for(let i=0;i<=maxI;i++)if(!seen.has(i))missing.push(i);
// layout
const kindOf=a=>a.isFloat16BufferAttribute?'f16':({Float32Array:'f32',Uint16Array:'u16',Uint32Array:'u32',Int16Array:'i16',Uint8Array:'u8',Int8Array:'i8',Int32Array:'i32'})[a.array.constructor.name];
const items=chunks.map(m=>{const g=m.geometry,c=g.boundingSphere.center,key=m.name.slice('island-chunk-'.length).replace(m.material.uuid+':','');
 if(g.morphAttributes&&Object.keys(g.morphAttributes).length)throw new Error(m.name+' has morph attributes');
 for(const k in g.attributes){if(g.attributes[k].isInterleavedBufferAttribute)throw new Error(m.name+' interleaved '+k);}
 return {m,g,dist:Math.hypot(c.x-SPAWN.x,c.z-SPAWN.z),tag:key};});
// ---- write: streaming packs (scripts/bake-island-packs.cjs) straight from the chunk meshes (no raw bins), then the gameplay data +
// chunk metadata (scripts/bake-island-data.cjs, a second deterministic build in its own sandbox; checked chunk by chunk against this one)
const P=require('./bake-island-packs.cjs'),attrBytes={};let raw=0;const hash=crypto.createHash('sha1');
const sec=(a,name)=>{const bytes=new Uint8Array(a.array.buffer,a.array.byteOffset,a.array.byteLength);hash.update(bytes);attrBytes[name]=(attrBytes[name]||0)+bytes.length;raw+=bytes.length;return {t:kindOf(a),bytes,length:a.array.length};};
const chunksIn=items.map(({m,g,tag})=>{const attributes={};for(const k in g.attributes){const a=g.attributes[k];attributes[k]={...sec(a,k),itemSize:a.itemSize,normalized:!!a.normalized};}
 const bb=new T.Box3().setFromBufferAttribute(g.attributes.position);
 return {key:String(m.userData.mergeIndex),count:g.attributes.position.count,attributes,index:g.index?sec(g.index,'index'):null,
  draw:g.drawRange.start||g.drawRange.count!==Infinity?[g.drawRange.start,g.drawRange.count]:undefined,groups:g.groups.length?g.groups:undefined,
  sphere:[...g.boundingSphere.center.toArray(),g.boundingSphere.radius],box:[...bb.min.toArray(),...bb.max.toArray()],meta:{i:m.userData.mergeIndex,tag,mat:m.material.name||m.material.type,cast:m.castShadow}};});
hash.update('pack-v2-q1');// pb-size: the pack codec is part of the bake identity
// packs-stable (Dec 1 2026): stable keys + content-defined grouping + content-addressed files (scripts/bake-island-stable.cjs); FI_PACK_STABLE=0 = old
const stableOn=process.env.FI_PACK_STABLE!=='0';if(stableOn)hash.update('stable-v3');if(stableOn&&(process.env.FI_PACK_V||'4')==='4')hash.update('pack-v4');hash.update('gzip-'+require('./island-gzip.cjs').GZIP_ISLAND);// the packs as the page gets them (scripts/island-pack-v4.cjs)
const areasOn=stableOn&&(process.env.FI_PACK_LAYOUT||'areas')==='areas';if(areasOn)hash.update('areas-v1');// area-packs: packs by 100 m tile (scripts/island-area-plan.cjs); FI_PACK_LAYOUT=rings = before
const bakeId=look+S2TAG+'-'+hash.digest('hex').slice(0,10),root=S2BAKE&&process.env.FI_BAKE_ROOT?path.resolve(base,process.env.FI_BAKE_ROOT):path.join(base,'public/island'),dir=path.join(root,bakeId),out=path.join(dir,'packs');
fs.rmSync(path.join(root,'_tmp'),{recursive:true,force:true});
let pm=P.writePacks(chunksIn,{outDir:out,bakeId,look});const counts=chunksIn.map(c=>c.count);chunksIn.length=0;items.length=0;
console.log(`packs: ${pm.packs.length}, raw ${(pm.raw/1048576).toFixed(1)} MB, gzip ${(pm.bytes/1048576).toFixed(1)} MB (${pm.filter})`);
// snap-bake (Dec 1 2026): the data build also records the snapshot-mode material table, handles and leftovers (scripts/bake-island-snap.cjs;
// read-only capture, tests/snap-bake.cjs (e)); FI_SNAP=0 = off. New world-index entries only: today's client ignores them.
const snapOn=process.env.FI_SNAP!=='0',SNAP=snapOn?require('./bake-island-snap.cjs'):null,snapCap=snapOn?SNAP.createCapture():null;
const D=require('./bake-island-data.cjs'),r=await D.bakeWorld(search/* '?look=<look>' (+ '&lag_stadium2=1' for FI_STADIUM2, '&shore=1' for FI_SHORE) */,snapOn?{snap:snapCap}:{});
if(r.chunks.length!==counts.length)throw new Error(`data bake: ${r.chunks.length} chunks, packs ${counts.length}`);
r.chunks.forEach((c,i)=>{if(c.userData.mergeIndex!==i||c.geometry.attributes.position.count!==counts[i])throw new Error('data bake differs at chunk '+i);});
const wi=D.writeWorldFiles(r,out,look);
// town-bake (P3, pb_town): townsfolk plan, ride ramps, shore raster (scripts/bake-town.cjs); a failure leaves the device computing them
if(look==='comic'&&process.env.FI_TOWN_BAKE!=='0')try{const TB=require('./bake-town.cjs');TB.writeTownFiles(TB.bakeTown(r,wi.files.gameplay.sha1),out,wi);}catch(e){console.warn('[town-bake] skipped: '+(e&&e.message));}
if(snapOn){const sf=SNAP.writeSnapFiles(SNAP.assemble(r,snapCap,look),out);SNAP.addToWorldIndex(out,sf,{shared:false});for(const [k,e] of Object.entries(sf))console.log(`snap ${k}: raw ${(e.raw/1024).toFixed(0)} KB, gzip ${(e.gzip/1024).toFixed(0)} KB`);}
if(process.env.FI_RINGREF==='1'){const rr=path.join(root,'_ringsref');fs.rmSync(rr,{recursive:true,force:true});fs.cpSync(out,rr,{recursive:true});}// area-packs: the v2 ring packs kept for tests (tests/packs-stable.cjs, tests/area-packs.cjs); never in a release build
const S=require('./bake-island-stable.cjs');if(stableOn)pm=S.restable(out,{root,prune:false});// packs-stable: stable keys, content-addressed /island/p/
// publish: current.json last; older bakes of this look go
for(const d of fs.readdirSync(root))if(d!==bakeId&&d.startsWith(look+S2TAG+'-'))fs.rmSync(path.join(root,d),{recursive:true,force:true});// stadium2-land: each bake clears only its OWN older folders (the switch-on bake once deleted the default's: Dec 10)
if(stableOn&&!S2BAKE)S.pruneShared(root);// files no bake references any more (stadium-land-b: never in the switch-on bake: it deletes nothing in the shared store; the next default bake prunes)
const CUR=S2BAKE?'current-s2.json':'current.json';
let cur={};try{cur=JSON.parse(fs.readFileSync(path.join(root,CUR),'utf8'));}catch{}if(!SHORE)delete cur[look+'@up'];/* the shore's bake is made after this one */cur[SLOT]=bakeId;
// release-2: what this bake IS, independent of the gzip bytes (zlib may differ between this Mac and Vercel's Linux; the device decodes
// either the same): the chunk bytes (= the bake id), the pack layout (ids, raw sizes, chunk keys), the chunk metadata (material keys,
// order) and the gameplay data. scripts/check-live-island.cjs <baseUrl> compares a deployment's with a local bake of the same commit.
{const layout=crypto.createHash('sha1').update(JSON.stringify(pm.packs.map(p=>[p.id,p.raw,p.rsha,p.chunks]))).digest('hex').slice(0,12);
 const info=(cur.info&&typeof cur.info==='object')?cur.info:{};
 info[SLOT]={id:bakeId,chunks:counts.length,packs:pm.packs.length,raw:pm.raw,gzip:pm.bytes,layout,meta:wi.files['chunks-meta'].sha1,data:wi.files.gameplay.sha1,node:process.version,platform:process.platform+'-'+process.arch,ms:Date.now()-t0};
 cur.info=info;}
fs.writeFileSync(path.join(root,CUR),JSON.stringify(cur));
const MB=b=>(b/1048576).toFixed(1);
console.log(`bake ${bakeId}: ${counts.length} chunks (missing merge indices ${missing.length}); build ${(buildMs/1000).toFixed(1)} s, total ${((Date.now()-t0)/1000).toFixed(1)} s; raw ${MB(raw)} MB`);
console.log('by attribute: '+Object.entries(attrBytes).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k} ${MB(v)}`).join(', '));
if(missing.length)throw new Error('missing merge indices '+missing.join(','));
if(memTable){console.log('beacon               s     heapMB  arrayBufMB');for(const [n,ms,h,a] of marks)console.log(`${n.padEnd(20)} ${(ms/1000).toFixed(1).padStart(5)} ${MB(h).padStart(8)} ${MB(a).padStart(9)}`);}
})().catch(e=>{console.error(e);process.exit(1);});
