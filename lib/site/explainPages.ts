import type {PitchSpot} from '@/components/site/visual/Visuals';
import type {Marking,Signal} from '@/components/site/visual/FieldVisuals';
import type {QuizQuestion} from './guideQuiz';
import type {GapPage} from './gapPages';
import {diagramUrl,formationImage} from './guides';
import {playLessonHref} from './playLinks';
/**
 * The EXPLAIN PAGES (SEO new pages, Dec 4 2026; plan: ~/Desktop/SEO/"Futbol SEO new pages Dec 4.md"): seven guides that extend
 * the clusters growing fastest in Search Console (positions, pitch areas and rules, futsal), each answering a question no page on
 * the site answered, in the gap-page template that ranked fastest (components/site/visual/GapPageView.tsx): the answer first,
 * key facts, a drawing you can tap, tables, a quiz, Try it, sources. One static route each. English only for now.
 *
 * SOURCES (nothing from memory that is not listed here):
 *  - IFAB Laws of the Game (theifab.com/laws/latest): Law 1 (field lines and sizes: 90-120 x 45-90 m, international 100-110 x
 *    64-75 m; centre circle and penalty arc radius 9.15 m; penalty area 16.5 m; goal area 5.5 m; penalty mark 11 m; corner arc
 *    1 m; flagposts 1.5 m; goals 7.32 x 2.44 m, white, anchored; lines the same width, at most 12 cm, and part of the areas they
 *    bound), Law 3 (swapping with the goalkeeper; substitutes enter at the halfway line), Law 4 (goalkeeper colours), Law 5 (the
 *    referee's signals and the assistant referees' flag signals, in the Laws' diagrams), Law 8, Law 9 (the whole ball over the
 *    whole line), Law 10 (no goal from a goalkeeper's throw), Law 11, Law 12 (goalkeeper handling offences; control of the ball;
 *    deliberate tricks), Law 14, Law 16 (goal kick in play when kicked and clearly moving), Law 17. The 2025-26 change: a
 *    goalkeeper holding the ball over eight seconds gives a corner kick, with a visible five-second count by the referee
 *    (theifab.com/law-changes/2025-26; also cited in lib/site/gapPages.ts).
 *  - FIFA Futsal Laws of the Game 2025-26 (the same source as lib/site/comparisons.ts): five players including a goalkeeper,
 *    unlimited substitutions; the 6 m penalty area; marks at 6 m and 10 m; the goalkeeper's four seconds in their own half.
 *  - U.S. Soccer small-sided standards (7v7: no punts or drop kicks, an indirect free kick; the build-out line): lib/site/rules.ts.
 *  - Shirt numbers and position letters: a custom, not a rule (lib/site/positionNumbers.ts, lib/site/gapPages.ts sources).
 *  - Position "types" (box-to-box, deep-lying playmaker, target forward, poacher, false 9, sweeper, futsal fixo / ala / pivot):
 *    coaching words, said as descriptions and never as rules. Formations: the site's own formation pages (lib/site/formations.ts).
 * No statistics, no named players, no claims about what professionals "always" do.
 */
export const EXPLAIN_UPDATED='2026-12-04';
const P='/learn/soccer-positions',R='/learn/soccer-rules',T='/learn/soccer-terms',F='/learn/soccer-formations',QZ='/learn/quizzes',TL='/tools';
/** Every question is written right answer first; it is moved to a fixed place per question so the answer is not always the first option. */
const q=(qq:string,options:string[],correct:number,explain:string):QuizQuestion=>{
 let h=7;for(const c of qq+explain)h=(h*31+c.charCodeAt(0))>>>0;
 const right=options[correct],rest=options.filter((_,i)=>i!==correct),at=h%options.length;rest.splice(at,0,right);
 return {q:qq,options:rest,correct:at,explain};};
const POS_HUB={name:'Soccer positions',path:P},RULE_HUB={name:'Soccer rules',path:R};
const L={
 markings:{path:`${R}/soccer-field-markings`,name:'Soccer field markings',line:'Every line, circle and box, drawn to scale'},
 keeper:{path:`${R}/goalkeeper-rules`,name:'Goalkeeper rules',line:'Hands, the eight seconds and the back pass'},
 signals:{path:`${R}/referee-signals`,name:'Referee signals',line:'What each arm and flag means, drawn'},
 futsal:{path:`${P}/futsal-positions`,name:'Futsal positions',line:'Goalkeeper, fixo, alas and pivot on a court'},
 mids:{path:`${P}/types-of-midfielders`,name:'Types of midfielders',line:'CDM, CM, CAM, wide and box-to-box'},
 defs:{path:`${P}/types-of-defenders`,name:'Types of defenders',line:'Center backs, fullbacks, wingbacks, the sweeper'},
 fwds:{path:`${P}/types-of-forwards`,name:'Types of forwards',line:'Striker, wingers, second striker, false 9'},
};

