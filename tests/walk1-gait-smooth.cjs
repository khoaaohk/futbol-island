// WALK-1 (Dec 17 2026, owner: "fix the walking animation when see the angle of the player from the back. the player dribbling the
// ball looks jittery and not smooth"). Recorded-input replay of the local rig (walk / sprint / turn x 30 / 60 fps, dribbling) seen
// by a camera rigidly following the root (the Behind view: camera-space == world minus root travel). Measures, per ankle and the
// ball contact: the cubic residual (cm of non-smooth motion per frame) and the plant velocity jump (m/s lost in one frame).
// Run: node tests/walk1-gait-smooth.cjs [--report]
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm'),path=require('node:path'),T=require('three');
const ROOT=path.join(__dirname,'..');
const loaded=new Map(),boxes=new Map();function load(file){file=path.resolve(file);if(loaded.has(file))return loaded.get(file);const m={exports:{}};loaded.set(file,m.exports);vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,(boxes.set(file,{module:m,exports:m.exports,require:n=>n.startsWith('.')?load(path.resolve(path.dirname(file),n+'.ts')):n.startsWith('@/')?load(path.join(ROOT,n.slice(2)+'.ts')):require(n),console,Math,Map,WeakMap,Set,performance,Float64Array,window:undefined,document:undefined}),boxes.get(file)));return m.exports;}
const P=load(path.join(ROOT,'lib/graphics/player.ts')),{stepPlayer}=load(path.join(ROOT,'lib/town/simulation.ts')),DS=load(path.join(ROOT,'lib/town/dribbleStop.ts')),G=load(path.join(ROOT,'lib/town/camViews/gait.ts'));
// one page = one globalThis: the chunk finds the knob dribbleStop.ts published (each vm module has its own global here)
boxes.get(path.join(ROOT,'lib/town/camViews/gait.ts')).__fiGait=DS.GAIT_TUNE;
let DRIB=true;const REPORT=process.argv.includes('--report');
function lag(ts,vs,t){let s=0;for(let i=0;i<ts.length;i++){let w=1;for(let j=0;j<ts.length;j++)if(j!==i)w*=(t-ts[j])/(ts[i]-ts[j]);s+=w*vs[i];}return s;}
/** Replays a recorded stick input through the real walking controller at a fixed 1/60 tick + render interpolation (as Town). */
function run({fps,sprint=false,turn=0,secs=5,smooth=false,dribble=true,pre}){DRIB=dribble;
 G.gaitTune(!!smooth);if(pre)pre();
 const r=P.createPlayer('you','home',true,true);r.setDribbleFeel?.(true);
 const ank=['left-ankle','right-ankle'].map(n=>r.root.getObjectByName(n)),cur=new T.Vector3(),ball=new T.Vector3();
 const loc={x:0,z:0},vel={x:0,z:0},prev={x:0,z:0};let acc=0,yawIn=0;const dt=1/fps,rows=[];
 for(let f=0;f<fps*secs;f++){const t=f*dt;yawIn=turn*t;const ix=Math.sin(yawIn),iz=Math.cos(yawIn);
  acc+=dt;while(acc>=1/60-1e-9){prev.x=loc.x;prev.z=loc.z;stepPlayer(loc,vel,{x:ix,z:iz,sprint},1/60,[],'walk');acc-=1/60;}
  const b=acc*60,vx=prev.x+(loc.x-prev.x)*b,vz=prev.z+(loc.z-prev.z)*b;
  r.update(vx,vz,dt,t,false,{intentHeading:yawIn,travelMode:'walk',dribbling:DRIB});r.root.updateMatrixWorld(true);r.dribbleContact(ball);
  const a=[r.root.position.x,r.root.position.y,r.root.position.z];for(const k of ank){k.getWorldPosition(cur);a.push(cur.x,cur.y,cur.z);}a.push(ball.x,ball.y,ball.z);rows.push({t,a,yaw:r.root.rotation.y});}
 r.dispose();return rows;
}
/** Camera space of a camera locked behind the root (yaw-following): x right, y up, z back. */
function camSpace(rows){return rows.map(r=>{const c=Math.cos(r.yaw),s=Math.sin(r.yaw),o=[];for(let k=0;k<r.a.length;k+=3){const dx=r.a[k]-r.a[0],dz=r.a[k+2]-r.a[2];o.push(dx*c-dz*s,r.a[k+1]-r.a[1],-(dx*s+dz*c));}return o;});}
function measure(rows,skip=1.5){
 const C=camSpace(rows),t=rows.map(r=>r.t),i0=Math.ceil(skip/(t[1]-t[0]));const out={};
 for(const [nm,k] of [['lAnk',1],['rAnk',2],['ball',3]]){const res=[];for(let i=Math.max(2,i0);i<rows.length-2;i++){const idx=[i-2,i-1,i+1,i+2];let e=0;for(let d=0;d<3;d++)e+=(C[i][k*3+d]-lag(idx.map(j=>t[j]),idx.map(j=>C[j][k*3+d]),t[i]))**2;res.push(Math.sqrt(e)*100);}
  const s=[...res].sort((a,b)=>a-b);out[nm]={med:+s[s.length>>1].toFixed(2),p95:+s[Math.floor(s.length*.95)].toFixed(2),max:+s[s.length-1].toFixed(2)};}
 // plant jump: ankle world horizontal speed lost in one frame when it lands (speed before > .5 m/s, after < .05 m/s, y < 9 cm)
 for(const [nm,k] of [['lAnk',1],['rAnk',2]]){let worst=0,slide=0;for(let i=Math.max(2,i0);i<rows.length;i++){const sp=j=>Math.hypot(rows[j].a[k*3]-rows[j-1].a[k*3],rows[j].a[k*3+2]-rows[j-1].a[k*3+2])/(t[j]-t[j-1]);
   const v0=sp(i-1),v1=sp(i);if(rows[i].a[k*3+1]<.09)worst=Math.max(worst,v0-v1);}out[nm].plantJump=+worst.toFixed(2);}
 return out;
}
/** Frame-rate fidelity: the same recorded input at 240 fps is the designed motion; a 30 / 60 fps frame's distance from it (camera
 *  space, cm) is what the eye sees as a step / pop. Plus the designed motion's own velocity jumps (m/s lost in 1/240 s). */
