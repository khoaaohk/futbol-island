import type {PitchSpot} from '@/components/site/visual/Visuals';
import type {QuizQuestion} from './guideQuiz';
import type {GapPage} from './gapPages';
import {diagramUrl,formationImage} from './guides';
import {playLessonHref} from './playLinks';
import {SIZES_SEASON} from './sizes';
/**
 * The AGE-GROUP GAME GUIDES (SEO "win the specific searches", Dec 1 2026): one page per U.S. Soccer age band, at
 * /learn/soccer-age-groups/u8, u10, u12 and u14. Search Console and Google's suggestions show parents and new coaches search
 * "u10 soccer rules", "u10 soccer field dimensions", "u12 soccer game length", "u8 soccer ball size", "can u13 head the ball":
 * many small questions about ONE age group. The size charts answer one question across all ages; these pages answer every
 * question for one age, with the positions on a tappable pitch, the lineup builder for that format and the age's drills.
 * Rendered by components/site/visual/GapPageView.tsx (the gap-page view), one static route each.
 *
 * Why four pages and not one per U-number: U.S. Soccer's standards give the same game to U6, U7 and U8 (4v4), to U9 and U10
 * (7v7), to U11 and U12 (9v9) and to U13 and U14 (11v11, 2 x 35 min). A page per U-number would repeat the same numbers, so
 * each band is one page that names every U-number in it. No Spanish twin: these are US standards, and Spanish-speaking
 * countries group players by their own categories (benjamín, alevín, infantil…), which would need their own page.
 *
 * SOURCES: only the figures already checked for lib/site/sizes.ts (U.S. Soccer small-sided standards; US Youth Soccer Policy on
 * Players and Playing Rules, December 5 2025, Rules 303 and 305; IFAB Laws of the Game, Laws 1, 2 and 11; the 2026-27 August 1
 * age cycle) and lib/site/rules.ts (build-out line; heading rules by body). Feet and metres are the sourced yards converted
 * (1 yd = 3 ft = 0.9144 m) and rounded to the nearest whole metre; the 11v11 metres are the Law 1 figures.
 * Positions are coaching shapes (the site's default formation for each format, lib/site/tools/lineup.ts DEFAULT_FORMATION),
 * never a rule: the pages say so.
 */
export const AGE_UPDATED='2026-12-01';
const A='/learn/soccer-age-groups',D='/learn/soccer-drills',PP='/learn/soccer-practice-plans',R='/learn/soccer-rules',QZ='/learn/quizzes',T='/tools';
const q=(qq:string,options:string[],correct:number,explain:string):QuizQuestion=>({q:qq,options,correct,explain});
const born=(n:number)=>`Aug 1, ${2026-n} to Jul 31, ${2027-n}`;
const LEAGUE=`Typical US youth standards for the ${SIZES_SEASON} season. Your league can set its own rules, so check its rule sheet.`;
const HUB={name:'Soccer age groups',path:A};
const L={ages:{path:A,name:'Soccer age groups explained',line:`U6 to U19 and the birth dates for ${SIZES_SEASON}`},
 field:{path:'/learn/soccer-field-size-by-age',name:'Soccer field size by age',line:'Every age group’s field and goal in one chart'},
 ball:{path:'/learn/soccer-ball-size-by-age',name:'Soccer ball size by age',line:'Size 3, 4 or 5, and how to measure a ball'},
 head:{path:`${R}/heading-rules-for-kids`,name:'Heading rules for kids',line:'What U.S. Soccer, US Youth Soccer and England say'},
 build:{path:`${R}/build-out-line`,name:'The build-out line in 7v7',line:'Who waits behind it, and when they may cross'},
 offside:{path:`${R}/offside`,name:'The offside rule',line:'Offside in plain words, with diagrams'},
 timer:{path:`${T}/soccer-match-timer`,name:'Soccer match timer',line:'A game clock with the halves or quarters of each age group'},
 gen:{path:`${T}/soccer-practice-plan-generator`,name:'Practice plan generator',line:'A timed practice for your age group and theme'},
 time:{path:`${R}/substitutions-and-game-length`,name:'Game length and substitutions',line:'How long games last at every age'}};
/** The age guide for each band's neighbours, so every page links the one before and after. */
const AGE_LINK=(u:'u8'|'u10'|'u12'|'u14')=>({u8:{path:`${A}/u8`,name:'U8 soccer guide (U6 to U8)',line:'4v4: no goalkeepers, size 3 ball, four quarters'},
 u10:{path:`${A}/u10`,name:'U10 soccer guide (U9 and U10)',line:'7v7: build-out line, size 4 ball, no heading'},
 u12:{path:`${A}/u12`,name:'U12 soccer guide (U11 and U12)',line:'9v9: offside from halfway, size 4 ball'},
 u14:{path:`${A}/u14`,name:'U14 soccer guide (U13 and U14)',line:'11v11 on a full field, size 5 ball'}})[u];

/* ---- U8: 4v4 (U6, U7, U8) ------------------------------------------------------------------------------------------- */
const DIAMOND:readonly PitchSpot[]=[
 {id:'back',abbr:'B',name:'Back',x:50,y:16,job:'The last player when the other team attacks. Stays goal side of the ball, then passes or dribbles out. There is no goalkeeper, so the back is the one who stops easy goals.'},
 {id:'left',abbr:'L',name:'Left side',x:16,y:44,job:'Gives width on the left: stands wide so the ball can be passed to them, then dribbles forward. Helps the back when the ball is lost.'},
 {id:'right',abbr:'R',name:'Right side',x:84,y:44,job:'The same job on the right: wide when we have the ball, back toward the middle when we lose it.'},
 {id:'front',abbr:'F',name:'Front',x:50,y:74,job:'The player nearest the other goal. Turns and shoots, or holds the ball for a teammate. At this age the front player should defend too, straight away.'}];
