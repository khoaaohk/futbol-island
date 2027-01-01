#!/usr/bin/env node
// Every street of the island is open from end to end (owner, Dec 31 2026: "i'm stuck here and can't move under those flags"). The no-landing strips under the
// strings of flags have no height, but the carriageway lies 12-15 cm lower than they do, so each string was a wall across its street. Here the game's own
// walker (lib/town/rooftopTravel.ts) goes along each road in three lanes, both ways, on foot, scooter and bike, against every solid record of the finished
// island, today's (default) and the raised one (?shore=1). It fails on a record without height that stops anybody, and on a lane nobody gets through.
// usage: node tests/street-ride.cjs [shore|flat]   (both: about 2 min)
const assert=require('node:assert/strict'),path=require('node:path'),{spawnSync}=require('node:child_process'),base=path.join(__dirname,'..'),which=process.argv[2];
if(!which){for(const w of ['flat','shore']){const r=spawnSync(process.execPath,[__filename,w],{stdio:'inherit'});if(r.status)process.exit(r.status||1);}process.exit(0);}
(async()=>{const {world,obstacles,L}=await require('../scripts/island-world-load.cjs').loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'+(which==='shore'?'&shore=1':'')});
 const R=L('lib/town/rideRamps.ts'),ramps=[...R.planRideRamps(world.roads,obstacles,world.surfaceAreas.filter(a=>a.kind==='path')),...R.planRoofRamps(world.buildings)],{insideObstacle}=L('lib/town/simulation.ts');
 const p={x:-45,z:-70},t=L('lib/town/rooftopTravel.ts').createRooftopTravel([...world.buildings,...world.walkSurfaces],obstacles,p,world.roofObstacles,(x,z)=>R.rampSurface(ramps,x,z),world.landingExclusions,world.canopies);
 const flat=world.roofObstacles.filter(o=>o.top-o.floor<=.01),walls=[...obstacles.map(o=>({...o,kind:'obstacle'})),...world.roofObstacles.filter(o=>o.top-o.floor>.01).map(o=>({...o,kind:'prop'}))],near=(l,x,z,r)=>l.filter(o=>insideObstacle(x,z,o,r));
 let ways=0;const stops=[],marks=[];
 for(const r of world.roads){const alongX=r.w>=r.d,half=(alongX?r.w:r.d)/2-1.5,side=Math.min((alongX?r.d:r.w)/2-1.4,3);if(half<4)continue;
  for(const lane of [-side,0,side])for(const s of [1,-1])for(const mode of lane?['walk','scooter']:['walk','scooter','bike']){
   const at=u=>alongX?[r.x+u*s,r.z+lane]:[r.x+lane,r.z+u*s],[x0,z0]=at(-half),v={x:0,z:0};p.x=x0;p.z=z0;t.reset(x0,z0);if(near(walls,x0,z0,.85).length)continue;ways++;
   let still=0,u=-half;for(let i=0;i<60*120&&u<half&&still<45;i++){t.update(1/60,p,v,{x:alongX?s:0,z:alongX?0:s,sprint:false},mode);const n=(alongX?p.x-r.x:p.z-r.z)*s;still=n-u<.004?still+1:0;u=Math.max(u,n);}
   if(u>=half)continue;const w=near(walls,p.x+(alongX?s*.5:0),p.z+(alongX?0:s*.5),1).map(o=>[o.kind,o.x.toFixed(1),o.z.toFixed(1),o.w.toFixed(1),o.d.toFixed(1)].join(' ')),f=near(flat,p.x,p.z,1.6).length;
   stops.push({road:`${r.x},${r.z} ${r.w}x${r.d}`,mode,lane:lane.toFixed(1),s,x:p.x.toFixed(1),z:p.z.toFixed(1),h:t.state.height.toFixed(2),flat:f,by:w[0]??'nothing solid'});if(!w.length)marks.push(stops[stops.length-1]);}}
 // off the kerb along a string one stood inside its strip and could go nowhere: from the middle of each record without height, all eight ways
 let held=0,from=0;for(const o of flat){if(near(walls,o.x,o.z,1.6).length)continue;from++;for(const mode of ['walk','scooter'])for(let k=0;k<8;k++){const v={x:0,z:0};p.x=o.x;p.z=o.z;t.reset(o.x,o.z);for(let i=0;i<30;i++)t.update(1/60,p,v,{x:Math.sin(k*Math.PI/4),z:Math.cos(k*Math.PI/4),sprint:false},mode);if(Math.hypot(p.x-o.x,p.z-o.z)<.5)held++;}}
 // and no strip with a height reaches a player on the ground where nothing solid stands
 const ground=L('lib/town/venues.ts').fieldSurfaceHeight,low=world.roofObstacles.filter(o=>o.noLanding&&o.top-o.floor>.01&&![...obstacles,...world.buildings].some(b=>Math.abs(b.x-o.x)<=b.w/2+.4&&Math.abs(b.z-o.z)<=b.d/2+.4)&&(h=>h>=o.floor-.2&&h<o.top)(ground(o.x,o.z))).map(o=>[o.x,o.z,o.floor,o.top].map(n=>n.toFixed(1)).join(' '));
 console.log(`street-ride ${which}: from ${from} records without height eight ways, held ${held}; strips at a player's height with nothing solid there: ${low.length}`);
 if(process.env.ALL)for(const q of stops)console.log('  ',JSON.stringify(q));
 console.log(`street-ride ${which}: ${world.roads.length} roads, ${ways} ways, ${stops.length} stopped, ${marks.length} of them by nothing one can see, ${flat.length} records without height`);
 assert.equal(held,0,'held on a record without height');assert.equal(low.join('; '),'','a strip nobody sees at a player\'s height');assert(ways>200,'ways');assert.equal(JSON.stringify(marks.slice(0,5)),'[]','stopped with nothing in the way');process.exit();})().catch(e=>{console.error(e.message);process.exit(1);});
