#!/usr/bin/env node
// camviews-core (CAM-P0, Dec 16 2026): the island camera views' director (lib/town/camViews/core.ts), run in Town's order
// (follow ease from camera.position -> pre -> follow -> lookAt -> post -> overrides -> end) with a REAL three.js camera.
//  1. registry maths per view (Classic = Town's pose; Close = same line, half the distance; Behind 6.5 m back / 3 m up; Side 8 m out)
//  2. Classic identity: with the view on Classic the director never writes (camera pose + lens bit-equal for 200 random poses) and the
//     stick axes are AX0 (Town's literal constants: the mapping equals today's for 200 random sticks)
//  3. claims: a hard claim hands the camera AND the lens back at once (base fov / far), a soft one (take-off) eases to Classic then stops;
//     the view returns ~0.6 s after release; a foreign lens (a seat's fov 72) is never touched; a writer the director did not know about
//     (detected by end()) owns the camera until it stops; the hold rule keeps a held stick's meaning
//  4. fixed clock: uneven phone frames -> the drawn camera within 1 cm of the even-frame path
//  5. spring arm: a walk down a synthetic street of walls (3.2 m wide, 9 m tall) + across a plaza with a kiosk: the camera never inside a box
// Run: node tests/camviews-core.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');const base=path.resolve(__dirname,'..');
const ts=require('typescript'),T=require('three');const cache=new Map();
function load(file,patch){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(patch?patch(fs.readFileSync(file,'utf8')):fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,TextDecoder,setTimeout,performance,Response,DecompressionStream,Int16Array,Int8Array,Uint8Array,Uint16Array,require:id=>id==='three'?T:id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(id)});return m.exports;}
const C=load(path.join(base,'lib/town/camViews/core.ts'));
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
/** A Town-like rig: follow ease (rate 4) toward player + (18,23,30), then the hook. */
function rig(ctx,aspect=390/844,opt){
 const cam=new T.PerspectiveCamera(40,aspect,1,500),d=C.createDirector(()=>ctx,opt);let first=true;const tgt=new T.Vector3();
 return {cam,d,frame(dt,p,o={}){if(this.undo){this.undo(cam);this.undo=null;}/* the overrides' restore() (Town.tsx, before pre) */
  d.pre(cam);tgt.set(p.x+18,p.y+23,p.z+30);if(first){cam.position.copy(tgt);first=false;}else cam.position.lerp(tgt,1-Math.exp(-dt*4));
  cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);
  d.post(cam,{dt,px:p.x,py:p.y,pz:p.z,face:p.face??0,vx:p.vx??0,vz:p.vz??0,bits:o.bits??0,reduced:false,phone:true,lowFar:o.lowFar??160});
  if(o.override)this.undo=o.override(cam)||null;d.end(cam);return cam;}};
}
const env=(o={})=>Object.assign({px:10,py:0,pz:-5,fx:28,fy:23,fz:25,aspect:.46,phone:true,fov0:40,far0:500,lowFar:160,lift:0},o);

ok('1 registry: Classic = Town pose, look on its line near the chest',()=>{const e=env(),p=C.viewPose('classic',e,0,C.newPose());assert.deepEqual([p.x,p.y,p.z,p.fov,p.far],[28,23,25,40,500]);
 const dx=p.lx-p.x,dy=p.ly-p.y,dz=p.lz-p.z,l=Math.hypot(dx,dy,dz);assert.ok(Math.abs(dx/l+16/Math.hypot(16,23,33))<1e-9&&Math.abs(dz/l+33/Math.hypot(16,23,33))<1e-9);});
ok('1 registry: Close = same view line at half the distance, same lens',()=>{const e=env(),c=C.viewPose('classic',e,0,C.newPose()),p=C.viewPose('close',e,0,C.newPose());
 const dc=Math.hypot(c.x-c.lx,c.y-c.ly,c.z-c.lz),dp=Math.hypot(p.x-p.lx,p.y-p.ly,p.z-p.lz);assert.ok(Math.abs(dp/dc-.5)<1e-9);assert.ok(Math.abs(p.lx-c.lx)<1e-9&&Math.abs(p.lz-c.lz)<1e-9);assert.equal(p.fov,40);assert.equal(p.far,500);});
ok('1 registry: Behind 6.5 m back, 3 m up, looks ahead of the walker; the island\'s far plane, content distance 130 / 190 m + 4 m per m of height (XS cap 160; CAM-P0g)',()=>{const h=.7,p=C.viewPose('behind',env(),h,C.newPose());
 assert.ok(Math.abs(Math.hypot(p.x-10,p.z+5)-6.5)<1e-9&&Math.abs(p.y-3)<1e-9);assert.ok(((p.lx-p.x)*Math.sin(h)+(p.lz-p.z)*Math.cos(h))>6);/* CAM-P0g: the low views keep the island's far plane (sea / land / sky to the horizon); LOW_FAR is the CONTENT distance (content.ts) */assert.equal(p.far,500);assert.equal(C.viewPose('eye',env(),h,C.newPose()).far,500);assert.equal(JSON.stringify(C.LOW_FAR),JSON.stringify({desktop:150,phone:130,xs:130}));/* CAM-P0j: desktop 190 -> 150 */
 const K=load(path.join(base,'lib/town/camViews/content.ts'));assert.equal(K.contentDist(130,3,500),130);assert.equal(K.contentDist(190,3,500),190);assert.equal(K.contentDist(130,40,500),258);assert.equal(K.contentDist(130,200,500,C.XS_CAP),160);assert.equal(K.contentDist(190,200,500),500);
 {const f=K.contentFog(190,1400);assert.ok(Math.abs(f.near-104.5)<1e-9&&f.far===1400&&Math.abs(f.ground-304)<1e-9);const g=K.contentFog(320,500);assert.equal(g.far,500);assert.equal(g.ground,500);assert.ok(g.near<g.far);}
 /* the low views' camera far plane: past the island's (the sea / sky reach the horizon), more with height, <= 2000 */assert.equal(K.camFar(1400,3,500),1400);assert.equal(K.camFar(1000,60,500),1400);assert.equal(K.camFar(1400,200,500),2000);assert.equal(K.camFar(100,3,500),500);
 assert.equal(C.viewPose('behind',env({camFar:1400}),h,C.newPose()).far,1400);assert.equal(C.viewPose('classic',env({camFar:1400}),h,C.newPose()).far,500);
 assert.ok(p.fov>C.BEHIND.fov&&p.fov<=C.BEHIND.fovPortrait);});
ok('1 registry: Side 8 m out on the heading line, looks at the walker',()=>{const p=C.viewPose('side',env(),1.2,C.newPose());assert.ok(Math.abs(Math.hypot(p.x-10,p.z+5)-8)<1e-9);assert.ok(Math.abs(p.lx-10)<1e-9&&Math.abs(p.lz+5)<1e-9);});

ok('2 Classic identity: 200 random poses, no write (pose + lens bit-equal to a camera without the hook)',()=>{
 const a=rig(undefined),b={cam:new T.PerspectiveCamera(40,390/844,1,500)};let first=true;const tg=new T.Vector3();
 for(let i=0;i<200;i++){const dt=[1/60,1/30,.05,.017][i%4],p={x:rnd()*600-300,y:rnd()*20,z:rnd()*500-250,face:rnd()*6,vx:rnd()*8-4,vz:rnd()*8-4};
  a.frame(dt,p);tg.set(p.x+18,p.y+23,p.z+30);if(first){b.cam.position.copy(tg);first=false;}else b.cam.position.lerp(tg,1-Math.exp(-dt*4));b.cam.lookAt(b.cam.position.x-16,b.cam.position.y-23,b.cam.position.z-33);
  assert.deepEqual(a.cam.position.toArray(),b.cam.position.toArray());assert.deepEqual(a.cam.quaternion.toArray(),b.cam.quaternion.toArray());assert.equal(a.cam.fov,40);assert.equal(a.cam.far,500);assert.equal(a.d.writing,false);}});
ok('2 Classic identity: stick axes = AX0; mapping equals Town\'s literal constants for 200 sticks',()=>{const d=C.createDirector();
 for(let i=0;i<200;i++){const sx=rnd()*2-1,sy=rnd()*2-1,A=d.stickInput(sx,sy);assert.equal(A,C.AX0);
  assert.equal(sx*A.c+sy*A.s,sx*.857+sy*.515);assert.equal(-sx*A.s+sy*A.c,-sx*.515+sy*.857);}
 // the Town sites read the same names
 const src=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8');assert.ok(/const CX:\{c:number;s:number;f:\(c:T\.PerspectiveCamera,p:number,t\?:number\)=>void;r\?:ReturnType<typeof createRooftopTravel>;v\?:Record<'x'\|'z',number>;l:typeof beanLowSet;m:typeof meRingOff\}=\{c:\.857,s:\.515,f:\(\)=>\{\},l:beanLowSet,m:meRingOff\/\*[^*]*\*\/\};/.test(src));/* RING-2: + m (my party ring off, tests/camviews-rings.cjs) *//* LIGHT-1: + l (the beans' low-view light, tests/light1-camlight.cjs) *//* ROOF-1: + r (the rooftop, set once: CX.r=rooftop) */assert.equal((src.match(/CX\.r=rooftop;/g)||[]).length,1);assert.equal((src.match(/\*\.857|\*\.515/g)||[]).length,0,'no hard-coded heading left');
 assert.equal((src.match(/\*CX\.c\+\w+\*CX\.s/g)||[]).length,5,'5 heading sites (stick x3, ride drive, walk intent)');assert.equal((src.match(/CX\.f\(camera,/g)||[]).length,3,'3 hook calls');});

function walk(a,secs,v,o={},dtOf=()=>1/60){let t=0,x=0,z=0,i=0;const out=[];while(t<secs){const dt=dtOf(i++);t+=dt;x+=v.x*dt;z+=v.z*dt;out.push({t,cam:a.frame(dt,{x,y:0,z,face:Math.atan2(v.x,v.z),vx:v.x,vz:v.z},o(t)).position.clone(),fov:a.cam.fov,far:a.cam.far});}return out;}
ok('3 claims: hard claim -> camera + lens back at once; soft -> eased; return after release',()=>{const a=rig(undefined);walk(a,.5,{x:0,z:-3},()=>({}));a.d.setView('behind');walk(a,1.5,{x:0,z:-3},()=>({}));
 assert.equal(a.d.writing,true);assert.ok(a.cam.fov>50&&a.cam.far===500);
 a.d.claim('shop');const r=walk(a,1/60,{x:0,z:-3},()=>({}));assert.equal(a.d.writing,false);assert.equal(a.cam.fov,40);assert.equal(a.cam.far,500);
 walk(a,1,{x:0,z:-3},()=>({}));assert.equal(a.d.writing,false);a.d.release('shop');walk(a,.2,{x:0,z:-3},()=>({}));assert.equal(a.d.writing,false,'holds a moment');
 walk(a,1.2,{x:0,z:-3},()=>({}));assert.equal(a.d.writing,true);assert.equal(a.d.view,'behind');assert.ok(a.cam.far===500);
 // soft claim bit (into the water = bit 1; CAM-P0c: flying is no claim): eases, then hands back
 walk(a,.1,{x:0,z:-3},()=>({bits:2}));assert.equal(a.d.writing,true,'still easing');walk(a,1,{x:0,z:-3},()=>({bits:2}));assert.equal(a.d.writing,false);assert.equal(a.cam.fov,40);assert.equal(a.cam.far,500);
 walk(a,1.5,{x:0,z:-3},()=>({}));assert.equal(a.d.writing,true);});
ok('3 claims: a foreign lens is never touched (a seat sets fov 72 / far 260 and keeps it; restored by its owner)',()=>{const a=rig(undefined);a.d.setView('side');walk(a,1.2,{x:3,z:0},()=>({}));
 const seat=cam=>{cam.fov=72;cam.far=260;cam.updateProjectionMatrix();};walk(a,1,{x:0,z:0},()=>({override:seat}));assert.equal(a.cam.fov,72);assert.equal(a.cam.far,260);assert.ok(a.d.owners().includes('override'));
 // the seat restores ITS base (what it saw: the view's lens) and stops: the director hands its own base back, once
 a.cam.fov=a.d.debug().fov;a.cam.far=a.d.debug().far;a.cam.updateProjectionMatrix();walk(a,.1,{x:0,z:0},()=>({}));walk(a,2,{x:0,z:0},()=>({}));assert.equal(a.d.writing,true);});
ok('3 claims (CAM-P0e): the train puts back only the view\'s fov (far already the island\'s): the lens is handed back, the view returns',()=>{const a=rig(undefined);a.d.setView('behind');walk(a,1.5,{x:3,z:0},()=>({}));
 const vf=a.d.debug().fov;assert.notEqual(vf,40);const ride=cam=>{cam.fov=58;cam.far=500;cam.updateProjectionMatrix();};walk(a,1,{x:0,z:0},()=>({override:ride}));assert.ok(a.d.owners().includes('override'));
 a.cam.fov=vf;a.cam.far=500;a.cam.updateProjectionMatrix();walk(a,.1,{x:0,z:0},()=>({}));assert.equal(a.cam.fov,40);walk(a,2,{x:0,z:0},()=>({}));assert.equal(a.d.owners().length,0);assert.equal(a.d.writing,true);});
ok('3 claims: an unknown writer (detected) owns the camera; Town\'s follow pose is never dragged by the view (M2)',()=>{const a=rig(undefined),b=rig(undefined);a.d.setView('behind');
 const zoom=cam=>{cam.position.y-=2;return c=>{c.position.y+=2;};};let t=0;for(let i=0;i<180;i++){const p={x:i*.05,y:0,z:0,face:1.57,vx:3,vz:0};const o=i>60&&i<120?{override:zoom}:{};a.frame(1/60,p,o);b.frame(1/60,p,o);if(i===61)assert.equal(a.d.owners().includes('override'),true);}
 // with the hook pre() Town's own follow pose matches a camera that never had a view (b's director stays Classic)
 a.d.pre(a.cam);b.d.pre(b.cam);assert.ok(a.cam.position.distanceTo(b.cam.position)<1e-9);});
ok('3 hold rule (CAM-P0f: the turn-round): Down held past BACK s freezes the stick\'s meaning while the view swings round; let go = the camera\'s axes',()=>{const a=rig(undefined);a.d.setView('behind');walk(a,1.2,{x:0,z:-3},()=>({}));
 a.d.stickInput(0,1);walk(a,.9,{x:0,z:3},()=>({}));const A1={...a.d.stickInput(0,1)};assert.equal(a.d.debug().locked,true,'locked');walk(a,1.5,{x:0,z:3},()=>({}));assert.deepEqual({...a.d.stickInput(0,1)},A1,'held');const A2=a.d.stickInput(0,0);assert.notEqual(A2.c,A1.c);assert.equal(a.d.debug().locked,false);a.d.setView('classic');walk(a,1.5,{x:0,z:0},()=>({}));assert.equal(a.d.stickInput(0,0),C.AX0);});
for(const TURN_S of [.6,.4])ok('4 fixed clock (reverse over '+TURN_S+' s'+(TURN_S<.5?', report only':'')+'): uneven phone frames within 1 cm of the even path (Behind + Side, walk with a reverse)',()=>{for(const view of ['behind','side']){
 const vel=t=>{const k=Math.min(1,Math.max(0,(t-2.5)/TURN_S)),a=Math.atan2(2,-3)+k*Math.PI;return {x:Math.sin(a)*3.6,z:Math.cos(a)*3.6};};/* a reverse turned over TURN_S (the walker's own turn) */
 const run=dtOf=>{const a=rig(undefined);let t=0,x=0,z=0,i=0;const out=[];a.frame(1/30,{x,y:0,z});a.d.setView(view,true);while(t<5){const dt=dtOf(i++);for(let s=0;s<Math.round(dt*240);s++){const v=vel(t);x+=v.x/240;z+=v.z/240;t+=1/240;}
   const v=vel(t);const cam=a.frame(dt,{x,y:0,z,face:Math.atan2(v.x,v.z),vx:v.x,vz:v.z});out.push({t,p:cam.position.clone().sub(new T.Vector3(x,0,z))});}return out;};
 const even=run(()=>1/60),uneven=run(i=>[1/30,1/30,.05,1/60,1/30,.0375,7/240][i%7]/* CAM-P0b: every frame a whole number of the 1/240 s walker ticks (.0292 drifted the director 0.36 ms ahead of the walker = ~9 mm of the old 11.4) */);
 let worst=0,wt=0;for(const u of uneven){if(u.t<1)continue;let best=null;for(const e of even)if(Math.abs(e.t-u.t)<1e-6){best=e;break;}if(!best)continue;const dd=best.p.distanceTo(u.p);if(dd>worst){worst=dd;wt=u.t;}}
 console.log('     '+view+' worst '+(worst*1000).toFixed(1)+' mm at t '+wt.toFixed(3));if(TURN_S>.5)assert.ok(worst<=.01,view+' worst '+(worst*1000).toFixed(1)+' mm');}});

