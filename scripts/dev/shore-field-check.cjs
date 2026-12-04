#!/usr/bin/env node
// lag_shore (Dec 3 2026, _recovery-nov20/SHORE-PREBAKE-DEC3.md): the island shore field three ways on the real baked shore planes, compared
// by checksum: (ref) the shore code at a git ref (default origin/main, before lag_shore), (sync) today's code in one go (`&lag_shore=0`),
// (steps) the same steps run in small slices, then encoded + decoded (the pre-baked file). Prints the checksums, the file's size and the
// time per path. usage: node scripts/dev/shore-field-check.cjs [--planes=<town-shore-*.bin.gz>] [--ref=origin/main] [--out=<file.bin>]
'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),ts=require('typescript'),cp=require('node:child_process');
const base=path.resolve(__dirname,'../..'),args=process.argv.slice(2),arg=(k,d)=>{const a=args.find(s=>s.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;};
function findPlanes(){const dirs=[path.join(base,'public/island/p'),...fs.readdirSync(path.join(base,'..')).map(d=>path.join(base,'..',d,'public/island/p'))];
 for(const d of dirs){try{const f=fs.readdirSync(d).filter(n=>/^town-shore-.*\.bin\.gz$/.test(n)).map(n=>path.join(d,n)).sort((a,b)=>fs.statSync(b).mtimeMs-fs.statSync(a).mtimeMs)[0];if(f)return f;}catch{}}return null;}
const planesFile=arg('planes',null)||findPlanes();console.error('planes: '+planesFile);if(!planesFile){console.error('no town-shore-*.bin.gz found (run the island bake)');process.exit(2);}
const planes=new Uint8Array(zlib.gunzipSync(fs.readFileSync(planesFile)));
global.location={search:'?pb_town=1'};
// --crmath: Chrome's correctly rounded Math (scripts/crMath.cjs), as the island bake runs the shore field (bake-town.cjs)
if(args.includes('--crmath'))require(path.join(base,'scripts/crMath.cjs')).install(Math);
const T=require(path.join(base,'node_modules/three'));
const cache=new Map();
function load(file){file=path.resolve(file);for(const e of ['','.ts','.tsx','/index.ts'])if(fs.existsSync(file+e)&&fs.statSync(file+e).isFile()){file+=e;break;}
 if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
 const r=id=>id==='three'?T:id.startsWith('@/')?load(path.join(base,id.slice(2))):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):require(id);
 new Function('exports','module','require',code)(mod.exports,mod,r);cache.set(file,mod.exports);return mod.exports;}
const TB=load(path.join(base,'lib/town/townBake.ts'));
const block={v:TB.TOWN_BAKE_V,gameplay:'g',shore:{w:1302,h:626,raw:planes.length}};
TB.setTownBake(block,'g',planes);
const C=load(path.join(base,'lib/graphics/shoreFieldCodec.ts'));
/** A baked shore object -> the field arrays (texture data, CPU field read at texel centres, tile arrays from the meshes). */
function fromObject(shore,group,G){const meshes=group.children.filter(o=>o.isMesh);const tex=meshes[0]?null:null;void tex;
 const f=shore.field,coarse=new Float32Array(G.TX*G.TZ),high2=new Float32Array(G.TX*G.TZ);
 for(let y=0;y<G.TZ;y++)for(let x=0;x<G.TX;x++){const wx=G.MIN_X+G.STEP*(x+.5),wz=G.MIN_Z+G.STEP*(y+.5);coarse[y*G.TX+x]=f.distance(wx,wz);high2[y*G.TX+x]=f.lift(wx,wz);}
 const tiles=meshes.map(m=>{const g=m.geometry,a=k=>g.attributes[k].array;return {positions:a('position'),lifts:a('lift'),shores:a('shore'),viss:a('vis'),opens:a('open'),beaches:a('beach'),indices:g.index.array};});
 return {coarse,high2,tiles};}
