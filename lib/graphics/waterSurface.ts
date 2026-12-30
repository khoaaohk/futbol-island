import {SEA_SURF} from './seaSurf';
import {REEF_ON} from '../town/water/reefSwitch';
import {vehiclesOn} from './vehicleSwitch';
import {BOAT_RING_GLSL,BOAT_RING_SLOTS,BOAT_RING_UNIFORMS} from './boatSwell';
import * as T from 'three';
import {DIVE_SLOTS,DIVE_BLOB_MAX,diveBlobParams} from '../town/water/diveSpots';
import {SHOAL_HEART_D,SHOAL_OPAQUE_D,WATER_Y} from './waterTokens';
import {stepGroundTime} from './groundTint';
import {SWIM_FX} from './swimFx';
import {gfxFlag} from './gfxFlags';
import {sunHighlightGlsl,ggxA2} from './sunHighlight';
import {skyOn} from './skySwitch';
import {comicOn,comicSeaMode,urlSearch} from './comicLook';
import {isProductionHost} from '../dev/debugHooks';
import {ISLAND_SEA_UNIFORMS,islandSeaOcean,islandSeaOn,setSeaSky,stepIslandSea} from './islandSea';
/** The dive patch's blob test (diveSpots.ts diveBlobR, same formula): q < 1 inside; q > 1 past the widest reach skips the atan. */
// Oct 20 2026 (user: "look more like the shore where it's see through", "blend in more on the edges"): the patch's look reaches past
// the dive blob (q < 1, where Dive shows) and dissolves over a wide noise-broken band out to q = DIVE_SHOAL.fade, so the quick reject
// reaches DIVE_BLOB_MAX x fade (q is meaningful there; 2 = far).
/** The see-through shoal look: the soft edge's start / end (in blob q, 1 = the dive outline), how much the edge noise moves it, the
 *  ocean's alpha at the shoal's heart (blended program only; the shore window is .14-.42) and the opaque-path tint strength. */
export const DIVE_SHOAL={inner:.25,fade:1.32,wobble:.34,heart:SHOAL_HEART_D} as const;
/** View elevation (degrees) over a shoal: fully see-through above [0], opaque water (the shoal's colour only) below [1]. */
export const DIVE_GRAZE=[12,4] as const;
/** The see-through test: the view ray carried `depth` m under the surface must land inside the preview (blob fraction `cover`). */
export const DIVE_SEE={depth:6,cover:[1.35,1.9] as const} as const;
const WATER_LEVEL_GLSL=WATER_Y.toFixed(2);
/** Oct 20 2026 (user: "shallow places in the middle of dark ocean"): a shoal is drawn as the shore's own shallows. Its heart reads as
 *  water DIVE_SHOAL.heart m off a beach, and the open sea's distance eases back in through the soft band (the same palette, depth
 *  tint, light net and see-through alpha as the shore window). Shared with divePreview.ts so the seabed under it agrees. */
export const diveShoreD=(d:number,k:number)=>d+(DIVE_SHOAL.heart-d)*k;
const DIVE_GLSL=`uniform vec4 uDiveSpots[${DIVE_SLOTS}];uniform vec3 uDiveTint[${DIVE_SLOTS}];uniform vec4 uDiveBlob[${DIVE_SLOTS}];uniform float uDiveClear[${DIVE_SLOTS}];
float diveBlobQ(vec2 xz,int i){vec4 sp=uDiveSpots[i];vec2 d=xz-sp.xy;float l=length(d);if(l>sp.z*${(DIVE_BLOB_MAX*DIVE_SHOAL.fade).toFixed(2)})return 2.;
 vec4 b=uDiveBlob[i];float a=atan(d.y,d.x);return l/(sp.z*(1.+b.x*sin(2.*a+b.w)+b.y*sin(3.*a+1.7*b.w+1.)+b.z*sin(5.*a+2.3*b.w+2.)));}
`;

/**
 * Animated water, shared by the island ocean, the island-wide shoreline (lib/graphics/islandShore.ts) and the fishing shoreline
 * (Oct 12 2026, "animate the water so it's moving and washing ashore", then "tier B" island-wide: docs/performance-guide.md
 * "Island-wide moving water").
 *
 * Stylised, in the existing draws: no render targets per frame, no reflection/refraction, no extra passes. Everything runs off ONE
 * time uniform that only advances when the island renders a frame (world.updateWater, already gated by `active`, reduced motion,
 * the governor's "slow" state and the heat tier's static ambience), so a sleeping or capped island costs nothing more.
 *
 * - The ocean (one plane, island-wide) samples its painted ripple tile once (phones) or twice in two directions and speeds
 *   (desktop), and reads ONE whole-island signed distance-to-shore texture (`uIsleTex`, baked once at load by islandShore.ts):
 *   a sand-to-turquoise-to-teal depth gradient, Animal Crossing-style ripple lines drifting toward every beach, whitecaps close in
 *   light streaks and, as an accent, sun glitter (WATER_GLIMMER_GLSL).
 * - While fishing, a sharper local field round the spot (`uShoreTex` in `uShoreBox`, lib/town/fishing/shoreWater.ts) overrides the
 *   island field inside its box (blended over the box's edge), and the fishing strip takes over from the island strip there.
 *
 * Detail (uniform set by Town each frame, no recompiles): 2 = desktop (two ripple layers, sparkle, swash), 1 = phone (one ripple
 * layer, swash, no sparkle), 0 = the cheap still path (reduced motion, the governor's "slow" state, heat tiers 3–4): one ripple
 * read + the field read, the depth gradient and a soft static foam line; the clock is held too, so the image is static.
 */
export const SWASH_PERIOD=5.6,SWELL_LENGTH=5.5;
/**
 * Sea state (Nov 11 2026, owner: "have the water not all be uniform, and crashes at different angles and speeds. All of this can't
 * increase heat"; docs/performance-guide.md "Sea state"). Paid for by moving work to the vertex shader (the ocean is two triangles,
 * the shore strip a 1 m grid) and by cheaper per-wave hashing, so the per-fragment cost on phones went DOWN
 * (tests/water-tropical-cost.cjs).
 * - swell: the direction the long swell travels (world xz, unit) and how far it skews the shore crests (`skew`: crests move along
 *   -shoreNormal + skew x swell, i.e. down the shore-distance gradient, straight at every coast; the small skew only staggers the
 *   phase along the coast, a few degrees at most, so the shoreline never pulses all at once). skewV = -swell x skew / SWELL_LENGTH.
 * - trains: two open-sea swell trains crossing (~70° apart, different lengths and speeds), drawn as soft light / dark bands whose
 *   height follows the wind field. Their angular speeds are whole cycles per WATER_WRAP (seamless at the clock's wrap).
 */
const SEA_SWELL=[-.55,-.835] as const,SEA_SKEW=.06;// Nov 11 2026 owner: crests "hitting the island straight on": was .35 (a visible slant)
export const SEA_STATE={swell:SEA_SWELL,skew:SEA_SKEW,skewV:[-SEA_SWELL[0]*SEA_SKEW/SWELL_LENGTH,-SEA_SWELL[1]*SEA_SKEW/SWELL_LENGTH] as const,
 trains:[{length:24,dir:[-.55,-.835],cycles:529},{length:15.5,dir:[-.968,.25],cycles:724}] as const} as const;
/**
 * Wave sets (Oct 26 2026, shore foam pass: "irregular period, a bigger set every few waves"). The swash clock (in waves) is the
 * plain t / SWASH_PERIOD warped by a slow sine, so wave gaps drift between ~4.5 s and ~7.5 s (never backwards: the warp's rate is
 * under the base rate). Its period is WATER_WRAP / 112 = 31.25 s, so the wrap stays seamless. Computed ONCE per frame on the CPU
 * (uSwashClock): every shader reading it saves its own divide. `waveSet(ci)` in SHORE_GLSL makes every seventh-ish wave a set.
 */
export const SWASH_WARP={amp:.22,period:31.25,setEvery:7,setBoost:.34} as const;
export function swashClock(t:number){return t/SWASH_PERIOD+SWASH_WARP.amp*Math.sin(t*2*Math.PI/SWASH_WARP.period);}
/** The clock wraps here: a whole number of swash cycles (625) and of every scroll (all rates are multiples of 1/500 per second), so the wrap never jumps. */
export const WATER_WRAP=3500;
const empty=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1);empty.needsUpdate=true;
/**
 * The sea's look, shared with Stadium Park's pond (Nov 13 2026, owner: "tie it to the ocean so the water is the same colour"):
 * the ocean material's base (world.ts oceanMat) and the shader's water colours (the lagoon turquoise at the waterline, the clear
 * aqua over the first metres, the open sea's deep blue, the ripple tile's tint). The pond's water (pondWater.ts) is built from the
 * same numbers and the same ripple texture on the same clock, so a change here changes both.
 */
// Nov 24 2026: emissive '#185a94' -> '#245a86' (less saturated; it also carried the deep blue into the night sea).
// Nov 25 2026 (owner shot 99: "the water near the shore is way too different than the outer ocean. what we had before was better"):
// the day sea is back to its Nov 23 colours (emissive '#185a94', SEA_TINT below); the Nov 24 night tint stays.
export const SEA_WATER_LOOK={color:'#368eb3',emissive:'#185a94',emissiveIntensity:.3,roughness:.52,metalness:.02} as const;
// Nov 24 2026 (owner: day "looks too saturated"): the three sea colours moved ~25 % toward their own grey (same brightness), so the
// sea reads natural rather than neon. Was lagoon [.04,.62,.7], aqua [.02,.44,.64], deep [.015,.2,.47]. Constants only.
export const SEA_TINT={lagoon:[.04,.62,.7],aqua:[.02,.44,.64],deep:[.015,.2,.47],rippleTint:[.855,.913,1]} as const;// Nov 25: restored (see SEA_WATER_LOOK)
/**
 * Clear shallows (Nov 25 2026, owner: "make the water near the shore more transparent so you can see the sand more like a real
 * ocean ... it should feel like it's fading more naturally", "crystal clear beachy caribbean waters"). The sea had an opaque
 * saturated band by the sand (the lagoon turquoise over the skirt and the first 3 m, a plateau), then a quick step into the teal.
 * Now ONE long ramp from the drawn waterline: clear water over sand at the edge (`sand`: the beach's own colour seen through a
 * little water, slightly cooled; the weight is seaSandW below: sandMix x exp(-d / sandFall)), a luminous pale turquoise
 * (`shallow`) over the first metres, easing into the open sea's own colour by `reach` m (was 24), where it IS the open-sea colour
 * (weight 0: no line where the ramp ends). The light net now starts at the waterline instead of 1.5 m out.
 * Colour only, from the shore distance both programs already have: no depth texture, no render target, no extra draw. The ocean
 * plane stays opaque where it was; the shore strip (islandShore.ts, already a blended mesh) is thinner over the sand skirt, so the
 * real sand (and its ripples) shows through the first metres. The sand term is mixed in AFTER the night tint (sand under a
 * hand's depth of water is lit like the beach beside it, not tinted like the sea).
 * Cost: the ocean keeps two smoothsteps and two mixes for its depth colour (tests/ground-shader-cost.cjs, water-tropical-cost.cjs).
 */
