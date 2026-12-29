/** Sun, sky and water colours of the surf page by time of day (linear light). Sky colours = the island's own (comicSky.ts COMIC_SKY, islandLighting.ts): the water mirrors what the dome shows. */
import * as T from 'three';
import { waveForm } from './waveShape';
import { COMIC_SKY } from '../graphics/comicSky';
import { ISLAND_DAY, ISLAND_NIGHT, ISLAND_SUNSET } from '../graphics/islandLighting';
import { seaColours } from '../graphics/seaTone';
import type { TimeOfDay } from '../town/fishing/timeOfDay';
/** The player's own Day / Sunset / Night setting. */
export type SurfSky = TimeOfDay;
/** Where the break is on the island and how it lies. Bearings here: 0 = south, + = towards the east, seen from the break. `ahead` = the way the rider goes.
 *  With -108 the waves roll nearly straight at the island (18 degrees off; owner, Dec 23: riding along the shore you look at open sea, not at the island). The island
 *  lies on the beach side, behind the lens; the low sun (bearing -55) stands on the beach side of the tunnel's exit. */
export const SURF_PLACE = { x: 80, z: -430, ahead: -108 } as const;
/** The island's sun and moon stand in one place all day (islandLighting.ts ISLAND_SUN_POSITION -288, 252, 198), only their height differs (comicSky.ts elev). */
export const SUN_BEARING = (Math.atan2(-288, 198) * 180) / Math.PI;
/** Degrees to add to an island bearing to get one of the surf world (0 = +z, + = towards +x = the beach). A wave that breaks the other way still runs to the island. */
export const surfTurn = (dir: 1 | -1) => dir > 0 ? -SURF_PLACE.ahead : 180 + SURF_PLACE.ahead;
export function sunAt(sky: SurfSky, dir: 1 | -1): [number, number, number] { const a = ((SUN_BEARING + surfTurn(dir)) * Math.PI) / 180, e = (COMIC_SKY[sky].elev * Math.PI) / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; }
export interface SurfLight {
  /** The way the light goes through the side view of the wave (it may differ from the sun you see: a low sun ahead still lights the lip). */
  through: [number, number];
  sunCol: number; /** = the island's horizon / haze (islandLighting.ts comicPresets2 sky) */ low: number; mid: number; zenith: number; glow: number;
  deep: number; body: number; shallow: number; gem: number; leaf: number; gold: number; /** the very thinnest water, and the light from the way out high up */ rose: number; foam: number; foamShade: number;
  /** What the light does to the reef's own colours. */ reef: number; /** 0..1: how much of the reef's own colour is lost and how soon the depth takes it. */ calm: number;
}
export const SURF_LIGHT: Record<SurfSky, SurfLight> = {
  day: { through: [-.46, .5], sunCol: 0xffe2a4, low: 0xd6e2d0, mid: 0x62b2d8, zenith: 0x1e68bc, glow: 0xffe2a6,
    deep: 0x085898, body: 0x10a3b7, gem: 0x0aa9b6, leaf: 0x3fdcc4, gold: 0x92f2d2, rose: 0xc2f8ee, shallow: 0x61cfc7, foam: 0xfff6e4, foamShade: 0xaed4d6, reef: 0xffffff, calm: 0 },
  // the main look (the island's own default): a warm path of sun on deep teal and plum, the wall lit through amber and turquoise
  sunset: { through: [-.40, .19], sunCol: 0xffc06a, low: 0xffc48a, mid: 0xf48fa8, zenith: 0x6858c2, glow: 0xffe2a8,
    deep: 0x1f679c, body: 0x22adba, gem: 0x12919c, leaf: 0x5fd0b4, gold: 0xffbe6a, rose: 0xff8f86, shallow: 0x78d2cb, foam: 0xfff0e0, foamShade: 0xa4b6cc, reef: 0xd4dccc, calm: .5 },
  night: { through: [-.40, .30], sunCol: 0xc4cffa, low: 0x28306a, mid: 0x171e58, zenith: 0x090d36, glow: 0xaab8f2,
    deep: 0x103a78, body: 0x1f7cb0, gem: 0x14638f, leaf: 0x3a93b4, gold: 0x7fbede, rose: 0x8fb4ea, shallow: 0x4aa3c8, foam: 0xc9d8f8, foamShade: 0x5a70b4, reef: 0x6a86c8, calm: .75 },
};
/** The wave's own water at night. The flat sea is the island's indigo there and its lit crests are silver blue: with the table's turquoise the wave stood in it like a strip of another sea (Dec 26 2026). The table itself stays, others are tied to it (lib/under/currentLook.ts). */
const WAVE_NIGHT = { deep: 0x0e2f6a, body: 0x1f5f9f, shallow: 0x5790cf, gem: 0x174c8a, leaf: 0x427fbc, gold: 0x8db4ea };
/** What the wave is drawn with at an hour. */
export const waveLight = (sky: SurfSky): SurfLight => sky === 'night' ? { ...SURF_LIGHT.night, ...WAVE_NIGHT } : SURF_LIGHT[sky];
/** The horizon as the island shows it now (islandLighting.ts): the sky over the ride, its haze and what its water mirrors. `low` above is the first download's older number, which the sea's own tables are tied to: at sunset the horizon jumped from orange to yellow as you paddled out (Dec 26 2026). */
export const HORIZON: Record<SurfSky, string> = { day: ISLAND_DAY.sky, sunset: ISLAND_SUNSET.sky, night: ISLAND_NIGHT.sky };
/** One sea: the flat water of the ride has the colours of the island's sea round the surf deck. */
/** The water over the bank: by the deck, a little further out, and how much of the second there is by the deck. */
const banks = new Map<SurfSky, { by: T.Vector3; out: T.Vector3; k: number }>();
/** `shelf` 1 = as the island draws it 15 to 40 m from its deck, where you paddle out (surfLight uShelf). */
export function isleBank(sky: SurfSky, shelf: number, goal: T.Vector3) { const b = banks.get(sky); if (b) goal.copy(b.by).lerp(b.out, b.k + (1 - b.k) * shelf); }
export function isleWater(sky: SurfSky, out: T.Vector3[]) {
  const c = seaColours(sky), bank = T.MathUtils.smoothstep(c[22].z, 5, 26); banks.set(sky, { by: c[21].clone(), out: c[2].clone(), k: bank });
  out[0].copy(c[21]).lerp(c[2], bank); out[1].copy(c[1]); out[2].copy(c[0]); out[3].copy(c[19]); out[4].copy(c[5]); out[5].copy(c[17]).multiplyScalar(.26); out[6].copy(c[13]); out[7].set(c[22].x, c[22].y, c[12].y);
}
const TAB = 256;
const glowTab = () => { const h = new T.DataTexture(new Uint16Array(TAB * 4), TAB, 1, T.RGBAFormat, T.HalfFloatType); h.minFilter = h.magFilter = T.LinearFilter; return h; };
/** Five steps the shader had to take for every point of the wall, taken once: deep, emerald, green, amber, and the sky behind the thinnest water. */
function fillGlow(t: T.DataTexture, L: SurfLight) {
  const c = [L.deep, L.gem, L.leaf, L.gold, L.rose].map(v => new T.Color(v)), d = t.image.data as unknown as Uint16Array, o = new T.Color(), step = [[.03, .34], [.36, .66], [.70, .90], [.86, .97]];
  for (let i = 0; i < TAB; i++) { const thr = Math.exp(-(((i + .5) / TAB) * 6) * .72); o.copy(c[0]); step.forEach(([a, b], k) => o.lerp(c[k + 1], T.MathUtils.smoothstep(thr, a, b) * (k === 3 ? .8 : 1))); [o.r, o.g, o.b, thr].forEach((v, k) => { d[i * 4 + k] = T.DataUtils.toHalfFloat(v); }); }
  t.needsUpdate = true;
}
export const surfUniforms = () => ({
  uSun: { value: new T.Vector3() }, uSunCol: { value: new T.Color() }, uLow: { value: new T.Color() }, uMid: { value: new T.Color() }, uZenith: { value: new T.Color() }, uGlow: { value: new T.Color() },
  uDeep: { value: new T.Color() }, uBody: { value: new T.Color() }, uShallow: { value: new T.Color() }, uGem: { value: new T.Color() }, uLeaf: { value: new T.Color() }, uGold: { value: new T.Color() }, uRose: { value: new T.Color() }, uReef: { value: new T.Color() }, uSand: { value: new T.Color() }, uFoam: { value: new T.Color() }, uShade: { value: new T.Color() },
  /** colour of the light that comes through 0 .. 6 metres of water; A = its share */ uGlowTab: { value: glowTab() },
  uFlow: { value: null as T.Texture | null }, uSkin: { value: null as T.Texture | null }, uRipple: { value: null as T.Texture | null }, /** the ripples of flat water: the island's own picture where there is an island, else the one above */ uSeaRip: { value: null as T.Texture | null }, uReefTop: { value: null as T.Texture | null }, uReefBed: { value: null as T.Texture | null },
  /** Depth of the sea floor (m), height of the coral heads (m), size of the big patterns (1, giants 2), lumps of the lip along WRAP. */ uBig: { value: new T.Vector4(1.6, .4, 1, 18) },
  /** m the floor is moved, so that its corals lie where those of the island's bank lie as you paddle out (islandRoom.ts) */ uFloorAt: { value: new T.Vector2() },
  /** 1 = the floor close by is drawn as the island draws its bank round the deck: even sand, a soft net of light; it goes over into the surf's own while you wait out there (islandRoom.ts) */ uShelf: { value: 0 },
  uWaveTab: { value: null as T.Texture | null }, uWaveArc: { value: null as T.Texture | null },
  uLean: { value: 1 },
  /** How far the lens stands inside the tunnel, 0 to 1. */
  uTube: { value: 0 },
  /** the open sea (waveShape.ts Sea): gap, no, lag, run | first, each, clock, was | heights */ uSea: { value: new T.Vector4(40, 0, 0, 0) }, uSeaD: { value: new T.Vector4(40, 40, 0, 1) }, uSet: { value: [1, 1, 1, 1, 1, 1, 1, 1] },
  /** the lens in the wave's frame, x and z from the breaking point */ uLens: { value: new T.Vector2() },
  /** who lies on the water here: x, y, z, metres the water stands back from the board (surfWave.ts) */ uNear: { value: [0, 1, 2].map(() => new T.Vector4(0, -99, 0, 0)) },
  /** rings on the water: x, z (world), age, strength; how many */ uRip: { value: Array.from({ length: 8 }, () => new T.Vector4(0, 0, 9, 0)) }, uRipN: { value: 0 },
  uCalm: { value: 0 },
  /** the island's sea at this hour (lib/graphics/seaTone.ts), for all water that lies flat: over the bank, further out, the deep; the sky it mirrors low and high; a lit crest; the air far out;
   *  7 = how much sky lies on level water, on a ripple that turns to the light, and how soon the air closes in */ uIsle: { value: Array.from({ length: 8 }, () => new T.Vector3()) },
  /** size of one picture point as an angle (radians): how fine a copy of a picture can be seen */ uPix: { value: .001 },
  /** towards the sun, level */ uSunH: { value: new T.Vector2(0, 1) },
  /** the lumps of the wave (waveShape.ts waveForm): six vec4, one shared list */ uForm: { value: waveForm.u },
  /** H, tunnelLen, dir, peelSpeed / waveSpeed */ uWave: { value: new T.Vector4() },
  /** seconds; metres the water has run (wrapped); metres along the crest of the breaking point (wrapped); hollow */ uRun: { value: new T.Vector4() },
});
export type SurfUniforms = ReturnType<typeof surfUniforms>;
export function setSurfLight(U: SurfUniforms, sky: SurfSky, dir: 1 | -1) {
  const L = waveLight(sky), sun = sunAt(sky, dir); U.uSun.value.fromArray(sun); U.uCalm.value = L.calm; U.uSunH.value.set(sun[0], sun[2]).normalize(); fillGlow(U.uGlowTab.value, L); isleWater(sky, U.uIsle.value);
  for (const [u, c] of [[U.uSunCol, L.sunCol], [U.uLow, HORIZON[sky]], [U.uMid, L.mid], [U.uZenith, L.zenith], [U.uGlow, L.glow], [U.uDeep, L.deep], [U.uBody, L.body], [U.uShallow, L.shallow], [U.uGem, L.gem], [U.uLeaf, L.leaf], [U.uGold, L.gold], [U.uRose, L.rose], [U.uReef, L.reef], [U.uFoam, L.foam], [U.uShade, L.foamShade]] as const) u.value.set(c);
}
/** The sky in one direction, shared by the dome, the far sea and the light on the water. */
export const SKY_GLSL = `uniform vec3 uSun,uSunCol,uLow,uMid,uZenith,uGlow;uniform vec2 uSunH;
vec3 skyAt(vec3 d){float e=max(d.y,0.);vec3 c=mix(mix(uLow,uMid,smoothstep(0.,.2,e)),uZenith,smoothstep(.1,.8,e));vec2 k=max(vec2(dot(d.xz,uSunH),dot(d,uSun)),0.);k*=k;k*=k;return c+uGlow*(.42*k.x/(1.+e*(5.+e*12.5))+k.y*(.42*k.y*k.y+.14))*max(1.08-c,0.);}
`;

/** The lamps that light the surfer and the friends, for the time of day: as they were by day, warm at sunset, half and blue at night. Works both ways. */
export function tintLamps(scene: T.Object3D, sky: SurfSky) {
  scene.traverse(o => { const l = o as T.Light; if (!l.isLight) return; const was = (l.userData.day ??= { i: l.intensity, c: l.color.clone() }) as { i: number; c: T.Color }; l.intensity = was.i; l.color.copy(was.c);
    if (sky === 'night') { l.intensity *= .62; l.color.lerp(new T.Color(.45, .55, 1), .5); } else if (sky === 'sunset') l.color.lerp(new T.Color(1, .72, .5), l instanceof T.DirectionalLight ? .45 : .18); });
}
