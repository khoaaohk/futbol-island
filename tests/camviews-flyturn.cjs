#!/usr/bin/env node
// camviews-flyturn (FLY-TURN, Dec 18 2026; owner on live: "when using the left keyboard key, it goes sideways, doesn't turn" while flying;
// his rule: "when turning the camera should go with it for the behind and first person view"). Flight in Behind you + Eye level is
// turn-with-view in every scheme (core.ts FLY_TURN). Rig = the jetpack as Town flies it: raw keys / stick (no walk shaping), move =
// R(axes) x stick, Town's stepPlayer velocity blend (TRAVEL_MODES.jetpack: 34 m/s, acceleration 5, braking 8), the axes read one
// frame late (+ index.ts freshAx on a key / pointer change), flight bit set. Checks per scheme (a = default, a2, c; b too), view (behind,
// eye), window (desktop 1.6, portrait 560 x 950 = 0.59, phone 0.46): Left 3 s (after Up 2 s), Left alone, Up+Left, stick circles, Down:
// after the first 0.3 s of a steer the travel is within 10 deg of the view; the view turns with the flyer (ratio >= 0.9); sideways
// travel relative to the view <= 0.5 m per second on average (drift; the peak, a frame's yaw step at 34 m/s, is reported). FLYTURN_TABLE=1 prints before (feel-1 ec6cdaf96) -> after.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript'),T=req('three');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+String(e&&e.message||e).split('\n').slice(0,8).join('\n  '));}};
const ctxV=vm.createContext({console,Math,Set,Map,Float64Array,Float32Array,URLSearchParams,location:{search:''}});
function load(f,ref){const src=ref?require('node:child_process').execSync('git show '+ref+':'+f,{cwd:base}).toString():fs.readFileSync(path.join(base,f),'utf8');
 const code=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,mod={exports:{}};
 vm.runInContext('(function(exports,module,require){'+code+'\n})',ctxV)(mod.exports,mod,id=>{if(id==='./oneArm')return load('lib/town/camViews/oneArm.ts');if(id==='./cliffClear')return load('lib/town/camViews/cliffClear.ts');/* Dec 22 2026: core.ts's one import (the single arm, no imports of its own) */throw new Error('no import '+id);});return mod.exports;}
const C=load('lib/town/camViews/core.ts'),C0=load('lib/town/camViews/core.ts','ec6cdaf96');
const JET={maxSpeed:34,acceleration:5,braking:8},DEG=180/Math.PI,W=a=>Math.atan2(Math.sin(a),Math.cos(a));
const WIN={desk:{aspect:1.6,phone:false},portrait:{aspect:560/950,phone:false},phone:{aspect:390/844,phone:true}};
function rig(scheme,o={}){const win=WIN[o.win||'desk'],cam=new T.PerspectiveCamera(40,win.aspect,1,500),D=o.core||C;
 const d=D.createDirector(()=>undefined,scheme==='a'?{fast:true}:{fast:true,ctl:scheme});
 const p={x:0,y:28,z:0,vx:0,vz:0,face:0};let ax={c:D.AX0.c,s:D.AX0.s},first=true,lastIn='';const tgt=new T.Vector3();
 const st={t:0,cam,d,p,rows:[]};
 function town(sx,sy,dt){const ix=sx*ax.c+sy*ax.s,iz=-sx*ax.s+sy*ax.c,len=Math.hypot(ix,iz);/* Town.tsx flight: stepPlayer(..,'jetpack') */
  const bl=1-Math.exp(-dt*(len?JET.acceleration:JET.braking)),k=1/Math.max(1,len);p.vx+=((len?ix*k*JET.maxSpeed:0)-p.vx)*bl;p.vz+=((len?iz*k*JET.maxSpeed:0)-p.vz)*bl;
  p.x+=p.vx*dt;p.z+=p.vz*dt;const sp=Math.hypot(p.vx,p.vz);if(sp>.5)p.face=Math.atan2(p.vx,p.vz);/* the flyer faces its travel (flightMotion) */}
 st.step=(sx,sy,dt=1/60)=>{const key=sx+','+sy;if(key!==lastIn){lastIn=key;const a=d.axesNow&&d.axesNow(sx,sy);if(a)ax={c:a.c,s:a.s};}/* index.ts freshAx on the key / pointer event */
  town(sx,sy,dt);d.pre(cam);tgt.set(p.x+18,p.y+23,p.z+30);if(first){cam.position.copy(tgt);first=false;}else cam.position.lerp(tgt,1-Math.exp(-dt*4));
  cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);d.post(cam,{dt,px:p.x,py:p.y,pz:p.z,face:p.face,vx:p.vx,vz:p.vz,bits:1,reduced:false,phone:win.phone,lowFar:160,alt:28});d.end(cam);
  const a=d.stickInput(sx,sy);ax={c:a.c,s:a.s};st.t+=dt;st.rows.push([st.t,p.x,p.z,p.vx,p.vz,d.yaw,p.face]);return st;};
 st.settle=(n=60)=>{st.step(0,0);d.setView(o.view||'behind',true);for(let i=0;i<n;i++)st.step(0,0);return st;};
 return st;}
