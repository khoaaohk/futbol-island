#!/usr/bin/env node
// camviews-fix5 (CAM-FIX-5, Dec 18 2026): the real-iPhone night + CAM-AUDIT-3 camera fixes (lib/town/camViews/*).
//  1 the phone's floating stick reaches the director (index.ts: anchored ring = the stick, never a view drag); its travel = Town's
//  2 synthetic stick sequences (back, back-left, flick, circle) with the default (fast) side turn: turn-round, brush, no spiral
//  3 after the turn-round the arm is never under 2.2 m and settles behind the new heading at full length
//  4 the camera button's tap rule (double-tap reset undoes the first tap's cycle; hold resets a turned view)
//  5 Eye level vs walls: >= 0.35 m off any face; a wall straight ahead with room behind pulls the lens back (lens >= 0.55 m off it)
//  6 arrival heading: Town's default arrival facing (toward the classic camera) -> the classic forward; an explicit facing kept
//  7 Behind you at the History Museum forecourt (x 153..153.6, z 189..198, the West Wing's boxes) + the Lily Pond halt: player on screen 8/8
//  8 Eye level flying: the flyer hidden before the lens reaches it and after the blend ends
// Run: node tests/camviews-fix5.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');const base=path.resolve(__dirname,'..');
const ts=require('typescript'),T=require('three');const cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,TextDecoder,require:id=>id==='three'?T:id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(id)});return m.exports;}
const C=load(path.join(base,'lib/town/camViews/core.ts')),I=load(path.join(base,'lib/town/camViews/index.ts')),FS=load(path.join(base,'lib/town/floatingStick.ts'));
const src=f=>fs.readFileSync(path.join(base,f),'utf8');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const deg=r=>r*180/Math.PI;
function rig(ctx,aspect=390/844,opt){const cam=new T.PerspectiveCamera(40,aspect,1,500),d=C.createDirector(()=>ctx,opt);let first=true;const tgt=new T.Vector3();
 return {cam,d,frame(dt,p,o={}){d.pre(cam);tgt.set(p.x+18,p.y+23,p.z+30);if(first){cam.position.copy(tgt);first=false;}else cam.position.lerp(tgt,1-Math.exp(-dt*4));
  cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);d.post(cam,{dt,px:p.x,py:p.y,pz:p.z,face:p.face??0,vx:p.vx??0,vz:p.vz??0,bits:o.bits??0,reduced:false,phone:true,lowFar:160});d.end(cam);return cam;}};}
const onScreen=(cam,p)=>{cam.updateMatrixWorld();const v=new T.Vector3(p.x,(p.y||0)+1,p.z).project(cam);return Math.abs(v.x)<1&&Math.abs(v.y)<.97&&v.z<1;};
/** Town's walker driven by a stick vector through the director's axes (as Town.tsx: ix = sx*c + sy*s, iz = -sx*s + sy*c) */
function walker(view,ctx,opt={fast:true}){const a=rig(ctx,390/844,opt),W={x:0,z:0,vx:0,vz:0,face:0},dt=1/60;a.frame(dt,{x:0,y:0,z:0,face:0});a.d.setView(view,true);
 const step=(sx,sy)=>{const A=a.d.stickInput(sx,sy),m=Math.hypot(sx,sy);let ix=0,iz=0;if(m>.2){ix=(sx*A.c+sy*A.s)/m;iz=(-sx*A.s+sy*A.c)/m;}
  const k=1-Math.exp(-dt*10);W.vx+=(ix*3.6-W.vx)*k;W.vz+=(iz*3.6-W.vz)*k;W.x+=W.vx*dt;W.z+=W.vz*dt;if(Math.hypot(W.vx,W.vz)>.3)W.face=Math.atan2(W.vx,W.vz);
  return a.frame(dt,{x:W.x,y:0,z:W.z,face:W.face,vx:W.vx,vz:W.vz});};
 for(let i=0;i<60;i++)step(0,0);return {a,W,step};}
const yawOf=cam=>{const f=new T.Vector3();cam.getWorldDirection(f);return Math.atan2(f.x,f.z);};

