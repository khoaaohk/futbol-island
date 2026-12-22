#!/usr/bin/env node
// sand-grab (SAND-10, switch lag_sand): pick up and move the goal, the ball and the flags (lib/sand/sandProps.ts, lib/sand/sandGrab.ts) on the
// real sand sim, plan and football goals, in Node. The wide engine's own part runs in a browser: tests/sand-grab-browser.cjs.
//  1. places: anywhere on sand and in shallow water; deep sea, outside, walls and towers send a thing to the nearest free spot
//  2. undo takes back one move and nothing else; reset mends, then goes home; delete comes back  3. flags: tower -> sand -> bare tower
//  4. save, load, an old save, broken saves  5. building where the goal was, the new place protected  6. the dry ball is the real ball
//  7. football goals measured from where the goal and the ball stand, no double pay, undo  8. a tower or wall on the ball: it hops aside
//  9. the hand: a press on a thing beats the tool, sand does not, taps, the ring, the bin
// Run: node tests/sand-grab.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),Module=require('module'),ts=require('typescript');
const ROOT=path.join(__dirname,'..'),resolve=Module._resolveFilename;
Module._resolveFilename=function(r,...a){return resolve.call(this,r.startsWith('@/')?path.join(ROOT,r.slice(2)):r,...a);};
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,f);
const mem=new Map();globalThis.localStorage={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>{mem.set(k,String(v));},removeItem:k=>{mem.delete(k);}};
const lib=n=>require(path.join(ROOT,'lib/sand/'+n+'.ts')),S=lib('sandSim'),P=lib('sandSpots'),Q=lib('sandPlan'),G=lib('sandGoals'),R=lib('sandProps'),H=lib('sandGrab'),T=require('three');
let passed=0;const ok=(name,fn)=>{try{fn();passed++;}catch(e){console.error('FAIL',name);throw e;}};
const near=(a,b,tol,msg)=>assert.ok(Math.abs(a-b)<=tol,`${msg??''}: ${a} vs ${b}`),at=(p,x,z,msg)=>{near(p.x,x,.011,msg);near(p.z,z,.011,msg);};
const preset=P.sandSpot('north-west').preset,empty=P.sandSpot('summit').preset;
function beach(shape=preset,grid=S.GRID_FINE){const sim=S.createSandSim(grid);P.applyPreset(sim,shape);const plan=Q.createSandPlan(sim,false),cell=(x,z)=>Math.floor(z/sim.cell)*sim.grid.cols+Math.floor(x/sim.cell);
 const up=(x,z)=>sim.h[cell(x,z)]-sim.base[cell(x,z)],props=R.createSandProps({area:{x0:0,z0:0,w:S.SAND_W,d:S.SAND_D},sea:S.BEACH.sea,ground:S.groundAt,up,clear:()=>99,towers:sim.towers,walls:sim.walls,place:sim.place});plan.props=props.port;
 const step=f=>{plan.begin();f();plan.end(true);};return {sim,plan,props,up,step};}

ok('1 places',()=>{const {props,sim}=beach();for(const [x,z] of [[2,6],[13,5],[8,3.2],[8,1.6],[3,10.5]])at(props.nearest('ball',x,z),x,z,'the ball stays where it is dropped');
 for(const k of ['goal','ball','flag'])for(const [x,z] of [[8,-9],[8,.2],[-40,6],[60,60],[1e4,-1e4],[8,30],[5.4,7.7],[6.2,7.6],[10.6,7.7],[5.2,9.5]]){const p=props.nearest(k,x,z);assert.ok(p&&props.fits(k,p.x,p.z,props.standing()),`${k} ${x},${z} finds a place`);assert.ok(S.BEACH.sea-S.groundAt(p.x,p.z)<=R.SHALLOW+1e-6,'not in deep water');}
 const b=props.nearest('ball',6.2,7.6);assert.ok(Math.hypot(b.x-6.2,b.z-7.6)<1.4&&sim.towers.every(t=>Math.hypot(t.x-b.x,t.z-b.z)>.7),'beside the wall, not in it');assert.ok(props.fits('flag',6.2,7.6,props.standing()),'a flag may stand on a wall');
 assert.equal(props.nearest('ball',NaN,3),null);const t=performance.now();for(let i=0;i<50;i++)props.nearest('goal',7.9,7.6);assert.ok((performance.now()-t)/50<8,'cheap');});

