#!/usr/bin/env node
// sand-sim (SANDCASTLE, Dec 21 2026, switch lag_sand; _recovery-nov20/SANDCASTLE-PLAN.md): the sand + water model (lib/sand/sandSim.ts),
// the spots / coach / save (lib/sand/sandSpots.ts) and the first-load rule, in Node (no three.js, no DOM).
//  1. tools conserve sand: what a tower / wall / pile adds leaves your pile, what the spade digs comes back (part of it lands round the hole)
//  2. waves conserve sand: field + sediment + washed-out-to-sea is constant; only built sand is ever lost; every value stays finite
//  3. SAND-3 the endless sea: 10 seeded minutes: heights, speeds and gaps spread, no two neighbours alike, a gentle start, the same seed =
//     the same sea; the standard castle lives for minutes; building during any wave; finite values
//  3b. the Big wave button: one tap = one wave, no stacking, a level without jumps, the castle partly stands, Undo brings it back
//  4. sleep: with the sea stopped a calm beach is asleep; a tool wakes it
//  5. bounded cost: a step's time does not grow over the waves; the light grid is cheaper than the fine one
//  6. the plan (lib/sand/sandPlan.ts): undo + reset in the middle of a wave (finite, no water made), saves hold the castle as built, old saves load
//  7. spots, the coach's lines, the coin rule (nothing for idling, 3 a day)
//  8. dark: lag_sand is default OFF; Town imports only lib/town/sandLazy (a dynamic import behind the switch)
//  9. SAND-2 GPU tier: the render-target format choice (float / half / none, `sand_gpu` forcing), the GLSL ground (slope + relief)
//     equals the sim's groundAt, the relief bends water lines (no ruler-straight wet edge) and fades to 0 at the plot's rim
// 10. SAND-2 half float: a JS mirror of the detail layer's slump + coupling (lib/sand/sandDetail.ts UPDATE) run with every value
//     rounded to half float: sand is conserved, a packed tower stands dry and slumps under water, nothing goes NaN, half ~ float
//     (the real shaders run in float AND half float in a browser: tests/sand-detail-browser.cjs; in the game: &sand_gpu=half)
// Run: node tests/sand-sim.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),Module=require('module'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..');
const orig=Module._resolveFilename;Module._resolveFilename=function(id,...r){if(id.startsWith('@/'))id=path.join(ROOT,id.slice(2));return orig.call(this,id,...r);};
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,f);
const mem=new Map();globalThis.localStorage={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>{mem.set(k,String(v));},removeItem:k=>{mem.delete(k);}};
const S=require(path.join(ROOT,'lib/sand/sandSim.ts')),P=require(path.join(ROOT,'lib/sand/sandSpots.ts')),Q=require(path.join(ROOT,'lib/sand/sandPlan.ts')),E=require(path.join(ROOT,'lib/sand/sandSea.ts')),L=require(path.join(ROOT,'lib/lagSwitches.ts'));
let passed=0;const ok=(name,fn)=>{try{fn();passed++;}catch(e){console.error('FAIL',name);throw e;}};
const near=(a,b,tol,msg)=>assert.ok(Math.abs(a-b)<=tol,`${msg}: ${a} vs ${b}`);
const run=(sim,seconds,each)=>{for(let i=0;i<seconds*30;i++){sim.step(1/30);if(each)each(i);}};
const finite=sim=>{for(const a of [sim.h,sim.w,sim.wet,sim.foam,sim.vel])for(let i=0;i<a.length;i++)if(!Number.isFinite(a[i]))assert.fail('a value is not finite');for(let i=0;i<sim.w.length;i++)if(sim.w[i]<0)assert.fail('negative water');};
const water=sim=>{let a=0;for(const v of sim.w)a+=v;return a*sim.cell*sim.cell;};
const castle=(id,grid=S.GRID_LIGHT)=>{const sim=S.createSandSim(grid);P.applyPreset(sim,P.sandSpot(id).preset);return sim;};
const up=sim=>sim.towers.filter(t=>t.alive).length;

