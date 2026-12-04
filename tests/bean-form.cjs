// Bean form (Nov 26 2026, AUDIT2 section 5): form lighting, analytic contact shading, limb seating and foot contact shadows, all behind
// ONE switch (`?form=0` / setBeanForm(false) = the look before, exactly), the kit-look sub-switch off by default, heat tiers 3+ drop it.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),ts=require('typescript'),T=require('three');
const loaded=new Map();
function load(file){file=path.resolve(file);if(loaded.has(file))return loaded.get(file);const m={exports:{}};loaded.set(file,m.exports);
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,
  {module:m,exports:m.exports,Math,require:id=>id.startsWith('.')?load(path.resolve(path.dirname(file),id+(fs.existsSync(path.resolve(path.dirname(file),id+'.ts'))?'.ts':'.tsx'))):require(id)});
 loaded.set(file,m.exports);return m.exports;}
const CS=load('lib/graphics/characterStyle.ts'),P=load('lib/graphics/libraryPlayer.ts'),B=load('lib/graphics/libraryBeanSkin.ts'),S=load('lib/graphics/beanFormStage.ts'),H=load('lib/graphics/heatTier.ts');
const src=fs.readFileSync('lib/graphics/libraryBeanSkin.ts','utf8');
const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e;
// 1. Row layout: six texels for the arms in torso space between the spine and the limbs; the body reads 24, hair / hat still 18.
{assert.deepEqual([B.BD.armsT,B.BD.limbs,B.BD.frames,B.BD.size],[18,24,40,52]);assert.equal(B.BEAN_BODY_WIDTH,24);assert.equal(B.BEAN_STATIC_WIDTH,18);
 CS.setCharacterStyle('bean');const rig=P.createPlayer('form','home',true);CS.setCharacterStyle(undefined);
 for(let i=0;i<30;i++)rig.update(0,0,1/60,i/60,false);rig.root.updateMatrixWorld(true);const skin=B.beanSkinOf(rig);skin.sync();const d=skin.data;
 assert.equal(skin.meshes[0].userData.beanData.width,24,'the body batches 24 texels');assert.equal(skin.meshes[2].userData.beanData.width,18,'hair keeps the 18-texel prefix');
 const torso=skin.meshes[0].parent,toTorso=new T.Matrix4().copy(torso.matrixWorld).invert().multiply(rig.root.matrixWorld);
 for(let side=0;side<2;side++)for(let j=0;j<3;j++){const k=B.BD.limbs+4*side+j,v=new T.Vector3(d[k*4],d[k*4+1],d[k*4+2]).applyMatrix4(toTorso),o=(B.BD.armsT+3*side+j)*4;
  assert(near(v.x,d[o],1e-5)&&near(v.y,d[o+1],1e-5)&&near(v.z,d[o+2],1e-5),'arm capsule point '+side+'/'+j+' is the limb point in torso space');}
 // 2. Seating (bean-seat, Nov 26 2026): nothing is displaced (the radius flare stood free of the body as a thin cup); the limbs' egg is
 // the body itself to about 2 cm at the sides of every build; with the form wanted the tubes are wound right side out; off = as before.
 // Owner Nov 26 2026 ("go with the agent's pick"): the definition look is ON by default: kit landmarks, thigh +22%, kneecap, arm +22%, no elbow.
 {const v=B.BEAN_FORM.uBeanLimb.value;assert(near(v.x,.22)&&v.y===1&&near(v.z,.22)&&v.w===0,'limb look defaults: thigh 22, knee, arm 22, no elbow');assert.equal(B.BEAN_FORM.uBeanKit.value,1,'kit look on by default');}
 B.setBeanLimbLook({thigh:0,knee:0,arm:0,elbow:0});B.setBeanKit(false);// the sections below test each piece from a clean slate
 const ring=(sec,t)=>B.evalLimbVertex(d,[0,sec,t,0],new T.Vector3(),new T.Vector3()).r;
 B.setBeanForm(false);const r0=ring(1,.34),h0=ring(3,1);B.setBeanForm(true);const r1=ring(1,.34),h1=ring(3,1);
 assert(near(r1,r0)&&near(h1,h0),'no flare: the form does not change a limb radius');assert(!/armA|legA/.test(src),'the flare constants are gone');
 const toRoot=new T.Matrix4().copy(rig.root.matrixWorld).invert().multiply(torso.matrixWorld),n=new T.Vector3();
 for(const build of ['regular','tall','short','wide']){const s=B.BEAN_SHAPES[build],dd=d.slice();dd[B.BD.shape0*4]=s.H;dd[B.BD.shape0*4+1]=s.W;dd[B.BD.shape0*4+2]=s.D;dd[B.BD.shape0*4+3]=s.taper;
  for(const u of [.1,.2,.3,.44,.55])for(const a of [Math.PI/2,-Math.PI/2]){const p=B.beanPoint(s,u,a).applyMatrix4(toRoot),e=B.beanEggDistance(dd,p,n);
   assert(Math.abs(e)<.02,build+' u '+u+': the limbs\' egg is the body\'s side to 2 cm ('+(e*100).toFixed(1)+' cm)');assert(near(B.beanEggDistance(dd,p.clone().addScaledVector(n,.01))-e,.01,.003),'its normal points straight out');}}
 assert(d[B.BD.armsT*4+3]>0,'the torso x scale rides in the first arm texel (w)');
 const tri=on=>{B.setBeanForm(on);const P=[[0,1,.34,0],[0,1,.67,0],[0,1,.34,Math.PI/5]].map(l=>B.evalLimbVertex(d,l,new T.Vector3(),new T.Vector3())&&B.evalLimbVertex(d,l,new T.Vector3(),new T.Vector3()).centre.clone()&&(()=>{const o=new T.Vector3();B.evalLimbVertex(d,l,new T.Vector3(),o);return o;})());
  const c=B.evalLimbVertex(d,[0,1,.34,0],new T.Vector3(),new T.Vector3()).centre.clone();return new T.Vector3().subVectors(P[1],P[0]).cross(new T.Vector3().subVectors(P[2],P[0])).dot(new T.Vector3().subVectors(P[0],c));};
 assert(tri(false)<0,'before: triangle (ring i, ring i+1, next angle) faces INTO the tube (the old winding, kept under ?form=0)');assert(tri(true)>0,'form wanted: the same triangle faces out');
 assert(/ang=uBeanSeat>\.5\?-beanLimb\.w:beanLimb\.w/.test(src),'the shader mirrors the ring angle on uBeanSeat');
 // 2b. Limb definition (default off): fuller upper segment tapering to the joint, a cap on the outside of the bend; nothing at the hand / foot end changes side.
 assert.deepEqual(B.BEAN_FORM.uBeanLimb.value.toArray(),[0,0,0,0],'limb definition off by default');
 const leg=(sec,t,ang)=>B.evalLimbVertex(d,[2,sec,t,ang],new T.Vector3(),new T.Vector3()).r,t0=leg(1,0,0),k0=leg(2,.5,Math.PI),s0=leg(3,1,0);
 B.setBeanLimbLook({thigh:.22});assert(near(leg(1,0,0)/t0,1.22,1e-3),'thigh +22% at the top');assert(leg(2,.5,0)/k0<1.06,'back to today\'s width by the knee');assert(near(leg(3,1,0),s0,s0*.03),'ankle unchanged');
 B.setBeanLimbLook({thigh:0,knee:1});assert(leg(2,.5,Math.PI)/k0>1.2,'kneecap bulges on the outside of the bend (the front)');assert(near(leg(2,.5,0),k0,1e-9),'nothing behind the knee');assert(near(leg(1,0,Math.PI),t0,t0*.01),'nothing at the hip');
 B.setBeanLimbLook({knee:0,arm:.22});const armTop=ring(1,0)/B.evalLimbVertex(d,[0,1,0,0],new T.Vector3(),new T.Vector3()).r;assert(near(armTop,1),'(same call)');assert(ring(3,1)<h0*.9,'slimmer wrist');assert(ring(1,.34)>r0*1.1,'fuller upper arm');
 B.setBeanLimbLook({arm:0});B.setBeanForm(false);B.setBeanLimbLook({thigh:.22,knee:1});assert(near(leg(1,0,0),t0)&&near(leg(2,.5,Math.PI),k0),'?form=0 ignores the limb look');B.setBeanLimbLook({thigh:0,knee:0});B.setBeanForm(true);
 rig.dispose();}