export const SEA_SHALLOWS={shallow:[.13,.68,.76],sand:[.78,.72,.52],sandFall:5,sandMix:.9,from:1,reach:40,mix:.9} as const;
const v3=(c:readonly number[])=>`vec3(${c.map(v=>v.toFixed(3)).join(',')})`;
export const SEA_GLSL={lagoon:v3(SEA_TINT.lagoon),aqua:v3(SEA_TINT.aqua),deep:v3(SEA_TINT.deep),rippleTint:v3(SEA_TINT.rippleTint),shallow:v3(SEA_SHALLOWS.shallow),shoreSand:v3(SEA_SHALLOWS.sand)} as const;
/** The sand's weight at drawn-waterline distance d (GLSL `seaSandW`, in SHORE_GLSL: shared by the ocean, the shore strip, the clear
 *  window's seabed and the swim disc's floor so every path draws the same shore). sandMix x exp(-d / sandFall): a long tail (Nov 25 2026,
 *  owner from the jetpack at sunset: "the sand is still harsh"; the (1 - d / 9 m)^2 before it was gone by 5 m and read as an edge from
 *  above): .60 at 2 m, .33 at 5 m, .12 at 10 m, .045 at 15 m, nothing by 30 m; it starts falling at the very edge (no flat band). */
export const seaSandW=(d:number)=>Math.min(1,SEA_SHALLOWS.sandMix*Math.exp(-d/SEA_SHALLOWS.sandFall));
/** The ripple tile's scale on the ocean (texture repeat 44 per 1400 m of UV: waterRipples.ts, world.ts) per world metre, and its drift. */
export const SEA_RIPPLE_PER_M=44/1400;
export const WATER_UNIFORMS={
 uWaterTime:{value:0},
 /** Waves elapsed (swashClock(uWaterTime)), set with the clock. */uSwashClock:{value:0},
 /** 0..2, see above. */uWaterDetail:{value:2},
 /** Night water tint (Nov 10 2026): mix(1, (.38,.5,.72), k) with k = 0 day, .35 sunset, 1 night, so the sea sinks toward a moonlit
  *  blue. Set once per time-of-day change (setWaterNight from world.ts updateTrafficSignals), never per frame; one multiply in the
  *  ocean, the shoreline strip and the sea-veil (seaVeil.ts). */uWaterNight:{value:new T.Vector3(1,1,1)},
 /** 0..1 sun glitter + shallow caustic light near the camera (tropical water, Oct 26 2026; docs/TROPICAL_WATER_OCT26.md): 1 cool,
  *  0 at heat tier >= 2, the governor's "slow" state, Battery saver and reduced motion (the still water path draws none anyway).
  *  Set by setSunGlitter once per frame (Town); the shaders skip the work on a uniform branch when it is 0. */uSunGlitter:{value:1},
 /** 0..1 strength of the shore effects (fades in/out with a fishing session). */uShore:{value:0},
 uShoreTex:{value:empty as T.Texture},
 /** World rect of the shore texture: minX, minZ, sizeX, sizeZ. */uShoreBox:{value:new T.Vector4(0,0,1,1)},
 /** Direction toward the sun (world). */uSunDir:{value:new T.Vector3(-288,252,198).normalize()},
 /** Whole-island shore field (islandShore.ts), its world rect (minX, minZ, sizeX, sizeZ) and 1 once baked. */
 uIsleTex:{value:empty as T.Texture},uIsleBox:{value:new T.Vector4(0,0,1,1)},uIsle:{value:0},
 /** Diving spots (water P2, lib/town/water/diveSpots.ts): per slot (x, z, radius, strength 0 = off) and the patch colour. Written
  *  once when the island is built (setDiveSpots); the ocean tints a soft lighter disc there. Ocean only (not SHORE_GLSL). */
 uDiveSpots:{value:Array.from({length:DIVE_SLOTS},()=>new T.Vector4(0,0,1,0))},uDiveTint:{value:Array.from({length:DIVE_SLOTS},()=>new T.Color())},uDiveBlob:{value:Array.from({length:DIVE_SLOTS},()=>new T.Vector4())},
 /** Per slot 0..1: how see-through the shoal is (lib/graphics/divePreview.ts eases it while its seabed preview draws; blended program only). */
 uDiveClear:{value:Array.from({length:DIVE_SLOTS},()=>0)},
};
/** Light the diving spots' patches on the ocean: one write per slot, at build time only (never per frame). Unused slots are off. */
export function setDiveSpots(spots:readonly {x:number;z:number;radius:number;blob:number;tint:string}[]){
 for(let i=0;i<DIVE_SLOTS;i++){const s=spots[i];if(s){WATER_UNIFORMS.uDiveSpots.value[i].set(s.x,s.z,s.radius,1);WATER_UNIFORMS.uDiveTint.value[i].set(s.tint);WATER_UNIFORMS.uDiveBlob.value[i].fromArray(diveBlobParams(s.blob));}else WATER_UNIFORMS.uDiveSpots.value[i].w=0;}
}
/** Advance the shared water clock. Call once per rendered frame; `still` (reduced motion, static-ambience heat tiers) holds it. */
export function stepWaterTime(dt:number,still:boolean){stepGroundTime(dt,still);/* cloud shadows, <= 10 Hz (groundTint.ts) */if(!still&&dt>0){const t=WATER_UNIFORMS.uWaterTime.value=(WATER_UNIFORMS.uWaterTime.value+Math.min(dt,.05))%WATER_WRAP;WATER_UNIFORMS.uSwashClock.value=swashClock(t);if(islandSeaOn())stepIslandSea(Math.min(dt,.05));}SEA_SURF.m?.stepSeaSurf(dt);}
// Nov 24 2026 (warmer night): (.38,.5,.72) -> (.9,.55,.4). The day sea has almost no red, so the old blue-heavy multiply left a vivid
// electric blue at night; weighting red up and blue down gives a calm slate teal (deep sea) and a soft lit teal (shallows) at about the
// same brightness (deep-sea luminance .096 -> .098), the lamps and the warm sand reading against it. The same one multiply.
export const WATER_NIGHT_TINT=[.9,.55,.4] as const;
export function setWaterNight(mode:string){setSeaSky(mode);SEA_SURF.m?.setSeaSurf(mode);const k=mode==='night'?1:mode==='sunset'?.35:0,[r,g,b]=WATER_NIGHT_TINT;WATER_UNIFORMS.uWaterNight.value.set(1+(r-1)*k,1+(g-1)*k,1+(b-1)*k);}
export function setWaterDetail(level:number){WATER_UNIFORMS.uWaterDetail.value=level;}
/** Glitter / shallow caustics gate (uSunGlitter): off when hot (tier >= 2), slow, in Battery saver or with reduced motion. */
export function sunGlitterLevel(tier:number,saver:boolean,slow:boolean,reduced:boolean){return saver||slow||reduced||tier>=2?0:1;}
export function setSunGlitter(level:number){WATER_UNIFORMS.uSunGlitter.value=level;}
export function setIsleField(texture:T.Texture|null,box:T.Vector4|null){
 WATER_UNIFORMS.uIsleTex.value=texture??empty;if(box)WATER_UNIFORMS.uIsleBox.value.copy(box);WATER_UNIFORMS.uIsle.value=texture?1:0;
}
export function setShore(texture:T.Texture|null,box:T.Vector4|null,strength:number){
 WATER_UNIFORMS.uShoreTex.value=texture??empty;if(box)WATER_UNIFORMS.uShoreBox.value.copy(box);WATER_UNIFORMS.uShore.value=texture?strength:0;
}

/** GLSL shared by the ocean and the shoreline strip. `shoreSample(xz)` returns (signed distance m, noise, noise, beach 1 / hard edge 0). */
/* In the shader text below (kept out of it: such notes went to every player):
 * - 0 outside the box, rising to 1 a little inside it (no hard edge where the box ends).
 * - The whole-island field: (signed distance m, noise, noise, beach). Outside its rect (or before the bake) it reads as open sea.
 * - The field the ocean uses: the island's, with the sharper fishing field blended in over its box while fishing.
 * - Swell phase at signed distance d: crests where fract == 0, travelling toward the shore (d decreasing) once per wave (uSwashClock). Nov 11 2026 sea state: plus swellSkew(xz), so each coast's crests arrive at its own angle and peel along the beach.
 * - Wave ci's size factor: 1, or up to 1+setBoost for the two waves of a set every ~setEvery waves (the set's start drifts). */
export const SHORE_GLSL=/* glsl */`
uniform float uWaterTime,uSwashClock,uWaterDetail,uShore,uIsle;uniform vec3 uWaterNight;uniform sampler2D uShoreTex,uIsleTex;uniform vec4 uShoreBox,uIsleBox;uniform vec3 uSunDir;
const float SWASH_P=${SWASH_PERIOD.toFixed(2)},SWELL_L=${SWELL_LENGTH.toFixed(2)};const vec2 SWELL_SKEW_V=vec2(${SEA_STATE.skewV.map(v=>v.toFixed(5)).join(',')});
float seaSandW(float d){return exp(d*${(-1/SEA_SHALLOWS.sandFall).toFixed(4)})*${SEA_SHALLOWS.sandMix.toFixed(2)};}// no clamp: d < 0 is land (the plane is hidden there), within a metre of it the weight is under 1.1
vec4 shoreSample(vec2 xz){return texture2D(uShoreTex,clamp((xz-uShoreBox.xy)/uShoreBox.zw,0.,1.));}
float shoreEdge(vec2 xz){vec2 uv=(xz-uShoreBox.xy)/uShoreBox.zw;return smoothstep(0.,.14,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));}
float waterHash(float n){return fract(sin(n*127.1)*43758.5453);}
vec4 isleSample(vec2 xz){vec2 uv=(xz-uIsleBox.xy)/uIsleBox.zw;vec4 s=texture2D(uIsleTex,clamp(uv,0.,1.));
 float inside=uIsle*smoothstep(0.,.03,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));return mix(vec4(40.,.5,.5,1.),s,inside);}
vec4 waterField(vec2 xz){vec4 s=isleSample(xz);if(uShore>0.){float k=uShore*shoreEdge(xz);if(k>0.)s=mix(s,shoreSample(xz),k);}return s;}
float swellSkew(vec2 xz){return dot(xz,SWELL_SKEW_V);}
float swellPhase(float d,float alongNoise,vec2 xz){return fract(d/SWELL_L+uSwashClock+alongNoise*.35+swellSkew(xz));}
float waveSet(float ci){float s=fract(ci/${SWASH_WARP.setEvery.toFixed(1)}+.31*waterHash(floor(ci/${SWASH_WARP.setEvery.toFixed(1)})));return 1.+${SWASH_WARP.setBoost.toFixed(2)}*smoothstep(.6,.76,s)*(1.-smoothstep(.9,1.,s));}
`;

/** Ground counts as land where it stands above this (m over WATER_Y = −0.42): the ocean plane (−0.43) meets it right there, so the
 *  shore fields' zero line is the waterline actually drawn (Oct 12 2026 seam fix; it was +0.03, 0.2–0.35 m up the slopes). */
export const SHORE_LAND_LIFT=-.008;
/** The waterline drawn on beaches (beach waves, Oct 12 2026): the edge of the flat sand, where the skirt starts sloping into the sea.
 *  Ground counts as sea for it when it is low (under SHORE_VIS_LIFT over the water) and slopes like a skirt (a rise per metre in
 *  SHORE_VIS_SLOPE): the main coast's skirt (0.27 m/m from 0.3 m), Coral Cay's (0.12 from 0.31), the sandbars' (0.16 from 0.37) and
 *  the causeway banks' (0.2 from 0.4). Flat sand stays land however low (West Cove's beach is 0.24 m over the water), and so do rocks.
 *  The island strip paints the skirt as shallow water, and the foam laps from its top. */
