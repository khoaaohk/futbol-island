#!/usr/bin/env node
// Back into the game after an unplanned reload (Nov 30 2026, lib/playSession.ts). Checks: the TS rule (resumeKind) and the inline
// pre-paint script (RESUME_BOOT) agree on every case; the boot script redirects to /play?from=resume (keeping the other query keys)
// only for a dead page / our update reload / a swipe back, logs the resume, clears the marker, and stops after RESUME_MAX in the
// window; the wiring exists (ROOT_VIEW_BOOT runs it first, next.config rewrites from=resume, Town writes / clears the marker and
// counts, buildUpdate marks its reload, the island renderer handles a lost context); the counter ids are registered.
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..');const read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
function load(file){const out=ts.transpileModule(read(file),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};vm.runInNewContext(out,{module:m,exports:m.exports,require:()=>({}),JSON,Date,Math,Array,window:undefined});return m.exports;}
const P=load('lib/playSession.ts');
function memStore(init={}){const d=new Map(Object.entries(init));return {getItem:k=>d.has(k)?d.get(k):null,setItem:(k,v)=>d.set(k,String(v)),removeItem:k=>d.delete(k),d};}
function boot(store,{search='',nav='reload',now=1e12}={}){
 const replaced=[];const ctx={sessionStorage:store,location:{search,hash:'',replace:u=>replaced.push(u)},performance:{getEntriesByType:()=>[{type:nav}]},
  Date:{now:()=>now},JSON,window:{}};vm.runInNewContext(P.RESUME_BOOT.replace('window.__fiResume=k','window.__fiResume=k'),ctx);return {replaced,kind:ctx.window.__fiResume};}
const NOW=1e12,mark=o=>JSON.stringify({v:1,at:NOW-5000,...o});
const cases=[
 ['no marker',null,'reload',null],
 ['dead page (no pagehide)',mark({}),'reload','reload'],
 ['dead page, navigate type',mark({}),'navigate','reload'],
 ['own reload (pagehide)',mark({left:NOW-4000}),'reload',null],
 ['typed /play after leaving',mark({left:NOW-4000}),'navigate',null],
 ['swipe back from a room',mark({left:NOW-4000}),'back_forward','back'],
 ['update reload',mark({update:1}),'reload','update'],
 ['stale marker',JSON.stringify({v:1,at:NOW-P.MARK_MAX_AGE_MS-1}),'reload',null],
 ['broken marker','{oops','reload',null],
];
for(const [name,m,nav,want] of cases){
 const s=memStore(m===null?{}:{[P.PLAY_MARK_KEY]:m});
 let parsed=null;try{parsed=JSON.parse(m??'null');}catch{}
 const rule=P.resumeKind(parsed&&parsed.v===1&&typeof parsed.at==='number'?parsed:null,nav,NOW,[]);
 assert.equal(rule,want,`resumeKind: ${name}`);
 const r=boot(s,{nav,now:NOW,search:'?look=comic&res=3'});
 assert.equal(r.kind??null,want,`RESUME_BOOT: ${name}`);
 if(want){assert.deepEqual(r.replaced,['/play?from=resume&look=comic&res=3'],name);assert.equal(s.getItem(P.PLAY_MARK_KEY),null,`${name}: marker cleared`);
  assert.equal(s.getItem(P.RESUME_KIND_KEY),want);assert.equal(P.takeResumeKind(s),want);assert.equal(s.getItem(P.RESUME_KIND_KEY),null);
  assert.equal(P.resumedThisSession(s),want==='reload',`${name}: lost-page flag`);}
 else assert.deepEqual(r.replaced,[],name);
}
// a room-return URL is never redirected (it is the island already)
assert.deepEqual(boot(memStore({[P.PLAY_MARK_KEY]:mark({})}),{search:'?from=konbini',now:NOW}).replaced,[]);
// loop guard: RESUME_MAX resumes in the window, then the title
{const s=memStore();let n=0;for(let i=0;i<P.RESUME_MAX+2;i++){s.setItem(P.PLAY_MARK_KEY,mark({}));if(boot(s,{now:NOW+i}).replaced.length)n++;}
 assert.equal(n,P.RESUME_MAX,'loop guard');}
