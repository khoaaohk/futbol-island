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
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,require:id=>id==='three'?T:id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(id)});return m.exports;}
const C=load(path.join(base,'lib/town/camViews/core.ts'));
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
/** A Town-like rig: follow ease (rate 4) toward player + (18,23,30), then the hook. */
function rig(ctx,aspect=390/844){
 const cam=new T.PerspectiveCamera(40,aspect,1,500),d=C.createDirector(()=>ctx);let first=true;const tgt=new T.Vector3();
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
ok('1 registry: Behind 6.5 m back, 3 m up, looks ahead of the walker; low far (XS class 160 / iPhone 12+ and desktop 220: CAM-SPIKE §A)',()=>{const h=.7,p=C.viewPose('behind',env(),h,C.newPose());
 assert.ok(Math.abs(Math.hypot(p.x-10,p.z+5)-6.5)<1e-9&&Math.abs(p.y-3)<1e-9);assert.ok(((p.lx-p.x)*Math.sin(h)+(p.lz-p.z)*Math.cos(h))>6);assert.equal(p.far,160);assert.equal(C.viewPose('behind',env({phone:false,aspect:1.78,lowFar:220}),h,C.newPose()).far,220);assert.equal(JSON.stringify(C.LOW_FAR),JSON.stringify({desktop:220,phone:220,xs:160}));
 assert.ok(p.fov>C.BEHIND.fov&&p.fov<=C.BEHIND.fovPortrait);});
ok('1 registry: Side 8 m out on the heading line, looks at the walker',()=>{const p=C.viewPose('side',env(),1.2,C.newPose());assert.ok(Math.abs(Math.hypot(p.x-10,p.z+5)-8)<1e-9);assert.ok(Math.abs(p.lx-10)<1e-9&&Math.abs(p.lz+5)<1e-9);});

ok('2 Classic identity: 200 random poses, no write (pose + lens bit-equal to a camera without the hook)',()=>{
 const a=rig(undefined),b={cam:new T.PerspectiveCamera(40,390/844,1,500)};let first=true;const tg=new T.Vector3();
 for(let i=0;i<200;i++){const dt=[1/60,1/30,.05,.017][i%4],p={x:rnd()*600-300,y:rnd()*20,z:rnd()*500-250,face:rnd()*6,vx:rnd()*8-4,vz:rnd()*8-4};
  a.frame(dt,p);tg.set(p.x+18,p.y+23,p.z+30);if(first){b.cam.position.copy(tg);first=false;}else b.cam.position.lerp(tg,1-Math.exp(-dt*4));b.cam.lookAt(b.cam.position.x-16,b.cam.position.y-23,b.cam.position.z-33);
  assert.deepEqual(a.cam.position.toArray(),b.cam.position.toArray());assert.deepEqual(a.cam.quaternion.toArray(),b.cam.quaternion.toArray());assert.equal(a.cam.fov,40);assert.equal(a.cam.far,500);assert.equal(a.d.writing,false);}});
ok('2 Classic identity: stick axes = AX0; mapping equals Town\'s literal constants for 200 sticks',()=>{const d=C.createDirector();
 for(let i=0;i<200;i++){const sx=rnd()*2-1,sy=rnd()*2-1,A=d.axes(sx,sy);assert.equal(A,C.AX0);
  assert.equal(sx*A.c+sy*A.s,sx*.857+sy*.515);assert.equal(-sx*A.s+sy*A.c,-sx*.515+sy*.857);}
 // the Town sites read the same names
 const src=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8');assert.ok(/const CX:\{c:number;s:number;f:\(c:T\.PerspectiveCamera,p:number\)=>void\}=\{c:\.857,s:\.515,f:\(\)=>\{\}\};/.test(src));assert.equal((src.match(/\*\.857|\*\.515/g)||[]).length,0,'no hard-coded heading left');
 assert.equal((src.match(/\*CX\.c\+\w+\*CX\.s/g)||[]).length,5,'5 heading sites (stick x3, ride drive, walk intent)');assert.equal((src.match(/CX\.f\(camera,/g)||[]).length,3,'3 hook calls');});

function walk(a,secs,v,o={},dtOf=()=>1/60){let t=0,x=0,z=0,i=0;const out=[];while(t<secs){const dt=dtOf(i++);t+=dt;x+=v.x*dt;z+=v.z*dt;out.push({t,cam:a.frame(dt,{x,y:0,z,face:Math.atan2(v.x,v.z),vx:v.x,vz:v.z},o(t)).position.clone(),fov:a.cam.fov,far:a.cam.far});}return out;}
ok('3 claims: hard claim -> camera + lens back at once; soft -> eased; return after release',()=>{const a=rig(undefined);walk(a,.5,{x:0,z:-3},()=>({}));a.d.setView('behind');walk(a,1.5,{x:0,z:-3},()=>({}));
 assert.equal(a.d.writing,true);assert.ok(a.cam.fov>50&&a.cam.far===160);
 a.d.claim('shop');const r=walk(a,1/60,{x:0,z:-3},()=>({}));assert.equal(a.d.writing,false);assert.equal(a.cam.fov,40);assert.equal(a.cam.far,500);
 walk(a,1,{x:0,z:-3},()=>({}));assert.equal(a.d.writing,false);a.d.release('shop');walk(a,.2,{x:0,z:-3},()=>({}));assert.equal(a.d.writing,false,'holds a moment');
 walk(a,1.2,{x:0,z:-3},()=>({}));assert.equal(a.d.writing,true);assert.equal(a.d.view,'behind');assert.ok(a.cam.far===160);
 // soft claim bit (flying = bit 0): eases, then hands back
 walk(a,.1,{x:0,z:-3},()=>({bits:1}));assert.equal(a.d.writing,true,'still easing');walk(a,1,{x:0,z:-3},()=>({bits:1}));assert.equal(a.d.writing,false);assert.equal(a.cam.fov,40);assert.equal(a.cam.far,500);
 walk(a,1.5,{x:0,z:-3},()=>({}));assert.equal(a.d.writing,true);});
ok('3 claims: a foreign lens is never touched (a seat sets fov 72 / far 260 and keeps it; restored by its owner)',()=>{const a=rig(undefined);a.d.setView('side');walk(a,1.2,{x:3,z:0},()=>({}));
 const seat=cam=>{cam.fov=72;cam.far=260;cam.updateProjectionMatrix();};walk(a,1,{x:0,z:0},()=>({override:seat}));assert.equal(a.cam.fov,72);assert.equal(a.cam.far,260);assert.ok(a.d.owners().includes('override'));
 // the seat restores ITS base (what it saw: the view's lens) and stops: the director hands its own base back, once
 a.cam.fov=a.d.debug().fov;a.cam.far=a.d.debug().far;a.cam.updateProjectionMatrix();walk(a,.1,{x:0,z:0},()=>({}));walk(a,2,{x:0,z:0},()=>({}));assert.equal(a.d.writing,true);});
ok('3 claims: an unknown writer (detected) owns the camera; Town\'s follow pose is never dragged by the view (M2)',()=>{const a=rig(undefined),b=rig(undefined);a.d.setView('behind');
 const zoom=cam=>{cam.position.y-=2;return c=>{c.position.y+=2;};};let t=0;for(let i=0;i<180;i++){const p={x:i*.05,y:0,z:0,face:1.57,vx:3,vz:0};const o=i>60&&i<120?{override:zoom}:{};a.frame(1/60,p,o);b.frame(1/60,p,o);if(i===61)assert.equal(a.d.owners().includes('override'),true);}
 // with the hook pre() Town's own follow pose matches a camera that never had a view (b's director stays Classic)
 a.d.pre(a.cam);b.d.pre(b.cam);assert.ok(a.cam.position.distanceTo(b.cam.position)<1e-9);});
ok('3 hold rule: a held stick keeps its meaning while the view turns; let go = the camera\'s axes',()=>{const a=rig(undefined);a.d.setView('behind');walk(a,1.2,{x:0,z:-3},()=>({}));
 const A1=a.d.axes(1,0);walk(a,1.5,{x:3,z:0},()=>({}));assert.equal(a.d.axes(1,0),A1,'held');const A2=a.d.axes(0,0);assert.notEqual(A2.c,C.AX0.c);a.d.setView('classic');walk(a,1.5,{x:0,z:0},()=>({}));assert.equal(a.d.axes(0,0),C.AX0);});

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
 assert.equal(J(I.XS_SIZES),J(load(path.join(base,'lib/graphics/pxClass.ts')).XS_CLASS_SIZES));
 assert.ok(!/^import(?!.*from '\.\/core')/m.test(fs.readFileSync(path.join(base,'lib/town/camViews/index.ts'),'utf8')),'index.ts imports only ./core');});
console.log(failed?`\n${failed} FAILED`:'\nall ok');process.exit(failed?1:0);
