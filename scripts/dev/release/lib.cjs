'use strict';
// Shared helpers for the release toolkit (scripts/dev/release/*). Not deployed (.vercelignore drops scripts/*), not imported by the app.
// Machine rules baked in (.claude/worktrees/_recovery-nov20/AGENT-MACHINE-RULES.md): headless Chrome via channel 'chrome' with
// --mute-audio, one browser at a time, everything closed on exit / SIGINT / SIGTERM, swap check before heavy steps, heavy lock.
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), https = require('https');
const cp = require('child_process');
const ROOT = path.resolve(__dirname, '../../..');
const REPO = (() => { const m = /^(.*futbol-island)\/\.claude\/worktrees\//.exec(ROOT); return m ? m[1] : ROOT; })();
const HEAVY_LOCK = path.join(REPO, '.claude/worktrees/_recovery-nov20/heavy.lock');

// ---------- cli ----------
function cli(usage, argv = process.argv.slice(2)) {
  if (argv.includes('--help') || argv.includes('-h')) { console.log(usage.trim()); process.exit(0); }
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const eq = a.indexOf('='); if (eq > 0) opt[a.slice(2, eq)] = a.slice(eq + 1); else opt[a.slice(2)] = true; } else pos.push(a);
  }
  return { pos, opt, num: (k, d) => (opt[k] !== undefined && opt[k] !== true ? Number(opt[k]) : d), str: (k, d) => (opt[k] !== undefined && opt[k] !== true ? String(opt[k]) : d) };
}
const baseUrl = s => { if (!/^https?:\/\//.test(s || '')) { console.error('need a base URL, e.g. http://localhost:9672'); process.exit(2); } return s.replace(/\/+$/, ''); };

// ---------- cleanup (browsers, proxies, child processes by PID) ----------
const closers = [], pids = new Set();
let closing = null;
const onCleanup = fn => { closers.push(fn); return fn; };
const trackPid = pid => { if (pid) pids.add(pid); return pid; };
function killPids() { for (const pid of pids) { try { process.kill(pid, 'SIGTERM'); } catch {} } pids.clear(); }
async function cleanup() { if (closing) return closing; closing = (async () => { for (const f of closers.splice(0).reverse()) { try { await f(); } catch {} } killPids(); })(); return closing; }
process.on('exit', killPids);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { cleanup().finally(() => process.exit(130)); });
// run(main): main returns {ok:boolean, line:string, ...}; prints the one summary line, closes everything, exits non-zero on FAIL.
async function run(name, main) {
  let res;
  try { res = await main(); } catch (e) { res = { ok: false, line: `${name} FAIL error: ${String(e && e.message || e).slice(0, 200)}` }; if (process.env.DEBUG) console.error(e); }
  await cleanup();
  console.log(res.line);
  process.exit(res.ok ? 0 : 1);
}

// ---------- machine state ----------
const swapUsedMB = () => { try { const m = /used = ([\d.]+)M/.exec(cp.execSync('sysctl -n vm.swapusage').toString()); return m ? +m[1] : 0; } catch { return 0; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitSwap(maxMB = 9000, maxWaitS = 600) { const t = Date.now(); while (swapUsedMB() > maxMB && Date.now() - t < maxWaitS * 1000) await sleep(15000); return swapUsedMB() <= maxMB; }
// heavy lock (AGENT-MACHINE-RULES.md 2 + "Dec 5 2026 addition"): mkdir, then heavy.lock/owner = "<job> pid <pid> <hh:mm:ss>" at once; release
// removes owner + dir (on cleanup, exit, SIGINT / SIGTERM). Another agent's lock is NEVER removed here: a stale one (no owner file and
// older than 5 min, or an owner PID that is not running) is reported once and waited on. Re-entrant: a second call returns the same release.
let heldRel = null;
const lockOwner = () => { try { return fs.readFileSync(path.join(HEAVY_LOCK, 'owner'), 'utf8').trim(); } catch { return null; } };
const pidAlive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
function ancestors(pid = process.pid, n = 12) { const out = []; let p = pid; for (let i = 0; i < n && p > 1; i++) { try { p = +cp.execFileSync('ps', ['-o', 'ppid=', '-p', String(p)]).toString().trim(); } catch { break; } if (p > 1) out.push(p); } return out; }
/** The lock exists and its owner line names one of this process's ancestors (the caller took it for us). */
function heavyLockHeldByCaller() { const o = lockOwner(); const m = o && /\bpid (\d+)\b/.exec(o); return !!m && ancestors().includes(+m[1]); }
async function heavyLock(job = 'release-' + path.basename(process.argv[1] || 'script', '.cjs')) {
  if (heldRel) return heldRel;
  const t = Date.now(); let said = false;
  for (;;) {
    try { fs.mkdirSync(HEAVY_LOCK); break; } catch {
      if (!said) { const o = lockOwner(), m = o && /\bpid (\d+)\b/.exec(o); let age = 0; try { age = Date.now() - fs.statSync(HEAVY_LOCK).mtimeMs; } catch {}
        if ((!o && age > 5 * 60 * 1000) || (m && !pidAlive(+m[1]))) { said = true; console.log(`heavy lock looks STALE (${o || 'no owner file'}, ${Math.round(age / 60000)} min): report it to the coordinator; waiting`); } }
      if (Date.now() - t > 120 * 60 * 1000) throw new Error('heavy lock not free after 120 min (owner: ' + (lockOwner() || 'none') + ')');
      await sleep(1000);// rc-lag1: 15 s polling lost the lock to every other waiter for 50 min
    }
  }
  try { fs.writeFileSync(path.join(HEAVY_LOCK, 'owner'), `${job} pid ${process.pid} ${new Date().toTimeString().slice(0, 8)}\n`); } catch {}
  const rel = () => { if (!heldRel) return; heldRel = null; try { fs.rmSync(path.join(HEAVY_LOCK, 'owner'), { force: true }); } catch {} try { fs.rmdirSync(HEAVY_LOCK); } catch {} };
  heldRel = rel; onCleanup(async () => rel()); process.on('exit', rel);
  return rel;
}

// ---------- playwright ----------
let _pw; const pw = () => _pw || (_pw = require(path.join(ROOT, 'node_modules/playwright')));
const PROFILES = {
  iphone: { eng: 'webkit', device: 'iPhone 13' },
  ipad: { eng: 'webkit', device: 'iPad Pro 11' },
  pixel: { eng: 'chrome', device: 'Pixel 7' },
  desktop: { eng: 'chrome', viewport: { width: 1440, height: 900 } },
  deskwk: { eng: 'webkit', viewport: { width: 1440, height: 900 } }, // desktop Safari-like (title-smooth verify: ?prebuilt=1 timings)
};
// WebKit has no --mute-audio: every WebKit context gets this before any page code (AGENT-MACHINE-RULES.md "Sound")
const MUTE = () => { const P = HTMLMediaElement.prototype, play = P.play; P.play = function () { try { this.muted = true; this.volume = 0; } catch {} return play.apply(this, arguments); }; for (const K of ['AudioContext', 'webkitAudioContext']) { const C = window[K]; if (!C) continue; window[K] = class extends C { constructor(...a) { super(...a); try { const g = this.createGain(); g.gain.value = 0; g.connect(super.destination); Object.defineProperty(this, 'destination', { get: () => g }); } catch {} } }; } };
async function launch(eng) {
  const P = pw();
  const b = eng === 'webkit' ? await P.webkit.launch({ headless: true })
    : await P.chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--ignore-gpu-blocklist', ...(process.env.FI_CHROME_ARGS || '').split(' ').filter(Boolean)] });
  onCleanup(() => b.close());
  return b;
}
function ctxOpts(profile) {
  const pr = PROFILES[profile]; if (!pr) throw new Error('unknown profile ' + profile);
  if (pr.viewport) return { viewport: pr.viewport };
  const d = { ...pw().devices[pr.device] }; delete d.defaultBrowserType; return d;
}
// Dec 2 sound rule (AGENT-MACHINE-RULES.md): WebKit has no --mute-audio; every context gets MUTE before any page script
// staff flag (dev hooks / no-gating) + optional "welcome done" so first-run screens do not interfere
async function newContext(browser, profile, { welcome = false, extra = {} } = {}) {
  const ctx = await browser.newContext({ ...ctxOpts(profile), ...extra });
  await ctx.addInitScript(MUTE);
  await ctx.addInitScript(w => { try { localStorage.setItem('fi-staff', '1'); if (w) localStorage.setItem('fi2-welcome-v1', 'completed'); } catch {} }, welcome);
  return ctx;
}
// a persistent (real-profile) context: needed by the crash-mark harness (storage survives page closes, like a phone)
async function persistentContext(profile, { eng } = {}) {
  const pr = PROFILES[profile], e = eng || pr.eng, udd = fs.mkdtempSync(path.join(os.tmpdir(), 'fi-rel-'));
  const o = { ...ctxOpts(profile), headless: true };
  const ctx = e === 'webkit' ? await pw().webkit.launchPersistentContext(udd, o) : await pw().chromium.launchPersistentContext(udd, { ...o, channel: 'chrome', args: ['--mute-audio', '--use-angle=metal'] });
  onCleanup(async () => { try { await ctx.close(); } catch {} try { fs.rmSync(udd, { recursive: true, force: true }); } catch {} });
  await ctx.addInitScript(MUTE);
  await ctx.addInitScript(() => { try { localStorage.setItem('fi-staff', '1'); localStorage.setItem('fi2-welcome-v1', 'completed'); } catch {} });
  return ctx;
}
function watch(p, t0 = Date.now()) {
  const L = { errs: [], warns: [], island: [], packReqs: 0 }; const ts = () => ((Date.now() - t0) / 1000).toFixed(1);
  p.on('pageerror', e => L.errs.push(ts() + ' PAGEERR ' + String(e.message).slice(0, 200)));
  p.on('console', m => { const t = m.type(); if (t === 'error') L.errs.push(ts() + ' ' + m.text().slice(0, 200)); else if (t === 'warning') L.warns.push(ts() + ' ' + m.text().slice(0, 160)); });
  p.on('request', r => { const u = r.url(); if (/\/island\//.test(u)) { L.island.push(ts() + ' ' + u.replace(/^https?:\/\/[^/]+/, '').slice(0, 90)); if (isPack(u)) L.packReqs++; } });
  return L;
}
const isPack = u => /\/packs\/p\d+-|\/island\/p\/[0-9a-f]{16}\.bin/.test(u);
const READY = () => !!(document.querySelector('[data-job-wallet]') && window.__fi2 && window.__fi2.world && window.__fi2.teleport && !document.querySelector('[data-island-return-loading]'));
// Hydration-safe first-run / resume: tap whatever shows until the wallet + __fi2.world exist. Returns {ok, playToReady (s), tPlay}.
async function play(p, { timeout = 200000 } = {}) {
  const t = Date.now(); let tPlay = null;
  const tap = async l => { try { if (await l.count() && await l.first().isVisible()) { await l.first().click({ timeout: 1500 }); return true; } } catch {} return false; };
  while (Date.now() - t < timeout) {
    if (await p.evaluate(READY).catch(() => false)) break;
    await tap(p.locator('[data-title-start]')); await tap(p.getByRole('button', { name: 'Get my code' })); await tap(p.getByRole('button', { name: 'I saved it' }));
    const pl = p.getByRole('button', { name: /^Play(?!\s*with)/ }); // area-load-2: never the 'Play with friends' panel
    if (await pl.count().catch(() => 0) && await pl.first().isVisible().catch(() => false)) { if (!tPlay) tPlay = Date.now(); await tap(pl); }
    await p.waitForTimeout(500);
  }
  const ok = Date.now() - t < timeout;
  return { ok, tPlay, playToReady: ok && tPlay ? +((Date.now() - tPlay) / 1000).toFixed(1) : null };
}
async function openTitle(p, base, query = '') {
  await p.goto(base + '/play' + (query ? '?' + query : ''), { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForSelector('[data-title-start],[data-title-card],[data-title-state],[data-title-fixing-try]', { timeout: 120000 }).catch(() => {});
}

// ---------- beacons ----------
// localStorage 'fi2-load-beacon-v1' = {steps:[[name, tMs, ...]]}; names like 'pb:choose packs', 'pb:fallback ...', 'sharp:...'
const beaconSteps = p => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('fi2-load-beacon-v1')).steps.map(s => [String(s[0]), s[1]]); } catch { return []; } }).catch(() => []);
const beaconNames = async (p, re) => (await beaconSteps(p)).map(s => s[0]).filter(n => re.test(n));
const pbChoice = async p => (await beaconNames(p, /^pb:(choose|fallback)/))[0] || null;
const chunkCount = p => p.evaluate(() => { let n = 0; try { window.__fi2.scene.traverse(o => { if (o.name && o.name.startsWith('island-chunk-')) n++; }); } catch {} return n; }).catch(() => null);
const pbState = p => p.evaluate(() => { const F = window.__fi2; return F && F.prebuilt ? F.prebuilt.active + '/' + F.prebuilt.phase : null; }).catch(() => null);
const failRecord = p => p.evaluate(() => localStorage.getItem('fi2-pb-fail-v1')).catch(() => null);
const hideTab = (p, h) => p.evaluate(h => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange'));
}, h);
const blockMain = (p, ms) => p.evaluate(ms => { const t = performance.now(); while (performance.now() - t < ms) {} }, ms).catch(() => {});

// ---------- throttles / proxies ----------
const NET = { slow4g: { latency: 562.5, downloadThroughput: 180000, uploadThroughput: 84375 }, fast4g: { latency: 150, downloadThroughput: 506250, uploadThroughput: 84375 } };
async function cdp(p, { cpu, net } = {}) {
  const c = await p.context().newCDPSession(p);
  if (cpu) await c.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  if (net) { await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions', { offline: false, ...NET[net] }); }
  return c;
}
// bandwidth-limited pass-through proxy for ONE origin (the base URL); route /island/ pack requests to http://127.0.0.1:<port> to use it.
function throttleProxy(base, bytesPerSec) {
  const u = new URL(base), lib = u.protocol === 'https:' ? https : http;
  const srv = http.createServer((req, res) => {
    const up = lib.request({ host: u.hostname, port: u.port || (u.protocol === 'https:' ? 443 : 80), path: req.url, method: req.method, headers: { ...req.headers, host: u.host } }, r => {
      res.writeHead(r.statusCode, r.headers); const q = []; let busy = false, ended = false;
      const tick = () => { if (!q.length) { busy = false; if (ended) res.end(); return; } busy = true; const b = q.shift(), n = Math.max(1, Math.floor(bytesPerSec / 10));
        if (b.length > n) { q.unshift(b.subarray(n)); res.write(b.subarray(0, n)); } else res.write(b); setTimeout(tick, 100); };
      r.on('data', d => { q.push(d); if (!busy) tick(); }); r.on('end', () => { ended = true; if (!busy) res.end(); });
    });
    up.on('error', () => res.destroy()); req.pipe(up);
  });
  return new Promise(resolve => srv.listen(0, '127.0.0.1', () => {
    const close = () => new Promise(r => { srv.closeAllConnections && srv.closeAllConnections(); srv.close(() => r()); });
    onCleanup(close); resolve({ port: srv.address().port, close });
  }));
}

// ---------- WebKit WebContent footprint ----------
const wcPids = () => { try { return cp.execSync("pgrep -f 'WebKitWebProcess|WebContent'").toString().trim().split(/\s+/).map(Number); } catch { return []; } };
const footprintMB = pid => { try { const s = cp.execSync(`footprint -p ${pid} 2>/dev/null | grep -E "phys_footprint:"`).toString(); const m = /phys_footprint:\s+([\d.]+)\s+(KB|MB|GB|B)/.exec(s); return m ? +m[1] * ({ B: 1, KB: 1024, MB: 1048576, GB: 1073741824 }[m[2]]) / 1048576 : 0; } catch { return 0; } };
// call before launching WebKit; sampler() sums the footprint (MB) of WebContent processes that appeared after
// rc-lag2 verify (Dec 2): only WebContent processes first seen within claimMs of the sampler start count (other agents' WebKit pages started
// later on this shared Mac were added to the total: ~700 MB "peaks"). Call the sampler once right after newPage so the page's process is claimed.
function footprintSampler(claimMs = 15000) { const before = new Set(wcPids()); const per = {}; const t0 = Date.now(), mine = new Set(), late = new Set(); const f = () => { let t = 0; for (const x of wcPids().filter(x => !before.has(x))) { if (!mine.has(x) && !late.has(x)) (Date.now() - t0 < claimMs ? mine : late).add(x); if (!mine.has(x)) continue; const v = footprintMB(x); t += v; per[x] = Math.max(per[x] || 0, Math.round(v)); } return Math.round(t); }; f.mine = () => mine.size; f.late = () => late.size; return f; }

// ---------- output ----------
function table(rows, cols) {
  const cell = (r, c) => { const v = typeof c === 'function' ? c(r) : r[c]; return v === undefined || v === null ? '-' : String(v); };
  const heads = cols.map(c => (typeof c === 'string' ? c : c.name)), fns = cols.map(c => (typeof c === 'string' ? r => r[c] : c.get));
  const data = rows.map(r => fns.map(f => { const v = f(r); return v === undefined || v === null ? '-' : String(v); }));
  const w = heads.map((h, i) => Math.max(h.length, ...data.map(d => d[i].length)));
  const line = a => a.map((s, i) => s.padEnd(w[i])).join('  ');
  return [line(heads), line(w.map(n => '-'.repeat(n))), ...data.map(line)].join('\n');
}
const sec = (a, b) => (a && b ? +((b - a) / 1000).toFixed(1) : null);
// verbose output goes to stderr only with --verbose; default is quiet (the one summary line on stdout)
function reporter(opt) { return { say: (...a) => { if (opt.verbose) console.error(...a); }, out: (...a) => { if (opt.table || opt.verbose) console.log(...a); } }; }
function writeJson(file, obj) { if (!file) return; fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true }); fs.writeFileSync(file, JSON.stringify(obj, null, 1)); }

// JSON result: --json=<file> or <tmpdir>/fi-release/<tool>-<time>.json (never inside the repo); returns the path
function saveJson(opt, tool, obj) { const f = typeof opt.json === 'string' ? opt.json : path.join(os.tmpdir(), 'fi-release', `${tool}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`); writeJson(f, obj); return f; }

module.exports = { MUTE, saveJson, ROOT, REPO, cli, baseUrl, run, onCleanup, trackPid, cleanup, swapUsedMB, waitSwap, heavyLock, heavyLockHeldByCaller, HEAVY_LOCK, sleep, pw, PROFILES, launch, newContext, persistentContext, watch, isPack, READY, play, openTitle,
  beaconSteps, beaconNames, pbChoice, chunkCount, pbState, failRecord, hideTab, blockMain, NET, cdp, throttleProxy, wcPids, footprintMB, footprintSampler, table, sec, reporter, writeJson };
