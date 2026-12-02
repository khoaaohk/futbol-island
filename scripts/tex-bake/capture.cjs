// tex-bake capture: runs the game's OWN island build (lib/town/world.ts buildTownSteps, `?look=comic`, the device path) in ONE headless
// Chrome (--mute-audio, software raster) and returns every texture constructed during it with its creation stack (mapped to .ts lines),
// its sampling flags, every fillText/strokeText font + text drawn on its canvas, the materials / objects using it, and its RGBA pixels
// exactly as three would upload them (getImageData of the canvas = the unpremultiplied bytes texImage2D receives).
// Determinism: Math.random is seeded (the LCG of tests/prebuilt-island.cjs), Date is frozen, fonts can be supplied (--fonts <dir>).
const fs=require('node:fs'),path=require('node:path');
const {makeBundle,stackMapper}=require('./bundle.cjs');
const MIME={'.ts':'text/plain','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.ttf':'font/ttf','.otf':'font/otf','.woff2':'font/woff2','.woff':'font/woff','.bin':'application/octet-stream','.js':'text/javascript','.wasm':'application/wasm','.ktx2':'image/ktx2'};
function fontList(dir){if(!dir)return [];return fs.readdirSync(dir).filter(f=>/\.(ttf|otf|woff2?)$/i.test(f)).sort().map(f=>{
 // file name convention: <Family Name>[-<weight>][-italic].<ext>, e.g. "Trebuchet MS-700.ttf"; a fonts.json {file:{family,weight,style}} wins
 const m=f.replace(/\.[^.]+$/,'').match(/^(.*?)(?:-(\d{3}))?(?:-(italic))?$/);return {file:f,family:m[1],weight:m[2]||'400',style:m[3]?'italic':'normal'};});}
