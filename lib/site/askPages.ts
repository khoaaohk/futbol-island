import type {PitchSpot} from '@/components/site/visual/Visuals';
import type {Signal} from '@/components/site/visual/FieldVisuals';
import type {QuizQuestion} from './guideQuiz';
import type {GapPage} from './gapPages';
import {diagramUrl,formationImage} from './guides';
import {playLessonHref} from './playLinks';
/**
 * The QUESTION PAGES (SEO new pages, Dec 5 2026; plan and data: ~/Desktop/SEO/"Futbol SEO new pages Dec 5.md"). Six searches the
 * site already showed for at positions 8-30 (Search Console, 28 days to Dec 3 2026) but only answered in passing on a broader
 * page: direct vs indirect free kick, which restarts can score directly, how to explain offside to kids, soccer positions in
 * Spanish, what the U in U12 means, and the starting lineup. Each answers ONE question in the gap-page template
 * (components/site/visual/GapPageView.tsx), English here and Spanish words in lib/i18n/es/askPages.ts (same keys and block ids).
 * Wired into gapByKey / gapByPath (lib/site/gapPages.ts), the sitemap (lib/site/paths.ts), the Spanish slugs (lib/i18n/esPaths.ts
 * ES_GAP_SLUGS) and the Keep-reading links of non-protected pages (ASK_INLINKS below, read by lib/site/mesh.ts).
 *
 * SOURCES (nothing from memory that is not listed here):
 *  - IFAB Laws of the Game 2025-26 (theifab.com/laws/latest): Law 3 (at most eleven players, one a goalkeeper; at least seven;
 *    up to five substitutions in official competitions, in at most three opportunities plus half-time; three to fifteen named
 *    substitutes; substitutes named to the referee before kick-off), Law 5 (the referee's signals), Law 8 (a goal may be scored
 *    directly from the kick-off against the opponents, into the kicker's own goal is a corner kick; a dropped ball must touch at
 *    least two players before a goal, otherwise a goal kick or a corner kick), Law 10 (no goal from a goalkeeper's throw), Law 11
 *    (offside position: head, body or feet in the opponents' half, excluding the halfway line, nearer the goal line than both the
 *    ball and the second-last opponent; hands and arms of all players not counted; no offence from a goal kick, throw-in or corner
 *    kick; no offence when the ball is deliberately played by an opponent, except a deliberate save; the indirect free kick),
 *    Law 12 (the direct and the indirect free kick offences), Law 13 (free kicks: 9.15 m, the goal-line exception for an indirect
 *    free kick, indirect kicks in the goal area moved to the goal-area line, the results of a kick straight into either goal),
 *    Law 14, Law 15 (no goal directly from a throw-in), Law 16 (goal kick), Law 17 (corner kick).
 *  - FIFA Futsal Laws of the Game 2025-26, Law 15 (no goal directly from a kick-in): the same source as lib/site/comparisons.ts.
 *  - U.S. Soccer small-sided standards (4v4 for U6-U8 with no goalkeepers and no offside; 7v7 for U9-U10 with the build-out line,
 *    offside only past it, no punts; 9v9 for U11-U12; 11v11 from U13), as in lib/site/agePages.ts and lib/site/rules.ts.
 *  - US youth age groups: birth-year registration from 2016; the August 1 cut-off from the 2026-27 season (lib/site/agePages.ts).
 *    FIFA U-17 and U-20 World Cup regulations (players born on or after January 1 of the year 17 / 20 years before the tournament
 *    year); Olympic football: men's teams under 23 with up to three older players, no age limit for women.
 *  - Position names in Spanish: a custom, not a rule. The common words of Spain and Latin America, and the short forms of
 *    lib/site/gapPages.ts (the Spanish edition of the EA Sports FC games). Regional nicknames are said as "in X often", never as rules.
 * No statistics, no named players, no claims about what professionals "always" do.
 */
export const ASK_UPDATED='2026-12-05';
const R='/learn/soccer-rules',P='/learn/soccer-positions',T='/learn/soccer-terms',F='/learn/soccer-formations',QZ='/learn/quizzes',TL='/tools',AG='/learn/soccer-age-groups';
/** Every question is written right answer first; it is moved to a fixed place per question so the answer is not always the first option. */
const q=(qq:string,options:string[],correct:number,explain:string):QuizQuestion=>{
 let h=7;for(const c of qq+explain)h=(h*31+c.charCodeAt(0))>>>0;
 const right=options[correct],rest=options.filter((_,i)=>i!==correct),at=h%options.length;rest.splice(at,0,right);
 return {q:qq,options:rest,correct:at,explain};};
const RULE_HUB={name:'Soccer rules',path:R},POS_HUB={name:'Soccer positions',path:P},TERM_HUB={name:'Soccer terms',path:T},AGE_HUB={name:'Soccer age groups',path:AG};
export const ASK_LINK={
 freeKicks:{path:`${R}/direct-vs-indirect-free-kick`,name:'Direct vs indirect free kick',line:'Which fouls give which kick, and the raised arm'},
 scoreFrom:{path:`${R}/can-you-score-directly`,name:'Can you score directly from it?',line:'Throw-in, corner, goal kick, kick-off and more'},
 offside:{path:`${R}/how-to-explain-offside`,name:'How to explain offside to kids',line:'Five steps and a practice game'},
 spanish:{path:`${P}/soccer-positions-in-spanish`,name:'Soccer positions in Spanish',line:'Portero, lateral, volante, delantero'},
 uMeaning:{path:`${AG}/what-does-u-mean-in-soccer`,name:'What does U mean in soccer?',line:'U8, U12, U19 and the cut-off date'},
 lineup:{path:`${T}/starting-lineup`,name:'Starting lineup',line:'What a starting XI is and how coaches pick it'},
 /* Dec 17 2026 (SEO batch 1) */footballTennis:{path:`${R}/football-tennis-rules`,name:'Football tennis rules',line:'The court, the net, touches, bounces and scoring'},
} as const;

