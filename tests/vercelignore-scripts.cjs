// Pre-push rule (Dec 5 2026, rc-lag19; push 14's first Vercel build failed with "Cannot find module scripts/chunk-wave-plugin.mjs"):
// every file under scripts/ that the Vercel build needs must be uploaded, i.e. NOT ignored by .vercelignore (`scripts/*` is ignored
// except an allow-list). "Needed" = next.config.mjs's local imports and the files package.json's `prebuild` runs, plus everything those
// files load in turn (require / import / path.join(__dirname, '<file>') / a quoted 'scripts/<file>' path), recursively.
// OPTIONAL: a prebuild step written `test ! -f X || node X` that is ignored on purpose (named below with its reason) is allowed.
// Usage: node tests/vercelignore-scripts.cjs   (exit 1 + the list of ignored needed files)
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const OPTIONAL = { // ignored on purpose: the build skips the step when the file is absent
  'scripts/content-dates.cjs': '0782f2802: prebuild skips it when scripts/ is not uploaded; the committed lib/site/contentDates.json is used',
};

// ---- a small .gitignore-style matcher (the rules .vercelignore follows): last matching line wins, `!` re-includes, a pattern with a
// slash (not trailing) is anchored at the root, otherwise it matches any path segment; `*` does not cross `/`; an ignored directory
// ignores everything under it (a child cannot be re-included).
function rules(src) {
  return src.split('\n').map(l => l.replace(/\s+$/, '')).filter(l => l && !l.startsWith('#')).map(l => {
    let neg = false; if (l.startsWith('!')) { neg = true; l = l.slice(1); }
    let dirOnly = false; if (l.endsWith('/')) { dirOnly = true; l = l.slice(0, -1); }
    const anchored = l.includes('/'); if (l.startsWith('/')) l = l.slice(1);
    const re = l.split('**').map(part => part.split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*');
    return { neg, dirOnly, re: new RegExp(anchored ? '^' + re + '$' : '(^|/)' + re + '$'), src: (neg ? '!' : '') + l };
  });
}
function ignoredOne(R, rel, isDir) { let ig = false, by = null; for (const r of R) { if (r.dirOnly && !isDir) continue; if (r.re.test(rel)) { ig = !r.neg; by = r.src; } } return { ig, by }; }
function ignored(R, rel) { // any ignored ancestor directory wins
  const parts = rel.split('/');
  for (let i = 1; i < parts.length; i++) { const d = ignoredOne(R, parts.slice(0, i).join('/'), true); if (d.ig) return { ig: true, by: d.by + ' (directory ' + parts.slice(0, i).join('/') + ')' }; }
  return ignoredOne(R, rel, false);
}

// ---- what the build needs
const isLocalFile = f => { try { return fs.statSync(f).isFile(); } catch { return false; } };
function resolveFrom(dir, spec) {
  for (const base of [path.resolve(dir, spec), path.resolve(root, spec)]) for (const ext of ['', '.cjs', '.mjs', '.js', '.json']) if (isLocalFile(base + ext)) return base + ext;
  return null;
}
function deps(file) {
  const src = fs.readFileSync(file, 'utf8'), dir = path.dirname(file), out = new Set();
  const specs = [
    ...[...src.matchAll(/require\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)].map(m => m[1]),
    ...[...src.matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)].map(m => m[1]),
    ...[...src.matchAll(/path\.(?:join|resolve)\(\s*__dirname\s*,\s*['"]([^'"]+)['"]\s*\)/g)].map(m => m[1]),
    ...[...src.matchAll(/['"]((?:\.\/)?scripts\/[\w./-]+\.(?:cjs|mjs|js|json))['"]/g)].map(m => m[1]),
  ];
  for (const s of specs) { const f = resolveFrom(dir, s); if (f && f.startsWith(root + path.sep)) out.add(f); }
  return out;
}
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const prebuild = (pkg.scripts && pkg.scripts.prebuild) || '';
const seeds = new Set([path.join(root, 'next.config.mjs')]);
for (const m of prebuild.matchAll(/\bnode\s+((?:\.\/)?scripts\/[\w./-]+)/g)) { const f = resolveFrom(root, m[1]); assert.ok(f, 'prebuild runs a missing file: ' + m[1]); seeds.add(f); }
const need = new Set(), todo = [...seeds];
while (todo.length) { const f = todo.pop(); if (need.has(f)) continue; need.add(f); if (/\.(cjs|mjs|js)$/.test(f)) for (const d of deps(f)) if (!need.has(d)) todo.push(d); }
const scriptsNeeded = [...need].map(f => path.relative(root, f).split(path.sep).join('/')).filter(r => r.startsWith('scripts/')).sort();

const R = rules(fs.readFileSync(path.join(root, '.vercelignore'), 'utf8'));
// self-test of the matcher on the known lines
assert.equal(ignored(R, 'scripts/some-dev-tool.cjs').ig, true, 'matcher: scripts/* is ignored');
assert.equal(ignored(R, 'scripts/bake-island-build.cjs').ig, false, 'matcher: an allow-listed script is uploaded');
assert.equal(ignored(R, 'lib/town/areaResidency.ts').ig, false, 'matcher: lib/ is uploaded');
assert.equal(ignored(R, 'tests/area-ride.cjs').ig, true, 'matcher: tests/ is ignored');
assert.ok(scriptsNeeded.includes('scripts/chunk-wave-plugin.mjs'), 'next.config.mjs imports scripts/chunk-wave-plugin.mjs (the Dec 5 failure) and the scan finds it');
assert.ok(scriptsNeeded.includes('scripts/bake-island-build.cjs') && scriptsNeeded.includes('scripts/bake-island.cjs'), 'the prebuild bake and what it runs are found');

const bad = [];
for (const r of scriptsNeeded) { const g = ignored(R, r); if (g.ig && !OPTIONAL[r]) bad.push(`${r} (ignored by ${g.by})`); }
for (const [r, why] of Object.entries(OPTIONAL)) if (scriptsNeeded.includes(r)) assert.ok(new RegExp('test ! -f ' + r.replace(/[.]/g, '\\.') + ' \\|\\|').test(prebuild), `${r} is optional only while prebuild guards it with "test ! -f ... ||" (${why})`);
assert.deepEqual(bad, [], 'scripts/ files the Vercel build needs but .vercelignore drops (add a !scripts/<file> line):\n  ' + bad.join('\n  '));
console.log('vercelignore-scripts: ok (%d scripts/ files needed by next.config.mjs + prebuild, all uploaded; optional: %s)', scriptsNeeded.length, Object.keys(OPTIONAL).filter(r => scriptsNeeded.includes(r)).join(', ') || 'none');
