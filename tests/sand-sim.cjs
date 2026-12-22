#!/usr/bin/env node
// sand-sim (SANDCASTLE, Dec 21 2026, switch lag_sand; _recovery-nov20/SANDCASTLE-PLAN.md): the sand + water model (lib/sand/sandSim.ts),
// the spots / coach / save (lib/sand/sandSpots.ts) and the first-load rule, in Node (no three.js, no DOM).
//  1. tools balance: field change = `added` (SAND-4: sand is unlimited, no tool ever refuses for lack of it; more in tests/sand-tools.cjs)
//  2. waves conserve sand: field + sediment + washed-out-to-sea is constant; only built sand is ever lost; every value stays finite
//  3. SAND-3 the endless sea: 10 seeded minutes: heights, speeds and gaps spread, no two neighbours alike, a gentle start, the same seed =
//     the same sea; the standard castle lives for minutes; building during any wave; finite values
//  3b. the Wave button: tap < 1 s < 2 s < giant (height, speed, run-up), one press = one wave, a cancelled press none, no stacking, a level
//     without jumps, the giant stands over the whole plot and drains to nothing, Undo brings the castle back
//  3c. SAND-6: the four holds against a walled castle with a moat: stands / stands / partly broken / all under water, mounds; Undo
//  4. sleep: with the sea stopped a calm beach is asleep; a tool wakes it
//  5. bounded cost: a step's time does not grow over the waves; the light grid is cheaper than the fine one
//  6. the plan (lib/sand/sandPlan.ts): undo + reset in the middle of a wave (finite, no water made), saves hold the castle as built, old saves load
//  7. spots, the report after a bigger wave, the daily cap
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
 const step=(name,f)=>{const v=sim.volume(),s=sim.added,r=f();assert.ok(r!==null&&!Number.isNaN(r),name+' was done');near(sim.volume()-v,sim.added-s,1e-3,name+': field change = what the tool says');near(r,sim.added-s,1e-6,name+' returns it');return r;};
 assert.ok(step('tower',()=>sim.tower(6,8))>.3);assert.ok(step('wall',()=>sim.wall(6,8,9,8.2,'m'))>.3);assert.ok(step('pile',()=>sim.pile(10,9,.42,.2))>0);
 const d=step('dig',()=>sim.dig(8,6.5,.42,.2));assert.ok(d<0,'digging takes sand out');
 const v=sim.volume();assert.equal(sim.smooth(6,8,.6,.5,true),0);near(sim.volume(),v,2e-3,'smoothing keeps the sand');
 assert.equal(sim.tower(8,-1),null,'no tower out at sea');sim.sand=0;assert.ok(sim.tower(11,8)>0,'sand never runs out');assert.equal(sim.towers.length,2);const v2=sim.volume();
 const snap=sim.snapshot();sim.dig(6,8,.42,.3,0,0,true);sim.restore(snap);near(sim.volume(),v2,2e-3,'undo restores the field');});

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
 const b=S.createSandSim(S.GRID_LIGHT);b.startWaves(5,0);let k=0;run(b,60,i=>{if(i%45===0){const x=3+(k*1.7)%10,z=5+(k*.9)%4;[()=>b.tower(x,z),()=>b.wall(x,z,x+1,z+.3,'m'),()=>b.dig(x,z,.42,.2),()=>b.pile(x,z,.42,.2),()=>b.smooth(x,z,.6,.5)][k++%5]();}});finite(b);assert.ok(b.volume()>.5,'sand was put up while the waves came in');});

