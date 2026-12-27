#!/usr/bin/env node
// loadwarm (Dec 3 2026): lag_loadwarm, lib/graphics/loadWarm.ts on a fake renderer (compile = one program per material x light count x
// target, issued at once; completion after a set latency on a fake clock; isReady = the COMPLETION_STATUS poll, optionally slow).
// (1) set builder: scene walk incl. hidden objects, shared materials once, shadow twins, recipes; (2) <= K new programs per tick, in-flight
// cap; (3) polls only programs issued in an earlier tick; (4) back-off after a slow poll (1 poll / tick, quiet 100 ms, in-flight 4);
// (5) hold waits only for tier A (in view), 'clean'; (6) 2 s cap (lw:cap); (7) warm cache skip; (8) no KHR = not installed;
// (9) lw:late in the first 2 s of play; (10) switch default OFF + wiring pins.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),ts=req('typescript');
function tsLoad(file,stubs={}){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,id=>id==='three'?T:id in stubs?stubs[id]:req(id));return m.exports;}
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const pxClass=tsLoad('lib/graphics/pxClass.ts'),L=tsLoad('lib/lagSwitches.ts',{'./graphics/pxClass':pxClass});
const WQ=tsLoad('lib/graphics/warmQueue.ts');
const L2=tsLoad('lib/graphics/load2.ts');/* load2 (Dec 4 2026) */
const CF=tsLoad('lib/graphics/coldFreeze.ts',{'../lagSwitches':L,'./noBlockPrograms':{essentialDraw:()=>false,noBlockFor:()=>null,essMode:()=>0,nbObjLabel:()=>'-'}});/* coldfreeze (Dec 4 2026) */
const LW=tsLoad('lib/graphics/loadWarm.ts',{/* prime-order (off) */'./primeOrder':{poIssueBlocked:()=>false,poTierAOnly:()=>false},'./firstVisit2':tsLoad('lib/graphics/firstVisit2.ts',{'../lagSwitches':L}),'./firstVisit3':tsLoad('lib/graphics/firstVisit3.ts',{'../lagSwitches':L}),'./load2':L2,'./warmQueue':WQ,'../loadBeacon':{beacon(){}},'../lagSwitches':L,'./noBlockPrograms':{nbMarkReady(){}},'./coldFreeze':CF,'./warmTrim':tsLoad('lib/graphics/warmTrim.ts')});

function fake({parallel=true,latency=80,slowPoll=0}={}){
 let clock=0;const programs=[],props=new WeakMap(),beacons=[],idle=[];
 const r={info:{programs},extensions:{has:()=>parallel},shadowMap:{enabled:true},rt:null,polls:0,latency,slowPoll,beacons,programs,
  getRenderTarget:()=>r.rt,setRenderTarget:t=>{r.rt=t;},properties:{get(m){let p=props.get(m);if(!p){p={};props.set(m,p);}return p;}},
  now:()=>clock,tick(ms){clock+=ms;},
  compile(target,cam,scene){let nl=0;if(scene&&scene.traverseVisible)scene.traverseVisible(o=>{if(o.isLight)nl++;});
   target.traverse(o=>{const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];for(const m of ms){const key=m.uuid+'|'+nl+'|'+(r.rt?'rt':'');
    let p=programs.find(x=>x.cacheKey===key);if(!p){const born=clock;p={name:m.name||m.type,cacheKey:key,born,lat:r.latency,isReady(){r.polls++;clock+=r.slowPoll;return clock-born>=this.lat;}};programs.push(p);}
    r.properties.get(m).currentProgram=p;}});}};
 r.lw=LW.createLoadWarm(r,{now:r.now,beacon:s=>beacons.push(s),parallel,idle:fn=>idle.push(fn)});
 r.idle=idle;return r;}
const mesh=(name,{mat,cast=false,visible=true,pos=[0,0,-10]}={})=>{const m=new T.Mesh(new T.BoxGeometry(1,1,1),mat||new T.MeshStandardMaterial({name}));m.name=name;m.castShadow=cast;m.visible=visible;m.position.set(...pos);m.updateMatrixWorld();return m;};
const cam=()=>{const c=new T.PerspectiveCamera(50,1,.1,1000);c.updateMatrixWorld();return c;};
const scene=(...objs)=>{const s=new T.Scene();s.add(new T.HemisphereLight(),new T.DirectionalLight());for(const o of objs)s.add(o);s.updateMatrixWorld();return s;};
const frames=(r,n,ms=16,mode='load')=>{for(let i=0;i<n;i++){r.tick(ms);r.lw.tick(mode,ms);}};

