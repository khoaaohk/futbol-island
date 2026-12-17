#!/usr/bin/env node
// FAR-1 (Dec 17 2026): far-detail stand-ins for the island, an ADD-ON bake step. Reads a finished pre-built island bake (the default
// comic bake and, with FI_BAKE_S2=1, the lag_stadium2 bake: public/island/current*.json -> <bakeId>/packs/{manifest,chunks-meta,
// materials}.json + the content-addressed /island/p/*.bin packs) and writes, per bake, ONE extra pack of low-detail meshes: one mesh per
// 100 m area tile (the area packs' own tile: scripts/island-area-plan.cjs TILE), made of
//  - every building / big structure piece of the tile's chunks (the bake's own merged geometry, pieces from chunks-meta): a simple piece
//    (<= EXACT triangles: wall boxes, gable roofs, canopies) as its own triangles; a complex one simplified by vertex clustering on a
//    FAR_GRID m grid (cluster = the mean of its vertices: inside a convex hull, so the detailed batch covers it); flat faces, albedo per
//    face = material colour x vertex colour (area-weighted; no textures),
//  - every tree / palm / bush as one green lump (an 8-triangle octahedron over its canopy),
//  - no lamps, poles, signs, benches, fences ... (the fishing backdrop's DROPPED_KINDS), no ground overlays (flat pieces, ground / path /
//    trail / pond / sign materials).
// The output is ONE small add-on file per bake ('FIF1', encodeFar below: the camera views' chunk reads it without the pack decoder),
// written as public/island/far/<sha16>.bin with the pointer public/island/far/current.json. NOTHING of the bakes is
// read-modified: the default + s2 bake folders, their packs and ids are untouched (the far step runs after both, and only writes under
// public/island/far/). Runtime: lib/town/camViews/far.ts (lag_far, the camera views' own chunk).
//
// usage: node scripts/bake-island-far.cjs [--root=public/island] [--only=comic|s2] [--tiles=t2_-1,t3_-1] [--grid=3] [--report]
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const base=path.resolve(__dirname,'..');
const P=require('./bake-island-packs.cjs');
const FAR_V=1,TILE=100,CELL=50;
/** grid (m) of the vertex clustering; raised per tile when a tile is over TILE_CAP triangles */
const FAR_GRID=3,TILE_CAP=6000,TOTAL_CAP=60000;
/** fishingBackdrop.ts DROPPED_KINDS + the goals / nets (thin) */
const DROP=new Set(['lamp','pole','signal','flag','sign','bench','table','planter','fence','net','post','bike','crate','bollard','lifebuoy','goal']);
const TREES=new Set(['tree','palm','bush']);
/** materials (materials.json recipe) never in the far layer: ground overlays, signs, glass, neon, water, the beach dressing's own fade */
const SKIP_RECIPE=/applyGroundTint|createTrailMaterial|groundingMaterial|Pond|summitHill|signPlate|arcadeNeon|gashaponGlass|farFadeMaterial|boardMaterial|pitchLogo/;
/** roles never in the far layer: the window panes (a separate dark layer over the walls: clustered, it z-fights with the wall it sits on
 *  and reads as a dark slab) */
const SKIP_ROLE=/windowPaint/;
/** a textured material's colour stands for its picture's average (no picture decode in Node): a warm light grey */
const TEX_AVG=[.72,.68,.62];
const SMALL=2,FLAT=.6;
/** pieces of at most EXACT triangles (wall boxes, gable roofs, canopies) keep their own triangles; the rest are clustered */
const EXACT=24;