/* ---- 1. Soccer field markings --------------------------------------------------------------------------------------- */
const MARKS:readonly Marking[]=[
 {id:'touchline',n:1,name:'Touchlines',x:0,y:35,size:'The two long side lines: 90 to 120 m (100 to 130 yd).',job:'The sides of the field. When the whole ball crosses a touchline, the other team takes a throw-in from that spot.',href:`${R}/throw-in`},
 {id:'goal-line',n:2,name:'Goal lines',x:12,y:0,size:'The two short end lines: 45 to 90 m (50 to 100 yd).',job:'The ends of the field. The whole ball over the goal line between the posts and under the bar is a goal; anywhere else it is a goal kick or a corner kick.'},
 {id:'halfway',n:3,name:'Halfway line',x:10,y:52.5,size:'Joins the middle of the two touchlines.',job:'Splits the field into two halves. At a kick-off every player is in their own half, and nobody can be offside in their own half.',href:`${R}/offside`},
 {id:'circle',n:4,name:'Center circle',x:34,y:61.65,size:'Radius 9.15 m (10 yd) from the center mark, so 18.3 m across.',job:'At a kick-off the other team stays outside it, at least 9.15 m from the ball, until the ball is in play.',href:`${R}/kick-off`},
 {id:'center-mark',n:5,name:'Center mark',x:34,y:52.5,size:'A spot in the middle of the halfway line.',job:'Where the ball sits for every kick-off: at the start of each half, after every goal and at the start of extra time.'},
 {id:'penalty-area',n:6,name:'Penalty area (the 18-yard box)',x:54.16,y:9,size:'Lines 16.5 m (18 yd) from each goalpost, reaching 16.5 m into the field: 40.3 x 16.5 m.',job:'The goalkeeper may handle the ball only inside their own penalty area. A direct-free-kick foul by a defender inside it becomes a penalty kick.',href:`${T}/penalty-area`},
 {id:'goal-area',n:7,name:'Goal area (the six-yard box)',x:43.16,y:2.75,size:'Lines 5.5 m (6 yd) from each goalpost, reaching 5.5 m into the field: 18.3 x 5.5 m.',job:'Goal kicks are taken from anywhere inside it. An indirect free kick to the attackers inside it is moved back to its front line.',href:`${T}/goal-area`},
 {id:'penalty-mark',n:8,name:'Penalty mark',x:34,y:11,size:'11 m (12 yd) from the middle of the goal line.',job:'Where the ball is placed for a penalty kick, and for every kick of a penalty shoot-out.',href:`${R}/penalty-kick`},
 {id:'arc',n:9,name:'Penalty arc (the D)',x:34,y:20.15,size:'Part of a circle 9.15 m (10 yd) from the penalty mark, outside the penalty area.',job:'It is not part of the penalty area. At a penalty kick, everyone except the kicker and the goalkeeper stays outside the area, outside the arc and behind the penalty mark.'},
 {id:'corner-arc',n:10,name:'Corner arc',x:64.5,y:3.5,size:'A quarter circle with a radius of 1 m (1 yd) at each corner.',job:'For a corner kick the ball is placed inside it (on the line counts). Opponents stay at least 9.15 m (10 yd) away until it is kicked.',href:`${R}/corner-kick`},
 {id:'goal',n:11,name:'Goal',x:34,y:103.5,size:'7.32 m (8 yd) between the posts, crossbar 2.44 m (8 ft) high.',job:'In the middle of each goal line. The posts and crossbar are white, no more than 12 cm (5 in) wide, and the goal must be anchored so it cannot tip over.'},
 {id:'flag',n:12,name:'Corner flags',x:4,y:101,size:'A flagpost at least 1.5 m (5 ft) high at each corner.',job:'Marks each corner. It must not be moved to take a corner kick. Flags at the halfway line are optional, at least 1 m outside the touchline.'},
];
const MARKINGS:GapPage={key:'soccer-field-markings',path:L.markings.path,hub:RULE_HUB,crumb:'Field markings',rail:'Field markings',updated:EXPLAIN_UPDATED,
 title:'Soccer Field Markings: Every Line, Circle and Box Explained',
 desc:'Soccer field markings on a to-scale diagram: touchlines, halfway line, center circle, penalty area, six-yard box, penalty arc and corner arc, with sizes.',
 h1:'Soccer field markings: every line on the field and what it is for',
 answer:'A soccer field has a halfway line, a center circle, a penalty area and a smaller goal area at each end, a penalty mark with an arc, and a quarter circle in each corner, all inside the touchlines and goal lines. The Laws of the Game fix their sizes: the center circle and the penalty arc have a radius of 9.15 m (10 yards), the penalty area reaches 16.5 m (18 yards) out and the goal area 5.5 m (6 yards).',
 facts:[{icon:'diagram',label:'Diagram',value:'Tap a number',href:'#markings'},{icon:'ruler',label:'Center circle',value:'9.15 m (10 yd)',href:'#sizes'},{icon:'goal',label:'Penalty mark',value:'11 m (12 yd)',href:'#sizes'},{icon:'quiz',label:'Quick quiz',value:'3 questions',href:'#quiz'}],
 blocks:[
  {k:'markings',id:'markings',title:'Tap a number to see each marking',intro:'The field is drawn to scale: 105 x 68 m, the size used for many top matches, attacking up. Tap or click a number to jump to what that line is for.',
   items:MARKS,figTitle:'Soccer field markings, to scale',figDesc:'A 105 by 68 metre soccer field with every marking numbered: touchlines, goal lines, halfway line, center circle and mark, penalty area, goal area, penalty mark, penalty arc, corner arcs, goals and corner flags.',
   more:'The lines are part of the areas they mark, so a ball on the line is still inside.'},
  {k:'table',id:'sizes',title:'Soccer field marking sizes',head:['Marking','Metres','Yards and feet'],rows:[
   ['Field length (touchline)','90 to 120 m','100 to 130 yd'],['Field width (goal line)','45 to 90 m','50 to 100 yd'],['International matches','100 to 110 m by 64 to 75 m','110 to 120 yd by 70 to 80 yd'],
   ['Center circle (radius)','9.15 m','10 yd'],['Penalty area','16.5 m from each post and 16.5 m out','18 yd'],['Goal area','5.5 m from each post and 5.5 m out','6 yd'],
   ['Penalty mark','11 m from the goal line','12 yd'],['Penalty arc (radius from the mark)','9.15 m','10 yd'],['Corner arc (radius)','1 m','1 yd'],
   ['Goal','7.32 m wide, 2.44 m high','8 yd wide, 8 ft high'],['Width of every line','12 cm at most','5 in at most'],['Corner flagpost','At least 1.5 m high','At least 5 ft high']],
   note:'From Law 1 of the IFAB Laws of the Game, which gives the yards next to the metres. Youth fields are smaller: see the field size chart by age.'},
  {k:'list',id:'line-rules',title:'Rules about the lines',items:['The lines belong to the areas they mark. A ball on the touchline is in play, and a foul on the penalty area line is inside the penalty area.',
   'The whole ball must cross the whole line to be out of play, or to be a goal.','Every line is the same width, no more than 12 cm (5 in).',
   'A mark may be made off the field, 9.15 m (10 yd) from each corner arc, to help the referee keep players back at corner kicks.',
   'In US 7v7 games (U9 and U10) there is one extra line: the build-out line, halfway between each penalty area and the halfway line.']},
  {k:'callout',id:'tip',title:'Coach tip',tone:'tip',text:'At the first practice, walk the lines with your team: stand on the penalty mark, the edge of the box and the center circle, and ask what happens there. Players remember a line they have stood on.'}],
 faq:[{q:'What are the lines on a soccer field called?',a:'The long side lines are the touchlines and the short end lines are the goal lines. Inside them are the halfway line, the center circle, the penalty areas, the goal areas, the penalty marks and arcs, and the corner arcs.'},
  {q:'What is the D on a soccer field?',a:'The penalty arc: part of a circle 9.15 m (10 yards) from the penalty mark, drawn outside the penalty area. At a penalty kick every player except the kicker and the goalkeeper must stay outside it.'},
  {q:'How big is the center circle?',a:'It has a radius of 9.15 m (10 yards), so it is 18.3 m across. At a kick-off the other team must stay outside it.'},
  {q:'Is the ball out if it is on the line?',a:'No. The whole ball must cross the whole line. A ball touching the line is still in play.'},
  {q:'What is the 18-yard box?',a:'Another name for the penalty area, because its lines are 18 yards (16.5 m) from each goalpost and reach 18 yards into the field. The six-yard box is the goal area inside it.'}],
 quizName:'soccer field markings',quiz:[
  q('How far is the penalty mark from the goal line?',['11 m (12 yards)','16.5 m (18 yards)','5.5 m (6 yards)'],0,'The penalty mark is 11 m (12 yards) out. 16.5 m is the edge of the penalty area and 5.5 m the edge of the goal area.'),
  q('Part of the ball is still on the touchline. Is it in play?',['Yes: the whole ball must cross the line','No: it is a throw-in','Only if it is still moving'],0,'The lines are part of the field. The ball is out only when the whole ball has crossed the whole line.'),
  q('What is the arc at the top of the penalty area for?',['Keeping players 9.15 m from the ball at a penalty','Showing where the keeper may use hands','Where goal kicks are taken'],0,'At a penalty kick, everyone but the kicker and the keeper stays outside the area and the arc.')],
 tryIt:[{href:`${TL}/soccer-field-diagrams`,name:'Printable field diagrams',line:'Blank fields and courts to draw on and print'},
  {href:'/learn/soccer-field-size-by-age',name:'Soccer field size by age',line:'How big the field is for every age group'},
  {href:playLessonHref('learn11_restart'),name:'Restarts on the island',line:'A free lesson in the game: where each restart is taken'}],
 links:[{path:`${T}/penalty-area`,name:'The penalty area',line:'What happens in the 18-yard box'},{path:`${T}/goal-area`,name:'The six-yard box',line:'The goal area and its rules'},
  {path:`${TL}/youth-soccer-field-size-guide`,name:'Youth soccer field size guide',line:'Mark out a field for your age group'},{path:`${R}/kick-off`,name:'The kick-off',line:'How every half and every goal restarts'},
  {path:`${R}/corner-kick`,name:'The corner kick',line:'From the corner arc'},{path:`${R}/penalty-kick`,name:'The penalty kick',line:'From the penalty mark'},
  {path:`${R}/build-out-line`,name:'The build-out line in 7v7',line:'The extra line on a 7v7 field'},L.keeper,L.signals],
 about:'Soccer field markings',image:diagramUrl('penalty-area-term.png'),imageAlt:'Diagram of the penalty area on a soccer field',lessons:['learn11_restart'],
 sources:'Sources: IFAB Laws of the Game, Law 1 (The Field of Play: lines, areas, sizes, flagposts and goals), Law 8 (kick-off), Law 9 (ball in and out of play), Law 11 (offside), Law 14 (penalty kick), Law 16 (goal kick) and Law 17 (corner kick); U.S. Soccer small-sided standards (the 7v7 build-out line). The drawing uses 105 x 68 m, one size inside the Law 1 range.'};

