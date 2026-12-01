#!/usr/bin/env node
// Island pack loader (lib/town/islandPacks.ts + islandPacksThree.ts) and writer (scripts/bake-island-packs.cjs), Nov 30 2026.
// Synthetic chunks always; the real comic bake too when public/island/current.json exists (node --expose-gc scripts/bake-island.cjs).
// Packs are served from disk through a fake fetch. Checks: byte-identical chunks, nearest-first order, retry, integrity, Cache
// Storage read-through, back-pressure, abort, every failure reason, the three adapter, prefetch.
// usage: node tests/prebuilt-loader.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
const W=require(path.join(base,'scripts/bake-island-packs.cjs'));
function loadTs(file){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mod={exports:{}};new Function('exports','module','require',code)(mod.exports,mod,id=>id==='three'?T:id==='./islandPacks'?L:req(id));return mod.exports;}
const L=loadTs('lib/town/islandPacks.ts'),A=loadTs('lib/town/islandPacksThree.ts');
const MB=b=>(b/1048576).toFixed(2);
// fake fetch over a folder served at /island/x/packs/
function server(dir,{fail=()=>false,mangle=null}={}){const s={calls:[],inflight:0,peakInflight:0};
 s.fetch=async(url,init={})=>{s.calls.push(url);s.inflight++;s.peakInflight=Math.max(s.peakInflight,s.inflight);
  try{await new Promise(r=>setTimeout(r,2));if(init.signal&&init.signal.aborted)throw new DOMException('aborted','AbortError');
   const n=s.calls.filter(u=>u===url).length;if(fail(url,n))throw new TypeError('network down');
   const file=path.join(dir,path.basename(url));if(!fs.existsSync(file))return new Response('nope',{status:404});
   let b=fs.readFileSync(file);if(mangle)b=mangle(url,b,n);return new Response(b);}finally{s.inflight--;}};
 return s;}
function cacheStub(){const stores=new Map();return {stores,open:async n=>{if(!stores.has(n))stores.set(n,new Map());const m=stores.get(n);
 return {match:async u=>m.has(u)?new Response(m.get(u)):undefined,put:async(u,r)=>{m.set(u,new Uint8Array(await r.arrayBuffer()));},delete:async u=>m.delete(u)};},
 keys:async()=>[...stores.keys()],delete:async n=>stores.delete(n)};}
const BASE='/island/x/packs/';
async function drain(m,o){const got=[];const s=L.streamPacks(m,o);for await(const p of s){got.push(p);s.release(p.id);}return {got,stats:s.stats()};}
const reasonOf=async f=>{try{await f();return 'none';}catch(e){assert.ok(e instanceof L.PrebuiltUnavailable,String(e&&e.stack||e));return e.reason;}};
const sameBytes=(view,bytes)=>Buffer.from(view.buffer,view.byteOffset,view.byteLength).equals(Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength));
function verify(chunks,packs){const byKey=new Map(chunks.map(c=>[c.key,c]));let n=0;
 for(const p of packs)for(const c of p.chunks){const src=byKey.get(c.key);assert.ok(src,c.key);n++;assert.equal(c.count,src.count);
  assert.deepEqual(Object.keys(c.attributes).sort(),Object.keys(src.attributes).sort());
  for(const k in src.attributes){const a=c.attributes[k],b=src.attributes[k];assert.equal(a.type,b.t);assert.equal(a.itemSize,b.itemSize);assert.equal(a.normalized,!!b.normalized);assert.ok(sameBytes(a.array,b.bytes),c.key+' '+k);}
  if(src.index){assert.equal(c.index.type,src.index.t);assert.ok(sameBytes(c.index.array,src.index.bytes),c.key+' index');}else assert.equal(c.index,null);
  assert.deepEqual(c.sphere,src.sphere);}
 assert.equal(n,chunks.length);}

