/**
 * The surf world: canvas in, wave out. The page (and the ride) only talk to this file.
 *
 *   const world = createSurfWorld(canvas);
 *   world.onFrame((dt, time) => { world.autoCamera = false; world.camera.position.set(...) });   // before every drawing
 *   world.start();  ...  world.dispose();
 *
 * start() first gets ready in small pieces (`ready`): pictures painted one by one, shaders built beside the page, the sky and the picture of the island fetched; the first
 * picture is drawn when all of it is there, so nothing pops in. step() by hand works at once (without the sky's clouds until they have come).
 * Inside the island game: hand over its `renderer` and `clouds` (the texture in the comic sky's uAtlas): nothing is fetched or worked out twice.
 * How heavy the water is follows the phone's heat (surfHeat.ts) unless `tier` is given.
 *
 * Place of the water: waveAt / waveFoot in waveShape.ts with world.time and world.spec: exactly what is drawn.
 */
import * as T from 'three';
import { readTimeOfDay, SET_TIME_EVENT } from '../town/fishing/timeOfDay';
import { DEFAULT_WAVE, SET_PATTERN, peelZ, seaOf, setWaveForm, type Sea, waveSpeed, zOfD, type WaveSpec } from './waveShape';
import { isleBank, SURF_LIGHT, setSurfLight, surfUniforms, tintLamps, type SurfSky } from './surfLight';
import { paintSurf } from './surfPaint';
import { SurfWave, WRAP, type SurfTier } from './surfWave';
import { SurfFoam } from './surfFoam';
import { SurfMist } from './surfMist';
import { SurfTrail, type SurfTrailInput } from './surfTrail';
import { SurfBackdrop, SurfSkyDome } from './surfBackdrop';
import { loadPicture, ISLAND_PICTURES, SKY_PICTURE } from './surfPictures';
import { surfHeat } from './surfHeat';

