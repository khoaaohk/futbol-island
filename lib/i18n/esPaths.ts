/**
 * Which English pages have a Spanish counterpart (Spanish round 1, Nov 15 2026; docs/i18n/HANDOFF.md). Plain data with no imports,
 * so the language switch (components/site/LangSwitch.tsx, a client island) and lib/site/seo.ts (hreflang on English pages) can
 * use it without pulling the translations in. URL strategy: the Spanish page is `/es` + the English path, English slugs kept
 * (1:1 mapping, no slug table to keep in sync); `/` -> `/es`. tests/es-pages.cjs checks this list against the Spanish data
 * (lib/i18n/es/registry.ts): a page listed here must render, and every translated record must be listed.
 */
import {LESSON_TABLE} from '../analytics/learningIds.generated';/* plain generated data, no imports */
import {PT_LANG,hasPt,toPt} from './ptPaths';/* plain data, no imports (pt-BR pilot, Dec 21 2026) */
export const ES_PREFIX='/es';
const R='/learn/soccer-rules',T='/learn/soccer-terms',P='/learn/soccer-positions';
export const ES_RULE_SLUGS=['offside','throw-in','goal-kick','corner-kick','handball','fouls-and-free-kicks','penalty-kick','yellow-and-red-cards','back-pass-rule','build-out-line','kick-off','drop-ball','advantage','substitutions-and-game-length','heading-rules-for-kids','futsal-rules'] as const;
export const ES_TERM_SLUGS=['give-and-go','third-man-run','overlap','through-ball','switching-play','two-v-one','cutback','cross','first-touch','pressing','marking','goal-side','tackle','counterattack','set-piece','free-kick-wall','nutmeg','clean-sheet','hat-trick','yellow-card','red-card','dribble','shielding','volley','half-volley','square-pass','man-on','overload','underlap','far-post','offside-trap','jockeying','cover','clearance','build-up','false-nine','sweeper-keeper','box-to-box','assist','brace','own-goal','header','weak-foot','one-touch','scanning','support','possession','width','step-over','dummy','chip','tap-in','near-post','low-block','high-line','pivot','penalty-area','goal-area','stoppage-time','extra-time','penalty-shoot-out'] as const;
export const ES_POSITION_SLUGS=['goalkeeper','center-back','fullback','wingback','defensive-midfielder','central-midfielder','attacking-midfielder','winger','striker'] as const;
export const ES_FORMATION_SLUGS=['7v7-2-3-1','7v7-3-2-1','7v7-2-2-2','7v7-3-1-2','8v8-3-3-1','8v8-3-2-2','8v8-2-3-2','9v9-3-2-3','9v9-3-3-2','9v9-2-3-2-1','9v9-3-1-3-1','9v9-4-3-1','11v11-4-3-3','11v11-4-4-2','11v11-4-2-3-1','11v11-3-5-2','futsal-2-2','futsal-1-2-1-diamond','futsal-3-1'] as const;
const F='/learn/soccer-formations';
/** Round 2: the formations family (hub, pages, the three format guides) and the three comparison pages. */
const ROUND2=[F,...ES_FORMATION_SLUGS.map(s=>`${F}/${s}`),'/learn/7v7-soccer-formations','/learn/8v8-soccer-formations','/learn/9v9-soccer-formations','/learn/11v11-soccer-formations',
 `${P}/fullback-vs-wingback`,`${P}/striker-vs-winger`,`${F}/4-3-3-vs-4-4-2`];