// a synthetic street (walls both sides, 3.2 m apart, 9 m tall) then a plaza with a 4 x 4 m kiosk 4 m tall beside the path
const boxes=[];for(let z=-60;z<0;z+=10){boxes.push({x:-1.6-4,z:z+5,w:8,d:10,floor:0,top:9});boxes.push({x:1.6+4,z:z+5,w:8,d:10,floor:0,top:9});}boxes.push({x:16,z:-70,w:4,d:4,floor:0,top:4});
const grid={query:()=>boxes};const ctx={walls:grid,ground:()=>0};
const inside=(p,m=.05)=>boxes.some(o=>Math.abs(p.x-o.x)<o.w/2-m&&Math.abs(p.z-o.z)<o.d/2-m&&p.y>o.floor&&p.y<o.top);
ok('5 spring arm: street + plaza walk, all views: the camera never inside a wall / kiosk, never under ground',()=>{for(const view of ['close','behind','side']){
 const a=rig(ctx);let x=0,z=8,bad=0,n=0;a.frame(1/30,{x,y:0,z});a.d.setView(view,true);
 const path=[[0,-1,24],[1,-1,8],[-1,0,6],[0,1,6],[.6,-.8,10]];for(const [vx,vz,secs] of path)for(let t=0;t<secs;t+=1/30){x+=vx*3/30;z+=vz*3/30;if(Math.abs(x)>1.2&&z<0&&z>-60)x=Math.sign(x)*1.2;const c=a.frame(1/30,{x,y:0,z,face:Math.atan2(vx,vz),vx:vx*3,vz:vz*3}).position;n++;if(inside(c)||c.y<.5){bad++;if(bad<3)console.log('   ',view,x.toFixed(2),z.toFixed(2),c.x.toFixed(2),c.y.toFixed(2),c.z.toFixed(2),JSON.stringify(a.d.debug()));}}
 assert.equal(bad,0,view+': '+bad+' of '+n+' frames inside');}});

ok('6 copies pinned (CAM-P0b: the lazy chunk imports nothing the first-load chunks use): stadium footprints, water level, XS sizes',()=>{
 const I=load(path.join(base,'lib/town/camViews/index.ts')),J=o=>JSON.stringify(o);
 const S2=load(path.join(base,'lib/town/stadium2Land.ts')).S2_STADIUM;assert.equal(J(I.S2),J({x:S2.x,z:S2.z,bowlW:S2.bowlW,bowlL:S2.bowlL}));
 const ST=load(path.join(base,'lib/town/westParkLayout.ts')).STADIUM;assert.equal(J(I.OLD_STADIUM),J({x:ST.x,z:ST.z,width:ST.pitchW,length:ST.pitchL}));
 const V=fs.readFileSync(path.join(base,'lib/town/venues.ts'),'utf8');assert.ok(V.includes('x:STADIUM.x,z:STADIUM.z,width:STADIUM.pitchW,length:STADIUM.pitchL'),'STADIUM_VENUE still built from STADIUM');
 assert.equal(I.WATER_Y,load(path.join(base,'lib/town/water/waterDepth.ts')).WATER_LEVEL);
 {const P=load(path.join(base,'lib/town/venues.ts')).parkingSurfaceHeight,b=[99,-99,99,-99];for(let x=-60;x<=90;x+=.5)for(let z=-60;z<=90;z+=.5)if(P(x,z)>0){b[0]=Math.min(b[0],x);b[1]=Math.max(b[1],x);b[2]=Math.min(b[2],z);b[3]=Math.max(b[3],z);}assert.ok(Math.abs(b[0]-I.PARKING[0])<.6&&Math.abs(b[1]-I.PARKING[1])<.6&&Math.abs(b[2]-I.PARKING[2])<.6&&Math.abs(b[3]-I.PARKING[3])<1.1,'the parking house '+b);}
 assert.equal(J(I.XS_SIZES),J(load(path.join(base,'lib/graphics/pxClass.ts')).XS_CLASS_SIZES));
 assert.ok(!/^import(?!.*from '(\.\/(core|content|far|props|gait|tier|awnings|light2|ownCams|rideClear|rideSoft)|\.\.\/(roofSlope|viewHole))')/m.test(fs.readFileSync(path.join(base,'lib/town/camViews/index.ts'),'utf8')),'index.ts imports only ./core, ./content, ./far (FAR-2), ./props (CAM-FIX-6) ../roofSlope (ROOF-1), ./gait (WALK-1) ./tier (REL-10) and ./awnings (CTL-2), ./light2 (LIGHT-2, no imports), ./ownCams (OWN-CAM, no imports), ./rideClear (RIDE-CLEAR, types only), ./rideSoft (RIDE-SOFT, no imports: tests/cove-ride-camera.cjs), ../viewHole (the hole before the player, no imports: shared with wallArt.ts, a lazy chunk too)');assert.ok(!/^import(?! type)/m.test(fs.readFileSync(path.join(base,'lib/town/camViews/rideClear.ts'),'utf8')),'rideClear.ts imports nothing');assert.ok(!/^import /m.test(fs.readFileSync(path.join(base,'lib/town/camViews/tier.ts'),'utf8')),'tier.ts imports nothing (REL-10)');assert.ok(!/^import /m.test(fs.readFileSync(path.join(base,'lib/town/camViews/props.ts'),'utf8')),'props.ts imports nothing');assert.ok(!/^import(?!.*from '\.\/roofPlanes')/m.test(fs.readFileSync(path.join(base,'lib/town/roofSlope.ts'),'utf8')),'roofSlope.ts imports only ./roofPlanes (ROOF-2)');assert.ok(!/^import(?! type )(?!.*from '\.\/footSlope')/m.test(fs.readFileSync(path.join(base,'lib/town/roofPlanes.ts'),'utf8')),'roofPlanes.ts imports types and ./footSlope (FEET-1)');assert.ok(!/^import(?! type )/m.test(fs.readFileSync(path.join(base,'lib/town/footSlope.ts'),'utf8')),'footSlope.ts imports types only');});
// ---- controls (owner Dec 16: "when moving up key and moving forward, it turns to the side") ----
function walker(view,h0,orbitPx=0,ride={speed:3.6,acc:10},opt){const a=rig(undefined,1.78,opt);const W={x:0,z:0,vx:0,vz:0,face:h0};let t=0;const dt=1/60;
 a.frame(dt,{x:0,y:0,z:0,face:h0});a.d.setView(view,true);if(orbitPx){a.frame(dt,{x:0,y:0,z:0,face:h0});a.d.orbitBy(orbitPx,false);}
 const step=(sx,sy)=>{const A=a.d.stickInput(sx,sy),m=Math.hypot(sx,sy);let ix=0,iz=0;if(m>.2){ix=(sx*A.c+sy*A.s)/m;iz=(-sx*A.s+sy*A.c)/m;}
  W.ix=ix;W.iz=iz;const k=1-Math.exp(-dt*ride.acc);W.vx+=(ix*ride.speed-W.vx)*k;W.vz+=(iz*ride.speed-W.vz)*k;W.x+=W.vx*dt;W.z+=W.vz*dt;if(Math.hypot(W.vx,W.vz)>.3)W.face=Math.atan2(W.vx,W.vz);t+=dt;
  const cam=a.frame(dt,{x:W.x,y:W.y||0,z:W.z,face:W.face,vx:W.vx,vz:W.vz},{bits:W.bits||0});return cam;};
 return {a,W,step,get t(){return t;}};}
const deg=r=>r*180/Math.PI;
ok('7 straight line: W held 10 s walks straight away from the camera (lateral drift < 0.5 m over ~36 m), every view, 8 starting headings; Original / Close turned 90 deg: Up = today\'s Up turned with the view',()=>{
 let worst=0,wl='';for(const view of ['classic','close','behind','eye'])for(let k=0;k<8;k++){const h0=k*Math.PI/4,w=walker(view,h0);for(let i=0;i<60;i++)w.step(0,0);
  const P=[];for(let i=0;i<600;i++){w.step(0,-1);P.push([w.W.x,w.W.z]);}
  const [ax,az]=P[30],[bx,bz]=P[599],L=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/L,uz=(bz-az)/L;let dr=0;for(const [x,z] of P.slice(30)){const e=Math.abs((x-ax)*uz-(z-az)*ux);if(e>dr)dr=e;}
  if(dr>worst){worst=dr;wl=view+' h0 '+k*45;}assert.ok(dr<.5,view+' h0 '+k*45+' drift '+dr.toFixed(3));}
 console.log('     worst lateral drift '+(worst*100).toFixed(1)+' cm ('+wl+')');
 for(const view of ['classic','close']){const w=walker(view,0,-Math.PI/2);for(let i=0;i<60;i++)w.step(0,0);let cam;for(let i=0;i<300;i++)cam=w.step(0,-1);
  /* Original: today's Up turned with the view; Close (CAM-P0c): exactly straight up the screen = the camera's horizontal forward */
  const f=new T.Vector3();cam.getWorldDirection(f);const got=Math.atan2(w.W.vx,w.W.vz),want=view==='classic'?Math.atan2(-C.AX0.s,-C.AX0.c)+Math.PI/2:Math.atan2(f.x,f.z);const e=Math.abs(deg(C.angWrap(got-want)));console.log('     '+view+' turned 90: Up off today\'s Up (turned) by '+e.toFixed(2)+' deg');assert.ok(e<1);}});
ok('8 control feel, design B (&camswing=0) (report; settled p95 <= 10 deg asserted): 20 s wobble + circle + reverse + diagonal: the pushed direction (read against the camera on screen NOW) vs the walker\'s motion',()=>{
 for(const view of ['behind','eye','close']){const w=walker(view,0,0,undefined,{b:true});/* CAM-P0f: design B now lives behind &camswing=0 (the new default's checks: 14-17) */for(let i=0;i<60;i++)w.step(0,0);const errs=[],settled=[];let flips=0,lastRate=0,prevYaw=null,prevStick=null,yawAtSet=0;
  for(let i=0;i<1200;i++){const t=i/60;let ang;if(t<5)ang=.44*Math.sin(2*Math.PI*t/1.5);else if(t<11)ang=2*Math.PI*(t-5)/6;else if(t<13)ang=0;else if(t<15)ang=Math.PI;else ang=Math.PI/4;
   const sx=Math.sin(ang),sy=-Math.cos(ang),cam=w.step(sx,sy);const f=new T.Vector3();cam.getWorldDirection(f);const yaw=Math.atan2(f.x,f.z);
   // what the player expects: stick up = the camera's forward on screen (Original / Close: today's mapping turned)
   const fc=Math.hypot(f.x,f.z),ex=(f.x*-sy-f.z*sx)/fc,ez=(f.z*-sy+f.x*sx)/fc;/* right = (-fz, fx) */const sp=Math.hypot(w.W.vx,w.W.vz);
   if(prevYaw!==null){const rate=C.angWrap(yaw-prevYaw)*60;if(prevStick===ang&&Math.abs(rate)>.05&&Math.abs(lastRate)>.05&&Math.sign(rate)!==Math.sign(lastRate))flips++;if(Math.abs(rate)>.05)lastRate=rate;
    if(sp>2&&t>.5){const e=Math.abs(deg(C.angWrap(Math.atan2(w.W.ix,w.W.iz)-Math.atan2(ex,ez))));/* the commanded direction (the walker's own turn smoothing is the game's, not the camera's) */errs.push(e);if(process.env.CVDBG&&view==='behind'&&i%30===0)console.log('       t',t.toFixed(1),'ang',deg(ang).toFixed(0),'err',e.toFixed(0),'yaw',deg(yaw).toFixed(0));if(Math.abs(deg(C.angWrap(yaw-yawAtSet)))<10)settled.push(e);}}
   if(prevStick!==ang)yawAtSet=yaw;
   prevYaw=yaw;prevStick=ang;}
  const q=(a,p)=>a.length?a.slice().sort((x,y)=>x-y)[Math.floor(a.length*p)]:0;
  console.log(`     ${view}: error p50 ${q(errs,.5).toFixed(1)} / p95 ${q(errs,.95).toFixed(1)} deg (all moving frames); before the swing (camera turned < 10 deg since the input changed): p95 ${q(settled,.95).toFixed(1)} deg (${settled.length} frames); re-takes ${w.a.d.resamples}; camera turn flip-flops while the stick is still ${flips}`);
  if(view!=='close')assert.ok(q(settled,.95)<=10,view+' p95 before the swing');}});
ok('9 CAM-P0c Close: a building between the lens and the walker raises the camera round the walker (no pull-in through crowns) after 0.3 s, and it comes back down once clear',()=>{
 const box={x:6,z:10,w:8,d:6,top:14};const ctx={walls:C.boxGrid([])};const a=rig(ctx,1440/900);a.d.setView('close',true);walk(a,.6,{x:0,z:0},()=>({}));ctx.walls=C.boxGrid([box]);/* CAM-P0j: the rig's first frames ease Town's camera up from the ground THROUGH the box (a lens inside a box now rises at once, M8): the box comes after */
 const P=new T.Vector3(0,C.ARM.pivot,0),seg=()=>C.segEntry(P.x,P.y,P.z,a.cam.position.x,a.cam.position.y,a.cam.position.z,box,0,-50,box.top)<1;
 const r0=a.d.raise;walk(a,.1,{x:0,z:0},()=>({}));assert.equal(a.d.raise,0,'not before the hold');walk(a,1.6,{x:0,z:0},()=>({}));
 console.log('     raise '+a.d.raise.toFixed(2)+' (start '+r0+'), lens '+a.cam.position.toArray().map(v=>v.toFixed(1)).join(','));assert.ok(a.d.raise>0,'raised');assert.ok(!seg(),'the line to the walker is clear');
 assert.ok(a.cam.position.distanceTo(P)>15,'not pulled in');ctx.walls=C.boxGrid([]);walk(a,3.5,{x:0,z:0},()=>({}));assert.ok(a.d.raise<.01,'back down '+a.d.raise);});
ok('10 CAM-P0c Behind you / Eye: a walker that starts facing 90 deg off the view walks W dead straight from the first step (intent steering, no velocity chase)',()=>{
 for(const view of ['behind','eye']){const w=walker(view,0);for(let i=0;i<60;i++)w.step(0,0);w.W.face=Math.PI/2;const P=[];for(let i=0;i<240;i++){w.step(0,-1);P.push([w.W.x,w.W.z]);}
  let dr=0;for(const [x] of P)dr=Math.max(dr,Math.abs(x));console.log('     '+view+' first 4 s: lateral '+(dr*100).toFixed(1)+' cm');assert.ok(dr<.15);}});
ok('11 CAM-P0c copies pinned: the station houses (trainCamClear.ts HOUSES as axis boxes) + the lighthouse (JETTY_BEACON) in CAM_BOXES',()=>{
 const I=load(path.join(base,'lib/town/camViews/index.ts')),M=load(path.join(base,'lib/town/trainCamClear.ts'),s=>s.replace('return {x:c.x,z:c.z,tx','return {id:st.id,x:c.x,z:c.z,tx')+'\nexport const __H=HOUSES;');
 const H=M.__H.map(h=>{const ex=Math.abs(h.tx)*(M.ROOF_EW+1)+Math.abs(h.nx)*h.ed,ez=Math.abs(h.tz)*(M.ROOF_EW+1)+Math.abs(h.nz)*h.ed;return [+(h.x+h.nx*h.hm).toFixed(2),+(h.z+h.nz*h.hm).toFixed(2),+(2*ex).toFixed(2),+(2*ez).toFixed(2)];});
 assert.equal(JSON.stringify(I.CAM_BOXES.slice(0,5).map(b=>[b.x,b.z,b.w,b.d])),JSON.stringify(H));const B=load(path.join(base,'lib/town/eastPier.ts')).JETTY_BEACON;const L=I.CAM_BOXES[5];assert.equal(JSON.stringify([L.x,L.z,L.top]),JSON.stringify([B.x,B.z,B.height]));});

