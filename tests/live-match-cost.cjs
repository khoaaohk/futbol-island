// Live-match cost (Nov 30 2026, LIVE-MATCH-COST-NOV30.md): the far body, the batch's sections (casters / main / feed-only), the
// exact shadow footprint, and the feed's watching rules. usage: node tests/live-match-cost.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),ts=require('typescript'),path=require('path'),T=require('three');
const root=path.resolve(__dirname,'..'),cache={};
function load(file){file=path.resolve(root,file);if(cache[file])return cache[file].exports;const m={exports:{}};cache[file]=m;
 const src=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const req=s=>{if(s==='three')return T;if(s.startsWith('.')||s.startsWith('@/')){const p=s.startsWith('@/')?path.join(root,s.slice(2)):path.resolve(path.dirname(file),s);for(const e of ['.ts','.tsx','/index.ts'])if(fs.existsSync(p+e))return load(p+e);}return require(s);};
 vm.runInNewContext(src,{module:m,exports:m.exports,require:req,console,process,Float32Array,Uint16Array,Uint32Array,Math,Map,WeakMap,Set,JSON,Object,Array,Number,String,Error,Symbol,Promise,performance},{filename:file});return m.exports;}
const B=load('lib/graphics/beanSkin.ts'),PB=load('lib/graphics/playerBatch.ts'),C=load('lib/town/liveMatchCost.ts');
const tri=g=>(g.index?g.index.count:g.attributes.position.count)/3;
// 1. the far body: same attributes (same shaders), a fraction of the triangles, cached, null for anything else
{const g=B.beanGeometries(),fb=B.beanFarGeometry(g.body),fl=B.beanFarGeometry(g.limbs);
 assert.deepEqual(Object.keys(fb.attributes).sort(),Object.keys(g.body.attributes).sort(),'far body: the near body attributes');
 assert.deepEqual(Object.keys(fl.attributes).sort(),Object.keys(g.limbs.attributes).sort(),'far limbs: the near limb attributes');
 assert(tri(fb)<=600&&tri(fl)<=800,'far body + limbs under 1.4k triangles: '+tri(fb)+' + '+tri(fl));
 assert(tri(g.body)+tri(g.limbs)>=3.5*(tri(fb)+tri(fl)),'at least 3.5x lighter');
 assert.equal(B.beanFarGeometry(g.body),fb,'cached');assert.equal(B.beanFarGeometry(g.hair),null,'hair keeps its geometry');
 // every far limb ring samples the same curve parameters the shader understands (section 0..4, t 0..1)
 const L=fl.getAttribute('beanLimb');for(let i=0;i<L.count;i++){const sec=L.getY(i),t=L.getZ(i);assert(sec===-1||sec>=0&&sec<=4&&t>=0&&t<=1);}
 console.log('PASS far body: same attributes / shaders, body '+tri(g.body)+' -> '+tri(fb)+', limbs '+tri(g.limbs)+' -> '+tri(fl));}
// 2. the batch's sections: casters first, then main-only, then feed-only; the shadow pass draws the casters, the feed every far one
{const scene=new T.Scene(),geo=new T.BoxGeometry(1,1,1),farGeo=new T.BoxGeometry(.5,.5,.5),mat=new T.MeshStandardMaterial();
 const batch=PB.playerBatch(scene,64,{far:g=>g===geo?farGeo:null,userData:{feedKeep:true}});
 const rig=()=>{const r=new T.Group();r.add(new T.Mesh(geo,mat));return r;},a=rig(),b=rig(),c=rig(),d=rig();
 batch.begin();batch.draw(a,{far:false});batch.draw(b,{far:true});batch.mark('cast');batch.draw(c,{far:true});batch.mark('main');batch.draw(d,{far:true});batch.draw(a,{far:true,again:true});batch.end();
 const meshes=scene.children.filter(o=>o.isInstancedMesh),near=meshes.find(m=>m.geometry.parameters.width===1),far=meshes.find(m=>m.geometry.parameters.width===.5);
 assert(near&&far&&near.userData.feedKeep&&far.userData.feedKeep,'near and far groups, tagged for the feed');
 assert.equal(near.count,1);assert.equal(far.count,2,'main pass: far caster + far main-only');
 far.onBeforeShadow();assert.equal(far.count,1,'shadow pass: the caster only');far.onAfterShadow();assert.equal(far.count,2);
 assert(near.castShadow&&far.castShadow);
 assert.equal(far.instanceMatrix.updateRanges[0].count,4*16,'uploads cover the feed-only instances too');
 batch.feed(true);assert(!near.visible&&far.visible&&far.count===4,'feed: near hidden, every far instance');batch.feed(false);assert(near.visible&&far.count===2,'restored');
 assert.equal(geo.drawRange.count,Infinity,'shared geometry draw range untouched');assert.equal(farGeo.drawRange.count,Infinity);
 // no casters: castShadow off for the frame (no empty shadow draw); unmarked batches behave as before
 batch.begin();batch.mark('cast');batch.draw(a,{far:false});batch.mark('main');batch.end();assert(!near.castShadow&&near.count===1);
 const s2=new T.Scene(),plain=PB.playerBatch(s2,8);plain.begin();plain.draw(a);plain.end();const m2=s2.children[0];assert(m2.count===1&&m2.castShadow);m2.onBeforeShadow();assert.equal(m2.count,1,'unmarked: casters = all');
 console.log('PASS batch sections: casters / main / feed-only, shadow + feed counts on the batch\'s own meshes, shared geometry untouched');}
