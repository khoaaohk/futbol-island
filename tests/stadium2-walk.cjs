// stadium-S1 (Dec 10 2026): walking checks for the new stadium (switch ON), on the game's own walker (simulation.ts stepPlayer: the
// touch-stick path, 30 fps) against the colliders generated from the layout (stadium2/parts.ts s2Colliders, the same boxes world.ts
// joins with `&lag_stadium2=1`):
//  1. every gate (A-D, the Main Entrance, Gate W) walked through both ways, dead-on on each lane and at shallow angles (+-35 deg);
//  2. the whole OUTSIDE of the perimeter walked round, and the whole INSIDE ground concourse ring, never stuck;
//  3. a flood on a 0.5 m grid: the pitch is reached from outside with any ONE gate open, and NOT reached with all six plugged (a closed
//     perimeter: no way in but the gates); every gate is reached from the forecourt.
// Until the west land (job stadium-land) is in this branch, the layout is re-based (s2Configure) onto today's west terrace so the
// island's ground test (onIsland) is true under it; the colliders are the same relative to the centre.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();
// stadium-join (Dec 10 2026): runs on the REAL land: the land's numbers are handed over (as gameLoader does on the page), and the walker
// meets the joined world's own colliders round the bowl (scripts/island-world-load.cjs, switch on: the bowl, the station, stair, lamps, props,
// pocket bridges), not the bowl's boxes alone.
let LAND=null;
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
LAND=load(path.join(base,'lib/town/stadium2Land.ts'));
const L=load(path.join(base,'lib/town/stadium2/layout.ts')),PT=load(path.join(base,'lib/town/stadium2/parts.ts')),S=load(path.join(base,'lib/town/simulation.ts')),I=load(path.join(base,'lib/town/shoreline.ts'));
const onLand=(x,z)=>I.onIsland(x,z);
{const f=L.s2Footprint();assert.ok([[f.minX-15,f.minZ-15],[f.maxX+15,f.maxZ+15],[f.minX-15,f.maxZ+15],[f.maxX+15,f.minZ-15]].every(([x,z])=>onLand(x,z)),'the bowl stands on the real west land (no re-base)');}
const P=L.s2Params(),own=PT.s2Colliders().map(c=>({x:c.x,z:c.z,w:c.w,d:c.d})),R=.32;
/* stadium-decks: the joined world's walk surfaces, height-banded rails (roofObstacles) and canopies round the bowl come back too (the 3D walker) */
const WORLD=process.env.S2W_LOAD?JSON.parse(fs.readFileSync(process.env.S2W_LOAD,'utf8')):JSON.parse(require('child_process').execFileSync(process.execPath,['-e',"require(process.argv[1]).loadIslandWorld(process.argv[2],{search:'?look=comic&lag_stadium2=1'}).then(e=>{const W=e.world,inA=o=>o.x>-440&&o.x<-110&&o.z>-200&&o.z<90;process.stdout.write(JSON.stringify({obs:e.obstacles.filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,...(o.pocket?{pocket:true}:{}),...(o.stepAccess?{stepAccess:true}:{})})),roofs:[...W.buildings,...W.walkSurfaces].filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,height:o.height,...(o.stepAccess?{stepAccess:true}:{})})),props:W.roofObstacles.filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,floor:o.floor,top:o.top})),canopies:W.canopies.filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,height:o.height,overhead:true}))}));})",path.join(base,'scripts/island-world-load.cjs'),base],{maxBuffer:64<<20,encoding:'utf8'}));
if(process.env.S2W_DUMP)fs.writeFileSync(process.env.S2W_DUMP,JSON.stringify(WORLD));/* dev: S2W_DUMP / S2W_LOAD skip the world build */
const obs=WORLD.obs;
assert.ok(own.every(c=>obs.some(o=>Math.abs(o.x-c.x)<1e-6&&Math.abs(o.z-c.z)<1e-6)),'the joined world carries every bowl collider');
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok  ',name);};
const sideOf=id=>P.sides.find(s=>s.id===id);
function walk(from,steer,secs,o=obs){const p={x:from[0],z:from[1]},v={x:0,z:0};let stuck=0,last={...p};
 for(let f=0;f<secs*30;f++){const d=steer(p);if(!d)return {p,done:true};const l=Math.hypot(d[0],d[1])||1;S.stepPlayer(p,v,{x:d[0]/l,z:d[1]/l,sprint:false},1/30,o,'walk');
  for(const q of o)assert.ok(!S.insideObstacle(p.x,p.z,q,R-.02),'never inside a collider at '+p.x.toFixed(2)+','+p.z.toFixed(2)+' (from '+from.map(v=>v.toFixed(1))+' frame '+f+', box '+JSON.stringify(q)+')');
  if(f%30===29){stuck=Math.hypot(p.x-last.x,p.z-last.z)<.3?stuck+1:0;last={...p};if(stuck>=2)return {p,done:false,stuck:true};}}
 return {p,done:false};}