/* ---- 1. Direct vs indirect free kick ----------------------------------------------------------------------------------- */
const FK_SIGNALS:readonly Signal[]=[
 {id:'direct',name:'Direct free kick',who:'Referee',means:'Points one arm the way the kick will go.',next:'The kicker may shoot straight at goal.',pose:{l:0,r:115}},
 {id:'indirect',name:'Indirect free kick',who:'Referee',means:'Holds one arm straight up and keeps it there.',next:'The arm comes down when the ball touches another player or goes out of play. A shot straight in would not count.',pose:{l:0,r:180}},
 {id:'advantage',name:'Advantage (play on)',who:'Referee',means:'Sweeps both arms forward.',next:'No free kick yet: stopping play would help the team that broke the rule.',pose:{l:0,r:0,forward:true}},
];
const FREE_KICKS:GapPage={key:'direct-vs-indirect',path:ASK_LINK.freeKicks.path,hub:RULE_HUB,crumb:'Direct vs indirect free kick',rail:'Direct vs indirect',updated:ASK_UPDATED,
 title:'Direct vs Indirect Free Kick: The Difference, for Kids',
 desc:'Direct vs indirect free kick in soccer: which fouls give each one, why an indirect kick needs a second touch to score, and what the raised arm means.',
 h1:'Direct vs indirect free kick: what is the difference?',
 answer:'From a direct free kick you can score straight into the other team’s goal. From an indirect free kick a goal only counts if the ball touches another player first, from either team. The referee shows an indirect free kick by holding one arm straight up until that second touch happens or the ball goes out of play.',
 facts:[{icon:'goal',label:'Direct',value:'Can score straight away',href:'#compare'},{icon:'swap',label:'Indirect',value:'Needs a second touch',href:'#compare'},{icon:'whistle',label:'Arm held up',value:'Means indirect',href:'#referee'},{icon:'quiz',label:'Quick quiz',value:'3 questions',href:'#quiz'}],
 blocks:[
  {k:'table',id:'compare',title:'Direct and indirect free kicks side by side',head:['','Direct free kick','Indirect free kick'],rows:[
   ['Score straight from it?','Yes, into the other team’s goal','No: another player must touch the ball first'],
   ['The referee’s arm','Points the way the kick goes','Held straight up until a second player touches the ball or it goes out'],
   ['Given for','Fouls on a player, like tripping, pushing or holding, and handball','Playing dangerously, blocking without contact, dissent, offside and some goalkeeper offences'],
   ['Foul in the fouling team’s own penalty area','A penalty kick','An indirect free kick from where it happened'],
   ['Kicked straight into the other goal','A goal','A goal kick to the other team'],
   ['Kicked straight into the kicker’s own goal','A corner kick to the other team','A corner kick to the other team']],
   note:'For both kinds the ball must be still, opponents stay at least 9.15 m (10 yd) away, and the kicker may not touch the ball again until another player has.'},
  {k:'signals',id:'referee',title:'Watch the referee’s arm',intro:'The referee’s arm tells everyone which kind of free kick it is, before anyone kicks the ball.',items:FK_SIGNALS,
   caption:'The indirect signal is the one to look for: while the arm is up, a shot straight into the goal does not count.'},
  {k:'list',id:'direct-fouls',title:'Direct free kick fouls',items:[
   'Charging, jumping at, kicking, pushing, striking, tackling or tripping an opponent in a careless or reckless way, or with too much force. Trying to kick, strike or trip counts too.',
   'Holding an opponent, or blocking them with body contact.',
   'Handball, except a goalkeeper inside their own penalty area.',
   'Biting or spitting at someone.',
   'Throwing something at the ball, an opponent or a referee, or hitting the ball with something held in the hand.']},
  {k:'list',id:'indirect-calls',title:'Indirect free kick calls',items:[
   'Playing in a dangerous way, such as a high kick next to someone’s head, without touching them.',
   'Blocking an opponent’s path without any contact.',
   'Dissent, or rude words or gestures.',
   'Stopping the goalkeeper from letting go of the ball, or kicking at it while they let go.',
   'Being offside.',
   'A goalkeeper picking up a ball a teammate deliberately kicked to them or threw from a throw-in, or handling it again after letting it go.',
   'In U.S. 7v7 games (U9 and U10), a goalkeeper’s punt or drop kick.']},
  {k:'callout',id:'tip',title:'Coach’s tip',tone:'tip',text:'Near goal, an indirect free kick needs two touches. The simplest plan: a short pass to a teammate who shoots at once. Defenders may stand on their own goal line between the posts, even closer than 9.15 m.'}],
 faq:[{q:'Can you score directly from an indirect free kick?',a:'No. If it goes straight into the other team’s goal, the referee gives a goal kick. Another player, from either team, must touch the ball first.'},
  {q:'Is a handball a direct or an indirect free kick?',a:'Direct, or a penalty kick if it happens inside the player’s own penalty area. Only a goalkeeper handling inside their own area is allowed.'},
  {q:'Why does the referee raise an arm on a free kick?',a:'A raised arm means the free kick is indirect. It stays up until the ball touches another player or goes out of play, so everyone knows a shot straight in would not count.'},
  {q:'Where is an indirect free kick taken inside the goal area?',a:'If the attackers get one inside the other team’s goal area, it is moved to the goal-area line, at the point nearest to where the offence happened.'}],
 quizName:'direct and indirect free kicks',quiz:[
  q('A player trips an opponent in the middle of the field. What does the referee give?',['A direct free kick','An indirect free kick','A throw-in'],0,'Tripping is a foul on a player, so it is a direct free kick.'),
  q('An indirect free kick goes straight into the net and nobody touches it. What happens?',['A goal kick to the defending team','A goal','The kick is taken again'],0,'A goal from an indirect free kick needs a touch from another player first; straight in is a goal kick.'),
  q('The referee holds one arm straight up. What does it mean?',['The free kick is indirect','A goal was scored','Play on'],0,'The raised arm means indirect, and it stays up until a second player touches the ball.')],
 tryIt:[{href:`${QZ}/free-kick-quiz`,name:'Free kick quiz',line:'Test yourself on free kicks and the wall'},
  {href:`${R}/referee-signals`,name:'Referee signals',line:'Every arm and flag signal, drawn'},
  {href:playLessonHref('exp11_shortfreekick'),name:'Take a short free kick',line:'A free lesson in the game: play it short and shoot'}],
 links:[{path:`${R}/fouls-and-free-kicks`,name:'Fouls and free kicks',line:'Every foul and its restart'},{path:`${T}/free-kick-wall`,name:'The free kick wall',line:'Where the wall stands'},
  {path:`${R}/penalty-kick`,name:'The penalty kick',line:'A direct free kick foul in the box'},{path:`${R}/handball`,name:'The handball rule',line:'When it is handball'},
  {path:`${R}/offside`,name:'The offside rule',line:'Offside gives an indirect free kick'},ASK_LINK.scoreFrom],
 about:'Direct and indirect free kicks in soccer',image:diagramUrl('fouls-and-free-kicks-rule.png'),imageAlt:'Diagram of a soccer free kick with the wall 9.15 m away',lessons:['exp11_shortfreekick'],
 sources:'Sources: IFAB Laws of the Game, Law 5 (the referee’s signals), Law 11 (offside), Law 12 (which offences give a direct or an indirect free kick) and Law 13 (free kicks: the 9.15 m distance, the goal-line exception, the goal-area rule, a kick straight into either goal); U.S. Soccer small-sided standards (7v7: no punts or drop kicks).'};

