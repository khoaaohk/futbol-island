// The white track on the wave (Dec 27 2026): it begins at the board's tail, whichever way the board points, and runs on without a gap. node tests/surf-wake.cjs
const assert=require('assert'),{load}=require('../scripts/surf/bundle.cjs');
const W=load('lib/surf/waveShape.ts'),{createRideSim}=load('lib/surf/rideSim.ts'),{SurfTrail}=load('lib/surf/surfTrail.ts');
let n=0;const ok=(name,f)=>{const t=Date.now(),r=f();n++;console.log('ok',name,r===undefined?'':JSON.stringify(r),Date.now()-t+' ms');};
/** A ride that turns up and down the face; `see(trail, state)` after every picture in which the board lays its track (as rideHost.ts does). */
const ride=(dir,level,see)=>{const sim=createRideSim({seed:5,level,spec:{...W.WAVE_PRESETS[level?'green':'puddle'],dir}}),S=sim.state,uRun={value:{x:0,y:0}};let T=null,of=null;
 for(let i=0;i<60*60;i++){const o={x:0,y:0,hold:false};if(S.phase==='sit'||S.phase==='paddle')o.hold=!S.letGo&&S.eta<2.6&&S.eta>.05;else if(S.phase==='ride')o.y=Math.sin(S.rideTime*2.6);sim.step(o);sim.step(o);if(S.phase!=='ride'){T=null;continue;}
  if(!T||of!==S.spec){of=S.spec;T=new SurfTrail({uRun},S.spec);}if(S.inTunnel||S.D<-.5){T.lift();continue;}
  uRun.value.y=(S.seaX%96+96)%96;T.pushBoard(S);T.update(S.waveTime);if(T.mesh.visible)see(T,S);}};
ok('it begins at the tail',()=>{const out={};for(const level of [0,1,2])for(const dir of [1,-1]){let worst=0,sum=0,k=0;ride(dir,level,(T,S)=>{const p=T.mesh.geometry.getAttribute('position').array,d=Math.hypot((p[0]+p[3])/2-(S.pos.x-.92*S.nose.x),(p[1]+p[4])/2-(S.pos.y-.92*S.nose.y),(p[2]+p[5])/2-(S.pos.z-.92*S.nose.z));worst=Math.max(worst,d);sum+=d;k++;});
  assert(k>500,'too few pictures '+k);assert(sum/k<.14,`size ${level}, ${dir}: ${(sum/k).toFixed(2)} m off the tail`);assert(worst<.42,`size ${level}, ${dir}: ${worst.toFixed(2)} m off the tail`);out[level+(dir>0?' right':' left')]=[+(sum/k).toFixed(2),+worst.toFixed(2)];}return out;});
ok('no hole in it while the board stays on the water',()=>{let gap=0,k=0;ride(1,1,(T,S)=>{if(S.rideTime<2)return;const a=T.mesh.geometry.getAttribute('aWake').array,m=T.mesh.geometry.drawRange.count/6;for(let i=1;i<Math.min(m,8);i++){k++;if(!(a[i*8+2]>0))gap++;}});assert(k>1000);assert(gap/k<.02,'broken near the board in '+gap+' of '+k);return{broken:gap,of:k};});
ok('the picture of the foam is laid along real metres, not drawn out by a fast board',()=>{const l=[];ride(1,1,(T,S)=>{const g=T.mesh.geometry,p=g.getAttribute('position').array,w=g.getAttribute('aWake').array,m=g.drawRange.count/6;for(let i=2;i<Math.min(m,30);i++){if(!(w[i*8+2]>0&&w[i*8-6]>0))continue;const at=k=>[(p[k*6]+p[k*6+3])/2,(p[k*6+1]+p[k*6+4])/2,(p[k*6+2]+p[k*6+5])/2],a=at(i-1),b=at(i),d=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);if(d>.05)l.push(Math.abs(w[i*8-5]-w[i*8+3])/d);}});
 l.sort((a,b)=>a-b);const at=q=>+l[Math.floor(q*(l.length-1))].toFixed(2),out={pieces:l.length,'10 %':at(.1),half:at(.5),'90 %':at(.9)};assert(l.length>3000,JSON.stringify(out));assert(at(.1)>.5&&at(.9)<1.1,JSON.stringify(out));return out;});
