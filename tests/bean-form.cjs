// Bean form (Nov 26 2026, AUDIT2 section 5): form lighting, analytic contact shading, limb seating and foot contact shadows, all behind
// ONE switch (`?form=0` / setBeanForm(false) = the look before, exactly), the kit-look sub-switch off by default, heat tiers 3+ drop it.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),ts=require('typescript'),T=require('three');
const loaded=new Map();
function load(file){file=path.resolve(file);if(loaded.has(file))return loaded.get(file);const m={exports:{}};loaded.set(file,m.exports);
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,
  {module:m,exports:m.exports,Math,require:id=>id.startsWith('.')?load(path.resolve(path.dirname(file),id+(fs.existsSync(path.resolve(path.dirname(file),id+'.ts'))?'.ts':'.tsx'))):require(id)});
 loaded.set(file,m.exports);return m.exports;}
const CS=load('lib/graphics/characterStyle.ts'),P=load('lib/graphics/player.ts'),B=load('lib/graphics/beanSkin.ts'),S=load('lib/graphics/beanFormStage.ts'),H=load('lib/graphics/heatTier.ts');
const src=fs.readFileSync('lib/graphics/beanSkin.ts','utf8');
const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e;
// 1. Row layout: six texels for the arms in torso space between the spine and the limbs; the body reads 24, hair / hat still 18.
{assert.deepEqual([B.BD.armsT,B.BD.limbs,B.BD.frames,B.BD.size],[18,24,40,52]);assert.equal(B.BEAN_BODY_WIDTH,24);assert.equal(B.BEAN_STATIC_WIDTH,18);
 CS.setCharacterStyle('bean');const rig=P.createPlayer('form','home',true);CS.setCharacterStyle(undefined);
 for(let i=0;i<30;i++)rig.update(0,0,1/60,i/60,false);rig.root.updateMatrixWorld(true);const skin=B.beanSkinOf(rig);skin.sync();const d=skin.data;
 assert.equal(skin.meshes[0].userData.beanData.width,24,'the body batches 24 texels');assert.equal(skin.meshes[2].userData.beanData.width,18,'hair keeps the 18-texel prefix');
 const torso=skin.meshes[0].parent,toTorso=new T.Matrix4().copy(torso.matrixWorld).invert().multiply(rig.root.matrixWorld);
 for(let side=0;side<2;side++)for(let j=0;j<3;j++){const k=B.BD.limbs+4*side+j,v=new T.Vector3(d[k*4],d[k*4+1],d[k*4+2]).applyMatrix4(toTorso),o=(B.BD.armsT+3*side+j)*4;
  assert(near(v.x,d[o],1e-5)&&near(v.y,d[o+1],1e-5)&&near(v.z,d[o+2],1e-5),'arm capsule point '+side+'/'+j+' is the limb point in torso space');}
 // 2. Seating: with the form on a limb is wider where it leaves the egg and unchanged at its far end; off = the old radius exactly.
 const ring=(sec,t)=>B.evalLimbVertex(d,[0,sec,t,0],new T.Vector3(),new T.Vector3()).r;
 B.setBeanForm(false);const r0=ring(1,.34),h0=ring(3,1);B.setBeanForm(true);const r1=ring(1,.34),h1=ring(3,1);
 assert(r1>r0*1.05&&r1<=r0*(1+B.BEAN_SEAT.armA)+1e-9,'the arm flares near the body ('+(r1/r0).toFixed(3)+')');assert(near(h1,h0,h0*.02),'no flare at the hand');
 rig.dispose();}
// 3. The switch: off restores the pre-Nov-26 clay weights exactly; on uses BEAN_SHADE; the kit look is a separate switch, off by default.
{B.setBeanForm(false);assert.equal(B.BEAN_FORM.uBeanForm.value,0);assert.deepEqual(B.BEAN_FORM.uBeanShade.value.toArray().map(v=>+v.toFixed(6)),[.22,.55,0,.35]);assert.deepEqual(B.BEAN_FORM.uBeanCool.value.toArray(),[0,0,0]);
 B.setBeanForm(true);assert.equal(B.BEAN_FORM.uBeanForm.value,1);assert.deepEqual(B.BEAN_FORM.uBeanShade.value.toArray().map(v=>+v.toFixed(6)),[B.BEAN_SHADE.lift,0,B.BEAN_SHADE.rim,B.BEAN_SHADE.face]);
 assert(B.BEAN_SHADE.lift<.22&&B.BEAN_SHADE.face<.35,'less flat lift than before: the shadow side stays a shadow side');
 assert(B.BEAN_SHADE.contact.every(v=>v>=.3),'contact shading is soft: never darker than 0.3 of the lit colour');
 assert.equal(B.BEAN_FORM.uBeanKit.value,0,'kit look off by default');B.setBeanKit(true);assert.equal(B.BEAN_FORM.uBeanKit.value,1);B.setBeanKit(false);
 assert(/if\(uBeanForm>0\.\)\{/.test(src)&&/bool form=uBeanForm>0\.;/.test(src),'the vertex work sits behind one uniform branch');
 assert(/if\(uBeanKit>\.5\)\{/.test(src),'kit landmarks behind uBeanKit');assert(/get\('form'\)|urlFlag\('form'\)!=='0'/.test(src),'?form=0');assert(/urlFlag\('kit'\)==='1'/.test(src),'?kit=1');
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
