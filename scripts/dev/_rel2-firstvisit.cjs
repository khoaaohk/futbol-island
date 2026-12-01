// release-2 first-visit timing (FIRST-VISIT-BYTES-DEC1 finding A): Chrome iPhone 13, 4x CPU, empty cache, throttled network, Play
// tapped as soon as the title allows (worst case). Prints Play -> first frame and the pack bytes fetched before the first frame.
// node scripts/dev/_rel2-firstvisit.cjs <baseUrl> <query> <fast4g|slow4g> [runs]
const path=require('path');const pw=require(path.resolve(__dirname,'../../node_modules/playwright'));
const [base,query,net,runs='1']=process.argv.slice(2);
const NET={fast4g:{latency:60,downloadThroughput:9e6/8,uploadThroughput:1.5e6/8},slow4g:{latency:150,downloadThroughput:1.6e6/8,uploadThroughput:7.5e5/8}}[net];
(async()=>{const b=await pw.chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=metal','--ignore-gpu-blocklist']});
 try{for(let k=0;k<+runs;k++){const ctx=await b.newContext({...pw.devices['iPhone 13']});const p=await ctx.newPage();const c=await ctx.newCDPSession(p);
  await c.send('Network.enable');await c.send('Network.emulateNetworkConditions',{offline:false,...NET});await c.send('Emulation.setCPUThrottlingRate',{rate:4});
  const errs=[];p.on('pageerror',e=>errs.push(String(e.message).slice(0,120)));
  await p.goto(`${base}/play${query?'?'+query:''}`,{waitUntil:'domcontentloaded',timeout:300000});
  await p.waitForSelector('[data-title-start]',{timeout:300000});
  // hydration-safe flow: keep tapping whatever step is showing; Play time = the first Play tap (the water fill starts)
  const tap=async(loc)=>{try{if(await loc.count()&&await loc.first().isVisible()){await loc.first().click({timeout:1500});return true;}}catch{}return false;};
  for(let i=0;i<200;i++){if(await p.evaluate(()=>performance.getEntriesByName('fi:town:frame0-end').length))break;
   await tap(p.locator('[data-title-start]'));await tap(p.getByRole('button',{name:'Get my code'}));await tap(p.getByRole('button',{name:'I saved it'}));
   const pl=p.getByRole('button',{name:/^Play/});if(await pl.count()&&await pl.first().isVisible().catch(()=>false)){await p.evaluate(()=>{if(!window.__playT)window.__playT=performance.now();});await tap(pl);}
   await p.waitForTimeout(1000);}
  await p.waitForTimeout(3000);
  const r=await p.evaluate(()=>{const f0=performance.getEntriesByName('fi:town:frame0-end')[0]?.startTime??NaN,t=window.__playT;
   const packs=performance.getEntriesByType('resource').filter(e=>/\/island\/.*\/packs\/p\d+-/.test(e.name));
   const before=packs.filter(e=>e.startTime<f0),js=performance.getEntriesByType('resource').filter(e=>/_next\/static\/chunks/.test(e.name)&&e.startTime>=t);
   let bc=[];try{bc=JSON.parse(localStorage.getItem('fi2-load-beacon-v1')).steps.map(s=>s[0]).filter(s=>/^pb:(choose|prefetch|bg|fallback|ready)/.test(s));}catch{}
   return {startToFrame0:+((f0-t)/1000).toFixed(1),packsBeforeFrame0:before.length,packBytesBeforeFrame0:before.reduce((a,e)=>a+(e.transferSize||e.encodedBodySize||0),0),packsTotal:packs.length,
    jsDoneAfterStart:js.length?+((Math.max(...js.map(e=>e.responseEnd))-t)/1000).toFixed(1):null,pb:bc};});
  console.log(JSON.stringify({query,net,run:k,...r,errs:errs.slice(0,3)}));await ctx.close();}}
 finally{await b.close();}})().catch(e=>{console.error(String(e).slice(0,400));process.exit(1);});