/* ---- 2. Futsal positions -------------------------------------------------------------------------------------------- */
const COURT:readonly PitchSpot[]=[
 {id:'gk',abbr:'GK',name:'Goalkeeper',x:50,y:4,job:'Stops shots and starts attacks with a throw or a pass. May use hands only in their own penalty area, and may control the ball in their own half for no more than four seconds.',also:'Spanish: portero or arquero. Portuguese: goleiro.',href:`${P}/goalkeeper`},
 {id:'fixo',abbr:'FIXO',name:'Fixo (the defender)',x:50,y:28,job:'The last court player, in front of the goalkeeper. Reads the play, wins the ball back, covers behind the alas and starts attacks with a pass.',also:'Spanish: cierre. In English often just “the defender”.'},
 {id:'ala',abbr:'ALA',name:'Alas (the wingers)',x:16,y:60,job:'One on each side. They stretch the court in attack, dribble 1v1 and shoot from the side, then track back down their side when the ball is lost.',also:'Spanish and Portuguese: ala, plural alas (“wing”).'},
 {id:'ala2',abbr:'ALA',name:'Ala',x:84,y:60,job:'',to:'ala'},
 {id:'pivot',abbr:'PIV',name:'Pivot',x:50,y:82,job:'The most advanced player. Receives with their back to goal, shields the ball, then turns to shoot or lays it off for an ala to shoot. The first to defend when the ball is lost.',also:'Spanish: pívot. Portuguese: pivô.',href:`${T}/pivot`},
];
const FUTSAL:GapPage={key:'futsal-positions',path:L.futsal.path,hub:POS_HUB,crumb:'Futsal positions',rail:'Futsal positions',updated:EXPLAIN_UPDATED,
 title:'Futsal Positions: Goalkeeper, Fixo, Ala and Pivot Explained',
 desc:'The futsal positions for kids: goalkeeper, fixo (defender), two alas (wingers) and the pivot, on a court you can tap, with Spanish and Portuguese names.',
 h1:'Futsal positions: the goalkeeper, fixo, alas and pivot',
 answer:'Futsal has five players a side: a goalkeeper and four court players. The court positions are the fixo (the last defender), two alas (the wingers, one on each side) and the pivot (the most advanced player, who plays with their back to goal). Everyone attacks and defends in futsal, so players swap these spots all game.',
 facts:[{icon:'people',label:'Players',value:'5 a side, 1 keeper',href:'#court'},{icon:'court',label:'Court',value:'Tap a position',href:'#court'},{icon:'tag',label:'Names',value:'Fixo, ala, pivot',href:'#names'},{icon:'quiz',label:'Quick quiz',value:'3 questions',href:'#quiz'}],
 blocks:[
  {k:'pitch',id:'court',title:'Tap a position on the futsal court',intro:'The court shows a 1-2-1 diamond, attacking up: the fixo at the back, an ala on each side and the pivot at the front. Tap or click a position to see its job.',
   spots:COURT,court:'futsal',pitchTitle:'Futsal positions on a court',pitchDesc:'A futsal court attacking up. The goalkeeper in goal, the fixo in front, an ala on each side and the pivot near the other team’s penalty area.',
   more:'The court is drawn with its 6 m penalty area and the two penalty marks, at 6 m and 10 m.'},
  {k:'table',id:'names',title:'Futsal position names in English, Spanish and Portuguese',head:['Position','English','Spanish','Portuguese','Closest soccer position'],rows:[
   ['Goalkeeper','Goalkeeper','Portero, arquero','Goleiro','Goalkeeper'],['Fixo','Defender, fixo','Cierre','Fixo','Center back and defensive midfielder'],
   ['Ala','Winger, ala','Ala','Ala','Winger or wide midfielder'],['Pivot','Pivot','Pívot','Pivô','Striker who holds the ball up']],
   note:'The futsal laws only name the goalkeeper. The other names are coaching words from Brazil, Spain and Portugal, and coaches use them a little differently.'},
  {k:'table',id:'shapes',title:'Where each position stands in each formation',head:['Formation','Back','Middle','Front','Good for'],rows:[
   ['2-2 (the box)','Two players side by side','None','Two players side by side','Beginners: every player has a partner'],
   ['3-1','The fixo with an ala on each side','None','The pivot','Teams with a strong pivot'],
   ['1-2-1 (the diamond)','The fixo','Two alas','The pivot','Teams that pass and move well'],
   ['4-0','All four in a line, rotating','None','No fixed pivot','Older players who move and pass well']],
   note:'Formations are coaching shapes, not rules. The 2-2, 3-1 and 1-2-1 each have their own page with a diagram.'},
  {k:'list',id:'with-ball',title:'What each position does when your team has the ball',items:['The alas go wide, near the touchlines, so the court is as big as possible.',
   'The pivot stays high and keeps the other team’s defenders busy, ready to receive with their back to goal.','The fixo stays behind the ball as the safe pass back.',
   'When the fixo carries the ball forward, an ala drops in behind to cover. The jobs keep changing hands: this is called rotation.']},
  {k:'list',id:'flying',title:'The flying goalkeeper: five against four',items:['The goalkeeper may play anywhere on the court, outside their area with their feet.',
   'A team chasing a goal late in a game often attacks with the goalkeeper as a fifth outfield player, to make five against four.','It leaves the goal empty, so one lost ball can be a goal for the other team. Leave it for older teams that pass well.']},
  {k:'callout',id:'mistakes',title:'Common mistakes',tone:'mistakes',items:['The fixo dribbles forward and nobody covers behind.','Both alas stay high after the ball is lost, and the middle opens.','The pivot drops deep looking for the ball, so there is no one to pass forward to.']}],
 faq:[{q:'How many players are on a futsal team?',a:'Five on the court, one of them the goalkeeper. Substitutions are unlimited and rolling: players come on and off at the substitution zone while play goes on.'},
  {q:'What does fixo mean in futsal?',a:'Fixo is Portuguese for “fixed”. The fixo is the last court player in front of the goalkeeper, who defends, covers and starts attacks. In Spanish the position is called cierre.'},
  {q:'What is a pivot in futsal?',a:'The most advanced player, who receives near the other team’s penalty area with their back to goal, shields the ball and turns to shoot or lays it off to a teammate.'},
  {q:'What is an ala in futsal?',a:'An ala (Spanish and Portuguese for “wing”) is a winger. A team usually has two, one on each side, who attack and defend down their side of the court.'},
  {q:'What position should a beginner play in futsal?',a:'All of them. Futsal is small enough for every player to try the fixo, the ala and the pivot spots, and the game rewards players who can do every job.'}],
 quizName:'futsal positions',quiz:[
  q('Which futsal position plays with their back to goal near the other team’s area?',['The pivot','The fixo','The goalkeeper'],0,'The pivot is the most advanced player: they receive with their back to goal and turn or lay the ball off.'),
  q('How many alas does a team usually have on the court?',['Two, one on each side','One','Four'],0,'Two alas, one on each side, stretch the court in attack and defend their side.'),
  q('What is the fixo’s main job?',['The last defender: covers behind and starts attacks','Scoring from close range','Taking every kick-in'],0,'The fixo is the last court player in front of the goalkeeper.')],
 tryIt:[{href:`${TL}/futsal-lineup-builder`,name:'Futsal lineup builder',line:'Put your five on the court and print the lineup'},
  {href:`${F}/futsal-1-2-1-diamond`,name:'The 1-2-1 diamond formation',line:'The shape on this page, with a diagram and tips'},
  {href:playLessonHref('learnf_roles31'),name:'Futsal roles on the island',line:'A free lesson in the game: fixo, alas and pivot'}],
 links:[{path:`${R}/futsal-vs-soccer`,name:'Futsal vs soccer',line:'Ball, court, clock, kick-ins and fouls'},{path:`${R}/futsal-rules`,name:'Futsal rules',line:'The laws of futsal for kids'},
  {path:`${F}/futsal-2-2`,name:'2-2 futsal formation',line:'The box, for beginners'},{path:`${F}/futsal-3-1`,name:'3-1 futsal formation',line:'Three behind and a pivot'},
  {path:'/learn/futsal-for-kids',name:'Futsal for kids',line:'Everything about futsal in one place'},{path:`${QZ}/futsal-rules-quiz`,name:'Futsal rules quiz',line:'Test what you know'},
  {path:`${TL}/soccer-field-diagrams/blank-futsal-court`,name:'Blank futsal court',line:'Print it and draw your own positions'},L.fwds],
 about:'Futsal positions',image:formationImage('futsal-1-2-1-diamond'),imageAlt:'Diagram of the futsal positions in a 1-2-1 diamond',lessons:['learnf_roles31'],
 sources:'Sources: FIFA Futsal Laws of the Game 2025-26 (Law 1 the court, penalty area and penalty marks; Law 3 five players and unlimited substitutions; Law 12 the goalkeeper’s four seconds in their own half). Fixo, ala and pivot are coaching names, not rules, and the formations are coaching shapes.'};

