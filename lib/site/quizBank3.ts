import type {BankQuestion,BankQuiz} from './quizBank';
/**
 * Four rule quizzes for specific searches (Dec 1 2026, SEO part 2: "handball quiz", "back pass rule quiz", "build-out line quiz",
 * "heading rules quiz"). Same engine and rules as quizBank.ts / quizBank2.ts: every answer comes from a rule page the site already
 * checked (lib/site/rules.ts: handball, back-pass-rule, build-out-line, heading-rules-for-kids, goal-kick, futsal-rules, with the
 * IFAB Laws of the Game 2025/26, U.S. Soccer, US Youth Soccer Rule 305 and The FA pages named there), and each question links to
 * that page. No question repeats or rewords one in the goalkeeper, 7v7, 9v9, fouls-and-cards or soccer-rules quizzes.
 * Merged in lib/site/quizzes.ts. The Spanish twin is lib/i18n/es/quizBank3.ts (same order, same answers).
 */
const R=(s:string)=>`/learn/soccer-rules/${s}`;
const IFAB='https://www.theifab.com/laws/latest/';
const law=(n:string,page:string)=>({name:`IFAB Laws of the Game: ${n}`,url:IFAB+page});
const USS={name:'U.S. Soccer small-sided standards',url:'https://www.ussoccer.com/stories/2017/08/five-things-to-know-how-smallsided-standards-will-change-youth-soccer'};
const USYS={name:'US Youth Soccer: policy on players and playing rules, Rule 305 (2025)',url:'https://www.usyouthsoccer.org/wp-content/uploads/sites/160/2025/12/Policy-on-Players-and-Playing-Rules-_APP-12.05.2025.pdf'};
const USSH={name:'U.S. Soccer: Recognize to Recover player safety program (heading)',url:'https://www.ussoccer.com/stories/2015/12/us-soccer-announces-recognize-to-recover-player-health-and-safety-program'};
const FA_MATCH={name:'England Football: new heading rules for grassroots youth matches',url:'https://www.englandfootball.com/articles/2024/May/17/New-heading-rules-for-grassroots-football-youth-matches'};
const FA_TRAIN={name:'England Football: heading in football (training guidance)',url:'https://www.englandfootball.com/learn/Brain-Health/Heading-in-Football'};
const FUTSAL={name:'FIFA Futsal Laws of the Game 2025-26',url:'https://the-aiff.com/media/uploads/2025/09/Futsal-Laws-of-the-Game-2025-2026_EN.pdf'};
const c=(q:string,options:string[],correct:number,explain:string,more:string):BankQuestion=>({kind:'choice',q,options,correct,explain,more});
const tf=(q:string,yes:boolean,explain:string,more:string):BankQuestion=>({kind:'truefalse',q,options:['True','False'],correct:yes?0:1,explain,more});
const ref=(q:string,options:[string,string],correct:0|1,explain:string,more:string):BankQuestion=>({kind:'ref',q,options,correct,explain,more});
const SCORE={q:'Is my score saved anywhere?',a:'Only your best score, on this device, so you can try to beat it. Nothing is sent anywhere and there is no account.'};
const HB=R('handball'),BP=R('back-pass-rule'),BO=R('build-out-line'),HD=R('heading-rules-for-kids');

