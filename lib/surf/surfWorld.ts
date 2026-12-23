/**
 * The surf world: canvas in, wave out. The page (and the ride) only talk to this file.
 *
 *   const world = createSurfWorld(canvas);
 *   world.onFrame((dt, time) => { world.autoCamera = false; world.camera.position.set(...) });   // before every drawing
 *   world.start();  ...  world.dispose();
 *
 * Place of the water: waveAt / waveFoot in waveShape.ts with world.time and world.spec: exactly what is drawn.
 */
import * as T from 'three';
import { DEFAULT_WAVE, peelZ, waveSpeed, zOfD, type WaveSpec } from './waveShape';
import { SURF_LIGHT, setSurfLight, surfUniforms, type SurfSky } from './surfLight';
import { paintSurf } from './surfPaint';
import { SurfWave, WRAP, type SurfTier } from './surfWave';
import { SurfFoam } from './surfFoam';
import { SurfMist } from './surfMist';
import { SurfTrail, type SurfTrailInput } from './surfTrail';
import { SurfBackdrop, SurfSkyDome } from './surfBackdrop';

export type SurfView = 'beach' | 'chase' | 'tunnel';
export interface SurfOptions { spec?: Partial<WaveSpec>; sky?: SurfSky; view?: SurfView; tier?: SurfTier; phone?: boolean; pixelRatio?: number;
  /** On the island (islandRoom.ts): its renderer (never resized, never thrown away here) and its cloud picture. */ renderer?: T.WebGLRenderer; clouds?: T.Texture | null }
export type SurfFrame = (dt: number, time: number, world: SurfWorld) => void;
export interface SurfWorld {
  readonly renderer: T.WebGLRenderer; readonly scene: T.Scene; readonly camera: T.PerspectiveCamera;
  /** What is drawn now. Change it with setSpec. */
  readonly spec: WaveSpec;
  /** Seconds of the wave's own clock. Set it to jump. */
  time: number;
  /** Speed of the clock: 1, or 0.3 for slow motion, 0 to hold. */
  pace: number;
  sky: SurfSky; view: SurfView;
  /** The slow camera of the page. Set false when the ride moves `camera` itself. */
  autoCamera: boolean;
  readonly tier: SurfTier;
  /** The board's wake: trail.push(D, t, strength) in an onFrame hook while it is on the water, trail.lift() when it leaves it. */
  readonly trail: SurfTrailInput;
  readonly stats: { ms: number; fps: number; worst: number; draws: number; triangles: number; ratio: number };
  setSpec(change: Partial<WaveSpec>): void;
  setSky(sky: SurfSky): void;
  /** Called before every drawing. Returns the way to stop it. */
  onFrame(fn: SurfFrame): () => void;
  /** One step by hand (tests, pictures). */
  step(dt: number): void;
  resize(): void; start(): void; stop(): void; dispose(): void;
}

const isPhone = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

