/* Comic-look fishing screenshots (dev server only; not part of any test run). Usage:
   node scripts/shoot-comic-fishing.cjs <outDir> [look=comic|off] [fishing=1|0] [time=sunset] [w=1400] [h=820] [spot=south-pier] [boat=deep-sea-boat] [tag=r1]
   Opens fishing at a named spot by the dev hook __fi2.openFishing, then shoots waiting (float out), bite, catch, and one deep-sea boat
   view; prints renderer.info (draws / triangles) at the waiting shot. Real Chrome (channel 'chrome'), muted. */
const {chromium}=require('playwright');
const arg=Object.fromEntries(process.argv.slice(3).map(a=>a.split('=')));
const out=process.argv[2]||'/tmp/fishshots',look=arg.look||'comic',time=arg.time||'sunset',W=+(arg.w||1400),H=+(arg.h||820),spot=arg.spot||'south-pier',boat=arg.boat??'deep-sea-boat';
const base=process.env.FUTBOL_BASE_URL||'http://localhost:9321/play';
(async()=>{const browser=await chromium.launch({headless:true,channel:'chrome',args:['--mute-audio','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
 try{const phone=W<500,ctx=await browser.newContext({viewport:{width:W,height:H},deviceScaleFactor:phone?2:1,hasTouch:phone,isMobile:phone});const p=await ctx.newPage();
  p.on('pageerror',e=>console.log('PAGEERROR',String(e).slice(0,300)));
  await p.addInitScript(()=>{localStorage.setItem('fi-staff','1');sessionStorage.setItem('fi2-in-game','1');localStorage.setItem('fi2-welcome-v1','completed');});
  const qs=`?${look==='comic'?'look=comic&':''}${arg.fishing==='0'?'fishing=0&':''}time=${time}&from=arcade`;
  const load=async()=>{await p.goto(base+qs,{timeout:600000,waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.__fi2&&window.__fi2.openFishing&&window.__fi2.renderer&&!document.querySelector('[data-island-return-loading]'),null,{timeout:600000});await p.waitForTimeout(5000);};
  const tag=`${look}${arg.fishing==='0'?'-off':''}-${time}-${W}${arg.tag?'-'+arg.tag:''}`,shot=n=>p.screenshot({path:`${out}/${n}-${tag}.png`});
  const phase=()=>p.evaluate(()=>document.querySelector('[data-fishing-hud]')?.dataset.phase??null);
  const waitPhase=(ph,t=40000)=>p.waitForFunction(ph=>[].concat(ph).includes(document.querySelector('[data-fishing-hud]')?.dataset.phase),ph,{timeout:t}).catch(async()=>{throw Error('phase '+ph+' not reached: '+await phase());});
  const info=()=>p.evaluate(()=>{const i=window.__fi2.renderer.info.render;return {calls:i.calls,tris:i.triangles};});
  const press=async()=>{const r=await p.evaluate(()=>{const b=document.querySelector('[data-fish-reel]').getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width};});return r;};
  const fish=async(id,name,full)=>{/* twice: the first visit builds the spot (a boat's deck), the second starts on it */await p.evaluate(id=>window.__fi2.openFishing(id),id);await p.waitForTimeout(3500);await p.evaluate(id=>window.__fi2.openFishing(id),id);await waitPhase('ready');await p.waitForTimeout(2500);
   let r=await press();await p.mouse.click(r.x,r.y);await waitPhase(['floating','approach']);await p.waitForTimeout(1200);
   const st=[];for(let i=0;i<3;i++){await p.waitForTimeout(400);st.push(await info());}console.log(name,'waiting',JSON.stringify(st[2]));await shot(name+'-1-waiting');
   if(!full)return;
   await waitPhase('bite');await shot(name+'-2-bite');
   r=await press();await p.mouse.move(r.x,r.y);await p.mouse.down();await waitPhase('reeling');
   let ang=0,last=Date.now();for(let n=0;n<1800;n++){const s=await p.evaluate(()=>{const e=document.querySelector('[data-fish-reel]');return {ph:document.querySelector('[data-fishing-hud]')?.dataset.phase,bad:!!(e?.dataset.strain||e?.dataset.run)};});if(s.ph!=='reeling')break;const now=Date.now();if(!s.bad){ang+=(now-last)/1000*(Math.PI*2/.7);await p.mouse.move(r.x+Math.cos(ang)*r.w*.38,r.y+Math.sin(ang)*r.w*.38);}last=now;await p.waitForTimeout(16);if(n===120)await shot(name+'-3-reeling');}
   await p.mouse.up();await waitPhase('caught',20000).catch(e=>console.log(String(e)));await p.waitForTimeout(900);await p.addStyleTag({content:'[data-fish-catch],[data-fish-tutorial]{visibility:hidden!important}'});await shot(name+'-4-catch');
   await p.evaluate(()=>document.querySelector('[data-fish-stop]')?.click());await p.waitForTimeout(2500);};
  if(arg.only!=='boat'){await load();await fish(spot,'pier',true);}
  /* the boat on a fresh page (after a first catch the tutorial card holds the island) */if(boat&&arg.only!=='pier'){await load();await fish(boat,'boat',false);}
 }finally{await browser.close();}})().catch(e=>{console.error(String(e).slice(0,600));process.exit(1);});