ok('1 tools conserve sand',()=>{const sim=S.createSandSim(S.GRID_FINE);near(sim.volume(),0,1e-6,'a fresh beach');
 const step=(name,f)=>{const v=sim.volume(),s=sim.sand,r=f();assert.ok(r!==null&&!Number.isNaN(r),name+' was done');near(sim.volume()-v,s-sim.sand,3e-3,name+': field change = pile change');return r;};
 assert.ok(step('tower',()=>sim.tower(6,8))>.3);assert.ok(step('wall',()=>sim.wall(6,8,9,8.2,'m'))>.3);assert.ok(step('pile',()=>sim.pile(10,9,.42,.2))>0);
 const d=step('dig',()=>sim.dig(8,6.5,.42,.2));assert.ok(d<0,'digging gives sand back');
 const v=sim.volume();assert.equal(sim.smooth(6,8,.6,.5),0);near(sim.volume(),v,2e-3,'smoothing keeps the sand');
 assert.equal(sim.tower(8,10.2),null,'no tower on the goal');assert.equal(sim.tower(8,2),null,'no tower in the sea');assert.equal(sim.tower(6.1,8.05),null,'no tower inside a tower');
 sim.sand=.05;assert.ok(Number.isNaN(sim.tower(11,8)),'not enough sand = NaN, nothing built');assert.equal(sim.towers.length,1);
 const snap=sim.snapshot();sim.dig(6,8,.42,.3);sim.restore(snap);near(sim.volume(),v,2e-3,'undo restores the field');});

ok('2 waves conserve sand',()=>{const sim=castle('palm-coast',S.GRID_FINE),v0=sim.volume();sim.startWaves(3,0);
 run(sim,90,i=>{if(i%150===0)near(sim.volume()+sim.lost,v0,8e-3,'field + sediment + washed out at step '+i);});finite(sim);assert.ok(sim.lost>=0&&sim.lost<v0,'only built sand is lost');
 for(let i=0;i<sim.h.length;i++)if(sim.h[i]<sim.base[i]-.43)assert.fail('below the dig floor');
 const bare=S.createSandSim(S.GRID_LIGHT);bare.startWaves(3,0);run(bare,60);near(bare.volume(),0,1e-4,'the beach itself does not wash away');assert.equal(bare.lost,0);});

ok('3 the endless sea',()=>{
 const listen=seed=>{const sea=E.createSea(seed,96,S.SAND_W),all=[];let n=0;for(let t=0;t<600;t+=1/30){sea.advance(t);while(sea.born>n){n++;all.push(sea.last);}}return all;};
 const spread=(name,v)=>{const q=[...v].sort((a,b)=>a-b);const o=[q[0],q[q.length>>1],q[q.length-1]].map(x=>+x.toFixed(2));console.log(`   ${name}: min ${o[0]}, median ${o[1]}, max ${o[2]}`);return o;};
 const all=[1,2,3].flatMap(listen),one=listen(1);assert.deepEqual(one,listen(1),'the same seed = the same sea');assert.notDeepEqual(one.slice(0,5),listen(2).slice(0,5));
 console.log(`   10 minutes x 3 seeds: ${all.length} waves, ${all.filter(w=>w.big).length} bigger`);
 const h=spread('height m',all.map(w=>w.height)),v=spread('speed m/s',all.map(w=>w.speed)),g=spread('gap s',all.filter(w=>w.gap).map(w=>w.gap)),d=spread('length s',all.map(w=>w.rise+w.hold+w.fall));
 assert.ok(h[2]>h[0]*3&&v[2]>v[0]*2&&g[2]>g[0]*2&&d[2]>d[0]*2,'every one of them varies widely');assert.ok(g[0]>=3&&g[2]<=9,'3 to 9 s apart');
 for(const seed of [1,2,3]){const w=listen(seed);for(let i=1;i<w.length;i++){const a=w[i-1],b=w[i];assert.ok(Math.abs(a.speed-b.speed)>.1&&(Math.abs(a.height-b.height)>.02||Math.abs(a.gap-b.gap)>.3||Math.abs(a.rise+a.hold+a.fall-b.rise-b.hold-b.fall)>.3),'neighbours differ: '+i);assert.ok(!(a.big&&b.big),'never two bigger ones in a row');}
  for(const q of w.filter(q=>q.t0<E.SEA_GENTLE_S-3))assert.ok(q.height<=.32&&!q.big,'a gentle start');assert.ok(w.filter(q=>q.big).length>=1&&w.filter(q=>q.big).length<w.length/5,'bigger ones now and then');}
 // the front is not a ruler line
 const sim=castle('north-west');sim.startWaves(1);let bend=0;const c=sim.grid.cols;run(sim,60,()=>{let lo=9,hi=-9;for(let x=0;x<c;x++){lo=Math.min(lo,sim.seaLv[x]);hi=Math.max(hi,sim.seaLv[x]);}bend=Math.max(bend,hi-lo);});assert.ok(bend>.08,'the crest is uneven along the shore: '+bend.toFixed(2));
 // the standard castle's life, 10 minutes, nobody mending
 for(const seed of [1,2]){const k=castle('north-west'),v0=k.volume(),falls=[];let n=up(k);k.startWaves(seed);run(k,600,i=>{const u=up(k);while(n>u){falls.push(Math.round(i/30));n--;}if(i===1800)assert.equal(u,4,'whole after the first minute');});finite(k);
  console.log(`   Back four, seed ${seed}: towers fell at ${falls.join(', ')||'never'} s; ${(k.volume()/v0*100).toFixed(0)} % of the sand still there after 10 min`);assert.ok(!falls.length||falls[0]>100,'lives long enough to enjoy');}
 // building during any wave
 const b=S.createSandSim(S.GRID_LIGHT);b.sand=1e6;b.startWaves(5,0);let k=0;run(b,60,i=>{if(i%45===0){const x=3+(k*1.7)%10,z=5+(k*.9)%4;[()=>b.tower(x,z),()=>b.wall(x,z,x+1,z+.3,'m'),()=>b.dig(x,z,.42,.2),()=>b.pile(x,z,.42,.2),()=>b.smooth(x,z,.6,.5)][k++%5]();}});finite(b);assert.ok(b.volume()>.5,'sand was put up while the waves came in');});

