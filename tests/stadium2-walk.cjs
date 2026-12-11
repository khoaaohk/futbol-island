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
const obs=JSON.parse(require('child_process').execFileSync(process.execPath,['-e',"require(process.argv[1]).loadIslandWorld(process.argv[2],{search:'?look=comic&lag_stadium2=1'}).then(e=>process.stdout.write(JSON.stringify(e.obstacles.filter(o=>o.x>-440&&o.x<-110&&o.z>-200&&o.z<90).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,...(o.pocket?{pocket:true}:{})})))))",path.join(base,'scripts/island-world-load.cjs'),base],{maxBuffer:64<<20,encoding:'utf8'}));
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
ok('the whole inside: the ground concourse ring under the stands and through the four open corners, never stuck',()=>{
 const e=sideOf('east'),no=sideOf('north'),De=L.sideDepths(e),Dn=L.sideDepths(no),x=(De.lowerBack+De.outerStart)/2,z=(Dn.lowerBack+Dn.outerStart)/2,c=P.centre;
 loop([[c.x+x,c.z-z],[c.x+x,c.z+z],[c.x-x,c.z+z],[c.x-x,c.z-z]],'inside ring');});
ok('closed perimeter: from outside the pitch is reached through ANY one gate alone, and NOT at all with every gate plugged; every gate reached from the forecourt',()=>{
 const f=L.s2Footprint(),m=12,step=.5,x0=f.minX-m,z0=f.minZ-m,nx=Math.ceil((f.maxX-f.minX+2*m)/step),nz=Math.ceil((f.maxZ-f.minZ+2*m)/step);
 const plugs=L.s2Gates().map(g=>{const s=sideOf(g.side),b=L.worldBox(s,s.wall-6,s.wall+2,g.a-g.width/2-1,g.a+g.width/2+1,0,1);return {id:g.id,o:{x:b.x,z:b.z,w:b.w,d:b.d}};});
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
console.log('stadium2-walk: '+n+' ok');