/* ---- 3. Types of midfielders --------------------------------------------------------------------------------------- */
const MIDS:readonly PitchSpot[]=[
 {id:'cdm',abbr:'CDM',name:'Defensive midfielder',x:50,y:34,job:'Sits in front of the defenders, wins the ball back, blocks passes into the striker and passes simply. Also written DM.',also:'Number 6.',href:`${P}/defensive-midfielder`},
 {id:'cm',abbr:'CM',name:'Central midfielder',x:31,y:48,job:'Links defense and attack: shows for the ball, turns and passes forward. Defends the middle when the ball is lost.',also:'Number 8.',href:`${P}/central-midfielder`},
 {id:'b2b',abbr:'B2B',name:'Box-to-box midfielder',x:69,y:48,job:'A central midfielder who defends in their own penalty area and arrives in the other one to shoot. Needs a big engine.',also:'Usually number 8.',href:`${T}/box-to-box`},
 {id:'cam',abbr:'CAM',name:'Attacking midfielder',x:50,y:63,job:'Plays just behind the striker: finds space, makes the last pass and shoots from the edge of the box. Also written AM.',also:'Number 10.',href:`${P}/attacking-midfielder`},
 {id:'lm',abbr:'LM',name:'Wide midfielders (LM and RM)',x:10,y:50,job:'Work up and down the sides: width and crosses in attack, back to help the fullback in defense. RM is the same job on the right.',also:'In a 4-3-3 the wide players are forwards (LW and RW) instead.'},
 {id:'rm',abbr:'RM',name:'Right midfielder',x:90,y:50,job:'',to:'lm'},
];
const MIDFIELD:GapPage={key:'types-of-midfielders',path:L.mids.path,hub:POS_HUB,crumb:'Types of midfielders',rail:'Types of midfielders',updated:EXPLAIN_UPDATED,
 title:'Types of Midfielders in Soccer: CDM, CM, CAM and Wide Mids',
 desc:'The types of midfielders in soccer for kids: the defensive mid (6), central mid (8), attacking mid (10), wide midfielders and box-to-box, on one pitch.',
 h1:'Types of midfielders in soccer: CDM, CM, CAM and wide midfielders',
 answer:'Soccer has four main types of midfielder. The defensive midfielder (CDM, number 6) protects the defense, the central midfielder (CM, number 8) links defense and attack, the attacking midfielder (CAM, number 10) makes chances behind the striker, and the wide midfielders (LM and RM) work up and down the sides. A box-to-box midfielder is a central midfielder who defends in one penalty area and attacks in the other.',
 facts:[{icon:'people',label:'Main types',value:'4, plus box-to-box',href:'#compare'},{icon:'diagram',label:'Pitch',value:'Tap a midfielder',href:'#pitch'},{icon:'shirt',label:'Numbers',value:'6, 8 and 10',href:'#compare'},{icon:'quiz',label:'Quick quiz',value:'3 questions',href:'#quiz'}],
 blocks:[
  {k:'pitch',id:'pitch',title:'Tap a midfielder to see the job',intro:'The pitch shows every type of midfielder at once, attacking up. No team plays all of them together: each formation picks three, four or five.',
   spots:MIDS,pitchTitle:'Types of midfielders on a soccer field',pitchDesc:'An 11v11 field attacking up with the midfield only: the CDM in front of the defense, a CM and a box-to-box midfielder in the middle, the CAM behind the striker, and LM and RM on the sides.',
   more:'Each letter links to its row. The same letters are used on team sheets and in the lineup builder.'},
  {k:'table',id:'compare',title:'The types of midfielders side by side',head:['Type','Letters, number','Where','Main job','Key skills'],rows:[
   ['Defensive midfielder','CDM or DM, 6','In front of the defenders','Wins the ball back, protects the defense, passes simply','Reading the game, tackling, short passes'],
   ['Deep-lying playmaker','No fixed letters','Deep in midfield','Sets the team’s rhythm with short and long passes from deep','Vision, passing range, calm on the ball'],
   ['Central midfielder','CM, 8','The middle','Links defense and attack, gets on the ball often','Receiving on the half-turn, passing, running'],
   ['Box-to-box midfielder','CM, 8','Penalty area to penalty area','Defends in one box, arrives in the other to shoot','Stamina, tackling, shooting'],
   ['Attacking midfielder','CAM or AM, 10','Behind the striker','The last pass and shots from the edge of the box','Turning, vision, finishing'],
   ['Wide midfielder','LM and RM','The sides of midfield','Width in attack, tracks back in defense','Crossing, running, 1v1']],
   note:'Numbers are a custom (the classic 1 to 11), not a rule, and they change by country. “Deep-lying playmaker” and “box-to-box” are coaching words for a style of play, not separate positions on a team sheet.'},
  {k:'table',id:'formations',title:'Which midfielders each formation uses',head:['Formation','Midfielders'],rows:[
   ['4-3-3','One defensive midfielder and two central midfielders (or a CDM, a CM and a CAM)'],['4-4-2','Two central midfielders and two wide midfielders (LM and RM)'],
   ['4-2-3-1','Two defensive midfielders side by side and an attacking midfielder, with two wide attackers'],['3-5-2','Three central midfielders, with two wingbacks outside them'],
   ['7v7 2-3-1','Three midfielders: one in the center and one on each side'],['9v9 3-2-3','Two central midfielders behind three forwards']],
   note:'Every formation has its own page with a diagram and the lineup builder set to it.'},
  {k:'steps',id:'which-suits',title:'Which midfield position suits you?',items:[{icon:'shield',t:'You love winning the ball back',d:'Try defensive midfielder: stand in front of your defenders and stop passes through the middle.'},
   {icon:'eye',t:'You see passes early',d:'Try central midfielder, or play deeper and spray passes like a playmaker.'},{icon:'ball',t:'You like the last pass and shooting',d:'Try attacking midfielder, between the other team’s midfield and defense.'},
   {icon:'arrow',t:'You are quick and like the touchline',d:'Try wide midfielder, or winger in a 4-3-3.'}]},
  {k:'callout',id:'tip',title:'Coach tip',tone:'tip',text:'Let young players try every midfield spot over a season. The habits are shared: check your shoulder before the ball comes, open your body to the field, and move to give the passer an angle.'}],
 faq:[{q:'What are the types of midfielders in soccer?',a:'The defensive midfielder (CDM), the central midfielder (CM), the attacking midfielder (CAM) and the wide midfielders (LM and RM). Box-to-box and deep-lying playmaker are styles of central midfielder.'},
  {q:'What is the difference between a CDM and a CAM?',a:'The CDM plays just in front of the defense and mostly protects it. The CAM plays just behind the striker and mostly creates chances. One is a number 6, the other a number 10.'},
  {q:'What does a box-to-box midfielder do?',a:'Covers the whole field: helps defend in their own penalty area, then runs forward to join attacks and shoot in the other one.'},
  {q:'Is a winger a midfielder?',a:'It depends on the formation. In a 4-4-2 the wide players are midfielders (LM and RM). In a 4-3-3 they are forwards (LW and RW) and play higher up.'},
  {q:'What number does a midfielder wear?',a:'By the classic custom, 6 for the defensive midfielder, 8 for the central midfielder and 10 for the attacking midfielder. The numbers are tradition, not a rule.'}],
 quizName:'types of midfielders',quiz:[
  q('Which midfielder plays just in front of the defenders?',['The defensive midfielder (CDM)','The attacking midfielder (CAM)','The right midfielder (RM)'],0,'The CDM, number 6, protects the defense.'),
  q('What number does the attacking midfielder usually wear?',['10','6','2'],0,'By the classic custom the CAM is number 10, the CDM 6 and the CM 8.'),
  q('In a 4-4-2, who plays on the sides of midfield?',['The left and right midfielders','The center backs','The striker'],0,'A 4-4-2 has two central midfielders and two wide midfielders, LM and RM.')],
 tryIt:[{href:`${TL}/11v11-lineup-builder`,name:'11v11 lineup builder',line:'Pick your formation and place your midfielders'},
  {href:'/games/soccer-passing-puzzle-game',name:'Passing puzzle game',line:'Find the pass through the lines, like a midfielder'},
  {href:playLessonHref('exp11_checking8'),name:'Check away, then show',line:'A free lesson in the game for central midfielders'}],
 links:[{path:`${P}/defensive-midfielder`,name:'Defensive midfielder (CDM)',line:'The number 6, in detail'},{path:`${P}/central-midfielder`,name:'Central midfielder (CM)',line:'The number 8, in detail'},
  {path:`${P}/attacking-midfielder`,name:'Attacking midfielder (CAM)',line:'The number 10, in detail'},{path:`${T}/box-to-box`,name:'Box-to-box',line:'What the term means'},
  {path:`${F}/4-3-3-vs-4-4-2`,name:'4-3-3 vs 4-4-2',line:'How the midfield changes'},{path:`${P}/abbreviations`,name:'Position abbreviations',line:'Every set of letters on a lineup'},
  L.defs,L.fwds,{path:`${QZ}/soccer-positions-quiz`,name:'Soccer positions quiz',line:'Who plays where?'}],
 about:'Types of midfielders in soccer',image:formationImage('11v11-4-2-3-1'),imageAlt:'Diagram of a 4-2-3-1 soccer formation with its midfielders',lessons:['exp11_checking8'],
 sources:'Sources: the positions in the site’s own position guides and formation pages; shirt numbers 1 to 11 as a custom that changes by country. The Laws of the Game name only the goalkeeper. Box-to-box and deep-lying playmaker are coaching words, not positions in any law.'};