/* metrics over rows from t0 (+skip) to t1: travel vs view (deg), sideways m/s relative to the view, view turn / flyer turn */
function seg(st,t0,t1,skip=.3){const R=st.rows.filter(r=>r[0]>t0&&r[0]<=t1);let off=0,side=0,sum=0,n=0,vt=0,ft=0;
 for(let i=1;i<R.length;i++){const r=R[i],q=R[i-1];vt+=W(r[5]-q[5]);ft+=W(r[6]-q[6]);const sp=Math.hypot(r[3],r[4]);if(r[0]-t0<skip||sp<1)continue;
  off=Math.max(off,Math.abs(W(Math.atan2(r[3],r[4])-r[5]))*DEG);{const sd=Math.abs(r[3]*Math.cos(r[5])-r[4]*Math.sin(r[5]));side=Math.max(side,sd);sum+=sd;}n++;}
 return {off:+off.toFixed(1),side:n?+(sum/n).toFixed(2):0,sidePk:+side.toFixed(2),viewTurn:+(vt*DEG).toFixed(0),flyTurn:+(ft*DEG).toFixed(0),ratio:Math.abs(ft)>5/DEG?+(vt/ft).toFixed(2):1,n};}
const L=[-1,0],U=[0,-1],UL=[-Math.SQRT1_2,-Math.SQRT1_2],N=[0,0],R=[1,0];
const CASES={
 'Up2-Left3':[[U,2],[L,3,'steer'],[N,.6]],
 'Left3 alone':[[L,3,'steer'],[N,.6]],
 'Up+Left 3':[[U,1.5],[UL,3,'steer'],[N,.6]],
 'Right3':[[U,1.5],[R,3,'steer'],[N,.6]],
 'circle':[[U,1],['circle',6,'steer'],[N,.6]],
};
function runCase(scheme,view,win,name,core){const st=rig(scheme,{view,win,core}).settle();const out={};let t=st.t;
 for(const [inp,dur,tag] of CASES[name]){const t0=st.t,n=Math.round(dur*60);for(let i=0;i<n;i++){let s=inp;if(inp==='circle'){const a=i/60*2*Math.PI/3;s=[Math.sin(a),-Math.cos(a)];if(Math.abs(W(a))>2.09)s=[Math.sign(Math.sin(a))||1,-.2];/* a thumb circling the top + sides (behind = the turn-round, a separate check) */}st.step(s[0],s[1]);}
  if(tag)out[tag]=seg(st,t0,st.t);}void t;return out;}
const VIEWS=['behind','eye'],WINS=['desk','portrait','phone'],SCH=['a','a2','c','b'];
ok('T1 Behind + Eye, flight, every window + scheme: after 0.3 s of a steer the travel stays within 10 deg of the view, sideways <= 0.5 m/s, the view turns with the flyer (>= 0.9)',()=>{
 const bad=[];for(const sc of SCH)for(const v of VIEWS)for(const w of WINS)for(const c of Object.keys(CASES)){const m=runCase(sc,v,w,c).steer;
  if(m.off>10||m.side>.5||m.ratio<.9||m.n<10)bad.push(`${sc} ${v} ${w} ${c}: off ${m.off} side ${m.side} ratio ${m.ratio} view ${m.viewTurn} fly ${m.flyTurn}`);}
 assert.ok(!bad.length,bad.slice(0,8).join('\n'));});
