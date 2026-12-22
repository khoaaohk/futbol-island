#!/usr/bin/env node
// sand-goals (SANDCASTLE, SAND-7, switch lag_sand): the small football building goals (lib/sand/sandGoals.ts) on the real sand sim.
//  1. every goal: sloppy child-like layouts count, near misses do not   2. the coach's shapes never complete a goal by themselves
//  3. pips fill and go out   4. order, the quiet pause, the second round   5. coins on the first completion only, under the cap
//  6. undo / reset / the wave's strength   7. broken or blocked storage   8. texts are short; nothing reaches the first load
//  9. a look is cheap   10. the room's real timing: pieces rise after the finger lifts (SAND-4), quick building, undo while rising
// 11. the arrow: every idea can be left and comes back   12. coins over the daily cap are paid on a later day, once
// Run: node tests/sand-goals.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),Module=require('module'),ts=require('typescript');
const ROOT=path.join(__dirname,'..'),resolve=Module._resolveFilename;
Module._resolveFilename=function(r,...a){return resolve.call(this,r.startsWith('@/')?path.join(ROOT,r.slice(2)):r,...a);};
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,f);
const S=require(path.join(ROOT,'lib/sand/sandSim.ts')),P=require(path.join(ROOT,'lib/sand/sandSpots.ts')),G=require(path.join(ROOT,'lib/sand/sandGoals.ts'));
let passed=0;const ok=(name,fn)=>{try{fn();passed++;}catch(e){console.error('FAIL',name);throw e;}};
const memory=init=>{const m=new Map(init);return {getItem:k=>m.get(k)??null,setItem:(k,v)=>{m.set(k,String(v));},m};};
const X=S.GOAL.x,Z=S.GOAL.z;
/** A beach with the goals on it. Layouts are [dx, out]: metres along the shore from the goal, metres from the goal to the sea. */
function beach({at='keeper',preset=null,store=memory(),pay=()=>true,grid=S.GRID_FINE}={}){
 const sim=S.createSandSim(grid);if(preset)P.applyPreset(sim,preset);
 const done=G.SAND_GOALS.map(g=>g.id);if(at&&!store.getItem(G.SAND_GOALS_KEY))store.setItem(G.SAND_GOALS_KEY,JSON.stringify({v:1,done:done.slice(0,done.indexOf(at))}));
 const o={sim,store,said:[],paid:[],shows:0,t:0,mine:false};
 o.g=G.createSandGoals({scene:()=>G.sceneOf(sim,o.mine),show:()=>{o.shows++;},say:l=>o.said.push(l),pay:(id,c)=>{const r=pay(id,c);if(r)o.paid.push([id,c]);return r;},now:()=>o.t,random:()=>.4,store});
 const room=()=>{sim.sand=99;o.mine=true;};
 o.T=(...ps)=>{for(const [x,y] of ps){room();o.g.begin(X+x,Z-y);const r=sim.tower(X+x,Z-y);assert.ok(r>0,`a tower stands at ${x}, ${y}`);const w=sim.towers[sim.towers.length-1];o.g.trace(w.x,w.z);/* it may stand beside the tap (towerPlace), as sandRoom.ts end() does */o.g.end('tower',true);o.g.built();}return o;};
 o.W=(...ps)=>{room();o.g.begin(X+ps[0][0],Z-ps[0][1]);for(let i=1;i<ps.length;i++){const a=ps[i-1],b=ps[i],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/.24));for(let k=0;k<n;k++){const u=j=>[X+a[0]+(b[0]-a[0])*j/n,Z-a[1]-(b[1]-a[1])*j/n];sim.wall(...u(k),...u(k+1),'m');}o.g.trace(X+b[0],Z-b[1]);}o.g.end('wall',true);o.g.built();return o;};
 o.D=(...ps)=>{room();o.g.begin(X+ps[0][0],Z-ps[0][1]);for(let i=0;i<ps.length;i++){const a=ps[Math.max(0,i-1)],b=ps[i],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/.15));for(let k=0;k<=n;k++)sim.dig(X+a[0]+(b[0]-a[0])*k/n,Z-a[1]-(b[1]-a[1])*k/n,.42,.12);o.g.trace(X+b[0],Z-b[1]);}o.g.end('dig',true);o.g.built();return o;};
 o.lit=()=>{let n=0;for(let m=o.g.view.mask;m;m>>=1)n+=m&1;return n;};
 return o;}
