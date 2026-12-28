#!/usr/bin/env node
'use strict';
// One production build, local loopback only. See docs/testing-devices.md.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const root = path.resolve(__dirname, '../../..');
const host = '127.0.0.1';
const projects = {
  chrome: ['desktop-chromium', 'pixel-7'],
  webkit: ['iphone-se', 'iphone-15', 'ipad-gen7', 'ipad-pro-11'],
};
const specs = ['tests/e2e/island.spec.ts', 'tests/e2e/travel-map.spec.ts'];
const devices = engine => [require.resolve('@playwright/test/cli'), 'test', ...specs,
  '--workers=1', ...projects[engine].map(p => '--project=' + p)];

// Intentional skips include desktop rotation and WebKit's lack of native touch drag.
// Require real passing results for the common interactions and Pixel's touch-only check.
function verifyDevices(report, engine) {
  if (report.errors.length || report.stats.unexpected || report.stats.flaky) throw Error('Unstable ' + engine + ' tests');
  const specs = report.suites.flatMap(suite => suite.specs);
  for (const project of projects[engine]) {
    const required = ['boots to the island', 'HUD controls', 'long press on the 3D view', 'map key:', 'turn the map both ways'];
    if (project !== 'desktop-chromium') required.push('portrait → landscape');
    required.push(project === 'pixel-7' ? 'phones: a finger drag' : 'travel map keeps its position');
    for (const title of required) {
      const check = specs.filter(s => s.title.startsWith(title)).flatMap(s => s.tests).find(t => t.projectName === project);
      if (check?.status !== 'expected' || check.results.at(-1)?.status !== 'passed') {
        throw Error(project + ' did not pass ' + title);
      }
    }
  }
}
function verifyAlignment(report) {
  if (!report.checked || report.fails.length) throw Error('No controls measured or alignment errors found');
  for (const vp of ['phone', 'desktop']) {
    for (const state of ['travel-map', 'travel-map-sea', 'travel-map-back', 'sea-map', 'sea-map-turned']) {
      if (!report.covered.some(s => s.startsWith(state + '/' + vp + '(') && /\([1-9]\d*\)$/.test(s))) throw Error('Missing ' + state + ' on ' + vp);
    }
  }
}
function verifyFlight(data, profile, variant = 'normal') {
  const runs = data.filter(row => row.profile === profile && row.variant === variant);
  const label = profile + '/' + variant, run = runs[0], flight = run?.flight;
  // A timed-out waypoint advances the route too. A lap counter alone can describe a stationary player.
  if (runs.length !== 1 || ![flight?.laps, flight?.metres, flight?.passed].every(n => Number.isFinite(n) && n > 0)
      || !Array.isArray(run.rows) || run.rows.length) throw Error('Missing flight or presence failures on ' + label);
  if (run.train?.boarded !== true || run.train.rode !== true) throw Error('Missing completed train ride on ' + label);
  if (run.room?.entered !== true || run.room.left !== true) throw Error('Missing Arcade visit or exit on ' + label);
}

