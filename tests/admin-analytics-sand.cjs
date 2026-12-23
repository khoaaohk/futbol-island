#!/usr/bin/env node
// Admin analytics: the sand castles (Dec 22 2026). The sc: ids; one visit driven through the REAL tracker (tracker.ts) on a fake
// browser: active time only, hidden and idle time left out, ends at Done and at page close, nothing counted twice, no extra request;
// the ingest keeps the ids; the report maths, the daily series and the section (data, empty, before counting).
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..');process.chdir(ROOT);
const {createLoader}=require('./summit-harness.cjs');
const read=f=>fs.readFileSync(f,'utf8');
let passed=0;const ok=(name,fn)=>{try{fn();passed++;}catch(e){console.error('FAIL',name);throw e;}};
const css=new Proxy({},{get:(_,k)=>typeof k==='string'?k:undefined});
const L=createLoader({'admin.module.css':css,'SandSection.module.css':css,'IslandTravelMap.module.css':css,'regionNames.json':{default:require('../lib/analytics/regionNames.json')}});
const K=L('lib/analytics/countIds.ts'),SPOTS=L('lib/sand/sandSpots.ts').SAND_SPOTS,R=L('lib/analytics/sandReport.ts'),C=L('lib/analytics/core.ts');
const near=(a,b,d,m)=>assert(Math.abs(a-b)<=d,`${m}: ${a} vs ${b}`);

/** The tracker on a fake phone tab standing on the beach, and a stand-in for the sand room. */
function rig(){
 const load=createLoader(),T=load('lib/analytics/tracker.ts'),E=load('lib/analytics/sandEvents.ts');
 const ls={},timers=new Map(),store={},sent=[];let id=0,t=0;
 const w={location:{hostname:'futbolisland.app',pathname:'/play',search:''},addEventListener:(k,f)=>{(ls[k]??=[]).push(f);},removeEventListener:(k,f)=>{ls[k]=(ls[k]||[]).filter(x=>x!==f);},
  setTimeout:(f,ms)=>{timers.set(++id,{f,at:t+ms});return id;},clearTimeout:i=>{timers.delete(i);}};
 const d={visibilityState:'visible',referrer:'',addEventListener:w.addEventListener,removeEventListener:w.removeEventListener};
 const tr=T.startTracker({window:w,document:d,navigator:{sendBeacon:(u,b)=>{sent.push(JSON.parse(b));return true;}},storage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}},now:()=>t,random:k=>new Uint8Array(k).map((_,i)=>i*7)});
 tr.pageview('/play');T.islandFrame(-10,117,'walk',()=>'palm_coast');
 const adv=ms=>{const end=t+ms;for(;;){const due=[...timers].filter(([,x])=>x.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!due)break;t=due[1].at;timers.delete(due[0]);due[1].f();}t=end;};
 const fire=(k)=>{for(const f of ls[k]||[])f({type:k});};
 const views=new Set(),built=new Set();let view={phase:'in',charging:false,rest:0};
 const room=spotId=>({spotId,get view(){return view;},subscribe:f=>{views.add(f);return()=>views.delete(f);},onBuilt:f=>{built.add(f);return()=>built.delete(f);}});
 const total=()=>{const o={e:0,pl:0,ac:0,k:{}};for(const b of sent.filter(x=>x.t==='beat')){o.e+=b.e||0;for(const v of Object.values(b.pl||{}))o.pl+=v;for(const v of Object.values(b.ac||{}))o.ac+=v;for(const [i,n] of Object.entries(b.k||{}))o.k[i]=(o.k[i]||0)+n;}return o;};
 return {E,sent,total,views,built,room,adv,fire,set:p=>{view={...view,...p};for(const f of [...views])f();},make:w=>{for(const f of [...built])f(w);},
  play:s=>{for(let i=0;i<s;i++){fire('pointerdown');adv(1000);}},show:v=>{d.visibilityState=v?'visible':'hidden';fire('visibilitychange');},close:()=>{fire('pagehide');d.visibilityState='hidden';fire('visibilitychange');}};
}
const secs=(k,p='palm_coast')=>R.sandSeconds(k,p);
const bands=(k,p='palm_coast')=>K.SAND_LEN_BANDS.filter(b=>k[K.sandId(p,b[0])]).map(b=>b[0]);