export type SurfView = 'beach' | 'chase' | 'tunnel';
export interface SurfOptions {
  spec?: Partial<WaveSpec>; sky?: SurfSky; view?: SurfView; phone?: boolean; pixelRatio?: number;
  /** Fixed weight of the water: 0 full, 1 fewer triangles and drops, 2 lightest. Left out: the phone's heat decides, also while riding. */
  tier?: SurfTier;
  /** The game's own renderer (then `canvas` is its canvas, and it is not thrown away with the surf world). */
  renderer?: T.WebGLRenderer;
  /** The island's cloud picture, already on that renderer: createComicSky(...).mesh.material.uniforms.uAtlas.value. */
  clouds?: T.Texture | null;
  /** The island sky's own clock (comicSky.ts uTime): one drift for the clouds of both. */
  skyClock?: { value: number };
  /** The island's picture of its sea's ripples (seaSurfText.ts uSfRip): the flat water of the ride moves like the sea you came from. Left out: the ride's own ripples. */
  ripples?: T.Texture | null;
  /** Land on the horizon: 'card' = the picture of the real island (default), 'none' = nothing (the real island is there itself). */
  backdrop?: 'card' | 'none';
  /** Where the pictures are. */
  pictures?: string;
  /** Small pieces of work for later, done while the first picture waits for its shaders (time nobody sees). False = nothing left. */
  spare?: () => boolean;
}
export type SurfFrame = (dt: number, time: number, world: SurfWorld) => void;
export interface SurfWorld {
  readonly renderer: T.WebGLRenderer; readonly scene: T.Scene; readonly camera: T.PerspectiveCamera;
  /** What is drawn now. Change it with setSpec. */
  readonly spec: WaveSpec;
  /** Seconds of the wave's own clock. Set it to jump. */
  time: number;
  /** Speed of the clock: 1, or 0.3 for slow motion, 0 to hold. */
  pace: number;
  /** Day, sunset or night. Left out of the options: the player's own setting, also when it changes. */
  sky: SurfSky; view: SurfView;
  /** The slow camera of the page. Set false when the ride moves `camera` itself. */
  autoCamera: boolean;
  readonly tier: SurfTier;
  setTier(tier: SurfTier): void;
  /** All pictures and shaders are there. */
  readonly ready: Promise<void>;
  /** The waves that come after this one (waveShape.ts Sea; swellAt(x, z, time, spec, sea) is what is drawn). `lag` runs down by itself, `run` and `clock` are filled in each frame. */
  readonly sea: Sea;
  /** The next wave of the sea becomes the wave: call it together with setSpec({ H: sea.heights[0], ... }) and x += the returned gap for everything that floats. `more` = height of the new last one. */
  nextWave(more?: number): number;
  /** A ring on the water at x, z (the wave's frame, like waveAt), strength 0..1: a hand, a board, a landing. The 8 newest are drawn. */
  ripple(x: number, z: number, strength?: number): void;
  /** Moves the reef under the water by x, z metres (over the ground: seaward, along the crest). For the way out from the island, so that its corals lie under those of the island's own bank; then it stays. */
  layReef(x: number, z: number): void;
  /** 0..1: the floor close by looks as the island's bank does (surfLight.ts uShelf). */ shelf(k: number): void;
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
  const phone = options.phone ?? isPhone(), heat = surfHeat(options.tier === undefined && phone && !options.renderer, () => { if (options.tier === undefined) { world.setTier(heat.tier); world.resize(); } }); let tier: SurfTier = options.tier ?? heat.tier;
  const renderer = options.renderer ?? new T.WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: false, powerPreference: 'low-power' });
  const toneMapping = renderer.toneMapping; renderer.toneMapping = T.NoToneMapping; renderer.info.autoReset = true; if (!options.renderer && process.env.NODE_ENV === 'production') renderer.debug.checkShaderErrors = false; // asking for the messages makes the page wait for the graphics chip at each shader's first use
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(64, 1, .08, 4000), U = surfUniforms(), paint = paintSurf(renderer, tier);
  U.uFlow.value = paint.flow; U.uSkin.value = paint.skin; U.uRipple.value = paint.ripple; U.uSeaRip.value = options.ripples && (options.ripples.image as { width?: number } | null)?.width !== 1 /* one grey dot = not painted yet */ ? options.ripples : paint.ripple; U.uReefTop.value = paint.reefTop; U.uReefBed.value = paint.reefBed;
  let spec: WaveSpec = { ...DEFAULT_WAVE, ...options.spec }, sky: SurfSky = options.sky ?? readTimeOfDay(), view: SurfView = options.view ?? 'tunnel';
  setSurfLight(U, sky, spec.dir); let sea = seaOf(spec, 0), ripAt = 0, clock = 0, lamps = '';
  const water = (t: SurfTier) => ({ wave: new SurfWave(U, t, spec, SURF_LIGHT[sky].through), foam: new SurfFoam(U, t, spec), mist: new SurfMist(U, t, spec) });
  let { wave, foam, mist } = water(tier); const backdrop = new SurfBackdrop(), trail = new SurfTrail(U, spec), dome = new SurfSkyDome(U.uPix, options.skyClock);
  dome.set(sky, spec.dir); backdrop.setDir(spec.dir);
  scene.add(wave.mesh, foam.group, mist.mesh, trail.mesh, backdrop.mesh, dome.mesh);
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
    renderer, scene, camera, time: 0, pace: 1, autoCamera: true, stats, trail,
    get tier() { return tier; }, get ready() { return prepare(); },
    get spec() { return spec; },
    get sky() { return sky; }, set sky(v) { world.setSky(v); },
    get view() { return view; }, set view(v) { if (v !== view) { if (blend < 1) { eye0.copy(camera.position); eye0.z -= peelZ(world.time, spec); } view = v; blend = 0; } },
    get sea() { return sea; },
    nextWave(more) { const g = sea.gap; sea.was = spec.H; sea.no++; sea.heights.shift(); sea.heights.push(more ?? spec.H * SET_PATTERN[(sea.no + 8) % 7]); sea.lag = 1; setWaveForm(spec.H, sea.no, clock, 1); return g; },
    ripple(x, z, strength = .5) { U.uRip.value[ripAt].set(x, z, 0, strength); ripAt = (ripAt + 1) % 8; U.uRipN.value = 8; },
    layReef(x, z) { const w = (v: number) => ((v % WRAP) + WRAP) % WRAP; U.uFloorAt.value.set(w(x), w(z)); },
    shelf(k) { U.uShelf.value = k; isleBank(sky, k, U.uIsle.value[0]); },
    setSpec(change) { const was = spec; spec = { ...spec, ...change }; if (spec.H !== was.H || spec.peelSpeed !== was.peelSpeed) { const n = seaOf(spec, 0, sea.no); if (sea.lag > .98) n.heights = sea.heights; n.lag = sea.lag; n.was = sea.was; sea = n; } if (spec.dir !== was.dir) { setSurfLight(U, sky, spec.dir); dome.set(sky, spec.dir); } wave.setSpec(spec, SURF_LIGHT[sky].through); foam.setSpec(spec); mist.setSpec(spec); trail.setSpec(spec); setWaveForm(spec.H, sea.no, clock, sea.lag); backdrop.setDir(spec.dir); },
    setTier(t) {
      if (t === tier) return; tier = t; paint.need(t); const mine = ++swaps;
      // the new water is built beside the old one, which stays until its shaders are there
      const next = water(t), old = { wave, foam, mist }, group = new T.Scene(); group.add(next.wave.mesh, next.foam.group, next.mist.mesh);
      void Promise.all([paint.softly(), renderer.compileAsync(group, camera)]).catch(() => {}).then(() => {
        if (gone || mine !== swaps) { next.wave.dispose(); next.foam.dispose(); next.mist.dispose(); return; }
        U.uReefTop.value = paint.reefTop; next.wave.setSpec(spec, SURF_LIGHT[sky].through); next.foam.setSpec(spec); next.mist.setSpec(spec);
        scene.remove(old.wave.mesh, old.foam.group, old.mist.mesh); scene.add(next.wave.mesh, next.foam.group, next.mist.mesh); ({ wave, foam, mist } = next); old.wave.dispose(); old.foam.dispose(); old.mist.dispose();
      });
    },
    setSky(v) { if (v === sky) return; sky = v; setSurfLight(U, v, spec.dir); dome.set(v, spec.dir); if (made) void island(); wave.setSpec(spec, SURF_LIGHT[sky].through); },
    onFrame(fn) { hooks.add(fn); return () => hooks.delete(fn); },
    step(dt) {
      paint.now(); U.uPix.value = 2 * Math.tan(camera.fov * Math.PI / 360) / renderer.domElement.height;
      const d = Math.min(dt, .1) * world.pace; world.time += d;
      const time = world.time, z = peelZ(time, spec), wrap = (v: number) => ((v % WRAP) + WRAP) % WRAP;
      U.uRun.value.set(time % 3600, wrap(time * waveSpeed(spec.H)), wrap(z), spec.hollow);
      wave.mesh.position.z = foam.group.position.z = mist.mesh.position.z = z;
      if (world.autoCamera) autoCamera(dt, time);
      setWaveForm(spec.H, sea.no, clock + d, sea.lag); // before the ride asks: board, hand and lens stand on what is drawn
      hooks.forEach(fn => fn(d, time, world));
      { // the sea round the wave: the clock and the way over the ground may be the ride's own (it writes uRun)
        const t = U.uRun.value.x, dt = Math.min(.1, Math.max(0, t - clock)); clock = t; if (sea.lag > 0) sea.lag = Math.max(0, sea.lag - dt / 6); sea.clock = t; const ran = ((U.uRun.value.y - sea.run + WRAP * 2.5) % WRAP) - WRAP / 2; sea.run = U.uRun.value.y;
        U.uSea.value.set(sea.gap, sea.no, sea.lag, sea.run); U.uSeaD.value.set(sea.first, sea.each, t, sea.was ?? spec.H); for (let i = 0; i < 8; i++) U.uSet.value[i] = sea.heights[i];
        const g = 2.2, z0 = peelZ(world.time, spec); U.uLens.value.set(Math.round(camera.position.x / g) * g, Math.round(camera.position.z / g) * g - z0);
        let live = 0; for (const r of U.uRip.value) { r.z += dt; r.x -= ran; /* a ring stays on its piece of sea */ if (r.z < 3.2) live = 8; else r.w = 0; } U.uRipN.value = live; }
      backdrop.mesh.position.set(camera.position.x, 0, camera.position.z);
      trail.update(time); camera.updateMatrixWorld(); dome.update(camera, d, renderer.domElement.width, renderer.domElement.height);
      if (lamps !== sky) { lamps = sky; tintLamps(scene, sky); }
      renderer.render(scene, camera);
      stats.draws = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles;
    },
    resize() {
      const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
      stats.ratio = options.pixelRatio ?? Math.min(devicePixelRatio || 1, phone ? heat.ratio : 2);
      renderer.setPixelRatio(stats.ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    },
    start() { wanted = true; void prepare().then(() => { if (!wanted || gone || running || document.hidden) return; running = true; last = 0; raf = requestAnimationFrame(tick); }); },
    stop() { wanted = false; halt(); },
    dispose() { gone = true; world.stop(); heat.dispose(); document.removeEventListener('visibilitychange', seen); removeEventListener('resize', world.resize); if (!options.sky) removeEventListener(SET_TIME_EVENT, retime); hooks.clear(); wave.dispose(); foam.dispose(); mist.dispose(); trail.dispose(); backdrop.dispose(); if (dome.clouds !== options.clouds) dome.clouds?.dispose(); dome.dispose(); paint.dispose(); U.uGlowTab.value.dispose(); if (options.renderer) renderer.toneMapping = toneMapping; else renderer.dispose(); },
  };
  let gone = false, swaps = 0, made: Promise<void> | null = null;
  /** The picture of the island for the time of day in use. */
  async function island() {
    if (options.backdrop === 'none') return; const want = sky, t = await loadPicture((options.pictures ?? '/surf/') + ISLAND_PICTURES[want], true);
    if (t && (gone || want !== sky)) t.dispose(); else if (t) backdrop.land = t;
  }
  /** Everything the first picture needs, in pieces: see the top of the file. A slow line does not keep the wave waiting: after 2.5 s it starts, and the clouds come when they come. */
  function prepare() {
    return made ??= (async () => {
      const at = options.pictures ?? '/surf/'; dome.clouds = options.clouds ?? null;
      const come = Promise.all([options.clouds ? null : loadPicture(at + SKY_PICTURE, false).then(t => { if (t && !gone) { renderer.initTexture(t); dome.clouds = t; } }), island()]);
      await paint.softly().catch(() => {}); if (gone) return;
      await meanwhile(renderer.compileAsync(scene, camera).catch(() => {}));
      if (gone) return; everything();
      await meanwhile(Promise.race([come, new Promise(go => setTimeout(go, 2500))]));
    })();
  }
  /** Waits, and uses the wait for the page's own small work. */
  async function meanwhile(what: Promise<unknown>) {
    let on = true; void what.then(() => { on = false; });
    while (on && !gone && options.spare?.()) await new Promise(go => setTimeout(go, 0));
    await what;
  }
  /** Every shader is used once before the first picture, also of what is hidden now (spray, trail, legs): a phone finishes a shader at its first drawing, and that was in the middle of a ride. One corner point. */
  function everything() {
    const shy: T.Object3D[] = [], cut: T.Object3D[] = []; scene.traverse(o => { if (!o.visible) { shy.push(o); o.visible = true; } if (o.frustumCulled) { cut.push(o); o.frustumCulled = false; } });
    renderer.setScissor(0, 0, 2, 2); renderer.setScissorTest(true);
    try { renderer.render(scene, camera); } finally { renderer.setScissorTest(false); for (const o of shy) o.visible = false; for (const o of cut) o.frustumCulled = true; }
  }
  const halt = () => { running = false; heat.pause(); cancelAnimationFrame(raf); };
  const seen = () => { if (document.hidden) halt(); else if (wanted) world.start(); };
  /** 30 pictures a second on phones (the game's own rule), 60 elsewhere. */
  const slot = phone ? 1000 / 30 : 1000 / 60;
  function tick(now: number) {
    if (!running) return; raf = requestAnimationFrame(tick);
    if (last && now < due - 3) return; const gap = Math.max(slot, heat.gap);
    const dt = last ? (now - last) / 1000 : 1 / 60; due = Math.max(now, due + gap) > now + gap ? now + gap : Math.max(now, due) + gap; last = now; stats.worst = Math.max(stats.worst, dt * 1000);
    const a = performance.now(); world.step(dt); stats.ms += (performance.now() - a - stats.ms) * .05; stats.fps += (1 / Math.max(dt, .001) - stats.fps) * .05; heat.sample(now, dt * 1000 * (slot / gap), performance.now() - a, stats.draws);
  }
  const retime = (e: Event) => { const v = (e as CustomEvent).detail as SurfSky; if (v in SURF_LIGHT) world.setSky(v); }; if (!options.sky) addEventListener(SET_TIME_EVENT, retime);
  document.addEventListener('visibilitychange', seen); addEventListener('resize', world.resize);
  camera.fov = 64; world.resize(); { const v = view; view = v; blend = 0; world.autoCamera = true; autoCamera(9, 0); }
  return world;
}
