#!/usr/bin/env node
// ROUND4-Q3 T3 (spec R4, owner Dec 12: "lines are going into the grass", the audit's joins walk: "6 or more plaza lines end in mid-air beside
// the court", "a joint 0.3 m short of the Gate A apron kerb", "a < 1.5 m stub by the globe ring", the central walk's cross joints "stop 0.6 m
// short of the edge"): every ground line on the new land ENDS ON something: the plaza's joint grid (landscape.ts s2PlazaJoints), the central
// walk's joints (dress.ts 14.), the 5-a-side court's lines (dress.ts 13.) and the shuttle's bus bays (shuttleBuild.ts BAY).
//  1. each end of every joint / line: the point 5 cm past it lies on a host (border course, kerb strip, pit frame, court border, the step
//     seats, the stadium plaza's band, a walk's edge band, the south landing, the globe's plinth ring / a kiosk, a trail, the facade, or
//     another line of the same set); no piece shorter than 1.5 m;
//  2. every court line lies wholly inside the green; the court's border course is present on all four sides;
//  3. the line sets never overlap in plan (plaza joints off the central walk, the court, the stadium plaza's paving);
//  4. the bus bays' long lines lie inside the lane, clear of the road's white edge line.
// Run: node tests/stadium2-line-ends.cjs   (builds the switch-on world once in Node)
const assert=require('node:assert/strict'),path=require('path');const base=path.resolve(__dirname,'..');
const none=(a,msg)=>assert.ok(a.length===0,`${msg||''} ${a.length}: ${JSON.stringify(a.slice(0,25))}`);
let failed=0;const ok=async(n,f)=>{try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e).slice(0,2000));}};
(async()=>{const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));const on=await loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'}),L=on.L;
 const LS=L('lib/town/stadium2/landscape.ts'),DR=L('lib/town/stadium2/dress.ts'),WP=L('lib/town/westParkLayout.ts'),PW=L('lib/town/stadium2/perimeterWalk.ts'),GP=L('lib/town/stadium2/globe/placement.ts'),SB=L('lib/town/stadium2/shuttleBuild.ts'),SL=L('lib/town/stadium2/shuttleLine.ts');
 const plan=LS.s2LandscapePlan(),joints=LS.s2PlazaJoints(),G=GP.globePlace(),K=LS.S2_COURT,I=LS.S2_INLAY,FW=LS.FC_WALK,SW=LS.FC_SHOP_WALK,B=LS.PLAZA_BORDER,trails=WP.parkPathLines();
 const HELD=[[-88,-64.5],[-120.6,-42.9],[-88,-45.1]];
 const KL_X=()=>LS.kerbLine().map(p=>p[0]);
 const segD=(x,z,P)=>{let b=1e9;for(let i=0;i+1<P.length;i++){const [ax,az]=P[i],[bx,bz]=P[i+1],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));b=Math.min(b,Math.hypot(x-ax-t*dx,z-az-t*dz));}return b;};
 const runs=[];{const m=new Map();for(const b of plan.border){let r=m.get(b.zone);if(!r)m.set(b.zone,r=[b.a]);r.push(b.b);}runs.push(...m.values());}
 const pave=[...plan.trees.filter(t=>t.zone==='forecourt-row'||t.zone==='court'),...G.frame],H=LS.FC_PIT.half,O=LS.PIT_OUT,X0=K.x-K.w/2,X1=K.x+K.w/2,Z0=K.z-K.d/2,Z1=K.z+K.d/2,b=K.border,S=K.seats,SLd=LS.S2_SOUTH_LANDING;
 const inR=(x,z,r,m=0)=>x>r.x0-m&&x<r.x1+m&&z>r.z0-m&&z<r.z1+m;
 const hosts={border:(x,z)=>runs.some(r=>segD(x,z,r)<=B.w/2+.005),pit:(x,z)=>pave.some(t=>Math.max(Math.abs(x-t.x),Math.abs(z-t.z))<=O+.005),court:(x,z)=>inR(x,z,{x0:X0-b,x1:X1+b,z0:Z0-b,z1:Z1+b},.005),
  seats:(x,z)=>inR(x,z,{x0:S.x0,x1:S.x1,z0:S.z0,z1:S.z1},.005),plazaBand:(x,z)=>LS.onS2Inlay(x,z,I.band+.005),walkBand:(x,z)=>PW.onS2Walk(x,z,PW.S2_WALK.edge+.005),
  centralWalk:(x,z)=>inR(x,z,{x0:FW.minX,x1:I.walkEnd,z0:FW.minZ-.3,z1:FW.maxZ+.3},.005),shopWalk:(x,z)=>inR(x,z,{x0:SW.minX,x1:SW.maxX+.25,z0:SW.minZ,z1:SW.maxZ},.005),landing:(x,z)=>LS.onS2SouthLanding(x,z,.005),
  globe:(x,z)=>Math.hypot(x-G.x,z-G.z)<=G.R+.4+.12||G.kiosks.some(k=>Math.hypot(x-k.x,z-k.z)<=1.1+.12)/* a joint's EDGE meets the ring: on an oblique approach its centre line ends up to its half width (7 cm) off it */,trail:(x,z)=>trails.some(t=>WP.segDistance(x,z,t)<=WP.TRAIL_WIDTH/2+.005),facade:(x)=>x<=-205};
 const host=(x,z,self,set)=>{for(const [k,f] of Object.entries(hosts))if(f(x,z))return k;return set.some(r=>r!==self&&inR(x,z,r,.005))?'line':null;};
 const ends=(r)=>{const ax=r.x1-r.x0>=r.z1-r.z0;return ax?[[r.x0-.05,(r.z0+r.z1)/2],[r.x1+.05,(r.z0+r.z1)/2]]:[[(r.x0+r.x1)/2,r.z0-.05],[(r.x0+r.x1)/2,r.z1+.05]];};
 const check=(set,label)=>{const bad=[],by={};for(const r of set)for(const [x,z] of ends(r)){const h=host(x,z,r,set);if(!h)bad.push(`${label} end (${x.toFixed(2)}, ${z.toFixed(2)})`);else by[h]=(by[h]||0)+1;}return {bad,by};};
 const flats=(c,f=()=>true)=>DR.s2Dress().parts.filter(p=>p.kind==='mesh'&&p.c===c&&p.pos.length===18&&f(p)).map(p=>{const xs=[0,3,6,9,12,15].map(i=>p.pos[i]),zs=[2,5,8,11,14,17].map(i=>p.pos[i]);return {x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs),y:p.pos[1]};});
 await ok('1a. every plaza joint ends on a host (border, pit frame, court border, seats, the stadium plaza band, a walk edge band, the landing, the globe, a trail, another joint); none shorter than 1.5 m',()=>{
  const {bad,by}=check(joints,'joint');console.log(`     ${joints.length} joints, ends on: ${JSON.stringify(by)}`);const short=joints.filter(r=>Math.max(r.x1-r.x0,r.z1-r.z0)<1.5).length;assert.equal(short,0,'short pieces');assert.deepEqual(bad.slice(0,20),[],bad.length+' free ends');});
 const wj=flats(LS.LAND_C.walkEdge,p=>{const z=p.pos[2];return z>FW.minZ-.01&&z<FW.maxZ+.01&&p.pos[0]>=FW.minX-.01&&p.pos[0]<=I.walkEnd+.01&&Math.abs(p.pos[1]-(4.2+LS.WALK_JOINT.y))<.001;});
 await ok('1b. the central walk\'s joints: every end on its border courses, the facade or the stadium plaza band (the cross joints touch both border courses)',()=>{
  const {bad,by}=check(wj,'walk joint');console.log(`     ${wj.length} walk joints, ends on: ${JSON.stringify(by)}`);assert.ok(wj.length>=12);none(bad);
  const cross=wj.filter(r=>r.z1-r.z0>r.x1-r.x0),zb0=FW.minZ+.3+LS.WALK_JOINT.border,zb1=FW.maxZ-.3-LS.WALK_JOINT.border;for(const r of cross)assert.ok(Math.abs(r.z0-zb0)<.005&&Math.abs(r.z1-zb1)<.005,'cross joint '+JSON.stringify(r));});
 const cl=flats(DR.COURT_LINE??'#f4efe2',p=>inR(p.pos[0],p.pos[2],{x0:X0,x1:X1,z0:Z0,z1:Z1},.5));
 await ok('2. the court: every line wholly inside the green, every line end on another line, a border course on all four sides',()=>{
  if(!LS.S2_COURT_ON){/* ROUND4-Q5: court off: no court line and no court border left */assert.equal(cl.length,0,'court lines');return;}
  const out=cl.filter(r=>!(r.x0>=X0-.001&&r.x1<=X1+.001&&r.z0>=Z0-.001&&r.z1<=Z1+.001));none(out,'lines outside the green');
  const {bad}=check(cl,'court line');const inner=bad.filter(s=>{const [x,z]=s.match(/\(([^)]+)\)/)[1].split(',').map(Number);return x>X0+.01&&x<X1-.01&&z>Z0+.01&&z<Z1-.01;});
  console.log(`     ${cl.length} court lines`);assert.ok(cl.length>=9);none(inner,'free line ends inside the green');
  const bd=flats(LS.LAND_C.walkEdge,p=>inR(p.pos[0],p.pos[2],{x0:X0-b,x1:X1+b,z0:Z0-b,z1:Z1+b},.01));assert.equal(bd.length,4,'border pieces');
  const area=bd.reduce((s,r)=>s+(r.x1-r.x0)*(r.z1-r.z0),0),want=(K.w+2*b)*(K.d+2*b)-K.w*K.d;assert.ok(Math.abs(area-want)<.01,'border area '+area+' / '+want);});
 await ok('3. the line sets never overlap: no plaza joint on the central walk, the court (border incl.), the seats or the stadium plaza\'s paving',()=>{
  const bad=joints.filter(r=>[[r.x0,r.z0],[r.x1,r.z1],[(r.x0+r.x1)/2,(r.z0+r.z1)/2]].some(([x,z])=>inR(x,z,{x0:FW.minX,x1:I.walkEnd,z0:FW.minZ,z1:FW.maxZ},-.01)||(LS.S2_COURT_ON&&inR(x,z,{x0:X0-b+.12,x1:X1+b-.12,z0:Z0-b+.12,z1:Z1+b-.12}))/* ROUND4-Q5: court off */||LS.onS2Inlay(x,z,-.01)));
  none(bad.slice(0,5));});
 await ok('4. the bus bays: long lines inside the lane, >= 5 cm clear of the road\'s white edge line (it ran on it), end bars between them',()=>{
  const R=SL.SHUTTLE_ROAD,edge0=R.half-.25;for(const v of [-R.lane,R.lane])for(const e of [-1,1]){const lo=Math.abs(v+e*SB.BAY.i),hi=Math.abs(v+e*SB.BAY.o),out=Math.max(lo,hi);assert.ok(out<=edge0-.05,`bay line at ${out.toFixed(2)} vs the edge line from ${edge0}`);}
  assert.ok(SB.BAY.o-SB.BAY.i>=.1);});
 /* ROUND4-Q5 (owner Dec 13: "end it where the grass is"; the east square made even) */
 await ok('5. the plaza border course lies only where paving meets GRASS (its outer side, 0.6 m past the kerb line, is grass for its whole length) and ends at the square\'s two grass corners within 5 cm',()=>{
  const KL=LS.kerbLine(),P=WP.STADIUM_PLAZA,R=WP.PLAZA_ROAD,inRect=(x,z,r)=>r&&x>r.minX&&x<r.maxX&&z>r.minZ&&z<r.maxZ,bad=[];let n=0;
  const outward=(x,z)=>{let best=null;for(let i=0;i+1<KL.length;i++){const [ax,az]=KL[i],[bx,bz]=KL[i+1],dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz)||1,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(l*l))),px=ax+t*dx,pz=az+t*dz,d=Math.hypot(x-px,z-pz);if(!best||d<best.d)best={d,px,pz,nx:(bz-az)/l,nz:-(bx-ax)/l};}return [best.px+best.nx*.6,best.pz+best.nz*.6];};
  const paved=(x,z)=>inRect(x,z,P)?'square':inRect(x,z,R)?'road band':trails.some(t=>WP.segDistance(x,z,t)<WP.TRAIL_WIDTH/2)?'trail':PW.onS2Walk(x,z,0)?'walk':LS.onS2SouthLanding(x,z,0)?'landing':(x>FW.minX&&x<FW.maxX&&z>FW.minZ&&z<FW.maxZ)?'central walk':null;
  for(const r of runs)for(let i=0;i+1<r.length;i++){const [ax,az]=r[i],[bx,bz]=r[i+1],m=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/.5));for(let k=0;k<=m;k++){const x=ax+(bx-ax)*k/m,z=az+(bz-az)*k/m,[ox,oz]=outward(x,z),w=paved(ox,oz);n++;if(w)bad.push(`(${x.toFixed(2)}, ${z.toFixed(2)}) has ${w} outside`);}}
  const ends=runs.flatMap(r=>[r[0],r[r.length-1]]).filter(([x,z])=>x>-137&&z>I.minZ-2&&z<I.maxZ+2);
  console.log(`     ${n} samples on ${runs.length} runs; ends by the square: ${JSON.stringify(ends.map(([x,z])=>[+x.toFixed(3),+z.toFixed(3)]))}`);
  assert.equal(ends.length,2,'one border end at each grass corner');for(const [,z] of ends)assert.ok(Math.min(Math.abs(z-I.minZ),Math.abs(z-I.maxZ))<=.05,'end z '+z);
  none(bad.slice(0,12));assert.equal(bad.length,0);});
 await ok('6. the east square is even: its brick starts on the large panels\' edge (x -132.5 = the kerb line), its north / south edges mirror about the entrance axis, the walk ends on that line, and every fixed piece on / round it (out of the shuttle corridor) has its mirror within 5 cm',()=>{
  const P=WP.STADIUM_PLAZA,ax=WP.PLAZA_AXIS_Z;assert.equal(P.minX,-132.5);assert.equal(I.minX,P.minX);assert.equal(I.walkEnd,P.minX);assert.ok(Math.abs((P.minZ+P.maxZ)/2-ax)<=.05,'square centre '+(P.minZ+P.maxZ)/2);
  assert.equal(Math.max(...KL_X()),P.minX,'kerb line east edge');
  const obs=[...on.obstacles,...(on.extraObstacles||[])].filter(b=>b.x>P.minX-.5&&b.x<P.maxX+.5&&b.z>P.minZ-12&&b.z<P.maxZ+12&&!(b.x>-114&&b.x<-92)&&!HELD.some(([hx,hz])=>Math.abs(b.x-hx)<.6&&Math.abs(b.z-hz)<.6));
  /* HELD: matchday rows kept for the global pack's sake (stadium2Land.ts ROUND4-Q5 note): listed, not failed */console.log('     held (unmirrored, global pack):',JSON.stringify(HELD));
  const lone=obs.filter(b=>!obs.some(c=>Math.abs(c.x-b.x)<=.05&&Math.abs(c.z-(2*ax-b.z))<=.05&&Math.abs(c.w-b.w)<=.05&&Math.abs(c.d-b.d)<=.05));
  const straddle=obs.filter(b=>b.x-b.w/2<P.minX&&b.x+b.w/2>P.minX&&b.z>P.minZ&&b.z<P.maxZ);
  console.log(`     ${obs.length} pieces, ${lone.length} without a mirror`);none(lone.map(b=>`(${b.x.toFixed(2)}, ${b.z.toFixed(2)}) ${b.w}x${b.d}`),'unmirrored');none(straddle,'pieces straddling the join line');});
 console.log(failed?`\n${failed} FAILED`:'\nstadium2-line-ends: all ok');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
