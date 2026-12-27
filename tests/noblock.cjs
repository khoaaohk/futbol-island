#!/usr/bin/env node
// noblock (Dec 2 2026): lag_noblock, lib/graphics/noBlockPrograms.ts on a fake renderer (three r169 setProgram semantics: a material keeps
// currentProgram until its key changes; first use = getUniforms / getAttributes) + a fake clock + fake KHR completion.
// (1) pending -> not drawn, polled with isReady only, drawn after completion with a non-blocking first use; (2) poll caps O(pending);
// (3) 2 s timeout blocks once (nb:block timeout); (4) essential rule: main-character subtree / ortho camera / camera inside / big on
// screen block (or stand-in), shadow passes never; (5) variant stand-in: day program draws until the night one is ready; not across
// object kinds; (6) no KHR: one blocking first use per render and per 250 ms; (7) outside the island frame and lag_noblock=0 = today;
// (8) revision guard, production checkShaderErrors, wiring pins (Town frame, islandWarm, fps readout, lag switch).
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),ts=req('typescript');
function tsLoad(file,stubs={}){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,id=>id==='three'?T:id in stubs?stubs[id]:req(id));return m.exports;}
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const pxClass=tsLoad('lib/graphics/pxClass.ts'),L=tsLoad('lib/lagSwitches.ts',{'./graphics/pxClass':pxClass});
const NB=tsLoad('lib/graphics/noBlockPrograms.ts',{'./firstVisit2':tsLoad('lib/graphics/firstVisit2.ts',{'../lagSwitches':L}),'./firstVisit3':tsLoad('lib/graphics/firstVisit3.ts',{'../lagSwitches':L}),'../loadBeacon':{beacon(){}},'../lagSwitches':L});
function fake(parallel=true,near=false,withGl=false,/** as the browsers: a program that was never linked is "complete" */liar=false,/** &lag_essready=2, the default */ess2=false,/** calm-start: first draws one at a time */paced=false){
 let clock=0,idN=0;const programs=[],props=new WeakMap(),draws=[],firstUses=[],beacons=[];
 const r={info:{programs,render:{frame:0}},extensions:{has:()=>parallel},debug:{checkShaderErrors:true},rt:null,getRenderTarget:()=>r.rt,
  properties:{get(m){let p=props.get(m);if(!p){p={};props.set(m,p);}return p;}},lightsKey:'day',polls:0,draws,firstUses,beacons,programs,
  now:()=>clock,tick(ms){clock+=ms;},slowPoll:0,
  gl:withGl?{compiles:[],links:[],compileShader(sh){this.compiles.push(sh);},linkProgram(g){this.links.push(g);}}:null,getContext(){return r.gl;},
  acquire(key,name){let p=programs.find(x=>x.cacheKey===key);if(p)return p;let ready=false,used=false;
   p={id:idN++,name,cacheKey:key,isReady(){r.polls++;clock+=r.slowPoll;if(liar&&!r.gl.links.includes(p.program))return true;return (ready&&(!r.gl||r.gl.links.includes(p.program)))||!parallel;},getUniforms(){if(!used){used=true;firstUses.push({name,key,ready:ready||!parallel});}return {};},getAttributes(){return this.getUniforms();},link(){ready=true;},destroy(){}};
   if(r.gl){const g={id:p.id};r.gl.compileShader('vs'+p.id);r.gl.compileShader('fs'+p.id);r.gl.linkProgram(g);p.program=g;}
   programs.push(p);return p;},
  renderBufferDirect(cam,scene,geo,mat,obj){const mp=r.properties.get(mat);const key=mat.name+'|'+(obj.isSkinnedMesh?'S':'')+'|'+(r.rt?'rt':'')+'|'+r.lightsKey;
   if(mp.key!==key){mp.key=key;if(!mp.programs)mp.programs=new Map();let p=mp.programs.get(key);if(!p){p=r.acquire(key,mat.name);mp.programs.set(key,p);}mp.currentProgram=p;mp.uniformsList=null;}
   const p=mp.currentProgram;p.getUniforms();p.getAttributes();draws.push({obj:obj.name,key:p.cacheKey});},
  render(list,cam,scene){r.info.render.frame++;for(const o of list)r.renderBufferDirect(cam,scene===undefined?r.scene:scene,o.geometry,o.material,o,null);}};
 r.scene=new T.Scene();r.cam=new T.PerspectiveCamera(50,1,.1,1000);r.cam.updateMatrixWorld();
 r.nb=NB.installNoBlock(r,{now:r.now,beacon:s=>beacons.push(s),parallel,production:false,on:true,near,paced,...(ess2?{ess:true,ess2:true}:{})});
 r.frame=(list,cam,scene)=>{r.nb.begin();try{r.render(list,cam||r.cam,scene);}finally{r.nb.end();}};
 return r;}
const far=(name,mat)=>{const m=new T.Mesh(new T.BoxGeometry(1,1,1),mat||new T.MeshStandardMaterial({name}));m.name=name;m.position.set(0,0,-200);m.updateMatrixWorld();return m;};
const drawn=(r,n)=>r.draws.filter(d=>d.obj===n);
const blocking=r=>r.firstUses.filter(u=>!u.ready);

