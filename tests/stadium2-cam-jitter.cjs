#!/usr/bin/env node
// stadium2-cam-jitter (Y4, Dec 15 2026; owner, iPhone: "when walking the view from the back is jittery"): the corridor / passage camera
// (lib/town/stadium2/interiorView.ts) through the REAL chain (Town's follow ease from camera.position, then installInteriorView().apply)
// with a walker whose heading wobbles like a thumb (+-14 deg at 1.7 Hz + tremor). The spring used to step once per frame with the frame's
// dt, so its trail behind the walker was v x (2/SPRING - dt) and an uneven frame (a phone's 50 / 17 ms frame among the 30-fps cap's 33 ms)
// moved the camera toward / away from the walker for a frame (~10 cm on a walk, the view ~20 px). Checks, per gate (Main, A, B, C, D), out
// (the owner's case: toward the EXIT), walk 3.5 m/s and sprint 7.5 m/s, phone portrait (walking IN passes the lintels' ceiling clamps:
// deliberate camera moves, not measured here):
//  1. the same walk drawn with an uneven phone frame pattern vs a fine 240 Hz clock: once the view has held (weight 1 for 1.2 s), the camera
//     is where the fine clock has it (<= 10 mm) and looks the same way (<= 0.6 px);
//  2. at 1/30 s frames (the tests' and the cap's step) the drawn camera IS the spring's state (nothing added: every 30-fps framing as before);
//  3. no camera-end flip with a wobbling heading on a straight walk; the steady camera's 2nd difference (60 Hz) ~ 0.
// Run: node tests/stadium2-cam-jitter.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');const base=path.resolve(__dirname,'..');
const ts=require('typescript'),T=require('three');const cache=new Map();let LAND=null;
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,require:id=>id==='three'?T:id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(id)});return m.exports;}
LAND=load(path.join(base,'lib/town/stadium2Land.ts'));
const L=load(path.join(base,'lib/town/stadium2/layout.ts')),IV=load(process.env.IV?path.resolve(process.env.IV):path.join(base,'lib/town/stadium2/interiorView.ts'))/* IV=<old copy>: the before numbers */,B=L.s2Params().baseY,D=57.29578;
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const ang=a=>Math.atan2(Math.sin(a),Math.cos(a));
/** the walk: 1 s standing at the start, then straight at v (o0 -> o1 along the gate's axis); heading wobbles (the rig's facing) */
function walker(g,o0,o1,v){const T1=Math.abs(o1-o0)/v+1.6,s=Math.sign(o1-o0);let seed=3;const rn=[];for(let i=0;i<4000;i++){seed=(seed*16807)%2147483647;rn.push(seed/2147483647-.5);}
 return {T1,at:t=>{const o=o0+s*Math.min(Math.abs(o1-o0),Math.max(0,t-1)*v);return {x:g.x+g.outX*o,z:g.z+g.outZ*o,o};},face:t=>Math.atan2(g.outX*s,g.outZ*s)+(14*Math.sin(t*2*Math.PI*1.7)+5*rn[Math.floor(t*60)%4000])/D};}
function run(g,W,times){const cam=new T.PerspectiveCamera(40,390/844,1,500),view=IV.installInteriorView(),ofs=[16,23,33],tgt=new T.Vector3(),root={rotation:{y:0}},out=new Map();let first=true,last=0;
 for(const t of times){const dt=t-last;last=t;const p=W.at(t);root.rotation.y=W.face(t);tgt.set(p.x+ofs[0],B+ofs[1],p.z+ofs[2]);if(first){cam.position.copy(tgt);first=false;}else cam.position.lerp(tgt,1-Math.exp(-dt*4));
  cam.lookAt(cam.position.x-ofs[0],cam.position.y-ofs[1],cam.position.z-ofs[2]);view.apply(cam,dt,p,B,root,false,{seated:false},{current:null},{joined:false},{active:false},false);
  const q=cam.quaternion,st=view.view.state;out.set(Math.round(t*1e4),{c:cam.position.clone(),s:{x:st.cam.x,y:st.cam.y,z:st.cam.z},f:[-2*(q.x*q.z+q.w*q.y),-2*(q.y*q.z-q.w*q.x),-(1-2*(q.x*q.x+q.y*q.y))],fov:cam.fov,o:p.o,w:st.w,k:st.kind,fl:st.flips,t});}
 return out;}
