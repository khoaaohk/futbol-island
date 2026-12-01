// Prebuilt-island PICTURE verification (copy of _recovery-nov20/comic-look/scripts/pbverify-picture.cjs, chunks-only HIDE). node pbverify-picture.cjs <baseUrl> [outDir]
//   env: PROFILES=phone,desktop  TIMES=sunset,night  PLACES=spawn,plaza,...  SETTLE=5000 (ms per place)
// Variant A = ?prebuilt=0, B = ?prebuilt=1 on the same server. Per profile+time: three loads A1, A2 (noise floor), B.
// Each place: teleport, settle, hide everything that moves (as relproof.cjs), frozen frame, screenshot. Fishing keeps the full frame (fishing view open).
// Verdict per place: diff (A vs B, the lower of A1/A2) <= noise (A1 vs A2) + 0.3 percentage points. Exit 1 on any FAIL / load failure.
const fs=require('fs'),path=require('path'),cp=require('child_process');
const C=require('./pbverify-common.cjs');
const BASE=process.argv[2]||'http://localhost:9430',OUT=path.resolve(process.argv[3]||'/Users/khoado/Desktop/pbverify-picture');
const PROFILES=(process.env.PROFILES||'phone,desktop').split(','),TIMES=(process.env.TIMES||'sunset,night').split(','),SETTLE=+process.env.SETTLE||5000;
const ALL=[['spawn',103,-20,0],['plaza',85,-35,0],['bakery',55,-40,1.57],['beach',15,-196,3.14],['harbour',224,202,0],['station',-260,-30,-1.57],
 ['stadium',-110,-30,1.57],['summit',632,128,0],['pond',-150,118,0],['coralcay',591,-159,1.57],['fishing',217,236,0],['westpark',-100,60,0]];
const PLACES=process.env.PLACES?ALL.filter(p=>process.env.PLACES.split(',').includes(p[0])):ALL;
fs.mkdirSync(OUT,{recursive:true});setTimeout(()=>{console.error('timeout');process.exit(2);},3*3600e3).unref();
// pb-size (Nov 30 2026): CHUNKS ONLY. The original HIDE kept the descendants of the first chunk's top-level parent; on this branch the
// chunks sit directly under the scene, so it kept ONE chunk and the frames were empty sky. Here every visible mesh / points / line / sprite
// that is not an island-chunk-* mesh is hidden: the frame is exactly the geometry the packs carry (plus sky / fog / lights).
const HIDE=()=>{const F=window.__fi2;const hid=[];
 F.scene.traverse(o=>{if(!o.visible||!(o.isMesh||o.isPoints||o.isLine||o.isSprite))return;if(o.isMesh&&/^island-chunk-/.test(o.name||''))return;o.visible=false;hid.push(o);});window.__hid=hid;};
async function run(tag,prebuilt,prof,time,meta){
 const dir=path.join(OUT,tag);fs.mkdirSync(dir,{recursive:true});const b=await C.launch();
 try{const {ctx,page,log}=await C.open(b,prof,BASE,{time,prebuilt});
  const shot=async n=>{await page.evaluate(()=>{window.__hold=true;});await page.waitForTimeout(400);fs.writeFileSync(path.join(dir,`${prof}-${time}-${n}.png`),await page.screenshot());await page.evaluate(()=>{window.__hold=false;});};
  for(const [name,x,z,yaw] of PLACES){
   try{
    if(name==='fishing'){await page.evaluate(([x,z])=>{window.__hold=false;window.__fi2.teleport(x,z,0);},[x,z]);await page.waitForTimeout(4000);
     await page.evaluate(()=>window.__fi2.openFishing('south-pier'));await page.waitForTimeout(5000);await page.evaluate(()=>window.__fi2.openFishing('south-pier'));
     await page.waitForFunction(()=>document.querySelector('[data-fishing-hud]')?.dataset.phase==='ready',null,{timeout:30000}).catch(()=>meta.notes.push(tag+' fishing hud not ready'));
     await page.waitForTimeout(2500);await shot(name);await page.evaluate(()=>document.querySelector('[data-fish-stop]')?.click());await page.waitForTimeout(2500);continue;}
    await page.evaluate(([n,x,z,yaw])=>{let X=x,Z=z;if(n==='bakery'){let o=null;window.__fi2.scene.traverse(c=>{if(!o&&/bakery/i.test(c.name||''))o=c;});if(o){const v=o.getWorldPosition(o.position.clone());X=v.x;Z=v.z+8;}}
     window.__hold=false;window.__fi2.teleport(X,Z,yaw);},[name,x,z,yaw]);
    await page.waitForTimeout(SETTLE+(name==='summit'||name==='coralcay'?3000:0));
    await page.evaluate(HIDE);await page.waitForTimeout(600);await shot(name);await page.evaluate(()=>{for(const o of window.__hid||[])o.visible=true;});
   }catch(e){meta.notes.push(`${tag} ${name}: ${String(e.message||e).slice(0,120)}`);}}
  meta.errors[tag]={pageerrors:log.pageerrors.length,errors:log.errors.length,sample:log.errors.slice(0,2)};await ctx.close();
 }catch(e){meta.notes.push(`${tag} LOAD FAIL ${String(e.message||e).slice(0,160)}`);meta.loadFail=true;}
 finally{await C.closeBrowser(b);}}
(async()=>{const t0=Date.now(),meta={notes:[],errors:{},loadFail:false},table=[];let fail=false;
 for(const prof of PROFILES)for(const time of TIMES){
  for(const [tag,pb] of [['A1',0],['A2',0],['B',1]])await run(tag,pb,prof,time,meta);
  const r=cp.spawnSync('python3',['-I',path.join(__dirname,'pbverify-compare.py'),OUT,prof,time],{encoding:'utf8',env:{...process.env,PB_ORDER:JSON.stringify(PLACES.map(p=>p[0]))}});
  if(r.status!==0){console.error(r.stderr);fail=true;continue;}
  for(const row of JSON.parse(r.stdout.trim().split('\n').pop()))table.push({profile:prof,time,...row});}
 console.log(`\nPICTURE VERIFY  ${BASE}  A=?prebuilt=0  B=?prebuilt=1  (diff must be <= noise + 0.3 pp)\nprofile  time    place      noise%   diff%   verdict`);
 for(const r of table){console.log(`${r.profile.padEnd(8)} ${r.time.padEnd(7)} ${r.place.padEnd(10)} ${String(r.noise).padStart(6)}  ${String(r.diff).padStart(6)}   ${r.verdict}`);if(r.verdict!=='PASS')fail=true;}
 if(meta.loadFail)fail=true;
 console.log('notes:',JSON.stringify(meta.notes),'\nconsole counts:',JSON.stringify(meta.errors),'\ncontact sheets:',OUT+'/sheet-<profile>-<time>.png','\nelapsed',Math.round((Date.now()-t0)/1000)+'s','\n'+(fail?'RESULT: FAIL':'RESULT: PASS'));
 fs.writeFileSync(path.join(OUT,'table.json'),JSON.stringify({table,meta}));process.exit(fail?1:0);})();