(async()=>{
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'fi-packs-'));
try{
// ---- synthetic chunk set
let seed=7;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
const sec=(Ctor,t,n,f)=>{const a=new Ctor(n);for(let i=0;i<n;i++)a[i]=f(i);return {t,length:n,bytes:new Uint8Array(a.buffer)};};
const syn=[];for(let k=0;k<60;k++){const v=50+Math.floor(rnd()*4000),x=rnd()*800-400,z=rnd()*800-400,big=k===5?70000:0,vv=v+big;
 syn.push({key:'s'+k,count:vv,attributes:{position:{...sec(Float32Array,'f32',vv*3,i=>i%3===1?rnd():(i%3===0?x:z)+rnd()*20),itemSize:3},
  uv:{...sec(Uint16Array,'f16',vv*2,()=>Math.floor(rnd()*65535)),itemSize:2},color:{...sec(Uint16Array,'u16',vv*3,()=>Math.floor(rnd()*65535)),itemSize:3,normalized:true},
  aTag:{...sec(Uint8Array,'u8',vv,()=>k&255),itemSize:1}},
  index:vv>65535?sec(Uint32Array,'u32',vv*3,i=>Math.floor(i/3)+(i%3)):(k%7===3?null:sec(Uint16Array,'u16',v*3,i=>Math.min(v-1,Math.floor(i/2)+(i%3)))),
  draw:k===2?[0,30]:undefined,groups:k===4?[{start:0,count:30,materialIndex:1}]:undefined,sphere:[x,0,z,30],box:[x-30,-1,z-30,x+30,1,z+30],meta:{i:k,tag:'t'+k}});}
const dirS=path.join(tmp,'syn');const mS=W.writePacks(syn,{outDir:dirS,bakeId:'syn-1',look:'comic',targetBytes:256*1024,filter:'index-delta'});// v1: byte-identical checks below; v2 'q1' round trip + bounds: tests/pack-codec.cjs
assert.ok(mS.packs.length>=4,'several packs');
{const srv=server(dirS);const m=await L.loadManifest(BASE,{fetchImpl:srv.fetch});const prog=[];
 const {got,stats}=await drain(m,{fetchImpl:srv.fetch,caches:null,onProgress:(a,b)=>prog.push([a,b])});
 verify(syn,got);assert.deepEqual(got.map(p=>p.id),m.packs.map(p=>p.id));
 const d=got.flatMap(p=>p.chunks.map(c=>Math.hypot(c.sphere[0]-103,c.sphere[2]+20)));for(let i=1;i<d.length;i++)assert.ok(d[i]>=d[i-1]-1e-9,'nearest first');
 assert.deepEqual(prog.at(-1),[m.bytes,m.bytes]);assert.equal(stats.loaded,m.bytes);
 // views, not copies; three adapter
 const c=got[0].chunks[0],g=A.chunkToGeometry(c);assert.equal(g.attributes.position.array,c.attributes.position.array);assert.equal(g.attributes.position.array.buffer,c.attributes.uv.array.buffer);
 assert.equal(g.attributes.uv.isFloat16BufferAttribute,true);assert.equal(g.attributes.color.normalized,true);assert.deepEqual(g.boundingSphere.center.toArray(),c.sphere.slice(0,3));
 const c2=got.flatMap(p=>p.chunks).find(q=>q.key==='s2'),g2=A.chunkToGeometry(c2);assert.equal(g2.drawRange.count,30);
 assert.equal(A.chunkToGeometry(got.flatMap(p=>p.chunks).find(q=>q.key==='s4')).groups[0].materialIndex,1);
 console.log(`synthetic: ${syn.length} chunks in ${m.packs.length} packs byte-identical, nearest first, views + three adapter ok`);}
// retry: every pack fails on its first try
{const srv=server(dirS,{fail:(u,n)=>u.endsWith('.bin')&&n===1});const m=await L.loadManifest(BASE,{fetchImpl:srv.fetch});
 const {got}=await drain(m,{fetchImpl:srv.fetch,caches:null,backoffMs:1});verify(syn,got);assert.equal(srv.calls.filter(u=>u.endsWith('.bin')).length,2*m.packs.length);}
// stall (Nov 30, a phone's pack body hung mid-read): one pack's body stops half way on its first try; no bytes for stallMs = abort + retry
{const bad=mS.packs[1].file,base=server(dirS),retries=[];let tries=0;
 const fetchS=async(url,init={})=>{const r=await base.fetch(url,init);if(!url.endsWith(bad)||++tries>1)return r;const b=new Uint8Array(await r.arrayBuffer());
  return new Response(new ReadableStream({start(c){c.enqueue(b.subarray(0,b.length>>1));init.signal?.addEventListener('abort',()=>c.error(new DOMException('aborted','AbortError')));}}));};
 const m=await L.loadManifest(BASE,{fetchImpl:base.fetch});const t=Date.now();const {got}=await drain(m,{fetchImpl:fetchS,caches:null,backoffMs:1,stallMs:1200,onRetry:(k,e)=>retries.push(k)});
 verify(syn,got);assert.equal(tries,2);assert.deepEqual(retries,[1]);assert.ok(Date.now()-t<6000);console.log(`stall: a hung body retried after ${Date.now()-t} ms`);}
// prebuilt-2 resilientPacks: an attempt that fails (one pack down for its 3 tries) is reopened for the packs not yet in; 3 attempts.
{const bad=mS.packs[2].file;let downFor=6;const base=server(dirS);const restarts=[];
 const fetchR=async(url,init={})=>{if(url.endsWith(bad)&&downFor-->0)throw new TypeError('network down');return base.fetch(url,init);};
 const m=await L.loadManifest(BASE,{fetchImpl:base.fetch});
 const s=L.resilientPacks(m,order=>L.streamPacks(m,{order,fetchImpl:fetchR,caches:null,backoffMs:1}),{attempts:3,delayMs:1,onRestart:(k,r,d)=>restarts.push([k,r,d])});
 const got=[];for await(const p of s){got.push(p);s.release(p.id);}verify(syn,got);
 assert.equal(new Set(got.map(p=>p.id)).size,m.packs.length,'each pack once');assert.deepEqual(restarts.map(r=>r[0]),[2,3]);assert.equal(restarts[0][1],'fetch-failed');
 // down for good: 3 attempts, then fetch-failed
 const s2=L.resilientPacks(m,order=>L.streamPacks(m,{order,fetchImpl:async(u,i)=>{if(u.endsWith(bad))throw new TypeError('down');return base.fetch(u,i);},caches:null,backoffMs:1}),{attempts:3,delayMs:1,onRestart:()=>{}});
 assert.equal(await reasonOf(async()=>{for await(const p of s2)s2.release(p.id);}),'fetch-failed');assert.equal(s2.stats().attempts,3);
 console.log(`resilient stream: restarts ${JSON.stringify(restarts)}, then gives up after 3 attempts`);}
// fetch-failed: one pack always fails (3 tries)
{const bad=mS.packs[2].file;const srv=server(dirS,{fail:u=>u.endsWith(bad)});const m=await L.loadManifest(BASE,{fetchImpl:srv.fetch});
 assert.equal(await reasonOf(()=>drain(m,{fetchImpl:srv.fetch,caches:null,backoffMs:1})),'fetch-failed');assert.equal(srv.calls.filter(u=>u.endsWith(bad)).length,3);}
// integrity: truncated once -> refetched and fine; truncated always -> 'integrity'; wrong bytes same length -> 'integrity'
{const bad=mS.packs[1].file;const srv=server(dirS,{mangle:(u,b,n)=>u.endsWith(bad)&&n===1?b.subarray(0,b.length-10):b});const m=await L.loadManifest(BASE,{fetchImpl:srv.fetch});
 const {got}=await drain(m,{fetchImpl:srv.fetch,caches:null});verify(syn,got);assert.equal(srv.calls.filter(u=>u.endsWith(bad)).length,2);
 const srv2=server(dirS,{mangle:(u,b)=>u.endsWith(bad)?b.subarray(0,b.length-10):b});
 assert.equal(await reasonOf(()=>drain(m,{fetchImpl:srv2.fetch,caches:null})),'integrity');
 const srv3=server(dirS,{mangle:(u,b)=>{if(!u.endsWith(bad))return b;const c=Buffer.from(b);c[c.length>>1]^=0xff;return c;}});
 assert.equal(await reasonOf(()=>drain(m,{fetchImpl:srv3.fetch,caches:null})),'integrity');
 // Dec 1 (pb4 verify): same-length corruption served ONCE with Cache Storage on: the bad body must not stay cached (pb_skiphash skips
 // the hash, so only gunzip catches it): the next attempt refetches and succeeds
 const cs4=cacheStub(),srv4=server(dirS,{mangle:(u,b,n)=>{if(!u.endsWith(bad)||n!==1)return b;const c=Buffer.from(b);c[c.length>>1]^=0xff;return c;}});
 assert.equal(await reasonOf(()=>drain(m,{fetchImpl:srv4.fetch,caches:cs4})),'integrity');const again=await drain(m,{fetchImpl:srv4.fetch,caches:cs4});verify(syn,again.got);}
// Cache Storage read-through: 2nd load works with the network down; a corrupted cached pack is refetched; old caches pruned
{const cs=cacheStub();await cs.open('fi-island-old-bake');const srv=server(dirS);const m=await L.loadManifest(BASE,{fetchImpl:srv.fetch});
 await drain(m,{fetchImpl:srv.fetch,caches:cs});assert.equal(cs.stores.get('fi-island-syn-1').size,m.packs.length);await new Promise(r=>setTimeout(r,5));assert.ok(!cs.stores.has('fi-island-old-bake'),'pruned');
 const down=server(dirS,{fail:u=>u.endsWith('.bin')});const r2=await drain(m,{fetchImpl:down.fetch,caches:cs});verify(syn,r2.got);assert.equal(r2.stats.fromCache,m.packs.length);assert.equal(down.calls.length,0);
 const store=cs.stores.get('fi-island-syn-1'),k0=[...store.keys()][0];store.set(k0,store.get(k0).subarray(0,5));
 const srv4=server(dirS);const r3=await drain(m,{fetchImpl:srv4.fetch,caches:cs});verify(syn,r3.got);assert.equal(srv4.calls.length,1);
 // caches that throw (private mode)
 const evil={open:async()=>{throw new Error('SecurityError');},keys:async()=>{throw new Error('x');},delete:async()=>{throw new Error('x');}};
 verify(syn,(await drain(m,{fetchImpl:srv.fetch,caches:evil})).got);
 // prefetch fills the cache, decodes nothing
 const cs2=cacheStub(),srv5=server(dirS);const pf=await L.prefetchIsland(BASE,{fetchImpl:srv5.fetch,caches:cs2});assert.deepEqual(pf,{cached:m.bytes,total:m.bytes,ok:true});
 // prebuilt-2: no Cache Storage (http LAN / private): prefetch still reads every pack (HTTP cache) and a stream started meanwhile
 // joins the pack in flight: every pack is fetched exactly once in total.
 {const srv6=server(dirS);const pfP=L.prefetchIsland(BASE,{fetchImpl:srv6.fetch,caches:null});await new Promise(r=>setTimeout(r,8));
  const {got}=await drain(m,{fetchImpl:srv6.fetch,caches:null});verify(syn,got);const pf6=await pfP;assert.equal(pf6.ok,true);
  const bins=srv6.calls.filter(u=>u.endsWith('.bin'));const once=new Set(bins);assert.ok(bins.length<=2*m.packs.length&&once.size===m.packs.length,'bins '+bins.length);
  console.log(`prefetch without Cache Storage + stream: ${bins.length} pack fetches for ${m.packs.length} packs`);}
 assert.equal(cs2.stores.get('fi-island-syn-1').size,m.packs.length);}
// back-pressure: slow consumer, maxAlive 2 -> never more than 2 alive, never more than 2 fetches at once
{const srv=server(dirS);const m=await L.loadManifest(BASE,{fetchImpl:srv.fetch});const s=L.streamPacks(m,{fetchImpl:srv.fetch,caches:null,maxAlive:2,concurrency:4});let maxSeen=0;
 for await(const p of s){maxSeen=Math.max(maxSeen,s.stats().alive);await new Promise(r=>setTimeout(r,15));maxSeen=Math.max(maxSeen,s.stats().alive);s.release(p.id);}
 assert.ok(s.stats().peakAlive<=2&&maxSeen<=2&&srv.peakInflight<=2,`alive ${s.stats().peakAlive} inflight ${srv.peakInflight}`);
 // a consumer that never releases stalls after maxAlive packs (no runaway fetching)
 const srv2=server(dirS),s2=L.streamPacks(m,{fetchImpl:srv2.fetch,caches:null,maxAlive:3});const it=s2[Symbol.asyncIterator]();for(let i=0;i<3;i++)await it.next();
 await new Promise(r=>setTimeout(r,40));assert.equal(srv2.calls.length,3);s2.release(m.packs[0].id);await it.next();assert.equal(srv2.calls.length,4);await it.return();}
// abort mid-stream
{const srv=server(dirS);const m=await L.loadManifest(BASE,{fetchImpl:srv.fetch});const ac=new AbortController();
 assert.equal(await reasonOf(async()=>{const s=L.streamPacks(m,{fetchImpl:srv.fetch,caches:null,signal:ac.signal});let n=0;for await(const p of s){s.release(p.id);if(++n===2)ac.abort();}}),'aborted');
 const n=srv.calls.length;await new Promise(r=>setTimeout(r,30));assert.equal(srv.calls.length,n,'no fetches after abort');}
// failure reasons
{const empty=path.join(tmp,'empty');fs.mkdirSync(empty);assert.equal(await reasonOf(()=>L.loadManifest(BASE,{fetchImpl:server(empty).fetch,backoffMs:1})),'no-manifest');
 const old=path.join(tmp,'old');fs.mkdirSync(old);fs.writeFileSync(path.join(old,'manifest.json'),JSON.stringify({...mS,v:0}));assert.equal(await reasonOf(()=>L.loadManifest(BASE,{fetchImpl:server(old).fetch})),'version-mismatch');
 const cur=path.join(tmp,'cur');fs.mkdirSync(cur);fs.writeFileSync(path.join(cur,'current.json'),JSON.stringify({comic:'comic-abc'}));
 assert.equal(await L.resolveIslandBase('comic',{fetchImpl:server(cur).fetch}),'/island/comic-abc/packs/');assert.equal(await reasonOf(()=>L.resolveIslandBase('classic',{fetchImpl:server(cur).fetch})),'no-manifest');
 const m=await L.loadManifest(BASE,{fetchImpl:server(dirS).fetch});const DS=globalThis.DecompressionStream;delete globalThis.DecompressionStream;
 try{assert.equal(L.islandSupport().ok,false);assert.equal(await reasonOf(()=>drain(m,{fetchImpl:server(dirS).fetch,caches:null})),'decode-unsupported');}finally{globalThis.DecompressionStream=DS;}
 console.log('retry, integrity, cache read-through + prune + private mode, prefetch, back-pressure, abort, reasons: ok');}
// ---- the real bake
const curFile=path.join(base,'public/island/current.json');
if(!fs.existsSync(curFile)){console.log('real bake: SKIPPED (run node --expose-gc scripts/bake-island.cjs)');}
else{// the bake writes packs only (no raw bins): stream the real packs from public/island through the fake server
 const id=JSON.parse(fs.readFileSync(curFile,'utf8')).comic,dirR=path.join(base,'public/island',id,'packs');
 const srv=server(dirR);const m=await L.loadManifest(BASE,{fetchImpl:srv.fetch});const t1=Date.now();const s=L.streamPacks(m,{fetchImpl:srv.fetch,caches:null,maxAlive:3});let n=0;const keys=new Set();
 for await(const p of s){for(const c of p.chunks){keys.add(c.key);const g=A.chunkToGeometry(c);assert.equal(g.getAttribute('position').count,c.count);n++;}s.release(p.id);}const td=Date.now()-t1;
 assert.equal(keys.size,n);assert.ok(s.stats().peakAlive<=3);assert.equal(n,m.packs.reduce((a,p)=>a+p.chunks.length,0));
 console.log(`real ${id}: ${n} chunks in ${m.packs.length} packs, raw ${MB(m.raw)} MB, gzip ${MB(m.bytes)} MB; fetch+gunzip+decode in Node ${(td/1000).toFixed(2)} s (peak alive ${s.stats().peakAlive})`);}
console.log('prebuilt-loader: ok');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exit(1);});