/* ---- 4. Goalkeeper rules ------------------------------------------------------------------------------------------- */
const KEEPER:readonly PitchSpot[]=[
 {id:'in',abbr:'IN',name:'Inside their own penalty area',x:28,y:10,job:'The keeper may catch, hold, throw and roll the ball, but not after a deliberate kick or a throw-in from a teammate, and only for eight seconds.'},
 {id:'line',abbr:'LINE',name:'On the goal line at a penalty kick',x:50,y:1.5,job:'Between the posts and facing the kicker until the ball is kicked, with at least part of one foot on or in line with the goal line when it is kicked.',href:`${R}/penalty-kick`},
 {id:'out',abbr:'OUT',name:'Outside the penalty area',x:50,y:22,job:'No hands. A handball here is a direct free kick, and a red card if it stops an obvious goal-scoring chance.',href:`${R}/handball`},
 {id:'feet',abbr:'FEET',name:'Anywhere else on the field',x:50,y:46,job:'The keeper may play with their feet anywhere, join an attack, and even score with a kick.'},
];
const GOALKEEPER:GapPage={key:'goalkeeper-rules',path:L.keeper.path,hub:RULE_HUB,crumb:'Goalkeeper rules',rail:'Goalkeeper rules',updated:EXPLAIN_UPDATED,
 title:'Goalkeeper Rules in Soccer: Hands, 8 Seconds, Back Pass',
 desc:'Soccer goalkeeper rules for kids: where the keeper may use hands, the 8-second rule, the back-pass rule, penalties, and the youth rule on punting.',
 h1:'Goalkeeper rules in soccer: when the keeper can use their hands',
 answer:'A goalkeeper may handle the ball only inside their own penalty area. Even there, the keeper may not pick up a ball a teammate deliberately kicks to them or throws from a throw-in, and must let go of the ball within eight seconds or the other team gets a corner kick. Outside the penalty area the keeper is like any other player.',
 facts:[{icon:'glove',label:'Hands',value:'Own penalty area only',href:'#where'},{icon:'clock',label:'Holding the ball',value:'8 seconds',href:'#keeper-rules'},{icon:'flag',label:'Over 8 seconds',value:'Corner kick',href:'#keeper-rules'},{icon:'quiz',label:'Quick quiz',value:'3 questions',href:'#quiz'}],
 blocks:[
  {k:'pitch',id:'where',title:'Where the goalkeeper may use hands',intro:'Our goalkeeper defends the goal at the bottom. Tap or click a spot to see what the keeper may do there.',
   spots:KEEPER,pitchTitle:'Where a soccer goalkeeper may use hands',pitchDesc:'An 11v11 field. Inside the keeper’s own penalty area: hands allowed. On the goal line at a penalty kick. Outside the area: no hands. Anywhere else: feet only.',
   more:'The penalty area line is part of the area, so a keeper with the ball on the line may still use hands.'},
  {k:'table',id:'keeper-rules',title:'The goalkeeper’s rules and what the referee gives',head:['If the goalkeeper…','The referee gives','Law'],rows:[
   ['Handles the ball outside their own penalty area','A direct free kick from that spot; a red card if it stops an obvious goal-scoring chance','Law 12'],
   ['Holds the ball in the hands for more than eight seconds','A corner kick to the other team; the referee counts the last five seconds with a raised hand','Law 12 (from 2025-26)'],
   ['Picks up a ball a teammate deliberately kicked to them','An indirect free kick','Law 12'],['Picks up the ball straight from a teammate’s throw-in','An indirect free kick','Law 12'],
   ['Lets go of the ball, then handles it again before another player touches it','An indirect free kick','Law 12'],
   ['Throws the ball straight into the other team’s goal','No goal: a goal kick to the other team','Law 10'],
   ['Punts or drop-kicks in a US 7v7 game (U9 and U10)','An indirect free kick to the other team','U.S. Soccer 7v7 standards']],
   note:'A header, chest or knee pass back to the keeper is fine: only a deliberate kick or a throw-in counts. A player who uses a deliberate trick to get round the rule, such as flicking the ball up to head it back, is cautioned. Before 2025-26 the limit was six seconds and an indirect free kick.'},
  {k:'list',id:'protect',title:'What opponents may not do to the goalkeeper',items:['Once the keeper controls the ball in their hands, nobody may challenge for it.',
   'An opponent may not stop the keeper letting go of the ball, or kick at it while the keeper is releasing it, for example while bouncing it.',
   'The keeper is in control when the ball is held in the hands, pinned between a hand and the ground or another surface, or held in an open hand.']},
  {k:'list',id:'more-rules',title:'More goalkeeper rules',items:['Each goalkeeper wears colours different from both teams and from the referees.',
   'Any player may swap places with the goalkeeper, if the referee is told first and the swap happens while play is stopped.',
   'Any player may take a goal kick. The ball is in play as soon as it is kicked and clearly moves, even inside the penalty area.',
   'The goalkeeper may score, with a kick, from anywhere on the field.']},
  {k:'callout',id:'tip',title:'Youth tip',tone:'tip',text:'In US 7v7 the keeper may not punt. Teach young keepers to roll or pass to a defender who splits wide, while the other team waits behind the build-out line.'}],
 faq:[{q:'Can the goalkeeper pick up the ball outside the box?',a:'No. Outside their own penalty area the goalkeeper may not handle the ball. It is a direct free kick, and a red card if it stops an obvious goal-scoring chance.'},
  {q:'What is the 8-second rule for goalkeepers?',a:'Since 2025-26 a goalkeeper who holds the ball in the hands for more than eight seconds gives the other team a corner kick. The referee counts the last five seconds with a raised hand. Before, it was six seconds and an indirect free kick.'},
  {q:'Can a goalkeeper pick up a back pass?',a:'Not if a teammate deliberately kicked it, or threw it from a throw-in. A header, chest or knee pass may be picked up.'},
  {q:'Can a goalkeeper score a goal?',a:'Yes, with a kick, from anywhere. A goal cannot be scored by throwing the ball straight into the other goal: that is a goal kick.'},
  {q:'Can you challenge the goalkeeper?',a:'Not when the keeper holds the ball in their hands. When the ball is loose, the keeper can be challenged fairly like any player.'}],
 quizName:'goalkeeper rules',quiz:[
  q('The goalkeeper holds the ball for ten seconds. What does the other team get?',['A corner kick','A penalty kick','A throw-in'],0,'From 2025-26, more than eight seconds in the hands gives the other team a corner kick.'),
  q('A teammate heads the ball back to the keeper. May the keeper pick it up?',['Yes','No','Only inside the goal area'],0,'Only a deliberate kick or a throw-in from a teammate stops the keeper using hands.'),
  q('The keeper throws the ball straight into the other team’s goal. What happens?',['A goal kick to the other team','A goal','A corner kick'],0,'A goal cannot be scored directly from a goalkeeper’s throw. The restart is a goal kick to the other team.')],
 tryIt:[{href:`${QZ}/goalkeeper-rules-quiz`,name:'Goalkeeper rules quiz',line:'Ten questions on the keeper’s rules'},
  {href:`${P}/goalkeeper`,name:'The goalkeeper position',line:'What a keeper does with and without the ball'},
  {href:playLessonHref('bld_7_usekeeper'),name:'Play out from the keeper',line:'A free lesson in the game: start attacks from the goalkeeper'}],
 links:[{path:`${R}/back-pass-rule`,name:'The back-pass rule',line:'When the keeper may not use hands'},{path:`${R}/penalty-kick`,name:'The penalty kick',line:'Where everyone stands'},
  {path:`${R}/handball`,name:'The handball rule',line:'For every other player'},{path:`${R}/goal-kick`,name:'The goal kick',line:'How it is taken'},
  {path:`${R}/build-out-line`,name:'The build-out line',line:'The 7v7 rule for goalkeepers'},{path:`${QZ}/back-pass-rule-quiz`,name:'Back-pass rule quiz',line:'Test the trickiest keeper rule'},
  L.markings,L.signals],
 about:'Soccer goalkeeper rules',image:diagramUrl('goalkeeper-position.png'),imageAlt:'Diagram of where the soccer goalkeeper plays',lessons:['bld_7_usekeeper'],
 sources:'Sources: IFAB Laws of the Game, Law 3 (swapping with the goalkeeper), Law 4 (colours), Law 10 (no goal from a goalkeeper’s throw), Law 12 (handling, the eight seconds from 2025-26, control of the ball, deliberate tricks), Law 14 (penalty kick) and Law 16 (goal kick); IFAB law changes 2025-26; U.S. Soccer small-sided standards (7v7: no punts or drop kicks).'};

