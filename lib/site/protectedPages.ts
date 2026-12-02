/**
 * Protected pages (owner rule, Dec 1 2026: "only focus on pages that are not working for now, top pages, keep them since they are
 * working"). A page with 200+ Google impressions, or 5+ clicks, or a click rate of 3%+ on 30+ impressions (Nov 9-29 2026; owner's examples:
 * yellow and red cards, dribble, soccer age groups) keeps its title, description,
 * H1, intro, layout and sections: the SEO content passes (lib/site/crawlLift.ts lift sources, lib/site/termGames.ts game card,
 * lib/site/closeWins.ts sections) never edit it. It may still be linked TO. English and Spanish paths. Built from the Dec 1 analysis tables (the pages it lists with numbers) and the
 * coordinator's list; the full GSC page table was not on disk, so extend it with the evidence as it comes.
 */
export const PROTECTED_PAGES:ReadonlySet<string>=new Set([
 '/','/games','/play','/games/soccer-tennis-game','/es/tools/futsal-lineup-builder','/learn/quizzes/fouls-and-cards-quiz','/tools/soccer-scanning-trainer','/learn/soccer-positions','/learn/soccer-age-groups','/tools/soccer-playing-time-calculator','/books/griezmann','/fish/common-dab','/learn/soccer-rules/yellow-and-red-cards','/learn/soccer-rules/back-pass-rule','/learn/soccer-rules/fouls-and-free-kicks','/learn/soccer-rules/heading-rules-for-kids','/learn/soccer-rules/substitutions-and-game-length','/learn/soccer-rules/futsal-rules','/learn/soccer-terms/red-card','/learn/soccer-terms/yellow-card','/learn/soccer-terms/own-goal','/learn/soccer-terms/goal-area','/learn/soccer-terms/clearance','/learn/soccer-terms/cutback','/learn/soccer-terms/jockeying','/learn/soccer-terms/weak-foot','/learn/soccer-terms/possession','/learn/soccer-terms/through-ball','/learn/soccer-terms/false-nine','/learn/soccer-terms/extra-time','/learn/soccer-terms/far-post','/learn/soccer-terms/pivot','/learn/soccer-terms/stoppage-time','/learn/soccer-terms/dribble','/learn/soccer-terms/types-of-dribbling','/learn/soccer-terms/step-over','/learn/soccer-positions/abbreviations','/learn/soccer-positions/striker-vs-winger','/learn/soccer-positions/central-midfielder','/learn/soccer-positions/defensive-midfielder','/learn/soccer-drills/dribbling','/es/learn/soccer-positions/central-midfielder','/es/learn/soccer-terms/chip','/es/learn/soccer-terms/extra-time',
 // Dec 1 2026 unification: every protected page of the Desktop list (batch-2 reverts, the 7 morning retitles, by-name pages)
 '/learn/soccer-terms/man-on','/learn/soccer-terms/volley','/learn/soccer-terms/nutmeg','/learn/soccer-positions/center-back','/learn/soccer-terms/tap-in'
  // Dec 1 2026 seo-tools: the plan table's formation page and the tool pages AI assistants sent 5+ visits to (AI report Dec 1), plus pages next to the new sets
  ,'/books','/learn/soccer-formations/9v9-3-3-2','/tools/soccer-field-diagrams','/tools/soccer-tactics-board','/tools/soccer-lineup-builder','/tools/11v11-lineup-builder','/es/tools/soccer-playing-time-calculator','/learn/soccer-rules/handball','/learn/soccer-rules/offside','/learn/quizzes/penalty-kick-quiz'
]);
export const isProtected=(path:string)=>PROTECTED_PAGES.has(path.split('#')[0]);
