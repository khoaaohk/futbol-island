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
Static cost (tests/comic-look.cjs): composite 134 ALU / 6 reads with tier 1 (budget pinned Nov 28); 167 / 14 on far pixels with tier 2.
Running cost (Nov 28 heat pass, ROLLOUT-1.md MORNING SUMMARY 5): the composite alone is ~3 % of the frame; the look's real price is
the scene-to-texture with 2x MSAA and its resolve (0.5 to 1.5 ms on an Apple GPU). Comic materials alone are 0.5 to 0.8 of the shipped ones.

## Sea, redesign (`&sea=comic2`, proposal until the owner picks it)
`waterSurface.ts` `COMIC_OCEAN2`: smooth depth ramp, painted shallows (sand, rocks, coral heads, fish in rows) that fade out where the
real seabed shows (the clear window / swimming), contour wave lines that move in with the swash, a scalloped foam front with a lace
sheet behind it, glints along the sun. 1611 ALU / 19 reads against the shipped 1950 / 20.

## Catalogue: what exists, how to call it, what it costs
Everything below is comic look only, deterministic by position (`seedAt(x,z)`), and adds 0 draw calls / materials / textures unless
stated. "tris" = triangles per use, counted from the builders on Nov 27 (seeds 3, 7, 11, 19). A place is dressed by data: a list of `[kit, x, y, z, yaw]` rows passed to the place's `place()`.

### Island-wide systems (no per-place work; check a new place against them)
| System | Where | Parameters | Cost |
|---|---|---|---|
| Light bands, shade, clean shadow cut | `comicLook.ts` prototype chunk | `COMIC_SHADE`; shadow cut at half coverage | 4 shadow reads (16 shipped) |
| Ink + paper + depth softness | `comicLook.ts` composite | `COMIC_GRAIN`, `COMIC_DEPTH`, `COMIC_GROUND_MARK`; `&dof=0/1`, `&paper=old` | 134 ALU / 7 reads a pixel; 167 / 15 on far pixels with the blur |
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
| `shadeTree(seed,h,{blossom,ball})` (`comicPlants.ts`) | a leaning trunk, limbs, a crown of SEPARATE leaf masses in three flat tones, so its cast shadow is broken (dappled) with no texture or pass; flame blossoms; a football stuck in the crown | 812 |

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
  station; 26,941 tris, 127 rows). In view: +1 to +3 draw calls, +9k to +11k triangles at the cove, +25k to +29k at the sands.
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

### Building facade kit (`lib/town/comicFacades.ts`; one entry per building in `lib/town/comicFacadesDress.ts`)
A building with a `FacadeDef` (keyed by its `house()` label) is drawn by the kit instead of the shared soft house: its own wall, base,
trim, roof and awning paints, its own shop, storeys, roof and extra storeys. Footprint, collider, door spot, building record and
walkable roof height are the shell's (`tests/comic-facades.cjs` compares them with the shipped look). `&facades=0` shows the soft houses.
- Layers (all in the chunk's casting paint batch, 0 draw calls): `shell` (plinth, wall, base-storey skin, string courses, cornice,
  roof deck: `softPrism`, rounded where the collider is), `mid` (kept at any distance: window plates and glass, awnings, balcony
  slabs, bays, fascia, parapet, mural, washing, ivy's first leaf), `fine` (near only: bars, sills, shutter slats, railings, goods,
  brackets, pipes, plants; tagged `lampNear`, so the batch drops it beyond `LAMP_LOD.near` 60 m, 32 m on a hot phone, and it is
  out of the shadow pass), `lit` (`1+DUSK_LIT`: lit windows, shop windows, lamp glass, bulbs), `masses` (extra storeys and solid
  roof furniture, each its own piece: a roof obstacle, landable on its level top).