// 3. far / near hysteresis and the switch distance on a phone
{assert.equal(C.pickFar(false,39),true);assert.equal(C.pickFar(false,43),false);assert.equal(C.pickFar(true,43),true,'hysteresis: stays far in the band');assert.equal(C.pickFar(true,47),false);
 const f=C.focalPx(40,852),d=f*C.MATCH_FAR_PX.height/C.MATCH_FAR_PX.far;assert(d>45&&d<55,'phone switch ~50 m: '+d.toFixed(1));
 console.log('PASS far switch: <40 css px far, >46 near; phone (40 deg, 852 px) at '+d.toFixed(1)+' m');}
// 4. the shadow footprint holds the whole shadow of the bounds sphere (sampled), and is null for a low sun
{const box=new T.Box3(),sun=new T.Vector3(.5,.7,-.3).normalize(),c=new T.Vector3(10,1,-4);assert(C.shadowFootprint(c,1.7,0,sun,box));
 let worst=0;for(let i=0;i<2000;i++){const p=new T.Vector3().randomDirection().multiplyScalar(Math.random()*1.7).add(c);const t=p.y/sun.y,q=p.clone().addScaledVector(sun,-t);
  assert(box.containsPoint(q.setY(Math.max(q.y,box.min.y))),'shadow point inside the footprint');worst=Math.max(worst,t);}
 assert.equal(C.shadowFootprint(c,1.7,0,new T.Vector3(1,.05,0).normalize(),box),null,'low sun: no bound');
 console.log('PASS shadow footprint: every sampled shadow point of the bounds lands inside it');}
// 5. watching: still / seated always, moving only with the screen big in view; phone rates
{assert.equal(C.feedWatch({cover:0,still:true,seated:false}),'still');assert.equal(C.feedWatch({cover:0,still:false,seated:true}),'still');
 assert.equal(C.feedWatch({cover:.01,still:false,seated:false}),'none');assert.equal(C.feedWatch({cover:.05,still:false,seated:false}),'moving');
 assert.equal(C.feedPhoneFps('still',0),12);assert.equal(C.feedPhoneFps('moving',0),8);assert.equal(C.feedPhoneFps('still',2),6);
 const cam=new T.PerspectiveCamera(40,393/852,.5,500);cam.position.set(0,0,10);cam.lookAt(0,0,0);cam.updateMatrixWorld();const vp=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
 const q=(w,h)=>[new T.Vector3(-w/2,-h/2,0),new T.Vector3(w/2,-h/2,0),new T.Vector3(w/2,h/2,0),new T.Vector3(-w/2,h/2,0)];
 const small=C.screenCover(q(.4,.2),vp),big=C.screenCover(q(100,100),vp);assert(small>0&&small<.01&&big>.99,'cover '+small+' '+big);
 cam.lookAt(0,0,20);cam.updateMatrixWorld();assert.equal(C.screenCover(q(1,1),new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)),0,'behind the camera: 0');
 console.log('PASS feed watching: still / seated / big in view; 12 / 8 / 6 fps; screen cover');}
// 6. wiring (source): the live batch uses the far body, the feed toggles it, Town passes the shadow cadence
{const src=f=>fs.readFileSync(path.join(root,f),'utf8');
 assert(/playerBatch\(scene,1024,\{far:beanFarGeometry,userData:\{feedKeep:true\}\}\)/.test(src('lib/town/fieldRuntime.ts')));
 assert(/broadcastView\.draw\?\.\(true\)[\s\S]{0,200}renderer\.render\(scene,cam!\)[\s\S]{0,120}broadcastView\.draw\?\.\(false\)/.test(src('lib/town/stadiumFeed.ts')),'feed switches the batch around its render, restored in finally');
 assert(/renderer\.getRenderTarget\(\)!==null/.test(src('lib/graphics/comicLook.ts')),'comic look: a render into a target (the feed) takes the plain path (no composite / ink / smoother, no target resize)');
 console.log('PASS wiring');}