ok('3b Big wave',()=>{
 const sea=E.createSea(4,96,S.SAND_W);let n=0,jump=0,last=0,first=null,top=0,other=0;const T0=40;
 for(let t=0;t<60;t+=1/30){sea.advance(t);if(t>=T0&&n===0){const b=sea.born;assert.equal(sea.bigWave(t),true);assert.equal(sea.born,b+1,'one tap = one wave');n++;other=sea.at(t,48,S.SEA_ZONE);}
  if(t>T0&&t<T0+5.9)assert.equal(sea.bigWave(t),false,'extra taps do nothing');const q=sea.at(t,48,S.SEA_ZONE);jump=Math.max(jump,Math.abs(q-last));last=q;if(t>T0){top=Math.max(top,q);if(first===null&&q>other+.05)first=t-T0;}}
 assert.ok(jump<.06,'no jump in the level: '+jump.toFixed(3)+' m a step');assert.ok(first!==null&&first<1.3,'seen offshore soon after the tap: '+first?.toFixed(2)+' s');assert.ok(top>.8&&top<=E.SEA_TOP);
 assert.ok(E.BIG_WAVE.height>.7*1.2-.01,'clearly bigger than the biggest natural one');assert.ok(E.BIG_WAVE.lead>=2&&E.BIG_WAVE.lead<=3);
 for(const id of ['north-west','north-east','south-east']){const sim=castle(id),plan=Q.createSandPlan(sim,false),n0=up(sim);sim.startWaves(4);run(sim,10);const h=sim.h.slice(),v=sim.volume();plan.mark();assert.equal(sim.bigWave(),true);assert.equal(sim.bigWave(),false);let g=0;run(sim,9,()=>{let d=0;for(let i=0;i<h.length;i++)d=Math.max(d,Math.abs(h[i]-sim.h[i]));g=d;});
  assert.ok(g>.05,id+': it leaves a mark ('+g.toFixed(2)+' m)');assert.ok(up(sim)>=1&&sim.volume()>v*.6,id+': something still stands ('+up(sim)+' of '+n0+' towers)');console.log(`   ${id}: ${up(sim)} of ${n0} towers after one Big wave`);
  assert.equal(plan.undo(),true);let d=0;for(let i=0;i<h.length;i++)d=Math.max(d,Math.abs(h[i]-sim.h[i]));assert.ok(d<1e-6,'undo: as before the wave');assert.equal(sim.waves,true,'and the sea goes on');finite(sim);}});

