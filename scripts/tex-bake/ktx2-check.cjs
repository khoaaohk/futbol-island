#!/usr/bin/env node
// tex-bake: proves three 0.169's own KTX2Loader + Basis transcoder (node_modules/three/examples/jsm) reads the baked KTX2 files, in a real
// browser engine: loads each file, reports the GPU format it transcoded to, renders mip 0 1:1 (nearest, raw values: NoColorSpace) and reads
// the pixels back; compares them with the lossless PNG atlas (PSNR / max channel error over every picture, and over TEXT pictures only).
// usage: node scripts/tex-bake/ktx2-check.cjs <bake out dir> [--engine chrome|webkit] [--modes uastc,etc1s,astc6] [--crops <dir>]
const fs=require('node:fs'),path=require('node:path');const {decodePNG,encodePNG}=require('./png.cjs');
const root=path.resolve(__dirname,'../..');const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d;};
const OUT=path.resolve(process.argv[2]||path.join(root,'.tex-bake')),ENGINE=arg('--engine','chrome'),MODES=arg('--modes','uastc,etc1s,astc6').split(','),CROPS=arg('--crops',null);
const FMT={37808:'ASTC_4x4',37812:'ASTC_6x6',36492:'BC7 (BPTC)',37496:'ETC2_RGBA',36196:'ETC1',33779:'BC3 (S3TC DXT5)',33776:'BC1',35842:'PVRTC',1023:'RGBA8 (uncompressed)',37492:'ETC2_RGB'};
const html=`<!doctype html><body><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
try{const canvas=document.createElement('canvas');document.body.appendChild(canvas);
const r=new THREE.WebGLRenderer({canvas,alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true,antialias:false});
const L=new KTX2Loader().setTranscoderPath('/three/examples/jsm/libs/basis/').detectSupport(r);
const scene=new THREE.Scene(),cam=new THREE.OrthographicCamera(0,1,1,0,-1,1);
const mat=new THREE.ShaderMaterial({uniforms:{map:{value:null}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy*2.-1.,0.,1.);}',fragmentShader:'uniform sampler2D map;varying vec2 vUv;void main(){gl_FragColor=texture2D(map,vUv);}'});
const g=new THREE.PlaneGeometry(1,1);g.translate(.5,.5,0);scene.add(new THREE.Mesh(g,mat));
window.support={...L.workerConfig,webgl2:r.capabilities.isWebGL2,renderer:r.getContext().getParameter(r.getContext().VERSION)};
window.load=async(url)=>{const t=await L.loadAsync(url);const cs=t.colorSpace;t.colorSpace=THREE.NoColorSpace;t.minFilter=t.magFilter=THREE.NearestFilter;t.generateMipmaps=false;
 const w=t.image.width,h=t.image.height;r.setPixelRatio(1);r.setSize(w,h,false);mat.uniforms.map.value=t;r.render(scene,cam);
 const gl=r.getContext(),px=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);const err=gl.getError();
 let s='';for(let k=0;k<px.length;k+=0x8000)s+=String.fromCharCode.apply(null,px.subarray(k,k+0x8000));
 const info={w,h,format:t.format,mips:t.mipmaps.length,colorSpace:cs,flipY:t.flipY,glError:err};t.dispose();return {info,b64:btoa(s)};};
document.title='ready';}catch(e){window.__err=String(e.stack||e);document.title='error';}
</script>`;
const psnr=(mse)=>mse===0?Infinity:10*Math.log10(255*255/mse);
function cmpRect(A,B,W,[x,y,w,h]){let se=0,mx=0;for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){const o=(yy*W+xx)*4;const a=A[o+3];
  for(let k=0;k<4;k++){const d=Math.abs(A[o+k]-B[o+k]);if(k<3&&a===0)continue;se+=d*d;if(d>mx&&!(k<3&&a===0))mx=d;}}
 return {se,n:w*h*4,mx};}
