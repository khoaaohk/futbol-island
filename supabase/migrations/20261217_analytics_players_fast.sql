-- Futbol Island admin analytics (Dec 12 2026): the Players list (/api/admin/players) failed for every range that includes
-- December. Cause: analytics_players (20261121_analytics_staff_exclusion.sql) built each listed player's 8 counters with 8
-- correlated sub-queries over the whole per-player counter table (cn) and the top-3 areas with one more over ar. Each of up to
-- 500 listed players re-scanned every counter row of every player: work grows with players x counter rows (quadratic). With
-- December's traffic (~1,000 player ids and ~60,000 counter rows in the 14-day window) one call takes ~20 s, past the
-- database's statement timeout, so PostgREST answers 500 and /admin shows "error". A November-only range now holds only
-- Nov 28-30 (the 14-day purge), so it stayed small enough to pass. Measured on a local Postgres with December-sized data:
-- Dec 1-11 = 19.6 s before, well under 1 s after (tests/admin-players-range.cjs).
--
-- NOT APPLIED. The owner pastes this WHOLE file into the Supabase SQL editor (after 20261121_analytics_staff_exclusion.sql).
-- The LAST result must be one row:   status = OK, players list fast
--
-- Safe: read-only function, same name, signature, grants and output as before, plus "skipped" (beats whose area / counter
-- maps were not JSON objects and counter values that were not whole numbers of at most 15 digits: left out, never an error).
-- Still reads raw rows only through the staff-excluding views (analytics_sessions_counted / analytics_beats_counted).
-- What changed: the beats of the range are read ONCE; counters and areas are summed only for the listed players, in one
-- grouped pass each (FILTER sums, a row_number() top 3), and joined by player id instead of looked up per row.