ok('4 sleep',()=>{const sim=S.createSandSim(S.GRID_LIGHT);let n=0;while(!sim.asleep&&n<200){sim.step(1/30);n++;}assert.ok(sim.asleep&&n<=90,'a calm sea is asleep within 3 s ('+n+' steps)');
 const h=sim.h.slice(),w=sim.w.slice(),steps=sim.steps;for(let i=0;i<50;i++)assert.equal(sim.step(1/30),false);assert.equal(sim.steps,steps);assert.deepEqual(sim.h,h);assert.deepEqual(sim.w,w);
 sim.tower(8,8);assert.equal(sim.asleep,false,'a tool wakes it');sim.startWaves();run(sim,20);assert.equal(sim.asleep,false,'no sleep while waves roll');sim.stopWaves();n=0;while(!sim.asleep&&n<900){sim.step(1/30);n++;}assert.ok(sim.asleep,'asleep within 30 s of the sea stopping ('+n+')');
 near(sim.sea,S.BEACH.sea,1e-9,'the sea is back at rest');});

ok('5 bounded cost',()=>{const time=g=>{const sim=S.createSandSim(g);sim.tower(8,8);sim.startWaves(2,0);const t=[];for(let k=0;k<4;k++){const a=performance.now();for(let i=0;i<300;i++)sim.step(1/30);t.push((performance.now()-a)/300);}return t;};
 const fine=time(S.GRID_FINE),light=time(S.GRID_LIGHT);assert.ok(fine[3]<fine[0]*2.5+.5,'a step does not get slower as the waves go on');assert.ok(light[3]<fine[3],'the light grid is cheaper');assert.ok(fine[3]<25);
 console.log(`   step ms: fine ${fine[3].toFixed(2)}, light ${light[3].toFixed(2)}`);});

ok('6 plan: undo, reset, save',()=>{mem.clear();const spot=P.sandSpot('north-west'),sim=castle('north-west'),plan=Q.createSandPlan(sim,false);sim.sand=1e6;sim.startWaves(2,0);run(sim,40);
 const stroke=f=>{plan.begin();const r=f();plan.end(r!==null&&!Number.isNaN(r));};const v=sim.volume(),t=up(sim),w0=water(sim);
 // undo in the middle of a wave: the stroke goes, the sea's work stays, the waves go on
 sim.bigWave();run(sim,3);stroke(()=>sim.tower(8,6));assert.equal(up(sim),t+1);assert.equal(plan.mine,true);run(sim,1);const wa=water(sim),lost=sim.lost;assert.equal(plan.undo(),true);
 finite(sim);assert.ok(water(sim)<=wa+1e-6&&water(sim)>wa*.7,'undo makes no water');assert.ok(up(sim)<=t&&!sim.towers.some(q=>Math.hypot(q.x-8,q.z-6)<.1));assert.equal(sim.waves,true);assert.equal(plan.mine,false);assert.ok(Math.abs(sim.volume()+sim.lost-v)<.25,'only that stroke is undone');
 stroke(()=>{for(let i=0;i<6;i++)sim.dig(8,6,.42,.06);return 1;});const c=Math.floor(6/sim.cell)*sim.grid.cols+Math.floor(8/sim.cell),low=sim.h[c];plan.undo();assert.ok(sim.h[c]>low+.1,'an undone hole is filled');run(sim,2);finite(sim);
 // a wall, then a lot of sea: what is saved is the castle as built
 stroke(()=>sim.wall(7,7.5,9,7.5,'m'));const built=Float32Array.from(plan.castle.h);sim.bigWave();run(sim,8);sim.bigWave();run(sim,5);assert.deepEqual(plan.castle.h,built,'the sea never touches the plan');assert.ok(plan.missing()>Q.MEND_FROM);
 P.saveSpot(sim,spot,plan.castle);const saved=JSON.parse(mem.get(P.SAND_SAVE_KEY)).spots['north-west'];assert.ok(!('s' in saved));const b=S.createSandSim(S.GRID_LIGHT);assert.equal(P.loadSpot(b,spot),true);let vol=0;for(let i=0;i<built.length;i++)vol+=built[i]-sim.base[i];near(b.volume(),vol*sim.cell*sim.cell,.05,'loaded = as built, not the ruin');assert.equal(b.towers.length,4,'every tower is back');
 // reset in the middle of a wave mends; undo of the reset; reset with nothing to mend = the shape this beach started with
 const ruin=sim.h.slice(),wb=water(sim);assert.equal(plan.reset(spot.preset),'mended');finite(sim);assert.ok(water(sim)<=wb+1e-6,'reset makes no water');assert.deepEqual(sim.h,built);assert.equal(up(sim),4);assert.equal(sim.waves,true);
 plan.undo();assert.deepEqual(sim.h,ruin,'reset can be undone');plan.reset(spot.preset);assert.equal(plan.reset(spot.preset),'fresh');assert.equal(plan.mine,false);near(sim.volume(),castle('north-west').volume(),1e-3,'the first shape');plan.undo();assert.equal(plan.mine,true);assert.deepEqual(sim.h,built);run(sim,20);finite(sim);
 // other grid, preview, old saves (with sand and best), broken saves
 const f=S.createSandSim(S.GRID_FINE);assert.equal(P.loadSpot(f,spot),true);near(f.volume(),b.volume(),b.volume()*.15,'the fine grid shows the same castle');assert.ok(P.previewField(spot).towers.length>=3);assert.ok(mem.get(P.SAND_SAVE_KEY).length<40000);
 saved.s=.35;saved.b=4;delete saved.w;mem.set(P.SAND_SAVE_KEY,JSON.stringify({v:1,spots:{'north-west':saved},paid:{day:'d0',n:3}}));const o=S.createSandSim(S.GRID_LIGHT);assert.equal(P.loadSpot(o,spot),true,'an old save loads');near(o.volume(),b.volume(),1e-6,'the same castle');
 mem.set(P.SAND_SAVE_KEY,'{"v":1,"spots":{"north-west":{"c":3,"r":3,"h":"!!","t":[],"s":1}}}');assert.equal(P.loadSpot(S.createSandSim(S.GRID_LIGHT),spot),false,'a broken save = the coach shape');});