const U8:GapPage={key:'u8',path:`${A}/u8`,hub:HUB,crumb:'U8 soccer (U6 to U8)',rail:'U8 soccer',updated:AGE_UPDATED,
 title:'U8 Soccer Rules and Field Size: 4v4 for U6, U7 and U8',
 desc:'U8 soccer rules for parents and new coaches: 4v4 with no goalkeepers, field 25-35 x 15-25 yards, size 3 ball, four 10-minute quarters, no offside.',
 h1:'U8 soccer: rules, field size and ball for U6, U7 and U8',
 answer:'In the U.S. Soccer standards, U6, U7 and U8 teams all play the same game: 4v4 with no goalkeepers, on a field 25 to 35 yards long and 15 to 25 yards wide, with goals no bigger than 4 x 6 feet, a size 3 ball and four quarters of 10 minutes. There is no offside and no heading.',
 facts:[{icon:'people',label:'Players',value:'4v4, no goalkeeper',href:'#game-day'},{icon:'ruler',label:'Field',value:'25-35 x 15-25 yd',href:'#field'},{icon:'ball',label:'Ball',value:'Size 3',href:'#game-day'},{icon:'clock',label:'Game',value:'4 x 10 minutes',href:'#game-day'}],
 blocks:[
  {k:'table',id:'game-day',title:'U8 soccer at a glance',head:['Rule','U6, U7 and U8','Source'],rows:[
   ['Players on the field','4 a side, no goalkeepers','U.S. Soccer'],['Game length','Four quarters of 10 minutes (40 minutes of play)','U.S. Soccer'],['Ball','Size 3: 23 to 24 inches around','U.S. Soccer, US Youth Soccer'],
   ['Goal','At most 4 ft high and 6 ft wide','U.S. Soccer'],['Offside','None','U.S. Soccer'],['Heading','None: players aged 10 and under do not head the ball','US Youth Soccer Rule 305'],
   ['Born (U8)',born(8),'August 1 cycle'],['Born (U7)',born(7),'August 1 cycle'],['Born (U6)',born(6),'August 1 cycle']],
   note:`${LEAGUE} England’s FA uses different games at these ages: 3v3 at under-7 and 5v5 at under-8.`},
  {k:'table',id:'field',title:'U8 soccer field dimensions',intro:'The standards give a range, so the field fits the space a club has. Mark the shorter end of the range for U6.',head:['','Yards','Feet','Metres'],rows:[
   ['Length','25 to 35 yd','75 to 105 ft','23 to 32 m'],['Width','15 to 25 yd','45 to 75 ft','14 to 23 m'],['Goal (largest)','2 yd wide, 1⅓ yd high','6 ft wide, 4 ft high','1.8 m x 1.2 m']],
   note:'Yards from the U.S. Soccer small-sided standards; feet and metres converted and rounded. A 4v4 field usually has no penalty area: check your league’s field diagram.'},
  {k:'pitch',id:'positions',title:'Positions in 4v4: a diamond',intro:'4v4 has no goalkeeper and no fixed positions in the rules. Many coaches use a diamond so children spread out. Tap a spot to see its job, and swap children around every quarter.',spots:DIAMOND,pitchTitle:'A 4v4 diamond',pitchDesc:'Four players in a diamond: one back, two sides and one front, with no goalkeeper.',more:'Rotate everyone through every spot. At this age the goal is touches on the ball, not a fixed position.'},
  {k:'list',id:'rules',title:'Rules that are different at U8',items:['No goalkeepers: nobody may pick the ball up, so every child plays with their feet.','No offside, so the front player may stand anywhere.',
   'No heading in games or practice for players aged 10 and under (US Youth Soccer Rule 305).','Four short quarters give children a rest and the coach three easy times to rotate players.',
   'Small goals, a small field and a size 3 ball keep every child near the ball. U.S. Soccer chose 4v4 so each child gets more touches.']},
  {k:'steps',id:'checklist',title:'First U8 game day checklist',items:[{icon:'ball',t:'A size 3 ball',d:'Check the 3 printed near the valve. A bigger ball is harder for small feet.'},{icon:'shirt',t:'Shin guards and water',d:'Shin guards under the socks, a full water bottle and a snack for after.'},
   {icon:'rotation',t:'A fair rotation',d:'With 6 to 8 children for 4 spots, plan who sits out each quarter so minutes are equal.'},{icon:'whistle',t:'One message per child',d:'Pick one thing to praise: a brave dribble, a shot, helping a teammate.'}]},
  {k:'callout',id:'tip',title:'Coach tip',tone:'tip',text:'Ask every child to touch the ball 100 times at each practice. Games of 1v1 and 2v2 on tiny fields do this better than lines or laps.'}],
 faq:[{q:'How many players are on a U8 soccer team on the field?',a:'Four, with no goalkeeper, in the U.S. Soccer standards. Most U8 squads have six to eight players so children can rotate.'},
  {q:'What size soccer ball does U8 use?',a:'A size 3, 23 to 24 inches around. U6, U7 and U8 all use a size 3 in US youth standards.'},
  {q:'How long is a U8 soccer game?',a:'Four quarters of 10 minutes, so 40 minutes of play, in the U.S. Soccer standards. Leagues may change it a little.'},
  {q:'Is there offside in U8 soccer?',a:'No. 4v4 has no offside and no goalkeepers. Offside starts at 7v7, in the U9 and U10 age groups.'},
  {q:'What age is U8 soccer?',a:`Players aged 8 and under. For the ${SIZES_SEASON} season with an August 1 cut-off, U8 means born from ${born(8)}.`}],
 quizName:'U8 soccer',quiz:[
  q('How many players does each U8 team have on the field?',['4, with no goalkeeper','7, with a goalkeeper','5, with a goalkeeper'],0,'U6, U7 and U8 play 4v4 with no goalkeepers in the U.S. Soccer standards.'),
  q('Which ball size is right for U8?',['Size 3','Size 4','Size 5'],0,'Size 3 up to U8; size 4 from U9 to U12; size 5 from U13.'),
  q('Is there offside in 4v4?',['Yes, from the halfway line','No','Only in the last quarter'],1,'4v4 has no offside. It starts in 7v7.')],
 tryIt:[{href:`${D}/u8`,name:'U8 soccer drills',line:'Games and drills for 7 and 8 year olds, with set-up drawings'},
  {href:`${PP}/u8-first-practice`,name:'Your first U8 practice',line:'A timed first session: what to set up and say'},
  {href:playLessonHref('learn7_carry'),name:'Dribble on the island',line:'A free lesson in the game: carry the ball forward'}],
 links:[AGE_LINK('u10'),{path:`${D}/u6`,name:'U6 soccer drills',line:'Games for 5 and 6 year olds'},{path:PP,name:'Soccer practice plans by age',line:'Timed sessions from U6 to U12'},L.ages,L.ball,L.field,L.head,L.timer,{path:`${T}/soccer-playing-time-calculator`,name:'Playing time calculator',line:'Equal minutes for every child'}],
 about:'U8 soccer rules',image:diagramUrl('soccer-field-size-by-age-chart.png'),imageAlt:'Youth soccer field sizes by age',lessons:['learn7_carry'],
 sources:`Sources: U.S. Soccer small-sided standards (players, field, goal, length, ball); US Youth Soccer Policy on Players and Playing Rules, December 5 2025 (Rule 303 ball sizes, Rule 305 heading); the ${SIZES_SEASON} August 1 age cycle (US Youth Soccer, US Club Soccer, AYSO); England’s FA Future Fit formats. The diamond is a coaching shape, not a rule.`};

