#!/usr/bin/env node
// SNAPSHOT MODE, device side (snap-load, Dec 1 2026; DOWNLOAD-ONLY-PLAN-DEC1.md P2b). Node, no browser. Builds the island in today's IMAGE
// mode (`?look=comic&prebuilt=1`) and in SNAPSHOT mode (`&pb_snap=1`: no static builder; table + handles + leftovers + LIVE constructors)
// from the same bake (public/island, scripts/bake-island.cjs first) and checks:
//  (1) chunks: same keys / merge order / geometry bytes, every chunk's material has the same fingerprint, program cache key and onBeforeCompile
//  (2) the final scene (every non-chunk object: type, name, visibility, world matrix, counts, material type) as a multiset, and the 'pre' /
//      'final' world data + the 897 prop specs equal
//  (3) the handles the game reads after the build: lampSites, westPark, stadium, farm decor input, lantern / summit module arrays, train moved
//  (4) LIVE objects present (ferry, plaza flags, stadium roofs / nets / lights, train + tube) with their update functions; neon ranges vs geometry
//  (5) day / dusk / night: every chunk material's emissive state after updateTrafficSignals equals (signStates, windowPaint, lampLens, gardens)
//  (6) pb_snap off = today's path: no snap file fetched, no snap beacon; fallbacks (a file missing from the index, a 404, a version
//      mismatch) end in today's image mode with the same scene
// usage: node --expose-gc --max-old-space-size=6144 tests/snap-load.cjs   (SNAP_FALLBACKS=0 skips (6)'s fallback builds)
// Pictures: fake ready atlases (Node's canvas is a stub anyway): the dressers' atlases (kit shop, museum, comic beach / facades / plaza /
// matchday / harbour / park) need the picture loader (tex-load) on a device; signs, neon halo, café, rail boards are drawn here.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
// snap-next: the pictures snapshot mode has no drawer for come from the baked atlases (islandTextures atlasTexture): the committed runtime
// manifest with fake ready atlases (tests/tex-load.cjs), injected before world.ts loads; SNAP_ATLAS_FAIL=<atlas name> fails one.
const PD=path.join(base,'public/island/p'),MAN=JSON.parse(fs.readFileSync(path.join(PD,fs.readdirSync(PD).filter(f=>/^[0-9a-f]{16}\.json$/.test(f)).find(f=>{try{return JSON.parse(fs.readFileSync(path.join(PD,f),'utf8')).format==='fi-island-textures';}catch{return false;}})),'utf8'));
const fakeAtlas=(a)=>{const lv=[];let w=a.w,h=a.h;for(let i=0;i<3;i++){lv.push({data:new Uint8Array(Math.ceil(w/4)*Math.ceil(h/4)*16),width:w,height:h});w=Math.max(1,w>>1);h=Math.max(1,h>>1);}
 const t=new T.CompressedTexture(lv,a.w,a.h,T.RGBA_ASTC_4x4_Format,T.UnsignedByteType);t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=false;t.colorSpace=T.SRGBColorSpace;return t;};
const crm=require(base+'/scripts/crMath.cjs');if(!process.env.NUDGE)crm.install(Math);// Chrome's Math, as the bake uses (scripts/crMath.cjs; tests/prebuilt-exact.cjs)
// NUDGE=1: simulate ANOTHER engine (JavaScriptCore): sin / cos / atan2 / exp nudged by one ulp in ~2 % of calls. The reference A is a
// crMath build (= the bake); B (image mode) must still equal it (world.ts installs lib/crMath.ts around each builder slice); C (image
// mode with &pbmath=0, the engine's own Math) must differ.
function nudgeMath(){const f=new Float64Array(1),u=new Uint32Array(f.buffer),up=x=>{f[0]=x;if(x>=0){u[0]++;if(u[0]===0)u[1]++;}else{if(u[0]===0)u[1]--;u[0]--;}return f[0];};
 const bits=x=>{f[0]=x;return (u[0]^u[1]*31)>>>0;};for(const k of ['sin','cos','exp','atan2']){const o=Math[k];Math[k]=(a,b)=>{const r=o(a,b);return bits(a)%50===7?up(r):r;};}}
