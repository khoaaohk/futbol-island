// Pictures of the small 3D preview views for the comic look review (lib/graphics/comicPreviewLook.ts, docs/comic-style.md "Preview
// views"). Needs a dev server (lab routes): FUTBOL_BASE_URL=http://localhost:9317 node scripts/capture-comic-previews.cjs <tag> <outDir> [only]
// Saves <outDir>/<tag>-<look>-<desktop|phone>-<shot>.png for look = off | comic. Reduced motion (still poses) so pictures compare.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const tag=process.argv[2]||'shot',out=process.argv[3]||'/tmp/comic-previews',only=process.argv[4]||'',base=process.env.FUTBOL_BASE_URL||'http://localhost:9317';
const looks=(process.env.LOOKS||'off,comic').split(','),vps={desktop:{viewport:{width:1280,height:800}},phone:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}};
(async()=>{fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({headless:true,channel:'chrome',args:['--mute-audio','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});const log=[];
 try{for(const look of looks)for(const [vn,vp] of Object.entries(vps)){
  if(process.env.VP&&process.env.VP!==vn)continue;
  const ctx=await browser.newContext({...vp,reducedMotion:'reduce'}),p=await ctx.newPage();p.on('pageerror',e=>log.push(`${look}/${vn} pageerror ${e.message}`));p.on('console',m=>{if(m.type()==='error'&&/WebGL|shader|context/i.test(m.text()))log.push(`${look}/${vn} console ${m.text().slice(0,300)}`);});
  const q=(look==='comic'?'&look=comic':'')+(process.env.EXTRA||''),file=n=>path.join(out,`${tag}-${look}-${vn}-${n}.png`);
  const shot=async(n,wait=1200)=>{await p.waitForTimeout(wait);await p.screenshot({path:file(n)});};
  const go=async(u,sel)=>{await p.goto(base+u+q,{waitUntil:'domcontentloaded',timeout:120000});await p.waitForSelector(sel,{timeout:120000});};
  const click=async(text)=>{try{await p.getByText(text,{exact:true}).first().click({timeout:4000});return true;}catch{log.push(`${look}/${vn} no "${text}"`);return false;}};
  const want=n=>!only||only.split(',').includes(n);
  if(want('title')){await go('/preview-lab?view=onboarding','canvas[data-character-preview]');await shot('title',1800);}
  if(want('creator')){await go('/preview-lab?view=wardrobe','canvas[data-character-preview]');await shot('creator-1',1800);
   await go('/preview-lab?view=wardrobe&sex=female','canvas[data-character-preview]');await p.getByLabel('Next move').first().click({timeout:3000}).catch(()=>log.push(`${look}/${vn} no next move`));await shot('creator-2',1800);}
  if(want('backpack')){await go('/preview-lab?view=wardrobe','canvas[data-character-preview]');if(await click('Backpack'))await shot('backpack',5000);}
  if(want('position')){await go('/preview-lab?view=position','dialog[open]');await shot('position',1800);}
  if(want('grid')){await go('/preview-lab?view=grid','[data-preview-grid]');await p.waitForFunction(()=>{const g=document.querySelector('[data-preview-grid]');return g&&+g.dataset.gear>3&&+g.dataset.costumes>3;},null,{timeout:120000}).catch(()=>log.push(`${look}/${vn} grid not full`));await shot('grid',2500);}
  if(want('toy'))for(const toy of (process.env.TOYS||'onigiri-ollie').split(',')){await go('/toy-lab?toy='+toy,'canvas');await shot('toy-'+toy,3500);}
  const stats=await p.evaluate(()=>window.__fiComicPreview?{...window.__fiComicPreview}:null).catch(()=>null);if(stats)log.push(`${look}/${vn} stats ${JSON.stringify(stats)}`);
  await ctx.close();}
 }finally{await browser.close();}
 console.log(log.join('\n')||'no notes');
})().catch(e=>{console.error(e);process.exit(1);});
