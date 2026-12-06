#!/usr/bin/env node
// game-smalls (Dec 4 2026, _recovery-nov20/GAME-SMALLS-DEC4.md). Run: node tests/game-smalls.cjs
//  1 lag_fishactive (default ON): the rod out (fishing.live) is never the on-foot rest and keeps the moving ratio; =0 = today's rules
//  2 the card offer waits after a room closes: blocked in the room-exit render, open after ROOM_SETTLE_FRAMES island frames + ROOM_SETTLE_MS
//  3 lag_swimres (ON at 1.5 since Dec 5 2026): older @3 iPhones (375x812 / 414x896) cap the ratio in the water; other classes untouched
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const load=(p,req={})=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,URLSearchParams,Math,Number,Map,Set,require:n=>req[n]??{}});return m.exports;};
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const town=read('components/Town.tsx'),L=load('lib/lagSwitches.ts');

ok('1 lag_fishactive: default ON, =0 / lag=0 off; wired into footRest + the moving ratio',()=>{
 assert.equal(L.lagOn('fishactive',''),true);assert.equal(L.lagOn('fishactive','?lag_fishactive=0'),false);assert.equal(L.lagOn('fishactive','?lag=0'),false);
 assert.ok(!L.LAG_DEFAULT_OFF.includes('fishactive'));
 assert.ok(town.includes("fishActive=lagOn('fishactive')"));
 assert.match(town,/motionResolution\.update\(now,viewMoved\|\|[^;]*\|\|fishActive&&fishing\.live\/\*/);
 assert.match(read('lib/town/fishing/fishingWorld.ts'),/get live\(\)\{return fishing;\}/);
});
ok('1 the rest predicate (Town footRest, evaluated): rod out -> no rest with the switch; =0 -> today (only the arrived camera blocks it)',()=>{
 const line=town.match(/const footRest=([^;]*);/);assert.ok(line,'footRest line');
 const pred=new Function('c','with(c){return ('+line[1]+');}');
 const base=(o)=>({rideRef:{current:'walk'},waterIdle:false,trainSmooth:false,trainRide:{active:false},paused:false,pendingRide:{current:null},rooftop:{state:{air:false,falling:false}},
  walkBall:{state:{mode:'attached'}},jetActions:{state:{phase:'idle'}},zipline:{active:false},jobMoves:{busy:false,kicking:false},summitFun:{kickPhase:'idle'},practice:{busy:false},
  heat:{focused:false},coarse:true,restNear:true,quietNear:true,fishActive:true,fishing:{live:false,focused:false},...o});
 assert.equal(pred(base({})),true,'standing, no rod: rest as today');
 assert.equal(pred(base({fishing:{live:true,focused:false}})),false,'rod out (cast, camera still easing in): no rest');
 assert.equal(pred(base({fishing:{live:true,focused:true}})),false,'rod out, camera arrived: no rest');
 assert.equal(pred(base({fishActive:false,fishing:{live:true,focused:false}})),true,'=0: the old rule rests until the camera arrives');
 assert.equal(pred(base({fishActive:false,fishing:{live:true,focused:true}})),false,'=0: the arrived camera still blocks it (unchanged)');
});

const R=load('lib/town/roomExitSettle.ts',{react:{useEffect(){},useState(v){return [v,()=>{}];}}});
ok('2 room exit: the offer waits for island frames AND 800 ms; 5 s safety net',()=>{
 assert.equal(R.ROOM_SETTLE_MS,800);assert.equal(R.ROOM_SETTLE_FRAMES,3);
 assert.equal(R.roomSettleDone(0,0),false,'the room-exit render');
 assert.equal(R.roomSettleDone(900,0),false,'time alone is not enough');
 assert.equal(R.roomSettleDone(900,2),false);assert.equal(R.roomSettleDone(500,20),false,'frames alone are not enough');
 assert.equal(R.roomSettleDone(800,3),true);assert.equal(R.roomSettleDone(5000,0),true,'never held forever');
});
ok('2 room exit: the hook reports settling IN the room-exit render (child effects in that commit see blocked)',()=>{
 // a tiny useState stand-in that keeps state across "renders" like React does for one component
 let st=[],i=0;const react={useState(v){const k=i++;if(!(k in st))st[k]=v;return [st[k],n=>{st[k]=n;}];},useEffect(){}};
 const H=load('lib/town/roomExitSettle.ts',{react}),render=open=>{i=0;return H.useRoomExitSettle(open,()=>0);};
 assert.equal(render(true),false,'inside the room');assert.equal(render(true),false);
 assert.equal(render(false),true,'the Exit render: blocked');assert.equal(render(false),true,'still settling until the effect clears it');
 const host=town.match(/<CardOfferHost blocked=\{([^}]*)\}/);assert.ok(host&&/^roomSettling/.test(host[1]),'CardOfferHost blocked starts with roomSettling');
 assert.match(town,/useRoomExitSettle\(arcadeOpen\|\|museumOpen\|\|shopOpen\|\|!!konbiniDoor,islandFrames\)/);
 assert.match(town,/islandFramesRef\.current=\(\)=>renderStats\.rendered/);
 const card=read('components/CardOffer.tsx');assert.ok(!/Choose later/i.test(card.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,'').replace(/no "Choose later"/gi,'')),'still no "choose later"');
});