(async()=>{
const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
async function world(search,poison,opts={}){search+=process.env.FI_TEST_Q||'';/* FI_TEST_Q='&lag_stadium2=1&shore=1': the same checks on that island's own bake (FI_SHORE) */
const cache=new Map(),storage=new Map(),gradient={addColorStop(){}};let seed=12345;
const M=Object.create(Math);M.random=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
const ctx=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??(()=>{})});
const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
const context=vm.createContext({atob,console,Math:M,Set,Map,WeakMap,Date,JSON,Promise,queueMicrotask,performance,structuredClone,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Int16Array,Int8Array,Array,Object,Number,String,Error,Symbol,URLSearchParams,
  window:{location:{search},addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false})},CustomEvent:class{constructor(t,o){this.type=t;this.detail=o&&o.detail;}},Event:class{constructor(t){this.type=t;}},navigator:{locks:{request:(_k,fn)=>Promise.resolve().then(fn)}},crypto:{randomUUID:()=>'id-'+M.random().toString(36).slice(2)},localStorage,document:{createElement:()=>({width:0,height:0,getContext:()=>ctx})}});
function load(name){
 let file=path.isAbsolute(name)?name:path.resolve(base,name);if(!fs.existsSync(file)||fs.statSync(file).isDirectory())for(const ext of ['.ts','.tsx','.js'])if(fs.existsSync(file+ext)){file+=ext;break;}
 if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,allowJs:true}}).outputText;
 const r=id=>id==='react'?{useSyncExternalStore:(_s,get)=>get(),useEffect(){},useState(){},useRef(){},createContext(){}}:id==='three'?T:id.includes('BufferGeometryUtils')?utils:id.startsWith('@/')?load(id.slice(2)):
  id.endsWith('.json')?JSON.parse(fs.readFileSync(path.resolve(path.dirname(file),id),'utf8')):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):req(id);
 vm.runInContext('(function(exports,module,require){'+code+'\n})',context,{filename:file})(mod.exports,mod,r);cache.set(file,mod.exports);return mod.exports;}
 Object.assign(context,{DecompressionStream,Blob,TextDecoder,TextEncoder,AbortController,setTimeout,clearTimeout,setImmediate});if(search.includes('prebuilt'))context.__pbKeepCpu=true;
 if(poison)context.__imgPoison=(arr,name)=>new Proxy(arr,{get(t,k){if(typeof k==='string'&&/^\d+$/.test(k))throw new Error('freed geometry read: '+name);const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v;}});
 if(process.env.PROBE&&search.includes('prebuilt'))context.__pbProbe=+process.env.PROBE;
 const fetchCalls=[];context.fetch=async url=>{fetchCalls.push(url);const file=path.join(base,'public',url.split('?')[0]);if(!fs.existsSync(file))return {ok:false,status:404};let b=fs.readFileSync(file);if(opts.fetchHook){const r=opts.fetchHook(url,b);if(r===404)return {ok:false,status:404};if(r)b=r;}
  return {ok:true,status:200,json:async()=>JSON.parse(b.toString()),arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};};
 const mem=[];const lb=load('lib/loadBeacon.ts'),steps=[],orig=lb.beacon;lb.beacon=(s,...r)=>{steps.push(s);if(process.env.MEM&&global.gc&&/^w:|pb:done/.test(s)){global.gc();const m=process.memoryUsage();mem.push(s.padEnd(16)+' heap '+(m.heapUsed/1048576).toFixed(0)+' ab '+(m.arrayBuffers/1048576).toFixed(0));}return orig(s,...r);};
 // image mode: correctly rounded Math while the town MODULES load (module-level constants), as components/root/gameLoader.ts does
 const atlases=()=>{if(search.includes('pb_snap=1')&&!opts.noAtlas)load('lib/town/islandTextures.ts').__setIslandTexturesForTest(MAN,a=>(opts.atlasFail||[]).includes(a.name)?null:fakeAtlas(a));};
 const crLoad=search.includes('prebuilt=1')&&!search.includes('pbmath=0')?crm.install(Math):null;let worldMod;try{if(process.env.FI_TEST_Q&&/lag_stadium2=1/.test(search)){context.__fiStadium2Land=load('lib/town/stadium2Land.ts');require('../scripts/shore-hand.cjs')(load,search);load('lib/town/stadium2Lazy.ts').setStadium2Mod(load('lib/town/stadium2/mount.ts'));}atlases();/* after the coast is handed over, as on the page: it reads the island's modules */worldMod=load('lib/town/world.ts');}finally{crLoad&&crLoad();}
 const scene=new T.Scene(),t0=Date.now(),gen=worldMod.buildTownSteps(scene);let waits=0;
 let W;for(;;){const r=gen.next();if(r.done){W=r.value;break;}if(r.value&&typeof r.value.then==='function')await r.value;else await new Promise(res=>setImmediate(res));waits++;}
 const chunks=[];scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('island-chunk-')&&o.userData.mergeIndex!==undefined)chunks.push(o);});chunks.sort((a,b)=>a.userData.mergeIndex-b.userData.mergeIndex);
 const data={};for(const k of DATA)data[k]=JSON.stringify(W[k]);
 // final scene: every object that is not an island chunk (path, type, name, transform, geometry counts) + the prop specs by value
 // The image tiles share an island-wide attribute. The packed tiles have one attribute each.
 // Count each tile's referenced vertices on both paths, keeping the original scene hashes for fallback tests.
 const packed=steps.includes('snap:placed');let sharedShade=null;data.shadeVertices=0;
 const rnd=v=>Math.round(v*1e4)/1e4,objs=[];scene.traverse(o=>{if(o.name.startsWith('island-chunk-')||o.name.startsWith('fishing-backdrop-'))return;/* the backdrop: made during the stream in image mode, at Town's idle time otherwise */const g=o.geometry,p=g&&g.getAttribute&&g.getAttribute('position');
  if(o.isMesh&&o.name==='island-grounding'){
   assert(p&&g.index,'contact shade geometry');
   const used=new Set(g.index.array);
   for(const i of used)assert(i>=0&&i<p.count,'contact shade index out of bounds');
   if(packed)assert.equal(used.size,p.count,'packed shade tile has unreferenced vertices');
   else if(process.env.FI_TEST_Q&&used.size===p.count){/* a raised tile has a list of its own, only what it uses (shoreAll/raise.ts laid) */}else {sharedShade??=p;assert.equal(p,sharedShade,'image tiles must share their position buffer');}
   data.shadeVertices+=used.size;
  }
  objs.push([o.type,o.name,o.visible,...o.matrixWorld.elements.map(rnd),p?p.count:-1,g&&g.index?g.index.count:-1,o.material&&!Array.isArray(o.material)?o.material.type:''].join(','));});
 data.sceneObjects=objs.length;data.objList=objs;data.scene=require('node:crypto').createHash('md5').update(objs.join('\n')).digest('hex');
 // pieces the builders took out of the scene again: elevation's list may not keep them alive (Dec 26 2026: 624 of them, 17 MB with their objects)
 {const inScene=new Set();scene.traverse(o=>inScene.add(o));data.loosePieces=load('lib/town/elevation.ts').elevBuild.pieces.filter(p=>!inScene.has(p.mesh)).length;}
 data.propSpecs=JSON.stringify((()=>{/* a bake keeps no thing whose mesh is not in the scene (prebuiltData.ts serializeWorldData): with the new stadium the old one's lamps */const all=W.propSpecs||[];if(!process.env.FI_TEST_Q)return all;const o=new Set();scene.traverse(m=>{if(m.geometry)for(const k in m.geometry.attributes)o.add(m.geometry.attributes[k]);});const gone=all.filter(sp=>!sp.parts.every(p=>o.has(p.attribute)));if(gone.length)console.log('things without a mesh in the scene: '+gone.length+' '+[...new Set(gone.map(g=>g.kind))].join()+' x '+Math.min(...gone.map(g=>g.min.x)).toFixed(0)+'..'+Math.max(...gone.map(g=>g.max.x)).toFixed(0)+' z '+Math.min(...gone.map(g=>g.min.z)).toFixed(0)+'..'+Math.max(...gone.map(g=>g.max.z)).toFixed(0));return all.filter(sp=>!gone.includes(sp));})().map(sp=>({k:sp.kind,n:sp.parts.length,c:sp.parts.reduce((a,p)=>a+p.count,0),min:sp.min,max:sp.max})));if(mem.length)console.log(search+'\n'+mem.join('\n'));return {scene,fb:load('lib/graphics/fishingBackdrop.ts'),chunks,ms:Date.now()-t0,steps,fetchCalls,state:load('lib/town/prebuiltIsland.ts').prebuiltState(),data,W,load};
}
const DATA=['walls','obstacles','roofObstacles','buildings','walkSurfaces','canopies','surfaceAreas','roads','roadJunctions','destinations','landingExclusions','assets','westPark','railAudit','signalHeads'];
const zlib=require('node:zlib'),PM_FILE='lib/town/prebuiltMeta.ts';
const fails=[];const check=(ok,msg)=>{console.log((ok?'  ok   ':'  FAIL ')+msg);if(!ok)fails.push(msg);};
function diff(a,b,p='',out=[]){if(out.length>4)return out;
 if(ArrayBuffer.isView(a)||ArrayBuffer.isView(b)){if(!ArrayBuffer.isView(a)||!ArrayBuffer.isView(b)||Buffer.compare(Buffer.from(a.buffer,a.byteOffset,a.byteLength),Buffer.from(b.buffer,b.byteOffset,b.byteLength))!==0)out.push(p+': typed');return out;}
 if(a===null||b===null||typeof a!=='object'||typeof b!=='object'){if(!(a===b||(a==null&&b==null)))out.push(p+': '+JSON.stringify(a)+' vs '+JSON.stringify(b));return out;}
 const keys=new Set([...Object.keys(a).filter(k=>a[k]!==undefined&&typeof a[k]!=='function'),...Object.keys(b).filter(k=>b[k]!==undefined&&typeof b[k]!=='function')]);for(const k of keys)diff(a[k],b[k],p+'.'+k,out);return out;}
