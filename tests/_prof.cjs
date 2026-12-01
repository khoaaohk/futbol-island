// usage: node tests/_prof.cjs <url> <out-prefix>  (Chrome, iPhone 13, 4x CPU, CPU profile from Play tap to frame 0; untracked helper)
const pw=require('/Users/khoado/Desktop/Warp Claude Projects/futbol-island/.claude/worktrees/comicrail-wt/node_modules/playwright');
const fs=require('fs'),http=require('http'),https=require('https');
const [url,out]=process.argv.slice(2);
(async()=>{
 const b=await pw.chromium.launch({channel:'chrome',args:['--mute-audio']});
 const ctx=await b.newContext({...pw.devices['iPhone 13']});const p=await ctx.newPage();
 const c=await ctx.newCDPSession(p);await c.send('Emulation.setCPUThrottlingRate',{rate:4});
 await c.send('Profiler.enable');await c.send('Profiler.setSamplingInterval',{interval:500});
 await p.goto(url,{waitUntil:'domcontentloaded',timeout:90000});await p.waitForTimeout(4000);
 const st=p.locator('[data-title-start]').first();if(await st.count())await st.click({timeout:8000}).catch(()=>{});
 let tap=0,profT0=0;
 for(let i=0;i<150;i++){await p.waitForTimeout(1500);if(await p.locator('[data-job-wallet]').count())break;
  const bt=p.getByRole('button',{name:/Get my code|I saved it|I.ve saved|^Play$/i}).first();if(await bt.count()){const name=(await bt.textContent().catch(()=>''))||'';
   if(/play/i.test(name)&&!tap){await c.send('Profiler.start');profT0=await p.evaluate(()=>Date.now());tap=Date.now();}await bt.click({timeout:4000}).catch(()=>{});}}
 for(let i=0;i<60;i++){const bc=await p.evaluate(()=>localStorage.getItem('fi2-load-beacon-v1')).catch(()=>null);if(bc&&/frame0/.test(bc))break;await p.waitForTimeout(1000);}
 const {profile}=await c.send('Profiler.stop');
 const bc=JSON.parse(await p.evaluate(()=>localStorage.getItem('fi2-load-beacon-v1')));
 // fetch scripts for snippets
 const urls=new Set(profile.nodes.map(n=>n.callFrame.url).filter(u=>/_next\/static/.test(u)));const src={};
 for(const u of urls)src[u]=await p.evaluate(async u=>(await fetch(u)).text(),u).catch(()=>'');
 await b.close();
 // epoch time of each sample
 const byId=new Map(profile.nodes.map(n=>[n.id,n]));let t=profile.startTime;const ts=[];for(const d of profile.timeDeltas){t+=d;ts.push(t);}
 const ep=us=>profT0+(us-profile.startTime)/1000;
 const marks=bc.steps.filter(s=>/^(w:|pb:ready|pb:keys|warm:|links:|town:|frame0|tan-full|shore:|free:backdrop|ground:begin)/.test(s[0])).map(s=>[s[0],bc.t0+s[1]]);
 const win=e=>{let k=-1;for(let i=0;i<marks.length;i++)if(marks[i][1]<=e)k=i;return k<0?'pre':marks[k][0];};
 const agg={};const key=n=>{const f=n.callFrame;const s=src[f.url];let snip='';if(s){const lines=s.split('\n');const L=lines[f.lineNumber]||'';snip=L.slice(Math.max(0,f.columnNumber-20),f.columnNumber+70).replace(/\s+/g,' ');}
  return (f.functionName||'(anon)')+' '+(f.url.split('/').pop()||f.url).slice(0,30)+':'+f.lineNumber+':'+f.columnNumber+' | '+snip;};
 const tot={};const dt=profile.timeDeltas;
 for(let i=0;i<profile.samples.length;i++){const n=byId.get(profile.samples[i]);const w=win(ep(ts[i]));const ms=(dt[i+1]||0)/1000;const k=key(n);
  (agg[w]??={})[k]=(agg[w][k]||0)+ms;tot[w]=(tot[w]||0)+ms;}
 // inclusive per window (INCL=1): every distinct frame on the sample's stack
 const parent=new Map();for(const n of profile.nodes)for(const c of n.children||[])parent.set(c,n.id);const inc={};
 if(process.env.INCL)for(let i=0;i<profile.samples.length;i++){const w=win(ep(ts[i]));const ms=(dt[i+1]||0)/1000;const seen=new Set();let id=profile.samples[i];while(id){const k=key(byId.get(id));if(!seen.has(k)){seen.add(k);((inc[w]??={})[k]=(inc[w][k]||0)+ms);}id=parent.get(id);}}
 const lines=[];
 for(const w of Object.keys(inc)){lines.push(`## INCL ${w}`);for(const [k,v] of Object.entries(inc[w]).sort((a,b)=>b[1]-a[1]).slice(0,40))lines.push(`  ${v.toFixed(0).padStart(6)} ${k.slice(0,190)}`);}for(const [w] of [['pre'],...marks]){if(!agg[w])continue;lines.push(`== ${w} ${(tot[w]/1000).toFixed(2)}s`);delete tot[w+'#'];
  for(const [k,v] of Object.entries(agg[w]).sort((a,b)=>b[1]-a[1]).slice(0,12))lines.push(`  ${v.toFixed(0).padStart(6)} ${k}`);agg[w]=null;}
 const rel=e=>((e-tap)/1000).toFixed(1);lines.unshift(marks.map(m=>m[0]+'@'+rel(m[1])).join(' '));
 fs.writeFileSync(out+'.txt',lines.join('\n'));console.log('frame0 at',rel(marks.find(m=>/frame0/.test(m[0]))?.[1]||0));
})().catch(e=>{console.error(e);process.exit(1);});
