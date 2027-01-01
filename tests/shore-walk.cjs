#!/usr/bin/env node
// The raised town (?shore=1) as a player moves: the game's own walker (lib/town/rooftopTravel.ts) in the finished island, 60 steps a second.
//  1. up from the beach into the town and back at many places, on foot, bike and moped: nobody floats, sinks, falls, or jumps from one step to the next
//  2. loading anywhere (a saved place has only x and z): the feet are on the ground, never in it or over it
//  3. down from the sky (parachute, jetpack): the ground catches at its own height
//  4. the ride ramps stand on the raised street and carry a bike
// Dec 30 2026. usage: node tests/shore-walk.cjs   (about 30 s, 1.1 GB)
const assert=require('node:assert/strict'),path=require('node:path'),base=path.join(__dirname,'..');
(async()=>{const {world,obstacles,L}=await require('../scripts/island-world-load.cjs').loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1&shore=1'});
 const S=L('lib/town/shoreAll/gate.ts').shore(),walk=L('lib/town/venues.ts').fieldSurfaceHeight,R=L('lib/town/rideRamps.ts'),ramps=[...R.planRideRamps(world.roads,obstacles,world.surfaceAreas.filter(a=>a.kind==='path')),...R.planRoofRamps(world.buildings)];
 const make=p=>L('lib/town/rooftopTravel.ts').createRooftopTravel([...world.buildings,...world.walkSurfaces],obstacles,p,world.roofObstacles,(x,z)=>R.rampSurface(ramps,x,z),world.landingExclusions,world.canopies);
 const say=(...a)=>console.log('  ',...a);
 // 1
 const lines=[];for(let x=-120;x<=190;x+=10)lines.push([x,-196,x,-150]);for(let x=0;x<=200;x+=10)lines.push([x,216,x,170]);for(let z=-140;z<=190;z+=15)lines.push([236,z,198,z]);for(let x=-110;x<=-60;x+=8)lines.push([x,108,x,60]);
 for(const mode of ['walk','bike','moped']){let runs=0,up=0,gap=0,step=0,fell=0,where='';for(const l of lines)for(const [x0,z0,x1,z1] of [l,[l[2],l[3],l[0],l[1]]]){const p={x:x0,z:z0},v={x:0,z:0},t=make(p);if(!t.canLand(x0,z0))continue;t.reset(x0,z0);if(Math.abs(t.state.height-walk(x0,z0))>.5)continue;/* on the ground, no roof */const len=Math.hypot(x1-x0,z1-z0);runs++;let last=t.state.height,air=0,first=last;
   for(let i=0;i<60*20;i++){t.update(1/60,p,v,{x:(x1-x0)/len,z:(z1-z0)/len,sprint:false},mode);const h=t.state.height,s=t.surface(p.x,p.z,h);if(t.state.falling||t.state.air){air++;last=h;continue;}const g=Math.abs(h-s);if(g>gap){gap=g;where=p.x.toFixed(0)+','+p.z.toFixed(0);}step=Math.max(step,Math.abs(h-last));last=h;if((p.x-x0)*(x1-x0)+(p.z-z0)*(z1-z0)>len*len)break;}
   if(air)fell++;if(Math.abs(last-first)>1)up++;}say(mode,runs,'ways,',up,'over more than 1 m, most off the ground',gap.toFixed(3),where,', biggest step',step.toFixed(2),', in the air on',fell);assert(gap<.05,mode+' floats');assert(step<.62,mode+' jumps');}
 // 2, 3
 const p={x:103,z:-20},t=make(p);let n=0,bad=0,land=0;for(let x=-420;x<240;x+=3)for(let z=-235;z<235;z+=3){const l=S.townLift(x,z);if(l<.05)continue;n++;t.reset(x,z);if(t.state.height<walk(x,z)-.01)bad++;}
 for(let x=-60;x<200;x+=23)for(let z=-150;z<180;z+=23){if(!t.canLand(x,z))continue;const q={x,z},v={x:0,z:0},u=make(q);u.reset(x,z,28);let i=0;for(;i<60*20;i++){u.update(1/60,q,v,{x:0,z:0,sprint:false},'walk');if(!u.state.falling&&!u.state.air&&i>5)break;}const s=u.surface(q.x,q.z,u.state.height);if(Math.abs(u.state.height-s)>.05||s<walk(q.x,q.z)-.01){bad++;}land++;}
 say('loaded at',n,'places, landed at',land,', in the ground or over it:',bad);assert.equal(bad,0);
 // 4
 const ground=ramps.filter(r=>!r.base);for(const r of ground){const g=walk(r.x,r.z);say('ramp',r.id,r.x.toFixed(0),r.z.toFixed(0),'foot',R.footOf(r).toFixed(2),'ground',g.toFixed(2));assert(Math.abs(R.footOf(r)-g)<.15,r.id);}assert(ground.length>=3);
 console.log('shore-walk: ok');process.exit();})().catch(e=>{console.error(e.message);process.exit(1);});