ok('T2 Left really turns: Left 3 s at cruise turns the flyer AND the view >= 300 deg (the view never more than 3 deg + 1 frame off the flyer)',()=>{
 for(const sc of ['a','a2'])for(const v of VIEWS)for(const w of WINS){const st=rig(sc,{view:v,win:w}).settle();for(let i=0;i<120;i++)st.step(0,-1);const t0=st.t;let lag=0;
  for(let i=0;i<180;i++){st.step(-1,0);const r=st.rows.at(-1);if(st.t-t0>.3)lag=Math.max(lag,Math.abs(W(r[6]-r[5]))*DEG);}const m=seg(st,t0,st.t);
  assert.ok(m.viewTurn>=300&&m.flyTurn>=300,`${sc} ${v} ${w}: view ${m.viewTurn} fly ${m.flyTurn}`);assert.ok(lag<=3+2.2*DEG/60*2,`${sc} ${v} ${w}: flyer vs view ${lag.toFixed(1)} deg`);}});
ok('T3 Down = the turn-round with the camera: the view comes 180 deg round and, 0.3 s after it lands, the flyer travels along it (<= 10 deg)',()=>{
 for(const sc of ['a','a2','c'])for(const v of VIEWS)for(const w of WINS){const st=rig(sc,{view:v,win:w}).settle();for(let i=0;i<90;i++)st.step(0,-1);const y0=st.d.yaw;let tl=NaN;
  for(let i=0;i<150;i++){st.step(0,1);if(tl!==tl&&Math.abs(W(st.d.yaw-y0-Math.PI))<3/DEG)tl=st.t;}assert.ok(tl===tl,`${sc} ${v} ${w}: never turned round`);
  for(let i=0;i<60;i++)st.step(0,-1);const m=seg(st,tl,st.t,.3);assert.ok(m.off<=10,`${sc} ${v} ${w}: travel ${m.off} deg off the view after the turn-round`);}});
ok('T4 Up = straight along the view (no yaw), and a key tap nudges (< 12 deg)',()=>{
 for(const sc of ['a','a2'])for(const v of VIEWS){const st=rig(sc,{view:v}).settle();const y0=st.d.yaw;for(let i=0;i<180;i++)st.step(0,-1);assert.ok(Math.abs(W(st.d.yaw-y0))<1e-9);
  assert.ok(Math.abs(W(Math.atan2(st.p.vx,st.p.vz)-y0))<1e-6);for(let i=0;i<7;i++)st.step(-1,-1);for(let i=0;i<60;i++)st.step(0,-1);const dy=Math.abs(W(st.d.yaw-y0))*DEG;assert.ok(dy>1&&dy<12,`${sc} ${v}: tap ${dy.toFixed(1)}`);}});
ok('T5 Close + Original unchanged in flight (identical to feel-1 ec6cdaf96), and walking (bits 0) untouched (camviews-feel F1 covers bit for bit)',()=>{
 for(const v of ['close','classic'])for(const w of WINS){const A=rig('a',{view:v,win:w}).settle(),B=rig('a',{view:v,win:w,core:C0}).settle();
  for(let i=0;i<400;i++){const a=i/60*2;const s=[Math.sin(a),-Math.cos(a)];A.step(s[0],s[1]);B.step(s[0],s[1]);const x=A.cam.position,y=B.cam.position;assert.ok(x.x===y.x&&x.y===y.y&&x.z===y.z,`${v} ${w} frame ${i}`);}}});
if(process.env.FLYTURN_TABLE){console.log('\nscheme view window case | BEFORE (ec6cdaf96) off/side/ratio view/fly | AFTER');
 for(const sc of ['a','a2','c'])for(const v of VIEWS)for(const w of WINS)for(const c of Object.keys(CASES)){const b=runCase(sc,v,w,c,C0).steer,a=runCase(sc,v,w,c).steer;
  console.log(`${sc} ${v} ${w} ${c} | ${b.off}/${b.side}(${b.sidePk})/${b.ratio} ${b.viewTurn}/${b.flyTurn} | ${a.off}/${a.side}(${a.sidePk})/${a.ratio} ${a.viewTurn}/${a.flyTurn}`);}}
console.log(failed?`${failed} FAILED`:'all ok');process.exit(failed?1:0);