const yes={
 keeper:[b=>b.T([0,1.3]),b=>b.T([-.9,1.6]),b=>b.T([.8,2.2]),b=>b.T([3.5,2],[.3,1.2]),b=>b.W([-2,2],[2,2]).T([.1,1.5])],
 'back-four':[b=>b.T([-3,2.5],[-1,2.7],[1,2.7],[3,2.5]),b=>b.T([2.6,1.9],[-2.2,2.6],[.3,2.1],[-.8,2.9]),b=>b.T([-3.2,1.2],[-1.1,2.3],[1.4,2.2],[3,1.1]),
  b=>b.T([-2.4,3.8],[-1,3],[.6,2],[1.9,1.2]),b=>b.T([-1,2],[-.3,2.1],[.4,1.9],[1.1,2.1]),b=>b.T([0,1.3],[4.5,5],[-3.6,2.8],[-1.2,3.2],[.9,2.6],[3.9,3])],
 'free-kick-wall':[b=>b.W([-1,2],[1,2]),b=>b.W([-.2,3],[1.1,2.4]),b=>b.W([-3,2],[-1,2.6],[.5,2.2],[3,3]),b=>b.W([-.7,2],[-.2,2.1]).W([-.1,2.1],[.5,2]),b=>b.W([-1.2,1],[-.8,1.6],[0,1.9],[.8,1.6],[1.2,1])],
 'midfield-three':[b=>b.T([-1.5,3.4],[1.5,3.4],[0,5]),b=>b.T([-1.5,4.8],[1.2,5],[.2,3.2]),b=>b.T([-3,2],[-1,2.2],[1,2.2],[3,2],[-1.7,3.9],[.2,5.3],[1.4,4.2]),b=>b.T([.5,3],[2.3,3.8],[1,4.9]),b=>b.T([-1,2.5],[-.4,3.4],[.3,2.6])],
 'low-block':[b=>b.T([-1.7,1.8],[0,2],[1.7,1.8]).W([-1.7,1.8],[0,2],[1.7,1.8]),b=>b.T([-1.5,1.2],[.2,2.4],[1.6,.9]).W([-1.2,1.3],[.2,2.2]).W([.5,2.1],[1.5,1.2]),b=>b.W([-2,1],[-1.8,2],[1.8,2.2],[2,1]).T([-1.9,2],[1.9,2.1],[0,2.4]),
  b=>b.T([-2.6,1.6],[-.6,1.7],[1.2,1.9],[2.8,1.4]).W([-2.5,1.6],[-.6,1.6],[1.2,1.8])],
 screen:[b=>b.T([-1.5,1.8],[1.5,1.8]).D([-1,3],[1,3]),b=>b.D([-1,3.4],[.2,3.1],[1.2,3.5]).T([-1.7,2],[0,2.2],[1.8,1.9]),b=>b.T([-3,2.4],[-1,2.6],[1,2.5],[3,2.3]).D([.3,4],[2,3.8]),b=>b.T([-1.4,1.6],[1.3,2]).D([-.9,3.2]).D([-.1,3]).D([.8,3.3])],
 'banks-of-four':[b=>b.T([-3,2],[-1,2.2],[1,2.2],[3,2],[-3,4.2],[-1,4.4],[1,4.4],[3,4.2]),b=>b.T([-2.4,1.5],[2.6,4.6],[-1,1.9],[-2.7,3.9],[.7,2],[.9,4.2],[2.3,1.4],[-.8,4.4]),
  b=>b.T([-3,3.4],[-1.4,2.8],[.4,2],[2,1.2],[-2,5.6],[-.3,4.9],[1.4,4.2],[3.1,3.4]),b=>b.T([0,1.15],[-2.5,2],[-.9,2.3],[.8,2.1],[2.4,2.4],[-3,3.8],[-1,3.5],[.7,3.9],[2.9,3.6])],
};
const no={
 keeper:[b=>b.T([0,3.6]),b=>b.T([2.6,1]),b=>b.T([1.3,-.7]),b=>b.W([-1,1.5],[1,1.5])],
 'back-four':[b=>b.T([-1,1.5],[1,1.5],[-1,3.5],[1,3.5]),b=>b.T([0,1.4],[.1,2.6],[-.1,3.8],[0,5]),b=>b.T([-2,2],[0,2],[2,2]),b=>b.T([3,2],[4,2.1],[5,2],[6,2.1]),b=>b.T([-2,1.4],[-.7,3.6],[.7,1.4],[2,3.6])],
 'free-kick-wall':[b=>b.W([0,1.2],[0,5]),b=>b.W([-.3,2],[.2,2]),b=>b.W([3,2],[5,2]),b=>b.W([-2,-.9],[2,-.9]),b=>b.T([0,2])],
 'midfield-three':[b=>b.T([-2,3.5],[0,3.6],[2,3.5]),b=>b.T([-1,1],[1,1],[0,2]),b=>b.T([-3,2.5],[-1,2.7],[1,2.7],[3,2.5]),b=>b.T([-1.4,1.3],[1.4,1.3],[-2,5.4],[2,5.4],[0,5.6])],
 'low-block':[b=>b.T([-1.7,1.8],[0,2],[1.7,1.8]),b=>b.T([-2,4.6],[0,4.7],[2,4.6]).W([-2,4.6],[2,4.6]),b=>b.T([-1.5,2],[1.5,2]).W([-1.5,2],[1.5,2]),b=>b.T([-2.4,1.8],[0,2],[2.4,1.8]).W([-2.4,1.8],[0,2])],
 screen:[b=>b.D([-1,3],[1,3]),b=>b.T([-1.5,3.6],[1.5,3.6]).D([-1,2],[1,2]),b=>b.T([-1.5,1.8],[1.5,1.8]).D([0,2.8],[0,5]),b=>b.T([-1.5,1.8],[1.5,1.8]).D([0,3])],
 'banks-of-four':[b=>b.T([-3,2],[-1,2],[1,2],[3,2],[-2,4],[0,4],[2,4]),b=>b.T(...[-4.2,-3,-1.8,-.6,.6,1.8,3,4.2].map((x,i)=>[x,2+(i%2)*.25])),b=>b.T([-1,1],[1,1],[-1,2.3],[1,2.3],[-1,3.6],[1,3.6],[-1,5],[1,5]),b=>b.T([-3,2],[-1,2],[1,2],[3,2])],
};
for(const g of G.SAND_GOALS){if(g.id==='clean-sheet')continue;
 ok('1 '+g.id,()=>{assert.ok(yes[g.id].length>=4&&no[g.id].length>=3);
  for(const grid of [S.GRID_FINE,S.GRID_LIGHT,S.GRID_ULTRA])yes[g.id].forEach((f,i)=>{const b=f(beach({at:g.id,grid}));assert.ok(b.g.view.done&&b.g.view.id===g.id,`${g.id}: layout ${i+1} counts (${grid.cols}), pips ${b.lit()}`);assert.equal(b.lit(),g.pips);assert.equal(b.said.length,1);assert.ok(b.said[0].startsWith(g.idea));});
  no[g.id].forEach((f,i)=>{const b=f(beach({at:g.id}));assert.ok(!b.g.view.done,`${g.id}: near miss ${i+1} does not count`);assert.ok(b.lit()<g.pips);assert.equal(b.said.length,0);});});}

