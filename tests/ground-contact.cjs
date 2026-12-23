// CONTACT-1 (Dec 22 2026; owner: "things were floating ... throughout the island"): boots and wheels touch the ground as it is DRAWN, on the main
// island, Coral Cay and Summit Isle. Random spots of the real island (tests/lib/ground-world.cjs), both boots of somebody who stands there and both
// tyres of a scooter and a bike, placed by the game's own functions, against the island's meshes (scripts/drawn-ground.cjs).
// Limits: 1.5 cm on the level, 3 cm on slopes. FI_CONTACT=0: as it was before (fails). `--list` prints the spots that miss. About 25 s, 1.2 GB.
const assert=require('node:assert/strict'),{drawnLayers,ground}=require('../scripts/drawn-ground.cjs');
const LEVEL=.015,SLOPE=.03,STEP=+(process.env.STEP||5),off=process.env.FI_CONTACT==='0',old=process.env.FI_STADIUM==='old';
(async()=>{const W=await require('./lib/ground-world.cjs').groundWorld(old?'?look=comic&lag_stadium2=0':'?look=comic&lag_stadium2=1'),{L,V,scene,travel,world}=W;{const D=L('lib/town/drawnFloor.ts');Object.assign(travel,{drawn:{floor:D.drawnFloor,y:D.drawnY}});}/* as Town does */L('lib/town/roofSlope.ts').installRoofSlope(travel,world);L('lib/town/fields.ts').buildFormatFields(scene);
 const land=L('lib/town/landmass.ts').onLand,P=L('lib/town/rideSurfacePose.ts'),D=L('lib/town/drawnFloor.ts'),walk=V.fieldSurfaceHeight,isle=(x,z)=>x<330?'main island':z<-32?'Coral Cay':'Summit Isle',v=old?'':'.s2';
 if(!off){const g=L('lib/town/groundDrop.ts').createGroundDrop(world,L('lib/town/groundPlaces'+v+'.data.ts').GROUND_PLACES);if(process.env.TABLE!=='0')g.table(L('lib/town/groundDrop'+v+'.data.ts').GROUND_DROP);D.setGroundDrop(g,(x,z,from)=>travel.surface(x,z,from));}
 const ride=(x,z)=>{const h=walk(x,z),f=travel.surface(x,z,h);return f>h+.005&&f<h+.3?f:D.drawnFloor(x,z,h);};/* Town.tsx rideGround */
 const pts=[],spot=(x,z)=>{const p=(x,z)=>pts.push({x,z,y:walk(x,z)})-1,around=[],far=[];const at=p(x,z);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if(a||b)around.push(p(x+a*.2,z+b*.2));for(let k=0;k<6;k++)far.push(p(x+Math.cos(k*1.047)*.55,z+Math.sin(k*1.047)*.55));return {at,around,far};};
 let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,spots=[];let decks=0;
 for(let i=-334;i<820;i+=STEP)for(let j=-284;j<264;j+=STEP){const x=i+rnd()*STEP,z=j+rnd()*STEP,yaw=rnd()*Math.PI*2;if(!land(x,z))continue;const g=walk(x,z);if(Math.abs(travel.surface(x,z,g+.6)-g)>1e-4||travel.hooks.at(x,z,g,.9))continue;
  const s=Math.sin(yaw),c=Math.cos(yaw),on=[];
  const slope=Math.hypot(walk(x+.5,z)-walk(x-.5,z),walk(x,z+.5)-walk(x,z-.5))>.05;
  // on a slope each boot follows the drawn floor under it (footSlope.ts, 1.3 cm of sole in the grass); on the level both are 0.2 cm over the root
  for(const q of [-.12,.12]){const a=x+c*q,b=z-s*q;on.push({...spot(a,b),y:slope?D.drawnFloor(a,b,walk(a,b))-.013:D.drawnY(x,z,g)+.002,who:'boots'});}
  for(const m of ['scooter','bike']){const o=P.rideSlopePose(m,x,z,yaw,ride,0,{height:0,pitch:0,roll:0},off?0:P.rideClearance(m)),b=P.rideWheelbase(m);for(const q of [b.front,-b.rear]){const r=q*Math.cos(o.pitch);on.push({...spot(x+s*r,z+c*r),y:o.height-Math.sin(o.pitch)*q,who:'wheels',ride:m});}}
  if(on.some(o=>{const p=pts[o.at];return travel.surface(p.x,p.z,p.y+.3)-p.y>.005;})){decks++;continue;}
  spots.push({x,z,g,slope,isle:isle(x,z),on});}
 const layers=drawnLayers(W,pts),at=s=>ground(layers[s.at],pts[s.at].y,s.around.map(i=>[layers[i],pts[i].y]));
 const sums={},miss=[];let edges=0;
 for(const s of spots){const g=s.on.map(at);
  // beside an edge (a path's border, a kerb, a bank) the ground under the spot is not one surface: the step is eased over half a metre there
  const d=g.map((l,i)=>l?pts[s.on[i].at].y-l[0]:NaN).filter(q=>q===q);if(!d.length)continue;const m=d[0],same=i=>layers[i].some(l=>Math.abs(pts[i].y-l[0]-m)<.03);
  if(d.length<g.length||d.some(q=>Math.abs(q-m)>.02)||s.on.some(o=>!o.far.every(same))){edges++;continue;}
  for(const [who,ride] of [['boots'],['wheels','scooter'],['wheels','bike']]){let worst=0;s.on.forEach((o,i)=>{if(o.who!==who||o.ride!==ride)return;const e=o.y-g[i][0];if(Math.abs(e)>Math.abs(worst))worst=e;});const k=s.isle+', '+(s.slope?'slopes':'level')+', '+who,q=sums[k]??={n:0,bad:0,gaps:[]};q.n++;q.gaps.push(worst);if(Math.abs(worst)>(s.slope?SLOPE:LEVEL)+1e-6){q.bad++;miss.push(k+' at '+s.x.toFixed(1)+','+s.z.toFixed(1)+': '+(worst*100).toFixed(1)+' cm ('+g[0][1].slice(0,40)+')');}}}
 let bad=0;for(const [k,q] of Object.entries(sums).sort()){q.gaps.sort((a,b)=>a-b);const p=f=>(q.gaps[Math.min(q.n-1,q.n*f|0)]*100).toFixed(1).padStart(6);console.log(k.padEnd(32),String(q.n).padStart(5),'spots, gap in cm at 1 / 50 / 99 %:',p(.01),p(.5),p(.99),'  over the limit',(100*q.bad/q.n).toFixed(1)+' %');if(q.bad>q.n*.03)bad++;}
 console.log(spots.length,'spots,',edges,'beside an edge;',decks,'more beside a deck');if(process.argv.includes('--list'))console.log(miss.join('\n'));
 assert.equal(bad,0,'more than 3 % of the spots of a kind miss the limit (a changed ground? node scripts/gen-ground-drop.cjs)');console.log('ground-contact: ok');process.exit(0);
})().catch(e=>{console.error(e.message||e);process.exit(1);});