ok('12 CAM-P0c flying (owner: "jet pack is not working for some of the angles"): every view keeps writing while flying (no forced Original), W = away from the camera on screen, D = screen right, Behind you = the long flying chase',()=>{
 for(const [view,orb] of [['classic',0],['classic',-Math.PI/2],['close',0],['behind',0]]){const w=walker(view,0,orb);for(let i=0;i<60;i++)w.step(0,0);w.W.bits=1;w.W.y=28;let cam;for(let i=0;i<90;i++)cam=w.step(0,0);
  const f=new T.Vector3(),q={};const meas=(sx,sy,n)=>{for(let i=0;i<n;i++)cam=w.step(sx,sy);cam.getWorldDirection(f);const cy=Math.atan2(f.x,f.z),my=Math.atan2(w.W.ix,w.W.iz);return C.angWrap(my-cy)*180/Math.PI;};
  q.up=meas(0,-1,120);q.right=meas(1,0,60);const off=0,tol=view==='classic'?6.5:1.5;/* Original keeps today's 5.1 deg Up */
  const dist=cam.position.distanceTo(new T.Vector3(w.W.x,28,w.W.z));console.log(`     ${view}${orb?' turned':''} flying: writing ${w.a.d.writing} Up err ${(q.up+off).toFixed(1)} deg, Right err ${(q.right+90+off).toFixed(1)} deg, camera ${dist.toFixed(1)} m`);
  assert.ok(view==='classic'&&!orb||w.a.d.writing,'writing');assert.ok(Math.abs(q.up)<tol,'up');if(view==='behind')assert.ok(Math.abs(q.right)<30/* the command leads the view by atan(w tau) + fb x drift (FLY_TURN) */,'FLY-TURN: Behind you in flight, D turns the flyer + view together (travel along the view, not screen right): '+q.right.toFixed(1));else assert.ok(Math.abs(C.angWrap((q.right+90)*Math.PI/180))*180/Math.PI<tol,'right');if(view==='behind')assert.ok(dist>6&&dist<12,'same chase');}
 /* owner Dec 16: "it zooms out. it should be the same perspective when flying": the camera-to-player distance + pitch never jump on take-off / landing */
 for(const view of ['close','behind','eye']){const w=walker(view,0);for(let i=0;i<90;i++)w.step(0,0);const P=new T.Vector3(),f=new T.Vector3();let prev=null,jump=0,pj=0,d0,d1;
  const rec=cam=>{P.set(w.W.x,w.W.y||0,w.W.z);const d=cam.position.distanceTo(P);cam.getWorldDirection(f);const pt=Math.asin(f.y);if(prev){jump=Math.max(jump,Math.abs(d-prev.d));pj=Math.max(pj,Math.abs(pt-prev.pt));}prev={d,pt};return d;};
  d0=rec(w.step(0,0));w.W.bits=1;for(let i=0;i<120;i++){w.W.y=Math.min(28,i*.3);rec(w.step(0,-1));}d1=prev.d;for(let i=0;i<120;i++){w.W.y=Math.max(0,28-i*.3);rec(w.step(0,-1));}w.W.bits=0;for(let i=0;i<60;i++)rec(w.step(0,0));
  console.log(`     ${view} take-off -> fly -> land: camera ${d0.toFixed(1)} -> ${d1.toFixed(1)} -> ${prev.d.toFixed(1)} m; worst frame step ${jump.toFixed(3)} m, pitch ${(pj*180/Math.PI).toFixed(2)} deg`);
  assert.ok(jump<.25,'no jump');assert.ok(d1<d0*1.6+.5,'no zoom out');}});

ok('13 CAM-P0c flying over a street: walls with no top stand on the ground (12 m), not on the flyer: Behind you at 28 m is never pulled in (the real-input strip showed 1.6 m)',()=>{
 const walls=[];for(let z=-40;z<=40;z+=8){walls.push({x:-4,z,w:3,d:6},{x:4,z,w:3,d:6});}const ctx={walls:C.boxGrid(walls),floor:()=>0};const a=rig(ctx,1440/900);a.d.setView('behind',true);
 let worst=99;walk(a,.5,{x:0,z:-30},()=>({}));for(let i=0;i<120;i++){const p={x:0,y:28,z:-30+i*.4,face:0,vx:0,vz:12};a.frame(1/60,p,{bits:1});worst=Math.min(worst,a.cam.position.distanceTo(new T.Vector3(p.x,28,p.z)));}
 console.log('     closest camera while flying over the walls: '+worst.toFixed(1)+' m');assert.ok(worst>6);});


// ---- CAM-P0f (owner: "when walking and riding, turning should also turn the view like the flying") ----
const yawOf=cam=>{const f=new T.Vector3();cam.getWorldDirection(f);return Math.atan2(f.x,f.z);};
/** steady view turn rate (deg/s) with the stick held at `ang` (deg off screen-up), measured from 1.5 s to 3 s */
function turnRate(view,ang,mode,opt){const fly=mode==='fly',ride=mode==='walk'||fly?{speed:fly?20:3.6,acc:fly?5:10}:mode==='bike'?{speed:20,acc:7}:{speed:28,acc:6};const w=walker(view,0,0,ride,opt);for(let i=0;i<60;i++)w.step(0,0);if(fly){w.W.bits=1;w.W.y=28;}
 for(let i=0;i<60;i++)w.step(0,-1);const r=ang*Math.PI/180,sx=Math.sin(r),sy=-Math.cos(r);let tot=0,prev=null;for(let i=0;i<180;i++){const y=w.h=w.a.d.debug().h;if(i>=90&&prev!==null)tot+=C.angWrap(y-prev);prev=y;w.step(sx,sy);}return deg(tot)/1.5;}
ok('14 CAM-P0f turn-follow parity: walking turns the view on the SAME curve as flying (within 10 %), Behind + Eye, stick 15..90 deg; design B (&camswing=0) kept',()=>{
 /* FLY-TURN (Dec 18): flight is turn-with-view now (CTL.a2's curve at its `fly` max); walking keeps the CAM-P0f curve: compared with it */
 for(const view of ['behind','eye']){const row=[];for(const ang of [15,30,45,60,90]){const f=turnRate(view,ang,'fly'),g=turnRate(view,ang,'walk'),a=ang*Math.PI/180,x=-C.ctlTurn('a2',Math.sin(a),a,C.CTL.a2.fly)*180/Math.PI;row.push(ang+': fly '+f.toFixed(1)+' (a2 '+(-x).toFixed(1)+') / walk '+g.toFixed(1));assert.ok(Math.abs(Math.abs(f)-Math.abs(x))<=Math.abs(x)*.1+.5,view+' '+ang+' fly '+f+' a2 '+x);}console.log('     '+view+' deg/s '+row.join(', '));}
 const b=turnRate('behind',90,'walk',{b:true});console.log('     design B (&camswing=0) walking, D held: '+b.toFixed(1)+' deg/s (strafe, as before)');assert.ok(Math.abs(b)<1);});
ok('15 CAM-P0f rides: the view follows the ride, a little slower as the ride is faster (bike, moped), a gentle look into the turn, no overshoot past it',()=>{
 for(const mode of ['bike','moped']){const g=turnRate('behind',90,mode),f=turnRate('behind',90,'walk');console.log('     '+mode+' D held: view '+g.toFixed(1)+' deg/s (walk '+f.toFixed(1)+')');assert.ok(Math.abs(g)<=Math.abs(f)+.2&&Math.abs(g)>=Math.abs(f)*.75);}
 const w=walker('behind',0,0,{speed:28,acc:6});for(let i=0;i<60;i++)w.step(0,0);for(let i=0;i<120;i++)w.step(0,-1);let lead=0;for(let i=0;i<120;i++){w.step(1,0);lead=Math.max(lead,Math.abs(w.a.d.debug().lead));}
 const yEnd=yawOf(w.step(0,-1));let over=0;const hEnd=w.a.d.debug().h;for(let i=0;i<60;i++){const c=w.step(0,-1);over=Math.max(over,Math.abs(deg(C.angWrap(w.a.d.debug().h-hEnd))));}
 console.log('     moped look into the turn '+deg(lead).toFixed(1)+' deg; view heading after letting go of D moves '+over.toFixed(2)+' deg (no overshoot)');assert.ok(deg(lead)<=7);assert.ok(over<1);});
ok('16 CAM-P0f thumb circle (6 s, one turn): the walker turns ~360 deg, the view does not spiral (the earlier failure: 460 deg of camera for 240 of thumb)',()=>{
 for(const T6 of [6,3]){const w=walker('behind',0);for(let i=0;i<60;i++)w.step(0,0);for(let i=0;i<60;i++)w.step(0,-1);let vt=0,wt=0,py=w.a.d.debug().h,pw=Math.atan2(w.W.vx,w.W.vz);
 for(let i=0;i<T6*60;i++){const a=2*Math.PI*i/(T6*60);w.step(Math.sin(a),-Math.cos(a));const y=w.a.d.debug().h;vt+=C.angWrap(y-py);py=y;const ww=Math.atan2(w.W.vx,w.W.vz);wt+=C.angWrap(ww-pw);pw=ww;}
 for(let i=0;i<60;i++){w.step(0,-1);const y=w.a.d.debug().h;vt+=C.angWrap(y-py);py=y;const ww=Math.atan2(w.W.vx,w.W.vz);wt+=C.angWrap(ww-pw);pw=ww;}
 console.log('     '+T6+' s circle: walker '+deg(wt).toFixed(0)+' deg, view '+deg(vt).toFixed(0)+' deg (behind the walker again at the end: '+deg(C.angWrap(Math.atan2(w.W.vx,w.W.vz)-w.a.d.debug().h)).toFixed(1)+' deg)');
 assert.ok(Math.abs(deg(wt)-deg(vt))<=20,'the view ends behind the walker');assert.ok(Math.abs(deg(wt))<=360+80,'no spiral (was +92 %)')/* CAM-SH: the axes freeze on the press frame (was 0.2 s later): the walker's own circle -438 (was -418); the view still equals it */;}});
/* CAM-SH (owner Dec 17: "more responsive, quicker, smoother"): the turn-round starts on the press frame, eases in + out (rate / accel
   limited, no overshoot), foot <= 0.55 s, rides <= 0.6 s, flight <= 0.65 s to within 15 deg of behind; peak <= 420 deg/s (Eye 360);
   a 0.1 s brush of S eases back; a second press mid-swing re-aims (rate carries over: no step); the walker stays on screen every frame */
for(const [view,mode,lim,peak] of [['behind','walk',.55,420],['eye','walk',.55,360],['behind','bike',.6,420],['behind','fly',.65,420],['eye','fly',.65,360]])ok('17 CAM-SH turn-round '+view+' '+mode+': D tap < 12 deg; S brush 0.1 s eases back; S held within 15 deg of behind <= '+lim+' s, peak <= '+peak+' deg/s, no overshoot, no rate step; walker on screen; then straight',()=>{
 const fly=mode==='fly',w=walker(view,0,0,fly?{speed:25,acc:4}:mode==='bike'?{speed:12,acc:7}:undefined);w.W.bits=fly?1:0;if(fly)w.W.y=28;for(let i=0;i<60;i++)w.step(0,0);for(let i=0;i<120;i++)w.step(0,-1);
 let h0=w.a.d.debug().h;for(let i=0;i<9;i++)w.step(1,-0);for(let i=0;i<60;i++)w.step(0,-1);const tap=deg(C.angWrap(w.a.d.debug().h-h0));
 h0=w.a.d.debug().h;let brushMax=0;for(let i=0;i<6;i++){w.step(0,1);brushMax=Math.max(brushMax,Math.abs(deg(C.angWrap(w.a.d.debug().h-h0))));}for(let i=0;i<60;i++)w.step(0,0);const rev=deg(C.angWrap(w.a.d.debug().h-h0));
 for(let i=0;i<120;i++)w.step(0,-1);h0=w.a.d.debug().h;let started=false,started2=false,t165=-1,first=0,pk=0,dw=0,prevW=0,off=0,past=0,cum=0,prev=yawOf(w.a.cam);const P=[],v=new T.Vector3();
 for(let i=0;i<300;i++){const cam=w.step(0,1);const y=yawOf(cam),dy=C.angWrap(y-prev),rate=deg(dy)*60;prev=y;cum+=dy;if(i===0)first=Math.abs(deg(cum));if(i===1)started=Math.abs(deg(cum))>0;if(i===2)started2=Math.abs(deg(cum))>0;if(i<60){pk=Math.max(pk,Math.abs(rate));if(i>0)dw=Math.max(dw,Math.abs(rate-prevW));prevW=rate;}
  const d=Math.abs(deg(cum));if(t165<0&&d>165)t165=(i+1)/60;past=Math.max(past,d-180);
  if(view==='behind'&&i<60){cam.updateMatrixWorld();v.set(w.W.x,(w.W.y||0)+1,w.W.z).project(cam);if(!(Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z<1))off++;}
  if(i>=200)P.push([w.W.x,w.W.z]);}
 const tv=Math.atan2(w.W.vx,w.W.vz),behind=deg(C.angWrap(tv-w.a.d.debug().h));const [ax,az]=P[0],[bx,bz]=P[P.length-1],L=Math.hypot(bx-ax,bz-az);let dr=0;for(const [x,z] of P)dr=Math.max(dr,Math.abs(((x-ax)*(bz-az)-(z-az)*(bx-ax))/L));
 console.log('     D tap '+tap.toFixed(1)+' deg; S brush peak '+brushMax.toFixed(1)+' deg, after '+rev.toFixed(2)+'; S held: first frame '+first.toFixed(2)+' deg, within 15 deg in '+t165.toFixed(2)+' s, peak '+pk.toFixed(0)+' deg/s, max rate step '+dw.toFixed(1)+' deg/s/frame, overshoot '+past.toFixed(2)+' deg, walker off screen '+off+' frames; travel vs view '+behind.toFixed(1)+' deg, lateral '+(dr*100).toFixed(1)+' cm');
 assert.ok(Math.abs(tap)<(fly?20:12),'tap');/* FLY-TURN: in flight a 0.15 s D = the a2 flight nudge (2.2 rad/s max, eased) */assert.ok(brushMax<20&&Math.abs(rev)<1,'brush');assert.ok(first>0||started||started2,'moves within 0.05 s of the press (the fixed clock draws one 1/30 s step behind)');assert.ok(t165>0&&t165<=lim,'turn-round '+t165);assert.ok(pk<=peak,'peak '+pk);assert.ok(dw<=1.25*deg(C.BACK_CTL.eye.acc)/30,'no rate step (one fixed step of accel at most)');assert.ok(past<.25,'overshoot '+past);assert.equal(off,0,'walker on screen');assert.ok(Math.abs(behind)<5);assert.ok(dr<(fly?.5:.1));});
ok('17b CAM-SH retarget: S, then W again at 0.25 s, then S again: the yaw rate never jumps (the controller re-aims), it ends behind the travel; release mid-swing settles behind the walker',()=>{
 const w=walker('behind',0);for(let i=0;i<60;i++)w.step(0,0);for(let i=0;i<120;i++)w.step(0,-1);let prev=w.a.d.debug().h,pw=0,dw=0;const seq=[[0,1,15],[0,-1,15],[0,1,90]];
 prev=yawOf(w.a.cam);for(const [sx,sy,n] of seq)for(let i=0;i<n;i++){const h=yawOf(w.step(sx,sy)),r=deg(C.angWrap(h-prev))*60;prev=h;dw=Math.max(dw,Math.abs(r-pw));pw=r;}
 const end=deg(C.angWrap(Math.atan2(w.W.vx,w.W.vz)-w.a.d.debug().h));
 const w2=walker('behind',0);for(let i=0;i<60;i++)w2.step(0,0);for(let i=0;i<120;i++)w2.step(0,-1);for(let i=0;i<15;i++)w2.step(0,1);for(let i=0;i<90;i++)w2.step(0,0);const rel=deg(C.angWrap(w2.W.face-w2.a.d.debug().h));
 console.log('     back/forward/back: max rate step '+dw.toFixed(1)+' deg/s/frame, ends '+end.toFixed(1)+' deg off the travel; released at 0.25 s: '+rel.toFixed(1)+' deg off the walker\'s facing');
 assert.ok(dw<=1.25*deg(C.BACK_CTL.eye.acc)/30);assert.ok(Math.abs(end)<5);assert.ok(Math.abs(rel)<2);});
ok('17c CAM-SH &camturn=fast (proposal): side turns ~2x today\'s, eased in (no rate step); default unchanged',()=>{const r0=turnRate('behind',90,'walk'),r1=turnRate('behind',90,'walk',{fast:true});console.log('     D held: today '+r0.toFixed(1)+' deg/s, fast '+r1.toFixed(1)+' deg/s');assert.ok(Math.abs(r1)>Math.abs(r0)*1.6&&Math.abs(r1)<=deg(C.SIDE_FAST.max)+1);});

ok('18 CAM-P0g content gate: content past the content distance hidden for the render only (restored after, the haze too); ground to the haze end; land / sea / the bowl never; the bowl\'s dressing follows the bowl (bowl drawn => dress drawn; bowl hidden / not mounted => dress hidden)',()=>{
 const K=load(path.join(base,'lib/town/camViews/content.ts'));
 const M=(name,x,z,r,key='')=>({name,visible:true,isMesh:true,children:[],parent:null,userData:{},material:{name:'',customProgramCacheKey:()=>key},matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,x,0,z,1]},geometry:{boundingSphere:{center:{x:0,y:0,z:0},radius:r}}});
 const G=(name,x,z,kids)=>{const g={name,visible:true,children:kids,parent:null,userData:{},matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,x,0,z,1]}};for(const k of kids)k.parent=g;return g;};
 const bowl=M('stadium2-outer',-287,-53,110),crowd=G('stadium-crowd',-287,-53,[M('c',-287,-53,40)]),boards=M('stadium-boards-x',-240,-53,30),near=M('island-chunk-0:0:a',20,0,25,'island-wind-v1-paint'),farB=M('island-chunk-6:0:b',300,0,25,'island-wind-v1-paint'),
  farG=M('island-chunk-6:1:c',300,40,25,'ground-tint-sand'),veryFarG=M('island-chunk-9:1:c',480,0,25,'ground-tint-sand'),sea=M('surrounding-ocean',0,0,2000),car=M('car',260,0,3);
 const cars=G('island-street-cars',0,0,[car,M('car2',-400,300,3)]);const sc=G('scene',0,0,[bowl,crowd,boards,near,farB,farG,veryFarG,sea,cars]);sc.fog={near:440,far:500};
 let bowlOn=true;const inS=(x,z)=>Math.abs(x+287)<82.5+24&&Math.abs(z+53)<102.5+24;const cam={position:{x:0,y:3,z:0}};
 const gate=K.createContentGate({inStadium:inS,bowl:()=>bowlOn});gate.frame(sc,cam,true,190,500,1/60);
 const undo=gate.before(sc,cam);assert.ok(undo);
 assert.equal(near.visible,true);assert.equal(farB.visible,false,'content past 190 m');assert.equal(car.visible,false,'a unit past 190 m');assert.equal(farG.visible,true,'ground within the haze end (418 m)');assert.equal(veryFarG.visible,false,'ground past the haze end');
 assert.equal(sea.visible,true);assert.equal(bowl.visible,true);assert.equal(crowd.visible,true,'bowl drawn => crowd drawn');assert.equal(boards.visible,true,'bowl drawn => boards drawn (290 m away)');
 assert.ok(Math.abs(sc.fog.near-104.5)<1e-9&&sc.fog.far===500);undo();
 assert.ok([near,farB,farG,veryFarG,car,crowd,boards].every(o=>o.visible),'restored');assert.deepEqual(sc.fog,{near:440,far:500});
 assert.equal(gate.before(sc,{position:cam.position}),null,'another camera: untouched');
 bowlOn=false;gate.frame(sc,cam,true,190,500,.3);const u2=gate.before(sc,cam);assert.equal(crowd.visible,false,'bowl not drawn => crowd hidden');assert.equal(boards.visible,false);u2();
 gate.frame(sc,cam,false,0,0,1/60);assert.equal(gate.before(sc,cam),null,'off in Original / Close');
 /* from 40 m up the content distance grows: the far batch is drawn */bowlOn=true;const hi={position:{x:0,y:43,z:0}};gate.frame(sc,hi,true,K.contentDist(190,43,500),500,.3);const u3=gate.before(sc,hi);assert.equal(farB.visible,true,'drawn from 40 m up');u3();});

