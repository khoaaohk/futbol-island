#!/usr/bin/env node
'use strict';
// area-ride (Dec 5 2026, AREA-RIDE-DEC5.md): the phone residency planner (lib/town/areaResidency.ts, low memory) on a fake clock on the real
// bake: settle at spawn, go to the south station, ride east, jump home (the release gate's train leg + return). The keep ring's missing
// packs are URGENT; old rule: requests only on the 400 ms plan tick, 2 per tick = ~5 packs/s (the gate's 6 empty chunks at +2 s).
// lag_arearide (ON by default since Dec 5 2026; `&lag_arearide=0` = old rule): requested at once (jump, every finished upload, each tick) up to URGENT_REQUESTS; never urgent-and-waiting > 1 s.
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript'), assert = require('node:assert');
const base = path.resolve(__dirname, '..'), req = require('node:module').createRequire(base + '/package.json');
const pub = path.join(base, 'public'); let cur;
try { cur = JSON.parse(fs.readFileSync(path.join(pub, 'island/current.json'), 'utf8')).comic; } catch { console.log('area-ride: SKIPPED (no bake: node --expose-gc scripts/bake-island.cjs)'); process.exit(0); }
const BASE = path.join(pub, 'island', cur, 'packs');
const raw = JSON.parse(fs.readFileSync(path.join(BASE, 'manifest5.json'), 'utf8')), meta = JSON.parse(fs.readFileSync(path.join(BASE, 'chunks-meta.json'), 'utf8')).chunks;
function run(query, lat = 10) {
  let T = 0; const perf = { now: () => T }, timers = [], fakeTimeout = (f, ms) => { timers.push({ at: T + (ms || 0), f }); return timers.length; };
  const loadTs = (file, map) => { const code = ts.transpileModule(fs.readFileSync(path.join(base, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
    const mod = { exports: {} }; new Function('exports', 'module', 'require', 'performance', 'setInterval', 'requestAnimationFrame', 'document', 'setTimeout', code)(mod.exports, mod, id => map[id] ?? req(id), perf, undefined, undefined, undefined, fakeTimeout); return mod.exports; };
  globalThis.location = { search: '?pb_area=1&pb_area_release=1' + (query ? '&' + query : '') };
  const A = loadTs('lib/town/areaPacks.ts', {});
  const IP = { wholeManifest: m => m.full ?? m, setAreaView: () => {}, fetchAreaPack: (m, id) => new Promise(res => { const p = raw.packs.find(q => q.id === id); fakeTimeout(() => res({ bytes: p.bytes, chunks: p.chunks.map(key => ({ key })), done() {} }), lat); }) };
  const R = loadTs('lib/town/areaResidency.ts', { './islandPacks': IP, './areaPacks': A, '../loadBeacon': { beacon: () => {} }, './townBake': { townShoreReady: () => true },
    '../videoPlayback': { isVideoPlaying: () => false, subscribeVideoPlayback: () => () => {} }, '../fastload': { flOn: () => false, flFast: () => false }, '../graphics/paceBudget': { PACE_PHONE: {}, PACE_DESKTOP: {}, paceSliceBytes: () => 1 } });
  const spheres = new Map(meta.map(c => [c.key, c.sphere])), filled = new Set();
  const api = { spheres, filled: k => filled.has(k), fill: c => { if (filled.has(c.key)) return -1; filled.add(c.key); return 1000; }, flush: () => {}, release: k => { if (!filled.has(k)) return 0; filled.delete(k); return 1000; } };
  const glob = raw.packs.filter(p => p.area === 'global').map(p => p.id), arr = new Set([...raw.arrival.spawn.packs, ...glob]);
  for (const id of arr) for (const k of raw.packs.find(p => p.id === id).chunks) filled.add(k);
  R.beginAreaResidency({ ...raw, packs: raw.packs.filter(p => arr.has(p.id)), full: raw }, [...arr], api);
  let px = 103, pz = -20; const st = { px: () => px, pz: () => pz };
  const step = async ms => { const end = T + ms; while (T < end) { T += 50; R.areaFrame(px, pz, 0, false); if (T % 400 === 0) R.planTick();
    for (let i = 0; i < timers.length; i++) if (timers[i].at <= T) { const t = timers.splice(i--, 1)[0]; t.f(); } await null; await null; } };
  const ringEmpty = () => { let n = 0; for (const c of meta) if (!filled.has(c.key) && Math.hypot(c.sphere[0] - px, c.sphere[2] - pz) - c.sphere[3] <= A.KEEP_R) n++; return n; };
  return { R, A, step, ringEmpty, move: (x, z) => { px = x; pz = z; }, T: () => T, st };
}
(async () => {
  const out = {};
  for (const [arm, q] of [['off', 'lag_arearide=0'], ['on', '']]) { // Dec 5 2026 (push 16): arearide ON by default, =0 = the old rule
    const s = run(q); s.R.startAreaPhase2(); await s.step(30000);
    assert.equal(s.ringEmpty(), 0, arm + ': ring full at spawn after 30 s');
    s.move(160, 221); await s.step(20000); // the south station (the gate's teleport), then the ride east along the south line
    for (let i = 0; i <= 40; i++) { s.move(160 + (504 - 160) * i / 40, 221 - 22 * i / 40); await s.step(1000); }
    s.move(103, -20); const t0 = s.T(), r = { at0: s.ringEmpty() }; let full = null, stuckMax = 0;
    for (let k = 0; k < 200 && (full == null || s.T() - t0 < 30000); k++) { await s.step(50); const st = s.R.areaStats(); if (s.T() - t0 > 1100 && st.stuck > stuckMax) stuckMax = st.stuck; if (full == null && s.ringEmpty() === 0) full = s.T() - t0; }
    r.fullMs = full; r.stuckAfter1s = stuckMax; const a = s.R.areaStats(); r.rel0 = a.releases; r.fills0 = a.fills;
    await s.step(60000); const b = s.R.areaStats(); r.standRel = b.releases - a.releases; r.standFills = b.fills - a.fills; r.mb = +b.residentMB.toFixed(1); r.ringC = s.ringEmpty();
    out[arm] = r;
  }
  console.log(JSON.stringify(out));
  assert(out.off.at0 > 20, 'the ride emptied the town ring (repro): ' + out.off.at0);
  assert(out.off.fullMs > 2000, 'old rule: the ring takes > 2 s to refill (5 packs/s): ' + out.off.fullMs);
  assert(out.on.fullMs != null && out.on.fullMs <= 1000, 'lag_arearide: the ring is full within 1 s of the jump: ' + out.on.fullMs);
  assert.equal(out.on.stuckAfter1s, 0, 'lag_arearide: no urgent pack waits > 1 s (ar:stuck)');
  assert.equal(out.on.ringC, 0); assert.equal(out.off.ringC, 0);
  assert(out.on.standRel <= out.off.standRel && out.on.standFills <= out.off.standFills, 'no churn while standing: ' + JSON.stringify([out.on.standRel, out.off.standRel]));
  assert(out.on.mb <= out.off.mb + 0.1, 'resident MB not higher after the refill: ' + out.on.mb + ' vs ' + out.off.mb);
  // rc-lag19 (Dec 5 2026): the release gate's honest presence tour (ISLAND-PRESENCE-DEC3.md "Dec 5"): source pins
  { const fs = require('fs'), path = require('path'), rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    const ip = rd('scripts/dev/release/island-presence.cjs'), gate = rd('scripts/dev/release/gate.cjs');
    assert(/EMPTY_B = c\.num\('empty-b', 0\)/.test(ip), 'gate B limit is 0 (no "<= 4" allowance)');
    assert(/trainFromFor = v => \(TRAIN_FROM === 'random' \? null : TRAIN_FROM \|\| \(v === 'normal' \? 'south' : 'summit'\)\)/.test(ip), 'the tour boards at a far station: south (normal) / summit (offline)');
    assert(/res\.back = await mapTravel\(p, \/\^Travel to ARCADE\$\/\)/.test(ip), 'the tour returns by map travel to the Arcade (the map label is ARCADE)');
    assert(/\[data-area-hold\]/.test(ip), 'map travel waits for the Loading area pill');
    assert(/outside a travel hold \(ar:stuck/.test(ip), 'ar:stuck over the tour is a FAIL row');
    assert(/NOT GATING debug-teleport return/.test(ip) && !/kind: [^\n]*debug-teleport/.test(ip), 'the debug-teleport return is reported, not a row');
    assert(/const GATE_WAIVERS = \[\];/.test(gate), 'no gate waivers');
    console.log('area-ride: gate pins ok'); }
  console.log('area-ride: ok');
})().catch(e => { console.error(e); process.exit(1); });
