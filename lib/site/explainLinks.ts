/**
 * Links INTO the Dec 4 2026 explain pages (lib/site/explainPages.ts) from related pages that are NOT protected and have well under
 * 200 Google impressions (owner rule, Dec 1 2026; the Dec 3 and Dec 4 SEO logs). Merged into the "Keep reading" gap-guide group by
 * lib/site/mesh.ts gapInLinks, after the gap-page and age-guide links. English only: the explain pages have no Spanish twin yet.
 * Left out on purpose (200+ impressions, or on the protected list): penalty-area, goal-area, goal-kick, handball, offside, two-v-one,
 * pivot, false-nine, center-back, central-midfielder, defensive-midfielder, striker-vs-winger, abbreviations, futsal-rules, the hubs.
 */
type In={path:string;en:readonly [string,string];es:readonly [string,string]};
const E=(path:string,name:string,line:string):In=>({path,en:[name,line],es:[name,line]});
const R='/learn/soccer-rules',P='/learn/soccer-positions',F='/learn/soccer-formations',T='/learn/soccer-terms',Q='/learn/quizzes';
const MARK=E(`${R}/soccer-field-markings`,'Soccer field markings','Every line, circle and box, drawn to scale');
const KEEP=E(`${R}/goalkeeper-rules`,'Goalkeeper rules','Hands, the eight seconds and the back pass');
const SIGN=E(`${R}/referee-signals`,'Referee signals','What each arm and flag means, drawn');
const FUT=E(`${P}/futsal-positions`,'Futsal positions','Goalkeeper, fixo, alas and pivot on a court');
const MID=E(`${P}/types-of-midfielders`,'Types of midfielders','CDM, CM, CAM, wide and box-to-box');
const DEF=E(`${P}/types-of-defenders`,'Types of defenders','Center backs, fullbacks, wingbacks, the sweeper');
const FWD=E(`${P}/types-of-forwards`,'Types of forwards','Striker, wingers, second striker, false 9');
export const EXPLAIN_INLINKS:Readonly<Record<string,readonly In[]>>={
 [`${R}/kick-off`]:[MARK,SIGN],[`${R}/corner-kick`]:[MARK,SIGN],[`${R}/throw-in`]:[SIGN,MARK],[`${R}/penalty-kick`]:[KEEP,MARK],
 [`${R}/drop-ball`]:[SIGN],[`${R}/advantage`]:[SIGN],[`${R}/build-out-line`]:[KEEP,MARK],
 ['/learn/soccer-field-size-by-age']:[MARK],['/tools/youth-soccer-field-size-guide']:[MARK],
 [`${P}/goalkeeper`]:[KEEP],[`${Q}/goalkeeper-rules-quiz`]:[KEEP],[`${Q}/back-pass-rule-quiz`]:[KEEP],[`${Q}/handball-quiz`]:[KEEP,SIGN],[`${Q}/offside-quiz`]:[SIGN],
 [`${R}/futsal-vs-soccer`]:[FUT],[`${F}/futsal-2-2`]:[FUT],[`${F}/futsal-3-1`]:[FUT],[`${F}/futsal-1-2-1-diamond`]:[FUT],['/tools/futsal-lineup-builder']:[FUT],[`${Q}/futsal-rules-quiz`]:[FUT],
 [`${P}/attacking-midfielder`]:[MID,FWD],[`${T}/box-to-box`]:[MID],[`${F}/4-3-3-vs-4-4-2`]:[MID,FWD],[`${F}/11v11-4-2-3-1`]:[MID],[`${F}/11v11-4-3-3`]:[FWD,MID],
 [`${P}/fullback`]:[DEF],[`${P}/wingback`]:[DEF],[`${P}/fullback-vs-wingback`]:[DEF],[`${F}/11v11-3-5-2`]:[DEF],[`${T}/goal-side`]:[DEF],[`${T}/cover`]:[DEF],
 [`${P}/striker`]:[FWD],[`${P}/winger`]:[FWD,MID],[`${F}/11v11-4-4-2`]:[FWD,DEF],[`${Q}/soccer-positions-quiz`]:[MID,DEF,FWD],
};
