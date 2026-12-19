// camviews-sh (CAM-SH, Dec 17 2026): the camera views' shadows / haze / foot ring / player effects / labels rules (lib/town/camViews/*).
// Run: node tests/camviews-sh.cjs
const fs=require('fs'),path=require('path'),assert=require('assert'),vm=require('vm');const base=path.join(__dirname,'..');
const ts=require('typescript'),T=require('three');const cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,require:id=>id==='three'?T:id.startsWith('.')?load(path.join(path.dirname(file),id)):require(id)});return m.exports;}
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const K=load(path.join(base,'lib/town/camViews/content.ts')),C=load(path.join(base,'lib/town/camViews/core.ts')),I=load(path.join(base,'lib/town/camViews/index.ts'));
const src=f=>fs.readFileSync(path.join(base,f),'utf8');
ok('1 haze (i): measured from the camera (three fog = view depth); never starts within 25 m; the player (6-15 m from the lens) gets 0 haze on foot and flying 20 / 60 m',()=>{
 for(const [h,base0] of [[3,130],[3,150],[20,130],[60,130],[60,150]]){const D=K.contentDist(base0,h,1400),f=K.contentFog(D,1400);assert.ok(f.near>=25,'near '+f.near);
  for(const d of [6,10,15]){const fog=Math.max(0,Math.min(1,(d-f.near)/(f.far-f.near)));assert.equal(fog,0);}console.log('     h '+h+' D '+D+': haze from '+f.near.toFixed(0)+' m');}
 assert.ok(K.contentFog(10,1400).near>=25,'floor');});
ok('2 shadow box (ii): the low views centre the capped box on the ground the view looks at, never farther than half the box - 12 m ahead (the walker always inside, 12 m margin); 4 views x walk / fly; a small turn keeps it (hysteresis)',()=>{
 const fwd=h=>[Math.sin(h),Math.cos(h)];
 for(const [mode,alt,look] of [['walk',0,9],['walk',0,Infinity],['fly',20,45],['fly',60,140]])for(const view of ['classic','close','behind','eye'])for(const ph of [true,false]){
  const side=Math.sqrt(K.shadowCap(ph,alt+3)),[fx,fz]=fwd(.7),a=K.shadowAim(10,-5,fx,fz,look,side,null),d=Math.hypot(a.x-10,a.z+5);
  assert.ok(d<=side/2-K.SHADOW_AIM.back+1e-9,mode+' '+view+' inside: '+d+' / '+side);assert.ok(d>=K.SHADOW_AIM.min-1e-9);assert.ok(((a.x-10)*fx+(a.z+5)*fz)>0,'ahead');
  if(view==='behind'&&ph)console.log('     '+mode+(alt?' '+alt+' m':'')+' look '+look+' m: box '+side.toFixed(0)+' m, centre '+d.toFixed(0)+' m ahead (was 76-85 m on foot, 110-240 m flying: CAM-SH probe 001)');}
 const side=100,a=K.shadowAim(0,0,0,1,40,side,null),b=K.shadowAim(0,0,Math.sin(.2),Math.cos(.2),40,side,a);assert.equal(b,a,'11 deg turn keeps the box');
 const c=K.shadowAim(0,0,1,0,40,side,a);assert.notEqual(c,a,'a 90 deg turn moves it');const e=K.shadowAim(30,0,0,1,40,side,a);assert.notEqual(e,a,'walker leaving the margin moves it');
 assert.ok(/aimHook\(sf,F,P\)/.test(src('lib/town/camViews/index.ts'))&&/Math\.round\(dr\/tX\)\*tX/.test(src('lib/town/camViews/index.ts')),'whole texels (no shimmer); only in the low views');});
