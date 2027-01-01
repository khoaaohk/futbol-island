#!/usr/bin/env node
// Prebuilt WORLD IMAGE MODE (Nov 30 2026, PREBUILT-ISLAND-PLAN.md section 5): builds the island SLICED (as the warm build does) with `?look=comic&prebuilt=1` and a fetch that
// reads public/island/, with the freed piece arrays POISONED (any element read throws, POISON=0 turns it off), and checks every chunk the build makes is BIT-IDENTICAL (attributes, types, index) and has the same userData
// (pieces, shadowCount, lampLod) as a normal build (`?look=comic`). Run scripts/bake-island.cjs first.
// usage: node tests/prebuilt-island.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
const crm=require(base+'/scripts/crMath.cjs');if(!process.env.NUDGE)crm.install(Math);// Chrome's Math, as the bake uses (scripts/crMath.cjs; tests/prebuilt-exact.cjs)
// NUDGE=1: simulate ANOTHER engine (JavaScriptCore): sin / cos / atan2 / exp nudged by one ulp in ~2 % of calls. The reference A is a
// crMath build (= the bake); B (image mode) must still equal it (world.ts installs lib/crMath.ts around each builder slice); C (image
// mode with &pbmath=0, the engine's own Math) must differ.
function nudgeMath(){const f=new Float64Array(1),u=new Uint32Array(f.buffer),up=x=>{f[0]=x;if(x>=0){u[0]++;if(u[0]===0)u[1]++;}else{if(u[0]===0)u[1]--;u[0]--;}return f[0];};
 const bits=x=>{f[0]=x;return (u[0]^u[1]*31)>>>0;};for(const k of ['sin','cos','exp','atan2']){const o=Math[k];Math[k]=(a,b)=>{const r=o(a,b);return bits(a)%50===7?up(r):r;};}}
