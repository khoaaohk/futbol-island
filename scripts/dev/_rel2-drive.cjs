// release-2 drive (Dec 1 2026): one page, the real first-run flow, then a feature pass; writes a JSON summary.
// node scripts/dev/_rel2-drive.cjs <chrome|webkit> <baseUrl> <query> <out.json> [desktop] [fast4g]
// Compare a default (pre-built) run with a `prebuilt=0` run: scene census (named objects outside the chunks), world arrays,
// ground heights, feature hooks.
const fs=require('fs'),path=require('path');const pw=require(path.resolve(__dirname,'../../node_modules/playwright'));
const [eng,base,query,out,mode='phone',net='']=process.argv.slice(2);
const PLACES=[['plaza',0,0,0],['bakery-row',-2,-12,3.14],['palm-street',-16,13,-1.57],['beach',-60,97,3.14],['harbour',224,202,0],['pond-park',-150,118,0],['stadium',-205,-30,1.57],
 ['coralcay-cafe',612,-160,1.57],['summit',640,130,0],['station-west',-260,-30,-1.57],['station-north',15,-196,3.14],['spawn',103,-20,0]];
(async()=>{
 const b=eng==='webkit'?await pw.webkit.launch({headless:true}):await pw.chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=metal','--ignore-gpu-blocklist']});
 const R={eng,query,mode,net};const t0=Date.now();const ts=()=>((Date.now()-t0)/1000).toFixed(1);
 try{
  const ctx=await b.newContext(mode==='desktop'?{viewport:{width:1440,height:900}}:{...pw.devices['iPhone 13']});const p=await ctx.newPage();const errs=[];
  p.on('pageerror',e=>errs.push(ts()+' '+String(e.message).slice(0,200)));p.on('console',m=>{if(m.type()==='error')errs.push(ts()+' console '+m.text().slice(0,160));});
  await ctx.addInitScript(()=>{try{localStorage.setItem('fi-staff','1');}catch{}});
  if(net==='fast4g'&&eng!=='webkit'){const c=await ctx.newCDPSession(p);await c.send('Network.enable');await c.send('Network.emulateNetworkConditions',{offline:false,latency:60,downloadThroughput:9e6/8,uploadThroughput:1.5e6/8});}
  let packReq=0;p.on('request',r=>{if(/\/island\/.*\/packs\/p\d+-/.test(r.url()))packReq++;});
  await p.goto(`${base}/play${query?'?'+query:''}`,{waitUntil:'domcontentloaded',timeout:180000});
  // first-run flow (AGENT-MACHINE-RULES 8)
  await p.waitForSelector('[data-title-start]',{timeout:120000});await p.waitForTimeout(1500);await p.click('[data-title-start]');
  for(const label of ['Get my code','I saved it']){try{await p.getByRole('button',{name:label}).first().click({timeout:20000});}catch(e){R['miss '+label]=String(e.message).slice(0,80);}await p.waitForTimeout(600);}
  const tPlay=Date.now();
  for(let i=0;i<40&&!(await p.$('[data-job-wallet]'));i++){try{const pb=p.getByRole('button',{name:/^Play/}).first();if(await pb.count())await pb.click({timeout:3000});}catch{}await p.waitForTimeout(3000);}
  await p.waitForFunction(()=>window.__fi2&&window.__fi2.teleport&&window.__fi2.world,null,{timeout:300000});R.playToWallet=+((Date.now()-tPlay)/1000).toFixed(1);
  await p.waitForTimeout(6000);
  const ev=(f,a)=>p.evaluate(f,a).catch(e=>'ERR '+String(e.message).slice(0,120));
  R.boot=await ev(()=>{let bc=[];try{bc=JSON.parse(localStorage.getItem('fi2-load-beacon-v1')).steps.map(s=>s[0]).filter(s=>/^(pb:|img:free total|w:begin)/.test(s)).slice(0,14);}catch{}
   const F=window.__fi2;return {pb:F.prebuilt?{...F.prebuilt}:null,beacons:bc,fail:localStorage.getItem('fi2-pb-fail-v1'),loading:localStorage.getItem('fi2-pb-loading-v1'),keys:Object.keys(F).length};});
  R.packRequests=packReq;
  R.memBeacons=await ev(()=>{try{const st=JSON.parse(localStorage.getItem('fi2-load-beacon-v1')).steps.map(s=>s[0]);const kinds={};for(const s of st){const m=/^(links:start|links:end|free:frame0|free:all|free:|geofree|lean|warm:backdrop|ground:|rt:|diag|pb:choose|pb:fallback|pb:ready|img:free total|backdrop:)/.exec(s);if(m)kinds[m[1]]=(kinds[m[1]]||0)+1;}return kinds;}catch(e){return 'ERR '+e.message;}});
  if(process.env.QUICK){R.errs=errs.slice(0,12);R.nerrs=errs.length;R.end=await ev(()=>{const F=window.__fi2,i=F.renderer.info;return {geom:i.memory.geometries,programs:i.programs.length,canvases:document.querySelectorAll('canvas').length,pb:F.prebuilt?{...F.prebuilt}:null};});
   try{fs.writeFileSync(out.replace(/\.json$/,'.png'),await p.screenshot({type:'png'}));}catch{}
   fs.writeFileSync(out,JSON.stringify(R));console.log(JSON.stringify(R).slice(0,2500));await ctx.close();return;}
  // scene census outside the chunks + world arrays (what features look up)
  R.census=await ev(()=>{const F=window.__fi2,names={};let meshes=0,chunks=0,ud=0;F.scene.traverse(o=>{if(o.name&&o.name.startsWith('island-chunk-')){chunks++;return;}if(o.isMesh){meshes++;if(Object.keys(o.userData||{}).length)ud++;}if(o.name)names[o.name]=(names[o.name]||0)+1;});
   const w={};for(const [k,v] of Object.entries(F.world))w[k]=Array.isArray(v)?v.length:v&&typeof v==='object'?Object.keys(v).length:typeof v;
   return {chunks,meshes,ud,named:Object.keys(names).length,names,world:w};});
  const tp=(x,z,y)=>ev(([x,z,y])=>window.__fi2.teleport(x,z,y),[x,z,y]);
  await ev(()=>window.__fi2.selectRide&&window.__fi2.selectRide('walk'));await p.waitForTimeout(1500);
  R.ground=[];for(const [n,x,z,y] of PLACES){await tp(x,z,y);await p.waitForTimeout(1200);await p.keyboard.down('ArrowUp');await p.waitForTimeout(1200);await p.keyboard.up('ArrowUp');await p.waitForTimeout(500);
   R.ground.push([n,await ev(()=>{const F=window.__fi2;return [+F.location.x.toFixed(2),+F.location.z.toFixed(2),+F.player.root.position.y.toFixed(3)];})]);}
  // features: each a short probe; '-' = hook not present on this build
  const feat=async(name,fn,arg,wait=2500)=>{const r=await ev(fn,arg);await p.waitForTimeout(wait);R.f=R.f||{};R.f[name]=r;};
  await tp(73,-48,3.14);await p.waitForTimeout(1500);
  await feat('vending',()=>{const F=window.__fi2;if(!F.openVending)return '-';F.openVending('plaza');return 'opened';},null,3000);
  R.f.vendingUi=await ev(()=>!!document.querySelector('dialog[open]'));await p.keyboard.press('Escape');await p.waitForTimeout(800);await ev(()=>window.__fi2.vending?.release?.());
  await feat('fishing',()=>{const F=window.__fi2;if(!F.openFishing)return '-';F.openFishing('south-pier');return 'opened';},null,12000);
  R.f.fishingHud=await ev(()=>!!document.querySelector('[data-fishing-hud],[data-fishing]'));await p.keyboard.press('Escape');await p.waitForTimeout(3000);
  // swim: walk into the sea off the beach
  await tp(-60,140,3.14);await p.waitForTimeout(2000);R.f.swim=await ev(()=>{const W=window.__fi2.water;return W?{inWater:!!W.inWater,state:typeof W.state==='string'?W.state:W.state&&W.state.mode||null}:'-';});
  // rides: cycle the travel modes (walk / board / jetpack / ...): flying + landing on the island's surfaces
  R.f.rides=[];await tp(0,0,0);await p.waitForTimeout(1000);
  for(const m of ['jetpack','skateboard','scooter','walk']){const r=await ev(m=>{const F=window.__fi2;if(!F.selectRide)return '-';try{F.selectRide(m);}catch(e){return 'ERR '+e.message;}return F.rideRef?F.rideRef.current:'ok';},m);
   await p.keyboard.down('ArrowUp');await p.waitForTimeout(1500);await p.keyboard.up('ArrowUp');await p.waitForTimeout(800);R.f.rides.push([m,r,await ev(()=>+window.__fi2.player.root.position.y.toFixed(2))]);}
  // stadium + station (train): draw counts there
  for(const [n,x,z,y] of [['stadium',-205,-30,1.57],['station-west',-260,-30,-1.57]]){await tp(x,z,y);await p.waitForTimeout(2500);R.f[n]=await ev(()=>{const i=window.__fi2.renderer.info;return {calls:i.render.calls,tris:i.render.triangles,train:!!(window.__fi2.world.train)};});}
  // kick a prop: walk into the plaza benches for 3 s (prop reactions read the chunk ranges)
  await tp(-6,6,0);await p.keyboard.down('ArrowUp');await p.waitForTimeout(3000);await p.keyboard.up('ArrowUp');
  R.f.propSpecs=await ev(()=>{const s=window.__fi2.world.propSpecs;return s?(Array.isArray(s)?s.length:Object.keys(s).length):'-';});
  R.shot=out.replace(/\.json$/,'.png');try{fs.writeFileSync(R.shot,await p.screenshot({type:'png'}));}catch{}
  R.end=await ev(()=>{const F=window.__fi2,i=F.renderer.info;return {geom:i.memory.geometries,tex:i.memory.textures,programs:i.programs.length,canvases:document.querySelectorAll('canvas').length,pb:F.prebuilt?{...F.prebuilt}:null};});
  R.errs=errs.slice(0,12);R.nerrs=errs.length;
  fs.writeFileSync(out,JSON.stringify(R));
  const {census,...rest}=R;console.log(JSON.stringify({...rest,census:census&&{chunks:census.chunks,meshes:census.meshes,ud:census.ud,named:census.named}}).slice(0,3000));
  await ctx.close();
 }finally{await b.close();}
})().catch(e=>{console.error(String(e).slice(0,600));process.exit(1);});
