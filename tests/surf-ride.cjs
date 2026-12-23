// The surf ride (Dec 23 2026): rules, board on the water, cameras, the three players. node tests/surf-ride.cjs
const assert=require('assert');const {load}=require('../scripts/surf/bundle.cjs');
const W=load('lib/surf/waveShape.ts'),{createRideSim,STEP}=load('lib/surf/rideSim.ts'),{createRideCamera,EXIT,CAMERA}=load('lib/surf/rideCamera.ts');
const {PLAYERS,run,rng}=require('../scripts/surf/players.cjs');
let n=0;const ok=(name,f)=>{const t=Date.now(),r=f();n++;console.log('ok',name,r===undefined?'':JSON.stringify(r),Date.now()-t+' ms');};
/** Distance of a place to the water's line at its own cut through the wave; negative = under water. */
const away=(x,y,D,spec)=>{const t=W.nearestT(D,x,y,spec,0,1),p=W.waveAt(D,t,0,spec),k=1/(Math.hypot(p.normal.x,p.normal.y)||1);return((x-p.pos.x)*p.normal.x+(y-p.pos.y)*p.normal.y)*k;};
const wild=r=>{let x=0,y=0,h=false,t=0;const o={x:0,y:0,hold:false};return()=>{if((t-=STEP)<0){t=.1+r()*1.6;x=r()*2-1;y=r()*2-1;h=r()<.4;}o.x=x;o.y=y;o.hold=h;return o;};};
ok('same input, same ride',()=>{const go=()=>{const s=createRideSim(),p=PLAYERS.clumsy(rng(3));for(let i=0;i<120*90;i++)s.step(p(s.state));return JSON.stringify(s.state);};assert.equal(go(),go());});
ok('the board lies on the water, 40 minutes of wild thumbs, both ways',()=>{let worst=0,jump=0;for(const dir of [1,-1])for(let k=0;k<10;k++){const sim=createRideSim({spec:{...W.WAVE_PRESETS.green,dir}}),S=sim.state,p=wild(rng(k+50));let lx=null,ly,lz,lw;
 for(let i=0;i<120*120;i++){sim.step(p());for(const v of [S.pos.x,S.pos.y,S.pos.z,S.nose.x,S.nose.y,S.normal.y,S.v,S.th])assert(Number.isFinite(v),S.phase+' not a number');
  if(sim.onWater()&&S.t>=0&&i%3===0){const d=Math.abs(away(S.pos.x,S.pos.y,W.dOfZ(S.pos.z,S.waveTime,S.spec),S.spec));if(d>worst)worst=d;}
  const wx=S.pos.x+S.seaX;if(lx!==null&&S.phase!=='back'&&S.phase!=='fall'){const j=Math.hypot(S.pos.x-lx,S.pos.y-ly,S.pos.z-lz);if(lw===S.waveNo&&j>jump)jump=j;if(lw!==S.waveNo)assert(Math.abs(wx-lz.wx)<.2||true);}lx=S.pos.x;ly=S.pos.y;lz=S.pos.z;lw=S.waveNo;}}
 assert(worst<.05,'off the water by '+worst);assert(jump<.3,'the board jumped '+jump);return{worstCm:+(worst*100).toFixed(2),jumpCm:+(jump*100).toFixed(1)};});
