#!/usr/bin/env node
// sand-sim (SANDCASTLE, Dec 21 2026, switch lag_sand; _recovery-nov20/SANDCASTLE-PLAN.md): the sand + water model (lib/sand/sandSim.ts),
// the spots / coach / save (lib/sand/sandSpots.ts) and the first-load rule, in Node (no three.js, no DOM).
//  1. tools conserve sand: what a tower / wall / pile adds leaves your pile, what the spade digs comes back (part of it lands round the hole)
//  2. waves conserve sand: field + sediment + washed-out-to-sea is constant; only built sand is ever lost; every value stays finite
//  3. the football lesson holds: no defence concedes ('none'), the Back four's gap is found ('gap', middle), thin walls wash away,
//     a compact thick U keeps a clean sheet INSIDE the sand budget, the same U built wider cannot afford it and concedes
//  4. sleep: calm sea = asleep (step() false, nothing changes); a tool or a wave set wakes it; it sleeps again after the waves
//  5. bounded cost: a step's time does not grow over a wave set; the light grid is cheaper than the fine one
//  6. save: a castle survives save -> load, also onto the other grid; a broken save falls back to the coach's shape
//  7. spots: 6 shores, unit sea directions, every coach shape builds, every coach line is short
//  8. dark: lag_sand is default OFF; Town imports only lib/town/sandLazy (a dynamic import behind the switch)
// Run: node tests/sand-sim.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),Module=require('module'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..');
const orig=Module._resolveFilename;Module._resolveFilename=function(id,...r){if(id.startsWith('@/'))id=path.join(ROOT,id.slice(2));return orig.call(this,id,...r);};
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,f);
const mem=new Map();globalThis.localStorage={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>{mem.set(k,String(v));},removeItem:k=>{mem.delete(k);}};
const S=require(path.join(ROOT,'lib/sand/sandSim.ts')),P=require(path.join(ROOT,'lib/sand/sandSpots.ts')),L=require(path.join(ROOT,'lib/lagSwitches.ts'));
let passed=0;const ok=(name,fn)=>{try{fn();passed++;}catch(e){console.error('FAIL',name);throw e;}};
const near=(a,b,tol,msg)=>assert.ok(Math.abs(a-b)<=tol,`${msg}: ${a} vs ${b}`);
const waves=sim=>{sim.startWaves();let n=0;while(sim.waves&&n<4000){sim.step(1/30);n++;}assert.ok(n<4000,'the wave set ends');return sim.result;};
const U=(size,half,front,moat)=>sim=>{const a=[8-half,front+.4],b=[8,front],c=[8+half,front+.4];
 if(moat)for(let pass=0;pass<4;pass++)for(let x=8-half-.6;x<=8+half+.6;x+=.2)sim.dig(x,front-1.1,.42,.09);
 return [sim.tower(a[0],a[1]),sim.tower(b[0],b[1]),sim.tower(c[0],c[1]),sim.wall(a[0],a[1],b[0],b[1],size),sim.wall(b[0],b[1],c[0],c[1],size),sim.wall(a[0],a[1],a[0]-.2,11.4,size),sim.wall(c[0],c[1],c[0]+.2,11.4,size)];};

ok('1 tools conserve sand',()=>{const sim=S.createSandSim(S.GRID_FINE);near(sim.volume(),0,1e-6,'a fresh beach');
 const step=(name,f)=>{const v=sim.volume(),s=sim.sand,r=f();assert.ok(r!==null&&!Number.isNaN(r),name+' was done');near(sim.volume()-v,s-sim.sand,3e-3,name+': field change = pile change');return r;};
 assert.ok(step('tower',()=>sim.tower(6,8))>.3);assert.ok(step('wall',()=>sim.wall(6,8,9,8.2,'m'))>.3);assert.ok(step('pile',()=>sim.pile(10,9,.42,.2))>0);
 const d=step('dig',()=>sim.dig(8,6.5,.42,.2));assert.ok(d<0,'digging gives sand back');
 const v=sim.volume();assert.equal(sim.smooth(6,8,.6,.5),0);near(sim.volume(),v,2e-3,'smoothing keeps the sand');
 assert.equal(sim.tower(8,10.2),null,'no tower on the goal');assert.equal(sim.tower(8,2),null,'no tower in the sea');assert.equal(sim.tower(6.1,8.05),null,'no tower inside a tower');
 sim.sand=.05;assert.ok(Number.isNaN(sim.tower(11,8)),'not enough sand = NaN, nothing built');assert.equal(sim.towers.length,1);
 const snap=sim.snapshot();sim.dig(6,8,.42,.3);sim.restore(snap);near(sim.volume(),v,2e-3,'undo restores the field');});

