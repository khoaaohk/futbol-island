#!/usr/bin/env node
// sand-tools (SAND-4, Dec 21 2026, switch lag_sand): the building tools of the sand castle (lib/sand/sandSim.ts), in Node.
//  1. balance: whatever the tools do, volume() + lost = added; sand never runs out, no tool refuses for lack of it
//  2. dabs along a path = one even groove / ridge: the same depth whether the pointer moved slowly or fast
//  3. the spade throws its rim to its sides only: the groove's floor stays clean
//  4. a wall: even top, battlements run on round corners, it rises from the start of the line, ends at full height, closes a shape
//  5. a standing wall is not cut or filled by a second one across it; undo in the middle of a rise is a whole step
//  6. nothing moves by itself: a dry castle keeps its shape for 30 s
//  7. nearest place: beside the goal, in the shallow water; far out at sea nothing happens
//  8. smoothing keeps the sand and flattens a heap; piling stops gently at the height limit
//  9. a line with a child's wobble needs few pieces; joined pieces are found again after a save's rounding
// 10. the GPU stamp (sandDetail.ts) takes every shape constant from the sim (no second copy to drift)
// 11. sandPlan.ts records a dab in a small square only: undo still takes every grain back
// 12. digging beside a dry wall or tower never fells it (all grids, moats .5 to 1.2 m in front); a dig that starts on it does cut it
// 13. a pile in front of the castle keeps over half its height through two natural waves (no gentle start), 3 seas, 2 grids
// 14. washed-away stretches of wall no longer guide or snap; a flag without a mound tips over and a later wave takes it
// 15. (SAND-24) the second kinds: a small tower has its own size, gap and foot, stands whole on every grid, on a wall too, goes back with Undo;
//     a small shovel opens a wall in two strokes and leaves a narrower groove, a handful is less than a hill; an old save's towers are full size
// Run: node tests/sand-tools.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),Module=require('module'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..');
const orig=Module._resolveFilename;Module._resolveFilename=function(id,...r){if(id.startsWith('@/'))id=path.join(ROOT,id.slice(2));return orig.call(this,id,...r);};
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,f);
const S=require(path.join(ROOT,'lib/sand/sandSim.ts'));
let passed=0;const ok=(name,fn)=>{try{fn();passed++;}catch(e){console.error('FAIL',name);throw e;}};
const near=(a,b,tol,msg)=>assert.ok(Math.abs(a-b)<=tol,`${msg}: ${a} vs ${b}`);
const GRIDS=[S.GRID_LIGHT,S.GRID_FINE,S.GRID_ULTRA];
const up=(sim,x,z)=>{const {cols,rows}=sim.grid,u=x/sim.cell-.5,v=z/sim.cell-.5,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,at=k=>sim.h[k]-sim.base[k],k=j*cols+i;return (at(k)*(1-a)+at(k+1)*a)*(1-b)+(at(k+cols)*(1-a)+at(k+cols+1)*a)*b;};
const balance=(sim,msg)=>near(sim.volume()+sim.lost,sim.added,2e-3,msg);
/** dabs along x at `gap` metres, each worth its share of one pass (what sandRoom.ts work() does) */
const pass=(sim,tool,x0,x1,z,gap,deep=.2,r=.42)=>{const n=Math.round((x1-x0)/gap);for(let i=0;i<n;i++)sim[tool](x0+(i+.5)*gap,z,r,deep/(1.067*r)*gap,1,0);};
const spread=a=>Math.max(...a)-Math.min(...a);

ok('1 balance',()=>{for(const g of GRIDS){const sim=S.createSandSim(g);let k=7;const rnd=()=>(k=(k*16807)%2147483647)/2147483647;
  for(let i=0;i<220;i++){const x=1+rnd()*14,z=2+rnd()*9,t=i%5;const r=t===0?sim.dig(x,z,.42,rnd()*.3,rnd()<.5?1:0,0):t===1?sim.pile(x,z,.42,rnd()*.4):t===2?sim.smooth(x,z,.6,1):t===3?sim.tower(x,z):sim.wallPath([[x,z],[x+rnd()*3-1,z+rnd()*2-1]],'m',i%2?.4:0);
   assert.ok(r===null||Number.isFinite(r),'never NaN (= never "out of sand")');sim.rise(.05);if(i%3===0)sim.step(1/30);}
  sim.settle();balance(sim,'after 220 random strokes');}});