ok('2 undo, reset, delete',()=>{for(const g of [S.GRID_FINE,S.GRID_LIGHT]){const {props,plan,step,sim}=beach(preset,g),h=sim.h.slice();step(()=>props.moveGoal({x:3,z:9}));step(()=>props.moveBall({x:12,z:5}));at(props.goal,3,9);at(sim.goal,3,9);at(sim.ball,12,5);
  assert.ok(plan.mine&&plan.canUndo);step(()=>sim.dig(8,5,.46,.3));props.drift(12.5,5.5);plan.undo();at(props.ball,12.5,5.5,'taking back a dig leaves the ball where the sea put it');plan.undo();at(props.ball,8,9.95);at(props.goal,3,9,'one step = one thing');plan.undo();at(props.goal,8,10.2);at(sim.goal,8,10.2);assert.ok(!plan.canUndo&&sim.h.every((v,i)=>Math.abs(v-h[i])<1e-5));
  // delete and back
  const t=sim.towers[0],c=t.flag;let f;step(()=>{f=props.moveFlag(t,{x:3,z:5});});assert.equal(sim.towers[0].flag,-1);assert.deepEqual(props.flags,[{x:3,z:5,flag:c}]);step(()=>props.moveFlag(f,null));assert.equal(props.flags.length,0);plan.undo();assert.equal(props.flags.length,1);step(()=>props.moveFlag(sim.towers[1],null));assert.equal(sim.towers[1].flag,-1);plan.undo();assert.equal(sim.towers[1].flag,1);
  // reset: nothing to mend = the beach's first shape, everything home, and Undo brings it back
  step(()=>props.moveGoal({x:4,z:9.4}));assert.equal(plan.reset(preset),'fresh');at(props.goal,8,10.2);at(sim.goal,8,10.2);assert.equal(props.flags.length,0);assert.deepEqual(sim.towers.map(q=>q.flag),preset.towers.map(q=>q[2]));plan.undo();at(props.goal,4,9.4);assert.equal(props.flags.length,1);assert.equal(sim.towers[0].flag,-1);
  // something to mend: the castle as built, the things as put
  props.drift(2,4);props.wash(props.flags[0]);for(let i=0;i<sim.h.length;i++)if(sim.h[i]-sim.base[i]>.3)sim.h[i]-=.25;assert.equal(plan.reset(preset),'mended');at(props.goal,4,9.4);at(props.ball,8,9.95,'the ball is back');assert.equal(props.flags.length,1,'and the flag the sea took');assert.equal(sim.towers[0].flag,-1);
  // a sent wave: Undo brings all of it back
  plan.mark();props.drift(5,3);props.wash(props.flags[0]);plan.undo();at(props.ball,8,9.95);assert.equal(props.flags.length,1);}});

ok('3 flags',()=>{const {props,sim,step}=beach(),[a,b]=sim.towers;assert.equal(props.bare(a.x,a.z),null);let f;step(()=>{f=props.moveFlag(a,{x:2,z:9});});assert.equal(props.bare(a.x+.2,a.z),a);step(()=>{f=props.moveFlag(b,a);});assert.equal(f,a);assert.equal(a.flag,1);assert.equal(b.flag,-1);
 step(()=>{f=props.paint(a,6);});assert.equal(a.flag,2);step(()=>{f=props.paint(props.flags[0],6);});assert.equal(f.flag,1);assert.equal(props.flags.length,1);step(()=>props.moveFlag(f,b));assert.equal(b.flag,1);assert.equal(props.flags.length,0);
 for(let i=0;i<R.MAX_FREE+5;i++)step(()=>{a.flag=i%6;props.moveFlag(a,{x:1+i*.2,z:4});});assert.equal(props.flags.length,R.MAX_FREE,'never more than can be drawn');});

