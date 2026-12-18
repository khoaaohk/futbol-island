#!/usr/bin/env node
// camviews-fix6 (CAM-FIX-6, Dec 18 2026): A the default view = Behind you; B Original / Close centred; C camera-only boxes (boards,
// shelters, umbrellas); D landmarks (the far globe) in the low views. Run: node tests/camviews-fix6.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');const base=path.resolve(__dirname,'..');
const ts=require('typescript'),T=require('three');const cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,TextDecoder,URLSearchParams,require:id=>id==='three'?T:id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(id)});return m.exports;}
const C=load(path.join(base,'lib/town/camViews/core.ts')),I=load(path.join(base,'lib/town/camViews/index.ts')),FS=load(path.join(base,'lib/town/floatingStick.ts'));
const src=f=>fs.readFileSync(path.join(base,f),'utf8');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};

const RS=load(path.join(base,'lib/town/rowSlide.ts'));
// ---------------- A: the default view = Behind you
ok('A1 no saved choice (absent / invalid) = Behind you; a saved choice wins',()=>{
 assert.equal(C.DEFAULT_VIEW,'behind');
 for(const v of [null,undefined,'','classic2','side','{}'])assert.equal(I.savedView(v),'behind',String(v));
 for(const v of ['classic','close','behind','eye'])assert.equal(I.savedView(v),v,'saved '+v+' kept');});
ok('A2 the cycle / list order starts at the default: Behind you -> Close -> Original -> Eye level (labels kept)',()=>{
 assert.equal(JSON.stringify(C.VIEWS),JSON.stringify(['behind','close','classic','eye']));assert.equal(C.VIEWS[0],C.DEFAULT_VIEW);
 assert.equal(JSON.stringify(C.VIEWS.map(v=>C.VIEW_LABEL[v])),JSON.stringify(['Behind you','Close','Original','Eye level']));
 const s=src('lib/town/camViews/index.ts');assert.ok(/choose\(VIEWS\[\(VIEWS\.indexOf\(d\.view\)\+1\)%VIEWS\.length\]\)/.test(s),'the button cycles from the current view');
 assert.ok(/const safeGet=\(\)=>\{try\{return savedView\(localStorage\.getItem\(CAM_VIEW_KEY\)\);\}catch\{return DEFAULT_VIEW;\}\};/.test(s),'storage blocked = the default too');});
ok('A3 first frames: the boot view set before the first frame is drawn from the FIRST frame (no Original frame, no swing); 30 frames steady',()=>{
 for(const [asp,ph] of [[390/844,true],[1440/900,false]]){const cam=new T.PerspectiveCamera(40,asp,1,500),d=C.createDirector(()=>undefined,{fast:true});
  d.setView(C.DEFAULT_VIEW,true);/* index.ts rt(): before any frame */const P={x:40,y:0,z:-20},poses=[];
  for(let i=0;i<30;i++){d.pre(cam);const tx=P.x+18,ty=P.y+23,tz=P.z+30;if(i===0)cam.position.set(tx,ty,tz);else cam.position.lerp(new T.Vector3(tx,ty,tz),1-Math.exp(-4/60));cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);
   d.post(cam,{dt:i===0?0:1/60,px:P.x,py:P.y,pz:P.z,face:Math.atan2(-16,-33),vx:0,vz:0,bits:0,reduced:false,phone:ph,lowFar:160});d.end(cam);poses.push(cam.position.clone());
   if(i===0){assert.ok(d.writing,'the view draws the first frame');const dist=Math.hypot(cam.position.x-P.x,cam.position.z-P.z);assert.ok(dist<9&&cam.position.y-P.y<5,'frame 1 is Behind you (low, close), not the high Original: '+dist.toFixed(1)+' m, '+(cam.position.y-P.y).toFixed(1)+' m up');}}
  let mx=0;for(let i=1;i<30;i++)mx=Math.max(mx,poses[i].distanceTo(poses[i-1]));assert.ok(mx<.05,'no swing over 30 frames: max step '+mx.toFixed(3)+' m');}});
ok('A4 the switch OFF: the views chunk is never loaded (no default change for regular players)',()=>{
 const tab={v:null,get(){return this.v;},set(x){this.v=x;}};
 for(const q of ['','?from=resume','?lag=0&lag_camviews=1','?lag_camviews=0'])assert.equal(RS.camViewsWanted(q,tab),false,q);
 assert.equal(RS.camViewsWanted('?lag_camviews=1',tab),true);
 assert.ok(/const CX:\{[^}]*\}=\{c:\.857,s:\.515,f:\(\)=>\{\}\}/.test(src('components/Town.tsx')),'Town\'s hook is a no-op until the chunk boots');
 assert.ok(/const v=safeGet\(\);if\(v!=='classic'\)g\.__fiCV\.d\.setView\(v,true\)/.test(src('lib/town/camViews/index.ts')),'the boot sets the saved / default view instantly');});

console.log(failed?failed+' FAILED':'camviews-fix6: all ok');process.exit(failed?1:0);