export const SHORE_VIS_LIFT=.34,SHORE_VIS_SLOPE=[.07,.45] as const;
/** Ground this high (decks, kerbs, piers, rocks, walls: 0.4 m over the water) is never draped by a shore strip. */
export const SHORE_HIGH=.4;
/** 1 where the ground is not beach: high (decks, kerbs, piers, walls) or steep (rocks and boulders: over 0.45 m rise per metre
 *  to a neighbour). Gentle slopes (the coast's and the cay's skirts, the causeway banks, the pier's armour) stay 0. */
export function shoreRough(lift:Float32Array,n:number,rows:number,cell:number){
 const rough=new Uint8Array(n*rows);shoreRoughRows(lift,n,rows,cell,rough,0,rows);return rough;
}
/** shoreRough for rows [z0,z1) into `rough` (lag_shore: the island bake in slices). */
export function shoreRoughRows(lift:Float32Array,n:number,rows:number,cell:number,rough:Uint8Array,z0:number,z1:number){
 const at=(x:number,z:number)=>Math.max(0,lift[z*n+x]);
 for(let z=z0;z<z1;z++)for(let x=0;x<n;x++){const h=at(x,z);if(h>SHORE_HIGH){rough[z*n+x]=1;continue;}if(h<=.02)continue;
  let rise=0;if(x>0)rise=Math.max(rise,Math.abs(h-at(x-1,z)));if(x<n-1)rise=Math.max(rise,Math.abs(h-at(x+1,z)));if(z>0)rise=Math.max(rise,Math.abs(h-at(x,z-1)));if(z<rows-1)rise=Math.max(rise,Math.abs(h-at(x,z+1)));
  if(rise/cell>.45)rough[z*n+x]=1;}
}
/**
 * Where a shore-strip vertex sits (seam fix, Oct 12 2026). `lift` (height over the water, m), `sdf` (signed distance, + at sea)
 * and `rough` (shoreRough) are n×rows grids; returns [y, lift for the shader, open]. Water: just over the ocean. Beach (sand,
 * gentle slopes): draped 2 cm over it. Rough ground (a deck, a pier, a kerb, a rock): the strip never climbs it (that drew a
 * see-through ramp in front of every deck face and a tent over rocks): round a rock on the sand it stays at the sand's height,
 * anywhere near the water it stays at the water, hidden underneath, and its shader lift is high so its land colour fades out.
 * `open` is 1 where no rough ground is within `reach` cells: only there may the strip be pulled forward and drawn opaque across
 * the waterline (SHORE_PULL_GLSL), so rocks and pier piles keep their own crisp edge in the water instead of being swallowed.
 */
export function shoreDrape(lift:Float32Array,sdf:Float32Array,rough:Uint8Array,n:number,rows:number,x:number,z:number,waterY:number,stripY:number,reach:number):[number,number,number]{
 const k=z*n+x,h=Math.max(0,lift[k]);let low=Infinity,open=1,wet=false,nextToRough=false;
 for(let dz=-reach;dz<=reach;dz++)for(let dx=-reach;dx<=reach;dx++){const xx=x+dx,zz=z+dz;if(xx<0||zz<0||xx>=n||zz>=rows)continue;const i=zz*n+xx,l=Math.max(0,lift[i]);
  if(rough[i])open=0;if(l<=.02)wet=true;if(Math.abs(dx)<=1&&Math.abs(dz)<=1){if(rough[i])nextToRough=true;else low=Math.min(low,l);}}
 if(sdf[k]>0)return [stripY,h,open];
 if(!rough[k])return wet&&nextToRough?[stripY,SHORE_HIGH+.05,0]:[waterY+h+.02,h,open];
 return !wet&&low>.02&&low<=SHORE_HIGH?[waterY+low+.02,low,0]:[stripY,SHORE_HIGH+.05,0];
}
/** Vertex GLSL for the shore strips: pull the strip toward the camera along the view ray (depth only: nothing moves on screen) by
 *  up to 0.3 m at the waterline and 0.15 m up the beach, so ground poking a few cm through the draped strip (slope creases, the
 *  cay's skirt facets) can no longer cut zig-zag teeth into it; the water's own alpha draws the edge instead. Call after
 *  project_vertex with the vertex's signed shore distance and its `open` flag (shoreDrape: 0 near rocks, decks and piers). */
export const SHORE_PULL_GLSL=/* glsl */`
void shorePull(vec4 mv,float d,float open){float k=open*mix(.15,.3,smoothstep(-1.5,-.3,d))*(1.-smoothstep(.6,1.6,d));gl_Position=projectionMatrix*vec4(mv.xyz*(1.-k/max(length(mv.xyz),1.)),1.);}
`;

/**
 * The swimmer's clear disc (lib/graphics/swimClear.ts, Oct 19 2026, docs/water-look-research.md §4): within SWIM_CLEAR.radius of
 * `uSwimXZ` the ocean's alpha falls to SWIM_CLEAR.minAlpha (soft over the last SWIM_CLEAR.edge m), scaled by the eased strength
 * `uSwimClear`. It is read only by the blended program swimClear switches to while swimming; the normal (opaque) program never
 * runs it, so the sea is exactly today's whenever nobody swims.
 */
// Oct 19 2026 (deep-sea circle): wider, softer disc; out past the shallows (shore distance 7-20 m) it only thins to deepAlpha, so the
// quad under it never reads as a pale patch on the dark sea (swimClear.ts darkens the quad with depth too).
export const SWIM_CLEAR={radius:9.5,edge:5.5,minAlpha:.32,deepAlpha:.86,diveAlpha:.36} as const;
// Diving (uSwimDive 0..1, swimClear.ts eases it with the dive): out in deep water the disc clears down to SWIM_CLEAR.diveAlpha so the
// submerged body reads (not a faint shape under a bubble ring); same radius and soft edge.
export const SWIM_CLEAR_UNIFORMS={uSwimClear:{value:0},uSwimXZ:{value:new T.Vector2()},uSwimDive:{value:0}};
const SWIM_CLEAR_GLSL=/* glsl */`
uniform float uSwimClear,uSwimDive;uniform vec2 uSwimXZ;
// Nov 17 2026: the disc mask m = uSwimClear x (1 - smoothstep(radius - edge, radius, distance to the swimmer)) is computed ONCE by the
// caller and shared with the streak line below it (they were two distance() + two identical smoothsteps per sea pixel).
float swimClearAlpha(float m,float d){float a=mix(${SWIM_CLEAR.minAlpha.toFixed(2)},mix(${SWIM_CLEAR.deepAlpha.toFixed(2)},${SWIM_CLEAR.diveAlpha.toFixed(2)},uSwimDive),smoothstep(7.,20.,d));
 return 1.-m*(1.-a);}
`;
/**
 * Swim rings and wake drawn in the sea (lib/graphics/swimFx.ts, Nov 17 2026; they replace the six blended ring meshes).
 * uSwimFx = (bounds centre x, z, bounds radius squared, wake strength); z 0 = nothing live = the whole block is one skipped
 * uniform branch. uSwimRing[i] = (x, z, radius now, strength now), aged on the CPU. uSwimWake = (swimmer x, z, direction to the
 * tail / wake length). swimFx() returns (foam 0.., signed swell: + crest, - trough); `n` 0..1 is the ripple tile's value at the
 * pixel (already fetched: no new read), which wobbles the rings and breaks the foam.
 */
export const SWIM_FX_UNIFORMS={uSwimRing:{value:Array.from({length:SWIM_FX.rings},()=>new T.Vector4())},uSwimWake:{value:new T.Vector4()},uSwimFx:{value:new T.Vector4()}};
export const SWIM_FX_GLSL=/* glsl */`
uniform vec4 uSwimRing[${SWIM_FX.rings}],uSwimWake,uSwimFx;
vec2 swimFx(vec2 xz,float n){
 vec2 p=xz+(n-.5)*.22;float sw=0.,foam=0.;
 for(int i=0;i<${SWIM_FX.rings};i++){vec4 r=uSwimRing[i];float q=clamp((distance(p,r.xy)-r.z)*${(1/SWIM_FX.width).toFixed(2)},-1.,1.);sw+=r.w*q*(1.-q*q);}
 sw*=2.6;
 if(uSwimFx.w>0.){vec2 w=p-uSwimWake.xy;float a=dot(w,uSwimWake.zw),t=clamp(a,0.,1.),e=abs(w.x*uSwimWake.w-w.y*uSwimWake.z)-t*${SWIM_FX.wakeHalf.toFixed(2)};
  float f=1.-t;foam=uSwimFx.w*smoothstep(0.,.06,a)*(max(0.,1.-abs(e)/(.03+.1*t))*(1.-t*t)*(1.+.6*n)+step(e,0.)*f*f*(.3+1.3*n));}
 return vec2(foam+max(sw,0.),sw);}
`;
/**
 * The clear water window (lib/town/water/clearWindow.ts, Oct 19 2026, docs/water-look-research.md §3): round the player
 * (`uClearWin` x, z), only over the shallows of the shore field (drawn-waterline distance CLEAR_WIN.band), the ocean's alpha drops
 * so the seabed, coral and sharks under it show, fading back to opaque over the last CLEAR_WIN.fade of its radius (no edge). Centre .xy (the point the camera looks at), strength in .z
 * (eased; 0 = the window is off), radius in .w (m, set per heat tier and camera height). ONE vec4 uniform. Like the swim disc, only the blended program runs it.
 */
export const CLEAR_WIN={radius:35,fade:.3,band:[16,26] as const,alpha:[.2,.42] as const} as const;// Oct 19 2026 audit: .16/.5 -> .14/.42, the coral colour reads through; Oct 26 2026 tropical water: .2 at the edge (the lagoon turquoise reads over the tan sand, not olive)
/**
 * Low-frequency world noise (two octaves, ~90 m and ~140 m, domain-warped sines; GLSL `clearWinW` is the same formula) that
 * gently varies the clear band's outer edge: `clearWinK` scales the shore distance (0.85 = a long smooth bay about 5 m wider,
 * 1.2 = about 5 m narrower; no jagged or patchy edge). The coral scatter (clearWindow.ts) uses the same functions, so coral and the clear water agree.
 */
export function clearWinNoise(x:number,z:number,s1=.07,s2=.045,o=31){
 const w=(a:number,b:number)=>.5+.5*Math.sin(a+1.7*Math.sin(b*.8))*Math.sin(b*1.2+1.7*Math.sin(a*.7));
 const n=w(x*s1,z*s1)*.62+w(x*s2+o,z*s2+o*.55)*.38;return Math.min(1,Math.max(0,(n-.5)*1.9+.5));}
export const clearWinK=(x:number,z:number)=>.85+.35*clearWinNoise(x,z);
export const CLEAR_WIN_UNIFORMS={uClearWin:{value:new T.Vector4(0,0,0,0)}};
/* In the shader text below (kept out of it: such notes went to every player):
 * - The shore distance as the window sees it: scaled by the low-frequency noise so the band's edge meanders (bays and hugging stretches).
 * - 1 - how see-through the window is here (d = drawn-waterline distance, + at sea). */