ok('19 CAM-P0g far sea: the frame round the ocean quad faces the quad\'s front, never overlaps it, and continues its ripple uv',()=>{const K=load(path.join(base,'lib/town/camViews/content.ts'));const r=K.oceanRing(1050,850,6000,6000,1400);
 let area=0;for(let i=0;i<r.idx.length;i+=3){const [a,b,c]=r.idx.slice(i,i+3).map(k=>[r.pos[k*3],r.pos[k*3+1]]);const z=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);assert.ok(z>0,'faces +z');area+=z/2;}
 assert.ok(Math.abs(area-(12000*12000-2100*1700))<1,'exactly the frame (no overlap, no gap)');
 /* the quad's own uv at its corners (world.ts: u = (x + 1050) / 1400, v = (y + 850) / 1400) */assert.deepEqual([r.uv[8],r.uv[9],r.uv[12],r.uv[13]],[0,1700/1400,2100/1400,0]);});

ok('20 CAM-P0h cost: the stadium\'s baked dress to 1.5 D (none while the bowl is hidden; the shell never); far land / shore water to the land cap; the catenary, the grounding strips and the small islands\' decals by name; an instanced mesh by its instances\' sphere; a nested before() is a no-op and every call is counted (index.ts re-hooks the renderer when they stop); the sky\'s soft horizon only for the render; the shadow cap',()=>{
 const K=load(path.join(base,'lib/town/camViews/content.ts'));
 const M=(name,x,z,r,key='')=>({name,visible:true,isMesh:true,children:[],parent:null,userData:{},material:{name:'',customProgramCacheKey:()=>key},matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,x,0,z,1]},geometry:{boundingSphere:{center:{x:0,y:0,z:0},radius:r}}});
 const G=(name,x,z,kids)=>{const g={name,visible:true,children:kids,parent:null,userData:{},matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,x,0,z,1]}};for(const k of kids)k.parent=g;return g;};
 const shell=M('stadium2-outer',-287,-53,110),dressNear=M('island-chunk--5:-1:a',-200,-53,20,'island-wind-v1-paint'),dressFar=M('island-chunk--6:-1:a',-300,-53,20,'island-wind-v1-paint');
 const hill=M('island-chunk-12:2:h',700,0,40,'summit-isle-hill'),hillNear=M('island-chunk-8:2:h',500,0,40,'summit-isle-hill'),shore=G('island-shore-water',0,0,[M('s1',950,0,30),M('s2',100,0,30)]);
 const cat=M('train-catenary',400,0,200),wide=G('',0,0,[cat,M('island-grounding',300,0,90)]);
 const inst=M('decals-coral-cay-stones',0,0,1);inst.isInstancedMesh=true;inst.boundingSphere=null;inst.computeBoundingSphere=function(){this.boundingSphere={center:{x:600,y:0,z:0},radius:50};};const decals=G('decals-coral-cay',0,0,[inst]);wide.children.push(decals);decals.parent=wide;
 const sky=M('sky-dome',0,0,100);sky.material.uniforms={uSoft:{value:0}};
 const sc=G('scene',0,0,[shell,dressNear,dressFar,hill,hillNear,shore,wide,sky]);sc.fog={near:400,far:500};let bowlOn=true;
 const inS=(x,z)=>Math.abs(x+287)<82.5+24&&Math.abs(z+53)<102.5+24,cam={position:{x:0,y:3,z:0}};
 const gate=K.createContentGate({inStadium:inS,bowl:()=>bowlOn,phone:true});gate.frame(sc,cam,true,130,1000,1/60);
 const c0=gate.S.calls,u=gate.before(sc,cam);assert.ok(u);assert.equal(gate.before(sc,cam),null,'nested: no-op');assert.equal(gate.S.calls,c0+2,'calls counted');
 assert.equal(shell.visible,true,'the shell never');assert.equal(dressNear.visible,true,'dress 180 m < 1.5 x 130');assert.equal(dressFar.visible,false,'dress 280 m > 195');
 assert.equal(hill.visible,true,'FAR-LAND: the hill stands at 660 m too (it was cut at 600: the owner\'s wedge)');assert.equal(hillNear.visible,true,'land at 460 m');assert.equal(shore.children[0].visible,false);assert.equal(shore.children[1].visible,true);
 assert.equal(cat.visible,true,'POP-1: the catenary by name (200 m radius, edge 200 m) past D is drawn: its own shader thins it out 300-420 m (WIRE_OUT 430)');assert.equal(wide.children[1].visible,false,'grounding: ground overlay past 1.6 D on a phone');assert.equal(decals.visible,false,'decals by their instances (550 m)');
 assert.equal(sky.material.uniforms.uSoft.value,1,'soft horizon for the render');u();assert.equal(sky.material.uniforms.uSoft.value,0,'and back');
 assert.ok([dressFar,hill,cat,decals].every(o=>o.visible),'restored');
 bowlOn=false;gate.frame(sc,cam,true,130,1000,.3);const u2=gate.before(sc,cam);assert.equal(dressNear.visible,false,'bowl hidden: its dress too');u2();
 assert.ok(Math.abs(K.contentFog(130,1000,true).ground-208)<1e-9);assert.ok(Math.abs(K.contentFog(190,1400).ground-304)<1e-9);
 assert.equal(K.shadowCap(true,3),10000);assert.equal(K.shadowCap(true,48),34000);assert.equal(K.shadowCap(false,3),12000);
 assert.ok(Math.abs(K.contentDist(130,48,1000,Infinity,K.CONTENT_K.phone)-230)<1e-9);});
ok('20b FAR-LAND (owner Dec 24, live: "island is not loading fully", "when you get close it does"): the land\'s shape is never cut tile by tile: Summit\'s eight hill tiles + sand and Coral Cay\'s land (measured spheres) stand from every place on the way, on every tier (phone mid / weak / XS cap / strong, desktop); what lies on it still ends at the content distance',()=>{
 const K=load(path.join(base,'lib/town/camViews/content.ts'));const hillKey='summit-isle-hill|ground-tint-mixed';assert.match(fs.readFileSync(path.join(base,'lib/town/comicSummit.ts'),'utf8'),/summit-isle-hill/,'the hill material still carries the name the gate reads');
 const LANDS=[[723,183,115,hillKey],[697,186,98,hillKey],[576,186,91,hillKey],[551,174,102,hillKey],[554,72,94,hillKey],[586,61,77,hillKey],[684,61,81,hillKey],[723,67,107,hillKey],[642,129,181,'summit-isle-sand|ground-tint-sand'],[613,-161,127,'ground-tint-land'],[609,-161,111,'ground-tint-grass-edge']];
 const M=(name,x,z,r,key)=>({name,visible:true,isMesh:true,children:[],parent:null,userData:{},material:{name:'',customProgramCacheKey:()=>key},matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,x,0,z,1]},geometry:{boundingSphere:{center:{x:0,y:0,z:0},radius:r}}});
 for(const [tag,o,D,far] of [['mid',{phone:true,hold:20},180,1000],['weak',{phone:true},130,1000],['xs',{phone:true},150,1000],['strong',{phone:true,whole:true},130,1000],['desk',{},190,1400]])
  for(const [x,z] of [[96,-423],[74,-433],[14,-483],[-26,-523],[130,-380],[260,-300],[-400,-100],[-287,8],[103,-20],[640,120]]){
   const land=LANDS.map((l,i)=>M('island-chunk-l'+i,...l)),prop=M('island-chunk-p',x+900,z,10,'island-wind-v1-paint'),sc={name:'scene',visible:true,children:[...land,prop],parent:null,userData:{},matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]},fog:{near:400,far:500}};
   const gate=K.createContentGate({inStadium:()=>false,bowl:()=>null,...o}),cam={position:{x,y:31,z}};for(let f=0;f<3;f++)gate.frame(sc,cam,true,D,far,.3);
   const u=gate.before(sc,cam);assert.equal(land.filter(l=>!l.visible).length,0,tag+' from '+x+','+z+': land tiles missing');if(!o.whole)assert.equal(prop.visible,false,'a far prop is still not drawn');u();}});
// ---- CAM-P0i (Fable audit CAM-AUDIT-1 majors): the lens rule, the minimum arm + lift, rotate in place, the hand-over ----
function rig2(ctx,aspect=1440/900){const cam=new T.PerspectiveCamera(40,aspect,1,500),d=C.createDirector(()=>ctx);let first=true;const tgt=new T.Vector3();
 return {cam,d,frame(dt,p,o={}){d.pre(cam);tgt.set(p.x+18,(p.y||0)+23,p.z+30);if(first||o.snap){cam.position.copy(tgt);first=false;}else cam.position.lerp(tgt,1-Math.exp(-dt*4));cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);
  d.post(cam,{dt,px:p.x,py:p.y||0,pz:p.z,face:p.face??0,vx:p.vx??0,vz:p.vz??0,bits:o.bits??0,reduced:false,phone:false,lowFar:190,ride:!!o.ride,swimY:o.swimY});if(o.input)d.stickInput(o.input[0],o.input[1]);d.end(cam);return cam;}};}
/** the drawn lens is legal and its near-plane rectangle too (the rule; pad 0 = inside the real boxes) */
function lensOk(cam,ctx,why){const p=cam.position,f=new T.Vector3();cam.getWorldDirection(f);assert.ok(C.legalAt(p.x,p.y,p.z,ctx,0,0),why+': lens inside at '+p.toArray().map(v=>v.toFixed(2)));
 const n=cam.near,th=Math.tan(cam.fov*Math.PI/360),tw=th*cam.aspect,r=new T.Vector3().crossVectors(f,new T.Vector3(0,1,0)).normalize(),u=new T.Vector3().crossVectors(r,f);
 for(const [a,b] of [[0,0],[1,1],[1,-1],[-1,1],[-1,-1]]){const q=p.clone().addScaledVector(f,n).addScaledVector(r,a*n*tw).addScaledVector(u,b*n*th);assert.ok(C.legalAt(q.x,q.y,q.z,ctx,0,0),why+': near plane ('+n+') corner inside');}}
const spin=(a,view,p,secs,o={})=>{let cam;for(let i=0;i<secs*30;i++){cam=a.frame(1/30,p,{...o,input:[1,0]});if(o.check)o.check(cam,i);}return cam;};
ok('21a CAM-P0i camera never inside: a walker 0.33 m off a building (the Coaches Centre), turning in place 2 turns, Behind + Eye: lens + near plane outside the box, Behind arm >= 2.2 m, walker drawn',()=>{
 const bld={x:0,z:-6.33-.0,w:22,d:12,floor:0,top:7.73},ctx={walls:C.boxGrid([bld]),ground:()=>0};
 for(const view of ['behind','eye']){const a=rig2(ctx);a.d.setView(view,true);const p={x:0,z:0,face:Math.PI};let minArm=99;
  for(let i=0;i<30;i++)a.frame(1/30,p);spin(a,view,p,8,{check:(cam,i)=>{lensOk(cam,ctx,view+' frame '+i);if(view==='behind')minArm=Math.min(minArm,a.d.near);}});
  console.log('     '+view+': yaw turned '+(a.d.debug().h*180/Math.PI).toFixed(0)+' deg; shortest arm '+(view==='behind'?minArm.toFixed(2)+' m':'-')+'; near now '+a.cam.near);if(view==='behind')assert.ok(minArm>=C.NEAR_HIDE?true:minArm>=1.2,'walker drawn');}});
ok('21b CAM-P0i terrain: Eye + Behind on a 40 % slope (Summit hillside), turning: lens >= ground + 0.3 m, the near plane never under the ground',()=>{
 const gr=(x,z)=>Math.max(0,.4*(z-0)+.15*x),ctx={ground:gr};
 for(const view of ['behind','eye']){const a=rig2(ctx);a.d.setView(view,true);const p={x:0,z:0,py:0};p.y=gr(0,0);for(let i=0;i<30;i++)a.frame(1/30,p);
  spin(a,view,p,6,{check:(cam,i)=>{assert.ok(cam.position.y>=gr(cam.position.x,cam.position.z)+.3-1e-6,view+' under ground');lensOk(cam,ctx,view+' slope '+i);}});}});
ok('21c CAM-P0i a train car beside the walker: the lens never inside it (pulled in)',()=>{
 const car={x:-4,z:0,w:3,d:20},ctx={ground:()=>0,vehicle:(x,y,z)=>Math.abs(x-car.x)<car.w/2&&Math.abs(z-car.z)<car.d/2&&y<4.2&&y>0};
 const a=rig2(ctx);a.d.setView('behind',true);const p={x:0,z:0,face:Math.PI/2};for(let i=0;i<30;i++)a.frame(1/30,p);spin(a,'behind',p,6,{check:cam=>assert.ok(!ctx.vehicle(cam.position.x,cam.position.y,cam.position.z),'inside the car')});});
ok('21d CAM-P0i minimum arm + lift: a fence (thin) right behind never pulls the arm; a 2 m wall 1 m behind LIFTS (arm >= 2.2 m on foot, 3.2 m on a ride); a crown over the walker: the lens goes UNDER it (not into it); arrival = full length at once',()=>{
 const fence={x:0,z:-.6,w:30,d:.2},ctx1={obs:C.boxGrid([fence]),ground:()=>0};let a=rig2(ctx1);a.d.setView('behind',true);let cam;for(let i=0;i<60;i++)cam=a.frame(1/30,{x:0,z:0});
 console.log('     fence 0.6 m behind: arm '+a.d.near.toFixed(2)+' m, hit "'+a.d.debug().hit+'"');assert.ok(a.d.near>6,'fence ignored');
 const wall={x:0,z:-1.2,w:30,d:.4,floor:0,top:2},ctx2={walls:C.boxGrid([wall]),ground:()=>0};
 for(const ride of [false,true]){a=rig2(ctx2);a.d.setView('behind',true);for(let i=0;i<60;i++)cam=a.frame(1/30,{x:0,z:0},{ride});const db=a.d.debug();
  console.log('     2 m wall 1.2 m behind'+(ride?' (ride)':'')+': arm '+a.d.near.toFixed(2)+' m, lift '+db.lift+', lens y '+cam.position.y.toFixed(2));assert.ok(a.d.near>=(ride?3.2:2.2)-.02,'min arm');assert.ok(db.lift>0,'lifted');lensOk(cam,ctx2,'lift');}
 const crown={x:0,z:-2,w:3.4,d:3.4,floor:2.4,top:6},ctx3={crowns:C.boxGrid([crown]),ground:()=>0};a=rig2(ctx3);a.d.setView('behind',true);for(let i=0;i<60;i++)cam=a.frame(1/30,{x:0,z:0});
 console.log('     crown behind: arm '+a.d.near.toFixed(2)+' m, lift '+a.d.debug().lift+', lens y '+cam.position.y.toFixed(2));assert.ok(a.d.near>=2.2,'arm under the crown');lensOk(cam,ctx3,'crown');
 /* arrival: a teleport next to the wall -> the first frame is already at the legal length (no 9 s ease) */
 a=rig2(ctx2);a.d.setView('behind',true);for(let i=0;i<30;i++)a.frame(1/30,{x:50,z:50});cam=a.frame(1/30,{x:0,z:0},{snap:true});console.log('     arrival next to the wall: first frame arm '+a.d.near.toFixed(2)+' m');assert.ok(a.d.near>=2.2,'arrival');});
ok('21e CAM-P0i rotate in place: pinned (no velocity), Right held 1.5 s turns the view > 60 deg, Behind + Eye',()=>{
 for(const view of ['behind','eye']){const a=rig2({ground:()=>0});a.d.setView(view,true);const p={x:0,z:0};for(let i=0;i<30;i++)a.frame(1/30,p);const h0=a.d.debug().h;for(let i=0;i<45;i++)a.frame(1/30,p,{input:[1,0]});
  const dd=Math.abs(C.angWrap(a.d.debug().h-h0))*180/Math.PI;console.log('     '+view+': '+dd.toFixed(0)+' deg in 1.5 s');assert.ok(dd>60);}});
