#!/usr/bin/env node
// mobile-fix1 (MOBILE-FIX-1, Dec 18 2026; owner: "we need to make the mobile controllers smooth and easier to use"; MOBILE-AUDIT faults
// 2, 4, 5, 9-14): the floating stick's neutral point, one press rule for every HUD control + pill, the game route's zoom guard, the queued
// boost, the ride on release, the eased view switch, edge swipes + pinches, distance-only drag turning. Run: node tests/mobile-fix1.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');const base=path.resolve(__dirname,'..');
const ts=require('typescript'),T=require('three');const cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,TextDecoder,URLSearchParams,performance,require:id=>id==='three'?T:id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(id)});return m.exports;}
const rd=f=>fs.readFileSync(path.join(base,f),'utf8');
const F=load(path.join(base,'lib/town/floatingStick.ts')),I=load(path.join(base,'lib/town/camViews/index.ts')),C=load(path.join(base,'lib/town/camViews/core.ts'));
const W=load(path.join(base,'lib/town/walkControl.ts')),P=load(path.join(base,'lib/town/hudPress.ts')),G=load(path.join(base,'lib/arcade/gameGuard.ts')),J=load(path.join(base,'lib/town/jetpackActions.ts'));
const town=rd('components/Town.tsx');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};

ok('M1 A: the floating stick is neutral exactly at the touch-down point, wherever it lands (the audit presses incl. (160,450), the zone edges)',()=>{
 for(const [x,y] of [[110,640],[160,450],[190,600],[30,500],[110,120],[100,800],[12,300],[214,700]]){const o={x,y},v=F.floatStick(o,x,y);assert.deepEqual([v.x,v.y],[0,0]);
  // straight up 60 px: no sideways component at all (the audit: a press at (160,450) pushed up turned the view 67 deg)
  const u=F.floatStick(o,x,y-60);assert.equal(u.x,0,'no sideways push from '+x+','+y);assert.ok(Math.abs(u.y+1)<1e-9,'full forward at 60 px');}
 // the 390 x 844 ring (148 px) at the old clamp: a press at (160,450) used to sit 34 px right of the ring centre = 1.2 x the old travel
 const zone=F.stickZone(390,844,{top:0,right:0,bottom:34,left:0},60,166);assert.ok(Math.abs(zone.right-390*.55)<1e-9,'portrait zone = 55 % (Emotes at 166 no longer narrows it)');
 assert.ok(F.inRect(200,500,zone)&&!F.inRect(230,500,zone));});
ok('M2 A: dead zone 8 px, soft monotonic curve to full tilt at FLOAT.full (REL-7: 50 px); the first step clears walkControl\'s dead zone (walks at the floor)',()=>{
 let prev=0;for(let d=0;d<=80;d+=.5){const v=F.floatStick({x:0,y:0},d,0),m=Math.hypot(v.x,v.y);if(d<=8)assert.equal(m,0);else{assert.ok(m>=prev-1e-12&&m<=1+1e-12);}prev=m;}
 const just=F.floatStick({x:0,y:0},8.5,0),o=W.shapeStick(just.x,just.y,{x:0,z:0});assert.ok(Math.hypot(o.x,o.z)>=W.STICK_WALK_FLOOR-1e-9,'8.5 px walks');
 assert.ok(Math.hypot(...Object.values(F.floatStick({x:0,y:0},29,0)).slice(0,2))<.6,'half way is a soft push (analogue)');});
ok('M3 A: the dragging base: past FLOAT.full (REL-7: 50 px) the origin follows the thumb, so a reversal answers at once',()=>{
 const o={x:100,y:600};for(let x=100;x<=260;x+=10)F.floatStick(o,x,600);assert.equal(o.x,260-F.FLOAT.full,'origin followed to FLOAT.full px behind the thumb (REL-7: 50)');
 const back=F.floatStick(o,250-F.FLOAT.full,600);assert.ok(back.x<0,'10 px back past the origin = already pushing the other way');
 const o2={x:0,y:0};F.floatStick(o2,30,0);assert.deepEqual([o2.x,o2.y],[0,0],'inside the ring the origin never moves');});