/* ---- U10: 7v7 (U9, U10) ------------------------------------------------------------------------------------------- */
const S7:readonly PitchSpot[]=[
 {id:'gk',abbr:'GK',name:'Goalkeeper',x:50,y:4,job:'Uses hands in the penalty area. In 7v7 the keeper may not punt or drop-kick: roll, throw or pass short to a defender, and the other team must wait behind the build-out line.',href:'/learn/soccer-positions/goalkeeper'},
 {id:'ld',abbr:'D',name:'Defenders (2)',x:30,y:20,job:'Two defenders split wide when the keeper has the ball, so there is a short pass on each side. Without the ball they stay between the ball and the goal.',href:'/learn/soccer-positions/center-back'},
 {id:'rd',abbr:'D',name:'Defender',x:70,y:20,job:'',to:'ld'},
 {id:'lm',abbr:'M',name:'Wide midfielders (2)',x:13,y:46,job:'Stay wide near the touchline to stretch the field, receive, and dribble or pass forward. Track back when the ball is lost.',href:'/learn/soccer-positions/winger'},
 {id:'cm',abbr:'CM',name:'Center midfielder',x:50,y:41,job:'The link: shows for the ball from the defenders, turns and passes forward. Often the busiest child on the field.',href:'/learn/soccer-positions/central-midfielder'},
 {id:'rm',abbr:'M',name:'Wide midfielder',x:87,y:46,job:'',to:'lm'},
 {id:'f',abbr:'F',name:'Forward',x:50,y:74,job:'Plays highest up the field and finishes. Offside counts only past the build-out line, so time runs from there.',href:'/learn/soccer-positions/striker'}];