ok('ids: the eight places of the game, well-formed, allowlisted, no other',()=>{
 assert.deepEqual([...K.SAND_PLACES],SPOTS.map(s=>s.id.replace(/-/g,'_')),'same places, same order as the game');
 assert.equal(new Set(K.SAND_COUNT_IDS).size,1+8*K.SAND_EVENTS.length);
 for(const id of K.SAND_COUNT_IDS){assert(K.isCountId(id),id);assert.match(id,K.COUNT_KEY_RE);assert.equal(K.FIXED_COUNT_IDS.filter(x=>x===id).length,1,id);}
 for(const id of ['sc:moon_open','sc:palm_coast_name','sc:palm-coast_open','sc:palm_coast_open:3'])assert(!K.isCountId(id),id);
 const beat=C.validateEvent(JSON.stringify({v:1,t:'beat',s:'AAAAAAAAAAAAAAAAAAAAAA',p:'/play',e:1000,a:{island:1000},n:0,k:{'sc:palm_coast_open':1}}));assert(beat.ok,JSON.stringify(beat));
 const kept=C.clampCounts({'sc:palm_coast_open':1,'sc:moon_open':1});assert.deepEqual({...kept},{'sc:palm_coast_open':1});
});
ok('a visit: seconds, waves, pieces and one length; Done ends it; total and place time stay whole',()=>{
 const x=rig();x.play(30);x.E.watchSand(x.room('palm-coast'));x.set({phase:'play'});x.play(200);
 x.make('wall');x.make('tower');for(const w of ['smooth','move','undo','reset'])x.make(w);
 x.set({charging:true});x.set({charging:false,rest:8});x.set({rest:0});x.set({charging:true});x.set({charging:false});// the second was taken away
 x.set({phase:'out'});assert.equal(x.views.size+x.built.size,0,'nothing listens after Done');
 x.play(60);x.make('wall');x.close();const o=x.total(),k=o.k;
 near(secs(k),200,1,'building seconds');assert.equal(k['sc:open'],1);assert.equal(k['sc:palm_coast_open'],1);
 assert.equal(k['sc:palm_coast_build'],2);assert.equal(k['sc:palm_coast_wave'],1);assert.deepEqual(bands(k),['len_5m']);
 near(o.e,290_000,1500,'total play time once');near(o.ac,o.e,50,'activity split adds up to it');near(o.pl,290_000,6500,'the beach keeps its minutes');
});
ok('hidden and idle time are left out; a tab killed while hidden keeps its seconds',()=>{
 const x=rig();x.E.watchSand(x.room('sandbar'));x.play(40);x.show(false);
 near(secs(x.total().k,'sandbar'),40,1,'sent on hide');x.adv(600_000);x.show(true);x.play(20);x.adv(240_000);x.fire('pointerdown');x.set({phase:'out'});x.close();
 const k=x.total().k;near(secs(k,'sandbar'),40+20+60,2,'10 min hidden and 3 of 4 idle minutes are not building');assert.equal(k['sc:sandbar_open'],1);assert.deepEqual(bands(k,'sandbar'),['len_3m']);
});
ok('page close ends it once, before the last beat; Done or closing again adds nothing',()=>{
 const x=rig(),end=x.E.watchSand(x.room('summit'));x.play(75);x.close();
 let k=x.total().k;near(secs(k,'summit'),75,1,'seconds');assert.deepEqual(bands(k,'summit'),['len_3m']);
 end();end();x.show(true);x.play(5);x.close();k=x.total().k;near(secs(k,'summit'),75,1,'no more after the end');assert.equal(bands(k,'summit').length,1);assert.equal(k['sc:summit_len_3m'],1);
});
ok('no request of its own: the same beats with and without a castle open',()=>{
 const run=castle=>{const x=rig();if(castle)x.E.watchSand(x.room('palm-coast'));for(let i=0;i<10;i++){x.play(60);x.make('wall');}x.close();return x.sent.length;};
 assert.equal(run(true),run(false));
 const src=read('lib/analytics/sandEvents.ts').replace(/\/\*[\s\S]*?\*\//g,'');assert(!/fetch|sendBeacon|Storage|setTimeout|setInterval|requestAnimationFrame/.test(src));
 const x=rig();x.E.watchSand(x.room('moon'));x.play(3);x.close();assert(!Object.keys(x.total().k).some(i=>i.startsWith('sc:')),'an unknown place is not counted');
});

const counts={'sc:open':7,'sc:palm_coast_open':4,'sc:palm_coast_min':12,'sc:palm_coast_sec10':3,'sc:palm_coast_sec1':4,'sc:palm_coast_len_3m':2,'sc:palm_coast_len_5m':2,'sc:palm_coast_wave':9,'sc:palm_coast_build':31,
 'sc:sandbar_open':3,'sc:sandbar_min':20,'sc:sandbar_len_10m':3};
const sessions={'sc:open':5,'sc:palm_coast_open':3,'sc:sandbar_open':3};
ok('report: minutes, visits, people, average, median, rank; all eight places; ranges round the first day',()=>{
 const r=R.buildSand({counts,countSessions:sessions},{from:'2026-12-21',to:'2026-12-25'});
 assert.equal(r.status,'ok');assert(r.partial);assert.equal(r.rows.length,8);assert.deepEqual(r.rows.slice(0,2).map(x=>x.id),['sandbar','palm_coast']);
 const p=r.rows[1];assert.equal(p.seconds,754);assert.equal(p.visits,4);assert.equal(p.people,3);assert.equal(p.avgSec,188.5);assert.equal(p.medianSec,180);assert.equal(p.place,'South Beach');assert.equal(p.title,'High line');
 assert.equal(r.totals.seconds,1954);assert.equal(r.totals.visits,7);assert.equal(r.totals.people,5,'a tab at two beaches is one');
 const z=r.rows[7];assert.deepEqual([z.seconds,z.visits,z.people,z.avgSec,z.medianSec],[0,0,0,null,null]);
 assert.equal(R.buildSand({counts:{},countSessions:{}},{from:'2026-12-01',to:'2026-12-07'}).status,'not_yet');assert.equal(R.buildSand({counts:{},countSessions:{}},{from:'2026-12-23',to:'2026-12-24'}).status,'empty');
});
ok('daily layer: the same totals, not tracked before the first day; the dashboard keeps them',()=>{
 const D=L('lib/analytics/daily.ts'),DB=L('lib/analytics/dashboard.ts');
 const roll=(day,c,s)=>({...C.emptyRollup?.(day),day,visitors:9,sessions:9,pageviews:9,bounces:0,engagedMs:9e6,hist:[],dims:{},areaMs:{},placeMs:{},placeSessions:{},activityMs:{},cells:{},counts:c,countSessions:s,flags:{}});
 const layer=D.buildDailyLayer({rollups:[roll('2026-12-21',{},{}),roll('2026-12-22',{},{}),roll('2026-12-23',counts,sessions)],from:'2026-12-21',to:'2026-12-23',today:'2026-12-24'});
 const T=k=>D.totalOf(D.seriesByKey(layer,k)).value;
 near(T('sand.minutes.all'),1954/60,1e-6,'minutes');assert.equal(T('sand.visits.all'),7);assert.equal(T('sand.people.all'),5);near(T('sand.avg_seconds.all'),1954/7,1e-6,'average');near(T('sand.minutes.sandbar'),20,1e-6,'sandbar');
 assert.equal(D.seriesByKey(layer,'sand.minutes.all').points[0].value,null,'not tracked, not 0');
 for(const m of ['minutes','visits','people','avg_seconds'])assert(DB.DASH_KEYS.includes(`sand.${m}.all`),m);
});
ok('the section: rows with names and 0s, the note, empty and before counting; wired',()=>{
 const React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),S=L('app/admin/SandSection.tsx');
 const html=(c,s,from,to)=>renderToStaticMarkup(React.createElement(S.default,{report:{sand:R.buildSand({counts:c,countSessions:s},{from,to})}}));
 const h=html(counts,sessions,'2026-12-21','2026-12-25');assert.equal((h.match(/data-sand-place=/g)||[]).length,8);
 for(const s of SPOTS){assert(h.includes(s.title),s.title);assert(h.includes(s.place));}
 for(const want of ['Counted since Dec 23, 2026','<b>20</b> min','<b>13</b> min','<b>0</b> min','3 min 09 s'])assert(h.includes(want),want);
 const e=html({},{},'2026-12-23','2026-12-24');assert(e.includes('Nobody has opened a sand castle')&&(e.match(/data-sand-place=/g)||[]).length===8);
 assert(html({},{},'2026-12-01','2026-12-02').includes('before counting began'));
 assert.equal(S.fmtMin(0),'0');assert.equal(S.fmtMin(20),'0.3');assert.equal(S.fmtMin(2),'0.1');assert.equal(S.fmtMin(3600),'60');
 assert(read('lib/analytics/report.ts').includes('report.sand=buildSand(merged,range)'));const isle=read('lib/sand/sandIsland.ts');assert(isle.includes('endCount=watchSand(room)')&&isle.includes('gone=true;endCount();'));
 assert(read('app/admin/AnalyticsDashboard.tsx').includes('data-metric="engagement.sand"'));
});
console.log(`admin-analytics-sand: ${passed} groups passed`);
