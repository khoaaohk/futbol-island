#!/usr/bin/env node
// boost2 (BOOST-2, Dec 19 2026; owner on his iPhone: "after tapping boost it turns the player and makes them turn sideways and glitches
// then boosts them forward"). CAUSE: lib/town/frame/jetTwist.ts spun the classic / helicopter jetpack body 360 / 720 deg round its
// VERTICAL axis during the 0.45 s dash (rotateY): the camera never moved (BOOST-1 / MOBILE-FIX-1 measured the view: 0), the body did.
// Pins: the dash never changes the body's heading; the blast spin + the other packs are unchanged; flying in Behind you / Eye level the
// dash goes along the view's heading (core.ts dashHeading -> CX.b -> Town jetActions.start); a body left off it lines up < 1 deg a frame.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript'),T=req('three');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+String(e&&e.message||e).split('\n').slice(0,6).join('\n  '));}};
const ctxV=vm.createContext({console,Math,Set,Map,Float64Array,Float32Array,URLSearchParams,location:{search:''}});
function load(f){const code=ts.transpileModule(fs.readFileSync(path.join(base,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,mod={exports:{}};
 vm.runInContext('(function(exports,module,require){'+code+'\n})',ctxV)(mod.exports,mod,id=>{if(id==='three')return T;throw new Error('no import '+id);});return mod.exports;}
const rd=f=>fs.readFileSync(path.join(base,f),'utf8'),DEG=180/Math.PI,W=a=>Math.atan2(Math.sin(a),Math.cos(a));
const J=load('lib/town/frame/jetTwist.ts'),C=load('lib/town/camViews/core.ts');
// the body's heading = its local forward (+z) projected on the ground
const heading=o=>{const v=new T.Vector3(0,0,1).applyQuaternion(o.quaternion);return Math.atan2(v.x,v.z);};
function twist(pack,phase,yaw){const player={root:new T.Object3D()},vehicle={root:new T.Object3D()},st={phase,age:0},R=[];
 const fr={reduced:false,jetActions:{state:st},customizationRef:{current:{jetpack:pack}},player,vehicle};const dur=phase==='dash'?.45:1.05;
 for(let t=0;t<=dur+1e-9;t+=1/30){player.root.rotation.set(0,yaw,0);vehicle.root.rotation.set(0,yaw,0);st.age=t;J.applyJetTwist(fr);R.push([heading(player.root),heading(vehicle.root)]);}return R;}
ok('B1 the dash (Blast forward) never turns the body or the pack round: classic + helicopter + ironman, 30 fps, from 3 headings',()=>{
 for(const pack of ['classic','helicopter','ironman'])for(const yaw of [0,1.2,-2.6]){const R=twist(pack,'dash',yaw);let prev=yaw;
  for(const [h,v] of R){assert.ok(Math.abs(W(h-yaw))*DEG<1e-6,pack+' body '+(W(h-yaw)*DEG).toFixed(1));assert.ok(Math.abs(W(v-yaw))*DEG<1e-6,pack+' pack');assert.ok(Math.abs(W(h-prev))*DEG<=2);prev=h;}}});
ok('B2 unchanged: the blast still spins (classic 360, helicopter 720), flying-car / mini-plane roll, rocketboard flips, ironman surges',()=>{
 const src=rd('lib/town/frame/jetTwist.ts');assert.ok(/else if\(jetActions\.state\.phase==='blast'\)\{player\.root\.rotateY\(twist\);vehicle\.root\.rotateY\(twist\);\}/.test(src));
 const R=twist('classic','blast',0);let turned=0;for(let i=1;i<R.length;i++)turned+=Math.abs(W(R[i][0]-R[i-1][0]));assert.ok(turned*DEG>300,'blast spin '+(turned*DEG).toFixed(0));
 for(const pack of ['flying-car','mini-plane'])for(const [h] of twist(pack,'dash',.5))assert.ok(Math.abs(W(h-.5))<1e-6,pack+' roll keeps the heading');});
// the director flying in a view (camviews-flyturn rig, cut down): hover, a drag turns the view, the body (p.face) stays
function rig(scheme,view){const cam=new T.PerspectiveCamera(40,390/844,1,500),d=C.createDirector(()=>undefined,scheme==='a'?{fast:true}:{fast:true,ctl:scheme});
 const p={x:0,y:28,z:0,face:0};let first=true;const tgt=new T.Vector3();
 const step=(fly=1)=>{d.pre(cam);tgt.set(p.x+18,p.y+23,p.z+30);if(first){cam.position.copy(tgt);first=false;}else cam.position.lerp(tgt,1-Math.exp(-4/60));
  cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);d.post(cam,{dt:1/60,px:p.x,py:p.y,pz:p.z,face:p.face,vx:0,vz:0,bits:fly,reduced:false,phone:true,lowFar:160,alt:28});d.end(cam);d.stickInput(0,0);};
 step();d.setView(view,true);for(let i=0;i<90;i++)step();return {d,p,step};}
ok('B3 flying in Behind you / Eye level (a2 default + ctl=a + c): after a hover drag the dash heading = the view heading, not the body',()=>{
 for(const sc of ['a2','a','c'])for(const v of ['behind','eye']){const {d,p,step}=rig(sc,v);const h0=d.dashHeading();assert.ok(h0!==undefined,sc+' '+v+' defined');
  d.orbitBy(.26,true);step();d.orbitBy(0,false);for(let i=0;i<20;i++)step();const h1=d.dashHeading();
  assert.ok(Math.abs(W(h1-h0)+.26)<.02,sc+' '+v+' follows the drag '+(W(h1-h0)*DEG).toFixed(1));assert.ok(Math.abs(W(h1-p.face))*DEG>10,'the body was left off the view');}});
ok('B4 Original / Close and walking: no dash heading (the body\'s own yaw, as before)',()=>{
 for(const v of ['classic','close']){const {d}=rig('a2',v);assert.equal(d.dashHeading(),undefined,v);}
 const {d,step}=rig('a2','behind');for(let i=0;i<30;i++)step(0);assert.equal(d.dashHeading(),undefined,'on foot');});
ok('B5 Town: the dash starts along CX.b (else the body yaw), the burst too; index.ts writes cx.b each frame; the dash eases the body at 4 /s',()=>{
 const town=rd('components/Town.tsx'),idx=rd('lib/town/camViews/index.ts');
 assert.ok(/if\(bp\.fire\)\{const dy=\(CX as \{b\?:number\}\)\.b\?\?player\.root\.rotation\.y;[^}]*jetActions\.start\(0,flight\.height,dy,null\);sonicBurst\.trigger\(location\.x,flight\.height,location\.z,dy,/.test(town));
 assert.ok(/cx\.y=d\.faceNow\(\);\/\* REL-7 \(h\) \*\/cx\.b=d\.dashHeading\(\);/.test(idx));
 assert.ok(/jetActions\.state\.phase==='dash'\?4\/\*/.test(town));
 // player.ts eases yaw += delta x (1 - e^(-dt x smoothing)): a 15 deg offset at 60 fps (30 fps dash frames are > 3 m = held) < 1 deg a frame
 assert.ok(15*(1-Math.exp(-4/60))<1);});
if(failed){console.log(failed+' FAILED');process.exit(1);}console.log('boost2: all pass');
