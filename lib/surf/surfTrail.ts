/**
 * The long white wake a board leaves on the wave. The ride gives the places (`push(D, t)` every frame while the board is on the water, `lift()` when it
 * leaves it); each place is kept as the piece of WATER it was (metres along the crest, metres along the way up), so the line then rides up the
 * face and round the lip with the water, as a real one does. A fixed ring of POINTS places, one ribbon, one draw; nothing is made per frame.
 */
import * as T from 'three';
import { WAVE_ROWS, stageOf, waveAt, wavePoint, waveTable, dOfZ, zOfD, type WaveSpec } from './waveShape';
import { WRAP } from './surfWave';
import { SKY_GLSL, type SurfUniforms } from './surfLight';

const POINTS = 72;
export interface SurfTrailInput {
  /** The board is on the water at (D, t) of the wave now. `strength` 0..1: how hard it cuts (a turn 1, straight on .5). Once a frame (the last call of a frame counts); places closer than .12 H are joined. */
  push(D: number, t: number, strength?: number): void;
  /** The board left the water: the line ends here, the next push starts a new one. */
  lift(): void;
  clear(): void;
}

const VERT = `attribute vec4 aWake;varying vec4 vK;varying vec3 vP;void main(){vK=aWake;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const FRAG = `precision highp float;varying vec4 vK;varying vec3 vP;uniform sampler2D uFoamTex;uniform vec3 uFoam,uShade,uLow,uBody;uniform vec4 uBig;${SKY_GLSL.replace('uniform vec3 uSun,uSunCol,uLow,uMid,uZenith,uGlow;', 'uniform vec3 uSun,uSunCol,uMid,uZenith,uGlow;')}
void main(){float s=vK.x,age=vK.y,k=vK.z,wide=(.11+.62*sqrt(max(age,0.)))*(uBig.z>1.5?1.5:1.);vec2 p=vec2(s*wide,vK.w);vec4 f=texture2D(uFoamTex,p/2.3+vec2(.2,.5)),g=texture2D(uFoamTex,vec2(p.x*.9-p.y*.5,p.x*.5+p.y*.9)+(f.xy-.5)*.12);
 // broken froth from the start: clumps and holes, its sides eaten in unevenly; then two foamy edges with little between, at last flecks that let go one by one. Never a closed strip: it looked like paper
 float side=1.-abs(s),h=f.b*.52+g.b*.48,web=f.a*.45+g.a*.55,old=smoothstep(.02,.40,age),rim=smoothstep(.0,.30,side)*smoothstep(.95,.35,side),in_=smoothstep(0.,mix(.95,.45,old),side+.9*(h-.5)+.5*(web-.45));
 float d=k*mix(.62,mix(.10,.42,rim),old)+(h-.5)*1.5+(web-.45)*.8-.18-.62*(1.-in_)-.55*age,a=smoothstep(-.10,.26,d)*smoothstep(1.,.55,age)*smoothstep(0.,.22,side)*min(k*3.,1.)*mix(.92,.70,old);if(a<.02)discard;
 float l=.42+1.1*(h-.5)+.55*((f.x-.5)+(g.y-.5));gl_FragColor=vec4(mix(mix(uShade,uBody,.25),mix(uShade,uFoam,.6+.4*smoothstep(.35,.85,l)),smoothstep(.0,.42,l)),a);
 #include <colorspace_fragment>
}`;

export class SurfTrail implements SurfTrailInput {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  /** z, water place along the way up (wrapped), born, strength (0 = the line is broken here) */
  private ring = new Float64Array(POINTS * 4); private head = 0; private count = 0; private broken = true;
  private pos: T.BufferAttribute; private wake: T.BufferAttribute; private P = wavePoint(); private t = 0; private atD = 0; private atT = 0; private hard = 0; private pushed = false;
  constructor(private U: SurfUniforms, private spec: WaveSpec) {
    const g = new T.BufferGeometry(), idx: number[] = []; this.pos = new T.BufferAttribute(new Float32Array(POINTS * 6), 3); this.wake = new T.BufferAttribute(new Float32Array(POINTS * 8), 4);
    this.pos.setUsage(T.DynamicDrawUsage); this.wake.setUsage(T.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('aWake', this.wake);
    for (let i = 0; i < POINTS - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx); g.setDrawRange(0, 0);
    this.mesh = new T.Mesh(g, new T.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, side: T.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'surf-trail'; this.mesh.renderOrder = 15;
  }
  setSpec(spec: WaveSpec) { if (spec.H !== this.spec.H || spec.dir !== this.spec.dir) this.clear(); this.spec = spec; }
  clear() { this.count = 0; this.broken = true; this.mesh.visible = false; }
  lift() { this.broken = true; }
  /** Metres along the way up at row k (a real number) for stage b. */
  private arc(b: number, k: number) { const A = waveTable(this.spec.hollow).arc, i = Math.min(3, Math.floor(b)), f = b - i, g = f * f * (3 - 2 * f), q = Math.min(WAVE_ROWS - 2, Math.floor(k)), u = k - q, o = i * WAVE_ROWS + q, n = o + WAVE_ROWS; return ((A[o] * (1 - u) + A[o + 1] * u) * (1 - g) + (A[n] * (1 - u) + A[n + 1] * u) * g) * this.spec.H; }
  push(D: number, t: number, strength = .6) { this.atD = D; this.atT = t; this.hard = strength; this.pushed = true; }
  private place(D: number, t: number, strength: number) {
    const z = zOfD(D, this.t, this.spec), y = this.arc(stageOf(D, this.spec.tunnelLen), t * (WAVE_ROWS - 1)) + this.U.uRun.value.y, R = this.ring;
    const last = ((this.head + POINTS - 1) % POINTS) * 4, far = this.count ? Math.hypot(z - R[last], ((y - R[last + 1] + WRAP * 1.5) % WRAP) - WRAP / 2) : 9e9;
    // the newest place runs along with the board; a new one is set when it is far enough from the one before
    const before = ((this.head + POINTS - 2) % POINTS) * 4, step = this.count > 1 ? Math.hypot(R[last] - R[before], ((R[last + 1] - R[before + 1] + WRAP * 1.5) % WRAP) - WRAP / 2) : 9e9;
    let o = last; if (this.broken || this.count < 2 || (step > .12 * this.spec.H && far > .01)) { o = this.head * 4; this.head = (this.head + 1) % POINTS; this.count = Math.min(POINTS, this.count + 1); }
    R[o] = z; R[o + 1] = ((y % WRAP) + WRAP) % WRAP; R[o + 2] = this.t; R[o + 3] = this.broken ? 0 : Math.max(.2, Math.min(1, strength)); this.broken = false;
  }
  /** Once a frame, after the clock and the water have moved. */
  update(time: number) {
    if (time < this.t) this.clear(); this.t = time; if (this.pushed) { this.place(this.atD, this.atT, this.hard); this.pushed = false; } if (this.count < 2) { this.mesh.visible = false; return; }
    const { H, tunnelLen } = this.spec, R = this.ring, P = this.P, pos = this.pos.array as Float32Array, wk = this.wake.array as Float32Array, run = this.U.uRun.value.y, life = 5.5; let px = 0, py = 0, pz = 0, n = 0;
    for (let i = 0; i < this.count; i++) {
      const o = ((this.head - 1 - i + POINTS * 2) % POINTS) * 4, age = (time - R[o + 2]) / life, z = R[o], D = dOfZ(z, time, this.spec), b = stageOf(D, tunnelLen); if (age > 1) break;
      let a = (((R[o + 1] - run) % WRAP) + WRAP) % WRAP; if (a > 3 * H) a -= WRAP; // metres from the trough, minus = up the face
      let lo = .5 * (WAVE_ROWS - 1), hi = WAVE_ROWS - 1; const top = this.arc(b, lo); for (let q = 0; q < 12; q++) { const m = (lo + hi) / 2; if (this.arc(b, m) < a) lo = m; else hi = m; }
      waveAt(D, hi / (WAVE_ROWS - 1), time, this.spec, P);
      const j = n * 6, w = H > 5 ? 1.5 : 1, wide = (.11 + .62 * Math.sqrt(Math.max(age, 0))) * w, lift = .015 * w + .004 * H, x = P.pos.x + P.normal.x * lift, y = P.pos.y + P.normal.y * lift, zz = P.pos.z + P.normal.z * lift;
      // across the line, on the water: its direction x the water's normal
      let dx = n ? x - px : P.along.x, dy = n ? y - py : P.along.y, dz = n ? zz - pz : P.along.z; if (!n && this.count > 1) { dx = -dx; dy = -dy; dz = -dz; }
      let sx = dy * P.normal.z - dz * P.normal.y, sy = dz * P.normal.x - dx * P.normal.z, sz = dx * P.normal.y - dy * P.normal.x; const l = wide / (Math.hypot(sx, sy, sz) || 1); sx *= l; sy *= l; sz *= l;
      pos[j] = x + sx; pos[j + 1] = y + sy; pos[j + 2] = zz + sz; pos[j + 3] = x - sx; pos[j + 4] = y - sy; pos[j + 5] = zz - sz;
      const k = R[o + 3] * (a < top + .05 * H || b > 3.4 ? 0 : 1) * Math.min(1, (this.count - 1 - i) / 3), q = n * 8;
      wk[q] = -1; wk[q + 4] = 1; wk[q + 1] = wk[q + 5] = age; wk[q + 2] = wk[q + 6] = k; wk[q + 3] = wk[q + 7] = R[o + 2] * 6;
      px = x; py = y; pz = zz; n++;
    }
    this.mesh.geometry.setDrawRange(0, Math.max(0, n - 1) * 6); this.mesh.visible = n > 1; this.pos.needsUpdate = this.wake.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