const U10:GapPage={key:'u10',path:`${A}/u10`,hub:HUB,crumb:'U10 soccer (U9 and U10)',rail:'U10 soccer',updated:AGE_UPDATED,
 title:'U10 Soccer Rules: 7v7 Field Size, Build-Out Line, Ball 4',
 desc:'U10 soccer rules in one page: 7v7 with goalkeepers, field 55-65 x 35-45 yards, size 4 ball, two 25-minute halves, the build-out line, no punts, no heading.',
 h1:'U10 soccer: rules, field size and ball for U9 and U10',
 answer:'In the U.S. Soccer standards, U9 and U10 teams play 7v7 with goalkeepers, on a field 55 to 65 yards long and 35 to 45 yards wide, with a size 4 ball and two halves of 25 minutes. The field has a build-out line in each half, goalkeepers may not punt, offside counts only past the build-out line, and there is no heading.',
 facts:[{icon:'people',label:'Players',value:'7v7 with keepers',href:'#game-day'},{icon:'ruler',label:'Field',value:'55-65 x 35-45 yd',href:'#field'},{icon:'ball',label:'Ball',value:'Size 4',href:'#game-day'},{icon:'clock',label:'Game',value:'2 x 25 minutes',href:'#game-day'}],
 blocks:[
  {k:'table',id:'game-day',title:'U10 soccer at a glance',head:['Rule','U9 and U10','Source'],rows:[
   ['Players on the field','7 a side: a goalkeeper and 6','U.S. Soccer'],['Game length','Two halves of 25 minutes (50 minutes of play)','U.S. Soccer'],['Ball','Size 4: 25 to 26 inches around','U.S. Soccer, US Youth Soccer'],
   ['Goal','At most 6.5 ft high and 18.5 ft wide (6.5 x 12 ft recommended)','U.S. Soccer'],['Build-out line','Yes, halfway between the penalty area and the halfway line','U.S. Soccer'],
   ['Offside','Only between the build-out line and the goal line','U.S. Soccer'],['Goalkeeper punts','Not allowed; a punt gives an indirect free kick','U.S. Soccer'],
   ['Heading','None: players aged 10 and under do not head the ball','US Youth Soccer Rule 305'],['Born (U10)',born(10),'August 1 cycle'],['Born (U9)',born(9),'August 1 cycle']],
   note:`${LEAGUE} England’s FA plays 5v5 at under-9 and 7v7 at under-10 and under-11.`},
  {k:'table',id:'field',title:'U10 soccer field dimensions',intro:'A 7v7 field is about half a full-size field. The dashed build-out lines cross it in each half.',head:['','Yards','Feet','Metres'],rows:[
   ['Length','55 to 65 yd','165 to 195 ft','50 to 59 m'],['Width','35 to 45 yd','105 to 135 ft','32 to 41 m'],['Goal (largest)','6.5 ft x 18.5 ft','6.5 ft high, 18.5 ft wide','2.0 m x 5.6 m'],['Goal (recommended)','6.5 ft x 12 ft','6.5 ft high, 12 ft wide','2.0 m x 3.7 m']],
   note:'Yards and goal sizes from the U.S. Soccer small-sided standards; feet and metres converted and rounded. The penalty-area size on a 7v7 field is set by your league’s field diagram.'},
  {k:'pitch',id:'positions',title:'U10 positions in a 2-3-1',intro:'The 2-3-1 is the most common 7v7 shape: 2 defenders, 3 midfielders and 1 forward in front of the goalkeeper. It is a coaching choice, not a rule. Tap a spot.',spots:S7,pitchTitle:'A 7v7 team in a 2-3-1',pitchDesc:'A goalkeeper, two defenders, three midfielders and one forward.',more:'Other 7v7 shapes are the 3-2-1, 2-2-2 and 3-1-2. Each has its own page under 7v7 formations.'},
  {k:'list',id:'rules',title:'Rules that are new at U10',items:['Goalkeepers arrive. A child in goal may use hands inside the penalty area.','The build-out line: when your keeper has the ball or you have a goal kick, the other team waits behind it until the ball is in play.',
   'No punts or drop kicks by the goalkeeper, so teams learn to pass out from the back.','Offside starts, but only past the build-out line: nobody is offside between the halfway line and the build-out line.',
   'Still no heading for players aged 10 and under (US Youth Soccer Rule 305).','Halves of 25 minutes replace the four quarters of 4v4.']},
  {k:'steps',id:'checklist',title:'U10 game day checklist',items:[{icon:'ball',t:'A size 4 ball',d:'The step up from size 3. Use it at home too, so first touch feels the same as in games.'},{icon:'lineup',t:'A 7v7 lineup',d:'Write who plays where in each half. Keepers swap at half-time so more children try it.'},
   {icon:'rotation',t:'Equal minutes',d:'With 10 to 12 players for 7 spots, plan the substitutions before kick-off.'},{icon:'whistle',t:'Practise the build-out',d:'Rehearse the short pass from the keeper to a wide defender: it happens many times a game.'}]},
  {k:'callout',id:'mistakes',title:'Common mistakes at U10',tone:'mistakes',items:['Defenders staying close to the keeper on a goal kick: split wide so the short pass is open.','One child kept in goal all season: rotate the keeper so every child learns to play with feet.','Booting the ball long: the build-out line exists to reward the short pass.']}],
 faq:[{q:'How many players are on the field in U10 soccer?',a:'Seven a side: a goalkeeper and six field players, in the U.S. Soccer standards. Squads are usually 10 to 12 players.'},
  {q:'How long is a U10 soccer game?',a:'Two halves of 25 minutes, so 50 minutes of play, in the U.S. Soccer standards. Some leagues use quarters instead.'},
  {q:'What size are U10 soccer goals and field?',a:'The field is 55 to 65 yards long and 35 to 45 yards wide. The largest goal is 6.5 feet high and 18.5 feet wide; U.S. Soccer recommends 6.5 x 12 feet.'},
  {q:'Is there offside in U10 soccer?',a:'Yes, but only between the build-out line and the goal line. A player cannot be offside between the halfway line and the build-out line.'},
  {q:'Can U10 players head the ball?',a:'No. In US Youth Soccer, players aged 10 and under do not head the ball in games or team practice.'}],
 quizName:'U10 soccer',quiz:[
  q('In U10 soccer, may the goalkeeper punt the ball?',['Yes, always','No, it gives an indirect free kick','Only in the second half'],1,'Punts and drop kicks are not allowed in 7v7; a punt gives the other team an indirect free kick.'),
  q('Where can a U10 player be offside?',['Anywhere in the other half','Only past the build-out line','Nowhere'],1,'In 7v7 offside counts only between the build-out line and the goal line.'),
  q('Which ball does U10 use?',['Size 3','Size 4','Size 5'],1,'U9 to U12 play with a size 4 ball.')],
 tryIt:[{href:`${T}/7v7-lineup-builder`,name:'7v7 lineup builder',line:'Opens on a 2-3-1: type the names, print the sheet'},
  {href:`${T}/7v7-substitution-rotation`,name:'7v7 substitution rotation',line:'Fair minutes for 8 to 12 players over two halves'},
  {href:playLessonHref('learn7_roles'),name:'Play 7v7 on the island',line:'A free lesson in the game: the roles in a 7v7 team'}],
 links:[AGE_LINK('u8'),AGE_LINK('u12'),{path:`${D}/u10`,name:'U10 soccer drills',line:'Drills for 9 and 10 year olds, with set-up drawings'},{path:`${PP}/u10-first-practice`,name:'Your first U10 practice',line:'A timed first session for a new coach'},
  {path:'/learn/7v7-soccer-formations',name:'7v7 soccer formations',line:'The four 7v7 shapes compared'},L.build,{path:`${QZ}/7v7-soccer-rules-quiz`,name:'7v7 rules quiz',line:'Test the build-out line, offside and more'},L.ages,L.field,L.head,L.timer],
 about:'U10 soccer rules',image:formationImage('7v7-2-3-1'),imageAlt:'A 7v7 soccer team in a 2-3-1 formation',lessons:['learn7_roles'],
 sources:`Sources: U.S. Soccer small-sided standards (7v7 players, field, goals, length, ball, build-out line, no punts, offside); US Youth Soccer Policy on Players and Playing Rules, December 5 2025 (Rule 303, Rule 305 heading); the ${SIZES_SEASON} August 1 age cycle; England’s FA Future Fit formats. The 2-3-1 is a coaching shape, not a rule.`};

