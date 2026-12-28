// area-refill (Dec 4 2026, _recovery-nov20/AREA-REFILL-DEC4.md): after a long flight the town's chunks near the player stay filled.
// usage: node tests/area-refill.cjs
// 1 planResidency: an URGENT resident pack (the player needs it now) is never released: not past releaseR, not over the budget
// 2 planResidency evict: a pack within fillR that does not fit the budget releases resident packs further away (beyond keepR, more than
//   EVICT_MARGIN further, never young / urgent); nothing when evict is off (flying) or when only nearer packs could make room
// 3 the phone planner (areaResidency.ts, a phone that frees memory) on a fake clock, on the LIVE world's bake with the stadium policy and a
//   real camera (scripts/dev/area-sim.cjs): 4 and 8 minute boost flights, landing in the Arcade street: 0 empty chunks in the keep ring /
//   in view at landing, +2, +10, +60 s, and from +35 s on (every pack is past its 20 s minimum stay) nothing is released or loaded
// Dec 22 2026 (AREA-REFILL-DEC22.md): this test failed on main at its last row, "push 9 rules churn": it asserted that the OLD rules
// (`&lag_arearefill=0`) release at least 3 packs of whatever bake is current. That is a property of the data (9 packs on the Dec 9 bake, 1 on
// today's), not of the code: the row was wrong and is gone. It also flew over the OLD world's bake (current.json) without the stadium
// policy, so it could not see the endless reloading the live world had: now it does (AREA_SIM_REV=a614fa8ca node tests/area-refill.cjs fails).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json');
function loadTs(file,map){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mod={exports:{}};new Function('exports','module','require',code)(mod.exports,mod,id=>map[id]??req(id));return mod.exports;}
const A=loadTs('lib/town/areaPacks.ts',{});
const MB=1048576,tile=(id,x0,mb)=>({id,bytes:1,chunks:[id+':c'],tile:'t'+id,tb:[x0,0,x0+50,50],arr:mb*MB});
// player at x=0; packs along +x: near (dist 0), a (160), b (200), far (260)
const near=tile('near',-25,40),a=tile('a',160,30),b=tile('b',200,30),far=tile('far',260,30);
{// The pack order is shared with the public helper. Only the running plan omits pending IDs.
 const pending=new Set(['a']),urgent=new Set(['b']),have=new Set(['near']);
 const packs=[near,a,b,far,tile('tied',200,5)];
 const input={packs,px:0,pz:25,resident:have,pending,urgent,budget:200*MB,points:[{x:265,z:25,r:8}]};
 assert.deepEqual(A.phase2Order(packs,have,0,25,0,0,input),['b','a','tied','far']);
 for(const release of [true,false]){
  assert.deepEqual(A.planResidency({...input,release}),{fetch:['far','b','tied'],release:[]});
 }
 assert.deepEqual(A.planResidency({...input,points:[],release:true}),{fetch:['b','tied'],release:[]});
 // The leading point is the player when still. Scoring and checking the radius need just one box lookup.
 let reads=0;const one={...a,get tb(){reads++;return a.tb;}};
 const p={packs:[one],px:0,pz:25,resident:new Set(),pending:new Set(),release:true};
 assert.deepEqual(A.planResidency(p).fetch,['a']);assert.equal(reads,1);
 reads=0;assert.deepEqual(A.planResidency({...p,vx:10}).fetch,['a']);assert.equal(reads,2);
 console.log('2b shared ranking, pending IDs, point priority and distance reuse: ok');
}
{// 1 urgent resident packs stay
 const packs=[near,a,b,far];const base1={packs,pending:new Set(),px:0,pz:25,release:true,budget:100*MB};
 let pl=A.planResidency({...base1,resident:new Set(['near','a','b','far'])});
 assert.ok(pl.release.includes('far'),'over budget: the furthest goes');
 pl=A.planResidency({...base1,resident:new Set(['near','a','b','far']),urgent:new Set(['far'])});
 assert.ok(!pl.release.includes('far'),'urgent resident: kept');assert.ok(pl.release.includes('b'),'the next furthest goes instead');
 pl=A.planResidency({...base1,resident:new Set(['near','far']),releaseR:250,urgent:new Set(['far'])});assert.ok(!pl.release.includes('far'),'urgent: not released past releaseR');
 console.log('1 urgent resident packs are never released (past releaseR or over the budget): ok');}
{// 2 evict
 const packs=[near,a,b,far];const base2={packs,pending:new Set(),px:0,pz:25,release:true,budget:100*MB,keepR:150,fillR:220};
 let pl=A.planResidency({...base2,resident:new Set(['near','b','far'])});// 100 MB used: a (160 m) does not fit
 assert.ok(!pl.fetch.includes('a'),'no evict: the nearer pack is squeezed out (push 9 rule)');
 pl=A.planResidency({...base2,resident:new Set(['near','b','far']),evict:true});
 assert.ok(pl.fetch.includes('a'),'evict: the nearer pack is fetched');assert.deepEqual(pl.release,['far'],'by releasing the furthest');
 pl=A.planResidency({...base2,resident:new Set(['near','b','far']),evict:true,young:new Set(['far','b'])});assert.ok(!pl.fetch.includes('a')&&!pl.release.length,'young packs are not evicted');
 pl=A.planResidency({...base2,resident:new Set(['near','b','far']),evict:true,urgent:new Set(['far','b'])});assert.ok(!pl.fetch.includes('a')&&!pl.release.length,'urgent packs are not evicted');
 const a2=tile('a2',245,30);pl=A.planResidency({...base2,packs:[near,a2,b,far],resident:new Set(['near','b','far']),evict:true,fillR:250});
 assert.ok(!pl.fetch.includes('a2')&&!pl.release.length,'margin: far is only 15 m further than a2, b is nearer: nothing evicted');
 console.log('2 evict: a pack in fill range takes the budget from packs %d+ m further (never young / urgent / nearer): ok',A.EVICT_MARGIN);}
