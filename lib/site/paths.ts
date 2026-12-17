import {LESSONS,lessonPath} from './lessons';
import {INDEXED_FISH,SITE_FISH,fishIndexed,fishPath} from './fish';
import {SITE_CARDS,cardPath} from './cards';
import {SITE_EXHIBITS,exhibitPath} from './exhibits';
import {HUB_PATHS,SAFE_GUIDE} from './hubs';
import {QUIZZES,QUIZZES_PATH} from './quizzes';
import {SITE_UPDATED} from './updated';
import {ALL_GUIDE_PAGES} from './guides';
import {TOOL_PAGES,TOOLS_UPDATED} from './tools/registry';
import {GAME_LISTINGS,GAMES_UPDATED} from './games';
import {FACTS_PATH,FAMILY_CHECKED} from './checked';
import {COLLECTIONS,COLLECTIONS_UPDATED} from './collections';
import {COMPARISONS,COMPARISONS_UPDATED} from './comparisons';
import {GAP_PAGES,GAP_UPDATED} from './gapPages';
import {AGE_PAGES,AGE_UPDATED} from './agePages';
import {EXPLAIN_PAGES,EXPLAIN_UPDATED} from './explainPages';
import {ASK_PAGES,ASK_UPDATED} from './askPages';
import {BOOKS_PATH,BUILT_BOOKS,bookPath} from './books';
import {VIDEOS_PATH,VIDEOS_UPDATED,videoSitePaths} from './videos';
import {pageModified} from './lastmod';
import {LIBRARY_PATH} from './libraryPath';
import {SKILL_MOVES_UPDATED,movePathPublic,type MovesPublic} from './skillMovesPublic';
import {MOVE_SITE_PATHS,MOVES_HUB_PATH} from './skillMovePages';
/**
 * Every public, indexable path (app/sitemap.ts, tests/seo-pages.cjs). Nov 3 2026 (owner): `/` is the home page (the feature tour,
 * formerly /learn, which now redirects to `/`) and the main entry; the game is /play. Nov 20 2026 (owner: "We need to boost traffic to these
 * three main pages, Island, games, and library", "Also play"): /play, /games and /library are .9, next after `/`.
 * The lesson index is /learn/lessons. /start was removed on Oct 9 2026 (it 404s, see
 * tests/landing.cjs), so it is not listed; the game's own rooms (/museum, /arcade …) are canvas scenes and stay out too.
 */
export const INDEX_PATHS=['/learn/lessons','/fish','/cards','/exhibits'] as const;
/** Kept for older imports: the home page's content date (lib/site/updated.ts is the source). */
export const HOME_UPDATED=SITE_UPDATED.home;
/** The topic hubs (lib/site/hubs.ts) and the parents' guide (SEO, Nov 8 2026). */
export const GUIDE_PATHS=[...HUB_PATHS,SAFE_GUIDE.path] as const;
/** Nov 15 2026 (seo-links): each URL's own last change (scripts/gen-lastmod.cjs: the last commit touching its route and data
 *  files), read from lib/site/lastmod.generated.json through lib/site/lastmod.ts pageModified() (Nov 20 2026: the same call feeds JSON-LD dateModified and the visible "Last updated" line); the hand-kept section date below is the fallback for a path not in it. */
/** Nov 20 2026 (SEO foundation, owner approved): the single card pages (/cards/<n>) are real pages reached by links, but they are
 *  kept out of the index (robots noindex, follow) and out of sitemap.xml and sitemap-images.xml: about 450 short pages with no
 *  search intent were most of Google's "Discovered - not indexed". /cards and the card group pages stay indexed. */
export const NOINDEX_CARD_PATHS:readonly string[]=SITE_CARDS.map(c=>cardPath(c.number));
/** Nov 21 2026 (thin-page cleanup, owner approved): the common and uncommon fish pages, same treatment as the card pages
 *  (lib/site/fish.ts fishIndexed): reached by links, noindex, follow, out of both sitemaps. */