/* FI_TEST_ISLAND=<dir>: another checkout's baked island, only read (it has to be baked from the same code) */const ISLAND=process.env.FI_TEST_ISLAND||path.join(base,'public/island');
if(!fs.existsSync(path.join(ISLAND,'current.json'))){console.error('no baked island in '+ISLAND+': run node scripts/bake-island-build.cjs first, or point FI_TEST_ISLAND at one baked from the same code');process.exit(1);}
(async()=>{
const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
async function world(search,poison){search+=process.env.FI_TEST_Q||'';/* FI_TEST_Q='&lag_stadium2=1&shore=1': the same checks on that island's own bake (FI_SHORE) */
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
 const fetchCalls=[];context.fetch=async url=>{fetchCalls.push(url);const u=url.split('?')[0],file=u.startsWith('/island/')?path.join(ISLAND,u.slice(8)):path.join(base,'public',u);if(!fs.existsSync(file))return {ok:false,status:404};const b=fs.readFileSync(file);
  return {ok:true,status:200,json:async()=>JSON.parse(b.toString()),arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};};
 const mem=[];const lb=load('lib/loadBeacon.ts'),steps=[],orig=lb.beacon;lb.beacon=(s,...r)=>{steps.push(s);if(process.env.MEM&&global.gc&&/^w:|pb:done/.test(s)){global.gc();const m=process.memoryUsage();mem.push(s.padEnd(16)+' heap '+(m.heapUsed/1048576).toFixed(0)+' ab '+(m.arrayBuffers/1048576).toFixed(0));}return orig(s,...r);};
 // image mode: correctly rounded Math while the town MODULES load (module-level constants), as components/root/gameLoader.ts does
 const crLoad=search.includes('prebuilt=1')&&!search.includes('pbmath=0')?crm.install(Math):null;let worldMod;try{if(process.env.FI_TEST_Q&&/lag_stadium2=1/.test(search)){context.__fiStadium2Land=load('lib/town/stadium2Land.ts');require('../scripts/shore-hand.cjs')(load,search);load('lib/town/stadium2Lazy.ts').setStadium2Mod(load('lib/town/stadium2/mount.ts'));}worldMod=load('lib/town/world.ts');}finally{crLoad&&crLoad();}
 const scene=new T.Scene(),t0=Date.now(),gen=worldMod.buildTownSteps(scene);let waits=0;
 let W;for(;;){const r=gen.next();if(r.done){W=r.value;break;}if(r.value&&typeof r.value.then==='function')await r.value;else await new Promise(res=>setImmediate(res));waits++;}
 const chunks=[];scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('island-chunk-')&&o.userData.mergeIndex!==undefined)chunks.push(o);});chunks.sort((a,b)=>a.userData.mergeIndex-b.userData.mergeIndex);
 const data={};for(const k of DATA)data[k]=JSON.stringify(W[k]);
 // final scene: every object that is not an island chunk (path, type, name, transform, geometry counts) + the prop specs by value
 const rnd=v=>Math.round(v*1e4)/1e4,objs=[];scene.traverse(o=>{if(o.name.startsWith('island-chunk-')||o.name.startsWith('fishing-backdrop-'))return;/* the backdrop: made during the stream in image mode, at Town's idle time otherwise */const g=o.geometry,p=g&&g.getAttribute&&g.getAttribute('position');
  objs.push([o.type,o.name,o.visible,...o.matrixWorld.elements.map(rnd),p?p.count:-1,g&&g.index?g.index.count:-1,o.material&&!Array.isArray(o.material)?o.material.type:''].join(','));});
 data.sceneObjects=objs.length;data.objList=objs;data.scene=require('node:crypto').createHash('md5').update(objs.join('\n')).digest('hex');
 data.propSpecs=JSON.stringify((()=>{/* a bake keeps no thing whose mesh is not in the scene (prebuiltData.ts serializeWorldData): with the new stadium the old one's lamps */const all=W.propSpecs||[];if(!process.env.FI_TEST_Q)return all;const o=new Set();scene.traverse(m=>{if(m.geometry)for(const k in m.geometry.attributes)o.add(m.geometry.attributes[k]);});const gone=all.filter(sp=>!sp.parts.every(p=>o.has(p.attribute)));if(gone.length)console.log('things without a mesh in the scene: '+gone.length+' '+[...new Set(gone.map(g=>g.kind))].join()+' x '+Math.min(...gone.map(g=>g.min.x)).toFixed(0)+'..'+Math.max(...gone.map(g=>g.max.x)).toFixed(0)+' z '+Math.min(...gone.map(g=>g.min.z)).toFixed(0)+'..'+Math.max(...gone.map(g=>g.max.z)).toFixed(0));return all.filter(sp=>!gone.includes(sp));})().map(sp=>({k:sp.kind,n:sp.parts.length,c:sp.parts.reduce((a,p)=>a+p.count,0),min:sp.min,max:sp.max})));if(mem.length)console.log(search+'\n'+mem.join('\n'));return {feet:load('lib/town/grounding.ts').groundingStats.feet,scene,fb:load('lib/graphics/fishingBackdrop.ts'),chunks,ms:Date.now()-t0,steps,fetchCalls,state:load('lib/town/prebuiltIsland.ts').prebuiltState(),data};
}
// rc-on (Dec 2 2026): snapshot / atlases / town bake / by-area are ON by default on the pre-built path; this test pins TODAY'S IMAGE MODE
// (their common fallback) against the device build, so it turns them off. Snapshot mode vs image mode: tests/snap-load.cjs; by area: area-load.
const IMG_ONLY='&pb_snap=0&pb_tex=0&pb_town=0&pb_area=0'+(process.env.XOFF||'');
const DATA=['walls','obstacles','roofObstacles','buildings','walkSurfaces','canopies','surfaceAreas','roads','roadJunctions','destinations','landingExclusions','assets','westPark','railAudit','signalHeads'];
let A,B;if(process.env.NUDGE){const un=crm.install(Math);A=await world('?look=comic&prebuilt=0');un();nudgeMath();B=await world('?look=comic&prebuilt=1'+IMG_ONLY,process.env.POISON!=='0');
 // What the bake does NOT overwrite in image mode: the leftovers (every non-chunk object: roots, handles' stored transforms, props
 // left as meshes) = the final-scene hash. The chunks and the world arrays come from the bake whatever Math the engine has.
 const C=await world('?look=comic&prebuilt=1&pbmath=0'+IMG_ONLY,false);const kept=['scene'],diff=kept.filter(k=>C.data[k]!==A.data[k]);
 {const a=new Set(A.data.objList);console.log('NUDGE: without crMath the image-mode leftovers differ from the bake: '+(diff.length?C.data.objList.filter(x=>!a.has(x)).length+' objects, e.g. '+C.data.objList.filter(x=>!a.has(x)).slice(0,2).map(x=>x.slice(0,90)).join(' ; '):'NOTHING'));}
 // prebuilt-4 (Dec 1 2026): informational. Since prebuilt-3 (memoised crMath, lazy backdrop, v2 packs) a nudged Math changes NO
 // leftover (checked at 531e6121 too), so image mode builds with the engine's own Math in every builder step (world.ts CR_SKIP_DEFAULT)
 // and B (nudged, no crMath in the builders) must still equal A: the assertions below.
 if(!diff.length)console.log('NUDGE: B is built with the nudged Math in every builder step (pb_crskip default)');}
