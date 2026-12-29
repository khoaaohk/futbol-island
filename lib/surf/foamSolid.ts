/**
 * White water as a solid: a small block of space (48 x 48 x 48, it tiles in all three ways) full of round heaps with smaller heaps on them. RGB = the way out of the
 * heaps (their slope along x, y, z), A = their height, deep creases between them. A picture laid on a sheet is drawn out or torn wherever that sheet turns away; the
 * block has no grain: wherever the foam cuts through it there are whole round heaps, from any side, and it tumbles by turning the block.
 * Worked out on the CPU in pieces of about 3 ms when the page opens, like foamTexture.ts (no download, no stop), once for all tiers.
 */
import * as T from 'three';
const N = 48, /** Heaps along one side of the block, and how much each size counts. */ OF = [[4, .68], [9, .32]] as const;
let data: Uint8Array | null = null, made: Promise<Uint8Array> | null = null;

async function build(pause = true): Promise<Uint8Array> {
  let r = 20261, t = performance.now(); const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const rest = async () => { if (pause && performance.now() - t > 3) { await new Promise<void>(go => setTimeout(go, 0)); t = performance.now(); } };
  const high = new Float32Array(N * N * N), one = new Float32Array(N * N * N), x_ = new Int16Array(N), dx = new Float32Array(N);
  for (const [n, much] of OF) {
    one.fill(0); const R = 1.12 / n, R2 = R * R, w = Math.ceil(R * N);
    for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        // a round heap: full in its middle, nothing at R; where two meet the higher one counts, so a crease lies between them
        const px = (i + .08 + .84 * rnd()) * N / n, py = (j + .08 + .84 * rnd()) * N / n, pz = (k + .08 + .84 * rnd()) * N / n, top = .62 + .38 * rnd(), X = Math.floor(px), Y = Math.floor(py), Z = Math.floor(pz); let m = 0;
        for (let a = X - w; a <= X + w && m < N; a++, m++) { const d = (a + .5 - px) / N; x_[m] = ((a % N) + N) % N; dx[m] = d * d; }
        for (let c = Z - w; c <= Z + w; c++) { const dz = (c + .5 - pz) / N, dz2 = dz * dz; if (dz2 >= R2) continue; const oz = (((c % N) + N) % N) * N * N;
          for (let b = Y - w; b <= Y + w; b++) { const dy = (b + .5 - py) / N, d2 = dz2 + dy * dy; if (d2 >= R2) continue; const o = oz + (((b % N) + N) % N) * N;
            for (let a = 0; a < m; a++) { const h = top * (1 - (d2 + dx[a]) / R2), q = o + x_[a]; if (h > one[q]) one[q] = h; } } }
      }
      await rest();
    }
    for (let q = 0; q < one.length; q++) high[q] += much * one[q];
  }
  const out = new Uint8Array(N * N * N * 4), clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);
  for (let z = 0; z < N; z++) {
    const z0 = ((z + N - 1) % N) * N * N, z1 = ((z + 1) % N) * N * N, zz = z * N * N;
    for (let y = 0; y < N; y++) { const y0 = ((y + N - 1) % N) * N, y1 = ((y + 1) % N) * N, yy = y * N;
      for (let x = 0; x < N; x++) { const q = zz + yy + x, o = q * 4;
        out[o] = clamp(127.5 - 700 * (high[zz + yy + (x + 1) % N] - high[zz + yy + (x + N - 1) % N])); out[o + 1] = clamp(127.5 - 700 * (high[zz + y1 + x] - high[zz + y0 + x])); out[o + 2] = clamp(127.5 - 700 * (high[z1 + yy + x] - high[z0 + yy + x]));
        out[o + 3] = clamp((high[q] - .40) * 500); } }
    await rest();
  }
  return out;
}

/** The block, or a quiet even one until it is there. */
export function foamSolid(): { texture: T.Data3DTexture; dispose(): void } {
  const t = new T.Data3DTexture(data ?? new Uint8Array([128, 128, 128, 120]), data ? N : 1, data ? N : 1, data ? N : 1); let gone = false;
  t.format = T.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true;
  if (!data) void (made ??= build(typeof window !== 'undefined')).then(d => { data = d; if (gone) return; t.dispose(); t.image = { data: d, width: N, height: N, depth: N }; t.needsUpdate = true; });
  return { texture: t, dispose() { gone = true; t.dispose(); } };
}
