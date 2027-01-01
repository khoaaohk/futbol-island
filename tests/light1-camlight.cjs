// LIGHT-1 (Dec 18 2026): the low camera views' character light (lib/graphics/beanLow.ts). The beans' shared uniform pair is written
// only while Close / Behind you / Eye level draws and restored (zeros) on leaving; the feature off (no lag_camviews) never writes;
// `&camlight=0` keeps it off; no new program / material: the bean programs keep their cache keys and the added code is one uniform
// branch (A.x = 0 = today's output). Run: node tests/light1-camlight.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),ts=require('typescript'),T=require('three');
const base=path.join(__dirname,'..'),src=f=>fs.readFileSync(path.join(base,f),'utf8');
const loaded=new Map();
function load(file){file=path.resolve(base,file);if(loaded.has(file))return loaded.get(file);const m={exports:{}};loaded.set(file,m.exports);
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,
  {module:m,exports:m.exports,Math,console,URLSearchParams,require:id=>id==='three'?T:id.startsWith('.')?load(path.resolve(path.dirname(file),id+(fs.existsSync(path.resolve(path.dirname(file),id+'.ts'))?'.ts':'.tsx'))):require(id)});
 loaded.set(file,m.exports);return m.exports;}
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const BL=load('lib/graphics/beanLow.ts');
const vals=()=>{const a=BL.BEAN_LOW.beanLowA.value,b=BL.BEAN_LOW.beanLowB.value;return [a.x,a.y,a.z,a.w,b.x,b.y,b.z,b.w];};

ok('1 off at load (all zeros = the branch is skipped: today\'s output); on writes the look once; leaving restores zeros; no write without a change',()=>{
 assert.deepEqual(vals(),[0,0,0,0,0,0,0,0]);assert.equal(BL.beanLowState.writes,0);
 assert.equal(BL.beanLowSet(false),false,'off -> off: no write');assert.equal(BL.beanLowState.writes,0);
 const A0=BL.BEAN_LOW.beanLowA.value;
 assert.equal(BL.beanLowSet(true),true);assert.deepEqual(vals(),[...BL.BEAN_LOW_LOOK.A,...BL.BEAN_LOW_LOOK.B]);assert.ok(vals()[0]>0);
 for(let i=0;i<100;i++)assert.equal(BL.beanLowSet(true),false,'frames in a low view: no writes');assert.equal(BL.beanLowState.writes,1);
 assert.equal(BL.beanLowSet(false),true);assert.deepEqual(vals(),[0,0,0,0,0,0,0,0]);assert.equal(BL.beanLowState.writes,2);
 assert.equal(BL.BEAN_LOW.beanLowA.value,A0,'the same object (three keeps the reference: no new uniform per write)');});

ok('2 the camera views drive it: in the end-of-frame phase, from the views\' own "a low view draws" state (Close / Behind you / Eye level; not Original, not a claim), gated by &camlight=0',()=>{
 const s=src('lib/town/camViews/index.ts');
 assert.match(s,/if\(p===3\)\{d\.end\(cam\);(?:hole\([^;]*\);)?if\(\(d\.hides\|\|d\.gap\)&&!hooked\)hookDraw\(cam\);tagState\.on=d\.writing&&d\.target!=='classic';tagState\.cam=cam;if\(camLightOn&&LS\)LS\(tagState\.on,L2\);return;\}/);/* LIGHT-2: + the round-2 look (undefined unless ?lag_light2=1) */
 assert.equal((s.match(/LS\(/g)||[]).length,1,'one call site');assert.match(s,/LS=cx\.l\?\?null;/);assert.doesNotMatch(s,/from '[^']*beanLow'/,'not imported by the lazy chunk (CAM-P0b): Town hands it over');
 assert.match(src('components/Town.tsx'),/f:\(\)=>\{\},l:beanLowSet[,}]/,/* RING-2: + m after it */'Town passes beanLowSet in CX (only used by the lazy chunk)');
 const I=load('lib/town/camViews/index.ts');assert.equal(I.camLightFlag('?lag_camviews=1&camlight=0'),false);assert.equal(I.camLightFlag('?lag_camviews=1'),true);assert.equal(I.camLightFlag(''),true);});

