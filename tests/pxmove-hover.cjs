#!/usr/bin/env node
// pace-real (Dec 2 2026; lib/graphics/lagPixels.ts; _recovery-nov20/PACE-REAL-DEC2.md): lag_pxmove (the strong-phone exemption samples MOVING
// frames only, threshold 11 ms, >= 150 of them; too few at the step-up -> provisional cap, lifted one way once proven fast) and lag_hover
// (the arrival hover counts as calm for the step-up clock after 2 s; real flight still blocks). Run: node tests/pxmove-hover.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const load=(p,req={})=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,URLSearchParams,Math,Map,Set,require:n=>req[n]??{}});return m.exports;};
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const L=load('lib/lagSwitches.ts');
const fresh=(q='')=>{const beacons=[];const P=load('lib/graphics/lagPixels.ts',{'../lagSwitches':{lagOn:n=>L.lagOn(n,q)},'../loadBeacon':{beacon:s=>beacons.push(s)}});return {P,beacons};};
const S17={cssW:440,cssH:956,dpr:3};
/** The real 17 Pro Max start period: mostly standing (18-19 ms), some walking (9 ms). */
const play17=(P,stand,walk)=>{for(let i=0;i<stand;i++){P.pxMoving(false);P.pxSample(18.5);}for(let i=0;i<walk;i++){P.pxMoving(true);P.pxSample(9);}};
ok('switches: pxmove + hover default on; &lag_pxmove=0 / &lag_hover=0 off',()=>{for(const n of ['pxmove','hover','vsync','gov2']){assert.equal(L.lagOn(n,''),true);assert.equal(L.lagOn(n,'?lag_'+n+'=0'),false);}});
ok('live rule (lag_pxmove=0) on the 17\'s mostly-standing start: capped 2.45 (what the phone did tonight)',()=>{
 const {P,beacons}=fresh('?lag_pxmove=0');play17(P,250,100);assert.equal(P.pxDecide(S17),2.45);assert.match(beacons[0],/^px:cap 2\.45/);
});
ok('lag_pxmove: the same start, standing frames ignored: 150+ moving frames at 9 ms -> exempt, `px:fast 9.0 move`',()=>{
 const {P,beacons}=fresh();play17(P,250,200);assert.equal(P.pxDecide(S17),Infinity);assert.deepEqual(beacons,['px:fast 9.0 move']);assert.equal(P.pxProvisional(),false);
});
ok('lag_pxmove: threshold 11 ms on moving frames (11 exempt, 11.5 capped for good)',()=>{
 {const {P}=fresh();for(let i=0;i<200;i++){P.pxMoving(true);P.pxSample(11);}assert.equal(P.pxDecide(S17),Infinity);}
 {const {P,beacons}=fresh();for(let i=0;i<200;i++){P.pxMoving(true);P.pxSample(11.5);}assert.equal(P.pxDecide(S17),2.45);assert.equal(P.pxProvisional(),false);assert.equal(beacons[0],'px:cap 2.45 2.52');
  for(let i=0;i<400;i++){P.pxMoving(true);P.pxSample(5);}assert.equal(P.pxCapNow(),2.45,'decided with enough samples: never re-judged');}
});
ok('lag_pxmove: too few moving frames at the step-up -> provisional cap (`wait`), LIFTED once 150 fast moving frames exist; one way, no flapping',()=>{
 const {P,beacons}=fresh();play17(P,300,40);assert.equal(P.pxDecide(S17),2.45);assert.equal(P.pxProvisional(),true);assert.equal(beacons[0],'px:cap 2.45 2.52 wait');
 for(let i=0;i<300;i++){P.pxMoving(false);P.pxSample(19);}assert.equal(P.pxCapNow(),2.45,'standing frames still ignored');
 const l0=P.pxLifted();for(let i=0;i<110;i++){P.pxMoving(true);P.pxSample(10);}assert.equal(P.pxCapNow(),Infinity);assert.equal(P.pxLifted(),l0+1);assert.equal(beacons[1],'px:fast 10.0 move');
 for(let i=0;i<600;i++){P.pxMoving(true);P.pxSample(30);}assert.equal(P.pxCapNow(),Infinity,'never back to capped');assert.equal(P.pxLifted(),l0+1);assert.equal(beacons.length,2);
});
ok('lag_pxmove: a slow phone (moving 16 ms) stays provisionally capped, never lifted',()=>{
 const {P}=fresh();assert.equal(P.pxDecide(S17),2.45);for(let i=0;i<600;i++){P.pxMoving(true);P.pxSample(16);}assert.equal(P.pxCapNow(),2.45);assert.equal(P.pxLifted(),0);
});
ok('lag_hover: hovering (fly, < 2.5 m/s by velocity AND travel) is busy for the first 2 s, calm after; real flight blocks; off = today',()=>{
 const {P}=fresh();const h={ms:0};
 assert.equal(P.stepBusyHover(h,'fly',0,0,1000,true),true);assert.equal(P.stepBusyHover(h,'fly',0,0,1000,true),false);assert.equal(P.stepBusyHover(h,'fly',.5,1,1000,true),false);
 assert.equal(P.stepBusyHover(h,'fly',0,12,1000,true),true,'travelling (position) = real flight');assert.equal(h.ms,0);
 assert.equal(P.stepBusyHover(h,'fly',8,0,1000,true),true);assert.equal(P.stepBusyHover(h,'ride',0,0,1000,true),true,'rides still block');
 assert.equal(P.stepBusyHover(h,'walk',3,3,1000,true),false);assert.equal(P.stepBusyHover({ms:9e9},'fly',0,0,1000,false),true,'off: flying always busy');
});
ok('lag_hover: the 17\'s 62 s arrival hover now steps up (clock: play + 2 s calm after the 2 s hover); flying at once still never does',()=>{
 const run=(on,travel)=>{const {P}=fresh();const c={play:0,calm:0},h={ms:0};let at=-1;for(let s=1;s<=62;s++){P.stepClockTick(c,1000,P.stepBusyHover(h,'fly',0,travel,1000,on),true);if(at<0&&P.stepUpDue(c,true,true,12000))at=s;}return at;};
 const at=run(true,0);assert.ok(at>0&&at<=20,String(at));assert.equal(run(false,0),-1,'lag_hover=0: never (tonight)');assert.equal(run(true,15),-1,'real flight: never');
});
ok('wiring: Town feeds pxMoving per island frame (travel from the position, rides count), lifts re-apply the ladder once, hover clock in the step timer; islandHeat feeds gov2 a miss flag',()=>{
 const town=read('components/Town.tsx'),heat=read('lib/graphics/islandHeat.ts');
 assert.match(town,/pxMoving\(active&&\(recAct==='ride'\|\|tr>1\)\)/);assert.match(town,/if\(pxLifted\(\)!==pxLiftSeen\)\{pxLiftSeen=pxLifted\(\);motionResolution\.setTier\(effectiveTier\(\)\);\}/);
 assert.match(town,/hoverOn=lagOn\('hover'\)/);assert.match(town,/stepBusyHover\(hoverClock,recAct,/);
 assert.match(heat,/gov2:govOn&&lagOn\('gov2'\)/);assert.match(heat,/interval>=slotMs\+/);
});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('pxmove-hover ok');