// local (side frame) helpers on the re-based layout
const W=(s,d,a)=>{const q=L.s2World(s,d,a,0);return [q.x,q.z];};
ok('every gate both ways: dead-on on each lane and at +-35 degrees, on the touch-stick walker',()=>{
 for(const g of L.s2Gates()){const s=sideOf(g.side),lanes=g.passage?[0,-(g.width/2-1.2),g.width/2-1.2]:[0,-3.85,3.85],D=L.sideDepths(s);
  if(g.corner){/* stadium-shape: a corner gate = a tunnel on the gate's own axis (out / along, world) into the ground concourse ring, then the
     vomitory to the pitch: every lane in + out of the tunnel, +-35 degrees at the mouth, and the vomitory both ways */
   const q=L.s2Corners().find(c=>c.sx===g.corner[0]&&c.sz===g.corner[1]),G=(d,a)=>[g.x+g.outX*d+g.alongX*a,g.z+g.outZ*d+g.alongZ*a];
   const [rE,rN]=L.cornerDU(q,19),A=L.cornerAxis(q),ring=L.cornerXZ(q,A.tMid,rE,rN),ringD=(ring.x-g.x)*g.outX+(ring.z-g.z)*g.outZ;
   for(const lane of lanes)for(const [d0,d1,label] of [[8,ringD,'in'],[ringD,8,'out']]){const from=G(d0,lane),to=G(d1,lane),dir=[to[0]-from[0],to[1]-from[1]];
    const r=walk(from,p=>Math.hypot(to[0]-p.x,to[1]-p.z)<.6?null:dir,40);assert.ok(r.done,g.id+' lane '+lane+' '+label+': stopped at '+r.p.x.toFixed(1)+','+r.p.z.toFixed(1));}
   for(const ang of [35,-35]){const t=Math.tan(ang*Math.PI/180),start=G(9,9*t),aim=G(0,0),dir=[aim[0]-start[0],aim[1]-start[1]];
    const r=walk(start,p=>((p.x-g.x)*g.outX+(p.z-g.z)*g.outZ)<-4?null:dir,20);assert.ok(r.done,g.id+' at '+ang+' deg in: stopped at '+r.p.x.toFixed(1)+','+r.p.z.toFixed(1));}
   const [pE,pN]=L.cornerDU(q,-4),pitch=L.cornerXZ(q,A.tMid,pE,pN);
   for(const [a,b,label] of [[[ring.x,ring.z],[pitch.x,pitch.z],'vomitory down to the pitch'],[[pitch.x,pitch.z],[ring.x,ring.z],'vomitory up from the pitch']]){
    const r=walk(a,p=>Math.hypot(b[0]-p.x,b[1]-p.z)<.8?null:[b[0]-p.x,b[1]-p.z],40);assert.ok(r.done,g.id+' '+label+': stopped at '+r.p.x.toFixed(1)+','+r.p.z.toFixed(1));}
   continue;}
  // inside target: a passage leads to the pitch side; a corner gate to the open corner
  const inD=g.passage?s.inner-2:s.wall-8;/* stadium-join: on the real world the kept pitch-side boards stand ~4 m inside the stand line (walked round at their gaps): the passage target is the pitch-side walk in front of them */
  for(const lane of lanes)for(const [d0,d1,label] of [[s.wall+8,inD,'in'],[inD,s.wall+8,'out']]){
   const from=W(s,d0,g.a+lane),to=W(s,d1,g.a+lane),dir=[to[0]-from[0],to[1]-from[1]];
   const r=walk(from,p=>Math.hypot(to[0]-p.x,to[1]-p.z)<.6?null:dir,30);assert.ok(r.done,g.id+' lane '+lane+' '+label+': stopped at '+r.p.x.toFixed(1)+','+r.p.z.toFixed(1));}
  for(const ang of [35,-35])for(const way of [1,-1]){// shallow: a straight stick held at an angle, aimed at the opening's centre from 9 m out
   const t=Math.tan(ang*Math.PI/180),d0=way>0?s.wall+9:g.passage?(D.lowerBack+D.outerStart)/2:s.wall-9,start=W(s,d0,g.a+Math.abs(s.wall-d0)*t),aim=W(s,s.wall,g.a),dir=[aim[0]-start[0],aim[1]-start[1]];// from inside a passage gate: the ground concourse
   const goal=d=>way>0?d<s.wall-4:d>s.wall+4;const dOf=p=>s.axis==='x'?(p.x-P.centre.x)*s.out:(p.z-P.centre.z)*s.out;
   const r=walk(start,p=>goal(dOf(p))?null:dir,20);assert.ok(r.done,g.id+' at '+ang+' deg '+(way>0?'in':'out')+': stopped at '+r.p.x.toFixed(1)+','+r.p.z.toFixed(1));}}});
function loop(points,label){for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];
 const r=walk(a,p=>Math.hypot(b[0]-p.x,b[1]-p.z)<.8?null:[b[0]-p.x,b[1]-p.z],120);assert.ok(r.done,label+' leg '+i+' stopped at '+r.p.x.toFixed(1)+','+r.p.z.toFixed(1));}}
ok('the whole outside of the perimeter, walked round (4 m out), never stuck',()=>{const f=L.s2Footprint(),m=4;
 // stadium-join: on the real land the terrace's rounded south-west corner (r 45) passes ~2 m off the bowl's square corner: each corner
 // is rounded close (1 m off it, diagonally) instead of walked square 4 m out (that point is off the terrace, behind its edge rail)
 loop([[f.maxX-6,f.minZ-m],[f.maxX+1,f.minZ-1],[f.maxX+m,f.minZ+6],[f.maxX+m,f.maxZ-6],[f.maxX+1,f.maxZ+1],[f.maxX-6,f.maxZ+m],[f.minX+6,f.maxZ+m],[f.minX-1,f.maxZ+1],[f.minX-m,f.maxZ-6],[f.minX-m,f.minZ+6],[f.minX-1,f.minZ-1],[f.minX+6,f.minZ-m]],'outside');});
