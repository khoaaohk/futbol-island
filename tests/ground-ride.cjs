// Only a thing the player can see may crash, stop or lift them (owner, Dec 22 2026: "sometimes when riding in the middle of the street the player
// crashes and the scooter or bikes break apart. It's like there is a hidden object"; "unable to walk through the parking spots").
// The game's own movement and traffic code on the real island. Before the fix (release a614fa8ca): FI_OLD=a614fa8ca node tests/ground-ride.cjs fails.
const assert=require('node:assert/strict'),fs=require('node:fs'),{groundWorld,base}=require('./lib/ground-world.cjs');
let failed=0;const ok=(name,fn)=>{try{const m=fn();console.log('ok   '+name+(m?': '+m:''));}catch(e){failed++;console.log('FAIL '+name+'\n     '+String(e&&e.message||e).split('\n')[0]);}};
// drawn outlines (m): [half width, back, front]
const RIDE={walk:[.25,-.2,.2],scooter:[.29,-.52,.62],bike:[.29,-.85,.94],moped:[.29,-.77,.86]};
const rect=(x,z,fx,fz,hw,b,f)=>[[hw,f],[-hw,f],[-hw,b],[hw,b]].map(([s,l])=>[x+fz*s+fx*l,z-fx*s+fz*l]);
const seg=(p,a,b)=>{const ex=b[0]-a[0],ez=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*ex+(p[1]-a[1])*ez)/(ex*ex+ez*ez||1)));return Math.hypot(p[0]-a[0]-ex*t,p[1]-a[1]-ez*t);};
const within=(p,q)=>{let s=0;for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],c=(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);if(!s)s=Math.sign(c);else if(c&&Math.sign(c)!==s)return false;}return true;};
const air=(A,B)=>{if(A.some(p=>within(p,B))||B.some(p=>within(p,A)))return 0;let d=1e9;for(const [P,Q] of [[A,B],[B,A]])for(const p of P)for(let i=0;i<4;i++)d=Math.min(d,seg(p,Q[i],Q[(i+1)%4]));return d;};
(async()=>{const W=await groundWorld(),{traffic,travel:t,modes,V,S}=W,cars=traffic.cars,far={x:0,y:99,z:-900},idle=n=>{for(let i=0;i<n;i++)traffic.update(1/30,far);};idle(300);
 // the drawn outline is measured on the vehicle's own model, mirrors and bumpers included (Dec 28 2026: each has its own length; until then .98 x 1.8 and 1.12 x 2.31 were written here)
 const drawn=new Map(cars.map(c=>{const g=c.group.children.find(o=>o.name.endsWith('-body')).geometry;g.computeBoundingBox();const {min,max}=g.boundingBox;return [c,[Math.max(-min.x,max.x),min.z,max.z]];}));
 const body=c=>rect(c.group.position.x,c.group.position.z,Math.sin(c.group.rotation.y),Math.cos(c.group.rotation.y),...drawn.get(c));
 // one meeting at 30 fps in the game's order: traffic, then two 60 Hz steps
 const meet=(mode,car,p,dir,secs)=>{const sp=modes[mode].maxSpeed,v={x:dir.x*sp,z:dir.z*sp},hist=[];t.reset(p.x,p.z);car.crashAge=99;if(S.groundBlocked(p.x,p.z,W.near(p.x,p.z),W.radius(mode)))return null;
  for(let f=0;f<secs*30;f++){const hit={x:v.x,z:v.z,radius:W.radius(mode),nose:W.nose(mode)};for(let k=0;k<2;k++)t.update(1/60,p,v,{x:dir.x,z:dir.z,sprint:false},mode);
   let crash=false;traffic.update(1/30,{x:p.x,y:t.state.height,z:p.z},{vx:v.x,vz:v.z,hit,reduced:false,onCrash(){crash=true;}});
   const s=Math.hypot(v.x,v.z),me=rect(p.x,p.z,dir.x,dir.z,...RIDE[mode]),g=Math.min(...cars.map(c=>Math.hypot(c.group.position.x-p.x,c.group.position.z-p.z)>9?99:air(me,body(c))));
   if(crash)return {e:'crash',g};hist.push(s);if(hist.length>8)hist.shift();
   if(hist.length===8&&hist[0]>sp*.6&&s<hist[0]*.45&&g<3&&!W.near(p.x,p.z,1.2).length)return {e:'stop',g};}
  return {e:'pass'};};
 const head=[],side=[];
 for(let rep=0;rep<2;rep++)for(const mode of ['scooter','moped'])for(const off of [0,1.4,-1.6,1.9]){
  for(const c of cars){if(c.length-c.distance<34||c.distance<c.turnLength+2)continue;const dx=c.dirX,dz=c.dirZ,lead=Math.min(30,c.length-c.distance-4),q=c.group.position,r=meet(mode,c,{x:q.x+dx*lead+dz*off,z:q.z+dz*lead-dx*off},{x:-dx,z:-dz},2.2);if(r)(off?side:head).push(r);}
  idle(40);}
 const turn=[];for(let i=0;i<80;i++){/* 80 rounds, was 45 (Dec 29 2026): where the cars happen to be shifts with every collider on the island (77 meetings at a turn with the lawns' plants, 134 without, 0 of either blocked by one) */idle(12);for(const c of cars){if(Math.abs(Math.sin(2*c.group.rotation.y))<.5)continue;const q=c.group.position;for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])for(const off of [-1.9,1.9]){const r=meet('scooter',c,{x:q.x-dx*8+dz*off,z:q.z-dz*8-dx*off},{x:dx,z:dz},1.2);if(r)turn.push(r);}}}
 const all=[...head,...side,...turn],bad=(e,m)=>all.filter(r=>r.e===e&&r.g>m);
 ok('a car breaks a ride only by touching it',()=>{assert.ok(all.length>150,'too few meetings: '+all.length);const b=bad('crash',.25);assert.equal(b.length,0,`${b.length} of ${all.filter(r=>r.e==='crash').length} crashes in ${all.length} meetings happened in clear air, up to ${Math.max(...b.map(r=>r.g)).toFixed(2)} m`);return `${all.length} meetings, ${all.filter(r=>r.e==='crash').length} crashes, all touching`;});
 ok('no ride is stopped beside a car by air',()=>{const b=bad('stop',.3);assert.ok(b.length<=2,`${b.length} dead stops in clear air, up to ${Math.max(0,...b.map(r=>r.g)).toFixed(2)} m`);return b.length+' of '+all.length;});
 ok('riding straight into an oncoming car still crashes',()=>{const n=head.filter(r=>r.e==='crash').length;assert.ok(n>=head.length*.9,n+' of '+head.length);return n+' of '+head.length;});
 ok('a car stops for a person ahead of it, on foot or riding',()=>{idle(60);let n=0,least=99;for(let round=0;round<30&&n<6;round++,idle(30))/* until six cars were tried (Dec 29 2026: one look round found two to ten, by where the cars happened to be) */for(const [vx,vz] of [[0,0],[3,0]])for(const c of cars){if(c.length-c.distance<30||c.distance<c.turnLength+2||c.v<3)continue;const q=c.group.position,at={x:q.x+c.dirX*17,y:0,z:q.z+c.dirZ*17};
   for(let f=0;f<150;f++){traffic.update(1/30,at,{vx:vx*c.dirX,vz:vx*c.dirZ,reduced:false,onCrash(){throw new Error('crashed into a standing person');}});least=Math.min(least,air(rect(at.x,at.z,c.dirX,c.dirZ,...RIDE.scooter),body(c)));}n++;idle(30);}
  assert.ok(n>=3,'only '+n+' cars tried');assert.ok(least>.3,'a car came within '+least.toFixed(2)+' m');return n+' cars, nearest '+least.toFixed(2)+' m';});
 // --- lifts: every place where the floor used to throw the player up, from 16 sides
 const SITES=[['landing ramp',56.5,-20.3],['landing ramp foot',62,-20.3],['street ramp',39,-55],['street ramp 2',55,-118],['south rail bank',240.5,228],['Summit shore rail',487,209.5],['ferry',241.9,194],['stadium screen',-279,-135.1],['Half-Time Cafe deck',701.5,-95.6],['north rail edge',231,-191.4],['Cay rail edge',686.4,-76.5],['west platform',-397.7,-45],['north platform',-103,-198.8],['south platform',146,216],['Cay platform',596,-79],['Summit platform',515,185.5]];
 const lift=(mode)=>{let up=0,at='',runs=0;for(const [name,x,z] of SITES)for(let k=0;k<16;k++){const a=k*Math.PI/8,dx=Math.sin(a),dz=Math.cos(a),R=mode==='walk'?4:12,p={x:x-dx*R,z:z-dz*R},h=V.fieldSurfaceHeight(p.x,p.z);
   if(S.groundBlocked(p.x,p.z,W.near(p.x,p.z),W.radius(mode)))continue;runs++;t.reset(p.x,p.z,t.surface(p.x,p.z,h+.3));const sp=mode==='walk'?0:modes[mode].maxSpeed,v={x:dx*sp,z:dz*sp};let prev=t.state.height;
   for(let i=0;i<(mode==='walk'?140:80);i++){t.update(1/60,p,v,{x:dx,z:dz,sprint:false},mode);const d=t.state.height-prev;if(d>up){up=d;at=name;}prev=t.state.height;}}return {up,at,runs};};
 for(const [mode,most] of [['walk',.25],['scooter',.25],['moped',.35]])ok(`nothing lifts a ${mode==='walk'?'walker':mode} more than ${most} m in one step`,()=>{const r=lift(mode);assert.ok(r.up<=most,`${r.up.toFixed(2)} m at the ${r.at}`);return `${r.up.toFixed(2)} m (${r.runs} runs)`;});
 // --- the konbini car park: straight over the three wheel stops
 for(const mode of ['walk','scooter','bike','moped'])ok('konbini car park: '+(mode==='walk'?'walk':'ride a '+mode)+' through all three bays',()=>{for(const x of [56.075,59.125,62.175]){const p={x,z:-60.5},v={x:0,z:0};t.reset(p.x,p.z);for(let i=0;i<150&&p.z>-64.3;i++)t.update(1/60,p,v,{x:0,z:-1,sprint:false},mode);assert.ok(p.z<=-64.2,`stopped at z ${p.z.toFixed(2)} in the bay at x ${x}`);}});
 ok('the corrections also reach the baked pack: the last step of its loader, with today\'s pocket fills in place of the baked ones',()=>{const CF=W.L('lib/town/colliderFixes.ts'),fills=()=>[[50,50,1,1]],l=[{x:1,z:2,w:3,d:4},{x:59.125,z:-63.55,w:1.75,d:.32},{x:9,z:9,w:.5,d:.5,pocket:true},{x:20,z:30,w:1.04,d:1.04,cornerRadius:.52}],trees=[{kind:'palm',x:20,z:30}];
  CF.fixIsland(l,trees,fills);const want=[{x:1,z:2,w:3,d:4},{x:20,z:30,w:.64,d:.64,cornerRadius:.32,trunk:true},{x:50,z:50,w:1,d:1,pocket:true}],r=v=>JSON.parse(JSON.stringify(v,(k,q)=>typeof q==='number'?Math.round(q*1e6)/1e6:q));const A=CF.addedColliders([]),own=()=>l.filter(o=>!A.some(q=>q.x===o.x&&q.z===o.z));/* A: the boxes of drawn things that stand on every variant of the island */assert.deepEqual(r(own()),want);assert.equal(l.length,want.length+A.length);CF.fixIsland(l,trees,fills);assert.deepEqual(r(own()),want,'a second pass changes nothing');assert.equal(l.length,want.length+A.length);
  const src=fs.readFileSync(base+'/lib/town/prebuiltData.ts','utf8');assert(src.indexOf('fixIsland(target.obstacles')>src.indexOf("if(stage==='pre')return;")&&/fixIsland\(target\.obstacles.{0,140}pocketBridgesNow\);/.test(src),'prebuiltData.ts calls it once every field is in place');});
 ok('thumb circles never break a ride (the dizzy fall is for walkers)',()=>{const s=W.old?require('node:child_process').execFileSync('git',['show',W.old+':components/Town.tsx'],{cwd:base,encoding:'utf8',maxBuffer:1<<28}):fs.readFileSync(base+'/components/Town.tsx','utf8');assert.match(s,/if\(spinRequested\.current\)\{spinRequested\.current=false;if\(coarse&&rideRef\.current==='walk'/);});
 console.log(failed?failed+' failed':'ground-ride: all passed');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
