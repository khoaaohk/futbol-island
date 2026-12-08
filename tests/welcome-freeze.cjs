#!/usr/bin/env node
// welcome-freeze (Dec 7 2026, _recovery-nov20/WELCOME-FREEZE-DEC7.md): the first-run welcome's 3D preview is prepared ahead.
// (1) switches: welcomeprep DARK since rc-28b (=1 / =2 on), welcomewarm DARK (=1 on); (2) lib/town/welcomeWarm.ts: once per page, off with the switch,
// the gate opens at once with no warm / on settle / at the cap, and never twice; (3) the stage warm in components/CharacterPreview.tsx
// polls completion with isReady only (no synchronous status getter), compiles through the ink pass's target + the depth twins, uploads
// a few textures per slice, draws once off screen, and the welcome's first opening takes that stage; (4) Town + welcome wiring pins.
// usage: node tests/welcome-freeze.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript');
const read=f=>fs.readFileSync(path.join(base,f),'utf8');
function tsLoad(file,stubs={}){const code=ts.transpileModule(read(file),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,id=>id in stubs?stubs[id]:req(id));return m.exports;}
let failed=0;const pending=[];
const ok=(name,fn)=>{try{const r=fn();if(r&&r.then){pending.push(r.then(()=>console.log('ok   '+name),e=>{failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}));return;}console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const tick=(ms=0)=>new Promise(r=>setTimeout(r,ms));

// ── 1. switches ──
ok('lag switches: welcomeprep DARK since rc-28b (=1 / =2 on, lag=0 off), welcomewarm dark (=1 on, lag=0 off)',()=>{
 globalThis.window=undefined;const L=tsLoad('lib/lagSwitches.ts',{'./graphics/pxClass':{strongIphonePage:()=>false,xsClassPage:()=>false}});
 assert.equal(L.lagOn('welcomeprep',''),false);assert.equal(L.lagOn('welcomeprep','?lag_welcomeprep=0'),false);assert.equal(L.lagOn('welcomeprep','?lag_welcomeprep=1'),true);assert.equal(L.lagOn('welcomeprep','?lag_welcomeprep=2'),true);assert.equal(L.lagOn('welcomeprep','?lag=0&lag_welcomeprep=1'),false);assert.equal(L.lagOn('welcomeprep','?lag_welcomeprep=3'),false);
 assert.equal(L.lagOn('welcomewarm',''),false);assert.equal(L.lagOn('welcomewarm','?lag_welcomewarm=1'),true);assert.equal(L.lagOn('welcomewarm','?lag=0&lag_welcomewarm=1'),false);
 assert.ok(L.LAG_DEFAULT_OFF.includes('welcomewarm')&&L.LAG_DEFAULT_OFF.includes('welcomeprep'));
});

// ── 2. welcomeWarm.ts ──
function warmMod({prep=true}={}){
 const marks=[],calls=[];let state='idle',waiters=[];
 const fake={prewarmCharacterPreview:(get,b,draw)=>{calls.push(get());if(draw!==true)throw new Error('draw default on');state='busy';b('wl:warm');},
  characterPreviewWarm:()=>({state,since:0,onSettled(f){if(state!=='busy'){f();return()=>{};}waiters.push(f);return()=>{waiters=waiters.filter(x=>x!==f);};}})};
 const M=tsLoad('lib/town/welcomeWarm.ts',{'@/lib/lagSwitches':{lagOn:n=>n==='welcomeprep'?prep:false,lagLevel:()=>null},'@/lib/boot/perfMarks':{bootMark:s=>marks.push(s)},'@/components/CharacterPreview':fake});
 return {M,marks,calls,settle:s=>{state=s;const w=waiters;waiters=[];for(const f of w)f();}};
}
ok('welcomeWarm: no warm started -> the gate opens at once (wl:gate none)',async()=>{
 const {M,marks}=warmMod();let n=0;M.whenWelcomeWarm(()=>n++,50);assert.equal(n,1);await tick(80);assert.equal(n,1,'never twice');assert.match(marks.join(),/wl:gate none/);
});
ok('welcomeWarm: starts once per page with the given look; off with lag_welcomeprep=0',async()=>{
 const a=warmMod();const v={character:'male'};a.M.startWelcomeWarm(v);a.M.startWelcomeWarm(v);await tick(5);assert.deepEqual(a.calls,[v]);
 const b=warmMod({prep:false});b.M.startWelcomeWarm(v);await tick(5);assert.equal(b.calls.length,0);
});
ok('welcomeWarm: the gate waits for the warm to settle (ready) and opens once',async()=>{
 const a=warmMod();a.M.startWelcomeWarm({});await tick(5);let n=0;a.M.whenWelcomeWarm(()=>n++,500);await tick(5);assert.equal(n,0,'still busy');
 a.settle('ready');assert.equal(n,1);await tick(10);assert.equal(n,1);assert.match(a.marks.join(),/wl:gate ready/);
});
ok('welcomeWarm: the gate opens at the cap when the warm never settles; cancel stops it',async()=>{
 const a=warmMod();a.M.startWelcomeWarm({});await tick(5);let n=0;a.M.whenWelcomeWarm(()=>n++,30);await tick(60);assert.equal(n,1);assert.match(a.marks.join(),/wl:gate cap/);
 a.settle('ready');assert.equal(n,1,'a late settle does not open again');
 let m=0;const stop=a.M.whenWelcomeWarm(()=>m++,30);stop();await tick(60);assert.ok(m<=1);
});

// ── 3. the stage warm (source pins: it needs WebGL; measured in the browser run) ──
ok('CharacterPreview warm: completion polled with isReady only, never a synchronous status read; ink target + depth twins compiled',()=>{
 const s=read('components/CharacterPreview.tsx'),w=s.slice(s.indexOf('const warm=('),s.indexOf('self={attach,detach,dispose,warm'));
 assert.ok(w.length>500,'warm block found');
 assert.doesNotMatch(w,/getProgramParameter|getProgramInfoLog|getShaderParameter|checkShaderErrors/);
 assert.match(w,/isReady\(\)/);assert.match(w,/KHR_parallel_shader_compile/);assert.match(w,/'no-khr'/,'no KHR: no warm (it would link synchronously)');
 assert.match(w,/comic\.warmCompile\(scene,camera\)/);assert.match(w,/depthTwins\(turntable\)/);assert.match(w,/applyDepthState/);assert.match(w,/setRenderTarget\(rt\)/);
 assert.match(w,/WARM_TEX_PER_SLICE/);assert.match(w,/initTexture/);assert.match(w,/setTimeout/);assert.doesNotMatch(w,/requestAnimationFrame/,'no rAF while warming');
 assert.match(w,/WARM_MAX_MS/,'bounded');
 // the first draw happens only after every program reported complete and the uploads ran
 assert.ok(w.indexOf('later(firstDraw)')>w.indexOf('const upload='),'draw after uploads');assert.ok(w.indexOf('later(upload,0)')>w.indexOf('const waitLinks='),'uploads after links');
});
ok('CharacterPreview: the welcome takes the warmed stage first; a warmed stage keeps its rig and its look unless the look changed',()=>{
 const s=read('components/CharacterPreview.tsx');
 assert.match(s,/warmed=takeWarm\(\),s=warmed\?\?\(keep\?takeKept\(\):null\)\?\?buildStage\(\)/);
 assert.match(s,/if\(warmedKey\)\{if\(JSON\.stringify\(stageIO\.appearance\.current\)!==warmedKey\)needsAppearance=true;else if\(comic\)host\.dataset\.comicTone=stageIO\.appearance\.current\.character!=='female'\?'sky':'coral';warmedKey='';\}/,'a warmed stage still sets the host tone (coral for female: shot diff Dec 7)');
 assert.match(s,/WARM_KEEP_MS/);assert.match(s,/visibilitychange',warmHidden/,'released when hidden / unused');
 assert.match(s,/wl:ready \$\{r\.ms\} p\$\{r\.programs\} t\$\{r\.textures\}/);assert.match(s,/wl:open \$\{warmed\?st\.state:'cold'\}/);
});
ok('comicPreviewLook.warmCompile: compiles into the pass target (XR-flagged, as the draw) + the composite; straight when the pass is off',()=>{
 const s=read('lib/graphics/comicPreviewLook.ts'),w=s.slice(s.indexOf('warmCompile(s,camera){'),s.indexOf('dispose(){if(disposed)return;disposed=true;COMIC_PREVIEW_STATS.live--'));
 assert.match(w,/if\(!target\)target=makeTarget\(1,1\);renderer\.setRenderTarget\(target\);renderer\.compile\(s,camera\);renderer\.setRenderTarget\(null\);renderer\.compile\(quadScene!,quadCam!\)/);
 assert.match(w,/else renderer\.compile\(s,camera\)/);assert.match(s,/isXRRenderTarget=true;t\.depthTexture=/);
});
ok('depthTwins moved out of progWarm (re-exported there, same functions)',()=>{
 assert.match(read('lib/graphics/progWarm.ts'),/export \{DEPTH_SIDE,depthKey,depthTwins,applyDepthState\} from '\.\/depthTwins'/);
 assert.match(read('lib/graphics/depthTwins.ts'),/export function applyDepthState/);
});

// ── 4. wiring ──
ok('Town: first-ever sessions start the warm with the loaded look; the open waits only with lag_welcomewarm',()=>{
 const s=read('components/Town.tsx');
 assert.match(s,/setCustomization\(value\);\s*\/\*[^*]*\*\/if\(!returningFromArcade&&shouldShowIslandOnboarding\(\)\)startWelcomeWarm\(value\);/);
 assert.match(s,/if\(!lagOn\('welcomewarm'\)\)\{setOnboardingOpen\(true\);return;\}return whenWelcomeWarm\(\(\)=>setOnboardingOpen\(true\)\);/);
});
ok('IslandOnboarding: the Spend step ball uses the baked picture only with lag_welcomewarm',()=>{
 const s=read('components/IslandOnboarding.tsx');
 assert.match(s,/const atlasGear=lagOn\('welcomewarm'\)&&!!vendingBallPicture\(GEAR_BALL\);/);
 assert.match(s,/useStorePreviews\(open&&step===LEARN_STEP&&!atlasGear,GEAR_BALL\)/);
});

Promise.all(pending).then(()=>{if(failed){console.log(`\n${failed} FAILED`);process.exit(1);}console.log('\nwelcome-freeze: all ok');});