ok('4 saves',()=>{const spot=P.sandSpot('north-west'),{props,sim,plan,step}=beach();step(()=>props.moveGoal({x:4,z:9}));step(()=>props.moveBall({x:11,z:4.5}));step(()=>props.moveFlag(sim.towers[2],{x:2.5,z:6.25}));props.drift(1,2);P.saveSpot(sim,spot,plan.castle);R.saveProps(spot.id,props.save());
 const two=beach(empty);assert.ok(P.loadSpot(two.sim,spot));assert.deepEqual(two.sim.towers.map(t=>t.flag),[0,1,-1,0]);two.props.load(R.loadProps(spot.id));at(two.props.goal,4,9);at(two.props.ball,11,4.5,'where it was put, not where it drifted');at(two.sim.goal,4,9);assert.deepEqual(two.props.flags,[{x:2.5,z:6.25,flag:1}]);
 assert.ok(!Array.isArray(P.previewField(spot))&&P.previewField(spot).towers.length===4);R.saveProps(spot.id,null);assert.equal(R.loadProps(spot.id),null,'an old save has none');two.props.load(null);at(two.props.goal,8,10.2);at(two.props.ball,8,9.95);
 for(const bad of ['{','null','[]','{"north-west":7}','{"north-west":{"g":[1],"b":[1,2]}}','{"north-west":{"g":[1,"x"],"b":[1,2],"f":3}}']){mem.set(R.SAND_PROPS_KEY,bad);assert.equal(R.loadProps(spot.id),null,bad);}
 two.props.load({g:[-6,5],b:[22,18],f:[[21,5,2]]});assert.ok(two.props.goal.x>=1&&two.props.ball.x<=15.5&&two.props.flags[0].x<=15.5,'a wide beach saved it: here it comes to the edge');mem.clear();});

ok('5 the ground follows',()=>{const {props,sim,step}=beach(empty);assert.ok(!sim.canAdd(8,10.2)&&!sim.canDig(8,10.2)&&!sim.towerFits(8,9.2));step(()=>props.moveGoal({x:3.5,z:8}));assert.ok(sim.canAdd(8,10.2)&&sim.canDig(8,10.2)&&sim.towerFits(8,10.2),'free where it stood');assert.ok(!sim.canAdd(3.5,8)&&!sim.canDig(3.5,8)&&!sim.towerFits(3.5,8),'the new place is kept');
 assert.ok(sim.tower(8,10.2,0)>0);assert.ok(sim.tower(3.5,8,0)>0);const t=sim.towers[1];assert.ok(Math.hypot(t.x-3.5,t.z-8)>=S.TOWER_GOAL,'a tap on it builds beside it');assert.ok(sim.wallPath([[8,10],[9.5,10.4]],'m')>0);
 for(const [x,z] of [[1.2,8],[14.8,11],[8,11.1],[8,1.6]]){step(()=>props.moveGoal(props.nearest('goal',x,z)));const q=sim.nearest(sim.goal.x,sim.goal.z,2.5);assert.ok(q&&sim.canAdd(q.x,q.z),'also at the edge');}});

ok('6 the dry ball',()=>{const run=(ball,secs=30)=>{const {props,sim,step}=beach(empty);step(()=>props.moveBall(ball));sim.startWaves(3,0);for(let i=0;i<30*3;i++)sim.step(1/30);sim.bigWave(.4);let r=null;for(let i=0;i<30*secs&&!(r&&r.sent);i++){sim.step(1/30);r=sim.takeReport()??r;}assert.ok(r&&r.sent);return r.dry;};
 assert.equal(run({x:8,z:4}),false,'by the sea it gets wet');assert.equal(run({x:2,z:11.4}),true,'far up it stays dry');});

