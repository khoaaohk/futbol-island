// The page's own pack decoder for Node (Dec 29 2026, lane SLIM): lib/town/islandPacks.ts with islandPackV4.ts put in, as the worker module does on the
// page. loadDecoder() -> the module (decodePack reads every pack version); addV4(L) -> gives an islandPacks module a test loaded itself the v4 part.
const fs=require('node:fs'),path=require('node:path'),base=path.resolve(__dirname,'..');
const loadTs=(file,deps={},root=base)=>{const ts=require('node:module').createRequire(path.join(base,'package.json'))('typescript');
 const js=ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,m={exports:{}};
 new Function('exports','module','require',js)(m.exports,m,id=>deps[id]??require(id));return m.exports;};
function addV4(L,root=base){const small=loadTs('lib/town/islandPackSmall.ts',{'./islandPacks':L},root);L.packWeld.d4=loadTs('lib/town/islandPackV4.ts',{'./islandPacks':L,'./islandPackSmall':small},root).decodeV4;return L;}
const loadDecoder=(root=base)=>addV4(loadTs('lib/town/islandPacks.ts',{},root),root);
module.exports={loadTs,addV4,loadDecoder};