const buf=a=>Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength);
function summary(R){const PM=R.load(PM_FILE);const sigs=R.chunks.map(c=>({name:c.name,i:c.userData.mergeIndex,fp:PM.materialFingerprint(c.material),cpk:c.material.customProgramCacheKey(),obc:String(c.material.onBeforeCompile),cast:c.castShadow,recv:c.receiveShadow,ro:c.renderOrder,vis:c.visible}));
 const emiss=()=>R.chunks.map(c=>{const m=c.material;return [m.emissive?m.emissive.getHex():-1,m.emissiveIntensity??-1,m.opacity,m.color?m.color.getHex():-1].join(',');}).join('|');
 const W=R.W,modes={};for(const mode of ['night','sunset','day']){W.updateTrafficSignals(mode);modes[mode]=require('node:crypto').createHash('md5').update(emiss()).digest('hex');}
 let lampSites=null;R.scene.traverse(o=>{if(o.userData&&Array.isArray(o.userData.lampSites))lampSites=o.userData.lampSites;});
 const TW=R.load('lib/town/trainWorld.ts'),CC=R.load('lib/town/coralCayWorld.ts'),SI=R.load('lib/town/summitIsleWorld.ts');
 const handles={lampSites,westPark:W.westPark,stadium:W.stadium,stationLanterns:TW.STATION_LANTERNS,cayArchLanterns:CC.CAY_ARCH_LANTERNS,summitTreeSites:SI.SUMMIT_TREE_SITES,trainMoved:W.train?W.train.movedProps():null};
 const live={ferry:W.ferry?W.ferry.children.length:-1,ferryUpdate:typeof W.updateFerry,plazaFlags:!!(W.plazaFlags&&W.plazaFlags.mesh&&W.plazaFlags.mesh.parent),roofs:typeof (W.stadiumRoofs&&W.stadiumRoofs.update),
  lights:!!W.stadiumLights,train:!!W.train&&typeof W.train.update,tube:W.train&&W.train.tubeRoot?W.train.tubeRoot.children.length:-1,tubeIn:!!(W.train&&W.train.tubeRoot&&W.train.tubeRoot.parent),cafe:typeof (W.cafe&&W.cafe.drawFixtures),gate:!!W.stadiumGateSign};
 return {sigs,modes,handles,live,data:R.data,steps:R.steps,fetchCalls:R.fetchCalls,ms:R.ms,state:R.state,chunks:R.chunks.length};}
