#!/usr/bin/env node
// look-up (LOOK-UP, Dec 19 2026; owner: "for walking and riding, allow panning up with the mouse and finger on mobile. one example is
// when near the globe, i want the player to be able to look up"): the vertical part of a view drag tilts the view in Behind you / Close /
// Original / Eye level (lib/town/camViews/core.ts LOOK + director, index.ts createViewGesture). Model tests: ranges, the dead cone,
// damping + step limits, the return rule, the collision floor / walls / roofs, a pure sideways drag and flight bit for bit with
// 44f46e5cf (frame by frame), ctl=a yaw bit for bit, the World Globe's top in frame at 12 / 30 m. Run: node tests/look-up.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),cp=require('child_process');const base=path.resolve(__dirname,'..');
const ts=require('typescript'),T=require('three');const cache=new Map();const REF='44f46e5cf';
function run(src,file,m){const out=ts.transpileModule(src,{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,Set,Map,Float32Array,Float64Array,TextDecoder,URLSearchParams,location:{search:''},require:id=>id==='three'?T:id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(id)});return m.exports;}
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);return run(fs.readFileSync(file,'utf8'),file,m);}
const old=f=>run(cp.execSync('git show '+REF+':'+f,{cwd:base}).toString(),path.join(base,f),{exports:{}});
const C=load(path.join(base,'lib/town/camViews/core.ts')),I=load(path.join(base,'lib/town/camViews/index.ts'));
const C0=old('lib/town/camViews/core.ts'),I0=old('lib/town/camViews/index.ts');
const {makeLoader}=require('./lib/s2load.cjs'),G=makeLoader()('lib/town/stadium2/globe/placement.ts').globePlace();
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+String(e&&e.message||e).split('\n').slice(0,6).join('\n  '));}};
const DEG=180/Math.PI,L=C.LOOK;

/* a rig: Town's follow camera + the director (as tests/camviews-feel.cjs) */
function rig(o={}){const desk=o.desk!==false,aspect=o.aspect??(desk?1440/900:390/844),phone=!desk,cam=new T.PerspectiveCamera(40,aspect,1,500);
 const K=o.core||C,d=K.createDirector(()=>o.ctx,o.ctl==='a'?{fast:true}:{fast:true,ctl:o.ctl||'a2'});const p={x:o.x??0,y:o.y??0,z:o.z??0,vx:0,vz:0,face:o.face??0};let first=true;const tgt=new T.Vector3();
 const st={cam,d,p,t:0};
 st.step=(dt=1/60,bits=0,sx=0,sy=0)=>{d.pre(cam);tgt.set(p.x+18,p.y+23,p.z+30);if(first){cam.position.copy(tgt);first=false;}else cam.position.lerp(tgt,1-Math.exp(-dt*4));
  cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);d.post(cam,{dt,px:p.x,py:p.y,pz:p.z,face:p.face,vx:p.vx,vz:p.vz,bits,reduced:false,phone,lowFar:160,ride:!!o.ride});d.end(cam);st.ax=d.stickInput(sx,sy);st.t+=dt;return st;};
 st.settle=(n=60)=>{st.step();d.setView(o.view||'behind',true);for(let i=0;i<n;i++)st.step();return st;};
 st.pitch=()=>{const f=new T.Vector3();cam.getWorldDirection(f);return Math.asin(Math.max(-1,Math.min(1,f.y)))*DEG;};
 st.ndc=(x,y,z)=>{cam.updateMatrixWorld();return new T.Vector3(x,y,z).project(cam);};
 return st;}
const up=(st,deg=200)=>{for(let i=0;i<10;i++){st.d.orbitBy(0,true);st.d.pitchBy(deg/10/DEG);st.step();}st.d.orbitBy(0,false);};

ok('L1 ranges: Behind / Close -35..+55, Eye -60..+75, Original its own pitch..+25 (deg, absolute), up also capped by the open-ground frame limit',()=>{
 assert.deepEqual([...L.range.behind],[-35,55]);assert.deepEqual([...L.range.close],[-35,55]);assert.deepEqual([...L.range.eye],[-60,75]);assert.equal(L.range.classic[1],25);
 for(const [id,p0] of [['behind',-9.5],['close',-35],['classic',-35],['eye',-6]])for(const fov of [55,66]){const [lo,hi]=C.lookLimits(id,p0/DEG,fov,false);const a=(p0/DEG+lo)*DEG,b=(p0/DEG+hi)*DEG,R=L.range[id];
  assert.ok(a>=R[0]-1e-9&&b<=R[1]+1e-9&&lo<=0&&hi>=0,id+' '+fov+': '+a.toFixed(1)+'..'+b.toFixed(1));if(id==='classic')assert.ok(Math.abs(lo)<1e-12,'Original never tilts below its own pitch');}});

