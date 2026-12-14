#!/usr/bin/env node
// Admin Players list: ranges that include December failed (found Dec 10 2026; owner: "figure out why it's returning errors").
// Cause: analytics_players (20261121_analytics_staff_exclusion.sql) looked up each listed player's counters with correlated
// sub-queries over every counter row (quadratic), ~20 s for December's 14-day window, past the database statement timeout.
//  1. The shape (lib/analytics/day.ts): bad rows are skipped and counted in `skipped`, never a failed list.
//  2. The loader (lib/analytics/dayAdmin.ts): a database error keeps its reason in `detail` (e.g. 57014 statement timeout).
//  3. The SQL (supabase/migrations/20261217_analytics_players_fast.sql) on a throwaway Postgres: the same answer as before for a
//     range crossing Nov -> Dec, an empty range, an oversized counter skipped (the old function errored), and December-sized
//     data (1,540 sessions, ~800 players, ~23,000 beats) answered in under 3 s.
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');
const ROOT=path.resolve(__dirname,'..');process.chdir(ROOT);
const {createLoader}=require('./summit-harness.cjs');
const load=createLoader({regions:{regionName:(c,r)=>r}});
const read=f=>fs.readFileSync(f,'utf8');
const MIGRATION='supabase/migrations/20261217_analytics_players_fast.sql',OK_ROW='OK, players list fast';
const STAFF='supabase/migrations/20261121_analytics_staff_exclusion.sql';
let passed=0;const ok=async(name,fn)=>{try{const r=await fn();if(r!=='skip')passed++;}catch(e){console.error('FAIL',name);throw e;}};

