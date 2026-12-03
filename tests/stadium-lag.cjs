#!/usr/bin/env node
// Stadium lag switches (Dec 2 2026, _recovery-nov20/STADIUM-LAG-DEC2.md "fixes"): lag_feed, lag_lights, lag_matchidle, lag_stadheat,
// lag_stadres. feed / lights / matchidle / stadheat default ON, feedfps / stadres OFF (Dec 2 verified): off = today's behaviour (pinned below), on = the rules in lib/town/stadiumLag.ts and the governor's
// stadium re-check on fixed inputs. Run: node tests/stadium-lag.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const store=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
const STADIUM=(()=>{const m=/export const STADIUM=(\{[^}]*\})/.exec(read('lib/town/westParkLayout.ts'));return Function('return '+m[1])();})();
const cache={};
const load=(p,req={})=>{if(cache[p])return cache[p];const m={exports:{}};cache[p]=m.exports;vm.runInNewContext(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,URLSearchParams,Math,Map,Set,WeakMap,localStorage:store(),sessionStorage:store(),require:n=>req[n]??(n==='./westParkLayout'?{STADIUM}:{})});cache[p]=m.exports;return m.exports;};
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const L=load('lib/town/stadiumLag.ts'),S=load('lib/lagSwitches.ts');

ok('lagOn: feed / lights / matchidle / stadheat ON by default (&lag_<name>=0 off); feedfps / stadres OFF (&lag_<name>=1 on); lag=0 all off',()=>{
 for(const n of ['feed','lights','matchidle','stadheat']){assert.equal(S.lagOn(n,''),true);assert.equal(S.lagOn(n,'?lag_'+n+'=0'),false);assert.equal(S.lagOn(n,'?lag=0'),false);}
 for(const n of ['feedfps','stadres']){assert.equal(S.lagOn(n,''),false);assert.equal(S.lagOn(n,'?lag_'+n+'=1'),true);assert.equal(S.lagOn(n,'?lag_'+n+'=1&lag=0'),false);assert.equal(S.lagOn(n,'?lag_'+n+'=0'),false);}
 assert.equal(S.lagOn('res',''),true);// the Dec 1 defaults are untouched
});

ok('stadium area: bowl + 60 m to enter, + 75 m to leave (hysteresis)',()=>{
 const edgeX=STADIUM.x+STADIUM.bowlW/2;
 assert.equal(L.stadiumArea(false,edgeX+59,STADIUM.z),true);assert.equal(L.stadiumArea(false,edgeX+65,STADIUM.z),false);
 assert.equal(L.stadiumArea(true,edgeX+65,STADIUM.z),true);assert.equal(L.stadiumArea(true,edgeX+76,STADIUM.z),false);
 assert.equal(L.stadiumArea(false,112,-74),false);// the street baseline is outside
 assert.equal(L.stadiumArea(false,-205,62),true);// the south spot (screen back) is inside
});

ok('lag_stadres: 2.0 only with the switch on, inside the area, a match live; MotionResolution: 3.0 phone -> 2.0, a 2.0 phone untouched',()=>{
 assert.equal(L.stadiumResLimit(false,true,true),Infinity);assert.equal(L.stadiumResLimit(true,false,true),Infinity);assert.equal(L.stadiumResLimit(true,true,false),Infinity);assert.equal(L.stadiumResLimit(true,true,true),2);
 const Q=load('lib/graphics/quality.ts',{'./crashMark':{crashLevel:()=>0},'../playSession':{resumedThisSession:()=>false,stepUpPinned:()=>false}});
 for(const [sharp,want] of [[3,2],[2,0],[1.75,0]]){const r=new Q.MotionResolution(sharp,true,sharp-.5);r.update(0,false);r.setLimit(L.stadiumResLimit(true,true,true));const got=r.update(10,false);assert.equal(got,want,`sharp ${sharp}`);}
});

ok('lag_feed: hovering still counts as on foot (the live picture for a hovering spectator); moving in the air never starts it',()=>{
 assert.equal(L.feedFooting(true,false),true);assert.equal(L.feedFooting(false,true),true);assert.equal(L.feedFooting(false,false),false);
 assert.equal(L.feedMayStart({grounded:L.feedFooting(false,false),still:false,seated:false,warmed:true}),false);
});

