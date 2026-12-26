// The seabed's apron (lag_bedapron, lib/town/water/bedApron.ts, Dec 22 2026; owner: "something wrong with the water with the orange
// color in the water"): random coasts, cameras and headings; every line of sight that enters the water where the sea is see-through must
// end on what the clear window really draws (the sheet's cells + the apron), never on the sky's background. The same rays miss with the
// switch off, so the test sees the old fault. Run: node tests/bed-apron.cjs
const assert=require('node:assert/strict');
const {createLoader}=require('./summit-harness.cjs');
const T=require('three');
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
let seed=7;const rnd=(a=0,b=1)=>{seed=(seed*16807)%2147483647;return a+(b-a)*seed/2147483647;};
const SY=-.42;
function world(query,phone){
 globalThis.window={location:{search:query},matchMedia:()=>({matches:phone}),devicePixelRatio:phone?3:1};
 const load=createLoader(),WS=load('lib/graphics/waterSurface.ts'),CW=load('lib/town/water/clearWindow.ts'),SC=load('lib/graphics/swimClear.ts'),UW=load('lib/town/fishing/underwater.ts');
 const scene=new T.Scene(),mat=new T.MeshStandardMaterial();WS.patchOceanMaterial(mat);
 const ocean=new T.Mesh(new T.PlaneGeometry(2100,1700),mat);ocean.rotation.x=-Math.PI/2;ocean.position.set(350,-.43,-90);ocean.name='surrounding-ocean';ocean.renderOrder=.4;scene.add(ocean);scene.updateMatrixWorld(true);
 // coasts: straight, a bay, a headland
 let coast=0;const field={distance:(x,z)=>coast===0?x:coast===1?90-Math.hypot(x-90,z):Math.hypot(x+60,z)-60,lift(x,z){return this.distance(x,z)<=0?.6:-.5;}};
 const win=CW.createClearWindow(scene,()=>field),cam=new T.PerspectiveCamera(55,1.8,.1,4000);
 return {WS,CW,SC,UW,scene,ocean,win,cam,field,load,setCoast:c=>{coast=c;}};
}
/** What the GPU draws: the index range, with the vertex shader's drop on the sheet. */
function drawn(w){const g=w.win.bed.geometry,p=g.getAttribute('position'),o=w.win.bed.position,n=p.count,v=[];
 for(let i=0;i<n;i++){const x=p.getX(i)+o.x,z=p.getZ(i)+o.z;let y=p.getY(i);if(y>-.01)y-=w.UW.uwDepthAt(w.field.distance(x,z),4.2);v.push(new T.Vector3(x,y+o.y,z));}
 return {v,ix:g.index.array,n:g.drawRange.count};}
const hit=new T.Vector3();
const seen=(D,ray)=>{for(let k=0;k<D.n;k+=3)if(ray.intersectTriangle(D.v[D.ix[k]],D.v[D.ix[k+1]],D.v[D.ix[k+2]],true,hit))return true;return false;};// true = front faces only, as drawn
function shoot(w,swim){let rays=0,miss=0;
 const clear=swim?w.SC.createSwimClear(w.scene,{hole:true}):null;
 for(let c=0;c<36;c++){w.setCoast(c%3);const px=c%3===1?rnd(-2,14):rnd(-12,14),pz=rnd(-25,25),h=[.7,1.6,4,12,23,33][c%6],a=rnd(0,6.283);
  w.cam.position.set(px-Math.sin(a)*h*.8,SY+h,pz-Math.cos(a)*h*.8);w.cam.lookAt(px+Math.sin(a)*rnd(4,60),SY,pz+Math.cos(a)*rnd(4,60));w.cam.updateMatrixWorld(true);
  for(let i=0;i<150;i++){w.win.update(1/30,px,pz,0,false,w.cam);clear?.update(1/30,px,pz,0,1,1.6,-.43,1,null);}
  const D=drawn(w),U=w.WS.CLEAR_WIN_UNIFORMS.uClearWin.value,ray=new T.Ray(w.cam.position.clone(),new T.Vector3());
  for(let i=0;i<500;i++){const x=U.x+rnd(-1,1)*U.w,z=U.y+rnd(-1,1)*U.w,r=Math.hypot(x-U.x,z-U.y),d=w.field.distance(x,z);
   const inWin=r<U.w*.985&&d>-.4&&d*w.WS.clearWinK(x,z)<25.8,inSwim=swim&&Math.hypot(x-px,z-pz)<w.SC.SWIM_HOLE.half-2&&d>0;if(!inWin&&!inSwim)continue;
   ray.direction.set(x,SY,z).sub(ray.origin).normalize();rays++;if(!seen(D,ray))miss++;}}
 clear?.dispose();return {rays,miss};}
