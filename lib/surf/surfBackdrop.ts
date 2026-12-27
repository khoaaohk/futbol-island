/**
 * The setting, two draws, nothing invented: the island's own sky (colours, clouds, sun and moon of lib/graphics/comicSky.ts, a lighter shader) and the real Futbol
 * Island in the south as a picture of the game taken from the break. To the north there is only the sea.
 */
import * as T from 'three';
import { COMIC_SKY } from '../graphics/comicSky';
import { HORIZON, sunAt, surfTurn, type SurfSky } from './surfLight';
import { CARD } from './surfPictures';

const DOME_VERT = `attribute vec3 aSky;uniform vec2 uSunXZ;varying vec3 vD,vA;
void main(){vD=position;vA=aSky;gl_Position=(projectionMatrix*vec4((viewMatrix*vec4(position,0.)).xyz*100.,1.)).xyww;}`;
/** comicSky.ts's picture for day and sunset, tone for tone, with what stands still taken out of the pixel: bearing and light side come from the corners, the sun's
 *  place from the page, stars only at night, and a pixel without a cloud stops after the read. */
const DOME_FRAG = `precision highp float;uniform vec3 uHorizon,uMidSky,uZenith,uGlow,uTop,uLit,uBodyC,uUnder,uDiscCol;uniform vec4 uSunPl,uFrame;uniform float uTime,uLowGlow,uPix,uTurn;uniform sampler2D uAtlas;varying vec3 vD,vA;
vec3 cloud(vec3 col,vec2 uv,float haze,float side,float w,float show){
 vec4 t=texture2D(uAtlas,uv);if(t.a<=.1-w)return col;/* most of the sky: not even a thin wisp */float l=mix(t.r,t.b,side),wp=clamp(1.-abs(t.g-.25)*16.,0.,1.)*step(t.a-.02,l),ws=w+wp*.4;if(t.a<=.5-ws)return col;
 float a=smoothstep(.5-ws,.5+ws,t.a)*(1.-.4*wp)*show;vec3 c=mix(uBodyC,uLit,smoothstep(.5-w,.5+w,l));c=mix(c,uUnder,smoothstep(.5-w,.5+w,t.g));
 c=mix(c,uTop,clamp(l*16.-5.8,0.,1.)*clamp((.69-t.a)/w,0.,1.)*(1.-wp));return mix(col,mix(c,uHorizon,haze),a);}
void main(){float e=vD.y*inversesqrt(dot(vD,vD)),eu=max(e,0.);vec3 col=mix(mix(uHorizon,uMidSky,smoothstep(0.,.2,eu)),uZenith,smoothstep(.1,.8,eu));
#if NIGHT
 vec4 moon=vec4(0.);vec3 shine=vec3(0.);
 if(uSunPl.w>.5){vec2 q=gl_FragCoord.xy*uFrame.xy+uFrame.zw;float d2=dot(q,q),dm=sqrt(d2);vec2 qa=(q-vec2(-.14,.34))*vec2(1.5,2.5),qb=q-vec2(.36,-.3);shine=uGlow*.26/(1.+d2*.12);
   if(dm<1.1){float ma=clamp(max(1.-dot(qa,qa),1.-dot(qb,qb)*9.)*1.6,0.,1.);moon=vec4(mix(uDiscCol*(1.-ma*vec3(.1,.09,.04)),vec3(1.),clamp(dm*7.-5.9,0.,1.)*.55),clamp((1.-dm)/max(uFrame.y,1e-4)+.5,0.,1.));}}
 if(e>.02){// the game's own stars, in its own directions
  vec3 d=normalize(vD);float c0=cos(uTurn),s0=sin(uTurn);d.xz=vec2(d.x*c0-d.z*s0,d.x*s0+d.z*c0);vec3 p=d*150.,c=floor(p),f=fract(p)-.5;float h=fract(sin(dot(c,vec3(12.99,78.23,37.72)))*43758.55),band=exp(-abs(dot(d,vec3(.52,.3,.8)))*7.);
  col+=vec3(.9,.93,1.)*step(.9955-.004*band,h)*(1.-smoothstep(.05,.2,length(f)))*smoothstep(.02,.16,e)+vec3(.1,.11,.2)*band*.5;}
#else
 if(uSunPl.w>.5){vec2 q=gl_FragCoord.xy*uFrame.xy+uFrame.zw;float d2=dot(q,q);col+=uGlow*dot(1./(1.+d2*vec2(.3,.022)),vec2(.46,.13));if(d2<1.26)col=mix(col,uDiscCol,clamp((1.12-sqrt(d2))*3.2,0.,1.));}
#endif
 if(e>.002&&e<.62){float fw=uPix*(1.-.5*e*e),low=1./(1.+e*(9.+e*40.5));col+=uGlow*(vA.z*low*min(e*20.,1.)*uLowGlow);
  if(e<.298)col=cloud(col,vec2(vA.x*2.+uTime*.00035,e*1.6667),.5*exp(-e*7.),vA.y,max(fw*136.,.012),smoothstep(.002,.02,e));
  if(e>.004)col=cloud(col,vec2(vA.x+uTime*.0007,.5+e*.8065),.2*exp(-e*5.),vA.y,max(fw*55.,.012),smoothstep(.01,.05,e));}
#if NIGHT
 col=mix(col+shine,moon.rgb,moon.a);
#endif
 gl_FragColor=vec4(e<0.?uHorizon:col,1.);}`;

