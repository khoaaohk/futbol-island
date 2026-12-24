// The way from one wave to the next (Dec 23 2026): no cut, no swing, nothing that jumps. node tests/surf-seam.cjs [-v] [one=behind,wide,1,good]
const assert=require('assert');const {load}=require('../scripts/surf/bundle.cjs');
const W=load('lib/surf/waveShape.ts'),{createRideSim}=load('lib/surf/rideSim.ts'),{createRideCamera}=load('lib/surf/rideCamera.ts'),{createDuckCamera}=load('lib/surf/duckCamera.ts'),{floorOf}=load('lib/surf/duckSim.ts'),{PLAYERS,rng}=require('../scripts/surf/players.cjs');
const VIEWS=['behind','side','close','eyes'],SIZE={wide:1190/660,tall:390/760},LONG=process.argv.includes('-v'),ONE=process.argv.find(a=>a.startsWith('one='))?.slice(4).split(',');
const FREE=new Set(['sit','paddle','kickout']),deg=57.2958;
/** Everything that moves too fast between two pictures goes in here: what, how much, where. */
function watch(view,shape,dir,who,seconds,seed,note){
 const sim=createRideSim({seed,spec:{...W.WAVE_PRESETS.green,dir}}),S=sim.state,cam=createRideCamera(),lens=createDuckCamera(),C=cam.view,p=PLAYERS[who==='taps'?'good':who](rng(3)),aspect=SIZE[shape];S.ball=sim.mates.ball;cam.setView(VIEWS.indexOf(view));
 let o=null,t=0,turnV=null;const far={};
 for(let i=0;i<60*seconds;i++){t+=1/60;for(let k=0;k<2;k++){const free=S.phase==='sit'||S.phase==='paddle'||S.phase==='kickout';sim.step(who==='taps'&&free&&!(S.eta<1.7&&S.eta>-1&&!S.letGo)?{x:0,y:0,hold:(t%.25)<.12}:p(S));}
  cam.update(S,1/60,aspect,false);const dry_=[C.lx-C.x,C.ly-C.y,C.lz-C.z];lens.update(C,S,1/60,aspect,false,-floorOf(S.spec.H),true);const wet=lens.under||lens.veil>0;if(process.env.AT&&Math.abs(t-process.env.AT)<.05)console.log(t.toFixed(2),S.phase,'y',C.y.toFixed(3),'x',(C.x-S.pos.x).toFixed(2),'look',dry_.map(v=>v.toFixed(3)).join(),'P',S.pos.y.toFixed(2),'eta',S.eta.toFixed(1),'fov',C.fov.toFixed(1));
  const Q=S.sea,H=S.spec.H,run=S.seaX,yaw=Math.atan2(C.lx-C.x,C.lz-C.z)*deg,tilt=Math.asin(C.ly-C.y)*deg,
   n={wet,phase:S.phase,wave:S.waveNo,no:Q.no,yaw,tilt,lens:[C.x-S.pos.x,C.y-S.pos.y,C.z-S.pos.z],you:[S.pos.x+run,S.pos.y,S.pos.z],th:S.th*deg,D:S.D,x:S.x,
    mates:sim.mates.all.map(m=>({p:[m.pos.x+run,m.pos.y,m.pos.z],seen:m.seen,under:m.under})),
    // the seas behind: where the nearest three stand over the ground, how high, and where they break
    sea:[1,2,3].map(k=>({x:run-k*Q.gap,h:Q.heights[k-1],b:Q.first+(k-1)*Q.each+S.D*H})),here:{x:run,h:H*(1-Q.gone),b:S.D*H}};
  const free=o&&t>.3&&FREE.has(S.phase)&&FREE.has(o.phase)&&!S.below&&!wet&&!o.wet,at=`${view} ${shape} ${dir} ${who} ${t.toFixed(2)} ${S.phase} x${S.x.toFixed(0)}`,say=(what,v,most)=>{const a=note[what]??(note[what]={worst:0,at:'',over:0,frames:0});a.most=most;a.frames++;if(v>most){a.over++;if(LONG&&a.over<=6)console.log('  ',what,v.toFixed(2),at);}if(v>a.worst){a.worst=v;a.at=at;}};
  if(o&&C.cut&&FREE.has(S.phase))say('cut',1,0);
  if(free){const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])*60,turn=(((n.yaw-o.yaw+540)%360)-180)*60;
   const settle=S.phase==='kickout'||S.phase==='sit'||S.letGo||S.eta>4.6||S.eta<-.2;
   const eyes=view==='eyes'?' (your eyes: the head turns with the body)':'';say((settle?'lens turns after a ride, deg/s':'lens turns for the wave, deg/s')+eyes,Math.abs(turn),eyes?120:settle?36:62);if(turnV!==null)say('lens starts to turn, deg/s2'+eyes,Math.abs(turn-turnV)*60,eyes?900:500);say('lens tilts, deg/s'+eyes,Math.abs(n.tilt-o.tilt)*60,eyes?75:view==='side'?50/* down the back of a giant, seen from the side */:42);turnV=turn;
   say('lens round the surfer, m/s',d(n.lens,o.lens),10);say('surfer over the ground, m/s',d(n.you,o.you),W.waveSpeed(H)+S.spec.peelSpeed);say('surfer turns, deg/s',Math.abs(n.th-o.th)*60,150);
   n.mates.forEach((m,k)=>{if(m.seen>.05&&o.mates[k].seen>.05)say('friends over the ground, m/s',d(m.p,o.mates[k].p),W.waveSpeed(H)+S.spec.peelSpeed+3);const size=v=>Math.min(1,8*v.seen);let top=0;/* the water over this friend: under it nobody sees them come or go */for(let j=0;j<60;j++){const q=[0,0,0,0];W.sideView(W.dOfZ(m.p[2],S.waveTime,S.spec),j/59,S.spec,q);if(Math.abs(q[0]*H-(m.p[0]-run))<.35)top=Math.max(top,q[1]*H);}if(size(m)!==size(o.mates[k])&&m.p[1]+1.35-top>-.2||d(m.p,o.mates[k].p)>25){const f=[C.lx-C.x,C.lz-C.z],g=[m.p[0]-run-C.x,m.p[2]-C.z],a=Math.abs(Math.atan2(f[0]*g[1]-f[1]*g[0],f[0]*g[0]+f[1]*g[1])),half=Math.atan(Math.tan(C.fov/2/deg)*aspect);if(process.env.F)console.log(t.toFixed(2),k,S.x.toFixed(1),S.D.toFixed(2),m.seen.toFixed(2),o.mates[k].seen.toFixed(2),m.p.map((v,j)=>(v-o.mates[k].p[j]).toFixed(2)),m.p[1].toFixed(2));say('friends come and go in the picture',a<half+.1&&Math.hypot(...g)<60?1:0,0);}});
   // the change of wave: every sea is still where it was, as high as it was and breaks where it did
   const moved=n.wave!==o.wave;if(moved)assert(n.no===o.no+1,'a hard change of wave in the open: '+at);
   const now=moved?[n.here,n.sea[0],n.sea[1]]:n.sea,dist=k=>Math.max(8,Math.abs(now[k].x-n.you[0])),px=(m,k)=>Math.abs(m)/dist(k)/Math.tan(C.fov/2/deg)*(shape==='wide'?330:380);
   for(let k=0;k<3;k++){say('a wave grows or sinks, pixels a frame',px(.94*(now[k].h-o.sea[k].h),k),1.2);say('a wave comes, m/s',Math.abs(now[k].x-o.sea[k].x)*60,12+8*(k+1));say('its breaking point, m/s',Math.abs(now[k].b-o.sea[k].b)*60,60);}
   if(moved){say('the old wave is flat when it goes, m',o.here.h,.6);far[S.waveNo]=S.x;say('waits less than this for the next, s',S.x/W.waveSpeed(H),13);}
   else say('this wave sinks, m/s',Math.abs(n.here.h-o.here.h)*60,6);}
  if(!free)turnV=null;o=n;}
 return S;}
const note={},t0=Date.now();
for(const view of VIEWS)for(const shape of ['wide','tall'])for(const dir of [1,-1])for(const who of ['good','taps','clumsy','nothing']){if(ONE&&ONE.some((v,i)=>v&&v!==[view,shape,String(dir),who][i]))continue;watch(view,shape,dir,who,LONG||ONE?240:150,who==='clumsy'?8:5,note);}
let bad=0;for(const [k,v] of Object.entries(note)){const over=v.over>0;if(over)bad++;console.log(over?'NO':'ok',k,'worst',+v.worst.toFixed(2),'most',+v.most.toFixed(2),over?`in ${v.over} of ${v.frames} pictures`:'',v.at);}
console.log((Date.now()-t0)+' ms');assert(!bad,bad+' things jump');
