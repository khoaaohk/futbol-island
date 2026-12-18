import {getStore} from '@/lib/analytics/store';
import {serveGlobe} from '@/lib/town/stadium2/globe/globeServe';

/**
 * GET /api/globe (plaza-globe, Dec 12 2026): the World Globe's numbers (lib/town/stadium2/globe/globeData.ts): game-wide TOTALS and
 * coarse PLACES (country / US state / Canadian province middles; round4-Q6: a place only once >= 5 different players came from it on
 * the SAME day; counts rounded down to 5s). Public and aggregate-only: no ids, no days of any one visit, no query parameters, nothing
 * about the caller is read or kept.
 * GLOBE-1 (Dec 18 2026, owner: "updated with every visit"): the frozen daily rollups PLUS the days not frozen yet up to today so far
 * (lib/town/stadium2/globe/globeServe.ts), cached short: instance memo 15 s, CDN s-maxage 30 + stale-while-revalidate 15, browsers 0,
 * so a visit is on the globe within about a minute (was 1.5-2.5 days). No store / any error: 503 + no-store, and the globe draws its
 * bundled snapshot (public/globe/fallback.json).
 */
export const dynamic='force-dynamic';
export const runtime='nodejs';

export async function GET(){return serveGlobe(getStore());}