/* ---- 2. Can you score directly from a restart? --------------------------------------------------------------------- */
const RESTARTS:readonly PitchSpot[]=[
 {id:'ko',abbr:'KO',name:'Kick-off',x:50,y:50,job:'Yes. A kick-off can go straight into the other team’s goal. Into your own goal: a corner kick to the other team.',href:`${R}/kick-off`},
 {id:'gk',abbr:'GK',name:'Goal kick',x:50,y:4,job:'Yes, into the other team’s goal (it has to fly the whole field, so it is rare). Into your own goal: a corner kick to the other team.',href:`${R}/goal-kick`},
 {id:'ck',abbr:'CK',name:'Corner kick',x:96,y:97,job:'Yes. A corner kick that curls straight in counts. In Spanish it is called a gol olímpico.',href:`${R}/corner-kick`},
 {id:'ti',abbr:'TI',name:'Throw-in',x:3,y:70,job:'No. Straight into the other team’s goal: a goal kick. Straight into your own goal: a corner kick to the other team.',href:`${R}/throw-in`},
 {id:'df',abbr:'DF',name:'Direct free kick',x:36,y:74,job:'Yes, into the other team’s goal. Into your own goal: a corner kick to the other team.',href:`${R}/fouls-and-free-kicks`},
 {id:'if',abbr:'IF',name:'Indirect free kick',x:66,y:80,job:'No, not until another player touches the ball. Straight in: a goal kick.',href:ASK_LINK.freeKicks.path},
 {id:'pk',abbr:'PK',name:'Penalty kick',x:50,y:89,job:'Yes. A penalty kick is a shot straight at goal from 11 m (12 yd).',href:`${R}/penalty-kick`},
 {id:'db',abbr:'DB',name:'Dropped ball',x:28,y:38,job:'No. The ball must touch at least two players before a goal counts. Straight in: a goal kick (or a corner kick if it is your own goal).',href:`${R}/drop-ball`},
];
const SCORE_FROM:GapPage={key:'score-directly',path:ASK_LINK.scoreFrom.path,hub:RULE_HUB,crumb:'Scoring directly from a restart',rail:'Score directly?',updated:ASK_UPDATED,
 title:'Can You Score Directly From a Throw-In, Kick-Off or Goal Kick?',
 desc:'Which soccer restarts can score straight in: kick-off, goal kick, corner, direct free kick and penalty can; throw-in, indirect kick and drop ball cannot.',
 h1:'Can you score directly from a throw-in, corner or goal kick?',
 answer:'You can score straight from a kick-off, a goal kick, a corner kick, a direct free kick and a penalty kick, but only into the other team’s goal. You cannot score straight from a throw-in, an indirect free kick or a dropped ball: if one of those goes straight into the other goal, the referee gives a goal kick.',
 facts:[{icon:'goal',label:'Can score',value:'5 restarts',href:'#restarts'},{icon:'flag',label:'Cannot score',value:'Throw-in, indirect, drop ball',href:'#restarts'},{icon:'diagram',label:'Field',value:'Tap a restart',href:'#restart-map'},{icon:'quiz',label:'Quick quiz',value:'3 questions',href:'#quiz'}],
 blocks:[
  {k:'pitch',id:'restart-map',title:'Restarts on the field',intro:'Our team attacks up the page. Tap or click a restart to see if it can go straight in.',spots:RESTARTS,
   pitchTitle:'Where each soccer restart is taken, and whether it can score directly',pitchDesc:'An 11v11 field attacking up. Kick-off on the center mark, goal kick in our goal area, corner kick at the far corner, throw-in on the left touchline, a direct and an indirect free kick outside the penalty area, the penalty mark, and a dropped ball in our half.',
   more:'Straight in means nobody else touched the ball after the kick or throw. Any touch by another player on the way, from either team, and the goal counts as normal (a dropped ball needs two players).'},
  {k:'table',id:'restarts',title:'Every restart: can it go straight in?',head:['Restart','Score straight in?','Straight into the other goal','Straight into your own goal'],rows:[
   ['Kick-off','Yes','Goal','Corner kick to the other team'],['Goal kick','Yes','Goal','Corner kick to the other team'],['Corner kick','Yes','Goal','Corner kick to the other team'],
   ['Direct free kick','Yes','Goal','Corner kick to the other team'],['Penalty kick','Yes','Goal','Not possible'],
   ['Throw-in','No','Goal kick','Corner kick to the other team'],['Indirect free kick','No','Goal kick','Corner kick to the other team'],['Dropped ball','No','Goal kick','Corner kick to the other team']],
   note:'A team can never score an own goal straight from its own restart: the other team gets a corner kick instead.'},
  {k:'list',id:'more-rules',title:'More rules',items:[
   'A goalkeeper can score with a kick from anywhere, even from their own penalty area. A goalkeeper who throws the ball straight into the other goal does not score: it is a goal kick.',
   'A goal needs the whole ball over the whole goal line, between the posts and under the crossbar.',
   'In futsal the ball comes back in with a kick-in, not a throw-in, and a goal cannot be scored straight from a kick-in either.']},
  {k:'callout',id:'tip',title:'Coach’s tip',tone:'tip',text:'Young players near the other goal often try to throw the ball straight into the net. Tell them it only gives the other team a goal kick: throw it to a teammate’s feet and let them shoot.'}],
 faq:[{q:'Can you score directly from a throw-in?',a:'No. If a throw-in goes straight into the other team’s goal, it is a goal kick. Straight into the thrower’s own goal, it is a corner kick to the other team.'},
  {q:'Can you score directly from a corner kick?',a:'Yes. A corner kick that goes straight into the goal counts. It does not happen often, because the angle from the corner is tight.'},
  {q:'Can you score directly from a goal kick?',a:'Yes, into the other team’s goal. The ball has to travel almost the whole field, so it is very rare.'},
  {q:'Can you score directly from a kick-off?',a:'Yes. A kick-off may go straight into the other team’s goal. Into the kicker’s own goal, the other team gets a corner kick.'}],
 quizName:'scoring from restarts',quiz:[
  q('A throw-in goes straight into the other team’s net. What happens?',['A goal kick to the other team','A goal','A corner kick'],0,'A goal cannot be scored straight from a throw-in. Into the other goal, it is a goal kick.'),
  q('A corner kick curls straight into the goal. Does it count?',['Yes','No','Only in youth games'],0,'A goal can be scored directly from a corner kick against the other team.'),
  q('Which of these can score straight into the other goal?',['A goal kick','A throw-in','An indirect free kick'],0,'A goal kick can score directly; a throw-in and an indirect free kick cannot.')],
 tryIt:[{href:`${QZ}/corner-kick-and-goal-kick-quiz`,name:'Corner kick and goal kick quiz',line:'Ten questions on the two restarts'},
  {href:`${QZ}/throw-in-quiz`,name:'Throw-in quiz',line:'Feet, hands and where to throw from'},
  {href:playLessonHref('learn11_restart'),name:'Restarts in the game',line:'A free lesson in the game: give the keeper two options'}],
 links:[{path:`${R}/kick-off`,name:'The kick-off',line:'How every half starts'},{path:`${R}/corner-kick`,name:'The corner kick',line:'From the corner arc'},
  {path:`${R}/throw-in`,name:'The throw-in',line:'Both feet, both hands'},{path:`${R}/goal-kick`,name:'The goal kick',line:'From the goal area'},
  {path:`${R}/drop-ball`,name:'The dropped ball',line:'Who gets it and where'},ASK_LINK.freeKicks],
 about:'Scoring directly from soccer restarts',image:diagramUrl('kick-off-rule.png'),imageAlt:'Diagram of a soccer kick-off on the center mark',lessons:['learn11_restart'],
 sources:'Sources: IFAB Laws of the Game, Law 8 (kick-off; dropped ball), Law 10 (a goal; no goal from a goalkeeper’s throw), Law 13 (free kicks), Law 14 (penalty kick), Law 15 (throw-in), Law 16 (goal kick) and Law 17 (corner kick); FIFA Futsal Laws of the Game, Law 15 (kick-in).'};