/* ---- U12: 9v9 (U11, U12) ------------------------------------------------------------------------------------------- */
const S9:readonly PitchSpot[]=[
 {id:'gk',abbr:'GK',name:'Goalkeeper',x:50,y:4,job:'The keeper of a bigger goal (up to 7 x 21 feet). From 9v9 there is no build-out line in the U.S. Soccer standards, so goal kicks can be short or long.',href:'/learn/soccer-positions/goalkeeper'},
 {id:'lb',abbr:'LB',name:'Outside backs (2)',x:16,y:21,job:'Defend the sides and step up to join attacks. Hold the line with the center back so forwards are caught offside.',href:'/learn/soccer-positions/fullback'},
 {id:'cb',abbr:'CB',name:'Center back',x:50,y:16,job:'The middle of a back three: organises the line, wins the ball in front of goal, and passes out to a midfielder.',href:'/learn/soccer-positions/center-back'},
 {id:'rb',abbr:'RB',name:'Outside back',x:84,y:21,job:'',to:'lb'},
 {id:'cm1',abbr:'CM',name:'Central midfielders (2)',x:36,y:43,job:'Two players share the middle: one supports the attack while the other covers behind. They link the back three to the front three.',href:'/learn/soccer-positions/central-midfielder'},
 {id:'cm2',abbr:'CM',name:'Central midfielder',x:64,y:43,job:'',to:'cm1'},
 {id:'lw',abbr:'LW',name:'Wingers (2)',x:13,y:70,job:'Wide attackers who dribble at defenders and cross or cut in. Offside counts from the halfway line now, so watch the last defender.',href:'/learn/soccer-positions/winger'},
 {id:'st',abbr:'ST',name:'Striker',x:50,y:77,job:'The central forward: scores, holds the ball up and presses the defenders.',href:'/learn/soccer-positions/striker'},
 {id:'rw',abbr:'RW',name:'Winger',x:87,y:70,job:'',to:'lw'}];
