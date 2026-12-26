/**
 * What the dashboard calls the places and activities of islandIds.ts. Only /admin and its server read this: until Dec 26 2026 these words lay in
 * islandIds.ts, which every page of the site downloads with the visit counter (1 KB gzip of names nobody saw there).
 * A new place or activity: its id in islandIds.ts, its name here (tests/admin-analytics-places.cjs asks for both) and the database's allowlist.
 */
import type {ActivityId,PlaceId} from './islandIds';

/** In the dashboard's map order. */
export const PLACES=[
 ['island_square','Island Square'],['arcade','Arcade (outside)'],['konbini','Konbini (outside)'],['coaches','Coaches Centre'],
 ['library_square','Library Square'],['community_park','Community Park'],['old_town','Old Town'],['field_7v7','Old Town Ground (7v7)'],
 ['field_futsal','Palm Coast Rooftop (futsal)'],['palm_coast','Palm Coast Beach'],['west_side','West Market & Beach Kitchen'],
 ['field_9v9','Club Grounds pitch (9v9)'],['club_grounds','Club Grounds homes'],['community_hall','Kit Shop (outside)'],
 ['community_garden','Community Garden & Greenhouse'],['farmers_market','Farmers Market & Rosa’s'],['east_jetty','East Jetty'],
 ['field_11v11','Eleven Park (11v11)'],['school','Island High School'],['museum','History Museum (outside)'],
 ['south_pier','South Pier & cafés'],['ferry_dock','Ferry dock & Fishing Station'],['north_beach','North Beach'],['town','Other streets (main island)'],
 ['causeway','Causeway'],['sandbars','Sandbars (Starfish & Turtle)'],['deep_sea_boat','Deep-sea boat'],
 ['cay_town','Coral Cay town & plaza'],['cay_konbini','Coral Cay Konbini (outside)'],['hostel','Coral Cay Hostel & homes'],
 ['farm','Coral Cay Farm'],['beach_court','Beach soccer court'],['sharks_beach','Sharks Beach'],['coral_cay','Coral Cay (elsewhere)'],
 // Summit Isle (Oct 15 2026): the mountain island reached by its sandbar from Coral Cay (lib/town/summitIsle.ts). Needs
 // supabase/migrations/20261015_analytics_summit_kit.sql (place_ms allowlist) before time here is counted; see that file.
 ['summit_sandbar','Summit Sandbar'],['summit_pitch','Summit 5s (5v5 pitch)'],['summit_isle','Summit Isle (elsewhere)'],
 // West Stadium (Nov 12 2026): the land pushed 230 m west (lib/town/westParkLayout.ts). Needs
 // supabase/migrations/20261119_analytics_stadium.sql (place_ms allowlist + cells < CELL_COUNT) before time here is counted.
 ['stadium','DRIP FC Stadium (bowl & pitch)'],['stadium_plaza','Stadium Plaza'],['stadium_park','West Park'],['west_beach','West Beach'],
 ['sea','Open sea & sky'],
 // The Point (Dec 26 2026): the surf deck and the sea round it. Counted as the open sea until 20261226_analytics_sea.sql is in (seaStep.ts).
 ['surf_platform','The Point (surf deck)'],['surf_sea','The sea north of the beach'],
] as const satisfies readonly (readonly [PlaceId,string])[];
export const PLACE_LABEL:Record<string,string>=Object.fromEntries(PLACES);

