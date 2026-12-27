// Friends in the grown sea over real sockets (Cap.Sea, Dec 26 2026): the dev relay of this checkout and the one of a released commit (read from
// git), each as its own process, with bots that are the REAL client connection (lib/multiplayer/connection.ts) of either version.
//   node --experimental-websocket multiplayer/bots/sea.mjs [--old 72a6b9bf5] [--ports 10510,10511] [--sec 34] [--no-cost]
// 1. A party of 12 on each relay: 8 new clients swim once round the rim of the whole sea between them (its four corners too) at the speed of the
//    Current with a push, 60 m down, then rest; 4 released clients walk on the beach and fly along the old border. Every bot must read every packet
//    and end up with every other bot where that pair of versions allows: the true spot, or held at the old border at the surface.
// 2. Public worlds of 20: what a relay's tick costs and sends, released relay against this one, everybody inside the old box, then far out.
// Prints a table; exit 1 on any fault. Stops the relays it started (by pid) and removes its folder. Never talks to anything but 127.0.0.1.
import { createRequire } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

if (typeof WebSocket === 'undefined') { console.error('run with: node --experimental-websocket'); process.exit(2); }
process.env.NEXT_PUBLIC_MULTIPLAYER = '1';
const { loadTs } = createRequire(import.meta.url)('../dev-relay/loadTs.cjs');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const OLD = arg('old', '72a6b9bf5'), PORTS = arg('ports', '10510,10511').split(',').map(Number), SEC = Number(arg('sec', 34));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const faults = []; const fault = (s) => { if (faults.length < 20) faults.push(s); };

