'use strict';
// firstvisit3 (Dec 7 2026, .claude/worktrees/_recovery-nov20/FIRSTVISIT3-DEC7.md): lib/graphics/firstVisit3.ts (DARK &lag_fv3=1) parts,
// the depth classes (dep), the shadow-identity reasoning pinned against three's own shaders, and the wiring pins (default = no fv3 path
// runs: every caller is behind fv3On). Run: node tests/firstvisit3.cjs
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript'), assert = require('node:assert');
const base = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(base, f), 'utf8');
const T = require('three');
let N = 0; const ok = (name, fn) => { fn(); N++; console.log('ok   ' + name); };
function load(xs) {
  const code = ts.transpileModule(read('lib/graphics/firstVisit3.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const lag = { lagOn: (n, q) => { const p = new URLSearchParams(q || ''); return p.get('lag') !== '0' && (p.get('lag_' + n) === '1' || !!xs && p.get('lag_' + n) === null); },
    lagLevel: (n, q) => { const v = new URLSearchParams(q || '').get('lag_' + n); return v !== null ? v : xs ? 'pre2' : null; } };
  const req = m => (m === '../lagSwitches' ? lag : require(m));
  const mod = { exports: {} }; new Function('exports', 'require', 'module', code)(mod.exports, req, mod); return mod.exports;
}
const F = load();
ok('switch: every part off by default / lag=0 / lag_fv3=0; all on with lag_fv3=1; fv3_off turns single parts off', () => {
  for (const p of F.FV3_PARTS) {
    assert.equal(F.fv3On(p, ''), false); assert.equal(F.fv3On(p, '?lag_fv3=0'), false); assert.equal(F.fv3On(p, '?lag_fv3=1&lag=0'), false);
    assert.equal(F.fv3On(p, '?lag_fv3=1'), true); assert.equal(F.fv3On(p, '?lag_fv3=1&fv3_off=' + p), false); assert.equal(F.fv3On(p, '?fv3_off=' + p), false);
  }
  assert.deepEqual([...F.FV3_PARTS], ['dep', 'early', 'room', 'pre2']);
  assert.equal(F.fv3On('dep', '?lag_fv3=1&fv3_off=room,pre2'), true); assert.equal(F.fv3On('room', '?lag_fv3=1&fv3_off=room,pre2'), false);
  assert.match(read('lib/lagSwitches.ts'), /'fv3',\/\* fv2 Dec 6/, 'fv3 in LAG_DEFAULT_OFF');
});
ok('fv3-pre2 (Dec 8 2026): XS class default = pre2 alone (= lag_fv3=1&fv3_off=dep,early,room); lag_fv3=0 / lag=0 restore; lag_fv3=1 = all parts', () => {
  const X = load(true), O = load(false);
  for (const p of F.FV3_PARTS) {
    assert.equal(X.fv3On(p, ''), p === 'pre2', p + ' XS default'); assert.equal(X.fv3On(p, ''), X.fv3On(p, '?lag_fv3=1&fv3_off=dep,early,room'), p + ' equivalent');
    assert.equal(X.fv3On(p, '?lag_fv3=0'), false); assert.equal(X.fv3On(p, '?lag=0'), false); assert.equal(X.fv3On(p, '?lag_fv3=1'), true, p + ' explicit =1: every part');
    assert.equal(O.fv3On(p, ''), false, p + ' other classes dark'); assert.equal(O.fv3On(p, '?lag_fv3=1'), true);
  }
  assert.equal(X.fv3On('pre2', '?fv3_off=pre2'), false, 'fv3_off still applies');
  const L = read('lib/lagSwitches.ts'); assert.match(L, /\*\/fv3:'pre2',/, 'LAG_DEFAULT_ON_CLASS_XS fv3:pre2 (welcome-on: welcomeprep follows it)');
  assert.match(read('lib/town/islandWarm.ts'), /fv3:pre2 /, 'beacon fv3:pre2 <n>');
});
const box = new T.BoxGeometry();
ok('dep: the class of a caster (three draws it with its shared depth material) or null (three\'s own path)', () => {
  const m = () => new T.MeshStandardMaterial();
  const p = new T.Mesh(box, m()); p.castShadow = true; assert.equal(F.fv3ClassOf(p), 'p');
  const two = new T.Mesh(box, [m(), new T.MeshStandardMaterial({ side: T.DoubleSide, map: new T.Texture() })]); two.castShadow = true; assert.equal(F.fv3ClassOf(two), 'p', 'side / map alone do not matter');
  const i = new T.InstancedMesh(box, m(), 2); i.castShadow = true; assert.equal(F.fv3ClassOf(i), 'i');
  i.setColorAt(0, new T.Color()); assert.equal(F.fv3ClassOf(i), 'ic');
  const a = new T.Mesh(box, new T.MeshStandardMaterial({ alphaTest: .5, map: new T.Texture() })); a.castShadow = true; assert.equal(F.fv3ClassOf(a), null, 'alpha test: three clones');
  const am = new T.Mesh(box, new T.MeshStandardMaterial({ alphaMap: new T.Texture() })); am.castShadow = true; assert.equal(F.fv3ClassOf(am), null);
  const d = new T.Mesh(box, new T.MeshStandardMaterial({ displacementMap: new T.Texture() })); d.castShadow = true; assert.equal(F.fv3ClassOf(d), null);
  const cl = new T.Mesh(box, new T.MeshStandardMaterial({ clippingPlanes: [new T.Plane()] })); cl.castShadow = true; assert.equal(F.fv3ClassOf(cl), null);
  const mg = new T.BoxGeometry(); mg.morphAttributes.position = [mg.getAttribute('position').clone()]; const mo = new T.Mesh(mg, m()); mo.castShadow = true; assert.equal(F.fv3ClassOf(mo), null, 'morph');
  const sk = new T.SkinnedMesh(box, m()); sk.castShadow = true; assert.equal(F.fv3ClassOf(sk), null, 'skinned');
  const cu = new T.Mesh(box, m()); cu.castShadow = true; cu.customDepthMaterial = new T.MeshDepthMaterial(); assert.equal(F.fv3ClassOf(cu), null, 'a real custom depth material stays');
  const no = new T.Mesh(box, m()); assert.equal(F.fv3ClassOf(no), null, 'no shadow');
});
ok('dep: classify assigns / re-assigns / removes; realCustomDepth ignores the classes', () => {
  const root = new T.Group(), C = F.fv3DepthClasses();
  const p = new T.Mesh(box, new T.MeshStandardMaterial()); p.castShadow = true;
  const i = new T.InstancedMesh(box, new T.MeshStandardMaterial(), 2); i.castShadow = true;
  const cu = new T.Mesh(box, new T.MeshStandardMaterial()); cu.castShadow = true; const real = new T.MeshDepthMaterial(); cu.customDepthMaterial = real;
  const a = new T.Mesh(box, new T.MeshStandardMaterial({ alphaTest: .5, map: new T.Texture() })); a.castShadow = true;
  root.add(p, i, cu, a);
  const s = F.fv3ClassifyCasters(root);
  assert.equal(p.customDepthMaterial, C.p); assert.equal(i.customDepthMaterial, C.i); assert.equal(cu.customDepthMaterial, real); assert.equal(a.customDepthMaterial, undefined);
  assert.equal(s.p, 1); assert.equal(s.i, 1); assert.equal(s.custom, 1); assert.equal(s.changed, 2);
  assert.match(F.depBeacon(s), /^fv3:dep 1\/1\/0 k1 m0 a1 c1$/);
  i.setColorAt(0, new T.Color()); p.material.alphaTest = .3; p.material.map = new T.Texture();
  F.fv3ClassifyCasters(root); assert.equal(i.customDepthMaterial, C.ic); assert.equal(p.customDepthMaterial, undefined, 'became alpha-tested: back to three\'s clone');
  assert.equal(F.fv3IsClass(C.p), true); assert.equal(F.fv3IsClass(real), false); assert.equal(F.fv3IsClass(null), false);
  assert.equal(F.realCustomDepth(i), undefined); assert.equal(F.realCustomDepth(cu), real);
  for (const k of ['p', 'i', 'ic']) { assert.equal(C[k].userData.fv3DepthClass, true); assert.equal(C[k].depthPacking, T.RGBADepthPacking); assert.equal(C[k].isMeshDepthMaterial, true); }
});
ok('shadow identity (three r169 sources): a depth draw without alpha test writes packDepthToRGBA(depth) whatever its side / map', () => {
  const frag = T.ShaderLib.depth.fragmentShader, vert = T.ShaderLib.depth.vertexShader;
  assert.match(T.ShaderChunk.alphatest_fragment, /#ifdef USE_ALPHATEST/); assert.match(T.ShaderChunk.alphahash_fragment, /#ifdef USE_ALPHAHASH/);
  assert.match(frag, /#elif DEPTH_PACKING == 3201\s*\n\s*gl_FragColor = packDepthToRGBA\( fragCoordZ \);/);
  assert.ok(!/diffuseColor[^;]*gl_FragColor|gl_FragColor[^;]*diffuseColor/.test(frag), 'the colour never reaches the RGBA-packed output');
  assert.ok(!/FLIP_SIDED|DOUBLE_SIDED/.test(frag + vert), 'side defines are not read by the depth shaders (culling is GL state)');
  // three still copies side / map / alpha state onto a CUSTOM depth material per caster and only re-picks its program on object flags
  const sm = read('node_modules/three/src/renderers/webgl/WebGLShadowMap.js');
  assert.match(sm, /if \( customMaterial !== undefined \) \{\s*result = customMaterial;\s*\} else \{[\s\S]*?\n\t\t\}\n\n\t\tresult\.visible = material\.visible;/);
  assert.match(sm, /result\.side = \( material\.shadowSide !== null \) \? material\.shadowSide : shadowSide\[ material\.side \];/);
  assert.equal(JSON.parse(read('node_modules/three/package.json')).version, '0.169.0', 'dep reasoning checked against r169 only');
});
ok('wiring pins: default paths untouched (every fv3 call is gated); the prime / hold code unchanged', () => {
  const town = read('components/Town.tsx'), iw = read('lib/town/islandWarm.ts');
  assert.match(town, /if\(firstFrame&&!fv3DepDone&&!disposed\)\{fv3DepDone=true;if\(fv3On\('dep'\)\)fv3DepStart\(\);\}/);
  assert.doesNotMatch(town, /fv3RoomPending/, 'room: never behind the card (fv3-pre2 option A)');
  assert.match(town, /function fv3RoomStart\(\)\{if\(!fv3On\('room'\)\|\|fv3RoomRun\)return;[^\n]*\},FV3_ROOM_AFTER_MS\);\}/);
  assert.match(town, /bootMark\('town:frame0-end'\);[^\n]*?beacon\(flSummary\(\)\);\/\* fastload-2: which fast-path parts ran \(lib\/fastload\.ts\) \*\/(if\(welcomePaced\(\)(\|\|welcomeLight\(\))?\)\{[^\n]*?\/\* welcome2 \(DARK lag_welcomeprep=3\)[^*]*\*\/)?fv3RoomStart\(\);/ /* rc-29: welcome2's frame-0 hook may sit between */, 'room: started at frame 0, runs after it');
  const rw = read('lib/rooms/fv3RoomWarm.ts'); assert.match(rw, /const calm=roomSliceStep\(\(\)=>false,async\(\)=>\{\},roomSliceBusy\);/); assert.match(rw, /urgent:false,/); assert.match(rw, /await calm\(\);/);
  assert.match(read('lib/rooms/arcadeRoomModule.ts'), /prepareGpu\(conductor\.on\|\|lagOn\('roomslice'\)\|\|fv3On\('room'\)/, 'room: the roomslice (readiness-gated) path');
  assert.equal(F.FV3_ROOM_CAP_MS, 20000); assert.equal(F.FV3_ROOM_AFTER_MS, 2500);
  assert.match(town, /\(l2Primed>0\|\|lwH\.hold\(scene,camera\)\)\)\{frame=requestAnimationFrame\(animate\);if\(l2Primed===0&&!fv2ShDone/, 'the prime still runs only while the hold waits, untouched');
  const prime = town.slice(town.indexOf('function l2PrimeRun('), town.indexOf('let fv2ShDone'));
  assert.ok(prime.length > 100 && !/fv3/.test(prime), 'no fv3 code inside the prime');
  assert.match(iw, /if\(fv3On\('pre2'\)\)try\{const d=fv3DiveRecipe\(\);lw\.add\(d,false\);/);
  assert.match(iw, /if\(fv3On\('early'\)\)\{const fr=renderer!,fl=standInLights\(quality\.shadowSize\);void import\('@\/lib\/graphics\/fv3Early'\)\.then\(m=>m\.fv3EarlyStart\(fr,fl,bootMark\)\)/);assert.doesNotMatch(iw, /import \{fv3EarlyStart\}/, 'fv3Early stays out of the title bundle (rc-27)');
  for (const f of ['lib/graphics/staticShadowBatches.ts', 'lib/graphics/scrollingShadowCache.ts', 'lib/graphics/npcShadowBatch.ts']) assert.match(read(f), /customDepthMaterial&&!\w+\.customDepthMaterial\.userData\.fv3DepthClass/, f);
  assert.match(read('lib/graphics/loadWarm.ts'), /if\(!W\|\|o\.isBatchedMesh\)return null;if\(fv3Dep&&fv3ClassOf\(o as never\)\)return null;/, 'loadWarm skips class twins only with dep');
  assert.match(read('lib/graphics/loadWarm.ts'), /const fv3Dep=fv3On\('dep'\);/);
  assert.match(read('lib/graphics/fv3Early.ts'), /sm\.autoUpdate=false;sm\.needsUpdate=false;/, 'early never renders a title shadow map');
});
console.log('firstvisit3: ' + N + ' ok');
