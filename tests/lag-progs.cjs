// lag_progs (Dec 2 2026, _recovery-nov20/FEWER-PROGRAMS-DEC2.md merges 1, 2, 6; lib/graphics/progMerge.ts, comicFx.ts). Run: node tests/lag-progs.cjs
// 1. The switch: default on, `&lag_progs=0` / `&lag=0` off.
// 2. OFF pins today's comic-fx materials: the old defines, the old per-value program key, two-pass draws, no added instanceColor.
// 3. ON: every comic-fx material of every effect (and every literal fxMaterial({...}) call in lib/) carries uniforms EQUAL to the
//    old defines' values (same 4-decimal rounding), one shared key, no defines; the fragment logic (cut / fade / zfade / dash)
//    gives the same result as the old one over a grid of opacities, fades and angles (a JS mirror of both GLSL strings, tied to
//    the source by exact substring checks).
// 4. One pass only where it is the same picture: billboards, non-instanced planar meshes, and the instanced pools whose quads
//    are parallel by construction (allow-list); the crossed streak and the yawed heli wake keep two passes.
// 5. instanceColor: ON gives every instanced comic-fx pool, bug pool and bean shadow batch a white (1,1,1) instanceColor.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createLoader}=require('./summit-harness.cjs');
const T=require('three');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
let failed=0,n=0;const ok=(name,fn)=>{try{fn();n++;}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const ctx2d=new Proxy({},{get:(_t,k)=>k==='createRadialGradient'||k==='createLinearGradient'?()=>({addColorStop(){}}):k==='measureText'?()=>({width:10}):k==='getImageData'?(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{},set:()=>true});
function world(search){
 globalThis.window={location:{search},matchMedia:()=>({matches:false}),addEventListener(){},removeEventListener(){},devicePixelRatio:1};
 globalThis.document={createElement:()=>({width:0,height:0,style:{},getContext:()=>ctx2d}),addEventListener(){},removeEventListener(){}};
 return createLoader();
}
const FACTORIES=[
 ['ballEffects','createBallEffects',()=>[]],['ballSparkles','createBallSparkles',()=>[]],['ballReactions','createBallReactions',s=>[s]],
 ['boundaryFeedback','createBoundaryFeedback',()=>[]],['characterArrival','createCharacterArrival',s=>[s]],
 ['coinEffects','createCoinEffects',()=>[new T.SphereGeometry(.3,8,6)]],['craterEffect','createCraterEffect',()=>[]],
 ['flightTrail','createFlightTrail',()=>[]],['goalFrameBurst','createGoalFrameBurst',()=>[]],
 ['jetExhaust','createJetExhaust',()=>[]],['remoteJets','createRemoteJets',()=>[]],
 ['joinMarkers','createJoinMarkers',s=>[s]],['knockoutHitEffects','createKnockoutHitEffects',s=>[s]],['knockoutTelegraphs','createKnockoutTelegraphs',s=>[s]],
 ['knockoutBallTrails','createKnockoutBallTrails',s=>[s]],['knockoutQueueWalls','createKnockoutQueueWalls',s=>[s]],
 ['landingMarker','createLandingMarker',()=>[]],['landingDust','createLandingDust',()=>[]],['matchFxRings','createFxRings',()=>[]],
 ['parachuteTrail','createParachuteTrail',()=>[]],['npcHover','createNpcHover',s=>[s]],['rideChange','createRideChange',()=>[]],
 ['rideTrail','createRideTrail',()=>[]],['sonicBurst','createSonicBurst',()=>[]],
];
function build(load){
 const draws=[];
 for(const [file,name,args] of FACTORIES){
  const scene=new T.Group(),made=load('lib/graphics/'+file+'.ts')[name](...args(scene));
  for(const r of [made&&made.root,made&&made.mesh])if(r&&r.isObject3D&&!r.parent)scene.add(r);
  scene.traverse(o=>{if(!o.isMesh)return;for(const m of [].concat(o.material))if(m.userData.comicFx&&m.isMeshBasicMaterial)draws.push({file,o,m});});
 }
 return draws;
}

// ---- 1. the switch ----
ok('lagOn(progs): default ON since Dec 26 2026 (calm-start; it was OFF since rc-lag2 FINAL), lag_progs=0 / lag=0 off',()=>{const L=world('')('lib/lagSwitches.ts');assert.equal(L.lagOn('progs',''),true);assert.equal(L.lagOn('progs','?lag_progs=0'),false);assert.equal(L.lagOn('progs','?lag=0'),false);assert.equal(L.lagOn('progs','?lag_progs=1'),true);assert(!L.LAG_DEFAULT_OFF.includes('progs'));});

// ---- 2. OFF pins today ----
const loadOff=world('?look=comic&lag_progs=0'),KO=loadOff('lib/graphics/comicFx.ts'),off=build(loadOff);
ok('OFF: comic-fx materials are today\'s (defines, per-value key, two passes, no settings)',()=>{assert(off.length>40,'materials '+off.length);
 for(const {m} of off){assert.equal(typeof m.defines.FX_CUT,'string');assert.equal(m.customProgramCacheKey(),'comic-fx|'+Object.entries(m.defines).map(e=>e.join(':')).join('|'));
  assert.equal(m.forceSinglePass,false);assert.equal(m.userData.fxSettings,undefined);assert.equal(m.userData.instanceColorAlways,undefined);}});
const OFF_COLOURED=new Set(off.filter(d=>d.o.isInstancedMesh&&d.o.instanceColor).map(d=>d.file+'|'+d.o.name));
ok('OFF: no white instanceColor added (only the pools that make their own)',()=>{for(const {o,file} of off)if(o.isInstancedMesh&&o.instanceColor)assert(['landingDust','knockoutTelegraphs','matchFxRings','joinMarkers'].includes(file),file+' '+o.name);});

// ---- 3. ON: uniforms equal the old defines ----
const loadOn=world('?look=comic&lag_progs=1')/* rc-lag2 FINAL: progs ships dark, ON = &lag_progs=1 */,KN=loadOn('lib/graphics/comicFx.ts'),on=build(loadOn);
const oldOf=m=>({cut:Number(m.defines.FX_CUT),dash:m.defines.FX_DASH!==undefined?Number(m.defines.FX_DASH):0,dashN:m.defines.FX_DASHN!==undefined?Number(m.defines.FX_DASHN):9,
 mode:[m.defines.FX_BILLBOARD?1:0,m.defines.FX_SPIN?1:0,m.defines.FX_FADE?1:0,m.defines.FX_ZFADE?1:0]});
const newOf=m=>{const u=m.userData.fxSettings;return {cut:u.uFxCut.value,dash:u.uFxDash.value,dashN:u.uFxDashN.value,mode:u.uFxMode.value.toArray()};};
ok('ON: same effects, same materials in the same order',()=>assert.deepEqual(on.map(d=>d.file+'|'+d.m.name),off.map(d=>d.file+'|'+d.m.name)));
ok('ON: every effect material: uniforms == old define values; key = comic-fx|u2 + vertex flags only',()=>{on.forEach((d,i)=>{assert.deepEqual(newOf(d.m),oldOf(off[i].m),d.file+' '+d.m.name);const od=off[i].m.defines,vd={};if(od.FX_BILLBOARD){vd.FX_BILLBOARD=1;if(od.FX_SPIN)vd.FX_SPIN=1;}assert.deepEqual(d.m.defines,vd,'only the vertex flags stay defines');assert.equal(d.m.customProgramCacheKey(),'comic-fx|u2'+(vd.FX_BILLBOARD?'|B':'')+(vd.FX_SPIN?'|S':''));});});
// every literal fxMaterial({...}) call in lib/ (also the effects that need the game around them)
const calls=[];(function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=path.join(d,e.name);if(e.isDirectory())walk(f);else if(/\.tsx?$/.test(e.name)&&!/comicFx\.ts$/.test(f))for(const m of fs.readFileSync(f,'utf8').matchAll(/fxMaterial\((\{[^}]*\})\)/g))calls.push([path.relative(ROOT,f),m[1]]);}})(path.join(ROOT,'lib'));
const scope=new Proxy({},{has:()=>true,get:(_t,k)=>k===Symbol.unscopables?undefined:k in globalThis?globalThis[k]:0});
const opts=src=>new Function('scope','with(scope){return ('+src+');}')(scope);
ok('ON: every literal fxMaterial({...}) call in lib/: fxSettings == the old defines it made ('+calls.length+' calls)',()=>{assert(calls.length>=45,'calls '+calls.length);
 for(const [f,src] of calls){const o=opts(src);assert.deepEqual(newOf({userData:{fxSettings:KN.fxSettings(o)}}),oldOf(KO.fxMaterial(o)),f+' '+src);}});

