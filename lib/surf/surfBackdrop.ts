/**
 * The setting: the island's own sky (lib/graphics/comicSky.ts, used as it is) and our island on the horizon: Summit Isle's real outline
 * (heights of lib/town/summitIsle.ts summitGround seen from two sides, drawn 1.5 x as steep), its greens, palms, beach, the white line where
 * the sea meets it, the lighthouse, a lower far shore and small islets. Two draws.
 */
import * as T from 'three';
import { createComicSky } from '../graphics/comicSky';
import { SURF_LIGHT, type SurfSky } from './surfLight';

/** The island's sky over the surf. The camera needs layer 1. `drift` puts a tall cloud beside the wave when the page opens. */
export class SurfSkyDome {
  private bg = new T.Color(); private sun = new T.Vector3(1, 0, 0); private made = createComicSky(this.bg, this.sun); private mode: SurfSky = 'day';
  readonly mesh = this.made.mesh;
  constructor() { this.uniforms.uTime.value = 190; }
  private get uniforms() { return (this.mesh.material as T.ShaderMaterial).uniforms; }
  set(sky: SurfSky, camera: T.Camera) {
    this.mode = sky; this.bg.set(SURF_LIGHT[sky].low); this.sun.fromArray(SURF_LIGHT[sky].sun);
    (this.uniforms.uSunXZ.value as T.Vector2).set(this.sun.x, this.sun.z).normalize(); this.made.update(camera, sky, 99, false);
  }
  update(camera: T.Camera, dt: number) { this.made.update(camera, this.mode, dt, true); }
  dispose() { this.made.dispose(); }
}

const rnd = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** Summit Isle from the sea, metres every 10 m: the outline, and the spurs in front of it. */
const OUTLINE = [0, .1, .3, .9, 2.3, 6.6, 10.3, 14, 20, 25.5, 31.5, 37.7, 43.7, 47.7, 49.9, 50.4, 50, 50, 50.4, 50, 49.8, 48.1, 45.7, 38.1, 31.3, 24.9, 18.1, 12.9, 8.4, 5.1, 2.4, 1.2, .9, .4, 0];
const SPURS = [0, 0, .3, .9, 1.4, 2.6, 5.1, 8, 10.9, 13.8, 16.8, 20.5, 30, 34.5, 33.2, 31.3, 21.6, 18.6, 21.5, 26, 24.5, 19, 15.4, 12.6, 14.1, 11.8, 6.4, 3.9, 2.4, 1.3, .6, .3, .1, 0, 0];
const read = (a: number[], u: number) => { const f = Math.min(Math.max(u, 0), 1) * (a.length - 1), i = Math.min(a.length - 2, Math.floor(f)), k = f - i, s = k * k * (3 - 2 * k); return a[i] + (a[i + 1] - a[i]) * s; };

