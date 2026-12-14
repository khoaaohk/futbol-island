// ROUND4-Q10 (Dec 13 2026, owner: "connect it to the rest of the island roads", "remove the buses and just connect the roads",
// "make sure the roads are connected cleanly and not jagged and off centered", "make sure to add street lights that work").
// The shuttle road as an island street joined to the town (lib/town/stadium2/roadLink.ts, built by roadLinkBuild.ts via shuttleBuild.ts),
// the bus service off (shuttleLine.ts S2_SHUTTLE_ON). Builds the switch-on comic island in Node once and checks:
//  1. CENTRED: each link carries the town street it joins (centre line = the road list's own centre, <= 2 cm; axis-aligned like the town
//     grid, 0 deg; lanes equal both sides and equal to the town's at the seam; the mouth symmetric about the centre line);
//  2. NOT JAGGED: corner arcs are true arcs (chord error <= 2 cm, tangent to both straights at their ENDS; the per-joint kink is what FILLET_N gives: 16 per 90 deg = 5.63 deg, 2.81 deg at each end), the shuttle road's centre line is C1 over its
//     whole drawn length, the links' centre lines are straight, dashes keep the town's 2 m / 6 m rhythm and phase (no cut dash);
//  3. no overlap and no gap > 2 cm between the new asphalt pieces and the road (point sampling over both joins); the dropped kerbs' feet
//     within 8 mm under 15 mm over the town's real carriageway; every paint mark inside the asphalt (T3); paths that meet the new asphalt
//     end on a pavement (T4); nothing standing in either mouth or on the new asphalt / pavement (T5);
//  4. drivable town (-45,65) -> stub -> south link -> road -> north link -> (-45,-159) on both lanes; walkable town pavement -> link
//     pavement -> zebra -> park footpath;
//  5. STREET LAMPS: the town's lamp, constant spacing a stretch, none on asphalt / pavement / zebra / in a junction mouth, each with one pool
//     over the paint + one core and a lens; 6. BUSES OFF: no shuttle stop pieces / colliders / ride chunk / map stops.
// Run: node tests/stadium2-road-joins.cjs
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const ROOT=path.resolve(__dirname,'..');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const {loadIslandWorld}=require(path.join(ROOT,'scripts/island-world-load.cjs'));
(async()=>{
 const env=await loadIslandWorld(ROOT,{search:'?look=comic&lag_stadium2=1'});const {L,scene,world,obstacles}=env;
 const S=L('lib/town/stadium2/shuttleLine.ts'),R=L('lib/town/stadium2/roadLink.ts'),E=L('lib/town/elevation.ts'),D=L('lib/town/townDepth.ts');
 let st=null;scene.traverse(o=>{if(o.userData&&o.userData.shuttle&&o.userData.shuttle.triangles!=null&&!st)st=o.userData.shuttle;});
 const RL=R.RL,P=R.RL_PIECES,deg=r=>r*180/Math.PI;
 const inPoly=(poly,x,z)=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,zi]=poly[i],[xj,zj]=poly[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c;}return c;};
 const onRibbon=(x,z,v=RL.half)=>{const h=S.shuttleNearest(x,z,v+.5);return !!h&&h.d<=v&&h.s>=R.RL_S.n-.03&&h.s<=R.RL_S.s+.03;};/* the line's 2 m table vs the drawn cross-section at the cut: <= 3 cm */
 const asphaltPieces=P.filter(p=>p.layer==='asphalt'&&!p.y),pave=P.filter(p=>p.layer==='pave');
 const newAsphalt=(x,z)=>onRibbon(x,z)||asphaltPieces.some(p=>inPoly(p.poly,x,z));
 const townAsphalt=(x,z)=>[...world.roads.map(r=>({x:r.x,z:r.z,w:r.vertical?r.carriageway:r.w,d:r.vertical?r.d:r.carriageway})),...world.roadJunctions.map(j=>({x:j.x,z:j.z,w:8,d:8}))].some(r=>Math.abs(x-r.x)<=r.w/2&&Math.abs(z-r.z)<=r.d/2);
 const N=world.roads.find(r=>!r.vertical&&Math.abs(r.z-RL.north.z)<.5),A=world.roads.find(r=>r.vertical&&Math.abs(r.x-RL.south.stubX)<.5);
 const piece=id=>P.find(p=>p.id===id),bb=p=>{const xs=p.poly.map(q=>q[0]),zs=p.poly.map(q=>q[1]);return {x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)};};
 // ---- 1. centred ----
 ok('CENTRED north: the link carries the town street z '+(N&&N.z)+' (centre offset, half widths, pavements; axis-aligned)',()=>{assert.ok(N,'town street on z -159');const b=bb(piece('n-link'));
  const c=(b.z0+b.z1)/2;console.log(`     centre z ${c} vs town ${N.z} (offset ${(Math.abs(c-N.z)*100).toFixed(1)} cm); lanes ${(N.z-b.z0).toFixed(3)} / ${(b.z1-N.z).toFixed(3)} m vs town ${N.carriageway/2}; angle 0 deg (axis-aligned)`);
  assert.ok(Math.abs(c-N.z)<=.02);assert.ok(Math.abs((N.z-b.z0)-N.carriageway/2)<=.02&&Math.abs((b.z1-N.z)-N.carriageway/2)<=.02);
  const pn=bb(piece('n-pave-n')),ps=bb(piece('n-pave-s'));assert.ok(Math.abs(pn.z1-pn.z0-(N.d-N.carriageway)/2)<.01&&Math.abs(ps.z1-ps.z0-(N.d-N.carriageway)/2)<.01,'pavements = the town\'s');
  const j=world.roadJunctions.find(j=>Math.abs(j.x-A.x)<.5&&Math.abs(j.z-N.z)<.5);assert.ok(j,'the town junction');assert.ok(Math.abs(b.z0-(j.z-4))<.01&&Math.abs(b.z1-(j.z+4))<.01,'the mouth = the junction\'s kerb lines (symmetric)');});
 ok('CENTRED south: the stub carries the avenue x '+(A&&A.x)+' (centre, lanes, pavement; the T at (-45,65))',()=>{assert.ok(A);const b=bb(piece('s-stub')),c=(b.x0+b.x1)/2;
  console.log(`     stub centre x ${c} vs avenue ${A.x} (offset ${(Math.abs(c-A.x)*100).toFixed(1)} cm); lanes ${(A.x-b.x0).toFixed(3)} / ${(b.x1-A.x).toFixed(3)} vs ${A.carriageway/2}; avenue end z ${A.z+A.d/2}`);
  assert.ok(Math.abs(c-A.x)<=.02&&Math.abs((A.x-b.x0)-A.carriageway/2)<=.02&&Math.abs((b.x1-A.x)-A.carriageway/2)<=.02);
  const pe=bb(piece('s-pave-e'));assert.ok(Math.abs(pe.x1-pe.x0-(A.w-A.carriageway)/2)<.01&&Math.abs(pe.x0-(A.x+A.carriageway/2))<.01,'east pavement = the avenue\'s');
  const sl=bb(piece('s-link'));assert.ok(Math.abs(sl.z0-(65+6))<.01,'the link\'s north kerb is the town footprint\'s line z 71');});
 // ---- 2. not jagged ----
 ok('NOT JAGGED: corner arcs (chord error, kink at each tangent point, tangency to both kerbs)',()=>{for(const [k,f] of Object.entries(R.RL_FILLETS)){const n=f.arc.length-1,da=Math.abs(f.a1-f.a0)/n,sag=f.r*(1-Math.cos(da/2));
   const k1=deg(da/2);/* the chord leaves the tangent point at half the step angle */const dA=Math.hypot(f.A[0]-f.C[0],f.A[1]-f.C[1])-f.r,dB=Math.hypot(f.B[0]-f.C[0],f.B[1]-f.C[1])-f.r;
   console.log(`     ${k}: r ${f.r} m, ${n} segments over ${deg(Math.abs(f.a1-f.a0)).toFixed(1)} deg, chord error ${(sag*1000).toFixed(2)} mm, kink ${k1.toFixed(2)} deg, A/B on the circle ${(dA*1000).toFixed(1)} / ${(dB*1000).toFixed(1)} mm`);
   /* round5-tune: tangent continuity at the ENDS: the circle's tangent at A and B is parallel to the straight it meets (A: perpendicular to CA = the d1 kerb; B: the d2 kerb), checked against the true kerb directions from the vertex V */
   const tA=Math.abs(((f.A[0]-f.C[0])*(f.V[0]-f.A[0])+(f.A[1]-f.C[1])*(f.V[1]-f.A[1]))/(f.r*Math.hypot(f.V[0]-f.A[0],f.V[1]-f.A[1])||1)),tB=Math.abs(((f.B[0]-f.C[0])*(f.V[0]-f.B[0])+(f.B[1]-f.C[1])*(f.V[1]-f.B[1]))/(f.r*Math.hypot(f.V[0]-f.B[0],f.V[1]-f.B[1])||1));
   console.log(`       tangent at the ends: ${deg(Math.asin(Math.min(1,tA))).toFixed(2)} / ${deg(Math.asin(Math.min(1,tB))).toFixed(2)} deg off the straight; per-joint kink ${deg(da).toFixed(2)} deg (stated: <= 5.7)`);
   assert.ok(sag<=.02&&deg(da)<=5.7&&k1<=2.9&&Math.abs(dA)<=.02&&Math.abs(dB)<=.002&&deg(Math.asin(Math.min(1,tA)))<=1&&deg(Math.asin(Math.min(1,tB)))<=.1,k);}});
 ok('NOT JAGGED: the road\'s centre line is C1 over its drawn length (heading change <= 0.5 deg per 2 m, no step); the links straight',()=>{let worst=0;for(let s=R.RL_S.n;s+2<=R.RL_S.s;s+=1){const a=S.shuttleAt(s),b=S.shuttleAt(s+1),c=S.shuttleAt(s+2);
   const h1=Math.atan2(b.z-a.z,b.x-a.x),h2=Math.atan2(c.z-b.z,c.x-b.x);worst=Math.max(worst,Math.abs(deg(h2-h1)));assert.ok(Math.abs(Math.hypot(b.x-a.x,b.z-a.z)-1)<.02,'no step at s '+s);}
  console.log('     worst heading change '+worst.toFixed(3)+' deg a metre');assert.ok(worst<=.5);
  for(const rt of R.RL_ROUTE.filter(r=>r.pts.length===2)){const [a,b]=rt.pts;assert.ok(Math.abs(a[0]-b[0])<1e-6||Math.abs(a[1]-b[1])<1e-6,'a link is not axis-aligned');}});
 ok('NOT JAGGED: dashes keep the town\'s rhythm (2 m paint, phase on the 6 m grid, none cut) and width',()=>{const d=R.RL_MARKS.filter(m=>m.kind==='dash');assert.ok(d.length>=8,'dashes '+d.length);
  for(const m of d){const xs=m.quad.map(q=>q[0]),l=Math.max(...xs)-Math.min(...xs),c=(Math.max(...xs)+Math.min(...xs))/2;assert.ok(Math.abs(l-2)<1e-6&&Math.abs(c/6-Math.round(c/6))<1e-6,m.id+' at '+c);}});
 // ---- 3. seams: overlap / gap by sampling (5 cm) over both joins ----
 const seam=(x0,x1,z0,z1)=>{const over=[],gap=[];const cover=(x,z,strict)=>{const h=S.shuttleNearest(x,z,RL.half+.5),rib=strict?!!h&&h.d<=RL.half&&h.s>=R.RL_S.n+.03&&h.s<=R.RL_S.s-.03:onRibbon(x,z);return (rib?1:0)+asphaltPieces.filter(p=>inPoly(p.poly,x,z)).length;};
  for(let x=x0;x<=x1;x+=.05)for(let z=z0;z<=z1;z+=.05){const n=cover(x,z),n1=cover(x,z,true);if(n1>1&&!onRibbon(x,z,RL.half-.03))over.push([+x.toFixed(2),+z.toFixed(2)]);
   if(n===0&&[[.021,0],[-.021,0],[0,.021],[0,-.021]].every(([dx,dz])=>cover(x+dx,z+dz)>0)||(n===0&&cover(x-.021,z)>0&&cover(x+.021,z)>0)||(n===0&&cover(x,z-.021)>0&&cover(x,z+.021)>0))gap.push([+x.toFixed(2),+z.toFixed(2)]);}return {over,gap};};
 ok('SEAMS: no overlap, no gap > 2 cm: the road ribbon / corner / link / strip / mouth fillets (north and south)',()=>{const n=seam(-106,-46,-168,-150),s=seam(-106,-37,65,80);
  /* the ribbon's own last 3 cm round its end cross-section may touch the corner piece (same height: no stack) */
  console.log(`     north: ${n.over.length} overlap / ${n.gap.length} gap samples; south: ${s.over.length} / ${s.gap.length}`);
  assert.deepEqual([...n.over,...s.over].slice(0,6),[]);assert.deepEqual([...n.gap,...s.gap].slice(0,6),[]);});
 ok('DROPPED KERBS: each foot 15 mm (+-8 mm) over the town\'s real carriageway (townDepth camber, built world)',()=>{const out=[];
  const F=R.RL_FOOT;F.north.z.forEach((z,i)=>{const real=E.groundLift(F.north.x,z+(i===0?.05:i===F.north.z.length-1?-.05:0))+D.DRAWN.asphalt;/* 5 cm inside the carriageway's edge */out.push([`n z ${z}`,+(real*1000).toFixed(1),+(F.north.y[i]*1000).toFixed(1)]);});
  F.south.x.forEach((x,i)=>{const real=E.groundLift(x+(i===0?.05:i===F.south.x.length-1?-.05:0),F.south.z)+D.DRAWN.asphalt;out.push([`s x ${x}`,+(real*1000).toFixed(1),+(F.south.y[i]*1000).toFixed(1)]);});
  console.log('     [where, real mm, table mm] '+JSON.stringify(out));for(const [w,r,t] of out)assert.ok(Math.abs(r-t)<=8,w+' real '+r+' table '+t);});
 ok('T2 at the mouths (built world, ray-cast every 0.25 m over the overlays on the town: strip, fillets, stubs, dropped kerbs): the top face and the next face under it of another colour >= 10 mm apart',()=>{
  const T=env.T,ms=[];scene.traverse(o=>{if(o.isMesh&&o.geometry&&!o.isInstancedMesh&&!/ocean/.test(o.name))ms.push(o);});const ray=new T.Raycaster(),dn=new T.Vector3(0,-1,0),fr=new T.Vector3(),bad=[];let n=0,minGap=Infinity;
  const col=h=>{const c=h.object.geometry.getAttribute('color');return c?[c.getX(h.face.a),c.getY(h.face.a),c.getZ(h.face.a)].map(v=>v.toFixed(2)).join(','):'-';};
  const areas=P.filter(p=>p.town||p.y||p.id==='n-link'||p.id==='s-link').map(bb);
  for(const a of areas)for(let x=a.x0+.05;x<a.x1;x+=.25)for(let z=a.z0+.05;z<a.z1;z+=.25){if(!P.some(p=>(p.town||p.y||p.id==='n-link'||p.id==='s-link')&&inPoly(p.poly,x,z))||x<-60)continue;ray.set(fr.set(x,30,z),dn);
   const hs=ray.intersectObjects(ms,false).filter(h=>h.face&&h.face.normal.clone().transformDirection(h.object.matrixWorld).y>.8);if(hs.length<2)continue;n++;const c0=col(hs[0]);const nx=hs.slice(1).find(h=>col(h)!==c0&&!(h.object===hs[0].object&&hs[0].point.y-h.point.y<1e-4)/* round5-finish: the same surface's neighbouring face at a shared edge (a sloped piece shades each face) is not a stack */);if(!nx)continue;
   const gap=hs[0].point.y-nx.point.y;minGap=Math.min(minGap,gap);if(gap<.01)bad.push(`${(gap*1000).toFixed(1)} mm ${c0} over ${col(nx)} at (${x.toFixed(2)},${z.toFixed(2)})`);}
  {const g={};for(const b of bad){const m=b.match(/([\d.]+) mm (\S+) over (\S+) at \(([-\d.]+),([-\d.]+)\)/);const k=m[2]+'/'+m[3];const e=g[k]||(g[k]={n:0,x0:1e9,x1:-1e9,z0:1e9,z1:-1e9,mm:1e9});e.n++;e.x0=Math.min(e.x0,+m[4]);e.x1=Math.max(e.x1,+m[4]);e.z0=Math.min(e.z0,+m[5]);e.z1=Math.max(e.z1,+m[5]);e.mm=Math.min(e.mm,+m[1]);}for(const [k,e] of Object.entries(g))console.log('     '+k+' '+JSON.stringify(e));}
  console.log(`     ${n} stacks, the closest ${(minGap*1000).toFixed(1)} mm`);assert.deepEqual(bad.slice(0,6),[]);});
 ok('T3: every new mark lies inside the new asphalt (corners 1 cm in), on the town level only over the town\'s own pieces',()=>{const bad=[];for(const m of R.RL_MARKS){const cx=m.quad.reduce((s,q)=>s+q[0],0)/4,cz=m.quad.reduce((s,q)=>s+q[1],0)/4;
   for(const q of m.quad){const x=q[0]+(cx-q[0])*.02,z=q[1]+(cz-q[1])*.02;if(!newAsphalt(x,z))bad.push(m.id+' ('+x.toFixed(2)+','+z.toFixed(2)+')');}}assert.deepEqual(bad.slice(0,6),[]);});
 ok('T4: town paths that meet the new pieces end on a pavement, not in the asphalt; the park footpaths cross the links on a zebra',()=>{const bad=[];
  const covered=(x,z)=>newAsphalt(x,z)||pave.some(p=>inPoly(p.poly,x,z));
  const trail=a=>[[R.RL_FOOT_X.north,RL.north.z],[R.RL_FOOT_X.south,(RL.south.z0+RL.south.z1)/2]].some(([x,z])=>Math.abs(a.x-x)<R.RL_FOOT_X.half+1.5&&Math.abs(a.z-z)<12);/* the park footpath's own pieces: they CROSS on the zebra (checked below) */
  for(const a of world.surfaceAreas.filter(a=>a.kind==='path'&&a.w*a.d<400&&!trail(a))){const xs=[a.x-a.w/2+.05,a.x+a.w/2-.05],zs=[a.z-a.d/2+.05,a.z+a.d/2-.05];let any=false;for(const x of xs)for(const z of zs)if(covered(x,z))any=true;if(!any)continue;
   /* walk the path's long axis: where it leaves the new pieces, the last covered point must be a pavement */const along=a.w>=a.d,n=Math.ceil((along?a.w:a.d)/.25);let prev=null;
   for(let i=0;i<=n;i++){const x=along?a.x-a.w/2+(a.w*i/n):a.x,z=along?a.z:a.z-a.d/2+(a.d*i/n),c=newAsphalt(x,z)?'a':pave.some(p=>inPoly(p.poly,x,z))?'p':null;if(prev==='a'&&!c||c==='a'&&prev===null&&i>0)bad.push(`path (${a.x},${a.z}) ends in the asphalt at (${x.toFixed(2)},${z.toFixed(2)})`);prev=c;}}
  for(const [fx,id,z0,z1] of [[R.RL_FOOT_X.north,'n-zebra',-163,-155],[R.RL_FOOT_X.south,'s-zebra',71,77]]){const zb=R.RL_MARKS.filter(m=>m.id===id);assert.ok(zb.length>=4,id);const xs=zb.flatMap(m=>m.quad.map(q=>q[0]));assert.ok(Math.min(...xs)<=fx-1.5&&Math.max(...xs)>=fx+1.5,id+' spans the footpath');}
  assert.deepEqual(bad.slice(0,6),[]);});
 ok('T5: nothing standing in either mouth or on the new asphalt / pavement (colliders, all kinds but the buildings\' walls the south link runs along)',()=>{const bad=[];
  const mine=new Set((st&&st.boxes||[]).filter(b=>b.kind==='lamp').map(b=>b.x.toFixed(2)+','+b.z.toFixed(2)));
  /* round5-traffic "Paths and pavements": the street lamps stand ON the pavement line (owner: lamps "in line along a pavement", not on the
     grass), RL_LAMP_KERB in from the kerb; the pond walk's notice board (westPark, first-load: not moved) stands in the south outer corner's
     square, 1.15 m clear on its east side for the walk round the corner */
  const allowed=o=>mine.has(o.x.toFixed(2)+','+o.z.toFixed(2))||(Math.abs(o.x+106.6)<.01&&Math.abs(o.z-78)<.01);
  for(const o of obstacles){if(o.w>8&&o.d>8)continue;if(allowed(o))continue;/* a building: its wall faces the kerb (checked below) */for(const [dx,dz] of [[0,0],[-.45,-.45],[.45,-.45],[-.45,.45],[.45,.45]]){const x=o.x+dx*o.w,z=o.z+dz*o.d;
    if(newAsphalt(x,z)||pave.some(p=>inPoly(p.poly,x,z))||P.filter(p=>p.y).some(p=>inPoly(p.poly,x,z))){bad.push(`(${o.x.toFixed(2)},${o.z.toFixed(2)}) ${o.w.toFixed(2)}x${o.d.toFixed(2)}${mine.has(o.x.toFixed(2)+','+o.z.toFixed(2))?' lamp':''}`);break;}}}
  for(const o of obstacles.filter(o=>o.w>8&&o.d>8))for(let x=o.x-o.w/2+.05;x<o.x+o.w/2;x+=.5)for(let z=o.z-o.d/2+.05;z<o.z+o.d/2;z+=.5)if(newAsphalt(x,z)){bad.push('building ('+o.x+','+o.z+') over the asphalt at '+x.toFixed(1)+','+z.toFixed(1));break;}
  assert.deepEqual(bad.slice(0,8),[]);});
 // ---- 4. drivable + walkable ----
 ok('DRIVABLE: both lanes, town (-45,-159) -> north link -> road -> south link -> stub -> town (-45,65), every 0.5 m on asphalt (new or the town\'s)',()=>{const bad=[];
  for(const rt of R.RL_ROUTE)for(let i=0;i+1<rt.pts.length;i++){const [a,b]=[rt.pts[i],rt.pts[i+1]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l;
   for(const side of [-1,1])for(let t=0;t<=l;t+=.5){const x=a[0]+ux*t-uz*side*rt.lane,z=a[1]+uz*t+ux*side*rt.lane;if(!newAsphalt(x,z)&&!townAsphalt(x,z)&&!P.filter(p=>p.y).some(p=>inPoly(p.poly,x,z)))bad.push(`(${x.toFixed(1)},${z.toFixed(1)})`);}}
  /* the corners: the lane turns on the corner piece (a quarter turn of radius r + half - lane round the inner kerb's centre) */
  for(const k of ['north','south']){const f=R.RL_FILLETS[k];for(const lane of [1.5,4.5])for(let a=0;a<=1;a+=.05){const ang=f.a0+(f.a1-f.a0)*a,x=f.C[0]+Math.cos(ang)*(f.r+lane),z=f.C[1]+Math.sin(ang)*(f.r+lane);if(!newAsphalt(x,z))bad.push(k+' corner ('+x.toFixed(1)+','+z.toFixed(1)+')');}}
  assert.deepEqual(bad.slice(0,8),[]);});
 ok('WALKABLE: the town pavement -> each link\'s pavement -> its zebra -> the park footpath, no collider on the way',()=>{const bad=[];
  const walk=[[[-50,-154],[R.RL_FOOT_X.north+2.6,-154],[R.RL_FOOT_X.north,-154],[R.RL_FOOT_X.north,-164]],[[-44,70],[-50,70],[R.RL_FOOT_X.south+2.6,70],[R.RL_FOOT_X.south,70],[R.RL_FOOT_X.south,78]]];
  for(const w of walk)for(let i=0;i+1<w.length;i++){const [a,b]=[w[i],w[i+1]],l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let t=0;t<=l;t+=.25){const x=a[0]+(b[0]-a[0])*t/l,z=a[1]+(b[1]-a[1])*t/l;
   if(obstacles.some(o=>Math.abs(x-o.x)<o.w/2+.2&&Math.abs(z-o.z)<o.d/2+.2))bad.push('collider at '+x.toFixed(1)+','+z.toFixed(1));}}
  assert.deepEqual(bad.slice(0,6),[]);});
 // ---- 5. lamps ----
 ok('LAMPS: the town\'s lamp, constant spacing per stretch, off the asphalt / pavement / zebras / mouths, one pool (over the paint) + core each',()=>{assert.ok(st&&st.link,'built');const lamps=R.RL_LAMPS,by={};
  for(const l of lamps)(by[l.stretch]=by[l.stretch]||[]).push(l);const rows=[];
  for(const [k,ls] of Object.entries(by)){const d=ls.slice(1).map((l,i)=>Math.hypot(l.x-ls[i].x,l.z-ls[i].z));rows.push(k+' '+ls.length+(d.length?' @ '+d.map(v=>v.toFixed(1)).join('/'):''));
   if(d.length>1&&k!=='link-north')assert.ok(Math.max(...d)-Math.min(...d)<.8,k+' spacing '+d);
   if(k==='link-north')assert.ok(Math.max(...ls.map(l=>l.x))-Math.min(...ls.map(l=>l.x))>0&&new Set(ls.slice(1).map((l,i)=>Math.abs(l.x-ls[i].x).toFixed(2))).size===1,'link-north even along x');}
  console.log('     '+rows.join('; ')+' ('+lamps.length+' lamps)');
  for(const l of lamps){assert.ok(!newAsphalt(l.x,l.z)&&!townAsphalt(l.x,l.z)&&(pave.some(p=>inPoly(p.poly,l.x,l.z))||(h=>!!h&&h.d>RL.half+.3&&h.d<RL.half+RL.roadPave)(S.shuttleNearest(l.x,l.z,RL.half+RL.roadPave+1))/* the road's own pavements (shuttleBuild) */)||l.stretch==='zebra','lamp not on the pavement line (or on the road) '+l.x+','+l.z);/* round5-traffic: on the pavement, not the grass */
   assert.ok(!R.RL_MARKS.some(m=>m.kind==='zebra'&&inPoly(m.quad,l.x,l.z)),'on a zebra');for(const [jx,jz] of [[-45,-159],[-45,65]])assert.ok(Math.hypot(l.x-jx,l.z-jz)>8,'in a junction mouth '+l.x+','+l.z);
   assert.ok(Math.abs(l.z+53.5)>6.2||l.x>-108?true:Math.abs(l.z+53.5)>6.2,'in the entrance walk');}
  assert.equal(st.link.lamps.length,lamps.length,'one built lamp each');for(const b of st.link.lamps){let top=-Infinity;for(const [dx,dz] of [[0,0],[2.5,0],[-2.5,0],[0,2.5],[0,-2.5]])top=Math.max(top,E.groundLift(b.x+dx,b.z+dz));assert.ok(b.floor>=top+.04+.024,'pool under the paint at '+b.x);assert.ok(b.head>b.base+3,'a head');}
  const lampBoxes=(st.boxes||[]).filter(b=>b.kind==='lamp');assert.equal(lampBoxes.length,lamps.length,'one collider each (the stops\' lamps are gone)');});
 // ---- 6. buses off ----
 // round5-traffic "Paths and pavements" (owner Dec 14): one width a side, unbroken, corners wrapped, zebras landing on the pavement.
 ok('PAVEMENTS: 2 m (+-2 cm) both sides everywhere; unbroken along both links both sides; the inner corners wrapped (band r 3 -> 1 about the kerb centre)',()=>{
  assert.equal(RL.roadPave,2);for(const id of ['n-pave-n','n-pave-s','s-pave-n','s-pave-s-w']){const b=bb(piece(id));assert.ok(Math.abs(Math.min(b.x1-b.x0,b.z1-b.z0)-2)<=.02,id+' width');}
  for(const [id,f] of [['n-pave-corner-in',R.RL_FILLETS.north],['s-pave-corner-in',R.RL_FILLETS.south]]){const rs=piece(id).poly.map(q=>Math.hypot(q[0]-f.C[0],q[1]-f.C[1]));assert.ok(rs.every(r=>Math.abs(r-3)<.02||Math.abs(r-1)<.02),id+' concentric');}
  const onPave=(x,z)=>pave.some(p=>inPoly(p.poly,x,z)),F=R.RL_FILLETS,gaps=[];
  for(const [z,x0,x1,n] of [[RL.north.z-5,F.north.B[0]-1,-51.2,'north link, north side'],[RL.north.z+5,F.north.B[0]+.2,-52.2,'north link, south side'],[73.95-3.95-1,F.south.B[0]+.2,-52.2,'south link, north side'],[78,F.south.B[0]-1,-76.2,'south link, south side']])for(let x=x0;x<=x1;x+=.25)if(!onPave(x,z)){gaps.push(n+' '+x.toFixed(2));break;}
  assert.deepEqual(gaps,[]);});
 ok('ZEBRAS: both link zebras land on pavement both sides over their full width (flush: the pavements lie at the carriageway level)',()=>{const bad=[],onPave=(x,z)=>pave.some(p=>inPoly(p.poly,x,z));
  for(const [x,z0,z1] of [[R.RL_FOOT_X.north,RL.north.z-4,RL.north.z+4],[R.RL_FOOT_X.south,71,77]])for(const z of [z0-1,z1+1])for(let k=-2.1;k<=2.1+1e-9;k+=.35)if(!onPave(x+k,z))bad.push(x.toFixed(1)+','+z);assert.deepEqual(bad,[]);});
 ok('TRAILS vs PAVEMENT (report): the park footpaths that cross the links are first-load westPark ribbons in SQUARE-ARRIVAL packs (cells -2:-3 / -2:0): not re-routed (pack rule)',()=>{
  const WPL=L('lib/town/westParkLayout.ts');for(const id of ['north-east','south-east']){const t=WPL.PARK_TRAILS.find(q=>q.id===id);if(!t){console.log('     no trail '+id);continue;}const pts=WPL.trailPoints(t);let par=0,run=0;
   for(let i=1;i<pts.length;i++){const [x,z]=pts[i],h=S.shuttleNearest(x,z,9);const near=!!h&&h.d<RL.half+RL.roadPave+3&&h.s>R.RL_S.n&&h.s<R.RL_S.s;run=near?run+Math.hypot(x-pts[i-1][0],z-pts[i-1][1]):0;par=Math.max(par,run);}
   const zc=id==='north-east'?RL.north.z:74;let k=1;while(k<pts.length&&(pts[k][1]-zc)*(pts[k-1][1]-zc)>0)k++;const a=k<pts.length?Math.abs(Math.atan2(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]))*180/Math.PI:NaN;
   console.log(`     ${id}: runs beside the road pavement (within 3 m) for ${par.toFixed(0)} m; crosses its link ${Math.min(a,180-a).toFixed(1)} deg off square`);}});
 ok('BUSES OFF (S2_SHUTTLE_ON false): no stop / shelter / bench / board / hedge pieces or colliders, the ride chunk never imported, no map stop / line chip',()=>{assert.equal(S.S2_SHUTTLE_ON,false);
  const kinds=new Set((st.boxes||[]).map(b=>b.kind));for(const k of ['shelter-post','bench','board-leg','hedge'])assert.ok(!kinds.has(k),k);
  assert.ok(/if\(S2_SHUTTLE_ON[^)]*&&typeof window!=='undefined'\)void import\('\.\/shuttleRide'\)/.test(fs.readFileSync(path.join(ROOT,'lib/town/stadium2/mount.ts'),'utf8')),'mount.ts gates the ride chunk');
  assert.equal(S.SHUTTLE_MAP.on,false);assert.equal(JSON.stringify(S.SHUTTLE_LINK_MAP),JSON.stringify(R.RL_MAP));
  const land=L('lib/town/stadium2Land.ts'),list=[{id:'plaza',text:'STADIUM PLAZA',style:'ink',tier:1,fs:9,at:{x:-100,z:-53}}];land.s2MapSpecs(land,list,[],{maxX:-74},{minX:-131,maxX:-74});assert.ok(!list.some(l=>/^shuttle-/.test(l.id)),'no shuttle chip');
  assert.ok(land.S2_HALTS.every(h=>h.sub==='Walk to the Stadium'),'the halts\' boards say where to walk');});
 ok('the plaza zebra stays on the entrance axis (z -53.5, the walk\'s 12 m)',()=>{const src=fs.readFileSync(path.join(ROOT,'lib/town/stadium2/shuttleBuild.ts'),'utf8');assert.ok(/const ZEBRA_Z=\[-59\.5,-47\.5\] as const;/.test(src));});
 console.log('     triangles: '+JSON.stringify(st&&st.tris));
 console.log(failed?failed+' FAILED':'all passed');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