const S=load('lib/graphics/swimRes.ts',{'../lagSwitches':L});
ok('3 lag_swimres: class + state -> ratio table; other classes untouched; ON at 1.5 by default; swimming / diving only',()=>{
 const cls=(w,h,dpr=3,iphone=true)=>S.swimResClass({iphone,w,h,dpr});
 assert.equal(cls(375,812),true,'X / XS / 11 Pro / 12 mini');assert.equal(cls(812,375),true,'landscape');assert.equal(cls(414,896),true,'XS Max / 11 Pro Max');
 for(const [w,h] of [[390,844],[393,852],[428,926],[430,932],[402,874],[440,956],[375,667]])assert.equal(cls(w,h),false,w+'x'+h);
 assert.equal(cls(414,896,2),false,'XR / 11 (@2)');assert.equal(cls(375,812,3,false),false,'not an iPhone');
 assert.equal(S.swimResTarget(''),1.5,'ON at 1.5 (Dec 5 2026)');assert.equal(S.swimResTarget('?lag_swimres=1'),1.5);assert.equal(S.swimResTarget('?lag_swimres=1.75'),1.75,'the milder cap');assert.equal(S.swimResTarget('?lag_swimres=1.5'),1.5);
 assert.equal(S.swimResTarget('?lag_swimres=0'),null);assert.equal(S.swimResTarget('?lag_swimres=1&lag=0'),null);assert.equal(S.swimResTarget('?lag_swimres=2.5'),1.5,'out of range: the default');
 assert.ok(!L.LAG_DEFAULT_OFF.includes('swimres'));assert.equal(S.SWIM_RES_DEFAULT,1.5);
 /* Dec 5 2026: the cap follows swimming / diving only: wading at the waterline (phase wade) and land are not water for the cap */
 for(const p of ['swim','under','surface'])assert.equal(S.swimResWater(p),true,p);for(const p of ['land','wade'])assert.equal(S.swimResWater(p),false,p);
 {const r=new S.SwimRes(1.5,0),A=S.SWIM_RES_AFTER_LOAD_MS;r.cap(A,S.swimResWater('swim'));assert.equal(r.cap(A+300,S.swimResWater('swim')),1.5);r.cap(A+400,S.swimResWater('wade'));assert.equal(r.cap(A+700,S.swimResWater('wade')),Infinity,'wading back onto the beach: no cap');for(let t=A+800;t<A+5000;t+=100)assert.equal(r.cap(t,S.swimResWater('wade')),Infinity,'standing in the shallows: no cap');}
 const t0=1000,r=new S.SwimRes(1.75,t0),A=S.SWIM_RES_AFTER_LOAD_MS;
 assert.equal(r.cap(t0+100,true),Infinity,'never in the first seconds after load');
 assert.equal(r.cap(t0+A,true),Infinity,'enters: waits the hold');assert.equal(r.want,1.75,'lag_rt prepares the water set during the hold');
 assert.equal(r.cap(t0+A+299,true),Infinity);assert.equal(r.cap(t0+A+300,true),1.75,'in the water: 1.75 (one switch)');
 assert.equal(r.cap(t0+A+400,false),1.75,'a hop out does not flap');assert.equal(r.want,Infinity,'leaving: the normal sets come back first');
 assert.equal(r.cap(t0+A+500,true),1.75);assert.equal(r.cap(t0+A+600,false),1.75);assert.equal(r.cap(t0+A+900,false),Infinity,'out for 0.3 s: back');
 const off=new S.SwimRes(null,0);assert.equal(off.cap(1e6,true),Infinity,'other classes / switch off: no cap');assert.equal(off.want,Infinity);
 assert.match(town,/idleFrame>0,(?:Math\.min\()?swimRes\.cap\(now,swimResWater\(water\.state\.phase\)\)/);assert.ok(town.includes('new SwimRes(swimResForPage(),performance.now())'));
});
ok('4 lag_fishres (ON at 1.5 since Dec 6 2026): class + state -> ratio table for both sources; rod out only; swim unchanged',()=>{
 assert.ok(!L.LAG_DEFAULT_OFF.includes('fishres'));
 assert.equal(S.fishResTarget(''),1.5,'ON at 1.5 (Dec 6 2026)');assert.equal(S.fishResTarget('?lag_fishres=1'),1.5);assert.equal(S.fishResTarget('?lag_fishres=1.75'),1.75,'the milder cap');assert.equal(S.fishResTarget('?lag_fishres=1.5'),1.5);
 assert.equal(S.fishResTarget('?lag_fishres=0'),null,'the escape hatch');assert.equal(S.fishResTarget('?lag_fishres=2.5'),1.5,'out of range: the default');assert.equal(S.fishResTarget('?lag_fishres=1&lag=0'),null);assert.equal(S.fishResTarget('?lag=0'),null);
 assert.equal(S.FISH_RES_DEFAULT,1.5);assert.equal(S.swimResTarget(''),1.5,'swim default unchanged');
 // class gate is the swimres class (375x812 / 414x896 @3 iPhones only)
 assert.equal(S.swimResClass({iphone:true,w:375,h:812,dpr:3}),true);assert.equal(S.swimResClass({iphone:true,w:390,h:844,dpr:3}),false);assert.equal(S.swimResClass({iphone:false,w:375,h:812,dpr:3}),false);
 const t0=1000,A=S.SWIM_RES_AFTER_LOAD_MS,f=new S.ActivityRes(1.75,t0),w=new S.SwimRes(1.5,t0),both=(t,fish,water)=>Math.min(w.cap(t,water),f.cap(t,fish));
 assert.equal(both(t0+100,true,false),Infinity,'never in the first seconds after load');
 assert.equal(both(t0+A,true,false),Infinity,'rod out: waits the hold');assert.equal(f.want,1.75,'lag_rt prepares the fishing set during the hold');
 assert.equal(both(t0+A+300,true,false),1.75,'rod out: 1.75');assert.equal(both(t0+A+400,false,false),1.75,'rod away: holds 0.3 s');assert.equal(f.want,Infinity);
 assert.equal(both(t0+A+700,false,false),Infinity,'rod away 0.3 s: back to the normal ratio');
 assert.equal(both(t0+A+1000,false,true),Infinity);assert.equal(both(t0+A+1300,false,true),1.5,'swimming alone: 1.5 as before');
 assert.equal(both(t0+A+1400,true,true),1.5,'both: the lower cap');
 const off=new S.ActivityRes(null,0);assert.equal(off.cap(1e6,true),Infinity,'other classes / switch off: no cap');assert.equal(off.want,Infinity);
 assert.ok(town.includes('new ActivityRes(fishResForPage(),performance.now())'));assert.match(town,/Math\.min\(swimRes\.cap\(now,swimResWater\(water\.state\.phase\)\),fishRes\.cap\(now,fishing\.live\)(,tabWaterNow\([^;]*?)?\)/);/* TABPX-DEC6: a third min source (Infinity unless a tablet with lag_tabpx) */assert.match(town,/swimRes\.want,fishRes\.want/);
});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('game-smalls: ok');
