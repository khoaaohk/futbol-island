/**
 * The one small picture the foam is made of (256 x 256, tiles): RG = slope of heaped round lumps, B = their height (deep creases between them), A = torn lace (1 on a thread, 0 in a hole).
 * Worked out on the CPU a few rows at a time when the page opens (no download, no stop, no draw), once for all tiers.
 */
import * as T from 'three';
const SIZE = 256;
let data: Uint8Array | null = null, made: Promise<Uint8Array> | null = null;

/** Rows are computed in pieces of about 3 ms; `pause` false = in one go (tests). */
async function build(pause = true): Promise<Uint8Array> {
  let r = 20261; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, rest = () => new Promise<void>(go => setTimeout(go, 0));
  const cells = (n: number) => ({ n, p: Float32Array.from({ length: n * n * 3 }, (_, i) => (i % 3 < 2 ? .08 + .84 * rnd() : .62 + .38 * rnd())) });
  const lumps = [cells(5), cells(11), cells(24)], nets = [cells(8), cells(19)], soft = Float32Array.from({ length: 64 }, rnd);
  const smooth = (u: number, v: number) => { const x = u * 8, y = v * 8, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), at = (p: number, q: number) => soft[(((q % 8) + 8) % 8) * 8 + (((p % 8) + 8) % 8)]; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };
  let near = 0, next = 0; // highest dome, and nearest / second nearest point
  const look = ({ n, p }: { n: number; p: Float32Array }, u: number, v: number, dome: boolean) => {
    const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); near = dome ? 0 : 9; next = 9;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const o = ((((j + b) % n) + n) % n * n + (((i + a) % n) + n) % n) * 3, dx = i + a + p[o] - x, dy = j + b + p[o + 1] - y, d = dx * dx + dy * dy;
      if (dome) { const h = p[o + 2] * (1 - d / 1.15); if (h > near) near = h; } else { if (d < near) { next = near; near = d; } else if (d < next) next = d; }
    }
  };
  const high = new Float32Array(SIZE * SIZE), out = new Uint8Array(SIZE * SIZE * 4), clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE, v = y / SIZE, wu = u + (smooth(u, v) - .5) * .09, wv = v + (smooth(v + .37, u + .11) - .5) * .09;
      look(lumps[0], wu, wv, true); const a = near; look(lumps[1], wu, wv, true); const b = near; look(lumps[2], wu, wv, true); high[y * SIZE + x] = .58 * a + .29 * b + .13 * near;
      look(nets[0], wu, wv, false); const c = Math.sqrt(next) - Math.sqrt(near); look(nets[1], wu, wv, false); const d = Math.sqrt(next) - Math.sqrt(near);
      out[(y * SIZE + x) * 4 + 3] = 255 * clamp(1 - .62 * Math.min(1, c / .5) - .38 * Math.min(1, d / .55) + (smooth(u + .2, v + .7) - .5) * .4);
    }
    if (pause && y % 8 === 7) await rest();
  }
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const o = y * SIZE + x, sx = high[y * SIZE + ((x + 1) % SIZE)] - high[y * SIZE + ((x + SIZE - 1) % SIZE)], sy = high[((y + 1) % SIZE) * SIZE + x] - high[((y + SIZE - 1) % SIZE) * SIZE + x];
    out[o * 4] = 255 * clamp(.5 - sx * 10); out[o * 4 + 1] = 255 * clamp(.5 - sy * 10); out[o * 4 + 2] = 255 * clamp((high[o] - .45) / .43);
  }
  return out;
}

/** The picture, or a quiet grey one until it is there. */
export function foamTexture(): { texture: T.DataTexture; dispose(): void } {
  const t = new T.DataTexture(data ?? new Uint8Array([128, 128, 140, 128]), data ? SIZE : 1, data ? SIZE : 1, T.RGBAFormat); let gone = false;
  t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  if (!data) void (made ??= build(typeof window !== 'undefined')).then(d => { data = d; if (gone) return; t.dispose(); t.image = { data: d, width: SIZE, height: SIZE }; t.needsUpdate = true; });
  return { texture: t, dispose() { gone = true; t.dispose(); } };
}