ok('3b the Wave button',()=>{
 const send=(k,seed=4)=>{const sea=E.createSea(seed,96,S.SAND_W),T0=40;let sent=-1,jump=0,last=0,first=null,top=0,quiet=0,back=0;
  for(let t=0;t<60;t+=1/30){sea.advance(t);const b=sea.born;
   if(t>=T0-3&&t<T0)sea.hold(k*(t-T0+3)/3);
   if(t>=T0&&sent<0){back=sea.drawn;sent=t;assert.equal(sea.bigWave(t,k),true);assert.equal(sea.born,b+1,'one press = one wave');quiet=sea.at(t,48,2.2);}
   else if(sent>0&&t<sent+E.sentWave(k).rest-.05){assert.equal(sea.bigWave(t,1),false,'no stacking while it rests');assert.equal(sea.born,b);}
   const q=sea.at(t,48,2.2);if(t>0)jump=Math.max(jump,Math.abs(q-last));last=q;if(sent>0&&t<sent+6){top=Math.max(top,q);if(first===null&&q>quiet+.05)first=t-sent;}}
  assert.ok(sea.ready(60));return {top,jump,first,back};};
 const Ks=[0,1/3,2/3,1],R=Ks.map(k=>send(k));for(const r of R){assert.ok(r.jump<.06,'no jump in the level: '+r.jump.toFixed(3));assert.ok(r.first!==null&&r.first<1.4,'seen offshore soon');assert.ok(r.top<=E.SEA_TOP);}
 for(let i=1;i<4;i++)assert.ok(R[i].top>R[i-1].top+.08,'the longer the hold the higher the wave');assert.ok(R[3].back>.3&&R[0].back<.01,'the sea draws back while a wave is held');
 const W=[0,.25,.5,.75,1].map(E.sentWave);for(let i=1;i<5;i++)for(const f of ['height','speed','hold','fall','rest'])assert.ok(W[i][f]>W[i-1][f],f+' grows with the hold');assert.ok(W[0].height<.4&&W[0].rest===2&&W[4].rest===8&&W.every(w=>w.lead>=1.6&&w.lead<=3));assert.deepEqual(E.sentWave(7),E.sentWave(1),'capped');
 // let go of without sending: no wave, and the sea is as it was
 {const a=E.createSea(9,96,S.SAND_W),b=E.createSea(9,96,S.SAND_W);for(let t=0;t<50;t+=1/30){a.advance(t);b.advance(t);a.hold(t>20&&t<22?1:0);}assert.equal(a.born,b.born,'a cancelled press sends nothing');near(a.at(50,48,1),b.at(50,48,1),1e-3,'and the sea is as it was');}
 // hammering the button is not a flood
 {const s=E.createSea(5,96,S.SAND_W);let top=0;for(let t=0;t<60;t+=1/30){s.advance(t);if(t>10)s.bigWave(t,0);top=Math.max(top,s.at(t,48,1));}assert.ok(top<.85,'taps do not pile up: '+top.toFixed(2));}
 // how far each runs up the bare beach; the giant covers it, runs on over the open back edge (SAND-6) without piling up there, and drains to nothing
 const runup=Ks.map(k=>{let far=0,edge=0,left=0,speed=0;for(const g of [S.GRID_LIGHT,S.GRID_FINE]){const s=S.createSandSim(g),c=g.cols,n=s.w.length;s.startWaves(4);run(s,8);assert.equal(s.bigWave(k),true);run(s,12.5,()=>{for(let i=n-1;i>=0;i--)if(s.w[i]>.01&&i%c>6&&i%c<c-6){far=Math.max(far,Math.ceil((i+1)/c)*s.cell);break;}for(let i=n-2*c;i<n;i++)edge=Math.max(edge,s.w[i]);});finite(s);
   for(let z=Math.ceil(6.5/s.cell);z<g.rows;z++)for(let x=2;x<c-2;x++)left=Math.max(left,s.w[z*c+x]);}return {far,edge,left};});
 console.log('   tap / 1 s / 2 s / 3 s: height',W&&Ks.map(k=>E.sentWave(k).height.toFixed(2)).join(' / '),'m, speed',Ks.map(k=>E.sentWave(k).speed.toFixed(1)).join(' / '),'m/s, runs up to z',runup.map(r=>r.far.toFixed(1)).join(' / '),'of',S.SAND_D,'m, seen after',R.map(r=>r.first.toFixed(1)).join(' / '),'s');
 for(let i=1;i<4;i++)assert.ok(runup[i].far>runup[i-1].far+1,'and the further it runs up the sand');assert.ok(runup[3].far>S.SAND_D-1,'the giant covers the beach');assert.ok(runup[3].edge>.1&&runup[3].edge<.4,'SAND-6: the giant stands over the whole plot, back edge too, and runs on inland (no pile-up): '+runup[3].edge.toFixed(3));for(const r of runup)assert.ok(r.left<.005,'drained, no sheet left: '+r.left.toFixed(4));
 for(const id of ['north-west','north-east','south-east'])for(const k of [0,1]){const sim=castle(id),plan=Q.createSandPlan(sim,false),n0=up(sim);sim.startWaves(4);run(sim,10);const h=sim.h.slice();plan.mark();assert.equal(sim.bigWave(k),true);assert.equal(sim.bigWave(k),false);run(sim,11);
  const g=h.reduce((a,q,i)=>Math.max(a,Math.abs(q-sim.h[i])),0);if(k===0)assert.equal(up(sim),n0,id+': a tap only nibbles');else assert.ok(g>.15,id+': a giant bites ('+g.toFixed(2)+' m)');
  console.log(`   ${id}, ${k?'giant':'tap'}: ${up(sim)} of ${n0} towers up`);plan.undo();assert.deepEqual(sim.h,h,'undo: as before the wave');assert.equal(up(sim),n0);assert.equal(sim.waves,true,'and the sea goes on');finite(sim);}
 // many waves do not push the building steps out of the undo list; a wave sent in the middle of a stroke
 {const sim=castle('north-west'),plan=Q.createSandPlan(sim,false);sim.startWaves(4,0);plan.begin();sim.wall(7,7.5,9,7.5,'m');plan.end(true);for(let i=0;i<9;i++)plan.mark();let n=0;while(plan.undo())n++;assert.equal(n,3);assert.equal(plan.mine,false);
  plan.begin();sim.pile(8,6,.42,.2);plan.mark();sim.bigWave(1);sim.pile(8,6,.42,.2);plan.end(true);run(sim,3);plan.undo();plan.undo();finite(sim);assert.equal(plan.canUndo,false);assert.equal(plan.mine,false);}});

