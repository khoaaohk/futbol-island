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
 ['dead page after a stable load (no pagehide)',mark({ok:1}),'reload','reload'],
 ['dead page after a stable load, navigate type',mark({ok:1}),'navigate','reload'],
 // Nov 30 2026 crash-loop guard: a page that died before it was stable (no ok) shows the light title, never an automatic re-entry
 ['died while loading (no ok)',mark({}),'reload',null],
 ['died while loading, navigate type',mark({}),'navigate',null],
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
assert.deepEqual(boot(memStore({[P.PLAY_MARK_KEY]:mark({ok:1})}),{search:'?from=konbini',now:NOW}).replaced,[]);
// loop guard: RESUME_MAX resumes in the window, then the title
{const s=memStore();let n=0;for(let i=0;i<P.RESUME_MAX+2;i++){s.setItem(P.PLAY_MARK_KEY,mark({ok:1}));if(boot(s,{now:NOW+i}).replaced.length)n++;}
 assert.equal(n,P.RESUME_MAX,'loop guard');}
// marker lifecycle helpers
{const s=memStore(),l=memStore();P.markLoading(NOW-70_000,s,l);P.markPlaying(NOW-60_000,s);assert.equal(P.resumeKind(P.readMark(s),'reload',NOW-59_000),null,'heartbeat before stable: no resume');
 P.markStable(NOW-1,s,l);assert.equal(l.getItem(P.LOAD_KEY),null,'stable clears the load flag');P.markPlaying(NOW,s);assert.equal(P.readMark(s).ok,1,'heartbeat keeps ok');
 P.markLoading(NOW,s,l);assert.equal(P.readMark(s).ok,undefined,'a new load starts without ok');P.markStable(NOW,s,l);
 assert.equal(P.resumeKind(P.readMark(s),'reload',NOW+1),'reload');P.markLeft(NOW+1,s);
 assert.equal(P.resumeKind(P.readMark(s),'reload',NOW+2),null);assert.equal(P.resumeKind(P.readMark(s),'back_forward',NOW+2),'back');
 P.markUpdateReload(NOW+3,s);P.markLeft(NOW+4,s);assert.equal(P.resumeKind(P.readMark(s),'reload',NOW+5),'update','pagehide after the update mark keeps it');}
// device crash mark (localStorage; survives a lost tab): a load flag left over -> CRASH_KEY; a fresh load flag is set before the heavy load
function crashBoot(l,now=NOW){vm.runInNewContext(P.CRASH_BOOT,{localStorage:l,Date:{now:()=>now},Number,String});}
{const l=memStore();crashBoot(l);assert.equal(P.crashMarked(l),false,'nothing left over: no mark');
 P.markLoading(NOW-20_000,memStore(),l);crashBoot(l);assert.equal(P.crashMarked(l),true,'a load that never became stable marks the device');assert.equal(l.getItem(P.LOAD_KEY),null);
 P.clearCrashMark(l);assert.equal(P.crashMarked(l),false);
 P.markLoadStart(NOW-5000,l);P.clearLoading(l);crashBoot(l);assert.equal(P.crashMarked(l),false,'a deliberate leave / hidden tab is not a crash');
 P.markLoadStart(NOW-P.MARK_MAX_AGE_MS-1,l);crashBoot(l);assert.equal(P.crashMarked(l),false,'an old flag is not a crash');
 // twice in a row with sessionStorage lost: still marked (pure localStorage)
 P.markLoading(NOW-30_000,null,l);crashBoot(l);P.clearCrashMark(l);P.markLoading(NOW-10_000,null,l);crashBoot(l);assert.equal(P.crashMarked(l),true,'second kill while loading');
 const broken={getItem(){throw new Error('denied');},setItem(){throw new Error('denied');},removeItem(){throw new Error('denied');}};
 crashBoot(broken);assert.equal(P.crashMarked(broken),false,'storage that throws never breaks the page');}