/* the gesture (index.ts createViewGesture): per-move yaw + pitch */
function gest(Ix,W=390){const rec={yaw:[],pitch:[]};const g=Ix.createViewGesture({orbit:(dx,live)=>{if(live)rec.yaw.push(dx);},pitch:dy=>rec.pitch.push(dy),W:()=>W,zone:()=>false,near:()=>-1,fire:()=>{}});return {g,rec};}
function drag(Ix,pts,W){const {g,rec}=gest(Ix,W);g.start(1,pts[0][0],pts[0][1],0,true);pts.slice(1).forEach((q,i)=>g.move(1,q[0],q[1],16*(i+1)));g.end(1,pts.at(-1)[0],pts.at(-1)[1],16*pts.length);return rec;}
const line=(ang,n=40,stepPx=4,jit=0)=>{let s=3;const r=()=>(s=(s*16807)%2147483647)/2147483647-.5;const a=ang/DEG;return Array.from({length:n+1},(_,i)=>[100+Math.cos(a)*i*stepPx,500-Math.sin(a)*i*stepPx+(i?jit*r():0)]);};
const sum=a=>a.reduce((s,v)=>s+v,0);
ok('L2 dead cone: a sideways drag (level, +-1 px jitter, or within 7 deg) adds NO tilt; 30+ deg = full tilt at the turn\'s deg / px; drag up = look up',()=>{
 for(const [ang,jit] of [[0,0],[0,2],[7,0],[-7,0],[180,2],[173,0]]){const r=drag(I,line(ang,60,3,jit));assert.equal(sum(r.pitch),0,'angle '+ang+' jitter '+jit+': '+sum(r.pitch));}
 const v=drag(I,line(90,25,4));assert.ok(Math.abs(sum(v.pitch)*DEG-100*180/390)<1e-6,'100 px straight up = '+(sum(v.pitch)*DEG).toFixed(2)+' deg (the turn: 46.15)');
 const dn=drag(I,line(-90,25,4));assert.ok(sum(dn.pitch)<0,'drag down = look down');
 const d30=drag(I,line(30,40,3));const want=-(line(30,40,3).at(-1)[1]-500)*Math.PI/390;assert.ok(sum(d30.pitch)>.9*want,'30 deg: '+(sum(d30.pitch)*DEG).toFixed(1)+' of '+(want*DEG).toFixed(1));
 const d14=drag(I,line(14,40,3));assert.ok(sum(d14.pitch)>0&&sum(d14.pitch)<.8*-(line(14,40,3).at(-1)[1]-500)*Math.PI/390,'14 deg: partial');});
ok('L3 the yaw of every drag (level, slanted, vertical, jittered, mouse width) is bit for bit 44f46e5cf, event by event',()=>{
 for(const W of [390,1440])for(const [ang,jit] of [[0,0],[0,3],[7,1],[30,0],[60,2],[90,0],[200,1],[-45,0]]){const a=drag(I,line(ang,50,3,jit),W),b=drag(I0,line(ang,50,3,jit),W);assert.deepEqual(a.yaw,b.yaw,'angle '+ang+' W '+W);}});

ok('L4 the follow: critically damped (no overshoot), <= 180 deg/s, no frame step > 6 deg at 60 / 30 / 20 fps; settles',()=>{
 for(const fps of [60,30,20]){const s=C.newLook();s.lo=-1;s.hi=1.2;s.t=65/DEG;let prev=0,peak=0,maxStep=0,over=0;for(let i=0;i<fps*2;i++){C.lookTick(s,1/fps,{drag:true,moving:false,hold:1.2,back:.8});const st=(s.v-prev)*DEG;maxStep=Math.max(maxStep,Math.abs(st));peak=Math.max(peak,Math.abs(st)*fps);over=Math.max(over,(s.v-s.t)*DEG);prev=s.v;}
  assert.ok(maxStep<=6+1e-9,fps+' fps step '+maxStep.toFixed(2));assert.ok(peak<=180+1e-6,fps+' fps rate '+peak.toFixed(1));assert.ok(over<=1e-6,'overshoot '+over);assert.equal(s.v,s.t,'settled in 2 s');}});

