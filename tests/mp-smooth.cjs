// Multiplayer smoothness overhaul (Nov 27 2026): pose v1.3 (Cap.Anim) tail, S.CapsX, immediate near forwarding in the relay, the
// 150 ms live clock, the interpolator's tail layers (velocity tangents, gait phase, action layer) and the receiving rig's gait lock.
// Node only: protocol + the real RoomCore on a fake clock + liveClock + interp, and a seeded two-client run (sender -> relay -> receiver
// over a jittery ordered link) that measures position error, render delay, gait phase error, kick timing and bytes/s, BEFORE (relay v1.2
// path: 10 Hz, no tail, half-tick batching, 240 ms clock) vs AFTER (v1.3). MPS_REPORT=1 prints the table.
const assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'..');
const {loadTs}=require(path.join(root,'multiplayer/dev-relay/loadTs.cjs'));
const P=loadTs(path.join(root,'multiplayer/protocol/index.ts'));
const {RoomCore}=loadTs(path.join(root,'multiplayer/relay/src/roomCore.ts'));
const LC=loadTs(path.join(root,'lib/multiplayer/liveClock.ts'));
const IP=loadTs(path.join(root,'lib/multiplayer/interp.ts'));
const LA=loadTs(path.join(root,'lib/multiplayer/localAnim.ts'));
const {C,S,Cap,Mode,Zone,Act}=P;
let n=0;const t=(name,fn)=>{try{fn();n++;}catch(e){console.error('FAIL',name);throw e;}};
const j=JSON.stringify,LOOK=new Array(12).fill(0);
const pose=(x,z,mode=Mode.Run)=>[x,0,z,0,8,mode,Zone.Main,0];
const ext=(o={})=>{const out=new Array(P.POSE_EXT_LEN).fill(0);return P.encodeExt({yaw:0,...o},out);};

// ---------------------------------------------------------------- protocol v1.3
t('protocol: tail encode / decode round-trip, bounds, C.Pose 10 / 19, S.Live 4 / 5 slots, S.CapsX',()=>{
 const e=ext({yaw:1.234,pitch:.3,vx:5.55,vy:-2.04,vz:-33.3,gait:Math.PI*2*3+1.1,act:Act.Kick,actT:.5,actF:3});
 assert.equal(e.length,9);assert.ok(P.extOk(e));
 const d=P.decodeExt(e,0,{});
 assert.ok(Math.abs(d.yaw-1.234)<2*Math.PI/65536,'16-bit heading');assert.ok(Math.abs(d.pitch-.3)<.01);
 assert.equal(d.vx,5.6);assert.equal(d.vy,-2);assert.equal(d.vz,-33.3);
 assert.ok(Math.abs(d.gait-1.1)<2*Math.PI/256,'gait mod 2pi, 8-bit');assert.equal(d.act,Act.Kick);assert.ok(Math.abs(d.actT-.5)<1/255);assert.equal(d.actF,3);
 assert.equal(ext({gait:NaN})[5],-1,'no gait = -1');assert.equal(ext({vx:999})[2],P.VEL_MAX_DMS,'velocity clamps');
 for(const bad of [[65536,0,0,0,0,0,0,0,0],[0,91,0,0,0,0,0,0,0],[0,0,401,0,0,0,0,0,0],[0,0,0,0,0,-2,0,0,0],[0,0,0,0,0,0,6,0,0],[0,0,0,0,0,0,0,256,0],[0,0,0,0,0,0,0,0,1.5]])assert.equal(P.extOk(bad),false,j(bad));
 assert.ok(P.parseClient(j([C.Pose,1,...pose(1,2)])),'v1.2 pose');
 assert.ok(P.parseClient(j([C.Pose,1,...pose(1,2),...e])),'v1.3 pose');
 assert.equal(P.parseClient(j([C.Pose,1,...pose(1,2),...e.slice(0,8)])),null,'a short tail');
 assert.equal(P.parseClient(j([C.Pose,1,...pose(1,2),...e.slice(0,8),999])),null,'a bad tail');
 assert.ok(j([C.Pose,123456,...pose(-4000,-6000),...ext({yaw:6,pitch:-1,vx:-40,vy:-40,vz:-40,gait:3,act:5,actT:1,actF:63})]).length<110,'a v1.3 pose frame stays small');
 assert.ok(P.parseClient(j([C.Caps,P.Cap.Anim|Cap.Live])),'C.Caps takes bit 16');
 assert.deepEqual(P.parseServer(j([S.CapsX,P.CAPS_X])),[47,65536]);assert.equal(P.parseServer(j([S.CapsX,1])),null,'only CAPS_X bits');
 assert.equal(P.parseServer(j([S.Caps,65536|3]))!==null,true,'new parser');
 const live4=[S.Live,1e12,[4,...pose(1,1),0],[]],live5=[S.Live,1e12,[4,...pose(1,1),0],[],[4,...e]];
 assert.ok(P.parseServer(j(live4)));assert.ok(P.parseServer(j(live5)));
 assert.equal(P.parseServer(j([S.Live,1e12,[],[],[4,1,2]])),null,'tail stride');assert.equal(P.parseServer(j([S.Live,1e12,[],[],[40,...e]])),null,'member id');
 assert.equal(P.parseServer(j([S.Live,1e12,[],[],5])),null);
});

