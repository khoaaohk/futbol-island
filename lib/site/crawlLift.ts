/**
 * Crawl lift (SEO, Dec 1 2026; on-site SEO owned by us, owner's hand-over). Search Console's Page indexing report (Nov 26 2026)
 * listed 138 URLs as "Discovered - currently not indexed", 108 of them English (the list below, read from the report's table on
 * Dec 1). Every one of them was already in the sitemap, linked from its section hub and from 3 or more other pages, so they were
 * not orphans: they were linked only from pages Google itself rarely visits (fish from fish, drills from drills). The fix is
 * links from the pages Google already shows in search (STRONG_PAGES: 100+ impressions, Nov 9-29 2026), chosen by topic:
 *  - a target that is a mesh page (lib/site/mesh.ts) takes the strong mesh pages closest to it (the mesh's own similarity);
 *  - any other target names its strong neighbours in CRAWL_NEAR (by hand, with its English and Spanish anchor text).
 * lib/site/mesh.ts liftLinks() assigns LIFT_PER_TARGET strong pages to each target, at most LIFT_PER_SOURCE per strong page, and
 * withMesh() shows them first in the strong page's "Keep reading" grid (group `crawl-lift`), on its Spanish twin too.
 *  - a mesh target whose closest strong pages share only an age or a team size (similarity under LIFT_MIN_SCORE) names its
 *    strong neighbours in CRAWL_NEAR too (near only, no anchor text: it keeps its mesh name).
 * Left out on purpose: the 28 fish pages and the /fish hub (no football page is a fair neighbour; they keep their hub and fish
 * links) and the 8 lesson pages (app screens, not search pages: Dec 1 analysis section 8). Re-read the report every few weeks:
 * a target that is now indexed can leave the list, and the strong list can grow.
 */
