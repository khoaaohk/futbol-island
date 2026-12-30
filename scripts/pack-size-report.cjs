#!/usr/bin/env node
// Island pack SIZE report (Nov 30 2026, lane pb-size). Offline: reads a bake's packs (v1 'index-delta' or v2 'q1'), rebuilds the
// writer's chunk input, and prints one table: bytes by attribute (raw / gzip-9) and by chunk kind, then the projected totals of
// each size lever alone and combined (re-encoding the same chunks with scripts/bake-island-packs.cjs encodePack).
// usage: node scripts/pack-size-report.cjs [--dir=public/island/<bakeId>/packs] [--quick] [--meshopt] [--dups]
//   --quick: levers on every 4th pack only (scaled). --meshopt: meshoptimizer vertex codec reference (only if it is in node_modules).
//   --dups: translation-only duplicate-piece estimate (shared geometry lever).
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const P=require('./bake-island-packs.cjs'),C=require('./island-pack-codec.cjs');
const args=process.argv.slice(2),arg=(k,d)=>{const a=args.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;};
const base=path.resolve(__dirname,'..');
function defaultDir(){const cur=JSON.parse(fs.readFileSync(path.join(base,'public/island/current.json'),'utf8'));return path.join(base,'public/island',cur.comic,'packs');}
const MB=b=>(b/1048576).toFixed(2).padStart(7);
const gz=b=>zlib.gzipSync(b,{level:9}).length,br=b=>args.includes('--no-br')?0:zlib.brotliCompressSync(b,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:Number(arg('brq','9')),[zlib.constants.BROTLI_PARAM_LGWIN]:22,[zlib.constants.BROTLI_PARAM_SIZE_HINT]:b.length}}).length;

/** A v4 pack (island-pack-v4.cjs) through the page's own decoder: the same chunk input. */
const bytesOf=a=>new Uint8Array(a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength));let D4=null;
const chunksV4=b=>{D4??=require('./pack-decoder.cjs').loadDecoder();return D4.decodePack(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'v4').map(c=>({key:c.key,count:c.count,
 attributes:Object.fromEntries(Object.entries(c.attributes).map(([k,a])=>[k,{t:a.type,itemSize:a.itemSize,normalized:!!a.normalized,length:a.array.length,bytes:bytesOf(a.array)}])),
 index:c.index?{t:c.index.type,length:c.index.array.length,bytes:Buffer.from(bytesOf(c.index.array))}:null,draw:c.drawRange?[c.drawRange.start,c.drawRange.count]:undefined,groups:c.groups,sphere:c.sphere,box:c.box,meta:c.meta}));};
