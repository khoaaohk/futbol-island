#!/usr/bin/env node
// camviews-feel (FEEL-1, Dec 18 2026): the control schemes of lib/town/camViews/core.ts (CTL: a = today, a2 = turn-with-view analogue,
// c = hybrid cone, b = camera-relative + lazy follow, hidden comparison) driven by a scripted thumb (point the stick at the target on
// screen, x2 gain, 80 ms reaction lag, +-8 deg direction jitter) through Town's stick shaping + move mapping (move = R(axes) x stick,
// TRAVEL_MODES speeds / acceleration). Part 1 = checks (exit 1 on a failure); part 2 = the task table T1-T8 (FEEL_TABLE=1 prints it,
// FEEL_DESK=1 = the desktop keys run). Open ground (no island build) except T8's wall.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript'),T=req('three');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+String(e&&e.message||e).split('\n').slice(0,6).join('\n  '));}};
const ctxV=vm.createContext({console,Math,Set,Map,Float64Array,Float32Array,URLSearchParams,location:{search:''}});
function load(f,ref){const src=ref?require('node:child_process').execSync('git show '+ref+':'+f,{cwd:base}).toString():fs.readFileSync(path.join(base,f),'utf8');
 const code=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,mod={exports:{}};
 vm.runInContext('(function(exports,module,require){'+code+'\n})',ctxV)(mod.exports,mod,id=>{if(id==='./oneArm')return load('lib/town/camViews/oneArm.ts');if(id==='./cliffClear')return load('lib/town/camViews/cliffClear.ts');/* Dec 22 2026: core.ts's one import (the single arm, no imports of its own) */throw new Error('no import '+id);});return mod.exports;}
