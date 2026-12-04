// swim-hole (Dec 3 2026, lag_swimhole, _recovery-nov20/SWIM-HOLE-DEC3.md): while swimming the ocean stays OPAQUE (frame) and only a
// small blended hole round the swim disc draws blended; the hole follows the swimmer (and the dive view's slid disc centre), always
// holds the whole disc, fades with the existing disc ease, restores the full plane on exit; the clear window's seabed draws only the
// cells under the see-through parts (not the whole sheet); default OFF = the old whole-sea blend. Run: node tests/swim-hole.cjs
const assert=require('node:assert/strict'),fs=require('node:fs');
const {createLoader}=require('./summit-harness.cjs');
const T=require('three');
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
globalThis.window??={location:{search:'?lag_swimhole=1'},matchMedia:()=>({matches:true}),devicePixelRatio:3};
const load=createLoader();
const L=load('lib/lagSwitches.ts'),WS=load('lib/graphics/waterSurface.ts'),SC=load('lib/graphics/swimClear.ts'),CW=load('lib/town/water/clearWindow.ts');
const U=WS.SWIM_CLEAR_UNIFORMS,R=WS.SWIM_CLEAR.radius;
const mkScene=(segs=1)=>{const scene=new T.Scene(),mat=new T.MeshStandardMaterial();WS.patchOceanMaterial(mat);
 const ocean=new T.Mesh(new T.PlaneGeometry(2100,1700,segs,segs),mat);ocean.rotation.x=-Math.PI/2;ocean.position.set(350,-.43,-90);ocean.name='surrounding-ocean';scene.add(ocean);scene.updateMatrixWorld(true);return {scene,mat,ocean};};
const snap=(mat,o)=>({blending:mat.blending,blendSrc:mat.blendSrc,blendDst:mat.blendDst,blendSrcAlpha:mat.blendSrcAlpha,depthWrite:mat.depthWrite,transparent:mat.transparent,order:o.renderOrder});
// the hole quad's world rectangle (ocean local x, y -> world x = 350 + x, z = -90 - y)
const holeRect=hole=>{const p=hole.geometry.getAttribute('position'),xs=[],zs=[];for(let i=0;i<4;i++){xs.push(350+p.getX(i));zs.push(-90-p.getY(i));}return {x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)};};
const holds=(r,x,z,rad)=>x-rad>=r.x0-1e-6&&x+rad<=r.x1+1e-6&&z-rad>=r.z0-1e-6&&z+rad<=r.z1+1e-6;
const area=gg=>{const p=gg.getAttribute('position'),ix=gg.index.array;let a=0;for(let k=0;k<ix.length;k+=3){const [A,B,C]=[ix[k],ix[k+1],ix[k+2]];a+=((p.getX(B)-p.getX(A))*(p.getY(C)-p.getY(A))-(p.getX(C)-p.getX(A))*(p.getY(B)-p.getY(A)))/2;}return a;};