function loadDecoder(){
 const ts=require('node:module').createRequire(path.join(base,'package.json'))('typescript');
 const src=ts.transpileModule(fs.readFileSync(path.join(base,'lib/town/islandPacks.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};new Function('exports','module','require',src)(m.exports,m,require);return m.exports;}
const tileOf=(x,z)=>'t'+Math.floor(x/TILE)+'_'+Math.floor(z/TILE);
const cellOfKey=k=>{const [cx,cz]=k.split(':');return [Number(cx),Number(cz)];};
const tileOfKey=k=>{const [cx,cz]=cellOfKey(k);return 't'+Math.floor(cx*CELL/TILE)+'_'+Math.floor(cz*CELL/TILE);};

/** One material's albedo multiplier (linear) or null = skipped. */
function matInfo(rec){if(!rec)return null;if(SKIP_RECIPE.test(rec.recipe||'')||SKIP_ROLE.test(rec.role||''))return null;const pr=rec.params?.props||{};
 if(pr.visible===false||pr.transparent&&(pr.opacity??1)<.6||pr.opacity!==undefined&&pr.opacity<.6)return null;
 const c=pr.color?.$c?[...pr.color.$c]:[1,1,1];if(rec.tex&&rec.tex.map){c[0]*=TEX_AVG[0];c[1]*=TEX_AVG[1];c[2]*=TEX_AVG[2];}
 return {c,vc:!!pr.vertexColors};}

/** Builds the far geometry of one tile from its sources [{pos,col,idx,starts,kinds,mat}]. Returns {pos,nrm,col,tris,grid}. */
function buildTile(src,grid){
 const cl=new Map(),tri=new Map();let lumps=[];const direct=[];let nExact=0,nClus=0;
 const cid=(x,y,z)=>{const k=Math.floor(x/grid)+','+Math.floor(y/grid)+','+Math.floor(z/grid);let c=cl.get(k);if(!c){c={id:cl.size,x:0,y:0,z:0,n:0};cl.set(k,c);}c.x+=x;c.y+=y;c.z+=z;c.n++;return c.id;};
 for(const s of src){const {pos,col,idx,mat,v0,v1,i0,i1:t,kind}=s;
  {
   const [x0,y0,z0,x1,y1,z1]=s.box;
   const size=Math.max(x1-x0,y1-y0,z1-z0);
   const albedo=i=>{const m=mat.c;return mat.vc&&col?[m[0]*col[i*3],m[1]*col[i*3+1],m[2]*col[i*3+2]]:m;};
   if(TREES.has(kind)){// the canopy: vertices in the top 45 % of the piece
    const cut=y0+(y1-y0)*(kind==='bush'?0:.55);let a=[0,0,0],n=0,cx0=Infinity,cz0=Infinity,cx1=-Infinity,cz1=-Infinity,cy0=Infinity;
    for(let v=v0;v<v1;v++){const y=pos[v*3+1];if(y<cut)continue;const x=pos[v*3],z=pos[v*3+2];if(x<cx0)cx0=x;if(x>cx1)cx1=x;if(z<cz0)cz0=z;if(z>cz1)cz1=z;if(y<cy0)cy0=y;const c=albedo(v);a[0]+=c[0];a[1]+=c[1];a[2]+=c[2];n++;}
    if(n&&size>=1.5)lumps.push({x:(cx0+cx1)/2,y:(cy0+y1)/2,z:(cz0+cz1)/2,rx:Math.max(.8,(cx1-cx0)/2*.9),ry:Math.max(.8,(y1-cy0)/2*.95),rz:Math.max(.8,(cz1-cz0)/2*.9),c:a.map(v=>v/n),bottom:y0});
    continue;}
   if(!kind&&size<SMALL)continue;
   if(Math.max(x1-x0,z1-z0)>120)continue;// long thin runs (rails, wires, sea-wall rails): not a skyline shape
   if(y1-y0<FLAT)continue;// ground overlays / decks: the far land carries the ground
   const nt=(t-i0)/3;
   if(nt<=EXACT){nExact++;// a simple piece (a wall box, a gable roof, a canopy): its own triangles, flat
    for(let i=i0;i<t;i+=3){const a=idx[i],b=idx[i+1],c=idx[i+2];const A=[pos[a*3],pos[a*3+1],pos[a*3+2]],Bv=[pos[b*3],pos[b*3+1],pos[b*3+2]],C=[pos[c*3],pos[c*3+1],pos[c*3+2]];
     const ux=Bv[0]-A[0],uy=Bv[1]-A[1],uz=Bv[2]-A[2],vx=C[0]-A[0],vy=C[1]-A[1],vz=C[2]-A[2];let n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];const l=Math.hypot(...n);if(!(l>1e-6))continue;n=n.map(q=>q/l);
     const ca=albedo(a),cb=albedo(b),cc=albedo(c),col=[(ca[0]+cb[0]+cc[0])/3,(ca[1]+cb[1]+cc[1])/3,(ca[2]+cb[2]+cc[2])/3];direct.push([A,Bv,C,n,col]);}
    continue;}
   // a complex piece (a building with its windows / balconies / trims, a round tower, the bowl): vertex clustering below. (FAR-1 spike:
   // its axis box, even inset 0.6 m and in the dominant face colour, read as dark slabs over the real fronts: rejected, far1/pictures/c6.jpg)
   nClus++;
   for(let i=i0;i<t;i+=3){const a=idx[i],b=idx[i+1],c=idx[i+2];
    const ax=pos[a*3],ay=pos[a*3+1],az=pos[a*3+2],bx=pos[b*3],by=pos[b*3+1],bz=pos[b*3+2],cx=pos[c*3],cy=pos[c*3+1],cz=pos[c*3+2];
    const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az,nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,ar=Math.hypot(nx,ny,nz)/2;if(!(ar>1e-6))continue;
    const A=cid(ax,ay,az),B=cid(bx,by,bz),C=cid(cx,cy,cz);if(A===B||B===C||A===C)continue;
    // canonical rotation (keeps the winding): smallest id first
    let k;if(A<B&&A<C)k=A+'/'+B+'/'+C;else if(B<C)k=B+'/'+C+'/'+A;else k=C+'/'+A+'/'+B;
    const ca=albedo(a),cb=albedo(b),cc=albedo(c);let e=tri.get(k);if(!e){e={k,r:0,g:0,b:0,nx:0,ny:0,nz:0,ar:0};tri.set(k,e);}
    e.r+=(ca[0]+cb[0]+cc[0])/3*ar;e.g+=(ca[1]+cb[1]+cc[1])/3*ar;e.b+=(ca[2]+cb[2]+cc[2])/3*ar;e.nx+=nx/2;e.ny+=ny/2;e.nz+=nz/2;e.ar+=ar;}}}
 const ids=[...cl.values()].sort((a,b)=>a.id-b.id),cp=new Float32Array(ids.length*3);for(const c of ids){cp[c.id*3]=c.x/c.n;cp[c.id*3+1]=c.y/c.n;cp[c.id*3+2]=c.z/c.n;}
 const P_=[],N=[],Cc=[];
 const push=(p,n,c)=>{P_.push(p[0],p[1],p[2]);N.push(n[0],n[1],n[2]);Cc.push(c[0],c[1],c[2]);};
 for(const e of tri.values()){const [A,B,C]=e.k.split('/').map(Number);const a=[cp[A*3],cp[A*3+1],cp[A*3+2]];let b=[cp[B*3],cp[B*3+1],cp[B*3+2]],c=[cp[C*3],cp[C*3+1],cp[C*3+2]];
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],gx=uy*vz-uz*vy,gy=uz*vx-ux*vz,gz=ux*vy-uy*vx,gl=Math.hypot(gx,gy,gz);
  if(!(gl>1e-4))continue;// collapsed to a line
  const nl=Math.hypot(e.nx,e.ny,e.nz)||1;let n=[e.nx/nl,e.ny/nl,e.nz/nl];
  if(gx*n[0]+gy*n[1]+gz*n[2]<0){const t=b;b=c;c=t;}// keep the source side facing out
  n=[gx/gl,gy/gl,gz/gl];if(n[0]*e.nx+n[1]*e.ny+n[2]*e.nz<0)n=n.map(v=>-v);
  const col=[e.r/e.ar,e.g/e.ar,e.b/e.ar];push(a,n,col);push(b,n,col);push(c,n,col);}
 for(const [a,b,c,n,col] of direct){push(a,n,col);push(b,n,col);push(c,n,col);}
 // tree lumps: octahedron (8 faces), flat normals
 const OCT=[[0,1,0],[1,0,0],[0,0,1],[-1,0,0],[0,0,-1],[0,-1,0]],F=[[0,2,1],[0,3,2],[0,4,3],[0,1,4],[5,1,2],[5,2,3],[5,3,4],[5,4,1]];
 for(const l of lumps){const v=OCT.map(o=>[l.x+o[0]*l.rx,l.y+o[1]*l.ry,l.z+o[2]*l.rz]);
  for(const f of F){const a=v[f[0]],b=v[f[1]],c=v[f[2]];const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];let n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];const nl=Math.hypot(...n)||1;n=n.map(q=>q/nl);
   const sh=f[0]===5?.82:1;push(a,n,l.c.map(q=>q*sh));push(b,n,l.c.map(q=>q*sh));push(c,n,l.c.map(q=>q*sh));}}
 if(process.env.FAR_DEBUG)console.error('tile modes exact',nExact,'cluster',nClus);return {pos:new Float32Array(P_),nrm:new Float32Array(N),col:Cc,tris:P_.length/9,lumps:lumps.length,grid,nExact,nClus};}

