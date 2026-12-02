#!/usr/bin/env node
// tex-load (P1b, Dec 1 2026): publish a finished picture bake (scripts/bake-textures.cjs) into public/island/p/ for the device loader
// (lib/town/islandTextures.ts). Copies the UASTC KTX2 atlases (content-addressed: <sha256-16>.ktx2, never rewritten) and writes the
// RUNTIME manifest (only what the device reads: atlas files + per picture its atlas, uv rect, the flags the game set, liveRect) as
// /island/p/<sha256-16>.json. scripts/bake-island-stable.cjs finds that file (format fi-island-textures) and lists it in the island
// manifest v3 as the optional entry `textures:{file,hash,bytes,v:1}`; today's client ignores it. Old texture files in p/ that the new
// manifest does not reference are removed (`--keep-old` keeps them).
// usage: node scripts/tex-bake/publish.cjs [--from .tex-bake] [--keep-old]
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d;};
const FROM=path.resolve(arg('--from',path.join(root,'.tex-bake'))),PD=path.join(root,'public/island/p');
const fnv1a=u8=>{let h=0x811c9dc5;for(let i=0;i<u8.length;i++){h^=u8[i];h=Math.imul(h,0x01000193);}return (h>>>0).toString(16).padStart(8,'0');};
const sha16=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,16);
// tex-more (Dec 2 2026): families shipped DARK (listed, not fetched, drawn as before unless `&pb_texdark=1`): the title warm-up
// (islandWarm) makes the bean face, sky, FX mask and shirt digits 10-150 ms after the downloads start, so on the pre-built path they
// always arrived late (beacon `tex:fallback <family> late`) and only added bytes. A deferred fill (same texture object, bytes copied
// in when they land) is the follow-up that would let them help.
const DARK=new Set(['bean-face','sky','comic-fx','shirt-digits']);
const FLAGS=['wrapS','wrapT','magFilter','minFilter','colorSpace','anisotropy','generateMipmaps','premultiplyAlpha','format','type','flipY','repeat','offset','keepCanvas'];
function publish(){
 const full=JSON.parse(fs.readFileSync(path.join(FROM,'textures-manifest.json'),'utf8'));
 if(full.format!=='fi-island-textures'||full.v!==1)throw new Error('not a picture bake: '+FROM);
 fs.mkdirSync(PD,{recursive:true});
 const atlases=[],index=new Map();
 for(const a of full.atlases){const raw=a.codec==='raw-gz',f=raw?a.raw:a.uastc;if(!f)throw new Error('no uastc file for '+a.name+' (bake with TEX_MODES=uastc)');
  // tex-more: raw-gz atlases (<sha16>.rgbz: gzip of the exact RGBA bytes three uploads) ship as they are
  const src=path.join(FROM,'p',path.basename(f.file)),b=fs.readFileSync(src);if(b.length!==f.bytes)throw new Error('size mismatch '+src);
  const name=sha16(b)+(raw?'.rgbz':'.ktx2');if(name!==path.basename(f.file))throw new Error('not content-addressed: '+src);
  const to=path.join(PD,name);if(!fs.existsSync(to))fs.copyFileSync(src,to);
  index.set(a.name,atlases.length);atlases.push({name:a.name,w:a.w,h:a.h,file:'/island/p/'+name,bytes:b.length,fnv:fnv1a(b),gpu:a.gpu?.astc4x4??null,repeat:a.repeat??undefined,...(a.set>1?{set:a.set}:{}),...(raw?{codec:'raw-gz'}:{}),...(a.pictures.every(id=>DARK.has(full.pictures[id].family))?{dark:1}:{})});}
 const pictures={},families={};
 for(const [id,p] of Object.entries(full.pictures)){const f={};for(const k of FLAGS)f[k]=p.flags[k];
  // sign plates: the FIRST text drawn (= the sign() call's text; a plate finished by a later draw, e.g. the stadium gate's wordmark, has
  // more texts and a longer id): the device finds a plate by that text + its occurrence, in this (build) order
  pictures[id]={a:index.get(p.atlas),uv:p.uv,size:p.size,flags:f,...(p.liveRect?{liveRect:p.liveRect}:{}),...(p.family==='sign'?{first:p.text[0]??''}:{})};(families[p.family]??=[]).push(id);}
 const m={format:'fi-island-textures',v:1,content:'sha256-file-16',codec:'uastc',made:full.made,bake:{basisu:full.bake.basisu,chrome:full.bake.chrome,seed:full.seed},
  pictures:Object.keys(pictures).length,bytes:atlases.reduce((s,a)=>s+a.bytes,0),gpu:atlases.reduce((s,a)=>s+(a.gpu||0),0),atlases,families,map:pictures};
 const body=Buffer.from(JSON.stringify(m)),mf=sha16(body)+'.json';fs.writeFileSync(path.join(PD,mf),body);
 if(!process.argv.includes('--keep-old')){const live=new Set([mf,...atlases.map(a=>path.basename(a.file))]);
  for(const f of fs.readdirSync(PD)){if(live.has(f))continue;if(/^[0-9a-f]{16}\.(?:ktx2|rgbz)$/.test(f))fs.rmSync(path.join(PD,f));
   else if(/^[0-9a-f]{16}\.json$/.test(f)){try{if(JSON.parse(fs.readFileSync(path.join(PD,f),'utf8')).format==='fi-island-textures')fs.rmSync(path.join(PD,f));}catch{/* not ours */}}}}
 console.log(`tex publish: ${m.pictures} pictures, ${atlases.length} atlases, ${(m.bytes/1048576).toFixed(2)} MB -> /island/p/${mf} (${(body.length/1024).toFixed(0)} KB)`);
 return {file:'/island/p/'+mf,bytes:body.length};
}
module.exports={publish};
if(require.main===module)publish();
