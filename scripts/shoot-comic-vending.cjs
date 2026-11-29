/* Comic-look vending / gashapon screenshots (dev server only; not part of any test run). Usage:
   node scripts/shoot-comic-vending.cjs <outDir> [look=comic|off] [time=sunset] [w=1400] [h=820] [pages=1,3,5,8] [machine=clubgrounds] [spots=1] [tag=r1]
   Island spots first (teleport), then the named machine's close-up (dev hook __fi2.openVending), flipping to each asked page. */
const {chromium}=require('playwright'),fs=require('node:fs'),os=require('node:os');
const arg=Object.fromEntries(process.argv.slice(3).map(a=>a.split('=')));
const out=process.argv[2]||'/tmp/vendshots',look=arg.look||'comic',time=arg.time||'sunset',W=+(arg.w||1400),H=+(arg.h||820),pages=(arg.pages||'1,3,5,8').split(',').map(Number).filter(n=>n>0),machine=arg.machine||'clubgrounds';
const base=process.env.FUTBOL_BASE_URL||'http://localhost:9315/play';
const SPOTS={'konbini':[176,-104,3.14],'oldtown':[8,-44,3.14],'eleven':[96,120,3.14],'beach':[-56,96,2.4]};
const shell=(()=>{if(process.env.PW_CHROME)return process.env.PW_CHROME;const d=os.homedir()+'/Library/Caches/ms-playwright';try{for(const n of fs.readdirSync(d).filter(n=>n.startsWith('chromium_headless_shell-')).sort().reverse()){const f=`${d}/${n}/chrome-headless-shell-mac-arm64/chrome-headless-shell`;if(fs.existsSync(f))return f;}}catch{}return undefined;})();
(async()=>{const browser=await chromium.launch({headless:true,executablePath:shell,args:['--mute-audio','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
 try{const phone=W<500,ctx=await browser.newContext({viewport:{width:W,height:H},deviceScaleFactor:phone||arg.spots?2:1,hasTouch:phone,isMobile:phone});const p=await ctx.newPage();
  p.on('pageerror',e=>console.log('PAGEERROR',String(e).slice(0,300)));
  await p.addInitScript(()=>{localStorage.setItem('fi-staff','1');sessionStorage.setItem('fi2-in-game','1');localStorage.setItem('fi2-welcome-v1','completed');if(!localStorage.getItem('fi2-vending-v1'))localStorage.setItem('fi2-vending-v1',JSON.stringify({version:1,owned:[],spent:[],found:[]}));});
  const qs=`?${look==='comic'?'look=comic&':''}time=${time}&from=arcade`;await p.goto(base+qs,{timeout:600000,waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__fi2&&window.__fi2.openVending&&window.__fi2.renderer&&window.__fi2.world&&!document.querySelector('[data-island-return-loading]'),null,{timeout:600000});await p.waitForTimeout(6000);
  const tag=`${look}-${time}-${W}${arg.tag?'-'+arg.tag:''}`;
  const spots=await p.evaluate(()=>window.__fi2.vendingSpots());const at=id=>spots.find(m=>m.id===id);
  const stand=async(id,d=3)=>{const m=at(id);await p.evaluate(([x,z,yaw])=>window.__fi2.teleport(x,z,yaw),[m.x+Math.sin(m.yaw)*d,m.z+Math.cos(m.yaw)*d,m.yaw+Math.PI]);await p.waitForTimeout(4500);};
  if(arg.spots){console.log('machine triangles',JSON.stringify(Object.fromEntries(spots.map(m=>[m.id,m.triangles]))));
   for(const id of (arg.spots==='1'?'plaza,oldtown,eleven,beach,clubgrounds,pier':arg.spots).split(',')){await stand(id);await p.screenshot({path:`${out}/spot-${id}-${tag}.png`,clip:{x:W/2-330,y:H/2-300,width:660,height:480}});
    console.log(id,JSON.stringify(await p.evaluate(()=>{const i=window.__fi2.renderer.info.render;return {calls:i.calls,tris:i.triangles};})));}}
  if(pages.length){await stand(machine,2.2);await p.evaluate(id=>window.__fi2.openVending(id),machine);await p.waitForSelector('[data-vending-face]',{timeout:120000});await p.waitForTimeout(7000);
   let cur=1;for(const want of pages){while(cur<want){await p.locator('[data-vending-flip="next"]').click();cur++;await p.waitForTimeout(350);}await p.waitForTimeout(2200);await p.screenshot({path:`${out}/close-${machine}-p${want}-${tag}.png`});}
   console.log(JSON.stringify(await p.evaluate(()=>({look:document.querySelector('[data-vending-face]').getAttribute('data-look'),stats:window.__fiVendComic||null,face:document.querySelector('[data-vending-face]').getAttribute('data-vending-face')}))));}
 }finally{await browser.close();}})().catch(e=>{console.error(String(e).slice(0,600));process.exit(1);});
