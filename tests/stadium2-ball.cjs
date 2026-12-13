// stadium-ball (Dec 12 2026; owner: "while standing on top of the stadium and in the stands, i'm unable to kick the ball"). The player's
// ball at the new bowl (stadium2/ballSurface.ts, handed to Town through S2RT.ball) on the game's own ball (walkBall.ts) + walker
// (rooftopTravel.ts with the stands installed) against the JOINED world's walk data (as stadium2-walk.cjs), with an environment that
// mirrors Town's (floor = the walker's surface from -Infinity, blocked = plain colliders unless the hook's flag + the banded walk rails):
//  1. every walkable surface: the ball's floor at the walker's height == the walker's surface (rest height), and a ball dropped there
//     comes to rest on it (the rim, rows + aisles of both decks, corners, cross aisle, skybox terrace, mid concourse, ground ring,
//     passages, the stairs, pitch side, the pitch, the forecourt)
//  2. kicks: rooftop inner edge -> the pitch (ends on a row / pitch side / pitch; never inside structure, never under the terrace);
//     top row down the terraces; the skybox; along the mid concourse (stays in the corridor, under the soffit); off the rim's outer edge
//     (lands outside on the ground); and the bug as it was (no hook: the rim kick ends inside the structure)
//  3. the live-match rule = the old stadium's: no pitch barrier (a ball rolls from the pitch side onto the pitch)
//  4. away from the bowl the hook leaves Town's environment untouched; the floor query's cost (us / query)
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();
let LAND=null;
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
LAND=load(path.join(base,'lib/town/stadium2Land.ts'));
const L=load(path.join(base,'lib/town/stadium2/layout.ts')),S=load(path.join(base,'lib/town/simulation.ts')),RT=load(path.join(base,'lib/town/rooftopTravel.ts'));
const SW=load(path.join(base,'lib/town/stadium2/standsWalk.ts')),BS=load(path.join(base,'lib/town/stadium2/ballSurface.ts')),WB=load(path.join(base,'lib/town/walkBall.ts')),SK=load(path.join(base,'lib/town/stadium2/skybox.ts'));
const LOADER="require(process.argv[1]).loadIslandWorld(process.argv[2],{search:'?look=comic&lag_stadium2=1'}).then(e=>{const W=e.world,inA=o=>o.x>-440&&o.x<-110&&o.z>-200&&o.z<90;"+
 "const pick=(a,k)=>a.filter(inA).map(o=>{const r={x:o.x,z:o.z,w:o.w,d:o.d};for(const q of k)if(o[q]!==undefined)r[q]=o[q];return r;});"+
 "process.stdout.write(JSON.stringify({obs:pick(e.obstacles,['pocket','stepAccess']),buildings:pick(W.buildings,['height']),walkSurfaces:pick(W.walkSurfaces,['height','stepAccess']),props:pick(W.roofObstacles,['floor','top']),canopies:pick(W.canopies,['height','steep'])}));})";
const WORLD=process.env.S2B_LOAD?JSON.parse(fs.readFileSync(process.env.S2B_LOAD,'utf8')):JSON.parse(require('child_process').execFileSync(process.execPath,['-e',LOADER,path.join(base,'scripts/island-world-load.cjs'),base],{maxBuffer:64<<20,encoding:'utf8'}));
if(process.env.S2B_DUMP)fs.writeFileSync(process.env.S2B_DUMP,JSON.stringify(WORLD));/* dev: S2B_DUMP / S2B_LOAD skip the world build */
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok  ',name);};
const P=L.s2Params(),B=P.baseY,R=BS.S2_BALL_R,C=P.centre,sideOf=id=>P.sides.find(s=>s.id===id),east=sideOf('east'),D=L.sideDepths(east),F=L.deckFrame(east);
LAND.S2RT.walk=SW.S2_STANDS_WALK;load(path.join(base,'lib/town/stadium2/flight.ts')).installStadium2Flight();/* mount.ts: flight (+ the ball) and the stands */
const travel=RT.createRooftopTravel([...WORLD.buildings,...WORLD.walkSurfaces],WORLD.obs,{x:C.x,z:C.z},WORLD.props,()=>0,[],WORLD.canopies);
const surface=travel.surface;
assert.equal(R,WB.ISLAND_SHOT.radius,'S2_BALL_R = the island ball radius');
assert.equal(typeof LAND.S2RT.ball,'function','the hook is installed in the slot Town reads');
/* Town's ball environment (components/Town.tsx walkBall.update): floor, blocked (plain colliders unless the hook's flag; the banded walk
   rails), the buildings the ball is over never block */