// SAND-6 (owner's picture 18): the holds against a normal walled castle with a moat in the way
ok('3c a walled castle',()=>{const seg=(p,f)=>{for(let i=1;i<p.length;i++)f(p[i-1],p[i]);},out=[];
 for(const k of [0,1/3,2/3,1]){const sim=castle('north-west'),plan=Q.createSandPlan(sim,false);seg([[6.2,8.6],[7.5,8.1],[9,8.1],[10.2,8.7]],(a,b)=>sim.wall(...a,...b,'m'));for(const a of [[6.2,8.6],[10.2,8.7],[7.4,10],[9,10]])sim.tower(...a);
  seg([[5.6,7.2],[7,6.9],[9,6.9],[10.8,7.3]],(a,b)=>{for(let i=0;i<=6;i++)sim.dig(a[0]+(b[0]-a[0])*i/6,a[1]+(b[1]-a[1])*i/6,.42,.2);});sim.startWaves(4);run(sim,10);
  const c=sim.grid.cols,n0=up(sim),h=sim.h.slice(),row=Math.floor(11.5/sim.cell)*c,wall=()=>sim.walls.reduce((a,q)=>{const x=(q[0]+q[2])/2,z=(q[1]+q[3])/2;return a+sim.h[Math.floor(z/sim.cell)*c+Math.floor(x/sim.cell)]-S.baseAt(z);},0)/sim.walls.length,w0=wall();
  plan.mark();assert.equal(sim.bigWave(k),true);let back=0,cover=0;run(sim,14,()=>{let a=0,n=0;for(let x=8;x<c-8;x++)a+=sim.w[row+x];back=Math.max(back,a/(c-16));for(const v of sim.w)if(v>.01)n++;cover=Math.max(cover,n/sim.w.length);});finite(sim);
  out.push({n0,up:up(sim),wall:wall()/w0,back,cover});plan.undo();assert.deepEqual(sim.h,h,'undo brings it all back');assert.equal(up(sim),n0);}
 console.log('   hold 0 / 1 / 2 / 3 s:',out.map(r=>`${r.up} of ${r.n0} towers, walls ${(r.wall*100).toFixed(0)} %, ${(r.cover*100).toFixed(0)} % under water, ${r.back.toFixed(2)} m at the back`).join(' | '));
 const [a,b,c,d]=out;assert.ok(a.up===a.n0&&a.wall>.97&&b.up===b.n0&&b.wall>.9,'a tap and 1 s leave it standing');assert.ok(b.cover>a.cover+.05);assert.ok(c.up<c.n0&&c.up>0&&c.wall<.97,'2 s breaks some of it');assert.ok(d.up===0&&d.wall<.3&&d.back>.1&&d.cover>.95,'the giant covers all of it and leaves mounds');});

