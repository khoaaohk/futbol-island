#!/usr/bin/env node
// STABLE, CONTENT-ADDRESSED island packs (Dec 1 2026, branch packs-stable; owner: "an update downloads only what changed").
//
// Runs after the bake (scripts/bake-island.cjs: ring packs + gameplay / chunks-meta written into public/island/<bakeId>/packs/) and
// rewrites the packs so that the same chunk bytes always give the same pack file, and a local edit only touches the pack(s) that hold
// the edited chunks:
//  - chunk KEY in each pack header = its STABLE key (cell : material key : cast [: cd], chunks-meta `key`), not the merge index
//    (adding one chunk anywhere renumbered every later merge index, i.e. every pack). The header's `m.i` is dropped.
//  - GROUPING = content-defined: chunks in spawn-distance order (as before: nearest first), and a pack ENDS after a chunk whose
//    stable-key hash is 0 mod CUT (or when it reaches MAX_RAW). The old greedy "~3 MB then cut" shifted every later boundary when
//    one chunk grew; here a boundary depends only on the chunk at it, so an edit changes only the pack(s) the edited chunks sit in.
//  - FILE NAME = sha256 of the pack's DECODED bytes (16 hex), under /island/p/ shared by all bakes (immutable, long-cached): an
//    unchanged pack keeps its URL across releases (HTTP cache / Cache Storage hit, no download). Raw-bytes hash, so a zlib that
//    differs between machines never renames a pack.
//  - the data files (gameplay, chunks-meta: already named by content) move to /island/p/ too.
//  - per-chunk content hash `ch` in the manifest (a client mid-session whose pack 404s refetches the manifest and continues only if
//    the chunks it still needs are byte-identical in the new one).
// Pack bytes themselves were already per-chunk (codec 'q1': dedupe, quantisation (2^-e grid per chunk), palettes all per chunk
// attribute; gzip header mtime 0 in Node's zlib): checked by tests/packs-stable.cjs (two bakes -> identical files).
// Manifest v3 (v4 / v5: the same fields, packs with header v3 / v4): {format, v:3, layout:'rings', content:'sha256-raw', bakeId, look, spawn, filter, encoding, raw, bytes, packs:[{id, file:
// '/island/p/<hash>.bin', bytes, raw, hash, rsha, chunks:[stable keys], bounds, dist}], ch:{key: hash}}. Loader: lib/town/islandPacks.ts.
// usage: node scripts/bake-island-stable.cjs [--dir=public/island/<bakeId>/packs]   (in place)
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const P=require('./bake-island-packs.cjs'),V4=require('./island-pack-v4.cjs'),LISTS=require('./island-lists.cjs');
const VERSION=5/* Dec 29 2026: pack headers v4 inside (island-pack-v4.cjs: lanes; 4 = v3 packs, own dedupe: written beside it for pages that are older, island-lists.cjs) */,CUT=16,MAX_RAW=6*1048576,PDIR='p';
const align4=n=>(n+3)&~3;
const sha=(b,n=16)=>crypto.createHash('sha256').update(b).digest('hex').slice(0,n);
function offsets(c){const o=[];for(const k in c.a){o.push(c.a[k].o);const q=c.a[k].q;if(q&&q.pl)o.push(q.pl.o);if(q&&q.r)o.push(q.r.o);}if(c.r)o.push(c.r.o);if(c.x)o.push(c.x.o);return o;}
function rebase(c,d){const e=JSON.parse(JSON.stringify(c));for(const k in e.a){e.a[k].o+=d;const q=e.a[k].q;if(q&&q.pl)q.pl.o+=d;if(q&&q.r)q.r.o+=d;}if(e.r)e.r.o+=d;if(e.x)e.x.o+=d;return e;}
/** One pack (before gzip) -> its header and chunks {key, head, bin, lo, sphere, box}. */
function splitPack(buf,name=''){
 if(buf.readUInt32LE(0)!==P.MAGIC)throw new Error(name+': magic');
 const hl=buf.readUInt32LE(4),head=JSON.parse(buf.subarray(8,8+hl).toString('utf8'));if(head.v===V4.V4)return {head,chunks:V4.outline(buf,head).map(c=>({...c,bin:null,lo:0}))};
 const start=8+hl,binLen=buf.length-start,los=head.chunks.map(c=>Math.min(...offsets(c)));
 return {head,chunks:head.chunks.map((c,k)=>{if(k&&los[k]<=los[k-1])throw new Error(name+': chunk sections out of order');const lo=los[k],hi=k+1<los.length?los[k+1]:binLen;
  return {key:c.key,head:c,bin:Buffer.from(buf.subarray(start+lo,start+hi)),lo,sphere:c.sphere,box:c.box};})};
}
/** Every chunk of a pack folder (v1 / v2 / v3; packs found by the manifest's `file`, relative to `dir` or under the island root). A chunk of a v4 pack
 *  cannot be taken apart into sections: it comes as what the area plan asks (sizes, bounds) with its content hash for `bin`; restable refuses it. */