const snapBeacons=s=>s.steps.filter(x=>/^snap:|^pb:fallback/.test(x));
const t00=Date.now();
// ---- today's image mode, and snap off pinned ----
let R=await world('?look=comic&prebuilt=1&pb_snap=0&pb_tex=0',false);const B=summary(R);R=null;global.gc&&global.gc();
check(!B.steps.some(x=>x.startsWith('snap:'))&&!B.fetchCalls.some(u=>/materials-|handles-|leftovers-/.test(u)),`(6) pb_snap off: no snap beacon, no snap file fetched (${B.fetchCalls.length} fetches; image mode ${B.ms} ms)`);
// ---- snapshot mode ----
R=await world('?look=comic&prebuilt=1&pb_snap=1&pb_tex=0',false);
const WM=R.load('lib/town/world.ts');const neonR=WM.arcadeNeonRangesOf(WM.arcadeNeonStrokes());
const S=summary(R);const neonChunk=R.chunks.find(c=>c.userData&&c.name&&c.material&&c.material.type==='MeshBasicMaterial'&&c.material.vertexColors&&c.material.toneMapped===false);
R=null;global.gc&&global.gc();
console.log('snap beacons: '+snapBeacons(S).join(' | '));
check(S.state!=='failed'&&!S.steps.some(x=>x.startsWith('snap:fallback')||x.startsWith('pb:fallback'))&&S.steps.includes('snap:placed'),`snapshot mode ran to the end (${S.ms} ms vs image ${B.ms} ms)`);
check(!S.data.loosePieces&&!B.data.loosePieces,`no piece outside the scene is kept in elevation's list (${S.data.loosePieces}; image mode ${B.data.loosePieces})`);
// (1)
check(S.chunks===B.chunks,`(1) chunk count ${S.chunks} = ${B.chunks}`);
{const bad=[];for(let i=0;i<Math.min(S.sigs.length,B.sigs.length);i++){const a=B.sigs[i],b=S.sigs[i];for(const k of Object.keys(a))if(a[k]!==b[k]){bad.push(i+' '+k+' '+String(a[k]).slice(0,40)+' vs '+String(b[k]).slice(0,40));break;}}
 check(!bad.length,`(1) every chunk: same key, merge index, material fingerprint, program cache key, onBeforeCompile, flags${bad.length?' BAD '+bad.length+': '+bad.slice(0,3).join(' | '):''}`);}
