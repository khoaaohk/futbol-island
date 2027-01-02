#!/usr/bin/env node
// boost2 (BOOST-2, Dec 19 2026; owner: "when using boost it changes the camera angle ... it swings sideways and then returns", phone + desktop,
// flying; the body spin itself is intended). CAUSE: index.ts read the speed from window.__fi2.velocity, which only dev hosts expose: on
// futbolisland.app the director had 0 m/s, so a 30 fps dash frame (4.3 m > LEGAL.jump 4) was a teleport and the view took the spinning
// body's yaw (jetTwist) for 0.3 s. Pins: the spin = live; the speed reaches the camera on every host (B7 reproduces both); the dash goes
// along the view's heading in Behind you / Eye level and the body under the spin eases onto it.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript'),T=req('three');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+String(e&&e.message||e).split('\n').slice(0,6).join('\n  '));}};
const ctxV=vm.createContext({console,Math,Set,Map,Float64Array,Float32Array,URLSearchParams,location:{search:''}});
function load(f){const code=ts.transpileModule(fs.readFileSync(path.join(base,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,mod={exports:{}};
 vm.runInContext('(function(exports,module,require){'+code+'\n})',ctxV)(mod.exports,mod,id=>{if(id==='three')return T;if(id==='./oneArm')return load('lib/town/camViews/oneArm.ts');if(id==='./cliffClear')return load('lib/town/camViews/cliffClear.ts');/* Dec 22 2026: core.ts's one import (the single arm) */throw new Error('no import '+id);});return mod.exports;}
const rd=f=>fs.readFileSync(path.join(base,f),'utf8'),DEG=180/Math.PI,W=a=>Math.atan2(Math.sin(a),Math.cos(a));
const J=load('lib/town/frame/jetTwist.ts'),C=load('lib/town/camViews/core.ts');
// the body's heading = its local forward (+z) projected on the ground
const heading=o=>{const v=new T.Vector3(0,0,1).applyQuaternion(o.quaternion);return Math.atan2(v.x,v.z);};
function twist(pack,phase,yaw){const player={root:new T.Object3D()},vehicle={root:new T.Object3D()},st={phase,age:0},R=[];
 const fr={reduced:false,jetActions:{state:st},customizationRef:{current:{jetpack:pack}},player,vehicle};const dur=phase==='dash'?.45:1.05;
 for(let t=0;t<=dur+1e-9;t+=1/30){player.root.rotation.set(0,yaw,0);vehicle.root.rotation.set(0,yaw,0);st.age=t;J.applyJetTwist(fr);R.push([heading(player.root),heading(vehicle.root)]);}return R;}
ok('B1 the dash spin is the intended animation (owner Dec 19: "it spins the body which is correct"): classic 360 / helicopter 720 deg round the vertical, as on live',()=>{
 const src=rd('lib/town/frame/jetTwist.ts'),live=require('node:child_process').execSync('git show 44f46e5cf:lib/town/frame/jetTwist.ts',{cwd:base}).toString();assert.equal(src,live,'jetTwist.ts = live bit for bit');
 for(const [pack,turns] of [['classic',1],['helicopter',2]]){const R=twist(pack,'dash',0);let t=0;for(let i=1;i<R.length;i++)t+=W(R[i][0]-R[i-1][0]);assert.ok(Math.abs(Math.abs(t)*DEG-360*turns)<3,pack+' '+(t*DEG).toFixed(0));}});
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
ok('B5 Town: the dash starts along CX.b (else the body yaw), the burst too, and turns with it; index.ts writes cx.b each frame',()=>{
 const town=rd('components/Town.tsx'),idx=rd('lib/town/camViews/index.ts');
 assert.ok(/if\(bp\.fire\)\{const dy=\(CX as \{b\?:number\}\)\.b\?\?player\.root\.rotation\.y;[^}]*jetActions\.start\(0,flight\.height,dy,null\);sonicBurst\.trigger\(location\.x,flight\.height,location\.z,dy,/.test(town));
 assert.ok(/if\(jetActions\.state\.phase==='dash'\)\{const b=\(CX as \{b\?:number\}\)\.b;if\(b!==undefined\)jetActions\.state\.yaw=b;\}/.test(town));
 assert.ok(/cx\.y=d\.faceNow\(\);\/\* REL-7 \(h\) \*\/cx\.b=d\.dashHeading\(\);/.test(idx));
 assert.ok(/turnSmoothing:[^,]*Number\.isNaN\(dashFace\)\?undefined:60/.test(town));assert.ok(/\.y\?\?\(Number\.isNaN\(dashFace\)\?arrivalFacing:dashFace\)/.test(town));});
// Town's dash facing (copied from the source and run): the body as player.ts draws it at 30 fps: a dash frame moves 4.3 m > 3 m = a
// 'discontinuity' (yaw = facing), other frames ease at turnSmoothing; after the tail the usual 10 /s toward the travel (= the view, a2)
const SRC=rd('components/Town.tsx'),m=SRC.match(/\{const d=active\?dt:0,b=rideRef\.current==='jetpack'\?\(CX as \{b\?:number\}\)\.b:undefined,dash=[\s\S]*?else dashFace=NaN;\}/);
function body(off,rate,fps=30){/* off: body - view at the tap (deg); rate: view turn deg/s (stick held sideways) */const dt=1/fps;let view=0,yaw=off/DEG,st={dashFace:NaN,dashTail:0},max=0,phase='idle',age=0;
 const step=new Function('S','active','dt','rideRef','CX','jetActions','player','with(S){'+m[0].replace(/ as \{b\?:number\}/g,'')+'}');
 for(let i=0;i<fps*2;i++){if(i===3){phase='dash';age=0;}else if(phase==='dash'&&(age+=dt)>=.45)phase='idle';view+=rate/DEG*dt;
  const root={rotation:{y:yaw}};step(st,true,dt,{current:'jetpack'},{b:view},{state:{phase}},{root});const disc=phase==='dash';
  const face=Number.isNaN(st.dashFace)?undefined:st.dashFace,tg=face??view,k=Number.isNaN(st.dashFace)?10:60;const prev=yaw;
  yaw=disc?tg:yaw+W(tg-yaw)*(1-Math.exp(-dt*k));if(i>=3)max=Math.max(max,Math.abs(W(yaw-prev))*DEG);}return {max,end:Math.abs(W(yaw-view))*DEG};}
ok('B6 the body after a hover drag (15 deg off the view) lines up with no frame over 2 deg (30 + 60 fps); held stick turning 114 deg/s: no catch-up step over 6 deg',()=>{
 assert.ok(m,'Town dash facing block');for(const fps of [30,60]){const r=body(15,0,fps);assert.ok(r.max<=2,fps+' fps drag '+r.max.toFixed(2));assert.ok(r.end<1,'lined up '+r.end.toFixed(2));
  const t=body(13,114,fps);assert.ok(t.max<=6,fps+' fps turning '+t.max.toFixed(2));}
 const z=body(0,0);assert.ok(z.max<1e-9,'no offset, no turn');console.log('     B6 max body step deg: drag 30fps '+body(15,0).max.toFixed(2)+' 60fps '+body(15,0,60).max.toFixed(2)+'; turning 30fps '+body(13,114).max.toFixed(2)+' 60fps '+body(13,114,60).max.toFixed(2));});
// THE CAUSE (owner: "when using boost it changes the camera angle ... it swings sideways and then returns"): the director's arrival rule
// (core.ts: a move > LEGAL.jump 4 m + speed x dt x 1.5 = a teleport -> 0.3 s of headingInit(face)) with the speed index.ts read from
// window.__fi2.velocity, which only dev hosts have: on futbolisland.app it was 0, a 30 fps dash frame moves 4.3 m, the face is the
// SPINNING body (jetTwist) -> the view swung with the spin and came back. Every harness runs on 127.0.0.1, where velocity exists.
function dashCam(vel,fps=30,view='behind'){const cam=new T.PerspectiveCamera(40,390/844,1,500),d=C.createDirector(()=>undefined,{fast:true,ctl:'a2'}),dt=1/fps;const p={x:0,y:28,z:0};let first=true;const tgt=new T.Vector3();
 const step=(face,vx,vz,jv)=>{d.pre(cam);tgt.set(p.x+18,p.y+23,p.z+30);if(first){cam.position.copy(tgt);first=false;}else cam.position.lerp(tgt,1-Math.exp(-4*dt));cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);
  d.post(cam,{dt,px:p.x,py:p.y,pz:p.z,face,vx,vz,jv,bits:1,reduced:false,phone:true,lowFar:160,alt:28});d.end(cam);d.stickInput(0,0);};
 for(let i=0;i<60;i++)step(0,0,0);d.setView(view,true);for(let i=0;i<60;i++)step(0,0,0);const h0=d.yaw;let dev=0;
 for(let t=0;t<2;t+=dt){const dash=t<.45,u=Math.min(1,t/.45),spin=dash?2*Math.PI*u*u*(3-2*u):0;if(dash)p.z+=128*dt;step(spin,0,0,dash&&vel?128:0);dev=Math.max(dev,Math.abs(W(d.yaw-h0))*DEG);}return dev;}
ok('B7 a 30 fps dash with the body spinning: the view yaw stays put when the teleport test gets the speed (vx/vz 0 as production) (<= 2 deg); without it (the live production frame) it swings',()=>{
 for(const v of ['behind','eye']){const good=dashCam(true,30,v),bad=dashCam(false,30,v);console.log('     B7 '+v+' view-yaw peak: speed given '+good.toFixed(2)+' deg, speed 0 (live prod) '+bad.toFixed(1)+' deg');assert.ok(good<=2,v+' '+good);assert.ok(bad>20,'the fault reproduces '+bad);}});
ok('B8 the teleport test gets Town\'s speed on every host (CX.v -> fr.jv); the speed-driven view terms keep production\'s input (__fi2.velocity, 0 there)',()=>{
 const town=rd('components/Town.tsx'),idx=rd('lib/town/camViews/index.ts');assert.ok(/CX\.r=rooftop;(?:Object\.assign\(rooftop,[^\n]*?\);)?CX\.v=velocity;/.test(town));assert.ok(/fr\.vx=F\.velocity\?\.x\?\?0;fr\.vz=F\.velocity\?\.z\?\?0;\{const v=cx\?\.v;fr\.jv=v\?Math\.hypot\(v\.x,v\.z\):0;\}/.test(idx));assert.ok(/LEGAL\.jump\+Math\.max\(Math\.hypot\(f\.vx,f\.vz\),f\.jv\?\?0\)/.test(rd('lib/town/camViews/core.ts')));
 assert.ok(/debugMove\?\{location,velocity,rooftop\}:\{\}/.test(town),'velocity on __fi2 stays dev-only');});
ok('B9 REL-11: a jetpack dash keeps Town\'s follow offset rigid (index.ts rigidDash before Town\'s ease + again before the director reads it, every view) through the dash, its last step (the frame the phase ends) and the coast after it, until the flyer is back to its pre-dash speed; then Town\'s own ease',()=>{
 const idx=rd('lib/town/camViews/index.ts');assert.ok(/d\.pre\(cam\);if\(pl\)rigidDash\(cam,pl\.root\.position,\(F as [^)]*\)\.jetActions\?\.state\?\.phase==='dash'\);return;/.test(idx));
 assert.ok(/if\(RD\.on\)cam\.position\.set\(P\.x\+RD\.x,P\.y\+RD\.y,P\.z\+RD\.z\);[^\n]*\n(?:  fr\.land=[^\n]*\n)?  d\.post\(cam,fr\);/.test(idx),'post stage: exact');
 const m=idx.match(/ const RD=\{[^\n]*\n function rigidDash[^]*?RD\.pz=P\.z;\}/);assert.ok(m,'rigidDash source');const clock={t:0},[rig,RD]=new Function('performance',m[0].replace(/:Cam|:V3|:boolean/g,'').replace('const now=frameT,','const now=performance.now(),'/* the frame's time (Town hands it over): the test's clock */)+';return [rigidDash,RD];')({now:()=>clock.t});
 for(const [s0,label] of [[0,'standing'],[1,'cruising 30 m/s']]){RD.on=false;RD.px=NaN;
  const cam={position:{x:0,y:10,z:20,set(x,y,z){this.x=x;this.y=y;this.z=z;}}},P={x:0,y:5,z:0},k=1-Math.exp(-14/30);
  const frame=(dash,move)=>{clock.t+=1000/30;P.z-=move;rig(cam,P,dash);cam.position.z+=(P.z+15-cam.position.z)*k;/* Town's ease */if(RD.on)cam.position.set(P.x+RD.x,P.y+RD.y,P.z+RD.z);/* post */};
  for(let i=0;i<8;i++)frame(false,s0);const o0=cam.position.z-P.z;
  for(let i=1;i<=14;i++){frame(i<14,4.3);assert.ok(Math.abs(cam.position.z-P.z-o0)<1e-9,label+' dash frame '+i+' offset '+(cam.position.z-P.z));}
  let sp=4;while(sp>s0+.12){frame(false,sp);assert.ok(Math.abs(cam.position.z-P.z-o0)<1e-9,label+' coast '+sp.toFixed(2));sp=Math.max(s0,sp*.75);}
  for(let i=0;i<3;i++)frame(false,s0);assert.equal(RD.on,false,label+': released');assert.ok(Math.abs(cam.position.z-P.z-o0)<.3,label+': Town takes over within 0.3 m');}});
if(failed){console.log(failed+' FAILED');process.exit(1);}console.log('boost2: all pass');
