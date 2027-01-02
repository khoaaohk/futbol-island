// Island Line roof riding + the train bonk (owner, Nov 24 2026). Run: node tests/train-roof.cjs
//  1. trainRoof (pure): the roof profile, the walk clamped to the roof, the roof units as step-ups (whole roof walkable), the gap stepped over, the portal bump
//  2. trainRunning.roofAt: a point over a moving car's roof is found, train-relative; the pose moves with the train at speed
//  3. trainBonk: the throw lands on its spot, lines rotate without repeats (scanning lines in every pool), the line cooldown, the tip once
//  4. wiring: Town attaches from falls / the jetpack / Land, the tunnel bonk, the landing ring over roofs, never waits (no hold)
const assert=require('node:assert/strict');
const {L,read}=require('./lib/tsLoad.cjs');
const R=L('lib/town/trainRoof.ts'),B=L('lib/town/trainBonk.ts'),tt=L('lib/town/trainTrack.ts');
{assert(Math.abs(R.roofY(0)-3.75)<1e-9&&R.roofY(.9)<3.75&&R.roofY(.9)>3.6,'roof profile');
 // Looks 2 (owner shot 38): the AC lids and the pantograph base are step-ups, never walls
 assert(R.roofStandable(0,4.5)&&R.roofStandable(0,-2.7)&&R.roofStandable(0,1.7)&&R.roofStandable(0,-.5),'AC units and the pantograph are step-ups');
 assert(Math.abs(R.roofLift(0,-2.7)-R.ROOF_LID_H)<1e-9&&Math.abs(R.roofLift(0,1.7)-R.ROOF_LID_H)<1e-9&&Math.abs(R.roofLift(0,-.5)-R.ROOF_PANTO_H)<1e-9&&R.roofLift(0,4.5)===0,'step heights');
 assert(R.ROOF_LID_H>.25&&R.ROOF_LID_H<.32&&R.ROOF_PANTO_H>.12&&R.ROOF_PANTO_H<.2,'lid ~0.28 m, pantograph base ~0.17 m');
 assert(Math.abs(R.roofLift(0,-R.CAR_PITCH-1.7)-R.ROOF_LID_H)<1e-9,'car 1 (turned round) has its units too');
 {let prev=R.roofHeight(0,5),jump=0;for(let u=5;u>-18;u-=.02){const h=R.roofHeight(0,u);jump=Math.max(jump,Math.abs(h-prev));prev=h;}assert(jump<.06,'eased onto each unit (no pop): '+jump.toFixed(3));}
 assert(!R.roofStandable(1.2,3),'not past the roof edge');assert(R.roofStandable(0,-6.2),'the gap between the cars is stepped over');
 for(const x0 of [0,.3,.6,.85]){const p={x:x0,u:R.ROOF_U_MAX};for(let i=0;i<800;i++)R.roofStep(p,0,-.05);assert(Math.abs(p.u-R.ROOF_U_MIN)<1e-6,`the whole roof walkable end to end at |x| ${x0}`);
  for(let i=0;i<800;i++)R.roofStep(p,0,.05);assert(Math.abs(p.u-R.ROOF_U_MAX)<1e-6,`and back at |x| ${x0}`);}
 const q={x:.85,u:5};for(let i=0;i<600;i++)R.roofStep(q,0,-.05);assert(q.u<-17,'beside the units (|x| .85) the whole train is walkable');
 for(let i=0;i<100;i++)R.roofStep(q,.05,0);assert(Math.abs(q.x-R.ROOF_HALF)<1e-9,'clamped to the roof edge');
 const s={x:0,u:-2.6};R.roofSettle(s);assert(R.roofStandable(s.x,s.u)&&Math.abs(s.u+2.6)<1e-9,'a landing on a roof unit stays on it');
 const w=tt.TUNNEL.west.s;assert(R.roofHitsPortal(w+6-.5,0)&&!R.roofHitsPortal(w-10,0),'bonked just short of the west portal');}
{const b=B.createTrainBonk(7),o={x:0,y:0,z:0};const line=b.start('tunnel',0,5,0,4,0,-1,0,false);assert(line&&B.bonkPool('tunnel').includes(line),'a tunnel line');
 let ph,n=0;do{ph=b.step(1/60,o);n++;}while(ph==='flying'&&n<500);assert.equal(ph,'landed');assert(Math.abs(o.x-4)<1e-6&&Math.abs(o.y)<1e-6&&Math.abs(o.z+1)<1e-6,'lands on the spot');
 assert.equal(b.start('track',0,0,0,3,0,0,0,false),null,'inside the cooldown: no line (still thrown)');while(b.step(1/60,o)!=='idle');
 for(let i=0;i<300;i++)b.step(1/60,o);assert(b.start('track',0,0,0,3,0,0,0,true),'a line after the cooldown');assert(b.pose().flip===0,'reduced motion: no flip');
 const L2=B.createBonkLines(3),seen=new Set(),pool=B.bonkPool('track');let last='';for(let i=0;i<pool.length;i++){const l=L2.next('track');assert.notEqual(l,last);seen.add(l);last=l;}
 assert.equal(seen.size,pool.length,'every line once before a repeat');assert(B.SCAN_LINES.every(l=>B.bonkPool('side').includes(l)),'scanning lines in every pool');
 const t=B.createTrainBonk(1);assert(t.tip('tunnel')&&!t.tip('tunnel'),'the safety tip once');}
{const Tn=read('components/Town.tsx'),Rn=read('lib/town/trainRunning.ts');
 assert(/runner\.step\(i,now,dt,NaN,st,/.test(Rn),'trains never hold for people');
 assert(/roofHitsPortal\(st\.s,roofRide\.u\)/.test(Tn)&&/startBonk\('tunnel'/.test(Tn),'the tunnel bonk');
 assert(/roofAt\(location\.x,location\.z,roofO,\.15\)/.test(Tn),'falls land on roofs');assert(/roofLanding=roofO\.k/.test(Tn),'Land over a roof');
 assert(/landingPreview=roofPreview/.test(Tn),'the landing ring over a roof');}
// the surfer stance (trainSeatPose): arms out, knees bent; the arms windmill through the landing, none with reduced motion
{const SP=L('lib/graphics/trainSeatPose.ts'),o=SP.trainSurfPose();assert(o.arms.every(a=>a.sz>1.1&&a.w===1)&&o.pelvisY<.8&&o.legs.every(l=>l.w===1),'arms out, knees bent, feet set');
 SP.surfPose(o,false,.15,false);assert(Math.abs(o.arms[0].sz-o.arms[1].sz)>.2,'the landing wobble moves the arms opposite ways');
 SP.surfPose(o,false,.15,true);assert.equal(o.arms[0].sz,o.arms[1].sz,'reduced motion: no wobble');SP.surfPose(o,true,3,false);assert(o.legs.every(l=>l.w===0)&&o.arms[0].w===1,'walking the roof: the gait legs, the arms stay out');
 const Tn=read('components/Town.tsx');assert(/trainRide\.trick\(\)\?\?stadiumSit\.trick\(\)(\?\?cafeSeat\.trick\(\))?\?\?roofSurf\(\)/.test(Tn),'the local roof rider wears it');
 assert(/landingPreview=chuteRoof\(dt\)\?roofPreview:jetActions\.state\.target/.test(Tn)&&/roofLanding>=0&&world\.trainRun\)\{world\.trainRun\.standAt\(roofLanding,roofLand\.x,roofLand\.u/.test(Tn),'the ring: predicted under a canopy, on the roof spot while easing down');
 assert(/pose\.roof&&!shield&&\(pose\.train\?\?-1\)>=0\)\{surfPose\(SURF_POSE/.test(read('lib/graphics/remoteAvatars.ts')),'friends on a roof wear it too');}
console.log('train-roof pure: ok');
(async()=>{const {loadIslandWorld}=require('../scripts/island-world-load.cjs');const {T,L:LW}=await loadIslandWorld(require('node:path').join(__dirname,'..'),globalThis.__fiStadium2Land?{search:'?lag_stadium2=1'}:undefined);/* merge-b: a switch-on run loads the world with the switch (timetable and drawn world agree) */
 const scene=new T.Scene(),w=LW('lib/town/world.ts').buildTown(scene),run=w.trainRun,S=LW('lib/town/trainSchedule.ts'),R2=LW('lib/town/trainRoof.ts');
 const cam=new T.PerspectiveCamera(50,1,.1,2000);let now=S.trainClockSec(),k=-1;
 // POLISH 3 (the clock flake): the live part rides 2 s; starting at the wall clock it sometimes ran into a stop's braking jolt (the
 // rider follows the jolt, roofAt the timetable pose: u off by .17 m). Start at the next moment a train cruises steadily for ±5 s on a straight.
 for(let dt=0;dt<400&&k<0;dt+=1)for(let i=0;i<3&&k<0;i++){const a=S.trainAt(i,now+dt),b=S.trainAt(i,now+dt-5),c=S.trainAt(i,now+dt+5);if(a.at<0&&a.v>8&&b.at<0&&b.v>8&&c.at<0&&c.v>8){const p0=tt.trackAt(a.s-6),p1=tt.trackAt(a.s+a.v*1.6);if(p0.tx*p1.tx+p0.tz*p1.tz>.995){k=i;now+=dt;}}}// and on a straight (the canopy check below aims along a line)

 // Owner ADD 4 (Nov 24 2026): the trestle deck is a walk / ride / landing surface; the decks are landable decks; walk shore → deck → far end.
 {const TL=LW('lib/town/trainLayout.ts'),TT=LW('lib/town/trainTrack.ts'),D=LW('lib/town/landableDecks.ts'),SIM=LW('lib/town/simulation.ts'),RT=LW('lib/town/rooftopTravel.ts');
  const P=TL.trainLayout().profile,K=TT.TrackKind;const decks=TL.trestleDecks();assert(decks.length>=3,'a deck per trestle ('+decks.length+')');const off=decks.map(d=>D.registerLandableDeck(d));
  let a0=-1;for(let i=1;i<TT.TRACK.n;i++)if(P.kind[i]===K.Sea&&P.kind[i-1]===K.Land){a0=i;break;}let a1=a0;while(P.kind[(a1+1)%TT.TRACK.n]===K.Sea)a1++;
  const sMid=(a0+a1)/2*TT.TRACK_DS,pm=TT.trackAt(sMid),nm=TT.leftNormal(pm.tx,pm.tz),bed=TT.bedAt(P,sMid);
  assert(Math.abs(TL.trainWalkHeight(pm.x,pm.z)-(bed+TL.TRAIN_WALK_TOP))<.02&&TL.trainWalkHeight(pm.x+nm.x*2,pm.z+nm.z*2)===0,'the deck top over the sea, nothing past its edge');
  assert(!SIM.blocked(pm.x,pm.z,[],.32)&&SIM.blocked(pm.x+nm.x*2.5,pm.z+nm.z*2.5,[],.32),'walkable deck, the sea beside it is not');
  const rt=RT.createRooftopTravel([...w.buildings,...w.walkSurfaces],w.obstacles,{x:0,z:0},w.roofObstacles,(x,z)=>TL.trainWalkHeight(x,z),w.landingExclusions,w.canopies);
  assert(rt.canLand(pm.x,pm.z,Infinity)&&Math.abs(rt.surface(pm.x,pm.z,Infinity)-(bed+TL.TRAIN_WALK_TOP))<.02,'a jetpack landing on the deck');
  for(const mode of ['walk','scooter']){const st=TT.trackAt((a0-12)*TT.TRACK_DS),p={x:st.x,z:st.z},v={x:0,z:0};rt.reset(p.x,p.z);let maxOff=0;
   for(let f=0;f<60*90;f++){const h=TT.trackNearest(p.x,p.z,4);const q=TT.trackAt(h?h.s:0),lat=h?h.d:0;maxOff=Math.max(maxOff,lat);
    rt.update(1/60,p,v,{x:q.tx-(h?((p.x-q.x)*0):0),z:q.tz,sprint:false},mode);if(h&&h.s>(a1+6)*TT.TRACK_DS)break;}
   const h=TT.trackNearest(p.x,p.z,4);assert(h&&h.s>(a1+4)*TT.TRACK_DS,`${mode}: from the shore over the trestle to its far end (s ${h&&h.s.toFixed(0)} of ${(a1*TT.TRACK_DS).toFixed(0)})`);}
  // swimmers vs decks (Nov 24 2026): a swimmer never pops up onto a high deck; only where it is within 0.8 m of the water, or at a head
  {const WL=-.43,LM=LW('lib/town/landmass.ts'),WD=LW('lib/town/water/waterDepth.ts');let high=0,low=0,heads=0;
   for(let i=0;i<TT.TRACK.n;i++){if(P.kind[i]!==K.Sea)continue;const x=TT.TRACK.x[i],z=TT.TRACK.z[i],hh=TL.trainWalkHeight(x,z)-WL;const landNear=r=>{for(let j=-r;j<=r;j++)if(P.kind[(i+j+TT.TRACK.n)%TT.TRACK.n]!==K.Sea)return true;return false;},head=landNear(2);if(!head&&landNear(3))continue;/* the edge of the head zone: either is fine */
    const b=TL.swimDeckBlocked(x,z,WL);if(head){heads++;assert(!b,`row ${i}: a bridge head can be climbed`);}else if(hh<=TL.DECK_CLIMB_H){low++;assert(!b,`row ${i}: a low deck (${hh.toFixed(2)} m) can be climbed`);}else{high++;assert(b,`row ${i}: a ${hh.toFixed(2)} m deck is not climbed from the water`);}}
   assert(high>100&&heads>=6,`high deck rows ${high}, low ${low}, head rows ${heads}`);assert(!TL.swimDeckBlocked(pm.x+nm.x*2.5,pm.z+nm.z*2.5,WL),'beside the deck: plain sea');
   assert(LM.onLand(pm.x,pm.z),'the deck is still land (walking, riding, landing)');
   // the probe with the swimmer's land rule: under the mid deck it is water (swimmable, deep: no shelf), not a climb-out
   const swimming={on:true},land=(x,z)=>LM.onLand(x,z)&&!(swimming.on&&TL.swimDeckBlocked(x,z,WL)),pr=WD.createWaterProbe(LM.distanceToLand,land);
   const side={x:pm.x+nm.x*3,z:pm.z+nm.z*3};pr.sample(side.x,side.z,1,true);assert(!pr.land&&pr.allowed(pm.x,pm.z),'a swimmer beside the deck may swim under it');
   pr.sample(pm.x,pm.z,1,true);assert(!pr.land&&pr.depth>1.5,`under the deck: still swimming in deep water (${pr.depth.toFixed(2)} m)`);
   const v={x:0,z:0},pos={x:side.x,z:side.z};for(let f=0;f<120;f++)WD.swimStep(pos,v,{x:-nm.x,z:-nm.z},false,1/30,(x,z)=>pr.allowed(x,z),land);
   assert(Math.hypot(pos.x-side.x,pos.z-side.z)>4,'swims on under the deck and out the other side');
   swimming.on=false;pr.sample(pm.x,pm.z,1,true);assert(pr.land,'on foot the deck is land again');
   assert(/swimLand=\(x:number,z:number\)=>\(CV\?\.land\(x,z\)\?\?onLand\(x,z\)\)&&!\(swimmingNow\(\)&&swimDeckBlocked/.test(read('components/Town.tsx'))&&/createWaterProbe\(CV\?\(x,z\)=>CV\.reach\(x,z\)\?\?distanceToLand\(x,z\):distanceToLand,swimLand\)/.test(read('components/Town.tsx')),'Town: the probe and the swim step use the swimmer rule');}
  // POLISH 4 (owner shots 71 / 72): every bridge head's abutment top is a floor and land (the landable deck's shape); the rip-rap and a low
  // deck near a head are walls to a swimmer; the Town assist follows the line (the input's sideways part dropped within 45°).
  {const LM=LW('lib/town/landmass.ts'),H=TL.bridgeHeads();assert(H.length===6,'six bridge heads ('+H.length+')');for(const h of H){const at=(u,v)=>({x:h.x+h.tx*u+h.tz*v,z:h.z+h.tz*u-h.tx*v});
    const top=at(.8,1.9);assert(TL.trainWalkHeight(top.x,top.z)>=h.bed-.43&&TL.headTop(top.x,top.z)>0,'the bearing seat beside the deck is a floor');assert(LM.onLand(top.x,top.z),'the abutment top is land (landable deck)');
    const rock=at(2,2.8);assert(TL.trainSwimBlocked(rock.x,rock.z),'the rip-rap is a wall to a swimmer');const far=at(2,6);assert(!TL.trainSwimBlocked(far.x,far.z),'open sea past the rocks');}
   assert(/ix=p\.tx\*dir\*il\+n\.x\*pull;iz=p\.tz\*dir\*il\+n\.z\*pull/.test(read('components/Town.tsx')),'Town: the assist follows the line');}
  // Nov 27 2026 (owner 191: "unable to walk and ride on this section of the track. when landing on this, it treats it like water"):
  // the land approach to every bridge head is a deck too (the track's own walk top), so the water system never reads the line as sea
  // there; beside the bank (off the track) it is not.
  {let checked=0;for(const h of TL.bridgeHeads())for(let u=-TL.APPROACH+2;u<=1;u+=1.5){const x=h.x+h.tx*u,z=h.z+h.tz*u;if(TL.trainWalkHeight(x,z)<=0)continue;checked++;
    assert(D.onLandableDeck(x,z),`the approach to the head at ${h.x.toFixed(0)},${h.z.toFixed(0)} (${u} m) is a deck`);
    const n=TT.leftNormal(h.tx,h.tz),bx=x+n.x*9,bz=z+n.z*9;if(TL.trainWalkHeight(bx,bz)===0)assert(!D.landableDeckAt(bx,bz)||!D.landableDeckAt(bx,bz).id.startsWith('trestle-approach'),'9 m beside the line is not the approach deck');}
   assert(checked>40,'approach rows checked ('+checked+')');}
  off.forEach(f=>f());}
 console.log('train-roof trestle: ok');
 if(k<0){console.log('train-roof live: skipped (no train at speed now)');return;}
 const m=new T.Matrix4(),o={k:-1,x:0,u:0,y:0},p={x:0,y:0,z:0,yaw:0,lean:0};let t=now;
 const step=()=>{t+=1/30;const q=tt.trackAt(run.states[k].s);cam.position.set(q.x+20,30,q.z+20);cam.lookAt(q.x,0,q.z);cam.updateMatrixWorld();run.update({dt:1/30,camera:cam,player:{x:p.x,y:p.y,z:p.z},nowSec:t,onRoof:true});};
 step();run.carMatrixOf(k,0,m);const e=m.elements,rp=new T.Vector3(0,R2.roofY(0),4).applyMatrix4(m);assert(run.roofAt(rp.x,rp.z,o)&&o.k===k&&Math.abs(o.u-4)<.05&&Math.abs(o.x)<.05,'roofAt finds car 0, 4 m ahead of its middle (the roof point, tilted with the car on a grade)');
 {const az=Math.hypot(e[8],e[9],e[10])||1,ay=Math.hypot(e[4],e[5],e[6])||1;assert(Math.abs(o.y-(e[13]+e[5]/ay*3.75+e[9]/az*4))<.08,`at roof height (${o.y.toFixed(2)} vs ${(e[13]+e[5]/ay*3.75+e[9]/az*4).toFixed(2)})`);}/* on a grade too (the South Bridge, 4.5%) */assert(!run.roofAt(e[12]+e[0]*2,e[14]+e[2]*2,o),'beside the car: no roof');
 let maxJump=0,prev=null;for(let i=0;i<60;i++){step();run.standAt(k,.3,4,0,p,undefined,R2.roofY(.3));run.roofAt(p.x,p.z,o);assert(o.k===k&&Math.abs(o.u-4)<.05,'still on the same roof spot '+JSON.stringify(o)+' k '+k);if(prev)maxJump=Math.max(maxJump,Math.abs(Math.hypot(p.x-prev.x,p.z-prev.z)-run.states[k].v/30));prev={x:p.x,z:p.z};}
 assert(maxJump<.05,`moves with the train, no jitter (${maxJump.toFixed(3)} m)`);
 // the landing ring's prediction (roofTouch): a canopy sinking 3 m/s from 3 m over the roof meets it ~1 s on, where the train is THEN
 {run.carMatrixOf(k,0,m);const e2=m.elements,v=run.states[k].v,fwd={x:e2[8],z:e2[10]},fl=Math.hypot(fwd.x,fwd.z);fwd.x/=fl;fwd.z/=fl;
  const bx=e2[12]+fwd.x*(v*1+0),bz=e2[14]+fwd.z*(v*1),o2={k:-1,x:0,u:0,y:0,t:0},ry=e2[13]+3.75;
  assert(run.roofTouch(bx,ry+3,bz,0,-3,0,()=>-50,o2)&&o2.k===k&&Math.abs(o2.t-1)<.25,`a canopy ahead of the train meets its roof when the train arrives (t ${o2.t})`);
  assert(!run.roofTouch(bx+fwd.z*20,ry+3,bz-fwd.x*20,0,-3,0,()=>-50,o2),'20 m beside the line: no roof');
  assert(!run.roofTouch(bx,ry+3,bz,0,-3,0,()=>ry+2,o2),'the ground comes first: no roof');}
 const r=run.update({dt:1/30,camera:cam,player:{x:p.x,y:p.y,z:p.z},nowSec:t+1/30,onRoof:true});assert(!r.knock&&!r.nudgeX,'a roof rider is never knocked or pushed');
 console.log('train-roof live: ok');})().catch(e=>{console.error(e);process.exit(1);});