ok('2 the same groove at any speed',()=>{for(const g of GRIDS)for(const tool of ['dig','pile']){const mids=[.01,.05,.105].map(gap=>{const sim=S.createSandSim(g);pass(sim,tool,4,12,7,gap);const line=[];for(let x=5;x<=11;x+=.04)line.push(up(sim,x,7));
    assert.ok(spread(line)<.02,`${tool} ${g.cols}: one even ${tool==='dig'?'groove':'ridge'} (${spread(line).toFixed(4)} m)`);return line.reduce((a,b)=>a+b,0)/line.length;});
   assert.ok(spread(mids)<.01,tool+': as deep with 1 cm steps as with 10 cm steps '+mids.map(v=>v.toFixed(3)));near(Math.abs(mids[0]),.2,.03,tool+': one pass is 20 cm');}});

ok('3 the rim',()=>{const sim=S.createSandSim(S.GRID_FINE);pass(sim,'dig',4,12,7,.05);assert.ok(up(sim,8,7.52)>.01&&up(sim,8,6.48)>.01,'sand on both sides');assert.ok(up(sim,8,7)<-.17,'a clean floor');balance(sim,'dig');});

ok('4 a wall',()=>{for(const g of GRIDS)for(const size of ['s','m','l']){const sim=S.createSandSim(g),line=[];for(let i=0;i<=60;i++)line.push([4+i*.1,6.5]);sim.wallPath(line,size,.6);assert.equal(sim.walls.length,1,'a straight line is one piece');
  sim.rise(.2);assert.ok(up(sim,4.3,6.5)>S.WALLS[size].h*.4&&up(sim,9.7,6.5)<.02,'it rises from where the line began');let n=0;while(sim.rise(1/60))n++;assert.equal(sim.rising,0);balance(sim,'a risen wall');
  const top=[];for(let x=4.4;x<=9.6;x+=.05)top.push(up(sim,x,6.5));assert.ok(spread(top)<.06,`${size} on ${g.cols}: an even top (${spread(top).toFixed(3)})`);assert.ok(Math.max(...top)>S.WALLS[size].h*.85,'full height '+Math.max(...top).toFixed(2));}
 // battlements only with the GPU layer; closed square: the phase closes on a merlon
 const sq=[[6,6],[10,6],[10,9],[6,9],[6,6]].map((p,i,a)=>[p[0],p[1],...(a[i+1]||p),'m']).slice(0,4),ph=S.wallPhase(sq);near(S.crenAt(ph[0][0]),S.CREN,1e-9,'starts on a merlon');near(S.crenAt(ph[3][1]),S.CREN,1e-6,'ends on one: no seam');for(let i=1;i<4;i++)near(ph[i][0],ph[i-1][1],1e-9,'runs on round the corner');});

ok('5 crossing, undo',()=>{const sim=S.createSandSim(S.GRID_FINE);sim.setHook({tower(){},wall(){},dig(){},pile(){},smooth(){},replaced(){},snapshot(){}});sim.wall(5,7,11,7,'m');const a=[];for(let x=5.5;x<=10.5;x+=.125)a.push(up(sim,x,7));
 sim.wall(8,5,8,9,'m');let k=0;for(let x=5.5;x<=10.5;x+=.125,k++)if(Math.abs(x-8)<.1)near(up(sim,x,7),a[k],.05,'the standing top is left alone');
 const before=sim.snapshot();sim.wallPath([[5,9],[7,9.2]],'m',.5);sim.rise(.1);assert.equal(sim.rising,1);const mid=sim.snapshot();assert.equal(sim.rising,0,'a snapshot finishes the rise');assert.ok(mid.walls.length===before.walls.length+1);
 sim.wallPath([[4,9],[5,8]],'m',.5);sim.rise(.1);sim.restore(before,true);assert.equal(sim.rising,0);assert.deepEqual(sim.h,before.h,'undo takes the whole wall');balance(sim,'after an undo');});