/** Decoded packs -> writer chunk input (exact v1 / v2 round trip). */
function readPacks(dir){
 const m=JSON.parse(fs.readFileSync(require('./island-lists.cjs').manifestFile(dir),'utf8'));const packs=[];
 for(const p of m.packs){const b=zlib.gunzipSync(fs.readFileSync(p.file.startsWith('/island/')?path.resolve(dir,'../..',p.file.slice(8)):path.join(dir,p.file))/* flip-2: v3 files live in <island root>/p/ */);const hl=b.readUInt32LE(4),start=8+hl,h=JSON.parse(b.subarray(8,start));if(h.v===4){packs.push({entry:p,chunks:chunksV4(b)});continue;}
  const u8=new Uint8Array(b.buffer,b.byteOffset,b.length),chunks=[];
  for(const c of h.chunks){const attributes={};
   for(const name in c.a){const a=c.a[name];let bytes;
    if(a.q){const f=C.decodeAttr(u8,start,a);bytes=new Uint8Array(f.buffer);}else bytes=new Uint8Array(b.buffer.slice(b.byteOffset+start+a.o,b.byteOffset+start+a.o+a.l*P.ELEM[a.t]));
    if(c.r){const k=P.ELEM[a.t],src=a.q?new Float32Array(bytes.buffer):new (a.t==='f32'?Float32Array:Uint8Array)(bytes.buffer),s=a.q||a.t==='f32'?a.s:a.s*k;
     const e=C.expand(src,s,u8,start+c.r.o,c.count);bytes=new Uint8Array(e.buffer,e.byteOffset,e.byteLength);}
    attributes[name]={t:a.t,itemSize:a.s,normalized:!!a.n,length:c.r?c.count*a.s:a.l,bytes};}
   let index=null;if(c.x){const k=P.ELEM[c.x.t],n=c.x.l,src=b.subarray(start+c.x.o,start+c.x.o+n*k),out=Buffer.alloc(n*k);
    if(c.x.f==='d'){let p=0;for(let i=0;i<n;i++){let d=0;for(let j=0;j<k;j++)d+=src[j*n+i]*2**(8*j);p=k===2?(p+d)&0xffff:(p+d)%4294967296;k===2?out.writeUInt16LE(p,i*2):out.writeUInt32LE(p,i*4);}}else src.copy(out);
    index={t:c.x.t,length:n,bytes:out};}
   chunks.push({key:c.key,count:c.count,attributes,index,draw:c.draw,groups:c.groups,sphere:c.sphere,box:c.box,meta:c.m});}
  packs.push({entry:p,chunks});}
 return {manifest:m,packs};
}
const kindOf=c=>{const t=String(c.meta?.tag??'');return (t.endsWith(':cd')?'cd':t.includes(':true')?'cast':'nocast')+(c.attributes.uv?'+uv':'');};
const group=n=>n==='position'||n==='normal'||n==='color'||n==='uv'?n:'other';

