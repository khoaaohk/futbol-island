#!/usr/bin/env node
'use strict';
// island-presence: fly around the whole island like a player and prove nothing that was there is gone (owner, Dec 3 2026: "for any release,
// i need you to fly around the island to make sure everything is still"). Page probe: island-presence-page.js. README: "island-presence.cjs".
const L = require('./lib.cjs'), fs = require('fs'), path = require('path'), { namedRows } = require('./presence-named.cjs');
const { approachTrain } = require('./train-platform.cjs');
const DEF_OUT = path.join(L.REPO, '.claude/worktrees/_recovery-nov20/island-presence');
const BASELINE = path.join(__dirname, 'island-presence-baseline.json');
const c = L.cli(`
island-presence.cjs <base> [--profiles=desktop,iphone] [--minutes=4] [--query=q] [--write-baseline] [--sabotage] [--second-tab]
                    [--reload-mid] [--train-from=south|summit|north|west] [--only=train-return [--return=tour|tp|map] [--fly]] [--variants=normal,offline] [--area-s=60] [--out=dir] [--stand=60] [--tol=0.12] [--allow-err=regex] [--no-baseline] [--table] [--json=file] [--verbose]
  Loads /play once per profile, takes a landmark INVENTORY (A), flies a long jetpack tour over every landmark with the boost dash tapped
  every 0.7 s (Space, real key events) for --minutes (default 4), parachutes (J), rides the train one stop, enters + leaves the Arcade,
  returns to town, inventory B, stands 60 s in town, inventory C. Each inventory = OBSERVE (our own camera over every spot, the player
  not moved) + VISIT (teleport to each spot, wait for area streaming, count again + the game's own next frame).
  Counts per spot: island chunk meshes present / filled / live / in view / drawn (renderer hook), chunk triangles drawn, chunk pixel cover
  (render with vs without chunk meshes), non-chunk objects drawn; named landmarks by name; __fiArea state.
  FAIL: A below the committed baseline (island-presence-baseline.json, per profile + path) ; B or C below A at any spot ; any in-view live
  chunk not drawn ; a named landmark gone ; area streaming stuck / spots not resident at C ; console errors ; pb:fallback beacons ;
  area-refill (Dec 4 2026): an EMPTY island chunk (slot with no vertices) within the keep ring (150 m) of the player or in the game
  camera's view, at C (after 60 s standing) any = FAIL, at B more than --empty-b (default 0) = FAIL.
  HONEST TOUR (Dec 5 2026, rc-lag19, ISLAND-PRESENCE-DEC3.md "Dec 5"): the train leg boards at a FAR station (normal: south, offline
  variants: summit; --train-from=<id> forces one, --train-from=random = the old random station), reached by MAP TRAVEL like a player
  (then a few metres to the platform); the return is MAP TRAVEL to the Arcade ("Travel to ARCADE"), waiting for the "Loading area"
  pill to clear; B = 0 empty chunks in the keep ring / in view 2 s after that arrival AND 2 s after the Arcade visit (no teleport).
  ar:stuck: __fiArea().stuck (an urgent pack neither resident nor pending for > 1 s; arearide's clock: restarts after a room cover) is
  sampled every 200 ms over the tour (flight .. B) and the 60 s stand; any > 0 outside a travel hold (the pill) = FAIL.
  Not gating (reported): one return by the DEBUG teleport (far station -> spawn), honest threshold 0 empty at +5 s (the refill rate).
  --landing[=walk|stand|map]: the phone's flight only (AREA-REFILL-DEC4.md): fly --minutes round the island, fly back to the Arcade
  street (100,-52.8) and land, then empty chunks near the player at landing / +2 / +10 / +30 / +60 / +120 s (stand, walk a loop or map
  travel to the Square at +2 s); no inventories.
  Variants (each a full tour, default normal,offline): offline = a warm first visit, then the same tab reloads with navigator.onLine forced
  false (the owner's Chrome on Dec 3); offline-cold = onLine false from the first byte (the device build takes over: pb:fallback = FAIL). Area check:
  __fiArea() must reach phase 'resident' (desktop: resident = packs) within --area-s (60) s of Play, and desktop every pack again at C.
  Profiles: desktop (Chrome 1440x900), bigdesk (Chrome 2560x1300 @2, the owner's MacBook), deskwk (WebKit 1440x900), iphone (WebKit),
  pixel (Chrome Pixel 7). --write-baseline: for each profile load ?prebuilt=0 (device build) AND ?prebuilt=1 (pre-built island), take
  the visit inventory, FAIL if the two paths disagree, write the baseline (no tour). --sabotage: self-test, hides the town's chunks and
  disposes the lighthouse's mid-flight (must FAIL). --second-tab: a second tab plays on the same origin for the session. --reload-mid:
  reload + Play again halfway through the flight. Out: one jpg per failing spot + the json under --out (default ${DEF_OUT}).
  Without the move hooks (a production host: *.vercel.app / futbolisland.app) the VISIT pass and the teleports are skipped: one page load,
  observe-only inventories, travel by the map. Runtime about 8-10 min per profile at --minutes=4.`);
