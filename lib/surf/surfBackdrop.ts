/**
 * The setting: the island's own sky (colours and clouds of lib/graphics/comicSky.ts, a lighter shader) and our island on the horizon: a picture of the real
 * Summit Isle with its ridges, trees and trails (surfPictures.ts, drawn 1.5 x as steep), palms, beach, the white line where the sea meets it, the
 * lighthouse, a lower far shore and small islets. Two draws.
 */
import * as T from 'three';
import { COMIC_SKY } from '../graphics/comicSky';
import { SURF_LIGHT, type SurfSky } from './surfLight';

const DOME_VERT = `attribute vec3 aSky;uniform vec2 uSunXZ;varying vec3 vD,vA;
void main(){vD=position;vA=aSky;gl_Position=(projectionMatrix*vec4((viewMatrix*vec4(position,0.)).xyz*100.,1.)).xyww;}`;
/** comicSky.ts's picture for day and sunset, tone for tone, with what stands still taken out of the pixel: bearing and light side come from the corners, the sun's
 *  place from the page, no moon and stars, and a pixel without a cloud stops after the read. */
const DOME_FRAG = `precision highp float;uniform vec3 uHorizon,uMidSky,uZenith,uGlow,uTop,uLit,uBodyC,uUnder,uDiscCol;uniform vec4 uSunPl,uFrame;uniform float uTime,uLowGlow,uPix;uniform sampler2D uAtlas;varying vec3 vD,vA;
vec3 cloud(vec3 col,vec2 uv,float haze,float side,float w,float show){
 vec4 t=texture2D(uAtlas,uv);float l=mix(t.r,t.b,side),wp=clamp(1.-abs(t.g-.25)*16.,0.,1.)*step(t.a-.02,l),ws=w+wp*.4;if(t.a<=.5-ws)return col;
 float a=smoothstep(.5-ws,.5+ws,t.a)*(1.-.4*wp)*show;vec3 c=mix(uBodyC,uLit,smoothstep(.5-w,.5+w,l));c=mix(c,uUnder,smoothstep(.5-w,.5+w,t.g));
 c=mix(c,uTop,clamp(l*16.-5.8,0.,1.)*clamp((.69-t.a)/w,0.,1.)*(1.-wp));return mix(col,mix(c,uHorizon,haze),a);}
void main(){float e=vD.y*inversesqrt(dot(vD,vD)),eu=max(e,0.);vec3 col=mix(mix(uHorizon,uMidSky,smoothstep(0.,.2,eu)),uZenith,smoothstep(.1,.8,eu));
 if(uSunPl.w>.5){vec2 q=gl_FragCoord.xy*uFrame.xy+uFrame.zw;float d2=dot(q,q);col+=uGlow*(.46/(1.+d2*.3)+.13/(1.+d2*.022));col=mix(col,uDiscCol,clamp((1.12-sqrt(d2))*3.2,0.,1.));}
 if(e>.002&&e<.62){float fw=uPix*(1.-.5*e*e),low=1./(1.+e*(9.+e*40.5));col+=uGlow*(vA.z*low*min(e*20.,1.)*uLowGlow);
  if(e<.298)col=cloud(col,vec2(vA.x*2.+uTime*.00035,e*1.6667),.5*exp(-e*7.),vA.y,max(fw*136.,.012),smoothstep(.002,.02,e));
  if(e>.004)col=cloud(col,vec2(vA.x+uTime*.0007,.5+e*.8065),.2*exp(-e*5.),vA.y,max(fw*55.,.012),smoothstep(.01,.05,e));}
 gl_FragColor=vec4(e<0.?uHorizon:col,1.);}`;