// 3. The switch: off restores the pre-Nov-26 clay weights exactly; on uses BEAN_SHADE; the kit look is a separate switch, off by default.
{B.setBeanForm(false);assert.equal(B.BEAN_FORM.uBeanForm.value,0);assert.deepEqual(B.BEAN_FORM.uBeanShade.value.toArray().map(v=>+v.toFixed(6)),[.22,.55,0,.35]);assert.deepEqual(B.BEAN_FORM.uBeanCool.value.toArray(),[0,0,0]);
 B.setBeanForm(true);assert.equal(B.BEAN_FORM.uBeanForm.value,1);assert.deepEqual(B.BEAN_FORM.uBeanShade.value.toArray().map(v=>+v.toFixed(6)),[B.BEAN_SHADE.lift,0,B.BEAN_SHADE.rim,B.BEAN_SHADE.face]);
 assert(B.BEAN_SHADE.lift<.22&&B.BEAN_SHADE.face<.35,'less flat lift than before: the shadow side stays a shadow side');
 assert(B.BEAN_SHADE.contact.every(v=>v>=.3),'contact shading is soft: never darker than 0.3 of the lit colour');
 assert.equal(B.BEAN_FORM.uBeanKit.value,0,'kit look off after setBeanKit(false)');B.setBeanKit(true);assert.equal(B.BEAN_FORM.uBeanKit.value,1);B.setBeanKit(false);
 assert(/if\(uBeanForm>0\.\)\{/.test(src)&&/bool form=uBeanForm>0\.;/.test(src),'the vertex work sits behind one uniform branch');
 assert(/if\(uBeanKit>\.5\)\{/.test(src),'kit landmarks behind uBeanKit');assert(/libraryLookDefault\('form'\)/.test(src),'?form=0 / library-only default (lib/graphics/libraryLook.ts, Dec 4 2026)');assert(/onFlag\('kit',LOOK_DEFAULT\.kit\)/.test(src)&&/LOOK_DEFAULT=\{kit:1,thigh:22,knee:1,arm:22,elbow:0\}/.test(src),'kit + limb look default on, each with a URL flag (?kit=0 …)');
 assert(!/sampler2D beanAO|beanOcc/.test(src),'no texture for the contact shading');
 // heat tiers 3 and 4 drop the form terms (a material's onBeforeRender applies the tier)
 const m=new B.BeanMaterial('body',new Float32Array(B.BD.size*4)),fake={getSize:v=>v.set(800,800)};
 H.forceHeatTier(3);m.onBeforeRender(fake);assert.equal(B.BEAN_FORM.uBeanForm.value,0,'tier 3 drops the form terms');assert.deepEqual(B.BEAN_FORM.uBeanShade.value.toArray().map(v=>+v.toFixed(6)),[.22,.55,0,.35]);H.forceHeatTier(2);m.onBeforeRender(fake);assert.equal(B.BEAN_FORM.uBeanForm.value,1,'tier 2 keeps them');H.forceHeatTier(null);
 assert(/applyBeanForm\(beanFormWanted&&effectiveTier\(\)<3\?1:0\)/.test(src),'tier rule in the material hook');m.dispose();}
// 4. The viewer stage: fill clearly below the key, a warm gentle rim, and a contact shadow per boot that fades with foot height.
{const F=S.STAGE_LIGHTS_FORM,O=S.STAGE_LIGHTS_FLAT;assert(F.hemi<O.hemi&&F.key>O.key&&F.key/F.hemi>=2.4,'key : fill');assert(F.rim<F.key*.3,'gentle rim');
 const rc=new T.Color(F.rimColor);assert(rc.r>rc.b,'warm rim');
 const scene=new T.Scene(),flat=S.addStageLights(scene,false),form=S.addStageLights(new T.Scene(),true);assert.equal(flat.rim,null);assert(form.rim);
 const root=new T.Group(),a=new T.Group(),b=new T.Group();a.name='left-ankle';b.name='right-ankle';a.position.set(-.1,.075,0);b.position.set(.1,.42,0);root.add(a,b);scene.add(root);scene.updateMatrixWorld(true);
 const before=scene.children.length,feet=S.createFootShadows(scene,root,new T.Vector3(-3.6,5.2,3.2));assert.equal(scene.children.length-before,2,'two quads, nothing else');
 feet.update();const [l,r]=feet.quads;assert(l.visible&&l.material.opacity>.55,'planted boot: a firm contact shadow');assert(!r.visible||r.material.opacity<.02,'lifted boot (35 cm): no contact shadow');
 assert(l.position.x>a.position.x,'pushed away from the key light');assert.equal(l.material.map,r.material.map,'one shared texture');feet.dispose();assert.equal(scene.children.length,before);}
console.log('BEAN_FORM_PASS');
// moves-on-main3 (Dec 4 2026): the library's bean work is ON only on the library pages / labs; the game's pages keep main's bean.
{const src=require('fs').readFileSync(require('path').join(__dirname,'../lib/graphics/libraryLook.ts'),'utf8');
 const re=new RegExp(src.match(/LIBRARY_LOOK_PATHS=\/(.*)\/;/)[1]);
 for(const p of ['/learn/soccer-skill-moves','/learn/soccer-skill-moves/inside-cut','/es/learn/soccer-skill-moves/roulette','/form-lab','/skill-lab'])assert(re.test(p),'library look on: '+p);
 for(const p of ['/','/play','/games','/library','/learn','/learn/soccer-skill-movesx','/es','/learn/soccer-drills/dribbling'])assert(!re.test(p),'game / site keeps main\'s bean: '+p);
 for(const f of ['libraryPlayer.ts','beanMath.ts','libraryBeanSkin.ts'])assert(/libraryLookDefault\('(motion|math|form)'\)/.test(require('fs').readFileSync(require('path').join(__dirname,'../lib/graphics/'+f),'utf8')),f+' default comes from libraryLookDefault');
 console.log('LIBRARY_LOOK_PATHS_PASS');}