const BASE = L.baseUrl(c.pos[0]), MIN = c.num('minutes', 4), TOL = c.num('tol', 0.12), OUT = path.resolve(c.str('out', DEF_OUT));
const PROFILES = { desktop: ['desktop', {}], bigdesk: ['desktop', { viewport: { width: 2560, height: 1300 }, deviceScaleFactor: 2 }], deskwk: ['deskwk', {}], iphone: ['iphone', {}], pixel: ['pixel', {}] };
const profs = c.str('profiles', 'desktop,iphone').split(',').filter(Boolean);
// --train-from=south|summit|north|west|cay (Dec 5 2026, RC-LAG16B-DEC5.md): board only a train standing at that station, so the train leg (and
// the B check after it) is deterministic; default (unset) = today's behaviour: whichever train stands at a platform first (random station).
const TRAIN_FROM = c.str('train-from', '') || null;
if (TRAIN_FROM && !['north', 'west', 'south', 'summit', 'cay', 'random'].includes(TRAIN_FROM)) { console.error('--train-from must be north|west|south|summit|cay|random'); process.exit(2); }
// rc-lag19 (Dec 5 2026): the standard tour always boards at a FAR station (the far release is always exercised: AREA-RIDE-DEC5.md):
// normal = south, offline variants = summit. --train-from=random = the old behaviour (whichever train stands at a platform first).
const trainFromFor = v => (TRAIN_FROM === 'random' ? null : TRAIN_FROM || (v === 'normal' ? 'south' : 'summit'));
const STATION_NAME = { north: 'North', west: 'West Beach', south: 'South', summit: 'Summit Isle', cay: 'Coral Cay' }; // trainTrack.ts TRAIN_STATIONS: the map says "Travel to <name> station"
const stationRe = id => new RegExp('^Travel to ' + STATION_NAME[id] + ' station$', 'i');
// hostile-browser variants, each a full tour (coordinator Dec 3: the owner's Chrome reports navigator.onLine === false while online; area
// streaming gated phase 2 on it, so only the arrival packs ever loaded = the missing town). 'offline' MUST pass on a releasable build.
// offline = the owner's case: a first visit warms the caches (Play, every pack resident), then the SAME tab reloads with onLine forced false
// (the packs then arrive from cache before the stream's "offline and nothing arrived" give-up). offline-cold = onLine false from the first
// byte: the pre-built stream gives up at once and the device build takes over (a pb:fallback beacon = FAIL by the rules; not in the defaults).
const OFF = () => { try { if (localStorage.getItem('__ip-offline') === '1') Object.defineProperty(Navigator.prototype, 'onLine', { configurable: true, get: () => false }); } catch {} };
const VARIANTS = { normal: null, offline: OFF, 'offline-cold': OFF };
const variants = c.str('variants', 'normal,offline').split(',').filter(Boolean);
for (const v of variants) if (!(v in VARIANTS)) { console.error('unknown variant ' + v + ' (' + Object.keys(VARIANTS).join(',') + ')'); process.exit(2); }
const AREA_S = c.num('area-s', 60);
for (const p of profs) if (!PROFILES[p]) { console.error('unknown profile ' + p + ' (' + Object.keys(PROFILES).join(',') + ')'); process.exit(2); }
// local builds call the live party relay, which refuses a localhost origin (CORS): that noise is allowed on non-production hosts only
// Jan 2 2027: the world globe's store is not set up on a local server (503 from /api/globe, and only that address)
const LOCAL_NOISE = /status of 503 .*<https?:\/\/[\w.:-]+\/api\/globe>$|futbol-party-relay\.[\w.-]+\.workers\.dev.*(CORS|blocked|access control checks)|^[\d.]+ Failed to load resource: net::ERR_FAILED$|^[\d.]+ (Failed to load resource: )?Origin https?:\/\/(localhost|127\.0\.0\.1|192\.168\.[\d.]+|10\.[\d.]+)(:\d+)? is not allowed by Access-Control-Allow-Origin/; // rc-lag6: + WebKit's wording ('Origin http://localhost:<port> is not allowed by Access-Control-Allow-Origin. Status code: 403', '... due to access control checks.')
const ALLOW = c.str('allow-err', '') ? new RegExp(c.str('allow-err')) : (/^https?:\/\/(localhost|127\.|192\.168\.|10\.)/.test(BASE) ? LOCAL_NOISE : null);
const { say, out } = L.reporter(c.opt);
const PAGE = fs.readFileSync(path.join(__dirname, 'island-presence-page.js'), 'utf8');
// [id, x, z, r (m, chunk bounding-sphere centres counted), y (look-at height), cam offset]. Sources: probe of the scene (Dec 3: *-selection
// door groups, pitch-surface meshes, trainRide.stationSpot, east-pier-lighthouse-beam, coin spots), westParkLayout STADIUM, coralCay CAY_CENTER /
// BEACH_COURT, views-diff VIEWS. Edit here when the island changes; re-write the baseline after.
// release-rc (Dec 14 2026, the new stadium ON by default): stadium-in = the new bowl's pitch centre, station-west = the moved West station;
// a run with --query containing lag_stadium2=0 / lag=0 (the kill state: the old world) keeps the old spots.
const S2OFF = /(^|[?&])(lag_stadium2|lag)=0(&|$)/.test(c.str('query', ''));
const SPOTS = [
  ['town-centre', 60, -20, 60], ['arcade-door', 103, -59, 40], ['konbini-door', 71, -58, 35], ['museum-door', 168, 181, 45], ['kit-shop-door', 170, -177, 40],
  ['pitch-11-18', 11, 18, 45, 6], ['pitch-11-m80', 11, -80, 45], ['pitch-160-m110', 160, -110, 45], ['pitch-135-100', 135, 100, 45],
  ['summit-pitch', 646, 133, 45, 50], ['beach-court', 680, -161, 40], ['stadium-out', -141, -38, 50, 4], S2OFF ? ['stadium-in', -205, -30, 70, 4, [0, 120, 30]] : ['stadium-in', -287.5, -53.5, 70, 4, [0, 120, 30]],
  ['lighthouse', 343, 68, 25, 0, [0, 40, 60]], ['station-north', 15, -204, 40], S2OFF ? ['station-west', -303, -30, 40] : ['station-west', -401.5, -53.5, 40], ['station-south', 160, 221, 40],
  ['station-summit', 507, 196, 40], ['station-cay', 588, -77, 40], ['line-causeway', 492, -142, 40], ['cove-beach', -63, 94, 50], ['summit', 616, 102, 50, 50],
  ['coral-cay', 612, -160, 60], S2OFF ? ['west-park', -264, 14, 50, 4] : ['west-park', -264, 60, 50, 4]/* release-gate (Dec 14 2026): (-264,14) is INSIDE the new bowl (its north stands): a visit there stands in the concourse, where the bowl's occluder hides the island's chunks by design (B/C 'hidden 4' while the observe pass drew all 4); the west park north of the bowl */, ['harbour', 108, 196, 50],
].map(([id, x, z, r, y, cam]) => ({ id, x, z, r, y: y || 0, cam }));
const LOOP = [[103, -20], [170, -177], [15, -204], ...(S2OFF ? [[-205, -30], [-303, -30]] : [[-287.5, -53.5], [-401.5, -53.5]]), [-264, 60], [-63, 94], [108, 196], [168, 181], [343, 68], [507, 196], [640, 130], [680, -161], [612, -160], [492, -142], [160, -110], [11, -80], [11, 18]];
// --only=train-return (area-ride, Dec 5 2026): the short repro (no inventories, no flight unless --fly): train leg + the tour's return + timeline
const ONLY = c.str('only', '') || null; if (ONLY && ONLY !== 'train-return') { console.error('--only must be train-return'); process.exit(2); }
const SPAWN = [103, -20], LANDING = [100, -52.8], EMPTY_B = c.num('empty-b', 0); // rc-lag19: 0 (was 4: the debug-teleport return's refill rate)