/** The island's sky over the surf, drawn last and only where nothing covers it. `clouds` = the cloud picture (the island's own texture, or the page's download). */
export class SurfSkyDome {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>; private sun = new T.Vector3(1, 0, 0); private u; private view = new T.Vector3();
  constructor(pix: { value: number }) {
    const V = () => ({ value: new T.Vector3() });
    this.u = { uHorizon: V(), uMidSky: V(), uZenith: V(), uGlow: V(), uTop: V(), uLit: V(), uBodyC: V(), uUnder: V(), uDiscCol: V(), uSunPl: { value: new T.Vector4() }, uFrame: { value: new T.Vector4() }, uSunXZ: { value: new T.Vector2() }, uTime: { value: 190 }, uLowGlow: { value: 0 }, uPix: pix, uAtlas: { value: null as T.Texture | null } };
    this.mesh = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ uniforms: this.u, vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, depthWrite: false, side: T.DoubleSide }));
    this.mesh.name = 'sky-dome'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 1e6;
    // a drum up to 45 degrees (the bearing runs evenly along its flat sides), a cone above it
    const N = 72, pos: number[] = [], idx: number[] = []; for (const y of [-.12, .0, 1]) for (let i = 0; i <= N; i++) { const a = -Math.PI + (i / N) * Math.PI * 2; pos.push(Math.cos(a), y, Math.sin(a)); }
    for (let i = 0; i <= N; i++) pos.push(0, 3, 0);
    for (let r = 0; r < 3; r++) for (let i = 0; i < N; i++) { const a = r * (N + 1) + i, b = a + N + 1; idx.push(a, a + 1, b); if (r < 2) idx.push(a + 1, b + 1, b); }
    const g = this.mesh.geometry; g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aSky', new T.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setIndex(idx);
  }
  get clouds() { return this.u.uAtlas.value; } set clouds(t: T.Texture | null) { this.u.uAtlas.value = t; }
  set(sky: SurfSky) {
    const L = COMIC_SKY[sky], c = new T.Color(), put = (u: { value: T.Vector3 }, hex: string | number) => { c.set(hex as string).getRGB(c, T.SRGBColorSpace); u.value.set(c.r, c.g, c.b); }, u = this.u;
    put(u.uHorizon, SURF_LIGHT[sky].low); put(u.uMidSky, L.mid); put(u.uZenith, L.zenith); put(u.uGlow, L.glow); put(u.uTop, L.top); put(u.uLit, L.lit); put(u.uBodyC, L.body); put(u.uUnder, L.under); put(u.uDiscCol, L.disc);
    const [x, , z] = SURF_LIGHT[sky].sun, h = Math.hypot(x, z), sx = x / h, sz = z / h, up = (L.elev * Math.PI) / 180; this.sun.set(sx * Math.cos(up), Math.sin(up), sz * Math.cos(up)); u.uLowGlow.value = L.low; u.uSunPl.value.z = 1 / L.discSize;
    const p = this.mesh.geometry.attributes.position, a = this.mesh.geometry.attributes.aSky as T.BufferAttribute, N = 73;
    for (let i = 0; i < p.count; i++) { const az = -Math.PI + ((i % N) / (N - 1)) * Math.PI * 2, dx = Math.cos(az), dz = Math.sin(az), s = Math.min(1, Math.max(0, (dx * sz - dz * sx + .3) / .6)), f = Math.max(0, dx * sx + dz * sz); a.setXYZ(i, (i % N) / (N - 1), s * s * (3 - 2 * s), f * f * f); } a.needsUpdate = true;
  }
  /** `w`, `h`: the drawing's size in points. */
  update(camera: T.PerspectiveCamera, dt: number, w: number, h: number) {
    const v = this.view.copy(this.sun).transformDirection(camera.matrixWorldInverse), p = this.u.uSunPl.value; p.x = v.x / v.z; p.y = v.y / v.z; p.w = v.z < -.05 ? 1 : 0;
    // where a point of the drawing lies in the camera's picture plane, seen from the sun, in suns
    const up = Math.tan(camera.fov * Math.PI / 360), side = up * camera.aspect, k = p.z; this.u.uFrame.value.set(2 * side / w * k, 2 * up / h * k, (p.x - side) * k, (p.y - up) * k);
    this.u.uTime.value = (this.u.uTime.value + Math.min(dt, .1)) % 100000;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

const rnd = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** Summit Isle from the sea, metres every 10 m: the outline, and the spurs in front of it. */
const OUTLINE = [0, .1, .3, .9, 2.3, 6.6, 10.3, 14, 20, 25.5, 31.5, 37.7, 43.7, 47.7, 49.9, 50.4, 50, 50, 50.4, 50, 49.8, 48.1, 45.7, 38.1, 31.3, 24.9, 18.1, 12.9, 8.4, 5.1, 2.4, 1.2, .9, .4, 0];
const SPURS = [0, 0, .3, .9, 1.4, 2.6, 5.1, 8, 10.9, 13.8, 16.8, 20.5, 30, 34.5, 33.2, 31.3, 21.6, 18.6, 21.5, 26, 24.5, 19, 15.4, 12.6, 14.1, 11.8, 6.4, 3.9, 2.4, 1.3, .6, .3, .1, 0, 0];
const read = (a: number[], u: number) => { const f = Math.min(Math.max(u, 0), 1) * (a.length - 1), i = Math.min(a.length - 2, Math.floor(f)), k = f - i, s = k * k * (3 - 2 * k); return a[i] + (a[i + 1] - a[i]) * s; };

const LAND_VERT = `varying vec3 vC;varying vec2 vU;void main(){vC=color;vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const LAND_FRAG = `precision mediump float;varying vec3 vC;varying highp vec2 vU;uniform sampler2D uSummit;uniform vec3 uDark,uBright,uSandy,uAir;
void main(){vec3 c=vC;float a=1.;highp vec2 f=fwidth(vU);if(vU.x>=0.){vec4 t=texture2D(uSummit,vU);a=clamp((t.a-.5)/clamp(f.y*40.,.12,1.)+.5,0.,1.);if(a<.02)discard;
  c=mix(mix(uDark,uBright,t.r),uSandy*(.62+.38*t.r),t.g*.9);c=mix(c,uAir,.10+.16*(1.-t.b)*(1.-t.b));}
 gl_FragColor=vec4(c,a);
 #include <colorspace_fragment>
}`;

/** Our island ahead of the surfer, where the riding cameras look, at the far end of the view; it follows the camera. */
export class SurfBackdrop {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>; private u = { uSummit: { value: null as T.Texture | null }, uDark: { value: new T.Color() }, uBright: { value: new T.Color() }, uSandy: { value: new T.Color() }, uAir: { value: new T.Color() } }; private tone: [number, number, number, number][] = []; private col: T.BufferAttribute;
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
    mount(OUTLINE, 52, 40, .13, R - 10, .52, 5, 40, 6); mount(SPURS, -47, 21, .15, R - 12, .55, 9, 36, 5);
    const uv: number[] = [], first = pos.length / 3, W = 38, HIGH = 14.5; // the picture of Summit Isle on a bent screen
    for (let i = 0; i < 14; i++) for (const [a, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const u = (i + a) / 14; put(-6 + W - 2 * W * u, HIGH * v, R - 40, 0); uv.push(u, 1 - v); }
    for (let i = 0; i < 58; i++) { const az = -30 + i * .95 + q() * .9; disc(az, .28, .75 + q() * .7, .45 + q() * .55, R - 70 - (i % 3), 0, 1, .02, 7); }
    const strip = (a0: number, a1: number, y: (a: number) => [number, number], r: number, k: number, haze: number, n = 70) => { for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, [l0, h0] = y(a), [l1, h1] = y(b); put(a, l0, r, k, k, 0, haze); put(b, l1, r, k, k, 0, haze); put(b, h1, r, k, k, 0, haze); put(a, l0, r, k, k, 0, haze); put(b, h1, r, k, k, 0, haze); put(a, h0, r, k, k, 0, haze); } };
    const ends = (a: number, a0: number, a1: number) => Math.min(1, (a - a0) / 5, (a1 - a) / 5);
    strip(-35, 28, a => [-.4, .34 * ends(a, -35, 28) + .05 * Math.sin(a * 1.3)], R - 80, 2, .05);
    strip(-38, 31, a => [-.6, (.13 + .05 * Math.sin(a * 2.1) + .04 * Math.sin(a * 5.3)) * ends(a, -38, 31)], R - 90, 3, 0, 120);
    // palms on the beach
    for (let i = 0; i < 17; i++) { const az = -31 + i * 3.4 + q() * 3, h = 1.1 + q() * .9, lean = (q() - .5) * .6, r = R - 86; put(az - .06, .1, r, 4); put(az + .06, .1, r, 4); put(az + lean, h, r, 4);
      for (let j = 0; j < 7; j++) { const a = (j / 7) * Math.PI * 2 + .3, x = Math.cos(a) * .85, y = Math.sin(a) * .42 - Math.abs(Math.cos(a)) * .16; put(az + lean, h - .06, r - 1, 1); put(az + lean + x * .5, h + .2 + y * .6, r - 1, 0); put(az + lean + x, h + y, r - 1, 1); } }
    // the lighthouse on the near end
    for (const [x0, x1, y0, y1, k] of [[-.2, .2, .2, 2.5, 3], [-.25, .25, 2.5, 2.68, 5], [-.15, .15, 2.68, 3.05, 3], [-.19, .19, .8, 1.25, 5], [-.17, .17, 1.65, 2.05, 5]] as const) { const az = -28, r = R - 92 - (k === 5 ? 1 : 0), w = 1 - .12 * y0; put(az + x0 * w, y0, r, k); put(az + x1 * w, y0, r, k); put(az + x1 * w, y1, r, k); put(az + x0 * w, y0, r, k); put(az + x1 * w, y1, r, k); put(az + x0 * w, y1, r, k); }
    // islets out at sea
    for (const [az, w, s, z] of [[36, 3, .03, .42], [-82, 6, .03, .5], [-152, 5, .035, .45], [171, 8, .04, .42]] as const) { mount(OUTLINE, az, w, s, R - 30, z, 40 + Math.round(az), 16, 3); strip(az - w * 1.02, az + w * 1.02, a => [-.3, .05 * Math.min(1, (w - Math.abs(a - az)) * 2)], R - 34, 3, .15, 10); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    this.col = new T.Float32BufferAttribute(new Float32Array(tone.length * 3), 3); geo.setAttribute('color', this.col);
    const at = new Float32Array(tone.length * 2).fill(-1); at.set(uv, first * 2); geo.setAttribute('uv', new T.BufferAttribute(at, 2));
    this.mesh = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: this.u, vertexShader: LAND_VERT, fragmentShader: LAND_FRAG, vertexColors: true, side: T.DoubleSide, alphaToCoverage: true })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.name = 'surf-backdrop';
  }
  get summit() { return this.u.uSummit.value; } set summit(t: T.Texture | null) { this.u.uSummit.value = t; }
  /** The island stands on the side the surfer looks to. */
  setDir(dir: 1 | -1) { this.mesh.scale.z = dir; }
  setSky(sky: SurfSky) {
    const L = SURF_LIGHT[sky], c = [L.landLit, L.land, L.sandLit, L.foam, sky === 'day' ? 0x8a6242 : 0x5a3d58, 0xe2574c].map(h => new T.Color(h)), haze = new T.Color(L.low).lerp(new T.Color(L.mid), .45), a = new T.Color();
    this.tone.forEach(([k, m, u, h], i) => { a.copy(c[k]).lerp(c[m], u).lerp(haze, h); this.col.setXYZ(i, a.r, a.g, a.b); }); this.col.needsUpdate = true;
    this.u.uDark.value.copy(c[1]).multiplyScalar(.82); this.u.uBright.value.copy(c[0]); this.u.uSandy.value.copy(c[2]); this.u.uAir.value.copy(haze);
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