ok('the whole inside: the ground concourse ring under the stands and round the four corner stands (stadium-shape), never stuck',()=>{
 const pts=[];for(const id of ['ne','se','sw','nw']){const q=L.s2Corners().find(c=>c.id===id),[dE,dN]=L.cornerDU(q,19),ts=q.sx*q.sz<0?[1,.75,.5,.25,0]:[0,.25,.5,.75,1];for(const t of ts){const p=L.cornerXZ(q,t,dE,dN);pts.push([p.x,p.z]);}}
 loop(pts,'inside ring');});
ok('closed perimeter: from outside the pitch is reached through ANY one gate alone, and NOT at all with every gate plugged; every gate reached from the forecourt',()=>{
 const f=L.s2Footprint(),m=12,step=.5,x0=f.minX-m,z0=f.minZ-m,nx=Math.ceil((f.maxX-f.minX+2*m)/step),nz=Math.ceil((f.maxZ-f.minZ+2*m)/step);
 const plugs=L.s2Gates().map(g=>{if(g.corner)return {id:g.id,o:{x:g.x-g.outX*4,z:g.z-g.outZ*4,w:15,d:15}};/* stadium-shape: the tunnel's mouth section */const s=sideOf(g.side),b=L.worldBox(s,s.wall-6,s.wall+2,g.a-g.width/2-1,g.a+g.width/2+1,0,1);return {id:g.id,o:{x:b.x,z:b.z,w:b.w,d:b.d}};});
 const flood=extra=>{const all=[...obs,...extra],free=new Uint8Array(nx*nz),seen=new Uint8Array(nx*nz);
  for(let i=0;i<nx;i++)for(let k=0;k<nz;k++){const x=x0+i*step,z=z0+k*step;free[i*nz+k]=all.some(o=>S.insideObstacle(x,z,o,R))?0:1;}
  const si=Math.round((f.maxX+6-x0)/step),sk=Math.round((P.centre.z-z0)/step);/* stadium-join: the flood starts on the Main Entrance plaza (the grid's corner is off the real terrace) */
  const q=[[si,sk]];seen[si*nz+sk]=1;while(q.length){const [i,k]=q.pop();for(const [di,dk] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,b=k+dk;if(a<0||b<0||a>=nx||b>=nz)continue;const j=a*nz+b;if(seen[j]||!free[j])continue;seen[j]=1;q.push([a,b]);}}
  return (x,z)=>!!seen[Math.round((x-x0)/step)*nz+Math.round((z-z0)/step)];};
 const pitch=[P.centre.x,P.centre.z];
 const none=flood(plugs.map(p=>p.o));assert.ok(!none(...pitch),'with every gate plugged the pitch is NOT reachable (the perimeter is closed)');
 for(const p of plugs){const one=flood(plugs.filter(q=>q!==p).map(q=>q.o));assert.ok(one(...pitch),'through '+p.id+' alone the pitch is reached');}
 const all=flood([]);for(const g of L.s2Gates())assert.ok(all(g.x+g.outX*3,g.z+g.outZ*3),g.id+' reached from outside');
 const fc=L.s2Forecourt();if(fc.minX<f.maxX+m)assert.ok(all(Math.min(fc.minX+2,f.maxX+m-1),(fc.minZ+fc.maxZ)/2),'the forecourt edge is reached');});
ok('the West station route (contract: station (-401.5, -53.5), stair off the terrace west edge at z -42 -> West Gate -> lower concourse -> pitch side), both ways',()=>{
 const w=sideOf('west'),Land=load(path.join(base,'lib/town/stadium2Land.ts')),c=P.centre,stair=[c.x+(-387-Land.S2_STADIUM.x)+2,c.z+(Land.S2_STAIR_Z-Land.S2_STADIUM.z)];
 const D=L.sideDepths(w),route=[stair,W(w,w.wall+4,0),W(w,(D.lowerBack+D.outerStart)/2,0),W(w,w.inner-6,0)];
 const go=pts=>{for(let i=0;i<pts.length-1;i++){const b=pts[i+1];const r=walk(pts[i],p=>Math.hypot(b[0]-p.x,b[1]-p.z)<.8?null:[b[0]-p.x,b[1]-p.z],60);assert.ok(r.done,'leg '+i+' stopped at '+r.p.x.toFixed(1)+','+r.p.z.toFixed(1));}};
 go(route);go([...route].reverse());assert.equal(L.s2Gates().find(g=>g.id==='gate-w').name,'WEST GATE');});
ok('no walk pockets between the new colliders (a gap of 0.2 m .. a walker\'s 0.64 m: obstacle-pockets\' rule)',()=>{
 const bad=[];for(let i=0;i<own.length;i++)for(let j=i+1;j<own.length;j++){const a=own[i],b=own[j],gx=Math.max(0,Math.abs(a.x-b.x)-(a.w+b.w)/2),gz=Math.max(0,Math.abs(a.z-b.z)-(a.d+b.d)/2),g=Math.hypot(gx,gz);if(g>.2&&g<.64)bad.push([a,b,g]);}
 assert.equal(bad.length,0,'pockets: '+JSON.stringify(bad.slice(0,3)));});
