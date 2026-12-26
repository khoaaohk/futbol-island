/**
 * Learning analytics (Oct 9 2026, supabase/migrations/20261009_analytics_counts.sql): the ONLY ids the beat's counter channel
 * (`k:{id:n}`) may carry, and the only start flags (`f`). Pure and dependency-light: the tracker (every page), core.ts (server
 * validation) and the dashboard import it. Lesson ids come from the real content via scripts/gen-learning-ids.cjs.
 *
 * Privacy (a kids' game): every id is a fixed bucket and every value a total. No typed text, no answer text (the browser sends
 * an option INDEX; the dashboard looks the words up on the server), no order of events, no ids of players or devices.
 *
 * Id families
 *   lo: le: ls: lf: la:<lesson>   lesson opened / watched to the end / quiz started / quiz finished / every answer right first time
 *   q:<lesson>:<question>          the first attempt at a question in a quiz run
 *   o:<lesson>:<question>:<option> which option that first attempt chose (first-try correct = the correct option's count)
 *   ob:seen:<step> ob:skip:<step>  welcome walkthrough: steps shown, and the step Skip was pressed on
 *   ob:explore ob:lesson           Explore pressed at the end; a lesson opened later in the same tab session
 *   pf:<format>                    a Paths lesson launched, by format
 *   gr:<format> gr:finale          a graduation earned (or the Matchday Ferry final finished) in this session
 *   rv:q rv:ok rv:done             warm-up review questions answered (first try), right first time, warm-ups finished
 *   st: sg: sp:                    the title screen (at `/`), its For grown-ups and Privacy sheets (startIds.ts, Oct 9 2026)
 *   tu:open tu:finish              the Island Tutorial (Paths card): opened, watched to the end (Oct 16 2026)
 *   fi:<event>                     fishing (FISHING_COUNT_EVENTS, lib/analytics/fishingEvents.ts): legends, clues, requests, the
 *                                  lure put on by id, fights started (spin reel), landed / escaped / missed, slips
 *                                  per fight (bucketed), runs stopped vs spun through, average spin rate (bucketed), Fishbook opens
 *   en:<event>                     sponsor engagement (ENGAGE_FIXED_IDS below, Oct 20 2026): arcade games, design styles,
 *                                  cards found, films, pop-up books opened / finished / bought, reading-time buckets, the
 *                                  stadium's sponsor reach (ENGAGE_STADIUM_EVENTS)
 *   ip:<event>                     the development plan (IDP_COUNT_EVENTS; lib/coaches/idp/analytics.ts): totals only, never
 *                                  which goal, mission, sticker or feeling (docs/idp/DESIGN.md §7)
 *   mp:<event>                     Play with friends (PARTY_COUNT_EVENTS, lib/analytics/partyEvents.ts; Oct 22 2026): the funnel,
 *                                  join failures by reason, party controls, party size / length / first-friend bands (host only,
 *                                  one per party), minutes in a party and the per-session minute thresholds. Phase C
 *                                  (PARTY_RETENTION_EVENTS, lib/analytics/partyRetentionEvents.ts) adds guest_new, rtt_* bands,
 *                                  reconnect and min_away: sent ONLY when NEXT_PUBLIC_ANALYTICS_PARTY_RETENTION=1 (legal sign-off)
 *   em:<event>  em:e<n>            emotes (EMOTE_COUNT_EVENTS + EMOTE_WIRE_IDS, lib/analytics/emoteEvents.ts; Oct 22 2026): plays by
 *                                  local emote number, context, target (townsperson / party / solo / refused), button → wheel → pick,
 *                                  per-session thresholds; Phase B adds variants by table index (em:dance_<n> …), streaks, the
 *                                  emote camera and friends' emotes seen, plus mp: learning-in-a-party, first-party and ping ids;
 *                                  moving emotes (Oct 22 2026): em:e50..e54, em:ctx_walk, em:move_<n>.
 *                                  docs/analytics-multiplayer-plan.md is the spec for both families.
 *   mk:<event>                     the marketing page at `/` (MARKETING_COUNT_IDS, lib/analytics/marketingIds.ts; Nov 3 2026):
 *                                  views, time bands, scroll depth, sections seen, taps, sources, devices, Web Vitals
 *   lm:<format>_<event>            live matches (LIVE_MATCH_COUNT_IDS below, lib/analytics/liveMatchEvents.ts; Nov 5 2026): per
 *                                  format (7v7 / futsal / 9v9 / 11v11 / beach) pitch-bar visits, Start (join) with a coarse role,
 *                                  leaves with whole minutes + leftover seconds, a length band, an other-humans band and how it
 *                                  ended; lm:reach_<n> = tab sessions with n+ matches; Nov 6 2026: goals for / against, goal
 *                                  replays shown / skipped, AI and human slots at the join (totals only). Never a name, slot,
 *                                  side, a match's score or time
 *   gs:<event>                     gashapon capsule machines (GASHAPON_COUNT_IDS below, lib/analytics/gashaponEvents.ts; Nov 8 2026):
 *                                  spins (per machine, per toy, rarity word, new vs repeat, coins spent and refunded as sums),
 *                                  toy viewer opens (from the result card / the shelf, per toy), squeezes / pokes / head taps
 *                                  (≤ 3 of each per open, per toy), Toy Shelf opens with a found-count band. Totals only
 *   se:<landing>:<engine>          search arrivals (searchIds.ts; Nov 10 2026): a session whose first page came from a search engine
 *                                  or AI assistant, per landing page and engine NAME. Never search words, a URL or an id.
 *   ws:<event>                     the smart Welcome back suggestion (WELCOME_COUNT_IDS below, Nov 14 2026): shown / tapped /
 *                                  acted per kind, notes per holdout arm and returns within 7 days per arm
 *   sf:<step>_<section>            site pages to Play (SITE_FUNNEL_COUNT_IDS, lib/analytics/siteFunnelIds.ts; Nov 20 2026): per public
 *                                  section, the Coach app and Scan Trainer: page views, Play taps (once per view), tabs that then
 *                                  reached /play (and how many of those began from search) and tabs that really played. Never a page
 *                                  or anything about the visitor.
 *   gp:<step>_<game>               game pages to Play (GAME_PLAY_COUNT_IDS, lib/analytics/gamePlayIds.ts; Nov 22 2026): per arcade
 *                                  game, its page's views, Play taps on its page (once per view) and Play taps on its /games card.
 *                                  Never a URL or anything about the visitor.
 *   fs:<row>:<metric>              the lag field (lib/perf/frameStatIds.ts; Dec 2 2026): frame-time totals per coarse device / screen /
 *                                  place / state / graphics / build / browser row. Never an id, a user agent or an exact size.
 *   sc:open  sc:<place>_<event>     the sand castle game (SAND_COUNT_IDS, lib/analytics/sandEvents.ts; Dec 22 2026): per beach (one of
 *                                  eight) times opened, foreground time building, a length band, waves sent, things built.
 *                                  Totals only, never what was built
 *   mm:<event>                     the investor page /marketing (MARKETING_VISIT_COUNT_IDS, lib/analytics/marketingVisit.ts;
 *                                  Nov 5 2026): views, stay seconds and stay band from the browser; where (mm:g_<geo>) and
 *                                  when (mm:h_<weekday>_<hour>) are added by the ingest only (marketingVisitGeo.ts)
 */
import {LESSON_TABLE} from './learningIds.generated';
import {WELCOME_KINDS} from '../welcome/kinds';
import {START_COUNT_IDS} from './startIds';
import {DEVICE_FAMILY_ROWS} from './deviceFamily';
import {MARKETING_COUNT_IDS} from './marketingIds';
import {MARKETING_VISIT_COUNT_IDS} from './marketingVisit';
import {SITE_FUNNEL_COUNT_IDS} from './siteFunnelIds';
import {GAME_PLAY_COUNT_IDS} from './gamePlayIds';
import {isSearchId} from './searchIds';
import {GASHAPON_TOYS} from '../gashapon/toys';
import {isFrameStatId} from '../perf/frameStatIds';

