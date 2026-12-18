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
/** `top` (Dec 17 2026, SEO batch 1): a short quick-answer block rendered right under the page's opening (components/site/AddedSections
 *  AddedTop), also inside `data-added`; `sections` stay below the content as before. */
export type Added={date:string;top?:readonly RuleExtra[];sections:readonly RuleExtra[];faq:readonly AddedFaq[]};

const ADDED_EN:Record<string,Added>={
 '/learn/soccer-positions':{date:'2026-12-18',/* Dec 5 additions (sections + first 3 FAQ); SEO batch 2, Dec 18 2026: + `top` quick answers and the number FAQ */
  top:[{id:'which-position-does-what',title:'Which soccer position does what? Quick answers',
   intro:'Short answers to the questions players, parents and teachers ask most about positions, with each position’s usual shirt number.',
   head:['Question','Position','Usual number'],
   rows:[['Who guards the goal and may use their hands?','Goalkeeper','1'],
    ['Who stays near the sideline, defends the wing and crosses the ball?','Fullback (in a back four) or wingback (in a back three)','2 and 3'],
    ['Who protects the middle in front of the goalkeeper?','Center back','4 and 5'],
    ['Who sits in front of the defense and wins the ball back?','Defensive midfielder (CDM)','6'],
    ['Who attacks and defends and covers the most ground?','Central, or box-to-box, midfielder','8'],
    ['Who creates chances behind the striker?','Attacking midfielder (CAM)','10'],
    ['Who plays wide and dribbles past the fullbacks?','Winger','7 and 11'],
    ['Who finishes most of the chances?','Striker, or center forward','9']],
   note:'Classic numbers for a 4-3-3, as used on this page. Numbers are a custom, not a rule: players can wear other numbers.',
   links:[{path:'/learn/soccer-positions/numbers',name:'Soccer positions by number'},{path:'/learn/soccer-positions/abbreviations',name:'Position abbreviations: CB, CDM, CAM, ST'},{path:'/tools/soccer-field-diagrams/soccer-positions-and-numbers',name:'Printable positions and numbers chart'}]}],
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
   {q:'Which formation should a youth team use?',a:'It depends on the format. In 7v7 a 2-3-1 is common, in 9v9 a 3-2-3, and in 11v11 a 4-3-3 or 4-4-2. Simple shapes with clear jobs help young players learn where to stand.'},
   /* SEO batch 2, Dec 18 2026: the number questions people search for */
   {q:'What is the 9 position in soccer?',a:'Number 9 is the striker, or center forward: the player closest to the other team’s goal, whose main job is to score and to hold the ball up for teammates.'},
   {q:'What is the 10 position in soccer?',a:'Number 10 is the attacking midfielder, or playmaker: the player between the midfield and the striker who makes the last pass and often shoots from outside the box.'},
   {q:'What is the 7 position in soccer?',a:'Number 7 is usually the right winger: a fast wide forward who stretches the defense, dribbles at the fullback and crosses the ball.'},
   {q:'What is the 11 position in soccer?',a:'Number 11 is usually the left winger: a wide forward who attacks down the left side and crosses or cuts inside to shoot.'},
   {q:'What position is 17 in soccer?',a:'None. Numbers above 11 are squad numbers, so a player can wear 17 in any position. Only 1 to 11 come with a traditional place on the field.'}]},

 '/learn/soccer-terms/red-card':{date:'2026-12-05',
  sections:[{id:'who-and-when',title:'Who can be shown a red card, and when?',
   intro:'A red card is not only for players on the field during play. The Laws of the Game let the referee send off players, substitutes and team officials from the moment the referee enters the field before the game until they leave it after the final whistle.',
   head:['Who, and when','What happens'],
   rows:[['A player, during the game','Sent off. No one replaces them, and the team plays one short.'],
    ['A player, after the team list is given but before kick-off','Sent off, but a named substitute may take their place, so the team still starts with eleven.'],
    ['A substitute on the bench','Sent off. The team keeps the same number on the field, but that substitute can no longer come on.'],
    ['A player, at half-time','Sent off. The team starts the second half one player short.'],
    ['A coach or other team official','Sent off from the bench and the area around it.']],
   paras:['Worked example: a substitute warming up behind the goal shouts insults at the referee. The referee shows the substitute a red card. The team on the field still has eleven players, but the coach now has one substitute fewer to use.',
    'The red and yellow cards are fairly new in the game’s history: they were first used at the 1970 World Cup in Mexico, so that players and fans could see a referee’s decision without needing to share a language.'],
   links:[{path:'/learn/soccer-rules/yellow-and-red-cards',name:'Yellow and red cards: the full rules'},{path:'/learn/soccer-rules/referee-signals',name:'Referee signals'},{path:'/learn/soccer-rules/substitutions-and-game-length',name:'Substitutions and game length'}],
   note:'Source: IFAB Laws of the Game, Law 3 (The players), Law 5 (The referee) and Law 12 (Fouls and misconduct).'}],
  faq:[{q:'Can a player get a red card at half-time?',a:'Yes. The referee can send a player off at half-time, for something they do or say during the break. The team then starts the second half one player short.'},
   {q:'Can VAR give a red card?',a:'VAR does not show cards itself. It can tell the referee about a possible clear mistake on a straight red card, and the referee then decides, often after watching the replay. A second yellow card is not reviewed by VAR.'},
   {q:'When were red cards first used?',a:'At the 1970 World Cup in Mexico. Before that, a referee told a player in words that they were sent off, which was not always clear to everyone watching.'}]},

 '/learn/soccer-rules/back-pass-rule':{date:'2026-12-05',
  sections:[{id:'pass-back-safely',title:'How to pass back to the goalkeeper safely',
   intro:'The back pass rule does not stop teams from passing back. It changes how the pass and the keeper’s touch must look. These steps keep a pass back safe for a young team.',
   steps:['Look first. Before you pass back, check where the goalkeeper is and whether an opponent is near them.',
    'Pass to the side of the goal, not across the front of it. If the pass is too soft or bounces badly, it rolls wide of the post instead of into the net.',
    'Pass firmly along the ground, to the keeper’s feet, not in the air.',
    'Goalkeeper: open your body so you can play the ball away from pressure, and use your first touch to move it to the side.',
    'If there is no safe pass, the keeper kicks it long or out of play. Never pick it up.'],
   paras:['Worked example: a center back is chased by the other team’s striker near the sideline. The goalkeeper calls “keeper!” and moves to the side of the goal. The center back passes firmly along the ground toward that side. The keeper takes one touch away from the striker and passes to the free fullback. Nobody touched the ball with a hand, so play simply goes on.',
    'The rule applies to any deliberate kick from a teammate, also from a free kick or a goal kick taken to the keeper. It only matters inside the penalty area, because outside it the keeper may not use hands anyway.'],
   links:[{path:'/learn/soccer-rules/goalkeeper-rules',name:'Goalkeeper rules'},{path:'/learn/soccer-terms/penalty-area',name:'The penalty area'},{path:'/learn/soccer-positions/goalkeeper',name:'The goalkeeper position'},{path:'/learn/soccer-rules/build-out-line',name:'The build-out line'}]}],
  faq:[{q:'Does the back pass rule apply to a free kick or goal kick?',a:'Yes. The rule is about any deliberate kick from a teammate to the goalkeeper, and a free kick or goal kick is a kick. If the keeper handles that ball, the other team gets an indirect free kick.'},
   {q:'Can the goalkeeper pick up a back pass outside the penalty area?',a:'No, but that is not the back pass rule: outside their own penalty area the goalkeeper may never use hands, like any field player. A handball there is a direct free kick.'},
   {q:'Can a goalkeeper catch a back pass that a teammate volleys?',a:'No. A volley is still a deliberate kick, so the keeper has to play it with the feet, chest or head.'}]},

 '/learn/soccer-positions/center-back':{date:'2026-12-05',
  sections:[{id:'back-four-three-five',title:'Center back in a back four, a back three and a back five',
   intro:'How many center backs a team uses depends on its back line. The job stays the same, guarding the middle in front of the goal, but who covers whom changes.',
   head:['Back line','Center backs','How they share the work'],
   rows:[['Back four (4-3-3, 4-4-2)','Two','One goes to the ball, the other stays behind and covers. Fullbacks guard the sides.'],
    ['Back three (3-5-2)','Three','The middle one covers and talks. The outside two may step out wide to close down a winger.'],
    ['Back five','Three, with two wingbacks','The wingbacks drop in next to the center backs, so the line of five can cover the whole width.'],
    ['9v9 (3-2-3)','One','One center back between two outside backs, who tuck in when the ball is on the far side.'],
    ['7v7 (2-3-1)','Two defenders','Each defender is a center back and a fullback at once.']],
   paras:['On a team sheet a back four’s center backs are often written LCB and RCB: left center back and right center back. Many coaches put a left-footed player at LCB, because the first pass to the left side is easier with the left foot.',
    'Worked example: in a back four the ball is on the right side. The right center back steps toward the striker who is receiving the ball. The left center back moves across and a little deeper, so if the striker turns and gets past, a second defender is waiting.'],
   links:[{path:'/learn/soccer-positions/types-of-defenders',name:'Types of defenders'},{path:'/learn/soccer-positions/fullback',name:'The fullback'},{path:'/learn/soccer-positions/wingback',name:'The wingback'},{path:'/learn/soccer-formations/11v11-3-5-2',name:'The 3-5-2 formation'}]}],
  faq:[{q:'How many center backs are on a soccer team?',a:'Usually two in a back four and three in a back three or back five. In 9v9 a 3-2-3 has one center back, and in 7v7 the two defenders share the center back job.'},
   {q:'What do LCB and RCB mean?',a:'Left center back and right center back: the two center backs of a back four, named after the side of the middle they play on.'},
   {q:'Do center backs go up for corners?',a:'Often, yes. Center backs are usually good in the air, so many teams send one or two forward for corners and free kicks near the goal, while others stay back to guard against a counterattack.'}]},
 /* Dec 8 2026 (owner approved in chat; ~/Desktop/SEO/Futbol SEO penalty area proposal Dec 8.md, review Dec 22): US searchers say
  * "penalty box" and "18 yard box"; the page ranks 20 to 37 there. One added section, nothing existing changes. Facts: IFAB Law 1. */
 '/learn/soccer-terms/penalty-area':{date:'2026-12-08',
  sections:[{id:'penalty-box-or-area',title:'Penalty box or penalty area?',
   intro:'They are the same place. “Penalty area” is the name in the Laws of the Game. “Penalty box”, “the box” and “18 yard box” are what players, coaches and commentators say.',
   head:['Question','Answer'],
   rows:[['How long is the penalty box?','18 yards (16.5 m), measured from the goal line into the field.'],
    ['How wide is the penalty box?','44 yards (40.3 m): 18 yards out from each goalpost, plus the 8 yard goal between them.'],
    ['How far is the penalty spot from the goal?','12 yards (11 m) from the middle of the goal line.'],
    ['Why is it called the 18 yard box?','Its side lines start 18 yards from each goalpost, and the box reaches 18 yards into the field.']],
   paras:['The curved line on top of the penalty box is the penalty arc, often called the D. It is not part of the box. It only keeps the other players 10 yards (9.15 m) from the penalty spot while a penalty kick is taken.'],
   links:[{path:'/learn/soccer-rules/soccer-field-markings',name:'Soccer field markings: every line explained'},{path:'/learn/soccer-terms/goal-area',name:'The six-yard box (goal area)'}]}],
  faq:[]},
 /* Dec 17 2026 (SEO batch 1, owner authority Dec 17: "you don't need my ok"; ~/Desktop/SEO/seo-ctr-and-es-books-2026-12-17.md
  * part 2, drafts-2026-12-17/; log ~/Desktop/SEO/seo-change-log.md; review Jan 2). A quick answer under the opening (`top`) for
  * the question the page's searches ask, and FAQ entries for the People-also-ask questions. Facts: the definitions already on each
  * page and the classic numbers drawn on this site (lib/site/positions.ts); no statistics, no named players. */
 '/learn/soccer-terms/marking':{date:'2026-12-17',
  top:[{id:'getting-marked',title:'What does “getting marked” mean?',
   intro:'If a coach or another parent says a player is “getting marked”, a defender from the other team is staying close to that player so they cannot get the ball easily. It is not a foul, a card or a bad mark: it usually means the other team sees that player as a threat.',
   head:['You hear','It means'],
   rows:[['“She’s getting marked”','A defender is following her closely'],['“Mark up!”','Defenders: each find an opponent to stay close to'],['“Lose your marker!”','Attackers: move away from the defender to get free'],['“He’s unmarked”','No defender is near him, so he is free for a pass']]}],
  sections:[],
  faq:[{q:'My child was told they got marked: what does that mean?',a:'It means a defender stayed close to them to stop them getting the ball. Being marked is a sign the other team sees your child as a threat. The answer is to move: a quick look over the shoulder and a short run away from the defender, then back, opens space to receive.'},
   {q:'Is being marked a bad thing?',a:'No. Marking is something defenders do to the players they worry about. For the player being marked, the job is to keep moving: even without the ball, pulling a defender away makes space for a teammate.'},
   {q:'What does unmarked mean in soccer?',a:'Unmarked means no defender is close to a player, so they are free to receive a pass. Teammates look for the unmarked player first.'}]},

 '/learn/soccer-terms/through-ball':{date:'2026-12-17',
  top:[{id:'through-ball-quick',title:'Through ball or pass to feet?',
   intro:'A through ball goes into the empty space ahead of a running teammate, between or over the defenders. A pass to feet goes to where a teammate is standing.',
   head:['How it differs','Through ball','Pass to feet'],
   rows:[['Where it goes','Into space, where the runner will be','To where the teammate is now'],['The defenders','Are left behind the runner','Are still in front of the ball'],['Offside','The runner must be onside when the pass is played','The same rule']]}],
  sections:[],
  faq:[{q:'Which positions play the most through balls?',a:'Attacking midfielders (number 10s) and central midfielders, because they get the ball facing the goal with the defenders in front of them. Anyone can play one, though: a defender or a goalkeeper can play a long through ball over the top.'},
   {q:'How do you practice through balls?',a:'Two players and two cones as defenders. One passes between the cones into space, the other times a run to arrive as the ball does. When it gets easy, add a real defender and a line for offside.'}]},

 '/learn/soccer-terms/two-v-one':{date:'2026-12-17',
  top:[{id:'two-v-one-quick',title:'In a 2v1, what should you do?',
   intro:'Two attackers, one defender: dribble at the defender until they choose, then do the opposite.',
   head:['The defender…','You…'],
   rows:[['steps toward you','pass to your teammate'],['stays with your teammate','keep dribbling toward goal and shoot'],['waits in between','dribble at them until they commit, then pass or go']]}],
  sections:[],
  faq:[{q:'What do 3v2 and 4v3 mean in soccer?',a:'The same idea with more players: the attackers have one more player than the defenders. As in a 2v1, the aim is to make a defender choose and then use the free player.'},
   {q:'Who should shoot in a 2v1?',a:'The player with the clearer view of the goal. Often that is the one who just got the pass, because the defender has gone toward the other attacker.'}]},

 '/learn/soccer-positions/types-of-midfielders':{date:'2026-12-17',
  top:[{id:'midfielders-at-a-glance',title:'Midfielder types and numbers at a glance',
   intro:'The four main midfield jobs, with the letters you see on team sheets and the classic shirt numbers.',
   head:['Type','Letters','Classic number','Main job'],
   rows:[['Defensive midfielder','CDM or DM','6','Protects the defense and wins the ball back'],['Central midfielder','CM','8','Links defense and attack, from box to box'],['Attacking midfielder','CAM or AM','10','Makes chances behind the striker'],['Wide midfielder','LM and RM','Often 11 and 7','Works up and down one side']],
   note:'Shirt numbers are a custom from the days when starters wore 1 to 11. Today players can choose almost any number.'}],
  sections:[],
  faq:[{q:'What number is a CDM in soccer?',a:'Usually 6. It is a custom, not a rule, so a CDM can wear any number, but 6 is the classic one for the player just in front of the defense.'},
   {q:'What is a number 8 in soccer?',a:'The central midfielder who goes box to box: helps defend in front of the back line, then gets forward to pass and shoot.'}]},
 /* SEO batch 2, Dec 18 2026: 1,373 impr / 0 clicks at 8.4 (7 d to Dec 16); the searches compare center backs and fullbacks
  * ("fullback vs center back" and its variants ~46 impr at 9-12, "cb in soccer" 20 at 9.0). Facts: the page's own comparison table. */
 '/learn/soccer-positions/types-of-defenders':{date:'2026-12-18',
  top:[{id:'center-back-vs-fullback',title:'Center back vs fullback: the difference',
   intro:'Both are defenders in a back four. The difference is where they stand and what they do with the ball.',
   head:['','Center back (CB)','Fullback (LB, RB)'],
   rows:[['Where','The middle of the defense, in front of the goal','The left or right side of the defense'],
    ['Classic number','4 and 5','2 (right back) and 3 (left back)'],
    ['Main job without the ball','Marks the striker, heads the ball clear, blocks shots','Stops the winger, tucks in when the ball is on the far side'],
    ['With the ball','Passes out from the back','Overlaps the winger and crosses'],
    ['Wingback instead?','No: a back three uses three center backs','Yes: in a back three, wingbacks play the sides higher up']],
   note:'Numbers are a custom, not a rule.'}],
  sections:[],
  faq:[{q:'What is a CB in soccer?',a:'CB stands for center back: a defender who plays in the middle of the back line, in front of the goalkeeper. Most teams play two center backs in a back four, or three in a back three.'},
   {q:'Can a fullback play center back?',a:'Often, yes. Both use the same defending habits (stay goal side, jockey, cover and talk), so youth coaches rotate players between the two spots. A center back needs to win more headers; a fullback needs more running up and down the side.'}]},
};

export const ADDED:Readonly<Record<string,Added>>={...ADDED_EN,...ADDED_ES};
export const addedFor=(path:string):Added|null=>ADDED[path]??null;
/** For scripts/gen-lastmod.cjs: one record per page whose sitemap date must move (an /es twin shares its English page's date). */
export const ADDED_DATES=Object.entries(ADDED).map(([p,a])=>({path:p.replace(/^\/es(?=\/)/,''),page:p,date:a.date,sections:[...(a.top??[]),...a.sections],faq:a.faq}));
export const addedFaq=(path:string):readonly AddedFaq[]=>ADDED[path]?.faq??[];
