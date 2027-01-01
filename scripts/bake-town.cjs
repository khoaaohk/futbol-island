#!/usr/bin/env node
// TOWN BAKE (P3 of DOWNLOAD-ONLY-PLAN-DEC1, Dec 1 2026, branch town-bake; lib/town/townBake.ts is the format + the device reader).
// What the Town scene build (components/Town.tsx, scene-start -> town:built) computes from the world data and nothing else, computed
// here once, with the SAME modules in the same order Town runs them (vending + kiosk colliders, coin-hunt colliders, ride ramps, street
// traffic, rooftop travel, the trestle decks), then:
//   npc    townsfolk placement DECISIONS (lib/town/townBake.ts encodeNpcPlan): the spot search's (radius, angle) step, which of the 4
//          wander points passed safeNpcPath, a traveller's best direction + its two end steps. Small integers: the device rebuilds
//          the exact floats with its own arithmetic (same expressions as islandNpcs.ts), so no float is quantised.
//   ramps  planRideRamps + planRoofRamps (plain JSON, exact).
//   shore  the island-wide shore raster (lib/graphics/islandShore.ts sampleIslandHeights' top-down GPU render) made by a CPU
//          rasteriser (lib/graphics/shoreRaster.ts, pixel-centre rule) from the scene's ground meshes; R/G/B/A byte planes.
//   sky    not baked: comicSkyAtlas (4 MB RGBA) is cached per code version on the device instead (see TOWN-BAKE-HANDOFF.md).
// The block is `town` in world-index.json (content-addressed like gameplay); today's client ignores it. `sig` = what the device checks
// before using it (NPC definitions, the obstacle set the ramps saw, the raster size); any mismatch = today's computation.
// usage: node --expose-gc scripts/bake-town.cjs [--out=<dir>]   (standalone: bakes the world first; in bake-island.cjs: bakeTown(r))
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),{OLD_SHORE}=require('./island-lists.cjs');

/** The finished shore field on a grid of 1/1024 (metres; the 0-to-1 values too), Dec 26 2026: at most half a millimetre off, which no
 *  picture and no step can show, and the low bytes of its numbers are then mostly 0: a phone downloads 481 KB instead of 801, with the same
 *  decoder (300 since the file writes them as whole numbers: shoreFieldCodec.ts v3). What the phone makes from other parts follows them: a vertex that lies `lift` over the water, and the texture's first channel. */
const SHORE_STEP=1/1024;
function roundShore(f,water){
 const round=a=>{for(let i=0;i<a.length;i++)a[i]=Math.round(a[i]/SHORE_STEP)*SHORE_STEP+0;};// +0: no minus zero
 const y=lift=>Math.fround(water+lift+.02);
 for(const t of f.tiles){const p=t.positions,rides=Array.from(t.lifts,(l,i)=>p[i*3+1]===y(l));[t.lifts,t.shores,t.viss,t.beaches].forEach(round);rides.forEach((r,i)=>{if(r)p[i*3+1]=y(t.lifts[i]);});}
 round(f.coarse);round(f.high2);for(let i=0;i<f.coarse.length;i++)f.tex[i*4]=T.DataUtils.toHalfFloat(f.coarse[i]);
 return f;
}
/** Town.tsx's scene build up to the townsfolk, on the baked world `r.world` (mutates its arrays the way Town does). */
function townContext(r){
 const L=r.load,world=r.world;
 const vending=L('lib/graphics/vendingMachines.ts').createVendingMachines(new T.Scene(),{coins:()=>0});
 world.obstacles.push(...vending.obstacles,...L('lib/town/fishing/fishingWorld.ts').fishingKioskObstacles());
 const coin=L('lib/graphics/coinHunt.ts').createCoinHunt(new T.Scene(),()=>{},()=>{},()=>{});coin.connectCollisions(world.obstacles,world.roofObstacles);
 const R=L('lib/town/rideRamps.ts'),obstaclesAtRamps=world.obstacles.length;
 const paths=world.surfaceAreas.filter(a=>a.kind==='path');
 const ramps=[...R.planRideRamps(world.roads,world.obstacles,paths),...R.planRoofRamps(world.buildings)];
 L('lib/graphics/streetTraffic.ts').createStreetTraffic(new T.Scene(),world.obstacles,world.roads,ramps,world.signalHeads);
 const V=L('lib/town/venues.ts'),TL=L('lib/town/trainLayout.ts'),RT=L('lib/town/rooftopTravel.ts'),LD=L('lib/town/landableDecks.ts');
 const location={x:103,z:-20};
 const rooftop=RT.createRooftopTravel([...world.buildings,...world.walkSurfaces],world.obstacles,location,world.roofObstacles,(x,z,from)=>Math.max(R.rampSurface(ramps,x,z),TL.trainWalkHeight(x,z,from)),world.landingExclusions,world.canopies);
 for(const d of TL.trestleDecks())LD.registerLandableDeck(d);
 const placement={isWalkable:(x,z)=>rooftop.canLand(x,z)&&Math.abs(rooftop.surface(x,z)-V.fieldSurfaceHeight(x,z))<.2&&!world.roads.some(road=>Math.abs(x-road.x)<road.w/2+.4&&Math.abs(z-road.z)<road.d/2+.4),heightAt:V.fieldSurfaceHeight};
 return {L,world,ramps,placement,obstaclesAtRamps,paths};
}

