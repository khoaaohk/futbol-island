// Rooms party (Dec 2 2026, _recovery-nov20/ROOMS-PARTY-HANDOFF.md): friends' characters inside the IN-PAGE rooms. A fake relay = the
// real RoomCore (multiplayer/relay/src/roomCore.ts) with a fake clock; each client is its own module graph (its own store, connection
// singleton, interpolators) over a fake connection that speaks the real wire to that RoomCore. In-page clients run exactly what the
// island page runs: the island runtime (townBridge createPartyRuntime) + the room layer on the SAME connection with ownBeat:false,
// handed to the runtime with setRoomLayer (useRoomParty with an island bridge; the Arcade: lib/rooms/arcadeInpageParty.ts).
// Standalone clients run what a room page runs (createRoomParty owning the beat; the Arcade: createArcadeParty + attachArcadeLayer).
// No browser, no network.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), ts = require('typescript'), T = require('three');
const ROOT = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { loadTs } = require('../multiplayer/dev-relay/loadTs.cjs');
let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL', name); throw e; } };

function load(file, over, ctx, cache) {
  const full = path.join(ROOT, file);
  if (cache.has(full)) return cache.get(full).exports;
  const m = { exports: {} }; cache.set(full, m);
  const out = ts.transpileModule(read(file), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(out, { module: m, exports: m.exports, process: { env: {} }, document: { createElement: () => ({ getContext: () => null, width: 0, height: 0 }), hidden: false },
    Date, Math, Number, Set, Map, WeakMap, Array, Object, JSON, Float64Array, Float32Array, Uint8Array, Uint16Array, Int16Array, Promise, Symbol, Error, String, Boolean, Infinity, NaN, isNaN, isFinite, parseInt, parseFloat, console, URLSearchParams, ...ctx,
    require: (id) => {
      if (id === 'three') return T;
      if (/\.css$/.test(id)) return new Proxy({}, { get: (_, k) => String(k) });
      const rel = id.startsWith('@/') ? path.join(ROOT, id.slice(2)) : id.startsWith('.') ? path.resolve(path.dirname(full), id) : null;
      if (rel) {
        const key = path.basename(rel);
        if (over[key]) return over[key];
        for (const ext of ['.ts', '.tsx', '/index.ts']) if (fs.existsSync(rel + ext)) return load(path.relative(ROOT, rel + ext), over, ctx, cache);
      }
      return require(id);
    } });
  return m.exports;
}
const shared = new Map();
const P = load('multiplayer/protocol/index.ts', {}, {}, shared);
const { Mode, Zone, S, C, RoomCode, PROTOCOL_VERSION } = P;
const LOOK = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

// ---- the fake relay: one RoomCore, a shared fake clock ------------------------------------------------------------------
function relay() {
  const { RoomCore } = loadTs(path.join(ROOT, 'multiplayer/relay/src/roomCore.ts'));
  let seed = 11; const random = (k) => { const a = new Uint8Array(k); for (let i = 0; i < k; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; a[i] = (seed >> 8) & 255; } return a; };
  const clock = { t: 1_000_000, now() { return this.t; } };
  const room = new RoomCore({ code: 'K7MQ4R', createdAt: clock.t, clock, random });
  return { room, clock, tick() { room.tick(); }, advance(ms) { clock.t += ms; } };
}

// ---- one client: a module graph over a fake connection wired to the RoomCore ---------------------------------------------
function client(R, name) {
  const msg = new Set(), sts = new Set(), sent = [];
  let peer = null, seq = 0, token = null, up = true;
  const conn = {
    status: 'idle', code: 'K7MQ4R', rttMs: null, reconnects: 0, before: null, session: true, sent,
    onMessage(f) { msg.add(f); return () => msg.delete(f); }, onStatus(f) { sts.add(f); return () => sts.delete(f); },
    hasSession() { return conn.session; }, hasWorldSession() { return false; }, resume() { return true; },
    leave() { conn.session = false; if (peer) R.room.disconnect(peer); peer = null; set('idle'); },
    sendPose(b, now) { if (conn.status !== 'live' || !peer) return; sent.push(b.slice()); R.room.message(peer, JSON.stringify([C.Pose, seq++, ...b])); },
    sendEmote(e) { if (conn.status !== 'live' || !peer) return false; R.room.message(peer, JSON.stringify([C.Emote, e])); return true; },
    onBeforeBeat(f) { conn.before = f; },
  };
  const set = (s) => { conn.status = s; for (const f of [...sts]) f(s); };
  const recv = (raw) => { if (!up) return; const m = JSON.parse(raw); if (m[0] === S.Welcome) token = m[3]; for (const f of [...msg]) f(m); };
  conn.join = () => {
    peer = { send: recv, close() { } };
    R.room.connect(peer); set('live');
    R.room.message(peer, JSON.stringify([C.Hello, PROTOCOL_VERSION, LOOK, token, R.room.hostKey, null, name]));
  };
  conn.drop = () => { R.room.disconnect(peer); peer = null; set('reconnecting'); };
  conn.beat = () => { if (conn.before) conn.before(); };
  const avatars = () => {
    const a = { root: new T.Group(), labels: new T.Group(), shown: 0, rigs: 0, fading: false, last: new Map(), riders: { n: 0 }, upsert() {}, setKit() {}, remove() {}, setHidden() {}, setMuted() {}, emoted: [],
      emote(id, e) { a.emoted.push([id, e]); return true; }, bumpField() {}, dispose() {}, tapSpots: () => [], debugPublic: () => ({}), debugEmotes: () => [], avoidLabelsNear() {},
      update(dt, poses) { a.last = new Map([...poses].map(([k, v]) => [k, { ...v }])); a.shown = [...poses.values()].filter((p) => p.zone !== Zone.Indoors).length; } };
    made.push(a); return a;
  };
  const made = [];
  const clock = { now: () => R.clock.t };
  const over = { remoteAvatars: { createRemoteAvatars: () => avatars(), remoteCap: () => 5 }, heatTier: { batterySaverOn: () => false },
    customization: { loadCustomization: () => ({}) }, look: { lookToWire: () => LOOK, wireToLook: (l) => l }, config: { multiplayerEnabled: () => true, relayWsUrl: () => null },
    connection: { createPartyConnection: () => conn }, emoteReact: { emoteSeconds: () => 4 }, react: { useSyncExternalStore: () => null }, forceFieldBounce: { bounceOffField: () => false, fieldHit: {} } };
  const cache = new Map();
  const ctx = { performance: clock, matchMedia: () => ({ matches: false }), requestAnimationFrame: () => 0, cancelAnimationFrame() {} };
  const mod = (f) => load(f, over, ctx, cache);
  return { conn, mod, made, get offline() { return !up; }, set offline(v) { up = !v; } };
}

const cam = () => { const c = new T.PerspectiveCamera(); c.position.set(80, 20, -20); return c; };
const DOORS = [{ room: RoomCode.Konbini, x: 70.45, y: 3.5, z: -52.4 }, { room: RoomCode.Museum, x: 10, y: 0, z: 10 }, { room: RoomCode.Arcade, x: 103, y: 0, z: -48 }];
/** The island page: its party runtime (the island's one connection) and, when inside a room, the room layer on that connection. */
function islandPage(R, name, at) {
  const c = client(R, name);
  const tb = c.mod('lib/multiplayer/townBridge.ts'), rp = c.mod('lib/multiplayer/roomParty.ts');
  const L = { x: at.x, y: 0, z: at.z, facing: 0, speed: 0, mode: Mode.Idle, zone: Zone.Main, warp: false, hidden: false, activity: -1 };
  const rt = tb.createPartyRuntime({ scene: new T.Scene(), viewGate: { addUnitRoots() {} }, local: () => L, phone: false, reducedMotion: () => false, doors: DOORS });
  c.conn.join(); // after the runtime bound the connection (the real page: partyConnection() then resume)
  const page = { c, rt, L, room: null, local: { x: 0, y: 0, z: 0, facing: 0, speed: 0, busy: false, hidden: false }, wakes: 0,
    islandFrame() { rt.update(0.05, R.clock.t, cam()); },
    /** useRoomParty(..., island bridge): ownBeat:false, setRoomLayer, warpNext. Returns null without a session (the room works alone). */
    enter(room, x, z, opts = {}) {
      page.local.x = x; page.local.z = z;
      if (opts.partyOff) { page.room = { party: null }; return page.room; }
      const layer = rp.createRoomParty({ scene: new T.Scene(), room, local: () => page.local, phone: false, reducedMotion: () => false, wake() { page.wakes++; }, ownBeat: false });
      if (layer) { rt.setRoomLayer(layer); layer.warpNext(); }
      page.room = { party: layer };
      return layer;
    },
    roomFrame() { return page.room?.party ? page.room.party.update(0.05, R.clock.t, cam()) : false; },
    leave() { const l = page.room?.party; if (l) { rt.setRoomLayer(null); l.dispose(); } page.room = null; },
    drawn() { const l = page.room?.party; if (!l) return []; return l.debugFriends().filter((f) => !f.gone && f.presence !== 'indoors'); },
  };
  return page;
}
/** A standalone room page (/konbini, /museum, /shop): createRoomParty owns the beat (its Welcome arms the entry Warp). */
function roomPage(R, name, room, x, z) {
  const c = client(R, name), rp = c.mod('lib/multiplayer/roomParty.ts');
  rp.partyConnection(); c.conn.join();
  const local = { x, y: 0, z, facing: 0, speed: 0, busy: false, hidden: false };
  const layer = rp.createRoomParty({ scene: new T.Scene(), room, local: () => local, phone: false, reducedMotion: () => false, wake() {} });
  return { c, layer, local, frame() { return layer.update(0.05, R.clock.t, cam()); }, drawn() { return layer.debugFriends().filter((f) => !f.gone && f.presence !== 'indoors'); } };
}
/** Frames on every page, then the relay's tick (pose fan-out), repeated `k` times 100 ms apart. */
function run(R, pages, k = 6) {
  for (let i = 0; i < k; i++) {
    R.advance(100);
    for (const p of pages) { if (p.room !== undefined) { if (p.room) p.roomFrame(); else p.islandFrame(); } else p.frame(); }
    R.tick();
  }
  R.advance(400); for (const p of pages) { if (p.room !== undefined) { if (p.room) p.roomFrame(); else p.islandFrame(); } else p.frame(); }
}
const near = (f, x, z, tol = 0.15) => Math.abs(f.x - x) < tol && Math.abs(f.z - z) < tol;

t('two in-page players in the same room see each other (one connection each: the island\'s), at room-local positions', () => {
  const R = relay();
  const a = islandPage(R, 'Ana', { x: 70, z: -50 }), b = islandPage(R, 'Ben', { x: 71, z: -51 });
  run(R, [a, b], 3);
  a.enter(RoomCode.Konbini, -2, 4); b.enter(RoomCode.Konbini, 1, 2);
  run(R, [a, b]);
  const da = a.drawn(), db = b.drawn();
  assert.equal(da.length, 1, 'Ana sees Ben in the Konbini'); assert.equal(db.length, 1, 'Ben sees Ana');
  assert.ok(near(da[0], 1, 2) && near(db[0], -2, 4), 'room-local positions');
  // Walking: Ben moves, Ana sees the new spot.
  b.local.x = 2.5; b.local.speed = 2; run(R, [a, b]); b.local.speed = 0; run(R, [a, b]);
  assert.ok(near(a.drawn()[0], 2.5, 2), 'movement reaches the other in-page player');
  // The room's poses carry the room code (the same wire as the page): RoomCode.Konbini in the speed byte, room-local metres.
  const last = a.c.conn.sent.at(-1); assert.equal(P.roomOf(last), RoomCode.Konbini); assert.equal(last[0], -20);
  // Emotes: Ben waves, Ana's room layer plays it on Ben's rig.
  b.room.party.sendEmote(P.Emote.Wave); R.tick();
  assert.ok(a.c.made.some((av) => av.emoted.some(([, e]) => e === P.Emote.Wave)), 'emote reaches the room layer');
  a.leave(); b.leave(); a.rt.dispose(); b.rt.dispose();
});

t('an in-page player and a standalone-page player see each other (Konbini, Museum, Kit Shop)', () => {
  for (const room of [RoomCode.Konbini, RoomCode.Museum, RoomCode.Shop]) {
    const R = relay();
    const a = islandPage(R, 'Ana', { x: 70, z: -50 });
    run(R, [a], 2);
    const s = roomPage(R, 'Sam', room, 3, 1);
    a.enter(room, -1, 5);
    run(R, [a, s]);
    assert.equal(a.drawn().length, 1, 'in-page sees the page player (room ' + room + ')'); assert.ok(near(a.drawn()[0], 3, 1));
    assert.equal(s.drawn().length, 1, 'page sees the in-page player (room ' + room + ')'); assert.ok(near(s.drawn()[0], -1, 5));
    a.leave(); s.layer.dispose(); a.rt.dispose();
  }
});

t('a friend STANDING STILL in the room before the in-page player enters shows at once (pose memo seed; no Welcome in-page)', () => {
  for (const kind of ['page', 'inpage']) {
    const R = relay();
    const a = islandPage(R, 'Ana', { x: 70, z: -50 });
    run(R, [a], 2);
    let other;
    if (kind === 'page') other = roomPage(R, 'Sam', RoomCode.Konbini, 3, 1);
    else { other = islandPage(R, 'Ben', { x: 71, z: -51 }); run(R, [other], 2); other.enter(RoomCode.Konbini, 3, 1); }
    run(R, [a, other], 4); // the friend's room poses reach Ana's ISLAND runtime (the relay marks them seen)
    for (let i = 0; i < 12; i++) { R.advance(200); R.tick(); } // then the friend stands still (delta check: nothing new before the 10 s resend); beacon ticks deliver their last pose to Ana's island runtime
    a.enter(RoomCode.Konbini, -2, 4);
    run(R, [a], 3); // only Ana's frames + relay ticks: no new pose from the friend
    assert.equal(a.drawn().length, 1, 'the still ' + kind + ' friend is drawn on entry (' + kind + ')'); assert.ok(near(a.drawn()[0], 3, 1));
    a.leave(); a.rt.dispose();
  }
});

t('different rooms (and the two Konbinis) never see each other; island players see presence "in the Konbini", not a rig', () => {
  const R = relay();
  const a = islandPage(R, 'Ana', { x: 70, z: -50 }), b = islandPage(R, 'Ben', { x: 71, z: -51 }), cay = islandPage(R, 'Cat', { x: 520, z: -170 }), isl = islandPage(R, 'Ivy', { x: 60, z: -40 });
  run(R, [a, b, cay, isl], 3);
  a.enter(RoomCode.Konbini, 0, 3); b.enter(RoomCode.Museum, 0, 3); cay.enter(RoomCode.KonbiniCay, 0, 3);
  run(R, [a, b, cay, isl]);
  assert.equal(a.drawn().length, 0); assert.equal(b.drawn().length, 0); assert.equal(cay.drawn().length, 0, 'nobody shares a room');
  assert.equal(isl.rt.roomCount(RoomCode.Konbini), 1, 'the island door hint counts Ana in the Konbini');
  assert.equal(isl.rt.roomCount(RoomCode.Museum), 1, '... and Ben in the Museum');
  const islandSeen = isl.c.made[0].last; const ana = [...islandSeen.values()].find((p) => p.zone !== Zone.Indoors && Math.abs(p.x) < 6);
  assert.equal(ana, undefined, 'an island player never sees a room-local rig at the island origin');
  a.leave(); b.leave(); cay.leave();
});

t('leaving removes the avatar in the room and restores island presence at the door (Warp)', () => {
  const R = relay();
  const a = islandPage(R, 'Ana', { x: 70.4, z: -52 }), s = roomPage(R, 'Sam', RoomCode.Konbini, 3, 1), isl = islandPage(R, 'Ivy', { x: 60, z: -40 });
  run(R, [a, isl], 2);
  a.enter(RoomCode.Konbini, -2, 4);
  run(R, [a, s, isl]);
  assert.equal(s.drawn().length, 1, 'Sam sees Ana inside');
  assert.equal(isl.rt.roomCount(RoomCode.Konbini), 2, 'island: 2 in the Konbini');
  R.advance(1200); // the relay allows one room flip per second
  a.leave(); // Back: the layer goes, the island runtime gets the beat back and arms its Warp
  run(R, [a, s, isl]);
  const first = a.c.conn.sent.find((b, i, all) => i > 0 && P.roomOf(b) < 0 && P.roomOf(all[i - 1]) >= 0);
  assert.ok(first && (first[7] & 1) === 1, 'the first island pose after the room is a Warp');
  assert.equal(s.drawn().length, 0, 'Ana left the Konbini for Sam (door fade)');
  assert.equal(isl.rt.roomCount(RoomCode.Konbini), 1, 'island hint: only Sam inside now');
  const seen = [...isl.c.made[0].last.values()].find((p) => p.zone !== Zone.Indoors && Math.abs(p.x - 70.4) < 0.5 && Math.abs(p.z + 52) < 0.5);
  assert.ok(seen, 'Ivy sees Ana on the island at the door spot');
  // The island beat no longer asks a disposed layer (setRoomLayer(null)); a sleeping island beat sends the island pose.
  const k = a.c.conn.sent.length; R.advance(6000); a.c.conn.beat(); assert.ok(a.c.conn.sent.length > k && P.roomOf(a.c.conn.sent.at(-1)) < 0);
  s.layer.dispose(); a.rt.dispose(); isl.rt.dispose();
});

t('while the room loop sleeps, the island beat carries the ROOM pose (ownBeat:false), never the island pose', () => {
  const R = relay();
  const a = islandPage(R, 'Ana', { x: 70, z: -50 });
  run(R, [a], 2); a.enter(RoomCode.Museum, 1, 6); run(R, [a], 2);
  const k = a.c.conn.sent.length; R.advance(6000); a.local.busy = true; a.c.conn.beat();
  assert.equal(a.c.conn.sent.length, k + 1); assert.equal(P.roomOf(a.c.conn.sent.at(-1)), RoomCode.Museum); assert.equal(a.c.conn.sent.at(-1)[5], Mode.Busy);
  a.leave(); a.rt.dispose();
});

t('relay drop: no throw, the room works alone, and friends come back after the reconnect', () => {
  const R = relay();
  const a = islandPage(R, 'Ana', { x: 70, z: -50 }), s = roomPage(R, 'Sam', RoomCode.Konbini, 3, 1);
  run(R, [a], 2); a.enter(RoomCode.Konbini, -2, 4); run(R, [a, s]);
  assert.equal(a.drawn().length, 1);
  a.c.conn.drop(); // socket lost: status reconnecting
  assert.doesNotThrow(() => { run(R, [a, s]); a.c.conn.beat(); });
  a.c.conn.join(); // the connection's own retry (resume token) succeeds
  run(R, [a, s]);
  assert.equal(a.drawn().length, 1, 'Sam drawn again after the reconnect'); assert.equal(s.drawn().length, 1, 'Sam sees Ana again');
  // Offline from the start (no stored party, no world slot): no layer at all, the room runs alone.
  const R2 = relay(), o = islandPage(R2, 'Olu', { x: 0, z: 0 }); o.c.conn.leave();
  assert.equal(o.enter(RoomCode.Konbini, 0, 3), null, 'createRoomParty -> null: nothing built, no error');
  assert.doesNotThrow(() => { o.roomFrame(); o.leave(); o.islandFrame(); });
  a.leave(); s.layer.dispose();
});

t('room_party=0: in-page rooms keep presence only (no layer); the switch parser', () => {
  const SW = load('lib/rooms/inpageParty.ts', {}, {}, new Map());
  assert.equal(SW.inpagePartyOn('?room_inpage=1'), true); assert.equal(SW.inpagePartyOn(''), true);
  assert.equal(SW.inpagePartyOn('?room_inpage=1&room_party=0'), false); assert.equal(SW.inpagePartyOn('?room_party=off'), false); assert.equal(SW.inpagePartyOn('?room_party=1'), true);
  const R = relay();
  const a = islandPage(R, 'Ana', { x: 70.4, z: -52 }), s = roomPage(R, 'Sam', RoomCode.Konbini, 3, 1), isl = islandPage(R, 'Ivy', { x: 60, z: -40 });
  run(R, [a, isl], 2);
  a.enter(RoomCode.Konbini, -2, 4, { partyOff: true }); // what useRoomParty / useHostedArcadeParty do with room_party=0: no layer
  a.L.mode = Mode.Busy; a.L.zone = Zone.Indoors; a.L.activity = P.Activity.Konbini; // the island flags while a room is open (partyFlags)
  R.advance(6000); a.c.conn.beat(); run(R, [s, isl]);
  assert.equal(s.drawn().length, 0, 'the page player does not see Ana (presence only)');
  assert.equal(P.roomOf(a.c.conn.sent.at(-1)), -1, 'Ana sends the island pose: Busy, Indoors at the door');
  assert.equal(a.c.conn.sent.at(-1)[6], Zone.Indoors);
  // Source pins: both in-page paths read the switch.
  assert.match(read('components/party/useRoomParty.ts'), /\(islandRef\.current && !inpagePartyOn\(\)\)\) return;/);
  assert.match(read('components/party/useHostedArcadeParty.ts'), /!multiplayerEnabled\(\) \|\| !inpagePartyOn\(\)\) return;/);
  s.layer.dispose(); a.rt.dispose(); isl.rt.dispose();
});