ok('7 football goals',()=>{const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>{m.set(k,String(v));}};};
 const make=(id,b)=>{const store=memory(),ids=G.SAND_GOALS.map(g=>g.id);store.setItem(G.SAND_GOALS_KEY,JSON.stringify({v:1,done:ids.slice(0,ids.indexOf(id))}));const o={paid:0,t:0};o.g=G.createSandGoals({scene:()=>G.sceneOf(b.sim,true),show(){},say(){},pay(){o.paid++;return true;},now:()=>o.t,random:()=>.4,store});
  o.T=(x,z)=>{b.plan.begin();o.g.begin(x,z);assert.ok(b.sim.tower(x,z)>0);const w=b.sim.towers.at(-1);o.g.trace(w.x,w.z);b.plan.end(true);o.g.end('tower',true);o.g.built();};
  o.goalTo=(x,z)=>{const from={...b.props.goal};b.step(()=>b.props.moveGoal({x,z}));o.g.moved(from,b.props.goal);o.g.built();};o.ballTo=(x,z)=>{b.step(()=>b.props.moveBall({x,z}));o.g.moved();o.g.built();};return o;};
 {const b=beach(empty),o=make('keeper',b);o.T(3,6);assert.ok(!o.g.view.done,'far from the goal');o.goalTo(3,7.8);assert.ok(o.g.view.done,'the goal comes to the keeper');assert.equal(o.paid,1);o.goalTo(12,9);o.goalTo(3,7.8);b.plan.undo();o.g.undone();b.plan.undo();o.g.undone();assert.equal(o.paid,1,'paid once');o.T(8,8.7);assert.equal(o.paid,1);}
 {const b=beach(empty),o=make('keeper',b);o.goalTo(4,9);o.T(8,8.7);assert.ok(!o.g.view.done,'in front of where the goal was');o.T(4,7.3);assert.ok(o.g.view.done);}
 {const b=beach(empty),o=make('keeper',b);o.T(3,6);o.goalTo(12,9);b.plan.undo();o.g.undone();at(b.props.goal,8,10.2);b.plan.undo();o.g.undone();o.goalTo(3,7.8);assert.ok(!o.g.view.done,'no tower, no keeper');}
 {const wall=(b,o,x)=>{b.plan.begin();o.g.begin(x-1.2,7);b.sim.wallPath([[x-1.2,7],[x+1.2,7]],'m');o.g.trace(x+1.2,7);b.plan.end(true);o.g.end('wall',true);o.g.built();};const b=beach(empty),o=make('free-kick-wall',b);o.ballTo(3,9);wall(b,o,8);assert.ok(!o.g.view.done,'the ball is not there any more');wall(b,o,3);assert.ok(o.g.view.done,'between the ball and the sea');assert.equal(o.paid,1);}
 // the wide engine's beach goes on past the old plot: a ditch out there counts too
 {const dug=(x,z)=>x>-5&&x<-1&&z>12.6&&z<13.4?-.2:0,look=wide=>G.lookAt('screen',{w:wide?23:16,d:wide?20:12,x0:wide?-7:0,z0:-2,goal:{x:-3,z:16.5},towers:[{x:-4,z:15,alive:true},{x:-2,z:15,alive:true}],walls:[],mine:true,up:dug},[{kind:'dig',x0:-2,x1:2,o0:2.5,o1:4.5}]);assert.ok(look(true).done);assert.ok(!look(false).done);}});

ok('8 it hops aside',()=>{const {props,sim,plan,step}=beach(empty);step(()=>props.moveBall({x:4,z:7}));plan.begin();sim.tower(4,7,0,true,.3);assert.ok(props.makeRoom());plan.end(true);assert.ok(Math.hypot(props.ball.x-4,props.ball.z-7)>.7);plan.undo();at(props.ball,4,7,'one Undo for both');
 plan.begin();const n=sim.walls.length;sim.wallPath([[3,7],[5,7]],'m',.4);assert.ok(props.makeRoom(n),'also while the wall still rises');plan.end(true);assert.ok(Math.abs(props.ball.z-7)>.4);step(()=>props.moveFlag(sim.towers[0]??{x:0,z:0,flag:1},{x:10,z:7}));plan.begin();sim.tower(10,7,0);props.makeRoom();plan.end(true);assert.ok(Math.hypot(props.flags[0].x-10,props.flags[0].z-7)>.55);
 step(()=>props.moveGoal({x:props.ball.x+.9,z:props.ball.z-.3}));assert.ok(R.frameDist(props.goal,props.ball.x,props.ball.z)>R.BALL_R,'not in a post');});