ok('pending: not drawn, polled with isReady only; after completion drawn next frame with a non-blocking first use; nb:skip line',()=>{
 const r=fake(),a=far('a');r.frame([a]);assert.equal(drawn(r,'a').length,0);assert.equal(r.firstUses.length,0);assert.equal(r.nb.stats.waited,1);
 for(let i=0;i<5;i++){r.tick(33);r.frame([a]);}assert.equal(drawn(r,'a').length,0);assert.equal(r.firstUses.length,0);
 r.programs[0].link();r.tick(33);r.frame([a]);assert.equal(drawn(r,'a').length,1);assert.deepEqual(blocking(r),[]);
 assert.ok(r.nb.stats.maxWaitMs>=190&&r.nb.stats.maxWaitMs<=200,String(r.nb.stats.maxWaitMs));assert.ok(r.beacons.includes('nb:ext 1'));assert.ok(r.beacons.some(b=>/^nb:skip 1 19\d$/.test(b)),r.beacons.join());assert.ok(r.beacons.some(b=>/^nb:wait poll \d+\/\d+\/\d+ first \d+\/\d+$/.test(b)));
 r.tick(33);r.frame([a]);assert.equal(drawn(r,'a').length,2);});
ok('poll caps (noblock2): never in the frame that issued the link; one program drawn by 50 objects = one poll per frame, at most every POLL_GAP_MS; 30 pending: <= POLLS_PER_RENDER per frame, oldest first (every one polled within ceil(30 / cap) frames)',()=>{
 const r=fake(),mat=new T.MeshStandardMaterial({name:'shared'}),list=[];for(let i=0;i<50;i++)list.push(far('s'+i,mat));
 r.frame(list);assert.equal(r.polls,0,'not in the issuing frame');r.tick(33);r.frame(list);assert.equal(r.polls,0,'not within FRESH_MS');r.tick(33);r.frame(list);assert.equal(r.polls,1);r.tick(33);r.frame(list);assert.equal(r.polls,1,'POLL_GAP_MS');r.tick(33);r.frame(list);assert.equal(r.polls,2);
 const r2=fake(),l2=[];for(let i=0;i<30;i++)l2.push(far('p'+i));r2.frame(l2);assert.equal(r2.polls,0);
 const seen=new Set(),isR=r2.programs.map(p=>p.isReady);r2.programs.forEach((p,i)=>{p.isReady=function(){seen.add(i);return isR[i].call(this);};});
 const n=Math.ceil(30/NB.POLLS_PER_RENDER);for(let k=0;k<n;k++){const p0=r2.polls;r2.tick(60);r2.frame(l2);assert.ok(r2.polls-p0<=NB.POLLS_PER_RENDER,String(r2.polls-p0));}
 assert.equal(seen.size,30,'fair: every pending program polled');assert.equal(r2.draws.length,0);});
ok('timeout: a program still pending after 2 s takes the blocking path once (never invisible forever), nb:block <name> timeout',()=>{
 const r=fake(),a=far('slow');r.frame([a]);for(let t=0;t<NB.MAX_WAIT_MS-40;t+=33){r.tick(33);r.frame([a]);}assert.equal(drawn(r,'slow').length,0);
 r.tick(80);r.frame([a]);assert.equal(drawn(r,'slow').length,1);assert.equal(blocking(r).length,1);assert.ok(r.beacons.includes('nb:block slow timeout'));assert.equal(r.nb.stats.timeouts,1);});
ok('timeout counts continuous waiting: an object out of view for 3 s does not time out on its return; max wait = the visible episode',()=>{
 const r=fake(),a=far('back');r.frame([a]);r.tick(33);r.frame([a]);r.tick(3000);r.frame([a]);assert.equal(drawn(r,'back').length,0);assert.equal(r.nb.stats.timeouts,0);
 r.tick(33);r.frame([a]);r.programs[0].link();r.tick(33);r.frame([a]);assert.equal(drawn(r,'back').length,1);assert.ok(r.nb.stats.maxWaitMs<=70,String(r.nb.stats.maxWaitMs));});
ok('essential rule: main-character subtree, nbEssential, ortho camera, camera inside, big on screen -> drawn (blocking, nb:block essential); shadow pass never',()=>{
 const r=fake(),root=new T.Group();root.name='main-character';const hat=far('hat');root.add(hat);hat.position.set(0,0,-200);root.updateMatrixWorld(true);
 r.frame([hat]);assert.equal(drawn(r,'hat').length,1);assert.ok(r.beacons.includes('nb:block hat essential'));
 const flag=far('flag');flag.userData.nbEssential=true;r.frame([flag]);assert.equal(drawn(r,'flag').length,1);
 const quad=far('ink');r.frame([quad],new T.OrthographicCamera(-1,1,1,-1,0,1));assert.equal(drawn(r,'ink').length,1);
 const sky=new T.Mesh(new T.SphereGeometry(500),new T.MeshBasicMaterial({name:'sky'}));sky.name='sky';sky.updateMatrixWorld();r.frame([sky]);assert.equal(drawn(r,'sky').length,1);
 const wall=new T.Mesh(new T.BoxGeometry(20,20,1),new T.MeshBasicMaterial({name:'wall'}));wall.name='wall';wall.position.set(0,0,-12);wall.updateMatrixWorld();r.frame([wall]);assert.equal(drawn(r,'wall').length,1);
 const small=far('small');r.frame([small]);assert.equal(drawn(r,'small').length,0);
 const decal=new T.Mesh(new T.PlaneGeometry(400,400),new T.MeshBasicMaterial({name:'decal',transparent:true}));decal.name='decal';decal.updateMatrixWorld();r.frame([decal]);assert.equal(drawn(r,'decal').length,0,'transparent: never essential by size');
 const pts=new T.Points(new T.SphereGeometry(500),new T.PointsMaterial({name:'pts'}));pts.name='pts';pts.updateMatrixWorld();assert.equal(NB.essentialDraw(pts,r.cam,r.scene),false);
 const hat2=far('hat2');root.add(hat2);root.updateMatrixWorld(true);r.render([hat2],r.cam,null);/* outside begin/end: today's path */
 const r2=fake(),root2=new T.Group();root2.name='main-character';const h2=far('h2');root2.add(h2);root2.updateMatrixWorld(true);r2.frame([h2],r2.cam,null);assert.equal(drawn(r2,'h2').length,0,'shadow pass skips');
 assert.equal(NB.essentialDraw(h2,r2.cam,null),false);assert.equal(NB.essentialDraw(h2,r2.cam,r2.scene),true);});
