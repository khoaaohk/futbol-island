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