/* ---- 3. How to explain offside to kids ---------------------------------------------------------------------------- */
const OFFSIDE_SPOTS:readonly PitchSpot[]=[
 {id:'passer',abbr:'P',name:'The passer',x:50,y:56,job:'Our player with the ball. Offside is judged at the moment this player passes.'},
 {id:'keeper',abbr:'GK',name:'Their goalkeeper',x:50,y:97,job:'Usually the last opponent, so the defender in front of them is the second-last one that counts.'},
 {id:'defender',abbr:'D',name:'Their last defender',x:42,y:76,job:'The second-last opponent. Draw an imaginary line across the field through this player.'},
 {id:'a',abbr:'A',name:'Attacker A: offside',x:72,y:86,job:'Past the line through the defender and ahead of the ball, in their half. If A plays the ball or gets in the way, it is offside.'},
 {id:'b',abbr:'B',name:'Attacker B: onside',x:24,y:76,job:'Level with the defender. Level is onside.'},
 {id:'c',abbr:'C',name:'Attacker C: onside',x:80,y:44,job:'In our own half. Nobody can be offside in their own half.'},
];
const OFFSIDE:GapPage={key:'explain-offside',path:ASK_LINK.offside.path,hub:RULE_HUB,crumb:'Explaining offside',rail:'Explaining offside',updated:ASK_UPDATED,
 title:'How to Explain Offside to Kids: A Coach and Parent Guide',
 desc:'How to explain offside to kids in five steps: why the rule exists, the two-opponent check at the pass, when it never applies, and a game to practise it.',
 h1:'How to explain offside to kids',
 answer:'Tell kids this: when a teammate passes the ball forward, at least two players from the other team (usually the goalkeeper and one defender) must be level with you or between you and their goal line. If not, and you are in their half and ahead of the ball, you are offside as soon as you play the ball or get involved.',
 facts:[{icon:'people',label:'Count',value:'2 opponents',href:'#steps'},{icon:'clock',label:'Judged',value:'At the pass',href:'#steps'},{icon:'flag',label:'Never offside from',value:'Throw-in, corner, goal kick',href:'#never'},{icon:'quiz',label:'Quick quiz',value:'3 questions',href:'#quiz'}],
 blocks:[
  {k:'steps',id:'steps',title:'Explain it in five steps',items:[
   {icon:'goal',t:'Start with why',d:'Without offside, a player could wait next to the other goal all game for a long ball. The rule keeps the teams playing together.'},
   {icon:'clock',t:'Freeze the moment of the pass',d:'Offside is judged when a teammate plays the ball, not when you receive it. Sprinting past the defenders after the pass is fine.'},
   {icon:'people',t:'Count two opponents',d:'At that moment, two opponents must be level with you or nearer their goal line. The goalkeeper usually counts as one of them. Level is onside.'},
   {icon:'pin',t:'Add the easy outs',d:'You cannot be offside in your own half, level with or behind the ball, or straight from a throw-in, a corner kick or a goal kick.'},
   {icon:'whistle',t:'Only if you get involved',d:'Standing in an offside position is not an offence. It is called when you play the ball, block the keeper’s view or challenge for the ball. The other team then gets an indirect free kick.'}]},
  {k:'pitch',id:'who-is-offside',title:'Who is offside here?',intro:'Our team attacks up the page and P is about to pass. Tap or click a player to see why they are offside or onside.',spots:OFFSIDE_SPOTS,
   pitchTitle:'Who is offside: three attackers at the moment of a pass',pitchDesc:'An 11v11 field attacking up. Our passer P in midfield. Their goalkeeper on the goal line and their last defender D in front of the penalty area. Attacker A beyond D and ahead of the ball; attacker B level with D; attacker C in our own half.',
   more:'Imagine a line across the field through the second-last opponent. In their half, anyone past that line and ahead of the ball is in an offside position.'},
  {k:'list',id:'never',title:'When it never applies',items:[
   'In your own half. A player standing on the halfway line, with no part of the head, body or feet over it, is still in their own half.',
   'When you are level with the ball or behind it.',
   'Straight from a throw-in, a corner kick or a goal kick.',
   'When an opponent deliberately played the ball to you (a save by the goalkeeper does not count as deliberate).',
   'In U.S. 4v4 games for U6 to U8 there is no offside at all, and in 7v7 (U9 and U10) it is only called between the build-out line and the goal line.']},
  {k:'steps',id:'try-at-practice',title:'A game to practise it',items:[
   {icon:'cone',t:'Set up',d:'Half a field. Three attackers against two defenders and a goalkeeper. The coach stands in midfield with the balls.'},
   {icon:'ball',t:'Play',d:'The coach passes to an attacker, who goes to goal. The defenders step up and down to catch the attackers offside.'},
   {icon:'whistle',t:'Freeze',d:'Now and then, blow the whistle as the pass is played. Everyone freezes and the players call out “on” or “off” for each attacker.'},
   {icon:'star',t:'Score',d:'A goal from an onside run counts double. Swap the roles after five goes.'}]},
  {k:'callout',id:'mistakes',title:'Common mistakes when explaining it',tone:'mistakes',items:[
   'Saying “past the last defender”: the goalkeeper usually counts, so it is the second-last opponent.',
   'Judging when the ball arrives instead of when it is passed.',
   'Calling it on a player who is not involved in the play.',
   'Teaching it to 5- and 6-year-olds, whose 4v4 games have no offside.']}],
 faq:[{q:'What is the easiest way to explain offside to a child?',a:'When a teammate passes forward to you, two players from the other team must be level with you or between you and their goal. The goalkeeper usually counts as one.'},
  {q:'At what age is offside called in youth soccer?',a:'In U.S. Soccer’s small-sided games, from 7v7 (U9 and U10), and only between the build-out line and the goal line. The 4v4 games for younger players have no offside. From 9v9 the normal rule applies.'},
  {q:'Do arms count for offside?',a:'No. Only the head, body and feet count. Hands and arms are not counted, for any player, goalkeepers included.'},
  {q:'Is level offside?',a:'No. Level with the second-last opponent, or level with the ball, is onside.'}],
 quizName:'explaining offside',quiz:[
  q('When is offside judged?',['When a teammate plays the ball','When you receive the ball','When you shoot'],0,'It is judged at the moment a teammate plays or touches the ball.'),
  q('You are level with the second-last defender when the pass is made. Are you offside?',['No, level is onside','Yes','Only if you score'],0,'Level is onside: you must be nearer the goal line than both the ball and the second-last opponent to be offside.'),
  q('Can you be offside straight from a throw-in?',['No','Yes','Only in the penalty area'],0,'There is no offside offence straight from a throw-in, a corner kick or a goal kick.')],
 tryIt:[{href:`${QZ}/offside-quiz`,name:'Offside quiz',line:'Ten questions on the rule'},
  {href:`${R}/offside`,name:'The offside rule',line:'The full rule, picture by picture'},
  {href:playLessonHref('next7_offsideboundary'),name:'Stay onside in the game',line:'A free lesson in the game: time your run'}],
 links:[{path:`${T}/offside-trap`,name:'The offside trap',line:'How defenders step up together'},{path:`${R}/build-out-line`,name:'The build-out line',line:'Where 7v7 offside starts'},
  {path:`${T}/high-line`,name:'A high line',line:'Defending far from goal'},{path:`${R}/referee-signals`,name:'Referee signals',line:'The assistant referee’s offside flag'},
  ASK_LINK.freeKicks,{path:`${QZ}/offside-quiz`,name:'Offside quiz',line:'Check what the team learned'}],
 about:'Explaining the offside rule to kids',image:diagramUrl('offside-rule.png'),imageAlt:'Diagram of the soccer offside rule with an attacker past the second-last defender',lessons:['next7_offsideboundary'],
 sources:'Sources: IFAB Laws of the Game, Law 11 (offside position; hands and arms not counted; no offence from a goal kick, throw-in or corner kick, or from a ball deliberately played by an opponent; the indirect free kick); U.S. Soccer small-sided standards (no offside in 4v4; in 7v7 only between the build-out line and the goal line). The five steps and the practice game are coaching advice written for this page.'};

