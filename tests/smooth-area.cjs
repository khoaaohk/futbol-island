#!/usr/bin/env node
// smooth-15 (Dec 2 2026): lag_area (lib/town/areaResidency.ts beatPlan / releaseCap / lagArea; default ON, `&lag_area=0` = rc-on).
// Fake 60 Hz clock with the island drawing at its 30 fps cap: area uploads never land in the beat the island draws in (unless forced
// after MAX_SKIPS), never exceed AREA_FILL_MS of fill work (+ the one chunk that always runs) per beat, and every fill still finishes;
// Fast travel protects up to 1.5 times the budget in flight and 1.3 times on trains. Switching lag_area off restores rc-on.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json');
function loadTs(file,map){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mod={exports:{}};new Function('exports','module','require',code)(mod.exports,mod,id=>map[id]??req(id));return mod.exports;}
const A=loadTs('lib/town/areaPacks.ts',{}),L=loadTs('lib/town/islandPacks.ts',{}),PB=loadTs('lib/graphics/paceBudget.ts',{});
const stub={beacon:()=>{}},VP={isVideoPlaying:()=>false,subscribeVideoPlayback:()=>()=>{}},TB={townShoreReady:()=>false},FL={flOn:()=>true,flFast:()=>false};
const R=loadTs('lib/town/areaResidency.ts',{'./islandPacks':L,'./areaPacks':A,'../loadBeacon':stub,'./townBake':TB,'../videoPlayback':VP,'../fastload':FL,'../graphics/paceBudget':PB});
const LS=loadTs('lib/lagSwitches.ts',{'./graphics/pxClass':loadTs('lib/graphics/pxClass.ts',{})});
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const setSearch=s=>{globalThis.location={search:s};};
const B={bytes:4*1048576,ms:6};