const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mp-sea-'))), kids = []; // (the real path: the server only starts when it is the file node was given)
const stop = () => { for (const k of kids.splice(0)) try { process.kill(k.pid, 'SIGTERM'); } catch { /* gone */ } fs.rmSync(dir, { recursive: true, force: true }); };
process.on('exit', stop); process.on('SIGINT', () => process.exit(130)); process.on('SIGTERM', () => process.exit(143));
/** A file of the released commit and everything it imports, written into `dir` (all of lib would be 64 MB). */
const git = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 1 << 26 }), have = new Set(String(git('ls-tree', '-r', '--name-only', OLD, '--', 'lib', 'multiplayer')).split('\n')), took = new Set();
function take(f) {
  if (took.has(f)) return; took.add(f); const src = git('show', `${OLD}:${f}`); fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), src);
  if (/\.ts$/.test(f)) for (const m of String(src).matchAll(/from\s+['"](\.[^'"]+)['"]/g)) { const base = path.posix.join(path.posix.dirname(f), m[1]), hit = [base + '.ts', base + '/index.ts'].find((x) => have.has(x)); if (hit) take(hit); }
}
for (const f of have) if (/^multiplayer\/(protocol|relay\/src|dev-relay)\//.test(f)) take(f); take('lib/multiplayer/connection.ts');
fs.symlinkSync(fs.realpathSync(path.join(ROOT, 'node_modules')), path.join(dir, 'node_modules'));
const tree = { new: ROOT, old: dir }, code = {};
for (const v of ['new', 'old']) code[v] = { P: loadTs(path.join(tree[v], 'multiplayer/protocol/index.ts')), conn: loadTs(path.join(tree[v], 'lib/multiplayer/connection.ts')) };
const { S, Mode, Zone, Cap } = code.new.P, O = code.old.P.WORLD_BOUNDS, OFFER = JSON.stringify([S.CapsX, Cap.Sea]);

async function relay(v, port) {
  const k = spawn(process.execPath, [path.join(tree[v], 'multiplayer/dev-relay/server.mjs')], { env: { ...process.env, MP_PORT: String(port), MP_WORLD_OPEN: '1', MP_DEV: '1' }, stdio: ['ignore', 'pipe', 'inherit'] });
  kids.push(k); await new Promise((ok, no) => { k.stdout.once('data', ok); k.once('exit', (c) => no(Error(`the ${v} relay ended (${c})`))); });
  const http = `http://127.0.0.1:${port}`; return { v, http, ws: http.replace('http', 'ws'), metrics: async () => (await fetch(http + '/dev/metrics')).json() };
}
/** One player: the connection of version `v` on relay `R`; every packet is read by that version's own parser, and counted. */
function bot(v, R, i, party) {
  const { P, conn } = code[v], b = { v, i, id: -1, at: new Map(), unread: [], codes: [], longestIn: 0, longestOut: 0, in: 0, out: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0, mode: Mode.Walk, zone: Zone.Main };
  class Socket {
    constructor(url) {
      const w = this.w = new WebSocket(url); w.onopen = () => this.onopen?.(); w.onerror = () => this.onerror?.(); w.onclose = (e) => { if (!b.done) b.codes.push(e.code); this.onclose?.(e); };
      w.onmessage = (e) => { b.in++; b.longestIn = Math.max(b.longestIn, e.data.length); if (!P.parseServer(e.data) && !(v === 'old' && R.v === 'new' && e.data === OFFER)) b.unread.push(e.data); this.onmessage?.(e); };
    }
    get readyState() { return this.w.readyState; }
    send(t) { b.out++; b.longestOut = Math.max(b.longestOut, t.length); this.w.send(t); }
    close(c) { this.w.close(c); }
  }
  const none = { getItem: () => null, setItem() {}, removeItem() {} }, ip = `?devip=sea-${i}`;
  const c = b.c = conn.createPartyConnection({ WebSocketImpl: Socket, storage: none, tabStorage: none, locks: null, beacon: null, visibility: { hidden: () => false, on: () => () => {} },
    url: (k) => `${R.ws}/party/${k}/ws`, lobbyUrl: () => `${R.http}/world${ip}`, worldUrl: (s) => `${R.ws}/world/${s}/ws${ip}`, worldLeaveUrl: () => null });
  const put = (id, p) => { if (p) b.at.set(id, p); };
  c.onMessage((m) => {
    if (m[0] === S.Welcome) { b.id = m[2]; for (const r of m[7]) put(r[0], r[4]); } else if (m[0] === S.Joined) put(m[1][0], m[1][4]); else if (m[0] === S.Left) b.at.delete(m[1]);
    else if (m[0] === S.Poses) for (let k = 2; k < m.length; k += 9) put(m[k], m.slice(k + 1, k + 9)); else if (m[0] === S.Live) for (let k = 0; k < m[2].length; k += 10) put(m[2][k], m[2].slice(k + 1, k + 9));
  });
  const LOOK = [3, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5, 8]; if (party) c.join(party, { look: LOOK, nick: 'Bot' }); else c.joinWorld({ look: LOOK });
  b.tell = () => { const deep = b.zone === Zone.Sea ? -1.43 + (c.caps & Cap.Sea ? b.y : 0) : b.y; // as lib/under/isleRoom.ts: the true depth only where the relay knows the sea
    c.sendPose([Math.round(b.x * 10), Math.round(deep * 10), Math.round(b.z * 10), 0, Math.min(255, Math.round(Math.hypot(b.vx, b.vz) * 10)), b.mode, b.zone, 0], Date.now()); };
  return b;
}
async function live(bots) { for (let i = 0; i < 100 && bots.some((b) => b.c.status !== 'live'); i++) await wait(50); await wait(300); for (const b of bots) if (b.c.status !== 'live') fault(`bot ${b.i} (${b.v}) is ${b.c.status}`); }
/** `sec` seconds: `move(bot, t, dt)` ten times a second; land and air report then, the sea every other or third time (four a second). */
async function play(bots, sec, move) {
  const t0 = Date.now(); let last = t0; while (Date.now() - t0 < sec * 1000) { await wait(50); const now = Date.now(), dt = (now - last) / 1000; last = now;
    for (const b of bots) { move(b, (now - t0) / 1000, dt); if (now - (b.told ?? 0) >= (b.zone === Zone.Sea ? 250 : 100)) { b.told = now; b.tell(); } } }
}
const leave = async (bots) => { for (const b of bots) { b.done = true; b.c.leave(); } await wait(300); };

// ---- 1. the whole sea
const [W, E, N, SO] = [-870, 1250, -712, 690], RIM = [[W, N], [190, N], [E, N], [E, -11], [E, SO], [190, SO], [W, SO], [W, -11]], SPEED = 28.6;
async function whole(R) {
  const res = await (await fetch(R.http + '/party', { method: 'POST' })).json(), party = String(res.code).replace(/-/g, '');
  const bots = []; for (let i = 0; i < 12; i++) { bots.push(bot(i < 8 ? 'new' : 'old', R, i, party)); await wait(30); } await live(bots);
  const goal = (b) => RIM[(b.i + 1) % 8]; for (const b of bots) if (b.i < 8) { [b.x, b.z] = RIM[b.i]; b.y = -60; b.mode = Mode.Swim; b.zone = Zone.Sea; } else if (b.i === 11) { b.x = -500; b.z = -300; b.y = 30; b.mode = Mode.Jetpack; } else { b.x = -300 + b.i * 3; b.z = 0; }
  const step = (b, t, dt) => {
    if (b.i === 11) { b.vz = t < SEC ? 10 : 0; b.z += b.vz * dt; return; } if (b.i >= 8) { b.vx = t < SEC ? 1.5 * Math.cos(t) : 0; b.x += b.vx * dt; return; }
    const [gx, gz] = goal(b), dx = gx - b.x, dz = gz - b.z, d = Math.hypot(dx, dz), k = Math.min(1, SPEED * dt / (d || 1)); b.x += dx * k; b.z += dz * k; b.vx = d > 1 ? dx / d * SPEED : 0; b.vz = d > 1 ? dz / d * SPEED : 0;
  };
  await play(bots, 8, (b) => { b.vx = b.vz = 0; }); /* there (the first Warp and its retry), then off */ await play(bots, SEC + 14, step);
  let pairs = 0, wide = 0; for (const a of bots) for (const b of bots) if (a !== b) {
    pairs++; const p = a.at.get(b.id), far = R.v === 'new' && a.v === 'new' && b.v === 'new'; if (far && b.i < 8) wide++;
    const clamp = (v, lo, hi) => (far ? v : Math.max(lo, Math.min(hi, v))), x = clamp(b.x * 10, O.minX, O.maxX), z = clamp(b.z * 10, O.minZ, O.maxZ), y = b.zone === Zone.Sea ? (far ? -614 : -14) : b.y * 10;
    if (!p || Math.hypot(p[0] - x, p[2] - z) > 12 || Math.abs(p[1] - y) > 1 || p[6] !== b.zone) fault(`${R.v} relay: ${a.v} bot ${a.i} has ${b.v} bot ${b.i} at ${p}, not at ${[x, y, z].map(Math.round)}`);
  }
  for (const b of bots) { if (b.unread.length) fault(`${R.v} relay: ${b.v} bot ${b.i} could not read ${b.unread.length} packets, e.g. ${b.unread[0].slice(0, 90)}`); if (b.codes.length) fault(`${R.v} relay: bot ${b.i} was closed: ${b.codes}`); if (b.i < 8 && Math.hypot(b.x - goal(b)[0], b.z - goal(b)[1]) > 1) fault(`bot ${b.i} did not arrive (raise --sec)`); }
  const top = (k) => Math.max(...bots.map((b) => b[k])), sum = (k) => bots.reduce((n, b) => n + b[k], 0);
  console.log(`${R.v} relay, party of 12 round the whole sea: ${pairs} pairs right (${wide} at the true far spot), ${sum('in')} packets read, ${sum('out')} sent, longest ${top('longestOut')} up / ${top('longestIn')} down`); await leave(bots);
}

// ---- 2. the cost of a tick
async function cost(R, name, spot, mix) {
  const bots = []; for (let i = 0; i < 20; i++) { const b = bot(R.v === 'old' || (mix && i % 2) ? 'old' : 'new', R, i, null); b.x = spot[0] + (i % 5) * 4; b.z = spot[2] + Math.floor(i / 5) * 4; b.y = spot[1]; b.mode = Mode.Swim; b.zone = Zone.Sea; bots.push(b); await wait(25); } await live(bots);
  const go = (b, t, dt) => { b.vx = 4 * Math.cos(t + b.i); b.x += b.vx * dt; }; await play(bots, 7, go); const a = await R.metrics(); await play(bots, 15, go); const z = await R.metrics(), n = z.ticks - a.ticks;
  for (const b of bots) if (b.unread.length || b.codes.length) fault(`${name}: ${b.v} bot ${b.i}: unread ${b.unread.length}, closed ${b.codes}`); if (Object.keys(z.worlds ?? {}).length === 0) fault(name + ': no world');
  console.log(`${name.padEnd(52)} ${((z.tickMsTotal - a.tickMsTotal) / n).toFixed(3)} ms a step, ${Math.round((z.bytesOut - a.bytesOut) / 15 / 20)} bytes a second to each, longest packet ${z.maxFrameOut}`); await leave(bots); await wait(400);
}

const A = await relay('new', PORTS[0]), B = await relay('old', PORTS[1]); console.log(`relays: this checkout on ${PORTS[0]} (pid ${kids[0].pid}), ${OLD} on ${PORTS[1]} (pid ${kids[1].pid})`);
await Promise.all([whole(A), whole(B)]);
if (!process.argv.includes('--no-cost')) for (let round = 0; round < 2; round++) { await cost(B, 'released relay, world of 20 inside the old box', [-300, -10, 0]); await cost(A, 'this relay, the same', [-300, -10, 0]); await cost(A, 'this relay, all far out and deep', [-850, -60, -700]); await cost(A, 'this relay, the same, every other one an old tab', [-850, -60, -700], true); }
for (const f of faults) console.log('FAULT ' + f); console.log(faults.length ? 'NOT RIGHT' : 'all right'); process.exit(faults.length ? 1 : 0);