export const LEARN_FORMATS=['7v7','9v9','11v11','futsal'] as const;
export type LearnFormat=typeof LEARN_FORMATS[number];
export const LESSON_STAGES=[['lo','Opened'],['le','Watched to the end'],['ls','Quiz started'],['lf','Quiz finished'],['la','All right first try']] as const;
export type LessonStage=typeof LESSON_STAGES[number][0];
/** IslandOnboarding.tsx step ids, in order (tests check they match the component). */
export const ONBOARDING_STEPS=[['welcome','Welcome & pick a player'],['paths','Follow your Path'],['balls','Find hidden balls'],['earn','Earn coins'],['learn','Spend and learn']] as const;
/** lib/town/useLessonVoice.ts COACH_VOICES, in order (tests check they match); the index is what a start's `f.v` carries. */
export const COACH_VOICE_IDS=[['kokoro_af_bella','Coach Bella'],['kokoro_af_heart','Coach Heart'],['kokoro_am_michael','Coach Michael'],['kokoro_af_sarah','Coach Sarah']] as const;

/** Development-plan events (Oct 9 2026, docs/idp/DESIGN.md §7). Fixed names; a total per day, nothing per child. */
export const IDP_COUNT_EVENTS=[['open','Plan story opened'],['set','Plan made'],['goal','Next goal chosen'],['mission','Mission done'],
 ['checkin','Check-in'],['proud','Proud moment added'],['met','Goal celebrated'],['review','6-week review done'],['link','Island link opened from the plan'],
 ['grown','Grown-up view opened'],['fridge','Fridge card printed'],['coachqr','Coach goal QR made'],['coachadd','Coach goal added by a player'],
 ['week','Shared week plan opened'],['cheer','Cheer left for the player'],['helped','“This helped” tapped'],['note','Player note written']] as const;
/**
 * Kit Shop events (Oct 15 2026, lib/analytics/shopEvents.ts): studio opens, designs saved to a slot, purchases and coins
 * spent, My kit opened. `spend` carries the price as its count (n), so the total may take a few beats to arrive in full
 * (count() chunks large n across beats; see tracker.ts count/takeCounts) — the day's total still adds up correctly.
 */
export const SHOP_COUNT_EVENTS=[
 ['open_jersey','Jersey studio opened'],['open_boots','Boot studio opened'],['open_ball','Ball studio opened'],
 ['save_jersey','Jersey design saved'],['save_boots','Boot design saved'],['save_ball','Ball design saved'],
 ['buy_jersey','Jersey bought'],['buy_boots','Boots bought'],['buy_ball','Ball bought'],
 ['spend','Coins spent (Kit Shop)'],['mykit','“My kit” opened'],
 // Nov 15 2026: a Drip FC piece recoloured (a swatch, Best contrast or Club colours tapped; lib/shop/dripKit.ts). Totals only.
 ['club_color','Drip FC colours changed'],
] as const;
/** The sandbar between Coral Cay and Summit Isle (lib/town/summitIsle.ts SANDBAR_NAME). */
export const SANDBAR_COUNT_EVENTS=[['cross','Sandbar crossed']] as const;
/** Fruit kinds a tree can bear (lib/town/summitForage.ts FRUIT_KINDS), for the fruit-shaken ids below. */
export const FORAGE_FRUIT_KINDS=['mango','orange','coconut','banana','papaya','lime','guava','avocado'] as const;
/**
 * Summit Isle events (Oct 15 2026, lib/analytics/summitEvents.ts): how players arrive, Summit Kick rounds played (its best
 * score is read straight from the arcade leaderboard instead: lib/arcade/kickAdminMetrics.ts), zipline rides, fruit
 * shaken by kind and method, catches at the four summit fishing spots, the summit kiosk, Summit Isle's hidden balls, the
 * painting easel, the Ball Cannon and the bug jobs (Bug squad / Firefly floodlights, Oct 20 2026).
 */
export const SUMMIT_COUNT_EVENTS=[
 ['arrive_walk','Arrived via the Sandbar (on foot or a ride)'],['arrive_fly','Arrived by jetpack or parachute'],
 ['kick_play','Summit Kick round played'],
 ['zipline_ride','Zipline ride to Coral Cay'],
 ['fish_cove','Fish caught at Boulder Cove'],['fish_palm','Fish caught at Palm Point'],['fish_look','Fish caught at Lookout Rocks'],['fish_ledge','Fish caught at Drop-off Ledge'],
 ['kiosk_buy','Summit kiosk purchase'],['kiosk_coin','Coins spent (summit kiosk)'],
 ['ball_find','Hidden ball found on Summit Isle'],
 ['easel_open','Painting easel: sat down to paint'],['easel_save','Painting easel: painting saved'],
 ['cannon_sit','Ball cannon: sat in the seat'],['cannon_hit','Ball cannon: clay disc knocked out'],
 // The Bug squad job (Oct 20 2026, lib/town/jobs/bugScout.ts): catches and finished shifts, day and night sets.
 ['bug_catch','Bug squad: bug caught (Day / Sunset set)'],['bug_squad','Bug squad: shift finished, squad released'],
 // One job since Oct 20 2026: the fireflies are the Bug squad's Night set (the ids kept, so older counts still add up).
 ['firefly_catch','Bug squad: firefly caught (Night set)'],['firefly_shift','Bug squad: Night set finished, fireflies released'],
 // Bug extras (Oct 20 2026): the Bug book opened / completed, and a wild meadow bug fluttering away from the player.
 ['bugbook_open','Bug book opened'],['bugbook_complete','Bug book completed (all 20 bugs)'],['bug_swing','Bug squad net swung'],['bug_miss','Bug squad swing missed'],['bug_story','Bug story card shown (Real football fact)'],['bug_hint','Bug squad nearest-bug hint used'],['wild_flutter','Wild meadow bug fluttered away'],
] as const;
/** `su:fruit_<kind>:hand` / `:ball` — the two ways a fruit tree is shaken (lib/graphics/fruitTrees.ts drop()). */
export const FRUIT_SHAKE_IDS:readonly string[]=FORAGE_FRUIT_KINDS.flatMap(k=>[`fruit_${k}:hand`,`fruit_${k}:ball`]);
/** Beach finds picked up, by island (lib/town/beachcombing.ts recordFind). */
export const BEACH_COUNT_EVENTS=[['main','Beach finds picked up (Futbol Island)'],['cay','Beach finds picked up (Coral Cay)'],['summit','Beach finds picked up (Summit Isle)']] as const;
/**
 * The Island Tutorial (Oct 16 2026, components/IslandTutorial.tsx, the narrated scenes in the Paths card): opened, and watched to
 * the last scene. Totals only, like the welcome walkthrough's ob: ids; never which scene was skipped to or how long it played.
 */
export const TUTORIAL_COUNT_EVENTS=[['open','Island Tutorial opened'],['finish','Island Tutorial watched to the end']] as const;
/**
 * Game stability (Nov 30 2026, the iPhone "kicked back to the title" report; lib/playSession.ts, components/Town.tsx): how often a
 * playing tab lost its page or its WebGL context, per device class (lib/analytics/stabilityEvents.ts). Totals only: no identifiers,
 * no position, no timing. `reload` = the page died mid-game and came straight back in; `update` = our new-release reload came back
 * in; `back` = an edge swipe back from a room came back in; `ctxlost` = the island's WebGL context was lost; `ctxback` = it came
 * back by itself; `ctxcard` = it did not, and the "Back to the island" card was shown.
 */
