#!/usr/bin/env node
// Play-lag fixes (Dec 1 2026, comic-look audit HITCHES-DEC1): lib/lagSwitches.ts parsing, lag_res hysteresis (MotionResolution),
// lag_gc's pooled ball-target list (same list as the old build), and that each fix is wired behind its switch. Run: node tests/lag-switches.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const load=(p,req={})=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,URLSearchParams,Math,WeakMap,Map,Set,require:n=>req[n]??{}});return m.exports;};
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};

ok('lagOn: res/free/players/gc/npc/panels/rigoff/rigfar default on (lag_<name>=0 off); compile/npcfar/static/shvis/cull default OFF (lag_<name>=1 on); lag=0 all off',()=>{
 const L=load('lib/lagSwitches.ts');
  for(const n of ['calm','essready','warmtrim','progs','res','free','players','gc','area','gov','px','flyres','seabed','ocean','sharp','shallows','feed','lights','matchidle','stadheat','npc','panels','rigoff','rigfar','grid','audio','gov2','pxmove','hover','roomkeep','noblock','loadwarm','shore','nightwarm','eagergap','texpar','eagerpace','townslice','swimhole','fishactive','chunkwave','tabpx','fishres']){/* fishres ON since Dec 6 2026 (XS class, FLIPS-DEC6.md) *//* tabpx ON since Dec 6 2026 (tablets only, FLIPS-DEC6.md) *//* chunkwave ON since Dec 5 2026 (push 16) *//* Dec 4 2026 push 10: swimhole ON (real iPhone 13 on live push 8) *//* Dec 4 2026 push 10: townslice ON (real iPhone 13 on live push 8) *//* Dec 4 2026 push 10: eagerpace ON (real iPhone 13 on live push 8) *//* Dec 4 2026 push 10: texpar ON (real iPhone 13 on live push 8) *//* Dec 4 2026 push 10: eagergap ON (real iPhone 13 on live push 8) *//* Dec 4 2026 push 10: nightwarm ON (real iPhone 13 on live push 8) *//* Dec 3 2026 push 8: shore ON (real iPhone 13 on live) *//* Dec 3 2026 push 6: noblock + loadwarm ON (13 Pro Max cold runs) *//* lag-pixels Dec 2: px + flyres default on; detail-budget: seabed ocean sharp shallows */assert.equal(L.lagOn(n,''),true);assert.equal(L.lagOn(n,'?lag_'+n+'=0'),false);assert.equal(L.lagOn(n,'?lag=0'),false);assert.equal(L.lagOn(n,'?lag_other=0'),true);}
  for(const n of ['vsync','compile','npcfar','static','shvis','cull','inkfold','feedfps','stadres','warmlist','step','lookkeep','mureturn','warmmiss','fps60','warmpace','calmsplit','stationpre','stadpre','beachpre','dlarea','roomslice','ink','nostepup','fv2','fv3','primeorder','stadium2']){/* rc-lag1: warm dark; detail-budget: inkfold dark */assert.equal(L.lagOn(n,''),false);assert.equal(L.lagOn(n,'?lag_'+n+'=0'),false);assert.equal(L.lagOn(n,'?lag_'+n+'=1'),true);assert.equal(L.lagOn(n,'?lag_'+n+'=1&lag=0'),false);assert.equal(L.lagOn(n,'?lag_other=1'),false);}
  assert.deepEqual([...L.LAG_DEFAULT_OFF],[/* Dec 27 2026 (lane PLAY): new and dark, the scene's own root rests */'rootrest',/* Dec 27 2026 (lane PLAY): new and dark, what houses hide is not drawn while the camera stands still */'behind',/* islandsea: ON since Dec 23 2026 *//* sand: ON since Dec 22 2026 *//* rc-28b Dec 8 2026: welcomeprep DARK until a real iPhone ran it */'welcomeprep',/* welcome-freeze Dec 7 2026 (DARK) */'welcomewarm',/* fishres ON since Dec 6 2026 (FLIPS-DEC6.md) *//* arrive Dec 5 2026 (DARK; travelsplit removed Dec 6) */'stadpre','beachpre',/* load2 + chunkwave ON since Dec 5 2026 */'warmpace','calmsplit',/* essready + warmtrim ON since Dec 26 2026 (calm-start) *//* swimres ON since Dec 5 2026 */'fps60','warmmiss','mureturn','music','rt','vsync','compile','npcfar','static','shvis','cull','inkfold','feedfps','stadres','warmlist','step','lookkeep',/* dl-area Dec 5 2026 (DL-AREA-DEC5.md): dark */'dlarea','ink',/* xs-nostepup Dec 6 2026: dark, ON on the XS class */'nostepup','roomslice','fv2','stationpre','fv3','primeorder',/* stadium-S1 Dec 10 2026 (DARK) */'stadium2',/* CAM-P0 Dec 16 2026 (DARK); LIVE-1 Dec 18 2026: camviews ON for everyone (removed) *//* SMART-S12 Dec 17 2026 (DARK) *//* REL-8 Dec 19: boxcull + weld ON by default */'freeze',/* REL-2 Dec 18 2026: gait (DARK) */'gait',/* LIGHT-2 Dec 20 2026: ON since REL-14 (removed) *//* tabpx ON since Dec 6 2026, tabwater removed (FLIPS-DEC6.md) */]);assert.deepEqual([...L.LAG_DEFAULT_OFF_CLASS_IPHONE],['warm','rt']);
  // Dec 2 (lag field, lib/perf/frameStats.ts): `field` is a measurement switch, default ON; lag_field=0 (or lag=0) sends nothing
  assert.equal(L.lagOn('field',''),true);assert.equal(L.lagOn('field','?lag_field=0'),false);assert.equal(L.lagOn('field','?lag=0'),false);
});

