# Release toolkit (scripts/dev/release)

Reusable checks for a Futbol Island release, consolidated from the one-off scripts written on Dec 1 2026
(`verify-flip2`, `verify-flipfix`, `_flip2-scratch`, `crashmark`, `verify-fastload2`). They are **not deployed** (`.vercelignore` drops
`scripts/*` except the bake scripts) and **nothing in the app imports them** (`vercel-fileset-sim.cjs` checks both).

Rules baked into `lib.cjs` (from `.claude/worktrees/_recovery-nov20/AGENT-MACHINE-RULES.md`): headless Chrome via `channel:'chrome'` with
`--mute-audio`, one browser at a time, browsers / proxies / child processes closed on exit and on SIGINT/SIGTERM, a swap check and the
heavy lock before the bake. Every tool: `--help`, quiet by default (one summary line on stdout), `--table` prints the table, `--json=file`
writes the rows (default: `$TMPDIR/fi-release/<tool>-<time>.json`, never inside the repo), exit 1 on FAIL, 2 on bad arguments.

Node: the default `node` (v20) is fine for all of them. `<base>` = a served build, e.g. `http://localhost:9672` (production build via
`next start`: the dev hooks `window.__fi2.*` and `fi-staff` must work there, as they do on today's build).

**Known limits, all tools:** headless WebKit on a Mac is not a real iPhone (no 4 GB jetsam limit, different GPU, no real thermal / memory
pressure). Simulated deaths are not real iOS kills. Network faults are Playwright route faults, not a radio. The owner's phones on the live
site are the last step of the checklist and nothing replaces them.

## gate.cjs + gate-tests.txt: the iteration gate
- Purpose: the load-path unit / contract tests (pre-built path, packs, title -> Play, beacons, crash marks, switches, budgets) in sequence.
- `node scripts/dev/release/gate.cjs --base=<served build> [--full] [--minutes=4] [--bake-from=<other worktree>/public/island]` (the required island-presence fly-around runs last; without `--base` the gate FAILs), (`--list`, `--only=a,b`, `--stop`, `--timeout=s`). Runtime about 13 min on a busy Mac
  (`prebuilt-data` alone 4-8 min, `prebuilt-flipfix` / `-image` / `-island` about 1 min each). Several tests need the island bake
  (`public/island/current.json`): the gate copies it from `--bake-from` (same commit only) or runs the bake first (heavy lock).
- Output: `PASS|FAIL|MISSING name seconds` per test, then `gate PASS n/m tests passed in S s`. Failure tails are printed under the test.
- Limits: iteration gate only; **not** a replacement for the full suite (`npm run test:quiet`) before a push. Names missing on the branch are
  skipped (`load-progress`, `fastload` do not exist on flip-2). Add names to `gate-tests.txt` (one `tests/<name>.cjs` per line).

## island-presence.cjs: fly around the island, nothing may go missing (REQUIRED, wired into gate.cjs)
- Why (Dec 3 2026): the owner opened the live site on his desktop and the town's buildings, the pitches and the lighthouse were gone
  (ground, roads, people, props, the train still there). Fresh loads and short camera views never saw it. Owner: "for any release, i need
  you to fly around the island to make sure everything is still". A release cannot pass with parts of the island missing.
- `node scripts/dev/release/island-presence.cjs <base> [--profiles=desktop,iphone] [--minutes=4] [--query=q] [--table] [--verbose]`;
  `--write-baseline` (re-write `island-presence-baseline.json` from `?prebuilt=0` AND `?prebuilt=1`; refuses if the two paths disagree);
  `--landing[=stand|walk|map]` (the phones' flight only: fly --minutes, fly back to the Arcade street and land, then empty chunks near the
  player at landing / +2 / +10 / +30 / +60 / +120 s with each pack's planner state from `__fiAreaWhy`; no inventories; FAIL on any empty
  chunk in the keep ring / view from +10 s); `--empty-b=N`;
  `--sabotage` (self-test: hides the town's chunk meshes and disposes the lighthouse's mid-flight: must FAIL); `--second-tab`, `--reload-mid`.
  Profiles: desktop (Chrome 1440x900), bigdesk (Chrome 2560x1300 @2), deskwk (WebKit 1440x900), iphone (WebKit), pixel (Chrome Pixel 7).
- The session (ONE page load per profile): Play, the arrival, inventory A; jetpack tour over 18 waypoints that pass every landmark with the
  boost dash (Space) tapped every 0.7 s, steered with held arrow keys (real key events) for --minutes; parachute (J) up + down; the train one
  stop (South platform, the Board button); the Arcade in + out (its door prompt); back to town; inventory B; 60 s standing in town; inventory C.
- Inventory = OBSERVE (our own off-screen camera over each of 25 spots, the player not moved: the state the tour left) + VISIT (teleport next
  to each spot, wait for area streaming, count again + hook the game's own next frame). Per spot: `island-chunk-*` meshes present / filled
  (vertices) / live (visible up the parent chain, material visible, layer on) / inside the frustum / drawn (a `renderBufferDirect` hook), chunk
  triangles drawn, chunk pixel cover (the spot rendered into a small render target with and without the chunk meshes), non-chunk objects
  drawn; plus named landmarks (`island-line-trains`, train cars, catenary, tunnel, lighthouse beam, stadium roofs / logo / nets /
  floodlights, `pitch-surface` x4, ...) and `__fiArea()`.
- FAIL: A below the baseline for the profile + path (device / prebuilt, read from `__fi2.prebuilt`); B or C below A at any spot (chunks
  filled / drawn -12 %, triangles -12 %, pixel cover -30 %); any live chunk inside the frustum that was not drawn (own camera or the game's
  frame); a named landmark gone or hidden; at C: area fills stuck or empty slots at a visited spot; console errors (localhost relay CORS
  noise allowed); `pb:fallback` beacons; area-refill (Dec 4 2026, `_recovery-nov20/AREA-REFILL-DEC4.md`): EMPTY island chunks (slot, no
  vertices: a released / never refilled pack) within the keep ring (150 m) of the player or in the game camera's view, 2 s after the tour
  stops (B, before the visits) more than `--empty-b` (default 4; push 9 rules: 52) and at C (60 s standing) any. On FAIL: a table spot / kind / expected / A / B / C and one jpg per failing spot per inventory under
  `--out` (default `.claude/worktrees/_recovery-nov20/island-presence/`).
- Runtime: about 8-10 min per profile at the default 4 minutes of flight. Spots + the flight loop are tables at the top of the file: after
  an intended island change, edit them if needed and re-run `--write-baseline` on the new build.
- VARIANTS (each a full tour; default `--variants=normal,offline`, both required in the gate): `offline` forces `navigator.onLine` to false
  from an init script. Cause of the Dec 3 missing town (coordinator, proven in the owner's Chrome): his Chrome reported `onLine === false`
  while online and `areaResidency.ts` gated phase-2 fetches on it, so only the 49 arrival packs (501 of 977 chunks) ever loaded. Push 4
  FAILs this variant; the fix (829606615, branch `fix-online`) passes it.
- AREA CHECK (own table line): `__fiArea()` must reach phase `resident` within `--area-s` (60) s of Play, and on desktop profiles
  `resident = packs` (every pack) then and again at C. Phones (low-memory residency) only need phase `resident`.
- Production / preview hosts have no move hooks: the visit pass, teleports and the room leg are skipped; travel is by the map; one load.
- Limits: headless GPUs; the owner's phones remain the last check. The baseline is per build content: a build that adds or removes
  buildings on purpose needs a new baseline (look at the A shots first).

### Hostile browsers (for later: add each as an island-presence variant, an init script / route rule)
Real browsers lie or refuse in ways headless defaults never do. Each of these must still give the whole island:
- `navigator.onLine === false` while online (done: variant `offline`).
- Cache Storage unavailable: `caches` undefined or `caches.open` rejecting (private windows, some enterprise policies, storage full).
- Slow network: CDP `Network.emulateNetworkConditions` (lib.cjs `NET.slow4g`) for Chrome; for WebKit `throttleProxy` on `/island/`.
- Also worth adding: `localStorage` throwing (Safari private mode, quota), `navigator.deviceMemory <= 4` on a desktop (the phone budget),
  `document.visibilityState` flipping hidden / visible mid-session (a real tab switch; headless stays visible), a stalled pack request.

## vercel-fileset-sim.cjs
- Purpose: prove the deploy's file set can build: `git ls-files` minus `.vercelignore` (media left out) is copied to a temp dir and the
  `prebuild` step (island bake) runs there; also asserts no `scripts/dev/*` file would be deployed and none is imported by the app.
- `node scripts/dev/release/vercel-fileset-sim.cjs [worktree] [--keep] [--no-bake]`. About 2 min with the bake (4 GB, takes the heavy lock),
  3 s with `--no-bake`.
- Output: `fileset-sim PASS bake <id> (N chunks, M pack files) ...`. The bake id must match the local build's (`public/island/current.json`).
- Limits: only the files git tracks; a local untracked file the build needs would pass locally and fail on Vercel (that is the point).
  macOS bake output can differ from Vercel's Linux bake (see `scripts/check-live-island.cjs` for the live comparison).

## routing.cjs
- Purpose: who gets which path. iPhone + iPad WebKit plain `/play` -> pre-built (`pb:choose packs`, island chunk count, pack requests);
  Chrome desktop + Pixel -> 0 `/island/` requests; iPhone `?prebuilt=0` -> device build.
- `node scripts/dev/release/routing.cjs <base> [--only=iphone,ipad,desktop,pixel,iphone-pb0] --table`. About 20-40 s per row.
- Output: one row per device (ok, playToReady, beacon choice, chunks, pack / island requests). FAIL names the row.
- Limits: the chooser reads connection / memory hints; headless emulation reports Mac values, so a phone on a slow network may route differently.

## failures.cjs
- Purpose: the failure table of the pre-built path: stall, reset, blockall, hangall, manifesthang, manifest500, corrupt, 404one, offline,
  bw20k, bw150k, hidden, block (main thread blocked), cpu6slow4g.
- `node scripts/dev/release/failures.cjs <base> [case ...] --table`. 20-120 s per case; all cases 10-20 min (run it in the background).
- Output: per case seconds Play -> playable, end state (`pb active/phase` + chunk count, or `device`), `counted` = the stored
  failure record (`fi2-pb-fail-v1`, `no` = nothing counted), pack requests, page errors. FAIL = a case never became playable.
  Read `counted` against the design: faults that are the network's fault (offline, hidden, slow) should not count; a corrupt pack or a dead
  manifest may.
- Limits: WebKit iPhone for everything except `cpu6slow4g` (Chrome Pixel, `?prebuilt=1`, CDP throttling is Chrome-only).

## crashmarks.cjs
- Purpose: crash-mark behaviour on a persistent profile: `qr` (second tab opened mid-load, x2), `hidden60`, `death-same` (same-tab death
  + "fixing" card), `dup2` (duplicate tab x2), `death` (killed mid-load, next visit x2).
- `node scripts/dev/release/crashmarks.cjs <base> [case ...] --table [--eng=chrome]`. 40-90 s per case (hidden60 adds 60 s); all about 8-12 min.
- Output: rows per step: `crash` (fi2-crash-v1 level), `pbFail`, `marks` (loading marks left), `pr` (renderer pixel ratio = sharpness), `sharp:` beacons,
  `card` (fixing card shown), `pb`, `ready`. PASS = every case ends playable with no uncaught page errors; the levels are for you to compare with the design.
- Limits: a death is modelled by leaving storage as a killed page leaves it (events suppressed, page closed without beforeunload); not a real iOS kill.

## webkit-mem.cjs
- Purpose: WebKit WebContent `phys_footprint` (MB, via `footprint`): default = before frame 0 / peak / +20 s after controllable; `--title` =
  sitting on the title at 10 / 30 / 120 s.
- `node scripts/dev/release/webkit-mem.cjs <base> [query] [--runs=N] [--max=MB]` ; `--title [--at=10,30,120]`. About 60-90 s per run; title mode 125 s.
- Output: one line `before-f0 / peak / +20s` per run (MB) or the title samples + max. `--max` turns it into a pass / fail budget.
- Limits: macOS footprint of headless WebKit; use it for before / after comparisons between builds, not as an absolute iPhone number.

## views-diff.cjs
- Purpose: did the pictures change? 12 fixed views (spawn, main street x2, plaza, stadium outside + inside, harbour, beach, summit, coral cay,
  train station, night main street) via `__fi2.teleport`, `?time=day|night`, seeded `Math.random`, WebKit iPhone + Chrome desktop; pixel diff of two builds.
- `node scripts/dev/release/views-diff.cjs <baseA> <baseB> [--profiles=iphone,desktop] [--views=id,id] [--mean=3] [--shots[=dir]] --table`.
  About 2.5 min per profile per build (serve both builds first).
- Output: per view max + mean absolute channel difference (0-255); `DIFF` when mean > threshold. Only numbers by default; `--shots` writes
  A / B / diff PNGs (default `~/Desktop/views-diff`).
- Limits: animated water, NPCs and the train add noise: run the SAME base against itself once to see the floor (the train station has its own
  higher threshold). Far views wait until two shots agree. Edit the `VIEWS` table at the top of the file for new points.

## timings.cjs
- Purpose: Play -> frame 0 / controllable per title dwell (0 / 1 / 3 / 6 / 20 s), cold (fresh context) and warm (second visit), on WebKit
  iPhone, Chrome Pixel 4x CPU and Chrome desktop; longest title block; tap -> pressed pill; seconds the fill sits at 100%.
- `node scripts/dev/release/timings.cjs <base> [--profiles=iphone,pixel,desktop] [--dwell=0,1,3,6,20] [--runs=N] [--no-warm] --table`. Full run 25-40 min
  (background); cheapest `--profiles=iphone --dwell=0 --no-warm` about 20 s.
- Output: per row `tapPill ms` (tap -> `data-loading` on the pill), `f0 s` (tap -> `fi:town:frame0-end`), `ctrl s` (tap -> wallet + `__fi2.world`),
  `fullSits s` (fill read 100% until controllable), `titleBlock ms` (longest requestAnimationFrame gap on the title). `--max-ctrl=s` makes it a budget.
- Limits: the title block is a rAF-gap proxy (WebKit has no long-task API); Chrome Pixel takes the device build on plain `/play`.

## lib.cjs
Shared helpers: `cli`, `run` (summary line + cleanup + exit code), `launch` / `newContext` / `persistentContext` (profiles iphone, ipad, pixel,
desktop), `watch`, `play`, beacon parsing, `cdp` throttles, `throttleProxy`, WebKit `footprintSampler`, `heavyLock`, `table`, `saveJson`.

## Release checklist (in order)
1. `gate.cjs --base=<served build>` (25-35 min): load-path tests green AND `island-presence.cjs` (required) on desktop + iPhone (`--full`: all five profiles).
2. Build (take the heavy lock: `NEXT_PUBLIC_LOOK_DEFAULT=comic NEXT_DIST_DIR=.next-<name> npx next build`), serve with `next start -p <port>`.
3. Full suite: `npm run test:quiet` (not replaced by the gate).
4. `vercel-fileset-sim.cjs`: the deploy's file set bakes; same bake id as the local build.
5. `routing.cjs <base>`
6. `failures.cjs <base> --table` (background)
7. `crashmarks.cjs <base> --table`
8. `webkit-mem.cjs <base>` and `--title`
9. `views-diff.cjs <live-or-previous-base> <candidate-base> --shots` (calibrate the noise floor first on a single base)
10. `timings.cjs <base> --table`
11. After the push: `node scripts/check-live-island.cjs https://futbolisland.app`, then the owner's phones on the live site (the only real iPhone check).