ok('switch: lag_swimhole default ON (Dec 4 2026 push 10), &lag_swimhole=0 off, lag=0 off; not in LAG_DEFAULT_OFF; wired in swimClear / clearWindow / Town',()=>{
 assert.equal(L.lagOn('swimhole',''),true);assert.equal(L.lagOn('swimhole','?lag_swimhole=0'),false);assert.equal(L.lagOn('swimhole','?lag_swimhole=1'),true);assert.equal(L.lagOn('swimhole','?lag_swimhole=1&lag=0'),false);
 assert(!L.LAG_DEFAULT_OFF.includes('swimhole'));
 const sc=fs.readFileSync('lib/graphics/swimClear.ts','utf8');assert.match(sc,/holeOn=opts\.hole\?\?lagOn\('swimhole'\)/);assert.match(sc,/frame\.set\(hr,'swim'\)/);
 const cw=fs.readFileSync('lib/town/water/clearWindow.ts','utf8');assert.match(cw,/oceanFrame\?\.part\('swim'\)/);
 const town=fs.readFileSync('components/Town.tsx','utf8');assert.match(town,/SWIM_CLEAR_UNIFORMS\.uSwimXZ\.value\.set\(px\+dx\*k,pz\+dz\*k\);swimClear\.holeAt\(px\+dx\*k,pz\+dz\*k\);/);
 assert.match(town,/if\(lagOn\('ocean'\)\|\|lagOn\('swimhole'\)\)oceanFrameFor\(scene\)\.prepare\(\);/);
});
ok('swimHoleRect: snapped, and the square always holds the whole disc (any position)',()=>{
 assert(SC.SWIM_HOLE.half-SC.SWIM_HOLE.snap*Math.SQRT2/2>R,'half covers radius + the snap offset');
 let seed=3;for(let i=0;i<5000;i++){seed=(seed*16807)%2147483647;const x=(seed%200000)/100-1000;seed=(seed*16807)%2147483647;const z=(seed%200000)/100-1000;
  const r=SC.swimHoleRect(x,z);assert(holds(r,x,z,R),'disc outside the hole at '+x+','+z);assert(Math.abs(r.x1-r.x0-2*SC.SWIM_HOLE.half)<1e-6);
  assert(Math.abs(((r.x0+r.x1)/2)/SC.SWIM_HOLE.snap-Math.round((r.x0+r.x1)/2/SC.SWIM_HOLE.snap))<1e-9,'snapped centre');}
});
ok('on: ocean stays opaque + early, hole blended round the swimmer, follows a swim path, eased in (no pop)',()=>{
 const {scene,mat,ocean}=mkScene(),before=snap(mat,ocean),clear=SC.createSwimClear(scene);// window query: ?lag_swimhole=1
 const body=[{material:{beanUniforms:{beanUnder:{value:0}}}}];
 clear.update(1/60,40,-20,0,1,1.6,-.43,1,body);
 assert.equal(clear.framed,true);assert.equal(clear.open,true);assert.deepEqual(snap(mat,ocean),before,'the ocean keeps its opaque state and order');assert.equal(ocean.userData.oceanBlend||0,0,'no whole-sea blend');
 assert(U.uSwimClear.value>0&&U.uSwimClear.value<.1,'the disc eases in from alpha 1: '+U.uSwimClear.value);
 const hole=scene.getObjectByName('surrounding-ocean-hole');assert(hole&&hole.visible);assert.equal(hole.material.blending,T.CustomBlending);assert(hole.renderOrder>=.25,'hole drawn late, like the old blended ocean');
 assert(holds(holeRect(hole),40,-20,R));assert(Math.abs(area(ocean.geometry)+area(hole.geometry)-2100*1700)<1,'frame + hole = the plane');
 assert(area(hole.geometry)<=(2*SC.SWIM_HOLE.half)**2+1e-6,'small hole: '+area(hole.geometry));
 // a swim path: 600 frames at 1.6 m/s, curving; the hole holds the disc in every frame
 let x=40,z=-20,a=0;for(let i=0;i<600;i++){a+=.01;x+=Math.cos(a)*1.6/60;z+=Math.sin(a)*1.6/60;clear.update(1/60,x,z,a,1,1.6,-.43,1,body);assert(holds(holeRect(hole),x,z,R),'frame '+i);}
 assert.equal(U.uSwimClear.value,1);assert.equal(mat.blending,T.NormalBlending);
 // the dive view slides the disc centre toward the camera: the hole follows the slid centre, and does not flip back every frame
 for(let i=0;i<10;i++){clear.update(1/60,x,z,a,1,1.6,-.43,1,body,.5);clear.holeAt(x+7,z-3);U.uSwimXZ.value.set(x+7,z-3);assert(holds(holeRect(hole),x+7,z-3,R),'dive '+i);}
 const pos=hole.geometry.getAttribute('position'),v0=pos.version;clear.update(1/60,x,z,a,1,1.6,-.43,1,body,.5);assert.equal(pos.version,v0,'update keeps the slid hole (no flip)');clear.holeAt(x+7,z-3);
 // exit: eased out, then the full plane (hole hidden), every flag as before
 for(let i=0;i<40;i++)clear.update(1/60,x,z,a,0,1.6,-.43,1,body);
 assert.equal(clear.open,false);assert.equal(clear.framed,false);assert.equal(hole.visible,false);assert.deepEqual(snap(mat,ocean),before);assert.equal(U.uSwimClear.value,0);
 clear.update(1/60,x,z,a,1,1.6,-.43,1,body);assert.equal(clear.framed,true);clear.dispose();assert.equal(hole.visible,false);assert.deepEqual(snap(mat,ocean),before);
});
ok('off (default) and fallbacks: whole-sea blend as before',()=>{
 {const {scene,mat}=mkScene(),c=SC.createSwimClear(scene,{hole:false});c.update(1/60,40,-20,0,1,1.6,-.43,1,null);assert.equal(c.framed,false);assert.equal(mat.blending,T.CustomBlending);assert.equal(scene.getObjectByName('surrounding-ocean-hole'),undefined,'no frame built');c.dispose();assert.equal(mat.blending,T.NormalBlending);}
 // an ocean the frame cannot take (segmented plane): blends the whole sea, restores on exit
 {const {scene,mat}=mkScene(4),c=SC.createSwimClear(scene,{hole:true});c.update(1/60,40,-20,0,1,1.6,-.43,1,null);assert.equal(c.framed,false);assert.equal(mat.blending,T.CustomBlending);for(let i=0;i<40;i++)c.update(1/60,40,-20,0,0,1.6,-.43,1,null);assert.equal(mat.blending,T.NormalBlending);}
 // another holder blends the whole sea (clear window with lag_ocean=0): the frame + hole are blended too, release restores opaque
 {const {scene,mat}=mkScene(),c=SC.createSwimClear(scene,{hole:true}),w=SC.createOceanBlend(scene);c.update(1/60,40,-20,0,1,1.6,-.43,1,null);w.hold();assert.equal(mat.blending,T.CustomBlending);w.release();assert.equal(mat.blending,T.NormalBlending);assert.equal(c.framed,true);c.dispose();}
});
ok('seabed: swimming at the beach draws only the cells under the window + swim hole (was: the whole sheet)',()=>{
 const {scene,mat}=mkScene(),field={distance:(x,z)=>x,lift:(x,z)=>x<=0?.6:-.5};
 const win=CW.createClearWindow(scene,()=>field),clear=SC.createSwimClear(scene,{hole:true});
 const run=(n,x,z,w)=>{for(let i=0;i<n;i++){win.update(1/60,x,z,0,false);clear.update(1/60,x,z,0,w,1.6,-.43,1,null);}};
 run(80,5,3,0);const idle=win.stats.bedDrawn;assert(idle>0&&idle<win.stats.bedTriangles);
 run(80,5,3,1);const st=win.stats;assert.equal(mat.blending,T.NormalBlending,'ocean opaque while swimming');assert.equal(scene.getObjectByName('surrounding-ocean').userData.oceanBlend||0,0);
 assert(st.bedDrawn>=idle&&st.bedDrawn<st.bedTriangles,'bed cut while swimming: '+st.bedDrawn+' of '+st.bedTriangles);
 // the cells drawn cover the swim hole (+ margin): the rows / columns span the hole's square
 const c=CW.CLEAR_BED.cell,h=CW.CLEAR_BED.half,cx=st.center[0],cz=st.center[1],n=Math.round(2*h/c);
 const sw=SC.swimHoleRect(5,3),cols=Math.min(n-1,Math.floor((sw.x1+12-cx+h)/c))-Math.max(0,Math.floor((sw.x0-12-cx+h)/c))+1,rows=Math.min(n-1,Math.floor((sw.z1+12-cz+h)/c))-Math.max(0,Math.floor((sw.z0-12-cz+h)/c))+1;
 assert(st.bedDrawn>=cols*rows*2,'covers the hole: '+st.bedDrawn+' >= '+cols*rows*2);
 // old path (no hole): the whole sheet while swimming
 const B=mkScene(),win2=CW.createClearWindow(B.scene,()=>field),old=SC.createSwimClear(B.scene,{hole:false});
 for(let i=0;i<80;i++){win2.update(1/60,5,3,0,false);old.update(1/60,5,3,0,1,1.6,-.43,1,null);}assert.equal(win2.stats.bedDrawn,win2.stats.bedTriangles);
 clear.dispose();win.dispose();old.dispose();win2.dispose();
});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('swim-hole: all passed');