ok('1 clean sheet',()=>{const id='clean-sheet',walls=[b=>b.W([-1,2],[1,2]),b=>b.T([0,1.4]),b=>b.T([-2,2],[2,2]),b=>b.W([-1.4,-.5],[-1.5,1.4],[1.5,1.4],[1.4,-.5])];
 for(const s of [.5,.7,1])for(const f of walls){const b=f(beach({at:id}));assert.equal(b.lit(),1);b.g.waveSent(s);assert.equal(b.lit(),2,'the wave is on its way');b.g.waveDone(true,s);assert.ok(b.g.view.done);assert.equal(b.lit(),3);}
 const miss=(f,s,dry)=>{const b=f(beach({at:id}));b.g.waveSent(s);b.g.waveDone(dry,s);assert.ok(!b.g.view.done);assert.equal(b.said.length,0);return b;};
 assert.equal(miss(walls[0],1,false).lit(),1,'a wet ball: try again, no words');miss(walls[0],.49,true);miss(b=>b,1,true);
 const p=beach({at:id,preset:P.sandSpot('north-west').preset});p.g.waveSent(1);p.g.waveDone(true,1);assert.ok(!p.g.view.done,'the coach\'s own castle is not yours');
 const n=walls[0](beach({at:id}));n.g.waveDone(true,0);assert.ok(!n.g.view.done,'a wave you did not send');
 n.g.waveSent(1);n.g.waveDone(true,1);assert.ok(n.g.view.done,'the next try counts');});

