// The street vehicles' shapes (Dec 28 2026; owner: "the cars shapes are very basic. we need to polish that up more and make sure proportions are
// good too"). Holds the proportions of the drawn bodies, one table of sizes for everything that needs them, sound faces, the light body for afar and
// for the shadow, the football and its seat in the pickup, and lamps that glow at night only.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),T=require('three');
const {createLoader}=require('./summit-harness.cjs');const load=createLoader();
const V=load('lib/graphics/trafficVehicles.ts'),Z=load('lib/town/vehicleSizes.ts'),F=load('lib/graphics/football.ts');
/** the island's streets, as the traffic tests have them */
const island=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'traffic-junctions.cjs'),'utf8').match(/const island=(\[[^\n]*?\}\]);/)[1]);
let failed=0,passed=0;const ok=(name,fn)=>{try{fn();passed++;console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const all=V.CAR_STYLES.map((style,i)=>({style,i,size:Z.VEHICLE_SIZE[style],g:V.buildVehicleGeometry(style,V.CAR_PAINTS[i],{bedY:.8,coolerSeat:true,variant:V.CAR_VARIANTS[i]}),parked:V.buildVehicleGeometry(style,V.CAR_PAINTS[i],{variant:V.CAR_VARIANTS[i],parked:true})}));
/** the box round the corners a draw range uses, of the parts `keep` lets through */
const box=(g,[start,count]=[0,g.index.count],keep=()=>true)=>{const p=g.getAttribute('position'),part=g.getAttribute('aPart'),b=new T.Box3(),v=new T.Vector3();b.makeEmpty();for(let k=start;k<start+count;k++){const i=g.index.getX(k);v.fromBufferAttribute(p,i);if(keep(v,part?part.getW(i):0))b.expandByPoint(v);}return b;};

ok('proportions: real ones, shortened a little; the cabin is narrower than the body',()=>{
 for(const {style,i,size,g} of all){const near=g.userData.near,b=box(g,near),wheels=box(g,near,(_,p)=>p===V.PART.frontWheel||p===V.PART.rearWheel),body=box(g,near,(v,p)=>p===V.PART.body&&Math.abs(v.x)<size.w/2+.06),
   length=b.max.z-b.min.z,tyre=wheels.max.y-wheels.min.y,base=2*size.axle,pickup=style==='pickup',roof={hatch:1.49,sedan:1.42,taxi:1.56,wagon:1.44,van:1.92,jeep:1.74,pickup:1.79}[style];
  const share=base/length,wheel=tyre/roof,name=style+' '+i;
  assert(share>.55&&share<.68,`${name}: wheelbase ${share.toFixed(2)} of its length`);assert(wheel>.34&&wheel<.47,`${name}: a tyre ${wheel.toFixed(2)} of the roof's height`);
  assert(Math.abs(tyre-2*size.r)<.03&&Math.abs(wheels.min.y)<.03,`${name}: the tyre is the size it rolls at (${tyre.toFixed(2)} m) and stands on the road`);
  assert(length/roof>2.1&&length/roof<3.1,`${name}: ${(length/roof).toFixed(2)} times as long as high`);assert(pickup?length>4.6:length>3.6&&length<4.4,`${name}: ${length.toFixed(2)} m`);
  assert(body.max.y>roof-.02,name+' has its roof');}
 // the cabin is narrower than the body, and the screen leans
 for(const {style,g} of all){const n=g.userData.near,low=box(g,n,(v,p)=>p===0&&v.y<.8&&v.y>.5&&Math.abs(v.z)<1),high=box(g,n,(v,p)=>p===0&&v.y>1.3&&v.y<1.42&&Math.abs(v.z)<.9&&Math.abs(v.x)<.8);assert(high.max.x<low.max.x-.08,`${style}: roof ${high.max.x.toFixed(2)} in from the side ${low.max.x.toFixed(2)}`);}
});
ok('one table of sizes: the drawn body is inside its collision box (mirrors may stand out 8 cm), the light one has the same outline',()=>{
 for(const {style,i,size,g} of all){const n=box(g,g.userData.near),f=box(g,g.userData.far),name=style+' '+i;
  assert(n.max.x<=size.w/2+.08&&-n.min.x<=size.w/2+.08&&n.max.z<=size.l/2+.005&&-n.min.z<=size.l/2+.005&&n.min.y>=0&&f.min.y>=0,`${name}: ${JSON.stringify(n)}`);assert(n.max.z>size.l/2-.08&&-n.min.z>size.l/2-.08,`${name}: no air at the ends of the box`);
  assert(Math.abs(n.max.z-f.max.z)<.02&&Math.abs(n.min.z-f.min.z)<.04&&Math.abs(n.max.y-f.max.y)<.13,`${name}: near and far agree`);}
 const src=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8'),R=load('lib/town/truckRampPose.ts'),C=load('lib/town/movingCover.ts');
 assert.equal(R.TRUCK_AXLE,Z.VEHICLE_SIZE.pickup.axle,'the ramp pose stands on the drawn axles');assert.equal(C.COVER.cab,Z.PICKUP_CAB);
 const traffic=src('lib/graphics/streetTraffic.ts');assert(!/pickup\?(2\.1|4\.5|2\.25|1\.05)/.test(traffic),'no sizes of its own');
 // the circles that stand for the truck off the road cover its length, and a corner sticks out no more than a hand
 const {l,w}=Z.VEHICLE_SIZE.pickup,P=Z.TRUCK_PROBES,r=Z.TRUCK_PROBE_R;assert(Math.max(...P)+r>=l/2&&r>=w/2);for(let k=1;k<P.length;k++)assert(P[k]-P[k-1]<r,'no gap between them');assert(Math.hypot(w/2,l/2-Math.max(...P))-r<.45);
});
ok('sound faces: none inside out, none without area, normals of length one; near, far and parked under their counts',()=>{
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3(),m=new T.Vector3();
 for(const {style,i,g,parked} of all)for(const shape of [g,parked]){const p=shape.getAttribute('position'),q=shape.getAttribute('normal'),I=shape.index;
  for(let k=0;k<I.count;k+=3){const t=[I.getX(k),I.getX(k+1),I.getX(k+2)];a.fromBufferAttribute(p,t[0]);b.fromBufferAttribute(p,t[1]);c.fromBufferAttribute(p,t[2]);n.copy(b).sub(a).cross(m.copy(c).sub(a));const l=n.length();assert(l>1e-7,`${style} ${i}: a face without area at ${a.toArray()}`);
   for(const j of t){m.fromBufferAttribute(q,j);assert(Math.abs(m.length()-1)<1e-3);assert(m.dot(n)/l>-.02,`${style} ${i}: inside out at ${a.toArray().map(x=>x.toFixed(2))}`);}}}
 let far=0;for(const {style,i,g,parked} of all){const kind=style==='pickup'?'pickup':'car',{near,far:f}=g.userData;assert(near[0]===0&&f[0]===near[1]&&f[0]+f[1]===g.index.count,'the two bodies share the buffers');assert.deepEqual([g.drawRange.start,g.drawRange.count],[...near]);
  assert(near[1]/3<=V.VEHICLE_TRIANGLES.near[kind],`${style} ${i} near ${near[1]/3}`);assert(f[1]/3<=V.VEHICLE_TRIANGLES.far[kind],`${style} ${i} far ${f[1]/3}`);far+=f[1]/3;if(kind==='car')assert(V.triangleCount(parked)<=V.VEHICLE_TRIANGLES.parked.car,`${style} ${i} parked ${V.triangleCount(parked)}`);assert(!parked.getAttribute('aPart'));}
 assert(far<=4500,'all of them from afar: '+far);
});
ok('detail: the full body close by, the light one from afar without flicker at the edge, the light one for the shadow; one mesh, one material',()=>{
 const mesh=new T.Mesh(all[0].g,V.createVehicleMaterial().material),camera=new T.PerspectiveCamera(),{near,far}=mesh.geometry.userData;V.detailByDistance(mesh);
 const at=d=>{camera.position.set(0,0,d);camera.updateMatrixWorld();mesh.onBeforeRender(null,null,camera);return mesh.geometry.drawRange.start===far[0]&&mesh.geometry.drawRange.count===far[1]?'far':(assert.equal(mesh.geometry.drawRange.count,near[1]),'near');};
 assert(V.DETAIL.back<V.DETAIL.out);const edge=(V.DETAIL.back+V.DETAIL.out)/2;assert.deepEqual([at(5),at(edge),at(V.DETAIL.out+1),at(edge),at(V.DETAIL.back-1),at(edge)],['near','near','far','far','near','near']);
 mesh.onBeforeShadow();assert.equal(mesh.geometry.drawRange.start,far[0]);assert.equal(at(5),'near','the picture after the shadow has its own body');
 const src=fs.readFileSync(path.resolve(__dirname,'../lib/graphics/streetTraffic.ts'),'utf8');assert(src.includes('detailByDistance(body)'));
});
ok('the shadow is whole: seen from the sun, the faces turned away from it (all that a shadow pass draws) fill the light body\'s outline',()=>{
 const N=150,px=.05,all_=new Uint8Array(N*N),back=new Uint8Array(N*N),q=[[0,0],[0,0],[0,0]],w=new T.Vector3(),c=[new T.Vector3(),new T.Vector3(),new T.Vector3()],n=new T.Vector3(),e=new T.Vector3(),E=(a,b,x,y)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);
 for(const {style,i,g} of all){const p=g.getAttribute('position'),[start,count]=g.userData.far;
  for(const el of [15,35,60])for(let az=10;az<360;az+=50){const a=az*Math.PI/180,l=el*Math.PI/180,sun=new T.Vector3(Math.cos(l)*Math.sin(a),Math.sin(l),Math.cos(l)*Math.cos(a)),u=new T.Vector3(Math.cos(a),0,-Math.sin(a)),v=w.clone().crossVectors(sun,u);all_.fill(0);back.fill(0);
   for(let k=start;k<start+count;k+=3){for(let j=0;j<3;j++)c[j].fromBufferAttribute(p,g.index.getX(k+j));if(c.every(o=>o.y<.05))continue;/* the dark laid on the road casts nothing */
    n.subVectors(c[1],c[0]).cross(e.subVectors(c[2],c[0]));const away=n.dot(sun)<0;for(let j=0;j<3;j++)q[j]=[c[j].dot(u)/px+N/2,(c[j].dot(v)-.8)/px+N/2];const X=q.map(o=>o[0]),Y=q.map(o=>o[1]);
    for(let y=Math.max(0,Math.floor(Math.min(...Y)));y<=Math.min(N-1,Math.ceil(Math.max(...Y)));y++)for(let x=Math.max(0,Math.floor(Math.min(...X)));x<=Math.min(N-1,Math.ceil(Math.max(...X)));x++){const r=E(q[0],q[1],x+.503,y+.497),s=E(q[1],q[2],x+.503,y+.497),t=E(q[2],q[0],x+.503,y+.497);if(r>=0&&s>=0&&t>=0||r<=0&&s<=0&&t<=0){all_[y*N+x]=1;if(away)back[y*N+x]=1;}}}
   let A=0,L=0;for(let k=0;k<N*N;k++)if(all_[k]){A++;if(!back[k])L++;}assert(A*px*px>2&&L/A<.06,`${style} ${i}: ${(100*L/A).toFixed(1)}% of the shadow is open, sun at ${az}, ${el} up`);}}
});
ok('the football: twelve dark pentagons, twenty white hexagons, round; the truck\'s own one is seated in the bed, clear of the cab and of the rider',()=>{
 const g=F.footballGeometry(1),p=g.getAttribute('position'),c=g.getAttribute('color'),I=g.index,v=new T.Vector3(),seen=new Map();
 for(let k=0;k<I.count;k+=3){const i=I.getX(k);const key=c.getX(i)<.1?'dark':c.getX(i)>.8?'white':'seam';seen.set(key,(seen.get(key)??0)+1);}assert.equal(seen.get('dark'),12*10,'pentagons of ten faces');assert.equal(seen.get('white'),20*12,'hexagons of twelve');assert(seen.get('seam')>0);assert(I.count/3<=490,'triangles '+I.count/3);
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);assert(Math.abs(v.length()-1)<.01);}
 const {ball,point,front,back}=Z.PICKUP_BED;assert(ball.z+ball.r<=front-.03,'behind the cab');assert(point.z+.1<ball.z-ball.r,'the bed point is behind it');assert(point.z-.28+.27<ball.z-ball.r,'and so is a bean sitting there');assert(back<point.z-.28-.27,'who sits inside the bed');
 assert(ball.y-ball.r>.86,'on the floor of the bed');assert(ball.r*2>.9&&ball.r*2<1.8*.65,'a good size: about half as wide as the truck');
});
ok('the ball hunt\'s ball sits over the truck\'s and leans with it; lamps glow at night only',()=>{
 const ctx=new Proxy({measureText:t=>({width:t.length*20}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});global.document??={createElement:()=>({getContext:()=>ctx,width:0,height:0})};
 const S=load('lib/graphics/streetTraffic.ts').createStreetTraffic(new T.Scene(),[],island,[]);
 const car=S.cars[7];car.group.rotation.set(.12,1.1,-.05,'YXZ');car.group.position.set(5,.4,-7);car.group.updateMatrixWorld(true);const seat=S.ballSeat(7),want=new T.Vector3(0,Z.PICKUP_BED.ball.y,Z.PICKUP_BED.ball.z).applyMatrix4(car.group.matrixWorld);assert(seat.position.distanceTo(want)<1e-9&&seat.quaternion.angleTo(car.group.quaternion)<1e-9);
 const bed=S.bedPoint(7),b=new T.Vector3(0,Z.PICKUP_BED.point.y,Z.PICKUP_BED.point.z).applyMatrix4(car.group.matrixWorld);assert(b.distanceTo(new T.Vector3(bed.x,bed.y,bed.z))<1e-9,'the bed point is the table\'s');
 S.setTimeOfDay('day');assert(S.cars.every(c=>c.look.lamp.x===0&&c.look.lamp.y===0),'off by day');S.setTimeOfDay('sunset');assert(S.cars.every(c=>c.look.lamp.x===0&&c.look.lamp.y===0),'and at sunset');S.setTimeOfDay('night');assert(S.cars.every(c=>c.look.lamp.x>1&&c.look.lamp.y>.4));S.dispose();
 const hunt=fs.readFileSync(path.resolve(__dirname,'../lib/graphics/coinHunt.ts'),'utf8'),town=fs.readFileSync(path.resolve(__dirname,'../components/Town.tsx'),'utf8');assert(hunt.includes('const SEATED=PICKUP_BED.ball.r*1.04/BALL')&&town.includes('streetTraffic.ballSeat(index)'));
 // the hunt's ball hides the truck's: its flat panels lie outside the other's corners
 const outer=F.footballGeometry(Z.PICKUP_BED.ball.r*1.04),q=outer.getAttribute('position'),I=outer.index,a=new T.Vector3(),d=new T.Vector3(),e=new T.Vector3(),n=new T.Vector3();let least=9;
 for(let k=0;k<I.count;k+=3){a.fromBufferAttribute(q,I.getX(k));d.fromBufferAttribute(q,I.getX(k+1));e.fromBufferAttribute(q,I.getX(k+2));n.copy(d).sub(a).cross(e.clone().sub(a)).normalize();least=Math.min(least,Math.abs(n.dot(a)));}assert(least>Z.PICKUP_BED.ball.r,`${least.toFixed(3)} m against ${Z.PICKUP_BED.ball.r}`);
});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('vehicle-shapes: '+passed+' checks passed');
