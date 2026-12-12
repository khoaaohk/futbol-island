// Node loader for switch-on stadium modules (plaza-globe, Dec 12 2026): transpiles .ts on the fly and hands every module the switch-on
// land object (`__fiStadium2Land`, as gameLoader.ts does with lag_stadium2=1), so westParkLayout & co. read the new plaza.
const fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'../..');
function makeLoader({on=true}={}){const cache=new Map();let land=null;
 function load(file){if(!path.isAbsolute(file))file=path.join(base,file);for(const c of [file,file+'.ts',file+'.tsx',path.join(file,'index.ts')])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}
  if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
  if(file.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(file,'utf8'));return m.exports;}
  const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,performance,URL,Date,JSON,Intl,process,setTimeout,clearTimeout,Response:globalThis.Response,Headers:globalThis.Headers,__fiStadium2Land:land,
   require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
 if(on)land=load('lib/town/stadium2Land.ts');
 return load;}
module.exports={makeLoader,base};
