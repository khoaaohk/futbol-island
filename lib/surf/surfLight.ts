/** Sun, sky and water colours of the surf page by time of day (linear light). Sky colours = the island's own (comicSky.ts COMIC_SKY, islandLighting.ts): the water mirrors what the dome shows. */
import * as T from 'three';
export type SurfSky = 'day' | 'sunset';
export interface SurfLight {
  /** Towards the sun. Behind the wave and ahead of the rider: the light comes through the lip. */
  sun: [number, number, number];
  /** The way the light goes through the side view of the wave (it may differ from the sun you see: a low sun ahead still lights the lip). */
  through: [number, number];
  sunCol: number; /** = the island's horizon / haze (islandLighting.ts comicPresets2 sky) */ low: number; mid: number; zenith: number; glow: number;
  deep: number; body: number; shallow: number; gem: number; leaf: number; gold: number; reef: number; sand: number; foam: number; foamShade: number;
  land: number; landLit: number; sandLit: number;
  /** Light that reaches the reef (left out = 1; the island's night has less). */ dim?: number;
}
export const SURF_LIGHT: Record<SurfSky, SurfLight> = {
  day: { sun: [-.36, .72, .59], through: [-.46, .5], sunCol: 0xfff3cf, low: 0xbfe6fb, mid: 0x6cbcf5, zenith: 0x1d6fdc, glow: 0xfff6dc,
    deep: 0x07628f, body: 0x12a3c4, gem: 0x0aa9b6, leaf: 0x3fdcc4, gold: 0xc8f7cf, reef: 0x2d7f9a, shallow: 0x72e2f6, sand: 0xe9d6a4, foam: 0xffffff, foamShade: 0x9fd0ea,
    land: 0x2f7d62, landLit: 0x74b765, sandLit: 0xf3dfae },
  sunset: { sun: [.13, .115, .985], through: [-.40, .19], sunCol: 0xffc06a, low: 0xffc48a, mid: 0xf48fa8, zenith: 0x6858c2, glow: 0xffc27a,
    deep: 0x1a4a8c, body: 0x1c86b0, gem: 0x1795a6, leaf: 0x5fc9ae, gold: 0xffc07a, reef: 0x3f62a6, shallow: 0x55c3dc, sand: 0xf0b49a, foam: 0xfff0dc, foamShade: 0xa08fc6,
    land: 0x3f5f78, landLit: 0x9c8468, sandLit: 0xe9a884 },
};
export const surfUniforms = () => ({
  uSun: { value: new T.Vector3() }, uSunCol: { value: new T.Color() }, uLow: { value: new T.Color() }, uMid: { value: new T.Color() }, uZenith: { value: new T.Color() }, uGlow: { value: new T.Color() },
  uDeep: { value: new T.Color() }, uBody: { value: new T.Color() }, uShallow: { value: new T.Color() }, uGem: { value: new T.Color() }, uLeaf: { value: new T.Color() }, uGold: { value: new T.Color() }, uReef: { value: new T.Color() }, uSand: { value: new T.Color() }, uFoam: { value: new T.Color() }, uShade: { value: new T.Color() },
  uFlow: { value: null as T.Texture | null }, uRipple: { value: null as T.Texture | null }, uReefTop: { value: null as T.Texture | null }, uReefBed: { value: null as T.Texture | null },
  /** Depth of the sea floor (m), height of the coral heads (m), size of the big patterns (1, giants 2), lumps of the lip along WRAP. */ uBig: { value: new T.Vector4(1.6, .4, 1, 18) },
  uWaveTab: { value: null as T.Texture | null }, uWaveArc: { value: null as T.Texture | null },
  uLean: { value: 1 }, /** light on the reef */ uDim: { value: 1 },
  /** size of one picture point as an angle (radians): how fine a copy of a picture can be seen */ uPix: { value: .001 },
  /** towards the sun, level */ uSunH: { value: new T.Vector2(0, 1) },
  /** H, tunnelLen, dir, peelSpeed / waveSpeed */ uWave: { value: new T.Vector4() },
  /** seconds; metres the water has run (wrapped); metres along the crest of the breaking point (wrapped); hollow */ uRun: { value: new T.Vector4() },
});
export type SurfUniforms = ReturnType<typeof surfUniforms>;
export function setSurfLight(U: SurfUniforms, sky: SurfSky) {
  const L = SURF_LIGHT[sky]; U.uDim.value = L.dim ?? 1; U.uSun.value.fromArray(L.sun).normalize(); U.uSunH.value.set(L.sun[0], L.sun[2]).normalize();
  for (const [u, c] of [[U.uSunCol, L.sunCol], [U.uLow, L.low], [U.uMid, L.mid], [U.uZenith, L.zenith], [U.uGlow, L.glow], [U.uDeep, L.deep], [U.uBody, L.body], [U.uShallow, L.shallow], [U.uGem, L.gem], [U.uLeaf, L.leaf], [U.uGold, L.gold], [U.uReef, L.reef], [U.uSand, L.sand], [U.uFoam, L.foam], [U.uShade, L.foamShade]] as const) u.value.set(c);
}
/** The sky in one direction, shared by the dome, the far sea and the light on the water. */
export const SKY_GLSL = `uniform vec3 uSun,uSunCol,uLow,uMid,uZenith,uGlow;uniform vec2 uSunH;
vec3 skyAt(vec3 d){float e=max(d.y,0.),s=max(dot(d,uSun),0.);vec3 c=mix(uLow,uMid,smoothstep(0.,.2,e));c=mix(c,uZenith,smoothstep(.1,.8,e));s*=s;s*=s;float az=max(dot(d.xz,uSunH),0.);az*=az;float k=.42*az*az/(1.+e*(5.+e*12.5))+s*(.42*s*s+.14);return c+uGlow*k*max(1.08-c,0.);}
`;