ok('L5 return: holds standing (10 s) and with the finger down while moving; after 1.2 s of moving it eases back over ~0.8 s; Eye on foot holds 3 s',()=>{
 const tick=(s,t,o)=>{for(let i=0;i<Math.round(t*60);i++)C.lookTick(s,1/60,o);};const mk=()=>{const s=C.newLook();s.lo=-1;s.hi=1.2;s.t=s.v=.6;return s;};
 const O={drag:false,moving:false,hold:L.hold,back:L.back};
 {const s=mk();tick(s,10,O);assert.equal(s.v,.6,'standing holds');}
 {const s=mk();tick(s,5,{...O,drag:true,moving:true});assert.equal(s.v,.6,'finger down holds');}
 {const s=mk();tick(s,1.1,{...O,moving:true});assert.equal(s.v,.6,'1.1 s moving holds');tick(s,.4,{...O,moving:true});assert.ok(s.v<.6&&s.v>.3,'eases');tick(s,.9,{...O,moving:true});assert.ok(Math.abs(s.v)<.01,'back by 2.4 s: '+s.v);}
 {const s=mk();tick(s,1,{...O,moving:true});tick(s,.5,O);tick(s,1,{...O,moving:true});assert.equal(s.v,.6,'a stop resets the clock');}
 {const s=mk();tick(s,2.9,{...O,moving:true,hold:L.eyeHold,back:L.eyeBack});assert.equal(s.v,.6,'Eye on foot holds 2.9 s');}
 // return speed: <= 180 deg/s, step <= 6
 {const s=C.newLook();s.lo=-2;s.hi=2;s.t=s.v=64/DEG;let prev=s.v,peak=0;for(let i=0;i<180;i++){C.lookTick(s,1/60,{...O,moving:true});peak=Math.max(peak,Math.abs(s.v-prev)*DEG*60);prev=s.v;}assert.ok(peak<=180,'return rate '+peak.toFixed(0));}});

/* the director, open ground with a floor + ground */
const flat={ground:()=>0,floor:()=>0};
ok('L6 Behind you, open ground: a full upward drag tilts to ~48 deg desktop / ~53 phone; the lens >= 0.5 m over the floor every frame; the chin in the lower third',()=>{
 for(const desk of [true,false])for(const ride of [false,true]){const st=rig({desk,ride,ctx:flat}).settle();const p0=st.pitch();let minY=99;let pp=p0,ms=0;const tr=()=>{const q=st.pitch();ms=Math.max(ms,Math.abs(q-pp));pp=q;minY=Math.min(minY,st.cam.position.y);};for(let i=0;i<10;i++){st.d.orbitBy(0,true);st.d.pitchBy(20/DEG);st.step();tr();}st.d.orbitBy(0,false);
  for(let i=0;i<90;i++){st.step();tr();}assert.ok(ms<=6,'frame step '+ms.toFixed(2));
  const p=st.pitch(),q=st.ndc(0,L.q,0);
  assert.ok(p>(ride?33:desk?45:50),(desk?'desk':'phone')+(ride?' ride':'')+' pitch '+p0.toFixed(1)+' -> '+p.toFixed(1));assert.ok(minY>=.5,'lens y '+minY.toFixed(2));
  assert.ok(q.y<=-1/3+1e-6&&q.y>-1&&Math.abs(q.x)<.2,'chin at NDC '+q.y.toFixed(2)+' x '+q.x.toFixed(2));const ft=st.ndc(0,1,0);assert.ok(ft.y>-1.6,'body near the frame');
  /* walk off: back to the view's own pitch */for(let i=0;i<210;i++){st.p.vx=0;st.p.vz=-3;st.p.z-=3/60;st.p.face=Math.PI;st.step(1/60,0,0,-1);tr();}assert.ok(ms<=6,'return step '+ms.toFixed(2));assert.equal(st.d.look.v,0,'eased back after walking 3.5 s');
  if(!desk&&!ride)console.log('     Behind phone '+p0.toFixed(1)+' -> '+p.toFixed(1)+' deg, lens '+st.cam.position.y.toFixed(2)+' m up, '+Math.hypot(st.cam.position.x,st.cam.position.z).toFixed(2)+' m back, fov '+st.cam.fov.toFixed(0));}});