ok('stand-in: night lights switch on -> the DAY program draws until the night one is ready, then night; essential objects use the stand-in instead of blocking',()=>{
 const r=fake(),a=far('house'),root=new T.Group();root.name='main-character';const me=far('me');root.add(me);root.updateMatrixWorld(true);
 r.frame([a,me]);r.programs.forEach(p=>p.link());r.tick(60);r.frame([a,me]);const dayN=r.draws.length;assert.equal(drawn(r,'house').length,1);
 r.lightsKey='night';const fu0=r.firstUses.length,b0=blocking(r).length;assert.equal(b0,1,'me: first sight with no stand-in blocks (essential)');r.tick(33);r.frame([a,me]);
 const d=r.draws.slice(dayN);assert.deepEqual(d.map(x=>x.key),['house|||day','me|||day']);assert.equal(r.firstUses.length,fu0,'no first use of the night programs');assert.equal(r.nb.stats.standIns,2);
 r.tick(33);r.frame([a,me]);assert.deepEqual(r.draws.slice(-2).map(x=>x.key),['house|||day','me|||day']);
 r.programs.filter(p=>/night/.test(p.cacheKey)).forEach(p=>p.link());r.tick(60);r.frame([a,me]);assert.deepEqual(r.draws.slice(-2).map(x=>x.key),['house|||night','me|||night']);assert.equal(blocking(r).length,b0,'no blocking first use at night fall');
 const mp=r.properties.get(a.material);assert.equal(mp.currentProgram.cacheKey,'house|||night');});
ok('stand-in only for the same kind of object (skinned vs not, screen vs target): otherwise skip',()=>{
 const r=fake(),mat=new T.MeshStandardMaterial({name:'skin'}),plain=far('plain',mat);r.frame([plain]);r.programs[0].link();r.tick(60);r.frame([plain]);
 const sk=far('sk',mat);sk.isSkinnedMesh=true;r.tick(33);r.frame([sk]);assert.equal(drawn(r,'sk').length,0);assert.equal(r.nb.stats.standIns,0);
 r.rt={};r.tick(33);r.frame([plain]);assert.equal(r.draws.length,1,'rt variant: no screen stand-in');});
ok('noblock3 prime (behind the loading card): essentials link at once (hidden), the rest is skipped without blocking; clean() at once; prime off = essentials block again',()=>{
 const r=fake(),root=new T.Group();root.name='main-character';const me=far('me2');root.add(me);root.updateMatrixWorld(true);const a=far('a2');
 r.nb.prime(true);r.frame([me,a]);assert.equal(drawn(r,'me2').length,1,'essential drawn behind the card');assert.equal(drawn(r,'a2').length,0);assert.equal(r.nb.clean(),true);assert.equal(r.nb.stats.primeSkips,1);
 r.programs.forEach(p=>p.link());r.tick(60);r.frame([me,a]);assert.equal(drawn(r,'a2').length,1);
 r.nb.prime(false);const b=far('b2');root.add(b);root.updateMatrixWorld(true);r.frame([b]);assert.equal(drawn(r,'b2').length,1,'essential blocks again in play');});
ok('noblock3: clean() = no ESSENTIAL draw skipped (a pending small far object does not hold the card)',()=>{
 const r=fake(),a=far('a3');r.nb.prime(true);r.frame([a]);assert.equal(drawn(r,'a3').length,0);assert.equal(r.nb.clean(),true,'only a non-essential pending: clean');
 r.nb.prime(false);const q=far('ink3');r.frame([q],new T.OrthographicCamera(-1,1,1,-1,0,1));assert.equal(drawn(r,'ink3').length,1);});
ok('noblock3 near-essential (opt-in): a big opaque mesh near the camera blocks instead of popping in late; off = skipped; small near / far meshes still skip',()=>{
 const mk=(n,x)=>{const m=new T.Mesh(new T.BoxGeometry(8,8,8),new T.MeshStandardMaterial({name:n}));m.name=n;m.position.set(x,0,-30);m.updateMatrixWorld();return m;};
 const r=fake(true,true),h=mk('house',0);r.frame([h]);assert.equal(drawn(r,'house').length,1,'near: blocks (drawn)');
 const r2=fake(true,false),h2=mk('house2',0);r2.frame([h2]);assert.equal(drawn(r2,'house2').length,0,'default: skipped');
 const r3=fake(true,true),s3=far('pebble');r3.frame([s3]);assert.equal(drawn(r3,'pebble').length,0,'small far: skipped');
 assert.equal(NB.nearEssential(far('x'),r.cam,r.scene),false);});