// ---------------------------------------------------------------------------------------------------------------------------------
// stadium-decks (Dec 11 2026): the walking route up, on the game's own height-aware walker (rooftopTravel.ts: walk surfaces, canopies,
// height-banded rails, buildings), against the JOINED world's data (the same lists Town hands it).
const RT=load(path.join(base,'lib/town/rooftopTravel.ts')),B=P.baseY,K=P.decks;
/* stadium-stands: the walkable stands (installed at mount in the game) join the walker */
const SWF=load(path.join(base,'lib/town/stadium2/standsWalk.ts'));LAND.S2RT.walk=SWF.S2_STANDS_WALK;
const travel=RT.createRooftopTravel(WORLD.roofs,WORLD.obs,{x:P.centre.x,z:P.centre.z},WORLD.props,()=>0,[],WORLD.canopies);
const at=(s,d,a)=>{const q=L.s2World(s,d,a,0);return {x:q.x,z:q.z};};
function climb(from,h0,legs,label,mode='walk'){// legs: [{to:{x,z},h}] -> the walker reaches each point at the expected floor, never falls, never stuck
 const p={...from},v={x:0,z:0};travel.reset(p.x,p.z,B+h0);const trace=[];
 for(const [i,l] of legs.entries()){let f=0,stuck=0,last={...p};
  for(;f<30*90;f++){const dx=l.to.x-p.x,dz=l.to.z-p.z,dist=Math.hypot(dx,dz);if(dist<.5)break;
   travel.update(1/30,p,v,{x:dx/dist,z:dz/dist,sprint:false},mode);trace.push({x:p.x,z:p.z,h:travel.state.height});
   assert.ok(!travel.state.falling&&!travel.state.impact&&!travel.state.recovery,label+' leg '+i+': fell at '+p.x.toFixed(2)+','+p.z.toFixed(2)+' h '+travel.state.height.toFixed(2));
   if(f%30===29){stuck=Math.hypot(p.x-last.x,p.z-last.z)<.3?stuck+1:0;last={...p};assert.ok(stuck<2,label+' leg '+i+': stuck at '+p.x.toFixed(2)+','+p.z.toFixed(2)+' h '+travel.state.height.toFixed(2));}}
  assert.ok(f<30*90,label+' leg '+i+': never arrived (at '+p.x.toFixed(2)+','+p.z.toFixed(2)+')');
  assert.ok(Math.abs(travel.state.height-(B+l.h))<.06,label+' leg '+i+': floor '+(travel.state.height-B).toFixed(2)+' m, expected '+l.h);}
 return trace;}
const routes=[];// for the camera check below
for(const s of L.deckSides()){const F=L.deckFrame(s),S=F.stair,ground=(F.D.lowerBack+F.D.outerStart)/2;
 ok('decks '+s.id+': ground concourse -> stair -> mid concourse -> each vomitory -> upper aisle -> back down, 3 lanes, both ways (never falls, never stuck)',()=>{
  for(const lane of [S.d0+.9,(S.d0+S.d1)/2,S.d1-.9])for(const [j,vm] of F.voms.entries())for(const va of [-.7,0,.7]){/* stadium-shape4: the stair runs along the concourse: in at its foot, up along a, onto the landing, back to the aisle */const vd=(vm.d0+vm.d1)/2+va,la=(vm.la0+vm.la1)/2;
   const up=[{to:at(s,ground,S.a0-2),h:0},{to:at(s,lane,S.a0+.5),h:0},{to:at(s,lane,S.t1+1.5),h:F.mid},{to:at(s,ground,S.t1+1.5),h:F.mid},{to:at(s,ground,vm.af-vm.dir*2),h:F.mid},{to:at(s,vd,vm.af-vm.dir*1),h:F.mid},{to:at(s,vd,vm.at+vm.dir*.8),h:F.aisleH},{to:at(s,F.aisleBack-1,la),h:F.aisleH},{to:at(s,F.aisleBack-1,la-vm.dir*5),h:F.aisleH}/* stadium-stands: 5 m (8 m ended on the +-24.5 upper aisle's lead steps) */];
   const tr=climb(at(s,ground,S.a0-6),0,up,s.id+' up lane '+lane.toFixed(1)+' vom '+j+' '+va);
   const down=[...up].reverse().slice(1).map(l=>l);const t2=climb(up[up.length-1].to,F.aisleH,[...down,{to:at(s,ground,S.a0-6),h:0}],s.id+' down lane '+lane.toFixed(1)+' vom '+j+' '+va);
   if(lane===(S.d0+S.d1)/2&&va===0)routes.push({side:s.id,trace:[...tr,...t2]});}});}