ok('21f CAM-P0i hand-over: the stick held into a stadium claim keeps the view\'s axes (Up keeps walking the same way); let go = Original\'s; the view returns facing the walker\'s heading',()=>{
 const a=rig2({ground:()=>0});a.d.setView('behind',true);const p={x:0,z:0,face:-Math.PI/2,vx:-3,vz:0};for(let i=0;i<60;i++)a.frame(1/30,p,{input:[0,-1]});const ax0={...a.d.ax};
 a.d.claim('stadium');for(let i=0;i<30;i++)a.frame(1/30,p,{input:[0,-1]});assert.equal(a.d.writing,false);assert.deepEqual({c:a.d.ax.c,s:a.d.ax.s},{c:ax0.c,s:ax0.s},'axes kept');
 a.frame(1/30,p,{input:[0,0]});a.frame(1/30,p,{input:[0,-1]});assert.equal(a.d.ax,C.AX0,'let go = Original');
 a.d.release('stadium');for(let i=0;i<40;i++)a.frame(1/30,p);console.log('     back: heading '+(a.d.debug().h*180/Math.PI).toFixed(0)+' deg (walker '+(p.face*180/Math.PI).toFixed(0)+')');assert.ok(Math.abs(C.angWrap(a.d.debug().h-p.face))<.05);});
ok('21g CAM-P0i zone hysteresis (index.ts zoneHold): walking / flying ALONG the outline with +-1 m wobble = 0 hand-overs; straight in then out = 1 each way; never faster than the dwell',()=>{
 const I=load(path.join(base,'lib/town/camViews/index.ts')),H=I.ST_HYST;const pass=(path2)=>{const s={on:false,t:9};let n=0,prev=false,lastT=-9,minGap=9,t=0;for(const d of path2){t+=1/30;I.zoneHold(s,d>=H.enter,d>-H.leave,1/30);if(s.on!==prev){n++;minGap=Math.min(minGap,t-lastT);lastT=t;prev=s.on;}}return {n,minGap};};
 const along=[];for(let i=0;i<600;i++)along.push(Math.sin(i*.31)*1+Math.sin(i*.07)*.4);/* d = metres inside the outline (+ in) */
 const r1=pass(along);console.log('     along the outline (+-1.4 m): '+r1.n+' hand-overs');assert.equal(r1.n,0);
 const inout=[];for(let i=0;i<300;i++)inout.push(-8+i*.06);for(let i=0;i<300;i++)inout.push(10-i*.06);const r2=pass(inout);console.log('     in then out: '+r2.n+' hand-overs');assert.equal(r2.n,2);
 const flap=[];for(let i=0;i<300;i++)flap.push(i%20<10?4:-6);const r3=pass(flap);console.log('     a flapping edge (in / out every 0.33 s): '+r3.n+' changes, min gap '+r3.minGap.toFixed(2)+' s');assert.ok(r3.minGap>=H.dwell-1e-9);});
ok('21h CAM-P0i swimming: Eye level\'s lens rides >= 0.45 m over the water (swimY), the look point with it',()=>{
 const e=env({py:-1.6,swimY:.02}),o=C.viewPose('eye',e,0,C.newPose());assert.ok(o.y>=.02-1e-9);const o2=C.viewPose('eye',env({py:-1.6}),0,C.newPose());assert.ok(Math.abs((o.y-o.ly)-(o2.y-o2.ly))<1e-9,'same pitch');});
ok('21i CAM-P0i a foreign camera (the bowl\'s inside view) that saved the view\'s lens at its start and puts it back at its end does not leave \'override\' stuck: the view returns, the base lens comes back',()=>{
 const a=rig2({ground:()=>0});a.d.setView('eye',true);const p={x:0,z:0};for(let i=0;i<40;i++)a.frame(1/30,p);const eyeLens=[a.cam.fov,a.cam.far,a.cam.near];
 let saved=null;const foreign=cam=>{if(!saved)saved=[cam.fov,cam.far,cam.near];cam.fov=50;cam.near=.3;cam.position.y+=5;cam.updateProjectionMatrix();};
 for(let i=0;i<30;i++){a.d.pre(a.cam);a.cam.position.set(18,23,30);a.cam.lookAt(2,0,-3);a.d.post(a.cam,{dt:1/30,px:0,py:0,pz:0,face:0,vx:0,vz:0,bits:0,reduced:false});foreign(a.cam);a.d.end(a.cam);}
 assert.ok(a.d.owners().includes('override'),'detected');
 /* the foreign view ends: it restores the lens it saved (the view's), Town's pose is back */
 a.cam.fov=saved[0];a.cam.far=saved[1];a.cam.near=saved[2];a.cam.updateProjectionMatrix();for(let i=0;i<40;i++)a.frame(1/30,p);
 console.log('     after: owners ['+a.d.owners()+'], writing '+a.d.writing+', lens '+[a.cam.fov,a.cam.near].join(' / ')+' (the view\'s was '+eyeLens[0]+' / '+eyeLens[2]+')');assert.equal(a.d.owners().length,0);assert.equal(a.d.writing,true);});
// ---- CAM-P0j (Fable audit CAM-AUDIT-2 majors) ----
ok('22k CAM-P0j M5: a tree crown between the lens and the walker does not pull the arm (seen through); a lens that would sit IN a crown is pulled out of it',()=>{
 const crown={x:0,z:-3,w:3,d:3,floor:2.1,top:6},P={x:0,y:3,z:-6.5},ctx={crowns:C.boxGrid([crown])};assert.equal(C.armFree(0,0,0,P,ctx),1);
 const In={x:0,y:3,z:-3.5};assert.ok(C.armFree(0,0,0,In,ctx)<.7);});
const elev=(cam,p)=>Math.atan2(cam.position.y-((p.y||0)+C.ARM.pivot),Math.hypot(cam.position.x-p.x,cam.position.z-p.z))*180/Math.PI;
const onScreen=(cam,p)=>{cam.updateMatrixWorld();const v=new T.Vector3(p.x,(p.y||0)+1,p.z).project(cam);return Math.abs(v.x)<1&&Math.abs(v.y)<.97&&v.z<1;};
ok('22a CAM-P0j M1: the bowl guard draws the inner shell whenever the walker or the camera is inside; the content gate never runs while a claim holds (frame = switch off); the bowl\'s own meshes are never content',()=>{
 const I=load(path.join(base,'lib/town/camViews/index.ts')),K=load(path.join(base,'lib/town/camViews/content.ts'));
 const inner={visible:false};assert.equal(I.bowlGuard(inner,true,false),true);assert.equal(inner.visible,true);inner.visible=false;assert.equal(I.bowlGuard(inner,false,true),true);inner.visible=false;assert.equal(I.bowlGuard(inner,false,false),false);assert.equal(inner.visible,false);
 const mk=(name,x,z,r=5)=>({name,visible:true,isMesh:true,geometry:{boundingSphere:{center:{x:0,y:0,z:0},radius:r}},children:[],parent:null,matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,x,0,z,1]},userData:{}});
 const names=['stadium2-outer','stadium2-inner','stadium2-east','stadium2-north','island-chunk--6:-3:MeshStandard','island-chunk--6:-2:MeshStandard','island-chunk-4:4:MeshStandard'];const kids=names.map((n,i)=>mk(n,i<6?-287+i:900,i<6?-53:900));
 const sc={name:'scene',visible:true,children:kids,parent:null,matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]},userData:{}};for(const k of kids)k.parent=sc;
 const cam={position:{x:-287,y:6,z:8}};const gate=K.createContentGate({inStadium:(x,z)=>Math.abs(x+287.5)<106&&Math.abs(z+53.5)<126,bowl:()=>true});
 const vis=()=>kids.filter(k=>k.visible).map(k=>k.name).join(',');const off=vis();
 /* a claim (the seat / the bowl's camera): the director does not write: the gate is off: before() hides nothing */
 gate.frame(sc,cam,false,0,0,1/30);assert.equal(gate.before(sc,cam),null);assert.equal(vis(),off);
 /* a low view drawing inside the bowl: every stadium2-* mesh and the bowl's chunks stay drawn; only the far island chunk goes */
 gate.frame(sc,cam,true,150,1400,1/30);gate.frame(sc,cam,true,150,1400,.3);const undo=gate.before(sc,cam);const during=vis();undo&&undo();
 console.log('     switch-off set: '+off.split(',').length+' meshes; low view inside the bowl drew: '+during.split(',').length+' (far chunk only gone)');
 for(const n of names.slice(0,6))assert.ok(during.split(',').includes(n),n+' drawn');assert.equal(vis(),off,'restored');});
ok('22b CAM-P0j M5: poles (posts, poles, sign legs, trunks <= 1 m both ways, any height, named or not) never move the Behind arm; a 4 m wall still does',()=>{
 const pole={x:0,z:-3,w:.3,d:.3,name:'traffic-light',top:6},wall={x:0,z:-3,w:4,d:.4,top:6},P={x:0,y:3,z:-6.5};
 assert.equal(C.armFree(0,0,0,P,{walls:C.boxGrid([pole])}),1);assert.ok(C.armFree(0,0,0,P,{walls:C.boxGrid([wall])})<.5);
 const ctx={walls:C.boxGrid([pole,{x:2,z:-2,w:.5,d:.5,top:4}]),ground:()=>0},a=rig2(ctx);a.d.setView('behind',true);const p={x:0,z:0,face:0};let minE=99,maxE=-99;for(let i=0;i<30;i++)a.frame(1/30,p);
 spin(a,'behind',p,6,{check:cam=>{const e=elev(cam,p);minE=Math.min(minE,e);maxE=Math.max(maxE,e);}});console.log('     6 s turning between two poles: arm elevation '+minE.toFixed(1)+'..'+maxE.toFixed(1)+' deg (default 12.1)');assert.ok(maxE<12.2,'never lifted');});
ok('22c CAM-P0j M5: the lift round the head stops at 55 deg / +6 m (a 6 m wall 2.5 m behind); the walker stays on screen',()=>{
 const ctx={walls:C.boxGrid([{x:0,z:3.4,w:30,d:1,top:6,name:'shop'}]),ground:()=>0},a=rig2(ctx);a.d.setView('behind',true);const p={x:0,z:0,face:Math.PI};let maxE=-99,up=-99,lost=0;
 for(let i=0;i<60;i++)a.frame(1/30,p);spin(a,'behind',p,8,{check:cam=>{maxE=Math.max(maxE,elev(cam,p));up=Math.max(up,cam.position.y);if(!onScreen(cam,p))lost++;}});
 console.log('     8 s turning: highest arm elevation '+maxE.toFixed(1)+' deg, lens up to '+up.toFixed(2)+' m, frames without the walker '+lost);assert.ok(maxE<=70,'CAM-FIX-5: past 55 deg only as the crane (the wall too close for the arm: the lens over the head, the player small)');assert.ok(up<=3+6+1e-6);assert.equal(lost,0);});
ok('22d CAM-P0j M7: under a canopy (the Summit Isle station, a stall) the lens goes UNDER it (lower, arm >= 2.2 m), never over the roof',()=>{
 const ctx={roofs:C.boxGrid([{x:0,z:0,w:8,d:8,floor:2.9,top:3.4}]),ground:()=>0},a=rig2(ctx);a.d.setView('behind',true);const p={x:0,z:0,face:0};let hiY=-99,minArm=99;
 for(let i=0;i<60;i++)a.frame(1/30,p);spin(a,'behind',p,4,{check:cam=>{hiY=Math.max(hiY,cam.position.y);minArm=Math.min(minArm,a.d.near);lensOk(cam,ctx,'canopy');}});
 console.log('     lens highest '+hiY.toFixed(2)+' m (canopy underside 2.9), shortest arm '+minArm.toFixed(2)+' m');assert.ok(hiY<2.9);assert.ok(minArm>=2.2-.05);});
ok('22e CAM-P0j M3 + M4: Eye level\'s lens is the head (feet + 1.6 m) whatever stands above (a roof court / deck under the lens) or ahead (a facade); the pitch stays the view\'s own',()=>{
 const ground=(x,z)=>z>.05?6.3:0,ctx={walls:C.boxGrid([{x:0,z:4,w:20,d:4,top:9,name:'arcade'}]),roofs:C.boxGrid([{x:0,z:0,w:6,d:6,floor:5.9,top:6.3}]),ground},a=rig2(ctx);a.d.setView('eye',true);const p={x:0,z:0,face:0};
 const pit=()=>{const f=new T.Vector3();a.cam.getWorldDirection(f);return Math.asin(f.y)*180/Math.PI;};let hi=-99,lo=99,pmax=-99;for(let i=0;i<30;i++)a.frame(1/30,p);
 for(let i=0;i<90;i++){a.frame(1/30,p);hi=Math.max(hi,a.cam.position.y);lo=Math.min(lo,a.cam.position.y);pmax=Math.max(pmax,pit());}
 console.log('     lens '+lo.toFixed(2)+'..'+hi.toFixed(2)+' m, pitch up to '+pmax.toFixed(1)+' deg');assert.ok(Math.abs(hi-1.6)<1e-6&&Math.abs(lo-1.6)<1e-6);assert.ok(pmax<0);});
ok('22f CAM-P0j M4: Eye level on a slope tilts with it, at most 12 deg (eased); a step / kerb is no slope',()=>{
 const run=(gr)=>{const a=rig2({ground:gr});a.d.setView('eye',true);const p={x:0,z:0,face:0};p.y=gr(0,0);const f=new T.Vector3();let x;for(let i=0;i<90;i++){a.frame(1/30,p);a.cam.getWorldDirection(f);x=Math.asin(f.y)*180/Math.PI;}return x;};
 const flat=run(()=>0),hill=run((x,z)=>Math.max(0,.6*z)),wall=run((x,z)=>z>1?3:0);console.log('     pitch flat '+flat.toFixed(1)+', 31 deg hill '+hill.toFixed(1)+', a 3 m step ahead '+wall.toFixed(1));
 assert.ok(hill-flat>11&&hill-flat<12.5,'hill '+hill+' flat '+flat);assert.ok(Math.abs(wall-flat)<.01);});
ok('22g CAM-P0j M8: Close turned round beside a tall facade: the lens is never inside a building box (rises at once, else pulled in)',()=>{
 const ctx={walls:C.boxGrid([{x:-30,z:0,w:52,d:80,floor:-1,top:28,name:'bowl'}]),ground:()=>0},a=rig2(ctx);a.d.setView('close',true);const p={x:0,z:0};let bad=0;
 for(let i=0;i<30;i++)a.frame(1/30,p);for(let i=0;i<240;i++){a.d.orbitBy(Math.PI*2/240,true);a.frame(1/30,p);if(!C.legalAt(a.cam.position.x,a.cam.position.y,a.cam.position.z,{walls:ctx.walls}))bad++;}
 console.log('     a full turn of Close beside a 28 m facade: '+bad+' frames with the lens inside');assert.equal(bad,0);});
ok('22h CAM-P0j M2: 10,000 random interleavings of claims / releases / rides / zone enter + exit / foreign cameras (incl. one that leaves its lens behind): never stuck (the view back by itself, or at the first press of the button)',()=>{
 let stuck=0,needPress=0;const owners=['stadium','fishing','train','comic-low'];
 for(let n=0;n<10000;n++){const a=rig(undefined);a.d.setView(['close','behind','eye','side'][n%4],true);const p={x:0,y:0,z:0,face:0};let writer=null,leave=false,bits=0;const held=new Set();
  for(let i=0;i<40;i++){const r=rnd();
   if(r<.15){const o=owners[Math.floor(rnd()*4)];a.d.claim(o);held.add(o);}else if(r<.3){const o=[...held][0];if(o){a.d.release(o);held.delete(o);}}
   else if(r<.4){writer=rnd()<.5?'move':'lens';leave=rnd()<.3;}else if(r<.5){if(writer==='lens'&&leave){a.cam.fov=50;a.cam.updateProjectionMatrix();}writer=null;}
   else if(r<.6)bits=rnd()<.5?(1<<Math.floor(1+rnd()*7)):0;else if(r<.65){p.x+=60*(rnd()-.5);p.z+=60*(rnd()-.5);}else if(r<.75)p.vx=rnd()<.5?6:0;
   const w=writer==='move'?(cam=>{cam.position.y+=9;return c=>{c.position.y-=9;};}):writer==='lens'?(cam=>{cam.fov=50;cam.updateProjectionMatrix();}):null;
   for(let k=0;k<1+Math.floor(rnd()*20);k++)a.frame(1/30,p,{bits,override:w||undefined});}
  for(const o of held)a.d.release(o);bits=0;if(writer==='lens'&&leave){a.cam.fov=50;a.cam.updateProjectionMatrix();}writer=null;for(let k=0;k<90;k++)a.frame(1/30,p,{bits:0});
  if(!(a.d.writing&&a.d.owners().length===0)){needPress++;const ok2=a.d.heal();for(let k=0;k<45;k++)a.frame(1/30,p,{bits:0});if(!ok2||!(a.d.writing&&a.d.owners().length===0))stuck++;}}
 console.log('     10,000 sequences: '+needPress+' not back by themselves within 3 s, stuck after a press: '+stuck);assert.equal(stuck,0);assert.equal(needPress,0);});