function readChunks(dir,root=path.resolve(dir,'../..')){
 const m=JSON.parse(fs.readFileSync(LISTS.manifestFile(dir),'utf8')),out=[];
 for(const p of m.packs){const f=p.file.startsWith('/island/')?path.join(root,p.file.slice('/island/'.length)):path.join(dir,p.file);
  const {head,chunks}=splitPack(zlib.gunzipSync(fs.readFileSync(f)),p.file);
  for(const c of chunks)out.push({...c,...(head.v===V4.V4?{bin:Buffer.from(m.ch[c.key],'hex')}:{}),v:head.v,filter:head.filter});}
 return {manifest:m,chunks:out};
}
function buildPack(chunks,v,filter){
 const head=[],secs=[];let off=0;
 for(const c of chunks){head.push(rebase(c.head,off-c.lo));secs.push(c.bin);off+=c.bin.length;const pad=align4(off)-off;if(pad){secs.push(Buffer.alloc(pad));off+=pad;}}
 let json=Buffer.from(JSON.stringify({v,filter,chunks:head}),'utf8');const padded=align4(json.length);if(padded>json.length)json=Buffer.concat([json,Buffer.alloc(padded-json.length,0x20)]);
 const pre=Buffer.alloc(8);pre.writeUInt32LE(P.MAGIC,0);pre.writeUInt32LE(json.length,4);return Buffer.concat([pre,json,...secs]);
}
/** The chunk with its stable key (and no merge index in its metadata). */
function stableChunk(c,key){const h=JSON.parse(JSON.stringify(c.head));h.key=key;if(h.m){delete h.m.i;}return {...c,key,head:h};}
/** A chunk's identity (its header entry with offsets from 0 + its bytes). */
const chunkHash=c=>sha(Buffer.concat([Buffer.from(JSON.stringify(rebase(c.head,-c.lo))),c.bin]),12);
const fnv=s=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193);}return h>>>0;};
/** Content-defined ring grouping (see the header). */
function planStable(chunks,{spawn=P.SPAWN,cut=CUT,maxRaw=MAX_RAW}={}){
 const sorted=chunks.map(c=>({c,d:Math.round(Math.hypot(c.sphere[0]-spawn.x,c.sphere[2]-spawn.z)*100)/100})).sort((a,b)=>a.d-b.d||(a.c.key<b.c.key?-1:a.c.key>b.c.key?1:0));
 const packs=[];let cur=null,raw=0;
 for(const s of sorted){if(!cur){cur={chunks:[],dist:s.d};packs.push(cur);raw=0;}cur.chunks.push(s.c);raw+=s.c.bin.length;
  if(fnv(s.c.key)%cut===0||raw>=maxRaw)cur=null;}
 return packs;
}
/**
 * In place: `dir` (the bake's packs folder) gets its manifests and data lists (island-lists.cjs); packs + data files go to <island root>/p/. Files in p/ that no
 * manifest of <island root>/*\/packs references are removed (`prune`).
 */