/** Round C (Nov 16 2026): the drills family (hub, 10 age/skill guides, 46 drills) and the practice plans (hub, 12 plans). */
const D='/learn/soccer-drills',PL='/learn/soccer-practice-plans';
export const ES_DRILL_SLUGS=['u6','u8','u10','u12','at-home','passing','dribbling','shooting','first-touch','goalkeeper','defending','toe-taps-and-foundations','cone-weave-dribbling','gates-dribbling','red-light-green-light','sharks-and-minnows','pirates-and-treasure','turn-and-go','knockout','dribble-tag','simon-says-soccer','clean-your-room','throw-in-game','wall-passing','receive-across-the-body','first-touch-gates','thigh-and-chest-control','receive-and-turn','partner-passing-through-gates','give-and-go','triangle-passing','rondo-3v1','rondo-4v2','three-team-keep-away','dribble-and-shoot','world-cup-shooting-game','two-v-one-to-goal','crossing-and-finishing','lay-off-and-shoot','follow-the-shot','one-v-one-to-end-zones','one-v-one-two-goals','numbers-game','one-v-one-defending','recover-goal-side','pressure-and-cover-2v2','shoulder-check-colors','busy-square-dribbling','three-v-three-game','four-goal-game','end-zone-game','three-v-two-to-goal','build-out-game','goalkeeper-footwork-and-set','goalkeeper-catching-w-and-basket','goalkeeper-distribution','goalkeeper-angles'] as const;
export const ES_PLAN_SLUGS=['u6-first-practice','u6-dribbling-practice-plan','u6-shooting-practice-plan','u8-first-practice','u8-dribbling-practice-plan','u8-passing-practice-plan','u10-first-practice','u10-passing-practice-plan','u10-1v1-practice-plan','u12-first-practice','u12-possession-practice-plan','u12-finishing-practice-plan'] as const;
const ROUNDC=[D,...ES_DRILL_SLUGS.map(s=>`${D}/${s}`),PL,...ES_PLAN_SLUGS.map(s=>`${PL}/${s}`)];
/** Round D (Nov 16 2026): the lessons index and the 96 lesson pages; the lesson/guide hubs and charts; the tools. */
export const ES_LESSON_PAGES:readonly string[]=['/learn/lessons',...LESSON_TABLE.map(([,id])=>`/learn/lessons/${id}`)];
export const ES_HUB_PAGES:readonly string[]=['/learn/football-rules-for-kids','/learn/soccer-quiz-for-kids','/learn/passing-and-support','/learn/futsal-for-kids','/learn/7v7-9v9-11v11',
 '/learn/soccer-ball-size-by-age','/learn/soccer-field-size-by-age','/learn/soccer-age-groups','/safe-football-game-for-kids'];
export const ES_TOOL_PAGES:readonly string[]=['/tools','/tools/soccer-lineup-builder','/tools/7v7-lineup-builder','/tools/8v8-lineup-builder','/tools/9v9-lineup-builder','/tools/11v11-lineup-builder','/tools/futsal-lineup-builder','/tools/soccer-playing-time-calculator','/tools/7v7-substitution-rotation','/tools/9v9-substitution-rotation','/tools/soccer-field-diagrams',...['blank-7v7-soccer-field','blank-9v9-soccer-field','blank-11v11-soccer-field','blank-futsal-court','7v7-soccer-formations-cheat-sheet','9v9-soccer-formations-cheat-sheet','11v11-soccer-formations-cheat-sheet','futsal-formations-cheat-sheet','soccer-positions-and-numbers'].map(s=>`/tools/soccer-field-diagrams/${s}`),'/tools/soccer-scanning-trainer','/tools/soccer-tactics-board',/* Nov 22 2026 */'/tools/soccer-match-timer','/tools/soccer-tournament-schedule-maker','/tools/soccer-beep-test',
 /* Nov 22 2026, second batch */'/tools/soccer-team-name-generator','/tools/soccer-practice-plan-generator','/tools/youth-soccer-field-size-guide','/tools/soccer-juggling-challenge','/tools/youth-soccer-stats-tracker'];
/** Round E (Nov 22 2026): the arcade game pages (hub + one page per listed game, lib/site/games.ts GAME_PAGES order) and the
    pop-up book pages (hub + one page per player book, lib/site/books.ts BUILT_BOOKS); words in lib/i18n/es/{games,books}/. */
export const ES_GAME_SLUGS=['soccer-swipe-game','soccer-snake-game','soccer-runner-game','soccer-tennis-game','soccer-pinball','soccer-passing-puzzle-game','air-hockey-soccer-game','soccer-block-puzzle-game','soccer-merge-game','soccer-ball-rolling-puzzle-game','soccer-shooting-game','soccer-juggling-game','soccer-target-game','soccer-free-kick-game','soccer-golf-game'] as const;
export const ES_BOOK_IDS=['messi','falcao','marta','maldini','zidane','ronaldinho','pele','cruyff','modric','cristiano','iniesta','vardy','salah','kane','putellas','bronze','kerr','buffon','eriksen','debruyne','ibrahimovic','lukaku','rashford','ronaldo','garrincha','davies','eusebio','weah','drogba','mane','saka','hegerberg','cafu','nadim','kante','oshoala','caicedo','vinicius','son','earps','griezmann','vandijk','hamm','sawa','cech','mahrez','sinclair','morgan','renard','howard','wright','baggio','formiga','milla','dzeko','bale'] as const;
const ROUNDE=['/games',...ES_GAME_SLUGS.map(s=>`/games/${s}`),'/books',...ES_BOOK_IDS.map(id=>`/books/${id}`)];
/** The quiz pages (Nov 23 2026; lib/site/quizzes.ts): the hub and each quiz have Spanish slugs (ES_SLUGS below), because Spanish
    searches are "preguntas de fútbol" and "quiz del fuera de juego", not "offside quiz". English quiz slug -> Spanish slug. */
