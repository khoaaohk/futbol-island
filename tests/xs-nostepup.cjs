// xs-nostepup (Dec 6 2026, owner-approved; _recovery-nov20/SHARPER-DEC6.md): lag_nostepup, default ON on the older @3 iPhone class only
// (375x812 / 414x896 at DPR 3: lib/graphics/pxClass.ts xsClassPage, the swimres / fishres class). There the 20 s calm step-up never lifts
// the 2.0 start cap (2.0 standing / 1.75 moving, every heat tier at or under it); `&lag_nostepup=0` (or `&lag=0`) restores the step-up.
// Every other class (390x844, 430x932, 440x956, tablets, desktop) is compared against the rc-22 sources (git show) and must match exactly.
const fs=require('fs'),vm=require('vm'),ts=require('typescript'),path=require('path'),assert=require('node:assert/strict'),{execFileSync}=require('child_process');
const ROOT=path.resolve(__dirname,'..');let failed=0;
const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n'+(e&&e.stack||e));}};
const BASE='rc-22';
const srcOf=(rel,base)=>{if(!base)return fs.readFileSync(path.join(ROOT,rel),'utf8');try{return execFileSync('git',['show',BASE+':'+rel],{cwd:ROOT,encoding:'utf8',maxBuffer:1<<26});}catch{return null;}};
const IPHONE='Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)',IPAD='Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)',MAC='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';
function page(ua,w,h,dpr,search){return{window:{location:{search,hostname:'localhost'},devicePixelRatio:dpr,matchMedia:()=>({matches:ua!==MAC})},navigator:{userAgent:ua,maxTouchPoints:ua===MAC?0:5},screen:{width:w,height:h},innerWidth:w,innerHeight:h};}
// Loads quality.ts with its real lib imports (lagSwitches, pxClass, lagPixels, detailBudget, tabPx); comicLook / playSession stubbed (comic on,
// no crash mark / pin / resume). base=true: every lib file from the rc-22 commit (the behaviour before this change).
function loadQuality(env,base){const cache=new Map(),g={...env,Math,Number,URLSearchParams,Infinity,console,process:{env:{NODE_ENV:'production'}}};
 const stubs={'./comicLook':{comicOn:()=>true,urlSearch:()=>env.window.location.search,comicCanvasMsaa:()=>false},'../playSession':{graphicsCrashLevel:()=>0,resumedThisSession:()=>false,stepUpPinned:()=>false}};
 const load=rel=>{if(cache.has(rel))return cache.get(rel).exports;const src=srcOf(rel,base);if(src===null)throw new Error('missing '+rel);const m={exports:{}};cache.set(rel,m);
  vm.runInNewContext(ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,...g,
   require:id=>{if(stubs[id])return stubs[id];if(id.startsWith('.')){const r=path.join(path.dirname(rel),id)+'.ts';return load(r);}if(id.startsWith('@/'))return load(id.slice(2)+'.ts');return require(id);}});return m.exports;};
 return load('lib/graphics/quality.ts');}
// One session: load, (optionally) the step-up attempt Town makes after any amount of calm standing, then every heat tier's rung + the cap.
function session(dev,search,base){const env=page(dev.ua,dev.w,dev.h,dev.dpr,search),Q=loadQuality(env,base);
 const J=x=>JSON.parse(JSON.stringify(x)),before=J([0,1,2,3,4].map(t=>Q.comicPhoneLadder(t,dev.dpr)));const allowed=Q.stepUpAllowed();
 const suppressed=allowed&&typeof Q.noStepUpOn==='function'&&Q.noStepUpOn();if(allowed&&!suppressed)Q.stepUpSharp();/* Town: stepUpDue && stepUpAllowed -> px:nostepup or stepUpSharp */
 const after=J([0,1,2,3,4].map(t=>Q.comicPhoneLadder(t,dev.dpr)));return{before,after,cap:Q.lostPageCap(),allowed,suppressed,state:Q.phoneRatioState()};}
const XS=[{n:'375x812@3 (X / XS / 11 Pro / mini)',ua:IPHONE,w:375,h:812,dpr:3},{n:'414x896@3 (XS Max / 11 Pro Max)',ua:IPHONE,w:414,h:896,dpr:3}];
const OTHERS=[{n:'390x844@3',ua:IPHONE,w:390,h:844,dpr:3},{n:'430x932@3',ua:IPHONE,w:430,h:932,dpr:3},{n:'440x956@3',ua:IPHONE,w:440,h:956,dpr:3},{n:'414x896@2 (XR)',ua:IPHONE,w:414,h:896,dpr:2},
 {n:'iPad 820x1180@2',ua:IPAD,w:820,h:1180,dpr:2},{n:'iPad desktop UA 1024x1366@2',ua:MAC,w:1024,h:1366,dpr:2},{n:'desktop 1440x900@2',ua:MAC,w:1440,h:900,dpr:2},{n:'desktop 1920x1080@1',ua:MAC,w:1920,h:1080,dpr:1}];
