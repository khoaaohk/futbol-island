// The shared transpile cache of the tests (scripts/test-ts-cache.cjs) tidies itself: Dec 25 2026 it held 205,000 files, 4 GB, and
// nearly filled the disk. Works in a folder of its own under the system's temp folder.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const script = path.join(__dirname, '..', 'scripts', 'test-ts-cache.cjs'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fi-ts-cache-'));
const HOUR = 3600, now = () => Date.now() / 1000, age = (f, h) => fs.utimesSync(f, now() - h * HOUR, now() - h * HOUR);
const compile = (calls, env = {}) => {
  const code = `const ts=require('typescript');process.stdout.write(JSON.stringify(${JSON.stringify(calls)}.map(([s,o])=>ts.transpileModule(s,o).outputText)))`;
  const r = spawnSync(process.execPath, ['-r', script, '-e', code], { cwd: path.join(__dirname, '..'), encoding: 'utf8', env: { ...process.env, FI_TS_CACHE: '1', FI_TS_CACHE_DIR: dir, ...env } });
  assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout);
};
const entries = () => fs.readdirSync(dir).filter(d => /^[0-9a-f]{2}$/.test(d)).flatMap(d => fs.readdirSync(path.join(dir, d)).filter(f => /^[0-9a-f]{40}\.json$/.test(f)).map(f => path.join(dir, d, f)));
try {
  const cjs = { module: 1, target: 7, esModuleInterop: true }, one = [["import a from 'b';export const x:number=a+1;", { compilerOptions: cjs }]];
  const plain = compile(one, { FI_TS_CACHE: '0' });
  assert.equal(entries().length, 0, 'the switch turns the cache off');
  assert.deepEqual(compile(one), plain);
  const [mine] = entries(), box = path.dirname(mine), stamp = path.join(box, '.swept');
  assert.equal(entries().length, 1); assert(fs.existsSync(stamp), 'adding an entry tidied its folder');

  // what goes and what stays
  const name = (c, end = '') => path.join(box, c.repeat(40) + '.json' + end);
  const old = name('a'), fresh = name('b'), torn = name('c', '.123.k3x9.tmp'), writing = name('d', '.124.k3x9.tmp'), foreign = path.join(box, 'notes.txt');
  const lay = () => { for (const f of [old, fresh, torn, writing, foreign]) fs.writeFileSync(f, '{}'); age(old, 80); age(fresh, 60); age(torn, 2); age(foreign, 900); };
  lay(); fs.unlinkSync(mine); compile(one);
  assert(fs.existsSync(old) && fs.existsSync(torn), 'tidied a moment ago: not again');
  age(stamp, 1); fs.unlinkSync(mine); assert.deepEqual(compile(one), plain);
  assert.deepEqual([old, fresh, torn, writing, foreign, mine].map(f => fs.existsSync(f)), [false, true, false, true, true, true], 'old entries and torn writes go, everything else stays');

  // a warm run adds nothing: no tidying, and a used entry counts as fresh again
  lay(); age(stamp, 1); age(mine, 2); const before = fs.statSync(mine).mtimeMs; assert.deepEqual(compile(one), plain);
  assert(fs.existsSync(old)); assert.equal(fs.statSync(mine).mtimeMs, before, 'used two hours ago: no write');
  age(mine, 70); compile(one); assert(fs.statSync(mine).mtimeMs > Date.now() - 6e4, 'used after three days in the folder: kept as new');

  // the limit: 1 MB in all is 4096 bytes a folder; the longest unused go first
  const pile = ['1', '2', '3', '4', '5', '6'].map((c, i) => { const f = name(c); fs.writeFileSync(f, ' '.repeat(1000)); age(f, 40 - i); return f; });
  fs.unlinkSync(old); fs.unlinkSync(fresh); age(stamp, 1); fs.unlinkSync(mine); compile(one, { FI_TS_CACHE_MB: '1' });
  assert.deepEqual(pile.map(f => fs.existsSync(f)), [false, false, false, false, true, true]); assert(fs.existsSync(mine), 'the entry just written stays');

  // two worktrees share an entry, unless the output holds the name
  const jsx = 'export const V=()=><b>hi</b>;', at = (dirName, extra) => [jsx, { fileName: `${dirName}/v.tsx`, compilerOptions: { ...cjs, jsx: 4, ...extra } }];
  const n0 = entries().length, [a, b] = [compile([at('/one')]), compile([at('/two')])];
  assert.deepEqual(a, b); assert.deepEqual(a, compile([at('/one')], { FI_TS_CACHE: '0' })); assert.equal(entries().length, n0 + 1);
  assert.notDeepEqual(compile([at('/one', { jsx: 5 })]), compile([at('/two', { jsx: 5 })]), 'the dev transform writes the name');
  const cast = 'export const n=<number>(1 as any);', named = f => [[cast, { fileName: f, compilerOptions: cjs }]];
  assert.deepEqual(compile(named('/one/n.ts')), compile(named('/one/n.ts'), { FI_TS_CACHE: '0' }));
  assert.deepEqual(compile([["const f=<T,>(x:T)=>x;", { fileName: '/one/f.tsx', compilerOptions: cjs }]]), compile([["const f=<T,>(x:T)=>x;", { fileName: '/one/f.tsx', compilerOptions: cjs }]], { FI_TS_CACHE: '0' }));
  console.log('test cache: old, torn and surplus entries go, used ones stay, two worktrees share');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
