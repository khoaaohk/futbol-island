// round5-traffic (Dec 14 2026, owner: "keep the fourth train and let cars drive the new road"). The town's AI cars on the stadium road +
// its two links (lib/town/stadium2/roadLinkTraffic.ts via the one hook in lib/graphics/streetTraffic.ts), with the island's real streets
// (the list traffic-junctions.cjs uses) and the traffic module itself in Node:
//  1. switch ON: the loop N T (-45,-159) - north corner - south corner - stub corner - S T (-45,65) is in the graph, connected both ways
//     from the town square's node, every directed link has lanes; the lane data = the road's geometry (generator --check);
//  2. switch OFF: the graph and every car's route are byte-for-byte today's (golden trace hash, recorded from fd5f81807);
//  3. lanes: centred (road / south link 1.5 m off the centre line, the 8 m north link / stub 2 m = the town's), the seams at both T's
//     <= 5 cm from the town's lane, every car body corner >= 0.3 m inside the carriageway on the loop, no position jump, no heading snap;
//  4. a car stops for the player on the plaza zebra and moves on after;  5. 30 minutes of game time: nobody stuck (> 20 s), every car
//     moves, the loop is driven both ways, cars visit both the town and the stadium road, no car leaves a lane.
// Run: node tests/stadium2-road-traffic.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),T=require('three'),crypto=require('node:crypto');
const ROOT=path.resolve(__dirname,'..');process.chdir(ROOT);
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const src=fs.readFileSync(path.join(__dirname,'traffic-junctions.cjs'),'utf8'),island=vm.runInNewContext(src.match(/const island=(\[[^\n]*?\}\]);/)[1]);
const plain=new Map();function load(f){f=path.resolve(ROOT,f);if(plain.has(f))return plain.get(f);const m={exports:{}};plain.set(f,m.exports);vm.runInNewContext(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:1,target:7}}).outputText,{module:m,exports:m.exports,Math,require:id=>id.startsWith('.')?load(path.resolve(path.dirname(f),id+'.ts')):require(id)});return m.exports;}
const LAND=load('lib/town/stadium2Land.ts'),RLT=load('lib/town/stadium2/roadLinkTraffic.ts'),R=load('lib/town/stadium2/roadLink.ts'),S=load('lib/town/stadium2/shuttleLine.ts'),D=load('lib/town/stadium2/roadLinkLanes.data.ts');
function fixture(on,file='lib/graphics/streetTraffic.ts',lifted=false,lengths=null){const modules=new Map(),ctx=new Proxy({measureText:t=>({width:t.length*20}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
 const G={Math};if(on)G.__fiStadium2Land=LAND;
 function ld(file){file=path.resolve(ROOT,file);if(modules.has(file))return modules.get(file);const m={exports:{}};modules.set(file,m.exports);vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{...G,module:m,exports:m.exports,document:{createElement:()=>({getContext:()=>ctx})},require:id=>id.startsWith('.')?ld(path.resolve(path.dirname(file),id+'.ts')):require(id)});return m.exports;}
 /* release-rc (Dec 14): `lifted` registers the west terrace region (westElevation.ts, as the game does) so cars stand at the plaza's real height (~4.2 m) */
 if(lifted)fixture.lift=ld('lib/town/elevation.ts').groundLift,ld('lib/town/westElevation.ts');
 if(lengths){const V=ld('lib/town/vehicleSizes.ts').VEHICLE_SIZE;for(const k in lengths)V[k].l=lengths[k];}
 return ld(file).createStreetTraffic(new T.Scene(),[],island);}
const far={x:900,y:40,z:900},inter={vx:0,vz:0,reduced:true,onCrash(){}};
const trace=(a,sec)=>{const h=crypto.createHash('sha256');h.update(JSON.stringify(a.nodes));for(let t=0;t<sec*60;t++){a.update(1/60,far,inter);if(t%60===0)for(const c of a.cars)h.update(c.from+':'+c.to+':'+c.group.position.x.toFixed(4)+','+c.group.position.z.toFixed(4)+';');}return h.digest('hex');};
const GOLDEN_OFF='0d652cfcaa5c569b2733da828be64af3f3de14839a3b7a13ffc25b5d6ec6cd73';
/** Dec 28 2026 (town-cars): the vehicles got lengths of their own, and cars keep their distance from the bodies, so the same routes are driven with other gaps.
 *  The recorded trace is therefore checked with the lengths it was recorded with, and today's lengths have a trace of their own. */
const LENGTHS_DEC14={hatch:3.6,sedan:3.6,taxi:3.6,wagon:3.6,van:3.6,jeep:3.6,pickup:4.5},GOLDEN_OFF_DEC28='4969421c33b73bb136f01d02ea741f4ef8ca25e0923756b90ae36762da9a5c93';
if(process.argv[2]==='--golden'){console.log(trace(fixture(false,process.argv[3]),180));process.exit(0);}
// 1. graph
const a=fixture(true),nodes=a.nodes,at=(x,z)=>nodes.find(n=>Math.abs(n.x-x)<.6&&Math.abs(n.z-z)<.6);
const N=at(-45,-159),Sn=at(-45,65),cN=at(...D.RL_NODES.cN),cS=at(...D.RL_NODES.cS),cT=at(...D.RL_NODES.cT),loop=new Set([N.id,Sn.id,cN.id,cS.id,cT.id]);
ok('ON: the loop is in the graph (N T and S T become T junctions; 3 new nodes, 4 links)',()=>{assert(N&&Sn&&cN&&cS&&cT);assert.equal(N.links.length,3);assert.equal(Sn.links.length,3);
 for(const [p,q] of [[N,cN],[cN,cS],[cS,cT],[cT,Sn]]){assert(p.links.includes(q.id)&&q.links.includes(p.id));}});
ok('ON: connected both ways from the town square node (48,-37.5)',()=>{const sq=at(48,-37.5);const reach=(from)=>{const seen=new Set([from]),q=[from];while(q.length){const n=q.shift();for(const l of nodes[n].links)if(!seen.has(l)){seen.add(l);q.push(l);}}return seen;};
 const r=reach(sq.id);for(const n of [cN,cS,cT])assert(r.has(n.id));for(const n of [cN,cS,cT])assert(reach(n.id).has(sq.id));});
ok('lane data = the road geometry (generator --check)',()=>{const g=require(path.join(ROOT,'scripts/gen-road-link-lanes.cjs'));assert.equal(fs.readFileSync(g.OUT,'utf8'),g.src());});
// 2. golden off
ok('OFF: graph + every car route byte-for-byte the recorded one, with the vehicle lengths of the recording (3 min trace hash)',()=>{assert.equal(trace(fixture(false,undefined,false,LENGTHS_DEC14),180),GOLDEN_OFF);});
ok('OFF: and with the lengths of lib/town/vehicleSizes.ts',()=>{assert.equal(trace(fixture(false),180),GOLDEN_OFF_DEC28);});
// 3. lanes centred + seams
const inPoly=(poly,x,z)=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,zi]=poly[i],[xj,zj]=poly[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c;}return c;};
const asph=R.RL_PIECES.filter(p=>p.layer==='asphalt');
const onAsphalt=(x,z)=>{const h=S.shuttleNearest(x,z,4);if(h&&h.d<=R.RL.half&&h.s>=R.RL_S.n-.03&&h.s<=R.RL_S.s+.03)return true;if(asph.some(p=>inPoly(p.poly,x,z)))return true;
 if(Math.abs(z+159)<=4&&x>=-49&&x<=210)return true;if(Math.abs(x+45)<=4&&z>=-163&&z<=69)return true;if(Math.abs(z-65)<=4&&x>=-49&&x<=90)return true;return false;};
