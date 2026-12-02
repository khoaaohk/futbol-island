// fastload-2 timing harness (untracked-helper style, like _fl.cjs / _fill.cjs; same new-player title flow and robot speed as _fl.cjs).
// usage: node scripts/dev/_fl2.cjs <chrome|webkit> <url> <dwellS> <out.json>
//   env: FL_PROFILE=iphone|pixel|desk (default iphone; desk = 1440x900, no throttle), FL_CPU=4 (chrome only, default 4 on phones),
//        FL_WARM=1 (warm cache: a first visit to the title in the same browser profile, until the pack prefetch is done or 25 s, then a fresh page)
// Prints: Play -> frame 0 / controllable (beacon 'play' -> town:frame0-end / game:interactive), longest main-thread block on the title
// (setTimeout-chain lag probe; Chrome also longtask), tap -> next frame for every title tap, Play -> pill pressed state painted,
// seconds the water is full before the island shows (fill level >= .999 -> fi2-island-cover-done), the fl:fast line, title warm state.
const pw=require('/Users/khoado/Desktop/Warp Claude Projects/futbol-island/.claude/worktrees/comicrail-wt/node_modules/playwright');
const fs=require('fs');
const [mode,url,dwellS='0',out='/tmp/fl2b/out.json']=process.argv.slice(2);
const prof=process.env.FL_PROFILE||'iphone',desk=prof==='desk',warm=process.env.FL_WARM==='1',cpu=+(process.env.FL_CPU||(desk?1:4));
const PROBE=`(()=>{if(window.__p2)return;const P=window.__p2={lag:0,lagAt:0,gaps:[],taps:[],long:0,full:0,cover:0,press:0,playMark:0,maxLevel:0,levelAtCover:null};let last=performance.now();
 const tick=()=>{const n=performance.now(),g=n-last-10;if(!P.playMark&&g>P.lag){P.lag=g;P.lagAt=n;}if(!P.playMark&&g>100)P.gaps.push([Math.round(performance.timeOrigin+n-g),Math.round(g)]);last=n;setTimeout(tick,10);};setTimeout(tick,10);
 try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!P.playMark&&e.duration>P.long)P.long=e.duration;}).observe({type:'longtask',buffered:true});}catch(e){}
 document.addEventListener('pointerdown',e=>{const ts=e.timeStamp;requestAnimationFrame(()=>{if(!P.playMark)P.taps.push(Math.round(performance.now()-ts));});},{capture:true,passive:true});
 const pm=()=>{const m=performance.getEntriesByName('fi:play');return m.length?m[0].startTime:0;};
 const mo=new MutationObserver(()=>{const b=document.querySelector('[data-title-scene][data-launch]');if(b&&!P.press){P.press=-1;P.mut=performance.now();requestAnimationFrame(()=>{P.pressFromMut=Math.round(performance.now()-P.mut);P.playMark=pm()||P.playMark;P.press=Math.round(performance.now()-(P.playMark||performance.now()));});}});
 const arm=()=>mo.observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['data-launch']});if(document.documentElement)arm();
 const f=()=>{if(!P.playMark){const m=pm();if(m){P.playMark=m;P.press=Math.round(performance.now()-m);}}const e=document.querySelector('[data-level]');if(e){const v=+e.dataset.level;if(v>P.maxLevel)P.maxLevel=v;if(!P.full&&v>=.999)P.full=performance.now();}if(!P.cover)requestAnimationFrame(f);};requestAnimationFrame(f);
 window.addEventListener('fi2-island-cover-done',()=>{P.cover=performance.now();P.levelAtCover=P.maxLevel;});})()`;
