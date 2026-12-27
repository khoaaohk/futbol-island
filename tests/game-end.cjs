// "How many minutes are left?" (lib/site/tools/gameEnd.ts, Dec 27 2026; the top of /es/tools/soccer-playing-time-calculator), no browser:
//  1. the timeline: 45 + added + rest + 45 + added; every stage at its edges; the parts always add up to the minutes left;
//  2. clock arithmetic: across midnight, a game still to come, the offered start, "HH:MM" both ways;
//  3. the page: the server renders the example, the numbers written in the words are the ones the code gives, and the
//     substitution plan is still on the page.
// usage: node tests/game-end.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'lib/site/tools/gameEnd.ts'),'utf8');
assert(!/^import /m.test(src)&&!/Date\.now|new Date|Math\.random/.test(src),'pure and import-free');
const G={};new Function('exports',ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(G);
const A=G.ADULT,at=(t,s=A)=>G.readGame(s,t);
// 1. the timeline
assert.deepEqual(G.whistles(A),{halfTime:48,second:63,end:113});
assert.deepEqual(at(-35),{stage:'before',minute:0,plus:0,play:90,toNext:35,toEnd:148});
assert.deepEqual(at(0),{stage:'first',minute:0,plus:0,play:90,toNext:48,toEnd:113});
assert.deepEqual(at(20),{stage:'first',minute:20,plus:0,play:70,toNext:28,toEnd:93});
assert.deepEqual(at(46.5),{stage:'first',minute:45,plus:2,play:45,toNext:2,toEnd:67},'45+2');
assert.deepEqual(at(48),{stage:'rest',minute:45,plus:0,play:45,toNext:15,toEnd:65});
assert.deepEqual(at(81),{stage:'second',minute:63,plus:0,play:27,toNext:32,toEnd:32},'the example: minute 63, 27 + 5');
assert.deepEqual(at(109),{stage:'second',minute:90,plus:2,play:0,toNext:4,toEnd:4});
assert.equal(at(113).stage,'over');assert.equal(at(500).toEnd,0);
for(const s of [A,{half:25,rest:10,added:[0,0]},{half:40,rest:5,added:[1,4]}]){const w=G.whistles(s);let last=Infinity;
 for(let t=0;t<w.end;t+=.5){const r=at(t,s);assert(r.toEnd<=last&&r.toEnd>0,'never goes up');last=r.toEnd;
  const added=r.toEnd-r.play-(r.stage==='first'?s.rest:0);if(r.stage!=='rest')assert(added>=0&&added<=s.added[0]+s.added[1],`${r.stage} ${t}: what is left adds up`);
  assert(r.minute<=s.half*2&&r.play<=s.half*2);}}
assert.deepEqual(G.cleanSetup({half:999,rest:-3,added:['x',4]}),{half:45,rest:0,added:[3,4]});assert.deepEqual(G.cleanSetup(null),{...A,added:[...A.added]});
// 2. the clock
const M=(h,m=0)=>h*60+m;
assert.equal(G.sinceKickOff(M(20,21),M(19)),81);assert.equal(G.sinceKickOff(M(0,30),M(23)),90,'across midnight');
assert.equal(G.sinceKickOff(M(18),M(19,30)),-90,'still to come');assert.equal(G.sinceKickOff(M(9),M(20)),-660);assert.equal(G.sinceKickOff(M(23),M(1)),-120);
assert.equal(G.guessStart(M(20,20)),M(20));assert.equal(G.guessStart(M(20,35)),M(20));assert.equal(G.guessStart(M(0,5)),M(23,30));
assert.equal(G.clock24(M(20,53)),'20:53');assert.equal(G.clock24(1440+5),'0:05');assert.equal(G.readTime('09:05'),545);assert.equal(G.readTime(''),null);assert.equal(G.readTime('25:00'),null);
// 3. the words agree with the numbers
const es=fs.readFileSync(path.join(root,'lib/i18n/es/tools.ts'),'utf8'),end=G.whistles(A).end;
assert(es.includes(`Si empieza a las 19:00, acaba a eso de las ${G.clock24(M(19)+end)}.`),'the lead');
assert(es.includes(`A eso de las ${G.clock24(M(19,30)+end)}, con 15 minutos de descanso y unos ${A.added[0]+A.added[1]} de tiempo añadido`),'the FAQ');
assert(es.includes(`Sin tiempo añadido serían las ${G.clock24(M(19,30)+105)}.`),'the FAQ, no added time');
assert.deepEqual(G.endRows(A)[3],['19:00','19:48','20:03','20:53']);
const page=fs.readFileSync(path.join(root,'components/es/pages/ToolsEs.tsx'),'utf8');
assert(/first=\{p\.format\?undefined:<GameEndClock/.test(page)&&/<RotationPlanner presets=\{presetsEs\}/.test(page),'the clock is on the main page, the plan stays');
const ui=fs.readFileSync(path.join(root,'components/site/tools/GameEndClock.tsx'),'utf8');
assert(/visibilityState!=='visible'\)return/.test(ui)&&!/setInterval|requestAnimationFrame|fetch\(/.test(ui),'one redraw a minute, only while visible');
console.log('game-end: ok');