ok('noblock3 batch: at most ISSUE_PER_FRAME compiles + links issued per island frame, the rest a few per frame at the frame start; an essential issues its own at once; no status read within ISSUE_QUIET_MS of an issue',()=>{
 const r=fake(true,false,true);const objs=[0,1,2,3,4,5].map(i=>far('b'+i));r.tick(33);r.frame(objs);
 assert.equal(r.gl.links.length,NB.ISSUE_PER_FRAME,'only the first few linked in the frame');assert.equal(r.gl.compiles.length,2*NB.ISSUE_PER_FRAME);assert.equal(r.nb.stats.deferred,6-NB.ISSUE_PER_FRAME);
 const p0=r.polls;r.tick(33);r.frame([]);assert.equal(r.gl.links.length,2*NB.ISSUE_PER_FRAME,'next frame start: two more');assert.equal(r.polls,p0,'no poll right after issuing');
 const root=new T.Group();root.name='main-character';const me=far('me5');root.add(me);root.updateMatrixWorld(true);r.tick(33);r.frame([me]);
 assert.ok(r.gl.links.length>=2*NB.ISSUE_PER_FRAME+1);const pm=r.programs.find(p=>p.name==='me5');assert.ok(r.gl.links.includes(pm.program),'essential: linked before its first use');
 for(let i=0;i<6;i++){r.tick(33);r.frame([]);}assert.equal(r.nb.stats.deferred>0&&r.gl.links.length,r.programs.length,'queue drained');});
ok('Dec 26 2026: a program whose link still waits its turn is not complete, whoever asks: the browsers say TRUE for a program that was never linked; the load warm took that for ready and the next frame waited 0.4 to 2.5 s for the whole compile',()=>{
 const r=fake(true,false,true,true),objs=[0,1,2,3,4,5].map(i=>far('b'+i));r.tick(33);r.frame(objs);const waits=()=>r.programs.filter(p=>!r.gl.links.includes(p.program));assert.equal(waits().length,6-NB.ISSUE_PER_FRAME);
 for(let i=0;i<4;i++){for(const p of waits())assert.equal(p.isReady(),false,p.name);r.tick(120);r.frame(objs);}assert.deepEqual(blocking(r),[],'nothing was used before its compile was there');assert.equal(waits().length,0,'all linked in turn');
 for(const p of r.programs)p.link();for(let i=0;i<6;i++){r.tick(120);r.frame(objs);}assert.ok(r.programs.every(p=>p.isReady()));assert.deepEqual(blocking(r),[]);for(const o of objs)assert.ok(drawn(r,o.name).length>0,o.name);});
ok('noblock3 slow poll: a status read > SLOW_POLL_MS backs polls off for SLOW_POLL_BACKOFF_MS, then one per frame for a second; nb:poll beacon every 10 s',()=>{
 const r=fake();const objs=[0,1,2,3,4,5].map(i=>far('s'+i));r.frame(objs);r.slowPoll=10;r.tick(60);const a=r.polls;r.frame([]);assert.equal(r.polls-a,1,'the slow read stops the round');
 r.slowPoll=0;r.tick(100);const b=r.polls;r.frame([]);assert.equal(r.polls,b,'backed off');
 r.tick(200);const c=r.polls;r.frame([]);assert.equal(r.polls-c,1,'one per frame in the slow window');
 r.tick(1100);const d=r.polls;r.frame([]);assert.ok(r.polls-d>1,'normal again');
 r.tick(10000);r.frame([]);assert.ok(r.beacons.some(x=>/^nb:poll max \d+ n \d+/.test(x)),'nb:poll beacon');});
ok('noblock2 soft (warm prepare draws, the stadium feed): a pending program is skipped and never waited for, even essential / ortho; ready = drawn; not counted as a visible skip',()=>{
 const r=fake(),q=far('quad');const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
 r.nb.soft(()=>r.render([q],ortho,r.scene));assert.equal(drawn(r,'quad').length,0);assert.equal(blocking(r).length,0);assert.equal(r.nb.stats.softSkips,1);assert.equal(r.nb.stats.skippedDraws,0);
 r.programs[0].link();r.tick(60);r.nb.soft(()=>r.render([q],ortho,r.scene));assert.equal(drawn(r,'quad').length,1);assert.equal(blocking(r).length,0);
 assert.equal(NB.noBlockSoft({},()=>7),7,'not installed: plain call');});
ok('noblock2: a program three releases (destroy) leaves the poll set; nb:first <name> <ms> <mode> for a slow first use; preissue compiles nbPreissue objects',()=>{
 const r=fake(),a=far('gone');r.frame([a]);assert.equal(r.nb.waiting(),1);r.programs[0].destroy();assert.equal(r.nb.waiting(),0);
 const r2=fake(),s=far('slowfirst');const p0={id:99,name:'slowfirst',cacheKey:'x',isReady(){return false;},getUniforms(){r2.tick(40);return {};},getAttributes(){return {};},destroy(){}};r2.programs.push(p0);r2.tick(1);
 const mp=r2.properties.get(s.material);mp.key=s.material.name+'|||day';mp.programs=new Map([[mp.key,p0]]);mp.currentProgram=p0;r2.render([s],r2.cam);assert.ok(r2.beacons.some(b=>/^nb:first slowfirst 4\d out$/.test(b)),r2.beacons.join());
 const sc=new T.Scene(),h=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());h.visible=false;h.userData.nbPreissue=true;sc.add(h,new T.Mesh());const got=[];r2.compile=(o)=>got.push(o);
 assert.equal(NB.noBlockPreissue(r2,sc,r2.cam),1);assert.deepEqual(got,[h]);});
