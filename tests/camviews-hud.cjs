#!/usr/bin/env node
// camviews-hud (CAM-P0, Dec 16 2026): the HUD move behind lag_camviews (owner: Friends to the right beside Settings, the camera button in
// Friends' old spot). A layout MODEL of the top row from the CSS numbers (the browser check is scripts/check-ui-alignment.cjs + the
// pictures): at 320 / 375 / 390 portrait, 844 x 390 landscape and 1440 desktop: no overlap, targets >= 44 px, Friends immediately left of
// Settings (pair gap), the camera exactly in Friends' old rect, the coins bar between the groups; plus the switch is OFF by default
// and the CSS / markup carry the rules the model assumes.
// Run: node tests/camviews-hud.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');const base=path.resolve(__dirname,'..');
const ts=require('typescript');const cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,URLSearchParams,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(id)});return m.exports;}
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const read=f=>fs.readFileSync(path.join(base,f),'utf8');
const BTN=44;let GAP=8;/* CAM-P0l (owner 213 / 214): the pair gap with the switch: 20 px desktop rows, 13 px phones (index.ts CSS) */const gapOf=(w,coarse,cam)=>!cam?8:w>600&&!coarse?20:w<=380?10:13;
/** The row: edge by width (IslandSettings.module.css: 24 px fine-pointer > 600, 18 px phones, right 10 px <= 350). */
function row(w,coarse,cam,friends=true){GAP=gapOf(w,coarse,cam);const el=w>600&&!coarse?24:18,er=w<=350?10:el,y=20,r=[];
 r.push({id:'paths',x:el,y,w:BTN});
 if(cam){if(w<=340){r.push({id:'cam',x:el,y:y+BTN+8,w:BTN});}else r.push({id:'cam',x:el+BTN+GAP,y,w:BTN});
  r.push({id:'settings',x:w-er-BTN,y,w:BTN});if(friends)r.push({id:'friends',x:w<=340?w-er-BTN:w-er-2*BTN-GAP,y:w<=340?y+BTN+8:y,w:BTN});}
 else{if(friends)r.push(w<=340?{id:'friends',x:el,y:y+BTN+8,w:BTN}:{id:'friends',x:el+BTN+GAP,y,w:BTN});r.push({id:'settings',x:w-er-BTN,y,w:BTN});}
 // the coins bar's limits on phones / narrow windows (IslandJobs.module.css)
 const narrow=w<=660||coarse,lefts=r.filter(b=>b.y===y&&b.x<w/2),rights=r.filter(b=>b.y===y&&b.x>w/2);
 const L=Math.max(...lefts.map(b=>b.x+b.w))+GAP,R=Math.min(...rights.map(b=>b.x))-GAP;r.push({id:'bar',x:L,y,w:R-L,narrow});return r;}
const hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+44&&b.y<a.y+44;
for(const [w,coarse,label] of [[320,true,'320 phone'],[375,true,'375 x 667'],[390,true,'390 x 844'],[844,true,'844 x 390 landscape'],[1440,false,'1440 desktop']]){
 ok(`model ${label}: no overlap, >= 44 px, Friends left of Settings, camera in Friends' old rect`,()=>{
  const now=row(w,coarse,false),neu=row(w,coarse,true),g=id=>neu.find(b=>b.id===id),old=now.find(b=>b.id==='friends');GAP=gapOf(w,coarse,true);
  const bs=neu.filter(b=>b.id!=='bar');for(let i=0;i<bs.length;i++){assert.ok(bs[i].w>=44);for(let j=i+1;j<bs.length;j++)assert.ok(!hit(bs[i],bs[j]),bs[i].id+' x '+bs[j].id);}
  assert.equal(g('cam').x,w<=340?old.x:g('paths').x+BTN+GAP);assert.equal(g('cam').y,old.y);/* CAM-P0l: the camera one pair gap right of Paths (the wider gap moves it off Friends' old x) */
  assert.ok(g('friends').x+BTN+GAP===g('settings').x||w<=340&&g('friends').x===g('settings').x,'Friends beside Settings');
  const bar=g('bar');assert.ok(bar.w>=(w<=340?120:120),'bar room '+bar.w);for(const b of bs)if(b.y===20)assert.ok(!hit(bar,b),'bar x '+b.id);
  if(w===375||w===390)console.log(`     ${label}: bar room ${bar.w} px (was ${now.find(b=>b.id==='bar').w})`);});}
ok('switch: lag_camviews is ON by default since LIVE-1 (Dec 18); ?lag_camviews=0 and &lag=0 turn it off',()=>{const L=load(path.join(base,'lib/lagSwitches.ts'));
 assert.equal(L.lagOn('camviews',''),true);assert.equal(L.lagOn('camviews','?lag_camviews=0'),false);assert.equal(L.lagOn('camviews','?lag_camviews=1'),true);assert.equal(L.lagOn('camviews','?lag_camviews=1&lag=0'),false);});
