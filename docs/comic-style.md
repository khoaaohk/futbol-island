# Futbol Island comic look: style guide

STATUS (Nov 27 2026, late): the preview's colour response is the PROTOTYPE's (070790d3), which the owner approved. The light, line,
palette and tone numbers below describe the rollout's re-grade, a PROPOSAL shown only with `?look=comic&grade=2`. Colour, palette and
tone-map changes need the owner's approval first (before / after pair). The design rules ("Do / don't") stand either way.

Switch: `?look=comic` (default OFF until the owner approves). Code: `lib/graphics/comicLook.ts` (light bands, shade wash, ink pass),
`lib/graphics/comicSky.ts` (sky), `lib/graphics/waterSurface.ts` `COMIC_OCEAN` (sea), `lib/graphics/islandLighting.ts`
`COMIC_LIGHT_PRESETS` (time of day), `lib/graphics/groundTint.ts` `COMIC_GROUND` (ground palette). Guard: `node tests/comic-look.cjs`.
Target feel: an anime background / our arcade "Breakaway comic" house style. The owner's references (`_recovery-nov20/comic-look/refs/`)
are inspiration only: never copy their art, logos, text, models or compositions.

## The one-line rule
Big flat colour fields, two or three tones per surface, lavender shade (never grey), thin dark ink on silhouettes, and nothing that
reads as a stock primitive or a copy-pasted repeat.

## Light (numbers are the code's)
| | Day | Golden hour | Night |
|---|---|---|---|
| Horizon / haze (`sky`) | `#bfe6fb` | `#ffb26b` | `#1a2050` |
| Shade colour (`upper`) x strength | `#bdb9f6` x 2.9 | `#a98ce0` x 2.15 | `#3b4078` x 1.3 |
| Sun / moon x strength | `#fff0d6` x 1.7 | `#ff9a45` x 2.2 | `#b4c2ff` x 0.42 |
| Cream paving on screen: lit / shade | `rgb(253,229,204)` / `rgb(162,156,201)` | `rgb(241,170,143)` / `rgb(126,102,160)` | `rgb(83,81,91)` / `rgb(31,34,65)` |

- Bands on the sun's N.L: shade below 0.05, half tone (60 % of the sun) to 0.30, full sun above. Each step is soft (0.07 wide) so a
  smooth hill gets a clean terminator, not stains; a flat face is one tone.
- Cast shadows: cut at half coverage of the filtered shadow map over 0.14 either side (a clean, slightly soft line). 4-tap filter.
- Shade wash (78 %): in shade a surface becomes its brightness times the shade colour. No floor: a dark surface stays dark and shade is
  never brighter than the same surface in the light (the night "electric blue" regression; the test guards it).
- Lit fill is a neutral warm white of the shade fill's strength, so sunlit cream stays cream (no lavender cast).
- Warm bounce: 6 % of the sun, orange, on shaded upright faces only.
- Tone mapping: Khronos Neutral, exposure 1. Colours on screen are close to the authored ones. Saturation +14 %.
- Night: darker than the shipped look; lamp pools, windows, trains, floodlit pitches and the moon carry the scene. Never black.
- No real-time lights, no environment map, no specular. No per-surface hatching or dither (the owner reads it as noise).

## Line
- One full-screen pass (depth Laplacian): silhouettes at 88 % ink `#231a2e`, creases at 55 %, fading from 90 m to 220 m, none on the sky.
- Width: 0.7 x the pixel ratio (about 1 px on a phone). Highlights ("you can enter") must be thicker than this and one accent colour.
- Paper grain: 1.2 %, even, on the world only (never on the sky).

