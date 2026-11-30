// Frame diff for releaseAfterUpload (Nov 30 2026, memory lane A). MEASUREMENT ONLY. Needs `next start` on PORT (production build).
//   PORT=9380 OUT=dir node scripts/memtex-diff.cjs
// Two pages, one after the other (one headless Chrome at a time): /play?time=sunset (sources released) and the same with &mem_tex=0
// (today). Phone profile 393x852 @3, touch, iPhone UA (as memledger.cjs). Math.random seeded, the game loop held (rAF gate) before
// each capture; at each place: teleport, settle, hold, then the dynamic things (anything not part of the static town) are hidden for
// a second capture, so moving NPCs / trains / water time cannot pass for a texture change. Writes PNGs + diff.json into OUT.
const {chromium}=require('/Users/khoado/Desktop/Warp Claude Projects/futbol-island/node_modules/playwright');
const {PNG}=require('/Users/khoado/Desktop/Warp Claude Projects/futbol-island/node_modules/pngjs');
const fs=require('fs'),path=require('path');
const E=process.env,PORT=E.PORT||9380,BASE=`http://localhost:${PORT}`,OUT=E.OUT||'/tmp/memtex-diff';fs.mkdirSync(OUT,{recursive:true});
setTimeout(()=>{console.error('timeout');process.exit(2);},1500000);
// [name, x, z, yaw] (yaw: the camera looks along it). Bakery Row is found by name in the scene when it can be.
const PLACES=[['plaza',85,-35,0],['bakery',55,-40,1.57],['beach',15,-196,3.14],['harbour',224,202,0],['station',-260,-30,-1.57],['stadium',-110,-30,1.57]];
const INIT=()=>{let s=0x9e3779b9;Math.random=()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};
 const raf=window.requestAnimationFrame.bind(window);window.__hold=false;window.requestAnimationFrame=cb=>raf(t=>{if(window.__hold){window.requestAnimationFrame(cb);return;}cb(t);});};
async function run(browser,q,tag){
 const ctx=await browser.newContext({viewport:{width:393,height:852},deviceScaleFactor:3,isMobile:true,hasTouch:true,
  userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'});
 await ctx.addInitScript(INIT);const page=await ctx.newPage();const errors=[],warns=[];page.on('pageerror',e=>errors.push(e.message.slice(0,160)));
 page.on('console',m=>{const t=m.text();if(/releaseAfterUpload|Texture marked for update/.test(t))warns.push(t.slice(0,200));});
 const vis=async sel=>{const l=page.locator(sel).first();return (await l.count())&&await l.isVisible().catch(()=>false)?l:null;};
 await page.goto(`${BASE}/play?time=sunset${q}`,{timeout:300000,waitUntil:'load'});await page.waitForTimeout(6000);
 const s=await vis('[data-title-start]');if(s)await s.tap();
 for(let i=0;i<40;i++){await page.waitForTimeout(500);const b=await vis('button:has-text("Get my code")')||await vis('button:has-text("I saved it")');if(b){await b.tap().catch(()=>{});continue;}if(await vis('[data-title-card] [data-landing-play]'))break;}
 const T0=Date.now();const play=await vis('[data-title-card] [data-landing-play]');if(play)await play.tap().catch(()=>{});
 while(Date.now()-T0<240000){if(await page.locator('[data-job-wallet]').count())break;const p2=await vis('[data-title-card] [data-landing-play]');if(p2&&Date.now()-T0>3000)await p2.tap().catch(()=>{});await page.waitForTimeout(250);}
 for(let i=0;i<12;i++){const k=await vis('button:has-text("Skip")');if(k){await k.tap().catch(()=>{});await page.waitForTimeout(800);}else if(i>3)break;else await page.waitForTimeout(800);}
 await page.waitForFunction(()=>window.__fi2&&window.__fi2.teleport&&window.__fi2.scene,null,{timeout:60000});await page.waitForTimeout(8000);
 const shots={};
 for(const [name,x,z,yaw] of PLACES){
  await page.evaluate(([n,x,z,yaw])=>{let X=x,Z=z;if(n==='bakery'){let o=null;window.__fi2.scene.traverse(c=>{if(!o&&/bakery/i.test(c.name||''))o=c;});if(o){const v=o.getWorldPosition(o.position.clone());X=v.x;Z=v.z+8;}}
   window.__hold=false;window.__fi2.teleport(X,Z,yaw);},[name,x,z,yaw]);
  await page.waitForTimeout(7000);await page.evaluate(()=>{window.__hold=true;});await page.waitForTimeout(400);
  const pos=await page.evaluate(()=>{const p=window.__fi2.player&&window.__fi2.player.root&&window.__fi2.player.root.position;return p?[Math.round(p.x),Math.round(p.z)]:null;});console.error(tag,name,'at',JSON.stringify(pos));
  const a=await page.screenshot();
  // the static picture only: hide everything that moves (instanced crowds, skinned / animated things, anything not under the static town)
  await page.evaluate(()=>{const F=window.__fi2;let town=null;F.scene.traverse(o=>{if(!town&&/^island-chunk-/.test(o.name||'')){let p=o;while(p.parent&&p.parent!==F.scene)p=p.parent;town=p;}});if(!town)throw new Error('no town group');const hid=[];
   F.scene.traverse(o=>{if(!o.visible||!o.isMesh&&!o.isPoints&&!o.isLine)return;let s=o,inTown=false;while(s){if(s===town)inTown=true;s=s.parent;}
    if(!inTown||o.isSkinnedMesh||o.isInstancedMesh&&!o.userData.static){o.visible=false;hid.push(o);}});window.__hid=hid;
   window.__hold=false;});
  await page.waitForTimeout(600);await page.evaluate(()=>{window.__hold=true;});await page.waitForTimeout(400);const b=await page.screenshot();
  await page.evaluate(()=>{for(const o of window.__hid||[])o.visible=true;window.__hold=false;});
  fs.writeFileSync(path.join(OUT,`${name}-${tag}.png`),a);fs.writeFileSync(path.join(OUT,`${name}-${tag}-static.png`),b);shots[name]={a,b};}
 const stats=await page.evaluate(()=>{const r=window.__fi2.renderer;return {tex:r.info.memory.textures};}).catch(()=>null);
 await ctx.close();return {shots,errors,warns,stats};}
const diff=(x,y)=>{const A=PNG.sync.read(x),B=PNG.sync.read(y);let max=0,n=0,over1=0;const H=new Array(256).fill(0);
 for(let i=0;i<A.data.length;i+=4){let m=0;for(let c=0;c<3;c++){const d=Math.abs(A.data[i+c]-B.data[i+c]);if(d>m)m=d;}if(m>max)max=m;if(m)n++;if(m>1)over1++;H[m]++;}
 const px=A.data.length/4;return {max,changedPct:+(n/px*100).toFixed(3),over1Pct:+(over1/px*100).toFixed(3)};};
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=metal','--ignore-gpu-blocklist']});
 try{const on=await run(browser,'','on');const off=await run(browser,'&mem_tex=0','off');const out={};
  for(const [name] of PLACES)out[name]={full:diff(on.shots[name].a,off.shots[name].a),static:diff(on.shots[name].b,off.shots[name].b)};
  const res={places:out,on:{errors:on.errors,warns:on.warns,stats:on.stats},off:{errors:off.errors,warns:off.warns,stats:off.stats}};
  fs.writeFileSync(path.join(OUT,'diff.json'),JSON.stringify(res,null,1));console.log(JSON.stringify(res));
 }finally{await Promise.race([browser.close(),new Promise(r=>setTimeout(r,8000))]);}})();
