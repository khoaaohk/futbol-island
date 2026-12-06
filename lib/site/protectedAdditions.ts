/**
 * ADDITIONS ONLY on protected pages that dropped more than 5 positions on their main query (owner decision, Dec 5 2026:
 * memory feedback_futbol_seo_protected_additions; log in ~/Desktop/SEO/Futbol SEO protected additions Dec 5.md, review Dec 19).
 * Nothing here edits a page's title, description, H1, intro, headings or existing copy: each page renders these blocks BELOW its
 * existing content sections (just before its FAQ), and the extra FAQ entries AFTER its existing ones. Every block is wrapped in
 * `data-added` so tests/seo-protected-pages.cjs (APPROVED_ADDITIONS) can prove the rest of the page is identical to live.
 * Facts: IFAB Laws of the Game (Law 3 The players, Law 5 The referee, Law 12 Fouls and misconduct, the VAR protocol), the
 * common 11v11 formations as drawn on this site (lib/site/formations.ts), U.S. Soccer small-sided standards. No statistics, no quotes.
 */
import type {RuleExtra} from './rules';
import {ADDED_ES} from '@/lib/i18n/es/protectedAdditions';

export type AddedFaq={q:string;a:string};
export type Added={date:string;sections:readonly RuleExtra[];faq:readonly AddedFaq[]};

const ADDED_EN:Record<string,Added>={
 '/learn/soccer-positions':{date:'2026-12-05',
  sections:[{id:'positions-by-formation',title:'The same eleven positions in four common formations',
   intro:'Every 11v11 team has one goalkeeper and ten outfield players, but the formation decides how many play in each line, and so which position names you hear. A formation is read from the back: 4-3-3 means four defenders, three midfielders and three forwards. The goalkeeper is never counted.',
   head:['Formation','Defenders (4 or 3)','Midfielders','Forwards'],
   rows:[['4-3-3','Two center backs and two fullbacks','One defensive midfielder and two central midfielders','Two wingers and one striker'],
    ['4-4-2','Two center backs and two fullbacks','Two central midfielders and two wide midfielders','Two strikers'],
    ['4-2-3-1','Two center backs and two fullbacks','Two defensive midfielders, then two wide attackers and one attacking midfielder','One striker'],
    ['3-5-2','Three center backs','Two wingbacks and three central midfielders','Two strikers']],
   paras:['How to use the table: find the formation your team plays, then read across to see your job. A “wide midfielder” in a 4-4-2 and a “winger” in a 4-3-3 stand in a similar place, but the winger starts higher and attacks more. In a 3-5-2 there are no fullbacks: the wingbacks cover the whole side of the field on their own.',
    'Worked example: a coach switches from 4-3-3 to 4-4-2 at half-time. The two wingers drop back and become wide midfielders, the defensive midfielder and one central midfielder stay in the middle, and the third central midfielder moves up next to the striker, so there are now two strikers.'],
   links:[{path:'/learn/soccer-formations/11v11-4-3-3',name:'The 4-3-3 formation'},{path:'/learn/soccer-formations/11v11-4-4-2',name:'The 4-4-2 formation'},{path:'/learn/soccer-formations/11v11-4-2-3-1',name:'The 4-2-3-1 formation'},{path:'/learn/soccer-formations/11v11-3-5-2',name:'The 3-5-2 formation'}],
   note:'Formations as drawn in this site’s formation guides. Teams change shape during a game, so these are starting places.'}],
  faq:[{q:'What are the 11 positions in soccer in order?',a:'Using the classic numbers in a 4-3-3: 1 goalkeeper, 2 right back, 3 left back, 4 and 5 center backs, 6 defensive midfielder, 7 right winger, 8 central midfielder, 9 striker, 10 attacking or second central midfielder, 11 left winger. The order is a custom, so some teams number them differently.'},
   {q:'Are soccer positions called something different in British English?',a:'Some are. A center back is often called a centre-back or centre-half, a fullback is a right back or left back, the goalkeeper is the keeper, and a defensive midfielder is often called a holding midfielder or a number 6. The jobs are the same.'},
   {q:'Which formation should a youth team use?',a:'It depends on the format. In 7v7 a 2-3-1 is common, in 9v9 a 3-2-3, and in 11v11 a 4-3-3 or 4-4-2. Simple shapes with clear jobs help young players learn where to stand.'}]},

};

export const ADDED:Readonly<Record<string,Added>>={...ADDED_EN,...ADDED_ES};
export const addedFor=(path:string):Added|null=>ADDED[path]??null;
/** For scripts/gen-lastmod.cjs: one record per page whose sitemap date must move (an /es twin shares its English page's date). */
export const ADDED_DATES=Object.entries(ADDED).map(([p,a])=>({path:p.replace(/^\/es(?=\/)/,''),page:p,date:a.date,sections:a.sections,faq:a.faq}));
export const addedFaq=(path:string):readonly AddedFaq[]=>ADDED[path]?.faq??[];
