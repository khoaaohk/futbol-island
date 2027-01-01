#!/usr/bin/env node
// SNAPSHOT-MODE BAKE ORACLE (Dec 1 2026, snap-bake; DOWNLOAD-ONLY-PLAN-DEC1.md P2a). Node only, no browser. Builds the island with the
// snap capture (scripts/bake-island-snap.cjs), writes the files, READS THEM BACK and checks:
//  (a) every chunk's `mat` key has a table entry
//  (b) every recipe rebuilt by lib/town/materialRecipes.ts has the device-built material's signature / fingerprint, the same stable key
//      (rank included, same order) and the same customProgramCacheKey() and onBeforeCompile source
//  (c) handles (lib/town/snapData.ts decodeSnapValue) deep-equal what the builders produced; the depth grid recomputed from the inputs
//      + handles.depthCrossings equals the device's (and its Node cost)
//  (d) leftovers decoded from the pack equal the device meshes bit for bit (attributes, index, groups, draw range, transforms, material),
//      also through the reference consumer snapData.placeLeftovers
//  (e) a build WITHOUT the capture gives the same chunks / gameplay / chunks-meta (today's files unchanged), and a second captured
//      build gives byte-identical snap files (SNAP_QUICK=1 skips the second captured build)
//  (f) completeness: every name the code after the resume point reads that the skipped region makes or changes
//      (scripts/snap-region-scan.cjs) is covered by table / handles / leftovers / baked data / a LIVE constructor / a stated reason
// usage: node --expose-gc --max-old-space-size=6144 tests/snap-bake.cjs      (~5-7 min; SNAP_QUICK=1 ~4 min)
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const base=path.resolve(__dirname,'..'),T=require('node:module').createRequire(base+'/package.json')('three');
const D=require('../scripts/bake-island-data.cjs'),S=require('../scripts/bake-island-snap.cjs'),SCAN=require('../scripts/snap-region-scan.cjs');
const QUICK=process.env.SNAP_QUICK==='1',sha=b=>crypto.createHash('sha1').update(b).digest('hex').slice(0,12),gc=()=>global.gc&&global.gc();
const fails=[];const check=(ok,msg)=>{console.log((ok?'  ok   ':'  FAIL ')+msg);if(!ok)fails.push(msg);};
/** deep equality across realms: numbers ===, typed arrays by type + bytes, undefined fields = absent (JSON drops them) */
function diff(a,b,p='',out=[]){if(out.length>5)return out;
 if(ArrayBuffer.isView(a)||ArrayBuffer.isView(b)){if(!ArrayBuffer.isView(a)||!ArrayBuffer.isView(b)||a.constructor.name!==b.constructor.name||Buffer.compare(Buffer.from(a.buffer,a.byteOffset,a.byteLength),Buffer.from(b.buffer,b.byteOffset,b.byteLength))!==0)out.push(p+': typed');return out;}
 if(a===null||b===null||typeof a!=='object'||typeof b!=='object'){if(!(a===b||(a===null&&b===undefined)||(a===undefined&&b===null)))out.push(p+': '+JSON.stringify(a)+' vs '+JSON.stringify(b));return out;}
 if(Array.isArray(a)!==Array.isArray(b)){out.push(p+': array?');return out;}
 const keys=new Set([...Object.keys(a).filter(k=>a[k]!==undefined&&typeof a[k]!=='function'),...Object.keys(b).filter(k=>b[k]!==undefined&&typeof b[k]!=='function')]);
 for(const k of keys)diff(a[k],b[k],p+'.'+k,out);return out;}