/* ---- 4. Soccer positions in Spanish ------------------------------------------------------------------------------- */
const ES_SPOTS:readonly PitchSpot[]=[
 {id:'gk',abbr:'POR',name:'Portero or arquero (goalkeeper)',x:50,y:3,job:'Portero in Spain and Mexico; arquero in Argentina, Colombia, Chile and much of South America. Guardameta is the formal word everyone understands.',also:'Number 1.'},
 {id:'cb',abbr:'DFC',name:'Defensa central (center back)',x:36,y:18,job:'Often just central. Zaguero is also used in parts of Latin America.',also:'Numbers 4 and 5 in many teams.'},
 {id:'cb2',abbr:'DFC',name:'Defensa central',x:64,y:18,job:'',to:'cb'},
 {id:'lb',abbr:'LI',name:'Lateral izquierdo / derecho (left / right back)',x:10,y:24,job:'The fullbacks are laterales everywhere. A wingback is a carrilero.',also:'LI is left, LD is right.'},
 {id:'rb',abbr:'LD',name:'Lateral derecho',x:90,y:24,job:'',to:'lb'},
 {id:'cdm',abbr:'MCD',name:'Mediocentro defensivo or pivote (defensive midfielder)',x:50,y:36,job:'In much of South America: volante de contención or volante central.'},
 {id:'cm',abbr:'MC',name:'Centrocampista or mediocampista (central midfielder)',x:32,y:50,job:'Centrocampista in Spain, mediocampista in Latin America, and volante in much of South America.'},
 {id:'cam',abbr:'MCO',name:'Mediapunta (attacking midfielder)',x:66,y:56,job:'Enganche in Argentina, and el diez (number 10) almost everywhere.'},
 {id:'lw',abbr:'EI',name:'Extremo izquierdo / derecho (winger)',x:12,y:76,job:'Puntero in Argentina. The side of the field the winger runs along is la banda.',also:'EI is left, ED is right.'},
 {id:'rw',abbr:'ED',name:'Extremo derecho',x:88,y:76,job:'',to:'lw'},
 {id:'st',abbr:'DC',name:'Delantero centro (striker)',x:50,y:86,job:'Also centrodelantero, ariete, or el nueve after the shirt number. Any forward is a delantero.'},
];
const SPANISH:GapPage={key:'positions-spanish',path:ASK_LINK.spanish.path,hub:POS_HUB,crumb:'Positions in Spanish',rail:'Positions in Spanish',updated:ASK_UPDATED,
 title:'Soccer Positions in Spanish: Portero, Lateral, Delantero',
 desc:'Soccer positions in Spanish, with the words of Spain and Latin America: portero or arquero, defensa central, lateral, volante, extremo and delantero.',
 h1:'Soccer positions in Spanish',
 answer:'In Spanish the goalkeeper is the portero (arquero in much of South America), a center back is a defensa central, a fullback is a lateral, a midfielder is a centrocampista or mediocampista (volante in much of South America), a winger is an extremo and a striker is a delantero centro. The words change a little from country to country.',
 facts:[{icon:'diagram',label:'Pitch',value:'Tap a position',href:'#pitch'},{icon:'tag',label:'Position names',value:'14 in a table',href:'#names'},{icon:'flag',label:'Spain and Latin America',value:'Both shown',href:'#names'},{icon:'quiz',label:'Quick quiz',value:'3 questions',href:'#quiz'}],
 blocks:[
  {k:'pitch',id:'pitch',title:'Tap a position for its Spanish name',intro:'A 4-3-3 attacking up, with the short letters a Spanish team sheet uses. Tap or click a position to see its Spanish names.',spots:ES_SPOTS,
   pitchTitle:'Soccer positions in Spanish on a field',pitchDesc:'An 11v11 field attacking up. POR in goal; two DFC and the laterales LI and LD at the back; MCD in front of them; MC and MCO in midfield; the extremos EI and ED wide in attack; DC at the front.',
   more:'The letters are the Spanish short forms; English ones are on the abbreviations page.'},
  {k:'table',id:'names',title:'English and Spanish position names',head:['English','Spain','Latin America','Short form'],rows:[
   ['Goalkeeper','Portero','Arquero, portero','POR'],['Defender','Defensa','Defensor, defensa','–'],['Center back','Defensa central, central','Defensa central, zaguero','DFC'],
   ['Fullback','Lateral','Lateral','LI / LD'],['Wingback','Carrilero','Carrilero','CAI / CAD'],['Sweeper','Líbero','Líbero','–'],
   ['Defensive midfielder','Mediocentro defensivo, pivote','Volante de contención, volante central','MCD'],['Central midfielder','Centrocampista, mediocentro','Mediocampista, volante','MC'],
   ['Wide midfielder','Medio izquierdo / derecho','Volante izquierdo / derecho','MI / MD'],['Attacking midfielder','Mediapunta','Enganche, mediapunta, el diez','MCO'],
   ['Winger','Extremo','Extremo, puntero','EI / ED'],['Second striker','Segundo delantero','Segundo delantero','SD'],
   ['Striker','Delantero centro, ariete','Centrodelantero, delantero centro, el nueve','DC'],['Forward','Delantero','Delantero','–']],
   note:'There is no official list: the Laws of the Game only name the goalkeeper. Every country has its own nicknames; these are the common ones.'},
  {k:'table',id:'team-words',title:'Team words in Spanish',intro:'The words around the positions change too. A coach from Spain and one from Argentina may say them differently.',head:['English','Spain','Latin America'],rows:[
   ['Goal (the frame)','Portería','Arco'],['Field','Campo','Cancha'],['Coach','Entrenador, míster','Entrenador, director técnico (DT)'],
   ['Starter','Titular','Titular'],['Substitute','Suplente, reserva','Suplente'],['Bench','Banquillo','Banca'],['Lineup','Alineación, once inicial','Alineación'],['Captain','Capitán','Capitán'],
   ['Soccer shoes','Botas','Botines (Argentina), tacos (Mexico), guayos (Colombia)']]},
  {k:'callout',id:'tip',title:'Coach’s tip',tone:'tip',text:'Coaching a team with Spanish speakers? Put both names on the lineup sheet. Our lineup builder has a Spanish version that prints the Spanish short forms.'}],
 faq:[{q:'How do you say goalkeeper in Spanish?',a:'Portero in Spain and Mexico, arquero in much of South America. Guardameta is understood everywhere.'},
  {q:'What is a volante in soccer?',a:'In much of South America a volante is a midfielder. The volante de contención or volante central is the defensive midfielder.'},
  {q:'What does DC mean in Spanish soccer?',a:'Delantero centro, the striker. DFC is defensa central, the center back, and MCO is mediapunta, the attacking midfielder.'},
  {q:'What is a striker called in Spanish?',a:'Delantero centro or centrodelantero; also ariete, or el nueve after the shirt number.'}],
 quizName:'positions in Spanish',quiz:[
  q('What is a lateral?',['A fullback','A striker','A goalkeeper'],0,'Lateral izquierdo and lateral derecho are the left and right backs.'),
  q('In Argentina, who is the arquero?',['The goalkeeper','The captain','The coach'],0,'Arquero is the goalkeeper in much of South America; in Spain it is portero.'),
  q('What does extremo mean?',['Winger','Defender','Substitute'],0,'Extremo izquierdo and extremo derecho are the left and right wingers.')],
 tryIt:[{href:'/es/tools/soccer-lineup-builder',name:'Lineup builder in Spanish',line:'Creador de alineaciones: plan and print the lineup'},
  {href:`${QZ}/soccer-positions-quiz`,name:'Soccer positions quiz',line:'Ten questions on who plays where'},
  {href:playLessonHref('learn7_roles'),name:'Learn the roles in the game',line:'A free lesson in the game: what each position does'}],
 links:[{path:`${P}/abbreviations`,name:'Position abbreviations',line:'CB, CDM, CAM and the Spanish letters'},{path:`${P}/goalkeeper`,name:'Goalkeeper',line:'What a portero does'},
  {path:`${P}/fullback`,name:'Fullback',line:'The lateral’s job'},{path:`${P}/winger`,name:'Winger',line:'The extremo’s job'},{path:`${P}/striker`,name:'Striker',line:'The delantero centro’s job'},
  {path:`${P}/types-of-midfielders`,name:'Types of midfielders',line:'Pivote, interior, mediapunta in English'}],
 about:'Soccer position names in Spanish',image:formationImage('11v11-4-3-3'),imageAlt:'Diagram of the 11 soccer positions in a 4-3-3',lessons:['learn7_roles'],
 sources:'Sources: the Laws of the Game name only the goalkeeper; every other position name is a custom. The Spanish names are the common words of Spain and Latin America; the short forms are the ones of Spanish team sheets and the Spanish edition of the EA Sports FC games (as on our abbreviations page). Regional words differ by country: this page lists the common ones, not every one.'};

