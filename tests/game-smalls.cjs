#!/usr/bin/env node
// game-smalls (Dec 4 2026, _recovery-nov20/GAME-SMALLS-DEC4.md). Run: node tests/game-smalls.cjs
//  1 lag_fishactive (default ON): the rod out (fishing.live) is never the on-foot rest and keeps the moving ratio; =0 = today's rules
//  2 the card offer waits after a room closes: blocked in the room-exit render, open after ROOM_SETTLE_FRAMES island frames + ROOM_SETTLE_MS
//  3 lag_swimres (DARK): older @3 iPhones (375x812 / 414x896) cap the ratio in the water; other classes untouched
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

if(failed){console.log(failed+' failed');process.exit(1);}console.log('game-smalls: ok');