ok('2 presets do not complete goals',()=>{for(const spot of P.SAND_SPOTS)for(const g of G.SAND_GOALS){const b=beach({at:g.id,preset:spot.preset});
  b.t=5000;b.g.tick(false);b.g.reset('fresh');b.g.reset('mended');assert.ok(!b.g.view.done,`${spot.id} / ${g.id}`);assert.ok(b.lit()<g.pips);
  if(g.id!=='clean-sheet'){b.D([5.6,7]);b.g.begin(X,Z-2);b.g.end('smooth',true);b.g.built();assert.ok(!b.g.view.done,`${spot.id} / ${g.id}: work somewhere else does not count`);}}
 const b=beach({at:'back-four',preset:P.sandSpot('north-west').preset});assert.equal(b.lit(),3,'one pip stays open');b.W([-1,2.7],[1,2.7]);assert.ok(b.g.view.done,'closing the gap in the coach\'s back four counts');});

ok('3 pips',()=>{const b=beach({at:'back-four'});assert.equal(b.lit(),0);const n=[];for(const p of [[-3,2.5],[-1,2.7],[1,2.7]]){b.T(p);n.push(b.lit());}assert.deepEqual(n,[1,2,3]);
 b.sim.towers[0].alive=false;b.t=500;b.g.tick(false);assert.equal(b.lit(),3,'at most one look a second');b.t=1600;b.g.tick(true);assert.equal(b.lit(),3,'not under a finger');b.g.tick(false);assert.equal(b.lit(),2,'a tower the sea took goes out');
 const shows=b.shows;for(let i=0;i<20;i++){b.t+=1100;b.g.tick(false);}assert.equal(b.shows,shows,'nothing changed: nothing is drawn');
 const l=beach({at:'low-block'}).T([-1.7,1.8],[0,2]);assert.equal(l.g.view.mask,0b101);l.W([-1.7,1.8],[0,2]);assert.equal(l.g.view.mask,0b111);
 const k=beach({at:'banks-of-four'}).T([-3,2],[-1,2],[1,2],[3,2],[-2,4],[0,4]);assert.equal(k.g.view.mask,0b111111);});

