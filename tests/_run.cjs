// usage: node run.cjs <chrome|webkit> <url> <outfile.json> [waitAfterWalletS=20]
const pw=require('/Users/khoado/Desktop/Warp Claude Projects/futbol-island/.claude/worktrees/comicrail-wt/node_modules/playwright');
const {execFile,execSync}=require('child_process');const fs=require('fs');
const [mode,url,out,waitS='20']=process.argv.slice(2);
function wcPid(){let wc=null;for(const l of execSync('ps -axo pid,comm').toString().split('\n')){if(l.includes('ms-playwright')&&l.includes('WebKit.WebContent'))wc=Math.max(wc||0,+l.trim().split(/\s+/)[0]);}return wc;}
const fp=pid=>new Promise(r=>execFile('footprint',['-p',String(pid)],{maxBuffer:1e7},(e,so)=>{const m=(so||'').match(/Footprint:\s*([\d.]+)\s*(KB|MB|GB)/);r(m?+m[1]*({KB:1/1024,MB:1,GB:1024}[m[2]]):null);}));
(async()=>{
 const b=mode==='webkit'?await pw.webkit.launch():await pw.chromium.launch({channel:'chrome',args:['--mute-audio']});
 const ctx=await b.newContext({...pw.devices['iPhone 13'],...(mode==='chrome'?{}:{})});const p=await ctx.newPage();
 if(mode==='chrome'){const c=await ctx.newCDPSession(p);await c.send('Emulation.setCPUThrottlingRate',{rate:4});}
 const samples=[];let stop=false,pid=null;
 const sampler=(async()=>{while(!stop){if(mode==='webkit'){pid??=wcPid();if(pid){const v=await fp(pid);if(v)samples.push([Date.now(),Math.round(v)]);}}await new Promise(r=>setTimeout(r,250));}})();
 await p.goto(url,{waitUntil:'domcontentloaded',timeout:90000});await p.waitForTimeout(4000);
 const st=p.locator('[data-title-start]').first();if(await st.count())await st.click({timeout:8000}).catch(()=>{});
 let tap=0;
 for(let i=0;i<150;i++){await p.waitForTimeout(1500);if(await p.locator('[data-job-wallet]').count())break;
  const c=p.getByRole('button',{name:/Get my code|I saved it|I.ve saved|^Play$/i}).first();if(await c.count()){const name=(await c.textContent().catch(()=>''))||'';if(/play/i.test(name)&&!tap)tap=Date.now();await c.click({timeout:4000}).catch(()=>{});}}
 const walletAt=Date.now();await p.waitForTimeout(+waitS*1000);
 const bc=await p.evaluate(()=>localStorage.getItem('fi2-load-beacon-v1')).catch(()=>null);
 stop=true;await sampler;await b.close();
 const r=bc?JSON.parse(bc):{t0:0,steps:[]};
 fs.writeFileSync(out,JSON.stringify({url,tap,walletAt,t0:r.t0,steps:r.steps,samples}));
 const rel=t=>((t-tap)/1000).toFixed(1);const pick=re=>{const s=r.steps.find(x=>re.test(x[0]));return s?rel(r.t0+s[1]):'-';};
 const ex=x=>x.length?Math.max(...x.map(s=>s[1])):null;
 console.log(JSON.stringify({tapToWallet:rel(walletAt),data:pick(/^pb:data$/),pack0:pick(/^pb:pack 0/),ready:pick(/^pb:ready/),frame0:pick(/frame0/),wcMax:ex(samples),wcEnd:samples.length?samples[samples.length-1][1]:null}));
})().catch(e=>{console.error(e);process.exit(1);});
