// detail-budget (Dec 2 2026): the clear window with lag_ocean / lag_seabed / lag_shallows ON (their defaults) on a phone, against the
// real modules (summit harness): the ocean stays opaque (frame) with a blended hole over the see-through strip, the seabed draws only
// the cells under it, swimming (another blend holder) brings the whole bed back, closing restores the full plane; the phone window is
// the tier-1 size. tests/clear-window.cjs pins the switches-off behaviour. Run: node tests/detail-budget-window.cjs
const assert=require('node:assert/strict');
const {createLoader}=require('./summit-harness.cjs');
const T=require('three');
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
globalThis.window??={location:{search:''},matchMedia:()=>({matches:true}),devicePixelRatio:3};
const load=createLoader();
const WS=load('lib/graphics/waterSurface.ts'),SC=load('lib/graphics/swimClear.ts'),CW=load('lib/town/water/clearWindow.ts');
const scene=new T.Scene(),mat=new T.MeshStandardMaterial();WS.patchOceanMaterial(mat);
const g=new T.PlaneGeometry(2100,1700),ocean=new T.Mesh(g,mat);ocean.rotation.x=-Math.PI/2;ocean.position.set(350,-.43,-90);ocean.name='surrounding-ocean';scene.add(ocean);scene.updateMatrixWorld(true);
// a straight beach along x = 0 (sea at x > 0)
const field={distance:(x,z)=>x,lift:(x,z)=>x<=0?.6:-.5};
const win=CW.createClearWindow(scene,()=>field);
const step=(n,x,z,tier)=>{for(let i=0;i<n;i++)win.update(1/60,x,z,tier,false);};
const area=gg=>{const p=gg.getAttribute('position'),ix=gg.index.array;let a=0;for(let k=0;k<ix.length;k+=3){const [A,B,C]=[ix[k],ix[k+1],ix[k+2]];a+=((p.getX(B)-p.getX(A))*(p.getY(C)-p.getY(A))-(p.getX(C)-p.getX(A))*(p.getY(B)-p.getY(A)))/2;}return a;};
ok('on, phone, tier 0 at the beach: ocean opaque (frame), hole blended over the strip only, tier-1 window (B3), bed cut (A1)',()=>{
 step(80,5,3,0);const st=win.stats,hole=scene.getObjectByName('surrounding-ocean-hole');
 assert.equal(win.open,true);assert.equal(st.framed,true);assert.equal(mat.blending,T.NormalBlending,'the ocean keeps its opaque state');assert.equal(ocean.userData.oceanBlend||0,0,'the window holds no blend');
 assert(hole&&hole.visible);assert.equal(hole.material.blending,T.CustomBlending);
 assert.equal(st.radius,CW.CLEAR_TIERS[1].win+16,'B3: the phone window is the tier-1 size');
 const ha=area(hole.geometry);assert(ha>0&&ha<(2*st.winRadius)**2,'hole smaller than the window square: '+ha.toFixed(0));
 // the strip: see-through only for 0 < x < 26 / 0.85 (+ margins): the hole must not reach far out to sea
 const p=hole.geometry.getAttribute('position');const xs=[0,1,2,3].map(i=>p.getX(i)+350);assert(Math.max(...xs)<=26/.85+8*.71+3+8+1,'hole ends near the band: '+Math.max(...xs));assert(Math.min(...xs)<=-.6,'covers the waterline');
 assert(Math.abs(area(ocean.geometry)+ha-2100*1700)<1,'frame + hole = the plane');
 assert(st.bedDrawn>0&&st.bedDrawn<st.bedTriangles,'bed cut: '+st.bedDrawn+' of '+st.bedTriangles);
});
ok('swimming (another holder): the whole sea thins, so the whole bed draws; frame blended too',()=>{
 const swim=SC.createOceanBlend(scene);swim.hold();step(2,5,3,0);assert.equal(win.stats.bedDrawn,win.stats.bedTriangles);assert.equal(mat.blending,T.CustomBlending);
 swim.release();step(2,5,3,0);assert(win.stats.bedDrawn<win.stats.bedTriangles);assert.equal(mat.blending,T.NormalBlending);
});
ok('dive shoal near (divePreview, lag_ocean): its see-through joins the hole; the ocean stays opaque, no blend held; leaving restores',()=>{
 const DS=load('lib/town/water/diveSpots.ts'),DP=load('lib/graphics/divePreview.ts');const s0=DS.DIVE_SPOTS[0];WS.setDiveSpots([s0]);
 const dp=DP.createDivePreview(scene,()=>-3,undefined,[s0]);for(let i=0;i<120;i++)dp.update(1/60,s0.x,s0.z,0,true);
 const hole=scene.getObjectByName('surrounding-ocean-hole');assert.equal(ocean.userData.oceanBlend||0,0,'no whole-sea blend');assert.equal(mat.blending,T.NormalBlending);assert(hole.visible,'hole shown');
 const p=hole.geometry.getAttribute('position'),xs=[0,1,2].map(i=>p.getX(i)+350),zs=[0,1,2].map(i=>-p.getY(i)-90);assert(Math.min(...xs)<=s0.x&&Math.max(...xs)>=s0.x&&Math.min(...zs)<=s0.z&&Math.max(...zs)>=s0.z,'hole round the shoal');
 for(let i=0;i<120;i++)dp.update(1/60,s0.x+5000,s0.z,0,true);dp.dispose();WS.setDiveSpots([]);
});
ok('close (tier 4): hole hidden, the full plane, no blend held',()=>{
 step(80,5,3,4);const hole=scene.getObjectByName('surrounding-ocean-hole');assert.equal(win.open,false);assert.equal(hole.visible,false);assert(Math.abs(area(ocean.geometry)-2100*1700)<1);assert.equal(ocean.userData.oceanBlend||0,0);assert.equal(mat.blending,T.NormalBlending);
 win.dispose();assert.equal(ocean.geometry,g,'dispose restores the plane');
});
if(failed){console.log('DETAIL_BUDGET_WINDOW_FAIL '+failed);process.exit(1);}console.log('all ok');