// the reachable set, on the same rules (rooftopTravel: rails block between floor-.2 and top; a building blocks above its height + .35; a plain
// obstacle only below 1 m over the ground; floor = travel.surface(x, z, from)): a 0.5 m 3-D flood from the Main Entrance's ground
const grid=(list,cell=4)=>{const m=new Map();for(const o of list){for(let i=Math.floor((o.x-o.w/2-1)/cell);i<=Math.floor((o.x+o.w/2+1)/cell);i++)for(let k=Math.floor((o.z-o.d/2-1)/cell);k<=Math.floor((o.z+o.d/2+1)/cell);k++){const key=i+':'+k;if(!m.has(key))m.set(key,[]);m.get(key).push(o);}}return (x,z)=>m.get(Math.floor(x/cell)+':'+Math.floor(z/cell))??[];};
const fp=o=>[o.x,o.z,o.w,o.d].join(':'),roofBy=new Map(WORLD.roofs.map(r=>[fp(r),r]));
function flood(extraObs=[],extraProps=[]){const og=grid([...WORLD.obs,...extraObs]),pg=grid([...WORLD.props,...extraProps]),f=L.s2Footprint(),st=.25,R=.32;/* 0.25 m: finer than a 0.35 m tread */
 const blocked=(x,z,h,hb=h)=>{for(const q of pg(x,z))if((h>=q.floor-.2&&h<q.top||hb>=q.floor-.2&&hb<q.top)&&S.insideObstacle(x,z,q,R))return true;const elev=h>B+1;
  for(const o of og(x,z)){if(!S.insideObstacle(x,z,o,R))continue;const b=roofBy.get(fp(o));if(b?b.height>hb+.35:!elev)return true;}return false;};
 const seen=new Map(),key=(x,z,h)=>Math.round(x/st)+':'+Math.round(z/st)+':'+Math.round(h*10),falls=[],q=[];
 const push=(x,z,h)=>{const k=key(x,z,h);if(seen.has(k))return;seen.set(k,{x,z,h});q.push([x,z,h]);};/* seeds: inside the Main Entrance and the West Gate passages (the two long stands' bands are flooded: |x - centre| >= 38) */
 for(const g of L.s2Gates().filter(x=>x.passage))push(Math.round((g.x-g.outX*12)/st)*st,Math.round(g.z/st)*st,B);
 while(q.length){const [x,z,h]=q.pop();for(const [dx,dz] of [[st,0],[-st,0],[0,st],[0,-st]]){const nx=x+dx,nz=z+dz;if(nx<f.minX+.7||nx>f.maxX-.7||Math.abs(nx-P.centre.x)<38&&Math.abs(nz-P.centre.z)<56||!L.inS2Bowl(nx,nz,.7))continue;/* stadium-shape: the whole ring (all four sides + the corners), never the pitch */
  const nh=travel.surface(nx,nz,h);if(nh>h+.41)continue;/* the walker's height follows its centre in small steps: the walls are tested at the new floor too */if(blocked(nx,nz,h,Math.max(h,nh)))continue;{const a=SWF.standAt(x,z,h-B),ai=!!a&&a.in,b=SWF.standAt(nx,nz,h-B);if((ai||b&&b.in)&&Math.abs(nh-h)>.41)continue;}/* stadium-stands: the stands' step rule (standsWalk.ts check) */if(h-nh>1){falls.push({x:nx,z:nz,from:h-B,to:nh-B});continue;}push(nx,nz,nh);}}
 const levels={mid:0,aisle:0,other:0};for(const v of seen.values()){const l=v.h-B;if(Math.abs(l-P.concourse.top)<.05)levels.mid++;else if(Math.abs(l-L.upperRowTop(0))<.05)levels.aisle++;else if(l>1.05&&l<P.concourse.top-.05||l>P.concourse.top+.05&&l<L.upperRowTop(0)-.05)levels.other++;}
 return {levels,falls,seen};}
/* stadium-shape3 (owner Dec 11, on the east upper aisle on the BIKE: "unable to go all the way around"): the three rings (mid concourse,
   upper aisle, rim) driven all the way round from the east side, both directions, on foot and on every ride (the bike / moped bodies are
   the widest: stepPlayer radius .8), never stuck, never falling, always at the ring's own floor. */
{const Cd=L.cornerDeltas(),rings={mid:{h:P.concourse.top,d:s=>{const D=L.sideDepths(s);return (D.lowerBack+P.decks.vom.width+D.outerStart)/2;},u:()=>Cd.lowerBack+6.5},/* stadium-shape4: the middle of the concourse's clear width behind the vomitory stairs (57 .. 64) */
  aisle:{h:L.upperRowTop(0),d:s=>L.sideDepths(s).upperFront+P.decks.aisle.depth/2,u:()=>Cd.upperFront+P.decks.aisle.depth/2},
  rim:{h:P.outer.top,d:s=>(L.sideDepths(s).outerStart+s.wall)/2,u:q=>(Cd.outerStart+L.cornerWallU(q))/2}};
 const RING_MODES=process.env.S2_RING_MODES==='none'?[]:(process.env.S2_RING_MODES||'walk,bike,scooter,moped').split(',');/* dev: S2_RING_MODES=none skips the rings */
 for(const [name,R] of Object.entries(rings)){const pts=[];
  for(const [sid,qid] of [['east','se'],['south','sw'],['west','nw'],['north','ne']]){const s=sideOf(sid),d=R.d(s);for(const a of [-s.span*.66,0,s.span*.66].map(v=>v*(sid==='east'||sid==='north'?1:-1)))pts.push(L.s2World(s,d,a,0));
   const q=L.s2Corners().find(c=>c.id===qid),[dE,dN]=L.cornerDU(q,R.u(q));for(const t of (q.sx*q.sz<0?[8,7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7,8]).map(k=>k/8))pts.push(L.cornerXZ(q,t,dE,dN));}/* stadium-shape4: round the corner in eighths (a rider follows the curve; quarters cut its chords into the parapet) */
  for(const mode of RING_MODES)for(const dir of ['one way','the other way']){const seq=dir==='one way'?pts:[...pts].reverse();
   ok('ring '+name+' all the way round, '+dir+', '+mode,()=>{const legs=[...seq.slice(1),seq[0]].map(q=>({to:{x:q.x,z:q.z},h:R.h}));climb({x:seq[0].x,z:seq[0].z},R.h,legs,'ring '+name+' '+mode+' '+dir,mode);});}}}