export {DEVICE_FAMILY_ROWS};
export const STABILITY_DEVICES=['iphone','ipad','phone','tablet','desktop'] as const;
export const STABILITY_EVENTS=[['reload','Page reloaded mid-game (back in)'],['update','Update reload mid-game (back in)'],['back','Swiped back to the game'],
 ['ctxlost','3D view lost (WebGL context)'],['ctxback','3D view came back by itself'],['ctxcard','3D view lost: "Back to the island" card shown'],
 // Nov 30 2026 (iPhone Safari crash safeguards, lib/playSession.ts / quality.ts): the state a phone session settled in, and deaths.
 ['q_3x','Phone stepped up to the screen ratio and held 30 s'],['q_2x','Phone stayed at the 2.0 start cap'],['q_pin2','Phone pinned to 2.0 (died while stepping up)'],
 ['q_low','Phone started at 1.5 (a load died before)'],['q_min','Phone started at the lowest step (two loads died)'],
 ['die_load','Previous game load died before it was stable'],['die_step','Previous page died while stepping up to 3.0'],
 ['lite_link','"Try the lighter look" link shown'],['lite_tap','"Try the lighter look" link used'],
 // Dec 1 2026 (release-2, lib/town/prebuiltIsland.ts): the pre-built island, now the default: streamed and ready, fell back to the
 // device build (any reason but a slow network), or a slow first visit chose the device build on purpose. Counts only.
 ['pb_ok','Pre-built island loaded'],['pb_fallback','Pre-built island failed: built on the device'],['pb_choose_device','Slow network: island built on the device']] as const;
export const STABILITY_COUNT_ROWS:readonly (readonly [string,string])[]=STABILITY_EVENTS.flatMap(([e,l])=>STABILITY_DEVICES.map(d=>[`${e}_${d}`,`${l}, ${d}`] as const));

/** The four lures (lib/town/fishing/lures.ts LureId; tests/admin-analytics-fishing.cjs checks they agree). Repeated here so the
 *  every-page tracker bundle never imports the fishing content. */
export const FISHING_LURE_IDS=['panenka','knuckleball','rabona','nutmeg'] as const;
/**
 * Fishing (Oct 15 2026, lib/analytics/fishingEvents.ts, docs/fishing.md "Analytics"): totals only, never which fish, spot or
 * size. The lure put on by id (so the four football-technique lures can be compared) and `lure_none` when it is taken off;
 * fights started with the spin reel; each hooked fight's end (landed / escaped) and bites missed before a hook;
 * per spin fight: slips bucketed 0 / 1 / 2 / 3+, runs the player stopped spinning for vs spun through, the average spin rate
 * bucketed slow (< 0.45) / mid / full (≥ 0.8); the Fishbook opened from the HUD's button; requests done, legend clues and releases.
 * Removed 15 Oct 2026 with the features (user: "too complicated"): fi:record, fi:derby_start, fi:derby_done, fi:photo, fi:lure.
 * Nov 6 2026 (the funnel, docs/analytics-roadmap.md): Fish tapped (start), casts, real bites, misses split too early / too late
 * (fi:miss stays registered for the days before the split and is no longer sent), landings by rarity word (never the species or
 * spot), a new Fishbook species, a catch that found the basket full, the first-time tutorial finished vs skipped, and fish sold
 * (the count of fish in a sale, fishingEvents.ts fishSold).
 */
export const FISHING_RARITIES=['common','uncommon','rare','legendary'] as const;
export const FISHING_COUNT_EVENTS=[
 ...FISHING_LURE_IDS.map(id=>[`lure_${id}`,`Lure put on: ${id[0].toUpperCase()+id.slice(1)}`] as const),['lure_none','Lure taken off'],
 ['hook_spin','Fight started (spin reel)'],
 ['start','Fish tapped (a fishing session started)'],['cast','Casts'],['bite','Real bites (the float plunged)'],
 ['land','Fish landed'],['escape','Hooked fish got away (idle)'],['miss','Bite missed (before Nov 6 2026, early or late)'],
 ['miss_early','Bite missed: too early (tapped on a nibble)'],['miss_late','Bite missed: too late (float went back up)'],
 ...FISHING_RARITIES.map(r=>[`land_${r}`,`Landed: ${r} catch`] as const),
 ['new_species','New Fishbook species'],['basket_full','Landed with the basket full'],
 ['tutorial_done','Fishing tutorial finished (first catch)'],['tutorial_skip','Fishing tutorial skipped'],
 ['sold','Fish sold (count of fish)'],
 ['slips_0','Spin fights with no slip'],['slips_1','Spin fights with 1 slip'],['slips_2','Spin fights with 2 slips'],['slips_3plus','Spin fights with 3+ slips'],
 ['run_stopped','Runs: stopped spinning in time'],['run_spun','Runs: spun through (slipped)'],
 ['spin_slow','Spin fights at a slow average rate'],['spin_mid','Spin fights at a medium average rate'],['spin_full','Spin fights at a full average rate'],
 ['book','Fishbook opened while fishing'],
 ['request','Islander fishing request finished'],['clue','Legend clue found'],['legend','Island Legend caught and released'],
 // Nov 14 2026 (reach, lib/town/fishing/fishingReach.ts): the Go fishing entries, the guaranteed first catch, a start at a spot
 // showing the discovery ripples, the first-time run hint, a run let go in time (feedback shown), and Sell from a full basket.
 ['go_welcome','Go fishing tapped (Welcome back note)'],['go_map','Go fishing tapped (island map)'],['first_catch','First catch on a device (guaranteed common)'],
 ['ripple_start','Fish tapped at a spot showing the discovery ripples'],['run_hint','First-time run hint shown'],['full_sell','Sell tapped on a full-basket catch'],

 // Nov 14 2026 (come back tomorrow, lib/town/fishing/comeback.ts): the fish of the day caught (once per player and day), a Fishbook
 // set completed, a new personal best size, and the weekly visitor caught at its spot (once per player and week).
 ['fotd_catch','Fish of the day caught (first one that day)'],['set_done','Fishbook set completed'],['new_record','New personal best size'],['visitor_week','Weekly visitor caught at its spot'],
] as const;


/**
 * Water (Oct 15 2026, lib/analytics/waterEvents.ts, docs/swimming-research.md "P0 implemented"): the first wade and the first
 * swim on a device, swims started, splash-downs by where they came from, the three water actions, time in a swim bucketed,
 * the 20 fps treading-water cap engaging, and the once-per-device swim lesson. Totals only: never a position or a route.
 */
