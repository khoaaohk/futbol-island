#!/usr/bin/env node
// Pre-built island inside the site build (Nov 30 2026, integration lane 2): `npm run build` runs this from `prebuild`, so `next build`
// ships public/island/<bakeId>/packs/ (65 gzipped packs + gameplay / chunks-meta). A failed bake NEVER fails the site build: it leaves
// no current.json, so `?prebuilt=1` finds no manifest and the device builds the island as before. FI_SKIP_BAKE=1 skips it.
//
// Bake cache (deploy-time, Dec 3 2026, _recovery-nov20/DEPLOY-TIME-DEC3.md): the bake took 4-6 of the 39-46 deploy minutes on Vercel
// and produced the same bake (comic-c80f9c5be8) on five deploys in a row. Each bake now records its inputs (scripts/bake-island-deps.cjs:
// every file read, every path probed, every directory listed) and its whole public/island result is kept in the build cache
// (.next/cache/fi-island-bake: Vercel restores .next/cache before each build). The next build recomputes the key from the CURRENT bytes
// of those same inputs (+ the pre-bake public/island tree, package-lock.json, Node version, platform, FI_* / BAKE_* env); an equal key
// means the bake would read exactly the same bytes, so the cached public/island is copied back instead of re-baking. Anything else
// (a changed or new input, a cache error) runs the bake exactly as before. FI_BAKE_CACHE=0 turns the cache off.
const {spawnSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const base=path.resolve(__dirname,'..'),island=path.join(base,'public/island'),cur=path.join(island,'current.json');
if(process.env.FI_SKIP_BAKE==='1'){console.log('[bake-island] skipped (FI_SKIP_BAKE=1)');process.exit(0);}
const t0=Date.now();
/* stadium2-land (Dec 10 2026, MEMORY-RULES R8): FI_BAKE_S2=1 also bakes the lag_stadium2 island as its own bake (scripts/bake-island.cjs
 * FI_STADIUM2=1: id comics2-..., pointer public/island/current-s2.json, west tiles new in the shared /island/p/ store, every other tile
 * the default's own file). Runs AFTER the default bake and after its cache entry is saved, so public/island/current.json, the default
 * bake's folder and its files are exactly what they are without it. Default: not run (the switch-on page then device-builds). */
function bakeS2(){if(process.env.FI_BAKE_S2!=='1')return;const t=Date.now(),s2=path.join(island,'current-s2.json');
 // stadium-land-b: the default's files (everything but comics2-* and current-s2.json) are hashed before and checked after (belt and braces
 // to the jail inside the bake, scripts/bake-s2-jail.cjs); any change = loud failure and the s2 pointer is dropped
 const own=r=>/^[a-z]+s2(up)?-/.test(r)||r==='current-s2.json',before=new Map(listFiles(island).filter(r=>!own(r)).map(r=>[r,sha(fs.readFileSync(path.join(island,r)))]));
 const q=spawnSync(process.execPath,['--expose-gc','--max-old-space-size=4096',path.join(__dirname,'bake-island.cjs')],{cwd:base,stdio:['ignore','pipe','pipe'],timeout:10*60*1000,encoding:'utf8',env:{...process.env,FI_STADIUM2:'1',FI_BAKE_ROOT:''}});
 const hurt=[...before].filter(([r,h])=>{try{return sha(fs.readFileSync(path.join(island,r)))!==h;}catch{return true;}}).map(([r])=>r);
 if(hurt.length){try{fs.rmSync(s2,{force:true});}catch{}console.error(`[bake-island] STADIUM2 BAKE CHANGED THE DEFAULT BAKE (${hurt.length} files, e.g. ${hurt.slice(0,3).join(', ')}): re-run the default prebuild`);process.exitCode=1;return;}
 if(q.status===0&&fs.existsSync(s2))console.log(`[bake-island] stadium2 bake ok in ${((Date.now()-t)/1000).toFixed(0)} s: ${fs.readFileSync(s2,'utf8').slice(0,60)}`);
 else{try{fs.rmSync(s2,{force:true});}catch{}console.warn(`[bake-island] stadium2 bake FAILED (status ${q.status}): the switch-on page device-builds\n${(q.stderr||'').trim().split('\n').slice(-4).join('\n')}`);return;}
 /* ?shore=1 (Dec 30 2026): FI_BAKE_SHORE=1 makes the raised island after it, into the same pointer; without it a ?shore=1 page builds its island itself */
 if((process.env.FI_BAKE_SHORE??(process.env.VERCEL?'1':''))!=='1')return;/* on Vercel always (lib/newIsland.ts) */const t2=Date.now(),was=JSON.parse(fs.readFileSync(s2,'utf8')),u=spawnSync(process.execPath,['--expose-gc','--max-old-space-size=4096',path.join(__dirname,'bake-island.cjs')],{cwd:base,stdio:['ignore','pipe','pipe'],timeout:10*60*1000,encoding:'utf8',env:{...process.env,FI_STADIUM2:'1',FI_SHORE:'1',FI_BAKE_ROOT:''}});
 let now={};try{now=JSON.parse(fs.readFileSync(s2,'utf8'));}catch{}
 if(u.status===0&&now['comic@up']&&now.comic===was.comic)console.log(`[bake-island] shore bake ok in ${((Date.now()-t2)/1000).toFixed(0)} s: ${now['comic@up']}`);
 else{fs.writeFileSync(s2,JSON.stringify(was));console.warn(`[bake-island] SHORE bake FAILED (status ${u.status}): a ?shore=1 page device-builds\n${(u.stderr||'').trim().split('\n').slice(-4).join('\n')}`);}}
/* FAR-1 (Dec 17 2026): the far layer's ADD-ON files (scripts/bake-island-far.cjs: public/island/far/<sha16>.bin + far/current.json, read
 * only by the camera views' lag_far): made from the finished bakes AFTER the default bake, its cache entry and the s2 bake, so every
 * other file under public/island is exactly what it is without it (checked here: any change = the far files are dropped, loudly).
 * A failure never fails the site build (no pointer = no far layer). FI_BAKE_FAR=0 skips it. */
function bakeFar(){if(process.env.FI_BAKE_FAR==='0')return;const t=Date.now(),farDir=path.join(island,'far');try{fs.rmSync(farDir,{recursive:true,force:true});}catch{}
 const before=new Map(listFiles(island).map(r=>[r,sha(fs.readFileSync(path.join(island,r)))]));
 const q=spawnSync(process.execPath,['--max-old-space-size=2048',path.join(__dirname,'bake-island-far.cjs')],{cwd:base,stdio:['ignore','pipe','pipe'],timeout:5*60*1000,encoding:'utf8',env:process.env});
 const hurt=[...before].filter(([r,h])=>{try{return sha(fs.readFileSync(path.join(island,r)))!==h;}catch{return true;}}).map(([r])=>r);
 if(hurt.length){try{fs.rmSync(farDir,{recursive:true,force:true});}catch{}console.error(`[bake-island] FAR STEP CHANGED A BAKE FILE (${hurt.length}, e.g. ${hurt.slice(0,3).join(', ')}): far files dropped`);process.exitCode=1;return;}
 const ok=fs.existsSync(path.join(farDir,'current.json'));console.log(`[bake-island] far layer ${ok?'ok':'NOT made'} in ${((Date.now()-t)/1000).toFixed(0)} s\n${((q.stdout||'')+(q.stderr||'')).trim().split('\n').slice(-3).join('\n')}`);}
const cacheOn=process.env.FI_BAKE_CACHE!=='0',cacheDir=path.resolve(base,process.env.FI_BAKE_CACHE_DIR||'.next/cache/fi-island-bake');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const listFiles=(dir,rel='')=>{let out=[];let ents=[];try{ents=fs.readdirSync(path.join(dir,rel),{withFileTypes:true});}catch{return out;}
 for(const e of ents.sort((a,b)=>a.name<b.name?-1:1)){const r=rel?rel+'/'+e.name:e.name;if(e.isDirectory())out=out.concat(listFiles(dir,r));else if(e.isFile())out.push(r);}return out;};
const treeHash=dir=>sha(listFiles(dir).map(r=>r+'\0'+sha(fs.readFileSync(path.join(dir,r)))).join('\n'));
const inside=(p,d)=>p===d||p.startsWith(d+path.sep);
// what the key covers besides the recorded files (same inputs as the bake reads from its environment)
const envPart=()=>JSON.stringify({node:process.version,platform:process.platform+'-'+process.arch,
 env:Object.keys(process.env).filter(k=>/^(FI_|BAKE_)/.test(k)&&!/^FI_BAKE_CACHE/.test(k)&&k!=='FI_BAKE_DEPS_OUT').sort().map(k=>[k,process.env[k]]),
 lock:(()=>{try{return sha(fs.readFileSync(path.join(base,'package-lock.json')));}catch{return null;}})()});
const keyOf=(deps,islandTree)=>{const h=crypto.createHash('sha256');h.update('fi-bake-key-v1\n'+envPart()+'\nisland '+islandTree+'\n');
 const keep=p=>!inside(p,island)&&!inside(p,cacheDir);const rel=p=>path.relative(base,p);
 for(const p of [...new Set(deps.reads)].filter(keep).sort()){let c='MISSING';try{c=sha(fs.readFileSync(p));}catch{}h.update('r '+rel(p)+' '+c+'\n');}
 for(const p of [...new Set(deps.probes)].filter(keep).sort()){let s='none';try{const st=fs.statSync(p);s=st.isDirectory()?'dir':st.isFile()?'file':'other';}catch{}h.update('p '+rel(p)+' '+s+'\n');}
 for(const p of [...new Set(deps.dirs)].filter(keep).sort()){let s='none';try{s=fs.readdirSync(p).sort().join('/');}catch{}h.update('d '+rel(p)+' '+s+'\n');}
 return h.digest('hex');};
let islandTree=null;
if(cacheOn)try{
 islandTree=treeHash(island);
 const entries=fs.existsSync(cacheDir)?fs.readdirSync(cacheDir).filter(d=>fs.existsSync(path.join(cacheDir,d,'entry.json'))):[];
 for(const d of entries){const e=JSON.parse(fs.readFileSync(path.join(cacheDir,d,'entry.json'),'utf8'));
  if(e.islandTree!==islandTree||keyOf(e.deps,islandTree)!==e.key)continue;
  const tree=path.join(cacheDir,d,'tree');if(treeHash(tree)!==e.outTree)continue;// a damaged cache entry is never used
  if(process.env.FI_BAKE_CACHE_CHECK==='1'){console.log('[bake-island] cache check: HIT '+e.key.slice(0,12));process.exit(0);}
  const tmp=island+'.restore';fs.rmSync(tmp,{recursive:true,force:true});fs.cpSync(tree,tmp,{recursive:true});
  if(treeHash(tmp)!==e.outTree||!fs.existsSync(path.join(tmp,'current.json'))){fs.rmSync(tmp,{recursive:true,force:true});throw new Error('restore check failed');}
  fs.rmSync(island,{recursive:true,force:true});fs.renameSync(tmp,island);// public/island is only replaced by a checked copy
  console.log(`[bake-island] ok in ${((Date.now()-t0)/1000).toFixed(0)} s (cached: same inputs as the bake of ${e.made}, key ${e.key.slice(0,12)}, ${e.deps.reads.length} files read)\n${e.out||''}`);
  bakeS2();bakeFar();process.exit(process.exitCode||0);/* stadium-land-b: a switch-on bake that touched the default fails loudly (FI_BAKE_S2 only) */}
 if(process.env.FI_BAKE_CACHE_CHECK==='1'){console.log('[bake-island] cache check: MISS');process.exit(0);}// FI_BAKE_CACHE_CHECK=1: report only, never bake
 console.log(`[bake-island] cache: no entry for these inputs (${entries.length} cached); baking`);
}catch(e){console.warn('[bake-island] cache skipped: '+(e&&e.message));islandTree=null;}
const depsOut=path.join(require('node:os').tmpdir(),`fi-bake-deps-${process.pid}.json`);
const r=spawnSync(process.execPath,['--expose-gc','--max-old-space-size=4096','-r',path.join(__dirname,'bake-island-deps.cjs'),path.join(__dirname,'bake-island.cjs')],{cwd:base,stdio:['ignore','pipe','pipe'],timeout:10*60*1000,encoding:'utf8',env:{...process.env,FI_BAKE_DEPS_OUT:depsOut}});
const out=(r.stdout||'').trim().split('\n').slice(-3).join('\n');
if(r.status===0&&fs.existsSync(cur)){
 console.log(`[bake-island] ok in ${((Date.now()-t0)/1000).toFixed(0)} s\n${out}`);
 if(cacheOn&&islandTree)try{// keep this result for the next build (newest entry only: one bake is ~20 MB)
  const deps=JSON.parse(fs.readFileSync(depsOut,'utf8')),key=keyOf(deps,islandTree),dir=path.join(cacheDir,key.slice(0,16)),tmp=dir+'.tmp';
  fs.rmSync(tmp,{recursive:true,force:true});fs.mkdirSync(tmp,{recursive:true});fs.cpSync(island,path.join(tmp,'tree'),{recursive:true});
  fs.writeFileSync(path.join(tmp,'entry.json'),JSON.stringify({key,islandTree,outTree:treeHash(path.join(tmp,'tree')),made:new Date().toISOString(),out,deps}));
  for(const d of fs.existsSync(cacheDir)?fs.readdirSync(cacheDir):[])if(path.join(cacheDir,d)!==tmp)fs.rmSync(path.join(cacheDir,d),{recursive:true,force:true});
  fs.renameSync(tmp,dir);console.log(`[bake-island] cached for the next build (key ${key.slice(0,12)}, ${deps.reads.length} files read)`);
 }catch(e){console.warn('[bake-island] cache not saved: '+(e&&e.message));}
 try{fs.rmSync(depsOut,{force:true});}catch{}
 bakeS2();bakeFar();process.exit(process.exitCode||0);/* stadium-land-b: a switch-on bake that touched the default fails loudly (FI_BAKE_S2 only) */}
try{fs.rmSync(depsOut,{force:true});}catch{}
try{fs.rmSync(cur,{force:true});}catch{}
console.warn(`[bake-island] FAILED (status ${r.status}${r.error?', '+r.error.message:''}): the site builds without the pre-built island (device build).\n${(r.stderr||'').trim().split('\n').slice(-5).join('\n')}`);
process.exit(0);
