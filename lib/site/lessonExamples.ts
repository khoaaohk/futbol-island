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
};
