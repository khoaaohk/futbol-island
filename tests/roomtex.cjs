#!/usr/bin/env node
'use strict';
// roomtex (Dec 6 2026, .claude/worktrees/_recovery-nov20/ROOMTEX-DEC6.md): the Arcade's 1024x1024 print atlas in strips (DARK, only with
// &lag_roomslice=1): lib/rooms/roomTex.ts on plain arrays, runRoomSlices' split path on fakes, wiring pins. Run: node tests/roomtex.cjs
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript'), assert = require('node:assert');
const base = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(base, f), 'utf8');
const load = f => { const code = ts.transpileModule(read(f), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mod = { exports: {} }; new Function('exports', 'require', 'module', code)(mod.exports, require, mod); return mod.exports; };
const R = load('lib/rooms/roomTex.ts'), S = load('lib/rooms/roomSlice.ts');
let N = 0; const ok = async (name, fn) => { await fn(); N++; console.log('ok   ' + name); };
(async () => {
  await ok('jobs: 1024x1024 + 11 levels = 4 level-0 strips of 256 rows (1 MB each) + mip bands <= 65536 px; every row of every level once', () => {
    const J = R.rtJobs(1024, 1024, 11), sizes = R.rtMipSizes(1024, 1024);
    assert.equal(sizes.length, 11); assert.deepEqual(sizes[10], { w: 1, h: 1 });
    const l0 = J.filter(s => s[0].level === 0); assert.equal(l0.length, 4);
    for (const s of J) { const px = s.reduce((a, j) => a + sizes[j.level].w * (j.y1 - j.y0), 0); assert.ok(px <= 262144, 'one slice <= 256 rows of 1024'); if (s[0].level > 0) assert.ok(px <= 65536, 'mip slice <= 65536 px'); }
    for (let l = 0; l < 11; l++) { const rows = new Array(sizes[l].h).fill(0); for (const s of J) for (const j of s) if (j.level === l) for (let y = j.y0; y < j.y1; y++) rows[y]++; assert.ok(rows.every(v => v === 1), 'level ' + l); }
    const order = J.flat().map(j => j.level); assert.deepEqual(order, [...order].sort((a, b) => a - b), 'a level only after the one above it');
    assert.equal(J.length, 4 + 4 + 1 + 1, '10 slices');
    assert.equal(R.rtJobs(1024, 1024, 1).length, 4, 'no mips: level 0 only');
  });
  await ok('flip: canvas row c -> texture row h-1-c (WebGL flipY without UNPACK_FLIP_Y)', () => {
    const w = 2, h = 4, src = new Uint8ClampedArray(w * 4 * 2); for (let r = 0; r < 2; r++) src.fill(10 + r, r * 8, r * 8 + 8);
    const dst = new Uint8Array(w * h * 4); R.rtFlipInto(src, w, 2, 1, h, dst);
    assert.equal(dst[2 * 8], 10, 'canvas row 1 -> texture row 2'); assert.equal(dst[1 * 8], 11, 'canvas row 2 -> texture row 1'); assert.equal(dst[0], 0); assert.equal(dst[3 * 8], 0);
  });
  await ok('downsample: sRGB-correct 2x2 box (black + white -> 188 not 128), alpha linear, flat stays flat', () => {
    const src = new Uint8Array(2 * 2 * 4); [0, 255, 0, 255].forEach((v, i) => { src.fill(v, i * 4, i * 4 + 3); src[i * 4 + 3] = i < 2 ? 255 : 0; });
    const dst = new Uint8Array(4); R.rtDownsample(src, 2, 2, dst, 1, 0, 1, true); assert.ok(Math.abs(dst[0] - 188) <= 1, String(dst[0])); assert.equal(dst[3], 128);
    R.rtDownsample(src, 2, 2, dst, 1, 0, 1, false); assert.equal(dst[0], 128);
    const flat = new Uint8Array(4 * 4 * 4).fill(77), d2 = new Uint8Array(2 * 2 * 4); R.rtDownsample(flat, 4, 4, d2, 2, 0, 2, true); assert.ok(d2.every(v => Math.abs(v - 77) <= 1));
  });
  await ok('runRoomSlices: a split texture = one strip per slice, never with another upload; beacon u<largest px> j<strips>', async () => {
    let now = 0; const log = [];
    const strips = Array.from({ length: 10 }, (_, i) => ({ px: i < 4 ? 262144 : 65536, run: () => { now += 3; log.push(['strip', i]); } }));
    const ports = { textures: ['a', 'big', 'b', 'c'], upload: t => { now += 1; log.push(['up', t]); }, px: t => t === 'big' ? 1048576 : 4096, split: t => t === 'big' ? strips : null,
      groups: [[{ visible: true }]], draw: () => { log.push(['draw']); }, now: () => now };
    const r = await S.runRoomSlices(ports, async () => { log.push(['step']); now += 16; });
    assert.ok(!log.some(e => e[0] === 'up' && e[1] === 'big'), 'the big one is never uploaded whole');
    let seg = [], segs = []; for (const e of log) { if (e[0] === 'step') { segs.push(seg); seg = []; } else seg.push(e); } segs.push(seg);
    for (const s of segs) { const st = s.filter(e => e[0] === 'strip').length; assert.ok(st <= 1, 'one strip a slice'); if (st) assert.equal(s.length, 1, 'a strip alone in its slice'); }
    assert.equal(r.strips, 10); assert.equal(r.upx, 262144);
    assert.match(S.roomSliceBeacon(r), / u262144 j10 t\d+ d\d+$/);/* roomslice3: + kind maxima (the fake step returns no frame length: no f) */ assert.ok(S.roomSliceBeacon(r).length <= 72);
    assert.equal(S.roomSliceBeacon({ steps: 1, ms: 1, max: 1, textures: 1, programs: 1, compiled: -1 }), 'rs:1 1 1.0 1 1', 'old result shape: old line');
  });
  await ok('pins: three-side strips (allocate only, swap, copyTextureToTexture, no generateMipmap); default path untouched', () => {
    const st = read('lib/rooms/roomTexStrips.ts'), sc = read('lib/arcade/arcadeRoomScene.ts'), po = read('lib/rooms/roomSlicePorts.ts');
    assert.match(st, /dst\.source\.dataReady=false/); assert.match(st, /renderer\.initTexture\(dst\)/); assert.match(st, /copyTextureToTexture\(strip,dst,null,pos,level\)/);
    assert.match(st, /dst\.flipY=false;dst\.premultiplyAlpha=false/); assert.ok(!/generateMipmap\(/.test(st));
    assert.match(st, /willReadFrequently:true/); assert.match(st, /swap\(src\)/, 'a failed strip puts the canvas texture back');
    assert.match(sc, /function printCanvas\(\)\{const c=document\.createElement\('canvas'\);if\(lagOn\('roomslice'\)\)/, 'CPU canvas only with the switch');
    assert.match(sc, /canvasTexStrips\(renderer,t,/); assert.match(sc, /if\(slices\)\{try\{(const r=await runRoomSlices|const ports=Object\.assign\(roomSlicePorts\()//* phone-prep: the ports are shared with the &rs_fine=1 path */, 'strips only inside the roomslice path');
    assert.match(po, /if\(split\)ports\.split=/);
  });
  await ok('canvasTexStrips (three, fake GL): allocate without upload, swap at the first strip, every level filled by strips (flipped level 0, sRGB mips), same sampling', async () => {
    const T = require('three'); const code = ts.transpileModule(read('lib/rooms/roomTexStrips.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
    const mod = { exports: {} }; new Function('exports', 'require', 'module', code)(mod.exports, n => n === 'three' ? T : n === './roomTex' ? R : require(n), mod);
    const W = 512, H = 512, px = (x, y) => [x & 255, y & 255, (x + y) & 255, y < 256 ? 255 : 0];
    const canvas = { width: W, height: H, getContext: (k, o) => ({ getImageData: (x0, y0, w, h) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set(px(x0 + x, y0 + y), (y * w + x) * 4); return { data: d }; } }) };
    const src = new T.CanvasTexture(canvas); src.colorSpace = T.SRGBColorSpace; src.anisotropy = 4;
    const calls = [], copies = []; const renderer = { initTexture: t => calls.push(['init', t.source.dataReady]), copyTextureToTexture: (s, d, region, pos, level) => copies.push({ level, y: pos.y, w: s.image.width, h: s.image.height, d }) };
    let swapped = null; const strips = mod.exports.canvasTexStrips(renderer, src, d => { swapped = d; });
    assert.ok(strips && strips.length >= 3); assert.equal(swapped, null, 'nothing before the first strip');
    for (const s of strips) s.run();
    assert.deepEqual(calls, [['init', false]], 'allocated once, no data upload'); assert.ok(swapped && swapped.isDataTexture && swapped !== src);
    const d = swapped; assert.equal(d.mipmaps.length, 10); assert.equal(d.flipY, false); assert.equal(d.generateMipmaps, false); assert.equal(d.colorSpace, T.SRGBColorSpace); assert.equal(d.anisotropy, 4);
    assert.equal(d.minFilter, src.minFilter); assert.equal(d.magFilter, src.magFilter); assert.equal(d.wrapS, src.wrapS); assert.equal(d.source.dataReady, true, 'ready at the end (context restore)');
    for (let l = 0; l < 10; l++) { const rows = copies.filter(c => c.level === l).reduce((a, c) => a + c.h, 0); assert.equal(rows, d.mipmaps[l].height, 'level ' + l + ' rows'); }
    assert.ok(copies.every(c => c.d === d)); assert.ok(Math.max(...copies.map(c => c.w * c.h)) <= 262144);
    const L0 = d.mipmaps[0].data, at = (x, ty) => Array.from(L0.subarray((ty * W + x) * 4, (ty * W + x) * 4 + 4));
    assert.deepEqual(at(3, H - 1), px(3, 0), 'texture top row = canvas row 0'); assert.deepEqual(at(7, 0), px(7, H - 1));
    assert.equal(d.mipmaps[9].data[3], 128, '1x1 alpha = half the atlas opaque'); assert.equal(canvas.width, 0, 'canvas freed after the last strip');
    const small = new T.CanvasTexture({ width: 256, height: 256, getContext: () => ({}) }); assert.equal(mod.exports.canvasTexStrips(renderer, small, () => {}), null, 'small canvases as before');
    const bad = new T.CanvasTexture({ width: 512, height: 512, getContext: () => ({ getImageData: () => { throw new Error('x'); } }) }); let cur = null;
    const bs = mod.exports.canvasTexStrips(renderer, bad, t => { cur = t; }); bs.forEach(s => s.run()); assert.equal(cur, bad, 'a failed strip swaps the canvas texture back');
  });
  await ok('flight gate: a slice waits while busy() (flying), capped; a door tap (urgent) or a throwing busy never waits; Town sets it only with the switch', async () => {
    global.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 5);
    let flying = true, urgent = false, after = 0; setTimeout(() => { flying = false; }, 300);
    const st = S.roomSliceStep(() => urgent, async () => { after++; }, () => flying);
    let t0 = performance.now(); await st(); const waited = performance.now() - t0; assert.ok(waited >= 280, 'waited for the landing: ' + waited); assert.equal(after, 1);
    flying = true; urgent = true; t0 = performance.now(); await st(); assert.ok(performance.now() - t0 < 200, 'urgent: no wait');
    urgent = false; t0 = performance.now(); await S.roomSliceStep(() => false, async () => {}, () => { throw new Error('x'); })(); assert.ok(performance.now() - t0 < 200, 'a throwing busy: no wait');
    t0 = performance.now(); await S.roomSliceStep(() => false, async () => {})(); assert.ok(performance.now() - t0 < 200, 'no busy port: as before');
    assert.equal(S.RS_BUSY_WAIT_MS, 8000);
    const town = read('components/Town.tsx'), mod = read('lib/rooms/arcadeRoomModule.ts');
    assert.match(town, /if\(conductor\.on\|\|lagOn\('roomslice'\)\)roomSliceBusySet\(\(\)=>rideRef\.current==='jetpack'\);/);
    assert.match(mod, /roomSliceStep\(\(\)=>!!slice\.urgent,\(\)=>slice\.step\(true\),roomSliceBusy/);
    delete global.requestAnimationFrame;
  });
  console.log(`roomtex: ${N} ok`);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
