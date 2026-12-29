/**
 * Play-lag switches (Dec 1 2026, comic-look audit/HITCHES-DEC1.md: measured causes of laggy play on a phone-class CPU). Each one removes a
 * hitch or per-frame cost with the same picture and the same play. res / free / players / gc default ON (`&lag_<name>=0` restores the old
 * behaviour for that one); compile and npcfar default OFF (release-2, Dec 1 bench: no gain / slightly worse; `&lag_compile=1` /
 * `&lag_npcfar=1` turn them on). `&lag=0` turns all off. The page's first read is kept (a later history.replaceState that drops the query does not flip a switch
 * mid-session); never throws (no window reads as "on").
 *   lag_res=0       the moving step changes renderer.setPixelRatio again at every start / stop of movement (canvas + render-target
 *                   reallocation, 50-83 ms each); on = hysteresis on the way up only: any movement or teleport drops at once (as
 *                   before), the return to sharp needs 1.5 s at rest and 3 s since the last drop (never sharper than off: heat <= off)
 *   lag_compile=1   (OFF by default) compile of the pooled materials (comic fx, bean rigs, glints, shirt numbers) right after frame 0 with the
 *                   loading card held (cap 1.5 s, card fallback 2.5 s; lib/graphics/playCompile.ts)
 *   lag_free=0      the geometry-copy free pass runs in one task 8 s into play and every 15 s again; on = the first pass (backdrop
 *                   ready, the big copies) in a 6 ms slice after every frame, later passes in <= 4 ms idle / frame slices (lag-2)
 *   lag_players=0   a match field builds every player rig in the frame it wakes; on = at most 2 rigs per frame, nearest first
 *   lag_gc=0        the per-frame ball-target lists are rebuilt as new arrays / objects every frame; on = reused scratch arrays
 *   lag_area=0      area streaming as rc-on: phase-2 uploads in any animation frame (also the one the island draws in) and releases while
 *                   flying; on = uploads only in the spare beat after the island's frame, <= 4 ms + 1 MB a beat, no release while flying
 *                   (lib/town/areaResidency.ts lagArea reads the same query; smooth-15)
 *   lag_gov=0       (ON by default since Dec 2: owner) off = today's governor; on = the heat governor also steps one tier DOWN when the rolling p75
 *                   frame time stays over 40 ms for 7 s (an absolute budget, not the learned per-scene normal), never below tier 2 (2.0), and
 *                   back up after 25 s at or under 36 ms (heatTier.ts govSample; smooth-15, SMOOTH-15-DEC2.md); desktop: that rule alone on raw
 *                   frame times (a 60 fps desktop never steps), floor tier 1 (1.5)
 *   lag_px=0        the comic step-up lifts a phone / tablet to its screen's ratio (up to 3.0) whatever the screen size; on = the drawn
 *                   pixels after the step-up stay <= 2.6 MP (never below 2.0; a phone measured fast at 2.0 is exempt; lib/graphics/lagPixels.ts)
 *   lag_flyres=0    the step-up clock runs while flying / riding and fires mid-flight after 40 s; on = it holds while flying, riding or
 *                   moving faster than 6.5 m/s and the step-up waits for 2 s of standing / walking (lagPixels.ts; LAG-PIXELS-DEC2.md)
 *   lag_warm=1      (OFF by default, rc-lag1 Dec 2: dark for real-phone tests) on = the warm queue links shader programs before first sight in
 *                   idle frames, rooms prepare through it with pinned programs, costume previews wait for linked shaders (lib/graphics/warmQueue.ts)
 *   detail-budget (Dec 2 2026, _recovery-nov20/DETAIL-BUDGET-DEC2.md; lib/graphics/detailBudget.ts), default ON except inkfold:
 *   lag_seabed=0    the clear window's seabed sheet draws all of its 232 m square; on = only the cells under the see-through part of the sea
 *   lag_bedapron=0  that sheet ends 12 m past the see-through part (the sky shows through the far shallows); on = a 16-triangle dish round it
 *   lag_ocean=0     the open clear window turns the WHOLE ocean see-through (blended); on = the ocean stays solid outside the see-through
 *                   rectangle and only a hole quad over it is blended (swimming / fishing still blend everything, as before)
 *   lag_inkfold=1   (OFF by default: views-diff above the same-build spread, ink edges not smoothed; no measurable GPU gain) phones smooth
 *                   the finished picture in its own pass (one more full-size target); on = the smoother runs inside the ink pass
 *   lag_sharp=0     phones / tablets top out at 3.0 still / 2.5 moving after the step-up; on = 2.5 / 2.0, each heat tier one rung lower (quality.ts)
 *   lag_shallows=0  phones use the tier-0 clear window (100 m, 200 coral); on = the tier-1 one (70 m, 70 coral)
 *   lag_islandsea=0 (ON since Dec 23 2026) off = the old sea; on = the sand castle beaches' sea on the island's own shore: waves of different sizes that run up and slide back, their froth, wet sand,
 *                   shallows that clear by depth and colour, the sand's wind lines as strong as in the castle view (lib/graphics/islandSea.ts)
 *   sea_surf=0      (its own name, not lag_; ON since Dec 24 2026) off = the sea before it; on = the whole ocean and the shore strip in the surf game's water: swell with a lit and a shaded side, its colours by time of day,
 *                   the reef under the surf deck (lib/graphics/seaSurf.ts seaSurfWanted; the text is a lazy piece, seaSurfText.ts); needs lag_islandsea
 *   lag_walls=0     (Dec 25 2026) off = the buildings' walls and glass as before; on = shade painted under every ledge, a warm foot, plaster, the sky in the glass (lib/town/wallArt.ts). Off also
 *                   builds the island on the device (lib/prebuiltPath.ts: the ready-made one carries the new walls); &prebuilt=1 = the ready-made one without the light's shader
 *   lag_notch=0     (Dec 22 2026) on foot, held between two things, the slide shakes the player to and fro as before; on = they go round where a
 *                   side leads out, else they rest (lib/town/notchWalk.ts, tests/walk-notches.cjs)
 *   lag_field=0     (Dec 2) the lag field sends nothing (lib/perf/frameStats.ts: smoothness totals from real players' devices)
 *
 * Stadium lag (Dec 2 2026, _recovery-nov20/STADIUM-LAG-DEC2.md "fixes" + "verified"; rules in lib/town/stadiumLag.ts). feed, lights,
 * matchidle, stadheat default ON (`&lag_<name>=0` restores the old behaviour); feedfps, stadres default OFF (visible / owner's call). The
 * earlier "more > 52 ms frames in flight with lag_feed" was run order + machine load (always off first): 4 ABBA pairs, on <= off, and the
 * far-from-stadium frames do the same GL work either way (verified section):
 *   lag_feed=0      (ON) the big screen's live feed renders with the main pass's output settings (shares the island's programs),
 *                   a budgeted prewarm before the first picture, never starts in flight / on a ride / running past, a picture only while
 *                   readable or seated, a 256x144 target below 144 px on the display, freed on leaving; &lag_feedfps=1 (OFF): 8 / 6 fps
 *   lag_lights=0    (ON) ONE real night spot light over the lit pitch instead of four (same mean brightness on the pitch; in the scene all
 *                   night, intensity 0 when no pitch is near: no recompiles inside night)
 *   lag_matchidle=0 (ON) the stadium's exhibition, not watched (pitch out of view, or the player outside the bowl with the camera below
 *                   its rim): its sim ticks at 10 Hz, back to full rate the frame it is watched (no catch-up step), and its players no longer block the 20 fps standing rest
 *   lag_stadheat=0  (ON) the heat system's start-up check runs again on entering / leaving the stadium area (one existing tier down while
 *                   there if over budget, back up on leaving; never below tier 3, hysteresis)
 *   lag_stadres=1   (OFF, owner's call; superseded by the general pixel limit) phones above 2.0 draw at 2.0 inside the stadium area while a match is on; no effect at <= 2.0
 *
 *   lag_npcfar=1    (OFF by default: not identical; was lag_npc until Dec 2) far townsfolk (> 60 m) step their routine every 2nd frame with doubled dt
 * JS-frame fixes (Dec 2 2026, _recovery-nov20/JS-FRAME-PROFILE-DEC2.md + LAG-JS-DEC2.md), default ON, each the same picture and play as off:
 *   lag_npc=0       townsfolk routines search every actor for a partner / a body in the way with Math.hypot; on = the same decisions from
 *                   a list of free actors and squared distances (lib/town/npcBehavior.ts `lean`)
 *   lag_static=1    (OFF by default: identical, but no measured gain, LAG-JS-DEC2) static subtrees are checked against a snapshot and
 *                   walked only when something in them changed (lib/graphics/staticTransforms.ts; dev check `?lag_static_check=1`)
 *   lag_shvis=1     (OFF: no measured gain) the sun's shadow pass skips static subtrees with no shadow caster
 *   lag_cull=1      (OFF: no measured gain) static regions whose box misses the camera are hidden before three's per-object cull
 *   lag_panels=0    panels as before; on = the backpack stays mounted after its first open, memoised HUD icons / minimap
 * Rigs + Look preview (Dec 2 2026, _recovery-nov20/LAG-RIGS-DEC2.md):
 *   lag_lookkeep=0  the Look preview builds a WebGL renderer + compiles its shaders on every open / Look-Backpack switch; on = the last
 *                   closed preview stage is kept hidden (one extra context at most) and reused, fresh rig each opening (components/CharacterPreview.tsx)
 *   lag_rigoff=0    townsfolk shadow volumes swept to y = -8 (viewGate); on = to 3 m under their feet, so more off-view rigs skip the walk + shadow
 *   lag_rigfar=0    townsfolk pose at 10 Hz beyond 20 m at any distance; on (owner Dec 2) = 7.5 Hz beyond 88 m, pose held beyond 170 m
 *                   (`&lag_rigfar_m=a,b`); NOT yet audited (animation audit gate)
 * First step (Dec 2 2026, _recovery-nov20/FIRST-STEP-DEC2.md stage 1), default ON:
 *   lag_grid=0      (first-step, Dec 2) a late island frame keeps the 33.3 ms grid and the next one comes a vsync early (50 -> 17 ms pairs);
 *                   on = a frame later than 4 ms past its slot restarts the grid (lib/town/frameCap.ts FRAME_LATE_MS)
 *   lag_audio=0     (first-step, Dec 2) the island AudioContext is constructed on the first island touch (~170-250 ms in Chrome);
 *                   on = it is constructed suspended while the island loads and the first touch only resumes it (lib/audio/islandSound.ts prepare)
 *   lag_calm=0      (Dec 26 2026, lib/conductor.ts, _recovery-nov20/calm/CALM-HANDOFF.md) background work after control at every job's own pace, as before;
 *                   on = nothing in the first four seconds but what is needed now, then one small piece per picture
 *   lag_progs=0     (Dec 2, LAG-PROGS-DEC2.md) comic fx: two-pass draws + one program per define value; on = fewer shader programs, same picture
 *                   (lib/graphics/progMerge.ts)
 * pace-real (Dec 2 2026, _recovery-nov20/PACE-REAL-DEC2.md), default ON:
 *   lag_vsync=0     (pace-real, Dec 2) the island's frame cap is the 33.3 ms time grid (rAF timestamp jitter on a real 60 Hz iPhone: 33 / 50 / 17 ms mix);
 *                   on = v2 (vsync2, Dec 3): measures the display continuously (60 / 90 / 120 / 144 / Low Power 30 Hz) and counts whole periods (30 fps = every 2nd / 4th,
 *                   rest 3rd / 6th), falling back to the time grid when unsure or when its own output is off; DEFAULT OFF until the phones pass `&lag_vsync=1` (lib/town/frameCap.ts VsyncPacer)
 *   lag_gov2=0      (pace-real) lag_gov's phone rule is p75 interval > 40 ms for 7 s (60 Hz 33 / 50 quantisation steps a cool iPhone 17 down);
 *                   on = down only when > 40 % of frames miss their slot by a display tick AND work p75 > 24 ms, or >= 100 ms frames > 3 % (heatTier.ts gov2Sample)
 *   lag_pxmove=0    (pace-real) lag_px's strong-phone rule samples every start-period frame (standing ones cost more on the 17), <= 12 ms;
 *                   on = iPhones by DEVICE CLASS (2024+ screens 402x874 / 440x956 / 420x912 exempt, withdrawn one way if moving work > 14 ms;
 *                   every older iPhone capped whatever its work), iPads capped, others: moving frames <= 11 ms over >= 150 (lagPixels.ts PX_CLASS_SIZES)
 *   lag_hover=0     (pace-real) lag_flyres counts the arrival hover as flying (no step-up while hovering); on = airborne under 2.5 m/s for 2 s is calm
 * smooth-warm2 (Dec 2 2026, SMOOTH-WARM-DEC2.md; rc-lag2: roomkeep ON, warm stays OFF by coordinator decision):
 *   lag_roomkeep=0  (ON by default since Dec 2: smooth-warm2) off = a prepared room released at the next door disposes its materials and three
 *                   deletes their programs, so every pass by a door links the same 16-39 programs again (462 of 666 programs on a tour);
 *                   on = the programs a room's preparation links are kept (+1 use count, lib/graphics/roomKeep.ts): a room prepared again
 *                   finds them in three's cache; bounded by the distinct room programs (~100), picture identical
 * first-step stage 2 (Dec 2, merged into rc-lag2 dark):
 *   lag_step=1      (OFF by default: dark for real-phone tests) off = the moving ratio drops on the very first moving frame (a canvas + target reallocation on the first step);
 *                   on = the drop waits for 1 s of continuous movement and a heat-tier change while moving waits for the stop (<= 6 s)
 *                   (lib/graphics/quality.ts MotionResolution.useStepDelay)
 * lag3 (Dec 2 2026, _recovery-nov20/LAG3-DEC2.md):
 *   lag_music=0     the island music's src, first load and media-element routing start inside the first island input (WebKit: a
 *                   58-227 ms frame gap on that input); on = they happen under the loading card (lib/audio/islandMusic.ts prepare), the
 *                   first input only resumes the context + plays the loaded element; same sound, same settings
 *   lag_warmlist=1  (OFF by default, lag3: dark: fewer warm:late but overdue room jobs seen more often on the salted tour) the warm queue (lag_warm) walks the island depth-first, rescans every 15 s, and a room job past its 8 s deadline
 *                   compiles all its remaining objects in one task; on = nearest-to-the-camera first, a rescan every 4 s, an overdue
 *                   room job takes one new program per island frame (cap 16 s), the hover highlight's programs queued first
 *                   (lib/graphics/warmQueue.ts `order`); same programs, same picture
 * lag4 (Dec 2 2026, _recovery-nov20/LAG4-DEC2.md):
 *   lag_rt=0        (ON) every pixel-ratio change (standing <-> moving, the step-up, heat / governor steps) re-creates the comic look's
 *                   screen-size targets in the switch frame (setSize: colour + float depth + post = 3 textures + 2 framebuffers, 11-23 MB);
 *                   on = one target set per drawing size, at most 2 (standing + moving), made in idle time after the frame; Town holds a
 *                   switch (<= 400 ms) until its set exists, so the switch frame allocates nothing but the canvas resize; an unused set
 *                   is freed after 60 s or when a wanted size needs its room (lib/graphics/rtSets.ts); same picture. Default OFF on 2024+
 *                   class iPhones (LAG_DEFAULT_OFF_CLASS_IPHONE: their second set is +31.5 MB); &lag_rt=1 forces it there
 * noblock (Dec 2 2026, _recovery-nov20/NOBLOCK-DEC2.md):
 * shore (Dec 3 2026, _recovery-nov20/SHORE-PREBAKE-DEC3.md): the island shore field from the pre-built file (or computed in slices ahead of
 *  the bake) instead of one 0.6 s task ~1 s into play; the same field values. DEFAULT ON since Dec 3 2026 (push 8;
 *  dark in push 7): `&lag_shore=0` = the single-task bake and no shore-field download.
 *   lag_noblock=1   (OFF by default: dark for the real-phone A/B, NOBLOCK-DEC2.md) a new shader program's first use blocks the frame until the driver has linked it (200-500 ms per program on an A15 /
 *                   iOS 27); on = inside the island frame an object whose program is not linked yet is not drawn (or drawn with the
 *                   material's previous ready program, e.g. the day variant at night fall) until it is; essential objects / 2 s timeout
 *                   block as before (lib/graphics/noBlockPrograms.ts; beacon nb:ext / nb:skip / nb:block)
 * swim-hole (Dec 3 2026, _recovery-nov20/SWIM-HOLE-DEC3.md):
 *   lag_swimhole=1  (OFF by default: dark until a real iPhone runs it) off = while swimming / diving the WHOLE ocean plane draws blended and
 *                   late (every sea pixel pays a blend, no hidden-surface removal: XS 22 fps swimming vs 29.7 walking); on = the ocean stays
 *                   opaque outside a ~24 m square round the swim disc (an oceanFrame.ts 'swim' hole) and the clear window's seabed draws only
 *                   the cells under the see-through parts (lib/graphics/swimClear.ts SWIM_HOLE); same picture
 * pack-place (Dec 3 2026, _recovery-nov20/PACK-PLACE-DEC3.md; DARK: LAG_DEFAULT_OFF):
 *   lag_packfast=1 the pack placement (w:chunk-merge -> pb:ready) does no per-vertex JS it can avoid (identity-matrix shadow copies,
 *                   no copy-outs of arrays that are not views); same buffers, same picture
 * load-time (Dec 3 2026, _recovery-nov20/LOAD-TIME-DEC3.md; all three DARK: LAG_DEFAULT_OFF):
 *   lag_texpar=1    the baked pictures transcode 2 at a time on 2 workers (phones had 1 worker and one transcode at a time: 1.3-2.0 s
 *                   on the XS while the island build waits for them at w:begin) (lib/town/islandTextures.ts pump / lane)
 *   lag_eagerpace=1 after Play the warm build's slices cut themselves every EAGER_PACE_MS at the build's statement boundaries (as the
 *                   title's idle slices do) and a cut slice resumes in the next task (no idle wait), so the loading card's animation and
 *                   input keep running through the world steps (lib/fastload.ts, components/root/islandPreload.ts)
 *   lag_eagergap=1  on Safari / iOS (no requestIdleCallback) an eager slice's mem_gap wait is the next task, not a fixed 60 ms timer
 *                   (components/root/islandPreload.ts gate; ~0.35-0.6 s of idle waiting per load; check the memory peak on a phone)
 *   lag_trainsmooth (ON since Dec 4 2026, push 12; =0 restores the old path) riding the train (seated or standing) never takes the on-foot 20 fps rest: the dwell at a station stays on the 30 fps
 *                   beat (the iPhone 13's off-beat train frames were that rest: 67 ms frames, 15-19 ms work; components/Town.tsx footRest)
 *   lag_townslice=1 Town's mount (one 1.0-1.2 s synchronous effect on the XS) runs as a generator in slices of TOWN_SLICE_MS, one task
 *                   each; an unmount mid-build finishes the build first, then runs its teardown (components/Town.tsx, lib/town/townSlice.ts)
 *   lag_load2=0     (ON by default since Dec 5 2026 after the real XS + 13 Pro Max on live push 12; =0 = the push 12 path. Dec 4 2026, _recovery-nov20/LOAD2-DEC4.md, lib/graphics/load2.ts) the first visit on phones: a = the
 *                   title's shader warm starts at once + Town's tier-A hold overlaps Town's gates; b = lag_warmmiss v2 (its stand-ins no
 *                   longer jump the queue before frame 0); c = frame 0 primed behind the card. `&lag_load2=a,c` = some parts
 *   lag_mureturn=1  (OFF by default, Dec 3 2026, _recovery-nov20/MU-RETURN-DEC3.md) the Exit from the arcade PAGE (/arcade, a page game's
 *                   room) back to the island adds mu_coop=1 to the return URL (lib/carryQuery.ts withMuReturn): that /play response gets
 *                   Cross-Origin-Opener-Policy (next.config.mjs) = a fresh web process, so the game page's heap does not sit under the
 *                   second island load (real iPhone 13: 3 of 3 deaths on that return). Only that return; the first /play is unchanged
 *                   (after the return the URL keeps mu_coop=1, so later page trips of the same visit stay on the COOP path)

 * dl-area (Dec 5 2026, _recovery-nov20/DL-AREA-DEC5.md; DARK: LAG_DEFAULT_OFF):
 *   dlarea=1  the first-visit download, critical bytes first (lib/town/dlArea.ts): title pack prefetch in 3 lanes, the shore-field file
 *             after the spawn packs, a title build waits for its pictures instead of drawing them; `=log` = only the `dl:` ledger lines

 * game-smalls (Dec 4 2026, _recovery-nov20/GAME-SMALLS-DEC4.md):
 *   fishactive  (default ON) the rod out (a fishing session: cast -> waiting -> bite -> reel) counts as ACTIVE: no on-foot 20 fps rest
 *               and the MOVING sharpness (no settle step to the standing ratio). Same mechanism as trainsmooth. =0: today's rules
 *   swimres     (ON since Dec 5 2026 at 1.5; was DARK) older 375x812 / 414x896 @3 iPhones (pixel-bound in water) draw at 1.5 while swimming /
 *               duck-diving, not wading (lib/graphics/swimRes.ts); `&lag_swimres=1.75` = milder, `=0` = off. Every other device class unchanged
 *   ink         (Dec 6 2026, owner: outlines off) DEFAULT OFF = no comic ink pass anywhere (island + comic rooms); `&lag_ink=1` = push 21's ink
 *   nostepup    (xs-nostepup Dec 6 2026; DARK, ON by default on the XS class only: LAG_DEFAULT_ON_CLASS_XS) the 20 s calm step-up (quality.ts
 *               stepUpSharp: 2.0 / 1.75 -> 2.5 / 2.0 there) never fires: the phone stays at 2.0 standing / 1.75 moving, heat tiers still step
 *               down from there; Town writes one px:nostepup beacon line at the moment it would have stepped up. `&lag_nostepup=0` = step-up back
 *   fishres     (ON since Dec 6 2026 at 1.5; was DARK) the same class draws at 1.5 while the rod is out; `&lag_fishres=1.75` = milder, `=0` = off
 *   stationpre  (PLAY-SNAGS2 Dec 7 2026, DARK; `&lag_stationpre=1`) the beachpre prep (programs + textures issued and settled behind the
 *               pill, after the pack hold) for EVERY Island Line station trip (`station-*`, e.g. South station), not only the beach ones.
 *               Beacon `tp:<station> h.. p.. k.. m.. w.. l.. f..` (bp: fields). For the XS's 2.4-3.1 s South-station frame (`area:travel st-south`).
 *   kickwarm    (play-snags Dec 7 2026, ON; `=0` = off) 2 s after game:interactive (own timer, not the calm queue) the landing-dust puff is drawn once with every
 *               instance at scale 0 and one 3-float GPU read-back + identical write-back is done on a dress chunk buffer: the first kick's
 *               first-use cost (real XS: one 427 ms GPU frame in 1 of 3 sessions) is paid while standing. Beacon `kick:warm d<0|1> g<0|1> t<ms>` (+ `kick:warm2 .. n<tries>` when the GPU part waited).
 *   welcomeprep (welcome-freeze Dec 7 2026; DARK since rc-28b Dec 8: `=1` on, `=2` on without the off-screen draw) a first-ever session builds the welcome's 3D character preview while the island
 *               downloads: programs compiled with KHR parallel compile (completion polled), textures a few per slice, one off-screen draw;
 *               the welcome's first opening takes that stage (lib/town/welcomeWarm.ts). `=2` = no off-screen draw (A/B). Beacons `wl:warm`, `wl:ready <ms> p<n> t<n>`, `wl:open warm|busy|cold <ms>`.
 *   welcomewarm (welcome-freeze Dec 7 2026, DARK; `&lag_welcomewarm=1`) the welcome opens only once that warm settled (cap 3 s; the island runs
 *               meanwhile). Beacon `wl:gate ready|failed|cap|none <ms>`.
 *   welcomeprep=3 (welcome2 Dec 8 2026, DARK; WELCOME2-DEC8.md): nothing before frame 0; the warm starts after `town:frame0-end` on calm
 *               frames in small steps; the welcome opens on `wl:ready` (cap 12 s after frame 0, at a calm moment): `wl:open ready|cap|failed <ms after f0>`;
 *               the Spend step's ball is the baked picture.
 *   welcomeprep=4 (welcome3 Dec 8 2026, DARK; WELCOME3-DEC8.md): no warm; the welcome's preview is LIGHT (no shadow / ink pass, fewer programs,
 *               compiled with KHR and shown once linked: `wl:light ready <ms> p<n> t<n>`); the welcome opens on the first calm island frame after
 *               frame 0, cap 5 s (`wl:open4 calm|cap <ms after f0>`); the Spend step's ball is the baked picture.
 *   welcomeprep=6 (welcome6 Dec 10 2026, DARK; WELCOME6-DEC10.md): =5 + the light stage built and linked after frame 0 BEFORE the card opens,
 *               the open on calm frame time once linked (or f0+3.5 s; cap 5 s), the Arcade room's last step one program a frame, held while the card is open.
 * SMART-S12 (Dec 17 2026, _recovery-nov20/SMART-BUILD.md S1 + S2, SMART-S12.md; the code is in the lazy camera chunk
 *  lib/town/camViews/smart.ts, fetched by lib/town/rowSlide.ts (smartWanted); nothing here runs them). REL-8 Dec 19: boxcull ON by default
 *  (&lag_boxcull=0 off), freeze DARK (&lag_freeze=1):
 *   lag_boxcull    baked batches culled by their own box (+1.5 m) against the camera that renders, before three's sphere test; shown again
 *                  for the shadow pass (casters outside the view still cast)
 *   lag_freeze=1   nodes unmoved over two 2 s scans get matrixAutoUpdate=false; any later write to their transform thaws them
 *   lag_weld        (ON by default since REL-8 Dec 19 2026, &lag_weld=0 off; Dec 18 2026, _recovery-nov20/WELD-1.md) the pack loader keeps each stored vertex ONCE and rewrites the
 *                   index (lib/town/islandPackWeld.ts, loaded with the pack worker): same triangles, same corner values; prop / gashapon
 *                   runs re-pointed. Needs the worker decode (lag_packfast, default on); &pp_worker=0 = off.
 *   lag_vfmt        (ON by default, &lag_vfmt=0 off; Dec 27 2026, play-lag) the pieces' normals stay bytes (worst .38 degrees from the pack's own) and their
 *                   colours half floats (1 part in 2049, colours above 1 stay above 1): 32 instead of 44 bytes a vertex in the page, on the way up and on
 *                   the chip (lib/town/islandPackSmall.ts); readers of the lists (fishing backdrop, arcade neon) get floats

 *   lag_gait=1      (OFF by default, Dec 18 2026, REL-2; _recovery-nov20/WALK-1.md) WALK-1/2's smooth boot plant + the local player's ball
 *                   easing, run by the camera-views chunk (lib/town/camViews/index.ts gaitOn reads it itself); built, not audited: DARK
 *                   until its slow-motion audit passes
 *   lag_light2=1    (OFF by default, Dec 20 2026, LIGHT-2; _recovery-nov20/LIGHT-2.md) round 2 of LIGHT-1's character light in the low views
 *                   (bounce fill, wider rim, face lift, dark-kit floor), read by the camera-views chunk (lib/town/camViews/light2.ts); DARK for the owner's compare
 *   lag_contact     (ON by default, Dec 22 2026, CONTACT-1; _recovery-nov20/CONTACT-DEC22.md, lib/town/drawnFloor.ts) everything drawn on natural
 *                   ground (player, rides, townspeople, friends, balls, the foot ring) stands on the DRAWN ground, up to 18 cm under the walk height;
 *                   drawing only, physics and the camera unchanged; &lag_contact=0 = as before
 *   lag_onearm=0    (ON by default, Dec 22 2026, CAM-RIDE; _recovery-nov20/CAM-RIDE-DEC22.md) Behind you on the ground: one single camera arm straight behind
 *                   the player (lib/town/camViews/oneArm.ts) + the turn-round only for a thumb pointing down; =0 = the camera as it was, bit for bit. Read by the
 *                   camera-views chunk itself (index.ts oneWanted)
 *   lag_onehill=0   (ON by default, Dec 22 2026, CAM-RIDE) where that arm's lens stands in a steep bank of Summit Isle, the hill's own meshes are
 *                   drawn once more, about 5 m lower and never under the water, in those frames only, so that the picture is not open to the sky's colour under the player's feet; =0 = it stays
 *                   open. Read by the camera-views chunk itself (index.ts hillWanted)
 *   lag_restcars=0  (ON by default, Dec 27 2026, lane PLAY, lib/town/restCars.ts) a standing player rests although a car is parked beside them or drives where they do not
 *                   look: only a car that drives in the picture within 45 m keeps the island at 30 pictures a second; =0 = any shown car within 45 m does, as before
 *   lag_shtext=0    (ON by default, Dec 27 2026, lane PLAY, lib/graphics/shaderTexts.ts) a finished program lets go of its shader texts and their translations (page and graphics process); =0: kept as long as the program
 *   lag_behind=1    (OFF by default, Dec 27 2026, lane PLAY, lib/graphics/behindHouses.ts, fetched 25 s after the first picture) while the camera stands still, the baked
 *                   pieces that put no point on the screen (behind the first row of houses) are not drawn; all of them are back in the picture in which
 *                   anything changes. DARK until its picture comparisons and pairs are done
 *   lag_rootrest=1  (OFF by default, Dec 27 2026, lane PLAY, lib/graphics/hiddenTransformGate.ts) the scene's own root no longer says in every picture that it
 *                   moved: the still pieces of the island are not placed again, only what moved and what hangs on it; once in 30 pictures everything, as before.
 *                   DARK until a drive through the whole game has shown that nothing stands in a wrong place, and pairs what it gives
 *   lag_turnback=0  (ON by default, Dec 23 2026, PULL-BACK; _recovery-nov20/CAM-RIDE-DEC22.md) the stick pulled toward the camera in Behind you / Eye level on the
 *                   ground: the player walks where the thumb pulls from the first frame while the view turns round; =0 = they walk an arc along the turning view, as
 *                   before (0.5 m the wrong way first, a moped 4 m). Read by the camera-views chunk itself (index.ts pullWanted)
 *   lag_firstdraw=0 (ON by default, Dec 26 2026; lib/graphics/firstDraw.ts, part of the calm start) a finished program is drawn once with three empty corners
 *                   before control, so that the driver makes its pipeline (20 to 130 ms) where nobody sees it; =0 = at its first real draw, as before. Only on pages with a title: never straight back in (?from=resume, a room's leave)
 */
