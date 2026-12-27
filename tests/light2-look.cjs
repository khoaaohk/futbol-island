// LIGHT-2 (Dec 20 2026, _recovery-nov20/LIGHT-2.md): round 2 of the low-view character light, DARK (?lag_light2=1). Switch off = LIGHT-1's
// uniform values (C = D = 0) and the fragment reduces to LIGHT-1's text once the C block is skipped; on = the round-2 terms + values;
// +0 programs (cache keys + defines unchanged, the two new vec4s shared by every bean material). Run: node tests/light2-look.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),ts=require('typescript'),T=require('three'),cp=require('node:child_process');
const base=path.join(__dirname,'..'),src=f=>fs.readFileSync(path.join(base,f),'utf8');
const loaded=new Map();
function load(file){file=path.resolve(base,file);if(loaded.has(file))return loaded.get(file);const m={exports:{}};loaded.set(file,m.exports);
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,
  {module:m,exports:m.exports,Math,console,URLSearchParams,Number,require:id=>id==='three'?T:id.startsWith('.')?load(path.resolve(path.dirname(file),id+(fs.existsSync(path.resolve(path.dirname(file),id+'.ts'))?'.ts':'.tsx'))):require(id)});
 loaded.set(file,m.exports);return m.exports;}
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const BL=load('lib/graphics/beanLow.ts'),L2=load('lib/town/camViews/light2.ts');
const v=k=>{const a=BL.BEAN_LOW[k].value;return [a.x,a.y,a.z,a.w];};
ok('1 switch off: beanLowSet(on) without a look = LIGHT-1 values exactly, C = D = 0; off restores zeros; writes only on a change',()=>{
 assert.equal(BL.beanLowSet(true),true);assert.deepEqual([...v('beanLowA'),...v('beanLowB')],[...BL.BEAN_LOW_LOOK.A,...BL.BEAN_LOW_LOOK.B]);
 assert.deepEqual([...v('beanLowC'),...v('beanLowD')],[0,0,0,0,0,0,0,0]);assert.deepEqual([...BL.BEAN_LOW_LOOK.A,...BL.BEAN_LOW_LOOK.B],[1,.42,.3,.25,.45,.08,.6,.1],'LIGHT-1 look untouched');
 assert.equal(BL.beanLowSet(true,L2.light2Look('')),false,'no write without a change');assert.equal(BL.beanLowSet(false),true);
 for(const k of ['beanLowA','beanLowB','beanLowC','beanLowD'])assert.deepEqual(v(k),[0,0,0,0]);});
ok('2 switch off: the fragment minus the C block (C.z = 0) is LIGHT-1\'s live text character for character',()=>{
 let live;try{live=cp.execSync('git show eb7935aa2:lib/graphics/beanLow.ts',{cwd:base,encoding:'utf8',stdio:['ignore','pipe','ignore']});}catch{live=fs.readFileSync(path.join(base,'../_recovery-nov20/light2/live-beanLow.ts.txt'),'utf8');}
 const L1=load2(live);let f=BL.BEAN_LOW_FRAG;const a=f.indexOf('if(beanLowC.x>0.){'),b=f.indexOf('}\n',a)+2;assert.ok(a>0&&b>a);
 f=(f.slice(0,a)+f.slice(b)).replace('.72-beanLowC.z,.84-beanLowC.z','.72,.84');
 const join=s=>s.replace(/o\+=bc\*bu\*beanLowB\.w\*bb\*\(1\.-comicLit\);\n/,'o+=bc*bu*beanLowB.w*bb*(1.-comicLit);\n');
 assert.equal(join(f).replace(/;\n(?=float br)/,';\n'),L1.FRAG.replace(/;\n(?=float br)/,';\n').replace('o*=1.-beanLowA.y*(1.-bb)*(1.-.6*beanFaceMask);o+=','o*=1.-beanLowA.y*(1.-bb)*(1.-.6*beanFaceMask);o+='));
 assert.equal(BL.BEAN_LOW_PARS,L1.PARS.replace('beanLowA,beanLowB;','beanLowA,beanLowB,beanLowC,beanLowD;'));});