ok('decks: flood from the Main Entrance: mid concourse + upper aisle reached; NO walk-off edge anywhere up there (0 falls); with the stairs plugged nothing above the ground is reached; with the vomitories plugged the aisle is not',()=>{
 const all=flood();console.log('     reached: mid '+all.levels.mid+' cells, aisle '+all.levels.aisle+', on stairs '+all.levels.other+'; falls '+all.falls.length);
 assert.equal(all.falls.length,0,'walk-off edges: '+JSON.stringify(all.falls.slice(0,4)));assert.ok(all.levels.mid>8000&&all.levels.aisle>1500,'both levels reached');
 /* stadium-shape: the FULL mid ring and the aisle ring: every side and every corner (its t = .5) reached at both levels */
 const hit2=(x,z,h)=>[...all.seen.values()].some(v=>Math.abs(v.h-B-h)<.05&&Math.hypot(v.x-x,v.z-z)<1.2);
 for(const q of L.s2Corners()){const C=L.cornerDeltas();for(const [u,h,lv] of [[(C.lowerBack+C.outerStart)/2,P.concourse.top,'mid'],[C.upperFront+1.5,L.upperRowTop(0),'aisle']]){const [dE,dN]=L.cornerDU(q,u),p=L.cornerXZ(q,.5,dE,dN);assert.ok(hit2(p.x,p.z,h),'corner '+q.id+' '+lv+' reached');}}
 for(const s of P.sides){const D=L.sideDepths(s),m=L.s2World(s,(D.lowerBack+D.outerStart)/2,0,0);assert.ok(hit2(m.x,m.z,P.concourse.top),s.id+' mid reached (the ring)');}
 for(const s of L.deckSides()){const F=L.deckFrame(s);assert.ok([...all.seen.values()].some(v=>Math.abs(v.h-B-F.aisleH)<.05&&Math.hypot(v.x-at(s,F.aisleBack-1,0).x,v.z-at(s,F.aisleBack-1,0).z)<1),s.id+' aisle reached');}
 const plugAt=(s,d0,d1,a0,a1)=>{const b=L.worldBox(s,d0,d1,a0,a1,0,1);return {x:b.x,z:b.z,w:b.w,d:b.d,floor:-50,top:500};};
 const stairs=L.deckSides().map(s=>{const S=L.deckFrame(s).stair;return plugAt(s,S.d0-1,S.d1,S.a0,S.t0+1);});
 /* stadium-stands: the lower deck's radial aisles are a second way up (pitch side -> rows -> mid concourse): plug their feet too */
 const feet=P.sides.flatMap(s=>L.standAisles(s).lower.map(([a0,a1])=>plugAt(s,s.inner-1.2,s.inner+.6,a0-.3,a1+.3)));
 const none=flood([],[...stairs,...feet]);assert.equal(none.levels.mid+none.levels.aisle+none.levels.other,0,'with the two ground stairs and the lower aisles\' feet plugged nothing above is reached: '+JSON.stringify(none.levels));
 const voms=L.deckSides().flatMap(s=>{const F=L.deckFrame(s);return F.voms.map(v=>plugAt(s,v.d0-.3,v.d1+.3,Math.min(v.af,v.af+v.dir*1.2),Math.max(v.af,v.af+v.dir*1.2)));});
 const noV=flood([],voms);assert.ok(noV.levels.mid>8000&&noV.levels.aisle===0,'vomitories plugged: mid yes, aisle no '+JSON.stringify(noV.levels));});
// stadium-shape2 (owner Dec 11: "we also need to be able to land on top of the stadium"): THE RIM WALK. From the Main Entrance on foot it
// is reached only by the two rim stairs (E / W, from the upper aisle); its ring is continuous (every side + every corner, both ends of
// each long side, reached at the rim height); 0 falls (the flood above counts them for every level); with the rim stairs plugged no
// rim cell is reached on foot (= only by air or by the stair below)
ok('rim: the ring is reached all the way round on foot via the E / W rim stairs (sides, both ends, every corner); with the rim stairs plugged it is not reached at all',()=>{
 const top=P.outer.top,all=flood(),rim=[...all.seen.values()].filter(v=>Math.abs(v.h-B-top)<.05),hit=(x,z)=>rim.some(v=>Math.hypot(v.x-x,v.z-z)<1.2);
 console.log('     rim cells '+rim.length+'; falls '+all.falls.length);assert.equal(all.falls.length,0,'walk-off edges');assert.ok(rim.length>3000,'rim reached: '+rim.length);
 for(const s of P.sides){const D=L.sideDepths(s),d=(D.outerStart+s.wall)/2+3;for(const a of [-s.span+3,0,s.span-3]){if(s.id==='south'&&Math.abs(a)<13)continue;const m=at(s,d,a);assert.ok(hit(m.x,m.z),s.id+' rim reached at a '+a);}}
 for(const q of L.s2Corners()){const C=L.cornerDeltas(),u=(C.outerStart+L.cornerWallU(q))/2;for(const t of [.1,.5,.9]){const [dE,dN]=L.cornerDU(q,u),p=L.cornerXZ(q,t,dE,dN);assert.ok(hit(p.x,p.z),'corner '+q.id+' rim reached at t '+t);}}
 const plugs=L.deckSides().filter(s=>L.deckFrame(s).stairs).map(s=>{const R=L.rimStair(s),F=L.deckFrame(s),b=L.worldBox(s,F.aisleBack-.5,F.aisleBack+2,R.a0,R.a1,0,1);return {x:b.x,z:b.z,w:b.w,d:b.d,floor:-50,top:500};});
 /* stadium-stands (owner: "make sure to have access to the top of the stadium. add stairs"): the 16 upper aisles are the other ways up: plug their lead steps too */
 {const e=L.sideById('east'),ab=L.sideDepths(e).upperFront+P.decks.aisle.depth-e.inner;for(const s of P.sides)for(const [a0,a1] of L.standAisles(s).upper){const b=L.worldBox(s,s.inner+ab-1.6,s.inner+ab+.5,a0-.3,a1+.3,0,1);plugs.push({x:b.x,z:b.z,w:b.w,d:b.d,floor:-50,top:500});}
  for(const q of L.s2Corners())for(const off of [-1,-.5,0,.5,1]){const [dE,dN]=L.cornerDU(q,ab-.5),p=L.cornerXZ(q,L.cornerCutT(q,dE,dN,off),dE,dN);plugs.push({x:p.x,z:p.z,w:1.4,d:1.4,floor:-50,top:500});}}
 const none=flood([],plugs),nr=[...none.seen.values()].filter(v=>v.h-B>L.upperRowTop(0)+1).length;assert.equal(nr,0,'with the rim stairs and the upper aisles plugged nothing over the aisle is reached on foot: '+nr);});