ok('1 floating stick: a canvas press Town anchors the ring for is read as the stick (never a view drag); the travel matches Town (stickTravel)',()=>{
 assert.equal(I.STICK_TRAVEL,FS.stickTravel(1),'travel = ring x (1 - knob) / 2');
 const w=132,T0=FS.stickTravel(w);for(const [dx,dy] of [[0,T0],[0,T0*3],[-T0*.6,T0*.8],[T0*.1,0]]){const v=I.stickVec(dx,dy,w),t=FS.stickInput(dx,dy,T0);assert.ok(Math.abs(v.x-t.x)<1e-9&&Math.abs(v.y-t.y)<1e-9,'same vector as Town '+JSON.stringify([v,t]));}
 const s=src('lib/town/camViews/index.ts');
 assert.ok(/addEventListener\('pointerdown',adopt\);/.test(s),'bubble-phase adoption after Town\'s document handler');
 assert.ok(/if\(!j\?\.dataset\.anchored\)return;cand=-1;pad\(e,j\);vg\.cancel\(e\.pointerId\);\};/.test(s),'the adopted pointer is never a view drag');
 assert.ok(/pointermove',e=>\{adopt\(e\);/.test(s),'also adopted on its first move');
 assert.ok(/el\.dataset\.anchored='true'/.test(src('components/Town.tsx'))&&/t instanceof HTMLCanvasElement&&t\.closest\('\.town-scene'\)/.test(src('components/Town.tsx')),'Town anchors the floating ring on a canvas press (the contract this reads)');});

ok('2 synthetic stick (default fast side turn): back held -> behind the travel <= 0.6 s; back-left (thumb 150 deg) turns round too; a 0.08 s flick eases back; a 10 s thumb circle: no spiral; full side push ~126 deg/s',()=>{
 for(const [nm,sx,sy] of [['back',0,.9],['back-left',-.45,.8]]){const w=walker('behind');for(let i=0;i<60;i++)w.step(0,-1);const h0=w.a.d.debug().h;let t=-1;
  for(let i=0;i<240;i++){w.step(sx,sy);const off=Math.abs(deg(C.angWrap(w.a.d.debug().h-h0)));if(t<0&&off>165-(nm==='back-left'?40:0))t=(i+1)/60;}
  const tv=Math.atan2(w.W.vx,w.W.vz),behind=deg(C.angWrap(tv-w.a.d.debug().h));console.log('     '+nm+': turned in '+t.toFixed(2)+' s, view vs travel after 4 s '+behind.toFixed(1)+' deg');assert.ok(t>0&&t<=.6,nm+' '+t);assert.ok(Math.abs(behind)<6);}
 {const w=walker('behind');for(let i=0;i<60;i++)w.step(0,-1);const h0=w.a.d.debug().h;for(let i=0;i<5;i++)w.step(0,.9);for(let i=0;i<90;i++)w.step(0,0);const r=deg(C.angWrap(w.a.d.debug().h-h0));console.log('     flick 0.08 s: ends '+r.toFixed(2)+' deg off');assert.ok(Math.abs(r)<1);}
 {const w=walker('behind');let cam=0,prev=w.a.d.debug().h,wk=0,pf=w.W.face;for(let i=0;i<600;i++){const a=i/600*4*Math.PI;w.step(Math.sin(a)*.9,-Math.cos(a)*.9);const h=w.a.d.debug().h;cam+=C.angWrap(h-prev);prev=h;wk+=C.angWrap(w.W.face-pf);pf=w.W.face;}
  console.log('     thumb circle 10 s (2 turns): view '+deg(cam).toFixed(0)+' deg, walker '+deg(wk).toFixed(0)+' deg');assert.ok(Math.abs(deg(cam))<=Math.abs(deg(wk))+40,'the view never out-turns the walker (no spiral)');assert.ok(Math.abs(deg(cam))<=900,"bounded");}
 {const w=walker('behind');for(let i=0;i<60;i++)w.step(0,-1);const h0=w.a.d.debug().h;for(let i=0;i<60;i++)w.step(1,0);const r=Math.abs(deg(C.angWrap(w.a.d.debug().h-h0)));
  const s=walker('behind',undefined,{fast:false});for(let i=0;i<60;i++)s.step(0,-1);const s0=s.a.d.debug().h;for(let i=0;i<60;i++)s.step(1,0);const rs=Math.abs(deg(C.angWrap(s.a.d.debug().h-s0)));
  console.log('     side push held 1 s: fast (default) '+r.toFixed(0)+' deg/s avg, slow (&camturn=slow) '+rs.toFixed(0)+' deg/s avg');assert.ok(r>rs*1.5&&r<=deg(C.SIDE_FAST.max)+1);}
 assert.ok(/fast:!\/\[\?&\]camturn=slow\(&\|\$\)\/\.test\(location\.search\)/.test(src('lib/town/camViews/index.ts')),'fast is the game default; &camturn=slow = the old curve');});

