/**
 * Which English pages have a Brazilian Portuguese (pt-BR) counterpart: the pt-BR SEO pilot (owner, Dec 20 2026: "do the portuguese";
 * docs/i18n/PT-PILOT.md). Plain data with NO imports, like lib/i18n/esPaths.ts: the language switch (components/site/LangSwitch.tsx),
 * lib/site/seo.ts (hreflang on English pages) and the sitemaps read it without pulling the translations in. Same URL rule as the
 * Spanish section: `/pt` + the English path, English slugs kept. tests/pt-pages.cjs checks this list against lib/i18n/pt/*.
 * The pilot = the pages that already earn the most in search (Search Console, 28 days to Dec 19 2026) and teach the game.
 */
export const PT_PREFIX='/pt';
/** hreflang code of the pt pages (Brazil) */
export const PT_LANG='pt-BR';
const R='/learn/soccer-rules',T='/learn/soccer-terms',P='/learn/soccer-positions';
export const PT_RULE_SLUGS=['offside','handball','yellow-and-red-cards','back-pass-rule','substitutions-and-game-length'] as const;
export const PT_TERM_SLUGS=['two-v-one','through-ball','dribble','yellow-card','red-card','own-goal','penalty-area','goal-area','penalty-shoot-out'] as const;
export const PT_POSITION_SLUGS=['goalkeeper','center-back','fullback','defensive-midfielder','central-midfielder','winger','striker'] as const;
/** The two size charts (lib/site/sizes.ts CHARTS; words in lib/i18n/pt/charts.ts). */
export const PT_CHART_PAGES:readonly string[]=['/learn/soccer-ball-size-by-age','/learn/soccer-field-size-by-age'];
export const PT_PAGES:readonly string[]=[P,...PT_POSITION_SLUGS.map(s=>`${P}/${s}`),...PT_RULE_SLUGS.map(s=>`${R}/${s}`),...PT_TERM_SLUGS.map(s=>`${T}/${s}`),...PT_CHART_PAGES];
const SET=new Set(PT_PAGES);
export const hasPt=(enPath:string)=>SET.has(enPath);
export const toPt=(enPath:string)=>PT_PREFIX+enPath;
/** /pt/learn/x -> /learn/x (null when the path is not a pt one, or is not a pt page) */
export const ptToEn=(ptPath:string):string|null=>{if(!ptPath.startsWith(PT_PREFIX+'/'))return null;const rest=ptPath.slice(PT_PREFIX.length);return SET.has(rest)?rest:null;};
