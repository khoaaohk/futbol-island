#!/usr/bin/env node
// GLOBE-1 (Dec 18 2026, owner: "make sure the numbers for the globe are updated with every visit"). Pins:
// (1) the endpoint (lib/town/stadium2/globe/globeServe.ts): short public cache headers, 503 + no-store without a store, frozen days PLUS
//     the unfrozen days up to today (live from raw rows), a new visit today shows in the next answer once the memo (15 s) has passed,
//     no day counted twice (a day both frozen and computed counts once; legacy days only fill gaps), privacy rules unchanged;
// (2) the client refresh rule (globeRefresh.ts): one ask on open, <= 1 per 60 s while open, none when closed, none after close;
//     unchanged numbers do not count as new; (3) lazy: globeRefresh is reached only from the lazy globe chunk.
// Run: node tests/stadium2-globe-live.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const {makeLoader,base}=require('./lib/s2load.cjs');
let failed=0;const tests=[];const ok=(n,f)=>tests.push([n,f]);
const load=makeLoader({on:false}),S=load('lib/town/stadium2/globe/globeServe.ts'),R=load('lib/town/stadium2/globe/globeRefresh.ts'),D=load('lib/town/stadium2/globe/globeData.ts');
const C=load('lib/analytics/core.ts');

// a day's rollup: n different players from country `c` (and region `r`), `g` games
const day=(d,n,c='US',r='US-CA',g=0)=>({day:d,visitors:n,counts:g?{'gp:p_kick':g}:{},areaMs:{island:n*60000},dims:{country:{[c]:{s:n,v:n}},region:{[r]:{s:n,v:n}}}});
function fakeStore({frozen=[],legacy=[],live=[],liveThrows=false}={}){const calls={rollups:0,legacy:0,live:[]};
 return {calls,
  async rollups(a,b){calls.rollups++;return frozen.filter(r=>r.day>=a&&r.day<=b);},
  async legacyRollups(a,b){calls.legacy++;return legacy.filter(r=>r.day>=a&&r.day<=b);},
  async computeDays(a,b){calls.live.push([a,b]);if(liveThrows)throw new Error('rpc');return live().filter(r=>r.day>=a&&r.day<=b);}};}
const NOW=Date.parse('2026-12-18T20:00:00Z'),TODAY=C.pacificDay(NOW);

ok('headers: public, browsers 0, CDN s-maxage 30 + stale-while-revalidate 15 (an answer <= ~60 s behind with the 15 s memo); 503 + no-store without a store',async()=>{
 S.resetGlobeMemo();const r=await S.serveGlobe(fakeStore({frozen:[day('2026-12-15',10)],live:()=>[]}),NOW);
 assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'public, max-age=0, s-maxage=30, stale-while-revalidate=15');assert.equal(r.headers.get('x-robots-tag'),'noindex');
 const m=/s-maxage=(\d+), stale-while-revalidate=(\d+)/.exec(S.GLOBE_CACHE.header);assert.ok(S.GLOBE_CACHE.memoMs/1000+ +m[1]+ +m[2]<=60,'worst-case age <= 60 s');
 S.resetGlobeMemo();const u=await S.serveGlobe(null,NOW);assert.equal(u.status,503);assert.equal(u.headers.get('cache-control'),'no-store');
 S.resetGlobeMemo();const e=await S.serveGlobe({async rollups(){throw new Error('db');},async legacyRollups(){return [];},async computeDays(){return [];}},NOW);assert.equal(e.status,503);assert.equal(e.headers.get('cache-control'),'no-store');});

