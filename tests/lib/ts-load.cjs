// load(file) for a test: a TypeScript module of the app with its imports, transpiled on the fly, each once (no type check).
const fs=require('node:fs'),ts=require('typescript'),path=require('node:path'),T=require('three');
const ROOT=path.resolve(__dirname,'../..'),loaded=new Map();
function load(file){file=path.resolve(ROOT,file);if(loaded.has(file))return loaded.get(file);const m={exports:{}};loaded.set(file,m.exports);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 new Function('module','exports','require',code)(m,m.exports,n=>{if(n==='three')return T;if(n.startsWith('.')||n.startsWith('@/')){const base=n.startsWith('@/')?path.join(ROOT,n.slice(2)):path.resolve(path.dirname(file),n);for(const e of ['.ts','.tsx','/index.ts',''])if(fs.existsSync(base+e)&&fs.statSync(base+e).isFile())return load(base+e);}return require(n);});
 loaded.set(file,m.exports);return m.exports;}
module.exports={load};