ok('lag_res: immediate drop / 1.5 s settle / 3 s from drop to rise; off = old behaviour; menus and caps immediate',()=>{
 const Q=load('lib/graphics/quality.ts',{'./comicLook':{comicOn:()=>false,urlSearch:()=>''},'../playSession':{crashLevel:()=>0,resumedThisSession:()=>false,stepUpPinned:()=>false}});
 assert.equal(Q.LAG_DROP_MS,0);assert.equal(Q.LAG_SETTLE_MS,1500);assert.equal(Q.LAG_GAP_MS,3000);
 const old=new Q.MotionResolution(2,true,1.75);
 assert.equal(old.update(0,true),1.75,'old: drops at once');assert.equal(old.update(600,false),0);assert.equal(old.update(1200,false),2,'old: sharp after 500 ms still');
 // lag-3: the drop is immediate (a teleport hop / camera cut / first step), as off
 const r=new Q.MotionResolution(2,true,1.75);r.useHysteresis(true);
 assert.equal(r.update(0,true),1.75,'drops at once on the first moving frame');
 // short walks (1 s) with 1 s pauses: stays at the moving ratio (no up / down per walk)
 let t=33,switches=0;for(let k=0;k<10;k++){for(let i=0;i<30;i++,t+=33)if(r.update(t,true))switches++;for(let i=0;i<30;i++,t+=33)if(r.update(t,false))switches++;}
 assert.equal(switches,0,'1 s walks with 1 s pauses: no switch');assert.equal(r.ratio,1.75);
 // stop: sharp only after 1.5 s still and >= 3 s after the drop
 r.update(t,true);t+=33;let up=-1;const stop=t;for(let i=0;i<200;i++,t+=33){if(r.update(t,false)===2&&up<0)up=t-stop;}
 assert(up>=1500&&up<1600,'sharp after 1.5 s still: '+up);
 // teleport hops between short walks (the konbini-approach leg): every hop is a moving frame -> moving ratio within one frame, never sharp
 const h=new Q.MotionResolution(3,true,2.5);h.useHysteresis(true);t=0;let sharpFrames=0;
 for(let k=0;k<8;k++){h.update(t,true);t+=33;for(let i=0;i<20;i++,t+=33){h.update(t,true);if(h.ratio===3)sharpFrames++;}for(let i=0;i<25;i++,t+=33){h.update(t,false);if(h.ratio===3)sharpFrames++;}}
 assert.equal(sharpFrames,0,'teleport hops: never at the sharp ratio');
 // heat: never sharper than the old rule on any frame of a random walk; each rise >= 3 s after the drop before it
 const o2=new Q.MotionResolution(2,true,1.75),r2=new Q.MotionResolution(2,true,1.75);r2.useHysteresis(true);const at=[];t=0;let seed=7;
 for(let i=0;i<4000;i++,t+=33){seed=(seed*16807)%2147483647;const moving=Math.floor(t/((seed%3+1)*600))%2===0;o2.update(t,moving);const v=r2.update(t,moving);if(v)at.push([t,v]);assert(r2.ratio<=o2.ratio,'sharper than off at '+t);}
 for(let i=1;i<at.length;i++)if(at[i][1]===2)assert(at[i][0]-at[i-1][0]>=3000,'rise gap '+(at[i][0]-at[i-1][0]));
 // a menu (sharpNow) is sharp at once; a heat cap applies at once
 const r3=new Q.MotionResolution(2,true,1.75);r3.useHysteresis(true);t=0;for(let i=0;i<60;i++,t+=33)r3.update(t,true);
 assert.equal(r3.ratio,1.75);assert.equal(r3.update(t,false,true),2,'sharpNow');r3.setLimit(1.5);assert.equal(r3.update(t+33,false,true),1.5,'cap');
});