export const ACTIVITIES=[
 ['walk','Walking'],['ride','Riding (scooter, bike, moped, truck)'],['fly','Flying (jetpack, parachute)'],['boat','On a boat'],['swim','In the sea (wading, swimming)'],
 // Dec 26 2026: counted as swim until 20261226_analytics_sea.sql is in (seaStep.ts).
 ['surf','Surfing'],['dive','Under the sea (diving)'],
 ['fishing','Fishing'],['job','Island jobs'],['lesson','Watching a lesson'],['watch','Watching a match or play'],['quiz','Quiz'],
 ['book','Pop-up book'],['cards','Cards & binder'],['films','Card films & clips'],['vending','Vending machine'],['talk','Talking to islanders'],
 ['coaches','Coaches Centre'],['paths','Paths'],['menu','Menus & settings'],
 ['arcade_lobby','Arcade (walking around)'],['arcade_live','Arcade: Kit Rush (Island Strikers before Nov 10 2026)'],['arcade_runner','Arcade: Breakaway Run'],
 ['arcade_tennis','Arcade: Futbol Tennis'],['arcade_pinball','Arcade: Futbol Pinball'],['arcade_puzzle','Arcade: Pass Puzzles'],['arcade_snake','Arcade: Squad Snake'],['arcade_airhockey','Arcade: Air Futbol'],['arcade_lineup','Arcade: Line Up!'],['arcade_trophydrop','Arcade: Trophy Drop'],['arcade_clearbox','Arcade: Clear the Box (retired Nov 18 2026)'],['arcade_streetdash','Arcade: Street Dash (retired Nov 18 2026)'],['arcade_rollball','Arcade: Roll It In'],['arcade_ballblaster','Arcade: Ball Blaster'],['arcade_keepyuppy','Arcade: Keepy-Uppy Beat'],['arcade_holdtheline','Arcade: Hold the Line (retired Nov 22 2026)'],['arcade_footgolf','Arcade: FootGolf Island'],['arcade_flickit','Arcade: Flick It'],['arcade_popup','Arcade: Pop-Up Shot'],
 ['museum_hall','Museum (walking around)'],
 ['exhibit_timeline','Exhibit: Timeline'],['exhibit_laws-1863','Exhibit: Laws of 1863'],['exhibit_penalty-1891','Exhibit: First penalty, 1891'],
 ['exhibit_stadiums','Exhibit: Stadiums of the World'],['exhibit_boots','Exhibit: Boots through time'],['exhibit_var-2018','Exhibit: VAR, 2018'],
 ['exhibit_worldcup-1930','Exhibit: World Cup 1930'],['exhibit_wwc-1991','Exhibit: Women’s World Cup 1991'],['exhibit_futsal-1989','Exhibit: Futsal, 1989'],
 ['exhibit_laced-leather','Exhibit: Laced leather ball'],['exhibit_telstar-1970','Exhibit: Telstar, 1970'],['exhibit_shirts','Exhibit: Shirts'],
 ['exhibit_hall-of-fame','Exhibit: Trophy room (Legends)'],
 ['exhibit_first-international-1872','Exhibit: First international, 1872'],['exhibit_floodlights-1878','Exhibit: Floodlights, 1878'],['exhibit_copa-america-1916','Exhibit: Copa América, 1916'],
 ['exhibit_offside-rules','Exhibit: Offside through time'],['exhibit_formations-history','Exhibit: Formations through time'],['exhibit_keeper-hands-1912','Exhibit: The goalkeeper’s hands, 1912'],
 ['exhibit_free-kick-wall','Exhibit: Free kicks and the wall'],['exhibit_ball-curve','Exhibit: How a ball curves'],['exhibit_throw-in','Exhibit: The throw-in'],['exhibit_ballon-dor','Exhibit: Ballon d’Or'],
 ['konbini_shop','Inside the Konbini'],
 // Oct 16 2026: the Kit Shop's own page (/shop) had no activity of its own and was booked as "Other / loading". Needs
 // supabase/migrations/20261016_analytics_kit_shop_activity.sql (activity_ms allowlist) before time here is counted.
 ['kit_shop','Kit Shop (walking around)'],['kit_studio','Kit Shop: designing in a studio'],
 ['controller','Phone controller'],['other','Other / loading'],['idle','Idle (no input)'],
] as const satisfies readonly (readonly [ActivityId,string])[];
export const ACTIVITY_LABEL:Record<string,string>=Object.fromEntries(ACTIVITIES);