/** The shore raster on the CPU: what islandShore.ts sampleIslandHeights reads back from its top-down GPU render (ortho camera over the
 *  1 m grid, only the scene's top-level ground objects, ShaderMaterial heightMaterial, no MSAA, depth LessEqual), pixel-centre coverage.
 *  Chunk positions are taken as the device decodes them (pack filter q1: island-pack-codec roundTrip). Returns 4 planes R,G,B,A. */
function shoreRaster(r){
 const S=r.load('lib/graphics/islandShore.ts').SHORE_RASTER,{MIN_X,MIN_Z,NX,NZ,WATER_Y,OVERHEAD}=S,QC=require('./island-pack-codec.cjs'),f=Math.fround;
 const n=NX*NZ,top=new Float64Array(n).fill(-Infinity),R=new Uint8Array(n),G=new Uint8Array(n),B=new Uint8Array(n),A=new Uint8Array(n);
 const scene=r.scene;
 // Town adds the island base (foundation, lawn / lawn tiles, sand ring) with buildFormatFields at scene-start (Town.tsx): add it the same way
 if(!scene.children.some(o=>/^interior-island-grass|^curved-island-foundation|^continuous-sandy-shore/.test(o.name)))r.load('lib/town/fields.ts').buildFormatFields(scene);
 scene.updateMatrixWorld(true);const m=new T.Matrix4(),im=new T.Matrix4(),v=new T.Vector3();let tris=0,objects=0;
 const VMAX=MIN_Z+NZ;// pixel row j (GL, from the bottom) has its centre at z = MIN_Z + NZ - (j + .5): v = VMAX - z
 const shade=(k,y)=>{const val=f(f(Math.min(1,Math.max(0,f(f(f(y)-f(WATER_Y))+.5)/2)))*255),fl=Math.floor(val);R[k]=fl;G[k]=Math.round(f(val-fl)*255);B[k]=f(y)-f(WATER_Y)>OVERHEAD?255:0;A[k]=255;};
 const tri=(ax,ay,az,bx,by,bz,cx,cy,cz)=>{tris++;const au=ax-MIN_X,av=VMAX-az,bu=bx-MIN_X,bv=VMAX-bz,cu=cx-MIN_X,cv=VMAX-cz;
  const area=(bu-au)*(cv-av)-(bv-av)*(cu-au);if(area===0)return;const s=area>0?1:-1;
  const i0=Math.max(0,Math.ceil(Math.min(au,bu,cu)-.5)),i1=Math.min(NX-1,Math.floor(Math.max(au,bu,cu)-.5)),j0=Math.max(0,Math.ceil(Math.min(av,bv,cv)-.5)),j1=Math.min(NZ-1,Math.floor(Math.max(av,bv,cv)-.5));
  for(let j=j0;j<=j1;j++){const pv=j+.5;for(let i=i0;i<=i1;i++){const pu=i+.5;
   const w0=s*((bu-pu)*(cv-pv)-(bv-pv)*(cu-pu)),w1=s*((cu-pu)*(av-pv)-(cv-pv)*(au-pu)),w2=s*((au-pu)*(bv-pv)-(av-pv)*(bu-pu));if(w0<0||w1<0||w2<0)continue;
   const y=(w0*ay+w1*by+w2*cy)/(s*area),k=j*NX+i;if(y>=top[k]){top[k]=y;shade(k,y);}}}};
 const mesh=(o)=>{const g=o.geometry,pa=g&&g.attributes&&g.attributes.position;if(!pa)return;objects++;
  let arr=pa.array;const chunk=o.name.startsWith('island-chunk-');if(chunk&&arr instanceof Float32Array&&pa.itemSize===3&&!pa.isInterleavedBufferAttribute)arr=QC.roundTrip('position',arr,3);
  const get=(idx,M)=>{if(pa.isInterleavedBufferAttribute){v.fromBufferAttribute(pa,idx);}else v.set(arr[idx*3],arr[idx*3+1],arr[idx*3+2]);return v.applyMatrix4(M);};
  const index=g.index?g.index.array:null,cnt=index?index.length:pa.count,st=g.drawRange.start,en=Math.min(cnt,g.drawRange.count===Infinity?cnt:st+g.drawRange.count);
  const run=(M)=>{const P=new Float64Array(pa.count*3);for(let q=0;q<pa.count;q++){get(q,M);P[q*3]=v.x;P[q*3+1]=v.y;P[q*3+2]=v.z;}
   for(let t=st;t+2<en;t+=3){const a=index?index[t]:t,b=index?index[t+1]:t+1,c=index?index[t+2]:t+2;tri(P[a*3],P[a*3+1],P[a*3+2],P[b*3],P[b*3+1],P[b*3+2],P[c*3],P[c*3+1],P[c*3+2]);}};
  if(o.isInstancedMesh){for(let q=0;q<o.count;q++){o.getMatrixAt(q,im);run(m.multiplyMatrices(o.matrixWorld,im));}}else run(o.matrixWorld);};
 const visit=(o,isTop)=>{if(!isTop&&!o.visible)return;if(o.isMesh)mesh(o);for(const c of o.children)visit(c,false);};
 const names=[];for(const o of scene.children)if(S.isGround(o)){names.push(o.name);visit(o,true);}
 const planes=new Uint8Array(n*4);planes.set(R,0);planes.set(G,n);planes.set(B,2*n);planes.set(A,3*n);
 return {planes,w:NX,h:NZ,tris,objects,top:names.length,named:[...new Set(names.map(s=>s.replace(/\d+/g,'#')))]};
}