function fidelity(o,skip=1.5){
 const ref=run({...o,fps:240}),R=camSpace(ref),rows=run(o),C=camSpace(rows),out={};
 for(const [nm,k] of [['lAnk',1],['rAnk',2],['ball',3]]){let worst=0,step=0,prevE=null;
  // a constant latency is no jitter: compare with the reference shifted by the best lag (-70..+70 ms, 1/240 s steps)
  let lagBest=0,best=Infinity;for(let L=-17;L<=17;L++){let s2=0;for(let i=0;i<rows.length;i++){if(rows[i].t<skip)continue;const j=Math.round(rows[i].t*240)-L;if(j>=ref.length||j<0)continue;for(let d=0;d<3;d++)s2+=(C[i][k*3+d]-R[j][k*3+d])**2;}if(s2<best){best=s2;lagBest=L;}}
  for(let i=0;i<rows.length;i++){if(rows[i].t<skip)continue;const j=Math.round(rows[i].t*240)-lagBest;if(j>=ref.length)break;
   const e=[0,1,2].map(d=>C[i][k*3+d]-R[j][k*3+d]);worst=Math.max(worst,Math.hypot(...e));if(prevE)step=Math.max(step,Math.hypot(e[0]-prevE[0],e[1]-prevE[1],e[2]-prevE[2]));prevE=e;}
  out[nm+'Lag']=+(lagBest/.24).toFixed(1);
  // jump240: speed lost in one 1/240 s frame by a grounded boot (the plant stop); lurch: speed REGAINED in the last 60 ms before a
  // plant (a boot that slows, speeds up again, then stops: the touch accent's reach-and-pull-back)
  let jump=0,lurch=0;if(k<3){const sp=j=>Math.hypot(ref[j].a[k*3]-ref[j-1].a[k*3],ref[j].a[k*3+2]-ref[j-1].a[k*3+2])*240;
   for(let i=Math.round(skip*240)+16;i<ref.length;i++){const d=sp(i-1)-sp(i);if(ref[i].a[k*3+1]<.09)jump=Math.max(jump,d);
    if(sp(i)<.05&&sp(i-1)>.5){let lo=Infinity;for(let j=i-14;j<i;j++){const v=sp(j);lo=Math.min(lo,v);lurch=Math.max(lurch,v-lo);}}}}
  out[nm]={offCm:+(worst*100).toFixed(2),stepCm:+(step*100).toFixed(2),jump240:+jump.toFixed(2),lurch:+lurch.toFixed(2)};}
 return out;
}
module.exports={run,measure,camSpace,fidelity,DS,G};
if(require.main===module){
 // 0. switch off = today's motion, bit for bit (a run before any tune == a run after tune on -> off)
 const base=run({fps:30,sprint:true,secs:2});G.gaitTune(true);run({fps:30,secs:1,smooth:true});G.gaitTune(false);
 assert.equal(DS.GAIT_TUNE.plant,0);assert.equal(DS.GAIT_TUNE.acc,undefined);
 assert.deepEqual(run({fps:30,sprint:true,secs:2}),base,'gaitTune(false): the rig moves exactly as before WALK-1');
 // 1. the chunk's copies + the lazy rule (gait.ts imports types only; the knob is found on globalThis)
 assert.equal(G.TOUCH.inside,DS.TOUCH_INSIDE);assert.equal(G.TOUCH.outside,DS.TOUCH_OUTSIDE);
 const gsrc=fs.readFileSync(path.join(ROOT,'lib/town/camViews/gait.ts'),'utf8');
 assert(!/^import (?!type )/m.test(gsrc),'gait.ts: type imports only (the camera chunk imports no first-load module)');
 assert(/gaitTune\(true\)/.test(fs.readFileSync(path.join(ROOT,'lib/town/camViews/index.ts'),'utf8')),'boot() turns the smooth plant on');
 const res={};
 for(const fps of [60,30])for(const [name,o] of [['walk',{}],['sprint',{sprint:true}],['turn',{turn:.5}]])for(const sm of [false,true]){
  const f=fidelity({fps,...o,smooth:sm}),m=measure(run({fps,...o,smooth:sm}));res[`${name}${fps}${sm?'+':''}`]={...f,res:{l:m.lAnk,r:m.rAnk,ball:m.ball}};}
 for(const k of Object.keys(res).filter(k=>k.endsWith('+'))){const a=res[k],b=res[k.slice(0,-1)],sprint=k.startsWith('sprint');
  for(const f of ['lAnk','rAnk']){
   // 2. the plant: the boot's speed at touch-down at most ~60 % of today's (walk 4.2 -> <= 2.6 m/s; sprint 7.0 -> <= 4.2 m/s)
   assert(a[f].jump240<=(sprint?4.2:2.6)&&a[f].jump240<=.62*b[f].jump240,`${k} ${f}: plant stop ${a[f].jump240} m/s (was ${b[f].jump240})`);
   // 3. the touch step's dip-and-lurch (4.9 m/s regained in the last 60 ms) cut to <= 45 % and <= 2 m/s (the accent holds at the ball)
   assert(a[f].lurch<=2&&(b[f].lurch<2.5||a[f].lurch<=.45*b[f].lurch),`${k} ${f}: the boot speeds up again ${a[f].lurch} m/s in the last 60 ms before it lands (was ${b[f].lurch})`);}
  // 4. the ball: the same continuous path as today (cubic residual per frame, camera space)
  assert(a.res.ball.p95<=b.res.ball.p95+.05&&a.res.ball.p95<=(k.includes('30')?2:1),`${k}: ball residual p95 ${a.res.ball.p95} cm`);}
 if(REPORT)console.log(JSON.stringify(res,null,0).replace(/\}\},"/g,'}},\n"'));
 console.log('walk1-gait-smooth: ok');
}