/* ---- 5. What does U mean in soccer? ------------------------------------------------------------------------------- */
const U_MEANING:GapPage={key:'u-meaning',path:ASK_LINK.uMeaning.path,hub:AGE_HUB,crumb:'What U means',rail:'What U means',updated:ASK_UPDATED,
 title:'What Does U Mean in Soccer? U8, U12 and U19 Explained',
 desc:'What U means in soccer: U stands for under, so U12 is for players who are at most 12 that season. How the cut-off date works, and what each group plays.',
 h1:'What does U mean in soccer?',
 answer:'U stands for “under”. A U12 team is for players who are at most 12 during that season, so most of them turn 12 while it is on and some are younger. The number is the oldest age a player reaches that season: U8 is for the youngest players, and U19 is usually the last youth age group before adult soccer.',
 facts:[{icon:'tag',label:'U means',value:'Under',href:'#how-it-works'},{icon:'clock',label:'US cut-off',value:'August 1, from 2026-27',href:'#how-it-works'},{icon:'people',label:'Game size',value:'4v4 to 11v11',href:'#by-age'},{icon:'quiz',label:'Quick quiz',value:'3 questions',href:'#quiz'}],
 blocks:[
  {k:'steps',id:'how-it-works',title:'How the U number works',items:[
   {icon:'tag',t:'U means under',d:'U10 reads “under 10”. You will also see it written U-10, U10s or under-10s.'},
   {icon:'clock',t:'A cut-off date sorts the players',d:'Each league picks a cut-off date. In the US, from the 2026-27 season, youth soccer uses August 1, like a school year. Before that it used birth years, from January 1.'},
   {icon:'people',t:'The age you reach that season',d:'A U10 player turns 10 during the season, or is younger. A child who is 9 when the season starts can still be a U10.'},
   {icon:'arrow',t:'Move up every season',d:'Each new season every player moves up one group: a U9 becomes a U10, and so on.'}]},
  {k:'table',id:'by-age',title:'U6 to U19: what each group plays',head:['Group','Ages that season','Game (U.S. Soccer)'],rows:[
   ['U6 to U8','8 and under','4v4, no goalkeepers, no offside'],['U9 and U10','9 and 10','7v7 with goalkeepers and a build-out line'],
   ['U11 and U12','11 and 12','9v9'],['U13 and U14','13 and 14','11v11'],['U15 to U19','15 to 19','11v11, the full Laws of the Game']],
   note:'Game sizes: U.S. Soccer small-sided standards; leagues may differ. Field, ball and goal sizes for each group are on the age-groups chart.'},
  {k:'table',id:'tournaments',title:'U numbers in big tournaments',head:['Tournament','Who can play'],rows:[
   ['FIFA U-17 World Cup','Players who are at most 17 in the year of the tournament (men’s and women’s tournaments)'],
   ['FIFA U-20 World Cup','Players who are at most 20 in the year of the tournament (men’s and women’s tournaments)'],
   ['Olympic men’s football','Under-23 teams, plus up to three older players'],['Olympic women’s football','No age limit']],
   note:'The same idea as youth soccer: the number is the oldest age allowed in that year. Each tournament’s rules give the exact birth dates.'},
  {k:'callout',id:'tip',title:'Parent’s tip',tone:'tip',text:'Not sure which group your child is in? Look up their birth date in your league’s age chart for this season. Playing up in an older group is often allowed; playing down usually is not.'}],
 faq:[{q:'What does U19 mean in soccer?',a:'Under 19: a team for players who are at most 19 during the season. It is usually the oldest youth age group before adult soccer.'},
  {q:'What does U12 mean in soccer?',a:'Under 12: players who are at most 12 during the season. In the US, U11 and U12 play 9v9.'},
  {q:'Is U10 under 10 or 10 and under?',a:'Ten and under, counted over the season: a U10 player may turn 10 while the season is on, or be younger.'},
  {q:'Why did my child’s age group change?',a:'Groups move up one each season. In the US the cut-off also moved from January 1 to August 1 for the 2026-27 season, so some players changed group.'}],
 quizName:'U numbers',quiz:[
  q('What does the U in U12 stand for?',['Under','United','Upper'],0,'U means under: U12 is for players who are at most 12 that season.'),
  q('A U10 team in the US usually plays which game?',['7v7','11v11','4v4'],0,'U.S. Soccer’s standards have U9 and U10 playing 7v7 with goalkeepers.'),
  q('Next season, a U9 player usually moves to…',['U10','U8','U12'],0,'Every player moves up one group each season.')],
 tryIt:[{href:`${TL}/youth-soccer-field-size-guide`,name:'Field size guide',line:'The right field for each age group'},
  {href:'/learn/soccer-ball-size-by-age',name:'Ball size by age',line:'Size 3, 4 or 5'},
  {href:'/learn/7v7-9v9-11v11',name:'7v7, 9v9 and 11v11',line:'How the game grows with the players'}],
 links:[{path:AG,name:'Soccer age groups chart',line:'Every group, field and ball size'},{path:`${AG}/u8`,name:'U8 soccer',line:'4v4 for the youngest'},{path:`${AG}/u10`,name:'U10 soccer',line:'7v7 and the build-out line'},
  {path:`${AG}/u12`,name:'U12 soccer',line:'9v9'},{path:`${AG}/u14`,name:'U14 soccer',line:'11v11'},{path:'/learn/soccer-field-size-by-age',name:'Field size by age',line:'From 4v4 to 11v11'}],
 about:'Soccer age groups and the U number',image:diagramUrl('soccer-age-groups-chart.png'),imageAlt:'Chart of soccer age groups from U6 to U19',
 sources:'Sources: U.S. Soccer small-sided standards (4v4, 7v7, 9v9 and 11v11 by age); U.S. Soccer birth-year registration (from 2016) and the August 1 cut-off from the 2026-27 season used on our age-group pages; FIFA tournament regulations for the U-17 and U-20 World Cups; the Olympic football tournament rules.'};