ok('2 waves conserve sand',()=>{const sim=S.createSandSim(S.GRID_FINE);P.applyPreset(sim,P.sandSpot('north-east').preset);const v0=sim.volume();
 sim.startWaves();let n=0;while(sim.waves&&n<4000){sim.step(1/30);n++;if(n%40===0)near(sim.volume()+sim.lost,v0,4e-3,'field + sediment + washed out at step '+n);}
 assert.ok(sim.lost>=0&&sim.lost<v0,'only built sand is lost');
 for(const a of [sim.h,sim.w,sim.wet,sim.foam,sim.vel])for(let i=0;i<a.length;i++)if(!Number.isFinite(a[i]))assert.fail('a value is not finite');
 for(let i=0;i<sim.w.length;i++){assert.ok(sim.w[i]>=0,'water depth >= 0');assert.ok(sim.h[i]>=sim.base[i]-.43,'never below the dig floor');}
 const bare=S.createSandSim(S.GRID_FINE);waves(bare);near(bare.volume(),0,1e-4,'the beach itself does not wash away');assert.equal(bare.lost,0);});

ok('3 the football lesson',()=>{
 const run=build=>{const sim=S.createSandSim(S.GRID_FINE);const r=build(sim);return {sim,built:r,res:waves(sim)};};
 const bare=run(()=>{}).res;assert.equal(bare.cause,'none');assert.ok(bare.held<S.WAVES.length&&bare.held>=1,'a bare beach holds the first small wave, then concedes');
 const four=run(sim=>P.applyPreset(sim,P.sandSpot('north-west').preset)).res;assert.equal(four.cause,'gap');assert.equal(four.side,'middle');assert.ok(four.conceded!==null);
 const low=run(sim=>P.applyPreset(sim,P.sandSpot('north-east').preset)).res;assert.ok(low.conceded!==null&&(low.cause==='washed'||low.cause==='over'),'thin walls do not hold: '+low.cause);
 const moat=run(sim=>P.applyPreset(sim,P.sandSpot('coral-cay').preset)).res;assert.equal(moat.moat,true,'the moat is seen holding water');assert.ok(moat.conceded!==null);
 const good=run(U('l',1.5,8.4,true));assert.ok(good.built.every(x=>x!==null&&!Number.isNaN(x)),'compact + thick fits the budget');assert.equal(good.res.cause,'held');assert.equal(good.res.held,S.WAVES.length);assert.equal(P.sandCoins(good.res),S.WAVES.length+1);
 const wide=run(U('l',3.4,7.2,false));assert.ok(wide.built.some(x=>Number.isNaN(x)),'the same shape built wide and high runs out of sand');assert.ok(wide.res.conceded!==null,'and concedes');
 for(const r of [bare,four,low,moat,good.res,wide.res]){const c=P.coachLine(r);assert.ok(c.head.length>5&&c.line.length>30&&c.line.length<=170,'a short coach line: '+c.line.length);}});

ok('4 sleep',()=>{const sim=S.createSandSim(S.GRID_LIGHT);let n=0;while(!sim.asleep&&n<200){sim.step(1/30);n++;}assert.ok(sim.asleep&&n<=90,'a calm sea is asleep within 3 s ('+n+' steps)');
 const h=sim.h.slice(),w=sim.w.slice(),steps=sim.steps;for(let i=0;i<50;i++)assert.equal(sim.step(1/30),false);assert.equal(sim.steps,steps);assert.deepEqual(sim.h,h);assert.deepEqual(sim.w,w);
 sim.tower(8,8);assert.equal(sim.asleep,false,'a tool wakes it');n=0;while(!sim.asleep&&n<200){sim.step(1/30);n++;}assert.ok(sim.asleep);
 sim.startWaves();assert.equal(sim.asleep,false,'a wave set wakes it');waves(sim);n=0;while(!sim.asleep&&n<900){sim.step(1/30);n++;}assert.ok(sim.asleep,'asleep again within 30 s of the last wave ('+n+')');
 near(sim.sea,S.BEACH.sea,1e-9,'the sea is back at rest');});

ok('5 bounded cost',()=>{const time=g=>{const sim=S.createSandSim(g);sim.tower(8,8);sim.startWaves();for(let i=0;i<30;i++)sim.step(1/30);const a=performance.now();for(let i=0;i<150;i++)sim.step(1/30);const first=(performance.now()-a)/150;
  const b=performance.now();for(let i=0;i<150;i++)sim.step(1/30);return {first,second:(performance.now()-b)/150};};
 const fine=time(S.GRID_FINE),light=time(S.GRID_LIGHT);
 assert.ok(fine.second<fine.first*2.5+.5,'a step does not get slower as the waves go on');assert.ok(light.second<fine.second,'the light grid is cheaper');assert.ok(fine.second<25,'a fine step stays far inside a frame even on a loaded machine: '+fine.second.toFixed(2)+' ms');
 console.log(`   step ms: fine ${fine.second.toFixed(2)}, light ${light.second.toFixed(2)}`);});