ok('switch: on by default; lag_area=0 / lag=0 off; listed in lagSwitches (default on)',()=>{
 setSearch('');assert.equal(R.lagArea(),true);setSearch('?lag_area=0');assert.equal(R.lagArea(),false);setSearch('?lag=0');assert.equal(R.lagArea(),false);setSearch('?lag_area=1');assert.equal(R.lagArea(),true);
 assert.equal(LS.lagOn('area',''),true);assert.equal(LS.lagOn('area','?lag_area=0'),false);assert.ok(!LS.LAG_DEFAULT_OFF.includes('area'));
 assert.equal(R.AREA_FILL_MS,4);assert.equal(R.AREA_BEAT_BYTES,1048576);assert.equal(R.MAX_SKIPS,8);
});
ok('beatPlan: spare beat right after the island frame = 4 ms / 1 MB; the island\'s beat or a late frame = skip; after 8 skips one chunk; island idle = every beat',()=>{
 assert.deepEqual(R.beatPlan(1,33.3,16.7,0,B),{skip:false,bytes:1048576,ms:4});
 assert.deepEqual(R.beatPlan(16.7,33.3,16.7,0,B),{skip:false,bytes:1048576,ms:4},'the spare 60 Hz beat at a 30 fps cap');
 assert.equal(R.beatPlan(33.4,33.3,16.7,0,B).skip,true,'the island draws in this beat');
 assert.equal(R.beatPlan(5,33.3,60,0,B).skip,true,'late frame');
 assert.deepEqual(R.beatPlan(33.4,33.3,16.7,8,B),{skip:false,bytes:1,ms:4},'starved: one chunk');
 assert.equal(R.beatPlan(400,33.3,16.7,0,B).skip,false,'island not drawing (menu / cover)');
 assert.deepEqual(R.beatPlan(1,33.3,16.7,0,{bytes:512*1024,ms:3}),{skip:false,bytes:512*1024,ms:3},'never above the pace budget');
});
ok('fake clock: 400 chunks (0.5-9 ms each, the 148 ms pack split by chunk) with the island at 30 fps on 60 Hz: no upload in its beats, <= 4 ms + one chunk a beat, all done',()=>{
 for(const order of ['area-first','town-first']){
  let seed=3;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const q=Array.from({length:400},()=>.5+rnd()*8.5);let i=0,townAt=-1e9,gap=33.3,skips=0,lastRaf=0,inTown=0,worst=0,beats=0;
  for(let tick=0;tick<4000&&i<q.length;tick++){const t=tick*16.667;const townDraws=tick%2===0;
   const town=()=>{if(townDraws){const g=t-townAt;if(g>0&&g<250)gap+=(g-gap)*.2;townAt=t;}};
   if(order==='town-first')town();
   const dt=t-lastRaf;lastRaf=t;const p=R.beatPlan(t-townAt,gap,dt,skips,B);
   if(p.skip)skips++;else{skips=0;let used=0,ms=0;while(i<q.length&&(used===0||ms<p.ms)&&used<p.bytes){ms+=q[i++];used+=300000;}worst=Math.max(worst,ms);beats++;if(townDraws&&order==='area-first'&&townAt>-1e8)inTown++;/* before the island's first frame every beat is spare */}
   if(order==='area-first')town();
  }
  assert.equal(i,q.length,order+': all fills done');assert.equal(inTown,0,order+': nothing in the island\'s beat');assert.ok(worst<=4+9,order+': worst beat '+worst.toFixed(1));
 }
});
ok('releaseCap: airborne under 1.5 x budget = 0; over 1.5 x = the normal rule but the 1.2-2 x burst capped at 3; off = rc-on',()=>{
 const NB=A.NEAR_BUDGET;
 assert.equal(R.releaseCap(true,.9*NB,1e9,true,true),0);assert.equal(R.releaseCap(true,1.4*NB,1e9,true,true),0);
 assert.equal(R.releaseCap(true,1.6*NB,1e9,true,true),3,'over 1.5x while flying: capped burst');assert.equal(R.releaseCap(true,2.1*NB,1e9,true,true),Infinity,'past 2x: free');
 assert.equal(R.releaseCap(true,.9*NB,1e9,true,false),3,'walking: as rc-on');assert.equal(R.releaseCap(true,1.3*NB,1e9,true,false),3,'walking over 1.2x: capped');
 // off = rc-on exactly
 assert.equal(R.releaseCap(true,.9*NB,1e9,false,true),3);assert.equal(R.releaseCap(true,1.3*NB,1e9,false,true),Infinity);assert.equal(R.releaseCap(false,.5*NB,1e9,false,false),Infinity);
});
ok('moving train sheds distant packs earlier without changing flight, station or lag-off rules',()=>{
 const NB=A.NEAR_BUDGET;
 const ride=(arr,lag=true,fast=true)=>R.releaseCap(true,arr,1e9,lag,fast,true);
 assert.equal(ride(1.3*NB),0,'keep through 130 MiB');
 assert.equal(ride(1.3*NB+1),3,'release a bounded batch under pressure');
 assert.equal(ride(1.5*NB),3);
 assert.equal(ride(2*NB),3);
 assert.equal(ride(2*NB+1),Infinity);
 for(const n of [0.9,1.2,1.3,1.5,1.6,2.1]){
  assert.equal(ride(n*NB,true,false),R.releaseCap(true,n*NB,1e9,true,false),'station');
  assert.equal(R.releaseCap(false,n*NB,1e9,true,true,true),R.releaseCap(false,n*NB,1e9,true,true),'churn protection off');
  assert.equal(ride(n*NB,false),R.releaseCap(true,n*NB,1e9,false,true),'lag off');
  assert.equal(R.releaseCap(true,n*NB,1e9,true,true,false),R.releaseCap(true,n*NB,1e9,true,true),'other fast travel');
 }
 assert.equal(R.releaseCap(true,1.5*NB,1e9,true,true,false),0);
});
ok('wiring: frame() uses beatPlan only behind lagArea, else the rc-on line; planTick uses releaseCap; areaFrame tracks the island frame',()=>{
 const src=fs.readFileSync(path.join(base,'lib/town/areaResidency.ts'),'utf8');
 assert.ok(src.includes("if(lagArea()){const b=frameBudget(),plan=beatPlan(t-S.townAt,S.townGap,dt,S.skips,b,S.holds.length?2:S.queue.some(j=>S.urgent.has(j.pack))?1:0);"/* Dec 22 2026: pieces needed now also load on slow frames (tests/area-net.cjs rows 6, 13) */));
 assert.ok(src.includes("else if(dt>LATE_FRAME_MS&&S.skips<MAX_SKIPS){S.skips++;}else{S.skips=0;const b=frameBudget();uploadSlice(b.bytes,b.ms);}"),'off = rc-on frame()');
 assert.ok(src.includes('const cap=releaseCap(S.churn,residentArr(),t-S.lastRel,lagArea(),airborne(),S.train);'));
 assert.ok(src.includes('S.townAt=t;'));
});
process.exitCode=failed?1:0;console.log(failed?failed+' failed':'all ok');
