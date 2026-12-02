// fastload-2 first-seconds drive (untracked helper). node scripts/dev/_drive0.cjs <chrome|webkit> <url> <shotDir> [dwellS=6]
// New-player title flow, Play; the moment frame 0 is drawn: walk at once (ArrowUp 2.5 s), Enter / E near whoever is closest (talk),
// turn 360 (ArrowLeft, 4 shots), open the map (M). Console / page errors listed; screenshots (JPEG) for the pop-in check.
const pw=require('/Users/khoado/Desktop/Warp Claude Projects/futbol-island/.claude/worktrees/comicrail-wt/node_modules/playwright');const fs=require('fs');
const [eng,url,dir,dwellS='6']=process.argv.slice(2);
(async()=>{fs.mkdirSync(dir,{recursive:true});
 const b=eng==='webkit'?await pw.webkit.launch():await pw.chromium.launch({channel:'chrome',args:['--mute-audio']});
 const ctx=await b.newContext({...pw.devices['iPhone 13']});const p=await ctx.newPage();const errors=[];
 p.on('pageerror',e=>errors.push('page: '+String(e).slice(0,200)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200));});
 await p.goto(url,{waitUntil:'load',timeout:90000});await p.waitForTimeout(+dwellS*1000);
 await p.locator('[data-title-start]').first().click({timeout:20000}).catch(()=>{});
 for(let i=0;i<200;i++){await p.waitForTimeout(150);const c=p.getByRole('button',{name:/Get my code|I saved it|I.ve saved|^Play$/i}).first();if(await c.count())await c.click({timeout:3000}).catch(()=>{});
  const f0=await p.evaluate(()=>{try{const r=JSON.parse(localStorage.getItem('fi2-load-beacon-v1'));const i=r.steps.findIndex(x=>x[0]==='play');return i>=0&&r.steps.slice(i).some(x=>x[0]==='town:frame0-end');}catch{return false;}}).catch(()=>false);if(f0)break;}
 const shot=n=>p.screenshot({path:`${dir}/${eng}-${n}.jpg`,type:'jpeg',quality:55}).catch(()=>{});
 await p.waitForTimeout(500);await shot('1-frame0');
 await p.keyboard.down('ArrowUp');await p.waitForTimeout(2500);await p.keyboard.up('ArrowUp');await shot('2-walked');
 for(const k of ['e','Enter'])await p.keyboard.press(k).catch(()=>{});await p.waitForTimeout(1200);await shot('3-talk');await p.keyboard.press('Escape');await p.waitForTimeout(500);
 for(let q=0;q<4;q++){await p.keyboard.down('ArrowLeft');await p.waitForTimeout(900);await p.keyboard.up('ArrowLeft');await p.waitForTimeout(250);await shot('4-turn'+q);}
 await p.keyboard.press('m');await p.waitForTimeout(1500);await shot('5-map');await p.keyboard.press('Escape');await p.waitForTimeout(800);
 const beacon=await p.evaluate(()=>{try{return JSON.parse(localStorage.getItem('fi2-load-beacon-v1')).steps.map(s=>s[0]).filter(s=>/^(links:|fl:|shore|pb:fallback|game:interactive)/.test(s));}catch{return null;}});
 await b.close();console.log(JSON.stringify({eng,errors,beacon}));
})().catch(e=>{console.error(e);process.exit(1);});