ok('9 the hand',()=>{const {props,sim,step,plan}=beach();const cam=new T.PerspectiveCamera(42,1.6,.1,200),W=1200,HH=750;cam.position.set(8,10,-4);cam.lookAt(8,0,7.5);cam.updateMatrixWorld();cam.updateProjectionMatrix();const v=new T.Vector3(),bins=[];let binAt=null;const drawn=[],height=(x,z)=>sim.h[Math.floor(z/sim.cell)*sim.grid.cols+Math.floor(x/sim.cell)]??0;
 const scr=(x,y,z)=>{const o={x:0,y:0};v.set(x,y,z).project(cam);o.x=(v.x*.5+.5)*W;o.y=(.5-v.y*.5)*HH;return o;},ray=new T.Raycaster(),flat=(cx,cy)=>{ray.setFromCamera(new T.Vector2(cx/W*2-1,1-cy/HH*2),cam);const o=ray.ray.origin,d=ray.ray.direction,t=(S.baseAt(o.z)-o.y)/(d.y-S.BEACH.slope*d.z);return {x:o.x+d.x*t,z:o.z+d.z*t};};
 const merge=p=>{const g=(p[0].g.index?p[0].g.toNonIndexed():p[0].g.clone()),n=g.getAttribute('position').count;g.setAttribute('color',new T.BufferAttribute(new Float32Array(n*3).fill(1),3));return g;},meshes=[];
 const g=H.createSandGrab({props,towers:sim.towers,colours:['a','b','c','d','e','f'].map((_,i)=>`#${i}${i}${i}`),add:m=>{m.matrixAutoUpdate=false;meshes.push(m);return m;},merge,flagGeo:new T.BoxGeometry(),solid:null,soft:null,height,flow(x,z,out){out.depth=out.vx=out.vz=0;},rest:()=>0,home:()=>null,drawn,ground:flat,screen:(x,y,z,o)=>Object.assign(o,scr(x,y,z)),hidden:()=>false,sync:()=>sync(),bin:b=>bins.push(b),binAt:()=>binAt});
 const sync=()=>{drawn.length=0;for(const t of sim.towers)if(t.flag>=0&&!g.hides(t))drawn.push({t,x:t.x,y:t.g+t.h-.05,z:t.z});};sync();const ballPx=()=>scr(props.ball.x,height(props.ball.x,props.ball.z)+.17,props.ball.z),goal=()=>scr(props.goal.x+.6,height(props.goal.x,props.goal.z)+.5,props.goal.z+.1);
 const drag=(p,q,touch=false)=>{plan.begin();assert.ok(g.press(1,p.x,p.y,touch));for(let i=1;i<=6;i++){g.move(p.x+(q.x-p.x)*i/6,p.y+(q.y-p.y)*i/6);g.frame(1/60);}const r=g.release();plan.end(r.did);for(let i=0;i<30;i++)g.frame(1/60);assert.ok(!g.busy);return r;};
 // open sand: the tool works
 for(const [x,z] of [[2,6],[13,5],[8,4],[8,8.7]]){const p=scr(x,height(x,z),z);assert.ok(!g.press(1,p.x,p.y,true),`sand at ${x}, ${z}`);}
 // the ball lies in front of the goal and wins; 44 px for a finger
 let p=ballPx();assert.ok(g.press(1,p.x,p.y,false));assert.equal(g.held.kind,'ball');const y0=meshes[1].matrix.elements[13];g.frame(1/60);const y1=meshes[1].matrix.elements[13];g.frame(1/60);assert.ok(meshes[1].matrix.elements[13]>y0+.08&&y1>0,'it is up within two frames');assert.equal(g.release().did,false,'a tap moves nothing');for(let i=0;i<30;i++)g.frame(1/60);
 assert.ok(g.press(1,p.x,p.y+21,true)&&g.held.kind==='ball','21 px off still counts for a finger');g.release(true);
 p=goal();assert.ok(g.press(1,p.x,p.y,false));assert.equal(g.held.kind,'goal');g.release(true);
 // move the ball: it lands where the finger goes, its foot as far from the finger as at the press
 const to=scr(3,S.baseAt(5.5),5.5);let r=drag(ballPx(),{x:to.x,y:to.y-14});assert.ok(r.did&&r.kind==='ball');near(props.ball.x,3,.5,'x');near(props.ball.z,5.5,.7,'z');
 r=drag(goal(),{x:goal().x-280,y:goal().y});assert.ok(r.did&&r.from.x===8&&Math.abs(props.goal.x-8)>1.5);plan.undo();sync();at(props.goal,8,10.2);
 // flags: a tap = the next colour; a drag takes it off; the bin
 const top=()=>scr(sim.towers[0].x,sim.towers[0].g+sim.towers[0].h+.4,sim.towers[0].z);p=top();plan.begin();assert.ok(g.press(1,p.x,p.y,true));assert.equal(g.held.kind,'flag');r=g.release();plan.end(r.did);assert.ok(r.did);assert.equal(sim.towers[0].flag,1);for(let i=0;i<30;i++)g.frame(1/60);
 const s=scr(2.5,S.baseAt(6),6);r=drag(top(),{x:s.x,y:s.y-20});assert.ok(r.did);assert.equal(sim.towers[0].flag,-1);assert.equal(props.flags.length,1);assert.equal(bins.at(-1),null,'the bin goes away');assert.ok(bins.some(b=>b&&!b.hot));
 // over the bare tower it goes back up
 const f=props.flags[0],fp=scr(f.x,height(f.x,f.z)+.4,f.z);const T0=sim.towers[0],tt=scr(T0.x,T0.g+T0.h,T0.z),foot=scr(f.x,height(f.x,f.z)-.03,f.z);r=drag(fp,{x:tt.x+fp.x-foot.x,y:tt.y+fp.y-foot.y});assert.ok(r.did);assert.equal(T0.flag,1);assert.equal(props.flags.length,0);
 binAt={x:600,y:700,r:60};sync();r=drag(top(),{x:610,y:705},true);assert.ok(r.did&&T0.flag===-1&&props.flags.length===0,'in the bin');assert.ok(bins.some(b=>b&&b.hot));plan.undo();sync();assert.equal(sim.towers[0].flag,1,'Undo brings it back');
 // cancel: nothing changes; the ball is never thrown away
 r=drag(ballPx(),{x:605,y:700});assert.ok(props.ball&&Number.isFinite(props.ball.x));const was={...props.ball};p=ballPx();g.press(1,p.x,p.y,false);g.move(p.x+200,p.y);g.frame(1/60);assert.equal(g.release(true).did,false);at(props.ball,was.x,was.z);});