ok('M4 A: camViews reads the same stick (its CAM-P0b copy is pinned equal); Town draws the ring where it fits but reads from the touch',()=>{
 assert.deepEqual(JSON.parse(JSON.stringify(I.FLOAT)),JSON.parse(JSON.stringify(F.FLOAT)));
 for(let i=0;i<300;i++){const ox=Math.random()*400,oy=Math.random()*800,x=ox+(Math.random()-.5)*200,y=oy+(Math.random()-.5)*200,a={x:ox,y:oy},b={x:ox,y:oy};assert.deepEqual(JSON.stringify(I.floatStick(a,x,y)),JSON.stringify(F.floatStick(b,x,y)));assert.deepEqual([a.x,a.y],[b.x,b.y]);}
 assert.ok(/a=clampAnchor\(e\.clientX,e\.clientY,\{left:insets\.left,top:zone\.top,right:zone\.right,bottom:innerHeight-insets\.bottom\},r\)/.test(town),'the clamp is the drawing only');
 assert.ok(/floatO\.current=\{x:e\.clientX,y:e\.clientY\};el\.dataset\.ox=String\(e\.clientX\);el\.dataset\.oy=String\(e\.clientY\);/.test(town),'the origin = the touch');
 assert.ok(/const f=floatStick\(o,e\.clientX,e\.clientY\)/.test(town)&&/ds\.anchored&&ds\.ox\?floatStick\(/.test(rd('lib/town/camViews/index.ts')));});
ok('M5 E: a second finger on the view = a pinch: the turn stops, both are ignored until the first lifts; Town\'s pinch flag blocks it too',()=>{
 let yaw=0,pinch=false;const g=I.createViewGesture({orbit:(dx,live)=>{if(live)yaw+=dx;},W:()=>390,zone:()=>false,near:()=>-1,fire:()=>{},hold:()=>pinch});
 g.start(1,250,400,0,true);g.start(2,320,380,20,true);for(let s=1;s<=10;s++){g.move(1,250-s*8,400,20+s*16);g.move(2,320+s*8,380,20+s*16);}assert.equal(yaw,0,'pinch on the view: no turn');
 assert.equal(g.end(2,400,380,200),'none');for(let s=1;s<=5;s++)g.move(1,170-s*8,400,200+s*16);assert.equal(yaw,0,'still none after the second lifts');g.end(1,130,400,300);
 g.start(3,250,400,400,true);for(let s=1;s<=5;s++)g.move(3,250-s*10,400,400+s*16);assert.ok(yaw<0,'the next single drag turns again');g.end(3,200,400,500);
 yaw=0;g.start(4,250,400,600,true);pinch=true;for(let s=1;s<=5;s++)g.move(4,250-s*10,400,600+s*16);assert.equal(yaw,0,'Town flagged a pinch (stick + finger): no turn');g.end(4,200,400,700);pinch=false;
 // the stick finger landing while the right thumb drags (adopted -> cancel) does NOT stop the drag
 yaw=0;g.start(5,300,400,800,true);g.move(5,280,400,816);g.start(6,80,640,820,true);g.cancel(6);const y1=yaw;g.move(5,250,400,840);assert.ok(yaw<y1,'the stick landing mid-drag keeps the drag');g.end(5,250,400,900);
 assert.ok(/fingers\.size===2&&lastT-t0<150&&e\.target instanceof HTMLCanvasElement&&\(joystickPointer\.current===null\|\|stickRaw\.current===0\)\)\{el\.dataset\.pinch='true';if\(joystickPointer\.current!==null\)releaseStick\(\);return;\}/.test(town),'Town: a pinch lets the stick go');});
ok('M6 E: a touch within 12 px of a side edge never turns the view (iOS back swipe; the audit: 56 deg from x 1)',()=>{
 for(const x0 of [1,6,11,379,384,389]){let yaw=0;const g=I.createViewGesture({orbit:(dx,live)=>{if(live)yaw+=dx;},W:()=>390,zone:()=>false,near:()=>-1,fire:()=>{}});g.start(1,x0,400,0,true);for(let s=1;s<=10;s++)g.move(1,x0+(x0<100?1:-1)*s*15,400,s*16);g.end(1,x0+150,400,200);assert.equal(yaw,0,'edge '+x0);}
 let yaw=0;const g=I.createViewGesture({orbit:(dx,live)=>{if(live)yaw+=dx;},W:()=>390,zone:()=>false,near:()=>-1,fire:()=>{}});g.start(1,13,400,0,true);for(let s=1;s<=5;s++)g.move(1,13+s*15,400,s*16);assert.ok(yaw>0,'13 px in still drags');});