export const CLEAR_WIN_GLSL=/* glsl */`
uniform vec4 uClearWin;
float clearWinW(vec2 p,float s1,float s2,float o){vec2 a=p*s1,b=p*s2+vec2(o,o*.55);
 float n1=.5+.5*sin(a.x+1.7*sin(a.y*.8))*sin(a.y*1.2+1.7*sin(a.x*.7)),n2=.5+.5*sin(b.x+1.7*sin(b.y*.8))*sin(b.y*1.2+1.7*sin(b.x*.7));
 return clamp((n1*.62+n2*.38-.5)*1.9+.5,0.,1.);}
float clearWinD(vec2 xz,float d){float n=clearWinW(xz,.07,.045,31.);return d>0.?d*(.85+.35*n):d;}
float clearWinMask(vec2 xz,float d0){if(uClearWin.z<=0.)return 0.;float r=distance(xz,uClearWin.xy),d=clearWinD(xz,d0);
 return uClearWin.z*(1.-smoothstep(uClearWin.w*${(1-CLEAR_WIN.fade).toFixed(2)},uClearWin.w,r))*(1.-smoothstep(${CLEAR_WIN.band[0].toFixed(1)},${CLEAR_WIN.band[1].toFixed(1)},d))*smoothstep(-.6,.4,d0);}
float clearWinAlpha(float m,float d){return mix(1.,mix(${CLEAR_WIN.alpha[0].toFixed(2)},${CLEAR_WIN.alpha[1].toFixed(2)},smoothstep(1.,${CLEAR_WIN.band[0].toFixed(1)},d)),m);}
`;
/**
 * Surface glimmer (Oct 19 2026, "what about the glimmer on top of the water?" then "more like the light streaks you can see in
 * the water", the Tide Bound reference; docs/performance-guide.md "Surface light streaks").
 * - Light streaks (the main look, Oct 19 2026 retune): a sparse caustic net of thin pale lines round ~6 m cells (waterRibbon:
 *   drifting Voronoi edges, ALU only; earlier lozenge ribbons and a warped-sine net both read as thick stripes from high up). Bent by the field and sea noise so they never line up, drifting slowly sideways. Desktop: two layers at two
 *   sizes and headings; phone and the still path (heat tiers 3-4, reduced motion, governor slow): one layer, the still path
 *   faint and static (the clock is held). A diffuse tint, not glare, strongest within ~100 m of the camera's look point (from
 *   viewMatrix), soft right under the camera, out of the foam, none on land, a little brighter toward the sun's reflection.
 *   Over the clear window the alpha rises on them so they sit ON the water above the coral (not over the swim disc).
 * - Glitter: a very light accent of sun specks (one cell layer, ALU only, a 0.33-0.8 s flash each, >= ~1.3 px and faded out
 *   before the cells get small, so no aliasing), coloured by the sun light (directionalLights[0] = colour x intensity from
 *   islandLighting's time of day): warm white by day, honey at sunset, moon-pale and ~a quarter as bright at night.
 */
/* In the shader text below (kept out of it: such notes went to every player):
 * - Two hashes for the price of ~one (tropical water, Oct 26 2026: the net's cells used two glimHash calls each, 18 per layer).
 * - Sun-reflection weight, a wide lobe for a steep (jetpack) camera so it never vanishes.
 * - One layer of the caustic net (q: world, turned; sc: size): a sparse web of thin pale lines round ~6 m cells (x sc), like sunlight on a pool floor: the edges of a drifting Voronoi net (9 hashes, ALU only), bent by a slow warp and the field / sea noise n. Lines ~0.27 m wide (never under ~1.5 px: they widen and fade with the pixel footprint), each stretch breathing in and out on its own, so most of the water stays clear and the coral / sand read through.
 * - Sun glitter (tropical water, Oct 26 2026, owner: "more light on the water showing sparkles", docs/TROPICAL_WATER_OCT26.md). Replaces the blinking specks removed on Oct 20 ("remove those blinking glimmer"): each speck now swells in and out on a smooth cosine (0.3-0.65 Hz, far under the 3 Hz flash limit; nothing pops); none on the still path (reduced motion, heat tiers 3-4). One cell layer (~0.55 m cells, ONE hash, ALU only), denser and brighter toward the sun's reflection (lobe), in drifting clumps, coloured by the sun light. Only called inside the light net's near-camera branch, on a uniform gate (uSunGlitter: off at heat tier >= 2 / Battery saver), and it fades out before a speck's core gets under ~1.5 px (pxm: pixel footprint, m), so far away it costs nothing and on a low-res screen one compare. */
export const WATER_GLIMMER_GLSL=/* glsl */`
uniform float uSunGlitter;
float glimHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 glimHash2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float waterSunLobe(vec2 xz){vec3 v=normalize(vec3(xz.x,-.43,xz.y)-cameraPosition);float r=max(dot(vec3(v.x,-v.y,v.z),uSunDir),0.);
 return mix(.35+.65*r*r*r,.7+.3*r,smoothstep(.7,.95,-v.y));}
float waterRibbon(vec2 q,float n,float t,float sc,float pxm){
 // Oct 19 2026 (user, "Tide Bound" caustic reference; the warped-sine net read as thick parallel stripes from the jetpack).
 float cs=sc*2.1;vec2 p=q/cs;p+=.18*vec2(sin(p.y*2.1+t*.6+n*3.),sin(p.x*1.9-t*.5-n*3.));
 // Nov 11 2026: the per-cell drift t*(.3+.3h)+2πh is .3t + h(.3t+2π), and o+.5-f is o + (.5-f): the loop-invariant parts are
 // taken out of the 9-cell loop (same values, ~36 ALU fewer per fragment).
 vec2 c=floor(p),f=.5-(p-c);float d1=8.,d2=8.,ta=.3*t,tb=ta+6.2832;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),h=glimHash2(c+o);
  vec2 r=o+f+.38*sin(ta+h*tb);float e=dot(r,r);if(e<d1){d2=d1;d1=e;}else d2=min(d2,e);}
 float w=.034+1.5*pxm/cs;// pxm: the pixel footprint (m), taken outside any branch
 return (1.-smoothstep(0.,w,sqrt(d2)-sqrt(d1)))*min(1.,.045/w*1.6)*(.3+.7*smoothstep(-.4,.9,sin(t*.7+p.x*2.3-p.y*1.7+n*4.)));}
vec3 waterGlitter(vec2 xz,float pxm,float lobe,float clump){
 #if NUM_DIR_LIGHTS>0
 if(uWaterDetail<.5)return vec3(0.);// the still path (reduced motion, heat tiers 3-4, governor slow): no glitter
 float k=uSunGlitter*(1.-smoothstep(.055,.11,pxm));if(k<=0.)return vec3(0.);
 vec2 p=xz*1.8+uWaterTime*vec2(.05,.021),c=floor(p),f=p-c;float h=glimHash(c);if(h>(.008+.3*lobe*lobe)*smoothstep(.3,.75,clump)*1.5)return vec3(0.);
 float h2=fract(h*61.7+.13),h3=fract(h*23.3+.37),tw=.5-.5*cos(6.2832*(uWaterTime*(.3+.35*h2)+h3)),r=min(max(.6,12.*pxm),.95);
 // A sharp core with a little four-point cross (a glint of sun, not a bubble), clustered in drifting patches (clump: the sea noise + ripple tile),
 // white-gold whatever the sun's tint.
 vec2 o=f-.25-.5*vec2(h2,h3);float l=length(o),g=1.-smoothstep(0.,r*.22,l)+.7*(1.-smoothstep(0.,r*r*.01,abs(o.x*o.y)))*(1.-smoothstep(r*.08,r*.75,l));
 vec3 sunL=directionalLights[0].color*.333;return mix(vec3(dot(sunL,vec3(.3,.59,.11))),sunL,.2)*(g*tw*tw*k*(.55+1.*lobe));
 #else
 return vec3(0.);
 #endif
}
`;
/**
 * The ocean's vertex work (Nov 11 2026 sea state). The ocean is ONE plane of two triangles, so anything linear in the world position
 * or depending only on the camera / clock is computed at its 4 vertices and interpolated exactly, instead of per fragment:
 * - vSeaA: the two swell trains' phases (x, y; clock term wrapped to one turn), the shore swell's skew (z, swellSkew) and the
 *   sea-state strength by camera height (w: 1 below ~12 m, easing to .4 by ~60 m; owner Nov 11 2026: "more subtle when flying
 *   from above"), so from the jetpack the swell and crest lines are a hint and they come in smoothly as the camera descends.
 * - vSeaCam: the point the camera looks at on the water (xy, the view ray through the screen centre), the camera height H (z) and
 *   the light net's camera-height factor (w).
 * - vDiveHit: the dive see-through test point (the view ray carried DIVE_SEE.depth m under the surface).
 */
const OCEAN_VERT_GLSL=/* glsl */`
uniform float uWaterTime;varying vec2 vWaterXZ,vDiveHit;varying vec4 vSeaA,vSeaCam;const vec2 SWELL_SKEW_V=vec2(${SEA_STATE.skewV.map(v=>v.toFixed(5)).join(',')});
void oceanVaryings(vec2 p){float t=uWaterTime;
 ${SEA_STATE.trains.map((tr,i)=>`const vec2 K${i}=vec2(${tr.dir.map(v=>(v*2*Math.PI/tr.length).toFixed(5)).join(',')});const float W${i}=${(2*Math.PI*tr.cycles/WATER_WRAP).toFixed(6)};`).join('')}
 vec3 fw=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);float h=cameraPosition.y+.43,H=max(h,8.);
 vSeaA=vec4(dot(p,K0)-mod(t*W0,6.2831853),dot(p,K1)-mod(t*W1,6.2831853),dot(p,SWELL_SKEW_V),mix(1.,.4,smoothstep(12.,60.,h)));
 vSeaCam=vec4(cameraPosition.xz+fw.xz*(max(h,1.)/max(-fw.y,.15)),H,mix(.8,1.,smoothstep(7.,18.,h))*mix(1.,.6,smoothstep(20.,60.,H)));
 vDiveHit=p+(p-cameraPosition.xz)*(${DIVE_SEE.depth.toFixed(1)}/max(cameraPosition.y-(${WATER_LEVEL_GLSL}),.05));}
`;
/** Patch the island ocean material (MeshStandardMaterial with the ripple tile as `map`). Safe to call once per material. */
/**
 * The far sea (Nov 26 2026, owner shot 129: "make the ocean more visually appealing instead of being so flat"; with the sky dome,
 * lib/graphics/skyDome.ts; `?sky=0` compiles none of it). Only from ~40 m out (the approved clear shallows, the swash, the swim
 * view and the reef window are untouched: everything is weighted by (1 - nearK) and the camera distance):
 *  - albedo (SKY_SEA_ALBEDO): broad deep blue-green patches and lighter shoal streaks (two warped sines, ~300 m), long low swell
 *    bands (~40 m, drifting on uWaterTime, faded out before a band gets under ~2 px: no shimmer);
 *  - after the fog (SKY_SEA_FAR, the same sRGB space as the fog and the dome's horizon): a slightly deeper band at 120-260 m, then
 *    the haze lightening into the horizon colour, and the glitter road toward the sun's azimuth (the sun's / moon's colour from the
 *    dome, uSkyGlow): a soft road on every tier, its moving sparkle only where the sea's glitter runs (uSunGlitter: off at heat
 *    tier >= 2, Battery saver, slow, reduced motion). ~45 ALU on far-sea pixels, no texture reads.
 */
export const SKY_SEA_UNIFORMS={uSkyGlow:{value:new T.Vector3(1,.85,.65)}};
/** The dome hands its glow colour (sRGB) over once; the uniform then follows it by reference. */
export function setSkySeaGlow(v:T.Vector3){SKY_SEA_UNIFORMS.uSkyGlow.value=v;}
const SKY_SEA_ALBEDO=/* glsl */`
     {float fr=smoothstep(40.,150.,distance(vWaterXZ,cameraPosition.xz))*(1.-nearK);
      if(fr>0.){vec2 q=vWaterXZ;float pn=sin(q.x*.0071+1.3*sin(q.y*.0053))*sin(q.y*.0064+1.1*sin(q.x*.0047+uWaterTime*.004));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.2,.3),fr*smoothstep(.15,.85,pn)*.5);// deep blue-green patches
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.1,.46,.52),fr*smoothstep(.5,.95,-pn)*.28);// lighter shoal streaks
       float sb=sin(dot(q,vec2(.096,.128))+1.4*sin(q.x*.011+q.y*.006)-uWaterTime*.5);
       diffuseColor.rgb*=1.+fr*.1*sb*(1.-smoothstep(1.2,4.,pxS));}}`;
