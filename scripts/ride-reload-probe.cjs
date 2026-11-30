// What navigates the play page by itself? (Nov 30 2026; audit/RIDE-RELOAD-NOV30.md). Production build under `next start`.
//   FUTBOL_BASE_URL=http://localhost:9350 RR_PROFILE=phone|desktop RR_QUERY='geofree=1' RR_STEPS=rides,boat,... node scripts/ride-reload-probe.cjs
// Records, with times: every document navigation (CDP Network initiator stack for script-initiated ones, frameRequestedNavigation
// reason), pagehide / beforeunload, webglcontextlost / restored on EVERY WebGL canvas (is it the island renderer's?), page errors,
// unhandled rejections, console errors, the resume marker / resume kind at each document start, and any `ks:` text sent out.
const {chromium}=require('playwright');
const BASE=process.env.FUTBOL_BASE_URL||'http://localhost:9350',PROFILE=process.env.RR_PROFILE||'phone',Q=process.env.RR_QUERY||'';
const HEADED=process.env.RR_HEADED==='1',STEPS=(process.env.RR_STEPS||'free,walk,vending,gasha,pier,boat,rides,dive,konbini,museum,arcade,kitshop').split(',');
const t0=Date.now(),ts=()=>((Date.now()-t0)/1000).toFixed(1).padStart(6);
const ev=[];const log=(...a)=>{const s=`${ts()} ${a.join(' ')}`;ev.push(s);console.log(s);};
(async()=>{
 const args=['--mute-audio'];if(process.env.RR_SWIFT!=='0')args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader');
 const browser=await chromium.launch({channel:'chrome',headless:!HEADED,args});
 const ctx=await browser.newContext(PROFILE==='phone'?{viewport:{width:393,height:852},deviceScaleFactor:2,isMobile:true,hasTouch:true}:{viewport:{width:1280,height:800}});
 await ctx.exposeBinding('__rrLog',(_s,msg)=>log('PAGE',msg));
 await ctx.addInitScript(()=>{
  const L=m=>{try{window.__rrLog(m);}catch{}};
  try{sessionStorage.setItem('fi2-in-game','1');localStorage.setItem('fi2-welcome-v1','completed');localStorage.setItem('fi2-save-deleted-v1','device-specs');
   if(!sessionStorage.getItem('fi2-arcade-departure-v1'))sessionStorage.setItem('fi2-arcade-departure-v1',JSON.stringify({version:1,x:80,z:-40,yaw:0,ride:'walk',flightHeight:0}));}catch{}
  if(window.top!==window)return;
  try{const S=sessionStorage;L(`docstart ${location.pathname}${location.search} mark=${S.getItem('fi2-playing-v1')} kind=${S.getItem('fi2-resume-kind')} log=${S.getItem('fi2-resume-log')}`);}catch{}
  addEventListener('load',()=>{let nt='?';try{nt=performance.getEntriesByType('navigation')[0].type;}catch{}L(`load navType=${nt} __fiResume=${window.__fiResume}`);});
  addEventListener('pagehide',e=>L(`pagehide persisted=${e.persisted} url=${location.pathname}${location.search}`));
  addEventListener('beforeunload',()=>L('beforeunload\n'+new Error().stack.split('\n').slice(1,6).join('\n')));
  addEventListener('error',e=>L('error '+(e.message||e.type)+' @'+(e.filename||'')+':'+e.lineno));
  addEventListener('unhandledrejection',e=>L('unhandledrejection '+String(e.reason&&(e.reason.stack||e.reason)).slice(0,300)));
  for(const k of ['pushState','replaceState']){const f=history[k];history[k]=function(...a){L(`history.${k} ${a[2]}`);return f.apply(this,a);};}
  let n=0;const seen=new WeakSet(),gc=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...rest){const c=gc.call(this,type,...rest);
   if(c&&/webgl/.test(type)&&!seen.has(this)){seen.add(this);const id=++n,born=new Error().stack.split('\n').slice(2,5).map(s=>s.trim()).join(' | ').slice(0,260),cv=this;
    const who=()=>{let island=false;try{island=!!(window.__fi2&&window.__fi2.renderer&&window.__fi2.renderer.domElement===cv);}catch{}return `canvas#${id} ${cv.width}x${cv.height} connected=${cv.isConnected} island=${island}`;};
    cv.addEventListener('webglcontextlost',()=>L(`webglcontextlost ${who()}\n   born: ${born}\n   lost: ${new Error().stack.split('\n').slice(1,6).map(s=>s.trim()).join(' | ').slice(0,400)}`));
    cv.addEventListener('webglcontextrestored',()=>L(`webglcontextrestored ${who()}`));}
   return c;};
 });
 const page=await ctx.newPage();
 page.on('pageerror',e=>log('pageerror',e.message.slice(0,200)));
 page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|favicon/.test(m.text()))log('console.error',m.text().slice(0,200));});
 page.on('request',r=>{const b=r.postData()||'';if(/ks:/.test(b)||/ks%3A/.test(r.url()))log('SEND ks',(b.match(/ks:[a-z_]+/g)||[]).join(','));});
 const cdp=await ctx.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Page.enable');
 cdp.on('Network.requestWillBeSent',p=>{if(p.type!=='Document')return;const i=p.initiator||{};let st='';
  if(i.stack){const fr=[];for(let s=i.stack;s&&fr.length<10;s=s.parent)for(const f of s.callFrames)fr.push(`${f.functionName||'(anon)'} ${f.url.replace(BASE,'')}:${f.lineNumber}:${f.columnNumber}`);st='\n   '+fr.slice(0,10).join('\n   ');}
  log(`NAV document ${p.request.url.replace(BASE,'')} initiator=${i.type}${i.url?' '+i.url.replace(BASE,''):''}${st}`);});
 cdp.on('Page.frameRequestedNavigation',p=>log(`frameRequestedNavigation reason=${p.reason} disp=${p.disposition} ${p.url.replace(BASE,'')}`));
 const fi=(fn,arg)=>page.evaluate(fn,arg);
 const wait=ms=>page.waitForTimeout(ms);
 const esc=async(n=3)=>{for(let i=0;i<n;i++){await page.keyboard.press('Escape');await wait(250);}};
 const ready=()=>page.waitForFunction(()=>window.__fi2&&window.__fi2.teleport&&!document.querySelector('[data-island-return-loading]'),null,{timeout:300000});
 const island=async()=>{await page.goto(`${BASE}/play?from=arcade${Q?'&'+Q:''}`,{timeout:300000,waitUntil:'domcontentloaded'});await ready();await wait(5000);await esc();};
 const tp=(x,z)=>fi(([x,z])=>window.__fi2.teleport(x,z,0),[x,z]);
 const hold=async(k,ms)=>{await page.keyboard.down(k);await wait(ms);await page.keyboard.up(k);};
 const step=async(name,fn)=>{if(!STEPS.includes(name))return;log('STEP',name);try{const r=await fn();if(r)log('  ->',r);}catch(e){log('  FAILED',String(e).split('\n')[0].slice(0,160));}
  await wait(2500);const ok=await fi(()=>!!(window.__fi2&&window.__fi2.teleport)).catch(()=>false);if(!ok){log('  page not on the island now:',page.url().replace(BASE,''));try{await ready();await wait(3000);}catch{await island();}}};
 const room=(name,trigger,back)=>step(name,async()=>{const r=await fi(trigger).catch(e=>'ERR '+e);await page.waitForURL(u=>!/\/play|island-return/.test(String(u)),{timeout:15000}).catch(()=>{});
   await wait(6000);const at=page.url().replace(BASE,'');
   if(back==='back')await page.goBack({waitUntil:'domcontentloaded'}).catch(()=>{});else await island();
   await ready().catch(()=>{});await wait(3000);return `${r} -> ${at} -> ${back}`;});
 try{
  await island();
  log('__fi2 keys:',(await fi(()=>Object.keys(window.__fi2).sort().join(' '))).slice(0,1500));
  await step('free',async()=>{const f=await fi(()=>window.__fi2.freeGeometry?window.__fi2.freeGeometry():'no freeGeometry');return 'freed '+f;});
  await step('walk',async()=>{for(const [x,z] of [[0,0],[-60,40],[150,60],[220,-120]]){await tp(x,z);await hold('w',1200);}});
  await step('vending',async()=>{await fi(()=>window.__fi2.openVending('plaza'));await wait(4500);await esc();});
  await step('gasha',async()=>{const r=await fi(()=>{const g=window.__fi2.gasha;if(g&&g.open){g.open(Object.keys(g.machines||{})[0]);return 'gasha.open';}return 'no gasha.open';});await wait(4000);await esc();return r;});
  await step('pier',async()=>{await fi(()=>window.__fi2.openFishing('south-pier'));await wait(9000);await esc();});
  await step('boat',async()=>{const ids=await fi(()=>{try{return window.__fi2.fishingSpots?Object.keys(window.__fi2.fishingSpots).join(','):'';}catch{return '';}});const id=(ids.split(',').find(s=>/boat|deep|sea/.test(s)))||'deep-sea';await fi(id=>window.__fi2.openFishing(id),id);await wait(9000);await esc();await wait(4000);return id+' (spots '+ids+')';});
  await step('rides',async()=>{for(const ride of ['bike','scooter','skateboard','moped','jetpack']){log('  ride',ride);await fi(r=>window.__fi2.selectRide(r),ride);await page.keyboard.down('w');await wait(4000);await page.keyboard.up('w');await fi(()=>window.__fi2.selectRide('walk'));await wait(2500);}});
  await step('dive',async()=>{await tp(309,-291);try{await page.waitForFunction(()=>window.__fi2.dive.session.state.near,null,{timeout:20000});await page.waitForFunction(()=>window.__fi2.dive.start()||window.__fi2.dive.diving,null,{timeout:20000,polling:500});await wait(6000);await fi(()=>{const d=window.__fi2.dive;(d.surface||d.leave||d.exit||d.end||(()=>{}))();});await esc();return 'dived';}catch{return 'no dive';}});
  await room('konbini',()=>{const f=window.__fi2;for(const k of ['openKonbini','enterKonbini','konbini']){const h=f[k];if(typeof h==='function'){h();return k;}if(h&&typeof h.enter==='function'){h.enter();return k+'.enter';}}return 'no konbini hook';},'back');
  await room('museum',()=>{const f=window.__fi2;for(const k of ['openMuseum','enterMuseum','museum']){const h=f[k];if(typeof h==='function'){h();return k;}if(h&&typeof h.enter==='function'){h.enter();return k+'.enter';}}location.assign('/museum');return 'assign /museum';},'back');
  await room('arcade',()=>{const f=window.__fi2;for(const k of ['openArcade','enterArcade','arcade']){const h=f[k];if(typeof h==='function'){h();return k;}if(h&&typeof h.enter==='function'){h.enter();return k+'.enter';}}return 'no arcade hook';},'back');
  await room('kitshop',()=>{location.assign('/shop');return 'assign /shop';},'back');
  for(const n of [1,2]){await step('ctxloss'+n,async()=>{const before=page.url().replace(BASE,'');await fi(()=>{const x=window.__fi2.renderer.getContext().getExtension('WEBGL_lose_context');x&&x.loseContext();});
    await wait(9000);await ready().catch(()=>{});return `url ${before} -> ${page.url().replace(BASE,'')} card=${await page.locator('[data-gl-lost]').count()}`;});}
 }catch(e){log('ERROR',String(e).slice(0,300));}
 require('fs').writeFileSync(process.env.RR_OUT||'/tmp/ride-reload-'+PROFILE+'.log',ev.join('\n'));
 await browser.close();
})();