(async()=>{
 const man=JSON.parse(fs.readFileSync(path.join(OUT,'textures-manifest.json'),'utf8'));
 const pw=require(path.join(root,'node_modules/playwright'));
 const browser=ENGINE==='webkit'?await pw.webkit.launch({headless:true}):await pw.chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const res={engine:ENGINE,files:[],errors:[]};const keepFor=new Map();
 try{const page=await browser.newPage({viewport:{width:2100,height:2100}});page.on('pageerror',e=>res.errors.push(e.message));
  await page.route('http://fi.bake/**',route=>{const u=new URL(route.request().url()).pathname;
   if(u==='/')return route.fulfill({contentType:'text/html',body:html});
   let f=u.startsWith('/three/')?path.join(root,'node_modules/three',u.slice(7)):u.startsWith('/island/p/')?path.join(OUT,'p',u.slice(10)):null;
   if(!f||!fs.existsSync(f))return route.fulfill({status:404,body:''});
   const ext=path.extname(f);return route.fulfill({contentType:ext==='.js'?'text/javascript':ext==='.wasm'?'application/wasm':'application/octet-stream',body:fs.readFileSync(f)});});
  await page.goto('http://fi.bake/');await page.waitForFunction(()=>document.title!=='',null,{timeout:30000});
  const e=await page.evaluate(()=>window.__err);if(e)throw new Error(e);res.support=await page.evaluate(()=>window.support);
  for(const a of man.atlases){const ref=decodePNG(fs.readFileSync(path.join(OUT,'p',path.basename(a.png.file))));
   for(const mode of MODES){if(!a[mode])continue;let out;try{out=await page.evaluate(u=>window.load(u),a[mode].file);}catch(err){res.files.push({atlas:a.name,mode,error:String(err.message).slice(0,200)});continue;}
    const raw=Buffer.from(out.b64,'base64'),W=out.info.w,H=out.info.h,top=Buffer.alloc(raw.length);for(let y=0;y<H;y++)raw.copy(top,(H-1-y)*W*4,y*W*4,(y+1)*W*4);
    const sizeOk=W===a.w&&H===a.h;let all={se:0,n:0,mx:0},text={se:0,n:0,mx:0};
    if(sizeOk)for(const id of a.pictures){const p=man.pictures[id];const c=cmpRect(ref.rgba,top,W,p.rect);all.se+=c.se;all.n+=c.n;all.mx=Math.max(all.mx,c.mx);if(p.text&&p.text.length){text.se+=c.se;text.n+=c.n;text.mx=Math.max(text.mx,c.mx);}}
    res.files.push({atlas:a.name,mode,bytes:a[mode].bytes,format:FMT[out.info.format]||out.info.format,sizeOk,mips:out.info.mips,colorSpace:out.info.colorSpace,flipY:out.info.flipY,glError:out.info.glError,
     psnrAll:+psnr(all.se/Math.max(1,all.n)).toFixed(2),maxErrAll:all.mx,psnrText:text.n?+psnr(text.se/text.n).toFixed(2):null,maxErrText:text.n?text.mx:null});
    if(CROPS)keepFor.set(a.name+'|'+mode,{W,H,rgba:top});if(CROPS&&!keepFor.has(a.name+'|png'))keepFor.set(a.name+'|png',{W:ref.w,H:ref.h,rgba:ref.rgba});}}
  await page.close();}finally{await browser.close();}
 // crops for the owner: 4 text regions, each a strip  original | uastc | etc1s | astc6  at 1:1 (top row) and 2x nearest (bottom row)
 if(CROPS){fs.mkdirSync(CROPS,{recursive:true});const pick=[['sign',/^tex:sign:/],['facades','tex:comic-facades:atlas'],['rail-comic','tex:rail-comic:atlas'],['matchday','tex:comic-matchday:atlas']];
  const crops=[];for(const [label,sel] of pick){const id=typeof sel==='string'?sel:Object.keys(man.pictures).filter(k=>sel.test(k)&&man.pictures[k].size[1]<=80).sort((a,b)=>man.pictures[b].text.join(' ').length-man.pictures[a].text.join(' ').length)[0];const p=man.pictures[id];if(!p)continue;
   const a=man.atlases.find(a=>a.name===p.atlas);
   // the densest-text window: 240x120 at the picture's top-left text area (first third)
   const cw=Math.min(240,p.rect[2]),ch=Math.min(120,p.rect[3]),cx=p.rect[0]+Math.max(0,Math.floor((p.rect[2]-cw)/(label==='sign'?2:3))),cy=p.rect[1]+Math.max(0,Math.floor((p.rect[3]-ch)/(label==='sign'?2:3)));
   const srcs=['png',...MODES].map(m=>keepFor.get(a.name+'|'+m)).filter(Boolean);const gap=6,W1=srcs.length*(cw+gap),H1=ch+gap+ch*2,img=Buffer.alloc(Math.max(W1,srcs.length*(cw*2+gap))*H1*4,255);const IW=Math.max(W1,srcs.length*(cw*2+gap));
   srcs.forEach((s,k)=>{for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const so=((cy+y)*s.W+cx+x)*4,a8=s.rgba[so+3]/255;const put=(dx,dy)=>{const o=(dy*IW+dx)*4;for(let c=0;c<3;c++)img[o+c]=Math.round(s.rgba[so+c]*a8+255*(1-a8));img[o+3]=255;};
     put(k*(cw+gap)+x,y);if(k*(cw*2+gap)+2*x+1<IW)for(let j=0;j<4;j++)put(k*(cw*2+gap)+2*x+(j&1),ch+gap+2*y+(j>>1));}});
   const f=path.join(CROPS,`crop-${crops.length+1}-${label}-${ENGINE}.png`);fs.writeFileSync(f,encodePNG(IW,H1,img));crops.push({file:path.basename(f),picture:id,rect:[cx,cy,cw,ch],columns:['original',...MODES]});}
  res.crops=crops;}
 const outF=path.join(OUT,`ktx2-check-${ENGINE}.json`);fs.writeFileSync(outF,JSON.stringify(res,null,1));
 console.log(ENGINE,'support',JSON.stringify(res.support),'errors',res.errors.length);
 for(const m of MODES){const fs_=res.files.filter(f=>f.mode===m&&!f.error);const bad=res.files.filter(f=>f.mode===m&&(f.error||!f.sizeOk||f.glError));
  console.log(m.padEnd(6),'files',fs_.length,'bad',bad.length,'formats',[...new Set(fs_.map(f=>f.format))].join('/'),'PSNR all min',Math.min(...fs_.map(f=>f.psnrAll)),'text min',Math.min(...fs_.filter(f=>f.psnrText!=null).map(f=>f.psnrText)),'maxErr text',Math.max(...fs_.map(f=>f.maxErrText||0)));}
})().catch(e=>{console.error(e);process.exit(1);});
