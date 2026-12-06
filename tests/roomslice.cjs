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
    assert.match(S.roomSliceBeacon(r), /^rs:\d+ \d+ \d+\.\d \d+ \d+ u\d+$/);/* roomtex: + u<largest upload px> */assert.equal(r.compiled, -1);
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
  await ok('constants: 4 ms budget, 2 programs, 24 objects, calm <= 50 ms (stadpre\'s calm rule), <= 1 s calm wait per slice', async () => {
    assert.deepEqual([S.RS_BUDGET_MS, S.RS_PROGS_PER_SLICE, S.RS_OBJS_PER_SLICE, S.RS_CALM_MS, S.RS_CALM_WAIT_MS], [4, 2, 24, 50, 1000]);
  });
  await ok('wiring: DARK (LAG_DEFAULT_OFF); the module passes slices ONLY under lagOn(roomslice); the default whole-room warm draw is unchanged; rs: kept late', async () => {
    const lag = read('lib/lagSwitches.ts'); assert.match(lag.split('export const LAG_DEFAULT_OFF:')[1].split('export const LAG_DEFAULT_OFF_CLASS_IPHONE')[0].replace(/\/\*[\s\S]*?\*\//g, ''), /'roomslice'/);
    const m = read('lib/rooms/arcadeRoomModule.ts');
    assert.match(m, /await scene\.prepareGpu\(lagOn\('roomslice'\)\?\{step:roomSliceStep\(\(\)=>!!slice\.urgent,\(\)=>slice\.step\(true\),roomSliceBusy\/\* roomtex: not while flying \*\/\),done:r=>beacon\(roomSliceBeacon\(r\)\),progs:roomSliceProgs\(window\.location\.search\)\}:undefined\);slice\.progress\(1\);await slice\.step\(\);/);
    const sc = read('lib/arcade/arcadeRoomScene.ts');
    assert.ok(sc.includes("applyRoomState();try{keepRoomPrograms(renderer,()=>{if(roomLook)roomLook.warm(scene,camera,w,h);else{const prev=renderer.getRenderTarget();renderer.setRenderTarget(warm);try{noBlockSoft(renderer,()=>renderer.render(scene,camera));/* noblock2: a pending program is skipped, never waited for */}finally{renderer.setRenderTarget(prev);}}});}finally{restoreIslandState();warm?.dispose();}},"), 'the whole-room warm draw (default) unchanged');
    assert.match(sc, /if\(slices\)\{try\{const r=await runRoomSlices/); assert.equal((sc.match(/await runRoomSlices/g) || []).length, 1);
    assert.match(read('lib/loadBeacon.ts'), /\|tabpx\|rs\):\|\^rt:resize /);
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
  console.log(`roomslice: ok (${N})`);
})().catch(e => { console.error(e); process.exit(1); });