/** Our island towards the beach and ahead (the side where the surfer looks), at the far end of the view; it follows the camera. */
export class SurfBackdrop {
  readonly mesh: T.Mesh; private tone: [number, number, number, number][] = []; private col: T.BufferAttribute;
  constructor() {
    const pos: number[] = [], tone = this.tone, R = 1500;
    // a point: bearing (0 = +z, 90 = +x), height angle, how far; tones k and m mixed by u, h = haze
    const put = (az: number, el: number, r: number, k: number, m = k, u = 0, h = 0) => { const a = (az * Math.PI) / 180; pos.push(Math.sin(a) * r, Math.tan((el * Math.PI) / 180) * r, Math.cos(a) * r); tone.push([k, m, u, h]); };
    const q = rnd(77);
    /** A mountain with flowing spurs. `az` middle, `w` half width (deg), `s` deg per metre of height; light falls from the side `sun` (-1 left / +1 right of it). */
    const mount = (line: number[], az: number, w: number, s: number, r: number, haze: number, seed: number, nu = 64, nv = 9) => {
      const g = rnd(seed), ph = [g() * 6, g() * 6, g() * 6], at = (i: number, j: number) => {
        const u = i / nu, v = j / nv, h = read(line, u) * s, fan = (u - .5) / (.45 + .75 * v) + .5; // the spurs run apart on their way down
        const a = fan * 31 + ph[0] + .8 * Math.sin(fan * 9 + ph[1]) + .5 * Math.sin(v * 5 + fan * 17 + ph[2]), slope = Math.cos(a) * .55 + .45 * Math.cos(a * 1.9 + ph[1]);
        const side = .5 + .5 * Math.tanh(slope * 1.7 * (.35 + v) + (.5 - u) * 1.1 + .15), low = 1 - v;
        return [az - w + 2 * w * u, h * (1 - v) + (v === 0 ? .06 * s * (g() - .3) * 4 * Math.min(1, h) : 0), side, Math.max(0, haze + .22 * (1 - low) * 0 + .16 * (v > .8 ? (v - .8) * 5 : 0))] as const;
      };
      const P = Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => at(i, j)));
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) { const p = P[i + a][j + b]; put(p[0], p[1], r, 1, 0, p[2], p[3]); }
    };
    const disc = (az: number, el: number, w: number, h: number, r: number, k: number, m: number, haze: number, n = 9) => { for (let i = 0; i < n; i++) { const a = (Math.PI * i) / n, b = (Math.PI * (i + 1)) / n; put(az, el, r, m, m, 0, haze); put(az + Math.cos(a) * w, el + Math.sin(a) * h, r, k, m, .5 - .5 * Math.cos(a), haze); put(az + Math.cos(b) * w, el + Math.sin(b) * h, r, k, m, .5 - .5 * Math.cos(b), haze); } };
    // far shore first (it stands behind), then the island, then its woods, beach and white water
    mount(OUTLINE, 112, 44, .13, R - 10, .52, 5, 40, 6); mount(SPURS, 26, 21, .11, R - 12, .55, 9, 36, 5);
    mount(OUTLINE, 62, 46, .262, R - 40, .16, 21, 78, 10); mount(SPURS, 70, 43, .24, R - 60, .04, 33, 60, 8);
    for (let i = 0; i < 58; i++) { const az = 25 + i * 1.36 + q() * .9; disc(az, .28, .75 + q() * .7, .45 + q() * .55, R - 70 - (i % 3), 0, 1, .02, 7); }
    const strip = (a0: number, a1: number, y: (a: number) => [number, number], r: number, k: number, haze: number, n = 70) => { for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, [l0, h0] = y(a), [l1, h1] = y(b); put(a, l0, r, k, k, 0, haze); put(b, l1, r, k, k, 0, haze); put(b, h1, r, k, k, 0, haze); put(a, l0, r, k, k, 0, haze); put(b, h1, r, k, k, 0, haze); put(a, h0, r, k, k, 0, haze); } };
    const ends = (a: number, a0: number, a1: number) => Math.min(1, (a - a0) / 5, (a1 - a) / 5);
    strip(20, 108, a => [-.4, .34 * ends(a, 20, 108) + .05 * Math.sin(a * 1.3)], R - 80, 2, .05);
    strip(17, 111, a => [-.6, (.13 + .05 * Math.sin(a * 2.1) + .04 * Math.sin(a * 5.3)) * ends(a, 17, 111)], R - 90, 3, 0, 120);
    // palms on the beach
    for (let i = 0; i < 17; i++) { const az = 29 + i * 4.6 + q() * 3, h = 1.1 + q() * .9, lean = (q() - .5) * .6, r = R - 86; put(az - .06, .1, r, 4); put(az + .06, .1, r, 4); put(az + lean, h, r, 4);
      for (let j = 0; j < 7; j++) { const a = (j / 7) * Math.PI * 2 + .3, x = Math.cos(a) * .7, y = Math.sin(a) * .34 - Math.abs(Math.cos(a)) * .16; put(az + lean, h + .05, r - 1, 1); put(az + lean + x * .55 - y * .22, h + .18 + y * .4, r - 1, 0); put(az + lean + x, h + y, r - 1, 1); } }
    // the lighthouse on the near end
    for (const [x0, x1, y0, y1, k] of [[-.2, .2, .2, 2.5, 3], [-.25, .25, 2.5, 2.68, 5], [-.15, .15, 2.68, 3.05, 3], [-.19, .19, .8, 1.25, 5], [-.17, .17, 1.65, 2.05, 5]] as const) { const az = 24.5, r = R - 92 - (k === 5 ? 1 : 0), w = 1 - .12 * y0; put(az + x0 * w, y0, r, k); put(az + x1 * w, y0, r, k); put(az + x1 * w, y1, r, k); put(az + x0 * w, y0, r, k); put(az + x1 * w, y1, r, k); put(az + x0 * w, y1, r, k); }
    // islets out at sea
    for (const [az, w, s, z] of [[-13, 3.4, .030, .42], [-18.5, 1.5, .022, .46], [7.5, 2.2, .024, .45], [-64, 6, .03, .5], [-152, 5, .035, .45], [171, 8, .04, .42]] as const) { mount(OUTLINE, az, w, s, R - 30, z, 40 + Math.round(az), 16, 3); strip(az - w * 1.02, az + w * 1.02, a => [-.3, .05 * Math.min(1, (w - Math.abs(a - az)) * 2)], R - 34, 3, .15, 10); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    this.col = new T.Float32BufferAttribute(new Float32Array(tone.length * 3), 3); geo.setAttribute('color', this.col);
    this.mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.name = 'surf-backdrop';
  }
  /** The island stands on the side the surfer looks to. */
  setDir(dir: 1 | -1) { this.mesh.scale.z = dir; }
  setSky(sky: SurfSky) {
    const L = SURF_LIGHT[sky], c = [L.landLit, L.land, L.sandLit, L.foam, sky === 'day' ? 0x8a6242 : 0x5a3d58, 0xe2574c].map(h => new T.Color(h)), haze = new T.Color(L.low).lerp(new T.Color(L.mid), .45), a = new T.Color();
    this.tone.forEach(([k, m, u, h], i) => { a.copy(c[k]).lerp(c[m], u).lerp(haze, h); this.col.setXYZ(i, a.r, a.g, a.b); }); this.col.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as T.Material).dispose(); }
}
