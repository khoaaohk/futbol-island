#!/usr/bin/env node
'use strict';
// area-net (Dec 22 2026, _recovery-nov20/AREA-REFILL-DEC22.md): wherever the player walks, rides or flies, nothing near or in view stays
// missing, nothing is loaded again and again while they stand, and a network drop is over soon after it ends. The area loader
// (lib/town/areaResidency.ts, areaPacks.ts, the stadium policy stadium2Area.ts) on a fake clock, on the LIVE world's bake, with a fake network:
// scripts/dev/area-sim.cjs. About a minute, no browser, no server.
// Proof that it catches the faults: AREA_SIM_REV=a614fa8ca node tests/area-net.cjs = the loader before the fix: rows 1-3, 5-10 and 12-14 fail.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const S = require('../scripts/dev/area-sim.cjs'), B = S.bake('s2');
if (!B) { console.log('area-net: SKIPPED (needs the live world\'s bake: FI_BAKE_S2=1 npm run prebuild)'); process.exit(0); }
const src = f => fs.readFileSync(path.join(S.base, f), 'utf8');
let failed = 0; const ok = async (name, f) => { try { const note = await f(); console.log('ok   ' + name + (note ? '\n     ' + note : '')); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + String(e?.message ?? e).slice(0, 500)); } };
const SQUARE = [103, -20], MUSEUM = [504, 198], holes = s => { const e = s.empty(); return e.ring + e.view; }, fills = s => s.stats().fills;
const stand = (s, x, z, yaw = 0, y = 0, o = {}) => { s.move(x, z, y); s.P.cam = S.behindCam(x, z, yaw, { y, ...o }); };
/** Every 40 m of land. */
const LAND = []; for (let x = -400; x <= 700; x += 40) for (let z = -240; z <= 240; z += 40) if (B.meta.filter(c => Math.hypot(c.sphere[0] - x, c.sphere[2] - z) < 45).length >= 4) LAND.push([x, z]);
const mixed = k => [...LAND].sort((a, b) => (a[0] * 7919 + a[1] * 104729 + k * 31) % 997 - (b[0] * 7919 + b[1] * 104729 + k * 31) % 997);
const TRACK = [[430, -250], [380, -140], [300, -60], [200, -20], [103, -20], [60, 60], [40, 160]];// Summit -> South, near enough
/** 25 m/s along the track, the camera behind and above; the worst it saw. */
async function train(s) { const w = { ring: 0, view: 0, stuck: 0 }; let i = 0, u = 0; while (i < TRACK.length - 1) { const [ax, az] = TRACK[i], [bx, bz] = TRACK[i + 1]; u += 2.5 / Math.hypot(bx - ax, bz - az); if (u >= 1) { i++; u = 0; continue; }
  s.P.train = true; stand(s, ax + (bx - ax) * u, az + (bz - az) * u, Math.atan2(bx - ax, bz - az), 2, { back: 12, up: 6 }); await s.step(100); const e = s.empty(); w.ring = Math.max(w.ring, e.ring); w.view = Math.max(w.view, e.view); w.stuck = Math.max(w.stuck, s.stats().stuck); } s.P.train = false; return w; }
/** Map travel: hold behind the pill like Town's go(), then stand there. Returns how long it was held and what was missing on arrival. */
async function travel(s, to, [x, z], yaw) { const t0 = s.T(); let held = null; const go = () => { stand(s, x, z, yaw); held = s.T() - t0; }; if (!(typeof to === 'string' ? s.R.areaHoldTravel(to, go) : s.R.areaHoldPoint(x, z, 'test', go))) go(); while (held === null) await s.step(50); await s.step(150); return { held, empty: holes(s) }; }
const until = async (s, max, f) => { const t0 = s.T(); while (s.T() - t0 < max) { if (f()) return s.T() - t0; await s.step(100); } return Infinity; };

