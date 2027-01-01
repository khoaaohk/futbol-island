#!/usr/bin/env node
// SNAPSHOT-MODE BAKE (Dec 1 2026, branch snap-bake, DOWNLOAD-ONLY-PLAN-DEC1.md P2 part a). Observes the bake's island build
// (scripts/bake-island-data.cjs bakeWorld, opts.snap = these hooks: exports of the material factories / patch functions and of a few
// builders are wrapped to RECORD, never to change anything) and emits what a phone needs to skip every static builder:
//   materials  {v:1, look, recipes:[{mat, recipe, params:{type, props, ops}, tex?, role?, nightSign?, use}], textures:{id: info}}
//              (lib/town/materialRecipes.ts builds a recipe; one per chunk `mat` key + the leftover meshes' materials)
//   handles    {v:1, look, lampSites, farmDecor, orchard, summitTreeSites, stationLanterns, cayArchLanterns, depthCrossings, trainMoved,
//              leftovers:[...mesh records], live:[...LIVE objects with their runtime constructors]}
//   leftovers  one pack in the existing codec (scripts/bake-island-packs.cjs encodePack, filter 'index-delta' = lossless), chunk key
//              'lo:<n>' = handles.leftovers[n]
// Files are content-addressed like the other data files (/island/p/<name>-<sha1>.json.gz, leftovers-<sha>.bin) and listed in the
// bake's world-index.json `files` (today's client reads only files['chunks-meta'] and files.gameplay: the new entries are ignored).
// usage: node scripts/bake-island-snap.cjs [--look=comic] [--out=<dir>]   (default: next to the current bake; standalone = one build)
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const base=path.resolve(__dirname,'..'),T=require('node:module').createRequire(base+'/package.json')('three');
const rel=f=>path.relative(base,f).replace(/\\/g,'/');
/** wrapped exports: module (relative, no extension) -> names */
const WATCH={'lib/graphics/groundTint':['applyGroundTint','tintGroundMesh'],'lib/graphics/islandWind':['patchIslandWind'],'lib/graphics/machineNightGlow':['patchMachineGlowPaint','patchGashaGlassNight'],
 'lib/graphics/clothWind':['patchClothWind'],'lib/graphics/farFade':['farFadeMaterial'],'lib/town/stadiumNight':['patchStadiumNight'],'lib/graphics/gashaponMesh':['gashaponGlassMaterial'],
 'lib/town/comicSummit':['summitHillMaterial'],'lib/graphics/pondWater':['createTrailMaterial','createPondBedMaterial','createPondWaterMaterial','createPondPadMaterial'],'lib/town/summitIsleWorld':['swayShader'],
 'lib/town/grounding':['groundingMaterial'],'lib/graphics/farmDecor':['createFarmDecor'],'lib/town/townDepth':['setDepthStreets'],'lib/town/parkingGarage':['buildParkingGarage'],'lib/graphics/umbrellaReaction':['createUmbrellaReaction']};
