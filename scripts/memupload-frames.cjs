// mem_upload picture + pop-in check (Nov 30 2026). Phone 390x844@2, island-return start (seeded Math.random, day), three page loads:
// on (default), off (&mem_upload=0), off2 (&mem_upload=0 again: the same-vs-same noise floor). Right after the loading cover goes:
// a 360° turn at the spawn (4 yaws), then plaza and stadium (4 yaws each). Per view: % of pixels differing by > 2 levels, on vs off
// next to off vs off2, and the GPU bytes uploaded during each turn (a pop-in = something first uploaded while turning into view).
//   PORT=9385 node scripts/memupload-frames.cjs <outDir>
const {chromium}=require('/Users/khoado/Desktop/Warp Claude Projects/futbol-island/node_modules/playwright');
const {PNG}=require('/Users/khoado/Desktop/Warp Claude Projects/futbol-island/node_modules/pngjs');
const fs=require('fs'),path=require('path');const OUT=process.argv[2]||'/tmp/memupload-frames';fs.mkdirSync(OUT,{recursive:true});
const PORT=process.env.PORT||9385;setTimeout(()=>{console.error('timeout');process.exit(2);},900000);
const PLACES={spawn:[103,-48],plaza:[70,6],stadium:[-205,40]},YAWS=[0,Math.PI/2,Math.PI,Math.PI*1.5];
const BYTES=()=>{let b=0;for(const P of [WebGL2RenderingContext.prototype]){const bd=P.bufferData;P.bufferData=function(t,s,...r){b+=typeof s==='number'?s:(s&&s.byteLength)||0;return bd.call(this,t,s,...r);};
 const ti=P.texImage2D;P.texImage2D=function(...a){const s=a[a.length-1];if(s&&(s.width||s.byteLength))b+=(s.width&&s.height?s.width*s.height*4:s.byteLength);return ti.apply(this,a);};}window.__muBytes=()=>b;};
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=metal']});const shots={},up={};
 try{for(const tag of ['on','off','off2']){
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message.slice(0,200)));
  await page.addInitScript(BYTES);
  await page.addInitScript(()=>{localStorage.setItem('fi2-welcome-v1','completed');localStorage.setItem('fi2-time-of-day','day');
   let s=20261130;Math.random=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};});
  await page.goto(`http://localhost:${PORT}/play?from=arcade${tag==='on'?'':'&mem_upload=0'}`,{timeout:300000});
  await page.waitForFunction(()=>window.__fi2&&window.__fi2.renderer&&!document.querySelector('[data-island-return-loading]'),null,{timeout:300000});
  up[tag]={gate:await page.evaluate(()=>window.__fiUpload||null)};
  for(const [place,[x,z]] of Object.entries(PLACES)){const b0=await page.evaluate(()=>window.__muBytes());
   for(const [i,yaw] of YAWS.entries()){await page.evaluate(([x,z,y])=>window.__fi2.teleport(x,z,y),[x,z,yaw]);await page.waitForTimeout(place==='spawn'?2500:3500);
    const f=path.join(OUT,`${tag}-${place}-${i}.png`);await page.screenshot({path:f});(shots[tag]=shots[tag]||{})[`${place}-${i}`]=f;}
   up[tag][place]=Math.round((await page.evaluate(()=>window.__muBytes())-b0)/1048576*10)/10;}
  up[tag].errors=errors.slice(0,3);await ctx.close();}}
 finally{await browser.close();}
 const diff=(a,b)=>{const A=PNG.sync.read(fs.readFileSync(a)),B=PNG.sync.read(fs.readFileSync(b));let n=0;for(let i=0;i<A.data.length;i+=4){if(Math.abs(A.data[i]-B.data[i])>2||Math.abs(A.data[i+1]-B.data[i+1])>2||Math.abs(A.data[i+2]-B.data[i+2])>2)n++;}return Math.round(n/(A.width*A.height)*10000)/100;};
 const rows=[];for(const k of Object.keys(shots.on))rows.push(`${k}: on/off ${diff(shots.on[k],shots.off[k])}%  off/off2 ${diff(shots.off[k],shots.off2[k])}%`);
 console.log(rows.join('\n'));console.log('MB uploaded during each 360° turn:',JSON.stringify(up));
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