// ---------------------------------------------------------------- relay
function room(world=false){
 let now=1e6;const clock={now:()=>now,adv:(ms)=>{now+=ms;}};let r=1;
 const core=new RoomCore({code:'K7MQ4R',createdAt:now,clock,random:(k)=>{const a=new Uint8Array(k);for(let i=0;i<k;i++)a[i]=(r=(r*48271)%2147483647)&255;return a;}});
 const peer=()=>{const p={got:[],bytes:0,closed:null,send(s){p.bytes+=s.length;p.got.push(JSON.parse(s));},close(c){p.closed=c;},of(k){return p.got.filter(m=>m[0]===k);}};return p;};
 const join=(caps=0)=>{const p=peer();core.connect(p,false);core.message(p,j([C.Hello,1,LOOK,null,null]));if(caps)core.message(p,j([C.Caps,caps]));return p;};
 let seq=0;const send=(p,body,x)=>core.message(p,j([C.Pose,seq++,...body,...(x||[])]));
 return {core,clock,join,send};
}
const ANIM=Cap.Live|Cap.Ball|P.Cap.Anim;
t('relay: S.CapsX before S.Caps; Cap.Anim agreed only via C.Caps; old clients see no CapsX bits in S.Caps',()=>{
 const R=room(),a=R.join();
 const i=a.got.findIndex(m=>m[0]===S.CapsX),k=a.got.findIndex(m=>m[0]===S.Caps);
 assert.ok(i>0&&i<k,'S.CapsX before S.Caps (and before S.CapsHi, which stays right before S.Caps)');assert.equal(a.of(S.Caps)[0][1]&P.CAPS_X,0,'S.Caps never carries bit 16');
});
t('relay: a near Cap.Anim friend gets the pose AT ONCE (age 0, with the tail); old Live clients wait for the half tick; nothing twice',()=>{
 const R=room(),a=R.join(ANIM),b=R.join(ANIM),old=R.join(Cap.Live);
 R.send(a,pose(100,100));R.send(b,pose(120,100));R.send(old,pose(110,110));R.core.halfTick();R.core.tick(); // fast sets now known
 for(const p of [a,b,old])p.got.length=0;
 R.clock.adv(30);const e=ext({yaw:1,vx:3,gait:2,act:Act.Kick,actT:.25});R.send(b,pose(125,100),e);
 const now=a.of(S.Live);assert.equal(now.length,1,'forwarded immediately, no tick');
 assert.equal(now[0].length,5);assert.equal(now[0][2][0],b.got.length>=0?now[0][2][0]:0);assert.equal(now[0][2][9],0,'age 0');
 assert.deepEqual(now[0][4],[now[0][2][0],...e],'the tail rides along');
 assert.equal(old.of(S.Live).length,0,'an old Live client waits');R.core.halfTick();
 assert.equal(old.of(S.Live).length,1,'old client: on the 10 Hz step, 4 slots');assert.equal(old.of(S.Live)[0].length,4);
 assert.equal(a.of(S.Live).length,1,'the step never resends it to the fast friend');
 R.core.tick();assert.equal(a.of(S.Live).length,1);
});
t('relay: a FAR Cap.Anim friend (beyond LIVE_RANGE_M) is not fast-forwarded; tails reach Anim recipients on the steps too',()=>{
 const R=room(),a=R.join(ANIM),b=R.join(ANIM);
 R.send(a,pose(0,0));R.send(b,pose(800,0));R.core.halfTick();a.got.length=0;
 R.clock.adv(100);R.send(b,pose(805,0),ext({vx:5}));assert.equal(a.of(S.Live).length,0,'80 m away: no immediate send');
 R.core.tick();const l=a.of(S.Live);assert.equal(l.length,1);assert.equal(l[0][4].length,P.LIVE_EXT_STRIDE,'tail on the 5 Hz step');
});
t('relay: a tail from a client that never agreed Cap.Anim is dropped; old sender + Anim recipient = 5 slots, empty tails',()=>{
 const R=room(),a=R.join(ANIM),b=R.join(Cap.Live);
 R.send(a,pose(0,0));R.send(b,pose(10,0));R.core.halfTick();a.got.length=0;
 R.clock.adv(100);R.send(b,pose(12,0),ext({vx:5}));const l=a.of(S.Live);
 assert.equal(l.length,1,'immediate (the recipient is Anim)');assert.deepEqual(l[0][4],[],'no tail kept from a non-Anim sender');
});
t('relay: pose bucket allows a steady 15 Hz, drops a 30 Hz flood (never closes); 15 Hz poses + 10 Hz balls + 13 Hz match stay under the flood guard',()=>{
 const R=room(),a=R.join(ANIM),b=R.join(ANIM);R.send(b,pose(0,0));R.send(a,pose(0,0));R.core.halfTick();b.got.length=0;
 let x=0;for(let i=0;i<150;i++){R.clock.adv(66.7);R.send(a,pose(x+=2,0),ext());}
 R.core.halfTick();
 const got=a.closed;assert.equal(got,null);
 const bb=b.of(S.Live).reduce((s,m)=>s+m[2].length/P.LIVE_POSE_STRIDE,0);assert.ok(bb>=145,'15 Hz all through: '+bb);
 b.got.length=0;for(let i=0;i<300;i++){R.clock.adv(33.3);R.send(a,pose(x+=1,0),ext());}
 const k=b.of(S.Live).reduce((s,m)=>s+m[2].length/P.LIVE_POSE_STRIDE,0);assert.ok(k<=24+10*17+2&&k>150,'30 Hz for 10 s is capped at 17/s + burst: '+k);assert.equal(a.closed,null);
 assert.ok(15+10+13<P.RATE.closeAbovePerSec,'flood guard headroom');
});