ok('first-draw: with the conductor the sea\'s hole is handed over at once, what is marked late one a turn; an island that is gone asks for nothing more; without the conductor all at once',()=>{
 const make=()=>{const r=fake(),sc=new T.Scene(),got=[];r.compile=o=>got.push(o.name);for(const [n,mark] of [['shoal','late'],['tells','late'],['hole',true],['decal','late'],['plain']]){const m=new T.Mesh();m.name=n;if(mark)m.userData.nbPreissue=mark;sc.add(m);}
  const waits=[],turns={turn:(name,o)=>({then(f){waits.push({name,o,f});}})};return {r,sc,got,waits,turns};};
 const a=make();assert.equal(NB.noBlockPreissue(a.r,a.sc,a.r.cam,a.sc,a.turns),4);assert.deepEqual(a.got,['hole']);
 for(const n of ['shoal','tells','decal']){assert.equal(a.waits.length,1,'one turn asked for at a time');assert.ok(a.waits[0].o.rank>0,'never on the title or under the card');a.waits.shift().f(4);assert.equal(a.got.at(-1),n);}
 assert.equal(a.waits.length,0);assert.equal(a.got.length,4);
 const b=make();NB.noBlockPreissue(b.r,b.sc,b.r.cam,b.sc,b.turns);b.waits.shift().f(4);b.waits.shift().f(-1);assert.deepEqual(b.got,['hole','shoal']);assert.equal(b.waits.length,0);
 for(const none of [null,undefined]){const c=make();NB.noBlockPreissue(c.r,c.sc,c.r.cam,c.sc,none);assert.deepEqual(c.got,['shoal','tells','hole','decal']);}
 const off=make(),lagOn=L.lagOn;
 try{L.lagOn=name=>lagOn(name,'?lag_firstdraw=0');NB.noBlockPreissue(off.r,off.sc,off.r.cam,off.sc,off.turns);}
 finally{L.lagOn=lagOn;}
 assert.deepEqual(off.got,['shoal','tells','hole','decal'],'first-draw off issues every dive program behind the card');
 assert.equal(off.waits.length,0,'the conductor can stay on without delaying dives');
 // the real hole of the sea is not marked late: an open frame without it would be a hole in the sea
 const d=make(),sea=new T.Mesh(new T.PlaneGeometry(2100,2100),new T.MeshStandardMaterial());sea.name='surrounding-ocean';d.sc.add(sea);const O=tsLoad('lib/graphics/oceanFrame.ts');assert.equal(O.oceanFrameFor(d.sc).prepare(),true);
 NB.noBlockPreissue(d.r,d.sc,d.r.cam,d.sc,d.turns);assert.ok(d.got.includes(O.OCEAN_HOLE_NAME),d.got.join());assert.ok(!d.got.includes('shoal'));
 const town=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8');assert.ok(town.includes('noBlockPreissue(renderer,scene,camera,scene,conductor.on?conductor:null)'),'Town gives it the conductor');
});
ok('noblock2 background: a program made outside any frame (warm compile) is polled from birth and its first use runs at a frame START (pollRound), not in a draw; a ready program drawn mid-frame before its touch waits one frame (non-essential)',()=>{
 const r=fake(),p=r.acquire('warm|||day','warm');r.frame([]);assert.equal(r.firstUses.length,0);p.link();r.tick(60);r.frame([]);assert.equal(r.firstUses.length,1,'touched at frame start');assert.equal(r.nb.stats.touches,1);assert.equal(r.nb.waiting(),0);
 const r2=fake(),progs=[];for(let i=0;i<5;i++)progs.push(r2.acquire('w'+i,'w'+i));progs.forEach(q=>q.link());r2.tick(60);r2.frame([]);assert.equal(r2.nb.stats.touches,NB.TOUCH_PER_FRAME,'TOUCH_PER_FRAME');
 const a=far('mid');r2.frame([a]);r2.programs[r2.programs.length-1].link();r2.tick(60);r2.nb.prime(false);r2.frame([a]);assert.ok(drawn(r2,'mid').length<=1);r2.tick(60);r2.frame([a]);r2.tick(60);r2.frame([a]);assert.ok(drawn(r2,'mid').length>=1);assert.equal(blocking(r2).length,0);});
ok('noblock2 size-only essential (a stand filling the view, camera outside it): skipped up to SIZE_WAIT_MS, then blocks (nb:block essential)',()=>{
 const r=fake(),big=new T.Mesh(new T.BoxGeometry(100,100,1),new T.MeshBasicMaterial({name:'stand'}));big.name='stand';big.position.set(0,0,-150);big.updateMatrixWorld();
 r.frame([big]);assert.equal(drawn(r,'stand').length,0);assert.equal(NB.lastBySize,true);r.tick(200);r.frame([big]);assert.equal(drawn(r,'stand').length,0);
 r.tick(250);r.frame([big]);assert.equal(drawn(r,'stand').length,1);assert.ok(r.beacons.includes('nb:block stand essential'));});