ok('3 turn-round end state: the arm never under 2.2 m (min arm rule) during or after the swing, settles behind the new heading at full length; Eye: lens at the head',()=>{
 for(const v of ['behind','eye']){const w=walker(v);for(let i=0;i<60;i++)w.step(0,-1);let minArm=99,cam;for(let i=0;i<240;i++){cam=w.step(0,.9);const a=Math.hypot(cam.position.x-w.W.x,cam.position.z-w.W.z,cam.position.y-1.6);minArm=Math.min(minArm,a);}
  const back=C.angWrap(Math.atan2(w.W.x-cam.position.x,w.W.z-cam.position.z)-Math.atan2(w.W.vx,w.W.vz)),arm=Math.hypot(cam.position.x-w.W.x,cam.position.z-w.W.z);
  console.log('     '+v+': min arm '+minArm.toFixed(2)+' m, end arm '+arm.toFixed(2)+' m, camera '+deg(back).toFixed(1)+' deg off behind');
  if(v==='behind'){assert.ok(minArm>=2.2);assert.ok(Math.abs(arm-C.BEHIND.back)<.3);assert.ok(Math.abs(deg(back))<6);}else assert.ok(arm<.3);}});

ok('4 camera button: tap cycles at once; a second tap within 350 ms resets and UNDOES the first tap\'s cycle; a turned view waits for the second tap; hold (500 ms) resets a turned view',()=>{
 const t=I.tapRule();assert.equal(I.DOUBLE_MS,350);assert.equal(I.LONG_MS,500);
 assert.equal(t(1000,'behind',false,false).k,'cycle');const r=t(1200,'eye',false,false);assert.equal(r.k,'reset');assert.equal(r.undo,'behind','back to the view the first tap left');
 assert.equal(t(1300,'behind',false,false).k,'cycle');assert.equal(t(1700,'eye',false,false).k,'cycle','400 ms later = a second cycle');
 assert.equal(t(3000,'eye',true,false).k,'wait');const r2=t(3200,'eye',true,true);assert.equal(r2.k,'reset');assert.equal(r2.undo,null);
 const s=src('lib/town/camViews/index.ts');assert.ok(/longed=true;const d=rt\(\)\.d;if\(d\.swung&&!d\.forced\)\{d\.resetOrbit\(\);chip\('Angle reset'\);\}else picker\(\);/.test(s),'hold: reset when turned, else the list');
 assert.ok(/const a=tap\(performance\.now\(\),d\.view,d\.swung&&!d\.forced,!!pend\)/.test(s)&&/export function cycle\(\)\{const d=rt\(\)\.d;d\.clearTilt\(\);/.test(s),'REL-11: a look-up tilt alone never turns a tap into Reset angle: the tap cycles and clears the tilt');
 assert.ok(/button\[data-cam-ready\]\{touch-action:manipulation\}/.test(s),'no iOS double-tap zoom on the button');assert.ok(/double-tap or hold to reset the angle/.test(s),'hint text');});

ok('5 Eye level vs walls: a wall 0.5 m ahead, room behind: the lens pulled back (>= 0.55 m off the wall, the body hidden: eyeBack > 0); a 1.1 m corridor: >= 0.35 m off both faces; open ground unchanged',()=>{
 const run=(boxes,x)=>{const ctx={walls:C.boxGrid(boxes),ground:()=>0,floor:()=>0};const a=rig(ctx);const p={x,y:0,z:0,face:Math.PI/2};a.frame(1/30,p);a.d.setView('eye',true);let cam;for(let i=0;i<60;i++)cam=a.frame(1/30,p);return {cam,back:a.d.eyeBack};};
 const wall={x:1.5,z:0,w:1,d:20,floor:0,top:5};/* face at x = 1.0, walker at 0.5 facing +x */
 const A=run([wall],.5);const gap=1-A.cam.position.x;console.log('     wall 0.5 m ahead: lens '+gap.toFixed(2)+' m off it, '+A.back.toFixed(2)+' m behind the head');assert.ok(gap>=.55);assert.ok(A.back>0);
 const B=run([wall,{x:-1.1,z:0,w:1,d:20,floor:0,top:5}],.5);const g1=1-B.cam.position.x,g2=B.cam.position.x+.6;console.log('     corridor: '+g1.toFixed(2)+' / '+g2.toFixed(2)+' m off the faces');assert.ok(g1>=.35-1e-6&&g2>=.35-1e-6);
 const O=run([],0);assert.ok(Math.abs(O.cam.position.x-C.EYE.fwd)<1e-6&&O.back===0,'open ground: the lens at the head as before');});

ok('6 arrival heading: Town\'s default arrival facing (atan2(16, 33), toward the classic camera) -> the classic forward atan2(-16, -33) (the place ahead); explicit facings (stadium Main Entrance, stations) kept; a map travel jump sets it at once',()=>{
 assert.equal(C.arrivalHeading(Math.atan2(16,33)),Math.atan2(-16,-33));const st=Math.atan2(-7.4,-15.3);assert.equal(C.arrivalHeading(st),st);assert.equal(C.arrivalHeading(3.1),3.1);
 for(const v of ['behind','eye']){const a=rig(undefined);a.frame(1/30,{x:0,y:0,z:0,face:1});a.d.setView(v,true);for(let i=0;i<20;i++)a.frame(1/30,{x:0,y:0,z:0,face:1});
  const cam=a.frame(1/30,{x:200,y:0,z:-50,face:Math.atan2(16,33)});assert.ok(Math.abs(C.angWrap(a.d.debug().h-Math.atan2(-16,-33)))<1e-6,v+' heading at once');assert.ok(Math.abs(C.angWrap(yawOf(cam)-Math.atan2(-16,-33)))<.05,v+' drawn the same frame');}});

ok('7 Behind you: History Museum forecourt (the West Wing\'s east face, x 153; was 8/8 off screen) and the Lily Pond halt boards: the player on screen at 8 of 8 headings',()=>{
 const wing={name:'HISTORY MUSEUM WEST WING',x:146,z:186,w:14,d:26,floor:0,top:5.23},mus={name:'HISTORY MUSEUM',x:168,z:181,w:30,d:9,floor:0,top:5.23};
 const museum={walls:C.boxGrid([wing,mus]),roofs:C.boxGrid([{x:155,z:188.2,w:1.5,d:.8,floor:0,top:.75}]),obs:C.boxGrid([{x:146,z:186,w:14,d:26},{x:156,z:191.2,w:3.2,d:1},{x:155,z:188.2,w:1.5,d:.8,floor:0,top:.75}]),ground:()=>0,floor:()=>0};
 const lily={walls:C.boxGrid([{x:-125.39,z:109.71,w:4.6,d:.5,floor:1.9,top:4.65},{x:-125.39,z:110.92,w:4.6,d:.5,floor:1.9,top:4.65}]),roofs:C.boxGrid([{x:-125.39,z:109.71,w:4.6,d:.5,floor:1.9,top:4.65}]),obs:C.boxGrid([{x:-118.61,z:110.58,w:1.04,d:1.04},{x:-125.19,z:114,w:1.04,d:1.04},{x:-130.85,z:112.22,w:2.85,d:2.57}]),ground:()=>.55,floor:()=>.55};
 const spots=[[museum,153,0,189],[museum,153,0,193],[museum,153,0,198],[museum,153.3,0,193],[museum,153.6,0,198],[lily,-122.93,.55,118.09]];let lost=0;
 for(const [ctx,x,y,z] of spots){let l=0;for(let k=0;k<8;k++){const a=rig(ctx);const p={x,y,z,face:k*Math.PI/4};a.frame(1/30,p);a.d.setView('behind',true);let cam;for(let i=0;i<40;i++)cam=a.frame(1/30,p);if(!onScreen(cam,p))l++;}lost+=l;if(l)console.log('     lost '+l+' at '+x+','+z);}
 assert.equal(lost,0);});

ok('8 Eye level flying: flyer hidden from 2.5 m of the lens or past 55 % of the blend (before the lens reaches it), and after the blend ends',()=>{
 assert.equal(I.eyeFlyGone(1,0),false);assert.equal(I.eyeFlyGone(.9,0),true);assert.equal(I.eyeFlyGone(1,.6),true);assert.equal(I.eyeFlyGone(1,1),true);
 assert.ok(/const gone=eye&&flying&&eyeFlyGone\(k,d\.blend\)\|\|k<=0;/.test(src('lib/town/camViews/index.ts')));
 const a=rig(undefined);a.frame(1/30,{x:0,y:28,z:0});a.d.setView('eye');const b=[];for(let i=0;i<40;i++){a.frame(1/30,{x:0,y:28,z:0},{bits:1});b.push(a.d.blend);}assert.ok(b[0]<.2&&b[39]===1,'blend runs 0 -> 1 over SWITCH_S');});

ok('9 CAM-AUDIT-3B fault 1 (Behind NO-GO: the camera on the head at any wall): walking along a straight wall 0.3 m off it with the view 0-90 deg into it, a 2 m alley, a stair rising behind: the player on screen every frame, never over 26 % of the screen height (the open-ground Behind = 19 % phone / 25 % desktop), the arm >= 4.5 m once settled, <= 0.3 m arm change per frame (no pumping)',()=>{
 const frac=(cam,p)=>{cam.updateMatrixWorld();const a=new T.Vector3(p.x,p.y,p.z).project(cam),b=new T.Vector3(p.x,p.y+1.8,p.z).project(cam);return Math.abs(b.y-a.y)/2;};
 const run=(ctx,start,dir,aspect,yOf,view=0)=>{const a=rig(ctx,aspect);const p={x:start[0],y:yOf?yOf(start[0],start[1]):0,z:start[1],face:dir};a.frame(1/30,p);a.d.setView('behind',true);a.frame(1/30,p);if(view)a.d.orbitBy(-view,false);
  let worst=0,lost=0,step=0,last=null,armMin=99;for(let i=0;i<150;i++){p.x+=Math.sin(dir)*3.6/30;p.z+=Math.cos(dir)*3.6/30;if(yOf)p.y=yOf(p.x,p.z);const cam=a.frame(1/30,{...p,vx:Math.sin(dir)*3.6,vz:Math.cos(dir)*3.6});if(i<60)continue;/* the first 2 s: the arrival snap */
   worst=Math.max(worst,frac(cam,p));if(!onScreen(cam,p))lost++;const arm=Math.hypot(cam.position.x-p.x,cam.position.y-p.y-1.6,cam.position.z-p.z);armMin=Math.min(armMin,arm);if(last!==null)step=Math.max(step,Math.abs(arm-last));last=arm;}
  return {worst,lost,step,armMin};};
 const wall={x:-5.3,z:0,w:10,d:200,floor:0,top:9},st=(x,z)=>Math.max(0,Math.min(6,(z+10)*.6));
 for(const asp of [390/844,1440/900]){const rows=[];
  for(const dg of [0,10,25,60,90])rows.push(['wall '+dg,run({walls:C.boxGrid([wall]),ground:()=>0},[0,-40],0,asp,undefined,dg*Math.PI/180)]);
  /* CAM-FIX-8: the walker kept IN the alley (was [.7,-40] at .15 rad: inside the right wall box after ~1.8 s, where the lens sat on the wall's face; CAM-FIX-8 takes a head inside a block out of it) */rows.push(['alley 2 m',run({walls:C.boxGrid([wall,{x:6.7,z:0,w:10,d:200,floor:0,top:9}]),ground:()=>0},[.5,-40],.04,asp)]);
  rows.push(['stair',run({ground:st,floor:()=>0},[0,-15],0,asp,st)]);
  console.log('     '+(asp<1?'phone':'desktop')+': '+rows.map(([n,r])=>n+' '+(r.worst*100).toFixed(0)+'% arm>='+r.armMin.toFixed(1)).join(', '));
  for(const [n,r] of rows){assert.equal(r.lost,0,n);assert.ok(r.worst<=.26,n+' '+r.worst);assert.ok(r.armMin>=4.5,n+' arm '+r.armMin);assert.ok(r.step<=.3,n+' step '+r.step);}}});

ok('10 audit 3B: (a) walking out of a gate: the frame the bowl\'s camera stops is NOT Town\'s high follow pose (the last drawn pose is redrawn); (b) Eye hides the bean\'s own hat / hair / helmets; (c) the Coaches Centre\'s Enter anchor (11.8 m) is within the prompt rule',()=>{
 const a=rig(undefined);const p={x:0,y:0,z:0,face:0};a.frame(1/30,p);a.d.setView('behind',true);for(let i=0;i<40;i++)a.frame(1/30,p);
 const bowl=cam=>{cam.position.set(p.x,4,p.z-7);cam.lookAt(p.x,1,p.z);};
 const cam=a.cam,d=a.d,tgt=new T.Vector3();const frame=(write)=>{d.pre(cam);tgt.set(p.x+18,p.y+23,p.z+30);cam.position.lerp(tgt,1-Math.exp(-4/30));cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);
  d.post(cam,{dt:1/30,px:p.x,py:p.y,pz:p.z,face:0,vx:0,vz:0,bits:0,reduced:false,phone:true,lowFar:160});if(write)bowl(cam);d.end(cam);return cam.position.y;};
 for(let i=0;i<20;i++)frame(true);const ys=[];for(let i=0;i<4;i++)ys.push(frame(false));console.log('     camera height on the 4 frames after the bowl stops: '+ys.map(y=>y.toFixed(1)).join(', ')+' (Town\'s follow ~23)');assert.ok(Math.abs(ys[0]-4)<.1&&ys.every(y=>y<10),'the stop frame redraws the last drawn pose (was Town\'s follow pose: 6.4 here)');
 const re=I.HAT_RE;for(const n of ['bean-hat','female-long-hair','ironman-helmet','bean-armor-helmet'])assert.ok(re.test(n),n);for(const n of ['bean-body','backpack-mesh','bean-limbs','player-head'])assert.ok(!re.test(n),n);
 assert.ok(/for\(const o of hats\)if\(o\.visible\)\{o\.visible=false;hid\.push\(o\);\}/.test(src('lib/town/camViews/index.ts')));
 const m=/\['coaches',nearCoaches,161,([\d.]+),/.exec(src('components/Town.tsx'));assert.ok(m&&+m[1]<=13,'anchor height');assert.ok(/PROMPT=\{r:16,up:13/.test(src('lib/town/camViews/index.ts')));});

ok('11 audit 3B fault 4: a station house / waiting room (a train obstacle >= 2 m both ways, no height) is taken as STATION_TOP tall (was a 2.4 m hut: the lens over it = inside the real house); other obstacles unchanged',()=>{
 assert.equal(C.obsTop({x:0,z:0,w:4.92,d:8.27,train:true},.55),.55+C.STATION_TOP);assert.equal(C.obsTop({x:0,z:0,w:4.92,d:8.27},.55),.55+2.4);assert.equal(C.obsTop({x:0,z:0,w:.45,d:.45,train:true},0),-Infinity);});

if(failed){console.log(failed+' FAILED');process.exit(1);}console.log('all camviews-fix5 checks passed');