const SKY_SEA_FAR=/* glsl */`
    {vec3 dv=vec3(vWaterXZ.x,${WATER_LEVEL_GLSL},vWaterXZ.y)-cameraPosition;float dist=length(dv),skyPx=max(length(dFdx(vWaterXZ)),length(dFdy(vWaterXZ)));// footprint outside the branch (derivatives)
     if(dist>60.){vec2 sa=normalize(uSunDir.xz);float az=max(dot(dv.xz/max(length(dv.xz),1e-3),sa),0.),hz=smoothstep(230.,480.,dist);
      gl_FragColor.rgb*=1.-.07*smoothstep(110.,250.,dist)*(1.-hz);// a deeper band before the haze
      float road=pow(az,36.)*smoothstep(60.,220.,dist)*(1.-hz*.6);
      float sp=.55;if(uSunGlitter>0.&&uWaterDetail>.5){vec2 q=vWaterXZ;float w=sin(q.x*.9+uWaterTime*1.9+sin(q.y*.7))*sin(q.y*1.1-uWaterTime*1.5+sin(q.x*.6));
       sp=mix(.55,.35+smoothstep(.55,.95,w)*1.1,1.-smoothstep(.25,1.,skyPx));}
      gl_FragColor.rgb+=uSkyGlow*road*.32*sp;
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,hz*.5);}}`;
/**
 * REJECTED DRAFT (owner, Nov 27, shot 260: "the ocean looks terrible with no details"); only with `?look=comic&sea=comic`, kept as the
 * starting point for the redesign (docs: ROLLOUT-1.md stage 2). The comic look's sea (rollout stage 1, Nov 27 2026; owner: flat saturated blue / teal fields in depth bands, long
 * painted highlight streaks that drift, a clean white foam line, a simple stylised sparkle, no reflections). It REPLACES the live
 * surface maths between the dive-shoal set-up and the swim rings in the ocean program (comicOcean below cuts the live block out):
 * no ripple-tile reads, no wind field, no swell trains, no light net, no GGX sun lobe. Kept: the shore field read, dive shoals / the
 * clear window / swimming (their alpha code follows unchanged), the boats' rings, the night tint, the far glitter road and haze.
 *  - Three flat bands by distance from shore (the edges wander on the field's noise): pale aqua over the sand, turquoise, deep blue.
 *  - A second, inner foam line that laps with the swash clock (the shore strip keeps the waterline's own foam).
 *  - Streaks: thin horizontal dashes in world space, a per-row hash for length and speed; fade before they get under ~1.5 px.
 *  - Sparkle: four-point glints on a cell hash near the camera, on the sun-glitter gate (off on the still path / hot tiers).
 * Cost: tests/comic-look.cjs prints the live and comic ALU / reads for the same paths.
 */
export const COMIC_SEA={aqua:[.36,.86,.84],turquoise:[.07,.62,.8],deep:[.035,.36,.74],streak:[.74,.94,.99],bands:[2.2,9.,34.]} as const;
const COMIC_OCEAN=(rings:boolean)=>{const C=COMIC_SEA,v=(a:readonly number[])=>`vec3(${a.join(',')})`;return /* glsl */`
    float wp=0.,rough=1.,seaN=.5;
    {vec2 wq=vWaterXZ*.11;seaN=.5+.5*sin(wq.x+1.7*sin(wq.y*.8))*sin(wq.y*1.2+1.7*sin(wq.x*.7));
     float db=dd+(seaN-.5)*2.4*smoothstep(1.,8.,dd)+(s.g-.5)*1.6,ew=fwidth(db)*.8+.04;
     vec3 c=mix(${v(C.aqua)},${v(C.turquoise)},smoothstep(${C.bands[1].toFixed(1)}-ew,${C.bands[1].toFixed(1)}+ew,db));
     c=mix(c,${v(C.deep)},smoothstep(${C.bands[2].toFixed(1)}-ew*2.,${C.bands[2].toFixed(1)}+ew*2.,db));
     c=mix(mix(${v(C.aqua)},vec3(.93,.9,.72),.38),c,smoothstep(${C.bands[0].toFixed(1)}-ew,${C.bands[0].toFixed(1)}+ew,db));// the sand showing through at the edge
     diffuseColor.rgb=c;${rings?BOAT_RING_GLSL:''}
     diffuseColor.rgb*=uWaterNight;
     if(uWaterDetail>.5){
      // painted streaks: rows 1.8 m apart, dashes of a hashed length drifting along x
      vec2 q=vec2(vWaterXZ.x*.05+uWaterTime*.035,vWaterXZ.y*.55+seaN*.6);float row=floor(q.y),hh=fract(sin(row*12.9898)*43758.5453),x=fract(q.x*(.55+.9*hh)+hh*7.3);
      waterStreak=step(x,.16+.3*hh)*step(.66,fract(hh*13.7))*(1.-smoothstep(.1,.16,abs(fract(q.y)-.5)))*(1.-smoothstep(.45,1.5,pxS))*smoothstep(3.,9.,dd);
      diffuseColor.rgb=mix(diffuseColor.rgb,${v(C.streak)}*uWaterNight,waterStreak*.6);
      // the inner foam line: laps in and out with the swash, broken by the field's noise
      float lap=2.1+.7*sin(uSwashClock*6.2832+s.g*5.),fw=fwidth(d)*1.2+.05;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.)*uWaterNight,(1.-smoothstep(.13,.13+fw,abs(d-lap)))*step(.42,s.b+.3*seaN)*.9);}
     if(uSunGlitter>0.&&uWaterDetail>.5){vec2 g=vWaterXZ*.55,f=abs(fract(g)-.5);float h=fract(sin(dot(floor(g),vec2(12.99,78.23)))*43758.5);
      waterGlim=vec3(1.,.98,.9)*(step(.975,h)*step(.5,sin(uWaterTime*2.2+h*90.))*(1.-smoothstep(.02,.2,min(f.x,f.y)+.35*max(f.x,f.y)))*(1.-smoothstep(.35,.9,pxS))*smoothstep(2.,6.,dd));}
    }`;};
/**
 * The comic sea, redesign (Nov 27 2026 night; owner notes with shot 260: "clear see-through shallows showing sand, rocks, colourful coral
 * and fish; a smooth depth gradient; varied thin white wave lines that follow the coast and drift; overlapping foam scallops at the
 * shore; a sun glint path"). `?look=comic&sea=comic2` (comicLook.ts comicSeaMode). Like the draft it REPLACES the live surface block:
 * no ripple-tile reads, no wind field, no swell trains, no caustic net, no GGX lobe. Kept: the shore field read, dive shoals, the
 * clear window / swimming alpha (the REAL seabed still shows there: the painted one fades out inside the window), boat rings, the
 * night tint, the far glitter road and haze.
 *  - Depth: one smooth ramp aqua -> turquoise -> deep blue on the distance from shore, its contours wandering on the sea noise.
 *  - Painted shallows (out to ~20 m, fading with depth): pale sand with rocks and pink / orange / violet coral heads (one hashed
 *    two-lobe blob per 2.4 m cell, two flat tones each) and small fish swimming in rows (a body and a tail, mirrored into pairs),
 *    all seen through a gentle refraction wobble.
 *  - Wave lines: thin white contour lines of the shore distance, broken into varied lengths per line, moving in with the swash
 *    clock; past the shore field, sparse wavy dashes on the sea noise. Fade before they get under ~1.5 px.
 *  - Foam: a solid scalloped front that laps in and out, and a second translucent sheet with a white lace rim behind it.
 *  - Glints: short horizontal diamonds on a cell hash, dense along the sun's reflection, on the sun-glitter gate.
 * Cost: tests/comic-look.cjs prints the live and comic2 ALU / texture reads.
 */
export const COMIC_SEA2={sand:[.93,.86,.66],rock:[.3,.34,.5],rockL:[.47,.5,.66],pink:[.95,.42,.55],orange:[.98,.58,.26],violet:[.6,.44,.86],fish:[.04,.2,.38],fishO:[.98,.5,.16],clearFall:.15} as const;
const COMIC_OCEAN2=(rings:boolean,sky=false)=>{const C=COMIC_SEA,B=COMIC_SEA2,v=(a:readonly number[])=>`vec3(${a.join(',')})`;return /* glsl */`
    float wp=0.,rough=1.,seaN=.5;
    {vec2 wq=vWaterXZ*.11;seaN=.5+.5*sin(wq.x+1.7*sin(wq.y*.8))*sin(wq.y*1.2+1.7*sin(wq.x*.7));
     float fwD=fwidth(d),det=step(.5,uWaterDetail),farK=1.-smoothstep(.5,1.6,pxS);
     // comic2 depth ramp
     float dn=dd+(seaN-.5)*3.*smoothstep(2.,14.,dd);
     vec3 c=mix(${v(C.aqua)},${v(C.turquoise)},smoothstep(2.,20.,dn));c=mix(c,${v(C.deep)},smoothstep(18.,70.,dn));
     c*=1.+.06*sin(vWaterXZ.x*.021+1.5*sin(vWaterXZ.y*.017))*smoothstep(20.,60.,dd);
     // wave lines (contours of the shore distance; then open-sea dashes)
     float cyc=d*.36+uSwashClock*.5+s.g*1.1+seaN*.4,wi=floor(cyc),lw=fwidth(cyc);
     float lines=(1.-smoothstep(.05,.05+lw*1.2,abs(fract(cyc)-.5)))*smoothstep(-.05+.014*d,.15+.014*d,sin(vWaterXZ.x*.33+wi*2.3)*sin(vWaterXZ.y*.29-wi*1.7)+s.b-.5)*smoothstep(1.5,3.,d)*(1.-smoothstep(26.,38.,d));
     float cy=vWaterXZ.y*.14+seaN*2.2+.9*sin(vWaterXZ.x*.023)+uWaterTime*.012,wj=floor(cy);
     lines=max(lines,(1.-smoothstep(.02,.02+fwidth(cy)*1.2,abs(fract(cy)-.5)))*smoothstep(.35,.6,sin(vWaterXZ.x*.11+wj*4.1+seaN*2.))*smoothstep(24.,40.,dd)*.7)*farK;
     // painted shallows
     float clear=exp(-dd*${B.clearFall.toFixed(2)})*.9;
     #ifndef OPAQUE
     clear*=1.-clearWinMask(vWaterXZ,d);
     #endif
     if(clear>.03){
      vec2 bq=vWaterXZ+vec2(sin(vWaterXZ.y*1.7+uWaterTime*1.3),sin(vWaterXZ.x*1.9-uWaterTime*1.1))*(.05*det);
      vec2 g=bq*.42,h=glimHash2(floor(g)),o=fract(g)-.5-(h-.5)*.45;
      float sz=.15+.2*h.y,r=min(length(o),length(o-(h.yx-.5)*.36)+.05),blob=1.-smoothstep(sz-.03,sz,r),core=1.-smoothstep(sz*.5-.03,sz*.5,length(o+vec2(.04,-.05)));
      float kind=fract(h.x*7.31+h.y*3.17);vec3 coral=kind<.62?${v(B.pink)}:kind<.82?${v(B.orange)}:${v(B.violet)};
      vec3 bed=mix(${v(B.sand)},kind<.42?mix(${v(B.rock)},${v(B.rockL)},core):mix(coral*.72,coral,core),blob*step(.4,h.x)*smoothstep(1.,2.6,d));
      if(det>0.){float dir=mod(floor(vWaterXZ.y*.2),2.)*2.-1.;vec2 fg=vec2((vWaterXZ.x+uWaterTime*.45*dir)*.2,vWaterXZ.y*.2),fh=glimHash2(floor(fg)+17.),ff=fract(fg)-.5-(fh-.5)*.4;ff.y=abs(ff.y)-.07;
       float fish=max(1.-smoothstep(.05,.065,length(ff*vec2(1.,2.6))),1.-smoothstep(.028,.04,length((ff-vec2(.085*dir,0.))*vec2(1.6,2.2))))*step(.6,fh.x)*smoothstep(2.5,4.,d)*(1.-smoothstep(11.,16.,d));
       bed=mix(bed,fh.y<.3?${v(B.fishO)}:${v(B.fish)},fish);}
      c=mix(c,mix(bed,c,.3),clear);}
     // the sky in the water (TARGET-259 / owner: "the water picking up the sky"): toward a LOW sun a warm tint at a distance and a
     // drawn reflection road, a solid core far out breaking into drifting dashes toward the viewer. Albedo only: no extra light.
     {vec2 sv=vWaterXZ-cameraPosition.xz;float sdist=length(sv),az=max(dot(sv/max(sdist,1e-3),normalize(uSunDir.xz)),0.),low=1.-smoothstep(.3,.65,uSunDir.y);
      vec3 glow=${sky?'uSkyGlow':'vec3(1.,.85,.65)'};
      c=mix(c,c*.55+glow*.5,low*.34*smoothstep(15.,140.,sdist)*(.4+.6*az));
      float rowc=sdist*.16+seaN*1.4-uWaterTime*.04,row=fract(rowc),dash=smoothstep(.5,.56,row)*(1.-smoothstep(.9,.96,row));
      float road=max(smoothstep(.9965,.9992,az)*mix(dash,1.,smoothstep(120.,260.,sdist)),smoothstep(.975,.992,az)*dash*step(.45,sin(az*900.+floor(rowc)*2.7))*.6)*smoothstep(10.,45.,sdist);
      c=mix(c,min(glow*1.25+.15,vec3(1.)),road*(.25+.6*low));}
     diffuseColor.rgb=c;${rings?BOAT_RING_GLSL:''}
     diffuseColor.rgb*=uWaterNight;
     // foam scallops: a solid lapping front, a translucent sheet with a lace rim behind it
     {float al=s.g*9.+s.b*4.,sw=sin(uSwashClock*6.2832),fw=fwD+.02;
      float lap1=1.1+.6*sw+.9*abs(sin(al*2.3)),lap2=2.9+.6*sin(uSwashClock*6.2832-1.3)+1.1*abs(sin(al*1.7+1.));
      float foam=max(1.-smoothstep(lap1-fw,lap1+fw,d),max((1.-smoothstep(lap2-fw,lap2+fw,d))*.5,(1.-smoothstep(.02,.1+fw,abs(d-lap2)))*.9));
      waterStreak=lines;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.97,1.,1.)*uWaterNight,max(lines*.85,foam));}
     if(uSunGlitter>0.&&uWaterDetail>.5){float lr=max(waterSunLobe(vWaterXZ)-.35,0.)*1.54;vec2 gg=vWaterXZ*vec2(.8,1.6),gf=abs(fract(gg)-.5);float gh=glimHash(floor(gg));
      waterGlim=vec3(1.,.97,.86)*(step(1.-.3*lr*lr,gh)*step(.2,sin(uWaterTime*2.4+gh*80.))*(1.-smoothstep(.1,.3,gf.x+gf.y*2.))*farK*smoothstep(3.,8.,dd));}
    }`;};