const HANDLE_FNS=new Set(['createFarmDecor','setDepthStreets','buildParkingGarage','createUmbrellaReaction']);
/** Capture hooks for bakeWorld(search, {snap}). Read-only: the build must give the same bytes with them (tests/snap-bake.cjs (e)). */
// snap-next: tex-load moved each family's drawing into a named closure that runs only on a miss (drawSignPlate inside sign(), ...):
// those frames are skipped so a picture is still identified by the builder that makes it (sign@, buildKitShopExterior@, ...).
const TEX_LOAD_WRAPPERS=new Set(['drawSignPlate','drawArcadeHalo','drawComicAtlas','drawKitShopLettering','drawMuseumLettering','drawPlazaFlagAtlas','parkingFloorTexture','parkingSignTexture','paintRipples']);
function createCapture(){
 const st={phase:'load',on:false,depth:0,info:new Map(),log:new Map(),texArgs:[],nightSigns:null,farmDecor:null,umbrellas:[],depthIn:null,depthCalls:0,sets:{},load:null,recFns:{}};
 // title-smooth (Dec 2): the builders run as generators; their `x__steps.next (<anonymous>)` frames are dropped and the stack cut at the default 10
 // frames, so a site reads as it did before the builders became generators (materials.json byte-identical to the base bake)
 const frames=()=>{const out=[],lim=Error.stackTraceLimit;Error.stackTraceLimit=60;let st;try{st=new Error().stack.split('\n');}finally{Error.stackTraceLimit=lim;}st=[st[0],...st.slice(1).filter(l=>!/__steps\.next \(<anonymous>\)$/.test(l))].slice(0,1+lim);for(const l of st.slice(3)){const m=l.match(/at (?:(.*?) \()?(\/[^():]+\.tsx?):\d+:\d+\)?$/);if(!m||!m[2].startsWith(base+'/lib/'))continue;const fn0=(m[1]||'?').replace(/^Object\./,'').replace(/__steps$/,'');/* title-smooth (Dec 2): a builder runs as its `fn__steps` generator (scripts/dev/title-smooth/stepify.cjs); the site keeps the builder name */if(TEX_LOAD_WRAPPERS.has(fn0))continue;out.push(fn0+'@'+rel(m[2]).replace(/^lib\//,''));if(out.length>=6)break;}return out;};
 const hook=proto=>Object.defineProperty(proto,'name',{configurable:true,get(){return '';},set(v){Object.defineProperty(this,'name',{value:v,writable:true,enumerable:true,configurable:true});if(st.on&&!st.info.has(this))st.info.set(this,{phase:st.phase,frames:frames()});}});
 const plain=v=>v===undefined?null:JSON.parse(JSON.stringify(v));
 const arg=x=>x&&x.isMaterial?{$seed:1}:x&&x.isTexture?{$tex:st.texArgs.push(x)-1}:plain(x);
 function record(name,a,r){
  if(name==='createFarmDecor'){st.farmDecor=a[1];return;}
  if(name==='setDepthStreets'){st.depthCalls++;st.depthIn=a[0]||null;st.depthInJson=a[0]?JSON.stringify(a[0]):null;return;}
  if(name==='buildParkingGarage'){st.nightSigns=a[0]&&a[0].nightSigns||null;return;}
  // snap-load: umbrella registrations made by the skipped builders (world.ts ~2173): the device registers the leftover canopy with the
  // same floor and the target boxes as register() computed them (the targets are chunk pieces in snapshot mode)
  if(name==='createUmbrellaReaction'&&r&&typeof r.register==='function'){const reg=r.register;r.register=function(mesh,floor,linked=[]){const out=reg.call(this,mesh,floor,linked);
   if(IN_REGION.has(st.phase))st.umbrellas.push({mesh,floor,boxes:linked.map(t=>{t.updateWorldMatrix(true,false);const b=new T.Box3().setFromObject(t).expandByScalar(.3);return [...b.min.toArray(),...b.max.toArray()];})});return out;};return;}
  if(name==='tintGroundMesh'){const m=a[0]&&a[0].material;if(m&&!st.log.has(m))st.log.set(m,[['applyGroundTint',plain(a[1])]]);return;}
  if(a[0]&&a[0].isMaterial&&(r===a[0]||r===undefined)&&name!=='farFadeMaterial'){const l=st.log.get(a[0])||[];l.push([name,...a.slice(1).map(arg)]);st.log.set(a[0],l);return;}
  if(r&&r.isMaterial&&!st.log.has(r))st.log.set(r,[[name,...a.map(arg)]]);}
 return {st,
  onModule(file,ex){const k=rel(file).replace(/\.tsx?$/,''),names=WATCH[k];if(!names)return;
   for(const n of names){const f=ex[n];if(typeof f!=='function')throw new Error('snap: '+k+'.'+n+' missing');st.recFns[n]=f;
    const w=function(...a){if(!st.on||(st.depth>0&&!HANDLE_FNS.has(n)))return f.apply(this,a);st.depth++;let r;try{r=f.apply(this,a);}finally{st.depth--;}record(n,a,r);return r;};
    try{ex[n]=w;}catch{throw new Error('snap: cannot wrap '+k+'.'+n);}}},
  begin(load){st.load=load;hook(T.Material.prototype);hook(T.Texture.prototype);hook(T.BufferGeometry.prototype);st.on=true;},
  beacon(step,scene){st.phase=step;if(scene&&(step===REGION[0]||step==='w:batch-prep')){const s=new Map();scene.traverse(o=>s.set(o,[...o.position.toArray(),...o.quaternion.toArray(),...o.scale.toArray()]));st.sets[step]=s;}},
  end(world,scene){st.on=false;delete T.Material.prototype.name;delete T.Texture.prototype.name;delete T.BufferGeometry.prototype.name;st.world=world;st.scene=scene;}};
}
// ---------------------------------------------------------------------------------------------------------------------------------
/** The skipped region (DOWNLOAD-ONLY-PLAN 'Ceiling spike': world.ts 684-2227): from the end of step cafe-school (beacon w:cafe-school)
 *  to the resume point (w:batch-prep). A thing made while the last beacon was one of these was made by a skipped builder. To skip the
 *  cafe-school step too, P2b adds a beacon after the ocean / shore (world.ts ~340) and puts it first here. */
const REGION=['w:cafe-school','w:streets-coast','w:greenhouse','w:market','w:coral-cay','w:comic-facades','w:summit-isle','w:summit-acts','w:train-rail','w:easel-etc','w:roads','w:elev-drape','w:town-depth','w:canopies'];
const IN_REGION=new Set(REGION);
const PRE_REGION=new Set(['load','w:begin']);// textures made before the region stay alive in snapshot mode (ocean ripples ...)
/** Recipe name: the factory / patch chain, else where the constructor ran (world.ts closures by name). */
function recipeName(ops,frames){
 if(ops.length)return ops.map(o=>o[0]).join('+');
 const f=frames[0]||'?',[fn,file]=f.split('@');
 if(file==='town/world.ts'){if(fn==='mat')return 'palette';if(fn==='sign')return 'signPlate';if(frames.some(x=>x.startsWith('buildArcadeNeon@')))return 'arcadeNeon';return 'world:'+(frames.find(x=>!x.startsWith('buildTownSteps'))||f).split('@')[0];}
 return 'ctor:'+file.replace(/\.tsx?$/,'')+':'+fn;}
/** Roles: the mutated singletons world.ts keeps by name (identified by where they were made + their settings; counts asserted). */
function roleOf(m,info){const fr=info?info.frames:[],inWorld=fr.length&&fr[0].endsWith('@town/world.ts'),em=m.emissive?m.emissive.getHexString():'';
 if(fr.some(x=>x.startsWith('buildArcadeNeon@')))return m.map?'arcadeNeonGlow':m.isMeshBasicMaterial&&m.vertexColors?'arcadeNeonGlass':null;
 if(inWorld&&fr[0].startsWith('mat@')&&m.color.getHexString()==='ffe8ae'&&em==='ffd294')return 'lampLens';
 if(inWorld&&!fr[0].startsWith('mat@')&&m.vertexColors&&em==='ffd294'&&!m.map)return 'windowPaint';
 if(em==='d3ac72')return 'gardenBedPaint';
 return null;}
const ROLE_COUNT={windowPaint:1,lampLens:1,gardenBedPaint:0/* Dec 30 2026: the comic beds' plants wear the town's shared paint (an own copy of it lost their greens: white lumps); only the classic look's plain balls have their own */,arcadeNeonGlass:1,arcadeNeonGlow:1};
/** Leftover classification: LIVE objects keep a small runtime constructor (they change after the build). */
const LIVE_RULES=[
 [/^train-tunnel$/,'trainTube','buildTrainWorld(...).tubeRoot (group train-tunnel: tube, plug, 20 catenary meshes sharing one 98k-vertex geometry)','tubeRoot is shown near the portals by train.update, boreDepth() reads it, catenary spans by catC/catSpan: P2b splits a tube + catenary constructor out of buildTrainWorld, fed by the track tables (no other builder)'],
 [/^southeast-ferry$/,'ferry','world.ts ~1380 ferry group (streets-coast step)','updateFerry moves it, setFerryLockHovered / lock particles; Town.tsx reads world.ferry / ferryBounds: keep its build lines running'],
 [/^plaza-flags$/,'plazaFlags','createPlazaFlags(...) (plazaFlags.ts)','cloth flags: poles[] read by Town.tsx (kick, flag animation), propSpecs (baked final): keep createPlazaFlags'],
 [/^stadium-roof-/,'stadiumRoofs','buildStadium(...).roofFade (stadiumWorld.ts)','per-frame roof fade (stadiumRoofs.update Town.tsx:2754) + landable roofCanopies: keep a roof-only constructor'],
 [/^stadium-goal-nets$/,'stadiumNets','buildStadium(...).goalNets','world.ts:2642 net kick reactions move the net vertices: keep'],
 [/^stadium-night-(lamps|glow)$/,'stadiumLights','buildStadiumLights(...) lamps + glow (stadiumLights.ts)','lamps mesh propRuns (world.ts:2636 kick props), night glow ShaderMaterial (module glowMaterial), lampSites: keep the lamps/glow part'],
];
/** LIVE handles with no leftover mesh of their own (their geometry is in the chunks) */
const LIVE_EXTRA=[
 {id:'cafe',ctor:'buildSeasideCafe(...).drawFixtures (seasideCafeWorld.ts)',why:'café chalkboard redraw Town.tsx:2899 (SIGNS row 28): split the chalkboard canvas + drawFixtures out of the café builder'},
 {id:'train',ctor:'buildTrainWorld(...) update / boreDepth / dispose / movedProps',why:'world.ts:2688-2694 updateCoralCay + Town.tsx:747,1609 call train.update / boreDepth; addMoved is a COUNT read only by tests/train-track.cjs (handles.trainMoved)'},
 {id:'arcadeNeonRanges',ctor:'buildArcadeNeon strokes -> ranges (world.ts ~251-275, a closure)',why:'the flicker (applyArcadeNeon) needs each letter\'s vertex range in the tube chunk; not captured by this bake (a closure local): P2b exports the stroke maths as a pure function or the bake reads it through one'},
];
function liveOf(o){for(let c=o;c;c=c.parent)for(const [re,id,ctor,why] of LIVE_RULES)if(re.test(c.name))return {id,ctor,why};return null;}
const num=a=>Array.from(a);
function assemble(r,cap,look){
 const {st}=cap,{PM,PD,load,scene,world,keyCtx,meta,chunks}=r;
 // 1. leftovers: drawables alive now, not chunks, made by a skipped builder (in the scene at the resume point, or geometry made in the
 //    region and added later, e.g. the train tube at world.ts:2492), not there at the region start; + their new ancestor groups; +
 //    objects made before the region that the region moved (train push-out world.ts:2160)
 const pre=st.sets[REGION[0]],atPrep=st.sets['w:batch-prep'];if(!pre||!atPrep)throw new Error('snap: region beacons not seen');
 const gphase=g=>(st.info.get(g)||{}).phase,left=[],groups=new Set(),moved=[];
 const skip=o=>o.name.startsWith(PM.CHUNK_PREFIX)||o.name.startsWith('fishing-backdrop-');
 scene.traverse(o=>{if(skip(o))return;if(pre.has(o)){const t=pre.get(o),n=[...o.position.toArray(),...o.quaternion.toArray(),...o.scale.toArray()];if(atPrep.has(o)&&t.some((v,i)=>v!==n[i])&&(o.isMesh||o.isLine||o.isPoints||o.isGroup))moved.push(o);return;}
  if(!(o.isMesh||o.isLine||o.isPoints))return;if(!atPrep.has(o)&&!IN_REGION.has(gphase(o.geometry)))return;left.push(o);
  for(let c=o.parent;c&&c!==scene&&!pre.has(c);c=c.parent)groups.add(c);});
 // 2. material order: chunk materials (= today's keys, unchanged) then leftover materials
 const order=[...keyCtx.order];for(const o of left)if(!liveOf(o))for(const m of [].concat(o.material))if(m&&!order.includes(m))order.push(m);
 const ctx={order},keys=PM.materialKeys(order),chunkKeys=PM.materialKeys(keyCtx.order);
 for(const [m,k] of chunkKeys)if(keys.get(m)!==k)throw new Error('snap: chunk material key moved '+k);
 const metaKeys=new Set(meta.map(c=>c.mat));for(const k of metaKeys)if(![...chunkKeys.values()].includes(k))throw new Error('snap: meta mat key without material '+k);
 // 3. textures: live (made before the region) or by first use
 const R=load('lib/town/materialRecipes.ts');const texId=new Map(),textures={};
 const texSettings=t=>({tex:t.isCanvasTexture?'canvas':t.isDataTexture?'data':'tex',name:t.name,mapping:t.mapping,wrap:[t.wrapS,t.wrapT],mag:t.magFilter,min:t.minFilter,fmt:t.format,type:t.type,cs:t.colorSpace,flipY:t.flipY,mips:t.generateMipmaps,pma:t.premultiplyAlpha,rep:[t.repeat.x,t.repeat.y],off:[t.offset.x,t.offset.y],ctr:[t.center.x,t.center.y],rot:t.rotation,ud:JSON.parse(JSON.stringify(t.userData||{}))});
 const idOf=(t,first)=>{let id=texId.get(t);if(!id){const i=st.info.get(t)||{phase:'load',frames:[]};id=first;texId.set(t,id);
   const img=t.image;textures[id]={users:0,phase:i.phase,...(img&&img.width!==undefined?{w:img.width,h:img.height}:{}),cls:t.isCanvasTexture?'CanvasTexture':t.isDataTexture?'DataTexture':'Texture',settings:texSettings(t),site:i.frames.slice(0,4)};}
  textures[id].users++;return id;};
 // 4. recipes
 const chunkSet=new Set(keyCtx.order),leftSet=new Set();for(const o of left)if(!liveOf(o))for(const m of [].concat(o.material))leftSet.add(m);
 // materials the world hands out by name (world.stadiumGateSign ...): role = that field
 const worldRole=new Map();for(const [k,v] of Object.entries(world))if(v&&v.isMaterial)worldRole.set(v,k);
 const signIdx=new Map((st.nightSigns||[]).map((m,i)=>[m,i])),roles={},recipes=[],unresolved=[];
 for(const m of order){const key=keys.get(m),info=st.info.get(m)||{phase:'?',frames:[]};let ops=(st.log.get(m)||[]).map(o=>o.map(x=>x&&typeof x==='object'&&'$tex' in x&&typeof x.$tex==='number'?{$tex:'@'+x.$tex}:x));
  const props=R.materialProps(m),slots=R.materialTextures(m),tex={};
  for(const [slot,t] of Object.entries(slots))tex[slot]=idOf(t,key+'/'+slot);
  ops=ops.map(o=>o.map(x=>x&&typeof x==='object'&&typeof x.$tex==='string'&&x.$tex.startsWith('@')?{$tex:idOf(st.texArgs[+x.$tex.slice(1)],key+'/arg')}:x));
  // a module-local patch the wrappers cannot see (summit tree sway): identify it by trying the zero-argument patches on a seed
  // a no-argument client factory called inside its own module (grounding.ts groundingMaterial): named by the constructor's frame
  const fn0=(info.frames[0]||'').split('@')[0];if(!ops.length&&R.RECIPE_FNS[fn0]&&R.RECIPE_FNS[fn0].kind==='factory'&&R.RECIPE_FNS[fn0].fn.length===0)ops=[[fn0]];
  const own=Object.prototype.hasOwnProperty.call(m,'onBeforeCompile');
  if(own&&!ops.length){const want=m.customProgramCacheKey();for(const [n,e] of Object.entries(R.RECIPE_FNS)){if(e.kind!=='patch'||n==='applyGroundTint'||n==='patchStadiumNight')continue;const s=new m.constructor();try{e.fn(s);}catch{continue;}if(s.customProgramCacheKey()===want&&String(s.onBeforeCompile)===String(m.onBeforeCompile)){ops=[[n]];break;}}if(!ops.length)unresolved.push(key);}
  const e={mat:key,recipe:recipeName(ops,info.frames),params:{type:m.type,props,ops}};if(Object.keys(tex).length)e.tex=tex;
  const role=roleOf(m,info)||worldRole.get(m);if(role){e.role=role;roles[role]=(roles[role]||0)+1;}
  if(signIdx.has(m))e.nightSign={base:m.emissiveIntensity,i:signIdx.get(m)};
  e.use=chunkSet.has(m)&&leftSet.has(m)?'both':chunkSet.has(m)?'chunk':'leftover';recipes.push(e);}
 for(const [k,n] of Object.entries(ROLE_COUNT))if((roles[k]||0)!==n)throw new Error(`snap: role ${k} found ${roles[k]||0}, want ${n}`);
 const signsElsewhere=(st.nightSigns||[]).filter(m=>!keys.has(m)).length;
 // snap-load (P2b): ONE texture id scheme reaches the device. Each table texture also carries `atlas` = the picture loader's id
 // (tex-bake / tex-load: tex:<family>:<instance>; sign plates tex:sign:<slug of the text drawn>, ~n for repeats in build order,
 // counted over EVERY sign plate the build makes) and, for a plain sign plate, `draw` = what world.ts sign() painted (the device's
 // standalone drawer when the picture loader is off). The table key (material key + slot) stays the key materials refer to.
 {const slug=x=>String(x).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'x';
  const signTex=[];for(const [o,i] of st.info)if(o&&o.isTexture&&o.image&&o.image.__seq!==undefined&&(i.frames[0]||'').startsWith('sign@town/world.ts'))signTex.push(o);
  signTex.sort((a,b)=>a.image.__seq-b.image.__seq);const count=new Map(),signId=new Map();
  for(const t of signTex){const texts=t.image.__ops.filter(o=>o[0]==='text').map(o=>o[1]),base='tex:sign:'+(texts.length?slug(texts.join(' ')):'blank'),n=(count.get(base)||0)+1;count.set(base,n);signId.set(t,n>1?base+'~'+n:base);}
  const ATLAS={buildKitShopExterior:'tex:kitshop:lettering',buildArcadeNeon:'tex:arcade-neon:halo',buildMuseumExterior:'tex:museum:lettering',buildSeasideCafe:'tex:cafe:signs',dressBeachesComic:'tex:comic-beach:atlas',
   finishComicFacades:'tex:comic-facades:atlas',dressPlazasComic:'tex:comic-plaza:atlas',dressMatchdayComic:'tex:comic-matchday:atlas',dressHarbourComic:'tex:comic-harbour:atlas',dressParksComic:'tex:comic-park:atlas',createWaterRipples:'tex:ripple:sea',
   buildParkingGarage:t=>t.image.height===1024?'tex:parking:floor':'tex:parking:signs',boardMaterial:t=>t.image.height===1280?'tex:rail-comic:atlas':process.env.FI_STADIUM2==='1'?'tex:station-board:atlas:s2'/* merge-a: trainWorld.ts S2_BOARD_ID (the 7-row switch-on sheet) */:'tex:station-board:atlas'};
  // the stadium redraws its gate plate with a measured layout: the Node canvas stub measures differently, so its text list differs from
  // the browser's (tex-bake captured 'Stadium' twice): the browser's id, checked against the tex-bake manifest by tests/snap-load.cjs
  const ATLAS_FIX={'tex:sign:drip-fc-stadium-drip-fc-stadium':'tex:sign:drip-fc-stadium-drip-fc-stadium-stadium'};
  const seen=new Map();
  for(const [t,id] of texId){const e=textures[id],fn=(e.site[0]||'').split('@')[0];let a=signId.get(t);
   if(!a){const r=ATLAS[fn];a=typeof r==='function'?r(t):r;}
   if(a&&ATLAS_FIX[a])a=ATLAS_FIX[a];
   if(!a)throw new Error('snap: texture without an atlas id '+id+' '+e.site[0]);if(seen.has(a))throw new Error('snap: atlas id twice '+a);seen.set(a,id);e.atlas=a;
   const ops=t.image&&t.image.__ops;if(signId.has(t)&&ops&&ops.length===2&&ops[0][0]==='rect'&&ops[1][0]==='text')e.draw={k:'sign',text:ops[1][1],bg:ops[0][1],ink:ops[1][2],font:ops[1][3]};
   if(!e.draw)for(const [f,b] of [['buildStadium@','stadium'],['buildSeasideCafe@','cafe'],['buildTrainWorld@','train'],['buildArcadeNeon@','neon']])if(e.site.some(x=>x.startsWith(f))){e.from=b;break;}}}
 // 5. handles
 let lampSites=null;scene.traverse(o=>{if(o.userData&&Array.isArray(o.userData.lampSites))lampSites=o.userData.lampSites;});
 if(!lampSites)throw new Error('snap: no lampSites');const tail=lampSites.slice(-4),want=[];for(const x of [81.5,90.5])for(const z of [-61.4,-56.6])want.push({x,z,ground:.085,poolWidth:13,poolDepth:10});
 if(process.env.FI_SHORE==='1')tail.forEach((l,i)=>{/* the raised town: the page lifts these four itself */if(l.ground>=want[i].ground&&l.ground<want[i].ground+8)want[i].ground=l.ground;});if(JSON.stringify(tail)!==JSON.stringify(want))throw new Error('snap: lampSites tail is not the world.ts:2558 literal');
 const TA={Float32Array:'f32',Float64Array:'f64',Uint32Array:'u32',Uint16Array:'u16',Uint8Array:'u8',Int32Array:'i32',Int16Array:'i16',Int8Array:'i8'};
 /** plain JSON; typed arrays as {$ta, b64} (lib/town/snapData.ts decodeSnapValue); functions / Object3D / materials refused */
 const plain=(v,p='')=>{if(v===null||v===undefined)return null;const ty=typeof v;if(ty==='number'||ty==='string'||ty==='boolean')return v;if(ty==='function')throw new Error('snap: handle has a function at '+p);
  if(ArrayBuffer.isView(v)){const t=TA[v.constructor.name];if(!t)throw new Error('snap: typed '+v.constructor.name);return {$ta:t,b64:Buffer.from(v.buffer,v.byteOffset,v.byteLength).toString('base64')};}
  if(v.isObject3D||v.isMaterial||v.isTexture||v.isBufferGeometry)throw new Error('snap: handle holds a three object at '+p);
  const tag=Object.prototype.toString.call(v);if(tag==='[object Map]'||tag==='[object Set]')throw new Error('snap: handle holds a '+tag+' at '+p);
  if(Array.isArray(v))return v.map((x,i)=>plain(x,p+'.'+i));const o={};for(const k of Object.keys(v)){if(v[k]===undefined)continue;o[k]=plain(v[k],p+'.'+k);}return o;};
 let regionGlowSpots=null;scene.traverse(o=>{if(o.userData&&Array.isArray(o.userData.regionGlowSpots))regionGlowSpots=o.userData.regionGlowSpots;});
 if(!regionGlowSpots)throw new Error('snap: no regionGlowSpots (world.ts night-glow)');
 const SI=load('lib/town/summitIsleWorld.ts'),TW=load('lib/town/trainWorld.ts'),CC=load('lib/town/coralCayWorld.ts');
 if(!st.depthIn)throw new Error('snap: setDepthStreets never called');
 const handles={v:1,look,
  lampSites:plain(lampSites.slice(0,-4)),farmDecor:plain(st.farmDecor),westPark:plain(world.westPark,'westPark'),stadium:plain(world.stadium,'stadium'),summitTreeSites:plain(SI.SUMMIT_TREE_SITES),
  glowSpots:plain(regionGlowSpots),  stationLanterns:plain(TW.STATION_LANTERNS),cayArchLanterns:plain(CC.CAY_ARCH_LANTERNS),depthCrossings:plain(st.depthIn.crossings),trainMoved:world.train?world.train.movedProps():0,
  leftovers:[],live:[]};
 // the depth field itself is NOT shipped: townDepth.ts Streets holds closures (Outline.inside / dist / arcAt, Bins.get); the device
 // recomputes it once from 'pre' data + depthCrossings (as image mode does at world.ts:2230; exact, tests/snap-bake.cjs (c))
 // 6. leftover records + pack chunks
 const kindOf=a=>({Float32Array:'f32',Uint16Array:'u16',Uint32Array:'u32',Int16Array:'i16',Uint8Array:'u8',Int8Array:'i8',Int32Array:'i32'})[a.array.constructor.name];
 const sec=a=>({t:kindOf(a),bytes:new Uint8Array(a.array.buffer,a.array.byteOffset,a.array.byteLength),length:a.array.length});
 const packChunks=[],liveSeen=new Map(),tf=o=>({pos:o.position.toArray(),quat:o.quaternion.toArray(),scale:o.scale.toArray(),world:num(o.matrixWorld.elements)});
 const pathOf=o=>PD.objectPath(scene,o).join('/'),depthOf=o=>{let d=0;for(let c=o;c&&c!==scene;c=c.parent)d++;return d;};
 for(const g of [...groups].sort((a,b)=>depthOf(a)-depthOf(b))){const live=liveOf(g);if(live&&!liveSeen.has(live.id))liveSeen.set(live.id,{id:live.id,why:live.why,ctor:live.ctor,objects:[]});if(live)liveSeen.get(live.id).objects.push(pathOf(g));
  handles.leftovers.push({kind:'group',path:pathOf(g),type:g.type,name:g.name,parent:g.parent===scene?'':pathOf(g.parent),...tf(g),vis:g.visible,ro:g.renderOrder,fc:g.frustumCulled,ud:Object.keys(g.userData||{}),...(live?{live:live.id}:{})});}
 for(const o of moved)handles.leftovers.push({kind:'moved',path:pathOf(o),type:o.type,name:o.name,parent:o.parent===scene?'':pathOf(o.parent),...tf(o),vis:o.visible,ro:o.renderOrder,fc:o.frustumCulled,ud:[]});
 /* PLAY (Dec 27 2026): the tiles of one mesh (comicHeatTrim.ts comicTiles: the contact shade, 20 tiles) share ONE vertex list on the device.
  * A pack has no shared lists, so every tile carried all 25,428 vertices of the island: 1.14 of the pack's 1.21 MB on the wire and 11 MB
  * more on the graphics chip. A tile now keeps only the vertices its triangles use, in their old order (the same corners, triangles and
  * triangle order; tests/snap-bake.cjs (d)); its box is its own box, as on the device. */
 const ownVertices=g=>{if(!g||!g.index||!(g.userData&&g.userData.tileOf))return g;const I=g.index,n=g.attributes.position.count,to=new Int32Array(n).fill(-1);let c=0;for(let i=0;i<I.count;i++)to[I.getX(i)]=0;for(let v=0;v<n;v++)if(to[v]===0)to[v]=c++;if(c===n)return g;
  const t=new T.BufferGeometry();for(const k in g.attributes){const a=g.attributes[k],s=a.itemSize,out=new a.array.constructor(c*s);for(let v=0;v<n;v++)if(to[v]>=0)for(let j=0;j<s;j++)out[to[v]*s+j]=a.array[v*s+j];t.setAttribute(k,new T.BufferAttribute(out,s,a.normalized));}
  const ix=c>65535?new Uint32Array(I.count):new Uint16Array(I.count);for(let i=0;i<I.count;i++)ix[i]=to[I.getX(i)];t.setIndex(new T.BufferAttribute(ix,1));t.groups=g.groups;t.drawRange=g.drawRange;t.morphAttributes=g.morphAttributes;t.boundingSphere=g.boundingSphere;return t;};
 for(const o of left){const p=pathOf(o),live=liveOf(o),g=live?o.geometry:ownVertices(o.geometry),mats=[].concat(o.material).map(m=>keys.get(m));
  const rec={kind:'mesh',path:p,type:o.type,name:o.name,parent:o.parent===scene?'':pathOf(o.parent),...tf(o),
   cast:o.castShadow,recv:o.receiveShadow,vis:o.visible,ro:o.renderOrder,fc:o.frustumCulled,ud:Object.keys(o.userData||{}),made:gphase(o.geometry)};
  {const v={};for(const [k,x] of Object.entries(o.userData||{}))if(['boolean','number','string'].includes(typeof x))v[k]=x;if(Object.keys(v).length)rec.udv=v;}/* snap-load: plain userData values (ownDraw, depthOwn ...) */
  if(live){rec.live=live.id;if(!liveSeen.has(live.id))liveSeen.set(live.id,{id:live.id,why:live.why,ctor:live.ctor,objects:[]});liveSeen.get(live.id).objects.push(p);handles.leftovers.push(rec);continue;}
  rec.mat=Array.isArray(o.material)?mats:mats[0];
  const bad=!g||!g.attributes||!g.attributes.position||o.isInstancedMesh||Object.values(g.attributes).some(a=>a.isInterleavedBufferAttribute)||(g.morphAttributes&&Object.keys(g.morphAttributes).length);
  if(bad)throw new Error('snap: leftover not bakeable (add a LIVE rule): '+p);
  rec.chunk='lo:'+packChunks.length;const attributes={};for(const k in g.attributes){const a=g.attributes[k];attributes[k]={...sec(a),itemSize:a.itemSize,normalized:!!a.normalized};}
  if(!g.boundingSphere)g.computeBoundingSphere();const bb=new T.Box3().setFromBufferAttribute(g.attributes.position);
  packChunks.push({key:rec.chunk,count:g.attributes.position.count,attributes,index:g.index?sec(g.index):null,draw:g.drawRange.start||g.drawRange.count!==Infinity?[g.drawRange.start,g.drawRange.count]:undefined,groups:g.groups.length?g.groups:undefined,
   sphere:[...g.boundingSphere.center.toArray(),g.boundingSphere.radius],box:[...bb.min.toArray(),...bb.max.toArray()]});
  handles.leftovers.push(rec);}
 for(const x of LIVE_EXTRA)if(!liveSeen.has(x.id))liveSeen.set(x.id,{...x,objects:[]});
 handles.umbrellas=st.umbrellas.map(u=>{if(!u.mesh.parent)throw new Error('snap: umbrella canopy not in the scene');const fl=u.floor;return {path:pathOf(u.mesh),floor:typeof fl==='number'?fl:null,boxes:u.boxes,radius:u.mesh.geometry&&u.mesh.geometry.type==='ConeGeometry'?u.mesh.geometry.parameters.radius:2};});
 handles.live=[...liveSeen.values()];
 const table={v:1,look,recipes,textures,nightSignsN:(st.nightSigns||[]).length};
 return {table,handles,packChunks,left,order,keys,unresolved,signsElsewhere,depthInput:st.depthIn,depthInJson:st.depthInJson,depthCalls:st.depthCalls,texById:new Map([...texId].map(([t,id])=>[id,t])),farmDecorLive:st.farmDecor,nightSigns:st.nightSigns,lampSitesLive:lampSites};
}
/** Writes materials / handles (json + content-hashed .json.gz) and the leftovers pack into `out`; returns world-index entries. */
function writeSnapFiles(s,out){const P=require('./bake-island-packs.cjs');fs.mkdirSync(out,{recursive:true});const files={};
 for(const [name,obj] of [['materials',s.table],['handles',s.handles]]){const raw=Buffer.from(JSON.stringify(obj)),gz=require('./island-gzip.cjs').gzipIsland(raw),sha1=crypto.createHash('sha1').update(raw).digest('hex').slice(0,12),file=`${name}-${require('./island-gzip.cjs').nameOf(gz)}.json.gz`;
  fs.writeFileSync(path.join(out,name+'.json'),raw);fs.writeFileSync(path.join(out,file),gz);files[name]={file,raw:raw.length,gzip:gz.length,sha1};}
 // snap-next: the chunks' codec 'q1' (quantised f32 on a per-chunk 2^-e grid, dedupe: ~1 mm) by default; FI_SNAP_LOSSLESS=1 = 'index-delta'
 const filter=process.env.FI_SNAP_LOSSLESS==='1'?'index-delta':'q1';
 const raw=P.encodePack(s.packChunks,{filter}),gz=require('./island-gzip.cjs').gzipIsland(raw),sha1=crypto.createHash('sha1').update(raw).digest('hex').slice(0,12),file=`leftovers-${require('./island-gzip.cjs').nameOf(gz)}.bin`;
 fs.writeFileSync(path.join(out,file),gz);files.leftovers={file,raw:raw.length,gzip:gz.length,sha1,kind:'pack',filter,chunks:s.packChunks.length};
 return files;}
/** Adds the snap entries to a bake folder's world-index.json (and moves the files to the shared /island/p/ like restable does). */
function addToWorldIndex(out,files,{root=path.resolve(out,'../..'),shared=true}={}){const wiPath=path.join(out,'world-index.json'),wi=JSON.parse(fs.readFileSync(wiPath,'utf8'));
 for(const [name,e] of Object.entries(files)){const f={...e};if(shared){const pd=path.join(root,'p');fs.mkdirSync(pd,{recursive:true});const from=path.join(out,e.file),to=path.join(pd,e.file);if(!fs.existsSync(to))fs.copyFileSync(from,to);fs.rmSync(from,{force:true});f.file='/island/p/'+e.file;}wi.files[name]=f;}
 fs.writeFileSync(wiPath,JSON.stringify(wi,null,1));return wi;}
module.exports={createCapture,assemble,writeSnapFiles,addToWorldIndex,WATCH,LIVE_RULES,LIVE_EXTRA,ROLE_COUNT,REGION};
if(require.main===module)(async()=>{
 const args=process.argv.slice(2),look=(args.find(a=>a.startsWith('--look='))||'--look=comic').slice(7);
 const D=require('./bake-island-data.cjs'),cap=createCapture(),t0=Date.now(),r=await D.bakeWorld('?look='+look,{snap:cap});const s=assemble(r,cap,look);
 let out=(args.find(a=>a.startsWith('--out='))||'').slice(6);if(!out)out=path.join(base,'public/island/_snap-'+look);
 const files=writeSnapFiles(s,out);
 console.log(`snap ${look}: ${s.table.recipes.length} recipes (${s.table.recipes.filter(e=>e.use!=='leftover').length} chunk), ${Object.keys(s.table.textures).length} textures, leftovers ${s.handles.leftovers.length} (${s.packChunks.length} baked, live ${s.handles.live.map(l=>l.id+' '+l.objects.length).join(', ')}), unresolved ${s.unresolved.length} ${s.unresolved.join(' ')}, ${((Date.now()-t0)/1000).toFixed(0)} s`);
 for(const [k,e] of Object.entries(files))console.log(`  ${k}: raw ${e.raw} B, gzip ${e.gzip} B -> ${e.file}`);
})().catch(e=>{console.error(e);process.exit(1);});
