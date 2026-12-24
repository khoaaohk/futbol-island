#!/usr/bin/env node
// camviews-nodrag (BOOST-1, Dec 18 2026; owner: "the boost btn on behind view doesn't work properly on mobile, it changes the camera
// angle slightly then works"): presses that start round the HUD controls never turn the view; near-miss taps go to the one button in
// reach; drags elsewhere (and the second finger while the stick is held) still turn it; a boost keeps Behind you's pitch.
// Run: node tests/camviews-nodrag.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');const base=path.resolve(__dirname,'..');
const ts=require('typescript'),T=require('three');const cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,TextDecoder,URLSearchParams,require:id=>id==='three'?T:id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(id)});return m.exports;}
const I=load(path.join(base,'lib/town/camViews/index.ts')),C=load(path.join(base,'lib/town/camViews/core.ts'));
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};

// the real phone layout (app/globals.css): action size / gap of the flight 2x2 grid, the right inset, the control bottom
const css=fs.readFileSync(path.join(base,'app/globals.css'),'utf8');
const num=(re,what)=>{const m=css.match(re);assert.ok(m,'globals.css: '+what);return +m[1];};
const SIZE=num(/\(pointer:coarse\)\{\s*\.travel-actions\{--action-size:(\d+)px;--action-gap:\d+px;right:calc\(\d+px/,'phone action size');
const RIGHT=num(/\.travel-actions\{--action-size:\d+px;--action-gap:\d+px;right:calc\((\d+)px \+ env\(safe-area-inset-right/,'phone right');
const BOT=num(/\.town-app\{--control-bottom:calc\((\d+)px \+ env\(safe-area-inset-bottom/,'control bottom');
const GAP=num(/\.travel-actions:has\(\.touch-juggle:not\(\[hidden\]\)\)\{gap:(\d+)px;\}/,'flight grid gap');
assert.equal(SIZE,58);assert.equal(RIGHT,18);assert.equal(BOT,28);
function layout(W,H,inset){const b=H-BOT-inset,r=W-RIGHT,R=(l,t)=>({l,t,r:l+SIZE,b:t+SIZE});
 const boost=R(r-SIZE,b-SIZE),up=R(r-2*SIZE-GAP,b-SIZE),mode=R(r-2*SIZE-GAP,b-2*SIZE-GAP),map=R(r-SIZE,b-2*SIZE-GAP);
 const ctl=[boost,up,mode,map,/* top row */{l:18,t:14,r:64,b:60},{l:W-64,t:14,r:W-18,b:60},{l:W/2-60,t:16,r:W/2+60,b:52},/* minus + minimap bottom-left */{l:18,t:H-inset-200,r:64,b:H-inset-154}];
 const box=a=>({l:Math.min(...a.map(c=>c.l)),t:Math.min(...a.map(c=>c.t)),r:Math.max(...a.map(c=>c.r)),b:Math.max(...a.map(c=>c.b))});
 return {boost,ctl,zones:I.noDragZones(ctl,[box([boost,up,mode,map]),box(ctl.slice(4,7))],W,H)};}
function rig(L,W){let yaw=0,fired=[];const g=I.createViewGesture({orbit:(dx,live)=>{if(live)yaw+=dx;},W:()=>W,zone:(x,y)=>I.inZones(x,y,L.zones),near:(x,y)=>I.nearMiss(x,y,L.ctl),fire:i=>fired.push(i)});
 return {g,get yaw(){return yaw;},fired};}
const inside=(x,y,c)=>x>=c.l&&x<=c.r&&y>=c.t&&y<=c.b;
const SCREENS=[[390,844,34],[440,956,34]];
function samples(c,H){const cx=(c.l+c.r)/2,cy=(c.t+c.b)/2,pts=[[cx,cy],[c.l+6,c.t+6],[c.r-6,c.b-6]];
 for(const d of [5,10,18,28,40]){pts.push([c.r+d,cy],[c.l-d,cy],[cx,c.t-d],[cx,Math.min(H-1,c.b+d)]);}
 for(const y of [c.b+4,c.b+20,c.b+40,H-3])pts.push([c.r+9,Math.min(H-1,y)]);/* the strip under / right of it to the corner */
 pts.push([c.l-4,c.b+30],[c.r+30,c.t-10],[c.l+2,c.b+12]);return pts;}

ok('N1 30 presses round the boost button (on it, 5-40 px off each side, the strip under it) x rolls 0-30 px: 0 view rotation, both phones',()=>{
 for(const [W,H,inset] of SCREENS){const L=layout(W,H,inset),pts=samples(L.boost,H);assert.ok(pts.length>=30,'30 sample points: '+pts.length);
  for(const [x,y] of pts)for(const roll of [0,6,10,14,20,30])for(const [ux,uy] of [[1,0],[-1,0],[0,-1],[.7,.7]]){
   const r=rig(L,W);let t=1000;const id=7;const onBtn=L.ctl.some(c=>inside(x,y,c));
   if(onBtn){r.g.press(id,t);/* the button gets it: the view never sees a canvas press */}else r.g.start(id,x,y,t,true);
   for(let s=1;s<=6;s++){t+=16;r.g.move(id,x+ux*roll*s/6,y+uy*roll*s/6,t);}r.g.end(id,x+ux*roll,y+uy*roll,t+16);
   assert.equal(r.yaw,0,`${W}x${H} press (${x.toFixed(0)},${y.toFixed(0)}) roll ${roll}: view turned ${r.yaw}`);}}});

ok('N2 near-miss taps (< 250 ms, < 16 px) within 24 px of the boost button only: forwarded ONCE to it; the gap between two buttons: nothing',()=>{
 for(const [W,H,inset] of SCREENS){const L=layout(W,H,inset),bi=L.ctl.indexOf(L.boost),c=L.boost,cx=(c.l+c.r)/2,cy=(c.t+c.b)/2;
  for(const [x,y] of [[c.r+5,cy],[c.r+16,cy],[cx,c.b+8],[cx,c.b+22],[c.r+12,c.b+12]]){const r=rig(L,W);r.g.start(3,x,y,0,true);r.g.move(3,x+4,y-3,60);
   assert.equal(r.g.end(3,x+4,y-3,120),'near');assert.equal(JSON.stringify(r.fired),JSON.stringify([bi]),'forwarded once to the boost');assert.equal(r.yaw,0);}
  {const r=rig(L,W),x=c.l-GAP/2,y=cy;r.g.start(4,x,y,0,true);assert.equal(r.g.end(4,x,y,80),'zone');assert.equal(r.fired.length,0,'ambiguous: nothing');}
  {const r=rig(L,W),x=c.r+12,y=cy;r.g.start(5,x,y,0,true);assert.equal(r.g.end(5,x,y,400),'zone');assert.equal(r.fired.length,0,'a slow press is not a tap');}
  {const r=rig(L,W),x=c.r+12,y=cy;r.g.start(6,x,y,0,true);r.g.move(6,x,y-20,60);assert.equal(r.g.end(6,x,y-20,90),'zone');assert.equal(r.fired.length,0,'moved 20 px: not a tap');}
  {const r=rig(L,W),x=c.r+12,y=cy;r.g.start(8,x,y,0,false);assert.equal(r.g.end(8,x,y,60),'zone');assert.equal(r.fired.length,0,'mouse: never forwarded');}}});

ok('N3 a drag mid-screen right still turns the view (touch past 14 px; a mouse past 8 px); a 12 px thumb roll there does not',()=>{
 for(const [W,H,inset] of SCREENS){const L=layout(W,H,inset);
  {const r=rig(L,W);r.g.start(1,W*.75,H*.45,0,true);for(let s=1;s<=10;s++)r.g.move(1,W*.75+s*8,H*.45,s*16);assert.equal(r.g.end(1,W*.75+80,H*.45,200),'drag');assert.ok(r.yaw>.3,'turned '+r.yaw);}
  {const r=rig(L,W);r.g.start(1,W*.75,H*.45,0,true);r.g.move(1,W*.75+12,H*.45,40);assert.equal(r.yaw,0,'12 px roll = a tap');assert.equal(r.g.end(1,W*.75+12,H*.45,80),'tap');}
  {const r=rig(L,W);r.g.start(1,W*.6,H*.4,0,false);r.g.move(1,W*.6+10,H*.4,30);r.g.move(1,W*.6+30,H*.4,60);assert.ok(r.yaw>0,'mouse drags past 8 px');r.g.end(1,W*.6+30,H*.4,90);}}});

ok('N4 CAM-FIX-6 F kept: the stick held (finger 1), a second finger dragging open canvas turns the view; one drag at a time',()=>{
 const [W,H,inset]=SCREENS[0],L=layout(W,H,inset),r=rig(L,W);/* the stick finger never reaches start() (index.ts: stick.id / adopt -> cancel) */
 r.g.start(1,70,H-150,0,true);r.g.cancel(1);/* adopted as the stick */
 r.g.start(2,W*.7,H*.4,10,true);/* MOBILE-FIX-1 E: a THIRD finger on the view = a pinch (tests/mobile-fix1.cjs M5), so N4 keeps two */for(let s=1;s<=8;s++)r.g.move(2,W*.7-s*6,H*.4,10+s*16);
 assert.ok(r.yaw<-.2,'second finger turned the view: '+r.yaw);assert.equal(r.g.end(2,W*.7-48,H*.4,200),'drag');assert.equal(r.g.end(9,W*.3,H*.3,210),'none');});

ok('N5 a drag that starts within 0.15 s of a button press by the same pointer is ignored (another pointer, or later, still drags)',()=>{
 const [W,H,inset]=SCREENS[0],L=layout(W,H,inset);
 {const r=rig(L,W);r.g.press(4,0);r.g.start(4,W*.6,H*.4,40,true);for(let s=1;s<=5;s++)r.g.move(4,W*.6+s*10,H*.4,40+s*20);assert.equal(r.yaw,0);r.g.end(4,W*.6+50,H*.4,160);}
 {const r=rig(L,W);r.g.press(4,0);r.g.start(5,W*.6,H*.4,40,true);for(let s=1;s<=5;s++)r.g.move(5,W*.6+s*10,H*.4,40+s*20);assert.ok(r.yaw>0);}
 {const r=rig(L,W);r.g.press(4,0);r.g.start(4,W*.6,H*.4,300,true);for(let s=1;s<=5;s++)r.g.move(4,W*.6+s*10,H*.4,300+s*20);assert.ok(r.yaw>0);}});

ok('N6 zone geometry: the strips to the near screen edges (right + bottom, the inset included) are covered; a mid-screen pill gets the margin only',()=>{
 const [W,H,inset]=SCREENS[0],L=layout(W,H,inset);for(const [x,y] of [[W-1,H-1],[W-2,L.boost.t],[L.boost.l,H-2]])assert.ok(I.inZones(x,y,L.zones),x+','+y);
 assert.ok(!I.inZones(W*.5,H*.45,L.zones),'mid-screen is open');
 const pill={l:150,t:400,r:240,b:444},z=I.noDragZones([pill],[],W,H)[0];assert.deepEqual([z.l,z.t,z.r,z.b],[122,372,268,472]);});

ok('N7 the boost keeps Behind you\'s pitch: speed 0 -> 40 m/s in flight changes the pose pitch by < 0.3 deg (portrait + landscape); the arm still grows',()=>{
 const pitch=o=>Math.atan2(o.ly-o.y,Math.hypot(o.lx-o.x,o.lz-o.z))*180/Math.PI;
 for(const aspect of [390/844,1440/900])for(const lift of [0,.5]){const e={px:0,py:20,pz:0,fx:0,fy:0,fz:0,aspect,phone:aspect<1,fov0:50,far0:500,fly:1,lift};
  const a=C.viewPose('behind',{...e,spd:0},0,{}),b=C.viewPose('behind',{...e,spd:40},0,{}),c=C.viewPose('behind',{...e,spd:12},0,{});
  assert.ok(Math.abs(pitch(a)-pitch(b))<.3&&Math.abs(pitch(a)-pitch(c))<.3,`pitch ${pitch(a).toFixed(2)} / ${pitch(c).toFixed(2)} / ${pitch(b).toFixed(2)}`);
  assert.ok(Math.hypot(b.x-e.px,b.z-e.pz)>Math.hypot(a.x-e.px,a.z-e.pz)+1,'the arm lengthens with speed');}
 const src=fs.readFileSync(path.join(base,'lib/town/camViews/index.ts'),'utf8');
 assert.ok(/vg\.start\(e\.pointerId,e\.clientX,e\.clientY,performance\.now\(\),isTouch\(e\)\)/.test(src)&&/vg\.cancel\(e\.pointerId\);\};/.test(src),'index.ts routes the view drag through createViewGesture');});

ok('fingers numbered below zero (iPhones) turn the view, a second one stops it, two never mix',()=>{for(const [A,B] of [[5,6],[-1,-2],[-1234567,3]]){let yaw=0,live=null;const g=I.createViewGesture({orbit:(dx,l)=>{yaw+=dx;live=l;},W:()=>390,zone:()=>false,near:()=>-1,fire(){}});
 g.start(A,200,300,0,true);g.move(A,240,300,20);g.move(A,290,300,40);assert.ok(yaw>.2,A+' turns '+yaw);const was=yaw;g.start(B,100,500,50,true);g.move(A,340,300,60);assert.equal(yaw,was,B+' stops the turn');assert.equal(live,false);g.end(B,100,500,70);g.end(A,340,300,80);
 g.start(A,200,300,900,true);g.move(A,290,300,920);assert.equal(g.end(A,290,300,940),'drag');}});

if(failed){console.log(failed+' failed');process.exit(1);}console.log('camviews-nodrag: all ok');
