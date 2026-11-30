// Memory at the tap on Play (Nov 30 2026, MEMPROBE-NOV30.md). Needs `next start` on PORT (production build, comic default).
//   PORT=9358 Q='res=3' WHO=fresh|returning node memprobe-load.cjs <label>
// Phone 393x852 DPR 3 touch, iPhone UA, headless Chrome (Metal via ANGLE). Title -> settle 8 s -> tap Play (fresh: Start, Get my
// code, I saved it, Play; returning: seeded save code -> Play) -> until [data-job-wallet] (interactive) -> +30 s, sampled ~250 ms:
// JS heap (Performance.getMetrics JSHeapUsedSize), phys_footprint (+ _peak) of the renderer and GPU processes (footprint -p, pids from
// CDP SystemInfo.getProcessInfo), and the WebGL bytes the page allocated (init-script wrap of tex*/renderbuffer*/bufferData,
// minus deletes) + the default framebuffer (canvas w*h*12: 2 colour + depth, no MSAA; *4x if antialias).
const {chromium}=require('/Users/khoado/Desktop/Warp Claude Projects/futbol-island/node_modules/playwright');const {execSync}=require('child_process');
const E=process.env,BASE=`http://localhost:${E.PORT||9358}`,Q=E.Q||'',WHO=E.WHO||'fresh',LABEL=process.argv[2]||`${Q||'default'}-${WHO}`,AFTER=+(E.AFTER||30000);
const MB=b=>Math.round(b/1048576*10)/10;
setTimeout(()=>{console.error('timeout');process.exit(2);},600000);
const HOOK=()=>{const P=WebGL2RenderingContext.prototype,P1=WebGLRenderingContext.prototype;const reg=new Map();let ctxN=0;const W=window.__mp={reg,bytes:0,peak:0,peakTop:null,ctx:[]};
 const BPP={0x8058:4,0x8C43:4,0x881A:8,0x8814:16,0x81A6:4,0x8CAC:4,0x88F0:4,0x8CAD:8,0x81A5:2,0x8229:1,0x822B:2,0x822D:2,0x822E:4,0x8051:4,0x8D62:2,0x8C3A:4,0x8059:4,0x8F97:4,0x8230:8,0x822F:4,0x8056:2,0x8057:2,0x8D48:1,0x881B:8,0x8815:16};
 const tsz=t=>t===0x1406||t===0x1405||t===0x1404?4:t===0x140B||t===0x8D61||t===0x1403||t===0x1402?2:t===0x84FA||t===0x8368||t===0x8C3B?4:1;
 const bpp=(ifmt,fmt,type)=>{if(BPP[ifmt])return BPP[ifmt];const ch=fmt===0x1908?4:fmt===0x1907?4:fmt===0x8227?2:(fmt===0x1902||fmt===0x84F9)?1:1;if(fmt===0x1902||fmt===0x84F9)return type===0x1403?2:4;return ch*tsz(type);};
 const id=gl=>gl.__mpId||(gl.__mpId=++ctxN);
 const put=(gl,obj,key,bytes,info)=>{if(!obj)return;let m=reg.get(obj);if(!m){m={ctx:id(gl),levels:new Map(),info};reg.set(obj,m);}const old=m.levels.get(key)||0;m.levels.set(key,bytes);m.info=info;W.bytes+=bytes-old;
  if(W.bytes>W.peak){W.peak=W.bytes;W.peakAt=performance.now();W.peakDirty=true;}};
 const drop=obj=>{const m=obj&&reg.get(obj);if(!m)return;for(const b of m.levels.values())W.bytes-=b;reg.delete(obj);};
 const texB=(gl,t)=>gl.getParameter(t===0x8513||(t>=0x8515&&t<=0x851A)?0x8514:t===0x806F?0x806A:t===0x8C1A?0x8C1D:0x8069);
 const srcWH=s=>[s.videoWidth||s.naturalWidth||s.displayWidth||s.width||0,s.videoHeight||s.naturalHeight||s.displayHeight||s.height||0];
 for(const pr of [P,P1]){
  const ti=pr.texImage2D;pr.texImage2D=function(t,lv,ifmt,...a){let w,h,f,ty;if(a.length>=6){[w,h,,f,ty]=a;}else{[f,ty]=a;[w,h]=srcWH(a[2]||{});}
   const b=w*h*bpp(ifmt,f,ty);put(this,texB(this,t),`${t}:${lv}`,b,{k:'tex',w,h,ifmt,f,ty,src:a.length<6?(a[2]&&a[2].constructor&&a[2].constructor.name):'data'});return ti.call(this,t,lv,ifmt,...a);};
  const ct=pr.compressedTexImage2D;if(ct)pr.compressedTexImage2D=function(t,lv,ifmt,w,h,bd,data,...r){put(this,texB(this,t),`${t}:${lv}`,data&&data.byteLength||w*h,{k:'ctex',w,h,ifmt});return ct.call(this,t,lv,ifmt,w,h,bd,data,...r);};
  const rs=pr.renderbufferStorage;pr.renderbufferStorage=function(t,ifmt,w,h){put(this,this.getParameter(0x8CA7),'rb',w*h*(BPP[ifmt]||4),{k:'rb',w,h,ifmt,s:0});return rs.call(this,t,ifmt,w,h);};
  const bd=pr.bufferData;pr.bufferData=function(t,s,...r){const n=typeof s==='number'?s:(s&&s.byteLength)||0;put(this,this.getParameter(t===0x8893?0x8895:t===0x8892?0x8894:t===0x8A11?0x8A28:0x8894),'buf',n,{k:'buf',t});return bd.call(this,t,s,...r);};
  const dt=pr.deleteTexture;pr.deleteTexture=function(o){drop(o);return dt.call(this,o);};const dr=pr.deleteRenderbuffer;pr.deleteRenderbuffer=function(o){drop(o);return dr.call(this,o);};
  const db=pr.deleteBuffer;pr.deleteBuffer=function(o){drop(o);return db.call(this,o);};}
 const ts=P.texStorage2D;P.texStorage2D=function(t,lv,ifmt,w,h){let b=0,x=w,y=h;for(let i=0;i<lv;i++){b+=x*y*(BPP[ifmt]||4);x=Math.max(1,x>>1);y=Math.max(1,y>>1);}if(t===0x8513)b*=6;put(this,texB(this,t),'s',b,{k:'tex',w,h,ifmt,lv,st:1});return ts.call(this,t,lv,ifmt,w,h);};
 const ts3=P.texStorage3D;P.texStorage3D=function(t,lv,ifmt,w,h,d){put(this,texB(this,t),'s3',w*h*d*(BPP[ifmt]||4)*(lv>1?1.33:1),{k:'tex3',w,h,d,ifmt});return ts3.call(this,t,lv,ifmt,w,h,d);};
 const ti3=P.texImage3D;P.texImage3D=function(t,lv,ifmt,w,h,d,bd,f,ty,...r){put(this,texB(this,t),`3:${lv}`,w*h*d*bpp(ifmt,f,ty),{k:'tex3',w,h,d,ifmt});return ti3.call(this,t,lv,ifmt,w,h,d,bd,f,ty,...r);};
 const rsm=P.renderbufferStorageMultisample;P.renderbufferStorageMultisample=function(t,s,ifmt,w,h){put(this,this.getParameter(0x8CA7),'rb',w*h*(BPP[ifmt]||4)*Math.max(1,s),{k:'rb',w,h,ifmt,s});return rsm.call(this,t,s,ifmt,w,h);};
 const gc=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,o,...r){const c=gc.call(this,type,o,...r);if(c&&/webgl/.test(String(type))&&!W.ctx.some(e=>e.gl===c)){id(c);W.ctx.push({gl:c,cv:new WeakRef(this),aa:!!(o&&o.antialias!==false)});}return c;};
 W.top=(n=10)=>{const rows=[];for(const [o,m] of W.reg){let b=0;for(const v of m.levels.values())b+=v;rows.push({b,ctx:m.ctx,...m.info});}rows.sort((a,b)=>b.b-a.b);
  const by={};for(const r of rows){by[r.k]=(by[r.k]||0)+r.b;}return {top:rows.slice(0,n),by,count:rows.length};};
 W.fb=()=>{let b=0;const list=[];for(const e of W.ctx){const c=e.cv.deref();if(!c||e.gl.isContextLost())continue;const aa=e.gl.getContextAttributes()?.antialias;const px=c.width*c.height;const fb=px*(aa?4*4+4*4+4:12);/* aa: 4x MSAA colour+depth + resolved colour pair (rough) */b+=fb;list.push({ctx:e.gl.__mpId,w:c.width,h:c.height,aa,fb});}return {b,list};};
 setInterval(()=>{if(W.peakDirty&&W.bytes>=W.peak*0.999){W.peakDirty=false;W.peakTop=W.top(10);W.peakFb=W.fb();}},200);
};
const fmtName=f=>({0x8058:'RGBA8',0x8C43:'SRGB8_A8',0x881A:'RGBA16F',0x8814:'RGBA32F',0x81A6:'DEPTH24',0x8CAC:'DEPTH32F',0x88F0:'D24S8',0x81A5:'DEPTH16',0x1908:'RGBA',0x1907:'RGB',0x1902:'DEPTH',0x8229:'R8',0x822B:'RG8',0x1903:'RED',0x84F9:'DEPTH_STENCIL',0x822E:'R32F',0x822D:'R16F'})[f]||('0x'+(f||0).toString(16));
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=metal','--enable-precise-memory-info','--ignore-gpu-blocklist']});
 const bcdp=await browser.newBrowserCDPSession();
 const ctx=await browser.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,isMobile:true,hasTouch:true,
  userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'});
 await ctx.addInitScript(HOOK);
 if(WHO==='returning')await ctx.addInitScript(()=>{try{localStorage.setItem('fi2-save-code-v1','happy-blue-tiger-427');localStorage.setItem('fi2-welcome-v1','completed');localStorage.setItem('fi2-last-visit-day-v1','2026-11-29');}catch{}});
 const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message.slice(0,140)));let crashed=false;page.on('crash',()=>{crashed=true;});
 const cdp=await ctx.newCDPSession(page);await cdp.send('Performance.enable');
 const pids=async()=>{const r=await bcdp.send('SystemInfo.getProcessInfo').catch(()=>({processInfo:[]}));const out={renderer:[],gpu:[]};for(const p of r.processInfo){if(p.type==='renderer')out.renderer.push(p.id);else if(/gpu/i.test(p.type))out.gpu.push(p.id);}return out;};
 const fp=pid=>{try{const s=execSync(`footprint -p ${pid} 2>/dev/null | grep -E "phys_footprint(_peak)?:"`,{encoding:'utf8'});const v=[...s.matchAll(/phys_footprint(_peak)?:\s+([\d.]+)\s+(KB|MB|GB|B)/g)].map(m=>+m[2]*({B:1,KB:1024,MB:1048576,GB:1073741824}[m[3]]));return {now:v[0]||0,peak:v[1]||0};}catch{return {now:0,peak:0};}};
 const rows=[],os=[];let T0=0,osOn=true,P={renderer:[],gpu:[]};
 const {exec}=require('child_process');const fpA=pid=>new Promise(res=>exec(`footprint -p ${pid} 2>/dev/null | grep -E "phys_footprint(_peak)?:"`,(e,s)=>{const v=[...String(s||'').matchAll(/phys_footprint(_peak)?:\s+([\d.]+)\s+(KB|MB|GB|B)/g)].map(m=>+m[2]*({B:1,KB:1024,MB:1048576,GB:1073741824}[m[3]]));res({now:v[0]||0,peak:v[1]||0});}));
 const osLoop=(async()=>{let k=0;while(osOn){if(k++%8===0)P=await pids();const t=T0?Math.round(performance.now()-T0):-1;let rn=0,rp=0,gn=0,gp=0;
  const fr=await Promise.all([...P.renderer.map(fpA)]),fg=await Promise.all([...P.gpu.map(fpA)]);for(const f of fr){rn+=f.now;rp+=f.peak;}for(const f of fg){gn+=f.now;gp+=f.peak;}
  os.push({t,rend:MB(rn),rendPk:MB(rp),gpu:MB(gn),gpuPk:MB(gp)});await new Promise(r=>setTimeout(r,250));}})();
 const sample=async tag=>{const m=await cdp.send('Performance.getMetrics').catch(()=>({metrics:[]}));const heap=(m.metrics.find(x=>x.name==='JSHeapUsedSize')||{}).value||0;
  const g=await page.evaluate(()=>{const W=window.__mp;return W?{gl:W.bytes,fb:W.fb().b}:{gl:0,fb:0};}).catch(()=>({gl:0,fb:0}));
  const o=os[os.length-1]||{rend:0,rendPk:0,gpu:0,gpuPk:0};
  const row={tag,t:T0?Math.round(performance.now()-T0):0,heap:MB(heap),gl:MB(g.gl),fb:MB(g.fb),rend:o.rend,rendPk:o.rendPk,gpu:o.gpu,gpuPk:o.gpuPk};rows.push(row);return row;};
 const vis=async sel=>{const l=page.locator(sel).first();return (await l.count())&&await l.isVisible().catch(()=>false)?l:null;};
 try{
  await page.goto(`${BASE}/play${Q?'?'+Q:''}`,{timeout:300000,waitUntil:'load'});
  await page.waitForTimeout(8000);
  let title=[];for(let i=0;i<8;i++){title.push(await sample('title'));await page.waitForTimeout(250);}
  const titleTop=await page.evaluate(()=>window.__mp.top(5)).catch(()=>null);
  // to the last Play tap
  if(WHO==='fresh'){const s=await vis('[data-title-start]');if(s)await s.tap();
   for(let i=0;i<40;i++){await page.waitForTimeout(500);const b=await vis('button:has-text("Get my code")')||await vis('button:has-text("I saved it")');if(b){await b.tap().catch(()=>{});continue;}
    if(await vis('[data-title-card] [data-landing-play]'))break;}}
  const play=await vis('[data-title-card] [data-landing-play]');
  const titleRow=rows[rows.length-1];await page.evaluate(()=>{window.__mpTap=performance.now();});T0=performance.now();
  if(play)await play.tap().catch(()=>{});else console.error('no Play button found');
  let tI=0;const t1=performance.now();
  while(performance.now()-t1<240000&&!crashed){await sample(tI?'game':'load');if(!tI){if(await page.locator('[data-job-wallet]').count()){tI=Math.round(performance.now()-T0);}else{const p2=await vis('[data-title-card] [data-landing-play]');if(p2&&(performance.now()-T0)>3000)await p2.tap().catch(()=>{});}}
   if(tI&&performance.now()-T0>tI+AFTER)break;await page.waitForTimeout(150);}
  const fin=await page.evaluate(()=>{const W=window.__mp,f=window.__fi2,r=f&&f.renderer;return {top:W.top(10),fb:W.fb(),peak:W.peak,peakAtMs:W.peakAt-(window.__mpTap||0),peakTop:W.peakTop,peakFb:W.peakFb,info:r?{...r.info.memory,ratio:r.getPixelRatio(),canvas:[r.domElement.width,r.domElement.height]}:null,ctxs:W.ctx.length};}).catch(e=>({err:String(e).slice(0,200)}));
  const g=rows.filter(r=>r.tag!=='title'),last=g.filter(r=>r.t>=(tI+AFTER-5000));const med=k=>{const s=last.map(r=>r[k]).sort((a,b)=>a-b);return s[s.length>>1];};const mx=k=>Math.max(...g.map(r=>r[k]));
  osOn=false;await osLoop;const og=os.filter(r=>r.t>=0),ol=og.filter(r=>r.t>=tI+AFTER-5000),omed=(a,k)=>{const v=a.map(r=>r[k]).sort((x,y)=>x-y);return v[v.length>>1];},omx=k=>Math.max(...og.map(r=>r[k]));
  const tl=k=>{const s=title.map(r=>r[k]).sort((a,b)=>a-b);return s[s.length>>1];};
  const sum={label:LABEL,Q,WHO,crashed,interactiveMs:tI,samples:g.length,title:{heap:tl('heap'),gl:tl('gl'),rend:omed(os.filter(r=>r.t<0).slice(-6),'rend'),gpu:omed(os.filter(r=>r.t<0).slice(-6),'gpu')},
   osSamples:og.length,osPeakAtMs:(og.find(r=>r.rend+r.gpu===Math.max(...og.map(x=>x.rend+x.gpu)))||{}).t,
   peak:{heap:mx('heap'),gl:MB(fin.peak||0),glSampled:mx('gl'),rend:omx('rend'),rendPkOS:omx('rendPk'),gpu:omx('gpu'),gpuPkOS:omx('gpuPk'),'rend+gpu':Math.round(Math.max(...og.map(r=>r.rend+r.gpu)))},
   settled:{heap:med('heap'),gl:med('gl'),fb:med('fb'),rend:omed(ol,'rend'),gpu:omed(ol,'gpu'),'rend+gpu':Math.round(omed(ol,'rend')+omed(ol,'gpu'))},
   info:fin.info,ctxs:fin.ctxs,by:fin.top&&Object.fromEntries(Object.entries(fin.top.by).map(([k,v])=>[k,MB(v)])),count:fin.top&&fin.top.count,
   top:fin.top&&fin.top.top.map(r=>`${MB(r.b)}MB ${r.k} ${r.w}x${r.h}${r.d?'x'+r.d:''} ${fmtName(r.ifmt)}${r.s?' s'+r.s:''}${r.lv?' lv'+r.lv:''}${r.src&&r.src!=='data'?' '+r.src:''} c${r.ctx}`),
   fbList:fin.fb&&fin.fb.list,peakAtMsAfterTap:Math.round(fin.peakAtMs||0),
   peakBy:fin.peakTop&&Object.fromEntries(Object.entries(fin.peakTop.by).map(([k,v])=>[k,MB(v)])),peakFb:fin.peakFb&&MB(fin.peakFb.b),
   peakTopList:fin.peakTop&&fin.peakTop.top.slice(0,6).map(r=>`${MB(r.b)}MB ${r.k} ${r.w}x${r.h} ${fmtName(r.ifmt)} c${r.ctx}`),
   titleTop:titleTop&&titleTop.top.map(r=>`${MB(r.b)}MB ${r.k} ${r.w}x${r.h} ${fmtName(r.ifmt)}`),titleBy:titleTop&&Object.fromEntries(Object.entries(titleTop.by).map(([k,v])=>[k,MB(v)])),errors:errors.slice(0,3)};
  // MEMLOAD (Nov 30): boot marks after the tap, and the footprint after a forced GC (what is live, not garbage).
  sum.marks=await page.evaluate(()=>{const t=window.__mpTap||0,o={};for(const m of performance.getEntriesByType('mark'))if(m.name.startsWith('fi:')&&m.startTime>=t-60000)o[m.name.slice(3)]=Math.round(m.startTime-t);return o;}).catch(()=>null);
  sum.frame0=sum.marks&&sum.marks['town:frame0-end'];
  await cdp.send('HeapProfiler.collectGarbage').catch(()=>{});await page.waitForTimeout(3000);
  {const P2=await pids();let r=0,g=0;for(const id of P2.renderer)r+=fp(id).now;for(const id of P2.gpu)g+=fp(id).now;sum.afterGC={rend:MB(r),gpu:MB(g),'rend+gpu':Math.round(MB(r+g))};}
  require('fs').writeFileSync(`/tmp/memprobe-${LABEL}.json`,JSON.stringify({sum,rows,os},null,0));
  console.log(JSON.stringify(sum));
 }finally{osOn=false;await Promise.race([browser.close(),new Promise(r=>setTimeout(r,8000))]);}
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