// (2)
{const a=B.data.objList.slice().sort(),b=S.data.objList.slice().sort(),sa=new Set(a),sb=new Set(b);const onlyB=a.filter(x=>!sb.has(x)),onlyS=b.filter(x=>!sa.has(x));
 assert(S.data.shadeVertices&&B.data.shadeVertices,'both islands have contact shades');
 const seat=require('./lib/seat-difference.cjs').seatDifference(b,a,{seated:S.data.shadeVertices,image:B.data.shadeVertices});
 check(a.length===b.length&&!seat,`(2) final scene: ${a.length} vs ${b.length} non-chunk objects, multiset equal but for the known contact shades${seat?' BAD '+seat:''}${seat&&onlyB.length+onlyS.length?' ONLY image: '+onlyB.slice(0,4).map(x=>x.slice(0,70)).join(' ; ')+' ONLY snap: '+onlyS.slice(0,4).map(x=>x.slice(0,70)).join(' ; '):''}`);
 console.log('       scene hash (traversal ORDER included): '+(B.data.scene===S.data.scene?'equal':'differs (order only: the ferry group is made before the leftovers)'));
 const canon=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(kk=>[kk,x[kk]])):x);
 const order=[...DATA,'propSpecs'].filter(k=>B.data[k]!==S.data[k]);if(order.length)console.log('       key order differs (values compared with sorted keys): '+order.join(','));
 const bad=[...DATA,'propSpecs'].filter(k=>B.data[k]!==S.data[k]&&canon(JSON.parse(B.data[k]||'null'))!==canon(JSON.parse(S.data[k]||'null')));for(const k of bad){const P=JSON.parse(B.data[k]||'[]'),Q=JSON.parse(S.data[k]||'[]');if(Array.isArray(P)&&Array.isArray(Q)){const n=l=>{const m=new Map();for(const e of l){const j=canon(e);m.set(j,(m.get(j)??0)+1);}return m;},p=n(P),q=n(Q),only=(a,b)=>[...a].filter(([j,c])=>c>(b.get(j)??0)).map(e=>e[0]);const l=only(p,q),r=only(q,p);console.log('       '+k+': '+P.length+' / '+Q.length+', only image '+l.length+': '+l.slice(0,4).join(' ').slice(0,700)+' | only snap '+r.length+': '+r.slice(0,4).join(' ').slice(0,700));}const x=String(B.data[k]),y=String(S.data[k]);let i=0;while(x[i]===y[i])i++;console.log('       '+k+' first difference at '+i+': image '+x.slice(Math.max(0,i-80),i+60)+' | snap '+y.slice(Math.max(0,i-80),i+60));}check(!bad.length,`(2) world data ${DATA.length} fields + ${JSON.parse(B.data.propSpecs).length} prop specs equal${bad.length?' DIFF '+bad.join(','):''}`);}
