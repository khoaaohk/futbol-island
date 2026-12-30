#!/usr/bin/env node
// Stable, content-addressed island packs (Dec 1 2026, packs-stable): scripts/bake-island-stable.cjs + lib/town/islandPacks.ts (v3).
// Input: a v2 ring bake folder (default public/island/_ringsref, else the current bake if it is still v2) with chunks-meta.json and
// world-index.json. Works on copies under os.tmpdir(). Checks: deterministic (two runs -> identical files); locality (one chunk
// changed / added / removed -> only its pack(s) change); v3 loads and decodes byte-identical to v2 (stable keys); manifest swap when a
// pack 404s mid-load (identical chunks -> continue; a changed chunk -> 'stale-bake'); Cache Storage clean-up by reachability.
// usage: node tests/packs-stable.cjs [--src=<v2 packs dir>]
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),zlib=require('node:zlib'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),S=require(path.join(base,'scripts/bake-island-stable.cjs'));
function loadTs(file){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mod={exports:{}};new Function('exports','module','require',code)(mod.exports,mod,require);return mod.exports;}
const L=loadTs('lib/town/islandPacks.ts');
const arg=k=>{const a=process.argv.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):null;};
const src=arg('src')||path.join(base,'public/island/_ringsref');
if(!fs.existsSync(path.join(src,'chunks-meta.json'))){console.log('packs-stable: SKIPPED (no v2 ring bake at '+src+')');process.exit(0);}
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'packs-stable-'));
const copy=(name)=>{const root=path.join(tmp,name),d=path.join(root,'comic-x','packs');fs.mkdirSync(d,{recursive:true});for(const f of fs.readdirSync(src))fs.copyFileSync(path.join(src,f),path.join(d,f));return {root,dir:d};};
const files=root=>new Map(fs.readdirSync(path.join(root,'p')).map(f=>[f,fs.readFileSync(path.join(root,'p',f))]));
(async()=>{try{
// ---- 1. deterministic
const A=copy('a'),B=copy('b');const mA=S.restable(A.dir,{root:A.root,pack:3}),mB=S.restable(B.dir,{root:B.root,pack:3});// the packs as they come from the ring bake; pack v4 (rounded normals, colours): tests/pack-v4.cjs
{const fa=files(A.root),fb=files(B.root);assert.equal(fa.size,fb.size);for(const [f,b] of fa)assert.ok(fb.get(f)?.equals(b),'file '+f+' differs between two runs');
 assert.deepEqual(mA.packs,mB.packs);assert.deepEqual(mA.ch,mB.ch);
 console.log(`1. two runs: ${fa.size} identical files (${mA.packs.length} packs, ${(mA.bytes/1048576).toFixed(2)} MB): ok`);}
// ---- 2. locality (synthetic edits on the chunk list)
const {chunks:stableChunks}=S.readChunks(A.dir,A.root);
const plan=list=>S.planStable(list).map(p=>require('node:crypto').createHash('sha256').update(S.buildPack(p.chunks,2,'q1')).digest('hex'));
const diff=(a,b)=>{const sa=new Set(a),sb=new Set(b);return {added:b.filter(h=>!sa.has(h)).length,removed:a.filter(h=>!sb.has(h)).length};};
{const h0=plan(stableChunks),rows=[];
 const edit=(name,list)=>{const d=diff(h0,plan(list));rows.push(`${name}: +${d.added}/-${d.removed}`);return d;};
 const k=Math.floor(stableChunks.length/2);
 const changed=stableChunks.map((c,i)=>{if(i!==k)return c;const bin=Buffer.from(c.bin);bin[bin.length>>1]^=1;return {...c,bin};});
 assert.ok(edit('one chunk changed',changed).added<=1);
 const extra={...stableChunks[k],key:stableChunks[k].key+':new',sphere:[stableChunks[k].sphere[0]+.5,...stableChunks[k].sphere.slice(1)]};extra.head={...extra.head,key:extra.key};
 assert.ok(edit('one chunk added',[...stableChunks,extra]).added<=2);
 assert.ok(edit('one chunk removed',stableChunks.filter((_,i)=>i!==k)).added<=2);
 const grown=stableChunks.map((c,i)=>i===k?{...c,bin:Buffer.concat([c.bin,Buffer.alloc(4096)])}:c);
 assert.ok(edit('one chunk grew 4 KB',grown).added<=1);
 console.log('2. locality (packs new / gone): '+rows.join(', ')+': ok');}
// ---- 3. v3 loads; decodes byte-identical to v2 (stable keys)
const serve=(root,dir,{gone=()=>false,manifest=null}={})=>{const calls=[];return {calls,fetch:async url=>{calls.push(url);let f;
 if(/manifest5?\.json$/.test(url)){const m=manifest?manifest():null;if(m)return new Response(JSON.stringify(m));f=path.join(dir,'manifest.json');}
 else if(url.startsWith('/island/p/'))f=path.join(root,'p',url.slice(10));else f=path.join(dir,url.split('/').pop());
 if(gone(url)||!fs.existsSync(f))return new Response('',{status:404});return new Response(fs.readFileSync(f));}};};
const meta=JSON.parse(fs.readFileSync(path.join(A.dir,'chunks-meta.json'),'utf8')).chunks,keyOf=new Map(meta.map(c=>[String(c.i),c.key]));
{const m3=await L.loadManifest('/island/comic-x/packs/',{fetchImpl:serve(A.root,A.dir).fetch});assert.equal(m3.v,4);assert.equal(m3.content,'sha256-raw');
 const m2=JSON.parse(fs.readFileSync(path.join(src,'manifest.json'),'utf8'));
 const dec=(f,id)=>{const raw=zlib.gunzipSync(fs.readFileSync(f));return L.decodePack(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),id);};
 const v2=new Map();for(const p of m2.packs)for(const c of dec(path.join(src,p.file),p.id))v2.set(keyOf.get(c.key),c);
 let n=0;const s=L.streamPacks(m3,{fetchImpl:serve(A.root,A.dir).fetch,caches:null});
 for await(const p of s){for(const c of p.chunks){const r=v2.get(c.key);assert.ok(r,'unknown key '+c.key);for(const a in r.attributes)assert.ok(Buffer.from(r.attributes[a].array.buffer,r.attributes[a].array.byteOffset,r.attributes[a].array.byteLength).equals(Buffer.from(c.attributes[a].array.buffer,c.attributes[a].array.byteOffset,c.attributes[a].array.byteLength)),c.key+' '+a);
   if(r.index)assert.ok(Buffer.from(r.index.array.buffer,r.index.array.byteOffset,r.index.array.byteLength).equals(Buffer.from(c.index.array.buffer,c.index.array.byteOffset,c.index.array.byteLength)));n++;}s.release(p.id);}
 assert.equal(n,v2.size);console.log(`3. v3 manifest streams ${n} chunks by stable key, byte-identical to the v2 ring packs: ok`);}
// ---- 4. a release mid-load: packs of the old manifest 404 -> refresh -> continue / stale-bake
{// the "new release": the same chunks grouped differently (every pack file differs, every chunk identical)
 const C=copy('c');
 const mC=S.restable(C.dir,{root:C.root,prune:false,cut:7,layout:'rings',pack:3});// area-packs: A / B are area bakes now; the ring layout regroups everything
 // one server root holding both releases' files; the OLD release's packs disappear after 3 have been fetched
 const both=path.join(tmp,'both');fs.mkdirSync(path.join(both,'p'),{recursive:true});for(const r of [A.root,C.root])for(const f of fs.readdirSync(path.join(r,'p')))fs.copyFileSync(path.join(r,'p',f),path.join(both,'p',f));
 const oldOnly=new Set(mA.packs.map(p=>p.file).filter(f=>!mC.packs.some(q=>q.file===f)));
 const run=async(newManifest)=>{let fetched=0;const srv=serve(both,A.dir,{gone:u=>oldOnly.has(u)&&fetched>=3});const f0=srv.fetch;srv.fetch=async u=>{const r=await f0(u);if(u.startsWith('/island/p/')&&r.ok)fetched++;return r;};
  const m=await L.loadManifest('/island/comic-x/packs/',{fetchImpl:srv.fetch});let swapped=null;
  const st=L.resilientPacks(m,(order,mm)=>L.streamPacks(mm??m,{...(order?{order}:{}),fetchImpl:srv.fetch,caches:null,retries:0,backoffMs:1,concurrency:1,maxAlive:1}),{attempts:2,delayMs:1,refresh:async()=>({...newManifest,base:'/island/comic-y/packs/'}),onSwap:id=>{swapped=id;}});
  const keys=[];for await(const p of st){for(const c of p.chunks)keys.push(c.key);st.release(p.id);}return {keys,swapped};};
 const ok=await run({...mC,bakeId:'comic-new'});assert.equal(ok.swapped,'comic-new');assert.equal(ok.keys.length,meta.length);assert.equal(new Set(ok.keys).size,meta.length,'each chunk once');
 const k0=Object.keys(mC.ch)[Object.keys(mC.ch).length-1],stale={...mC,bakeId:'comic-new2',ch:{...mC.ch,[k0]:'changed'}};
 let reason='';try{await run(stale);}catch(e){reason=e.reason;}assert.equal(reason,'stale-bake');
 console.log(`4. release mid-load: old packs 404 after 3 -> manifest refreshed, ${ok.keys.length} chunks each once; a changed chunk -> stale-bake: ok`);
 // flip-2 (flipfix watchdogs on the new scheme): a 404 is not retried (one request per gone file even with retries) and is not an
 // erroring network (fastErrors); a manifest refetch that HANGS is cut by the stall watchdog (network time), never a hang
 {let gets404=0,fetched=0;const srv=serve(both,A.dir,{gone:u=>oldOnly.has(u)&&fetched>=3});const f0=srv.fetch;srv.fetch=async u=>{const r=await f0(u);if(r.status===404)gets404++;else if(u.startsWith('/island/p/'))fetched++;return r;};
  const m=await L.loadManifest('/island/comic-x/packs/',{fetchImpl:srv.fetch});
  const st=L.resilientPacks(m,(order,mm)=>L.streamPacks(mm??m,{...(order?{order}:{}),fetchImpl:srv.fetch,caches:null,retries:2,backoffMs:50,concurrency:1,maxAlive:1}),{attempts:2,delayMs:1,stallMs:400,fastErrors:1,noProgressMs:5000,refresh:()=>new Promise(()=>{})});
  const t=Date.now();let err=null;try{for await(const p of st)st.release(p.id);}catch(e){err=e;}const ms=Date.now()-t;
  assert.ok(err&&err.reason==='fetch-failed'&&/stalled/.test(err.detail),'hung refresh -> stalled: '+(err&&err.message));assert.ok(ms<3000,'bounded: '+ms+' ms');
  assert.equal(gets404,1,'one request for the gone pack (no retries of a 404)');
  console.log(`4b. 404 not retried (${gets404} request), not counted as an erroring network; a hung manifest refetch -> stalled after ${ms} ms: ok`);}}
// ---- 5. clean-up by reachability
{const store=new Map();const mk=name=>{if(!store.has(name))store.set(name,new Map());const m=store.get(name);return {match:async u=>m.get(u),put:async(u,r)=>{m.set(u,r);},delete:async u=>m.delete(typeof u==='string'?u:u.url),keys:async()=>[...m.keys()].map(url=>({url}))};};
 const cs={open:async n=>mk(n),keys:async()=>[...store.keys()],delete:async n=>store.delete(n)};
 const p=mk(L.SHARED_CACHE);for(const q of mA.packs)await p.put(q.file,new Response('x'));await p.put('/island/p/0000000000000000.bin',new Response('old'));mk('fi-island-comic-ea4c88de28');
 const mm={...mA,base:'/island/comic-x/packs/'};mm.packs=mm.packs.slice(1);// the new manifest no longer has pack 0
 await L.pruneIslandCaches(mm,cs);
 assert.deepEqual([...store.keys()],[L.SHARED_CACHE],'old per-bake caches gone');const left=[...store.get(L.SHARED_CACHE).keys()].sort();assert.deepEqual(left,mm.packs.map(q=>q.file).sort());
 console.log(`5. clean-up: per-bake caches deleted; shared cache keeps the ${left.length} reachable packs, 2 unreachable removed: ok`);}
console.log('packs-stable: ok');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exit(1);});
