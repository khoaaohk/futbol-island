// chunkwave (Dec 4 2026, _recovery-nov20/CHUNK-WAVE-DEC4.md). A client-build webpack plugin that writes, into the client bundle, the
// list of every JS chunk the game needs up to the island's first frame, grouped in the order the game requests them ("waves").
//
// Why: the real iPhone XS fetched the game's code (`game-chunk:start` -> done) in 10 SERIAL waves (gameStages.ts imports its stages one
// after another, then './Game'): every wave starts only after the previous one ended, so a phone pays ~9 extra round trips. With the list
// in hand, components/root/chunkWave.ts (lag_chunkwave=1) preloads every file at the title's prefetch (P) at once, and each later
// import() finds its file already downloaded.
//
// Seeds (the async chunk groups the list is made of):
//  - components/root/gameLoader.ts: './gameStages' (wave 0), '@/lib/crMathProbe' (wave 0, the pre-built path only), './Game' (last wave);
//  - components/root/gameStages.ts: each `import()` is one stage, in source order (the wave numbers are the build's, for the report);
//  - LATE (below): the welcome card and the save sync (the last wave); PACK (below): the pre-built island's KTX2 loader + pack decoder (wave 0).
// A chunk belongs to the earliest wave whose group contains it. Chunks of the /play page's own entry (already loaded) are left out.
// The list replaces the string literal '__FI_CHUNKWAVE_LIST__' (components/root/chunkWave.ts) BEFORE minification and real content
// hashing, so the file that carries it is named by its final content (a new list = a new file name). No placeholder found = no list
// (the runtime then does exactly what it did before). A report for measurements goes to <distDir>/chunkwave-report.json (not served).
import fs from 'node:fs';
import path from 'node:path';

export const CHUNKWAVE_PLACEHOLDER = '__FI_CHUNKWAVE_LIST__';
const LOADER = /components[\\/]root[\\/]gameLoader\.tsx?$/;
const STAGES = /components[\\/]root[\\/]gameStages\.tsx?$/;
// The small in-game parts every cold load fetches before `game:interactive` (headless cold load, tests/chunk-wave.cjs): the returning
// player's welcome card and the save sync. Rooms / the arcade room warm (lib/rooms/titleRoomWarm.ts, roomWarm after play) stay out: they
// are only needed later and have their own warm.
const LATE = [[/components[\\/]Town\.tsx$/, './WelcomeBack'], [/components[\\/]saves[\\/]LazySaveSync\.tsx$/, './SaveSync']];
// The pre-built island's loaders, asked for by the pack / texture prefetch that starts at the same moment (P): the KTX2 loader
// (lib/town/islandTextures.ts) and the pack decoder (lib/town/prebuiltIsland.ts). Wave 0; ~80 KB unused on the classic path.
const PACK = [[/lib[\\/]town[\\/]islandTextures\.ts$/, 'three/examples/jsm/loaders/KTX2Loader.js'], [/lib[\\/]town[\\/]prebuiltIsland\.ts$/, './islandPackDecode']];
// Entries whose chunks are on the page before the title runs (never preloaded again)
const PAGE_ENTRY = /^(main-app|webpack|app\/layout|app\/play\/(page|layout)|app\/global-error|app\/not-found|app\/_not-found)/;