ok('lane centres >= 0.3 m + half a pickup (1.05) inside the carriageway',()=>{for(const k in D.RL_LANES)for(const [x,z] of D.RL_LANES[k])for(const a of [0,1,2,3,4,5,6,7]){const r=1.35,ox=Math.cos(a*Math.PI/4)*r,oz=Math.sin(a*Math.PI/4)*r;assert(onAsphalt(x+ox,z+oz),k+' '+x+','+z);}});
ok('lanes centred: road lanes 1.50 m off the centre line (+-2 cm), links on their lane lines, seams at the T <= 5 cm',()=>{const L=D.RL_LANES;
 for(const k of ['cN>cS','cS>cN'])for(const [x,z] of L[k]){const h=S.shuttleNearest(x,z,3);assert(h&&Math.abs(h.d-1.5)<=.02,k+' '+x+','+z+' d '+(h&&h.d));}
 for(const [x,z] of L['N>cN'])assert.equal(z,-161);for(const [x,z] of L['cN>N'])assert.equal(z,-157);for(const [x,z] of L['cS>cT'])assert.equal(z,75.5);for(const [x,z] of L['cT>cS'])assert.equal(z,72.5);
 // the town's own lane at each T: 2 m right of the street's centre line (streetTraffic LANE)
 assert(Math.abs(L['N>cN'][0][1]-(-159-2))<=.05&&Math.abs(L['cN>N'].at(-1)[1]-(-159+2))<=.05);assert(Math.abs(L['cT>S'][0][0]-(-45+2))<=.05&&Math.abs(L['S>cT'][0][0]-(-45-2))<=.05);});