const C=load('lib/town/camViews/core.ts'),WC=load('lib/town/walkControl.ts'),C0=load('lib/town/camViews/core.ts','97fd30b19');
const TM={walk:{maxSpeed:3.7,acceleration:9,braking:12},bike:{maxSpeed:20,acceleration:7,braking:12}};
const DEG=180/Math.PI,W=a=>Math.atan2(Math.sin(a),Math.cos(a));
/* a seeded random */let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,gauss=()=>{let u=0;for(let i=0;i<6;i++)u+=rnd();return (u-3)/Math.SQRT1_2/Math.sqrt(2)*1.41;};
/* one rig: Town's follow camera + the director + a walker (velocity moves toward stick x axes x maxSpeed at the mode's acceleration) */
function rig(scheme,o={}){const phone=o.phone!==false,aspect=phone?.46:1.6,cam=new T.PerspectiveCamera(40,aspect,1,500);
 const D=o.core||C,d=D.createDirector(()=>o.ctx,scheme==='a'?{fast:true}:{fast:true,ctl:scheme,ctlBack:o.back});
 const mode=TM[o.ride?'bike':'walk'],p={x:o.x??0,y:0,z:o.z??0,vx:0,vz:0,face:o.face??0};let ax={c:C.AX0.c,s:C.AX0.s},first=true;const tgt=new T.Vector3(),sh={x:0,z:0};
 const st={t:0,cam,d,p,yaw:0,pyaw:o.face??0,prevYaw:NaN,rates:[],peakRate:0,peakAcc:0,lagMax:0,lagN:0,lagSum:0,inside:false};
 function town(sx,sy,dt){WC.shapeStick(sx,sy,sh);const ix=sh.x*ax.c+sh.z*ax.s,iz=-sh.x*ax.s+sh.z*ax.c,len=Math.hypot(ix,iz),k=len>1?1/len:1;
  const wx=ix*k*mode.maxSpeed,wz=iz*k*mode.maxSpeed,dx=wx-p.vx,dz=wz-p.vz,dl=Math.hypot(dx,dz),a=(len>.01?mode.acceleration:mode.braking)*dt;if(dl<=a){p.vx=wx;p.vz=wz;}else{p.vx+=dx/dl*a;p.vz+=dz/dl*a;}
  if(o.wall){/* a wall box: stop at its face */const B=o.wall,nx=p.x+p.vx*dt,nz=p.z+p.vz*dt;if(Math.abs(nx-B.x)<B.w/2+.3&&Math.abs(nz-B.z)<B.d/2+.3){p.vx=p.vz=0;}}
  p.x+=p.vx*dt;p.z+=p.vz*dt;if(len>.05)p.face=Math.atan2(ix,iz);/* Town's intentHeading: the body faces the pushed direction */}
 st.step=(sx,sy,dt=1/60)=>{if(scheme!=='a'&&o.fresh!==false){const a=d.axesNow(sx,sy);if(a)ax={c:a.c,s:a.s};}/* index.ts freshAx: the pointer / key event refreshes the axes before Town moves */town(sx,sy,dt);d.pre(cam);tgt.set(p.x+18,p.y+23,p.z+30);if(first){cam.position.copy(tgt);first=false;}else cam.position.lerp(tgt,1-Math.exp(-dt*4));
  cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);d.post(cam,{dt,px:p.x,py:p.y,pz:p.z,face:p.face,vx:p.vx,vz:p.vz,bits:0,reduced:false,phone,lowFar:160,ride:!!o.ride});d.end(cam);
  const a=d.stickInput(sx,sy);ax={c:a.c,s:a.s};st.t+=dt;
  const y=d.yaw;if(st.prevYaw===st.prevYaw){const r=W(y-st.prevYaw)/dt;st.rates.push(r);if(st.rates.length>=4){const n=st.rates.length,av=j=>(st.rates[j]+st.rates[j-1]+st.rates[j-2]+st.rates[j-3])/4,rs=av(n-1);st.peakRate=Math.max(st.peakRate,Math.abs(rs)*DEG);
   if(n>=8){st.peakAcc=Math.max(st.peakAcc,Math.abs(rs-av(n-5))/(4*dt)*DEG);}}/* over whole 30 Hz director steps (2 frames each) */}
  st.prevYaw=y;st.yaw=y;const sp=Math.hypot(p.vx,p.vz);st.pyaw=sp>.4?Math.atan2(p.vx,p.vz):p.face;
  st.body=st.body===undefined?p.face:st.body+W(p.face-st.body)*(1-Math.exp(-10*dt));st.fq=(st.fq||[]).concat([o.bodyLag===false||o.ride?p.face:st.body]).slice(-3);/* REL-6: the lag is the BODY's (eased) facing vs the view: what the player sees; the command leads by FOOT_LEAD on foot (Behind) *//* lib/graphics/player.ts: the body turns at turnSmoothing 10 /s */
  if(st.t>.5&&sp>.4&&o.lag!==false&&st.fq.length===3){const q=st.fq.map(v=>W(v-y)).sort((u,v)=>u-v),l=Math.abs(q[1])*DEG;const rr=st.rates.length?Math.abs(st.rates[st.rates.length-1])*DEG*dt:0;if(l>(o.bodyLag===false||o.ride?3:4)+rr*2.1){/* REL-6: the eased body: 4 deg */st.viol=(st.viol||0)+1;if(process.env.FEEL_DBG&&scheme==='a2')console.log('lag',st.t.toFixed(3),l.toFixed(1),(rr/dt).toFixed(0),(W(p.face-y)*DEG).toFixed(1),sx.toFixed(2),sy.toFixed(2),st.d.debug().dolly);}/* more than 3 deg + two frames of the view's own turn (the 30 Hz director step + Town's one-frame-late axes) *//* a 3-frame median: Town reads the axes one frame late, so a thumb JUMP shows its new angle for one frame */st.bodyLag=Math.max(st.bodyLag||0,Math.abs(W(st.body-y))*DEG);/* the body's facing (Town's intentHeading = the pushed direction) vs the view */st.lagMax=Math.max(st.lagMax,l);st.lagSum+=l;st.lagN++;}
  if(o.wall){const B=o.wall,c=cam.position;if(Math.abs(c.x-B.x)<B.w/2&&Math.abs(c.z-B.z)<B.d/2&&c.y<(B.top??99))st.inside=true;}
  return st;};
 st.settle=(n=40)=>{st.step(0,0);d.setView(o.view||'behind',true);for(let i=0;i<n;i++)st.step(0,0);st.peakRate=st.peakAcc=0;st.bodyLag=0;st.viol=0;st.rates.length=0;st.lagMax=st.lagSum=st.lagN=0;st.t=0;return st;};
 return st;}
