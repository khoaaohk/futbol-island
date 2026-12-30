#!/usr/bin/env node
// old-pages (Dec 30 2026): what a page that was open before the release of the lanes finds on the server (scripts/island-lists.cjs). Its code asks for
// packs/manifest.json, packs/world-index.json and far/current.json; it reads manifest v4, packs with header v3, a shore file v2, a far file v1. With a
// list v5 there it built the whole island itself. It must find the same island in its own form:
//  1. manifest.json: v4, the same chunks with the same content hashes as manifest5.json, every pack on disk (length, hash, name = its bytes, header v3)
//  2. the packs of both lists hold the same numbers (scripts/pack-v4-check.cjs)
//  3. the data list: every file on disk with the length and hash it says; the shore file is v2 there and v3 in today's list, made from the same field
//  4. the far layer: file v1, the same tiles as v2
//  5. today's page asks for the new names, and takes the old ones only where a new one is missing (the site went back)
//  --old=<work copy of the release before>: that release's own loader reads the packs, the shore field and the far layer (not in the suite: needs the copy)
// usage: node tests/old-pages.cjs [--root=public/island] [--old=../calm-wt]
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const base=path.resolve(__dirname,'..'),arg=(k,d)=>{const a=process.argv.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;},root=path.resolve(base,arg('root','public/island')),old=arg('old','');
const P=require('../scripts/bake-island-packs.cjs'),L=require('../scripts/island-lists.cjs'),{compareV4}=require('../scripts/pack-v4-check.cjs'),{loadTs}=require('../scripts/pack-decoder.cjs');
const J=f=>JSON.parse(fs.readFileSync(f,'utf8')),disk=u=>path.join(root,u.replace(/^\/island\//,'')),ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length),head=b=>JSON.parse(b.subarray(8,8+b.readUInt32LE(4)).toString('utf8')),src=f=>fs.readFileSync(path.join(base,f),'utf8');
let failed=0;const ok=async(n,f)=>{try{const s=await f();console.log('ok   '+n+(s?' | '+s:''));}catch(e){failed++;console.log('FAIL '+n+'\n  '+String(e&&e.stack||e).split('\n').slice(0,4).join('\n  '));}};
const mb=n=>(n/1048576).toFixed(2)+' MB';
(async()=>{
 await ok('5 today\'s page: its own names first, the old ones after a 404 only',async()=>{
  const K=loadTs('lib/town/islandPacks.ts'),run=async(have,ask)=>{const asked=[];let r;try{r=await ask({retries:0,fetchImpl:async u=>{asked.push(u.split('/').pop());const h=have(u);if(h===null)throw new TypeError('offline');return h?new Response(JSON.stringify(h)):new Response('',{status:404});}});}catch(e){r=e.reason;}return [asked,r];};
  assert.equal(K.MANIFEST_FILE,L.MANIFEST);assert.equal(K.INDEX_FILE,L.INDEX);assert.ok(src('lib/town/stadium2Area.ts').includes("'/packs/"+L.MANIFEST+"'"));assert.ok(src('lib/town/camViews/far.ts').includes("ask('current2.json')"));
  const m=v=>({format:'fi-island-packs',v,packs:[]}),list=o=>K.loadManifest('/island/a/packs/',o),index=async o=>JSON.parse(new TextDecoder().decode(await K.fetchIslandIndex('/island/a/packs/',o)));
  let [a,r]=await run(u=>m(u.endsWith(L.MANIFEST)?5:4),list);assert.deepEqual(a,[L.MANIFEST]);assert.equal(r.v,5);
  [a,r]=await run(u=>u.endsWith(L.MANIFEST)?undefined:m(4),list);assert.deepEqual(a,[L.MANIFEST,L.MANIFEST_OLD]);assert.equal(r.v,4);
  [a,r]=await run(()=>null,list);assert.deepEqual(a,[L.MANIFEST],'no line: not asked for twice');assert.equal(r,'no-manifest');
  [a,r]=await run(u=>({n:u.endsWith(L.INDEX)?5:4}),index);assert.deepEqual([a,r.n],[[L.INDEX],5]);[a,r]=await run(u=>u.endsWith(L.INDEX)?undefined:{n:4},index);assert.deepEqual([a,r.n],[[L.INDEX,L.INDEX_OLD],4]);});
 const far=fs.existsSync(path.join(root,'far/current2.json'))?[J(path.join(root,'far/current.json')),J(path.join(root,'far/current2.json'))]:null;let seen=0;
 for(const cur of ['current.json','current-s2.json']){const p=path.join(root,cur);if(!fs.existsSync(p))continue;seen++;const id=J(p).comic,dir=path.join(root,id,'packs'),A=J(path.join(dir,L.MANIFEST_OLD)),B=J(path.join(dir,L.MANIFEST)),raw=new Map();
  await ok(`1 ${id}: the old list`,()=>{assert.equal(A.v,4);assert.equal(B.v,5);assert.equal(A.content,'sha256-raw');for(const k of ['format','bakeId','look','filter','encoding','layout'])assert.equal(A[k],B[k],k);
   assert.deepEqual(A.ch,B.ch,'content hashes');assert.deepEqual(A.packs.map(p=>p.chunks),B.packs.map(p=>p.chunks),'the same chunks in the same packs');assert.deepEqual(A.packs.map(p=>[p.area,p.sub,p.part,p.tb,p.arr]),B.packs.map(p=>[p.area,p.sub,p.part,p.tb,p.arr]));
   for(const [m,v] of [[A,3],[B,4]]){const ids=new Set(m.packs.map(p=>p.id));for(const p of m.packs){const gz=fs.readFileSync(disk(p.file)),b=zlib.gunzipSync(gz);raw.set(p.file,b);assert.equal(gz.length,p.bytes);assert.equal(P.fnv1a(gz),p.hash);assert.equal(b.length,p.raw);assert.equal(path.basename(p.file,'.bin'),crypto.createHash('sha256').update(b).digest('hex').slice(0,16));assert.equal(head(b).v,v,p.id+' header');}
    for(const [k,s] of Object.entries(m.arrival))for(const i of s.packs)assert.ok(ids.has(i),k+' names '+i);}
   assert.deepEqual(Object.entries(A.arrival).map(([k,s])=>[k,s.packs.map(i=>A.packs.findIndex(p=>p.id===i))]),Object.entries(B.arrival).map(([k,s])=>[k,s.packs.map(i=>B.packs.findIndex(p=>p.id===i))]),'the same first areas');
   return `${A.packs.length} packs, ${mb(A.bytes)} beside ${mb(B.bytes)}`;});
  await ok(`2 ${id}: both forms hold the same numbers`,()=>{let n=0;A.packs.forEach((p,i)=>{const d=compareV4(raw.get(p.file),raw.get(B.packs[i].file),p.id);assert.deepEqual(d.wrong,[]);n+=p.chunks.length;});return n+' chunks';});
  await ok(`3 ${id}: the data lists`,()=>{const a=J(path.join(dir,L.INDEX_OLD)).files,b=J(path.join(dir,L.INDEX)).files;assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort());assert.ok(!(L.OLD_SHORE in a));const C=loadTs('lib/graphics/shoreFieldCodec.ts');
   for(const l of [a,b])for(const [k,e] of Object.entries(l)){const gz=fs.readFileSync(disk(e.file)),r=zlib.gunzipSync(gz);assert.equal(gz.length,e.gzip,k);assert.equal(r.length,e.raw,k);assert.equal(crypto.createHash('sha1').update(r).digest('hex').slice(0,12),e.sha1,k);}
   for(const k in a)if(k!=='shore-field')assert.deepEqual(a[k],b[k],k);const h=[a,b].map(l=>C.shoreFileHeader(new Uint8Array(zlib.gunzipSync(fs.readFileSync(disk(l['shore-field'].file))))));
   assert.deepEqual(h.map(x=>x.v),[2,3]);assert.equal(h[0].sum,h[1].sum);assert.equal(a['shore-field'].sum,b['shore-field'].sum)/* the list's own sum counts other lists than the file's */;assert.deepEqual(h.map(x=>x.src),[a['town-shore'].sha1,a['town-shore'].sha1]);assert.ok(h[0].sec.expo&&!h[0].sec.lat);
   return `shore ${(a['shore-field'].gzip/1024).toFixed(0)} KB beside ${(b['shore-field'].gzip/1024).toFixed(0)}`;});
  const w=cur==='current.json'?'comic':'s2';
  if(far)await ok(`4 ${id}: the far layer`,()=>{const F=loadTs('lib/town/camViews/far.ts'),[a,b]=far.map(p=>p[w]);assert.deepEqual(far.map(p=>p.v),[1,2]);assert.equal(a.bakeId,id);assert.equal(b.bakeId,id);const [x,y]=[a,b].map((e,i)=>{const gz=fs.readFileSync(disk(e.file)),r=zlib.gunzipSync(gz);assert.equal(gz.length,e.bytes);assert.equal(r.length,e.raw);assert.equal(P.fnv1a(gz),e.hash);assert.equal(head(r).v,i+1);return F.parseFar(ab(r));});
   assert.equal(x.length,y.length);x.forEach((t,i)=>{for(const k of ['pos','nrm','col','gw'])assert.ok(Buffer.from(t[k]?.buffer??[],t[k]?.byteOffset,t[k]?.byteLength).equals(Buffer.from(y[i][k]?.buffer??[],y[i][k]?.byteOffset,y[i][k]?.byteLength)),t.k+' '+k);assert.deepEqual([t.k,t.n,t.c,t.h,t.m],[y[i].k,y[i].n,y[i].c,y[i].h,y[i].m]);});return `${a.bytes} beside ${b.bytes} bytes`;});
  if(old)await ok(`${id}: read by the release before (${path.basename(old)})`,async()=>{const O=f=>{const ts=require('typescript'),x={exports:{}};new Function('exports','module','require',ts.transpileModule(fs.readFileSync(path.resolve(base,old,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(x.exports,x,()=>({}));return x.exports;},K=O('lib/town/islandPacks.ts'),serve=async u=>{const f=u.startsWith('/island/p/')?disk(u):path.join(root,u.replace('/island/',''));return fs.existsSync(f)?new Response(fs.readFileSync(f)):new Response('',{status:404});};
   const m=await K.loadManifest(`/island/${id}/packs/`,{fetchImpl:serve});assert.equal(m.v,4);const s=K.streamPacks(m,{fetchImpl:serve,caches:null});let n=0;for await(const p of s){n+=p.chunks.length;s.release(p.id);}assert.equal(n,Object.keys(A.ch).length);
   const e=J(path.join(dir,L.INDEX_OLD)).files['shore-field'],S=O('lib/graphics/shoreFieldCodec.ts'),b=new Uint8Array(zlib.gunzipSync(fs.readFileSync(disk(e.file))));assert.equal(S.shoreFileHeader(b).v,S.SHORE_FILE_V);
   if(far)assert.ok(O('lib/town/camViews/far.ts').parseFar(ab(zlib.gunzipSync(fs.readFileSync(disk(far[0][w].file))))).length>0);return n+' chunks';});}
 if(!seen)console.log('SKIPPED 1 to 4: no baked island here (npm run prebuild)');
 console.log(failed?`old-pages: ${failed} FAILED`:'old-pages: ok');process.exit(failed?1:0);
})();