/* ---- 6. Starting lineup -------------------------------------------------------------------------------------------- */
const LINEUP:GapPage={key:'starting-lineup',path:ASK_LINK.lineup.path,hub:TERM_HUB,crumb:'Starting lineup',rail:'Starting lineup',updated:ASK_UPDATED,
 title:'What Does Starting XI Mean in Soccer? The First 11 Players',
 desc:'What a starting lineup (starting XI) is in soccer: the 11 players who begin the game, the substitutes on the bench, the rules, and how coaches pick it.',
 h1:'Starting lineup in soccer: what is a starting XI?',
 answer:'The starting lineup, or starting XI, is the eleven players a team puts on the field at kick-off: a goalkeeper and ten outfield players. XI is eleven in Roman numerals. The other players in the squad are substitutes and wait on the bench. In small-sided youth games the lineup is smaller, for example seven players in 7v7.',
 facts:[{icon:'people',label:'Starters',value:'11, one a goalkeeper',href:'#lineup-rules'},{icon:'swap',label:'Substitutions',value:'Up to 5 (official games)',href:'#lineup-rules'},{icon:'lineup',label:'Make one',value:'Lineup builder',href:'#try-it'},{icon:'quiz',label:'Quick quiz',value:'3 questions',href:'#quiz'}],
 blocks:[
  {k:'table',id:'lineup-rules',title:'The lineup rules',head:['Rule','What it says','Where'],rows:[
   ['Players','At most 11 per team, one of them the goalkeeper','Law 3'],['Too few','A game cannot start or go on if a team has fewer than 7 players','Law 3'],
   ['Named substitutes','The competition sets how many: from 3 to 15','Law 3'],['Telling the referee','Substitutes are named before kick-off; one who is not named may not play','Law 3'],
   ['Substitutions','Up to 5 in official competitions, in no more than 3 stops plus half-time','Law 3'],['Youth games','Many leagues allow unlimited, rolling substitutions','League rules']],
   note:'Some competitions also allow extra substitutes for a suspected concussion.'},
  {k:'steps',id:'pick',title:'How coaches pick a lineup',items:[
   {icon:'diagram',t:'Choose the shape',d:'Start from the formation, such as 4-3-3 or 4-4-2 in 11v11 or 2-3-1 in 7v7, so every player has a spot.'},
   {icon:'glove',t:'Goalkeeper first',d:'One player must start in goal, so pick the keeper, then the defenders in front of them.'},
   {icon:'shield',t:'Build the spine',d:'Keeper, center backs, central midfield and striker down the middle hold the team’s shape together.'},
   {icon:'clock',t:'Plan the changes',d:'Decide before the game who comes on and when, so playing time is fair.'}]},
  {k:'table',id:'formats',title:'Lineups in youth soccer',head:['Game','Starters','A common starting shape'],rows:[
   ['4v4','4, no goalkeeper','A diamond'],['7v7','7, with a goalkeeper','2-3-1 or 3-2-1'],['9v9','9, with a goalkeeper','3-2-3 or 3-3-2'],['11v11','11, with a goalkeeper','4-3-3, 4-4-2 or 4-2-3-1']],
   note:'Game sizes: U.S. Soccer small-sided standards. The shapes are common choices, not rules.'},
  {k:'list',id:'words',title:'Lineup words',items:[
   'Starter: a player in the starting lineup.','Bench: the substitutes, and the seats where they wait.','Squad: all the players a team can choose from.',
   'First team or first XI: the strongest lineup a club can pick.','Team sheet: the list of starters and substitutes the coach hands in.',
   'Once inicial or alineación titular: the starting XI in Spanish; the starters are los titulares.']}],
 faq:[{q:'What does XI mean in soccer?',a:'Eleven, in Roman numerals. A starting XI is the 11 players who start the game.'},
  {q:'How many players are in a starting lineup?',a:'Eleven in 11v11, one of them the goalkeeper. Youth games use fewer: 4, 7 or 9.'},
  {q:'Can a substitute who was not named before the game play?',a:'Not under the Laws of the Game: substitutes must be named to the referee before kick-off. Youth leagues often have their own roster rules.'},
  {q:'Do the starters play the whole game?',a:'Not always. In official games up to five players can be replaced; many youth leagues allow rolling substitutions so everyone plays.'}],
 quizName:'the starting lineup',quiz:[
  q('What does XI stand for?',['Eleven','Extra','Excellent'],0,'XI is eleven in Roman numerals.'),
  q('A team has only 6 players left on the field. What happens?',['The game cannot go on','They play on','The other team gets a penalty'],0,'A game cannot start or continue if a team has fewer than seven players.'),
  q('Who must be in every 11v11 starting lineup?',['A goalkeeper','Two strikers','The captain'],0,'One of the eleven must be the goalkeeper.')],
 tryIt:[{href:`${TL}/soccer-lineup-builder`,name:'Lineup builder',line:'Put players into a formation and print it'},
  {href:`${TL}/soccer-playing-time-calculator`,name:'Playing time calculator',line:'Fair minutes for every player'},
  {href:playLessonHref('learn11_shape'),name:'Hold your shape in the game',line:'A free lesson in the game: keep the team’s shape'}],
 links:[{path:`${F}/11v11-4-3-3`,name:'The 4-3-3',line:'A common 11v11 starting shape'},{path:`${F}/11v11-4-4-2`,name:'The 4-4-2',line:'Two banks of four'},
  {path:`${F}/7v7-2-3-1`,name:'7v7 2-3-1',line:'A youth starting shape'},{path:`${R}/substitutions-and-game-length`,name:'Substitutions and game length',line:'Who can come on, and when'},
  ASK_LINK.spanish,{path:P,name:'Soccer positions',line:'Every position in a lineup'}],
 about:'The starting lineup in soccer',image:formationImage('11v11-4-4-2'),imageAlt:'Diagram of an 11v11 starting lineup in a 4-4-2',lessons:['learn11_shape'],
 sources:'Sources: IFAB Laws of the Game, Law 3 (eleven players including a goalkeeper; at least seven; up to five substitutions in three opportunities plus half-time; three to fifteen named substitutes; names given to the referee before kick-off); U.S. Soccer small-sided standards (4v4, 7v7, 9v9). How coaches pick a lineup is coaching advice written for this page.'};

/* ---- 7. Football tennis rules (SEO batch 1, Dec 17 2026: "football tennis", 4,594 impressions / 28 days, mostly people who
 * want the real sport, not our game; ~/Desktop/SEO/drafts-2026-12-17/03-games-soccer-tennis-game.md) -------------------------
 * SOURCES, each fact in two: UNIF "Futnet at a glance" (futnetworld.com/futnet.html) and Wikipedia "Football tennis" (read Dec 17
 * 2026): started in the 1920s in Czechoslovakia by Slavia Prague players kicking a ball over a rope; court 9 m x 12.8 m for singles
 * and doubles, 9 m x 18 m for triples; net 1.10 m; singles two touches and one bounce; doubles and triples up to three touches, no
 * player twice in a row, one bounce for men and two for women and juniors; any part of the body except the hands and arms; a set to
 * 11 with a two-point lead, up to 15; two sets win the match; touching the net loses the point (Wikipedia + bownet.net); there are
 * international federations and world championships. NOT found in two sources, so written as a home-game suggestion and said so:
 * how to serve, the kids' bounce and touch levels, the net height for children. */