const U12:GapPage={key:'u12',path:`${A}/u12`,hub:HUB,crumb:'U12 soccer (U11 and U12)',rail:'U12 soccer',updated:AGE_UPDATED,
 title:'U12 Soccer Rules: 9v9 Field Size, Offside, Game Length',
 desc:'U12 soccer rules: 9v9 with goalkeepers, field 70-80 x 45-55 yards, size 4 ball, two 30-minute halves, offside from the halfway line, heading limits.',
 h1:'U12 soccer: rules, field size and ball for U11 and U12',
 answer:'In the U.S. Soccer standards, U11 and U12 teams play 9v9 with goalkeepers, on a field 70 to 80 yards long and 45 to 55 yards wide, with a size 4 ball and two halves of 30 minutes. Offside counts from the halfway line as in the full game, there is no build-out line, and in US Youth Soccer players aged 11 and 12 may head the ball in games with limits in practice.',
 facts:[{icon:'people',label:'Players',value:'9v9 with keepers',href:'#game-day'},{icon:'ruler',label:'Field',value:'70-80 x 45-55 yd',href:'#field'},{icon:'ball',label:'Ball',value:'Size 4',href:'#game-day'},{icon:'clock',label:'Game',value:'2 x 30 minutes',href:'#game-day'}],
 blocks:[
  {k:'table',id:'game-day',title:'U12 soccer at a glance',head:['Rule','U11 and U12','Source'],rows:[
   ['Players on the field','9 a side: a goalkeeper and 8','U.S. Soccer'],['Game length','Two halves of 30 minutes (60 minutes of play)','U.S. Soccer'],['Ball','Size 4: 25 to 26 inches around','U.S. Soccer, US Youth Soccer'],
   ['Goal','At most 7 ft high and 21 ft wide (6.5 x 18.5 ft recommended)','U.S. Soccer'],['Build-out line','None in the U.S. Soccer standards; some leagues add one','U.S. Soccer'],
   ['Offside','Yes, from the halfway line, as in the Laws of the Game','U.S. Soccer, IFAB Law 11'],
   ['Heading','Allowed in games; in practice at most 25 headers a week per player','US Youth Soccer Rule 305'],['Born (U12)',born(12),'August 1 cycle'],['Born (U11)',born(11),'August 1 cycle']],
   note:`${LEAGUE} U.S. Soccer’s 2015 advice is stricter on heading: practice only, for ages 11 to 13. England’s FA plays 7v7 at under-11 and 9v9 at under-12 and under-13.`},
  {k:'table',id:'field',title:'U12 soccer field dimensions',intro:'A 9v9 field is a smaller copy of the full field, with offside from the halfway line.',head:['','Yards','Feet','Metres'],rows:[
   ['Length','70 to 80 yd','210 to 240 ft','64 to 73 m'],['Width','45 to 55 yd','135 to 165 ft','41 to 50 m'],['Goal (largest)','7 ft x 21 ft','7 ft high, 21 ft wide','2.1 m x 6.4 m'],['Goal (recommended)','6.5 ft x 18.5 ft','6.5 ft high, 18.5 ft wide','2.0 m x 5.6 m']],
   note:'Yards and goal sizes from the U.S. Soccer small-sided standards; feet and metres converted and rounded. Penalty-area sizes on a 9v9 field come from your league’s field diagram.'},
  {k:'pitch',id:'positions',title:'U12 positions in a 3-2-3',intro:'The 3-2-3 gives width at the back and at the front, and it leads straight into the 4-3-3 of 11v11. It is a coaching choice, not a rule. Tap a spot.',spots:S9,pitchTitle:'A 9v9 team in a 3-2-3',pitchDesc:'A goalkeeper, three defenders, two central midfielders and three forwards.',more:'Other 9v9 shapes are the 3-3-2, 4-3-1, 2-3-2-1 and 3-1-3-1, each on its own page under 9v9 formations.'},
  {k:'list',id:'rules',title:'Rules that are new at U12',items:['Full offside, from the halfway line: the back line can step up together to catch forwards.','No build-out line in the U.S. Soccer standards, so the keeper and defenders choose short or long.',
   'Heading may begin: in US Youth Soccer, players aged 11 and 12 may head in games, with at most 25 headers a week in practice. Some leagues follow U.S. Soccer’s stricter advice of practice only.','Two players more on a bigger field: positions start to look like the full game.',
   'Halves grow to 30 minutes.']},
  {k:'steps',id:'checklist',title:'U12 game day checklist',items:[{icon:'lineup',t:'A 9v9 lineup',d:'Name the back three and who steps up for offside. Decide who takes goal kicks.'},{icon:'flag',t:'Explain offside once',d:'Before the first game, walk the team through the halfway line and the second-last defender.'},
   {icon:'rotation',t:'Equal minutes',d:'With 12 to 14 players for 9 spots, plan the changes for both halves.'},{icon:'ball',t:'Still a size 4',d:'Same ball as U10, so no new ball needed until U13.'}]},
  {k:'callout',id:'tip',title:'Coach tip',tone:'tip',text:'Teach the back three to move as one line. A line that moves together makes offside work for you; a line that stays behind makes it work for the other team.'}],
 faq:[{q:'How many players are on the field in U12 soccer?',a:'Nine a side: a goalkeeper and eight field players, in the U.S. Soccer standards.'},
  {q:'How long is a U12 soccer game?',a:'Two halves of 30 minutes, so 60 minutes of play, in the U.S. Soccer standards.'},
  {q:'How big is a U12 soccer field?',a:'70 to 80 yards long and 45 to 55 yards wide. The largest goal is 7 feet high and 21 feet wide; U.S. Soccer recommends 6.5 x 18.5 feet.'},
  {q:'Is there offside in U12 soccer?',a:'Yes, from the halfway line, as in the full game. There is no build-out line in 9v9 in the U.S. Soccer standards.'},
  {q:'Can U12 players head the ball?',a:'In US Youth Soccer, yes in games, with at most 25 headers a week per player in practice. U.S. Soccer’s 2015 advice was practice only for ages 11 to 13, and some leagues follow it.'}],
 quizName:'U12 soccer',quiz:[
  q('How many players does each U12 team have on the field?',['7','9','11'],1,'U11 and U12 play 9v9 in the U.S. Soccer standards.'),
  q('Where does offside start in 9v9?',['At the build-out line','At the halfway line','There is no offside'],1,'9v9 uses offside from the halfway line, as in the full game.'),
  q('Which ball does U12 use?',['Size 3','Size 4','Size 5'],1,'U9 to U12 use a size 4. Size 5 starts at U13.')],
 tryIt:[{href:`${T}/9v9-lineup-builder`,name:'9v9 lineup builder',line:'Opens on a 3-2-3: type the names, print the sheet'},
  {href:`${T}/9v9-substitution-rotation`,name:'9v9 substitution rotation',line:'Fair minutes for 10 to 14 players'},
  {href:playLessonHref('learn9_shape'),name:'Play 9v9 on the island',line:'A free lesson in the game: the 9v9 shape'}],
 links:[AGE_LINK('u10'),AGE_LINK('u14'),{path:`${D}/u12`,name:'U12 soccer drills',line:'Drills for 11 and 12 year olds'},{path:`${PP}/u12-first-practice`,name:'Your first U12 practice',line:'A timed first session for a new coach'},
  {path:'/learn/9v9-soccer-formations',name:'9v9 soccer formations',line:'The 9v9 shapes compared'},{path:`${QZ}/9v9-soccer-rules-quiz`,name:'9v9 rules quiz',line:'Offside, goal kicks and more'},L.offside,L.head,L.ages,L.field,L.timer],
 about:'U12 soccer rules',image:formationImage('9v9-3-2-3'),imageAlt:'A 9v9 soccer team in a 3-2-3 formation',lessons:['learn9_shape'],
 sources:`Sources: U.S. Soccer small-sided standards (9v9 players, field, goals, length, ball); IFAB Laws of the Game, Law 11 (offside); US Youth Soccer Policy on Players and Playing Rules, December 5 2025 (Rule 303, Rule 305 heading); U.S. Soccer, Recognize to Recover (2015); the ${SIZES_SEASON} August 1 age cycle; England’s FA Future Fit formats. The 3-2-3 is a coaching shape, not a rule.`};

