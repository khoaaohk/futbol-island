// PLAY-SNAGS4 (Dec 7 2026): "never worse than live" for the walking collision response. 2,000 random walks on the real comic island
// (baked colliders + pocket bridges, the real rooftop / stair surface model: rooftopTravel.update), each run twice from the same start
// with the same stick: once with the LIVE collision code (lib/town/simulation.ts as at 6d6522848 = origin/main rc-25) and once with
// this branch's. A walk is WORSE when the new code
//   (a) ends > 1.5 m from where live ends AND made less forward progress than live (by > 0.25 m), or
//   (b) climbs > 0.5 m higher than live did (slid onto a stair / stand live walks past), or
//   (c) rocks (3+ reversals of a > 1 cm per-frame step under a held stick) where live does not.
// Starts: 70% 1.5-5 m from a random collider (bins, posts, benches, walls: where the response matters), 30% anywhere on the island;
// only on open ground (not on a roof, not blocked). Stick: half 8-way (multiples of 45°), half analogue (any angle), held for 6 s at
// 30 fps. The count of WORSE walks is pinned (CEILING); every remaining case is listed in PLAY-SNAGS4-DEC7.md.
// N=<walks> SEED=<n> OUT=<file.json> to change the run / dump every flagged walk.
const assert=require('node:assert/strict'),path=require('path'),{execFileSync}=require('child_process');
const base=path.resolve(__dirname,'..');
const LIVE_REV='6d6522848',SIM='lib/town/simulation.ts';
const CEILING=+(process.env.CEILING??4);// PLAY-SNAGS4: 4 at SEED 20261207, all 'climb': the new code gets past a dead-on stop live never leaves and walks on straight up a slope / stair ahead (lateral <= 1.14 m)
const N=+(process.env.N||2000),SEED=+(process.env.SEED||20261207),SECS=6,FPS=30;
(async()=>{
 const {loadIslandWorld}=require(base+'/scripts/island-world-load.cjs');
 const liveSrc=execFileSync('git',['show',LIVE_REV+':'+SIM],{cwd:base,encoding:'utf8',maxBuffer:1<<26});
 const make=async sources=>{const r=await loadIslandWorld(base,{search:'?look=comic',sources});const {L,world,obstacles}=r;
  const {createRooftopTravel}=L('lib/town/rooftopTravel.ts');
  const t=createRooftopTravel([...world.buildings,...world.walkSurfaces],obstacles,{x:0,z:0},world.roofObstacles,()=>0,world.landingExclusions,world.canopies);
  return {S:L(SIM),V:L('lib/town/venues.ts'),t,obstacles};};
 const NEW=await make(),OLD=await make({[SIM]:liveSrc});
 assert.equal(NEW.obstacles.length,OLD.obstacles.length,'same colliders both runs');
 let s=SEED>>>0;const rnd=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};
 const S=NEW.S,obs=NEW.obstacles,props=obs.filter(o=>o.w<6&&o.d<6&&!o.pocket),B=S.ISLAND_BOUNDS;
 const ground=(x,z)=>{if(S.blocked(x,z,obs,.45))return false;NEW.t.reset(x,z);return NEW.t.state.height<=NEW.V.fieldSurfaceHeight(x,z)+.05;};
 function run(G,x,z,dx,dz){const p={x,z},v={x:0,z:0},t=G.t;t.reset(x,z);const h0=t.state.height;let hi=h0,osc=0,px=x,pz=z,lx=0,lz=0;
  for(let f=0;f<SECS*FPS;f++){t.update(1/FPS,p,v,{x:dx,z:dz,sprint:false},'walk');const sx=p.x-px,sz=p.z-pz;px=p.x;pz=p.z;
   if(Math.hypot(sx,sz)>.01&&Math.hypot(lx,lz)>.01&&sx*lx+sz*lz<0)osc++;lx=sx;lz=sz;if(!t.state.falling)hi=Math.max(hi,t.state.height);}
  return {x:p.x,z:p.z,prog:(p.x-x)*dx+(p.z-z)*dz,climb:hi-h0,osc};}
 const worse=[];let tried=0,done=0;
 while(done<N&&tried<N*50){tried++;let x,z;
  if(rnd()<.7){const o=props[Math.floor(rnd()*props.length)],a=rnd()*Math.PI*2,r=Math.max(o.w,o.d)/2+1.5+rnd()*3.5;x=o.x+Math.cos(a)*r;z=o.z+Math.sin(a)*r;}
  else{x=B.minX+rnd()*(B.maxX-B.minX);z=B.minZ+rnd()*(B.maxZ-B.minZ);}
  const eight=rnd()<.5,a=eight?Math.floor(rnd()*8)*Math.PI/4:rnd()*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a);
  if(!ground(x,z))continue;done++;
  const o=run(OLD,x,z,dx,dz),n=run(NEW,x,z,dx,dz),apart=Math.hypot(n.x-o.x,n.z-o.z),why=[];
  if(apart>1.5&&n.prog<o.prog-.25)why.push('progress');if(n.climb>o.climb+.5)why.push('climb');if(n.osc>=3&&o.osc<3)why.push('rock');
  if(why.length)worse.push({i:done,why:why.join('+'),start:[+x.toFixed(2),+z.toFixed(2)],dir:[+dx.toFixed(3),+dz.toFixed(3)],eight,old:o,new:n,apart:+apart.toFixed(2)});}
 // Same-path checks (new == live within PATH_EPS every frame): the two Drip FC concourse walks past the bin / post cluster (PLAY-SNAGS3: the
 // new code slid the walker round its north side up the stand's stairs to 6.45 m), both ways, and 20 glancing approaches (30-70° off
 // straight on) to lone small boxes across the island: a glancing touch keeps live's face slide exactly.
 const PATH_EPS=.03;
 function trail(G,x,z,dx,dz,frames){const p={x,z},v={x:0,z:0},t=G.t;t.reset(x,z);const out=[];for(let f=0;f<frames;f++){t.update(1/FPS,p,v,{x:dx,z:dz,sprint:false},'walk');out.push([p.x,p.z,t.state.height]);}return out;}
 const same=(name,x,z,dx,dz,frames)=>{const a=trail(OLD,x,z,dx,dz,frames),b=trail(NEW,x,z,dx,dz,frames);let dev=0,dh=0;for(let f=0;f<frames;f++){dev=Math.max(dev,Math.hypot(a[f][0]-b[f][0],a[f][1]-b[f][1]));dh=Math.max(dh,Math.abs(a[f][2]-b[f][2]));}
  assert.ok(dev<=PATH_EPS&&dh<=.05,`${name}: new leaves live's path by ${dev.toFixed(3)} m / ${dh.toFixed(2)} m height`);return {a,b,dev};};
 let sameN=0;
 for(const z of [-58.48,-6.48]){
  const east=same('concourse east z'+z,-272.6,z,1,0,90),west=same('concourse west z'+z,-265.6,z,-1,0,90);sameN+=2;
  assert.ok(east.b[89][0]>-265.9&&Math.max(...east.b.map(q=>q[2]))<5,'concourse z'+z+': east walk gets past the bins on the concourse ('+east.b[89].map(q=>q.toFixed(2))+')');
  assert.ok(west.b[89][0]<-272.3,'concourse z'+z+': west walk gets past');}
 // The play test's own way of walking them (PLAY-SNAGS3 play.cjs): 8-way keys at a camera yaw Y (+k*45°), the key nearest the goal (10°
 // hysteresis), up to 30 s; Y 0-44° in 2° steps, both spots, both ways (92 walks). The new code never climbs the stand where live does
 // not (+0.5 m) and arrives wherever live arrives. (c10860d45 failed this: Y10-16 eastbound climbed to 7.0 m and stopped.)
 function steer(G,fx,z0,tx,Y){const p={x:fx,z:z0},v={x:0,z:0},t=G.t;t.reset(fx,z0);let hi=0,key=-1,f=0;
  for(;f<900;f++){if(Math.hypot(tx-p.x,z0-p.z)<.5)break;const g=Math.atan2(z0-p.z,tx-p.x);let best=-1,bd=9;for(let k=0;k<8;k++){const a=(Y+45*k)*Math.PI/180;let d=Math.abs(Math.atan2(Math.sin(g-a),Math.cos(g-a)));if(k===key)d-=10*Math.PI/180;if(d<bd){bd=d;best=k;}}key=best;
   const a=(Y+45*key)*Math.PI/180;t.update(1/FPS,p,v,{x:Math.cos(a),z:Math.sin(a),sprint:false},'walk');hi=Math.max(hi,t.state.height);}
  return {arrived:f<900,hi};}
 let steerN=0,steerNew=0,steerLive=0;for(const z0 of [-58.48,-6.48])for(const [fx,tx] of [[-272.6,-265.6],[-265.6,-272.6]])for(let Y=0;Y<45;Y+=2){
  const o=steer(OLD,fx,z0,tx,Y),n=steer(NEW,fx,z0,tx,Y);steerN++;steerNew+=n.arrived;steerLive+=o.arrived;
  assert.ok(n.hi<=o.hi+.5,`concourse z${z0} from ${fx} yaw ${Y}: climbs to ${n.hi.toFixed(2)} (live ${o.hi.toFixed(2)})`);
  assert.ok(n.arrived||!o.arrived,`concourse z${z0} from ${fx} yaw ${Y}: live arrives, new does not`);}
 console.log(`walk-regress: concourse play-test walks ${steerN}: new arrives ${steerNew}, live ${steerLive}`);
 // CONCOURSE (Dec 7 2026, rc-26 browser play test): eastbound past the corner post the walker went round it onto the stand stair's two
 // low treads and stepped off their side: its circle 0.32 m into the treads above (solid from the concourse), centre 2 mm off their face,
 // the push out (0.328 m) was over the radius and refused: STUCK at (-268.66,-57.51) / (-268.66,-5.51); a hair further out live popped
 // 0.34 m. Pinned: both stands, both ways, camera yaw -20..+20° (8), 3 lateral starts, 8-way keys + the play test's 1 s steer when
 // stopped, at 30 and 60 fps: every walk arrives, no tick moves the walker > 0.3 m, never above that stair's top tread (6.45 m: a walk starting 0.4 m toward the stair goes up its edge at 30 fps, as live does).
 function harness(G,fx,fz,tx,tz,Y,fps){const p={x:fx,z:fz},v={x:0,z:0},t=G.t;t.reset(fx,fz);let cur=-1,f=0,stops=0,aside=0,hist=[],maxJ=0,hi=0;
  const kd=k=>{const a=(Y+45*k)*Math.PI/180;return [Math.cos(a),Math.sin(a)];},n=23*fps;
  for(;f<n;f++){const dx=tx-p.x,dz=tz-p.z,l=Math.hypot(dx,dz);if(l<1)break;
   if(aside>0)aside--;else{hist.push([f,p.x,p.z]);const old=hist.find(h=>f-h[0]<=2*fps);
    if(hist.length>3&&f-hist[0][0]>2.2*fps&&old&&Math.hypot(p.x-old[1],p.z-old[2])<.4){stops++;cur=((cur<0?0:cur)+(stops&1?2:6))%8;aside=fps;hist=[];}
    else{let best=-1,bd=-2;for(let k=0;k<8;k++){const [a,b]=kd(k),d=(a*dx+b*dz)/l;if(d>bd){bd=d;best=k;}}if(cur>=0){const [a,b]=kd(cur);if((a*dx+b*dz)/l>Math.cos(35*Math.PI/180))best=cur;}cur=best;}}
   const [ix,iz]=kd(cur),px=p.x,pz=p.z;t.update(1/fps,p,v,{x:ix,z:iz,sprint:false},'walk');hi=Math.max(hi,t.state.height);maxJ=Math.max(maxJ,Math.hypot(p.x-px,p.z-pz));}
  return {arrived:f<n,maxJ,hi,end:[+p.x.toFixed(2),+p.z.toFixed(2)]};}
 let concN=0;for(const fps of [30,60])for(const zc of [-58.48,-6.48])for(const off of [-.4,0,.4])for(const [fx,tx] of [[-272.6,-265.6],[-265.6,-272.6]])for(let i=0;i<8;i++){const Y=-20+i*40/7;
  const r=harness(NEW,fx,zc+off,tx,zc+off,Y,fps),tag=`concourse ${fx<tx?'E':'W'} z${(zc+off).toFixed(2)} yaw ${Y.toFixed(1)} ${fps} fps`;concN++;
  assert.ok(r.arrived,`${tag}: stuck at ${r.end}`);assert.ok(r.maxJ<=.3,`${tag}: jumps ${r.maxJ.toFixed(3)} m`);assert.ok(r.hi<=6.5,`${tag}: climbs to ${r.hi.toFixed(2)}`);}
 console.log(`walk-regress: CONCOURSE pinned ${concN} walks (2 stands x 2 ways x 8 yaws x 3 starts x 30/60 fps): all arrive, no jump > 0.3 m, never above the stair (6.45 m)`);
 const lone=props.filter(o=>!o.cornerRadius&&o.w<=S.SMALL_BOX&&o.d<=S.SMALL_BOX&&!obs.some(q=>q!==o&&Math.hypot(Math.max(0,Math.abs(q.x-o.x)-(q.w+o.w)/2),Math.max(0,Math.abs(q.z-o.z)-(q.d+o.d)/2))<2.5));
 let glance=0;for(let k=0;k<400&&glance<20;k++){const o=lone[Math.floor(rnd()*lone.length)],ax=Math.floor(rnd()*4),nx=[1,-1,0,0][ax],nz=[0,0,1,-1][ax];
  const off=(rnd()*2-1)*.8,half=nx?o.d/2:o.w/2,fx=o.x+nx*((nx?o.w:o.d)/2+.33)+(nx?0:off*half),fz=o.z+nz*((nz?o.d:o.w)/2+.33)+(nz?0:off*half);
  const ang=(30+rnd()*40)*Math.PI/180*(rnd()<.5?-1:1),c=Math.cos(ang),s2=Math.sin(ang),hx=-nx*c- -nz*s2,hz=-nz*c+ -nx*s2;// -normal turned by ang
  const sx=fx-hx*2.5,sz=fz-hz*2.5;if(!ground(sx,sz))continue;same(`glancing ${(ang*180/Math.PI).toFixed(0)}° at ${o.w.toFixed(2)}x${o.d.toFixed(2)} @${o.x.toFixed(1)},${o.z.toFixed(1)}`,sx,sz,hx,hz,75);glance++;sameN++;}
 assert.equal(glance,20,'20 glancing approaches');
 // The fountain-plaque cup in the town square (PLAY-SNAGS3: +-3 cm rocking for ~0.5 s): pushed into from 34 headings, the walker comes to rest.
 let cupRock=0;for(const side of [-1,1])for(let a=-80;a<=80;a+=10){const cx=82.5+side*.87,cz=-33.4,an=Math.atan2(-1,-side)+a*Math.PI/180,dx=-Math.cos(an),dz=-Math.sin(an);
  const t=trail(NEW,cx-dx*3,cz-dz*3,dx,dz,120);let osc=0;for(let f=2;f<t.length;f++){const ax=t[f][0]-t[f-1][0],az=t[f][1]-t[f-1][1],bx=t[f-1][0]-t[f-2][0],bz=t[f-1][1]-t[f-2][1];if(Math.hypot(ax,az)>.005&&Math.hypot(bx,bz)>.005&&ax*bx+az*bz<0)osc++;}
  if(osc>=2)cupRock++;}
 assert.equal(cupRock,0,'fountain-plaque cup: no rocking');
 console.log(`walk-regress: ${sameN} same-path walks (4 concourse + 20 glancing) within ${PATH_EPS} m of live; fountain-plaque cup 34 pushes, rocking ${cupRock}`);
 if(process.env.OUT)require('fs').writeFileSync(process.env.OUT,JSON.stringify(worse,null,1));
 for(const w of worse.slice(0,40))console.log('WORSE',w.why,'start',w.start.join(','),'dir',w.dir.join(','),'old',w.old.prog.toFixed(2),w.old.climb.toFixed(2),w.old.osc,'new',w.new.prog.toFixed(2),w.new.climb.toFixed(2),w.new.osc,'apart',w.apart);
 console.log(`walk-regress: ${done} walks (${tried} starts tried), worse than live ${worse.length} (ceiling ${CEILING})`);
 assert.equal(done,N,'enough walkable starts');
 assert.ok(worse.length<=CEILING,`worse than live: ${worse.length} > ${CEILING}`);
})().catch(e=>{console.error(e);process.exit(1);});