ok('M7 F: the turn depends on distance only: a flick (2 events) = a slow drag (50 events) = 180 deg per screen width, in every view',()=>{
 const turn=steps=>{let yaw=0;const g=I.createViewGesture({orbit:(dx,live)=>{if(live)yaw+=dx;},W:()=>390,zone:()=>false,near:()=>-1,fire:()=>{}});g.start(1,300,400,0,true);for(let s=1;s<=steps;s++)g.move(1,300-100*s/steps,400,s*(steps<5?50:20));g.end(1,200,400,2000);return -yaw*180/Math.PI;};
 const want=100*180/390;for(const n of [1,2,3,8,50])assert.ok(Math.abs(turn(n)-want)<1e-9,n+' events: '+turn(n).toFixed(2)+' vs '+want.toFixed(2));
 const src=rd('lib/town/camViews/core.ts');assert.ok(/orbitBy\(rad:number,held:boolean\)\{orbitHeld=held;if\(!rad\)return;[^]*?if\(target==='behind'\|\|target==='eye'\)\{h=angWrap\(h-rad\);[^]*?if\(target==='side'\)\{sideH=angWrap\(sideH-rad\);[^]*?orbit=angWrap\(orbit-rad\);\}/.test(src),'every view takes the same radians per px, applied on the event (no coast)');});
ok('M8 B: the press rule: release inside (< 16 px) fires once; a drag off, a control that acted on down, or a cancel fire nothing; the native copy is swallowed',()=>{
 const r=P.createPressRule();r.down(2,300,40);r.move(2,305,44);assert.equal(r.up(2,306,45,1000),true,'second finger tap fires');assert.equal(r.click(306,45,1010),true,'its native click (if any) is swallowed');assert.equal(r.click(306,45,1020),false,'only once');
 r.down(3,300,40);r.move(3,330,40);assert.equal(r.up(3,300,40,2000),false,'moved 30 px away and back: a drag, no fire');assert.equal(r.click(300,40,2005),true,'and the browser click of a drag-off is swallowed (release-inside)');
 r.down(4,300,40);assert.equal(r.up(4,300,40,3000,true),false,'acted on pointerdown: left alone');
 r.down(5,300,40);r.cancel(5);assert.equal(r.up(5,300,40,4000),false,'cancelled');
 r.down(6,300,40);r.up(6,300,40,5000);r.fresh();assert.equal(r.click(300,40,5010),false,'a new press owns the next click');
 r.down(7,300,40);r.up(7,300,40,6000);assert.equal(r.click(100,600,6010),false,'a click elsewhere is not ours');assert.equal(r.click(300,40,6800),false,'nor one after 700 ms');});
ok('M9 B: the rule covers the click-only HUD (top row, Camera, pocket, pills, the ride button) and never the pointerdown controls; Town installs it',()=>{
 for(const s of ['nav[data-hud-triggers]','.town-top-actions','[data-job-wallet]','.store-enter-prompt','.npc-talk-prompt','.travel-mode'])assert.ok(P.PRESS_SCOPE.split(',').includes(s),s);
 for(const s of ['.touch-actions','.minimap-toggle','.joystick','[data-job-hold]','[data-job-skip]'])assert.ok(P.PRESS_SKIP.split(',').includes(s),s);
 assert.ok(/useEffect\(\(\)=>\{const a=installHudPress\(\),b=installGameGuard\(\);return\(\)=>\{a\(\);b\(\);\};\},\[\]\);/.test(town));
 const hp=rd('lib/town/hudPress.ts');assert.ok(/Number\(el\.dataset\.touchActionUntil \?\? 0\) > now/.test(hp),'controls stamped on pointerdown are skipped');assert.ok(/e\.pointerType === 'mouse'\) return/.test(hp),'mouse keeps the native click');});
ok('M10 D: the ride changes on release inside (no pointerdown action); a boost tap in the dash is queued and fires when it ends',()=>{
 assert.ok(!/className="travel-mode" data-drop-in[^>]*onPointerDown/.test(town),'the ride button has no pointerdown action');
 assert.ok(/onClick=\{e=>travelControlClick\(e,\(\)=>\{guardedCycleRide\(\);if\(e\.detail===0\)\{tapHaptic\(\);/.test(town));
 let q=false;const seq=[['idle',true],['dash',false],['dash',true],['dash',false],['idle',false],['dash',false],['idle',false]],fired=[];for(const [ph,k] of seq){const b=J.boostPress(ph,q,k);q=b.queued;fired.push(b.fire);}
 assert.deepEqual(fired,[true,false,false,false,true,false,false],'first tap fires, the tap in the dash fires once when it ends');
 q=false;for(const [ph,k] of [['dash',true],['parachute',false],['idle',false]]){const b=J.boostPress(ph,q,k);q=b.queued;assert.equal(b.fire,false);}
 assert.ok(/const bp=boostPress\(jetActions\.state\.phase,boostQ\.on,input\.current\.kick\);boostQ\.on=bp\.queued;/.test(town));});
ok('M11 D: Behind you -> Close / Original / Eye by the button: eases in 0.35 s from the drawn pose, the player on screen every frame, no cut',()=>{
 for(const to of ['close','classic','eye']){const cam=new T.PerspectiveCamera(40,390/844,1,500),d=C.createDirector(()=>undefined);let first=true;const tgt=new T.Vector3(),p={x:10,y:0,z:-5};
  const fr=()=>{d.pre(cam);tgt.set(p.x+18,p.y+23,p.z+30);if(first){cam.position.copy(tgt);first=false;}else cam.position.lerp(tgt,1-Math.exp(-4/30));cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);
   d.post(cam,{dt:1/30,px:p.x,py:p.y,pz:p.z,face:.7,vx:0,vz:0,bits:0,reduced:false,phone:true,lowFar:160});d.end(cam);cam.updateMatrixWorld();return cam;};
  d.setView('behind',true);for(let i=0;i<60;i++)fr();let prev=null,worst=0,off=0,n=0,tot=0;d.setView(to);
  for(let i=0;i<30;i++){const c=fr(),dir=new T.Vector3();c.getWorldDirection(dir);const y=Math.atan2(dir.x,dir.z);if(prev!==null){const st=dir.angleTo(prev);worst=Math.max(worst,st);tot+=st;}prev=dir.clone();
   const v=new T.Vector3(p.x,p.y+1,p.z).project(c);if(to!=='eye'&&(Math.abs(v.x)>1||Math.abs(v.y)>1||v.z>1))off++;if(d.blend<1)n++;if(process.env.DBG)console.log(to,i,(y*180/Math.PI).toFixed(1),d.blend.toFixed(2),v.x.toFixed(2),v.y.toFixed(2),c.position.toArray().map(q=>q.toFixed(1)).join(','));}
  assert.equal(off,0,to+': player off screen '+off+' frames');assert.ok(worst<=Math.max(.02,tot/n*3)/* smootherstep peaks at 1.875 x the mean; the swing over the head adds the rest */,to+': no cut: worst frame turn '+(worst*180/Math.PI).toFixed(1)+' deg of '+(tot*180/Math.PI).toFixed(1)+' over '+n+' frames');assert.ok(n>=8&&n<=13,to+': blend frames '+n+' (0.35 s at 30 fps)');}
 assert.equal(C.VIEW_EASE_S,.35);});
ok('M12 C: the game guard on /play only: refcounted with the arcade room; the reading pages keep zoom',()=>{
 const attrs=new Set(),ls=[];const doc={documentElement:{setAttribute:a=>attrs.add(a),removeAttribute:a=>attrs.delete(a)},addEventListener:(t)=>ls.push(t),removeEventListener:()=>{}};
 const a=G.installGameGuard(doc),b=G.installGameGuard(doc);b();assert.ok(attrs.has('data-game-guard'),'the arcade room leaving keeps the island guard');a();assert.ok(!attrs.has('data-game-guard'));
 assert.ok(ls.includes('gesturestart')&&ls.includes('touchmove')&&ls.includes('contextmenu')&&ls.includes('selectstart'));
 const css=rd('app/globals.css');assert.ok(css.includes('html[data-game-guard],html[data-game-guard] body{touch-action:pan-x pan-y;overscroll-behavior:none}')&&css.includes('-webkit-touch-callout:none'));
 assert.ok(/maximumScale:1/.test(rd('app/play/layout.tsx')),'/play caps the zoom');assert.ok(!/maximumScale|userScalable/.test(rd('app/layout.tsx')),'the root (reading pages) does not');});
ok('M13 G: a ground-ride trick (the wheelie lifts the root 0.4 m) never moves the view: the low views follow the floor; Eye level, on foot and flight untouched',()=>{
 const src=rd('lib/town/camViews/index.ts');assert.equal(I.TRICK_LIFT,1);assert.deepEqual([...I.TRICK_RIDES].sort(),['bike','moped','scooter']);
 assert.ok(/fr\.alt=P\.y-floorY;[^]*?fr\.bits=[^;]*;if\(TRICK_RIDES\.has\(F\.rideRef\?\.current\?\?''\)&&d\.view!=='eye'\)\{const al=fr\.alt\?\?0;if\(al>0\)fr\.py=floorY\+Math\.max\(0,al-TRICK_LIFT\);\}/.test(src));
 const py=al=>4.2+Math.max(0,al-I.TRICK_LIFT);assert.equal(py(.4),4.2);assert.equal(py(1),4.2);assert.ok(Math.abs(py(1.5)-4.7)<1e-9,'a long fall still lifts, continuously');});
ok('M14 H: the Welcome cards teach the stick + drag-to-look as football',()=>{const o=rd('components/IslandOnboarding.tsx');assert.ok(o.includes('Walk with the stick, ride or open the map. Look up before you receive: drag to look around.'));});
console.log(failed?failed+' FAILED':'mobile-fix1: all passed');process.exit(failed?1:0);
