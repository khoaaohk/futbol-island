// Bake input recorder (deploy-time, Dec 3 2026, _recovery-nov20/DEPLOY-TIME-DEC3.md). Preloaded into the island bake with
// `node -r scripts/bake-island-deps.cjs` by scripts/bake-island-build.cjs: it records every file the bake READS (fs.readFileSync, which
// the vm loaders, JSON reads and Node's own CommonJS loader use), every path it PROBES (existsSync / statSync: how the loaders resolve
// `foo` to foo.ts / foo/index.ts) and every directory it LISTS, and writes them to $FI_BAKE_DEPS_OUT at exit. bake-island-build.cjs
// turns that list into the bake's input key: same key on the next build = same inputs = the cached output is reused instead of a
// 4-6 minute re-bake on Vercel. Read-only: it never changes what fs returns.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const out = process.env.FI_BAKE_DEPS_OUT;
if (out) {
  const reads = new Set(), probes = new Set(), dirs = new Set();
  const str = p => (typeof p === 'string' ? p : p instanceof URL ? p.pathname : Buffer.isBuffer(p) ? p.toString() : null);
  const wrap = (name, set) => { const orig = fs[name]; fs[name] = function (p, ...rest) { const s = str(p); if (s) set.add(path.resolve(s)); return orig.call(this, p, ...rest); }; };
  wrap('readFileSync', reads); wrap('existsSync', probes); wrap('statSync', probes); wrap('lstatSync', probes); wrap('readdirSync', dirs);
  process.on('exit', () => { try { fs.writeFileSync(out, JSON.stringify({ reads: [...reads], probes: [...probes], dirs: [...dirs] })); } catch {} });
}
