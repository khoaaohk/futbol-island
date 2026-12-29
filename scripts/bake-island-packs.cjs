#!/usr/bin/env node
// Island PACK writer (Nov 30 2026, lane "loader"). Groups baked chunk geometries into ~3 MB packs ordered by distance from the
// spawn point, writes each pack pre-gzipped under a content-hashed immutable name, and a manifest the device reads first
// (lib/town/islandPacks.ts streams them; lib/town/islandPacksThree.ts makes BufferGeometries on views into each pack).
//
// Pack file (after gunzip):  'FIP1' | u32 headerBytes | header JSON (utf8, space-padded to 4) | binary sections (each 4-aligned)
//   header = {v, filter, chunks:[{key, count, a:{name:{t,s,n?,o,l}}, x:{t,o,l,f?}|null, draw?, groups?, sphere, box, m?}]}
//   t = 'f32'|'f16'|'u16'|'u32'|'i16'|'u8'|'i8'|'i32', s = itemSize, n = normalized, o = byte offset from the binary start,
//   l = element count. Offsets are 4-aligned and the binary start is 4-aligned, so a typed-array VIEW sits directly on the pack.
//   filter 'q1' (DEFAULT since Nov 30 2026, pack v2, v3 since Dec 29 2026, lane pb-size): index sections as below, plus vertex dedupe and quantised float
//   attributes (scripts/island-pack-codec.cjs; 20.97 -> 9.30 MB gzip on the comic bake; scripts/pack-size-report.cjs). Loader accepts v1 + v2.
//   filter 'index-delta' (v1) = every INDEX section (x.f='d') is stored delta-coded (value minus the previous one, mod 2^bits)
//   and then byte-planar (byte 0 of every element, then byte 1, ...): measured on the comic bake, index 5.62 MB gzip -> 0.11 MB.
//   Shuffling float streams made them WORSE (position 9.6 -> 13.5 MB gzip), so attributes stay plain. The device decodes an index
//   section in place (one section-sized temp copy), so attribute views stay views on the pack buffer.
// Manifest (manifest.json, small): {format:'fi-island-packs', v, bakeId, look, spawn, filter, encoding:'gzip', raw, bytes,
//   packs:[{id, file, bytes, raw, hash (fnv1a32 of the file bytes, hex), chunks:[key...], bounds:[minX,minZ,maxX,maxZ], dist}]}
//
// usage: node scripts/bake-island-packs.cjs [--filter=q1|index-delta|none] [--target=3] [--measure]
//   reads the spike bake (public/island/current.json -> <bakeId>/manifest.json + g<k>.bin) and writes public/island/<bakeId>/packs/.
//   --measure prints gzip-9 / brotli-9 totals for the filters instead of choosing one.
// From another script: const {writePacks}=require('./bake-island-packs.cjs'); writePacks(chunks,{outDir,bakeId,look}).
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const FORMAT='fi-island-packs',VERSION=2,PACK_V=3/* the pack HEADER of filter 'q1': 3 since Dec 29 2026 (own dedupe of an attribute, island-pack-codec.cjs) */,SPAWN={x:103,z:-20},MAGIC=0x31504946;// 'FIP1' little-endian
const C=require('./island-pack-codec.cjs');
const ELEM={f32:4,u32:4,i32:4,f16:2,u16:2,i16:2,u8:1,i8:1};
const align4=n=>(n+3)&~3;

/** FNV-1a 32-bit over bytes (the cheap integrity hash the device recomputes). */
function fnv1a(u8){let h=0x811c9dc5;for(let i=0;i<u8.length;i++){h^=u8[i];h=Math.imul(h,0x01000193);}return (h>>>0).toString(16).padStart(8,'0');}
/** Byte-planar shuffle of `src` (Uint8Array) with element size k. */
const asBuf=u=>Buffer.isBuffer(u)?u:Buffer.from(u.buffer,u.byteOffset,u.byteLength);
function shuffle(src,k){if(k<2)return src;const n=src.length/k,out=Buffer.allocUnsafe(src.length);for(let j=0;j<k;j++){const o=j*n;for(let i=0;i<n;i++)out[o+i]=src[i*k+j];}return out;}
/** Delta-codes an index section (u16 / u32 little-endian) mod 2^bits. */
function delta(src,t){src=asBuf(src);const k=ELEM[t],n=src.length/k,out=Buffer.allocUnsafe(src.length);let p=0;
 for(let i=0;i<n;i++){const v=k===2?src.readUInt16LE(i*k):src.readUInt32LE(i*k);if(k===2)out.writeUInt16LE((v-p)&0xffff,i*k);else out.writeUInt32LE((v-p)>>>0,i*k);p=v;}return out;}

