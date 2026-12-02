#!/usr/bin/env node
// tex-bake (P1a of DOWNLOAD-ONLY-PLAN-DEC1, Dec 1 2026): every STATIC picture the island draws on a 2D canvas, drawn at BUILD time by the
// game's own code in headless Chrome (scripts/tex-bake/capture.cjs runs lib/town/world.ts buildTownSteps), packed into atlases (<= 2048²,
// grouped by island area; the 82 sign plates are one family), written as lossless PNG (+ KTX2 when basisu is present) under
// content-addressed names, plus textures-manifest.json (ids tex:<family>:<instance>, rects, original sizes, sampling flags, fonts).
// Nothing in the game reads these files yet (P1b = the device loader). Not wired into prebuild.
// usage: node scripts/bake-textures.cjs [--out <dir>] [--fonts <dir>] [--seed N] [--no-ktx2] [--keep-raw]
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib'),{execFileSync}=require('node:child_process');
const {capture}=require('./tex-bake/capture.cjs'),{classify}=require('./tex-bake/families.cjs'),{encodePNG,decodePNG}=require('./tex-bake/png.cjs');
const root=path.resolve(__dirname,'..');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d;},has=k=>process.argv.includes(k);
const OUT=path.resolve(arg('--out',path.join(root,'.tex-bake'))),FONTS=arg('--fonts',null),SEED=+arg('--seed','12345');
const PAD=4,ALIGN=4,MAXS=2048;
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
// ---- the club art for the train wraps: the game redraws the wrap atlas once clubArtReady() resolves (trainWraps.ts redraw); same call here
const afterBuild=async()=>{const r=window.__REC.find(r=>/^[^\n]*\n[^\n]*\n\s*at [^\n]*fi:\/\/\/lib\/town\/trainWraps\.ts/.test(r.stack)||r.stack.split('\n').find(l=>l.includes('fi:///'))?.includes('trainWraps.ts'));
 if(!r)return;const A=window.__req('lib/shop/clubArt.ts'),W=window.__req('lib/town/trainWraps.ts');await A.clubArtReady();const g=r.t.image.getContext('2d');
 // draw twice: the first scaled drawImage of each club mask warms Chrome's decode cache; the second is the one kept (identical run to run)
 W.drawWrapAtlas(g);await new Promise(ok=>setTimeout(ok,200));W.drawWrapAtlas(g);r.t.needsUpdate=true;};