/**
 * The shipped water through a cheaper program (comic look default, comicLook.ts comicSeaMode 'same'; owner Nov 28 2026: "for the water,
 * can we achieve the same looks with the comic style to reduce the heat?" + "keep the water the exact same colour"). Every edit below
 * skips work only where that work provably adds nothing to the pixel, so the picture is the shipped one (audit/WATER-PERF.md: the A / B
 * against `&sea=shipped`):
 *  - the light net (waterRibbon): the same F1 / F2 cell search, visiting the nearest cells first and skipping a cell whose point cannot
 *    come nearer than the second-nearest found so far (its jitter is at most .38 of a cell per axis): the two nearest distances, and so
 *    every line, are the same numbers; about 4.5 of the 9 cells (hash + sine) on average instead of 9. Not called at all where the net
 *    has faded to its flat sheen (k1 = 0: the shipped value there is exactly .04);
 *  - the swell trains where their weight is exactly 0 (the clear shallows, nearK = 1, and a pixel footprint over 3.5 m);
 *  - the shore crests (wave index, set size, crest, white lines) outside the band where their reach is exactly 0;
 *  - the far sea's sparkle where the sun road is 0 or past the footprint where its mix weight is 0, and the far swell bands past 4 m.
 * The marker strings are the shipped block's own lines: a change there throws, so the two can never drift apart silently.
 */
export const RIBBON_PRUNED_GLSL=/* glsl */`
float waterRibbonP(vec2 q,float n,float t,float sc,float pxm){
 float cs=sc*2.1;vec2 p=q/cs;p+=.18*vec2(sin(p.y*2.1+t*.6+n*3.),sin(p.x*1.9-t*.5-n*3.));
 vec2 c=floor(p),f=.5-(p-c);float d1=8.,d2=8.,ta=.3*t,tb=ta+6.2832,sx=f.x>0.?-1.:1.,sy=f.y>0.?-1.:1.;
 ${[['0.','0.'],['sx','0.'],['0.','sy'],['sx','sy'],['-sx','0.'],['0.','-sy'],['-sx','sy'],['sx','-sy'],['-sx','-sy']].map(([x,y])=>
  `{vec2 o=vec2(${x},${y}),lb=max(abs(o+f)-.3801,0.);if(dot(lb,lb)<d2){vec2 h=glimHash2(c+o);vec2 r=o+f+.38*sin(ta+h*tb);float e=dot(r,r);if(e<d1){d2=d1;d1=e;}else d2=min(d2,e);}}`).join('\n ')}
 float w=.034+1.5*pxm/cs;
 return (1.-smoothstep(0.,w,sqrt(d2)-sqrt(d1)))*min(1.,.045/w*1.6)*(.3+.7*smoothstep(-.4,.9,sin(t*.7+p.x*2.3-p.y*1.7+n*4.)));}
`;
const SAME_SEA_EDITS:[string,string][]=[
 ['float k1=1.-smoothstep(.25,.6,pxS),st=k1*waterRibbon(mat2(.86,.51,-.51,.86)*vWaterXZ,nS,t,1.,pxS)+.04*(1.-k1);',
  'float k1=1.-smoothstep(.25,.6,pxS),st=.04*(1.-k1);if(k1>0.)st=k1*waterRibbonP(mat2(.86,.51,-.51,.86)*vWaterXZ,nS,t,1.,pxS)+.04*(1.-k1);'],
 ['float k2=1.-smoothstep(.4,.9,pxS);st=max(st,.6*k2*waterRibbon(','float k2=1.-smoothstep(.4,.9,pxS);if(k2>0.)st=max(st,.6*k2*waterRibbonP('],
 ['float sw=(sin(vSeaA.x+seaN*4.)','if(nearK<1.&&pxS<3.5){float sw=(sin(vSeaA.x+seaN*4.)'],
 ['+max(sw,0.)*vec3(.01,.024,.028);','+max(sw,0.)*vec3(.01,.024,.028);}'],
 ['float cyc=d/(SWELL_L','if(smoothstep(10.+20.*s.a*vSeaA.w,6.,d)*smoothstep(.8,3.5,d)>0.){float cyc=d/(SWELL_L'],
 ['smoothstep(.9,1.,ripple.r+.1*s.b)*vec3(.3);','smoothstep(.9,1.,ripple.r+.1*s.b)*vec3(.3);}'],
 ['float sp=.55;if(uSunGlitter>0.&&uWaterDetail>.5){','float sp=.55;if(uSunGlitter>0.&&uWaterDetail>.5&&road>0.&&skyPx<1.){'],
 ['float sb=sin(dot(q,vec2(.096,.128))','if(pxS<4.){float sb=sin(dot(q,vec2(.096,.128))'],
 ['*(1.-smoothstep(1.2,4.,pxS));}}','*(1.-smoothstep(1.2,4.,pxS));}}}'],
];
/** Nov 30 2026 (PIXELS-NOV30.md, part 3): two more exact cuts, same rule (the pixel is the very same number):
 *  - the grazing-view fade of the dive shoals' see-through runs only where there is a see-through (diveClr > 0; `0 * x` = 0 before);
 *  - the far sea's footprint (skyPx) is the very same expression as pxS, taken once at the top of the program: reused.
 *  `&seacut=0` compiles the Nov 28 same-look program without them (A / B). */
const SEA_CUT_EDITS:[string,string][]=[
 ['{vec3 ev=cameraPosition-vec3(vWaterXZ.x,','if(diveClr>0.){vec3 ev=cameraPosition-vec3(vWaterXZ.x,'],
 ['skyPx=max(length(dFdx(vWaterXZ)),length(dFdy(vWaterXZ)));','skyPx=pxS;'],
];
let seaCutFlag:boolean|null=null;
export function seaCutOn():boolean{if(seaCutFlag===null){try{seaCutFlag=new URLSearchParams(urlSearch()).get('seacut')!=='0';}catch{seaCutFlag=true;}}return seaCutFlag;}
/** Apply the same-look edits to a patched (live) ocean fragment source. `sky`: the far-sea blocks are compiled in. `cut`: the Nov 30 cuts. */
export function sameSeaOcean(src:string,sky:boolean,cut=true):string{
 const at=src.indexOf('float waterRibbon(vec2 q');if(at<0)throw new Error('sameSeaOcean: no waterRibbon');
 let out=src.slice(0,at)+RIBBON_PRUNED_GLSL+src.slice(at);// after glimHash2 (WATER_GLIMMER_GLSL), which it calls
 for(const [a,b] of cut?[...SAME_SEA_EDITS,...SEA_CUT_EDITS]:SAME_SEA_EDITS){if(!sky&&(a.startsWith('float sp=')||a.startsWith('float sb=')||a.startsWith('*(1.-smoothstep(1.2')||a.startsWith('skyPx=')))continue;
  const i=out.indexOf(a);if(i<0||out.indexOf(a,i+1)>=0)throw new Error('sameSeaOcean: marker '+a.slice(0,40));out=out.slice(0,i)+b+out.slice(i+a.length);}
 return out;
}
/** Cut the live surface block out of the patched ocean fragment source and put the comic one in (markers are the live block's own lines). */
function comicOcean(src:string,rings:boolean,two=false,sky=false){const a=src.indexOf('float wp=sin(vWaterXZ.x*.024'),m=src.indexOf('// Dive shoals: no tint of their own'),b=m<0?-1:src.indexOf('}',m);
 return a<0||b<0?src:src.slice(0,a)+(two?COMIC_OCEAN2(rings,sky):COMIC_OCEAN(rings))+src.slice(b+1);}
/** Dev A / B (same-frame match test, audit/WATER-PERF.md): window.__fiSeaAB.shipped(true) recompiles the ocean as the shipped program
 *  without a reload, so both programs draw the very same frame. Not in production builds. */