ok('no KHR_parallel_shader_compile: one blocking first use per render and per 250 ms, others wait; nb:ext 0',()=>{
 const r=fake(false),l=[];for(let i=0;i<5;i++)l.push(far('n'+i));r.frame(l);assert.equal(r.firstUses.length,1);assert.ok(r.beacons.includes('nb:ext 0'));
 r.tick(100);r.frame(l);assert.equal(r.firstUses.length,1);r.tick(160);r.frame(l);assert.equal(r.firstUses.length,2);
 for(let i=0;i<12;i++){r.tick(260);r.frame(l);}assert.equal(r.firstUses.length,5);assert.equal(r.draws.filter(d=>d.obj==='n4').length>0,true);});
ok('outside the island frame = today (first use at once); lag_noblock default ON since push 6 (Dec 3 2026), =0 off, lag=0 off: install returns null, nb:ext still sent, renderer untouched',()=>{
 const r=fake(),a=far('x');r.render([a],r.cam);assert.equal(drawn(r,'x').length,1);assert.equal(r.firstUses.length,1);
 assert.equal(L.lagOn('noblock',''),true,'ON by default since push 6');assert.equal(L.lagOn('noblock','?lag_noblock=1'),true);assert.equal(L.lagOn('noblock','?lag_noblock=0'),false);assert.equal(L.lagOn('noblock','?lag_noblock=1&lag=0'),false);assert.equal(L.lagOn('noblock','?lag=0'),false);
 const b=[],rr={info:{programs:[]},renderBufferDirect(){},properties:{get:()=>({})},extensions:{has:()=>true},getRenderTarget:()=>null},f=rr.renderBufferDirect;
 assert.equal(NB.installNoBlock(rr,{on:false,beacon:s=>b.push(s)}),null);assert.deepEqual(b,['nb:ext 1']);assert.equal(rr.renderBufferDirect,f);assert.equal(rr.info.programs.push,Array.prototype.push);});
ok('three revision guard (fails loudly, not installed); production sets debug.checkShaderErrors=false, dev keeps it; dispose restores',()=>{
 const e=console.error;let msg='';console.error=m=>{msg=String(m);};const rr={info:{programs:[]},renderBufferDirect(){},properties:{get:()=>({})},extensions:{has:()=>true},getRenderTarget:()=>null,debug:{checkShaderErrors:true}};
 try{assert.equal(NB.installNoBlock(rr,{on:true,revision:'170',beacon:()=>{}}),null);}finally{console.error=e;}assert.match(msg,/r169.*r170/);
 assert.equal(T.REVISION,NB.NB_THREE_REVISION,'three upgraded: re-check WebGLRenderer setProgram / WebGLProgram onFirstUse before bumping');
 const f=rr.renderBufferDirect,h=NB.installNoBlock(rr,{on:true,production:true,beacon:()=>{}});assert.equal(rr.debug.checkShaderErrors,false);assert.equal(NB.installNoBlock(rr,{on:true}),h,'idempotent');
 h.dispose();assert.equal(rr.renderBufferDirect,f);
 const r=fake();assert.equal(r.debug.checkShaderErrors,true);});
ok('three r169 source still has the points this relies on (setProgram getUniforms after getProgram; renderObject + shadow map via renderBufferDirect; programs.push)',()=>{
 const src=f=>fs.readFileSync(path.join(base,'node_modules/three/src/renderers',f),'utf8');const R=src('WebGLRenderer.js'),P=src('webgl/WebGLPrograms.js'),S=src('webgl/WebGLShadowMap.js'),G=src('webgl/WebGLProgram.js');
 assert.match(R,/program = getProgram\( material, scene, object \);[\s\S]{0,200}const p_uniforms = program\.getUniforms\(\)/);assert.match(R,/_this\.renderBufferDirect\( camera, scene, geometry, material, object, group \)/);
 assert.match(R,/info\.programs = programCache\.programs/);assert.match(P,/programs\.push\( program \)/);assert.match(S,/renderer\.renderBufferDirect\( shadowCamera, null/);assert.match(G,/this\.isReady = function/);});
ok('wiring pins: Town frame begin/try/finally end around renderer.render; Town + islandWarm install; fps readout line; lag switch doc',()=>{
 const town=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8'),warm=fs.readFileSync(path.join(base,'lib/town/islandWarm.ts'),'utf8'),fps=fs.readFileSync(path.join(base,'lib/perf/fpsReadout.ts'),'utf8'),ls=fs.readFileSync(path.join(base,'lib/lagSwitches.ts'),'utf8');
 assert.ok(town.includes('noBlockBegin(renderer);try{renderer.render(scene,camera);}finally{noBlockEnd(renderer);}'));assert.ok(town.includes('installNoBlock(renderer);'));
 assert.match(warm,/installNoBlock\(r\);[^\n]*\n bindCanvasRelease\(r\)/);assert.ok(fps.includes('noBlockStats()'));assert.ok(ls.includes("'noblock'")&&ls.includes('lag_noblock=1'));});
ok('calm-start (Dec 26 2026): behind the card (essready 2) a sheet of the sea\'s decor whose sphere holds the camera (the mantas\' shadows: 0.27 to 1.05 s of card) is skipped and does not hold the card; the sea, the ground and the player still wait; in play it comes with its program',()=>{
 const wide=n=>{const m=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({name:n}),2);m.name=n;m.boundingSphere=new T.Sphere(new T.Vector3(),500);m.frustumCulled=true;m.updateMatrixWorld();return m;};
 for(const [n,soft] of [['manta-shadows-main-north',true],['clear-window-seabed',true],['comic-fx-hit-star',true],['sea-swell',false],['ocean',false],['island-chunk-2:-1',false],['grass-tufts',false],['tree-crowns',false]]){
  const r=fake(true,false,false,false,true),m=wide(n);r.nb.prime(true);r.frame([m]);assert.equal(drawn(r,n).length,soft?0:1,n);assert.equal(r.nb.clean(),true,n+': the card may drop');assert.equal(blocking(r).length,soft?0:1,n);
  if(soft){r.nb.prime(false);r.programs[0].link();for(let i=0;i<8;i++){r.tick(33);r.frame([m]);}assert.equal(drawn(r,n).length>0,true,n+' comes');assert.equal(blocking(r).length,0);}}
 const r=fake(true,false,false,false,true),me=new T.Group();me.name='main-character';const f=wide('backpack-flame');me.add(f);me.updateMatrixWorld(true);r.nb.prime(true);r.frame([f]);assert.equal(drawn(r,'backpack-flame').length,1,'what the player wears is whole at once');
 const q=fake(),m=wide('manta-shadows-main-north');q.nb.prime(true);q.frame([m]);assert.equal(drawn(q,'manta-shadows-main-north').length,1,'&lag_essready=0: as before');});