ok('L6b Eye level -60..+75; Close / Original tilt up (Original <= horizon + 25), never down past their own pitch; down in Behind <= -35',()=>{
 for(const [view,dir,lo,hi] of [['eye',1,74,75.01],['eye',-1,-60.01,-59],['close',1,30,55],['classic',1,15,25.01],['behind',-1,-35.01,-34]]){const st=rig({view,ctx:flat}).settle();const p0=st.pitch();up(st,dir*300);for(let i=0;i<90;i++)st.step();const p=st.pitch();
  assert.ok(p>=lo&&p<=hi,view+' '+(dir>0?'up':'down')+': '+p0.toFixed(1)+' -> '+p.toFixed(1));if(view!=='eye'){const q=st.ndc(0,L.q,0);assert.ok(q.y>-1&&q.y<1,view+' player in frame '+q.y.toFixed(2));}assert.ok(st.cam.position.y>=.5);}
 {const st=rig({view:'classic',ctx:flat}).settle();const p0=st.pitch();up(st,-60);for(let i=0;i<60;i++)st.step();assert.ok(Math.abs(st.pitch()-p0)<.05,'Original never tilts down');}});

ok('L7 walls + roofs: looking up with a wall right behind / a roof overhead, the lens is never in a box, never under 0.5 m, the chin in frame',()=>{
 const wall={x:0,z:-2.2,w:12,d:1,floor:0,top:8},roof={x:0,z:0,w:14,d:14,floor:3.2,top:3.6};
 for(const [nm,ctx] of [['wall',{...flat,walls:C.boxGrid([wall])}],['roof',{...flat,roofs:C.boxGrid([roof])}],['both',{...flat,walls:C.boxGrid([wall]),roofs:C.boxGrid([roof])}]])for(const desk of [true,false]){
  const st=rig({desk,ctx}).settle(90);let bad=0,minY=99,qmin=9,pp=st.pitch(),ms=0;for(let i=0;i<150;i++){if(i<20){st.d.orbitBy(0,true);st.d.pitchBy(12/DEG);}else if(i===20)st.d.orbitBy(0,false);st.step();const c=st.cam.position;minY=Math.min(minY,c.y);
   for(const b of [...(nm==='roof'?[]:[wall]),...(nm==='wall'?[]:[roof])])if(Math.abs(c.x-b.x)<b.w/2&&Math.abs(c.z-b.z)<b.d/2&&c.y>b.floor&&c.y<b.top){bad++;if(process.env.LK_DBG)console.log(nm,desk,i,c.x.toFixed(2),c.y.toFixed(2),c.z.toFixed(2));}if(i>40){const q=st.ndc(0,L.q,0);qmin=Math.min(qmin,q.y);}const pq=st.pitch();ms=Math.max(ms,Math.abs(pq-pp));pp=pq;}assert.ok(ms<=6,nm+' frame step '+ms.toFixed(2));
  assert.equal(bad,0,nm+' lens inside a box');assert.ok(minY>=.5,nm+' floor '+minY.toFixed(2));assert.ok(qmin>-1,nm+(desk?' desk':' phone')+' chin NDC '+qmin.toFixed(2));}});

/* 44f46e5cf vs now: the same frames, a pure sideways drag (no pitch: index.ts never calls pitchBy then) */
function pair(o,script){const a=rig({...o,core:C}),b=rig({...o,core:C0});for(const s of [a,b])s.settle();let n=0;
 for(let i=0;i<script.n;i++){const f=script.at(i);for(const s of [a,b]){if(f.orbit!==undefined)s.d.orbitBy(f.orbit,f.held);s.p.x+=f.vx/60;s.p.z+=f.vz/60;s.p.vx=f.vx;s.p.vz=f.vz;if(f.face!==undefined)s.p.face=f.face;s.step(1/60,f.bits||0,f.sx||0,f.sy||0);}
  if(f.pitch)a.d.pitchBy(f.pitch);/* only the new director has it; flight must ignore it */
  const A=a.cam,B=b.cam;for(const k of ['x','y','z'])assert.equal(A.position[k],B.position[k],'frame '+i+' position '+k);for(const k of ['x','y','z','w'])assert.equal(A.quaternion[k],B.quaternion[k],'frame '+i+' quat '+k);assert.equal(A.fov,B.fov);assert.equal(a.d.yaw,b.d.yaw);n++;}
 return n;}