async function capture(opts={}){
 const root=opts.root||path.resolve(__dirname,'../..'),query=opts.query||'?look=comic',seed=opts.seed??12345;
 const fontsDir=opts.fontsDir?path.resolve(opts.fontsDir):null;let fonts=fontList(fontsDir);
 if(fontsDir&&fs.existsSync(path.join(fontsDir,'fonts.json'))){const j=JSON.parse(fs.readFileSync(path.join(fontsDir,'fonts.json'),'utf8'));fonts=Object.entries(j).map(([file,v])=>({file,...v}));}
 // IslandBrush: the game's web font (public/stories/films/assets), loaded on /play by the title screen before the island is built
 const webFonts=[{url:'/stories/films/assets/IslandBrush-Regular.ttf',family:'IslandBrush',weight:'400',style:'normal'}];
 const bundle=makeBundle(root,['lib/town/world.ts',...(opts.extraModules||[])]);
 const mapStack=stackMapper(bundle.maps);
 const html=`<!doctype html><meta charset=utf-8><body><script>
window.process={env:{NODE_ENV:'production',NEXT_PUBLIC_LOOK_DEFAULT:'comic'}};
(function(){let s=${seed};Math.random=function(){s=(s*1103515245+12345)%2147483648;return s/2147483648;};
 const D0=Date,T0=Date.UTC(2026,11,1,12,0,0);class FD extends D0{constructor(...a){a.length?super(...a):super(T0);}static now(){return T0;}}window.Date=FD;
 const ink=new WeakMap();window.__ink=ink;const P=CanvasRenderingContext2D.prototype;
 for(const k of ['fillText','strokeText','measureText']){const o=P[k];P[k]=function(t,...r){let e=ink.get(this.canvas);if(!e)ink.set(this.canvas,e={fonts:{},texts:[],measured:0});
  if(k==='measureText')e.measured++;else{e.fonts[this.font]=(e.fonts[this.font]||0)+1;if(e.texts.length<40)e.texts.push(String(t));}return o.call(this,t,...r);};}
 // images decode synchronously before first use (an 'async' image drawn scaled gave a different resample from run to run: train wraps)
 const dd=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'decoding');Object.defineProperty(HTMLImageElement.prototype,'decoding',{get(){return dd.get.call(this);},set(v){dd.set.call(this,'sync');},configurable:true});
 const di=P.drawImage;P.drawImage=function(im,...r){let e=ink.get(this.canvas);if(!e)ink.set(this.canvas,e={fonts:{},texts:[],measured:0});if(!(im instanceof HTMLCanvasElement)){(e.images||(e.images=[])).push(im.currentSrc||im.src||im.constructor.name);}return di.call(this,im,...r);};
})();
</script><script src="/__bundle.js"></script><script>
(async()=>{try{
 const fl=${JSON.stringify(fonts.map(f=>({url:'/__fonts/'+encodeURIComponent(f.file),family:f.family,weight:f.weight,style:f.style})).concat(webFonts))};
 for(const f of fl){const ff=new FontFace(f.family,'url('+JSON.stringify(f.url).slice(1,-1)+')',{weight:f.weight,style:f.style});await ff.load();document.fonts.add(ff);}
 await document.fonts.ready;
 const T=__req('node_modules/three/build/three.cjs');const REC=[];window.__REC=REC;let phase='load';
 for(const k of Object.keys(T)){const C=T[k];if(typeof C!=='function'||!C.prototype)continue;if(!(C===T.Texture||C.prototype instanceof T.Texture))continue;
  const W=class extends C{constructor(...a){super(...a);REC.push({t:this,cls:k,stack:new Error().stack,phase,v0:-1});}};Object.defineProperty(W,'name',{value:C.name});T[k]=W;}
 const t0=performance.now();const world=__req('lib/town/world.ts');const tLoad=performance.now()-t0;phase='build';
 const scene=new T.Scene();const gen=world.buildTownSteps(scene);let built;
 for(;;){const r=gen.next();if(r.done){built=r.value;break;}if(r.value&&typeof r.value.then==='function')await r.value;else await new Promise(res=>setTimeout(res,0));}
 const tBuild=performance.now()-t0;phase='after';window.__built=built;window.__scene=scene;
 for(const r of REC)r.vBuild=r.t.version;
 window.__phase=p=>{phase=p;};window.__timing={tLoad,tBuild};document.title='built';
}catch(e){window.__err=String(e&&e.stack||e);document.title='error';}})();
</script>`;
 const {chromium}=require(path.join(root,'node_modules/playwright'));
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-gpu','--disable-gpu-compositing','--font-render-hinting=none','--disable-lcd-text','--force-color-profile=srgb']});
 const out={textures:[],errors:[],requests:[]};
 try{
  const page=await browser.newPage({viewport:{width:800,height:600},deviceScaleFactor:1});
  page.on('pageerror',e=>out.errors.push('pageerror '+e.message));page.on('console',m=>{if(m.type()==='error')out.errors.push('console '+m.text().slice(0,300));});
  await page.route('http://fi.bake/**',async route=>{const u=new URL(route.request().url());out.requests.push(u.pathname);
   if(u.pathname==='/'||u.pathname==='/index.html')return route.fulfill({contentType:'text/html',body:html});
   if(u.pathname==='/__bundle.js')return route.fulfill({contentType:'text/javascript',body:bundle.js});
   let f=u.pathname.startsWith('/__fonts/')?path.join(fontsDir,decodeURIComponent(u.pathname.slice(9))):path.join(root,'public',decodeURIComponent(u.pathname));
   if(!fs.existsSync(f)||fs.statSync(f).isDirectory())return route.fulfill({status:404,body:''});
   return route.fulfill({contentType:MIME[path.extname(f).toLowerCase()]||'application/octet-stream',body:fs.readFileSync(f)});});
  const t0=Date.now();await page.goto('http://fi.bake/'+query);
  await page.waitForFunction(()=>document.title==='built'||document.title==='error',null,{timeout:240000});
  const err=await page.evaluate(()=>window.__err);if(err)throw new Error('build failed in page: '+err);
  // settle: async art (club art images for the train wraps, etc.) arrives after the build
  if(opts.afterBuild)await page.evaluate(opts.afterBuild);
  // tex-more: pictures made outside the island build (the game's own makers, called in page; phase 'extra')
  if(opts.extra){await page.evaluate(opts.extra);try{await page.waitForLoadState('networkidle',{timeout:15000});}catch{/* settle below */}if(opts.extra2){await page.waitForTimeout(300);await page.evaluate(opts.extra2);try{await page.waitForLoadState('networkidle',{timeout:15000});}catch{/* */}}}
  await page.waitForTimeout(opts.settleMs??1500);
  out.timing=Object.assign(await page.evaluate(()=>window.__timing),{wallMs:Date.now()-t0});
  // usage map (materials of the final scene) + per-texture meta
  const metas=await page.evaluate(()=>{
   const REC=window.__REC,idx=new Map(REC.map((r,i)=>[r.t,i])),use=REC.map(()=>[]);
   window.__scene.traverse(o=>{const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];for(const m of ms){for(const k of Object.keys(m)){const v=m[k];if(v&&v.isTexture&&idx.has(v))use[idx.get(v)].push({obj:o.name||o.type,chunk:o.name.startsWith('island-chunk-'),slot:k,mat:m.name||m.type,visible:o.visible});}
    if(m.uniforms)for(const [k,u] of Object.entries(m.uniforms))if(u&&u.value&&u.value.isTexture&&idx.has(u.value))use[idx.get(u.value)].push({obj:o.name||o.type,chunk:o.name.startsWith('island-chunk-'),slot:'u:'+k,mat:m.name||m.type,visible:o.visible});}});
   return REC.map((r,i)=>{const t=r.t,im=t.image,e=im&&window.__ink.get(im);
    const kind=im instanceof HTMLCanvasElement?'canvas':(im&&im.data)?'data':im instanceof HTMLImageElement?'img':im instanceof ImageBitmap?'bitmap':im?String(im.constructor&&im.constructor.name):'none';
    const u=use[i];const uniq=[];const seen=new Set();for(const x of u){const key=x.obj+'|'+x.slot;if(seen.has(key))continue;seen.add(key);uniq.push(x);}
    return {i,cls:r.cls,phase:r.phase,stack:r.stack,kind,w:im?(im.width||0):0,h:im?(im.height||0):0,name:t.name,uuid:t.uuid,
     flags:{wrapS:t.wrapS,wrapT:t.wrapT,magFilter:t.magFilter,minFilter:t.minFilter,colorSpace:t.colorSpace,flipY:t.flipY,anisotropy:t.anisotropy,generateMipmaps:t.generateMipmaps,premultiplyAlpha:t.premultiplyAlpha,format:t.format,type:t.type,unpackAlignment:t.unpackAlignment,
      repeat:[t.repeat.x,t.repeat.y],offset:[t.offset.x,t.offset.y],rotation:t.rotation,keepCanvas:!!(t.userData&&t.userData.keepCanvas)},
     version:{build:r.vBuild,now:t.version},ink:e?{fonts:e.fonts,texts:e.texts,measured:e.measured,images:e.images||[]}:null,
     dataType:kind==='data'?im.data.constructor.name:null,use:uniq.slice(0,12),useCount:uniq.length,chunkUse:uniq.filter(x=>x.chunk).length,sameCanvasAs:-1};});});
  // shared canvases (two textures over one canvas)
  const canvIdx=await page.evaluate(()=>{const m=new Map();return window.__REC.map((r,i)=>{const im=r.t.image;if(!im||typeof im!=='object')return -1;if(m.has(im))return m.get(im);m.set(im,i);return i;});});
  for(const m of metas){m.sameCanvasAs=canvIdx[m.i]===m.i?-1:canvIdx[m.i];m.at=mapStack(m.stack);delete m.stack;}
  // pixels
  const want=opts.pixels===false?[]:metas.filter(m=>(m.kind==='canvas'||m.kind==='data'||m.kind==='img'||m.kind==='bitmap')&&m.w>0&&m.h>0&&m.sameCanvasAs<0);
  for(const m of want){
   const b64=await page.evaluate(i=>{const t=window.__REC[i].t,im=t.image;let px;
    if(im&&im.data){const d=im.data;if(!(d instanceof Uint8Array||d instanceof Uint8ClampedArray))return 'T:'+d.constructor.name;px=new Uint8Array(d.buffer,d.byteOffset,d.byteLength);}
    else{let c=im;if(!(im instanceof HTMLCanvasElement)){c=document.createElement('canvas');c.width=im.width;c.height=im.height;c.getContext('2d').drawImage(im,0,0);}
     const g=c.getContext('2d');if(!g)return 'X:nocontext';px=new Uint8Array(g.getImageData(0,0,c.width,c.height).data.buffer);}
    let s='';const CH=0x8000;for(let k=0;k<px.length;k+=CH)s+=String.fromCharCode.apply(null,px.subarray(k,k+CH));return btoa(s);},m.i);
   if(b64.startsWith('T:')||b64.startsWith('X:')){m.pixelNote=b64;continue;}
   m.rgba=Buffer.from(b64,'base64');if(m.kind==='data'&&m.rgba.length!==m.w*m.h*4)m.pixelNote='data bytes '+m.rgba.length+' != w*h*4';}
  out.textures=metas;out.fonts=fonts;out.webFonts=webFonts;out.bundleFiles=bundle.files;
  if(opts.inPage)out.inPage=await opts.inPage(page);
  await page.close();
 }finally{await browser.close();}
 return out;}
module.exports={capture};
if(require.main===module)capture({pixels:false}).then(o=>{console.log(JSON.stringify({timing:o.timing,errors:o.errors.slice(0,10),n:o.textures.length}));
 for(const m of o.textures)console.log(m.i,m.cls,m.kind,m.w+'x'+m.h,m.phase,(m.at[0]||'?'),'|',(m.at[1]||''),'| use',m.useCount,'chunk',m.chunkUse,'v',m.version.build+'/'+m.version.now,m.ink?Object.keys(m.ink.fonts).join(';').slice(0,80):'');}).catch(e=>{console.error(e);process.exit(1);});
