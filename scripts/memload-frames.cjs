// MEMLOAD frame check (Nov 30 2026): same spots with the memory switches on (default) and all off (&mem=0), phone profile.
//   PORT=9381 node scripts/memload-frames.cjs <outDir>     -> <outDir>/{on,off}-{spawn,plaza,stadium,fishing}.png  (+ backdrop stats)
// Island-return start (seeded Math.random, fixed time of day); fishing = the south pier's view opened ([data-fish-enter], phase ready).
const {chromium}=require('/Users/khoado/Desktop/Warp Claude Projects/futbol-island/node_modules/playwright');
const fs=require('fs'),path=require('path');const OUT=process.argv[2]||'/tmp/memload-frames';fs.mkdirSync(OUT,{recursive:true});
const PORT=process.env.PORT||9381;setTimeout(()=>{console.error('timeout');process.exit(2);},900000);
const SPOTS={plaza:[70,6,Math.PI*.25],stadium:[-205,40,Math.PI]};
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=metal']});
 try{for(const tag of ['on','off']){
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message.slice(0,200)));
  await page.addInitScript(()=>{localStorage.setItem('fi2-welcome-v1','completed');localStorage.setItem('fi2-time-of-day','day');sessionStorage.setItem('fi2-arcade-departure-v1',JSON.stringify({version:1,x:217,z:211.4,yaw:0,ride:'walk',flightHeight:0}));
   let s=20261130;Math.random=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};});
  await page.goto(`http://localhost:${PORT}/play?from=arcade${tag==='off'&&!process.env.SAME?'&mem=0':''}`,{timeout:300000});
  await page.waitForFunction(()=>window.__fi2&&window.__fi2.renderer&&!document.querySelector('[data-island-return-loading]'),null,{timeout:300000});
  await page.waitForTimeout(6000);
  await page.screenshot({path:path.join(OUT,`${tag}-spawn.png`)});
  await page.waitForTimeout(8000);const bd0=await page.evaluate(()=>{const s=window.__fi2.scene,out={};s.traverse(o=>{if(o.name&&o.name.startsWith('fishing-backdrop-'))out[o.name]=o.geometry.index.array.length;});return out;});console.log(tag,'backdrop before fishing (index lengths)',JSON.stringify(bd0));
  await page.evaluate(()=>window.__fi2.teleport(217,211.4,0));await page.waitForFunction(()=>{const b=document.querySelector('[data-fish-enter]');return b&&!b.hidden;},null,{timeout:30000}).catch(()=>{});
  if(!(await page.locator('[data-fish-enter]').isVisible())){console.log(tag,'no fishing prompt: fishing view skipped');}else{
  await page.locator('[data-fish-enter]').tap({timeout:8000});
  await page.waitForFunction(()=>document.querySelector('[data-fishing-hud]')?.dataset.phase==='ready',null,{timeout:30000});
  await page.waitForTimeout(4000);await page.screenshot({path:path.join(OUT,`${tag}-fishing.png`)});
  const bd=await page.evaluate(()=>{const s=window.__fi2.scene,out={};s.traverse(o=>{if(o.name&&o.name.startsWith('fishing-backdrop-'))out[o.name]={index:o.geometry.index.array.length,verts:o.geometry.getAttribute('position').count};});return out;});
  console.log(tag,'backdrop in session',JSON.stringify(bd));}
  await page.keyboard.press('Escape').catch(()=>{});const leave=page.locator('[data-fish-leave]');if(await leave.count())await leave.first().tap().catch(()=>{});await page.waitForTimeout(1500);
  for(const [name,[x,z,yaw]] of Object.entries(SPOTS)){await page.evaluate(([x,z,y])=>window.__fi2.teleport(x,z,y),[x,z,yaw]);await page.waitForTimeout(4500);await page.screenshot({path:path.join(OUT,`${tag}-${name}.png`)});}
  console.log(tag,'errors',JSON.stringify(errors.slice(0,3)));
  await ctx.close();}}
 finally{await browser.close();}
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
