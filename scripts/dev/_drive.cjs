// prebuilt-5 play drive (Dec 1 2026, untracked helper). node scripts/dev/_drive.cjs <chrome|webkit> <baseUrl> <query> <out.json> [minutes=3]
// walk, a wall, an interactable (vending), train board, lamps at night (&time=night), a field with players, fishing start; console errors.
const fs=require('fs');const pw=require('/Users/khoado/Desktop/Warp Claude Projects/futbol-island/.claude/worktrees/comicrail-wt/node_modules/playwright');
const [eng,base,query,out,mins='3']=process.argv.slice(2);
(async()=>{const b=eng==='webkit'?await pw.webkit.launch():await pw.chromium.launch({channel:'chrome',args:['--mute-audio']});
 const R={eng,query};const t0=Date.now();const ts=()=>((Date.now()-t0)/1000).toFixed(0);
 try{const ctx=await b.newContext({...pw.devices['iPhone 13']});const p=await ctx.newPage();const errs=[];
  p.on('pageerror',e=>errs.push(ts()+' '+String(e.message).slice(0,200)));p.on('console',m=>{if(m.type()==='error')errs.push(ts()+' console '+m.text().slice(0,200));});
  // the real first-run flow (title Start, code, Play): the warm build is what takes the pre-built path (a return / reload builds in one go)
  await ctx.addInitScript(()=>{try{localStorage.setItem('fi2-welcome-v1','completed');}catch{}});// skip the in-game welcome tour (it holds the keys)
  await p.goto(`${base}/play?${query}`,{waitUntil:'domcontentloaded',timeout:180000});await p.waitForTimeout(4000);
  {const st=p.locator('[data-title-start]').first();if(await st.count())await st.click({timeout:8000}).catch(()=>{});
   for(let i=0;i<150;i++){await p.waitForTimeout(1500);if(await p.locator('[data-job-wallet]').count())break;const c=p.getByRole('button',{name:/Get my code|I saved it|I.ve saved|^Play$/i}).first();if(await c.count())await c.click({timeout:4000}).catch(()=>{});}}
  await p.waitForFunction(()=>window.__fi2&&window.__fi2.teleport&&window.__fi2.world&&!document.querySelector('[data-island-return-loading]'),null,{timeout:400000});await p.waitForTimeout(5000);await p.keyboard.press('Escape');
  const ev=(f,a)=>p.evaluate(f,a).catch(e=>'ERR '+String(e.message).slice(0,100));const tp=(x,z,y)=>ev(([x,z,y])=>window.__fi2.teleport(x,z,y),[x,z,y]);
  const loc=()=>ev(()=>{const L=window.__fi2.location;return [+L.x.toFixed(2),+L.z.toFixed(2)];});
  const shot=async n=>{try{fs.writeFileSync(out.replace(/\.json$/,'')+'-'+n+'.png',await p.screenshot({type:'png'}));}catch{}};
  R.pb=await ev(()=>{try{return JSON.parse(localStorage.getItem('fi2-load-beacon-v1')).steps.map(s=>s[0]).filter(s=>/^pb:(ready|fallback|keys)/.test(s));}catch{return null;}});
  // walk
  await tp(103,-20,0);await p.waitForTimeout(1500);const a=await loc();await p.keyboard.down('ArrowUp');await p.waitForTimeout(3000);await p.keyboard.up('ArrowUp');const c=await loc();R.walk={from:a,to:c,moved:Math.hypot(c[0]-a[0],c[1]-a[1]).toFixed(2)};
  // walls: 4 static walls, walk into the +z face
  const walls=await ev(()=>window.__fi2.world.walls.filter(w=>w.w>3&&w.d>1&&Math.abs(w.x)<300&&Math.abs(w.z)<250).filter((w,i)=>i%11===0).slice(0,4).map(w=>[w.x,w.z,w.w,w.d]));
  R.walls=[];for(const [x,z,w,d] of walls||[]){await tp(x,z+d/2+3,Math.PI);await p.waitForTimeout(800);await p.keyboard.down('ArrowUp');await p.waitForTimeout(2500);await p.keyboard.up('ArrowUp');await p.waitForTimeout(300);
   R.walls.push(await ev(([x,z,d])=>{const L=window.__fi2.location;return +(L.z-(z+d/2)).toFixed(2);},[x,z,d]));}
  // interactable: vending
  await tp(73,-48,3.14);await p.waitForTimeout(2500);await ev(()=>window.__fi2.openVending('plaza'));await p.waitForTimeout(3000);
  R.vendingUi=await ev(()=>[...document.querySelectorAll('button')].filter(b=>b.offsetParent).length);await p.keyboard.press('Escape');await p.waitForTimeout(1500);
  // train board: stand on a platform and try until a train dwells (max 70 s)
  R.train=await ev(()=>{const sp=window.__fi2.trainRide.stationSpot(0,0);window.__fi2.teleport(sp.x,sp.z,sp.yaw+Math.PI);return [+sp.x.toFixed(1),+sp.z.toFixed(1)];});
  let boarded=false;for(let i=0;i<60&&!boarded;i++){if(i===30)await ev(()=>{const sp=window.__fi2.trainRide.stationSpot(1,0);window.__fi2.teleport(sp.x,sp.z,sp.yaw+Math.PI);});await p.waitForTimeout(2000);boarded=await ev(()=>{const r=window.__fi2.trainRide;if(!r.active)r.board();return !!r.active;});}
  R.trainBoarded=boarded;if(boarded){await p.waitForTimeout(6000);await shot('train');}
  await ev(()=>{const r=window.__fi2.trainRide;if(r.active&&r.leave)r.leave();});await p.keyboard.press('Escape');await p.waitForTimeout(1500);
  // lamps at night: visible pools + a shot on a lamp street
  await tp(40,-60,0);await p.waitForTimeout(3000);await shot('night-lamps');
  R.night=await ev(()=>{let pools=0,vis=0;window.__fi2.world.dynamicScenery.parent.traverse(o=>{if(/pool|lantern/i.test(o.name)){pools++;if(o.visible)vis++;}});return {pools,vis};});
  // a field with players: the nearest venue, count visible bean rigs within 45 m
  await tp(-205,-30,1.57);await p.waitForTimeout(4000);await shot('field');
  R.field=await ev(()=>{const L=window.__fi2.location;let n=0;window.__fi2.world.dynamicScenery.parent.traverse(o=>{if(/^(town-npc|field|match|player)/i.test(o.name)&&o.visible){const e=o.matrixWorld.elements;if(Math.hypot(e[12]-L.x,e[14]-L.z)<45)n++;}});return n;});
  // fishing start
  await ev(()=>window.__fi2.openFishing('south-pier'));await p.waitForTimeout(14000);R.fishHud=await ev(()=>!!document.querySelector('[data-fishing-hud],[data-fishing]'));await shot('fishing');await p.keyboard.press('Escape');await p.waitForTimeout(3000);
  // tour until the budget
  const PL=[[0,0,0],[-2,-12,3.14],[-60,97,3.14],[224,202,0],[-150,118,0],[612,-160,1.57],[640,130,0],[103,-20,0]];let laps=0;const until=t0+(+mins)*60000;
  while(Date.now()<until){for(const [x,z,y] of PL){if(Date.now()>until)break;await tp(x,z,y);await p.keyboard.down('ArrowUp');await p.waitForTimeout(2000);await p.keyboard.up('ArrowUp');await p.waitForTimeout(1500);}laps++;}
  R.laps=laps;R.secs=+ts();R.errs=errs.slice(0,12);R.nerrs=errs.length;
  fs.writeFileSync(out,JSON.stringify(R));console.log(JSON.stringify(R).slice(0,2000));await ctx.close();
 }finally{await b.close();}
})().catch(e=>{console.error(String(e).slice(0,600));process.exit(1);});
