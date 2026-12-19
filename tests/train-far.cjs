// TRAIN-FAR (owner Dec 19 2026: "the train from far away should be more detailed for high devices like desktop and phones that can
// handle it"). lib/town/trainRunning.ts trainWholeOn / trainInRange / trainFarTier. Run: node tests/train-far.cjs
//  1. MID / WEAK (globalThis.__fiWhole not true): the box tier + HIDE_RANGE rule is exactly the old one (every size / distance)
//  2. the strong tier (__fiWhole === true, set by camViews tier.ts on desktop + strong phones): never the box, no HIDE_RANGE cut
//  3. the frame reads the flag once and uses both helpers; the old constants are untouched
//  4. the built trains in Node: far off the box + 400 m hide without the flag, the real cars with it, and back again
//  5. SIGN-FLICKER (same release): the stadium name signs + band marks take a polygon offset only while they draw (state restored)
const assert=require('node:assert/strict');
const {L,read}=require('./lib/tsLoad.cjs');
const src=read('lib/town/trainRunning.ts');
assert(/export const ANIMATE_RANGE=80,LOD_RANGE=150,HIDE_RANGE=400,/.test(src)&&/LOD_FAR_IN=\.10,LOD_NEAR_OUT=\.125/.test(src),'old constants unchanged');
assert.equal((src.match(/const whole=trainWholeOn\(\)/g)||[]).length,1,'the flag is read once a frame');
assert(/const show=i===riding\|\|trainInRange\(whole,d\)&&frustum\.intersectsSphere\(sphere\);/.test(src),'hide rule through trainInRange');
assert(/const far=trainFarTier\(whole,tr\.far,size\);tr\.far=far;/.test(src),'box tier through trainFarTier');
assert(!/d<HIDE_RANGE&&frustum/.test(src)&&!/tr\.far\?size<LOD_NEAR_OUT/.test(src),'no second copy of the old rule');
// the world loader runs each module in its own context (its own globalThis): the built-train check swaps trainWholeOn's body for a
// test switch (one-line source swap; the rules and the frame are the real file's)
const FLAG="(globalThis as {__fiWhole?:boolean}).__fiWhole===true";assert.equal(src.split(FLAG).length,2,'trainWholeOn reads globalThis.__fiWhole === true');
{const ms=read('lib/town/stadium2/mount.ts');assert(/s2SignInFront\(fascia\);/.test(ms)&&/if\(labelMesh\)s2SignInFront\(labelMesh\);/.test(ms),'fascia + labels pulled in front');
 const T=require('three'),M=L('lib/town/stadium2/mount.ts'),mat=new T.MeshBasicMaterial(),mesh=M.s2SignInFront(new T.Mesh(new T.PlaneGeometry(),mat));
 mesh.onBeforeRender();assert(mat.polygonOffset&&mat.polygonOffsetFactor===-1&&mat.polygonOffsetUnits===-4,'offset while drawn');const k=mat.customProgramCacheKey();mesh.onAfterRender();
 assert(!mat.polygonOffset&&mat.polygonOffsetFactor===0&&mat.polygonOffsetUnits===0,'restored after (shared material untouched)');assert.equal(mat.customProgramCacheKey(),k,'program key unchanged');assert.equal(mat.version,0,'no recompile (needsUpdate not set)');}
(async()=>{const R=L('lib/town/trainRunning.ts');
 // 1 + 2: the pure rules
 delete globalThis.__fiWhole;assert.equal(R.trainWholeOn(),false);for(const v of [1,'1',{},false])(globalThis.__fiWhole=v,assert.equal(R.trainWholeOn(),false,'only true turns it on: '+v));
 globalThis.__fiWhole=true;assert.equal(R.trainWholeOn(),true);delete globalThis.__fiWhole;
 for(let d=0;d<2000;d+=7.3){assert.equal(R.trainInRange(false,d),d<R.HIDE_RANGE,'weak/mid hide at '+d);assert.equal(R.trainInRange(true,d),true);}
 for(let s=0;s<.4;s+=.0025)for(const was of [false,true]){assert.equal(R.trainFarTier(false,was,s),was?s<R.LOD_NEAR_OUT:s<R.LOD_FAR_IN,'weak/mid box rule '+s+' '+was);assert.equal(R.trainFarTier(true,was,s),false,'strong: never the box');}
 // 4: the built trains
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');const {T,L:LW}=await loadIslandWorld(require('node:path').join(__dirname,'..'),{sources:{'lib/town/trainRunning.ts':'export const TF_TEST={on:false};\n'+src.replace(FLAG,'TF_TEST.on')}});
 const tt=LW('lib/town/trainTrack.ts'),TF=LW('lib/town/trainRunning.ts').TF_TEST;const setW=v=>{TF.on=!!v;};
 const scene=new T.Scene(),w=LW('lib/town/world.ts').buildTown(scene),run=w.trainRun;assert(run,'trains built');
 const cam=new T.PerspectiveCamera(50,1,1,3000),player={x:0,y:0,z:0};const at=(x,y,z,lx,lz)=>{cam.position.set(x,y,z);cam.lookAt(lx,0,lz);cam.updateMatrixWorld(true);cam.updateProjectionMatrix();};
 const north=tt.TRAIN_STATIONS[0],p=tt.trackAt(north.s);run.cluster=north.s+20;player.x=p.x;player.z=p.z+30;
 const meshes=[];scene.traverse(o=>{if(/^train-[abcd]$/.test(o.name))meshes.push(o);});
 const look=(dz,whole)=>{setW(whole);at(p.x+40,25,p.z+dz,p.x,p.z);run.update({dt:1/30,camera:cam,player});return {...run.drawn,geo:meshes.map(m=>m.visible?m.geometry.uuid:'-').join()};};
 const w60=look(60,false),near=w60.geo;assert.equal(w60.cars,6,'six cars close up');
 const a=look(340,false);assert(a.far>0&&a.cars===6,'weak/mid at 340 m: the box tier (as live)');const boxGeo=a.geo;
 const b=look(340,true);assert.equal(b.far,0,'strong at 340 m: the real cars');assert.equal(b.cars,6);assert.equal(b.geo,near,'strong far = the same geometry as close up (no swap, no pop)');
 const c=look(700,false);assert.equal(c.cars,0,'weak/mid past 400 m: not drawn (as live)');
 const e=look(700,true);assert.equal(e.cars,6,'strong past 400 m: drawn');assert.equal(e.far,0);
 const f=look(340,false);assert(f.far>0,'back to weak: the box again');assert.equal(f.geo,boxGeo,'weak geometry = live box');
 const g=look(60,true),h=look(60,false);assert.equal(g.geo,h.geo,'close up: identical on both tiers');assert.equal(g.cars,h.cars);
 delete globalThis.__fiWhole;console.log('train-far: ok (weak/mid rule = live; strong never boxes / hides; geometry same near + far)');
})().catch(e=>{console.error(e);process.exit(1);});
