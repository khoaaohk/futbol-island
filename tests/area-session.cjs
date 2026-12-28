// The island can be closed while arrival, travel or a late stadium import is pending.
// Exercise two sessions of the same module with the same pack IDs, including an obsolete fetch.
'use strict';
const assert = require('node:assert/strict');
const { load } = require('../scripts/dev/area-sim.cjs');
const requests = [], pills = new Set(), tasks = [], frames = new Map();
let id = 0, now = 0, commits = 0, disposed = 0, uploads = 0;
const noop = () => {};
const document = {
  addEventListener: noop, removeEventListener: noop, body: { appendChild(el) { pills.add(el); } },
  createElement() { return { dataset: {}, style: {}, setAttribute: noop, remove() { pills.delete(this); } }; },
};
const A = load('lib/town/areaPacks.ts');
const R = load('lib/town/areaResidency.ts', {
  './islandPacks': {
    setAreaView: noop, wholeManifest: m => m,
    fetchAreaPack(m, key, opts) { return new Promise(resolve => {
      requests.push({ ...opts, finish: () => resolve({ id: key, bytes: 32, chunks: [{ key }] }) });
    }); },
  },
  './areaPacks': A, '../loadBeacon': { beacon: noop }, './townBake': { townShoreReady: noop },
  '../videoPlayback': { isVideoPlaying: () => false, subscribeVideoPlayback: () => noop },
  '../fastload': { flOn: () => false }, '../graphics/paceBudget': load('lib/graphics/paceBudget.ts'),
}, {
  performance: { now: () => now }, document, window: {}, addEventListener: noop, removeEventListener: noop,
  setInterval: () => 1, clearInterval: noop, setTimeout: fn => tasks.push(fn),
  requestAnimationFrame: fn => { frames.set(++id, fn); return id; }, cancelAnimationFrame: key => frames.delete(key),
});
const pack = { id: 'same', chunks: ['same'], bytes: 32, arr: 128, area: 't0_0', tb: [0, 0, 60, 60] };
const manifest = { spawn: { x: 5, z: 5 }, arrival: { 'map-cay': { packs: ['same'] } }, packs: [pack] };
const api = { spheres: new Map([['same', [5, 0, 5, 2]]]), filled: () => false,
  fill() { uploads++; return 128; }, flush: noop, release() { assert.fail('retired slots must not be released twice'); } };
const drain = async () => { await Promise.resolve(); for (const f of tasks.splice(0)) f(); };
async function run() {
  const first = R.beginAreaResidency(manifest, [], api);
  R.areaFrame(503, 180, 3, true);
  R.startAreaPhase2();
  assert(R.areaHoldTravel('cay', () => { commits++; }));
  R.planTick();
  assert.equal(pills.size, 1);
  assert.equal(R.areaStats().pending, 1);
  R.stopAreaResidency();
  assert.equal(R.areaStats().pending, 0, 'a later camera must not wait for a cancelled fetch');
  assert.equal(R.areaStats().packs, 0);
  assert.equal(pills.size, 0);
  assert(requests[0].signal.aborted);

  const second = R.beginAreaResidency(manifest, [], api);
  first.start();
  first.install(() => assert.fail('late stadium import'));
  assert.equal(R.areaPhase(), 'phase1');
  let seen;
  second.install(() => {
    R.areaPolicy({ plan(state, t, x, z) {
      seen = [x, z, state.py, state.vx, state.vz, state.train];
      return { after: noop };
    }, fill: noop });
    return () => { disposed++; R.areaPolicy(null); };
  });
  second.start();
  assert.deepEqual(seen, [5, 5, 0, 0, 0, false], 'fresh spawn, no old train motion');
  assert.equal(requests.length, 2);
  requests[0].onBytes(32);
  requests[0].finish();
  await drain();
  assert.equal(R.areaStats().pending, 1);
  assert.equal(R.areaStats().queue, 0);
  requests[1].finish();
  await drain();
  assert.equal(R.areaStats().queue, 1);
  R.uploadSlice(1024);
  R.stopAreaResidency();
  R.stopAreaResidency();
  assert.equal(frames.size, 0);
  assert.equal(disposed, 1);
  assert.equal(uploads, 1);
  assert.equal(commits, 0);

  // A delayed refill from the previous upload must not start this island.
  const third = R.beginAreaResidency(manifest, ['same'], api);
  now += 9000;
  await drain();
  assert.equal(R.areaPhase(), 'phase1');
  third.start();
  assert.equal(R.areaPhase(), 'resident');
  R.stopAreaResidency();
  assert.equal(R.areaStats().resident, 0);
  console.log('area-session: stopped requests, travel UI, callbacks, policy and train state stay with their own island');
}
run().catch(e => { console.error(e); process.exitCode = 1; });
