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
Static cost (tests/comic-look.cjs): composite 108 ALU / 7 reads with tier 1; 141 / 15 on far pixels with tier 2.

## Sea, redesign (`&sea=comic2`, proposal until the owner picks it)
`waterSurface.ts` `COMIC_OCEAN2`: smooth depth ramp, painted shallows (sand, rocks, coral heads, fish in rows) that fade out where the
real seabed shows (the clear window / swimming), contour wave lines that move in with the swash, a scalloped foam front with a lace
sheet behind it, glints along the sun. 1611 ALU / 19 reads against the shipped 1950 / 20.
