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
/* the timed ones run one after the other when the rest is done: beside 2 s of source checks a 150 ms wait was over before its first frame (red on a busy Mac) */
const ok=(name,fn)=>{if(fn.constructor.name==='AsyncFunction'){pending.push(async()=>{try{await fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}});return;}try{const r=fn();assert.ok(!(r&&r.then),'a test that waits is an async function');console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const tick=(ms=0)=>new Promise(r=>setTimeout(r,ms));

// ── 1. switches ──
ok('lag switches: welcomeprep off everywhere EXCEPT level 6 on the XS class (welcome-on Dec 10 2026, REAL-XS-DEC2.md shift 17; DARK since rc-28b: =1..=6 on, lag=0 off), welcomewarm dark (=1 on, lag=0 off)',()=>{
 globalThis.window=undefined;const L=tsLoad('lib/lagSwitches.ts',{'./graphics/pxClass':{strongIphonePage:()=>false,xsClassPage:()=>false}});
 assert.equal(L.lagOn('welcomeprep',''),false);assert.equal(L.lagOn('welcomeprep','?lag_welcomeprep=0'),false);assert.equal(L.lagOn('welcomeprep','?lag_welcomeprep=1'),true);assert.equal(L.lagOn('welcomeprep','?lag_welcomeprep=2'),true);assert.equal(L.lagOn('welcomeprep','?lag=0&lag_welcomeprep=1'),false);assert.equal(L.lagOn('welcomeprep','?lag_welcomeprep=3'),true,'welcome2: =3 on');assert.equal(L.lagOn('welcomeprep','?lag_welcomeprep=4'),true,'welcome3: =4 on');assert.equal(L.lagOn('welcomeprep','?lag_welcomeprep=5'),true,'phone-prep: =5 on');assert.equal(L.lagOn('welcomeprep','?lag_welcomeprep=6'),true);/* welcome6 */assert.equal(L.lagOn('welcomeprep','?lag_welcomeprep=7'),true);/* y3 =7 */assert.equal(L.lagOn('welcomeprep','?lag_welcomeprep=8'),false);
 assert.equal(L.lagOn('welcomewarm',''),false);assert.equal(L.lagOn('welcomewarm','?lag_welcomewarm=1'),true);assert.equal(L.lagOn('welcomewarm','?lag=0&lag_welcomewarm=1'),false);
 assert.ok(L.LAG_DEFAULT_OFF.includes('welcomewarm')&&L.LAG_DEFAULT_OFF.includes('welcomeprep'));assert.equal(L.lagLevel('welcomeprep',''),null,'non-XS: no level');
 /* welcome-on (Dec 10 2026): the XS class (375x812 / 414x896 @3) defaults to =6; =0 restores today's welcome there; =5 / =6 still work */
 const X=tsLoad('lib/lagSwitches.ts',{'./graphics/pxClass':{strongIphonePage:()=>false,xsClassPage:()=>true}});
 assert.equal(X.lagOn('welcomeprep',''),true);assert.equal(X.lagLevel('welcomeprep',''),'6');assert.deepEqual(JSON.parse(JSON.stringify(X.LAG_DEFAULT_ON_CLASS_XS)).welcomeprep,'6');
 assert.equal(X.lagOn('welcomeprep','?lag_welcomeprep=0'),false);assert.equal(X.lagOn('welcomeprep','?lag=0'),false);assert.equal(X.lagLevel('welcomeprep','?lag_welcomeprep=5'),'5');assert.equal(X.lagOn('welcomeprep','?lag_welcomeprep=5'),true);assert.equal(X.lagLevel('welcomeprep','?lag_welcomeprep=6'),'6');
 assert.equal(X.lagOn('welcomewarm',''),false,'welcomewarm stays dark on the XS');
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
 assert.match(s,/wl:ready \$\{r\.ms\} p\$\{r\.programs\} t\$\{r\.textures\}/);assert.match(s,/\$\{pacedWarm\?'wl:take':'wl:open'\} \$\{warmed\?st\.state:'cold'\}/);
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
ok('IslandOnboarding: the Spend step ball uses the baked picture only with lag_welcomewarm or lag_welcomeprep=3',()=>{
 const s=read('components/IslandOnboarding.tsx');
 assert.match(s,/const atlasGear=welcomeBakedBall\(\)&&!!vendingBallPicture\(GEAR_BALL\);/);
 assert.match(read('lib/town/welcomeWarm.ts'),/export function welcomeBakedBall\(\):boolean\{return lagOn\('welcomewarm'\)\|\|welcomePaced\(\)\|\|welcomeLight\(\)&&lagLevel\('welcomeprep'\)!=='7';/);
 assert.match(s,/useStorePreviews\(open&&step===LEARN_STEP&&!atlasGear,GEAR_BALL\)/);
});

// ── 5. welcome2 (Dec 8 2026, lag_welcomeprep=3, DARK; WELCOME2-DEC8.md) ──
function warm3({level='3',on=true}={}){
 const marks=[],paced=[],old=[];let state='idle',busyArg=null;
 const fake={prewarmCharacterPreview:()=>old.push(1),prewarmCharacterPreviewPaced:(get,b,busy)=>{paced.push(get());busyArg=busy;state='busy';b('wl:warm');},characterPreviewWarm:()=>({state,since:0,onSettled(){return()=>{};}})};
 const M=tsLoad('lib/town/welcomeWarm.ts',{'@/lib/lagSwitches':{lagOn:n=>n==='welcomeprep'?on:false,lagLevel:n=>n==='welcomeprep'?level:null},'@/lib/boot/perfMarks':{bootMark:s=>marks.push(s)},'@/components/CharacterPreview':fake});
 return {M,marks,paced,old,set:s=>{state=s;},busy:()=>busyArg};
}
ok('welcome2 =3: nothing starts before frame 0 (armed only); the paced warm starts at welcomeAfterFrame0, once',async()=>{
 const a=warm3();const v={character:'male'};a.M.startWelcomeWarm(v);await tick(5);assert.equal(a.paced.length+a.old.length,0,'nothing before frame 0');
 a.M.welcomeAfterFrame0(()=>false);a.M.welcomeAfterFrame0(()=>false);await tick(5);assert.deepEqual(a.paced,[v]);assert.equal(a.old.length,0);
 assert.equal(typeof a.busy(),'function');assert.equal(a.busy()(),false);
});
ok('welcome2 =3: frame 0 without an armed warm (returning player / switch off / =1) starts nothing',async()=>{
 const a=warm3();a.M.welcomeAfterFrame0(()=>false);await tick(5);assert.equal(a.paced.length,0);
 const b=warm3({level:'1'});b.M.startWelcomeWarm({});b.M.welcomeAfterFrame0(()=>false);await tick(5);assert.equal(b.paced.length,0);assert.equal(b.old.length,1,'=1 keeps the old warm');
 const c=warm3({level:null,on:false});c.M.startWelcomeWarm({});c.M.welcomeAfterFrame0(()=>false);await tick(5);assert.equal(c.paced.length+c.old.length,0,'default: nothing');
 assert.equal(c.M.welcomePaced(),false);assert.equal(c.M.welcomeBakedBall(),false,'default keeps the 3D ball');assert.equal(a.M.welcomePaced(),true);assert.equal(a.M.welcomeBakedBall(),true);
});
ok('welcome2 =3: the welcome opens on wl:ready, only at a calm moment (wl:open ready <ms after f0>)',async()=>{
 const a=warm3();a.M.startWelcomeWarm({});let n=0,calm=false;const stop=a.M.whenWelcomeReady3(()=>n++,()=>calm,5000);
 await tick(250);assert.equal(n,0,'before frame 0');a.M.welcomeAfterFrame0(()=>false);await tick(250);assert.equal(n,0,'warm busy');
 a.set('ready');await tick(450);assert.equal(n,0,'not calm (mid-air / room / prompt)');calm='air';await tick(450);assert.equal(n,0);assert.ok(a.marks.includes('wl:hold air'));calm='';await tick(450);assert.equal(n,1);
 assert.ok(a.marks.some(m=>/^wl:open ready \d+$/.test(m)),a.marks.join());await tick(450);assert.equal(n,1,'once');stop();
});
ok('welcome2 =3: a showing Talk prompt holds the open at most WELCOME3_SOFT_MS (1 s), never after the cap; mid-air (calm false) holds it',async()=>{
 const a=warm3();a.M.startWelcomeWarm({});a.M.welcomeAfterFrame0(()=>false);await tick(5);a.set('ready');let n=0;
 a.M.whenWelcomeReady3(()=>n++,()=>true,undefined,()=>true);await tick(500);assert.equal(n,0,'prompt: waits');await tick(900);assert.equal(n,1,'prompt: opens after <= 1 s');
 const b=warm3();b.M.startWelcomeWarm({});b.M.welcomeAfterFrame0(()=>false);await tick(5);let m=0;b.M.whenWelcomeReady3(()=>m++,()=>true,100,()=>true);await tick(400);assert.equal(m,1,'after the cap the prompt does not hold it');
});
ok('welcome2 =3: the cap opens it (wl:open cap) when the warm is slow; a failed warm opens it too; none = at once',async()=>{
 const a=warm3();a.M.startWelcomeWarm({});a.M.welcomeAfterFrame0(()=>false);await tick(5);let n=0;a.M.whenWelcomeReady3(()=>n++,()=>true,300);
 await tick(150);assert.equal(n,0);await tick(500);assert.equal(n,1);assert.ok(a.marks.some(m=>/^wl:open cap \d+$/.test(m)));
 const b=warm3();b.M.startWelcomeWarm({});b.M.welcomeAfterFrame0(()=>false);await tick(5);b.set('failed');let m=0;b.M.whenWelcomeReady3(()=>m++,()=>true);await tick(30);assert.equal(m,1);assert.ok(b.marks.some(x=>/^wl:open failed/.test(x)));
 const c=warm3();let k=0;c.M.whenWelcomeReady3(()=>k++,()=>true);assert.equal(k,1);assert.ok(c.marks.some(x=>/^wl:open none/.test(x)));
});
ok('welcome2: the paced warm (CharacterPreview) uses calm rAF frames, polls isReady only, <= 2 programs in flight, 1-2 uploads a step',()=>{
 const s=read('components/CharacterPreview.tsx'),w=s.slice(s.indexOf('const warmPaced=('),s.indexOf('self={attach,detach,dispose,warm,warmPaced'));
 const sch=s.slice(s.indexOf('export function prewarmCharacterPreviewPaced'),s.indexOf('/** The warm\'s state'));
 assert.ok(w.length>800&&sch.length>500);
 assert.doesNotMatch(w+sch,/getProgramParameter|getProgramInfoLog|getShaderParameter|checkShaderErrors/);
 assert.match(w,/isReady\(\)/);assert.match(w,/'no-khr'/);assert.match(s,/PACED_INFLIGHT=2,PACED_TEX=2,PACED_STEP_MS=8/);
 assert.match(w,/if\(pending\(\)\)return 'wait';/);assert.match(w,/comic\.warmCompilePart\(part,camera,scene\)/);assert.match(w,/depthTwins\(turntable\)/);assert.match(w,/setRenderTarget\(rt\)/);
 assert.match(w,/renderer\.initTexture/);assert.match(w,/p\.getUniforms\(\);p\.getAttributes\(\);/);
 assert.match(sch,/gap>PACED_LONG_MS\|\|busy\|\|document\.hidden/);assert.match(s,/PACED_LONG_MS=50/);assert.match(sch,/requestAnimationFrame\(frame\)/);
 assert.match(sch,/wl:steps \$\{steps\} m\$\{Math\.round\(max\)\} k\$\{skips\}/);
 // order: setup -> compile -> links -> upload -> use -> draw
 const at=k=>w.indexOf(`if(phase==='${k}')`);assert.ok(at('setup')<at('compile')&&at('compile')<at('links')&&at('links')<at('upload')&&at('upload')<at('use'));
});
ok('welcome2: Town wiring (=3 only): warm after town:frame0-end with the island-busy probe; open via whenWelcomeReady3 with the calm probe',()=>{
 const s=read('components/Town.tsx');
 assert.match(s,/beacon\(flSummary\(\)\);\/\*[^*]*\*\/if\(welcomePaced\(\)\|\|welcomeLight\(\)\)\{welcomeBusy\.current=\(\)=>rooftop\.state\.falling\|\|rooftop\.state\.air\|\|rooftop\.jump\.active\?'air':rideRef\.current==='jetpack'\?'jetpack'/);
 assert.match(s,/welcomeAfterFrame0\(\(\)=>!!linkLate\?\.pending\(\)\|\|\(loadWarmStats\(\)\?\.inFlight\?\?0\)>0\)/);
 assert.match(s,/if\(welcomePaced\(\)\)return whenWelcomeReady3\(\(\)=>setOnboardingOpen\(true\),\(\)=>welcomeCalm\.current\(\),undefined,\(\)=>welcomePrompt\.current\(\)\);/);
 assert.match(s,/welcomeCalm\.current=\(\)=>welcomeBusy\.current\(\)\|\|\(Object\.entries\(\{conversationOpen,arcadeOpen,storeOpen,shopOpen,museumOpen,learningOpen,coachesOpen,ferryOpen,fishingOpen,customizerOpen,settingsOpen,konbiniDoor/);assert.match(s,/welcomePrompt\.current=\(\)=>!!nearbyNpcRef\.current&&hudFocus==='talk'/);
});
ok('comicPreviewLook.warmCompilePart: one part into the pass target (as warmCompile), null = the composite',()=>{
 const s=read('lib/graphics/comicPreviewLook.ts'),w=s.slice(s.indexOf('warmCompilePart(part,camera,scene){'),s.indexOf('dispose(){if(disposed)return;disposed=true;COMIC_PREVIEW_STATS.live--'));
 assert.match(w,/if\(!part\)\{if\(pass\)\{renderer\.setRenderTarget\(null\);try\{renderer\.compile\(quadScene!,quadCam!\);\}/);
 assert.match(w,/if\(pass\)\{if\(!target\)target=makeTarget\(1,1\);renderer\.setRenderTarget\(target\);\}renderer\.compile\(holder,camera,scene\);/);
});

// ── 6. welcome3 (Dec 8 2026, lag_welcomeprep=4, DARK; WELCOME3-DEC8.md): the light preview + the calm-frame open ──
if(typeof globalThis.requestAnimationFrame!=='function'){globalThis.requestAnimationFrame=f=>setTimeout(()=>f(performance.now()),16);globalThis.cancelAnimationFrame=id=>clearTimeout(id);}
ok('welcome3 =4: no warm (before or after frame 0); frame 0 stores the busy probe; baked ball; default / =3 not light',async()=>{
 const a=warm3({level:'4'});a.M.startWelcomeWarm({});a.M.welcomeAfterFrame0(()=>true);await tick(5);assert.equal(a.paced.length+a.old.length,0,'=4: no warm');
 assert.equal(a.M.welcomeLight(),true);assert.equal(a.M.welcomePaced(),false);assert.equal(a.M.welcomeBakedBall(),true);assert.equal(a.M.welcomeIslandBusy(),true,'busy probe from frame 0');
 const c=warm3({level:null,on:false});assert.equal(c.M.welcomeLight(),false);assert.equal(c.M.welcomeIslandBusy(),false);const d=warm3();assert.equal(d.M.welcomeLight(),false);
});
ok('welcome3 =4: opens after two short idle frames (wl:open4 calm); busy island -> at the cap (wl:open4 cap); a calm hold names itself',async()=>{
 const a=warm3({level:'4'});a.M.welcomeAfterFrame0(()=>false);let n=0;a.M.whenWelcomeOpen4(()=>n++,()=>true);await tick(150);assert.equal(n,1);assert.ok(a.marks.some(x=>/^wl:open4 calm \d+/.test(x)));
 const b=warm3({level:'4'});b.M.welcomeAfterFrame0(()=>true);let m=0;b.M.whenWelcomeOpen4(()=>m++,()=>true,300);await tick(200);assert.equal(m,0,'busy: waits');await tick(250);assert.equal(m,1);assert.ok(b.marks.some(x=>/^wl:open4 cap \d+/.test(x)));
 const c=warm3({level:'4'});c.M.welcomeAfterFrame0(()=>false);let k=0,air='air';const stop=c.M.whenWelcomeOpen4(()=>k++,()=>air);await tick(150);assert.equal(k,0);assert.ok(c.marks.includes('wl:hold air'));air='';await tick(80);assert.equal(k,1);stop();
 const e=warm3({level:'4'});e.M.welcomeAfterFrame0(()=>false);let q=0;e.M.whenWelcomeOpen4(()=>q++,()=>true)();await tick(120);assert.equal(q,0,'cancel stops it');
});
ok('welcome3 =4 wiring: Town opens via whenWelcomeOpen4 only under =4; the welcome passes light; the light stage (no shadow / ink pass, KHR compile, draw gate)',()=>{
 const t=read('components/Town.tsx');assert.match(t,/if\(welcomeLight\(\)\)return whenWelcomeOpen4\(\(\)=>setOnboardingOpen\(true\),\(\)=>welcomeCalm\.current\(\)\);/);
 assert.match(read('components/IslandOnboarding.tsx'),/<CharacterPreview open=\{open&&step===0\} value=\{value\} light=\{welcomeLight\(\)\}\/>/);
 const s=read('components/CharacterPreview.tsx');
 assert.match(s,/const lv=light\?lagLevel\('welcomeprep'\):null,full=lv==='7',fullLook=!light\|\|full;/);/* y3 =7: the light path with the full look */assert.match(s,/renderer\.shadowMap\.enabled=fullLook;/);assert.match(s,/sun\.castShadow=fullLook;/);assert.match(s,/\{ink:fullLook\?'pass':'none',/);assert.match(s,/if\(fullLook\)turntable\.add\(ground\);/);assert.match(s,/const lightCompile=\(\)=>full\?fullCompile\(\):new Promise/);
 /* rc-34: the light stage polls its own compile (three's compileAsync threw on a material disposed mid-poll) */assert.match(s,/lightCompile\(\)\.then\(/);assert.match(s,/const p=props\.get\(m\)\.currentProgram;ok=!p\|\|p\.isReady\(\);/);assert.ok(!/compileAsync\(scene/.test(s),'no unguarded compileAsync in the preview');assert.match(s,/if\(lightState!=='ready'\)\{lightKick\(\);return;\}/);
 assert.match(s,/if\(light\)\{const p6=light6&&!light6\.lost\?light6:null,l=p6\?\?buildStage\(true\);[^\n]*\n  const st=characterPreviewWarm\(\),keep=lagOn\('lookkeep'\),warmed=takeWarm\(\),s=warmed\?\?\(keep\?takeKept\(\):null\)\?\?buildStage\(\);/,'default path: the same stage choice');
 assert.match(s,/lightState:'idle'\|'compiling'\|'upload'\|'ready'=light\?'idle':'ready'/,'default: always ready (no gate)');
 assert.doesNotMatch(s.slice(s.indexOf('const lightKick='),s.indexOf('const draw=(dt=0)=>{')),/getProgramParameter|LINK_STATUS/,'no synchronous status read');
});

ok('phone-prep =5: welcomeLight on for =4 and =5; the merged module only by dynamic import under =5; visible-only compile + merge before the light compile',()=>{
 const s=read('components/CharacterPreview.tsx');
 assert.match(s,/const w6=lv==='6'\|\|full,merged=lv==='5'\|\|lv==='6';/);assert.match(s,/if\(merged\)void import\('@\/lib\/graphics\/beanMerged'\)/);
 assert.ok(!/^import [^\n]*beanMerged/m.test(s),'no static import of the merged module');
 assert.match(s,/const mats=mm\?mm\.visibleCompile\(renderer,scene,camera\):renderer\.compile\(scene,camera\) as Set<T\.Material>/);
 assert.match(s,/if\(mm\)\{mm\.mergeBeanMaterials\(scene\);/);
 for(const f of ['lib/town/welcomeWarm.ts','lib/town/welcomeLazy.ts'])assert.match(read(f),/return !!v&&v>'3';/);
});
ok('phone-prep =5: beanMerged sources: one beanShape per kind renamed + one dispatcher, attributes / varyings declared once, kind-picked paint',()=>{
 const V=(attrs,body)=>attrs+'\nvoid beanShape(){'+body+'}';
 const G={COMMON:'\nbool beanCollapse;\n',BODY_VERTEX:V('attribute vec2 beanUA;\nflat varying float vBeanRow;\nvarying float vBeanU;','B();'),LIMB_VERTEX:V('attribute vec4 beanLimb;\nflat varying float vBeanRow;\nflat varying float vBeanPaint;\nstruct S{float a;};','L();'),
  HEAD_VERTEX:V('attribute vec4 beanAnchor;\nflat varying float vBeanRow;','H(bt(BEAN_STYLE_TEXEL));'),FRAG_COMMON:'\nint beanRowI;\n',BODY_FRAG_PARS:'\nflat varying float vBeanRow;\n',BODY_FRAG:'\n{BODYF}',LIMB_FRAG:'\n{LIMBF}',HEAD_FRAG:'\n{HEADF}',CLAY:'\n{CLAY}',
  BEAN_WORLD_VERTEX:'\n{W}',BEAN_UNDER_PARS:'\nvarying vec3 vBeanW;',BEAN_WOBBLE_VERTEX:'\n{WOB}',BEAN_UNDER:'\n{UND}'};
 const mod={exports:{}};const code=ts.transpileModule(read('lib/graphics/beanMerged.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 new Function('exports','require','module',code)(mod.exports,n=>n==='./beanSkin'?{BEAN_GLSL:G,BD:{hair:10,hat1:11},BeanMaterial:class{}}:n==='./islandLighting'?{COMIC_LIGHT_PRESETS:{day:{exposure:1}}}:require(n),mod);
 const M=mod.exports,v=M.mergedVertex('#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <project_vertex>\n'),f=M.mergedFragment('#include <common>\n#include <color_fragment>\n#include <opaque_fragment>\n');
 for(const k of ['Body','Limb','Head'])assert.equal(v.split('void beanShape'+k+'(){').length,2,k);assert.match(v,/void beanShape\(\)\{if\(beanKindU==0\)beanShapeBody\(\);else if\(beanKindU==1\)beanShapeLimb\(\);else beanShapeHead\(\);\}/);
 assert.equal(v.split('flat varying float vBeanRow;').length,2,'vBeanRow once');assert.equal(v.split('attribute vec4 beanLimb;').length,2);assert.match(v,/H\(bt\(beanStyleU\)\)/);assert.ok(!/BEAN_STYLE_TEXEL/.test(v));
 assert.match(v,/beanShape\(\);vec3 objectNormal=beanN;/);assert.match(v,/vec3 transformed=beanP;/);assert.match(v,/if\(beanKindU==0\)\{vBeanPx=beanPxPerMetre\(gl_Position\);\}/);
 assert.match(f,/if\(beanKindU==0\)\n\{BODYF\}\nelse if\(beanKindU==1\)\n\{LIMBF\}\nelse \n\{HEADF\}/);assert.match(f,/\{CLAY\}\n\{UND\}\n#include <opaque_fragment>/);
 assert.equal(M.BEAN_MERGED_KEY,'bean-merged-v1');
 {const T=require('three'),st=new T.Group(),top=new T.Mesh(new T.CylinderGeometry(1,1,.1),new T.MeshBasicMaterial({color:'#fff4cd',toneMapped:false})),side=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());st.add(top,side);
  const blob=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({transparent:true,depthWrite:false}));blob.renderOrder=-1;const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);
  assert.equal(M.unlitShare(st,white,blob,[74,58,128]),2);const tm=top.material,bm=blob.material;
  assert.ok(tm.map===white&&tm.transparent&&tm.opacity===1&&tm.depthWrite&&!tm.toneMapped&&top.renderOrder<blob.renderOrder);assert.ok(!bm.toneMapped&&bm.transparent&&!bm.depthWrite);
  assert.equal(M.unlitShare(st,white,blob,[74,58,128]),0,'idempotent');}
 const a=M.agx([.18,.18,.18],1);assert.ok(a.every(x=>x>.15&&x<.3),'AgX mid grey '+a);assert.deepEqual(M.agx([0,0,0],1).map(x=>+x.toFixed(3)),[0,0,0]);
});

// ── welcome6 (Dec 10 2026, DARK lag_welcomeprep=6; WELCOME6-DEC10.md) ──
function warm6(){
 const marks=[],pre=[];let ready=false;
 const fake={prelight6:(get,b)=>{pre.push(get());},light6Ready:()=>ready,characterPreviewWarm:()=>({state:'idle',since:0,onSettled(){return()=>{};}})};
 const M=tsLoad('lib/town/welcomeWarm.ts',{'@/lib/lagSwitches':{lagOn:n=>n==='welcomeprep',lagLevel:n=>n==='welcomeprep'?'6':null},'@/lib/boot/perfMarks':{bootMark:s=>marks.push(s)},'@/components/CharacterPreview':fake});
 return {M,marks,pre,setReady:v=>{ready=v;}};
}
ok('welcome6 =6: the light stage is built after frame 0 on calm frames (arm6 -> prelight6); the open waits for it, not for the island (busy) or the player',async()=>{
 const {M,marks,pre,setReady}=warm6();assert.equal(M.welcome6(),true);assert.equal(M.welcomeLight(),true);
 M.welcomeAfterFrame0(()=>true/* the island busy all the time: =4's gate would hold */);const v={character:'male'};M.arm6(v);
 let n=0;M.whenWelcomeOpen4(()=>n++,()=>true);await tick(150);
 assert.deepEqual(pre,[v],'prelight6 once with the look');assert.ok(marks.some(m=>/^wl:pre6 start \d+$/.test(m)),marks.join());assert.equal(n,0,'not before the stage is linked (or 3.5 s)');
 setReady(true);await tick(250);assert.equal(n,1,"opens on calm frames once linked");assert.ok(marks.some(m=>/^wl:open6 ready \d+$/.test(m)),marks.join());assert.ok(!marks.some(m=>/wl:open4/.test(m)));
 await tick(60);assert.equal(n,1,'once');
});
ok('welcome6 =6: calm() (mid-air / a room) still holds the open; cancel stops it',async()=>{
 const {M,marks,setReady}=warm6();M.welcomeAfterFrame0(()=>false);M.arm6({});setReady(true);let n=0,c='air';M.whenWelcomeOpen4(()=>n++,()=>c);await tick(100);assert.equal(n,0);assert.ok(marks.includes('wl:hold air'));c='';await tick(80);assert.equal(n,1);
 const b=warm6();b.M.welcomeAfterFrame0(()=>false);b.M.arm6({});b.setReady(true);let q=0;b.M.whenWelcomeOpen4(()=>q++,()=>true)();await tick(100);assert.equal(q,0);
});
ok('welcome6 hold: the room waits while the card is open and HOLD_AFTER_CLOSE_MS after; never before it opened',async()=>{
 const H=tsLoad('lib/town/welcomeHold.ts');assert.equal(H.welcomeHold6(),false);H.welcomeOpened6();assert.equal(H.welcomeHold6(),true);
 H.welcomeClosed6();assert.equal(H.welcomeHold6(),true,'just closed');await tick(H.HOLD_AFTER_CLOSE_MS+40);assert.equal(H.welcomeHold6(),false);
 assert.equal(H.HOLD_CAP_MS,12000);assert.ok(H.welcomeOpenAt6()>0);
});
ok('welcome6 room: programs grouped by their compiled program, one group a calm frame, polled (no synchronous status read), held by the welcome',()=>{
 const R=tsLoad('lib/rooms/roomFirstUse6.ts',{'@/lib/town/welcomeHold':{welcomeHold6:()=>false}});
 const pa={},pb={},m1={},m2={},m3={};const prog=new Map([[m1,pa],[m2,pb],[m3,pa]]);
 const g=R.groupByProgram([{material:m1},{material:[m2,m3]},{material:m3},{}],m=>prog.get(m));assert.equal(g.size,2);assert.equal(g.get(pa).size,3);assert.equal(g.get(pb).size,1);
 assert.equal(R.firstUse6Line({programs:38,uploads:7,frames:60,waits:3,skips:2,heldMs:9000.4,worstMs:41.6,urgent:false}),'rf6:38p 7t 60f w3 s2 h9000 m42');
 const src=read('lib/rooms/roomFirstUse6.ts');assert.doesNotMatch(src,/getProgramParameter|LINK_STATUS|COMPLETION_STATUS_KHR\)/);assert.match(src,/if\(welcomeHold6\(\)\)\{r\.heldMs\+=dt;continue;\}/);assert.match(src,/if\(dt>=LONG_MS\|\|document\.hidden\)\{r\.skips\+\+;continue;\}/);
 const sc=read('lib/arcade/arcadeRoomScene.ts');assert.match(sc,/if\(p6\)\{const fu=await roomFirstUse6\(/);
 const mo=read('lib/rooms/arcadeRoomModule.ts');assert.match(mo,/const welcome6=\(\)=>lagOn\('welcomeprep'\)&&lagLevel\('welcomeprep'\)!>'5';/);assert.match(mo,/welcome6\(\)\?\{urgent:\(\)=>!!slice\.urgent,/);
});
ok('welcome6 =6: nothing before frame 0 (no chunk fetch at evaluation; the look is only stored until welcomeAfterFrame0)',()=>{
 const z=read('lib/town/welcomeLazy.ts');assert.match(z,/if\(typeof window!=='undefined'&&welcomeDark\(\)&&!w6\(\)\)void ww\(\);/);assert.match(z,/w6\(\)\?f0Seen\.then\(\(\)=>import\('\.\/welcomeWarm'\)\)/);
 assert.match(z,/export function startWelcomeWarm\(value:CharacterCustomization\):void\{if\(w6\(\)\)\{v6=value;return;\}/);
 const o=read('components/IslandOnboarding.tsx');assert.match(o,/useEffect\(\(\)=>\{if\(!open\|\|!welcome6\(\)\)return;welcomeOpened6\(\);return\(\)=>\{welcomeClosed6\(\);releaseLight6\(\);\};\},\[open\]\);/);
});

(async()=>{for(const f of pending)await f();})().then(()=>{if(failed){console.log(`\n${failed} FAILED`);process.exit(1);}console.log('\nwelcome-freeze: all ok');});