ok('set builder: hidden objects too, a shared material once, shadow twins for casters, lw:start; no KHR = not installed (lw:ext 0)',()=>{
 const shared=new T.MeshStandardMaterial({name:'shared'});
 const s=scene(mesh('a',{mat:shared}),mesh('b',{mat:shared}),mesh('hid',{visible:false}),mesh('caster',{cast:true}));
 const r=fake();r.lw.watch(s,cam(),null);frames(r,1);
 assert.equal(r.lw.stats.items,4,'a/b once + hidden + caster + its depth twin');assert.ok(r.beacons.some(b=>/^lw:start/.test(b)));assert.ok(r.beacons.includes('lw:ext 1'));
 const n=fake({parallel:false});assert.equal(n.lw,null);assert.ok(n.beacons.includes('lw:ext 0'));
});
ok('a shadow\'s kind is told by the shape\'s own morph targets, not by the weights: the pack that nobody wears has a weight and no target, and stood for the worn one\'s shadow (the card then waited for that one, Dec 27 2026)',()=>{
 const target=()=>new T.Float32BufferAttribute(72,3),pack=worn=>{const m=mesh(worn?'worn':'empty',{cast:true});if(worn){m.geometry.morphAttributes.position=[target()];m.geometry.morphAttributes.normal=[target()];}m.morphTargetInfluences=[0];return m;};
 for(const order of [[false,true,true],[true,false,true],[true,true]]){const r=fake();r.lw.watch(scene(...order.map(pack)),cam(),null);frames(r,60);assert.equal(r.programs.filter(p=>p.name==='MeshDepthMaterial').length,new Set(order).size,order.join());}
});
ok('issue: never more than K (3) new programs per tick; in flight capped at 12 (no big batch)',()=>{
 const objs=[];for(let i=0;i<40;i++)objs.push(mesh('m'+i));const r=fake({latency:1e9});r.lw.watch(scene(...objs),cam(),null);
 let prev=0;for(let i=0;i<10;i++){r.tick(16);r.lw.tick('load',16);const d=r.programs.length-prev;prev=r.programs.length;assert.ok(d<=LW.LW_K,`tick ${i}: ${d}`);}
 assert.equal(r.programs.length,LW.LW_MAX_IN_FLIGHT,'capped while none completes');
});
ok('poll: only programs issued in an EARLIER tick, oldest first; a complete one leaves the in-flight list',()=>{
 const r=fake({latency:20});r.lw.watch(scene(mesh('a'),mesh('b'),mesh('c')),cam(),null);
 r.tick(16);r.lw.tick('load');assert.equal(r.polls,0,'nothing polled in the tick that issued');assert.equal(r.programs.length,3);
 r.tick(16);r.lw.tick('load');assert.ok(r.polls>0);r.tick(16);r.lw.tick('load');assert.equal(r.lw.stats.complete,3);assert.equal(r.lw.stats.inFlight,0);
});
ok('back-off: a poll > 4 ms -> 1 poll per tick, none within 100 ms of issuing, in flight <= 4',()=>{
 const objs=[];for(let i=0;i<30;i++)objs.push(mesh('m'+i));const r=fake({latency:1e9,slowPoll:6});r.lw.watch(scene(...objs),cam(),null);
 r.tick(16);r.lw.tick('load');r.tick(16);const p0=r.polls;r.lw.tick('load');assert.equal(r.polls-p0,1,'the slow poll stops the round');assert.equal(r.lw.stats.slowPolls,1);
 const n0=r.programs.length;for(let i=0;i<5;i++){const a=r.polls;r.tick(16);r.lw.tick('load');assert.ok(r.polls-a<=1);}
 assert.ok(r.programs.length<=Math.max(n0,LW.LW_BACKOFF_IN_FLIGHT),'no new issue past the back-off in-flight cap');
});
ok('hold: waits ONLY for tier A (in the camera view) -> clean; tier B continues in play a few per frame; lw:done',()=>{
 const inView=[],behind=[];for(let i=0;i<4;i++)inView.push(mesh('v'+i,{pos:[i,0,-10]}));for(let i=0;i<20;i++)behind.push(mesh('b'+i,{pos:[i,0,30]}));
 const r=fake({latency:40}),s=scene(...inView,...behind),c=cam();let held=0;
 while(r.lw.hold(s,c)){held++;r.tick(16);assert.ok(held<100);}
 assert.equal(r.lw.stats.tierA,4);assert.equal(r.lw.stats.holdWhy,'clean');assert.ok(r.beacons.some(b=>/^lw:set 4 20/.test(b)),r.beacons.join());
 assert.ok(r.lw.pending()>0,'tier B left for play');assert.ok(r.beacons.some(b=>/^lw:hold \d+ 4\/4 clean/.test(b)));
 for(let i=0;i<200&&r.lw.pending();i++){const a=r.programs.length;r.tick(16);r.lw.tick('play',16);assert.ok(r.programs.length-a<=LW.LW_K_PLAY_FAST);}
 assert.equal(r.lw.pending(),0);assert.ok(r.beacons.some(b=>/^lw:done 24 \d+ cold/.test(b)),r.beacons.join());
 const busy=fake();busy.lw.watch(scene(mesh('x')),cam(),null);busy.lw.hold(scene(),cam());const a=busy.programs.length;busy.tick(60);busy.lw.tick('play',60);assert.equal(busy.programs.length,a,'a heavy frame (> 34 ms) issues nothing');
});
ok('calm-start (Dec 26 2026): in the first seconds after control (calm 2) no new program is asked for, those on their way are read; then (calm 1) one at a time, never more than LW_CALM_FLIGHT compiling; all of them in the end',()=>{
 const inView=[],behind=[];for(let i=0;i<4;i++)inView.push(mesh('v'+i,{pos:[i,0,-10]}));for(let i=0;i<20;i++)behind.push(mesh('b'+i,{pos:[i,0,30]}));
 const r=fake({latency:120}),s=scene(...inView,...behind),c=cam();for(let i=0;i<200&&r.lw.hold(s,c);i++)r.tick(16);const n0=r.programs.length;
 for(let i=0;i<240;i++){r.tick(16);r.lw.tick('play',16,undefined,2);}assert.equal(r.programs.length,n0,'quiet');assert.equal(r.lw.stats.complete,r.lw.stats.issued,'what was asked for is read');assert.ok(r.lw.pending()>0);
 for(let i=0;i<240;i++){r.tick(16);r.lw.tick('play',16,undefined,3);}assert.equal(r.programs.length,n0,'3 = a first draw waits for the driver: nothing in the background');
 assert.match(fs.readFileSync(path.join(__dirname,'../lib/graphics/loadWarm.ts'),'utf8'),/\(calm!==2\|\|speed>LW_CALM_SPEED\)[^\n]{0,160}lw\.where\(pos,flags,speed/,'but what the player comes near goes on');
 let most=0,first=-1,n=0;for(let i=0;i<4000&&r.lw.pending();i++){const a=r.programs.length;r.tick(16);r.lw.tick('play',16,undefined,1);assert.ok(r.programs.length-a<=1);if(r.programs.length>a&&first<0)first=i;most=Math.max(most,r.lw.stats.issued-r.lw.stats.complete);n=i;}
 assert.equal(r.lw.pending(),0);assert.ok(most<=LW.LW_CALM_FLIGHT,'compiling at once: '+most);assert.ok(n>=(r.programs.length-n0-2)*3,'spread out: '+(r.programs.length-n0)+' in '+n+' pictures');});
ok('cap: tier A not complete after 2 s -> play starts (lw:cap <remaining>), the rest continues',()=>{
 const objs=[];for(let i=0;i<6;i++)objs.push(mesh('v'+i,{pos:[i*.5,0,-10]}));const r=fake({latency:1e9}),s=scene(...objs),c=cam();let n=0;
 while(r.lw.hold(s,c)){r.tick(16);n++;assert.ok(n<1000);}
 assert.equal(r.lw.stats.holdWhy,'cap');assert.ok(r.lw.stats.holdMs>=LW.LW_CAP_MS&&r.lw.stats.holdMs<LW.LW_CAP_MS+40);assert.ok(r.beacons.some(b=>/^lw:cap [1-9]/.test(b)));
});
ok('warm cache: the first 8 frame-tick programs complete at their first poll (<= 40 ms) -> no hold; title ticks are not probes',()=>{
 const objs=[];for(let i=0;i<30;i++)objs.push(mesh('v'+i,{pos:[(i%6)*.5,0,-10-i]}));const r=fake({latency:5}),s=scene(...objs),c=cam();let n=0;
 while(r.lw.hold(s,c)){r.tick(16);n++;}
 assert.equal(r.lw.stats.warm,1);assert.ok(['warm','clean'].includes(r.lw.stats.holdWhy));assert.ok(n<=8,'held '+n+' frames');
 const t=fake({latency:5});t.lw.watch(scene(...objs.map(o=>mesh(o.name))),cam(),[new T.HemisphereLight()]);for(let i=0;i<10;i++){t.tick(16);t.lw.tick('title');}assert.equal(t.lw.stats.warm,-1);
});
ok('late: a program made inside the main render within 2 s after the hold -> lw:late <name>; after 2 s nothing',()=>{
 const r=fake({latency:0}),s=scene(mesh('a')),c=cam();while(r.lw.hold(s,c))r.tick(16);
 r.lw.frameStart();r.compile(mesh('newbie'),c,s);r.lw.frameEnd();assert.ok(r.beacons.includes('lw:late newbie'));
 r.tick(2100);r.lw.frameStart();r.compile(mesh('later'),c,s);r.lw.frameEnd();assert.ok(!r.beacons.includes('lw:late later'));
});
ok('syntax: loadWarm.ts / shaderSalt.ts parse with no diagnostics (transpileModule alone is lenient)',()=>{for(const f of ['lib/graphics/loadWarm.ts','lib/graphics/shaderSalt.ts']){const sf=ts.createSourceFile(f,fs.readFileSync(path.join(base,f),'utf8'),ts.ScriptTarget.ES2020,true);assert.equal(sf.parseDiagnostics.length,0,f);}});
ok('switch: lag_loadwarm default ON since push 6 (Dec 3 2026), &lag_loadwarm=0 off, lag=0 off; installLoadWarm(off) = null',()=>{
 assert.equal(L.lagOn('loadwarm',''),true);assert.equal(L.lagOn('loadwarm','?lag_loadwarm=0'),false);assert.equal(L.lagOn('loadwarm','?lag_loadwarm=1'),true);assert.equal(L.lagOn('loadwarm','?lag=0&lag_loadwarm=1'),false);
 assert.equal(LW.installLoadWarm({},false),null);
});
ok('wiring: Town holds before the link gate + frame hooks; islandWarm installs at creation, no one-batch compileAsync when on; readout; tap',()=>{
 const town=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8'),iw=fs.readFileSync(path.join(base,'lib/town/islandWarm.ts'),'utf8');
 assert.match(town,/const lwH=installLoadWarm\(renderer\);/);assert.match(town,/lwH\.hold\(scene,camera\)\)\{frame=requestAnimationFrame\(animate\);[^\n]*\n {6}if\(firstFrame&&!linkTried\)\{/);
 assert.match(town,/loadWarmFrameStart\(renderer[^)]*\);(?:\/\*[^*]*\*\/)?noBlockBegin\(renderer\);/);assert.match(town,/warmQ\?\.frameEnd\(\);loadWarmFrameEnd\(renderer\);/);
 assert.match(iw,/configureIslandRenderer\(renderer\);lw=installLoadWarm\(renderer\);/);assert.match(iw,/\(lw\?Promise\.resolve\(\):renderer\.compileAsync\(scene,camera\)\)/);
 assert.match(fs.readFileSync(path.join(base,'lib/perf/fpsReadout.ts'),'utf8'),/loadWarmStats\(\)/);assert.match(fs.readFileSync(path.join(base,'lib/loadProgress.ts'),'utf8'),/__fiLwTap/);
});
ok('shader_salt: dead statement before the last } in vertex + fragment (named out / gl_FragColor), digits only, off without the parameter',()=>{
 const S=tsLoad('lib/graphics/shaderSalt.ts');
 const v=S.saltSource('void main(){gl_Position=vec4(0.);}',0x8B31,'7');assert.equal(v,'void main(){gl_Position=vec4(0.);if(gl_Position.w==-7.5)gl_Position.x+=1.0;}');
 const f=S.saltSource('#version 300 es\nout highp vec4 pc_fragColor;\nvoid main(){pc_fragColor=vec4(1.);}',0x8B30,'7');assert.match(f,/if\(gl_FragCoord\.x< -7\.5\)pc_fragColor\.r\+=1\.0;\}$/);
 assert.equal(S.saltSource('void main(){}',0x8B30,'7'),'void main(){}','nothing safe to add: unchanged');assert.equal(S.saltSource('void main(){}',0x8B31,'x;'),'void main(){}');
 assert.equal(S.shaderSaltParam(''),null);assert.equal(S.shaderSaltParam('?shader_salt=12'),'12');assert.equal(S.shaderSaltParam('?shader_salt=1;x'),null);assert.equal(S.installShaderSalt(),false,'no window / no parameter: nothing');
});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('all ok');