ok('XS class, switch default: after any calm standing the rungs never exceed 2.0 standing / 1.75 moving on any heat tier; the cap stays 2.0',()=>{
 for(const d of XS){const s=session(d,'',false);assert.equal(s.allowed,true,d.n);assert.equal(s.suppressed,true,d.n+' suppressed (px:nostepup)');assert.equal(s.cap,2.0,d.n);
  assert.deepEqual(s.after[0],{sharp:2,moving:1.75},d.n+' tier 0');assert.deepEqual(s.after,s.before,d.n+' no change after the step-up moment');
  for(const r of s.after){assert.ok(r.sharp<=2.0&&r.moving<=1.75,d.n+' '+JSON.stringify(r));}
  assert.ok(s.state.startsWith('start cap'),d.n+' '+s.state);}});
ok('XS class, &lag_nostepup=0 / &lag=0: the step-up is back, identical to rc-22',()=>{
 for(const d of XS)for(const q of ['?lag_nostepup=0','?lag=0']){const s=session(d,q,false),b=session(d,q,true);assert.equal(s.suppressed,false,d.n+q);
  assert.deepEqual(s.after,b.after,d.n+q);assert.equal(s.cap,b.cap,d.n+q);assert.ok(s.after[0].sharp>2.0,d.n+q+' stepped up: '+JSON.stringify(s.after[0]));}});
ok('XS class, rc-22 baseline (what this change removes): 2.5 standing / 2.0 moving after the step-up',()=>{
 for(const d of XS){const b=session(d,'',true);assert.deepEqual(b.before[0],{sharp:2,moving:1.75});assert.deepEqual(b.after[0],{sharp:2.5,moving:2},d.n);}});
ok('every other class: byte-identical to rc-22 with the switch default, =0 and lag=0',()=>{
 for(const d of OTHERS)for(const q of ['','?lag_nostepup=0','?lag=0']){const s=session(d,q,false),b=session(d,q,true);assert.equal(s.suppressed,false,d.n+q);
  assert.deepEqual(s.before,b.before,d.n+q+' before');assert.deepEqual(s.after,b.after,d.n+q+' after');assert.equal(s.cap,b.cap,d.n+q);assert.equal(s.state,b.state,d.n+q);}
 for(const d of OTHERS.slice(0,3))assert.ok(session(d,'',false).after[0].sharp>2.0,d.n+' still steps up');});
ok('&lag_nostepup=1 forces the hold on any phone (owner test lever); XS default equals =1',()=>{
 const s=session(OTHERS[0],'?lag_nostepup=1',false);assert.equal(s.suppressed,true);assert.equal(s.cap,2.0);
 for(const d of XS)assert.deepEqual(session(d,'?lag_nostepup=1',false).after,session(d,'',false).after);});
ok('defence in depth: stepUpSharp() itself is a no-op on the XS class (a direct call cannot lift the cap); phoneRatioCap honours noStep',()=>{
 const env=page(IPHONE,375,812,3,''),Q=loadQuality(env,false);Q.stepUpSharp();assert.equal(Q.lostPageCap(),2.0);
 assert.equal(Q.phoneRatioCap({crash:0,resumed:false,pinned:false,stepped:true,blocked:false,noStep:true}),2.0);
 assert.equal(Q.phoneRatioCap({crash:0,resumed:false,pinned:false,stepped:true,blocked:false,noStep:false}),Infinity);});
ok('pins: lagSwitches entry, Town beacon before the step, load-beacon keeps px: lines late',()=>{
 const L=fs.readFileSync(path.join(ROOT,'lib/lagSwitches.ts'),'utf8'),T=fs.readFileSync(path.join(ROOT,'components/Town.tsx'),'utf8'),B=fs.readFileSync(path.join(ROOT,'lib/loadBeacon.ts'),'utf8');
 assert.match(L,/\|'nostepup'(;|\|)/);assert.match(L,/nostepup:'1'[,}]/);
 assert.match(T,/&&stepUpAllowed\(\)\)\{clearInterval\(stepTimer\);if\(noStepUpOn\(\)\)\{beacon\('px:nostepup'\);return;\}/);
 assert.match(B,/\^\(warm\|gov\|px\|/,'px: lines are late-kept');});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('xs-nostepup: all ok');
