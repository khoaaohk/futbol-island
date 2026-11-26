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
/** The library's own content date (the sitemap lastmod fallback and JSON-LD dates). */
export const SKILL_MOVES_UPDATED='2026-11-26';
export const MOVES_HUB_PATH='/learn/soccer-skill-moves';
/** robots for a skill-moves page (EN or ES), from the switch. */
export const movesRobots=(pub:boolean=SKILL_MOVES_PUBLIC)=>pub?{index:true,follow:true}:{index:false,follow:true};