export const WATER_COUNT_EVENTS=[
 ['first_wade','First time wading (per device)'],['first_swim','First time swimming (per device)'],
 ['swim_start','Swims started'],
 ['splash_fall','Splash-down: a fall or cut parachute'],['splash_roof','Splash-down: a rooftop jump'],['splash_launch','Splash-down: a ride launch'],['splash_dropin','Splash-down: jetpack “Drop in”'],
 ['shore','“Back to shore” used'],['fast','“Swim fast” used'],['float','“Float” used (retired Oct 19 2026)'],['dive','“Dive” used'],
 ['time_10s','Swims under 10 s'],['time_30s','Swims 10–30 s'],['time_60s','Swims 30–60 s'],['time_120s','Swims 1–2 min'],['time_long','Swims over 2 min'],
 ['idle_cap','Treading water: 20 fps idle cap engaged'],['lesson','Swim lesson shown'],
 ['sharks_circle','Sharks circled a swimmer'],['sharks_escape','Sharks peeled off (shore reached or lost interest)'],
 ['ride_manta','Rides on a manta ray'],['ride_whale','Rides on the whale shark'],['ride_lap','Rides finished (one lap)'],['ride_off','Rides let go early'],
 ['dive_start','Reef explores started (a reef zone; was "Dives")'],['dive_surface','Dives ended (surfaced)'],['dive_find','Dive finds used (first time each)'],['dive_breath_out','Dives where the breath ran out (floated up)'],['dive_lesson','Dive breath lesson shown'],
 ['dive_deep','Dives that reached the deep level (retired Oct 20 2026: the reef is shallow; kept for old data)'],['dive_crest','Dives that reached the reef crest (Oct 20 2026)'],['dive_fly','Jetpack take-offs from inside a dive zone'],['dive_wreck_visit','Dives at a wreck zone'],['dive_wreck_find','Wreck cargo finds used (first time each)'],['dive_ball_find','Hidden explore balls found (first time each, Oct 21 2026)'],['dive_dart','Explore dives with a dart (retired: the Dart was removed Oct 21/22 2026; kept for old data)'],['dive_pick','Explore dives with a reef pickup collected'],['dive_restore','Explore zones restored (once ever per zone)'],['dive_goal','Underwater goals at the sunken pitch'],['dive_whale','Whale shadows that passed over a reef (Oct 21 2026)'],['dive_emote','Dives with a wave or high five to the zone friend (Oct 21 2026)'],['dive_sparkle','Daily sparkle spots found (Oct 21 2026)'],['dive_enter_edge','Reef explores entered by swimming in under the water across the zone edge (Oct 21 2026)'],['dive_exit_edge','Reef explores left by swimming out across the zone edge (Oct 21 2026)'],
 ['ride_open_whale','Rides on an open-sea whale shark (Oct 20 2026)'],['ray_spot','Rays spotted while swimming (Oct 20 2026)'],
] as const;


/**
 * Sponsor engagement (Oct 20 2026, lib/analytics/sponsorEvents.ts, docs/admin-sponsor-insights.md): the `en:` family behind the
 * /admin Overview's "games played, shirts and boots designed, cards found, videos and stories, books bought, reading time".
 * Totals per fixed bucket only, like every id above: an arcade game BY NAME, a saved design's PATTERN (or a boot's model) but
 * never its colours, name, number or drawing; how a card was found and its tier; a card by its binder NUMBER (public footballers,
 * a fixed list); a pop-up book by its fixed key; a reading visit's foreground length in four buckets. Nothing per child.
 * The lists below are repeated (not imported) so the every-page tracker bundle never loads the shop, the books or the card
 * data; tests/admin-sponsor.cjs checks they match the real ones.
 */
/** Nov 18 2026: Clear the Box and Street Dash retired (no cabinet), so their en:game_ counters are gone with them. */
export const ENGAGE_ARCADE_GAMES=['live','runner','tennis','pinball','puzzle','snake','airhockey','lineup','trophydrop','rollball','ballblaster','keepyuppy','popup','flickit','footgolf'] as const;
export const ENGAGE_JERSEY_PATTERNS=['solid','stripes','hoops','pinstripes','sash','halves','quarters','chevron','checkers','fade','waves'] as const;
export const ENGAGE_BOOT_PATTERNS=['solid','fade','speckle','stripes','camo','zigzag'] as const;
export const ENGAGE_BOOT_MODELS=['speed','retro','classic','feather','fins','track','longflap','cage','offset','wrap','pro','knit','sock','laceless','indoor'] as const;
/** How a card joined the binder: the card-offer kinds (lib/town/cardRewards.ts REWARD_KINDS), a card pack, the starter kit. */
export const ENGAGE_CARD_SOURCES=['ball','npc','quiz','explore','journey','story','path','pack','starter'] as const;
export const ENGAGE_CARD_TIERS=['icon','elite','regular'] as const;
/** lib/books/catalog.ts PLAYER_BOOKS keys, in order. */
export const ENGAGE_BOOKS=['island','messi','falcao','marta','maldini','zidane','ronaldinho','pele','cruyff','modric','cristiano','iniesta','vardy','salah','kane','putellas','bronze','kerr','buffon','eriksen','debruyne','ibrahimovic','lukaku','rashford','ronaldo','garrincha','davies','eusebio','weah','drogba','mane','saka','hegerberg','cafu','nadim','kante','oshoala','caicedo','vinicius','son','earps','griezmann','vandijk','hamm','sawa','cech','mahrez','sinclair','morgan','renard','howard','wright','baggio','formiga','milla','dzeko','bale'] as const;
/** A reading visit's foreground time (the pop-up book open, tab visible): under 1 min, 1–3, 3–10, 10+ minutes. */
export const ENGAGE_READ_BUCKETS=[['read_1m','Under 1 minute'],['read_3m','1–3 minutes'],['read_10m','3–10 minutes'],['read_long','10+ minutes']] as const;
/**
 * The stadium's sponsor reach (Nov 12 2026, lib/stadium/sponsors; docs/admin-sponsor-insights.md): anonymous totals, each at most
 * once per session. A visit to the stadium, the pitchside boards drawn on screen while near, a sponsor card shown on the big screen
 * while near. Never which sponsor, how long, or anything about the player.
 */
export const ENGAGE_STADIUM_EVENTS=[['stadium_visit','Stadium visits'],['stadium_boards_seen','Pitchside boards seen'],['stadium_screen_card','Big-screen sponsor cards seen']] as const;
export const ENGAGE_FIXED_IDS:readonly string[]=[
 ...ENGAGE_ARCADE_GAMES.map(g=>'en:game_'+g),
 ...ENGAGE_JERSEY_PATTERNS.map(p=>'en:jerseyp_'+p),...ENGAGE_BOOT_PATTERNS.map(p=>'en:bootp_'+p),...ENGAGE_BOOT_MODELS.map(m=>'en:bootm_'+m),
 ...ENGAGE_CARD_SOURCES.map(k=>'en:card_'+k),...ENGAGE_CARD_TIERS.map(t=>'en:cardtier_'+t),
 'en:film_open','en:film_end',
 ...ENGAGE_BOOKS.flatMap(b=>['en:bookopen_'+b,'en:bookend_'+b,'en:bookbuy_'+b]),
 ...ENGAGE_READ_BUCKETS.map(([b])=>'en:'+b),
 ...ENGAGE_STADIUM_EVENTS.map(([e])=>'en:'+e),
];
/** A card by its binder number (lib/town/cardCollection.ts cardNumber, 1-based): `en:cardn_<n>`, n 1..999. */
export const ENGAGE_CARD_NUMBER_RE=/^en:cardn_[1-9][0-9]{0,2}$/;

/**
 * Play with friends (Oct 22 2026, Phase A of docs/analytics-multiplayer-plan.md; lib/analytics/partyEvents.ts). The party code
 * never imports analytics (tests/mp-isolation.cjs): PartyHost raises an EVENT NAME (plus, for a few, a fixed bucket) through its
 * `onTrack` prop and Town.tsx turns it into one of these ids. Totals and fixed bands only: never a code, link, name, nick length,
 * member id, host key, network address or a party's own start/end time. Size and length are ONE band increment per party, sent
 * by the host only (guests never send them, so a party is counted once).
 */