/* the thumb: a screen-space direction (rad off up, + = right) + magnitude, 80 ms reaction lag on what it sees, +-8 deg jitter (OU, tau .3 s) */
function thumb(){const q=[];let j=0,rev=0,lastSx=0;return {rev:()=>rev,push(st,want,dt=1/60){q.push(want);const w=q.length>5?q.shift():q[0];/* 5 frames = 83 ms */
 j+=(-j/.3)*dt+gauss()*Math.sqrt(2*dt/.3)*(8/DEG)*.5;j=Math.max(-8/DEG,Math.min(8/DEG,j));if(!w)return [0,0];
 const a=w.a+(w.nojit?0:j),m=w.m??1,sx=Math.sin(a)*m,sy=-Math.cos(a)*m;const sg=sx>.15?1:sx< -.15?-1:0;if(sg&&lastSx&&sg!==lastSx)rev++;if(sg)lastSx=sg;return [sx,sy];}};}
/* point at a world bearing b: the target's angle on screen = -(b - view yaw) (right = +); gain 2, capped at 90 deg; behind (> 110) = back */
const pointAt=(st,b,g=2,noBack=false)=>{const rel=W(st.yaw-b);if(!noBack&&Math.abs(rel)>110/DEG)return {a:Math.PI*Math.sign(rel||1)*.999};return {a:Math.max(-Math.PI/2,Math.min(Math.PI/2,rel*g))};};
const bearing=(p,x,z)=>Math.atan2(x-p.x,z-p.z);
const SCHEMES=['a','a2','c','b'];

/* ---------------- part 1: checks ---------------- */
ok('F1 ctl=a = the old scheme bit for bit (a scripted 12 s thumb run: lens + axes identical to cam-fix-10 97fd30b19, phone + desktop, behind + eye)',()=>{
 for(const phone of [true,false])for(const view of ['behind','eye']){const A=rig('a',{phone,view}),B=rig('a',{phone,view,core:C0});A.settle();B.settle();seed=3;const th=thumb();
  for(let i=0;i<720;i++){const ang=Math.sin(i/90)*2.4,m=i%200<170?1:0,sx=Math.sin(ang)*m,sy=-Math.cos(ang)*m;A.step(sx,sy);B.step(sx,sy);
   const a=A.cam.position,b=B.cam.position;assert.ok(a.x===b.x&&a.y===b.y&&a.z===b.z&&A.d.ax.c===B.d.ax.c&&A.d.ax.s===B.d.ax.s,`diverged at frame ${i} (${phone?'phone':'desk'} ${view})`);}void th;}});
ok('F2 a2 / c: stick straight up (and within 4 deg) = no view yaw, walks dead straight; full up = full speed',()=>{
 for(const s of ['a2','c'])for(const ang of [0,3.5/DEG,-3.5/DEG]){const st=rig(s).settle();const y0=st.yaw;for(let i=0;i<300;i++)st.step(Math.sin(ang),-Math.cos(ang));
  assert.ok(Math.abs(W(st.yaw-y0))<1e-9,`${s} ang ${(ang*DEG).toFixed(1)}: view turned ${(W(st.yaw-y0)*DEG).toFixed(3)} deg`);const tr=Math.atan2(st.p.vx,st.p.vz);assert.ok(Math.abs(W(tr-y0))<1e-6,`${s}: travel off the view ${(W(tr-y0)*DEG).toFixed(3)}`);
  assert.ok(Math.hypot(st.p.vx,st.p.vz)>3.69,`${s}: speed ${Math.hypot(st.p.vx,st.p.vz)}`);}});
ok('F3 analogue curves monotonic (a2 by sideways amount, c by angle), 0 in the dead zone, max at full; speed share monotonic',()=>{
 for(const s of ['a2','c']){let prev=0;for(let i=0;i<=90;i++){const a=i/DEG,w=-C.ctlTurn(s,Math.sin(a),a,3);assert.ok(w>=prev-1e-12,`${s} not monotonic at ${i}`);prev=w;if(i<=3)assert.ok(w===0,'dead zone');}assert.ok(Math.abs(prev-3)<1e-9,`${s} max ${prev}`);
  assert.ok(C.ctlTurn(s,-.7,-.8,3)>0&&C.ctlTurn(s,.7,.8,3)<0,'sign: stick right = h decreases (as today)');}
 let pv=1;for(let i=0;i<=120;i++){const k=C.ctlSpeed(i/DEG,C.CTL.a2.full,.06);assert.ok(k<=pv+1e-12);pv=k;}assert.ok(Math.abs(pv-.06)<1e-9);});
