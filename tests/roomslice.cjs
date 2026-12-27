#!/usr/bin/env node
'use strict';
// roomslice (Dec 6 2026, .claude/worktrees/_recovery-nov20/ROOMSLICE-DEC6.md): lib/rooms/roomSlice.ts (DARK &lag_roomslice=1) on fakes +
// the wiring pins (default = today's single whole-room warm draw, untouched). Run: node tests/roomslice.cjs
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript'), assert = require('node:assert');
const base = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(base, f), 'utf8');
let N = 0; const ok = async (name, fn) => { await fn(); N++; console.log('ok   ' + name); };
function load() {
  const code = ts.transpileModule(read('lib/rooms/roomSlice.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mod = { exports: {} }; new Function('exports', 'require', 'module', code)(mod.exports, require, mod); return mod.exports;
}
const S = load();
function fake({ textures = 0, groups = [3, 1, 30, 2, 5], texMs = 1.5, drawMs = 1 } = {}) {
  let now = 0; const log = [], objs = [];
  const gs = groups.map((n, gi) => Array.from({ length: n }, (_, i) => { const o = { visible: true, id: `${gi}.${i}`, g: gi }; objs.push(o); return o; }));
  const ports = { textures: Array.from({ length: textures }, (_, i) => 't' + i), upload: t => { now += texMs; log.push(['up', t]); },
    groups: gs, draw: () => { now += drawMs; const vis = objs.filter(o => o.visible); log.push(['draw', vis.map(o => o.id), new Set(vis.map(o => o.g)).size]); }, now: () => now };
  const step = async () => { log.push(['step']); now += 16; };
  return { ports, step, log, objs };
}
(async () => {
  await ok('slices: textures within RS_BUDGET_MS of JS per slice; <= 2 programs + <= 24 objects per draw; every object drawn once; a step between all; a last step before the whole-room draw', async () => {
    const F = fake({ textures: 7 }); const r = await S.runRoomSlices(F.ports, F.step);
    let seg = [], segs = [];
    for (const e of F.log) { if (e[0] === 'step') { segs.push(seg); seg = []; } else seg.push(e); } segs.push(seg);
    assert.deepEqual(segs[segs.length - 1], [], 'the last thing is a step (the caller\'s whole-room draw gets its own frame)');
    for (const s of segs) { const ups = s.filter(e => e[0] === 'up').length, draws = s.filter(e => e[0] === 'draw'); assert.ok(draws.length <= 1, 'one draw per slice'); assert.ok(!(ups && draws.length), 'no upload + draw in one slice'); assert.ok(ups <= 3, 'uploads within the 4 ms budget (1.5 ms each)'); for (const d of draws) { assert.ok(d[2] <= S.RS_PROGS_PER_SLICE); assert.ok(d[1].length <= S.RS_OBJS_PER_SLICE); } }
    const drawn = F.log.filter(e => e[0] === 'draw').flatMap(e => e[1]); assert.equal(drawn.length, F.objs.length); assert.equal(new Set(drawn).size, F.objs.length);
    assert.ok(F.objs.every(o => o.visible), 'visibility put back');
    assert.equal(r.textures, 7); assert.equal(r.programs, 5); assert.equal(r.steps, F.log.filter(e => e[0] === 'step').length); assert.ok(r.max <= 4 + 1.5, 'max slice ' + r.max);
    assert.match(S.roomSliceBeacon(r), /^rs:\d+ \d+ \d+\.\d \d+ \d+ u\d+ t\d+ d\d+$/);/* roomslice3: + t / d maxima (the fake step returns no frame length: no f) *//* roomtex: + u<largest upload px> */assert.equal(r.compiled, -1);
  });
  await ok('step 0 (no warm queue): programs made <= 2 new a slice; textures <= RS_TEX_BYTES a slice (a bigger one alone)', async () => {
    const F = fake({ textures: 4, texMs: 0.1 }); const made = []; F.ports.bytes = t => t === 't0' ? 9e6 : 1.5 * 1048576;
    F.ports.compile = { items: F.objs.slice(0, 9), one: o => { F.log.push(['c', o.id]); made.push(o.id); return 1; } };
    await S.runRoomSlices(F.ports, F.step);
    let seg = [], segs = []; for (const e of F.log) { if (e[0] === 'step') { segs.push(seg); seg = []; } else seg.push(e); } segs.push(seg);
    for (const s of segs) { assert.ok(s.filter(e => e[0] === 'c').length <= 2, 'programs per slice'); assert.ok(s.filter(e => e[0] === 'up').length <= 1, 'one 1.5 MB / 9 MB texture per slice'); assert.ok(!(s.some(e => e[0] === 'c') && s.some(e => e[0] !== 'c')), 'compile slices hold nothing else'); }
    assert.equal(made.length, 9);
    assert.equal(S.RS_TEX_BYTES, 2 * 1048576);
    const sc = read('lib/arcade/arcadeRoomScene.ts'); assert.match(sc, /const sliceCompile=!!slices&&!\(lagOn\('warm'\)&&warmQueueFor\(renderer\)\)/); assert.match(sc, /pending=sliceCompile\?null\/\* roomslice: made in slices below \*\/:keepRoomPrograms\(renderer,\(\)=>lagOn\('warm'\)\?warmCompileAsync/);
  });
  await ok('rc-25: planDrawSlices alone: the glass group drawn first in a slice of its own; without the predicate unchanged', async () => {
    const G = [['a', 'b'], ['glass'], ['c'], ['d']];
    assert.deepEqual(S.planDrawSlices(G, 2, o => o === 'glass'), [['glass'], ['a', 'b', 'c'], ['d']]);
    assert.deepEqual(S.planDrawSlices(G, 2), S.planDrawSlices(G, 2, () => false));
    const src = require('fs').readFileSync(require('path').join(__dirname, '../lib/rooms/roomSlicePorts.ts'), 'utf8');
    assert.ok(/alone:o=>\{[^}]*\/glass\/i/.test(src), 'ports mark the glass');
  });
  await ok('planDrawSlices: groups packed 2 programs a slice, a big group split by 24', async () => {
    const g = n => Array.from({ length: n }, (_, i) => i); const p = S.planDrawSlices([g(3), g(1), g(30), [], g(2)]);
    assert.deepEqual(p.map(s => s.length), [4, 24, 8], '3+1 | 24 | the last 6 of the big group + the next group (still 2 programs)');
  });
  await ok('rs_progs: 1..4 tunes the programs per slice (draws + step 0); anything else = the default', async () => {
    assert.equal(S.roomSliceProgs(''), 2); assert.equal(S.roomSliceProgs('?rs_progs=1'), 1); assert.equal(S.roomSliceProgs('?rs_progs=4'), 4); assert.equal(S.roomSliceProgs('?rs_progs=9'), 2); assert.equal(S.roomSliceProgs('?rs_progs=x'), 2);
    const F = fake(); F.ports.progsPerSlice = 1; await S.runRoomSlices(F.ports, F.step); for (const e of F.log) if (e[0] === 'draw') assert.equal(e[2], 1);
    const g = n => Array.from({ length: n }, (_, i) => i); assert.deepEqual(S.planDrawSlices([g(1), g(1), g(1)], 3).map(s => s.length), [3]);
  });
  await ok('cancel: a rejecting step stops the slices; visibility is never left hidden', async () => {
    const F = fake(); let n = 0; const step = async () => { if (++n === 3) throw new Error('room prepare cancelled'); };
    await assert.rejects(S.runRoomSlices(F.ports, step), /cancelled/); assert.ok(F.objs.every(o => o.visible));
  });
  await ok('a draw that throws puts visibility back', async () => {
    const F = fake(); F.ports.draw = () => { throw new Error('gl'); }; await assert.rejects(S.runRoomSlices(F.ports, F.step), /gl/); assert.ok(F.objs.every(o => o.visible));
  });
  await ok('empty room: no step, no draw', async () => {
    const F = fake({ groups: [] }); const r = await S.runRoomSlices(F.ports, F.step); assert.equal(r.steps, 0); assert.equal(F.log.length, 0);
  });
  await ok('constants: 4 ms budget, 2 programs, 24 objects, calm <= 50 ms (stadpre\'s calm rule), <= 300 ms calm wait per slice (roomslice3: was 1 s)', async () => {
    assert.deepEqual([S.RS_BUDGET_MS, S.RS_PROGS_PER_SLICE, S.RS_OBJS_PER_SLICE, S.RS_CALM_MS, S.RS_CALM_WAIT_MS], [4, 2, 24, 50, 300]);
    assert.deepEqual([S.RS_FRESH_MS, S.RS_POLL_GAP_MS, S.RS_SLOW_POLL_MS, S.RS_BACKOFF_MS, S.RS_READY_WAIT_MS, S.RS_READY_URGENT_MS], [400, 120, 50, 600, 8000, 1200]);
  });
  await ok('wiring: DARK (LAG_DEFAULT_OFF); the module passes slices ONLY under lagOn(roomslice); the default whole-room warm draw is unchanged; rs: kept late', async () => {
    const lag = read('lib/lagSwitches.ts'); assert.match(lag.split('export const LAG_DEFAULT_OFF:')[1].split('export const LAG_DEFAULT_OFF_CLASS_IPHONE')[0].replace(/\/\*[\s\S]*?\*\//g, ''), /'roomslice'/);
    const m = read('lib/rooms/arcadeRoomModule.ts');
    assert.match(m, /await scene\.prepareGpu\(conductor\.on\|\|lagOn\('roomslice'\)\|\|fv3On\('room'\)\/\* fv3-pre2: fv3's room part after frame 0 = the roomslice path \*\/\?\{step:roomSliceStep\(\(\)=>!!slice\.urgent,\(\)=>slice\.step\(true\),roomSliceBusy\/\* roomtex: not while flying \*\/\),done:r=>\{beacon\(roomSliceBeacon\(r\)\);const wl=roomSliceWorst\(r\);if\(wl\)beacon\(wl\);\},progs:roomSliceProgs\(window\.location\.search\),urgent:\(\)=>!!slice\.urgent,progress:f=>slice\.progress\(\.7\+\.3\*f\)\/\* roomslice3: the door ring moves while slicing \*\/(,\.\.\.\(roomSliceFineOn\(window\.location\.search\)\?\{fine:[^\n]*?\/\* phone-prep \(DARK &rs_fine=1\): count-sized slices, per-slice counts \*\/:\{\}\))?\}:undefined,welcome6\(\)\?\{urgent:\(\)=>!!slice\.urgent,done:r=>beacon\(firstUse6Line\(r\)\)\}\/\* welcome6 \(DARK &lag_welcomeprep=6\): lib\/rooms\/roomFirstUse6\.ts \*\/:undefined\);slice\.progress\(1\);await slice\.step\(\);/);
    const sc = read('lib/arcade/arcadeRoomScene.ts');
    assert.ok(sc.includes("applyRoomState();try{keepRoomPrograms(renderer,()=>{if(roomLook)roomLook.warm(scene,camera,w,h);else{const prev=renderer.getRenderTarget();renderer.setRenderTarget(warm);try{noBlockSoft(renderer,()=>renderer.render(scene,camera));/* noblock2: a pending program is skipped, never waited for */}finally{renderer.setRenderTarget(prev);}}});}finally{restoreIslandState();warm?.dispose();}},"), 'the whole-room warm draw (default) unchanged');
    assert.match(sc, /if\(slices\)\{try\{(const r=await runRoomSlices|const ports=Object\.assign\(roomSlicePorts\()//* phone-prep: the ports are shared with the &rs_fine=1 path */); assert.equal((sc.match(/await runRoomSlices</g) || []).length, 1);
    // rs: lines are kept after the 30 s marks (late list) and up to 72 chars (rc-26: play-snags c10860d45 added ^tp: / ^area:travel to both lists)
    { const lb = read('lib/loadBeacon.ts'); assert.match(lb, /const late=\/\^\([^)]*\|tabpx\|rs\):\|\^tp:\|\^rt:resize /); assert.match(lb, /\|\^\([^)]*\|tabpx\|rs\):\|\^nb:block \/\.test\(String\(step\)\)\?72:BEACON_NAME_MAX/); }
    assert.match(read('lib/rooms/roomHost.ts'), /get urgent\(\)\{return t\.urgent;\}/);
  });
  await ok('roomSlicePorts (three): visible drawables only, textures deduped (map + uniforms), step 0 counts new programs, groups re-keyed by program after it', async () => {
    const T = require('node:module').createRequire(base + '/package.json')('three');
    const code = ts.transpileModule(read('lib/rooms/roomSlicePorts.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
    const mod = { exports: {} }; new Function('exports', 'require', 'module', 'performance', code)(mod.exports, require, mod, { now: () => 0 });
    const tex = new T.Texture(), tex2 = new T.Texture(); const scene = new T.Scene();
    const mA = new T.MeshBasicMaterial({ map: tex }), mB = new T.MeshBasicMaterial({ map: tex }), mC = new T.ShaderMaterial({ uniforms: { t: { value: tex2 } } });
    const a = new T.Mesh(new T.BoxGeometry(), mA), b = new T.Mesh(new T.BoxGeometry(), mB), c = new T.Mesh(new T.BoxGeometry(), mC), hid = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()); hid.visible = false;
    scene.add(a, b, c, hid); const props = new Map(), programs = [], P1 = { id: 1 }, P2 = { id: 2 };
    const r = { properties: { get: m => { if (!props.has(m)) props.set(m, {}); return props.get(m); } }, info: { programs }, initTexture: () => {} };
    const compiled = []; const ports = mod.exports.roomSlicePorts(scene, r, () => {}, o => { compiled.push(o); const p = o.material === mC ? P2 : P1; props.get(o.material) || props.set(o.material, {}); props.get(o.material).currentProgram = p; if (!programs.includes(p)) programs.push(p); }, 1);
    assert.deepEqual(ports.textures, [tex, tex2]); assert.equal(ports.progsPerSlice, 1);
    assert.equal(ports.groups.length, 3, 'before step 0: one group per material');
    assert.deepEqual(ports.compile.items, [a, b, c]); assert.deepEqual(ports.compile.items.map(o => ports.compile.one(o)), [1, 0, 1]);
    assert.deepEqual(ports.groups.map(g => g.length), [2, 1], 'after step 0: grouped by program'); assert.equal(ports.bytes({ image: { width: 4, height: 2 } }), 32);
  });

  // ---- roomslice3 (Dec 7 2026, ROOMSLICE3-DEC7.md) ----
  // programs: complete at a given time; a status read costs `readMs` (a read before completion on the XS can wait behind the GPU process)
  function progFake({ groups = [2, 1, 3, 1], doneAt = [900, 2500, 300, 1e12], readMs = 0.2, urgent = () => false, born = 0 } = {}) {
    const F = fake({ groups }); let now = 0; const reads = [], draws = []; const progs = groups.map((_, i) => ({ id: 'P' + i, doneAt: doneAt[i] }));
    F.ports.now = () => now; F.ports.draw = () => { now += 1; const vis = F.objs.filter(o => o.visible); draws.push({ t: now, gs: [...new Set(vis.map(o => o.g))] }); };
    F.ports.prog = o => progs[o.g]; F.ports.born = () => born; F.ports.urgent = urgent; F.ports.label = o => 'mat' + o.g;
    F.ports.ready = p => { reads.push({ p: p.id, t: now }); now += readMs; return now >= p.doneAt; };
    const steps = []; const step = async () => { steps.push(now); now += 33; return 33; };
    return { F, progs, reads, draws, step, steps, adv: ms => { now += ms; } };
  }
  await ok('roomslice3 ready gate: no draw slice first-uses a program before it reports complete; no status read within RS_FRESH_MS of its link; one gap per program', async () => {
    const X = progFake({ doneAt: [900, 2500, 300, 5000], born: 0 }); const r = await S.runRoomSlices(X.F.ports, X.step);
    for (const d of X.draws) for (const g of d.gs) { const p = X.progs[g]; if (r.capped === 0) assert.ok(d.t >= p.doneAt, `group ${g} drawn at ${d.t} before complete ${p.doneAt}`); }
    for (const rd of X.reads) assert.ok(rd.t >= S.RS_FRESH_MS, 'read ' + rd.p + ' at ' + rd.t + ' < fresh');
    const by = {}; for (const rd of X.reads) (by[rd.p] = by[rd.p] || []).push(rd.t); for (const k in by) for (let i = 1; i < by[k].length; i++) assert.ok(by[k][i] - by[k][i - 1] >= S.RS_POLL_GAP_MS - 1e-9, 'poll gap ' + k);
    assert.equal(r.capped, 0); assert.ok(r.waits > 0, 'waited frames'); assert.equal(X.draws.length, S.planDrawSlices([[0, 0], [1], [2, 2, 2], [3]]).length);
    assert.ok(X.F.objs.every(o => o.visible));
  });
  await ok('roomslice3: a program that never completes is drawn after RS_READY_WAIT_MS (x1); the door tap (urgent) caps it at RS_READY_URGENT_MS', async () => {
    const X = progFake({ groups: [1], doneAt: [1e12] }); const r = await S.runRoomSlices(X.F.ports, X.step); assert.equal(r.capped, 1); assert.equal(X.draws.length, 1);
    assert.ok(X.draws[0].t >= S.RS_READY_WAIT_MS && X.draws[0].t < S.RS_READY_WAIT_MS + 200, 'drawn at the cap ' + X.draws[0].t); assert.match(S.roomSliceBeacon(r), / w\d+x1$/);
    const U = progFake({ groups: [1], doneAt: [1e12], urgent: () => true }); const ru = await S.runRoomSlices(U.F.ports, U.step); assert.equal(ru.capped, 1);
    assert.ok(U.draws[0].t >= S.RS_READY_URGENT_MS && U.draws[0].t < S.RS_READY_URGENT_MS + 200, 'urgent cap ' + U.draws[0].t);
    // urgent: every slice's JS stays small (the wait is frames of the island, not one long frame)
    assert.ok(ru.max < 5, 'max slice ' + ru.max);
  });
  await ok('roomslice3: a slow status read backs off (no second read for RS_BACKOFF_MS) and is reported (s); at most one read per frame after a slow one', async () => {
    const X = progFake({ groups: [1, 1], doneAt: [3000, 3000], readMs: 80 }); const r = await S.runRoomSlices(X.F.ports, X.step);
    for (let i = 1; i < X.reads.length; i++) { const gap = X.reads[i].t - (X.reads[i - 1].t + 80); assert.ok(gap >= S.RS_BACKOFF_MS - 1e-9 || X.steps.some(s => s > X.reads[i - 1].t && s < X.reads[i].t), 'back-off / frame between reads'); assert.ok(gap >= S.RS_BACKOFF_MS - 1e-9, 'back-off ' + gap); }
    assert.equal(Math.round(r.readMax), 80); assert.match(S.roomSliceBeacon(r), / s80/);
  });
  await ok('roomslice3: fast reads may share a frame (cached / idle GPU process), within RS_BUDGET_MS', async () => {
    const X = progFake({ groups: [1, 1], doneAt: [0, 0], readMs: 0.1, born: -1e9 }); X.F.ports.progsPerSlice = 2; await S.runRoomSlices(X.F.ports, X.step);
    assert.equal(X.reads.length, 2); assert.equal(X.draws.length, 1, 'both programs in one draw slice, no wait frame');
  });
  await ok('roomslice3 beacon: kind maxima (p t m d), worst frame f<ms><kind>, w / s / x; <= 72 chars at the worst; the rs:f line names what the slice first-used', async () => {
    const X = progFake({ doneAt: [900, 2500, 300, 1500] }); let k = 0; const step = async () => { X.adv(33); return ++k === 2 ? 1180 : 33; };
    X.F.ports.compile = { items: X.F.objs.slice(0, 4), one: () => 1 }; X.F.ports.textures = ['a']; X.F.ports.split = () => [{ px: 262144, kind: 't', run() { X.adv(30); } }, { px: 65536, kind: 'm', run() { X.adv(12); } }];
    const r = await S.runRoomSlices(X.F.ports, step); const b = S.roomSliceBeacon(r);
    assert.match(b, / c4 u262144 j2 p\d+ t30 m12 d\d+ f1180p w\d+$/, b); assert.equal(r.afterKind, 'p'); assert.equal(S.roomSliceWorst(r), 'rs:f 1180p mat1,mat2');
    const worst = S.roomSliceBeacon({ steps: 145, ms: 123456, max: 1234.5, textures: 99, programs: 99, compiled: 99, upx: 1048576, strips: 99, kind: { p: 1234, t: 1234, m: 1234, d: 1234 }, after: 9999, afterKind: 'd', waits: 999, readMax: 9999, capped: 9 });
    assert.match(worst.slice(0, 72), / p1234 t1234 m1234 d1234/, 'even absurd numbers keep p t m d inside loadBeacon\'s 72-char cut (the tail w / s / x may fall off)');
    const real = S.roomSliceBeacon({ steps: 45, ms: 7000, max: 43.2, textures: 17, programs: 17, compiled: 17, upx: 262144, strips: 10, kind: { p: 12, t: 43, m: 40, d: 31 }, after: 1180, afterKind: 'd', waits: 25, readMax: 1176, capped: 2 });
    assert.ok(real.length <= 72, real.length + ' ' + real); assert.ok(S.roomSliceWorst({ after: 1, afterKind: 'd', afterLabel: 'x'.repeat(200) }).length <= 72);
  });
  await ok('roomslice3 progress: the door ring moves 0 -> 1 monotonically through programs, textures and draws', async () => {
    const X = progFake({ doneAt: [0, 0, 0, 0], born: -1e9 }); const seen = []; X.F.ports.progress = f => seen.push(f); X.F.ports.compile = { items: X.F.objs.slice(0, 3), one: () => 1 }; X.F.ports.textures = ['a', 'b'];
    await S.runRoomSlices(X.F.ports, X.step); for (let i = 1; i < seen.length; i++) assert.ok(seen[i] >= seen[i - 1] - 1e-9, 'monotonic'); assert.ok(seen[seen.length - 1] > 0.79 && seen[seen.length - 1] <= 1, 'ends near 1: ' + seen[seen.length - 1]);
  });
  await ok('roomslice3 roomSliceStep: the calm wait is capped at RS_CALM_WAIT_MS; it resolves with the frame after the slice; urgent = one frame', async () => {
    let fake = 0; const g = globalThis; const raf0 = g.requestAnimationFrame; g.requestAnimationFrame = f => setTimeout(() => { fake += 200; f(fake); }, 5);/* never calm: 200 ms frames */
    try { const t0 = performance.now(); const gap = await S.roomSliceStep(() => false, async () => {})(); const el = performance.now() - t0;
      assert.ok(gap >= 200, 'gap ' + gap); assert.ok(el < S.RS_CALM_WAIT_MS + 150, 'capped ' + el);
      let n = 0; g.requestAnimationFrame = f => { n++; setTimeout(() => f(performance.now()), 5); }; await S.roomSliceStep(() => true, async () => {})(); assert.equal(n, 1, 'urgent: one frame');
    } finally { g.requestAnimationFrame = raf0; }
  });
  await ok('roomslice3 ports + wiring: ready = three isReady (COMPLETION_STATUS) only, never LINK_STATUS / getUniforms; born at step 0; strips say t / m; urgent + progress reach the slices; default untouched', async () => {
    const po = read('lib/rooms/roomSlicePorts.ts'); assert.match(po, /ready:pr=>\{const f=\(pr as \{isReady\?:\(\)=>boolean\}\|null\)\?\.isReady;return typeof f!=='function'\|\|!!f\.call\(pr\);\}/); assert.ok(!/LINK_STATUS'?\)|getProgramParameter|getUniforms\(/.test(po.replace(/\/\*[\s\S]*?\*\//g, '')));
    assert.match(po, /for\(const pr of renderer\.info\.programs!\.slice\(n\)\)born\.set\(pr,t\)/);
    assert.match(read('lib/rooms/roomTexStrips.ts'), /kind:jobs\.some\(j=>j\.level===0\)\?'t' as const:'m' as const/);
    const sc = read('lib/arcade/arcadeRoomScene.ts'); assert.match(sc, /\{urgent:slices\.urgent,progress:slices\.progress\}/);
    const m = read('lib/rooms/arcadeRoomModule.ts'); assert.match(m, /urgent:\(\)=>!!slice\.urgent,progress:f=>slice\.progress\(\.7\+\.3\*f\)/);
    assert.match(m, /await scene\.prepareGpu\(conductor\.on\|\|lagOn\('roomslice'\)\|\|fv3On\('room'\)\/\* fv3-pre2: fv3's room part after frame 0 = the roomslice path \*\/\?\{/); assert.match(m, /\}:undefined,welcome6\(\)\?\{urgent:\(\)=>!!slice\.urgent,done:r=>beacon\(firstUse6Line\(r\)\)\}\/\* welcome6 \(DARK &lag_welcomeprep=6\): lib\/rooms\/roomFirstUse6\.ts \*\/:undefined\);slice\.progress\(1\)/);
  });
  console.log(`roomslice: ok (${N})`);
})().catch(e => { console.error(e); process.exit(1); });
