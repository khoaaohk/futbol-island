#!/usr/bin/env node
// lag_tabpx / lag_tabwater (Dec 6 2026, lib/graphics/tabPx.ts, _recovery-nov20/TABPX-DEC6.md): the tablet pixel budget maths (megapixels ->
// ratio, both orientations, clamps, heat tiers), which devices are tablets, the URL switches, and that phones / desktops get the
// same ratios with and without the switches. Run: node tests/tabpx.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const load=(p,req={})=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,URLSearchParams,Math,Number,Infinity,Map,Set,WeakMap,require:n=>req[n]??{}});return m.exports;};
let failed=0;const ok=(name,fn)=>{try{const r=fn();console.log('ok   '+name+(r?'  ('+r+')':''));}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};

const L=load('lib/lagSwitches.ts'),D=load('lib/analytics/deviceFamily.ts');
const P=load('lib/graphics/tabPx.ts',{'../lagSwitches':L,'../analytics/deviceFamily':D});
const Q=load('lib/graphics/quality.ts',{'./comicLook':{comicOn:()=>true,urlSearch:()=>''},'../playSession':{graphicsCrashLevel:()=>0,resumedThisSession:()=>false,stepUpPinned:()=>false},'./tabPx':P});
const IPAD_MAC='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Safari/605.1.15';
const IPAD_UA='Mozilla/5.0 (iPad; CPU OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1';
const IPHONE='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const AND_TAB='Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const AND_PHONE='Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
const WIN='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

ok('budget maths: MP -> ratio from the viewport, both orientations, floored to 1/16, clamped 1.0-2.0',()=>{
 const rows=[];
 // [name, cssW, cssH, land ratio, water ratio]
 for(const [n,w,h,land,water] of [
  ['iPad A16 11" landscape',1180,730,1.25,1],['iPad A16 portrait (full screen)',820,1180,1.125,1],['iPad A16 portrait (Safari bars)',820,1106,1.1875,1],
  ['iPad Air/Pro 11" landscape',1210,834,1.125,1],['iPad Air/Pro 11" portrait',834,1210,1.125,1],
  ['iPad Pro 13" landscape',1376,1032,1,1],['iPad Pro 13" portrait',1032,1376,1,1],
  ['iPad mini landscape',1133,744,1.25,1],['iPad mini portrait',744,1133,1.25,1],
  ['Android tablet 1280x800',1280,800,1.125,1],['Android tablet 800x1280',800,1280,1.125,1],
  ['small window (split view)',507,730,1.875,1.5],['tiny (clamp at 2.0)',300,400,2,2],['huge (clamp at 1.0)',2560,1600,1,1]]){
  const a=P.tabRatio(P.TABPX_LAND_MP,w,h),b=P.tabRatio(P.TABPX_WATER_MP,w,h);
  assert.equal(a,land,n+' land');assert.equal(b,water,n+' water');assert.ok(a>=1&&a<=2&&b>=1&&b<=2);
  if(a>1)assert.ok(P.tabMp(w,h,a)<=P.TABPX_LAND_MP+.005,n+' land MP within budget');
  rows.push(`${n} ${a}/${b} ${P.tabMp(w,h,a)}MP`);}
 assert.equal(P.tabRatio(1.35,1180,730),P.tabRatio(1.35,730,1180),'same area = same ratio in either orientation');
 return rows.slice(0,3).join('; ');});

ok('heat tiers step DOWN from the budget (x1, x1, x.9, x.8, x.7; floor 1.0)',()=>{
 assert.equal([0,1,2,3,4].map(t=>P.tabRatio(1.35,1180,730,t)).join(),'1.25,1.25,1.125,1,1');
 assert.equal([0,1,2,3,4].map(t=>P.tabRatio(1.35,600,800,t)).join(),'1.625,1.625,1.4375,1.25,1.125');
 for(let t=0;t<5;t++)assert.ok(P.tabRatio(1.35,1180,730,t)>=P.tabRatio(1.35,1180,730,t+1>4?4:t+1));});

ok('tablet = coarse + iPad / iPadOS-as-Mac-with-touch / Android with short side >= 600; never phones or desktops',()=>{
 const T=(ua,w,h,coarse=true,maxTouch=5)=>P.isTablet({ua,coarse,w,h,maxTouch});
 assert.equal(T(IPAD_MAC,820,1180),true);assert.equal(T(IPAD_UA,1032,1376),true);assert.equal(T(IPAD_UA,744,1133),true);assert.equal(T(AND_TAB,800,1280),true);
 assert.equal(T(IPAD_MAC,1512,982,false,0),false,'MacBook: fine pointer, no touch');assert.equal(T(IPAD_MAC,1512,982,true,0),false,'Mac with no touch points');
 assert.equal(T(WIN,1920,1080,false,0),false);assert.equal(T(WIN,1280,800,true,10),false,'Windows touch laptop: not an iPad / Android UA');
 for(const [w,h] of [[375,812],[390,844],[430,932],[440,956],[402,874]])assert.equal(T(IPHONE,w,h),false,'iPhone '+w);
 assert.equal(T(AND_PHONE,412,915),false);assert.equal(T(AND_TAB,412,915),false,'short side < 600');assert.equal(T(AND_TAB,800,1280,false),false,'not coarse');});

