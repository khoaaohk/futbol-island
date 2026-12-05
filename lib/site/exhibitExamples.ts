import type {RuleExtra} from './rules';
/**
 * The museum case pages' own sections (Dec 4 2026, owner-delegated decision A: "enrich each exhibit individually with checked facts").
 * One entry per case page (app/(site)/exhibits/[id]), keyed by exhibit id so scripts/gen-lastmod.cjs sees the change in that page's
 * fingerprint only. Rendered by the existing GuideParts RuleExtraSection after "The story": what the case means on a pitch today,
 * 2 to 3 checked facts about the real football history it shows, something a young player can notice or try, and 2 to 3 next pages.
 * The case data itself (lib/endgame/museum.ts, components/museum/experiences/*) is game data and is not edited.
 * SOURCES (facts used here and not already on the case): IFAB Laws of the Game (Law 2 the ball: 68-70 cm round, 410-450 g; Law 4:
 * footwear and shinguards are compulsory, shinguards covered by the socks, no jewellery, a boot lost by accident; Law 13: opponents
 * 9.15 m from a free kick, attackers 1 m from a wall of three or more since 2019; Law 17: a goal may be scored directly from a corner;
 * Law 11: the 1925 change from three to two opponents); FIFA (World Cup and Women's World Cup results, the 1970 finals: first World
 * Cup with yellow and red cards and with substitutes); Wikipedia: "Olympico goal" (Onzari, 1924), "England v Scotland (1873)",
 * "Squad number (association football)" (Premier League squad numbers and names from 1993-94).
 */