ok('lag_gc: the pooled ball-target list equals the old per-frame build, reuses its array and objects',()=>{
 const B=load('lib/town/ballTargetList.ts');
 const v=(x,y,z)=>({x,y,z});
 const npcs=[{id:'a',position:v(1,0,2)},{id:'b',position:v(3,1,4)}],volley=[{id:'v',position:v(9,0,9)}],coach=[{id:'c',position:v(5,0,5)}];
 const rig=(vis,p)=>({root:{visible:vis,position:p}});
 const fields=[{venue:{id:'f1'},root:{visible:true},rigs:new Map([['p1',rig(true,v(7,0,7))],['p2',rig(false,v(8,0,8))],['p3',rig(true,v(6,0,6))]])},{venue:{id:'f2'},root:{visible:false},rigs:new Map([['q',rig(true,v(1,1,1))]])}];
 const src={npcs,volley,volleyVisible:false,coach,fields};
 const list=B.createBallTargetList();
 const norm=a=>JSON.parse(JSON.stringify(a));
 const a1=list.build(src);assert.deepEqual(norm(a1),norm(B.buildBallTargetsFresh(src)));
 src.volleyVisible=true;npcs[0].position.x=11;fields[0].rigs.get('p2').root.visible=true;
 const a2=list.build(src);assert.equal(a2,a1,'same array');assert.deepEqual(norm(a2),norm(B.buildBallTargetsFresh(src)));
 src.volleyVisible=false;fields[0].root.visible=false;const o=a2[0];
 const a3=list.build(src);assert.equal(a3[0],o,'same objects');assert.deepEqual(norm(a3),norm(B.buildBallTargetsFresh(src)));assert.equal(a3.length,3);
});