ok('switches: tabpx ON by default on tablets (Dec 6 2026); lag_tabpx=0 off; lag_tabwater=1 alone = land budget + still water; MP overrides; lag=0 off',()=>{
 const d={ua:IPAD_MAC,coarse:true,w:820,h:1180,maxTouch:5},C=q=>JSON.stringify(P.tabPxConfig(d,q));
 assert.equal(C(''),JSON.stringify({land:1.35,water:.86,still:false}),'ON by default (FLIPS-DEC6.md)');assert.equal(C('?lag_tabpx=0'),'null','the escape hatch: today');
 assert.equal(C('?tabpx_land=2'),JSON.stringify({land:2,water:.86,still:false}),'an MP override works with the default');assert.equal(C('?lag_tabpx=0&tabpx_land=2'),'null');
 assert.ok(!L.LAG_DEFAULT_OFF.includes('tabpx'));
 assert.equal(C('?lag_tabpx=1'),JSON.stringify({land:1.35,water:.86,still:false}));
 assert.equal(C('?lag_tabwater=1'),JSON.stringify({land:1.35,water:.86,still:true}));
 assert.equal(C('?lag_tabpx=1&tabpx_land=1.94&tabpx_water=1.09'),JSON.stringify({land:1.94,water:1.09,still:false}));
 assert.equal(C('?lag_tabpx=1&tabpx_land=9&tabpx_water=-1'),JSON.stringify({land:1.35,water:.86,still:false}),'out of range ignored');
 assert.equal(C('?lag_tabpx=1&lag=0'),'null');
 assert.equal(JSON.stringify(P.tabPxConfig({ua:IPHONE,coarse:true,w:390,h:844,maxTouch:5},'?lag_tabpx=1&lag_tabwater=1')),'null');});

ok('the ladder on the iPad: 2.0 / 1.75 today -> 1.25 / 1.25 with the budget; water cap 1.0; tabwater keeps 1.25 in the water; beacon',()=>{
 P.tabPxResetForTest(null);const today=[0,1,2,3,4].map(t=>JSON.stringify(Q.comicPhoneLadder(t,2)));
 assert.equal(today[0],JSON.stringify({sharp:2,moving:1.75}));
 P.tabPxResetForTest({land:1.35,water:.86,still:false},1180,730);
 assert.equal([0,1,2,3,4].map(t=>{const r=Q.comicPhoneLadder(t,2);return r.sharp+'/'+r.moving;}).join(' '),'1.25/1.25 1.25/1.25 1.125/1.125 1/1 1/1');
 assert.equal(P.tabWaterCap(0),1);assert.equal(P.tabLandCap(0),1.25);assert.equal(P.tabPxBeacon(2),'tabpx:1.25 1 1.35 1180x730');
 P.tabPxResetForTest({land:1.35,water:.86,still:true},820,1180);assert.equal(P.tabWaterCap(0),Infinity);assert.equal(P.tabStillWater(),true);assert.equal(P.tabPxBeacon(2),'tabpx:1.125 1.125 1.22 820x1180 still');
 // a tablet at dpr 1.5 (Android): never above today's
 P.tabPxResetForTest({land:1.35,water:.86,still:false},600,960);const r=Q.comicPhoneLadder(0,1.5);assert.equal(r.sharp,1.5);assert.ok(r.moving<=1.5);
 P.tabPxResetForTest(null);});

ok('phones (375x812, 390x844, 430x932, 440x956 @3) and desktops: identical ratios with and without the switches',()=>{
 const phones=[[375,812],[390,844],[430,932],[440,956]];for(const q of ['','?lag_tabpx=1&lag_tabwater=1&tabpx_land=0.5&tabpx_water=0.3']){/* '' = the default (tabpx ON since Dec 6 2026) */
 for(const [w,h] of phones)for(const [cw,ch] of [[w,h],[h,w]]){
  const cfg=P.tabPxConfig({ua:IPHONE,coarse:true,w,h,maxTouch:5},q);assert.equal(cfg,null);
  P.tabPxResetForTest(null);const off=[0,1,2,3,4].map(t=>JSON.stringify(Q.comicPhoneLadder(t,3)));
  P.tabPxResetForTest(cfg,cw,ch);const on=[0,1,2,3,4].map(t=>JSON.stringify(Q.comicPhoneLadder(t,3)));
  assert.equal(on.join(),off.join(),`${cw}x${ch}`);assert.equal(P.tabLandCap(0),Infinity);assert.equal(P.tabWaterCap(0),Infinity);assert.equal(P.tabStillWater(),false);assert.equal(P.tabPxBeacon(3),'');}
 for(const [ua,w,h,coarse,mt] of [[WIN,1920,1080,false,0],[IPAD_MAC,1512,982,false,0],[AND_PHONE,412,915,true,5]])assert.equal(P.tabPxConfig({ua,coarse,w,h,maxTouch:mt},q),null);
 }
 P.tabPxResetForTest(null);});

if(failed){console.log(`\n${failed} FAILED`);process.exit(1);}console.log('\ntabpx: all passed');