export const PARTY_FAIL_REASONS=['not_found','full','closed','expired','locked','bad_name','rate','offline','version','other'] as const;
export const PARTY_PEAK_BUCKETS=[['peak_1','Only the host'],['peak_2','2 players'],['peak_3_4','3–4 players'],['peak_5_8','5–8 players'],['peak_9_12','9–12 players'],['peak_13_20','13–20 players']] as const;
export const PARTY_LEN_BUCKETS=[['len_5m','Under 5 min'],['len_15m','5–15 min'],['len_30m','15–30 min'],['len_60m','30–60 min'],['len_3h','1–3 hours'],['len_long','3 hours or more']] as const;
export const PARTY_FF_BUCKETS=[['ff_1m','Under 1 min'],['ff_5m','1–5 min'],['ff_15m','5–15 min'],['ff_60m','15–60 min'],['ff_long','Over an hour'],['ff_none','Nobody came']] as const;
/** Minutes in a live party this session crossed N (each once per tab session): a cumulative histogram from countSessions. */
export const PARTY_MIN_REACH=[5,15,30,60,120] as const;
export const PARTY_COUNT_EVENTS=[
 ['open','Play with friends opened (HUD)'],['sheet','Party card opened while live'],['open_link','Invite link opened (reached the island)'],
 ['gate_show','Grown-up check shown'],['gate_skip','Grown-up check skipped (passed earlier this visit)'],['gate_ok','Grown-up check passed'],['gate_back','Grown-up check: Back'],['gate_wrong','Grown-up check: wrong answer'],
 ['name_ok','First name accepted (once per visit)'],['create_tap','“Start a party” tapped'],['created','Party created (code received)'],['join_tap','Join with a code submitted'],
 ['live_host','Live as host'],['live_guest','Live as guest'],['live_guest_link','Guest live via a link or the title screen'],['live_guest_typed','Guest live via a typed code'],
 ['in','Sessions that played in a party'],
 ...PARTY_FF_BUCKETS,
 ['share_tap','Share / Copy link tapped'],['share_ok','Link shared'],['copy_ok','Link copied'],['share_fail','Share failed or cancelled'],
 ['new_code','New code'],['lock','Closed to new friends'],['unlock','Opened to new friends'],['kick','Player removed'],['name_reset','Name locked by the host'],
 ['hide','Friend hidden'],['mute','Friend’s emotes muted'],['tab_code','Code tab used (once per visit)'],['tab_list','List tab used (once per visit)'],
 ['end_tap','“End party for everyone” tapped'],['end','Party ended by the host'],['leave','Guest left'],['ended','Party ended for me (remotely)'],['kicked','I was removed'],
 ...PARTY_FAIL_REASONS.map(r=>[`fail_${r}`,`Join failed: ${r.replace('_',' ')}`] as const),['fail_create_rate','Create failed: too many parties'],['fail_create_offline','Create failed: party service unreachable'],
 ...PARTY_PEAK_BUCKETS,...PARTY_LEN_BUCKETS,
 ['min','Minutes played in a party'],...PARTY_MIN_REACH.map(m=>[`min_reach_${m}`,`Sessions with ${m}+ party minutes`] as const),
 // Phase B (P1, Oct 22 2026): learning while a party is live (learnEvents.ts adds the twin), the first party / first hosted party
 // on this device (one device flag, fi2-mp-firsts-v1), a rejected character typed in the first-name box (a count, never the
 // text), and the Meet here / Follow me map pings.
 ['lesson','Lesson opened while in a party'],['quiz','Quiz started while in a party'],['quiz_done','Quiz finished while in a party'],
 ['first_party','First party on this device'],['first_host','First party hosted on this device'],
 ['name_bad','First-name box: a character was refused'],['ping_meet','“Meet here” ping sent'],['ping_follow','“Follow me” ping sent'],
] as const;
/** The day the mp: and em: ids were added (the build that sends them; lib/analytics/partyReport.ts, sponsor.ts). Nothing before can carry them. */
export const PARTY_SINCE='2026-10-22';
/**
 * Phase C (Oct 22 2026, docs/analytics-multiplayer-plan.md §6–§7, lib/analytics/partyRetentionEvents.ts). Allowlisted here so the
 * server accepts them, but the CLIENT sends none of them unless NEXT_PUBLIC_ANALYTICS_PARTY_RETENTION=1 (off until the legal
 * sign-off: retention links party play to the anonymous player id). The RTT bands are the median round trip of the party's
 * heartbeat echoes, one band per party per player at its end.
 */
export const PARTY_RTT_BUCKETS=[['rtt_lt80','Round trip under 80 ms'],['rtt_80_150','Round trip 80–150 ms'],['rtt_150_300','Round trip 150–300 ms'],['rtt_300p','Round trip 300 ms or more']] as const;
export const PARTY_RETENTION_EVENTS=[
 ['guest_new','New player joined as a guest (first visit on this device)'],
 ...PARTY_RTT_BUCKETS,
 ['reconnect','Party connection dropped and reconnected'],
 ['min_away','Minutes in a party with the game in the background (away)'],
] as const;
export const PARTY_RETENTION_IDS:readonly string[]=PARTY_RETENTION_EVENTS.map(([e])=>'mp:'+e);
/**
 * Emotes (Oct 22 2026, lib/analytics/emoteEvents.ts): which preset emote was played by its LOCAL emote number, where, and what
 * answered. The numeric ranges are repeated here (not imported) so the every-page tracker never loads the emote content;
 * tests/admin-analytics-party.cjs checks them against lib/town/emoteReact.ts EMOTE (0–9), rideEmotes.ts RIDE_EMOTE (60–89, ten per vehicle since Oct 23 2026: the in-place vehicle tricks, v2; the old travelling rides 10–18 are retired),
 * emoteContexts.ts CTX_EMOTE (20–29 flying, 30–39 swimming; ten each since Oct 23 2026), npcEmoteSets.ts NPC_SET (40–49) and moveEmotes.ts MOVE_EMOTE (50–59,
 * walking / running). Never who it was aimed at.
 */
export const EMOTE_WIRE_IDS:readonly number[]=[[0,9],[60,89],[20,29],[30,39],[40,49],[50,59]].flatMap(([a,b])=>Array.from({length:b-a+1},(_,i)=>a+i));
export const EMOTE_CONTEXTS=['ground','scooter','bike','moped','fly','swim','walk'] as const;
export type EmoteCtx=typeof EMOTE_CONTEXTS[number];
/** Picks in this session crossed N (each once per tab session). "Emoting sessions" = countSessions('em:reach_1'). */
export const EMOTE_REACH=[1,5,20,50] as const;
export const EMOTE_COUNT_EVENTS=[
 ['pick','Emotes played'],['btn','Emote button shown (once per visit)'],['wheel','Emote wheel opened'],['wheel_close','Wheel closed with no pick'],
 ['to_npc','A townsperson answered'],['to_party','Sent to a live party'],['solo','Nobody near (solo)'],['refused','Field player said “not now”'],
 ...EMOTE_CONTEXTS.map(c=>[`ctx_${c}`,`Context: ${c}`] as const),
 ...EMOTE_REACH.map(n=>[`reach_${n}`,`Sessions with ${n}+ emotes`] as const),
 // Phase B (P1): a streak (3+ emotes inside a minute, at most one per minute), the emote camera engaging, a friend's emote shown.
 ['streak','Emote streak (3+ in a minute)'],['cam','Emote camera zoomed in'],['seen','A friend’s emote shown'],
] as const;
/**
 * Emote variants (Phase B, P1): which move of a multi-move emote played, by its INDEX in the real table (repeated here, not
 * imported, so the tracker never loads the emote content; tests/admin-analytics-party.cjs checks every count against the source):
 * dance = lib/town/emoteDance.ts DANCES, show = emoteShowOff.ts SHOW_OFFS, react = SHOW_OFF_REACTIONS (a townsperson answering
 * your show-off), hf = emoteHandshakes.ts HANDSHAKES (high fives, thanks, well played), wave / cheer / laugh = emoteBody.ts
 * BODY_VARIANTS[0 / 1 / 7], pass / juggle / keepup = emoteBallPlay.ts PASS_ROUTINES / JUGGLE_ROUTINES / JUGGLE_SOLO_ROUTINES,
 * move = moveEmotes.ts MOVE_SCRIPTS (emote order × 3 + variant: the moving emotes' 30 variants).
 */