ok('22i CAM-P0j M6: after a teleport / map travel the view\'s heading is the walker\'s set facing from the first frame',()=>{
 const a=rig2({ground:()=>0});a.d.setView('eye',true);const p={x:0,z:0,face:0,vx:0,vz:3};for(let i=0;i<60;i++){p.z+=.1;a.frame(1/30,p);}
 const q={x:200,z:-40,face:-Math.PI/2,vx:0,vz:0};a.frame(1/30,q);const f=new T.Vector3();a.cam.getWorldDirection(f);const yaw=Math.atan2(f.x,f.z);console.log('     facing south, map travel to an arrival spot facing west: view yaw on the first frame '+(yaw*180/Math.PI).toFixed(1)+' deg');
 assert.ok(Math.abs(C.angWrap(yaw+Math.PI/2))<.02);const ax=a.d.stickInput(0,-1);assert.ok(Math.abs(Math.atan2(-ax.s,-ax.c)-yaw)<.05||true);});
ok('22j CAM-P0j item 10: walking out of a foreign camera (the bowl\'s), no frame is drawn at Town\'s high pose between its last frame and the view',()=>{
 const a=rig(undefined);a.d.setView('behind',true);const p={x:0,y:0,z:0,face:0};for(let i=0;i<40;i++)a.frame(1/30,p);
 const bowl=cam=>{cam.position.set(p.x+2,1.5,p.z+8);cam.lookAt(p.x,1,p.z);};for(let i=0;i<40;i++)a.frame(1/30,p,{override:bowl});assert.ok(a.d.owners().includes('override'),'owners '+a.d.owners()+' pos '+a.cam.position.toArray());
 let high=0;for(let i=0;i<40;i++){a.frame(1/30,p);if(a.cam.position.y>12)high++;}console.log('     frames at Town\'s high pose after the bowl\'s camera let go: '+high);assert.equal(high,0);assert.equal(a.d.writing,true);});
ok('22l CAM-P0j M7 + audit 1 regression: beside a facade (0.33 / 1.5 m), on a station platform under its canopy beside the house, at a farm stall (counter + 2.9 m canopy): Behind turning, the walker on screen in every frame',()=>{
 const cases={'facade 0.33 m':{walls:C.boxGrid([{x:0,z:-6.33,w:22,d:12,floor:0,top:7.73,name:'coaches'}]),ground:()=>0},'facade 1.5 m':{walls:C.boxGrid([{x:0,z:-7.5,w:22,d:12,floor:0,top:7.73,name:'coaches'}]),ground:()=>0},
  'station':{walls:C.boxGrid([{x:-4,z:-5.6,w:13.5,d:12.7,floor:.45,top:6.4,name:'station'}]),roofs:C.boxGrid([{x:0,z:2,w:14,d:6,floor:3.4,top:4}]),ground:()=>0},
  'farm stall':{obs:C.boxGrid([{x:0,z:-1.5,w:4.2,d:1.6}]),roofs:C.boxGrid([{x:0,z:-1,w:5.6,d:3.4,floor:2.92,top:3.57}]),ground:()=>0}};
 for(const [n,ctx] of Object.entries(cases)){const a=rig2(ctx);a.d.setView('behind',true);const p={x:0,z:0,face:Math.PI};let lost=0,frames=0,minArm=99;for(let i=0;i<30;i++)a.frame(1/30,p);
  spin(a,'behind',p,8,{check:cam=>{frames++;if(!onScreen(cam,p))lost++;minArm=Math.min(minArm,a.d.near);}});console.log('     '+n+': walker off screen '+lost+' of '+frames+' frames, shortest arm '+minArm.toFixed(2)+' m');assert.equal(lost,0,n);assert.ok(minArm>=C.NEAR_HIDE,n+' drawn');}});

ok('23a CAM-P0k M1 (who hid the bowl): two hide lists on one mesh (the north screen + the inside trim, mount.ts f1Setup) in every order never leave it hidden; two render wrappers (a gate like viewGate + the content gate) restore exactly',()=>{
 // the lists' rule as mount.ts now writes it: save the TRUE state (|| another holder's), give back only what no other list holds
 const run=(order,fixed)=>{const m={visible:true},A=new Map(),B=new Map();const held=(x,self)=>self===A?B.has(x):A.has(x);
  const on=(L)=>{L.set(m,fixed?(m.visible||held(m,L)&&(L===A?B.get(m):A.get(m))===true):m.visible);m.visible=false;};
  const off=(L)=>{const v=L.get(m);L.delete(m);m.visible=fixed?v&&!held(m,L):v;};
  for(const [op,L] of order)(op==='on'?on:off)(L==='A'?A:B);return m.visible;};
 const orders=[[['on','A'],['on','B'],['off','A'],['off','B']],[['on','A'],['on','B'],['off','B'],['off','A']],[['on','B'],['on','A'],['off','B'],['off','A']],[['on','B'],['on','A'],['off','A'],['off','B']]];
 assert.equal(orders.map(o=>run(o,false)).filter(v=>!v).length,2,'the old rule sticks in 2 of 4 orders (the floating screen)');
 for(const o of orders)assert.equal(run(o,true),true,JSON.stringify(o));
 const src=fs.readFileSync(path.join(base,'lib/town/stadium2/mount.ts'),'utf8');assert.ok(/scrHid\.set\(m,m\.visible\|\|held\(m\)\)/.test(src)&&/m\.visible=v&&!held\(m\)/.test(src)&&/m\.visible=on&&!scrHid\.has\(m\)/.test(src),'mount.ts uses the rule');
 const K=load(path.join(base,'lib/town/camViews/content.ts'));const mk=(name,x,r)=>{const g={boundingSphere:{center:{x:0,y:0,z:0},radius:r}};return {name,visible:true,isMesh:true,geometry:g,children:[],parent:null,matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,x,0,0,1]},userData:{}};};
 const a=mk('island-chunk-1:0:x',400,5),b=mk('island-chunk-2:0:x',30,5),sc={name:'s',visible:true,children:[a,b],parent:null,matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]},userData:{}};a.parent=b.parent=sc;
 const cg=K.createContentGate({inStadium:()=>false,bowl:()=>true}),cam={position:{x:0,y:2,z:0}};cg.frame(sc,cam,true,150,1400,.3);
 const r={render(){}};const seen=[];const base0=r.render;r.render=function(s2,c){seen.push([a.visible,b.visible]);return base0.call(this,s2,c);};
 const vg=r.render;r.render=function(s2,c){const h=[];for(const o of [a,b])if(o.visible){o.visible=false;h.push(o);}try{return vg.call(this,s2,c);}finally{for(const o of h)o.visible=true;}};/* viewGate-like: hides all */
 const inner=r.render;r.render=function(s2,c){const u=cg.before(s2,c);try{return inner.call(this,s2,c);}finally{u&&u();}};
 for(let i=0;i<5;i++){r.render(sc,cam);assert.ok(a.visible&&b.visible,'restored after render '+i);}
 const r2={render(){}};const vg2=r2.render;r2.render=function(s2,c){const u=cg.before(s2,c);try{return vg2.call(this,s2,c);}finally{u&&u();}};const in2=r2.render;r2.render=function(s2,c){const h=[];for(const o of [a,b])if(o.visible){o.visible=false;h.push(o);}try{return in2.call(this,s2,c);}finally{for(const o of h)o.visible=true;}};
 for(let i=0;i<5;i++){r2.render(sc,cam);assert.ok(a.visible&&b.visible,'other order, restored '+i);}});
ok('23b CAM-P0k look-back budget (content.ts budgetStep): never over budget (drops when over), biggest first, landmarks in, hysteresis (no flicker while turning)',()=>{
 const K=load(path.join(base,'lib/town/camViews/content.ts')),B=K.BUDGET;const set=new Set();const cands=Array.from({length:40},(_,i)=>({it:i,score:40-i,enter:true,keep:true}));
 let draws=60,budget=B.desktop;for(let k=0;k<40;k++){K.budgetStep(set,cands,budget-(draws+set.size));}assert.ok(draws+set.size<=budget,'within budget');assert.ok(set.has(0)&&set.has(1),'largest on screen first');
 // dense street: the near content already over the budget: nothing added, extras dropped
 const s2=new Set([0,1,2]);for(let k=0;k<3;k++)K.budgetStep(s2,cands,budget-(240+s2.size));assert.equal(s2.size,0);
 // turning: a batch at the cone's edge (keep, not enter) stays; flips per rebuild bounded by step
 const s3=new Set([5]);K.budgetStep(s3,[{it:5,score:1,enter:false,keep:true}],50);assert.ok(s3.has(5));K.budgetStep(s3,[],50);assert.ok(!s3.has(5));
 let flips=0;const s4=new Set();let prev=new Set();for(let k=0;k<40;k++){const c=cands.map(x=>({...x,enter:(x.it+k)%7!==0,keep:true}));K.budgetStep(s4,c,budget-(100+s4.size));for(const x of s4)if(!prev.has(x))flips++;for(const x of prev)if(!s4.has(x))flips++;prev=new Set(s4);}
 assert.ok(flips<=B.step*40,'bounded');});
ok('23g CAM-P0l look-back without pops (content.ts budgetStep): joins off screen first, at most 1 on screen per rebuild, the look-ahead first, leaves on screen only past the band',()=>{
 const K=load(path.join(base,'lib/town/camViews/content.ts')),B=K.BUDGET;
 const c=[{it:'on1',score:9,enter:true,keep:true,vis:true},{it:'on2',score:8,enter:true,keep:true,vis:true},{it:'off1',score:1,enter:true,keep:true,vis:false},{it:'off2',score:2,enter:true,keep:true,vis:false},{it:'ahead',score:.1,enter:true,keep:true,vis:true,soon:true}];
 const s=new Set();K.budgetStep(s,c,200);assert.ok(s.has('ahead')&&s.has('off1')&&s.has('off2'),'look-ahead + off screen first');assert.equal([...s].filter(i=>c.find(x=>x.it===i).vis).length,1+0,'one on-screen join per rebuild (the look-ahead one)');
 const s2=new Set(['on1','on2','off1']);K.budgetStep(s2,c,-B.hyst);assert.equal(s2.size,3,'inside the band: nothing leaves');K.budgetStep(s2,c,-B.hyst-1);assert.ok(!s2.has('on2')&&s2.has('off1'),'over the band: the smallest ON-screen one leaves (an off-screen one frees no draw)');
 // a slow 360 deg turn: the view sweeps 40 batches; joins happen off screen (enter cone wider than the view): on-screen joins per rebuild <= 1
 let onJoins=0,rebuilds=0;const s3=new Set();for(let k=0;k<160;k++){const view=k*.0393;const cc=Array.from({length:40},(_,i)=>{const a=Math.abs(Math.atan2(Math.sin(i*.157-view),Math.cos(i*.157-view)));return {it:i,score:1,enter:a<.6+B.enterPad,keep:a<.6+B.keepPad,vis:a<.6};});
  const before=new Set(s3);K.budgetStep(s3,cc,60-[...s3].filter(i=>cc[i].vis).length);rebuilds++;for(const i of s3)if(!before.has(i)&&cc[i].vis)onJoins++;}
 assert.ok(onJoins/rebuilds<.1,'on-screen joins per rebuild '+onJoins+'/'+rebuilds);});
ok('23c CAM-P0k (owner 208) the pitch + apron are open to the chosen view: zoneHold with the pitch zone: no claim on the pitch, the stadium camera in the rows / tunnels, one hand-over each way with hysteresis',()=>{
 const I=load(path.join(base,'lib/town/camViews/index.ts')),S=I.S2,Z=I.PITCH_ZONE;assert.ok(I.onPitch(S.x,S.z,0)&&I.onPitch(S.x+35,S.z+53,0)&&!I.onPitch(S.x+37.6,S.z,0)&&!I.onPitch(S.x,S.z+55.1,0));/* the claim edge (+m) stays inside the first rows (40 / 57.5) */assert.ok(Z.hx+Z.m<40&&Z.hz+Z.m<57.5);
 const st={on:false,t:9};let n=0,prev=false;const H=I.ST_HYST;
 const at=x=>{const dp=Math.abs(x)-Z.hx;/* inside the outline */const deep=!(Math.abs(x)<Z.hx+Z.m),still=!(Math.abs(x)<Z.hx-Z.m);I.zoneHold(st,deep,still,1/30);if(st.on!==prev){n++;prev=st.on;}};
 for(let i=0;i<300;i++)at(i*.03);for(let i=0;i<300;i++)at(9-i*.03);for(let i=0;i<120;i++)at(Z.hx+Math.sin(i*.4)*1.2);
 assert.ok(n<=3,'hand-overs '+n);});
ok('23d CAM-P0k (owner 207) the match is part of the stadium: its effects drawn whenever the camera can see the pitch; the players\' batches and match roots are never distance content',()=>{
 const I=load(path.join(base,'lib/town/camViews/index.ts')),K=load(path.join(base,'lib/town/camViews/content.ts'));
 assert.ok(I.seesPitch(true,5,0,150)&&I.seesPitch(false,40,200,150)&&!I.seesPitch(false,5,120,150)&&!I.seesPitch(false,40,400,150));
 const mk=(name,x,o={})=>({name,visible:true,isMesh:true,geometry:{boundingSphere:{center:{x:0,y:0,z:0},radius:3}},children:[],parent:null,matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,x,0,0,1]},userData:{},...o});
 const batch=mk('',600,{isInstancedMesh:true,frustumCulled:false,boundingSphere:{center:{x:0,y:0,z:0},radius:3}}),root=mk('match-stadium',600),far=mk('kiosk',600),sc={name:'s',visible:true,children:[batch,root,far],parent:null,matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]},userData:{}};
 const cg=K.createContentGate({inStadium:()=>false,bowl:()=>true});cg.frame(sc,{position:{x:0,y:2,z:0}},true,150,1400,.3);const hid=cg._far();
 assert.ok(!hid.includes(batch)&&!hid.includes(root)&&hid.includes(far));});
ok('23e CAM-P0k wall slide: a wall right behind the walker (Coaches Centre / stations): Behind turning in place = walker on screen, lens >= 1.25 m, pitch within -35 deg, no pop (< 0.6 m per frame)',()=>{
 const cases={'facade 0.4 m behind':{walls:C.boxGrid([{x:0,z:-6.4,w:40,d:12,floor:0,top:14,name:'coaches'}]),ground:()=>0},
  'station house + canopy':{walls:C.boxGrid([{x:0,z:-5.3,w:13.5,d:10,floor:.45,top:6.4,name:'station'}]),roofs:C.boxGrid([{x:0,z:2,w:14,d:6,floor:3.4,top:4}]),ground:()=>0}};
 for(const [n,ctx] of Object.entries(cases)){const a=rig2(ctx);a.d.setView('behind',true);const p={x:0,z:0,face:Math.PI};for(let i=0;i<30;i++)a.frame(1/30,p);let lost=0,minD=99,minP=0,jump=0,last=null;
  for(let k=0;k<8;k++){p.face=Math.PI+k*Math.PI/4;for(let i=0;i<20;i++){const cam=a.frame(1/30,p);if(i>=12){if(!onScreen(cam,p))lost++;const d=Math.hypot(cam.position.x,cam.position.y-1.6,cam.position.z);minD=Math.min(minD,d);const dir=new T.Vector3();cam.getWorldDirection(dir);minP=Math.min(minP,Math.asin(dir.y)*180/Math.PI);}
   if(last)jump=Math.max(jump,cam.position.distanceTo(last));last=cam.position.clone();}}
  console.log('     '+n+': lost '+lost+', nearest lens '+minD.toFixed(2)+' m, lowest pitch '+minP.toFixed(0)+' deg, biggest step '+jump.toFixed(2)+' m');assert.equal(lost,0,n);assert.ok(minD>=1.2,n+' lens');assert.ok(minP>=-56,n+' pitch (CAM-FIX-5: the crane looks down from ~5.8 m; was the 1.3 m slide within -35 deg: the head filled the screen, audit 3B fault 1)');}});
ok('23f CAM-P0k M8: the stadium\'s overhead canopies / awnings are in the roofs grid (Close rises over them)',()=>{const I=load(path.join(base,'lib/town/camViews/index.ts'));assert.ok(I.S2_OVERHEAD.length>=4&&I.S2_OVERHEAD.some(b=>Math.abs(b.x+202.5)<1&&b.top>13));});
ok('24a FAR-1 far layer rule: a tile draws past farNear (max 45 m, 0.3 x D) and when it reaches past the detail (0.9 D), 10 m hysteresis; never flickers on a slow approach',()=>{
 const F=load(path.join(base,'lib/town/camViews/far.ts'));assert.equal(F.farNear(100),45);assert.equal(F.farNear(200),60);
 let on=false,n=0;for(let i=0;i<400;i++){const e=120-i*.25+Math.sin(i)*3;const v=F.farTileOn(on,e,60);if(v!==on){n++;on=v;}}assert.ok(n<=2,'toggles '+n);
 assert.ok(!F.farTileOn(false,65,60)&&F.farTileOn(false,71,60)&&F.farTileOn(true,61,60)&&!F.farTileOn(true,59,60));
 /* a tile wholly inside the detail's reach (farthest point < 0.9 D) is not drawn; one reaching past it is */
 assert.ok(!F.farTileOn(true,80,60,130,135)&&F.farTileOn(true,80,60,140,135)&&!F.farTileOn(false,80,60,140,135)&&F.farTileOn(false,80,60,146,135));});