for(const [name,q,phone] of [['desktop','',false],['phone (tier-1 window)','',true],['lag_seabed=0','?lag_seabed=0',false],['lag_ocean=0','?lag_ocean=0',false],['lag_ocean=0&lag_seabed=0','?lag_ocean=0&lag_seabed=0',true]])
 ok('no line of sight through the clear water meets nothing: '+name,()=>{const s=seed,on=shoot(world(q,phone),false);assert(on.rays>2000,'rays '+on.rays);assert.equal(on.miss,0,on.miss+' of '+on.rays+' rays miss');
  seed=s;const off=shoot(world(q+(q?'&':'?')+'lag_bedapron=0',phone),false);assert(off.miss>50,'the old fault shows with the switch off: '+off.miss);console.log('     '+on.rays+' rays, 0 miss; switch off: '+off.miss+' miss');});
ok('swimming (the swim disc is part of the hole)',()=>{const r=shoot(world('',true),true);assert(r.rays>2000);assert.equal(r.miss,0,r.miss+' of '+r.rays);});
// Dec 26 2026: phones throw away the numbers of a shape twelve seconds after its upload if nobody has written to it since (geometryCopies.ts). Whoever stood near the
// coast for twelve seconds before the first clear water was drawn lost the apron's numbers for good: it stayed where it was, and a pale bar (at sunset an orange one)
// with a straight edge lay on the sea off the west beach again.
ok('the phones\' memory pass leaves the sheet and its apron their numbers',()=>{const w=world('',true),G=w.load('lib/graphics/geometryCopies.ts');G.installUploadMarks();
 w.scene.traverse(o=>{const g=o.geometry;if(g)for(const x of [...Object.values(g.attributes),g.index])if(x&&x.onUploadCallback)x.onUploadCallback();});
 G.freeGeometryCopies(w.scene,[],performance.now()+13000);assert(G.geometryFreeStats.freedAttributes>0,'the pass freed something else');
 const r=shoot(w,false);assert(r.rays>2000);assert.equal(r.miss,0,r.miss+' of '+r.rays);});
ok('cost: 16 triangles in the sheet\'s own mesh, buffers written only when the drawn cells change; drawn between frame and hole; gone under water and when shut',()=>{
 const w=world('',true),g=w.win.bed.geometry,step=(x,z,n=1,t=0)=>{for(let i=0;i<n;i++)w.win.update(1/30,x,z,t,false,w.cam);};
 w.cam.position.set(0,4,0);w.cam.lookAt(20,SY,20);w.cam.updateMatrixWorld(true);step(5,3,200);
 const st=w.win.stats,hole=w.scene.getObjectByName('surrounding-ocean-hole');assert.equal(st.apron,16);assert.equal(g.drawRange.count,(st.bedDrawn+16)*3);assert(st.bedDrawn<st.bedTriangles);
 const v=[g.index.version,g.getAttribute('position').version];step(5,3,300);assert.deepEqual([g.index.version,g.getAttribute('position').version],v,'nothing uploaded while the window rests');
 assert(w.win.bed.renderOrder>w.ocean.renderOrder&&w.win.bed.renderOrder<hole.renderOrder,'order');
 const b=w.SC.createOceanBlend(w.scene);b.hold();step(5,3,2);assert(w.win.bed.renderOrder<w.ocean.renderOrder,'under a blended sea the bed draws before it');assert.equal(w.win.stats.bedDrawn,st.bedTriangles);b.release();step(5,3,2);
 w.ocean.material.depthWrite=false;step(5,3,2);assert(w.win.bed.renderOrder<w.ocean.renderOrder,'a sea without depth (fishing): the bed draws before it');w.ocean.material.depthWrite=true;step(5,3,2);assert(w.win.bed.renderOrder>w.ocean.renderOrder);
 w.cam.position.y=SY-1;w.cam.updateMatrixWorld(true);step(5,3);assert.equal(w.win.stats.apron,0);assert.equal(g.drawRange.count,w.win.stats.bedDrawn*3);
 w.cam.position.y=4;w.cam.updateMatrixWorld(true);step(5,3);assert.equal(w.win.stats.apron,16);
 step(5,3,200,4);assert.equal(w.scene.getObjectByName('clear-water-window').visible,false);
});
if(failed){console.log('BED_APRON_FAIL '+failed);process.exit(1);}console.log('all ok');
