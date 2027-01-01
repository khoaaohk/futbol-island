#!/usr/bin/env node
// warm-trim (Dec 4 2026 night, _recovery-nov20/COLD-FREEZE-DEC4.md "TRIM"): lag_warmtrim=log|1|2 on the load warm's fake renderer.
// DARK; log = the same issues as today + first-draw lines; 1 = tier B keeps class a, parks class b until the place / mode is approached
// (one program per calm frame), drops class c; 2 = 1 + class a before frame 0 within wt_budget; tier A is never trimmed. Run: node tests/warm-trim.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),ts=req('typescript');
function tsLoad(file,stubs={}){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,id=>id==='three'?T:id in stubs?stubs[id]:req(id));return m.exports;}
const src=p=>fs.readFileSync(path.join(base,p),'utf8');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const pxClass=tsLoad('lib/graphics/pxClass.ts'),L=tsLoad('lib/lagSwitches.ts',{'./graphics/pxClass':pxClass});
const NB=tsLoad('lib/graphics/noBlockPrograms.ts',{'./firstVisit2':tsLoad('lib/graphics/firstVisit2.ts',{'../lagSwitches':L}),'./firstVisit3':tsLoad('lib/graphics/firstVisit3.ts',{'../lagSwitches':L}),'../loadBeacon':{beacon(){}},'../lagSwitches':L});
const CF=tsLoad('lib/graphics/coldFreeze.ts',{'../lagSwitches':L,'./noBlockPrograms':NB});
const WT=tsLoad('lib/graphics/warmTrim.ts');
const WQ=tsLoad('lib/graphics/warmQueue.ts'),L2=tsLoad('lib/graphics/load2.ts');
const LW=tsLoad('lib/graphics/loadWarm.ts',{/* prime-order (off) */'./primeOrder':{poIssueBlocked:()=>false,poTierAOnly:()=>false},'./firstVisit2':tsLoad('lib/graphics/firstVisit2.ts',{'../lagSwitches':L}),'./firstVisit3':tsLoad('lib/graphics/firstVisit3.ts',{'../lagSwitches':L}),'./load2':L2,'./warmQueue':WQ,'../loadBeacon':{beacon(){}},'../lagSwitches':L,'./noBlockPrograms':{nbMarkReady(){},noBlockFor:()=>null,essentialDraw:NB.essentialDraw},'./coldFreeze':CF,'./warmTrim':WT});

const box=(name,z,x=0,mat=name)=>{const m=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial());m.material.name=mat;m.name=name;m.position.set(x,0,z);return m;};
// tier B: 10 class a (bean-*), 10 class b by place (stadium-* visible at x=2000), 10 class b by mode (swim-pool-* hidden), 10 class c (junk-* hidden)
function fakeLw(trim,latency=200,budget,calm=false/* the front's own rules, as with &lag_calm=0; calm-start's rule has its own case below */,first=null/* what counts as near the start */){
 let clock=0;const programs=[],props=new WeakMap(),beacons=[],used=[];
 const gl={useProgram(p){used.push(p);}};
 const r={info:{programs},extensions:{has:()=>true},shadowMap:{enabled:false},rt:null,beacons,programs,getContext:()=>gl,getRenderTarget:()=>r.rt,setRenderTarget:t=>{r.rt=t;},
  properties:{get(m){let p=props.get(m);if(!p){p={};props.set(m,p);}return p;}},now:()=>clock,tick(ms){clock+=ms;},gl,used,
  compile(target){target.traverse(o=>{const ms=o.material?[o.material]:[];for(const m of ms){const key=m.uuid;let p=programs.find(x=>x.cacheKey===key);if(!p){const born=clock;p={name:m.name,cacheKey:key,program:{k:key},isReady(){return clock-born>=latency;}};programs.push(p);}r.properties.get(m).currentProgram=p;}});}};
 r.lw=LW.createLoadWarm(r,{now:r.now,beacon:s=>beacons.push(s),parallel:true,idle:()=>{},pace:null,trim,calm,first,wtBudget:budget??(trim==='2'?WT.WT_BUDGET_MS:0)});
 const sc=new T.Scene();sc.add(new T.DirectionalLight());const cam=new T.PerspectiveCamera(50,1,.1,1000);cam.updateMatrixWorld();
 sc.add(box('inview',-10,0,'comic-fx-x-inview'));
 for(let i=0;i<10;i++)sc.add(box('a'+i,200+i,0,'bean-'+i));
 for(let i=0;i<10;i++)sc.add(box('s'+i,0,2000+i,'stadium-'+i));
 for(let i=0;i<10;i++){const b=box('p'+i,0,0,'swim-pool-'+i);b.visible=false;sc.add(b);}
 for(let i=0;i<10;i++){const c=box('c'+i,300+i,0,'junk-'+i);c.visible=false;sc.add(c);}
 sc.add(box('nearby',40,0,'nearby-prop'));// visible, behind the camera, within WT_NEAR_M of the spawn: issued as today
 sc.updateMatrixWorld();r.lw.watch(sc,cam,null);r.sc=sc;r.cam=cam;return r;}
const holdOut=r=>{let n=0;while(r.lw.hold(r.sc,r.cam)&&n++<5000)r.tick(16);return n;};
const P0={x:0,y:0,z:0};
const play=(r,frames,dt,pos=P0,flags=0,speed=1)=>{const b=r.programs.length;for(let i=0;i<frames;i++){r.tick(dt);if(r.lw.pending())r.lw.tick('play',dt,speed<.2);r.lw.where(pos,flags,speed,dt);}return r.programs.length-b;};
const names=r=>r.programs.map(p=>p.name);

