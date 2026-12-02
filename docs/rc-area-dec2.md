# RC-AREA (Dec 2 2026, early morning): "island by area" on the live base, shipped DARK (`pb_area`)

Branch `rc-area`, worktree `.claude/worktrees/rc-area-wt`, from `rc-rooms` 775d6bce (= origin/main). NOT pushed (the coordinator pushes).
Build `.next-rcarea` of the app code at 4dd3783e (later commits: tests / dev toolkit / this note only) served on **:9851** (`-H 0.0.0.0`,
comic default), left running. `public/island` = bake **comic-c80f9c5be8** (area layout), `_ringsref` NOT in it (kept at
`_recovery-nov20/rc-area/_ringsref` for packs-stable / area-packs). :9831 (area-load-2) and :9841 (rc-rooms) stopped by PID;
`area-load-2-wt/.next-area3` and `rc-rooms-wt/.next-rcrooms` deleted. Probes + logs: `_recovery-nov20/rc-area/` (upgrade.cjs, train.cjs,
combo.cjs, shots-diff.cjs, mem*.jsonl, travel.json, failures.txt, gate.txt, suite.txt, fileset*.txt); session harness reused from
`_recovery-nov20/area-load-2/` (mem-session.cjs, travel.cjs, measure.cjs). Pictures: `~/Desktop/futbol-rc-area-views/`.

## Merges + resolutions
`git merge area-load-2` (a798cf0b): 3 conflicts, everything else clean (Town.tsx, islandPacks.ts, prebuiltIsland.ts, prebuiltSignals.ts,
townBake.ts, tests). Kept BOTH sides in each:
- `components/root/islandPreload.ts` (title prefetch): area-load's `if(P.areaOn())await import(areaResidency)` + `choosePackPath({..,area:!!m.full})`
  AND the base's tex-load start (`pb_tex|pb_snap` -> `startIslandTextures({manifest:m})`; the arrival view keeps `m.textures` via `...m`).
- `scripts/bake-island-stable.cjs` `restable()` manifest: the base's `textures` entry AND area-packs' `manifestExtra()` + `arrival`.
- `scripts/bake-island.cjs`: the base's snap writer AND area-packs' `FI_RINGREF` copy (tests only), both before `restable`.
- `.vercelignore`: + `!scripts/island-area-plan.cjs` + `!scripts/area-node.cjs` (require graph: bake-island-build -> bake-island ->
  bake-island-stable -> island-area-plan -> (lazy) area-node -> lib/town/areaPacks.ts + lib/town/venues.ts via typescript; lib is deployed).
- `lib/prebuiltPath.ts`: unchanged by the merge (the chooser's `area` argument lives in islandPacks.ts `choosePackPath`).
- NOT area-tagged yet (whole-island files, loaded exactly as today, any switch): the snap files (materials / handles / leftovers), the
  town files (town / town-shore), the 19 picture atlases + their manifest. Tagging them by area is a later job.
- Also fixed: `tests/heat-pass3.cjs` / `heat-pass4.cjs` source pins broke when area-load inserted `areaFrame(...)` after
  `positionStore.frame(...)` (red in the full suite; area-load-2 never ran it); pins now accept the call. Toolkit: area-load-2's fixes
  folded into `scripts/dev/release` (play() never taps "Play with friends", failures `Q=`, views-diff waits for area residency).

## Interaction rules (step 2)
- **(a) Snapshot mode + pb_area=1: works together, no rule needed.** Every chunk's slot (all 977, from chunks-meta) gets its material from
  the material table at slot creation (`prebuiltSlots(scene,new Map(),snap.mats.byKey)`), before any geometry arrives; a phase-2 fill only
  moves geometry into the slot (`fillSlot`), so late chunks render with the table's material. Leftovers + handles are one whole-island file,
  resident before frame 0 as today. Proof: all-switches run below (`snap:placed`, `area:phase1 49/96`, stadium travel fills, 0 errors).
- **(b) Rooms in-page:** while the island is paused (`lib/videoPlayback` `isVideoPlaying()`: RoomLayer's `holdIslandCover`, also films and
  the gashapon covers) phase 2 starts no request and uploads nothing (the room may draw on the shared renderer); in-flight packs wait in the
  queue; on resume (`subscribeVideoPlayback`) the plan + uploads continue. Beacons `area:pause` / `area:resume`. Test `area-load 9`
  (cover held 1.5 s: 0 fills, 0 requests; released: fills resume). Browser: Konbini inside 4 s = 0 fills / 0 pending.
- **(c) Title-warm guard + idle marks:** the islandPreload conflict touched only the prefetch body; the guard (`armTitleWarm ->
  judgeTitleWarm`) in front is the base's, unchanged. Gate (island-preload, load-switches, fastload, load-progress, return-warm,
  crash-record) 28/28. With pb_area=1 the title warm warms only the arrival set (area-load-2).