ok('3 feature off = no writes: only the lazy camera views call beanLowSet (Town never does); beanLow has no imports (no three, nothing pulled into first load)',()=>{
 const hits=[];const walk=d=>{for(const f of fs.readdirSync(path.join(base,d))){const p=path.join(d,f);const st=fs.statSync(path.join(base,p));if(st.isDirectory()){if(!/node_modules|^\.|\.next/.test(f))walk(p);}else if(/\.(ts|tsx)$/.test(f)&&/beanLowSet/.test(src(p)))hits.push(p);}};
 walk('lib');walk('components');walk('app');
 assert.deepEqual(hits.sort(),['components/Town.tsx','lib/graphics/beanLow.ts']);assert.equal((src('components/Town.tsx').match(/beanLowSet/g)||[]).length,3,'Town: the import, the CX type and the hand-over only (never called)');
 assert.doesNotMatch(src('lib/graphics/beanLow.ts'),/^import /m);
 assert.match(src('components/Town.tsx'),/camViews/,'Town loads the views lazily (the only writer)');});

ok('4 +0 programs / +0 materials: every bean material shares the ONE uniform pair; the program keys are unchanged (bean-<kind>-v3, the hat with the hair\'s since first-draw, Dec 27 2026; no define added); the fragment gets one uniform-branch block',()=>{
 const B=load('lib/graphics/beanSkin.ts');const kinds=['body','limbs','hair','hat'],mats=kinds.map(k=>new B.BeanMaterial(k)),clones=mats.map(m=>m.clone());
 for(const m of [...mats,...clones]){assert.equal(m.beanUniforms.beanLowA,BL.BEAN_LOW.beanLowA);assert.equal(m.beanUniforms.beanLowB,BL.BEAN_LOW.beanLowB);}
 const keys=['bean-body-v3','bean-limbs-v3','bean-hair-v3','bean-hair-v3'];assert.deepEqual(mats.map(m=>m.customProgramCacheKey()),keys);assert.deepEqual(clones.map(m=>m.customProgramCacheKey()),keys);
 for(const m of mats){assert.deepEqual(Object.keys(m.defines||{}),['STANDARD'],'no define added (three\'s own STANDARD only)');
  const sh={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};m.onBeforeCompile(sh);
  assert.equal(sh.uniforms.beanLowA,BL.BEAN_LOW.beanLowA);assert.equal((sh.fragmentShader.match(/if\(beanLowA\.x>0\.\)\{/g)||[]).length,1);
  assert.equal((sh.fragmentShader.match(/uniform vec4 beanLowA,beanLowB,beanLowC,beanLowD;/g)||[]).length,1);
  assert.ok(sh.fragmentShader.indexOf('if(beanLowA.x>0.)')<sh.fragmentShader.indexOf('#include <opaque_fragment>'),'before the output');}
 assert.match(BL.BEAN_LOW_FRAG,/#if defined\(COMIC_LIT\)&&NUM_DIR_LIGHTS>0/,'comic look only (comicSun / comicLit exist there)');
 assert.match(BL.BEAN_LOW_FRAG,/outgoingLight=mix\(outgoingLight,max\(o,0\.\),beanLowA\.x\);\}/,'A.x = 0: the output is untouched');
 console.log('     shader text added per bean program: '+(BL.BEAN_LOW_FRAG.length+BL.BEAN_LOW_PARS.length)+' chars');});

ok('5 the welcome light stage\'s merged bean shader (beanMerged.ts) carries the same block through BEAN_GLSL (one source)',()=>{
 const B=load('lib/graphics/beanSkin.ts');assert.ok(B.BEAN_GLSL.BEAN_UNDER.endsWith(BL.BEAN_LOW_FRAG));assert.ok(B.BEAN_GLSL.BEAN_UNDER_PARS.endsWith(BL.BEAN_LOW_PARS));});

if(failed){console.log(failed+' failed');process.exit(1);}console.log('PASS light1 camlight');
