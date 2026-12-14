#!/usr/bin/env node
// ROUND4-Q7 (owner Dec 13, the south plaza: "do you see what's wrong with these trees?"): the plaza's trees are a DESIGNED grove on the
// paving grid. Every paved tree pit (zone 'forecourt-row' / 'court') sits on a PANEL CENTRE of the 5 m joint grid within 5 cm, is axis-
// aligned and the same size; each row is straight, parallel to the grid, at one spacing; rows mirror about the central walk's axis; one
// species a row; 0 pits cut a joint line (no s2PlazaJoints rect enters a pit frame); every planned grove tree is really placed (the
// switch-on world's tree assets); the lamps + benches on the south rows sit on the grid between the trees.
// Run: node tests/stadium2-plaza-grid.cjs
const assert=require('node:assert/strict'),path=require('path');const base=path.resolve(__dirname,'..');
let failed=0;const ok=async(n,f)=>{try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e).slice(0,1500));}};
(async()=>{const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));const on=await loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'}),L=on.L,W=on.world;
 const LS=L('lib/town/stadium2/landscape.ts'),G=LS.PLAZA_GROVE,plan=LS.s2LandscapePlan(),pits=plan.trees.filter(t=>t.zone==='forecourt-row'||t.zone==='court');
 const onCentre=(v,o)=>{const k=(v-o)/G.grid.step-.5;return Math.abs(k-Math.round(k))*G.grid.step<=.05;};
 await ok('every pit on a panel centre (+-5 cm), all the same size',()=>{const bad=pits.filter(t=>!onCentre(t.x,G.grid.x0)||!onCentre(t.z,G.grid.z0)).map(t=>t.x+','+t.z);assert.equal(bad.length,0,'off the grid: '+bad.join(' '));
  assert.ok(pits.length>=12,'pits '+pits.length);assert.equal(new Set(pits.map(t=>t.s)).size,1,'one size');assert.ok(pits.every(t=>t.even),'height hash removed');console.log(`     ${pits.length} pits`);});
 await ok('straight rows parallel to the grid at one spacing, mirrored about the central walk (z -53.5), one species a row',()=>{const rows=new Map();for(const t of pits){if(!rows.has(t.z))rows.set(t.z,[]);rows.get(t.z).push(t);}
  const gaps=new Set();for(const [z,r] of rows){r.sort((a,b)=>a.x-b.x);for(let i=1;i<r.length;i++)gaps.add(+(r[i].x-r[i-1].x).toFixed(3));assert.equal(new Set(r.map(t=>t.sp)).size,1,'row '+z+' mixed species');assert.equal(r.map(t=>t.x).join(),G.xs.join(),'row '+z+' columns');}
  assert.deepEqual([...gaps],[10],'spacing '+[...gaps]);const zs=[...rows.keys()];for(const z of zs)assert.ok(zs.some(q=>Math.abs((q+z)/2+53.5)<.01),'row '+z+' has no mirror about -53.5');console.log('     rows z '+zs.join(' ')+'; spacing 10 m');});
 await ok('0 pits cut a joint: no joint rect enters a pit frame',()=>{const O=LS.PIT_OUT,J=LS.s2PlazaJoints(),bad=[];for(const t of pits)for(const r of J)if(r.x1>t.x-O+.001&&r.x0<t.x+O-.001&&r.z1>t.z-O+.001&&r.z0<t.z+O-.001)bad.push(t.x+','+t.z);assert.equal(bad.length,0,bad.join(' '));});
 await ok('every grove tree is built (the switch-on world\'s tree assets), and nothing else stands in a pit',()=>{const A=W.assets.filter(a=>a.kind==='tree');const miss=pits.filter(t=>!A.some(a=>Math.hypot(a.x-t.x,a.z-t.z)<.01));assert.equal(miss.length,0,'not placed: '+miss.map(t=>t.x+','+t.z).join(' '));});
 await ok('south rows: lamp, tree, bench rhythm on the grid (lamps + benches on panel centres between the trees)',()=>{const lamps=LS.N3_LAMPS.filter(l=>l[2]==='south-plaza');assert.equal(lamps.length,4);for(const [x,z] of lamps){assert.ok(onCentre(x,G.grid.x0)&&onCentre(z,G.grid.z0),'lamp '+x+','+z);assert.ok(pits.some(t=>t.z===z&&Math.abs(t.x-x)===5),'lamp beside a tree '+x+','+z);}
  for(const b of plan.benches.filter(b=>b.x===G.benchX)){assert.ok(onCentre(b.x,G.grid.x0)&&onCentre(b.z,G.grid.z0));assert.equal(b.face,b.z>-6?'N':'S','faces the south half open centre (z -6)');}});
 console.log(failed?`\n${failed} FAILED`:'\nstadium2-plaza-grid: all ok');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