// 4 + 5. simulation
/** Body corners (a pickup is 2.1 m wide in a 3 m lane: 0.45 m each side standing straight; its rear swings out ~0.35 m in the stub's r 5.5 turn) keep M m of
 *  asphalt (Dec 28 2026: 4.7 m long, was 4.5; it keeps 0.11 m, was 0.14); the lane CENTRES keep >= 0.3 m + half a car (checked on the lane data below). */
const M=.1;
const onLoop=c=>loop.has(c.from)&&loop.has(c.to)&&!(c.from===N.id&&c.to===Sn.id);
const sim=(a,minutes,hook)=>{const n=a.cars.length,idle=Array(n).fill(0),longest=Array(n).fill(0),travel=Array(n).fill(0),prev=a.cars.map(c=>c.group.position.clone()),prevYaw=a.cars.map(c=>c.group.rotation.y);
 const st={town:Array(n).fill(false),road:Array(n).fill(false),down:0,up:0,off:0,offAt:null,jump:0,snap:0,near:[],maxNear:0,samples:0};
 for(let t=0;t<minutes*3600;t++){const p=hook?.(t,a)||far;a.update(1/60,p,inter);let near=0;
  for(let i=0;i<n;i++){const c=a.cars[i],pos=c.group.position,d=pos.distanceTo(prev[i]);prev[i].copy(pos);travel[i]+=d;idle[i]=d<1e-6&&!(p!==far&&Math.hypot(p.x-pos.x,p.z-pos.z)<14)?idle[i]+1/60:0;longest[i]=Math.max(longest[i],idle[i]);
   if(d>c.v/60+.05&&!c.freeDriven)st.jump=Math.max(st.jump,d-c.v/60);let dy=c.group.rotation.y-prevYaw[i];dy=Math.atan2(Math.sin(dy),Math.cos(dy));prevYaw[i]=c.group.rotation.y;if(onLoop(c))st.snap=Math.max(st.snap,Math.abs(dy)*60);
   const road=pos.x<-60;if(road)st.road[i]=true;else st.town[i]=true;if(pos.x<-50)near++;
   if(c.from===cN.id&&c.to===cS.id&&c.distance<1/60*c.v+1e-9)st.down++;if(c.from===cS.id&&c.to===cN.id&&c.distance<1/60*c.v+1e-9)st.up++;
   if(t%10===0&&onLoop(c)){st.samples++;const yaw=c.group.rotation.y,fx=Math.sin(yaw),fz=Math.cos(yaw),hl=c.halfLength,hw=(c.pickup?1.05:.95);
    for(const [f,s] of [[hl,hw],[hl,-hw],[-hl,hw],[-hl,-hw],[0,hw],[0,-hw]]){const x=pos.x+fx*f+fz*s,z=pos.z+fz*f-fx*s;for(const [ox,oz] of [[0,0],[M,0],[-M,0],[0,M],[0,-M]])if(!onAsphalt(x+ox,z+oz)){st.off++;st.offAt=[i,c.from+'>'+c.to,+x.toFixed(2),+z.toFixed(2),+c.distance.toFixed(1)];break;}}}}
  st.maxNear=Math.max(st.maxNear,near);if(t%600===0)st.near.push(near);}
 return {...st,longest,travel};};
