#!/usr/bin/env node
// chunkwave (Dec 4 2026, _recovery-nov20/CHUNK-WAVE-DEC4.md): lag_chunkwave (DARK) preloads every game chunk at the title's prefetch.
//  1. unit: the switch, the list parser (safe failure), the wiring pins.
//  2. build (when a production build is present; BUNDLE_DIST / argv[2] like bundle-budget): the plugin replaced the placeholder, the list
//     covers the whole './Game' chunk set (react-loadable-manifest) and every gameStages import.
//  3. browser (CW_BASE=<http(s) base of `next start`>): a cold headless load with lag_chunkwave=1: every game JS chunk fetched before
//     `game:interactive` is in the list (or on the page already), no URL is downloaded twice, and after 30 s of play the list files never
//     fetched weigh < 150 KB (no waste).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript');
function tsLoad(rel,mocks={}){const src=fs.readFileSync(path.join(base,rel),'utf8');const out=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
 const m={exports:{}};new Function('require','module','exports',out)(n=>{if(n in mocks)return mocks[n];throw new Error('unmocked '+n+' in '+rel);},m,m.exports);return m.exports;}
const src=r=>fs.readFileSync(path.join(base,r),'utf8');
let fails=0;const ok=async(name,fn)=>{try{await fn();console.log('ok   '+name);}catch(e){fails++;console.log('FAIL '+name+'\n  '+String(e&&e.stack||e).split('\n').slice(0,3).join('\n  '));}};
const CW=tsLoad('components/root/chunkWave.ts',{'@/lib/boot/perfMarks':{bootMark(){}}});
(async()=>{
await ok('switch: ON by default (Dec 5 2026); =1 on; =log log; =0 off; lag=0 off; not in LAG_DEFAULT_OFF',()=>{
 assert.equal(CW.chunkWaveMode(''),'on');assert.equal(CW.chunkWaveMode('?lag_chunkwave=x'),'on');assert.equal(CW.chunkWaveMode('?lag_chunkwave=1'),'on');assert.equal(CW.chunkWaveMode('?lag_chunkwave=log'),'log');
 assert.equal(CW.chunkWaveMode('?lag_chunkwave=1&lag=0'),'off');assert.equal(CW.chunkWaveMode('?lag_chunkwave=0'),'off');
 const ls=src('lib/lagSwitches.ts'),off=ls.match(/LAG_DEFAULT_OFF:readonly LagSwitch\[\]=\[([\s\S]*?)\];/)[1].replace(/\/\*[\s\S]*?\*\//g,'');assert.ok(!/'chunkwave'/.test(off),'chunkwave NOT in LAG_DEFAULT_OFF (ON since Dec 5 2026)');assert.match(ls,/Dec 5 2026: ON after the real iPhone 13 Pro Max on live push 14/);
 assert.match(src('components/root/chunkWave.ts'),/const m:ChunkWaveMode=v==='0'\?'off':v==='log'\?'log':'on';/);
});
await ok('list: placeholder / malformed = null (today\'s behaviour); a good list parses',()=>{
 assert.equal(CW.chunkWaveList('__FI_CHUNKWAVE_LIST__'),null);assert.equal(CW.chunkWaveList('{'),null);assert.equal(CW.chunkWaveList('[]'),null);
 assert.equal(CW.chunkWaveList('[[1,{}]]'),null);assert.deepEqual(CW.chunkWaveList('[[1,2],["a"]]'),[[1,2],['a']]);
});
await ok('wiring: P calls preloadGameChunks before the packs; game-chunk:done logs; the plugin is in the client build',()=>{
 assert.ok(/const cw=preloadGameChunks\(\)>0;\n prefetchPrebuiltPacks\(\);/.test(src('components/root/islandPreload.ts')),'P preloads before the packs');
 assert.ok(/\(cw\?import\('\.\/gameFirstFrame'\):import\('\.\/gamePrefetch'\)\)/.test(src('components/root/islandPreload.ts')),'on: no second download through the Game prefetch');
 assert.ok(/if\(native\|\|cw\)return;/.test(src('components/root/islandPreload.ts')),'on: no Safari low fetches');
 assert.ok(/bootMark\('game-chunk:done'\);logChunkWaves\(\);/.test(src('components/root/gameLoader.ts')));
 assert.ok(/!dev && !isServer\) config\.plugins\.push\(new ChunkWavePlugin\(\)\)/.test(src('next.config.mjs')));
 assert.ok(src('components/root/chunkWave.ts').includes("const LIST:string='__FI_CHUNKWAVE_LIST__'"));
 // no crossorigin on the preloads: webpack's own script tags carry none (next.config has no crossOrigin), so the request modes match
 assert.ok(!/crossOrigin\s*:/.test(src('next.config.mjs').replace(/crossOriginLoading/g,'')),'next.config sets no crossOrigin');
 assert.ok(!/crossOrigin/.test(src('components/root/chunkWave.ts')));
});
const want=process.argv[2]||process.env.BUNDLE_DIST;
const dist=want?path.resolve(base,want):null;
if(dist&&fs.existsSync(path.join(dist,'chunkwave-report.json'))){
 await ok('build: placeholder replaced; the list covers the Game chunk set and every stage',()=>{
  const r=JSON.parse(fs.readFileSync(path.join(dist,'chunkwave-report.json'),'utf8'));
  assert.equal(r.replaced,1,'exactly one asset carries the list');
  const listed=new Set(r.waves.flatMap(w=>w.chunks.flatMap(c=>c.files)));
  const loadable=JSON.parse(fs.readFileSync(path.join(dist,'react-loadable-manifest.json'),'utf8'));
  const app=JSON.parse(fs.readFileSync(path.join(dist,'app-build-manifest.json'),'utf8')).pages,build=JSON.parse(fs.readFileSync(path.join(dist,'build-manifest.json'),'utf8'));
  const page=new Set([...(build.rootMainFiles||[]),...['/layout','/play/layout','/play/page'].flatMap(k=>app[k]||[])]);
  const keys=Object.keys(loadable).filter(k=>/components\/root\/gameLoader\.ts -> \.\/Game$|components\/root\/gameStages\.ts -> /.test(k));
  assert.ok(keys.length>=10,'Game + the stages in the loadable manifest: '+keys.length);
  for(const k of keys)for(const f of loadable[k].files)if(f.endsWith('.js')&&!page.has(f))assert.ok(listed.has(f),k+' file '+f+' missing from the list');
  for(const a of fs.readdirSync(path.join(dist,'static/chunks')))if(a.endsWith('.js'))assert.ok(!fs.readFileSync(path.join(dist,'static/chunks',a),'utf8').includes('__FI_CHUNKWAVE_LIST__'),'placeholder left in '+a);
 });
}else console.log('skip build checks (no chunkwave-report.json: pass the dist dir)');
if(process.env.CW_BASE){
 await ok('browser: cold load, lag_chunkwave=1: complete list, no double download, no waste after 30 s',async()=>{
  const pw=req('playwright');const B=process.env.CW_BASE.replace(/\/$/,'');
  const b=await pw.chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--ignore-certificate-errors']});
  try{
   const ctx=await b.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
   await ctx.addInitScript(()=>{try{localStorage.setItem('fi-staff','1');localStorage.setItem('fi2-welcome-v1','completed');}catch{}});
   const p=await ctx.newPage();const net=new Map();
   p.on('requestfinished',async r=>{const u=r.url();if(!/\/_next\/static\/chunks\/.*\.js/.test(u))return;try{const s=await r.sizes();const k=u.replace(/^https?:\/\/[^/]+/,'');const v=net.get(k)||{n:0,bytes:0};if(s.responseBodySize>0||!(await r.response()).fromServiceWorker()){v.n+=s.responseBodySize>0?1:0;v.bytes+=s.responseBodySize;}net.set(k,v);}catch{}});
   await p.goto(B+'/play?lag_chunkwave=1&beacon=1',{waitUntil:'domcontentloaded',timeout:120000});
   const list=await p.waitForFunction(()=>performance.getEntriesByType('mark').find(m=>m.name.startsWith('fi:cw:preload ')),null,{timeout:60000}).then(()=>p.evaluate(()=>[...document.querySelectorAll('link[rel="preload"][as="script"][data-cw]')].map(l=>l.href.replace(/^https?:\/\/[^/]+/,''))));
   assert.ok(list.length>20,'preloads injected: '+list.length);
   const t=Date.now();
   for(;;){const r=await p.evaluate(()=>!!document.querySelector('[data-job-wallet]')).catch(()=>false);if(r)break;if(Date.now()-t>180000)throw new Error('never interactive');
    for(const sel of ['[data-title-start]']){const l=p.locator(sel);if(await l.count()&&await l.first().isVisible().catch(()=>false))await l.first().click({timeout:1500}).catch(()=>{});}
    for(const n of ['Get my code','I saved it']){const l=p.getByRole('button',{name:n});if(await l.count()&&await l.first().isVisible().catch(()=>false))await l.first().click({timeout:1500}).catch(()=>{});}
    const pl=p.getByRole('button',{name:/^Play(?!\s*with)/});if(await pl.count()&&await pl.first().isVisible().catch(()=>false))await pl.first().click({timeout:1500}).catch(()=>{});
    await p.waitForTimeout(500);}
   const before=await p.evaluate(()=>{const g=performance.getEntriesByType('mark').find(m=>m.name==='fi:game:interactive');const lim=g?g.startTime:performance.now();return {lim,files:performance.getEntriesByType('resource').filter(e=>/\/_next\/static\/chunks\/.*\.js/.test(e.name)&&e.startTime<=lim).map(e=>e.name.replace(/^https?:\/\/[^/]+/,''))};});
   const pageFiles=await p.evaluate(()=>[...document.querySelectorAll('script[src]')].map(s=>s.src.replace(/^https?:\/\/[^/]+/,'')));
   const ls=new Set(list);
   const fetchedAfterP=await p.evaluate(()=>{const P=performance.getEntriesByName('fi:prefetch:start')[0];const g=performance.getEntriesByName('fi:game:interactive')[0];return performance.getEntriesByType('resource').filter(e=>/\/_next\/static\/chunks\/.*\.js/.test(e.name)&&e.startTime>=(P?P.startTime:0)&&e.startTime<=(g?g.startTime:1e12)&&e.initiatorType==='script').map(e=>e.name.replace(/^https?:\/\/[^/]+/,''));});
   // rooms / the arcade room warm (titleRoomWarm, roomWarm after play) and the first-frame picture module are deliberately not listed
   let later=new Set();
   if(dist){const lm=JSON.parse(fs.readFileSync(path.join(dist,'react-loadable-manifest.json'),'utf8'));const LATER=/rooms\/|Room\.tsx|arcadePlugin|arcadeRoom|Gashapon|toyViewer|toyModels|gameFirstFrame|konbini|museum|shop\//;
    const byFile=new Map();for(const [k,v] of Object.entries(lm))for(const f of v.files){const a=byFile.get(f)||[];a.push(k);byFile.set(f,a);}
    for(const [f,ks] of byFile)if(ks.every(k=>LATER.test(k)))later.add(f);}
   const missing=fetchedAfterP.filter(f=>!ls.has(f)&&!later.has(f.replace(/^\/_next\//,'').replace(/\?.*$/,'')));
   console.log(`  list ${list.length}, JS before interactive ${before.files.length}, fetched by script after P and not listed (rooms excluded): ${missing.length} ${missing.slice(0,6).join(' ')}`);
   await p.waitForTimeout(30000);
   const loaded=new Set(await p.evaluate(()=>(window.webpackChunk_N_E||[]).flatMap(e=>e[0]).map(String)));
   const links=await p.evaluate(()=>[...document.querySelectorAll('link[rel="preload"][as="script"][data-cw]')].map(l=>[l.dataset.cw,l.href.replace(/^https?:\/\/[^/]+/,'')]));
   const unused=links.filter(([id])=>!loaded.has(id)).map(x=>x[1]);const wasted=unused.reduce((a,u)=>a+((net.get(u)||{}).bytes||0),0);
   const dup=[...net].filter(([,v])=>v.n>1);
   console.log(`  unused after 30 s: ${unused.length} files ${(wasted/1024).toFixed(0)} KB; downloaded twice: ${dup.length}`);
   assert.equal(missing.length,0,'chunks fetched after P but not in the list: '+missing.join(' '));
   assert.equal(dup.length,0,'downloaded twice: '+dup.map(d=>d[0]).join(' '));
   assert.ok(wasted<150*1024,'preloaded but unused after 30 s: '+(wasted/1024).toFixed(0)+' KB '+unused.join(' '));
   void pageFiles;
  }finally{await b.close();}
 });
}else console.log('skip browser check (CW_BASE not set)');
console.log(fails?`chunk-wave: ${fails} failed`:'chunk-wave: all ok');process.exit(fails?1:0);
})();