ok('lag_matchidle: watched = joined, viewing, or in the bowl with the pitch in view',()=>{
 const w=o=>L.stadiumWatched({x:-205,z:-30,pitchInView:true,joined:false,viewing:false,...o});
 assert.equal(w({}),true);assert.equal(w({pitchInView:false}),false);
 assert.equal(w({x:-158,z:-30}),true);// the east stand
 assert.equal(w({x:-205,z:62}),false);// south street, the screen's back in view
 assert.equal(w({x:-112,z:-30}),false);// the gate approach
 assert.equal(w({x:-205,z:62,camAbove:3}),false);assert.equal(w({x:-205,z:62,camAbove:L.BOWL_SEE_IN}),true);// from the air / a hill: watched (no 10 Hz stepping)
 assert.equal(w({x:-205,z:62,camAbove:30,pitchInView:false}),false);
 assert.equal(w({x:-205,z:62,joined:true}),true);assert.equal(w({x:400,z:0,viewing:true,pitchInView:false}),true);
});

ok('lag_feed: off = Nov 30 rules pinned (12 / 8 / 6 fps, still alone watches); on = a readable picture or seated, 8 / 6 / 6 fps',()=>{
 const C=load('lib/town/liveMatchCost.ts',{'../graphics/comicLook':{comicDevFlag:()=>null},three:{Vector3:function(){return {copy(){return this;},applyMatrix4(){return this;}};},Box3:function(){}}});
 assert.deepEqual({...C.FEED_PHONE_FPS},{still:12,moving:8,hot:6});
 assert.equal(C.feedWatch({cover:0,still:true,seated:false}),'still');assert.equal(C.feedWatch({cover:.03,still:false,seated:false}),'moving');
 assert.equal(L.feedLagWatch({cover:0,still:true,seated:false}),'none');assert.equal(L.feedLagWatch({cover:.01,still:true,seated:false}),'none');
 assert.equal(L.feedLagWatch({cover:.03,still:true,seated:false}),'still');assert.equal(L.feedLagWatch({cover:.03,still:false,seated:false}),'moving');
 assert.equal(L.feedLagWatch({cover:0,still:false,seated:true}),'still');
 assert.equal(L.feedLagFps('still',0),8);assert.equal(L.feedLagFps('moving',0),6);assert.equal(L.feedLagFps('still',2),6);
 for(const w of ['still','moving'])for(const t of [0,1,2,3])assert.ok(L.feedLagFps(w,t)>=6&&L.feedLagFps(w,t)<=10);
});

ok('lag_feed: never starts in flight / on a ride / running past; the first picture needs the prewarm and standing still on foot',()=>{
 assert.equal(L.feedMayRun(true,4,false),true);assert.equal(L.feedMayRun(true,8.5,false),false);assert.equal(L.feedMayRun(false,0,false),false);assert.equal(L.feedMayRun(false,30,true),true);
 const s=o=>L.feedMayStart({grounded:true,still:true,seated:false,warmed:true,...o});
 assert.equal(s({}),true);assert.equal(s({warmed:false}),false);assert.equal(s({still:false}),false);assert.equal(s({grounded:false}),false);assert.equal(s({grounded:false,still:false,seated:true}),true);
 assert.ok(L.FEED_WARM_MS<=4&&L.FEED_WARM_AHEAD>0);
});

ok('lag_feed: target size by the picture height on the display, with hysteresis',()=>{
 assert.equal(L.feedTargetSize('full',143),'small');assert.equal(L.feedTargetSize('full',144),'full');assert.equal(L.feedTargetSize('full',187),'full');
 assert.equal(L.feedTargetSize('small',175),'small');assert.equal(L.feedTargetSize('small',176),'full');
 const h=L.feedPixelHeight(.04,1170,1992);assert.ok(Math.abs(h-Math.sqrt(.04*1170*1992*9/16))<1e-9);
 assert.deepEqual({...L.FEED_TARGETS.full},{w:384,h:216});assert.deepEqual({...L.feedTargets(false).full},{w:640,h:360});assert.equal(L.feedTargetSize('full',200,false),'small');assert.equal(L.feedTargetSize('full',216,false),'full');assert.equal(L.feedTargetSize('small',263,false),'small');assert.equal(L.feedTargetSize('small',264,false),'full');assert.equal(L.FEED_TARGETS.small.w/L.FEED_TARGETS.small.h,16/9);
});