// fragment logic: a JS mirror of the old (defines) and merged (uniforms) map_fragment code, in float32
const f32=Math.fround;
const OLD_FRAG=`vec4 fxT=texture2D(map,vMapUv);float fxO=opacity,fxA=fxT.a;
#ifdef FX_ZFADE
 fxO*=vFxFade;
#endif
#ifdef FX_DASH
 if(vFxP.z>.5&&fxO<FX_DASH){float fxAng=atan(vFxP.y,vFxP.x);if(fract(fxAng*FX_DASHN/6.2831853+.13)>.56)fxA=0.;}
#endif
#ifdef FX_FADE
 fxA*=fxO;
#else
 fxA*=step(FX_CUT,fxO);
#endif
if(fxA<.03)discard;diffuseColor.a=fxA;`;
const NEW_FRAG=`vec4 fxT=texture2D(map,vMapUv);float fxO=opacity,fxA=fxT.a;
if(uFxMode.w>.5)fxO*=vFxFade;
if(vFxP.z>.5&&fxO<uFxDash){float fxAng=atan(vFxP.y,vFxP.x);if(fract(fxAng*uFxDashN/6.2831853+.13)>.56)fxA=0.;}
if(uFxMode.z>.5)fxA*=fxO;else fxA*=step(uFxCut,fxO);
if(fxA<.03)discard;diffuseColor.a=fxA;`;
const fract=x=>f32(x-Math.floor(x)),step=(e,x)=>x<e?0:1;
function oldFrag(d,op,fade,a,ang,z){let fxO=f32(op),fxA=f32(a);if(d.FX_ZFADE)fxO=f32(fxO*fade);
 if(d.FX_DASH!==undefined&&z>.5&&fxO<f32(+d.FX_DASH)){if(fract(f32(f32(f32(ang*f32(+d.FX_DASHN))/f32(6.2831853))+f32(.13)))>f32(.56))fxA=0;}
 if(d.FX_FADE)fxA=f32(fxA*fxO);else fxA=f32(fxA*step(f32(+d.FX_CUT),fxO));return fxA<f32(.03)?'discard':fxA;}
