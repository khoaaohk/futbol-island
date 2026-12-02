/**
 * Links INTO the Dec 1 2026 "specific" pages (lib/site/agePages.ts) from related pages that are NOT on the protected list
 * (owner rule, Dec 1 2026: pages with 200+ impressions, 5+ clicks or a 3 % click rate on 30+ impressions are left untouched).
 * Merged into the "Keep reading" gap-guide group by lib/site/mesh.ts gapInLinks. English only: the age guides have no Spanish twin.
 * Each source page links the one age guide that plays its own game (its drills, practice plans or formations).
 */
type In={path:string;en:readonly [string,string];es:readonly [string,string]};
const G=(u:'u8'|'u10'|'u12'|'u14',name:string,line:string):In=>({path:`/learn/soccer-age-groups/${u}`,en:[name,line],es:[name,line]});
const U8=G('u8','U8 soccer guide (U6 to U8)','4v4 rules, field size, ball and positions for this age');
const U10=G('u10','U10 soccer guide (U9 and U10)','7v7 rules, field size, build-out line and positions');
const U12=G('u12','U12 soccer guide (U11 and U12)','9v9 rules, field size, offside and positions');
const U14=G('u14','U14 soccer guide (U13 and U14)','11v11 rules, size 5 ball, game length and positions');
const D='/learn/soccer-drills',P='/learn/soccer-practice-plans',F='/learn/soccer-formations';
const each=(paths:readonly string[],l:In)=>Object.fromEntries(paths.map(p=>[p,[l]]));
export const SPECIFIC_INLINKS:Readonly<Record<string,readonly In[]>>={
 ...each([`${D}/u6`,`${D}/u8`,`${P}/u6-first-practice`,`${P}/u6-dribbling-practice-plan`,`${P}/u6-shooting-practice-plan`,`${P}/u8-first-practice`,`${P}/u8-dribbling-practice-plan`,`${P}/u8-passing-practice-plan`],U8),
 ...each([`${D}/u10`,`${P}/u10-first-practice`,`${P}/u10-passing-practice-plan`,`${P}/u10-1v1-practice-plan`,`${F}/7v7-2-3-1`,`${F}/7v7-3-2-1`,`${F}/7v7-2-2-2`,`${F}/7v7-3-1-2`,'/learn/soccer-rules/build-out-line'],U10),
 ...each([`${D}/u12`,`${P}/u12-first-practice`,`${P}/u12-possession-practice-plan`,`${P}/u12-finishing-practice-plan`,`${F}/9v9-3-2-3`,`${F}/9v9-4-3-1`,`${F}/9v9-2-3-2-1`,`${F}/9v9-3-1-3-1`],U12),
 ...each([`${F}/11v11-4-3-3`,`${F}/11v11-4-4-2`,`${F}/11v11-4-2-3-1`,`${F}/11v11-3-5-2`],U14),
};