import {strongIphonePage,xsClassPage} from './graphics/pxClass';
export type LagSwitch='calm'|'firstdraw'|'walls'|'islandsea'|'notch'|'sand'|'onearm'|'onehill'|'turnback'|'res'|'compile'|'free'|'players'|'gc'|'npc'|'gov'|'area'|'warm'|'px'|'flyres'|'field'|'seabed'|'bedapron'|'ocean'|'inkfold'|'sharp'|'shallows'|'feed'|'feedfps'|'lights'|'matchidle'|'stadheat'|'stadres'|'npcfar'|'static'|'shvis'|'cull'|'panels'|'lookkeep'|'rigoff'|'rigfar'|'grid'|'audio'|'progs'|'vsync'|'gov2'|'pxmove'|'shore'|'hover'|'roomkeep'|'step'|'music'|'warmlist'|'rt'|'noblock'|'loadwarm'|'swimhole'|'nightwarm'|'texpar'|'eagerpace'|'townslice'|'eagergap'|'packfast'|'mureturn'|'warmmiss'|'trainsmooth'|'load2'|'fps60'|'fishactive'|'swimres'|'essready'|'warmpace'|'calmsplit'|'warmtrim'|'chunkwave'|'fishres'|'stadpre'|'beachpre'|'dlarea'|'tabpx'|'roomslice'|'ink'|'fv2'|'kickwarm'|'stationpre'|'fv3'|'nostepup'|'welcomeprep'|'welcomewarm'|'primeorder'|'stadium2'|'camviews'|'boxcull'|'freeze'|'weld'|'vfmt'|'gait'|'light2'|'contact'|'behind'|'rootrest'|'restcars'|'shtext';
/** Switches that stay off unless the URL asks (`&lag_<name>=1`): measured no gain (HITCHES bench, Dec 1); the stadium feed's fps diet and
 *  resolution limit (visible / owner's call, Dec 2). */
