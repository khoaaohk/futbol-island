/**
 * The foam of the breaking wave, three things in three draws, all motion from the clock in the vertex shader (nothing stored, nothing updated):
 *  body    the ridge where the lip lands, which grows into the turning mass at the end of the tunnel and the heaped white water behind it (it hides stages 3.2 to 3.8,
 *          where the curve crosses itself). One smooth displaced sheet; every edge is torn by alpha, never by a triangle.
 *  lumps   round heaps on it, born where the lip lands, carried over with the water. Solid, shaded as balls.
 *  spray   see-through: bursts thrown up along the landing line, a crown over the broken wave, puffs blown out of the end of the tunnel, and the beads that fly off all of them.
 * Light comes from surfLight only (foam, foamShade, body, deep, sun), so a new time of day needs nothing here. ROLL_GLSL is shared with surfMist.
 */
import * as T from 'three';
import type { WaveSpec } from './waveShape';
import type { SurfUniforms } from './surfLight';
import { WRAP, type SurfTier } from './surfWave';
import { foamTexture } from './foamTexture';
import { foamSolid } from './foamSolid';
import { BODY_FRAG, BODY_VERT, LUMP_FRAG, LUMP_VERT, SPRAY_FRAG, SPRAY_VERT } from './foamShaders';

/** Rings round and along the body; lumps; bursts (inside, beach side, crown, blown puffs); beads (lip, bursts, broken wave). */
const SIZE = [
  { around: 40, along: 96, skirt: 60, lumps: 1, spray: [14, 24, 30, 6], beads: [640, 110, 50] },
  { around: 36, along: 84, skirt: 50, lumps: 1, spray: [12, 22, 28, 5], beads: [420, 60, 30] },
  { around: 32, along: 66, skirt: 36, lumps: 1, spray: [8, 14, 16, 3], beads: [160, 30, 12] },
];
/** The soft edge goes into the coverage only; the picture's own alpha stays 1. Otherwise the page behind the canvas (light blue) is added along every edge on iPhones: bright cyan hairlines. */
const COVER = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor } as const;
const TRY_ = [new T.Vector4(.20, .14, 2.8, 1.5), new T.Vector4(.64, .10, .55, .34), new T.Vector4(.50, .12, .40, .80), new T.Vector4(.34, 6, .02, 21), new T.Vector4(3.3, 1.8, .4, 0), new T.Vector4(.16, .40, .08, .62), new T.Vector4(.5, .2, .48, .85), new T.Vector4(2.4, 1.8, 0, .5)];
/** Where the rows of the sheet stand along the crest (D), from the first splash back: close together where the end of the tunnel closes, for there its heaps stand against the light. */
function rowsAt(along: number, L: number): number[] {
  const from = -1.36, to = from - L - 49, step = .02, wide = (D: number) => D > -L - 1 ? .12 : D > -L - 3.6 ? .08 : .16 + .06 * (-L - 3.6 - D), sum = [0]; for (let D = from; D > to; D -= step) sum.push(sum[sum.length - 1] + step / wide(D - step / 2));
  const all = sum[sum.length - 1], out: number[] = []; for (let j = 0, i = 0; j <= along; j++) { const v = (all * j) / along; while (i < sum.length - 2 && sum[i + 1] < v) i++; out.push(from - step * (i + (v - sum[i]) / (sum[i + 1] - sum[i]))); } return out;
}
type Drawn<G extends T.BufferGeometry> = T.Mesh<G, T.ShaderMaterial>;