export function createSurfWorld(canvas: HTMLCanvasElement, options: SurfOptions = {}): SurfWorld {
  const phone = options.phone ?? isPhone(), tier: SurfTier = options.tier ?? 0;
  const own = !options.renderer, renderer = options.renderer ?? new T.WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: false, powerPreference: 'low-power' });
  if (own) { renderer.toneMapping = T.NoToneMapping; renderer.info.autoReset = true; }
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(64, 1, .08, 4000), U = surfUniforms(), paint = paintSurf(renderer, tier);
  U.uFlow.value = paint.flow; U.uRipple.value = paint.ripple; U.uReefTop.value = paint.reefTop; U.uReefBed.value = paint.reefBed;
  let spec: WaveSpec = { ...DEFAULT_WAVE, ...options.spec }, sky: SurfSky = options.sky ?? 'day', view: SurfView = options.view ?? 'tunnel';
  setSurfLight(U, sky);
  const wave = new SurfWave(U, tier, spec, SURF_LIGHT[sky].through), foam = new SurfFoam(U, tier, spec), mist = new SurfMist(U, tier, spec), backdrop = new SurfBackdrop(), trail = new SurfTrail(U, spec), dome = new SurfSkyDome(options.clouds);
  camera.layers.enable(1); dome.set(sky, camera); backdrop.setDir(spec.dir);
  backdrop.setSky(sky); scene.add(wave.mesh, foam.group, mist.mesh, trail.mesh, backdrop.mesh, dome.mesh);
  const hooks = new Set<SurfFrame>(), stats = { ms: 0, fps: 0, worst: 0, draws: 0, triangles: 0, ratio: 1 };
  let raf = 0, last = 0, due = 0, running = false, wanted = false, blend = 1;
  const eye = new T.Vector3(), look = new T.Vector3(), eye0 = new T.Vector3(), look0 = new T.Vector3(), q = new T.Vector3();

  /** The page's own slow camera: beside the wave, behind where a surfer would be, inside the tunnel. */
  function autoCamera(dt: number, time: number) {
    const { H, dir } = spec, tall = camera.aspect < 1, s = Math.sin(time * .21), c = Math.cos(time * .16), at = (x: number, y: number, D: number, out: T.Vector3) => out.set(x * H, y * H, zOfD(D, time, spec) - peelZ(time, spec));
    let fov = tall ? 64 : 50; void dir;
    if (view === 'beach') { at(4.6 + .3 * s, .62 + .1 * c, 1.7 + .5 * s, eye); at(.2, .62, -1.5 + .3 * s, look); }
    else if (view === 'chase') { at((tall ? 2.55 : 3.1) + .12 * s, .8 + .06 * c, (tall ? -1.7 : -1.2) + .15 * c, eye); at(.35, .62, tall ? 1.3 : 1.6, look); }
    else { at(.42 + .05 * s, .44 + .04 * c, -3.2 + .3 * s, eye); at(.84, .54, -.6, look); fov = tall ? 78 : 58; }
    blend = Math.min(1, blend + dt * .9); const k = blend * blend * (3 - 2 * blend);
    camera.fov += (fov - camera.fov) * (blend >= 1 ? 1 : k); camera.updateProjectionMatrix();
    q.set(0, 0, peelZ(time, spec));
    camera.position.lerpVectors(eye0, eye, k).add(q); camera.lookAt(look.lerpVectors(look0, look, k).add(q)); look.sub(q);
    if (blend >= 1) { eye0.copy(eye); look0.copy(look); }
  }

  const world: SurfWorld = {
    renderer, scene, camera, time: 0, pace: 1, autoCamera: true, tier, stats, trail,
    get spec() { return spec; },
    get sky() { return sky; }, set sky(v) { world.setSky(v); },
    get view() { return view; }, set view(v) { if (v !== view) { if (blend < 1) { eye0.copy(camera.position); eye0.z -= peelZ(world.time, spec); } view = v; blend = 0; } },
    setSpec(change) { spec = { ...spec, ...change }; wave.setSpec(spec, SURF_LIGHT[sky].through); foam.setSpec(spec); mist.setSpec(spec); trail.setSpec(spec); backdrop.setDir(spec.dir); },
    setSky(v) { sky = v; setSurfLight(U, v); dome.set(v, camera); backdrop.setSky(v); wave.setSpec(spec, SURF_LIGHT[sky].through); },
    onFrame(fn) { hooks.add(fn); return () => hooks.delete(fn); },
    step(dt) {
      const d = Math.min(dt, .1) * world.pace; world.time += d;
      const time = world.time, z = peelZ(time, spec), wrap = (v: number) => ((v % WRAP) + WRAP) % WRAP;
      U.uRun.value.set(time % 3600, wrap(time * waveSpeed(spec.H)), wrap(z), spec.hollow);
      wave.mesh.position.z = foam.group.position.z = mist.mesh.position.z = z;
      if (world.autoCamera) autoCamera(dt, time);
      hooks.forEach(fn => fn(d, time, world));
      backdrop.mesh.position.set(camera.position.x, 0, camera.position.z);
      trail.update(time); dome.update(camera, d);
      renderer.render(scene, camera);
      stats.draws = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles;
    },
    resize() {
      const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
      stats.ratio = options.pixelRatio ?? Math.min(devicePixelRatio || 1, phone ? 1.5 : 2);
      if (own) { renderer.setPixelRatio(stats.ratio); renderer.setSize(w, h, false); } camera.aspect = w / h; camera.updateProjectionMatrix();
    },
    start() { wanted = true; if (running || document.hidden) return; running = true; last = 0; raf = requestAnimationFrame(tick); },
    stop() { wanted = false; halt(); },
    dispose() { world.stop(); document.removeEventListener('visibilitychange', seen); removeEventListener('resize', world.resize); hooks.clear(); wave.dispose(); foam.dispose(); mist.dispose(); trail.dispose(); backdrop.dispose(); dome.dispose(); paint.dispose(); if (own) renderer.dispose(); },
  };
  const halt = () => { running = false; cancelAnimationFrame(raf); };
  const seen = () => { if (document.hidden) halt(); else if (wanted) world.start(); };
  /** 30 pictures a second on phones (the game's own rule), 60 elsewhere. */
  const gap = phone ? 1000 / 30 : 1000 / 60;
  function tick(now: number) {
    if (!running) return; raf = requestAnimationFrame(tick);
    if (last && now < due - 3) return;
    const dt = last ? (now - last) / 1000 : 1 / 60; due = Math.max(now, due + gap) > now + gap ? now + gap : Math.max(now, due) + gap; last = now; stats.worst = Math.max(stats.worst, dt * 1000);
    const a = performance.now(); world.step(dt); stats.ms += (performance.now() - a - stats.ms) * .05; stats.fps += (1 / Math.max(dt, .001) - stats.fps) * .05;
  }
  document.addEventListener('visibilitychange', seen); addEventListener('resize', world.resize);
  camera.fov = 64; world.resize(); { const v = view; view = v; blend = 0; world.autoCamera = true; autoCamera(9, 0); }
  return world;
}
