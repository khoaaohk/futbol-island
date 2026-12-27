#!/usr/bin/env node
// cold-freeze (Dec 4 2026, _recovery-nov20/COLD-FREEZE-DEC4.md): (0) the comic targets' size is stable (rtSets.ts rtStable: one rounding,
// 1 px hysteresis; a 1109.4 <-> 1109.6 px wobble = 0 reallocations, a real resize = 1) + wiring; (1) lag_essready: DARK; noblock's
// shared completion (nbMarkReady) and the essential read inside the quiet window (no nb:block essential), settle() behind the card;
// createEssWait's set rule (hidden sky / sea yes, the player's hidden rig no, a far prop no), ess:set / ess:wait done|cap; the comic room
// warm is soft; (2) lag_warmpace=slow|idle|front|log on the load warm's fake renderer: issues per frame, stillness, the front hold,
// lw:p5 lines; default = today's pace. Run: node tests/cold-freeze.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),ts=req('typescript');
function tsLoad(file,stubs={}){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,id=>id==='three'?T:id in stubs?stubs[id]:req(id));return m.exports;}
const src=p=>fs.readFileSync(path.join(base,p),'utf8');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const pxClass=tsLoad('lib/graphics/pxClass.ts'),L=tsLoad('lib/lagSwitches.ts',{'./graphics/pxClass':pxClass});
const RS=tsLoad('lib/graphics/rtSets.ts');
const NB=tsLoad('lib/graphics/noBlockPrograms.ts',{'./firstVisit2':tsLoad('lib/graphics/firstVisit2.ts',{'../lagSwitches':L}),'./firstVisit3':tsLoad('lib/graphics/firstVisit3.ts',{'../lagSwitches':L}),'../loadBeacon':{beacon(){}},'../lagSwitches':L});
const CF=tsLoad('lib/graphics/coldFreeze.ts',{'../lagSwitches':L,'./noBlockPrograms':NB});

// ---- item 0
ok('0: a fractional viewport wobble (1109.4 <-> 1109.6 device px) makes 0 reallocations; the old current-viewport path flipped',()=>{
 const ratio=1.75,heights=[];for(let i=0;i<200;i++)heights.push(i%2?634.06/1:633.94);// css heights whose device height is 1109.4 / 1109.6
 let cur=null,reallocs=0;for(const h of heights){const [w0,h0]=RS.rtSize(375,h,ratio);const s=RS.rtStable(cur,w0,h0);if(cur&&(s[0]!==cur[0]||s[1]!==cur[1]))reallocs++;cur=s;}
 assert.equal(reallocs,0);
 // the XS cause: one css height (634), three rounds in setViewport (1109.5 -> 1110) and floors in setRenderTarget(null) (1109)
 let old=null,oldRe=0;for(let i=0;i<200;i++){const hh=i%2?Math.round(634*ratio):Math.floor(634*ratio);if(old!==null&&hh!==old)oldRe++;old=hh;}
 assert.ok(oldRe>=199,'the old path reallocated every flip');
 const s1=RS.rtStable(null,...RS.rtSize(375,634,ratio));assert.deepEqual(RS.rtStable(s1,...RS.rtSize(375,634,ratio)),s1,'same size: kept');
});
ok('0: a real resize / ratio step reallocates exactly once (hysteresis is 1 px only)',()=>{
 let cur=RS.rtStable(null,...RS.rtSize(375,634,1.75)),n=0;
 for(const [h,r] of [[700,1.75],[700,1.75],[700.3,1.75],[700,2],[700,2],[634,2]]){const s=RS.rtStable(cur,...RS.rtSize(375,h,r));if(s[0]!==cur[0]||s[1]!==cur[1])n++;cur=s;}
 assert.equal(n,3,'700 css, ratio 2, back to 634');assert.equal(RS.RT_WOBBLE_PX,1);
});
ok('0: wiring: the comic pass sizes from the CSS viewport x ratio (never getCurrentViewport), counts rt:resize; beacon keeps rt/ess/wp/lw lines late',()=>{
 const c=src('lib/graphics/comicLook.ts');
 assert.match(c,/renderer\.getViewport\(vp\);const \[w,h\]=stableSize\(vp\.z,vp\.w,renderer\.getPixelRatio\(\)\);/);
 assert.doesNotMatch(c,/getCurrentViewport\(vp\)/);
 assert.match(c,/rtStable\(rtCur,w0,h0\)/);assert.match(c,/beacon\(`rt:resize \$\{s\[0\]\}x\$\{s\[1\]\} \$\{rtResizes\}`\)/);
 assert.match(src('lib/loadBeacon.ts'),/const late=\/\^\(warm\|gov\|px\|nb\|vs\|lw\|ess\|wp\|cj\|wt(\|[a-z0-9]+)*\):(\|\^[a-z]+:)*\|\^rt:resize \|/);/* rc-27: PLAY-SNAGS3's ^tp: sits before ^rt:resize (failed on f2cfab1f0 too) *//* only rt:resize: loadDiag's rt:<size> allocation lines stay inside the 30 s */
});