ok('wiring: each fix sits behind its switch',()=>{
 const town=read('components/Town.tsx'),field=read('lib/town/fieldRuntime.ts'),npc=read('lib/graphics/islandNpcs.ts');
 assert.match=(s,re)=>assert(re.test(s),'missing '+re);
 assert.match(town,/motionResolution\.useHysteresis\(lagOn\('res'\)\)/);
 assert.match(town,/if\(lagOn\('compile'\)\)\{compileHold=true;/);assert.match(town,/if\(compileHold&&!disposed\)\{if\(!playCompile\)\{playCompile=createPlayCompile\(renderer,scene,camera,beacon,isPoolMaterialObject\)/);assert.match(town,/compileHold=false;setSceneReady\(true\);/);
 assert.match(town,/if\(!lagOn\('free'\)\)\{geoBeacon\(freeGeometryCopies\(scene,held\(\)\)\);return;\}/);
 assert.match(town,/lagGc=lagOn\('gc'\)/);assert.match(town,/lagGc\?ballTargetList\.build\(ballTargetSources\):buildBallTargetsFresh\(ballTargetSources\)/);
 assert.match(field,/const lagPlayers=lagOn\('players'\)/);assert.match(npc,/const lagNpc=lagOn\('npc'\),lagNpcFar=lagOn\('npcfar'\)/);assert.match(npc,/advanceNpcRoutines\(fastRoutine,paused\?0:dt,canTravel,frozen,lagNpc\)/);assert.match(npc,/lagNpcFar&&entry\.distance>LAG_NPC_FAR_M/);
 // Dec 2 (LAG-JS-DEC2): static / shvis / cull in the matrix gate, panels in the HUD
 const gate=read('lib/graphics/hiddenTransformGate.ts'),icon=read('components/Icon.tsx'),cust=read('components/CharacterCustomizer.tsx'),bp=read('components/Backpack.tsx');
 assert.match(gate,/prune=lagOn\('static'\),shvis=lagOn\('shvis'\),cull=lagOn\('cull'\)/);assert.match(gate,/\(prune\|\|shvis\|\|cull\)&&originalScene===T\.Object3D\.prototype\.updateMatrixWorld\?createStaticTransforms/);
 assert.match(gate,/if\(statics\)statics\.walk\(force,originalScene\);else originalScene\.call\(this,force\);/);assert.match(town,/createHiddenTransformGate\(scene,renderer\)/);
 assert.match(icon,/export const Icon = panelsOn\(\) \? memo\(IconSvg\) : IconSvg;/);/* asset-stable2: lib/lagPanels.ts (no lagSwitches import on marketing pages) */
 assert.match(cust,/keepBackpack=lagOn\('panels'\)&&\(backpackKept\|\|view==='backpack'\)/);assert.match(cust,/view==='backpack'\?\(keepBackpack\?null:<Backpack active=/);
 assert.match(bp,/style=\{hidden\?\{display:'none'\}:undefined\}/);assert.match(bp,/if\(wasHidden\.current&&!h\)\{setFilter\('all'\);setAllCards\(false\);setStatus\(''\);setFresh\(new Set\(\)\);setShows/);
 // Dec 2 (LAG-RIGS-DEC2): the Look preview stage is kept between openings (lag_lookkeep); off = built and disposed per opening as before
 const prev=read('components/CharacterPreview.tsx');
 assert.match(prev,/keep=lagOn\('lookkeep'\),warmed=takeWarm\(\),s=warmed\?\?\(keep\?takeKept\(\):null\)\?\?buildStage\(\);/);assert.match(prev,/return\(\)=>\{s\.detach\(\);if\(!keep\|\|!parkKept\(s\)\)s\.dispose\(\);\};/);
 assert.match(prev,/function parkKept\(s:Stage\):boolean\{if\(kept\|\|s\.lost\|\|document\.hidden\)return false;kept=s;keptTimer=setTimeout\(releaseKept,KEEP_MS\);/);assert.match(prev,/const KEEP_MS=5\*60_000;/);
 assert.match(prev,/renderer\.dispose\(\);renderer\.forceContextLoss\(\);canvas\.remove\(\);\}/);
});
ok('lag_warm default (rc-lag2 Dec 2): ON on older iPhones / desktop / Android, OFF on 2024+ class iPhones (pxClass PX_CLASS_SIZES); &lag_warm=1 / =0 force on any device',()=>{
 const IOS='Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1';
 const AND='Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',MAC='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
 const dev=(ua,w,h)=>{const g={navigator:{userAgent:ua},screen:{width:w,height:h}};const m={exports:{}};vm.runInNewContext(ts.transpileModule(read('lib/graphics/pxClass.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,Math,...g});return load('lib/lagSwitches.ts',{'./graphics/pxClass':m.exports});};
 const cases=[['XS 375x812',IOS,375,812,true],['428x926',IOS,428,926,true],['15 Plus 430x932',IOS,430,932,true],['17 Pro Max 440x956',IOS,440,956,false],['landscape 956x440',IOS,956,440,false],['17 402x874',IOS,402,874,false],['Air 420x912',IOS,420,912,false],['desktop',MAC,1440,900,true],['Android',AND,412,915,true],['Android at 440x956',AND,440,956,true]];
 for(const [n,ua,w,h,want] of cases){const L=dev(ua,w,h);assert.equal(L.lagOn('warm',''),want,n);assert.equal(L.lagOn('warm','lag_warm=1'),true,n+' =1');assert.equal(L.lagOn('warm','lag_warm=0'),false,n+' =0');assert.equal(L.lagOn('warm','lag=0'),false,n+' lag=0');
  assert.equal(L.lagOn('px',''),true,n+' other switches untouched');}
 assert.equal(load('lib/graphics/lagPixels.ts',{'./pxClass':load('lib/graphics/pxClass.ts')}).PX_CLASS_SIZES.length,3,'lagPixels re-exports the one table');
});

ok('lag_trainsmooth (TRAIN-SMOOTH-DEC4): ON since Dec 4 2026 (push 12); riding a train never counts as the on-foot rest (Town footRest)',()=>{
 const L=load('lib/lagSwitches.ts');assert.equal(L.lagOn('trainsmooth',''),true);assert.equal(L.lagOn('trainsmooth','?lag_trainsmooth=0'),false);assert.equal(L.lagOn('trainsmooth','?lag_trainsmooth=1'),true);
 const town=read('components/Town.tsx');assert(town.includes("trainSmooth=lagOn('trainsmooth')"));
 assert.match(town,/const footRest=rideRef\.current==='walk'&&!waterIdle&&!\(trainSmooth&&trainRide\.active\)\/\*[^*]*\*\/&&[^;]*\(coarse\?restNear:quietNear\);/);
});
ok('roomtex (Dec 6 2026): XS-class defaults (LAG_DEFAULT_ON_CLASS_XS): on that class only, at its level; =0 / lag=0 restore; a URL value wins; the class = the swimres / fishres class',()=>{
  const X=load('lib/lagSwitches.ts',{'./graphics/pxClass':{xsClassPage:()=>true,strongIphonePage:()=>false}}),O=load('lib/lagSwitches.ts',{'./graphics/pxClass':{xsClassPage:()=>false,strongIphonePage:()=>false}}),D=X.LAG_DEFAULT_ON_CLASS_XS;
  assert.ok(Object.keys(D).length>=1);
  assert.deepEqual(JSON.parse(JSON.stringify(D)),{beachpre:'1',stadpre:'2',nostepup:'1',fv3:'pre2',welcomeprep:'6'},'fv3-pre2 (Dec 8 2026): fv3 at level pre2 on the XS class only; welcome-on (Dec 10 2026): welcomeprep =6');
  for(const [n,lv] of Object.entries(D)){assert.ok(X.LAG_DEFAULT_OFF.includes(n),n+' stays in LAG_DEFAULT_OFF (other classes dark)');
   assert.equal(X.lagOn(n,''),true,n+' on the XS class');assert.equal(X.lagLevel(n,''),lv);assert.equal(X.lagOn(n,'?lag_'+n+'=0'),false);assert.equal(X.lagOn(n,'?lag=0'),false);
   assert.equal(O.lagOn(n,''),false,n+' off elsewhere');assert.equal(O.lagLevel(n,''),null);assert.equal(O.lagOn(n,'?lag_'+n+'=1'),true);
   assert.equal(X.lagLevel(n,'?lag_'+n+'=2'),'2','a URL value wins');}
  const P=load('lib/graphics/pxClass.ts'),SR=read('lib/graphics/swimRes.ts');assert.deepEqual(JSON.parse(JSON.stringify(P.XS_CLASS_SIZES)),[[375,812],[414,896]]);assert.match(SR,/SWIM_RES_CLASS_SIZES:readonly \(readonly \[number,number\]\)\[\]=\[\[375,812\],\[414,896\]\];/,'the same class as fishres');
  const XS='Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)';assert.equal(P.xsClassPage(XS,375,812,3),true);assert.equal(P.xsClassPage(XS,414,896,3),true);assert.equal(P.xsClassPage(XS,414,896,2),false,'XR @2');
  assert.equal(P.xsClassPage(XS,390,844,3),false);assert.equal(P.xsClassPage(XS,440,956,3),false);assert.equal(P.xsClassPage('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',820,1180,2),false,'iPad');assert.equal(P.xsClassPage('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)',375,812,3),false);
  assert.equal(D.beachpre,'1','beachpre ON at =1 (stations only) on the XS class');
  assert.equal(D.stadpre,'2','stadpre ON at =2 on the XS class');assert.deepEqual(Object.keys(D).sort(),['beachpre','fv3','nostepup','stadpre','welcomeprep']);assert.equal(D.nostepup,'1','xs-nostepup: ON on the XS class');assert.equal(D.welcomeprep,'6','welcome-on (Dec 10 2026, shift 17): =6 on the XS class');assert.equal(X.lagLevel('welcomeprep',''),'6');assert.equal(X.lagOn('welcomeprep','?lag_welcomeprep=0'),false,'=0: today\'s welcome on the XS');assert.equal(X.lagLevel('welcomeprep','?lag_welcomeprep=5'),'5');assert.equal(X.lagOn('welcomeprep','?lag_welcomeprep=5'),true);assert.equal(O.lagOn('welcomeprep',''),false,'other classes: today\'s welcome');assert.equal(O.lagLevel('welcomeprep',''),null);assert.equal(X.lagOn('nostepup',''),true);assert.equal(X.lagOn('nostepup','?lag_nostepup=0'),false);assert.equal(X.lagOn('nostepup','?lag=0'),false);assert.equal(O.lagOn('nostepup',''),false);assert.equal(O.lagOn('nostepup','?lag_nostepup=1'),true);
});
if(failed){console.log(failed+' failed');process.exit(1);}{ // night-fixes (Dec 6 2026): LAG_LEVELS: stadpre takes =1 and =2; every other dark switch only =1
  const ts=require('typescript'),fs=require('node:fs'),path=require('node:path');const base=path.resolve(__dirname,'..');
  const code=ts.transpileModule(fs.readFileSync(path.join(base,'lib/lagSwitches.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  const mod={exports:{}};new Function('exports','require','module',code)(mod.exports,m=>m==='./graphics/pxClass'?{strongIphonePage:()=>false}:require(m),mod);const X=mod.exports;
  assert.deepEqual(JSON.parse(JSON.stringify(X.LAG_LEVELS)),{stadpre:['1','2'],beachpre:['1','2'],welcomeprep:['1','2','3','4','5','6','7']});/* y3 Dec 15: =7 = =6 with the full look *//* phone-prep Dec 10: =5 merged light preview *//* welcome3 Dec 8: =4 light preview *//* rc-28b: welcomeprep =1 / =2; welcome2 Dec 8: =3 (paced, after frame 0) *//* roomslice Dec 6: beachpre =1 stations, =2 + pitches */
  assert.equal(X.lagOn('stadpre','?lag_stadpre=2'),true);assert.equal(X.lagOn('stadpre','?lag_stadpre=1'),true);assert.equal(X.lagOn('stadpre','?lag_stadpre=3'),false);assert.equal(X.lagOn('stadpre',''),false);
  assert.equal(X.lagOn('stadpre','?lag_stadpre=2&lag=0'),false);assert.equal(X.lagOn('beachpre','?lag_beachpre=2'),true);assert.equal(X.lagOn('beachpre','?lag_beachpre=3'),false);assert.equal(X.lagOn('roomslice','?lag_roomslice=2'),false);assert.equal(X.lagOn('roomslice','?lag_roomslice=1'),true);assert.equal(X.lagOn('roomslice',''),false);assert.equal(X.lagOn('dlarea','?lag_dlarea=2'),false);
  console.log('ok   LAG_LEVELS: lag_stadpre=2 is on (night-fixes), =2 means nothing for the other dark switches');
}
console.log('lag-switches: ok');