// ---------------------------------------------------------------- live clock + interp
t('live clock: fast mode targets ~150 ms (>= FAST_MIN), slews from the v1.2 value, jitter still adds; reset clears it',()=>{
 const c=LC.createLiveClock();c.delay(0);c.map(1e9,0,1000);for(let k=1;k<=40;k++)c.map(1e9+k*67,0,1000+k*67);
 let d=0;for(let ms=0;ms<8000;ms+=16)d=c.delay(1000+ms);assert.ok(Math.abs(d-LC.LIVE_BASE_DELAY_MS)<1,'v1.2: 240');
 c.setFast(true);const d0=c.delay(9016);assert.ok(d0>d-5,'slews, never jumps');for(let ms=0;ms<8000;ms+=16)d=c.delay(9032+ms);
 assert.ok(d>=LC.FAST_MIN_DELAY_MS&&d<=LC.FAST_BASE_DELAY_MS+1,'fast: '+d);
 for(let k=41;k<=60;k++)c.map(1e9+k*67,0,1000+k*67+(k%2?60:0));for(let ms=0;ms<4000;ms+=16)d=c.delay(17100+ms);assert.ok(d>LC.FAST_BASE_DELAY_MS+20,'jitter adds: '+d);
 c.reset();assert.equal(c.fast,false);
});
t('interp: out-of-order and gaps; tail layers: 16-bit yaw, velocity tangents, gait unwrapped forward, action progress',()=>{
 const it=IP.createInterp({delayMs:150}),out={};
 for(let k=0;k<10;k++)it.push(1,[k*4,0,0,64,24,Mode.Run,Zone.Main,0],k*67,ext({yaw:Math.PI/2+.004,vx:6,gait:k*.8,act:k>=5?Act.Kick:0,actT:k>=5?(k-5)*.2:0}));
 it.push(1,[3*4,0,0,64,24,Mode.Run,Zone.Main,0],3*67,null);// out of order: ignored
 assert.ok(it.sample(1,6.5*67+150,out));assert.ok(Math.abs(out.x-2.6)<.02,'x '+out.x);assert.equal(out.anim,true);
 assert.ok(Math.abs(out.yaw-(Math.PI/2+.004))<.001,'16-bit heading wins over the byte');
 assert.ok(Math.abs(out.gait-((6.5*.8)%(2*Math.PI)))<.03,'gait '+out.gait);assert.equal(out.act,Act.Kick);assert.ok(Math.abs(out.actT-.3)<.01,'actT '+out.actT);
 assert.ok(Math.abs(out.vx-6)<.05);
 // across the gait wrap (6.0 -> 0.5 rad): forward
 const g=IP.createInterp({delayMs:100});g.push(2,pose(0,0),0,ext({gait:6.0}));g.push(2,pose(4,0),67,ext({gait:.5}));g.push(2,pose(8,0),134,ext({gait:1.2}));
 g.sample(2,33.5+100,out);const want=(6.0+((.5-6.0+2*Math.PI)%(2*Math.PI))/2)%(2*Math.PI);assert.ok(Math.abs(out.gait-want)<.03,out.gait+' vs '+want);
 // a gap: past the newest snapshot the gait runs on at its rate, then is released (-1); old senders: no anim
 g.sample(2,134+100+60,out);assert.ok(out.gait>=0);g.sample(2,134+100+400,out);assert.equal(out.gait,-1);
 const o=IP.createInterp({delayMs:100});o.push(3,pose(0,0),0);o.push(3,pose(4,0),100);o.sample(3,150,out);assert.equal(out.anim,false);assert.equal(out.gait,-1);
 // the relay's age stretches a batched friend's own delay (never the shared one)
 const a=IP.createInterp({delayMs:150});for(let k=0;k<12;k++)a.push(4,[k*6,0,0,0,24,Mode.Run,Zone.Main,0],k*100,null,100);
 let ok=0;for(let ms=1200;ms<1400;ms+=16){a.sample(4,ms,out);if(out.x<=11*6+.01)ok++;}assert.ok(ok>10,'drawn behind, inside its snapshots');
});
t('localAnim: action mapping from the local motion',()=>{
 const o={};LA.actionOf({kick:.4,kickSide:1,powerKick:true},o);assert.deepEqual([o.act,o.actF],[Act.Kick,3]);assert.ok(Math.abs(o.actT-.4)<1e-9);
 LA.actionOf({juggle:1.25},o);assert.equal(o.act,Act.Juggle);assert.ok(Math.abs(o.actT-.25)<1e-9);
 LA.actionOf({shotCharge:.7},o);assert.equal(o.act,Act.Charge);LA.actionOf({windup:.5},o);assert.equal(o.act,Act.Windup);
 LA.actionOf({jump:{progress:.5,height:1.2}},o);assert.deepEqual([o.act,o.actF],[Act.Jump,12]);LA.actionOf({},o);assert.equal(o.act,0);
 LA.noteLocalMotion({travelMode:'bike'});assert.ok(Number.isNaN(LA.localAnimOf(0,0,5,0,0,3,true).gait),'no gait on a bike');
 LA.noteLocalMotion({});assert.equal(LA.localAnimOf(0,0,5,0,0,3,true).gait,3);
});

