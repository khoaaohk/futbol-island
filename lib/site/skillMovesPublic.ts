/**
 * The skill-moves library's indexing switch (Nov 26 2026). ONE constant: while false, the hub /learn/soccer-skill-moves and every
 * move page are `noindex, follow`, out of every sitemap (EN and ES), have no sitemap lastmod and no visible "Last updated" line,
 * and are listed with the other on-purpose noindex pages for the link checks (lib/site/paths.ts NOINDEX_PATHS). People still
 * reach them: the Library's "Skill moves" section, the footer link and the search box are live now.
 * Flip to true (owner call, once the moves pass their phone gate) and the same pages become indexable, join sitemap.xml
 * (family `moves` and `es-moves`) with their lastmod, and get their "Last updated" line. tests/skill-move-pages.cjs checks both
 * states. Plain data with no imports, so paths.ts, the sitemaps and the pages can all read it.
 */
export const SKILL_MOVES_PUBLIC:boolean=false;
/**
 * Per-move switch (Dec 4 2026, B1 item 5): slugs listed here go public on their own while the rest stay hidden. A move belongs here
 * ONLY after it passed the independent slow-motion audit and the owner's phone look (memory: futbol-animation-audit-gate). The hub
 * becomes indexable as soon as one move is public; hidden moves stay `noindex, follow` and out of the sitemaps (EN and ES), and
 * (Dec 5 2026) the hub, the Library card, search, llms.txt, the feed and every public page's links list ONLY the public moves (lib/site/skillMovePages.ts listedMoves); hidden pages are reached by URL only. SKILL_MOVES_PUBLIC=true still opens everything at once.
 */
export const PUBLIC_MOVES:readonly string[]=['step-over','inside-cut','body-feint','outside-cut','croqueta',/* Dec 5 2026 batch 2 (push 17; audit-dec5d A/B/C + audit-dec5e, both feet): */'cruyff-turn','drag-back','scissors','roulette',/* audit-dec5f re-audit */'fake-shot','laces-keep-ups','around-the-world','alternating-keep-ups','toe-bounce','thigh-keep-ups','foot-thigh-ladder',/* Dec 6 2026 batch 3 (moves-pub3; independent audit H, both feet, fixes applied): */'crossover','elastico','toe-stall'];/* Dec 5 2026 (owner: "just ship the skills move"): the five that passed the independent audits on both feet (audit-dec4f, audit-dec4h). Hide one again: take its slug out of this line. */
/** An indexing state: `all` (the one switch) or a set of public slugs. A plain boolean means all / none, as before. */
export type MovesPublic={all:boolean;slugs:readonly string[]};
export const MOVES_PUBLIC_NOW:MovesPublic={all:SKILL_MOVES_PUBLIC,slugs:PUBLIC_MOVES};
const state=(p?:boolean|MovesPublic):MovesPublic=>p===undefined?MOVES_PUBLIC_NOW:typeof p==='boolean'?{all:p,slugs:[]}:p;
/** Is this move (slug) indexable? */
export const movePublic=(slug:string,p?:boolean|MovesPublic)=>{const s=state(p);return s.all||s.slugs.includes(slug);};
/** Is the hub indexable? (at least one public move) */
export const hubPublic=(p?:boolean|MovesPublic)=>{const s=state(p);return s.all||s.slugs.length>0;};
/** The library's own content date (the sitemap lastmod fallback and JSON-LD dates). */
export const SKILL_MOVES_UPDATED='2026-12-05';/* Dec 5 2026: the first five moves went public (push 16), then ten more (push 17) */
/** The library's first build (JSON-LD datePublished). */
export const SKILL_MOVES_FIRST='2026-11-26';
export const MOVES_HUB_PATH='/learn/soccer-skill-moves';
/** robots for a skill-moves page (EN or ES), from the switch. */
export const movesRobots=(pub:boolean=SKILL_MOVES_PUBLIC)=>pub?{index:true,follow:true}:{index:false,follow:true};
/** Hub or move path (EN form) -> indexable in the given state. */
export const movePathPublic=(path:string,p?:boolean|MovesPublic)=>path===MOVES_HUB_PATH?hubPublic(p):movePublic(path.slice(MOVES_HUB_PATH.length+1),p);
/** robots for one move page / the hub, from the per-move state. */
export const moveRobots=(slug:string)=>movesRobots(movePublic(slug));
export const hubRobots=()=>movesRobots(hubPublic());
