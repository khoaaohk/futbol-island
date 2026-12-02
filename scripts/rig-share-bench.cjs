// mem_rigshare micro-benchmark (Dec 1 2026): 205 townsfolk-like rigs (bean style, appearance, hidden classic body released as
// islandNpcs does), switch on vs off.
// usage: node scripts/rig-share-bench.cjs   (Node only: CPU build time + geometry objects; GPU buffers / upload / memory are NOT measured here)
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),ts=require('typescript'),T=require('three');
const ROOT=path.join(__dirname,'..');
/** A fresh module graph; `share` false stubs lib/memSwitches.ts so mem_rigshare reads off (as `&mem_rigshare=0`). */
function graph(share){const loaded=new Map(),stub=path.join(ROOT,'lib/memSwitches.ts');
 function load(file){file=path.resolve(ROOT,file);if(loaded.has(file))return loaded.get(file);
  if(!share&&file===stub){const real=load2(file);const m={...real,memOn:(n,q)=>n==='rigshare'?false:real.memOn(n,q)};loaded.set(file,m);return m;}
  return load2(file);}
 function load2(file){const key=file+(file===stub&&!share?'#real':'');if(loaded.has(key))return loaded.get(key);const m={exports:{}};loaded.set(key,m.exports);
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,
   {module:m,exports:m.exports,Math,require:id=>id.startsWith('.')?load(path.resolve(path.dirname(file),id+(fs.existsSync(path.resolve(path.dirname(file),id+'.ts'))?'.ts':'.tsx'))):require(id)});
  loaded.set(key,m.exports);return m.exports;}
 return {CS:load('lib/graphics/characterStyle.ts'),P:load('lib/graphics/player.ts'),C:load('lib/graphics/rigGeometryCache.ts')};}
const ON=graph(true),OFF=graph(false);

const N=205,LOOKS=[{character:'female',face:'deep',clothing:'sunset',body:'strong'},{character:'male',face:'warm',clothing:'classic',body:'regular'},{character:'captain',face:'light',clothing:'coast',body:'slim'}];
const build=(G,style,id)=>{G.CS.setCharacterStyle(style);try{return G.P.createPlayer(id,'home');}finally{G.CS.setCharacterStyle(undefined);}};
const EMPTY=new T.BufferGeometry();
function run(G,style,release){G.C.trimRigGeometry();const t0=performance.now(),rigs=[];
 for(let i=0;i<N;i++){const r=build(G,style,'town-npc-'+i);r.setAppearance({...LOOKS[i%3]});
  if(release)r.root.traverse(o=>{if(o.isMesh&&o.userData.beanHidden){G.P.releaseRigPart(r.root,o.geometry);o.geometry=EMPTY;}});rigs.push(r);}
 const t1=performance.now(),all=new Set();let bytes=0;
 for(const r of rigs)r.root.traverse(o=>{if(o.isMesh&&o.geometry&&o.geometry!==EMPTY&&!all.has(o.geometry)){all.add(o.geometry);for(const a of Object.values(o.geometry.attributes))bytes+=a.array.byteLength;if(o.geometry.index)bytes+=o.geometry.index.array.byteLength;}});
 const shown=new Set();for(const r of rigs)r.root.traverse(o=>{if(o.isMesh&&o.geometry!==EMPTY){let v=true;for(let p=o;p;p=p.parent)if(!p.visible){v=false;break;}if(v)shown.add(o.geometry);}});
 const t2=performance.now();rigs.forEach(r=>r.dispose());const t3=performance.now();
 return {build:t1-t0,dispose:t3-t2,geoms:all.size,shown:shown.size,mb:bytes/1048576};}
const med=a=>[...a].sort((x,y)=>x-y)[a.length>>1];
for(const [style,release] of [['bean',true],['bean',false],['classic',false]]){
 run(ON,style,release);run(OFF,style,release);// warm-up (JIT)
 const on=[],off=[];for(let k=0;k<5;k++){off.push(run(OFF,style,release));on.push(run(ON,style,release));}
 const row=(name,r)=>`${name.padEnd(4)} build ${med(r.map(x=>x.build)).toFixed(0)} ms  dispose ${med(r.map(x=>x.dispose)).toFixed(1)} ms  geometry objects ${r[0].geoms} (drawable ${r[0].shown})  CPU vertex data ${r[0].mb.toFixed(1)} MB`;
 console.log(`${style}${release?' + release hidden classic (townsfolk / friends)':' (player / match / coach rigs keep the hidden body)'}, ${N} rigs, median of 5:`);
 console.log('  '+row('off',off));console.log('  '+row('on',on));
 ON.C.trimRigGeometry();if(ON.C.rigGeometryEntries().size)throw new Error('cache entries left: '+ON.C.rigGeometryEntries().size);}