/* ---- 5. Referee signals -------------------------------------------------------------------------------------------- */
const REF:readonly Signal[]=[
 {id:'advantage',name:'Advantage (play on)',who:'Referee',means:'Both arms swept forward.',next:'Play goes on because stopping it would help the team that broke the rule. A card can still be shown at the next stoppage.',pose:{l:0,r:0,forward:true}},
 {id:'direct',name:'Direct free kick',who:'Referee',means:'One arm points the way the kick will go.',next:'The kicker may score straight from it.',pose:{l:0,r:115}},
 {id:'indirect',name:'Indirect free kick',who:'Referee',means:'One arm held straight up until the kick is taken and the ball touches another player or goes out.',next:'A goal counts only if another player touches the ball first.',pose:{l:0,r:180}},
 {id:'penalty',name:'Penalty kick',who:'Referee',means:'Points to the penalty mark.',next:'For a direct-free-kick foul by a defender inside their own penalty area. The kick is taken from 11 m (12 yd).',pose:{l:0,r:55}},
 {id:'corner',name:'Corner kick',who:'Referee',means:'Points up toward the corner flag.',next:'The ball is placed in the corner arc on the side where it went out.',pose:{l:0,r:135}},
 {id:'goal-kick',name:'Goal kick',who:'Referee',means:'Points to the goal area.',next:'Taken from anywhere in the goal area by any player of the defending team.',pose:{l:0,r:85}},
 {id:'card',name:'Caution or sending-off',who:'Referee',means:'Holds up a yellow card (a caution) or a red card (a sending-off).',next:'Two yellow cards in one game make a red: the player leaves and is not replaced.',pose:{l:0,r:170,hold:'yellow'}},
 {id:'review',name:'Video review',who:'Referee',means:'Draws the shape of a screen in the air.',next:'Only in competitions with video assistant referees (VAR), so most games never see it.',pose:{l:150,r:150,screen:true}},
];
const AR:readonly Signal[]=[
 {id:'offside',name:'Offside',who:'Assistant referee',means:'Raises the flag straight up. When the referee whistles, the flag points across the field: up for the far side, level for the middle, down for the near side.',next:'An indirect free kick to the defending team, from where the offside player was.',pose:{l:0,r:180,hold:'flag-r'}},
 {id:'throw-in',name:'Throw-in',who:'Assistant referee',means:'Holds the flag up at an angle, pointing the way the team taking the throw is attacking.',next:'The throw is taken from where the ball crossed the touchline.',pose:{l:0,r:135,hold:'flag-r'}},
 {id:'substitution',name:'Substitution',who:'Assistant referee or fourth official',means:'Holds the flag above the head with both hands.',next:'The substitute comes on at the halfway line once the player going off has left the field.',pose:{l:160,r:160,hold:'flag-both'}},
];
const SIGNALS:GapPage={key:'referee-signals',path:L.signals.path,hub:RULE_HUB,crumb:'Referee signals',rail:'Referee signals',updated:EXPLAIN_UPDATED,
 title:'Soccer Referee Signals: Hand and Flag Signals Explained',
 desc:'Soccer referee signals for kids, drawn: advantage, direct and indirect free kick, penalty, corner, goal kick and cards, plus the assistant referee’s flags.',
 h1:'Soccer referee signals: what each arm and flag means',
 answer:'A soccer referee signals with the arms and the whistle: both arms forward means advantage (play on), one arm pointing shows a direct free kick, an arm held straight up means an indirect free kick, and pointing to the penalty mark gives a penalty. The assistant referees use a flag: straight up for offside, at an angle for a throw-in, and above the head with both hands for a substitution.',
 facts:[{icon:'whistle',label:'Referee',value:'8 signals',href:'#referee'},{icon:'flag',label:'Assistants',value:'3 flag signals',href:'#assistants'},{icon:'law',label:'Law',value:'Law 5',href:'#all-signals'},{icon:'quiz',label:'Quick quiz',value:'3 questions',href:'#quiz'}],
 blocks:[
  {k:'signals',id:'referee',title:'The referee’s signals',intro:'The referee blows the whistle to stop play, then shows the decision with an arm. Each picture shows the signal, what it means and what happens next.',items:REF},
  {k:'signals',id:'assistants',title:'The assistant referee’s flag signals',intro:'The two assistant referees run the touchlines with a flag. They help the referee, who makes the final decision.',items:AR,
   caption:'Drawn from the signals in Law 5 of the IFAB Laws of the Game and its guidelines for match officials.'},
  {k:'table',id:'all-signals',title:'Every signal at a glance',head:['Signal','Who','What it means'],rows:[
   ['Both arms forward','Referee','Advantage: play on'],['One arm pointing','Referee','Direct free kick, that way'],['One arm straight up','Referee','Indirect free kick'],
   ['Pointing to the penalty mark','Referee','Penalty kick'],['Pointing up to a corner','Referee','Corner kick'],['Pointing to the goal area','Referee','Goal kick'],
   ['Yellow or red card held up','Referee','Caution or sending-off'],['Drawing a screen','Referee','Video review (VAR games only)'],
   ['Flag straight up','Assistant referee','Offside'],['Flag at an angle','Assistant referee','Throw-in, for the team attacking that way'],
   ['Flag pointed at the goal area','Assistant referee','Goal kick'],['Flag pointed down at the corner flag','Assistant referee','Corner kick'],
   ['Flag above the head, both hands','Assistant referee','Substitution']]},
  {k:'list',id:'whistle',title:'When the referee uses the whistle',items:['To start each half and to restart play after a goal.','To stop play for a foul, an injury or a card.',
   'For a penalty kick, and for a free kick when players must wait for the referee to set the wall distance.',
   'Not for most goal kicks, corner kicks and throw-ins: the ball going out is clear enough.']},
  {k:'callout',id:'tip',title:'For young players',tone:'tip',text:'Keep playing until you hear the whistle. When the referee holds both arms forward, the foul was seen and the game goes on on purpose.'}],
 faq:[{q:'What does it mean when the referee raises one arm straight up?',a:'An indirect free kick. The arm stays up until the kick is taken and the ball touches another player or goes out, because a goal counts only after a second touch.'},
  {q:'What is the referee’s signal for advantage?',a:'Both arms swept forward. It means the referee saw the foul but lets play go on because stopping would help the team that broke the rule.'},
  {q:'Why does the assistant referee raise the flag?',a:'Straight up, it usually means offside. Held at an angle it shows which team takes a throw-in, and held above the head with both hands it asks for a substitution.'},
  {q:'What does it mean when the referee draws a box in the air?',a:'A video review, in competitions that use VAR: the referee checks the incident, sometimes at a screen beside the field.'},
  {q:'How does the referee show a penalty?',a:'By blowing the whistle and pointing to the penalty mark, 11 m (12 yards) from the goal.'}],
 quizName:'referee signals',quiz:[
  q('The referee holds one arm straight up. What kind of free kick is it?',['Indirect','Direct','A penalty'],0,'An arm held straight up means an indirect free kick: a goal needs a second touch.'),
  q('The referee sweeps both arms forward. What does it mean?',['Advantage: play on','Offside','A goal kick'],0,'Advantage: the foul was seen, but play goes on because stopping would help the team that broke the rule.'),
  q('The assistant referee raises the flag straight up. What is it usually for?',['Offside','A substitution','A goal'],0,'A flag straight up is the offside signal. A substitution is the flag above the head with both hands.')],
 tryIt:[{href:`${QZ}/fouls-and-cards-quiz`,name:'Fouls and cards quiz',line:'Be the referee: foul, yellow or red?'},{href:`${QZ}/offside-quiz`,name:'Offside quiz',line:'Offside or onside? Test yourself'},
  {href:playLessonHref('learn11_restart'),name:'Restarts on the island',line:'A free lesson in the game: what each signal leads to'}],
 links:[{path:`${R}/advantage`,name:'The advantage rule',line:'When the referee lets play go on'},{path:`${R}/yellow-and-red-cards`,name:'Yellow and red cards',line:'What each card is for'},
  {path:`${R}/offside`,name:'The offside rule',line:'Offside in plain words'},{path:`${R}/fouls-and-free-kicks`,name:'Fouls and free kicks',line:'Direct and indirect free kicks'},
  {path:`${R}/throw-in`,name:'The throw-in',line:'How a throw-in is taken'},{path:`${R}/drop-ball`,name:'The drop ball',line:'The restart without a signal for either team'},L.markings,L.keeper,
  {path:'/learn/soccer-terms/red-card',name:'The red card',line:'Who can be sent off, and when'},{path:`${R}/back-pass-rule`,name:'The back pass rule',line:'The arm-up indirect free kick you see most'}],
 about:'Soccer referee signals',image:diagramUrl('advantage-rule.png'),imageAlt:'Diagram of the advantage rule in soccer',lessons:['learn11_restart'],
 sources:'Sources: IFAB Laws of the Game, Law 5 (The Referee: the referee’s and assistant referees’ signals, the use of the whistle), Law 3 (substitutions at the halfway line), Law 11 (offside), Law 12 (cards), Law 13 (free kicks) and Law 14 (penalty kick). The pictures are simple drawings of those signals.'};

