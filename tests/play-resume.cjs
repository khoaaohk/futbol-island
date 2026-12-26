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
// device crash mark (crashmark-fix, Dec 1 2026): one load mark per PAGE, written only while visible; judged by the same tab's next load
// or, from another tab, once its heartbeat is LOAD_STALE_MS old; a still-held Web Lock gives the death back. One case per row of the
// action table (_recovery-nov20/crashmark/table.cjs runs the same rows in WebKit + Chrome against a build).
function lsStore(init={}){const s=memStore(init);Object.defineProperty(s,'length',{get:()=>s.d.size});s.key=i=>[...s.d.keys()][i]??null;return s;}
function crashBoot(l,now=NOW,s=memStore(),{held=null,events=[]}={}){const ctx={localStorage:l,sessionStorage:s,Date:{now:()=>now},Number,String,Math,JSON,Event:function(t){this.type=t;},window:{dispatchEvent:e=>events.push(e.type)}};
 let p=null;if(held)ctx.navigator={locks:{query:()=>(p=Promise.resolve({held:held().map(name=>({name}))}))}};vm.runInNewContext(P.CRASH_BOOT,ctx);return {wait:()=>p||Promise.resolve(),events};}
const lvl=l=>P.crashLevel(l),marks=l=>[...l.d.keys()].filter(k=>k.startsWith(P.LOAD_PREFIX));
/* A page module with its own document / window (visibility + pagehide / pageshow) and a fake Web Lock manager. */
function pageModule(locks,extra={}){const ev={doc:{},win:{}};const doc={hidden:false,addEventListener:(t,f)=>(ev.doc[t]=f)},win={addEventListener:(t,f)=>(ev.win[t]=f)};
 const out=ts.transpileModule(read('lib/playSession.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;const m={exports:{}};
 vm.runInNewContext(out,{module:m,exports:m.exports,require:()=>({}),JSON,Date,Math,Array,Promise,window:win,document:doc,setInterval:()=>1,clearInterval:()=>{},
  navigator:{locks:{request:(name,cb)=>{locks.add(name);return Promise.resolve(cb()).then(()=>locks.delete(name));},query:()=>Promise.resolve({held:[...locks].map(name=>({name}))})}},...extra});
 const M=m.exports;return {M,doc,hide:()=>{doc.hidden=true;ev.doc.visibilitychange?.();},show:()=>{doc.hidden=false;ev.doc.visibilitychange?.();},pagehide:()=>ev.win.pagehide?.(),pageshow:p=>ev.win.pageshow?.({persisted:p})};}
const tick=()=>new Promise(r=>setTimeout(r,0));
(async()=>{
 // (l) real deaths are still counted: the same tab's next load (iOS reloads a killed tab in place), or another tab once the mark is stale
 {const l=lsStore(),s=memStore();crashBoot(l,NOW,s);assert.equal(P.crashMarked(l),false,'nothing left over: no mark');
  P.markLoading(NOW-20_000,s,l);assert.equal(marks(l).length,1,'a visible load writes its mark');crashBoot(l,NOW,s);assert.equal(lvl(l),1,'(l) the same tab died while loading: level 1');assert.equal(s.getItem(P.DIED_KEY),'load','ks:die_load counted once');assert.equal(marks(l).length,0);
  P.clearCrashMark(l);P.markLoading(NOW-20_000,memStore(),l);crashBoot(l,NOW,memStore());assert.equal(lvl(l),0,'(e) another tab, mark 20 s fresh: alive, not judged');assert.equal(marks(l).length,1,'left for its own tab / staleness');
  crashBoot(l,NOW+P.LOAD_STALE_MS,memStore());assert.equal(lvl(l),1,'(d/l) another tab, heartbeat stale: that page died');P.clearLoading(l);}
 // (a/b/c/d/j) a page left on purpose (navigation, reload, closing, a room) takes its mark down on pagehide; (h) a bfcache restore puts it back
 {const locks=new Set(),l=lsStore(),s=memStore(),pg=pageModule(locks);pg.M.markLoading(NOW-5000,s,l);assert.equal(marks(l).length,1);await tick();assert.equal(locks.size,1,'the loading page holds its Web Lock');
  pg.pagehide();assert.equal(marks(l).length,0,'pagehide: no mark');await tick();assert.equal(locks.size,0,'lock released');crashBoot(l,NOW,s);assert.equal(lvl(l),0,'(a/b/c/j) reload / navigation / room: not a death');crashBoot(l,NOW,memStore());assert.equal(lvl(l),0,'(d) closed tab, new tab: not a death');
  pg.pageshow(true);assert.equal(marks(l).length,1,'(h) bfcache restore: still loading, mark back');pg.M.clearLoading(l);assert.equal(marks(l).length,0);pg.pageshow(true);assert.equal(marks(l).length,0,'a finished load is not re-armed');}
 // (f/g/i) hidden (an app switch to the Camera, a tab switch, the update reload while hidden): no mark while hidden; back when shown
 {const locks=new Set(),l=lsStore(),s=memStore(),pg=pageModule(locks);l.setItem(P.PB_LOADING_KEY,'B1');pg.M.markLoading(NOW-5000,s,l);
  pg.hide();assert.equal(marks(l).length,0,'(f) hidden: mark down');assert.equal(l.getItem(P.PB_LOADING_KEY),null,'pre-built mark down too');crashBoot(l,NOW,memStore());assert.equal(lvl(l),0,'(f) a QR tab opened while hidden: not a death');
  pg.show();assert.equal(marks(l).length,1,'(f) shown again while loading: re-armed');assert.equal(l.getItem(P.PB_LOADING_KEY),'B1','pre-built mark back');
  pg.hide();crashBoot(l,NOW+60_000,s);assert.equal(lvl(l),0,'(g/i) killed while hidden (no pagehide), the same tab reloads: not counted (accepted)');
  pg.M.clearLoading(l);pg.show();assert.equal(marks(l).length,0,'a finished load stays down');}
 // (e-dup) a duplicated tab copies sessionStorage (same tab id): judged, then given back because the first page still holds its lock
 {const locks=new Set(),l=lsStore(),s=memStore(),pg=pageModule(locks);pg.M.markLoading(NOW-3000,s,l);await tick();const s2=memStore(Object.fromEntries(s.d));
  const b=crashBoot(l,NOW,s2,{held:()=>[...locks]});assert.equal(lvl(l),1,'judged at once (sync boot)');await b.wait();await tick();
  assert.equal(lvl(l),0,'(e-dup) lock still held: the death is given back');assert.equal(marks(l).length,1,'the live page keeps its mark');assert.equal(s2.getItem(P.DIED_KEY),null,'no ks:die_load');assert.deepEqual(b.events,['fi2-crash-undo'],'the title re-reads');
  pg.M.clearLoading(l);await tick();P.markLoading(NOW-3000,s,l);const c=crashBoot(l,NOW,s,{held:()=>[...locks]});await c.wait();await tick();assert.equal(lvl(l),1,'no lock held (the page died): the death stands');P.clearCrashMark(l);}
 // (k) the title warm: a mark while it builds; released (unused / pagehide) = clearLoading; sitting on the title, another tab never trips it
 {const l=lsStore(),s=memStore();P.markLoadStart(NOW-25_000,l,s);crashBoot(l,NOW,memStore());assert.equal(lvl(l),0,'(k) a fresh warm in another tab is alive');P.clearLoading(l);assert.equal(marks(l).length,0);crashBoot(l,NOW,s);assert.equal(lvl(l),0,'(k) warm released: nothing left');}
 // (m) fastload-2 fl_title: a warm started on the TITLE (markLoadStart) and BUILT, waiting for Play, is parked: no page mark, no lock, no
 //     pre-built mark, nothing a second tab reads as a death, not re-armed when the tab is hidden and shown; Play re-arms it (pre-built mark back)
 {const locks=new Set(),l=lsStore(),s=memStore(),pg=pageModule(locks);l.setItem(P.PB_LOADING_KEY,'B1');pg.M.markLoadStart(NOW-60_000,l,s);await tick();
  assert.equal(marks(l).length,1,'(m) building on the title: marked');assert.equal(locks.size,1);
  pg.M.parkLoading();await tick();assert.equal(marks(l).length,0,'(m) built and waiting: no mark');assert.equal(locks.size,0,'(m) no lock');assert.equal(l.getItem(P.PB_LOADING_KEY),null,'(m) no pre-built mark');
  crashBoot(l,NOW+600_000,memStore());assert.equal(lvl(l),0,'(m) another tab 10 min later: no death');crashBoot(l,NOW+600_000,s);assert.equal(lvl(l),0,'(m) same tab reload while parked (iOS kill on the title): no death');
  pg.hide();pg.show();assert.equal(marks(l).length,0,'(m) hidden + shown on the title: still no mark');
  pg.M.markLoadStart(NOW+700_000,l,s);await tick();assert.equal(marks(l).length,1,'(m) Play: marked again');assert.equal(l.getItem(P.PB_LOADING_KEY),'B1','(m) pre-built mark back');
  pg.M.clearLoading(l);await tick();assert.equal(locks.size,0);}
 // (n) fastload-2 fix (verify B2 / d''): the TITLE's own warm is idle until Play: no page mark, no lock, the pre-built mark only stashed,
 //     building or parked, visible or hidden: a death then is NOT a load death (level 0, no pre-built mark left = no 'died'); Play writes
 //     both marks at the tap and a death after it counts once. A pre-built mark written while the page is hidden is stashed too.
 for(const parked of [false,true])for(const hidden of [false,true]){const tag=`(n) title warm ${parked?'parked':'building'}${hidden?' hidden':''}`;
  const locks=new Set(),l=lsStore(),s=memStore(),pg=pageModule(locks);pg.M.markIdleLoad(l,s);if(hidden)pg.hide();pg.M.writePbLoading('B1|t|1|p',l);if(parked)pg.M.parkLoading();if(hidden)pg.show(),pg.hide();await tick();
  assert.equal(marks(l).length,0,tag+': no load mark');assert.equal(locks.size,0,tag+': no lock');assert.equal(l.getItem(P.PB_LOADING_KEY),null,tag+': no pre-built mark');assert.equal(pg.M.loadIdle(),true);
  crashBoot(l,NOW,s);assert.equal(lvl(l),0,tag+', killed, same tab reopens: level 0');crashBoot(l,NOW+600_000,memStore());assert.equal(lvl(l),0,tag+': another tab: level 0');
  if(hidden)pg.show();pg.M.markLoadStart(NOW,l,s);await tick();assert.equal(marks(l).length,1,tag+' then Play: marked at the tap');assert.equal(l.getItem(P.PB_LOADING_KEY),'B1|t|1|p',tag+' then Play: pre-built mark written');
  crashBoot(l,NOW+1000,s);assert.equal(lvl(l),1,tag+' then Play, killed: counted');crashBoot(l,NOW+2000,s);assert.equal(lvl(l),1,'... once');pg.M.clearLoading(l);}
 {const locks=new Set(),l=lsStore(),s=memStore(),pg=pageModule(locks);pg.M.markLoadStart(NOW,l,s);pg.hide();pg.M.writePbLoading('B1|t|1|p',l);
  assert.equal(l.getItem(P.PB_LOADING_KEY),null,"(d'') a counted load decides 'packs' while hidden: not written");crashBoot(l,NOW+1000,s);assert.equal(lvl(l),0,"(d'') killed while hidden: not counted");
  pg.show();assert.equal(l.getItem(P.PB_LOADING_KEY),'B1|t|1|p','shown again: written');pg.M.clearLoading(l);}
 {const locks=new Set(),l=lsStore(),s=memStore(),pg=pageModule(locks);pg.hide();pg.M.writePbLoading('B1|t|1|p',l);assert.equal(l.getItem(P.PB_LOADING_KEY),null,'a return warm (no load mark) hidden: stashed');
  pg.show();assert.equal(l.getItem(P.PB_LOADING_KEY),'B1|t|1|p','... and written once shown (as before for a visible one)');pg.M.writePbLoading('B2',l);pg.M.dropPbStash();assert.equal(l.getItem(P.PB_LOADING_KEY),'B2','visible: written at once');}
 // (iv) level 2 only for two deaths within CRASH_PAIR_MS; a stable load drops one level; CRASH_CLEAR_MS clears it
 {const l=lsStore(),s=memStore();P.markLoading(NOW-10_000,s,l);crashBoot(l,NOW,s);P.markLoading(NOW+60_000,s,l);crashBoot(l,NOW+70_000,s);assert.equal(lvl(l),2,'two deaths 70 s apart: level 2');
  P.markStable(NOW+80_000,s,l);assert.equal(lvl(l),1,'a stable load (STABLE_MS) drops one level');P.markStable(NOW+90_000,s,l);assert.equal(lvl(l),0,'and the next one clears it');assert.equal(l.getItem(P.CRASH_AT_KEY),null);
  P.markLoading(NOW,s,l);crashBoot(l,NOW+5000,s);P.markLoading(NOW+P.CRASH_PAIR_MS+60_000,s,l);crashBoot(l,NOW+P.CRASH_PAIR_MS+65_000,s);assert.equal(lvl(l),1,'two deaths an hour apart: still level 1');P.clearCrashMark(l);}
 // old flags, broken storage, the legacy single flag
 {const l=lsStore(),s=memStore();P.markLoadStart(NOW-P.MARK_MAX_AGE_MS-1,l,s);crashBoot(l,NOW,s);assert.equal(P.crashMarked(l),false,'an old mark is not a crash');assert.equal(marks(l).length,0,'and is dropped');
  l.setItem(P.LOAD_KEY,String(NOW-5000));crashBoot(l,NOW,s);assert.equal(lvl(l),0,'the legacy device-wide flag is never judged');assert.equal(l.getItem(P.LOAD_KEY),null);
  const broken={getItem(){throw new Error('denied');},setItem(){throw new Error('denied');},removeItem(){throw new Error('denied');},get length(){throw new Error('denied');}};crashBoot(broken);assert.equal(P.crashMarked(broken),false,'storage that throws never breaks the page');}
 // step-up guard (option B): a stepping-up mark left over pins 2.0 and is not a load death
 {const l=lsStore(),s=memStore();P.markLoading(NOW-25_000,s,l);P.markSteppingUp(NOW-5000,l,'b1');assert.equal(marks(l).length,0,'stepping up ends the load window');
  crashBoot(l,NOW,s);assert.equal(lvl(l),0,'no crash mark');assert.equal(P.stepUpPinned(NOW,l,'b1'),true,'pinned');assert.equal(l.getItem(P.STEPUP_KEY),null);
  P.markSteppingUp(NOW,l,'b1');crashBoot(l,NOW,s);assert.equal(P.stepUpPinned(NOW,l,'b2'),false,'a new build lifts the pin');
  P.markSteppingUp(NOW,l,'b1');P.clearSteppingUp(l);crashBoot(l,NOW,s);assert.equal(P.stepUpPinned(NOW,l,'b1'),false,'survived 30 s at 3.0: no pin');}
 // a new build clears the crash mark once (crashBuildReset, and the pre-paint boot itself when it knows the build id)
 {const l=lsStore(),s=memStore();P.markLoading(NOW-10_000,s,l);crashBoot(l,NOW,s);assert.equal(P.crashMarked(l),true);
  P.crashBuildReset(l,'b1');assert.equal(P.crashMarked(l),false,'first sight of build b1: fresh try');
  P.markLoading(NOW-10_000,s,l);crashBoot(l,NOW,s);P.crashBuildReset(l,'b1');assert.equal(P.crashMarked(l),true,'same build: the mark stays');
  P.crashBuildReset(l,'b2');assert.equal(P.crashMarked(l),false,'next build: fresh try again');P.crashBuildReset(l,'');assert.equal(l.getItem(P.CRASH_BUILD_KEY),'b2','no build id: nothing changes');}
 // (v) graphics: no penalty while the pre-built island is the next try; the raw level once it is not
 {const l=lsStore(),s=memStore();P.markLoading(NOW-10_000,s,l);crashBoot(l,NOW,s);assert.equal(P.graphicsCrashLevel(l),1,'no lighter path registered: raw level');
  let pb=true;P.registerLighterPath(()=>pb);assert.equal(P.graphicsCrashLevel(l),0,'(v) pre-built next: normal graphics');pb=false;assert.equal(P.graphicsCrashLevel(l),1,'(v) pre-built died / unavailable: the crash settings');P.registerLighterPath(null);P.clearCrashMark(l);}
 console.log("play-resume: crash-mark rows ok");

 // title-warm guard (Dec 1 2026): a page killed during the TITLE's own warm switches the title warm off for this build, and touches nothing else
 {const tw=l=>[...l.d.keys()].filter(k=>k.startsWith(P.TW_PREFIX));
  // died: started, killed (no events; the browser frees the dead page's lock), the same tab reloads
  {const locks=new Set(),l=lsStore(),s=memStore(),pg=pageModule(locks);pg.M.markIdleLoad(l,s);pg.M.markTitleWarmStart(NOW-20_000,l,s,'B1');await tick();
   assert.equal(tw(l).length,1,'title warm: a title-warm mark');assert.equal(locks.size,1,'its own Web Lock');assert.equal(marks(l).length,0,'no load mark');
   locks.clear();crashBoot(l,NOW,s);const pg2=pageModule(locks);const n=await pg2.M.judgeTitleWarm(NOW,l,s,'B1');
   assert.equal(n,1,'killed during the title warm: title warm OFF for this build');assert.equal(pg2.M.titleWarmOffCount(l,'B1'),1);assert.equal(tw(l).length,0,'mark consumed');
   assert.equal(lvl(l),0,'crash level 0');assert.equal(P.graphicsCrashLevel(l),0,'sharpness normal');assert.equal(l.getItem('fi2-pb-fail-v1'),null,'no pre-built failure');assert.equal(s.getItem(P.DIED_KEY),null,'no death counted');
   assert.equal(await pg2.M.judgeTitleWarm(NOW+1000,l,s,'B1'),1,'stays off (n >= 1), not counted twice');
   pg2.M.markLoading(NOW+2000,s,l);await tick();assert.equal(marks(l).length,1,'the load after Play runs as on live');pg2.M.markStable(NOW+70_000,s,l);assert.equal(lvl(l),0);
   assert.equal(pg2.M.titleWarmOffCount(l,'B2'),0,'a new build id: on again');assert.equal(l.getItem(P.TW_OFF_KEY),null,'old record cleared');}
  // a second tab (fresh heartbeat) and a duplicated tab (copied sessionStorage, the page alive: lock held) during a title warm: not counted
  for(const round of [1,2]){const locks=new Set(),l=lsStore(),s=memStore(),pg=pageModule(locks);pg.M.markTitleWarmStart(NOW-3000,l,s,'B1');await tick();
   assert.equal(await pageModule(locks).M.judgeTitleWarm(NOW,l,memStore(),'B1'),0,`second tab #${round}: not counted`);assert.equal(tw(l).length,1,'mark left for its own page');
   assert.equal(await pageModule(locks).M.judgeTitleWarm(NOW,l,memStore(Object.fromEntries(s.d)),'B1'),0,`duplicated tab #${round}: not counted (lock held)`);assert.equal(tw(l).length,1,'mark given back');
   assert.equal(l.getItem(P.TW_OFF_KEY),null,'title warm stays on');pg.M.clearTitleWarm();await tick();assert.equal(locks.size,0);}
  // finished + TW_SETTLE_MS alive: the mark goes, so a later kill on the title is not counted
  {const T=[];const locks=new Set(),l=lsStore(),s=memStore(),pg=pageModule(locks,{setTimeout:(f,ms)=>{T.push({f,ms});return T.length;},clearTimeout:()=>{}});
   pg.M.markTitleWarmStart(NOW-30_000,l,s,'B1');await tick();pg.M.markTitleWarmDone();assert.equal(tw(l).length,1,'just finished: still marked (the peak)');assert.equal(T[0].ms,P.TW_SETTLE_MS);
   T[0].f();await tick();assert.equal(tw(l).length,0,'10 s alive after finishing: mark gone');assert.equal(locks.size,0,'lock released');
   locks.clear();assert.equal(await pageModule(locks).M.judgeTitleWarm(NOW,l,s,'B1'),0,'a later kill on the title: not counted');}
  // hidden during the warm then killed: not counted; shown again re-marks; pagehide removes it
  {const locks=new Set(),l=lsStore(),s=memStore(),pg=pageModule(locks);pg.M.markTitleWarmStart(NOW-20_000,l,s,'B1');await tick();pg.hide();await tick();
   assert.equal(tw(l).length,0,'hidden: no mark');assert.equal(locks.size,0,'hidden: no lock');assert.equal(await pageModule(locks).M.judgeTitleWarm(NOW,l,s,'B1'),0,'hidden then killed: not counted');
   pg.show();await tick();assert.equal(tw(l).length,1,'shown again: marked');pg.pagehide();await tick();assert.equal(tw(l).length,0,'pagehide: no mark');assert.equal(locks.size,0);
   assert.equal(await pageModule(locks).M.judgeTitleWarm(NOW,l,s,'B1'),0,'reload / navigation: not counted');}
  // another build's mark is dropped, not counted; another tab's stale mark counts
  {const locks=new Set(),l=lsStore(),s=memStore(),pg=pageModule(locks);pg.M.markTitleWarmStart(NOW-60_000,l,s,'B0');await tick();locks.clear();
   assert.equal(await pageModule(locks).M.judgeTitleWarm(NOW,l,s,'B1'),0,'a mark of another build: not counted');assert.equal(tw(l).length,0);
   const pg3=pageModule(locks);pg3.M.markTitleWarmStart(NOW-60_000,l,s,'B1');await tick();locks.clear();
   assert.equal(await pageModule(locks).M.judgeTitleWarm(NOW,l,memStore(),'B1'),1,'another tab, heartbeat stale, lock gone: counted');}
 }
})().catch(e=>{console.error(e);process.exit(1);});
// Nov 30 2026 (audit/RIDE-RELOAD-NOV30.md): a leave fires pagehide, THEN a hidden visibilitychange (measured in Chrome). The hidden
// event must not re-mark the page as playing, or every deliberate leave reads as a died page ('reload' on the next plain /play).
{const s=memStore();P.markPlaying(NOW,s);P.markLeft(NOW+1,s);P.markVisible(true,NOW+2,s);
 assert.equal(P.readMark(s).left,NOW+1,'the hidden event after pagehide keeps left');
 assert.equal(P.resumeKind(P.readMark(s),'navigate',NOW+3),null,'a link / typed /play after a room trip is not a resume');
 assert.equal(P.resumeKind(P.readMark(s),'reload',NOW+3),null,'the player\'s own reload is not counted as a died page');
 P.markVisible(false,NOW+4,s);assert.equal(P.readMark(s).left,undefined,'shown again (back-forward cache): playing again');}
// wiring
const root=read('lib/rootView.ts'),cfg=read('next.config.mjs'),town=read('components/Town.tsx'),upd=read('lib/buildUpdate.ts');
assert.match(root,/ROOT_VIEW_BOOT=MU_BOUNCE_BOOT\+'if\(!fiMB\)\{'\+CRASH_BOOT\+RESUME_BOOT\+/,'ROOT_VIEW_BOOT runs the crash mark, then the resume check');assert.match(read('lib/rootViewState.ts'),/'resume'/,'GAME_FROM has resume');
assert.match(cfg,/arcade\|konbini\|museum\|shop\|resume/,'next.config rewrites from=resume to /island-return');
for(const re of [/markLoading\(\);\n[^\n]*\n\s*const warm=takeWarmIsland\(\)/,/markStable\(\)/,/clearCrashMark\(\)/,/markLeft\(\);clearSteppingUp\(\)/,/removeEventListener\('visibilitychange',onHiddenLoad\);clearLoading\(\)/,/markSteppingUp\(\);stepUpSharp\(\);motionResolution\.setTier/,/motionResolution\.settled\(t\)/,/blockStepUp\(\)/,/markPlaying\(/,/markLeft\(/,/takeResumeKind\(/,/webglcontextlost/,/webglcontextrestored/,/countStability\('ctxlost'\)/,/countStability\('ctxcard'\)/,/data-gl-lost/])assert.match(town,re,`Town: ${re}`);
assert.match(upd,/markUpdateReload\(\)/,'the update reload comes straight back in');
assert.match(town,/addEventListener\('visibilitychange',onVis\)/,'Town re-marks on visibility through markVisible');
assert.match(town,/const onVis=\(\)=>\{[^}]*markVisible\(document\.hidden\)/,'onVis passes the hidden state');
assert.doesNotMatch(town,/addEventListener\('visibilitychange',beat\)/,'no unconditional re-mark on a hidden event');
assert.match(town,/const selectRide=\(mode:TravelMode\)=>\{if\(!Object\.hasOwn\(TRAVEL_MODES,mode\)\)return;/,'an unknown ride id is ignored, not a crash');
assert.match(cfg,/process\.env\.FI_LOCAL_BUILD_ID = `local-/,'one local build id for the client bundle and /api/build-id');
assert.doesNotMatch(cfg,/\|\| `local-\$\{Date\.now\(\)/,'no per-worker Date.now() build id');
const cid=read('lib/analytics/countIds.ts');
assert(cid.includes('...STABILITY_IDS.flatMap(e=>STABILITY_DEVICES.map(d=>`ks:${e}_${d}`))'),'ks: ids are in FIXED_COUNT_IDS');
for(const e of ['reload','update','back','ctxlost','ctxback','ctxcard']){assert.match(read('lib/analytics/countNames.ts'),new RegExp(`\\['${e}',`),`event ${e}`);assert.match(cid,new RegExp(`STABILITY_IDS:readonly string\\[\\]='[^']*\\b${e}\\b`),`id ${e}`);}
assert.match(cid,/STABILITY_DEVICES=\['iphone','ipad','phone','tablet','desktop'\]/);
assert.match(read('lib/analytics/daily.ts'),/addLabels\('ks:',STABILITY_COUNT_ROWS\)/,'labels');
assert.doesNotMatch(read('lib/analytics/stabilityEvents.ts'),/userAgent\)?\s*\)?\s*\+|sessionStorage|localStorage/,'no identifiers in the counter');
const pre=read('components/root/islandPreload.ts');
assert.match(pre,/if\(\(intent==='returning'\|\|intent==='title'\)&&crashMarked\(\)\)return;/,'no warm behind the title on a crash-marked device');assert.match(pre,/markLoadStart\(\)/,'the warm marks the load');assert.match(pre,/warm=null;clearLoading\(\)/);
assert.match(pre,/w\.parked=true;parkLoading\(\)/,'fl_title: a built title warm parks its load mark');assert.match(pre,/if\(mode==='eager'&&\(warm\.parked\|\|!warm\.marked\)\)\{warm\.parked=false;warm\.marked=true;markLoadStart\(\);if\(warm\.title\)clearTitleWarm\(\);\}/,'Play marks a parked or idle (title) warm (and drops the title-warm mark)');assert.match(pre,/if\(w\.title\)\{markIdleLoad\(\);markTitleWarmStart\(\);\}else\{w\.marked=true;markLoadStart\(\);\}/,'the title warm starts idle (no load mark), with its own title-warm mark');
console.log('play-resume: ok');