ok('lag_lights: ONE spot gives the four spots\' mean pitch brightness, covers the pitch, stays even',()=>{
 const pitches=[{x:-205,z:-30,ground:2.1,elevation:2,width:63,length:100,height:28.2,reachX:52,reachZ:69,futsal:false},{x:40,z:20,ground:.1,elevation:0,width:40,length:60,height:13,reachX:21.3,reachZ:32.3,futsal:false},{x:0,z:0,ground:.1,elevation:0,width:20,length:40,height:10,reachX:11.3,reachZ:22.3,futsal:true}];
 for(const p of pitches){const one=L.singlePoolSpot(p),four=L.fourPoolSpots(p);assert.equal(four.length,4);
  const m1=L.meanIrradiance([one],p),m4=L.meanIrradiance(four,p);assert.ok(Math.abs(m1/m4-1)<1e-6,`${m1} vs ${m4}`);
  assert.ok(one.angle<=1.2&&one.decay===0&&one.py>p.ground);
  const at=(x,z)=>L.spotIrradiance(one,x,p.ground,z),c=at(p.x,p.z),corner=at(p.x+p.width/2,p.z+p.length/2);
  assert.ok(corner/c>.6,`corner ${corner/c}`);// even: the corner keeps > 60 % of the centre (inside the full cone)
 }
});

ok('lag_stadheat: off = no zone calls, the governor is unchanged; on = one tier down while inside a slow stadium, back on leaving',()=>{
 const H=load('lib/graphics/heatTier.ts',{});
 const run=(g,ms,interval,t0)=>{let t=t0;const ch=[];while(t<t0+ms){t+=interval;const r=g.sample(t,interval,10,120,'');if(r!==-1)ch.push(r);}return {t,ch};};
 // a fast phone (33 ms) at tier 2: entering checks, nothing changes
 {const g=new H.ThermalGovernor();g.startCalibrated(2);assert.equal(g.zoneChange(true,0),-1);const r=run(g,10000,33.3,0);assert.deepEqual(r.ch,[]);assert.equal(g.tier,2);assert.equal(g.zoneState.phase,'done');}
 // a slow phone (60 ms frames) at tier 2: entering -> tier 3 after settle (3 s) + measure (3 s); leaving -> tier 2 at once
 {const g=new H.ThermalGovernor();g.startCalibrated(2);g.zoneChange(true,0);const r=run(g,7000,60,0);assert.deepEqual(r.ch,[3]);assert.equal(g.zoneState.from,2);
  // still slow inside for minutes: never below tier 3 by the zone rule (the running rules need 12 s of creep vs the learned baseline; flat frames)
  const r2=run(g,120000,60,r.t);assert.deepEqual(r2.ch,[]);assert.equal(g.tier,3);
  assert.equal(g.zoneChange(false,r2.t),2);assert.equal(g.tier,2);assert.equal(g.zoneState.from,-1);}
 // the zone rule never steps a tier-3 phone further
 {const g=new H.ThermalGovernor();g.startCalibrated(3);g.zoneChange(true,0);const r=run(g,8000,60,0);assert.deepEqual(r.ch,[]);assert.equal(g.tier,3);}
 // hysteresis in time: leave + re-enter within 30 s does not step again
 {const g=new H.ThermalGovernor();g.startCalibrated(1);g.zoneChange(true,0);let r=run(g,7000,60,0);assert.deepEqual(r.ch,[2]);
  assert.equal(g.zoneChange(false,r.t),1);r=run(g,7000,60,r.t);assert.deepEqual(r.ch,[]);/* the leave check is inside the 30 s gap */
  g.zoneChange(true,r.t);r=run(g,7000,60,r.t);assert.deepEqual(r.ch,[]);assert.equal(g.tier,1);}
 // inside with a step taken, the calm rule does not climb back above from + 1
 {const g=new H.ThermalGovernor({calmMs:5000});g.startCalibrated(0);g.zoneChange(true,0);let r=run(g,7000,60,0);assert.deepEqual(r.ch,[1]);r=run(g,200000,20,r.t);assert.equal(g.tier,1);g.zoneChange(false,r.t);assert.equal(g.tier,0);}
});

