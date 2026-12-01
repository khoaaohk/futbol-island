// PREBUILT probe (Nov 30 2026, integration lane 2; a copy of memupload.cjs + typed-array bytes allocated, whole-session peak, JS heap at
// interactive): PORT=9433 Q='prebuilt=1' node scripts/memprebuilt.cjs <label>
// MEM_UPLOAD probe (Nov 30 2026, lane B item 4): GPU uploads per frame after the Play tap. Needs `next start` on PORT (comic default).
//   PORT=9385 Q='mem_upload=0' WHO=fresh|returning node scripts/memupload.cjs <label>
// Phone 393x852 DPR 3 touch, iPhone UA, headless Chrome (Metal via ANGLE). Wraps bufferData / bufferSubData / texImage2D / texSubImage2D /
// texStorage2D / texImage3D / compressedTexImage2D / linkProgram. Each call is put in a BUCKET: one animation frame (calls made inside a
// requestAnimationFrame callback, keyed by its timestamp) or one task outside a frame (timers, compileAsync polls, initTexture slices).
// Each byte is also tagged with the framebuffer bound when it was uploaded: 'screen', or the bound target's colour size ('rt WxH'), so
// the pass that caused it shows (the sun's shadow map 1024², the scrolling cache 1536², the ink / composite targets at the canvas size).
// Out: max bytes in one bucket, the first 120 frames after the tap, the renderer / GPU-process footprint peak (footprint -p, as
// memprobe-load.cjs), the longest task (PerformanceObserver longtask), tap -> first frame (fi:town:frame0-end) -> [data-job-wallet].
const {chromium}=require('/Users/khoado/Desktop/Warp Claude Projects/futbol-island/node_modules/playwright');const {exec}=require('child_process');
const E=process.env,BASE=`http://localhost:${E.PORT||9385}`,Q=E.Q||'',WHO=E.WHO||'fresh',LABEL=process.argv[2]||`${Q||'default'}-${WHO}`,AFTER=+(E.AFTER||15000);
const MB=b=>Math.round(b/1048576*10)/10;
setTimeout(()=>{console.error('timeout');process.exit(2);},600000);
const HOOK=()=>{
 const W=window.__mu={buckets:[],tap:0,long:[],fbInfo:new WeakMap(),texWH:new WeakMap(),fb:null};let cur=null,frameTs=-1,taskOpen=false,inRaf=false;
 const bucket=()=>{if(inRaf){if(!cur||cur.ts!==frameTs){cur={k:'f',ts:frameTs,t:performance.now(),buf:0,tex:0,links:0,by:{}};W.buckets.push(cur);}return cur;}
  if(!taskOpen||!cur||cur.k!=='t'){taskOpen=true;setTimeout(()=>{taskOpen=false;},0);cur={k:'t',t:performance.now(),buf:0,tex:0,links:0,by:{}};W.buckets.push(cur);}return cur;};
 const raf=window.requestAnimationFrame.bind(window);
 window.requestAnimationFrame=function(cb){return raf(ts=>{const was=inRaf;inRaf=true;frameTs=ts;try{return cb(ts);}finally{inRaf=was;}});};
 const tag=()=>{const f=W.fb;if(!f)return 'screen';const i=W.fbInfo.get(f);return i?'rt '+i:'rt ?';};
 const add=(kind,n)=>{const b=bucket();b[kind]+=n;const k=kind+':'+tag();b.by[k]=(b.by[k]||0)+n;};
 const BPP={0x8058:4,0x8C43:4,0x881A:8,0x8814:16,0x81A6:4,0x8CAC:4,0x88F0:4,0x81A5:2,0x8229:1,0x822B:2,0x822D:2,0x822E:4,0x8051:4};
 const bpp=(ifmt,type)=>BPP[ifmt]||(type===0x1406?16:type===0x140B?8:4);
 const texB=(gl,t)=>gl.getParameter(t===0x8513||(t>=0x8515&&t<=0x851A)?0x8514:t===0x806F?0x806A:t===0x8C1A?0x8C1D:0x8069);
 const wh=s=>[s.videoWidth||s.naturalWidth||s.displayWidth||s.width||0,s.videoHeight||s.naturalHeight||s.displayHeight||s.height||0];
 for(const P of [WebGL2RenderingContext.prototype,WebGLRenderingContext.prototype]){
  const bd=P.bufferData;P.bufferData=function(t,s,...r){add('buf',typeof s==='number'?s:(s&&s.byteLength)||0);return bd.call(this,t,s,...r);};
  const bs=P.bufferSubData;P.bufferSubData=function(t,o,s,so,len,...r){const n=s&&s.byteLength||0;add('buf',len?len*(s.BYTES_PER_ELEMENT||1):so?n-so*(s.BYTES_PER_ELEMENT||1):n);return bs.call(this,t,o,s,so,len,...r);};
  const ti=P.texImage2D;P.texImage2D=function(t,lv,ifmt,...a){let w,h,ty;if(a.length>=6){[w,h,,,ty]=a;}else{ty=a[1];[w,h]=wh(a[2]||{});}
   if(lv===0)W.texWH.set(texB(this,t),w+'x'+h);if(a.length<6||a[5]!=null)add('tex',w*h*bpp(ifmt,ty));return ti.call(this,t,lv,ifmt,...a);};
  const tsi=P.texSubImage2D;P.texSubImage2D=function(t,lv,x,y,...a){let w,h,ty;if(a.length>=5){[w,h,,ty]=a;}else{ty=a[1];[w,h]=wh(a[2]||{});}add('tex',w*h*bpp(0,ty));return tsi.call(this,t,lv,x,y,...a);};
  const ct=P.compressedTexImage2D;if(ct)P.compressedTexImage2D=function(t,lv,ifmt,w,h,b,d,...r){add('tex',d&&d.byteLength||0);return ct.call(this,t,lv,ifmt,w,h,b,d,...r);};
  const lp=P.linkProgram;P.linkProgram=function(p){bucket().links++;return lp.call(this,p);};
  const bf=P.bindFramebuffer;P.bindFramebuffer=function(t,f){if(t!==0x8CA8)W.fb=f;return bf.call(this,t,f);};
  const ft=P.framebufferTexture2D;P.framebufferTexture2D=function(t,att,tt,tex,lv){if(att===0x8CE0&&tex)W.fbInfo.set(W.fb,W.texWH.get(tex)||'?');return ft.call(this,t,att,tt,tex,lv);};
 }
 const P2=WebGL2RenderingContext.prototype;
 const ts=P2.texStorage2D;P2.texStorage2D=function(t,lv,ifmt,w,h){W.texWH.set(texB(this,t),w+'x'+h);return ts.call(this,t,lv,ifmt,w,h);};
 const t3=P2.texImage3D;P2.texImage3D=function(t,lv,ifmt,w,h,d,b,f,ty,src,...r){if(src!=null)add('tex',w*h*d*bpp(ifmt,ty));return t3.call(this,t,lv,ifmt,w,h,d,b,f,ty,src,...r);};
 const ts3=P2.texSubImage3D;P2.texSubImage3D=function(t,lv,x,y,z,w,h,d,...r){add('tex',w*h*d*4);return ts3.call(this,t,lv,x,y,z,w,h,d,...r);};
 W.ta={bytes:0,n:0};for(const name of ['Float32Array','Uint16Array','Uint32Array','Int16Array','Uint8Array','Int8Array','Int32Array','Float64Array','Uint8ClampedArray']){const C=window[name];if(!C)continue;
  window[name]=new Proxy(C,{construct(t,a,nt){const r=Reflect.construct(t,a,nt);if(!(a[0] instanceof ArrayBuffer)&&!(typeof SharedArrayBuffer!=='undefined'&&a[0] instanceof SharedArrayBuffer)){W.ta.bytes+=r.byteLength;W.ta.n++;}return r;}});}
 try{new PerformanceObserver(l=>{for(const e of l.getEntries())W.long.push([Math.round(e.startTime),Math.round(e.duration)]);}).observe({type:'longtask',buffered:true});}catch{}
};
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=metal','--ignore-gpu-blocklist','--enable-precise-memory-info']});
 const bcdp=await browser.newBrowserCDPSession();
 const ctx=await browser.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,isMobile:true,hasTouch:true,
  userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'});
 await ctx.addInitScript(HOOK);
 if(WHO==='returning')await ctx.addInitScript(()=>{try{localStorage.setItem('fi2-save-code-v1','happy-blue-tiger-427');localStorage.setItem('fi2-welcome-v1','completed');localStorage.setItem('fi2-last-visit-day-v1','2026-11-29');}catch{}});
 const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message.slice(0,140)));const cons={nan:0,gl:0,pbWarn:[],other:0};page.on('console',m=>{const t=m.text();if(/NaN position/.test(t))cons.nan++;else if(/GL_INVALID|WebGL: INVALID|glDraw/.test(t))cons.gl++;else if(/\[prebuilt\]/.test(t)){if(cons.pbWarn.length<4)cons.pbWarn.push(t.slice(0,160));}else if(m.type()==='error')cons.other++;});let crashed=false;page.on('crash',()=>{crashed=true;});
 const pids=async()=>{const r=await bcdp.send('SystemInfo.getProcessInfo').catch(()=>({processInfo:[]}));const out={renderer:[],gpu:[]};for(const p of r.processInfo){if(p.type==='renderer')out.renderer.push(p.id);else if(/gpu/i.test(p.type))out.gpu.push(p.id);}return out;};
 const fpA=pid=>new Promise(res=>exec(`footprint -p ${pid} 2>/dev/null | grep -E "phys_footprint:"`,(e,s)=>{const m=/phys_footprint:\s+([\d.]+)\s+(KB|MB|GB|B)/.exec(String(s||''));res(m?+m[1]*({B:1,KB:1024,MB:1048576,GB:1073741824}[m[2]]):0);}));
 const os=[];let T0=0,osOn=true,P={renderer:[],gpu:[]};
 const osLoop=(async()=>{let k=0;while(osOn){if(k++%8===0)P=await pids();const t=T0?Math.round(performance.now()-T0):-1;
  const r=(await Promise.all(P.renderer.map(fpA))).reduce((a,b)=>a+b,0),g=(await Promise.all(P.gpu.map(fpA))).reduce((a,b)=>a+b,0);os.push({t,rend:MB(r),gpu:MB(g)});await new Promise(r=>setTimeout(r,200));}})();
 const vis=async sel=>{const l=page.locator(sel).first();return (await l.count())&&await l.isVisible().catch(()=>false)?l:null;};
 try{
  await page.goto(`${BASE}/play${Q?'?'+Q:''}`,{timeout:300000,waitUntil:'load'});
  await page.waitForTimeout(+(E.TAPWAIT||8000));
  if(WHO==='fresh'){const s=await vis('[data-title-start]');if(s)await s.tap();
   for(let i=0;i<40;i++){await page.waitForTimeout(500);const b=await vis('button:has-text("Get my code")')||await vis('button:has-text("I saved it")');if(b){await b.tap().catch(()=>{});continue;}
    if(await vis('[data-title-card] [data-landing-play]'))break;}}
  const play=await vis('[data-title-card] [data-landing-play]');
  await page.evaluate(()=>{window.__mu.tap=performance.now();});T0=performance.now();
  if(play)await play.tap().catch(()=>{});else console.error('no Play button found');
  let tI=0;const t1=performance.now();
  while(performance.now()-t1<240000&&!crashed){if(!tI){if(await page.locator('[data-job-wallet]').count())tI=Math.round(performance.now()-T0);else{const p2=await vis('[data-title-card] [data-landing-play]');if(p2&&(performance.now()-T0)>3000)await p2.tap().catch(()=>{});}}
   if(tI&&performance.now()-T0>tI+AFTER)break;await page.waitForTimeout(250);}
  const heap=await page.evaluate(()=>({used:Math.round(performance.memory.usedJSHeapSize/1048576),ta:Math.round(window.__mu.ta.bytes/1048576),taN:window.__mu.ta.n})).catch(()=>null);
  const pbStatus=await page.evaluate(()=>{const s=window.__fi2&&window.__fi2.prebuilt;return s?{...s}:null;}).catch(()=>null);
  osOn=false;await osLoop;
  // mem_calm (Nov 30): SHOT=<prefix> saves the spawn view at the end and a town view 4 s after a teleport; geofree trap stats.
  const geo=await page.evaluate(()=>{const g=window.__fi2&&window.__fi2.geoFree;return g?{reads:g.reads,readers:(g.readers||[]).slice(0,6).map(r=>r.where.slice(0,160)),freedMB:Math.round(g.freedBytes/1048576),uploads:g.uploads}:null;}).catch(()=>null);
  // BREAK=1: what the geometry CPU copies still alive are (MB by reason), from the scene above the player.
  const brk=E.BREAK?await page.evaluate(()=>{const f=window.__fi2;if(!f||!f.player)return null;let root=f.player.root;while(root.parent)root=root.parent;
   const out={},seen=new Set(),add=(k,b)=>{out[k]=(out[k]||0)+b;};const hid=o=>{for(let x=o;x;x=x.parent)if(!x.visible)return true;return false;};
   const keepAnc=o=>{for(let x=o;x;x=x.parent)if(x.userData&&x.userData.keepCpu)return true;return false;};
   root.traverse(o=>{const g=o.geometry;if(!g||!g.isBufferGeometry)return;const items=[...Object.entries(g.attributes),['index',g.index]];
    for(const [k,a] of items){if(!a||seen.has(a))continue;seen.add(a);const arr=a.isInterleavedBufferAttribute?a.data.array:a.array;if(!arr||!arr.byteLength||seen.has(arr))continue;seen.add(arr);const b=arr.byteLength;if(arr.buffer.byteLength>b*1.5&&!seen.has(arr.buffer)){seen.add(arr.buffer);add('_viewBuffers',arr.buffer.byteLength);add('_viewBuffersN',1048576/10);}if(o.name&&o.name.startsWith('island-chunk-'))add('_chunks',b);
     const why=o.isSkinnedMesh?'skinned':keepAnc(o)||g.userData.keepCpu?'keepCpu':a.isInstancedBufferAttribute?'instanced':a.isInterleavedBufferAttribute?'interleaved':a.usage!==35044?'dynamic':a.version!==0?'changed':b<4096?'small':Object.keys(g.morphAttributes).length?'morph':hid(o)?'hidden(not uploaded?)':Object.prototype.hasOwnProperty.call(a,'onUploadCallback')?'ownUploadCb':'eligible-visible';
     add(why,b);if(why.startsWith('hidden')||why==='eligible-visible'){let top=o;for(let x=o;x&&x.parent;x=x.parent){if(!x.visible)top=x;}const nm=(why[0]==='h'?'H ':'V ')+(top.name||top.type).slice(0,40);out['@'+nm]=(out['@'+nm]||0)+b;}}});
   for(const k in out)out[k]=Math.round(out[k]/1048576*10)/10;for(const k in out)if(k[0]==='@'&&out[k]<1.5)delete out[k];return out;}).catch(e=>String(e)):null;
  if(brk)console.error('BREAK '+JSON.stringify(brk));
  if(E.SHOT){await page.screenshot({path:E.SHOT+'-spawn.png'});await page.evaluate(()=>window.__fi2&&window.__fi2.teleport&&window.__fi2.teleport(150,205,0)).catch(()=>{});await page.waitForTimeout(4000);await page.screenshot({path:E.SHOT+'-town.png'});}
  const r=await page.evaluate(()=>{const W=window.__mu,t=W.tap,f=W.buckets.filter(b=>b.t>=t);const m=performance.getEntriesByType('mark').find(x=>x.name==='fi:town:frame0-end'&&x.startTime>=t);
   const fr=f.filter(b=>b.k==='f'),i0=m?fr.findIndex(b=>b.t>=m.startTime-400):0;// the first frame's bucket starts before its end mark
   const all=f.map(b=>({k:b.k,t:Math.round(b.t-t),buf:b.buf,tex:b.tex,links:b.links,by:b.by}));
   let bk=null;try{bk=JSON.parse(localStorage.getItem('fi2-load-beacon-v1'));}catch{}
   return {beacon:bk&&bk.steps.map(([n,ms])=>(ms/1000).toFixed(2)+' '+n),frame0:m?Math.round(m.startTime-t):null,all,i0,long:W.long.filter(([s])=>s>=t).map(([s,d])=>[Math.round(s-t),d])};}).catch(e=>({err:String(e)}));
  if(r.err)throw new Error(r.err);
  const tot=b=>b.buf+b.tex,top=[...r.all].sort((a,b)=>tot(b)-tot(a));
  const frames=r.all.filter(b=>b.k==='f');const first=frames.slice(Math.max(0,frames.findIndex(b=>r.frame0!==null&&b.t>=r.frame0-400)),undefined).slice(0,120);
  const og=os.filter(o=>o.t>=0),pk=k=>Math.max(...og.map(o=>o[k])),title=os.filter(o=>o.t<0).slice(-5);
  const sum={beacon:(r.beacon||[]).filter(s=>/gate:begin|ground|shore|free:|warm:backdrop|warm:upload|town:upload|frame0|game:inter|alive|f\d+ up|geofree|backdrop|^\S+ [se]:|calm:|pb:|img:|w:canopies|w:chunk-merge|warm:built/.test(s)).slice(-150),label:LABEL,Q,WHO,crashed,frame0:r.frame0,interactive:tI,
   maxBucketMB:MB(tot(top[0]||{buf:0,tex:0})),maxBucketAt:top[0]&&top[0].t,maxBucketKind:top[0]&&top[0].k,
   top5:top.slice(0,5).map(b=>`${b.k}@${b.t} buf ${MB(b.buf)} tex ${MB(b.tex)} links ${b.links} | `+Object.entries(b.by).sort((x,y)=>y[1]-x[1]).slice(0,4).map(([k,v])=>`${k} ${MB(v)}`).join(', ')),
   totalAfterTapMB:MB(r.all.reduce((a,b)=>a+tot(b),0)),framesOver16MB:frames.filter(b=>tot(b)>16*1048576).length,
   first120:first.map(b=>`${b.t}:${MB(tot(b))}${b.links?'/p'+b.links:''}`).join(' '),
   linksMaxBucket:Math.max(0,...r.all.map(b=>b.links)),linksTotal:r.all.reduce((a,b)=>a+b.links,0),
   longest:r.long.sort((a,b)=>b[1]-a[1]).slice(0,4).map(([s,d])=>`${d}ms@${s}`).join(' '),
   peak:{rend:pk('rend'),gpu:pk('gpu'),sum:Math.round(Math.max(...og.map(o=>o.rend+o.gpu)))},peakAll:{rend:Math.max(...os.map(o=>o.rend)),gpu:Math.max(...os.map(o=>o.gpu)),sum:Math.round(Math.max(...os.map(o=>o.rend+o.gpu)))},heapAtInteractiveMB:heap&&heap.used,typedArraysAllocatedMB:heap&&heap.ta,typedArraysN:heap&&heap.taN,geo,title:{rend:title.length?title[title.length-1].rend:0,gpu:title.length?title[title.length-1].gpu:0},errors:errors.slice(0,3),console:cons,prebuilt:pbStatus,packs:(()=>{const ps=(r.beacon||[]).filter(b=>/ pb:pack /.test(b));let gz=0,alive=0;for(const b of ps){const g=/gz([\d.]+)/.exec(b),a=/alive(\d+)/.exec(b);if(g)gz+=+g[1];if(a)alive=Math.max(alive,+a[1]);}return {n:ps.length,gzMB:Math.round(gz*10)/10,maxAliveAtRelease:alive,ready:(r.beacon||[]).filter(b=>/pb:(ready|fallback|keys)/.test(b))};})()};
  require('fs').writeFileSync(`/tmp/memprebuilt-${LABEL}.json`,JSON.stringify({sum,all:r.all,os},null,0));
  console.log(JSON.stringify(sum,null,1));
 }finally{osOn=false;await Promise.race([browser.close(),new Promise(r=>setTimeout(r,8000))]);}
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
