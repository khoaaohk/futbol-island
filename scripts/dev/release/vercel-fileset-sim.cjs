#!/usr/bin/env node
'use strict';
const L = require('./lib.cjs'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const c = L.cli(`
vercel-fileset-sim.cjs [worktree] [--keep] [--media] [--no-bake] [--out=dir] [--timeout=min]
  Copies the files Vercel would upload (git ls-files minus .vercelignore; media left out unless --media) into a temp dir, links
  node_modules, and runs the package.json "prebuild" step there (the island bake). Proves the deployed file set can bake.
  worktree   repo / worktree path (default: this checkout)        --keep     keep the temp dir (path printed)
  --no-bake  copy + checks only (seconds, no heavy step)          --out      use this dir instead of a temp dir
  Takes the heavy lock and waits for swap < 9000M (the bake is ~4 GB, ~100 s). Exit 0 = PASS, 1 = FAIL.
  Prints one line: PASS|FAIL + bake id.`);
L.run('fileset-sim', async () => {
  const wt = path.resolve(c.pos[0] || L.ROOT), t0 = Date.now();
  const ig = require(path.join(wt, 'node_modules/ignore'))().add(fs.readFileSync(path.join(wt, '.vercelignore'), 'utf8'));
  const files = cp.execFileSync('git', ['-C', wt, 'ls-files', '-z'], { maxBuffer: 1 << 28 }).toString().split('\0').filter(Boolean);
  const media = /\.(png|jpe?g|webp|avif|gif|mp4|webm|mov|mp3|ogg|wav|m4a|glb|gltf|ttf|woff2?|otf|pdf|psd|blend)$/i;
  const out = c.str('out', null) || fs.mkdtempSync(path.join(os.tmpdir(), 'fi-vsim-'));
  L.onCleanup(() => { if (!c.opt.keep && !c.opt.out) fs.rmSync(out, { recursive: true, force: true }); });
  let n = 0; const scripts = [];
  for (const f of files) {
    if (ig.ignores(f)) continue;
    if (f.startsWith('scripts/')) scripts.push(f);
    if (!c.opt.media && media.test(f)) continue;
    if (!fs.existsSync(path.join(wt, f))) continue; // deleted in the working tree
    const to = path.join(out, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(wt, f), to); n++;
  }
  try { fs.symlinkSync(path.join(wt, 'node_modules'), path.join(out, 'node_modules')); } catch {}
  const bad = scripts.filter(f => f.startsWith('scripts/dev/'));
  const appImports = (() => { try { return cp.execSync(`grep -rlE "scripts/dev/release" --include=*.ts --include=*.tsx --include=*.mjs --include=*.js app lib components next.config.mjs 2>/dev/null || true`, { cwd: wt }).toString().trim(); } catch { return ''; } })();
  if (bad.length || appImports) return { ok: false, line: `fileset-sim FAIL release tools would be deployed or imported: ${bad.concat(appImports.split('\n')).filter(Boolean).slice(0, 3).join(', ')}` };
  const pre = JSON.parse(fs.readFileSync(path.join(wt, 'package.json'), 'utf8')).scripts.prebuild;
  if (c.opt['no-bake']) return { ok: true, line: `fileset-sim PASS (--no-bake) ${n} files copied, ${scripts.length} scripts kept, prebuild: ${pre ? 'present' : 'MISSING'}, ${((Date.now() - t0) / 1000).toFixed(0)} s` };
  if (!(await L.waitSwap(9000, 600))) return { ok: false, line: 'fileset-sim FAIL swap above 9000M for 10 min (machine busy), nothing run' };
  await L.heavyLock();
  const tb = Date.now();
  const env = { ...process.env }; delete env.FI_SKIP_BAKE;
  const r = cp.spawnSync('sh', ['-c', pre], { cwd: out, env, encoding: 'utf8', timeout: c.num('timeout', 12) * 60000, maxBuffer: 1 << 26 });
  const cur = path.join(out, 'public/island/current.json');
  let id = null, info = null;
  try { const j = JSON.parse(fs.readFileSync(cur, 'utf8')); id = j.comic || Object.values(j).find(v => typeof v === 'string'); info = j.info && j.info.comic; } catch {}
  const packs = id ? (fs.existsSync(path.join(out, 'public/island', id, 'packs')) ? fs.readdirSync(path.join(out, 'public/island', id, 'packs')).length : 0) : 0;
  const stableDir = path.join(out, 'public/island/p'); const stable = fs.existsSync(stableDir) ? fs.readdirSync(stableDir).length : 0;
  const ok = r.status === 0 && !!id && (packs > 0 || stable > 0);
  if (!ok) console.error(((r.stdout || '') + (r.stderr || '')).split('\n').slice(-12).join('\n'));
  return { ok, line: `fileset-sim ${ok ? 'PASS' : 'FAIL'} bake ${id || 'none'} (${info ? info.chunks + ' chunks, ' : ''}${packs || stable} pack files) ${n} files copied, prebuild ${((Date.now() - tb) / 1000).toFixed(0)} s, exit ${r.status}${c.opt.keep ? ', kept ' + out : ''}` };
});
