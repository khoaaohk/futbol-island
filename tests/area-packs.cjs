#!/usr/bin/env node
// Island packs BY AREA (Dec 1 2026, area-packs; scripts/island-area-plan.cjs + bake-island-stable.cjs layout 'areas').
// Reference loader = today's device decoder (lib/town/islandPacks.ts decodePack), run in Node on the files under public/island.
//  (a) decoding ALL area packs gives the same 977 chunks, bit-identical (every attribute array, index, draw range, groups, sphere,
//      box), as the ring bake of the same chunks (--ring=<packs dir> of a v2 / v3 ring bake; default public/island/_ringsref).
//  (b) decoding ONLY the spawn's arrival packs (manifest.arrival.spawn) holds every global chunk, every chunk within 150 m, and every
//      chunk a three.js PerspectiveCamera placed like Town's walk camera (FOV 40, far 500, offset (18,23,30) / portrait (16,23,33),
//      looking along (-16,-23,-33), landscape-phone dolly 0.7) can see, for phone portrait / landscape and desktop aspects (box
//      test, independent of the bake's sphere test). Same for every other arrival point. Pack order: global, arrival, rest.
//  (c) stability: planning is deterministic; a 1 m bench move (one chunk's bytes + sphere change), an added and a removed chunk each
//      change only the pack(s) of their own tile; --b=<manifest.json of a second bake> counts real changed pack files.
//  arrival points equal the game's (lib/town/mapLayout.ts MAP_PLACES / STATION_PINS, gameplay objects.squareArrival).
// usage: node tests/area-packs.cjs [--dir=<area packs dir>] [--ring=<ring packs dir>] [--b=<manifest of bake B>]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
const S=require(path.join(base,'scripts/bake-island-stable.cjs')),AP=require(path.join(base,'scripts/island-area-plan.cjs')),AN=require(path.join(base,'scripts/area-node.cjs'));
function loadTs(file){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mod={exports:{}};new Function('exports','module','require',code)(mod.exports,mod,req);return mod.exports;}
const L=require('../scripts/pack-decoder.cjs').addV4(loadTs('lib/town/islandPacks.ts'));// pack v4: the part the worker brings on the page
const args=process.argv.slice(2),arg=(k,d)=>{const a=args.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;};
const root=path.join(base,'public/island');
if(!fs.existsSync(path.join(root,'current.json'))){console.log('area-packs: SKIPPED (no bake: node --expose-gc scripts/bake-island.cjs)');process.exit(0);}
const dir=path.resolve(arg('dir',path.join(root,JSON.parse(fs.readFileSync(path.join(root,'current.json'),'utf8')).comic,'packs')));
const MB=b=>(b/1048576).toFixed(2);
/** Decode packs of a bake folder with the device decoder: Map stable key -> PackChunk. `only` = pack ids. */
function decodeAll(d,only=null){
 const m=JSON.parse(fs.readFileSync(fs.existsSync(path.join(d,'manifest5.json'))?path.join(d,'manifest5.json'):path.join(d,'manifest.json')/* the ring reference */,'utf8')),meta=JSON.parse(fs.readFileSync(path.join(d,'chunks-meta.json'),'utf8')).chunks;
 const keyOf=new Map(meta.map(c=>[String(c.i),c.key])),stable=new Set(meta.map(c=>c.key)),out=new Map(),rootD=path.resolve(d,'../..');
 for(const p of m.packs){if(only&&!only.has(p.id))continue;const f=p.file.startsWith('/island/')?path.join(rootD,p.file.slice(8)):path.join(d,p.file);
  const raw=zlib.gunzipSync(fs.readFileSync(f)),ab=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
  for(const c of L.decodePack(ab,p.id)){const k=stable.has(c.key)?c.key:keyOf.get(c.key);assert.ok(k,'no stable key for '+c.key);assert.ok(!out.has(k),'duplicate chunk '+k);out.set(k,c);}}
 return {m,meta,chunks:out};
}
const bytesOf=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
function sameChunk(k,a,b){
 assert.equal(a.count,b.count,k+' count');assert.deepEqual(Object.keys(a.attributes).sort(),Object.keys(b.attributes).sort(),k+' attributes');
 for(const n in a.attributes){const x=a.attributes[n],y=b.attributes[n];assert.equal(x.type,y.type,k+' '+n+' type');assert.equal(x.itemSize,y.itemSize);assert.equal(x.normalized,y.normalized);
  assert.equal(x.array.constructor,y.array.constructor);assert.ok(bytesOf(x.array).equals(bytesOf(y.array)),k+' '+n+' bytes');}
 assert.equal(!!a.index,!!b.index,k+' index');if(a.index){assert.equal(a.index.type,b.index.type);assert.ok(bytesOf(a.index.array).equals(bytesOf(b.index.array)),k+' index bytes');}
 assert.deepEqual(a.drawRange,b.drawRange,k+' draw');assert.deepEqual(a.groups,b.groups,k+' groups');assert.deepEqual(a.sphere,b.sphere,k+' sphere');assert.deepEqual(a.box,b.box,k+' box');
 return bytesOf(Object.values(a.attributes)[0].array).length;
}
const A=decodeAll(dir),m=A.m;
assert.equal(m.v,5);assert.equal(m.layout,'areas');assert.ok(m.areas&&m.arrival&&m.arrival.spawn,'area metadata');
// ---- (a) identity with the ring bake
const ringDir=arg('ring',path.join(root,'_ringsref'));
if(fs.existsSync(path.join(ringDir,'manifest.json'))){const R=decodeAll(ringDir);assert.equal(A.chunks.size,R.chunks.size,'chunk count');let arr=0;
 for(const [k,c] of R.chunks){assert.ok(A.chunks.has(k),'missing in area bake: '+k);sameChunk(k,A.chunks.get(k),c);
  for(const n in c.attributes)arr+=c.attributes[n].array.byteLength;if(c.index)arr+=c.index.array.byteLength;}
 console.log(`(a) ${A.chunks.size} chunks in ${m.packs.length} area packs bit-identical to the ring bake (${R.m.packs.length} packs, v${R.m.v} ${R.m.layout||'rings'}); ${MB(arr)} MB of arrays`);}