/* ---- 6. Types of defenders ----------------------------------------------------------------------------------------- */
const DEFS:readonly PitchSpot[]=[
 {id:'cb',abbr:'CB',name:'Center backs',x:37,y:16,job:'Guard the middle in front of their goal: mark the striker, head the ball clear, block shots, and pass out from the back. Usually a pair, or three in a back three.',also:'Numbers 4 and 5.',href:`${P}/center-back`},
 {id:'cb2',abbr:'CB',name:'Center back',x:63,y:16,job:'',to:'cb'},
 {id:'lb',abbr:'LB',name:'Fullbacks (LB and RB)',x:9,y:22,job:'Defend the sides in a back four: stop the winger, tuck in when the ball is on the other side, and overlap to cross when their team attacks.',also:'Numbers 3 (LB) and 2 (RB).',href:`${P}/fullback`},
 {id:'rb',abbr:'RB',name:'Right back',x:91,y:22,job:'',to:'lb'},
 {id:'lwb',abbr:'LWB',name:'Wingbacks (LWB and RWB)',x:9,y:42,job:'Play the sides higher up in a back three: they give all the width in attack, then drop back to make a back five when the team defends.',href:`${P}/wingback`},
 {id:'rwb',abbr:'RWB',name:'Right wingback',x:91,y:42,job:'',to:'lwb'},
 {id:'sw',abbr:'SW',name:'Sweeper',x:50,y:7,job:'A spare defender behind the others who sweeps up through balls. Rare today: most teams defend in a line and leave that job to the goalkeeper.'},
];
const DEFENDERS:GapPage={key:'types-of-defenders',path:L.defs.path,hub:POS_HUB,crumb:'Types of defenders',rail:'Types of defenders',updated:EXPLAIN_UPDATED,
 title:'Types of Defenders in Soccer: CB, Fullback, Wingback',
 desc:'The types of defenders in soccer for kids: center backs, fullbacks, wingbacks and the sweeper, on a tappable pitch, with back three vs back four explained.',
 h1:'Types of defenders in soccer: center backs, fullbacks and wingbacks',
 answer:'Soccer has three main types of defender. Center backs (CB) guard the middle in front of their goal, fullbacks (LB and RB) defend the sides in a back four, and wingbacks (LWB and RWB) play the sides higher up in a back three, attacking as well as defending. A sweeper is an older role: a spare defender behind the others.',
 facts:[{icon:'shield',label:'Main types',value:'3, plus the sweeper',href:'#compare'},{icon:'diagram',label:'Pitch',value:'Tap a defender',href:'#pitch'},{icon:'people',label:'Back line',value:'Three or four',href:'#back-line'},{icon:'quiz',label:'Quick quiz',value:'3 questions',href:'#quiz'}],
 blocks:[
  {k:'pitch',id:'pitch',title:'Tap a defender to see the job',intro:'The pitch shows every type of defender at once, attacking up. A team picks a back four (two center backs and two fullbacks) or a back three (three center backs, with wingbacks outside).',
   spots:DEFS,pitchTitle:'Types of defenders on a soccer field',pitchDesc:'An 11v11 field attacking up with the defense only: two center backs, a left back and a right back, a left and right wingback higher up, and a sweeper behind.',
   more:'Each letter links to its row. Fullbacks and wingbacks are compared in detail on their own page.'},
  {k:'table',id:'compare',title:'The types of defenders side by side',head:['Type','Letters, number','Where','With the ball','Without the ball'],rows:[
   ['Center back','CB, 4 and 5','The middle of the defense','Passes out from the back, steps into midfield when free','Marks the striker, heads clear, blocks shots, covers a teammate'],
   ['Fullback','LB and RB, 3 and 2','The sides of a back four','Overlaps the winger and crosses','Stops the winger, tucks in when the ball is on the far side'],
   ['Wingback','LWB and RWB','The sides, in a back three or five','Gives the team its width, crosses','Drops back to make a back five'],
   ['Sweeper','SW','Behind the other defenders','Carries the ball out of defense','Covers behind and collects through balls']],
   note:'Numbers are a custom (the classic 1 to 11), not a rule. In a pair of center backs, coaches often name one to step up and challenge and one to cover behind: pressure and cover.'},
  {k:'table',id:'back-line',title:'Back four vs back three',head:['','Back four','Back three'],rows:[
   ['Who plays there','Two center backs and two fullbacks','Three center backs, with wingbacks outside them'],
   ['Formations','4-4-2, 4-3-3, 4-2-3-1; 9v9 4-3-1','3-5-2; 9v9 3-2-3 and 3-3-2'],
   ['Good at','Covering the whole width with four players','An extra defender in the middle against two strikers'],
   ['Watch out for','The space between a fullback and a center back','Space behind a wingback who has pushed forward']],
   note:'In US 7v7 (U9 and U10) most teams play two defenders, as in the 2-3-1.'},
  {k:'steps',id:'habits',title:'Four habits every defender needs',items:[{icon:'shield',t:'Stay goal side',d:'Keep yourself between the attacker and your goal.'},
   {icon:'eye',t:'Jockey, do not dive in',d:'Stay on your feet, side-on, and wait for the attacker’s mistake.'},{icon:'people',t:'Cover your teammate',d:'The second defender stands behind and to the side of the first.'},
   {icon:'whistle',t:'Talk',d:'Call “step”, “drop” and “mine” so the back line moves together.'}]},
  {k:'callout',id:'mistakes',title:'Common mistakes',tone:'mistakes',items:['Diving into a tackle and letting the attacker past.','Watching the ball and losing the runner behind you.','One defender stepping up while the others drop, leaving a striker onside.']}],
 faq:[{q:'What are the four defenders called?',a:'In a back four: the left back, two center backs and the right back. The left and right backs are also called fullbacks.'},
  {q:'What is the difference between a fullback and a wingback?',a:'A fullback defends the side in a back four. A wingback plays higher up the side in a back three and gives the team its width in attack.'},
  {q:'What does a sweeper do in soccer?',a:'A sweeper plays behind the other defenders and sweeps up through balls. Few teams use one today; most defend in a flat line instead.'},
  {q:'What number does a defender wear?',a:'By the classic custom, 2 for the right back, 3 for the left back, and 4 and 5 for the center backs. The numbers are tradition, not a rule.'},
  {q:'Which defender position is best for a kid?',a:'Every one, over a season. Young players learn the most when they rotate, and every defender uses the same habits: goal side, jockey, cover and talk.'}],
 quizName:'types of defenders',quiz:[
  q('Who plays in the middle of a back four?',['Two center backs','Two wingbacks','The sweeper and the striker'],0,'A back four has two center backs in the middle and a fullback on each side.'),
  q('Which defenders play higher up the sides in a back three?',['Wingbacks','Center backs','Goalkeepers'],0,'Wingbacks (LWB and RWB) give a back three its width.'),
  q('What does “goal side” mean for a defender?',['Between the attacker and your goal','Standing on the goal line','Behind the other team’s goal'],0,'Staying goal side means keeping yourself between the attacker and your goal.')],
 tryIt:[{href:`${TL}/11v11-lineup-builder`,name:'11v11 lineup builder',line:'Try a back four, then a back three'},
  {href:`${P}/fullback-vs-wingback`,name:'Fullback vs wingback',line:'The two side defenders compared'},
  {href:playLessonHref('def_11_pressurecover'),name:'Pressure and cover',line:'A free lesson in the game for defenders'}],
 links:[{path:`${P}/center-back`,name:'Center back (CB)',line:'The middle of the defense, in detail'},{path:`${P}/fullback`,name:'Fullback',line:'The sides of a back four'},
  {path:`${P}/wingback`,name:'Wingback',line:'The sides of a back three'},{path:`${T}/goal-side`,name:'Goal side',line:'The first habit of defending'},
  {path:`${T}/jockeying`,name:'Jockeying',line:'How to slow an attacker down'},{path:`${T}/cover`,name:'Cover',line:'The second defender’s job'},
  {path:`${F}/11v11-3-5-2`,name:'3-5-2 formation',line:'A back three with wingbacks'},{path:`${T}/sweeper-keeper`,name:'Sweeper keeper',line:'The goalkeeper who covers behind the defense'},L.mids,L.fwds,{path:`${QZ}/defending-tactics-quiz`,name:'Defending tactics quiz',line:'Test your defending'}],
 about:'Types of defenders in soccer',image:formationImage('11v11-3-5-2'),imageAlt:'Diagram of a 3-5-2 soccer formation with a back three and wingbacks',lessons:['def_11_pressurecover'],
 sources:'Sources: the positions in the site’s own position guides and formation pages; shirt numbers 1 to 11 as a custom that changes by country. The Laws of the Game name only the goalkeeper. Sweeper, pressure and cover are coaching words.'};