ok('6 save',()=>{mem.clear();const spot=P.sandSpot('summit'),a=S.createSandSim(S.GRID_FINE);assert.equal(P.loadSpot(a,spot),false,'nothing saved: the coach shape');near(a.volume(),0,1e-6,'Summit is empty');
 U('l',1.5,8.4,false)(a);const v=a.volume(),t=a.towers.length,s=a.sand;P.saveSpot(a,spot,4);assert.ok(mem.get(P.SAND_SAVE_KEY).length<40000,'one spot stays small');
 const b=S.createSandSim(S.GRID_FINE);assert.equal(P.loadSpot(b,spot),true);near(b.volume(),v,.03,'same castle');assert.equal(b.towers.length,t);near(b.sand,s,.002,'same pile');assert.equal(P.spotBest('summit'),4);
 const c=S.createSandSim(S.GRID_LIGHT);assert.equal(P.loadSpot(c,spot),true);near(c.volume(),v,v*.15,'the light grid shows the same castle');assert.ok(c.towers.length>=t-1);
 const f=P.previewField(spot);assert.ok(f.towers.length===t&&Math.max(...f.bump)>.5,'the island preview sees it');
 mem.set(P.SAND_SAVE_KEY,'{"v":1,"spots":{"summit":{"c":3,"r":3,"h":"!!","t":[],"s":1}}}');const d=S.createSandSim(S.GRID_LIGHT);assert.equal(P.loadSpot(d,spot),false,'a broken save = the coach shape');
 mem.clear();assert.equal(P.takePaidRun('d1'),true);assert.equal(P.takePaidRun('d1'),true);assert.equal(P.takePaidRun('d1'),true);assert.equal(P.takePaidRun('d1'),false,'3 paid runs a day');assert.equal(P.takePaidRun('d2'),true);});

ok('7 spots',()=>{assert.equal(P.SAND_SPOTS.length,6);const ids=new Set(P.SAND_SPOTS.map(s=>s.id));assert.equal(ids.size,6);
 for(const s of P.SAND_SPOTS){near(Math.hypot(s.sx,s.sz),1,.01,s.id+' sea direction');assert.ok(s.title.length<=26&&s.lesson.length<=64,s.id+' text fits a phone');
  const sim=S.createSandSim(S.GRID_LIGHT);P.applyPreset(sim,s.preset);assert.equal(sim.towers.length,s.preset.towers.length,s.id+': every tower stands');near(sim.sand,s.preset.sand,1e-9,'sand to fix it with');
  const g=P.spotToWorld(s,8,9.5);near(g.x,s.x,1e-9,'the anchor');const sea=P.spotToWorld(s,8,3.5);near((sea.x-s.x)*s.sx+(sea.z-s.z)*s.sz,6,.01,s.id+': plot z runs inland');
  const r=P.spotToWorld(s,9,9.5),cross=(r.x-s.x)*(-s.sz)-(r.z-s.z)*(-s.sx);near(Math.abs(cross),1,.01,'x runs along the shore');}
 for(let i=0;i<P.SAND_SPOTS.length;i++)for(let j=i+1;j<P.SAND_SPOTS.length;j++)assert.ok(Math.hypot(P.SAND_SPOTS[i].x-P.SAND_SPOTS[j].x,P.SAND_SPOTS[i].z-P.SAND_SPOTS[j].z)>40,'spots are on different stretches of shore');});

ok('8 dark + first load',()=>{assert.equal(L.lagOn('sand',''),false);assert.equal(L.lagOn('sand','?lag_sand=1'),true);assert.equal(L.lagOn('sand','?lag_sand=0'),false);assert.ok(L.LAG_DEFAULT_OFF.includes('sand'));
 const town=fs.readFileSync(path.join(ROOT,'components/Town.tsx'),'utf8'),lazy=fs.readFileSync(path.join(ROOT,'lib/town/sandLazy.ts'),'utf8');
 assert.ok(!/from '@\/lib\/sand\//.test(town)&&!/components\/sand/.test(town),'Town never imports the game');assert.equal((town.match(/sandLazy/g)||[]).length,1);
 assert.ok(/if\(lagOn\('sand'\)\)void import\('\.\.\/sand\/sandIsland'\)/.test(lazy),'the island side loads behind the switch only');assert.ok(!/^import (?!type)[^;]*from '\.\.\/sand/m.test(lazy),'no static import of the game in the hook');
 for(const f of ['lib/sand/sandSim.ts','lib/sand/sandSpots.ts'])assert.ok(!/from 'three'|document\.|window\./.test(fs.readFileSync(path.join(ROOT,f),'utf8')),f+' stays pure');});

console.log(`sand-sim: ${passed} checks passed`);