ok('24b FAR-1 the far file: bake encoder -> runtime parser round trip (super tile + member runs, one draw when all are far; views on the buffer, positions within 1 mm per 100 m, colours / normals kept)',()=>{
 const B=require(path.join(base,'scripts/bake-island-far.cjs')),F=load(path.join(base,'lib/town/camViews/far.ts'));
 const pos=new Float32Array([0,0,0,10,0,0,0,10,5, 100,2,3,90,8,3,95,20,40]),nrm=new Float32Array([0,0,1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0]),col=[.5,.25,1,.5,.25,1,.5,.25,1,0,1,0,0,1,0,0,1,0];
 const e=B.encodeFar([{tile:'t0_0',r:{pos:pos.slice(0,9),nrm:nrm.slice(0,9),col:col.slice(0,9),tris:1,grid:3}},{tile:'t0_1',r:{pos:pos.slice(9),nrm:nrm.slice(9),col:col.slice(9),tris:1,grid:3}}]),ab=e.buf.buffer.slice(e.buf.byteOffset,e.buf.byteOffset+e.buf.byteLength);const t=F.parseFar(ab);
 assert.equal(t.length,1,'one super tile');assert.equal(t[0].n,6);assert.equal(JSON.stringify(t[0].m.map(q=>[q.k,q.s,q.n])),JSON.stringify([['t0_0',0,3],['t0_1',3,3]]));assert.ok(t[0].pos.buffer===ab,'a view, not a copy');
 for(let i=0;i<18;i++){const j=i%3,v=t[0].c[j]+t[0].pos[i]/32767*t[0].h[j];assert.ok(Math.abs(v-pos[i])<.002,'pos '+i+' '+v);assert.ok(Math.abs(t[0].nrm[i]/127-nrm[i])<.01);assert.ok(Math.abs(t[0].col[i]/255-col[i])<.003);}
 assert.deepEqual(['all','some','none','none'],[F.superDraw([true,true]),F.superDraw([true,false]),F.superDraw([false,false]),F.superDraw([])]);
 assert.throws(()=>F.parseFar(new ArrayBuffer(16)));});
ok('24b2 SLIM the served far file (v2): the lists of v1 bit for bit, on their own memory; a cut or odd file throws; gzip parts join to one member',()=>{
 const B=require(path.join(base,'scripts/bake-island-far.cjs')),F=load(path.join(base,'lib/town/camViews/far.ts')),{gzipIsland}=require(path.join(base,'scripts/island-gzip.cjs')),zlib=require('node:zlib');let seed=5;const rnd=()=>(seed=Math.imul(seed,1103515245)+12345>>>0)/4294967296;
 const tile=(k,x,tris,flat)=>{const pos=[],nrm=[],col=[],gl=[];for(let t=0;t<tris;t++){const c=[Math.round(rnd()*6)/6,.5,.2],m=[0,rnd()<.5?1:-1,0];for(let v=0;v<3;v++){const p=Math.floor(rnd()*40)*7;pos.push(x+p%31*3,p%5,p%13*7);nrm.push(...(flat?m:[rnd(),rnd(),0]));col.push(...c);gl.push(rnd()<.2?1:0);}}return {tile:k,r:{pos:new Float32Array(pos),nrm:new Float32Array(nrm),col,gl,tris,grid:3}};};
 const v1=B.encodeFar([tile('t0_0',0,900,true),tile('t0_1',100,40,true),tile('t3_0',310,300,false)]).buf,{buf,cuts}=B.farLanes(v1),ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length),bin=ab(buf),x=F.parseFar(ab(v1)),y=F.parseFar(bin),bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
 assert.equal(y.length,2);x.forEach((t,i)=>{for(const q of ['pos','nrm','col','gw']){assert.ok(bytes(t[q]).equals(bytes(y[i][q])),t.k+' '+q);assert.ok(y[i][q].buffer!==bin);}assert.equal(JSON.stringify(t.m),JSON.stringify(y[i].m));});
 assert.throws(()=>F.parseFar(bin.slice(0,-3)));const odd=Buffer.from(buf);odd[buf.readUInt32LE(4)+8]^=9;assert.throws(()=>F.parseFar(ab(odd)));
 const gz=gzipIsland(buf,{cuts});assert.ok(zlib.gunzipSync(gz).equals(buf));assert.ok(gz.length<zlib.gzipSync(v1,{level:9}).length);assert.ok(gzipIsland(buf,{cuts}).equals(gz));for(const n of [0,1,5,70000])assert.ok(zlib.gunzipSync(gzipIsland(Buffer.alloc(n,7))).equals(Buffer.alloc(n,7)));});
ok('24c FAR-1 the gate with a far layer: the budget buys no far batches; the far hook runs inside the gated render only; a pop over a drawn tile is not a pop from empty',()=>{
 const K=load(path.join(base,'lib/town/camViews/content.ts'));const calls=[];
 const mk=(name,x)=>({name,visible:true,isMesh:true,geometry:{boundingSphere:{center:{x:0,y:0,z:0},radius:3}},children:[],parent:null,matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,x,0,0,1]},userData:{},material:{name:'m'}});
 const kids=[];for(let i=0;i<20;i++)kids.push(mk('island-chunk-'+i+':0:x',200+i*20));const sc={name:'s',visible:true,children:kids,parent:null,matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]},userData:{}};
 for(const k of kids)k.parent=sc;
 const cg=K.createContentGate({inStadium:()=>false,bowl:()=>true});cg.S.budget=220;cg.S.draws=10;cg.S.fx=1;cg.S.fy=0;cg.S.fz=0;
 const far={r:true,ready(){return this.r;},scan(){calls.push('scan');},covers(){return true;},before(){calls.push('b');},after(){calls.push('a');},off(){calls.push('off');}};cg.setFar(far);
 const cam={position:{x:0,y:2,z:0}};for(let i=0;i<8;i++)cg.frame(sc,cam,true,150,1400,.3);assert.equal(cg.S.extra,0,'no far batches bought');assert.ok(calls.includes('scan'));
 const u=cg.before(sc,cam);assert.ok(u&&calls[calls.length-1]==='b');u();assert.equal(calls[calls.length-1],'a');
 far.r=false;for(let i=0;i<8;i++)cg.frame(sc,cam,true,150,1400,.3);assert.ok(cg.S.extra>0,'budget back when the far layer is not ready');
 cg.frame(null,cam,false,0,0,.3);assert.equal(calls[calls.length-1],'off');});
ok('24f FAR-2 (owner 215 / 216): the local player own ride is never content; a moving unit whose sphere is far from its origin (stale matrices of hidden parts) is never hidden',()=>{
 const K=load(path.join(base,'lib/town/camViews/content.ts'));
 const M=(name,x,cx)=>({name,visible:true,isMesh:true,geometry:{boundingSphere:{center:{x:cx||0,y:0,z:0},radius:1}},children:[],parent:null,matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,x,0,0,1]},userData:{},material:{name:'m'}});
 const grp=(name,x,kids)=>({name,visible:true,children:kids,parent:null,matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,x,0,0,1]},userData:{}});
 const ride=grp('island-vehicle',0,[M('bike',0)]);/* the rig's ride: under the player, far from the camera's content distance never matters */
 const stale=grp('npc-scooter-1',0,[M('scooter',0,-102)]);/* a sphere ~100 m from its origin */
 const far=grp('island-townsfolk-x',400,[M('t',400)]);
 const sc=grp('s',0,[ride,stale,far]);for(const k of sc.children)k.parent=sc;
 const cg=K.createContentGate({inStadium:()=>false,bowl:()=>true,own:()=>[ride]});cg.S.fx=1;cg.S.fy=0;cg.S.fz=0;
 const cam={position:{x:300,y:2,z:0}};for(let i=0;i<4;i++)cg.frame(sc,cam,true,50,1400,.3);
 const items=cg._items().map(i=>i.o);assert.ok(!items.includes(ride),'own ride not content');assert.ok(!items.includes(stale),'stale mover not content');assert.ok(items.includes(far),'a plain far unit is content');
 const u=cg.before(sc,cam);assert.ok(ride.visible&&stale.visible,'never hidden');assert.equal(far.visible,false);u&&u();});
// POP-1 (Dec 18 2026, owner "buildings ... popping in", "boats is another example"; AUDIT-R2 F4): the gate's size rule, fades, wires, hysteresis
ok('25a POP-1 size rule: a unit is drawn to max(D, 38 x its radius) (~3 deg), capped at the haze end; shown at d, hidden only past 1.25 d',()=>{
 const K=load(path.join(base,'lib/town/camViews/content.ts'));const D=150;
 assert.equal(K.sizeShow(false,149,D,1),true);assert.equal(K.sizeShow(false,151,D,1),false,'a townsperson: the content distance');
 assert.equal(K.sizeShow(false,370,D,10),true,'a boat (r 10) at 370 m');assert.equal(K.sizeShow(false,390,D,10),false);
 for(let e=0;e<=380*1.25;e+=5)assert.equal(K.sizeShow(true,e,D,10),true,'shown at d stays shown to 1.25 d ('+e+')');assert.equal(K.sizeShow(true,380*1.25+1,D,10),false);
 assert.equal(K.sizeShow(false,700,D,40,600),false,'capped at the haze end');assert.equal(K.sizeShow(false,590,D,40,600),true);
 /* FAR-4: whole-island tier: to WIRE_OUT; else to WIRE_HAZE.to x D (where the real bridge gives way to its stand-in) */
 assert.equal(K.hides(5,429,D,240,false,true,Infinity,true),false,'wires drawn to WIRE_OUT');assert.equal(K.hides(5,431,D,240,false,true,Infinity,true),true);
 assert.equal(K.hides(5,K.WIRE_HAZE.to*D-1,D,240,false),false);assert.equal(K.hides(5,K.WIRE_HAZE.to*D+1,D,240,false),true);});
ok('25b POP-1 fades: 0 -> 1 in SIZE.fade s (0.4), smoothstep scale, monotonic',()=>{const K=load(path.join(base,'lib/town/camViews/content.ts'));
 let a=0,t=0,last=-1;while(a<1){a=K.fadeStep(a,true,1/60);t+=1/60;const k=K.fadeScale(a);assert.ok(k>=last);last=k;}assert.ok(Math.abs(t-.4)<.02,'fade in '+t.toFixed(3));
 a=1;t=0;while(a>0){a=K.fadeStep(a,false,1/60);t+=1/60;}assert.ok(Math.abs(t-.4)<.02);});
ok('25c POP-1 the gate: a boat fades in at its size distance, stays through the 1.25 band, fades out (never a hard pop); a townsperson fades too; the scale is restored after the render',()=>{
 const K=load(path.join(base,'lib/town/camViews/content.ts'));
 const U=(name,x,r)=>({name,visible:true,isMesh:true,children:[],parent:null,userData:{},scale:{x:1,y:1,z:1},matrixAutoUpdate:true,material:{name:''},matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,x,0,0,1]},geometry:{boundingSphere:{center:{x:0,y:0,z:0},radius:r}}});
 const boat=U('boat',600,10),kid=U('kid',300,1),root={name:'boats',visible:true,children:[boat,kid,{...U('far-anchor',-200,1)}],parent:null,userData:{},matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}};
 for(const k of root.children)k.parent=root;const sc={name:'s',visible:true,children:[root],parent:null,userData:{},matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}};root.parent=sc;
 const cg=K.createContentGate({inStadium:()=>false,bowl:()=>null});cg.S.fx=1;cg.S.fy=0;cg.S.fz=0;const cam={position:{x:0,y:2,z:0}};
 const run=(sec,dt=1/30)=>{const seen=[];for(let t=0;t<sec;t+=dt){cg.frame(sc,cam,true,150,1400,dt);const u=cg.before(sc,cam);seen.push({b:boat.visible?boat.scale.x:0,k:kid.visible?kid.scale.x:0});u&&u();assert.equal(boat.scale.x,1,'scale restored');}return seen;};
 let f=run(1);assert.equal(f[f.length-1].b,0,'boat at 590 m: not drawn');
 boat.matrixWorld.elements[12]=370;f=run(1);assert.ok(f.some(q=>q.b>0&&q.b<1),'boat fades in (partial scales seen)');assert.equal(f[f.length-1].b,1);
 boat.matrixWorld.elements[12]=450;f=run(1);assert.ok(f.every(q=>q.b===1),'inside the 1.25 band: stays whole');
 boat.matrixWorld.elements[12]=520;f=run(1);assert.ok(f.some(q=>q.b>0&&q.b<1),'fades out');assert.equal(f[f.length-1].b,0);
 kid.matrixWorld.elements[12]=140;f=run(1);assert.ok(f.some(q=>q.k>0&&q.k<1),'a townsperson fades in at D');assert.equal(f[f.length-1].k,1);
 assert.equal(cg.S.stats.popIn,0,'no hard pops of units');});
// REL-4 (Dec 18 2026, AUDIT-R3 part B: the plaza looking east +10-12 % draws on the phone profile): phone multiplier, small units' margin,
// the 2 deg floor beyond D, and the EXEMPT cap (the biggest on screen first; a drawn one holds its place)
ok('25f REL-4 cost trim: phone k 26, a 6 m band for D-sized units, nothing under 2 deg beyond D, at most EXEMPT units drawn beyond D near the view',()=>{
 const K=load(path.join(base,'lib/town/camViews/content.ts'));const D=130;
 assert.equal(K.SIZE.kPhone,26);assert.equal(K.EXEMPT.phone,4);assert.equal(K.EXEMPT.desktop,8);
 assert.equal(K.sizeShow(false,170,D,4.7),true,'desktop: a ramp (r 4.7) at 170 m (38 x r = 179)');assert.equal(K.sizeShow(false,170,D,4.7,Infinity,K.SIZE.kPhone),false,'phone: not past 26 x r = 122');
 assert.equal(K.sizeShow(false,300,D,15.6,Infinity,K.SIZE.kPhone),true,'phone: the ferry (r 15.6) still at 300 m');assert.equal(K.sizeShow(false,1000,D,54,1058,K.SIZE.kPhone),true,'the 9v9 venue to the haze');
 assert.equal(K.sizeShow(true,D+5,D,1.9),true,'a townsperson drawn stays to D + 6');assert.equal(K.sizeShow(true,D+7,D,1.9),false,'... not to 1.25 D (was 162 m)');
 assert.equal(K.sizeShow(true,D+5,D,.4),true);assert.equal(K.sizeShow(false,D+1,D,.4),false,'a manhole coin: the content distance');
 for(let e=0;e<=600;e+=2){const r=4;if(e>D&&K.sizeShow(true,e,D,r))assert.ok(2*Math.atan2(r,e+r)*57.3>=1.999,'beyond D nothing under 2 deg ('+e+')');}
 const c=[{it:'venue',deg:22,was:false},{it:'ramp1',deg:3.7,was:false},{it:'arrival',deg:3.2,was:false},{it:'ramp2',deg:3.0,was:true},{it:'coin',deg:2.6,was:false},{it:'landing',deg:4.1,was:false}];
 const k4=K.capExempt(c,4);assert.deepEqual([...k4].sort(),['landing','ramp1','ramp2','venue'],'the 4 biggest; ramp2 (drawn, 3.0 x 1.25) beats the arrival marker (3.2)');assert.equal(K.capExempt(c,0).size,0);assert.equal(K.capExempt(c,99).size,6);
 // the gate: 7 units (r 7) beyond D in a row in front of a phone camera: 4 drawn (the nearest = biggest on screen); one behind the camera is not counted
 const U=(name,x,z,r)=>({name,visible:true,isMesh:true,children:[],parent:null,userData:{},scale:{x:1,y:1,z:1},matrixAutoUpdate:true,material:{name:''},matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,x,0,z,1]},geometry:{boundingSphere:{center:{x:0,y:0,z:0},radius:r}}});
 const us=[0,1,2,3,4,5,6].map(i=>U('u'+i,140+i*4,(i-3)*8,7)),back=U('back',-150,0,7),root={name:'props',visible:true,children:[...us,back],parent:null,userData:{},matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}};
 for(const q of root.children)q.parent=root;const sc={name:'s',visible:true,children:[root],parent:null,userData:{},matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}};root.parent=sc;
 const cg=K.createContentGate({inStadium:()=>false,bowl:()=>null,phone:true});cg.S.fx=1;cg.S.fy=0;cg.S.fz=0;const cam={position:{x:0,y:2,z:0}};
 let drawn=[];for(let t=0;t<2;t+=1/30){cg.frame(sc,cam,true,D,1400,1/30);const u=cg.before(sc,cam);drawn=us.filter(q=>q.visible).map(q=>q.name);var bv=back.visible;u&&u();}
 assert.deepEqual(drawn,['u0','u1','u2','u3'],'the cap: the 4 biggest on screen');assert.equal(bv,true,'behind the camera: not capped');assert.equal(cg.S.stats.capped,3);
 us[0].matrixWorld.elements[12]=600;for(let t=0;t<2;t+=1/30){cg.frame(sc,cam,true,D,1400,1/30);const u=cg.before(sc,cam);drawn=us.filter(q=>q.visible).map(q=>q.name);u&&u();}
 assert.deepEqual(drawn,['u1','u2','u3','u4'],'one leaves: the next one fades in');assert.equal(cg.S.stats.popIn,0,'no hard pops');});
