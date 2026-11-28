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

### How to dress a place (short form of "The dressed-place recipe")
1. Shoot the "before" (`comic-look/scripts/cafe.cjs`, add the spot to `VIEWS`), Sunset low camera first, then Day play camera.
2. In the place's builder add an `if(comicOn())` branch that calls one `dress<Place>Comic(tools,place)` in its own file.
3. Lay out rows of kits: ~0.5 props per m2 on the floor, one opening with depth + two signs + one hanging thing + two planters per
   10 m of wall, one object with a story; pin variants by hand where neighbours repeat; our own names on the signs atlas.
4. Lights: `lit(...,1+DUSK_LIT)` + `glowSpot` per light. Colliders for anything solid. Count triangles (`STATS=1`): stop at ~+30k.
5. Check the island-wide systems in the new frame (sand, shadows, ink, palms, people) at Sunset and Day, then shoot the "after".
6. Cost: `PRESENT=1 R=16 SPOTS=<place> node comic-look/scripts/gpusplit.cjs` (alternating A/B in one browser, canvas resolve counted;
   heat-ab.cjs left the current look's canvas MSAA resolve out of the timed span) at the place, with the load under ~4.
