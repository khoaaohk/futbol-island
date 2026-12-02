# Rooms ALL handoff: Konbini + History Museum + Kit Shop on ONE in-page host (Dec 1 2026)

Branch `rooms-all` (from `rooms-museum` 35db5666 + merge of `rooms-shop` ca7a15f8), worktree `.claude/worktrees/rooms-all-wt`. NOT pushed.
Build served on **:9821** (`NEXT_DIST_DIR=.next-rooms-all`, `-H 0.0.0.0`, comic default) = branch HEAD code (the commit after the build
only adds this file). `:9781` (museum) stopped, `rooms-museum-wt/.next-rooms-museum` deleted (`rooms-shop-wt` had no build dir).
Switch `room_inpage` still **DEFAULT OFF** (every door navigates as today: pinned in `tests/rooms-inpage.cjs`). `room_inpage=1` = all three
rooms in-page; `=konbini`, `=museum`, `=shop` (or a comma list) singly; `&room_prep=0` cold taps; `&room_fail=1` = every prepare fails
-> today's page navigation. Probes: `_recovery-nov20/rooms/rooms-all-session.cjs` (combined session), `rooms-all-fallback.cjs`, plus the
three per-room probes (`rooms-shop-trip.cjs` now reads `window.__rooms`; the pre-merge copy is `rooms-shop-trip.pre-all.cjs`). Raw JSON:
`rooms/all-*.json`.

## 1. The single-host API (for the arcade)
- ONE `RoomLayer` (components/rooms/RoomLayer.tsx) is the only caller of `createRoomHost` (a test walks components/ + lib/ for it).
  Konbini is built in (`door` prop, 2 doors `konbini:main|cay`); every other room is a `RoomPlugin` (components/rooms/roomPlugins.ts):
  `{id, label, doors:{[door]:{x,front}}, def(door,renderer):RoomDef, loadUi():Promise<ComponentType<RoomUiProps>>, Opening?}`,
  `RoomUiProps={instance, active, onLeave, islandParty, renderer}`. Host keys `<id>:<door>`; one door map (Konbini doors + every plugin
  door) feeds `proximityPick` (prepare within 35 m, release beyond 80 m / 60 s hidden); ONE room held: `roomHost.prepare` of another key
  releases the held one (`room:release <key> switch`), so a tap / map / teleport jump can never hold two.
- Town: `plugins={roomPlugins}` (a stable `useRef([...museumInpage?[museumPlugin]:[], ...shopInpage?[shopPlugin]:[]])`), `request` =
  `museumInpage&&museumOpen?{room:'museum'}:shopInpage&&shopOpen?{room:'shop'}:null`, `onRequestDone` clears both, `onRequestFallback(room)`
  = that room's old navigation. The arcade: add `arcadePlugin` to the list, one more ternary in `request`, one more branch in the fallback,
  its door effect `if(arcadeInpage)return;`, `'arcade'` on the two `roomSwitch.ts` lines, `arcadeRoomDef` in `rooms.ts` (key `arcade:main`).
- Module contract (lib/rooms/roomHost.ts): `prepare(slice)` with `slice.step(force?)` between pieces (force = yield now), `enter/leave/
  render/dispose/bytes`, optional `stale()` (compare `roomLookSig(extra)` stored at prepare, re-read <= every 0.5 s), `sig` readout.
- Plugin UI rules: pre-mounted HIDDEN while prepared (`active=false`): no visit counted, no party join, no sound, no greeting, no keys,
  scene untouched; shown + `active` at the swap; remounted fresh ~1 s after Back. Gate every visit effect on `active` (see MuseumHall,
  ShopInterior). Test hook `window.__rooms`: `phase, key, readyMs, view, bytes, buildMs, slices, maxSliceMs, prepare(door), prepareKey(key),
  release(), instance, stale()`.

## 2. Merge resolutions
- `roomSwitch.ts`: `'konbini'|'museum'|'shop'` / `['konbini','museum','shop']`. `rooms.ts`: both defs kept; `shopRoomDef` key `'shop'` ->
  `'shop:main'` (host-key form). Town.tsx: imports (museumPlugin + shopPlugin, no ShopRoomLayer); bridge `konbiniInpage||museumInpage||
  shopInpage`; one `<RoomLayer>` line (above); `shopNear` ref + its frame call removed. `tests/rooms-inpage.cjs`: both case sets + allCases.
- DELETED: `components/rooms/ShopRoomLayer.tsx` (the second host, its ring / loader / proximity / `window.__shopRoom`). NEW:
  `components/rooms/shopPlugin.tsx`, `ShopPluginUi` in components/shop/ShopRoom.tsx (wraps `ShopInterior` with `active`).
- Shop module: `stale()` + `sig` (shared refresh). ShopInterior: studio host / pageviews / gear event, party, greeting, cover, keys gated on
  `active`; the gear event fires when the shop stops being the view (Back), so the island re-dresses on leave.
- Outfit carry-over: `roomLookSig` now includes `readIslandGear().key` (the Kit Shop gear worn), and the three room scenes dress their player
  with `gearOutfit(playerOutfit(custom), readIslandGear())` like the island (also on the /konbini /museum /shop pages: the player now wears
  the bought jersey there too). A jersey worn in the shop marks the shop stale at once (and any room prepared earlier).
- Gaps closed: Konbini builder sliced (`buildKonbiniScene` generator, 24 pieces: shell, atlas, products, one per fixture, merge,
  characters, state; module steps one piece per slice); museum first piece split (look | dressing); a cancelled build disposes the comic
  room look (try/finally wrapper in both generators: the heat-tier listener leak); jump to a door releases the held room (one host).