const fp=o=>o.x+':'+o.z+':'+o.w+':'+o.d,bh=new Map(WORLD.buildings.map(b=>[fp(b),b.height]));
const obsGrid=load(path.join(base,'lib/town/obstacleGrid.ts')).createObstacleGrid(WORLD.obs),propGrid=load(path.join(base,'lib/town/obstacleGrid.ts')).createObstacleGrid(WORLD.props),near=(x,z)=>obsGrid.query(x,z,.19);
const flag={g:0};let BALL=null;
function townEnv(){return {floor:(x,z)=>surface(x,z,-Infinity,BALL.state.y),
 blocked:(x,z,y)=>!flag.g&&S.blocked(x,z,near(x,z).filter(o=>!((bh.get(fp(o))??Infinity)<=y+.05)),.19)||propGrid.query(x,z,.19).some(o=>y>o.floor&&y<o.top+.2&&Math.abs(x-o.x)<o.w/2+.19&&Math.abs(z-o.z)<o.d/2+.19),
 impact:()=>{BALL.impacts++;BALL.lastImpactY=BALL.state.y;},strike:()=>{},moving:false};}
/** Kick from p (world, feet y = the walker's surface there) towards yaw with charge; run until the ball is back / recalled. */
function kick(p,yaw,charge,{hook=true,secs=12,watch}={}){const b=WB.createWalkBall();BALL={state:b.state,impacts:0,lastImpactY:0};const pl={x:p.x,y:p.y,z:p.z,yaw};
 b.reset(pl);b.shoot(pl,yaw,charge);const track=[];let maxY=-Infinity,lastShot=null;
 for(let f=0;f<secs*60;f++){const env=townEnv();if(hook)LAND.S2RT.ball(env,b.state,surface,flag);b.update(1/60,pl,env);flag.g=0;
  const s=b.state;if(s.mode==='shot'){lastShot={x:s.x,y:s.y,z:s.z,vx:s.vx,vy:s.vy,vz:s.vz};maxY=Math.max(maxY,s.y);if(watch)watch(s);track.push([s.x,s.y,s.z]);}
  if(f>40&&s.mode!=='shot'&&s.mode!=='windup')break;}
 return {end:lastShot,track,maxY,impacts:BALL.impacts};}
const at=(s,d,a)=>L.s2World(s,d,a,0);
/** The walker's height standing at (x, z) on the level near `level` (world). */
const walkH=(x,z,level)=>surface(x,z,level);
/** Every walkable surface type: [label, x, z, level (world height the walker stands near)]. */
function samples(){const out=[],Pu=P.upper,Pl=P.lower,A=L.standAisles(east);
 const rimD=(D.upperBack+east.wall)/2;out.push(['rooftop ring (east)',...xz(at(east,rimD,10)),B+P.outer.top]);
 for(const i of [0,4,9,13])out.push(['lower row '+i,...xz(at(east,east.inner+(i+.5)*Pl.rowDepth,10)),B+L.lowerRowTop(i)]);
 const la=(A.lower[0][0]+A.lower[0][1])/2;for(const i of [2,8])for(const f of [.25,.75])out.push(['lower aisle row '+i+' '+(f<.5?'front':'back'),...xz(at(east,east.inner+(i+f)*Pl.rowDepth,la)),B+L.lowerRowTop(i)+(f>.5?P.stands.lower.half:0)]);
 for(const j of [3,8,15])out.push(['upper row '+j,...xz(at(east,D.upperFront+(j+.5)*Pu.rowDepth,j<8?30:10)),B+L.upperRowTop(j)]);/* row 3 clear of the skybox's span */
 const ua=(A.upper[0][0]+A.upper[0][1])/2;for(const j of [5,11])out.push(['upper aisle row '+j,...xz(at(east,D.upperFront+(j+.25)*Pu.rowDepth,ua)),B+L.upperRowTop(j)]);
 out.push(['upper cross aisle',...xz(at(east,D.upperFront+1,10)),B+F.aisleH]);
 out.push(['mid concourse',...xz(at(east,(D.lowerBack+D.outerStart)/2+1,10)),B+P.concourse.top]);
 out.push(['ground ring',...xz(at(east,(D.lowerBack+D.outerStart)/2+1,10)),B]);
 out.push(['pitch side',...xz(at(east,east.inner-2,10)),B]);out.push(['pitch',C.x+10,C.z+5,B]);
 const pas=P.sides.flatMap(s=>s.passages.map(p=>[s,p]))[0];if(pas){const [s,p]=pas,Ds=L.sideDepths(s);out.push(['passage ('+s.id+')',...xz(at(s,(Ds.lowerBack+s.wall)/2,p.a)),B]);}
 const sky=SK.s2SkyboxWalk().canopies[0];out.push(['skybox terrace',sky.x,sky.z,sky.height]);
 const K=L.s2Decks(),tread=K.surfaces.find(q=>/-tread-3$/.test(q.id)),landing=K.surfaces.find(q=>/-landing$/.test(q.id));if(tread)out.push(['ground stair tread 3',tread.x,tread.z,tread.height]);if(landing)out.push(['stair landing',landing.x,landing.z,landing.height]);
 const vom=K.canopies.find(c=>/-vom0-3$/.test(c.id));if(vom)out.push(['vomitory tread 3',vom.x,vom.z,vom.height]);
 for(const q of L.s2Corners().slice(0,2)){const ax=L.cornerAxis(q),ring=(u,t)=>{const [dE,dN]=L.cornerDU(q,u);return L.cornerXZ(q,t,dE,dN);};
  const lt=[.1,.2,.4,.6,.8,.9].find(t=>{const p=ring(4.5*Pl.rowDepth,t),h=SW.standAt(p.x,p.z,0);return h&&h.in&&h.kind==='row';}),lr=ring(4.5*Pl.rowDepth,lt);out.push(['corner '+q.id+' lower row 4 (t '+lt+')',lr.x,lr.z,B+L.lowerRowTop(4)]);
  const ur=ring(D.upperFront-east.inner+9.5*Pu.rowDepth,.3);out.push(['corner '+q.id+' upper row 9',ur.x,ur.z,B+L.upperRowTop(9)]);}
 const fc=LAND.S2_FORECOURT;out.push(['forecourt',(fc.minX+fc.maxX)/2,(fc.minZ+fc.maxZ)/2,B]);
 return out;}
