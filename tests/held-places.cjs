#!/usr/bin/env node
// Places that held a player for good (found by pushing the game's own walker everywhere, Dec 31 2026). Each is asked here with that same walker:
//  1. the stadium's top: every landing from the sky ends where one can walk on (the outer edge of the roof put one inside its hedge);
//  2. the Summit station's house, walls round nothing: no landing in it;
//  3. a ride beside the Seaside Café and behind the East Pier's hut finds its way out;
//  4. ?shore=1: the crafted tree on the south cove's knoll stands on the ground, its leaves over a player's head.
// usage: node tests/held-places.cjs [flat]   (the raised island, or the one without switches; about a minute)   FI_OLD=<commit>: with that commit's code
const path=require('node:path'),{execFileSync}=require('node:child_process'),base=path.join(__dirname,'..'),flat=process.argv[2]==='flat',old=process.env.FI_OLD;
const sources=old?Object.fromEntries(['lib/town/rooftopTravel.ts','lib/town/world.ts'].map(f=>[f,execFileSync('git',['show',old+':'+f],{cwd:base,encoding:'utf8',maxBuffer:1e8})])):{};
let failed=0;const ok=(good,name,more)=>{if(!good)failed++;console.log((good?'ok   ':'FAIL ')+name+': '+more);};
(async()=>{const {world,obstacles,L}=await require('../scripts/island-world-load.cjs').loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'+(flat?'':'&shore=1'),sources});
 const R=L('lib/town/rideRamps.ts'),S=L('lib/town/simulation.ts'),ground=L('lib/town/venues.ts').fieldSurfaceHeight,ramps=[...R.planRideRamps(world.roads,obstacles,world.surfaceAreas.filter(a=>a.kind==='path')),...R.planRoofRamps(world.buildings)];
 const p={x:0,z:60},v={x:0,z:0},t=L('lib/town/rooftopTravel.ts').createRooftopTravel([...world.buildings,...world.walkSurfaces],obstacles,p,world.roofObstacles,(x,z)=>R.rampSurface(ramps,x,z),world.landingExclusions,world.canopies);
 // held down one way for n ticks of 1/30 s from (x, z): how far away
 const push=(x,z,h,mode,a,n,far)=>{p.x=x;p.z=z;v.x=v.z=0;t.reset(x,z,h);const input={x:Math.cos(a),z:Math.sin(a),sprint:false};let m=0;for(let i=0;i<n&&m<far;i++){t.update(1/30,p,v,input,mode);m=Math.max(m,Math.hypot(p.x-x,p.z-z));if(t.state.falling||t.jump.active)return far;}return m;};
 const best=(x,z,h)=>{let m=0;for(let k=0;k<8&&m<1.2;k++)m=Math.max(m,push(x,z,h,'walk',k*Math.PI/4,30,1.2));return m;};
 {const bowl=L('lib/town/stadium2Land.ts').S2RT.flight,sky=(x,z)=>t.canLand(x,z,Infinity),held=[];let n=0,far=0;
  const ask=(x,z)=>{const q=bowl.landAt(x,z,sky);if(!q)return;const h=t.surface(q.x,q.z,Infinity);if(h<ground(q.x,q.z)+1)return;n++;far=Math.max(far,Math.hypot(q.x-x,q.z-z));if(best(q.x,q.z,h)<1.2)held.push(q.x.toFixed(1)+','+q.z.toFixed(1));};
  for(let x=-372;x<-202;x+=6.3)for(let z=-160;z<53;z+=6.3)ask(x,z);for(let z=-112;z<4;z+=4)for(const x of [-369,-206])ask(x,z);for(let x=-322;x<-250;x+=4)ask(x,-155);for(const q of [[-355,35],[-235,45],[-329.9,14.8],[-245.1,14.8],[-334.7,-118.9],[-238.7,10.2]])ask(...q);
  ok(n>300&&!held.length&&far<9,'landings on top of the stadium',`${n}, held ${held.length} ${held.slice(0,4).join(' ')}, moved ${far.toFixed(1)} m at most`);}
 {const inside=[];for(let u=-3.3;u<=3.3;u+=.3)for(let w=-1.5;w<=1.5;w+=.3){const x=503.75+u*.794+w*.608,z=192.3-u*.608+w*.794;if(t.canLand(x,z,Infinity))inside.push([x,z]);}const to=t.findLanding(503.7,192.2);
  ok(!inside.length&&best(to.x,to.z,t.surface(to.x,to.z,Infinity))>=1.2,'the Summit station\'s house',`${inside.length} landings in it, one lands at ${to.x.toFixed(1)},${to.z.toFixed(1)}`);}
 // everywhere a ride gets to in short pushes, the furthest first; out = 9 m away
 const out=(x,z,mode)=>{const seen=new Set(),q=[[x,z]];while(q.length&&seen.size<90){let b=0;q.forEach((c,i)=>{if(Math.hypot(c[0]-x,c[1]-z)>Math.hypot(q[b][0]-x,q[b][1]-z))b=i;});const [cx,cz]=q.splice(b,1)[0];for(let d=0;d<12;d++){push(cx,cz,t.surface(cx,cz),mode,d*Math.PI/6,12,99);if(Math.hypot(p.x-x,p.z-z)>9)return true;const k=Math.round(p.x*1.5)+','+Math.round(p.z*1.5);if(!seen.has(k)){seen.add(k);q.push([p.x,p.z]);}}}return false;};
 for(const [name,spots] of [['beside the Seaside Café',[[715.4,-94],[715.4,-92.5],[715,-90],[713.5,-87.5]]],['behind the East Pier\'s hut',[[350,67],[350.2,68],[350,69]]]]){const held=[];for(const [x,z] of spots)for(const mode of ['scooter','bike','moped'])if(!out(x,z,mode))held.push(mode+' '+x+','+z);ok(!held.length,name,`${spots.length*3} rides, held ${held.length}`);}
 if(!flat){const X=28.6,Z=105.67,strips=world.roofObstacles.filter(o=>o.noLanding&&o.top-o.floor>.01&&Math.hypot(o.x-X,o.z-Z)<2.5),low=Math.min(...strips.map(o=>o.floor-Math.max(...[-1,0,1].map(k=>ground(o.x+k*o.w/2,o.z)))));let held=0;for(const [x,z] of [[25.8,103.9],[25.6,105.7],[26.4,107.5],[31.5,107.6]])if(best(x,z,t.surface(x,z))<1.2)held++;
  ok(strips.length===3&&low>1.7&&!held,'the tree on the cove\'s knoll',`${strips.length} strips, ${low.toFixed(2)} m over the ground, held at ${held} of 4 places`);}
 process.exit(failed?1:0);})().catch(e=>{console.error(e);process.exit(1);});