- Pins updated (intended): comic-museum (split first piece), shop-room (gearOutfit), mp-rooms-shop (`ready&&active`).

## 3. Numbers (WebKit = iPhone 13 profile headless macOS; Chrome = Pixel 7 at 4x CPU; busy shared Mac; :9821)
| Room | Tap -> first frame PREPARED (WebKit, 2 runs x 3) | COLD `room_prep=0` (WebKit, 2) | Back: leave slide -> island controllable | Done -> island | Build (WebKit) |
|---|---|---|---|---|---|
| Konbini | **0.24–0.31 s** | 0.54–0.56 s (ring 0.01–0.07 s) | **0.28–0.33 s** | 1.52–1.56 s (walk out) | 83–91 ms in 24 pieces, longest 26–35 ms (was ONE 91–118 ms block); ready 1.16–1.21 s |
| Museum | **0.18–0.21 s** (trip 1 0.38–0.59 s, first UI mount) | 0.54–0.71 s | **0.29–0.38 s** | 0.54–0.62 s | 126–190 ms in 30 pieces, longest 35–49 ms; ready 1.55–1.86 s |
| Kit Shop | **0.17–0.23 s** | 0.27–0.43 s | **0.28–0.34 s** | 0.54–0.60 s | 77–113 ms in 19 parts, longest 19–32 ms; ready 0.29–0.37 s |
Every trip: island frames inside 0, 29–31 fps after Back, same spot (< 5 cm), no IslandReturnLoading, WebGL contexts 1 (museum ball
gallery included). Object counts = the pages' (Konbini 99/38/91–94, museum 97/37/90–93, shop 293/95/262–264). Shop equip run: worn in
My kit -> island shirt `#12a4e8` after Back; after reload /shop says Wearing. Memory flat per run within noise (e.g. shop 1578 -> 1517,
museum 2257 -> 2116, Konbini 1707 -> 2138 over 3 trips on a noisy Mac: no monotonic growth in the combined session below).
Fallback `room_fail=1` (WebKit): Konbini -> `/konbini?door=main&look=comic` 0.40 s, museum -> `/museum?look=comic` 0.49 s, shop ->
`/shop?look=comic` 0.26 s, each page up.

## 4. Combined session (`rooms-all-session.cjs`: proximity-prepared, Konbini -> Museum -> Kit Shop + wear jersey -> Konbini)
| Step | prep (proximity) | entry | Back (slide -> island) | held after | contexts | island frames inside | WebKit MB prepared / inside / after |
|---|---|---|---|---|---|---|---|
| Konbini | 1.30 s | 0.25 s | 0.34 s | konbini:main | 1 | 0 | 2434 / 2407 / 2416 |
| Museum | 2.20 s (Konbini released: switch) | 0.40 s | 0.29 s | museum:main | 1 | 0 | 2288 / 2303 / 2297 |
| Kit Shop + jersey | 0.68 s | 0.18 s | 0.30 s | shop:main | 1 | 0 | 2308 / 2297 / 2267 |
| Konbini again | 1.68 s | 0.24 s | 0.29 s | konbini:main | 1 | 0 | 2273 / 2272 / 2292 |
Run 1 same shape (2230 -> 2005 MB). One `[data-room-layer]` throughout, one room held at every step, same island spot every time.
Outfit: worn inside the shop -> `__rooms.stale()` true at once (the shop's own build), island shirt `#12a4e8` on the first frame after
Back, the next Konbini built with the gear (`sig` contains the jersey id: `gearInSig` true; false on the first visit). Console: only the 2
pre-existing 404s at title load (the per-room runs also show the party relay's localhost 403s, excepted). Chrome 4x: entries 0.55 /
0.92 (first visits) / 0.19 / 0.37 s, Back 0.28–0.30 s, contexts 1, frames inside 0, outfit carried, 0 errors.

## 5. Open gaps
- Slices still over 30 ms: museum boot sculpture piece (35–49 ms WebKit, 107 ms Chrome 4x) and the Konbini's heaviest piece (26–35 ms
  WebKit, 76 ms Chrome 4x first build): split the boot / cache `buildMuseumBoot`; find the Konbini piece (likely the merge or one fridge wall).
- Konbini has no hidden UI pre-mount (it is not a plugin): its entry 0.24–0.31 s vs 0.17–0.21 s for the plugins; converting the Konbini to
  a plugin would unify the code too. Konbini `Done -> island` 1.5 s is its walk-out animation, unchanged.
- Shop studio readPixels per frame, 1891 cabinet readback, ball gallery `isPerspectiveCamera` flip: unchanged from the R4 handoffs (phone
  check pending). Party presence in-page not testable locally. A crash inside a room loses the island (one page).
- The room players now wear Kit Shop gear on the standalone pages too (intended consistency; flag for the owner).

## 6. Owner test lines (after this ships dark)
- Open `https://<live site>/play?room_inpage=1&beacon=1` on the iPhone. Walk to a Konbini door, wait a second, tap Enter; Done; walk / map
  to the History Museum, in and out; then the Kit Shop: My kit -> wear a jersey -> Done (your player wears it on the island); then a
  Konbini again (you wear the jersey inside).
- Look for: no loading screen and no page reload anywhere; the room shows in about a quarter second; Back puts you on the same spot at once.
  Beacons (admin load beacons): `room:ready <ms> <MB>` (prepared near a door), `room:enter <ms>`, `room:leave <ms>` (single digits),
  `room:release <key> switch|far|stale`; `room:fallback ...` only if a room failed (the old page then opened). `?room_inpage=museum` (or
  `konbini`, `shop`) tries one room alone; without `room_inpage` everything is exactly today's behaviour.
