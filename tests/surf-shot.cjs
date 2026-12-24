/* The slow-motion flight (lib/surf/rideShot.ts), without a browser: every kind of wave, both ways, upright and wide. node tests/surf-shot.cjs [-v] */
const assert=require('node:assert/strict'),{load}=require('../scripts/surf/bundle.cjs');
const {createRideSim}=load('lib/surf/rideSim.ts'),{createRideCamera}=load('lib/surf/rideCamera.ts'),{createShot,SHOT}=load('lib/surf/rideShot.ts'),{PLAYERS,rng}=require('../scripts/surf/players.cjs'),W=load('lib/surf/waveShape.ts');
const REST={x:0,y:0,hold:false};let n=0;const ok=(name,f)=>{const r=f();n++;console.log('ok '+name+(r?' '+JSON.stringify(r):''));},DT=1/60;
/** How far a place is in front of the water (+) or in it (-). */
const side=(x,y,z,S)=>{const D=W.dOfZ(z,S.waveTime,S.spec),w=W.wavePoint(),t=W.nearestT(D,x,y,S.spec,0,1);W.waveAt(D,t,S.waveTime,S.spec,w);return (x-w.pos.x)*w.normal.x+(y-w.pos.y)*w.normal.y+(z-w.pos.z)*w.normal.z;};
function fly({level,dir,aspect,through=true,tap=-1,seed=3,turn=false}){let shot;const sim=createRideSim({seed,level,spec:{...W.WAVE_PRESETS.green,dir},onEvent:e=>shot?.event(e)}),S=sim.state,cam=createRideCamera(),C=cam.view,B=Object.assign(S,{ball:sim.mates.ball}),p=PLAYERS.good(rng(level+3));cam.setView(4);shot=createShot();
 const m={level,dir,wide:aspect>1,shots:0,step:0,turn:0,body:9,dry:9,bare:9,wetSecs:0,secs:0,falls:0,off:0,at:'',at2:''};let was=null,turned=0,pace=1,after=0;
 sim.step(p(B));for(let i=0;i<60*150&&after<60;i++){const real=DT;pace+=((shot.on?shot.pace:1)-pace)*(1-Math.exp(-real*(shot.on&&shot.pace<pace?16:4.5)));const falls=S.falls;sim.update(real*pace,shot.on?REST:p(B));cam.update(S,real*pace,aspect,!through);const base={...C};
  if(shot.look(S,!turn||!S.inTunnel,C.inside,real,through)){m.shots++;m.why=S.inTunnel?'tunnel':'turn';m.H=S.spec.H;}
  const view={...C};shot.update(view,S,real,real*pace,aspect);if(shot.on&&tap>=0&&shot.t>tap)shot.skip();
  if(m.shots){if(!shot.on)after++;else m.secs+=real;if(S.falls>falls&&(shot.on||after<20))m.falls++;const v=[view.lx-view.x,view.ly-view.y,view.lz-view.z],o=[view.x-S.pos.x,view.y-S.pos.y,view.z-S.pos.z];
   if(was&&!(shot.veil>.999||was.veil>.999)&&(shot.on||after<30)){const d=Math.hypot(o[0]-was.o[0],o[1]-was.o[1],o[2]-was.o[2])/real,a=Math.acos(Math.min(1,v[0]*was.v[0]+v[1]*was.v[1]+v[2]*was.v[2]))*57.3/real;if(d>m.step){m.step=d;m.at=shot.t.toFixed(2);}if(a>m.turn){m.turn=a;m.at2=shot.t.toFixed(2);}}
   was={o,v,veil:shot.veil};const nn=S.normal,b=Math.hypot(view.x-S.pos.x-nn.x*.7,view.y-S.pos.y-nn.y*.7,view.z-S.pos.z-nn.z*.7);if(shot.on)m.body=Math.min(m.body,b);
   if(shot.on){const s=side(view.x,view.y,view.z,S);if(shot.under)m.wetSecs+=real;if(shot.veil<.6){if(shot.under)m.bare=Math.min(m.bare,-s);else m.dry=Math.min(m.dry,s);}
    // the surfer in the picture
    if(shot.t>.9&&shot.t<4.9){const g=[S.pos.x+nn.x*.6-view.x,S.pos.y+nn.y*.6-view.y,S.pos.z+nn.z*.6-view.z],l=Math.hypot(...g),c=(g[0]*v[0]+g[1]*v[1]+g[2]*v[2])/l;m.off=Math.max(m.off,Math.acos(Math.min(1,c))*57.3);}}}
  if(m.shots>1)break;}
 for(const k in m)if(typeof m[k]==='number')m[k]=+m[k].toFixed(2);return m;}
const V=process.argv.includes('-v'),all=[];
ok('one flight a ride: calm, never through the surfer, never on the line of the water, no fall',()=>{for(const level of [0,1,2,3])for(const dir of [1,-1])for(const aspect of [390/760,1190/662])all.push(fly({level,dir,aspect}));if(V)console.table(all);
 for(const m of all){const k=JSON.stringify(m);assert.equal(m.shots,1,'shots '+k);assert.equal(m.falls,0,'fell '+k);assert(m.secs>5.6&&m.secs<6.1,'long '+k);assert(m.wetSecs>.9&&m.wetSecs<2.4,'under '+k);assert(m.body>1.15,'body '+k);assert(m.dry>.28,'near the water '+k);assert(m.bare>.2,'near the skin '+k);assert(m.step<13,'jumps '+k);assert(m.turn<170,'whips '+k);assert(m.off<14,'surfer lost '+k);}return{flights:all.length,fastest:Math.max(...all.map(m=>m.step)),turn:Math.max(...all.map(m=>m.turn))};});
ok('from a turn on a small wave, outside the tunnel',()=>{const r=[];for(const seed of [3,8,15])for(const aspect of [390/760,1190/662])r.push(fly({level:0,dir:1,aspect,seed,turn:true}));if(V)console.table(r);for(const m of r){const k=JSON.stringify(m);assert.equal(m.why,'turn',k);assert.equal(m.falls,0,k);assert(m.body>1.15&&m.dry>.28&&m.bare>.2&&m.step<13&&m.turn<170&&m.off<14,k);}});
ok('reduced motion or no picture under water: a slow sweep in the air',()=>{const r=[0,2].map(level=>fly({level,dir:1,aspect:390/760,through:false}));if(V)console.table(r);for(const m of r){const k=JSON.stringify(m);assert.equal(m.wetSecs,0,k);assert(m.dry>.28&&m.body>1.15&&m.step<7&&m.turn<100,k);}});
ok('a tap ends it in under .4 s',()=>{assert(SHOT.cover+SHOT.clear<.4);for(const tap of [.3,1.2,2,4]){const m=fly({level:2,dir:1,aspect:1.8,tap});assert(m.secs<tap+.2,JSON.stringify(m));assert.equal(m.falls,0);}});
console.log(n+' surf shot checks');