export const LAG_DEFAULT_OFF:readonly LagSwitch[]=['rootrest','behind',/* islandsea (Dec 22 2026, lib/graphics/islandSea.ts): the castle beaches' sea on the island's shore; ON since Dec 23 2026 (matched to the castle view side by side); &lag_islandsea=0 = the old sea; ROLLBACK = put 'islandsea' back in this list *//* sand: the sand castle game, ON since Dec 22 2026 (owner's release; SANDCASTLE-PLAN.md); &lag_sand=0 = off, lib/town/sandLazy.ts then loads nothing; ROLLBACK = put 'sand' back in this list *//* rc-28b (Dec 8 2026, house rule: nothing new ON by default before a real iPhone ran it): welcomeprep DARK until the real XS runs &lag_welcomeprep=1; FLIP BACK ON = delete this one 'welcomeprep', entry */'welcomeprep','welcomewarm',/* fishres: ON since Dec 6 2026 (FLIPS-DEC6.md; FISHRES-DEC5.md, lib/graphics/swimRes.ts fishResTarget reads its own value) at 1.5, the swimres class only (375x812 / 414x896 @3 iPhones), rod out only: real iPhone XS fishing 24.4 -> 29.0 fps, 90 % of frames on the 33 ms beat vs 16 %, ratio back to normal on leaving, no hitch; &lag_fishres=0 restores, =1.75 the milder cap; ROLLBACK = put the fishres name back in this list *//* arrive (Dec 5 2026, ARRIVE-DEC5.md, lib/town/arrivePrep.ts): DARK until a real iPhone runs them: stadpre (the stadium crowd / flags / sponsor ring / feed list built in slices ahead of need), beachpre (beach destinations: their programs + textures issued behind the pill) *//* travelsplit REMOVED Dec 6 2026 (NIGHT-FIXES-DEC6.md: the real XS made every map trip's pill +0.4-3.2 s longer with no smaller cut frame) */'stadpre','beachpre',/* load2: ON since Dec 5 2026 (lib/graphics/load2.ts reads &lag_load2 itself; =0 restores) *//* chunkwave (CHUNK-WAVE-DEC4.md, components/root/chunkWave.ts; read there itself: query + the tab's sessionStorage): Dec 5 2026: ON after the real iPhone 13 Pro Max on live push 14 (10 cold runs, all alive): game-code step P -> G 1.1-1.2 -> 0.7-0.8 s, JS network waves 7-8 -> 5-6, no duplicate requests (on Safari the duplicates were 0-300 B cache hits: the gain is the single wave, not bytes), freezes equal; verified on the Vercel build in desktop Chrome: 197 -> 142 JS requests, 80 preload links. &lag_chunkwave=0 restores today's prefetch path */'warmpace','calmsplit',/* essready (=2) + warmtrim (=3): ON since Dec 26 2026 (calm-start, _recovery-nov20/calm/CALM-HANDOFF.md; real iPhone XS, Dec 5: frozen in the first minute 9.1 -> 6.8 s, stops over 0.5 s 6.8 -> 3, the card not longer); they read their own values (noBlockPrograms.ts essMode, warmTrim.ts warmTrim), never lagOn; &lag_essready=0 / &lag_warmtrim=0 = as before; ROLLBACK = the ?? '3' / v===null there *//* coldfreeze Dec 4 2026 (COLD-FREEZE-DEC4.md, lib/graphics/coldFreeze.ts): DARK until a real iPhone runs &lag_essready=1 / &lag_warmpace=slow|idle|front *//* swimres: ON since Dec 5 2026 (push 16) at 1.5, older @3 iPhones (375x812 / 414x896), swimming / diving only: real iPhone XS, 6 interleaved runs: swim 21.0-21.5 fps at 2.0 -> 24.5 at 1.75 -> 28.4-28.5 at 1.5 (77 % of frames on the 33 ms beat), no hitch at the switch; &lag_swimres=0 restores, =1.75 the milder cap; ROLLBACK = put the swimres name back in this list */'fps60',/* fps60 Dec 4 2026 (FPS60-DEC4.md): 60 fps on eligible phones, DARK until a real iPhone runs &lag_fps60=1 on live *//* load2 Dec 4 2026 (LOAD2-DEC4.md, lib/graphics/load2.ts): DARK until a real iPhone runs &lag_load2=1 (sub-parts &lag_load2=a,b,c) *//* trainsmooth: Dec 4 2026: ON after the real iPhone XS on live push 11 (TRAIN-SMOOTH-DEC4.md): moving ride on the 33 ms beat 67-69 % -> 73-75 %, 28 -> 29 fps, p95 51 -> 45 ms; 4/4 alive; &lag_trainsmooth=0 per device restores the old path; ROLLBACK = put the trainsmooth name back in this list */'warmmiss',/* warmmiss (WARM-MISS-DEC3.md PART 2): DARK until a real iPhone runs &lag_warmmiss=1 */'mureturn',/* mureturn: DARK until a real iPhone runs &lag_mureturn=1 *//* packfast: ON since Dec 4 2026 (LOAD2-DEC4.md) in the LEAN setting: the real iPhone XS ran pp_workers=1&pb_ahead=3 safely (q15-pf-lean x3: ~0.6 s of pack decode off the main thread, tap->first 7.3 vs 7.8 s default); ROLLBACK = put the packfast name back in this list */'music','rt',/* push 3, Dec 3 2026 02:25 (coordinator): music + rt ship DARK: after the lag_vsync incident nothing new goes ON before a real iPhone has run it (&lag_music=1 / &lag_rt=1 per device); flip = remove from this list */'vsync',/* HOTFIX Dec 3 2026 00:35: on the real iPhone XS the tick pacer misreads the display rate from the heavy first frames (tick ~33 ms) and draws 17 / 67 ms frames (walking 19.5 fps); back to push 1's time grid (+ lag_grid) until the pacer measures on idle ticks; &lag_vsync=1 per device */'compile','npcfar','static','shvis','cull','inkfold','feedfps','stadres','warmlist','step',/* progs: ON since Dec 26 2026 (calm-start): one program and one pass for each flat comic effect instead of two, the same pictures (LAG-PROGS-DEC2.md: bit-identical; looked at again, CALM-HANDOFF.md); some 60 programs fewer in the first minute; &lag_progs=0 = as before */'lookkeep','dlarea'/* dl-area Dec 5 2026 (DL-AREA-DEC5.md): DARK until a real iPhone runs &lag_dlarea=1 */,/* ink (Dec 6 2026, owner: "let's apply outlines off"; RC-22-DEC6.md, INK-COST-DEC6.md): the comic ink pass (outline + paper grain + far haze + under-water line tint, and the phones' edge smoother that cleans its output) is OFF by default on every device = the look heat tier >= 2 already drew; &lag_ink=1 restores push 21's look (the tier >= 2 auto-drop still applies); ROLLBACK = remove 'ink' from this list */'ink','nostepup'/* xs-nostepup Dec 6 2026: dark everywhere; ON on the XS class only (LAG_DEFAULT_ON_CLASS_XS) */,'roomslice','fv2','stationpre',/* stationpre Dec 7 2026 (PLAY-SNAGS2-DEC7.md, lib/town/arrivePrep.ts stationPreFor): DARK until the real XS runs &lag_stationpre=1 (every Island Line station trip prepared behind the pill like beachpre) *//* fv3 Dec 7 2026 (FIRSTVISIT3-DEC7.md, lib/graphics/firstVisit3.ts): DARK until the real XS runs &lag_fv3=1 */'fv3',/* fv2 Dec 6 2026 (FIRSTVISIT2-DEC6.md, lib/graphics/firstVisit2.ts): DARK until the real XS runs &lag_fv2=1 (first-visit card frames + the download-phase warm) *//* roomslice Dec 6 2026 (ROOMSLICE-DEC6.md, lib/rooms/roomSlice.ts): DARK until the real XS runs &lag_roomslice=1 (the Arcade room's GPU warm in slices) *//* tabwater REMOVED Dec 6 2026 (FLIPS-DEC6.md: the real iPad showed no fps gain with the still water, 23.4 fps at 1.25, and the water looked flat) *//* tabpx: ON since Dec 6 2026 (FLIPS-DEC6.md) on TABLETS only (iPad / large iPad / Android tablet, coarse pointer; land 1.35 MP, water 0.86 MP): real iPad A16 every activity >= 29 fps at heat tier 0 (swim 12 -> 30, fishing 14 -> 30); phones / desktops unchanged (no config off a tablet); &lag_tabpx=0 restores today's 2.0 / 1.75; ROLLBACK = put the tabpx name back in this list *//* prime-order Dec 8 2026 (PRIME-ORDER-DEC8.md, lib/graphics/primeOrder.ts): DARK until the real XS runs &lag_primeorder=1 */'primeorder',/* stadium-S1 Dec 10 2026: the two-deck stadium (lib/town/stadium2/), DARK until a real phone ran &lag_stadium2=1 */'stadium2',/* CAM-P0 Dec 16 2026: island camera views (lib/town/camViews/). LIVE-1 Dec 18 2026 (owner: "player view behind you live now for everyone"): ON by default, Behind you the default view; &lag_camviews=0 per device = the old camera, no button (the real gate is lib/town/rowSlide.ts camViewsWanted); ROLLBACK = put 'camviews' back in this list AND restore camViewsWanted / camViewsOn *//* SMART-S12 Dec 17 2026: dark slices S1 + S2 (lib/town/camViews/smart.ts reads them itself). REL-8 (owner Dec 18-19: "go ahead and switch on"): boxcull ON by default (&lag_boxcull=0 off; RC-52: draws -13 % Original / -4 % Behind, 0 broken); freeze stays DARK (no gain); ROLLBACK = put 'boxcull' back here */'freeze',/* WELD-1 Dec 18 2026 (WELD-1.md, lib/town/islandPackWeld.ts): each stored pack vertex kept once. REL-8 (owner Dec 18-19: "go ahead and switch on"): ON by default (&lag_weld=0 off; needs the worker decode: &pp_worker=0 = off); ROLLBACK = put 'weld' back here *//* REL-2 Dec 18 2026 (WALK-1.md): the smooth boot plant + ball easing in the camera views, DARK until its slow-motion audit (&lag_gait=1) */'gait',/* LIGHT-2 Dec 20 2026: round 2 of the low-view character light. REL-14 (owner Dec 20: go with the recommendation: on): ON by default (&lag_light2=0 off; the real gate is lib/town/camViews/light2.ts light2Wanted); ROLLBACK = put 'light2' back here AND restore light2Wanted */]/* Dec 4 2026 (push 10 / rc-lag11, coordinator): swimhole ON after the real iPhone 13 ran it on live push 8 (on-beat swim 52-58 -> 63-64 %, dive 52-59 -> 64-65 %, no harm; _recovery-nov20/PHONE-FINDINGS-QUEUE.md entries 02:05, 03:25, 03:55); &lag_swimhole=0 per device restores the old path; ROLLBACK: put 'swimhole' back in this list *//* Dec 4 2026 (push 10 / rc-lag11, coordinator): townslice ON after the real iPhone 13 ran it on live push 8 (worst gap 936 -> 336 ms alone, 289 ms with the four; taps on the loading card worked; _recovery-nov20/PHONE-FINDINGS-QUEUE.md entries 02:05, 03:25, 03:55); &lag_townslice=0 per device restores the old path; ROLLBACK: put 'townslice' back in this list *//* Dec 4 2026 (push 10 / rc-lag11, coordinator): eagerpace ON after the real iPhone 13 ran it on live push 8 (with eagergap, texpar, townslice: frozen first 30 s 1.87 -> 0.76 s; alone 1.87 -> 1.18 s; _recovery-nov20/PHONE-FINDINGS-QUEUE.md entries 02:05, 03:25, 03:55); &lag_eagerpace=0 per device restores the old path; ROLLBACK: put 'eagerpace' back in this list *//* Dec 4 2026 (push 10 / rc-lag11, coordinator): texpar ON after the real iPhone 13 ran it on live push 8 (with eagergap, eagerpace, townslice: Play -> controllable 5.63 -> 4.80 s, frozen first 30 s 1.87 -> 0.76 s; alone tex:ready 1233 -> 945 ms; _recovery-nov20/PHONE-FINDINGS-QUEUE.md entries 02:05, 03:25, 03:55); &lag_texpar=0 per device restores the old path; ROLLBACK: put 'texpar' back in this list *//* Dec 4 2026 (push 10 / rc-lag11, coordinator): eagergap ON after the real iPhone 13 ran it on live push 8 (with texpar, eagerpace, townslice: Play -> controllable 5.63 -> 4.80 s, frozen first 30 s 1.87 -> 0.76 s, worst gap 936 -> 289 ms; alone 5.63 -> 4.60 s; _recovery-nov20/PHONE-FINDINGS-QUEUE.md entries 02:05, 03:25, 03:55); &lag_eagergap=0 per device restores the old path; ROLLBACK: put 'eagergap' back in this list *//* Dec 4 2026 (push 10 / rc-lag11, coordinator): nightwarm ON after the real iPhone 13 ran it on live push 8 (first night switch frozen 4.2 s -> 0-0.12 s, worst 2031/3120 -> 89/119 ms, 36-37 programs linked -> 1; _recovery-nov20/PHONE-FINDINGS-QUEUE.md entries 02:05, 03:25, 03:55); &lag_nightwarm=0 per device restores the old path; ROLLBACK: put 'nightwarm' back in this list *//* Dec 3 2026 (push 8 / rc-lag9, coordinator): shore ON after the real iPhone 13 ran it on live: shore gap 361-380 ms -> 0 warm, frozen in the first 30 s 2.33 -> 1.66 s, checksum equal, 8/8 loads survived; &lag_shore=0 per device; ROLLBACK: put 'shore' back in this list */;/* Dec 3 2026 (push 6): noblock + loadwarm ON for everyone after the real iPhone 13 Pro Max cold runs (first visit frozen 14.7 s -> 4.5 s, time to play 17.5 -> 13.9 s, warm visit no regression, no deaths); &lag_noblock=0 / &lag_loadwarm=0 per device; ROLLBACK: put 'noblock','loadwarm' back in this list *//* loadwarm (Dec 3 2026, LOADWARM-DEC3.md): dark until real iPhones run &lag_loadwarm=1 *//* noblock: dark until the real iPhones show it (&lag_noblock=1; NOBLOCK-DEC2.md) *//* rc-lag2 FINAL Dec 2 2026: progs dark (WebKit ABBA x3: memory within spread but frames > 52 ms higher in all 3 pairs, 38/27/15 vs 23/6/9) and lookkeep dark (the Look-preview memory check could not open the preview: rule = default OFF); &lag_progs=1 / &lag_lookkeep=1 per device *//* first-step stage 2: step ships dark (&lag_step=1 per device) *//* rc-lag1 Dec 2: warm ships dark (no gain shown on the Mac, more flight hitches, +357 MB in one WebKit run): &lag_warm=1 per device; detail-budget: inkfold dark; lag-js: npc ON, npcfar/static/shvis/cull dark */
function search():string{try{if(typeof window==='undefined'||!window.location)return '';const s=window.location.search;return typeof s==='string'?s:'';}catch{return '';}}
/** rc-lag2 (Dec 2 2026, coordinator, from the real iPhone XS: the warm halves first-tour freezes): default ON except on 2024+ class
 *  iPhones (graphics/pxClass.ts PX_CLASS_SIZES: no gain on the 17 Pro Max, no proof yet that the fixed warm is harmless there), where
 *  these stay default OFF. Per device &lag_warm=1 / =0 still forces. ROLLBACK for everyone: put 'warm' back in LAG_DEFAULT_OFF. */