// (3)
for(const [k,v] of Object.entries(B.handles)){const d=diff(v,S.handles[k]);check(!d.length,`(3) ${k} deep-equal${d.length?' DIFF '+d.join('; '):''}`);}
// (4)
{const d=diff(B.live,S.live);check(!d.length,`(4) LIVE objects: ${JSON.stringify(S.live)}${d.length?' DIFF '+d.join('; '):''}`);
 const g=new T.SphereGeometry(.052,8,6),c=new T.CylinderGeometry(.052,.052,1,8,1,true);const last=neonR[neonR.length-1];
 check(g.attributes.position.count===63&&c.attributes.position.count===18&&neonR.length===6&&!!neonChunk&&last.start+last.count<=neonChunk.geometry.attributes.position.count,`(4) neon letter ranges from the stroke maths (6 letters, end ${last.start+last.count} of ${neonChunk?neonChunk.geometry.attributes.position.count:'?'} tube vertices)`);}
// (5)
check(JSON.stringify(B.modes)===JSON.stringify(S.modes),`(5) night / sunset / day: every chunk material's emissive, intensity, opacity, colour equal${JSON.stringify(B.modes)===JSON.stringify(S.modes)?'':' '+JSON.stringify(B.modes)+' vs '+JSON.stringify(S.modes)}`);
// (6) fallbacks
if(process.env.SNAP_FALLBACKS!=='0'){
 const cases=[['index entry missing',(u,b)=>{if(u.endsWith('world-index5.json')){const w=JSON.parse(b);delete w.files.handles;return Buffer.from(JSON.stringify(w));}}],
  ['leftovers 404',u=>/leftovers-/.test(u)?404:null],
  ['version mismatch',(()=>{let gz=null,raw=0;return (u,b)=>{if(/materials-/.test(u)){const t=JSON.parse(zlib.gunzipSync(b));t.v=2;const r=Buffer.from(JSON.stringify(t));raw=r.length;gz=zlib.gzipSync(r);return gz;}
    if(u.endsWith('world-index5.json')){const w=JSON.parse(b),f=path.join(base,'public',w.files.materials.file);const t=JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));t.v=2;const r=Buffer.from(JSON.stringify(t));w.files.materials.raw=r.length;w.files.materials.gzip=zlib.gzipSync(r).length;return Buffer.from(JSON.stringify(w));}};})()],
  ['corrupt (size)',(u,b)=>/handles-/.test(u)?Buffer.concat([b,Buffer.from([0])]):null],
  ['no atlases (picture loader absent)',null,{noAtlas:true}],['one dresser atlas failed',null,{atlasFail:[MAN.atlases.find(x=>/facade/.test(x.name))?.name??MAN.atlases[0].name]}]];
 for(const [name,hook,o] of cases){let F=await world('?look=comic&prebuilt=1&pb_snap=1&pb_tex=0',false,{fetchHook:hook||undefined,...(o||{})});const s=summary(F);F=null;global.gc&&global.gc();
  const fb=s.steps.find(x=>x.startsWith('snap:fallback'))||'';
  check(!!fb&&s.state!=='failed'&&!s.steps.some(x=>x.startsWith('pb:fallback'))&&s.data.scene===B.data.scene&&s.chunks===B.chunks&&JSON.stringify(s.modes)===JSON.stringify(B.modes),`(6) fallback "${name}": ${fb||'NO snap:fallback'} -> today's image mode (same scene hash, chunks, night state)`);}}
console.log(`snap-load: ${fails.length?fails.length+' FAILED':'all passed'} in ${((Date.now()-t00)/1000).toFixed(0)} s`);process.exit(fails.length?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
