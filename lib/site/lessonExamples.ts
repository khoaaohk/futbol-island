import type {RuleExtra} from './rules';
/**
 * The English lesson pages' own worked examples (Dec 4 2026, not-indexed pass, batch 6). Each entry is written for ONE lesson page
 * (app/(site)/learn/lessons/[slug]), keyed by lesson id so scripts/gen-lastmod.cjs sees the change in that page's fingerprint only.
 * The lesson data itself (public/lessons/*.json) is game data and is not edited. Rendered by the existing GuideParts RuleExtraSection:
 * a short answer, then steps or a table drawn from the lesson's own pitch moments, then 2 to 3 specific next pages.
 * SOURCES: the FIFA Futsal Laws of the Game (Law 12: the goalkeeper may not control the ball in their own half for more than four
 * seconds; Laws 15 and 17: kick-ins and corners taken within four seconds, opponents 5 m away; there is no offside in futsal) and the
 * U.S. Soccer small-sided standards (9v9: eight field players and a goalkeeper, offside applies), all already listed in lib/site/rules.ts.
 */
const T='/learn/soccer-terms/',D='/learn/soccer-drills/',F='/learn/soccer-formations/',R='/learn/soccer-rules/';
export const LESSON_EXAMPLES:Readonly<Record<string,RuleExtra>>={
 expf_cornercutback:{id:'corner-choices',title:'Which corner to play: read the defenders first',
  intro:'In futsal, the best corner is the one the defenders leave open. A near-post run pulls a defender in, and the ball often goes back to a teammate who waits further out: that pass back is the cutback.',
  head:['What the defenders do','Where the corner goes','Why'],
  rows:[['Nobody follows the near-post run','To the near post','The runner is free close to goal'],
   ['A defender sticks to the near-post runner','Back to the fixo, further out','The runner has pulled the defender away, so the deeper player has time to shoot or pass'],
   ['The outside defender steps out to the fixo','On to the far ala','The defender who stepped out has left the far side'],
   ['The far side is blocked too','To the taker, who has stepped back on court','Nobody marks the player who took the corner']],
  paras:['The four seconds start once the taker is ready, and defenders must stand 5 m from the corner arc. So the team agrees on the first runs before the ball is put down, and the taker only has to read one thing: did the near-post defender follow?',
   'This is the difference from the kick-in lesson, where the first receiver sets up a third player further along the touchline. A corner is right beside the goal, so every pass in the table can end in a shot with the next touch.'],
  links:[{path:T+'cutback',name:'Cutback: what the pass back from the goal line is'},{path:R+'futsal-rules',name:'Futsal rules: corners, kick-ins and the four seconds'},{path:R+'corner-kick',name:'Corner kick rule in 11v11 soccer, to compare'}]},
 expf_defendcorner:{id:'short-corner-jobs',title:'A short corner: one job for each defender',
  intro:'When the other team plays a short corner, only one defender goes to the ball. Everyone else keeps their job near the goal, because the dangerous players are still there.',
  head:['Defender','Job when the corner is short','Job when the taker runs along the goal line'],
  rows:[['Near ala','Presses the player who gets the short pass, without diving in','Stays with the ball'],
   ['Fixo','Guards the middle in front of goal','Moves to the near post with the runner'],
   ['Far ala','Stays across goal with the far attacker','Keeps the far side, even if the ball looks closer'],
   ['Front player','Stands where the pass back to the middle would go','Blocks that pass again'],
   ['Goalkeeper','Watches the ball and tells the fixo who is free','Keeps talking: the runner is behind the fixo']],
  paras:['Here is how it goes wrong. Blue plays it short and two of our players run to the ball. Blue passes across goal, and the far attacker has the far post to themselves.',
   'Defenders must start 5 m from the corner arc, so the short pass will usually arrive before anyone gets there. That is fine: the near ala’s job is to slow it down, not to win it straight away.'],
  links:[{path:T+'marking',name:'Marking: staying with your player'},{path:T+'goal-side',name:'Goal-side: where a defender stands'},{path:'/learn/quizzes/futsal-rules-quiz',name:'Futsal rules quiz'}]},
 expf_pressreturn:{id:'press-at-the-line',title:'A press at the touchline: what Blue can still do',
  intro:'A touchline press works because the line is like an extra defender: the ball carrier cannot go outside it. One player presses the ball, a second takes away the pass back inside, and Blue is left with the hard options.',
  head:['Blue tries','Who stops it','What happens'],
  rows:[['A pass back inside','Our pivot, standing in that lane','The pass is cut out, or Blue does not try it'],
   ['A dribble down the line','The presser first; if beaten, the fixo slows it from inside','The fixo delays while the presser runs back'],
   ['A long pass across to the far side','Our right ala, who has moved in but can step back out','A long pass across the court is slow, so there is time to get there'],
   ['Blue loses the ball over the touchline','Nobody: the line did it','Our kick-in, taken within four seconds']],
  paras:['The press fails when the pivot also runs at the ball. Then two of us are beside the touchline, the pass back inside is open, and Blue is through the middle with one pass.',
   'The diamond-defense lesson is about the whole team sliding across together. This one is only about two players near the ball and the one pass they must take away.'],
  links:[{path:T+'pressing',name:'Pressing: what it means'},{path:D+'pressure-and-cover-2v2',name:'Pressure and cover 2v2 drill'},{path:F+'futsal-1-2-1-diamond',name:'Futsal 1-2-1 diamond: who plays where'}]},
 expf_replacepivot:{id:'pivot-two-attacks',title:'Two attacks: the marker follows, then the marker stays',
  intro:'When the pivot comes short for the ball, look at the defender marking them. If that defender follows, run into the space behind. If that defender stays back, give the ball to the pivot.',
  steps:['First attack. Our pivot runs back towards the fixo. Blue’s last defender follows, close behind.','There is now space between Blue’s defenders and their goalkeeper. Our right ala runs into it, starting from beyond the wide defender.','The fixo passes over the top into that space. There is no offside in futsal, so the run only has to be timed with the pass.','Second attack, a few minutes later. The pivot comes short again, but this time the last defender drops back to cover the run.','Now the pivot is free between the lines. The fixo plays into their feet, and the pivot turns to face the next pass.'],
  paras:['Same movement, two different answers. The runner keeps running even when the ball goes to the pivot, because that run is what kept the last defender away.',
   'The trailing-option lesson is a counterattack, where you arrive late behind the first runners. Here the defence is already set, and you make the space yourself.'],
  links:[{path:T+'pivot',name:'Pivot: the futsal target player'},{path:T+'third-man-run',name:'Third-man run: the runner who gets the ball after the pivot'},{path:F+'futsal-3-1',name:'Futsal 3-1: the formation with one pivot'}]},
 gapf_farpostdefense:{id:'far-runner-switch',title:'Who checks the far runner, before and after a switch',
  intro:'The far-side defender’s first job is the runner across goal, not the ball. Stand goal-side of that runner, close enough to follow them, and turn your head between the ball and the runner. When the ball is switched, the two alas swap jobs.',
  head:['Where the ball is','Slows the ball','Checks the far-post runner','In the middle'],
  rows:[['On our left','Left ala','Right ala','Fixo'],['Switched to our right','Right ala','Left ala','Fixo'],['Carried wider on the right','Right ala, delaying','Left ala, still with the runner','Fixo; the goalkeeper moves across']],
  paras:['The common mistake is the right ala watching the dribbler and drifting towards the ball. One pass across goal, and the runner at the far post is alone with an open net.',
   'This is different from delay and cover, where both defenders work around the ball. Here one defender has to stay away from the ball on purpose, and that is the harder habit to learn.'],
  links:[{path:T+'far-post',name:'Far post: what it means'},{path:T+'goal-side',name:'Goal-side: between the runner and your goal'},{path:D+'recover-goal-side',name:'Recover goal-side drill'}]},
 next9_singleholder:{id:'holder-counting',title:'Count the players: why the holder needs help',
  intro:'In a 9v9 3-1-3-1, one holding midfielder plays in front of three defenders. When the team loses the ball, the central attacking midfielder drops beside the holder for a moment, then goes back up as soon as the ball is won.',
  head:['Moment','Blue attacks with','We defend with','In the middle'],
  rows:[['We have just lost the ball','Three forwards and two midfielders','Three defenders and the holder','Two Blue midfielders against one holder'],
   ['Our attacking midfielder drops','The same five','Three defenders, the holder and the attacking midfielder','Two against two'],
   ['Our centre back wins the ball','Blue runs back','The holder offers a short pass','The attacking midfielder goes higher again']],
  paras:['The numbers fit a 9v9 game: eight field players a side. A team in a 3-2-3 has two central midfielders and three forwards, so against it our back three each have a forward and the holder would be alone.',
   'The other midfielders do their own jobs. The left one slows the ball, and the right one runs back on its own side, so the attacking midfielder is the only one who can reach the middle in time.'],
  links:[{path:F+'9v9-3-1-3-1',name:'The 9v9 3-1-3-1 formation'},{path:'/learn/soccer-positions/defensive-midfielder',name:'Defensive midfielder: the holder’s job'},{path:'/tools/9v9-lineup-builder',name:'9v9 lineup builder'}]},
};