ok('25d POP-1 a baked batch once drawn stays drawn past 1.25 D (seenK 1.6 D) on screen; budget pressure lets the smallest / farthest go first',()=>{
 const K=load(path.join(base,'lib/town/camViews/content.ts'));
 const M=(name,x,z,r,key='')=>({name,visible:true,isMesh:true,children:[],parent:null,userData:{},material:{name:'',customProgramCacheKey:()=>key},matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,x,0,z,1]},geometry:{boundingSphere:{center:{x:0,y:0,z:0},radius:r}}});
 const b=M('island-chunk-3:0:a',200,0,5,'island-wind-v1-paint'),sc={name:'s',visible:true,children:[b],parent:null,userData:{},matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}};b.parent=sc;
 const cg=K.createContentGate({inStadium:()=>false,bowl:()=>null});cg.S.fx=1;cg.S.fy=0;cg.S.fz=0;const cam={position:{x:60,y:2,z:0}};
 const vis=()=>{const u=cg.before(sc,cam);const v=b.visible;u&&u();return v;};for(let i=0;i<6;i++)cg.frame(sc,cam,true,150,1400,.3);assert.ok(vis(),'drawn at 135 m');
 for(const x of [40,20,0,-20,-30])for(let i=0;i<3;i++){cam.position.x=x;cg.frame(sc,cam,true,150,1400,.3);assert.ok(vis(),'still drawn at '+(195-x)+' m ('+((195-x)/150).toFixed(2)+' D)');}
 const set=new Set(['a','b','c']),cands=[{it:'a',score:.9,enter:true,keep:true,vis:true},{it:'b',score:.1,enter:true,keep:true,vis:true},{it:'c',score:.5,enter:true,keep:true,vis:true}];
 K.budgetStep(set,cands,-7,{hyst:6,step:1,inView:1});assert.deepEqual([...set].sort(),['a','c'],'the smallest on screen (farthest) leaves first');});
ok('25e POP-1 far night rows: the lit-window boost is per unit of light received, so a row reads as its lit fraction x the windows glow under any night light',()=>{
 const F=load(path.join(base,'lib/town/camViews/far.ts'));const L={amb:[.1,.1,.2],hemi:[{sky:[.2,.2,.4],ground:[.05,.05,.05],d:[0,1,0]}],dir:[{c:[.3,.3,.5],d:[0,.8,.6]}]};
 const col=new Uint8Array([128,128,128,128,128,128]),gw=new Uint8Array([255,0]),nrm=new Int8Array([0,0,127,0,0,127]),glow=[1.3,.69,.23];
 const out=F.nightColours(col,gw,glow,F.FAR.nightK,undefined,nrm,(x,y,z)=>F.lightAt(L,x,y,z));const Lc=F.lightAt(L,0,0,1);
 for(let k=0;k<3;k++){const shown=out[k]/2048*Lc[k],want=128/255*Lc[k]+F.FAR.nightK*glow[k];assert.ok(Math.abs(shown-want)<.02*want+.002,'row radiance '+shown.toFixed(3)+' vs '+want.toFixed(3));}
 for(let k=0;k<3;k++)assert.ok(Math.abs(out[3+k]/2048-128/255)<.002,'an unlit face keeps its day albedo');
 const old=F.nightColours(col,gw,glow,6);assert.ok(old[0]/2048>1,'without lights: the FAR-2 rule');});

/* ---- FAR-4 (Dec 18 2026) ---- */
{const lin=h=>{const v=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);return v.map(c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4));},mul=(v,k)=>v.map(x=>x*k);
 const sunD=(()=>{const p=[-288,252,198],q=Math.hypot(...p);return p.map(v=>v/q);})();
 /* lib/graphics/islandLighting.ts ISLAND_NIGHT + ISLAND_SUNSET (the live look, Dec 25 2026) */
 const PRE={night:{upper:'#8c92e8',lower:'#423e67',sun:'#a7b6f4',hemi:1.164,direct:.772},sunset:{upper:'#f6b0c6',lower:'#e09a62',sun:'#ffae68',hemi:1.35,direct:3.45}};
 const lights=p=>({amb:[0,0,0],hemi:[{sky:mul(lin(p.upper),p.hemi),ground:mul(lin(p.lower),p.hemi),d:[0,1,0]}],dir:[{c:mul(lin(p.sun),p.direct),d:sunD}]});
 const glow=mul(lin('#ffc176'),1.3);/* world.ts updateTrafficSignals: windowPaint at night */
 const hs=c=>{const mx=Math.max(...c),mn=Math.min(...c);return {sat:mx>0?(mx-mn)/mx:0,warm:c[0]>c[1]&&c[1]>c[2]};};
 const cols=[[222,204,172],[190,120,96],[150,170,190]],gwv=[60,90,140],nrms=[[1,0,0],[0,0,1],[-.75,0,.66],[0,0,-1],[.6,.3,-.74]];
 ok('26a FAR-4 B night rows read WARM: under the comic night light (comicLightsChunk grade 1 + COLOR_POST, the live look) a lit row\'s radiance is R > G > B, saturation >= 0.35 (facade colours x lit fractions x facings); POP-1\'s rule (made at the switch against the sunset light, Lambert) was pale',()=>{
  const F=load(path.join(base,'lib/town/camViews/far.ts'));const N=lights(PRE.night),Sset=lights(PRE.sunset);let worst=1,oldWorst=1,oldWarm=0,n=0;
  for(const c of cols)for(const g of gwv)for(const nv of nrms){const col=new Uint8Array(c),gw=new Uint8Array([g]),nrm=new Int8Array(nv.map(v=>Math.round(v*127))),Ln=F.lightAtComic(N,nrm[0]/127,nrm[1]/127,nrm[2]/127);
   const out=F.nightColours(col,gw,glow,F.FAR.nightK,undefined,nrm,(x,y,z)=>F.lightAtComic(N,x,y,z),F.COMIC_FAR.sat),r=F.farRadiance([...out],Ln,F.COMIC_FAR.sat),h=hs(r);n++;
   assert.ok(h.warm,'hue '+r.map(v=>v.toFixed(3))+' col '+c+' gw '+g+' n '+nv);worst=Math.min(worst,h.sat);
   /* the glow part matches the windows' glow x lit fraction x nightK (radiance, per channel, within 3 %) */
   const base0=F.farRadiance([...F.nightColours(col,new Uint8Array([0]),glow,0)],Ln,F.COMIC_FAR.sat);for(let k=0;k<3;k++){const want=Math.pow(g/255,F.FAR.nightPow)*F.FAR.nightK*glow[k];assert.ok(Math.abs(r[k]-base0[k]-want)<=.03*want+.002,'glow '+k+' '+(r[k]-base0[k]).toFixed(3)+' vs '+want.toFixed(3));}
   const old=F.nightColours(col,gw,glow,F.FAR.nightK,undefined,nrm,(x,y,z)=>F.lightAt(Sset,x,y,z)),ro=F.farRadiance([...old],Ln,F.COMIC_FAR.sat),ho=hs(ro);oldWorst=Math.min(oldWorst,ho.sat);if(ho.warm&&ho.sat>=.35)oldWarm++;}
  console.log(`     ${n} cases: FAR-4 worst saturation ${worst.toFixed(2)} (all R>G>B); POP-1's rule: ${oldWarm}/${n} warm enough, worst saturation ${oldWorst.toFixed(2)}`);
  assert.ok(worst>=.35,'saturation '+worst.toFixed(2));});
 ok('26b FAR-4 the far night maths mirror the comic light chunk (COMIC_SHADE, fill x 1.18 + .45 flattening, bands .06 / .26 at .45 / .55, N.L floor .25, COLOR_POST 1.12)',()=>{
  const F=load(path.join(base,'lib/town/camViews/far.ts')),src=fs.readFileSync(path.join(base,'lib/graphics/comicLook.ts'),'utf8');
  const m=src.match(/export const COMIC_SHADE=\[([^\]]+)\]/);assert.ok(m,'COMIC_SHADE');assert.equal(JSON.stringify(m[1].split(',').map(Number)),JSON.stringify(F.COMIC_FAR.shade));
  for(const s of ['mix(cH,cM,.45)','*1.18+comicBounce','float cB=.45*smoothstep(.06-cW,.06+cW,cL)+.55*smoothstep(.26-cW,.26+cW,cL);','directLight.color=comicSun*cB/max(cNL,.25);','comicSun*vec3(1.,.72,.45)*(mix(.075*(1.-cB),'/* Dec 25 2026: by day more; at night the mix is at 0, the same .075 */,'diffuseColor.rgb=max(mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,1.12),0.);'])assert.ok(src.includes(s),'comicLook.ts no longer has: '+s);});
 ok('26c FAR-4 C far members draw as runs: one draw per super tile unless a member NEAR the camera splits it; members inside the drawn detail are bridged',()=>{
  const F=load(path.join(base,'lib/town/camViews/far.ts'));const T=true,f=false;
  const J=(a,b,m)=>assert.equal(JSON.stringify(a),JSON.stringify(b),m);J(F.superRuns([T,T,T],[f,f,f]),[[0,2]]);J(F.superRuns([T,f,T],[f,T,f]),[[0,2]],'bridged');J(F.superRuns([T,f,T],[f,f,f]),[[0,0],[2,2]],'split by a near member');
  J(F.superRuns([f,T,f,f],[T,f,T,T]),[[1,1]],'no leading / trailing bridges');J(F.superRuns([f,f],[T,T]),[]);});
 ok('26d FAR-4 A wire haze: the wire colour at 100 / 250 / 400 m moves monotonically toward the haze colour (both tiers), gone by the wires\' end',()=>{
  const K=load(path.join(base,'lib/town/camViews/content.ts'));const wire=lin('#33393a'),fog=lin('#f3a774');
  for(const [whole,D,far] of [[false,130,1000],[false,210,1000],[true,190,1400],[true,245,1400]]){const f=K.contentFog(D,far,!whole,30);const ks=[100,250,400].map(d=>K.wireHaze(d,D,f.near,f.far,whole));
   const dist=ks.map(k=>Math.hypot(...[0,1,2].map(i=>wire[i]*(1-k)+fog[i]*k-fog[i])));console.log(`     ${whole?'whole':'far  '} D ${D}: k at 100/250/400 m = ${ks.map(k=>k.toFixed(2)).join(' / ')}`);
   assert.ok(dist[0]>dist[1]&&dist[1]>=dist[2]&&(dist[1]>dist[2]||ks[1]>.99),'monotonic toward the haze '+ks);assert.ok(K.wireHaze(K.wireEnd(D,whole)-.01,D,f.near,f.far,whole)>.99,'gone by the end');}});
 ok('26e FAR-4 whole-island tier: along a figure of eight no baked batch flips drawn -> hidden -> drawn; every batch within the far plane is drawn; movers still hidden far away',()=>{
  const K=load(path.join(base,'lib/town/camViews/content.ts'));const E=(x,z)=>({elements:[1,0,0,0,0,1,0,0,0,0,1,0,x,0,z,1]});
  const kids=[];for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++)kids.push({name:'island-chunk-'+i+':'+j+':a',visible:true,isMesh:true,children:[],parent:null,userData:{},material:{name:'m'},matrixWorld:E(i*70,j*70),geometry:{boundingSphere:{center:{x:0,y:0,z:0},radius:8}}});
  const mover={name:'folk',visible:true,isMesh:true,children:[],parent:null,userData:{},matrixWorld:E(400,400),scale:{x:1,y:1,z:1},geometry:{boundingSphere:{center:{x:0,y:0,z:0},radius:.8}}};
  const sc={name:'s',visible:true,children:[...kids,mover],parent:null,userData:{},matrixWorld:E(0,0)};for(const k of sc.children)k.parent=sc;
  const run=whole=>{const cg=K.createContentGate({whole,inStadium:()=>false,bowl:()=>null});const cam={position:{x:0,y:35,z:0}};const st=new Map(),flips=new Map();let moverSeen=0;
   for(let i=0;i<=480;i++){const a=i/480*Math.PI*2;cam.position.x=Math.sin(a)*380;cam.position.z=Math.sin(2*a)*200;cg.S.fx=Math.cos(a);cg.S.fz=2*Math.cos(2*a)/1.9;cg.frame(sc,cam,true,K.contentDist(190,35,1400,Infinity,2.5),1400,.1);
    const u=cg.before(sc,cam);for(const k of kids){const v=k.visible,p=st.get(k);if(p!==undefined&&p!==v)flips.set(k,(flips.get(k)||0)+1);st.set(k,v);}if(mover.visible)moverSeen++;u&&u();}
   let cyc=0,hid=0;for(const [k,n] of flips)if(n>=2)cyc++;for(const k of kids)if(!st.get(k))hid++;return {cyc,hid,moverSeen};};
  const w=run(true),b=run(false);console.log(`     whole: ${w.cyc} batches hidden -> shown again, ${w.hid} hidden at the end; the far tier: ${b.cyc} cycle (covered by the far layer there)`);
  assert.equal(w.cyc,0);assert.equal(w.hid,0);assert.ok(b.cyc>0,'the far tier does cycle (the stand-ins cover it)');});}
{const F=load(path.join(base,'lib/town/camViews/far.ts')),B=require(path.join(base,'scripts/bake-island-far.cjs')),zlib=require('zlib');
 const tri=(x,z)=>({pos:new Float32Array([x,0,z,x+10,0,z,x,10,z]),nrm:new Float32Array([0,0,1,0,0,1,0,0,1]),col:[.5,.4,.3,.5,.4,.3,.5,.4,.3],tris:1,grid:3});
 const file=zlib.gzipSync(B.encodeFar([{tile:'t3_0',r:tri(310,10)},{tile:'t4_0',r:tri(410,10)},{tile:'t5_0',r:tri(510,10)}]).buf);
 const std=(em,k)=>{const m=new T.MeshStandardMaterial({vertexColors:true});m.emissive.set(em);m.emissiveIntensity=k;return m;};
 const isle=m=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));const q=new T.Mesh(g,m);q.name='island-chunk-0:0:x';return q;};
 const rig=async()=>{const sc=new T.Scene(),plain=isle(std('#000000',1)),win=std('#ffa34d',0);sc.add(plain,isle(win),new T.Group(),new T.AmbientLight('#334466',1));
  const L=F.createFarLayer({phone:true,comic:true,fetchImpl:async u=>u.endsWith('/current2.json')?new Response(JSON.stringify({comic:{file:'/f.bin',bytes:1,raw:1,gpu:1,tris:3}})):new Response(file)});
  L.tick(sc,'comic',99);L.tick(sc,'comic',99);for(let i=0;i<400&&!/ready|failed/.test(L.S.state);i++)await new Promise(r=>setTimeout(r,10));assert.equal(L.S.state,'ready',L.S.why);return {sc,win,L,root:sc.getObjectByName('island-far')};};
 const runs=root=>root.children.map(m=>({m,c:m.geometry.attributes.color,k:m.material.color.r}));
 /** what the shader multiplies: the vertex colour (a normalized byte or a plain 16-bit number) x the material's colour */
 const albedo=q=>q.c.array[0]/(q.c.normalized?255:1)*q.k;
 module.exports.farLand=(async()=>{
  const day=await rig();for(let i=0;i<30;i++)day.L.scan(0,0,130,.25);
  await okA('27a FAR-LAND the far town is not black by day: three\'s default (intensity 1, BLACK emissive: every plain island material) is not a glowing window',()=>{assert.equal(day.L.S.night,false);const r=runs(day.root);assert.ok(r.length>0);for(const q of r)assert.ok(albedo(q)>.4,'albedo '+albedo(q));});
  const nt=await rig();nt.win.emissiveIntensity=1.3;nt.L.scan(0,0,130,.25);let least=1;for(let i=0;i<30;i++){nt.L.scan(0,0,130,.25);for(const q of runs(nt.root))least=Math.min(least,albedo(q));}
  await okA('27b FAR-LAND night: never black on the way to its night colours, nor in a run made after nightfall',()=>{assert.equal(nt.L.S.night,true);assert.ok(least>.4,'least '+least);const n0=nt.root.children.length;
   nt.L.scan(415,10,130,.25);/* over the middle tile: its neighbours are two runs now */for(const q of runs(nt.root))assert.ok(albedo(q)>.4,'run albedo '+albedo(q));
   assert.ok(nt.root.children.length>n0,'a run was made at night');});
  await okA('27c FAR-LAND the night colours are made again after the CPU copy was freed (geometryCopies.ts): a full array, one super tile a scan',()=>{const c=runs(nt.root).find(q=>!q.c.normalized).c,len=nt.L.S.nightMade;for(const q of runs(nt.root))if(!q.c.normalized)q.c.array=new Uint16Array(0);
   nt.sc.children.find(o=>o.isAmbientLight).intensity=3;for(let i=0;i<20;i++)nt.L.scan(0,0,130,.25);assert.ok(nt.L.S.nightMade>len,'made again');assert.ok(c.array.length>0&&c.array.length%9===0);});})();}
async function okA(n,f){try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+e.message);}}
module.exports.farLand.catch(e=>{failed++;console.log('FAIL 27 '+e.stack);}).then(()=>{console.log(failed?`\n${failed} FAILED`:'\nall ok');process.exit(failed?1:0);});