// ---- switches
ok('switches: essready + warmpace DARK (LAG_DEFAULT_OFF); =1 on; lag=0 off; warmpace values slow|idle|front|log, =1 = slow',()=>{
 assert.ok(!L.LAG_DEFAULT_OFF.includes('essready')&&L.LAG_DEFAULT_OFF.includes('warmpace'));/* essready=2 ON since Dec 26 2026 (calm-start) */
 assert.equal(CF.essReadyOn(''),true);assert.equal(CF.essReadyOn('?lag_essready=0'),false);assert.equal(CF.essReadyOn('?lag=0'),false);assert.equal(CF.essReadyOn('?lag_essready=1'),true);assert.equal(CF.essReadyOn('?lag_essready=1&lag=0'),false);
 assert.equal(CF.warmPace(''),null);for(const v of ['slow','idle','front','log'])assert.equal(CF.warmPace('?lag_warmpace='+v),v);
 assert.equal(CF.warmPace('?lag_warmpace=1'),'slow');assert.equal(CF.warmPace('?lag_warmpace=fast'),null);assert.equal(CF.warmPace('?lag_warmpace=slow&lag=0'),null);
});

// ---- item 1: noblock with ess
function fakeNb(ess){
 let clock=0,idN=0;const programs=[],props=new WeakMap(),firstUses=[],beacons=[];
 const r={info:{programs,render:{frame:0}},extensions:{has:()=>true},debug:{checkShaderErrors:true},rt:null,getRenderTarget:()=>r.rt,polls:0,
  properties:{get(m){let p=props.get(m);if(!p){p={};props.set(m,p);}return p;}},programs,firstUses,beacons,now:()=>clock,tick(ms){clock+=ms;},
  gl:{links:[],compileShader(){},linkProgram(g){this.links.push(g);}},getContext(){return r.gl;},
  acquire(key,name){let p=programs.find(x=>x.cacheKey===key);if(p)return p;let ready=false,used=false;
   p={id:idN++,name,cacheKey:key,isReady(){r.polls++;return ready;},getUniforms(){if(!used){used=true;firstUses.push({name,ready});}return {};},getAttributes(){return this.getUniforms();},link(){ready=true;},destroy(){}};
   const g={id:p.id};r.gl.compileShader('v');r.gl.compileShader('f');r.gl.linkProgram(g);p.program=g;programs.push(p);return p;},
  renderBufferDirect(cam,scene,geo,mat,obj){const mp=r.properties.get(mat);const key=mat.name;if(mp.key!==key){mp.key=key;mp.programs=new Map();const p=r.acquire(key,mat.name);mp.programs.set(key,p);mp.currentProgram=p;}
   const p=mp.currentProgram;p.getUniforms();p.getAttributes();}};
 r.nb=NB.installNoBlock(r,{now:r.now,beacon:s=>beacons.push(s),parallel:true,production:false,on:true,ess});
 r.frame=(list,cam,scene)=>{r.nb.begin();try{for(const o of list)r.renderBufferDirect(cam,scene,o.geometry,o.material,o);}finally{r.nb.end();}};
 return r;}
