// camviews-rings (RING-2, Dec 18 2026): owner "i'm still seeing the player ring. we need to remove that for flying, walking, and riding".
// Two player rings were still drawn with the camera views on: (A) Town's cream foot ring, "hidden" on layer 1 that the camera ENABLES
// for the sky dome; (B) the island party's own colour ring (remoteAvatars addLocalRing: my colour, tilted with the flying body).
// Run: node tests/camviews-rings.cjs
const fs=require('fs'),path=require('path'),assert=require('assert'),vm=require('vm');const base=path.join(__dirname,'..');
const ts=require('typescript'),T=require('three');const cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,require:id=>id==='three'?T:id.startsWith('.')?load(path.join(path.dirname(file),id)):require(id)});return m.exports;}
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const src=f=>fs.readFileSync(path.join(base,f),'utf8');
const I=load(path.join(base,'lib/town/camViews/index.ts')),F=load(path.join(base,'lib/multiplayer/meRingFlag.ts'));
const town=src('components/Town.tsx'),cv=src('lib/town/camViews/index.ts'),ra=src('lib/graphics/remoteAvatars.ts'),tb=src('lib/multiplayer/townBridge.ts');
const VIEWS=['classic','close','behind','eye'],MODES=['walk','scooter','bike','moped','jetpack','swim'];
// the camera as Town makes it: layer 0 + layer 1 when the sky dome is on (Town.tsx skyDome)
const cam=new T.PerspectiveCamera();cam.layers.enable(1);
const footRing=()=>{const r=new T.Mesh(new T.RingGeometry(.48,.54,8),new T.MeshBasicMaterial({color:'#fff0b7'}));r.name='player-foot-ring';return r;};
const apply=(r,view)=>{const L=r.layers,m=I.hideFootRing(r,view)?I.RING_OFF_MASK:1;if(L.mask!==m)L.mask=m;};
ok('0 the cause: Town\'s camera enables layer 1 (sky dome), so CAM-FIX-5\'s mask 2 was still drawn; the new mask is on no camera layer',()=>{
 assert.ok(/camera\.layers\.enable\(1\)/.test(town),'Town enables layer 1');const r=footRing();r.layers.mask=2;assert.ok(cam.layers.test(r.layers),'mask 2 drawn (the bug)');
 assert.equal(I.RING_OFF_MASK,1<<27);for(const used of [/layers\.set\(27\)|LAYER\s*=\s*27/])assert.ok(!used.test(town)&&!used.test(src('lib/graphics/scrollingShadowCache.ts')),'27 unused');});
ok('1 foot ring (cream, every ride tint / size): not drawn in 4 views x '+MODES.length+' modes with the views on',()=>{
 for(const v of VIEWS)for(const m of MODES){const r=footRing();r.scale.setScalar({walk:1,scooter:1.65,bike:2.15,moped:2.3,jetpack:1,swim:1}[m]);apply(r,v);assert.ok(!cam.layers.test(r.layers),v+' '+m);
  apply(r,v);assert.ok(!cam.layers.test(r.layers),'stable on the next frame');}});
ok('2 orange behind-a-building state (depth test off): drawn in Original only; hidden in Close / Behind you / Eye; a view switch re-applies it',()=>{
 const r=footRing();r.material.depthTest=false;for(const v of VIEWS){apply(r,v);assert.equal(cam.layers.test(r.layers),v==='classic',v);}
 apply(r,'behind');r.material.depthTest=true;apply(r,'classic');assert.ok(!cam.layers.test(r.layers),'back to cream in Original: hidden');
 assert.ok(/m=hideFootRing\(footRing,d\.view\)\?RING_OFF_MASK:1;if\(L\.mask!==m\)L\.mask=m;\}if\(cx\?\.m\)cx\.m\.on=true;/.test(cv),'every frame, outside a view-only branch');
 const hook=cv.slice(cv.indexOf('function frame(cam:Cam,p:number)'));const gate=hook.slice(0,hook.indexOf('hideFootRing(footRing,d.view)'));assert.ok(!/if\(d\.writing[^{]*\{[^}]*$/.test(gate.slice(-200)),'not view-gated');});
ok('3 party colour ring (mine): not drawn with the views on in every mode incl. jetpack tilt; friends\' rings still drawn; views off = drawn',()=>{
 assert.ok(/function addLocalRing\(l:LocalRing,cam:T\.Vector3\)\{\n  if\(l\.off\)return;/.test(ra),'addLocalRing skips an off ring');
 assert.ok(/ring\.yaw = l\.facing; ring\.off = meRingOff\.on; \}/.test(tb),'the island bridge reads the flag each frame');
 assert.ok(/avatars\.update\(dt, poses, camera, ctx\.reducedMotion\(\), showRing \? ring : null, core\.balls\)/.test(tb),'my spot still reaches duets / bumps / caps (ring passed, only not drawn)');
 assert.ok(/ringAdd\(pose\.x,pose\.y,pose\.z,Math\.sqrt\(d2\),e\.colour/.test(ra)&&!/if\(l\.off\)return;[^\n]*\n[^\n]*ringAdd\(pose/.test(ra),'friends\' ring path untouched');
 assert.equal(F.meRingOff.on,false,'default off: views off (module never loads) = the ring as today');
 assert.ok(!/meRingOff\.on\s*=/.test(tb+ra+town),'only the camera views set it');assert.ok(/m:meRingOff\/\*/.test(town),'Town hands it over on CX');assert.ok(!/meRingFlag/.test(cv),'the lazy chunk imports nothing first-load');});
ok('4 kept rings untouched (aim, lesson, keep-up, coin spots, friends, ride-change burst, loose-ball ring in Eye)',()=>{
 for(const re of [/const threatRing=new T\.Mesh/,/const aimTarget=new T\.Mesh/,/const receiveRing=new T\.Mesh/,/skyMark\.name='keepup-sky-mark'/])assert.ok(re.test(town),String(re));
 assert.ok(!/keepup-sky-mark|threatRing|aimTarget|remote-avatar-rings|coin-spot/.test(cv.slice(cv.indexOf('RING-2'))),'not touched by the camera views');
 assert.ok(/ring=fr0\.clone\(\)/.test(cv),'Eye loose-ball ring kept');});
ok('5 Town first-load code unchanged (switch off): the foot ring line as before',()=>{
 assert.ok(/ring\.visible=!fieldMenu\.current&&!vendingHide&&rideRef\.current!=='jetpack'&&!party\?\.meRing/.test(town));});
console.log(failed?failed+' failed':'all ok');process.exit(failed?1:0);