/**
 * Chunk input: {key:string, count:number, attributes:{name:{t,itemSize,normalized,bytes:Uint8Array,length}},
 *   index:{t,bytes,length}|null, draw?:[start,count], groups?, sphere:[x,y,z,r], box:[minX,minY,minZ,maxX,maxY,maxZ], meta?}
 * Returns the packs in spawn-distance order: [{chunks:[...], dist}].
 */
function planPacks(chunks,{spawn=SPAWN,targetBytes=3*1048576}={}){
 const sized=chunks.map(c=>{let b=0;for(const k in c.attributes)b+=align4(c.attributes[k].bytes.length);if(c.index)b+=align4(c.index.bytes.length);
  return {c,b,dist:Math.hypot(c.sphere[0]-spawn.x,c.sphere[2]-spawn.z)};}).sort((a,b)=>a.dist-b.dist||(a.c.key<b.c.key?-1:1));
 const packs=[];let cur=null;
 for(const s of sized){if(!cur||(cur.bytes>0&&cur.bytes+s.b>targetBytes)){cur={chunks:[],bytes:0,dist:s.dist};packs.push(cur);}cur.chunks.push(s.c);cur.bytes+=s.b;}
 return packs;
}
/** Encodes one pack (uncompressed bytes).
 *  filter 'q1' (pack v2, Nov 30 2026 lane pb-size): index sections as 'index-delta'; vertex dedupe (chunk `r`) and f32 attributes
 *  through scripts/island-pack-codec.cjs (header a.q; a.l = elements of the STORED vertices = r.u * itemSize when deduped).
 *  `codec` = codec options (report / tests). */
function encodePack(chunks,{filter='q1',codec={}}={}){
 const sections=[];let off=0;const head=[];const idxDelta=filter==='index-delta'||filter==='q1',q1=filter==='q1',O={...C.DEFAULT_OPTS,...codec};
 const raw=b=>{const o=off;sections.push(b);off+=b.length;const pad=align4(off)-off;if(pad){sections.push(Buffer.alloc(pad));off+=pad;}return o;};
 const put=(sec,isIndex)=>raw(isIndex&&idxDelta?shuffle(delta(sec.bytes,sec.t),ELEM[sec.t]):asBuf(sec.bytes));
 for(const c of chunks){const a={},names=Object.keys(c.attributes);
  for(const name of names){const at=c.attributes[name];if(at.bytes.length!==at.length*ELEM[at.t])throw new Error(`${c.key} ${name}: byte length`);}
  const n=c.count,d=q1&&O.dedupe&&names.length&&names.every(k=>c.attributes[k].length===n*c.attributes[k].itemSize)?C.dedupe(names.map(k=>c.attributes[k]),n):null;
  const r=d?{o:raw(d.remap.bytes),x:d.remap.x,u:d.u}:null;
  for(const name of names){const at=c.attributes[name],s=at.itemSize,k=ELEM[at.t];let bytes=asBuf(at.bytes),len=at.length;
   if(d){const src=bytes,nb=Buffer.alloc(d.u*s*k);for(let j=0;j<d.u;j++)src.copy(nb,j*s*k,d.first[j]*s*k,(d.first[j]+1)*s*k);bytes=nb;len=d.u*s;}
   let enc=null;if(q1&&at.t==='f32')enc=C.encodeAttr(name,new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)),s,codec);
   const e={t:at.t,s,...(at.normalized?{n:1}:{})};
   if(enc){const q=enc.q;if(enc.pal)q.pl.o=raw(enc.pal);if(enc.own)q.r.o=raw(enc.own);a[name]={...e,o:raw(enc.main),l:len,q};}else a[name]={...e,o:raw(bytes),l:len};}
  const x=c.index?{t:c.index.t,o:put(c.index,true),l:c.index.length,...(idxDelta?{f:'d'}:{})}:null;
  head.push({key:c.key,count:c.count,a,...(r?{r}:{}),x,...(c.draw?{draw:c.draw}:{}),...(c.groups?{groups:c.groups}:{}),sphere:c.sphere,box:c.box,...(c.meta?{m:c.meta}:{})});}
 let json=Buffer.from(JSON.stringify({v:q1?PACK_V:1,filter,chunks:head}),'utf8');const padded=align4(json.length);if(padded>json.length)json=Buffer.concat([json,Buffer.alloc(padded-json.length,0x20)]);
 const pre=Buffer.alloc(8);pre.writeUInt32LE(MAGIC,0);pre.writeUInt32LE(json.length,4);
 return Buffer.concat([pre,json,...sections]);
}
/** Writes packs + manifest.json into outDir (replaced). Returns the manifest. */
function writePacks(chunks,{outDir,bakeId,look,spawn=SPAWN,targetBytes=3*1048576,filter='q1',level=9}){
 fs.rmSync(outDir,{recursive:true,force:true});fs.mkdirSync(outDir,{recursive:true});
 const plan=planPacks(chunks,{spawn,targetBytes});let raw=0,bytes=0;const packs=[];
 plan.forEach((p,k)=>{const rawBuf=encodePack(p.chunks,{filter}),gz=zlib.gzipSync(rawBuf,{level});
  const id='p'+String(k).padStart(3,'0'),file=`${id}-${crypto.createHash('sha256').update(gz).digest('hex').slice(0,12)}.bin`;fs.writeFileSync(path.join(outDir,file),gz);
  let mnX=Infinity,mnZ=Infinity,mxX=-Infinity,mxZ=-Infinity;for(const c of p.chunks){mnX=Math.min(mnX,c.box[0]);mnZ=Math.min(mnZ,c.box[2]);mxX=Math.max(mxX,c.box[3]);mxZ=Math.max(mxZ,c.box[5]);}
  raw+=rawBuf.length;bytes+=gz.length;
  packs.push({id,file,bytes:gz.length,raw:rawBuf.length,hash:fnv1a(gz),rsha:crypto.createHash('sha1').update(rawBuf).digest('hex').slice(0,12)/* release-2: the decoded bytes' identity (gzip bytes may differ by zlib build) */,chunks:p.chunks.map(c=>c.key),bounds:[mnX,mnZ,mxX,mxZ].map(v=>Math.round(v*100)/100),dist:Math.round(p.dist)});});
 const manifest={format:FORMAT,v:filter==='q1'?2:1,bakeId,look,spawn,filter,encoding:'gzip',raw,bytes,made:new Date().toISOString(),packs};
 fs.writeFileSync(path.join(outDir,'manifest.json'),JSON.stringify(manifest));
 return manifest;
}
/** The spike bake (scripts/bake-island.cjs: manifest.json + g<k>.bin) as writer input. Chunk key = merge index. */
function chunksFromSpikeBake(dir){
 const m=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));const bins=m.bins.map(b=>fs.readFileSync(path.join(dir,b.file)));
 const sec=(s)=>{const n=s.len*ELEM[s.t];return {t:s.t,length:s.len,bytes:bins[s.bin].subarray(s.off,s.off+n)};};
 return {manifest:m,chunks:m.chunks.map(c=>{const attributes={};for(const k in c.attrs){const a=c.attrs[k];attributes[k]={...sec(a),itemSize:a.s,normalized:!!a.n};}
  return {key:String(c.i),count:c.count,attributes,index:c.index?sec(c.index):null,draw:c.draw,groups:c.groups,sphere:c.sphere,box:c.box,meta:{i:c.i,tag:c.tag,mat:c.mat,cast:c.cast}};})};
}
module.exports={FORMAT,VERSION,PACK_V,SPAWN,MAGIC,ELEM,fnv1a,shuffle,delta,planPacks,encodePack,writePacks,chunksFromSpikeBake};

