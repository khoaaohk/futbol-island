// Who reads or changes a freed geometry array (lib/graphics/geometryCopies.ts)? Works on a production build under `next start`
// (stats.readers is recorded in every build; build with `next build --no-mangling` for readable stacks) or a dev server.
//   FUTBOL_BASE_URL=http://localhost:9340 KM_QUERY='look=comic' node scripts/geofree-reads.cjs
// Phone context (393x852, DPR 3, touch). Frees everything uploaded at once (__fi2.freeGeometry: the backdrop is built first), then
// does what a kid does (every step is best effort: a missing hook is reported, not fatal), and prints each distinct reader with its
// stack, the stats, the checks (tap an NPC / a vending machine, the hover, the occluder pass) and the context-loss behaviour.
const {chromium}=require('playwright');
const BASE=process.env.FUTBOL_BASE_URL||'http://localhost:9340',Q=process.env.KM_QUERY||'look=comic',SKIP=new Set((process.env.GF_SKIP||'').split(','));
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const ctx=await browser.newContext({viewport:{width:393,height:852},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 await ctx.addInitScript(()=>{try{sessionStorage.setItem('fi2-in-game','1');localStorage.setItem('fi2-welcome-v1','completed');localStorage.setItem('fi2-save-deleted-v1','device-specs');
  if(!sessionStorage.getItem('fi2-arcade-departure-v1'))sessionStorage.setItem('fi2-arcade-departure-v1',JSON.stringify({version:1,x:80,z:-40,yaw:0,ride:'walk',flightHeight:0}));}catch{}});
 const page=await ctx.newPage();const errors=[];let phase='load';
 page.on('pageerror',e=>errors.push(phase+': '+e.message.slice(0,160)));
 page.on('console',m=>{const t=m.text();if(/geometryCopies|WebGLAttributes|does not match/.test(t))errors.push(phase+' console: '+t.slice(0,200));});
 const log=(...a)=>console.log(...a);
 const fi=(fn,arg)=>page.evaluate(fn,arg);
 const esc=async(n=4)=>{for(let i=0;i<n;i++){await page.keyboard.press('Escape');await page.waitForTimeout(250);}};
 const readers=async()=>fi(()=>{const g=window.__fi2&&window.__fi2.geoFree;return g?{reads:g.reads,n:g.readers.length}:null;});
 const step=async(name,fn,ms=3000)=>{if(SKIP.has(name))return;phase=name;const r0=await readers().catch(()=>null);let note='';
  try{note=await fn()||'';}catch(e){note='FAILED '+String(e).split('\n')[0].slice(0,90);}
  await page.waitForTimeout(ms);let r1=await readers().catch(()=>null);
  if(!r1){const u=page.url().replace(BASE,'');note+=` [page now ${u}: back to the island, freeing again]`;await island();r1=await readers().catch(()=>null);}
  log(`${name.padEnd(16)} reads +${r1&&r0?r1.reads-r0.reads:'?'}  places ${r1?r1.n:'?'}  ${note}`);};
 const island=async()=>{if(!/\/play|island-return/.test(page.url())||!await fi(()=>!!(window.__fi2&&window.__fi2.teleport)).catch(()=>false)){
   await page.goto(`${BASE}/play?from=arcade&${Q}`,{timeout:300000,waitUntil:'domcontentloaded'});}
  await page.waitForFunction(()=>window.__fi2&&window.__fi2.teleport&&!document.querySelector('[data-island-return-loading]'),null,{timeout:300000});await page.waitForTimeout(5000);await esc(3);
  if(await fi(()=>!!window.__fi2.freeGeometry))await fi(()=>window.__fi2.freeGeometry());};
 const tp=(x,z)=>fi(([x,z])=>window.__fi2.teleport(x,z,0),[x,z]);
 const hold=async(key,ms)=>{await page.keyboard.down(key);await page.waitForTimeout(ms);await page.keyboard.up(key);};
 const tapAt=async(x,y)=>{await page.touchscreen.tap(x,y);};
 /** Screen point of the nearest visible object whose name or userData matches (for the tap checks). */
 const screenOf=sel=>fi(sel=>{const f=window.__fi2,cam=f.camera,s=f.scene;if(!cam||!s)return null;let best=null,bd=1e9;const v=new cam.position.constructor();
  let cand=0;s.traverse(o=>{let ok=false;try{ok=sel==='npc'?!!o.userData.npcId&&o.isMesh:sel==='vending'?/^vending-/.test(o.name)&&o.isMesh:false;}catch{}if(!ok)return;
   let p=o;while(p){if(!p.visible)return;p=p.parent;}cand++;o.getWorldPosition(v);const d=v.distanceTo(cam.position);if(d<bd&&d>2){v.project(cam);if(Math.abs(v.x)<.8&&Math.abs(v.y)<.8&&v.z<1){bd=d;best={x:(v.x+1)/2*innerWidth,y:(1-v.y)/2*innerHeight,d,name:o.name};}}});
  return best||{none:true,cand};},sel);
 try{
  await page.goto(`${BASE}/play?from=arcade&${Q}`,{timeout:300000,waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__fi2&&window.__fi2.teleport&&!document.querySelector('[data-island-return-loading]'),null,{timeout:300000});
  await page.waitForTimeout(6000);await esc(3);
  const keys=await fi(()=>Object.keys(window.__fi2).sort().join(' '));log('__fi2:',keys.slice(0,1800));
  if(!await fi(()=>!!window.__fi2.freeGeometry)){log('freeing is not on for this URL');}
  else{phase='free';const n=await fi(()=>window.__fi2.freeGeometry());const st=await fi(()=>({...window.__fi2.geoFree,readers:undefined}));log('freed MB',Math.round(n/1048576),JSON.stringify(st));}
  await step('walk',async()=>{for(const [x,z] of [[0,0],[-60,40],[40,120],[150,60],[220,-120],[-120,-80],[300,-250],[500,-150],[60,200],[-200,30]]){await tp(x,z);await hold('w',1500);}});
  await step('hover-npc',async()=>{await tp(0,0);await page.waitForTimeout(1500);let p=null;for(const [x,z] of [[0,0],[6,-4],[-10,12],[80,-40],[150,60]]){await tp(x,z);await page.waitForTimeout(1200);p=await screenOf('npc');if(!p.none)break;}if(p.none)return 'no npc on screen ('+p.cand+' visible npc meshes)';await page.mouse.move(p.x,p.y);await page.waitForTimeout(400);
   await tapAt(p.x,p.y);await page.waitForTimeout(1500);const open=await fi(()=>!!document.querySelector('[data-conversation], [role="dialog"], dialog[open]'));await esc();return `npc ${p.name} at ${p.d.toFixed(1)} m: talk ${open?'OPENED':'no'}`;});
  for(const id of ['plaza','beach','summit','pier','stadium','cayplaza']){
   await step('vending-'+id,async()=>{await fi(id=>window.__fi2.openVending(id),id);await page.waitForTimeout(4500);const z=await fi(()=>{const v=window.__fi2.vending;return v&&v.stats?JSON.stringify(v.stats).slice(0,120):'';}).catch(()=>'');await esc();return z;},1200);}
  await step('vending-tap',async()=>{await tp(4,4);await page.waitForTimeout(1500);let p=null;for(const [x,z] of [[4,4],[0,-6],[-6,0],[8,-8]]){await tp(x,z);await page.waitForTimeout(1200);p=await screenOf('vending');if(!p.none)break;}if(p.none)return 'no machine on screen ('+p.cand+')';await tapAt(p.x,p.y);await page.waitForTimeout(2500);const z=await fi(()=>!!document.querySelector('[data-vending-panel], [data-vending], [class*="ending"]'));await esc();return `tap ${p.name}: ${z?'OPENED':'no panel found'}`;});
  await step('gashapon',async()=>{const r=await fi(()=>{const f=window.__fi2;const ga=f.gasha;if(ga&&ga.open){ga.open(Object.keys(ga.machines||{})[0]);return 'gasha.open';}return 'no gasha.open: '+Object.keys(ga||{}).join(',');});await page.waitForTimeout(4000);await esc();return r;});
  await step('fishing-pier',async()=>{await fi(()=>window.__fi2.openFishing('south-pier'));await page.waitForTimeout(9000);await esc();},2500);
  await step('fishing-boat',async()=>{const ids=await fi(()=>{try{return window.__fi2.fishingSpots?Object.keys(window.__fi2.fishingSpots).join(','):'';}catch{return '';}});const id=(ids.split(',').find(s=>/boat|deep|sea/.test(s)))||'deep-sea';await fi(id=>window.__fi2.openFishing(id),id);await page.waitForTimeout(9000);await esc();return id;},2500);
  for(const ride of ['bike','scooter','skateboard','jetpack']){await step('ride-'+ride,async()=>{await fi(r=>window.__fi2.selectRide(r),ride);await page.keyboard.down('w');if(ride==='jetpack')await hold(' ',3000);await page.waitForTimeout(4000);await page.keyboard.up('w');await fi(()=>window.__fi2.selectRide('walk'));});}
  await step('parachute',async()=>{const r=await fi(()=>{const p=window.__fi2.parachute;if(typeof p==='function'){p();return 'parachute()';}if(p&&p.start){p.start();return 'parachute.start';}return 'no parachute hook';});await page.waitForTimeout(6000);return r;});
  await step('swim',async()=>{await tp(-30,-330);await hold('w',4000);await hold('Shift',1500);});
  await step('dive',async()=>{await tp(309,-291);try{await page.waitForFunction(()=>window.__fi2.dive.session.state.near,null,{timeout:20000});await page.waitForFunction(()=>window.__fi2.dive.start()||window.__fi2.dive.diving,null,{timeout:20000,polling:500});await page.waitForTimeout(6000);
   await fi(()=>{const d=window.__fi2.dive;(d.surface||d.leave||d.exit||d.end||(()=>{}))();});await esc();return 'dived';}catch{return 'no dive';}},4000);
  await step('train',async()=>{const r=await fi(()=>{const t=window.__fi2.trains;return t?Object.keys(t).join(','):'no trains hook';});
   const did=await fi(()=>{const t=window.__fi2.trains;try{if(t&&t.ride){t.ride();return 'trains.ride';}if(t&&t.board){t.board();return 'trains.board';}}catch(e){return 'err '+e;}return '';});
   await page.waitForTimeout(5000);for(const k of ['c','v','c','v'])await page.keyboard.press(k).then(()=>page.waitForTimeout(1500));await page.waitForTimeout(4000);await esc();return r.slice(0,80)+' '+did;},3000);
  await step('easel',async()=>{const r=await fi(()=>{const e=window.__fi2.easel;if(e&&e.open){e.open();return 'easel.open';}return 'easel: '+Object.keys(e||{}).join(',').slice(0,80);});await page.waitForTimeout(4000);await esc();return r;});
  await step('kick-trees',async()=>{await tp(-60,40);for(let i=0;i<4;i++){await page.keyboard.press('k');await page.waitForTimeout(700);await page.keyboard.press(' ');await hold('w',900);}});
  await step('stadium',async()=>{await tp(-260,60);await hold('w',3000);await tp(-300,40);await page.waitForTimeout(4000);});
  await step('map',async()=>{const b=page.locator('[data-hud-map], button[aria-label*="map" i], button:has-text("Map")').first();if(!await b.count())return 'no map button';await b.click({timeout:3000});await page.waitForTimeout(3000);await esc();return 'map';});
  await step('night',async()=>{const r=await fi(()=>{const c=window.__fi2.clock;if(c&&c.set){c.set(1260);return 'clock 21:00';}return 'no clock.set';});await page.waitForTimeout(3000);await fi(()=>{const c=window.__fi2.clock;if(c&&c.set)c.set(1320);});return r;},4000);
  await step('heat-tier',async()=>{const r=await fi(()=>{const h=window.__fi2.heat;if(!h)return 'no heat';for(const k of ['setTier','force','forceTier','tier']){if(typeof h[k]==='function'){h[k](2);return 'heat.'+k+'(2)';}}return 'heat: '+Object.keys(h).join(',').slice(0,90);});
   await page.setViewportSize({width:852,height:393});await page.waitForTimeout(3000);await page.setViewportSize({width:393,height:852});await page.waitForTimeout(2000);return r+' + resize';});
  await step('free-again',async()=>{const n=await fi(()=>window.__fi2.freeGeometry&&window.__fi2.freeGeometry());return 'freed more MB '+Math.round((n||0)/1048576);});
  await step('walk-2',async()=>{for(const [x,z] of [[80,-40],[0,0],[220,-120],[-200,30],[500,-150]]){await tp(x,z);await hold('w',1500);}});
  await step('vending-again',async()=>{await fi(()=>window.__fi2.openVending('plaza'));await page.waitForTimeout(4500);await esc();});
  await step('fishing-again',async()=>{await fi(()=>window.__fi2.openFishing('south-pier'));await page.waitForTimeout(8000);await esc();},2000);
  const st=await fi(()=>window.__fi2.geoFree);
  log('\nstats',JSON.stringify({...st,readers:undefined}));
  for(const r of (st&&st.readers)||[])log(`- x${r.n} ${r.attr} | ${r.where}\n    ${r.stack.slice(0,600)}`);
  if(process.env.GF_CTX!=='0'){phase='ctxloss';const before=page.url();
   await fi(()=>{const c=window.__fi2.renderer.getContext();const x=c.getExtension('WEBGL_lose_context');if(x)x.loseContext();});
   await page.waitForTimeout(6000);log('context loss: url before',before.replace(BASE,''),'after',page.url().replace(BASE,''),'card',await page.locator('text=Back to the island').count());}
 }catch(e){log('ERROR',String(e).slice(0,300));}
 log('errors',errors.length);for(const e of errors.slice(0,15))log(' ',e);
 await browser.close();
})();
