// Load-peak memory switches (lib/memSwitches.ts, audit/MEMLOAD-NOV30.md). Run: node tests/mem-switches.cjs
// Each switch defaults ON; `mem_<name>=0` turns only its own saving off; `mem=0` turns all off; the phone test matches quality.ts;
// the wiring is in each owner file and every saving is behind its own switch (off = today's behaviour).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript');
const load=(f,g={})=>{const m={exports:{}};const code=ts.transpileModule(fs.readFileSync(path.join(base,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const saved={};for(const k of Object.keys(g)){saved[k]=globalThis[k];globalThis[k]=g[k];}
 const rq=id=>id.startsWith('.')?load(path.join(path.dirname(f),id)+'.ts'):req(id);/* release-2: lib/prebuiltPath.ts */
 try{new Function('exports','module','require',code)(m.exports,m,rq);}finally{for(const k of Object.keys(g))globalThis[k]=saved[k];}return m.exports;};
const S=load('lib/memSwitches.ts');let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok   '+name);};
const names=['warm','scratch','backdrop','gap','upload','canvas','lazyfx'],pbNames=['freeup','slices','calm','links'],r=f=>fs.readFileSync(path.join(base,f),'utf8');
ok('defaults: all on except opt-in warm (no window, empty, unrelated keys, other values)',()=>{for(const k of names){const def=k!=='warm';assert.equal(S.memOn(k),def,k);
 for(const q of ['','?look=classic',`?mem_${k}=00`,`?mem_${k}=`,'?mem=1','?warm=0'])assert.equal(S.memOn(k,q),def,k+' '+q);
 assert.equal(S.memOn(k,`?mem_${k}=1`),true,k+' =1');}});
ok('mem_warm is opt-in (Nov 30 release-mem1): off unless mem_warm=1; mem=0 wins',()=>{
 assert.equal(S.memOn('warm',''),false);assert.equal(S.memOn('warm','?mem_warm=0'),false);assert.equal(S.memOn('warm','?mem_warm=1'),true);
 assert.equal(S.memOn('warm','?mem_warm=1&mem=0'),false);assert.equal(S.memOn('warm','?mem=1'),false);});
ok('each switch is its own',()=>{for(const k of names)for(const j of names)assert.equal(S.memOn(j,`?look=classic&mem_${k}=0`),j!=='warm'&&j!==k);
 for(const j of names)assert.equal(S.memOn(j,'?mem_warm=1'),true,j);});
ok('release-2: freeup / slices / calm / links follow the PATH (on only on the pre-built path); =1 forces on, =0 / mem=0 / prebuilt=0 off',()=>{for(const k of pbNames){
 assert.equal(S.memOn(k),false,k+' no window');assert.equal(S.memOn(k,''),false,k+' path undecided = device');assert.equal(S.memOn(k,'?prebuilt=1'),false,k+' param alone does not turn it on');assert.equal(S.memOn(k,`?mem_${k}=1`),true,k+' =1');
 assert.equal(S.memOnAt(k,'',true),true,k+' packs path');assert.equal(S.memOnAt(k,'',false),false,k+' device path');assert.equal(S.memOnAt(k,`?mem_${k}=0`,true),false,k);assert.equal(S.memOnAt(k,'?mem=0',true),false,k);assert.equal(S.memOnAt(k,'?prebuilt=0',true),false,k);assert.equal(S.memOnAt(k,`?mem_${k}=1`,false),true,k);
 assert.equal(S.memPhoneOn(k,''),false,k+' phone off on the device path');assert.equal(S.memPhoneOn(k,`?mem_${k}=1`),true,k+' phone =1');}});
ok('mem=0 turns all off',()=>{for(const k of names)assert.equal(S.memOn(k,'?mem=0&look=classic'),false);});
ok('first read is kept for the page',()=>{
 const win={location:{search:'?mem_warm=1&mem_scratch=0'}},M=load('lib/memSwitches.ts',{window:win});
 const g=globalThis.window;globalThis.window=win;try{assert.equal(M.memOn('warm'),true);assert.equal(M.memOn('scratch'),false);win.location.search='';assert.equal(M.memOn('warm'),true,'kept');assert.equal(M.memOn('scratch'),false,'kept');assert.equal(M.memOn('gap'),true);}finally{globalThis.window=g;}});
ok('memPhone: coarse pointer or DPR over 2 (quality.ts dynamicResolutionEnabled); false without a window',()=>{
 assert.equal(S.memPhone(),false);const g=globalThis.window;
 try{for(const [coarse,dpr,want] of [[true,1,true],[false,3,true],[false,2,false],[false,1,false]]){globalThis.window={devicePixelRatio:dpr,matchMedia:()=>({matches:coarse})};assert.equal(S.memPhone(),want,`${coarse} ${dpr}`);}}
 finally{globalThis.window=g;}
 assert.match(r('lib/graphics/quality.ts'),/export function dynamicResolutionEnabled\(devicePixelRatio: number, coarsePointer: boolean\) \{ return coarsePointer \|\| devicePixelRatio > 2; \}/,'same rule as quality.ts');});
ok('wiring: mem_warm (title build skipped on phones only for create / returning)',()=>{
 assert.match(r('components/root/islandPreload.ts'),/if\(\(intent==='create'\|\|intent==='returning'\|\|intent==='title'\)&&memOn\('warm'\)&&memPhone\(\)\)\{bootMark\(`warm:phone-skip-\$\{intent\}`\);return;\}/);});
ok('wiring: mem_scratch (Summit pieces released after the build; rail wire lists after the catenary)',()=>{
 const s=r('lib/town/summitIsleWorld.ts');
 assert.match(s,/if\(!memOn\('scratch'\)\)return (?:yield\* )?buildSummitIsleNow(?:__steps)?\(t\);/);
 assert.match(s,/try\{return (?:yield\* )?buildSummitIsleNow(?:__steps)?\(t\);\}finally\{Piece\.made=was;for\(const p of made\)p\.release\(\);made\.length=0;\}/);
 const t=r('lib/town/trainWorld.ts'),release="if(memOn('scratch'))cw=[];",cat=t.indexOf('const cat=catArm.empty&&catWire.empty&&!cw.length?null:buildCatenary();'),rel=t.indexOf(release);
 assert.ok(cat>0&&rel>cat,'released only after the catenary copied the wire segments');
 // The indexed wire keeps a single segment list. Only the builder may read it after this point in the source.
 const after=t.slice(rel+release.length),fn=after.indexOf('function buildCatenary(');assert.ok(fn>0);assert.doesNotMatch(after.slice(0,fn),/\bcw\b/);
 assert.match(after.slice(fn),/for\(const \{A,B,row\} of cw\)/);assert.equal(t.match(/\bbuildCatenary\(\)/g).length,2,'one invocation and one definition');});
ok('wiring: mem_scratch task boundaries after Summit Isle, the Island Line and the drape (only with the switch on)',()=>{
 const w=r('lib/town/world.ts');assert.match(w,/const memSlices=memOn\('scratch'\);/);assert.equal((w.match(/if\(memSlices\)yield;/g)||[]).length,3);});
ok('wiring: mem_backdrop (the regions\' draw index is made on the first select, full size; off: at build)',()=>{
 const b=r('lib/graphics/fishingBackdrop.ts');assert.match(b,/const lazy=memOn\('backdrop'\);/);assert.match(b,/new Uint32Array\(lazy\?0:count\)/);
 const sel=b.slice(b.indexOf('  select('));assert.match(sel,/if\(g\.index!\.array\.length<\(g\.userData\.indexCount as number\)\)\{const ix=new T\.BufferAttribute\(new Uint32Array\(g\.userData\.indexCount as number\),1\);ix\.setUsage\(T\.DynamicDrawUsage\);g\.setIndex\(ix\);\}/);});
ok('mem_unload (Dec 3): OPT-IN (off by default on every path; =1 on; mem=0 wins); wired through lib/memUnload.ts',()=>{
 for(const q of ['','?prebuilt=0','?fl_fast=1','?mem_unload=0','?mem_unload=1&mem=0'])assert.equal(S.memOn('unload',q),false,q);
 assert.equal(S.memOn('unload','?mem_unload=1'),true);assert.equal(S.memOn('unload','?mem_unload=1&fl_fast=1'),true);
 assert.match(r('lib/memUnload.ts'),/return memOn\('unload',q\);/);});
console.log(n+' passed');