(async()=>{
 const b=mode==='webkit'?await pw.webkit.launch():await pw.chromium.launch({channel:'chrome',args:['--mute-audio']});
 const dev=desk?{viewport:{width:1440,height:900}}:{...pw.devices[prof==='pixel'?'Pixel 7':'iPhone 13']};
 if(mode==='webkit'&&prof==='pixel')throw new Error('pixel profile is chrome only');
 const ctx=await b.newContext(dev);
 const throttle=async p=>{if(mode!=='chrome'||desk)return;const c=await ctx.newCDPSession(p);if(cpu>1)await c.send('Emulation.setCPUThrottlingRate',{rate:cpu});await c.send('Network.enable');
  await c.send('Network.emulateNetworkConditions',{offline:false,latency:60,downloadThroughput:9e6/8,uploadThroughput:1.5e6/8});};
 if(warm){const p0=await ctx.newPage();await throttle(p0);await p0.goto(url,{waitUntil:'load',timeout:120000});
  for(let i=0;i<100;i++){await p0.waitForTimeout(250);const d=await p0.evaluate(()=>performance.getEntriesByType('mark').some(m=>/^fi:pb:prefetch-(done|fail|skip|cancel)/.test(m.name))).catch(()=>false);if(d&&i>20)break;}
  await p0.close();}
 const p=await ctx.newPage();await throttle(p);
 const errors=[];p.on('pageerror',e=>errors.push(String(e).slice(0,200)));
 await p.addInitScript(PROBE);
 const t0=Date.now();
 await p.goto(url,{waitUntil:'load',timeout:120000});
 const st=p.locator('[data-title-start]').first();await st.waitFor({timeout:30000});
 if(+dwellS>0)await p.waitForTimeout(+dwellS*1000);
 await st.click({timeout:8000}).catch(()=>{});
 let tap=0;
 for(let i=0;i<400&&!tap;i++){await p.waitForTimeout(250);
  const c=p.getByRole('button',{name:/Get my code|I saved it|I.ve saved|^Play$/i}).first();if(await c.count()){const name=(await c.textContent().catch(()=>''))||'';const isPlay=/play/i.test(name);await c.click({timeout:4000}).then(()=>{if(isPlay)tap=Date.now();}).catch(()=>{});}}
 for(let i=0;i<400;i++){await p.waitForTimeout(250);const bc=await p.evaluate(()=>localStorage.getItem('fi2-load-beacon-v1')).catch(()=>null);if(bc&&/game:interactive/.test(bc))break;
  if(!(await p.locator('[data-job-wallet]').count())){const c=p.getByRole('button',{name:/^Play$/i}).first();if(await c.count())await c.click({timeout:2000}).catch(()=>{});}}
 await p.waitForTimeout(1500);
 const bc=await p.evaluate(()=>localStorage.getItem('fi2-load-beacon-v1')).catch(()=>null);
 const P=await p.evaluate(()=>({...window.__p2,marks:performance.getEntriesByType('mark').filter(m=>/play|launch/.test(m.name)).map(m=>m.name+'@'+Math.round(m.startTime))})).catch(()=>null);
 await b.close();
 const r=bc?JSON.parse(bc):{t0:0,steps:[]};
 const pi=r.steps.findIndex(x=>x[0]==='play'),pl=r.steps[pi];const after=pi>=0?r.steps.slice(pi):[];
 const rel=re=>{const s=after.find(x=>re.test(x[0]));return s&&pl?+((s[1]-pl[1])/1000).toFixed(2):null;};
 const pre=re=>r.steps.slice(0,Math.max(0,pi)).some(x=>re.test(x[0]));
 const res={mode,prof,warm,cpu,url,dwell:+dwellS,frame0:rel(/^town:frame0-end/),ctl:rel(/^game:interactive/),
  titleWarm:pre(/^warm:ready/)?'ready':pre(/^warm:start/)?'started':'none',parked:pre(/^warm:parked/),
  titleLagMax:P?Math.round(P.lag):null,titleLongTask:P?Math.round(P.long)||null:null,tapsMax:P&&P.taps.length?Math.max(...P.taps):null,taps:P?P.taps:null,
  press:P?P.press:null,pressFromMut:P?P.pressFromMut:null,marks:P?P.marks:null,fullBeforeIsland:P&&P.cover?(P.full?+(Math.max(0,P.cover-P.full)/1000).toFixed(2):0):null,levelAtCover:P?P.levelAtCover:null,
  bigGaps:P?P.gaps.map(([at,g])=>[+((at-r.t0)/1000).toFixed(2),g,(r.steps.filter(x=>x[1]<=at-r.t0).pop()||['?'])[0]]).sort((a,b)=>b[1]-a[1]).slice(0,6):null,
  fl:(r.steps.find(x=>/^fl:fast/.test(x[0]))||[null])[0],fb:(after.find(x=>/^pb:fallback|^pb:choose device/.test(x[0]))||[null])[0],errors:errors.slice(0,3)};
 fs.writeFileSync(out,JSON.stringify({...res,steps:r.steps}));
 console.log(JSON.stringify(res));
})().catch(e=>{console.error(e);process.exit(1);});