const bytesOf=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
function chunkDigest(chunks){const h=crypto.createHash('sha1');for(const c of chunks){const g=c.geometry;for(const k of Object.keys(g.attributes).sort())h.update(k).update(bytesOf(g.attributes[k].array));if(g.index)h.update(bytesOf(g.index.array));h.update(c.material.type);}return h.digest('hex').slice(0,12);}
/** what each name the region makes / changes is, once the region is skipped (f) */
const COVER={
 // snap-load / snap-next: the device's OWN snapshot state (decision + LIVE objects of snapRegion), declared between the static region and
 // the resume point: not something a skipped builder makes
 snapIn:'device: snapshot decision (world.ts snapIn, null = static region)',snapLive:'device: snapRegion LIVE objects by name (placeSnapLeftovers)',
 // made in the region, read after the resume point
 ar:'const: KNOCKOUT_ROOF alias (P2b keeps the line)',neon:'shadowed: world.ts:2442 reads a destructured local of the same name',gh:'shadowed: world.ts:2286 local',
 ferry:'live:ferry',lockMaterial:'live:ferry',updateFerry:'live:ferry',destinations:'baked:pre',gardenPlantMaterials:'table: role gardenBedPaint, empty in the comic look since 6e3e1c5fc (checked below)',old:'shadowed: world.ts mergeBatches reads the parameter of its own arrow (order.forEach((old,i)=>..)); the region\'s two are consts inside blocks',
 coralCay:'handles.farmDecor (coralCay.farmDecor, world.ts:2503, is its only read)',cafe:'live:cafe',westPark:'handles.westPark',plazaFlags:'live:plazaFlags',
 stadium:'handles.stadium',stadiumRoofs:'live:stadiumRoofs',stadiumGateSign:'table:role stadiumGateSign',stadiumGoalNets:'live:stadiumNets',stadiumLights:'live:stadiumLights (+ its lamp sites in handles.lampSites)',
 train:'live:trainTube + live:train (+ handles.trainMoved)',roadJunctions:'baked:pre',signalHeads:'baked:pre',squareArrival:'baked:pre',arcadeDoor:'baked:pre',roofObstacles:'baked:pre',canopies:'baked:pre',
 registerDepth:'stub: P2b hoists registerDepth with depthCrossings = handles.depthCrossings',depth:'stub: const depth=depthStreets() (pure; P2b keeps the line)',
 windowSources:'table: the 4 palette recipes of world.ts:1983 (P2b: mat(colour) from the table)',windowPaint:'table:role windowPaint',lampLens:'table:role lampLens',
 lampSites:'handles.lampSites',regionGlow:'handles.glowSpots (night-glow: the device build records its region spots; snapshot mode restores COMIC_GLOW_SPOTS from the handles)',signStates:'table:nightSign (signStates = recipes with nightSign, in nightSign.i order)',bakedData:'image mode itself (P2b keeps the line)',
 // made before the region, changed inside it, read after the resume point
 box:'closure kept (cleanup builds its own props with it)',put:'closure kept',softLowTier:'region-only argument',softFar:'region-only state (reset by softly)',softBoxOpts:'region-only state (restored by softly / prop)',propTag:'region-only state (restored by prop)',
 town:'leftovers pack + chunks',obstacles:'baked:pre',buildings:'baked:pre',surfaceAreas:'baked:pre',walkSurfaces:'baked:pre',assets:'baked:pre',landingExclusions:'baked:pre',roads:'baked:pre',railAudit:'baked:pre',
 textures:'P2b pushes the table textures (dispose / glow registries)',materials:'P2b pushes the table materials (dispose / batch registries)',
 arcadeNeonGlow:'table:role arcadeNeonGlow',arcadeNeonGlass:'table:role arcadeNeonGlass',arcadeNeonRanges:'live:arcadeNeonRanges (GAP: not captured, see handles.live)',
 cx:'shadowed: world.ts:2266 local',cz:'shadowed: world.ts:2266 local',palette:'table (palette recipes); cleanup mat() calls still add entries (closure kept)',
};
(async()=>{
 const t0=Date.now(),out=path.join(base,'public/island/_snap-test'),out2=path.join(base,'public/island/_snap-test2');
 for(const d of [out,out2])fs.rmSync(d,{recursive:true,force:true});
 // ---- build A (captured) ----
 let cap=S.createCapture(),r=await D.bakeWorld('?look=comic',{snap:cap}),s=S.assemble(r,cap,'comic');const files=S.writeSnapFiles(s,out);
 console.log(`build A ${((Date.now()-t0)/1000).toFixed(0)} s: ${r.chunks.length} chunks, ${s.table.recipes.length} recipes, ${s.handles.leftovers.length} leftover records`);
 const table=JSON.parse(fs.readFileSync(path.join(out,'materials.json'),'utf8')),handlesRaw=JSON.parse(fs.readFileSync(path.join(out,'handles.json'),'utf8'));
 // (a)
 const byKey=new Map(table.recipes.map(e=>[e.mat,e])),metaMats=new Set(r.meta.map(c=>c.mat)),missing=[...metaMats].filter(k=>!byKey.has(k));
 check(byKey.size===table.recipes.length,`(a) table keys unique (${byKey.size})`);
 check(!missing.length,`(a) all ${metaMats.size} chunk mat keys resolve to a table entry (${r.meta.length} chunks)${missing.length?' missing '+missing.slice(0,3):''}`);
 // (b)
 const R=r.load('lib/town/materialRecipes.ts'),PM=r.PM,devByKey=new Map([...s.keys].map(([m,k])=>[k,m])),rebuilt=new Map(),bad={sig:[],fp:[],cpk:[],obc:[],key:[]};
 for(const e of table.recipes){const dev=devByKey.get(e.mat);let m;try{m=R.buildRecipeMaterial(e,id=>s.texById.get(id));}catch(err){bad.sig.push(e.mat+' throws '+err.message);continue;}rebuilt.set(e.mat,m);
  if(PM.materialSignature(m)!==PM.materialSignature(dev))bad.sig.push(e.mat);if(PM.materialFingerprint(m)!==PM.materialFingerprint(dev))bad.fp.push(e.mat);
  if(m.customProgramCacheKey()!==dev.customProgramCacheKey())bad.cpk.push(e.mat);if(String(m.onBeforeCompile)!==String(dev.onBeforeCompile))bad.obc.push(e.mat);}
 const order2=s.order.map(m=>rebuilt.get(s.keys.get(m))).filter(Boolean),keys2=order2.length===s.order.length?PM.materialKeys(order2):new Map();
 s.order.forEach((m,i)=>{if(keys2.get(order2[i])!==s.keys.get(m))bad.key.push(s.keys.get(m));});
 const nChunk=table.recipes.filter(e=>e.use!=='leftover').length;
 check(!bad.sig.length&&!bad.fp.length,`(b) ${table.recipes.length} recipes (${nChunk} chunk + ${table.recipes.length-nChunk} leftover) rebuild with the device material's full signature + fingerprint${bad.sig.length?' BAD '+bad.sig.slice(0,3).join(' | '):''}`);
 check(!bad.key.length,`(b) stable keys of the rebuilt set equal (ranks included)${bad.key.length?' BAD '+bad.key.slice(0,3):''}`);
 check(!bad.cpk.length&&!bad.obc.length,`(b) customProgramCacheKey() and onBeforeCompile source equal for all${bad.cpk.length+bad.obc.length?' BAD '+[...bad.cpk,...bad.obc].slice(0,3):''}`);
 const hooked=table.recipes.filter(e=>e.params.ops.length).length,texd=table.recipes.filter(e=>e.tex).length;
 const roles={};for(const e of table.recipes)if(e.role)roles[e.role]=(roles[e.role]||0)+1;const ns=table.recipes.filter(e=>e.nightSign).length;
 check(ns===(s.nightSigns||[]).length-s.signsElsewhere,`(b) night signs: ${ns} recipes carry nightSign (of ${(s.nightSigns||[]).length} in world.ts nightSigns; ${s.signsElsewhere} not on a chunk / leftover)`);
 console.log(`       ${hooked} recipes replay client factories / patches, ${texd} textured (${Object.keys(table.textures).length} texture ids), roles ${JSON.stringify(roles)}`);
 // (c)
 const SD=r.load('lib/town/snapData.ts'),h=SD.decodeSnapValue(handlesRaw),W=r.world;
 const live={lampSites:s.lampSitesLive.slice(0,-4),farmDecor:s.farmDecorLive,westPark:W.westPark,stadium:W.stadium,summitTreeSites:r.load('lib/town/summitIsleWorld.ts').SUMMIT_TREE_SITES,
  stationLanterns:r.load('lib/town/trainWorld.ts').STATION_LANTERNS,cayArchLanterns:r.load('lib/town/coralCayWorld.ts').CAY_ARCH_LANTERNS,depthCrossings:s.depthInput.crossings,trainMoved:W.train.movedProps()};
 for(const [k,v] of Object.entries(live)){const d=diff(h[k],v);check(!d.length,`(c) handles.${k} deep-equals the build (${Array.isArray(v)?v.length+' rows':typeof v==='number'?v:'object'})${d.length?' DIFF '+d.join('; '):''}`);}
 const TD=r.load('lib/town/townDepth.ts'),gridHash=()=>{const S0=TD.depthStreets(),hh=crypto.createHash('sha1');let n=0;const walk=(v,dd)=>{if(dd>3||!v||typeof v!=='object')return;if(ArrayBuffer.isView(v)){hh.update(bytesOf(v));n+=v.length;return;}for(const k of Object.keys(v).sort())walk(v[k],dd+1);};walk(S0,0);return {hash:hh.digest('hex').slice(0,12),n};};
 const g0=gridHash(),inp=JSON.parse(s.depthInJson);inp.crossings=h.depthCrossings;let ms=0;{const t=performance.now();TD.setDepthStreets(inp);ms=performance.now()-t;}const g1=gridHash();
 check(g0.hash===g1.hash,`(c) depth field recomputed from the inputs + handles.depthCrossings equals the device's (${g0.n} grid values, setDepthStreets ${ms.toFixed(0)} ms in Node)`);
 let wgrid=null;{const S0=TD.depthStreets();for(const v of Object.values(S0||{}))if(v instanceof Float32Array||(ArrayBuffer.isView(v)&&v.length>50000))wgrid=v;}
 const gridSizes=wgrid?{raw:wgrid.byteLength,gz:zlib.gzipSync(bytesOf(wgrid),{level:9}).length,u8gz:zlib.gzipSync(Buffer.from(Uint8Array.from(wgrid,x=>Math.round(Math.max(0,Math.min(1,x))*255))),{level:9}).length}:null;
 // (d)
 const IP=r.load('lib/town/islandPacks.ts'),gzb=fs.readFileSync(path.join(out,files.leftovers.file)),rawb=zlib.gunzipSync(gzb),lchunks=new Map(IP.decodePack(rawb.buffer.slice(rawb.byteOffset,rawb.byteOffset+rawb.length),'leftovers').map(c=>[c.key,c]));
 // snap-next: the leftovers pack uses the chunks' q1 codec by default (FI_SNAP_LOSSLESS=1 = 'index-delta'): render attributes within the
 // codec's bounds (island-pack-codec DEFAULT_OPTS, as tests/prebuilt-image.cjs: position 2^-10 m, normal 0.3 deg, colour 2^-13, uv 2^-15, other 2^-17)
 const lq1=files.leftovers.filter==='q1',qErr={position:0,normal:0,color:0,uv:0,other:0};
 const attrEq=(x,y,k)=>{if(x.length!==y.length||x.constructor.name!==y.constructor.name)return false;if(Buffer.compare(bytesOf(x),bytesOf(y))===0)return true;if(!lq1)return false;
  const g=['position','normal','color','uv'].includes(k)?k:'other';
  if(g==='normal'){for(let i=0;i<x.length;i+=3){const l=Math.hypot(x[i],x[i+1],x[i+2]);if(l<1e-6)continue;const d=Math.acos(Math.min(1,(x[i]*y[i]+x[i+1]*y[i+1]+x[i+2]*y[i+2])/l))*180/Math.PI;if(d>qErr.normal)qErr.normal=d;}return qErr.normal<0.3;}
  const lim={position:2**-10+1e-6,color:2**-13+1e-9,uv:2**-15+1e-9,other:2**-17+1e-9}[g];for(let i=0;i<x.length;i++){const d=Math.abs(x[i]-y[i]);if(d>qErr[g])qErr[g]=d;}return qErr[g]<=lim;};
 const dbad=[],tileVerts=[0,0];let nMesh=0,nVerts=0,nTile=0;
 for(const rec of h.leftovers){if(!rec.chunk)continue;nMesh++;const dev=r.PD.findByPath(r.scene,rec.path.split('/')),c=lchunks.get(rec.chunk),g=dev&&dev.geometry;if(!dev||!c){dbad.push(rec.path+' missing');continue;}nVerts+=c.count;
  /* PLAY (Dec 27 2026): a tile of a bigger mesh (comicTiles: the contact shade) shares one vertex list with its neighbours on the device and
   * holds only its own vertices in the pack: compared corner by corner in the device's triangle order, and no vertex without a triangle */
  if(g.userData.tileOf&&c.count!==g.attributes.position.count){nTile++;const I=g.index.array,J=c.index.array,seen=new Uint8Array(c.count);if(I.length!==J.length){dbad.push(rec.path+' tile index');continue;}
   for(const j of J)seen[j]=1;if(seen.includes(0))dbad.push(rec.path+' tile: a vertex no triangle uses');tileVerts[0]+=g.attributes.position.count;tileVerts[1]+=c.count;
   for(const k of Object.keys(g.attributes)){const a=g.attributes[k],b=c.attributes[k],n=a.itemSize;if(!b||b.itemSize!==n||!!b.normalized!==!!a.normalized||b.array.length!==c.count*n){dbad.push(rec.path+' tile attr '+k);continue;}
    const x=new a.array.constructor(I.length*n),y=new b.array.constructor(I.length*n);for(let i=0;i<I.length;i++)for(let q=0;q<n;q++){x[i*n+q]=a.array[I[i]*n+q];y[i*n+q]=b.array[J[i]*n+q];}if(!attrEq(x,y,k))dbad.push(rec.path+' tile corners '+k);}
   const bb=new T.Box3();for(const i of I)bb.expandByPoint(new T.Vector3().fromBufferAttribute(g.attributes.position,i));if([...bb.min.toArray(),...bb.max.toArray()].some((v,i)=>Math.abs(v-c.box[i])>2**-10))dbad.push(rec.path+' tile box');}
  else for(const k of Object.keys(g.attributes)){const a=g.attributes[k],b=c.attributes[k];if(!b||b.itemSize!==a.itemSize||!!b.normalized!==!!a.normalized||!attrEq(a.array,b.array,k))dbad.push(rec.path+' attr '+k);}
  if(Object.keys(c.attributes).length!==Object.keys(g.attributes).length)dbad.push(rec.path+' attr count');
  if(!!g.index!==!!c.index||(g.index&&c.count===g.attributes.position.count&&Buffer.compare(bytesOf(g.index.array),bytesOf(c.index.array))!==0))dbad.push(rec.path+' index');
  if(JSON.stringify(g.groups)!==JSON.stringify(c.groups||[]))dbad.push(rec.path+' groups');
  const dr=c.draw||[0,Infinity];if(g.drawRange.start!==dr[0]||g.drawRange.count!==dr[1])dbad.push(rec.path+' drawRange');
  if(diff(rec.pos,dev.position.toArray()).length||diff(rec.quat,dev.quaternion.toArray()).length||diff(rec.scale,dev.scale.toArray()).length||diff(rec.world,Array.from(dev.matrixWorld.elements)).length)dbad.push(rec.path+' transform');
  if(rec.mat!==s.keys.get(dev.material))dbad.push(rec.path+' material');}
 check(!dbad.length&&nMesh>0,`(d) ${nMesh} leftover meshes (${nVerts} vertices) decode ${lq1?'within the q1 codec bounds (max position '+(qErr.position*1000).toFixed(3)+' mm, normal '+qErr.normal.toFixed(3)+' deg; index, groups, draw range, transforms, material key exact)':'bit-identical to the device build (attributes, index, groups, draw range, transforms, material key)'}${dbad.length?' BAD '+dbad.slice(0,4).join(' | '):''}`);
 check(nTile>=15&&tileVerts[1]<tileVerts[0]*.08,`(d) ${nTile} tiles of one mesh hold only their own vertices (${tileVerts[0]} -> ${tileVerts[1]}); the same corners in the same order`);
 {const sc=new T.Scene(),town=new T.Group();sc.add(town);const devTown=r.PD.findByPath(r.scene,['#0']);town.position.copy(devTown.position);town.quaternion.copy(devTown.quaternion);town.scale.copy(devTown.scale);
  const made=SD.placeLeftovers(sc,h,lchunks,k=>rebuilt.get(k));sc.updateMatrixWorld(true);const pbad=[];
  for(const rec of h.leftovers){if(!rec.chunk)continue;const o=made.get(rec.path);if(!o){pbad.push(rec.path+' not made');continue;}if(diff(Array.from(o.matrixWorld.elements),rec.world).length)pbad.push(rec.path+' world');
   const dev=r.PD.findByPath(r.scene,rec.path.split('/')),same=o.geometry.attributes.position.count===dev.geometry.attributes.position.count,I=dev.geometry.index,J=o.geometry.index,corners=(at,ix)=>{if(same||!ix)return at.array;const n=at.itemSize,x=new at.array.constructor(ix.count*n);for(let i=0;i<ix.count;i++)for(let q=0;q<n;q++)x[i*n+q]=at.array[ix.getX(i)*n+q];return x;};if(!same&&!dev.geometry.userData.tileOf)pbad.push(rec.path+' vertices');for(const k of Object.keys(dev.geometry.attributes))if(!attrEq(corners(dev.geometry.attributes[k],I),corners(o.geometry.attributes[k],J),k))pbad.push(rec.path+' '+k);
   if(r.PM.materialSignature(o.material)!==r.PM.materialSignature(dev.material))pbad.push(rec.path+' material');}
  check(!pbad.length,`(d) reference consumer placeLeftovers rebuilds them (world matrices, geometry, materials from the table)${pbad.length?' BAD '+pbad.slice(0,3).join(' | '):''}`);}
 const liveIds=h.live.map(l=>l.id+(l.objects.length?' '+l.objects.length:''));console.log(`       LIVE: ${liveIds.join(', ')}`);
 // (f)
 const sc=SCAN.scan({start:S.REGION[0]}),names=[...sc.made,...sc.changed].map(x=>x.name),unc=names.filter(n=>!COVER[n]),stale=Object.keys(COVER).filter(k=>!names.includes(k));
 const liveCats=new Set(h.live.map(l=>l.id));const badLive=names.filter(n=>COVER[n]&&COVER[n].startsWith('live:')&&!liveCats.has(COVER[n].slice(5).split(/[ (]/)[0]));
 const badHandle=names.filter(n=>COVER[n]&&COVER[n].startsWith('handles.')&&!(COVER[n].slice(8).split(/[ (]/)[0] in h));
 const badRole=names.filter(n=>COVER[n]&&COVER[n].startsWith('table:role ')&&!roles[COVER[n].slice(11)]);
 check(!unc.length,`(f) region ${sc.region.join('-')}: ${sc.made.length} names made + ${sc.changed.length} changed in the skipped region and read after the resume point, all covered${unc.length?' UNCOVERED '+unc.join(', '):''}`);
 check(!badLive.length&&!badHandle.length&&!badRole.length,`(f) every cited LIVE id / handle / role exists in the bake${[...badLive,...badHandle,...badRole].length?' BAD '+[...badLive,...badHandle,...badRole].join(', '):''}`);
 check(!roles.gardenBedPaint,`(f) no beds' own paint in the comic bake, as the cover of gardenPlantMaterials says (${roles.gardenBedPaint||0}); the classic look's balls alone have one`);
 if(stale.length)console.log('       note: coverage entries not read any more: '+stale.join(', '));
 const cats={};for(const n of names){const c=COVER[n]?COVER[n].split(/[: .]/)[0]:'?';cats[c]=(cats[c]||0)+1;}console.log('       by kind '+JSON.stringify(cats));
 // ---- (e) ----
 const metaA=JSON.stringify(r.meta),dataA=JSON.stringify(r.data),digA=chunkDigest(r.chunks),snapA=Object.fromEntries(Object.entries(files).map(([k,e])=>[k,e.sha1]));
 const sizes=Object.fromEntries(Object.entries(files).map(([k,e])=>[k,{raw:e.raw,gz:e.gzip}]));
 let q1=null;{const P=require('../scripts/bake-island-packs.cjs');const qraw=P.encodePack(s.packChunks,{filter:'q1'});q1={raw:qraw.length,gz:zlib.gzipSync(qraw,{level:9}).length};}
 r=null;s=null;cap=null;gc();
 const rB=await D.bakeWorld('?look=comic');
 check(chunkDigest(rB.chunks)===digA,`(e) chunk geometry without the capture identical (${digA})`);
 check(JSON.stringify(rB.meta)===metaA&&JSON.stringify(rB.data)===dataA,`(e) chunks-meta (${sha(metaA)}) and gameplay (${sha(dataA)}) identical without the capture: today's files unchanged`);
 if(!QUICK){const capC=S.createCapture(),rC=await D.bakeWorld('?look=comic',{snap:capC}),sC=S.assemble(rC,capC,'comic'),fC=S.writeSnapFiles(sC,out2);
  const same=Object.keys(snapA).every(k=>fC[k].sha1===snapA[k]);check(same,`(e) second captured build: snap files byte-identical (${Object.entries(snapA).map(([k,v])=>k+' '+v).join(', ')})`);}
 else console.log('  skip (e) second captured build (SNAP_QUICK=1)');
 for(const d of [out,out2])fs.rmSync(d,{recursive:true,force:true});
 console.log('sizes (bytes): '+Object.entries(sizes).map(([k,v])=>`${k} raw ${v.raw} gz ${v.gz}`).join('; ')+`; leftovers if q1 (lossy, mm): raw ${q1.raw} gz ${q1.gz}`+(gridSizes?`; depth grid f32 raw ${gridSizes.raw} gz ${gridSizes.gz}, u8 gz ${gridSizes.u8gz}`:''));
 console.log(`snap-bake: ${fails.length?fails.length+' FAILED':'all passed'} in ${((Date.now()-t0)/1000).toFixed(0)} s`);process.exit(fails.length?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