else{A=await world('?look=comic&prebuilt=0');B=await world('?look=comic&prebuilt=1'+IMG_ONLY,process.env.POISON!=='0');}
const freed=B.steps.filter(s=>s.startsWith('img:'));console.log('image mode: '+freed.join(' | '));assert.ok(freed.length>0,'image mode never freed');
for(const k of [...DATA,'propSpecs','sceneObjects','scene'])if(A.data[k]!==B.data[k]){const a=String(A.data[k]),b=String(B.data[k]);let i=0;while(a[i]===b[i])i++;console.log('DIFFERS: '+k,a.length,b.length,'A:',a.slice(i-60,i+40),'B:',b.slice(i-60,i+40));}
console.log(`normal ${A.chunks.length} chunks ${A.ms} ms; prebuilt ${B.chunks.length} chunks ${B.ms} ms, state ${B.state}, fetches ${B.fetchCalls.length}; pb beacons: ${B.steps.filter(s=>s.startsWith('pb:')).slice(-3).join(' | ')}`);
assert.ok(!B.steps.some(s=>s.startsWith('pb:fallback')),'fallback: '+B.steps.filter(s=>s.startsWith('pb:')).join(' '));assert.equal(A.fetchCalls.length,0);assert.equal(B.chunks.length,A.chunks.length);
const kind=a=>a.array.constructor.name+(a.normalized?'n':'')+(a.isFloat16BufferAttribute?'h':'');const buf=a=>Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength);
let views=0;
// pack v2 'q1' (pb-size, Nov 30 2026): render attributes are quantised, so B equals A within the codec's bounds (scripts/island-pack-codec.cjs
// DEFAULT_OPTS: position <= 2^-10 m, normal <= 0.3 deg, colour <= 2^-13, uv <= 2^-15, other <= 2^-17); index, userData, gameplay data stay exact.
const packV=(()=>{try{const cur=JSON.parse(fs.readFileSync(path.join(ISLAND,'current.json'),'utf8'));return JSON.parse(fs.readFileSync(path.join(ISLAND,cur.comic,'packs/manifest5.json'),'utf8')).v;}catch{return 1;}})();
const qErr={position:0,normal:0,color:0,uv:0,other:0};
function within(a,b,k,tag){const x=a.array,y=b.array;assert.equal(x.length,y.length,tag+' '+k);const g=k==='position'||k==='normal'||k==='color'||k==='uv'?k:'other';
 const lim={position:2**-10+1e-6,color:2**-13+1e-9,uv:2**-15+1e-9,other:2**-17+1e-9}[g];
 if(g==='normal'){for(let i=0;i<x.length;i+=3){const l=Math.hypot(x[i],x[i+1],x[i+2]);if(l<1e-6)continue;const d=Math.acos(Math.min(1,(x[i]*y[i]+x[i+1]*y[i+1]+x[i+2]*y[i+2])/l))*180/Math.PI;if(d>qErr.normal)qErr.normal=d;}assert.ok(qErr.normal<0.3,tag+' normal '+qErr.normal);}
 else{for(let i=0;i<x.length;i++){const d=Math.abs(x[i]-y[i]);if(d>qErr[g])qErr[g]=d;}assert.ok(qErr[g]<=lim,tag+' '+k+' '+qErr[g]);}}