ok('7 spots',()=>{assert.equal(P.SAND_SPOTS.length,6);const ids=new Set(P.SAND_SPOTS.map(s=>s.id));assert.equal(ids.size,6);
 for(const s of P.SAND_SPOTS){near(Math.hypot(s.sx,s.sz),1,.01,s.id+' sea direction');assert.ok(s.title.length<=26&&s.lesson.length<=64,s.id+' text fits a phone');
  const sim=S.createSandSim(S.GRID_LIGHT);P.applyPreset(sim,s.preset);assert.equal(sim.towers.length,s.preset.towers.length,s.id+': every tower stands');
  const g=P.spotToWorld(s,8,9.5);near(g.x,s.x,1e-9,'the anchor');const sea=P.spotToWorld(s,8,3.5);near((sea.x-s.x)*s.sx+(sea.z-s.z)*s.sz,6,.01,s.id+': plot z runs inland');
  const r=P.spotToWorld(s,9,9.5),cross=(r.x-s.x)*(-s.sz)-(r.z-s.z)*(-s.sx);near(Math.abs(cross),1,.01,'x runs along the shore');}
 for(let i=0;i<P.SAND_SPOTS.length;i++)for(let j=i+1;j<P.SAND_SPOTS.length;j++)assert.ok(Math.hypot(P.SAND_SPOTS[i].x-P.SAND_SPOTS[j].x,P.SAND_SPOTS[i].z-P.SAND_SPOTS[j].z)>40,'spots are on different stretches of shore');});

