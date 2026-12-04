#!/usr/bin/env node
'use strict';
// area-refill sim (Dec 4 2026, AREA-REFILL-DEC4.md): the phone residency planner (lib/town/areaResidency.ts, low memory) driven on a fake
// clock over a boost flight round the island (the presence tour's LOOP, ~60 m/s, 20-70 m up), then a landing at the start; prints the
// chunks near the player that are EMPTY at landing / +2 / +10 / +30 / +60 / +120 s and why (pack resident / pending / budget).
// usage: node scripts/dev/area-refill-sim.cjs [--minutes=4] [--lat=300] [--query=...] [--json]
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const base = path.resolve(__dirname, '../..'), req = require('node:module').createRequire(base + '/package.json');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const MIN = +arg('minutes', 4), LAT = +arg('lat', 300), Q = arg('query', ''), JSONOUT = process.argv.includes('--json'), STAND = arg('stand', 'stand');
let T = 0; const perf = { now: () => T };
const timers = []; // fake setTimeout for the fetch latency
const fakeTimeout = (f, ms) => { timers.push({ at: T + (ms || 0), f }); return timers.length; };
function loadTs(file, map) {
  const code = ts.transpileModule(fs.readFileSync(path.join(base, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mod = { exports: {} };
  new Function('exports', 'module', 'require', 'performance', 'setInterval', 'requestAnimationFrame', 'document', code)(mod.exports, mod, id => map[id] ?? req(id), perf, undefined, undefined, undefined);
  return mod.exports;
}
globalThis.location = { search: '?pb_area=1&pb_area_release=1' + (Q ? '&' + Q : '') };
const pub = path.join(base, 'public'), cur = JSON.parse(fs.readFileSync(path.join(pub, 'island/current.json'), 'utf8')).comic, BASE = path.join(pub, 'island', cur, 'packs');
const raw = JSON.parse(fs.readFileSync(path.join(BASE, 'manifest.json'), 'utf8')), meta = JSON.parse(fs.readFileSync(path.join(BASE, 'chunks-meta.json'), 'utf8')).chunks;
const A = loadTs('lib/town/areaPacks.ts', {});
const IP = { wholeManifest: m => m.full ?? m, setAreaView: () => {},
  fetchAreaPack: (m, id) => new Promise(res => { const p = raw.packs.find(q => q.id === id); fakeTimeout(() => res({ bytes: p.bytes, chunks: p.chunks.map(key => ({ key })), done() {} }), LAT); }) };
const R = loadTs('lib/town/areaResidency.ts', { './islandPacks': IP, './areaPacks': A, '../loadBeacon': { beacon: () => {} }, './townBake': { townShoreReady: () => true },
  '../videoPlayback': { isVideoPlaying: () => false, subscribeVideoPlayback: () => () => {} }, '../fastload': { flOn: () => false, flFast: () => false },
  '../graphics/paceBudget': { PACE_PHONE: {}, PACE_DESKTOP: {}, paceSliceBytes: () => 1 } });
const spheres = new Map(meta.map(c => [c.key, c.sphere])), packOf = new Map(); for (const p of raw.packs) for (const k of p.chunks) packOf.set(k, p.id);
const filled = new Set();
const COST = { n: 0, sum: 0, max: 0 }; let LANDED = -1; const relAfter = new Set();
const TRACE = process.env.TRACE ? new Set(process.env.TRACE.split(",")) : null, ev = [];
const api = { spheres, filled: k => filled.has(k), fill: c => { if (filled.has(c.key)) return -1; filled.add(c.key); if (TRACE && (TRACE.has("all") ? T > 270000 : TRACE.has(packOf.get(c.key)))) ev.push(["fill", packOf.get(c.key), T]); return 1000; }, flush: () => {}, release: k => { if (!filled.has(k)) return 0; filled.delete(k); if (LANDED >= 0 && T > LANDED + 20000) relAfter.add(packOf.get(k)); if (TRACE && (TRACE.has("all") ? T > 270000 : TRACE.has(packOf.get(k)))) ev.push(["rel", packOf.get(k), T]); return 1000; } };
// the arrival (spawn set + globals) is in; phase 2 from there
const glob = raw.packs.filter(p => p.area === 'global').map(p => p.id), arr = new Set([...raw.arrival.spawn.packs, ...glob]);
for (const id of arr) for (const k of raw.packs.find(p => p.id === id).chunks) filled.add(k);
const view = { ...raw, packs: raw.packs.filter(p => arr.has(p.id)), full: raw };
R.beginAreaResidency(view, [...arr], api);
let px = 103, pz = -20, py = 0, mover = null;
async function step(ms) { // 50 ms frames: Town's areaFrame, the plan timer every 400 ms, fetch timers; uploads run synchronously (no rAF)
  const end = T + ms;
  while (T < end) { T += 50; if (mover) mover(); R.areaFrame(px, pz, py, false); if (T % 400 === 0) { const h = process.hrtime.bigint(); R.planTick(); const us = Number(process.hrtime.bigint() - h) / 1000; COST.n++; COST.sum += us; if (us > COST.max) COST.max = us; }
    for (let i = 0; i < timers.length; i++) if (timers[i].at <= T) { const t = timers.splice(i--, 1)[0]; t.f(); }
    await null; await null; }
}
const START = [100, -52.8];
function inventory(tag) {
  const pose = A.followPose(px, pz, 0, { far: A.FILL_R }), pl = A.frustumPlanes(pose), out = { tag, t: T, ring: 0, view: 0, near200: 0, list: [] };
  const st = R.areaStats();
  for (const c of meta) { if (filled.has(c.key)) continue; const s = c.sphere, d = Math.hypot(s[0] - px, s[2] - pz) - s[3], ds = Math.hypot(s[0] - START[0], s[2] - START[1]);
    const ring = d <= A.KEEP_R, vw = d <= A.FILL_R && A.sphereInFrustum(pl, s[0], s[1], s[2], s[3]), n200 = ds < 200 + s[3];
    if (ring) out.ring++; if (vw) out.view++; if (n200) out.near200++; if (ring || vw || n200) out.list.push([packOf.get(c.key), Math.round(d), ring ? 'ring' : vw ? 'view' : '200']); }
  const packs = {}; for (const [id, d, w] of out.list) { packs[id] = packs[id] || { n: 0, d: 1e9, w }; packs[id].n++; packs[id].d = Math.min(packs[id].d, d); }
  out.packs = packs; out.resident = st.resident; out.residentMB = +st.residentMB.toFixed(1); out.pending = st.pending; delete out.list; return out;
}
(async () => {
  R.startAreaPhase2(); await step(30000); // settle at spawn
  const res = { start: inventory('start') };
  const LOOP = [[103, -20], [170, -177], [15, -204], [-205, -30], [-303, -30], [-264, 60], [-63, 94], [108, 196], [168, 181], [343, 68], [507, 196], [640, 130], [680, -161], [612, -160], [492, -142], [160, -110], [11, -80], [11, 18]];
  let wi = 0, t0 = T, metres = 0; const V = 60;
  while (T - t0 < MIN * 60000) { const [tx, tz] = LOOP[wi]; const d = Math.hypot(tx - px, tz - pz); if (d < 30) { wi = (wi + 1) % LOOP.length; continue; }
    const s = Math.min(d, V * 0.05); px += (tx - px) / d * s; pz += (tz - pz) / d * s; py = 20 + 25 * (1 + Math.sin(T / 9000)); metres += s; await step(50); }
  // fly back to the start and come down
  for (;;) { const [tx, tz] = START, d = Math.hypot(tx - px, tz - pz); if (d < 1) break; const s = Math.min(d, V * 0.05); px += (tx - px) / d * s; pz += (tz - pz) / d * s; py = Math.max(0, Math.min(py, d / 4)); await step(50); }
  py = 0; res.metres = Math.round(metres);
  res.landed = inventory('landed'); LANDED = T;
  for (const [tag, ms] of [['+2', 2000], ['+10', 8000], ['+30', 20000], ['+60', 30000], ['+120', 60000]]) {
    if (STAND === 'walk' && !mover) { const t1 = T; mover = () => { const a = (T - t1) / 6000; px = START[0] - 30 + 30 * Math.cos(a); pz = START[1] + 30 * Math.sin(a); }; } // 5 m/s, a 30 m circle
    await step(ms); res[tag] = inventory(tag); }
  res.planTickUs = { mean: Math.round(COST.sum / COST.n), max: Math.round(COST.max) }; res.churn = [...relAfter]; // packs released later than 20 s after the landing (a player standing / walking a small loop)
  if (JSONOUT) { console.log(JSON.stringify(res)); return; }
  for (const k of ['start', 'landed', '+2', '+10', '+30', '+60', '+120']) { const r = res[k]; console.log(`${k.padEnd(7)} empty ring ${r.ring} view ${r.view} near200 ${r.near200} | resident ${r.resident} ${r.residentMB}MB pending ${r.pending} | ${Object.entries(r.packs).slice(0, 8).map(([id, v]) => `${id}:${v.n}@${v.d}${v.w[0]}`).join(' ')}`); }
  console.log('flight', res.metres, 'm', 'landed at', res.landed.t, 'released after +20 s:', res.churn.join(',') || 'none', 'planTick us', JSON.stringify(res.planTickUs)); if (TRACE) { const seen = new Set(); console.log(ev.filter(e => { const k = e.join(); const kk = e[0] + e[1] + Math.round(e[2] / 1000); if (seen.has(kk)) return false; seen.add(kk); return true; }).map(e => e[0] + ' ' + e[1] + ' ' + (e[2] / 1000).toFixed(1)).join(' | ')); }
})();
