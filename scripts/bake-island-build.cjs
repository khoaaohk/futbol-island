#!/usr/bin/env node
// Pre-built island inside the site build (Nov 30 2026, integration lane 2): `npm run build` runs this from `prebuild`, so `next build`
// ships public/island/<bakeId>/packs/ (65 gzipped packs + gameplay / chunks-meta). A failed bake NEVER fails the site build: it leaves
// no current.json, so `?prebuilt=1` finds no manifest and the device builds the island as before. FI_SKIP_BAKE=1 skips it.
const {spawnSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),cur=path.join(base,'public/island/current.json');
if(process.env.FI_SKIP_BAKE==='1'){console.log('[bake-island] skipped (FI_SKIP_BAKE=1)');process.exit(0);}
const t0=Date.now();
const r=spawnSync(process.execPath,['--expose-gc','--max-old-space-size=4096',path.join(__dirname,'bake-island.cjs')],{cwd:base,stdio:['ignore','pipe','pipe'],timeout:10*60*1000,encoding:'utf8'});
const out=(r.stdout||'').trim().split('\n').slice(-3).join('\n');
if(r.status===0&&fs.existsSync(cur)){console.log(`[bake-island] ok in ${((Date.now()-t0)/1000).toFixed(0)} s\n${out}`);process.exit(0);}
try{fs.rmSync(cur,{force:true});}catch{}
console.warn(`[bake-island] FAILED (status ${r.status}${r.error?', '+r.error.message:''}): the site builds without the pre-built island (device build).\n${(r.stderr||'').trim().split('\n').slice(-5).join('\n')}`);
process.exit(0);