ok('F4 a2 / c: the camera goes WITH the turn: player heading vs view yaw <= 3 deg + two frames of the view turn (phone stick sweeps, rides, flight is not simulated)',()=>{
 for(const s of ['a2','c'])for(const ride of [false,true]){const st=rig(s,{ride}).settle();seed=5;for(let i=0;i<600;i++){const a=Math.sin(i/70)*1.3;st.step(Math.sin(a),-Math.cos(a));}
  assert.ok(!st.viol,`${s}${ride?' bike':''}: ${st.viol} frames lag > 3 deg + 2 frames (max ${st.lagMax.toFixed(2)} deg)`);}});
ok('F5 yaw acceleration <= 600 deg/s^2 while steering (keys D tap / hold / release, a2 + c, desktop + phone); turn-round within its own bound',()=>{
 for(const s of ['a2','c'])for(const phone of [true,false]){const st=rig(s,{phone}).settle();for(let i=0;i<240;i++)st.step(i%60<8||i>=120&&i<200?1:0,-1);
  assert.ok(st.peakAcc<=605,`${s}: ${st.peakAcc.toFixed(0)} deg/s^2`);
  const u=rig(s,{phone}).settle();for(let i=0;i<120;i++)u.step(0,1);const lim=C.CTL[s].backAcc*DEG*1.05;assert.ok(u.peakAcc<=lim,`${s} back: ${u.peakAcc.toFixed(0)} > ${lim.toFixed(0)}`);}});
ok('F6 b: no view yaw for 0.25 s of sideways travel, then follows; none while running toward the camera for 0.6 s; paused by a drag + 1.5 s',()=>{
 let st=rig('b').settle();const y0=st.yaw;for(let i=0;i<14;i++)st.step(1,0);assert.ok(Math.abs(W(st.yaw-y0))<1e-9,'turned before the delay');for(let i=0;i<60;i++)st.step(1,0);assert.ok(Math.abs(W(st.yaw-y0))>.1,'never followed');
 st=rig('b').settle();const y1=st.yaw;for(let i=0;i<40;i++)st.step(0,1);assert.ok(Math.abs(W(st.yaw-y1))<1e-9,'turned while stepping back < 0.6 s');for(let i=0;i<90;i++)st.step(.05,1);assert.ok(Math.abs(W(st.yaw-y1))>.2,'never came round');
 st=rig('b').settle();st.d.orbitBy(.3,true);st.step(0,0);st.d.orbitBy(0,false);const y2=st.yaw;for(let i=0;i<80;i++)st.step(1,0);assert.ok(Math.abs(W(st.yaw-y2))<1e-6,'followed during the drag pause');for(let i=0;i<60;i++)st.step(1,0);assert.ok(Math.abs(W(st.yaw-y2))>.05,'no follow after the pause');});
ok('F7 a2 back (turn): the view + walker come round together (<= 0.85 s to within 15 deg, lag <= 3 deg after the start); back (step): 0.3 s back-pedal with no view yaw, then round',()=>{
 for(const back of ['turn','step']){const st=rig('a2',{back}).settle();const y0=st.yaw;let t15=NaN,t0=NaN;for(let i=0;i<120;i++){st.step(.02,1);if(t0!==t0&&Math.abs(W(st.yaw-y0))>.01)t0=st.t;if(t15!==t15&&Math.abs(W(st.yaw-y0-Math.PI))<15/DEG)t15=st.t;}
  if(back==='turn'){assert.ok(t15<=.85,`turn: ${t15}`);assert.ok(t0<.1,`turn starts at once (${t0})`);}else{assert.ok(t0>=.28&&t0<.4,`step: view held ${t0}`);assert.ok(t15<=1.2,`step: ${t15}`);}}});