export const ES_QUIZ_HUB='/learn/preguntas-de-futbol';
export const ES_QUIZ_SLUGS:Readonly<Record<string,string>>={'soccer-rules-quiz':'quiz-de-reglas-del-futbol','offside-quiz':'quiz-del-fuera-de-juego',
 'fouls-and-cards-quiz':'quiz-de-faltas-y-tarjetas','soccer-positions-quiz':'quiz-de-posiciones-del-futbol','soccer-positions-by-number-quiz':'quiz-de-numeros-de-las-posiciones',
 'penalty-kick-quiz':'quiz-del-penal','soccer-terms-quiz':'quiz-de-terminos-del-futbol','futsal-rules-quiz':'quiz-de-reglas-del-futsal',
 '7v7-soccer-rules-quiz':'quiz-de-reglas-del-futbol-7','world-cup-quiz':'quiz-del-mundial',
 /* Nov 23 2026: more quizzes (lib/site/quizBank2.ts) */'goalkeeper-rules-quiz':'quiz-de-reglas-del-portero','throw-in-quiz':'quiz-del-saque-de-banda',
 'corner-kick-and-goal-kick-quiz':'quiz-del-corner-y-el-saque-de-meta','free-kick-quiz':'quiz-de-tiros-libres','9v9-soccer-rules-quiz':'quiz-de-reglas-del-futbol-9',
 'soccer-field-and-ball-size-quiz':'quiz-de-tamano-de-cancha-y-balon','soccer-formations-quiz':'quiz-de-formaciones-de-futbol','attacking-tactics-quiz':'quiz-de-tactica-de-ataque',
 'defending-tactics-quiz':'quiz-de-tactica-de-defensa','soccer-skills-terms-quiz':'quiz-de-habilidades-del-futbol','famous-soccer-players-quiz':'quiz-de-futbolistas-famosos',
 'womens-world-cup-quiz':'quiz-del-mundial-femenino',
 /* Dec 1 2026, SEO part 2 */'handball-quiz':'quiz-de-la-mano','back-pass-rule-quiz':'quiz-del-pase-atras','build-out-line-quiz':'quiz-de-la-linea-de-salida','heading-rules-quiz':'quiz-del-cabeceo'};
const QZ='/learn/quizzes';
export const ES_QUIZ_PAGES:readonly string[]=[QZ,...Object.keys(ES_QUIZ_SLUGS).map(s=>`${QZ}/${s}`)];
/** The skill-moves library (Nov 26 2026; lib/site/skillMovePages.ts, words in lib/i18n/es/skillMoves.ts): the hub and each move
    with a Spanish record. Kept as plain slugs here (no imports); tests/skill-move-pages.cjs checks it against both data files. */
export const ES_MOVE_SLUGS=['cruyff-turn','step-over','drag-back','inside-cut','body-feint','scissors','fake-shot','nutmeg','outside-cut','croqueta','roulette','elastico',
 'laces-keep-ups','toe-flick-up','thigh-keep-ups','around-the-world','alternating-keep-ups','foot-thigh-ladder','toe-stall','toe-bounce','crossover','heel-flick-up'] as const;