function restable(dir,{root=path.resolve(dir,'../..'),prune=true,level=9,cut=CUT,layout=process.env.FI_PACK_LAYOUT||'areas',pack=Number(process.env.FI_PACK_V||V4.V4)/* 3 = the packs as before (to compare) */}={}){
 const meta=JSON.parse(fs.readFileSync(path.join(dir,'chunks-meta.json'),'utf8')).chunks,keyOf=new Map(meta.map(c=>[String(c.i),c.key]));
 const src=readChunks(dir,root),pd=path.join(root,PDIR);fs.mkdirSync(pd,{recursive:true});
 const chunks=src.chunks.map(c=>{const k=keyOf.get(c.key)??(meta.some(x=>x.key===c.key)?c.key:null);if(!k)throw new Error('stable: no key for chunk '+c.key);return stableChunk(c,k);});
 if(new Set(chunks.map(c=>c.key)).size!==chunks.length)throw new Error('stable: duplicate stable keys');
 if(chunks[0].v===V4.V4)throw new Error('stable: the packs are v4 already');
 const v=chunks[0].v,filter=chunks[0].filter,lanes=pack===V4.V4&&filter==='q1',spawn=src.manifest.spawn||P.SPAWN,ch={};
 // area-packs (Dec 1 2026): layout 'areas' (default) = 100 m tiles + global, arrival sets (scripts/island-area-plan.cjs); 'rings' = before
 const AP=layout==='areas'?require('./island-area-plan.cjs'):null;
 const plan=AP?AP.planAreas(chunks,{meta,spawn,arrivalKeys:AP.arrivalChunks(chunks,spawn.x,spawn.z)}).plan:planStable(chunks,{spawn,cut});
 for(const c of chunks)ch[c.key]=chunkHash(c);
 /** The packs and their list: in lanes, or as they are (`four` false). */
 const write=four=>{const packs=[];let raw=0,bytes=0;for(const p of plan){const plainBuf=buildPack(p.chunks,v,filter),rawBuf=four?V4.encodeV4(p.chunks).buf:plainBuf,h=sha(rawBuf),file=`${h}.bin`,fp=path.join(pd,file);
  let gz;if(fs.existsSync(fp)){gz=fs.readFileSync(fp);}else{if(four){const d=require('./pack-v4-check.cjs').compareV4(plainBuf,rawBuf,h);if(d.wrong.length)throw new Error('stable: pack v4 is not what went in: '+d.wrong.join('; '));}
   gz=four?require('./island-gzip.cjs').gzipIsland(rawBuf,{cuts:V4.cutsOf(rawBuf)}):zlib.gzipSync(rawBuf,{level});fs.writeFileSync(fp,gz);}// same content = same file: never rewritten
  let mnX=Infinity,mnZ=Infinity,mxX=-Infinity,mxZ=-Infinity;for(const c of p.chunks){mnX=Math.min(mnX,c.box[0]);mnZ=Math.min(mnZ,c.box[2]);mxX=Math.max(mxX,c.box[3]);mxZ=Math.max(mxZ,c.box[5]);}
  raw+=rawBuf.length;bytes+=gz.length;
  packs.push({id:'s'+h.slice(0,8),file:`/island/${PDIR}/${file}`,bytes:gz.length,raw:rawBuf.length,hash:P.fnv1a(gz),rsha:h.slice(0,12),chunks:p.chunks.map(c=>c.key),bounds:[mnX,mnZ,mxX,mxZ].map(x=>Math.round(x*100)/100),dist:Math.round(p.dist),...(AP?AP.packExtra(p):{})});}
 const m={format:src.manifest.format,v:four?VERSION:VERSION-1,layout:'rings',content:'sha256-raw',bakeId:src.manifest.bakeId,look:src.manifest.look,spawn:src.manifest.spawn,filter,encoding:'gzip',raw,bytes,made:src.manifest.made,packs,ch};const tx=texturesEntry(root);if(tx&&src.manifest.look==='comic')m.textures=tx;// tex-load: optional, ignored by older clients
 if(AP){let arrival=AP.arrivalSets(chunks,packs);/* stadium-fix3: the switch-on bake (FI_STADIUM2=1) trims far view tiles the default set lacks (island-area-plan.cjs trimS2Arrival) */
  if(process.env.FI_STADIUM2==='1'){let def=null;try{const cur=JSON.parse(fs.readFileSync(path.join(root,'current.json'),'utf8'));def=JSON.parse(fs.readFileSync(path.join(root,cur[src.manifest.look],'packs',four?LISTS.MANIFEST:LISTS.MANIFEST_OLD),'utf8'));}catch{def=null;}arrival=AP.trimS2Arrival(arrival,packs,def);}
  Object.assign(m,AP.manifestExtra(),{arrival});}// area-packs: layout 'areas', areas{}, arrival{}
 return m;};
 // the data files: same treatment (named by content already)
 const wi=JSON.parse(fs.readFileSync(path.join(dir,LISTS.INDEX_OLD),'utf8'));
 for(const name of Object.keys(wi.files)){const e=wi.files[name];if(e.file.startsWith('/island/'))continue;const from=path.join(dir,e.file),to=path.join(pd,e.file);if(!fs.existsSync(to))fs.copyFileSync(from,to);fs.rmSync(from,{force:true});e.file=`/island/${PDIR}/${e.file}`;}
 LISTS.writeIndex(dir,wi);
 const old=src.manifest.packs.map(p=>p.file).filter(f=>!f.startsWith('/island/'));for(const f of old)fs.rmSync(path.join(dir,f),{force:true});
 const m=write(lanes);fs.writeFileSync(path.join(dir,LISTS.MANIFEST_OLD),JSON.stringify(lanes?write(false):m));fs.writeFileSync(path.join(dir,LISTS.MANIFEST),JSON.stringify(m));
 if(prune)pruneShared(root);
 return m;
}
/** tex-load (Dec 1 2026): the committed picture bake (scripts/tex-bake/publish.cjs) in <root>/p: its runtime manifest
 *  (`<sha16>.json`, format fi-island-textures; the newest `made` if several) -> {file,hash,bytes,v:1, atlases:[file names]}. */