export const EMOTE_VARIANT_COUNTS={dance:10,show:10,react:4,hf:20,wave:6,cheer:6,laugh:6,pass:6,juggle:6,keepup:3,move:30} as const;
export type EmoteVariantFamily=keyof typeof EMOTE_VARIANT_COUNTS;
export const EMOTE_VARIANT_IDS:readonly string[]=(Object.entries(EMOTE_VARIANT_COUNTS) as [EmoteVariantFamily,number][]).flatMap(([f,n])=>Array.from({length:n},(_,i)=>`em:${f}_${i}`));
export const PARTY_FIXED_IDS:readonly string[]=PARTY_COUNT_EVENTS.map(([e])=>'mp:'+e);
/**
 * Public island (Nov 11 2026, phase 1, lib/analytics/publicEvents.ts; docs/multiplayer-public-island-plan-2026-11-11.md). Allowlisted
 * now so the server accepts them; the CLIENT sends none unless the build flag NEXT_PUBLIC_PUBLIC_WORLD=1 (lib/multiplayer/
 * publicFlag.ts). Totals only: never a name or made-up name, a member id, a world/shard, a position or who was near whom.
 */
export const PUBLIC_REPORT_REASONS=['following','inmyway','waves','other'] as const;
export const PUBLIC_COUNT_EVENTS=[
 ['pub_arm_on','Started with others shown by default (holdout arm "on")'],['pub_arm_hold','Started as Just me by default (holdout arm "hold")'],
 ['pub_connect','Joined a shared island'],['pub_seen','Visits where another player was seen'],['pub_min','Minutes with other players around'],
 ['pub_switch_solo','Switched to Just me'],['pub_switch_on','Switched to With other players'],['pub_hide','Player hidden'],
 ...PUBLIC_REPORT_REASONS.map(r=>[`pub_report_${r}`,`Report: ${({following:'Following',inmyway:'In my way',waves:'Too many waves',other:'Something else'} as const)[r]}`] as const),
 ['pub_full','Shared islands full (played as Just me)'],['pub_unreachable','Public service unreachable (played as Just me)'],
 ['pub_hint','“Other kids are here” card shown'],['pub_match_join','Live match joined with other players near'],
] as const;
export const PUBLIC_FIXED_IDS:readonly string[]=PUBLIC_COUNT_EVENTS.map(([e])=>'mp:'+e);
/**
 * Phase 2 (Nov 12 2026): the holdout READING, per arm ('on' = others shown by default, 'hold' = Just me by default). Sent only when
 * NEXT_PUBLIC_PUBLIC_HOLDOUT_READING=1 as well (lib/multiplayer/publicFlag.ts holdoutReadingEnabled(), OFF until legal sign-off).
 * `hx_<arm>_min`: whole foreground island minutes in a tab that started in that arm; `hx_<arm>_back`: tab sessions on a device that
 * already had its holdout seed (a returning device). The visits per arm are pub_arm_on / pub_arm_hold. Totals only.
 */
export const HOLDOUT_ARMS=['on','hold'] as const;
export const HOLDOUT_COUNT_EVENTS=HOLDOUT_ARMS.flatMap(a=>[[`pub_hx_${a}_min`,`Island minutes (holdout arm "${a}")`],[`pub_hx_${a}_back`,`Returning visits (holdout arm "${a}")`]] as const);
export const HOLDOUT_FIXED_IDS:readonly string[]=HOLDOUT_COUNT_EVENTS.map(([e])=>'mp:'+e);
/**
 * Smart welcome (Nov 14 2026, docs/welcome-suggestions.md; lib/welcome/): the Welcome back note's suggestion, totals only. Per kind
 * (lib/welcome/kinds.ts): ws:s_<kind> shown, ws:t_<kind> tapped, ws:a_<kind> acted (the player really got there within 15 min).
 * Per holdout arm (10% of devices get the plain line only): ws:arm_<arm> notes shown, ws:back_<arm> notes shown within 7 days
 * of the previous one on that device (the return rate to compare). ws:none: an 'on' note with nothing to suggest. Never which
 * player, which fish, lesson or score; the interest tally itself never leaves the device.
 */
export const WELCOME_ARMS=['on','hold'] as const;
export const WELCOME_COUNT_IDS:readonly string[]=[...WELCOME_ARMS.flatMap(a=>['ws:arm_'+a,'ws:back_'+a]),'ws:none',
 ...WELCOME_KINDS.flatMap(k=>['ws:s_'+k,'ws:t_'+k,'ws:a_'+k])];
export const EMOTE_FIXED_IDS:readonly string[]=[...EMOTE_COUNT_EVENTS.map(([e])=>'em:'+e),...EMOTE_WIRE_IDS.map(n=>'em:e'+n),...EMOTE_VARIANT_IDS];

/**
 * Live matches (Nov 5 2026, lib/analytics/liveMatchEvents.ts, docs/join-live-game-design.md "Analytics"): the five joinable
 * formats. Per format: `visit` (the pitch's Learn + Play bar appeared, once per visit), `join` (Start in the picker, slot taken),
 * `role_<gk|def|mid|fwd>` (a coarse role, never the slot or side), `leave`, `min` + `sec` (foreground time of the match, whole
 * minutes and the leftover 0–59 s, capped at LM_CAP_S), a length band, an other-humans band (friends on the same match: a
 * number band, never who) and how it ended. Totals only, no order, no time of day.
 */
export const LIVE_MATCH_FORMATS=['7v7','futsal','9v9','11v11','beach','stadium'] as const;// 'stadium': DRIP FC Stadium big match (Nov 12 2026)
export type LiveMatchFormat=typeof LIVE_MATCH_FORMATS[number];
export const LM_ROLES=['gk','def','mid','fwd'] as const;
export type LmRole=typeof LM_ROLES[number];
/** Match length bands (upper edge in seconds; the last holds everything up to the 2 h cap). */
export const LM_LEN_BANDS=[['len_1m','Under 1 min',60],['len_3m','1–3 min',180],['len_5m','3–5 min',300],['len_10m','5–10 min',600],
 ['len_20m','10–20 min',1200],['len_30m','20–30 min',1800],['len_60m','30–60 min',3600],['len_2h','1–2 hours',7200]] as const;
/** Other humans on the match at its busiest (0 = solo with the AI players). */
export const LM_WITH_BANDS=[['with_0','Solo (no friends on the match)'],['with_1','With 1 friend'],['with_2_3','With 2–3 friends'],['with_4p','With 4+ friends']] as const;
export const LM_END_REASONS=[['end_leave','Leave / Esc'],['end_forced','Pulled off (ride, menu, busy)'],['end_hide','Tab closed or left mid-match']] as const;
export const LM_REACH=[1,3,10] as const;
/** Nov 6 2026 (the admin rebuild; gaps the daily layer flagged): goals in the match while this player was on it, for and
 *  against their side (`goal_for` / `goal_against`: totals only, never a match's score or who scored), goal replays shown and
 *  skipped (`replay` / `replay_skip`), and the match's slots at the join: `slots_bot` += the AI players, `slots_human` += the
 *  humans including this one (so per match: slots ÷ joins). */
export const LM_MATCH_EVENTS=[['goal_for','Goals for your side'],['goal_against','Goals against your side'],['replay','Goal replays shown'],['replay_skip','Goal replays skipped'],
 ['slots_bot','AI players on the match at the join (slots)'],['slots_human','Humans on the match at the join (slots, you included)']] as const;
export const LM_FORMAT_EVENTS:readonly string[]=['visit','join','leave','min','sec',...LM_ROLES.map(r=>'role_'+r),...LM_LEN_BANDS.map(b=>b[0]),...LM_WITH_BANDS.map(b=>b[0]),...LM_END_REASONS.map(b=>b[0]),...LM_MATCH_EVENTS.map(b=>b[0])];
export const lmId=(format:LiveMatchFormat,event:string)=>`lm:${format}_${event}`;
export const LIVE_MATCH_COUNT_IDS:readonly string[]=[...LIVE_MATCH_FORMATS.flatMap(f=>LM_FORMAT_EVENTS.map(e=>lmId(f,e))),...LM_REACH.map(n=>'lm:reach_'+n)];

