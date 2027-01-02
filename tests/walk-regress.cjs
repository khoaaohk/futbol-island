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
// FIX-1221B (Dec 21 2026): BASELINE RE-PINNED, not reseeded. FIX-1221 took the konbini car-park wheel stops' 3 colliders out (world.ts),
// which shifts the seeded prop picks (same SEED, same rules). The new picks met two divergences that are already on live (origin/main),
// both from INTENDED walk changes made after LIVE_REV (bisected with the sim + row slide of every walk commit since 6d6522848):
//   - glancing 33° at the lone 0.38 m post @326.8,95.3 (and 30° at the roof post @579.0,-145.5): from a07ca051c / 37aea75ba (PLAY-SNAGS2/4,
//     Dec 7: a small box met on its corner is slid round). Live stops DEAD on the post's corner (327.33,95.62 from frame 30); the current
//     code slides round it and walks on (322.67,95.61, 4.66 m further). Kept pinned: new must make >= live's progress, no higher.
//   - 'progress' walk from 74.95,-49.89 NW: from ade898dae (RC-34, Dec 9: short turned rows, the café bench cells, are gone round). The
//     walker now goes round the café cells and ends held in the closed inside corner of the 2.5x2.8 box @63.3,-41 and the 0.6 m box
//     @64.7,-39.1 (0.2 m apart: no way through) at 64.88,-39.73; live was deflected west of that box earlier. No stick, slide or pass-through.
//   So CEILING 4 -> 5 and these two cases are named below (any OTHER glance off live's path, or any other non-climb worse walk, still fails).
// GROUND-FIX (Dec 22 2026): a third named glance, the post of a market stall @233.0,144.6 (12 cm, farmersMarket.ts). Until ee50d665b the whole
//   stall was one 7 x 6 m box; now each post has its own, turned by 5 degrees (22 x 16 cm). LIVE_REV does not know turned boxes and walks along
//   the upright envelope: 2 cm beside today's path at the post, 9 cm after it. 4 m on, both meet the row of 0.75 m boxes @237.9,143.4: live
//   stops dead there, today's code slides along the row (WALK-STOPS, Dec 9), hence the 0.57 m. 210 walks past this post from all sides: no jump,
//   no step back, stopped dead 3 times (head-on), live 24 times.
// TESTS (Jan 1 2027): a fourth named glance, the same turned post of the stall's twin @233.0,177.4 (23 x 18 cm). It stands on live too; the seeded picks met it
//   only now, as four boxes before it in the list are gone (two torches of West Beach, a sign and two round things of the lawns on paving). From 24 frames on the walker goes 3.7 cm beside the upright
//   envelope's path and passes sooner: 8.71 m made against 8.43, on the same flat ground. The branch and live (908ae5730) walk it the same.
// GROUND-FIX + NOTCH-WALK (Dec 22 2026): 21 random walks end elsewhere than LIVE_REV's for a reason, each looked at next to the release before
//   (874541e57) and named in REASON below; the ceiling for all others stays 5. None stands on a thing: every one keeps to the natural ground for the
//   whole walk (checked here). They climb because they get further up a hill or go round a thing on its uphill side, or they get less far because what
//   is drawn in their way is solid now. A named walk that gets half a metre less far, or higher, than on Dec 22 fails again.
const assert=require('node:assert/strict'),path=require('path'),{execFileSync}=require('child_process');
const base=path.resolve(__dirname,'..');
const LIVE_REV='6d6522848',SIM='lib/town/simulation.ts';
const CEILING=+(process.env.CEILING??5);/* FIX-1221B: +1 = the RC-34 café-cells walk (header) */// TESTS-TRIAGE Dec 9 2026: back to 4 (the row zig-zag at 222.27,-199.77 is gone: the row slide now sees the row from a notch, osc 0, progress 2.22 m vs live 1.47). RC-34 Dec 9 2026: kept at 5, the 5th case pinned. WALK-STOPS Dec 9 2026: 5 = the 4 PLAY-SNAGS4 climbs + one zig-zag ("rock") along the 0.75 m row at (222.3..223.7,-200..-202) beside a roof prop, new makes MORE progress (2.26 vs 1.47 m); PLAY-SNAGS4: 4 at SEED 20261207, all 'climb': the new code gets past a dead-on stop live never leaves and walks on straight up a slope / stair ahead (lateral <= 1.14 m)
const N=+(process.env.N||2000),SEED=+(process.env.SEED||20261207),SECS=6,FPS=30;
(async()=>{
 const {loadIslandWorld}=require(base+'/scripts/island-world-load.cjs');
 const liveSrc=execFileSync('git',['show',LIVE_REV+':'+SIM],{cwd:base,encoding:'utf8',maxBuffer:1<<26});
 const make=async sources=>{const r=await loadIslandWorld(base,{search:'?look=comic'+(process.env.STADIUM2==='1'?'&lag_stadium2=1':'')/* stadium2-land: STADIUM2=1 = the switch-on island */,sources});const {L,world,obstacles}=r;
  const {createRooftopTravel}=L('lib/town/rooftopTravel.ts');
  const t=createRooftopTravel([...world.buildings,...world.walkSurfaces],obstacles,{x:0,z:0},world.roofObstacles,()=>0,world.landingExclusions,world.canopies);
  const RS=sources?null:L('lib/town/rowSlide.ts');if(RS)RS.installRowSlide();
  return {L,S:L(SIM),V:L('lib/town/venues.ts'),FC:L('lib/town/fieldCollision.ts'),RS,t,obstacles,scene:r.scene};};
 const NEW=await make(),OLD=await make({[SIM]:liveSrc});
 assert.equal(NEW.obstacles.length,OLD.obstacles.length,'same colliders both runs');
 let s=SEED>>>0;const rnd=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};
 const steps=o=>o.x===608&&Math.abs(o.z+116.7)<.01;// the pavilion's steps (GROUND-CAM-3, Dec 23 2026): left out of the draws, or every random walk below would be another one
 const S=NEW.S,obs=NEW.obstacles;
 // GROUND-4 (Dec 23 2026): the walks are drawn at random from the island's boxes, so 14 new ones (the quest boards) would swap all 2,000 walks for others and the
 // named ones could not be checked. They are drawn from the boxes as they were before; walked on the island as it is.
 const is=(o,x,z,w)=>Math.abs(o.x-x)<.01&&Math.abs(o.z-z)<.01&&Math.abs(o.w-w)<.01;
 // SURF-ISLE (Dec 23 2026): bug round B took away a tree, three posts and two pocket bridges and moved a lamp and a post by 2 m, which again swapped all 2,000 walks. The walks are
 // drawn from the list as it was in 21cfbfa0d (same boxes, same order). The 22 walks flagged before this end on that release at the same spot and height to 1 cm.
 // LAWNS (Dec 29 2026, lib/town/lawnLife.ts): the palms, trees and bushes on the lawns are left out of the draws too; the walks meet them like everything else.
 const lawn=new Set();NEW.scene.traverse(o=>{for(const q of o.userData?.lawnSolids??[])lawn.add(q);});assert.ok(lawn.size>60&&[...lawn].every(q=>obs.includes(q)),'the lawns\' boxes');
 const was=obs.filter(o=>!lawn.has(o)&&!is(o,-24.1,-215.3,.6)&&!is(o,131,-105.875,.38));assert.equal(was.length,obs.length-lawn.size-2,'the two moved boxes');
 for(const [i,o] of [[51,{x:-8,z:-48,w:.56,d:.56,cornerRadius:.28,trunk:true}],[1665,{x:-22.5,z:-215.2,w:.6,d:.6}],[1865,{x:229.2,z:190.5,w:.4000000000000001,d:.4000000000000001}],[2214,{x:-131.6,z:49.2,w:.5,d:.5}],
  [3828,{x:131,z:-103.875,w:.38,d:.38}],[4003,{x:131.496,z:-103.934,w:.672,d:.263,pocket:true}],[4106,{x:229.2,z:190.962,w:.4,d:.584,pocket:true}]])was.splice(i,0,o);
 const boards=NEW.L('lib/town/jobs/jobCatalog.ts').JOBS.map(j=>j.board),draw=was.filter(o=>!is(o,116,-226.2,.24)&&!(Math.max(o.w,o.d)>2.9&&boards.some(b=>is(o,b.x,b.z,o.w))));
 {const i=draw.findIndex(o=>is(o,114.8,-225.2,.81)),k=draw.findIndex(o=>is(o,573.9,-90.2,.179));assert.ok(i>0&&k>0&&draw.length===was.length-15,'the boxes changed on Dec 23');draw[k]={x:574.4,z:-90.32,w:1.44,d:.48,noCam:true};draw.splice(i,0,{x:116,z:-226.2,w:.3693171,d:.3693171});}
 const props=draw.filter(o=>o.w<6&&o.d<6&&!o.pocket&&!steps(o)),B=S.ISLAND_BOUNDS;
 const ground=(x,z)=>{if(S.blocked(x,z,draw,.45))return false;NEW.t.reset(x,z);return NEW.t.state.height<=NEW.V.fieldSurfaceHeight(x,z)+.05;};
 function run(G,x,z,dx,dz){const p={x,z},v={x:0,z:0},t=G.t;t.reset(x,z);const h0=t.state.height;let hi=h0,osc=0,px=x,pz=z,lx=0,lz=0,off=0;/* off: the highest above the natural ground */
  for(let f=0;f<SECS*FPS;f++){t.update(1/FPS,p,v,{x:dx,z:dz,sprint:false},'walk');const sx=p.x-px,sz=p.z-pz;px=p.x;pz=p.z;
   if(Math.hypot(sx,sz)>.01&&Math.hypot(lx,lz)>.01&&sx*lx+sz*lz<0)osc++;lx=sx;lz=sz;if(!t.state.falling){hi=Math.max(hi,t.state.height);off=Math.max(off,t.state.height-G.V.fieldSurfaceHeight(p.x,p.z));}}
  return {x:p.x,z:p.z,prog:(p.x-x)*dx+(p.z-z)*dz,climb:hi-h0,osc,off};}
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
  const known=KNOWN_SLIDE.find(k=>name.endsWith('@'+k));
  if(known&&dev>PATH_EPS){const pr=q=>(q[0]-x)*dx+(q[1]-z)*dz,la=a[frames-1],lb=b[frames-1];knownHit.push(known);
   assert.ok(pr(lb)>=pr(la)-.05&&Math.max(...b.map(q=>q[2]))<=Math.max(...a.map(q=>q[2]))+.05,`${name}: slid round (known) but made less progress / climbed (new ${pr(lb).toFixed(2)} live ${pr(la).toFixed(2)})`);return {a,b,dev};}
  assert.ok(dev<=PATH_EPS&&dh<=.05,`${name}: new leaves live's path by ${dev.toFixed(3)} m / ${dh.toFixed(2)} m height`);return {a,b,dev};};
 // FIX-1221B: posts whose glancing walk meets the corner and is slid round by PLAY-SNAGS2/4 (header): off live's path only by going further.
 const KNOWN_SLIDE=['326.8,95.3','579.0,-145.5','233.0,144.6'/* GROUND-FIX (header) */,'233.0,177.4'/* TESTS Jan 1 2027 (header) */],knownHit=[];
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
 const lone=props.filter(o=>!o.cornerRadius&&o.w<=S.SMALL_BOX&&o.d<=S.SMALL_BOX&&!draw.some(q=>q!==o&&!steps(q)&&Math.hypot(Math.max(0,Math.abs(q.x-o.x)-(q.w+o.w)/2),Math.max(0,Math.abs(q.z-o.z)-(q.d+o.d)/2))<2.5));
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
 console.log(`walk-regress: ${sameN} same-path walks (4 concourse + 20 glancing) within ${PATH_EPS} m of live (${knownHit.length} known corner slides past a post, further than live: ${knownHit.join(' ')}); fountain-plaque cup 34 pushes, rocking ${cupRock}`);
 // WALK-STOPS (Dec 9 2026). (1) Rows: diagonal chains of equal boxes (post fences, turned benches / planters baked into cells): a walker
 // blocked by one row's boxes slides along the row's line (rowSlide). Pinned: every row on the island, both sides, both ways, 20/35° to the
 // line: the walk never enters a collider and is never worse than with the row slide off (stops), and the café's turned cells + the ferry
 // ramp's post fence keep the walker moving (the two XS spots); straight at each row's middle the walker never gets through it.
 const G=new Map(),gk=(x,z)=>Math.floor(x/4)+':'+Math.floor(z/4);for(const o of obs){const k=gk(o.x,o.z);(G.get(k)||G.set(k,[]).get(k)).push(o);}
 const local=o=>{const r=[];const cx=Math.floor(o.x/4),cz=Math.floor(o.z/4);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)r.push(...(G.get((cx+i)+':'+(cz+j))||[]));return r;};
 const seenRow=new Set(),rows=[];for(const o of obs){if(seenRow.has(o))continue;const r=NEW.RS.rowOf(o,local(o));if(!r)continue;for(const m of r.members)seenRow.add(m);rows.push(r);}
 function stopsOf(x,z,dx,dz,secs){const p={x,z},v={x:0,z:0},t=NEW.t;t.reset(x,z);let slow=0,n=0,inside=0;const h0=t.state.height;
  for(let f=0;f<secs*60;f++){const px=p.x,pz=p.z;t.update(1/60,p,v,{x:dx,z:dz,sprint:false},'walk');if(Math.abs(t.state.height-h0)<.05&&obs.some(o=>!o.stepAccess&&S.insideObstacle(p.x,p.z,o,.2)))inside++;
   const sp=Math.hypot(p.x-px,p.z-pz)*60;if(sp<.555&&f>20)slow++;else{if(slow>24)n++;slow=0;}}if(slow>24)n++;return {stops:n,inside,x:p.x,z:p.z};}
 let rowWalks=0,rowNew=0,rowOld=0,rowInside=0,rowInsideOld=0,rowThrough=0,rowRound=0;
 function crossOf(x,z,dx,dz,secs,r){const p={x,z},v={x:0,z:0},t=NEW.t;t.reset(x,z);const L=Math.sqrt(r.e2),ux=r.ex/L,uz=r.ez/L,nx=-uz,nz=ux,s0=Math.sign((x-r.ax)*nx+(z-r.az)*nz);let through=false,round=false;
  for(let f=0;f<secs*60;f++){const px=p.x,pz=p.z;t.update(1/60,p,v,{x:dx,z:dz,sprint:false},'walk');const a=(px-r.ax)*nx+(pz-r.az)*nz,b=(p.x-r.ax)*nx+(p.z-r.az)*nz;
   if(Math.sign(b)!==s0&&Math.sign(a)===s0){const k=a/(a-b),cx=px+(p.x-px)*k,cz=pz+(p.z-pz)*k,tl=(cx-r.ax)*ux+(cz-r.az)*uz;if(tl>=-.05&&tl<=L+.05)through=true;else round=true;}}
  return {x:p.x,z:p.z,through,round};}const insideEx=[],throughEx=[];
 for(const r of rows){const L=Math.sqrt(r.e2),ux=r.ex/L,uz=r.ez/L,nx=-uz,nz=ux,mx=r.ax+r.ex/2,mz=r.az+r.ez/2;
  for(const side of [1,-1]){
   for(const dir of [1,-1])for(const deg of [20,35]){const a=deg*Math.PI/180,hx=ux*dir*Math.cos(a)-nx*side*Math.sin(a),hz=uz*dir*Math.cos(a)-nz*side*Math.sin(a);
    const sx=mx+nx*side*(r.rho+.5)-hx*2.4,sz=mz+nz*side*(r.rho+.5)-hz*2.4;if(!ground(sx,sz))continue;
    const secs=Math.min(4,L/3.7+2);S.setRowSlide(null);const o=stopsOf(sx,sz,hx,hz,secs);NEW.RS.installRowSlide();const n=stopsOf(sx,sz,hx,hz,secs);
    rowWalks++;rowNew+=n.stops;rowOld+=o.stops;rowInside+=n.inside;rowInsideOld+=o.inside;if(n.inside>o.inside)insideEx.push(`${sx.toFixed(2)},${sz.toFixed(2)} h ${hx.toFixed(3)},${hz.toFixed(3)} new ${n.inside} off ${o.inside}`);}
   // straight at the middle from this side: still on this side after 3 s (never through the row)
   // RC-34 (Dec 9 2026): a short row (a turned bench <= 2 m) met dead-on is now gone ROUND (like a round collider), so the walker may end
   // on the far side: "through" = the walk crosses the row's line WITHIN the row's span (between its end boxes), never beside it.
   const sx=mx+nx*side*(r.rho+1.6),sz=mz+nz*side*(r.rho+1.6);if(ground(sx,sz)){const n=crossOf(sx,sz,-nx*side,-nz*side,3,r);S.setRowSlide(null);const o=crossOf(sx,sz,-nx*side,-nz*side,3,r);NEW.RS.installRowSlide();
    if(n.round)rowRound++;const thr=q=>q.through;if(thr(n)&&!thr(o)){rowThrough++;throughEx.push(`${sx.toFixed(2)},${sz.toFixed(2)} -> ${n.x.toFixed(2)},${n.z.toFixed(2)} (off ${o.x.toFixed(2)},${o.z.toFixed(2)}) row len ${Math.sqrt(r.e2).toFixed(2)}`);}}}}
 assert.ok(rows.length>=25,`rows found: ${rows.length}`);// frames whose centre is within 0.2 m-padded box of any collider at the start height (both arms: roofs / ramps / pocket bridges the
 // rooftop filter drops make most of it); the row slide must not add more than 5% to it
 assert.ok(rowInside<=rowInsideOld*1.05+5,`row walks inside a collider: ${rowInside} frames (row slide off ${rowInsideOld}) ${insideEx.slice(0,5).join(' ; ')}`);assert.equal(rowThrough,0,'a walk straight at a row gets past it where the row slide off does not: '+throughEx.join(' ; '));
 assert.ok(rowNew<=rowOld,`row walks: stops with the row slide ${rowNew} > without ${rowOld}`);
 console.log(`walk-regress: ROWS ${rows.length}: ${rowWalks} shallow walks, stops ${rowNew} (row slide off ${rowOld}), frames inside a collider ${rowInside} (off ${rowInsideOld}), through 0, dead-on walks gone round a short row ${rowRound}`);
 // The two XS spots. Café turned cells (70.6-71.4, -46.2..-47.4): along them both ways on the café side; ferry ramp post fence (235.8,200.4)-(235.1,203.5) east side.
 for(const [name,x,z,dx,dz,minD] of [['café cells NE->SW',72.6,-48.3,-.62,.78,1.6],['café cells SW->NE',69.6,-45.0,.62,-.78,1.6],['ramp fence N',237.5,199.0,-.87,.5,3.2],['ramp fence S',235.95,202.6,.21,-.98,2.5]]){
  const p={x,z},v={x:0,z:0};NEW.t.reset(x,z);for(let f=0;f<120;f++)NEW.t.update(1/60,p,v,{x:dx,z:dz,sprint:false},'walk');const d=Math.hypot(p.x-x,p.z-z);
  assert.ok(d>=minD,`${name}: walked ${d.toFixed(2)} m in 2 s (want >= ${minD})`);}
 // RC-34 (Dec 9 2026): the iPhone touch route to the café cells' far side (stick re-aimed at the goal every frame, as the touch stick is):
 // it stopped dead at (71.58,-46.23) (dead-on into the middle of the 1.5 m bench). From 36 starts round it + the stop spot: every walker
 // arrives, never stopped > 0.4 s, never inside a cell.
 {const G=[70.2,-47.3],cells=obs.filter(o=>Math.abs(o.x-71)<.6&&Math.abs(o.z+46.8)<.8&&Math.abs(o.w-.5)<.02&&!o.pocket);assert.ok(cells.length>=4,'café cells found');let bad=0,n=0;const ex=[];
  const starts=[[71.58,-46.23],[72.2,-45.6],[71.9,-46.6]];for(let a=0;a<360;a+=10)starts.push([71+Math.cos(a*Math.PI/180)*4,-46.8+Math.sin(a*Math.PI/180)*4]);
  for(const [x,z] of starts){if(S.blocked(x,z,obs,.33))continue;n++;const p={x,z},v={x:0,z:0};NEW.t.reset(x,z);let slow=0,stop=0,inside=0,ok=false;
   for(let f=0;f<20*60;f++){const dx=G[0]-p.x,dz=G[1]-p.z,d=Math.hypot(dx,dz);if(d<.6){ok=true;break;}const px=p.x,pz=p.z;NEW.t.update(1/60,p,v,{x:dx/d,z:dz/d,sprint:false},'walk');
    if(cells.some(o=>S.insideObstacle(p.x,p.z,o,0)))inside++;if(Math.hypot(p.x-px,p.z-pz)*60<.555&&f>20)slow++;else{if(slow>24)stop++;slow=0;}}
   if(!ok||stop||inside){bad++;ex.push(`${x.toFixed(2)},${z.toFixed(2)} ${ok?'':'not arrived '}stops ${stop} inside ${inside} end ${p.x.toFixed(2)},${p.z.toFixed(2)}`);}}
  assert.equal(bad,0,`café cells touch route: ${bad}/${n} ${ex.slice(0,4).join(' ; ')}`);console.log(`walk-regress: café cells touch route ${n} walkers, all arrive, 0 stops, 0 inside`);}
 // (2) Townsfolk: a walker dead into a standing body (game order: stepPlayer, then fieldCollision with the stick) gets round it.
 {let bad=0,n=0;const badEx=[];for(const [bx,bz] of [[74,-44],[94,-29],[91.5,-37.5],[100,-25]])for(let a=0;a<360;a+=45)for(const off of [0,.03]){const dx=Math.cos(a*Math.PI/180),dz=Math.sin(a*Math.PI/180),x=bx-dx*3.5-dz*off,z=bz-dz*3.5+dx*off;
   if(!ground(x,z))continue;const p={x,z},v={x:0,z:0};NEW.t.reset(x,z);let deep=0;for(let f=0;f<180;f++){NEW.t.update(1/60,p,v,{x:dx,z:dz,sprint:false},'walk');NEW.FC.pushOutCircle(p,v,bx,bz,.73,(a,b)=>!S.blocked(a,b,[],0),true,{x:dx*3.7,z:dz*3.7});if(Math.hypot(p.x-bx,p.z-bz)<.72)deep++;}
   // control: the same walk with no townsperson (a static collider in the line stops both: not counted)
   const c={x,z},cv={x:0,z:0};NEW.t.reset(x,z);for(let f=0;f<180;f++)NEW.t.update(1/60,c,cv,{x:dx,z:dz,sprint:false},'walk');if((c.x-bx)*dx+(c.z-bz)*dz<1)continue;
   n++;if((p.x-bx)*dx+(p.z-bz)*dz<1||deep){bad++;badEx.push(`body ${bx},${bz} dir ${a} off ${off} end ${p.x.toFixed(2)},${p.z.toFixed(2)} deep ${deep}`);}}
  assert.equal(bad,0,`townsperson dead-on: ${bad}/${n} walks did not get past (or went inside): ${badEx.join(' ; ')}`);console.log(`walk-regress: townsperson dead-on ${n} walks, all past`);}
 // (3) First-minute sweep: 16 straight lines x 60 m from the walk-start spawn (103,-20): only the 4 dead-on walls stop the walker.
 {let st=0;for(let i=0;i<16;i++){const a=i*Math.PI/8,dx=Math.cos(a),dz=Math.sin(a),p={x:103,z:-20},v={x:0,z:0};NEW.t.reset(103,-20);let slow=0;
   for(let f=0;f<20*60;f++){const px=p.x,pz=p.z;NEW.t.update(1/60,p,v,{x:dx,z:dz,sprint:false},'walk');if((p.x-103)*dx+(p.z+20)*dz>=60)break;const sp=Math.hypot(p.x-px,p.z-pz)*60;if(sp<.555&&f>20)slow++;else{if(slow>24)st++;slow=0;}}if(slow>24)st++;}
  assert.ok(st<=4,`spawn sweep: ${st} stops > 4`);console.log(`walk-regress: spawn sweep 16 x 60 m: ${st} stops (the 4 dead-on walls: 90° building, 180° 1.2 m box, 247.5° wall corner, 270° Arcade)`);}
 if(process.env.OUT)require('fs').writeFileSync(process.env.OUT,JSON.stringify(worse,null,1));
 for(const w of worse.slice(0,40))console.log('WORSE',w.why,'start',w.start.join(','),'dir',w.dir.join(','),'old',w.old.prog.toFixed(2),w.old.climb.toFixed(2),w.old.osc,'new',w.new.prog.toFixed(2),w.new.climb.toFixed(2),w.new.osc,'apart',w.apart);
 console.log(`walk-regress: ${done} walks (${tried} starts tried), worse than live ${worse.length} (ceiling ${CEILING})`);
 assert.equal(done,N,'enough walkable starts');
 // start: [what is worse, metres forward and climbed on Dec 22 2026, why]
 const FURTHER='gets further, up the same grass slope',SAME='the release before walks exactly so',ROUND='goes round the thing drawn there, a longer way';
 const REASON={'661.27,157.38':['climb',21.67,3.27,'the slope beside a board at 640.7,157.5; 3 cm higher than the release before'],'578.52,146.18':['climb',18.24,9.2,FURTHER],'701.47,131.1':['climb',20.23,5.33,'round the rock at 700.5,142.2 on its uphill side'],
  '687.44,162.01':['climb',7.15,1.22,'stops at the railing 682.2,164.6: until now a player walked through it and down the slope behind'],'638.27,44.24':['climb',9.1,2.77,'walks along the wall 639.0,43.6: until now straight through it'],
  '-287.68,-101.17':['climb',7.54,1.66,FURTHER+' (the release before shook on the spot, 38 turns)'],'-289.8,-102.07':['climb',9.57,2.14,FURTHER],'585.48,146.91':['climb',19.03,3.44,FURTHER],'-147.18,58.07':['climb',2.78,1.48,FURTHER],
  '672.71,41.43':['climb',20.27,7.81,'the same slope, 22 cm higher than the release before'],'656.93,160.05':['climb',20.18,3.93,'round the board at 654.3,160.5 on its uphill side'],
  '682.86,55.53':['climb',18.63,11.71,SAME],'-184.51,84.06':['climb',16.26,1.94,SAME],'-131.9,60.78':['climb',20.34,2.43,SAME],'-298.53,-21.45':['progress+climb',9.21,2.04,SAME],'66.37,-34.88':['progress',20.08,0,SAME],'457.24,-122.98':['progress',11.61,0,SAME],
  '184.29,206.83':['progress',18.7,0,ROUND+' (199.6,195.2)'],'711.04,115.63':['progress',12.56,0,ROUND+' (713.7,113.6)'],'588.04,-171.93':['progress',17.56,0,ROUND+' (583.5,-168.3)'],
  /* Jan 1 2027: nine the shifted picks met anew. Each was walked on live (908ae5730) too: the same place, to the millimetre, in all 180 frames */
  '-89.62,-54.97':['climb',19.05,1.71,SAME],'647.34,158.22':['climb',9.45,2.61,SAME],'701.9,128.87':['climb',20.08,4.72,SAME],'-292.05,-96.91':['climb',8.32,1.75,SAME],'-81.78,-167.02':['climb',20.29,1.47,SAME],'649.15,46.6':['climb',11.26,2.12,SAME],'573.17,-96.74':['climb',20.71,0.71,SAME],'223.99,191.85':['progress',14.74,0,SAME],'-136.52,59.88':['climb',9.55,1.54,SAME],
  /* Jan 2 2027: the release's lists moved the picks again. Each walked on live (be11aaf62) too: the same end to the millimetre */
  '615.6,26.73':['climb',19.47,3.32,SAME],'610.43,16.18':['climb',21.18,1.99,SAME],'232.27,202.12':['progress',8.35,0,SAME],'602.43,-96.23':['climb',21.72,.79,SAME],'-286.96,-102.55':['climb',7.82,1.7,SAME],'-291.55,-98.03':['climb',8.45,1.8,SAME],
  '63.88,-29.86':['rock',1.57,0,'the end of a post row beside the next post: 4 turns back, then at rest; the release before shook for as long as the stick was held (51 turns)']};
 const named=w=>{const r=REASON[w.start.join(',')];return !!r&&r[0]===w.why&&w.new.off<=.1&&w.new.prog>=r[1]-.5&&w.new.climb<=r[2]+.5&&w.new.osc<=(r[0]==='rock'?4:2);};
 const all=worse.length;for(let i=worse.length-1;i>=0;i--)if(named(worse[i]))worse.splice(i,1);console.log(`walk-regress: ${all-worse.length} of them named with a reason (all on natural ground), ${worse.length} others: ${worse.map(w=>w.why+' '+w.start.join(',')).join(' | ')}`);
 assert.ok(worse.length<=CEILING,`worse than live: ${worse.length} > ${CEILING}`);
 // TESTS-TRIAGE (Dec 9 2026): the RC-34 pin is removed: no non-climb worse case is allowed (the 0.75 m post row zig-zag at 222.27,-199.77
 // was a notch between posts where the step touched no box, not the obstacle-grid cell edge; fixed in rowSlide: ROW_NOTCH).
 // FIX-1221B: + the RC-34 café-cells walk (header: ends in a closed inside corner, not stuck on the cells).
 assert.deepEqual(worse.filter(w=>w.why!=='climb').map(w=>w.why+' '+w.start.join(',')),['progress 74.95,-49.89'].filter(k=>worse.some(w=>w.why+' '+w.start.join(',')===k)),'only the 4 PLAY-SNAGS4 climbs + the RC-34 café-cells walk may be worse than live');
})().catch(e=>{console.error(e);process.exit(1);});