const TENNIS_NET=[8,16,24,32,40,48,56,64,72,80,88].map(x=>[x,35] as const);
const FOOTBALL_TENNIS:GapPage={key:'football-tennis',path:ASK_LINK.footballTennis.path,hub:RULE_HUB,crumb:'Football tennis rules',rail:'Football tennis',updated:'2026-12-17',
 title:'Football Tennis Rules: How to Play Soccer Tennis, Scoring',
 desc:'Football tennis (soccer tennis) rules for kids and teams: the court and net, bounces and touches, singles, doubles and triples, scoring, and how to play at home.',
 h1:'Football tennis rules: how to play soccer tennis',
 answer:'Football tennis, also called soccer tennis or futnet, is played over a low net with any part of the body except the hands and arms. In the official game the ball may bounce once on your side, a team gets up to three touches to send it back, and a set goes to 11 points. You can play it one against one, two against two or three against three.',
 facts:[{icon:'ball',label:'Hands and arms',value:'Never',href:'#touches'},{icon:'steps',label:'Touches',value:'2 singles, 3 teams',href:'#touches'},{icon:'goal',label:'A set',value:'11 points, win by 2',href:'#scoring'},{icon:'quiz',label:'Quick quiz',value:'3 questions',href:'#quiz'}],
 blocks:[
  {k:'drills',id:'set-up',title:'Set up a football tennis court',intro:'The official court is 9 m wide with a net 1.10 m high. At home or on the beach, a rope, a bench or a line of cones makes the net, and shoes mark the corners.',drills:[
   {id:'singles-court',name:'One against one',meta:['2 players','Official court 9 m x 12.8 m'],setup:{cones:TENNIS_NET,players:[[50,14,'A'],[50,56,'B']],balls:[[44,56]],arrows:[[48,54,54,18,'ball']]},
    steps:['Mark a court with the net across the middle.','Each player guards their own half.','In singles you get two touches to send the ball back over.'],tip:'Use your first touch to control the ball and your second to aim it where your opponent is not.'},
   {id:'triples-court',name:'Three against three',meta:['6 players','Official court 9 m x 18 m'],setup:{cones:TENNIS_NET,players:[[25,12,'A'],[50,20,'A'],[75,12,'A'],[25,58,'B'],[50,50,'B'],[75,58,'B']],balls:[[50,46]],arrows:[[30,56,48,50,'ball'],[52,48,72,40,'ball']]},
    steps:['Three players a side on a longer court.','The team shares up to three touches, like a volleyball team: control, set, then send it over.','No player may touch the ball twice in a row.'],tip:'Call “mine!” before you play the ball, so two teammates do not go for it together.'}]},
  {k:'table',id:'touches',title:'Touches and bounces, by game',head:['Game','Players a side','Touches a side','Bounces allowed'],rows:[
   ['Singles','1','2','1'],['Doubles','2','Up to 3, no player twice in a row','1 for men, 2 for women and juniors'],['Triples','3','Up to 3, no player twice in a row','1 for men, 2 for women and juniors']],
   note:'These are the numbers of the official game. Any part of the body counts as a touch: feet, thighs, chest and head. Hands and arms never.'},
  {k:'list',id:'scoring',title:'How scoring works',items:[
   'You win a point when the other side cannot send the ball back over the net within its touches and bounces.',
   'A set goes to the first side to reach 11 points with a two-point lead. If it stays close, the set ends at 15 at the latest.',
   'The first side to win two sets wins the match.',
   'Touching the net, or playing the ball with a hand or arm, gives the point to the other side.']},
  {k:'table',id:'at-home',title:'Easier rules for kids and beginners',intro:'Our suggestion for a first game in the yard, the park or on the beach. Start easy, then move up a level when rallies get long.',head:['Level','Bounces','Touches a side','Net'],rows:[
   ['Starting out','2','3, and one may be a catch for the youngest','Knee high: a rope or a line of cones'],['Getting good','1','3','About waist high'],['Official','1','2 in singles, 3 in teams','1.10 m']],
   note:'The starting and middle levels are house rules, not official ones. Agree on them before the first point.'},
  {k:'callout',id:'mistakes',title:'Common faults',tone:'mistakes',items:['Letting the ball bounce one time too many on your side.','Using a hand or an arm to stop the ball.','Touching the net with your body or foot.','In teams, the same player touching the ball twice in a row.']},
  {k:'callout',id:'tip',title:'Coach’s tip',tone:'tip',text:'Football tennis is first-touch practice in disguise. Ask players to use the first touch to set the ball up and the second to aim it, and to point at where they want it to land before they kick.'}],
 faq:[{q:'Is football tennis a real sport?',a:'Yes. It began in Czechoslovakia in the 1920s, when Slavia Prague players kicked a ball over a rope, and today it is also called futnet. It has international federations and world championships.'},
  {q:'Can you head the ball in football tennis?',a:'Yes. You may use any part of your body except your hands and arms, so heading is allowed. In US youth soccer, players aged 10 and under do not head the ball in matches, so kids that age can keep it to feet, thighs and chest.'},
  {q:'How high is the net in football tennis?',a:'1.10 m in the official game. For young children, a knee-high rope or a line of cones works better.'},
  {q:'How many touches do you get in soccer tennis?',a:'In singles, two. In doubles and triples, the team shares up to three touches, and no player may touch the ball twice in a row.'},
  {q:'How many points is a game of football tennis?',a:'A set is played to 11 points and must be won by two, ending at 15 at the latest. The first side to win two sets wins the match.'}],
 quizName:'football tennis',quiz:[
  q('Which part of the body can you NOT use in football tennis?',['Your hands and arms','Your head','Your chest'],0,'Any part of the body is allowed except the hands and arms.'),
  q('In doubles, how many touches can a team use?',['Up to three','Only one','As many as they like'],0,'A team shares up to three touches, and no player may touch the ball twice in a row.'),
  q('The score is 11 to 10. Has the set ended?',['No: you must win by two points','Yes: 11 points wins','Yes: the set is always over at 11'],0,'A set needs 11 points and a two-point lead, up to 15 at the latest.')],
 tryIt:[{href:'/games/soccer-tennis-game',name:'Futbol Tennis, the game',line:'Free in the browser: trap, lob and drop shot over the net'},
  {href:'/learn/soccer-drills/thigh-and-chest-control',name:'Thigh and chest control drill',line:'Bring a ball down from the air, then play it'},
  {href:'/games/soccer-juggling-game',name:'Juggling game',line:'Keep the ball up, a skill football tennis needs'}],
 links:[{path:`${T}/first-touch`,name:'First touch',line:'The touch that decides what you can do next'},{path:'/learn/soccer-drills/first-touch',name:'First touch drills',line:'Receiving and controlling the ball'},
  {path:'/learn/soccer-drills/wall-passing',name:'Wall passing drill',line:'Touch and pass against a wall at home'},{path:`${R}/heading-rules-for-kids`,name:'Heading rules for kids',line:'When young players may head the ball'},
  {path:`${R}/futsal-vs-soccer`,name:'Futsal vs soccer',line:'Another small-sided game with its own rules'}],
 about:'Football tennis (soccer tennis, futnet)',image:'/games/futbol-tennis-soccer-tennis-game-og.jpg',imageAlt:'Two players rally a football over a net on a court by the sea',
 sources:'Sources: UNIF (Union Internationale de Futnet), “Futnet at a glance”, and the Wikipedia article on football tennis, for the history, the court and net, touches and bounces, and scoring. The kids’ levels and the home set-up are our suggestions, not official rules. US heading guidance: U.S. Soccer.'};

export const ASK_PAGES:readonly GapPage[]=[FREE_KICKS,SCORE_FROM,OFFSIDE,SPANISH,U_MEANING,LINEUP,FOOTBALL_TENNIS];

/** Links INTO the question pages from related pages that are NOT protected and had under 200 Google impressions in the 28 days to
 *  Dec 3 2026 (Search Console page table, read Dec 5). Merged into the "Keep reading" gap-guide group by lib/site/mesh.ts gapInLinks.
 *  Left out on purpose (protected or 200+): fouls-and-free-kicks, handball, goal-kick, offside, substitutions-and-game-length, the
 *  hubs, abbreviations, the age-groups chart. */
type In={path:string;en:readonly [string,string];es:readonly [string,string]};
const I=(l:{path:string;name:string;line:string},es:readonly [string,string]):In=>({path:l.path,en:[l.name,l.line],es});
const FK=I(ASK_LINK.freeKicks,['Tiro libre directo e indirecto','Qué faltas dan cada uno y el brazo en alto']);
const SC=I(ASK_LINK.scoreFrom,['¿Se puede marcar directo?','Saque de banda, córner, saque de meta y más']);
const OF=I(ASK_LINK.offside,['Cómo explicar el fuera de juego','Cinco pasos y un juego para practicarlo']);
const SP=I(ASK_LINK.spanish,['Posiciones del fútbol en inglés','Goalkeeper, fullback, winger, striker']);
const UM=I(ASK_LINK.uMeaning,['Qué significa Sub en fútbol','Sub-12, Sub-17 y la fecha de corte']);
const LU=I(ASK_LINK.lineup,['Once inicial','Qué es la alineación titular y cómo se elige']);
const FT=I(ASK_LINK.footballTennis,['Reglas del fútbol tenis','La cancha, los toques, los botes y los puntos']);/* Dec 17 2026 */
const RAW_INLINKS:Readonly<Record<string,readonly In[]>>={
 [`${R}/advantage`]:[FK],[`${R}/drop-ball`]:[SC],[`${R}/kick-off`]:[SC],[`${R}/corner-kick`]:[SC],[`${R}/throw-in`]:[SC],[`${R}/build-out-line`]:[OF,FK],
 [`${R}/referee-signals`]:[FK,OF],[`${R}/goalkeeper-rules`]:[FK,SC],[`${T}/free-kick-wall`]:[FK],[`${T}/set-piece`]:[SC,FK],[`${T}/offside-trap`]:[OF],[`${T}/high-line`]:[OF],
 [`${P}/goalkeeper`]:[SP],[`${P}/fullback`]:[SP],[`${P}/wingback`]:[SP],[`${P}/winger`]:[SP],[`${P}/striker`]:[SP],[`${P}/types-of-midfielders`]:[SP],
 '/learn/soccer-drills/u8':[UM],'/learn/soccer-drills/u10':[UM],'/learn/soccer-drills/u12':[UM],'/learn/soccer-practice-plans/u8-first-practice':[UM],'/learn/soccer-practice-plans/u10-first-practice':[UM],'/learn/soccer-practice-plans/u12-first-practice':[UM],
 /* Dec 17 2026 (SEO batch 1): football tennis, from first-touch drill pages (checked non-protected by tests/seo-protected-pages.cjs) */'/learn/soccer-drills/thigh-and-chest-control':[FT],'/learn/soccer-drills/wall-passing':[FT],
 [`${F}/11v11-4-3-3`]:[LU],[`${F}/11v11-4-4-2`]:[LU],[`${F}/9v9-3-2-3`]:[LU],[`${F}/7v7-2-3-1`]:[LU],
};
/** Only links to pages that are built (ASK_PAGES). */
export const ASK_INLINKS:Readonly<Record<string,readonly In[]>>=Object.fromEntries(Object.entries(RAW_INLINKS).map(([k,v])=>[k,v.filter(i=>ASK_PAGES.some(p=>p.path===i.path))]).filter(([,v])=>v.length));
