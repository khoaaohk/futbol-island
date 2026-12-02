// fastload-2 fl_fill sampler (untracked-helper style, like _fl.cjs).
// usage: node scripts/dev/_fill.cjs <chrome|webkit> <url> <out.json> [visits=2] [shotsDir] [dwellS=0] [desktop]
// New-player title flow, then for each visit: Play tap -> sample the Play water's level ([data-level]) every 250 ms until frame 0.
// Visit 1 = first visit (built-in stage times), visit 2 = same browser profile (learned stage times). Chrome: 4x CPU + Fast-4G-ish network.
// Prints per visit: tap -> frame 0, time at >= 99 % before frame 0, longest stall (< 0.1 % rise), max |level - elapsed fraction|.
const pw=require('/Users/khoado/Desktop/Warp Claude Projects/futbol-island/.claude/worktrees/comicrail-wt/node_modules/playwright');
const fs=require('fs');
const [mode,url,out='/tmp/fl2/fill.json',visits='2',shots='',dwellS='0',desk='']=process.argv.slice(2);
(async()=>{
 const b=mode==='webkit'?await pw.webkit.launch():await pw.chromium.launch({channel:'chrome',args:['--mute-audio']});
 const ctx=await b.newContext(desk?{viewport:{width:1440,height:900}}:{...pw.devices['iPhone 13']});
 const res=[];
 for(let v=1;v<=+visits;v++){
  const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(String(e).slice(0,160)));
  if(mode==='chrome'&&!desk){const c=await ctx.newCDPSession(p);await c.send('Emulation.setCPUThrottlingRate',{rate:4});await c.send('Network.enable');
   await c.send('Network.emulateNetworkConditions',{offline:false,latency:60,downloadThroughput:9e6/8,uploadThroughput:1.5e6/8});}
  await p.goto(url,{waitUntil:'load',timeout:120000});
  await p.waitForTimeout(+dwellS*1000+300);
  const st=p.locator('[data-title-start]').first();if(await st.count())await st.click({timeout:8000}).catch(()=>{});
  let tap=0;
  for(let i=0;i<400&&!tap;i++){await p.waitForTimeout(150);
   const c=p.getByRole('button',{name:/Get my code|I saved it|I.ve saved|^Play$/i}).first();
   if(await c.count()){const name=(await c.textContent().catch(()=>''))||'';const isPlay=/play/i.test(name);await c.click({timeout:4000}).then(()=>{if(isPlay)tap=Date.now();}).catch(()=>{});}}
  const samples=[];const shot={};let f0=0;
  for(let i=0;i<480;i++){
   const r=await p.evaluate(()=>{const e=document.querySelector('[data-level]');const bc=localStorage.getItem('fi2-load-beacon-v1');let f0=false;try{const r=JSON.parse(bc);const i=r.steps.findIndex(x=>x[0]==='play');f0=i>=0&&r.steps.slice(i).some(x=>x[0]==='town:frame0-end');}catch{}return {l:e?+e.dataset.level:null,f0};}).catch(()=>({l:null,f0:false}));
   const t=Date.now()-tap;samples.push([t,r.l]);
   if(shots&&r.l!=null)for(const k of [25,50,75,99])if(!shot[k]&&r.l*100>=k){shot[k]=t;fs.mkdirSync(shots,{recursive:true});await p.screenshot({path:`${shots}/${mode}-${url.includes('prebuilt=1')?'prebuilt':'device'}-v${v}-${k}.png`,scale:'css'}).catch(()=>{});}
   if(r.f0){f0=t;break;}
   await p.waitForTimeout(Math.max(0,250-((Date.now()-tap)-t)));}
  const bc=await p.evaluate(()=>localStorage.getItem('fi2-load-beacon-v1')).catch(()=>null);
  let f0b=null;try{const r=JSON.parse(bc);const pi=r.steps.findIndex(x=>x[0]==='play');const pl=r.steps[pi];const s=pi>=0?r.steps.slice(pi).find(x=>x[0]==='town:frame0-end'):null;if(s&&pl)f0b=s[1]-pl[1];}catch{}
  const F=f0b??f0;let gap=0;for(let i=1;i<samples.length;i++)gap=Math.max(gap,samples[i][0]-samples[i-1][0]);const pre=samples.filter(s=>s[1]!=null&&s[0]<F);
  let at99=0,stall=0,run=0,maxDev=0;
  for(let i=1;i<pre.length;i++){const dt=pre[i][0]-pre[i-1][0];if(pre[i][1]>=.99)at99+=dt;if(pre[i][1]-pre[i-1][1]<.001)run+=dt;else run=0;stall=Math.max(stall,run);}
  for(const [t,l] of pre)maxDev=Math.max(maxDev,Math.abs(l-t/F));
  const r={visit:v,frame0:+(F/1000).toFixed(2),at99:at99/1000,stall:stall/1000,lin:+maxDev.toFixed(3),maxGap:gap/1000,n:pre.length,first:pre[0]?.[1],last:pre[pre.length-1]?.[1],errors:errors.slice(0,3)};
  res.push({...r,samples});console.log(JSON.stringify(r));
  await p.waitForTimeout(1500);await p.close();
 }
 await b.close();fs.writeFileSync(out,JSON.stringify(res));
})().catch(e=>{console.error(e);process.exit(1);});