ok('decks: no walk pockets between the rails of one level or between the treads / landings and the bowl\'s colliders (0.2 .. 0.64 m)',()=>{
 const D=L.s2Decks(),bad=[];const gap=(a,b)=>Math.hypot(Math.max(0,Math.abs(a.x-b.x)-(a.w+b.w)/2),Math.max(0,Math.abs(a.z-b.z)-(a.d+b.d)/2));
 const sameBand=(a,b)=>a.floor<b.top&&b.floor<a.top;/* stadium-shape4: rails that touch (in a chain, same band) are one wall: a gap between two of them is closed by the chain */const par=D.rails.map((_,i)=>i),fd=i=>par[i]===i?i:(par[i]=fd(par[i]));for(let i=0;i<D.rails.length;i++)for(let j=i+1;j<D.rails.length;j++)if(sameBand(D.rails[i],D.rails[j])&&gap(D.rails[i],D.rails[j])<1e-6)par[fd(i)]=fd(j);
 for(let i=0;i<D.rails.length;i++)for(let j=i+1;j<D.rails.length;j++){const a=D.rails[i],b=D.rails[j],g=gap(a,b);if(a.id===b.id&&a.id.startsWith('corner-'))continue;/* stadium-shape: one raster line (its strips: continuous by construction, the flood above proves no walk-off) */if(sameBand(a,b)&&g>.2&&g<.64&&fd(i)!==fd(j))bad.push([a.id,b.id,g]);}
 for(const t of D.surfaces)for(const c of own){const g=gap(t,c);if(g>.2&&g<.64)bad.push([t.id,'collider',g]);}
 assert.equal(bad.length,0,JSON.stringify(bad.slice(0,4)));});