export const LAG_DEFAULT_OFF_CLASS_IPHONE:readonly LagSwitch[]=['warm','rt'];/* lag4: rt off on 2024+ class iPhones (17 Pro Max: +31.5 MB for its 3.0 / 2.5 sets, no switch freeze measured there) */
const classIphone=():boolean=>{try{return typeof strongIphonePage==='function'&&strongIphonePage();}catch{return false;}};
/** Dark switches with levels (night-fixes Dec 6 2026): any of these values turns them on (the module reads its own level). */
export const LAG_LEVELS:Partial<Record<LagSwitch,readonly string[]>>={stadpre:['1','2'],beachpre:['1','2'],welcomeprep:['1','2','3','4','5','6','7']/* phone-prep (Dec 10): =5 = =4 + the merged light preview (lib/graphics/beanMerged.ts); rc-28b: =1 warm with the off-screen draw, =2 without; welcome2 (Dec 8): =3 paced warm AFTER frame 0 + the welcome opens on wl:ready (cap 12 s) */ /* roomslice Dec 6: =1 beach stations only, =2 + the beach pitches / Cay (the Dec 5 set) */};
/** roomtex (Dec 6 2026, ROOMTEX-DEC6.md): dark switches ON by default on the older @3 iPhone class only (graphics/pxClass.ts xsClassPage: the
 *  swimres / fishres class), at this level; every other device unchanged; `&lag_<name>=0` (or `&lag=0`) restores off there; a URL value wins.
 *  ROLLBACK = delete the entry. */
