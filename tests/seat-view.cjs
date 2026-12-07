// Seat views (benches3, Dec 6 2026; _recovery-nov20/BENCHES3-DEC6.md). Builds the comic island in Node and checks EVERY seat (island
// benches, the Coral Cay benches, the comic dress benches / loungers / deck chairs, the roadside bench groups, the beach lounger sets):
//  1. the 6 m cone in front of the sitter (±35°) holds no building wall, station house, hut, lighthouse base, tree / palm trunk, kiosk, sign board, vending / gashapon
//     machine, bin or lamp (SEAT_VIEW_ALLOW below: the intended exceptions, each with its reason);
//  2. every 'auto' island bench's pick is a pitch it sits beside (≤ 12 m) with a clear line to it, or the pond / the square
//     (benchFacing.ts benchRule re-run on the finished world with every building and wall).
// usage: node tests/seat-view.cjs [--list]   (--list prints every seat and what its cone holds)
const assert=require('node:assert/strict'),path=require('node:path');
const base=path.resolve(__dirname,'..');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const {L,world:w,scene,obstacles}=await loadIslandWorld(base,{search:'?look=comic'});
 const F=L('lib/town/benchFacing.ts'),SH=L('lib/town/shoreline.ts'),BL=L('lib/town/beachLoungers.ts'),CC=L('lib/town/coralCayWorld.ts');
 let roads=null;scene.traverse(o=>{if(o.userData&&o.userData.comicRoads)roads=o.userData.comicRoads;});assert.ok(roads,'comic road details built');
 const seats=[];const add=(g,kind,x,z,yaw)=>seats.push({g,kind,x,z,yaw});
 for(const a of w.assets)if(a.kind==='bench')add('island','bench',a.x,a.z,a.yaw??0);
 for(const b of CC.CAY_BENCH_SEATS)add('cay','bench',b.x,b.z,b.yaw);
 const dress=[['comicParkDress','COMIC_PARKS'],['comicPlazaDress','COMIC_PLAZAS'],['comicHarbourDress','COMIC_HARBOUR'],['comicBeachDress','COMIC_BEACHES'],['comicMatchdayDress','COMIC_MATCHDAY']]
  .flatMap(([f,n])=>{const v=L('lib/town/'+f+'.ts')[n];return Array.isArray(v)?v:[v];});
 for(const d of dress)for(const r of d.rows||[])if(Array.isArray(r)&&['bench','curvedBench','lounger','deckChair'].includes(r[0]))add('dress:'+d.id,r[0],r[1],r[2],r[3]||0);
 for(const m of roads.marks)if(m.kind==='group')add('roadside','bench-group',m.x,m.z,m.yaw);
 const nb=SH.NORTH_BEACH_UMBRELLAS;for(const u of nb)for(const dx of [-1.1,1.1])add('north-beach-set','lounger',u.x+dx,u.z+BL.NORTH_SET_SIGN*1.2,BL.NORTH_SET_SIGN<0?Math.PI:0);
 for(const u of BL.PALM_COAST_UMBRELLAS)add('palm-coast-set','lounger',u.x+BL.PALM_LOUNGER.dx,u.z+BL.PALM_LOUNGER.padDz,0);
 assert.ok(BL.CAY_SET_SEATS.length>=10,'Coral Cay sets logged');for(const u of BL.CAY_SET_SEATS)for(const dx of [-1.1,1.1])add('cay-set','lounger',u.x+dx,u.z+u.s*1.2,u.s<0?Math.PI:0);
 assert.ok(seats.length>=150,'found the seats ('+seats.length+')');
 // ---- what may not stand in front of a seat
 const B=[];const box=(what,x0,z0,x1,z1)=>B.push({what,x0,z0,x1,z1});
 for(const b of w.buildings)box('building '+(b.name||''),b.x-b.w/2,b.z-b.d/2,b.x+b.w/2,b.z+b.d/2);
 for(const s of w.walls)if((s.floor??0)<.5&&(s.top??3)>1.2)box('wall',s.x-s.w/2,s.z-s.d/2,s.x+s.w/2,s.z+s.d/2);
 const SPEC={tree:'tree trunk',palm:'palm trunk',sign:'sign board',lamp:'lamp',gashapon:'vending machine',stall:'kiosk',signal:'traffic light'};
 for(const p of w.propSpecs||[])if(SPEC[p.kind]&&!p.dress/* kick-react: dress kits are blockers through ROW below */){const cx=(p.min.x+p.max.x)/2,cz=(p.min.z+p.max.z)/2;
  // trees and palms: the trunk only (their spec box is the crown)
  if(p.kind==='tree'||p.kind==='palm')box(SPEC[p.kind],cx-.3,cz-.3,cx+.3,cz+.3);else box(SPEC[p.kind],p.min.x,p.min.z,p.max.x,p.max.z);}
 const ROW={kiosk:['kiosk',1.4],board:['job / notice board',.8],bin:['bin',.3],lamp:['lamp',.2],tree:['tree trunk',.3],sign:['sign board',.6],booth:['kiosk',1],iceStand:['kiosk',1],stall:['kiosk',1.2],pillar:['pillar',.3]};
 for(const d of dress)for(const r of d.rows||[])if(Array.isArray(r)&&ROW[r[0]]){const [what,h]=ROW[r[0]];box(what,r[1]-h,r[2]-h,r[1]+h,r[2]+h);}
 for(const j of L('lib/town/jobs/jobCatalog.ts').JOBS??[]){if(j.board)box('job board '+j.id,j.board.x-.8,j.board.z-.3,j.board.x+.8,j.board.z+.3);if(j.deliver)box('job bin '+j.id,j.deliver.x-.4,j.deliver.z-.4,j.deliver.x+.4,j.deliver.z+.4);}
 for(const m of roads.marks)if(m.kind==='sign')box('street sign',m.x-.2,m.z-.2,m.x+.2,m.z+.2);
 for(const a of w.assets)if(/lamp|traffic-signal|field-light/.test(a.kind))box(a.kind,a.x-.2,a.z-.2,a.x+.2,a.z+.2);
 // rc-23 (Dec 6 2026): structures that are neither world.buildings nor ground walls. The re-audit found the boardwalk bench (160, 213.7)
 // facing the South station house 1.4 m off: the station houses are train colliders (trainWorld.ts, 8.2 x 4 m) and were not in this set.
 // Also the huts (Coral Cay beach huts, the lighthouse keeper's hut), the lighthouse base ('beacon'), the greenhouse and the scoreboard.
 for(const o of obstacles)if(o.train&&Math.min(o.w,o.d)>=3)box('station building',o.x-o.w/2,o.z-o.d/2,o.x+o.w/2,o.z+o.d/2);
 const STRUCT={hut:'hut','keeper-hut':'hut',beacon:'lighthouse',greenhouse:'greenhouse',scoreboard:'scoreboard'};
 for(const a of w.assets)if(STRUCT[a.kind])box(STRUCT[a.kind],a.x-a.w/2,a.z-a.d/2,a.x+a.w/2,a.z+a.d/2);
 // ---- the cone: 0.6..6 m from the seat centre, ±35°
 const inCone=(s)=>{const hits=new Map();const fx=Math.sin(s.yaw),fz=Math.cos(s.yaw);
  for(let t=.6;t<=6;t+=.2)for(let a=-35;a<=35;a+=2.5){const r=a*Math.PI/180,dx=fx*Math.cos(r)-fz*Math.sin(r),dz=fz*Math.cos(r)+fx*Math.sin(r),x=s.x+dx*t,z=s.z+dz*t;
   for(const b of B)if(x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1){const k=b.what;if(!hits.has(k)||hits.get(k).t>t)hits.set(k,{t:+t.toFixed(1),a,x:+x.toFixed(1),z:+z.toFixed(1)});}}
  return [...hits].map(([what,h])=>({what,...h}));};
 const ALLOW=F.SEAT_VIEW_ALLOW;const allowed=s=>ALLOW.find(a=>Math.hypot(a.x-s.x,a.z-s.z)<.6);
 const bad=[],used=new Set();
 for(const s of seats){const h=inCone(s);s.hits=h;if(!h.length)continue;const al=allowed(s);if(al&&h.every(q=>al.what.test(q.what))){used.add(al);continue;}bad.push(s);}
 if(process.argv.includes('--list'))for(const s of seats)console.log(s.g,s.kind,s.x.toFixed(1),s.z.toFixed(1),Math.round(s.yaw*180/Math.PI),JSON.stringify(s.hits));
 for(const s of bad)console.error('BLOCKED',s.g,s.kind,'('+s.x.toFixed(1)+', '+s.z.toFixed(1)+') yaw '+Math.round(s.yaw*180/Math.PI)+':',s.hits.map(q=>q.what+' '+q.t+' m ('+q.x+', '+q.z+')').join('; '));
 for(const a of ALLOW)assert.ok(used.has(a),'allow-list entry still needed: '+a.x+', '+a.z+' ('+a.why+')');
 assert.equal(bad.length,0,bad.length+' seats look into a wall / trunk / kiosk / sign / machine / bin / lamp');
 // ---- 2. 'auto' picks see their pitch (re-run on the finished world with every building and ground wall)
 const solid=[...B.filter(b=>/^building|^wall/.test(b.what))];
 const blocked=(x0,z0,x1,z1)=>{const n=Math.ceil(Math.hypot(x1-x0,z1-z0)/.25);for(let i=1;i<n;i++){const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*i/n;if(solid.some(b=>x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1))return true;}return false;};
 const autos=F.BENCH_AUTO_LOG;assert.ok(autos.length>=10,'auto benches logged ('+autos.length+')');
 for(const a of autos){const r=F.benchRule(a.x,a.z,blocked);assert.ok(r,'auto bench '+a.x+','+a.z+' has a pick');
  assert.ok(Math.abs(Math.atan2(Math.sin(r.yaw-a.yaw),Math.cos(r.yaw-a.yaw)))<.01,'auto bench '+a.x+','+a.z+': built facing '+a.target+', the full world says '+r.target);
  if(r.kind==='pitch')assert.ok(r.d<=F.BENCH_PITCH_REACH,'auto bench '+a.x+','+a.z+': beside its pitch ('+r.d.toFixed(1)+' m)');}
 console.log('seat-view: ok ('+seats.length+' seats, '+used.size+' allow-listed, '+autos.length+' auto benches see their pick)');
})().catch(e=>{console.error(e);process.exit(1);});
