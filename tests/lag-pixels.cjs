#!/usr/bin/env node
// lag-pixels (Dec 2 2026; lib/graphics/lagPixels.ts, LAG-PIXELS-DEC2.md): lag_px (pixel budget 2.6 MP for the comic step-up on phones /
// tablets, exempt when measured fast at 2.0) and lag_flyres (no step-up clock while flying / riding / fast). Device table, exempt rule,
// `lag_px=0` pins today, the governor's tiers under the cap, the flight rule on a fake clock. Run: node tests/lag-pixels.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const load=(p,req={},g={})=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,URLSearchParams,Math,Map,Set,...g,require:n=>req[n]??{}});return m.exports;};
const J=x=>JSON.parse(JSON.stringify(x));let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const L=load('lib/lagSwitches.ts');
const fresh=(q='')=>{const beacons=[];const P=load('lib/graphics/lagPixels.ts',{'../lagSwitches':{lagOn:n=>L.lagOn(n,q)},'../loadBeacon':{beacon:s=>beacons.push(s)}});return {P,beacons};};
const SLOW=Array(300).fill(18),FAST=Array(300).fill(8);
// name, css w, h, screen ratio; expected cap (null = untouched) with no exemption
const DEVICES=[
 ['iPhone XS',375,812,3,2.90],['iPhone 13',390,844,3,2.80],['iPhone 13 Pro',390,844,3,2.80],['iPhone 15',393,852,3,2.75],
 ['iPhone 15 Plus',430,932,3,2.50],['iPhone 15 Pro Max',430,932,3,2.50],['iPhone 17 Pro Max',440,956,3,2.45],
 ['iPad Air 11"',820,1180,2,null],['Pixel 7',412,915,2.625,null],['small Android',360,800,3,null],
];
ok('device table: cap so drawn MP <= 2.6, never under 2.0, untouched when the top fits',()=>{
 const rows=[];
 for(const [name,w,h,dpr,want] of DEVICES){const {P,beacons}=fresh();const top=Math.min(dpr,3),c=P.pxDecide({cssW:w,cssH:h,dpr,work:SLOW});
  const after=c===Infinity?top:c;rows.push(`${name.padEnd(18)} ${top.toFixed(2)} ${P.pxMp(w,h,top).toFixed(2)} MP -> ${after.toFixed(2)} ${P.pxMp(w,h,after).toFixed(2)} MP`);
  if(want===null){assert.equal(c,Infinity,name);assert.equal(beacons.length,0,name+': no beacon');}
  else{assert.equal(c,want,name);assert(P.pxMp(w,h,c)<=2.6,name+' within budget');assert(c>=2,name+' >= 2.0');assert.deepEqual(beacons,[`px:cap ${want.toFixed(2)} ${P.pxMp(w,h,want).toFixed(2)}`],name+' beacon');}
 }
 console.log('     '+rows.join('\n     '));
});
ok('cap is decided once (beacon once), never raises, never below 2.0 even on a huge screen',()=>{
 const {P,beacons}=fresh();assert.equal(P.pxDecide({cssW:430,cssH:932,dpr:3,work:SLOW}),2.5);assert.equal(P.pxDecide({cssW:100,cssH:100,dpr:3}),2.5);assert.equal(beacons.length,1);
 assert.equal(P.pxCapFor(1366,1024,3),2,'huge 3x screen: floor 2.0');assert.equal(P.pxCapFor(1024,1366,2),Infinity,'2x iPad Pro: 2.0 is the top, untouched');
 assert.deepEqual(J(P.pxClamp({sharp:2,moving:1.75},2.5)),{sharp:2,moving:1.75},'never raises');
});
ok('exempt (lag_pxmove=0: the live rule, all frames): measured median frame work <= 12 ms over >= 150 frames keeps 3.0; slow / too few samples are capped',()=>{
 {const {P,beacons}=fresh('?lag_pxmove=0');assert.equal(P.pxDecide({cssW:440,cssH:956,dpr:3,work:FAST}),Infinity,'17 Pro Max measured fast: 3.0');assert.deepEqual(beacons,['px:fast 8.0 ms 300'],'rc-lag1: an exempt phone beacons its median work');}
 assert.equal(fresh('?lag_pxmove=0').P.pxDecide({cssW:430,cssH:932,dpr:3,work:Array(300).fill(12)}),Infinity,'12 ms exactly: exempt');
 assert.equal(fresh('?lag_pxmove=0').P.pxDecide({cssW:430,cssH:932,dpr:3,work:Array(300).fill(12.5)}),2.5,'12.5 ms: capped');
 assert.equal(fresh('?lag_pxmove=0').P.pxDecide({cssW:430,cssH:932,dpr:3,work:Array(100).fill(5)}),2.5,'only 100 samples: capped');
 const mix=[...Array(160).fill(6),...Array(140).fill(40)];assert.equal(fresh('?lag_pxmove=0').P.pxDecide({cssW:430,cssH:932,dpr:3,work:mix}),Infinity,'median, not mean');
 const {P}=fresh('?lag_pxmove=0');for(let i=0;i<700;i++)P.pxSample(i<100?50:7);P.pxDecide({cssW:430,cssH:932,dpr:3});assert.equal(P.pxCapNow(),Infinity,'keeps the last 600 samples');
 P.pxSample(99);// after the decision: ignored
});
ok('lag_px=0 / lag=0 pins today (no cap, no beacon); default on',()=>{
 assert.equal(L.lagOn('px',''),true);assert.equal(L.lagOn('px','?lag_px=0'),false);assert.equal(L.lagOn('flyres',''),true);assert.equal(L.lagOn('flyres','?lag_flyres=0'),false);
 for(const q of ['?lag_px=0','?lag=0']){const {P,beacons}=fresh(q);assert.equal(P.pxDecide({cssW:430,cssH:932,dpr:3,work:SLOW}),Infinity);assert.equal(beacons.length,0);}
});
ok('ladder (quality.ts comicPhoneLadder) with the governor tiers: capped after the step-up only; tiers below the cap unchanged',()=>{
 const mk=(q,w,h)=>{const {P}=fresh(q);const Q=load('lib/graphics/quality.ts',{'./comicLook':{comicOn:()=>true,urlSearch:()=>''},'../playSession':{graphicsCrashLevel:()=>0,resumedThisSession:()=>false,stepUpPinned:()=>false},'./lagPixels':P});
  const before=[0,1,2,3,4].map(t=>Q.comicPhoneLadder(t,3));P.pxDecide({cssW:w,cssH:h,dpr:3,work:SLOW});Q.stepUpSharp();return {before,after:[0,1,2,3,4].map(t=>Q.comicPhoneLadder(t,3))};};
 const off=mk('?lag_px=0',430,932),on=mk('',430,932);
 assert.deepEqual(off.before.map(r=>r.sharp),[2,2,2,1.5,1.25],'start cap 2.0 either way');assert.deepEqual(J(on.before),J(off.before));
 assert.deepEqual(off.after.map(r=>[r.sharp,r.moving]),[[3,2.5],[2.5,2],[2,1.75],[1.5,1.25],[1.25,1.25]],'today after the step-up');
 assert.deepEqual(on.after.map(r=>[r.sharp,r.moving]),[[2.5,2.5],[2.5,2],[2,1.75],[1.5,1.25],[1.25,1.25]],'15 Plus: tier 0 capped at 2.5; governor tiers 1-4 as today');
 for(let i=0;i<5;i++){assert(on.after[i].sharp<=off.after[i].sharp&&on.after[i].moving<=off.after[i].moving,'never raises tier '+i);}
 const p15=mk('',393,852).after;assert.deepEqual([p15[0].sharp,p15[0].moving],[2.75,2.5],'15: 2.75 still, 2.5 moving (today\'s moving rule)');
 const pix=mk('',412,915);// a Pixel-sized screen at a 3x ratio (not the real 2.625): 412x915x9 = 3.39 MP -> capped 2.6
 assert.equal(pix.after[0].sharp,2.6);
});
ok('lag_flyres: the clock holds while flying / riding / fast; step-up waits for 2 s calm; off = today (40 s mid-flight)',()=>{
 const {P}=fresh();assert.equal(P.stepBusy('fly',0),true);assert.equal(P.stepBusy('ride',3),true);assert.equal(P.stepBusy('walk',6),false,'on-foot sprint is calm');assert.equal(P.stepBusy('walk',9),true);assert.equal(P.stepBusy('swim',1),false);
 // fake 1 s ticks: 10 s walk, then fly the rest; never settled (bobbing camera)
 const sim=(on,plan)=>{const c={play:0,calm:0};for(let s=1;s<=plan.length;s++){P.stepClockTick(c,1000,plan[s-1].busy,on);if(P.stepUpDue(c,plan[s-1].settled,on,20000))return s;}return -1;};
 const flyAfter10=Array.from({length:300},(_,i)=>({busy:i>=10,settled:false}));
 assert.equal(sim(false,flyAfter10),40,'off: steps up at 40 s mid-flight (today)');assert.equal(sim(true,flyAfter10),-1,'on: no step-up while flying');
 const land=Array.from({length:300},(_,i)=>({busy:i>=10&&i<100,settled:i>=103}));
 assert.equal(sim(true,land),110,'on: 10 s walked, flies 90 s (clock held), lands: steps up when 20 s of play are reached (calm 10 s, settled)');
 const walkNoSettle=Array.from({length:300},(_,i)=>({busy:i%10<3,settled:false}));// 3 s ride bursts every 10 s
 const r=sim(true,walkNoSettle);assert(r>0,'never-still walker still steps up');{const c={play:0,calm:0};for(let s=1;s<=r;s++)P.stepClockTick(c,1000,walkNoSettle[s-1].busy,true);assert(c.play>=40000&&c.calm>=2000,'after 2x wait of play and 2 s calm');}
 const still=Array.from({length:60},()=>({busy:false,settled:true}));assert.equal(sim(true,still),20,'standing: 20 s as today');assert.equal(sim(false,still),20);
 const ride1=Array.from({length:60},(_,i)=>({busy:i===19,settled:true}));assert.equal(sim(true,ride1),22,'a ride at 19 s: step-up at 22 s (2 s calm)');
});
ok('wiring: Town ticks the clock with recAct + velocity behind lag_flyres; stepUpSharp decides the cap; islandHeat samples work',()=>{
 const town=read('components/Town.tsx'),q=read('lib/graphics/quality.ts'),h=read('lib/graphics/islandHeat.ts');
 assert(/stepClockTick\(stepClock,Math\.min\(dt,2000\),stepBusyHover\(hoverClock,recAct,Math\.hypot\(velocity\.x,velocity\.z\),/.test(town));assert(/flyRes=lagOn\('flyres'\)/.test(town));assert(/stepUpDue\(stepClock,motionResolution\.settled\(t\),flyRes,STEP_UP_AFTER_MS\)/.test(town));
 assert(/steppedUp = true; if \(typeof pxDecide === 'function'\) pxDecide\(\)/.test(q));assert(/pxClamp\(rung\)/.test(q));assert(/pxSample\(work\)/.test(h));
});
console.log(failed?`lag-pixels: ${failed} FAILED`:'lag-pixels: ok');process.exit(failed?1:0);
// rc-lag1: px:cap / px:fast are written at the step-up (after the beacon's 30 s marks): the beacon must keep and pin them like warm: / gov:
{const b=require('fs').readFileSync(require('path').join(__dirname,'../lib/loadBeacon.ts'),'utf8');require('assert').match(b,/const late=\/\^\(warm\|gov\|px\):\//);require('assert').match(b,/'warm:','gov:','px:'\]/);}