/** Gashapon (Nov 8 2026, lib/analytics/gashaponEvents.ts): ids use the machine / toy id with '-' → '_' (the key shape allows no '-'). */
export const gsKey=(id:string)=>id.replace(/-/g,'_');
export const GASHAPON_RARITY_WORDS=['common','uncommon','rare'] as const;
export const GASHAPON_FOUND_BANDS=[['found_0','No toys yet'],['found_1_5','1–5 toys'],['found_6_20','6–20 toys'],['found_21_50','21–50 toys'],['found_51_83','51–83 toys'],['found_all','All 84']] as const;
export const GASHAPON_COUNT_EVENTS=[['spin','Capsules spun'],['new','New toys'],['dup','Repeat toys'],['coins','Coins spent on capsules (sum)'],['refund','Coins refunded for repeats (sum)'],
 ['view_result','Toy viewer opened from the result card'],['view_shelf','Toy viewer opened from the Toy Shelf'],['squeeze','Toy squeezes'],['poke','Toy pokes'],['tap','Toy head taps'],['shelf','Toy Shelf opened']] as const;
/** Round 3C (Nov 9 2026): one total per toy kind's own interaction (pull a piece, wind, spin, bump, twist open, work a part, swing
 * a charm, change a pose), ≤ 3 per kind per viewer open (lib/analytics/gashaponEvents.ts createInteractCounter). */
export const GASHAPON_ACT_KINDS=[['puzzle','Puzzle pieces pulled or put back'],['windup','Wind-ups wound'],['spintop','Toys flicked to spin'],['bobble','Bobble heads bumped'],
 ['capsule','Secret capsules twisted'],['mechanism','Working parts worked (lids, levers, wheels, cranks)'],['charm','Charms swung'],['figure','Figure poses changed']] as const;
export const GASHAPON_COUNT_IDS:readonly string[]=[...GASHAPON_COUNT_EVENTS.map(([e])=>'gs:'+e),...GASHAPON_ACT_KINDS.map(([k])=>'gs:act_'+k),...GASHAPON_RARITY_WORDS.map(r=>'gs:r_'+r),...GASHAPON_FOUND_BANDS.map(([b])=>'gs:'+b),
 ...[...new Set(GASHAPON_TOYS.map(t=>t.machine))].map(m=>'gs:spin_'+gsKey(m)),...GASHAPON_TOYS.flatMap(t=>['t','v','i'].map(f=>`gs:${f}_${gsKey(t.id)}`))];

/** The coach app (/coach, Nov 16 2026; components/coach/CoachApp.tsx): totals only, never a team, a name, a number or a time. */
export const COACH_COUNT_EVENTS=[['open','Coach app opened'],['game','Coach app games started'],['sub','Coach app changes confirmed']] as const;
/** Scan Trainer (/scan, Nov 16 2026; components/scan/ScanApp.tsx): totals only, never a setting, a score or a time. */
export const SCAN_COUNT_EVENTS=[['start','Scan Trainer sessions started'],['finish','Scan Trainer sessions finished']] as const;
/** The Island stamp book (Nov 23 2026; lib/town/islandStamps.ts, lib/analytics/stampEvents.ts): totals only, never a time or a route. */
export const STAMP_COUNT_EVENTS=[['open','Island stamp book opened'],['stamp','Island stamps collected (any, first time)'],['complete','Island stamp book completed (all 8)'],
 ['stamp_north','Stamp: North station'],['stamp_west','Stamp: West Beach station'],['stamp_south','Stamp: South station'],['stamp_summit','Stamp: Summit Isle station'],['stamp_cay','Stamp: Coral Cay station'],
 ['stamp_konbini','Stamp: Konbini cashier'],['stamp_museum','Stamp: History Museum front desk'],['stamp_shop','Stamp: Kit Shop till']] as const;
/**
 * The sand castle game (Dec 22 2026, lib/analytics/sandEvents.ts). Per place (lib/sand/sandSpots.ts SAND_SPOTS ids, '-' → '_'; the
 * test keeps the two lists equal): `open` (the building view opened), `min` + `sec10` + `sec1` (active foreground time in it: 60, 10
 * and 1 s each, so none reaches the per-beat cap), a length band at the end, `wave` (Wave button let go), `build` (a wall, tower or
 * other piece finished). `sc:open` = opened anywhere, so sessions that built at two beaches count once. Totals only.
 */
export const SAND_PLACES=['north_west','north_east','palm_coast','south_east','coral_cay','summit','pond_beach','sandbar'] as const;
export type SandPlace=typeof SAND_PLACES[number];
export const SAND_LEN_BANDS=[['len_1m','Under 1 min',60],['len_3m','1–3 min',180],['len_5m','3–5 min',300],['len_10m','5–10 min',600],['len_20m','10–20 min',1200],['len_60m','20 min or more',3600]] as const;
export const SAND_EVENTS:readonly string[]=['open','min','sec10','sec1','wave','build',...SAND_LEN_BANDS.map(b=>b[0])];
export const sandId=(p:SandPlace,event:string)=>`sc:${p}_${event}`;
export const SAND_COUNT_IDS:readonly string[]=['sc:open',...SAND_PLACES.flatMap(p=>SAND_EVENTS.map(e=>sandId(p,e)))];
export const FIXED_COUNT_IDS:readonly string[]=[
 ...ONBOARDING_STEPS.map(([s])=>'ob:seen:'+s),...ONBOARDING_STEPS.map(([s])=>'ob:skip:'+s),'ob:explore','ob:lesson',
 ...LEARN_FORMATS.map(f=>'pf:'+f),...LEARN_FORMATS.map(f=>'gr:'+f),'gr:finale','rv:q','rv:ok','rv:done',
 ...IDP_COUNT_EVENTS.map(([e])=>'ip:'+e),...START_COUNT_IDS,
 ...SHOP_COUNT_EVENTS.map(([e])=>'sh:'+e),...SANDBAR_COUNT_EVENTS.map(([e])=>'sb:'+e),
 ...SUMMIT_COUNT_EVENTS.map(([e])=>'su:'+e),...FRUIT_SHAKE_IDS.map(id=>'su:'+id),
 ...BEACH_COUNT_EVENTS.map(([e])=>'bc:pickup_'+e),...TUTORIAL_COUNT_EVENTS.map(([e])=>'tu:'+e),
 ...STABILITY_COUNT_ROWS.map(([e])=>'ks:'+e),...DEVICE_FAMILY_ROWS.map(([e])=>'dv:'+e),
 ...FISHING_COUNT_EVENTS.map(([e])=>'fi:'+e),
 ...WATER_COUNT_EVENTS.map(([e])=>'wa:'+e),
 ...ENGAGE_FIXED_IDS,
 ...PARTY_FIXED_IDS,...EMOTE_FIXED_IDS,...PARTY_RETENTION_IDS,
 ...HOLDOUT_FIXED_IDS,// mp:pub_hx_* the holdout reading (publicEvents.ts, Nov 12 2026; sent only with NEXT_PUBLIC_PUBLIC_HOLDOUT_READING=1)
 ...PUBLIC_FIXED_IDS,// mp:pub_* the public island (publicEvents.ts, Nov 11 2026; sent only with NEXT_PUBLIC_PUBLIC_WORLD=1)
 ...MARKETING_COUNT_IDS,// mk: the marketing page at `/` (marketingIds.ts, Nov 3 2026)
 ...LIVE_MATCH_COUNT_IDS,// lm: live matches (liveMatchEvents.ts, Nov 5 2026)
 ...MARKETING_VISIT_COUNT_IDS,// mm: the investor page /marketing (marketingVisit.ts, Nov 5 2026)
 ...WELCOME_COUNT_IDS,// ws: the smart Welcome back suggestion (lib/welcome/, Nov 14 2026)
 ...GASHAPON_COUNT_IDS,// gs: gashapon machines, the toy viewer and the Toy Shelf (gashaponEvents.ts, Nov 8 2026)
 ...COACH_COUNT_EVENTS.map(([e])=>'ca:'+e),// ca: the coach app (components/coach/CoachApp.tsx, Nov 16 2026)
 ...SCAN_COUNT_EVENTS.map(([e])=>'sn:'+e),// sn: Scan Trainer (components/scan/ScanApp.tsx, Nov 16 2026)
 ...SITE_FUNNEL_COUNT_IDS,// sf: site pages to Play, per section (siteFunnelIds.ts, Nov 20 2026)
 ...GAME_PLAY_COUNT_IDS,// gp: game pages to Play, per game (gamePlayIds.ts, Nov 22 2026)
 ...SAND_COUNT_IDS,// sc: the sand castle game (sandEvents.ts, Dec 22 2026)
 ...STAMP_COUNT_EVENTS.map(([e])=>'is:'+e),// is: the Island stamp book (stampEvents.ts, Nov 23 2026)
];
const FIXED=new Set(FIXED_COUNT_IDS);

