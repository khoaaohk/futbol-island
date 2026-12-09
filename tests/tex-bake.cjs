#!/usr/bin/env node
// tex-bake exactness (P1a, Dec 1 2026). Node + ONE short headless Chrome run (scripts/tex-bake/capture.cjs: the game's own island build).
//  1. every STATIC picture's baked pixels (the lossless PNG atlas, before any lossy compression) equal, byte for byte, the canvas the game
//     draws today (same build, same seed, same fonts), at the rect the manifest gives; the gutters are edge copies of the picture;
//  2. every texture of the material table (bake-inventory/textures.json, matched by creation site + build order, sizes must agree) that
//     is static has an atlas entry; none of the LIVE ones has one; nothing the build makes is unclassified;
//  3. ids are unique and follow tex:<family>:<instance>; every atlas file exists and is named by its content (sha256, 16 hex).
// usage: node tests/tex-bake.cjs [<bake out dir, default .tex-bake>] [--inventory <textures.json>]   (run scripts/bake-textures.cjs first)
const assert=require('node:assert/strict'),zlib=require('node:zlib'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');const {capture}=require(path.join(root,'scripts/tex-bake/capture.cjs')),{classify}=require(path.join(root,'scripts/tex-bake/families.cjs')),{decodePNG}=require(path.join(root,'scripts/tex-bake/png.cjs'));
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d;};
const OUT=path.resolve(process.argv[2]&&!process.argv[2].startsWith('--')?process.argv[2]:path.join(root,'.tex-bake'));
const INV=arg('--inventory',path.resolve(root,'../_recovery-nov20/bake-inventory/textures.json'));
let pass=0;const ok=(c,m)=>{assert.ok(c,m);pass++;};
// TESTS-TRIAGE Dec 9 2026: an ENVIRONMENT test: it checks a texture bake made by scripts/bake-textures.cjs (+ one headless Chrome run), which a
// fresh worktree / the whole-suite run does not have. With no bake dir given and no .tex-bake/, it says so and skips (exit 0); a dir given
// on the command line that has no manifest still fails. To run: node scripts/bake-textures.cjs && node tests/tex-bake.cjs
if(!(process.argv[2]&&!process.argv[2].startsWith('--'))&&!fs.existsSync(path.join(OUT,'textures-manifest.json'))){console.log('tex-bake: SKIP (no .tex-bake/textures-manifest.json: run node scripts/bake-textures.cjs first)');process.exit(0);}
(async()=>{
 const man=JSON.parse(fs.readFileSync(path.join(OUT,'textures-manifest.json'),'utf8'));
 // 3. ids + files
 const ids=Object.keys(man.pictures);ok(ids.every(i=>/^tex:[a-z0-9-]+:[a-z0-9-]+(~\d+)?$/.test(i)),'ids follow tex:<family>:<instance>');
 const atlasPx=new Map();for(const a of man.atlases){
  // tex-more: a raw-gz atlas = gzip of the exact RGBA bytes three uploads (rows bottom-up when the game's texture flips): decoded here
  if(a.codec==='raw-gz'){const f=path.join(OUT,'p',path.basename(a.raw.file)),b=fs.readFileSync(f);ok(path.basename(f)===crypto.createHash('sha256').update(b).digest('hex').slice(0,16)+'.rgbz','raw named by content '+a.name);
   let px=zlib.gunzipSync(b);ok(px.length===a.w*a.h*4,'raw size '+a.name);if(a.rows==='bottom-up'){const o=Buffer.alloc(px.length),st=a.w*4;for(let y=0;y<a.h;y++)px.copy(o,(a.h-1-y)*st,y*st,y*st+st);px=o;}
   atlasPx.set(a.name,{w:a.w,h:a.h,rgba:px});continue;}
  const f=path.join(OUT,'p',path.basename(a.png.file));ok(fs.existsSync(f),'atlas png exists '+a.name);const b=fs.readFileSync(f);
  ok(path.basename(f)===crypto.createHash('sha256').update(b).digest('hex').slice(0,16)+'.png','png named by content '+a.name);const d=decodePNG(b);ok(d.w===a.w&&d.h===a.h,'png size '+a.name);atlasPx.set(a.name,d);
  for(const m of ['uastc','etc1s','astc6'])if(a[m]){const k=path.join(OUT,'p',path.basename(a[m].file));ok(fs.existsSync(k)&&path.basename(k)===crypto.createHash('sha256').update(fs.readFileSync(k)).digest('hex').slice(0,16)+'.ktx2','ktx2 named by content '+a.name+' '+m);}}
 // 1. today's canvases (one headless build with the bake's seed / fonts)
 const afterBuild=async()=>{const r=window.__REC.find(r=>r.stack.split('\n').find(l=>l.includes('fi:///'))?.includes('trainWraps.ts'));if(!r)return;const A=window.__req('lib/shop/clubArt.ts'),W=window.__req('lib/town/trainWraps.ts');await A.clubArtReady();const g=r.t.image.getContext('2d');W.drawWrapAtlas(g);await new Promise(ok=>setTimeout(ok,200));W.drawWrapAtlas(g);r.t.needsUpdate=true;};
 // tex-more: the pictures made outside the build, through the game's own entry points (switch off: no texture source in this page)
 const {EXTRA_MODULES,extra2}=require(path.join(root,'scripts/tex-bake/extras.cjs'));
 const extra=async()=>{const R=window.__req,T=R('node_modules/three/build/three.cjs');window.__phase('extra');
  R('lib/graphics/beanSkin.ts').beanFaceAtlas();R('lib/graphics/shirtNumbers.ts').shirtDigitAtlas();R('lib/graphics/comicFx.ts').fxAtlas();
  R('lib/graphics/comicSky.ts').createComicSky(new T.Color(),new T.Vector3(0,1,0));R('lib/town/jobs/jobScene.ts').labelAtlas();
  R('lib/town/jobs/jobBadges.ts').createJobBadges(new T.Group(),[]);const C=R('lib/town/coachPractice.ts');for(const d of R('lib/town/practiceNpcs.ts').PRACTICE_NPCS)C.coachTagTexture(d);
  R('lib/town/fishing/fishingWorld.ts').signTexture();R('lib/graphics/knockoutCountdown.ts').createKnockoutCountdown(new T.Group());
  const n=window.__REC.length;R('lib/graphics/vendingMachines.ts').drawAtlas(R('lib/town/vendingCatalog.ts').VENDING_MACHINES,()=>null);window.__REC.splice(n);};
 // the vending split: the live coin canvas equals the atlas's coin rect, for several balances (what the player sees there today)
 const inPage=async page=>page.evaluate(()=>{const R=window.__req,V=R('lib/graphics/vendingMachines.ts'),M=R('lib/town/vendingCatalog.ts').VENDING_MACHINES,res=[];
  for(const coins of [null,0,7,123,4567]){const a=V.drawAtlas(M,()=>coins),cv=V.vendingCoinCanvas(coins),[x,y,w,h]=cv.rect;
   const A=a.map.image.getContext('2d').getImageData(x,y,w,h).data,B=cv.canvas.getContext('2d').getImageData(cv.pad,cv.pad,w,h).data;let d=0;const at=[];for(let i=0;i<A.length;i++)if(A[i]!==B[i]){d++;if(at.length<6)at.push([i>>2,(i>>2)%w,Math.floor((i>>2)/w),i&3,A[i],B[i]]);}res.push({coins,diff:d,w,h,at});}
  return {coin:res};});
 const cap=await capture({root,seed:man.seed,fontsDir:man.bake.fontsDir?path.resolve(root,man.bake.fontsDir):null,afterBuild,extra,extra2,extraModules:EXTRA_MODULES,inPage});
 for(const r of cap.inPage.coin)ok(r.diff===0,`vending coin canvas = atlas coin rect (coins ${r.coins}: ${r.diff} bytes differ ${JSON.stringify(r.at)})`);
 // live pictures are never baked
 for(const f of ['departure-boards'])ok(!Object.values(man.pictures).some(p=>p.family===f),'live family not baked: '+f);
 ok(Object.values(man.pictures).filter(p=>p.family==='vending').every(p=>p.liveRect&&p.outcome==='split'),'vending is split (coin rect live)');
 const tex=classify(cap.textures);ok(!tex.some(t=>t.outcome==='unclassified'),'every texture of the build is classified: '+tex.filter(t=>t.outcome==='unclassified').map(t=>t.at[0]).join(', '));
 const statics=tex.filter(t=>t.outcome==='bake'||t.outcome==='split');ok(statics.length===ids.length,`static pictures today (${statics.length}) = baked pictures (${ids.length})`);
 let exact=0,exact2=0;for(const t of statics){const p=man.pictures[t.id];ok(!!p,'baked: '+t.id);const A=atlasPx.get(p.atlas),[x,y,w,h]=p.rect;ok(w===t.w&&h===t.h,'size '+t.id);
  let diff=0;for(let yy=0;yy<h;yy++){const row=A.rgba.subarray(((y+yy)*A.w+x)*4,((y+yy)*A.w+x+w)*4),ref=t.rgba.subarray(yy*w*4,(yy+1)*w*4);if(Buffer.compare(Buffer.from(row.buffer,row.byteOffset,row.length),Buffer.from(ref.buffer,ref.byteOffset,ref.length))!==0)diff++;}
  ok(diff===0,`pixel-exact ${t.id} (${diff} rows differ)`);
  // gutter: the PAD px ring around the rect repeats the picture's edge (mip-safe padding), where it lies inside the atlas
  const pad=man.bake.pad;let gbad=0;for(let yy=-pad;yy<h+pad;yy++)for(let xx=-pad;xx<w+pad;xx++){if(yy>=0&&yy<h&&xx>=0&&xx<w)continue;const ax=x+xx,ay=y+yy;if(ax<0||ay<0||ax>=A.w||ay>=A.h)continue;
   const sx=Math.min(w-1,Math.max(0,xx)),sy=Math.min(h-1,Math.max(0,yy));for(let c=0;c<4;c++)if(A.rgba[(ay*A.w+ax)*4+c]!==t.rgba[(sy*w+sx)*4+c])gbad++;}
  ok(gbad===0,'gutter = edge copy '+t.id);exact++;if(t.set===2)exact2++;}
 // 2. the material table
 const inv=JSON.parse(fs.readFileSync(INV,'utf8')).textures;const byAt=new Map();const fileOf=k=>String(k).split(' ')[0].replace(/:\d+$/,'');/* tex-load: matched by FILE + build order (the inventory's line numbers move with any edit above a site) */for(const t of tex){const k=fileOf(t.at[0]||'');if(!byAt.has(k))byAt.set(k,[]);byAt.get(k).push(t);}
 const ord=new Map();let tableStatic=0,tableLive=0;
 for(const d of [...inv].sort((x,y)=>(x.order??0)-(y.order??0))){const fk=fileOf(d.createdAt),n=ord.get(fk)||0;ord.set(fk,n+1);const mine=(byAt.get(fk)||[])[n];ok(!!mine,'inventory texture found in the capture: '+d.id+' '+d.createdAt+' #'+n);
  ok(d.px===mine.w+'x'+mine.h,`size agrees ${d.id} ${d.createdAt}#${n}: inventory ${d.px} vs ${mine.w}x${mine.h}`);
  const live=mine.outcome==='live';const inAtlas=!!man.pictures[mine.id];
  if(live){ok(!inAtlas,'LIVE has no atlas entry: '+mine.id);tableLive++;}
  else if(d.usedByChunkMaterials.length&&d.kind==='CanvasTexture'){ok(inAtlas,'material-table static texture has an atlas entry: '+d.id+' -> '+mine.id);tableStatic++;}}
 ok(tableStatic>=90,'material-table static textures checked: '+tableStatic);
 console.log(`tex-bake: ${pass} checks passed; ${exact} pictures pixel-exact vs today's canvases (${exact2} made outside the build: tex-more); material table: ${tableStatic} static with atlas entries, ${tableLive} live without; build ${Math.round(cap.timing.tBuild)} ms`);
})().catch(e=>{console.error('FAIL',e.message);process.exit(1);});