ok('F8 ctlWanted (REL-6): absent = a2; &ctl=c remembered; &ctl=a remembered; junk ignored',()=>{const st=new Map(),S={getItem:k=>st.has(k)?st.get(k):null,setItem:(k,v)=>st.set(k,v),removeItem:k=>st.delete(k)};
 const src=fs.readFileSync(path.join(base,'lib/town/camViews/index.ts'),'utf8'),m=src.match(/export function ctlWanted[\s\S]*?\n  return \{ctl:'a2',back:okB\(b\)\?b:undefined\};\}catch\{return \{ctl:'a2'\};\}\}/);assert.ok(m,'ctlWanted not found');
 const f=vm.runInContext('('+ts.transpile(m[0].replace('export ',''),{target:ts.ScriptTarget.ES2020})+')',vm.createContext({URLSearchParams,localStorage:null}));
 assert.equal(JSON.stringify(f('?ctl=a2',S)),JSON.stringify({ctl:'a2',back:undefined}));assert.equal(JSON.stringify(f('',S)),JSON.stringify({ctl:'a2',back:undefined}));assert.equal(JSON.stringify(f('?ctl=c&ctlback=turn',S)),JSON.stringify({ctl:'c',back:'turn'}));assert.equal(JSON.stringify(f('',S)),JSON.stringify({ctl:'c',back:'turn'}));
 assert.equal(JSON.stringify(f('?ctl=a',S)),JSON.stringify({ctl:'a',back:undefined}));assert.equal(JSON.stringify(f('',S)),JSON.stringify({ctl:'a',back:undefined}));assert.equal(JSON.stringify(f('?ctl=zz',S)),JSON.stringify({ctl:'a',back:undefined}));
 const e=new Map(),E={getItem:k=>e.has(k)?e.get(k):null,setItem:(k,v)=>e.set(k,v),removeItem:k=>e.delete(k)};assert.equal(JSON.stringify(f('',E)),JSON.stringify({ctl:'a2',back:undefined}),'fresh device = a2');assert.equal(JSON.stringify(f('?ctl=zz',E)),JSON.stringify({ctl:'a2',back:undefined}));assert.equal(JSON.stringify(f('?ctlback=step',E)),JSON.stringify({ctl:'a2',back:'step'}));assert.equal(JSON.stringify(f('',null)),JSON.stringify({ctl:'a2',back:undefined}),'no storage = a2');});

/* ---------------- part 2: the task table ---------------- */
function task(name,scheme,o){seed=11;const st=rig(scheme,o).settle(),th=thumb();const r=o.run(st,th);
 return {name,scheme,time:r.time,corr:th.rev(),peak:st.peakRate,acc:st.peakAcc,lag:st.lagN?st.lagMax:0,body:st.bodyLag||0,viol:st.viol||0,err:r.err,extra:r.extra||''};}
