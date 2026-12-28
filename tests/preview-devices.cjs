// Test the local release runner with real Playwright discovery and synthetic outcomes. No browser or server.
'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { projects, devices, verifyDevices, verifyAlignment, verifyFlight } = require('../scripts/dev/release/preview-devices.cjs');
const root = path.resolve(__dirname, '..');
const configCode = ts.transpileModule(fs.readFileSync(path.join(root, 'playwright.config.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
function config(env) {
  const mod = {};
  new Function('exports', 'require', 'process', configCode)(mod, require, { env });
  return mod.default;
}
const url = 'http://127.0.0.1:5678';
const local = config({ FI_DEVICE_CHROME: '1', FI_URL: url });
assert.equal(local.use.baseURL, url);
assert.equal(local.webServer, undefined);
assert(config({}).webServer);
assert(config({}).projects.every(p => !p.use.channel));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fi-device-discovery-'));
try {
  for (const [engine, names] of Object.entries(projects)) {
    const args = devices(engine);
    assert(args.includes('--workers=1'));
    for (const name of names) {
      const { use } = local.projects.find(p => p.name === name);
      assert.equal(use.defaultBrowserType, engine === 'chrome' ? 'chromium' : 'webkit');
      assert.equal(use.channel, engine === 'chrome' ? 'chrome' : undefined);
      if (engine === 'chrome') assert(use.launchOptions.args.includes('--mute-audio'));
    }
    const file = path.join(dir, engine + '.json');
    execFileSync(process.execPath, [...args, '--list', '--reporter=list,json'], { cwd: root,
      env: { ...process.env, FI_DEVICE_CHROME: '1', FI_URL: url, PLAYWRIGHT_JSON_OUTPUT_NAME: file } });
    const report = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.throws(() => verifyDevices(report, engine), /did not pass/);
    const specs = report.suites.flatMap(s => s.specs);
    for (const spec of specs) for (const t of spec.tests) {
      assert(names.includes(t.projectName));
      t.status = 'expected';
      t.results = [{ status: 'passed' }];
    }
    verifyDevices(report, engine);
    const turn = specs.find(s => s.title.startsWith('turn the map both ways'));
    turn.tests[0].status = 'skipped';
    assert.throws(() => verifyDevices(report, engine), /turn the map/);
  }
} finally { fs.rmSync(dir, { recursive: true, force: true }); }

const covered = ['desktop', 'phone'].flatMap(vp =>
  ['travel-map', 'travel-map-sea', 'travel-map-back', 'sea-map', 'sea-map-turned'].map(s => s + '/' + vp + '(3)'));
const align = { covered, fails: [], checked: 30 };
verifyAlignment(align);
assert.throws(() => verifyAlignment({ ...align, fails: ['misaligned'] }), /alignment/);
covered.pop();
assert.throws(() => verifyAlignment(align), /sea-map-turned on phone/);
covered.push('sea-map-turned/phone(0)');
assert.throws(() => verifyAlignment(align), /sea-map-turned on phone/);
const run = { profile: 'iphone', variant: 'normal', flight: { laps: 2, metres: 1200, passed: 8 }, rows: [],
  train: { boarded: true, rode: true }, room: { entered: true, left: true } };
verifyFlight([run], 'iphone');
assert.throws(() => verifyFlight([run], 'desktop'), /flight/);
for (const broken of [{ rows: ['503'] }, { flight: { laps: 0 } }, { train: { boarded: true } }, { room: { entered: true } }]) {
  assert.throws(() => verifyFlight([{ ...run, ...broken }], 'iphone'));
}

const offline = { ...run, variant: 'offline' };
verifyFlight([run, offline], 'iphone', 'offline');
assert.throws(() => verifyFlight([run], 'iphone', 'offline'), /iphone\/offline/);
assert.throws(() => verifyFlight([run, run], 'iphone'), /flight/);
for (const broken of [{ flight: { ...run.flight, passed: 0 } }, { flight: { ...run.flight, metres: 0 } },
  { train: { boarded: false } }, { room: { entered: false } }, { rows: null }]) {
  assert.throws(() => verifyFlight([run, { ...offline, ...broken }], 'iphone', 'offline'), /iphone\/offline/);
}

// Playwright serializes the mute function, so it may not reference any enclosing variables.
class Media { play() { return this.muted && this.volume === 0; } }
class AudioContext {
  get destination() { return 'speaker'; }
  createGain() { return { gain: { value: 1 }, connect(sink) { this.sink = sink; } }; }
}
const window = { AudioContext };
const mute = require('../scripts/dev/release/mute.cjs');
vm.runInNewContext('(' + mute + ')()', { window, HTMLMediaElement: Media });
assert.equal(new Media().play(), true);
const dest = new window.AudioContext().destination;
assert.equal(dest.gain.value, 0);
assert.equal(dest.sink, 'speaker');
console.log('PASS preview profiles, discovery, missing coverage, flight checks and muted media');