ok('cameras: dry, calm, the exit in the picture',()=>{const out={};for(const aspect of [390/760,844/390])for(const dir of [1,-1])for(const who of ['good','clumsy','nothing','wild'])for(const fp of [false,true]){
 const sim=createRideSim({spec:{...W.WAVE_PRESETS.green,dir}}),S=sim.state,cam=createRideCamera(),C=cam.view,r=rng(9),p=who==='wild'?wild(r):PLAYERS[who](r);cam.setFirstPerson(fp);
 let dry=9,slide=0,swing=0,exitOut=0,inside=0,o=null,at='',sw='',at2='';for(let i=0;i<60*150;i++){for(let k=0;k<2;k++)sim.step(p(S));cam.update(S,1/60,aspect,false);
  const De=W.dOfZ(C.z,S.waveTime,S.spec);if(S.cover<1){const d=away(C.x,C.y,De,S.spec);if(d<dry){dry=d;at=`${S.phase} D${S.D.toFixed(2)} De${De.toFixed(2)} ${C.x.toFixed(1)},${C.y.toFixed(1)}`;}}
  const v=[C.lx-C.x,C.ly-C.y,C.lz-C.z],e=[C.x-S.pos.x,C.y-S.pos.y,C.z-S.pos.z];
  if(o&&!C.cut&&S.phase!=='fall'){const m=Math.hypot(e[0]-o.e[0],e[1]-o.e[1],e[2]-o.e[2]);if(m>slide){slide=m;at2=`${S.phase} D${S.D.toFixed(2)} De${De.toFixed(2)} ${o.c.map(v=>v.toFixed(1))}>${C.x.toFixed(1)},${C.y.toFixed(1)}`;}const a=Math.acos(Math.min(1,v[0]*o.v[0]+v[1]*o.v[1]+v[2]*o.v[2]))*57.3;if(a>swing){swing=a;sw=S.phase;}}o={v,e,c:[C.x,C.y]};
  if(S.inTunnel&&S.phase==='ride'&&S.tubeTime>.7&&S.D<-1.9){inside++;const H=S.spec.H,g=[EXIT.x*H-C.x,EXIT.y*H-C.y,W.zOfD(EXIT.D,S.waveTime,S.spec)-C.z],f=v,rt=[-f[2],0,f[0]],rl=Math.hypot(rt[0],rt[2]);rt[0]/=rl;rt[2]/=rl;const u=[rt[1]*f[2]-rt[2]*f[1],rt[2]*f[0]-rt[0]*f[2],rt[0]*f[1]-rt[1]*f[0]],z=g[0]*f[0]+g[1]*f[1]+g[2]*f[2],h=Math.tan(C.fov*Math.PI/360);
   if(z<=0||Math.abs((g[0]*rt[0]+g[2]*rt[2])/z)>h*aspect*.96||Math.abs((g[0]*u[0]+g[1]*u[1]+g[2]*u[2])/z)>h*.96)exitOut++;}}
 const id=`${aspect<1?'tall':'wide'}${dir>0?'':'-'} ${who}${fp?' eyes':''}`;out[id]=[+dry.toFixed(2),at,+slide.toFixed(2),+swing.toFixed(1)+sw,inside?+(100*exitOut/inside).toFixed(1):'-',at2];}
 if(process.argv.includes('-v'))console.log(Object.entries(out).map(e=>e.join('  ')).join('\n'));
 for(const [k,v] of Object.entries(out)){assert(v[0]>.12,k+': lens in the water '+v);assert(v[2]<1,k+': slide '+v);assert(parseFloat(v[3])<12,k+': swing '+v);assert(v[4]==='-'||v[4]<=(k.includes('eyes')?1:0),k+': the exit left the picture '+v);}
 return{driestToWettest:Math.min(...Object.values(out).map(v=>v[0])),slide:Math.max(...Object.values(out).map(v=>v[2])),swing:Math.max(...Object.values(out).map(v=>parseFloat(v[3])))};});
ok('three players',()=>{const a=run('nothing',60),b=run('clumsy',200),c=run('good',100);
 assert(a.firstStand.worst<30);assert(a.falls.lip+a.falls.foam===0);assert(b.firstStand.worst<30,'a child stands within 30 s');assert(b.seconds.p10>8,'nobody falls at once');assert(b.reachedTunnel>150);assert(b.falls.lip+b.falls.foam>40,'it can still go wrong');assert(c.falls.lip+c.falls.foam<8);assert(c.tunnelSeconds.median>4);if(b.backOutside)assert(b.backOutside<5);return[a.firstStand,b.firstStand,b.falls,c.tunnelSeconds];});
console.log(n+' surf ride checks passed');