ok('calm-next (Dec 26 2026): behind the card the shore waves wait for their program although they are see-through (asked for at their first draw they came .39 s after the card); no other see-through thing does; in play they never stand a picture still',()=>{
 const wide=n=>{const m=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({name:n,transparent:true}),2);m.name=n;m.boundingSphere=new T.Sphere(new T.Vector3(),500);m.updateMatrixWorld();return m;};
 for(const [n,waits] of [['island-sea-crest',true],['beach-glints',false],['cloud-shadows',false]]){const r=fake(true,false,false,false,true),m=wide(n);r.nb.prime(true);r.frame([m]);
  assert.equal(drawn(r,n).length,waits?1:0,n);assert.equal(blocking(r).length,waits?1:0,n);assert.equal(r.nb.clean(),true,n);}
 const r=fake(true,false,false,false,true),m=wide('island-sea-crest');r.frame([m]);assert.equal(drawn(r,'island-sea-crest').length,0);r.programs[0].link();for(let i=0;i<8;i++){r.tick(33);r.frame([m]);}
 assert.ok(drawn(r,'island-sea-crest').length>0,'comes with its program');assert.equal(blocking(r).length,0,'in play nothing waits for it');
 const q=fake(),old=wide('island-sea-crest');q.nb.prime(true);q.frame([old]);assert.equal(drawn(q,'island-sea-crest').length,0,'&lag_essready=0: as before');});
ok('calm-start: first DRAWS one at a time: six things whose programs are finished come into view together: one a picture, all drawn after six; two of them: with pictures between; the player, the sea\'s sheets, a wall close by and shadows never wait',()=>{
 const ready=names=>{const r=fake(true,false,false,false,true,true),l=names.map(n=>far(n));r.frame(l);r.programs.forEach(p=>p.link());for(let i=0;i<30&&r.nb.waiting();i++){r.tick(60);r.frame([]);}assert.equal(r.nb.waiting(),0);assert.deepEqual(blocking(r),[]);r.draws.length=0;return {r,l};};
 {const {r,l}=ready(['a','b','c','d','e','f']);const per=[];for(let i=0;i<14&&new Set(r.draws.map(d=>d.obj)).size<6;i++){const seen=new Set(r.draws.map(d=>d.obj)),b=r.draws.length;r.tick(33);r.frame(l);per.push(r.draws.slice(b).filter(d=>!seen.has(d.obj)).length);}
  assert.ok(Math.max(...per)<=1,'new ones a picture: '+per);assert.equal(per.reduce((x,y)=>x+y,0),6);assert.ok(per.length<=6+NB.FIRST_DRAW_GAP*3,'and soon: '+per);const b=r.draws.length;r.tick(33);r.frame(l);assert.equal(r.draws.length-b,6,'from then on every picture');assert.equal(r.nb.stats.timeouts,0);assert.ok(r.nb.stats.paced>=15);assert.equal(r.nb.stats.skippedDraws,6,'counted apart from the draws skipped for a pending program');}
 {const {r,l}=ready(['a','b']);for(let i=0;i<5;i++){r.tick(33);r.frame([]);}const at={};for(let i=0;i<9;i++){r.tick(33);r.frame(l);for(const d of r.draws)at[d.obj]??=i;}assert.equal(at.a,0,'the first one at once');assert.equal(at.b,3,'two pictures between');}
 {const {r,l}=ready(['a','surrounding-ocean-hole','island-shore-water','b']),me=new T.Group();me.name='main-character';me.add(l[3]);const wall=far('wall');wall.geometry=new T.BoxGeometry(9,9,9);wall.position.set(0,0,-8);wall.updateMatrixWorld();
  r.tick(33);r.frame([l[0]]);r.draws.length=0;r.tick(33);r.frame(l);assert.deepEqual(r.draws.map(d=>d.obj),['a','surrounding-ocean-hole','island-shore-water','b']);
  const q=ready(['s1','s2','s3']);q.r.tick(33);q.r.frame(q.l,q.r.cam,null);assert.equal(q.r.draws.length,3,'shadows: the map may be kept, nothing may be missing in it');}
 {const {r,l}=ready(['a','b','c']);r.draws.length=0;r.render(l);assert.equal(r.draws.length,3,'a room, a photo: outside the island\'s picture');}
 {const r=fake(true,false,false,false,true,false),l=['a','b','c'].map(n=>far(n));r.frame(l);r.programs.forEach(p=>p.link());for(let i=0;i<9;i++){r.tick(60);r.frame([]);}r.draws.length=0;r.tick(33);r.frame(l);assert.equal(r.draws.length,3,'&lag_calm=0: as before');}});