export const NEW_QUIZZES3:readonly BankQuiz[]=[
 {slug:'handball-quiz',topic:'rules',name:'Handball quiz',title:'Handball Quiz: Is It a Handball in Soccer?',
  desc:'A free handball rule quiz for kids: where the arm starts, arms that make the body bigger, goals off the hand, penalties and red cards. With answers.',
  h1:'Handball quiz: handball or not?',intro:'Is it a handball if the ball hits your shoulder? What if an attacker scores off their arm by accident? Ten questions on the handball rule in soccer.',
  sources:[law('Law 12 (Fouls and misconduct)','fouls-and-misconduct/'),law('Law 13 (Free kicks)','free-kicks/'),law('Law 14 (The penalty kick)','the-penalty-kick/')],
  faq:[{q:'What counts as a handball in soccer?',a:'Touching the ball with a hand or arm on purpose, or with an arm that makes the body unnaturally bigger. A goal scored off the scorer’s own hand or arm does not count, even by accident.'},
   {q:'Where do the answers come from?',a:'From Law 12 of the IFAB Laws of the Game, through our handball rule page, which has a table of common situations.'},SCORE],
  questions:[
   c('Where does the arm start, for the handball rule?',['At the bottom of the armpit','At the elbow','At the top of the neck'],0,'IFAB Law 12 puts the top of the arm level with the bottom of the armpit. Above that is the shoulder.',HB),
   ref('Ref’s call: the ball hits a player on the shoulder. Handball or no handball?',['Handball','No handball'],1,'No handball. The shoulder is not part of the arm in IFAB Law 12.',HB),
   c('A defender jumps to block a cross with both arms stretched out wide. What is it, usually?',['A handball: the arms made the body bigger','No handball: it was an accident','A drop ball'],0,'Usually a handball. IFAB Law 12 says an arm that makes the body unnaturally bigger is an offence.',HB),
   ref('Ref’s call: the ball bounces off an attacker’s arm by accident and goes straight into the goal. Goal or no goal?',['Goal','No goal'],1,'No goal. IFAB Law 12: a goal straight off the scorer’s hand or arm never counts, even by accident. The defenders get a direct free kick.',HB),
   tf('The ball hits one attacker’s arm by accident, and then a teammate scores. The goal can count.',true,'Yes. The no-goal rule is only for the player whose arm the ball touched (IFAB Law 12).',HB),
   c('A defender handles the ball on purpose inside their own penalty area. What does the other team get?',['A penalty kick','A corner kick','A goal kick'],0,'A penalty kick (IFAB Laws 12 and 14). Handball is a direct free kick offence, and it happened in the defender’s own penalty area.',HB),
   c('An attacker handles the ball inside the other team’s penalty area. What do the defenders get?',['A direct free kick','A penalty kick','A throw-in'],0,'A direct free kick. A penalty is only for an offence by a defender inside their own penalty area.',HB),
   c('What restart follows a handball offence in the middle of the field?',['A direct free kick','An indirect free kick','A throw-in'],0,'A direct free kick from where it happened, so the kicker may shoot straight at goal (IFAB Laws 12 and 13).',HB),
   c('A defender stops a sure goal by knocking the ball away with a hand on purpose. Which card?',['A red card','No card','A yellow card'],0,'A red card. IFAB Law 12 sends off a player who stops a goal or an obvious chance with a deliberate handball. A goalkeeper inside their own area is the exception.',HB),
   c('Which Law of the Game covers handball?',['Law 12, Fouls and misconduct','Law 11, Offside','Law 15, The throw-in'],0,'Law 12. Handball is one of the offences in it.',HB)]},
 {slug:'back-pass-rule-quiz',topic:'rules',name:'Back pass rule quiz',title:'Back Pass Rule Quiz: Can the Keeper Pick It Up?',
  desc:'A free back pass rule quiz for kids: miskicks, passes from opponents, tricks with the head, the free kick spot, futsal and why the rule began.',
  h1:'Back pass rule quiz',intro:'The back pass rule stops the goalkeeper picking up some passes from teammates. But which ones, and why? Nine questions on the trickier parts of the rule.',
  sources:[law('Law 12 (Fouls and misconduct)','fouls-and-misconduct/'),law('Law 13 (Free kicks)','free-kicks/'),FUTSAL,{name:'Wikipedia: Back-pass rule',url:'https://en.wikipedia.org/wiki/Back-pass_rule'}],
  faq:[{q:'Is a back pass to the goalkeeper allowed?',a:'Yes. Passing back is fine, and good teams do it all the time. The keeper just may not handle a teammate’s deliberate kick or throw-in.'},
   {q:'Where do the answers come from?',a:'From Laws 12 and 13 of the IFAB Laws of the Game and the FIFA Futsal Laws, through our back pass rule page.'},SCORE],
  questions:[
   ref('Ref’s call: a defender tries to clear the ball, miskicks it, and it loops to their own keeper, who catches it. Play on or free kick?',['Play on','Indirect free kick'],0,'Play on. A miskick is not a deliberate kick to the keeper, so the keeper may catch it (IFAB Law 12).',BP),
   tf('An opponent passes the ball straight to the goalkeeper. The keeper may pick it up.',true,'Yes. The back pass rule is only about passes from the keeper’s own teammates.',BP),
   c('A defender flicks the ball up with the foot and heads it back to the keeper, to get around the rule. What happens?',['An indirect free kick, and a yellow card for the defender','Nothing: headers are always fine','A penalty kick'],0,'IFAB Law 12 calls this a trick to get around the rule: an indirect free kick, and a yellow card for the defender.',BP),
   c('The keeper picks up a back pass inside their own goal area. Where is the indirect free kick taken?',['On the goal area line, at the nearest point','On the penalty mark','On the edge of the penalty area'],0,'On the goal area line, at the point nearest to where it happened (IFAB Law 13).',BP),
   c('In which year did the back pass rule join the Laws of the Game?',['1992','1912','1863'],0,'1992. Throw-ins to the keeper were added to the rule in 1997.',BP),
   c('Why was the back pass rule brought in?',['To stop teams wasting time','To give goalkeepers a rest','To make more penalties'],0,'Teams used to pass back again and again for the keeper to pick up and hold, just to waste time.',BP),
   c('The goalkeeper holds the ball in the hands for more than eight seconds. What does the other team get?',['A corner kick','A penalty kick','A throw-in'],0,'A corner kick, under the current IFAB Law 12.',BP),
   tf('It is against the rules to pass the ball back to your own goalkeeper with your foot.',false,'False. You may pass back with your foot. The keeper just has to play that ball with the feet, not the hands.',BP),
   c('In futsal, the keeper plays the ball, and a teammate passes it straight back in the keeper’s own half. May the keeper touch it again?',['Not until an opponent has touched it','Yes, but only with the hands','Yes, as often as they like'],0,'The FIFA Futsal Laws are stricter than the 11-a-side rule: not until an opponent has touched the ball.',BP)]},
 {slug:'build-out-line-quiz',topic:'rules',name:'Build-out line quiz',title:'Build-Out Line Quiz: 7v7 Soccer Rules',
  desc:'A free build-out line quiz for kids and parents: the keeper with the ball, a quick release, punts, 9v9 goal kicks, futsal and why the line exists.',
  h1:'Build-out line quiz',intro:'The build-out line gives young 7v7 teams room to pass out from the back. Ten questions on how it works, and what happens in 9v9 and futsal.',
  sources:[USS,law('Law 16 (The goal kick)','the-goal-kick/'),FUTSAL],
  faq:[{q:'Who uses the build-out line?',a:'Under-9 and under-10 teams playing 7v7 in the United States, in the U.S. Soccer standards and in AYSO. Your league may differ, so check its rules.'},
   {q:'Is there a build-out line in 9v9?',a:'Not in the U.S. Soccer standards. On a 9v9 goal kick, the other team only has to be outside the penalty area.'},SCORE],
  questions:[
   c('In a 7v7 game, your goalkeeper catches the ball. What must the other team do?',['Drop back behind the build-out line','Stand still where they are','Leave the field'],0,'In the U.S. Soccer 7v7 standards, the other team moves behind the build-out line when the keeper has the ball in the hands.',BO),
   ref('Ref’s call: the keeper rolls the ball out quickly, before the other team has dropped back. Allowed or not allowed?',['Allowed','Not allowed'],0,'Allowed. The keeper may play quickly, and then the other team may challenge straight away.',BO),
   tf('A 7v7 field has a build-out line in each half.',true,'Yes, one in each half, so both teams get room to build out (U.S. Soccer standards).',BO),
   c('Why does U.S. Soccer use a build-out line in 7v7?',['To give the team with the ball room to pass out from the back','To make the field smaller for attackers','To show where throw-ins are taken'],0,'So young players learn to pass and dribble out from their own goal instead of kicking it long.',BO),
   c('A 7v7 goalkeeper punts the ball. What does the other team get?',['An indirect free kick','A penalty kick','A corner kick'],0,'An indirect free kick. Punts and drop kicks are not allowed in the U.S. Soccer 7v7 standards.',BO),
   tf('AYSO uses a build-out line in its 7v7 games too.',true,'Yes. AYSO uses it as well as the U.S. Soccer standards, and our lessons use AYSO’s build-out rules as the example.',BO),
   c('In 9v9, where must the other team stand on a goal kick?',['Outside the penalty area','Behind the build-out line','On the halfway line'],0,'Outside the penalty area until the ball is in play, as in IFAB Law 16. 9v9 has no build-out line.',R('goal-kick')),
   tf('The build-out line is the same distance from the goal on every 7v7 field.',false,'False. It sits halfway between the penalty area and the halfway line, and fields differ in size.',BO),
   tf('Futsal uses a build-out line.',false,'False. In futsal the other team leaves the penalty area for a goal clearance (FIFA Futsal Laws).',R('futsal-rules')),
   tf('Youth games in England use the same U.S. Soccer build-out line.',false,'False. The FA’s youth formats are different, so check The FA’s rules for your age group.',BO)]},
 {slug:'heading-rules-quiz',topic:'rules',name:'Heading rules quiz',title:'Heading Rules Quiz: When Can Kids Head the Ball?',
  desc:'A free heading rules quiz for kids and parents: U.S. Soccer and US Youth Soccer by age, practice limits, England’s rules and head knocks. With answers.',
  h1:'Heading rules quiz for kids',intro:'Who decides when kids may head the ball, and does an accident count? Ten questions on the heading rules in the United States and in England.',
  sources:[USSH,USYS,FA_MATCH,FA_TRAIN],
  faq:[{q:'At what age can kids head the ball?',a:'In US youth soccer, not at 10 and under. Our heading rules page shows each age, for the United States and for England.'},
   {q:'Where do the answers come from?',a:'From U.S. Soccer’s 2015 Recognize to Recover program, US Youth Soccer Rule 305 and The FA’s pages, through our heading rules page. Rules change, so ask your league.'},SCORE],
  questions:[
   tf('Under US Youth Soccer Rule 305, players aged 10 and under may practice heading with their team.',false,'False. They do not head in matches, and they do not practice heading in an organized team setting.',HD),
   c('What did U.S. Soccer’s 2015 advice say about heading for ages 11 to 13?',['Heading in practice only, with limits','No heading at all','Heading as much as they like'],0,'U.S. Soccer’s 2015 Recognize to Recover program said heading should be limited to practice for ages 11 to 13.',HD),
   ref('Ref’s call: in an under-9 game, the ball hits a player on the head by accident. Play on or free kick?',['Play on','Indirect free kick'],0,'Play on. The rule is about deliberate headers, so an accident is not an offence.',HD),
   tf('The IFAB Laws of the Game set an age limit for heading.',false,'False. The heading limits come from youth organizations such as U.S. Soccer, US Youth Soccer and The FA.',HD),
   tf('The US heading rule for kids is a law of the country.',false,'False. It is a rule of soccer organizations. U.S. Soccer brought it in with its 2015 player safety program.',HD),
   c('A 10-year-old plays up on a U12 team. Under US Youth Soccer Rule 305, may they head the ball?',['No: the rule goes by the player’s age','Yes: the team’s age group decides','Only in the second half'],0,'Rule 305 goes by the player’s age, so a player aged 10 or younger does not head the ball. Ask your league about players who play up.',HD),
   c('Under US Youth Soccer Rule 305, which players may head the ball in games and practice with no special limits?',['Ages 13 and older','Ages 11 and 12','Ages 10 and under'],0,'Players aged 13 and older. Ages 11 and 12 have a limit in practice, and 10 and under do not head at all.',HD),
   c('In England, which age groups is The FA phasing deliberate heading out of in grassroots matches?',['U7 to U11','U13 to U16','Only adult teams'],0,'U7 to U11, a few age groups each season from 2024-25 (The FA).',HD),
   c('Under The FA’s training guidance, how many headers at most do U12 and U13 players take in their one heading session a week?',['Five','Fifty','Twenty-five'],0,'At most five, with light balls (The FA).',HD),
   c('A player gets a knock to the head in a game. What should happen?',['They come off to be checked, and a substitute may come on','They keep playing','They take a free kick'],0,'They come off to be checked, and a substitute may come on. That is what U.S. Soccer’s Recognize to Recover program is about.',HD)]}];
