#!/usr/bin/env node
// Prebuilt island exactness (Nov 30 2026): dumps the merged island chunks a BROWSER builds (device build, ?prebuilt=0) and compares
// them with the Node bake (scripts/bake-island.cjs --digest) chunk by chunk, bytes included (scripts/pbexact-digest.cjs).
// usage:
//   node scripts/pbexact-dump.cjs --dump <baseUrl> [--look=comic|classic] [--profile=phone|desktop|iphone] [--out=file.json]
//   node scripts/pbexact-dump.cjs --compare <baseUrl> [--look=…] [--profiles=phone,desktop] [--webkit]
//        bakes the Node digest, dumps each profile, prints `mismatches: N` per profile (counts AND bytes; draw ranges set per frame
//        by the camera are reported, not counted).
//   node scripts/pbexact-dump.cjs --fixture <baseUrl>   regenerates tests/fixtures/island-chunks-chrome.json (comic, phone Chrome).
// Playwright with channel 'chrome' (the bundled Chromium is not installed); WebKit = playwright's bundled webkit + iPhone descriptor.
'use strict';
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json');
const {digestScene,compareDigests,pieceDetail,rawSlices,compact}=require('./pbexact-digest.cjs');const crMath=require('./crMath.cjs');
const args=process.argv.slice(2),arg=(k,d)=>{const a=args.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;};
const look=arg('look','comic');
async function dump(url,profile){
 const pw=req('playwright');const webkit=profile==='iphone';
 const b=webkit?await pw.webkit.launch({headless:true}):await pw.chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
 try{const ctxOpts=webkit?{...pw.devices['iPhone 13']}:profile==='phone'?{viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:3,
   userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'}:{viewport:{width:1440,height:900}};
  const ctx=await b.newContext(ctxOpts);const p=await ctx.newPage();
  await p.addInitScript(()=>{try{localStorage.setItem('fi2-welcome-v1','completed');sessionStorage.setItem('fi2-in-game','1');}catch{}});
  const u=url.replace(/\/$/,'')+'/play?prebuilt=0&geofree=0'+(look==='classic'?'&look=classic':'');
  await p.goto(u,{waitUntil:'domcontentloaded',timeout:180000});await p.waitForTimeout(5000);
  for(const [sel,t] of [['[data-title-start]',15000],['button:has-text("Get my code")',4000],['button:has-text("I saved it")',4000],['button:has-text("Play")',8000]]){await p.click(sel,{timeout:t}).catch(()=>{});await p.waitForTimeout(1500);}
  // wait for the merged chunks: count present and stable for 4 s
  let last=-1,stable=0;const t0=Date.now();
  while(Date.now()-t0<300000){const n=await p.evaluate(()=>{const s=window.__fi2&&window.__fi2.scene;if(!s)return -1;let n=0;s.traverse(o=>{if(o.isMesh&&o.name&&o.name.indexOf('island-chunk-')===0)n++;});return n;}).catch(()=>-1);
   if(n>0&&n===last){if(++stable>=4)break;}else stable=0;last=n;await p.waitForTimeout(1000);}
  if(last<=0)throw new Error(profile+': no island chunks found (window.__fi2.scene)');
  const d=await p.evaluate(src=>{const f=new Function('return '+src)();return f(window.__fi2.scene);},digestScene.toString());
  const raw=arg('raw');if(raw)d.raw=await p.evaluate(([src,w])=>{const f=new Function('return '+src)();return f(window.__fi2.scene,w);},[rawSlices.toString(),raw.split(',')]);
  const detail=arg('detail');if(detail)d.detail=await p.evaluate(([src,w])=>{const f=new Function('return '+src)();return f(window.__fi2.scene,w);},[pieceDetail.toString(),detail.split(',').map(Number)]);
  await ctx.close();return d;}finally{await b.close();}}
function nodeDigest(){const f=path.join(require('node:os').tmpdir(),`pbexact-node-${look}-${process.pid}.json`);
 execFileSync(process.execPath,['--max-old-space-size=6144',path.join(__dirname,'bake-island.cjs'),'--look='+look,'--digest='+f],{stdio:['ignore','ignore','inherit']});
 const d=JSON.parse(fs.readFileSync(f,'utf8'));fs.unlinkSync(f);return d;}
// a piece-level explanation of a count difference: which piece kinds / starts differ
function explain(x,y){const kx=x._kinds,ky=y._kinds;if(!kx||!ky)return '';const cnt=a=>a.reduce((m,k)=>(m[k]=(m[k]||0)+1,m),{});const cx=cnt(kx),cy=cnt(ky),d=[];
 for(const k of new Set([...Object.keys(cx),...Object.keys(cy)]))if(cx[k]!==cy[k])d.push(`${k} ${cx[k]||0}/${cy[k]||0}`);return d.length?' pieces['+d.join(', ')+']':'';}
function report(name,browser,node){const r=compareDigests(browser,node,{draw:false});const byI=new Map(node.map(c=>[c.i,c]));
 const lines=r.lines.map(l=>{const i=+(/^#(\d+)/.exec(l)||[])[1];const x=browser.find(c=>c.i===i),y=byI.get(i);return x&&y?l+explain(x,y):l;});
 const dr=compareDigests(browser,node).lines.filter(l=>/draw/.test(l)).length;
 console.log(`${name}: mismatches: ${r.mismatches}  (browser ${browser.length} chunks, bake ${node.length}; draw-range-only differences ${dr}, not counted)`);
 for(const l of lines.slice(0,60))console.log('  '+l);if(lines.length>60)console.log(`  … ${lines.length-60} more`);return r.mismatches;}
// Chrome's own values for a fixed set of Math calls where Node's fdlibm and Chrome disagree (the cause of every bake / Chrome
// difference found Nov 30 2026): tests/prebuilt-exact.cjs checks scripts/crMath.cjs still returns them.
async function mathProbe(){const pw=req('playwright');const b=await pw.chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{const p=await b.newPage();const gen=()=>{let s=5;const r=()=>{s=(s*16807)%2147483647;return s/2147483647;};const rows=[];
   const fns=[['sin',1],['cos',1],['tan',1],['exp',1],['log',1],['atan',1],['atan2',2],['asin',1],['acos',1],['cbrt',1],['pow',2]];
   for(let i=0;i<6000;i++){const [f,n]=fns[i%fns.length];const a=f==='asin'||f==='acos'?r()*2-1:f==='exp'?(r()-.5)*40:f==='log'||f==='pow'?r()*60:(r()-.5)*Math.pow(10,(i%5)-1),b=f==='pow'?(r()-.5)*6:(r()-.5)*300;
    rows.push([f,a,b,n===2?Math[f](a,b):Math[f](a)]);}return {rows,ua:navigator.userAgent.match(/Chrome\/[\d.]+/)[0]};};
  const out=await p.evaluate(`(${gen.toString()})()`);
  // keep the rows where Node's own Math differs from Chrome (those are the ones that matter), plus a few agreeing ones
  out.rows=out.rows.filter((r,i)=>(r[0]==='atan2'||r[0]==='pow'?Math[r[0]](r[1],r[2]):Math[r[0]](r[1]))!==r[3]||i%50===0);return out;}finally{await b.close();}}
const strip=d=>d.map(({_starts,_kinds,...c})=>c);
(async()=>{
 const mode=args[0],url=args[1];if(!url)throw new Error('usage: see header');
 if(mode==='--dump'){const d=await dump(url,arg('profile','phone'));if(d.detail){fs.writeFileSync(arg('out','x')+'.detail.json',JSON.stringify(d.detail));}if(d.raw){fs.writeFileSync(arg('out','x')+'.raw.json',JSON.stringify(d.raw));}const out=arg('out',`pbexact-${look}-${arg('profile','phone')}.json`);fs.writeFileSync(out,JSON.stringify(d));console.log(`${d.length} chunks -> ${out}`);return;}
 if(mode==='--fixture'){const d=await dump(url,'phone');const f=path.join(base,'tests/fixtures/island-chunks-chrome.json');fs.mkdirSync(path.dirname(f),{recursive:true});
  const probe=await mathProbe();
  fs.writeFileSync(f,JSON.stringify({made:new Date().toISOString().slice(0,10),source:'Chrome phone profile ('+probe.ua+'), /play?prebuilt=0&geofree=0; regenerate: node scripts/pbexact-dump.cjs --fixture <baseUrl of a production build>',
   look:'comic',math:probe.rows,chunks:compact(d)}));console.log(`fixture: ${d.length} chunks, ${probe.rows.length} math probes -> ${f}`);return;}
 if(mode==='--compare'){const node=nodeDigest();const profiles=arg('profiles','phone,desktop').split(',');if(args.includes('--webkit'))profiles.push('iphone');let total=0;const got={};
  for(const pr of profiles){got[pr]=await dump(url,pr);total+=report(`${look} ${pr==='iphone'?'WebKit iPhone 13':'Chrome '+pr} vs bake`,got[pr],node);}
  if(got.iphone&&got.phone)report(`${look} WebKit vs Chrome phone`,got.iphone,got.phone);
  const outDir=arg('save');if(outDir){fs.mkdirSync(outDir,{recursive:true});fs.writeFileSync(path.join(outDir,`node-${look}.json`),JSON.stringify(node));for(const k in got)fs.writeFileSync(path.join(outDir,`${k}-${look}.json`),JSON.stringify(got[k]));}
  process.exitCode=total?1:0;return;}
 throw new Error('unknown mode '+mode);
})().catch(e=>{console.error(e);process.exit(2);});
