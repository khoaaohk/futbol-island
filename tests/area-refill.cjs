// area-refill (Dec 4 2026, _recovery-nov20/AREA-REFILL-DEC4.md): after a long flight the town's chunks near the player stay filled.
// usage: node tests/area-refill.cjs
// 1 planResidency: an URGENT resident pack (the player needs it now) is never released: not past releaseR, not over the budget
// 2 planResidency evict: a pack within fillR that does not fit the budget releases resident packs further away (beyond keepR, more than
//   EVICT_MARGIN further, never young / urgent); nothing when evict is off (flying) or when only nearer packs could make room
// 3 the phone planner (areaResidency.ts, low memory) on a fake clock (scripts/dev/area-refill-sim.cjs): 4 and 8 minute boost flights,
//   landing in the Arcade street: 0 empty chunks in the keep ring / in view at landing, +2, +10, +60 s, and standing still no pack is
//   released later than 20 s after the landing (default ON since Dec 4 2026; &lag_arearefill=0 = push 9 rules: the 20 s release / refill churn that emptied the 6
//   chunks of pack s012c4703 171-194 m from the player, the phones' "6 of 414 emptied")
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),{execFileSync}=require('node:child_process');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json');
function loadTs(file,map){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mod={exports:{}};new Function('exports','module','require',code)(mod.exports,mod,id=>map[id]??req(id));return mod.exports;}
const A=loadTs('lib/town/areaPacks.ts',{});
const MB=1048576,tile=(id,x0,mb)=>({id,bytes:1,chunks:[id+':c'],tile:'t'+id,tb:[x0,0,x0+50,50],arr:mb*MB});
// player at x=0; packs along +x: near (dist 0), a (160), b (200), far (260)
const near=tile('near',-25,40),a=tile('a',160,30),b=tile('b',200,30),far=tile('far',260,30);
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
{// 3 the phone planner after a flight
 const sim=path.join(base,'scripts/dev/area-refill-sim.cjs'),run=(args)=>JSON.parse(execFileSync(process.execPath,[sim,'--json',...args],{encoding:'utf8',maxBuffer:1<<26}));
 for(const m of [4,8]){const r=run(['--minutes='+m]);/* ON by default since Dec 4 2026 */
  for(const k of ['landed','+2','+10','+60'])assert.equal(r[k].ring+r[k].view,0,`${m} min: empty near chunks at ${k}: ${JSON.stringify(r[k].packs)}`);
  assert.deepEqual(r.churn,[],`${m} min: standing, packs released after +20 s: ${r.churn}`);assert.ok(r['+60'].residentMB<=100.5,'the budget holds');
  console.log('3 %d min flight (%d m): landed / +2 / +10 / +60 s 0 empty in the keep ring / view; standing: no release after +20 s; %s MB resident: ok',m,r.metres,r['+60'].residentMB);}
 const old=run(['--minutes=4','--query=lag_arearefill=0']);/* =0 = push 9 rules */assert.ok(old.churn.length>=3,'push 9 rules churn (=0 reproduces it): '+old.churn);// TESTS-TRIAGE Dec 9 2026: pack ids are content hashes of the bake (s012c4703 was the Dec 4 bake's); today's bake comic-50ff7de7b3 churns 9 other packs under the old rules: the reproduction holds, the id pin was stale
 const src=fs.readFileSync(path.join(base,'lib/town/areaResidency.ts'),'utf8');assert.ok(/areaRefill=\(\)=>q\('lag'\)!=='0'&&q\('lag_arearefill'\)!=='0'/.test(src),'pin: default ON, =0 / lag=0 off');assert.ok(!/arearefill-dark-B'/.test(fs.readFileSync(path.join(base,'scripts/dev/release/gate.cjs'),'utf8')),'the gate waiver is gone');
 console.log('3 lag_arearefill=0 / lag=0 (push 9 rules): %d packs released and refilled while standing (Dec 4 bake: s012c4703 = the phones\' 6 emptied): reproduced',old.churn.length);}
