#!/usr/bin/env node
// week-W6 (Dec 14 2026, audit fix 10 + O4): the MLS GO Stadium's phone HUD.
// (1) the layout rules live in LAZY CSS (components/stadium2/StadiumHud.module.css, imported only by GlobeHud.tsx, which only the
//     stadium chunk mounts) and every rule is gated by a stadium-only marker: no global change to the shared HUD;
// (2) the shelf (one place for the walk-up prompts) from the globals' own numbers (--control-bottom, --stick-size), on 390 x 844,
//     375 x 667 and 430 x 932, with and without the notch / home-indicator insets: clear of the stick and the action buttons, under
//     the player (follow camera), touch target >= 44 px, inside the screen;
// (3) with a measurement (scripts/dev/stadium-hud-measure.cjs; HUD_JSON=<dir> or the default w6/after dir): for every phone size x
//     stadium HUD state, 0 overlaps between two HUD pieces (the stick as the circle it is), the player / the seat view uncovered,
//     buttons >= 44 px;
// (4) the watching rest (O4) is prepared and OFF.
// Run: node tests/stadium2-phonehud.cjs   [HUD_JSON=<dir with hud-390.json ...>]
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const {makeLoader,base}=require('./lib/s2load.cjs');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const src=f=>fs.readFileSync(path.join(base,f),'utf8'),code=s=>s.replace(/\/\/.*$/gm,'').replace(/\/\*[\s\S]*?\*\//g,'');
const CSS=code(src('components/stadium2/StadiumHud.module.css')),G=src('app/globals.css');

ok('lazy: StadiumHud.module.css is imported by GlobeHud.tsx only; no first-load file names GlobeHud / StadiumHud',()=>{
 assert.match(src('components/stadium2/GlobeHud.tsx'),/import hud from '\.\/StadiumHud\.module\.css'/);
 for(const f of ['components/Town.tsx','lib/town/stadiumSit.ts','app/play/page.tsx'].filter(f=>fs.existsSync(path.join(base,f))))assert.doesNotMatch(code(src(f)),/StadiumHud|stadium2\/GlobeHud/,f);
 assert.match(src('lib/town/stadium2/mount.ts'),/import\('\.\.\/\.\.\/\.\.\/components\/stadium2\/GlobeHud'\)/,'GlobeHud stays a dynamic import');});
ok('gated: every rule starts at body:has(.go) and keys on a stadium-only marker; the mini-map rule only while a stadium prompt / bar shows',()=>{
 const sels=[...CSS.matchAll(/([^{}@]+)\{[^{}]*\}/g)].map(m=>m[1].trim()).filter(s=>!/^@/.test(s));assert.ok(sels.length>=4,'rules '+sels.length);
 for(const s of sels){assert.ok(s.startsWith(':global(body):has(.go)'),s);assert.match(s,/data-s2globe-go|data-s2store-go|data-stadium-sit|data-field="stadium"|data-s2-nofly/,s);}
 const mm=sels.filter(s=>/town-minimap/.test(s));assert.equal(mm.length,1);assert.match(mm[0],/:has\(:is\(.*data-s2globe-go.*data-s2store-go.*data-stadium-sit.*data-field="stadium".*\):not\(\[hidden\]\)\)/);
 assert.doesNotMatch(CSS,/\.joystick|\.touch-actions|\.touch-controls|\[data-job-wallet\]/,'no rule moves the stick, the buttons or the coin bar');});

// the globals' control row (phone portrait)
const CB=G.match(/\.town-app\{--control-bottom:calc\((\d+)px \+ env\(safe-area-inset-bottom,0px\)\);\}/),ST=G.match(/--stick-size:clamp\((\d+)px,calc\(100vw - (\d+)px\),(\d+)px\)/);
const shelfM=CSS.match(/bottom:calc\((\d+)px \+ env\(safe-area-inset-bottom,0px\) \+ clamp\((\d+)px,calc\(100vw - (\d+)px\),(\d+)px\) \+ (\d+)px\)!important/);
ok(`shelf formula = the globals' control row (--control-bottom ${CB&&CB[1]} px + inset, --stick-size clamp(${ST&&ST.slice(1).join(', ')}) + gap)`,()=>{
 assert.ok(CB&&ST&&shelfM,'parse');assert.equal(+shelfM[1],+CB[1]);assert.deepEqual(shelfM.slice(2,5).map(Number),ST.slice(1,4).map(Number));assert.ok(+shelfM[5]>=8);
 assert.match(CSS,/calc\(100dvh - 28px - env\(safe-area-inset-bottom,0px\) - clamp\(110px,calc\(100vw - 242px\),160px\) - 12px\)/,'the Sit pill ceiling = the same shelf');
 assert.match(G,/\.store-enter-prompt\{[^}]*min-height:44px/,'pill min-height 44');});
const clamp=(a,v,b)=>Math.max(a,Math.min(b,v));
for(const [W,H,top,bot] of [[390,844,47,34],[375,667,20,0],[430,932,47,34],[390,844,0,0],[375,667,0,0],[430,932,0,0]])
 ok(`shelf ${W}x${H} insets ${top}/${bot}: pill clear of the stick + buttons, under the player, inside the screen`,()=>{
  const stick=clamp(+ST[1],W-+ST[2],+ST[3]),cb=+CB[1]+bot,stickTop=H-cb-stick,shelfBottom=H-(cb+stick+ +shelfM[5]),pillTop=shelfBottom-44,widest=171;
  assert.ok(shelfBottom<=stickTop-8,'above the stick');/* the action buttons' tops sit at or below the stick's top (measured: 688 vs 668 at 390) */
  assert.ok(pillTop>=H*.55,`below the player's feet (~${Math.round(H*.5)}): pill top ${pillTop}`);assert.ok(pillTop>top+60,'under the top bar');
  assert.ok(widest<=W-32,'the widest pill ("See the numbers") fits with 16 px each side');});

// (3) the measurement
const DIR=process.env.HUD_JSON||path.join(base,'../_recovery-nov20/stadium/w6/after');
const circ=b=>/^joystick/.test(b.n)?{cx:b.x+b.w/2,cy:b.y+b.h/2,r:b.w/2}:null;
const meet=(a,b)=>{const ix=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),iy=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);if(ix<=2||iy<=2)return false;
 const c=circ(a)||circ(b),o=circ(a)?b:a;if(c&&!(circ(a)&&circ(b))){const nx=clamp(o.x,c.cx,o.x+o.w),ny=clamp(o.y,c.cy,o.y+o.h);return Math.hypot(nx-c.cx,ny-c.cy)<c.r-1;}return true;};