const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1),persp=new T.PerspectiveCamera(50,1,.1,1000);persp.updateMatrixWorld();
const box=(n,z=-200)=>{const m=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({name:n}));m.name=n;m.position.set(0,0,z);m.updateMatrixWorld();return m;};
const scenario=(ess,mark)=>{const r=fakeNb(ess),sc=new T.Scene(),x=box('x');
 r.frame([x],persp,sc);r.tick(500);// pending, skipped (not essential: far)
 const p=r.programs[0];p.link();if(mark)NB.nbMarkReady(p);
 r.tick(500);r.acquire('other','other');r.tick(20);// a link issued 20 ms ago: noblock's quiet window (ISSUE_QUIET_MS 100)
 r.frame([x],ortho,sc);// the same program, now an ESSENTIAL draw (ortho = full-screen)
 return r;};
ok('1a: OFF (today): an essential draw inside the quiet window takes the blocking path (nb:block x essential) though the program completed',()=>{
 const r=scenario(false,false);assert.ok(r.beacons.includes('nb:block x essential'),r.beacons.join(' | '));
});
ok('1a: ON: the essential draw reads the status even in the quiet window: complete = drawn, no nb:block',()=>{
 const r=scenario(true,false);assert.ok(!r.beacons.some(b=>/^nb:block/.test(b)),r.beacons.join(' | '));assert.equal(r.firstUses.filter(u=>u.name==='x')[0].ready,true);
});
ok('1a: ON: a program the load warm saw complete (nbMarkReady) counts as complete without a status read',()=>{
 const r=scenario(true,true);const polls=r.polls;assert.ok(!r.beacons.some(b=>/^nb:block/.test(b)));assert.ok(polls<=1,'polls '+polls);
});
ok('1a: poll starvation: links every frame (the load warm) kept noblock from ever polling -> timeout; ON: one read per frame after 250 ms',()=>{
 const run=ess=>{const r=fakeNb(ess),sc=new T.Scene(),x=box('x');r.frame([x],persp,sc);r.programs[0].link();let drawnAt=-1;
  for(let i=0;i<80;i++){r.tick(30);r.acquire('o'+i,'o'+i);r.tick(5);const n=r.firstUses.length;r.frame([x],persp,sc);if(drawnAt<0&&r.firstUses.some(u=>u.name==='x'))drawnAt=r.now();}
  return {drawnAt,blocks:r.beacons.filter(b=>/^nb:block x/.test(b))};};
 const off=run(false),on=run(true);
 assert.deepEqual(off.blocks,['nb:block x timeout'],'today: the 2 s timeout blocks');assert.ok(off.drawnAt>=2000);
 assert.deepEqual(on.blocks,[]);assert.ok(on.drawnAt>0&&on.drawnAt<=600,'drawn at '+on.drawnAt);
});
ok('1a: settle(): behind the card, polls + first-uses the given programs within budget; returns how many are not first-used',()=>{
 const r=fakeNb(true),sc=new T.Scene(),a=box('a'),b=box('b');r.frame([a,b],persp,sc);r.tick(200);
 const [pa,pb]=r.programs;pa.link();assert.equal(r.nb.settle([pa,pb],6,4,50),1);assert.equal(r.firstUses.filter(u=>u.name==='a').length,1,'a first-used now');
 pb.link();r.tick(10);assert.equal(r.nb.settle([pa,pb],6,4,50),0);assert.equal(r.firstUses.every(u=>u.ready),true,'never a blocking first use');
});
ok('1a: createEssWait: hidden sky (camera inside) and the shown player part join; a hidden rig variant and a far prop do not; done / cap beacons',()=>{
 const sc=new T.Scene(),cam=new T.PerspectiveCamera(50,1,.1,5000);cam.position.set(0,2,0);cam.updateMatrixWorld();
 const sky=new T.Mesh(new T.SphereGeometry(1000),new T.MeshBasicMaterial({name:'sky'}));sky.name='sky';sky.visible=false;
 const mc=new T.Group();mc.name='main-character';const body=box('body',-3),hat=box('hat',-3);hat.visible=false;mc.add(body,hat);
 sc.add(sky,mc,box('far',-900));sc.updateMatrixWorld();
 assert.equal(CF.essObject(sky,cam,sc),true);assert.equal(CF.essObject(body,cam,sc),true);assert.equal(CF.essObject(hat,cam,sc),false);assert.equal(CF.essObject(sc.children[2],cam,sc),false);
 let clock=0,left=2;const beacons=[],compiled=[],programs=[],props=new WeakMap();
 const r={info:{programs},properties:{get(m){let p=props.get(m);if(!p){p={};props.set(m,p);}return p;}},compile(o){o.traverse(x=>{if(!x.material)return;compiled.push(x.name);const p={k:x.material.name};programs.push(p);r.properties.get(x.material).currentProgram=p;});}};
 const CF2=tsLoad('lib/graphics/coldFreeze.ts',{'../lagSwitches':L,'./noBlockPrograms':{essentialDraw:NB.essentialDraw,essMode:NB.essMode,nbObjLabel:NB.nbObjLabel,noBlockFor:()=>({settle:()=>left,pendingOf:()=>true})}});
 const w=CF2.createEssWait(r,sc,cam,{now:()=>clock,beacon:s=>beacons.push(s)});
 assert.deepEqual(compiled.sort(),['body','sky']);assert.equal(w.programs,2);assert.ok(beacons.includes('ess:set 2 2'));
 const hp={k:'hat'};r.properties.get(hat.material).currentProgram=hp;const w3=CF2.createEssWait(r,sc,cam,{now:()=>clock,beacon:()=>{}});assert.equal(w3.programs,3,'the hidden hat\'s existing program joins (not compiled)');assert.ok(!compiled.includes('hat'));
 clock=100;assert.equal(w.step(),true);left=0;clock=300;assert.equal(w.step(),false);assert.ok(beacons.includes('ess:wait 300 2 0 done'),beacons.join('|'));assert.equal(w.step(),false);
 left=5;clock=0;const w2=CF2.createEssWait(r,sc,cam,{now:()=>clock,beacon:s=>beacons.push(s)});clock=CF2.ESS_CAP_MS;assert.equal(w2.step(),false);assert.ok(beacons.some(b=>/^ess:wait 2000 \d+ 5 cap$/.test(b)));
});
ok('1 wiring: Town makes the wait in the nb hold (card up), pauses the load warm meanwhile, the fallback timer covers the cap; room warm soft',()=>{
 const t=src('components/Town.tsx');
 assert.match(t,/if\(essOn&&!essW\)\{try\{essW=createEssWait\(renderer,scene,camera,\{beacon,extra:lwComicScenes\(renderer\)[^}]*\}\);\/\*[^*]*\*\/loadWarmPause\(renderer,true\);\}/);
 assert.match(t,/const essHold=!!essW&&essW\.step\(\);\s*if\(!essHold&&\(noBlockClean\(renderer\)\|\|performance\.now\(\)-nbHold>NB_HOLD_MS\)\)/);
 assert.match(t,/\},NB_HOLD_MS\+1500\+\(essOn\?ESS_CAP_MS:0\),conductor\.on\);/);assert.match(t,/essOn=essReadyOn\(\)/);
 assert.match(src('lib/graphics/comicRoomLook.ts'),/if\(essMode\(\)>0\)noBlockSoft\(renderer,\(\)=>inner\(sc,cam\)\);[^]*?else inner\(sc,cam\);/);
 assert.match(src('lib/graphics/noBlockPrograms.ts'),/const essOn=opts\.ess\?\?essMode\(\)>0/);
 assert.match(src('lib/graphics/loadWarm.ts'),/if\(ok\)\{known\.add\(x\.p as object\);nbMarkReady\(x\.p as object\);/);
});