ok('4 order and pause',()=>{const b=beach({at:null}),ids=G.SAND_GOALS.map(g=>g.id);assert.equal(b.g.view.id,'keeper');b.T([0,1.4]);assert.ok(b.g.view.done&&b.g.speaking);
 b.t=G.SAY_MS+1;assert.ok(!b.g.speaking);b.g.tick(false);assert.equal(b.g.view.id,'keeper','quiet first');b.t=G.SAY_MS+G.QUIET_MS+1;b.g.tick(true);assert.equal(b.g.view.id,'keeper','not under a finger');b.g.tick(false);assert.equal(b.g.view.id,'back-four');assert.ok(!b.g.view.done);assert.equal(b.lit(),1,'the keeper already counts as the first tower');
 const store=memory([[G.SAND_GOALS_KEY,JSON.stringify({v:1,done:ids})]]),r=beach({at:null,store}),seen=new Set();let last=null;
 for(let i=0;i<8;i++){const id=r.g.view.id;assert.notEqual(id,last);last=id;seen.add(id);// finish it by hand: a fresh beach with the right layout
  r.sim.reset();r.g.reset('fresh');if(id==='clean-sheet'){r.W([-1,2],[1,2]);r.g.waveSent(1);r.g.waveDone(true,1);}else yes[id][0](r);assert.ok(r.g.view.done,id);r.t+=G.SAY_MS+G.QUIET_MS+1;r.g.tick(false);}
 assert.equal(seen.size,8,'every idea comes round again');assert.equal(r.paid.length,0,'repeats give no coins');});

ok('5 coins',()=>{const store=memory(),b=beach({at:null,store}).T([0,1.4]);assert.deepEqual(b.paid,[['keeper',G.SAND_GOAL_COINS]]);assert.equal(b.said[0],G.sandGoal('keeper').idea+' +3 coins');
 b.T([.9,2.2]);assert.equal(b.paid.length,1);const again=beach({at:null,store});assert.equal(again.g.view.id,'back-four','remembered on this device');
 const cap=beach({pay:()=>false}).T([0,1.4]);assert.ok(cap.g.view.done);assert.equal(cap.said[0],G.sandGoal('keeper').idea,'over the daily cap: the goal still counts');
 const none=beach({pay:()=>{throw new Error('no wallet');}}).T([0,1.4]);assert.ok(none.g.view.done);
 const mem=memory();globalThis.localStorage=mem;let n=0;for(let i=0;i<8;i++)if(P.takePaidRun('2026-12-21'))n++;assert.equal(n,P.SAND_PAID_RUNS_PER_DAY);delete globalThis.localStorage;});

ok('11 next idea',()=>{const ids=G.SAND_GOALS.map(g=>g.id),b=beach({at:null}),went=[];for(let i=0;i<9;i++){went.push(b.g.view.id);b.g.skip();}assert.deepEqual(went,[...ids,'keeper'],'in order, and round again');b.g.skip();
 assert.deepEqual(G.readGoals(b.store).done,[]);assert.equal(b.said.length+b.paid.length,0,'a skip says and pays nothing');assert.equal(b.g.view.id,'free-kick-wall');
 assert.equal(beach({at:null,store:b.store}).g.view.id,'free-kick-wall','the same idea on the next visit');
 b.W([-1,2],[1,2]);assert.ok(b.g.view.done);b.g.skip();assert.equal(b.g.view.id,'midfield-three','the arrow also ends the pause');b.t+=60000;b.g.tick(false);assert.equal(b.g.view.id,'midfield-three');
 const back=[];for(let i=0;i<7;i++){back.push(b.g.view.id);b.g.skip();}assert.deepEqual(back,[...ids.slice(3),'keeper','back-four'],'the skipped ones come back, the done one does not');
 const c=beach({at:'back-four'}).T([-3,2.5],[-1,2.7],[1,2.7]);c.g.skip();while(c.g.view.id!=='back-four')c.g.skip();assert.equal(c.lit(),3,'the castle still counts');c.T([3,2.5]);assert.ok(c.g.view.done);
 const one=beach({at:'clean-sheet'});assert.equal(one.g.view.id,'clean-sheet');one.g.skip();assert.equal(one.g.view.id,'keeper','only one left: another idea all the same');one.T([0,1.4]);assert.ok(one.g.view.done);assert.equal(one.paid.length,0);one.g.skip();assert.equal(one.g.view.id,'clean-sheet');
 const free=beach({at:null,store:memory([[G.SAND_GOALS_KEY,JSON.stringify({v:1,done:ids})]])}),seen=new Set();let last=null;for(let i=0;i<8;i++){assert.notEqual(free.g.view.id,last);last=free.g.view.id;seen.add(last);free.g.skip();}assert.equal(seen.size,8,'all done: all of them again');});