export class SurfFoam {
  readonly group = new T.Group(); private long = 0; private body: Drawn<T.BufferGeometry>; private lumps: Drawn<T.InstancedBufferGeometry>; private spray: Drawn<T.InstancedBufferGeometry>; private beads: Drawn<T.InstancedBufferGeometry>; private picture = foamTexture(); private solid = foamSolid();
  constructor(U: SurfUniforms, private tier: SurfTier, spec: WaveSpec) {
    const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, size = SIZE[tier], uniforms = { ...U, uFoamTex: { value: this.picture.texture }, uFoam3: { value: this.solid.texture }, uTry: { value: TRY_ }, uPace: { value: calm ? .5 : 1 } };
    Object.assign(U, { uFoamTex: uniforms.uFoamTex, uFoam3: uniforms.uFoam3, uTry: uniforms.uTry, uPace: uniforms.uPace }); // the wave draws the lying foam with the same picture (FOAM_FIELD)
    let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    const many = (pos: number[], idx: number[], seeds: number[][]) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.setAttribute('aSeed', new T.InstancedBufferAttribute(new Float32Array(seeds.flat()), 4)); g.instanceCount = seeds.length; return g; };
    const put = <G extends T.BufferGeometry>(g: G, name: string, order: number, m: T.ShaderMaterialParameters) => { const mesh = new T.Mesh(g, new T.ShaderMaterial({ uniforms, ...m })); mesh.frustumCulled = false; mesh.name = name; mesh.renderOrder = order; this.group.add(mesh); return mesh; };
    // solid foam: its soft edge is spread over the samples of a pixel (alpha to coverage), so nothing has to be sorted
    this.body = put(new T.BufferGeometry(), 'surf-roll', -1, { vertexShader: BODY_VERT, fragmentShader: BODY_FRAG, alphaToCoverage: true, ...COVER });
    const dome = [0, 0, .62], di: number[] = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28319; dome.push(Math.cos(a) * 1.08, Math.sin(a) * 1.08, -.30); di.push(0, 1 + i, 1 + ((i + 1) % 8)); }
    this.lumps = put(many(dome, di, Array.from({ length: size.lumps }, (_, i) => [(i + rnd() * .8) / size.lumps, rnd(), rnd(), 0])), 'surf-puffs', -2, { vertexShader: LUMP_VERT, fragmentShader: LUMP_FRAG, alphaToCoverage: true, ...COVER });
    const card: number[] = [], ci: number[] = []; for (let j = 0; j <= 3; j++) card.push(-1, j / 3, 0, 1, j / 3, 0); for (let j = 0; j < 3; j++) ci.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2);
    const seeds = (of: number[], from: number) => of.flatMap((n, kind) => Array.from({ length: n }, () => [rnd(), rnd(), rnd(), kind + from])), see = { vertexShader: SPRAY_VERT, fragmentShader: SPRAY_FRAG, transparent: true, depthWrite: false, side: T.DoubleSide };
    this.spray = put(many(card, ci, seeds(size.spray, 0)), 'surf-drops', 19, { ...see, defines: { BEADS: 0 } });
    // the beads are many and tiny: four corners each instead of eight (the shader of a corner is the dear part), for one draw more
    this.beads = put(many([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], [0, 1, 2, 1, 3, 2], seeds(size.beads, 4)), 'surf-beads', 19, { ...see, defines: { BEADS: 1 } });
    this.setSpec(spec);
  }
  setSpec(spec: WaveSpec) {
    this.body.material.side = spec.dir > 0 ? T.FrontSide : T.BackSide; if (this.long === spec.tunnelLen) return; const first = !this.long; this.long = spec.tunnelLen;
    if (!first) { // a longer or shorter tunnel: the same sheets, only their rows are moved (nothing made anew while a wave comes)
      const { around, along, skirt } = SIZE[this.tier], at = this.body.geometry.getAttribute('position') as T.BufferAttribute, a = at.array; let o = 1;
      for (const D of rowsAt(along, spec.tunnelLen)) { for (let i = 0; i <= around; i++, o += 3) a[o] = D; }
      for (let j = 0; j <= skirt; j++) for (let i = 0; i <= 12; i++, o += 3) a[o] = -.8 - (spec.tunnelLen + 4.4) * (j / skirt);
      at.needsUpdate = true; return;
    }
    const { around, along, skirt } = SIZE[this.tier], pos: number[] = [], idx: number[] = [];
    for (const D of rowsAt(along, spec.tunnelLen)) { for (let i = 0; i <= around; i++) pos.push(-.06 + 1.12 * (i / around), D, 0); }
    for (let j = 0; j < along; j++) for (let i = 0; i < around; i++) { const a = j * (around + 1) + i, b = a + 1, c = a + around + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    // the splash outside the lip (z = 1): the same sheet, narrower
    { const base = pos.length / 3, n = 12; for (let j = 0; j <= skirt; j++) for (let i = 0; i <= n; i++) pos.push(-.04 + 1.1 * (i / n), -.8 - (spec.tunnelLen + 4.4) * (j / skirt), 1); for (let j = 0; j < skirt; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, b, c, b, d, c); } }
    this.body.geometry.dispose(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); this.body.geometry = g;
  }
  dispose() { for (const m of [this.body, this.lumps, this.spray, this.beads]) { m.geometry.dispose(); m.material.dispose(); } this.picture.dispose(); this.solid.dispose(); }
}
export { WRAP };
export { ROLL_GLSL } from './foamShaders';