else console.log(`(a) SKIPPED: no ring bake at ${ringDir} (FI_RINGREF=1 node --expose-gc scripts/bake-island.cjs, or --ring=)`);
assert.equal(A.chunks.size,A.meta.length,'every chunk of chunks-meta is in a pack');
// ---- manifest shape + order
const ids=new Set(m.packs.map(p=>p.id));assert.equal(ids.size,m.packs.length);
for(const p of m.packs){assert.ok(p.area==='global'||/^t-?\d+_-?\d+$/.test(p.area),p.id+' area');assert.ok(p.sub===null||/^c-?\d+_-?\d+$/.test(p.sub));assert.ok(Number.isInteger(p.part));
 assert.ok(p.arr>0&&p.raw>0&&p.bytes>0);assert.equal(p.bounds.length,4);if(p.area!=='global')assert.equal(p.tb.length,4);
 if(p.area!=='global')assert.ok(p.arr<=AP.SPLIT||p.chunks.length===1,p.id+' over split');}
const rank=p=>p.area==='global'?0:p.arrival?1:2;for(let i=1;i<m.packs.length;i++){const a=m.packs[i-1],b=m.packs[i];assert.ok(rank(a)<rank(b)||(rank(a)===rank(b)&&a.dist<=b.dist+1),'order at '+b.id);}
const spawnSet=new Set(m.arrival.spawn.packs);assert.deepEqual(m.packs.filter(p=>p.arrival).map(p=>p.id),m.packs.filter(p=>spawnSet.has(p.id)).map(p=>p.id),'arrival flags = arrival.spawn');
assert.deepEqual(m.arrival.spawn.packs,m.packs.slice(0,spawnSet.size).map(p=>p.id),'spawn arrival packs come first');
// ---- (b) first frame needs only the arrival set
const ground=AN.groundFromChunks(),rd=(c,x,z)=>Math.hypot(c.sphere[0]-x,c.sphere[2]-z)-c.sphere[3];
const VIEWS=[['phone portrait',390/844,false],['phone landscape',844/390,true],['desktop 16:9',16/9,false],['desktop 2.4',2.4,false]];
function visibleKeys(x,z,aspect,dolly){const gy=ground(x,z),k=Math.min(1,Math.max(0,(1.3-aspect)/.5)),ox=18-2*k,oz=30+3*k;
 const cam=new T.PerspectiveCamera(40,aspect,1,500);const f=dolly?.7:1;cam.position.set(x+ox*f,gy+23*f,z+oz*f);cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);cam.updateMatrixWorld();cam.updateProjectionMatrix();
 const fr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)),box=new T.Box3(),out=new Set();
 for(const c of A.meta){box.min.set(c.box[0],c.box[1],c.box[2]);box.max.set(c.box[3],c.box[4],c.box[5]);if(fr.intersectsBox(box))out.add(c.key);}return out;}