// step-up guard: a page that dies while stepping up pins the device to 2.0 (7 days / a new build) and is NOT a load death
{const l=memStore();P.markLoading(NOW-25_000,null,l);P.markSteppingUp(NOW-5000,l,'b1');assert.equal(l.getItem(P.LOAD_KEY),null,'stepping up ends the load window');
 crashBoot(l);assert.equal(P.crashLevel(l),0,'no crash mark');assert.equal(P.stepUpPinned(NOW,l,'b1'),true,'pinned');assert.equal(l.getItem(P.STEPUP_KEY),null);
 assert.equal(P.stepUpPinned(NOW+P.PIN_MAX_AGE_MS+1,l,'b1'),false,'a pin expires after 7 days');
 P.markSteppingUp(NOW,l,'b1');crashBoot(l);assert.equal(P.stepUpPinned(NOW,l,'b2'),false,'a new build lifts the pin');
 P.markSteppingUp(NOW,l,'b1');P.clearSteppingUp(l);crashBoot(l);assert.equal(P.stepUpPinned(NOW,l,'b1'),false,'survived 30 s at 3.0: no pin');
 P.markLoading(NOW-10_000,null,l);crashBoot(l);assert.equal(P.crashLevel(l),1);P.markLoading(NOW-5000,null,l);crashBoot(l);assert.equal(P.crashLevel(l),2,'second death in a row: level 2');}
// a new build clears the crash mark once (a device that could not load gets a fresh try when a fix ships)
{const l=memStore();P.markLoading(NOW-10_000,null,l);crashBoot(l);assert.equal(P.crashMarked(l),true);
 P.crashBuildReset(l,'b1');assert.equal(P.crashMarked(l),false,'first sight of build b1: fresh try');
 P.markLoading(NOW-10_000,null,l);crashBoot(l);P.crashBuildReset(l,'b1');assert.equal(P.crashMarked(l),true,'same build: the mark stays');
 P.crashBuildReset(l,'b2');assert.equal(P.crashMarked(l),false,'next build: fresh try again');P.crashBuildReset(l,'');assert.equal(l.getItem(P.CRASH_BUILD_KEY),'b2','no build id: nothing changes');}
// Nov 30 2026 (audit/RIDE-RELOAD-NOV30.md): a leave fires pagehide, THEN a hidden visibilitychange (measured in Chrome). The hidden
// event must not re-mark the page as playing, or every deliberate leave reads as a died page ('reload' on the next plain /play).
{const s=memStore();P.markPlaying(NOW,s);P.markLeft(NOW+1,s);P.markVisible(true,NOW+2,s);
 assert.equal(P.readMark(s).left,NOW+1,'the hidden event after pagehide keeps left');
 assert.equal(P.resumeKind(P.readMark(s),'navigate',NOW+3),null,'a link / typed /play after a room trip is not a resume');
 assert.equal(P.resumeKind(P.readMark(s),'reload',NOW+3),null,'the player\'s own reload is not counted as a died page');
 P.markVisible(false,NOW+4,s);assert.equal(P.readMark(s).left,undefined,'shown again (back-forward cache): playing again');}
// wiring
const root=read('lib/rootView.ts'),cfg=read('next.config.mjs'),town=read('components/Town.tsx'),upd=read('lib/buildUpdate.ts');
assert.match(root,/ROOT_VIEW_BOOT=CRASH_BOOT\+RESUME_BOOT\+/,'ROOT_VIEW_BOOT runs the crash mark, then the resume check');assert.match(root,/'resume'/,'GAME_FROM has resume');
assert.match(cfg,/arcade\|konbini\|museum\|shop\|resume/,'next.config rewrites from=resume to /island-return');
for(const re of [/markLoading\(\);\n[^\n]*\n\s*const warm=takeWarmIsland\(\)/,/markStable\(\)/,/clearCrashMark\(\)/,/markLeft\(\);clearLoading\(\);clearSteppingUp\(\)/,/markSteppingUp\(\);stepUpSharp\(\);motionResolution\.setTier/,/motionResolution\.settled\(t\)/,/blockStepUp\(\)/,/markPlaying\(/,/markLeft\(/,/takeResumeKind\(/,/webglcontextlost/,/webglcontextrestored/,/countStability\('ctxlost'\)/,/countStability\('ctxcard'\)/,/data-gl-lost/])assert.match(town,re,`Town: ${re}`);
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
const pre=read('components/root/islandPreload.ts');
assert.match(pre,/if\(\(intent==='returning'\|\|intent==='title'\)&&crashMarked\(\)\)return;/,'no warm behind the title on a crash-marked device');assert.match(pre,/markLoadStart\(\)/,'the warm marks the load');assert.match(pre,/warm=null;clearLoading\(\)/);
console.log('play-resume: ok');