/* ---- 7. Types of forwards ------------------------------------------------------------------------------------------ */
const FWDS:readonly PitchSpot[]=[
 {id:'st',abbr:'ST',name:'Striker',x:50,y:88,job:'Plays furthest forward in the middle: scores, runs in behind the defense and holds the ball up for teammates.',also:'Number 9. CF (center forward) is almost the same.',href:`${P}/striker`},
 {id:'lw',abbr:'LW',name:'Wingers (LW and RW)',x:12,y:76,job:'Attack down the sides: dribble at defenders, cross, or cut inside to shoot. Track back to help the fullback.',also:'Numbers 11 (LW) and 7 (RW).',href:`${P}/winger`},
 {id:'rw',abbr:'RW',name:'Right winger',x:88,y:76,job:'',to:'lw'},
 {id:'ss',abbr:'SS',name:'Second striker',x:35,y:72,job:'Plays just behind or beside the striker, in the space between the other team’s midfield and defense: passes, dribbles and shoots.'},
 {id:'f9',abbr:'F9',name:'False 9',x:63,y:66,job:'A center forward who drops back into midfield. If a center back follows, space opens behind for wingers and midfielders to run into.',href:`${T}/false-nine`},
];
const FORWARDS:GapPage={key:'types-of-forwards',path:L.fwds.path,hub:POS_HUB,crumb:'Types of forwards',rail:'Types of forwards',updated:EXPLAIN_UPDATED,
 title:'Types of Forwards in Soccer: Striker, Winger, False 9',
 desc:'The types of forwards in soccer for kids: striker, center forward, wingers, second striker, false 9 and target forward, on a tappable pitch, side by side.',
 h1:'Types of forwards in soccer: strikers, wingers and the false 9',
 answer:'Forwards are the attackers who play closest to the other team’s goal. The striker (ST, number 9) plays furthest forward and scores, the wingers (LW and RW, numbers 11 and 7) attack down the sides, and a second striker plays just behind or beside the striker. A false 9 is a center forward who drops into midfield to pull defenders out of position.',
 facts:[{icon:'goal',label:'Main types',value:'Striker and wingers',href:'#compare'},{icon:'diagram',label:'Pitch',value:'Tap a forward',href:'#pitch'},{icon:'shirt',label:'Numbers',value:'9, 7 and 11',href:'#compare'},{icon:'quiz',label:'Quick quiz',value:'3 questions',href:'#quiz'}],
 blocks:[
  {k:'pitch',id:'pitch',title:'Tap a forward to see the job',intro:'The pitch shows every type of forward at once, attacking up. A team picks one, two or three of them, depending on its formation.',
   spots:FWDS,pitchTitle:'Types of forwards on a soccer field',pitchDesc:'An 11v11 field attacking up with the attack only: the striker at the front, a winger on each side, a second striker behind the striker and a false 9 dropping into midfield.',
   more:'Each letter links to its row. Striker and winger are compared in detail on their own page.'},
  {k:'table',id:'compare',title:'The types of forwards side by side',head:['Type','Letters, number','Where','Main job','Suits a player who…'],rows:[
   ['Striker','ST, 9','Furthest forward, in the middle','Scores and runs in behind the defense','Loves shooting and timing runs'],
   ['Center forward','CF, 9','At the front, sometimes a little deeper','Scores and links play with the midfield','Has a good first touch'],
   ['Target forward','ST or CF','At the front','Holds the ball up and wins headers so teammates can join in','Is strong and good at shielding'],
   ['Poacher','ST','In and around the six-yard box','Scores from close range: tap-ins and rebounds','Reacts quickly'],
   ['Winger','LW and RW, 11 and 7','Wide in attack','Dribbles at defenders, crosses, cuts inside to shoot','Is fast and likes 1v1'],
   ['Inside forward','LW or RW','Starts wide, then cuts inside','Plays on the side opposite their stronger foot, to come inside and shoot','Has a strong shot'],
   ['Second striker','SS','Just behind or beside the striker','Finds space between the lines, passes and shoots','Moves cleverly'],
   ['False 9','CF','Drops from the front into midfield','Pulls the center backs out so others can run in behind','Passes and dribbles well']],
   note:'These are coaching descriptions, not rules, and one player can be more than one of them. Numbers are a custom, not a rule.'},
  {k:'table',id:'formations',title:'How many forwards each formation uses',head:['Formation','Forwards'],rows:[
   ['4-3-3','One striker and two wingers'],['4-4-2','Two strikers, often one who holds the ball up and one who runs in behind'],
   ['4-2-3-1','One striker, with the attacking midfielder and two wide players behind'],['3-5-2','Two strikers'],
   ['9v9 3-2-3','Three forwards: a striker and two wingers'],['7v7 2-3-1','One forward']],
   note:'Every formation has its own page with a diagram and the lineup builder set to it.'},
  {k:'steps',id:'without-ball',title:'What forwards do when the ball is lost',items:[{icon:'arrow',t:'Press straight away',d:'The nearest forward runs at the defender with the ball, curving the run to block the easy pass.'},
   {icon:'people',t:'Wingers track back',d:'Help your fullback so the other team’s winger is not two against one.'},{icon:'shield',t:'Block the middle',d:'The striker stands in the passing lane to the defensive midfielder.'},
   {icon:'flag',t:'Get back onside',d:'Walk back level with the last defender, ready for the next attack.'}]},
  {k:'callout',id:'mistakes',title:'Common mistakes',tone:'mistakes',items:['Standing offside and waiting for the ball.','Every forward running to the ball, so nobody is free for a pass.','A winger cutting inside too early, before the fullback is beaten.']}],
 faq:[{q:'Is a winger a forward?',a:'Yes, in formations like the 4-3-3, where the two wingers and the striker make a front three. In a 4-4-2 the wide players are midfielders instead.'},
  {q:'What is the difference between a striker and a center forward?',a:'Very little. Both lead the attack. “Center forward” is sometimes used for a forward who comes a little deeper to link play, “striker” for one who plays on the last defender.'},
  {q:'What is a target forward?',a:'Also called a target man: a forward who holds the ball up with their back to goal and wins headers, so the rest of the team can move up.'},
  {q:'What is a false 9?',a:'A center forward who drops back into midfield instead of staying on the last defender. If a center back follows, space opens behind for others.'},
  {q:'What number does a striker wear?',a:'By the classic custom, 9. Wingers wear 7 (right) and 11 (left). The numbers are tradition, not a rule.'}],
 quizName:'types of forwards',quiz:[
  q('Which forward plays furthest forward in the middle?',['The striker','The left winger','The second striker'],0,'The striker, number 9, leads the attack in the middle.'),
  q('What does a false 9 do?',['Drops back into midfield to pull defenders out','Plays in goal','Stays on the touchline'],0,'A false 9 drops deep so that space opens behind the center backs.'),
  q('In a 4-3-3, who plays beside the striker in the front three?',['Two wingers','Two center backs','Two wide midfielders'],0,'A 4-3-3 has one striker and two wingers.')],
 tryIt:[{href:'/games/soccer-shooting-game',name:'Soccer shooting game',line:'Finish like a striker: aim for the corners'},
  {href:`${TL}/11v11-lineup-builder`,name:'11v11 lineup builder',line:'Try one, two or three forwards'},
  {href:playLessonHref('nx9_twostrikers'),name:'Two strikers',line:'A free lesson in the game: split your runs'}],
 links:[{path:`${P}/striker`,name:'Striker',line:'The number 9, in detail'},{path:`${P}/winger`,name:'Winger',line:'The 7 and the 11, in detail'},
  {path:`${P}/striker-vs-winger`,name:'Striker vs winger',line:'The two forwards compared'},{path:`${T}/false-nine`,name:'False 9',line:'What the term means'},
  {path:`${P}/attacking-midfielder`,name:'Attacking midfielder',line:'The number 10 behind the forwards'},{path:`${R}/offside`,name:'The offside rule',line:'Every forward needs it'},
  L.mids,L.defs,{path:`${QZ}/attacking-tactics-quiz`,name:'Attacking tactics quiz',line:'Test your attacking'}],
 about:'Types of forwards in soccer',image:formationImage('11v11-4-4-2'),imageAlt:'Diagram of a 4-4-2 soccer formation with two strikers',lessons:['nx9_twostrikers'],
 sources:'Sources: the positions in the site’s own position guides and formation pages; shirt numbers 1 to 11 as a custom that changes by country. The Laws of the Game name only the goalkeeper. Target forward, poacher, inside forward, second striker and false 9 are coaching words.'};

export const EXPLAIN_PAGES:readonly GapPage[]=[MARKINGS,FUTSAL,MIDFIELD,GOALKEEPER,SIGNALS,DEFENDERS,FORWARDS];
export const explainByKey=(k:string)=>EXPLAIN_PAGES.find(p=>p.key===k);