function newFrag(u,op,fade,a,ang,z){const M=u.uFxMode.value;let fxO=f32(op),fxA=f32(a);if(M.w>.5)fxO=f32(fxO*fade);
 if(z>.5&&fxO<f32(u.uFxDash.value)){if(fract(f32(f32(f32(ang*f32(u.uFxDashN.value))/f32(6.2831853))+f32(.13)))>f32(.56))fxA=0;}
 if(M.z>.5)fxA=f32(fxA*fxO);else fxA=f32(fxA*step(f32(u.uFxCut.value),fxO));return fxA<f32(.03)?'discard':fxA;}
ok('ON: the JS mirrors are the shader text (old: comicFx.ts today; merged: the lag_progs material)',()=>{
 const src=read('lib/graphics/comicFx.ts');assert(src.includes(OLD_FRAG),'old map_fragment text');assert(src.includes(NEW_FRAG),'merged map_fragment text');});
ok('ON: fragment result identical to the old one for every effect material (grid of opacity x fade x alpha x angle x ring)',()=>{
 const ops=[-.2,0,.01,.02,.03,.044,.045,.046,.05,.08,.09,.1,.11,.12,.18,.2,.22,.25,.3,.33,.34,.35,.36,.4,.42,.45,.46,.5,.6,.61,.8,.85,1,1.2];
 const fades=[0,.3,.5,1,1.4],alphas=[0,.02,.04,.5,1],angs=[-3.1,-2,-1,-.3,0,.4,1.1,2.2,3.14];
 on.forEach((d,i)=>{const od=off[i].m.defines,u=d.m.userData.fxSettings;
  for(const op of ops)for(const fa of fades)for(const a of alphas)for(const ang of angs)for(const z of [0,1])
   assert.equal(newFrag(u,op,fa,a,ang,z),oldFrag(od,op,fa,a,ang,z),d.m.name+' op '+op+' fade '+fa+' a '+a+' ang '+ang+' z '+z);});});
ok('ON: onBeforeCompile: vertex shader = the old one (billboard / spin defines), fragment hooks patched with uniforms, no value macro',()=>{
 for(const {m} of on.slice(0,6)){const sh={vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader,uniforms:{}};m.onBeforeCompile(sh);
  for(const s of ['#include <project_vertex>','#include <map_fragment>','vec4 diffuseColor = vec4( diffuse, opacity );'])assert(!sh.vertexShader.includes(s)&&!sh.fragmentShader.includes(s),s);
  const sh0={vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader,uniforms:{}};KO.fxMaterial().onBeforeCompile(sh0);assert.equal(sh.vertexShader,sh0.vertexShader,'vertex shader byte-identical to the old one');assert(!/FX_(CUT|DASH|FADE|ZFADE)/.test(sh.fragmentShader));
  for(const k of ['uFxCut','uFxDash','uFxDashN','uFxMode'])assert.equal(sh.uniforms[k],m.userData.fxSettings[k]);}});