ok('12 coins over the daily cap come later',()=>{const ids=G.SAND_GOALS.map(g=>g.id),wallet=memory(),store=memory();let day='2026-12-21';globalThis.localStorage=wallet;const got=[];
 const pay=id=>{if(!P.takePaidRun(day))return false;got.push(day.slice(-2)+' '+id);return true;};
 const visit=list=>{for(const id of list){const b=beach({at:null,store,pay});for(let i=0;b.g.view.id!==id&&i<40;i++)b.g.skip();assert.equal(b.g.view.id,id);if(id==='clean-sheet'){b.W([-1,2],[1,2]);b.g.waveSent(1);b.g.waveDone(true,1);}else yes[id][0](b);assert.ok(b.g.view.done,id);assert.equal(b.said[0].endsWith('+3 coins'),b.paid.length===1);}};
 try{visit(ids);assert.deepEqual(got,ids.slice(0,3).map(i=>'21 '+i));assert.deepEqual(G.readGoals(store).owed,ids.slice(3));visit([ids[3],ids[4]]);assert.equal(got.length,3,'the same day: still over the cap');
  day='2026-12-22';visit([ids[0],...ids.slice(3)]);assert.deepEqual(got.slice(3),ids.slice(3,6).map(i=>'22 '+i),'a paid goal never pays again, the owed ones do, three a day');
  day='2026-12-23';visit(ids);assert.deepEqual(got.slice(6),ids.slice(6).map(i=>'23 '+i));day='2026-12-24';visit(ids);assert.equal(got.length,8,'once per goal, ever');assert.deepEqual(G.readGoals(store).owed,[]);}finally{delete globalThis.localStorage;}
 const old=G.readGoals(memory([[G.SAND_GOALS_KEY,'{"v":1,"done":["keeper"],"owed":["screen",7],"at":"nope"}']]));assert.deepEqual([old.done,old.owed,old.at],[['keeper'],[],null]);});

ok('6 undo and reset',()=>{const b=beach({at:'keeper',preset:P.sandSpot('coral-cay').preset});assert.ok(!b.g.view.done);
 const u=beach({at:'back-four'}).T([-3,2.5],[-1,2.7],[1,2.7]);u.sim.towers.pop();u.g.undone();assert.equal(u.lit(),2);u.T([1,2.7],[3,2.5]);assert.ok(u.g.view.done);u.sim.towers.pop();u.g.undone();assert.ok(u.g.view.done,'done stays done');
 const m=beach({at:'back-four'}).T([-3,2.5],[-1,2.7],[1,2.7]);m.sim.towers[0].alive=false;m.T([3,2.5]);assert.ok(!m.g.view.done);m.sim.towers[0].alive=true;m.g.reset('mended');assert.ok(m.g.view.done,'Reset brings the washed tower back');
 const w=beach({at:'back-four'}).T([-3,2.5],[-1,2.7],[1,2.7]);w.g.waveSent(.3);w.g.undone();assert.equal(w.lit(),3,'undoing a wave does not lose a stroke');w.T([3,2.5]);assert.ok(w.g.view.done);});