/* ---- U14: 11v11 (U13, U14) ------------------------------------------------------------------------------------------- */
const S11:readonly PitchSpot[]=[
 {id:'gk',abbr:'GK',name:'Goalkeeper',x:50,y:4,job:'Now in a full-size goal: 8 yards wide and 8 feet high. Commands the penalty area on crosses.',href:'/learn/soccer-positions/goalkeeper'},
 {id:'lb',abbr:'LB',name:'Fullbacks (2)',x:12,y:24,job:'Defend the wide areas and overlap the wingers. Numbers 2 and 3 by custom.',href:'/learn/soccer-positions/fullback'},
 {id:'cb1',abbr:'CB',name:'Center backs (2)',x:36,y:17,job:'A pair in the middle: one challenges, the other covers. Head clear, block shots, start attacks. Numbers 4 and 5.',href:'/learn/soccer-positions/center-back'},
 {id:'cb2',abbr:'CB',name:'Center back',x:64,y:17,job:'',to:'cb1'},
 {id:'rb',abbr:'RB',name:'Fullback',x:88,y:24,job:'',to:'lb'},
 {id:'cdm',abbr:'CDM',name:'Defensive midfielder',x:50,y:36,job:'Sits in front of the center backs, wins the ball and passes simply. Number 6.',href:'/learn/soccer-positions/defensive-midfielder'},
 {id:'cm1',abbr:'CM',name:'Central midfielders (2)',x:30,y:51,job:'Box-to-box players who link defense and attack, arrive in the box and press. Numbers 8 and 10.',href:'/learn/soccer-positions/central-midfielder'},
 {id:'cm2',abbr:'CM',name:'Central midfielder',x:70,y:51,job:'',to:'cm1'},
 {id:'lw',abbr:'LW',name:'Wingers (2)',x:12,y:76,job:'Attack the full back one against one, cross, or cut inside to shoot. Numbers 7 and 11.',href:'/learn/soccer-positions/winger'},
 {id:'st',abbr:'ST',name:'Striker',x:50,y:85,job:'The number 9: scores, holds the ball up and leads the press.',href:'/learn/soccer-positions/striker'},
 {id:'rw',abbr:'RW',name:'Winger',x:88,y:76,job:'',to:'lw'}];