ok('calm-start: the driver\'s queue: linking counts everybody\'s programs until they are complete; a first draw in view waits for it, DRAW_LINK_MS at most, and is drawn as soon as it is empty; wanted while something in view waits',()=>{
 const make=()=>{const r=fake(true,false,false,false,true,true),a=far('a');r.frame([a]);assert.equal(r.nb.linking(),1);assert.equal(r.nb.wanted(),true,'its program');assert.equal(r.nb.wanted(true),false,'which is not there yet');r.programs[0].link();for(let i=0;i<30&&r.nb.waiting();i++){r.tick(60);r.frame([]);}for(let i=0;i<4;i++){r.tick(33);r.frame([]);}assert.equal(r.nb.linking(),0);assert.equal(r.nb.wanted(),false);r.draws.length=0;return {r,a};};
 {const {r,a}=make();r.acquire('other','other');assert.equal(r.nb.linking(),1,'a program of the load warm');let t=0;while(!r.draws.length&&t<1000){r.tick(33);t+=33;r.frame([a]);if(!r.draws.length){assert.equal(r.nb.wanted(),true);assert.equal(r.nb.wanted(true),true,'it is there, only not drawn');}}assert.equal(r.nb.wanted(true),false);assert.ok(t>=NB.DRAW_LINK_MS&&t<=NB.DRAW_LINK_MS+80,'waited '+t);assert.equal(r.nb.wanted(),false);assert.equal(r.nb.stats.timeouts,0);}
 {const {r,a}=make(),p=r.acquire('other','other');r.tick(33);r.frame([a]);assert.equal(r.draws.length,0);p.link();let t=0;while(!r.draws.length&&t<1000){r.tick(33);t+=33;r.frame([a]);}assert.ok(t<=132,'as soon as it is known to be complete: '+t);}
 {const {r,a}=make();r.tick(33);r.frame([a]);assert.equal(r.draws.length,1,'nothing on its way: at once');}
 {const r=fake(true,false,false,false,true,true),b=far('b');r.frame([b]);assert.equal(r.nb.wanted(),true);for(let i=0;i<4;i++){r.tick(33);r.frame([]);}assert.equal(r.nb.wanted(),false,'out of view: nobody waits for it');assert.equal(r.nb.linking(),1);NB.nbMarkReady(r.programs[0]);assert.equal(r.nb.linking(),0,'the load warm saw it complete');}
 {const r=fake(true,false,true,false,true,true);r.acquire('k','k');assert.equal(r.nb.linking(),1);r.programs[0].destroy();assert.equal(r.nb.linking(),0,'released');}});
ok('calm-start: a crowd (24 new programs at once) goes two a picture, so nightfall does not take twice as long',()=>{
 const r=fake(true,false,false,false,true,true),l=Array.from({length:24},(_,i)=>far('n'+i));r.frame(l);r.programs.forEach(p=>p.link());for(let i=0;i<80&&r.nb.waiting();i++){r.tick(60);r.frame([]);}r.draws.length=0;const per=[];
 for(let i=0;i<40&&new Set(r.draws.map(d=>d.obj)).size<24;i++){const seen=new Set(r.draws.map(d=>d.obj)),b=r.draws.length;r.tick(33);r.frame(l);per.push(r.draws.slice(b).filter(d=>!seen.has(d.obj)).length);}assert.ok(Math.max(...per)<=2&&per.length<=24,'a picture: '+per);assert.ok(per.filter(x=>x===2).length>=5);});
ok('calm-start: night falls: every thing keeps its day program until the first draw with the night one comes to its turn (nothing blinks out)',()=>{
 const r=fake(true,false,false,false,true,true),l=['a','b','c','d','e'].map(n=>far(n));r.frame(l);r.programs.forEach(p=>p.link());for(let i=0;i<30;i++){r.tick(60);r.frame(l);}assert.equal(new Set(r.draws.map(d=>d.obj)).size,5);
 r.lightsKey='night';r.tick(33);r.frame(l);r.programs.forEach(p=>p.link());const nights=[];for(let i=0;i<24;i++){r.tick(60);const b=r.draws.length;r.frame(l);const now=r.draws.slice(b);assert.equal(new Set(now.map(d=>d.obj)).size,5,'picture '+i+': '+JSON.stringify(now));nights.push(now.filter(d=>/night/.test(d.key)).length);}
 assert.equal(nights.at(-1),5);nights.reduce((x,y)=>{assert.ok(y-x<=1,'one at a time: '+nights);return y;},0);});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('noblock: all ok');