let sameSeaDevOff=false,sameSeaDevTerm='',sameSeaCutDevOff=false;
/** Dev only (audit/WATER-PERF.md cost table): one term of the water switched off, to see what it adds under the comic look. */
const SEA_TERM_OFF:Record<string,[string,string]>={
 ggx:['reflectedLight.directDiffuse+=directLight.color*(seaF0','reflectedLight.directDiffuse+=0.*directLight.color*(seaF0'],
 net:['waterStreak=st*reachS','waterStreak=0.*st*reachS'],glitter:['if(uSunGlitter>0.)waterGlim=','if(false)waterGlim='],
 swell:['diffuseColor.rgb=diffuseColor.rgb*(1.+.09*sw)','sw=0.;diffuseColor.rgb=diffuseColor.rgb*(1.+.09*sw)'],
 crest:['diffuseColor.rgb+=reach*crest','reach=0.;diffuseColor.rgb+=reach*crest'],ripple:['diffuseColor.rgb*=mix(vec3(.95),ripple.rgb','diffuseColor.rgb*=mix(vec3(.95),vec3(.95)'],
 wind:['*(1.+.040*wp*','*(1.+0.*wp*'],skyalbedo:['if(fr>0.){','if(false){'],skyfar:['if(dist>60.){','if(false){'],
};
export function patchOceanMaterial(material:T.MeshStandardMaterial){
 // The ocean already fades to the sky. Keep its shader text and horizon blend intact.
 material.defines={...material.defines,FI_OPEN_WATER:1};
 const pbr=gfxFlag('pbr-ocean'),sky=skyOn(),rings=vehiclesOn(),seaMode=comicSeaMode(),same=seaMode==='same',comic=seaMode==='draft'||seaMode==='comic2';// owner Nov 27 (shot 260): the flat banded sea was rejected; the comic look draws the shipped water until the redesign (clear shallows, depth gradient, painted wave lines) is ready. `&sea=comic` shows the rejected draft.
 if(same){try{if(typeof window!=='undefined'&&(process.env.NODE_ENV!=='production'||!isProductionHost(window.location.hostname)))(window as unknown as {__fiSeaAB?:unknown}).__fiSeaAB={shipped(v:boolean){sameSeaDevOff=v;material.needsUpdate=true;},cut(v:boolean){sameSeaCutDevOff=!v;material.needsUpdate=true;},off(t:string){sameSeaDevTerm=t;material.needsUpdate=true;}};}catch{}}
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,WATER_UNIFORMS,SWIM_CLEAR_UNIFORMS,SWIM_FX_UNIFORMS,CLEAR_WIN_UNIFORMS);if(sky)Object.assign(shader.uniforms,SKY_SEA_UNIFORMS);if(rings)Object.assign(shader.uniforms,BOAT_RING_UNIFORMS);
  // Nov 17 2026 (plan W1): the ocean program is three's LAMBERT source + the same GGX sun highlight (sunHighlight.ts) instead of the
  // full physical light loop; SEA_WATER_LOOK's roughness and 2 % metalness are folded in as constants. `?gfx=pbr-ocean` (dev) keeps the old one.
  if(!pbr){shader.vertexShader=T.ShaderLib.lambert.vertexShader;
   shader.fragmentShader=T.ShaderLib.lambert.fragmentShader.replace('#include <lights_lambert_fragment>',`#include <lights_lambert_fragment>\nvec3 seaF0=mix(vec3(.04),diffuseColor.rgb,${SEA_WATER_LOOK.metalness.toFixed(3)});material.diffuseColor*=${(1-SEA_WATER_LOOK.metalness).toFixed(3)};`)
    .replace('#include <lights_fragment_end>','#include <lights_fragment_end>'+(comic?'':sunHighlightGlsl(ggxA2(SEA_WATER_LOOK.roughness).toFixed(5),'seaF0')));}
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+OCEAN_VERT_GLSL)
   .replace('#include <project_vertex>','#include <project_vertex>\nvWaterXZ=(modelMatrix*vec4(transformed,1.)).xz;oceanVaryings(vWaterXZ);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vWaterXZ,vDiveHit;varying vec4 vSeaA,vSeaCam;\n'+(sky?'uniform vec3 uSkyGlow;\n':'')+(rings?`uniform vec4 uBoatRing[${BOAT_RING_SLOTS}],uBoatRingS[${BOAT_RING_SLOTS}];\n`:'')+DIVE_GLSL+SHORE_GLSL+SWIM_CLEAR_GLSL+SWIM_FX_GLSL+CLEAR_WIN_GLSL)
   .replace('#include <lights_pars_begin>','#include <lights_pars_begin>\n'+WATER_GLIMMER_GLSL)
   .replace('#include <map_fragment>',/* glsl */`
    // Fishing clear water (lib/town/fishing/shoreWater.ts, Oct 12 2026): the opaque fishing strip covers the ocean here, skip its shading.
    if(uShore>.999&&shoreEdge(vWaterXZ)>.999){float cd=shoreSample(vWaterXZ).r;if(cd>.02&&cd<14.9){gl_FragColor=vec4(0.,0.,0.,1.);return;}}
    float waterStreak=0.,waterLobe=.5;vec3 waterGlim=vec3(0.);vec4 ripple=vec4(1.);vec4 s=waterField(vWaterXZ);float d=s.r;
    // The pixel footprint (m), taken outside every branch (derivatives): the light net, the glitter and the swell trains fade by it.
    float pxS=max(length(dFdx(vWaterXZ)),length(dFdy(vWaterXZ)));
    // Dive shoals (water P2; Oct 20 2026 see-through rework): diveK = the shoal's weight here (1 at the heart, dissolving over a wide
    // band broken by low-frequency noise: no rim, no hard line), diveClr = how see-through (uDiveClear, the preview's seabed under it).
    // DIVE_SLOTS (2) nearest zones; a distance reject per slot, the atan + three sines only inside a lit slot's reach. Not motion: also on the still path.
    float diveK=0.,diveClr=0.;
    // Oct 21 2026 ("sand on the north end"): the see-through only where the view ray, carried on to the seabed preview's depth
    // (DIVE_SEE.depth m), still lands on the preview (q < DIVE_SEE.cover). A low or far view looks past the far crest into nothing,
    // and the sky's clear colour showed through the water as a khaki band beyond the far edge. One more blob test per lit slot.
    // (Nov 11 2026: the hit point is linear in the position, so it is computed per vertex: vDiveHit.)
    vec2 dvHit=vDiveHit;
    for(int i=0;i<${DIVE_SLOTS};i++){vec4 sp=uDiveSpots[i];if(sp.w>0.){float q=diveBlobQ(vWaterXZ,i);if(q<${DIVE_SHOAL.fade.toFixed(2)}){
     float qn=q+(clearWinW(vWaterXZ,.19,.31,7.)-.5)*${DIVE_SHOAL.wobble.toFixed(2)}*smoothstep(.3,.8,q),k=sp.w*(1.-smoothstep(${DIVE_SHOAL.inner.toFixed(2)},${DIVE_SHOAL.fade.toFixed(2)},qn));k*=k*(3.-2.*k);
     diveK=max(diveK,k);diveClr=max(diveClr,uDiveClear[i]*k*(1.-smoothstep(${DIVE_SEE.cover[0].toFixed(2)},${DIVE_SEE.cover[1].toFixed(2)},diveBlobQ(dvHit,i))));}}}
    // The shore distance the shoal looks like (diveShoreD): the depth colour, light net and alpha below all read it.
    // Where the seabed preview is off (heat tiers 3-4, Battery saver, out of range, the opaque program) the heart reads as
    // SHOAL_OPAQUE_D instead: a flat muted turquoise a little lighter than the sea, never a pale khaki sandbar (water audit #10).
    // Oct 21 2026 (user: "a clear border" where a shoal meets a beach's shallows): never deeper than the shore's own distance, so
    // where the shoal overlaps the shallows the shore's colour wins and no darker ring crosses them.
    float dd=min(d,mix(d,mix(${SHOAL_OPAQUE_D.toFixed(1)},${DIVE_SHOAL.heart.toFixed(1)},clamp(diveClr/max(diveK,1e-3),0.,1.)),diveK));
    // Fresnel (Oct 21 2026, "sand on the north end"): looked at across the water (the far side, a low or distant camera) the surface
    // reflects instead of letting the seabed show; through a see-through fringe a flat view reached past the preview's floor. The
    // see-through part eases out between ~${DIVE_GRAZE[1]}° and ~${DIVE_GRAZE[0]}° of view elevation (the shoal colour above, dd, stays).
    {vec3 ev=cameraPosition-vec3(vWaterXZ.x,${WATER_LEVEL_GLSL},vWaterXZ.y);diveClr*=smoothstep(${Math.sin(DIVE_GRAZE[1]*Math.PI/180).toFixed(3)},${Math.sin(DIVE_GRAZE[0]*Math.PI/180).toFixed(3)},ev.y/max(length(ev),1e-3));}
    // Sea state (Nov 11 2026, SEA_STATE): the wind field (the Nov 10 wind lanes, now computed once and shared): slow warped lanes
    // ~130 m apart; rough = 0 in a glassy lane, 1 in a ruffled one, and only half as rough in the lee (field A: exposure to the open
    // sea, baked once in islandShore.ts), never under .25. It scales the chop, the swell trains and the open-sea tint below.
    float wp=sin(vWaterXZ.x*.024+1.6*sin(vWaterXZ.y*.019-vWaterXZ.x*.008)+uWaterTime*.015),rough=.25+.75*smoothstep(-.75,.75,wp)*(.45+.55*s.a),seaN=.5;
    #ifdef USE_MAP
    // Two drifting layers of the painted ripple tile (one on phones and on the still path), their strokes bent by the field's
    // noise so they read as wavy ripples instead of long straight streaks.
    // (Two domain-warped sines stand in for the field's noise out at sea, past the field's rect.)
    vec2 wq=vWaterXZ*.11;seaN=.5+.5*sin(wq.x+1.7*sin(wq.y*.8))*sin(wq.y*1.2+1.7*sin(wq.x*.7));
    vec2 rUv=vMapUv+(s.gb-.5)*.24+(seaN-.5)*vec2(.12,-.1);
    // The tile holds two stroke sets (waterRipples.ts: R ~east-west, G ~70° across): chopF picks one or the other or both, so the
    // chop's heading changes across the sea from the same single fetch.
    float chopF=clamp(seaN+s.b-.5,0.,1.);vec4 rippleA=texture2D(map,rUv+uWaterTime*vec2(.014,.006));float rp=mix(rippleA.r,rippleA.g,chopF);
    if(uWaterDetail>1.5){vec4 rippleB=texture2D(map,vec2(rUv.y,-rUv.x)*1.37+uWaterTime*vec2(-.008,.012));rp=max(rp,mix(rippleB.g,rippleB.r,chopF));}
    ripple=vec4(mix(${SEA_GLSL.rippleTint},vec3(1.),rp),1.);// the old #eef5ff-to-white tile tint
    // The tile repeats every 32 m: patches of it fade out on the 14 m noise, so its strokes never line up into long streaks; glassy
    // lanes keep only a quarter of the chop.
    diffuseColor.rgb*=mix(vec3(.95),ripple.rgb,(.3+.7*smoothstep(.3,.7,s.g*.45+s.b*.4+seaN*.5-.15))*rough);
    #endif
    {
     // Depth: pale sandy shallows at the waterline, turquoise over the first metres, back to the open-sea teal by ~24 m.
     // Tropical water (Oct 26 2026): a clearer lagoon turquoise (#3fd8d0-ish) at the edge into a clear aqua, then cerulean (same ops).
     // Nov 25 2026 clear shallows (SEA_SHALLOWS): one long ramp, the pale turquoise easing into the open sea's own colour.
     float nearK=smoothstep(${SEA_SHALLOWS.reach.toFixed(1)},${SEA_SHALLOWS.from.toFixed(1)},dd);// reversed edges = 1 - smoothstep(from, reach), like nearS below
     diffuseColor.rgb=mix(diffuseColor.rgb,${SEA_GLSL.shallow}*(.92+.08*ripple.r),nearK*${SEA_SHALLOWS.mix.toFixed(2)});
     // Open sea (Oct 19 2026 audit, Tide Bound "deeper blue past the drop-off"): past ~40 m the teal sinks toward a deeper blue. 2 ALU.
     // Nov 10 2026: broad wind patches (slow, warped lighter/darker lanes ~130 m apart, out past ~15 m; 2 sin + ~9 ALU, every tier),
     // folded into the open-sea factor so they cost no extra smoothstep.
     {float sea=smoothstep(25.,110.,dd);
      diffuseColor.rgb=mix(diffuseColor.rgb,${SEA_GLSL.deep},sea*.55)*(1.+.040*wp*min(1.,dd*.04-.6));}${sky?SKY_SEA_ALBEDO:''}${rings?BOAT_RING_GLSL:''}
     // Nov 10 2026: night water, a moonlit blue instead of the day teal lit dimly (uniform set per time-of-day change; 1 ALU).
     diffuseColor.rgb*=uWaterNight;
     // Clear water over sand at the edge (SEA_SHALLOWS.sand), after the night tint.
     // d, not dd: a dive shoal keeps the turquoise (never a sandy patch out at sea)
     diffuseColor.rgb=mix(diffuseColor.rgb,${SEA_GLSL.shoreSand},seaSandW(d));
     float crest=0.;
     if(uWaterDetail>.5){
      // Swells rolling in toward every shore as broken crest lines, not evenly spaced contour rings (beach waves, Oct 12 2026): each
      // crest's strength varies wave to wave and along the shore (14 m sets, blended so nothing seams), it breaks into pieces on the
      // 5 m noise and bends with it (less so close in, where it meets the swash in step), and it fades out at sea and close in.
      // Swell trains (Nov 11 2026, SEA_STATE.trains): two trains crossing ~70° apart, 24 m and 15.5 m long at their own speeds
      // (phases per vertex, vSeaA), bent by the sea noise so no crest runs straight; their height follows the wind field (rough),
      // dies away over the shallows and fades out before a crest gets under ~4 px (no shimmer from high up). Soft light / dark
      // bands, the crest a little paler (linear in the height: a threshold drew the two trains' peaks as a lattice of spots).
      float sw=(sin(vSeaA.x+seaN*4.)*.6+sin(vSeaA.y+s.g*4.5)*.4)*rough*vSeaA.w*(1.-nearK)*(1.-smoothstep(1.,3.5,pxS));
      diffuseColor.rgb=diffuseColor.rgb*(1.+.09*sw)+max(sw,0.)*vec3(.01,.024,.028);// Nov 11 2026: ~30% softer (owner: "lower opacity a bit")
      // Per coast (Nov 11 2026): the swell's length follows the exposure (field A: shorter, slower crests in the lee and in coves),
      // its crests arrive at the coast's own angle (vSeaA.z, swellSkew) and they reach further out and stronger on exposed coasts.
      // From high up (vSeaA.w) they are a third as strong and stay close in.
      // The size per wave is one smooth sine over the wave index and the 14 m noise (was two blended hashes: ~40 ALU fewer).
      float cyc=d/(SWELL_L*(.7+.3*s.a))+uSwashClock+s.g*.35+vSeaA.z+(s.b-.5)*.45*smoothstep(1.,9.,d),ph=fract(cyc),wi=floor(cyc+.5);
      float wset=(.7+.3*sin(wi*2.4+s.g*7.))*waveSet(wi);
      crest=smoothstep(.8,1.,ph)+1.-smoothstep(0.,.07,ph);
      float reach=smoothstep(10.+20.*s.a*vSeaA.w,6.,d)*smoothstep(.8,3.5,d)*wset*(.3+.55*s.a)*vSeaA.w*smoothstep(.3,.62,s.b+.45*wset-.2);
      diffuseColor.rgb+=reach*crest*vec3(.1,.14,.12);
      // Animal Crossing-style white ripple lines on the crest close in, broken up by the ripple tile and the noise.
      diffuseColor.rgb+=reach*smoothstep(.9,1.,ph)*smoothstep(11.,3.,d)*smoothstep(.9,1.,ripple.r+.1*s.b)*vec3(.3);
     }
     #ifdef USE_MAP
     // Light streaks (WATER_GLIMMER_GLSL notes): soft ribbons, ALU only (no texture read), one layer on phones / the still path,
     // two on desktop; each fades to its mean sheen before its bands get thinner than ~2 px (no moire out at sea).
     float H=vSeaCam.z,lr=distance(vWaterXZ,vSeaCam.xy),cr=distance(vWaterXZ,cameraPosition.xz);// vSeaCam: per vertex (look point, height)
     float reachS=smoothstep(.1,6.,dd)*(1.-smoothstep(.5*H+15.,1.5*H+50.,lr))*(.5+.5*smoothstep(3.,.8*H+8.,cr));
     if(reachS>0.){float t=uWaterTime,nS=seaN+s.g-.5;waterLobe=waterSunLobe(vWaterXZ);// (Nov 11 2026: lobe + noise only where used)
      float k1=1.-smoothstep(.25,.6,pxS),st=k1*waterRibbon(mat2(.86,.51,-.51,.86)*vWaterXZ,nS,t,1.,pxS)+.04*(1.-k1);
      if(uWaterDetail>1.5){float k2=1.-smoothstep(.4,.9,pxS);st=max(st,.6*k2*waterRibbon(mat2(.93,.37,-.37,.93)*vWaterXZ+vec2(37.,11.),-nS,-t*.8,1.45,pxS));}
      float nearS=smoothstep(30.,8.,dd);// the shoals get the shallows' light net too (no extra reads)// Oct 19 2026: the net reads strongest in the shallows by the beaches
      // A low camera (the fishing view, ~5 m up; Oct 19 2026 one shore) sees the ribbons big and near: they read as a white fog
      // over the clear window, so they fade to a hint below ~18 m of camera height (the walking / flying views are unchanged).
      // A high (jetpack) camera sees many cells at once: the net eases to ~60% above ~20 m so it never becomes a sheet.
      waterStreak=st*reachS*(.75+.25*waterLobe)*(.12+1.38*nearS)*vSeaCam.w*(uWaterDetail<.5?.55:1.);// vSeaCam.w: the camera-height factor, per vertex
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.86,.9),min(waterStreak*.17,.27));
      // Sun glitter (waterGlitter): near the camera only (this branch), off the strip's swash (dd), on a uniform gate.
      if(uSunGlitter>0.)waterGlim=waterGlitter(vWaterXZ,pxS,waterLobe,nS+.5*ripple.r)*smoothstep(1.,3.5,dd);}
     // (Nov 10 2026: far whitecaps were tried and removed the same day, owner's call: ~45 ALU for small white dashes.)
     #endif
     // Dive shoals: no tint of their own; the depth colour above already reads dd (the shore's shallows palette).
    }`)
   // Swimming (swimClear.ts) and the clear window (clearWindow.ts): only the blended program (no OPAQUE define, used while either
   // is open) writes an alpha: it follows depth (clearer over the sand, bluer further out) and rises on the light streaks, so they
   // read as ribbons on the surface above the coral (they replace the window's old stretched light bands: one read fewer).
   .replace('#include <opaque_fragment>',`
    // Swim rings + wake (swimFx.ts): both programs; one uniform branch when nothing is live, then a bounds test per pixel.
    float swimFoam=0.;
    if(uSwimFx.z>0.){vec2 fd=vWaterXZ-uSwimFx.xy;if(dot(fd,fd)<uSwimFx.z){vec2 sf=swimFx(vWaterXZ,(ripple.r-.855)*6.9);swimFoam=min(sf.x,1.);
     outgoingLight=mix(outgoingLight*(1.+.4*min(sf.y,0.)),vec3(.84,.93,.96)*uWaterNight,swimFoam*.82);}}
    #ifndef OPAQUE
    {float wm=clearWinMask(vWaterXZ,d),swimM=uSwimClear*(1.-smoothstep(${(SWIM_CLEAR.radius-SWIM_CLEAR.edge).toFixed(2)},${SWIM_CLEAR.radius.toFixed(2)},distance(vWaterXZ,uSwimXZ)));outgoingLight+=min(waterStreak,1.2)*max(wm,diveClr)*vec3(.05,.07,.07);// the ribbons a touch lighter over the window
     diffuseColor.a=min(min(swimClearAlpha(swimM,d),clearWinAlpha(wm,clearWinD(vWaterXZ,d))),mix(1.,clearWinAlpha(1.,dd),diveClr));
     diffuseColor.a+=(1.-diffuseColor.a)*min(waterStreak*.2,.25)*(1.-swimM);
     diffuseColor.a+=(1.-diffuseColor.a)*swimFoam;}
    #endif
    // Glimmer last, ON the surface: over the see-through window the blend would scale it by the low alpha, so the alpha rises
    // by the glimmer's own brightness and the colour is rebalanced (= src*a + glimmer over the coral, an exact additive speck).
    #ifdef OPAQUE
    outgoingLight+=waterGlim;
    #else
    {float ga=diffuseColor.a,a2=ga+(1.-ga)*clamp(dot(waterGlim,vec3(.3,.59,.11)),0.,1.);outgoingLight=(outgoingLight*ga+waterGlim)/max(a2,.001);diffuseColor.a=a2;}
    #endif
    #include <opaque_fragment>`)
   .replace('#include <fog_fragment>','#include <fog_fragment>'+(sky?'\n#ifdef USE_FOG'+SKY_SEA_FAR+'\n#endif':''));
  if(comic)shader.fragmentShader=comicOcean(shader.fragmentShader,rings,seaMode==='comic2',sky);
  if(same&&!sameSeaDevOff)shader.fragmentShader=sameSeaOcean(shader.fragmentShader,sky,seaCutOn()&&!sameSeaCutDevOff);
  if(islandSeaOn()&&!comic){shader.uniforms.uSeaT=ISLAND_SEA_UNIFORMS.uSeaT;shader.uniforms.uSeaS=ISLAND_SEA_UNIFORMS.uSeaS;shader.uniforms.uSeaFoam=ISLAND_SEA_UNIFORMS.uSeaFoam;shader.uniforms.uSeaSky=ISLAND_SEA_UNIFORMS.uSeaSky;shader.uniforms.uSeaBlue=ISLAND_SEA_UNIFORMS.uSeaBlue;shader.fragmentShader=islandSeaOcean(shader.fragmentShader,SEA_GLSL.shallow);const S=SEA_SURF.m;if(S&&sky&&!pbr){S.surfOcean(shader);REEF_ON.m?.reefOcean(shader);}}
  if(same&&sameSeaDevTerm&&SEA_TERM_OFF[sameSeaDevTerm]){const [a,b]=SEA_TERM_OFF[sameSeaDevTerm];shader.fragmentShader=shader.fragmentShader.split(a).join(b);}
 };
 material.customProgramCacheKey=()=>'island-ocean-water-v12'+(pbr?'-pbr':'')+(sky?'-sky':'')+(rings?'-rings':'')+(comic?'-comic-'+seaMode:'')+(same&&!sameSeaDevOff?'-same1'+(seaCutOn()&&!sameSeaCutDevOff?'c':''):'')+(same&&sameSeaDevTerm?'-off-'+sameSeaDevTerm:'')+(islandSeaOn()&&!comic?'-isea'+(SEA_SURF.m?REEF_ON.m?'-surf-reef':'-surf':''):'');
 material.needsUpdate=true;
}