(async()=>{// 3 the phone planner after a flight
 const S=require('../scripts/dev/area-sim.cjs'),B=S.bake('s2')??S.bake('comic');if(!B){console.log('3 SKIPPED (no bake: npm run prebuild)');return;}
 for(const m of [4,8]){const s=S.createSim({bake:B,whole:false,cacheMs:25,decodeMs:60});s.P.cam=S.behindCam(103,-20,0);s.start();await s.step(30000);await S.flight(s,m,[100,-52.8]);
  for(const [k,ms] of [['landed',0],['+2',2000],['+10',8000],['+35',25000]]){await s.step(ms);const e=s.empty();assert.equal(e.ring+e.view,0,`${m} min: empty near chunks at ${k}: ${JSON.stringify(e.packs)}`);}
  const a=s.stats();await s.step(60000);const b=s.stats(),e=s.empty();assert.equal(e.ring+e.view,0,`${m} min: empty near chunks at +95`);
  assert.deepEqual([b.releases-a.releases,b.fills-a.fills],[0,0],`${m} min: standing, packs released / loaded between +35 and +95 s`);assert.ok(b.residentMB<=100.5,'the budget holds: '+b.residentMB);
  console.log('3 %d min flight: landed / +2 / +10 / +35 / +95 s 0 empty in the keep ring / view; standing: nothing released or loaded; %s MB resident: ok',m,b.residentMB.toFixed(1));}
 const src=fs.readFileSync(path.join(base,'lib/town/areaResidency.ts'),'utf8');assert.ok(/areaRefill=\(\)=>q\('lag'\)!=='0'&&q\('lag_arearefill'\)!=='0'/.test(src),'pin: default ON, =0 / lag=0 off');assert.ok(!/arearefill-dark-B'/.test(fs.readFileSync(path.join(base,'scripts/dev/release/gate.cjs'),'utf8')),'the gate waiver is gone');
 console.log('area-refill: ok');
})().catch(e=>{console.error(e);process.exit(1);});
