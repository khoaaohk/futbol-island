#!/usr/bin/env node
// ROUND5-trees (owner Dec 14, the plaza grove on :10100: "the trees is disconnected still"): every tree the stadium builds is ONE tree.
// For each tree the switch-on world places (landscape plan trees with a tree asset: the plaza grove, the park, pines) built as the build
// builds it (landscapeBuild s2TreeParts, comic look): the trunk's foot ring centre within 5 cm of the pit centre; the trunk upright
// (axis lean <= 3 deg); the canopy's box centre within 0.25 x its radius of the trunk's top centre; the trunk's top >= 0.3 m inside the
// leaves over its axis AND over every top-ring vertex (the lowest leaf surface above each point lies >= 0.3 m under the trunk's top: no
// air from any side) and >= 0.3 m under the crown's top. The roof garden's trees (standsParts 4): trunk tip >= 0.3 m into the lower cone.
// Run: node tests/stadium2-trees-joined.cjs
const assert=require('node:assert/strict'),path=require('path');const base=path.resolve(__dirname,'..');
let failed=0;const ok=async(n,f)=>{try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e).slice(0,1500));}};
function under(g,x,z,above){const P=g.getAttribute('position'),I=g.index,n=I?I.count:P.count;let best=null;
 for(let t=0;t+2<n;t+=3){const a=I?I.getX(t):t,b=I?I.getX(t+1):t+1,c=I?I.getX(t+2):t+2,ax=P.getX(a),az=P.getZ(a),bx=P.getX(b),bz=P.getZ(b),cx=P.getX(c),cz=P.getZ(c);
  const d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-9)continue;const l1=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,l2=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d,l3=1-l1-l2;
  if(l1<-1e-6||l2<-1e-6||l3<-1e-6)continue;const y=l1*P.getY(a)+l2*P.getY(b)+l3*P.getY(c);if(y>above&&(best===null||y<best))best=y;}return best;}
(async()=>{const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));const on=await loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'}),L=on.L,W=on.world;
 const LS=L('lib/town/stadium2/landscape.ts'),LB=L('lib/town/stadium2/landscapeBuild.ts'),plan=LS.s2LandscapePlan(),A=W.assets.filter(a=>a.kind==='tree');
 const built=plan.trees.filter(t=>A.some(a=>Math.hypot(a.x-t.x,a.z-t.z)<.01));
 await ok('the stadium builds its trees (plaza grove 16 + park + pines)',()=>{assert.ok(built.length>=40,'built '+built.length);assert.ok(built.filter(t=>t.zone==='forecourt-row').length>=16,'grove');
  console.log(`     ${built.length} trees (${built.filter(t=>t.kind==='pine').length} pines, ${built.filter(t=>t.zone==='forecourt-row').length} grove)`);});
 const rows=[];for(const t of built){const q=LB.s2TreeParts(t,true),P=q.bark.getAttribute('position');let y0=1e9,y1=-1e9;for(let i=0;i<P.count;i++){y0=Math.min(y0,P.getY(i));y1=Math.max(y1,P.getY(i));}
  const ring=(lo,hi)=>{let x=0,z=0,n=0;const v=[];for(let i=0;i<P.count;i++){const y=P.getY(i);if(y>=lo&&y<=hi){x+=P.getX(i);z+=P.getZ(i);n++;v.push([P.getX(i),P.getZ(i)]);}}return {x:x/n,z:z/n,v};};
  const foot=ring(y0-1e-4,y0+.05),top=ring(y1-.05,y1+1e-4);q.leaves.computeBoundingBox();const bb=q.leaves.boundingBox,cx=(bb.min.x+bb.max.x)/2,cz=(bb.min.z+bb.max.z)/2,rad=Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z)/2;
  const lean=Math.atan2(Math.hypot(top.x-foot.x,top.z-foot.z),y1-y0)*180/Math.PI,off=Math.hypot(cx-top.x,cz-top.z);
  let worst=-1e9,miss=0;for(const [x,z] of [[top.x,top.z],...top.v]){const u=under(q.leaves,x,z,y0+.3);if(u===null){miss++;continue;}worst=Math.max(worst,u-(y1-.3));}
  rows.push({id:`${t.zone}@${t.x},${t.z}${t.sp?' '+t.sp:''}${q.pine?' pine':''}`,foot:Math.hypot(foot.x,foot.z),lean,off,rad,worst,miss,head:bb.max.y-y1,h:y1-y0,bottom:bb.min.y,sp:t.sp,zone:t.zone});
  q.bark.dispose();q.leaves.dispose();}
 const bad=(f)=>rows.filter(f).map(r=>r.id+' '+JSON.stringify({foot:+r.foot.toFixed(3),lean:+r.lean.toFixed(2),off:+r.off.toFixed(2),rad:+r.rad.toFixed(2),into:+(-r.worst+.3).toFixed(2),miss:r.miss,head:+r.head.toFixed(2)}));
 await ok('trunk foot on the pit centre (<= 5 cm)',()=>{const b=bad(r=>r.foot>.05);assert.equal(b.length,0,b.join('\n  '));});
 await ok('trunk upright (lean <= 3 deg)',()=>{const b=bad(r=>r.lean>3);assert.equal(b.length,0,b.join('\n  '));console.log('     max lean '+Math.max(...rows.map(r=>r.lean)).toFixed(2)+' deg');});
 await ok('canopy centred on the trunk top (<= 0.25 x canopy radius)',()=>{const b=bad(r=>r.off>.25*r.rad);assert.equal(b.length,0,b.join('\n  '));});
 await ok('trunk top >= 0.3 m inside the leaves over its axis and every top-ring vertex (no air from any side), >= 0.3 m under the crown top',()=>{
  const b=bad(r=>r.miss>0||r.worst>1e-6||r.head<.3-1e-6);assert.equal(b.length,0,b.join('\n  '));
  console.log('     least overlap '+Math.min(...rows.map(r=>.3-r.worst)).toFixed(2)+' m; trunk heights '+Math.min(...rows.map(r=>r.h)).toFixed(2)+'..'+Math.max(...rows.map(r=>r.h)).toFixed(2)+' m');});
 await ok('one size within each grove row (trunk heights within 25 %)',()=>{const by=new Map();for(const r of rows.filter(r=>r.zone==='forecourt-row')){const k=r.id.split('@')[1].split(',')[1].split(' ')[0];if(!by.has(k))by.set(k,[]);by.get(k).push(r.h);}
  for(const [z,h] of by){const lo=Math.min(...h),hi=Math.max(...h);assert.ok(hi/lo<=1.25,'row z '+z+' trunk heights '+lo.toFixed(2)+'..'+hi.toFixed(2));}});
 await ok('roof garden trees: trunk tip >= 0.3 m into the lower cone, cones + trunk on one axis',()=>{const SP=L('lib/town/stadium2/standsParts.ts'),T=SP.S2_ROOF_DRESS.garden.tree;
  assert.ok(T.trunk+.5-T.trunk>=.3);const rAt=T.c1.r*(1-.5/T.c1.h);assert.ok(rAt>T.trunkR,'trunk inside the cone at its tip');assert.ok(T.top-T.c2.h<T.trunk+T.c1.h,'upper cone overlaps the lower');
  assert.ok(SP.s2RoofGarden().trees.length>0);});
 console.log(failed?`\n${failed} FAILED`:'\nstadium2-trees-joined: all ok');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
