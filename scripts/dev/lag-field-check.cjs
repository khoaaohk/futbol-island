#!/usr/bin/env node
// Lag field browser check (Dec 2 2026): one Chrome desktop run that plays ~25 s with ?fps=1, screenshots the readout, hides the tab
// and captures the beat's fs: counters (the request still reaches the LOCAL server, which must run with ANALYTICS_LOCAL_FILE so nothing
// reaches the production store); one WebKit iPhone run with ?fps=1 (screenshot + readout text); then /admin's Smoothness table.
// usage: node scripts/dev/lag-field-check.cjs http://localhost:9971 <outDir> [adminPassword]
'use strict';
const path=require('path'),fs=require('fs');
const P=require(path.join(__dirname,'../../node_modules/playwright'));
const [base,out,pw]=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
const UA_CHROME='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function enter(p){
 const tap=async l=>{try{if(await l.count()&&await l.first().isVisible()){await l.first().click({timeout:1500});}}catch{}};
 const t=Date.now();
 while(Date.now()-t<180000){
  if(await p.locator('[data-job-wallet]').count().catch(()=>0))return true;
  await tap(p.locator('[data-title-start]'));await tap(p.getByRole('button',{name:'Get my code'}));await tap(p.getByRole('button',{name:'I saved it'}));
  await tap(p.getByRole('button',{name:/^Play(?!\s*with)/}));await sleep(500);
 }
 return false;
}
async function walk(p,ms){const keys=['w','d','s','a'];const t=Date.now();let i=0;while(Date.now()-t<ms){const k=keys[i++%4];await p.keyboard.down(k);await sleep(1500);await p.keyboard.up(k);}}
const readout=p=>p.locator('[data-fps-readout]').innerText({timeout:15000}).catch(()=>null);
(async()=>{
 const res={};
 // 1) Chrome desktop: the report
 {const b=await P.chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=metal','--ignore-gpu-blocklist']});
  try{const ctx=await b.newContext({viewport:{width:1440,height:900},userAgent:UA_CHROME});
   await ctx.addInitScript(()=>{Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false});try{localStorage.setItem('fi2-welcome-v1','completed');}catch{}});
   const p=await ctx.newPage(),beats=[];
   p.on('request',r=>{if(r.url().endsWith('/api/visit')&&r.method()==='POST'){try{beats.push(JSON.parse(r.postData()||'{}'));}catch{}}});
   await p.goto(base+'/play?fps=1',{waitUntil:'domcontentloaded',timeout:120000});
   res.desktopEntered=await enter(p);await walk(p,20000);await sleep(3000);
   res.desktopReadout=await readout(p);await p.screenshot({path:path.join(out,'desktop-fps.png')});
   await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
   await sleep(2500);
   const withFs=beats.filter(x=>x.k&&Object.keys(x.k).some(k=>k.startsWith('fs:')));
   res.beats=beats.length;res.reportBeat=withFs[withFs.length-1]||null;
   await ctx.close();
  }finally{await b.close();}}
 // 2) WebKit iPhone 15: the readout on a phone-sized page
 {const b=await P.webkit.launch({headless:true});
  try{const d={...P.devices['iPhone 15']};delete d.defaultBrowserType;const ctx=await b.newContext(d);
   await ctx.addInitScript(()=>{try{localStorage.setItem('fi-staff','1');localStorage.setItem('fi2-welcome-v1','completed');}catch{}});
   const p=await ctx.newPage();await p.goto(base+'/play?fps=1',{waitUntil:'domcontentloaded',timeout:120000});
   res.phoneEntered=await enter(p);await sleep(12000);res.phoneReadout=await readout(p);
   await p.screenshot({path:path.join(out,'iphone15-fps.png')});await ctx.close();
  }finally{await b.close();}}
 // 3) /admin: the Smoothness table from the local store
 if(pw){const b=await P.chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  try{const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();
   await p.goto(base+'/admin',{waitUntil:'domcontentloaded'});
   await p.locator('#admin-password').fill(pw);await p.click('button[type=submit]');await sleep(5000);
   await p.locator('[data-tab="live"]').click();await p.waitForSelector('[data-smoothness]',{timeout:60000}).catch(()=>{});
   res.admin=await p.locator('[data-smoothness]').innerText().catch(()=>null);
   res.adminRows=await p.locator('[data-smooth-row]').count();await ctx.close();
  }finally{await b.close();}}
 console.log(JSON.stringify(res,null,1));
})().catch(e=>{console.error(e);process.exit(1);});