if(require.main===module){
 const dir=arg('dir')?path.resolve(arg('dir')):defaultDir();
 const t0=Date.now(),{manifest,packs}=readPacks(dir);
 console.log(`pack size report: ${dir.replace(base+'/','')}  format v${manifest.v} ${manifest.filter}  ${packs.length} packs, ${packs.reduce((s,p)=>s+p.chunks.length,0)} chunks, as served ${MB(manifest.bytes)} MB`);
 // 1. by attribute and by kind (gzip of each attribute's v1 bytes concatenated per pack, summed)
 const byA={},byK={};
 for(const p of packs){const per={};for(const c of p.chunks){const k=kindOf(c);byK[k]??={n:0,v:0,raw:0};byK[k].n++;byK[k].v+=c.count;
   for(const name in c.attributes){const g=group(name);(per[g]??=[]).push(c.attributes[name].bytes);byK[k].raw+=c.attributes[name].bytes.length;}
   if(c.index){(per.index??=[]).push(P.shuffle(P.delta(c.index.bytes,c.index.t),P.ELEM[c.index.t]));byK[k].raw+=c.index.bytes.length;}}
  for(const g in per){const b=Buffer.concat(per[g].map(x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength)));byA[g]??={raw:0,gz:0};byA[g].raw+=b.length;byA[g].gz+=gz(b);}}
 console.log('\nby attribute (v1 bytes)        raw MB   gzip MB');for(const g of ['position','normal','color','uv','other','index'])if(byA[g])console.log(`  ${g.padEnd(26)}${MB(byA[g].raw)}  ${MB(byA[g].gz)}`);
 console.log('by chunk kind            chunks  vertices   raw MB');for(const [k,v] of Object.entries(byK).sort((a,b)=>b[1].raw-a[1].raw))console.log(`  ${k.padEnd(22)}${String(v.n).padStart(6)}${String(v.v).padStart(10)}  ${MB(v.raw)}`);
 // 2. levers: re-encode the same chunk lists
 const step=args.includes('--quick')?4:1,sel=packs.filter((_,i)=>i%step===0),scale=packs.reduce((s,p)=>s+p.entry.bytes,0)/sel.reduce((s,p)=>s+p.entry.bytes,0),rawScale=packs.reduce((s,p)=>s+p.entry.raw,0)/sel.reduce((s,p)=>s+p.entry.raw,0);
 const variants=[
  ['before: v1 index-delta (gzip)',{filter:'index-delta'},1],
  ['a   quantise only (no delta, no dedupe)',{filter:'q1',codec:{delta:false,dedupe:false}}],
  ['b   dedupe only (lossless, raw floats)',{filter:'q1',codec:{dedupe:true,noQuant:true}}],
  ['a+b quantise + delta/zigzag',{filter:'q1',codec:{dedupe:false}}],
  ['a+b+dedupe = q1 (old 0.24 mm / 12-bit defaults)',{filter:'q1',codec:{posE:11,colorE:16,octBits:12,palQ:false}}],
  ['SHIPPED q1 defaults',{filter:'q1'},1],
  ['q1 + colour 2^-12',{filter:'q1',codec:{colorE:12}}],
  ['q1 + positions 2^-10 m',{filter:'q1',codec:{posE:10}}],
  ['q1 + normals oct 10 bit',{filter:'q1',codec:{octBits:10}}],
  ['q1 + positions 2^-9 m',{filter:'q1',codec:{posE:9}}],
  ['q1 + pos 2^-9, colour 2^-12, oct 10',{filter:'q1',codec:{posE:9,colorE:12,octBits:10}}],
  ['  + colour palette of snapped values',{filter:'q1',codec:{posE:9,colorE:12,octBits:10,palQ:true}}],
  ['pos 2^-10, colour 2^-12 snapped pal, oct 11',{filter:'q1',codec:{posE:10,colorE:12,octBits:11,palQ:true}}],
  ['pos 2^-10, colour 2^-11 snapped pal, oct 10',{filter:'q1',codec:{posE:10,colorE:11,octBits:10,palQ:true}}],
 ];
 console.log(`\nlever (${step>1?'every '+step+'th pack, scaled':'all packs'}; brotli q${arg('brq','9')} on 2 rows)      raw MB   gzip MB  brotli MB`);
 for(const [label,o,withBr] of variants){let r=0,g=0,b=0;const t=Date.now();
  for(const p of sel){const buf=encodeVariant(p.chunks,o);r+=buf.length;g+=gz(buf);if(withBr)b+=br(buf);}
  console.log(`  ${label.padEnd(44)}${MB(r*rawScale)}  ${MB(g*scale)}  ${MB(b*scale)}   (${((Date.now()-t)/1000).toFixed(0)} s)`);}
 if(args.includes('--meshopt'))meshoptRef(sel,scale);
 if(args.includes('--dups'))dupEstimate(packs);
 console.log(`\n(${((Date.now()-t0)/1000).toFixed(0)} s)`);
}
/** encodePack, plus the report-only "quantise without delta" variant (packStreams swapped for plain interleaved ints). */
function encodeVariant(chunks,o){
 const cd=o.codec||{};
 if(cd.noQuant){const orig=C.encodeAttr;C.encodeAttr=()=>null;try{return P.encodePack(chunks,o);}finally{C.encodeAttr=orig;}}
 if(cd.delta!==false)return P.encodePack(chunks,o);
 const orig=C.packStreams;C.packStreams=(comps,n)=>{const buf=Buffer.alloc(comps.length*n*4);
  for(let i=0;i<n;i++)for(let c=0;c<comps.length;c++)buf.writeInt32LE(comps[c][i]|0,(i*comps.length+c)*4);
  let max=0;for(const s of comps)for(let i=0;i<n;i++)max=Math.max(max,Math.abs(s[i]));if(max<32768){const b2=Buffer.alloc(comps.length*n*2);for(let i=0;i<comps.length*n;i++)b2.writeInt16LE(buf.readInt32LE(i*4),i*2);return {bytes:b2,x:0};}
  return {bytes:buf,x:0};};
 try{return P.encodePack(chunks,o);}finally{C.packStreams=orig;}
}
function meshoptRef(sel,scale){
 let M;try{M=require(path.join(base,'node_modules/meshoptimizer'));}catch{console.log('  meshoptimizer: not in node_modules');return;}
 const E=M.MeshoptEncoder;E.ready.then?void 0:0;
 return E.ready.then(()=>{let g=0;for(const p of sel){const parts=[];for(const c of p.chunks){const n=c.count;
   for(const name in c.attributes){const a=c.attributes[name],f=new Float32Array(a.bytes.buffer.slice(a.bytes.byteOffset,a.bytes.byteOffset+a.bytes.length));
    if(a.t!=='f32'){parts.push(Buffer.from(a.bytes));continue;}const s=a.itemSize,st=Math.ceil(s*2/4)*4,q=new Uint8Array(n*st),dv=new DataView(q.buffer);
    const e=name==='position'?11:name==='uv'?14:16;for(let i=0;i<n;i++)for(let k=0;k<s;k++)dv.setInt16(i*st+k*2,Math.max(-32768,Math.min(32767,Math.round(f[i*s+k]*2**e)&0xffff)),true);
    parts.push(Buffer.from(E.encodeVertexBuffer(q,n,st)));}
   if(c.index)parts.push(P.shuffle(P.delta(c.index.bytes,c.index.t),P.ELEM[c.index.t]));}
   g+=gz(Buffer.concat(parts));}
  console.log(`  meshopt vertex codec (16-bit, wraps; reference only)     gzip ${MB(g*scale)}`);});
}
/** Translation-only duplicate pieces: connected components (by index) hashed on positions relative to their min + normals + colour. */
function dupEstimate(packs){
 const crypto=require('node:crypto');const seen=new Map();let total=0,dup=0;
 for(const p of packs)for(const c of p.chunks){if(!c.index)continue;const n=c.count,par=new Int32Array(n).map((_,i)=>i);const find=x=>{while(par[x]!==x)x=par[x]=par[par[x]];return x;};
  const ix=c.index.t==='u16'?new Uint16Array(c.index.bytes.buffer,c.index.bytes.byteOffset,c.index.length):new Uint32Array(c.index.bytes.buffer,c.index.bytes.byteOffset,c.index.length);
  for(let i=0;i<ix.length;i+=3){const a=find(ix[i]),b=find(ix[i+1]),d=find(ix[i+2]);par[b]=a;par[d]=a;}
  const pos=new Float32Array(c.attributes.position.bytes.buffer.slice(c.attributes.position.bytes.byteOffset,c.attributes.position.bytes.byteOffset+c.attributes.position.bytes.length));
  const comp=new Map();for(let v=0;v<n;v++){const r=find(v);let l=comp.get(r);if(!l)comp.set(r,l=[]);l.push(v);}
  const per=Object.values(c.attributes).reduce((s,a)=>s+a.bytes.length/n,0);
  for(const l of comp.values()){if(l.length<12)continue;let mx=Infinity,my=Infinity,mz=Infinity;for(const v of l){mx=Math.min(mx,pos[v*3]);my=Math.min(my,pos[v*3+1]);mz=Math.min(mz,pos[v*3+2]);}
   const h=crypto.createHash('sha1');const q=new Int32Array(l.length*3);l.forEach((v,k)=>{q[k*3]=Math.round((pos[v*3]-mx)*2048);q[k*3+1]=Math.round((pos[v*3+1]-my)*2048);q[k*3+2]=Math.round((pos[v*3+2]-mz)*2048);});
   h.update(Buffer.from(q.buffer));const key=h.digest('hex'),bytes=l.length*per;total+=bytes;if(seen.has(key))dup+=bytes;else seen.set(key,1);}}
 console.log(`  shared geometry (translation-only repeats of pieces >= 12 verts): ${MB(dup)} of ${MB(total)} MB raw vertex bytes = ${(100*dup/Math.max(1,total)).toFixed(1)} %`);
}
module.exports={readPacks};