const grid=(T1,dtf)=>{const a=[];for(let t=dtf;t<T1;t+=dtf)a.push(+(Math.round(t*240)/240).toFixed(6));return a;};
function pattern(T1){let seed=5,t=0;const a=[];while(t<T1){seed=(seed*16807)%2147483647;const r=seed/2147483647;t+=r<.1?.05:r<.15?1/60:1/30;a.push(+(Math.round(t*240)/240).toFixed(6));}return a;}
const fine=T1=>grid(T1,1/240);
const gates=L.s2Gates().filter(g=>['main','gate-b','gate-a','gate-c','gate-d'].includes(g.id));const rows=[];
for(const g of gates)for(const [leg,o0,o1] of [['out',-22,12]])for(const v of [3.5,7.5]){if(process.env.ONLY&&process.env.ONLY!==g.id+leg+v)continue;const W=walker(g,o0,o1,v),A=run(g,W,fine(W.T1)),P=run(g,W,pattern(W.T1));
 let hold=-1,dev=0,devA=0,n=0;for(const [k,b] of P){const a=A.get(k);if(!a)continue;if(b.w<1||b.k!==3){hold=-1;continue;}if(hold<0)hold=b.t;if(b.t-hold<1.2||b.o>8)continue;
  const dd=a.c.distanceTo(b.c)*1000;if(process.env.V&&dd>2)console.log('   dev',g.id,leg,v,b.o.toFixed(2),dd.toFixed(1),'y',a.c.y.toFixed(3),b.c.y.toFixed(3));dev=Math.max(dev,dd);const da=Math.acos(Math.min(1,(a.f[0]*b.f[0]+a.f[1]*b.f[1]+a.f[2]*b.f[2])/Math.hypot(...a.f)/Math.hypot(...b.f)))*D*844/b.fov;devA=Math.max(devA,da);n++;}
 const C=run(g,W,grid(W.T1,1/30));let same=0;for(const b of C.values())if(b.w===1)same=Math.max(same,Math.hypot(b.c.x-b.s.x,b.c.y-b.s.y,b.c.z-b.s.z));
 const S=[...run(g,W,grid(W.T1,1/60)).values()];let j2=0,h2=-1;for(let i=1;i+1<S.length;i++){const a=S[i-1],b=S[i],c=S[i+1];if(a.w<1||b.k!==3||a.k!==3||c.k!==3){h2=-1;continue;}if(h2<0)h2=b.t;if(b.t-h2<1.2||b.o>8||Math.abs(b.o-a.o)<1e-6)continue;{const q=Math.hypot(c.c.x-2*b.c.x+a.c.x,c.c.y-2*b.c.y+a.c.y,c.c.z-2*b.c.z+a.c.z)*1000;if(process.env.V2&&q>1)console.log('  j2',b.o.toFixed(2),q.toFixed(2),[c.c.x-2*b.c.x+a.c.x,c.c.y-2*b.c.y+a.c.y,c.c.z-2*b.c.z+a.c.z].map(v=>(v*1000).toFixed(2)).join(','));j2=Math.max(j2,q);}}
 rows.push({id:g.id,leg,v,n,dev,devA,same,j2,flips:[...P.values()].pop().fl});}
for(const r of rows)console.log(`  ${r.id.padEnd(6)} ${r.leg.padEnd(3)} ${r.v} m/s  frames ${String(r.n).padStart(3)}  uneven-frame camera off ${r.dev.toFixed(2)} mm / view ${r.devA.toFixed(3)} px | 1/30 drawn-state ${r.same.toExponential(1)} m | steady 2nd diff ${r.j2.toFixed(2)} mm | flips ${r.flips}`);
ok('uneven phone frames: the passage camera stays on the fine clock\'s path (<= 10 mm, <= 0.6 px; was 142-281 mm / 1.4-2.5 px) once the view holds, every gate, walk / sprint',()=>{for(const r of rows){assert.ok(r.n>20,r.id+' '+r.leg+' too few frames '+r.n);assert.ok(r.dev<=10&&r.devA<=.6,JSON.stringify(r));}});
ok('at 1/30 s frames the drawn camera is the spring state itself (the 30-fps framing the gate / clear / interior tests pin, unchanged)',()=>{for(const r of rows)assert.ok(r.same<1e-9,JSON.stringify(r));});
ok('a wobbling heading on a straight walk: no camera-end flip; the steady camera moves smoothly at 60 Hz (2nd diff <= 3 mm)',()=>{for(const r of rows){assert.equal(r.flips,0,JSON.stringify(r));assert.ok(r.j2<=3,JSON.stringify(r));}});
console.log(failed?failed+' FAILED':'all passed');process.exit(failed?1:0);
