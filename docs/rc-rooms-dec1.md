# RC-ROOMS (Dec 1 2026, night): four in-page rooms on the pushed base, shipped DARK

Branch `rc-rooms`, worktree `.claude/worktrees/rc-rooms-wt`, from `rc-dark` dd5b788c (= origin/main). Tip: see the last commit on the
branch (this file is committed last). Build `.next-rcrooms` of the code commit (all app code; later commits = this doc only) served on
**:9841** (`-H 0.0.0.0`, comic default), left running. NOT pushed (the coordinator pushes). `:9811` / `:9821` stopped, their build dirs
deleted; `:9801` (base) stopped + `rc-dark-wt/.next-rcdark` deleted after the comparisons. Probes: `_recovery-nov20/rooms/rc-rooms-*.cjs`
(new: `rc-rooms-pages.cjs` standalone-page diff, `rc-rooms-session.cjs` 4-room session, `rc-rooms-fallback.cjs`, `rc-rooms-combo.cjs`);
raw JSON `/tmp/rcr-json/` (copied to `rooms/rc-json/`). Pictures: `~/Desktop/futbol-rc-rooms/` (standalone pages, island views).

## Merges + resolutions
1. `git merge rooms-all` (b106b05b): CLEAN (the base's rooms-inpage was its ancestor; islandPreload / playSession / world.ts untouched).
2. `git merge rooms-arcade` (af99d419): 4 conflicts, all the expected ones:
   - `lib/rooms/roomSwitch.ts`: `InpageRoom='konbini'|'museum'|'shop'|'arcade'`, `ROOM_INPAGE_ALLOW=['konbini','museum','shop','arcade']`.
   - `lib/rooms/rooms.ts`: `shopRoomDef` (key `shop:main`) + `arcadeRoomDef` (key `arcade:main`) both kept.
   - `components/Town.tsx`: import `arcadePlugin` next to `shopPlugin`; bridge `konbiniInpage||museumInpage||shopInpage||arcadeInpage`;
     `roomPlugins` ref = `[...museum, ...shop, ...arcade]` (one stable list, one host); `request` chain museum ? shop ? arcade (`!arcadeQueryRef`)
     : null; `onRequestDone` clears museum + shop + arcade; `onRequestFallback`: shop -> /shop, arcade -> /arcade, else museum (arcade branch
     placed after the shop branch so both pins hold). The arcade door effect / departure fade hunks merged clean.
   - `tests/rooms-inpage.cjs`: allow-list = 4 rooms (off-list example `zoo`), the 4-way RoomLayer / bridge pins, the arcade block kept with
     `onRequestDone` updated, rooms-all's shop pins extended with the arcade (request chain, plugin list).
   - `lib/graphics/comicLook.ts` `plainRender`: byte-identical in both, merged clean.
3. Studio renderer fold (`lib/shop/studioRenderer.ts` -> `lib/rooms/hostedViewerRenderer.ts`): NOT done (3 shop studio callers + pins +
   the comicLook plain-render path; not quick-and-safe at RC time). Both stay; same idea, follow-up.

## "Dark = nothing changes for players" audit
**Found + gated (1):** rooms-all dressed the room player with the Kit Shop gear on the STANDALONE `/konbini`, `/museum`, `/shop` pages too
(`gearOutfit(playerOutfit(custom),readIslandGear())` unconditionally). Now `hosted?gearOutfit(...):playerOutfit(custom)` in
`lib/konbini/konbiniScene.ts`, `lib/museum/museumScene.ts`, `lib/shop/shopScene.ts` (`hosted` = the island renderer was passed = in-page
room = switch on). Pins updated (`rooms-inpage`, `shop-room`). The in-page rooms still wear it (session below: `gearInSig`, shirt carried).
**Code audit (git diff rc-dark..HEAD -- app components lib):** every other change in the standalone page / scene code is behind `hosted`
/ `active` (renderer reuse, render-state apply/restore, listeners via `listen()`, arrive()/arriveVisit() = the same initial values as the
old declarations (checked field by field for the museum), party seam registration, pre-mount gating), or is a generator `yield` that the
page's one-go runner (`createXScene` = `for(;;)it.next()`) passes straight through. `studioRenderer()` = `new WebGLRenderer(params)` when no
host is set; `keepLook()` unchanged without `room_inpage`; CSS only adds `[data-hosted]` rules. No app route, script, package or public file
changed (`git diff --stat rc-dark..HEAD -- scripts package.json .vercelignore public`: empty).
**Measured (rc-rooms-pages.cjs, base :9801 vs candidate :9841, same build flags, seeded random, 7 s after load; WebKit iPhone 13 +
Chrome desktop 1440x900; A2 = the base again = noise floor; px48 = pixels with a channel diff > 48):**
| page | WebKit iPhone: A-B mean / px48 | floor A-A2 (and B-B) | Chrome desktop: A-B mean / px48 | floor A-A2 |
|---|---|---|---|---|
| /konbini?door=main | 0.04 / 628 | 0.04 / 950 | 0.00 / 12 | 0.00 / 8 |
| /museum | 0.29 / 9871; reruns 0.03 / 492, 0.28 / 9481 | 0.29 / 9993; 0.28 / 9646; 0.08 / 2267 (B-B 0.30 / 10144, 0 / 0) | 0.12 / 2279; reruns 0 / 0, 0 / 0 | 0 / 47; 0 / 0; 0 / 3 |
| /shop | 0.93 / 14398; reruns 1.84 / 32925, 1.55 / 31897 | 0.28 / 4301; 1.37 / 24345; 4.48 / 101276 (B-B 0.45 / 13692, 2.69 / 59211) | 0.30 / 4917; reruns 0.31 / 4894, 0.10 / 1429 | 0.31 / 5047; 0.11 / 1479; 0.11 / 1454 |
| /arcade | 0.11 / 2411 | 0.08 / 1532 | 0.01 / 45 | 0 / 0 |
(The shop on WebKit is the noisiest page: walking shoppers; A-B always sits inside the A-A / B-B spread.) With the jersey (`--gear=1`):
konbini 0.07 / 1468 vs floor 953, museum 0.28 / 9666 vs 9817, shop 3.76 / 83259 vs 85541, arcade 0.01 / 126 vs 1783 (WebKit); desktop
0.01 / 46, 0 / 0, 0.08 / 729, 0 / 13 vs floors 8 / 45 / 594 / 0.
GL counters (WebGL contexts / programs / textures / buffers created, draw calls per frame) identical base vs candidate on every page and
profile, except the museum on WebKit, where BOTH builds alternate between 13/13/61/17 and 14/13/68/18 run to run (the base against itself
does it too: timing-dependent, not the merge). Console (errors + warnings + HTTP >= 400, ports normalised): identical on all 8 page/profile
pairs (0 on most; konbini desktop 5 = 5, museum desktop 13 = 13, the same messages). With a worn jersey seeded (`--gear=1`) the pages are
also equal to the base within noise: the gate works (method check: the UNGATED rooms-all build vs base on /konbini iPhone with the jersey
gave px48 4416 vs floor 1554, i.e. the probe does see a jersey change).

## Proofs
Busy Mac: the full suite ran during most browser runs; base and candidate rows were interleaved where they are compared.
- **Room tests** (46 files: rooms-inpage, shop-room, mp-rooms*, comic-kitshop, comic-museum, arcade-load-split, comic-arcade-room,
  gashapon-viewer, museum-*, konbini*, island-gear-shop, dripfc-kit, **retention-front**): 46/46 PASS (retention-front passes here).
  rooms-inpage: switch off pinned for every door of the four rooms. **Type-check** `tsc --noEmit`: exit 0 (66 s, under the lock).
- **Gate** (13-minute load-path gate): **28/28 PASS** in 417 s (gate.cjs, bake = the identical comic-ac5b3b8ca1 copied from rc-dark-wt).
- **Full suite** (`test:quiet`, under the lock): **1243/1244 passed** in 3127 s; 3 flaky (prebuilt-data, snap-bake, roundabout-junctions:
  the 240 s pool cap, each passed when the runner retried it alone); 1 failed: `tex-bake` (needs `.tex-bake/textures-manifest.json`, the
  local texture-bake output: the same known environment-only red as on the base). Nothing new.
- **File set** `vercel-fileset-sim.cjs` on the tip: PASS, bake **comic-ac5b3b8ca1** (977 chunks, 6 pack files) = the base's / live's,
  5402 files, prebuild 112 s. No new build-time script (no change under scripts/, package.json, .vercelignore, public/).
- **Bundle** `bundle-budget.cjs`: island first-frame JS **2542 KB gzip / 7297 KB raw** vs base 2539 / 7289: **+3 KB gzip** (+8 KB raw;
  the three plugin descriptors + MuseumDoorSlide import in Town); title CSS 53 KB = 53. Room code stays in lazy chunks. Budget ok.
- **SEO** `seo-protected-pages.cjs`: 60/60 identical to origin/main (dd5b788c).
- **Switch OFF, island unchanged:** `routing.cjs` 5/5 (iPhone / iPad pre-built `true/done` 977 chunks, 64 pack requests; desktop / Pixel /
  iPhone pb0 device, 0 island requests). `timings.cjs` WebKit iPhone cold, interleaved base / candidate / base / candidate: d0 f0/ctrl
  8.06/8.78, 8.00/8.72, 7.95/8.63, 8.11/8.78 s; d6 4.02/4.70, 3.99/4.70, 4.04/4.71, 4.09/4.80 s; title block 498-540 ms both (suite
  running: slower than RC-DARK's quiet numbers, equal between builds). `views-diff.cjs` base vs candidate, 12 views x WebKit iPhone +
  Chrome desktop: **24/24 PASS**, max mean 3.14 (desktop train-station; the RC-DARK floor there was ~3.07), all others 0.31-1.71.
  (Environment note: the build dir does not include the island bake; the first routing run showed `pb false/failed` until the bake
  outputs (`public/island/comic-ac5b3b8ca1/`, `current.json`, `p/*.json.gz|*.bin`, same id) were copied from rc-dark-wt and `next start`
  restarted: a local serving issue, not the app; Vercel bakes in prebuild.)
- **Per room, `room_inpage=1`, WebKit iPhone, 2 runs x 2 trips each (first frame = tap -> room drawn; Back = leave -> island frame):**
| room | PREPARED entry | COLD entry (`room_prep=0`) | Back -> island | build (prepared) | object counts (= page) |
|---|---|---|---|---|---|
| Konbini | 0.24-0.27 s | 0.48-0.63 s | 0.29-0.30 s | 80-81 ms | 99 / 38 / 94 |
| Museum | 0.18-0.19 s (first trip 0.52-0.53, first UI mount) | 0.51-1.12 s | 0.29-0.30 s | 113-115 ms, longest slice 35-38 ms | 97 / 37 / 91 |
| Kit Shop | 0.18-0.19 s | 0.30-0.36 s | 0.29-0.38 s | 48-60 ms | 293 / 95 / 262-263 |
| Arcade | 0.19 s | 0.48-0.62 s | 0.29-0.31 s total (swap 0.24-0.25) | 77-82 ms, longest 23-24 ms | 279 / 113 / 228-230 |
  Every trip: island frames inside **0**, 30-31 frames in the second after Back, same spot (< 5 cm), no island loading screen, memory flat
  (e.g. arcade 1001 -> 1007 -> 999 MB, shop 1042 -> 1043), 0 console errors apart from the party relay's localhost CORS 403s. Arcade subs:
  claw opens / closes, gashapon spin -> toy owned, toy viewer lit on the island renderer, WebGL contexts 1 throughout.
- **Combined session** (`rc-rooms-session.cjs`, proximity-prepared, Konbini -> Museum -> Kit Shop + wear jersey -> Arcade + one gashapon
  spin -> Konbini), WebKit 2 runs + Chrome Pixel 4x CPU once:
| step | prep (WebKit r1 / r2 / Chrome 4x) | entry | Back | held after | WebKit MB prepared / inside / after (r1) |
|---|---|---|---|---|---|
| Konbini | 1.58 / 1.61 / 1.63 s | 0.29 / 0.27 / 0.61 s | 0.30 / 0.29 / 0.31 s | konbini:main | 1065 / 1068 / 1059 |
| Museum | 1.62 / 2.04 / 2.80 s | 0.52 / 0.53 / 1.24 s (first mount) | 0.31 / 0.29 / 0.31 s | museum:main | 1074 / 1049 / 1049 |
| Kit Shop + jersey | 0.71 / 0.63 / 0.86 s | 0.17 / 0.19 / 0.21 s | 0.29 / 0.31 / 0.30 s | shop:main | 1050 / 1050 / 1052 |
| Arcade + spin | 1.90 / 1.94 / 1.49 s | 0.18 / 0.18 / 0.20 s | 0.30 / 0.31 / 0.32 s | arcade:main | 1054 / 1055 / 1056 |
| Konbini again | 1.62 / 1.63 / 0.81 s | 0.27 / 0.27 / 0.45 s | 0.29 / 0.28 / 0.29 s | konbini:main | 1059 / 1056 / 1056 |
  One `[data-room-layer]` and ONE room held at every step; WebGL contexts 1 inside and after every step (also after the toy viewer);
  island frames inside 0; same island spot every time; memory no growth (r2: 1009 -> 1035 MB over 5 rooms, noise). Outfit: worn in the
  shop -> `stale()` true at once, island shirt `#12a4e8` after Back, the next Konbini built with it (`gearInSig`). Coins: the spin took
  20 (HUD 40 -> 20 on the island after Back); toys tennis-tess / striker-sparky owned. Console: 0 errors counted (all three runs).
- **Fallback** `room_inpage=1&room_fail=1` (WebKit): Konbini -> `/konbini?door=main&look=comic` 0.41 s, Museum -> `/museum?look=comic`
  0.41 s, Kit Shop -> `/shop?look=comic` 0.31 s, Arcade -> `/arcade?look=comic` 0.36 s; each page up, 0 errors.
- **Cabinet game from the in-page arcade:** Play pinball -> `/arcade?game=pinball&room_inpage=1&look=comic` 0.78 s, playing; back -> the
  room page 0.32 s; Exit -> `/play?from=arcade&room_inpage=1&look=comic`, island back 11.9 s (today's path, busy Mac), switch kept.
- **With the island switches** (`rc-rooms-combo.cjs`, `room_inpage=1&pb_snap=1&pb_tex=1&pb_town=1&fl_prog=1&fl_pace=1&mem_rigshare=1`,
  WebKit iPhone): playable 5.9 s; Konbini prepared 1.67 s, in 0.30 s, out; Arcade prepared 1.53 s, in 0.18 s, out 0.24 s; WebGL contexts 1;
  60 s alive (1242 island frames); `snap:placed`, `tex:ready 19`, `prog:end`, `pace:warm` beacons; **0 console errors** (none at all).

## Open gaps
- Friends' avatars in the in-page rooms: the arcade party layer is not started in-page (island presence says "in the arcade"); museum /
  shop use the island party bridge, untestable locally (relay refuses localhost).
- Per-frame pixel read-backs on real iPhones not measured: shop studios (readPixels per frame), the 1891 cabinet read-back, the gashapon
  toy viewer stand-in (~0.74 Mpx readPixels + putImageData per viewer frame).
- Slices > 30 ms: museum boot sculpture piece (35-38 ms WebKit here), arcade `dressArcade` / `createArcadeRoomProps` (23-24 ms WebKit
  here, 53-59 ms Chrome 4x in R5), Konbini heaviest piece (26-35 ms WebKit in rooms-all).
- Studio renderer not folded into hostedViewerRenderer (above). Konbini is not a plugin (no hidden UI pre-mount: 0.24-0.29 s vs 0.17-0.19 s).
- A crash inside a room loses the island (one page). A game started from the in-page arcade returns via today's path (island reload).
- Not real phones: headless WebKit on a Mac has no 4 GB jetsam limit.

## Owner test lines (live, after the push; everything below needs `room_inpage=1`, without it nothing changes)
Open `https://futbolisland.app/play?room_inpage=1&beacon=1` on the iPhone (13 + 17; XS too if it survives the island).
1. **Konbini**: walk to a Konbini door, wait ~1 s, tap Enter: the shop shows in about 0.3 s with no loading screen; buy something; Done:
   same spot on the island at once, coins carried. Beacons: `room:ready <ms> <MB>` near the door, `room:enter <ms>`, `room:leave <ms>`.
2. **History Museum**: map / walk to the museum door, in and out (first entry ~0.5 s, later ~0.2 s); open the ball gallery once. Same beacons.
3. **Kit Shop**: in, My kit -> wear a jersey -> Done: your island player wears it on the first frame back; enter the Konbini next: you
   wear it inside too. (On the plain `/shop` page and with the switch off nothing about the outfit changes.)
4. **Arcade**: in (~0.2 s, no loading screen), walk to a gashapon machine, spin once (coins go down by the price, the toy opens in 3D),
   close, Exit: island at once, the HUD shows the new coin count. Optional: Play a cabinet game (it opens its page as today; Back -> the
   room page -> Exit -> island reload, switch kept).
5. Anywhere: `room:release <key> switch|far|stale` lines are normal (one room held at a time); `room:fallback ...` = a room failed and
   its old page opened instead (report it). `?room_inpage=arcade` (or konbini, museum, shop) tries one room alone.