/** The bake for ?shore=1 takes the shore planes of the stadium's bake, made just before: the page lays the cove and the cliffs over that very map
 *  (shoreHills, shoreWest patchShore), as with ?cove=1. A map made from the raised island would hold them twice. */
function plainShore(){const root=path.join(base,'public/island'),id=JSON.parse(fs.readFileSync(path.join(root,'current-s2.json'),'utf8')).comic,out=path.join(root,id,'packs'),wi=JSON.parse(fs.readFileSync(require('./island-lists.cjs').indexFile(out),'utf8')),at=k=>{const f=wi.files[k].file;return zlib.gunzipSync(fs.readFileSync(f.startsWith('/')?path.join(base,'public',f):path.join(out,f)));};
 const raw=at('town-shore'),s=JSON.parse(at('town').toString()).shore;return {planes:new Uint8Array(raw),w:s.w,h:s.h,tris:0,objects:0,top:0};}
/** The town block: { block (JSON), shore planes, stats }. Runs Town's modules on r.world (mutates it: call after the world files are written). */
function bakeTown(r,gameplaySha){
 const crm=require('./crMath.cjs'),un=crm.install(Math);// Chrome's Math for the decisions (the device rebuilds the floats with its own)
 try{
  const t0=Date.now(),c=townContext(r);const TB=c.L('lib/town/townBake.ts'),N=c.L('lib/graphics/islandNpcs.ts'),D=c.L('lib/town/npcDialogues.ts');
  const t1=Date.now(),npcs=N.createIslandNpcs(new T.Scene(),c.placement);const codes=Array.from(npcs.plan());const npcMs=Date.now()-t1;
  const t2=Date.now(),shore=process.env.FI_SHORE==='1'?plainShore():shoreRaster(r),shoreMs=Date.now()-t2;
  // lag_shore (_recovery-nov20/SHORE-PREBAKE-DEC3.md): the finished shore field from these planes, with the device's own steps
  // (lib/graphics/islandShore.ts), rounded to a millimetre, then lossless (lib/graphics/shoreFieldCodec.ts); `src` ties it to the planes (their file's sha1)
  let shoreField=null,fieldMs=0;
  if(process.env.FI_SHORE_FIELD!=='0')try{const t3=Date.now(),IS=c.L('lib/graphics/islandShore.ts'),FC=c.L('lib/graphics/shoreFieldCodec.ts');let field=null,quads=null;
   IS.runShoreSync(IS.shoreStepsFromPlanes(shore.planes,(f,q)=>{field=roundShore(f,IS.SHORE_LEVELS.water);quads=q;},{quads:true}));
   const src=crypto.createHash('sha1').update(Buffer.from(shore.planes.buffer,shore.planes.byteOffset,shore.planes.length)).digest('hex').slice(0,12);
   shoreField={bytes:FC.encodeShoreField(field,quads,IS.SHORE_GRID,IS.SHORE_LEVELS,src),old:FC.encodeShoreField(field,quads,IS.SHORE_GRID,IS.SHORE_LEVELS,src,true)/* island-lists.cjs */,src,sum:FC.shoreFieldSum(field)};fieldMs=Date.now()-t3;}
  catch(e){console.warn('[town-bake] shore field skipped: '+(e&&e.message));}
  const block={v:TB.TOWN_BAKE_V,gameplay:gameplaySha,npcSig:TB.npcSig(D.NPC_DIALOGUES),npc:codes,ramps:c.ramps,rampSig:{obstacles:c.obstaclesAtRamps,roads:c.world.roads.length,paths:c.paths.length,buildings:c.world.buildings.length},shore:{w:shore.w,h:shore.h,raw:shore.planes.length}};
  return {block,shore,shoreField,entries:npcs.entries,ctx:c,stats:{npc:D.NPC_DIALOGUES.length,ramps:c.ramps.length,npcMs,shoreMs,fieldMs,ms:Date.now()-t0,tris:shore.tris,objects:shore.objects,top:shore.top,skyAtlasGzip:(()=>{try{return zlib.gzipSync(Buffer.from(c.L('lib/graphics/comicSky.ts').comicSkyAtlas()),{level:9}).length;}catch{return -1;}})()}};
 }finally{un();}
}
/** Writes town-<sha1>.json.gz + town-shore-<sha1>.bin.gz next to gameplay and lists them in world-index.json (`wi` updated in place). */
function writeTownFiles(t,out,wi){
 const put=(name,raw,ext,as=name)=>{const gz=as===name?require('./island-gzip.cjs').gzipIsland(raw):zlib.gzipSync(raw,{level:9}),sha1=crypto.createHash('sha1').update(raw).digest('hex').slice(0,12),file=`${as}-${require('./island-gzip.cjs').nameOf(gz)}.${ext}.gz`;fs.writeFileSync(path.join(out,file),gz);wi.files[name]={file,raw:raw.length,gzip:gz.length,sha1};return {raw:raw.length,gzip:gz.length};};
 const a=put('town',Buffer.from(JSON.stringify(t.block)),'json'),b=put('town-shore',Buffer.from(t.shore.planes.buffer,t.shore.planes.byteOffset,t.shore.planes.length),'bin');
 let c=null;if(t.shoreField){const F=t.shoreField,one=(key,b)=>{const r=put(key,Buffer.from(b.buffer,b.byteOffset,b.length),'bin','shore-field');wi.files[key].src=F.src;wi.files[key].sum=F.sum;return r;};c=one('shore-field',F.bytes);one(OLD_SHORE,F.old);}
 fs.writeFileSync(path.join(out,'world-index.json'),JSON.stringify(wi,null,1));
 console.log(`town: raw ${a.raw} B, gzip ${a.gzip} B; town-shore: raw ${(b.raw/1024).toFixed(0)} KB, gzip ${(b.gzip/1024).toFixed(0)} KB`+(c?`; shore-field: raw ${(c.raw/1024).toFixed(0)} KB, gzip ${(c.gzip/1024).toFixed(0)} KB`:''));return {town:a,shore:b,field:c};}
