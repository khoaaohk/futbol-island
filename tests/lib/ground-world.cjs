// The real island for walking and riding checks: world, colliders, floors, ramps and street traffic, put together as Town.tsx does, in Node.
// FI_OLD=<commit>: the same world with that commit's movement, traffic and correction code (to see a check fail before a fix).
const path=require('node:path'),{execFileSync}=require('node:child_process');
const base=path.resolve(__dirname,'../..');
const MOVE=['lib/town/simulation.ts','lib/town/rooftopTravel.ts','lib/graphics/streetTraffic.ts','lib/town/summitIsle.ts','lib/town/world.ts'];
exports.base=base;
exports.groundWorld=async(search='?look=comic&lag_stadium2=1',old=process.env.FI_OLD,hooks={})=>{
 const sources=old?Object.fromEntries(MOVE.map(f=>[f,execFileSync('git',['show',old+':'+f],{cwd:base,encoding:'utf8',maxBuffer:1<<28})])):undefined;
 const {loadIslandWorld}=require(base+'/scripts/island-world-load.cjs'),r=await loadIslandWorld(base,{search,sources,...hooks}),{T,L,world,scene}=r,obstacles=world.obstacles;obstacles.push(...r.extraObstacles);
 const S=L('lib/town/simulation.ts'),V=L('lib/town/venues.ts'),RT=L('lib/town/rooftopTravel.ts'),RR=L('lib/town/rideRamps.ts'),TL=L('lib/town/trainLayout.ts');
 // Town.tsx: the walk height on Summit Isle follows the drawn hill
 L('lib/town/summitIsle.ts').setSummitDrawnHeight(L('lib/town/summitDrawnHill.ts').summitDrawnHeight);
 // coinHunt.ts connectCollisions: the ball-hunt boxes, nothing opened yet
 const hunt=L('lib/town/coinQuest.ts').COIN_QUEST.filter(s=>!s.parachute&&!s.wall&&!s.ramp&&s.truck===undefined&&!s.manhole&&!s.loose&&!s.reveal).map(s=>({dynamic:true,x:s.x,z:s.z+(s.kind==='hidden'?.2:0),w:s.grass?2.6:s.kind==='hidden'?1.5:1.6,d:s.grass?2.6:s.kind==='hidden'?.8:1.3,floor:s.y,top:s.y+(s.grass?.14:s.kind==='landing'?.55:s.kind==='hidden'?.75:.9),noLanding:s.kind!=='landing',y0:s.y}));
 for(const b of hunt){world.roofObstacles.push(b);if(b.y0===0)obstacles.push(b);}
 const paths=world.surfaceAreas.filter(a=>a.kind==='path'),ramps=[...RR.planRideRamps(world.roads,obstacles,paths),...RR.planRoofRamps(world.buildings)];
 RR.createRampMotion(ramps,obstacles,world.buildings,world.walls);
 const extraSurface=(x,z,from)=>Math.max(RR.rampSurface(ramps,x,z),TL.trainWalkHeight(x,z,from));
 const traffic=L('lib/graphics/streetTraffic.ts').createStreetTraffic(scene,obstacles,world.roads,ramps,world.signalHeads);
 const travel=RT.createRooftopTravel([...world.buildings,...world.walkSurfaces],obstacles,{x:95,z:-20},world.roofObstacles,extraSurface,world.landingExclusions,world.canopies);
 const cars=new Set(traffic.cars.map(c=>c.obstacle)),near=(x,z,r=1)=>obstacles.filter(o=>!cars.has(o)&&Math.abs(o.x-x)<o.w/2+r&&Math.abs(o.z-z)<o.d/2+r);
 return {T,L,S,V,RT,RR,world,scene,obstacles,ramps,traffic,travel,near,modes:L('lib/town/travelModes.ts').TRAVEL_MODES,radius:m=>m==='walk'?.32:RT.RIDE_RADIUS??.8,nose:m=>(RT.RIDE_NOSE||{})[m]||0,old};
};
