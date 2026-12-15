// tex-bake (P1a, Dec 1 2026): a tiny CommonJS bundler for headless Chrome (no esbuild in node_modules). Transpiles the game's own
// TS modules with TypeScript exactly as tests/prebuilt-island.cjs / bake-inventory dump.cjs do, follows require() edges, and emits ONE
// script that defines window.__req(file). Source maps are kept Node-side (mapStack) so Chrome stacks map back to .ts lines.
const fs=require('node:fs'),path=require('node:path'),{SourceMap}=require('node:module');
function makeBundle(root,entries){
 const ts=require(path.join(root,'node_modules/typescript'));
 const mods=new Map(),maps=new Map(),order=[];
 const STUB={react:'module.exports={useSyncExternalStore:(_s,g)=>g(),useEffect(){},useLayoutEffect(){},useState:(v)=>[typeof v==="function"?v():v,()=>{}],useRef:(v)=>({current:v}),useMemo:(f)=>f(),useCallback:(f)=>f,createContext:()=>({}),useContext:()=>({})};'};
 const rel=f=>path.relative(root,f);
 function resolve(from,id){
  if(STUB[id])return 'stub:'+id;
  if(id==='three')return path.join(root,'node_modules/three/build/three.cjs');
  let base;
  if(id.startsWith('@/'))base=path.join(root,id.slice(2));
  else if(id.startsWith('.'))base=path.resolve(path.dirname(from),id);
  else base=path.join(root,'node_modules',id);
  for(const f of [base,base+'.ts',base+'.tsx',base+'.js',base+'.json',path.join(base,'index.ts'),path.join(base,'index.js')])if(fs.existsSync(f)&&fs.statSync(f).isFile())return f;
  if(!id.startsWith('.')&&!id.startsWith('@/')){const pj=path.join(base,'package.json');if(fs.existsSync(pj)){const p=JSON.parse(fs.readFileSync(pj,'utf8'));const m=p.module||p.main||'index.js';return path.join(base,m);}}
  throw new Error('cannot resolve '+id+' from '+rel(from));}
 function add(file){
  if(mods.has(file))return;mods.set(file,null);
  if(file.startsWith('stub:')){mods.set(file,{code:STUB[file.slice(5)],deps:{}});order.push(file);return;}
  const src=fs.readFileSync(file,'utf8');let code,deps={};
  if(file.endsWith('.json'))code='module.exports='+src+';';
  else if(/\.(css|scss)$/.test(file))code='module.exports={};';/* Dec 14 2026 (brand-fi): CSS modules reached through the lazy stadium HUDs broke the whole bundle in new Function (the extras then found no module) */
  else if(file.endsWith('three/build/three.cjs'))code=src;
  else{const tr=ts.transpileModule(src,{fileName:file,compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,allowJs:true,sourceMap:true,jsx:ts.JsxEmit.ReactJSX}});
   code=tr.outputText.replace(/\n\/\/# sourceMappingURL=.*$/,'');code=code.replace(/\bimport\.meta\b/g,'({url:location.href})');/* Dec 11 2026: a module using import.meta (islandPackDecode.ts worker URL) broke the whole bundle in new Function */if(tr.sourceMapText)maps.set(rel(file),tr.sourceMapText);}
  for(const m of code.matchAll(/require\(["']([^"']+)["']\)/g)){const id=m[1];try{deps[id]=resolve(file,id);}catch(e){deps[id]=null;}}
  mods.set(file,{code,deps});order.push(file);
  for(const d of Object.values(deps))if(d)add(d);}
 for(const e of entries)add(path.isAbsolute(e)?e:path.join(root,e));
 const parts=['(function(){var D={},C={};function mk(f){return function(id){var t=D[f].deps[id];if(t===undefined)throw new Error("unbundled require "+id+" from "+f);if(t===null)return {};return R(t);};}',
  'function R(f){if(C[f])return C[f].exports;var m={exports:{}};C[f]=m;D[f].fn.call(m.exports,m.exports,m,mk(f));return m.exports;}window.__req=function(f){return R(f);};'];
 for(const f of order){const m=mods.get(f);const key=f.startsWith('stub:')?f:rel(f);
  const deps={};for(const [k,v] of Object.entries(m.deps))deps[k]=v?(v.startsWith('stub:')?v:rel(v)):null;
  parts.push('D['+JSON.stringify(key)+']={deps:'+JSON.stringify(deps)+',fn:new Function("exports","module","require",'+JSON.stringify(m.code+'\n//# sourceURL=fi:///'+key)+')};');}
 parts.push('})();');
 return {js:parts.join('\n'),files:order.length,maps};}
// "fi:///lib/x.ts:12:5" frames -> "lib/x.ts:<ts line>"
function stackMapper(maps){const cache=new Map();return (stack)=>{const out=[];for(const l of String(stack).split('\n')){const m=l.match(/fi:\/\/\/([^:]+):(\d+):(\d+)/);if(!m)continue;
 let sm=cache.get(m[1]);if(sm===undefined){const t=maps.get(m[1]);sm=t?new SourceMap(JSON.parse(t)):null;cache.set(m[1],sm);}
 // new Function adds 2 wrapper lines before the body
 const line=+m[2]-2,col=+m[3];let ol='?'+line;if(sm){const e=sm.findEntry(line-1,Math.max(0,col-1));if(e&&e.originalLine!==undefined)ol=e.originalLine+1;}
 const fn=(l.match(/at (?:new )?([^ (]+) \(/)||[])[1]||'?';out.push(m[1]+':'+ol+' '+fn);}return out;};}
module.exports={makeBundle,stackMapper};