const sideways={n:300,at:i=>i<120?{orbit:i%3?.004:-.002,held:true}:i===120?{orbit:0,held:false}:{vx:Math.sin(i/40)*3,vz:Math.cos(i/40)*3,face:Math.atan2(Math.sin(i/40),Math.cos(i/40)),sy:-1,sx:Math.sin(i/30)*.4,orbit:i<200?.003:undefined,held:i<200}};
ok('L8 a pure sideways drag (standing, then walking with the stick + drag) is bit for bit 44f46e5cf, frame by frame: a2 + ctl=a, Behind / Close / Original / Eye, desk + phone',()=>{
 let n=0;for(const ctl of ['a2','a'])for(const view of ['behind','close','classic','eye'])for(const desk of [true,false])n+=pair({ctl,view,desk,ctx:{...flat,walls:C.boxGrid([{x:3,z:-5,w:2,d:2,floor:0,top:6}])}},sideways);console.log('     '+n+' frames identical');});
ok('L9 flight: a pure sideways drag is bit for bit 44f46e5cf, frame by frame (Behind / Eye / Close / Original, desk + phone)',()=>{
 const fly={n:200,at:i=>({bits:1,orbit:i<150?.005:0,held:i<150,vx:4,vz:6})};for(const view of ['behind','eye','close','classic'])for(const desk of [true,false])pair({view,desk,ctx:flat,y:20},fly);});
/* FLIGHT (owner: "also allow panning down when flying to look down too") */
const fly=(o)=>{const st=rig({ctx:flat,y:30,...o});st.step(1/60,1);st.d.setView(o.view||'behind',true);for(let i=0;i<90;i++)st.step(1/60,1);return st;};
const tilt=(st,deg,bits=1)=>{for(let i=0;i<12;i++){st.d.orbitBy(0,true);st.d.pitchBy(deg/12/DEG);st.step(1/60,bits);}st.d.orbitBy(0,false);for(let i=0;i<90;i++)st.step(1/60,bits);};
ok('F1 flight ranges: Behind / Close -70..+35, Eye -80..+60, Original its own pitch -> -80 (map-like) and up to the horizon; the flyer in frame (upper-middle looking down)',()=>{
 assert.deepEqual([...L.fly.behind],[-70,35]);assert.deepEqual([...L.fly.eye],[-80,60]);assert.deepEqual([...L.fly.classic],[-80,0]);
 for(const [view,deg,lo,hi] of [['behind',-200,-70.01,-66],['behind',200,30,35.01],['close',-200,-70.01,-64],['close',200,25,35.01],['eye',-200,-80.01,-79],['eye',200,59,60.01],['classic',-200,-80.01,-75],['classic',200,-1,.01]])for(const desk of [true,false]){
  const st=fly({view,desk});const p0=st.pitch();tilt(st,deg);const p=st.pitch();assert.ok(p>=lo&&p<=hi,view+(desk?' desk ':' phone ')+(deg<0?'down':'up')+': '+p0.toFixed(1)+' -> '+p.toFixed(1));
  if(view!=='eye'){const q=st.ndc(st.p.x,st.p.y+L.q,st.p.z);assert.ok(Math.abs(q.y)<1&&Math.abs(q.x)<1,view+(deg<0?' down':' up')+' flyer in frame '+q.x.toFixed(2)+', '+q.y.toFixed(2));if(deg<0&&view!=='classic')assert.ok(q.y>0,view+' looking down: the flyer above the centre '+q.y.toFixed(2));}}});