ok('7b coach + coins',()=>{const R=(o={})=>({dry:true,touched:true,round:false,moat:false,fell:0,towers:3,...o});
 for(const r of [R(),R({round:true}),R({moat:true}),R({fell:1}),R({dry:false}),R({touched:false}),R({touched:false,towers:0})])for(let k=0;k<4;k++){const l=P.coachLine(r,k);assert.ok(l.length>20&&l.length<=66,'one short line: '+l);assert.ok(!/left|right|conceded|lost|bucket|out of sand/i.test(l),l);}
 // idling never pays; building pays once, then only after building again
 mem.clear();const sim=castle('north-west'),plan=Q.createSandPlan(sim,false);sim.sand=1e6;assert.equal(P.earned(R(),plan.fresh),false,'nothing built');sim.startWaves(2,0);plan.begin();sim.wall(7,7.5,9,7.5,'m');plan.end(true);assert.ok(P.earned(R(),plan.fresh));assert.equal(P.earned(R({dry:false}),plan.fresh),false);assert.equal(P.earned(R({touched:false}),plan.fresh),false);
 plan.undo();assert.equal(P.earned(R(),plan.fresh),false,'built and undone does not count');plan.begin();sim.wall(7,7.5,9,7.5,'m');plan.end(true);plan.rewarded();assert.equal(P.earned(R(),plan.fresh),false,'paid once');
 sim.bigWave();let got=null;run(sim,12,()=>{got=sim.takeReport()??got;});assert.ok(got&&got.touched,'the sim reports a bigger wave');
 assert.equal(P.takePaidRun('d1'),true);assert.equal(P.takePaidRun('d1'),true);assert.equal(P.takePaidRun('d1'),true);assert.equal(P.takePaidRun('d1'),false,'3 a day');assert.equal(P.takePaidRun('d2'),true);
 assert.equal(P.firstVisit(),true);P.handSeen();assert.equal(P.firstVisit(),false,'the hand shows on the first visit only');});