function xz(p){return [p.x,p.z];}
const SAMPLES=samples();
ok('every walkable surface: the ball\'s floor at the walker\'s height = the walker\'s surface, and a ball dropped there rests on it',()=>{
 const bad=[];for(const [label,x,z,level] of SAMPLES){const w=walkH(x,z,level);if(Math.abs(w-level)>.45){bad.push(label+': sample is not on its level (walker '+w.toFixed(2)+' vs '+level.toFixed(2)+')');continue;}
  const fl=BS.s2BallFloorAt(x,z,w,surface);if(Math.abs(fl-w)>1e-6)bad.push(label+': ball floor '+fl.toFixed(3)+' != walk '+w.toFixed(3));
  /* dropped from 0.8 m over it (a tap that bounces in place) */const b=WB.createWalkBall();BALL={state:b.state,impacts:0};const pl={x,y:w,z,yaw:0};b.reset(pl);b.knock(0,2,0);
  for(let f=0;f<240&&b.state.mode==='shot';f++){const env=townEnv();LAND.S2RT.ball(env,b.state,surface,flag);b.update(1/60,{x:x+30,y:w,z,yaw:0},env);flag.g=0;}
  const s=b.state;if(Math.abs(s.y-(w+R))>.02&&s.mode==='shot')bad.push(label+': dropped ball at '+s.y.toFixed(3)+' (walk '+w.toFixed(3)+')');
  console.log('    '+label.padEnd(30)+' walk '+w.toFixed(2)+'  ball floor '+fl.toFixed(2));}
 assert.deepEqual(bad,[]);});
const rimInner=at(east,D.upperBack+8,0)/* night-n4: a = -10 is under the floodlight bank at a = -13 now (its box solid, struts + grid: the ball bounces off it) */,rimY=walkH(rimInner.x,rimInner.z,B+P.outer.top),west=-Math.PI/2,toPitch=Math.atan2(C.x-rimInner.x,C.z-rimInner.z);
const inside=(x,y,z)=>L.inS2Bowl(x,z,0)&&BS.s2BallSolid(x,z,y-R-.02,surface);
const checkTrack=(r,label)=>{for(const [x,y,z] of r.track){assert.ok(y>=B+R-.05||!L.inS2Bowl(x,z,0),label+': under the terrace at '+[x,y,z].map(v=>v.toFixed(1)));assert.ok(!inside(x,y,z),label+': inside structure at '+[x,y,z].map(v=>v.toFixed(2)));}};
const describe=(e)=>{const w=surface(e.x,e.z,e.y-R);const st=SW.standAt(e.x,e.z,Infinity);return (L.inS2Bowl(e.x,e.z,0)?(st&&st.in?st.layer+' '+st.kind+' '+st.row:'bowl floor'):'outside')+' y '+e.y.toFixed(2)+' (floor '+w.toFixed(2)+')';};
ok('the bug as it was: without the hook a kick on the rim ends inside the structure (or never leaves the feet)',()=>{
 const r=kick({x:rimInner.x,y:rimY,z:rimInner.z},Math.PI/2,0,{hook:false,secs:4});const e=r.end;
 console.log('    no hook: end '+e.x.toFixed(1)+','+e.y.toFixed(2)+','+e.z.toFixed(1)+' moved '+Math.hypot(e.x-rimInner.x,e.z-rimInner.z).toFixed(1)+' m');
 assert.ok(e.y<rimY-5||Math.hypot(e.x-rimInner.x,e.z-rimInner.z)<2,'the old path loses the ball');});
