// THE BALL (the stadium's outside with ?shore=1, lib/town/stadium2/face.ts): builds the stadium's real meshes in Node with mount.ts itself.
// make('today') = the raised stadium without the new outside, make('ball') = with it.
const fs=require('fs'),path=require('path'),ts=require('typescript');const base=path.resolve(__dirname,'../..');exports.base=base;
exports.make=async function(which,o={}){
 const T=require('three'),utils=await import(path.join(base,'node_modules/three/examples/jsm/utils/BufferGeometryUtils.js')),cache=new Map(),G={};
 const ctx=new Proxy({measureText:()=>({width:20})},{get:(o,k)=>k in o?o[k]:()=>({addColorStop(){},data:new Uint8ClampedArray(4)}),set:()=>true});
 const sb={console:{log(){},info(){},warn(){},error:console.error},URLSearchParams,performance,setTimeout,clearTimeout,setInterval,clearInterval,window:o.window,document:{createElement:()=>({width:0,height:0,style:{},getContext:()=>ctx}),addEventListener(){}},navigator:{userAgent:'node'}};
 function load(file){for(const c of [file+'.ts',file+'.tsx',path.join(file,'index.ts'),file])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
  if(file.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(file,'utf8'));return m.exports;}
  const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.React}}).outputText;
  new Function('module','exports','require','globalThis',...Object.keys(sb),out)(m,m.exports,id=>id==='three'?T:id.includes('BufferGeometryUtils')?utils:(id.startsWith('.')||id.startsWith('@/'))?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(id),G,...Object.values(sb));
  return m.exports;}
 const L=f=>load(path.join(base,f));G.__fiStadium2Land=L('lib/town/stadium2Land');if(!o.live)G.__fiShore=L('lib/town/shoreAll/index');/* the land first, as scripts/shore-hand.cjs */
 const WA=L('lib/town/wallArt'),M=L('lib/town/stadium2/mount');for(const [,m] of cache)if(m.exports&&m.exports.WALLS&&typeof m.exports.WALLS==='object'&&'m' in m.exports.WALLS)m.exports.WALLS.m=WA;
 const F=which==='ball'?L('lib/town/stadium2/face'):null;if(F&&process.env.FACE_SKIN)Object.assign(F.SKIN,JSON.parse(process.env.FACE_SKIN));/* a trial: FACE_SKIN='{"peak":33}' */L('lib/town/stadium2/faceGate').FACE.m=F;
 const mount=o.dry?null:M.mountStadium2({paintMaterial:new T.MeshLambertMaterial({vertexColors:true}),platform:false,textures:[],materials:[],gateSign:null});
 return {T,L,F,mount,meshes:mount?mount.meshes:[]};
};
