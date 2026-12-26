/**
 * What the five longest lists of counters are called in /admin (Dec 26 2026; they stood in countIds.ts, which every page's first download holds: about 2 KB gzip of
 * words no player ever reads). Server and admin only. The ids are in countIds.ts (`SUMMIT_IDS`, `STABILITY_IDS`, `FISHING_IDS`, `WATER_IDS`, `PARTY_IDS`),
 * in the same order: a new counter goes into both, and tests/admin-count-names.cjs says so when one is forgotten.
 */
import {FISHING_LURE_IDS,FISHING_RARITIES,PARTY_FAIL_REASONS,PARTY_FF_BUCKETS,PARTY_LEN_BUCKETS,PARTY_MIN_REACH,PARTY_PEAK_BUCKETS,STABILITY_DEVICES} from './countIds';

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
