// Load-crash probe (Nov 30 2026, audit/LOADCRASH-NOV30.md). Playwright WebKit with an iPhone descriptor loads /play, taps through
// to the game and reports: self-navigations, page errors, WebGL allocation totals (textures, renderbuffers, buffers, programs),
// and optionally saves every JS file for a syntax scan.
// Usage: node scripts/loadcrash-probe.cjs <base-url> <mode: normal|throw|quota> [query] [saveDir]
const {webkit,devices}=require('playwright');const fs=require('fs'),path=require('path');
const [base='https://futbolisland.app',mode='normal',query='',saveDir='']=process.argv.slice(2);
const INIT_STORAGE={
 throw:`for(const k of ['localStorage','sessionStorage'])try{Object.defineProperty(window,k,{configurable:true,get(){throw new DOMException('The operation is insecure.','SecurityError');}});}catch(e){}`,
 quota:`try{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('QuotaExceededError','QuotaExceededError');};}catch(e){}`,
 normal:''}[mode];
const GL=`(()=>{const st=window.__glStat={tex:0,texBytes:0,rb:0,rbBytes:0,buf:0,bufBytes:0,prog:0,fb:0,maxTex:0,contexts:0,canvasMax:0,lost:0,exts:[]};
 const bpp=(f,t)=>t===0x1406?16:t===0x140B||t===0x8D61?8:4;
 for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){if(!C)continue;const P=C.prototype;
  const w=(n,f)=>{const o=P[n];if(o)P[n]=function(...a){try{f.apply(this,a);}catch(e){}return o.apply(this,a);};};
  w('texImage2D',function(t,l,i,a,b,c,d,e){if(typeof a==='number'&&typeof b==='number'&&l===0){st.texBytes+=a*b*4;st.maxTex=Math.max(st.maxTex,a,b);}else if(a&&a.width){st.texBytes+=a.width*a.height*4;st.maxTex=Math.max(st.maxTex,a.width,a.height);}});
  w('texStorage2D',function(t,lv,f,wd,ht){st.texBytes+=wd*ht*4*(lv>1?1.33:1);st.maxTex=Math.max(st.maxTex,wd,ht);});
  w('texImage3D',function(t,l,i,wd,ht,dp){if(typeof wd==='number')st.texBytes+=wd*ht*dp*4;});
  w('createTexture',()=>st.tex++);w('createProgram',()=>st.prog++);w('createFramebuffer',()=>st.fb++);w('createBuffer',()=>st.buf++);w('createRenderbuffer',()=>st.rb++);
  w('renderbufferStorage',function(t,f,wd,ht){st.rbBytes+=wd*ht*4;});
  w('renderbufferStorageMultisample',function(t,s,f,wd,ht){st.rbBytes+=wd*ht*4*s;});
  w('bufferData',function(t,d){st.bufBytes+=typeof d==='number'?d:(d&&d.byteLength)||0;});
  w('getExtension',function(n){st.exts.push(n);});
 }
 const gc=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){const c=gc.call(this,t,...a);if(c&&/webgl/.test(t)&&!this.__counted){this.__counted=1;st.contexts++;this.addEventListener('webglcontextlost',()=>st.lost++);}
  try{st.canvasMax=Math.max(st.canvasMax,this.width*this.height);}catch(e){}return c;};
})();`;
(async()=>{
 const server=await webkit.launchServer();const root=server.process().pid;const browser=await webkit.connect(server.wsEndpoint());
 const {execSync}=require('child_process');let rssMax=0,rssWeb=0;let rssGpu=0,rssLast=0;const tl=[],marks=[];const rss=()=>{try{for(const l of execSync('ps -axo rss=,command=').toString().split('\n')){if(!l.includes('ms-playwright/webkit'))continue;const v=parseInt(l);if(/WebContent/.test(l)){rssWeb=Math.max(rssWeb,v);rssLast=v;tl.push(Math.round(v/1024));}else if(/WebKit\.GPU/.test(l))rssGpu=Math.max(rssGpu,v);}}catch(e){}};const rssT=setInterval(rss,500);const ctx=await browser.newContext({...devices['iPhone 13']});
 const NOWS=process.env.BLOCK_WS?`window.WebSocket=function(){throw new DOMException('blocked','SecurityError');};`:'';
 await ctx.addInitScript(INIT_STORAGE+GL+NOWS);
 const wsSeen=[],media=[];
 const page=await ctx.newPage();page.on('response',async r=>{const ct=r.headers()['content-type']||'';if(/audio|video|octet|mpeg|mp4|ogg|wasm|model|gltf|glb|ktx|basis/.test(ct)||/\.(m4a|mp3|ogg|wav|glb|gltf|ktx2|bin|mp4|webm)(\?|$)/.test(r.url())){let n=+(r.headers()['content-length']||0);if(!n){try{n=(await r.body()).length}catch(e){}}media.push([r.url().replace(/^https?:\/\/[^/]+/,'').slice(-60),ct.slice(0,12),Math.round(n/1024)]);}});page.on('websocket',w=>wsSeen.push(w.url().slice(0,60)));const navs=[],errs=[],js=[];const t0=Date.now();
 page.on('framenavigated',f=>{if(f===page.mainFrame())navs.push(((Date.now()-t0)/1000).toFixed(1)+'s '+f.url().replace(base,''));});
 page.on('pageerror',e=>errs.push('pageerror '+String(e.message).slice(0,200)));
 page.on('console',m=>{if(m.type()==='error')errs.push('console '+m.text().slice(0,160));});
 page.on('crash',()=>errs.push('PAGE CRASH'));
 if(saveDir)page.on('response',async r=>{const u=r.url();if(/\.js(\?|$)/.test(u)&&u.includes('/_next/')){try{const b=await r.body();const f=path.join(saveDir,u.split('/').pop().split('?')[0]);fs.writeFileSync(f,b);js.push(f);}catch(e){}}});
 const url=base+'/play'+(query?'?'+query:'');
 await page.goto(url,{waitUntil:'load',timeout:90000}).catch(e=>errs.push('goto '+e.message.slice(0,120)));
 const click=async(sel)=>{try{const l=page.locator(sel).first();if(await l.isVisible({timeout:1500}))await l.click({timeout:3000});return true;}catch{return false;}};
 await page.waitForTimeout(3000);
 marks.push('title@'+tl.length);await click('[data-title-start]');await page.waitForTimeout(1500);
 for(let i=0;i<12;i++){
  if(await page.locator('[data-job-wallet]').count().catch(()=>0))break;
  for(const t of ['Get my code','I saved it','Play'])await click(`button:has-text("${t}")`);
  await page.waitForTimeout(2500);
 }
 marks.push('ingame@'+tl.length);await page.waitForTimeout(15000);
 const inGame=await page.locator('[data-job-wallet]').count().catch(()=>-1);
 const st=await page.evaluate(()=>{const s=window.__glStat||{};return {...s,exts:[...new Set(s.exts||[])].join(','),url:location.href,dpr:devicePixelRatio,heap:performance.memory?performance.memory.usedJSHeapSize:null};}).catch(e=>({err:e.message}));
 console.log(JSON.stringify({mode,query,inGame,navs,errs:errs.slice(0,12),gl:{...st,texMB:+(st.texBytes/1048576).toFixed(1),rbMB:+(st.rbBytes/1048576).toFixed(1),bufMB:+(st.bufBytes/1048576).toFixed(1)},jsSaved:js.length},null,1));
 clearInterval(rssT);console.log('ws',JSON.stringify(wsSeen));console.log('timeline(0.5s)',marks.join(' '),tl.filter((_,i)=>i%4===0).join(' '));console.log('media n',media.length,'KB',media.reduce((a,m)=>a+m[2],0));for(const m of media.sort((a,b)=>b[2]-a[2]).slice(0,25))console.log(' ',m.join(' '));console.log('RSS max MB WebContent',(rssWeb/1024).toFixed(0),'GPU',(rssGpu/1024).toFixed(0),'settled',(rssLast/1024).toFixed(0));
 await browser.close();await server.close();
})();
