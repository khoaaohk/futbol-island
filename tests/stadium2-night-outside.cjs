#!/usr/bin/env node
// night-n3 (Dec 12 2026, NIGHT-SPEC N3 "outside at night"; owner's pictures N2 / N3 / N6): the land round the new bowl at night.
//  - the ORPHAN pools: with lag_stadium2 the old bowl's lamp sites + the old shop row's pool are not pooled (world.ts), switch off unchanged;
//  - a pool under EVERY real lamp of the stadium land (landscape + shuttle halts), and every glow spot on the terrace has a source within
//    2 m (a lamp, a shop's spill line, the globe; N2's gate / mouth spills on a gate axis or inside the bowl are allowed); none on an old lamp;
//  - the shop fronts' night colour (shopNightColor: white by day / Sunset, the S2N.shop lift x the R6 cap at night);
//  - the plaza's joints over the WHOLE plaza (south half incl.) + the border course along its edge, none in the global tile.
// Run: node tests/stadium2-night-outside.cjs   (builds the world twice in Node)
const assert=require('node:assert/strict'),path=require('path');
const base=path.resolve(__dirname,'..');
let failed=0;const ok=async(n,f)=>{try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const find=(scene,key)=>{let v=null;scene.traverse(o=>{if(v===null&&o.userData&&o.userData[key]!==undefined)v=o.userData[key];});return v;};
(async()=>{
 const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));
 const off=await loadIslandWorld(base,{search:'?look=comic'});
 const offSites=find(off.scene,'lampSites'),oldLamps=offSites.filter(s=>s.chunk==='stadium');
 const on=await loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'}),L=on.L;
 const onSites=find(on.scene,'lampSites'),land=find(on.scene,'s2Landscape'),shuttle=find(on.scene,'shuttle'),spots=find(on.scene,'regionGlowSpots')||[];
 const LS=L('lib/town/stadium2/landscape.ts'),Y=L('lib/town/stadium2/layout.ts'),GP=L('lib/town/stadium2/globe/placement.ts'),N=L('lib/town/stadium2/night.ts'),LB=L('lib/town/stadium2/landscapeBuild.ts');
 const WP=L('lib/town/westParkLayout.ts'),PW=L('lib/town/stadium2/perimeterWalk.ts');
 const lamps=[...land.boxes.filter(b=>b.kind==='lamp'),...shuttle.boxes.filter(b=>b.kind==='lamp')];

 await ok(`orphan pools: switch ON no old-bowl / old-shop pool (${onSites.filter(s=>s.chunk==='stadium').length}); switch OFF unchanged (${oldLamps.length} sites in chunk 'stadium', its pool mesh drawn)`,()=>{
  assert.ok(oldLamps.length>=10,'off: old stadium sites '+oldLamps.length);assert.ok(off.scene.getObjectByName('night-pool-chunk-stadium'),'off: the stadium pool chunk');
  assert.equal(onSites.filter(s=>s.chunk==='stadium').length,0);assert.equal(on.scene.getObjectByName('night-pool-chunk-stadium'),undefined);
  assert.equal(onSites.length,offSites.length-oldLamps.length,'on = off less the stadium chunk (nothing else moved)');});

 await ok(`every stadium-land lamp has its pool + halo (${lamps.length} lamps: ${land.lamps} land, ${lamps.length-land.lamps} shuttle halts)`,()=>{
  assert.ok(land.lamps>=10&&lamps.length>=land.lamps+3,'lamps '+land.lamps+' / '+lamps.length);const P=L('lib/town/stadium2/nightOutside.ts').LAMP_POOL;
  for(const l of lamps){const s=spots.find(g=>Math.hypot(g.x-l.x,g.z-l.z)<.05);assert.ok(s,`lamp (${l.x.toFixed(1)}, ${l.z.toFixed(1)}) has no pool`);
   assert.equal(s.r,P.r);assert.equal(s.halo,P.halo);assert.ok(s.y-s.floor>2.5&&s.y-s.floor<4.5,'halo at the head: '+(s.y-s.floor).toFixed(2));}});

 await ok('every glow spot on the stadium land has a source within 2 m (lamp, shop spill, globe; a gate axis / the bowl for N2); none on an old lamp',()=>{
  const G=GP.globePlace(),f=Y.s2Footprint(),stores=Y.s2Stores(),gates=Y.s2Gates(),bad=[];let n=0;
  const onLand=s=>LS.onS2Terrace(s.x,s.z,-2)||lamps.some(l=>Math.hypot(s.x-l.x,s.z-l.z)<2);
  for(const s of spots){if(!onLand(s))continue;n++;
   const lamp=lamps.some(l=>Math.hypot(s.x-l.x,s.z-l.z)<2),globe=Math.hypot(s.x-G.x,s.z-G.z)<2;
   const shop=stores.some(b=>{const ox=Math.sin(b.yaw),oz=-Math.cos(b.yaw),out=(s.x-b.window.x)*ox+(s.z-b.window.z)*oz,along=(s.x-b.window.x)*oz*-1+(s.z-b.window.z)*ox;return out>0&&out<LB.SHOP_SPILL.out+2&&Math.abs(along)<b.window.w/2+2;});
   const gate=gates.some(g=>{const dx=s.x-g.x,dz=s.z-g.z,out=dx*g.outX+dz*g.outZ,along=dx*g.alongX+dz*g.alongZ;return out>-1&&out<16&&Math.abs(along)<1;});
   const wash=L('lib/town/stadium2/nightOutside.ts').s2PerimPools().some(q=>Math.hypot(s.x-q.x,s.z-q.z)<.05)/* week-W3: under a Laws board washer */;
   const bowl=s.x>f.minX-1&&s.x<f.maxX+1&&s.z>f.minZ-1&&s.z<f.maxZ+1;
   if(!(lamp||globe||shop||gate||bowl||wash))bad.push(`spot (${s.x.toFixed(1)}, ${s.z.toFixed(1)}) r ${s.r}`);
   if(!lamp&&oldLamps.some(o=>Math.hypot(s.x-o.x,s.z-o.z)<3))bad.push(`spot on an old lamp (${s.x.toFixed(1)}, ${s.z.toFixed(1)})`);}
  assert.ok(n>=lamps.length+10+1,'spots on the land '+n);assert.deepEqual(bad,[]);
  const kinds={};for(const s of land.spots)kinds[s.kind]=(kinds[s.kind]||0)+1;assert.deepEqual(kinds,{globe:1,lamp:land.lamps,shop:2*LB.SHOP_SPILL.along.length,wash:L('lib/town/stadium2/nightOutside.ts').s2PerimPools().length});});

 await ok('shop fronts at night: white by Day / Sunset (night 0), the S2N.shop lift x the R6 cap at night, monotone, one material colour',()=>{
  const SF=L('lib/town/stadium2/nightOutside.ts');assert.equal(JSON.stringify(SF.shopNightColor(0)),'[1,1,1]');const top=SF.shopNightColor(1);
  top.forEach((c,i)=>assert.ok(Math.abs(c-(N.S2N.shop[i]*SF.SHOP_NIGHT.k))<1e-3,'channel '+i));assert.ok(top[0]>=top[1]&&top[1]>=top[2],'warm');
  for(let n=0;n<1;n+=.1){const a=SF.shopNightColor(n),b=SF.shopNightColor(n+.1);a.forEach((c,i)=>assert.ok(b[i]>=c));}
  assert.ok(SF.SHOP_NIGHT.k>0&&SF.SHOP_NIGHT.k<=2.5,'k at or under the measured R6-safe value (2.5: cream stripe 223 < 245)');});

 await ok('plaza joints over the WHOLE plaza (south half incl.): every open paving point within 3.6 m of a joint line; none in the global tile',()=>{
  const rest=LS.s2PlazaJointsRest(),dress=LS.s2PlazaJoints(),all=[...rest,...dress],G=GP.globePlace(),trails=WP.parkPathLines(),F=L('lib/town/stadium2Land.ts').S2_FORECOURT;
  assert.equal(rest.length,0,'ROUND3-R3: one grid (the dress), no baked rest joints');
  const d=(x,z,r)=>Math.hypot(Math.max(r.x0-x,0,x-r.x1),Math.max(r.z0-z,0,z-r.z1));const bad=[];let n=0,south=0;
  for(let x=-204;x<=-133;x+=1.5)for(let z=-145;z<=38;z+=1.5){if(!WP.onApron(x,z,-3)||PW.onS2Walk(x,z,1)||Math.hypot(x-G.x,z-G.z)<G.R+2||trails.some(p=>WP.segDistance(x,z,p)<WP.TRAIL_WIDTH/2+2))continue;
   if(x<F.minX&&z>F.minZ&&z<F.maxZ)continue;const CW=LS.FC_WALK;if(x>CW.minX-1&&x<CW.maxX+1&&z>CW.minZ-1&&z<CW.maxZ+1)continue;/* the central walk (its own bands) *//* the shop walk + its setting along the facade (benches, planters, lamps): no grid there today */
   if(G.kiosks.some(k=>Math.hypot(x-k.x,z-k.z)<3))continue;if(LS.inS2Court&&LS.inS2Court(x,z,1))continue;/* ROUND3-R3: the 5-a-side court is its own paint (lines), not jointed paving */n++;if(z>0)south++;if(!all.some(r=>d(x,z,r)<3.6))bad.push(x+','+z);}
  assert.ok(n>2000&&south>500,'samples '+n+' south '+south);assert.ok(bad.length<=n*.01,bad.length+' of '+n+' points far from a joint: '+bad.slice(0,8).join(' '));});

 await ok('the border course follows the plaza edge (inside the kerb) outside the global tile, off walks and trails',()=>{
  const plan=LS.s2LandscapePlan();assert.ok(plan.border.length>=8&&land.border===plan.border.length,'border pieces '+plan.border.length+' built '+land.border);let len=0;
  for(const b of plan.border){const [ax,az]=b.a,[bx,bz]=b.b,cx=(ax+bx)/2,cz=(az+bz)/2;len+=Math.hypot(bx-ax,bz-az);assert.ok(WP.onApron(cx,cz,0)&&!WP.onApron(cx,cz,-1.4)/* ROUND3-R3: continuous along the whole edge (the forecourt tile too: a west pack); 0.82 m in */,'on the edge band '+cx.toFixed(1)+','+cz.toFixed(1));}
  assert.ok(len>150,'border length '+len.toFixed(0));});

 console.log(failed?`\n${failed} FAILED`:'\nstadium2-night-outside: all ok');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