const G={MIN_X:-422,MIN_Z:-322,NX:1302,NZ:626,TX:651,TZ:313,STEP:2,TILE:128};
const out={};
// the static landable decks the game has when the shore bakes (module-level: the seaside cafe, the East Pier; Town: the trestle decks),
// as the island bake has them (bake-town.cjs townContext): clearTrainLine reads onLand, which includes them
if(!args.includes('--no-decks')){load(path.join(base,'lib/town/seasideCafe.ts'));load(path.join(base,'lib/town/eastPier.ts'));const LD=load(path.join(base,'lib/town/landableDecks.ts'));for(const d of load(path.join(base,'lib/town/trainLayout.ts')).trestleDecks())LD.registerLandableDeck(d);}
// (ref) the code at a git ref, in a temp copy beside the real one (same relative imports)
const ref=arg('ref','origin/main');let refTmp=null;
try{const src=cp.execFileSync('git',['show',ref+':lib/graphics/islandShore.ts'],{cwd:base,encoding:'utf8',maxBuffer:1<<26});refTmp=path.join(base,'lib/graphics/.islandShore-ref-tmp.ts');fs.writeFileSync(refTmp,src);
 let texData=null;const S=load(refTmp),grp=new T.Group(),o=S.createIslandShore(grp);
 const W=load(path.join(base,'lib/graphics/waterSurface.ts'));const t0=Date.now();o.bake(null,null);out.refMs=Date.now()-t0;texData=W.WATER_UNIFORMS.uIsleTex.value.image.data;
 const f=fromObject(o,grp,G);out.ref=C.shoreFieldSum({tex:texData,...f});o.dispose();}
catch(e){out.ref='ERR '+e.message;}finally{if(refTmp)fs.rmSync(refTmp,{force:true});}
const S=load(path.join(base,'lib/graphics/islandShore.ts')),W=load(path.join(base,'lib/graphics/waterSurface.ts'));
if(process.env.FI_SHORE_DEBUG){const l=S.shoreLiftSync(planes),TT=load(path.join(base,'lib/town/trainTrack.ts')).TRACK,TLy=load(path.join(base,'lib/town/trainLayout.ts')).trainLayout();let s=0,n=0;for(let i=0;i<l.length;i++){s+=l[i];if(l[i]===-.5)n++;}console.error('[shore-debug] lift sum',s.toFixed(4),'sea',n,'track',TT.n,TT.x[7],'layout cols',TLy.columns.length);}
// (sync) this code, lag_shore=0 / no document: the single-task bake
{const grp=new T.Group(),o=S.createIslandShore(grp);const t0=Date.now();o.bake(null,null);out.syncMs=Date.now()-t0;out.syncPath=o.stats.path;
 const f=fromObject(o,grp,G);out.sync=C.shoreFieldSum({tex:W.WATER_UNIFORMS.uIsleTex.value.image.data,...f});o.dispose();}
// (steps) the same steps in 5 ms slices (setImmediate between), then the file
(async()=>{
 let field=null,quads=null,stat=null;const t0=Date.now();
 await new Promise((res,rej)=>S.runShoreSliced(S.shoreStepsFromPlanes(planes,(f,q)=>{field=f;quads=q;},{quads:true}),{budget:5,next:fn=>setImmediate(fn),done:s=>{stat=s;res();},fail:rej}));
 out.stepsMs=Date.now()-t0;out.steps=C.shoreFieldSum(field);out.slices=stat;
 const bin=C.encodeShoreField(field,quads,G,S.SHORE_LEVELS,'test'),gz=zlib.gzipSync(bin,{level:9});out.fileRaw=bin.length;out.fileGzip=gz.length;
 const h=C.shoreFileHeader(bin);out.sections=Object.fromEntries(Object.entries(h.sec).map(([k,[o,n]])=>[k,[n,zlib.gzipSync(bin.subarray(8+Math.ceil(new DataView(bin.buffer).getUint32(4,true)/4)*4+o).subarray(0,n),{level:9}).length]]));
 out.tiles=field.tiles.length;out.verts=field.tiles.reduce((s,t)=>s+t.lifts.length,0);
 let dec=null;const t1=Date.now();await new Promise((res,rej)=>S.runShoreSliced(S.shoreFileSteps(bin,f=>{dec=f;}),{budget:5,next:fn=>setImmediate(fn),done:s=>{out.decodeSlices=s;res();},fail:rej}));
 out.decodeMs=Date.now()-t1;out.decoded=C.shoreFieldSum(dec);
 const o=arg('out',null);if(o)fs.writeFileSync(o,bin);
 out.match=out.ref===out.sync&&out.sync===out.steps&&out.steps===out.decoded;
 console.log(JSON.stringify(out,null,1));process.exit(out.match?0:1);
})().catch(e=>{console.error(e);process.exit(1);});
