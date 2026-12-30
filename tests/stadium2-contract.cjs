#!/usr/bin/env node
// Stadium 2's LAND contract (Dec 10 2026, stadium-land; _recovery-nov20/stadium/LAYOUT-CONTRACT.md). Pins the shared numbers in
// lib/town/stadium2Land.ts (stadium-S1 / stadium-S2 import them: a change here is a contract change, say so in the contract's
// "Changes" list), checks the switch-on world's geometry (coast, rail, station, sea side) against them, and that the switch OFF
// leaves the coast, the rail and the stations exactly as they were. Run: node tests/stadium2-contract.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const {sandbox}=require(path.join(ROOT,'scripts/bake-island-data.cjs'));
const plain=(p,req={})=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,URLSearchParams,Math,Map,Set,WeakMap,require:n=>req[n]??{}});return m.exports;};
let failed=0;const ok=async(name,fn)=>{try{await fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const J=v=>JSON.parse(JSON.stringify(v));
const rr=(x,z,R)=>{const qx=Math.abs(x-R.x)-(R.w/2-R.r),qz=Math.abs(z-R.z)-(R.d/2-R.r);return Math.hypot(Math.max(qx,0),Math.max(qz,0))+Math.min(Math.max(qx,qz),0)-R.r;};
(async()=>{
 const S=plain('lib/town/stadium2Land.ts');
 await ok('gate: stadium2On(q) === lagOn("stadium2", q); stadium2Gate.ts and stadium2Land.ts have no runtime imports; lag_stadium2 is default OFF',()=>{
  const G=plain('lib/town/stadium2Gate.ts'),{lagOn,LAG_DEFAULT_OFF}=plain('lib/lagSwitches.ts');
  for(const q of ['','?','?lag=0','?lag_stadium2=1','?lag_stadium2=0','?lag_stadium2=2','?lag_stadium2=1&lag=0','?lag=1&lag_stadium2=1','?x=1&lag_stadium2=1'])assert.equal(G.stadium2On(q),lagOn('stadium2',q),q);
  assert.ok(LAG_DEFAULT_OFF.includes('stadium2'));
  for(const f of ['lib/town/stadium2Gate.ts','lib/town/stadium2Land.ts'])assert.ok(!/^\s*import\s(?!type\b)/m.test(read(f)),f+' must stay import-free');
  assert.ok(!/^\s*import\s(?!type\b)/m.test(read('lib/town/shoreline.ts').split('\n').filter(l=>/stadium2/.test(l)).join('\n')),'shoreline reads the global inline');
  assert.equal(read('lib/prebuiltPath.ts').includes('stadium2'),false,'prebuiltPath.ts untouched: the switch-on page takes the pre-built path with its own bake (islandPacks.ts current-s2.json)');
  assert.match(read('lib/town/islandPacks.ts'),/'current-s2\.json':'current\.json'/);
  /* release-rc (Dec 14 2026, DEFAULT FLIP): the page asks for the land unless the URL says lag_stadium2=0 / lag=0; stadium2On(q) (node / bake loaders) stays explicit */assert.match(read('components/root/gameLoader.ts'),/!\/\[\?&\]\(lag_stadium2\|lag\)=0\(&\|\$\)\/\.test\(location\.search\)\?[\s\S]{0,120}import\('@\/lib\/town\/stadium2Land'\)\)\.then\(m=>lineKnown\(chunksIn\(\)\)\.then\(\(\)=>m\.s2Enter\(m,beacon,prebuiltWanted\)\)\)/,'the numbers are a lazy chunk fetched unless the switch is turned off (stadium-merge2: the ONE first-load entry; s2Enter checks the exact switch)');
 });
 await ok('foundation seams: stadium view (L3) defaults to away and pauses the open-sea life inside; prepare hook (L2) is safe; approach timing',()=>{
  const G=plain('lib/town/stadium2Gate.ts');assert.equal(G.stadiumView(),'away');G.setStadiumView('inside');assert.equal(G.stadiumView(),'inside');
  let got=null;G.stadiumPrepare('outside');G.setStadiumPrepare(v=>{got=v;});G.stadiumPrepare('outside');assert.equal(got,'outside');G.setStadiumPrepare(()=>{throw new Error('x');});G.stadiumPrepare('outside');
  assert.ok(!('westApproachDue' in G)&&!('setStadiumShape' in G),'stadium-join (bundle): the unused approach / shape seams left the first-frame gate (stadium2Area.ts approachDue is the live one)');
  assert.match(read("lib/town/world.ts"),/if\(s2F1Step\(\)\)\{if\(!westShown\)\{westShown=true;applyCayVisibility\(\);\}return;\}train\?\.update\(camera\);sharks\.update/);/* stadium-join: S1 F1 step (fed by the ONE view in stadium2Gate) pauses trains + sea life inside */
 });
 await ok('contract numbers (pinned: change only with a contract change)',()=>{
  assert.deepEqual({...S.S2_ALLOWED},{x:-287.5,z:-53.5,w:195,d:233,r:40});
  assert.deepEqual({...S.S2_STADIUM},{x:-287.5,z:-53.5,bowlW:165,bowlL:205});
  assert.deepEqual({...S.S2_FORECOURT},{minX:-190,maxX:-130,minZ:-103.5,maxZ:-3.5});
  assert.deepEqual({...S.S2_ARRIVAL},{x:-197.6,z:-38.2,yaw:Math.atan2(-7.4,-15.3)});/* y2-arrival (owner Dec 15: "move the arrival to the main entrance"; round4-Q8's (-184, -95) before): tests/stadium2-arrival.cjs */assert.deepEqual({...S.S2_ARRIVAL_KEEP},{x:-196.5,z:-36,yaw:Math.atan2(-8.5,-17.5)});/* stadium-fix2: on the camera's view line to the Main Entrance *//* stadium-merge2: moved back along the axis (LAYOUT-CONTRACT changes list) */
  assert.deepEqual({...S.S2_TERRACE},{x:-257.5,z:-56,w:259,d:238.5,r:45});
  assert.deepEqual(J(S.S2_COAST_WEST),[[-265,158],[-345,160],[-402,135],[-420,60],[-420,-110],[-412,-188],[-370,-225],[-290,-228]]);
  assert.deepEqual(J(S.S2_RAIL_WEST),[[-270,-206],[-335,-205],[-378,-192],[-400,-160],[-404,-110],[-403,-50],[-402,20],[-396,75],[-372,115],[-325,138],[-265,140]]);
  assert.deepEqual({...S.S2_WEST_STATION},{x:-401.5,z:-53.5,towardX:-370,towardZ:-53.5});
  assert.equal(S.S2_STAIR_Z,-42);assert.deepEqual({...S.S2_WEST_GATE},{x:-370,z:-53.5,y:4.2,halfWidth:5});assert.deepEqual(J(S.S2_GATE_WALK),{path:[[-396,-42],[-392,-42],[-383,-42],[-376,-42],[-370,-53.5]],half:2.25});assert.equal(S.S2_WEST_GATE.x,S.S2_STADIUM.x-S.S2_STADIUM.bowlW/2);assert.equal(S.S2_WEST_REGION_MIN_X,-500);
  // derived: the bowl fits the allowed area with the stated growth margin; the forecourt touches its east edge (stadium-shape: no store bands: the shops are in the facade)
  const A=S.S2_ALLOWED,B=S.S2_STADIUM,F=S.S2_FORECOURT;assert.equal((A.w-B.bowlW)/2,15);assert.equal((A.d-B.bowlL)/2,14);assert.equal(A.x+A.w/2,F.minX);assert.equal(F.maxX-F.minX,60);assert.equal((F.minZ+F.maxZ)/2,B.z);
  assert.equal(A.x,B.x);assert.equal(A.z,B.z);
  // the terrace covers the allowed area and the forecourt (y 4.2 everywhere the stadium stands)
  const T=S.S2_TERRACE;for(const [x,z] of [[A.x-A.w/2+A.r*.3,A.z-A.d/2+A.r*.3],[A.x-A.w/2,A.z],[A.x,A.z-A.d/2],[A.x,A.z+A.d/2],[F.minX,F.minZ],[F.maxX,F.maxZ],[F.maxX,F.minZ]])assert.ok(rr(x,z,T)<=0,`terrace covers (${x}, ${z})`);
  assert.ok(!S.inS2Allowed(F.minX+1,B.z)&&S.inS2Allowed(F.minX-1,B.z)&&S.inS2Allowed(B.x,B.z));
 });
 // switch OFF: the coast, the rail and the stations are today's, exactly
 const off=await sandbox('?look=comic'),SHo=off('lib/town/shoreline.ts'),TTo=off('lib/town/trainTrack.ts');
 await ok('stadium-shape (store parts): the shops are built into the east facade bays either side of the Main Entrance, not on the forecourt',()=>{
  const L=read('lib/town/stadium2/layout.ts'),SF=read('lib/town/stadium2/storeFronts.ts'),LS=read('lib/town/stadium2/landscape.ts');
  assert.match(L,/stores:\[\{id:'store-1',label:'STORE 1',a0:21,a1:47\},\{id:'store-2',label:'STORE 2',a0:-47,a1:-21\}\]/,'east facade bays a 21..47 (south) / -47..-21 (north)');
  assert.match(SF,/STORE_BAY_OF[^=]*=\{'store-2':'club-shop','store-1':'matchday-store'\}/);assert.match(SF,/return s2Stores\(\)\.filter/);assert.ok(!/-177\.5/.test(SF),'no kiosk anchors');
  const F=S.S2_FORECOURT,B=S.S2_STADIUM,bays=[[21,47],[-47,-21]].map(([a,b])=>[B.z+a,B.z+b]);for(const [z0,z1] of bays)assert.ok(z0>=F.minZ&&z1<=F.maxZ,'each bay faces the forecourt\'s span');
  assert.match(LS,/S2_WALKUPS[^=]*=\[\[-203\.7,-87\.5\],\[-203\.7,-19\.5\]\]/);assert.ok(!/FC_CROSS/.test(LS),'the kiosks\' cross walk is gone');
 });
 await ok('switch OFF: coast anchors, track table, stations and crossings are today\'s (byte-identical tables)',()=>{
  assert.equal(SHo.ISLAND_SHORE.length,23*8);assert.deepEqual(J([SHo.ISLAND_SHORE[19*8],SHo.ISLAND_SHORE[20*8],SHo.ISLAND_SHORE[21*8],SHo.ISLAND_SHORE[22*8]].map(p=>[p.x,p.z])),[[-262,126],[-322,50],[-330,-80],[-300,-190]]);
  assert.equal(TTo.TRAIN_WAYPOINTS.length,83);assert.deepEqual(J(TTo.TRAIN_WAYPOINTS[7]),[-305,-30]);
  assert.equal(TTo.TRACK.n,1270);assert.equal(TTo.TRACK.length.toFixed(6),'2539.994795');
  const w=TTo.TRAIN_STATIONS.find(s=>s.id==='west'),p=TTo.trackAt(w.s);assert.ok(Math.hypot(p.x+305,p.z+30)<1.5);
  assert.equal(off('lib/town/westElevation.ts').WEST_TERRACE.x,-208.5);
 });
 // switch ON
 const on=await sandbox('?look=comic&lag_stadium2=1'),SH=on('lib/town/shoreline.ts'),TT=on('lib/town/trainTrack.ts'),WE=on('lib/town/westElevation.ts'),WP=on('lib/town/westParkLayout.ts');
 await ok('switch ON: the new coast, terrace, track and station follow the contract',()=>{
  for(let i=8;i<17*8;i++)assert.deepEqual(J(SH.ISLAND_SHORE[i]),J(SHo.ISLAND_SHORE[i]),'coast point '+i+' east of the west side is the same');
  assert.ok(SH.onIsland(-410,-50)&&!SH.onIsland(-425,-50)&&!SHo.onIsland(-340,-50),'coast at z -50 moved from ~-332 to ~-421');
  const A=S.S2_ALLOWED,F=S.S2_FORECOURT;for(let x=A.x-A.w/2;x<=F.maxX;x+=5)for(let z=A.z-A.d/2;z<=A.z+A.d/2;z+=5)if(S.inS2Allowed(x,z)||(x>=F.minX&&z>=F.minZ&&z<=F.maxZ))assert.ok(SH.onIsland(x,z),`(${x}, ${z}) is land`);
  assert.deepEqual({...WE.WEST_TERRACE},{...S.S2_TERRACE});assert.ok(WE.onWestTerrace(A.x,A.z)&&WE.onWestTerrace(-160,-53.5));
  // the loop: closed, smallest curve >= 40 m (the line's own minimum elsewhere), 15 m+ from the allowed area, 15 m+ inside the coast, < 1 m moved east of x -170
  const X=TT.TRACK.x,Z=TT.TRACK.z,n=TT.TRACK.n;assert.ok(Math.hypot(X[0]-X[n-1],Z[0]-Z[n-1])<2.5,'closed');
  let minR=Infinity,minA=Infinity,minC=Infinity,dev=0;for(let i=0;i<n;i++){const a=(i-3+n)%n,b=(i+3)%n,ax=X[a],az=Z[a],bx=X[i],bz=Z[i],cx=X[b],cz=Z[b];
   const l1=Math.hypot(bx-ax,bz-az),l2=Math.hypot(cx-bx,cz-bz),l3=Math.hypot(cx-ax,cz-az),cr=Math.abs((bx-ax)*(cz-az)-(bz-az)*(cx-ax));if(bx< -150)minR=Math.min(minR,l1*l2*l3/(2*cr||1e-9));
   if(bx< -150){minA=Math.min(minA,rr(bx,bz,A));minC=Math.min(minC,SH.distanceToShore(bx,bz));}
   if(bx> -170){const h=TTo.trackNearest(bx,bz,3);dev=Math.max(dev,h?Math.abs(h.d):9);}}
  assert.ok(minR>=40,'smallest west curve '+minR.toFixed(1));assert.ok(minA>=15,'line to allowed area '+minA.toFixed(1));assert.ok(minC>=15,'line to coast '+minC.toFixed(1));assert.ok(dev<1,'line east of x -170 moved '+dev.toFixed(2));
  const w=TT.TRAIN_STATIONS.find(s=>s.id==='west'),p=TT.trackAt(w.s);assert.ok(Math.hypot(p.x-S.S2_WEST_STATION.x,p.z-S.S2_WEST_STATION.z)<2,'West station on the new straight');
  const tw=TT.trackAt(w.s),nx=tw.tz*w.side,nz=-tw.tx*w.side;assert.ok(nx>.9,'platform faces east (the stadium)');
  for(const c of TT.TRAIN_CROSSINGS){const q=TT.trackAt(c.s);assert.ok(!(q.x>=F.minX-20&&q.x<=F.maxX+20&&q.z>=F.minZ-20&&q.z<=F.maxZ+20),'no crossing at the forecourt: '+c.id);}
  for(const [id,[x,z]] of Object.entries(S.S2_CROSSINGS)){const c=TT.TRAIN_CROSSINGS.find(k=>k.id===id),q=TT.trackAt(c.s);assert.ok(Math.hypot(q.x-x,q.z-z)<3,id+' on the new line');}
  {const W=S.S2_GATE_WALK.path;for(let k=0;k<W.length-1;k++)for(let t=0;t<=1;t+=.05){const x=W[k][0]+(W[k+1][0]-W[k][0])*t,z=W[k][1]+(W[k+1][1]-W[k][1])*t,h=TT.trackNearest(x,z,30);assert.ok(!h||Math.abs(h.d)>=4.5,'gate walk keeps off the line at ('+x.toFixed(1)+', '+z.toFixed(1)+')');assert.ok(SH.onIsland(x,z));}
   assert.ok(WE.onWestTerrace(-383+.5,-42)||WE.onWestStair(-383,-42),'stair top on the terrace');assert.ok(WE.onWestTerrace(S.S2_WEST_GATE.x,S.S2_WEST_GATE.z));assert.ok(WE.onWestStair(-388,-42),'the stair is where the walk says');}
  const pond=WP.PARK_POND;let pm=Infinity;for(let a=0;a<360;a++){const t=a*Math.PI/180;pm=Math.min(pm,rr(pond.x+Math.cos(t)*pond.rx*(1+WP.POND_LOBE_MAX),pond.z+Math.sin(t)*pond.rz*(1+WP.POND_LOBE_MAX),A));}assert.ok(pm-WP.POND_RIM>=20,'pond rim to allowed area '+(pm-WP.POND_RIM).toFixed(1));
 });
 await ok('switch ON: the sea side moved off the new land (fishing casts on the shore, buoys + sea life in open water, beach dress on the sand)',()=>{
  const FS=on('lib/town/fishing/fishSpots.ts').FISH_SPOTS,LM=on('lib/town/landmass.ts');
  {const FO=off('lib/town/fishing/fishSpots.ts').FISH_SPOTS,LMo=off('lib/town/landmass.ts'),SHo2=off('lib/town/shoreline.ts');FS.forEach((f,i)=>{const o=FO[i];if(LMo.onLand(o.buoy.x,o.buoy.z))return;
   assert.ok(!LM.onLand(f.buoy.x,f.buoy.z),f.id+' buoy stays in water');const a=SHo2.distanceToShore(o.x,o.z),b=SH.distanceToShore(f.x,f.z);assert.ok(b<=Math.max(6,a+.5),f.id+' cast '+b.toFixed(1)+' m from the shore (switch off '+a.toFixed(1)+')');});}
  for(const id of ['west-cove','north-point']){const s=FS.find(f=>f.id===id);assert.ok(SH.onIsland(s.x,s.z)&&SH.distanceToShore(s.x,s.z)<6,id+' cast on the shore ('+SH.distanceToShore(s.x,s.z).toFixed(1)+' m)');assert.ok(!LM.onLand(s.buoy.x,s.buoy.z)&&SH.distanceToShore(s.buoy.x,s.buoy.z)>=15,id+' buoy in open water ('+SH.distanceToShore(s.buoy.x,s.buoy.z).toFixed(1)+' m)');}
  // every sea-life loop (whales, rays, zone life) that is clear of land with the switch off stays clear of the new land with it on
  const SLo=off('lib/town/seaLifeAreas.ts'),LMo=off('lib/town/landmass.ts');
  for(const k of ['OPEN_SEA_WHALE_LOOPS','OPEN_SEA_RAY_LOOPS','ZONE_LIFE_LOOPS']){const A=on('lib/town/seaLifeAreas.ts')[k],B=SLo[k];
   A.forEach((l,i)=>{const pts=l.points||[],ptsO=(B[i]&&B[i].points)||[];const wet=pts.filter(p=>!LM.onLand(p.x,p.z)).length,wetO=ptsO.filter(p=>!LMo.onLand(p.x,p.z)).length;assert.ok(wet>=wetO,k+' '+(l.id||i)+': '+(pts.length-wet)+' points on land (switch off: '+(ptsO.length-wetO)+')');});}
  const SL=on('lib/town/seaLifeAreas.ts');const all=[...SL.OPEN_SEA_WHALE_LOOPS,...SL.OPEN_SEA_RAY_LOOPS].filter(l=>l.area==='main-west');assert.ok(all.length>=2,'main-west loops found');
  for(const l of all)for(const p of l.points)assert.ok(!LM.onLand(p.x,p.z)&&LM.distanceToLand(p.x,p.z)>=4,l.id+' point on/near land ('+p.x.toFixed(0)+', '+p.z.toFixed(0)+')');
  const B=on('lib/town/comicBeachDress.ts').COMIC_BEACHES.find(b=>b.id==='golden-goal-beach');for(const r of B.rows)assert.ok(SH.onIsland(r[1],r[2]),'beach row on the island: '+r[0]+' '+r[1].toFixed(1)+','+r[2]);
 });
 await ok('stadium-plaza: the plaza, its Stadium Road band, the apron and the trails off the plaza sit on the Main Entrance axis; the shuttle corridor is clear',async()=>{
  const on=await sandbox('?look=comic&lag_stadium2=1'),WP=on('lib/town/westParkLayout.ts'),S=on('lib/town/stadium2Land.ts'),ax=S.S2_STADIUM.z,P=WP.STADIUM_PLAZA,R=WP.PLAZA_ROAD,A=WP.BOWL_APRON;
  assert.equal(WP.PLAZA_AXIS_Z,-53.5);assert.equal(WP.STADIUM_GATE.z,ax);
  for(const b of [P,R])assert.equal((b.minZ+b.maxZ)/2,ax,'centred on the axis');assert.equal(A.z,ax);
  assert.deepEqual({...P},{minX:-132.5/* ROUND4-Q5: on the large panels' east edge */,maxX:-74,minZ:-75.5,maxZ:-31.5});assert.deepEqual({...R},{minX:-74,maxX:-50.7,minZ:-64.5,maxZ:-42.5});
  assert.equal(S.S2_PLAZA_DZ,-23.5);
  const ne=WP.PARK_TRAILS.find(t=>t.id==='north-east').curve,se=WP.PARK_TRAILS.find(t=>t.id==='south-east').curve;
  assert.equal(ne[0][1]+se[0][1],2*ax,'the two plaza trails leave the plaza mirrored about the axis');/* stadium-shuttle (Dec 11): the track took x -106; the two trails are the footpath ~6.5 m east of it */for(const c of [ne,se])assert.ok(Math.abs(c[0][0]-(-106+6.5))<.5,'trail mouth x '+c[0][0]);
  const fl=WP.PLAZA_FLAG_X;for(const x of fl)assert.ok(x<-114||x>-92,'flag x '+x+' outside the shuttle corridor');
 });
 console.log(failed?failed+' FAILED':'all passed');process.exit(failed?1:0);
})();