const R='/learn/soccer-rules/',T='/learn/soccer-terms/',P='/learn/soccer-positions/',F='/learn/soccer-formations/',D='/learn/soccer-drills/';
export const EXHIBIT_EXAMPLES:Readonly<Record<string,RuleExtra>>={
 'ball-curve':{id:'curve-in-a-match',title:'Curve in a real match: round the wall and straight from a corner',
  intro:'In a game, spin is how you get the ball round something in the way: a wall at a free kick, or a goalkeeper at the near post. Where the ball starts and which foot strikes it decide which way it bends.',
  head:['Set piece','What the Laws say','How curve helps'],
  rows:[['Free kick near the box','The wall must stand at least 9.15 m (10 yards) from the ball (Law 13)','The ball starts outside the end of the wall and bends back in'],
   ['Free kick with a wall of three or more','Since 2019, attackers must stay at least 1 m from that wall','The kicker cannot hide a teammate in the wall, so the curve has to do the work'],
   ['Corner kick','A goal can be scored straight from a corner (Law 17)','An inswinger bends towards the goal; the keeper has to come and catch it']],
  paras:['That last row is old history too. The Laws first allowed a goal straight from a corner in 1924, and that same year Argentina’s Cesáreo Onzari scored one against Uruguay, the Olympic champions. That is why Spanish speakers still call it a gol olímpico.',
   'Try it: a right-footed player who strikes with the inside of the foot bends the ball from right to left. Take five corners from the left side and five from the right, and notice which side makes the ball swing in towards the goal and which makes it swing away.'],
  links:[{path:T+'free-kick-wall',name:'Free kick wall: how far away it stands'},{path:R+'corner-kick',name:'Corner kick rule'},{path:'/games/soccer-free-kick-game',name:'Free kick game: bend it round the wall'}]},
 boots:{id:'boots-and-the-laws',title:'Boots and the Laws of the Game today',
  intro:'Football boots are not just a choice of style: the Laws of the Game make footwear part of every player’s compulsory kit, with the shirt, shorts, socks and shinguards (Law 4). The referee can stop a player who wears something dangerous.',
  steps:['Footwear and shinguards are compulsory, and the shinguards must be covered by the socks.',
   'All jewellery is forbidden, even taped over. Take off earrings, watches and bracelets before the game.',
   'If a boot comes off by accident, the player can keep playing but must put it back on no later than the next time the ball goes out of play. A goal scored before then still counts.',
   'Nothing a player wears may be dangerous to anyone. Studs that are broken or sharp can be checked by the referee before the game.'],
  paras:['What a young player can notice: the history in the case is about weight and grip. The old nailed leather boots were heavy, so long kicking mattered more than quick touches. Light boots with a choice of soles make it easier to turn and change pace, but only on the surface they were made for.',
   'Try it: before your next practice, check three things. Laces tied in a double knot, shinguards under the socks, and the right soles for the pitch you will play on.'],
  links:[{path:R+'futsal-rules',name:'Futsal rules: playing on a hard court'},{path:R+'referee-signals',name:'Referee signals: what the referee shows'},{path:D+'toe-taps-and-foundations',name:'Toe taps: get used to new boots with the ball'}]},
 'first-international-1872':{id:'after-1872',title:'What happened after the first international',
  intro:'The 0–0 in Glasgow was the start of international football, and the two styles in it, dribbling and passing, are still the choice every player makes on the ball today.',
  steps:['8 March 1873: the return match was played at the Kennington Oval in London, and England won 4–2.',
   '1876: Wales played their first international match, against Scotland, so three nations were now playing each other.',
   '1904: FIFA was founded in Paris to look after football between countries.'],
  paras:['England lined up with eight forwards, and most of them went after the ball. Scotland spread their players out and passed. You can see the same thing in a 7v7 game today: when five players chase the ball together, the space they leave is where the opponent passes to.',
   'Try it in your next game: when your team has the ball, count how many teammates are near it. If it is more than two, move away into space, so the ball carrier has someone to pass to. That is the Scottish idea from 1872.'],
  links:[{path:'/learn/passing-and-support',name:'Passing and support: how to be the free player'},{path:T+'give-and-go',name:'Give-and-go: pass and move in one'},{path:D+'triangle-passing',name:'Triangle passing drill'}]},
 'formations-history':{id:'why-shapes-changed',title:'Why the shapes changed: rules, then ideas',
  intro:'Formations change when the game around them changes. The biggest push came from a rule: in 1925 the offside law changed, and teams had to rebuild their defence.',
  head:['Change','When','What teams did'],
  rows:[['Offside: an attacker needed three opponents between them and the goal line','Until 1925','Two backs could play an attacker offside by stepping up together'],
   ['Offside: only two opponents needed','From 1925 (the Law still uses two today)','Forwards could stay higher, goals went up, and teams added a third defender: the WM'],
   ['Four defenders in a line','1958 World Cup','Brazil won it with a 4-2-4, and the back four spread round the world']],
  paras:['The numbers in a formation always add up to the field players: ten in 11v11, eight in 9v9, six in 7v7. So a 2-3-1 in 7v7 has the same idea as a back line, a midfield and a striker in 11v11, just with fewer players in each line.',
   'Try it: next time you watch a match, count the defenders when the other team has the ball. A team that looks like a 4-3-3 when attacking often defends as a 4-5-1, with the wingers dropping back. The shape on the team sheet is only the start.'],
  links:[{path:R+'offside',name:'Offside rule today'},{path:F+'11v11-4-4-2',name:'The 4-4-2 formation'},{path:F+'7v7-2-3-1',name:'The 7v7 2-3-1 formation'}]},
 shirts:{id:'numbers-then-and-now',title:'What the numbers meant then and what they often mean now',
  intro:'The Laws of the Game ask for colours that tell the teams, the goalkeepers and the referees apart; they say nothing about numbers. Numbers come from competition rules, and their meaning grew out of the 1928 line-up.',
  head:['Number','In the 2-3-5 of 1928','Often today (4-3-3 or 4-4-2)'],
  rows:[['1','Goalkeeper','Goalkeeper'],['2 and 3','Right back and left back','Right back and left back'],['4, 5 and 6','The three half-backs','Center backs or a holding midfielder'],
   ['7 and 11','Outside right and outside left','Wingers or wide midfielders'],['8 and 10','Inside forwards','Central midfielder and playmaker'],['9','Centre-forward','Striker']],
  paras:['From the 1993–94 season the Premier League gave each player a squad number of their own, with the name on the back. That is why a defender can wear 23 and a striker 14: the number belongs to the player, not the position.',
   'What happens when colours clash: the referee asks one team to change, and in youth games one team often puts on bibs. Try it: before kick-off, look at both teams and both goalkeepers. If you can’t tell them apart at a glance, tell your coach before the game starts.'],
  links:[{path:P+'numbers',name:'Soccer positions by number'},{path:P+'goalkeeper',name:'Goalkeeper: why the keeper wears another colour'},{path:'/tools/soccer-lineup-builder',name:'Lineup builder: put numbers on your team'}]},
 'telstar-1970':{id:'world-cup-1970',title:'The 1970 World Cup: the ball and the firsts around it',
  intro:'The Telstar was the ball of a World Cup that changed what fans saw. Mexico 1970 was shown live around the world by satellite, and it was the first World Cup where the referee could show yellow and red cards.',
  steps:['Yellow and red cards were used at a World Cup for the first time in 1970, so players and fans in any language could see a caution or a sending-off.',
   'It was also the first World Cup where teams could make substitutions during a match: two each.',
   'Brazil won it, beating Italy 4–1 in the final in Mexico City. It was Brazil’s third World Cup, so they kept the Jules Rimet trophy.'],
  paras:['The Laws still set the ball’s size: a full-size ball is 68 to 70 cm round and weighs 410 to 450 g when the game starts (Law 2). That is a size 5. Younger players use a size 3 or 4, which is smaller and lighter, so a clean strike is easier.',
   'Try it: take a ball with clear panels, like the Telstar, and kick it with no spin through the middle. Watch the panels: if they hardly turn, you hit it clean. If they spin fast, you struck it off-centre.'],
  links:[{path:'/learn/soccer-ball-size-by-age',name:'Soccer ball size by age'},{path:R+'yellow-and-red-cards',name:'Yellow and red cards'},{path:'/books/pele',name:'Pelé: the pop-up book'}]},
 'wwc-1991':{id:'since-1991',title:'Every Women’s World Cup since 1991',
  intro:'The first Women’s World Cup in 1991 started a tournament held every four years. Matches are 90 minutes now, not 80, the same as the men’s game, and the number of teams has grown from 12 to 32.',
  head:['Year','Host','Winner'],
  rows:[['1991','China','USA'],['1995','Sweden','Norway'],['1999','USA','USA'],['2003','USA','Germany'],['2007','China','Germany'],['2011','Germany','Japan'],
   ['2015','Canada','USA'],['2019','France','USA'],['2023','Australia and New Zealand','Spain']],
  paras:['The 1999 final at the Rose Bowl in California ended 0–0, and the USA beat China on penalties. Women’s football joined the Olympic Games in 1996, so since then there are two big tournaments to aim for.',
   'What a young player can notice: Michelle Akers scored ten goals in 1991 because her team kept finding her. Try it: in your next game, notice who on your team finishes best, and look for that player early when you win the ball.'],
  links:[{path:'/books/marta',name:'Marta: the pop-up book'},{path:P+'striker',name:'Striker: the player who finishes'},{path:R+'substitutions-and-game-length',name:'Game length by age: why youth games are shorter'}]},
};
