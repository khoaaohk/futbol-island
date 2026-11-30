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
- Paper grain: 1.2 %, even, on the world only (never on the sky). On the preview since Nov 27 night (was 3.5 % plus 45 degree shade
  hatching, which read as speckle on sand, platforms and train panels); `&paper=old` shows the earlier grain / hatching / shadow cut.
- Ground is never inked for its own folds or layer steps: ground programs write alpha 0 into the look's target (`COMIC_GROUND_MARK`)
  and the ink pass skips a ground pixel unless the depth jump is 30+ pixels' worth of the ground's own slope (an object, a ridge).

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
- Paving: warm cream field, slab joints as thin darker lines, a few off-tone slabs and faint stains. Road: tone patches, repair patches, hairline cracks (both: the painted tiles below).
- Wood: warm mid brown field, plank lines, darker end grain; no speckle.
- Grass: three painted tones (sunlit / mid / cool shade) with drawn edges, stroke clumps, flower dots; tufts and flowers sway.
- Grass, roads, pavements (`lib/graphics/comicGround.ts`, Nov 28 2026, island-wide, no new draw, no extra texture read). RECIPE: the
  pattern is PAINTED INTO A TILE, never worked out per pixel. Each surface has one 256 x 256 RGBA tile (built on the CPU on first use)
  bound in place of the shared detail tile for that kind's program, so the pixel still does one ground read and LESS arithmetic than
  the shipped detail. Channels read signed have a mean of exactly .5, so the mip chain fades the paint out with distance (no repeat
  from the flying camera); broad fields come from the mottle (grass, paving) or one warped sine (road), which never repeat.
  - Grass (tile 12.8 m): R leaning stroke clumps (light and dark dabs in groups, plus flat mid patches), B flower dots (shown on the
    sunlit fields only), A tuft noise. Shader: the mottle cut into three tones with drawn edges (sunlit: lighter, warmer; shade:
    darker, cooler), plus strokes. `COMIC_GRASS` holds every number.
  - Edges (lawn against sand, paving, trails; the `?surf` edge band): the shipped soft blend becomes a crisp ragged silhouette (the
    band's ramp x `sharp`, broken by the tuft noise) with a thin darker lip on the grass side (`lip`). The beach grass-edge props stay.
  - Road (tile 16 m): R three flat tone levels + fine aggregate, G hairline cracks and the tar seal round repair patches, B repair
    patches (rectangles: dark new asphalt, pale old). Paving (tile 9.6 m): R per-slab tone (a few slabs clearly off-tone), G joints of
    1.2 m slabs in half-bond with an expansion joint every 4th course and a few cracks, B stains. Both: ONE scalar sum
    (`dot(gt.rgb-.5, weights)`, `COMIC_FLAT`). The stadium plaza's analytic joints are dropped under the look (the tile has them).
  - Park trails: the lawn's tile and tone (the verge continues the lawn exactly), a lighter worn centre, a crisp ragged edge.
  - Pitches (`pitchStripes.ts` `GOAL_WEAR`): worn goalmouths as flat tinted cells in the pitch's vertex colours (nothing per pixel).
  - Filtering: anisotropy 4 off phones (the low camera needs it); 1 on phones, with a -0.5 mip bias instead (`comicTileAniso`,
    `comicTileBias`; `&ganiso=N` to try). `&gpaint=0` = the comic ground before the paint (before / after, paired timings).
  - Budget (tests/comic-look.cjs, shipped -> comic, ALU / reads): grass 438 / 17 -> 436 / 17, path 420 -> 395, asphalt 372 -> 361.
    To add a mark: draw it into a channel of the tile; do not add maths. A new term must keep each kind at or under the shipped ALU.
- Sand (`groundTint.ts` `COMIC_SAND`, kinds sand / beach / land, shader only, island-wide): three painted tones from the existing
  8 to 20 m mottle field (dry lighter and warmer, base, damp darker and cooler) with soft drawn edges, a shade rim on the dry fields
  (low dunes without geometry), wind-ripple crest lines cut from the detail tile (curved, broken, none on damp sand), a wet band at
  the waterline (by height on the cays, by shore distance plus a wider damp band on the main beach). It replaces the tile speckle.
  Static cost: sand 387 -> 417 ALU, beach 415 -> 435, land 375 -> 406, 17 reads unchanged (shipped -> comic). Sparse pebbles / shells
  are props (`sandBits`).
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
| 0 to 1 (cool) | Full look. Phones (Nov 29 2026): pixel ratio 2.0 at tier 0 / 1.75 at tier 1 (see Sharp on phones), 1024² shadows with the 9-tap filter, no MSAA, ink pass + the smoother after it. |
| 2+ / Battery saver | Ink pass and grain dropped (straight to the canvas; bands, wash, palette, sky and sea stay: same programs, no recompile). Cloud drift, sea sparkle and wind stop. |
| 3 to 4 | As the shipped look's low tiers (no ground tile read, sea detail off: bands and foam only). |
| Reduced motion | No drift, sparkle or wind; everything else unchanged. |

## Sharp on phones (owner, Nov 29 2026: "it doesn't feel as sharp and clear as desktop")
- **Ink smoother after the ink** (`&aa=post`, the phone default): the composite (ink, haze, grain) writes to one RGBA8 target and a
  small pass (`COMIC_POST_FRAG`: 5 reads, 9 on edge pixels) smooths the finished picture on its way to the canvas, so the ink lines
  are smoothed too. The old order (smoother inside the composite, before the ink) is `&aa=ink`; MSAA is `&aa=msaa` (it smooths the
  colour edges only, the ink stays stair-stepped on top: not needed on phones). Desktop keeps MSAA.
- **Shadow edge**: the comic shadow lookup is a 9-tap quadratic B-spline (`shadowKernel.ts`), so the half-coverage cut is a smooth
  curve instead of texel notches at the same map size. `&shsoft=0` = the old 4-tap filter.
- **Resolution ladder** (comic look, phones and tablets; `quality.ts` `COMIC_TIER_SHARP`, Nov 30 2026): the heat governor's tier
  picks the sharp ratio: tier 0 **3.0** (the screen's own ratio on an iPhone), tier 1 2.5, tier 2 2.0, tier 3 1.5, tier 4 1.25.
  While the view moves: `COMIC_TIER_STEP` below it (0.5 on tiers 0-1: 3.0 still / 2.5 moving, 2.5 / 2.0; one 0.25 notch on tiers
  2-4), never under 1.25; back to sharp after 0.5 s still. At rest (also the 8 s idle rest) it stays sharp. Never above the screen's
  own ratio. One constant per tier to revert (PIXELS-NOV30.md).
- **Smoother at the screen's own ratio** (`&aa=auto`, the phone default since Nov 30 2026): below the screen's ratio the full
  smoother above; at it (ratio >= screen - 0.25) the lite smoother (`COMIC_POST_LITE_FRAG`: the same edge code, 3 reads on flat
  pixels instead of 5). Both share one target: a switch allocates and compiles nothing. `COMIC_NATIVE_POST = 0` would drop the pass
  and its target at native instead (11.5 MB on an iPhone at 3.0): not the default, the thin ink and wires break into dots without it.
- **Owner's tuning switches** (work on the live site, add to the URL):
  - `&res=1.5` / `&res=1.75` / `&res=2` / `&res=2.25` (any 1 to 3): one fixed render ratio, no moving / rest / heat steps.
  - `&shadow=512|1024|1536|2048`: the sun's shadow-map size, held at every heat tier.
  - `&aa=post|ink|msaa`, `&shsoft=0`: the A/B switches above. `&heat=1` shows the tier and the ratio on screen.
  - `&aa=lite` the lite smoother at every ratio; `&aa=none` no smoother at all (no smoother target); `&aa=post` the full smoother
    at every ratio (the Nov 29 default).
  - `&step=0|.25|.5|.75`: the moving step on every tier (0 = no moving step; `.25` = the Nov 29 default).
  - `&seacut=0`: the water without the Nov 30 exact cuts (the pixel is the same either way; A / B for the cost only).
  - `&idle=10|12|15`: the resting frame rate (default 20 fps, 15 after 30 s quiet); not adopted, for a look on the phone.

## The dressed-place recipe (the café is the bar: owner Nov 27, "that's the level of details we need to have everywhere")
Reference build: `lib/town/seasideCafeComic.ts` (placement, lettering) on top of `lib/town/comicProps.ts` (the kit library). Comic look only:
the shipped look's place is untouched (`comicOn()` branches in the place's builder; colliders are shared).
- How a prop is made: a `KitBuilder` collects painted parts (boxes, frusta, beams, ropes, leaf diamonds) and merges them into ONE
  geometry with a per-triangle tint. One `put(kit.geometry,'#ffffff',x,y,z)` + `userData.vertexTint=kit.tint` drops it into the 50 m
  chunk's paint batch: 0 draw calls, 0 materials, 0 textures, 0 lights. The batch's baked light (foot darkening, warm / cool side)
  multiplies the tint. Variants come from a seed: `seedAt(x,z)`.
- What the library offers: `bistroChair` (5 paints x 5 cushions x 2 backs), `roundTable` (4 tops, crossed legs or pedestal),
  `tableSetting` (cup, plate with pastry or orange slices, vase or a little ball), `barStool`, `parasol` (4 cloths, rings or sectors),
  `planter` (6 pots x 4 plantings), `edgeClump` (dune grass, flowers), `railPost` + `KitBuilder.rope`, `signBracket`, `aFrame`,
  `boardSigns`, `wallFrame`, `awning`, `lifebuoy`, `surfboard`, `crate` (oranges / balls), `football`, `shelfRow`, `sandBits`
  (shells, pebbles, footprints), `bulb`. Add a new prop as a new export; do not change an approved prop's look.
- Street furniture (moved out of `railComic.ts`, Nov 28; flat-shaded `PaintSoup` kits, same `put` + `vertexTint` pattern; keep them
  in the CASTING batch): `streetBin` (drum / slatted / dome), `streetLamp` (lantern / box / globe / swan; returns body, glass and the
  lens point: put the glass in a mesh lit with `lit(m,.9,'lantern')` and push the lens to the lantern list for a floor pool),
  `noticeBoard` (poster / notice board with a gabled roof or none; returns the art face point), `timetableBoard`, `streetBench`
  (slatted / backless / scroll / log, decoration only: sitters use the island bench), `paperLantern` (frame + glowing paper).
  One-off pieces: `hangingShirt`, `turnstile`, `fingerpost`, `bollardBell`, `luggagePile`, `coralPot`. Rail-only kit (milepost,
  relay cabinet, signal, warning board) stays in `railComic.ts`.
- Lanterns (the `'lantern'` glow flag) are lit at Sunset too in the comic look: `LANTERN_DUSK` (machineNightGlow.ts) = DUSK_LIT
  (0.62), and their pools / halos are in their own group `night-lantern-pools` (world.ts), shown at night and at comic Sunset.
- Dressing a station: one `IDENTITY` entry in `railComic.ts` (accent / dark / cream, club, crest, poster motif, name-board style
  enamel / stadium / harbour / carved / mosaic, two posters, roof tile paints, lamp pair, bin, bench, pots, one-off prop set).
  Back-edge boards use the sight-line rule `freeU`: the board's span plus a pad clears every upright in front of the back edge.
- Density that read as "custom": about 0.5 props per m² on the place's floor (the deck: 180 m², ~90 kits), thinning to one
  cluster per ~10 m² on the ground round it. Per 10 m of wall: one opening with depth (door or hatch), two signs, one hanging
  thing, two planters. Never two identical neighbours: pin the pot kind / paint by hand where the seed repeats.
- Dressing a kiosk: wall boards (grooves + skirting), a panelled door with a lit light, ONE hero opening (the Half-Time Hatch: lit
  warm panel, shelves of jars, machine, pendant lamp, counter on brackets, pastry stand, stools), a striped awning, a hanging sign on
  ironwork, stacked board signs, a framed menu, one object with a story (lifebuoy, surfboards, crate of half-time oranges).
- Lettering: drawn into the place's ONE signs atlas (the café's canvas grows from 512 to 1024 px tall under the comic look); letters
  on a transparent ground sit on painted planks (alphaTest). Our own names only; football woven in (match-day menu, Cay Cup poster).
- Minimum feature size: the ink line is ~1 px, about 2 cm at 15 m. Anything thinner than ~8 cm turns into pure ink from the play
  camera: leaves, stems and blades are chunky on purpose. Tiny scattered bits (pebbles, shells) read as specks: few, bigger, grouped.
- three r169 trap: `ConeGeometry` / `CylinderGeometry(0, r, ...)` with heightSegments > 1 builds one triangle per quad (holes: the
  parasol bug). Stack frusta instead. Also on main: `lib/arcade/rollball/view.ts:360`, `lib/town/fishing/underwater.ts:498`.
- Test loader trap: `scripts/island-world-load.cjs` transpiles with JSX on; a generic arrow `<V>(...)=>` in a .ts file parses as
  JSX there. Use `function f<V>()`.
- Cost of the café dressing: see ROLLOUT-1.md "Running cost" (draw calls, triangles, phone-profile ms).

## The carriage interior (train interior pass, Nov 28; `trainCarModel.ts` `comicInterior` + `comicInterior2`, `trainRunning.ts` `insideQuads`)
The ridden / close-up car only, all in the car's own vertex-colour mesh plus the boards canvas (no new texture or material).
- Paints, one per surface so depth comes from value steps: slate floor `#4f6672`, kick `#3b4652`, dado `#b9a98a`, wall `#f3e3c2`, ceiling
  `#fbf2dc` / `#f6e6c2`, timber seat end screens `#b88a5e` (inset `#c3966a`, two slat lines), door-bay poles `#e2b340`, door leaves
  `#5f9d98`, steel fittings `#7d8791`, ink `#2c2933`. Seats keep the livery moquette (green / blue), the priority bench coral `#d2644f`.
- Moquette (`comicMoquette`): cream headrest line over a thin club line, five diamonds (cream centre, club accent, lighter weave) over
  four small ones on the backrest, three stripes on the cushion; priority seats carry a cream badge with a seated figure instead.
- Print lives in the comic band of the boards canvas (`PRINT`, 512 x 400 px under the chime row; only with `?look=comic`): the next-stop
  label and one LED cell per stop, four law cards, four notices, four stickers. Add a cell there, then a quad in `insideQuads` (`cardZ`
  faces along the car, `cardX` on a wall; corners in reading order; `uv2` = the wording on the other car). Wording is ours and teaches
  a law (`PRINT_CARDS`, `PRINT_NOTES`, `PRINT_STICKERS`); check a law before printing it.
- The next-stop sign shows `st.next` (the stop the train will reach next): its quads take the stop's cell in `setPlateUv`, which
  already runs only when a train's next stop changes. No canvas redraw.
- Light without lights (`trainLightPatches.ts`): at Sunset warm window patches on the side away from the sun (mirrored by the instance
  matrix, faded as the car turns toward the sun and in the tunnel); at Night warm lamp pools under the light panels, and the interior
  channel rises to `INTERIOR_GLOW_NIGHT` so the cream walls carry the warmth. One additive draw at a time, ridden / close-up cars only.
- Lived-in set, by train (livery) for the racks and by car for the wording: suitcase, kit duffel, a forgotten ball, a fan's scarf over
  the rail, a stack of training markers, a boot box; a fire extinguisher by the crew door; heater grilles under the benches.
- A seated rider's bag is tucked under the knees against the seat base (`BAG_TUCK`), never standing in the aisle.