(async () => {
  await ok('1 every land spot (40 m grid, any order, any heading) on a phone that frees memory: nothing missing near or in view, nothing reloaded while standing', async () => {
    const loops = [], miss = []; let mb = 0;
    for (const [k, cam] of [[0, {}], [3, { aspect: 2.16, fov: 45 }]]) { const s = S.createSim({ bake: B, whole: false, cacheAll: true, cacheMs: 25, decodeMs: 60, frameMs: 33.4, beatMs: 33.4 }); s.start(); await s.step(20000); let n = k;
      for (const [x, z] of mixed(k)) { stand(s, x, z, (n++ * 5 % 8) * Math.PI / 4, 0, cam); await s.step(45000); if (holes(s)) miss.push([x, z] + ''); const f = fills(s); await s.step(22000); if (fills(s) > f) loops.push([x, z] + ' x' + (fills(s) - f)); mb = Math.max(mb, s.stats().residentMB); } }
    assert.deepEqual({ loops: loops.length, miss: miss.length }, { loops: 0, miss: 0 }, `reloading at ${loops.length} spots (${loops.slice(0, 4)}), holes at ${miss.length} (${miss.slice(0, 4)})`); assert.ok(mb <= 100.5, 'the memory budget holds: ' + mb);
    return `${LAND.length} spots x 2 (upright / landscape), at most ${mb.toFixed(1)} MB`; });

  await ok('2 the reported case: everything loaded, the phone warms up (its tier steps down), train from Summit, map travel to the Arcade, looking south: full at +2, +10 and +30 s', async () => {
    const s = S.createSim({ bake: B, whole: true, cacheMs: 25, decodeMs: 60 }); stand(s, ...SQUARE); s.start(); await s.step(40000); stand(s, ...TRACK[0], 0); await s.step(20000); s.whole(false); const w = await train(s); await travel(s, 'store', SQUARE, 0);
    const seen = []; for (const ms of [2000, 8000, 20000]) { await s.step(ms); const e = s.empty(); seen.push(e.ring + '/' + e.view + ' ' + Object.entries(e.packs).map(([id, v]) => id.slice(0, 9) + ' x' + v.n)); }
    assert.deepEqual(seen.map(t => t.trim()), ['0/0', '0/0', '0/0'], 'ring/view empty at +2, +10, +30 s'); return `on the ride at most ${w.ring} empty in the ring, ${w.view} in view`; });

  await ok('3 turning round on the spot: what comes into view is there within 1 s, a second turn loads next to nothing', async () => {
    const out = []; for (const [n, x, z] of [['square', ...SQUARE], ['arcade', 90, 38], ['kit shop', 140, -60], ['pitch', 20, 20]]) { const s = S.createSim({ bake: B, whole: false, cacheAll: true, cacheMs: 25, decodeMs: 60 }); stand(s, x, z); s.start(); await s.step(45000);
      let worst = 0, f = 0; for (const turn of [1, 2]) { f = fills(s); for (let h = 0; h < 12; h++) { stand(s, x, z, h * Math.PI / 6); const ms = await until(s, 3000, () => !holes(s)); worst = Math.max(worst, ms); await s.step(Math.max(0, 1500 - ms)); } f = fills(s) - f; }
      assert.ok(worst <= 1000, `${n}: a hole in view for ${worst} ms`); assert.ok(f <= 12, `${n}: the second turn loaded ${f} packs`); out.push(`${n} ${worst} ms, ${f} packs`); } return out.join('; '); });

  await ok('4 inside the stadium bowl, the real camera in four directions: the policy keeps the outside out and nothing loads in circles', async () => {
    for (const yaw of [0, 1.57, 3.14, -1.57]) { const s = S.createSim({ bake: B, whole: false, cacheAll: true }); s.start(); stand(s, -184, -95); await s.step(20000); stand(s, -287.5, -53.5, yaw); s.G.setStadiumView('inside'); await s.step(40000); const f = fills(s); await s.step(30000); assert.equal(fills(s) - f, 0, 'loads in 30 s, heading ' + yaw); assert.ok(s.stats().residentMB < 45); assert.equal(s.empty().ring, 0); } });

  await ok('5 4 minutes of flying over every border (past the West station too), then standing: at rest after 30 s, within the budget', async () => {
    const out = []; for (const end of [[100, -52.8], MUSEUM, [20, 20]]) { const s = S.createSim({ bake: B, whole: false, cacheMs: 25, decodeMs: 60 }); stand(s, ...SQUARE); s.start(); await s.step(30000); const ring = await S.flight(s, 4, end); await s.step(2000); assert.equal(holes(s), 0, 'empty 2 s after landing at ' + end);
      await s.step(28000); const a = s.stats(); await s.step(45000); const b = s.stats(); assert.deepEqual([b.fills - a.fills, b.releases - a.releases], [0, 0], `loads / releases from +30 to +75 s at ${end}`); assert.equal(holes(s), 0); assert.ok(b.residentMB <= 102, 'MB ' + b.residentMB); assert.equal(ring, 0, 'empty ring in flight'); out.push(b.residentMB.toFixed(0) + ' MB'); } return 'after landing: ' + out.join(', '); });
  // Row 5's `ring` (nothing missing within 150 m in those flights, looked at on every tenth step) stays the goal and is a KNOWN RED since Dec 28 2026: a coin toss, because a piece 139 m or more away is often missing for a tenth to half
  // a second, and of twelve such flights that question failed 10 with the release of Dec 28 (f1a9d7f71) and 5 with the next one. Row 5b beside it is steady: the same twelve flights every time, looked at on every step
  // (50 ms), against what that release did: 3,950 ms in all, 450 ms at a stretch (one step more here, the grain of this measure: 23540e929 has 2,450 and 500), never nearer than 139 m.
  await ok('5b twelve flights over the whole island: what is missing within 150 m is missing briefly, and far away', async () => {
    let all = 0, longest = 0, near = Infinity; for (let v = 0; v < 12; v++) { const s = S.createSim({ bake: B, whole: false, cacheMs: 25, decodeMs: 60 }); stand(s, ...SQUARE); s.start(); await s.step(30000 + v * 770); const step = s.step.bind(s); let run = 0;
      s.step = async ms => { await step(ms); const e = s.empty(); if (!e.ring) { run = 0; return; } all += ms; run += ms; longest = Math.max(longest, run); for (const q of Object.values(e.packs)) if (q.d <= 150) near = Math.min(near, q.d); };
      await S.flight(s, 3 + v % 4 * .4, [[100, -52.8], MUSEUM, [20, 20]][v % 3]); }
    const said = `missing for ${all} ms in all, ${longest} ms at a stretch, ${near === Infinity ? 'nothing' : near + ' m'} at the nearest`; assert.ok(all <= 3950, said); assert.ok(longest <= 500, said); assert.ok(near >= 139, said); return said; });

  await ok('6 a phone that draws 24, 20 or 12 pictures a second: the ring stays full on the train and every arrival is complete', async () => {
    const out = []; for (const fps of [30, 24, 20, 12]) { const ms = 1000 / fps, s = S.createSim({ bake: B, whole: false, cacheAll: true, cacheMs: 40, decodeMs: 80, fillMs: 1.5, frameMs: ms, beatMs: ms }); stand(s, ...TRACK[0], 0); s.start(); await s.step(60000); const w = await train(s), full = await until(s, 120000, () => !holes(s)); await s.step(5000); const t = await travel(s, null, MUSEUM, 1.2);
      assert.ok(w.ring <= 5 && w.stuck <= 1, `${fps} fps: ${w.ring} empty pieces round the player on the ride, ${w.stuck} packs waiting`); assert.ok(full <= 500, `${fps} fps: full ${full} ms after the ride`); assert.equal(t.empty, 0, `${fps} fps: missing on arrival`); assert.ok(t.held <= 6600); out.push(`${fps} fps held ${(t.held / 1000).toFixed(1)} s`); } return out.join(', '); });

  const drop = async (mode, secs, o = {}) => { const t0 = 30000, t1 = t0 + secs * 1000, s = S.createSim({ bake: B, whole: false, cacheMs: 25, decodeMs: 40, mbps: 20, rtt: 80, ...o, net: T => T >= t0 && T < t1 ? mode : 'up' }); stand(s, ...SQUARE); s.start(); await s.step(t0 + 2000); await travel(s, 'station-summit', MUSEUM, 1.2); await s.step(Math.max(0, t1 - s.T())); if (o.event) s.fire(o.event);
    const ms = await until(s, 60000, () => !holes(s)); return { ms, asked: s.N.reqs.filter(r => r.t >= t0 && r.t < t1).length, peak: s.N.peak, s }; };
  await ok('7 a network drop (refused, 503, no answer) while travelling: full within 10 s of its end, few requests during it, at most 4 at once', async () => {
    const out = []; for (const [mode, secs, o] of [['down', 5], ['down', 10], ['down', 20], ['down', 40], ['down', 90], ['503', 20], ['503', 40], ['hang', 20], ['hang', 40], ['hang', 20, { dead: true }], ['hang', 40, { dead: true }]]) { const r = await drop(mode, secs, o), n = mode + (o?.dead ? ' (dead)' : '') + ' ' + secs + ' s';
      assert.ok(r.ms <= (secs <= 10 ? 4000 : 10000), `${n}: full only ${r.ms / 1000} s after it`); assert.ok(r.asked <= 40 + secs, `${n}: ${r.asked} requests`); assert.ok(r.peak <= 4); out.push(`${n}: +${(r.ms / 1000).toFixed(1)} s, ${r.asked}`); } return out.join('; '); });

  await ok('8 "online" again, or the tab is back: at once (2 s), not at the next try', async () => {
    for (const [mode, event, o] of [['down', 'online'], ['down', 'visibilitychange'], ['hang', 'online', { dead: true }]]) { const r = await drop(mode, 40, { ...o, event }); assert.ok(r.ms <= 2500, `${mode} + ${event}: ${r.ms} ms`); } });

  await ok('9 one bad file: the rest loads, it is asked for again now and then only, a file that is gone (404) says so to the update check', async () => {
    const probe = S.createSim({ bake: B, whole: false }); stand(probe, ...SQUARE); probe.start(); await probe.step(20000); const X = B.raw.packs.find(p => p.area !== 'global' && probe.filled.has(p.chunks[0]) && !B.raw.arrival.spawn.packs.includes(p.id)).id;
    for (const code of [503, 404]) for (const whole of [false, true]) { const s = S.createSim({ bake: B, whole, file: id => id === X ? code : 0 }); stand(s, ...SQUARE); s.start(); await s.step(25000); const q = s.stats(), n = s.N.reqs.length, tag = code + (whole ? ' (keeps all)' : '');
      if (whole) assert.equal(q.resident, q.packs - 1, tag + ': all but it'); await s.step(100000); const more = s.N.reqs.slice(n); assert.ok(more.every(r => r.id === X), tag + ': nothing else is asked for'); assert.ok(more.length <= (code === 404 ? 4 : 36), `${tag}: ${more.length} requests in 100 s`);/* two a try (fetchAreaPack's own second one), a try every 8 s after the first half minute */ if (code === 404) assert.ok(s.N.gone >= 1, 'gone() told'); else assert.equal(s.N.gone ?? 0, 0); } });

  await ok('10 a slow phone network: what is near comes first, nothing is dropped half way', async () => {
    const out = []; for (const [mbps, rtt, max] of [[.4, 600, 17], [1.5, 300, 6]]) { const s = S.createSim({ bake: B, whole: false, mbps, rtt }); s.start(); stand(s, ...MUSEUM, 1.2); const ms = await until(s, 90000, () => !holes(s)); assert.ok(ms <= max * 1000, `${mbps} Mbps: full after ${ms / 1000} s`); await s.step(60000); assert.equal(s.N.wasted, 0); assert.equal(s.N.fails, 0); out.push(`${mbps} Mbps ${(ms / 1000).toFixed(0)} s`); } return out.join(', '); });

  await ok('11 everything loaded: not one request, cache read or release in 2 minutes, also after "online" and a tab return', async () => {
    const s = S.createSim({ bake: B, whole: true }); stand(s, ...SQUARE); s.start(); await s.step(40000); assert.equal(s.stats().resident, s.stats().packs); const n = s.N.reqs.length + s.N.cacheHits; s.fire('online'); s.fire('visibilitychange'); await s.step(120000); assert.equal(s.N.reqs.length + s.N.cacheHits - n, 0); assert.equal(s.stats().releases, 0); });

  await ok('12 one broken position frame does not stop the loader from freeing memory', async () => {
    const s = S.createSim({ bake: B, whole: true, cacheMs: 25 }); stand(s, ...SQUARE); s.start(); await s.step(40000); s.whole(false); s.move(NaN, NaN); await s.step(100); s.move(...SQUARE); await s.step(20000); assert.ok(s.stats().residentMB <= 100.5, 'MB ' + s.stats().residentMB); });

  await ok('13 the rules on their own: beatPlan `need`, planResidency `skip`, the west packs\' 220 in / 260 out', () => {
    const { R, A } = S.createSim({ bake: B, policy: false }), b = { bytes: 2 * 1048576, ms: 6 };
    assert.deepEqual(R.beatPlan(5, 50, 50, 0, b, 1), { skip: true, bytes: 0, ms: 0 }, 'needed: one slow frame is left alone'); assert.deepEqual(R.beatPlan(5, 50, 50, 1, b, 1), { skip: false, bytes: R.AREA_BEAT_BYTES, ms: R.AREA_FILL_MS }, 'then a normal slice');
    assert.deepEqual(R.beatPlan(5, 50, 50, 0, b, 2), { skip: false, bytes: b.bytes, ms: b.ms }, 'behind the pill: every frame, the pace budget'); assert.equal(R.beatPlan(5, 50, 50, 7, b).skip, true, 'not needed now: as before');
    const MB = 1048576, tile = (id, x, mb) => ({ id, bytes: 1, chunks: [id], tile: id, tb: [x, 0, x + 50, 50], arr: mb * MB }), packs = [tile('near', -25, 40), tile('a', 160, 30), tile('b', 200, 30), tile('far', 260, 30)], i = { packs, resident: new Set(['near', 'b', 'far']), pending: new Set(), px: 0, pz: 25, release: true, budget: 100 * MB, evict: true };
    assert.deepEqual(A.planResidency(i), { fetch: ['a'], release: ['far'] }); assert.deepEqual(A.planResidency({ ...i, skip: id => id === 'a' }), { fetch: [], release: [] }, 'no room is made for a pack that may not be fetched');
    const S2 = S.createSim({ bake: B }).S2A, west = { x0: -500, z0: -330, x1: -128, z1: 240 }, w = d => [{ id: 'w', chunks: [], tile: 't', tb: [-300, 0, -200, 50] }].filter(() => S2.westAwayRelease([{ id: 'w', chunks: [], tile: 't', tb: [-300, 0, -200, 50] }], new Set(['w']), west, -200 + d, 25).length).length;
    assert.deepEqual([w(219), w(259), w(261)], [0, 0, 1]); });

  await ok('14 a cached pack that is broken inside is thrown away and fetched fresh (it stayed for good: every try and every later visit read the same bytes)', async () => {
    const p = [...B.raw.packs].sort((a, b) => a.bytes - b.bytes)[0], file = path.join(S.base, 'public', p.file.replace(/^\//, '')); if (!fs.existsSync(file)) return 'skipped: no pack files here';
    const good = fs.readFileSync(file), L = require('../scripts/pack-decoder.cjs').addV4(S.load('lib/town/islandPacks.ts')), store = new Map(), gone = [], keys = []; globalThis.location = { search: '' };
    const cache = { match: async u => { keys.push(u); const b = store.get(u) ?? new Uint8Array(p.bytes).fill(7); return new Response(b); }, put: async (u, r) => { store.set(u, new Uint8Array(await r.arrayBuffer())); }, delete: async u => { gone.push(u); store.set(u, good); return true; } };
    const m = { ...B.raw, base: '/island/' + B.id + '/packs/' }, o = { caches: { open: async () => cache, keys: async () => [], delete: async () => true }, fetchImpl: async () => new Response(good) };
    await assert.rejects(L.fetchAreaPack(m, p.id, o)); assert.equal(gone.length, 1, 'deleted from Cache Storage'); assert.equal(gone[0], keys[0]); assert.deepEqual((await L.fetchAreaPack(m, p.id, o)).chunks.map(c => c.key).sort(), [...p.chunks].sort()); });

  await ok('14b closing an island during a valid cache read skips its decode and leaves the pack usable by another reader', async () => {
    const p = [...B.raw.packs].sort((a, b) => a.bytes - b.bytes)[0], file = path.join(S.base, 'public', p.file.replace(/^\//, ''));
    if (!fs.existsSync(file)) return 'skipped: no pack files here';
    const good = fs.readFileSync(file), m = { ...B.raw, base: '/island/' + B.id + '/packs/' };
    for (const pool of [true, false]) {
      let reads = 0, deleted = 0, requests = 0, inflates = 0;
      const L = S.load('lib/town/islandPacks.ts', {}, {
        globalThis: { location: { search: pool ? '' : '?pb_area_pool=0' } },
        DecompressionStream: class extends DecompressionStream { constructor(format) { super(format); inflates++; } },
      }); require('../scripts/pack-decoder.cjs').addV4(L);
      const closed = new AbortController();
      const cache = {
        match: async () => {
          const hit = new Response(good);
          if (++reads > 1) return hit;
          return { arrayBuffer() { const body = hit.arrayBuffer(); closed.abort(); return body; } };
        },
        delete: async () => { deleted++; return true; },
      };
      const options = { caches: { open: async () => cache }, fetchImpl: async () => { requests++; return new Response(good); } };
      const [, other] = await Promise.all([
        assert.rejects(L.fetchAreaPack(m, p.id, { ...options, signal: closed.signal }), { reason: 'aborted' }),
        L.fetchAreaPack(m, p.id, options),
      ]);
      assert.deepEqual(other.chunks.map(c => c.key).sort(), [...p.chunks].sort());
      assert.equal(inflates, 1, 'only the live reader unzips the pack');
      assert.equal(L.areaPoolStats.taken, pool ? 1 : 0);
      assert.equal(deleted, 0); assert.equal(requests, 0);
      other.done?.();
    }
  });

  await ok('15 wiring: Town hands over the camera that drew the picture; a 404 asks for the newer release', () => {
    assert.ok(/areaFrame\(location\.x,location\.z,player\.root\.position\.y,!!trainRide\.active,camera\);/.test(src('components/Town.tsx'))); assert.ok(/gone\(\)\{void updateWatch\(\)\?\.check\(true\);\}/.test(src('lib/town/prebuiltIsland.ts'))); });

  process.exitCode = failed ? 1 : 0; console.log(failed ? `area-net: ${failed} failed` : 'area-net: all ok');
})();