ok('7 storage',()=>{for(const bad of ['{','null','[]','7','{"v":2}','{"v":1,"done":"x"}','{"v":1,"done":[1,null,"nope"]}']){const s=memory([[G.SAND_GOALS_KEY,bad]]);const b=beach({at:null,store:s});assert.equal(b.g.view.id,'keeper',bad);assert.equal(b.g.view.small,false);b.T([0,1.4]);assert.ok(b.g.view.done);assert.deepEqual(G.readGoals(s).done,['keeper']);}
 const shut={getItem(){throw new Error('blocked');},setItem(){throw new Error('full');}};for(const store of [shut,null]){const b=(()=>{const sim=S.createSandSim(S.GRID_LIGHT);let paid=0;const g=G.createSandGoals({scene:()=>G.sceneOf(sim,true),show(){},say(){},pay:()=>{paid++;return true;},store,now:()=>0});g.fold(true);assert.equal(g.view.small,true);sim.sand=9;g.begin(X,Z-1.6);sim.tower(X,Z-1.6);g.end('tower',true);g.built();return {g,paid};})();assert.ok(b.g.view.done);assert.equal(b.paid,1);}
 const s=memory(),b=beach({at:null,store:s});b.g.fold(true);assert.equal(beach({at:null,store:s}).g.view.small,true);b.g.fold(false);assert.equal(G.readGoals(s).small,false);});

ok('8 texts and first load',()=>{const words=s=>s.split(/\s+/).length;assert.equal(G.SAND_GOALS.length,8);
 for(const g of G.SAND_GOALS){assert.ok(words(g.title)<=3,g.title);assert.ok(words(g.build)<=8,g.build);assert.ok(words(g.idea)<=12&&g.idea.length<=70,g.idea);assert.ok(!/[\u2013\u2014]/.test(g.title+g.build+g.idea));}
 const read=f=>fs.readFileSync(path.join(ROOT,f),'utf8'),users=[];
 const walk=d=>{for(const e of fs.readdirSync(path.join(ROOT,d),{withFileTypes:true})){const f=d+'/'+e.name;if(e.isDirectory())walk(f);else if(/\.tsx?$/.test(e.name)&&/sandGoals|SandGoalCard/.test(read(f)))users.push(f);}};for(const d of ['app','components','lib'])walk(d);
 assert.deepEqual(users.sort(),['components/sand/SandGoalCard.tsx','components/sand/SandHud.tsx','lib/sand/sandRoom.ts'],'only the building view (loaded behind lag_sand) knows the goals');
 assert.ok(!/IslandBrush|display-font/.test(read('components/sand/SandGoalCard.module.css')));});