const U14:GapPage={key:'u14',path:`${A}/u14`,hub:HUB,crumb:'U14 soccer (U13 and U14)',rail:'U14 soccer',updated:AGE_UPDATED,
 title:'U14 Soccer Rules: 11v11 Field, Size 5 Ball, Game Length',
 desc:'U14 soccer rules: from U13, 11v11 on a full-size field with a size 5 ball and two 35-minute halves, full offside, and heading allowed in US Youth Soccer.',
 h1:'U14 soccer: rules, field size and ball for U13 and U14',
 answer:'From U13, youth soccer is the full game: 11v11 on a full-size field with full-size goals and a size 5 ball. In US Youth Soccer, U13 and U14 games are two halves of 35 minutes, offside works exactly as in the Laws of the Game, and players aged 13 and older may head the ball in games and practice.',
 facts:[{icon:'people',label:'Players',value:'11v11',href:'#game-day'},{icon:'ruler',label:'Field',value:'100-130 x 50-100 yd',href:'#field'},{icon:'ball',label:'Ball',value:'Size 5',href:'#game-day'},{icon:'clock',label:'Game',value:'2 x 35 minutes',href:'#game-day'}],
 blocks:[
  {k:'table',id:'game-day',title:'U14 soccer at a glance',head:['Rule','U13 and U14','Source'],rows:[
   ['Players on the field','11 a side: a goalkeeper and 10','IFAB Law 3'],['Game length','Two halves of 35 minutes (70 minutes of play)','US Youth Soccer Rule 303'],['Ball','Size 5: 27 to 28 inches around, the adult ball','US Youth Soccer, IFAB Law 2'],
   ['Goal','8 yards wide, 8 feet high','IFAB Law 1'],['Offside','Yes, from the halfway line','IFAB Law 11'],['Heading','Allowed in games and practice from age 13','US Youth Soccer Rule 305'],
   ['Substitutions','Set by the league; youth leagues usually let players come back on','League rules'],['Born (U14)',born(14),'August 1 cycle'],['Born (U13)',born(13),'August 1 cycle']],
   note:`${LEAGUE} U.S. Soccer’s 2015 advice limits heading to practice for ages 11 to 13, so a league may still restrict 13-year-olds. U15 and U16 play halves of 40 minutes, U17 to U19 halves of 45.`},
  {k:'table',id:'field',title:'U14 soccer field dimensions',intro:'From U13 the field is a full-size field. The Laws give a range; a field marked for adults is used as it is.',head:['','Yards','Metres'],rows:[
   ['Length','100 to 130 yd','90 to 120 m'],['Width','50 to 100 yd','45 to 90 m'],['Goal','8 yd wide, 8 ft high','7.32 m x 2.44 m'],['Penalty area','18 yd from each post and 18 yd out','16.5 m'],
   ['Goal area','6 yd from each post and 6 yd out','5.5 m'],['Penalty mark','12 yd from the goal line','11 m'],['Center circle','10 yd radius','9.15 m']],
   note:'Laws of the Game, Law 1. Some clubs play U13 on a slightly smaller 11v11 field; your league decides.'},
  {k:'pitch',id:'positions',title:'U14 positions in a 4-3-3',intro:'In 11v11 every position of the full game appears. The 4-3-3 follows on from the 9v9 3-2-3. It is a coaching choice, not a rule. Tap a spot.',spots:S11,pitchTitle:'An 11v11 team in a 4-3-3',pitchDesc:'A goalkeeper, four defenders, three midfielders and three forwards.',more:'Other common 11v11 shapes are the 4-4-2, 4-2-3-1 and 3-5-2.'},
  {k:'list',id:'rules',title:'What changes at U13 and U14',items:['The size 5 ball: heavier and bigger, so passing range and shooting power change. Practise with it before the season.','A full-size field and full-size goal: the keeper covers a goal 8 yards wide.',
   'All the Laws of the Game apply, including the full penalty area and offside from the halfway line.','Heading is allowed from age 13 in US Youth Soccer, in games and practice. Some leagues are stricter for 13-year-olds.',
   'Halves of 35 minutes: fitness and fair substitutions matter more.']},
  {k:'steps',id:'checklist',title:'U14 game day checklist',items:[{icon:'ball',t:'A size 5 ball',d:'The adult ball. Older size 4 balls are now for juggling only.'},{icon:'lineup',t:'An 11v11 lineup',d:'Choose the formation, the set-piece takers and who marks at corners.'},
   {icon:'rotation',t:'Plan the substitutions',d:'Check your league’s rule: some allow returns, some limit when changes are made.'},{icon:'clock',t:'Warm up for 70 minutes',d:'A longer game needs a proper warm-up and water at half-time.'}]},
  {k:'callout',id:'mistakes',title:'Common mistakes in the first 11v11 season',tone:'mistakes',items:['Teams stretched too long: on a full field, keep 30 to 40 yards between the back line and the striker.','Only kicking long because the field is big: the short pass still beats the press.','Forgetting offside on the bigger field: the back four must step up together.']}],
 faq:[{q:'When do kids start playing 11v11 soccer?',a:'At U13 in the U.S. Soccer standards. Before that, children play 4v4, then 7v7 at U9 and U10, then 9v9 at U11 and U12.'},
  {q:'How long is a U14 soccer game?',a:'Two halves of 35 minutes, so 70 minutes of play, in the US Youth Soccer playing rules. U15 and U16 play halves of 40 minutes.'},
  {q:'What size ball does U14 soccer use?',a:'A size 5, the same ball adults use: 27 to 28 inches around. US Youth Soccer uses size 5 from U13.'},
  {q:'Can U13 players head the ball?',a:'In US Youth Soccer, players aged 13 and older may head in games and practice. U.S. Soccer’s 2015 advice limits heading to practice for ages 11 to 13, so ask your league.'},
  {q:'How big is a U14 soccer field?',a:'A full-size field: the Laws of the Game allow 100 to 130 yards long and 50 to 100 yards wide, with an 8-yard goal.'}],
 quizName:'U14 soccer',quiz:[
  q('At which age group does 11v11 start in the U.S. Soccer standards?',['U11','U13','U15'],1,'U13 is the first 11v11 age group; U11 and U12 play 9v9.'),
  q('How long is each half in a U14 game in US Youth Soccer?',['25 minutes','35 minutes','45 minutes'],1,'U13 and U14 play two halves of 35 minutes.'),
  q('How wide is a full-size goal?',['6 yards','8 yards','10 yards'],1,'A full-size goal is 8 yards wide and 8 feet high (Law 1).')],
 tryIt:[{href:`${T}/11v11-lineup-builder`,name:'11v11 lineup builder',line:'Opens on a 4-3-3: type the names, print the sheet'},
  {href:`${T}/soccer-playing-time-calculator`,name:'Playing time calculator',line:'A fair substitution plan for a bigger squad'},
  {href:playLessonHref('learn11_shape'),name:'Play 11v11 on the island',line:'A free lesson in the game: the 11v11 shape'}],
 links:[AGE_LINK('u12'),{path:'/learn/11v11-soccer-formations',name:'11v11 soccer formations',line:'The full-game shapes compared'},{path:'/learn/soccer-positions',name:'Soccer positions explained',line:'Every position and the numbers 1 to 11'},
  L.offside,L.head,L.time,L.ball,L.ages,L.gen,{path:`${QZ}/soccer-rules-quiz`,name:'Soccer rules quiz',line:'The Laws of the Game in questions'}],
 about:'U14 soccer rules',image:formationImage('11v11-4-3-3'),imageAlt:'An 11v11 soccer team in a 4-3-3 formation',lessons:['learn11_shape'],
 sources:`Sources: IFAB Laws of the Game, Laws 1, 2, 3 and 11; US Youth Soccer Policy on Players and Playing Rules, December 5 2025 (Rule 303 game length and ball, Rule 305 heading); U.S. Soccer small-sided standards (11v11 from U13) and Recognize to Recover (2015); the ${SIZES_SEASON} August 1 age cycle. The 4-3-3 is a coaching shape, not a rule.`};

export const AGE_PAGES:readonly GapPage[]=[U8,U10,U12,U14];
export const agePageByKey=(k:string)=>AGE_PAGES.find(p=>p.key===k);
/** The age guide that plays a format, for links from the format's lineup builder and formation pages. */
export const AGE_GUIDE_FOR_FORMAT:Readonly<Record<string,{path:string;name:string;line:string}>>={'7v7':AGE_LINK('u10'),'9v9':AGE_LINK('u12'),'11v11':AGE_LINK('u14')};
