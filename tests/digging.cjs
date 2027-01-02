#!/usr/bin/env node
// Digging with the shovel (Jan 1 2027, lib/town/digging/, lib/graphics/digMarks.ts): 400 days of marks on the built, raised island; the finds,
// their facts, prices and copy; the coins a day; the save; a whole dig through the real job poses. usage: node tests/digging.cjs
const assert=require('node:assert/strict'),path=require('node:path'),{performance}=require('node:perf_hooks');
const base=path.resolve(__dirname,'..'),{loadDigWorld,mountedPoints}=require('../scripts/dig-grass-world.cjs');
const THINGS='lib/town/digging/digThings.ts';
(async()=>{
const {T,L,world,obstacles,scene,sim,plumb,standing}=await loadDigWorld(base,{sources:{[THINGS]:require('node:fs').readFileSync(path.join(base,THINGS),'utf8')+'\nexport const win=window;'/* the loader's own window, for the tap */}});
const R=L('lib/town/digging/digRules.ts'),F=L('lib/town/digging/digFinds.ts'),B=L('lib/town/beachcombing.ts'),TH=L('lib/town/digging/digThings.ts'),BF=L('lib/graphics/beachFinds.ts'),E=L('lib/economy.ts'),G=L('lib/town/market/goods.ts'),M=L('lib/town/market/market.ts'),DM=L('lib/town/dailyMeter.ts');
const shore=L('lib/town/shoreline.ts'),cay=L('lib/town/coralCay.ts'),S=L('lib/town/summitIsle.ts'),{onLand}=L('lib/town/landmass.ts'),{VENUES}=L('lib/town/venues.ts'),{FISH_SPOTS}=L('lib/town/fishing/fishSpots.ts'),Tk=L('lib/town/trainTrack.ts');

// ---- 1. The finds.
const ids=F.DIG_FINDS.map(f=>f.id);assert.equal(new Set(ids).size,11);
for(const f of F.DIG_FINDS){assert.equal(f.value,{common:1,uncommon:2,rare:4,legendary:8}[f.rarity],f.id+': its price by rarity');assert.equal(f.value,E.DIG_FIND_VALUE[f.id]);assert(f.fact.length>30&&f.football.length>30&&/^https:/.test(f.source),f.id+': a fact, a tip, a source');
 assert(!B.beachFindById(f.id),'its own id');assert.equal(G.isGood(f.id),!f.purse,f.id+': a basket good unless it is money');if(!f.purse){assert.equal(G.goodById(f.id).kind,'beach');assert.equal(G.goodById(f.id).price,f.value);}}
assert.deepEqual(F.DIG_FINDS.filter(f=>f.purse).map(f=>f.id).join(),'gold-coin');
const words=[...F.DIG_FINDS.flatMap(f=>[f.name,f.plural,f.fact,f.football,R.foundNote(f,false).title]),...Object.values(F.DIG_RARITY_LABEL),R.DIG_RULE,R.DIG_RULE_GRASS,...[R.FULL_NOTE].flatMap(n=>[n.title,n.detail])];
for(const w of words)assert(!/[-\u2010-\u2015]|\p{Extended_Pictographic}/u.test(w),'no dash, no emoji: '+w);
assert(/knees/.test(R.foundNote(F.DIG_FINDS[0],true).detail),'the first dig ever teaches the rule');assert(!/knees/.test(R.foundNote(F.DIG_FINDS[0],true,true).detail)&&/patch|earth back/.test(R.foundNote(F.DIG_FINDS[0],true,true).detail),'and in the grass its own');
for(let i=0;i<4000;i++){assert(R.rollFind(i/4000,true)!=='toy-spade');}assert([...Array(400).keys()].some(i=>R.rollFind(i/400)==='toy-spade'));
assert(DM.isTrainingRun(R.digRunId('2027-01-01','cay-beach:12'),'island'),'a gold coin is metered');
console.log('PASS finds: 11, prices by rarity, facts + tips + sources, no dashes');

// ---- 2. 400 days of marks.
const paved=[...world.surfaceAreas,...world.roads],W=BF.beachWorld(obstacles,paved),things=TH.digThings(world.assets),valid={};
for(const z of B.BEACH_ZONES)valid[z.id]=R.validSpots(z,W);
const GR=L('lib/town/digging/digGrass.ts'),EL=L('lib/town/elevation.ts'),W0=L('lib/town/westParkLayout.ts'),grassKeys=new Map();for(const z of GR.GRASS_ZONES)for(const c of valid[z.id]=GR.grassSpots(z.id))grassKeys.set(c.key,c);
const mounted=mountedPoints(L);assert.deepEqual(mounted.missing,[],'the tables of what Town mounts');
const isles=['main','cay','summit'],dayOf=d=>B.localBeachDay(new Date(2027,0,1+d,12).getTime()),per={},used=new Set(),trophies=[];let total=0,moved=0,coins=0,last=null;
const want=Object.values(R.DIG_PER_DAY).reduce((a,b)=>a+b,0);assert.equal(want,18);assert.equal(Object.entries(R.DIG_PER_DAY).filter(e=>/grass/.test(e[0])).reduce((a,e)=>a+e[1],0),8);
for(let d=0;d<400;d++){const day=dayOf(d),spots=isles.flatMap(i=>R.isleMarks(day,i,valid,things)),shells=B.spotsForDay(day,valid);
 assert.equal(spots.length,want,`${day}: ${spots.length} marks`);
 for(const s of spots){used.add(s.key);per[s.zone]=(per[s.zone]??0)+1;coins+=F.digFindById(s.find).value;const at=`${day} ${s.key} (${s.x}, ${s.z})`;
  const grass=!!s.lie;assert.equal(grass,/grass$/.test(s.zone));assert(onLand(s.x,s.z),at+' on land');
  if(grass){assert(!GR.mainlandTown(s.x,s.z),at+' not in the town');assert.equal(GR.grassZone(s.x,s.z),s.zone);assert(!(s.x>-96&&s.x<250&&s.z>-168&&s.z<250),at+' outside the town by hand');
   assert(!W0.onParkPaving(s.x,s.z,1.4)&&!W0.inStadiumFootprint(s.x,s.z,8)&&!W0.inPond(s.x,s.z,3),at+' off the park paths, the stadium, the pond');assert(S.summitTrailDistance(s.x,s.z)>2.5&&!S.insidePolygon(cay.FARM.fence,s.x,s.z),at+' off the trails and the farm');
   assert(Math.hypot(s.lie.gx,s.lie.gz)<.27,at+' not steep');assert(!mounted.points.some(p=>Math.hypot(p.x-s.x,p.z-s.z)<p.r+1.4),at+' clear of people, balls and machines');}assert(!obstacles.some(o=>sim.insideObstacle(s.x,s.z,o,.6)),at+' clear of colliders');
  assert(!paved.some(r=>!(r.kind==='sand'&&Math.max(r.w,r.d)>60)&&Math.abs(s.x-r.x)<r.w/2+1.9&&Math.abs(s.z-r.z)<r.d/2+1.9),at+' off paths and roads');
  assert(!VENUES.some(v=>Math.abs(s.x-v.x)<v.width/2+2&&Math.abs(s.z-v.z)<v.length/2+2),at+' off the pitches');assert(!FISH_SPOTS.some(p=>Math.hypot(p.x-s.x,p.z-s.z)<6),at+' clear of fishing places');
  const h=Tk.trackNearest(s.x,s.z,8);assert(!h||h.d>=4.9||Tk.inTunnelS(h.s),at+' off the railway');
  if(!grass){const edge=s.zone==='cay-beach'?cay.distanceToCayShore(s.x,s.z):s.zone.startsWith('summit')?S.distanceToSummitShore(s.x,s.z):shore.distanceToShore(s.x,s.z);assert(edge>=1.5,at+' above the water line');}
  assert(!things.some(t=>Math.hypot(t.x-s.x,t.z-s.z)<t.r+1),at+' clear of what stands on the sand');assert(R.digPlace(s.x,s.z,W)===(grass?'grass':'sand'),at+' is ground you may dig');
  assert(shells.every(q=>Math.hypot(q.x-s.x,q.z-s.z)>=3.5),at+' clear of the shells');for(const o of spots)assert(o===s||Math.hypot(o.x-s.x,o.z-s.z)>=(o.zone===s.zone||true?12-1e-9:0),at+' spread out');}
 const t=spots.filter(s=>s.find==='gold-trophy').length;assert(t<=1,'one trophy a day at most');if(t)trophies.push(day);
 if(last){moved+=spots.filter(s=>!last.has(s.key)).length;total+=spots.length;}last=new Set(spots.map(s=>s.key));
 if(d<20)assert.equal(JSON.stringify(isles.flatMap(i=>R.isleMarks(day,i,valid,things))),JSON.stringify(spots),'the same for everybody');}
assert(moved/total>.9,'new places every day');
console.log(`PASS 400 days: 18 marks a day (${JSON.stringify(per)}), ${used.size} places used, ${(moved/total*100).toFixed(1)} % new each day, a trophy on ${trophies.length} days, worth ${(coins/400).toFixed(1)} coins a day`);

// ---- 3. On the ground that is drawn: not floating, not buried, nothing over it, in sand and in grass.
{const lawns=new Set();const fam=n=>n.replace(/^island-chunk-.*?:.*?:/,'chunk:');for(const c of grassKeys.values()){const h=plumb(c.x,c.z).find(e=>e[0]<c.y+2.1);if(h)lawns.add(fam(h[1]));}assert(lawns.size<=3,'the lawn is the first thing under a mark in the grass: '+[...lawns]);
 const byKey=new Map([...Object.values(valid).flat().map(c=>[c.key,c])]),n={sand:0,grass:0},worst={sand:0,grass:0},bad=[];
 for(const k of used){const c=byKey.get(k),g=!!c.lie,kind=g?'grass':'sand',H=(x,z)=>g?GR.lieHeight(c,x,z):R.sandHeight(x,z);if(!g)assert(Math.abs(c.y-H(c.x,c.z))<.03,k+': one sand height');
  for(const q of [0,.3,.6])for(let a=0;a<(q?8:1);a++){const x=c.x+Math.cos(a*.785)*q,z=c.z+Math.sin(a*.785)*q,y=H(x,z),h=plumb(x,z).find(e=>e[0]<y+2.1);if(!h){bad.push(k+' no ground');continue;}const e=h[0]-y;n[kind]++;if(e>(g?.045:.08))bad.push(`${k} ${e.toFixed(2)} ${h[1].slice(0,26)}`);else worst[kind]=Math.max(worst[kind],Math.abs(e));}
  if(g){const st=standing(c.x,c.z,1.1,.08,2.4,H,m=>lawns.has(fam(m)));if(st.length)bad.push(k+' beside '+st[0].slice(0,30));}}
 console.log(`drawn ground: sand ${n.sand} points, worst ${(worst.sand*100).toFixed(1)} cm; grass ${n.grass} points, worst ${(worst.grass*100).toFixed(1)} cm; ${bad.length} bad ${bad.slice(0,8).join(' | ')}`);
 assert(n.sand>3000&&n.grass>3000&&!bad.length&&worst.sand<=.12&&worst.grass<=.12,'the marks lie on the ground that is drawn (grass moved? node scripts/bake-dig-grass.cjs)');}

// ---- 4. Plain sand: where you may dig and where not.
{let sand=0;for(const z of B.BEACH_ZONES)if(z.id!=='summit-sandbar')for(const c of valid[z.id])if(R.digSand(c.x,c.z,W))sand++;const n=B.BEACH_ZONES.filter(z=>z.id!=='summit-sandbar').reduce((a,z)=>a+valid[z.id].length,0);assert(sand>=n-12,`every shell place is diggable sand, but for the steep ones at the raised banks (${n-sand})`);
 assert(!R.digSand(0,0,W)&&!R.digSand(1500,1500,W)&&!R.digSand(S.SUMMIT_CENTER.x,S.SUMMIT_CENTER.z,W)&&!R.digSand(cay.CAY_CENTER.x,cay.CAY_CENTER.z,W),'not in the town, the sea, on a hill or the lawn');
 let town=0,open={};for(let x=-440;x<240;x+=3)for(let z=-235;z<250;z+=3){const p=R.digPlace(x,z,W);if(x>-96&&z>-168&&p==='grass')town++;if(p==='grass')open[GR.grassZone(x,z)]=(open[GR.grassZone(x,z)]??0)+9;}for(const [x0,x1,z0,z1] of [[500,712,-256,-64],[480,800,12,246]])for(let x=x0;x<x1;x+=3)for(let z=z0;z<z1;z+=3)if(R.digPlace(x,z,W)==='grass')open[GR.grassZone(x,z)]=(open[GR.grassZone(x,z)]??0)+9;
 assert.equal(town,0,'no digging in the town');for(const z of GR.GRASS_ZONES)assert(open[z.id]>1000,z.id+' has open grass');for(const [x,z] of [[85,-35],[-60,-53],[150,-100],[220,-26],[120,100],[-20,90]])assert(GR.mainlandTown(x,z)&&!R.digPlace(x,z,W));console.log('PASS open grass, m2:',JSON.stringify(open));}

// ---- 5. Coins: somebody who finds all, sold at Rosa's under her rules and the daily meter.
{let sum=0,max=0,over=0;for(let d=0;d<400;d++){const day=dayOf(d),now=new Date(2027,0,1+d,12).getTime(),spots=isles.flatMap(i=>R.isleMarks(day,i,valid,things));let st=M.emptyMarket(day),purse=0;
  for(const s of spots){const f=F.digFindById(s.find);if(f.purse)purse+=f.value;else{const r=M.addToBasket(st,f.id,1);assert.equal(r.added,1);st=r.state;}}
  const c=M.quoteSale(st,'beach').coins+purse;if(c>E.TRAINING.full)over++;sum+=c;max=Math.max(max,c);}
 const mean=sum/400;assert(mean>19.5&&mean<24.5,`about 22 coins a day (${mean.toFixed(1)})`);assert(over<=4,`${over} days over the daily line`);console.log(`PASS coins: ${mean.toFixed(1)} a day for all 18, the best day ${max} , ${over} of 400 days over the meter line of ${E.TRAINING.full}`);}

// ---- 6. The save.
{const now=new Date(2027,0,5,9).getTime(),day=B.localBeachDay(now);let s=R.emptyDig(now);s=R.recordDig(s,'cay-beach:12','rusty-key',now);s=R.recordDig(s,'cay-beach:12','rusty-key',now);s=R.recordDig(s,'north-beach:3','rusty-key',now);s=R.recordDig(s,'x','dragon',now);
 assert.equal(s.book['rusty-key'].found,2,'one mark counts once');assert.deepEqual([...R.dugToday(s,now)],['cay-beach:12','north-beach:3']);assert.equal(JSON.stringify(R.sanitizeDig(JSON.parse(JSON.stringify(s)),now)),JSON.stringify(s),'round trip');
 const t=R.sanitizeDig(s,now+864e5);assert.equal(t.taken.length,0,'new marks tomorrow');assert.equal(t.book['rusty-key'].found,2,'the book stays');
 for(const bad of [null,5,'x',[],{day,taken:'cay-beach:1',book:[]},{day,taken:[1,{},'<script>','cay-beach:1','cay-beach:1'],book:{__proto__:{found:1},dragon:{found:3},'rusty-key':{found:-4},'gold-coin':{found:Infinity},'old-medal':{found:'9'},'toy-spade':{found:2.7,first:'<b>'},'old-bottle':null},tip:'yes'}]){const r=R.sanitizeDig(bad,now);assert(r.version===1&&r.day===day&&r.tip===false&&r.taken.length<=1);assert(Object.keys(r.book).every(k=>k==='toy-spade'));if(r.book['toy-spade'])assert.equal(JSON.stringify(r.book['toy-spade']),JSON.stringify({found:2,first:day}));}
 assert.equal(R.sanitizeDig({day,taken:Array.from({length:999},(_,i)=>'cay-beach:'+i)},now).taken.length,40);assert.equal(R.readDig(now,()=>'{broken').taken.length,0);assert.equal(R.readDig(now,()=>{throw new Error('private');}).taken.length,0);
 const snap=L('lib/saves/snapshot.ts');assert(snap.SYNC_KEYS.includes(R.DIG_SAVE_KEY)&&!snap.DEVICE_KEYS.includes(R.DIG_SAVE_KEY));assert(require('node:fs').readFileSync(path.join(base,'docs/accounts-design.md'),'utf8').includes(R.DIG_SAVE_KEY));console.log('PASS save');}

// ---- 7. A whole dig: the real job moves, a stand-in player.
{const ears=new Map();TH.win.addEventListener=(k,f)=>ears.set(k,f);TH.win.removeEventListener=k=>ears.delete(k);
 const J=L('lib/town/jobs/jobMoves.ts'),H=L('lib/town/handTool.ts'),D=L('lib/town/digging/index.ts'),DP=L('lib/town/digging/digPose.ts');
 const root=new T.Object3D();root.scale.setScalar(1.12);scene.add(root);const jm=J.createJobMoves(),tool=H.createHandTool(),store={v:null},notes=[],got=[],paid=[];let room=20,clock=new Date(2027,0,9,10).getTime(),reduced=false;const loc={x:0,y:0,z:0,yaw:0};
 const dig=D.createDigging({scene,player:{root,hands:(l,r)=>{root.localToWorld(l.set(-.2,1,.4));root.localToWorld(r.set(.2,1,.4));}},obstacles,paved,assets:world.assets,tool,
  pose:(k,at,how)=>jm.start(k,loc,at,()=>0,reduced,null,false,how),posing:()=>jm.now,reduced:()=>reduced,say:n=>notes.push(n),now:()=>clock,save:{read:()=>store.v,write:v=>{store.v=v;}},
  wallet:{gather:id=>{if(room<=0)return 0;room--;got.push(id);return 1;},room:()=>room,credit:(id,c)=>paid.push([id,c])}});
 const tick=(dt=1/30,foot=true)=>{const f=jm.update(dt,loc,()=>0,dig.held());if(f.stand){const k=Math.min(1,dt*9);loc.x+=(f.stand.x-loc.x)*k;loc.z+=(f.stand.z-loc.z)*k;}if(f.facing!==undefined)loc.yaw=f.facing;root.position.set(loc.x,R.sandHeight(loc.x,loc.z)+.1,loc.z);root.rotation.y=loc.yaw;dig.update(dt,loc.x,loc.z,loc.yaw,foot);tool.setReach({rod:false,...dig.reach()});return f;};
 const meshes=()=>{let n=0;dig.root.traverse(o=>{if(o.isMesh&&o.visible&&(!o.isInstancedMesh||o.count))n++;});return n;};
 loc.x=1500;loc.z=1500;for(let i=0;i<20;i++)tick();assert.equal(meshes(),0,'far away nothing is drawn');assert.equal(dig.view().marks.length,0,'nor worked out');
 dig.buildAll();assert.equal(dig.view().marks.length,18);const list=dig.view().marks,basket=list.filter(m=>m.find!=='gold-coin'&&!m.lie),go=(m,d=1.6)=>{loc.x=m.x+d;loc.z=m.z;tick();};
 // one mesh an island; the corners close to the sand under them
 for(const i of dig.root.children.filter(c=>c.name.startsWith('dig-marks-'))){const a=i.geometry.attributes.position;for(let k=0;k<a.count;k+=7){const X=a.getX(k),Z=a.getZ(k),m=list.find(q=>Math.hypot(q.x-X,q.z-Z)<1),e=a.getY(k)-(m.lie?GR.lieHeight(m,X,Z):R.sandHeight(X,Z));assert(e>.01&&e<.08,'the mark lies on the slope');}const n=i.geometry.attributes.normal;let up=0;let flat=0;for(let k=0;k<n.count;k++)if(n.getY(k)>0)up++;else if(!n.getX(k)&&!n.getZ(k)&&!n.getY(k))flat++;assert(up+flat===n.count&&up>n.count*.7,'every triangle faces up');}
 const take=()=>{tick();return tool.use();};
 go(basket[0]);assert.equal(dig.near.key,basket[0].key);assert.equal(tool.view().reach.shovel,true);for(let i=0;i<5;i++)tick();assert.equal(dig.held(),null,'no shovel carried about');assert(meshes()<=3,'marks and a sparkle: '+meshes());
 assert(tool.use());assert(tool.view().busy&&dig.digging);let t=0,most=0,shown=false,seen=new Set();while(dig.digging&&t<9){tick();t+=1/30;most=Math.max(most,meshes());dig.root.children.forEach(c=>{if(c.visible)seen.add(c.name);});if(notes.length&&!shown){shown=true;assert(/^You found /.test(notes[0].title)&&/knees/.test(notes[0].detail));}dig.skip();}
 assert(DP.DIG_SECONDS.dig<=5.2&&t>4&&t<6,`a first dig cannot be skipped and takes ${t.toFixed(1)} s`);assert(['dig-shovel','dig-hole','dig-heap','dig-find','dig-crumbs'].every(n=>seen.has(n)),[...seen].join());assert(most<=9,'at most nine draws: '+most);
 assert.deepEqual(got,[basket[0].find]);assert(!tool.view().busy);const sv=JSON.parse(store.v);assert(sv.taken.includes(basket[0].key)&&sv.tip);assert.equal(dig.near,null,'the mark is gone');
 // the second: skipped
 go(basket[1]);take();for(let i=0;i<25;i++)tick();ears.get('pointerdown')({pointerId:-7,clientX:50,clientY:50,timeStamp:100});ears.get('pointerup')({pointerId:-7,clientX:52,clientY:50,timeStamp:180});t=0;while(dig.digging&&t<5){tick();t+=1/30;}assert(t<2.1,`skipped in ${t.toFixed(1)} s`);assert.equal(got.length,2,'the thing all the same');assert.equal(ears.size,0,'no listener outside a dig');assert(!/knees/.test(notes.at(-1).detail));
 // in the grass: earth, the find, the place on the drawn lawn
 {const G=list.find(m=>m.lie&&m.find!=='gold-coin'),n0=got.length;loc.z=G.z;loc.x=G.x+1.2;tick();assert.equal(dig.near?.key,G.key);take();const hole=dig.root.children.find(c=>c.name==='dig-hole');let low=9;for(let i=0;dig.digging&&i<200;i++){tick();if(hole.visible)low=Math.min(low,Math.abs(hole.position.y-G.lie.y));}assert(low<.035,'the hole lies on the lawn');assert(hole.geometry.attributes.color.getX(0)<.5,'earth, not sand');assert.equal(got.length,n0+1);}
 // broken off (into the sea, on a ride): nothing lost
 go(basket[2]);take();for(let i=0;i<50;i++)tick();jm.reset();tick(1/30,false);tick();assert(!dig.digging&&!tool.view().busy);assert.equal(got.length,3);assert(!dig.view().marks.find(m=>m.key===basket[2].key).dug,'the mark is back');
 // full basket: no dig, the mark waits
 room=0;go(basket[2]);const n0=notes.length;take();assert(!dig.digging&&/full/.test(notes[n0].title));assert(!dig.view().marks.find(m=>m.key===basket[2].key).dug);jm.reset();room=20;
 // a gold coin, on a day that has one
 let gold=null;for(let d=0;d<400&&!gold;d++){clock+=864e5;for(let i=0;i<5;i++)dig.update(1,loc.x,loc.z,0,true);gold=dig.view().marks.find(m=>m.find==='gold-coin'&&!m.lie);}
 go(gold);reduced=true;const g0=got.length;take();t=0;while(dig.digging&&t<9){tick();t+=1/30;}assert(t<3.2,`reduced motion: ${t.toFixed(1)} s`);assert.equal(got.length,g0,'money never goes in the basket');assert.equal(paid.length,1);assert(paid[0][0].startsWith('dig:')&&paid[0][1]===4);reduced=false;
 // the shovel is offered by a mark that waits, from 4 m, and nowhere else: not on bare sand, not in the town, and there is no dig then
 {const m=dig.view().marks.find(q=>!q.dug&&q.zone==='cay-beach');loc.z=m.z;loc.x=m.x+3.8;tick();assert.equal(JSON.stringify(dig.reach()),'{"shovel":true}');loc.x=m.x+4.3;tick();assert.equal(JSON.stringify(dig.reach()),'{"shovel":false}','no mark, no shovel, and no reason either');tick(1/30,false);loc.x=m.x+1;tick(1/30,false);assert.equal(dig.reach().shovel,false,'only on foot');
  const c=valid[m.zone].map(c=>[Math.hypot(c.x-m.x,c.z-m.z),c]).filter(a=>a[0]>6&&a[0]<40)[0][1];loc.x=c.x;loc.z=c.z;tick();const before=store.v;assert(!tool.use());assert.equal(dig.start(),false);assert(!dig.digging&&store.v===before);
  // from the edge of its reach the player walks up to it; then the shovel goes behind the back, and the tool is put away
  go(m,3.8);take();let d=9;while(dig.digging){tick();d=Math.min(d,Math.hypot(loc.x-m.x,loc.z-m.z));}assert(Math.abs(d-DP.STAND)<.08,'he stands before the hole: '+d);assert.equal(tool.view().tool,null);assert.equal(dig.held(),null);const sh=dig.root.children.find(c=>c.name==='dig-shovel');assert(sh.visible);for(let i=0;i<12;i++)tick();assert(!sh.visible,'gone behind the back');assert.equal(dig.reach().shovel,false,'a dug mark offers nothing');}
 // the feet stand the same way from every mark, and the blade goes into the hole
 const l=DP.shovelLine();DP.lineAt('dig',DP.PUSH[0][1],l);assert(Math.abs(l.t[0]-DP.HOLE.x)<.05&&Math.abs(l.t[2]-DP.HOLE.z)<.07&&l.t[1]<-.1);
{const {finds,...P}=require('../scripts/check-dig-pose.cjs').measure(false,null,undefined,false);for(const k in P){assert(P[k].hand<.03,k+': hands on the shaft');assert.deepEqual(P[k].inBody,[],k+': shaft, blade and grip clear of the bean and its cap');assert(P[k].head>.3,k+': and of the head');}let off=0;for(const q of P.dig.step){const [x,y,,z0,z1]=q.f[1];off=Math.max(off,Math.abs(y-q.top[1]));assert(q.top[2]>z0&&q.top[2]<z1&&Math.abs(x-q.top[0])<.115,'the foot is over the step '+JSON.stringify(q));}assert(P.dig.step.length>12&&off<.03,'the sole on the blade: '+off);console.log(`PASS the body: shaft never in it, hands within ${(Math.max(...Object.values(P).map(p=>p.hand))*100).toFixed(1)} cm, the sole within ${(off*100).toFixed(1)} cm of the blade's step for ${P.dig.step.length} frames`);}
 // every find, in every pose that lifts one, 60 frames a second on the real rig: in the hands from the grasp until it has shrunk away, clear of the face and the cap, and nothing jumps
 {const P=require('../scripts/check-dig-pose.cjs').measure(false,null,[]).finds,M=L('lib/graphics/digModels.ts'),cm=x=>(x*100).toFixed(1)+' cm',top={hold:0,speed:0};assert.equal(Object.keys(P).length,4*F.DIG_FINDS.length,'every find in dig, digshort and digshow (with and without reduced motion)');
  for(const f of F.DIG_FINDS)assert(M.FIND_GRIP[f.shape],f.id+' has a place to hold it');
  for(const k in P){const r=P[k],fast=/digshort|reduced/.test(k);assert(r.hold<.03,`HOLD ${k}: ${cm(r.hold)} from a hand at ${r.holdAt} s`);/* 12 cm, and a little for reduced motion, which plays at .6 of the time */assert(r.speed<(fast?.135:.125),`SPEED ${k}: a hand goes ${cm(r.speed)} in a frame at ${r.speedAt} s`);
   assert(r.throwing<(fast?.23:.125),`the throw of ${k}: ${cm(r.throwing)}`);assert(r.turn<.18&&r.grow<(fast?.18:.12),`${k} turns and grows along the lift: ${r.turn.toFixed(2)} ${r.grow.toFixed(2)}`);assert(r.deep<.022,`${k}: ${cm(r.deep)} in the face or the cap at ${r.deepAt} s`);top.hold=Math.max(top.hold,r.hold);top.speed=Math.max(top.speed,r.speed);}
  // reduced motion has no fades: after the last frame the hand still goes with the shovel, to where the arm hangs
  {const o={h0:[0,0,0],h1:[0,0,0],w0:0,w1:0},g=L('lib/graphics/jobPoses.ts').toolGrip('digcarry');let was=null,most=0;for(let i=0;i<=20;i++){g(i/20,o);assert(o.w1===1,'the hand is never dropped');if(was)most=Math.max(most,Math.hypot(...was.map((x,j)=>x-o.h1[j]))*1.12);was=[...o.h1];}assert(most<.12&&was[1]<.75&&was[2]<.1,'down to the side, '+cm(most));}
  // the shovel is taken again only when the find is gone
  const h={h0:[0,0,0],h1:[0,0,0],w0:0,w1:0},grip=L('lib/graphics/jobPoses.ts').toolGrip;for(const k of ['dig','digshort','digshow']){const b=DP.BEATS[k],s=DP.DIG_SECONDS[k],g=[0,0,0,0];assert(b.away<b.gone&&(k==='digshow'||b.gone<b.fill));for(let t=b.grab+(k==='digshow'?.1/s:0);t<=b.gone;t+=.01/s){grip(k)(t,h);assert(DP.graspAt(k,t,g)&&h.w0>.99&&h.w1>.99&&Math.abs(h.h1[0]-g[3]-g[2])<.02,k+': both hands on it at '+(t*s).toFixed(2));}}
  console.log(`PASS the finds: all ${F.DIG_FINDS.length} within ${cm(top.hold)} of both hands, no hand faster than ${cm(top.speed)} a frame`);}
 // each pose: the sand is on the blade as it breaks out, leaves it in the swing, and is down before the heap is swept
 for(const k of ['dig','digshort']){const b=DP.BEATS[k],s=DP.DIG_SECONDS[k];b.loads.forEach((t,i)=>{DP.lineAt(k,t,l);assert(l.t[1]>-.2&&l.t[1]<.1,k+': the blade comes out when the sand does '+l.t[1]);assert(b.throws[i]>t&&(b.fill-b.throws[i])*s>.35,k+': sand down before the sweep');DP.lineAt(k,b.throws[i]-.01,l);const x=l.t[0];DP.lineAt(k,b.throws[i],l);assert(l.t[0]<x-.003,k+': the blade still swings toward the heap');});}
 // a tap: nothing of the shovel moves by itself, and nothing goes from there to not there in one frame (60 frames a second)
 {jm.reset();tick(1/60,false);loc.yaw=0;const part=n=>dig.root.children.find(c=>c.name===n),Q=new T.Vector3(),I=new T.Matrix4();let day=dig.view().marks.filter(m=>!m.dug&&m.find!=='gold-coin'&&!m.lie),n=0;
  const fresh=()=>{while(!day.length){clock+=864e5;for(let i=0;i<5;i++)dig.update(1,loc.x,loc.z,0,true);day=dig.view().marks.filter(m=>!m.dug&&m.find!=='gold-coin'&&!m.lie);}return day.pop();};
  const walk=(stop,label)=>{const sh=part('dig-shovel');let was=null,f0=null,s0=null;for(let i=0;i<400&&dig.digging;i++){const before=dig.view().dig;if(stop(before)){dig.skip();const now=dig.view().dig;assert(now.k===0&&now.kind!==before.kind,label+': the tap counts');was=sh.visible?sh.matrix.clone():null;I.copy(was??I).invert();f0=part('dig-find');f0=f0?.visible?f0.scale.x:0;s0=was?1:0;
     /* the one place of it that stays: in the hand or in the sand */let keep=null,left=null,size=f0,steps=0;while(dig.digging){const kind=dig.view().dig.kind;tick(1/60);if(was&&sh.visible){const e=sh.matrix.elements,w=was.elements,q=Math.hypot(e[4],e[5],e[6])/Math.hypot(w[4],w[5],w[6]);assert(q<=s0+1e-6&&s0-q<.3,label+': the shovel shrinks softly '+s0+' '+q);
        for(const c of [0,1,2,4,5,6,8,9,10])assert(Math.abs(e[c]-w[c]*q)<1e-5,label+': the shovel never turns by itself');if(q<.999){Q.set(e[12],e[13],e[14]).applyMatrix4(I);const y=Q.y/(1-q);assert(Math.abs(Q.x)<1e-4&&Math.abs(Q.z)<1e-4&&y>-.001&&y<1.25,label+': it stays in the hand or in the sand');if(keep!==null)assert(Math.abs(keep-y)<2e-3,label+': the same place of it');keep=y;}s0=q;steps++;}
       else if(was){assert(s0<.3,label+': gone in one frame at '+s0);s0=0;}
       if(f0&&kind==='digdone'){const F=part('dig-find'),z=F.visible?F.scale.x:0;assert(z<=size+1e-9&&size-z<f0*.3,label+': the find shrinks in the hands');size=z;}}
      if(f0)assert.equal(size,0);assert(!was||steps>4,label);assert(!sh.visible,label+': and no shovel at the end');for(let j=0;j<20;j++){tick(1/60);assert(!sh.visible,label+': nor after it');}n++;return;}tick(1/60);}assert.fail(label+': never tapped');};
  for(const red of [false,true]){reduced=red;const k=red?'digshort':'dig',b=DP.BEATS[k];for(const at of [.03,.2,.25,b.up+.004,(b.up+b.away)/2,(b.away+b.gone)/2])go(fresh()),take(),walk(d=>d.kind===k&&d.k>=at,k+' at '+at.toFixed(2));
   go(fresh());take();for(let i=0;i<200&&!(dig.view().dig.k>.2);i++)tick(1/60);dig.skip();const s=DP.BEATS.digshow;walk(d=>d.k>=s.away+.005,'digshow, tapped again');}
  {const b=DP.BEATS.dig;reduced=false;go(fresh());take();for(const at of [(b.glint+b.up)/2,(b.fill+b.full)/2]){for(let i=0;i<400&&!(dig.view().dig.k>at);i++)tick(1/60);dig.skip();assert.equal(dig.view().dig.kind,'dig','the lift and the filling in go on');}while(dig.digging)tick();}
  reduced=false;console.log(`PASS ${n} taps: the shovel stays in the hand or the sand and shrinks there, the find shrinks in the hands`);}
 // the usual camera stands behind the player: from every stand, whichever way it looks, the lifted find is 40 degrees or more off its line; the body turns in steps and back
 {let camera=0,only=null,at=null,least=999,foot=0,most=0;const mk=D.createDigging({scene,player:{root,hands:(l,r)=>{root.localToWorld(l.set(-.1,1.5,.48));root.localToWorld(r.set(.1,1.5,.48));}},obstacles:[],paved:[],tool:H.createHandTool(),view:()=>camera,canStand:(x,z)=>only===null||Math.abs(Math.atan2(Math.sin(Math.atan2(x-at.x,z-at.z)-only),Math.cos(Math.atan2(x-at.x,z-at.z)-only)))<.01,
   pose:(k,a,how)=>jm.start(k,loc,a,()=>0,reduced,null,false,how),posing:()=>jm.now,reduced:()=>reduced,say(){},now:()=>clock,save:{read:()=>JSON.stringify({...R.emptyDig(clock),tip:true}),write(){}},wallet:{gather:()=>1,room:()=>20,credit(){}}});mk.buildAll();
  const frame=()=>{const f=jm.update(1/60,loc,()=>0,mk.held());if(f.stand){loc.x+=(f.stand.x-loc.x)*.15;loc.z+=(f.stand.z-loc.z)*.15;}if(f.facing!==undefined)loc.yaw=f.facing;root.position.set(loc.x,0,loc.z);root.rotation.y=loc.yaw;mk.update(1/60,loc.x,loc.z,loc.yaw,true);};
  const spots=()=>mk.view().marks.filter(m=>!m.dug&&!m.lie),off=()=>Math.abs(Math.atan2(Math.sin(root.rotation.y-camera),Math.cos(root.rotation.y-camera)))*180/Math.PI;
  for(const [kind,red] of [['dig',false],['digshort',true],['digshow',false],['digshow',true]])for(const side of [null,.77,-.77,.35,-.35,0,1,-1,1.6,-1.6,2.3,-2.3,Math.PI])for(const turned of side===null||side===0?[0,.2,-.2,.5,-.5,1.5,3]:[0]){reduced=red;let list=spots();if(!list.length){clock+=864e5;for(let i=0;i<5;i++)mk.update(1,loc.x,loc.z,0,true);list=spots();}
   at=list[0];loc.x=at.x+1.5;loc.z=at.z;loc.yaw=-Math.PI/2;camera=-Math.PI/2+turned;only=side===null?null:Math.PI/2+side;frame();const label=`${kind}${red?' reduced':''}, stand ${side}, camera ${turned}`;assert(mk.start(),label);
   if(kind==='digshow'){for(let i=0;i<300&&!(mk.view().dig.k>.15);i++)frame();mk.skip();}
   const b=DP.BEATS[kind],S=DP.DIG_SECONDS[kind];let yaw=null,held=0;while(mk.digging){frame();const d=mk.view().dig;if(!d)break;if(d.kind!==kind)continue;if(yaw!==null&&d.k>.1)most=Math.max(most,Math.abs(root.rotation.y-yaw));yaw=root.rotation.y;
    /* the hold: from the top of the lift until it is taken down to the chest */const top=kind==='dig'?[3.6,3.84]:kind==='digshort'?[2.65,2.97]:[.53,.97];if(d.k*S>=top[0]&&d.k*S<=top[1]){held++;least=Math.min(least,off());assert(off()>=40,`ANGLE ${label}: ${off().toFixed(0)} degrees at ${(d.k*S).toFixed(2)} s`);}
    if(kind!=='digshow'&&(d.k<b.grab||d.k>b.fill-.03))assert(Math.abs(Math.atan2(Math.sin(root.rotation.y-loc.yaw),Math.cos(root.rotation.y-loc.yaw)))<1e-6,label+': square to the hole with the shovel in the hands');}
   assert(held>5,label);assert(Math.hypot(root.position.x-loc.x,root.position.z-loc.z)<1e-6,label+': back where he stood');}
  // the foot on the ground stays: the right one in the first step, the left one in the second
  for(const a of [.77,-.97,.5]){const o=[0,0,0],sole=(x,z)=>[x*Math.cos(o[2])+z*Math.sin(o[2])+o[0],z*Math.cos(o[2])-x*Math.sin(o[2])+o[1]];let r=null,l=null;for(let s=0;s<=2.0001;s+=.05){DP.turnBody(Math.min(2,s),a,o);if(s<=1.0001){const p=sole(.148,-.06);if(r)foot=Math.max(foot,Math.hypot(p[0]-r[0],p[1]-r[1]));r=p;}if(s>=.9999){const p=sole(-.148,.05);if(l)foot=Math.max(foot,Math.hypot(p[0]-l[0],p[1]-l[1]));l=p;}}}
  assert(foot<1e-6,'no foot slides: '+foot);assert(most<.11,'and it turns softly: '+most);reduced=false;jm.reset();mk.dispose();console.log(`PASS the find is seen: at least ${least.toFixed(0)} degrees off the camera's line from every stand, ${(most*57.3).toFixed(1)} degrees a frame at most, no foot slides`);}
 dig.dispose();assert.equal(dig.root.parent,null);console.log('PASS a dig: first 5 s without a skip, a tap skips later, broken off = nothing lost, full basket, gold coin through the meter, reduced motion, the shovel only by a mark');}
console.log('digging: all checks passed');
})().catch(e=>{console.error(e);process.exit(1);});
{const c=require('node:fs').readFileSync(require('node:path').join(__dirname,'../lib/town/camViews/content.ts'),'utf8'),k=/^const KEEP=\/(.+)\/;/m.exec(c);if(!k||!new RegExp(k[1]).test('dig-marks'))throw new Error('the far-content system would shrink the hole in the middle of a dig (camViews/content.ts KEEP)');}
