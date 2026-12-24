// From one scene to the next: how fast the lens turns round (deg/s, held for .1 s) at every change of phase. node tests/surf-moves.cjs [-v]
// What the lens itself does in the tunnel, in the air and in slow motion has its own tests (surf-ride.cjs, surf-shot.cjs).
const assert=require('assert'),{load}=require('../scripts/surf/bundle.cjs'),{rng,PLAYERS}=require('../scripts/surf/players.cjs');
const {createRideSim}=load('lib/surf/rideSim.ts'),{createRideCamera}=load('lib/surf/rideCamera.ts'),{createDuckCamera}=load('lib/surf/duckCamera.ts'),{floorOf}=load('lib/surf/duckSim.ts');
const VIEW=['behind','side','close','eyes'],MOST=[60,60,60,90],v=process.argv.includes('-v'),worst={};
for(const [shape,asp] of [['phone',390/760],['desk',1190/660]])for(const view of [0,1,2,3])for(const who of ['good','wiggle','clumsy'])for(const seed of [3,8]){
 const sim=createRideSim({seed}),S=sim.state,cam=createRideCamera(),duck=createDuckCamera(),C={...cam.view},p=(PLAYERS[who]||PLAYERS.good)(rng(seed));S.ball=sim.mates.ball;cam.setView(view);
 let was=S.phase,from='',since=99;const ring=[];
 for(let i=0;i<60*150;i++){const u=p(S);sim.step(u);sim.step(u);cam.update(S,1/60,asp,false);Object.assign(C,cam.view);duck.update(C,S,1/60,asp,false,-floorOf(S.spec.H),true);
  if(S.phase!==was){from=was;was=S.phase;since=0;}else since+=1/60;
  // under the covering water line the lens may be anywhere
  const covered=S.phase==='fall'&&S.cover>.9||S.phase==='back'&&S.below>0||duck.veil>.5||duck.under;
  const d=[C.lx-C.x,C.ly-C.y,C.lz-C.z],l=Math.hypot(...d);if(covered||C.cut){ring.length=0;continue;}ring.push(d.map(x=>x/l));if(ring.length>7)ring.shift();if(ring.length<7||since>1.2||!from)continue;
  if([from,S.phase].includes('air')||S.inTunnel)continue;
  const a=ring[0],b=ring[6],turn=Math.acos(Math.min(1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2]))*573,k=from+'>'+S.phase,q=worst[k+' '+VIEW[view]]??={turn:0,most:MOST[view]};if(turn>q.turn){q.turn=turn;q.at=`${shape} ${who} ${seed} t${S.time.toFixed(1)} +${since.toFixed(2)} H${S.spec.H.toFixed(1)}`;}}}
const all=Object.entries(worst).sort((a,b)=>b[1].turn/b[1].most-a[1].turn/a[1].most),bad=all.filter(([,q])=>q.turn>q.most);
for(const [k,q] of v?all:bad)console.log(q.turn>q.most?'NO':'ok',k,q.turn.toFixed(0),'of',q.most,q.at);
console.log(`${all.length-bad.length} of ${all.length} changes are calm`);assert(!bad.length,bad.length+' changes turn too fast');