function texturesFound(root){const pd=path.join(root,PDIR);if(!fs.existsSync(pd))return null;let best=null;
 for(const f of fs.readdirSync(pd)){if(!/^[0-9a-f]{16}\.json$/.test(f))continue;let j;try{j=JSON.parse(fs.readFileSync(path.join(pd,f),'utf8'));}catch{continue;}
  if(!j||j.format!=='fi-island-textures'||j.v!==1||!Array.isArray(j.atlases))continue;if(j.atlases.some(a=>!fs.existsSync(path.join(pd,path.basename(a.file)))))continue;
  if(!best||String(j.made)>String(best.j.made))best={f,j};}
 return best;}
function texturesEntry(root){const b=texturesFound(root);if(!b)return null;const buf=fs.readFileSync(path.join(root,PDIR,b.f));
 return {file:'/island/p/'+b.f,hash:require('node:crypto').createHash('sha256').update(buf).digest('hex').slice(0,16),bytes:buf.length,v:1,fnv:(()=>{let h=0x811c9dc5;for(let i=0;i<buf.length;i++){h^=buf[i];h=Math.imul(h,0x01000193);}return (h>>>0).toString(16).padStart(8,'0');})(),pictures:b.j.pictures,atlasBytes:b.j.bytes};}
/** Removes files of <root>/p that no bake folder's manifest / world index references. */
function pruneShared(root){const pd=path.join(root,PDIR);if(!fs.existsSync(pd))return 0;const live=new Set();
 for(const d of fs.readdirSync(root))for(const f of LISTS.listsIn(path.join(root,d,'packs')))try{const j=JSON.parse(fs.readFileSync(f,'utf8'));for(const e of j.packs??Object.values(j.files))live.add(path.basename(e.file));}catch{}
 {const t=texturesFound(root);if(t){live.add(t.f);for(const a of t.j.atlases)live.add(path.basename(a.file));}}// tex-load: committed pictures stay
 let n=0;for(const f of fs.readdirSync(pd))if(!live.has(f)){fs.rmSync(path.join(pd,f),{force:true});n++;}return n;}
module.exports={splitPack,texturesEntry,VERSION,CUT,MAX_RAW,readChunks,buildPack,planStable,restable,pruneShared,chunkHash,stableChunk};

if(require.main===module){
 const args=process.argv.slice(2),arg=(k,d)=>{const a=args.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;};
 const base=path.resolve(__dirname,'..');let dir=arg('dir',null);
 if(!dir){const cur=JSON.parse(fs.readFileSync(path.join(base,'public/island/current.json'),'utf8'));dir=path.join(base,'public/island',cur[arg('look','comic')],'packs');}
 const t=Date.now(),m=restable(dir);
 console.log(`stable ${m.bakeId}: ${m.packs.length} packs, raw ${(m.raw/1048576).toFixed(2)} MB, gzip ${(m.bytes/1048576).toFixed(2)} MB, largest ${(Math.max(...m.packs.map(p=>p.bytes))/1048576).toFixed(2)} MB gz (${((Date.now()-t)/1000).toFixed(1)} s)`);
}