export const CRAWL_DISCOVERED_EN:readonly string[]=[
 /* ordered by the live in-link count measured on Dec 1 (fewest first), so the weakest pages pick their strong pages first */
 '/tools/soccer-field-diagrams/blank-9v9-soccer-field','/tools/soccer-field-diagrams/blank-futsal-court',
 '/tools/soccer-field-diagrams/11v11-soccer-formations-cheat-sheet','/tools/soccer-field-diagrams/7v7-soccer-formations-cheat-sheet',
 '/tools/soccer-field-diagrams/9v9-soccer-formations-cheat-sheet','/tools/soccer-field-diagrams/futsal-formations-cheat-sheet',
 '/tools/soccer-field-diagrams/soccer-positions-and-numbers','/tools/7v7-substitution-rotation','/books/lukaku','/books/vandijk',
 '/learn/quizzes/7v7-soccer-rules-quiz','/videos/futbol-island-match-formats','/books/debruyne','/cards/coaches',
 '/exhibits/ball-curve','/exhibits/first-international-1872','/exhibits/formations-history','/cards/women','/exhibits/telstar-1970',
 '/tools/youth-soccer-stats-tracker','/cards/wingers','/exhibits/boots','/learn/quizzes/soccer-positions-by-number-quiz',
 '/learn/soccer-drills/goalkeeper-catching-w-and-basket','/exhibits/shirts','/learn/soccer-drills/dribble-tag',
 '/learn/soccer-formations/futsal-1-2-1-diamond','/tools/futsal-lineup-builder','/learn/soccer-formations/futsal-3-1',
 '/learn/soccer-drills/goalkeeper-distribution','/learn/soccer-positions/wingback','/learn/soccer-drills/goalkeeper-angles',
 '/learn/soccer-drills/world-cup-shooting-game','/learn/soccer-drills/build-out-game','/learn/soccer-drills/crossing-and-finishing',
 '/learn/soccer-drills/dribble-and-shoot','/learn/soccer-drills/follow-the-shot','/learn/soccer-drills/four-goal-game',
 '/learn/soccer-drills/gates-dribbling','/learn/soccer-drills/numbers-game','/learn/soccer-drills/one-v-one-two-goals',
 '/learn/soccer-drills/pressure-and-cover-2v2','/learn/soccer-drills/receive-across-the-body','/learn/soccer-drills/receive-and-turn',
 '/learn/soccer-drills/rondo-3v1','/learn/soccer-drills/shoulder-check-colors','/learn/soccer-drills/thigh-and-chest-control',
 '/learn/soccer-drills/toe-taps-and-foundations','/learn/soccer-drills/triangle-passing','/learn/soccer-drills/turn-and-go',
 '/learn/soccer-formations/11v11-3-5-2','/learn/soccer-formations/11v11-4-2-3-1','/learn/soccer-formations/11v11-4-4-2',
 '/learn/soccer-formations/7v7-3-1-2','/learn/soccer-formations/9v9-3-1-3-1','/learn/soccer-formations/9v9-4-3-1',
 '/learn/soccer-positions/attacking-midfielder','/learn/soccer-positions/fullback','/learn/soccer-positions/winger',
 '/learn/soccer-practice-plans/u10-1v1-practice-plan','/learn/soccer-practice-plans/u8-dribbling-practice-plan',
 '/learn/soccer-rules/advantage','/learn/soccer-rules/corner-kick','/learn/soccer-rules/drop-ball','/learn/soccer-rules/kick-off',
 '/learn/soccer-terms/assist','/learn/soccer-terms/cross','/learn/soccer-terms/goal-side','/learn/soccer-terms/marking',
 '/learn/soccer-terms/set-piece','/learn/soccer-terms/tackle',
 /* in the report but left out of the lift (see above): kept here so the list stays the report's own */
 '/fish','/fish/albacore','/fish/bigeye-tuna','/fish/black-scabbardfish','/fish/blacktip','/fish/blue-shark','/fish/bull-shark',
 '/fish/coconut-crab','/fish/coelacanth','/fish/dusky-shark','/fish/greenland-shark','/fish/hammerhead','/fish/mako','/fish/moray',
 '/fish/oarfish','/fish/ocean-sunfish','/fish/oceanic-whitetip','/fish/patagonian-toothfish','/fish/reef-shark','/fish/reef-squid',
 '/fish/sand-tiger','/fish/seahorse','/fish/shark','/fish/sixgill-shark','/fish/spider-crab','/fish/swordfish','/fish/thresher',
 '/fish/tiger-shark','/fish/zebra-shark',
 '/learn/lessons/expf_cornercutback','/learn/lessons/expf_defendcorner','/learn/lessons/expf_pressreturn','/learn/lessons/expf_replacepivot',
 '/learn/lessons/gapf_farpostdefense','/learn/lessons/next9_singleholder','/learn/lessons/trn_9_recover','/learn/lessons/trn_f_firstpass',
];
export const LIFT_SKIP=(p:string)=>p==='/fish'||p.startsWith('/fish/')||p.startsWith('/learn/lessons/');
/** English pages with 100+ Google impressions, Nov 9-29 2026 (Dec 1 analysis, sections 3, 4 and 8), that render a "Keep reading"
 *  grid through withMesh. The pages that give the links. */