ok('6 a dry castle stands still',()=>{for(const g of GRIDS){const sim=S.createSandSim(g);sim.wallPath([[6,8.6],[6,5.8],[10,5.8],[10,8.6]],'m');for(const [x,z] of [[6,5.8],[10,5.8],[7.6,7.3]])sim.tower(x,z);for(let i=0;i<30;i++)sim.step(1/30);const a=sim.h.slice();
  for(let i=0;i<900;i++){sim.wake();sim.step(1/30);}let m=0;for(let i=0;i<a.length;i++)m=Math.max(m,Math.abs(a[i]-sim.h[i]));assert.ok(m<.02,`${g.cols}: at most 2 cm in 30 s (${m.toFixed(4)})`);for(const t of sim.towers)assert.ok(t.alive&&sim.towerHealth(t)>.9,'towers whole: '+sim.towerHealth(t).toFixed(2));}});

ok('7 forgiving places',()=>{const sim=S.createSandSim(S.GRID_FINE);assert.ok(sim.tower(S.GOAL.x+.4,S.GOAL.z)!==null,'a tap by the ball builds beside it');const t=sim.towers[0];assert.ok(sim.canAdd(t.x,t.z));for(const [x,z] of [[7.4,8.5],[9,8.5],[8,7.9]]){const s=S.createSandSim(S.GRID_FINE);assert.ok(s.tower(x,z)!==null);assert.ok(s.towerHealth(s.towers[0])>.97,'a whole tower beside the goal');}
 assert.ok(sim.tower(6,2.5)!==null,'in shallow water');near(sim.towers[1].g,S.groundAt(6,2.5),.05,'from the ground under the water');assert.equal(sim.tower(8,-1.5),null,'far out: nothing');
 assert.ok(sim.tower(10,7)!==null&&sim.tower(10.6,7)!==null&&sim.wall(9,7,12,7,'m')!==null,'close together and across a wall');
 {const [a,b]=sim.towers.slice(-2);const d=Math.hypot(a.x-b.x,a.z-b.z);assert.ok(d>=S.TOWER_GAP-1e-6&&d<S.TOWER_GAP+.1,'side by side, not into each other: '+d.toFixed(2));}});

ok('8 smooth and pile',()=>{for(const g of GRIDS){const sim=S.createSandSim(g);sim.pile(8,7,.42,.4);const v=sim.volume(),top=up(sim,8,7);for(let i=0;i<8;i++)sim.smooth(8,7,.6,1);near(sim.volume(),v,1e-5,'sand kept');assert.ok(up(sim,8,7)<top*.6,'flatter: '+top.toFixed(2)+' -> '+up(sim,8,7).toFixed(2));
  let last=0,step=1;for(let i=0;i<900;i++){sim.pile(5,7,.42,.01);const y=up(sim,5,7);assert.ok(y-last<=step+1e-6);last=y;}assert.ok(last<=1.2501&&last>1.1,'up to the limit: '+last.toFixed(2));balance(sim,'pile');}});

ok('9 lines',()=>{const wob=[];for(let i=0;i<=200;i++)wob.push([4+i*.04,7+.005*Math.sin(i*1.3)]);assert.ok(S.simplify(wob,.012).length<=3,'half a cm of wobble is straight');
 const c=[];for(let i=0;i<=300;i++)c.push([8+2.5*Math.cos(i/300*6.2),5+2*Math.sin(i/300*6.2)]);const sim=S.createSandSim(S.GRID_FINE);sim.wallPath(c,'m');assert.ok(sim.walls.length<=S.WALL_PIECES);sim.wallPath([[c[300][0],c[300][1]],[5,7.9]],'m');
 assert.equal(S.wallRuns(sim.walls).length,2,'a wall that starts where another ended is its own wall');const saved=sim.walls.map(w=>[...w.slice(0,4).map(v=>+v.toFixed(2)),w[4]]);assert.equal(S.wallRuns(saved).length,2,'also after a save');});

ok('10 one formula',()=>{const f=fs.readFileSync(path.join(ROOT,'lib/sand/sandDetail.ts'),'utf8'),stamp=f.slice(f.indexOf('const STAMP='),f.indexOf('const FROM_COARSE='));
 for(const n of ['BUILD.x0','BUILD.x1','BUILD.z0','BUILD.digZ0','BUILD.z1','GOAL.r+.3','GOAL.r+.15','CREN','WALL_SIDE','WALL_FOOT','WALL_FRONT','TOWER_EDGE','TOWER_SIDE','TOWER_KEEP','DIG_RING.scale','DIG_RING.mid','DIG_RING.half'])assert.ok(stamp.includes('${fl('+n)||stamp.includes(n+')}'),'STAMP uses '+n);assert.ok(f.includes('${fl(UNPACK)}')&&f.includes('${fl(SOAK)}'));});