/** Reads one bake and returns the far chunks (writer input for encodePack). */
function farChunks(root,bakeId,L,o={}){
 const dir=path.join(root,bakeId,'packs'),man=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8')),meta=JSON.parse(fs.readFileSync(path.join(dir,'chunks-meta.json'),'utf8')),
  mats=JSON.parse(fs.readFileSync(path.join(dir,'materials.json'),'utf8'));
 const metaBy=new Map(meta.chunks.map(c=>[c.key,c])),recBy=new Map(mats.recipes.map(r=>[r.mat,r]));
 const want=o.tiles?new Set(o.tiles):null,byTile=new Map();let srcTris=0;
 for(const p of man.packs){const f=p.file.startsWith('/island/')?path.join(root,p.file.slice('/island/'.length)):path.join(dir,p.file);
  const gz=fs.readFileSync(f),raw=zlib.gunzipSync(gz),ab=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
  for(const c of L.decodePack(ab,p.id)){const m=metaBy.get(c.key);if(!m||!m.pieces||!c.index)continue;if(m.flags&&m.flags.vis===false)continue;
   const mat=matInfo(recBy.get(m.mat));if(!mat)continue;
   const pa=c.attributes.position,ca=c.attributes.color;if(!pa||pa.itemSize!==3)continue;
   const toF=a=>a.array instanceof Float32Array?a.array:Float32Array.from(a.array,v=>a.normalized?v/(a.type==='u8'?255:a.type==='u16'?65535:1):v);
   const idx=c.drawRange&&c.drawRange.count>=0?c.index.array.subarray(c.drawRange.start,c.drawRange.start+c.drawRange.count):c.index.array;srcTris+=idx.length/3;
   const pos=toF(pa),col=ca&&ca.itemSize===3?toF(ca):null,starts=m.pieces.starts,kinds=m.pieces.kinds,nv=pos.length/3;let t=0;
   for(let p=0;p<starts.length;p++){const v0=starts[p],v1=p+1<starts.length?starts[p+1]:nv,i0=t;while(t<idx.length&&idx[t]<v1&&idx[t]>=v0)t+=3;const kind=kinds[p]||'';
    if(DROP.has(kind)||t===i0)continue;let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
    for(let i=v0*3;i<v1*3;i+=3){const x=pos[i],y=pos[i+1],z=pos[i+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;}
    /* FAR-1: a piece belongs to the tile of its own centre (a chunk's cell is where it was batched: the island-wide chunks sit in 0:0) */
    const tile=tileOf((x0+x1)/2,(z0+z1)/2);if(want&&!want.has(tile))continue;let q=byTile.get(tile);if(!q){q=[];byTile.set(tile,q);}
    const rec={pos,col,idx,mat,v0,v1,i0,i1:t,kind,box:[x0,y0,z0,x1,y1,z1]};q.push(rec);if(o.collect&&!TREES.has(kind)&&y1-y0>=FLAT&&(kind||Math.max(x1-x0,y1-y0,z1-z0)>=SMALL))o.collect.push(rec);}}}
 const out=[];let tris=0;
 for(const [tile,src] of [...byTile].sort((a,b)=>a[0]<b[0]?-1:1)){let g=o.grid||FAR_GRID,r=buildTile(src,g);while(r.tris>TILE_CAP&&g<12){g+=1;r=buildTile(src,g);}
  if(!r.tris)continue;tris+=r.tris;out.push({tile,r});}
 return {out,tris,srcTris,bakeId};}

/** The far file (gzip of): 'FIF1' | u32 header bytes | header JSON (space-padded to 4) | per SUPER tile (SUPER x SUPER area tiles, 300 m),
 *  4-aligned: position i16x3 normalized (over the super tile's box: centre `c` + half size `h`), normal i8x3 normalized, colour u8x3
 *  normalized (linear albedo). Not indexed (flat faces). The member 100 m tiles are contiguous vertex runs `m:[{k,s,n,b}]` (b = their
 *  x/z box): the runtime draws a whole super tile in ONE draw when all its members are far, else only the far members (a draw range each,
 *  the same GPU buffer). lib/town/camViews/far.ts reads it with typed-array views (no copies): 12 B per vertex on the GPU. */
const FAR_MAGIC=0x31464946,SUPER=3;// 'FIF1'
function encodeFar(out){const parts=[],head=[];let off=0;const put=u8=>{const o=off;parts.push(Buffer.from(u8.buffer,u8.byteOffset,u8.byteLength));off+=u8.byteLength;const pad=(4-off%4)%4;if(pad){parts.push(Buffer.alloc(pad));off+=pad;}return o;};
 const sk=t=>{const [x,z]=t.slice(1).split('_').map(Number);return 's'+Math.floor(x/SUPER)+'_'+Math.floor(z/SUPER);},groups=new Map();
 for(const o of out){const k=sk(o.tile);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(o);}
 let gpu=0;
 for(const [k,mem] of [...groups].sort((a,b)=>a[0]<b[0]?-1:1)){let n=0,x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;const ms=[];
  for(const {tile,r} of mem){const nv=r.pos.length/3;let a0=Infinity,b0=Infinity,a1=-Infinity,b1=-Infinity;for(let i=0;i<r.pos.length;i+=3){const x=r.pos[i],y=r.pos[i+1],z=r.pos[i+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;if(x<a0)a0=x;if(x>a1)a1=x;if(z<b0)b0=z;if(z>b1)b1=z;}
   ms.push({k:tile,s:n,n:nv,b:[a0,b0,a1,b1].map(v=>+v.toFixed(2)),t:r.tris,g:r.grid});n+=nv;}
  const c=[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],h=[Math.max(.01,(x1-x0)/2),Math.max(.01,(y1-y0)/2),Math.max(.01,(z1-z0)/2)];
  const P=new Int16Array(n*3),N=new Int8Array(n*3),C=new Uint8Array(n*3);let o3=0;
  for(const {r} of mem)for(let i=0;i<r.pos.length;i++,o3++){const j=i%3;P[o3]=Math.max(-32767,Math.min(32767,Math.round((r.pos[i]-c[j])/h[j]*32767)));N[o3]=Math.max(-127,Math.min(127,Math.round(r.nrm[i]*127)));C[o3]=Math.max(0,Math.min(255,Math.round(Math.max(0,r.col[i])*255)));}
  const po=put(new Uint8Array(P.buffer)),no=put(new Uint8Array(N.buffer)),co=put(C);gpu+=n*12;
  head.push({k,n,c:c.map(v=>+v.toFixed(3)),h:h.map(v=>+v.toFixed(3)),r:+Math.hypot(h[0],h[1],h[2]).toFixed(2),p:po,nr:no,cl:co,m:ms});}
 let json=Buffer.from(JSON.stringify({v:FAR_V,tiles:head}),'utf8');const pad=(4-json.length%4)%4;if(pad)json=Buffer.concat([json,Buffer.alloc(pad,0x20)]);
 const pre=Buffer.alloc(8);pre.writeUInt32LE(FAR_MAGIC,0);pre.writeUInt32LE(json.length,4);return {buf:Buffer.concat([pre,json,...parts]),head,gpu};}

function bakeFar(root,bakeId,L,o={}){const t=Date.now(),r=farChunks(root,bakeId,L,o),e=encodeFar(r.out),gz=zlib.gzipSync(e.buf,{level:9}),mem=e.head.flatMap(h=>h.m);
 const sha=crypto.createHash('sha256').update(e.buf).digest('hex').slice(0,16),file='/island/far/'+sha+'.bin';
 return {bakeId,file,gz,raw:e.buf.length,bytes:gz.length,hash:P.fnv1a(gz),tiles:mem.length,supers:e.head.length,tris:r.tris,srcTris:Math.round(r.srcTris),ms:Date.now()-t,gpu:e.gpu,
  list:mem.map(h=>({k:h.k,t:h.t,g:h.g,b:h.b}))};}

module.exports={FAR_V,FAR_MAGIC,SUPER,TILE,FAR_GRID,TILE_CAP,TOTAL_CAP,buildTile,farChunks,encodeFar,bakeFar,tileOf};

if(require.main===module){
 const args=process.argv.slice(2),arg=(k,d)=>{const a=args.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;};
 const root=path.resolve(base,arg('root','public/island')),only=arg('only',''),tiles=arg('tiles','')?arg('tiles','').split(','):null,grid=Number(arg('grid','0'))||undefined;
 const L=loadDecoder(),ptr={},farDir=path.join(root,'far');const W={comic:'current.json',s2:'current-s2.json'};let fail=0;
 for(const [k,f] of Object.entries(W)){if(only&&only!==k)continue;const pf=path.join(root,f);if(!fs.existsSync(pf))continue;
  try{const bakeId=JSON.parse(fs.readFileSync(pf,'utf8')).comic;const b=bakeFar(root,bakeId,L,{tiles,grid});
   if(args.includes('--report')){console.log(JSON.stringify({...b,gz:undefined,list:b.list}));continue;}
   fs.mkdirSync(farDir,{recursive:true});fs.writeFileSync(path.join(farDir,path.basename(b.file)),b.gz);
   ptr[k]={bakeId,file:b.file,bytes:b.bytes,raw:b.raw,hash:b.hash,tiles:b.tiles,supers:b.supers,tris:b.tris,gpu:b.gpu};
   console.log(`[bake-island-far] ${k} ${bakeId}: ${b.tiles} tiles in ${b.supers} draws, ${b.tris} triangles (source ${b.srcTris}), ${(b.bytes/1024).toFixed(0)} KB gzip, ${(b.raw/1024).toFixed(0)} KB raw, GPU ${(b.gpu/1048576).toFixed(2)} MB, ${b.ms} ms`);
   if(b.tris>TOTAL_CAP){console.warn(`[bake-island-far] ${k}: ${b.tris} triangles over the cap ${TOTAL_CAP}`);}}
  catch(e){fail++;console.warn('[bake-island-far] '+k+' FAILED: '+(e&&e.stack||e));}}
 if(!args.includes('--report')&&Object.keys(ptr).length){fs.writeFileSync(path.join(farDir,'current.json'),JSON.stringify({format:'fi-island-far',v:FAR_V,...ptr}));}
 process.exit(0);// never fails the site build: no pointer = no far layer (the camera views work as before)
}
