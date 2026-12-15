#!/usr/bin/env node
// WEEK-W4 (audit fix 5 / C-01, Dec 14 2026): the plaza's WAYFINDING PAINT + the centre circle (stadium2/landscape.ts s2Wayfinding,
// drawn by the dress: s2WayfindParts). Checks, on the switch-on world built in Node:
//  1. every letter / arrow box lies INSIDE paving: plaza boxes inside the border course's inner line (plazaInner: never on the kerb strip,
//     the border course or the grass), off the walks (central walk, shop walk, perimeter walk), the trails, the globe's keep and every pit;
//     square boxes on the brick (onS2Inlay) east of the road's pavement; no joint rect enters a letter / arrow (joints fall in the gaps);
//     no collider (+0.3 m), no tree within 2.5 m;
//  2. upright to the reader: from the fixed follow camera (offset 16, 23, 33; 40 deg vertical fov) at the sign, a letter's top projects above
//     its foot and its left edge left of its right edge; every arrow points at its target (within 1 deg);
//  3. readable on the phone: with the player at the arrival block's spot (-184, -95), at the arrival (y2: -197.6, -38.2) (and at each other sign, 3 m south of it) every letter in the
//     390 x 844 portrait frame is >= 16 px tall;
//  4. the layer stack: letters at the joints' level (no overlap with them), the circle 2 lifts over them (it crosses them); the count of
//     triangles fits the land + dress cap with the land as built (23,200).
// Run: node tests/stadium2-wayfinding.cjs
const assert=require('node:assert/strict'),path=require('path');const base=path.resolve(__dirname,'..');
let failed=0;const ok=async(n,f)=>{try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e).slice(0,1500));}};
const none=(a,msg)=>assert.ok(a.length===0,`${msg||''} ${a.length}: ${JSON.stringify(a.slice(0,12))}`);
(async()=>{const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));const on=await loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'}),L=on.L,W=on.world;
 const LS=L('lib/town/stadium2/landscape.ts'),PW=L('lib/town/stadium2/perimeterWalk.ts'),GP=L('lib/town/stadium2/globe/placement.ts'),WP=L('lib/town/westParkLayout.ts'),E=L('lib/town/elevation.ts');
 const R=LS.s2Wayfinding(),boxes=R.boxes.filter(b=>b.kind!=='circle'),J=LS.s2PlazaJoints(),pits=LS.s2LandscapePlan().trees.filter(t=>t.zone==='forecourt-row');
 const corners=b=>[[b.x0,b.z0],[b.x1,b.z0],[b.x1,b.z1],[b.x0,b.z1],[(b.x0+b.x1)/2,(b.z0+b.z1)/2]];
 console.log(`     ${R.tris.length} triangles, ${boxes.length} letter / arrow boxes, ${LS.S2_WAYFIND_SIGNS.length} signs + the centre circle`);
 await ok('1. inside paving: on the plaza inside the border course, off walks / trails / globe / pits; on the brick off the road; no joint, collider or tree in a box',()=>{const bad=[];
  const trails=WP.parkPathLines(),Wk=LS.FC_WALK,Sh=LS.FC_SHOP_WALK,G=GP.globePlace();
  for(const b of boxes){for(const [x,z] of corners(b)){
    if(b.on==='plaza'){if(!LS.plazaInner(x,z))bad.push(b.id+' off the plaza paving / on the border at '+x.toFixed(2)+','+z.toFixed(2));
     if(x>Wk.minX-.5&&x<Wk.maxX+.5&&z>Wk.minZ-.5&&z<Wk.maxZ+.5)bad.push(b.id+' on the central walk');if(x>Sh.minX-.5&&x<Sh.maxX+.5&&z>Sh.minZ-.5&&z<Sh.maxZ+.5)bad.push(b.id+' on the shop walk');
     if(Math.hypot(x-G.x,z-G.z)<G.R+2)bad.push(b.id+' in the globe keep');}
    else{if(!LS.onS2Inlay(x,z,-.5))bad.push(b.id+' off the brick');if(x<-100.5)bad.push(b.id+' on the road / its pavement');}
    if(PW.onS2Walk(x,z,.3))bad.push(b.id+' on the perimeter walk');if(trails.some(t=>WP.segDistance(x,z,t)<WP.TRAIL_WIDTH/2+.3))bad.push(b.id+' on a trail');}
   for(const t of pits)if(b.x1>t.x-LS.PIT_OUT-.3&&b.x0<t.x+LS.PIT_OUT+.3&&b.z1>t.z-LS.PIT_OUT-.3&&b.z0<t.z+LS.PIT_OUT+.3)bad.push(b.id+' at a pit '+t.x+','+t.z);
   for(const j of J)if(j.x1>b.x0&&j.x0<b.x1&&j.z1>b.z0&&j.z0<b.z1)bad.push(b.id+' crosses a joint '+JSON.stringify(j));
   for(const o of on.obstacles)if(Math.abs(o.x-(b.x0+b.x1)/2)<o.w/2+(b.x1-b.x0)/2+.3&&Math.abs(o.z-(b.z0+b.z1)/2)<o.d/2+(b.z1-b.z0)/2+.3)bad.push(b.id+' under a collider '+[o.x,o.z].map(v=>v.toFixed(1)));
   for(const a of W.assets)if(a.kind==='tree'&&Math.hypot(a.x-(b.x0+b.x1)/2,a.z-(b.z0+b.z1)/2)<2.5)bad.push(b.id+' under a tree');}
  {const C=LS.S2_CENTRE_CIRCLE;for(let i=0;i<64;i++){const a=i/64*Math.PI*2,x=C.x+Math.cos(a)*(C.r+.1),z=C.z+Math.sin(a)*(C.r+.1);if(!LS.plazaInner(x,z))bad.push('circle off the paving');
   if(on.obstacles.some(o=>Math.abs(o.x-x)<o.w/2+.3&&Math.abs(o.z-z)<o.d/2+.3))bad.push('circle under a collider at '+x.toFixed(1)+','+z.toFixed(1));}
   for(const t of pits)if(Math.hypot(t.x-C.x,t.z-C.z)<C.r+LS.PIT_OUT*1.5)bad.push('circle at a pit');}
  none([...new Set(bad)]);});
 // the follow camera (Town.tsx: camTarget = player + (16, 23 + ground, 33), lookAt = camera - (16, 23, 33)), 40 deg vertical fov
 const cam=(px,pz)=>{const g=E.groundLift(px,pz),C=[px+16,g+23,pz+33],f=[-16,-23,-33],fl=Math.hypot(...f),F=f.map(v=>v/fl),Rr=[-F[2],0,F[0]].map((v,_,a)=>v/Math.hypot(a[0],a[2])),U=[Rr[1]*F[2]-Rr[2]*F[1],Rr[2]*F[0]-Rr[0]*F[2],Rr[0]*F[1]-Rr[1]*F[0]];
  const H=844,Wd=390,k=H/2/Math.tan(20*Math.PI/180);return (x,y,z)=>{const d=[x-C[0],y-C[1],z-C[2]],zc=d[0]*F[0]+d[1]*F[1]+d[2]*F[2];return {sx:Wd/2+k*(d[0]*Rr[0]+d[1]*Rr[1]+d[2]*Rr[2])/zc,sy:H/2-k*(d[0]*U[0]+d[1]*U[1]+d[2]*U[2])/zc,in:zc>0};};};
 const yAt=(x,z)=>E.groundLift(x,z);
 await ok('2. upright from the fixed camera (top above foot, left of right), arrows on their targets',()=>{if(!LS.S2_GROUND_WORDS){assert.equal(boxes.filter(b=>b.kind!=='circle').length,0,'y2: no ground words / arrows (owner Dec 15)');assert.ok(R.boxes.some(b=>b.kind==='circle'),'the centre circle stays');return;}const bad=[];
  for(const b of boxes){const P=cam((b.x0+b.x1)/2,b.z1+3),y=yAt(b.x0,b.z0),tl=P(b.x0,y,b.z0),bl=P(b.x0,y,b.z1),tr=P(b.x1,y,b.z0);if(!(tl.sy<bl.sy-5))bad.push(b.id+' not upright');if(!(tr.sx>tl.sx+5))bad.push(b.id+' mirrored');}
  for(const s of LS.S2_WAYFIND_SIGNS.filter(s=>s.to)){const a=boxes.find(b=>b.id===s.id&&b.kind==='arrow'),cx=(a.x0+a.x1)/2,cz=(a.z0+a.z1)/2;
   const tri=R.tris.filter(t=>t.t.every(p=>p[0]>=a.x0-.01&&p[0]<=a.x1+.01&&p[1]>=a.z0-.01&&p[1]<=a.z1+.01));const tipT=tri.find(t=>t.t.length===3&&tri.indexOf(t)===tri.length-1).t;
   const tip=tipT.reduce((m,p)=>Math.hypot(p[0]-cx,p[1]-cz)>Math.hypot(m[0]-cx,m[1]-cz)?p:m),want=Math.atan2(s.to[1]-cz,s.to[0]-cx),got=Math.atan2(tip[1]-cz,tip[0]-cx);
   if(Math.abs(Math.atan2(Math.sin(want-got),Math.cos(want-got)))>Math.PI/180)bad.push(s.id+' arrow off its target');}
  none(bad);});
 await ok('3. readable on the phone (390 x 844, 40 deg): every letter in frame >= 16 px tall, from the arrival and beside each sign',()=>{if(!LS.S2_GROUND_WORDS){assert.equal(boxes.filter(b=>b.kind!=='circle').length,0,'y2: no ground words / arrows (owner Dec 15)');assert.ok(R.boxes.some(b=>b.kind==='circle'),'the centre circle stays');return;}const bad=[];let min=1e9,seen=0;
  const BLOCK=[-184,-95]/* the arrival block's spot (round4-Q8's arrival; y2-arrival moved the arrival to the Main Entrance's view line: the block stays, a normal place) */,ARR=[-197.6,-38.2]/* lib/town/stadium2Land.ts S2_ARRIVAL (y2) */;
  const views=[BLOCK,ARR,...LS.S2_WAYFIND_SIGNS.map(s=>[s.x0+4,s.zj+LS.S2_WAYFIND.rows[s.half]+5])];
  for(const [px,pz] of views){const P=cam(px,pz);for(const b of boxes.filter(b=>b.kind==='glyph')){const y=yAt(b.x0,b.z0),t=P((b.x0+b.x1)/2,y,b.z0),f=P((b.x0+b.x1)/2,y,b.z1);
   if(!t.in||t.sx<0||t.sx>390||f.sy<0||t.sy>844)continue;seen++;const h=f.sy-t.sy;min=Math.min(min,h);if(h<16)bad.push(b.id+' '+h.toFixed(1)+' px from '+px+','+pz);}}
  console.log(`     ${seen} letters in frame over ${views.length} views, the smallest ${min.toFixed(1)} px tall`);assert.ok(seen>20,'letters seen '+seen);none(bad);
  {const P=cam(...BLOCK),arr=boxes.filter(b=>['globe','trains','beach','club-shop','entrance'].includes(b.id));const inF=arr.filter(b=>{const p=P((b.x0+b.x1)/2,yAt(b.x0,b.z0),(b.z0+b.z1)/2);return p.in&&p.sx>0&&p.sx<390&&p.sy>0&&p.sy<844;});
   console.log(`     from the arrival block's spot: ${inF.length} of ${arr.length} boxes of the arrival block in the portrait frame`);assert.ok(inF.length>=arr.length*.7,'arrival block mostly in frame');}});
 await ok('4. the layer stack + the triangle cap: letters at the joints\' level, the circle 2 lifts over; land + dress + wayfinding <= 23,200',()=>{
  const parts=LS.s2WayfindParts(yAt),pos=parts[0].pos;assert.equal(pos.length,R.tris.length*9);const C=LS.S2_CENTRE_CIRCLE,bad=[];
  for(let i=0;i<pos.length;i+=9){const x=(pos[i]+pos[i+3]+pos[i+6])/3,z=(pos[i+2]+pos[i+5]+pos[i+8])/3,y=pos[i+1]-yAt(x,z),inC=Math.hypot(x-C.x,z-C.z)<C.r+1,sq=LS.onS2Inlay(x,z);
   const want=(sq?-.0175+.035/* night-B: the square paint lifted over the town chunk's pale strip */:LS.PLAZA_JOINT.y)+LS.S2_WAYFIND.lift*(inC?2:1);if(Math.abs(y-want)>1e-6)bad.push([x.toFixed(1),z.toFixed(1),y.toFixed(3)]);}
  none(bad,'paint off its level');
  const dst=L('lib/town/stadium2/dress.ts').s2DressStats(),land=(()=>{let st=null;on.scene.traverse(o=>{if(o.userData&&o.userData.s2Landscape)st=o.userData.s2Landscape;});return st;})();
  const hooked=/^ for\(const w of s2WayfindParts\(groundLift\)\)parts\.push/m.test(require('fs').readFileSync(path.join(base,'lib/town/stadium2/dress.ts'),'utf8'))/* night-B: dress.ts 12b connected = the dress count already holds the paint */;
  const wf=hooked?0:R.tris.length,landTris=land?land.triangles:null;console.log(`     wayfinding ${R.tris.length}${hooked?' (in the dress)':''} + dress ${dst.tris} + land ${landTris} = ${wf+dst.tris+(landTris||0)} (cap 23,200)`);
  assert.ok(landTris,'land stats');assert.ok(wf+dst.tris+landTris<=23200,'over the land + dress cap');});
 console.log(failed?`\n${failed} FAILED`:'\nstadium2-wayfinding: all ok');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
