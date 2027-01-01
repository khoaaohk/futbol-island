'use strict';
// area-sim (Dec 22 2026, AREA-REFILL-DEC22.md): the island's area loader (lib/town/areaResidency.ts + the stadium policy stadium2Area.ts) in
// Node on a FAKE clock, on the real bake, with a fake network. Used by tests/area-net.cjs, tests/area-refill.cjs and by hand:
//   node scripts/dev/area-sim.cjs [--query=...]
// AREA_SIM_REV=<git revision> runs the loader of that revision instead of the working tree's (before / after).
// Nothing here is loaded by the game.
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const base = path.resolve(__dirname, '../..'), req = require('node:module').createRequire(base + '/package.json');
const srcCache = new Map(), REV = process.env.AREA_SIM_REV || '', OF_REV = /^lib\/town\/(areaResidency|areaPacks|stadium2Area|islandPacks)\.ts$/;
const text = file => REV && OF_REV.test(file) ? require('node:child_process').execFileSync('git', ['-C', base, 'show', REV + ':' + file], { encoding: 'utf8', maxBuffer: 1 << 26 }) : fs.readFileSync(path.join(base, file), 'utf8');
function js(file) { let c = srcCache.get(file); if (!c) { c = ts.transpileModule(text(file), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText; srcCache.set(file, c); } return c; }
function load(file, map = {}, extra = {}) {
  const names = Object.keys(extra), mod = { exports: {} };
  new Function('exports', 'module', 'require', ...names, js(file))(mod.exports, mod, id => map[id] ?? req(id), ...names.map(k => extra[k])); return mod.exports;
}
const pub = path.join(base, 'public/island');
/** The bake the live world uses: current-s2.json (the new stadium's world, ON for everyone) else current.json; null = none on this checkout. */
function bake(which = 's2') {
  let id = null; try { id = JSON.parse(fs.readFileSync(path.join(pub, which === 's2' ? 'current-s2.json' : 'current.json'), 'utf8')).comic; } catch { return null; }
  const B = path.join(pub, id, 'packs'); const raw = JSON.parse(fs.readFileSync(path.join(B, 'manifest5.json'), 'utf8')), meta = JSON.parse(fs.readFileSync(path.join(B, 'chunks-meta.json'), 'utf8')).chunks;
  return { id, raw, meta, spheres: new Map(meta.map(c => [c.key, c.sphere])), packOf: new Map(raw.packs.flatMap(p => p.chunks.map(k => [k, p.id]))), pack: new Map(raw.packs.map(p => [p.id, p])) };
}
let land = null;
function s2Land() {
  if (land) return land; const L = f => 'lib/town/' + f, SF = load(L('stadium2/shuttleFirst.ts'));
  land = load(L('stadium2Land.ts'), { './groundPlaces.s2.data': load(L('groundPlaces.s2.data.ts')), './segDistanceTree': load(L('segDistanceTree.ts')), './stadium2/shuttleFirst': SF, './stadium2/railStops': load(L('stadium2/railStops.ts'), { './shuttleFirst': SF }),
    './stadium2/roadLinkTraffic': load(L('stadium2/roadLinkTraffic.ts'), { './roadLinkLanes.data': load(L('stadium2/roadLinkLanes.data.ts')) }), './stadium2/huntBalls': load(L('stadium2/huntBalls.ts'), { '../shoreAll/gate':{stadiumUp:()=>0,shore:()=>null}/* the old, flat heights */, '../../stadium/dripfc': load('lib/stadium/dripfc.ts') }) });
  return land;
}
/**
 * One page. The network: o.net(T) -> 'up' | 'down' (every request fails at once, those in the air too) | '503' (answers with an error) |
 * 'hang' (no byte; what is in the air goes on when the network is back, `o.dead`: never). o.file(id, T) -> 404 | 503 | 0: one bad file.
 * o.mbps / o.rtt: speed (shared by the requests in the air) and answer time. fetchAreaPack below behaves like lib/town/islandPacks.ts's:
 * Cache Storage first, 2 tries 0.5 s apart (not after a 404), a 15 s stall guard per try, the signal, onBytes for network bytes only.
 * o.fillMs: main-thread time of one chunk's fill (default 0). o.frameMs / o.beatMs: Town's frame and the browser's animation frame.
 * o.cacheMs: a pack fetched before comes from Cache Storage in this many ms. o.whole = the strong tier's flag.
 */
function createSim(o = {}) {
  const B = o.bake ?? bake(o.world ?? 's2'); if (!B) return null; const { raw, meta, spheres, packOf, pack } = B;
  let T = 0, seq = 0; const perf = { now: () => T }, timers = [], rafs = [], beacons = [];
  const setT = (f, ms) => { const id = ++seq; timers.push({ id, at: T + Math.max(0, ms || 0), f }); return id; }, clrT = id => { const i = timers.findIndex(t => t.id === id); if (i >= 0) timers.splice(i, 1); };
  const setI = (f, ms) => { const id = ++seq; timers.push({ id, at: T + ms, f, every: ms }); return id; };
  const lis = new Map(), target = { addEventListener: (n, f) => { if (!lis.has(n)) lis.set(n, new Set()); lis.get(n).add(f); }, removeEventListener: (n, f) => { lis.get(n)?.delete(f); } };
  const doc = { hidden: false, ...target }, win = { ...target };
  const fire = n => { for (const f of [...(lis.get(n) ?? [])]) f({ type: n }); };
  globalThis.location = { search: '?pb_area=1&pb_area_release=1' + (o.query ? '&' + o.query : '') }; globalThis.__fiWhole = o.whole === true;
  let paused = false; const pauseFns = new Set();
  const N = { reqs: [], live: 0, peak: 0, bytes: 0, wasted: 0, fails: 0, cacheHits: 0 }, cached = new Set(), wire = new Set(), net = o.net ?? (() => 'up'), rtt = o.rtt ?? 60, Bps = (o.mbps ?? 40) * 125000;
  const A = load('lib/town/areaPacks.ts');
  const sleep = (ms, sig) => new Promise((res, rej) => { const t = setT(() => { sig?.removeEventListener('abort', ab); res(); }, ms), ab = () => { clrT(t); rej(new Error('aborted')); }; if (sig?.aborted) ab(); else sig?.addEventListener('abort', ab, { once: true }); });
  /** One HTTP request; beat() below moves its bytes. */
  const http = (p, opt) => new Promise((res, rej) => { const r = { p, left: p.bytes, at: T + rtt, last: T, onBytes: opt.onBytes, born: net(T) }; N.reqs.push({ t: T, id: p.id }); N.live++; N.peak = Math.max(N.peak, N.live); wire.add(r);
    const end = (f, v) => { if (!wire.delete(r)) return; N.live--; opt.signal?.removeEventListener('abort', ab); if (f === rej) { N.fails++; N.wasted += p.bytes - r.left; } f(v); }, ab = () => end(rej, new Error('aborted'));
    r.ok = () => end(res); r.bad = m => end(rej, new Error(m)); opt.signal?.addEventListener('abort', ab, { once: true }); });
  function wireBeat(dt) { const st = net(T); let go = [];
    for (const r of [...wire]) { if (T - r.last > 15000) { r.bad('aborted (stall)'); continue; } if (st === 'down') { r.bad('Load failed'); continue; } if (st === 'hang') { r.hung = true; continue; } if (r.hung && o.dead) continue; if (T < r.at) continue;
      const code = st === '503' ? 503 : o.file?.(r.p.id, T) || 0; if (code) { r.bad('HTTP ' + code); continue; } go.push(r); }
    for (const r of go) { const n = Math.min(r.left, Bps * dt / 1000 / go.length); r.left -= n; r.last = T; N.bytes += n; r.onBytes?.(n); if (r.left < 1) r.ok(); } }
  const IP = { wholeManifest: m => m.full ?? m, setAreaView: () => {}, packBytesArrived: () => N.bytes, fetchAreaPack: async (m, id, opt = {}) => {
    const p = pack.get(id), out = () => ({ bytes: p.bytes, chunks: p.chunks.map(key => ({ key })), done() {} });
    if (cached.has(id)) { N.cacheHits++; await sleep(o.cacheMs ?? 12, opt.signal); return out(); }
    let last; for (let k = 0; k < 2; k++) { if (opt.signal?.aborted) throw new Error('prebuilt island unavailable: aborted'); try { await http(p, opt); if (o.noCache !== true) cached.add(id); await sleep(o.decodeMs ?? 8); return out(); } catch (e) { last = e; if (opt.signal?.aborted) throw new Error('prebuilt island unavailable: aborted'); if (/HTTP 404/.test(e.message)) break; if (k < 1) await sleep(500, opt.signal); } }
    throw new Error('prebuilt island unavailable: fetch-failed (/island/p/' + id + '.bin: ' + last.message + ')'); } };
  const R = load('lib/town/areaResidency.ts', { './islandPacks': IP, './areaPacks': A, '../loadBeacon': { beacon: s => beacons.push([T, String(s)]) }, './townBake': { townShoreReady: () => true },
    '../videoPlayback': { isVideoPlaying: () => paused, subscribeVideoPlayback: f => { pauseFns.add(f); return () => pauseFns.delete(f); } }, '../fastload': { flOn: k => k === 'pace', flFast: () => false }, '../graphics/paceBudget': load('lib/graphics/paceBudget.ts') },
  { performance: perf, setInterval: setI, clearInterval: clrT, setTimeout: setT, clearTimeout: clrT, requestAnimationFrame: o.raf === false ? undefined : f => { const id = ++seq; rafs.push({ id, f }); return id; }, cancelAnimationFrame: id => { const i = rafs.findIndex(r => r.id === id); if (i >= 0) rafs.splice(i, 1); }, document: doc, window: win, addEventListener: win.addEventListener, removeEventListener: win.removeEventListener });
  const G = load('lib/town/stadium2Gate.ts'); let S2A = null;
  if (o.policy !== false && B.raw.packs.some(p => p.tb && p.tb[0] < -350)) {
    S2A = load('lib/town/stadium2Area.ts', { './areaResidency': R, './stadium2Gate': G, './areaPacks': A, './lastSpot': load('lib/town/lastSpot.ts'), '../loadBeacon': { beacon: () => {} } }, { performance: perf, caches: undefined, localStorage: undefined });
    S2A.setS2AreaDeps({ areaStats: R.areaStats, areaPolicy: R.areaPolicy, areaViewer: R.areaViewer, packDistance: A.packDistance, KEEP_R: A.KEEP_R, FILL_R: A.FILL_R, beacon: s => beacons.push([T, String(s)]) });
  }
  const filled = new Set(), ev = []; const slotBytes = k => { const p = pack.get(packOf.get(k)); return p.arr / p.chunks.length; };
  let upBytes = 0; const api = { spheres, filled: k => filled.has(k), fill: c => { if (filled.has(c.key)) return -1; filled.add(c.key); T += o.fillMs ?? 0;/* the work of one fill on the main thread */ const n = slotBytes(c.key); upBytes += n; return n; }, flush: () => {}, release: k => { if (!filled.has(k)) return 0; filled.delete(k); ev.push([T, 'rel', packOf.get(k)]); return slotBytes(k); }, gone: () => { N.gone = (N.gone ?? 0) + 1; } };
  const glob = raw.packs.filter(p => p.area === 'global').map(p => p.id), arr = new Set([...raw.arrival[o.arrival ?? 'spawn'].packs, ...glob]);
  for (const id of arr) { cached.add(id); for (const k of pack.get(id).chunks) filled.add(k); } if (o.cacheAll) for (const p of raw.packs) cached.add(p.id);
  R.beginAreaResidency({ ...raw, packs: raw.packs.filter(p => arr.has(p.id)), full: raw }, [...arr], api); if (S2A) S2A.installStadium2Area(s2Land());
  const P = { x: 103, z: -20, y: 0, train: false, /** the real camera: null = not told (the old call) */cam: o.cam ?? null }; let mover = null, frameMs = o.frameMs ?? 33.34, beatMs = o.beatMs ?? 1000 / 60, nextTown = 0, nextBeat = beatMs, sinceLoop = 0;
  const flush = async () => { for (let i = 0; i < 12; i++) await null; };
  /** Advance: beats of `beatMs` (default 60 Hz; a slow phone's animation frames come as late as its frames do); Town's frame every `frameMs`; timers at their time. */
  async function step(ms) {
    const end = T + ms; while (T < end - 1e-6) {
      const t1 = Math.min(end, Math.max(nextBeat, T)), t0 = T; let due; while ((due = timers.filter(t => t.at <= t1).sort((a, b) => a.at - b.at || a.id - b.id)[0])) { T = Math.max(T, due.at); if (due.every) due.at += due.every; else timers.splice(timers.indexOf(due), 1); due.f(); await flush(); }
      T = Math.max(T, t1); if (wire.size && T > t0) { wireBeat(T - t0); await flush(); } if (T < nextBeat - 1e-6) continue; nextBeat = Math.max(T, nextBeat + beatMs);
      if (T >= nextTown && !doc.hidden) { nextTown = T + frameMs - .5; if (mover) mover(P, T); R.areaFrame(P.x, P.z, P.y, P.train, P.cam ?? undefined); }
      if (!doc.hidden) { const q = rafs.splice(0); for (const r of q) r.f(T); } await flush(); if (o.onBeat) o.onBeat(T); if (++sinceLoop > 4000) { sinceLoop = 0; await new Promise(r => setImmediate(r)); }
    }
  }
  /** Empty chunks near the player like the release gate's __ipEmpty(150, 220): ring = within KEEP_R; view = within `far` m and in the REAL camera's frustum. */
  function empty(far = 220) {
    const out = { ring: 0, view: 0, packs: {} }, c = P.cam, pl = c ? A.frustumPlanes(A.cameraPose(P.x, P.z, c.eye, c.dir, c.fov, 5000, c.aspect), { fovPad: 0 }) : A.frustumPlanes(A.followPose(P.x, P.z, P.y, { aspect: .46 }), { fovPad: 0 });
    for (const q of meta) { if (filled.has(q.key)) continue; const s = q.sphere, d = Math.hypot(s[0] - P.x, s[2] - P.z) - s[3], ring = d <= A.KEEP_R, view = d <= far && A.sphereInFrustum(pl, s[0], s[1], s[2], s[3]);
      if (ring) out.ring++; if (view) out.view++; if (ring || view) { const id = packOf.get(q.key); (out.packs[id] ??= { n: 0, d: 1e9 }).n++; out.packs[id].d = Math.min(out.packs[id].d, Math.round(d)); } }
    out.why = Object.keys(out.packs).length ? R.areaWhy(meta.filter(q => out.packs[packOf.get(q.key)] && !filled.has(q.key)).map(q => q.key)) : {}; return out;
  }
  const relPacks = (from, to = Infinity) => { const m = new Map(); let last = ''; for (const [t, , id] of ev) if (t >= from && t < to) { const k = id + '@' + t; if (k === last) continue; last = k; m.set(id, (m.get(id) ?? 0) + 1); } return m; };
  return { R, A, G, S2A, B, P, N, step, empty, beacons, relPacks, filled, cached, doc, fire, T: () => T, upBytes: () => upBytes, setMover: f => { mover = f; }, setFrameMs: (v, b = 1000 / 60) => { frameMs = v; beatMs = b; },
    move: (x, z, y = 0) => { P.x = x; P.z = z; P.y = y; }, whole: v => { globalThis.__fiWhole = v; }, pause: v => { paused = v; for (const f of pauseFns) f(v); }, start: () => R.startAreaPhase2(), stats: () => R.areaStats(), log: since => globalThis.__fiAreaLog(since) };
}
/** The default view's camera ("Behind you", lib/town/camViews/core.ts): `back` m behind and `up` m over the walker, looking along `yaw` (0 = +z). */
function behindCam(x, z, yaw, o = {}) { const s = Math.sin(yaw), c = Math.cos(yaw), back = o.back ?? 6, up = o.up ?? 3, y = o.y ?? 0, d = o.down ?? .08, n = Math.hypot(1, d), eye = [x - s * back, y + up, z - c * back], dir = [s / n, -d / n, c / n], e = new Array(16).fill(0);
  e[8] = -dir[0]; e[9] = -dir[1]; e[10] = -dir[2]; e[12] = eye[0]; e[13] = eye[1]; e[14] = eye[2]; e[15] = 1;/* the parts of a THREE camera the loader reads */ return { eye, dir, fov: o.fov ?? 55, aspect: o.aspect ?? .46, matrixWorld: { elements: e } }; }
/** The presence tour's round over the whole island (every border, past the West station): `minutes` at 60 m/s, 20-70 m up, the camera behind; then a landing at `end`. Returns the most empty chunks round the player on the way. */
const TOUR = [[170, -177], [15, -204], [-205, -30], [-303, -30], [-264, 60], [-63, 94], [108, 196], [168, 181], [343, 68], [507, 196], [640, 130], [680, -161], [612, -160], [492, -142], [160, -110], [11, -80], [11, 18]];
async function flight(s, minutes, end) {
  let i = 0, n = 0, yaw = 0, ring = 0; const t0 = s.T(), put = (x, z, y, o) => { s.move(x, z, y); s.P.cam = behindCam(x, z, yaw, { y, ...o }); };
  const to = async ([tx, tz]) => { const d = Math.hypot(tx - s.P.x, tz - s.P.z), k = Math.min(1, 3 / d); yaw = Math.atan2(tx - s.P.x, tz - s.P.z); put(s.P.x + (tx - s.P.x) * k, s.P.z + (tz - s.P.z) * k, 20 + 25 * (1 + Math.sin(s.T() / 9000)), { back: 14, up: 9, down: .35 }); await s.step(50); if (++n % 10 === 0) ring = Math.max(ring, s.empty().ring); return d; };
  while (s.T() - t0 < minutes * 60000) if (await to(TOUR[i]) < 30) i = (i + 1) % TOUR.length;
  while (Math.hypot(end[0] - s.P.x, end[1] - s.P.z) > 4) await to(end); put(...end, 0, {}); await s.step(50); return ring;
}
module.exports = { createSim, bake, s2Land, load, behindCam, flight, base };

if (require.main === module) (async () => {
  const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
  const s = createSim({ query: arg('query', ''), whole: true }); if (!s) { console.log('area-sim: no bake'); return; }
  s.start(); await s.step(40000); const say = (tag, e = s.empty()) => { const q = s.stats(); console.log(tag.padEnd(26), `resident ${q.resident}/${q.packs} ${q.residentMB.toFixed(1)}MB fills ${q.fills} rel ${q.releases} stuck ${q.stuck}/${q.stuckMax} | empty ring ${e.ring} view ${e.view}`, JSON.stringify(e.why).slice(0, 300)); };
  say('strong tier, spawn +40 s'); s.whole(false); await s.step(10000); say('stepped down +10 s'); await s.step(30000); say('+40 s'); const f0 = s.stats().fills, t0 = s.T(), u0 = s.upBytes(); await s.step(30000); say('+70 s');
  console.log('standing 30 s: fills', s.stats().fills - f0, 'uploaded MB', ((s.upBytes() - u0) / 1048576).toFixed(1), 'released packs', JSON.stringify([...s.relPacks(t0)]));
})();