ok('on the rim: a tap along the rooftop rolls on it (stays at the rim height, travels)',()=>{const p=at(east,(D.upperBack+east.wall)/2,-25);const r=kick({x:p.x,y:rimY,z:p.z},0,0);checkTrack(r,'rim along');const e=r.end;
 console.log('    rim along: '+describe(e)+' moved '+Math.hypot(e.x-p.x,e.z-p.z).toFixed(1)+' m');
 assert.ok(Math.abs(e.y-(rimY+R))<.3,'stayed on the rim');assert.ok(Math.hypot(e.x-p.x,e.z-p.z)>8,'travelled');});
ok('rooftop inner edge -> the pitch (charged, lofted): ends on a row / pitch side / pitch, never inside structure or under the terrace',()=>{
 let inBowl=0;for(const c of [.15,.25,.35]){const r=kick({x:rimInner.x,y:rimY,z:rimInner.z},toPitch,c);checkTrack(r,'rim->pitch '+c);const e=r.end;console.log('    rim->pitch charge '+c+': '+describe(e)+', '+r.impacts+' bounces');
  assert.ok(e.y-R>=surface(e.x,e.z,e.y-R)-.05,'ends on or over the floor under it (a 9 s charged flight may end mid-bounce)');if(L.inS2Bowl(e.x,e.z,0)&&e.y<B+8)inBowl++;}
 assert.ok(inBowl>=2,'the lofted kicks come down in the bowl (rows / pitch side / pitch)');});
ok('a tap toward the pitch from the rim stops at the inner parapet (stays on the rim)',()=>{const r=kick({x:rimInner.x,y:rimY,z:rimInner.z},toPitch,0);checkTrack(r,'rim tap');assert.ok(r.end.y>rimY-.5,'kept on the rim by the parapet');});
ok('from a top upper row down the terraces: bounces down row by row, ends low (lower rows / pitch side / pitch)',()=>{
 const p=at(east,D.upperFront+14.5*P.upper.rowDepth,10),y=walkH(p.x,p.z,B+L.upperRowTop(14));const r=kick({x:p.x,y,z:p.z},west,.25);checkTrack(r,'terraces');
 console.log('    top row -> down: '+describe(r.end)+', '+r.impacts+' bounces');assert.ok(r.end.y<y-3,'went down the rake');assert.ok(r.impacts>=2,'bounced on the rows');});
ok('a lower row: a tap down toward the pitch ends on the pitch side / pitch',()=>{const p=at(east,east.inner+9.5*P.lower.rowDepth,10),y=walkH(p.x,p.z,B+L.lowerRowTop(9));const r=kick({x:p.x,y,z:p.z},west,0);checkTrack(r,'lower');
 console.log('    lower row 9 -> pitch: '+describe(r.end));assert.ok(r.end.y<B+1,'down on the pitch side / pitch');});
ok('the skybox terrace: a kick toward the pitch never ends inside structure',()=>{const sky=SK.s2SkyboxWalk().canopies[0],y=walkH(sky.x,sky.z,sky.height),s=SK.skyFrame().s,yaw=Math.atan2(C.x-sky.x,C.z-sky.z);
 for(const c of [0,.4]){const r=kick({x:sky.x,y,z:sky.z},yaw,c);checkTrack(r,'skybox '+c);console.log('    skybox charge '+c+': '+describe(r.end));}});