const rows=[];
for(const [name,a] of Object.entries(m.arrival)){const sel=new Set(a.packs),got=decodeAll(dir,sel).chunks;
 assert.ok(m.packs.filter(p=>p.area==='global').every(p=>sel.has(p.id)),name+': globals');
 const near=A.meta.filter(c=>rd(c,a.x,a.z)<=AP.NEAR_R);for(const c of near)assert.ok(got.has(c.key),`${name}: chunk within ${AP.NEAR_R} m missing: ${c.key}`);
 let seen=0;for(const [vn,asp,phone] of VIEWS)for(const dolly of phone?[false,true]:[false]){const vis=visibleKeys(a.x,a.z,asp,dolly);seen=Math.max(seen,vis.size);
  for(const k of vis)assert.ok(got.has(k),`${name} ${vn}${dolly?' dolly':''}: visible chunk missing: ${k}`);}
 const bytes=m.packs.filter(p=>sel.has(p.id)).reduce((s,p)=>s+p.bytes,0);assert.equal(bytes,a.bytes,name+' bytes');
 rows.push(`${name} ${a.packs.length} packs ${MB(a.bytes)} MB gz, ${got.size} chunks (near ${near.length}, max visible ${seen})`);}
console.log(`(b) arrival sets hold every chunk within ${AP.NEAR_R} m + every chunk visible from the walk camera (4 aspects + dolly), globals always:\n    `+rows.join('\n    '));
// ---- arrival points = the game's
{const M=AN.loadTs('lib/town/mapLayout.ts'),pts=new Map(AP.ARRIVALS.map(p=>[p.name,p]));const near=(p,x,z)=>Math.hypot(p.x-x,p.z-z)<.05;
 for(const pl of M.MAP_PLACES)assert.ok(near(pts.get('map-'+pl.id),pl.point.x,pl.point.z),'map place '+pl.id);
 for(const st of M.STATION_PINS)assert.ok(near(pts.get('st-'+st.id),st.x,st.z),'station '+st.id);
 const gp=JSON.parse(fs.readFileSync(path.join(dir,'gameplay.json'),'utf8')).objects.squareArrival;assert.ok(near(pts.get('square'),gp.x,gp.z),'squareArrival');
 assert.deepEqual(pts.get('spawn'),{name:'spawn',...m.spawn});
 console.log(`    arrival points = MAP_PLACES (${M.MAP_PLACES.length}) + STATION_PINS (${M.STATION_PINS.length}) + squareArrival + spawn`);}
// ---- (c) stability of the plan
{const src=S.readChunks(dir);const chunks=src.chunks;// already stable keys
 const ident=plan=>new Map(plan.map(p=>[p.area+'/'+(p.sub||'')+'/'+p.part,p.chunks.map(c=>c.key+'='+S.chunkHash(c)).join(',')]));
 const run=list=>{const ak=AP.arrivalChunks(list,m.spawn.x,m.spawn.z,{ground});return AP.planAreas(list,{meta:A.meta,spawn:m.spawn,arrivalKeys:ak}).plan;};
 const p0=run(chunks),i0=ident(p0),i1=ident(run(chunks.map(c=>({...c}))));assert.deepEqual([...i1],[...i0],'deterministic');
 const diff=(a,b)=>{let n=0;const ks=new Set([...a.keys(),...b.keys()]);for(const k of ks)if(a.get(k)!==b.get(k))n++;return n;};
 // a plaza bench moved 1 m: the chunk holding the bench changes bytes and its sphere moves 1 m
 const bench=chunks.find(c=>c.key.startsWith('0:0:')&&c.sphere[3]<30);assert.ok(bench);
 const moved=chunks.map(c=>c===bench?{...c,bin:Buffer.concat([c.bin,Buffer.alloc(0)]).fill(7,0,1),sphere:[c.sphere[0]+1,c.sphere[1],c.sphere[2],c.sphere[3]]}:c);
 const dMove=diff(i0,ident(run(moved)));
 const extra={...bench,key:bench.key.replace(/:(true|false)/,':x$1'),bin:Buffer.from(bench.bin)};const dAdd=diff(i0,ident(run([...chunks,extra])));
 const dDel=diff(i0,ident(run(chunks.filter(c=>c!==bench))));
 assert.ok(dMove<=1,'bench move changed '+dMove+' packs');assert.ok(dAdd<=2,'add changed '+dAdd);assert.ok(dDel<=2,'remove changed '+dDel);
 console.log(`(c) deterministic; bench moved 1 m -> ${dMove} pack changes, chunk added -> ${dAdd}, removed -> ${dDel} (of ${p0.length})`);
 const bArg=arg('b',null);if(bArg){const mb=JSON.parse(fs.readFileSync(bArg,'utf8')),fa=new Set(m.packs.map(p=>p.file)),changed=mb.packs.filter(p=>!fa.has(p.file));
  console.log(`    real bake B: ${changed.length} / ${mb.packs.length} pack files new (${MB(changed.reduce((s,p)=>s+p.bytes,0))} MB gz): ${changed.map(p=>p.area+(p.sub?'/'+p.sub:'')).join(', ')}`);}}
console.log('area-packs: ok');