ok('4 sleep',()=>{const sim=S.createSandSim(S.GRID_LIGHT);let n=0;while(!sim.asleep&&n<200){sim.step(1/30);n++;}assert.ok(sim.asleep&&n<=90,'a calm sea is asleep within 3 s ('+n+' steps)');
 const h=sim.h.slice(),w=sim.w.slice(),steps=sim.steps;for(let i=0;i<50;i++)assert.equal(sim.step(1/30),false);assert.equal(sim.steps,steps);assert.deepEqual(sim.h,h);assert.deepEqual(sim.w,w);
 sim.tower(8,8);assert.equal(sim.asleep,false,'a tool wakes it');sim.startWaves();run(sim,20);assert.equal(sim.asleep,false,'no sleep while waves roll');sim.stopWaves();n=0;while(!sim.asleep&&n<900){sim.step(1/30);n++;}assert.ok(sim.asleep,'asleep within 30 s of the sea stopping ('+n+')');
 near(sim.sea,S.BEACH.sea,1e-9,'the sea is back at rest');});

ok('5 bounded cost',()=>{const time=g=>{const sim=S.createSandSim(g);sim.tower(8,8);sim.startWaves(2,0);const t=[];for(let k=0;k<4;k++){const a=performance.now();for(let i=0;i<300;i++)sim.step(1/30);t.push((performance.now()-a)/300);}return t;};
 const fine=time(S.GRID_FINE),light=time(S.GRID_LIGHT);assert.ok(fine[3]<fine[0]*2.5+.5,'a step does not get slower as the waves go on');assert.ok(light[3]<fine[3],'the light grid is cheaper');assert.ok(fine[3]<25);
 console.log(`   step ms: fine ${fine[3].toFixed(2)}, light ${light[3].toFixed(2)}`);});