ok('rc-lag2: lag_stadheat composes with lag_gov (one tier owner per frame; gov never climbs above a stadium step while inside; leaving lets gov climb back)',()=>{
 const H=load('lib/graphics/heatTier.ts',{});
 const run=(g,ms,interval,t0)=>{let t=t0;const ch=[];while(t<t0+ms){t+=interval;const r=g.sample(t,interval,10,120,'');if(r!==-1)ch.push(r);}return {t,ch};};
 // slow stadium: the stadium check steps first (6 s) and the governor's own clock restarts after any change
 {const g=new H.ThermalGovernor({sustain:true});g.startCalibrated(0);g.zoneChange(true,0);let r=run(g,7000,60,0);assert.deepEqual(r.ch,[1]);assert.equal(g.gov.downs,0);
  r=run(g,200000,20,r.t);assert.equal(g.tier,1,'calm inside: neither rule climbs above the stadium step');assert.equal(g.zoneChange(false,r.t),0);assert.equal(g.tier,0);}
 // still slow after the stadium step: the governor steps further down; calm: it climbs back only to the stadium step while inside
 {const g=new H.ThermalGovernor({sustain:true});g.startCalibrated(0);g.zoneChange(true,0);let r=run(g,30000,60,0);assert.equal(g.tier,2);assert.ok(g.gov.downs>=1);
  r=run(g,200000,20,r.t);assert.equal(g.tier,1,'gov up stops at the stadium step');assert.equal(g.zoneChange(false,r.t),0);assert.equal(g.tier,0);}
 // leaving while the governor holds a deeper tier: the governor may climb back to the pre-stadium tier
 {const g=new H.ThermalGovernor({sustain:true});g.startCalibrated(0);g.zoneChange(true,0);let r=run(g,30000,60,0);assert.equal(g.tier,2);
  assert.equal(g.zoneChange(false,r.t),-1);r=run(g,400000,20,r.t);assert.equal(g.tier,0,'back to the pre-stadium tier after calm');}
});

ok('wiring: each fix sits behind its switch; the off paths are today\'s code',()=>{
 const feed=read('lib/town/stadiumFeed.ts'),fl=read('lib/town/fieldLighting.ts'),fr=read('lib/town/fieldRuntime.ts'),ih=read('lib/graphics/islandHeat.ts'),town=read('components/Town.tsx'),warm=read('lib/town/islandWarm.ts');
 assert.match(feed,/const lag=lagOn\('feed'\)/);assert.match(feed,/toneMapped:!lag/);assert.match(feed,/if\(lag\)\{target\.texture\.internalFormat='RGBA8';\(target as unknown as \{isXRRenderTarget:boolean\}\)\.isXRRenderTarget=true;\}/);
 assert.match(feed,/\(lag\?feedLagWatch:feedWatch\)/);assert.match(feed,/\(lagFps\?feedLagFps:feedPhoneFps\)/);assert.match(feed,/lagFps=lag&&lagOn\('feedfps'\)/);assert.match(feed,/if\(mode==='off'\)\{show\('none'\);if\(lag&&target\)release\(\);return false;\}/);
 assert.match(fl,/const oneSpot=lagOn\('lights'\)/);assert.match(fl,/\(oneSpot\?\[0\]:\[0,1,2,3\]\)/);assert.match(warm,/i<\(lagOn\('lights'\)\?1:4\)/);
 assert.match(fr,/lagIdle=lagOn\('matchidle'\)/);assert.match(fr,/const idleStadium=lagIdle&&v\.id==='stadium'/);assert.match(fr,/const immediate=!idleStadium&&\(visible\|\|viewingFormat===v\.id\|\|camDistance<sphere\.radius\+45\|\|e\.humans\.size>0\)/);
 assert.match(ih,/stadRes=lagOn\('stadres'\),stadHeat=lagOn\('stadheat'\)/);assert.match(town,/const stadLag=lagOn\('stadheat'\)\|\|lagOn\('stadres'\)/);assert.match(town,/if\(stadLag\)\{stadArea=stadiumArea/);
});

console.log(failed?`\n${failed} failed`:'\nall stadium-lag tests passed');process.exit(failed?1:0);