ok('switch: DARK (LAG_DEFAULT_OFF); values log|1|2; lag=0 off; wt_budget default 1500, clamped 250..10000',()=>{
 /* =3 is the default since Dec 26 2026 (calm-start) */assert.ok(!L.LAG_DEFAULT_OFF.includes('warmtrim'));
 assert.equal(WT.warmTrim(''),'3');assert.equal(WT.warmTrim('?lag_warmtrim=0'),null);assert.equal(WT.warmTrim('?lag=0'),null);assert.equal(WT.warmTrim(),null,'no page: off');for(const v of ['log','1','2'])assert.equal(WT.warmTrim('?lag_warmtrim='+v),v);
 assert.equal(WT.warmTrim('?lag_warmtrim=4'),null);assert.equal(WT.warmTrim('?lag_warmtrim=3'),'3');assert.equal(WT.wtBudgetMs('',WT.WT_BUDGET3_MS),400);assert.equal(WT.warmTrim('?lag_warmtrim=1&lag=0'),null);
 assert.equal(WT.wtBudgetMs(''),1500);assert.equal(WT.wtBudgetMs('?wt_budget=4000'),4000);assert.equal(WT.wtBudgetMs('?wt_budget=99999'),10000);assert.equal(WT.wtBudgetMs('?wt_budget=1'),250);
});
ok('classes: the measured lists (a = first-minute names; b by mode for pooled ones; visible = by place; else c); names / paths; twins by caster',()=>{
 WT.wtResetForTest();
 for(const n of ['bean-body','comic-fx-ball-energy','comic-highlight-outline','dive-buoys','gashapon-glass','ocean-hole','pickup-glint','shirt-number','D:bean-body','?','D:?'])assert.equal(WT.wtRule(n+' x'),'a',n);
 assert.equal(WT.wtRule('junk-3 c3'),null);assert.equal(WT.wtRule('swim-x p'),'swim');assert.equal(WT.wtRule('train-talk-tag t'),'train');assert.equal(WT.wtRule('player-parachute p'),'ride');assert.equal(WT.wtRule('comic-fx-join-aim j'),null);
 const g=new T.Group();g.name='grp';const m=box('obj',0,0,'');g.add(m);assert.equal(WT.wtName(m),'obj');assert.equal(WT.wtPath(m),'obj/grp');assert.equal(WT.wtName(new T.Mesh(),m),'D:obj');
});
ok('default (no trim): no wt lines, no gl wrap, everything issued as today',()=>{
 const r=fakeLw(null);holdOut(r);play(r,300,16);assert.equal(r.programs.length,42);assert.ok(!r.beacons.some(b=>/^wt:/.test(b)));assert.equal(Object.prototype.hasOwnProperty.call(r.gl,'useProgram'),true);
 const u=r.gl.useProgram;assert.ok(/used\.push/.test(String(u)),'not wrapped');
});
ok('log: the same issues as default (no behaviour change); first draws -> wt:a lines (one per frame); +180 s -> wt:c + wt:sum',()=>{
 const d=fakeLw(null),r=fakeLw('log');holdOut(d);holdOut(r);play(d,300,16);play(r,300,16);assert.deepEqual(names(r),names(d));
 const bean=r.programs.find(p=>p.name==='bean-3');r.gl.useProgram(bean.program);r.gl.useProgram(bean.program);
 play(r,3,16);assert.equal(r.beacons.filter(b=>/^wt:a bean-3 -?\d+$/.test(b)).length,1,r.beacons.filter(b=>/^wt:/.test(b)).join('|'));
 r.tick(WT.WT_LOG_MS);play(r,80,16);const c=r.beacons.filter(b=>/^wt:c /.test(b));assert.equal(c.length,40,'every never-drawn tier-B program');
 assert.ok(r.beacons.some(b=>/^wt:sum a1 b0 c40 /.test(b)),r.beacons.filter(b=>/^wt:sum/.test(b)).join('|'));assert.ok(r.beacons.includes('wt:mode log'));
});
ok('1: after the hold tier B issues class a only; b parked, c dropped; tier A (in view) untouched; wt:park at lw:done',()=>{
 const r=fakeLw('1');holdOut(r);assert.ok(r.lw.pending()<=12,'sifted: only what will be issued is left: '+r.lw.pending());const before=new Set(names(r));play(r,400,16,{x:0,y:0,z:0});
 const n=names(r);assert.ok(n.includes('comic-fx-x-inview'));assert.ok(n.includes('nearby-prop'),'near the spawn: as today');for(let i=0;i<10;i++)assert.ok(n.includes('bean-'+i),'class a '+i);
 for(let i=0;i<10;i++){assert.ok(!n.includes('junk-'+i)||before.has('junk-'+i),'class c dropped');assert.ok(!n.includes('stadium-'+i)||before.has('stadium-'+i),'class b parked');}
 assert.ok(r.lw.parked()>=10,'parked '+r.lw.parked());assert.ok(r.beacons.some(b=>/^wt:park \d+ \d+$/.test(b)),r.beacons.join('|'));
});
ok('1: approaching the place releases its programs: one per calm frame, none on late frames; pooled ones on their mode flag',()=>{
 const r=fakeLw('1');holdOut(r);play(r,400,16);const b0=r.programs.length;
 const near={x:1900,y:0,z:0};assert.equal(play(r,40,WT.WT_BEAT_MS+10,near),0,'late frames: nothing');
 assert.ok(r.beacons.some(b=>/^wt:rel near 10$/.test(b)),r.beacons.filter(b=>/^wt:/.test(b)).join('|'));
 const got=[];for(let i=0;i<60;i++){got.push(play(r,1,16,near));}assert.ok(got.every(x=>x<=1),'one per frame');assert.equal(r.programs.length-b0,10,'all the stadium programs');
 const nPool=r.programs.length;play(r,50,16,near,WT.WT_TRAIN|WT.WT_RIDE);assert.equal(r.programs.length,nPool,'other modes: swim pools stay parked');
 play(r,400,16,near,WT.WT_SWIM);assert.equal(r.programs.length-nPool,10,'in the water: the swim pools');assert.ok(r.beacons.some(b=>/^wt:rel swim 10$/.test(b)));assert.equal(r.lw.parked(),0);
});
ok('1: a fast player releases from further away (speed x WT_LEAD_S); mode flags release swim / train / ride rules',()=>{
 const pl={x:2000,y:0,z:0,r:5};assert.equal(WT.wtNear({x:2000-WT.WT_NEAR_M-100,y:0,z:0},pl,0),false);assert.equal(WT.wtNear({x:2000-WT.WT_NEAR_M-100,y:0,z:0},pl,90),true);
 assert.equal(WT.wtModeHit('swim',WT.WT_SWIM),true);assert.equal(WT.wtModeHit('swim',WT.WT_TRAIN),false);assert.equal(WT.wtModeHit('train',WT.WT_TRAIN|WT.WT_RIDE),true);assert.equal(WT.wtModeHit('ride',0),false);
});
ok('2: the hold keeps the card up after tier A until class a is issued (<= wt_budget), wt:front line; nothing class a left for play',()=>{
 const d=fakeLw('1'),r=fakeLw('2');const nd=holdOut(d),nr=holdOut(r);assert.ok(nr>nd,`2 holds longer: ${nr} vs ${nd}`);
 assert.ok(r.beacons.some(b=>/^wt:front \d+ \d+ 0$/.test(b)),r.beacons.filter(b=>/^(wt|lw):/.test(b)).join('|'));
 for(let i=0;i<10;i++)assert.ok(names(r).includes('bean-'+i));
 const s=fakeLw('2',5000,250);const ns=holdOut(s);assert.ok(ns*16<=250+LW.LW_CAP_MS+64,'budget bounds the hold: '+ns);assert.ok(s.beacons.some(b=>/^wt:front \d+ \d+ [1-9]\d*$/.test(b)));
});
ok('3 (ROUND 3): a front with nothing new to issue ends after WT_FRONT_IDLE_MS with an idle token; =2 keeps its full budget',()=>{
 // every tier-B item already issued (a title that linked class a): the front only sees cache hits + unsifted b / c
 const mk=trim=>{const r=fakeLw(trim,5000,1000);for(let i=0;i<40;i++){r.lw.tick('title');r.tick(16);}return r;};
 const r=mk('3');const n=holdOut(r);const f=r.beacons.find(b=>/^wt:front /.test(b));assert.ok(f,r.beacons.filter(b=>/^(wt|lw):/.test(b)).join('|'));
 const m=/^wt:front (\d+) (\d+) (\d+)( idle)?$/.exec(f);assert.ok(m,f);
 assert.equal(m[2],'0',f);assert.ok(+m[3]>0&&m[4],'idle token: '+f);assert.ok(+m[1]<=WT.WT_FRONT_IDLE_MS+16,'ends after ~150 ms: '+f);// (fake: 13 title links still in flight = the XS's 0 issued)
 assert.ok(WT.WT_FRONT_IDLE_MS===150);
 const q=mk('2');holdOut(q);const g=q.beacons.find(b=>/^wt:front /.test(b));assert.ok(g&&!/ idle$/.test(g)&&+g.split(' ')[1]>=1000,'=2 unchanged (full budget): '+g);
 assert.match(src('lib/graphics/loadWarm.ts'),/const idle=trim==='3'&&left>0&&stats\.issued===wtFrontI0&&\(t-wtFrontStart>=WT_FRONT_IDLE_MS\|\|quietTick&&\(holdGap>=WT_FRONT_IDLE_MS\|\|holdGap===0\)\);/);
});
ok('3 (night-fixes Dec 6, XS `wt:front 869-1003 0 .. idle`): on SLOW card frames (500 ms) the front ends at its FIRST frame with nothing issued, not one frame later',()=>{
 const r=fakeLw('3',5000,1000);for(let i=0;i<40;i++){r.lw.tick('title');r.tick(16);}
 let n=0;while(r.lw.hold(r.sc,r.cam)&&n++<5000)r.tick(500);
 const f=r.beacons.find(b=>/^wt:front /.test(b));const m=/^wt:front (\d+) (\d+) (\d+)( idle)?$/.exec(f||'');assert.ok(m&&m[4],String(f));
 assert.equal(m[2],'0');assert.ok(+m[1]<500,'ended inside the first slow front frame: '+f);
 // fast (16 ms) card frames after a first frame that was not yet clean: the 150 ms clock as in round 3 (unchanged)
 const q=fakeLw('3',5000,1000);holdOut(q);const g=q.beacons.find(b=>/^wt:front /.test(b));
 assert.ok(/ idle$/.test(g)&&+g.split(' ')[1]>=WT.WT_FRONT_IDLE_MS&&+g.split(' ')[1]<=WT.WT_FRONT_IDLE_MS+16,'16 ms frames: ~150 ms: '+g);
});
ok('calm-start (Dec 26 2026): =3 with lag_calm: before the first picture only what it draws; no front; the rest comes in play, one at a time, and nothing is lost; =2 is unchanged',()=>{
 const line=r=>r.beacons.find(b=>/^wt:front /.test(b)),cap=r=>r.beacons.some(b=>/^lw:hold \d+ \S+ cap$/.test(b)),late=['nearby-prop'];
 const a=fakeLw('3',200,1000,true),b=fakeLw('3',200,1000,false),na=holdOut(a),nb=holdOut(b);assert.ok(!cap(a)&&!cap(b));assert.equal(line(a),undefined);assert.ok(line(b));assert.ok(na<nb,'the card is shorter: '+na+' / '+nb);
 assert.deepEqual(names(a),['comic-fx-x-inview']);for(const n of late)assert.ok(names(b).includes(n),'before: '+n);
 let most=0;for(let i=0;i<4000;i++){a.tick(16);const w=names(a).length;if(a.lw.pending())a.lw.tick('play',16,undefined,1);most=Math.max(most,names(a).length-w);}for(const n of names(b))assert.ok(names(a).includes(n),'lost: '+n);assert.ok(most<=1,'one at a time');
 const c=fakeLw('3',5000,1000,true),nc=holdOut(c);assert.ok(cap(c));assert.equal(line(c),undefined);assert.ok(nc*16<=LW.LW_CAP_MS+64,'the card: '+nc*16+' ms');
 const d=fakeLw('2',5000,250,true);holdOut(d);assert.ok(cap(d)&&line(d)&&names(d).some(n=>late.includes(n)),'=2');
});
/** the title's own kinds: ground-* = the first picture's (issued first), and the ones no early picture shows, handed over as the title does */
const early=(r,k=3)=>{r.lw.add(Array.from({length:k},(_,i)=>box('ground-'+i,0,0)),false,true);r.lw.add([box('match-fx-rings',0,0,'comic-fx-match-ring'),box('player-foot-ring',0,0),box('player-jersey',0,0)],true);r.lw.add([box('manhole-glints',0,0)],false,true);};
const LATE=['comic-fx-match-ring','player-foot-ring','player-jersey','manhole-glints'],people=r=>names(r).filter(n=>/^bean-/.test(n)).length,run=(r,n,mode,each)=>{for(let i=0;i<n;i++){r.tick(16);r.lw.tick(mode);each?.();}};
ok('calm-start: a title that waits for its tap goes through the whole list, the kinds no early picture shows at its end',()=>{
 const t=fakeLw('3',50,1000,true);early(t);run(t,400,'title');const n=names(t);for(const x of [...LATE,'nearby-prop','ground-0','bean-9'])assert.ok(n.includes(x),x);
 for(const x of LATE)for(const y of ['ground-2','bean-9'])assert.ok(n.indexOf(x)>n.indexOf(y),x+' before '+y);
 const m=fakeLw('3',50,1000,true);m.lw.add([box('row',0,0,'bean-row'),box('ground-9',0,0)],false,true);run(m,400,'title');assert.ok(names(m).indexOf('ground-9')<names(m).indexOf('bean-row'),'the first picture\'s kinds before the people, whatever the order they come in');
 const v=fakeLw('3',50,1000,false);early(v);run(v,400,'title');assert.ok(names(v).indexOf('player-jersey')<names(v).indexOf('ground-0'),'&lag_calm=0: as before');
});
ok('calm-start: from the tap on, whatever the tick calls itself: what is left of the first picture, then the people one at a time while the driver has nothing to do; nothing else. A busy driver gets no people',()=>{
 for(const mode of ['title','load']){
  const u=fakeLw('3',50,1000,true);early(u);u.lw.tap();let most=0;run(u,400,mode,()=>{const open=u.programs.filter(p=>/^bean-/.test(p.name)&&!p.isReady()).length;most=Math.max(most,open);});
  assert.ok(names(u).includes('ground-2')&&people(u)===10,mode+' '+names(u).join());assert.equal(most,1,'one at a time');assert.deepEqual(names(u).filter(n=>!/^(bean|ground)-/.test(n)),[]);
  const w=fakeLw('3',4000,1000,true);early(w,40);w.lw.tap();run(w,900,mode);assert.ok(names(w).filter(n=>/^ground/.test(n)).length>=36&&people(w)===0,'busy: '+names(w).length);}
 const v=fakeLw('3',50,1000,false);early(v);v.lw.tap();run(v,400,'load');assert.ok(names(v).includes('nearby-prop'),'&lag_calm=0: as before');
});
ok('calm-start: quick = 12 programs and more, 60 ms each or less over all the time the driver had work; then the people come before the first picture too, together',()=>{
 for(const [latency,yes] of [[200,true],[2500,false]]){const r=fakeLw('3',latency,1000,true);early(r,30);assert.equal(r.lw.quick(),false,'nothing known yet');run(r,1200,'title',()=>{if(names(r).length>=24)r.lw.tap();});assert.equal(r.lw.quick(),yes,latency+' ms');}
 const r=fakeLw('3',200,1000,true);early(r,30);let most=0;run(r,30,'title');r.lw.tap();run(r,200,'load',()=>{most=Math.max(most,r.programs.filter(p=>/^bean-/.test(p.name)&&!p.isReady()).length);});assert.equal(people(r),10);assert.ok(most>1,'not one by one');
});
/** first-draw (Dec 27 2026): with the engine that makes first draws before control (firstDraw.ts; here one that draws nothing) */
const eager=r=>{r.lw.first(()=>({title:false,offer:()=>true,step:()=>0,busy:()=>false,answered:()=>false,left:0,made:0,factor:1,dispose(){}}));return r;},open=r=>r.programs.filter(p=>!p.isReady()).length;
ok('first-draw: the people come beside the first picture\'s last programs, four on their way at the most while the card waits, and it waits no longer for them; without the engine as before',()=>{
 const card=r=>{let n=0,most=0;while(r.lw.hold(r.sc,r.cam)&&n++<5000){most=Math.max(most,open(r));r.tick(16);}return{n,most};},a=eager(fakeLw('3',200,1000,true)),b=fakeLw('3',200,1000,true),A=card(a),B=card(b);
 assert.equal(names(a)[0],'comic-fx-x-inview','the picture comes first');assert.deepEqual(names(a).filter(n=>!/^bean-/.test(n)),['comic-fx-x-inview']);assert.ok(people(a)>1&&A.most>1&&A.most<=4,people(a)+' people, '+A.most+' on their way');assert.equal(people(b),0,'without the engine');assert.equal(A.n,B.n,'the card');
});
ok('first-draw: from the tap on the people come when all of the first picture is on its way, six at the most; a busy driver gets none',()=>{
 for(const mode of ['title','load']){
  const u=eager(fakeLw('3',50,1000,true));early(u);u.lw.tap();let most=0,had=0;run(u,400,mode,()=>{if(people(u)>had){had=people(u);most=Math.max(most,open(u));assert.ok(names(u).filter(n=>/^ground/.test(n)).length===3,'the picture\'s own first');}});
  assert.equal(people(u),10);assert.ok(most>1&&most<=6,'six at the most: '+most);assert.deepEqual(names(u).filter(n=>!/^(bean|ground)-/.test(n)),[]);
  const w=eager(fakeLw('3',4000,1000,true));early(w,40);w.lw.tap();const ground=()=>names(w).filter(n=>/^ground/.test(n)).length;run(w,600,mode,()=>assert.equal(people(w),0,'busy'));assert.ok(ground()>=30,'busy: '+names(w).length);run(w,500,mode,()=>assert.ok(!people(w)||ground()===40,'only when all of the picture is on its way'));}
});
ok('short card: on the title what the first picture sees comes first, also far from the start; what stands beside the picture, or is late by its name, does not; without `spawn` and with &lag_calm=0 as before',()=>{
 const make=(spawn,calm=true)=>{const r=fakeLw('3',50,1000,calm);r.sc.add(box('horizon',0,0,'far-fade'),box('beside',900,0,'beside'),box('truck',0,0,'truck-landing-indicator'));r.sc.children.find(o=>o.name==='horizon').position.set(0,0,-400);r.sc.children.find(o=>o.name==='truck').position.set(0,0,-300);r.sc.updateMatrixWorld();r.lw.watch(r.sc,r.cam,null,spawn);early(r,1);run(r,400,'title');return names(r);};
 const a=make(true),b=make(undefined),c=make(true,false),at=(n,k)=>n.indexOf(k);assert.ok(at(a,'far-fade')>=0&&at(a,'far-fade')<at(a,'bean-0')&&at(a,'far-fade')<at(a,'beside')&&at(a,'far-fade')<at(a,'truck-landing-indicator'),a.join());
 assert.ok(at(b,'far-fade')>at(b,'bean-9'),'without the camera\'s place: '+b.join());assert.ok(at(c,'far-fade')>at(c,'bean-9'),'&lag_calm=0: '+c.join());for(const n of [a,b,c])assert.equal(n.filter(x=>x==='far-fade').length,1);
 const town=src('components/Town.tsx'),warm=src('lib/town/islandWarm.ts');
 const C=/camera\.position\.set\(sceneSpawn\.x\+\(initialFlying\?(\d+):(\d+)\),(\d+)\+initialHeight,sceneSpawn\.z\+\(initialFlying\?(\d+):(\d+)\)\);[^\n]{0,160}camera\.lookAt\(camera\.position\.x-(\d+),initialHeight,camera\.position\.z-(\d+)\)/.exec(town).slice(1).map(Number),up=+/INITIAL_FLIGHT_HEIGHT=(\d+)(?:;|\+lateAlways\()/.exec(town)[1];
 const from=(at,fly)=>{const h=fly?up:0,x=at.x+C[fly?0:1],z=at.z+C[fly?3:4];return {from:[x,C[2]+h,z],to:[x-C[5],h,z-C[6]]};},view=(...o)=>{const v=L2.l2View(...o);return {from:[...v.from],to:[...v.to]};},square={x:103,z:-20},spot={x:40,z:12};/* as Town computes it */
 assert.deepEqual(view(square,'','1'),from(square,true),'with the jetpack');for(const [o,n] of [[[square,'',null],'a first session'],[[spot,'','1'],'a saved spot'],[[square,'?from=arcade','1'],'back from a game'],[[square],'no storage to ask']])assert.deepEqual(view(...o),from(o[0],false),n+': on foot');
 assert.equal(tsLoad('lib/town/walkStart.ts').WELCOME_KEY,'fi2-welcome-v1');assert.match(src('lib/graphics/load2.ts'),/getItem\('fi2-welcome-v1'\)/);
 assert.match(warm,/const v=l2View\(\),lc=new T\.PerspectiveCamera\(70,window\.innerWidth\/window\.innerHeight\*\.52,1,2000\);lc\.position\.set\(\.\.\.v\.from\);lc\.lookAt\(\.\.\.v\.to\);/);assert.ok(Math.abs(Math.tan(35*Math.PI/180)*.52-Math.tan(20*Math.PI/180))<.001,'as wide as Town\'s 40 degrees');
 assert.match(warm,/lw\.watch\(scene,lc,[^\n]{0,90},true\);/);assert.match(warm,/r\.id==='jet',r\.first\);/);
 /* what only Town makes: the title's stand-ins are really made here, and beside them the real things (the street with its cars and signals; the island's ground material from its own line in fields.ts): the same program and the same corners */
 const L0=require('./summit-harness.cjs').createLoader(),V=L0('lib/graphics/trafficVehicles.ts'),G=L0('lib/graphics/groundTint.ts'),none=new Proxy({},{get:()=>()=>[]}),kept={'./trafficVehicles':V,'./groundTint':G,'./softLines':L0('lib/graphics/softLines.ts'),'../town/shoreHills/gate':{cove:()=>null},'./depthTwins':tsLoad('lib/graphics/depthTwins.ts')};
 const PW=tsLoad('lib/graphics/progWarm.ts',new Proxy(kept,{has:(t,k)=>k!=='three',get:(t,k)=>t[k]??none})),made=id=>{const r=PW.PROG_RECIPES.find(x=>x.id===id);assert.equal(r.first,true,id+' comes first');return r.make({scene:new T.Scene()});};
 const paint=m=>{assert.equal(m&&m.isMaterial,true,'a real material');return [m.type,m.customProgramCacheKey(),String(m.onBeforeCompile),m.side,m.transparent,m.blending,m.premultipliedAlpha,m.alphaTest,m.alphaHash,m.fog,m.toneMapped,m.vertexColors,m.flatShading,m.dithering,!!m.map,!!m.normalMap,!!m.envMap,m.depthWrite,m.depthTest,m.colorWrite,JSON.stringify(m.defines??{})];};
 const whole=o=>[...paint(o.material),!!o.isInstancedMesh,!!o.instanceColor,o.castShadow,o.receiveShadow,!!o.geometry.index,...Object.keys(o.geometry.attributes).sort().map(k=>k+o.geometry.attributes[k].itemSize+o.geometry.attributes[k].array.constructor.name+o.geometry.attributes[k].normalized)];
 const roads=[-45,48].map(x=>({x,z:15,w:9,d:310,vertical:true})).concat([-45,90].map(z=>({x:1.5,z,w:263,d:9,vertical:false}))),heads=L0('lib/town/trafficSignals.ts').signalHeadsForNodes(L0('lib/town/roadNetwork.ts').buildRoadNetwork(roads)),sc=new T.Scene();L0('lib/graphics/streetTraffic.ts').createStreetTraffic(sc,[],roads,[],heads);
 const [car,lamps]=made('street');assert.deepEqual(whole(car),whole(sc.getObjectByName('car-body')));assert.deepEqual(whole(lamps),whole(sc.getObjectByName('traffic-signal-lamps')));
 const line=name=>{const t=src('lib/town/fields.ts'),i=t.indexOf(name+'=');assert.ok(i>=0,name);let k=t.indexOf('(',i),d=0;for(;k<t.length;k++){if(t[k]==='(')d++;else if(t[k]===')'&&!--d)break;}return new Function('T','applyGroundTint','INTERIOR_GRASS_COLOR','return '+t.slice(i+name.length+1,k+1))(T,G.applyGroundTint,'#608870');};
 const [land,lawn]=made('ground');assert.deepEqual(paint(land.material),paint(line('landMat')));assert.deepEqual(paint(lawn.material),paint(line('lawnMat')));assert.notDeepEqual(paint(land.material),paint(lawn.material));
 /* every paint with a program of its own that the fields make in the comic look has its stand-in, the pitch lines with the same corners: they had none (Dec 29 2026), and the card waited 1.06 s for them in five first visits of eight */
 const was=[global.document,global.window],pen=new Proxy({},{get:()=>()=>({addColorStop(){}}),set:()=>true});global.document={createElement:()=>({getContext:()=>pen})};global.window={location:{search:'?look=comic'}};
 try{const plain=new T.Material().customProgramCacheKey(),sc=new T.Scene(),own=new Map(),all=['ground','sand'].flatMap(id=>PW.PROG_RECIPES.find(x=>x.id===id).make({scene:sc}));require('./summit-harness.cjs').createLoader()('lib/town/fields.ts').buildFormatFields(sc);
  sc.traverse(o=>{for(const m of o.material?[].concat(o.material):[])if(m.customProgramCacheKey()!==plain)own.set(JSON.stringify(paint(m)),o);});const have=new Set(all.map(o=>JSON.stringify(paint(o.material))));
  for(const [k,o] of own)assert.ok(have.has(k),o.name+': no stand-in on the title for '+o.material.customProgramCacheKey());assert.ok(own.size>=4,[...own.values()].map(o=>o.name).join());
  const lines=sc.getObjectByName('pitch-lines'),soft=all.find(o=>o.material.customProgramCacheKey()===lines.material.customProgramCacheKey()),corners=o=>[!!o.geometry.index,...Object.keys(o.geometry.attributes).sort().map(k=>k+o.geometry.attributes[k].itemSize+o.geometry.attributes[k].array.constructor.name)];
  assert.notEqual(lines.material.customProgramCacheKey(),plain,'the lines have a paint of their own');assert.deepEqual(corners(soft),corners(lines));
 }finally{[global.document,global.window]=was;}
});
/** in play, one program at a time, until nothing is left */
const playOut=r=>{for(let i=0;i<4000&&r.lw.pending();i++){r.tick(16);r.lw.tick('play',16,undefined,1);}};
ok('short card: a kind is asked for once, for the first thing of it in the scene; when that one stands elsewhere and another one is in the first picture, the kind comes with the picture, its shadow too',()=>{
 const make=seen=>{const r=fakeLw('3',50,1000,true),m=new T.MeshBasicMaterial({name:'far-half'}),put=(x,z)=>{const b=new T.Mesh(new T.BoxGeometry(1,1,1),m);b.position.set(x,0,z);b.castShadow=true;r.sc.add(b);};r.shadowMap.enabled=true;put(900,0);put(-900,0);if(seen)put(0,-400);put(700,0);r.sc.updateMatrixWorld();r.lw.watch(r.sc,r.cam,null,true);run(r,400,'title');return names(r);};
 const a=make(true),b=make(false);for(const k of ['far-half',''/* the shadow */]){assert.equal(a.filter(n=>n===k).length,1,k);assert.ok(a.indexOf(k)<a.indexOf('bean-0')&&a.indexOf(k)>=0,k+': '+a.join());assert.ok(b.indexOf(k)>b.indexOf('bean-9'),k+' elsewhere: '+b.join());}
});
ok('short card: the same for shadows: a kind of shadow that a thing elsewhere asked for first, or that only the second thing of its kind in the picture throws, comes with the picture',()=>{
 const make=(things,tap)=>{const r=fakeLw('3',50,1000,true,o=>/^near-/.test(o.name)),mats={};r.shadowMap.enabled=true;for(const [n,z,cast] of things){const b=box(n,z,/^away|^near/.test(n)?900:0);b.material=mats[n]??=b.material;b.castShadow=cast;r.sc.add(b);}r.sc.updateMatrixWorld();eager(r);r.lw.watch(r.sc,r.cam,null,true);if(tap)r.lw.tap();run(r,400,'title');const l=names(r);assert.equal(l.filter(n=>n==='').length,1,'one shadow program: '+l.join());return [l.indexOf(''),l.indexOf('bean-0')];};
 for(const [things,tap,first,n] of [[[['away-hut',0,true],['hut',-40,true]],false,true,'asked for elsewhere'],[[['near-hut',0,true],['hut',-40,true]],true,true,'asked for near the start, after the tap'],[[['hut',-40,false],['hut',-60,true]],false,true,'thrown by the second one'],
  [[['hut',-40,true]],true,true,'its own'],[[['away-hut',0,true],['hut',-40,false]],false,false,'nothing in the picture throws one'],[[['near-hut',0,true],['hut',-40,false]],true,false,'the same after the tap']]){const [d,b]=make(things,tap);assert.equal(d<b,first,n+': '+d+' '+b);}
});
ok('first-draw: what only stands near the start (beside the first picture or behind the camera) comes after what the picture sees; from the tap on after the people too, and in play when the driver had no time for it; without the engine as before',()=>{
 const make=(tap,engine=true,latency=50,ticks=400)=>{const r=fakeLw('3',latency,1000,true,o=>/^hut-/.test(o.name));for(let i=0;i<3;i++)r.sc.add(box('hut-'+i,30+i),box('seen-'+i,-20-i));{const m=new T.MeshBasicMaterial({name:'seen-both'});for(const [n,z] of [['hut-both',40],['both',-40]]){const b=box(n,z);b.material=m;r.sc.add(b);}}r.sc.updateMatrixWorld();if(engine)eager(r);r.lw.watch(r.sc,r.cam,null,true);if(tap)r.lw.tap();run(r,ticks,'title');return r;};
 const at=(r,k)=>{const l=names(r).map((n,i)=>new RegExp('^'+k+'-').test(n)?i:-1).filter(i=>i>=0);return [l[0],l.at(-1),l.length];};
 {const r=make(false);assert.ok(at(r,'seen')[1]<at(r,'hut')[0]&&at(r,'hut')[1]<at(r,'bean')[0],'the title: '+names(r).join());}
 {const r=make(true);assert.ok(at(r,'seen')[1]<at(r,'bean')[0]&&at(r,'bean')[1]<at(r,'hut')[0],'after the tap: '+names(r).join());assert.deepEqual([at(r,'seen')[2],at(r,'bean')[2],at(r,'hut')[2]],[4,10,3]);}
 {const r=make(true,false);assert.ok(at(r,'hut')[1]<at(r,'bean')[0],'without the engine: '+names(r).join());}
 {const r=make(true,true,50,3),c=r.compile;r.compile=t=>{c(t);for(const p of r.programs)if(p.name==='stuck')p.isReady=()=>false;};r.sc.add(box('stuck',-15));r.sc.updateMatrixWorld();holdOut(r);assert.deepEqual([at(r,'bean')[2],at(r,'hut')[2]],[10,0],'not while the card waits: '+names(r).join());}
 {const r=make(true,true,4000);assert.equal(at(r,'hut')[2],0,'a slow driver');holdOut(r);r.latency=0;for(let i=0;i<4000;i++){r.tick(16);r.lw.tick('play',16,false);}assert.equal(at(r,'hut')[2],3,'in play: '+names(r).join());}
});
ok('short card (Dec 27 2026): a group that Town puts away with its first step (L2_NOT_YET) is not waited for wherever it stands, and comes in play; other things in view are; &lag_calm=0 as before',()=>{
 for(const name of ['lesson-cues','live-rooftop-knockout','open-sea-rays','remote-avatars']){assert.ok(L2.L2_NOT_YET.test(name));const r=fakeLw('3',50,1000,true),g=new T.Group(),in2=new T.Group();g.name=name;in2.add(box('cue',-12,0));g.add(in2);r.sc.add(g,box('hut',-12,2));r.sc.updateMatrixWorld();holdOut(r);
  assert.ok(names(r).includes('hut'));assert.ok(!names(r).includes('cue'),name);playOut(r);assert.ok(names(r).includes('cue'),name+' lost');}
 const v=fakeLw('3',50,1000,false),h=new T.Group();h.name='lesson-cues';h.add(box('cue',-12,0));v.sc.add(h);v.sc.updateMatrixWorld();holdOut(v);assert.ok(names(v).includes('cue'),'&lag_calm=0');
});
ok('short card: rings and force fields of players who are not here (a set with nobody in it) are not asked for at all, not even in play; with somebody in it they come in play. An empty set of the first picture\'s own is asked for as before',()=>{
 const set=(name,n)=>{const m=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),4);m.name=m.material.name=name;m.count=n;m.frustumCulled=false;return m;};
 const run=(n,calm=true)=>{const r=fakeLw('3',50,1000,calm),g=new T.Group();g.name='remote-avatars';g.add(set('remote-avatar-rings',n));r.sc.add(g,set('crowd',0));r.sc.updateMatrixWorld();holdOut(r);const card=names(r).slice();playOut(r);return [card.includes('remote-avatar-rings'),names(r).includes('remote-avatar-rings'),card.includes('crowd')];};
 assert.deepEqual(run(0),[false,false,true]);assert.deepEqual(run(2),[false,true,true]);assert.deepEqual(run(0,false),[true,true,true],'&lag_calm=0');
});
ok('short card: what such a group casts is not asked for, and does not stand for the first picture\'s own shadow of the same kind, wherever it comes in the scene',()=>{
 const run=(before,both=true)=>{const r=fakeLw('3',50,1000,true),g=new T.Group(),a=box('cue',-12,0),b=box('hut',-12,2);r.shadowMap.enabled=true;g.name='live-rooftop-knockout';a.castShadow=true;b.castShadow=both;g.add(a);r.sc.add(...(before?[g,b]:[b,g]));r.sc.updateMatrixWorld();holdOut(r);return names(r).filter(n=>!/^bean-/.test(n)).sort();};
 assert.deepEqual(run(true),run(false));assert.deepEqual(run(true),['','comic-fx-x-inview','hut'],'the hut, its shadow');assert.deepEqual(run(true,false),['comic-fx-x-inview','hut'],'nobody else casts');
});
ok('short card: an answer that waited for the driver leaves it free: the rest of the round is asked at once (one question a round left finished programs unseen for up to a second). Two slow answers end it',()=>{
 const run=(slow,trim='3',calm=true)=>{const r=fakeLw(trim,80,1000,calm);r.lw.add(Array.from({length:12},(_,i)=>box('m'+i,0,0)),true);for(let i=0;i<4;i++){r.tick(16);r.lw.tick('title');}assert.equal(r.lw.stats.complete,0);r.tick(400);
  let asked=0;for(const p of r.programs){const q=p.isReady;p.isReady=()=>{if(asked++<slow)r.tick(150);return q.call(p);};}r.tick(16);r.lw.tick('title');return [r.lw.stats.complete,asked];};
 assert.deepEqual(run(1),[LW.LW_POLLS,LW.LW_POLLS]);assert.deepEqual(run(9),[2,2]);assert.deepEqual(run(1,'3',false),[1,1],'&lag_calm=0: as before');assert.deepEqual(run(0),[LW.LW_POLLS,LW.LW_POLLS]);
});
ok('calm-start: what the player wears is part of the first picture when it is seen, hidden parts of it are not; what stands in view is, whatever its name',()=>{
 const r=fakeLw('3',50,1000,true),you=new T.Group();you.name='main-character';const glow=box('character-selection-glow',300,0),shirt=box('player-jersey',300,0),ferry=box('matchday-ferry-body',-12,0);const arm=box('left-shoulder',300,0),fire=box('backpack-flame',300,0);glow.visible=arm.visible=fire.visible=false;you.add(glow,shirt,arm,fire);r.sc.add(you,ferry);r.sc.updateMatrixWorld();
 holdOut(r);assert.deepEqual(names(r).sort(),['backpack-flame','comic-fx-x-inview','matchday-ferry-body','player-jersey']);
 const b=fakeLw('3',50,1000,false),me=new T.Group();me.name='main-character';const arm2=box('left-shoulder',300,0);arm2.visible=false;me.add(arm2);b.sc.add(me);b.sc.updateMatrixWorld();holdOut(b);assert.ok(names(b).includes('left-shoulder'),'&lag_calm=0: as before');
 const z=fakeLw('3',1500,1000,true),me3=new T.Group();me3.name='main-character';const arm3=box('left-shoulder',300,0),ring=box('player-foot-ring',300,0);arm3.visible=ring.visible=false;me3.add(arm3,ring);z.sc.add(me3);z.sc.updateMatrixWorld();assert.ok(holdOut(z)*16>1200,'the scene is looked at a second time');assert.ok(!names(z).includes('left-shoulder')&&!names(z).includes('player-foot-ring'),'nor when the scene is looked at again');
 for(const k of ['pickup-glint beach-sparkles/beach-finds','shirt-number player-shirt-number/player-jersey/armor-torso','D:player-jersey player-jersey/armor-torso','train-glass train-glass/island-line-trains','comic-fx-stroke ball-trail-ribbon','selection-orbit character-orbit-aura/main-character',
  /* short card (Dec 27): drawn in none of 16 starts before 8 s of play */'comic-fx-landing-pool truck-landing-indicator','summit-whale-shark summit-whale-shark/summit-whale-shark-guest','summit-whale-shark-seabed-shadow summit-whale-shark','shark-bodies-causeway causeway-sharks','shark-fins-causeway','farm-decor-blob','east-pier-lighthouse-sweep','east-pier-lighthouse-flash',
  'garden-bed-glows','garden-produce garden-produce/island-jobs','? coin-spot-coaches/coin-spots','coin-spot-coaches','parachute-ball-highlight parachute-ball-highlight/coin-spot-coaches','broken-box-pieces','collected-ball-celebration','job-offer-ring job-offer-ring/island-jobs',/* its shadow comes with the people (loadWarm.ts SOON) */'npc-shadow-batch npc-shadow-batch/street-crowd','warm-miss-npc-shadow-batch'])assert.ok(WT.WT_LATER.test(k),k);
 for(const k of ['train-catenary train-catenary/train-tunnel','bean-body bean-body/armor-torso/player-pelvis','manhole-rims manhole-rims/manhole-covers','beach-finds-main beach-finds-main/beach-finds','backpack-flame backpack-flame/backpack-nozzle-left/player-backpack','comic-fx-jet jetpack-downwash','backpack-mesh backpack-mesh/player-backpack','comic-fx-hit-star ball-hit-stars','sky-dome sky-dome',
  'job-badges job-badges/island-jobs','sea-swell sea-swell-program','manta-shadows-cay cay-mantas','vending-machine vending-machines','garden-shed garden'])assert.ok(!WT.WT_LATER.test(k),k);
});
ok('calm-start: what can stop a picture while its program is missing (never held back: the player, the sky, the sea\'s sheets, a wall close by) is handed over before the rest of the first picture, in the scene\'s order',()=>{
 const make=(calm,when='')=>{const r=fakeLw('3',when==='late'?300:50,1000,calm),you=new T.Group(),ball=(n,at)=>{const m=new T.Mesh(new T.SphereGeometry(400),new T.MeshBasicMaterial());m.name=m.material.name=n;m.position.z=at;return m;};you.name='main-character';for(let i=0;i<20;i++)r.sc.add(box('prop-'+i,-20-i,0));
  you.add(box('my-face',-9,0));r.sc.add(ball('sea-swell',0),you,ball('sky',10));const crest=box('island-sea-crest',-60,0,'sea-crest');crest.visible=false;/* until its columns are made */if(when==='title')r.lw.add([crest],false,true);if(when!=='late')r.sc.add(crest);r.sc.updateMatrixWorld();if(when==='late'){for(let i=0;i<5;i++){r.lw.hold(r.sc,r.cam);r.tick(16);}r.sc.add(crest);}holdOut(r);return names(r);};
 const a=make(true),b=make(false);assert.deepEqual(a.slice(0,4),['sea-swell','my-face','sky','sea-crest'],'and the shore waves\' small program, hidden as they are: half a second after the card in two cold starts of four');for(const when of ['title','late']){const c=make(true,when);assert.equal(c.filter(x=>x==='sea-crest').length,1,when+': handed over before control');if(when==='title')assert.ok(c.indexOf('sea-crest')<4,'left over from the title: '+c.indexOf('sea-crest'));}for(const n of ['sea-swell','my-face','sky','sea-crest',...Array.from({length:20},(_,i)=>'prop-'+i)])assert.equal(a.filter(x=>x===n).length,1,n+': nothing is lost, nothing comes twice');assert.ok(b.indexOf('sea-swell')>b.indexOf('prop-19'),'&lag_calm=0: as before');
 const s=fakeLw('3',4000,1000,true);s.lw.add([box('w0',0,0,'bean-w'),box('w2',0,0,'sea-crest'),box('w1',0,0,'sea-swell')],false,true);s.lw.tap();run(s,100,'load');run(s,9000,'load');assert.deepEqual(names(s).slice(0,2),['sea-crest','sea-swell'],'the sea belongs to the first picture, the people come after');
});
ok('calm-start: the player waits from the tap on (loadWarm\'s own), or from the start on a page without a title; the title itself never says so',()=>{
 const t=src('lib/town/islandWarm.ts');assert.match(t,/lw=installLoadWarm\(renderer\);[^\n]*if\(conductor\.on\)\{if\(!paceIdle\(\)\)lw\?\.few\(\);/);assert.equal(t.split('.few()').length,2);assert.match(src('lib/graphics/loadWarm.ts'),/tap\(\)\{if\(stats\.tapIssued>=0\)return;lw\.few\(\);/);
});
ok('wiring: Town passes the player place + mode flags only with the switch; the beacon keeps wt lines late (72 chars)',()=>{
 const t=src('components/Town.tsx');assert.match(t,/const wtOn=!!lwH&&!!warmTrim\(\);/);
 assert.match(t,/loadWarmFrameStart\(renderer,warmSpeed<\.2,wtOn\?player\.root\.position:undefined,wtF,warmSpeed,conductor\.on\?conductor\.quiet\?2:conductor\.drawing\?3:1:0\);/);
 assert.match(t,/const wtF=wtOn\?\(water\.inWater\?WT_SWIM:0\)\|/);
 const b=src('lib/loadBeacon.ts');assert.match(b,/\|cj\|wt[|)]/);assert.match(b,/\(pb\|sharp\|fl\|warm\|wt[|)]/);
 assert.match(src('lib/graphics/loadWarm.ts'),/const it=qA\.shift\(\)\?\?\(poTierAOnly\(\)\?undefined:nextB\(\)\);/);
});
console.log(failed?`warm-trim: ${failed} FAILED`:'warm-trim: all ok');process.exit(failed?1:0);