// ---- tex-more (Dec 2 2026): pictures made OUTSIDE the island build: the game's own makers, called after it (families.cjs set 2).
// Vending: its product pictures arrive async; the atlas is drawn twice (the first warms the decode cache, like the train wraps), the
// first one's record dropped; the kept atlas is read after its pictures have landed (network idle + settle).
const {EXTRA_MODULES,extra,extra2}=require('./tex-bake/extras.cjs');
// ---- which installed family each canvas font string resolves to (first family in its list that this browser has), per font string
const inPage=async(page)=>page.evaluate(()=>{const fonts=new Set();for(const r of window.__REC){const e=r.t.image&&window.__ink.get(r.t.image);if(e)for(const f of Object.keys(e.fonts))fonts.add(f);}
 const c=document.createElement('canvas').getContext('2d'),probe='mmmmmmmmmmlli 0123456789 WWWW @#&',w=f=>{c.font=f;return c.measureText(probe).width;};
 const res={};for(const f of fonts){const m=f.match(/^(.*?\d+(?:\.\d+)?px)\s+(.*)$/);if(!m){res[f]={resolved:'?'};continue;}const pre=m[1];const fams=m[2].split(',').map(s=>s.trim().replace(/^["']|["']$/g,''));let got=null;
  for(const fam of fams){if(['serif','sans-serif','monospace','system-ui','cursive','fantasy','-apple-system'].includes(fam)){
    // a generic: name the concrete face it maps to here, when it is one of the usual candidates (widths equal on 3 probes)
    const cand={monospace:['Menlo','Monaco','Courier','Courier New','SF Mono','DejaVu Sans Mono','Liberation Mono'],'sans-serif':['Helvetica','Arial','Helvetica Neue','DejaVu Sans','Liberation Sans'],serif:['Times','Times New Roman','DejaVu Serif']}[fam]||[];
    const same=x=>['mmmmlli 01','WWW ij?!','Aa Bb 909'].every(pr=>{c.font=pre+' '+fam;const a=c.measureText(pr).width;c.font=pre+' '+JSON.stringify(x)+', '+(fam==='monospace'?'serif':'monospace');return Math.abs(a-c.measureText(pr).width)<1e-6;});
    const face=cand.find(same);got=fam+' (generic'+(face?' = '+face:fam==='system-ui'?' = San Francisco on Apple':'')+')';break;}
   const q=JSON.stringify(fam);if(w(pre+' '+q+', monospace')!==w(pre+' monospace')||w(pre+' '+q+', serif')!==w(pre+' serif')){got=fam;break;}}
  res[f]={resolved:got,weight:(pre.match(/\b(\d{3}|bold)\b/)||[])[1]||'400',style:/italic/.test(pre)?'italic':'normal'};}
 return {fontResolution:res,ua:navigator.userAgent};});
// Packing. Pictures that are ALREADY atlases with code-constant UVs (every family >= 512 px on a side) ship as an "atlas of one" at their
// native size: P1b swaps the source, no UV change, GPU size = today's. Small pictures (the 82 sign plates; any future <= 256² label) are
// packed per area into bins <= 2048², PAD px of edge-extended gutter on every side (mip-safe to level 2), origins on ALIGN px (4x4 blocks
// never straddle two pictures). Bins are trimmed to multiples of 8 (WebGL2 + KTX2 mip NPOT sizes; no POT needed: three only needs POT on
// WebGL1, which the island does not support).
function packGroup(items){
 const up=v=>Math.ceil(v/ALIGN)*ALIGN;for(const it of items){it.pw=up(it.w+2*PAD);it.ph=up(it.h+2*PAD);}
 // column packing (all sign plates share a width): items sorted by height desc, each placed in the shortest column that fits
 let rest=items.slice().sort((a,b)=>b.ph-a.ph||b.pw-a.pw||(a.id<b.id?-1:1));const bins=[];
 while(rest.length){const colW=Math.max(...rest.map(i=>i.pw)),ncol=Math.max(1,Math.floor(MAXS/colW)),cols=new Array(ncol).fill(0),pl=[],left=[];
  for(const it of rest){let best=-1;for(let c=0;c<ncol;c++)if(cols[c]+it.ph<=MAXS&&(best<0||cols[c]<cols[best]))best=c;if(best<0){left.push(it);continue;}pl.push({it,x:best*colW,y:cols[best]});cols[best]+=it.ph;}
  if(!pl.length)throw new Error('picture too big for '+MAXS+': '+rest[0].id);
  const r8=v=>Math.ceil(v/8)*8;bins.push({W:r8(Math.max(...pl.map(p=>p.x+p.it.pw))),H:r8(Math.max(...pl.map(p=>p.y+p.it.ph))),pl});rest=left;}
 return bins;}
// tex-more: a packed atlas is ONE GPU texture only if every picture in it samples it the same way (three keeps one WebGL texture per
// sampler setting of a shared source, and the CPU copy is released after the first upload): set-2 packs are split by sampler flags.
const sampSig=t=>{const f=t.flags;return 'a'+f.anisotropy+(f.wrapS!==1001||f.wrapT!==1001?'w'+f.wrapS+'-'+f.wrapT:'')+(f.minFilter!==1008?'m'+f.minFilter:'')+(f.magFilter!==1006?'g'+f.magFilter:'')+(f.colorSpace!=='srgb'?'-lin':'');};
const packable=t=>t.codec!=='raw'&&(t.family==='sign'||t.pack||(!t.standalone&&t.w<=256&&t.h<=256));
function compose(bin){const {W,H}=bin,buf=Buffer.alloc(W*H*4);
 for(const {it,x,y} of bin.pl){const ox=x+PAD,oy=y+PAD,src=it.rgba,w=it.w,h=it.h;
  for(let yy=-PAD;yy<h+PAD;yy++){const sy=Math.min(h-1,Math.max(0,yy)),dy=oy+yy;if(dy<0||dy>=H)continue;
   for(let xx=-PAD;xx<w+PAD;xx++){const sx=Math.min(w-1,Math.max(0,xx)),dx=ox+xx;if(dx<0||dx>=W)continue;src.copy(buf,(dy*W+dx)*4,(sy*w+sx)*4,(sy*w+sx)*4+4);}}
  it.rect=[ox,oy,w,h];}
 return buf;}
const flipRows=(w,h,rgba)=>{const o=Buffer.alloc(rgba.length),s=w*4;for(let y=0;y<h;y++)rgba.copy(o,(h-1-y)*s,y*s,y*s+s);return o;};
function basisu(){try{return execFileSync('basisu',['-version'],{encoding:'utf8'}).split('\n').find(l=>/v\d/.test(l)).trim();}catch{return null;}}
function encodeKTX2(pngFlipped,outFile,mode,repeat){// mode: uastc (UASTC 4x4 + RDO + zstd) | etc1s (max quality) | astc6 (raw ASTC 6x6 + zstd: ASTC devices only)
 const a=mode==='uastc'?['-uastc','-uastc_level','2','-uastc_rdo_l','0.5','-ktx2_zstandard_level','18']:mode==='astc6'?['-ldr_6x6','-effort','4']:['-q','255','-comp_level','2'];
 execFileSync('basisu',['-ktx2','-mipmap','-srgb','-mip_srgb',...(repeat?[]:['-mip_clamp']),...a,'-max_threads','3',...(mode==='uastc'?['-uastc_rdo_m']:[]),'-file',pngFlipped,'-output_file',outFile],{stdio:'pipe'});}
const MODES=(process.env.TEX_MODES||'uastc,etc1s').split(',');
(async()=>{
 const t0=Date.now();
 const cap=await capture({root,fontsDir:FONTS,seed:SEED,afterBuild,inPage,extra,extra2,extraModules:EXTRA_MODULES});
 const tCap=Date.now()-t0;if(cap.errors.length)console.log('page errors:',cap.errors.slice(0,5));
 const tex=classify(cap.textures);
 const bad=tex.filter(t=>t.outcome==='unclassified');if(bad.length){console.error('UNCLASSIFIED textures (add a rule in scripts/tex-bake/families.cjs):\n'+bad.map(t=>`  #${t.i} ${t.kind} ${t.w}x${t.h} at ${t.at.slice(0,2).join(' < ')}`).join('\n'));process.exit(2);}
 fs.rmSync(path.join(OUT,'p'),{recursive:true,force:true});fs.mkdirSync(path.join(OUT,'p'),{recursive:true});// the bake's own folder: no stale files
 const baked=tex.filter(t=>(t.outcome==='bake'||t.outcome==='split'));
 for(const t of baked){if(!t.rgba)throw new Error('no pixels for '+t.id+' '+(t.pixelNote||''));t.pixelSha=sha(t.rgba).slice(0,16);}
 // identical pictures (same size + bytes: e.g. the three "HALF-TIME CAFÉ" plates) share ONE rect: the later ones are aliases (sameAs)
 {const first=new Map();for(const t of baked){const k=t.w+'x'+t.h+':'+sha(t.rgba);if(first.has(k))t.sameAs=first.get(k);else first.set(k,t);}}
 // groups: one per area; RepeatWrapping pictures (standalone) get a file of their own
 const groups=new Map(),rawItems=[];for(const t of baked){if(t.sameAs)continue;const g=packable(t)?t.area+(t.pack?'-'+sampSig(t):''):t.area+'-'+t.family+(t.id.split(':')[2]==='atlas'?'':'-'+t.id.split(':')[2]);if(t.codec==='raw'){rawItems.push(t);continue;}if(!groups.has(g))groups.set(g,[]);groups.get(g).push(t);}
 // tex-more: raw pictures (codec 'raw'): one file each, gzip of the exact RGBA bytes three uploads (rows flipped when the game's texture
 // has flipY, so the device's DataTexture uploads them with flipY false). Deterministic: zlib level 9, no header time.
 const atlases=[];const hasBasis=!has('--no-ktx2')&&basisu();
 for(const [g,items] of [...groups].sort((a,b)=>a[0]<b[0]?-1:1)){
  const bins=items.length===1&&!packable(items[0])?[{W:items[0].w,H:items[0].h,pl:[{it:Object.assign(items[0],{pw:items[0].w,ph:items[0].h}),x:-PAD,y:-PAD}]}]:packGroup(items);
  bins.forEach((bin,k)=>{const rgba=compose(bin),png=encodePNG(bin.W,bin.H,rgba),h=sha(png).slice(0,16),name=`atlas-${g}${bins.length>1?'-'+k:''}`;
   fs.writeFileSync(path.join(OUT,'p',h+'.png'),png);
   for(const t of baked)if(t.sameAs&&bin.pl.some(p=>p.it===t.sameAs))t.rect=t.sameAs.rect;
   const a={name,group:g,w:bin.W,h:bin.H,set:Math.max(...bin.pl.map(p=>p.it.set||1)),png:{file:'/island/p/'+h+'.png',bytes:png.length},pictures:[...bin.pl.map(p=>p.it.id),...baked.filter(t=>t.sameAs&&bin.pl.some(p=>p.it===t.sameAs)).map(t=>t.id)]};
   if(hasBasis){const tmp=path.join(OUT,'_flip-'+name+'.png');fs.writeFileSync(tmp,encodePNG(bin.W,bin.H,flipRows(bin.W,bin.H,rgba)));
    const rep=bin.pl.some(p=>p.it.flags.wrapS===1000||p.it.flags.wrapT===1000);for(const mode of MODES){const f=path.join(OUT,'_'+name+'.'+mode+'.ktx2');const te=Date.now();encodeKTX2(tmp,f,mode,rep);a.encodeMs=(a.encodeMs||0)+(Date.now()-te);const b=fs.readFileSync(f),hh=sha(b).slice(0,16);fs.renameSync(f,path.join(OUT,'p',hh+'.ktx2'));a[mode]={file:'/island/p/'+hh+'.ktx2',bytes:b.length};}
    if(!has('--keep-raw'))fs.unlinkSync(tmp);}
   const px=bin.W*bin.H;a.gpu={rgba8:Math.round(px*4*4/3),astc4x4:Math.round(px*4/3),astc6x6:Math.round(Math.ceil(bin.W/6)*Math.ceil(bin.H/6)*16*4/3),etc2rgba:Math.round(px*4/3)};
   atlases.push(a);});}
 for(const t of rawItems){const rows=t.flags.flipY?flipRows(t.w,t.h,t.rgba):t.rgba,gz=zlib.gzipSync(rows,{level:9}),h=sha(gz).slice(0,16);fs.writeFileSync(path.join(OUT,'p',h+'.rgbz'),gz);
  t.rect=[0,0,t.w,t.h];const px=t.w*t.h;atlases.push({name:'atlas-'+t.area+'-'+t.family,group:t.area+'-'+t.family,w:t.w,h:t.h,codec:'raw-gz',set:t.set,rows:t.flags.flipY?'bottom-up':'top-down',raw:{file:'/island/p/'+h+'.rgbz',bytes:gz.length},
   gpu:{rgba8:Math.round(px*4*(t.flags.generateMipmaps?4/3:1)),astc4x4:Math.round(px*4*(t.flags.generateMipmaps?4/3:1)),astc6x6:Math.round(px*4*(t.flags.generateMipmaps?4/3:1)),etc2rgba:Math.round(px*4*(t.flags.generateMipmaps?4/3:1))},pictures:[t.id]});}
 // manifest
 const byId={};const picture=t=>{const a=atlases.find(a=>a.pictures.includes(t.id));const [x,y,w,h]=t.rect;
  return {id:t.id,family:t.family,outcome:t.outcome,area:t.area,signsRow:t.signsRow,atlas:a.name,rect:[x,y,w,h],
   // uv rect in the KTX2 file as three samples it (rows stored bottom-up = flipY true like the canvas): [u0,v0,u1,v1]
   uv:[x/a.w,1-(y+h)/a.h,(x+w)/a.w,1-y/a.h],size:[t.w,t.h],pixelSha:t.pixelSha,flags:t.flags,
   sameAs:t.sameAs?t.sameAs.id:undefined,liveRect:t.liveRect,fonts:t.ink?t.ink.fonts:{},text:t.ink?t.ink.texts.slice(0,6):[],images:t.ink?t.ink.images:[],chunkUse:t.chunkUse,useCount:t.useCount,createdAt:t.at[0],calledFrom:t.at[1]||''};};
 for(const t of baked)byId[t.id]=picture(t);
 const notBaked=tex.filter(t=>!(t.outcome==='bake'||t.outcome==='split')).map(t=>({id:t.id,family:t.family,outcome:t.outcome,kind:t.kind,size:[t.w,t.h],why:t.why,createdAt:t.at[0]}));
 const today=tex.filter(t=>t.kind==='canvas'||t.kind==='data'||t.kind==='img').reduce((s,t)=>{const b=t.w*t.h*(t.dataType==='Uint16Array'?8:4)*(t.flags.generateMipmaps&&t.flags.minFilter!==1006&&t.flags.minFilter!==1003?4/3:1);s.all+=b;if(byId[t.id])s.baked+=b;return s;},{all:0,baked:0});
 const sum=k=>atlases.reduce((s,a)=>s+(a[k]?a[k].bytes:0),0),gsum=k=>atlases.reduce((s,a)=>s+a.gpu[k],0);
 const man={format:'fi-island-textures',v:1,content:'sha256-file-16',made:'(deterministic: no timestamp)',seed:SEED,
  bake:{chrome:cap.inPage.ua,basisu:hasBasis||null,pad:PAD,align:ALIGN,max:MAXS,fontsDir:FONTS?path.relative(root,path.resolve(FONTS)):null,webFonts:cap.webFonts.map(f=>f.family),pngRows:'top-down',ktx2Rows:'bottom-up (flipY baked in: sample with flipY=false, uv as listed)',mipmaps:'ktx2: baked (basisu -mipmap -mip_srgb); png: none'},
  totals:{pictures:baked.length,atlases:atlases.length,pngBytes:sum('png'),uastcBytes:sum('uastc'),etc1sBytes:sum('etc1s'),astc6Bytes:sum('astc6'),
   gpuTodayAllBuildTextures:Math.round(today.all),gpuTodayBakedPictures:Math.round(today.baked),gpuAtlasRGBA8:gsum('rgba8'),gpuAtlasASTC4x4:gsum('astc4x4'),gpuAtlasASTC6x6:gsum('astc6x6')},
  atlases,pictures:byId,notBaked,fonts:{resolution:cap.inPage.fontResolution,suppliedFiles:(cap.fonts||[]).map(f=>f.file)}};
 const timing={captureMs:tCap,buildInPageMs:Math.round(cap.timing.tBuild),encodeMs:atlases.reduce((s,a)=>s+(a.encodeMs||0),0),totalMs:Date.now()-t0};for(const a of atlases)delete a.encodeMs;
 for(const f of fs.readdirSync(OUT))if(f.startsWith('_'))fs.unlinkSync(path.join(OUT,f));
 fs.writeFileSync(path.join(OUT,'textures-manifest.json'),JSON.stringify(man,null,1));fs.writeFileSync(path.join(OUT,'bake-timing.json'),JSON.stringify(timing));
 console.log(`tex-bake: ${baked.length} pictures -> ${atlases.length} atlases; png ${(sum('png')/1e6).toFixed(2)} MB${hasBasis?`, uastc ${(sum('uastc')/1e6).toFixed(2)} MB, etc1s ${(sum('etc1s')/1e6).toFixed(2)} MB`:''}; not baked ${notBaked.length}; ${((Date.now()-t0)/1000).toFixed(1)} s -> ${path.relative(root,OUT)}`);
})().catch(e=>{console.error(e);process.exit(1);});