const MV='/learn/soccer-skill-moves';
export const ES_MOVE_PAGES:readonly string[]=[MV,...ES_MOVE_SLUGS.map(s=>`${MV}/${s}`)];
/** English paths with a Spanish page. */
/** Nov 20 2026: the Library (lib/site/library.ts), the hub of hubs. */
export const ES_LIBRARY='/library';
/** Nov 26 2026 (SEO lift + visual pass): the gap pages (lib/site/gapPages.ts), each with a Spanish slug for the Spanish search. */
export const ES_GAP_SLUGS:Readonly<Record<string,string>>={
 /* Dec 17 2026 (SEO batch 1) */'/learn/soccer-rules/football-tennis-rules':'/learn/soccer-rules/reglas-del-futbol-tenis',
 /* Dec 5 2026 (question pages, lib/site/askPages.ts) */'/learn/soccer-rules/direct-vs-indirect-free-kick':'/learn/soccer-rules/tiro-libre-directo-e-indirecto','/learn/soccer-rules/can-you-score-directly':'/learn/soccer-rules/se-puede-marcar-directo','/learn/soccer-rules/how-to-explain-offside':'/learn/soccer-rules/como-explicar-el-fuera-de-juego',
 '/learn/soccer-positions/soccer-positions-in-spanish':'/learn/soccer-positions/posiciones-de-futbol-en-ingles','/learn/soccer-age-groups/what-does-u-mean-in-soccer':'/learn/soccer-age-groups/que-significa-sub-en-futbol','/learn/soccer-terms/starting-lineup':'/learn/soccer-terms/once-inicial',
 /* Nov 27 2026 (ai-visibility) */'/learn/soccer-drills/soccer-warm-up-for-kids':'/learn/soccer-drills/calentamiento-de-futbol-para-ninos','/learn/soccer-positions/what-position-should-my-child-play':'/learn/soccer-positions/que-posicion-debe-jugar-mi-hijo','/learn/soccer-positions/abbreviations':'/learn/soccer-positions/abreviaturas',
 '/learn/soccer-drills/solo-soccer-drills':'/learn/soccer-drills/ejercicios-de-futbol-solo','/learn/soccer-rules/futsal-vs-soccer':'/learn/soccer-rules/futsal-vs-futbol',
 '/learn/soccer-terms/types-of-dribbling':'/learn/soccer-terms/tipos-de-regate','/learn/soccer-drills/teaching-kids-possession':'/learn/soccer-drills/ensenar-la-posesion'};
export const ES_PAGES:readonly string[]=['/',...Object.keys(ES_GAP_SLUGS),ES_LIBRARY,'/about','/about/how-we-check-facts',R,...ES_RULE_SLUGS.map(s=>`${R}/${s}`),T,...ES_TERM_SLUGS.map(s=>`${T}/${s}`),P,...ES_POSITION_SLUGS.map(s=>`${P}/${s}`),...ROUND2,...ES_LESSON_PAGES,...ES_HUB_PAGES,...ES_TOOL_PAGES,...ROUNDC,...ROUNDE,...ES_QUIZ_PAGES,...ES_MOVE_PAGES];
const SET=new Set(ES_PAGES);
export const hasEs=(enPath:string)=>SET.has(enPath);
/** Round 4D: the one exception to "English slug kept": a Spanish page with its own slug, because Spanish coaches search for
    "alineación fútbol 8", not "8v8 lineup builder". English path -> the Spanish path after /es. */
export const ES_SLUGS:Readonly<Record<string,string>>={'/tools/8v8-lineup-builder':'/tools/alineacion-futbol-8',
 /* round 4F: the fútbol 8 formation guide (the three formation pages keep the English-slug pattern of their family) */'/learn/8v8-soccer-formations':'/learn/formaciones-futbol-8',
 /* Nov 23 2026: the quiz hub and its quizzes */[QZ]:ES_QUIZ_HUB,...ES_GAP_SLUGS,...Object.fromEntries(Object.entries(ES_QUIZ_SLUGS).map(([en,es])=>[`${QZ}/${en}`,`${ES_QUIZ_HUB}/${es}`]))};
const ES_SLUGS_BACK:Readonly<Record<string,string>>=Object.fromEntries(Object.entries(ES_SLUGS).map(([en,es])=>[es,en]));
export const toEs=(enPath:string)=>enPath==='/'?ES_PREFIX:ES_PREFIX+(ES_SLUGS[enPath]??enPath);
/** The English path for what follows /es in a Spanish URL; null for an English slug whose Spanish page has its own slug
    (/es/tools/8v8-lineup-builder is not a page: /es/tools/alineacion-futbol-8 is). */
export const enOfEs=(suffix:string):string|null=>ES_SLUGS_BACK[suffix]??(ES_SLUGS[suffix]?null:suffix);
/** /es/learn/x -> /learn/x, /es -> / (null when the path is not a Spanish one). */
export const toEn=(esPath:string)=>{if(esPath===ES_PREFIX||esPath===ES_PREFIX+'/')return '/';if(!esPath.startsWith(ES_PREFIX+'/'))return null;const rest=esPath.slice(ES_PREFIX.length);return ES_SLUGS_BACK[rest]??rest;};
/** hreflang alternates for a page set, the same on every language version (x-default = English). Dec 21 2026 (pt-BR pilot,
    lib/i18n/ptPaths.ts): a page with a Brazilian Portuguese version also names `pt-BR`; es is named only where a Spanish page exists. */
export const languageAlternates=(enPath:string):Record<string,string>=>({en:enPath,...(SET.has(enPath)?{es:toEs(enPath)}:{}),...(hasPt(enPath)?{[PT_LANG]:toPt(enPath)}:{}),'x-default':enPath});