ok('11 the ball in the sea',()=>{const B=lib('sandBall').createSandBall,run=(ball,secs,push,seed=5)=>{const {props,sim,step}=beach(preset);step(()=>props.moveBall(ball));const cell=(x,z)=>Math.min(sim.grid.rows-1,Math.max(0,Math.floor(z/sim.cell)))*sim.grid.cols+Math.min(sim.grid.cols-1,Math.max(0,Math.floor(x/sim.cell)));let walls=props.standing(),far=0,top=0,fast=0;
  const b=B({water(x,z,o){const i=cell(x,z);o.depth=sim.w[i];o.vx=sim.vx[i];o.vz=sim.vz[i];},rest:(x,z)=>S.BEACH.sea-S.groundAt(x,z),free:(x,z)=>props.rolls(x,z,walls)}),at={x:0,z:0};sim.startWaves(seed,0);for(let i=0;i<secs*30;i++){if(push!==undefined&&i===60)sim.bigWave(push);sim.step(1/30);if(i%15===0)walls=props.standing();for(let k=0;k<2;k++){at.x=props.ball.x;at.z=props.ball.z;const d=b.step(1/60,at);if(d>0)props.drift(at.x,at.z);fast=Math.max(fast,d*60);}far=Math.max(far,Math.hypot(props.ball.x-ball.x,props.ball.z-ball.z));top=Math.max(top,b.lift);
   assert.ok(Number.isFinite(props.ball.x+props.ball.z)&&props.ball.x>=.5&&props.ball.x<=15.5&&props.ball.z>0&&props.ball.z<=11.5,'never lost');}return {props,far,top,fast,b,sim};};
 let r=run({x:3,z:11},20);assert.equal(r.far,0,'dry sand: it lies still');r=run({x:12.5,z:4.4},25,1);assert.ok(r.far>.15,'a giant rolls it: '+r.far.toFixed(2));assert.ok(r.top>.05,'and floats it');assert.ok(r.fast<=.91);at(r.props.built.ball,12.5,4.4,'Reset knows its place');
 r=run({x:8,z:1.6},60);assert.ok(S.BEACH.sea-S.groundAt(r.props.ball.x,r.props.ball.z)<.16,'the sea brings it to the shoreline: z '+r.props.ball.z.toFixed(2));for(let s=1;s<5;s++)run({x:2+s*2.6,z:3},40,1,s);
 const f=B({water(_x,_z,o){o.depth=.3;o.vx=0;o.vz=0;},rest:()=>.1,free:()=>true,home:x=>x>8?{x:-1,z:0}:null}),p={x:11,z:2};for(let i=0;i<60*12;i++)f.step(1/60,p);assert.ok(p.x<8.2,'out of the picture: it floats back in');});

ok('10 only the sand view loads it',()=>{const hit=[];const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=path.join(d,e.name);if(e.isDirectory())walk(f);else if(/\.tsx?$/.test(e.name)&&/sandGrab'|sandProps'/.test(fs.readFileSync(f,'utf8')))hit.push(e.name);}};for(const d of ['lib','components','app'])walk(path.join(ROOT,d));assert.deepEqual(hit.sort(),['sandBall.ts','sandEngine.ts','sandEnginePhysics.ts','sandGrab.ts','sandPlan.ts','sandRoom.ts']);
 for(const f of ['sandEngine','sandEnginePhysics','sandPlan'])assert.ok(/import type \{[^}]+\} from '\.\/sandProps'/.test(fs.readFileSync(path.join(ROOT,'lib/sand/'+f+'.ts'),'utf8')));});
console.log(`sand-grab: ${passed} groups pass`);