ok('8 dark + first load',()=>{assert.equal(L.lagOn('sand',''),false);assert.equal(L.lagOn('sand','?lag_sand=1'),true);assert.equal(L.lagOn('sand','?lag_sand=0'),false);assert.ok(L.LAG_DEFAULT_OFF.includes('sand'));
 const town=fs.readFileSync(path.join(ROOT,'components/Town.tsx'),'utf8'),lazy=fs.readFileSync(path.join(ROOT,'lib/town/sandLazy.ts'),'utf8');
 assert.ok(!/from '@\/lib\/sand\//.test(town)&&!/components\/sand/.test(town),'Town never imports the game');assert.equal((town.match(/sandLazy/g)||[]).length,1);
 assert.ok(/if\(lagOn\('sand'\)\)void import\('\.\.\/sand\/sandIsland'\)/.test(lazy),'the island side loads behind the switch only');assert.ok(!/^import (?!type)[^;]*from '\.\.\/sand/m.test(lazy),'no static import of the game in the hook');
 for(const f of ['lib/sand/sandSim.ts','lib/sand/sandSpots.ts','lib/sand/sandSea.ts','lib/sand/sandPlan.ts'])assert.ok(!/from 'three'|document\.|window\./.test(fs.readFileSync(path.join(ROOT,f),'utf8')),f+' stays pure');});

ok('9 GPU tier: format + ground',()=>{const D=require(path.join(ROOT,'lib/sand/sandDetail.ts'));
 const caps=(o)=>({webgl2:true,colorFloat:true,colorHalf:true,floatLinear:true,...o});
 assert.equal(D.pickDetailFormat(caps({})),'float');assert.equal(D.pickDetailFormat(caps({floatLinear:false})),'half','float targets but no float filtering: half');
 assert.equal(D.pickDetailFormat(caps({colorFloat:false})),'half','iOS-style: half-float targets only');assert.equal(D.pickDetailFormat(caps({colorFloat:false,colorHalf:false})),null,'no renderable float: CPU path');
 assert.equal(D.pickDetailFormat(caps({webgl2:false})),null,'WebGL1: CPU path');assert.equal(D.pickDetailFormat(caps({}),'half'),'half');assert.equal(D.pickDetailFormat(caps({}),'0'),null);
 assert.ok(16/D.DETAIL_FINE.cols<=.04&&16/D.DETAIL_ULTRA.cols>=.02&&16/D.DETAIL_ULTRA.cols<=.025,'fine cells 2-4 cm');
 // the GLSL ground, evaluated as JS, equals the sim's
 const js=D.GROUND_GLSL.replace(/float (\w+)\(vec2 p\)\{/g,'function $1(p){').replace(/float t=/,'let t=').replace(/\bsin\(/g,'Math.sin(').replace(/\bmin\(/g,'Math.min(').replace(/\bmax\(/g,'Math.max(')
  .replace(/clamp\(([^;]*),0\.,1\.\)/,'Math.min(1,Math.max(0,$1))').replace(/(\d)\.(?!\d)/g,'$1');
 const g=new Function(js+';return groundAt;')();for(let k=0;k<400;k++){const x=Math.random()*16,z=Math.random()*12;near(g({x,y:z}),S.groundAt(x,z),1e-6,'GLSL ground = sim ground');}
 for(const [x,z] of [[0,5],[16,5],[8,0],[8,12],[.5,6]])assert.ok(Math.abs(S.relief(x,z))<.012,'relief fades at the rim');
 let spread=0;for(let x=2;x<14;x+=.25){let z=4;while(S.groundAt(x,z)<.3&&z<11)z+=.01;spread=Math.max(spread,z);}let lo=99;for(let x=2;x<14;x+=.25){let z=4;while(S.groundAt(x,z)<.3&&z<11)z+=.01;lo=Math.min(lo,z);}
 assert.ok(spread-lo>.2,`a still water line on the beach meanders (${(spread-lo).toFixed(2)} m), it is not ruler-straight`);});

ok('10 half float: detail kernel mirror',()=>{
 const f16=v=>{if(!Number.isFinite(v)||v===0)return v;const a=Math.abs(v);if(a<6.103515625e-5)return Math.round(v/5.960464477539063e-8)*5.960464477539063e-8;const q=Math.pow(2,Math.floor(Math.log2(a))-10);return Math.round(v/q)*q;};
 const run=(half,underWater)=>{const C=96,R=72,cell=16/512,n=C*R,rd=half?f16:v=>Math.fround(v);let d=new Float32Array(n),pk=new Float32Array(n);
  for(let z=0;z<R;z++)for(let x=0;x<C;x++){const r=Math.hypot(x-48,z-36)*cell;if(r<.42){d[z*C+x]=rd(.85);pk[z*C+x]=1;}}// a bucket tower, 85 cm
  const g=(x,z)=>rd(S.groundAt(4+x*cell,6+z*cell)),dt=1/30,tan=(p,u)=>p>.5?(u?1.5:3.2):u?.55:.68;let v0=0;for(const v of d)v0+=v;
  for(let s=0;s<240;s++){const out=new Float32Array(n),opk=new Float32Array(pk);
   for(let z=0;z<R;z++)for(let x=0;x<C;x++){const i=z*C+x,h=d[i]+g(x,z);let dh=0,landed=0;
    for(const [ox,oz] of [[-1,0],[1,0],[0,-1],[0,1]]){const X=x+ox,Z=z+oz;if(X<0||X>=C||Z<0||Z>=R)continue;const j=Z*C+X,hn=d[j]+g(X,Z),diff=hn-h,ad=Math.abs(diff);if(ad<.5*cell)continue;
     const hi=diff>0,T=tan(hi?pk[j]:pk[i],underWater)*cell;if(ad<=T)continue;const m=Math.min((ad-T)*.2,(ad-T)*(underWater?2.4:6)*dt*2);dh+=hi?m:-m;if(hi)landed+=m;}
    out[i]=rd(d[i]+dh);if(landed>.0015)opk[i]=Math.min(opk[i],.35);if(underWater)opk[i]=Math.max(0,opk[i]-.42*dt);}
   d=out;pk=opk;}
  let v1=0,top=0,bad=0,foot=0;for(const v of d){v1+=v;top=Math.max(top,v);if(v>.02)foot++;if(!Number.isFinite(v))bad++;}return {drift:Math.abs(v1-v0)/v0,top,bad,foot};};
 const fd=run(false,false),hd=run(true,false),hw=run(true,true);
 assert.equal(hd.bad+hw.bad,0,'no NaN / Inf in half float');assert.ok(hd.drift<.01,'half float conserves sand (drift '+hd.drift.toFixed(4)+')');assert.ok(hw.drift<.01,'also while slumping');
 assert.ok(hd.top>.8,'a dry packed tower stands in half float ('+hd.top.toFixed(3)+')');near(hd.top,fd.top,.01,'half = float for a standing tower');
 assert.ok(hw.foot>hd.foot*1.03&&hw.top<hd.top,'under water the tower slumps: its foot spreads ('+hd.foot+' -> '+hw.foot+' cells; the 12.5 cm sim + the coupling carry the macro collapse)');});

console.log(`sand-sim: ${passed} checks passed`);