module.exports={townContext,shoreRaster,bakeTown,writeTownFiles,roundShore};
if(require.main===module)(async()=>{
 const D=require('./bake-island-data.cjs'),args=process.argv.slice(2);let out=(args.find(a=>a.startsWith('--out='))||'').slice(6);
 if(!out){const cur=path.join(base,'public/island/current.json');const id=fs.existsSync(cur)?JSON.parse(fs.readFileSync(cur,'utf8')).comic:null;out=id?path.join(base,'public/island',id,'packs'):path.join(base,'public/island/_data-comic');}
 const wiPath=require('./island-lists.cjs').indexFile(out);if(!fs.existsSync(wiPath))throw new Error('no world-index.json in '+out+' (run scripts/bake-island.cjs first)');
 const wi=JSON.parse(fs.readFileSync(wiPath,'utf8')),r=await D.bakeWorld('?look=comic');
 const sha=crypto.createHash('sha1').update(JSON.stringify(r.data)).digest('hex').slice(0,12);if(wi.files.gameplay&&wi.files.gameplay.sha1!==sha)console.warn(`gameplay sha1 ${sha} != world-index ${wi.files.gameplay.sha1}: the folder is from another bake`);
 const t=bakeTown(r,wi.files.gameplay?wi.files.gameplay.sha1:sha);const w=writeTownFiles(t,out,wi);
 // moved to /island/p/ like the other data files (packs-stable)
 for(const name of ['town','town-shore','shore-field',OLD_SHORE]){const e=wi.files[name];if(!e)continue;const pd=path.join(base,'public/island/p');if(fs.existsSync(pd)){fs.copyFileSync(path.join(out,e.file),path.join(pd,e.file));fs.rmSync(path.join(out,e.file));e.file='/island/p/'+e.file;}}
 require('./island-lists.cjs').writeIndex(out,wi);
 console.log('town-bake '+JSON.stringify(t.stats)+' '+JSON.stringify(w));
})().catch(e=>{console.error(e);process.exit(1);});
