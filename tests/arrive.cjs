#!/usr/bin/env node
'use strict';
// arrive (Dec 5 2026, .claude/worktrees/_recovery-nov20/ARRIVE-DEC5.md): lib/town/arrivePrep.ts (lag_travelsplit / lag_beachpre, DARK) on a fake
// clock + the wiring of lag_stadpre (stadiumSit / stadiumCrowd / stadiumFeed) and of the trips in Town.tsx. Run: node tests/arrive.cjs
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript'), assert = require('node:assert');
const base = path.resolve(__dirname, '..'), req = require('node:module').createRequire(base + '/package.json');
const T = req('three');
const read = f => fs.readFileSync(path.join(base, f), 'utf8');
let N = 0; const ok = (name, fn) => { fn(); N++; console.log('ok   ' + name); };
function load(query) {
  let now = 0; const lines = [], pills = [];
  const L = { lagOn: n => { const p = new URLSearchParams(query); if (p.get('lag') === '0') return false; return p.get('lag_' + n) === '1'; } };
  const code = ts.transpileModule(read('lib/town/arrivePrep.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mod = { exports: {} };
  const rq = m => m === 'three' ? T : m === '../lagSwitches' ? L : m === '../loadBeacon' ? { beacon: s => lines.push(s) } : m === './areaResidency' ? { areaPillHold: on => pills.push(on) } : req(m);
  new Function('exports', 'require', 'module', 'performance', 'window', code)(mod.exports, rq, mod, { now: () => now }, {});
  return { A: mod.exports, lines, pills, adv: ms => { now += ms; }, get now() { return now; } };
}
ok('default (no switch): wrapTravel returns the commit itself; tick does nothing; no pill, no beacon', () => {
  const E = load(''); const c = () => {}; assert.equal(E.A.wrapTravel('stadium', { x: 0, z: 0 }, c), c); assert.equal(E.A.wrapTravel('station-west-beach', { x: 0, z: 0 }, c), c);
  E.A.arriveTick(16); assert.deepEqual(E.pills, []); assert.deepEqual(E.lines, []);
  assert.equal(E.A.travelSplitOn(), false); assert.equal(E.A.stadPreOn(), false); assert.equal(E.A.beachPreOn(), false);
});
ok('beachDest: the beach stations / fields / Coral Cay only', () => {
  const E = load(''); for (const d of ['station-west-beach', 'station-north-beach-west', 'cay', 'futsal', 'beach', 'station-coral-cay']) assert.equal(E.A.beachDest(d), true, d);
  for (const d of ['stadium', 'square', 'summit', 'coaches', 'station-south', '7v7', 'lights']) assert.equal(E.A.beachDest(d), false, d);
});
ok('travelsplit: pill held from the map choice; the commit runs only after the jobs (sliced), then 3 frame lengths, pill off, tv: line', () => {
  const E = load('?lag_travelsplit=1'); let committed = 0, steps = 0; const job = { step: () => ++steps >= 4 };
  const w = E.A.wrapTravel('square', null, () => { committed++; }, [job]); assert.deepEqual(E.pills, [true]);
  w(); // the pack hold's commit (or at once)
  for (let f = 0; f < 3; f++) { E.adv(16); E.A.arriveTick(E.now); } assert.equal(committed, 0, 'not before the jobs are done');
  E.adv(16); E.A.arriveTick(E.now); assert.equal(committed, 1); assert.equal(E.A.arriveBusy(), false);
  for (const ms of [120, 40, 17]) { E.adv(ms); E.A.arriveTick(E.now); }
  assert.equal(E.pills[E.pills.length - 1], false); assert.match(E.lines[0], /^tv:square h0 p\d+ k4 m\d+ w0 f120,40,17$/);
});
ok('travelsplit: capped at PREP_CAP_MS (x), a job that never finishes cannot hold the trip', () => {
  const E = load('?lag_travelsplit=1'); let committed = 0; const w = E.A.wrapTravel('summit', null, () => { committed++; }, [{ step: () => false }]); w();
  for (let i = 0; i < 200 && !committed; i++) { E.adv(16); E.A.arriveTick(E.now); } assert.equal(committed, 1); assert.ok(E.now >= E.A.PREP_CAP_MS);
  for (let i = 0; i < 3; i++) { E.adv(16); E.A.arriveTick(E.now); } assert.match(E.lines[0], / x$/);
});
ok('travelsplit + stadium: waits for the stadpre crowd (arriveStadiumReady)', () => {
  const E = load('?lag_travelsplit=1'); let ready = false, committed = 0; E.A.arriveStadiumReady(() => ready); const w = E.A.wrapTravel('stadium', null, () => { committed++; }); w();
  for (let i = 0; i < 5; i++) { E.adv(16); E.A.arriveTick(E.now); } assert.equal(committed, 0); ready = true; E.adv(16); E.A.arriveTick(E.now); assert.equal(committed, 1);
});
ok('beachpre alone: only beach destinations; pill only while preparing; bp: line', () => {
  const E = load('?lag_beachpre=1'); const c = () => {}; assert.equal(E.A.wrapTravel('stadium', { x: 0, z: 0 }, c), c);
  let committed = 0; const w = E.A.wrapTravel('station-west-beach', { x: 0, z: 0 }, () => { committed++; }); w(); E.adv(16); E.A.arriveTick(E.now);
  assert.equal(committed, 1); assert.deepEqual(E.pills, [true, true, false]); for (let i = 0; i < 3; i++) { E.adv(20); E.A.arriveTick(E.now); } assert.match(E.lines[0], /^bp:station-west-beach /);
});
ok('createDestWarm: compiles only renderables near the destination whose material has no program; uploads their textures; sliced', () => {
  const E = load('?lag_travelsplit=1'); const scene = new T.Scene(), cam = new T.PerspectiveCamera(); const tex = new T.Texture();
  const near = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial({ map: tex })); near.position.set(10, 0, 0);
  const far = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()); far.position.set(900, 0, 0);
  const done = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()); done.position.set(5, 0, 0);
  scene.add(near, far, done); const compiled = [], inited = [];
  const props = new Map([[done.material, { currentProgram: {} }]]);
  const r = { properties: { get: m => props.get(m) || {} }, compile: o => compiled.push(o), initTexture: t => inited.push(t) };
  const w = E.A.createDestWarm(r, scene, cam, 0, 0); let k = 0; while (!w.step(6) && k < 50) k++;
  assert.deepEqual(compiled, [near]); assert.deepEqual(inited, [tex]); assert.equal(w.items, 1);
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
  const b = read('lib/loadBeacon.ts'); assert.match(b, /\|cw\|tv\|sp\|bp(\|dl)?\):/); assert.match(b, /\|ess\|tv\|sp\|bp(\|dl)?\):\|\^nb:block \//);
});
console.log('arrive: ok (' + N + ')');