(async()=>{
const D=load('lib/analytics/day.ts'),DA=load('lib/analytics/dayAdmin.ts');

await ok('shapePlayers: a bad row is skipped and counted, the rest still listed',()=>{
 const good={pid:'0123456789ab',first_seen:'2026-11-30T20:00:00Z',last_seen:'2026-12-01T09:00:00Z',sessions:2,days_played:2,seconds:90,
  areas:[{key:'island',seconds:60}],devices:['phone'],countries:['US'],regions:['US-CA'],sources:['direct'],has_code:false,returning:true,
  counts:{balls:1,fish:0},room_switch:{welcome:true}/* a field a newer client / SQL may add */};
 const r=D.shapePlayers({from:'2026-11-30',to:'2026-12-01',players:4,sessions:5,skipped:2,rows:[good,null,'x',[1],{...good,pid:'not-a-pid'}]});
 assert.equal(r.status,'ok');assert.equal(r.rows.length,1);assert.equal(r.rows[0].pid,'0123456789ab');assert.equal(r.rows[0].daysPlayed,2);
 assert.equal(r.skipped,2+4,'the SQL count plus the 4 rows dropped here');
 assert.equal(D.shapePlayers({rows:[good]}).skipped,0);assert.equal(D.emptyPlayers('error').skipped,0);
});

await ok('loadPlayers: a database timeout says why (detail), still a 200-shaped report',async()=>{
 process.env.NEXT_PUBLIC_SUPABASE_URL='https://example.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY='service';
 const timeout=async()=>({ok:false,status:500,text:async()=>JSON.stringify({code:'57014',message:'canceling statement due to statement timeout'})});
 const r=await DA.loadPlayers('2026-11-28','2026-12-11',{fetchImpl:timeout,now:0});
 assert.equal(r.status,'error');assert.equal(r.detail,'57014 canceling statement due to statement timeout');assert.deepEqual(r.rows,[]);
 const thrown=await DA.loadPlayers('2026-11-27','2026-12-11',{fetchImpl:async()=>{throw new Error('socket hang up');},now:0});
 assert.equal(thrown.status,'error');assert.equal(thrown.detail,'socket hang up');
 assert(!JSON.stringify(r).includes('service'),'never the key');
});

await ok('sql: same answer across Nov -> Dec, oversized counter skipped, December-sized data fast',()=>{
 const mig=read(MIGRATION),body=mig.replace(/--.*$/gm,'');
 assert(!/\banalytics_(sessions|beats)\b(?!_)/.test(body.replace(/^[\s\S]*?\$\$([\s\S]*?)\$\$[\s\S]*$/,'$1')),'reads raw rows only through the staff views');
 const bin=n=>{for(const d of (process.env.PATH||'').split(':').concat(['/opt/homebrew/bin','/usr/local/bin','/usr/lib/postgresql/16/bin','/usr/lib/postgresql/15/bin','/usr/lib/postgresql/14/bin'])){const f=path.join(d,n);if(fs.existsSync(f))return f;}return null;};
 const initdb=bin('initdb'),pgctl=bin('pg_ctl'),psqlBin=bin('psql');
 if(process.env.SKIP_PG_TESTS||!initdb||!pgctl||!psqlBin){console.log('  SKIP sql: no local Postgres (initdb/pg_ctl/psql) found');return 'skip';}
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fipgp-')),port=String(40000+(process.pid+2711)%20000),quiet={stdio:['ignore','ignore','pipe']};
 try{
  cp.execFileSync(initdb,['-D',path.join(dir,'data'),'-U','postgres','--auth=trust','-E','UTF8','--locale=C'],quiet);
  cp.execFileSync(pgctl,['-D',path.join(dir,'data'),'-o',`-k ${dir} -p ${port} -c listen_addresses='' -c fsync=off -c TimeZone=UTC`,'-w','-l',path.join(dir,'log'),'start'],quiet);
  const args=['-h',dir,'-p',port,'-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-qAt'];
  const psql=q=>cp.execFileSync(psqlBin,[...args,'-c',q],{encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:64<<20}).trim();
  const runFile=f=>cp.execFileSync(psqlBin,[...args,'-f',f],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim().split('\n').pop();
  psql('create role anon; create role authenticated; create role service_role bypassrls;');
  psql('alter default privileges in schema public grant all on tables to anon, authenticated, service_role; alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;');
  const files=fs.readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort();
  for(const f of files){if(f>=path.basename(MIGRATION))break;if(f===path.basename(STAFF))runFile('docs/analytics-proposed/analytics_daily_people.sql');runFile(path.join('supabase/migrations',f));}
  // The function as it was (Nov 21), kept beside the new one under another name for the comparison.
  const old=read(STAFF).match(/create or replace function public\.analytics_players\([\s\S]*?\n\$\$;/)[0].replace('public.analytics_players(','public.analytics_players_before(');
  fs.writeFileSync(path.join(dir,'before.sql'),old);runFile(path.join(dir,'before.sql'));
  assert.equal(runFile(MIGRATION),OK_ROW,'self-check row');assert.equal(runFile(MIGRATION),OK_ROW,'safe to run twice');
  const sessions=(n,from,days,players,tag)=>psql(`insert into analytics_sessions (id, day, visitor_hash, started_at, entry_path, device, source, player_id, country, region, referrer_host, is_returning, has_code)
   select '${tag}' || lpad(i::text, 14, '0'), (t at time zone 'America/Los_Angeles')::date, md5('v' || i), t, '/play', (array['phone','tablet','desktop'])[1 + i % 3], 'direct',
          md5('${tag}' || (1 + (i * 7919) % ${players})), 'US', (array['CA','TX','NY'])[1 + i % 3], case when i % 4 = 0 then 'google.com' end, i % 3 = 0, i % 5 = 0
     from (select i, timestamptz '${from}' + (i * interval '1 minute' * ${Math.floor(days*1440/n)}) t from generate_series(1, ${n}) i) x`);
  const beats=tag=>psql(`insert into analytics_beats (session_id, ts, engaged_ms, area_ms, counts)
   select s.id, s.started_at + b * interval '30 seconds', 30000, jsonb_build_object('island', 20000 + b, 'paths', 10000),
          (select jsonb_object_agg(k, 1 + (b + g) % 5) from (select g, (array['su:ball_find','fi:land','wa:swim_start','su:easel_save','su:kick_play','su:fruit_apple'])[1 + g % 6] || '' k from generate_series(1, 2) g
             union all select g, 'lo:lesson' || ((s.n + g) % 40) from generate_series(1, case when s.n % 3 = 0 then 5 else 1 end) g
             union all select g, 'en:x' || ((s.n * 3 + g) % 60) from generate_series(1, case when s.n % 3 = 0 then 5 else 0 end) g) z)
     from (select id, started_at, row_number() over (order by id) n from analytics_sessions where id like '${tag}%') s, generate_series(1, case when s.n % 3 = 0 then 40 else 3 end) b`);
  const same=(f,t,l)=>psql(`select (analytics_players('${f}','${t}',${l}) - 'generated_at' - 'skipped') = (analytics_players_before('${f}','${t}',${l}) - 'generated_at')`);
  // A small fixture across the month boundary (Pacific Nov 30 evening -> Dec 1), plus an empty range.
  sessions(60,'2026-11-30T20:00:00Z',1,25,'AdmPlyA');beats('AdmPlyA');
  for(const [f,t,l] of [['2026-11-30','2026-12-01',500],['2026-12-01','2026-12-01',500],['2026-11-30','2026-11-30',3],['2026-11-01','2026-11-02',500]])assert.equal(same(f,t,l),'t',`same answer ${f}..${t} limit ${l}`);
  const x=JSON.parse(psql(`select analytics_players('2026-11-30','2026-12-01',500)`));
  assert.equal(x.players,25);assert.equal(x.sessions,60);assert.equal(x.skipped,0);assert(x.rows.some(r=>r.counts.lessons>0&&r.areas.length===2));
  assert.equal(JSON.parse(psql(`select analytics_players('2026-11-01','2026-11-02',500)`)).rows.length,0,'an empty month: no rows, no error');
  // An oversized counter value (more than bigint holds): the old function errors, the new one skips it.
  psql(`insert into analytics_beats (session_id, ts, counts) values ('AdmPlyA00000000000001', '2026-11-30T21:00:00Z', '{"su:kick_play": 99999999999999999999999}'::jsonb)`);
  assert.throws(()=>psql(`select analytics_players_before('2026-11-30','2026-12-01',500)`),/out of range/);
  assert.equal(JSON.parse(psql(`select analytics_players('2026-11-30','2026-12-01',500)`)).skipped,1);
  // December-sized data: 1,540 sessions over Nov 28 - Dec 11, ~800 players, ~23,000 beats.
  sessions(1540,'2026-11-28T08:00:00Z',14,800,'AdmPlyB');beats('AdmPlyB');psql('analyze');
  const t0=Date.now();const big=JSON.parse(psql(`select analytics_players('2026-11-28','2026-12-11',500)`));const ms=Date.now()-t0;
  assert(big.players>=800&&big.rows.length===500&&big.truncated===true,'500 listed of all players');
  assert(ms<3000,`December-sized range answered in ${ms} ms (the Nov 21 function took ~20 s on this data: past the statement timeout)`);
  console.log(`  December-sized range: ${ms} ms`);
 }finally{try{cp.execFileSync(pgctl,['-D',path.join(dir,'data'),'-m','immediate','-w','stop'],quiet);}catch{}fs.rmSync(dir,{recursive:true,force:true});}
});

console.log(`admin-players-range: ${passed} checks passed`);
})().catch(e=>{console.error(e);process.exit(1);});