// ---- the Arcade: in-page hub layer on the island's connection vs the /arcade page's own layer ------------------------------
function hub(R, x, z) {
  const scene = new T.Scene(), calls = [];
  const h = { scene, camera: new T.PerspectiveCamera(), playerRoot: new T.Group(), mobile: true, covered: false, sleeping: false, bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 },
    x, z, pose(o) { o.x = h.x; o.z = h.z; o.yaw = Math.PI; o.moving = false; o.speed = 0; return o; }, setFriendSlots(k) { calls.push(['slots', k]); }, wakeRemote() {}, place(px, pz) { h.x = px; h.z = pz; }, emote() {} };
  return { h, calls };
}
t('Arcade: in-page (island connection, ownBeat:false, setRoomLayer) and the /arcade page see each other; leaving restores the island', () => {
  const R = relay();
  const a = islandPage(R, 'Ana', { x: 103, z: -47 }), isl = islandPage(R, 'Ivy', { x: 95, z: -40 });
  run(R, [a, isl], 2);
  // Ana: the in-page Arcade (lib/rooms/arcadeInpageParty.ts) with a hub registered (the hosted scene's listen(true)).
  const AH = a.c.mod('lib/arcade/arcadeRoomHooks.ts'), AI = a.c.mod('lib/rooms/arcadeInpageParty.ts');
  const ha = hub(R, 2, 3); const unregA = AH.registerArcadeHost(ha.h);
  let handle = null; const layers = [];
  const bridge = { setRoomLayer(l) { layers.push(l); a.rt.setRoomLayer(l); } };
  const stop = AI.startHostedArcadeParty(bridge, (h) => { handle = h; }, { phone: true, reduced: false });
  assert.ok(handle && handle.room === RoomCode.Arcade && layers.length === 1 && layers[0] === handle.layer, 'layer handed to the island runtime');
  // Sam on the /arcade page: its own layer owning the beat (startArcadeParty without the resume part).
  const s = client(R, 'Sam'); s.mod('lib/multiplayer/roomParty.ts').partyConnection(); s.conn.join();
  const SH = s.mod('lib/arcade/arcadeRoomHooks.ts'), SP = s.mod('lib/arcade/arcadeRoomParty.ts');
  const hs = hub(R, -3, 1); SH.registerArcadeHost(hs.h); const sp = SP.createArcadeParty({ phone: true, reduced: false }); const detS = SH.attachArcadeLayer(sp.layer);
  assert.equal(typeof s.conn.before, 'function', 'the page layer owns its beat');
  const frames = () => { for (let i = 0; i < 6; i++) { R.advance(100); AH.arcadeLayerFrame(0.05, R.clock.t); SH.arcadeLayerFrame(0.05, R.clock.t); isl.islandFrame(); R.tick(); } R.advance(400); AH.arcadeLayerFrame(0.05, R.clock.t); SH.arcadeLayerFrame(0.05, R.clock.t); isl.islandFrame(); };
  frames();
  const fa = AH.arcadeLayerDebug().friends.filter((f) => !f.gone), fs2 = SH.arcadeLayerDebug().friends.filter((f) => !f.gone);
  assert.equal(fa.length, 1, 'in-page Ana sees Sam in the Arcade'); assert.ok(near(fa[0], hs.h.x, hs.h.z));
  assert.equal(fs2.length, 1, '/arcade Sam sees Ana'); assert.ok(near(fs2[0], ha.h.x, ha.h.z));
  assert.ok(ha.calls.some((c) => c[0] === 'slots' && c[1] === 1), 'a friend replaces one crowd NPC in the in-page hub');
  assert.equal(isl.rt.roomCount(RoomCode.Arcade), 2, 'island: "2 in the Arcade"');
  // Busy at a cabinet (a game page / the claw): the island beat carries it while the hub sleeps.
  const k = a.c.conn.sent.length; R.advance(6000); a.c.conn.beat(); assert.equal(a.c.conn.sent.length, k + 1); assert.equal(P.roomOf(a.c.conn.sent.at(-1)), RoomCode.Arcade);
  // Back: hub unregisters (listen(false)), the component unmounts -> cleanup.
  R.advance(1200); unregA(); stop();
  assert.equal(layers.at(-1), null, 'beat handed back to the island'); assert.equal(handle, null);
  assert.ok(!ha.h.scene.children.some((o) => o.name === 'arcade-party'), 'avatar group out of the hub');
  run(R, [a, isl]); frames();
  assert.equal(SH.arcadeLayerDebug().friends.filter((f) => !f.gone && f.presence !== 'indoors').length, 0, 'Sam: Ana left the Arcade');
  assert.equal(isl.rt.roomCount(RoomCode.Arcade), 1, 'island: 1 in the Arcade (Sam)');
  assert.doesNotThrow(() => stop(), 'cleanup is idempotent');
  detS(); sp.dispose(); a.rt.dispose(); isl.rt.dispose();
});
t('Arcade: no party (offline) -> nothing created, the island keeps its beat; wiring pins', () => {
  const R = relay(); const a = islandPage(R, 'Ana', { x: 103, z: -47 }); a.c.conn.leave();
  const AI = a.c.mod('lib/rooms/arcadeInpageParty.ts'); const calls = [];
  const stop = AI.startHostedArcadeParty({ setRoomLayer(l) { calls.push(l); } }, () => calls.push('handle'), { phone: true, reduced: false });
  assert.deepEqual(calls, [], 'no layer, no handle'); assert.doesNotThrow(stop);
  const page = read('components/ArcadeRoom.tsx'), hook = read('components/party/useHostedArcadeParty.ts');
  assert.ok(page.includes('useHostedArcadeParty(hosted?.islandParty??null,!!hosted&&active)'), 'only while the hosted room is the view (pre-mount: no party)');
  assert.ok(hook.includes("import('@/lib/rooms/arcadeInpageParty')") && !/^import\s+(?!type)[^;]*arcadeInpageParty/m.test(hook), 'party code is a dynamic import');
  assert.ok(/ownBeat: false/.test(read('lib/rooms/arcadeInpageParty.ts')) && !/resumeRoomConnection|\.leave\(\)/.test(read('lib/rooms/arcadeInpageParty.ts')), 'never resumes or leaves the island connection');
});

console.log(`ROOMS_PARTY_PASS ${n}`);
