// Phone memory timeline for the "kicked back to the title" investigation (Nov 29-30 2026, docs: .claude/worktrees/_recovery-nov20/
// comic-look/audit/KICKOUT-MEMORY-NOV29.md). Needs a running dev server:
//   FUTBOL_BASE_URL=http://localhost:9335 KM_QUERY='look=comic&res=3&shadow=2048' node scripts/kickout-memory.cjs [label]
// A 393x852 DPR-3 touch phone context (headless Chrome, SwiftShader: memory numbers are relative, not an iPhone's). After each
// activity it samples: JS heap after a forced GC, renderer.info.memory, CPU-side geometry bytes still held by the scene's geometries
// (typed arrays three keeps after upload), texture bytes (estimate), the render targets (canvas, comic targets, shadow maps; bytes
// computed from their sizes and formats), live WebGL contexts / canvases / detached canvases (an init-script hook counts every
// getContext('webgl*')), and the Chrome renderer + GPU process resident memory (ps). One line per sample, then a JSON summary.
const {chromium}=require('playwright');const {execSync}=require('child_process');
const BASE=process.env.FUTBOL_BASE_URL||'http://localhost:9335',Q=process.env.KM_QUERY||'look=comic',LABEL=process.argv[2]||Q,ROUNDS=+(process.env.KM_ROUNDS||2);
const MB=b=>Math.round(b/1048576*10)/10;
function rss(rootPid){try{const rows=execSync('ps -axo pid=,ppid=,rss=,command=',{encoding:'utf8',maxBuffer:1<<24}).split('\n').map(l=>l.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/)).filter(Boolean).map(m=>({pid:+m[1],ppid:+m[2],rss:+m[3]*1024,cmd:m[4]}));
 const kids=new Set([rootPid]);let grew=true;while(grew){grew=false;for(const r of rows)if(kids.has(r.ppid)&&!kids.has(r.pid)){kids.add(r.pid);grew=true;}}
 let renderer=0,gpu=0;for(const r of rows)if(kids.has(r.pid)){if(/--type=renderer/.test(r.cmd))renderer+=r.rss;else if(/--type=gpu-process/.test(r.cmd))gpu+=r.rss;}
 return {renderer,gpu};}catch{return {renderer:0,gpu:0};}}
const HOOK=()=>{const made=[];window.__kmCanvases=made;const orig=HTMLCanvasElement.prototype.getContext;
 HTMLCanvasElement.prototype.getContext=function(type,...a){const c=orig.call(this,type,...a);if(c&&/webgl/.test(String(type))&&!made.some(r=>r.deref()===this))made.push(new WeakRef(this));return c;};
 window.__kmLost=0;addEventListener('webglcontextlost',()=>{window.__kmLost++;},true);};
