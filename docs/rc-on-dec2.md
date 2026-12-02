# RC-ON (Dec 2 2026): everything on for all players

Branch `rc-on`, worktree `.claude/worktrees/rc-on-wt`, from `title-smooth` 13ebbd0b (= live 7c7d95b1 + the title-stutter fix).
App code: fd9fb517 + ad64128f (later commit = this note). Build `.next-rcon` of ad64128f served on **:9871** (`-H 0.0.0.0`, comic
default, `public/island` = bake comic-c80f9c5be8 copied from title-smooth-wt). :9861 stopped, `title-smooth-wt/.next-titlesmooth`
deleted; :9851 (live copy) untouched. NOT pushed. Probes: `_recovery-nov20/rc-on/` (leave-rooms.cjs, rooms-session.cjs, csp-count.cjs,
returning.cjs, spawnpos.cjs, glcount.cjs; raw JSON `rc-on/j/`, chain logs `timing-chain.log`, `session-chain.log`).
Owner pictures: `~/Desktop/futbol-rc-on/` (views A = live / B = candidate, sign crop, classic in-page Konbini).

## Switch table (new defaults)
| switch | file | default now | off with |
|---|---|---|---|
| pb_snap | lib/town/snapLoad.ts `snapWanted` | ON on the pre-built path (`pbSwitchDefault`) | `&pb_snap=0` |
| pb_tex | lib/town/islandTextures.ts `texOn` | ON on the pre-built path, comic | `&pb_tex=0` (atlases still download for snapshot mode unless `&pb_snap=0` too) |
| pb_town | lib/town/townBake.ts `townBakeOn` | ON on the pre-built path | `&pb_town=0` |
| pb_area | lib/town/islandPacks.ts `areaOn` (+ prebuiltSignals.ts downlink rule) | ON (only the pre-built path reads a manifest) | `&pb_area=0` |
| fl_prog | lib/fastload.ts `flOn` | ON, every path | `&fl_prog=0` |
| fl_pace | lib/fastload.ts `flOn` | ON, every path | `&fl_pace=0` |
| mem_rigshare | lib/memSwitches.ts (`OPT_IN` = warm only) | ON, every path | `&mem_rigshare=0` (`mem=0` wins) |
| room_inpage | lib/rooms/roomSwitch.ts `roomsInpageAt` | ON for the comic look (all four rooms) | `&room_inpage=0`; classic keeps page navigation unless `=1` |
New helper `pbSwitchDefault()` (lib/prebuiltPath.ts): `prebuiltWanted() && path!=='device'`, read live. Unchanged: PREBUILT_DEFAULT_ON
false, PREBUILT_IOS_ON / PREBUILT_RESCUE_ON true, CSP (report-only, no `wasm-unsafe-eval`), SEO files, `=1` handling, `mem=0`,
`lag=0`, `?prebuilt=0`.

## Per path
- (a) iPhone / iPad (pre-built): all eight apply. Plain load beacons: `snap:ready/placed`, `tex:ready 19`, `town:baked`,
  `area:phase1 49/96 spawn low`, `prog:`, `pace:warm`, `fl:fast ... LNSPFGQ`.
- (b) Android + desktop (device build): GATED: pb_tex would have downloaded atlases on the device path (world.ts starts them whenever
  `texFetchOn`) and pb_town would have changed townsfolk spawning there; both (and pb_snap) now default on only on the pre-built path.
  routing: desktop / Pixel / iPhone pb0 = 0 `/island/` requests; Chrome Pixel scene 9434 objects / 4464 meshes / 977 chunks = live.
  fl_prog / fl_pace / rigshare apply (Pixel unique geometries 2641 vs live 2866 = rig share). Rooms in / out OK on Chrome Pixel.
- (c) Classic (`?look=classic`): device path (pb_* off). Rooms keep the page navigation (gated: in-page rooms are only proven on
  comic). `?look=classic&room_inpage=1` in-page Konbini looks right (screenshot). Pre-existing on live too: the Konbini page returns
  to `/play?from=konbini&look=comic` (classic is lost after a round trip).
- (d) Fallbacks (failures.cjs + extra cases): every case playable; atlases 404 -> `tex:fail` + per-atlas `tex:fallback`, 7.9 s, not
  counted; town files 404 -> `town:fallback all missing`, 5.3 s; snap materials 404 -> `snap:fallback fetch-failed`, 7.9 s; room
  prepare failure -> its page (room_fail, RC-ROOMS); pb_area phase-2 faults retry uncounted (area-load 1-10 green). Crash marks 5/5,
  title-warm guard `fl:title-off died`, Play OK.