/** Per beat: at most this many ids (the busiest; the rest carry to the next beat), each value 1..MAX_COUNT_VALUE. */
export const MAX_BEAT_COUNTS=64;
export const MAX_COUNT_VALUE=50;
/** The shape every id must have before the allowlist is even consulted (also enforced in SQL). */
export const COUNT_KEY_RE=/^[a-z]{1,2}:[A-Za-z0-9_]{1,40}(:[A-Za-z0-9_]{1,12}){0,2}$/;

/**
 * How the island is being played (Nov 13 2026; owner: the "On now" cards show Public / Just me / Party). The beat carries ONE
 * letter `m` (the mode at that beat): 's' Just me, 'w' With other players (the shared public island), 'p' With friends (a code
 * party). Never who with, a party code or which shared island. The ingest (lib/analytics/ingest.ts) turns a valid letter into
 * the counter `pm:<letter>` = 1 on that beat, so it lands in analytics_beats.counts with NO migration (the SQL allows any id of
 * COUNT_KEY_RE's shape). Ingest-only: these ids are NOT on FIXED, so clampCounts drops a `pm:` sent in `k` by a tab.
 * The live panel reads the newest beat's `pm:` (lib/analytics/liveAdmin.ts).
 */
export const PLAY_MODES=['s','w','p'] as const;
export type PlayMode=typeof PLAY_MODES[number];
export const isPlayMode=(m:unknown):m is PlayMode=>typeof m==='string'&&(PLAY_MODES as readonly string[]).includes(m);
export const playModeId=(m:PlayMode)=>'pm:'+m;
/** The mode a beat's counters carry (null when none: an older tab, a page off the island, a count-only drain beat). */
export function playModeOf(counts:unknown):PlayMode|null{
 if(!counts||typeof counts!=='object'||Array.isArray(counts))return null;
 for(const m of PLAY_MODES)if(Number((counts as Record<string,unknown>)[playModeId(m)])>0)return m;
 return null;
}

type LessonInfo={format:LearnFormat;id:string;options:number[]};
let lessons:Map<string,LessonInfo>|null=null;
export function lessonInfo(id:string):LessonInfo|undefined{
 lessons??=new Map(LESSON_TABLE.map(([format,id,opts])=>[id,{format,id,options:[...opts].map(Number)}]));
 return lessons.get(id);
}
export const lessonsOf=(format:LearnFormat)=>LESSON_TABLE.filter(l=>l[0]===format).map(l=>l[1]);

/** Dec 26 2026: allowlists that come later than this file (it is in the first download): surfing and the sea, surfCountIds.ts and diveCountIds.ts.
 *  Each adds its own test when it is loaded; the server loads both (core.ts). */
export const LATER:((id:string)=>boolean)[]=[];
/** True only for an id on the allowlist (lesson, question and option indices included). */
export function isCountId(id:string):boolean{
 if(typeof id!=='string'||!COUNT_KEY_RE.test(id))return false;
 if(FIXED.has(id)||ENGAGE_CARD_NUMBER_RE.test(id)||LATER.some(f=>f(id)))return true;
 // se:<landing>:<engine> (Nov 10 2026, searchIds.ts): a search or AI-assistant arrival on a public page; engine names are a fixed list.
 if(id.startsWith('se:'))return isSearchId(id);
 // fs:<row>:<metric> (Dec 2 2026, lib/perf/frameStatIds.ts): the lag field's smoothness totals, coarse rows only.
 if(id.startsWith('fs:'))return isFrameStatId(id);
 const p=id.split(':');
 if(p.length===2&&/^l[oesfa]$/.test(p[0]))return !!lessonInfo(p[1]);
 const l=lessonInfo(p[1]);if(!l)return false;
 const qi=p[2]!==undefined&&/^[0-9]$/.test(p[2])?Number(p[2]):-1;if(qi<0||qi>=l.options.length)return false;
 if(p[0]==='q'&&p.length===3)return true;
 if(p[0]==='o'&&p.length===4)return /^[0-9]$/.test(p[3])&&Number(p[3])<l.options[qi];
 return false;
}
export const lessonKey=(stage:LessonStage,lesson:string)=>`${stage}:${lesson}`;
export const questionKey=(lesson:string,q:number)=>`q:${lesson}:${q}`;
export const optionKey=(lesson:string,q:number,o:number)=>`o:${lesson}:${q}:${o}`;

/**
 * Start flags (`f` on a session's start): coarse buckets of saved progress and settings at that moment. Never a count of
 * anything finer, never a date. p = lessons completed 0 / 1–3 / 4–11 / 12+; g = graduations none / one / two–three / all four /
 * all four + the Ferry final; s = settings bits (sound muted, music off, lesson voice off, controls flipped); v = coach voice.
 */
export const FLAG_RANGES={p:3,g:4,s:15,v:3} as const;
export type StartFlags={p?:number;g?:number;s?:number;v?:number};
export const PROGRESS_BANDS=['0 lessons','1–3 lessons','4–11 lessons','12+ lessons'] as const;
export const GRAD_BANDS=['None yet','One format','Two or three','All four','All four + Ferry final'] as const;
export const SETTING_BITS=[['sm',1,'Sound muted'],['mo',2,'Music off'],['vo',4,'Lesson voice off'],['cf',8,'Controls flipped']] as const;
export const progressBand=(lessonsComplete:number)=>lessonsComplete<=0?0:lessonsComplete<=3?1:lessonsComplete<=11?2:3;
export const gradBand=(formats:number,finale:boolean)=>formats<=0?0:formats===1?1:formats<4?2:finale?4:3;
/** Valid flags only (unknown keys or out-of-range values → null, so the start is rejected rather than repaired). */
export function checkFlags(raw:unknown):StartFlags|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const out:StartFlags={};
 for(const [k,v] of Object.entries(raw as Record<string,unknown>)){
  if(!(k in FLAG_RANGES)||typeof v!=='number'||!Number.isInteger(v)||v<0||v>FLAG_RANGES[k as keyof typeof FLAG_RANGES])return null;
  out[k as keyof StartFlags]=v;
 }
 return out;
}
/** The day's flag tallies (sessions): n with flags, p0..p3, g0..g4, sm/mo/vo/cf, v0..v3. Same keys in SQL. */
export function flagTallyKeys(f:StartFlags):string[]{
 const out:string[]=['n'];
 if(f.p!==undefined)out.push('p'+f.p);if(f.g!==undefined)out.push('g'+f.g);if(f.v!==undefined)out.push('v'+f.v);
 if(f.s!==undefined)for(const [k,bit] of SETTING_BITS)if(f.s&bit)out.push(k);
 return out;
}
