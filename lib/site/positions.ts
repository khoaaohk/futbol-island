import type {RuleExtra} from './rules';
import {lessonById,type SiteLesson} from './lessons';
import type {Faq} from './safety';
/**
 * The POSITIONS cluster (SEO, Nov 10 2026): /learn/soccer-positions and one page per position under it. All page words live
 * here as typed data; the routes under app/(site)/learn/soccer-positions only render it. These pages lead with "soccer" (US
 * search wording); the rest of the site keeps "football (soccer)".
 *
 * Where the facts come from:
 *  - The repo first: lib/town/positionReference.json (the in-game position guide: what each position does with and without
 *    the ball, its key skills) and the lessons in public/lessons/*.json (learn7_roles, learn9_shape, learn11_shape,
 *    exp11_insidefullback, exp11_wingbackcue, next9_singleholder, nx9_twostrikers, exp11_secondball, bld_7_usekeeper …).
 *    Every lesson id below is checked against the catalog when this module loads.
 *  - IFAB Laws of the Game: Law 3 (each team has a goalkeeper), Law 4 (the goalkeeper wears colours that are different from
 *    the other players and the match officials), Law 12 (the goalkeeper may handle the ball inside their own penalty area,
 *    but not from a deliberate kick or a throw-in by a teammate): https://www.theifab.com/laws/latest/
 *    Answers re-checked Nov 15 2026 (the same sources; no new facts beyond the page's own sections).
 *    Re-checked against theifab.com on Nov 10 2026 (Laws 3, 4 and 12; sources in lib/site/rules.ts). One wording fix: the
 *    back-pass rule is about a ball DELIBERATELY KICKED to the keeper by a teammate (or thrown from a throw-in), not any pass back.
 *  - U.S. Soccer small-sided standards (7v7 keepers do not punt; build-out line): see lib/site/formations.ts.
 *  - Shirt numbers 1-11: a coaching custom (1 keeper, 2 right back, 3 left back, 4 and 5 center backs, 6 defensive midfielder,
 *    7 right winger, 8 central midfielder, 9 striker, 10 attacking midfielder, 11 left winger). It differs by country (for
 *    example, the holding midfielder is 4 in some traditions) and no law fixes it; the pages say so. Not confirmed on a primary
 *    ussoccer.com page in this pass.
 *  - Player cards: lib/site/cards.ts roles (goalkeeper, fullback, centerback, midfielder, winger, striker). The binder has one
 *    "midfielder" group and files wing-backs with full-backs, and the pages say that instead of guessing a narrower role.
 * No statistics, no named players in the text, no claims about what professionals "always" do.
 */
export type Habit={name:string;how:string};
/** SEO batch C (Nov 25 2026): the at-a-glance table under the diagram, one line each: the job in attack, in defense, the key skills. */
export type Glance={attack:string;defend:string;skills:string};
export type Position={slug:string;path:string;name:string;short:string;numbers:string;numberLine:string;title:string;h1:string;desc:string;answer:string;job:string;suits:string;
 where:string;diagram:string;withBall:string[];withoutBall:string[];habits:Habit[];small:string;faq:Faq[];glance:Glance;lessons:SiteLesson[];cardRole:string;cardSkip:number;cardNote:string;
 /** Optional (Dec 4 2026, not-indexed pass batch 2): a worked example from a real match, written for this page only (GuideParts RuleExtraSection). English only. */example?:RuleExtra};
export const POSITIONS_HUB_PATH='/learn/soccer-positions';
export const positionPath=(slug:string)=>`${POSITIONS_HUB_PATH}/${slug}`;
const pick=(ids:string[])=>ids.map(id=>{const l=lessonById(id);if(!l)throw new Error(`position lesson ${id} is not in the lesson catalog`);return l;});
type Raw=Omit<Position,'path'|'lessons'>&{lessonIds:string[]};
const make=({lessonIds,...p}:Raw):Position=>({...p,path:positionPath(p.slug),lessons:pick(lessonIds)});