// Use a fresh ephemeral port. Never attach to, restart or clean up an existing server.
async function serve(report) {
  let handle, app;
  const server = http.createServer((req, res) => {
    // Browser consoles often omit the failing resource. Keep paths only, never request data or queries.
    res.once('finish', () => {
      if (res.statusCode >= 400 && report.httpErrors.length < 100) {
        report.httpErrors.push({ step: report.steps.at(-1)?.name || 'startup', status: res.statusCode,
          path: req.url.split('?')[0].slice(0, 180) });
      }
    });
    if (!handle) { res.writeHead(503).end(); return; }
    Promise.resolve(handle(req, res)).catch(err => {
      console.error(err.message);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  });
  const close = async () => {
    server.close();
    server.closeAllConnections();
    await app?.close();
  };
  try {
    server.listen(0, host);
    await once(server, 'listening');
    const port = server.address().port;
    app = require('next')({ dev: false, dir: root, hostname: host, port, httpServer: server });
    await app.prepare();
    handle = app.getRequestHandler();
    const url = 'http://' + host + ':' + port;
    const page = await fetch(url + '/play', { redirect: 'error', signal: AbortSignal.timeout(30000) });
    if (!page.ok || !(await page.text()).includes('/_next/')) throw Error('Missing production game page');
    return { url, close };
  } catch (err) { await close(); throw err; }
}

async function main() {
  const list = process.argv.includes('--list');
  process.chdir(root);
  process.env.NEXT_TELEMETRY_DISABLED = '1';
  process.env.FI_DEVICE_CHROME = '1';
  if (list) {
    for (const engine of Object.keys(projects)) {
      const child = spawn(process.execPath, [...devices(engine), '--list', '--reporter=list'], {
        stdio: 'inherit', env: { ...process.env, FI_URL: 'http://127.0.0.1' },
      });
      if ((await once(child, 'exit'))[0] !== 0) throw Error('Device discovery failed');
    }
    console.log('Discovery only. A live run also checks alignment, desktop and iPhone 13 flights.');
    return;
  }
  process.env.NODE_ENV = 'production';
  const dist = process.env.NEXT_DIST_DIR || '.next';
  const build = fs.readFileSync(path.join(root, dist, 'BUILD_ID'), 'utf8').trim();
  const { config } = JSON.parse(fs.readFileSync(path.join(root, dist, 'required-server-files.json'), 'utf8'));
  if (config.distDir !== dist) throw Error('Selected build was compiled for ' + config.distDir);
  process.env.NEXT_PUBLIC_LOOK_DEFAULT = config.env.NEXT_PUBLIC_LOOK_DEFAULT || '';
  const reports = process.env.FI_PREVIEW_REPORTS || path.join(root, 'test-results');
  fs.mkdirSync(reports, { recursive: true });
  const dir = fs.mkdtempSync(path.join(reports, 'preview-' + new Date().toISOString().replace(/[:.]/g, '-') + '-'));
  const report = { build, dist, steps: [], httpErrors: [], passed: false };
  const save = () => {
    fs.writeFileSync(path.join(dir, 'results.json'), JSON.stringify(report, null, 2));
    const lines = ['Futbol Island browser checks', 'Build ' + build, '',
      report.passed ? 'PASS' : report.error || 'INCOMPLETE',
      ...report.steps.map(s => s.name + '  ' + (s.passed ? 'PASS' : s.error || 'INCOMPLETE')),
      '', 'Device profiles run on this computer. Physical phones and tablets need separate checks.'];
    if (report.httpErrors.length) lines.push('', 'Local HTTP errors', ...new Set(report.httpErrors.map(e =>
      [e.step, e.status, e.path].join('  '))));
    fs.writeFileSync(path.join(dir, 'Summary.txt'), lines.join('\n') + '\n');
  };
  console.log('Test results in ' + dir);
  const { waitSwap } = require('./lib.cjs');
  let running, local;
  const stop = () => { running?.kill('SIGTERM'); process.exit(130); };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  async function step(name, args, verify, env = {}) {
    console.log('Running ' + name);
    const row = { name, passed: false };
    report.steps.push(row);
    save();
    const log = fs.createWriteStream(path.join(dir, name + '.log'));
    try {
      if (!(await waitSwap())) throw Error('Swap remained above 9000 MB for ten minutes');
      running = spawn(process.execPath, args, { stdio: ['ignore','pipe','pipe'], env: { ...process.env, ...env, FI_URL: local.url } });
      for (const stream of [running.stdout, running.stderr]) stream.on('data', b => { log.write(b); process.stdout.write(b); });
      const [code, signal] = await once(running, 'close');
      if (code !== 0) throw Error(name + ' exited with ' + (signal || code));
      verify?.();
      row.passed = true;
    } catch (err) { row.error = err.message; console.error(row.error); }
    finally { running = null; log.end(); save(); }
  }
  try {
    save();
    local = await serve(report);
    console.log('Testing build ' + build + ' at ' + local.url);
    const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const engine of Object.keys(projects)) {
      const json = path.join(dir, engine + '.json');
      await step(engine, [...devices(engine), '--reporter=list,json', '--output=' + path.join(dir, engine)],
        () => verifyDevices(read(json), engine), { PLAYWRIGHT_JSON_OUTPUT_NAME: json });
    }
    const alignment = path.join(dir, 'alignment.json');
    await step('alignment', ['scripts/check-ui-alignment.cjs', '--url=' + local.url,
      '--json=' + alignment, '--shots=' + path.join(dir, 'screens')], () => verifyAlignment(read(alignment)));
    for (const profile of ['desktop', 'iphone']) {
      const json = path.join(dir, profile + '.json');
      await step(profile, ['scripts/dev/release/island-presence.cjs', local.url, '--profiles=' + profile,
        '--variants=normal', '--minutes=3', '--table', '--out=' + path.join(dir, profile), '--json=' + json],
        () => verifyFlight(read(json), profile));
    }
    report.passed = report.steps.every(s => s.passed);
    if (report.passed) console.log('All preview checks passed. Reports in ' + dir);
    else throw Error('Failed checks: ' + report.steps.filter(s => !s.passed).map(s => s.name).join(', '));
  } catch (err) { report.error = err.message; throw err; }
  finally { save(); await local?.close(); }
}

module.exports = { projects, devices, verifyDevices, verifyAlignment, verifyFlight };
if (require.main === module) main().catch(err => { console.error(err.message); process.exitCode = 1; });