const T=require('three');
ok('a jump never paints a bridge, even with the ring full and the clock wrapping',()=>{
 const uRun={value:{y:95.8}},trail=new SurfTrail({uRun},W.WAVE_PRESETS.green),g=trail.mesh.geometry;
 const p=g.attributes.position,w=g.attributes.aWake;
 for(let i=0;i<100;i++){
  const t=i/30;uRun.value.y=(95.8+t*.12)%96;
  trail.push(4+.2*i,.8,.8);trail.update(t);
 }
 assert.equal(g.drawRange.count,71*6);
 trail.lift();trail.push(24,.8);trail.update(100/30);
 assert.equal(w.getZ(0),0);assert.equal(w.getZ(2),0);
 trail.push(24.2,.8);trail.update(101/30);
 assert(w.getZ(0)>0);assert.equal(w.getZ(2),0);assert.equal(w.getZ(4),0);
 assert.equal(g.attributes.position,p);assert.equal(g.attributes.aWake,w);
 assert(p.array.every(Number.isFinite));assert(w.array.every(Number.isFinite));
 assert.equal(trail.mesh.material.fragmentShader.match(/texture2D\(/g).length,2);
 trail.update(10);assert.equal(trail.mesh.visible,false);
 trail.dispose();
});
ok('the three bubble streams start at the swept fin tips under a tilted board',()=>{
 const {finTip,FINS}=load('lib/surf/boardFins.ts'),{boardGeometry}=load('lib/surf/rideSurfer.ts');
 const g=boardGeometry(),p=g.getAttribute('position'),mount=new T.Object3D(),tip=new T.Vector3(),expect=new T.Vector3();
 const duck=load('lib/surf/duckWater.ts'),fizz=duck.createFizz(duck.duckUniforms(load('lib/surf/surfLight.ts').surfUniforms()),30,20);
 assert.equal(FINS.length,3);assert.equal(fizz.points.geometry.attributes.position.count,30+20+44);
 for(let i=0;i<FINS.length;i++){
  const base=g.userData.body+i*6;
  const local=new T.Vector3().fromBufferAttribute(p,base+2).lerp(new T.Vector3().fromBufferAttribute(p,base+5),.5);
  const xyz=local.toArray().map(v=>v.toFixed(3)).join(',');
  assert(fizz.points.material.vertexShader.includes('vec3('+xyz+')'),xyz);
  for(const pitch of [-.8,0,1.1]){
   mount.position.set(12.5,-2,81);mount.rotation.set(pitch,1.5,-.4);mount.updateMatrix();
   expect.copy(local).applyMatrix4(mount.matrix);
   assert.strictEqual(finTip(tip,mount,i),tip);assert(tip.distanceTo(expect)<1e-6);
  }
 }
 fizz.dispose();g.dispose();
});
ok('spray builds on the loaded rail, changes sides smoothly and stops while waiting',()=>{
 const {createWash}=load('lib/surf/rideWash.ts'),c=new T.Color(),wash=createWash({foam:c,shade:c,sun:c},new T.Texture());
 const g=wash.mesh.geometry,U=wash.mesh.material.uniforms,mount=new T.Object3D();
 const S={phase:'ride',pos:{x:0,y:0,z:0},normal:{x:0,y:1,z:0},nose:{x:0,y:0,z:1},spec:W.WAVE_PRESETS.green,waveTime:0,t:-1,v:8,tube:0,stall:0,carve:0,thRate:0};
 const height=sign=>{
  const {position,k,up}=g.attributes;let h=-Infinity;
  for(let i=0;i<position.count;i++)if(up.getX(i)===1&&sign*k.getY(i)>0)h=Math.max(h,position.getY(i));
  return h;
 };
 const run=rate=>{S.thRate=rate;S.carve=Math.abs(rate);for(let i=0;i<40;i++)wash.update(S,1/60,mount,{on:0});};
 run(0);const straight=height(-1);run(1);assert(height(-1)>straight+.25);
 const side=U.side.value;S.thRate=-1;wash.update(S,1/60,mount,{on:0});
 assert(Math.abs(side-U.side.value)<.32);run(-1);assert(height(1)>height(-1)+.2);
 S.phase='sit';run(0);assert(height(1)<.1&&height(-1)<.1);
 assert.equal(g.index.count/3,528);wash.dispose();
});
console.log(n+' surf wake checks passed');