export const LAG_DEFAULT_ON_CLASS_XS:Partial<Record<LagSwitch,string>>={/* real XS shift 4 + 5 (6 runs): West Beach arrival visible worst 586-602 -> 50-95 ms behind a 1.3-2.4 s pill; =1 = the beach stations only (futsal untouched); a real iPad is already smooth there */beachpre:'1',/* real XS shift 4 + 5 (6 runs): stadium arrival visible worst 1.6-1.9 s -> 60-605 ms (the freeze moves behind the pill; the pill was 4.0-6.1 s before the roomtex throughput fix); a real iPad is already smooth there */stadpre:'2',/* xs-nostepup (Dec 6 2026, owner-approved; SHARPER-DEC6.md): real XS at the 2.5 step-up ran 24 fps standing and the governor stepped down within 2.5 min; at 2.0 / 1.75 cool for 10 min: no step-up on this class (quality.ts noStepUpOn) */nostepup:'1',/* fv3-pre2 (Dec 8 2026, REAL-XS-DEC2.md shift 12): level 'pre2' = lag_fv3 with ONLY its pre2 part (= &lag_fv3=1&fv3_off=dep,early,room; lib/graphics/firstVisit3.ts fv3On); real XS: essential blocks after f0 3/3 -> 0/3 runs, playable frame ~1000-1100 -> 239 / 729 ms, no load cost; &lag_fv3=1 = every part as before */fv3:'pre2',/* welcome-on (Dec 10 2026, owner "yes switch the welcome fix on for xs"; REAL-XS-DEC2.md DEC 10 SHIFT 17 + 18, real XS push 40): level '6' on the XS class only (every other class + desktop keep today's welcome: welcomeprep stays in LAG_DEFAULT_OFF): first-ever open frame ~3.0 s -> 0.06-0.11 s, the character in the card from its first frame, room:ready held until after the close (rf6:); accepted: no cast shadow under the welcome character (light preview); fv3 stays 'pre2' (shift 19: its room part hurts returning players away from the Arcade); &lag_welcomeprep=0 = today's welcome, =5 / =6 for A/B */welcomeprep:'6'};
const classXs=():boolean=>{try{return typeof xsClassPage==='function'&&xsClassPage();}catch{return false;}};
/** The switch's level: the URL's `lag_<name>` value, else its XS-class default (LAG_DEFAULT_ON_CLASS_XS) on that class, else null. */
export function lagLevel(name:LagSwitch,q?:string):string|null{let s=q;if(s===undefined)s=search();try{const p=new URLSearchParams(s);const v=p.get('lag_'+name);if(v!==null)return v;}catch{return null;}
 const d=LAG_DEFAULT_ON_CLASS_XS[name];return d!==undefined&&classXs()?d:null;}
function read(name:LagSwitch,q:string):boolean{const off=LAG_DEFAULT_OFF.includes(name)||LAG_DEFAULT_OFF_CLASS_IPHONE.includes(name)&&classIphone();try{const p=new URLSearchParams(q);if(p.get('lag')==='0')return false;const v=p.get('lag_'+name);if(off&&v===null&&LAG_DEFAULT_ON_CLASS_XS[name]!==undefined&&classXs())return true;return off?v==='1'||v!==null&&!!LAG_LEVELS[name]?.includes(v):v!=='0';}catch{return !off;}}
const first=new Map<LagSwitch,boolean>();
/** True when the `name` lag fix is on (default on, except LAG_DEFAULT_OFF). `q`: test a given query string instead of the page's. */
export function lagOn(name:LagSwitch,q?:string):boolean{
 if(q!==undefined)return read(name,q);
 const c=first.get(name);if(c!==undefined)return c;
 const v=read(name,search());if(typeof window!=='undefined')first.set(name,v);return v;
}