// marker lifecycle helpers
{const s=memStore();P.markPlaying(NOW,s);assert.equal(P.resumeKind(P.readMark(s),'reload',NOW+1),'reload');P.markLeft(NOW+1,s);
 assert.equal(P.resumeKind(P.readMark(s),'reload',NOW+2),null);assert.equal(P.resumeKind(P.readMark(s),'back_forward',NOW+2),'back');
 P.markUpdateReload(NOW+3,s);P.markLeft(NOW+4,s);assert.equal(P.resumeKind(P.readMark(s),'reload',NOW+5),'update','pagehide after the update mark keeps it');}
// Nov 30 2026 (audit/RIDE-RELOAD-NOV30.md): a leave fires pagehide, THEN a hidden visibilitychange (measured in Chrome). The hidden
// event must not re-mark the page as playing, or every deliberate leave reads as a died page ('reload' on the next plain /play).
{const s=memStore();P.markPlaying(NOW,s);P.markLeft(NOW+1,s);P.markVisible(true,NOW+2,s);
 assert.equal(P.readMark(s).left,NOW+1,'the hidden event after pagehide keeps left');
 assert.equal(P.resumeKind(P.readMark(s),'navigate',NOW+3),null,'a link / typed /play after a room trip is not a resume');
 assert.equal(P.resumeKind(P.readMark(s),'reload',NOW+3),null,'the player\'s own reload is not counted as a died page');
 P.markVisible(false,NOW+4,s);assert.equal(P.readMark(s).left,undefined,'shown again (back-forward cache): playing again');}
// wiring
const root=read('lib/rootView.ts'),cfg=read('next.config.mjs'),town=read('components/Town.tsx'),upd=read('lib/buildUpdate.ts');
assert.match(root,/RESUME_BOOT/,'ROOT_VIEW_BOOT runs the resume check');assert.match(root,/'resume'/,'GAME_FROM has resume');
assert.match(cfg,/arcade\|konbini\|museum\|shop\|resume/,'next.config rewrites from=resume to /island-return');
for(const re of [/markPlaying\(/,/markLeft\(/,/takeResumeKind\(/,/webglcontextlost/,/webglcontextrestored/,/countStability\('ctxlost'\)/,/countStability\('ctxcard'\)/,/data-gl-lost/])assert.match(town,re,`Town: ${re}`);
assert.match(upd,/markUpdateReload\(\)/,'the update reload comes straight back in');
assert.match(town,/addEventListener\('visibilitychange',onVis\)/,'Town re-marks on visibility through markVisible');
assert.match(town,/const onVis=\(\)=>\{[^}]*markVisible\(document\.hidden\)/,'onVis passes the hidden state');
assert.doesNotMatch(town,/addEventListener\('visibilitychange',beat\)/,'no unconditional re-mark on a hidden event');
assert.match(town,/const selectRide=\(mode:TravelMode\)=>\{if\(!Object\.hasOwn\(TRAVEL_MODES,mode\)\)return;/,'an unknown ride id is ignored, not a crash');
assert.match(cfg,/process\.env\.FI_LOCAL_BUILD_ID = `local-/,'one local build id for the client bundle and /api/build-id');
assert.doesNotMatch(cfg,/\|\| `local-\$\{Date\.now\(\)/,'no per-worker Date.now() build id');
const cid=read('lib/analytics/countIds.ts');
assert.match(cid,/\.\.\.STABILITY_COUNT_ROWS\.map\(\(\[e\]\)=>'ks:'\+e\)/,'ks: ids are in FIXED_COUNT_IDS');
for(const e of ['reload','update','back','ctxlost','ctxback','ctxcard'])assert.match(cid,new RegExp(`\\['${e}',`),`event ${e}`);
assert.match(cid,/STABILITY_DEVICES=\['iphone','ipad','phone','tablet','desktop'\]/);
assert.match(read('lib/analytics/daily.ts'),/addLabels\('ks:',STABILITY_COUNT_ROWS\)/,'labels');
assert.doesNotMatch(read('lib/analytics/stabilityEvents.ts'),/userAgent\)?\s*\)?\s*\+|sessionStorage|localStorage/,'no identifiers in the counter');
console.log('play-resume: ok');