- **(d) fl_pace:** a phase-2 frame uploads at most `min(2 MiB, paceSliceBytes(budget))` and stops after the pace budget's ms (phone 6 ms,
  desktop 12 ms) when `fl_pace=1` (`frameBudget()`); without fl_pace exactly area-load-2's 2 MiB / no time cap. Test `area-load 9`.

## Small open items closed (step 3)
- Summit map travel: Town `go('summit')` now holds on the GATE's own rule set (`areaHoldPoint(SUMMIT_LANDMARKS.gate, 'map-summit')`, lands
  643,133) instead of the station's baked `st-summit` (504,193): **0 pop-ins** (was 1). No bake change.
- `next.config.mjs`: `materials|handles|town-<12hex>.json.gz`, `leftovers-<12hex>.bin`, `town-shore-<12hex>.bin.gz` under `/island/p/` now
  `public, max-age=31536000, immutable` (+ octet-stream). Checked on :9851: all 7 named files + packs immutable, `current.json` no-cache.
  (Names = sha1 of the decoded bytes, verified.) CSP lines untouched.

## THE GATE: switch OFF on the area bake = live
Only difference for every player: the island arrives as 96 area packs instead of 64 ring packs (same 977 chunks, same bytes +0.10 %).
- **Node:** prebuilt-exact, prebuilt-image (scene hash), comic-inert, area-packs, packs-stable (incl. the regrouped release), snap-load,
  snap-bake, tex-load, town-bake, prebuilt-path, island-preload, rooms-inpage, pace, load-switches, area-load: **15/15 PASS**.
  New `area-load 10` (ring -> area with a warm cache, switch off): 64 live ring packs cached, 96 area packs fetched (9.31 MiB), every
  chunk once, ring-only entries cleaned, cache = 96, second visit 0 requests.
- **routing.cjs 5/5:** iPhone / iPad `packs` true/done 977 chunks, 96 pack requests (live 64); desktop / Pixel / iPhone pb0 device, 0 island reqs.
- **failures.cjs 14/15** playable, table case-by-case identical to area-load-2's / RC-DARK's (stall 35.6 s, reset 27.5, blockall 18.7,
  hangall 25.7, manifesthang 25.6, manifest500 17.7, corrupt 9.2, 404one 8.2, bw20k 18.7, bw150k 18.6, hidden 28, block 10.4,
  cpu6slow4g 47.5, snap404 8.3); `offline` = the toolkit case with no page at all, the same on the base.
- **timings.cjs** WebKit iPhone cold f0/ctrl: d0 6.78/7.45, 6.66/7.32; d6 1.98/2.64, 1.98/2.68; d20 2.02/2.71, 2.04/2.76; title block
  364-385 ms; Pixel 4x d0 19.88/20.62 (title 583). RC-DARK default: d0 6.79/7.45, 6.81/7.50; d6 1.97/2.65; d20 1.99/2.65; Pixel 21.76/22.53. Equal.
- **webkit-mem** default, MB before-f0 / peak / +20 s: 895/969/931, 1006/1086/1031, 925/982/945 (RC-DARK 888/978/906, 897/975/933, 934/1003/954).
- **Bytes before frame 0** (WebKit iPhone cold, 2 runs): **9.91 MiB, 96 packs**, f0 7.33 / 7.36 s (live ~9.9 MiB, 64 packs): equal.
- **views-diff** same build `pb_area=0` vs `pb_area=0` (sanity floor): 24/24 PASS, max mean 1.25. Against RC-DARK's saved A shots
  (dd5b788c = the live picture, `~/Desktop/futbol-rc-dark-views`): 24/24 within mean 2.35 (desktop stadium-in; all others 0.24-1.47),
  inside RC-DARK's own floor (3.07). Plus the Node scene-hash equality (prebuilt-image) = same picture.
- **Upgrade session (browser, persistent WebKit iPhone, /island served from the ring dir then the area dir, same origin):** visit 1 ring
  64 packs 9.31 MiB (cache 64); visit 2 area: playable 8.2 s, true/done 977 chunks, 96 packs 9.31 MiB, ring-only entries left **0**, area
  packs in cache 96/96, 0 errors; visit 3: **0 pack requests**. `upgrade PASS`.
- **Returning player on first load after this release:** one re-download of the island packs: **9.31 MiB** (96 new pack files; no pack is
  shared with the ring bake), + the new manifest (~0.15 MiB); chunks-meta / gameplay / snap / town files keep their names (HTTP-cached).
  Then 0 again. New players: unchanged (9.9 MiB).