// ---- 4. one pass only where it is the same picture ----
const PARALLEL_POOLS=new Set(['match-fx-rings'/* every instance: the ring's XY plane onto XZ, uniform scale (matchFxRings put()) */,
 'knockout-shock-rings'/* flat geometry, rotation (0,0,0), positive scale */,'join-aim-marks'/* compose(camera.quaternion, positive scale) */]);
const planar=g=>{const p=g.getAttribute('position'),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),nn=new T.Vector3(),v=new T.Vector3();a.fromBufferAttribute(p,0);b.fromBufferAttribute(p,1);c.fromBufferAttribute(p,2);
 nn.subVectors(b,a).cross(v.subVectors(c,a)).normalize();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).sub(a);if(Math.abs(v.dot(nn))>1e-5)return false;}return true;};
ok('ON: one pass only on billboards, planar single meshes and parallel pools; crossed / yawed pools keep two',()=>{
 for(const {o,m,file} of on){const bill=m.userData.fxSettings.uFxMode.value.x>.5;
  if(!m.forceSinglePass){assert(file==='flightTrail',file+' '+m.name+' two-pass');continue;}
  if(bill)continue;
  // the arrival's beam (an open cylinder) shares the teal ring material but is hidden for good in the comic look (characterArrival.ts:13)
  if(file==='characterArrival'&&o.geometry.type==='CylinderGeometry'){assert.equal(o.visible,false);assert.match(read('lib/graphics/characterArrival.ts'),/if\(fx\)beam\.visible=false;/);assert(!/beam\.visible=(true|!)/.test(read('lib/graphics/characterArrival.ts')));continue;}
  assert(planar(o.geometry),file+' '+o.name+' geometry not planar');
  if(o.isInstancedMesh)assert(PARALLEL_POOLS.has(o.name),file+' '+o.name+': instanced non-billboard pool not known to be parallel');}
 assert.deepEqual(on.filter(d=>!d.m.forceSinglePass).map(d=>d.m.name).sort(),['comic-fx-flight-streak','comic-fx-heli-wake']);});
ok('ON: comic-fx stroke (ribbon) unchanged: a ShaderMaterial, single pass already (three\'s ShaderMaterial default)',()=>assert.equal(KN.fxStrokeMaterial().forceSinglePass,true));

// ---- 5. instanceColor ----
ok('ON: every instanced comic-fx pool carries an instanceColor; added ones are white',()=>{for(const {o,file} of on)if(o.isInstancedMesh){assert(o.instanceColor,file+' '+o.name);
 if(!OFF_COLOURED.has(file+'|'+o.name)&&!['landingDust','knockoutTelegraphs'].includes(file))assert((o.instanceColor.array).every(x=>x===1),file+' '+o.name+' not white');}});
ok('progMerge: whiteInstanceColor = three\'s own default fill, capacity sized; hook adds it at the first draw only',()=>{
 const P=loadOn('lib/graphics/progMerge.ts'),mesh=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial(),7);assert.equal(P.whiteInstanceColor(mesh),true);assert.equal(mesh.instanceColor.count,7);assert(mesh.instanceColor.array.every(x=>x===1));assert.equal(P.whiteInstanceColor(mesh),false);
 const ref=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial(),7);ref.setColorAt(0,new T.Color(1,1,1));assert.deepEqual([...ref.instanceColor.array],[...mesh.instanceColor.array],'same as three\'s lazy fill');
 const m=P.instanceColorAlways(new T.MeshBasicMaterial()),o=new T.InstancedMesh(new T.PlaneGeometry(),m,3);let prev=0;m.onBeforeRender(null,null,null,null,o,null);assert(o.instanceColor);});
ok('bugs + bean shadow batches: instanceColor at creation under the switch (source)',()=>{
 assert.match(read('lib/graphics/bugMaterial.ts'),/export const bugInst=[^;]*progsOn\(\)\)whiteInstanceColor\(m\)/);
 for(const f of ['lib/graphics/bugSwarm.ts','lib/graphics/cafeButterflies.ts','lib/town/parkPond.ts','lib/graphics/catchStage.ts'])assert.match(read(f),/bugInst\(new T\.InstancedMesh\(/,f);
 assert.match(read('lib/graphics/npcShadowBatch.ts'),/if\(progsOn\(\)\)whiteInstanceColor\(instance\);\}/);});
ok('depth shader never reads instanceColor (the bean-depth merge is the same depth)',()=>assert(!/instanceColor|color_vertex/.test(T.ShaderLib.depth.vertexShader)));

console.log(failed?`lag-progs: ${failed} FAILED (${n} passed)`:`lag-progs: ${n} checks passed`);process.exit(failed?1:0);
