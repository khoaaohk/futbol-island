// /games "Inside the island" gallery (Dec 8 2026, games-media-A): every still sits right after ITS OWN clip, matched by key
// (lib/site/gameMedia.ts islandGalleryItems). Until Dec 8 the stills were dealt out by index, so e.g. the stadium's stands sat under
// the fishing clip. Also: the clips keep ISLAND_DEFS' order, nothing is dropped or doubled, and every file named exists with the
// sizes lib/site/gameMedia.json records. usage: node tests/games-island-gallery.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.join(__dirname,'..');
const cache=new Map();
function load(file){
 if(cache.has(file))return cache.get(file).exports;
 if(file.endsWith('.json'))return JSON.parse(fs.readFileSync(file,'utf8'));
 const mod={exports:{}};cache.set(file,mod);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true,resolveJsonModule:true}}).outputText;
 const req=id=>{
  if(!id.startsWith('.')&&!id.startsWith('@/'))return require(id);
  const base=id.startsWith('@/')?path.join(root,id.slice(2)):path.resolve(path.dirname(file),id);
  for(const f of [base,base+'.ts',base+'.tsx',base+'.json'])if(fs.existsSync(f)&&fs.statSync(f).isFile())return load(f);
  throw new Error('Cannot resolve '+id+' from '+file);};
 new Function('exports','module','require',out)(mod.exports,mod,req);
 return mod.exports;
}
const gm=load(path.join(root,'lib/site/gameMedia.ts')),M=load(path.join(root,'lib/site/gameMedia.json'));
const keyOf=src=>path.basename(src).replace(/-\d+\.webp$/,'');
const clips=gm.islandClips(),stills=gm.islandStills();
assert(clips.length>=8&&stills.length>=8,`island clips (${clips.length}) and stills (${stills.length})`);
for(const s of stills)assert.equal(s.key,keyOf(s.src),`${s.src} carries its clip's key`);
for(const skip of [gm.GAMES_LEAD_CLIP,undefined]){
 const items=gm.islandGalleryItems(skip),shown=clips.filter(c=>c.key!==skip);
 assert.deepEqual(items.filter(x=>'c' in x).map(x=>x.c.key),shown.map(c=>c.key),`skip=${skip}: the clips keep their designed order`);
 assert.equal(items.filter(x=>'s' in x).length,stills.length,`skip=${skip}: every still is shown once`);
 assert.equal(new Set(items.filter(x=>'s' in x).map(x=>x.s.src)).size,stills.length,`skip=${skip}: no still twice`);
 let cur=null,tail=false;
 for(const x of items){
  if('c' in x){assert(!tail,`skip=${skip}: no clip after the unpaired stills`);cur=x.c.key;continue;}
  const k=keyOf(x.s.src);
  if(shown.some(c=>c.key===k))assert.equal(k,cur,`skip=${skip}: ${x.s.src} sits with the ${k} clip, not under ${cur}`);
  else tail=true;
 }
}
// the regression the audit found: stadium-2 directly after the fishing clip
const items=gm.islandGalleryItems(gm.GAMES_LEAD_CLIP),fi=items.findIndex(x=>'c' in x&&x.c.key==='fishing');
if(fi>=0&&items[fi+1]&&'s' in items[fi+1])assert.equal(keyOf(items[fi+1].s.src),'fishing','a fishing still follows the fishing clip');
// files and manifest agree (sizes are what the encode step wrote)
const pub=rel=>path.join(root,'public',rel);
for(const c of clips){for(const f of [c.mp4,c.webm,c.poster])assert(fs.existsSync(pub(f)),`${f} exists`);
 const m=M.clips[c.key];assert.equal(fs.statSync(pub(c.mp4)).size,m.mp4,`${c.mp4} bytes match gameMedia.json`);assert.equal(fs.statSync(pub(c.webm)).size,m.webm,`${c.webm} bytes match gameMedia.json`);assert.equal(fs.statSync(pub(c.poster)).size,m.poster.bytes,`${c.poster} bytes match gameMedia.json`);}
for(const s of stills){assert(fs.existsSync(pub(s.src)),`${s.src} exists`);const m=M.shots[s.key].find(x=>s.src.endsWith('/'+x.file));assert.equal(fs.statSync(pub(s.src)).size,m.bytes,`${s.src} bytes match gameMedia.json`);}
console.log(`games-island-gallery: ok (${clips.length} clips, ${stills.length} stills, paired by key)`);