ok('F2 the flight path (axes, heading, position over time) is the same with and without a tilt for the same stick + sideways drag (a2 + ctl=a)',()=>{
 for(const ctl of ['a2','a'])for(const view of ['behind','eye','close'])for(const deg of [-60,30]){const A=fly({view,ctl}),B=fly({view,ctl});tilt(A,deg);for(let i=0;i<102;i++)B.step(1/60,1);
  for(let i=0;i<300;i++){const sx=Math.sin(i/40)*.8,sy=-.9;for(const s of [A,B]){if(i<120)s.d.orbitBy(.003,true);else if(i===120)s.d.orbitBy(0,false);const ax=s.ax,ix=sx*ax.c-sy*ax.s,iz=-sx*ax.s-sy*ax.c;s.p.vx=ix*20;s.p.vz=iz*20;s.p.x+=s.p.vx/60;s.p.z+=s.p.vz/60;s.step(1/60,1,sx,sy);}
   assert.ok(Math.abs(A.p.x-B.p.x)<1e-9&&Math.abs(A.p.z-B.p.z)<1e-9,ctl+' '+view+' '+deg+' frame '+i+' path '+(A.p.x-B.p.x));assert.ok(Math.abs(C.angWrap(A.d.yaw-B.d.yaw))<1e-9,'yaw frame '+i);}
  assert.ok(Math.abs(A.d.look.v-Math.max(A.d.look.lo,Math.min(A.d.look.hi,A.d.look.v)))<1e-12&&A.d.look.v!==0,'tilt kept while flying');}});
ok('F3 flight hold: the tilt HOLDS 20 s of cruising + turning, and a boost (speed x3) leaves it exactly as it was',()=>{
 const st=fly({});tilt(st,-50);const v=st.d.look.v;for(let i=0;i<1200;i++){const sp=i>600&&i<700?34:12;st.p.vx=0;st.p.vz=-sp;st.p.z-=sp/60;if(i<300)st.d.orbitBy(.002,true);else if(i===300)st.d.orbitBy(0,false);st.step(1/60,1);}assert.equal(st.d.look.v,v,'held + boost');});
ok('F4 landing while tilted down: eases back (no frame step > 6 deg, lens >= 0.5 m), the foot rules take over; take-off while tilted up carries it',()=>{
 for(const view of ['behind','eye','close'])for(const desk of [true,false]){const st=fly({view,desk,y:3});tilt(st,-60);let pp=st.pitch(),ms=0,minY=99;for(let i=0;i<180;i++){st.p.y=Math.max(0,3-i*.05);st.step(1/60,i<60?1:0);const q=st.pitch();ms=Math.max(ms,Math.abs(q-pp));pp=q;minY=Math.min(minY,st.cam.position.y);}
  assert.ok(ms<=6,view+' landing step '+ms.toFixed(2));assert.ok(minY>=.5);assert.ok(Math.abs(st.d.look.v)<.01,view+' eased back '+st.d.look.v);}
 {const st=rig({ctx:flat}).settle();up(st,60);for(let i=0;i<60;i++)st.step();const v=st.d.look.v;let pp=st.pitch(),ms=0;for(let i=0;i<120;i++){st.p.y=i*.1;st.step(1/60,1);const q=st.pitch();ms=Math.max(ms,Math.abs(q-pp));pp=q;}assert.ok(ms<=6,'take-off step '+ms.toFixed(2));assert.ok(st.d.look.v>0&&st.d.look.v<=v,'carried, clamped to the flight range');}});
ok('F5 a claim in flight (the stadium camera / another owner) snaps it off; a view switch clears it',()=>{const st=fly({});tilt(st,-40);st.d.claim('x');st.step(1/60,1);assert.equal(st.d.look.v,0);st.d.release('x');for(let i=0;i<30;i++)st.step(1/60,1);tilt(st,-40);st.d.setView('eye');assert.equal(st.d.look.v,0);});
ok('L10 a claim (train / lesson / emote / another camera): the tilt is ignored and snaps off; a view switch / teleport clears it',()=>{
 const st=rig({ctx:flat}).settle();up(st,60);for(let i=0;i<30;i++)st.step();assert.ok(st.d.look.v>.5);st.d.claim('x');st.step();assert.equal(st.d.look.v,0,'claim snaps it off');st.d.pitchBy(.5);st.step();assert.equal(st.d.look.t,0);st.d.release('x');for(let i=0;i<30;i++)st.step();
 up(st,60);for(let i=0;i<30;i++)st.step();st.step(1/60,1<<4);assert.equal(st.d.look.v,0,'train bit');for(let i=0;i<30;i++)st.step();
 up(st,60);for(let i=0;i<30;i++)st.step();st.d.setView('eye');assert.equal(st.d.look.v,0,'view switch');
 up(st,60);for(let i=0;i<30;i++)st.step();st.p.x+=50;st.step();assert.equal(st.d.look.v,0,'teleport');
 {const s2=rig({ctx:flat}).settle();up(s2,60);for(let i=0;i<30;i++)s2.step();assert.ok(s2.d.turned,'Reset angle offered');s2.d.resetOrbit();for(let i=0;i<90;i++)s2.step();assert.equal(s2.d.look.v,0,'reset eases it back');}});