if(require.main===module){
 const args=process.argv.slice(2),arg=(k,d)=>{const a=args.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;};
 const base=path.resolve(__dirname,'..'),look=arg('look','comic'),cur=JSON.parse(fs.readFileSync(path.join(base,'public/island/current.json'),'utf8'));
 const bakeId=cur[look];if(!bakeId)throw new Error('no bake for '+look+': run scripts/bake-island.cjs first');
 const dir=path.join(base,'public/island',bakeId),{chunks}=chunksFromSpikeBake(dir),MB=b=>(b/1048576).toFixed(2);
 const targetBytes=Number(arg('target','3'))*1048576;
 if(args.includes('--measure')){
  const plan=planPacks(chunks,{targetBytes});console.log(`${chunks.length} chunks -> ${plan.length} packs (target ${MB(targetBytes)} MB)`);
  for(const filter of ['none','index-delta','q1']){let raw=0,gz=0,gz6=0,br=0,t=Date.now(),tg=0;
   for(const p of plan){const b=encodePack(p.chunks,{filter});raw+=b.length;gz+=zlib.gzipSync(b,{level:9}).length;gz6+=zlib.gzipSync(b,{level:6}).length;
    br+=zlib.brotliCompressSync(b,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:9}}).length;}
   console.log(`filter ${filter.padEnd(8)} raw ${MB(raw)}  gzip-9 ${MB(gz)}  gzip-6 ${MB(gz6)}  brotli-9 ${MB(br)} MB  (${((Date.now()-t)/1000).toFixed(1)} s)`);}
 }else{
  const t=Date.now(),m=writePacks(chunks,{outDir:path.join(dir,'packs'),bakeId,look,targetBytes,filter:arg('filter','q1')});
  console.log(`packs ${bakeId}: ${m.packs.length} packs, raw ${MB(m.raw)} MB, gzip ${MB(m.bytes)} MB, filter ${m.filter}, largest ${MB(Math.max(...m.packs.map(p=>p.raw)))} MB raw (${((Date.now()-t)/1000).toFixed(1)} s)`);
 }
}
