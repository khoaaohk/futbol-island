// sit-restore (Dec 14 2026; owner's iPhone: "after sitting and watching the stadium game and flying again it's zoomed out further, things are
// smaller and the globe is stretched"). Two lenses share the island camera in the new bowl: the stand / corridor view
// (stadium2/interiorView.ts installInteriorView().apply, Town calls it FIRST) and the stadium seat (stadiumSit.ts applyCamera, right
// after). The bug: on the rise from a seat the interior view saved the seat's 72-degree portrait lens as its base and put THAT back when
// it let go (take-off): fov 72 for good (the island's is 40). This test runs the REAL interiorView.apply and the REAL lens lines of
// stadiumSit.applyCamera (sliced from its source: stadiumSit.ts is first-load and pulls the crowd / feed / screen) in Town's frame order,
// with the real sit machine (stadiumSeats.ts), over every exit path, and checks {fov, zoom, aspect, near, far} come back to the pre-sit
// values; the seat's far plane holds while seated (heat); a double stand-up is safe; the feed and the sit path never touch the main
// camera's projection or the renderer's resolution. usage: node tests/stadium2-sit-restore.cjs   (IV_FILE=<path> to test another interiorView)
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();let LAND=null;
const tx=src=>ts.transpileModule(src,{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 vm.runInNewContext(tx(fs.readFileSync(file,'utf8')),{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
LAND=load(path.join(base,'lib/town/stadium2Land.ts'));
const L=load(path.join(base,'lib/town/stadium2/layout.ts')),IV=load(process.env.IV_FILE?path.resolve(process.env.IV_FILE):path.join(base,'lib/town/stadium2/interiorView.ts')),SS=load(path.join(base,'lib/town/stadiumSeats.ts'));
const P=L.s2Params(),B=P.baseY;
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok  ',name);};

// ---- the seat's lens: the REAL lines of stadiumSit.applyCamera (far plane + portrait fov), sliced from the source ----------------------
const SIT_SRC=fs.readFileSync(path.join(base,'lib/town/stadiumSit.ts'),'utf8');
const a0=SIT_SRC.indexOf('if(m.blend>.5){if(!farSaved)'),a1=SIT_SRC.indexOf('\n',SIT_SRC.indexOf('else if(fovSaved){camera.fov=fovSaved;'));
assert.ok(a0>0&&a1>a0,'stadiumSit.applyCamera lens lines found');
const S2_SEAT_FAR=+/S2_SEAT_FAR=(\d+)/.exec(SIT_SRC)[1],SEAT_FAR=+/SEAT_FAR=(\d+)/.exec(SIT_SRC)[1];
const lensFn=new Function('S','camera',tx('with(S){'+SIT_SRC.slice(a0,a1)+'\n}'));
function sitLens(m){// the sit runtime's own closure state (farSaved, fovSaved, view) + its applyCamera lens
 const S={m,farSaved:0,fovSaved:0,view:null,S2_SEAT_FAR,SEAT_FAR,PORTRAIT_FOV:SS.PORTRAIT_FOV,seatView:()=>({x:0,y:0,z:0,lx:0,ly:0,lz:0,s2:true,fovP:72})};
 return {S,apply(camera){if(m.blend<=0)S.view=null;lensFn(S,camera);}};}

// ---- a recording camera (Town's island camera: fov 40, far 500, near 1, portrait iPhone 390 x 664) --------------------------------------
function mkCam(aspect=390/664){const c={fov:40,zoom:1,aspect,near:1,far:500,proj:0,position:{x:0,y:0,z:0,set(x,y,z){this.x=x;this.y=y;this.z=z;}},quaternion:{x:0,y:0,z:0,w:1},lookAt(){},updateProjectionMatrix(){c.proj++;}};return c;}
const lens=c=>({fov:+c.fov.toFixed(4),zoom:c.zoom,aspect:+c.aspect.toFixed(4),near:c.near,far:c.far});

// ---- the frame loop in Town's order: movement tick (stepSit), follow camera, interior view, seat lens -----------------------------------
const st=at=>{const q=L.s2World(L.sideById('east'),37,30,0);return {x:q.x,z:q.z};};// the east lower stand's pitch side: the stand camera's zone
function world(){const api=IV.installInteriorView(),scene={isScene:true,background:{r:.6,g:.7,b:.9}},root={rotation:{y:0},parent:scene};
 const cam=mkCam(),m=SS.createSitMachine(),seat=lens0=>0;const sl=sitLens(m),spot=st();
 const w={api,cam,m,sl,at:{x:spot.x,z:spot.z},floor:B,flying:false,joined:false,push:0,walk:true,away:false,reduced:false,
  frame(dt=1/30){SS.stepSit(m,dt,{push:w.push,walk:w.walk,away:w.away,reduced:w.reduced});
   cam.position.set(w.at.x+18,w.floor+23,w.at.z+30);// the follow camera
   api.apply(cam,dt,w.at,w.floor,root,w.flying,{seated:SS.sitHeld(m),phase:m.phase},{current:null},{joined:w.joined},{active:false},w.reduced);
   sl.apply(cam);},
  run(k,dt){for(let i=0;i<k;i++)w.frame(dt);},
  sit(){assert.ok(SS.sitDown(m,{id:'e1',x:w.at.x,z:w.at.z,y:w.floor,yaw:0},w.reduced));},
  out(){w.at={x:-175,z:-53.5};w.floor=B;},// the forecourt / plaza: no interior view
 };return w;}
const fresh=()=>{const w=world();w.out();w.run(20);return lens(w.cam);};// fresh on the plaza
const FRESH=fresh();
const check=(w,label)=>{w.out();w.run(40);w.flying=true;w.run(60);assert.deepEqual(lens(w.cam),FRESH,label+': walking out + flying, the lens is the fresh one');w.flying=false;w.run(30);assert.deepEqual(lens(w.cam),FRESH,label+': landed');};

ok('fresh lens on the plaza = the island camera (fov 40, far 500, near 1, zoom 1)',()=>{assert.deepEqual(FRESH,{fov:40,zoom:1,aspect:+(390/664).toFixed(4),near:1,far:500});});

ok('sit -> watch 20 s -> Stand up -> walk out -> fly: the lens comes back (the owner\'s report); seated: the seat lens holds (fov 72, far S2_SEAT_FAR)',()=>{
 const w=world();w.run(60);const stand=lens(w.cam);assert.ok(w.api.view.state.w>.9,'the stand view holds the camera in the stands');
 w.sit();w.run(30*20);assert.equal(w.cam.fov,72,'seated portrait fov');assert.equal(w.cam.far,S2_SEAT_FAR,'the seat far plane holds while seated (heat; the stand view used to put its own back every frame)');
 SS.standUp(w.m,false);w.run(30);assert.equal(w.m.phase,'standing');assert.deepEqual(lens(w.cam),stand,'back in the stands: the stand view\'s lens, as before sitting');
 check(w,'Stand up');});

for(const [name,act,undo] of [
 ['the stick (push past STAND_PUSH)',w=>{w.push=1;},w=>{w.push=0;}],
 ['a teleport / map trip while seated (away)',w=>{w.away=true;w.at={x:w.at.x+30,z:w.at.z};},w=>{w.away=false;}],
 ['a ride / take-off from the seat (not on foot)',w=>{w.walk=false;w.flying=true;},w=>{w.walk=true;w.flying=false;}],
 ['joining the match from the seat (live.joined, not on foot)',w=>{w.walk=false;w.joined=true;},w=>{w.walk=true;w.joined=false;}],
 ['reduced motion (the snap)',w=>{w.reduced=true;w.push=1;},w=>{w.push=0;}],
])ok('exit path: '+name,()=>{const w=world();w.run(60);w.sit();w.run(90);act(w);w.run(45);undo(w);w.run(30);assert.equal(w.m.phase,'standing');check(w,name);});

ok('exit path: the match ends while seated, then Stand up (the lens is the seat\'s, live or not)',()=>{const w=world();w.run(60);w.sit();w.run(300);w.run(300);SS.standUp(w.m,false);w.run(30);check(w,'match over');});

ok('page hidden -> visible while seated (no frames for minutes, then a long dt), then Stand up',()=>{const w=world();w.run(60);w.sit();w.run(60);/* hidden: the loop sleeps */w.frame(.1);w.run(30,.1);SS.standUp(w.m,false);w.run(20,.1);check(w,'hidden');});

ok('orientation change while seated (portrait -> landscape -> portrait), then Stand up: the portrait fov comes back to 40',()=>{const w=world();w.run(60);w.sit();w.run(60);
 w.cam.aspect=664/390;w.run(10);assert.equal(w.cam.fov,40,'landscape: the seat lens lets go of the fov');w.cam.aspect=390/664;w.run(30);assert.equal(w.cam.fov,72);SS.standUp(w.m,false);w.run(30);check(w,'orientation');});

ok('upper deck vs lower deck (another stand zone floor) and sitting twice in a row',()=>{const w=world();const F=L.deckFrame(L.sideById('east'));const q=L.s2World(L.sideById('east'),F.aisleBack-1,0,0);w.at={x:q.x,z:q.z};w.floor=B+F.aisleH;w.run(60);
 for(let i=0;i<2;i++){w.sit();w.run(120);SS.standUp(w.m,false);w.run(40);}check(w,'upper deck x2');});

ok('double exit is safe: Stand up pressed twice, mid-rise and after (no second restore, the lens stays exact)',()=>{const w=world();w.run(60);w.sit();w.run(90);
 assert.equal(SS.standUp(w.m,false),true);w.run(5);assert.equal(SS.standUp(w.m,false),false,'a second stand-up mid-rise is a no-op');w.run(40);assert.equal(SS.standUp(w.m,false),false);w.run(5);check(w,'double exit');});

ok('the big-screen feed and the sit path never write the MAIN camera\'s projection or the renderer\'s resolution',()=>{
 const feed=fs.readFileSync(path.join(base,'lib/town/stadiumFeed.ts'),'utf8'),scr=fs.readFileSync(path.join(base,'lib/town/stadiumScreen.ts'),'utf8');
 for(const [f,src] of [['stadiumFeed',feed],['stadiumScreen',scr]]){assert.ok(!/\bcamera\.(fov|far|near|aspect|zoom)\s*=[^=]/.test(src),f+': no write to the main camera\'s lens');assert.ok(!/\bcamera\.updateProjectionMatrix/.test(src),f+': no main-camera projection update');}
 assert.ok(/cam=new T\.PerspectiveCamera\(/.test(feed),'the feed renders with its own camera');
 for(const [f,src] of [['stadiumFeed',feed],['stadiumSit',SIT_SRC],['interiorView',fs.readFileSync(path.join(base,'lib/town/stadium2/interiorView.ts'),'utf8')]])assert.ok(!/setPixelRatio|renderer\.setSize|setViewport|setScissor/.test(src),f+': no renderer resolution / viewport change');});

console.log(n+' checks passed');