// ---- item 2: the load warm's pace
const WQ=tsLoad('lib/graphics/warmQueue.ts'),L2=tsLoad('lib/graphics/load2.ts');
const LW=tsLoad('lib/graphics/loadWarm.ts',{/* prime-order (off) */'./primeOrder':{poIssueBlocked:()=>false,poTierAOnly:()=>false},'./firstVisit2':tsLoad('lib/graphics/firstVisit2.ts',{'../lagSwitches':L}),'./firstVisit3':tsLoad('lib/graphics/firstVisit3.ts',{'../lagSwitches':L}),'./load2':L2,'./warmQueue':WQ,'../loadBeacon':{beacon(){}},'../lagSwitches':L,'./noBlockPrograms':{nbMarkReady(){}},'./coldFreeze':CF,'./warmTrim':tsLoad('lib/graphics/warmTrim.ts')});
function fakeLw(pace,latency=300){
 let clock=0;const programs=[],props=new WeakMap(),beacons=[];
 const r={info:{programs},extensions:{has:()=>true},shadowMap:{enabled:false},rt:null,beacons,programs,getRenderTarget:()=>r.rt,setRenderTarget:t=>{r.rt=t;},
  properties:{get(m){let p=props.get(m);if(!p){p={};props.set(m,p);}return p;}},now:()=>clock,tick(ms){clock+=ms;},
  compile(target,cam,scene){target.traverse(o=>{const ms=o.material?[o.material]:[];for(const m of ms){const key=m.uuid;let p=programs.find(x=>x.cacheKey===key);if(!p){const born=clock;p={name:m.name,cacheKey:key,isReady(){return clock-born>=latency;}};programs.push(p);}r.properties.get(m).currentProgram=p;}});}};
 r.lw=LW.createLoadWarm(r,{now:r.now,beacon:s=>beacons.push(s),parallel:true,idle:()=>{},pace});
 const sc=new T.Scene();sc.add(new T.DirectionalLight());const cam=new T.PerspectiveCamera(50,1,.1,1000);cam.updateMatrixWorld();
 sc.add(box('inview',-10));for(let i=0;i<60;i++)sc.add(box('b'+i,200+i));// tier B: behind the camera
 sc.updateMatrixWorld();r.lw.watch(sc,cam,null);r.sc=sc;r.cam=cam;return r;}