for(let i=0;i<A.chunks.length;i++){const a=A.chunks[i],b=B.chunks[i],ga=a.geometry,gb=b.geometry,tag=a.name.replace(a.material.uuid+':','');
 assert.equal(b.userData.mergeIndex,a.userData.mergeIndex);assert.equal(b.material.type,a.material.type);assert.equal(b.castShadow,a.castShadow);
 assert.deepEqual(Object.keys(gb.attributes).sort(),Object.keys(ga.attributes).sort(),tag);
 for(const k in ga.attributes){assert.equal(kind(gb.attributes[k]),kind(ga.attributes[k]),tag+' '+k);assert.equal(gb.attributes[k].itemSize,ga.attributes[k].itemSize);if(!buf(gb.attributes[k]).equals(buf(ga.attributes[k]))){assert.ok(packV>=2,tag+' '+k);within(ga.attributes[k],gb.attributes[k],k,tag);}}
 assert.equal(kind(gb.index),kind(ga.index));assert.ok(buf(gb.index).equals(buf(ga.index)),tag+' index');
 if(gb.attributes.position.array.buffer.byteLength>gb.attributes.position.array.byteLength)views++;
 assert.equal(JSON.stringify(b.userData.pieces),JSON.stringify(a.userData.pieces));assert.equal(b.userData.shadowCount,a.userData.shadowCount);assert.equal(JSON.stringify(b.userData.lampLod),JSON.stringify(a.userData.lampLod));
 assert.equal(!!b.onBeforeRender.toString().includes('setDrawRange'),!!a.onBeforeRender.toString().includes('setDrawRange'));
 assert.deepEqual(gb.boundingSphere.center.toArray(),ga.boundingSphere.center.toArray());}
console.log(packV>=2?`pack v${packV}: ${A.chunks.length}/${A.chunks.length} chunks within codec bounds (max error: position ${(qErr.position*1000).toFixed(3)} mm, normal ${qErr.normal.toFixed(3)} deg, colour ${qErr.color.toExponential(2)}, uv ${qErr.uv.toExponential(2)}, other ${qErr.other.toExponential(2)}); index + userData exact`:`bit-identical: ${A.chunks.length}/${A.chunks.length} chunks; ${views} are views into a shared bin`);
if(A.data.scene!==B.data.scene){const a=new Set(A.data.objList),b=new Set(B.data.objList);console.log('only normal:',A.data.objList.filter(x=>!b.has(x)).slice(0,8).map(x=>x.slice(0,140)));console.log('only prebuilt:',B.data.objList.filter(x=>!a.has(x)).slice(0,8).map(x=>x.slice(0,140)));}
for(const k of [...DATA,'propSpecs'])assert.equal(B.data[k],A.data[k],'final '+k);
// Dec 22 2026: two known differences, nothing else. (1) a few contact shades (tests/lib/seat-difference.cjs). (2) Coral Cay's strip decal: the small ground
// decals are laid clear of the boxes world.ts has at that step; GROUND-FIX corrects those at the end of a device build, the pack carries them corrected
// from the start, so the scatter falls a little differently and one strip finds room (image and snapshot mode agree: tests/snap-load.cjs).
// Jan 1 2027: four flowers of Coral Cay more find room for the same reason, since they are moved to the nearest grass (226da66d4). Measured: the plan asked again on
// the device build's own corrected boxes gives the pack's 150 flowers (2700 corners) instead of 146 (2628).
if(process.env.FI_TEST_Q){const f=l=>l.filter(x=>!/^Mesh,(island-grounding|decals-coral-cay-strips),/.test(x)).sort();const sh=l=>l.filter(x=>x.startsWith('Mesh,island-grounding,')).length;assert.deepEqual(f(B.data.objList),f(A.data.objList),'final scene but for the contact shade');console.log('contact shade tiles '+sh(A.data.objList)+' / '+sh(B.data.objList)+', feet '+A.feet.length+' / '+B.feet.length);}else{const {seatDifference,feetDifference}=require('./lib/seat-difference.cjs'),strip=x=>x.startsWith('Mesh,decals-coral-cay-strips,'),bloom=x=>x.startsWith('Mesh,decals-coral-cay-flowers,'),corners=l=>l.filter(bloom).map(x=>+x.split(',').at(-3)),n=l=>l.filter(strip).length;
 assert.equal(feetDifference(A.feet,B.feet),'','contact shades');assert.deepEqual([n(A.data.objList),n(B.data.objList)],[0,1],'the strip decal of Coral Cay');assert.deepEqual([corners(A.data.objList),corners(B.data.objList)],[[2628],[2700]],'the flowers of Coral Cay');
 assert.equal(seatDifference(A.data.objList.filter(x=>!bloom(x)),B.data.objList.filter(x=>!strip(x)&&!bloom(x))),'','final scene');}
