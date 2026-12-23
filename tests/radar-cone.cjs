#!/usr/bin/env node
// radar-cone (RADAR-1, owner Dec 19 2026): the minimap's view cone.
//  1. apex on the "You" dot: the cone path starts at 0 0 and its svg shares the dot svg's viewBox (centred on the player), both inset 0
//  2. heading = the camera's: for each view (Behind you / Close / Original / Eye level) built by the real director pose, on foot and
//     flying, camHeading() returns the drawn camera's horizontal look direction, and the cone's CSS rotation points the wedge there
//  3. spread = the camera's horizontal FOV (portrait phone and desktop aspect)
//  4. heat: the cone is written from the same frame writer as the layer, only on whole-degree changes; Town passes the frame's camera
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');const base=path.resolve(__dirname,'..');
const ts=require('typescript'),T=require('three');const cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,TextDecoder,require:id=>id==='three'?T:id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(id)});return m.exports;}
const C=load(path.join(base,'lib/town/camViews/core.ts')),S=load(path.join(base,'lib/town/positionStore.ts'));
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const src=fs.readFileSync(path.join(base,'components/IslandOverview.tsx'),'utf8'),town=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8'),css=fs.readFileSync(path.join(base,'app/globals.css'),'utf8');
const env=(o={})=>Object.assign({px:10,py:0,pz:-5,fx:28,fy:23,fz:25,aspect:.46,phone:true,fov0:40,far0:500,lowFar:160,lift:0},o);
const wrap=a=>{a=((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;return a;};
// the cone's own maths, as IslandOverview writes it
const coneRot=yaw=>Math.round(180-yaw*180/Math.PI);
const wedgeDir=deg=>{const r=deg*Math.PI/180;return [Math.sin(r),-Math.cos(r)];};// CSS rotate(deg) of the up-pointing wedge, svg coords (x, y=z)
function camFor(view,heading,aspect,extra={}){const e=env(Object.assign({aspect,phone:aspect<1},extra)),p=C.viewPose(view,e,heading,C.newPose());
 const cam=new T.PerspectiveCamera(p.fov||40,aspect,1,500);cam.position.set(p.x,p.y,p.z);cam.lookAt(p.lx,p.ly,p.lz);cam.updateMatrixWorld(true);cam.updateProjectionMatrix();return cam;}
ok('1 apex on the dot: the wedge starts at 0 0; cone + dot svgs share the centred viewBox and both fill the map',()=>{
 assert.match(src,/export function conePathD\(len:number,deg:number\)\{[^}]*return `M0 0L/);
 assert.match(src,/className="minimap-cone" data-view-cone="" viewBox=\{view\}/);assert.match(src,/className="minimap-player" viewBox=\{view\}/);
 assert.match(src,/const view=position\?`\$\{-radius\} \$\{-radius\} \$\{radius\*2\} \$\{radius\*2\}`/);
 assert.match(css,/\.local-overview \.minimap-cone\{position:absolute;inset:0;width:100%;height:100%;[^}]*transform-origin:50% 50%\}/);
 assert.ok(src.indexOf('className="minimap-cone"')<src.indexOf('className="minimap-player"'),'the dot is drawn over the cone');});
ok('1b owner Dec 22 2026: the triangle is off for now; the maths below stays checked for its return',()=>{assert.match(src,/export const VIEW_CONE=false;/);assert.match(src,/\{VIEW_CONE&&frames&&<svg ref=\{cone\}/);});
ok('2 heading = the drawn camera: four views x on foot / flying x 24 headings, cone points where the camera looks',()=>{let n=0;
 for(const view of ['behind','close','classic','eye'])for(const fly of [0,1])for(let i=0;i<24;i++){const h=-Math.PI+i*Math.PI/12,cam=camFor(view,h,1440/900,{fly,py:fly?28:0});
  const dir=new T.Vector3();cam.getWorldDirection(dir);const want=Math.atan2(dir.x,dir.z),got=S.camHeading(cam,{yaw:0,hfov:0}).yaw;
  assert.ok(Math.abs(wrap(got-want))<1e-6,`${view} fly ${fly} h ${h.toFixed(2)}: ${got} vs ${want}`);
  if(view==='behind'||view==='eye')assert.ok(Math.abs(wrap(got-h))<.05,`${view}: looks along the walker's heading`);
  const [wx,wz]=wedgeDir(coneRot(got)),len=Math.hypot(dir.x,dir.z);assert.ok((wx*dir.x+wz*dir.z)/len>Math.cos(Math.PI/180*.6),`${view}: wedge within a degree of the look`);n++;}
 assert.equal(n,192);});
ok('2b looking straight down (a top view) still has a heading: the screen\'s up',()=>{const cam=new T.PerspectiveCamera(40,1,1,500);cam.position.set(0,50,0);cam.up.set(0,0,-1);cam.lookAt(0,0,0);cam.updateMatrixWorld(true);
 const y=S.camHeading(cam,{yaw:0,hfov:0}).yaw;assert.ok(Number.isFinite(y)&&Math.abs(wrap(y-Math.PI))<1e-6,'screen up = -z = north: yaw pi, got '+y);});
ok('3 spread = horizontal FOV: portrait phone and desktop, every view',()=>{for(const aspect of [390/844,1440/900])for(const view of ['behind','close','classic','eye']){const cam=camFor(view,.4,aspect);
  const want=2*Math.atan(Math.tan(cam.fov*Math.PI/360)*aspect),got=S.camHeading(cam,{yaw:0,hfov:0}).hfov;assert.ok(Math.abs(got-want)<1e-6,`${view} ${aspect.toFixed(2)}`);}
 const p=S.camHeading(camFor('behind',0,390/844),{yaw:0,hfov:0}).hfov,d=S.camHeading(camFor('behind',0,1440/900),{yaw:0,hfov:0}).hfov;assert.ok(d>p,'desktop wider than a portrait phone');
 assert.match(src,/conePathD\(coneLen,spread\)/);});
ok('3b the wedge geometry: opening = the spread, length = half the map radius',()=>{
 const m=src.match(/export function conePathD\(len:number,deg:number\)\{(.*?)\}\n/s);assert.ok(m);const f=new Function('len','deg',m[1]);const d=f(32.5,70);
 const n=d.match(/-?[\d.]+/g).map(Number);const ang=Math.atan2(Math.abs(n[2]),-n[3])*2*180/Math.PI;assert.ok(Math.abs(ang-70)<.1,d);assert.ok(Math.abs(Math.hypot(n[2],n[3])-32.5)<.05);
 assert.match(src,/coneLen=radius\*\.5/);});
ok('4 heat: one frame writer, whole-degree writes, Town passes the drawn camera, the store skips work with no listener',()=>{
 assert.match(src,/if\(rot!==lastRot\)\{lastRot=rot;cn\.style\.transform=/);assert.match(src,/if\(spread!==lastSpread\)/);
 assert.equal((town.match(/positionStore\.frame\(location\.x,location\.z,camera\)/g)||[]).length,1);
 const st=S.createPositionStore({x:0,z:0});let hits=0,arg;const cam=camFor('behind',1,1.6);st.frame(1,2,cam);const off=st.subscribeFrame((...a)=>{hits++;arg=a;});st.frame(3,4,cam);off();st.frame(5,6,cam);
 assert.equal(hits,1);assert.equal(arg[0],3);assert.ok(Math.abs(wrap(arg[2]-1))<.05);assert.ok(arg[3]>0);});
ok('5 look: see-through fill (ink, 0.34 at the dot fading to 0.12) and a soft cream edge',()=>{assert.match(src,/stopOpacity="\.34"/);assert.match(src,/stopOpacity="\.12"/);assert.match(src,/strokeOpacity="\.85"/);});
ok('6 one cone: the camera views no longer hang their own (detached in Safari) cone on the View map button',()=>{const cv=fs.readFileSync(path.join(base,'lib/town/camViews/index.ts'),'utf8');
 assert.ok(!/dataset\.camCone|data-cam-cone|coneA/.test(cv),'old camViews cone still present');assert.equal((src.match(/data-view-cone/g)||[]).length,1);});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('radar-cone: all passed');