ok('11 the plan sees every grain a brush moves',()=>{const Q=require(path.join(ROOT,'lib/sand/sandPlan.ts'));for(const g of GRIDS)for(const tool of ['dig','pile','smooth']){const sim=S.createSandSim(g);sim.pile(6,7,.42,.4);sim.pile(15.5,11,.42,.2);const plan=Q.createSandPlan(sim,true),h=sim.h.slice();
  plan.begin();for(let i=0;i<30;i++)sim[tool](4+i*.4,7+(i%5)*.9,tool==='smooth'?.6:.42,tool==='smooth'?1:.1,1,0);plan.end(true);assert.ok(plan.undo());let m=0;for(let i=0;i<h.length;i++)m=Math.max(m,Math.abs(sim.h[i]-h[i]));assert.ok(m<1e-5,`${tool} ${g.cols}: undo leaves nothing behind (${m})`);}});

ok('12 a moat never fells a dry wall',()=>{const Q=require(path.join(ROOT,'lib/sand/sandSpots.ts'));for(const g of GRIDS)for(const id of ['north-west','north-east'])for(const off of [.5,.7,.9,1.2]){const sim=S.createSandSim(g);Q.applyPreset(sim,Q.sandSpot(id).preset);
  const t=[...sim.towers].sort((a,b)=>a.x-b.x),x0=t[0].x,x1=t[t.length-1].x,z=t[1].z;sim.wallPath(t.map(q=>[q.x,q.z]),'m');for(let i=0;i<60;i++)sim.step(1/30);const a=sim.h.slice(),firm=a.map((v,i)=>sim.pack[i]>.6&&v-sim.base[i]>.2?1:0);
  const n=Math.ceil((x1-x0)/.1);for(let i=0;i<=n;i++)sim.dig(x0+(x1-x0)*i/n,z-off,.46,.32/(1.067*.46)*(x1-x0)/n,1,0);for(let i=0;i<600;i++){sim.wake();sim.step(1/30);}
  let m=0,low=0;for(let i=0;i<a.length;i++){if(firm[i])m=Math.max(m,a[i]-sim.h[i]);low=Math.min(low,sim.h[i]-sim.base[i]);}assert.ok(m<=.02,`${g.cols} ${id}, moat ${off} m in front: the wall lost ${m.toFixed(3)} m in 20 s`);assert.ok(low<(off<.6?-.1:-.2),`${g.cols} ${id} ${off}: still a moat (${low.toFixed(2)})`);
  for(const q of sim.towers)assert.ok(q.alive&&sim.towerHealth(q)>.97);
  const y=up(sim,(x0+x1)/2,z);sim.dig((x0+x1)/2,z,.46,.18);assert.ok(up(sim,(x0+x1)/2,z)>y-.001,'passing over a wall leaves it');sim.dig((x0+x1)/2,z,.46,.18,0,0,true);assert.ok(up(sim,(x0+x1)/2,z)<y-.1,'a dig that starts on it cuts it');}});

ok("13 a child's pile stands a few natural waves",()=>{for(const g of [S.GRID_LIGHT,S.GRID_FINE])for(const seed of [1,2,3]){const sim=S.createSandSim(g),z=5.6;for(let k=0;k<4;k++)for(let i=0;i<12;i++)sim.pile(7.8+i*.035,z,.42,.035);for(let i=0;i<30;i++)sim.step(1/30);
  const top=()=>{let m=0;for(let a=-4;a<=4;a++)for(let b=-6;b<=6;b++)m=Math.max(m,up(sim,8+b*.1,z+a*.1));return m;},t0=top();sim.startWaves(seed,0);let hits=0,was=false;for(let i=0;i<1800&&hits<2;i++){sim.step(1/30);const now=sim.w[Math.floor((z-.5)/sim.cell)*g.cols+Math.floor(8/sim.cell)]>.02;if(was&&!now)hits++;was=now;}
  assert.ok(hits===2&&top()>t0*.5,`${g.cols}, seed ${seed}: over half its height after two waves (${t0.toFixed(2)} -> ${top().toFixed(2)})`);}});