create or replace function public.analytics_players(p_from date, p_to date, p_limit integer default 300) returns jsonb
language sql stable security definer set search_path = public as $$
  with b as (select (least(p_from, p_to)::timestamp at time zone 'America/Los_Angeles') lo, ((greatest(p_from, p_to) + 1)::timestamp at time zone 'America/Los_Angeles') hi,
                    (now() at time zone 'America/Los_Angeles')::date today),
  s as (select s.* from analytics_sessions_counted s, b where s.started_at >= b.lo and s.started_at < b.hi),
  ps as (select * from s where player_id is not null),
  pb as materialized (select ps.player_id, bb.session_id, bb.engaged_ms, bb.ts,
                             case when jsonb_typeof(bb.area_ms) = 'object' then bb.area_ms end area_ms,
                             case when jsonb_typeof(bb.counts) = 'object' then bb.counts end counts,
                             (bb.area_ms is not null and jsonb_typeof(bb.area_ms) <> 'object') or (bb.counts is not null and jsonb_typeof(bb.counts) <> 'object') bad
                        from analytics_beats_counted bb join ps on ps.id = bb.session_id),
  bt as (select session_id, coalesce(sum(engaged_ms), 0)::bigint e, max(ts) last from pb group by session_id),
  p as (select ps.player_id,
               max(greatest(ps.started_at, coalesce(bt.last, ps.started_at))) last_seen,
               count(*) sessions,
               count(distinct (ps.started_at at time zone 'America/Los_Angeles')::date) days,
               coalesce(sum(bt.e), 0) / 1000 seconds,
               coalesce(array_agg(distinct ps.device) filter (where ps.device is not null), '{}') devices,
               coalesce(array_agg(distinct ps.country) filter (where ps.country is not null), '{}') countries,
               coalesce(array_agg(distinct ps.country || '-' || ps.region) filter (where ps.country is not null and ps.region is not null), '{}') regions,
               array_agg(distinct coalesce(ps.utm_source, ps.utm_campaign, ps.referrer_host, 'direct')) sources,
               bool_or(ps.has_code) has_code, bool_or(ps.is_returning) is_ret
          from ps left join bt on bt.session_id = ps.id group by ps.player_id),
  lim as (select least(greatest(coalesce(p_limit, 300), 1), 2000) n),
  top_p as materialized (select * from p order by last_seen desc, player_id limit (select n from lim)),
  tb as materialized (select pb.* from pb join top_p on top_p.player_id = pb.player_id),
  av as (select tb.player_id, e.key, case when e.value ~ '^[0-9]{1,15}$' then e.value::bigint end v
           from tb, jsonb_each_text(coalesce(tb.area_ms, '{}'::jsonb)) e),
  ar as (select player_id, key, sum(v) / 1000 sec, row_number() over (partition by player_id order by sum(v) / 1000 desc, key) rn
           from av where v is not null group by player_id, key having sum(v) / 1000 > 0),
  a3 as (select player_id, jsonb_agg(jsonb_build_object('key', key, 'seconds', sec) order by sec desc, key) areas
           from ar where rn <= 3 group by player_id),
  cv as (select tb.player_id, c.key, case when c.value ~ '^[0-9]{1,15}$' then c.value::bigint end v
           from tb, jsonb_each_text(coalesce(tb.counts, '{}'::jsonb)) c),
  cn as (select player_id,
                coalesce(sum(v) filter (where key = 'su:ball_find'), 0) balls,
                coalesce(sum(v) filter (where key = 'fi:land'), 0) fish,
                coalesce(sum(v) filter (where key like 'lo:%'), 0) lessons,
                coalesce(sum(v) filter (where key like 'lf:%'), 0) quizzes,
                coalesce(sum(v) filter (where key = 'wa:swim_start'), 0) swims,
                coalesce(sum(v) filter (where key = 'su:easel_save'), 0) paintings,
                coalesce(sum(v) filter (where key like 'su:fruit\_%'), 0) fruit,
                coalesce(sum(v) filter (where key = 'su:kick_play'), 0) kicks
           from cv where v is not null group by player_id),
  fs as (select player_id, min(started_at) first_seen from analytics_sessions_counted
          where player_id in (select player_id from top_p) group by player_id)
  select jsonb_build_object(
    'from', least(p_from, p_to), 'to', greatest(p_from, p_to), 'generated_at', now(), 'window_days', 14,
    'oldest_day', (select today - 14 from b),
    'partial', least(p_from, p_to) < (select today - 14 from b),
    'players', (select count(*) from p),
    'sessions', (select count(*) from s),
    'unattributed', (select count(*) from s where player_id is null),
    'truncated', (select count(*) from p) > (select n from lim),
    'skipped', (select count(*) from pb where bad) + (select count(*) from av where v is null) + (select count(*) from cv where v is null),
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
        'pid', left(encode(sha256(convert_to(top_p.player_id || ':futbol-island-player-v1', 'UTF8')), 'hex'), 12),
        'first_seen', fs.first_seen, 'last_seen', top_p.last_seen, 'sessions', top_p.sessions, 'days_played', top_p.days,
        'seconds', top_p.seconds,
        'areas', coalesce(a3.areas, '[]'::jsonb),
        'devices', to_jsonb(top_p.devices), 'countries', to_jsonb(top_p.countries), 'regions', to_jsonb(top_p.regions),
        'sources', to_jsonb(top_p.sources), 'has_code', top_p.has_code, 'returning', top_p.is_ret,
        'counts', jsonb_build_object(
           'balls', coalesce(cn.balls, 0), 'fish', coalesce(cn.fish, 0), 'lessons', coalesce(cn.lessons, 0), 'quizzes', coalesce(cn.quizzes, 0),
           'swims', coalesce(cn.swims, 0), 'paintings', coalesce(cn.paintings, 0), 'fruit', coalesce(cn.fruit, 0), 'kicks', coalesce(cn.kicks, 0)))
        order by top_p.last_seen desc, top_p.player_id)
      from top_p join fs on fs.player_id = top_p.player_id
        left join a3 on a3.player_id = top_p.player_id
        left join cn on cn.player_id = top_p.player_id), '[]'::jsonb));
$$;

revoke all on function public.analytics_players(date, date, integer) from public, anon, authenticated;
grant execute on function public.analytics_players(date, date, integer) to service_role;

-- Self-check: the last result of this file.
select case when exists (select 1 from pg_proc where proname = 'analytics_players' and prosrc like '%analytics_sessions_counted%' and prosrc like '%''skipped''%')
  then 'OK, players list fast' else 'NOT INSTALLED: players list fast' end as status;
