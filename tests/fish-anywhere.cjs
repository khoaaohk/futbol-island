#!/usr/bin/env node
// Fishing from anywhere (?hands=1, lib/town/fishing/anywhere.ts) in the finished island, as it is and with the raised shore (?shore=1).
//  1. every coast, every 4 m: what is offered lands in open water, never on sand, rock, a deck, through a wall or where a shark swims; so do 8 quick casts there
//  2. the west cliffs' edge, the surf deck, Nando's home, the bridges' platforms (and "not on the rails"), with the walk out to a platform and back
//  3. which fish: a spot's own table near it, else the everyday fish of that coast, worth the same a minute as a shore spot, and nothing that lives in one place only
//  4. saves: a catch in open water counts for its species, never for a place
//  5. the view has the angler and the float in it from any height; the catch comes up outside the wall; the switch is one and the same test everywhere
// Jan 1 2027. usage: node tests/fish-anywhere.cjs   (about 60 s, 1.5 GB)
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),base=path.join(__dirname,'..'),T=require('three');
const only=process.argv[2];
const say=(...a)=>console.log('  ',...a);
async function island(name,search){console.log(name);
 const {world,obstacles,L}=await require('../scripts/island-world-load.cjs').loadIslandWorld(base,{search});
 const C=L('lib/town/fishing/fishCatalog.ts'),A=L('lib/town/fishing/anywhere.ts'),Aim=L('lib/town/fishing/fishingAim.ts'),Core=L('lib/town/fishing/fishingCore.ts'),D=L('lib/town/landableDecks.ts'),sim=L('lib/town/simulation.ts'),ground=L('lib/town/venues.ts').fieldSurfaceHeight;
 const SH=L('lib/town/shoreline.ts'),cay=L('lib/town/coralCay.ts'),sum=L('lib/town/summitIsle.ts'),onLand=L('lib/town/landmass.ts').onLand,TL=L('lib/town/trainLayout.ts'),R=L('lib/town/fishing/railPlatforms.ts'),cove=L('lib/town/shoreHills/gate.ts').cove(),Pl=L('lib/town/stilt/plan.ts'),door=L('lib/town/stilt/door.ts').STILT_AT,P=L('lib/surf/islandArea.tsx').POINT,edge=L('lib/surf/islandEdge.ts');
 for(const d of TL.trestleDecks())D.registerLandableDeck(d);for(const p of R.railPlatforms())D.registerLandableDeck(R.platformDeck(p));
 D.registerLandableDeck({id:'surf-point',x:P.x,z:P.z,w:P.w,d:P.d,yaw:0,height:P.y,floating:true});
 const B=Pl.BOUNDS;if(cove)D.registerLandableDeck({id:'stilt-house',x:door.x+(B[0]+B[1])/2,z:door.z+(B[2]+B[3])/2,w:B[1]-B[0],d:B[3]-B[2],yaw:0,height:0,floating:true,contains:(x,z)=>Pl.floorFor(x-door.x,z-door.z,1e9)>-1,distance:(x,z)=>Pl.outside(x-door.x,z-door.z)});
 const cell=new Map(),key=(x,z)=>Math.floor(x/20)+','+Math.floor(z/20);for(const o of obstacles)for(let i=Math.floor((o.x-o.w/2-1)/20);i<=Math.floor((o.x+o.w/2+1)/20);i++)for(let j=Math.floor((o.z-o.d/2-1)/20);j<=Math.floor((o.z+o.d/2+1)/20);j++){const k=i+','+j;if(!cell.has(k))cell.set(k,[]);cell.get(k).push(o);}
 const solid=(x,z,pad=.6)=>(cell.get(key(x,z))??[]).some(o=>sim.insideObstacle(x,z,o,pad)),ports={ground,walls:world.buildings,solid};
 const loops=[...cay.SHARK_LOOPS,...L('lib/town/summitSeaLife.ts').SUMMIT_SHARK_LOOPS];
 const shark=(x,z)=>{let d=1e9;for(const l of loops)for(const p of l.points)d=Math.min(d,Math.hypot(p.x-x,p.z-z));return d;};
 const inHome=(x,z)=>cove&&Math.abs(x-door.x)<26&&Math.abs(z-door.z)<26;
 /** Said again in this file's own words: may a float lie here? */
 const bad=(x,z,pond)=>{const u=x-door.x,v=z-door.z,a=x-P.x,b=z-P.z;
  if(pond)return L('lib/town/westParkLayout.ts').inPond(x,z)?null:'not in the pond';
  if(onLand(x,z))return 'land';if(D.onLandableDeck(x,z))return 'a deck';if(TL.trainDeckAt(x,z))return 'the rails';if(cove&&(cove.onNewLand?.(x,z)||cove.newLandDistance(x,z)<=0))return 'a cliff';
  if(solid(x,z,0))return 'a thing in the water';if(C.DEEP_SEA_BOATS?.some?.(()=>false))return 'a boat';if(L('lib/town/fishing/deepSeaBoatData.ts').onBoatHull(x,z))return 'a boat';
  if(inHome(x,z)&&(Pl.inPost(u,v)||Pl.boatAt(u,v,0)||Pl.floorFor(u,v,1e9)>-1))return 'Nando\'s post, boat or floor';
  if(Math.abs(a)<P.w/2&&Math.abs(b)<P.d/2||edge.stairOut(x,z)>=0)return 'the surf deck';if(b<-P.d/2&&Math.abs(a)<20&&b>-60)return 'where the surf starts';
  if(shark(x,z)<4.2)return 'a shark';return null;};
 const wall=(p,q,straight=true)=>{const n=Math.ceil(Math.hypot(q.x-p.x,q.z-p.z)/.3);for(let i=1;i<=n;i++){const x=p.x+(q.x-p.x)*i/n,z=p.z+(q.z-p.z)*i/n;if(inHome(x,z)&&(sol=Pl.SOLIDS.find(s=>!s.rail&&(s.id==='house'||straight&&s.w+s.d>.9)/* a post is no wall, and an aimed line goes past a low thing's corner */&&s.top>p.y+1.7&&s.floor<p.y+1.3&&Math.abs(x-door.x-s.u)<s.w/2&&Math.abs(z-door.z-s.v)<s.d/2)))return 'Nando\'s '+sol.id+' to '+q.x.toFixed(1)+','+q.z.toFixed(1);if(world.buildings.some(b=>b.height>p.y+1.6&&Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2))return 'a wall at '+x.toFixed(1)+','+z.toFixed(1);if(ground(x,z)>p.y+1.7/* the rod is higher */&&!D.onLandableDeck(x,z))return `ground ${ground(x,z).toFixed(1)} at ${x.toFixed(1)},${z.toFixed(1)}`;}return null;};
 let sol;let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;let n=0,casts=0;const means=[],tall=[],quick=[0,0];
 const check=(p,where)=>{const r=A.offerCast(p,ports);if(!r.cast){assert(!A.offerCast(p,{...ports,quick:true}).cast,where+': the button says yes, the cast says no');assert(r.why&&r.why.length<48&&!/[\u2013\u2014-]/.test(r.why),'says why');return r;}
  const q0=A.offerCast(p,{...ports,quick:true});quick[0]++;if(!q0.cast)quick[1]++;
  const c=r.cast,at=where+' '+p.x.toFixed(1)+','+p.z.toFixed(1)+' h'+p.y.toFixed(1);n++;
  for(const q of [c.area.base,...Array.from({length:8},()=>Aim.quickCast(c.area,rnd,c.wet)),Aim.clampAim(c.area,Aim.aimPolar(c.area,1,1),c.wet),Aim.clampAim(c.area,Aim.aimPolar(c.area,-1,0),c.wet)]){casts++;const b=bad(q.x,q.z,c.pond);assert(!b,`${at}: the float lies on ${b} at ${q.x.toFixed(1)},${q.z.toFixed(1)}`);{const w=wall(p,q,q===c.area.base);assert(!w,at+': through '+w);}assert(q.distance>=(c.pond?1.5:2)&&q.distance<=26,at+': '+q.distance);}
  const path=Core.planApproach(c.area.base,rnd,C.fishById('mackerel'),c.wet);for(const q of path.points.slice(4))if(!c.pond)assert(!onLand(c.area.base.x+q.x,c.area.base.z+q.z),at+': the fish swims over land');
  // the table
  const W=c.place.weights,ids=Object.keys(W),total=ids.reduce((s,i)=>s+W[i],0),mean=ids.reduce((s,i)=>s+W[i]*C.fishById(i).price,0)/total;
  if(c.place.id===A.OPEN_WATER){for(const i of ids){const f=C.fishById(i);assert(!C.isExclusive(f)&&!f.when&&f.rarity!=='legendary'&&!C.isDeepSeaSpecial(f),at+': '+i+' does not live here');}
   assert(ids.length>=4,at+': only '+ids);assert(!C.SHORE_SPOTS.some(s=>!s.pond&&Math.hypot(s.x-p.x,s.z-p.z)<A.NEAR),at+': a spot is near');assert(!C.spotById(c.place.id));means.push(mean*.8/(.6+(c.place.biteDelay??0)/60));if(p.y>A.TALL)tall.push(mean);}
  else{const s=C.spotById(c.place.id);assert(s&&!s.boat&&!!s.pond===c.pond&&(c.pond||Math.hypot(s.x-p.x,s.z-p.z)<=A.NEAR),at+': '+c.place.id);assert.deepEqual(ids,Object.keys(s.weights),at+': the whole table');}
  return r;};
 // 1 every coast
 const rings={town:[SH.ISLAND_SHORE,SH.onIsland],'Coral Cay':[cay.CAY_SHORE,cay.onCay],'Summit Isle':[Array.from({length:180},(_,i)=>{const a=i/90*Math.PI,r=sum.coastRadius(a);return {x:sum.SUMMIT_CENTER.x+Math.cos(a)*r,z:sum.SUMMIT_CENTER.z+Math.sin(a)*r};}),sum.onSummitIsle]};
 for(const [id,[ring,on]] of Object.entries(rings)){let stands=0,ok=0,ms=0;const no={};
  for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],l=Math.hypot(b.x-a.x,b.z-a.z);if(!l)continue;for(let d=0;d<l;d+=4)for(const s of [2.5,-2.5]){const x=a.x+(b.x-a.x)*d/l-(b.z-a.z)/l*s,z=a.z+(b.z-a.z)*d/l+(b.x-a.x)/l*s;if(!on(x,z)||solid(x,z,.3))continue;
    const y=Math.max(ground(x,z),id==='Summit Isle'?sum.summitGround(x,z):0);if(y>3.5)continue;/* the brink has its own walk below */stands++;const t=performance.now(),r=check({x,z,y,yaw:rnd()*6.28},id);ms+=performance.now()-t;if(r.cast)ok++;else no[r.why]=(no[r.why]??0)+1;}}
  say(id+':',ok,'of',stands,'places to stand',JSON.stringify(no));assert(ok>stands*.8,id+': too few places');}
 // everything else one walks on: the road to the cay, the sandbars, the east pier, the café's deck
 {let stands=0,ok=0;const no={};for(let x=180;x<760;x+=4)for(let z=-330;z<330;z+=4){if(!onLand(x,z)||SH.onIsland(x,z)||cay.onCay(x,z)||sum.onSummitIsle(x,z)||TL.trainDeckAt(x,z)||solid(x,z,.3))continue;const y=ground(x,z);if(y>3.5)continue;stands++;const r=check({x,z,y,yaw:rnd()*6.28},'road, sandbar or pier');if(r.cast)ok++;else no[r.why]=(no[r.why]??0)+1;}say('road to the cay, sandbars, piers:',ok,'of',stands,JSON.stringify(no));assert(ok>stands*.5);}
 // spots: each one's own fish
 for(const s of C.SHORE_SPOTS){const r=A.offerCast({x:s.x,z:s.z,y:ground(s.x,s.z),yaw:Math.atan2(s.buoy.x-s.x,s.buoy.z-s.z)},ports);if(r.cast)assert.equal(r.cast.place.id,s.id);else say('no cast at the post of',s.id,r.why);}
 // inland
 assert.equal(A.offerCast({x:0,z:0,y:0,yaw:0},ports).why,A.WHY.water);
 // 2 cliffs
 if(cove){const box=L('lib/town/shoreWest/index.ts').WEST_BOX;let stands=0,ok=0,top=0;const views=[];for(let x=box.minX;x<box.maxX;x+=3)for(let z=box.minZ;z<box.maxZ;z+=3){if(!cove.standsOnHeadland(x,z))continue;const y=ground(x,z);if(y<4||y>A.TOP||solid(x,z,.3))continue;let brink=false;for(let k=0;k<16&&!brink;k++)brink=ground(x+Math.cos(k*Math.PI/8)*2.5,z+Math.sin(k*Math.PI/8)*2.5)<1.2&&A.openSea(x+Math.cos(k*Math.PI/8)*5,z+Math.sin(k*Math.PI/8)*5);if(!brink)continue;stands++;const r=check({x,z,y,yaw:rnd()*6.28},'cliff');if(r.cast){ok++;top=Math.max(top,y);assert(r.cast.drop>4);if(ok%3===0)views.push({x,z,y,c:r.cast});}}
  say('cliff edge:',ok,'of',stands,'up to',top.toFixed(1)+' m');assert(stands>20&&ok>stands*.7&&top>9);
  // the picture of a cast from there: no land between the camera and the angler or the float
  const {createFishingCamera}=L('lib/town/fishing/fishingCamera.ts');const hid=(e,t)=>{for(let i=0;i<60;i++){const k=i/60*.95;if(ground(e.x+(t[0]-e.x)*k,e.z+(t[2]-e.z)*k)>e.y+(t[1]-e.y)*k-.05)return true;}return false;};const n=[0,0,0],out=[0,0],worst=[];
  for(const a of [375/667,390/844,844/390,1.6])for(const {x,z,y,c} of views){n[2]++;for(const now of [0,1]){const cam=createFishingCamera(),pc=new T.PerspectiveCamera(40,a,.1,500),d=c.area.dir,D=(c.area.min+c.area.max)/2;cam.begin({x,z},d,D,undefined,undefined,c.drop,now?c.ground:undefined);pc.position.set(x+16,y+23,z+33);cam.apply(pc,.05,true);
   const e=cam.shot.pos;if(hid(e,[x,y+1.3,z])||hid(e,[x+d.x*D,0,z+d.z*D]))n[now]++;
   {pc.position.copy(e);pc.lookAt(cam.shot.look);pc.updateMatrixWorld();const v=new T.Vector3(x,y+1.3,z).project(pc);if(Math.abs(v.x)>.9||Math.abs(v.y)>.93){out[now]++;if(now)worst.push([x,z,+a.toFixed(2),+v.x.toFixed(2),+v.y.toFixed(2)]);}}}}
  say('angler or float behind rock:',n[0],'before,',n[1],'now, of',n[2],'pictures');say('angler outside the picture:',out[0],'before,',out[1],'now',JSON.stringify(worst.slice(0,8)));assert(n[1]<=n[2]*.05,'rock hides the angler');assert.equal(out[1],0);
  // Nando's home: all floors by the water
  let h=0,hok=0;const by={};for(let u=B[0];u<=B[1];u+=1)for(let v=B[2];v<=B[3];v+=1)for(const lv of [.6,2,5]){const y=Pl.standFor(u,v,lv);if(!(y>=-.1)||Math.abs(y-lv)>1.2||Pl.inPost(u,v)||Pl.SOLIDS.some(s=>Math.abs(u-s.u)<s.w/2+.3&&Math.abs(v-s.v)<s.d/2+.3&&s.top>y+.4&&s.floor<y+1.5))continue;h++;const r=check({x:door.x+u,z:door.z+v,y,yaw:rnd()*6.28},'Nando');const f=y<.3?'dock':y<1.2?'walkways':y<3?'decks':'upstairs';(by[f]??=[0,0])[1]++;if(r.cast){hok++;by[f][0]++;}}
  say('Nando\'s home:',hok,'of',h,JSON.stringify(by));assert(hok>h*.6);}
 // the surf deck
 {let k=0,ok=0;for(let x=-P.w/2+.5;x<P.w/2;x+=1)for(let z=-P.d/2+.5;z<P.d/2;z+=1)for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){k++;const r=check({x:P.x+x,z:P.z+z,y:P.y,yaw},'surf deck');if(r.cast)ok++;}say('the surf deck:',ok,'of',k);assert(ok>k*.6);
  const look=A.offerCast({x:P.x+1,z:P.z-P.d/2+.6,y:P.y,yaw:Math.PI},ports);if(look.cast)assert(look.cast.area.base.z>P.z-P.d/2-4,'at the gate the sea in front stays free');}
 // the bridges
 const make=p=>L('lib/town/rooftopTravel.ts').createRooftopTravel([...world.buildings,...world.walkSurfaces],obstacles,p,[...world.roofObstacles,...R.railPlatforms().flatMap(R.platformSolids)],(x,z,from)=>TL.trainWalkHeight(x,z,from),world.landingExclusions,world.canopies);
 D.swimWall.h=R.onPlatform;D.swimWall.k=R.platformGap;const layout=TL.trainLayout();
 for(const p of R.railPlatforms()){assert(layout.piers.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>3.5),p.id+' stands at a pier');
  assert.equal(A.offerCast({x:p.x,z:p.z,y:p.y,yaw:0},ports).why,A.WHY.rails);assert.equal(A.offerCast({...R.world(p,12,.3),y:TL.trainWalkHeight(...Object.values(R.world(p,12,.3))),yaw:0},ports).why,A.WHY.rails);
  const out=R.world(p,0,3.2),r=check({...out,y:p.y,yaw:Math.atan2(p.nx,p.nz)},p.id);assert(r.cast,p.id+': '+r.why);const d=TL.trainLayout&&L('lib/town/trainTrack.ts').trackNearest(r.cast.area.base.x,r.cast.area.base.z,6);assert(!d||d.d>4,p.id+' casts at the bridge');
  for(const [a,b,end,low] of [[[0,0],[0,3.4],q=>q.v>3.2,-.1],[[0,3.4],[0,0],q=>Math.abs(q.v)<.3,-.1],[[0,3],[4,3],q=>q.u<1.5,-.1],[[0,3],[0,8],q=>q.v<3.9,-.1],[[1.1,2.4],[1.1,0],q=>q.v<.8||q.v>1.2,-.1],[[-4,.75],[4,.75],q=>q.u>3.5&&q.v<1.3,-.4]]){const s=R.world(p,...a),e=R.world(p,...b),l=Math.hypot(e.x-s.x,e.z-s.z),q={...s},v={x:0,z:0},t=make(q);t.reset(s.x,s.z);t.state.height=p.y;let m=9;
   for(let i=0;i<240;i++){t.update(1/60,q,v,{x:(e.x-s.x)/l,z:(e.z-s.z)/l,sprint:false},'walk');m=Math.min(m,t.state.height-p.y);if((q.x-s.x)*(e.x-s.x)+(q.z-s.z)*(e.z-s.z)>=l*l)break;}const g=R.local(p,q.x,q.z);assert(end(g)&&m>low&&!t.state.falling,`${p.id} ${a} to ${b}: ended ${g.u.toFixed(2)},${g.v.toFixed(2)} lowest ${m.toFixed(2)}`);}}
 D.swimWall.h=D.swimWall.k=undefined;say('platforms: 4, out and back, the rails hold');
 // 3 money
 const ev=s=>{const w=Object.entries(s.weights),t=w.reduce((k,[,x])=>k+x,0);return w.reduce((k,[i,x])=>k+x/t*C.fishById(i).price,0);},shore=C.SHORE_SPOTS.map(s=>ev(s)*.8/.6),avg=shore.reduce((a,b)=>a+b)/shore.length;
 say('coins a minute: shore spots',Math.min(...shore).toFixed(2),'to',Math.max(...shore).toFixed(2),'average',avg.toFixed(2),'; open water',Math.min(...means).toFixed(2),'to',Math.max(...means).toFixed(2),'; a fish from a cliff',tall.length?(tall.reduce((a,b)=>a+b)/tall.length).toFixed(2):'none');
 assert(Math.min(...means)>=Math.min(...shore)&&Math.max(...means)<=Math.max(...shore)&&Math.abs(means.reduce((a,b)=>a+b)/means.length-avg)<.25);
 say(n,'offers,',casts,'casts, all in open water; the quick look misses',quick[1]);assert(quick[1]<n*.02);
}
async function rest(){console.log('the rest');
 const load=require('./summit-harness.cjs').createLoader(),A=load('lib/town/fishing/anywhere.ts'),L=load('lib/town/fishing/fishingLog.ts'),M=load('lib/town/market/marketStand.ts'),H=load('lib/town/handTool.ts');load('lib/town/fishing/fishCatalog.ts');
 const c={id:'mackerel',size:30,spot:A.OPEN_WATER,now:Date.parse('2027-01-01T12:00:00Z'),day:'2027-01-01',speciesCaught:1},kept=log=>JSON.stringify(L.sanitizeLog(JSON.parse(JSON.stringify(log))));
 const log=L.logCatch(L.emptyLog(),c).log,pity=L.bumpPity(log,A.OPEN_WATER,['tuna'],'mackerel');assert(!kept(log).includes(A.OPEN_WATER)&&!log.clues.length&&!Object.keys(log.kinds).length,'the log keeps no such place');assert(!kept(pity).includes(A.OPEN_WATER));
 const F=load('lib/town/fishing/fishingCore.ts'),book=F.sanitizeFishbook(JSON.parse(JSON.stringify(F.recordCatch(F.emptyFishbook(),'mackerel',30,c.now).book??F.recordCatch(F.emptyFishbook(),'mackerel',30,c.now))));assert(JSON.stringify(book).includes('mackerel'),'the Fishbook has the species');
 const S=load('lib/town/fishing/fishingSession.ts').createFishingSession;if(S){const api=S();api.startCast({place:{id:A.OPEN_WATER}});assert(api.takeCast()&&!api.takeCast());api.begin(A.OPEN_WATER);assert.equal(api.getView().spotId,A.OPEN_WATER);api.startCast({});api.stop();assert(!api.takeCast(),'stop drops a cast that waits');}
 assert.equal(M.nearestFishBuyer(A.OPEN_WATER),'rosa');
 // the view
 const {createFishingCamera}=load('lib/town/fishing/fishingCamera.ts');for(const a of [375/667,390/844,844/390,1.6])for(const [h,d] of [[.5,10],[3,12],[5,13],[9.5,14],[14,18]]){const c=createFishingCamera(),cam=new T.PerspectiveCamera(40,a,.1,500);c.begin({x:0,z:0},{x:0,z:1},d,undefined,undefined,h);for(let i=0;i<60;i++){cam.position.set(16,h+23,33);c.apply(cam,.05,false);}cam.updateMatrixWorld();cam.updateProjectionMatrix();
  for(const [w,y,z] of [['the angler',h+1.5,0],['the float',-.4,d]]){const v=new T.Vector3(0,y,z).project(cam);assert(Math.abs(v.x)<.8&&v.y<.75&&v.y>-.88,`${w} out of the picture at ${h} m, ${a.toFixed(2)}: ${v.x.toFixed(2)},${v.y.toFixed(2)}`);}}
 // the catch comes up outside the wall
 const V=load('lib/town/fishing/fishingVisuals.ts'),from={x:0,y:-.4,z:12},to={x:0,y:12,z:0},q={x:0,y:0,z:0};let y0=-9;for(let u=0;u<=1.0001;u+=.02){V.climbPath(u,from,to,{x:0,z:1},4,q);if(q.y>1&&q.y<11.4)assert(q.z>3.9,'in the wall at '+q.y.toFixed(1)+': '+q.z.toFixed(2));if(u<.8)assert(q.y>=y0-1e-6);y0=q.y;}assert(Math.hypot(q.x-to.x,q.y-to.y,q.z-to.z)<.01);
 // the switch
 const town=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8');assert(town.includes("HANDS=typeof window!=='undefined'&&newIsland(window.location.search,'hands')"),'the switch in Town');for(const [s,on] of [['',false],['?hands=1',true],['?look=comic&hands=1',true],['?hands=10',false],['?hands=0',false],['?xhands=1',false],['?hands=1&shore=1',true]])assert.equal(H.handsWanted(s),on,s);
 assert(!/^import (?!type).*(handsTown|anywhere|HandToolButton|railPlatforms)/m.test(town),'nothing of it in the first download');assert(town.includes('createDigging(')&&town.includes('hands.update('),'both halves are mounted');
 for(const f of fs.readdirSync(path.join(base,'lib/town/fishing')))if(!/^(handsTown|anywhere|railPlatforms)\.ts$/.test(f)&&f.endsWith('.ts'))assert(!/^import (?!type).*'\.\/(handsTown|anywhere|railPlatforms)'/m.test(fs.readFileSync(path.join(base,'lib/town/fishing',f),'utf8')),f);
 const css=fs.readFileSync(path.join(base,'components/HandToolButton.module.css'),'utf8'),btn=fs.readFileSync(path.join(base,'components/HandToolButton.tsx'),'utf8');assert(/\.root\{position:relative[^}]*grid-column:1;grid-row:1\}/.test(css),'the free cell');assert(!/pointerId/.test(btn));for(const w of btn.match(/'[A-Z][a-z][^']*'/g))assert(!/[\u2013\u2014]/.test(w),w);
}
(async()=>{if(!only||only==='now')await island('the island as it is','?look=comic');if(!only||only==='shore')await island('the raised shore','?look=comic&lag_stadium2=1&shore=1');if(!only||only==='rest')await rest();console.log('fish-anywhere: all good');})().catch(e=>{console.error(e);process.exit(1);});