ok('L11 the source wiring: index.ts passes pitch to pitchBy; Stage A before the blend, Stage B before the write; WIDE held off while tilted up',()=>{
 const core=fs.readFileSync(path.join(base,'lib/town/camViews/core.ts'),'utf8'),idx=fs.readFileSync(path.join(base,'lib/town/camViews/index.ts'),'utf8');
 assert.ok(/pitch:dy=>d\.pitchBy\(dy\)/.test(idx));assert.ok(/if\(LK\.v>0\)want\*=1-/.test(core));assert.ok(core.indexOf('LOOK-UP stage A')<core.indexOf('const ue=smoother'));assert.ok(core.indexOf('LOOK-UP stage B')<core.indexOf("if(target==='behind'&&flyK>0)flyHorizon("));});

/* THE GLOBE: standing 12 m / 30 m off the sphere (its widest point, r 11.02 m; from the centre: 23 / 41 m), facing it, full drag up */
ok(`G1 the World Globe (${G.x}, ${G.z}; ground ${G.y}, sphere r ${G.r}, top ${G.top} m over the ground): its top in frame after a full upward drag, Behind + Eye, phone 390 x 844 + desktop`,()=>{
 const gy=G.y,cyW=G.y+G.cy,rows=[],seen=[];
 for(const off of [12,30])for(const view of ['behind','eye'])for(const desk of [true,false]){const D=G.r+off,ang=Math.PI*.75/* from the south-east (the plaza side) */,px=G.x+Math.cos(ang)*D,pz=G.z+Math.sin(ang)*D,face=Math.atan2(G.x-px,G.z-pz);
  const st=rig({view,desk,x:px,y:gy,z:pz,face,ctx:{ground:()=>gy,floor:()=>gy}}).settle(90);var seenOnWay=false;for(let i=0;i<120;i++){if(i<30){st.d.orbitBy(0,true);st.d.pitchBy(3/DEG);}else if(i===30)st.d.orbitBy(0,false);st.step();const a=st.ndc(G.x,gy+G.top,G.z);if(a.z<1&&Math.abs(a.y)<=1&&Math.abs(a.x)<=1)seenOnWay=true;}
  // the sphere's silhouette seen from the lens: every front-facing point of the upper half, the apex
  const c=st.cam.position;let maxY=-9,apex=st.ndc(G.x,gy+G.top,G.z);for(let a=0;a<64;a++)for(let b=0;b<=16;b++){const th=a/64*2*Math.PI,ph=b/16*Math.PI/2,n=[Math.cos(ph)*Math.cos(th),Math.sin(ph),Math.cos(ph)*Math.sin(th)],P=[G.x+n[0]*G.r,cyW+n[1]*G.r,G.z+n[2]*G.r];
   if((P[0]-c.x)*n[0]+(P[1]-c.y)*n[1]+(P[2]-c.z)*n[2]>0)continue;const q=st.ndc(...P);if(q.z<1&&Math.abs(q.x)<=1)maxY=Math.max(maxY,q.y);}
  rows.push(`${off} m ${view} ${desk?'desk':'phone'}: pitch ${st.pitch().toFixed(1)}, silhouette top NDC ${maxY.toFixed(2)}`);
  if(view==='eye'&&off===30)/* Eye level's +75 looks PAST a globe 41 m away (its top is ~38 deg up): the top must be in frame on the way up */{assert.ok(maxY<=1,rows.at(-1));seen[desk?1:0]=seenOnWay;}else assert.ok(maxY<=1&&apex.y<=1&&maxY>-1,rows.at(-1));if(view==='behind'){const q=st.ndc(px,gy+L.q,pz);assert.ok(q.y>-1&&q.y<-.3,'player in the lower third '+q.y.toFixed(2));}}
 assert.ok(seen[0]&&seen[1],'Eye 30 m: the top seen on the way up '+seen);console.log('     '+rows.join('\n     ')+'\n     Eye 30 m: the top in frame on the way up (desk, phone): '+seen);});

console.log(failed?failed+' FAILED':'look-up: all ok');process.exit(failed?1:0);