## Palette (ground multiplies, linear, `COMIC_GROUND`)
grass 0.98 / 1.20 / 0.80, paving 1.04 / 1.01 / 0.94, road 1.5 / 1.46 / 1.72 (a light lavender grey), sand 1.03 / 1.0 / 0.9.
Sea (`COMIC_SEA`, linear): aqua 0.36 / 0.86 / 0.84, turquoise 0.07 / 0.62 / 0.80, deep 0.035 / 0.36 / 0.74, streak 0.74 / 0.94 / 0.99.
Sky (`COMIC_SKY`): day mid `#6cbcf5` zenith `#1d6fdc`, clouds `#ffffff` / `#e2e5ff` / `#a9b1ee`; golden hour mid `#f7828c` zenith
`#5a4cba`, clouds violet top `#a88ad6`, pink body `#f79f8c`, gold underside `#ffc97a`; night mid `#10164a` zenith `#06092c`, clouds dark
blue with a pale rim `#8f9de0`. Ink `#231a2e`. Lamp light `#ffc470` core to neutral at the rim.

## Material recipes
- Wall: one flat cream / pastel, lit + half + shade tones from the bands; trim in a darker flat tone; no noise. Detail is silhouette
  (soffit, awning, balcony, sign) and painted wear, not texture.
- Glass: flat blues with diagonal highlight bands (to build: stage 2). Lit windows at night are emissive cream, left out of the wash.
- Paving: warm cream field, slab joints as thin darker lines (`GROUND_SLAB`), a few faint stains. Road: light lavender grey.
- Wood: warm mid brown field, plank lines, darker end grain; no speckle.
- Grass: one lively green field with flat darker patches; tufts and flowers sway.
- Sand: golden cream, wet band darker by the foam line, sparse pebbles / shells.
- Water: the comic look draws the SHIPPED water for now. A flat three-band draft (`&sea=comic`) was rejected by the owner ("terrible
  with no details"). Wanted: transparent shallows (sand, reef, fish show through, caustics), a smooth depth gradient aqua to deep
  blue, thin white wave lines of varied length that follow the coast, foam scallops with a wet-sand band, a sun glint path. No slabs,
  no rectangles, no star stickers. The pond keeps its clear shallows.
- Sky: clean three-stop gradient; clouds are authored shapes (flat base, lobed top, three flat tones) in two parallax layers with open
  sky between them; a clean sun disc with a flat halo; one contrail.
- Light pools: a round smooth falloff (bright small core, long skirt to zero, no edge), never banded, never cut by a surface step.

## Do / don't
- Do keep shadows cool violet against warm light; do compose in depth (foreground detail, midground interest, background landmark).
- Do give every prop type 3 to 5 variants picked by position, plus small per-instance differences (tilt, scale, a missing slat).
- Do give each place its own identity: a landmark, accent colours, a sign style, a pattern motif, a few one-off props. Weave football
  in (kit colours, our own invented crests, goal-net and ball patterns, pitch-line graphics, weekend match posters).
- Do vary buildings: 1 to 5 storeys per street, stepped rooflines, taller corners, a skyline landmark per district. Footprints, doors,
  colliders, roof-landing surfaces and rooftop pitches stay where they are (height is visual).
- Do place storytelling details with intent (a bike on a wall, laundry, a ball stuck in a tree, chalk drawings).
- Don't use grey shadows, gradients inside a tone, noise / dither, neon glows, or PBR shine.
- Don't leave visible repetition from the play camera: audit each hero scene for identical neighbours and break them up.
- Don't add draws for detail: merge into the chunk batches or instance; detail is silhouette + vertex colour + tiny shared textures.

## Per-tier fallbacks
| Tier | What changes |
|---|---|
| 0 to 1 (cool) | Full look. Phones: pixel ratio 1.5, 1024² shadows, 2x MSAA in the scene target, ink pass on. |
| 2+ / Battery saver | Ink pass and grain dropped (straight to the canvas; bands, wash, palette, sky and sea stay: same programs, no recompile). Cloud drift, sea sparkle and wind stop. |
| 3 to 4 | As the shipped look's low tiers (no ground tile read, sea detail off: bands and foam only). |
| Reduced motion | No drift, sparkle or wind; everything else unchanged. |