ok('6 plan: undo, reset, save',()=>{mem.clear();const spot=P.sandSpot('north-west'),sim=castle('north-west'),plan=Q.createSandPlan(sim,false);sim.startWaves(2,0);run(sim,40);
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

ok('7 spots',()=>{assert.equal(P.SAND_SPOTS.length,8);const ids=new Set(P.SAND_SPOTS.map(s=>s.id));assert.equal(ids.size,8);for(const id of ['north-west','north-east','palm-coast','south-east','coral-cay','summit'])assert.ok(ids.has(id),'a castle saved at '+id+' keeps its beach');assert.equal(P.SAND_SPOTS.filter(s=>s.bar).length,1);
 for(const s of P.SAND_SPOTS){near(Math.hypot(s.sx,s.sz),1,.01,s.id+' sea direction');assert.ok(s.title.length<=26&&s.lesson.length<=64,s.id+' text fits a phone');
  if(s.bar){/* SAND-13: wider than the classic plot; its preview comes from its own lines */const f=P.previewField(s);assert.equal(f.towers.length,s.preset.towers.length);assert.ok(Math.max(...f.bump)>.5);continue;}
  const sim=S.createSandSim(S.GRID_LIGHT);P.applyPreset(sim,s.preset);assert.equal(sim.towers.length,s.preset.towers.length,s.id+': every tower stands');
  const g=P.spotToWorld(s,8,9.5);near(g.x,s.x,1e-9,'the anchor');const sea=P.spotToWorld(s,8,3.5);near((sea.x-s.x)*s.sx+(sea.z-s.z)*s.sz,6,.01,s.id+': plot z runs inland');
  const r=P.spotToWorld(s,9,9.5),cross=(r.x-s.x)*(-s.sz)-(r.z-s.z)*(-s.sx);near(Math.abs(cross),1,.01,'x runs along the shore');}
 for(let i=0;i<P.SAND_SPOTS.length;i++)for(let j=i+1;j<P.SAND_SPOTS.length;j++)assert.ok(Math.hypot(P.SAND_SPOTS[i].x-P.SAND_SPOTS[j].x,P.SAND_SPOTS[i].z-P.SAND_SPOTS[j].z)>90,'spots are on different stretches of shore');});

ok('7a SAND-14: every beach has its own coast, bank and sea',()=>{const C=require(path.join(ROOT,'lib/sand/sandPhysicsCore.ts')),own=P.SAND_SPOTS.filter(s=>!s.bar),line=g=>{const a=[];for(let x=-6;x<=22;x+=.5){let z=9;while(z>-7&&g(x,z)>C.PHYS_SEA)z-=.02;a.push(z);}return a;},lines=[];
 // the shaders' ground, evaluated as JS, equals the engine's, on every beach
 const src=C.PHYS_GROUND_GLSL.slice(C.PHYS_GROUND_GLSL.indexOf('uniform vec4 uShore'),C.PHYS_GROUND_GLSL.lastIndexOf('#endif')),js=src.replace(/uniform vec4[^;]*;/,'').replace(/float sandGround\(vec2 p\)/,'function sandGround(p)').replace(/vec4 A=/,'let A=').replace(/\bfloat /g,'let ').replace(/(\d)\.(?!\d)/g,'$1').replace(/\b(sin|exp|max|min|sqrt)\(/g,'Math.$1('),
  glsl=new Function('uShore','smoothstep',js+';return sandGround;'),vec=(a,i)=>({x:a[i],y:a[i+1],z:a[i+2],w:a[i+3]}),step=(a,b,x)=>{const k=Math.max(0,Math.min(1,(x-a)/(b-a)));return k*k*(3-2*k);};
 for(const s of [{id:'plain'},...own]){const S1=C.packShore(s.shore),g=(x,z)=>C.shoreGround(S1,x,z),G=glsl([0,4,8].map(i=>vec(S1,i)),step);for(let k=0;k<300;k++){const x=-30+Math.random()*76,z=-20+Math.random()*40;near(G({x,y:z}),g(x,z),1e-6,s.id+': GLSL coast = JS coast');}
  if(!s.shore){assert.equal(s.id,'plain');lines.push(line(g));continue;}
  for(let x=-7;x<23;x+=.5)for(let z=-2;z<13;z+=.05)assert.ok(Math.abs(g(x,z+.05)-g(x,z))<.0125,s.id+': no step in the sand at '+x+', '+z.toFixed(2));
  for(let x=-6;x<=22;x+=1){const d=C.PHYS_SEA-g(x,-2);assert.ok(d>.15,s.id+': room for a wave at the sea edge, '+d.toFixed(2)+' m at '+x);assert.ok(Math.abs(g(x,11.5)-C.beachRise(11.5))<.065/* its bars and cusps */,s.id+': the back beach is the island beach');}
  {const [a,b]=P.handLine(s.preset.towers.map(t=>({x:t[0],z:t[1]})),s.preset.walls,g);assert.ok(b[0]-a[0]===4&&a[1]===b[1]);for(let x=a[0];x<=b[0];x+=.5)for(const t of s.preset.towers)assert.ok(Math.hypot(t[0]-x,t[1]-a[1])>1.1,s.id+': the first hand draws on free sand');}
  for(const t of s.preset.towers)assert.ok(g(t[0],t[1])>C.PHYS_SEA+.27,s.id+': the first castle stands dry');for(const x of [-26,42])assert.ok(Math.abs(C.coastAt(S1,x))<.3,s.id+': the coast is the island coast again far off');lines.push(line(g));}
 for(let i=0;i<lines.length;i++)for(let j=i+1;j<lines.length;j++){let d=0;lines[i].forEach((v,k)=>d+=Math.abs(v-lines[j][k])/lines[i].length);assert.ok(d>.12,'two beaches share one coast: '+i+', '+j+' '+d.toFixed(2));}
 // ... and its own waves; the plain sea is back when the view closes
 const mean=f=>{C.openShore(f);const sea=E.createSea(5,8,16,0),a=[];let n=0;for(let t=0;t<240;t+=1/30){sea.advance(t);if(sea.born!==n){n=sea.born;a.push(sea.last);}}C.openShore(null);return {n:a.length,h:a.reduce((q,w)=>q+w.height,0)/a.length,l:a.reduce((q,w)=>q+w.rise+w.hold+w.fall,0)/a.length};},base=mean(null),pond=mean(P.sandSpot('pond-beach')),top=mean(P.sandSpot('summit')),wide=mean(P.sandSpot('north-west'));
 assert.ok(pond.h<base.h-.05&&top.h>base.h+.03,'small waves in the cove, livelier ones between the boulders');assert.ok(wide.l>base.l*1.3&&wide.n<base.n*.85&&top.n>base.n*1.15,'long lazy waves in the north-west');assert.deepEqual(mean(null),base);assert.equal(C.sandGround(5,5),C.shoreGround(C.PLAIN,5,5));});

ok('7b wave report',()=>{
 mem.clear();const sim=castle('north-west');sim.startWaves(2,0);sim.bigWave(.8);const got=[];run(sim,12,()=>{const r=sim.takeReport();if(r)got.push(r);});assert.equal(got.filter(r=>r.sent).length,1,'one report for one wave');assert.ok(got.find(r=>r.sent).touched&&typeof got[0].dry==='boolean');assert.equal(got.find(r=>r.sent).strength,.8);
 assert.equal(P.takePaidRun('d1'),true);assert.equal(P.takePaidRun('d1'),true);assert.equal(P.takePaidRun('d1'),true);assert.equal(P.takePaidRun('d1'),false,'3 a day');assert.equal(P.takePaidRun('d2'),true);
 assert.equal(P.fresh('hand'),true);P.seen('hand');assert.equal(P.fresh('hand'),false,'the hand shows on the first visit only');assert.equal(P.fresh('hold'),true);});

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
  const g=(x,z)=>rd(S.groundAt(4+x*cell,6+z*cell)),dt=1/30,tan=(p,u)=>p>.5?(u?1.5:8):u?.55:.68;let v0=0;for(const v of d)v0+=v;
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

ok('11 the tide: five minutes after leaving, the starting castle is back',()=>{mem.clear();const T=require(path.join(ROOT,'lib/sand/sandTide.ts')),spot=P.sandSpot('summit'),other=P.sandSpot('sandbar'),t0=1e12,min=60000;
 assert.equal(T.TIDE_MS,5*min);assert.ok(fs.readFileSync(path.join(ROOT,'lib/sand/sandProps.ts'),'utf8').includes(`SAND_PROPS_KEY='${T.PROPS_KEY}'`),'the same props key');
 const build=s=>{const sim=S.createSandSim(S.GRID_LIGHT);sim.reset();sim.tower(5,6,0,true);P.saveSpot(sim,s);},mine=s=>P.loadSpot(S.createSandSim(S.GRID_LIGHT),s);
 build(spot);build(other);mem.set(T.PROPS_KEY,JSON.stringify({summit:{a:1},sandbar:{a:1}}));
 assert.equal(T.washed(spot,t0+99*min),false,'no clock while building: nothing is reset');T.leave('summit',t0);
 assert.equal(T.washed(spot,t0+4.9*min),false);assert.ok(mine(spot),'it stands for five minutes');
 T.leave('summit',t0+4*min);assert.equal(T.washed(spot,t0+6*min),false,'coming back and leaving again starts a new clock');
 assert.equal(T.washed(spot,t0+9*min),true);assert.equal(mine(spot),false,'the starting castle');assert.deepEqual(Object.keys(JSON.parse(mem.get(T.PROPS_KEY))),['sandbar'],'its goal and flags too, no other beach');assert.ok(mine(other));
 assert.equal(T.washed(spot,t0+99*min),false,'once');T.openTide(t0);assert.equal(T.washed(other,t0+4*min),false);assert.equal(T.washed(other,t0+5*min),true,'an older save gets its clock when the island opens');});

console.log(`sand-sim: ${passed} checks passed`);