console.log(`final scene: ${A.data.sceneObjects} non-chunk objects equal but for the known contact shades, one strip decal and four flowers; ${JSON.parse(A.data.propSpecs).length} prop specs equal`);
// prebuilt-2: the streamed island's fishing backdrop is LAZY: nothing at load; built from the packs on the first step (a fishing
// session), identical to the device build's backdrop of the same chunks; released at the session's end; built again next time.
if(!process.env.NUDGE){const isBd=o=>o.name.startsWith('fishing-backdrop-');let at0=0;B.scene.traverse(o=>{if(isBd(o))at0++;});assert.equal(at0,0,'backdrop meshes at load');
 const lz=B.fb.sharedBackdrop(B.scene);assert.equal(lz.lazy,true,'shared backdrop is lazy');assert.equal(B.fb.sharedBackdropReady(B.scene),true);
 if(process.env.FI_TEST_Q)for(const o of [...A.scene.children])if(o.name.startsWith('island-chunk-')&&o.userData.mergeIndex===undefined)A.scene.remove(o);/* the shore's own meshes: not in the packs, they stay as they are (focusMode.ts plan) */
 const ref=A.fb.createFishingBackdrop(A.scene);ref.step(Infinity);
 const build=async()=>{const t=Date.now();const f0=B.fetchCalls.length;lz.step();while(!lz.ready&&!lz.failed&&Date.now()-t<120000){await new Promise(r=>setTimeout(r,5));lz.step();}assert.ok(lz.ready,'lazy backdrop never ready: '+B.steps.filter(x=>x.startsWith('pb:backdrop')).join(' | '));return {ms:Date.now()-t,fetches:B.fetchCalls.length-f0};};
 const r1=await build();
 // prebuilt-3 (pack v2 'q1' x lazy backdrop): the backdrop's size test runs on the DECODED (quantised, <= 1 mm) positions, as the bake's
 // plan does (pb-size), so a few pieces near the size limit flip against the device build's exact positions: counts within 0.1 %, same
 // regions, and a rebuild is identical to the first build. v1 packs: identical to the device build, as before.
 const snapBd=()=>({stats:{...lz.stats},bufs:[...lz.meshes].map(([r,m])=>[r,...['position','color','normal'].map(a=>Buffer.from(buf(m.geometry.attributes[a])))])});
 if(packV>=2){for(const k of ['vertices','triangles','coarseTriangles'])assert.ok(Math.abs(lz.stats[k]-ref.stats[k])<=ref.stats[k]*1e-3,'backdrop '+k+' '+lz.stats[k]+' vs '+ref.stats[k]);assert.equal(lz.stats.pieces,ref.stats.pieces,'backdrop pieces');}
 else for(const k of ['vertices','triangles','coarseTriangles','pieces','kept','boxed','dropped'])assert.equal(lz.stats[k],ref.stats[k],'backdrop '+k);
 assert.deepEqual([...lz.meshes.keys()],[...ref.meshes.keys()]);const first=snapBd();
 if(packV<2)for(const [region,m] of ref.meshes){const g=lz.meshes.get(region).geometry,h=m.geometry;for(const a of ['position','color','normal'])assert.ok(buf(g.attributes[a]).equals(buf(h.attributes[a])),'backdrop '+region+' '+a);}
 const near=new Set(),from={x:103,z:-20};if(packV<2){lz.select(near,undefined,from);ref.select(near,undefined,from);for(const [region,m] of ref.meshes){const g=lz.meshes.get(region).geometry,h=m.geometry;assert.equal(g.drawRange.count,h.drawRange.count);assert.ok(buf(g.index).subarray(0,g.drawRange.count*4).equals(buf(h.index).subarray(0,h.drawRange.count*4)),'backdrop index '+region);}}
 lz.release();let after=0;B.scene.traverse(o=>{if(isBd(o))after++;});assert.equal(after,0,'released');assert.equal(lz.ready,false);
 const r2=await build();assert.equal(lz.builds,2);{const again=snapBd();assert.deepEqual(again.stats.vertices,first.stats.vertices);for(let i=0;i<first.bufs.length;i++)for(let k=1;k<4;k++)assert.ok(first.bufs[i][k].equals(again.bufs[i][k]),'rebuild identical '+first.bufs[i][0]);}lz.release();
 console.log(`lazy backdrop: none at load; built on demand in ${r1.ms} ms (${r1.fetches} pack reads), ${packV>=2?`within 0.1 % of the device build (${first.stats.vertices} vs ${ref.stats.vertices} vertices), rebuild identical`:`identical to the device build (${ref.stats.vertices} vertices)`}; released; rebuilt in ${r2.ms} ms`);}
console.log('prebuilt-image: ok');
})().catch(e=>{console.error(e);process.exit(1);});