ok('3 foot ring: with the camera views on it is hidden in every view and mode (one unconditional line in the hook), its "hidden behind a building" state (depth test off) kept; switch off: Town untouched',()=>{
 assert.equal(I.hideFootRing({material:{depthTest:true}},'classic'),true);assert.equal(I.hideFootRing({material:{depthTest:false}},'classic'),false);/* RING-2: the orange state only in Original (tests/camviews-rings.cjs) */
 const s=src('lib/town/camViews/index.ts');assert.ok(/if\(footRing\)\{const L=\(footRing as unknown as \{layers:\{mask:number\}\}\)\.layers,m=hideFootRing\(footRing,d\.view\)\?RING_OFF_MASK:1;/.test(s),'CAM-FIX-5: off the camera layer (the marker still sees ring.visible)');
 const hook=s.slice(s.indexOf('function frame(cam:Cam,p:number)'));const at=hook.indexOf('hideFootRing(footRing,d.view)?RING_OFF_MASK:1'),gate=hook.slice(0,at);assert.ok(!/if\(d\.writing[^{]*\{[^}]*$/.test(gate.slice(-200)),'not inside a view-only branch');
 assert.ok(/ring\.visible=!fieldMenu\.current&&!vendingHide&&rideRef\.current!=='jetpack'&&!party\?\.meRing/.test(src('components/Town.tsx')),'Town\'s ring line as today (switch off)');});
ok('4 player effects: every name in PLAYER_FX exists in its module; lens within 0.8 m = nothing of the player drawn (instances scaled to 0), 2.5 m+ untouched; Eye level flying hides them; render order above the labels',()=>{
 const all=['lib/graphics/jetExhaust.ts','lib/graphics/flightTrail.ts','lib/graphics/rideTrail.ts','lib/graphics/landingDust.ts','lib/graphics/sonicBurst.ts','lib/graphics/jetpackBreakup.ts','lib/graphics/parachuteTrail.ts','lib/graphics/rideSplash.ts'].map(f=>fs.existsSync(path.join(base,f))?src(f):'').join('\n');
 for(const n of I.PLAYER_FX)assert.ok(all.includes("'"+n+"'"),n+' missing');
 assert.equal(I.lensFade(.8),0);assert.equal(I.lensFade(.5),0);assert.equal(I.lensFade(2.5),1);assert.ok(I.lensFade(1.6)>0&&I.lensFade(1.6)<1);
 const m=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial(),3);const o=new T.Object3D();for(const [i,z] of [[0,.5],[1,1.6],[2,4]]){o.position.set(0,0,z);o.scale.setScalar(.3);o.updateMatrix();m.setMatrixAt(i,o.matrix);}m.count=3;
 assert.equal(I.nearFade(m,0,0,0),2);const sc=i=>{const a=new T.Matrix4();m.getMatrixAt(i,a);return new T.Vector3().setFromMatrixScale(a).x;};assert.equal(sc(0),0);assert.ok(sc(1)>0&&sc(1)<.3);assert.ok(Math.abs(sc(2)-.3)<1e-6);
 assert.ok(I.FX_ORDER>11,'after the hidden pin (11) and the job badges (3)');const s=src('lib/town/camViews/index.ts');assert.ok(/gone\|\|eye&&flying\)\{o\.visible=false/.test(s),'Eye flying: not drawn');});
ok('5 labels: an always-pass label behind the player that overlaps the player (flying: the exhaust column too) is not drawn; beside it or in front of it: drawn; past 60 m it shrinks away by 75 m',()=>{
 assert.equal(I.labelScale(0,1,30,.8,.4,0,0,6,false),0,'behind the player, over the body');assert.equal(I.labelScale(0,-12,30,.8,.4,0,-.5,6,true),0,'over the exhaust (flying)');
 assert.equal(I.labelScale(10,1,30,.8,.4,0,0,6,false),1,'beside');assert.equal(I.labelScale(0,1,4,.8,.4,0,0,6,false),1,'in front of the player');
 assert.equal(I.labelScale(30,0,60,.8,.4,0,0,6,false),1);assert.ok(I.labelScale(30,0,70,.8,.4,0,0,6,false)<.5);assert.equal(I.labelScale(30,0,80,.8,.4,0,0,6,false),0);});
ok('6 turn-round constants (core.ts BACK_CTL): peaks <= 420 deg/s on foot / ride / flight, <= 360 in Eye level; a stick > 120 deg from forward = back',()=>{
 for(const k of ['foot','ride','fly'])assert.ok(C.BACK_CTL[k].max*180/Math.PI<=420);assert.ok(C.BACK_CTL.eye.max*180/Math.PI<=360);assert.ok(Math.abs(C.BACK_CONE*180/Math.PI-120)<.5);});
console.log(failed?`\n${failed} FAILED`:'\nall ok');process.exit(failed?1:0);
