#!/usr/bin/env node
// Island pack DECODE cost on the phone profile (Nov 30 2026, lane pb-size): headless Chrome (playwright, channel 'chrome', --mute-audio),
// CPU throttled 4x, loads every pack of one or more bakes from a running server (bytes fetched first, untimed), then times
// gunzip (DecompressionStream, as the loader) + decodePack (lib/town/islandPacks.ts, transpiled) per bake. Prints one line per bake.
// usage: node scripts/pack-decode-bench.cjs --port=9541 --bakes=comic-aaa,comic-bbb [--rate=4] [--runs=2]
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json');
const args=process.argv.slice(2),arg=(k,d)=>{const a=args.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;};
const port=arg('port','9541'),bakes=arg('bakes','').split(',').filter(Boolean),rate=Number(arg('rate','4')),runs=Number(arg('runs','2'));
const src=ts.transpileModule(fs.readFileSync(path.join(base,'lib/town/islandPacks.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
(async()=>{
 const {chromium}=req('playwright');const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 try{const page=await browser.newPage();await page.goto(`http://127.0.0.1:${port}/robots.txt`);
  await page.evaluate(code=>{const m={exports:{}};new Function('exports','module',code)(m.exports,m);window.__L=m.exports;},src);
  const cdp=await page.context().newCDPSession(page);
  for(const bake of bakes){
   const bytes=await page.evaluate(async b=>{const base=`/island/${b}/packs/`;const m=await (await fetch(base+'manifest5.json')).json();
    window.__packs=[];for(const p of m.packs){window.__packs.push({p,gz:new Uint8Array(await (await fetch(base+p.file)).arrayBuffer())});}
    return {v:m.v,bytes:m.bytes,raw:m.raw,n:m.packs.length};},bake);
   await cdp.send('Emulation.setCPUThrottlingRate',{rate});const res=[];
   for(let r=0;r<runs;r++)res.push(await page.evaluate(async()=>{const L=window.__L;let tg=0,td=0,verts=0;
    for(const {p,gz} of window.__packs){let t=performance.now();const buf=await L.gunzipExact(gz,p.raw,p.id);tg+=performance.now()-t;
     t=performance.now();const ch=L.decodePack(buf,p.id);td+=performance.now()-t;for(const c of ch)verts+=c.count;}
    return {tg,td,verts};}));
   await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
   const best=res.reduce((a,b)=>a.tg+a.td<b.tg+b.td?a:b);
   console.log(`${bake} v${bytes.v}: ${bytes.n} packs, ${(bytes.bytes/1048576).toFixed(2)} MB gz / ${(bytes.raw/1048576).toFixed(1)} MB raw, ${best.verts} verts; CPU x${rate}: gunzip ${(best.tg/1000).toFixed(2)} s + decode ${(best.td/1000).toFixed(2)} s = ${((best.tg+best.td)/1000).toFixed(2)} s (best of ${runs})`);
   await page.evaluate(()=>{window.__packs=null;});}
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
