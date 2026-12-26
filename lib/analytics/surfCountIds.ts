/**
 * Surfing (`wv:`) and "who comes back" (`bk:`), Dec 26 2026: the only counter ids the surf deck, the ride and the return marks may send. Pure.
 * Not in countIds.ts: that file is in the first download. Here they come with the island's late code, and countIds.ts LATER lets them through
 * (the server: core.ts). They ride the same beat (`k`) as every other counter: no request, no table, no migration. The admin's words for
 * them are in seaReport.ts. Totals only: never who, never an order, never a time of day.
 *
 * A visit = from the Surf button to Done. Times are in units of SEA_UNIT_S seconds, so one beat never reaches its cap of 50.
 */
import {LATER} from './countIds';
export const SEA_UNIT_S=5;
/** The release that sends them. */
export const SEA_SINCE='2026-12-26';
/** Upper ends (s) of the length bands, for a surf visit and for a dive. */
export const SEA_LEN=[['l_1m','Under 1 min',60],['l_3m','1–3 min',180],['l_5m','3–5 min',300],['l_10m','5–10 min',600],['l_long','10 min or more',1800]] as const;
/** Points of one ride: the edges are the game's own (rideSim.ts RIDE.grow brings the next bigger wave at 120, 350 and 800). */
export const SURF_POINTS=[['p_0','Under 50',50],['p_1','50–119',120],['p_2','120–349',350],['p_3','350–799',800],['p_4','800 or more',1600]] as const;
/** The size of the wave of a ride (rideSim.ts S.level). */
export const SURF_LEVELS=['w_0','w_1','w_2','w_3'] as const;
/** On how many rides it happened at least once. */
export const SURF_MOVES=['m_turn','m_cut','m_slide','m_air','m_tunnel','m_giant'] as const;
/** How a ride ended: out over the back of the wave, or a fall under the lip, into the foam, from the air. */
export const SURF_ENDS=['end_ok','end_lip','end_foam','end_air'] as const;
/** The way through a visit, each at most once a visit: opened, on the water, tried for a wave, stood up, stood up again. */
export const SURF_STEPS=['open','play','try','up1','up2'] as const;
/** The teachers on the deck, as in lib/surf/deckTalk.ts DECK_CAST without its `surf-` (branch surf-npcs): talked to one, and which; heard a talk to its end; did the balance drill. */
export const SURF_TEACHERS=['keola','vasco','umi','ziggy'] as const;
const SURF:readonly string[]=['deck',...SURF_STEPS,'up','ride','miss','left','fall1','fall1_up','t','r','phone','phone_up','d1','d2','d3','talk','talk_end','drill','drill_ok',
 ...SURF_ENDS,...SURF_MOVES,...SURF_LEVELS,...SURF_POINTS.map(p=>p[0]),...SEA_LEN.map(l=>l[0]),...SURF_TEACHERS.map(t=>'talk_'+t)];
/** i = a visit to the island (the base of every share here), n = devices on their first island day, b = back on another day within a week; _sea / _dive / _surf = of those, who dived or surfed on that first day. */
export const BACK_IDS:readonly string[]=['i','n','n_sea','n_dive','n_surf','b','b_sea','b_dive','b_surf'].map(i=>'bk:'+i);
export const SURF_COUNT_IDS:readonly string[]=[...SURF.map(i=>'wv:'+i),...BACK_IDS];
const OK=new Set(SURF_COUNT_IDS);
export const isSurfCountId=(id:string)=>OK.has(id);
LATER.push(isSurfCountId);