ok('14 washed-away walls and flags',()=>{const lines=s=>S.standingLines(s.walls,(x,z)=>up(s,x,z));const sim=S.createSandSim(S.GRID_FINE);sim.wallPath([[4,6],[8,6],[12,7]],'m');near(lines(sim).length,1,0,'one whole line');near(lines(sim)[0].length,3,0,'its corner points only');
 for(let i=0;i<40;i++)sim.dig(7.2+i*.04,6.02,.42,.3,1,0,true);const l=lines(sim);assert.equal(l.length,2,'a gap in the middle breaks it');for(const q of l)for(const [x] of q)assert.ok(x<7.3||x>8.6,'nothing guides over empty sand: '+x);
 sim.reset();assert.equal(lines(sim).length,0);sim.tower(6,5);sim.tower(10,5);for(const t of sim.towers)t.alive=false;for(let i=0;i<12;i++)sim.dig(6,5,.6,.2,0,0,true);sim.startWaves(2,40);const snap=sim.snapshot();for(let i=0;i<60;i++)sim.step(1/30);
 assert.ok(sim.towers[0].tip===1&&!sim.towers[1].tip,'without a mound the flag lies, on its mound it stands');for(let i=0;i<30*90&&sim.towers.length>1;i++)sim.step(1/30);assert.ok(sim.towers.length<2,'a later wave carries it off');sim.restore(snap,true);assert.equal(sim.towers.length,2,'undo of the wave brings it back');});

ok('15 the second kinds',()=>{const K=S.SMALL_TOWER;assert.equal(S.towerSize({h:.85}),1);assert.equal(S.towerSize({h:.85*K}),K);
 for(const g of GRIDS){const sim=S.createSandSim(g),empty=sim.snapshot();const a=sim.tower(4,6,1,true),b=sim.tower(7,6,1,true,0,K);assert.ok(b<a*.45&&b>a*.1,`${g.cols}: ${b} of ${a} m3`);const [T,t]=sim.towers;near(t.h,.5525,1e-9,'height');near(sim.towerHealth(t),1,.06,'whole');near(up(sim,7,6),.5525-.026,.05,'its sand');assert.ok(up(sim,7.42,6)<.12&&up(sim,4.3,6)>.3,'narrower');balance(sim,'small tower');
  assert.ok(sim.towerFits(7+S.TOWER_GAP*K+.01,6,K)&&!sim.towerFits(7+S.TOWER_GAP*K+.01,6),'small ones stand closer');sim.wallPath([[9,6],[13,6]],'m');sim.tower(11,6,0,true,0,K);const w=sim.towers[2];assert.ok(w.g+w.h-S.baseAt(6)>.56+.07+.1,'it looks over the wall it stands on');near(sim.towerHealth(w),1,.08,'whole on a wall');for(let i=0;i<300;i++)sim.step(1/30);assert.ok(sim.towers.every(q=>q.alive),'dry, it stands');sim.restore(empty);assert.equal(sim.towers.length,0);
  // the shovel (sandRoom.ts BRUSH: .25 m, .27 m a pass, 2.2 times in a wall; against .46 and .32)
  sim.wallPath([[4,6],[10,6]],'m');const across=(z0,z1,r,deep)=>{const gap=r*.25,n=Math.round((z1-z0)/gap);for(let i=0;i<n;i++)sim.dig(7,z0+(i+.5)*gap,r,deep/(1.067*r)*gap,0,1,true);};across(5.4,6.6,.25,.27*2.2);across(5.4,6.6,.25,.27*2.2);assert.ok(up(sim,7,6)<.12,`${g.cols}: a gate, ${up(sim,7,6).toFixed(2)} m left`);assert.ok(up(sim,6.4,6)>.4&&up(sim,7.6,6)>.4,'the wall beside it stands');
  sim.reset();const h=sim.pile(5,8,.42,.2),f=sim.pile(9,8,.23,.11);assert.ok(f<h*.3,'a handful');}});

console.log(`sand-tools: ${passed} checks passed`);
