// Bakes the shapes of all animals of the big sea into one file: node scripts/bake-animals.cjs   ->  public/under/animals-<hash>.bin and its name in lib/under/life/readyFile.ts
// After any change of a shape (lib/under/life/*.ts, the great ones in lib/graphics/seaCreaturesKit.ts). How it is written: lib/under/life/ready.ts. Same input, same bytes: tests/under-ready.cjs bakes it again.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib'),crypto=require('node:crypto'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),out=path.join(base,'public/under'),name=path.join(base,'lib/under/life/readyFile.ts');
/** Modules of its own: the shapes of `kit.ts` are kept by name, and here none may be there before. */
function modules(){const loaded=new Map(),at=p=>fs.existsSync(p+'.ts')?p+'.ts':fs.existsSync(p+'.tsx')?p+'.tsx':p+'/index.ts';
 return function load(f){f=path.resolve(base,f);if(loaded.has(f))return loaded.get(f).exports;const m={exports:{}};loaded.set(f,m);
  vm.runInThisContext('(function(exports,module,require){'+ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText+'\n})',{filename:f})(m.exports,m,id=>id.startsWith('@/')?load(at(path.join(base,id.slice(2)))):id.startsWith('.')?load(at(path.resolve(path.dirname(f),id))):require(id));return m.exports;};}
/** Every shape the phone would work out, by the name it is kept under: [name, near, far, grids of near, grids of far or null (the same), great]. */
function shapes(){
 const load=modules(),K=load('lib/under/life/kit.ts'),{whole}=load('lib/under/shapes.ts'),G=load('lib/under/life/giants.ts'),S=load('lib/graphics/seaCreaturesKit.ts'),list=[];
 let patches=null;const build=K.build;K.build=p=>{assert(!patches,'one shape, one build');patches=p;return build(p);};
 const assert=(v,m)=>{if(!v)throw new Error(m);},near=l=>l.flatMap(p=>[p.us.length,p.vs.length]),far=l=>l.filter(p=>p.fu&&p.fv).flatMap(p=>[p.fu.length,p.fv.length]);
 for(const [n,make] of [load('lib/under/cast.ts'),load('lib/under/life/more.ts'),load('lib/under/life/third.ts')].flatMap(m=>m.MODELS)){patches=null;whole(K.ahead(n,make));assert(patches,n+' is made of patches');const b=K.known(n);list.push([n,b.near,b.far,near(patches),far(patches),false]);}
 for(const k of G.GIANTS){const b=whole(G.greatShapes(k));let l=null;S[{'whale-shark':'whaleSharkModel',humpback:'humpbackModel',manta:'mantaModel'}[k]](p=>{l=p;return null;});list.push([G.GREAT+k,b.near,b.far,b.near===b.far?[...far(l),...near(l)]:near(l),b.near===b.far?null:far(l),true]);}
 return list;}
/** The unzipped file. */
function write(list=shapes()){
 const P=Array.from({length:26},()=>[]),X=[[],[]],head=[];let n=0,i=0;const byte=(a,b,v)=>{const d=v<<16>>16,z=(d<<1^d>>31)&65535;a.push(z&255);b.push(z>>8);};
 const mesh=(g,grids,fine,soft,far,tell)=>{const at=k=>g.getAttribute(k).array,count=grids.reduce((s,v,k)=>k%2?s+v*grids[k-1]:s,0);if(count!==g.getAttribute('position').count)throw new Error('the grids of its patches are not its corners');
  const plane=(p,of)=>{const V=new Int32Array(count);for(let k=0;k<count;k++){V[k]=Math.round(of(k));if(V[k]!==V[k]<<16>>16)throw new Error('too large for 16 bits: plane '+p+' '+V[k]);}let k=0,first=0;for(let q=0;q<grids.length;q+=2){const w=grids[q+1],start=k;for(let r=0;r<grids[q];r++)for(let j=0;j<w;j++,k++)byte(P[2*p],P[2*p+1],V[k]-(!r?j?V[k-1]:first:j?V[k-1]+V[k-w]-V[k-w-1]:V[k-w]));first=V[start];}};
  const pos=at('position'),nor=at('normal'),aFar=at('aFar'),skin=at('aSkin'),u=2**fine;for(let a=0;a<3;a++){plane(a,k=>pos[k*3+a]*u);plane(3+a,far?()=>0:k=>aFar[k*3+a]*u);plane(6+a,soft?k=>nor[k*3+a]*2**11:k=>nor[k*4+a]);plane(10+a,k=>skin[k*4+1+a]*2**tell[a]);}
  plane(9,k=>{if(!Number.isInteger(skin[k*4]))throw new Error('a part is a whole number');return skin[k*4];});if(far&&pos.some((v,k)=>v!==aFar[k]))throw new Error('the coarse shape melts into itself');
  const I=g.index.array;let was=0;for(const v of I){byte(X[0],X[1],v-was);was=v;}n+=count;i+=I.length;return[grids,I.length];};
 for(const [name_,near,far,a,b,great] of list){const f=great?11:12,/** What the paint reads: as fine as a place, or as 16 bits allow (some count: which arm, which spine, and how far along it). */tell=[1,2,3].map(o=>{let m=0;for(const g of [near,far]){const S=g.getAttribute('aSkin').array;for(let k=o;k<S.length;k+=4)m=Math.max(m,Math.abs(S[k]));}return Math.min(f,Math.floor(Math.log2(32767/Math.max(m,1e-9))));});
  head.push([name_,f,great?1:0,tell,mesh(near,a,f,great,false,tell),b?mesh(far,b,f,great,true,tell):0]);}
 const h=Buffer.from(JSON.stringify({n,i,s:head})),l=Buffer.alloc(4);l.writeUInt32LE(h.length,0);return Buffer.concat([l,h,...P.map(p=>Buffer.from(p)),...X.map(p=>Buffer.from(p))]);}
const zip=raw=>{const z=zlib.gzipSync(raw,{level:9});z[9]=255;/* which system packed it: the same file from every machine */return z;},hash=raw=>crypto.createHash('sha256').update(raw).digest('hex').slice(0,12);
module.exports={modules,shapes,write,zip,hash};
if(require.main===module){const raw=write(),z=zip(raw),file='animals-'+hash(raw)+'.bin';for(const f of fs.readdirSync(out))if(/^animals-/.test(f)&&f!==file)fs.unlinkSync(path.join(out,f));fs.writeFileSync(path.join(out,file),z);
 fs.writeFileSync(name,`/** The file of the ready made shapes (written by scripts/bake-animals.cjs). */\nexport const READY='${file}';\n`);console.log(file,(raw.length/1024).toFixed(0)+' kB,',(z.length/1024).toFixed(1)+' kB gzip');}