## Other proofs
- **Gate** (13-minute): **28/28 PASS** in 405 s.
- **Full suite** (`test:quiet`, under the lock, browsers running alongside): **1245/1246** in 2562 s; flaky 4: roundabout-junctions +
  prebuilt-data (pool timeouts, pass alone, as on the base), heat-pass3 + heat-pass4 (REAL reds from area-load's Town hunk: pins fixed in
  b4cd6d08, green alone); failed 1: `tex-bake` (needs local `.tex-bake/textures-manifest.json`; the base's known env-only red).
- **vercel-fileset-sim:** PASS twice: bake **comic-c80f9c5be8**, layout `areas`, 96 packs, 13 arrival sets, textures entry, snap
  (materials / handles / leftovers) + town (town / town-shore) files, 5407 files, prebuild 110 / 109 s; manifest packs+arrival hash
  a1505ac901 in both runs = the local bake (stable).
- **bundle-budget** ok: island first-frame JS **2550 KB gzip / 7318 KB raw** (rc-rooms 2542 / 7297: +8 KB gzip, areaResidency/areaPacks
  imported by Town + prebuiltIsland); title CSS 53 KB. **seo-protected-pages 60/60** identical to origin/main.

## pb_area=1 (the switch on)
- Cold WebKit iPhone: **5.64 MiB, 49 packs** before frame 0, f0 7.10 / 7.13 s (off: 9.91 MiB, 7.33 / 7.36).
- 3-minute memory session (area-load-2 harness, MB base+20 s -> end, peak): A1 834 -> 827 (**-7**), peak 838; A2 933 -> 915 (**-18**), peak 937.
  pb_area=0 on the same build, 4 runs: 926->1147 (+221), 1147->1106 (-41), 1134->1209 (+75), 932->1222 (+290); peaks 1146-1254.
  Both A runs end within 150 MB of their start and below every pb_area=0 end. Fills / releases by the end ~185 / 183 (one 3-min session).
- Map travel (WebKit iPhone, chunks filled within 150 m in the 8 s after the jump): stadium **0** (hold 2.4 s), Coral Cay **0** (5.0 s),
  summit **0** (2.6 s; was 1), back to Arcade **0** (5.9 s), futsal field **0** (2.2 s), North station **0**, station -> West Beach **0**.
  Scripted 30 m/s glide to the summit: 43 (known gap: needs the far tier).
- **Train ride** (station 0 North -> West Beach, 449 m, 72 s): **0 pop-ins**, 7 fills, 15 releases, 0 errors. Boarding: the script tapped
  `[data-train-board]` while waiting at the platform; the boarding itself happened through `trainRide.board()` (the call the HUD button
  makes) once a train was due (waited 78 s). Not a finger on the button, but the same game path.
- **All switches** (`pb_area=1&pb_snap=1&pb_tex=1&pb_town=1&fl_prog=1&fl_pace=1&mem_rigshare=1&room_inpage=1`, WebKit iPhone): playable
  4.9 s; `tex:ready 19`, `snap:placed`, `area:phase1 49/96 spawn low`, `area:shore-baked-file`, `pace:warm`, `area:phase2`; Konbini in
  256 ms / out (0 area fills, 0 pending while inside); map travel to the stadium (landed -135,-30); Arcade in 173 ms / out 243 ms; 60 s
  alive 1243 island frames; WebGL contexts 1; **0 console errors** (none at all).

## Open gaps
- Fast flight pop-in (43 chunks on a 30 m/s glide): needs the far stand-in tier / a bigger flying lead.
- T1 numbers (Fast 4G arrival-set vs device build) still need 3+ runs each; the 15 s afford figure is unproven.
- Train: boarding through the HUD button by a real tap not proven headless (board() path used).
- Big screen / easel cameras: `areaViewer()` exists, not wired (a far view may show empty areas on phones with release on).
- Snap / town / atlas files not area-tagged (whole-island files as today).
- The pause check inside a room ran after phase 2 had already finished in the browser (resident); the paused-fill case is proven in Node.
- Real-iPhone memory (5-min walk + train + fly) on 4 GB phones: headless WebKit has no jetsam.

## Owner test line (live, after the push; with the switch off nothing changes except one 9.3 MiB re-download for returning players)
Open `https://futbolisland.app/play?pb_area=1&beacon=1` on the iPhone (13 / 17; XS if it survives the island).
What to do: tap Play; walk far from the spawn (down main street, out to the beach); open the map and travel to the **stadium**, then
**Coral Cay**, then **Summit Isle**, then back; ride the train one stop; optionally walk into the Konbini and out.
What to look for: the readout shows `area:phase1 49/96 ...`, `area:phase2`, `area:fill ...`, `area:hold <place>` + `area:travel <place>
<ms>` on each map trip (a small "Loading area" pill for up to ~6 s), `area:resident <MB> <chunks> x<pop-ins>` every 5 s. Report anything
that APPEARS at close range (buildings / trees popping in near you), a hole in the ground or a missing house, the pill hanging, or a crash
(the XS especially).