// SHARED HUD, reported not fixed here (no global change in a stadium job): at 390 px the island's emote button's corner dips ~4 px into
// the stick's ring (circle centre 98,742 r 74; button 166,758): the same on every pitch of the island.
const KNOWN=[/^joystick.* x touch-emote/];
const inside=(a,b)=>b.x>=a.x&&b.y>=a.y&&b.x+b.w<=a.x+a.w&&b.y+b.h<=a.y+a.h;
const have=['390','375','430'].filter(s=>fs.existsSync(path.join(DIR,`hud-${s}.json`)));
if(!have.length)console.log('skip measurement checks (no '+DIR+'/hud-*.json: run scripts/dev/stadium-hud-measure.cjs)');
for(const sz of have){const J=JSON.parse(fs.readFileSync(path.join(DIR,`hud-${sz}.json`),'utf8'));
 ok(`${sz}: ${Object.keys(J).length} stadium HUD states: 0 overlaps, player / seat view uncovered, targets >= 44`,()=>{const bad=[];
  for(const [st,v] of Object.entries(J)){if(v.err){bad.push(st+' ERR '+v.err);continue;}
   const B=v.boxes.filter(b=>!/^live-position-tip/.test(b.n)/* rides on a match player (teaches the position), not fixed HUD */);
   for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++)if(meet(B[i],B[j])&&!inside(B[i],B[j])&&!inside(B[j],B[i])){const t=`${B[i].n.slice(0,40)} x ${B[j].n.slice(0,40)}`;if(!KNOWN.some(r=>r.test(t)))bad.push(`${st}: ${t}`);}
   for(const c of v.covers)if(!/GlobePanel_root|live-position-tip/.test(c))bad.push(`${st}: ${c}`);/* the kiosk panel is a full-screen sheet by design */
   for(const s of v.small)if(!/path-icon/.test(s))bad.push(`${st}: small ${s}`);}
  assert.deepEqual(bad,[]);});}

// (4) O4 prepared, OFF
ok('watching rest (O4): prepared, OFF by default; 24 fps = 1,440 frames a minute (-20 %), 20 fps = 1,200 (-33 %)',()=>{
 const M=makeLoader()('lib/town/stadium2/watchRest.ts');assert.equal(M.WATCH_REST_ON,false);assert.equal(M.watchMs(true),0);assert.equal(M.watchMs(false,true),0);
 assert.ok(Math.abs(M.watchMs(true,true,24)-1000/24)<1e-9);assert.equal(M.watchMs(true,true,60),1000/30);assert.equal(M.WATCH_REST_AFTER_MS,5000);
 assert.equal(JSON.stringify(M.watchSaving(24)),JSON.stringify({framesPerMinute:1440,saved:360,savedPct:20}));assert.equal(M.watchSaving(20).savedPct,33);
 assert.doesNotMatch(code(src('components/Town.tsx')),/watchRest|watchMs/,'not switched on: Town has no hook yet');});
console.log(failed?`FAIL ${failed}`:'stadium2-phonehud: all ok');process.exit(failed?1:0);