export const POSITIONS:readonly Position[]=[
 {slug:'goalkeeper',answer:'A goalkeeper in soccer guards the goal and is the only player allowed to use their hands, but only inside their own penalty area. The keeper stops shots, catches crosses, tells the defenders where to stand and starts attacks with a roll, a throw or a pass. The goalkeeper usually wears number 1.',name:'Goalkeeper',short:'GK',numbers:'1',numberLine:'The goalkeeper is number 1 in the old 1 to 11 system.',
  title:'What Does a Goalkeeper Do in Soccer? The Keeper’s Job',h1:'Goalkeeper in soccer',
  desc:'What a goalkeeper does in soccer, for kids: the one player who may use their hands. The job in attack and defense, key skills, where to stand, number 1.',
  job:'The goalkeeper is the one soccer player who may use their hands, and the job is to keep the ball out of the goal and to start the team’s attacks.',
  suits:'It suits brave players who talk a lot, stay calm after a mistake and like to see the whole field in front of them.',
  where:'In front of their own goal, inside the penalty area. The keeper steps forward when the ball is far away, to be a passing option behind the defenders, and moves back toward the goal line when a shot may come.',
  diagram:'11v11-4-3-3',
  withBall:['Starts the attack. Looks for a safe pass, roll or throw to a nearby teammate.','Is the spare player behind the defenders. When a defender is pressed, a pass back to the keeper lets the team start again.','Chooses a longer pass only when the space and the pressure make it the better option.'],
  withoutBall:['Stops shots with the hands, the feet or any part of the body.','Comes out to catch or punch crosses, and to reach a through ball before the attacker.','Organises the defenders. The keeper can see everything, so the keeper tells teammates who to mark.'],
  habits:[{name:'Set your feet before the shot',how:'Stand on the balls of your feet, hands ready, a moment before the player shoots. A keeper who is still moving cannot dive well.'},
   {name:'Catch, then look',how:'After every catch, lift your head and find a free teammate. A fast, safe pass starts an attack.'},
   {name:'Play with your feet',how:'Join passing games with your team. A ball that a teammate deliberately kicks back to the keeper must be played with the feet, not picked up.'}],
  small:'In 7v7 under the U.S. Soccer standards the keeper does not punt or drop-kick. The keeper rolls, throws or passes, and the other team waits behind the build-out line. In futsal the keeper is one of only five players, so the keeper often acts as an extra passer.',
  faq:[
   {q:'Can a goalkeeper use their hands anywhere?',a:'No. Only inside their own penalty area. Outside it, the goalkeeper follows the same rules as every other player.'},
   {q:'Can a goalkeeper pick up a back pass?',a:'Not if a teammate kicked it to them on purpose, and not straight from a teammate’s throw-in. The keeper has to play those with the feet. A header or a chest pass back may be picked up.'},
   {q:'Why does the goalkeeper wear a different color?',a:'So the referee and the players can tell who is allowed to handle the ball. The Laws of the Game say the keeper’s colors must be different from the other players and the officials.'},
   {q:'Should young children play goalkeeper all the time?',a:'Most coaches rotate the job at young ages. Every keeper needs good feet, and every outfield player learns from a turn in goal.'},{q:'What skills does a soccer goalkeeper need?',a:'Safe hands, quick feet and good positioning: standing on the line between the ball and the middle of the goal. A keeper also needs to pass with both feet, to be brave on crosses and to talk to the defenders. In 7v7 and 9v9, passing out from the back matters as much as saving shots.'}],glance:{attack:'Starts attacks with a roll, a throw or a short pass, and is the safe pass back when a defender is pressed.',defend:'Stops shots, catches or punches crosses, comes out for through balls and tells the defenders who to mark.',skills:'Safe hands, footwork, standing between the ball and the goal, and a loud, clear voice.'},
  lessonIds:['bld_7_usekeeper','bld_9_usekeeper','learn11_restart','learn7_buildout'],cardRole:'goalkeeper',cardSkip:0,cardNote:'Goalkeepers in the Futbol Island card binder.'},
 {slug:'center-back',answer:'A center back in soccer is a defender who plays in the middle, right in front of their own goal. Center backs mark the other team’s striker, block shots, win tackles, clear danger and start attacks with calm passes. Most teams play two center backs side by side, often wearing numbers 4 and 5.',name:'Center back',short:'CB',numbers:'4 and 5',numberLine:'Center backs usually wear 4 and 5. In some countries they are 5 and 6.',
  title:'CB in Soccer: The Center Back Position, Numbers 4 and 5',h1:'What does a center back do in soccer?',
  desc:'What does CB mean in soccer? The center back: the defender in the middle, in front of the goal. Where a CB stands, the job, three habits, numbers 4 and 5.',
  job:'A center back is a soccer defender who plays in the middle of the back line, and the job is to protect the space in front of the goal.',
  suits:'It suits calm players who read the game early, enjoy winning the ball and are happy to talk to teammates.',
  where:'In the middle of the defense, in front of the goalkeeper. A back four has two center backs side by side. A back three has three, with the middle one a little deeper as cover.',
  diagram:'11v11-4-3-3',
  withBall:['Moves apart from the other center back so the team can pass out from the back.','Passes forward to a midfielder who is free, or carries the ball into midfield when space opens.','Uses the goalkeeper as a safe pass when pressed.'],
  withoutBall:['Stays between the striker and the goal.','Works as a pair: one goes to the ball, the other covers behind.','Slides across to cover when a fullback goes forward or is beaten.'],
  habits:[{name:'Stay goal-side',how:'Stand between your attacker and your goal, close enough to step in when the pass comes.'},
   {name:'See the ball and the runner',how:'Open your body so you can watch both. Do not just watch the ball.'},
   {name:'Look before you receive',how:'Check over your shoulder before the pass arrives, so you know your next pass.'}],
  small:'In 7v7 a 2-3-1 has two defenders who do the center back and fullback jobs together. In 9v9 a 3-2-3 has one center back between two outside backs: when an outside back goes forward, the center back slides across behind the ball.',
  faq:[
   {q:'What is the difference between a center back and a fullback?',a:'Where they play. Center backs defend the middle, in front of the goal. Fullbacks defend the sides, near the sidelines, and go forward more often.'},
   {q:'Do center backs need to be tall?',a:'Height helps with high balls, but reading the game matters more. A center back who stands in the right place early wins the ball without needing to jump or race.'},
   {q:'Is sweeper the same as center back?',a:'A sweeper is an older kind of center back who plays behind the other defenders to clear up loose balls. Most teams today ask the center backs to cover for each other instead.'},{q:'What makes a good center back?',a:'Reading the game early, staying goal-side, talking to teammates, tackling at the right moment and calm passing out from the back. Young center backs should learn the passing as early as the defending.'},{q:'Is a center back the same as a defender?',a:'A center back is one kind of defender. The defenders are the center backs in the middle and the fullbacks, or wingbacks, on the sides.'}],glance:{attack:'Moves apart from the other center back so the team can pass out, then passes into midfield or carries the ball into space.',defend:'Stays between the striker and the goal. One center back goes to the ball while the other covers behind.',skills:'Heading, tackling, reading the game, staying goal-side and calm passing under pressure.'},
  lessonIds:['learn9_shape','learn9_cover','def_11_pressurecover','next9_spareback','def_7_goalside'],cardRole:'centerback',cardSkip:0,cardNote:'Center backs in the Futbol Island card binder.'},
 {slug:'fullback',/* Dec 4 2026 (not-indexed pass, batch 2): this page’s own worked example */example:{id:'right-back-both-ways',title:'A right back’s day: one defending moment, one attacking run',intro:'A fullback has a winger in front and a center back inside. Here are two moments from an 11v11 game in a 4-3-3 that show both halves of the job.',steps:['Defending: their left winger gets the ball facing your right back. The right back stands a little to the inside, so the winger can only go down the touchline, away from the goal.','The winger pushes the ball past and runs. The right back stays with her and blocks the cross, and the ball goes out for a corner. That is a good result: no shot came from it.','Attacking: your right winger has the ball near the touchline and cuts inside. The space she leaves on the outside is empty.','The right back runs past her on the outside. That is an overlap. The winger can pass to her, or use her run as a decoy and play inside.'],paras:['When the right back goes forward, someone has to cover the space behind. In a back four, the center back on that side slides across and the defensive midfielder drops in. A wingback has no winger in front and covers the whole side alone; the fullback shares it.'],links:[{path:'/learn/soccer-positions/fullback-vs-wingback',name:'Fullback vs wingback: the difference'},{path:'/learn/soccer-terms/overlap',name:'Overlap: the fullback’s run around the winger'},{path:'/learn/soccer-formations/11v11-4-3-3',name:'11v11 4-3-3: where the fullbacks play'}]},
  answer:'A fullback in soccer is a defender who plays on one side of the field, as the left back or the right back. Fullbacks stop the other team’s wingers, cover behind the center backs and run forward on the outside to join attacks. In the classic numbers the right back is 2 and the left back is 3.',name:'Fullback',short:'LB / RB',numbers:'2 and 3',numberLine:'The right back is usually 2 and the left back is 3.',
  title:'What Does a Fullback Do in Soccer? Left Back and Right Back',h1:'Fullback in soccer',
  desc:'What a fullback does in soccer, for kids: the left back and right back defend the sides and join attacks. Their job in attack and defense, skills, numbers.',
  job:'A fullback is a soccer defender who plays on the left or right side of the back line: the left back and the right back.',
  suits:'It suits players with lots of energy who like to defend one against one and also enjoy running forward.',
  where:'On the outside of a back four, near the sideline, with a center back on the inside and a winger in front.',
  diagram:'11v11-4-3-3',
  withBall:['Gives width at the back, so the keeper and center backs have a pass to the side.','Supports the winger. Runs outside to cross, or moves inside to be an extra midfielder.','Fills the lane nobody holds: if the winger is wide, the fullback moves inside. If the winger is inside, the fullback goes wide.'],
  withoutBall:['Defends the side one against one, usually against a winger.','Stops crosses coming into the penalty area.','Tucks in next to the center backs when the ball is on the far side.'],
  habits:[{name:'Show the attacker outside',how:'Stand a little to the inside, so the winger has to go along the sideline, away from goal.'},
   {name:'Go, then get back',how:'After a run forward, turn and recover at once if the ball is lost.'},
   {name:'Check where your winger is',how:'Look before you run. Go where your winger is not.'}],
  small:'In 7v7 the two defenders of a 2-3-1 are often called left back and right back. In 9v9 the outside backs of a back three do the fullback job: they defend the side and carry the ball forward when there is room.',
  faq:[
   {q:'What is an overlap?',a:'A run by the fullback around the outside of the winger who has the ball. It gives the winger two choices: pass to the runner or use the space the run opens.'},
   {q:'What is an inverted fullback?',a:'A fullback who moves inside, into midfield, when the team has the ball. It works when the winger stays wide, so the two are not in the same lane.'},
   {q:'Is fullback a defending or an attacking position?',a:'Both. The first job is to defend the side. But a fullback also gives the team width and supports attacks, so it is one of the busiest positions.'},{q:'What does a fullback do in soccer?',a:'A fullback defends one side of the field, left or right, usually against the other team’s winger. With the ball, the fullback gives the team width at the back and runs forward to cross or to help the winger. Without the ball, the fullback tucks in next to the center backs.'},{q:'What number does a fullback wear?',a:'In the common 1 to 11 custom the right back wears 2 and the left back wears 3. It is a coaching custom, not a rule: players today can wear any number, and in many youth teams the numbers just follow the shirts in the bag.'}],glance:{attack:'Gives width at the back, overlaps the winger to cross, or moves inside as an extra midfielder when the winger is wide.',defend:'Defends the side one against one, stops crosses and tucks in next to the center backs when the ball is on the far side.',skills:'Speed, one-against-one defending (jockeying), crossing, and the fitness to go forward and get back.'},
  lessonIds:['exp11_insidefullback','next7_outsideback','learn11_shape','nx9_fourthrunner'],cardRole:'fullback',cardSkip:0,cardNote:'Full-backs in the Futbol Island card binder.'},
 {slug:'wingback',/* Dec 4 2026 (not-indexed pass, batch 2): this page’s own worked example */example:{id:'one-up-one-back',title:'Wingbacks in a 3-5-2: one goes, one stays',intro:'A team with two wingbacks cannot send both forward at once and stay safe. Here is how they share the work in an 11v11 3-5-2 when the ball is on the left.',steps:['Your left center back has the ball. The left wingback runs high, level with the forwards, to stretch the other team.','The right wingback does not go forward too. She drops in beside the right center back, so the team has four players at the back on the far side.','The ball is lost on the left. Their winger breaks into the space behind your left wingback.','Your left center back slides out to the touchline. The other three move across with the right wingback, so there is still a line of four in front of goal until the left wingback has run back.'],paras:['When the ball is switched to the right, they swap: the right wingback goes high and the left one drops in. This is why the position needs so much running, and why coaches change wingbacks often.'],links:[{path:'/learn/soccer-formations/11v11-3-5-2',name:'11v11 3-5-2: the formation built on wingbacks'},{path:'/learn/soccer-positions/fullback-vs-wingback',name:'Fullback vs wingback: the difference'},{path:'/learn/soccer-terms/switching-play',name:'Switching play: why the wingbacks swap jobs'}]},
  answer:'A wingback in soccer is a wide player who does two jobs on one side of the field: defending like a fullback and attacking like a winger. Wingbacks play in formations with three center backs, such as the 3-5-2, and they run up and down the touchline more than almost anyone else on the team.',name:'Wingback',short:'LWB / RWB',numbers:'2 and 3',numberLine:'Wingbacks often keep the fullback numbers, 2 and 3.',
  title:'What Is a Wingback in Soccer? What the Position Does',h1:'Wingback in soccer',
  desc:'What a wingback is in soccer, for kids: a wide player outside three center backs who attacks like a winger and defends like a fullback. Job, skills, tips.',
  job:'A wingback is a soccer player who covers one whole side of the field, attacking like a winger and defending like a fullback.',
  suits:'It suits the fittest players on the team, who love to run and are comfortable both crossing and tackling.',
  where:'Wide on the left or right, outside three center backs. With the ball the wingback is high, level with the midfield or the forwards. Without it the wingback drops beside the center backs to make a back five.',
  diagram:'11v11-3-5-2',
  withBall:['Gives the team its width, because there is no winger in front.','Runs high along the sideline to cross or to pass the ball back for a shot.','Offers a pass out wide when the middle is crowded.'],
  withoutBall:['Runs back to make a line of five with the center backs.','Presses the other team’s fullback, but only when a center back covers the winger behind.','Marks the far post when the cross comes from the other side.'],
  habits:[{name:'Read the cue to press',how:'Go to the ball when the touch is slow and you have cover behind. When that cue is gone, recover.'},
   {name:'Run, rest, run',how:'Use the moments when the ball is on the far side to get your breath back in a good position.'},
   {name:'Cross early or pull it back',how:'Practise both: a cross before the defender is set, and a pass back along the ground from the goal line.'}],
  small:'Small-sided games rarely have true wingbacks. The closest job is the wide midfielder in a 7v7 2-3-1 or a 9v9 3-3-2, who also has to attack and defend the whole side.',
  faq:[
   {q:'What is the difference between a wingback and a fullback?',a:'A fullback plays in a back four with a winger in front. A wingback plays outside three center backs with nobody in front, so the wingback starts higher and has the whole side alone.'},
   {q:'Which formations use wingbacks?',a:'Formations with three center backs, such as the 3-5-2. When the wingbacks drop back to defend, the same team looks like a 5-3-2.'},
   {q:'Is wingback a hard position?',a:'It is the hardest running job on the team. A wingback has to get forward to attack and back to defend, again and again.'},{q:'What does a wingback do in soccer?',a:'A wingback covers one whole side of the field in a formation with three center backs, such as the 3-5-2. With the ball, the wingback gives the team its width and crosses. Without it, the wingback runs back to make a back five.'},{q:'Can kids play wingback?',a:'Yes, but it is one of the hardest running jobs, because the wingback covers the whole side. Give it to players with plenty of energy, swap them often, and make sure a center back slides across when the wingback is caught up the field.'}],glance:{attack:'Is the team’s only width on that side: runs high along the sideline to cross or to pass the ball back for a shot.',defend:'Runs back to make a line of five with the three center backs and marks the far post when the cross comes from the other side.',skills:'Stamina above all, crossing, one-against-one defending, and knowing when to press and when to stay.'},
  lessonIds:['exp11_wingbackcue','exp11_checking8','def_11_shift'],cardRole:'fullback',cardSkip:6,cardNote:'The card binder files wing-backs with the full-backs. Here are more full-backs.'},
 {slug:'defensive-midfielder',answer:'A defensive midfielder in soccer, often called the CDM, the number 6 or the holding midfielder, plays just in front of the defenders. The 6 blocks passes through the middle, wins the ball back and covers for teammates who go forward. With the ball, the 6 is the safe pass that moves the attack from one side to the other.',name:'Defensive midfielder',short:'DM',numbers:'6',numberLine:'The defensive midfielder is often called the 6. In some countries the same job wears 4.',
  title:'What Does a Defensive Midfielder Do in Soccer? CDM, No. 6',h1:'What does a defensive midfielder do in soccer?',
  desc:'What a defensive midfielder (CDM, the number 6) does in soccer: where the holder stands, the job with and without the ball, a diagram, 3 habits for kids.',
  job:'A defensive midfielder is a soccer player who stays in front of the defenders, to protect them and to link them with the rest of the team.',
  suits:'It suits patient players who like to pass, look around a lot and are happy to stay behind the ball while others attack.',
  where:'In the middle of the field, just in front of the center backs. Coaches also call this player the holding midfielder or the holder.',
  diagram:'11v11-4-2-3-1',
  withBall:['Shows for a pass from the defenders and turns the play forward.','Moves the ball from one side to the other when a side is crowded.','Stays behind the ball as the safe pass back when an attack gets stuck.'],
  withoutBall:['Guards the space in front of the center backs, so nobody can receive there and turn.','Slows down a counterattack until teammates recover.','Picks up a forward who drops deep, so the center back can stay in line.'],
  habits:[{name:'Scan before the ball comes',how:'Look over both shoulders before you receive. Then you know whether you can turn.'},
   {name:'Stay when others go',how:'When a fullback or midfielder runs forward, hold your place in the middle.'},
   {name:'Play it simple',how:'One or two touches, then pass. The holder keeps the team’s passing going.'}],
  small:'In 7v7 no player has this job full time: the middle midfielder of a 2-3-1 protects the middle when the ball is lost. In 9v9 the 3-1-3-1 has one holding midfielder, and the central attacking midfielder runs back to help.',
  faq:[
   {q:'What does a number 6 do in soccer?',a:'The 6 is the defensive midfielder. The 6 protects the space in front of the defense and takes the ball from the defenders to start attacks.'},
   {q:'What is a holding midfielder?',a:'Another name for the defensive midfielder. The player holds a place in front of the defenders instead of running forward with the attack.'},
   {q:'What is a double pivot?',a:'Two holding midfielders playing side by side, as in a 4-2-3-1. One can step forward while the other stays.'},
    {q:'What does CDM mean in soccer?',a:'CDM stands for central defensive midfielder. It is the same job as the defensive midfielder, the holding midfielder or the number 6: the player who stays in front of the defenders to protect the middle and start attacks.'},{q:'What is the difference between a CDM and a CM?',a:'The CDM, or 6, stays in front of the defenders and protects the middle. The CM, or 8, goes from box to box: helping to defend, then running forward to support the attack.'}],glance:{attack:'Shows for a pass from the defenders, turns the play forward or switches it, and stays behind the ball as the safe pass back.',defend:'Guards the space in front of the center backs, slows down counterattacks and picks up a forward who drops deep.',skills:'Scanning, tackling and interceptions, simple accurate passing, and the discipline to stay when others go.'},
  lessonIds:['next9_singleholder','exp11_droppingnine','trn_11_restdefense','gap7_lostball'],cardRole:'midfielder',cardSkip:0,cardNote:'The card binder keeps all midfielders in one group. These are midfielders of every kind.'},
 {slug:'central-midfielder',answer:'A central midfielder in soccer, often called a center mid or the number 8, plays in the middle of the field between the defenders and the forwards. The 8 helps at both ends: defending, linking the team with short passes and running forward to support attacks. Center mids need fitness, a good first touch and quick eyes.',name:'Central midfielder',short:'CM',numbers:'8',numberLine:'The central midfielder is often called the 8.',
  title:'What Does a Center Mid Do? Soccer Position for Kids',h1:'Central midfielder in soccer',
  desc:'What a center mid does in soccer, explained for kids: the central midfielder links defense and attack. Where they stand, habits to practise, the number 8.',
  job:'A central midfielder, or center mid, is the soccer player in the middle of the field who links the defense to the attack.',
  suits:'It suits players who want to be near the ball all game, can run a lot and enjoy both passing and tackling.',
  where:'In the middle of the field, between the defenders and the forwards. Because this player runs from one penalty area to the other, coaches also say box-to-box midfielder.',
  diagram:'11v11-4-3-3',
  withBall:['Offers a passing angle to whoever has the ball.','Receives, turns if there is room, and passes forward. If there is no room, gives it back and moves again.','Arrives late in the penalty area to finish a move.'],
  withoutBall:['Presses the player with the ball in the middle of the field.','Tracks a midfielder who runs forward.','Helps protect the middle, close to the other midfielders.'],
  habits:[{name:'Move after you pass',how:'Pass, then find a new space at once. Standing still makes you easy to mark.'},
   {name:'Receive on the half turn',how:'Stand side-on, so you can see the passer and the field ahead in one look.'},
   {name:'Give another angle',how:'If the straight pass to you is blocked, step to the side until the passer can see you.'}],
  small:'In 7v7 the middle midfielder of a 2-3-1 is the busiest player on the field, linking the backs to the forward. In 9v9 the two midfielders of a 3-2-3 connect the back three to the front three.',
  faq:[
   {q:'What does a center mid do in soccer?',a:'A center mid connects the team. With the ball, the center mid links the defenders to the forwards. Without the ball, the center mid presses and protects the middle of the field.'},
   {q:'What is a box-to-box midfielder?',a:'A central midfielder who works from one penalty box to the other: defending near their own goal, then running to join the attack.'},
   {q:'What is the difference between a 6, an 8 and a 10?',a:'They are three midfield jobs. The 6 stays deeper to protect the defense. The 10 plays higher, close to the striker. The 8 works between them and helps both.'},{q:'What skills does a central midfielder need?',a:'Receiving on the half turn so they can see forward, passing with both feet, and looking around before the ball arrives. A center mid also needs the energy to help in defense and attack, and the habit of moving again after every pass.'},{q:'What number does a central midfielder wear?',a:'Often 8, in the common 1 to 11 custom. The deeper midfielder is often the 6 and the attacking midfielder the 10. The numbers are a coaching custom, not a rule, so any player can wear any number.'}],glance:{attack:'Offers a passing angle, turns and passes forward when there is room, and arrives late in the penalty area to finish a move.',defend:'Presses the player with the ball in the middle, tracks a midfielder who runs forward and stays close to the other midfielders.',skills:'Receiving on the half turn, passing, scanning, and the energy to help in both halves.'},
  lessonIds:['learn7_roles','nx9_twoblocks','exp11_checking8','learn7_receive','e_thirdman'],cardRole:'midfielder',cardSkip:6,cardNote:'The card binder keeps all midfielders in one group. Here are more of them.'},
 {slug:'attacking-midfielder',/* Dec 4 2026 (not-indexed pass, batch 2): this page’s own worked example */example:{id:'the-10-in-one-attack',title:'The 10 in one attack, from the pocket to the pass',intro:'Here is what an attacking midfielder does in one attack in a 9v9 3-1-3-1, where the 10 plays behind the striker.',steps:['Your holding midfielder has the ball. The 10 checks her shoulder and steps into the gap behind the other team’s midfielders, where no defender is close.','The pass comes. She takes it on the half-turn, open to the goal, instead of with her back to it.','Their center back steps up to close her. That leaves space behind him. The striker runs into it.','The 10 plays the through ball first time. If the center back had stayed back, she would have turned and shot from the edge of the box instead.'],paras:['The ball is lost two passes later. The 10 is the first player to press their holding midfielder, so the other team cannot play out easily. That is the difference from a central midfielder: the 8 runs the whole field, the 10 lives in the last third and starts the press there.'],links:[{path:'/learn/soccer-formations/9v9-3-1-3-1',name:'9v9 3-1-3-1: the shape with one 10'},{path:'/learn/soccer-drills/receive-and-turn',name:'Receive and turn drill: taking it on the half-turn'},{path:'/learn/soccer-terms/through-ball',name:'Through ball: the 10’s favorite pass'}]},
  answer:'An attacking midfielder in soccer, often called the number 10, plays just behind the striker, in the space between the other team’s midfielders and defenders. The 10 creates chances by receiving the ball, turning and playing the final pass, or by shooting from the edge of the box. A 10 also helps the team press when the ball is lost.',name:'Attacking midfielder',short:'AM',numbers:'10',numberLine:'The attacking midfielder is often called the 10.',
  title:'What Does an Attacking Midfielder Do in Soccer? CAM, No. 10',h1:'Attacking midfielder in soccer',
  desc:'What an attacking midfielder (the number 10) does in soccer, for kids: where the playmaker stands, jobs with and without the ball, and habits to practise.',
  job:'An attacking midfielder is a soccer player who plays between the midfield and the striker, and the job is to create chances to score.',
  suits:'It suits creative players with a good first touch who can find space in a crowd and enjoy the final pass.',
  where:'In the middle, just behind the striker, in the gap between the other team’s midfielders and defenders. People also say playmaker, or the number 10.',
  diagram:'11v11-4-2-3-1',
  withBall:['Receives between the lines and turns to face the goal.','Plays the pass that sends a striker or a winger through.','Shoots from the edge of the penalty area or runs past the striker.'],
  withoutBall:['Blocks the pass into the other team’s holding midfielder.','Runs back to help the holding midfielder right after the ball is lost.','Presses with the striker to make a front two.'],
  habits:[{name:'Find the pocket',how:'Stand where no defender is close: behind their midfielders and in front of their defenders.'},
   {name:'Know before you get it',how:'Look around before the pass arrives. Then decide: turn, or play it back with one touch.'},
   {name:'Pass and follow',how:'After the final pass, keep running toward goal for a rebound or a pass back.'}],
  small:'In 7v7 the middle midfielder does this job when the team attacks. In 9v9 the 3-1-3-1 has a central attacking midfielder behind the striker, and the 2-3-2-1 has two.',
  faq:[
   {q:'What does a number 10 do in soccer?',a:'The 10 is the attacking midfielder: the link between the midfield and the striker. The 10 receives in tight spaces and tries to make the pass that leads to a shot.'},
   {q:'What is a playmaker?',a:'A player the team looks for when it wants to create a chance. The word is used most for the attacking midfielder, but a deeper midfielder can be a playmaker too.'},
   {q:'Does an attacking midfielder have to defend?',a:'Yes. When the ball is lost, the attacking midfielder is often the nearest player to help the holding midfielder. In our 9v9 lesson, that recovery run is the key idea.'},
   {q:'What does CAM mean in soccer?',a:'CAM stands for center attacking midfielder: the attacking midfielder who plays in the middle, just behind the striker. It is the same position as the number 10.'},
   {q:'What is the difference between an attacking midfielder and a central midfielder?',a:'A central midfielder plays in the middle of the field and helps the team both defend and attack. An attacking midfielder plays higher, close to the striker, and their main job is to make chances and score.'}],glance:{attack:'Receives between the lines, turns to face the goal, and plays the pass that sends a striker through or shoots from the edge of the box.',defend:'Blocks the pass into the other team’s holding midfielder, runs back right after the ball is lost and presses with the striker.',skills:'First touch in tight space, seeing the pass early, passing and shooting, and finding pockets of space.'},
  lessonIds:['bld_11_throughlines','learn9_receive','next9_singleholder','e_thirdman'],cardRole:'midfielder',cardSkip:12,cardNote:'The card binder keeps all midfielders in one group. Here are more of them.'},
 {slug:'winger',/* Dec 4 2026 (not-indexed pass, batch 2): this page’s own worked example */example:{id:'winger-1v1-choice',title:'A winger’s 1v1: go outside or come inside?',intro:'Most of a winger’s best moments start the same way: ball at her feet, one fullback in front. Here is how she chooses, in an 11v11 game.',steps:['The left winger gets the ball near the touchline. She is right-footed. The right back stands in front of her.','She looks at the fullback’s feet. He is standing square, a little toward the inside, to stop her coming in.','So she goes outside, down the line, with a change of speed. On her left foot she cannot cross as well, so she gets to the end line and cuts the ball back along the ground.','Next time, the fullback stays wide to stop that. Now the inside is open. She cuts in onto her right foot and shoots toward the far post.'],paras:['A winger who plays on the side of her weaker foot, like this one, is sometimes called an inverted winger: she cuts in to shoot. A winger on the side of her stronger foot more often goes outside to cross. Either way, the fullback’s position tells her which way is open.'],links:[{path:'/learn/soccer-drills/one-v-one-two-goals',name:'1v1 to two small goals: choose a side and go'},{path:'/learn/soccer-terms/cutback',name:'Cutback: the pass from the end line'},{path:'/learn/soccer-positions/striker-vs-winger',name:'Striker vs winger: the difference'}]},
  answer:'A winger in soccer is an attacker who plays wide, close to the touchline, on the left or the right. Wingers stretch the other team’s defense, dribble past fullbacks, cross or cut the ball back, and run behind the defenders for through balls. In the classic numbers the right winger is 7 and the left winger is 11.',name:'Winger',short:'LW / RW',numbers:'7 and 11',numberLine:'The right winger is usually 7 and the left winger is 11.',
  title:'What Does a Winger Do in Soccer? The Position, for Kids',h1:'Winger in soccer',
  desc:'What a winger does in soccer, for kids: wide attackers who stretch the field, dribble and cross. Their job in attack and defense, key skills, the 7 and 11.',
  job:'A winger is a soccer attacker who plays wide on the left or right, to stretch the other team and to create chances from the side.',
  suits:'It suits quick players who love to dribble at a defender and are brave enough to try again after losing the ball.',
  where:'High and wide, near the sideline, on the left or the right of the forward line. In a 4-4-2 the wide midfielders do the same job from a little deeper.',
  diagram:'11v11-4-3-3',
  withBall:['Stays wide to stretch the defense, which opens space in the middle for teammates.','Takes on the fullback one against one, then crosses or cuts inside to shoot.','Passes the ball back from the goal line to a teammate arriving in front of goal.'],
  withoutBall:['Tracks the other team’s fullback when that player runs forward.','Drops back beside the midfielders to help block the middle.','Presses from the front to trap the ball near the sideline.'],
  habits:[{name:'Start wide',how:'Stand near the sideline before the ball comes. It is easier to move inside late than to get wide late.'},
   {name:'Attack the defender’s front foot',how:'Dribble straight at the defender, then change direction quickly.'},
   {name:'Look up before you cross',how:'One look tells you where your teammates are. Then choose: cross, pass back or shoot.'}],
  small:'In 7v7 the wide midfielders of a 2-3-1 are the wingers: they give width on each side and support the striker. In 9v9 the 3-2-3 has two wide forwards, and one of them comes inside to help when the midfield is outnumbered.',
  faq:[
   {q:'What does a winger do in soccer?',a:'A winger gives the team width. Wingers stay near the sideline, take on the fullback, and cross, pass back or cut inside to shoot. They also run back to help defend.'},
   {q:'What is an inverted winger?',a:'A winger who plays on the side opposite to their stronger foot, such as a right-footed player on the left. That makes it natural to cut inside and shoot.'},
   {q:'Do wingers have to defend?',a:'Yes. A winger follows the other team’s fullback and drops back beside the midfielders, so the team defends with more players.'},{q:'What is the difference between a winger and a wide midfielder?',a:'A winger plays higher, as part of the front line, as in a 4-3-3. A wide midfielder starts level with the central midfielders, as in a 4-4-2, so the job has more running back to defend. Both give the team width.'},{q:'What skills does a winger need?',a:'Speed and dribbling to beat a fullback, crossing with either foot, and looking up before the cross to see who is free. A good winger also works hard without the ball, tracking the fullback who runs past.'}],glance:{attack:'Stays wide to stretch the defense, beats the fullback one against one, then crosses, cuts inside to shoot or passes the ball back.',defend:'Tracks the other team’s fullback, drops back beside the midfielders and presses to trap the ball near the sideline.',skills:'Speed, dribbling, crossing with either foot, and the work rate to track back.'},
  lessonIds:['prn_7_spread','nx9_midfieldhelper','learn11_cutback','learn9_two_one','e_switch'],cardRole:'winger',cardSkip:0,cardNote:'Wingers in the Futbol Island card binder.'},
 {slug:'striker',answer:'A striker in soccer, also called a center forward or the number 9, is the attacker who plays closest to the other team’s goal. The main job is scoring goals, but a striker also holds the ball up for teammates, runs behind the defense, and starts the team’s press when the other team has the ball.',name:'Striker',short:'ST',numbers:'9',numberLine:'The striker is usually number 9.',
  title:'What Does a Striker Do in Soccer? The Number 9, for Kids',h1:'Striker in soccer',
  desc:'What a striker does in soccer, for kids: the forward closest to goal. The job in attack and defense, key skills, how to stay onside and the number 9.',
  job:'A striker is the soccer forward who plays closest to the other team’s goal, and the main job is to score and to help teammates score.',
  suits:'It suits players who keep trying after a miss, enjoy shooting and are clever about when to run.',
  where:'At the front of the team, in the middle, near the other team’s center backs. Coaches also say center forward, or the number 9.',
  diagram:'11v11-4-4-2',
  withBall:['Finishes chances with a shot.','Holds the ball with a defender close, until teammates arrive to help.','Lays the ball off to a midfielder and spins toward goal.'],
  withoutBall:['Runs in behind the defenders when a teammate is ready to pass.','Is the first defender: presses the center backs and blocks the pass into midfield.','Stays close enough to the team to be reached with a pass.'],
  habits:[{name:'Run when the pass is on',how:'Wait level with the second-last defender. Go when your teammate lifts their head to pass, not before.'},
   {name:'Shoot early',how:'Take the shot when you have it. Aim low and across the keeper.'},
   {name:'Follow every shot',how:'Keep moving toward goal after a shot. Rebounds are chances too.'}],
  small:'In 7v7 a 2-3-1 has one forward, who must stay close enough to help the midfield. In 9v9 a 3-3-2 has two strikers who share the job: one shows for the ball, the other keeps depth. In futsal the forward is called the pivot.',
  faq:[
   {q:'What is the difference between a striker and a forward?',a:'Forward is the wider word: any player in the front line, wingers included. A striker is the forward in the middle, closest to goal.'},
   {q:'What does a number 9 do?',a:'The 9 is the striker or center forward. The 9 gives the team height, finishes chances, holds the ball up and presses the other team’s center backs.'},
   {q:'How does a striker stay onside?',a:'By waiting level with the second-last defender until the pass is played, then running. A striker who goes too early is offside.'},
   {q:'What is hold-up play?',a:'Keeping the ball with your back to goal while a defender pushes behind you. It gives teammates time to run forward and join the attack.'},{q:'What skills does a striker need?',a:'Finishing with both feet and the head, and timing runs so the striker is level with the second-last defender when the pass is played. A striker also needs to hold the ball with a defender close and to follow every shot for a rebound.'}],glance:{attack:'Finishes chances, holds the ball up until teammates arrive, lays it off and runs in behind the defenders.',defend:'Is the first defender: presses the center backs and blocks the pass into midfield.',skills:'Finishing with both feet and the head, timing runs to stay onside, hold-up play and following every shot.'},
  lessonIds:['next7_reachableforward','nx9_twostrikers','exp11_secondball','gap11_runoncue'],cardRole:'striker',cardSkip:0,cardNote:'Strikers in the Futbol Island card binder.'},
].map(make);
export const positionBySlug=(slug:string)=>POSITIONS.find(p=>p.slug===slug);