export class ChunkWavePlugin {
  apply(compiler) {
    const { Compilation } = compiler.webpack;
    let report = null;
    compiler.hooks.thisCompilation.tap('ChunkWavePlugin', (compilation) => {
      compilation.hooks.processAssets.tap({ name: 'ChunkWavePlugin', stage: Compilation.PROCESS_ASSETS_STAGE_ADDITIONAL }, () => {
        const { waves, groups } = collect(compilation);
        const list = waves.map((w) => w.map((c) => c.id));
        const literal = JSON.stringify(JSON.stringify(list));
        let replaced = 0;
        for (const asset of compilation.getAssets()) {
          if (!asset.name.endsWith('.js')) continue;
          const src = asset.source.source().toString();
          if (!src.includes(CHUNKWAVE_PLACEHOLDER)) continue;
          const out = src.split(`"${CHUNKWAVE_PLACEHOLDER}"`).join(literal).split(`'${CHUNKWAVE_PLACEHOLDER}'`).join(literal);
          if (out === src) continue;
          compilation.updateAsset(asset.name, new compiler.webpack.sources.RawSource(out));
          replaced++;
        }
        report = { replaced, waves: waves.map((w, i) => ({ wave: i, chunks: w.map((c) => ({ id: c.id, files: c.files })) })), groups };
      });
      compilation.hooks.afterProcessAssets.tap('ChunkWavePlugin', () => {
        if (!report) return;
        // final names + sizes (after minification and real content hashing)
        const byId = new Map();
        for (const chunk of compilation.chunks) byId.set(chunk.id, [...chunk.files].filter((f) => f.endsWith('.js')));
        for (const w of report.waves) for (const c of w.chunks) {
          c.files = byId.get(c.id) || c.files;
          c.bytes = c.files.reduce((s, f) => s + (compilation.getAsset(f)?.source.size() || 0), 0);
        }
      });
    });
    compiler.hooks.afterEmit.tap('ChunkWavePlugin', () => {
      if (!report) return;
      try { fs.writeFileSync(path.join(compiler.outputPath, 'chunkwave-report.json'), JSON.stringify(report, null, 1)); } catch { /* report only */ }
    });
  }
}

function resourceOf(mod) {
  if (!mod) return '';
  const m = mod.rootModule || mod; // concatenated modules
  return m.resource || m.userRequest || '';
}

function collect(compilation) {
  const initial = new Set();
  for (const [name, ep] of compilation.entrypoints) if (PAGE_ENTRY.test(name)) for (const c of ep.chunks) initial.add(c);
  const seeds = []; // {wave, group, origin}
  const stageLines = new Set();
  const found = [];
  for (const group of compilation.chunkGroups) {
    if (group.isInitial && group.isInitial()) continue;
    for (const o of group.origins || []) {
      const res = resourceOf(o.module);
      const line = o.loc && o.loc.start ? o.loc.start.line : -1;
      if (LOADER.test(res)) {
        if (o.request === './gameStages' || o.request === '@/lib/crMathProbe') found.push({ kind: 'pre', group, req: o.request, line });
        else if (o.request === './Game') found.push({ kind: 'game', group, req: o.request, line });
      } else if (STAGES.test(res)) { found.push({ kind: 'stage', group, req: o.request, line }); stageLines.add(line); }
      else if (LATE.some(([f, r]) => f.test(res) && o.request === r)) found.push({ kind: 'late', group, req: o.request, line });
      else if (PACK.some(([f, r]) => f.test(res) && o.request === r)) found.push({ kind: 'pre', group, req: o.request, line });
    }
  }
  const lines = [...stageLines].sort((a, b) => a - b);
  for (const f of found) {
    const wave = f.kind === 'pre' ? 0 : f.kind === 'stage' ? 1 + lines.indexOf(f.line) : f.kind === 'game' ? 1 + lines.length : 2 + lines.length;
    seeds.push({ wave, group: f.group, req: f.req });
  }
  const best = new Map(); // chunk -> wave
  for (const s of seeds) for (const c of s.group.chunks) {
    if (initial.has(c) || c.id == null) continue;
    if (![...c.files].some((f) => f.endsWith('.js'))) continue;
    const w = best.get(c);
    if (w === undefined || s.wave < w) best.set(c, s.wave);
  }
  const nWaves = seeds.length ? Math.max(...seeds.map((s) => s.wave)) + 1 : 0;
  const waves = Array.from({ length: nWaves }, () => []);
  for (const [c, w] of best) waves[w].push({ id: c.id, files: [...c.files].filter((f) => f.endsWith('.js')) });
  for (const w of waves) w.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const groups = seeds.map((s) => ({ wave: s.wave, req: s.req, chunks: s.group.chunks.filter((c) => !initial.has(c)).map((c) => c.id) }));
  return { waves: waves.filter((w) => w.length), groups };
}