- (e) Returning iPhone (persistent WebKit; visit 1 = last night's behaviour, visit 2 plain): **6.29 MiB** on the first visit: atlases
  3.87, snapshot files 1.30, transcoder 0.25, town 0.16, manifest / index 0.36, page 0.35; packs 0 (cached since last night). Loads,
  `pb:choose packs cached`, no fallback. Visit 3: 0.64 MiB (town-shore 0.16 MiB re-downloads every visit: not kept in Cache Storage).
  Plus this release's changed JS (any release).
- (f) Save-Data / 2G: unchanged (connSaysDevice savedata / ect rules run before the pb_area downlink exemption; choosePackPath too).

## Proofs (candidate :9871 vs live :9851)
- Gate 25/28 on the first build -> 3 pins fixed (prebuilt-image/-island: sandbox had no `location`, so areaOn read "on"; areaOn is
  now off without a page; load-progress summary GQ) -> all green alone. tsc 0 errors.
- Full suite (lock, browsers alongside): **1246/1247** in 3535 s; flaky 4 (roundabout-junctions, prebuilt-data, snap-bake pool
  timeouts; game-saves: passes alone); failed 1 `tex-bake` (env-only, base's known red).
- vercel-fileset-sim: PASS bake **comic-c80f9c5be8**, 977 chunks, 5409 files, prebuild 103 s (manifest unchanged: no bake input changed).
- Timings (WebKit iPhone cold, 3 interleaved runs, f0/ctrl s, title block): d0 2.58/3.14, 2.67/3.24, 2.43/2.99 (live 7.03/7.68,
  6.92/7.59, 6.91/7.62); d2 0.76-0.94 / 1.31-1.49 (live 6.8-7.18); d6 0.74-0.83 / 1.28-1.40 (live 1.96-3.51); d20 0.76-0.90 /
  1.31-1.47 (live 1.95-2.09); title block 142-178 ms (live 369-500). Device path (helper): Pixel d0 31.6/31.3 vs live 31.4/31.3
  (loaded Mac), desktop 7.67 vs 8.1.
- Title frames (15 s, 3 runs): >100 ms 1/1/1, >50 ms 6/6/6, longest 136/135/144 ms (live 7-10, 21-22, 389-402).
- Memory (webkit-mem, MB before-f0 / peak / +20 s): candidate 755/1474/1419, 738/1557/1557, 764/811/755, then 754/792/741,
  766/807/754 (plus 4 single-switch-off runs 771-894 peak); live 892/955/915, 911/978/932, 919/979/940. **2 of 7 plain runs peaked at
  ~1.5 GB** (the first two, right after the title-frames runs); 5 later runs 792-811. Not reproduced; watch on the 4 GB phones.
  Title: 10/30/120 s 638/398/398 max 790 (live 673/658/657 max 838).
- 5-minute session (WebKit iPhone, plain): mem-session (walk 300 m x2, station trip, cay teleport) base 662 -> end 639 MB (-23), peak
  701 (live 930 -> 955, +25); map travel stadium / Coral Cay / summit / Arcade / futsal / 2 stations: **0 pop-ins** each (holds
  0.6-6.2 s); scripted 30 m/s glide: **43 pop-ins** (known); snap-ingame 300 s: 11/13 (train boards + rides 32 s, night 9 -> 106
  glowing, vending, fishing, café, 32 umbrellas, alive 300 s; misses = the tool can't read goal nets `nets:-1`, and the party relay's
  localhost CORS 403 = the only console error); rooms session: 4 rooms in 0.18-0.39 s, back 0.28-0.31 s, island frames inside 0,
  same spot, jersey worn -> island shirt #12a4e8, gashapon spin -> tennis-tess, HUD 20 coins, 0 counted errors, memory 705-733.
  WebGL: one live context; some loads also create the 1x1 WebGL2 probe `islandTextures.ts supportSource()` makes (lost at once) when
  the atlases start before the island renderer exists. Lesson not exercised (gap).
- views-diff 12 views x iPhone + desktop: 22/24 within mean 3 (max 1.84); `spawn` 30.8 / 20.5 = the player is still hovering on the
  jetpack at spawn: with seeded randomness the all-off candidate reproduces live exactly (same spot 99.2,-19.16, same first-run
  avatar); with the switches on, randomness is consumed in another order, so the hover drift and a NEW player's random avatar differ
  (also visible in other views). Signs: no visible lettering difference at this zoom (sign crop saved:
  `~/Desktop/futbol-rc-on/sign-crop-station-board-live-left-candidate-right.png`).
- Kill switches (helper, beacons): each `=0` removes its lines (pb_tex=0 keeps `tex:choose snap` because snapshot mode still uses the
  atlases); rigshare=0 -> 2756 unique geometries vs 2527; room_inpage=0 -> `/konbini` page. All nine off vs live: same steps, async
  reorderings only.
- CSP: **0 reports per load** (no securitypolicyviolation events, 0 POSTs to /api/csp-report) on WebKit iPhone plain, Chrome Pixel
  plain, Chrome desktop `?prebuilt=1`, both builds. Headless engines; real Safari may differ.
- seo-protected-pages / bundle-budget: in the gate + suite, green.

## Leaving a room (owner: "stuck at the blue loading screen when leaving the konbini")
- Real taps, WebKit iPhone, plain address (`leave-rooms.cjs`): Konbini main + Coral Cay, Museum, Kit Shop, Arcade; ways out: Done /
  Exit tap, browser Back, walking out, a cold entry: **13/13 in-page**, same document, no `[data-island-return-loading]`, no
  full-screen loader (a cold Coral Cay entry shows the small door ring), island frames 30/s after. Chrome Pixel konbini + arcade OK.
- **Found + fixed (would have been a fault with in-page on):** an in-page room pushed no history entry, so the iPhone swipe / browser
  Back inside a room LEFT the island page (full reload on return). Now a room pushes one same-URL entry (Next copies its router
  state: popping is a same-URL restore, no reload); Back pops it = leave via the in-page swap; Done / Exit / walking out consume it.
- **Fixed:** the in-page Arcade's Coins panel "Visit store" navigated to `/play?from=arcade&store=packs` (island reload); now leaves
  in-page and opens the store (`fi:island-store`). (The panel only shows when the arcade room failed to load.)
- What remains with a loader by necessity: arriving on a standalone room page (direct link / bookmark / old `?from=` link) or a
  room whose prepare failed (falls back to its page, then Back = full island load). The owner's report matches the switch-off path
  (his test link had no `room_inpage=1`): today's `/konbini` -> Back -> `IslandReturnLoading`. With this release that path is only
  direct links, classic look, `room_inpage=0` and prepare failures.
- Probe note: the Enter prompt needs walking mode (jetpack hides it), and at the main door the vending "Go" prompt wins at
  z=-50.5 (stand at z=-52.8); same on live.

## Gaps players will see
- Fast flight over un-filled areas: pop-in (43 chunks on a scripted 30 m/s glide); map travel / train: 0.
- Friends' avatars are not shown inside in-page rooms (arcade party layer not started in-page).
- Sign lettering is the baked Mac lettering (pb_tex), not what each iPhone drew (subtle; crop saved).
- New players get a different random first avatar than they would have (random order changed; not a fixed look).
- Returning iPhones download ~6.3 MiB of new island files on the first visit; town-shore planes (0.16 MiB) re-download every visit.
- Memory: 2 of 7 headless runs peaked ~1.5 GB (not reproduced); the XS test is the real check.
- A game started from the in-page Arcade and a crash inside a room still reload the island (RC-ROOMS).
- Classic look: rooms keep the old page navigation.

## Rollback (one line each, then rebuild / push)
- pb_snap: lib/town/snapLoad.ts `on=v==='1'||(v!=='0'&&pbSwitchDefault())` -> `on=v==='1'`.
- pb_tex: lib/town/islandTextures.ts `texOn`: `v===null?pbSwitchDefault():v` -> `v===null?false:v` (both lines).
- pb_town: lib/town/townBake.ts `(areaParam()||pbSwitchDefault())` -> `areaParam()`.
- pb_area: lib/town/islandPacks.ts `return areaQ('pb_area')!=='0'` -> `==='1'`; lib/town/prebuiltSignals.ts `!/[?&]pb_area=0(&|$)/` -> `/[?&]pb_area=1(&|$)/`.
- fl_prog / fl_pace: lib/fastload.ts `param('prog')!=='0'` / `param('pace')!=='0'` -> `==='1'`.
- mem_rigshare: lib/memSwitches.ts `OPT_IN` = `['warm','rigshare']`.
- room_inpage: lib/rooms/roomSwitch.ts `roomsInpageAt`: the `v===null||v===''` branch -> `return new Set();` (keep the history / Store fixes).
- Per device today, no deploy: add `&<name>=0` to the address.