| Piece | Variants / parameters | tris |
|---|---|---|
| shop front (`shop`) | kinds `bakery` (loaves, buns, cakes, baguettes), `boots` (boots, balls), `fish` (ice slab, fish, price cards), `kit` (shirts on a rail, scarves, balls); riser `tile` / `panel` / `plank`; fascia with the name, piers, recessed door with lit transom and step, lit display, chalk board, wall lamp + glow spots | 500 to 900 |
| `awning(f,x0,x1,y,out,drop,n,c1,c2,style)` | `slope`, `box` (closed ends, deep valance), `scallop`; flat cloth strips on iron arms (22 degrees: never a level canopy) | 8 to 10 a stripe |
| hanging sign | `bun`, `boot`, `fish`, `ball` on an iron bracket, painted both faces | 110 to 150 |
| windows (`FacadeRow.win`, `kind+flag`) | `sash`, `shut` (shutters), `arch`, `bay`, `french`, `port`, `clock`; flags `balc`, `box` (flower box), `awn`, `hood`, `lit`, `dark`; blinds / curtains by seed; about half are lit | 14 (far) to 90 |
| `balcony` | iron bars, solid panel with a ball roundel, cross-braced; two things by seed: pot, washing, ball, club flag | 110 to 190 |
| wall pieces | downpipe with hopper, wall lamp (lit + `glowSpot`), vent, quoins, string courses, `ivy` (`def.ivy`), mural (sunburst + ball + lettering) or painted advert (`def.side`), a line strung to the next building (`def.span`: `bunting` / `laundry`) | 30 to 400 |
| extra storeys (`def.masses`) | `flat` (parapet), `mansard`, `hip`; own wall / roof paints; own window rows | 30 to 60 + windows |
| roof (`def.roof`) | solid: `tank`, `stairhead`, `flue`; decoration: `chimney`, `skylight` (lit), `garden`, `pergola` (bulbs, glow spot), `aerial`, `dish`, `laundry`, `sign` (lettering, bulbs), `vent`; a 6th number lifts a piece onto a mass | 20 to 250 |
- Rules: every solid roof piece is its own `put` with a level top at its bounds' top (world.ts's roof scan then makes it a roof obstacle,
  landable from 0.9 m across; it is also in `walls`, so the hidden-player marker and balls see it); decoration has no level face 0.4 m
  or more across standing over 0.4 m above the surface under it; nothing solid in a def's `lane` (Bakery Row's roof ramp run). Extra
  storeys go UP only: a shell is never lowered (its roof height is gameplay); fewer, taller storeys in `rows` make it read lower.
- Lettering: ONE 1024 x 512 atlas and material a street (four building slots: fascia, rooftop sign, mural / advert, chalk board;
  `drawFacadeSigns`), one signs mesh: +1 draw call and +1 texture a street, and the soft house's own name board (a texture and a draw
  call per building) is not built. Our own names: The Hot Cross Bakery ("every bun a pinpoint cross"), Studs & Laces (boot menders),
  The Offside Trap (fishmonger; the mural teaches "stay onside: level with the last defender").
- Dressed so far: Bakery Row (BAKERY, RUA DO SOL, FISH MARKET, facing Palm Street Futsal, one block west of the Town Square). Per
  building, soft house -> comic far / near triangles: 2,238 -> 1,682 / 5,041; 1,878 -> 2,482 / 6,225; 2,680 -> 1,872 / 4,582.
- The old awnings read as boulders because each stripe was its own puffed box or barrel strip (a 0.35 m chamfer on a 0.10 m slab,
  tilted 8 degrees): the ink drew every pillow's outline and the shade bands rounded it. The kit's awning is one sheet of flat strips.
- Add a building: one `FacadeDef` in a street's list in `FACADE_STREETS` (a new street = a new list: its own atlas and signs mesh).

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
| `tree` (`parkTree(seed,h,kind)`) | a = 0 round (the shared `shadeTree`), 1 blossom (+ a pink cloud), 2 tall (columnar poplar), 3 willow (dome + two rings of hanging curtains; leans to +z: face it to the water) | 660, 980, 424, ~900 |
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

### How to dress a place (short form of "The dressed-place recipe")
1. Shoot the "before" (`comic-look/scripts/cafe.cjs`, add the spot to `VIEWS`), Sunset low camera first, then Day play camera.
2. In the place's builder add an `if(comicOn())` branch that calls one `dress<Place>Comic(tools,place)` in its own file.
3. Lay out rows of kits: ~0.5 props per m2 on the floor, one opening with depth + two signs + one hanging thing + two planters per
   10 m of wall, one object with a story; pin variants by hand where neighbours repeat; our own names on the signs atlas.
4. Lights: `lit(...,1+DUSK_LIT)` + `glowSpot` per light. Colliders for anything solid. Count triangles (`STATS=1`): stop at ~+30k.
5. Check the island-wide systems in the new frame (sand, shadows, ink, palms, people) at Sunset and Day, then shoot the "after".
6. Cost: `PRESENT=1 R=16 SPOTS=<place> node comic-look/scripts/gpusplit.cjs` (alternating A/B in one browser, canvas resolve counted;
   heat-ab.cjs left the current look's canvas MSAA resolve out of the timed span) at the place, with the load under ~4.