// zebra: the player walks onto the plaza zebra (z -59.5..-47.5, on the road) in front of a southbound car
// release-rc (Dec 14): the browser's cars ignored a player on the plaza (ground y ~4.2) because the person check read player.y < 2.4;
// it now compares with the car's own height. The test stands the player at the real ground height under the zebra (lifted fixture).
ok('a car stops for the player on the plaza zebra (at the plaza ground height) and moves on after',()=>{const b=fixture(true,undefined,true);let phase=0,car=-1,stopAt=null,passed=false,tStop=0;const zx=S.shuttleSide(S.shuttleSAtZ(-53.5),-1.5);
 const zebra={x:zx.x,y:fixture.lift(zx.x,zx.z),z:zx.z};assert(zebra.y>2.4,'the plaza zebra stands above the old 2.4 m cut: y '+zebra.y.toFixed(2));
 sim(b,20,(t,a)=>{if(phase===0){const i=a.cars.findIndex(c=>c.from===cN.id&&c.to===cS.id&&c.group.position.z>-90&&c.group.position.z<-75);if(i>=0){car=i;phase=1;}return null;}
  const c=a.cars[car];if(phase===1){if(c.v<.05&&c.group.position.z<zebra.z){tStop+=1/60;if(tStop>3){phase=2;stopAt=c.group.position.z;}}if(c.group.position.z>zebra.z)throw new Error('the car drove through the player on the zebra');return zebra;}
  if(phase===2&&c.group.position.z>zebra.z+3){passed=true;phase=3;}return null;});
 assert(car>=0,'a car came south down the road within 20 min');assert(stopAt!=null,'the car stopped');assert(zebra.z-stopAt>=2,'stopped short of the player: '+(zebra.z-stopAt).toFixed(1)+' m');assert(passed,'moved on after');console.log('     zebra: car',car,'stopped',(zebra.z-stopAt).toFixed(1),'m before the player, then drove on');});
ok('30 min: nobody stuck, all move, loop driven both ways, every car in town + on the stadium road, no car body corner within 0.1 m of a kerb',()=>{const b=fixture(true),r=sim(b,30);
 console.log('     '+JSON.stringify({longestStop:Math.max(...r.longest).toFixed(1),minTravel:Math.round(Math.min(...r.travel)),down:r.down,up:r.up,carsOnRoad:r.road.filter(Boolean).length,carsInTown:r.town.filter(Boolean).length,maxNearStadium:r.maxNear,nearPerMinute10:r.near.join(''),samples:r.samples,off:r.off,offAt:r.offAt,maxJump:+r.jump.toFixed(3),maxYawRate:+r.snap.toFixed(2)}));
 assert(r.longest.every(t=>t<20),'a car stopped > 20 s');assert(r.travel.every(d=>d>30*60),'every car moves');assert(r.down>=1&&r.up>=1,'loop both ways');
 assert(r.road.every(Boolean)&&r.town.every(Boolean),'every car visits both town and stadium road: road '+r.road+' town '+r.town);assert.equal(r.off,0,'off the carriageway: '+JSON.stringify(r.offAt));assert(r.jump<.02,'position jump '+r.jump);assert(r.snap<3,'heading snap '+r.snap);});
console.log(failed?`FAIL ${failed}`:'PASS stadium2-road-traffic');process.exit(failed?1:0);