## Depth softness (owner Nov 27: "further away things should be a little blur for depth")
`comicLook.ts` `COMIC_DEPTH`, in the look's one composite pass (no pass added). Tier 1, every device that runs the ink pass: from
70 m to 330 m the picture eases up to 30 % toward the horizon colour (70 %) and its own grey (30 %), ink offsets shrink 40 % and ink
fades 60 %. Tier 2, `&dof=1` / `&dof=0` (default: on off phones): eight more reads of the same picture, a far-only blur of up to
1.6 ink widths, behind a uniform branch, only on far pixels. Nothing changes nearer than 70 m. Off in lessons (`comicDepthSoft`).
Static cost (tests/comic-look.cjs): composite 124 ALU / 6 reads with tier 1 (budget 126, pinned Nov 28; it was 134 until the depth
read's two constants moved to the CPU, `uLin`), 157 / 14 on far pixels with tier 2.

### Under water (owner Nov 28: "have it kind of blurred since it's in the water", "also blur farther things away")
`comicLook.ts` `COMIC_UNDERWATER`, in the same composite pass (no pass, no read added).
- From above (the island scene; `scene.userData.comicSea`, set by `world.ts`): a pixel whose world height is more than 7 cm under the sea
  surface loses 93 % of its ink (it is seen THROUGH the water). The height comes from the depth already read times the view ray's rise
  per metre (`vUwRow`, worked out per vertex). The reef's own shaders do the rest, as they did: tint and saturation by depth, the
  refraction wobble in the vertex shader, the surface pattern drawn over each piece; the comic reef material fades its silhouette into
  the water more (clearWindow.ts `CLEAR_UNDER` soft .66, was .4). The water SURFACE shader is untouched.
- In the dive room (`scene.userData.comicDive`, set by `diveRoom.ts`): ink 0.6 of the island's width, tinted half way to the water
  colour, fading out between 4 and 13 m (none in the distance); the picture eases up to 55 % toward the water colour from 7.5 m to
  0.62 of the room's fog distance (21 to 26 m); the far blur (the tier-2 eight reads, radius 3.2 ink widths) is `&uwblur=1` / `&uwblur=0`,
  default ON off phones, OFF on phones (it measured between +1 % and +20 % of the dive frame's GPU time in two runs on a phone profile).
- Nothing under water is drawn with a crisp black line; near pieces keep a thin soft one so they stay readable.
Running cost (Nov 28 heat pass, ROLLOUT-1.md MORNING SUMMARY 5): the composite alone is ~3 % of the frame; the look's real price is
the scene-to-texture with 2x MSAA and its resolve (0.5 to 1.5 ms on an Apple GPU). Comic materials alone are 0.5 to 0.8 of the shipped ones.

## Sea, redesign (`&sea=comic2`, proposal until the owner picks it)
`waterSurface.ts` `COMIC_OCEAN2`: smooth depth ramp, painted shallows (sand, rocks, coral heads, fish in rows) that fade out where the
real seabed shows (the clear window / swimming), contour wave lines that move in with the swash, a scalloped foam front with a lace
sheet behind it, glints along the sun. 1611 ALU / 19 reads against the shipped 1950 / 20.

## Effects (`comicFx.ts`, Nov 29 2026; `?look=comic`, off with `&fx=0`; built and looked at on desktop headless, not audited on a phone)
Effects are DRAWN, not lit: a flat colour, a lavender shade band, an ink line inside the drawing, a white core where it helps. Never
additive, never a soft falloff, never tone mapped.
- **One atlas.** `fxAtlas()` is one 512 px canvas of 16 shapes (burst, twinkle, puff, ring, dash, drop, streak, crown, bit, dot, ticks,
  target, star, shard, disc, ripple), built once on first use. It is a mask (R tone, G paint / ink, B keep-white), so one atlas serves
  every colour: the effect's own colour (team colour, power level, coin gold, ride colour) tints it; ink stays ink.
- **How an effect converts.** It keeps its pool, its instance count and its draw call and swaps its geometry for `fxQuad(cell)` (or
  `fxCross` for streaks that must read from above and from the side) and its material for `fxMaterial`. Nothing is added to the scene.
- **Timing.** Opacity is a CUT, not a fade: the value the effect already animates shows the shape solid until it drops under `cut`,
  then it is gone. Rings break into dashes first (`dash`). `fade:true` only for big flat fills (the landing pool, the crater pool).
  Motion is held on twos (`fxStep`, 12 a second) and pops with `fxSnap`; `fxRoll(i)` gives each instance its own roll.
- **Billboards** face the camera in the vertex shader (`billboard`, `spin`), so pooled particles need no camera in their update.
- **Ink pass.** Effects draw with depth write off and keep the target's alpha, so the screen ink pass never outlines a particle
  (a pass line round a 0.3 s shape would crawl).
- **Density.** A drawn stroke is heavier than a glow: where the shipped pool overlaps many soft sprites the comic one draws fewer
  (flight streaks one in three, helicopter rings one in two) and grows less (boundary rings). Fewer instances, never more.
- **Colour.** Meaning colours are kept. Opaque shipped particles that were tone mapped (jet plumes) are lightened toward white so the
  flat colour does not come out louder than the shipped one. Decorative picks come from `FX_PALETTE`.
- **Markers that teach or steer** (join rings and chevrons, keeper ring, lesson lanes and labels) keep their solid shapes; only their
  additive glows change (the Pass halo is an open drawn ring, aim marks are inked targets, the keeper's reach fan and goal zone are
  flat tint pools in hard steps).
- **Ground quads on kerbs.** A flat quad at +0.035 can sink into a raised pavement: give ground rings a polygon offset (-2 / -2), as
  the landing target and the hover ring do.
- Review: `node scripts/shot-comic-fx.cjs <outDir> [groups=1..6] [off=-3 fwd=-2 lift=.15]` on a dev server (port 9318): before | after
  frame strips per effect from the dev stage (`lib/dev/fxStage.ts`, never in a production bundle). Test: `node tests/comic-fx.cjs`.

## Catalogue: what exists, how to call it, what it costs
Everything below is comic look only, deterministic by position (`seedAt(x,z)`), and adds 0 draw calls / materials / textures unless
stated. "tris" = triangles per use, counted from the builders on Nov 27 (seeds 3, 7, 11, 19). A place is dressed by data: a list of `[kit, x, y, z, yaw]` rows passed to the place's `place()`.

### Island-wide systems (no per-place work; check a new place against them)
| System | Where | Parameters | Cost |
|---|---|---|---|
| Light bands, shade, clean shadow cut | `comicLook.ts` prototype chunk | `COMIC_SHADE`; shadow cut at half coverage | 4 shadow reads (16 shipped) |
| Ink + paper + depth softness | `comicLook.ts` composite | `COMIC_GRAIN`, `COMIC_DEPTH`, `COMIC_GROUND_MARK`; `&dof=0/1`, `&paper=old` | 124 ALU / 6 reads a pixel (Nov 28 reef pass; was 134); 157 / 14 on far pixels with the blur |
| Painted sand | `groundTint.ts` `COMIC_SAND` | tone, rim, ripple, wet numbers | +20 to +31 ALU over shipped sand, same reads |
| Painted grass / road / paving | `comicGround.ts` (tiles), `groundTint.ts` (bind + one sum) | `COMIC_GRASS`, `COMIC_FLAT`, `COMIC_TRAIL`, `COMIC_TILE`; `&gpaint=0`, `&ganiso=N` | grass 436 (shipped 438), path 395 (420), asphalt 361 (372) ALU; reads unchanged |
| Worn goalmouths | `pitchStripes.ts` `GOAL_WEAR` | depth, side, tint, steps | vertex colours only; a few hundred triangles per pitch |
| Sky | `comicSky.ts` | atlas clouds, `COMIC_SKY_TOWER` | 305 ALU / 2 reads (shipped 401 / 5) |
| Sea | shipped water; `&sea=comic2` proposal (`COMIC_OCEAN2`) | `COMIC_SEA`, `COMIC_SEA2` | comic2 1703 ALU / 19 reads (shipped 1950 / 20) |
| Lamp pools | `world.ts` night pools | `POOL_SPREAD`, `POOL_OVAL` | 1 instanced draw a chunk |
| People | `beanSkin.ts` `CLAY` (COMIC_LIT branch) | flat fill .3, rim band on the lit side | under the shipped fresnel fill |
| Palms | `comicPlants.ts` `palmFrond(angle,height,seed,full)` via `world.ts palmParts` and Summit `palm` | `PALM_FROND`, `PALM_TINT` | 266 tris a palm (`full`), 126 (lite); shipped 2.4k / 168 |

### Plants (`lib/town/comicPlants.ts`, `comicProps.ts`)
| Kit | Variants | tris |
|---|---|---|
| `palmFrond` | length, droop, rise, sideways bend, leaflet reach and three top tints per seed | 38 / 18 a frond |
| `planter(seed,{pot,plant,scale})` | 6 pots x 4 plantings (`flowers`, `rosette`, `bushy`, `grass`) | 370 to 480 |
| `edgeClump(seed,scale)` | dune grass, flowers | 48 to 114 |
| `plantOn(builder,seed,kind,r,y)` | puts a planting into another kit (window box, crate) | by kind |
| `shadeTree(seed,h,{species,blossom,ball})` (`comicPlants.ts`) | the kits' tree = `comicTrees.ts heroTree` (crafted tier of the ONE tree builder): bent flared trunk, four boughs, leaf clusters + three leaf sprays a cluster; species shade / tall / blossom / fruit / street; flame blossoms; a football in the crown; no-landing strips | 330 to 514 (was 812) |

### Trees, bushes, hedges: ONE builder (`lib/town/comicTrees.ts`, Nov 28)
Every non-palm tree on every island comes from it. Do not build a tree from icosahedra again.
- The unit is the leaf CLUSTER (`cluster`): a lit cap, an upper whorl of drooping leaf blades, a lower whorl half a step round (a tone
  darker, shows in the gaps), a belly out to the leaf tips. 4 n triangles, flat normals, three tones per face as ABSOLUTE colours
  (`TREE_PAL`, the approved greens; the leaves' paint is white). The batching bake adds the lit top / sun side as for every canopy.
- A tree = a tapered, bent trunk + two boughs into the crown + 3 or 4 clusters + a leaf spray tipped outward on two or three of them.
- How the shipped trees are re-skinned: `broadleafTrees.ts` (`broadleafTree`, `broadleafBush`, `pineTiers`, `hedgeClump`) hands over to
  the kit when the look is on (`installComicTrees` -> `setComicTreeKit`) and gets the same data back (leaves, per-vertex colour, bark,
  lobes, crown box, top, reach): position, trunk collider, asset, kick / fruit rig, landing rule, shadow and wind sway (islandWind.ts,
  vertex shader, by height) are the caller's, unchanged. Orchard and farm crowns (`summitOrchard.ts`, `coralCayWorld.ts`) take `comicLobe`
  (a closed cluster on the fruit rig's ball). Dev: `&dev_ctrees=0` = the shipped trees in the comic look (before / after).
| Builder | Variants | tris (shipped) |
|---|---|---|
| `comicTree(x,z,s,{context,species,low})` | species by position (`speciesAt`: street / park / summit mixes): `shade` broad round, `tall` narrow stack, `blossom` small pink ornamental (rare), `fruit` low wide dome, `street` clipped cloud tree (3 shapes); cluster count, ring, heights, bend seeded | 144 near, 70 low tier (151 avg, 72) |
| `comicPine` | three skirts of boughs, scalloped rims, seeded turn / offset | 72, low 24 (72, 36) |
| `comicBush` | one cluster a lobe the caller asks for (planter row, ramp bush, cay pair / trio); two palettes | 40 to 80 (60 to 240) |
| `comicLobe(r,seed,sides)` | orchard / farm crown lobe, closed, toothed band | 20 / 28 (20 / 80) |
| `comicHedgeClump` | six-toothed hedge-top swell | 6 (6) |
| `heroTree(seed,h,species)` | the crafted tier for kits (`shadeTree`, `parkTree` round / blossom / tall, `treePit` = `street`) | 330 to 514 |
- Island total (the 188 trees, 54 bushes, 33 pines, 76 swells built by broadleafTrees.ts): 38,836 -> 33,228 triangles; 0 new draw calls,
  materials or textures. `tests/comic-trees.cjs` pins counts, budgets, colliders (kit on = kit off) and the species mix.
- Not from the builder yet: the park kit's `willow`, `shrub` and `hedge` (comicPark.ts), banana / papaya plants. There is no distance
  LOD (trees are baked into static chunks); the cheap variant is the low (battery-saver) tier.

### Lit props ("lit at Sunset / Night")
- The prop: mark its paint with `lit(mesh,1+DUSK_LIT)` (`machineNightGlow.ts`): it glows at night as before and at golden hour by
  `COMIC_DUSK` (.9). `bulb(seed,warm)` is the string-light bulb (3 warm whites, or 4 colours; 52 tris).
- The light it throws: `glowSpot(x,y,z,floorY,r=3,halo=0)` (`comicProps.ts`): a soft warm pool on the floor (two stacked discs) and,
  with `halo`, a soft halo round the light. All spots on the island are ONE instanced additive draw on the lamp pools' material
  (4 tris a pool, +8 with a halo), shown at Sunset (opacity .5) and Night (.8). One call per light; for a string, one spot every
  third bulb. Used by: the cafe's string lights. Lanterns (`STATION_LANTERNS`, `CAY_ARCH_LANTERNS`) still glow at night only.

### Furniture, signs, objects (`comicProps.ts`)
| Kit | Variants | tris |
|---|---|---|
| `bistroChair(seed)` | 5 paints x 5 cushions x 2 backs | 156 to 220 |
| `roundTable(seed,r)` | 4 tops, crossed legs or pedestal | 280 to 308 |
| `tableSetting(seed)` | cup, plate with pastry or orange slices, vase or a little ball | 276 to 370 |
| `barStool(seed,h)` | seat / leg paints | 176 |
| `parasol(seed,r,h)` | 4 cloths, rings or sectors (four stacked frusta: no cone holes) | 288 |
| `railPost(seed,h,paint,accent)` + `KitBuilder.rope` | ball or cap | 88 to 100 |
| `signBracket(w,h)`, `boardSigns(seed,paints)`, `wallFrame(w,h)`, `aFrame(w,h)` | ironwork, stacked boards, frame, pavement sign | 136, 96 (three boards), 60, 144 |
| `awning(w,out,drop,stripes,c1,c2)` | any two paints | 300 (six stripes) |
| `lifebuoy`, `surfboard`, `crate(seed,fill)`, `football`, `shelfRow(seed,w)` | paints / fill by seed | 300, 212, 316, 80, 612 to 656 (1.4 m shelf) |
| `sandBits(seed,kind)` | `shells`, `pebbles`, `prints` (a footprint trail) | 32 (shells) |
Give anything a player could walk through a collider in the place's builder (`obstacles.push({x,z,w,d})`): the cafe's pots, hatch
stools and A-frame have one.

### Beach and shore kit (`lib/town/comicBeach.ts`; placed by data with `lib/town/comicBeachDress.ts`)
Same contract as the furniture kits (one `put`, painted, seeded, 0 draw calls). tris from `node tests/comic-beach.cjs` (seeds 3, 7, 11, 19).
| Kit (row name) | Variants / parameters | tris |
|---|---|---|
| `shell` | 4 shapes (scallop fan, spiral, cockle, open clam) x 5 paints; size | 22 to 35 |
| `starfish` | 5 paints, uneven arms; size | 10 |
| `pebbles` | 5 stone tones; count | 80 (4 stones) |
| `seaweed` | 3 to 4 wavy flat strands, 4 tones, float bladders; length | 46 to 56 |
| `driftwood` | a log with a stub, or a forked branch; length | 67 |
| `crab` | 3 paints, claws up (static); size | 282 |
| `tide` (`tideCluster`) | a tide-line group: seaweed + 2 to 3 shells + pebbles + sometimes a starfish | 102 to 261 |
| `prints` / `gull` (`footprintTrail`) | bare feet or gull tracks; steps, curve. Flat sand-tone geometry | 99 / 48 |
| `drag` (`dragMark`) | two grooves with pale ridges; length, gap | 64 |
| `castle` (`sandcastle`) | towers, walls, keep, club pennant, moat, a sand pie, bucket and spade; size | 590 |
| `pitch` (`miniPitch`) | scuffed lines, centre circle, worn goalmouths, two flip-flop goals, corner flags, a ball, the score as tally strokes; w, l | 582 to 602 |
| `towel` (`towelSet`) | 6 palettes; striped or centre-circle towel; bag; sunhat / ball / bottle / book; flip-flops | 319 to 393 |
| `ball` (`beachBall`), `kite` | 3 / 4 paint sets; the kite lies nose-up with its tail and spool | 127, 156 |
| `grass` (`beachGrass`), `plant` (`dunePlant`) | marram tuft (flat two-faced blades, seed heads); creeper with trumpets / succulent / daisies | 12 to 42, 72 to 100 (daisies more) |
| `patch` (`dunePatch`) | the grass-to-sand edge: tall and dense at the back, thinning toward +z; half width, count | 176 to 744 (about 350) |
| `parasol` (`beachParasol`) | 6 cloths on the shared canopy (`parasolCanopy`, comicProps), bamboo pole, sand mound; cloth, radius, tilt | 335 |
| `lounger`, `deckChair` | 4 frames x 5 pads x 3 back angles, a rolled towel; 5 striped slings | 284 to 312, 160 |
| `lifeguard` (`lifeguardChair`) | "Keeper's Chair": white timber tower, ladder, striped roof, pennant, lifebuoy, rescue float; name plank quad | 804 |
| `surfRack` | driftwood rack, 3 to 4 boards (each its own paints and length) | 780 |
| `sign` (`beachSign`) | name plank + rules board, readable from both sides, ball on a post, lifebuoy; lettering = sign quads | 616 |
| `ropeFence(seed,points)` (a def's `fences`) | chunky driftwood posts, rope wraps, a thick sagging rope | 472 (4 posts) |
| `iceStand` | the ice-lolly cart: wheels, striped roof, lolly rack, a big lolly and a football lolly; panel quad | 932 |
| `beachLantern(seed,'post'/'torch'/'jar')` (a def's `lamps`) | body kit + a lit kit (`1+DUSK_LIT`) + `glowSpot`: glows at Sunset and Night | 212 / 180 / 152 (+ 16 to 64 lit) |
| `tree` (`shadeTree`) | see Plants | 812 |
- A beach is a `BeachDef`: hand rows `[kit, x, z, yaw, a, b, tilt]`, `fences`, `lamps`, a `scatter` box (shore scatter clustered in the wet
  band, 1 try in ~9 kept on dry sand: `shoreRows`), an `edge` line (a `patch` every few metres, thinning toward the sand: `edgeRows`), and
  its two sign regions. `dressBeach(tools,def,sign)` places it; colliders come from `BEACH_SOLID` only (parasol pole, lounger, deck chair,
  lifeguard chair, surf rack, sign, ice cart, tree trunk, fence posts, lamp posts). Marks, shells, plants, towels: walk-through.
- Lettering: ONE 1024 x 512 atlas and material for every beach (`BEACH_ATLAS`, `drawBeachSigns`), one small signs mesh a beach: +1 draw
  call a beach, +1 texture island-wide. Our own names and wording (`BEACH_WORDS`); the rules teach how to play together.
- Dressed so far: "Nutmeg Cove" (the cafe's beach on Coral Cay; 9,994 tris, 40 rows) and "Kick-About Sands" (North Beach by North
  station; 26,941 tris, 127 rows). Nov 28: "Golden Goal Beach" (West Beach below West Beach station, x -334..-314, z -78..10;
  the matchday beach: beach-soccer court, club-colour towels along it, keeper's chair, ice cart; 63 rows, 16.2k tris, density .5 / .5 because the
  water-heavy West Beach measured break-even bare). The atlas is 1024 x 1024 since (West regions at y 512). In view: +1 to +3 draw calls, +9k to +11k triangles at the cove, +25k to +29k at the sands.
- Budget (Nov 28 2026): the small kits (`FAR_FADE_KITS`: scatter, marks, grass edge, towels, balls, kites) shrink to nothing 62 to
  86 m from the camera (`lib/graphics/farFade.ts`, own batch per chunk, vertex-only, shadow too); flat marks (`NO_SHADOW_KITS`) stay
  painted but leave the shadow pass; each BeachDef has `density:{scatter,edge}` (1 = as designed; thin there, never by deleting hand
  rows). Pinned in tests/comic-beach.cjs. Dressing a beach costs ~7 to 16 % of the comic frame there; see ROLLOUT-1 summary 7.
- Traps: keep rows on land by the island's own test (`onCay` / `onIsland`): the drawn waterline on the cay is ~2 m outside `CAY_SHORE`, so
  a prop can look dry and still be "in the sea" for the game. The cafe's butterfly garden fills x 689.6 to 697.6, z -98.2 to -85.4.

### Plaza and street-furniture kit (`lib/town/comicPlaza.ts`; placed by data with `lib/town/comicPlazaDress.ts`)
Same contract as the other kits (one `put`, painted, seeded, 0 draw calls). A plaza prop is a `PlazaProp`: `body` kit and, when it has
them, a lit kit (`glow`, marked `1+DUSK_LIT`), `spots` (glow spots), `signs` (lettering quads: regions of the ONE plaza atlas) and
`solid` (colliders), all in the prop's own frame; `dressPlaza` turns them with the row's yaw. tris from `node tests/comic-plaza.cjs`.
| Kit (row name) | What it is / variants | tris |
|---|---|---|
| `fountain` (`firstTouchFountain`) | the First Touch Fountain: a golden boot cushioning a ball on a stepped plinth, five ball spouts with water arcs, a scarf-tiled basin (2 paint sets), a lectern with the name plaque | 1,700 |
| `curvedBench(seed,radius,arc)` | slatted bench on a circle (origin = the circle's centre, faces it); 5 paints | 672 |
| `kiosk` (`newsKiosk`) | "The Back Page": lit hatch with magazine shelves, counter, striped awning, name fascia, stepped roof with a ball finial, side racks, postcard spinner, crate of balls; 2 paint sets | 2,536 |
| `cafe` (`cafeSet(seed,shade)`) | shared round table + setting + 2 or 3 bistro chairs, parasol or not | 1,260 to 1,600 |
| `bikes` (`bikeRack(seed,n)`) | iron hoops and n bicycles (7 paints, basket / ball / carrier) | 1,640 to 1,740 (3 bikes) |
| `tree` (`treePit(seed,h,flags)`) | `shadeTree` + a square iron grate with a slotted ring + a hooped guard in a club paint; flags 1 ball, 2 blossom | 1,036 |
| `lamp` (`plazaLamp(seed,kind,set)`) | twin-arm lamp (globe / swan / lantern heads), ball collar, club banner, hanging flower basket; lit glass + one glow spot with a halo; 5 club sets | 750 to 830 |
| `pole` (`bulbPole`), lines `bulbs` / `bunting` (`bulbString`, `buntingLine`) | striped pole; a cord of bulbs (lit, a glow spot every third bulb; warm or coloured); a cord of two-sided pennants in club colours | 248; 636 / 100 per 10 m |
| `clock` (`clockPost`) | the Kick-Off Clock: two faces set to three o'clock, ticks, scroll brackets, ball finial, name plate | 1,096 |
| `pillar` (`noticePillar`) | eight-sided notice pillar: four match posters (lettering) and painted bills, stepped cap | 304 |
| `board` (`standBoard(seed,region)`) | standing sign, lettering on both faces (three boards in the atlas) | 152 |
| `kickWall`, `scorePost` (`keepyUppyPost`), `kickCorner` | a wall with a painted goal, net, "top bins" targets and a bean keeper; mural on the back; the keepy-uppy record board with a ball on a cord; the goal area, penalty spot and keepy-uppy circle painted on the ground | 584, 188, 70 |
| `busker` (`buskerSpot`) | rug, stool, guitar, open case with coins, amp, hat | 656 |
| `pigeons(seed,n,r)` | static cluster; 3 poses x 5 plumages | 84 a bird |
| `bed` (`flowerBed(seed,w,d)`) | kerb stones, soil, leaf-shaped plantings (`plantOn`), a marker stake | 1,250 to 1,370 (6 m) |
| ground: `border` (`plazaBorder`), tiles (`slabTiles`), `emblem` (`ballEmblem`), `roundel`, `drain`, `hopscotch`, `tactics` | scarf border with corner balls; inset slab tiles in three tones with patched and cracked slabs (the paving's own joints show in the gaps); our football emblem (rim, rays, pentagons); small inlaid ball; drain covers; chalk drawings. All merged flat geometry 8 to 30 mm above the paving (no transparent quads) | 504, 400 to 570, 264, 68, 12 to 39, 142, 120 |
| shared rows: `pot`, `bench`, `bin` | `planter`, `streetBench`, `streetBin` from comicProps | see above |
- A place is a `PlazaDef`: `rows` of `[kit, x, z, yaw, a, b]`, `lines` (`['bunting'|'bulbs', x0, z0, x1, z1, y, set]`), `tiles` (the paving grid and the
  spots to leave bare), `glow` (shop-front glow spots) and ONE `density` number (0 to 1). A row is built when `PLAZA_TIER[kit] <= density`:
  .15 the core (ground, centrepiece, lamps, trees, kiosk, kick wall, clock), .4 benches / cafe / beds / pillar / lines, .5 slab tiles,
  .6 bikes / busker / boards / bins / pots / chalk, .8 pigeons and drains. Heat tuning is that one number; `&plaza=<n>` overrides it (dev; 0 = bare).
- Lettering: ONE 1024 x 512 atlas and material for every plaza (`PLAZA_ATLAS`, `drawPlazaSigns`, wording in `PLAZA_WORDS`), one signs mesh a
  plaza: +1 draw call, +1 texture. Our own names; the signs teach ("Play to the whistle!", "Head up before you pass", Law 11 poster).
- Dressed so far: "Town Square" (by the Arcade and the Konbini; 61 rows, 8 lines, 38.8k triangles at density 1). The square's own benches,
  tables, planters, lamps and vending machines are untouched (sitters, jobs and kicks use them). `tests/comic-plaza.cjs` keeps colliders off
  the doors, the arrival spot, the spawn, the walking lanes and the square's own props.
- Not built: far-fade (the paint batches have no per-prop distance fade; density is the lever), moving water / birds (static on purpose).

### Road details by data (`lib/town/comicRoads.ts`, Nov 28 night; called from world.ts after the streets are final)
Nothing placed by hand: everything comes from the canonical streets, junctions, the paths' sheet crossings (townDepth `sheetCrossings`),
the Coral Cay roundabout and the boulevard (`CAUSEWAY_PATH`). Heights from townDepth `groundAt` (camber, gutters, dropped kerbs).
| Kind (tier) | What | Where |
|---|---|---|
| dash, edge, zebra, stop (.15) | hand-painted: a few cm of wobble, three paint tones, worn gaps; replaces the shipped box dashes and junction zebras in comic | dashes on the 6 m phase; edge lines 0.45 m in from each kerb on streets over 40 m; stop lines on the approaching (right-hand) lane 7.7 m out; zebras at junction arms and path crossings |
| giveway (.15) | shark's teeth behind the Cay's give-way dashes | both roundabout arms |
| manhole, drain, patch, arrow (.4) | covers (our football cover on the streets nearest the stadium), gutter grates every 16 m, tarmac patches with a tar seal, faded arrows | lanes, gutters |
| bollard, sign, group, bikes (.6) | bollards beside path crossings; our street signs (ball in a warning triangle; bike on a round plate; no words); bench + bin + planter; bike rack | on the lawn just behind the pavement (never the 2 m pavement), clear of doors / pitches / the line / colliders |
| tyre, sand, tuft (.8) | rubber arcs through junctions and round the ring; sand blown onto the kerb side where a street runs past sand (none found on the current map); grass tufts in the gutter | |
- Flat marks: ONE vertex-coloured piece per 50 m chunk in the paint batches (0 draws, no shadow), 8 to 26 mm over the street; layers
  never stack closer than 4 mm (1 mm apart z-fought into a saw-tooth): a rim is a ring / frame, not a disc under a disc.
- `&roads=<n>` (0..1); `&roads=0` = the comic island before (the shipped boxes). ~38.7k triangles island-wide; `tests/comic-roads.cjs`.
- Not built: Night puddle sheen (needs a lit material: not cheap), bus / loading boxes (no lettering-free design yet).

### Building facade kit (`lib/town/comicFacades.ts`; one entry per building in `lib/town/comicFacadesDress.ts`)
Owner fixes, Nov 28 (commit 9bfced81; pinned in `tests/comic-facades.cjs`):
- Flicker: the ground storey draws on the shell's base skin (`SKIN` 3 cm; `Fac.face(..., out)`), and `standOff()` runs after every building:
  a panel (a run of triangles in one plane and colour) that overlaps an earlier face of another colour / layer within 15 mm (far layers) or
  3 mm (near-only `fine`) is moved out along its normal. The test (`tests/lib/facade-coplanar.cjs`) finds 0 coplanar overlaps on all 37.
  Cost: tens of ms a building at load in Node on a loaded Mac (not measured in a phone browser): a candidate for caching if load time matters.
- Windows: frame ring (accent or a soft neutral, never white) with a reveal round a recessed pane; glass `FACADE.glass` below, `glassSky`
  above, a `streak`; glazing bars and accent sills near only. Lit panes are put with `PANE_SOURCE` (one of world.ts `windowSources`) so they
  batch into the shipped `windowPaint` and glow exactly like the old buildings ('#ffd294' x 0.26 at Sunset, '#ffc176' x 1.3 at Night,
  glass by Day); `paneN` lights at Night only (warm machine glow `PANE_NIGHT`). About 40 % lit at Sunset, 60 % at Night (`paneLayer`). Lit
  windows show curtains, a blind, a plant, a lamp, a figure or a darker lower pane. No porthole at a row's end, no hanging sign on a plain front.
- Roofs: gable and lean ends rise into the roof, sheets have thickness (underside, fascia), barge boards, gutters, courses in the two roof
  neutrals, hip caps, spire soffit. Each mass record carries `roof:{kind, ridge, eave}` for a later slide-off-the-roof feature.
- No ground glow spots from facades (the glow stays on the building).
- Triangles, 37 buildings: far 50.3k -> 79.1k, near 186.6k -> 217.6k.
- Separate-code buildings (Nov 28, second pass; owner: "are there any other buildings that are separate code? if so add this to the list
  and do it at once"). Three ways in, all only with `?look=comic` (`&facades=0` = the old builders):
  1. FULL KIT for buildings world.ts `building()` drew as plain boxes: `houseParts` asks `COMIC_FACADES` for the landmark labels too. The six
     Eleven Park school blocks (`ELEVEN_PARK`: clay / sand / cream / linen; teal, olive, brick, slate; gable + stepped front, clock tower,
     mansard attic, step, U, twin), the Arcade and Player Development (`TOWN_LANDMARKS`), the Coral Cay village and hostel (`CORAL_CAY`).
     World.ts keeps what is theirs: the Arcade's neon and double door, the COACHES roof sign and NOW OPEN board, the hostel's verandah,
     hammocks, roof sign, zipline deck and stair (its gabled dormitory stands on the west half only: the east half is the landing deck).
  2. FULL KIT PER VOLUME for Island High School (`ISLAND_HIGH`, five touching volumes; world.ts's school loop calls `placeComicFacade`
     for each and keeps the portal, signs, roof parapets, rails, gardens, stairs). The clock over the portal is new.
  3. WALL DRESS (`WALL_DRESS`, `comicWalls()` / `placeComicWalls()`) for landmarks whose own code draws a real front: the Konbini, the
     Coral Cay Konbini, the Kit Shop, the History Museum (+ west wing), the Half-Time Café, Rooftop Knockout. Their blank side and back
     walls get the kit's windows (same lit share and window paint), a service door with a striped awning, string courses, a downpipe.
     No shell, no masses, no signs, no colliders. A face may carry `awning` (the Half-Time Café's front: one striped sheet; `building()`
     then skips its eight puffed awning boxes) and a listed `right` face replaces `building()`'s flat side panes (Rooftop Knockout).
     Cost: far 4,846 / near 8,150 triangles for the seven, 0 draw calls.
  4. DESIGNED FRONTS (Nov 28 night, `lib/town/comicLandmarkFronts.ts`, a wall dress's `front`): the Konbini (frames, risers, one striped
     awning, round false front, teal stripes), the Coral Cay Konbini (scalloped awnings, timber gable), the Kit Shop (upper storey windows
     between pilasters, cornice), the History Museum (entablature, pilasters, arched windows, treads, two cloth banners), Rooftop Knockout
     (south-wall windows below the stair line, pitch-side boards band round the arena edge). Builders skip what a front replaces under
     `landmarkFrontOn(label)`. A side wall of a kit building never copies a front row's portholes; one-storey shells get side windows;
     `tests/comic-facades.cjs` checks every face carries glazing unless listed in `FACE_BLANK` with a reason.
  New def fields: `entry` (the landmark's own entrance: the ground storey leaves it clear, no kit door / number / name plate),
  `blind` (a side wall standing against a lower neighbour: no detail below that height). `finishComicFacades` follows a district
  raised after it is built (Coral Cay's terraces). The atlas now holds 66 fascias (6 x 11); chalk boards take a place only when a def has one.
- Coverage pass (Nov 28, ROLLOUT-1.md MORNING SUMMARY 17): the Half-Time Café's south front, east stair side and the north wing's
  terrace face join its wall dress (a dressed `front` with rows makes `building()` skip its old panes and balconies). SMALL
  separate-code houses go on the full kit with `placeComicSmall(tools, def, slot, SMALL_BUILDINGS entry)`: the def is drawn on the
  house's own footprint (`w` along its front), turned in quarter turns (`yaw`) to face its door, standing on its own `floor` (a deck,
  stilts). No town building record (minimap and roof records unchanged), the builder keeps its collider, porch and gameplay pieces,
  and the roof is a no-landing strip (the old bodies were not landable). In: the lighthouse keeper's hut (`OUTPOSTS`) and Coral
  Cay homes 1, 2, 3, 5 (`CAY_HOMES_DEFS`: own pastel family, closed tiled gables, names that teach a position). Summit tunnel
  portals (trainWorld.ts, comic only): keystone, imposts, stone tablets. Café by the Sea: windows on the upper back / west and
  ground back walls. Still out: Summit kiosk (baked), farm barn (no walls), thatch huts, A3 fronts / roofs of the light landmarks.
- No blank walls (all 54): side and back walls carry one window per about 4.2 m / 3.6 m of wall on every upper storey (they had 2 / 3
  whatever the length) and windows on the ground storey of sides and backs (they had one small dark window / none).
- Not under the kit: see the inventory in ROLLOUT-1.md, MORNING SUMMARY 16 (station houses, the lighthouse and keeper's hut, the six
  Coral Cay homes, the farmhouse, thatch huts, the stadium, Palm Street Futsal's frame and garage: left or not reached, with reasons).
A building with a `FacadeDef` (keyed by its `house()` label) is drawn by the kit instead of the shared soft house. Footprint, collider,
door spot, building record and walkable roof height are the shell's (`tests/comic-facades.cjs` compares them with the shipped look).
`&facades=0` shows the soft houses / old builders. 54 buildings in 12 groups wear it (Nov 28, third pass) and 7 landmarks wear the wall dress.
- **The colour rule** (owner: "too colorful, keep it simpler and not too many colors for the same buildings"). A def names ONE wall
  tone and ONE accent; `facadePaint(wall, accent, roof)` derives everything else, so a building cannot break the rule:
  - `WALL_TONES`: white, cream, linen, sand, butter, clay (pale terracotta), blush, mist (soft grey-blue), sage, stone.
  - `ACCENTS`: navy, teal, brick, olive, mustard, slate, rose, plum. Awning, door, shutters, fascia, balcony panels, washing, flags,
    goods and blooms are the accent, its light step, its dark step (`step()`: the hue does not move) or white.
  - Neutrals (`NEUTRALS`, shared by every building): roofs `ROOF_TONES` tile / slate / zinc / moss and their decks, stone, iron,
    glass (a dark blue-grey, no longer green), lamp light, timber, plants, white and cream cloth.
  - A street is a family: at most four wall tones, accents that sit together; a mural / painted advert / strung line at most once a
    street. The test reads every colour a building is built with and fails on a hue that is not its wall's, its accent's or a neutral.
  - Nov 30 (facade audit, `FACADES-NOV30.md`): at most THREE accents a street (tested). Bakery Row is one warm family: cream + brick,
    sand + olive, stone + slate (was cream / sand / mist with brick / teal / navy; tested: warm whites, earth accents). Stadium Road,
    Old Town Lane, Eleven Park, Coral Cay village and the Cay homes went down to three accents each. Every town building record wears
    the kit or a wall dress or is listed in the test's `NOT_KIT` with its reason (Palm Street Futsal, Café by the Sea, the two merged
    into the Kit Shop). Station houses (trainWorld.ts, comic only): the kit's window rule (dark timber frame ring, recessed pane, sill)
    and two windows on the blank back wall, ~310 triangles a station.
- **Shapes** (owner: "buildings can have different shapes too"). `def.shape.kind` puts masses ON the shell's roof (the shell never
  changes): `flat`, `attic` (set-back storey: mansard / hip / flat), `gable` (ridge along or across the street), `lean` (lean-to
  roof over the back), `L`, `U` (round a roof terrace), `court` (a ring round a courtyard, with a gate), `step` (two set-back
  storeys), `tower` (eight-sided corner tower with a spire and a clock, plus a low wing), `twin` (two gabled pavilions), `terrace`
  (half a storey, half a roof terrace). `def.parapet`: `plain`, `rail`, `none`, or a false front `pediment` / `stepped` / `arched`.
  `shop.arcade`: arches standing 0.42 m proud of the ground storey. Rounded corners where the collider is rounded; bay windows by row.
  Neighbours on a street never share a shape (tested). Pitched roofs rise 27 degrees or more and end in a level ridge / cap, so the
  landing audit reads them as pitched and a rider still has a level top to stand on.
- Storeys: `def.rows`, or laid out from the shell's height in the `win` style (`sash`, `shut`, `arch`, `bay`, `french`). Ground storey
  kinds: `bakery`, `boots`, `fish`, `kit`, `cafe`, `books`, `grocer`, or `none` (a house / office front: door, windows, name plate).
  `shopSides`: a side wall that faces a road gets full windows, shop windows and the awning (the door stays the front's).
- Layers (all in the chunk's casting paint batch, 0 draw calls): `shell`, `mid` (kept at any distance), `fine` (near only: `lampNear`,
  dropped beyond `LAMP_LOD.near` 60 m, 32 m on a hot phone, and out of the shadow pass), `lit` (`1+DUSK_LIT`), `masses` (each its own
  piece: a roof obstacle, landable on its level top, and in `world.walls`).
- Roof clutter comes with the shape (one thing on each flat top, one group on each open stretch, by seed); `def.roof` adds more.
- Rules: every solid roof piece is its own `put` with a level top at its bounds' top; decoration has no level face 0.4 m or more
  across standing over 0.4 m above the surface under it; nothing solid in a def's `lane` (Bakery Row's roof ramp run: masses stay
  behind z = -0.4). Extra storeys go UP only. A district moved after it is built (`world.ts shift()`): lettering, glow spots and the
  near-detail anchor are resolved in `finishComicFacades` from where the shell mesh ended up.
- Lettering: ONE 2048 x 1024 atlas and ONE signs mesh for the whole town (1 draw call; 50 fascias, 48 chalk boards, 6 murals, 8
  rooftop signs), drawn in each building's accent; the soft houses' own name boards (a texture and a draw call each) are not built.
- Cost (`node tests/comic-facades.cjs` prints every building): the 37 soft houses were 67,458 triangles; the facades are 46,060 at
  distance and 153,631 with every near layer on. Per building far 580 to 2,400, near 2,000 to 8,400.
- Add a building: one `B(label, name, strap line, wall, accent, roof, shop kind, window style, shape, {...})` line in a street's list.

### Shop interior kit (`lib/town/comicShopInterior.ts`; first room: the Konbini, `lib/konbini/konbiniComicDress.ts`, Nov 28)
The walk-in rooms are their own pages with their own renderer and an orthographic dollhouse camera, so two things differ from the island:
- The look: `installComicRoomLook(renderer)` (`lib/graphics/comicRoomLook.ts`) calls the island installer (bands, lavender shade, AgX)
  and adds the SAME ink composite with one line swapped (an orthographic depth, read as `exp(metres / ROOM_INK_REF)` so a step inks
  the same anywhere in the room). Null without `?look=comic`. The room's time of day = `&time=` or the player's island setting
  (`comicRoomTime()`); the door carries the switch (`withComicQuery(url)` on the way in and out).
- The batch: no paint batch here. A `ShopDresser` collects kits into four merged meshes: `body` (lit, the room's own Lambert
  material), `glow` (unlit: lenses, fridge light, screens), `pool` (additive, NOT tone mapped: light on the floor), `glass`, plus
  print quads on ONE 512 px atlas (`paintShopPrint(canvas, spec)`: 4 aisle boards, 4 posters, a roundel, 8 talkers, 4 labels, a
  menu, a chalk board, WET, NEW, OPEN; the cells are fixed, the wording and paints are the shop's `ShopPrintSpec`).
| Kit | Variants / parameters | tris |
|---|---|---|
| `shopFloor` | one flat field (no steps: the ink draws no grid): two-tone checker, accent tiles, replaced tiles, border course | 384 (16 x 12 m) |
| `wornPath` | two nested strips along a polyline + scuffs (door to till, along the fridge) | ~80 |
| `paveApron`, `wallCap` | pavement under and round the room (two-tone slabs); the dark cut top of a dollhouse wall | ~900, 12 |
| `aisleTopper`, `shelfTalker` | a board on two posts on a shelf top (print both faces); a bright card on the shelf edge strip (print the name) | 48, 36 |
| `crateStack` | 1-4 plastic bottle crates, never two the same colour, caps on the top one | 540 (3) |
| `mopBucket`, `floorSign` | wheeled bucket + wringer + mop (3 paints); yellow fold-out sign (print WET both faces) | 300, 60 |
| `luckyBean` | the shop mascot: a waving bean with a club scarf (3 scarves), whistle, ball, cushion | 680 |
| `iceChest` | body, glass lid, inside light; tubs and lolly boxes never two alike in a row; band paint | 516 |
| `spinnerRack`, `newsRack`, `ballBin` | card / sticker spinner (3 rings of packs); wire magazine rack (3 tiers); wire bin of footballs | 696, 300, 628 |
| `corkBoard`, `wallClock`, `wallShelf`, `bunting` | pinned slips (posters are prints); hands at ten = kick-off; cups, tins, boxes by seed; pennants never two alike | 144, 196, ~560, ~300 |
| `tillSet`, `sweetStand`, `coinJar`, `pendantLamp` | keyed register + customer display (glow); lollies + sticker packs; glass jar; cord, stepped shade (2 shapes, 4 paints), bulb | 252, 232, 96, 144 |
| `doorMat`, `basketStack`, `umbrellaBin`, `paperBox` | coir + ball motif; nested baskets; drum + 3 umbrellas; pavement newspaper box | 63, 128, 172, 84 |
| `floorReflection`, `lightPool`, `windowPatch` | ceiling panels as their reflection in the floor; stepped lamp pool; light through a window (Day short, Sunset long and warm; at Night thrown OUT onto the pavement) | 4, ~40, 4 |
| `lightBatten`, `doorFrame` | built but not used in the Konbini (see the rule below); for rooms with a ceiling or a lower camera | 72, 60 |
Rules learned in the Konbini:
- Nothing hangs in the open air: from the dollhouse camera a thing at 3.3 m sits on top of whatever is 4 m behind it (the first
  light battens covered the shelves). Ceiling light is shown as reflections in the floor; hanging things go against a wall or over
  a counter (pendants), and signs stand on the shelf tops.
- The camera-side wall is cut down to a sill (`lowL` / `lowR` in `konbiniScene.ts`): it used to hide a third of the room.
- The floor is near white, so additive light clips to white fast: pool colours stay under about `#3c3420`, one or two layers.
- The shipped greys go flat under the lavender shade: the room merges warmer fitting paints over its palette (`KONBINI_COMIC_PAINT`)
  and gives each aisle its own edge-strip and end-panel paint (`KONBINI_AISLE_PAINT`).
- Light by time: the island's comic preset ranges, but the shop's own lamps are the key at Night (bright warm key, cool fill, dark
  street: `KONBINI_COMIC_LIGHT`). No real-time lamp lights, no shadow maps.
- Every product a player can see on a shelf must still open its card (owner, Sep 30): the dressing adds furniture, signs and stock
  that is clearly not on a zoomable shelf (the chest, the spinner, end-cap packs), never loose items among the real products.
- Cost in the Konbini (wide view): 18 -> 22 draw calls, 41.1k -> 54.7k triangles, 5 -> 8 textures (the print atlas, the look's
  target and its depth); the room still sleeps when nothing moves.

### Gallery interior kit (`lib/town/comicGalleryInterior.ts`; first room: the History Museum, `lib/museum/museumComicDress.ts`, Nov 28)
A sibling of the shop kit with the same API (pure functions of parameters / a seed, one merged painted Kit each, collected by the same
`ShopDresser`), for rooms that show things rather than sell them. Everything historical in it is an OBJECT TYPE, generic and true
(ankle-high leather boots, laced leather balls, a supporters' rattle, a whistle): no real club, brand or player, no dates, no claims.
| Kit | Variants / parameters | tris |
|---|---|---|
| `galleryFloor` | encaustic tiles as ONE flat field: 4 triangles a tile, N/S one paint and E/W the other = a harlequin of diamonds; accent diamonds, replaced tiles, border course | 1536 (24 x 16 m) |
| `plankFloor`, `forecourt`, `rug` | boards with staggered joints in 4-6 paints; big two-tone slabs outside; a runner / rug with border, line, fringes, medallion | 1290 (9 x 26 m), 660, ~300 |
| `dadoRun`, `pictureRail` | a painted dado with raised panels, skirting and rail along a wall (one paint per gallery); a slim moulding high on the wall | ~100 per 9 m, 24 |
| `tallWindow`, `skylightPatches`, `wallGlow` | sash window with an arch (panes = unlit, the sky of the hour); a roof lantern's patches on the floor; a lamp's stepped glow on a wall | 172, 2 a pane, 36 |
| `pictureFrame`, `pictureLight`, `brassPlaque` | 3 mouldings by seed (plain, stepped, corner blocks), print on its face; brass swan-neck light (lit lens); a wordless plaque | ~110, 48, 36 |
| `wallSconce`, `clubPennant`, `clubScarf` | 2 shade shapes; a felt pennant in 4 cuts (point, swallowtail, short, banner) with band and roundel; a pinned scarf (print the name) | ~92, ~70, 132 |
| `ropeBarrier`, `plinthTrim` | brass posts + sagging velvet rope along a polyline; kick board, gallery line, brass lip and a tinted front panel for a plain plinth | ~150 a post, 48 |
| `museumBench`, `guestBook`, `donationBox`, `postSign` | button-tufted leather bench; lectern + open book + pen on a chain; coin box under a football dome; a notice on a brass post | 204, 276, 580, 88 |
| `ticketDeskSet`, `unpackingCrate` | bell, ticket roll, banker's lamp (lit), maps, pencils; a crate with its lid off, straw and an old ball (the story object) | 416, 540 |
| `leatherBall`, `matchBoot`, `fanRattle`, `refWhistle`, `rosette` | the old objects: laced panel ball; boot by era (`early` / `mid` / `modern`); rattle; whistle on a lanyard; rosette | 150-220 each |
| `islandCup` | OUR trophy: shell bowl, palm-leaf handles, a bean finial holding a ball, two ribbons, walnut base | 700 |
| `displayCase` | glass case with a lit interior (cabinet, brass lip, felt deck, corner posts, light strip); `boots` / `balls` / `matchday` / `trophy` | 750-1200 |
| `pitchModel` | a scale-model pitch under glass: mown stripes, all the markings, goals, two stands with a crowd, four floodlights, 22 pegs (4-4-2 v 4-3-3) | 1900 |
| `printGlowGeometry`, `roomDressMesh` | prints + the unlit glow kit as ONE draw (the glow samples the atlas's white swatch, its paint is the vertex colour) | - |
Print: ONE 512 px atlas (`paintGalleryPrint(canvas, GalleryPrintSpec)`): a wordless frieze (how the ball and the boot changed), 4 portrait
and 4 landscape pictures (a team photograph of beans, a keeper in a flat cap, a cup-final poster with invented clubs, the old 2-3-5 on
a chalk board, a ground, a ball in the net, scarves and rattles up, a training pitch), a crest, 4 scarf names, 4 case labels, a gallery
plan (the galleries' OWN titles), a notice, two small cards, a tent card, the white swatch.
Rules learned in the Museum:
- Fewer draws than the Konbini: the lit props join the room's OWN static mesh (give them the mesh's attribute set: here `uv` zeros and
  `aCut`), the case glass joins the room's glass mesh, prints + glow share one draw, light pools are the second. +3 calls with the ink
  triangle (17 -> 20), +3 textures (atlas, the look's target, its depth).
- The room's own unlit prints (exhibit labels, the timeline) are taken OUT of the tone curve (`printMat.toneMapped=false`): the curve
  greys an unlit white, and a label beside a lit cream plinth then reads grey. Teaching text stays as readable as shipped.
- A baked-tone wall (the Museum solved each face's albedo against its two lights) cannot take the look: under `comic` the walls get
  plain paints and the look's bands shade them; cap = the dark cut top; partitions = wood with battens and a brass line.
- The wall nearest the camera goes down to a sill (as in the Konbini). What hangs on a wall the cutaway can open must be cut with it
  (`museumDressCut`: an `aCut` attribute by position), or a frame hides the player the wall no longer hides.
- A wall seen edge-on (20 degrees here: the side walls) is for light and rhythm (windows, sconces, bunting), not for pictures: pictures
  go on the wall that faces the camera, in the gaps BETWEEN the cases in front of it (a 1.7 m case 2 m off the wall hides it to 3.2 m).
- An opaque "worn path" erases a patterned floor: here the wear is a paler strip down a carpet runner (door to aisle, down the wing),
  and only a faint track on the tiles.
- Colliders stay 0.3 m clear of every look-at line and of the arrival slots round the door (r 1.6 and 2.6 m): the test walks every spot.
- Night indoors = the same room light a notch lower + stepped pools (one per exhibit, per sconce, per case) + a dark street; Day and
  Sunset = window and roof-lantern patches (short and pale, then long and orange).
- Cost in the Museum (whole hall, desktop): 17 -> 20 draw calls, 69.5k -> 95.8k triangles (the dressing is 27.0k: the room is 700 m2,
  3.4 x the Konbini), 7 -> 10 textures. Measured comic / current frame cost (`comic-look/scripts/roomsplit.cjs`): about 1.9-2.1 on a
  desktop canvas and about 1.5-1.7 at phone size, in the Museum AND the Konbini alike: far over the island's 0.82. About 0.25 of that is
  dressing + bands, the rest is the look's room pass (target + full-screen ink). The rooms still draw nothing at rest.
- Room heat (Nov 28, later): about half of that pass was the room CANVAS's own MSAA (`antialias:true`), which smoothed nothing (the
  canvas only receives the one composite triangle) yet cost a 4x buffer and its resolve every frame. Now off under the look
  (`comicRoomCanvasAntialias()`), picture unchanged. Comic / current after: phone canvas about 1.1-1.25 (was 1.7-1.8), desktop
  about 1.5-1.7 (was 2.1). The phone floor is the dressing + bands (about 1.25 with equal antialiasing); desktop's extra is the 4x
  MSAA target (the island rule); `&aa=ink` on desktop gives about 0.75-0.9 with a slightly softer edge (owner's call).

Room-pass rules (every comic room, Arcade first; `tests/comic-room-cost.cjs` pins them):
- Build the room renderer with `antialias:comicRoomCanvasAntialias()`, never `antialias:true`: under the look the canvas gets one
  full-screen triangle, the scene's antialiasing lives in the look's target (none + the edge smoother on phones, 4x on desktop).
- One target, one full-screen triangle, the scene drawn once (pass or straight-to-canvas fallback, never both). The target is the
  canvas's own drawing-buffer size (`getCurrentViewport`), not a CSS size and not a second pixel ratio.
- Indoors the composite runs with `uSoft 0` and `uDof 0` (no depth softness, no far blur, no haze); its reads per pixel are 5 depth +
  1 colour (+ 6 smoother on phones). Do not add a room-only effect pass; put a room's light in its materials and dressing.
- The room must still sleep: check `state.draws` does not move over 4 s at rest (`comic-look/scripts/idlecheck.cjs`).
- Measure with `roomsplit.cjs` at phone AND desktop, 12+ rounds, load under ~5, and quote the range (phone frames are ~1 ms: noisy).

How to do the next interior (the Arcade room is next; the Kit Shop after it):
1. Shoot it as it is, current look and `?look=comic` (`comic-look/scripts/konbini.cjs` is the pattern: straight to the room's page,
   `zoomToPoi` for the close views; add the room's page and hook). Note what the look reaches: if the room has its own renderer, nothing.
2. In the room's scene: `const roomLook=installComicRoomLook(renderer),comic=!!roomLook`; light from a `RoomLight` table by
   `comicRoomTime()`; `renderer.toneMappingExposure`; dispose it. A perspective room camera needs no room look: `installComicLook`.
3. Write `<room>ComicDress.ts`: a `ShopDresser`, the room's fixtures walked once (toppers, lights, labels hang off each fixture's own
   frame, so a mirrored or re-laid-out room follows), then a short hand-placed list. Return the dress, colliders and the light.
4. In the scene add the four meshes (see `konbiniScene.ts`, "Comic dressing"), push the colliders BEFORE the pathfinder and the ball
   are built, guard anything the dressing replaces with `if(!comic)` (the shipped room must not change by one triangle).
5. Wording: a `ShopPrintSpec` of our own names with football in them; check a law before printing it.
6. Test like `tests/comic-konbini.cjs` / `tests/comic-museum.cjs`: kits build and are seeded, budgets, colliders clear of every
   standing spot and arrival slot, every look-at spot still reachable (the room's own path finder), banned-name list.
7. Shoot Day / Sunset / Night + phone, list what still reads flat or repeated, fix, shoot again.
8. Before adding draws, look for the room's own merged meshes: lit props can usually join its static mesh and glass its glass mesh
   (Museum: +2 draws instead of +4). Keep the room's existing source pins true (the Museum's mesh-constructor count: build new
   meshes with `roomDressMesh`). Check what the look does to the room's own unlit prints (labels): see the Museum rules.
9. Function smoke in the browser (`comic-look/scripts/museum-walk.cjs` is the pattern): walk to every look-at spot in both looks,
   zoom, sleep, leave through the door and check the look follows (`withComicQuery`). Cost: `comic-look/scripts/roomsplit.cjs`
   (`ROOMS=<room>`; add the room's URL and hook) and report the ratio as measured, even over budget.
10. (Done, see the Arcade interior kit.) For the Arcade: follow the room-pass rules above from the first commit. A perspective or animated room may not fit `installComicRoomLook` as is (it expects an orthographic camera and a
   sleeping loop); cabinets with lit screens belong in the glow part; ask which of the room's own textures are unlit.

### Arcade interior kit (`lib/town/comicArcadeInterior.ts`; first room: the Arcade, `lib/arcade/arcadeComicDress.ts`, Nov 28)
Same API as the shop and gallery kits (a `ShopDresser`: `body` lit, `glow` unlit, `pool` additive, print quads on ONE atlas), but this
room is REPLACED, not dressed on top: under `?look=comic` `arcadeRoomScene.ts` builds none of its own ~600 rounded boxes (300
triangles and a material per colour each), per-machine sign textures, pool quads or tube signs (`box()` / `sign()` return at once),
and `arcadeRoomProps.ts` merges its furniture into one vertex-coloured mesh. What a machine DOES is untouched (screen quad and its
attract texture, the green highlight, colliders, the Play prompt, the claw, the capsule pair, the attendant, the crowd, the exit).
| Kit | Variants / parameters | tris |
|---|---|---|
| `arcadeCarpet` | ONE flat field: two-tone 2 m check, a motif per tile (football patch, d-pad cross, zigzag, corner flag, corner arc; never the same twice running) + two confetti flecks; `lanes` = worn lines (ragged strips of uneven width; motifs fade and go threadbare on them); `clear(x,z)` keeps motifs from under machines | ~2,200 (32 x 24 m) |
| `arcadeCabinet` | 4 side silhouettes x 4 crests (flat board, peak, arch, ears) x 4 control sets (stick, twin sticks, trackball, dome button); paints: body, side (also the marquee housing), trim (the machine's catalogue colour: edge tubes, frames), deck. Returns `body` + `glow` (edge tubes, backlit marquee box, buttons, coin slots). Envelope = the shipped 1.9 x 1.35 x 3.1 (`CABINET` has the screen, marquee and kick-panel spots) | 270-340 + 120-150 (shipped: ~7,500) |
| `cabinetTopper` | what stands on a roof (the camera sees every roof): football (split icosahedron, the five triangles round each corner dark), cup, three cones, pennant, beacon (glow), boot, star (glow) | 30-110 |
| `tokenMachine` | `'change'` or `'tickets'` (ticket eater with a strip of tickets): tall box, lit panel, tray | 130-160 + 24 |
| `arcadeStool`, `arcadeBin`, `arcadePlant`, `arcadeSofa` | cushion paint; band paint; seed + glazed pot paint; body + cushion paints | 108, 108, 152, 96 |
| `wallTrim` | a back wall's paint: dado, skirting, a row of paint pennants (never two alike running), two neon lines (glow) | 84 + 24 |
| `tubeFrame`, `wallBurst`, `wallBall` | a sign's two nested glowing tube rectangles; a flat comic burst; a flat painted football | 96, 24, 48 |
| `machinePool`, `floorChevron` | a three-step pool of machine light (additive); a painted floor arrow | 48, 8 |
| `paintArcadePrint` | the 1024 px atlas: the room sign (letters only, alphaTest), 16 marquees (four band layouts), 16 kick-panel emblems (`paintArcadeArt`: one per game, flat paint + ink line + burst / Ben-Day dots, the games' Breakaway print), the high-score board, 4 posters, 6 labels, 2 wide signs, the door mat | 1 texture |
Rules learned in the Arcade:
- The dollhouse camera looks straight down the room: side walls and the flanks of the row machines are edge-on and never seen (the
  shipped side-wall posters were invisible). Put the room's identity on the FLOOR first (it is most of the picture), then roofs and
  fronts, then the back wall. Only the four wall machines (turned 60 degrees) show a flank: they get side art.
- One identity per game in `ARCADE_MACHINES` (emblem, silhouette, crest, controls, roof piece, paints); `tests/comic-arcade-room.cjs`
  checks no two machines are alike and no two row neighbours share a roof piece, crest, silhouette or control set. Marquees carry
  the catalogue's own short names, the sign counts the games from the catalogue.
- Nothing new is solid: furniture stands off the walkable floor (|x| > 14, z < -11 or z > 12) or on an existing collider, so the
  crowd's routes and the colliders' tests are untouched. That is why there are no stools in front of the machines.
- Light by time (`ARCADE_COMIC_LIGHT`): Night = dim violet hemisphere (0.52) + the pools at 0.2; Sunset / Day = the door's light
  (`windowPatch`, long and warm at Sunset) and pools at 0.085 / 0.045. Additive pools on a dark carpet do not clip the way they do
  on the Konbini's white floor, but three stacked rings triple the centre: keep one ring under about 0.1 linear.
- The room's own URL rewrites (`/arcade?game=`) and both doors carry `look=comic` (`keepLook` in `ArcadeRoom.tsx`, `withComicQuery`).
- The whole dressed room (shell, carpet, 14 cabinets, furniture, pools, 49 prints) is 13.1k triangles in four draws.
- Cost (phone canvas 585 x 1266, Sunset): 58-73 -> 19-24 draw calls, 197-209k -> 35-42k triangles, 37 -> 17 textures, 122 -> 52
  materials. Comic / current GPU 0.65 (14 alternating rounds, 0.45-0.76, load 3.0; 0.78-0.80 in two noisier runs at load 4.5-7.5):
  the first comic room UNDER the owner's 0.82. Desktop canvas 2560 x 1600: 95-127 -> 37-58 draw calls, ratio 1.26-1.28 (the 4x MSAA
  target, as in the other rooms; `&aa=ink` is the owner option that removes it). The lesson for the Konbini and the Museum: the way
  under budget indoors is to rebuild the room's own static geometry into the dresser's meshes, not to add dressing on top.
### Kit Shop interior (`lib/shop/shopComicDress.ts`, `components/shop/StudioComicStage.tsx`, Nov 29)
The fourth room. Owner, Nov 29: "We also need to take a look at the interior for the kit shop" (flat grey floor, white walls, a beige gradient behind the studio items).
- **A perspective room**: unlike the Konbini / Museum / Arcade (orthographic, `installComicRoomLook`), the shop's camera is a perspective one, so `installComicLook(renderer)` itself gives it bands, shade, tone curve AND the ink pass. The canvas MSAA is still switched through `comicRoomCanvasAntialias()`. Light presets are the Konbini's numbers by time of day (`SHOP_COMIC_LIGHT`).
- **Dressing** (`dressKitShop(time)`): timber boards with a painted pitch (the halfway line comes in through the door, the centre circle rings the counter, corner arcs by the plants), a navy panelled feature wall behind the jerseys and boots, navy skirting + dado with the orange line, a timber picture rail, track spots with warm pools, jersey niches as shadow boxes (hanger, brass plate), a ticket under every boot and ball, size tags on the folded stacks, the counter (till, card reader, bell, pin-badge bowl, pennants, roundel, PICK YOUR BALL board, BOOT FIT notice, pendants, Femi's stool), a boot-fitting bench with a foot gauge on a rug, a fitting room with a half-drawn curtain, a mirror, scarves and a trophy shelf, open stock boxes, a kit table with a bust, a shirt rail, a ball bin, a chalk board, planters from the comic kit, door frame + coir mat + pavement + daylight through the front. The shop keeps its navy `#1f2a44` + orange `#ef5a2f` and every Drip FC / wall sign.
- **Stations**: pedestals get a navy foot, an orange band, a timber lip and a warm screen rim; the floor ring is inlaid in the boards (the scene's unlit ring is skipped under the look, the near-you ring is lifted to `SHOP_COMIC_RING_Y`). Positions, POIs, standing lines and the shipped colliders are untouched; six new colliders (fitting room, stock boxes, kit table, shirt rail, ball bin, chalk board) are checked against every standing line, shopper spot and the door in `tests/comic-kitshop.cjs`, with tap-to-walk routes to every station.
- **Cost**: `body` and `glow` fold into the room's own two merged meshes; +2 draws (one 512 px print atlas, one additive pool mesh) + the look's composite triangle; about 13,000 triangles (ceiling 15,000 in the test). Measured Nov 29 (desktop headless, 1280 x 720): 32 draws / 56.1k triangles -> 35-36 / 68.1-68.7k. Nothing animates; the room sleeps as before.
- **Studios** (Ball / Boot / Jersey): one shared CSS stage BEHIND each studio's transparent canvas (cream wall with a halftone tone, the shop's shelves in soft focus at the sides, navy skirting + orange line, timber boards, a track spot, an inked navy + orange plinth; a soft floor shade under the hanging jersey). The item renderers are NOT touched (their own Neutral tone curve, materials and colours: a design must stay exact), no GPU work is added, nothing animates. On phones the Boot studio's plinth follows the fitted boot (`--fit-cy` / `--fit-ppw`), as its own plinth does. Hidden in the Ball / Jersey show-off views.
- **Door**: `withComicQuery` on the way in (`Town.tsx`) and out (`ShopRoom.tsx`).
- Wording is ours and teaches: ball sizes by age (3 up to 8, 4 for 8 to 12, 5 from 13), boot fit (a thumb at the toe, snug heel, match socks), firm / soft ground, glove care, the throw-in.

### Matchday kit (`lib/town/comicMatchday.ts`; placed by data with `lib/town/comicMatchdayDress.ts`)
Same contract as the plaza kit (one `put`, painted, seeded, 0 draw calls; a prop is a `MatchProp`: `body`, lit `glow`, `spots`, `signs`,
`solid`). Club paints are the stadium's own (`CLUB`: the gate sign's teal #244d49, the gate's gold, the east stand's red) and the crest is
the white drop (`dropPts`, and `DFC` lettered in the atlas). tris from `node tests/comic-matchday.cjs`.
| Kit (row name) | What it is / variants | tris |
|---|---|---|
| `arch` (`clubArch(seed,span,h)`) | club gateway: banded pylons with ball finials, a banner truss with pennants, the crest shield, two lit lanterns; lettering on both faces | 798 |
| `flag` (`clubFlag(seed,h,set)`) | pole + swallow-tailed cloth caught mid-wave (static); 3 designs | 134 |
| `mast` (`bannerMast(seed,set)`) | tall lamp (globe / lantern) with two crest banners; lit glass + a glow spot; 3 sets | 276 to 316 |
| `welcome` (`welcomeBoard`) | today's fixture under a little roof, the crest on the back, a flower tub | 778 to 852 |
| `booth` (`ticketBooth`) | banded base, lit window, brass counter, striped awning, fascia, stepped roof with a ball | 688 |
| `programme` (`programmeStand`) | a barrow with stacks of programmes, satchel, name board | 428 to 464 |
| `stall` (`kitStall`) | scarf and shirt stall: striped counter, five hanging shirts in island colours, scarves on the side rails, awning, lit bulbs | 1,554 |
| `wagon` (`pieWagon`) | The Pie Wagon: trailer with a lit hatch, pies and cups, awning, chalk menu, chimney, a steaming pie on the roof | 1,436 |
| `facepaint`, `firstaid`, `lostballs`, `queue` | face-paint table (pots, brushes, mirror, stools); first-aid cabinet (green cross, stretcher, water); a crate of stray balls and one boot; a brass-and-belt queue maze (`queueMaze(seed,lanes,len)`, posts collide, belts do not) | 710, 336, 744, 736 |
| `legends` (`legendsWall`) | Wall of Legends: four painted bays, one of OUR beans in each as a silhouette (`beanSil` + `BEAN_POSES`: keeper, defender, playmaker, striker), a plate naming the job, lit uplights | 434 |
| `totem` (`lawsTotem`) | four-sided pillar, one Law a face (2, 11, 12, 15) over its picture (ball, flag, cards, throw-in), a whistle on top | 291 |
| `record`, `sizes` | keepy-uppy record board with a ball on a spring and footprints; ball sizes by age with three real balls of growing size and a ruler | 496, 404 |
| `pledge` (`pledgeWall`) | fair-play pledge in a ring of painted handprints, a tray of paint tins | 748 |
| ground: `crest`, `way`, `stripes` | the crest inlaid in the paving; an arrow + a block letter in a roundel (`letterBars`: A to D); a hatched keep-clear box. Merged flat geometry, out of the shadow pass. LEVEL paving only (a rigid flat piece sinks into a ramp) | 127, 28, 22 |
| wall: `mural`, `windows`, `poster`, `plate`, `pipe`, `wallLamp`, `tactics` | origin at the wall's foot, wall face at z 0, row yaw = the wall's outward side: club mural (rays, drop, four cheering beans, lettered band); a row of lit ticket windows under one awning; framed posters (4 designs, optional picture lamp); gate plate (block letter + arrow); downpipe; swan-neck lamp; a 4-3-3 tactics board with runs | 336, 957, 60, 113, 98, 116, 385 |
| `turnstile` (`gateTurnstile`) | the shared turnstile in club paint under a lit hood | 156 |
| shared rows: `tree`, `lamp`, `bikes`, `pot`, `bin`, `bollard` | `treePit`, `plazaLamp`, `bikeRack` (plaza kit), `planter`, `streetBin`, `bollardBell` | see above |
- A place is a `MatchdayDef`: `rows` of `[kit, x, z, yaw, a, b]`, hung `lines`, `floor` (+ `low` for a lower surface: the bowl's apron) and ONE
  `density` (0 to 1; `MATCHDAY_TIER`: .15 the identity (arch, crest, lamps, wall mural and windows, stalls, legends, totem), .3 flags / trees /
  teaching boards / wayfinding / plates, .4 posters / first aid / face paint / programme / queue / lines, .6 bikes / bins / pots / bollards /
  lost balls / pipes / stripes). `&matchday=<n>` overrides it (dev; 0 = bare).
- Budget levers built in: `MATCHDAY_FAR_FADE` (small pieces shrink away 62 to 86 m out, own batch a chunk) and `MATCHDAY_NO_SHADOW` (flat
  ground art, pieces flat against the wall, thin rails: painted, out of the shadow pass).
- Elevation: `put` lifts each kit to the ground at its own spot; the dresser gives signs, glow spots and hung lines the same lift.
- Landing: a prop whose top is not a floor and is wider than its collider (a tree crown, the arch's truss) carries `noLand` = a narrow
  strips `[dx, dz, w, d, floor, top]` (a tree: three across its 7.4 m crown) -> `userData.noLanding` -> a roof prop with `noLanding` (world.ts): a parachute / jetpack landing is moved
  beside it. This is the cause of the 5 comic fall-throughs `LOOK=comic node tests/roof-landing.cjs` reports elsewhere (cafe parasol,
  Kick-About Sands tree, three Town Square trees): comic kits carry `skipRoofObstacle` (no canopy floor), their colliders cover only the
  trunk / pole, so a level leaf or cloth face seen from above is landable ground with nothing to stand on. Fixed (Nov 28, harbour agent): `Kit.noLand` on the shared `parasol` and `shadeTree` (so `treePit` too), copied to `userData.noLanding` by the cafe, beach, plaza and harbour dressers; `LOOK=comic node tests/roof-landing.cjs` reports none.
- Lettering: ONE 1024 x 1024 atlas and material (`MATCH_ATLAS`, `drawMatchdaySigns`, wording in `MATCHDAY_WORDS`), one signs mesh a place:
  +1 draw call a place, +1 texture. Fixture = the West station posters' own (Drip FC v Summit Goats).
- Dressed so far: "stadium-approach" (88 rows, 9 lines, 33.0k triangles at density .7 = everything) and "west-steps" (10 rows, 4.7k).
- West side kits (Nov 28, the railway face; `WEST_WALL`, 45 rows, 12.0k triangles). HUNG on the wall (`MATCHDAY_HUNG`: the origin is the
  place's `wallY`, an absolute height, because the bank at the wall's foot rises and falls 1 m): `westMural` (a 14 m move from the back
  to the net: keeper, defender, playmaker, striker, the ball's dotted path, the goal; 666), `block` (W1 to W4 with an arrow; 39),
  `station` (the way to the trains; 84), `lampHung`, `posterHung`. On the ground at the wall's foot: `door` (service door, grounds
  team / kit room, lit; 248), `players` (the players' entrance under a canopy, lit; ~1,000), `ivy` (~400), `bed` (~300), `ballstore`
  (592). The strip: `barrow` (300), `marker` (line-marking machine and its line; 302), `cones` (264 to 384), `fence` (156, posts
  collide), `hut` (crossing keeper's hut, lit; 482), `gravel` (flat, level ground only; 123), `post` (fingerpost).
- `late: true` on a place = built after the west park (world.ts): the park's tree scatter is seeded and reads the colliders, so a
  place dressed before it that adds a collider on a candidate spot reshuffles every later tree. Keep late places clear of the park's
  own trees by hand (tests/comic-matchday.cjs lists them).
- The terrace's retaining wall in the comic look (`westTerrain.ts` `comicWall`): a FLAT ashlar face (blocks 1.5 x 0.6 m, each its own
  tint), a battered plinth, a string course, an overhanging coping and battered buttresses at `COMIC_WEST_BUTTRESS_Z` on the west
  face (lay wall rows out between them). Do not put the look's banded light on a bellied (pillowed) face that also carries painted
  course rows: every row lands in its own light band and the wall reads as a smear of horizontal streaks (owner shot 275).
- Catenary rule (`trainWorld.ts` `catSpan`): a wire is drawn whole, pole to pole, or not at all (hidden while the camera is under it
  and within 4.5 m); never thin a wire per vertex by distance or elevation: its end reads as a stray wire curling into the sky.
- Crossing machines (`trainRunning.ts`): comic arms are capped at `XING_COMIC_ARM` (3.4 m: a half barrier) and carry a crossbuck.

### Harbour kit (`lib/town/comicHarbour.ts`; placed by data with `lib/town/comicHarbourDress.ts`)
Same contract as the matchday kit (one `put`, painted, seeded, casting batch, 0 draw calls; a prop is a `HarbourProp`: `body`, lit `glow`,
`spots`, `signs`, `solid`, `noLand`). Harbour paints `HARB` (ferry-line navy and white, signal red, weathered timber, tar, brass); club
pennants use the matchday `KIT_SETS`. tris from `node tests/comic-harbour.cjs`.
| Kit (row name) | What it is / variants | tris |
|---|---|---|
| `bollard`, `cleat` | iron mushroom bollard with a rope looped round it and a coil (3 paints); deck cleat with a rope figure and a coil | 472, 240 |
| `cargo`, `pots`, `fishbox`, `buoys` | crates + barrels in 3 layouts (stencils `HALF-TIME ORANGES` / `MATCH BALLS`); three netted lobster pots + marker buoy; fish boxes with ice and the catch; four striped buoys in a rack | 808 to 856, 414, 238, 388 |
| `net` (`netRack(seed,w)`), `davit`, `dinghy` | a net hung to dry (cords as a grid, floats along the top, a bundle below); small crane lifting a crate of balls, winch; an upturned rowing boat on trestles, half repainted | 480, 632, 242 |
| `kerb` (`kerb(seed,len)`), `planks`, `rose` | timber wheel-guard with tyre fenders on its outer face; replaced boards with nail dots; a compass rose inlaid in the deck with a ball at its heart (flat, walk-through) | 492, 50, 133 |
| `gull`, `gullOn`, `ring` | a piling with a static gull; a gull on a rail post top; a life ring on a red-and-white post | 256, 108, 336 |
| `hut` (`harbourHut`) | harbour master: plank walls, red pitched roof, chimney, weathervane, panelled door, lit window, porch light, fascia, tide board on its +x side | 552 |
| `booth` (`ferryBooth`) | ferry ticket booth: lit hatch on a brass counter, striped awning, fascia, roof flag, the timetable (`KNOW YOUR TIMES`: 2 x 45, half-time, extra time, shoot-out) on its side | 508 |
| `board` (`matchdayBoard`) | Matchday Ferry departures under a little roof, two hooded lamps (the game's own run: Matchday final, coach's exam, trophy ceremony) | 284 |
| `lamp` (`harbourLamp(seed,set)`) | striped standard on a chained base, caged ship's lantern on a swan arm, club pennant; lit glass + a pool; 6 pennant sets | 570 |
| `rail` (`ropeRail(seed,len)`), `trolley` | rope queue rails on brass-capped posts (posts collide); luggage trolley with a seeded pile of cases | 468 (6 m), 264 |
| `anchor`, `bell`, `diving`, `name` | anchor on a plinth (plaque: the holding midfielder); ship's bell (plaque: full time); `NO DIVING (that's a foul!)` (faking a foul = a yellow card); place-name board (`THE BOARDWALK` / `THE EAST JETTY`) with a rope trim and a ring | 368, 168, 24, 424 |
| `mural` (`seaMural(seed,w)`), `cage` (`kickCage`) | sea-wall mural: sky, sun, clouds, gulls, waves, three of OUR beans going up for a header, a painted goal, `HEAD IT HOME!`; dockside kick-about cage: nets on three sides, mini goal, ball, painted line, name plate | 436 (8 m), 966 |
| lines: `flags`, `bunting` | signal flags (two-colour code patterns, spell nothing) / the plaza kit's bunting, hung between lamps | ~1,216 a 20 m line |
| shared rows: `bench`, `bin`, `pot`, `cafe` | `streetBench`, `streetBin`, `planter`, the plaza kit's `cafeSet` (table, chairs, parasol; no-landing strips) | see above |
- A place is a `HarbourDef`: `rows` of `[kit, x, z, yaw, a, b]`, hung `lines` and ONE `density` (`HARBOUR_TIER`: .15 identity (hut, booth, board,
  mural, cage, lamps, anchor, bell, name board, compass rose), .3 working kit, .45 fish boxes / trolleys / gulls / benches / kerb / lines, .6 cleats /
  planks / bins / pots). `&harbour=<n>` overrides it (dev; 0 = bare). `HARBOUR_FAR_FADE` (small pieces) and `HARBOUR_NO_SHADOW` (flat deck
  pieces, rails, wall art, birds on posts, nets, hung lines) are the budget levers.
- Lettering: ONE 1024 x 512 atlas (`HARBOUR_ATLAS`, `drawHarbourSigns`, wording in `HARBOUR_WORDS`): +1 draw call a place, +1 texture.
- Dressed so far: "ferry-dock" (37 rows, 2 lines, 13.2k triangles), "boardwalk" (45 rows, 5 lines, 15.8k), "east-jetty" plaza (12 rows, 1 line, 4.7k).
- Shipped things the dressing keeps (pinned in `tests/comic-harbour.cjs`): the forecourt path, the diagonal walk and the gangway lane, the beach
  gate, the boardwalk walk line and west gate, both South station openings, the coin spot, the shipped benches / planters / table / lifebuoys
  (x 58 and 216 on the rail), the FERRY DOCK sign, the jetty's lighthouse, gashapon, benches and its arrival.

### Park kit (`lib/town/comicPark.ts`; placed by data with `lib/town/comicParkDress.ts`)
Same contract as the harbour kit (one `put`, painted, seeded, casting batch, 0 draw calls; a prop is a `ParkProp`: `body`, lit `glow`, `spots`,
`signs`, `solid`, `noLand`). Park paints `PARK` (three leaf tones lit / body / shade, park-railing green, timber, stone, brick, flower colours).
Rows stand on the lawn (`PARK_LAWN_Y` -0.1); `PARK_ON_WATER` kits (lily pads, swimming ducks, duck house, rushes) stand on the pond (`POND_Y`).
A row can sit on the pond's bank by bearing: `onBank(kit, deg, out, 'in'|'out'|yaw)` (`out` m past the water's edge; negative = in the water).
tris from `node tests/comic-park.cjs`.
| Kit (row name) | What it is / variants | tris |
|---|---|---|
| `tree` (`parkTree(seed,h,kind)`) | a = 0 round (`heroTree` shade, some fruit), 1 blossom, 2 tall (all from comicTrees.ts), 3 willow (its own dome + two rings of hanging curtains; leans to +z: face it to the water) | 426 to 514, 506, 422 to 510, ~900 |
| `shrub`, `hedge` | clipped ball / dome / cone (topiary) / box, a seeded half in flower; a clipped hedge with a scalloped top and a few flowers | 24 to 220, 184 (3 m) |
| `bed` (`flowerBed(seed,w,d,scheme)`) | timber or stone edging, soil, real flower shapes: tulips, daisies, lavender, sunflowers, mixed, poppies, and a round bed planted as a FOOTBALL (white and violet pompoms in the ball's pattern) | 812 to 1,568 |
| `reeds`, `lily` | rushes, bulrushes and (seeded) yellow irises at the water's edge; notched lily pads with a water lily (flat, no shadow) | 172 to 260, 264 to 472 |
| `ptable`, `blanket`, `kite` | picnic table with a checked runner, basket, plates, a jug of orange, cups, a ball; a picnic on a checked blanket (flat); a kite flying 8 m up on its string from a peg | 528, 240 to 300, 128 |
| `fountain`, `duckhouse`, `ducks` / `swim`, `birdbox` | drinking fountain (WATER BREAK plaque, a kids' step); duck house on a raft with a ramp (DUCK HOUSE); mallards or white ducks on the grass / on the water; bird box on a pole (a seeded bird) | 200, 120, 252, 72 to 98 |
| `lamp` (`parkLamp`) | fluted iron post, caged lantern (lit glass), scroll arm with a hanging basket of flowers; pool + halo | 476 |
| `band` (`bandstand`) | octagonal brick plinth with steps, eight posts, lacy frieze, striped roof of stacked frusta, finial + pennant, music stands and a drum, BANDSTAND fascia; lit, no-landing strips, the plinth collides | 956 |
| `pergola` | a rose arch over a walk (posts at +-span/2 across x: turn it square to the walk), climbing roses, leafy top; only the posts collide | 1,324 |
| `bugs`, `sundial`, `stones` | bug hotel (logs, bamboo, pine cones, brick; BUG HOTEL plank); sundial (TIME FOR A KICK-ABOUT plaque); stepping stones (flat) | 669 to 942, 402, 168 |
| boards: `name`, `map`, `rules`, `drill`, `ssg`, `keepy` (`parkBoard(seed,region,w,h,roof,paint,both)`) | any atlas region on two posts, gabled roof or not, lettered both sides: LILY POND PARK; the park map (YOU ARE HERE); POND RULES; CONE DRIBBLE; SMALL-SIDED GAMES; KEEPY-UPPY CIRCLE | 92 |
| football: `jumpers`, `rebound`, `cones`, `stumps` | jumpers for goalposts (two clothes piles 3.2 m apart, a bag, a bottle, a ball); rebound wall (painted goal + targets, REBOUND WALL plank, worn strip); a zig-zag cone lane with a start line and flag; the keepy-uppy circle of log seats round a worn patch | 124 to 204, 338, 386, 382 |
| hilltop: `topo`, `cairn`, `alpine`, `finger`, `sname` | toposcope (stone drum, brass rim; its dial, laid flat with north = -z, draws an arrow to each landmark in `PARK_WORDS.topo.marks` from the summit: place it with yaw 0); walkers' cairn (a seeded pennant); alpine cushions starred with gentians / campions / saxifrage; the shared `fingerpost` (3 paint sets); the SUMMIT ISLE · 50 m board | 276, ~140, ~170, (fingerpost), 92 |
| shared: `bench` | `streetBench` (a = kind, b = paint) | see above |
- A place is a `ParkDef`: `rows` of `[kit, x, z, yaw, a, b]` and ONE `density` (`PARK_TIER`: .15 identity (name board, bandstand, arch, map, rules, lamps,
  rebound wall, stump circle), .3 trees / beds / boards / tables / duck house / fountain / bug hotel / sundial / cones / jumpers, .45 ducks / kite /
  blankets / benches / hedges / shrubs / bird boxes / lilies / reeds, .6 stepping stones / swimming ducks). `&park=<n>` overrides it (dev; 0 = bare).
  `PARK_FAR_FADE` (small pieces) and `PARK_NO_SHADOW` (flat pieces, blades, strings, things on the water) are the budget levers.
- Lettering: ONE 1024 x 512 atlas (`PARK_ATLAS`, `drawParkSigns`, wording in `PARK_WORDS`): +1 draw call a place, +1 texture. Regions `summit` and
  `topo` serve Summit Isle.
- Dressed so far: "lily-pond" (89 rows, 34.7k triangles at density .8; Stadium Park's Lily Pond and its lawns, x -210..-103, z 44..122); "summit-top" (19 rows, 2.7k triangles; Summit Isle's terrace round the Summit 5s pitch: a `ParkDef` with `ground` = the summit's drawn height, so rows stand on the hill).
- Shipped things the dressing keeps (pinned in `tests/comic-park.cjs`): every trail, the ring, the pond walk and stair walk, the pond rim all the way
  round (it is a walk), the water (swimming, koi, dragonflies), the jetty and the fishing stall, the shipped benches, trees, orchards, lamps, the LILY
  POND and STADIUM PARK signs, the stair walls, the Island Line (colliders 4.6 m + their size off the rails).

### Cloth in the wind (`lib/graphics/clothWind.ts`, Nov 28; built, not audited)
One vertex patch for all cloth in the merged paint chunks: no mesh, material or draw. A builder marks cloth once per flag:
`const m=b.at(); ...add the cloth parts...; b.cloth(m,KIND,amp,(x,y,z)=>[pin,along])` (`KitBuilder` and `PaintSoup`, `comicProps.ts`).
- `pin` 0 at the attachment (pole edge, cord, rail) to 1 at the free edge; pinned vertices never move.
- `KIND`: `CLOTH_FLAG` (pole flag: `along` = distance from the hoist 0..1; ripples, lifts in a gust, droops in a lull), `CLOTH_HUNG`
  (pennant, washing, banner, valance: swings from its top; `along` = how much it rides on its cord's sway, 0 without a cord; mark the
  cord itself with amp 0, pin 0), `CLOTH_RIM` (a canopy edge bobbing; `along` = turn round the rim).
- `amp`: metres at the free edge (about 0.12 x a pole flag's length, 0.3 x a pennant's drop, 2 to 3 cm for valances; max 0.6).
- One `cloth` call = one flag with its own seed: call it per pennant, not per line. Build cloth FLAT (the shadow is drawn at rest).
- The kit carries `Kit.cloth`; every `place` must copy it: `if(k.cloth)m.userData.cloth=k.cloth;` beside `vertexTint`. For a piece
  already in world space use `mesh.userData.clothAt=[KIND,amp,(x,y,z)=>[pin,along]]` (world.ts, the shipped Stadium Road line).
- Far-fade pieces (`userData.farFade`) and stadium-paint pieces are not animated. Reduced motion: x0.3 amplitude, x0.35 speed.
- Test: `tests/comic-cloth-wind.cjs` (add a new cloth kit to its `kits` list).

### Street bunting by data (`lib/town/comicStreetBunting.ts`, Nov 28)
`STREET_BUNTING['street-id']` is a list of lines: `{a,b,sag,shapes,size,gap,paints,seed,from,to}` (anchors in world metres; shapes
`tri | small | long | square | swallow`; `from` / `to` = [building, roof height]). `buntingKit(line)` makes one Kit a line (cord,
hooks, flags, each flag its own cloth); `dressStreetBunting` hangs them all (world.ts, comic look, `&bunting=0` off). Rules the test
checks: `buntingClearance(line) >= BUNTING_CLEAR` (4.6 m under the lowest flag tip), hooks `BUNTING_PARAPET` under the roof line,
irregular spacing, every line its own sag. Use the street's own wall / accent family for `paints`.
### Reef kit (`lib/town/comicReef.ts`; Nov 28 2026: everything under the sea, seen from above and in the dive view)
The plant / prop kit rules, for things under water: every piece is ONE non-indexed geometry with `position`, creased-smooth `normal`
(round shading under the banded light: no facets), `color` (three soft painted tones by height and by what faces up) and `aSway`
(0 rigid .. 1 at the tips; the reef shaders' existing vertex sway reads it, no CPU); base on y 0, sizes in metres, deterministic from
the caller's seeded `r()`. The kit is NOT placed by a dress file: the four reef systems keep their own placement, merging / instancing,
footprints and colliders, and swap the shape under `comicOn()`:
- fishing seabeds (`fishing/underwater.ts`, one merged mesh per spot): each shipped builder still runs first and is thrown away, so the
  seeded random advances as shipped and every piece lands where it does in the shipped look (`kit(shipped, comic)`);
- the clear-water window and the dive shoal preview (`clearKit()`: four instanced shapes painted neutral, the instance colour is the hue);
- the dive room (`graphics/diveRoom.ts`): kit corals / boulders / fans / anemones / ribbons through `Merge.add(g, m, seqPaint(g))`, and
  `comicSmooth` on every piece that stays (same triangles, round shading; box edges stay edges). Solids are the shipped ones.
Palette: `comicCoral(c)` draws any theme colour to the nearest reef hue family (`REEF_HUES`: pink, coral, orange, yellow, violet,
lilac, teal), saturated and mid-light; `comicRock(c)` = cool blue-violet stone; `comicGreen(c)` for grass and kelp; `REEF_PALETTE`,
`FISH_PALETTE` for callers without a theme. Each zone's own theme still picks the mix. tris from `node tests/comic-reef.cjs`.
| Piece | What it is / parameters | tris |
|---|---|---|
| `boulder(r,s,col,growth,flat,seg,rings)` | rounded lumpy rock, optional algae / coralline cap painted on top | 25 (5 x 3), 56 (8 x 4), 90 (10 x 5) |
| `brain(r,s,c,seg,rings)` | low dome with painted meanders | 35 to 84 |
| `branch(r,h,c,n,thick,upright,sway,spread,fork,sides)` | thick rounded arms that bend out and fork, blunt pale tips; `stag` = more, straighter; `soft` = thin swaying fingers | 20 an arm at 4 sides + 12 a fork |
| `fan(r,h,c,seg,rings)` | ONE solid scalloped plate on a stalk, painted bands and veins (not a spray of sticks); sways | 38 to 102 (two windings) |
| `table(r,s,c,seg,topY)` | bowl on a stalk, wavy pale rim, dark middle, shaded underside | 7 a side: 42 to 84 |
| `plate`, `barrel`, `tube`, `bubble` | ridged cap on the sand; fat vase sponge with a dark well; 2 to 4 tube sponges; a mound of round heads | 40-50, 42-49, 30 a tube, 30 a head |
| `anemone(r,s,c,foot,n,lite)` | fat foot and a crown of thick swaying tentacles | 63 (lite, 5) to 150 |
| `grass(r,h,base,tip,n)`, `kelp(r,h,base,tip)` | soft leaf-shaped ribbons; wide wavy ribbons with round leaves | 6 a blade (two windings), ~66 |
| `star`, `urchin` | puffy five-arm star; round body with spines | 10, 42 |
| `clearKit()` | mound (a bommie of domes + tubes), branch, fan (stacked table corals: a standing fan is a line from above), grass | 179 / 206 / 112 / 36 (shipped 290 / 248 / 100 / 48) |
| `comicFish(g,seed,neutral)`, `comicTwoTone(g,back,belly)` | repaint a fish model in place: smooth normals, saturated body over a pale belly, one of four patterns by seed (dark back, bars, side stripe, spots), eyes kept; silver fish take a `FISH_PALETTE` colour | same triangles |
- `KIT.two=false` where the caller's material is double-sided (the dive room's sway draw): one winding, half the triangles.
- Costs (same views, shipped kit -> comic kit): clear-water reef 14,636 -> 12,458 triangles at North Beach, 42,626 -> 34,451 at the cafe
  cove; fishing seabeds 91,315 -> 88,149 over the 20 shore spots (phone 50,699 -> 49,218); Ball Crate Reef dive 72,521 -> 70,024 on
  a desktop. No draw call, material or texture added anywhere.
- Not done: the fishing spots' ambient fish (fishSchools.ts: several animals in one geometry, already painted per species in its own
  fragment); the wreck, arch and goal are only smoothed.

### Sea animals (`lib/graphics/comicSeaLife.ts`, Nov 28 night; motion built, not audited)
The big animals draw with UNLIT basic materials, so the look's bands never reached them. Under the look each species' own pattern
fragment (spliced before the shared `seaVeil.ts`) paints: the three band tones from the island sun's direction (`csBand`: shade .78,
lit 1, highlight 1.07), ONE crisp waving countershading line (sea-blue back over a cream belly, `COMIC_SEA_PALETTE`), species marks in
object space, and eyes with a highlight. Comic geometries paint the BODY pure white as a marker (`markBody`); fins keep a flat colour.
- Whale shark: spots in staggered rows (smaller and denser on the head), pale bars on the mid body. Humpback: ragged mottled belly
  edge, pale throat grooves under the head, small dark knobs, white flippers with a blue-grey trailing half. Sharks: steel-blue back,
  five gill slits, eye, darker dorsal / tail tips, a tail beat travelling nose to tail (per-instance phase). Rays (both materials;
  the lit surfacing one keeps its own light): deep blue top lightening to the wingtips, white shoulder chevrons, pale belly with a
  dark trailing rim, the per-instance tint kept (eagle / sting rays). Turtle: cleaner, more saturated paint (`comicTurtlePaint`).
  Explore zone fish: reef palette per fish, round shading, a tail wag; jellies: bell pulse, tentacle sway, a soft rim glow.
- Surface: a manta breach leaves and re-enters with `ballEffects.splash`; a humpback's fluke lift too (pooled rings, comic only).
  The whale sharks' seabed silhouette and fin wake were already there.
- Cost: same geometry, triangles, draws and counts per tier as shipped (`tests/comic-sealife.cjs`); the motion is one sine per vertex
  on each system's existing time uniform and heat control (still on the hot tiers / reduced motion).

### Places added in the coverage pass (Nov 28)
- `SUMMIT_TRAIL` (park, .5): trailhead at the sandbar landing + the climb; rows placed with `offTrail(path, sample, side, out)` off
  `SUMMIT_PATHS`, colliders only where the slope is under 0.3. New park board `tmap` (region `trail`).
- `EAST_JETTY_WALK` (harbour, .4): rows on the rock flank 3.45 m off `JETTY_PATH` (`J(kit, s, side)`), outside the rail.
- `LONG_BALL_BEACH` (beach, scatter .5, no edge): the rest of North Beach; regions `longName` / `longRules`.
- `CAY_SANDS`, `CAY_FARM` (park, .6): Coral Cay's court strip, hostel yard, zipline landing, the farm. Boards `cname` / `crules` /
  `fname` / `frules`; the park atlas is now 1024 x 1024 (regions below y 512 are these four). Missing kits (not made, rollout only):
  hay bale, hen coop, water butt, produce crate, kit-style farm fence / gate, a queue rail.
- Each new place brings its kit's one signs mesh (+1 draw call when in view), like every place before it.

### Hillside kit: Summit Isle (`lib/town/comicSummit.ts`, Nov 28; owner: "move the summit hillside up the list, since that's most visible")

A hill is read from 100 to 300 m (the train, the sea, the other islands), so it is dressed at HILL scale: tone bands, clumps and
silhouettes, not small props. Everything lands in draws Summit already makes (terrain vertex colours, the sector ground pieces, the
baked sector props): **no new draw call**. Dev: `&dev_hill=0` builds the comic Summit without the pass (before / after, heat A/B).

| Piece | What | Data / call | Cost |
|---|---|---|---|
| Hill paint | three tone bands with soft painted edges that follow the folds and a painted light from the south-west (sunlit shoulder, mid slope, cool folds), contour bands (the grid's rings are contours), drier grass near the top, scree / bare-earth patches, worn verges along the trails | `summitHillPaint` on each terrain vertex colour; patches in `SCREE` | 0 triangles, 0 shader |
| Goat track | a worn zig-zag footpath up the west face, draped like the trails; visual only (no carve, no map line) | `GOAT_TRACK` ([bearing, height] corners) | ~0.5k |
| Hill ink | the slopes use `summitHillMaterial` (alpha 0.25 in the look's target): the ink pass adds 0.02 to a hill pixel's own slope, so a fold in front of a fold is not inked; the skyline keeps its line | `comicLook.ts` composite (one multiply-add) | 0 |
| Round crowns | every leaf-cluster crown on Summit (rigged trees, orchard lobes) is redrawn as one closed rounded mass a cluster in the crown's own three tones banded by height; trunk, collider, fruit rig and sway unchanged | `summitDomeCrown`, `summitDomeLobe` | 42 / 36 a mass |
| Shrubs | the shipped icosahedron bushes become rounded painted domes (same spot, size, collider) | `summitShrubSoup` | 35 to 65 |
| Tree clumps | pines (park conifer on a bare trunk) and round trees in groups of 3 to 6, open grass between; no fruit rig, not tree sites; trunk colliders, tree assets (no landing on crowns) | `HILL_CLUMPS` [bearing, height, trees, kind, spread] | pine ~95, round ~110 |
| Outcrops | a big rounded rock (lit top, mid sides, dark foot, moss cap) with smaller ones leaning on it; solid; painted scree under the high ones | `HILL_OUTCROPS` | ~140 an outcrop |
| Gorse, flowers | low gorse domes in drifts with flowering tops; alpine flower drifts in one colour each (pink, gold, white) strung along the contour | `HILL_GORSE`, `HILL_FLOWERS` | 35 a bush, 3 a flower |
| Trail fence | post-and-rail on the climb's steep side, 2.4 m off the tread's centre, no collider | from `SUMMIT_PATHS[1]` | ~30 a bay |
| Goat-track spots | two stone benches at viewpoints, a wayside shrine (stone house, red gabled roof, gold lamp) | `GOAT_SPOTS` | < 80 each |
| Cuttings | outside BOTH portals: coursed stone retaining walls in running bond that step down with the bank, a coping, a drain with a culvert mouth, ivy tongues and caps, shrubs on top, a low end pier | built from `TUNNEL.west / east` and the track curve | ~1.4k both portals |
| Pennants | a string of cloth pennants between two timber poles (cloth wind, the street bunting's kit); two on the summit rim | park kit `pennants` (yaw 0, a = span, b = heading) in `SUMMIT_TOP` | ~250 a line |

Rules: bearings are degrees round the peak (0 = east, 90 = south; the west portal is ~150, Coral Cay looks at ~260); a new row
goes through `free()` (trails, goat track, the open Island Line, the terrace, landmarks, every shipped collider), so nothing shipped
moves; most of the hill is too steep to walk, so colliders there only matter to balls and flyers. Not the rail kit's: the signal by
the west portal and the overhead wire (`railComic.ts` / `trainWorld.ts`). Checks: `node tests/comic-summit.cjs`.

### How to dress a place (short form of "The dressed-place recipe")
1. Shoot the "before" (`comic-look/scripts/cafe.cjs`, add the spot to `VIEWS`), Sunset low camera first, then Day play camera.
2. In the place's builder add an `if(comicOn())` branch that calls one `dress<Place>Comic(tools,place)` in its own file.
3. Lay out rows of kits: ~0.5 props per m2 on the floor, one opening with depth + two signs + one hanging thing + two planters per
   10 m of wall, one object with a story; pin variants by hand where neighbours repeat; our own names on the signs atlas.
4. Lights: `lit(...,1+DUSK_LIT)` + `glowSpot` per light. Colliders for anything solid. Count triangles (`STATS=1`): stop at ~+30k.
5. Check the island-wide systems in the new frame (sand, shadows, ink, palms, people) at Sunset and Day, then shoot the "after".
6. Cost: `PRESENT=1 R=16 SPOTS=<place> node comic-look/scripts/gpusplit.cjs` (alternating A/B in one browser, canvas resolve counted;
   heat-ab.cjs left the current look's canvas MSAA resolve out of the timed span) at the place, with the load under ~4.

### Fishing view (`lib/graphics/comicFishing.ts`, Nov 29 2026; `&fishing=0` = before; built and looked at headless, not audited on a phone)
The fishing view draws in the island's own renderer, so the island's bands / ink / grain already reach it; this pass converts what the
fishing code draws itself. THE WATER IS NOT TOUCHED (owner): no water shader, shore wave, foam, tone map, palette or grading change.
- Catch (held, reeled, swimming to the float): smooth normals with fins as creases (`fishModels.ts`), so the bands read as painted
  tones, not facets; a crisp waving countershading line (pale belly, slightly darker back) for side-on swimmers; self-lift .12 -> .05.
- Ambient fish (`fishSchools.ts`): smooth tones, a crisp waving belly line in their own program (cache key + `c`).
- Rod / reel / line / float: no metal shine (golden rod too); the line is ink `#231a2e` (still turns red under strain).
- Water signs, splashes, bite "!" and flash, drops, foam, sparkles, jumpers (`fishingOverlay.ts`, ONE draw): the same kinds drawn with
  hard edges, ink inside the shape, cut not fade, motion on twos (`COMIC_OVERLAY_FRAG`), keeping the target alpha (no screen ink).
- Stalls: kit paint per palette slot (`COMIC_KIOSK_PALETTES`: invented harbour clubs), passed in by fishingWorld (`comicKioskPaint`;
  the kiosk kit still imports three only). Boats: `COMIC_BOAT_PAINT` per look key. Deep column: flat shafts / dots / jellies, no additive.
- Cost: no new draw, material slot, texture, light or shadow caster; same triangles. Test: `node tests/comic-fishing.cjs`. Shots:
  `node scripts/shoot-comic-fishing.cjs <out> look=comic [fishing=0] w=1400 h=820` (dev hook `__fi2.openFishing(spotId)`).

### Vending machines and island gashapon machines (`lib/graphics/vendingComic.ts`, Nov 29 2026)
Everything below runs only under the look (`tests/comic-vending.cjs` builds every machine with the look off and on and compares).
- **Cabinet** (`comicCabinetExtras`): appended to the machine's ONE merged mesh after the shipped parts (same material, same draw; the
  close-up's cut ranges, the pick box and the collider are the shipped ones: `pinShippedBox`). Canopy lip with a lit strip, kick
  plate with rivets, feet, and on each side a panel frame, vents, rivets and a football decal (flat details are single quads).
  Free-standing machines carry a lit header sign in one of three shapes (`vendingHeaderShape`: board / arch / crown, by data);
  shop-front, stadium and drink machines keep a low top. Colourway = the machine's own `color` / `light` / `ink`.
  420 -> 732-835 triangles a machine.
- **Unlit parts** (sign, lit strips, the close-up's back panel and spots) sample a white swatch of the machine atlas (`VC_ATLAS.glow`):
  the machine material already shows printed texels unlit and brightens them at night, so they need no light and no second material.
- **Soft pool**: `vendingGlowSpots()` feeds `COMIC_GLOW_SPOTS` (the island's one instanced pool draw; Sunset / Night).
- **Inside** (`comicBayExtras`, built only while a machine is open): back panel in two flat warm tones, a spot of light per bay, lit
  strips under the header and each shelf, a stand under each product; the glass is two diagonal bands with a hard edge.
- **Painted face**: the canvas painters in `vendingMachines.ts` branch on `vendingComic()` with the `VC` palette (price cards,
  flip-sign header, retro display, coin plate, tray flap); the in-use HTML face mirrors it in `VendingFace.module.css` under
  `.face[data-look=comic]` (every comic rule is scoped to it; no rect of a hit area changes). Text is DOM / canvas print drawn over
  the picture, so the ink pass never touches it.
- **Items**: gear and animal costumes are snapshotted through the look's own shader chunks, day light and tone curve
  (`comicPreview`: the chunk swap around one render, no ink pass so the cut-out keeps its alpha), then inked by the face (a hard
  `drop-shadow` outline). Balls keep their baked picture and get a painted shade band, a hard highlight and an ink line clipped to
  the ball (`comicBallOnCell`: a wash, never a repaint). Books and packs get a band, a highlight and an ink line in
  `drawVendingProduct`. Only the vending machine passes `comic` to the preview hooks: the backpack and wardrobe keep theirs.
- **Gashapon** (`gashaponMesh.ts` `comic`): a two-patch highlight on the dome, a small hard highlight on the front capsules, a crank
  with a dark backing ring, hub bolt and counterweight; a small pool at Sunset / Night (`gashaponWorld.ts`). All in the town's
  paint batches (no new draw); the live copy and the arcade room's two machines build from the same pieces.

## Preview views (small 3D canvases): one helper (Nov 29 2026)

The look is switched on per renderer, so every canvas outside the island and the rooms drew the shipped look. The small previews now
go through ONE helper, `lib/graphics/comicPreviewLook.ts` (`tests/comic-previews.cjs`):

| View | File | How |
|---|---|---|
| Character preview (title / creator / wardrobe / position guide) | `components/CharacterPreview.tsx` | `installComicPreviewLook(renderer,scene,{ink:'pass',lights:{hemi,key:sun},plinth})` + the CSS stage (`ComicPreviewStage.module.css`, tone sky / coral in place of the blue / pink fill) |
| Gashapon toy viewer (in game and `/toy-lab`) | `lib/gashapon/toyViewer.ts`, `GashaponToyViewer.tsx` | the same call (adopts the shadow key + hemisphere, stand sized to the toy) + `.root[data-look=comic]` stage |
| Shop / backpack pictures | `components/StorePreviews.tsx` | rendered once to an image: `vendingComic.comicPreview` shading + `comicCutoutInk` (2D), live balls get `comicBallOnCell` |
| Costume pictures | `components/CostumePreviews.tsx` | the same |

- **Switch**: `comicPreviewOn()` = `?look=comic` (all these views live on `/play` or a lab page that already carries the query; nothing
  is stored). `&previews=0` shows them as before (review pairs). Without the look every preview is unchanged: the helper returns null.
- **Shading**: the island's chunks (`comicChunks`) and AgX are swapped in around each draw of that renderer, so a bean / kit / ball /
  toy is shaded by the same program as on the comic island. No grading afterwards. Studio lights: the Day preset, key at
  `STUDIO.key` (0.9) of the island sun, a rim at 0.3.
- **Cost**: thumbnails (pictures rendered once) get NO render pass and no target: their ink is drawn in 2D on the snapshot. Only the
  one hero canvas on screen (`ink:'pass'`) pays for one render target + one full-screen triangle (the island composite with the
  picture's alpha kept), on frames it draws anyway (both hero views sleep when idle); dropped at heat tier >= 2 / Battery saver.
  No extra WebGL context anywhere. Ink width = `comicPreviewInkPx(canvas height)`: about 1 % of a 100 px thumbnail, 0.45 % of a 480 px hero.
- **Review page**: `/preview-lab?view=onboarding|wardrobe|position|grid&look=comic` (dev only); pictures by
  `scripts/capture-comic-previews.cjs`.

### How to adopt it in the next views
1. Call `installComicPreviewLook(renderer,scene,opts)` right after the renderer and its lights exist; keep the result; call
   `look?.dispose()` before `renderer.dispose()`. It returns null with the look off: write no other branch for shading.
2. `ink:'pass'` only if the view is ONE large perspective canvas. Several canvases at once, or pictures rendered to images: leave
   the default and ink the snapshot with `comicCutoutInk(canvas,w,h,shownHeight)`.
3. Pass `lights:{hemi,key}` to keep your own lights' positions and shadows (their colour / strength become the look's), or
   `lights:false` to keep your lighting entirely (bands still apply to every directional light).
4. For the stage: make the scene transparent (`scene.background=null`, an `alpha:true` renderer) and add
   `ComicPreviewStage.module.css` `.stage` to the canvas's host (`data-comic-tone` sky / coral / cream), or `plinth` / `ground` in 3D.
- **Pop-up book reader** (`PlayerBookScene.tsx`): one perspective canvas: `ink:'pass'`, `lights:false` (the book has its own page
  light); check the paper pages against the ink's crease threshold first (page edges are close in depth).
- **Museum ball viewer and 3D exhibits**: the room already runs `installComicRoomLook` on its own renderer; a viewer with its own
  renderer takes `ink:'pass'` + `plinth`; ball colours stay exact (no grading), as in the Kit Shop.
- **Fishing view**: perspective, one canvas: `ink:'pass'`, `lights:false`; water / transparent materials are not inked (no depth
  write), as on the island. The composite is perspective-only: an orthographic view needs `comicRoomLook`'s depth read instead.

## Stadium bowl interior (Nov 29 2026, coverage batch F rows 6 and 24)

`lib/town/stadiumComic.ts`, on under `?look=comic`; `&stadium=0` = the bowl as shipped (before / after). Test: `tests/comic-stadium.cjs`.

- Colours: one main (the club's teal: seats `#4f9186 / #5fa093 / #43857b` by block, trim `#244d49`) + one accent (gold `#d9bd5c`), cream
  lettering, neutral concrete and steel. Drip FC marks, every sponsor board and the screen's content are untouched.
- Seats: the shipped benches, back strips and per-seat back tops (same sizes: nothing a sitter touches moves) as ONE painted kit with a
  paint per seat: DRIP FC in the west stand's seats, FUT | BOL either side of the gate, ISLAND in the north stand, gold diagonals south
  (`SEAT_WORDS`, `seatColour`). No hidden faces; out of the shadow pass.
- Dressing (one kit, painted quads only): gold step nosings and row numbers on all 14 stair aisles, a block letter per aisle (floor +
  a sign at the back rail), EXIT portals over the 8 back stairs, toe boards / mid rails / fan banners on the concourse rail, the NORTH
  BANK board, stand names on the end walls (TIDE STAND, GATE STAND, NORTH BANK, SCREEN END), gold caps and stays on the ad boards,
  dugout bucket seats + HOME / AWAY fascias, the players' tunnel, mast plinths / hoops / platforms / lamp grids, and the big screen's
  frame (cheeks, cap, sill, speaker stacks, a catwalk with the ISLAND VISION plate, bracing). Lettering = a 5 x 5 block font as quads
  (`FONT`, no atlas, no texture).
- Roof trusses are boxes inside each roof's own mesh (`comicRoofTruss`), so they fade with the roof.
- Crowd (`stadiumCrowd.ts`, still one instanced draw, the shipped 72-triangle bean): shirts in families (home teal / gold / cream, a
  coral away end in the north stand's east block), sizes 0.74-1.14, and in the fragment shader stripes / hoops / sashes, neck scarves,
  four hair tones, bobble hats and caps; the stand flags fly the club's colours.
- Heat: 0 new draws, 0 materials, 0 textures (both kits join the stadium's own paint batches); +13.5k triangles in the main pass, the
  14.6k seat triangles leave the shadow pass. Frame-cost A/B numbers and their noise: see `comic-look/audit/STADIUM-NOV29.md`.