const READY = () => !!(document.querySelector('[data-job-wallet]') && window.__fi2 && window.__fi2.world && window.__fi2.scene && !document.querySelector('[data-island-return-loading]'));
async function playIn(p, timeout = 200000) { // L.play without the teleport requirement (production hosts have no move hooks)
  const t = Date.now(); let tPlay = null;
  const tap = async l => { try { if (await l.count() && await l.first().isVisible()) { await l.first().click({ timeout: 1500 }); return true; } } catch {} return false; };
  while (Date.now() - t < timeout) {
    if (await p.evaluate(READY).catch(() => false)) return { ok: true, playToReady: tPlay ? +((Date.now() - tPlay) / 1000).toFixed(1) : null };
    await tap(p.locator('[data-title-start]')); await tap(p.getByRole('button', { name: 'Get my code' })); await tap(p.getByRole('button', { name: 'I saved it' }));
    const pl = p.getByRole('button', { name: /^Play(?!\s*with)/ }); if (await pl.count().catch(() => 0) && await pl.first().isVisible().catch(() => false)) { if (!tPlay) tPlay = Date.now(); await tap(pl); }
    await p.waitForTimeout(500);
  }
  return { ok: false };
}
const ev = (p, fn, a) => p.evaluate(fn, a).catch(e => ({ __err: String(e.message || e).slice(0, 160) }));
const pos = p => ev(p, () => { const q = window.__fi2.player.root.position; return { x: q.x, y: q.y, z: q.z }; });
const canMove = p => ev(p, () => typeof (window.__fi2 && window.__fi2.teleport) === 'function');
const walkMode = p => ev(p, () => { try { window.__fi2.selectRide('walk'); } catch {} });
async function tp(p, x, z, yaw = 0) { await ev(p, ([x, z, yaw]) => { const f = window.__fi2; try { f.selectRide('walk'); } catch {} if (f.flight && f.rideRef && f.rideRef.current !== 'jetpack') f.flight.height = 0; f.teleport(x, z, yaw); }, [x, z, yaw]); }
async function areaIdle(p, maxMs = 5000, minMs = 800) {
  const t = Date.now(); await p.waitForTimeout(minMs);
  while (Date.now() - t < maxMs) { const a = await ev(p, () => (window.__fiArea ? window.__fiArea() : null)); if (!a || a.__err || a.phase === 'off' || (a.phase === 'resident' && !a.pending && !a.queue)) return a; await p.waitForTimeout(300); }
  return await ev(p, () => (window.__fiArea ? window.__fiArea() : null));
}
// one inventory: OBSERVE (no movement) then VISIT (teleport per spot) when the hooks allow it
// Jan 2 2027: on the first round the player still glided in from the start of the game, 17 m off and in the air at EVERY spot, so A looked at the
// stadium from above and B / C from the pitch ("10,000 triangles lost"). Nothing is measured before the player stands on the ground.
async function land(p, maxMs = 25000) {
  const t = Date.now(); let prev = null, still = 0, ride = null;
  while (Date.now() - t < maxMs) {
    await walkMode(p); ride = await ev(p, () => { const f = window.__fi2; return f.rideRef ? f.rideRef.current : 'walk'; });
    const q = await pos(p); if (q && !q.__err) { still = prev && ride === 'walk' && Math.hypot(q.x - prev.x, q.y - prev.y, q.z - prev.z) < .05 ? still + 1 : 0; prev = q; }
    if (still >= 3) break; await p.waitForTimeout(300);
  }
  return { ride, still: still >= 3, s: Math.round((Date.now() - t) / 100) / 10 };
}
async function inventory(p, tag, move) {
  const t0 = Date.now(), obs = await ev(p, s => window.__ipInv(s), SPOTS); const visit = {}, shots = {}; let onFoot = null;
  if (move) {
    onFoot = await land(p);
    for (const s of SPOTS) {
      // rc-lag6 (Dec 3 2026): a visit that did not arrive (iPhone rc-lag5: summit, 677 m away = the player was put back elsewhere while the
      // far area streamed in) is retried up to 3 times with a longer settle; only then does the row fail
      const offOf = async () => { const q = await pos(p); return q && !q.__err ? Math.round(Math.hypot(q.x - s.x, q.z - s.z - 12)) : null; };
      let own = null, game = null, off = null, tries = 0;
      for (; tries < 4; tries++) {
        await tp(p, s.x, s.z + 12, 0); await areaIdle(p, tries ? 8000 : 5000, tries ? 2000 : 800);
        off = await offOf(); if (off != null && off > 80) { await p.waitForTimeout(1500); continue; }
        own = await ev(p, s => window.__ipInv([s]), s);
        for (let k = 0; k < 5 && own && own.spots && own.spots[s.id] && own.spots[s.id].slots > 0; k++) { await p.waitForTimeout(1000); own = await ev(p, s => window.__ipInv([s]), s); } // empty slots: give streaming up to 5 s more
        game = await ev(p, ([x, z, r]) => window.__ipGame(x, z, r, 2000), [s.x, s.z, s.r]);
        off = await offOf(); if (off == null || off <= 80) break;
      }
      if (!own) own = await ev(p, s => window.__ipInv([s]), s);
      visit[s.id] = { own: own && own.spots ? own.spots[s.id] : own, game, off, tries: tries + 1 };
      shots[s.id] = await p.screenshot({ type: 'jpeg', quality: 45, scale: 'css' }).catch(() => null);
    }
  }
  say(`  inventory ${tag} ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return { tag, obs, visit, shots, onFoot };
}
// keys like a player: camera-relative arrows (Up = where the camera looks, Right = its right), the held combination chosen each tick as the
// one of the 8 whose direction is closest to the next waypoint (the camera direction is read, not set). Boost = Space tapped every 0.7 s.
const COMBOS = [['ArrowUp'], ['ArrowUp', 'ArrowRight'], ['ArrowRight'], ['ArrowDown', 'ArrowRight'], ['ArrowDown'], ['ArrowDown', 'ArrowLeft'], ['ArrowLeft'], ['ArrowUp', 'ArrowLeft']];
const camFwd = p => ev(p, () => { const e = window.__fi2.camera.matrixWorld.elements; const x = -e[8], z = -e[10], l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
async function fly(p, ms, { boost = true, onHalf = null } = {}) {
  let held = new Set(), wi = 0, laps = 0, metres = 0, taps = 0, half = false, passed = 0, skipped = 0, dmin = 1e9, tWp = Date.now(), tSet = 0, tCard = 0, cards = 0;
  const hold = async keys => { for (const k of held) if (!keys.includes(k)) await p.keyboard.up(k).catch(() => {}); for (const k of keys) if (!held.has(k)) await p.keyboard.down(k).catch(() => {}); held = new Set(keys); };
  await ev(p, () => window.__fi2.selectRide('jetpack')); await p.waitForTimeout(2500);
  let prev = await pos(p); const t = Date.now(); let lastTap = 0;
  while (Date.now() - t < ms || (laps < 2 && Date.now() - t < 2 * ms)) { // --minutes, longer (up to 2x) until two full laps are flown
    await p.waitForTimeout(120);
    if (Date.now() - tCard >= 1500) { tCard = Date.now(); if (await closeCards(p)) { cards++; await hold([]); continue; } }// night-fixes (Dec 6): a pickup / lesson card ("Ball found") blocked a run on Dec 5
    if (boost && Date.now() - lastTap >= 700) { lastTap = Date.now(); taps++; p.keyboard.press('Space', { delay: 60 }).catch(() => {}); }
    if (onHalf && !half && Date.now() - t > ms / 2) { half = true; await hold([]); await onHalf(); await ev(p, () => window.__fi2.selectRide('jetpack')); await p.waitForTimeout(2500); prev = await pos(p); continue; }
    const q = await pos(p), f = await camFwd(p); if (!q || q.__err || !f || f.__err) continue;
    metres += Math.hypot(q.x - prev.x, q.z - prev.z); prev = q;
    const [tx, tz] = LOOP[wi], gx = tx - q.x, gz = tz - q.z, d = Math.hypot(gx, gz); dmin = Math.min(dmin, d);
    if (d < 45 || (d < 120 && d > dmin + 25) || Date.now() - tWp > 30000) { if (Date.now() - tWp > 30000) skipped++; else passed++; wi = (wi + 1) % LOOP.length; if (wi === 0) laps++; dmin = 1e9; tWp = Date.now(); continue; }
    const r = [-f[1], f[0]], dirs = COMBOS.map(k => { let x = 0, z = 0; for (const key of k) { const v = key === 'ArrowUp' ? f : key === 'ArrowDown' ? [-f[0], -f[1]] : key === 'ArrowRight' ? r : [-r[0], -r[1]]; x += v[0]; z += v[1]; } const l = Math.hypot(x, z) || 1; return (x * gx + z * gz) / (l * d); });
    const best = dirs.indexOf(Math.max(...dirs)), keys = COMBOS[best];
    if (keys.join() !== [...held].join() && Date.now() - tSet > 300) { tSet = Date.now(); await hold(keys); }
  }
  await hold([]);
  return { s: Math.round((Date.now() - t) / 1000), laps, passed, skipped, wp: wi, of: LOOP.length, metres: Math.round(metres), taps, cards };
}
// night-fixes (Dec 6 2026): close an open ball-hunt pickup / lesson card (components/BallHuntLesson.tsx dialog[data-ball-lesson]) by pressing
// its primary button through its steps (as a player would); true when one was open.
async function closeCards(p) {
  let any = false;
  for (let i = 0; i < 12; i++) { const r = await ev(p, () => { const d = document.querySelector('dialog[open][data-ball-lesson]'); if (!d) return 0; const b = d.querySelector('[data-lesson-primary]'); if (b) b.click(); return 1; }); if (!r || r.__err) break; any = true; await p.waitForTimeout(150); }
  return any;
}
async function flyTo(p, x, z, maxMs = 90000) { // jetpack steer to (x, z) (boost when far), then drop to the ground (walk)
  let held = new Set(); const t = Date.now(); let lastTap = 0, tSet = 0;
  const hold = async keys => { for (const k of held) if (!keys.includes(k)) await p.keyboard.up(k).catch(() => {}); for (const k of keys) if (!held.has(k)) await p.keyboard.down(k).catch(() => {}); held = new Set(keys); };
  let q = null;
  while (Date.now() - t < maxMs) {
    await p.waitForTimeout(100); q = await pos(p); const f = await camFwd(p); if (!q || q.__err || !f || f.__err) continue;
    const gx = x - q.x, gz = z - q.z, d = Math.hypot(gx, gz); if (d < 6) break;
    if (d > 220 && Date.now() - lastTap >= 700) { lastTap = Date.now(); p.keyboard.press('Space', { delay: 60 }).catch(() => {}); }
    const r = [-f[1], f[0]], dirs = COMBOS.map(k => { let vx = 0, vz = 0; for (const key of k) { const v = key === 'ArrowUp' ? f : key === 'ArrowDown' ? [-f[0], -f[1]] : key === 'ArrowRight' ? r : [-r[0], -r[1]]; vx += v[0]; vz += v[1]; } const l = Math.hypot(vx, vz) || 1; return (vx * gx + vz * gz) / (l * d); });
    const keys = COMBOS[dirs.indexOf(Math.max(...dirs))]; if (keys.join() !== [...held].join() && Date.now() - tSet > (d < 40 ? 100 : 300)) { tSet = Date.now(); await hold(keys); }
  }
  await hold([]); await walkMode(p);
  for (let i = 0; i < 60; i++) { await p.waitForTimeout(250); q = await pos(p); if (q && !q.__err && q.y < 1.5) break; }
  return { s: Math.round((Date.now() - t) / 1000), at: q && !q.__err ? [Math.round(q.x), Math.round(q.y), Math.round(q.z)] : null };
}
async function parachute(p) {
  await ev(p, () => { const f = window.__fi2; if (f.rideRef && f.rideRef.current !== 'jetpack') f.selectRide('jetpack'); }); await p.waitForTimeout(2000);
  const y0 = (await pos(p)).y; let tries = 0; const t = Date.now(); let ymax = y0, still = 0, prev = y0, down = false;
  while (Date.now() - t < 50000) {
    if (ymax < y0 + 5 && tries < 4 && Date.now() - t >= tries * 3000) { tries++; await p.keyboard.press('KeyJ', { delay: 80 }); } await p.waitForTimeout(250); const q = await pos(p); if (!q || q.__err) continue; if (q.y > ymax) ymax = q.y; if (!down && q.y > y0 + 20 && q.y < ymax - 3) down = true; if (down) { still = Math.abs(q.y - prev) < .05 ? still + 1 : 0; if (still >= 5) break; } prev = q.y; }
  return { up: Math.round(ymax - y0), landed: still >= 5, tries, s: Math.round((Date.now() - t) / 1000) };
}
// rc-lag19 (Dec 5 2026): travel the way a player does and wait like one: open the map, tap the place, then wait while the "Loading area"
// pill (areaResidency travel hold, [data-area-hold]) shows, then for the trip to land (READY, the player moved and stands still).
// Returns { label, pill, holdMs, ms, moved, at }; label null = no such place on the map (nothing moved).
async function mapTravel(p, re) {
  const from = await pos(p), hook = Object.keys(STATION_NAME).filter(id => re.test('Travel to ' + STATION_NAME[id] + ' station')).map(id => 'station-' + id)[0] || (re.test('Travel to ARCADE') || /arcade/i.test(re.source) ? 'square' : null);
  await ev(p, () => { const b = document.getElementById('corner-map'); if (b) b.click(); }); await p.waitForTimeout(1500);
  const t0 = Date.now();
  const lab = await ev(p, ({ src, hook }) => { const r = new RegExp(src, 'i'); const e = [...document.querySelectorAll('[aria-label^="Travel to"]')].find(x => r.test(x.getAttribute('aria-label'))); if (e) { e.dispatchEvent(new MouseEvent('click', { bubbles: true })); return e.getAttribute('aria-label'); }
    /* since Dec 26 2026 the map no longer jumps (owner): the same move by the test hook */ const f = window.__fi2; if (!hook || !f || !f.mapTravel) return null; f.mapTravel(hook); return 'hook ' + hook; }, { src: re.source, hook });
  if (!lab || lab.__err) { await p.keyboard.press('Escape').catch(() => {}); return { label: null }; }
  let pillSeen = false, tPill = null, tGone = null;
  while (Date.now() - t0 < 20000) { await p.waitForTimeout(100); const on = (await ev(p, () => !!document.querySelector('[data-area-hold]'))) === true; if (on) { pillSeen = true; if (!tPill) tPill = Date.now(); } else if (pillSeen || Date.now() - t0 > 1500) { tGone = Date.now(); break; } }
  let q = null, prev = null, still = 0;
  for (let i = 0; i < 80; i++) { await p.waitForTimeout(250); q = await pos(p); const ready = (await ev(p, READY)) === true, moved = q && !q.__err && from && !from.__err ? Math.hypot(q.x - from.x, q.z - from.z) : 0;
    still = prev && q && !q.__err && Math.hypot(q.x - prev.x, q.z - prev.z) < 0.3 ? still + 1 : 0; prev = q; if (ready && moved > 20 && still >= 2) break; }
  const moved = q && !q.__err && from && !from.__err ? Math.round(Math.hypot(q.x - from.x, q.z - from.z)) : null;
  return { label: lab, pill: pillSeen, holdMs: tPill ? (tGone || Date.now()) - tPill : 0, ms: Date.now() - t0, moved, at: q && !q.__err ? [Math.round(q.x), Math.round(q.z)] : null };
}
// rc-lag19: arearide's invariant, sampled in the page every 200 ms: __fiArea().stuck (urgent packs waiting > 1 s, the clock restarts after
// a room cover), per tour phase; samples while the travel pill shows (a hold: the destination's packs are urgent by design) kept apart.
const stuckOn = (p, phase) => ev(p, ph => { let g = window.__ipStuck; if (!g) { g = window.__ipStuck = { phase: ph, by: {}, t0: performance.now() }; g.t = setInterval(() => { try { const a = window.__fiArea && window.__fiArea(); if (!a || !g.phase) return; const hold = !!document.querySelector('[data-area-hold]'), s = a.stuck || 0, o = g.by[g.phase] || (g.by[g.phase] = { max: 0, hold: 0, n: 0, at: null }); o.n++; if (hold) { if (s > o.hold) o.hold = s; } else if (s > o.max) { o.max = s; o.at = Math.round(performance.now()); } } catch {} }, 200); } g.phase = ph; return true; }, phase);
const stuckOff = p => ev(p, () => { const g = window.__ipStuck; if (!g) return null; clearInterval(g.t); window.__ipStuck = null; return { by: g.by, t0: Math.round(g.t0) }; });
// wait until the planner has caught up after a DEBUG teleport (nothing pending / queued, nothing waiting): measurement set-up only
async function settle(p, maxMs = 20000) { const t = Date.now(); let ok = 0; await p.waitForTimeout(800); while (Date.now() - t < maxMs) { const a = await ev(p, () => (window.__fiArea ? window.__fiArea() : null)); if (!a || a.__err || a.phase === 'off') return; ok = !a.pending && !a.queue && !a.stuck ? ok + 1 : 0; if (ok >= 3) return; await p.waitForTimeout(400); } }
// rc-lag6 (Dec 3 2026): any VISIBLE match; the RoomLayer keeps a pre-mounted room UI inside a parent `<div hidden>` (data-room-premount=standby),
// so the old `!e.hidden` on the first match read 'still in the Arcade' after a real exit (the 'left: false' of every earlier run)
const shown = (p, sel) => ev(p, s => [...document.querySelectorAll(s)].some(e => !e.closest('[hidden]') && e.getClientRects().length > 0), sel);
async function train(p, move, from = TRAIN_FROM === 'random' ? null : TRAIN_FROM) {
  await walkMode(p); await p.waitForTimeout(800);
  // a train standing at a platform (its own timetable, nothing changed): go to that platform (teleport; map travel without hooks), Board
  // rc-lag19: a forced station (`from`) is reached by MAP TRAVEL like a player (the far jump waits behind the travel pill); the in-loop
  // teleport then only moves the player a few metres onto the platform when a train stands there
  let how = null; const t = Date.now(); let boarded = false, lastAt = null, go = null;
  if (from) { go = await mapTravel(p, stationRe(from)); await walkMode(p); }
  while (Date.now() - t < (from ? 300000 : 120000) && !boarded) { // a forced station: wait (up to 5 min) for a train standing at THAT station
    const at = await p.evaluate(approachTrain, { move, from });
    if (at && at !== lastAt) { lastAt = at; how = (go && go.label ? 'map ' : move ? 'teleport ' : 'standing at ') + at; if (!move && !(go && go.label)) await mapTravel(p, stationRe(at)); }
    if (at) for (let i = 0; i < 6 && !boarded; i++) { await p.waitForTimeout(700); if (await shown(p, '[data-train-board]')) { await p.locator('[data-train-board]').first().click({ timeout: 2000, force: true }).catch(() => {}); await p.waitForTimeout(1500); boarded = (await ev(p, () => window.__fi2.trainRide.train)) >= 0; } }
    else await p.waitForTimeout(1000);
  }
  if (!boarded) return { how, go, boarded: false, waited: Math.round((Date.now() - t) / 1000) };
  const t1 = Date.now(); let left = false, arrived = false;
  while (Date.now() - t1 < 75000) { const at = await ev(p, () => { const f = window.__fi2, k = f.trainRide.train; return k >= 0 && f.trains && f.trains.states[k] ? f.trains.states[k].at : -2; }); if (at === -1) left = true; if (left && at >= 0) { arrived = true; break; } await p.waitForTimeout(700); }
  await ev(p, () => { try { window.__fi2.trainRide.finish(); } catch {} }); await p.waitForTimeout(2500);
  return { how, go, boarded, rode: arrived, s: Math.round((Date.now() - t1) / 1000) };
}
async function room(p, move) {
  if (!move) return { skipped: 'no move hooks' };
  await tp(p, 103, -50, 0); let ok = false;
  for (let i = 0; i < 12 && !ok; i++) { if (await shown(p, '[data-arcade-enter]')) ok = true; else { await p.keyboard.down('ArrowUp'); await p.waitForTimeout(250); await p.keyboard.up('ArrowUp'); await p.waitForTimeout(400); } }
  if (!ok) return { entered: false };
  await p.locator('[data-arcade-enter]').first().click({ timeout: 3000 }).catch(() => {});
  let inRoom = false; for (let i = 0; i < 20 && !inRoom; i++) { await p.waitForTimeout(500); inRoom = await shown(p, '[data-arcade-room]'); }
  await p.waitForTimeout(2500); let out = false;
  for (let i = 0; i < 4 && !out; i++) {
    if (i < 3) await p.locator('[data-arcade-room] [data-navigation="back"]').first().click({ timeout: 3000 }).catch(() => {}); else await p.keyboard.press('Escape').catch(() => {});
    for (let k = 0; k < 8 && !out; k++) { await p.waitForTimeout(1250); out = !(await shown(p, '[data-arcade-room]')) && (await ev(p, READY)) === true; }
  }
  return { entered: inRoom, left: out };
}

// ---------- compare ----------
const low = (v, ref, tol, slack = 0) => (ref == null || v == null ? false : v < ref * (1 - tol) - slack);
function spotChecks(rows, id, ref, cur, label, refLabel, cross = false) { // cross = device vs pre-built: the bake may be lighter (fewer triangles, same picture) // ref/cur = visit {own, game}
  const R = (kind, exp, got, bad) => { if (bad) rows.push({ spot: id, kind, expected: exp, [label]: got, vs: refLabel }); };
  const o = cur && cur.own, g = cur && cur.game, r = ref && ref.own;
  if (!o || o.__err || o.err) { R('inventory', 'ok', (o && (o.__err || o.err)) || 'none', true); return; }
  if (cur.off != null && cur.off > 80) R('visit: teleport did not arrive', '< 80 m', cur.off + ' m away', true);
  if (g && !g.__err && g.frames === 0) R('visit: the game drew no island frame', '>= 1', 0, true);
  if (r) {
    R('chunks filled', r.filled, o.filled, low(o.filled, r.filled, TOL, 1));
    R('chunks drawn', r.drawn, o.drawn, low(o.drawn, r.drawn, TOL, 1));
    if (!cross) R('chunk tris', r.tris, o.tris, low(o.tris, r.tris, PHONE_NOW ? 0.6 : TOL, 500)); // phones: the heat governor lowers detail during a long session (pixels + chunk counts stay strict)
    if (r.cover != null && o.cover != null) R('chunk pixels', r.cover, o.cover, low(o.cover, r.cover, 0.3, 0.01));
    R('live drawn', r.liveDrawn, o.liveDrawn, low(o.liveDrawn, r.liveDrawn, 0.5, 3));
  }
  R('in view not drawn (own cam)', 0, o.lost + ' ' + (o.lostNames || []).join(','), o.lost > 0);
  if (g && !g.__err) R('in view not drawn (game frame)', 0, g.lost + ' ' + (g.lostNames || []).join(','), g.lost > 0);
}
function invChecks(rows, A, X, label, lowMem) {
  for (const s of SPOTS) {
    if (Object.keys(X.visit).length) spotChecks(rows, s.id, A.visit[s.id], X.visit[s.id], label, 'A');
    const o = X.obs && X.obs.spots && X.obs.spots[s.id], a = A.obs && A.obs.spots && A.obs.spots[s.id];
    if (o && o.lost > 0) rows.push({ spot: s.id, kind: 'observe: in view not drawn', expected: 0, [label]: o.lost + ' ' + o.lostNames.join(','), vs: '-' });
    if (!lowMem && o && a && low(o.filled, a.filled, TOL, 1)) rows.push({ spot: s.id, kind: 'observe: chunks filled', expected: a.filled, [label]: o.filled, vs: 'A' });
  }
  rows.push(...namedRows(A, X, label)); // presence-named.cjs: view-culled stadium roofs (westShown false) are not "missing"
  if (X.obs && A.obs && X.obs.total && !lowMem && low(X.obs.total.filled, A.obs.total.filled, 0.02)) rows.push({ spot: '(island)', kind: 'chunks filled total', expected: A.obs.total.filled, [label]: X.obs.total.filled, vs: 'A' });
}
const slim = inv => ({ tag: inv.tag, obs: inv.obs, visit: inv.visit, onFoot: inv.onFoot });
const pathOf = inv => (inv.obs && inv.obs.pb && /^true/.test(inv.obs.pb) ? 'prebuilt' : 'device');

let PHONE_NOW = false;
async function session(profile, query, mode, variant = 'normal') {
  PHONE_NOW = /iphone|pixel/.test(profile);
  const [base, extra] = PROFILES[profile], eng = L.PROFILES[base].eng, t0 = Date.now(), res = { profile, variant, query, rows: [], notes: [] };
  const b = await L.launch(eng); const ctx = await L.newContext(b, base, { welcome: true, extra }); await ctx.addInitScript({ content: PAGE });
  if (VARIANTS[variant]) await ctx.addInitScript(VARIANTS[variant]);
  if (variant === 'offline-cold') await ctx.addInitScript(() => { try { localStorage.setItem('__ip-offline', '1'); } catch {} });
  try {
    const p = await ctx.newPage(); const w = L.watch(p); var loads = 1;
    await L.openTitle(p, BASE, ['time=day', 'lastspot=0'/* lastspot (Dec 7 2026): always the square start: deterministic */, query].filter(Boolean).join('&'));
    let r = await playIn(p); if (!r.ok) throw new Error(profile + ': not playable');
    if (variant === 'offline') { // warm first visit, then the reload with onLine false
      for (let i = 0; i < 60; i++) { const a = await ev(p, () => (window.__fiArea ? window.__fiArea() : null)); if (!a || a.__err || a.phase === 'off' || (a.phase === 'resident' && a.resident === a.packs) || (/iphone|pixel/.test(profile) && a.phase === 'resident')) break; await p.waitForTimeout(1000); }
      await ev(p, () => localStorage.setItem('__ip-offline', '1')); await p.reload({ waitUntil: 'domcontentloaded' }); loads++;
      r = await playIn(p); if (!r.ok) throw new Error(profile + ': not playable after the offline reload');
      res.onLine = await ev(p, () => navigator.onLine);
    }
    // area streaming must reach 'resident' (desktop: every pack) within AREA_S s of the island being playable (the first frame + controls)
    { const tA = Date.now(); let a = null; const lowM = /iphone|pixel/.test(profile);
      while (Date.now() - tA < AREA_S * 1000) { a = await ev(p, () => (window.__fiArea ? window.__fiArea() : null)); if (!a || a.__err || a.phase === 'off' || (a.phase === 'resident' && (lowM || a.resident === a.packs))) break; await p.waitForTimeout(1000); }
      // rc-lag6 (Dec 3 2026): touch profiles keep ~55 of 96 packs BY DESIGN (areaResidency.ts: touch devices release past RELEASE_R), so their
      // rule is "phase resident, 0 fails, nothing lost near the player" (a game frame around the player draws every live chunk in view)
      let near = null; if (lowM && a && !a.__err && a.phase !== 'off') { const q = await pos(p); if (q && !q.__err) near = await ev(p, ([x, z]) => window.__ipGame(x, z, 150, 2000), [q.x, q.z]); }
      const nearLost = near && !near.__err ? near.lost || 0 : 0;
      const okA = !a || a.__err || a.phase === 'off' || (a.phase === 'resident' && (lowM ? !a.fails && !nearLost : a.resident === a.packs));
      res.areaLoad = a && !a.__err ? { phase: a.phase, resident: a.resident, packs: a.packs, fills: a.fills, fails: a.fails || 0, nearLost: lowM ? nearLost : undefined, s: Math.round((Date.now() - tA) / 1000) } : null;
      if (!okA) res.rows.push({ spot: '(island)', kind: `area: ${lowM ? 'phase resident, 0 fails, nothing lost near the player' : 'resident = packs'} within ${AREA_S} s of Play`, expected: lowM ? 'resident / fails 0 / lost 0' : `${a.packs}/${a.packs} resident`, A: `${a.phase} ${a.resident}/${a.packs} fills ${a.fills} fails ${a.fails || 0}${lowM ? ' lost ' + nearLost + ' ' + ((near && near.lostNames) || []).join(',') : ''}`, vs: '-' }); }
    await p.waitForTimeout(6000); // the arrival
    const move = (await canMove(p)) === true; if (!move) res.notes.push('no move hooks: observe-only, map travel');
    if (ONLY === 'train-return') { // area-ride (Dec 5 2026, AREA-RIDE-DEC5.md): spawn -> board at --train-from -> ride one stop -> get off ->
      // return the way the tour does (--return=tour: Arcade street teleport + room in / out + teleport to spawn; tp: straight teleport; map: map travel)
      if (move) await tp(p, ...SPAWN); await p.waitForTimeout(1500);
      if (c.opt.fly) { res.flight = await fly(p, MIN * 60000, { boost: true }); say('  flight', JSON.stringify(res.flight)); }
      const tT = await ev(p, () => performance.now()); res.train = await train(p, move); say('  train', JSON.stringify(res.train));
      res.trainEnd = await ev(p, () => ({ ...window.__ipEmpty(150, 220), at: (() => { const q = window.__fi2.player.root.position; return [Math.round(q.x), Math.round(q.z)]; })() }));
      const ret = c.str('return', 'tour'); res.ret = ret; const tR0 = await ev(p, () => performance.now());
      if (ret === 'tour') { res.room = await room(p, move); say('  room', JSON.stringify(res.room)); if (move) await tp(p, ...SPAWN); else res.back = await mapTravel(p, /arcade/); }
      else if (ret === 'tp') await tp(p, ...SPAWN); else res.back = await mapTravel(p, new RegExp(c.str('map-to', 'arcade')));
      const tR = await ev(p, () => performance.now()), tL = Date.now(); res.timeline = [];
      for (const at of [0, 2, 5, 10, 30]) {
        while (Date.now() - tL < at * 1000) await p.waitForTimeout(100);
        const e = await ev(p, () => ({ ...window.__ipEmpty(150, 220), st: window.__fiArea ? (({ stuck, stuckMax }) => ({ stuck, stuckMax }))(window.__fiArea()) : null }));
        res.timeline.push({ at, ...e }); say(`  +${at}s`, `r${e.ring}/v${e.view}/n${e.n200}`, JSON.stringify(e.area), JSON.stringify(e.st), JSON.stringify(e.why || {}).slice(0, 300));
      }
      res.log = await ev(p, t => (window.__fiAreaLog ? window.__fiAreaLog(t) : null), tT); res.tReturn = [Math.round(tR0), Math.round(tR)];
      const at = k => res.timeline.find(r => r.at === k) || {};
      { const r = at(2); if ((r.ring || 0) + (r.view || 0) > EMPTY_B) res.rows.push({ spot: '(return)', kind: 'empty chunks near the player at +2 s (ring / view)', expected: '<= ' + EMPTY_B, B: `${r.ring} / ${r.view}`, vs: '-' }); }
      for (const k of [10, 30]) { const r = at(k); if ((r.ring || 0) + (r.view || 0) > 0) res.rows.push({ spot: '(return)', kind: `empty chunks near the player at +${k} s (ring / view)`, expected: 0, C: `${r.ring} / ${r.view} ${JSON.stringify(r.why || {}).slice(0, 160)}`, vs: '-' }); }
      res.ms = Date.now() - t0; res.errs = w.errs; res.shots = []; res.path = 'train-return'; return res;
    }
    const A = c.opt['tour-only'] ? { obs: await ev(p, s => window.__ipInv(s), SPOTS), visit: {}, shots: {} } : await inventory(p, 'A', move); res.path = pathOf(A); res.A = slim(A);
    // rc-23: WHY the page took its path (rc-22 / rc-lag18 desktop offline took 'device' with no reason on record): the pb: rule lines
    res.pbWhy = await ev(p, () => { try { return JSON.parse(localStorage.getItem('fi2-load-beacon-v1')).steps.map(x => String(x[0])).filter(n => /^pb:(off|choose|fallback|support)/.test(n)).join(' | '); } catch { return ''; } });
    if (mode === 'baseline') { res.ms = Date.now() - t0; res.errs = w.errs; await ctx.close(); return res; }
    if (move) { await tp(p, ...SPAWN); await settle(p); } await p.waitForTimeout(1500);
    const STUCK = !c.opt.landing && !c.opt['tour-only']; if (STUCK) await stuckOn(p, 'flight'); // rc-lag19: ar:stuck over the tour
    let p2 = null;
    if (c.opt['second-tab']) { p2 = await ctx.newPage(); await L.openTitle(p2, BASE, ['time=day', 'lastspot=0', query].filter(Boolean).join('&')); res.tab2 = await playIn(p2); await p.bringToFront(); }
    const onHalf = async () => {
      if (c.opt.sabotage) { res.sabotage = await ev(p, () => ({ town: window.__ipSabotage(60, -40, 90, 'hide'), lighthouse: window.__ipSabotage(343, 68, 25, 'dispose') })); }
      if (c.opt['reload-mid']) { await p.reload({ waitUntil: 'domcontentloaded' }); loads++; res.reload = await playIn(p); await p.waitForTimeout(6000); }
    };
const gapsOn = () => p.evaluate(() => { const g = window.__ipGaps = { n: 0, worst: 0, over: 0, frames: 0, t0: performance.now() }; let last = performance.now(); const tick = now => { if (window.__ipGaps !== g) return; const dt = now - last; last = now; g.frames++; if (dt > 100) { g.n++; g.over += dt; } if (dt > g.worst) g.worst = dt; requestAnimationFrame(tick); }; requestAnimationFrame(tick); }).catch(() => {});
    const gapsRead = () => p.evaluate(() => { const g = window.__ipGaps; return g ? { gaps100: g.n, frozenMs: Math.round(g.over), worstMs: Math.round(g.worst), frames: g.frames, s: +((performance.now() - g.t0) / 1000).toFixed(0) } : null; }).catch(() => null);
    if (c.opt.landing) await gapsOn(); // rc-lag12 (Dec 4 2026): frame gaps > 100 ms during the flight + landing, then while standing / walking after it
    res.flight = await fly(p, MIN * 60000, { boost: true, onHalf: (c.opt.sabotage || c.opt['reload-mid']) ? onHalf : null }); say('  flight', JSON.stringify(res.flight));
    if (c.opt.landing) { // area-refill: the phone's flight, then the landing timeline (no inventories)
      const after = typeof c.opt.landing === 'string' ? c.opt.landing : 'stand';
      res.back = await flyTo(p, ...LANDING); res.flightGaps = await gapsRead(); await gapsOn(); say('  landed', JSON.stringify(res.back), 'flight gaps', JSON.stringify(res.flightGaps)); res.after = after; res.timeline = []; const tL = Date.now();
      let walking = null;
      for (const at of [0, 2, 10, 30, 60, 120]) {
        while (Date.now() - tL < at * 1000) await p.waitForTimeout(100);
        const e = await ev(p, () => window.__ipEmpty(150, 220)); res.timeline.push({ at, ...e }); say(`  +${at}s`, JSON.stringify(e).slice(0, 400));
        if (at === 2 && after === 'map') res.map = await mapTravel(p, /arcade/); // rc-lag19: the Square's map label is ARCADE (/square/ matched nothing)
        if (at === 2 && after === 'walk') walking = (async () => { const pts = [[100, -20], [60, -20], [60, -52], [100, -52.8]]; for (let i = 0; Date.now() - tL < 118000; i++) await flyTo(p, ...pts[i % pts.length], 20000).catch(() => {}); })(); // walk mode: steer on foot
      }
      if (walking) await walking.catch(() => {});
      res.afterGaps = await gapsRead();
      const tl = res.timeline, at = k => tl.find(r => r.at === k) || {};
      for (const k of [10, 30, 60, 120]) { const r = at(k); if ((r.ring || 0) + (r.view || 0) > 0) res.rows.push({ spot: '(landing)', kind: `empty chunks near the player at +${k} s (ring / view)`, expected: 0, C: `${r.ring} / ${r.view} ${JSON.stringify(r.why || {}).slice(0, 160)}`, vs: '-' }); }
      res.ms = Date.now() - t0; res.errs = w.errs; return res;
    }
    if (STUCK) await stuckOn(p, 'chute');
    res.chute = await parachute(p); say('  chute', JSON.stringify(res.chute));
    if (STUCK) await stuckOn(p, 'train');
    res.trainFrom = trainFromFor(variant); res.train = await train(p, move, res.trainFrom); say('  train', JSON.stringify(res.train));
    // rc-lag19 (Dec 5 2026): back to town the way a player does: MAP TRAVEL to the Arcade, waiting for the "Loading area" pill to clear
    // (the old debug teleport back is the test artefact of AREA-RIDE-DEC5.md); B = 2 s after that arrival, then the Arcade in / out
    // (room() moves the player a few metres to the door), B2 = 2 s after the exit. No teleport between the far station and B.
    if (STUCK) await stuckOn(p, 'return');
    res.back = await mapTravel(p, /^Travel to ARCADE$/); say('  back', JSON.stringify(res.back));
    if (!res.back || !res.back.label || !(res.back.moved > 20)) res.rows.push({ spot: '(return)', kind: 'map travel to the Arcade did not move the player', expected: 'moved > 20 m', B: JSON.stringify(res.back).slice(0, 140), vs: '-' });
    if (STUCK) await stuckOn(p, 'B');
    await p.waitForTimeout(2000); res.emptyB = await ev(p, () => window.__ipEmpty(150, 220));
    if (STUCK) await stuckOn(p, 'room');
    res.room = await room(p, move); say('  room', JSON.stringify(res.room));
    if (STUCK) await stuckOn(p, 'B2');
    await p.waitForTimeout(2000); res.emptyB2 = move ? await ev(p, () => window.__ipEmpty(150, 220)) : null;
    const gameB = await ev(p, ([x, z]) => window.__ipGame(x, z, 400, 2000), SPAWN); // the real frame first, before any visit
    if (STUCK) { const st = await stuckOff(p); res.stuck = st ? st.by : null; if (!st) res.notes.push('ar:stuck sampler lost (page reloaded)'); }
    if (c.opt['tour-only']) { res.ms = Date.now() - t0; res.errs = w.errs; return res; }
    if (c.opt['shot-b']) { fs.mkdirSync(OUT, { recursive: true }); const f = path.join(OUT, `${profile}-${variant}-B-obs.jpg`); const img = await p.screenshot({ type: 'jpeg', quality: 60, scale: 'css' }).catch(() => null); if (img) { fs.writeFileSync(f, img); res.notes.push('B obs shot ' + f); } }
    const B = await inventory(p, 'B', move); res.B = slim(B); res.gameB = gameB;
    if (move) { await tp(p, ...SPAWN); await settle(p); } await walkMode(p); // the debug teleport back from the last B visit: let it land first
    if (STUCK) await stuckOn(p, 'stand');
    await p.waitForTimeout(c.num("stand", 60) * 1000);
    res.emptyC = await ev(p, () => window.__ipEmpty(150, 220)); // before the C visits move the player
    if (STUCK) { const st = await stuckOff(p); if (st && res.stuck) Object.assign(res.stuck, st.by); }
    res.stuckMaxPage = await ev(p, () => (window.__fiArea ? window.__fiArea().stuckMax : null)); // arearide's own counter (whole page life, incl. the visits' debug teleports): reported only
    const C = await inventory(p, 'C', move); res.C = slim(C);
    for (const [tag, e, max] of [['B', res.emptyB, EMPTY_B], ['B2', res.emptyB2, EMPTY_B], ['C', res.emptyC, 0]]) if (e && !e.__err && (e.ring || 0) + (e.view || 0) > max)
      res.rows.push({ spot: `(player ${e.x},${e.z})`, kind: `area: empty chunks in the keep ring / in view at ${tag}${tag === 'B' ? ' (2 s after the map travel back)' : tag === 'B2' ? ' (2 s after the Arcade exit)' : ''}`, expected: max ? '<= ' + max : 0, [tag === 'B2' ? 'B' : tag]: `ring ${e.ring} view ${e.view} n200 ${e.n200} ${JSON.stringify(e.why || e.keys).slice(0, 140)}`, vs: '-' });
    if (res.stuck) { const bad = Object.entries(res.stuck).filter(([, o]) => o.max > 0); if (bad.length) { res.rows.push({ spot: '(tour)', kind: 'area: an urgent pack waited > 1 s outside a travel hold (ar:stuck / __fiArea().stuck)', expected: 0, C: bad.map(([k, o]) => `${k} ${o.max}`).join(', '), vs: '-' }); res.stuckLog = await ev(p, () => (window.__fiAreaLog ? window.__fiAreaLog(0) : null)); } }
    // area sanity at C: idle and not stuck (same pending count, no fill progress over 4 s), every spot's slots filled on its visit
    const a1 = await ev(p, () => (window.__fiArea ? window.__fiArea() : null)); await p.waitForTimeout(4000); const a2 = await ev(p, () => (window.__fiArea ? window.__fiArea() : null));
    res.area = a2;
    if (a2 && !a2.__err && a2.phase !== 'off') {
      if (a2.pending && a1 && a1.pending === a2.pending && a1.fills === a2.fills) res.rows.push({ spot: '(island)', kind: 'area fills stuck', expected: 'pending 0', C: `pending ${a2.pending} fills ${a2.fills}`, vs: '-' });
      if (a2.fails) { res.notes.push('area fails ' + a2.fails); if (/iphone|pixel/.test(profile)) res.rows.push({ spot: '(island)', kind: 'area: 0 fails at C (touch)', expected: 0, C: a2.fails, vs: '-' }); }
      if (!/iphone|pixel/.test(profile) && (a2.phase !== 'resident' || a2.resident !== a2.packs)) res.rows.push({ spot: '(island)', kind: 'area: every pack resident at C', expected: `${a2.packs}/${a2.packs}`, C: `${a2.phase} ${a2.resident}/${a2.packs}`, vs: '-' });
      for (const s of SPOTS) { const v = C.visit[s.id]; if (v && v.own && v.own.slots > 0) res.rows.push({ spot: s.id, kind: 'area: empty slots after visit', expected: 0, C: v.own.slots, vs: '-' }); }
    }
    // rc-lag19 (e): ONE return by the DEBUG teleport (no travel hold: no player can do this), REPORTED, NOT GATING: stand at the far
    // station 12 s (the phone budget releases the town), teleport to spawn, empty ring / view at +0 / +2 / +5 s; honest threshold 0 at +5 s
    if (move) { const st = SPOTS.find(x => x.id === 'station-' + (res.trainFrom || 'south')); await tp(p, st.x, st.z + 12); await settle(p); await p.waitForTimeout(12000);
      await tp(p, ...SPAWN); const tT = Date.now(), tl = [];
      for (const at of [0, 2, 5]) { while (Date.now() - tT < at * 1000) await p.waitForTimeout(100); const e = await ev(p, () => window.__ipEmpty(150, 220)); tl.push({ at, ring: e.ring, view: e.view, n200: e.n200 }); }
      res.tpReturn = { from: st.id, timeline: tl, ok5: (tl[2].ring || 0) + (tl[2].view || 0) === 0, ok2: (tl[1].ring || 0) + (tl[1].view || 0) === 0 }; }
    if (gameB && gameB.lost > 0) res.rows.push({ spot: '(where the tour ended)', kind: 'in view not drawn (game frame)', expected: 0, B: gameB.lost + ' ' + gameB.lostNames.join(','), vs: '-' });
    const lowMem = !!(A.obs.area && A.obs.area.phase !== 'off' && /iphone|pixel/.test(profile));
    invChecks(res.rows, A, B, 'B', lowMem); invChecks(res.rows, A, C, 'C', lowMem);
    // baseline
    if (!c.opt['no-baseline']) {
      let bl = null; try { bl = JSON.parse(fs.readFileSync(BASELINE, 'utf8')); } catch {}
      const ref = bl && bl.profiles && bl.profiles[profile] && bl.profiles[profile][res.path];
      if (!ref) res.notes.push(`no baseline for ${profile}/${res.path}`);
      else if (move) for (const s of SPOTS) if (ref[s.id]) spotChecks(res.rows, s.id, { own: ref[s.id] }, A.visit[s.id], 'A', 'baseline', true);
    }
    const errs = w.errs.filter(e => !(ALLOW && ALLOW.test(e))); if (errs.length) res.rows.push({ spot: '(page)', kind: 'console errors', expected: 0, C: errs.length + ': ' + errs[0].slice(0, 120), vs: '-' });
    const fb = await L.beaconNames(p, /^pb:fallback/); if (fb.length) res.rows.push({ spot: '(page)', kind: 'fallback beacon', expected: 'none', C: fb.join(','), vs: '-' });
    res.errs = w.errs.slice(0, 20); res.loads = loads + (p2 ? 1 : 0);
    // pictures of failing spots (from the inventory where they failed)
    const bad = new Set(res.rows.map(r => r.spot)); res.shots = [];
    for (const s of SPOTS) if (bad.has(s.id)) for (const [tag, inv] of [['A', A], ['B', B], ['C', C]]) { const img = inv.shots[s.id]; if (!img) continue; fs.mkdirSync(OUT, { recursive: true }); const f = path.join(OUT, `${profile}-${variant}-${s.id}-${tag}.jpg`); fs.writeFileSync(f, img); res.shots.push(f); }
    if (p2) await p2.close().catch(() => {});
  } finally { await ctx.close().catch(() => {}); await b.close().catch(() => {}); }
  res.ms = Date.now() - t0; return res;
}
function baselineOf(inv) { const o = {}; for (const s of SPOTS) { const v = inv.visit[s.id] && inv.visit[s.id].own; if (v && !v.__err) o[s.id] = { filled: v.filled, drawn: v.drawn, tris: v.tris, cover: v.cover, liveDrawn: v.liveDrawn }; } return o; }

L.run('island-presence', async () => {
  fs.mkdirSync(OUT, { recursive: true });
  if (!(await L.waitSwap(9000, 600))) throw new Error('swap above 9000M');
  const all = [];
  if (c.opt['write-baseline']) {
    const bl = { written: new Date().toISOString(), base: BASE, note: 'visit-pass counts per spot; device = ?prebuilt=0, prebuilt = ?prebuilt=1', profiles: {} }, rows = [];
    for (const prof of profs) {
      const d = await session(prof, ['prebuilt=0', c.str('query', '')].filter(Boolean).join('&'), 'baseline');
      const q = await session(prof, ['prebuilt=1&pb_all=1', c.str('query', '')].filter(Boolean).join('&'), 'baseline');
      bl.profiles[prof] = { device: baselineOf(d.A), prebuilt: baselineOf(q.A) }; all.push(d, q);
      if (d.path !== 'device' || q.path !== 'prebuilt') rows.push({ spot: prof, kind: 'path', expected: 'device/prebuilt', A: d.path + '/' + q.path, vs: '-' });
      for (const s of SPOTS) spotChecks(rows, prof + ':' + s.id, d.A.visit[s.id], q.A.visit[s.id], 'A', 'device', true); // the pre-built island must have what the device build has
    }
    const f = L.saveJson(c.opt, 'island-presence', all);
    if (rows.length) { console.log(L.table(rows, ['spot', 'kind', 'expected', 'A', 'vs'])); return { ok: false, line: `island-presence FAIL baseline: the pre-built island and the device build disagree at ${rows.length} checks (not written) json ${f}` }; }
    fs.writeFileSync(BASELINE, JSON.stringify(bl, null, 1)); return { ok: true, line: `island-presence baseline written ${BASELINE} (${profs.join(',')}; both paths agree) json ${f}` };
  }
  // rc-lag6 (Dec 3 2026): each profile x variant prints its result line (always, stdout) the moment it finishes, then its fail table
  for (const prof of profs) for (const v of variants) {
    say(`profile ${prof} ${v}`); const r = await session(prof, c.str('query', ''), 'tour', v); all.push(r);
    console.log(`  ${prof} ${v} ${r.rows.length ? 'FAIL ' + r.rows.length : 'PASS'} ${(r.ms / 1000).toFixed(0)} s path ${r.path} area-load ${JSON.stringify(r.areaLoad)} laps ${r.flight ? r.flight.laps : '-'}${r.path === 'device' && r.pbWhy ? ' why [' + r.pbWhy + ']' : ''} train ${r.train ? r.train.rode : '-'} room ${JSON.stringify(r.room)}`);
    const em = e => e && !e.__err ? `r${e.ring}/v${e.view}/n${e.n200}` : '-';
    if (r.flightGaps) console.log(`    frame gaps > 100 ms: flight + landing ${JSON.stringify(r.flightGaps)} after landing ${JSON.stringify(r.afterGaps)}; fills / releases / resident at +2 / +30 / +120 s: ${(r.timeline || []).filter(t => t.at === 2 || t.at === 30 || t.at === 120).map(t => t.area ? t.area.fills + '/' + t.area.releases + ' ' + t.area.residentMB + 'MB' : '-').join(' -> ')}`);
    if (r.ret) console.log(`    return ${r.ret} from ${r.train && r.train.how} (train end at ${r.trainEnd && r.trainEnd.at}); stuckMax ${Math.max(0, ...(r.timeline || []).map(t => (t.st && t.st.stuckMax) || 0))}; resident/pending/queue at +0: ${r.timeline && r.timeline[0] && r.timeline[0].area ? [r.timeline[0].area.resident, r.timeline[0].area.pending, r.timeline[0].area.queue].join('/') : '-'}`);
    console.log(`    empty near the player (ring / view / 200 m): ${r.timeline ? r.timeline.map(t => '+' + t.at + 's ' + em(t)).join(' ') : 'B ' + em(r.emptyB) + ' B2 ' + em(r.emptyB2) + ' C ' + em(r.emptyC)}`);
    if (r.stuck) console.log(`    ar:stuck max per phase (outside / inside travel holds): ${Object.entries(r.stuck).map(([k, o]) => k + ' ' + o.max + '/' + o.hold).join(', ')}; page stuckMax ${r.stuckMaxPage}; train from ${r.trainFrom} (${r.train && r.train.how}, map ${r.train && r.train.go ? r.train.go.holdMs + ' ms hold' : '-'}); back ${r.back ? (r.back.label + ' hold ' + r.back.holdMs + ' ms moved ' + r.back.moved + ' m') : '-'}`);
    if (r.tpReturn) console.log(`    NOT GATING debug-teleport return from ${r.tpReturn.from}: ${r.tpReturn.timeline.map(t => '+' + t.at + 's r' + t.ring + '/v' + t.view).join(' ')} -> ${r.tpReturn.ok5 ? 'ok' : 'OVER'} (0 at +5 s)`);
    out(`    ${r.profile} ${r.variant} flight ${JSON.stringify(r.flight)} chute ${JSON.stringify(r.chute)} train ${JSON.stringify(r.train)} loads ${r.loads} ${r.notes.join('; ')}`);
    if (r.rows.length) { console.log(`FAIL ${r.profile} ${r.variant} (${r.path}):`); console.log(L.table(r.rows, ['spot', 'kind', 'expected', 'A', 'B', 'C', 'vs'])); if (r.shots.length) console.log('shots: ' + path.dirname(r.shots[0])); }
    try { fs.writeFileSync(path.join(OUT, 'last.json'), JSON.stringify(all, null, 1)); } catch {}
  }
  const f = L.saveJson(c.opt, 'island-presence', all.map(r => ({ ...r }))); fs.writeFileSync(path.join(OUT, 'last.json'), JSON.stringify(all, null, 1));
  const bad = all.filter(r => r.rows.length);
  const sum = all.map(r => `${r.profile}/${r.variant}/${r.path} ${r.rows.length ? 'FAIL ' + r.rows.length : 'ok'} ${(r.ms / 1000).toFixed(0)}s laps ${r.flight ? r.flight.laps : '-'}`).join(', ');
  return { ok: !bad.length, line: `island-presence ${bad.length ? 'FAIL' : 'PASS'} ${sum}${c.opt.sabotage ? ' (sabotage self-test: FAIL expected)' : ''} json ${f}` };
});