const holdOut=r=>{let n=0;while(r.lw.hold(r.sc,r.cam)&&n++<2000)r.tick(16);return n;};
const play=(r,frames,dt,still)=>{const b=r.programs.length;for(let i=0;i<frames;i++){r.tick(dt);r.lw.tick('play',dt,still);}return r.programs.length-b;};
ok('2: default (no pace): today\'s play pace (1-2 per light frame), no wp / p5 lines',()=>{
 const r=fakeLw(null);holdOut(r);const n=play(r,30,16,false);assert.ok(n>=20,'issued '+n);assert.ok(!r.beacons.some(b=>/^(wp:|lw:p5)/.test(b)));
});
ok('2 slow: at most one program per WP_SLOW_EVERY frames, none after an off-beat frame, few in flight',()=>{
 const r=fakeLw('slow');holdOut(r);const n=play(r,40,16,false);assert.ok(n<=Math.ceil(40/CF.WP_SLOW_EVERY),'issued '+n);assert.ok(n>=3,'still progresses: '+n);
 const r2=fakeLw('slow');holdOut(r2);assert.equal(play(r2,40,CF.WP_SLOW_BEAT_MS+4,false),0,'off-beat frames issue nothing');
 assert.ok(r.beacons.includes('wp:mode slow'));
});
ok('2 idle: nothing while moving; issues once the player has stood still WP_IDLE_STILL_MS',()=>{
 const r=fakeLw('idle');holdOut(r);assert.equal(play(r,60,16,false),0);const n=play(r,60,16,true);assert.ok(n>=20,'still: '+n);
});
ok('2 front: the hold keeps the card up after tier A for tier B (<= WP_FRONT_MS), wp:front line; fewer programs left for play',()=>{
 const d=fakeLw(null),f=fakeLw('front');const nd=holdOut(d),nf=holdOut(f);
 assert.ok(nf>nd,`front holds longer: ${nf} vs ${nd} frames`);assert.ok(nf*16<=CF.WP_FRONT_MS+LW.LW_CAP_MS+100);
 assert.ok(f.beacons.some(b=>/^wp:front \d+ \d+ \d+$/.test(b)),f.beacons.join('|'));assert.ok(f.lw.pending()<d.lw.pending());
});
ok('2 front:<ms>: the budget is tunable by query (clamped 250..10000 ms); a bigger budget leaves less for play',()=>{
 assert.equal(CF.warmPace('?lag_warmpace=front:6000'),'front');assert.equal(CF.warmPaceFrontMs('?lag_warmpace=front:6000'),6000);
 assert.equal(CF.warmPaceFrontMs('?lag_warmpace=front'),CF.WP_FRONT_MS);assert.equal(CF.warmPaceFrontMs('?lag_warmpace=front:99999'),10000);assert.equal(CF.warmPaceFrontMs('?lag_warmpace=front:5'),250);
});
ok('2 log: lw:p5 +<s> i c q lines every 5 s of play while tier B runs (pace=log keeps today\'s pace)',()=>{
 const r=fakeLw('log',2000);holdOut(r);const n=play(r,700,16,false);assert.ok(n>=20);const p5=r.beacons.filter(b=>/^lw:p5 \+\d+ i\d+ c\d+ q\d+$/.test(b));assert.ok(p5.length>=1,r.beacons.join('|'));
});
ok('1 pause: the load warm issues nothing while paused (polls continue), resumes after',()=>{
 const r=fakeLw(null);holdOut(r);r.lw.pause(true);assert.equal(play(r,30,16,false),0);r.lw.pause(false);assert.ok(play(r,30,16,false)>0);
});