ok('live days: frozen up to the last frozen day + computed from the day after it to TODAY; a new visit today shows once the memo passes',async()=>{
 let todayN=4;const st=fakeStore({frozen:[day('2026-12-14',20),day('2026-12-15',10)],live:()=>[day('2026-12-16',5),day('2026-12-17',5),day(TODAY,todayN)]});
 S.resetGlobeMemo();const a=await (await S.serveGlobe(st,NOW)).json();
 assert.deepEqual(st.calls.live,[['2026-12-16',TODAY]]);assert.equal(a.totals.days,5);assert.equal(a.totals.players,40/* 20+10+5+5+4=44 -> 40 */);
 todayN=6;const same=await (await S.serveGlobe(st,NOW+S.GLOBE_CACHE.memoMs-1)).json();assert.equal(same.totals.players,40,'memo holds within 15 s');
 const b=await (await S.serveGlobe(st,NOW+S.GLOBE_CACHE.memoMs)).json();assert.equal(b.totals.players,45,'46 -> 45: the new visits are in');
 assert.equal(st.calls.live.length,2,'one live computation per memo period');});

ok('no double count: a day both frozen and computed counts once; legacy days only fill days the main table lacks; reload = same player-day (the rollup counts distinct visitor hashes a day)',async()=>{
 const st=fakeStore({frozen:[day('2026-12-15',10),day('2026-12-16',10)],legacy:[day('2026-10-07',50),day('2026-12-15',999)],live:()=>[day('2026-12-16',10),day(TODAY,5)]});
 S.resetGlobeMemo();const rows=await S.globeRows(st,NOW);const days=rows.map(r=>r.day);assert.equal(new Set(days).size,days.length,'a day twice: '+days);
 assert.equal(JSON.stringify([...days].sort()),JSON.stringify(['2026-10-07','2026-12-15','2026-12-16',TODAY].sort()));assert.equal(rows.reduce((s,r)=>s+r.visitors,0),75);
 const sql=fs.readFileSync(path.join(base,'supabase/migrations/20261012_admin_pacific_time.sql'),'utf8');
 assert.ok(/insert into analytics_daily_pt \(day, data\) values \(d, analytics_pt_day_rollup\(d\)\)/.test(sql)&&/analytics_pt_day_rollup\(d::date\)/.test(sql),'the live days and the frozen days come from the same SQL');
 assert.ok(/'visitors',\s+\(select count\(distinct visitor_hash\)/.test(sql),'visitors = distinct visitor hashes a day');});

ok('live window: never before the raw window (13 Pacific days); nothing frozen yet = the whole raw window; a failing live call still answers the frozen days',async()=>{
 const st=fakeStore({frozen:[day('2026-11-01',10)],live:()=>[]});await S.globeRows(st,NOW);assert.deepEqual(st.calls.live,[[C.addDays(TODAY,-(C.RETENTION_DAYS-1)),TODAY]]);
 const st2=fakeStore({frozen:[],live:()=>[day(TODAY,7)]});const r2=await S.globeRows(st2,NOW);assert.equal(r2.length,1);
 S.resetGlobeMemo();const st3=fakeStore({frozen:[day('2026-12-15',10)],liveThrows:true});const r3=await S.serveGlobe(st3,NOW);assert.equal(r3.status,200);assert.equal((await r3.json()).totals.players,10);});

ok('privacy unchanged: today\'s partial day goes through the same aggregateGlobe (a place needs >= 5 different players on ONE day; totals in 5s)',async()=>{
 const st=fakeStore({frozen:[day('2026-12-15',4,'FR','FR-IDF')],live:()=>[day(TODAY,4,'FR','FR-IDF'),day('2026-12-17',3,'JP','JP-13')]});
 S.resetGlobeMemo();const a=await (await S.serveGlobe(st,NOW)).json();assert.equal(a.places.length,0,'4 + 4 on two days never lights France');assert.equal(a.totals.countries,0);assert.equal(a.totals.players%5,0);
 const src=fs.readFileSync(path.join(base,'lib/town/stadium2/globe/globeServe.ts'),'utf8').replace(/\/\/.*$/gm,'').replace(/\/\*[\s\S]*?\*\//g,'');
 assert.ok(!/headers\(|cookies|searchParams|x-forwarded|ip/i.test(src.replace(/import[^\n]*\n/g,'').replace(/Response\.json\([^)]*\)/g,'')),'nothing about the caller is read');});

ok('client rule: one ask on open, <= 1 per 60 s while open, none when closed / after close; open while armed does nothing',()=>{
 let t=0,last=-1e12,asks=[];const timers=new Map();let id=0;
 const ref=R.globeRefresher({ask:()=>{asks.push(t);last=t;},now:()=>t,last:()=>last,set:(f,ms)=>{const k=++id;timers.set(k,{f,at:t+ms});return k;},clear:k=>timers.delete(k)});
 const run=until=>{for(;;){let next=null;for(const [k,v] of timers)if(v.at<=until&&(!next||v.at<next[1].at))next=[k,v];if(!next)break;timers.delete(next[0]);t=next[1].at;next[1].f();}t=until;};
 ref.open();assert.deepEqual(asks,[0],'one ask on open');ref.open();ref.open();assert.equal(asks.length,1);assert.equal(timers.size,1,'one timer');
 run(10*60_000);assert.equal(asks.length,11,'10 minutes open = 1 + 10 asks');for(let i=1;i<asks.length;i++)assert.ok(asks[i]-asks[i-1]>=60_000);
 ref.close();assert.equal(timers.size,0);assert.ok(!ref.armed);const n=asks.length;run(60*60_000);assert.equal(asks.length,n,'none while closed');
 // a re-open 20 s after an ask waits the rest of the minute
 last=t-20_000;ref.open();assert.equal(asks.length,n,'not due yet');run(t+39_999);assert.equal(asks.length,n);run(t+1);assert.equal(asks.length,n+1);ref.close();
 assert.ok(R.globeFetchDue(60_000,0)&&!R.globeFetchDue(59_999,0));});

ok('client: unchanged numbers are not new data (no atlas repaint / points rebuild); a changed total is',()=>{
 const a=D.cleanSnapshot({updatedAt:'x',totals:{players:10,countries:1,days:3},places:[{lat:1,lon:2,n:5}]}),b={...a,updatedAt:'y'},c={...a,totals:{...a.totals,players:15}};
 assert.ok(R.sameGlobeNumbers(a,b));assert.ok(!R.sameGlobeNumbers(a,c));assert.ok(!R.sameGlobeNumbers(null,a));});

ok('wiring: globe.ts asks on mount via globeFetchDue, refreshes only through the panel-open refresher, unsubscribes + clears on dispose; no-store fetches; globeRefresh only in the lazy chunk',()=>{
 const G=fs.readFileSync(path.join(base,'lib/town/stadium2/globe/globe.ts'),'utf8');
 assert.ok(/globePanel\.subscribe\(\(\)=>\{if\(gone\)return;if\(globePanel\.get\(\)\)refresher\.open\(\);else refresher\.close\(\);\}\)/.test(G));
 assert.ok(/dispose\(\)\{gone=true;/.test(G)&&/unPanel\(\);refresher\.close\(\);[^]*?globePanel\.close\(\);\}\};\}/.test(G));assert.ok(!/setInterval/.test(G),'no interval');
 assert.ok(/if\(!sameGlobeNumbers\(s,data\)\)data=s;/.test(G));assert.ok(!/cache:'default'/.test(G));
 const {execSync}=require('child_process');const users=execSync("git grep -l globeRefresh -- app components lib",{cwd:base,encoding:'utf8'}).trim().split('\n').sort();
 assert.ok(users.includes('lib/town/stadium2/globe/globe.ts'));
 for(const f of users)assert.ok(/stadium2\/globe\//.test(f),'only the lazy globe chunk: '+f);});

(async()=>{for(const [n,f] of tests){try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}}
 console.log(failed?`\n${failed} FAILED`:'\nall ok');process.exit(failed?1:0);})();
