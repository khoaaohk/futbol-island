/**
 * Spanish round-1 scope (owner, Nov 15 2026; docs/i18n/HANDOFF.md). tests/es-pages.cjs: every sitemap page either has a Spanish
 * version (lib/i18n/esPaths.ts), is out of scope for now, or belongs to a PENDING family listed here. A family leaves PENDING
 * when its pages are added to ES_PAGES.
 */
/** Later rounds (not in round 1): cards, fish, collection hubs of cards and fish, exhibits, the video watch pages (Nov 18 2026); games and books joined in round E, Nov 22 2026, the game, admin. */
export const ES_OUT_OF_SCOPE:readonly RegExp[]=[/^\/(play|privacy|marketing|videos|cards|fish|exhibits)(\/|$)/];
/** In scope, not translated yet: [family, pattern]. */
export const ES_PENDING:readonly (readonly [string,RegExp])[]=[
 /* Nov 16 2026 (SEO CTR): the new English-only "positions by number" page (lib/site/positionNumbers.ts); no Spanish data yet. */
 ['positions-by-number',/^\/learn\/soccer-positions\/numbers$/],
 /* Dec 1 2026 (seo-tools): printable lineup sheets and field diagrams with positions; Spanish twins ("plantilla alineación fútbol 7") are the next step: lineupSheets.ts already draws Spanish sheets (lang 'es'). */
 ['tools-printables-dec1',/^\/tools\/(soccer-lineup-sheets(\/[a-z0-9-]+)?|soccer-field-diagrams\/[a-z0-9-]+-with-positions)$/],
 /* Dec 1 2026: the age-group game guides (lib/site/agePages.ts) follow US standards; a Spanish page needs the Spanish-speaking
    countries' own categories (benjamín, alevín, infantil) and fútbol 7 / 8 sizes, so it is a separate page to write, not a translation. */
 ['age-group-guides',/^\/learn\/soccer-age-groups\/u\d+$/],
 /* Dec 4 2026 (seo-pages-dec4): the 7 explain pages (lib/site/explainPages.ts) are English-only for now; Spanish twins of futsal
    positions and field markings are on the next list (written for Spanish speakers, regional words), not translations. */
 ['explain-pages-dec4',/^\/learn\/soccer-rules\/(soccer-field-markings|goalkeeper-rules|referee-signals)$|^\/learn\/soccer-positions\/(futsal-positions|types-of-(midfielders|defenders|forwards))$/],
];
export const esPendingFamily=(path:string)=>ES_PENDING.find(([,re])=>re.test(path))?.[0]??null;