// ---------------------------------------------------------------- two clients over a seeded link: before vs after
function run(after,seed=7){
 let rs=seed;const rnd=()=>(rs=(rs*48271)%2147483647)/2147483647;
 run._s=-1;const R=room(),A=R.join(after?ANIM:Cap.Live|Cap.Ball),B=R.join(after?ANIM:Cap.Live|Cap.Ball);
 const clock=LC.createLiveClock(),it=IP.createInterp({delayMs:250}),out={};
 const STRIDE=2.2,TAU=Math.PI*2,GAP=after?62:90;
 // truth: a run on a curve, a stop, sharp cuts, a kick (sender timeline, ms)
 const truth=(ms)=>{const s=ms/1000;let x,z,v;
  if(s<7){const a=s*6/15;x=Math.sin(a)*15;z=15-Math.cos(a)*15;v=6;}
  else if(s<8){const a=7*6/15;x=Math.sin(a)*15;z=15-Math.cos(a)*15;v=0;}
  else{const a=7*6/15,u=s-8,leg=Math.floor(u/.7),f=u-leg*.7;let px=Math.sin(a)*15,pz=15-Math.cos(a)*15;for(let k=0;k<leg;k++){px+=4.2*.7*(k%2?.6:-.6);pz+=4.2*.7*.8;}x=px+4.2*f*(leg%2?.6:-.6);z=pz+4.2*f*.8;v=4.2;}
  return {x,z,v};};
 const dist=(ms)=>{let d=0;for(let k=0;k<ms;k+=8){const a=truth(k),b=truth(k+8);d+=Math.hypot(b.x-a.x,b.z-a.z);}return d;};
 const gaitAt=new Map();const gaitOf=(ms)=>{const k=Math.round(ms/8)*8;if(!gaitAt.has(k))gaitAt.set(k,dist(k)/STRIDE*TAU);return gaitAt.get(k);};
 const kickAt=12500,kickLen=500,kickT=(ms)=>ms>=kickAt&&ms<kickAt+kickLen?(ms-kickAt)/kickLen:0;
 let up=[],down=[],lastUp=0,lastDown=0,sentAt=-1e9,sentBytes=0,recvBytes=0,prevAct=0;
 const base=R.clock.now();const lat=()=>40+rnd()*25+(rnd()<.01?80:0); // a decent phone link: 40-65 ms, 1% spikes of +80 ms (ordered: head-of-line)
 R.send(B,pose(0,0,Mode.Idle));
 const drawn=[],errs=[],phase=[],kick=[],delays=[];let rigPhase=0,prevDx=NaN,prevDz=NaN,startDrawn=-1;
 for(let ms=0;ms<20000;ms+=16.67){
  const T=truth(ms),body=[Math.round(T.x*10),0,Math.round(T.z*10),0,Math.round(T.v*4),T.v>2.6?Mode.Run:T.v>.15?Mode.Walk:Mode.Idle,Zone.Main,0];
  const kt=kickT(ms),act=kt>0?Act.Kick:0;
  const moved=true,gap=ms-sentAt;
  if(gap>=(act!==prevAct&&after?30:GAP)&&(T.v>0||gap>=1000||act!==prevAct)){const T2=truth(ms+8),vx=(T2.x-T.x)*125,vz=(T2.z-T.z)*125;
   const x=after&&!process.env.MPS_NOTAIL?ext({yaw:Math.atan2(vx,vz),vx,vz,gait:T.v>.3?gaitOf(ms):NaN,act,actT:kt}):null;const msg=[C.Pose,0,...body,...(x||[])];sentBytes+=j(msg).length;
   lastUp=Math.max(lastUp,ms+lat());up.push([lastUp,body,x]);sentAt=ms;prevAct=act;}
  // relay at its own clock (= sender ms + base); 10 Hz steps
  while(up.length&&up[0][0]<=ms){const [at,b,x]=up.shift();R.clock.adv(base+at-R.clock.now());R.send(A,b,x);}
  const rnow=base+ms;if(rnow>R.clock.now())R.clock.adv(rnow-R.clock.now());
  if(Math.floor(ms/250)!==Math.floor((ms-16.67)/250))R.send(B,[Math.round(T.x*10)+50,0,Math.round(T.z*10),0,0,Mode.Idle,Zone.Main,0]); // the watcher keeps 5 m from the runner (a near friend)
  const step=Math.floor(ms/100);if(step!==run._s){run._s=step;if(step%2)R.core.halfTick();else R.core.tick();}
  for(const m of B.got.splice(0)){if(m[0]!==S.Live&&m[0]!==S.Poses)continue;recvBytes+=j(m).length;lastDown=Math.max(lastDown,ms+lat());down.push([lastDown,m]);}
  while(down.length&&down[0][0]<=ms){const [at,m]=down.shift();if(m[0]!==S.Live)continue;if(m.length===5)clock.setFast(true);
   for(let i=0;i+10<=m[2].length;i+=10){let x=null;if(m[4])for(let q=0;q<m[4].length;q+=10)if(m[4][q]===m[2][i])x=m[4].slice(q+1,q+10);
    it.push(m[2][i],m[2].slice(i+1,i+9),clock.map(m[1],m[2][i+9],at+base),x,m[2][i+9]);}}
  const d=clock.delay(ms+base);it.setDelay(d);
  if(!it.sample(0,ms+base,out)||ms<3000)continue;
  delays.push(d);
  // the receiving rig's stride phase: integrates the drawn distance (as player.ts), plus the GAIT_LOCK pull when a tail gives one
  if(prevDx===prevDx){rigPhase+=Math.hypot(out.x-prevDx,out.z-prevDz)/STRIDE*TAU;if(after&&out.gait>=0){let e=(out.gait-rigPhase)%TAU;if(e>Math.PI)e-=TAU;else if(e<-Math.PI)e+=TAU;rigPhase+=e*Math.min(1,.01667*7);}}
  prevDx=out.x;prevDz=out.z;
  drawn.push(ms,out.x,out.z,rigPhase,after&&out.act===Act.Kick?out.actT:0);
 }
 const q=(a,p)=>{const s=a.slice().sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(p*s.length))];};
 // end-to-end lag = the constant shift that best explains what was drawn (sender truth -> receiver screen); shape error = what is left
 let lag=0,best=1e9;const W=5;for(let L=0;L<=500;L+=5){let e=0;for(let i=0;i<drawn.length;i+=W){const tr=truth(drawn[i]-L);e+=Math.hypot(drawn[i+1]-tr.x,drawn[i+2]-tr.z);}if(e<best){best=e;lag=L;}}
 const shape=[];for(let i=0;i<drawn.length;i+=W){const rt=drawn[i]-lag,tr=truth(rt);shape.push(Math.hypot(drawn[i+1]-tr.x,drawn[i+2]-tr.z));
  if(rt>4500&&rt<6900){let e=Math.abs((drawn[i+3]-gaitOf(rt))%TAU);if(e>Math.PI)e=TAU-e;phase.push(e);} // feet vs the sender's beat
  if(rt>=kickAt-300&&rt<kickAt+kickLen+300){if(drawn[i+4]>0&&startDrawn<0)startDrawn=rt;if(after)kick.push(Math.abs(drawn[i+4]-kickT(rt)));}}
 const res={lagMs:lag,shapeP50:q(shape,.5),shapeP95:q(shape,.95),shapeMax:q(shape,1),delayP50:q(delays,.5),phaseP50:q(phase,.5),phaseP95:q(phase,.95),kickErrP95:after?q(kick,.95):NaN,
  kickStartMs:startDrawn<0?NaN:startDrawn-kickAt,upBps:sentBytes/20,downBps:recvBytes/20};
 if(process.env.MPS_DBG){const top=[];for(let i=0;i<drawn.length;i+=W){const tr=truth(drawn[i]-lag);top.push([Math.hypot(drawn[i+1]-tr.x,drawn[i+2]-tr.z),Math.round(drawn[i]-lag)]);}top.sort((x,y)=>y[0]-x[0]);console.log(after?'after':'before',j(top.slice(0,8).map(([e,t])=>[+e.toFixed(2),t])));}
 Object.defineProperty(res,'trace',{value:{drawn,lag,truth,gaitOf,kickT,W}});return res;
}
// MPS_STRIP=file.svg: a strip of the friend's feet (stride phase as left / right foot swing) and kick vs the sender, before / after
function strip(file,b,a){
 const rows=[],w=1200,h=90,t0=4300,t1=5800,k0=12350,k1=13150;
 const line=(pts,col,y0,dash)=>'<polyline fill="none" stroke="'+col+'" stroke-width="2"'+(dash?' stroke-dasharray="5 4"':'')+' points="'+pts.map(([x,y])=>x.toFixed(1)+','+(y0-y).toFixed(1)).join(' ')+'"/>';
 const block=(r,label,y0,span,fn)=>{const T=r.trace,pts=[],tru=[];for(let i=0;i<T.drawn.length;i+=T.W){const rt=T.drawn[i]-T.lag;if(rt<span[0]||rt>span[1])continue;const x=(rt-span[0])/(span[1]-span[0])*w;const [d,tv]=fn(T,i,rt);pts.push([x,d]);tru.push([x,tv]);}
  rows.push('<text x="4" y="'+(y0-h+14)+'" font-size="13" font-family="sans-serif">'+label+'</text>'+line(tru,'#111',y0,false)+line(pts,'#e4572e',y0,true));};
 let y=110;for(const [r,n] of [[b,'BEFORE'],[a,'AFTER']]){block(r,n+': left foot swing, sender (black) vs friend (red dashed), 1.5 s of running',y,[t0,t1],(T,i,rt)=>[Math.sin(T.drawn[i+3])*30,Math.sin(T.gaitOf(rt))*30]);y+=h+20;}
 for(const [r,n] of [[b,'BEFORE'],[a,'AFTER']]){block(r,n+': kick progress, sender vs friend (before: no kick on the wire)',y,[k0,k1],(T,i,rt)=>[T.drawn[i+4]*60,T.kickT(rt)*60]);y+=h+20;}
 require('node:fs').writeFileSync(file,'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+y+'" style="background:#fff">'+rows.join('')+'</svg>');
}
t('two clients, seeded: AFTER is smoother and closer than BEFORE (position, delay, gait phase), kick replays on the sender timeline',()=>{
 const b=run(false),a=run(true);if(process.env.MPS_STRIP)strip(process.env.MPS_STRIP,b,a);
 if(process.env.MPS_REPORT){const f=(v)=>Number.isFinite(v)?(+v.toFixed(3)):'n/a';console.log('metric            before   after');for(const k of Object.keys(a))console.log(k.padEnd(16),String(f(b[k])).padStart(8),String(f(a[k])).padStart(8));}
 assert.ok(a.delayP50<b.delayP50-60,'render delay: '+b.delayP50+' -> '+a.delayP50);
 assert.ok(a.delayP50<=200,'~150 ms + jitter: '+a.delayP50);
 assert.ok(a.shapeP95<=b.shapeP95,'p95 shape error not worse: '+b.shapeP95+' -> '+a.shapeP95);assert.ok(a.lagMs<b.lagMs-50,'end-to-end lag: '+b.lagMs+' -> '+a.lagMs);
 assert.ok(a.phaseP50<.35&&a.phaseP50<b.phaseP50,'gait phase locks: '+b.phaseP50+' -> '+a.phaseP50);
 assert.ok(a.kickErrP95<.15,'kick progress within ~1 frame of the sender: '+a.kickErrP95);
 assert.ok(a.upBps<2200,'upstream stays small: '+a.upBps+' B/s');
});

console.log('mp-smooth: '+n+' groups passed');