ok('1c: essready tier A: hidden beach-finds / backpack objects make the hold wait (off: tier B); &lw_cap=<ms> tunes the cap',()=>{
 assert.equal(CF.lwCapQuery(''),null);assert.equal(CF.lwCapQuery('?lw_cap=4000'),4000);assert.equal(CF.lwCapQuery('?lw_cap=99999'),8000);assert.equal(CF.lwCapQuery('?lw_cap=x'),null);
 const mk=(essA,capMs)=>{let clock=0;const programs=[],props=new WeakMap(),beacons=[];
  const r={info:{programs},extensions:{has:()=>true},shadowMap:{enabled:false},rt:null,getRenderTarget:()=>r.rt,setRenderTarget:t=>{r.rt=t;},properties:{get(m){let p=props.get(m);if(!p){p={};props.set(m,p);}return p;}},
   compile(target){target.traverse(o=>{if(!o.material)return;const key=o.material.uuid;let p=programs.find(x=>x.cacheKey===key);if(!p){const born=clock;p={cacheKey:key,isReady:()=>clock-born>=(o.name==='beach-finds-main'?3000:50)};programs.push(p);}r.properties.get(o.material).currentProgram=p;});}};
  const lw=LW.createLoadWarm(r,{now:()=>clock,beacon:s=>beacons.push(s),parallel:true,idle:()=>{},pace:null,essA,capMs});
  const sc=new T.Scene();const bf=box('beach-finds-main',300);bf.visible=false;sc.add(box('inview',-10),bf);sc.updateMatrixWorld();const cam=new T.PerspectiveCamera(50,1,.1,1000);cam.updateMatrixWorld();
  let n=0;while(lw.hold(sc,cam)&&n++<1000)clock+=16;return {ms:n*16,beacons};};
 const off=mk(false,2000),on=mk(true,2000),on4=mk(true,4000);
 assert.ok(off.ms<500,'off: '+off.ms);assert.ok(on.ms>=1990&&on.ms<2100,'on capped: '+on.ms);assert.ok(on4.ms>=2990&&on4.ms<3200,'on, lw_cap 4000: waits for it: '+on4.ms);
});
// ---- lag_calmsplit (coordinator, Dec 4 night: the +11 s gap on calm:admit)
const CS=tsLoad('lib/graphics/calmSplit.ts'),CQ=tsLoad('lib/calmQueue.ts');
ok('calmsplit: DARK; =1 on, =log log, lag=0 off; registered in LAG_DEFAULT_OFF',()=>{
 assert.equal(CS.calmSplitMode(''),null);assert.equal(CS.calmSplitMode('?lag_calmsplit=1'),'on');assert.equal(CS.calmSplitMode('?lag_calmsplit=log'),'log');assert.equal(CS.calmSplitMode('?lag_calmsplit=1&lag=0'),null);
 assert.ok(L.LAG_DEFAULT_OFF.includes('calmsplit'));
});
ok('calmsplit: splitCompile compiles a few objects per frame (<= CS_STEP_MS each), waits for completion with <= 2 reads per frame, beacons',()=>{
 let clock=0;const q=[],programs=[],compiled=[],beacons=[];let shown=0;
 const r={info:{programs},compile(o){o.traverse(x=>{compiled.push(x.name);clock+=4;const born=clock;programs.push({isReady:()=>clock-born>=100});});}};
 const root=new T.Group();for(let i=0;i<20;i++)root.add(box('car'+i));
 let done=false;CS.splitCompile(r,root,persp,new T.Scene(),{name:'train-warm',beacon:s=>beacons.push(s),now:()=>clock,frame:fn=>q.push(fn),enter:()=>shown++,exit:()=>shown--}).then(()=>{done=true;});
 const perFrame=[];let n=0;while(q.length&&n++<500){const b=compiled.length;q.shift()();perFrame.push(compiled.length-b);clock+=16;}
 assert.equal(compiled.length,20);assert.ok(Math.max(...perFrame)<=2,'per frame '+perFrame.join(','));assert.equal(shown,0,'enter/exit balanced');
 void done;assert.ok(/^cj:train-warm split 20 20 \d+ \d+$/.test(beacons[0]),beacons[0]);
});
ok('calmsplit: calm queue timing = cj:<name> <sync> <total> per job; off = no cj line',()=>{
 for(const timing of [true,false]){let clock=0;const b=[],timers=[];const cq=CQ.createCalmQueue({calm:true,beacon:s=>b.push(s),gap:fn=>{fn();return ()=>{};},setTimer:(fn)=>{timers.push(fn);return timers.length;},clearTimer:()=>{},timing,now:()=>clock});
  cq.admit('train-warm',0,()=>{clock+=700;});cq.open();timers.shift()();
  if(timing)assert.ok(b.includes('cj:train-warm 700 700'),b.join('|'));else assert.ok(!b.some(x=>/^cj:/.test(x)));}
});
ok('calmsplit wiring: Town routes train-warm + splash-warm through splitCompile when on (calm-start: with the conductor, a step a turn); timing when set',()=>{
 const t=src('components/Town.tsx');assert.match(t,/timing:calmSplitMode\(\)!==null/);
 assert.match(t,/job=conductor\.on\|\|calmSplitMode\(\)==='on'\?splitCompile\(renderer,tr\.root,camera,scene,\{\.\.\.calmStep,name:'train-warm'/);
 assert.match(t,/job=conductor\.on\|\|calmSplitMode\(\)==='on'\?splitCompile\(renderer,m,camera,scene,\{\.\.\.calmStep,name:'splash-warm'/);
});
if(failed){console.log(`cold-freeze: ${failed} FAILED`);process.exit(1);}console.log('cold-freeze: all ok');
