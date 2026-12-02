// fastload-1 timing harness (untracked helper style, like _run.cjs).
// usage: node scripts/dev/_fl.cjs <chrome|webkit> <url> <dwellS> <out.json> [afterS=30]
// New-player title flow: load, sit on the title for <dwellS> s, then Start -> Get my code -> I saved it -> Play at robot speed.
// Prints Play tap -> frame 0 / interactive (controllable) / fl:all (everything deferred arrived), long frames in the first 30 s after
// interactive, WebKit WebContent footprint (max on the title, max overall).
const pw=require('/Users/khoado/Desktop/Warp Claude Projects/futbol-island/.claude/worktrees/comicrail-wt/node_modules/playwright');
const {execFile,execSync}=require('child_process');const fs=require('fs');
const [mode,url,dwellS='0',out='/tmp/fl1/out.json',afterS='30']=process.argv.slice(2);
function wcPid(){let wc=null;for(const l of execSync('ps -axo pid,comm').toString().split('\n')){if(l.includes('ms-playwright')&&l.includes('WebKit.WebContent'))wc=Math.max(wc||0,+l.trim().split(/\s+/)[0]);}return wc;}
const fp=pid=>new Promise(r=>execFile('footprint',['-p',String(pid)],{maxBuffer:1e7},(e,so)=>{const m=(so||'').match(/Footprint:\s*([\d.]+)\s*(KB|MB|GB)/);r(m?+m[1]*({KB:1/1024,MB:1,GB:1024}[m[2]]):null);}));
(async()=>{
 const b=mode==='webkit'?await pw.webkit.launch():await pw.chromium.launch({channel:'chrome',args:['--mute-audio']});
 const desk=process.env.FL_DESK==='1';const ctx=await b.newContext(desk?{viewport:{width:1440,height:900}}:{...pw.devices['iPhone 13']});const p=await ctx.newPage();
 if(mode==='chrome'&&!desk){const c=await ctx.newCDPSession(p);await c.send('Emulation.setCPUThrottlingRate',{rate:4});await c.send('Network.enable');await c.send('Network.emulateNetworkConditions',{offline:false,latency:60,downloadThroughput:9e6/8,uploadThroughput:1.5e6/8});}
 const errors=[];p.on('pageerror',e=>errors.push(String(e).slice(0,200)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200));});
 const samples=[];let stop=false,pid=null;
 const sampler=(async()=>{while(!stop){if(mode==='webkit'){pid??=wcPid();if(pid){const v=await fp(pid);if(v)samples.push([Date.now(),Math.round(v)]);}}await new Promise(r=>setTimeout(r,300));}})();
 const t0=Date.now();
 await p.goto(url,{waitUntil:'load',timeout:90000});
 const st=p.locator('[data-title-start]').first();await st.waitFor({timeout:30000});
 // title frame rate while dwelling (rAF probe only during the dwell window; measures what the title itself draws)
 const dwell=+dwellS*1000;const titleAt=Date.now();
 if(dwell>0){await p.evaluate(ms=>{window.__flTitle=[];let last=performance.now();const end=last+ms;const f=t=>{window.__flTitle.push(t-last);last=t;if(t<end)requestAnimationFrame(f);};requestAnimationFrame(f);},dwell);await p.waitForTimeout(dwell);}
 const titleFrames=dwell>0?await p.evaluate(()=>window.__flTitle||[]):[];
 await st.click({timeout:8000}).catch(()=>{});
 let tap=0;
 for(let i=0;i<400&&!tap;i++){await p.waitForTimeout(250);
  const c=p.getByRole('button',{name:/Get my code|I saved it|I.ve saved|^Play$/i}).first();if(await c.count()){const name=(await c.textContent().catch(()=>''))||'';const isPlay=/play/i.test(name);await c.click({timeout:4000}).then(()=>{if(isPlay)tap=Date.now();}).catch(()=>{});}}
 // long frames from the tap on (rAF intervals)
 await p.evaluate(()=>{window.__flF=[];let last=performance.now();const f=t=>{window.__flF.push([t,t-last]);last=t;requestAnimationFrame(f);};requestAnimationFrame(f);}).catch(()=>{});
 let interAt=0;
 for(let i=0;i<300;i++){await p.waitForTimeout(250);const bc=await p.evaluate(()=>localStorage.getItem('fi2-load-beacon-v1')).catch(()=>null);if(bc&&/game:interactive/.test(bc)){interAt=Date.now();break;}
  if(!(await p.locator('[data-job-wallet]').count())){const c=p.getByRole('button',{name:/^Play$/i}).first();if(await c.count())await c.click({timeout:2000}).catch(()=>{});}}
 await p.waitForTimeout(+afterS*1000);
 const bc=await p.evaluate(()=>localStorage.getItem('fi2-load-beacon-v1')).catch(()=>null);
 const frames=await p.evaluate(()=>{const n=performance.now();return (window.__flF||[]).map(([t,d])=>[Math.round(n-t),Math.round(d)]);}).catch(()=>[]);
 stop=true;await sampler;await b.close();
 const r=bc?JSON.parse(bc):{t0:0,steps:[]};
 const playStep=r.steps.find(x=>x[0]==='play');const tapAt=playStep?r.t0+playStep[1]:tap;/* fastload-2: the Play beacon is the tap (autoStart) */const rel=t=>+((t-tapAt)/1000).toFixed(2);const pick=re=>{const s=r.steps.find(x=>re.test(x[0]));return s?rel(r.t0+s[1]):null;};
 const ex=x=>x.length?Math.max(...x.map(s=>s[1])):null;
 const nowWall=Date.now();
 // frames within 30 s after interactive
 const f30=frames.filter(([ago])=>{const at=nowWall-ago;return interAt&&at>=interAt&&at<=interAt+30000;}).map(f=>f[1]);
 const long=(ms)=>f30.filter(d=>d>ms).length;
 const titleLong=titleFrames.filter(d=>d>50).length;
 const res={mode,url,dwell:+dwellS,tapAfterLoad:+((tap-t0)/1000).toFixed(1),frame0:pick(/frame0/),interactive:pick(/^game:interactive/),all:pick(/^fl:all/),
  ready:pick(/^pb:ready/),warmReady:pick(/^warm:ready/),f30:{n:f30.length,gt50:long(50),gt100:long(100),max:f30.length?Math.max(...f30):null},
  title:{n:titleFrames.length,gt50:titleLong,max:titleFrames.length?Math.round(Math.max(...titleFrames)):null},
  wcTitleMax:ex(samples.filter(s=>s[0]<tap)),wcMax:ex(samples),wcEnd:samples.length?samples[samples.length-1][1]:null,errors:errors.slice(0,5)};
 fs.writeFileSync(out,JSON.stringify({...res,t0:r.t0,tap,steps:r.steps,samples}));
 console.log(JSON.stringify(res));
})().catch(e=>{console.error(e);process.exit(1);});
