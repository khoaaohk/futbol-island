/** Sky, comic clouds and the island on the horizon: solid shapes, two draws. */
import * as T from 'three';
import { SKY_GLSL, SURF_LIGHT, type SurfSky, type SurfUniforms } from './surfLight';

export function makeSky(U: SurfUniforms): T.Mesh {
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mat = new T.ShaderMaterial({ uniforms: U, depthWrite: false,
    vertexShader: `varying vec3 vD;void main(){vec4 p=vec4(position.xy,1.,1.);vec4 v=inverse(projectionMatrix)*p;vD=(vec4(v.xyz/v.w,0.)*viewMatrix).xyz;gl_Position=p.xyww;gl_Position.z=gl_Position.w*.99999;}`,
    fragmentShader: `precision highp float;varying vec3 vD;${SKY_GLSL}uniform float uDisc;void main(){vec3 d=normalize(vD);vec3 c=skyAt(d);float s=dot(d,uSun);c=mix(c,min(uGlow*1.6,vec3(1.)),smoothstep(.9989,.9993,s));c+=uGlow*.3*pow(max(s,0.),220.);gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}` });
  const m = new T.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 10; m.name = 'surf-sky'; return m;
}

const rnd = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** Clouds all round and the island towards the beach (+x), at the far end of the view; it follows the camera. */
export class SurfBackdrop {
  readonly mesh: T.Mesh; private tone: number[] = []; private col: T.BufferAttribute;
  constructor() {
    const pos: number[] = [], tone: number[] = [], R = 1500;
    // a point on the backdrop: bearing (0 = +z, 90 = +x), height angle, how far
    const put = (az: number, el: number, r: number, k: number) => { const a = (az * Math.PI) / 180; pos.push(Math.sin(a) * r, Math.tan((el * Math.PI) / 180) * r, Math.cos(a) * r); tone.push(k); };
    const disc = (az: number, el: number, w: number, h: number, r: number, k: number, n = 18, from = 0, to = Math.PI * 2) => { for (let i = 0; i < n; i++) { const a = from + ((to - from) * i) / n, b = from + ((to - from) * (i + 1)) / n; put(az, el, r, k); put(az - Math.cos(a) * w, el + Math.sin(a) * h, r, k); put(az - Math.cos(b) * w, el + Math.sin(b) * h, r, k); } };
    const cloud = (az: number, el: number, s: number, seed: number) => {
      const q = rnd(seed), n = 4 + Math.floor(q() * 3), puffs = Array.from({ length: n }, (_, i) => { const u = (i + .5) / n - .5, big = (1 - 2.6 * u * u) * (.75 + .4 * q()); return [u * 5.2 * s, big * 1.25 * s] as const; });
      for (const [k, dy, grow, r] of [[2, -.22, .82, R - 30], [1, 0, .93, R - 20], [0, .16, 1, R - 10]] as const) for (const [x, big] of puffs) disc(az + x, el + dy * s * (k === 2 ? 0 : 1) + (k === 2 ? 0 : 0), big * grow * (k === 0 ? 1 : 1), big * (k === 2 ? .34 : k === 1 ? .8 : 1), r - (k === 2 ? 0 : 0), k, 16, 0, Math.PI);
    };
    const c = rnd(77); for (let i = 0; i < 15; i++) cloud(i * 24 + c() * 14 - 6, 4 + c() * 17, .8 + c() * 1.7, 100 + i * 37);
    for (let i = 0; i < 9; i++) cloud(i * 40 + c() * 24, 1.2 + c() * 1.5, .5 + c() * .5, 900 + i * 31);
    // the island: hills, a beach, palms, a lighthouse
    const hill = (az: number, w: number, h: number, r: number, k: number) => disc(az, -.05, w, h, r, k, 22, 0, Math.PI);
    hill(84, 17, 3.1, R - 60, 3); hill(98, 13, 4.6, R - 58, 3); hill(110, 15, 2.3, R - 61, 3); hill(95.6, 9.5, 4.1, R - 62, 4); hill(80, 11, 2.4, R - 64, 4);
    hill(96, 34, .42, R - 70, 5);
    for (let i = 0; i < 9; i++) { const az = 68 + i * 6.4 + c() * 3, h = .9 + c() * .7, lean = (c() - .5) * .5; put(az - .05, .2, R - 72, 6); put(az + .05, .2, R - 72, 6); put(az + lean, h, R - 72, 6);
      for (let j = 0; j < 7; j++) { const a = (j / 7) * Math.PI * 2 + .3, x = Math.cos(a) * .55, y = Math.sin(a) * .3 - Math.abs(Math.cos(a)) * .12; put(az + lean, h + .05, R - 73, 3); put(az + lean + x * .55 - y * .22, h + .14 + y * .4, R - 73, 3); put(az + lean + x, h + y, R - 73, 3); } }
    for (const [x0, x1, y0, y1, k] of [[-.16, .16, .3, 2.1, 7], [-.2, .2, 2.1, 2.25, 8], [-.12, .12, 2.25, 2.55, 7], [-.15, .15, .8, 1.15, 8], [-.13, .13, 1.55, 1.8, 8]] as const) { const az = 70, r = R - 74 - (k === 8 ? 1 : 0); put(az + x0, y0, r, k); put(az + x1, y0, r, k); put(az + x1, y1, r, k); put(az + x0, y0, r, k); put(az + x1, y1, r, k); put(az + x0, y1, r, k); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); this.tone = tone;
    this.col = new T.Float32BufferAttribute(new Float32Array(tone.length * 3), 3); geo.setAttribute('color', this.col);
    this.mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, depthWrite: true })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.name = 'surf-backdrop';
  }
  setSky(sky: SurfSky) {
    const L = SURF_LIGHT[sky], c = [L.cloudTop, L.cloudBody, L.cloudUnder, L.land, L.landLit, L.sandLit, L.cloudUnder, 0xffffff, 0xe2574c].map(h => new T.Color(h)), haze = new T.Color(L.low);
    [3, 4].forEach(i => c[i].lerp(haze, .28)); if (sky === 'sunset') { c[7].set(0xffe3c8); c[6].set(0x4a3f66); } else c[6].set(0x7a5a3c);
    this.tone.forEach((k, i) => { this.col.setXYZ(i, c[k].r, c[k].g, c[k].b); }); this.col.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as T.Material).dispose(); }
}