ok('decks: the follow camera (portrait 16/23/33, desktop 18/23/30) is never inside a drawn piece along the routes (the side\'s tall mesh drops out as mount.ts does); occlusion reported',()=>{
 const {parts}=PT.s2Parts(),Dr=load(path.join(base,'lib/town/stadium2/dress.ts')).s2Dress();const boxes=[...parts,...Dr.parts].filter(q=>q.kind==='box');
 const hit=(ax,ay,az,bx,by,bz,b)=>{let t0=0,t1=1;const lo=[b.x-b.w/2,b.y0,b.z-b.d/2],hi=[b.x+b.w/2,b.y1,b.z+b.d/2],A=[ax,ay,az],Dv=[bx-ax,by-ay,bz-az];
  for(let k=0;k<3;k++){if(Math.abs(Dv[k])<1e-9){if(A[k]<lo[k]||A[k]>hi[k])return false;continue;}let u=(lo[k]-A[k])/Dv[k],w=(hi[k]-A[k])/Dv[k];if(u>w)[u,w]=[w,u];t0=Math.max(t0,u);t1=Math.min(t1,w);if(t0>t1)return false;}return true;};
 const tall=P.sides.map(s=>({id:s.id,b:L.sideTallBox(s)}));let samples=0,occluded=0;const inside=[];
 /* stadium-fix10: the follow camera is the camera only in zone OUT; inside the bowl's covered zones (stand / ring / passage / stair)
    interiorView.ts places its own camera (proven never inside a drawn piece by tests/stadium2-solid.cjs), so those samples are not the follow camera's */
 const IVw=load(path.join(base,'lib/town/stadium2/interiorView.ts'));let interior=0;
 for(const r of routes)for(let i=0;i<r.trace.length;i+=6){const p=r.trace[i];if(IVw.classify(p.x,p.z,p.h)>>4!==IVw.VIEW.OUT){interior++;continue;}for(const [ox,oy,oz] of [[16,23,33],[18,23,30]]){samples++;const cx=p.x+ox,cy=p.h+oy,cz=p.z+oz;
  const off=new Set(tall.filter(({b})=>(cy>b.y1&&p.h<b.y0&&Math.abs(p.x-b.x)<b.w/2&&Math.abs(p.z-b.z)<b.d/2)||hit(p.x,p.h+.7,p.z,cx,cy,cz,b)||hit(p.x,p.h+1.55,p.z,cx,cy,cz,b)).map(t=>t.id));
  const drawn=boxes.filter(q=>!off.has(q.group));
  for(const q of drawn){const b=q.box;if(cx>b.x-b.w/2+.05&&cx<b.x+b.w/2-.05&&cz>b.z-b.d/2+.05&&cz<b.z+b.d/2-.05&&cy>b.y0+.05&&cy<b.y1-.05)inside.push({side:r.side,p:[p.x.toFixed(1),(p.h-B).toFixed(1),p.z.toFixed(1)],box:q.group});}
  if(drawn.some(q=>hit(p.x,p.h+.7,p.z,cx,cy,cz,q.box))&&drawn.some(q=>hit(p.x,p.h+1.55,p.z,cx,cy,cz,q.box)))occluded++;}}
 console.log('     camera samples '+samples+' (+'+interior+' route points under the interior camera),'+' inside a drawn piece '+inside.length+', player hidden (hips + head) '+occluded+' ('+Math.round(100*occluded/samples)+' %: the island draws the hidden player\'s outline)');
 assert.ok(samples+interior>200,"route points checked");assert.equal(inside.length,0,JSON.stringify(inside.slice(0,4)));
 /* stadium-fix6: the "you are hidden" arrow reads the walk's wall boxes (world.walls carries these rails). On the two flat deck floors
  * (mid concourse 7.5, aisle 11.2) the stand above is dropped out, so a rail box between camera and player is a WRONG arrow: the back
  * / end wall bands stop WALL_OCC over their floor (they reached the 22.6 m outer top before). A rail-hidden sample that the drawn
  * pieces also hide is a right arrow (stair shaft wall, vomitory side walls) and is not counted. */
 const rails=L.s2Decks().rails,by={};let flat=0,railHid=0,trueHid=0,wallHid=0;const KNOWN=/-(stair-side|vom\d-side)$/;const rb=r=>({x:r.x,z:r.z,w:r.w,d:r.d,y0:r.floor-.2,y1:r.top});
 for(const r of routes)for(let i=0;i<r.trace.length;i+=6){const p=r.trace[i],y=p.h-B;if(Math.abs(y-7.5)>.05&&Math.abs(y-L.upperRowTop(0))>.05)continue;/* stadium-open: the aisle's floor from the layout (14.7, was 11.2) */
  {const k=IVw.classify(p.x,p.z,y)>>4;if(k===IVw.VIEW.RING||k===IVw.VIEW.STAIR)continue;}/* stadium-open: on the mid concourse (corridor camera) and the vomitories (stair camera) the follow camera never applies: their arrows are checked with the real cameras in stadium2-interior (wrongArrow) */
  for(const [ox,oy,oz] of [[16,23,33],[18,23,30]]){flat++;const cx=p.x+ox,cy=p.h+oy,cz=p.z+oz;
   const hh=rails.filter(q=>hit(p.x,p.h+.7,p.z,cx,cy,cz,rb(q))),hd=rails.filter(q=>hit(p.x,p.h+1.55,p.z,cx,cy,cz,rb(q)));if(hh.length&&hd.length){const off=new Set(tall.filter(({b})=>(cy>b.y1&&p.h<b.y0&&Math.abs(p.x-b.x)<b.w/2&&Math.abs(p.z-b.z)<b.d/2)||hit(p.x,p.h+.7,p.z,cx,cy,cz,b)||hit(p.x,p.h+1.55,p.z,cx,cy,cz,b)).map(t=>t.id)),drawn=boxes.filter(q=>!off.has(q.group));
    if(drawn.some(q=>hit(p.x,p.h+.7,p.z,cx,cy,cz,q.box))&&drawn.some(q=>hit(p.x,p.h+1.55,p.z,cx,cy,cz,q.box))){trueHid++;continue;}/* really behind a drawn piece: the arrow is right */railHid++;if(!(hh.every(q=>KNOWN.test(q.id))||hd.every(q=>KNOWN.test(q.id)))){wallHid++;if(process.env.S2W_DEBUG)console.log('DBG',r.side,(p.x).toFixed(1),(p.z).toFixed(1),y.toFixed(1),ox,JSON.stringify(hh.map(q=>[q.id,+q.x.toFixed(1),+q.z.toFixed(1),+q.w.toFixed(1),+q.d.toFixed(1),+q.floor.toFixed(1),+q.top.toFixed(1)])));}for(const q of [...hh,...hd])by[q.id.replace(/^\w+-/,'')+' @'+y.toFixed(1)]=(by[q.id.replace(/^\w+-/,'')+' @'+y.toFixed(1)]||0)+1;}}}
 console.log('     deck floors: '+flat+' camera samples, rail boxes hide a VISIBLE player (wrong arrow) on '+railHid+', a really hidden one on '+trueHid+' (wall bands top = floor + '+L.WALL_OCC+' m)');
 assert.ok(flat>50);console.log('     wrong arrows by rail: '+JSON.stringify(by)+'; from the back / end wall bands: '+wallHid);
 assert.ok(wallHid<=flat*.01,'wrong hidden arrow from the deck back / end wall bands: '+wallHid+' / '+flat+' '+JSON.stringify(by));
 /* KNOWN (fix6, needs the next bake + build: the rails ride in the switch-on bake's gameplay data): the stair shaft's side wall (top =
  * the outer block's 22.6 m) at the landing, and the vomitory side walls (one band up to aisle + 1.1 m over their whole length, also
  * over the low foot end on the mid concourse). Fix: stair-side top = floor + WALL_OCC; vomitory sides in tread segments, top = that
  * segment's highest tread + rail height. Pinned so it cannot grow; lower the pin to 2 % when fixed. */
 assert.ok(railHid<=125,'wrong hidden arrow on the deck floors grew: '+railHid+' / '+flat+' '+JSON.stringify(by));});
ok('decks: own counted budget: triangles <= decks.budget.tris, +0 draws (they join the bowl\'s inner mesh)',()=>{const n=PT.s2DeckParts().reduce((t,p)=>t+PT.partTris(p),0);/* stadium-corners: the stair bodies are faces (mesh), not boxes */console.log('     deck pieces '+PT.s2DeckParts().length+' -> '+n+' triangles (cap '+K.budget.tris+')');
 assert.ok(n<=K.budget.tris);assert.ok(PT.s2DeckParts().every(q=>q.group==='inner'));assert.equal(K.budget.draws,0);});
console.log('stadium2-walk: '+n+' ok');