export const NOINDEX_FISH_PATHS:readonly string[]=SITE_FISH.filter(f=>!fishIndexed(f)).map(f=>fishPath(f.id));
/** Every real page kept out of the sitemap on purpose (noindex, follow), for the link checks. */
/** Nov 26 2026: the skill-moves library (hub + move pages) while lib/site/skillMovesPublic.ts SKILL_MOVES_PUBLIC is false. */
export const noindexMovePaths=(pub?:boolean|MovesPublic):readonly string[]=>MOVE_SITE_PATHS.filter(p=>!movePathPublic(p,pub));/* Dec 4 2026: per move (PUBLIC_MOVES) */
export const NOINDEX_PATHS:readonly string[]=[...NOINDEX_CARD_PATHS,...NOINDEX_FISH_PATHS,...noindexMovePaths()];
/** The skill-moves library's sitemap rows, empty while it is not public (the one switch). */
export const movePathsFor=(pub?:boolean|MovesPublic)=>MOVE_SITE_PATHS.filter(p=>movePathPublic(p,pub)).map(path=>({path,priority:path===MOVES_HUB_PATH?.8:.6,lastmod:SKILL_MOVES_UPDATED}));
/** Every path with its sitemap priority and its real content date (no build-time "now"). */
export function sitePaths():{path:string;priority:number;lastmod:string}[]{
 return sectionPaths().map(x=>({...x,lastmod:pageModified(x.path,x.lastmod)}));
}
function sectionPaths():{path:string;priority:number;lastmod:string}[]{
 const U=SITE_UPDATED;
 return [{path:'/',priority:1,lastmod:U.home},{path:'/about',priority:.9,lastmod:U.about},{path:'/play',priority:.9,lastmod:U.play}/* Nov 20 2026 (owner: "Also play"): one of the four main pages with /, /games and /library (was .3) */,{path:'/privacy',priority:.5,lastmod:U.privacy},{path:'/marketing',priority:.4,lastmod:U.marketing},
  {path:FACTS_PATH,priority:.5,lastmod:FAMILY_CHECKED.rules},/* the trust page (lib/site/checked.ts, Nov 15 2026) */
  {path:LIBRARY_PATH,priority:.9,lastmod:U.library},/* the Library (lib/site/library.ts, Nov 20 2026) */{path:'/learn/lessons',priority:.8,lastmod:U.lessons},{path:'/fish',priority:.8,lastmod:U.fish},{path:'/cards',priority:.8,lastmod:U.cards},{path:'/exhibits',priority:.8,lastmod:U.exhibits},
  ...GUIDE_PATHS.map(path=>({path,priority:.8,lastmod:U.hubs})),
  {path:QUIZZES_PATH,priority:.8,lastmod:U.guides},...QUIZZES.map(q=>({path:q.path,priority:.7,lastmod:U.guides})),/* the quiz pages (lib/site/quizzes.ts, Nov 23 2026) */
  ...ALL_GUIDE_PAGES.map(g=>({path:g.path,priority:g.hub?.8:.7,lastmod:U.guides})),/* guide clusters: formations, positions, rules, size charts, glossary (lib/site/guides.ts) */
  ...TOOL_PAGES.map(t=>({path:t.path,priority:t.hub?.8:.7,lastmod:TOOLS_UPDATED})),/* the free coach tools and printables (lib/site/tools/registry.ts) */
  ...GAME_LISTINGS.map(g=>({path:g.path,priority:g.hub?.9:.7,lastmod:GAMES_UPDATED})),/* the arcade games' search pages (lib/site/games.ts) */
  ...LESSONS.map(l=>({path:lessonPath(l.id),priority:.6,lastmod:U.lessons})),...INDEXED_FISH.map(f=>({path:fishPath(f.id),priority:.4,lastmod:U.fish})),/* Nov 21 2026: rare and legendary only (NOINDEX_FISH_PATHS) */
  /* Nov 20 2026 (SEO foundation): single card pages are noindex,follow and out of both sitemaps (NOINDEX_CARD_PATHS below) */...SITE_EXHIBITS.map(e=>({path:exhibitPath(e.id),priority:.5,lastmod:U.exhibits})),
  ...COLLECTIONS.map(c=>({path:c.path,priority:.7,lastmod:COLLECTIONS_UPDATED})),/* card and Fishbook hubs (lib/site/collections.ts) */
  ...COMPARISONS.map(c=>({path:c.path,priority:.7,lastmod:COMPARISONS_UPDATED})),/* "A vs B" guides (lib/site/comparisons.ts) */
  ...GAP_PAGES.map(g=>({path:g.path,priority:.7,lastmod:GAP_UPDATED})),/* Nov 26 2026: the gap pages (lib/site/gapPages.ts) */
  ...AGE_PAGES.map(g=>({path:g.path,priority:.7,lastmod:AGE_UPDATED})),
  ...EXPLAIN_PAGES.map(g=>({path:g.path,priority:.7,lastmod:EXPLAIN_UPDATED})),
  ...ASK_PAGES.map(g=>({path:g.path,priority:.7,lastmod:g.updated??ASK_UPDATED})),/* Dec 5 2026: the question pages (lib/site/askPages.ts) *//* Dec 4 2026: the explain pages (lib/site/explainPages.ts) *//* Dec 1 2026: the age-group game guides (lib/site/agePages.ts) */
  ...videoSitePaths().map(path=>({path,priority:path===VIDEOS_PATH?.7:.6,lastmod:VIDEOS_UPDATED})),/* the video watch pages and their hub (lib/site/videos.ts) */
  {path:BOOKS_PATH,priority:.7,lastmod:U.books},...BUILT_BOOKS.map(id=>({path:bookPath(id),priority:.6,lastmod:U.books})),
  ...movePathsFor()];/* the skill-moves library, only once SKILL_MOVES_PUBLIC (lib/site/skillMovesPublic.ts) *//* the pop-up books (lib/site/books.ts) *//* "A vs B" guides (lib/site/comparisons.ts) */
}