/** The 1-11 numbers as one table (hub): a custom, not a law. */
export const NUMBERS:readonly {n:number;name:string;slug:string;line:string}[]=[
 {n:1,name:'Goalkeeper',slug:'goalkeeper',line:'Guards the goal. The only player who may use hands.'},
 {n:2,name:'Right back',slug:'fullback',line:'Defends the right side and joins attacks.'},
 {n:3,name:'Left back',slug:'fullback',line:'Defends the left side and joins attacks.'},
 {n:4,name:'Center back',slug:'center-back',line:'Defends the middle, in front of the goal.'},
 {n:5,name:'Center back',slug:'center-back',line:'The other half of the center back pair.'},
 {n:6,name:'Defensive midfielder',slug:'defensive-midfielder',line:'Protects the defenders and starts attacks.'},
 {n:7,name:'Right winger',slug:'winger',line:'Attacks wide on the right.'},
 {n:8,name:'Central midfielder',slug:'central-midfielder',line:'Links defense and attack in the middle.'},
 {n:9,name:'Striker',slug:'striker',line:'Plays closest to goal and finishes chances.'},
 {n:10,name:'Attacking midfielder',slug:'attacking-midfielder',line:'Creates chances behind the striker.'},
 {n:11,name:'Left winger',slug:'winger',line:'Attacks wide on the left.'},
];
export const POSITIONS_HUB={path:POSITIONS_HUB_PATH,crumb:'Soccer positions',blurb:`${POSITIONS.length} positions and the numbers 1 to 11 explained, each with a diagram`,
 /* SEO batch 2, Dec 18 2026 (owner authority Dec 17; ~/Desktop/SEO/seo-pass-2026-12-18.md, review 14 days after it is live): number
  * queries lead this page's impressions ("soccer position numbers" 55 at 12.6, "soccer number positions" 35 at 23.8, "by number" 16 at
  * 19.7, 7 d to Dec 16). Before: 'Soccer Positions: All 11 Positions and Numbers Explained' / 'What are the 11 positions in soccer? All of
  * them by number, 1 to 11, goalkeeper to striker, on one field diagram for kids and parents, plus 7v7 and 9v9.' */
 title:'Soccer Positions 1–11: Numbers, Roles and a Field Diagram',
 description:'All 11 soccer positions by number on one field diagram: 1 goalkeeper, 2–5 defenders, 6, 8, 10 midfielders, 7, 9, 11 forwards. For kids and parents.',
 h1:'Soccer positions explained for kids',
 lessons:pick(['learn7_roles','learn9_shape','learn11_shape','learnf_roles31']),
 lead:'A soccer team has 11 positions: number 1 is the goalkeeper, 2 to 5 are the defenders, 6, 8 and 10 are the midfielders, and 7, 9 and 11 are the forwards. This guide shows all eleven positions on one field, explains the numbers 1 to 11, and shows how the positions change in 7v7 and 9v9.',
 lines:[
  {name:'Goalkeeper',text:'One player guards the goal and may use their hands inside the penalty area.'},
  {name:'Defenders',text:'Center backs protect the middle. Fullbacks defend the sides and can support attacks. Wingbacks do the fullback job from higher up the field.'},
  {name:'Midfielders',text:'They connect the lines. A defensive midfielder starts deeper, a central midfielder works in between, and an attacking midfielder plays close to the striker.'},
  {name:'Forwards',text:'Wingers give width. The striker, or center forward, gives height and finishes chances. The forwards also help defend.'}],
 numbers:['Long ago, the eleven starters wore 1 to 11, and each number went with a place on the field. Coaches still use those numbers as short names: “play as a 6”, “a classic number 9”.',
  'It is a custom, not a law, and it is not the same in every country. Today players can wear any number their team allows.'],
 formats:[
  {format:'7v7',slug:'7v7-2-3-1',text:'Seven players: a goalkeeper and six outfield players. In a 2-3-1 that means two defenders, three midfielders and one forward. Each player covers more than one job: the two defenders are center backs and fullbacks at once.'},
  {format:'9v9',slug:'9v9-3-2-3',text:'Nine players: a goalkeeper and eight outfield players. In a 3-2-3 there is a center back between two outside backs, two midfielders and three forwards. The positions start to look like the full game.'},
  {format:'11v11',slug:'11v11-4-3-3',text:'Eleven players: a goalkeeper and ten outfield players. Now there are two center backs, two fullbacks, three midfielders with different jobs, two wingers and a center forward.'}],
 futsal:'Futsal has its own names. The four outfield players are the fixo (at the back), two alas (the wings) and the pivot (at the front).',
 faq:[
  {q:'What are the positions in soccer?',a:'Goalkeeper, defenders (center backs, fullbacks, wingbacks), midfielders (defensive, central, attacking) and forwards (wingers and strikers). A full team has eleven players on the field.'},
  {q:'What do the position numbers mean in soccer?',a:'They are short names from the days when starters wore 1 to 11. In a common version: 1 goalkeeper, 2 and 3 fullbacks, 4 and 5 center backs, 6 defensive midfielder, 8 central midfielder, 10 attacking midfielder, 7 and 11 wingers, 9 striker.'},
  {q:'What position should my child play?',a:'At young ages, all of them. Children learn the game by trying every job. A favorite position usually appears later, as they grow.'},
  {q:'Do players have to stay in their position?',a:'No. A position is a starting job. Players move to help the teammate with the ball and to protect their goal, then return to their shape.'},{q:'How many positions are there in soccer?',a:'Each team has eleven players in 11v11: one goalkeeper and ten outfield players. Coaches group them as goalkeeper, defenders, midfielders and forwards, and inside those groups this guide explains nine positions, from the goalkeeper to the striker, each with its own page.'}] as Faq[]};
