const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
// TESTS-TRIAGE Dec 9 2026: relative imports load the real .ts modules (staticShadowCache imports './firstVisit2' since 4ee195f28 and more
// since; the hand loader handed them to node's require, which cannot find them: "Cannot find module './firstVisit2'").
const path=require('node:path'),seen=new Map();
function load(file){file=path.resolve(file);if(seen.has(file))return seen.get(file).exports;const m={exports:{}};seen.set(file,m);vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:m.exports,module:m,window:undefined,document:undefined,performance,console,require:id=>{if(id==='./comicFx')return {comicFx:()=>false};if(id.startsWith('.')){const b=path.resolve(path.dirname(file),id);for(const f of [b+'.ts',b+'/index.ts'])if(fs.existsSync(f))return load(f);}return require(id);}});return m.exports;}
const burst=load('lib/graphics/sonicBurst.ts').createSonicBurst();
for(const soft of [false,true,false]){
 burst.trigger(0,28,0,0,false,'#b8fff0',soft);
 const versions=burst.root.children.map(m=>m.material.version);
 for(let i=0;i<20;i++){burst.trigger(0,28,0,0,false,'#96ff96',soft);burst.update(.1,false);}
 assert.deepEqual(burst.root.children.map(m=>m.material.version),versions,'repeated boosts reuse material programs');
 assert(burst.root.children.some(m=>m.visible),'boost still visible');
}
burst.dispose();
const forbidden=new Proxy({},{get(){throw Error('disabled cache accessed renderer');}});
const cache=load('lib/graphics/staticShadowCache.ts').createStaticShadowCache(forbidden,forbidden,forbidden,false);
cache.invalidate();cache.dispose();assert.equal(cache.stats.builds,0);
console.log('BOOST_RENDER_WORK_PASS: repeated boosts reuse materials; disabled cache leaves renderer untouched');