export const STRONG_PAGES:readonly string[]=[
 '/learn/soccer-rules/yellow-and-red-cards','/learn/soccer-terms/red-card','/learn/soccer-positions/abbreviations','/learn/soccer-terms/own-goal',
 '/learn/soccer-terms/goal-area','/learn/soccer-rules/back-pass-rule','/learn/soccer-terms/yellow-card','/learn/soccer-positions/striker-vs-winger',
 '/learn/soccer-terms/clearance','/learn/soccer-rules/fouls-and-free-kicks','/learn/soccer-terms/cutback','/learn/soccer-positions/defensive-midfielder',
 '/learn/soccer-rules/heading-rules-for-kids','/learn/soccer-positions/central-midfielder','/learn/soccer-rules/substitutions-and-game-length',
 '/learn/soccer-terms/jockeying','/learn/soccer-terms/weak-foot','/learn/soccer-terms/possession','/learn/soccer-rules/futsal-rules',
 '/learn/soccer-terms/through-ball','/learn/soccer-terms/false-nine','/learn/soccer-terms/extra-time','/learn/soccer-terms/far-post',
 '/learn/soccer-terms/pivot','/learn/soccer-terms/stoppage-time','/learn/soccer-terms/near-post','/learn/soccer-terms/half-volley',
 '/learn/soccer-terms/shielding','/learn/soccer-terms/dummy','/learn/soccer-terms/hat-trick','/learn/soccer-rules/futsal-vs-soccer',
 '/learn/soccer-terms/types-of-dribbling','/learn/soccer-terms/two-v-one',
];
/** `en` / `es` only for a non-mesh target (a mesh target keeps its mesh name); `near` is tried before the mesh's own picks. */
export type NearTarget={near:readonly string[];en?:string;es?:string};
const T='/learn/soccer-terms/',R='/learn/soccer-rules/',P='/learn/soccer-positions/';
/** The non-mesh targets: their strong neighbours (best first) and their anchor text, English and Spanish. */
export const CRAWL_NEAR:Readonly<Record<string,NearTarget>>={
 '/tools/soccer-field-diagrams/blank-9v9-soccer-field':{near:[R+'substitutions-and-game-length',T+'goal-area'],en:'Blank 9v9 soccer field to print',es:'Cancha de fútbol 9v9 en blanco para imprimir'},
 '/tools/soccer-field-diagrams/blank-futsal-court':{near:[R+'futsal-rules',R+'futsal-vs-soccer',T+'pivot'],en:'Blank futsal court to print',es:'Cancha de futsal en blanco para imprimir'},
 '/tools/soccer-field-diagrams/11v11-soccer-formations-cheat-sheet':{near:[T+'false-nine',P+'defensive-midfielder',P+'central-midfielder'],en:'11v11 soccer formations cheat sheet',es:'Hoja de formaciones de fútbol 11v11'},
 '/tools/soccer-field-diagrams/7v7-soccer-formations-cheat-sheet':{near:[R+'substitutions-and-game-length',P+'abbreviations'],en:'7v7 soccer formations cheat sheet',es:'Hoja de formaciones de fútbol 7v7'},
 '/tools/soccer-field-diagrams/9v9-soccer-formations-cheat-sheet':{near:[P+'central-midfielder',P+'striker-vs-winger'],en:'9v9 soccer formations cheat sheet',es:'Hoja de formaciones de fútbol 9v9'},
 '/tools/soccer-field-diagrams/futsal-formations-cheat-sheet':{near:[T+'pivot',R+'futsal-vs-soccer',R+'futsal-rules'],en:'Futsal formations cheat sheet',es:'Hoja de formaciones de futsal'},
 '/tools/soccer-field-diagrams/soccer-positions-and-numbers':{near:[P+'abbreviations',P+'defensive-midfielder'],en:'Soccer positions and numbers chart',es:'Cuadro de posiciones y números'},
 '/tools/7v7-substitution-rotation':{near:[R+'substitutions-and-game-length',T+'stoppage-time'],en:'7v7 substitution rotation for fair minutes',es:'Rotación de cambios 7v7 con minutos justos'},
 '/books/lukaku':{near:[T+'hat-trick',T+'shielding'],en:'Romelu Lukaku: a pop-up book',es:'Romelu Lukaku: un libro pop-up'},
 '/books/vandijk':{near:[T+'clearance',T+'jockeying',R+'heading-rules-for-kids'],en:'Virgil van Dijk: a pop-up book',es:'Virgil van Dijk: un libro pop-up'},
 '/books/debruyne':{near:[T+'through-ball',P+'central-midfielder'],en:'Kevin De Bruyne: a pop-up book',es:'Kevin De Bruyne: un libro pop-up'},
 '/learn/quizzes/7v7-soccer-rules-quiz':{near:[R+'back-pass-rule',R+'fouls-and-free-kicks',R+'substitutions-and-game-length'],en:'7v7 soccer rules quiz',es:'Quiz de reglas del fútbol 7v7'},
 '/learn/quizzes/soccer-positions-by-number-quiz':{near:[P+'abbreviations',P+'defensive-midfielder'],en:'Soccer positions by number quiz',es:'Quiz de posiciones por número'},
 '/videos/futbol-island-match-formats':{near:[R+'futsal-vs-soccer',R+'substitutions-and-game-length'],en:'Video: 7v7, 9v9, 11v11, futsal and beach matches',es:''},
 '/cards/coaches':{near:[T+'false-nine',T+'possession'],en:'Famous football coaches',es:''},
 '/cards/women':{near:[T+'hat-trick',T+'own-goal'],en:'Women’s football legends',es:''},
 '/cards/wingers':{near:[P+'striker-vs-winger',T+'cutback'],en:'Famous wingers',es:''},
 '/exhibits/ball-curve':{near:[R+'fouls-and-free-kicks',T+'half-volley'],en:'Why a spinning ball curves',es:''},
 '/exhibits/first-international-1872':{near:[T+'two-v-one',T+'dummy'],en:'The first international match, 1872',es:''},
 '/exhibits/formations-history':{near:[T+'false-nine',P+'central-midfielder'],en:'Soccer formations through time',es:''},
 '/exhibits/telstar-1970':{near:[T+'half-volley',T+'weak-foot'],en:'The Telstar, the 1970 World Cup ball',es:''},
 '/exhibits/boots':{near:[T+'weak-foot',T+'types-of-dribbling'],en:'Football boots through time',es:''},
 '/exhibits/shirts':{near:[P+'abbreviations',P+'striker-vs-winger'],en:'Shirt numbers and team colours',es:''},
 '/tools/youth-soccer-stats-tracker':{near:[T+'hat-trick',T+'own-goal'],en:'Youth soccer stats tracker: goals and assists',es:'Registro de estadísticas: goles y asistencias'},
 '/tools/futsal-lineup-builder':{near:[R+'futsal-rules',T+'pivot'],en:'Futsal lineup builder',es:'Creador de alineaciones de futsal'},
 /* mesh targets with no close strong page (Dec 1): hand-picked strong neighbours, best first */
 '/learn/soccer-drills/goalkeeper-catching-w-and-basket':{near:[R+'back-pass-rule',T+'own-goal']},
 '/learn/soccer-drills/dribble-tag':{near:[T+'types-of-dribbling',T+'shielding']},
 '/learn/soccer-positions/wingback':{near:[P+'striker-vs-winger',T+'cutback']},
 '/learn/soccer-drills/follow-the-shot':{near:[T+'near-post',T+'far-post']},
 '/learn/soccer-drills/gates-dribbling':{near:[T+'types-of-dribbling',T+'dummy']},
 '/learn/soccer-drills/numbers-game':{near:[T+'types-of-dribbling',T+'two-v-one',T+'dummy']},/* Dec 27 2026: named, because a new title on a strong page moved the automatic pick */
 '/learn/soccer-drills/pressure-and-cover-2v2':{near:[T+'jockeying',T+'two-v-one']},
 '/learn/soccer-drills/rondo-3v1':{near:[T+'possession',T+'two-v-one']},
 '/learn/soccer-drills/shoulder-check-colors':{near:[T+'possession',T+'through-ball']},
 '/learn/soccer-drills/toe-taps-and-foundations':{near:[T+'types-of-dribbling',T+'weak-foot']},
 '/learn/soccer-drills/turn-and-go':{near:[T+'shielding',T+'pivot']},
 '/learn/soccer-formations/11v11-3-5-2':{near:[T+'false-nine',P+'striker-vs-winger']},
 '/learn/soccer-formations/11v11-4-4-2':{near:[T+'false-nine',P+'central-midfielder']},
 '/learn/soccer-formations/7v7-3-1-2':{near:[R+'substitutions-and-game-length',P+'central-midfielder']},
 '/learn/soccer-formations/9v9-3-1-3-1':{near:[P+'defensive-midfielder',P+'central-midfielder',P+'abbreviations']},
 '/learn/soccer-formations/9v9-4-3-1':{near:[P+'central-midfielder',P+'defensive-midfielder',P+'abbreviations']},
 '/learn/soccer-positions/attacking-midfielder':{near:[P+'abbreviations',T+'through-ball',T+'dummy']},
 '/learn/soccer-practice-plans/u8-dribbling-practice-plan':{near:[T+'types-of-dribbling',T+'weak-foot']},
};
export const LIFT_PER_TARGET=2,LIFT_PER_SOURCE=6;
