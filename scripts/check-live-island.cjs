#!/usr/bin/env node
// Post-deploy check of the pre-built island (release-2, Dec 1 2026). No login, no browser.
//   node scripts/check-live-island.cjs <baseUrl> [--local=public/island] [--look=comic]
// e.g. node scripts/check-live-island.cjs https://futbolisland.app
// Fetches <baseUrl>/island/current.json, the bake's manifest + world-index, the first and the last pack, and checks:
//   - the deployment HAS a bake (else every device builds the island itself: the site works, slower);
//   - manifest v1 / v2 (files in the bake folder) or v3 (packs-stable: absolute /island/p/<sha256 of the DECODED bytes>.bin files
//     shared by every bake, per-chunk content hashes `ch`);
//   - each fetched pack: 200, Content-Length = manifest bytes, name = sha256 of the body (v3: of the gunzipped body), Cache-Control immutable, octet-stream,
//     gunzip size = manifest raw, sha1 of the gunzipped body = manifest rsha;
//   - chunks-meta / gameplay: gunzip sha1 = world-index sha1;
//   - against a LOCAL bake of the same commit (`npm run build` or `node --expose-gc scripts/bake-island.cjs`): the same bake id (chunk
//     bytes), pack layout (ids, raw sizes, decoded hashes, chunk keys), chunk metadata (material keys) and gameplay data. gzip bytes /
//     file names may differ between machines (zlib builds): that is fine, the decoded bytes are what the device uses.
// A different bake id / meta hash on the deployment means Vercel's Linux bake differs from this machine's: the device then checks the
// keys itself and, on a mismatch, quietly builds on the device (`pb:fallback keys`, ks:pb_fallback). Exit 1 on any failure.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto'),LISTS=require('./island-lists.cjs');
const args=process.argv.slice(2),baseUrl=(args.find(a=>!a.startsWith('--'))||'').replace(/\/+$/,'');
const opt=(k,d)=>{const a=args.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;};
const look=opt('look','comic'),localRoot=path.resolve(__dirname,'..',opt('local','public/island'));
if(!baseUrl){console.error('usage: node scripts/check-live-island.cjs <baseUrl> [--local=public/island] [--look=comic]');process.exit(2);}
let bad=0;const ok=(c,msg)=>{console.log((c?'ok   ':'FAIL ')+msg);if(!c)bad++;return c;};
const sha=(alg,b)=>crypto.createHash(alg).update(b).digest('hex');
/** packs-stable: an absolute file (/island/p/…) is served from the site root, else from the bake's packs folder. */
const fileUrl=(pb,f)=>f.startsWith('/')?baseUrl+f:pb+f;
async function get(u){const r=await fetch(u,{cache:'no-store',headers:{'user-agent':'fi-check-live-island'}});const b=Buffer.from(await r.arrayBuffer());return {r,b};}
(async()=>{
 const {r:cr,b:cb}=await get(baseUrl+'/island/current.json');
 if(!ok(cr.ok,`current.json ${cr.status}`))return;
 const cur=JSON.parse(cb.toString('utf8')),id=cur[look];
 if(!ok(typeof id==='string',`a ${look} bake is deployed (${id})`))return;
 const info=cur.info?.[look];ok(!!info,`current.json has the bake identity (info.${look})`+(info?`: ${info.chunks} chunks, ${info.packs} packs, baked on ${info.platform} node ${info.node} in ${Math.round(info.ms/1000)} s`:''));
 let local=null;try{local=JSON.parse(fs.readFileSync(path.join(localRoot,'current.json'),'utf8'));}catch{}
 const li=local?.info?.[look];
 if(li){ok(li.id===id,`bake id: live ${id} = local ${li.id}`);
  if(info)for(const k of ['chunks','packs','raw','layout','meta','data'])ok(info[k]===li[k],`${k}: live ${info[k]} = local ${li[k]}`);}
 else console.log('note no local bake with identity info at '+localRoot+' (run the bake / build of the same commit to compare)');
 const pb=`${baseUrl}/island/${id}/packs/`;
 const {r:mr,b:mb}=await get(pb+LISTS.MANIFEST);if(!ok(mr.ok,`${LISTS.MANIFEST} ${mr.status} (${mr.headers.get('cache-control')})`))return;
 const m=JSON.parse(mb.toString('utf8'));
 ok(m.bakeId===id&&Array.isArray(m.packs)&&m.packs.length>0,`manifest: ${m.packs.length} packs, ${(m.bytes/1048576).toFixed(1)} MB gzip, ${(m.raw/1048576).toFixed(1)} MB raw`);
 if(info)ok(m.packs.length===info.packs&&m.raw===info.raw,'manifest agrees with current.json info');
 const v3=m.v>=3;console.log(`note manifest v${m.v}${v3?` (${m.layout}, ${m.content})`:''}`);
 if(v3){const keys=m.packs.flatMap(p=>p.chunks);ok(m.content==='sha256-raw'&&m.packs.every(p=>/^\/island\/p\/[0-9a-f]{16}\.bin$/.test(p.file)),'v3: every pack is content-addressed under /island/p/');
  ok(!!m.ch&&keys.every(k=>typeof m.ch[k]==='string')&&new Set(keys).size===keys.length,`v3: ${keys.length} chunks, each with a content hash, no duplicates`);}
 /* pages that were open before the lanes came out ask for the lists under the old names (island-lists.cjs) */{const {r,b}=await get(pb+LISTS.MANIFEST_OLD);let o=null;try{o=JSON.parse(b.toString('utf8'));}catch{}if(ok(r.ok&&o?.v===4,`${LISTS.MANIFEST_OLD} ${r.status}, v${o?.v} for older pages`)){const p=o.packs[0],{r:pr,b:pb0}=await get(fileUrl(pb,p.file));ok(pr.ok&&pb0.length===p.bytes,`its first pack ${pr.status}, ${pb0.length} = ${p.bytes}`);}}
 let lm=null;try{lm=JSON.parse(fs.readFileSync(path.join(localRoot,id,'packs',LISTS.MANIFEST),'utf8'));}catch{}
 for(const p of [m.packs[0],m.packs[m.packs.length-1]]){
  const {r,b}=await get(fileUrl(pb,p.file));const cc=r.headers.get('cache-control')||'',ct=r.headers.get('content-type')||'',cl=Number(r.headers.get('content-length')||b.length);
  ok(r.ok,`${p.file} ${r.status}`);ok(b.length===p.bytes&&cl===p.bytes,`${p.id} size ${b.length} = manifest ${p.bytes}`);
  if(!v3)ok(p.file.includes(sha('sha256',b).slice(0,12)),`${p.id} name = sha256 of the body`);
  ok(/immutable/.test(cc)&&/max-age=31536000/.test(cc),`${p.id} cache-control: ${cc}`);ok(/application\/octet-stream/.test(ct),`${p.id} content-type: ${ct}`);
  ok(!r.headers.get('content-encoding'),`${p.id} no content-encoding (${r.headers.get('content-encoding')||'none'})`);
  let raw=null;try{raw=zlib.gunzipSync(b);}catch(e){ok(false,`${p.id} gunzip: ${e.message}`);}
  if(raw&&v3)ok(p.file.includes(sha('sha256',raw).slice(0,16)),`${p.id} name = sha256 of the decoded body`);
  if(raw){ok(raw.length===p.raw,`${p.id} raw ${raw.length} = manifest ${p.raw}`);if(p.rsha)ok(sha(v3?'sha256':'sha1',raw).slice(0,12)===p.rsha,`${p.id} decoded ${v3?'sha256':'sha1'} = manifest rsha ${p.rsha}`);
   const lp=lm?.packs?.find(x=>x.id===p.id);if(lp?.rsha)ok(lp.rsha===p.rsha,`${p.id} decoded bytes = the local bake's`);}
 }
 const {r:wr,b:wb}=await get(pb+LISTS.INDEX);
 if(ok(wr.ok,`${LISTS.INDEX} ${wr.status}`)){const wi=JSON.parse(wb.toString('utf8'));
  for(const name of ['chunks-meta','gameplay']){const f=wi.files?.[name];if(!ok(!!f,`world-index lists ${name}`))continue;
   const {r,b}=await get(fileUrl(pb,f.file));if(!ok(r.ok,`${f.file} ${r.status}`))continue;
   ok(/immutable/.test(r.headers.get('cache-control')||''),`${name} cache-control: ${r.headers.get('cache-control')}`);
   let raw=null;try{raw=zlib.gunzipSync(b);}catch(e){ok(false,`${name} gunzip: ${e.message}`);continue;}
   ok(raw.length===f.raw&&sha('sha1',raw).slice(0,12)===f.sha1,`${name}: raw ${raw.length}, sha1 ${f.sha1}`);
   if(info)ok(f.sha1===(name==='gameplay'?info.data:info.meta),`${name} = current.json info`);}}
 const {r:cr2}=await get(baseUrl+'/island/current.json');ok(/no-cache/.test(cr2.headers.get('cache-control')||''),`current.json cache-control: ${cr2.headers.get('cache-control')}`);
})().catch(e=>{ok(false,'error: '+(e&&e.message||e));}).finally(()=>{console.log(bad?`check-live-island: ${bad} FAILED`:'check-live-island: all ok');process.exitCode=bad?1:0;});
