// Bakes the pieces of the under-water sea floor: node scripts/bake-under.cjs [i_j ...]  ->  public/under/<i>_<j>.bin
// Same input, same bytes. Only the first stretch for now (lib/under/stretch.ts STRETCH_PIECES); the whole sea is the same call with more pieces.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),loaded=new Map(),at=p=>fs.existsSync(p+'.ts')?p+'.ts':fs.existsSync(p+'.tsx')?p+'.tsx':p+'/index.ts';
function load(f){f=path.resolve(base,f);if(loaded.has(f))return loaded.get(f).exports;const m={exports:{}};loaded.set(f,m);
 vm.runInThisContext('(function(exports,module,require){'+ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText+'\n})',{filename:f})(m.exports,m,id=>id.startsWith('@/')?load(at(path.join(base,id.slice(2)))):id.startsWith('.')?load(at(path.resolve(path.dirname(f),id))):require(id));return m.exports;}
const P=load('lib/under/place.ts'),S=load('lib/under/stretch.ts'),out=path.join(base,'public/under');fs.mkdirSync(out,{recursive:true});
const want=process.argv.slice(2).map(q=>q.split('_').map(Number)),list=want.length?want:S.STRETCH_PIECES;let sum=0;
for(const [i,j] of list){const t=Date.now(),reef=i===3&&j===2,b=P.bakePiece(i,j,reef?50:40),u=Buffer.from(b.bytes);fs.writeFileSync(path.join(out,`${i}_${j}.bin`),u);const z=zlib.gzipSync(u,{level:9}).length;sum+=z;console.log(`${i}_${j}: ${b.things} things, ${(u.length/1024).toFixed(1)} kB, ${(z/1024).toFixed(1)} kB gzip, ${Date.now()-t} ms`);}
console.log('all '+(sum/1024).toFixed(1)+' kB gzip');
