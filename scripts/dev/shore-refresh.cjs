#!/usr/bin/env node
// The shore field alone, made new from the top-down planes that the last island bake left behind (a second or two; no world bake, no textures).
// Use it when only the steps after the raster changed (lib/graphics/islandShore.ts) or how the finished numbers are rounded (scripts/bake-town.cjs roundShore).
// The old file stays where it is (names come from the content; live pages may still ask for it). A full island bake makes the same file.
// usage: node scripts/dev/shore-refresh.cjs [--dry]
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const base=path.resolve(__dirname,'../..'),dry=process.argv.includes('--dry'),dir=path.join(base,'public/island');process.chdir(base);
const {createLoader}=require('../../tests/summit-harness.cjs'),{roundShore}=require('../bake-town.cjs');
globalThis.window={location:{search:'?look=comic',hostname:'localhost'},addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false}),localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
for(const name of ['current.json','current-s2.json']){
 const cur=path.join(dir,name);if(!fs.existsSync(cur))continue;const id=JSON.parse(fs.readFileSync(cur,'utf8')).comic,wp=require('../island-lists.cjs').indexFile(path.join(dir,id,'packs'));if(!fs.existsSync(wp))continue;
 const wi=JSON.parse(fs.readFileSync(wp,'utf8')),e=wi.files['town-shore'],was=wi.files['shore-field'];if(!e||!was){console.log(id+': no baked shore');continue;}
 const planes=new Uint8Array(zlib.gunzipSync(fs.readFileSync(path.join(base,'public',e.file))));let done=false;
 for(const s2 of [false,true]){const load=createLoader();globalThis.__fiStadium2Land=s2?load('lib/town/stadium2Land.ts'):undefined;const S=load('lib/graphics/islandShore.ts'),C=load('lib/graphics/shoreFieldCodec.ts');
  if(S.SHORE_GRID.NX*S.SHORE_GRID.NZ*4!==planes.length)continue;let f=null,q=null;S.runShoreSync(S.shoreStepsFromPlanes(planes,(a,b)=>{f=a;q=b;},{quads:true}));roundShore(f,S.SHORE_LEVELS.water);
  const src=crypto.createHash('sha1').update(planes).digest('hex').slice(0,12),raw=Buffer.from(C.encodeShoreField(f,q,S.SHORE_GRID,S.SHORE_LEVELS,src)),gz=require('../island-gzip.cjs').gzipIsland(raw),sha1=crypto.createHash('sha1').update(raw).digest('hex').slice(0,12),file=`shore-field-${require('../island-gzip.cjs').nameOf(gz)}.bin.gz`;done=true;
  console.log(`${id}: ${path.basename(was.file)} ${(was.gzip/1024).toFixed(0)} KB -> ${file} ${(gz.length/1024).toFixed(0)} KB, ${f.tiles.length} tiles`+(sha1===was.sha1?' (the same)':dry?' (dry)':''));
  if(!dry&&sha1!==was.sha1){fs.writeFileSync(path.join(dir,'p',file),gz);wi.files['shore-field']={file:'/island/p/'+file,raw:raw.length,gzip:gz.length,sha1,src,sum:C.shoreFieldSum(f)};fs.writeFileSync(wp,JSON.stringify(wi,null,1));}
  break;}
 if(!done)console.log(id+': the planes fit no grid of today; run the island bake');}
process.exit(0);