async function sample(page,cdp,browserPid,tag,t0){
 try{await cdp.send('HeapProfiler.collectGarbage');}catch{}
 const heap=await cdp.send('Runtime.getHeapUsage').catch(()=>({usedSize:0}));
 const g=await page.evaluate(()=>{const f=window.__fi2,r=f&&f.renderer;const out={room:location.pathname,contexts:0,live:0,detached:0,canvases:document.querySelectorAll('canvas').length};
  for(const ref of window.__kmCanvases||[]){const c=ref.deref();if(!c)continue;out.contexts++;const gl=c.getContext('webgl2')||c.getContext('webgl');if(gl&&!gl.isContextLost()){out.live++;if(!c.isConnected)out.detached++;}}
  out.lost=window.__kmLost||0;if(!r)return out;const gf=f.geoFree,r0=gf?gf.reads:0;/* this probe reads every array: put the read counter back after */
  out.mem={...r.info.memory};out.programs=(r.info.programs||[]).length;const db={x:r.domElement.width,y:r.domElement.height};out.canvasPx=[db.x,db.y];out.ratio=r.getPixelRatio();
  const geos=new Set(),texs=new Set(),shadows=[];f.scene.traverse(o=>{if(o.geometry)geos.add(o.geometry);const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];for(const m of ms)for(const k in m){const v=m[k];if(v&&v.isTexture)texs.add(v);}
   if(o.isLight&&o.castShadow&&o.shadow)shadows.push([o.shadow.mapSize.x,o.shadow.mapSize.y,!!o.shadow.map]);});
  let cpu=0;const seen=new Set();for(const ge of geos){for(const k in ge.attributes){const a=ge.attributes[k],arr=(a.data&&a.data.array)||a.array;if(arr&&!seen.has(arr.buffer)){seen.add(arr.buffer);cpu+=arr.byteLength;}}if(ge.index&&!seen.has(ge.index.array.buffer)){seen.add(ge.index.array.buffer);cpu+=ge.index.array.byteLength;}
   if(ge.morphAttributes)for(const k in ge.morphAttributes)for(const a of ge.morphAttributes[k])cpu+=a.array.byteLength;}
  let tex=0;for(const t of texs){const im=t.image;const w=(im&&(im.width||im.videoWidth))||0,h=(im&&(im.height||im.videoHeight))||0;tex+=w*h*4*(t.generateMipmaps&&!t.isDataTexture?1.33:1);}
  out.sceneGeoCpu=cpu;out.sceneGeos=geos.size;out.texEst=tex;out.shadows=shadows;
  if(gf)gf.reads=r0;out.freed=gf?{...gf}:null;const cs=f.comic&&f.comic.stats;out.comicPx=cs?[cs.width,cs.height]:null;return out;}).catch(e=>({err:String(e).slice(0,120)}));
 const p=rss(browserPid);
 const px=g.canvasPx?g.canvasPx[0]*g.canvasPx[1]:0,shadowB=(g.shadows||[]).filter(s=>s[2]).reduce((a,s)=>a+s[0]*s[1]*8,0);
 const row={tag,s:Math.round((Date.now()-t0)/1000),heap:MB(heap.usedSize),geoCpu:MB(g.sceneGeoCpu||0),tex:MB(g.texEst||0),geos:g.mem&&g.mem.geometries,texs:g.mem&&g.mem.textures,progs:g.programs,
  canvas:g.canvasPx?g.canvasPx.join('x'):'-',ratio:g.ratio,rtCanvasMB:MB(px*12),rtComicMB:MB(px*12)/* targetNo RGBA8+F32 depth (8 B) + post RGBA8 (4 B) at aa=post */,shadowMB:MB(shadowB),
  ctx:g.contexts,live:g.live,detached:g.detached,canvases:g.canvases,lost:g.lost,freedMB:g.freed?MB(g.freed.freedBytes):0,reads:g.freed?g.freed.reads:0,rendRSS:MB(p.renderer),gpuRSS:MB(p.gpu),room:g.room,err:g.err};
 console.log(JSON.stringify(row));return row;}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info','--js-flags=--expose-gc','--km-tag='+process.pid]});
 const bpid=(()=>{try{return +execSync('pgrep -o -f km-tag='+process.pid,{encoding:'utf8'}).trim().split('\n')[0];}catch{return 0;}})();
 const ctx=await browser.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,isMobile:true,hasTouch:true});
 await ctx.addInitScript(HOOK);
 await ctx.addInitScript(()=>{try{sessionStorage.setItem('fi2-in-game','1');localStorage.setItem('fi2-welcome-v1','completed');localStorage.setItem('fi2-save-deleted-v1','device-specs');}catch{}});
 const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message.slice(0,140)));
 const cdp=await ctx.newCDPSession(page);const rows=[],t0=Date.now();const S=async tag=>{const r=await sample(page,cdp,bpid,tag,t0);rows.push(r);if(cdp)await cdp.send('HeapProfiler.enable').catch(()=>{});};
 const island=async(from='arcade',pos={x:80,z:-40})=>{await page.evaluate(p=>sessionStorage.setItem('fi2-arcade-departure-v1',JSON.stringify({version:1,x:p.x,z:p.z,yaw:0,ride:'walk',flightHeight:0})),pos).catch(()=>{});
  await page.goto(`${BASE}/play?from=${from}&${Q}`,{timeout:300000,waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__fi2&&window.__fi2.teleport&&window.__fi2.renderer&&!document.querySelector('[data-island-return-loading]'),null,{timeout:300000});
  await page.waitForTimeout(6000);for(let i=0;i<5;i++){if(!await page.locator('dialog[open]').count())break;await page.keyboard.press('Escape');await page.waitForTimeout(300);}};
 const esc=async(n=4)=>{for(let i=0;i<n;i++){await page.keyboard.press('Escape');await page.waitForTimeout(350);}};
 const walk=async pts=>{for(const [x,z] of pts){await page.evaluate(([x,z])=>window.__fi2.teleport(x,z,0),[x,z]).catch(()=>{});await page.keyboard.down('w');await page.waitForTimeout(2500);await page.keyboard.up('w');}};
 try{
  await page.goto(`${BASE}/play?from=arcade&${Q}`,{timeout:300000,waitUntil:'domcontentloaded'});await page.waitForTimeout(500);
  await island();await page.waitForTimeout(15000);await S('load');
  for(let round=1;round<=ROUNDS;round++){
   await walk([[80,-40],[0,0],[-60,40],[40,120],[150,60],[220,-120],[-120,-80],[300,-250],[500,-150],[60,200]]);await S(`walk${round}`);
   await page.evaluate(()=>window.__fi2.selectRide('jetpack')).catch(()=>{});await page.keyboard.down('w');await page.keyboard.down(' ');await page.waitForTimeout(8000);await page.keyboard.up(' ');await page.waitForTimeout(8000);await page.keyboard.up('w');
   await page.evaluate(()=>window.__fi2.selectRide('walk')).catch(()=>{});await S(`fly${round}`);
   await page.evaluate(()=>window.__fi2.openFishing('south-pier')).catch(()=>{});await page.waitForTimeout(8000);await S(`fishing-open${round}`);await esc();await page.waitForTimeout(3000);await S(`fishing-closed${round}`);
   for(const id of ['plaza','beach']){await page.evaluate(id=>window.__fi2.openVending(id),id).catch(()=>{});await page.waitForTimeout(5000);await esc();}await S(`vending${round}`);
   const mapBtn=page.locator('button[aria-label*="map" i], [data-hud-map], button:has-text("Map")').first();if(await mapBtn.count()){await mapBtn.click({timeout:3000}).catch(()=>{});await page.waitForTimeout(3000);await S(`map-open${round}`);await esc();}
   const dove=await (async()=>{try{await page.evaluate(()=>window.__fi2.teleport(309,-291,0));await page.waitForFunction(()=>window.__fi2.dive.session.state.near,null,{timeout:30000});
    await page.waitForFunction(()=>window.__fi2.dive.start()||window.__fi2.dive.diving,null,{timeout:30000,polling:500});await page.waitForFunction(()=>window.__fi2.dive.diving&&window.__fi2.dive.room,null,{timeout:30000});return true;}catch{return false;}})();
   if(dove){await page.waitForTimeout(6000);await S(`dive-in${round}`);await page.evaluate(()=>{const d=window.__fi2.dive;(d.surface||d.leave||d.exit||d.end||(()=>{}))();}).catch(()=>{});await esc();await page.waitForFunction(()=>!window.__fi2.dive.diving,null,{timeout:30000}).catch(()=>{});await page.waitForTimeout(4000);await S(`dive-out${round}`);}
   for(const [room,from] of [['/konbini?door=main','konbini'],['/museum','museum'],['/arcade','arcade'],['/shop','shop']]){
    await page.goto(`${BASE}${room}${room.includes('?')?'&':'?'}${Q}`,{timeout:300000,waitUntil:'domcontentloaded'});await page.waitForTimeout(12000);await S(`in-${from}${round}`);
    await island(from);await page.waitForTimeout(4000);await S(`back-${from}${round}`);}
  }
 }catch(e){console.log('ERROR',String(e).slice(0,200));}
 console.log('SUMMARY',JSON.stringify({label:LABEL,errors:[...new Set(errors)].slice(0,8)}));
 await browser.close();
})();
