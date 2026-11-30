// Who reads or changes a freed geometry array (lib/graphics/geometryCopies.ts)? Dev server only (the warning is dev-only).
//   FUTBOL_BASE_URL=http://localhost:9335 node scripts/geofree-reads.cjs
// Phone context, comic look; frees everything uploaded at once (__fi2.freeGeometry), then does the activities and prints each distinct
// warning (attribute name + first stack line) with its count.
const {chromium}=require('playwright');
const BASE=process.env.FUTBOL_BASE_URL||'http://localhost:9335',Q=process.env.KM_QUERY||'look=comic';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const ctx=await browser.newContext({viewport:{width:393,height:852},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 await ctx.addInitScript(()=>{try{sessionStorage.setItem('fi2-in-game','1');localStorage.setItem('fi2-welcome-v1','completed');localStorage.setItem('fi2-save-deleted-v1','device-specs');
  sessionStorage.setItem('fi2-arcade-departure-v1',JSON.stringify({version:1,x:80,z:-40,yaw:0,ride:'walk',flightHeight:0}));}catch{}});
 const page=await ctx.newPage();const seen=new Map();let phase='load';
 page.on('console',m=>{const t=m.text();if(/geometryCopies|WebGLAttributes/.test(t)){const k=phase+' | '+t.slice(0,260);seen.set(k,(seen.get(k)||0)+1);}});
 try{
  await page.goto(`${BASE}/play?from=arcade&${Q}`,{timeout:300000,waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__fi2&&window.__fi2.freeGeometry&&!document.querySelector('[data-island-return-loading]'),null,{timeout:300000});
  await page.waitForTimeout(8000);phase='free';const n=await page.evaluate(()=>window.__fi2.freeGeometry());console.log('freed MB',Math.round(n/1048576));
  const step=async(name,fn,ms=5000)=>{phase=name;await fn().catch(e=>console.log(name,'failed',String(e).slice(0,80)));await page.waitForTimeout(ms);};
  await step('walk',async()=>{for(const [x,z] of [[0,0],[-60,40],[150,60],[220,-120],[500,-150]]){await page.evaluate(([x,z])=>window.__fi2.teleport(x,z,0),[x,z]);await page.keyboard.down('w');await page.waitForTimeout(1500);await page.keyboard.up('w');}});
  for(const id of ['plaza','beach','summit']){await step('vending-'+id,()=>page.evaluate(id=>window.__fi2.openVending(id),id));await step('vending-close',async()=>{for(let i=0;i<4;i++){await page.keyboard.press('Escape');await page.waitForTimeout(300);}},1500);}
  await step('fishing',()=>page.evaluate(()=>window.__fi2.openFishing('south-pier')),7000);await step('esc',async()=>{for(let i=0;i<4;i++){await page.keyboard.press('Escape');await page.waitForTimeout(300);}});
  await step('fly',async()=>{await page.evaluate(()=>window.__fi2.selectRide('jetpack'));await page.keyboard.down('w');await page.waitForTimeout(6000);await page.keyboard.up('w');await page.evaluate(()=>window.__fi2.selectRide('walk'));});
  await step('free-again',()=>page.evaluate(()=>window.__fi2.freeGeometry()));
  await step('night',()=>page.evaluate(()=>{const f=window.__fi2;if(f.clock&&f.clock.set)f.clock.set(1300);}),3000);
  const st=await page.evaluate(()=>window.__fi2.geoFree);console.log('stats',JSON.stringify(st));
 }catch(e){console.log('ERROR',String(e).slice(0,200));}
 for(const [k,v] of seen)console.log(v,'x',k);
 await browser.close();
})();
