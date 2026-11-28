// Pose v1.3 probe (Nov 27 2026): two real WebSocket clients on a LOCAL dev relay (MP_PORT, default 8810; never the owner's 8800).
// A runs 15 Hz (Anim) or 10 Hz (v1.2) for 10 s; B measures A-send -> B-receive latency and bytes/s. Run with Node 22+ (global WebSocket):
//   MP_PORT=8810 node multiplayer/dev-relay/server.mjs &   then   /opt/homebrew/bin/node scripts/mp-smooth-probe.mjs [anim|old]
const port = Number(process.env.MP_PORT ?? 8810), mode = process.argv[2] ?? 'anim', anim = mode === 'anim';
const base = `http://127.0.0.1:${port}`;
const { code } = await (await fetch(base + '/party', { method: 'POST' })).json();
const LOOK = new Array(12).fill(0), CapLive = 1, CapBall = 2, CapAnim = 65536;
function client() {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/party/${code}/ws`);
  const c = { ws, got: [], bytes: 0, capsX: 0 };
  ws.onmessage = (ev) => { const s = String(ev.data); c.bytes += s.length; const m = JSON.parse(s); c.got.push([performance.now(), m]);
    if (m[0] === 47) c.capsX = m[1];
    if (m[0] === 32) ws.send(JSON.stringify([11, (m[1] & 255 & (CapLive | CapBall)) | (anim ? c.capsX & CapAnim : 0)])); };
  return new Promise((res) => { ws.onopen = () => { ws.send(JSON.stringify([0, 1, LOOK, null, null])); setTimeout(() => res(c), 300); }; });
}
const A = await client(), B = await client();
let seq = 0;
const sendPose = (x, ext) => A.ws.send(JSON.stringify([1, seq++, x, 0, 0, 0, 20, 1, 0, 0, ...(ext ? ext : [])]));
B.ws.send(JSON.stringify([1, 0, 20, 0, 0, 0, 0, 13, 0, 0]));
await new Promise((r) => setTimeout(r, 400));
const sent = new Map(), t0 = performance.now(), gap = anim ? 67 : 100;
B.got.length = 0; B.bytes = 0;
let x = 0, upBytes = 0;
await new Promise((done) => {
  const iv = setInterval(() => {
    x += anim ? 3 : 5; const ext = anim ? [16384, 0, 45, 0, 0, (x * 7) & 255, 0, 0, 0] : null;
    sent.set(x, performance.now()); sendPose(x, ext); upBytes += JSON.stringify([1, seq, x, 0, 0, 0, 20, 1, 0, 0, ...(ext ?? [])]).length;
    if (performance.now() - t0 > 10000) { clearInterval(iv); setTimeout(done, 500); }
  }, gap);
});
const lat = [];
for (const [at, m] of B.got) if (m[0] === 33) for (let i = 0; i + 10 <= m[2].length; i += 10) { const s = sent.get(m[2][i + 1]); if (s !== undefined) lat.push(at - s); }
lat.sort((a, b) => a - b);
const q = (p) => lat[Math.min(lat.length - 1, Math.floor(p * lat.length))]?.toFixed(1);
console.log(JSON.stringify({ mode, poses: lat.length, perSec: +(lat.length / 10).toFixed(1), relayLatP50: q(.5), relayLatP95: q(.95), relayLatMax: q(1), downBps: Math.round(B.bytes / 10), upBps: Math.round(upBytes / 10), tails: B.got.filter(([, m]) => m[0] === 33 && m.length === 5).length }));
A.ws.close(); B.ws.close();
process.exit(0);