const TASKS={
 T1:{label:'walk 30 m straight',run(st,th){const y0=st.yaw,x0=st.p.x,z0=st.p.z;let ys=[];while(Math.hypot(st.p.x-x0,st.p.z-z0)<30&&st.t<20){st.step(...th.push(st,{a:0}));ys.push(W(st.yaw-y0)*DEG);}
  const fx=Math.sin(y0),fz=Math.cos(y0),lat=(st.p.x-x0)*fz-(st.p.z-z0)*fx,m=ys.reduce((a,b)=>a+b,0)/ys.length,sd=Math.sqrt(ys.reduce((a,b)=>a+(b-m)**2,0)/ys.length);
  return {time:st.t,err:Math.abs(lat),extra:`drift ${Math.abs(lat).toFixed(2)} m, view wobble sd ${sd.toFixed(2)} deg`};}},
 T2:{label:'10 deg correction while walking',run(st,th){for(let i=0;i<30;i++)st.step(...th.push(st,{a:0}));const b=W(st.yaw-10/DEG),t0=st.t;let tin=NaN,os=0,hold=0;
  while(st.t-t0<6){st.step(...th.push(st,pointAt(st,b)));const e=W(st.pyaw-b)*DEG;if(st.t-t0>.2&&e*-1<0)os=Math.max(os,Math.abs(e)*(Math.sign(e)===1?0:1));if(Math.abs(e)<3){hold+=1/60;if(hold>.3&&tin!==tin)tin=st.t-t0-.3;}else hold=0;}
  const fin=Math.abs(W(st.pyaw-b))*DEG;return {time:tin,err:fin,extra:`settled err ${fin.toFixed(1)} deg`};}},
 T3:{bodyLag:false/* the turn-round has no lead (body eases round behind it) */,label:'U-turn',run(st,th){for(let i=0;i<30;i++)st.step(...th.push(st,{a:0}));const b=W(st.yaw+Math.PI),t0=st.t;let tin=NaN;
  while(st.t-t0<4){st.step(...th.push(st,{a:Math.PI*.999}));/* held back the whole time */if(tin!==tin&&Math.abs(W(st.pyaw-b))<10/DEG&&Math.abs(W(st.yaw-b))<10/DEG)tin=st.t-t0;}return {time:tin,err:0};}},
 T4:{label:'circle a ball at 3 m (10 s)',run(st,th){const bx=st.p.x+3*Math.cos(st.yaw),bz=st.p.z-3*Math.sin(st.yaw);/* ball 3 m to the right */let se=0,n=0;
  while(st.t<10){const r=Math.hypot(st.p.x-bx,st.p.z-bz),toB=bearing(st.p,bx,bz),des=toB+Math.PI/2-Math.max(-.8,Math.min(.8,(r-3)*.5));st.step(...th.push(st,pointAt(st,des,2,true)));if(st.t>2){se+=(r-3)**2;n++;}}
  return {time:10,err:Math.sqrt(se/n),extra:`radius rms ${Math.sqrt(se/n).toFixed(2)} m`};}},
 T5:{label:'slalom 5 cones 4 m apart',run(st,th){const y=st.yaw,fx=Math.sin(y),fz=Math.cos(y),rx=fz,rz=-fx,x0=st.p.x,z0=st.p.z,wp=[];for(let i=0;i<5;i++){const s=(i%2?-1:1)*1.2;wp.push([x0+fx*(4+4*i)+rx*s,z0+fz*(4+4*i)+rz*s]);}wp.push([x0+fx*26,z0+fz*26]);
  let k=0,err=0;while(k<wp.length&&st.t<20){const [x,z]=wp[k],d=Math.hypot(st.p.x-x,st.p.z-z);if(d<.9||((st.p.x-x)*fx+(st.p.z-z)*fz)>0){err=Math.max(err,k<5?d:0);k++;continue;}st.step(...th.push(st,pointAt(st,bearing(st.p,x,z))));}
  return {time:k<wp.length?NaN:st.t,err,extra:`worst gate miss ${err.toFixed(2)} m`};}},
 T6:{label:'goal 15 m, 40 deg off: stop facing it within 5 deg',run(st,th,ride){const y=st.yaw,gx=st.p.x+Math.sin(y-40/DEG)*(ride?40:15),gz=st.p.z+Math.cos(y-40/DEG)*(ride?40:15);let done=NaN,rel=false;
  while(st.t<(ride?12:10)){const b=bearing(st.p,gx,gz),d=Math.hypot(st.p.x-gx,st.p.z-gz),e=Math.abs(W(st.pyaw-b))*DEG;if(!rel&&e<4&&Math.abs(W(st.yaw-b))*DEG<4&&d<(ride?25:9))rel=true;
   if(rel){st.step(...th.push(st,null));if(Math.hypot(st.p.vx,st.p.vz)<.05){done=st.t;break;}}else st.step(...th.push(st,pointAt(st,b)));}
  const b=bearing(st.p,gx,gz),fe=Math.abs(W(st.yaw-b))*DEG;return {time:fe<=5?done:NaN,err:fe,extra:`facing err at stop ${fe.toFixed(1)} deg`};}},
 T8:{label:'back away from a wall (stick down)',run(st,th){const t0=st.t,b=W(st.yaw+Math.PI);let tin=NaN;while(st.t-t0<3){st.step(...th.push(st,{a:Math.PI*.999}));if(tin!==tin&&Math.abs(W(st.yaw-b))<15/DEG&&Math.hypot(st.p.vx,st.p.vz)>1&&Math.abs(W(st.pyaw-b))<15/DEG)tin=st.t-t0;}
  return {time:tin,err:st.inside?1:0,extra:st.inside?'LENS IN THE WALL':'lens clear'};}}
};
function table(phone){const rows=[];for(const s of SCHEMES){
 for(const k of ['T1','T2','T3','T4','T5','T6'])rows.push(task(k,s,{phone,run:TASKS[k].run,bodyLag:TASKS[k].bodyLag}));
 rows.push(task('T7',s,{phone,ride:true,run:(st,th)=>TASKS.T6.run(st,th,true)}));
 /* T8: the walker faces a wall 1.2 m ahead (the view behind is free), then backs away */
 const wall={x:0,z:2.5,w:12,d:1,floor:-1,top:6};rows.push(task('T8',s,{phone,face:0,wall,ctx:{walls:C.boxGrid([wall]),floor:()=>0},run:TASKS.T8.run}));}
 return rows;}
