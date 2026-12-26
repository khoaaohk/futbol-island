/**
 * "Where on the island" analytics (Oct 8 2026): the ONLY ids a beat may carry for places, activities and heat-map cells.
 * Tiny and dependency-free on purpose: core.ts (server validation), tracker.ts (every page) and the dashboard import it, while
 * the geometry that maps x/z onto these ids lives in islandPlaces.ts (loaded with the island only).
 *
 * Privacy: these are totals per fixed bucket. Nothing here (or anywhere) stores a path, an order of visits or a time per
 * position; a heat-map cell is a 20 m square of seconds added up over everyone that day.
 */

/** Named places, in the dashboard's map order (their names: islandLabels.ts, read by /admin only). `sea` is open water and sky (off land), the
 *  catch-all off the coast. The last two (Dec 26 2026) need supabase/migrations/20261226_analytics_sea.sql; until then the server books them as
 *  `sea`, and `surf` / `dive` below as `swim` (seaStep.ts). */
export const PLACE_IDS=[
 'island_square','arcade','konbini','coaches','library_square','community_park','old_town','field_7v7','field_futsal','palm_coast','west_side','field_9v9','club_grounds',
 'community_hall','community_garden','farmers_market','east_jetty','field_11v11','school','museum','south_pier','ferry_dock','north_beach','town','causeway','sandbars',
 'deep_sea_boat','cay_town','cay_konbini','hostel','farm','beach_court','sharks_beach','coral_cay','summit_sandbar','summit_pitch','summit_isle','stadium','stadium_plaza',
 'stadium_park','west_beach','sea','surf_platform','surf_sea',
] as const;
export type PlaceId=typeof PLACE_IDS[number];

/**
 * Activities. On the island the base comes from Town's frame (walk / ride / fly / quiz / lesson / watch) and overlays from the
 * component that is open (enterActivity). Off the island it follows the page (arcade game, museum exhibit, konbini, controller).
 * `idle` is visible time with no input for a while (ACTIVITY_IDLE_MS): it is reported, but never counted as play in places
 * or cells.
 */
// Oct 14 2026: the west wing's ten history cases (the Your Collection pieces were never exhibits, so nothing is retired here).
export const MUSEUM_EXHIBITS=['timeline','laws-1863','penalty-1891','stadiums','boots','var-2018','worldcup-1930','wwc-1991','futsal-1989','laced-leather','telstar-1970','shirts','hall-of-fame',
 'first-international-1872','offside-rules','formations-history','floodlights-1878','copa-america-1916','keeper-hands-1912','ballon-dor','free-kick-wall','ball-curve','throw-in'] as const;
/** Nov 22 2026: Hold the Line retired the same way. Nov 18 2026: Clear the Box and Street Dash retired (no cabinet), so the client no longer sends 'clearbox' / 'streetdash';
 *  ARCADE_REST below, the labels (islandLabels.ts) and the SQL allow-list keep them so the admin still names their past rows. */
export const ARCADE_GAMES=['live','runner','tennis','pinball','puzzle','snake','airhockey','lineup','trophydrop','rollball','ballblaster','keepyuppy','popup','flickit','footgolf'] as const;
const BASE_ACTIVITIES=[
 'walk','ride','fly','boat','swim','surf','dive','fishing','job','lesson','watch','quiz','book','cards','films','vending','talk','coaches','paths','menu','museum_hall',
 'konbini_shop','kit_shop','kit_studio','controller','other','idle',
] as const,ARCADE_REST=['lobby','clearbox','streetdash','holdtheline'] as const;
export type ActivityId=typeof BASE_ACTIVITIES[number]|`arcade_${typeof ARCADE_GAMES[number]|typeof ARCADE_REST[number]}`|`exhibit_${typeof MUSEUM_EXHIBITS[number]}`;
export const ACTIVITY_IDS:readonly ActivityId[]=[...BASE_ACTIVITIES,...[...ARCADE_GAMES,...ARCADE_REST].map(g=>`arcade_${g}` as const),...MUSEUM_EXHIBITS.map(e=>`exhibit_${e}` as const)];
/** Activities that are engaged even without touches (watching, reading, thinking): the short idle cut does not apply. */
export const PASSIVE_ACTIVITIES:readonly ActivityId[]=['lesson','watch','quiz','book','films','museum_hall',...MUSEUM_EXHIBITS.map(e=>`exhibit_${e}` as ActivityId)];
/** No pointer/key input and no movement for this long → the time is "idle". */
export const ACTIVITY_IDLE_MS=60_000;

/**
 * Heat-map grid: 20 m squares over the whole flyable world (FLIGHT_BOUNDS x −152…864, z −318…300, which takes in Coral Cay
 * and its corridor), so x0/z0 are rounded out to the grid. Cell index = row * COLS + col.
 *
 * West Stadium (Nov 12 2026): the island grew west to a coast at x ≈ −332. GRID itself NEVER moves (stored cell indices would
 * shift and old days would map onto the wrong squares). The new land is a second block APPENDED after the original cells:
 * WEST_GRID, x −340…−160 (9 columns), the same rows. Index = GRID_CELLS + row * WEST_GRID.cols + col, so indices 0…1611 keep
 * their meaning and the new ones are 1612…1890.
 *
 * The open sea (Dec 25 2026, FLIGHT_BOUNDS x −730…1110, z −560…550) gets NO cells: the database keeps keys up to 1890 only (its own check), so everything past the two
 * blocks is −1, "outside", as the west sea and the surf sea have been; the tracker leaves −1 out.
 */
export const GRID={x0:-160,z0:-320,size:20,cols:52,rows:31} as const;
export const WEST_GRID={x0:-340,cols:9} as const;
/** Cells of the original grid: the first west cell is this index. */
export const GRID_CELLS=GRID.cols*GRID.rows;
export const CELL_COUNT=GRID_CELLS+WEST_GRID.cols*GRID.rows;
export function cellOf(x:number,z:number):number{
 if(!Number.isFinite(x)||!Number.isFinite(z))return -1;
 const r=Math.floor((z-GRID.z0)/GRID.size);if(r<0||r>=GRID.rows)return -1;
 const c=Math.floor((x-GRID.x0)/GRID.size);
 if(c>=0)return c>=GRID.cols?-1:r*GRID.cols+c;
 const w=Math.floor((x-WEST_GRID.x0)/GRID.size);
 return w<0?-1:GRID_CELLS+r*WEST_GRID.cols+w;// c < 0 and w < cols: x < GRID.x0 is exactly the west block
}
export function cellCenter(i:number){
 if(i>=GRID_CELLS){const k=i-GRID_CELLS;return {x:WEST_GRID.x0+(k%WEST_GRID.cols+.5)*GRID.size,z:GRID.z0+(Math.floor(k/WEST_GRID.cols)+.5)*GRID.size};}
 return {x:GRID.x0+(i%GRID.cols+.5)*GRID.size,z:GRID.z0+(Math.floor(i/GRID.cols)+.5)*GRID.size};
}

/** Per-beat caps (also enforced in SQL): at most this many cells, and a cell never holds more than a beat can. */
export const MAX_BEAT_CELLS=64;
/** How often the island samples the player's x/z for the heat map (and re-checks the place). */
export const SAMPLE_MS=5_000;
/** One sample stands for at most this much time, so a sleeping frame loop (menus) never inflates a cell. */
export const SAMPLE_MAX_MS=7_500;