ok('10 the real timing: walls and towers rise after the finger lifts',()=>{const Q=require(path.join(ROOT,'lib/sand/sandPlan.ts'));
 // the room's own order (sandRoom.ts begin / end / work): plan.begin, goals.begin, the tool, plan.end, goals.end, built() once nothing rises
 const table=(at,preset)=>{const sim=S.createSandSim(S.GRID_FINE);if(preset)P.applyPreset(sim,preset);const plan=Q.createSandPlan(sim,false),store=memory(),ids=G.SAND_GOALS.map(g=>g.id);store.setItem(G.SAND_GOALS_KEY,JSON.stringify({v:1,done:ids.slice(0,ids.indexOf(at))}));
  const o={sim,plan,t:0,later:false,early:0};o.g=G.createSandGoals({scene:()=>G.sceneOf(sim,plan.mine),show(){},say(){},pay:()=>false,now:()=>o.t,store});
  const built=()=>{if(o.later&&!sim.rising){o.later=false;o.g.built();}};
  o.wait=s=>{for(let k=0;k<s*60;k++){o.t+=16;if(sim.rising)sim.rise(1/60);built();o.g.tick(false);}};
  const stroke=(kind,pts,f)=>{plan.begin();built();o.g.begin(...pts[0]);for(const p of pts)o.g.trace(...p);assert.ok(f()!==null,kind);plan.end(true);o.g.end(kind,true);o.later=true;const was=o.g.view.done;built();if(sim.rising&&o.g.view.done&&!was)o.early++;};
  o.T=(...ps)=>{for(const p of ps){const q=[X+p[0],Z-p[1]];stroke('tower',[q],()=>sim.tower(q[0],q[1],0,true,.3));o.wait(o.pause);}return o;};
  o.W=(...ps)=>{const l=[];for(let i=1;i<ps.length;i++)for(let k=i>1?1:0;k<=20;k++)l.push([X+ps[i-1][0]+(ps[i][0]-ps[i-1][0])*k/20,Z-ps[i-1][1]-(ps[i][1]-ps[i-1][1])*k/20]);stroke('wall',l,()=>sim.wallPath(l,'m',.6));o.wait(o.pause);return o;};
  // one pass of the spade at the room's own depth (BRUSH.dig: a tap, then .2 m a pass)
  o.D=(...ps)=>{const l=ps.map(p=>[X+p[0],Z-p[1]]);stroke('dig',l,()=>{let r=sim.dig(l[0][0],l[0][1],.42,.11);for(let i=1;i<l.length;i++){const L=Math.hypot(l[i][0]-l[i-1][0],l[i][1]-l[i-1][1]),n=Math.ceil(L/.105);for(let k=1;k<=n;k++)r=sim.dig(l[i-1][0]+(l[i][0]-l[i-1][0])*(k-.5)/n,l[i-1][1]+(l[i][1]-l[i-1][1])*(k-.5)/n,.42,.2/(1.067*.42)*L/n,(l[i][0]-l[i-1][0])/L,(l[i][1]-l[i-1][1])/L)??r;}return r;});o.wait(o.pause);return o;};return o;};
 const single=new Set(['screen:4']);// four separate single taps are made with a longer press than one pass
 for(const pause of [1,.05])for(const id of Object.keys(yes))yes[id].forEach((f,i)=>{if(single.has(id+':'+(i+1)))return;const b=table(id);b.pause=pause;f(b);b.wait(1);assert.ok(b.g.view.done,`${id} ${i+1}, ${pause} s between strokes`);assert.equal(b.early,0,'never before it stands');});
 for(const id of Object.keys(no))no[id].forEach((f,i)=>{const b=table(id);b.pause=.05;f(b);b.wait(1);assert.ok(!b.g.view.done,`${id}: near miss ${i+1}`);});
 for(const [at,spot] of [['back-four','north-west'],['back-four','palm-coast'],['keeper','coral-cay'],['low-block','south-east']]){const b=table(at,P.sandSpot(spot).preset),t=b.sim.towers[0];b.pause=1;for(const q of b.sim.towers){b.g.begin(q.x,q.z);b.g.end('tower',true);b.g.built();}assert.ok(!b.g.view.done,at+': a new flag on the coach\'s tower is not building');assert.ok(t);}
 const u=table('back-four');u.pause=1;u.T([-3,2.5],[-1,2.7],[1,2.7]);u.pause=0;u.T([3,2.5]);assert.ok(!u.g.view.done);u.plan.undo();u.g.undone();u.wait(1);assert.ok(!u.g.view.done,'undone while it was rising');u.pause=1;u.T([3,2.5]);assert.ok(u.g.view.done);});

ok('9 cost',()=>{const b=beach({at:'banks-of-four',grid:S.GRID_ULTRA});b.T(...Array.from({length:22},(_,i)=>[-5+(i%8)*1.4,1.6+Math.floor(i/8)*1.5+(i%3)*.2]).filter(p=>Math.hypot(p[0],p[1])>1.3));b.W([-5,3],[5,3.4],[-5,3.8],[5,4]);const sc=G.sceneOf(b.sim,true),worst={};
 for(const g of G.SAND_GOALS){lookOnce(g.id);let w=0;for(let i=0;i<5;i++)w=Math.max(w,lookOnce(g.id));worst[g.id]=+w.toFixed(2);}
 function lookOnce(id){const t=performance.now();G.lookAt(id,sc,[]);return performance.now()-t;}
 console.log('   worst look, 22 towers and long walls (ms):',JSON.stringify(worst));assert.ok(Math.max(...Object.values(worst))<30);});
console.log(`sand-goals: ${passed} passed`);
