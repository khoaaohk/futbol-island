#!/usr/bin/env node
'use strict';
// arrive (Dec 5 2026, .claude/worktrees/_recovery-nov20/ARRIVE-DEC5.md): lib/town/arrivePrep.ts (lag_beachpre / lag_stadpre, DARK) on a fake
// clock + the wiring of lag_stadpre (stadiumSit / stadiumCrowd / stadiumFeed) and of the trips in Town.tsx. Run: node tests/arrive.cjs
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript'), assert = require('node:assert');
const base = path.resolve(__dirname, '..'), req = require('node:module').createRequire(base + '/package.json');
const T = req('three');
const read = f => fs.readFileSync(path.join(base, f), 'utf8');
let N = 0; const ok = (name, fn) => { fn(); N++; console.log('ok   ' + name); };
function load(query, nb = null) {
  let now = 0; const lines = [], pills = [];
  const L = { lagLevel: () => null, lagOn: (n, q) => { const p = new URLSearchParams(q === undefined ? query : q); if (p.get('lag') === '0') return false; const v = p.get('lag_' + n); return v === '1' || (n === 'stadpre' || n === 'beachpre') && v === '2'; } };
  const code = ts.transpileModule(read('lib/town/arrivePrep.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mod = { exports: {} };
  const rq = m => m === 'three' ? T : m === '../lagSwitches' ? L : m === '../loadBeacon' ? { beacon: s => lines.push(s) } : m === './areaResidency' ? { areaPillHold: on => pills.push(on) } : m === '../graphics/noBlockPrograms' ? { noBlockFor: () => nb } : req(m);
  new Function('exports', 'require', 'module', 'performance', 'window', code)(mod.exports, rq, mod, { now: () => now }, { location: { search: query } });
  return { A: mod.exports, lines, pills, adv: ms => { now += ms; }, get now() { return now; } };
}
ok('default (no switch): wrapTravel returns the commit itself; tick does nothing; no pill, no beacon', () => {
  const E = load(''); const c = () => {}; assert.equal(E.A.wrapTravel('stadium', { x: 0, z: 0 }, c), c); assert.equal(E.A.wrapTravel('station-west-beach', { x: 0, z: 0 }, c), c);
  E.A.arriveTick(16); assert.deepEqual(E.pills, []); assert.deepEqual(E.lines, []);
  assert.equal(E.A.stadPreOn(), false); assert.equal(E.A.beachPreOn(), false);
});
ok('beachDest: the beach stations / fields / Coral Cay only', () => {
  const E = load(''); for (const d of ['station-west', 'station-north', 'station-cay', 'cay', 'futsal', 'beach', 'coast']) assert.equal(E.A.beachDest(d), true, d);
  for (const d of ['stadium', 'square', 'summit', 'coaches', 'station-south', 'station-summit', '7v7', 'lights']) assert.equal(E.A.beachDest(d), false, d);
  // night-fixes (Dec 6): the REAL station ids (the XS showed no bp: line for West Beach station = 'station-west')
  const src = read('lib/town/trainTrack.ts'); for (const id of ['west', 'north', 'cay']) assert.match(src, new RegExp(`station\\('${id}',\\d,'[^']*'`), id);
  assert.match(src, /station\('west',2,'West Beach'/); assert.match(src, /station\('north',1,'North','North Beach'/);
});
ok('travelsplit REMOVED (Dec 6, NIGHT-FIXES-DEC6.md): no switch, no tv: tag, no export; a trip to the stadium / summit is never wrapped by it', () => {
  const E = load('?lag_travelsplit=1'); const c = () => {}; for (const d of ['stadium', 'summit', 'square']) assert.equal(E.A.wrapTravel(d, { x: 0, z: 0 }, c), c, d);
  assert.equal(E.A.travelSplitOn, undefined); assert.equal(E.A.arcadeRoomJob, undefined); assert.equal(E.A.arriveStadiumReady, undefined);
  assert.ok(!/travelsplit/.test(read('lib/lagSwitches.ts').split('export type LagSwitch')[1].split(';')[0]), 'not a LagSwitch');
  assert.ok(!/\|tv\|/.test(read('lib/loadBeacon.ts')), 'no tv: beacon tag'); assert.ok(!/arriveStadiumReady|travelsplit/.test(read('lib/town/stadiumSit.ts')));
  assert.ok(!/arcadeRoomJob/.test(read('components/Town.tsx')));
});
ok('beachpre alone: only beach destinations; pill only while preparing; bp: line', () => {
  const E = load('?lag_beachpre=1'); const c = () => {}; assert.equal(E.A.wrapTravel('stadium', { x: 0, z: 0 }, c), c);
  let committed = 0; const w = E.A.wrapTravel('station-west', { x: 0, z: 0 }, () => { committed++; }); w(); E.adv(16); E.A.arriveTick(E.now);
  assert.equal(committed, 1); assert.deepEqual(E.pills, [true, true], 'the pill stays up through the frames after the cut');
  for (let i = 0; i < 3; i++) { E.adv(20); E.A.arriveTick(E.now); } assert.deepEqual(E.pills, [true, true, false]); assert.match(E.lines[0], /^bp:station-west h\d+ p\d+ k1 m\d+ w0 l-1 f20,20,20$/);
});
ok('Town disposal cancels active preparation and late pack callbacks across a remount', () => {
  for (const to of ['stadium', 'station-west']) for (const held of [true, false]) {
    const E = load('?lag_stadpre=2&lag_beachpre=1'), dest = { x: 0, z: 0 };
    const commits = [], compiled = [];
    function attach(id) {
      const scene = new T.Scene();
      scene.add(new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()));
      E.A.arrivePorts({ scene, camera: new T.PerspectiveCamera(),
        renderer: { properties: { get: () => ({}) }, compile: () => compiled.push(id) } });
    }
    const tick = () => { E.adv(16); E.A.arriveTick(E.now); };
    attach('old');
    const resume = E.A.wrapTravel(to, dest, () => commits.push('old'));
    if (!held) resume();
    E.A.arrivePorts(null);
    assert.equal(E.pills.at(-1), false, 'dismiss the interrupted trip');
    attach('new');
    tick();
    E.A.wrapTravel('station-west', dest, () => commits.push('new'))();
    if (held) resume();
    for (let i = 0; i <= E.A.AFTER_FRAMES; i++) tick();
    assert.deepEqual(compiled, ['new']);
    assert.deepEqual(commits, ['new']);
    assert.equal(E.pills.at(-1), false);
  }
});
ok('initial null ports preserve travel without a renderer', () => {
  const E = load('?lag_beachpre=1');
  let commits = 0;
  E.A.wrapTravel('station-west', { x: 0, z: 0 }, () => commits++)();
  E.A.arrivePorts(null);
  E.A.arriveTick(16);
  assert.equal(commits, 1);
});
ok('stadpre=2 (night-fixes): the stadium trip holds the pill while the destination settles (ground chunks first, plaza-flags by name), capped SP2_CAP_MS, sp: line; =1 / other trips untouched', () => {
  const c = () => {};
  const E1 = load('?lag_stadpre=1'); assert.equal(E1.A.stadPreMode(), 1); assert.equal(E1.A.wrapTravel('stadium', { x: 0, z: 0 }, c), c, '=1: no hold (the crowd prebuild only)');
  assert.equal(load('').A.stadPreMode(), 0); assert.equal(load('?lag_stadpre=2&lag=0').A.stadPreMode(), 0);
  const E = load('?lag_stadpre=2', { settle: () => 3 }); assert.equal(E.A.stadPreMode(), 2); assert.equal(E.A.stadPreOn(), true);
  assert.equal(E.A.wrapTravel('summit', { x: 0, z: 0 }, c), c); assert.equal(E.A.wrapTravel('station-west', { x: 0, z: 0 }, c), c, 'beachpre off');
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(); const chunk = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()); chunk.name = 'island-chunk--5:-1:u:1'; chunk.visible = false; scene.add(chunk);
  const props = new Map(), seenVisible = [];
  E.A.arrivePorts({ renderer: { properties: { get: m => { if (!props.has(m)) props.set(m, {}); return props.get(m); } }, initTexture: () => {}, compile: o => { seenVisible.push(o.visible); const p = { id: 1 }; props.get(o.material).currentProgram = p; props.get(o.material).programs = new Map([['k', p]]); } }, scene, camera: cam });
  let committed = 0; const w = E.A.wrapTravel('stadium', { x: 0, z: 0 }, () => { committed++; }); assert.deepEqual(E.pills, [true]); w();
  for (let i = 0; i < 200 && !committed; i++) { E.adv(16); E.A.arriveTick(E.now); }
  assert.equal(committed, 1); assert.ok(E.now >= E.A.SP2_CAP_MS && E.now < E.A.PREP_CAP_MS, 'capped at SP2_CAP_MS'); assert.equal(E.pills[E.pills.length - 1], true, 'pill through the cut');
  assert.deepEqual(seenVisible, [true], 'a hidden ground chunk is shown for its compile call'); assert.equal(chunk.visible, false, 'and hidden again');
  for (let i = 0; i < 3; i++) { E.adv(30); E.A.arriveTick(E.now); } assert.equal(E.pills[E.pills.length - 1], false); assert.match(E.lines[0], /^sp:stadium h0 p\d+ k\d+ m\d+ w1 l3 e0 f30,30,30 x z3$/);
  assert.deepEqual([...E.A.SP2_NAMES], ['plaza-flags']); assert.ok(E.A.SP2_FIRST.test('island-chunk--5:-1:abc:1'));
  E.A.arriveResetForTest();
});
ok('roomslice (Dec 6): beachpre =1 = the beach STATIONS only; =2 = the Dec 5 set (+ pitches / Cay / coast); off = nothing', () => {
  const c = () => {};
  const E1 = load('?lag_beachpre=1'); assert.equal(E1.A.beachPreMode(), 1);
  for (const d of ['station-west', 'station-north', 'station-cay']) { assert.equal(E1.A.beachPreFor(d), true, d); assert.notEqual(E1.A.wrapTravel(d, { x: 0, z: 0 }, c), c, d); E1.A.arriveResetForTest(); }
  for (const d of ['futsal', 'cay', 'beach', 'coast', 'stadium', 'summit']) { assert.equal(E1.A.beachPreFor(d), false, d); assert.equal(E1.A.wrapTravel(d, { x: 0, z: 0 }, c), c, d); }
  const E2 = load('?lag_beachpre=2'); assert.equal(E2.A.beachPreMode(), 2);
  for (const d of ['station-west', 'futsal', 'cay', 'coast']) { assert.equal(E2.A.beachPreFor(d), true, d); assert.notEqual(E2.A.wrapTravel(d, { x: 0, z: 0 }, c), c, d); E2.A.arriveResetForTest(); }
  for (const d of ['stadium', 'summit', 'square']) assert.equal(E2.A.wrapTravel(d, { x: 0, z: 0 }, c), c, d);
  const E0 = load(''); assert.equal(E0.A.beachPreMode(), 0); assert.equal(E0.A.beachPreFor('station-west'), false); assert.equal(load('?lag_beachpre=2&lag=0').A.beachPreMode(), 0);
  assert.match(read('lib/lagSwitches.ts'), /LAG_LEVELS[^=]*=\{stadpre:\['1','2'\],beachpre:\['1','2'\]/);
});
ok('roomslice (Dec 6): stadpre=2 starts the settle AT THE MAP TAP (during the pack hold, no cut before it), then a second pass + the cut; e<slices during the hold>', () => {
  const E = load('?lag_stadpre=2', { settle: () => 0 }); const scene = new T.Scene(), cam = new T.PerspectiveCamera();
  const chunk = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()); chunk.name = 'island-chunk--5:-1:u:1'; scene.add(chunk);
  const props = new Map(), compiled = [];
  E.A.arrivePorts({ renderer: { properties: { get: m => { if (!props.has(m)) props.set(m, {}); return props.get(m); } }, initTexture: () => {}, compile: o => { compiled.push(o); const p = { id: 1 }; props.get(o.material).currentProgram = p; props.get(o.material).programs = new Map([['k', p]]); } }, scene, camera: cam });
  let committed = 0; const w = E.A.wrapTravel('stadium', { x: 0, z: 0 }, () => { committed++; }); assert.deepEqual(E.pills, [true]);
  for (let i = 0; i < 40; i++) { E.adv(16); E.A.arriveTick(E.now); } // the pack hold: 640 ms
  assert.equal(committed, 0, 'no cut while the pack hold lasts'); assert.deepEqual(compiled, [chunk], 'the ground chunk was issued during the hold');
  // a pack arrives during the hold: a new object the second pass must catch
  const late = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()); late.name = 'stand-late'; scene.add(late);
  w(); for (let i = 0; i < 20 && !committed; i++) { E.adv(16); E.A.arriveTick(E.now); }
  assert.equal(committed, 1); assert.deepEqual(compiled, [chunk, late], 'second pass: only the new object');
  for (let i = 0; i < 3; i++) { E.adv(30); E.A.arriveTick(E.now); } assert.equal(E.pills[E.pills.length - 1], false);
  assert.match(E.lines[0], /^sp:stadium h640 p(1[6-9]|[2-9]\d) k\d m\d+ w2 l0 e1 f30,30,30$/);
  // the commit of a trip replaced by a later one runs as without the switch
  let c2 = 0; const w2 = E.A.wrapTravel('stadium', { x: 0, z: 0 }, () => { c2++; }); E.A.wrapTravel('stadium', { x: 0, z: 0 }, () => {}); w2(); assert.equal(c2, 1);
  E.A.arriveResetForTest();
});
ok('roomtex (Dec 6): stadpre=2 throughput: bigger hold / after-hold slices, 8 polls + 8 first uses a slice, the tap warm CONTINUED after the hold, the left ones settle behind the pill (z), sp:left names', () => {
  const src = read('lib/town/arrivePrep.ts');
  const E = load('?lag_stadpre=2'); assert.equal(E.A.SP2_HOLD_SLICE_MS, 12); assert.equal(E.A.SP2_SLICE_MS, 10); assert.equal(E.A.SP2_SETTLE, 8); assert.equal(E.A.SP2_CAP_MS, 1200, 'cap NOT raised');
  assert.match(src, /const o:WarmOpts=\{settle:true,names:SP2_NAMES,first:SP2_FIRST,polls:SP2_SETTLE,touches:SP2_SETTLE\}/);
  assert.match(src, /nb\.settle\(progs,o\.polls\?\?SETTLE_POLLS,o\.touches\?\?SETTLE_TOUCH,/, 'beachpre keeps 4 / 4');
  assert.match(src, /const slice=t\.tag==='sp'&&t\.ready!==undefined\?SP2_SLICE_MS:PREP_SLICE_MS;/, 'beachpre keeps PREP_SLICE_MS');
  // a warm that has not issued its list by the end of the hold is continued (each object compiled ONCE), then the second pass
  let left = 5; const calls = []; const pend = new Set();
  const nb = { settle: (progs, polls, touches) => { calls.push([polls, touches]); progs.forEach(p => pend.add(p)); left = Math.max(0, left - 1); if (left === 0) pend.clear(); return left; }, pendingOf: p => pend.has(p) };
  const F = load('?lag_stadpre=2', nb); const scene = new T.Scene(), cam = new T.PerspectiveCamera(); const objs = [];
  for (let i = 0; i < 30; i++) { const m = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()); m.name = 'stand-' + i; scene.add(m); objs.push(m); }
  const props = new Map(), compiled = [];
  F.A.arrivePorts({ renderer: { properties: { get: m => { if (!props.has(m)) props.set(m, {}); return props.get(m); } }, initTexture: () => {}, compile: o => { compiled.push(o.name); F.adv(5); const p = { id: o.name }; props.get(o.material).currentProgram = p; props.get(o.material).programs = new Map([['k', p]]); } }, scene, camera: cam });
  let committed = 0; const w = F.A.wrapTravel('stadium', { x: 0, z: 0 }, () => { committed++; });
  F.adv(16); F.A.arriveTick(F.now); w(); // the hold ends after one slice: most objects not issued yet
  for (let i = 0; i < 400 && !committed; i++) { F.adv(16); F.A.arriveTick(F.now); }
  assert.equal(committed, 1); assert.equal(compiled.length, 30, 'every object compiled once (not walked + issued again)'); assert.equal(new Set(compiled).size, 30);
  assert.ok(calls.every(c => c[0] === 8 && c[1] === 8), 'sp2 settle 8 / 8');
  for (let i = 0; i < 3; i++) { F.adv(30); F.A.arriveTick(F.now); }
  assert.match(F.lines[F.lines.length - 1], / l0 e1 f30,30,30$/, 'settled before the cut: no x, no z');
  // left at the cap: sp:left names before the cut, then the tail settles behind the AFTER_FRAMES frames
  let l2 = 1e9; const pend2 = new Set(); const nb2 = { settle: progs => { progs.forEach(p => pend2.add(p)); return l2; }, pendingOf: p => pend2.has(p) };
  const G = load('?lag_stadpre=2', nb2); const s2 = new T.Scene(); const ch = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()); ch.name = 'island-chunk--5:-1:u:1'; s2.add(ch);
  const pr2 = new Map(); G.A.arrivePorts({ renderer: { properties: { get: m => { if (!pr2.has(m)) pr2.set(m, {}); return pr2.get(m); } }, initTexture: () => {}, compile: o => { const p = { id: 1 }; pr2.get(o.material).currentProgram = p; pr2.get(o.material).programs = new Map([['k', p]]); } }, scene: s2, camera: cam });
  let c2 = 0; const w2 = G.A.wrapTravel('stadium', { x: 0, z: 0 }, () => { c2++; }); w2(); l2 = 3;
  for (let i = 0; i < 200 && !c2; i++) { G.adv(16); G.A.arriveTick(G.now); } assert.equal(c2, 1);
  assert.match(G.lines[0], /^sp:left 3 island-chunk--5:-1:u:1$/, 'which program was left');
  l2 = 0; for (let i = 0; i < 3; i++) { G.adv(30); G.A.arriveTick(G.now); }
  assert.match(G.lines[1], / l3 e\d+ f30,30,30 x z0$/, 'l = at the cut, z = after the tail');
  F.A.arriveResetForTest(); G.A.arriveResetForTest();
});
ok('roomtex flips (Dec 6): the XS-class default levels reach stadPreMode / beachPreMode (stadpre=2, beachpre=1); a URL value wins; off elsewhere', () => {
  const code = ts.transpileModule(read('lib/town/arrivePrep.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mk = (query, xs) => { const D = { stadpre: '2', beachpre: '1' }; const L = { lagLevel: (n, q) => { const v = new URLSearchParams(q).get('lag_' + n); return v !== null ? v : xs ? D[n] ?? null : null; },
    lagOn: (n, q) => { const p = new URLSearchParams(q === undefined ? query : q); if (p.get('lag') === '0') return false; const v = p.get('lag_' + n); if (v === null) return xs && !!D[n]; return v === '1' || v === '2'; } };
    const mod = { exports: {} }; new Function('exports', 'require', 'module', 'performance', 'window', code)(mod.exports, m => m === 'three' ? T : m === '../lagSwitches' ? L : m === '../loadBeacon' ? { beacon: () => {} } : m === './areaResidency' ? { areaPillHold: () => {} } : m === '../graphics/noBlockPrograms' ? { noBlockFor: () => null } : req(m), mod, { now: () => 0 }, { location: { search: query } }); return mod.exports; };
  const A = mk('', true); assert.equal(A.stadPreMode(), 2); assert.equal(A.beachPreMode(), 1); assert.equal(A.beachPreFor('station-west'), true); assert.equal(A.beachPreFor('futsal'), false, 'futsal untouched');
  const B = mk('', false); assert.equal(B.stadPreMode(), 0); assert.equal(B.beachPreMode(), 0);
  assert.equal(mk('?lag_stadpre=0&lag_beachpre=0', true).stadPreMode(), 0); assert.equal(mk('?lag_stadpre=0&lag_beachpre=0', true).beachPreMode(), 0);
  assert.equal(mk('?lag_stadpre=1', true).stadPreMode(), 1, 'a URL value wins'); assert.equal(mk('?lag_beachpre=2', true).beachPreMode(), 2); assert.equal(mk('?lag=0', true).stadPreMode(), 0);
});
ok('createDestWarm: compiles only renderables near the destination whose material has no program; uploads their textures; sliced', () => {
  const E = load('?lag_beachpre=1'); const scene = new T.Scene(), cam = new T.PerspectiveCamera(); const tex = new T.Texture();
  const near = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial({ map: tex })); near.position.set(10, 0, 0);
  const far = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()); far.position.set(900, 0, 0);
  const done = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()); done.position.set(5, 0, 0);
  scene.add(near, far, done); const compiled = [], inited = [];
  const props = new Map([[done.material, { currentProgram: {} }]]);
  const r = { properties: { get: m => props.get(m) || {} }, compile: o => compiled.push(o), initTexture: t => inited.push(t) };
  const w = E.A.createDestWarm(r, scene, cam, 0, 0); let k = 0; while (!w.step(6) && k < 50) k++;
  assert.deepEqual(compiled, [near]); assert.deepEqual(inited, [tex]); assert.equal(w.items, 1);
});
ok('createDestWarm settle (beachpre / stadpre=2): waits until noblock has settled every near program (new and older), named objects first, then done', () => {
  let calls = [], leftN = 2; const nb = { settle: (progs, polls, touch) => { calls.push(progs.map(p => p.id)); return leftN; } };
  const E = load('?lag_beachpre=1', nb); const scene = new T.Scene(), cam = new T.PerspectiveCamera();
  const chunk = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()); chunk.name = 'island-chunk--5:-1:x:1'; chunk.position.set(20, 0, 0);
  const decor = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()); decor.position.set(10, 0, 0);
  const flags = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()); flags.name = 'plaza-flags'; flags.position.set(900, 0, 0);
  const old = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()); old.position.set(5, 0, 0);
  scene.add(decor, chunk, flags, old); const compiled = [];
  const oldP = { id: 'old' }, props = new Map([[old.material, { currentProgram: oldP, programs: new Map([['k', oldP]]) }]]);
  const r = { properties: { get: m => { if (!props.has(m)) props.set(m, {}); return props.get(m); } }, initTexture: () => {},
    compile: o => { compiled.push(o.name || 'decor'); props.get(o.material).currentProgram = { id: o.name || 'decor' }; props.get(o.material).programs = new Map([['k', props.get(o.material).currentProgram]]); } };
  const w = E.A.createDestWarm(r, scene, cam, 0, 0, { settle: true, names: ['plaza-flags'], first: /^island-chunk-/ });
  let k = 0; while (!w.step(6) && k < 5) k++; assert.equal(k, 5, 'not done while programs are left');
  assert.deepEqual(compiled, ['plaza-flags', 'island-chunk--5:-1:x:1', 'decor'], 'named first, then the ground chunk, then decor; the far flags issued by name');
  assert.deepEqual(calls[0].slice(0, 2), ['plaza-flags', 'island-chunk--5:-1:x:1'], 'settle order: named + first'); assert.deepEqual(calls[0].slice(2).sort(), ['decor', 'old'], 'then the rest, incl. the older not-yet-used program');
  assert.equal(w.left, 2); leftN = 0; assert.equal(w.step(6), true); assert.equal(w.left, 0);
  const plain = E.A.createDestWarm(r, new T.Scene(), cam, 0, 0); assert.equal(plain.step(6), true); assert.equal(plain.left, -1, 'no settle without the option');
});
ok('Town wiring: go() and goField() wrap the commit; arriveTick before the travel step; stadiumSit.pre before the feed; ports set', () => {
  const s = read('components/Town.tsx');
  assert.match(s, /const commit=wrapTravel\(to,dpAll\?\?/); assert.match(s, /const fc=wrapTravel\(id,e,/); assert.match(s, /arriveTick\(now\);[^\n]*\n\s*if\(fieldTravel\.current\)/);
  assert.match(s, /stadiumSit\.pre\(renderer,scene,camera,now\);[^\n]*\n\s*stadiumSit\.feed\(/); assert.match(s, /arrivePorts\(\{renderer,scene,camera\}\)/);
  assert.match(s, /if\(to==='stadium'&&stadPreOn\(\)\)requestStadiumPre\(\)/);
});
ok('stadpre wiring: the crowd build is a generator (default runs it through at once, no hidden meshes), slices + open() only with stadpre', () => {
  const c = read('lib/town/stadiumCrowd.ts');
  assert.match(c, /function build\(\)\{if\(!steps\)steps=buildSteps\(\);for\(;;\)\{if\(steps\.next\(\)\.done\)break;\}steps=null;\}/);
  assert.match(c, /let steps:Generator<void,void,void>\|null=null,pre=stepped,opened=!stepped;/);
  for (const y of ['fans=crowdSeats(comicSeats);if(pre)yield;', 'if(pre)im.visible=false;', 'if(pre)flags.visible=false;']) assert.ok(c.includes(y), y);
  assert.match(c, /if\(steps\|\|pre&&!mesh\)\{advance\(STADPRE_SLICE_MS\);return;\}/);
  const s = read('lib/town/stadiumSit.ts'); assert.match(s, /const stadPre=lagOn\('stadpre'\)/); assert.match(s, /createStadiumCrowd\(ports\.parent,!!ports\.phone,stadPre\)/); assert.match(c, /createStadiumCrowd\(parent:T\.Object3D,phone:boolean,stepped=false\)/); assert.match(s, /pre\(renderer:T\.WebGLRenderer,scene:T\.Scene,camera:T\.Camera,nowMs:number\)\{\n\s*if\(!stadPre\)return;/);
  assert.match(s, /if\(stadPre\)\{s\.group\.visible=false;/);
  const f = read('lib/town/stadiumFeed.ts'); assert.match(f, /if\(warm2==='cold'\)\{if\(preWalk\|\|lagOn\('stadpre'\)\)\{if\(!listStep\(scene,FEED_LIST_SLICE_MS\)\)return;\}else\{warmList=\[\];scene\.traverse\(/);
  const b = read('lib/loadBeacon.ts'); assert.match(b, /\|cw\|sp\|bp(\|dl)?(\|tabpx)?(\|rs)?\):/); assert.match(b, /\|ess\|sp\|bp(\|dl)?(\|tabpx)?(\|rs)?\):\|\^nb:block \//);/* rc-23: rs: at 72 too */
});
console.log('arrive: ok (' + N + ')');
