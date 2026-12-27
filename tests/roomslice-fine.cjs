#!/usr/bin/env node
'use strict';
// phone-prep (Dec 10 2026, _recovery-nov20/PHONE-PREP-DEC10.md): lib/rooms/roomSliceFine.ts (DARK `&rs_fine=1`) on fakes + wiring pins.
// Run: node tests/roomslice-fine.cjs
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript'), assert = require('node:assert');
const base = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(base, f), 'utf8');
let N = 0; const ok = async (name, fn) => { await fn(); N++; console.log('ok   ' + name); };
const tsMod = (file, req) => { const code = ts.transpileModule(read(file), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mod = { exports: {} }; new Function('exports', 'require', 'module', code)(mod.exports, req, mod); return mod.exports; };
const S = tsMod('lib/rooms/roomSlice.ts', require);
const F = tsMod('lib/rooms/roomSliceFine.ts', n => n === './roomSlice' ? S : require(n));
// a fake room: `progsPer` objects per program group; compile of an object makes its group's program once; each program becomes
// ready `readyAfter` status reads after its link; textures + one split texture of 5 strips; a draw of a group whose program is
// missing compiles it (a draw-time compile, counted)
function fake({ groups = [1, 1, 2, 1, 3, 1, 1, 1], textures = 5, strips = 5, readyAfter = 2, neverReady = false } = {}) {
  let now = 0, frame = 0; const log = [], progs = [], objs = [], texObjs = { n: 0 };
  const gs = groups.map((n, gi) => Array.from({ length: n }, (_, i) => { const o = { visible: true, id: `${gi}.${i}`, g: gi, prog: null }; objs.push(o); return o; }));
  const made = new Map(); const mk = g => { if (made.has(g)) return 0; const p = { g, reads: 0, frame }; made.set(g, p); progs.push(p); log.push(['link', g, frame]); return 1; };
  const tex = Array.from({ length: textures }, (_, i) => 't' + i).concat(['big']);
  const ports = {
    textures: tex, upload: t => { texObjs.n++; log.push(['up', t, frame]); },
    split: t => t === 'big' ? Array.from({ length: strips }, (_, i) => ({ px: 100, kind: i < 2 ? 't' : 'm', run: () => { if (i === 0) texObjs.n++; log.push(['strip', i, frame]); } })) : null,
    groups: gs, draw: () => { const vis = objs.filter(o => o.visible); for (const o of vis) mk(o.g); log.push(['draw', vis.map(o => o.id), new Set(vis.map(o => o.g)).size, frame]); }, now: () => now,
    compile: { items: objs, one: o => mk(o.g) },
    prog: o => made.get(o.g) || null, ready: p => { if (neverReady) return false; p.reads++; return p.reads > readyAfter; },
    label: o => 'm' + o.g, counts: () => ({ p: progs.length, t: texObjs.n }), progsSince: i => progs.slice(i),
    target: () => { texObjs.n += 2; mk('ink'); log.push(['target', frame]); },
  };
  const step = async () => { frame++; now += 16; log.push(['step', frame]); return 16; };
  return { ports, step, log, objs, progs };
}
(async () => {
  await ok('fine: <= 3 program compiles and <= 2 uploads a slice, each slice in its own frame, target alone before the draws, one program a draw, all drawn once', async () => {
    const X = fake(); const r = await F.runRoomSlicesFine(X.ports, X.step);
    for (const s of r.slices) { assert.ok(s.p <= F.RF_PROGS, JSON.stringify(s)); assert.ok(s.t <= F.RF_TEX + 1 && (s.k !== 't' && s.k !== 'm' || s.t <= F.RF_TEX), JSON.stringify(s)); }
    const frames = new Map(); for (const e of X.log) if (e[0] !== 'step' && e[0] !== 'link') { const f = e[e.length - 1]; frames.set(f, (frames.get(f) || 0) + 1); }
    // uploads / strips / draws / target never share a frame with each other's kinds
    const byFrame = {}; for (const e of X.log) { if (e[0] === 'step' || e[0] === 'link') continue; const f = e[e.length - 1]; (byFrame[f] = byFrame[f] || new Set()).add(e[0]); }
    for (const f in byFrame) assert.ok(byFrame[f].size === 1, 'one kind of work a frame: ' + [...byFrame[f]]);
    const draws = X.log.filter(e => e[0] === 'draw'); for (const d of draws) assert.equal(d[2], 1, 'one program group a draw'); assert.equal(new Set(draws.flatMap(d => d[1])).size, X.objs.length);
    assert.ok(X.objs.every(o => o.visible));
    const ks = r.slices.map(s => s.k).join(''); assert.match(ks, /^p+[tm]+gd+$/, ks);
    assert.ok(ks.indexOf('g') > ks.lastIndexOf('t') && ks.indexOf('g') < ks.indexOf('d'), 'target after the textures, before the draws ' + ks);
    assert.equal(r.slices.filter(s => s.k === 'd').reduce((a, s) => a + s.p, 0), 0, 'no draw-time compile: step 0 made every program');
    assert.equal(r.compiled, 8);
  });
  await ok('fine: the next slice waits while the previous slice\'s programs report incomplete (polled), at most RF_SKIP skipped frames, then goes anyway (x)', async () => {
    const A = fake({ readyAfter: 2 }); const ra = await F.runRoomSlicesFine(A.ports, A.step); assert.ok(ra.skips > 0 && ra.forced === 0, JSON.stringify({ s: ra.skips, x: ra.forced }));
    const B = fake({ neverReady: true }); const rb = await F.runRoomSlicesFine(B.ports, B.step); assert.ok(rb.forced > 0, 'forced');
    // between two program slices there are never more than RF_SKIP skipped frames
    const links = B.log.filter(e => e[0] === 'link' && e[1] !== 'ink').map(e => e[2]); for (let i = 1; i < links.length; i++) assert.ok(links[i] - links[i - 1] <= F.RF_SKIP + 2, 'starved ' + links);
  });
  await ok('fine beacon: rs:F / rs:K / rs:P / rs:T / rs:f lines, each <= 32 chars, one char per slice', async () => {
    const X = fake({ groups: Array.from({ length: 30 }, () => 1), textures: 17 }); const r = await F.runRoomSlicesFine(X.ports, X.step);
    const L = F.roomSliceFineLines(r); for (const l of L) assert.ok(l.length <= 32, l.length + ' ' + l);
    assert.match(L[0], /^rs:F \d+ \d+ p\d t\d w\d+x\d+ s\d+$/); const k = L.filter(l => /^rs:K\d+ /.test(l)).map(l => l.split(' ')[1]).join(''); assert.equal(k.length, r.slices.length);
    const p = L.filter(l => /^rs:P\d+ /.test(l)).map(l => l.split(' ')[1]).join(''); assert.equal(p, r.slices.map(s => String(s.p)).join(''));
    assert.equal(F.roomSliceFineOn(''), false); assert.equal(F.roomSliceFineOn('?rs_fine=1'), true); assert.equal(F.roomSliceFineOn('?rs_fine=0'), false);
  });
  await ok('wiring: DARK: only &rs_fine=1 on the existing roomslice path; today\'s runRoomSlices (the `room` arm) unchanged otherwise', async () => {
    const m = read('lib/rooms/arcadeRoomModule.ts'); assert.match(m, /\.\.\.\(roomSliceFineOn\(window\.location\.search\)\?\{fine:\(r:RfResult\)=>\{for\(const l of roomSliceFineLines\(r\)\)beacon\(l\);\}\}/);
    assert.match(m, /await scene\.prepareGpu\(conductor\.on\|\|lagOn\('roomslice'\)\|\|fv3On\('room'\)/);
    const sc = read('lib/arcade/arcadeRoomScene.ts'); assert.match(sc, /if\(slices\.fine\)\{/); assert.match(sc, /else\{const r=await runRoomSlices<T\.Object3D,T\.Texture>\(ports,slices\.step\);slices\.done\(r\);\}/);
    assert.ok(!/getProgramParameter|LINK_STATUS/.test(read('lib/rooms/roomSliceFine.ts')), 'completion is only polled through ports.ready');
  });
  console.log(`roomslice-fine: ok (${N})`);
})().catch(e => { console.error(e); process.exit(1); });
