// load.cjs : TypeScript modules in plain Node, with the live island's west (stadium 2) as the page has it. loader({search,s2,cove}) -> load(rel)
const fs=require('fs'),path=require('path'),W=path.resolve(__dirname,'../..'),crypto=require('crypto');
const ts=require(W+'/node_modules/typescript');exports.W=W;exports.S=process.env.SCR||path.join(require('os').tmpdir(),'fi-west');fs.mkdirSync(exports.S+'/tsc',{recursive:true});
const out=file=>{const src=fs.readFileSync(file,'utf8'),k=exports.S+'/tsc/'+crypto.createHash('sha1').update(src).digest('hex')+'.js';if(fs.existsSync(k))return fs.readFileSync(k,'utf8');const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true,jsx:ts.JsxEmit.React}}).outputText;fs.writeFileSync(k,js);return js;};
exports.loader=(o={})=>{const cache=new Map(),win=o.search?{location:{search:o.search}}:undefined;
 const resolve=(from,s)=>{const b=s.startsWith('@/')?path.join(W,s.slice(2)):path.resolve(path.dirname(from),s);for(const e of ['.ts','.tsx','/index.ts','/index.tsx','.js','.cjs','.json',''])if(fs.existsSync(b+e)&&fs.statSync(b+e).isFile())return b+e;throw new Error('no '+s+' from '+from);};
 const load=file=>{file=path.isAbsolute(file)?file:path.join(W,file);if(cache.has(file))return cache.get(file).exports;const mod={exports:{}};cache.set(file,mod);
  if(file.endsWith('.json')){mod.exports=JSON.parse(fs.readFileSync(file,'utf8'));return mod.exports;}if(/\.(css|webp|png|svg)$/.test(file))return mod.exports;
  const req=s=>/\.(css|webp|png|svg)$/.test(s)?{}:s.startsWith('.')||s.startsWith('@/')?load(resolve(file,s)):require(require.resolve(s,{paths:[W]}));
  try{new Function('exports','module','require','window',out(file))(mod.exports,mod,req,win);}catch(e){cache.delete(file);throw e;}return mod.exports;};
 globalThis.__fiStadium2Land=null;if(o.s2!==false)globalThis.__fiStadium2Land=load('lib/town/stadium2Land.ts');
 globalThis.__fiCove=null;if(o.cove){load('lib/town/shoreHills/island.ts');globalThis.__fiCove=load('lib/town/shoreHills/index.ts');}
 return load;};

/** The live island's shore (stadium 2) as [x, z], its rails, and metres from the rails on the sea's side in the west (below 0 behind them). */
let isle=null;exports.island=()=>isle??=(()=>{const L=exports.loader({search:'?look=comic&lag_stadium2=1'}),shore=L('lib/town/shoreline.ts').ISLAND_SHORE.map(p=>[p.x,p.z]),T=L('lib/town/trainTrack.ts').TRACK,E=L('lib/town/elevation.ts');
 const near=(x,z)=>{let b=1e9,k=0;for(let i=0;i<T.n;i++){const d=(T.x[i]-x)**2+(T.z[i]-z)**2;if(d<b){b=d;k=i;}}return {d:Math.sqrt(b),side:T.tx[k]*(z-T.z[k])-T.tz[k]*(x-T.x[k])};},sign=Math.sign(near(-415,-30).side);
 return {L,E,T,shore,seaSide:(x,z)=>{const n=near(x,z);return Math.sign(n.side)===sign?n.d:-n.d;}};})();
