#!/usr/bin/env node
// The raised stadium (?shore=1: the bowl 3.5 m higher, 7.7 m) as a player moves, in the finished island with the game's own walker (rooftopTravel.ts).
//  1. every way up, both directions, on foot, bike and moped: the ride way from the rail crossing, Gate A's trail to Kick-about Sands, Gate C's hill, the
//     north-east and south-east ways, the wide steps at the West Gate and the station's flight under them, the pond balcony's steps
//  2. through all six gates onto the pitch; up the hall stairs to the concourse
//  3. nobody floats, sinks, falls or stands still; no step higher than a stair's
//  4. everything that has the bowl's height of its own says 7.7 m (pitch, goals, flight, finds)
// Dec 30 2026. usage: node tests/shore-stadium.cjs [live]   (live = the same ways on today's island)
const assert=require('node:assert/strict'),path=require('node:path'),base=path.join(__dirname,'..'),LIVE=process.argv[2]==='live';
(async()=>{const {world,obstacles,L}=await require('../scripts/island-world-load.cjs').loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'+(LIVE?'':'&shore=1')});
 const walk=L('lib/town/venues.ts').fieldSurfaceHeight,R=L('lib/town/rideRamps.ts'),W=L('lib/town/westParkLayout.ts'),Y=L('lib/town/stadium2/layout.ts'),ramps=[...R.planRideRamps(world.roads,obstacles,world.surfaceAreas.filter(a=>a.kind==='path')),...R.planRoofRamps(world.buildings)];
 const make=p=>L('lib/town/rooftopTravel.ts').createRooftopTravel([...world.buildings,...world.walkSurfaces],obstacles,p,world.roofObstacles,(x,z)=>R.rampSurface(ramps,x,z),world.landingExclusions,world.canopies);
 const B=Y.s2Params().baseY,say=(...a)=>console.log('  ',...a);assert.equal(B,LIVE?4.2:7.7);let faults=0;
 const go=(name,pts,mode)=>{const p={x:pts[0][0],z:pts[0][1]},v={x:0,z:0},t=make(p);t.reset(p.x,p.z);let k=1,gap=0,step=0,air=0,h=t.state.height,first=h,still=0,lx=p.x,lz=p.z,stuck='',top=h;
  for(let i=0;i<60*90&&k<pts.length;i++){const dx=pts[k][0]-p.x,dz=pts[k][1]-p.z,l=Math.hypot(dx,dz);if(l<(mode==='walk'?.6:2.2)){k++;continue;}t.update(1/60,p,v,{x:dx/l,z:dz/l,sprint:false},mode);const y=t.state.height;if(t.state.falling||t.state.air)air++;else{gap=Math.max(gap,Math.abs(y-t.surface(p.x,p.z,y)));}step=Math.max(step,Math.abs(y-h));h=y;top=Math.max(top,h);if(i%60===59){still=Math.hypot(p.x-lx,p.z-lz)<.3?still+1:0;lx=p.x;lz=p.z;if(still>2){stuck='STUCK at '+p.x.toFixed(1)+','+p.z.toFixed(1);break;}}}
  if(k<pts.length&&!stuck)stuck='not there: '+p.x.toFixed(1)+','+p.z.toFixed(1);const bad=stuck||gap>.05||step>.62||air>30;if(bad)faults++;if(bad||mode==='walk')say(name.padEnd(34),mode.padEnd(5),first.toFixed(2),'->',h.toFixed(2),'off the ground',gap.toFixed(3),'step',step.toFixed(2),'air',air,stuck,bad?'<<<':'');return h;};
 const trail=id=>{const t=W.PARK_TRAILS.find(q=>q.id===id);if(!t)return null;const o=[];for(const C of W.trailLegs(t))for(let i=0;i<=24;i++){const u=i/24,q=1-u;o.push([0,1].map(k=>q*q*q*C[0][k]+3*q*q*u*C[1][k]+3*q*u*u*C[2][k]+u*u*u*C[3][k]));}return o;};
 const ways={};for(const id of ['stadium-ride','north','south-west','north-east','south-east']){const w=trail(id);if(w)ways[id]=w;}
 ways['station flight, West Gate']=[[-396,-42],[-372,-42]];if(!LIVE)ways['wide steps north of the flight']=[[-386,-66],[-373,-66]];ways['pond balcony']=[[-182,60],[-182,40]];ways['pond balcony down to the pond']=[[-182,76],[-182,60]];
 for(const [n,w] of Object.entries(ways))for(const mode of ['walk','bike','moped'])for(const r of [w,[...w].reverse()])go(n+(r===w?'':' back'),r,mode);
 // 2
 const C=[-287.5,-53.5];for(const g of Y.s2Gates()){const dz=g.id==='gate-w'?3.5:0/* its middle post */,out=[g.x+g.outX*7,g.z+g.outZ*7+dz],inn=[g.x-g.outX*30,g.z-g.outZ*30+dz];for(const r of dz?[[out,inn],[inn,out]]/* the west touchline's boards are in the way beyond */:[[out,inn,C],[C,inn,out]]){const h=go((g.id||'gate')+(r[0]===out?' to the pitch':' out again'),r,'walk');assert(Math.abs(h-B)<.35,g.id+' ends at '+h.toFixed(2));}}
 for(const s of Y.s2StairBodies().filter(s=>s.kind==='hall')){const h=go('stairs '+s.id,[[s.foot.x,s.foot.z-1.2],[s.top.x,s.top.z+1]],'walk');assert(Math.abs(h-B-7.5)<.2,'up the stairs: '+h.toFixed(2));}
 // 4
 const near=(n,a,b,e=.02)=>{const ok=Math.abs(a-b)<e;if(!ok)faults++;say(n.padEnd(34),a.toFixed(2),ok?'':'<<< wanted '+b.toFixed(2));},V=L('lib/town/venues.ts'),D=B-4.2;
 near('the walked pitch',walk(...C),B,.12);near('the venue (goals, keeper, ball)',V.STADIUM_VENUE.elevation,B-.15);near('flight base',L('lib/town/stadium2/flight.ts').S2_FLIGHT.base,B);
 const balls=L('lib/town/stadiumBalls.ts').STADIUM_BALL_SPOTS;for(const b of balls){const g=walk(b.x,b.z);if(b.y<B+1&&Math.abs(b.y-g)>.4){faults++;say('ball',b.id,b.y,'ground',g.toFixed(2),'<<<');}if(b.y<B-.1){faults++;say('ball',b.id,'under the bowl floor <<<');}}say('finds',balls.length);
 if(faults)say(faults+' faults');assert.equal(LIVE?0:faults,0);console.log('shore-stadium: ok');process.exit();})().catch(e=>{console.error(e.stack.split('\n').slice(0,4).join('\n'));process.exit(1);});