ok('along the mid concourse with lift: stays in the corridor under the soffit, bounces off it',()=>{
 const p=at(east,(D.lowerBack+D.outerStart)/2+1,-10),y=walkH(p.x,p.z,B+P.concourse.top),yaw=Math.atan2(0,1)*Math.sign(1);let maxY=-Infinity,soffitHits=0,outOf=0;
 const r=kick({x:p.x,y,z:p.z},0,.5,{watch:s=>{maxY=Math.max(maxY,s.y);const dd=s.x-C.x;if(Math.abs(s.z-C.z)<east.span-1&&(dd<D.lowerBack-.5||dd>D.outerStart+.5))outOf++;}});checkTrack(r,'mid');
 console.log('    mid concourse: max y '+maxY.toFixed(2)+' (soffit '+(B+P.upper.soffit).toFixed(2)+'), end '+describe(r.end)+', '+r.impacts+' bounces');
 assert.ok(maxY<=B+P.upper.soffit+.05,'never above the soffit');assert.equal(outOf,0,'never out of the corridor along the straight side');});
ok('off the rooftop\'s outer edge (charged, lofted outward): lands outside on the ground',()=>{const p=at(east,east.wall-6,-20),y=walkH(p.x,p.z,B+P.outer.top);
 const r=kick({x:p.x,y,z:p.z},Math.PI/2,.3);checkTrack(r,'outer');const e=r.end;console.log('    off the outer edge: '+describe(e)+' at x '+e.x.toFixed(1));
 assert.ok(!L.inS2Bowl(e.x,e.z,0),'outside the bowl');assert.ok(e.y<B+2,'down on the ground');});
ok('the live-match rule = the old stadium\'s (its kept pitch-side boards; no other barrier): a rolled ball stops at the boards, a lofted one clears them onto the pitch',()=>{const p=at(east,east.inner-1.5,10);
 const t=kick({x:p.x,y:B,z:p.z},west,0);checkTrack(t,'pitch tap');const l=kick({x:p.x+1,y:B,z:p.z},west,.3);checkTrack(l,'pitch lofted');
 console.log('    pitch side: rolled '+(p.x-t.end.x).toFixed(1)+' m (boards), lofted '+(p.x-l.end.x).toFixed(1)+' m onto the pitch');
 assert.ok(p.x-t.end.x<6,'the boards stop a rolled ball');assert.ok(l.end.x<p.x-8,'a lofted ball lands on the pitch');});
ok('away from the bowl, or with the ball at the feet, the hook leaves Town\'s environment untouched (nothing runs)',()=>{const e=townEnv(),f0=e.floor,b0=e.blocked;LAND.S2RT.ball(e,{x:-130,y:4.4,z:-53},surface,flag);
 assert.equal(e.floor,f0);assert.equal(e.blocked,b0);assert.equal(e.bound,undefined);
 const e2=townEnv(),g0=e2.floor;LAND.S2RT.ball(e2,{x:C.x+50,y:B+20,z:C.z,mode:'attached'},surface,flag);assert.equal(e2.floor,g0,'at the feet (dribbling) the walker\'s own height serves');
 const e3=townEnv(),h0=e3.floor;LAND.S2RT.ball(e3,{x:C.x+50,y:B+20,z:C.z,vx:0,vz:0,mode:'shot'},surface,flag);assert.notEqual(e3.floor,h0,'a free ball at the bowl: the hook stands in');assert.equal(typeof e3.bound,'function');});
ok('cost: the ball floor query (us / query) on a row / the rim vs the island floor on plain ground',()=>{const t=(fn,N=20000)=>{for(let i=0;i<500;i++)fn(i);const t0=performance.now();for(let i=0;i<N;i++)fn(i);return (performance.now()-t0)*1000/N;};
 const row=at(east,east.inner+5.5,10),rim=at(east,D.upperBack+3,10),ground=at(east,east.wall+10,10);
 const uRow=t(i=>BS.s2BallFloorAt(row.x+(i%7)*.01,row.z,B+L.lowerRowTop(5),surface)),uRim=t(i=>BS.s2BallFloorAt(rim.x+(i%7)*.01,rim.z,rimY,surface)),uUp=t(i=>BS.s2BallFloorAt(row.x+12+(i%7)*.01,row.z,B+20,surface));
 const uGround=t(i=>surface(ground.x+(i%7)*.01,ground.z,-Infinity,4.4)),uStep=t(i=>BS.s2BallStep(rim.x+(i%7)*.01,rim.z,rimY+R,rim.x,rim.z,surface));
 console.log('    floor query: lower row '+uRow.toFixed(2)+' us, rim '+uRim.toFixed(2)+' us, upper rows '+uUp.toFixed(2)+' us; island floor on ground '+uGround.toFixed(2)+' us; the step test (wall) '+uStep.toFixed(2)+' us');
 assert.ok(uRow<60&&uRim<60&&uStep<150,'cheap');});
console.log(n+' checks passed');