function load2(text){const m={exports:{}};vm.runInNewContext(ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports});return {FRAG:m.exports.BEAN_LOW_FRAG,PARS:m.exports.BEAN_LOW_PARS};}
ok('3 switch on: ?lag_light2=1 (and not lag=0) hands the round-2 look over; its terms are in the shader; &light2v overrides for tuning',()=>{
 assert.equal(L2.light2Wanted(''),true,'REL-14: on by default');assert.equal(L2.light2Wanted('?lag_light2=1'),true);assert.equal(L2.light2Wanted('?lag_light2=1&lag=0'),false);assert.equal(L2.light2Wanted('?lag_light2=0'),false);
 const L=L2.light2Look('');assert.equal(JSON.stringify(L),JSON.stringify({A:[1,.28,.55,.45],B:[.5,.18,.6,.22],C:[1,.5,.09,.22],D:[.9,0,0,0]}));
 BL.beanLowSet(true,L);assert.deepEqual([...v('beanLowA'),...v('beanLowB'),...v('beanLowC'),...v('beanLowD')],[...L.A,...L.B,...L.C,...L.D]);BL.beanLowSet(false);
 const o=L2.light2Look('?light2v='+Array.from({length:16},(_,i)=>i/20).join(','));assert.equal(o.B[1],.25);assert.equal(o.A[0],1,'on stays on');assert.equal(o.C[0],1);
 assert.equal(JSON.stringify(L2.light2Look('?light2v=1,2')),JSON.stringify(L),'a bad override keeps the look');
 const f=BL.BEAN_LOW_FRAG;for(const t of ['if(beanLowC.x>0.){','beanLowC.y*(1.-comicLit)','o*=1.+beanLowC.w*beanFaceMask','beanLowD.x*(.6+.4*bt)','smoothstep(.72-beanLowC.z,.84-beanLowC.z,bf)'])assert.ok(f.includes(t),t);
 const s=src('lib/town/camViews/index.ts');assert.match(s,/const L2=light2Wanted\(\)\?light2Look\(\):undefined;/);assert.match(s,/LS\(tagState\.on,L2\)/);
 assert.doesNotMatch(src('lib/town/camViews/light2.ts'),/^import /m,'the values live in the lazy chunk, no imports');
 assert.ok(!load('lib/lagSwitches.ts').LAG_DEFAULT_OFF.includes('light2'),'REL-14: ON by default');});
ok('4 +0 programs / materials: the bean program keys (the hat with the hair\'s since first-draw, Dec 27 2026) and defines unchanged; C / D shared by every bean material and its clones',()=>{
 const B=load('lib/graphics/beanSkin.ts');const kinds=['body','limbs','hair','hat'],mats=kinds.map(k=>new B.BeanMaterial(k)),cl=mats.map(m=>m.clone());
 for(const m of [...mats,...cl]){assert.equal(m.beanUniforms.beanLowC,BL.BEAN_LOW.beanLowC);assert.equal(m.beanUniforms.beanLowD,BL.BEAN_LOW.beanLowD);}
 assert.deepEqual([...mats,...cl].map(m=>m.customProgramCacheKey()),['body','limbs','hair','hair','body','limbs','hair','hair'].map(k=>'bean-'+k+'-v3'));
 for(const m of mats){assert.deepEqual(Object.keys(m.defines||{}),['STANDARD']);const sh={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};m.onBeforeCompile(sh);
  assert.equal(sh.uniforms.beanLowD,BL.BEAN_LOW.beanLowD);assert.equal((sh.fragmentShader.match(/if\(beanLowC\.x>0\.\)\{/g)||[]).length,1);}});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('light2-look: ok');