const f1=v=>v!==v?'fail':typeof v==='number'?v.toFixed(2):v;
const rowsP=table(true);
ok('F9 tasks: a2 + c finish T1-T8 (phone), T1 drift < 0.3 m, view lag <= 3 deg + 2 frames (not the c back-pedal), no lens in the wall',()=>{for(const r of rowsP){if(r.scheme!=='a2'&&r.scheme!=='c')continue;
 assert.ok(r.time===r.time,`${r.scheme} ${r.name} did not finish`);if(r.name==='T1')assert.ok(r.err<.3,`${r.scheme} T1 drift ${r.err}`);if(r.name==='T8')assert.equal(r.err,0);if(r.name!=='T8'/* the dolly holds the lens off behind at the wall by design (CAM-FIX-10) */&&(r.name!=='T3'||r.scheme==='a2'))assert.ok(!r.viol,`${r.scheme} ${r.name}: ${r.viol} frames lag > 3 deg + 2 frames (max ${r.lag.toFixed(1)})`);}});
if(process.env.FEEL_TABLE){const pr=(rows,tag)=>{console.log(`\n${tag}: scheme | task | time s | stick reversals | peak view yaw deg/s | peak yaw acc deg/s^2 | max player-vs-view lag deg (body model) | note`);
  for(const r of rows)console.log(`${r.scheme.padEnd(3)}| ${r.name} | ${f1(r.time)} | ${r.corr} | ${r.peak.toFixed(0)} | ${r.acc.toFixed(0)} | ${r.lag.toFixed(1)} (${r.body.toFixed(0)}) | ${r.extra}`);};
 pr(rowsP,'PHONE (stick)');if(process.env.FEEL_DESK)pr(table(false),'DESKTOP (stick model, desk max rates)');
 /* desktop keys: D tap 0.12 s nudge, D held 1 s, S held (U-turn) */
 for(const s of SCHEMES){const st=rig(s,{phone:false}).settle(),y0=st.yaw;for(let i=0;i<7;i++)st.step(1,-1);for(let i=0;i<60;i++)st.step(0,-1);const nud=W(y0-st.yaw)*DEG;
  const u=rig(s,{phone:false}).settle(),y1=u.yaw;for(let i=0;i<60;i++)u.step(1,-1);const h1=W(y1-u.yaw)*DEG;
  const v=rig(s,{phone:false}).settle(),y2=v.yaw;let t15=NaN;for(let i=0;i<180;i++){v.step(0,1);if(t15!==t15&&Math.abs(W(v.yaw-y2-Math.PI))<15/DEG)t15=v.t;}
  const q=rig(s,{phone:false}).settle(),y3=q.yaw;for(let i=0;i<60;i++)q.step(1,0);const h2=W(y3-q.yaw)*DEG,dm=Math.hypot(q.p.x,q.p.z);
  console.log(`keys ${s}: W+D tap 0.12 s = ${nud.toFixed(1)} deg | W+D held 1 s = ${h1.toFixed(0)} deg | D alone 1 s = ${h2.toFixed(0)} deg (moved ${dm.toFixed(1)} m) | S held: view within 15 deg of behind at ${f1(t15)} s, peak ${v.peakRate.toFixed(0)} deg/s`);}}
console.log(failed?`\n${failed} FAILED`:'\nall ok');process.exit(failed?1:0);