ok('markup: IslandSettings is untouched (first-load: nothing); the lazy chunk builds the button after Paths (Friends\' old spot, Tab order = visual order) with Settings\' classes; Town boots it only with the switch',()=>{
 const s=read('components/IslandSettings.tsx');assert.ok(!/camviews|CamView/i.test(s));
 const i=read('lib/town/camViews/index.ts');assert.ok(i.includes('paths.after(b);nav.dataset.camviews=')&&i.includes('b.className=settings.className'));
 const t=read('components/Town.tsx');assert.ok(t.includes("void import('@/lib/town/rowSlide').then(m=>m.installRowSlide(CX))")&&!t.includes('camViews/index'));
 const rs=read('lib/town/rowSlide.ts');/* SMART-S12: the same chunk also serves ?lag_boxcull / ?lag_freeze (rowSlide.ts smartWanted); boot() still only when camViewsWanted */assert.ok(rs.includes("const cv=camViewsWanted(location.search,tabStore)")&&rs.includes("if(cv||sm)void import('./camViews/index')")&&rs.includes("if(cv)m.boot(cx)")&&!/^import \{[^}]*\} from '\.\/camViews/m.test(rs),'own chunk, fetched only when wanted');
 const I=load(path.join(base,'lib/town/camViews/index.ts')),L=load(path.join(base,'lib/lagSwitches.ts'));for(const q of ['','?lag_camviews=1','?lag_camviews=1&lag=0','?lag_camviews=0','?x=1&lag_camviews=1'])assert.equal(I.camViewsOn(q),L.lagOn('camviews',q),q);});
ok('css: pair gap (CAM-P0l): 13 px phones / 20 px desktop rows, set once on the app (both pairs + the bar + the train pill read it)',()=>{const c=read('lib/town/camViews/index.ts');assert.ok(c.includes('.town-app:has(nav[data-hud-triggers][data-camviews]){--island-hud-pair-gap:13px}')&&c.includes('(pointer:fine){.town-app:has(nav[data-hud-triggers][data-camviews]){--island-hud-pair-gap:20px}}')&&c.includes('@media(max-width:380px){.town-app:has(nav[data-hud-triggers][data-camviews]){--island-hud-pair-gap:10px}}'));});
ok('css: (lazy chunk only; the first-load CSS files are base) Friends takes the auto margin, Settings none; camera hidden fishing / train; train pill room; <= 340 drops; bar rules',()=>{const c=read('lib/town/camViews/index.ts'),j=c,gl=c;
 for(const r of ['nav[data-hud-triggers][data-camviews] [data-party-open]{margin-left:auto}','nav[data-hud-triggers][data-camviews] [data-party-open]~button:last-child{margin-left:0}','.town-app:is([data-fishing],[data-train-riding]) nav[data-hud-triggers] [data-cam-view]{display:none}','margin-right:calc(var(--train-exit-w,116px) + var(--island-hud-pair-gap,8px))'])assert.ok(c.includes(r),r);
 assert.ok(j.includes('nav[data-hud-triggers][data-camviews]>[data-party-open]')&&j.includes('var(--btn-icon,44px) * 2 + var(--island-hud-pair-gap,8px) * 2'));
 assert.ok(!/:has\([^()]*:has\(/.test(c),'no nested :has()');assert.ok(gl.includes('.town-app:has(nav[data-hud-triggers][data-camviews]):not(:has(nav[data-hud-triggers]>[data-party-open])) .hud-stack'));
 for(const f of ['components/IslandSettings.module.css','components/IslandJobs.module.css','app/globals.css'])assert.ok(!/camviews|cam-view/.test(read(f)),f+' carries no camera-view rule');});
ok('switch (LIVE-1 Dec 18): ON for everyone; ?lag_camviews=0 / ?lag=0 off; the tab remembers an OFF only across the game\'s returns (?from=); a plain /play forgets it',()=>{
 const R=load(path.join(base,'lib/town/rowSlide.ts'));const mk=()=>{let v=null;return {get:()=>v,set:x=>{v=x;}};};
 let t=mk();assert.equal(R.camViewsWanted('',t),true,'plain /play: ON');assert.equal(t.get(),null);
 assert.equal(R.camViewsWanted('?from=resume',t),true,'a cold return: ON');
 assert.equal(R.camViewsWanted('?lag_camviews=0',t),false);assert.equal(t.get(),'0');
 for(const f of ['resume','arcade','konbini','museum','shop'])assert.equal(R.camViewsWanted('?from='+f,t),false,f+' keeps the OFF');
 assert.equal(R.camViewsWanted('',t),true,'plain /play forgets the OFF');assert.equal(t.get(),null,'cleared');assert.equal(R.camViewsWanted('?from=arcade',t),true,'stays on');
 t=mk();assert.equal(R.camViewsWanted('?from=resume&lag=0',t),false);assert.equal(R.camViewsWanted('?lag_camviews=1',t),true,'=1 wins');assert.equal(t.get(),null);
 t=mk();assert.equal(R.camViewsWanted('?lag_camviews=1&lag=0',t),false);
 const D=load(path.join(base,'lib/town/camViews/core.ts'));assert.equal(D.DEFAULT_VIEW,'behind','Behind you is the default view');
 const i=read('lib/town/camViews/index.ts');assert.ok(!/localStorage\.setItem\([^)]*lag_|sessionStorage/.test(i),'the chunk stores no switch');});
ok('tutorial copy: nothing points at the Friends button by its old place',()=>{const files=['lib/multiplayer/publicCopy.ts','components/party/PublicFirstCard.tsx','components/party/PeopleButton.tsx'];
 for(const f of files){if(!fs.existsSync(path.join(base,f)))continue;const s=read(f);assert.ok(!/top[- ]left|on the left|left corner/i.test(s),f);}});
console.log(failed?`\n${failed} FAILED`:'\nall ok');process.exit(failed?1:0);