/** The island's sky over the surf, drawn last and only where nothing covers it. `clouds` = the cloud picture (the island's own texture, or the page's download). */
export class SurfSkyDome {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>; private sun = new T.Vector3(1, 0, 0); private u; private view = new T.Vector3();
  /** `clock`: the island sky's own `uTime`. The clouds drift by it: with a clock each they stood in two places while one sea gave way to the other (Dec 26 2026). */
  constructor(pix: { value: number }, clock: { value: number } = { value: 0 }) {
    const V = () => ({ value: new T.Vector3() });
    this.u = { uHorizon: V(), uMidSky: V(), uZenith: V(), uGlow: V(), uTop: V(), uLit: V(), uBodyC: V(), uUnder: V(), uDiscCol: V(), uSunPl: { value: new T.Vector4() }, uFrame: { value: new T.Vector4() }, uSunXZ: { value: new T.Vector2() }, uTime: clock, uTurn: { value: 0 }, uLowGlow: { value: 0 }, uPix: pix, uAtlas: { value: null as T.Texture | null } };
    this.mesh = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ uniforms: this.u, vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, defines: { NIGHT: 0 }, depthWrite: false, side: T.DoubleSide }));
    this.mesh.name = 'sky-dome'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 1e6;
    // a drum up to 45 degrees (the bearing runs evenly along its flat sides), a cone above it
    const N = 72, pos: number[] = [], idx: number[] = []; for (const y of [-.12, .0, 1]) for (let i = 0; i <= N; i++) { const a = -Math.PI + ((i % N) / N) * Math.PI * 2; /* the last corner IS the first: else a hair of light shows between them */ pos.push(Math.cos(a), y, Math.sin(a)); }
    for (let i = 0; i <= N; i++) pos.push(0, 3, 0);
    for (let r = 0; r < 3; r++) for (let i = 0; i < N; i++) { const a = r * (N + 1) + i, b = a + N + 1; idx.push(a, a + 1, b); if (r < 2) idx.push(a + 1, b + 1, b); }
    const g = this.mesh.geometry; g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aSky', new T.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setIndex(idx);
  }
  get clouds() { return this.u.uAtlas.value; } set clouds(t: T.Texture | null) { this.u.uAtlas.value = t; }
  set(sky: SurfSky, dir: 1 | -1) {
    const L = COMIC_SKY[sky], c = new T.Color(), put = (u: { value: T.Vector3 }, hex: string | number) => { c.set(hex as string).getRGB(c, T.SRGBColorSpace); u.value.set(c.r, c.g, c.b); }, u = this.u;
    put(u.uHorizon, HORIZON[sky]); put(u.uMidSky, L.mid); put(u.uZenith, L.zenith); put(u.uGlow, L.glow); put(u.uTop, L.top); put(u.uLit, L.lit); put(u.uBodyC, L.body); put(u.uUnder, L.under); put(u.uDiscCol, L.disc);
    const [x, y, z] = sunAt(sky, dir), h = Math.hypot(x, z), sx = x / h, sz = z / h, turn = surfTurn(dir) / 360; this.sun.set(x, y, z); { const m = this.mesh.material, night = L.stars > .5 ? 1 : 0; if (m.defines.NIGHT !== night) { m.defines.NIGHT = night; m.needsUpdate = true; } } u.uTurn.value = turn * Math.PI * 2; u.uLowGlow.value = L.low; u.uSunPl.value.z = 1 / L.discSize;
    const p = this.mesh.geometry.attributes.position, a = this.mesh.geometry.attributes.aSky as T.BufferAttribute, N = 73;
    for (let i = 0; i < p.count; i++) { const az = -Math.PI + ((i % N) / (N - 1)) * Math.PI * 2, dx = Math.cos(az), dz = Math.sin(az), s = Math.min(1, Math.max(0, (dx * sz - dz * sx + .3) / .6)), f = Math.max(0, dx * sx + dz * sz); a.setXYZ(i, (i % N) / (N - 1) + turn + 1, s * s * (3 - 2 * s), f * f * f); } a.needsUpdate = true;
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

const CARD_VERT = `varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const CARD_FRAG = `precision mediump float;varying highp vec2 vU;uniform sampler2D uLand;
void main(){highp float f=fwidth(vU.y)*${CARD.points}.;vec4 t=texture2D(uLand,vU);float a=clamp((t.a-.5)/clamp(f*.7,.15,1.)+.5,0.,1.);if(a<.02)discard;gl_FragColor=vec4(t.rgb,a);}`;

/** The real island, seen from the break: one bent card with a picture of today's game (surfPictures.ts), at the distance of its nearest beach. Its colours are the
 *  game's own for that time of day, so nothing lights it again. It goes with the camera over the ground, not up and down: a high eye sees more beach. */
export class SurfBackdrop {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>; private u = { uLand: { value: null as T.Texture | null } };
  constructor() {
    const N = 48, R = CARD.far, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) for (const v of [0, 1]) { const a = ((-CARD.wide + (2 * CARD.wide * i) / N) * Math.PI) / 180, e = ((CARD.low + (CARD.high - CARD.low) * v) * Math.PI) / 180; pos.push(Math.sin(a) * R, Math.tan(e) * R + CARD.eye, Math.cos(a) * R); uv.push(i / N, 1 - v); }
    for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, vertexShader: CARD_VERT, fragmentShader: CARD_FRAG, side: T.DoubleSide, alphaToCoverage: true })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.name = 'surf-backdrop'; this.mesh.visible = false;
  }
  get land() { return this.u.uLand.value; }
  set land(t: T.Texture | null) { if (t !== this.land) this.land?.dispose(); this.u.uLand.value = t; this.mesh.visible = !!t; }
  /** The island stays where it is; the wave may come from the other side. */
  setDir(dir: 1 | -1) { this.mesh.rotation.y = (surfTurn(dir) * Math.PI) / 180; }
  dispose() { this.land?.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
