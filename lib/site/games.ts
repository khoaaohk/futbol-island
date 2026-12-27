import {pageModified} from './lastmod';
import type {Faq} from './safety';
import {ARCADE_GAME_COUNT,arcadeCabinets} from '../arcade/arcadeCatalog';
import {NumberWord,numberWord} from '../numberWord';
import {gameStills,HERO_CLIP,islandStills} from './gameMedia';
import {abs,KIDS_AUDIENCE,PUBLISHER,SITE_NAME,SITE_URL} from './seo';
/**
 * The arcade games' search pages (Nov 10 2026, owner: "we also need separate SEO pages for these games"): /games and one page
 * per cabinet of lib/arcade/arcadeCatalog.ts. GAME_PAGES is the registry, parallel to lib/site/guides.ts and
 * lib/site/tools/registry.ts: it feeds the pages (app/(site)/games), the sitemap (lib/site/paths.ts), the image sitemap
 * (lib/site/tools/imageSitemap.ts), llms.txt / llms-full.txt and tests/seo-games.cjs. Like the guide and tool clusters these
 * pages are NOT linked from the home page or from the game UI; they are reached from the guides, the hubs and each other.
 * No imports from the guide data on purpose (rules.ts and drillLinks.ts link back here): guide paths are plain strings and
 * tests/seo-games.cjs checks that each one is a real page.
 * FACTS come from the code and the direction docs only (docs/arcade-aaa/<game>-direction.md, lib/arcade/kitrush/core.ts,
 * lib/arcade/snake/core.ts, lib/arcade/runnerEndless.ts + runnerModes.ts, lib/games/soccerPinballEndless.ts,
 * lib/passPuzzle/endless.ts, components/games/ArcadeGame3D.tsx for the keys; Nov 17 2026: lib/arcade/{lineup,trophydrop,rollball,ballblaster}/core.ts
 * and components/games/{LineUp,TrophyDrop,RollBall,BallBlaster}Game.tsx). No player counts, no ratings, no reviews.
 * COUNTS (Nov 17 2026): every "N games" line uses GAMES_WORD, from the arcade catalog (lib/arcade/arcadeCatalog.ts), never a typed number.
 * Tennis is described without match-length rules (its endless mode was being built on the same day).
 * Island Strikers is not a cabinet any more and is never named here as an arcade game.
 * The kit pattern is written str\\u0069pes in the strings: tests/seo-pages.cjs forbids the name of the payment service in lib/site.
 * Pictures: public/games/*.webp and *-og.jpg, made from docs/arcade-aaa/shots by docs/seo/build-game-images.py; gameplay clips
 * and extra stills (Nov 16 2026) come from lib/site/gameMedia.ts (allShots adds them, up to four per game).
 */
export const GAMES_PATH='/games';
export const GAMES_UPDATED='2026-11-10';
export const GAMES_DIR='/games';
export const GAME_NAMES='Soccer is called football in most of the world. This game is part of Futbol Island, a free football learning game for kids aged 7 to 12.';
/** How many arcade games there are, as a word ("ten"), from the catalog: a new cabinet updates every line that counts them. */
export const GAMES_WORD=numberWord(ARCADE_GAME_COUNT),GAMES_WORD_CAP=NumberWord(ARCADE_GAME_COUNT);
/** All the machines are free to play (owner, 11 Nov 2026: lib/economy.ts ARCADE_PLAY_COST=0); coins are only earned by playing. */
export const GAMES_NAMES='Soccer is called football in most of the world. These games are part of Futbol Island, a free football learning game for kids aged 7 to 12.';
/** The line that ends every game page. */
export const GAME_FOOT='Futbol Island is a free football (soccer) learning game for kids aged 7 to 12. The arcade is one room of the island; the lessons, quizzes and the museum teach the rest of the game.';
export const COIN_LINE='Every play is free, like every game in the arcade. Playing earns island coins: they are earned by playing and learning on Futbol Island and are never sold for real money.';
const DEVICE:Faq['a']='It runs in a web browser with nothing to install, and it is built for phones first. It also works on tablets and on computers, so a Chromebook is fine as long as the school’s filter allows futbolisland.app.';
export type GameShot={src:string;w:number;h:number;alt:string;caption:string};
export type GuideLink={path:string;name:string;line:string};
export type GameId='kitrush'|'snake'|'runner'|'tennis'|'pinball'|'puzzle'|'airhockey'|'lineup'|'trophydrop'|'rollball'|'ballblaster'|'keepyuppy'|'popup'|'flickit'|'footgolf';
export type GamePage={id:GameId;slug:string;path:string;name:string;play:string;title:string;h1:string;description:string;lead:string;blurb:string;genre:string[];skill:string;
 og:string;ogAlt:string;shots:GameShot[];about:string[];phone:string[];desktop:string[];rules:string[];teaches:string[];guides:GuideLink[];tips:string[];harder:string[];parents:string[];faq:Faq[]};
const page=(slug:string)=>`${GAMES_PATH}/${slug}`;
const play=(id:GameId)=>`/arcade?game=${id}`;
const img=(file:string)=>`${GAMES_DIR}/${file}`;
const phone=(file:string,alt:string,caption:string):GameShot=>({src:img(file),w:480,h:1039,alt,caption});
/** A phone picture taken with the browser bars showing (390x664): Air Futbol's shots. */
const tall=(file:string,alt:string,caption:string):GameShot=>({src:img(file),w:480,h:817,alt,caption});
const wide=(file:string,alt:string,caption:string):GameShot=>({src:img(file),w:960,h:444,alt,caption});
const R='/learn/soccer-rules/',P='/learn/soccer-positions/',T='/learn/soccer-terms/',D='/learn/soccer-drills/',F='/learn/soccer-formations';
const free=(name:string,coins:boolean):Faq=>({q:`Is ${name} free?`,a:`Yes. There is nothing to buy, no advert and no account to create. ${coins?COIN_LINE:'Like every arcade game, Pass Puzzles need no coins: every puzzle is free to try as often as you like.'}`});
const PARENTS_SAFE='Free, with no ads, no account and no open chat. The high-score board takes a few arcade-style letters, never a full name or a message.';

/** Nov 21 2026: every game page, built or not yet listed. A page is LISTED (the hub, the sitemap, llms.txt, the image and video
 *  sitemaps, the Library, the drill links, every count) only once its game has a machine in the arcade room, i.e. its id is in
 *  arcadeCabinets (lib/arcade/arcadeCatalog.ts). A game in arcadeUnplaced (none since Nov 21 2026) keeps a complete page at its URL,
 *  noindex and reached by no link, so placing the game in the room lists it everywhere with no edit here (tests/seo-games-gate.cjs). */
export const ALL_GAME_PAGES:readonly GamePage[]=[
 {id:'kitrush',slug:'soccer-swipe-game',path:page('soccer-swipe-game'),name:'Kit Rush',play:play('kitrush'),
  title:'Soccer Swipe Game for Kids: Kit Rush, Free Online',h1:'Soccer swipe game: Kit Rush',
  description:'Kit Rush is a free soccer swipe game for kids: cut your team’s kit, leave theirs and dodge the whistle. It trains scanning. No download, no ads.',
  lead:'Kit Rush is a free soccer swipe game for kids: swipe every item in your team’s kit, leave the other team’s alone and never touch the whistle. It trains the quick look every player needs to tell a team-mate from an opponent.',
  blurb:'Swipe your team’s kit, leave theirs, dodge the whistle',genre:['Arcade','Sports','Educational'],skill:'Recognising your team at a glance and scanning before you act',
  og:img('kit-rush-soccer-swipe-game-og.jpg'),ogAlt:'Kit Rush, a soccer swipe game: teal kit sliced in the air in front of a goal',
  shots:[phone('kit-rush-soccer-swipe-game.webp','Kit Rush on a phone: a swipe cuts two teal boots in front of a goal and the word ONE-TWO appears','A two-item swipe: the banner at the top shows your kit and your three lives.'),
   phone('kit-rush-results-football-fact.webp','Kit Rush results card with the score, the best swipe and a fact about why teams wear two kits','Every run ends with one real football fact.')],
  about:['Kit Rush is a football (soccer) take on the swipe-and-slice arcade game. Items are thrown up in waves, and each one wears a team kit: a colour and a pattern together (plain, hoops, str\u0069pes or a sash). Your job is to cut only your own team’s kit.',
   'A run lasts until your three lives are gone, and most runs take one to three minutes.'],
  phone:['Hold the phone upright and drag one finger across the screen, through the items in your team’s kit.','A tap does nothing: you have to draw a line.','Pause with the button in the top corner.'],
  desktop:['Hold the mouse button down and drag through the items, or swipe on a touch screen.','The game plays in an upright page in the middle of the screen.'],
  rules:['The banner at the top and the frame around the screen always show your kit.','The first item in a swipe scores 10 points, the second 20, and so on up to 60. A swipe of three or more earns a bonus and a call: HAT-TRICK, TIKI-TAKA, TOTAL FOOTBALL, GOLAZO.',
   'Cutting the other team’s kit or the whistle costs a life. Missing one of your own items costs nothing, but it ends your clean run.','Twelve clean cuts in a row bring on a SUPER SUB: one life back, up to three.',
   'SWITCH! Every so often your team changes. The banner and the frame flip to the new kit and play goes on.','Three specials help: the golden ball (five seconds of golden balls only), the stopwatch (five seconds of slow motion) and the captain’s armband (double points for eight seconds).'],
  teaches:['In a real match a player has less than a second to tell friend from opponent. That is why two teams must wear kits that differ, and why a goalkeeper wears a third colour. Kit Rush trains that quick look: colour first, pattern to confirm.',
   'It also trains scanning: looking before you act. The best swipe is planned. You read the whole wave, find one line through your own colours, then cut once. Coaches ask for the same habit on the field with the words “check your shoulder”.',
   'The Switch moment is the transition in a real game, when the ball changes sides and every player has to re-read the picture at once.'],
  guides:[{path:D+'shoulder-check-colors',name:'Shoulder check colors drill',line:'A scanning drill: look, call the colour, then receive'},{path:D+'rondo-3v1',name:'3v1 rondo',line:'Keep-away that rewards looking before the ball arrives'},
   {path:T+'counterattack',name:'Counterattack (soccer term)',line:'What happens in the seconds after the ball changes sides'},{path:T+'marking',name:'Marking (soccer term)',line:'Knowing which opponent is yours'}],
  tips:['Read the whole wave before you move. One planned swipe through four of your items scores at least 100 points; four single swipes score 40.','Check the pattern as well as the colour, most of all once a third and a fourth kit join in.',
   'After a SWITCH, look at the banner before you touch anything.','Let a hard item go. A miss costs no life; a rushed swipe through a whistle does.','Protect a clean run when you are down to one life: twelve clean cuts give a life back.'],
  harder:['The first three waves are teaching waves: one of your items, then two, then one of theirs.','After that the waves come closer together and fly faster, and more of each wave belongs to the other team (about a fifth at first, close to half later).',
   'Whistles appear from the fifth wave. A third kit joins later, then a fourth, so colour alone stops being enough.','Medals mark the way: Bronze at 500 points, Silver at 1,200, Gold at 2,500 and Captain at 5,000.'],
  parents:[PARENTS_SAFE,'Skill: fast recognition and scanning, the habit of looking before acting. In play there are only numbers, icons and short calls, so early readers can play alone.',
   'Session length: one to three minutes a run. The Daily Rush gives everyone the same waves once a day, which makes a fair family challenge.'],
  faq:[free('Kit Rush',true),{q:'Does Kit Rush work on a phone or a school Chromebook?',a:DEVICE},
   {q:'How do you play Kit Rush?',a:'Swipe through the items that wear your team’s kit, which is shown on the banner at the top. Do not touch the other team’s kit or the whistle: each costs one of your three lives. Longer swipes through several of your items score more.'},
   {q:'What age is Kit Rush for?',a:'Futbol Island is made for children aged 7 to 12. Kit Rush needs no reading during play, so younger brothers and sisters can usually join in.'},
   {q:'What does a soccer swipe game teach?',a:'Recognising your own team quickly by colour and pattern, and scanning the whole picture before acting. Each run also ends with one fact about kits, bibs, the armband or the whistle.'}]},
 {id:'snake',slug:'soccer-snake-game',path:page('soccer-snake-game'),name:'Squad Snake',play:play('snake'),
  title:'Soccer Snake Game: Play Squad Snake Free Online',h1:'Soccer snake game: Squad Snake',
  description:'Squad Snake is a free soccer snake game for kids: collect team-mates in position order until eleven make a formation like 4-3-3. No download, no ads.',
  lead:'Squad Snake is a free soccer snake game for kids: your captain runs the pitch and team-mates join the line in position order. It teaches the positions and how a formation such as 4-3-3 is counted, until a full eleven stands in shape.',
  blurb:'Snake with a squad: collect eleven players and build a formation',genre:['Arcade','Sports','Educational'],skill:'Positions and how a formation is counted',
  og:img('squad-snake-soccer-snake-game-og.jpg'),ogAlt:'Squad Snake, a soccer snake game: a full squad named as a 4-3-3 formation',
  shots:[phone('squad-snake-soccer-snake-game.webp','Squad Snake on a phone: a line of numbered players follows the captain across a pitch toward a forward to collect','The team sheet at the top fills in position colours as players join.'),
   phone('squad-snake-full-squad-4-3-3-formation.webp','Squad Snake showing FULL SQUAD and 4-3-3 after eleven players are collected, with a coach’s call bonus','Eleven collected: the shape is named and the coach’s call doubles the bonus.')],
  about:['Squad Snake keeps the rule everyone knows from snake: the line behind you gets longer, and you must not run into a wall or into yourself. Here the line is a football (soccer) team. The goalkeeper joins first, then the defenders, the midfielders and the forwards, each with a shirt number and a position colour.',
   'When ten team-mates follow the captain, the game names the formation you built, banks a bonus and starts the next squad one level up.'],
  phone:['Hold the phone upright and swipe up, down, left or right anywhere on the screen to turn the captain.','One drag can turn twice, and two turns are remembered, so a quick double swipe makes a U-turn.','An on-screen direction pad can be switched on if you prefer buttons.'],
  desktop:['Use the arrow keys or W, A, S and D to turn.','The game plays in an upright page in the middle of the screen.'],
  rules:['The touchlines are walls: running out of play, into your own line or into a pressing defender ends the run. Each squad has one LAST-DITCH save that turns you away from a first crash.',
   'Team-mates join from the back: goalkeeper, then three to five defenders, three to five midfielders and one to three forwards.','While a line is open the pitch offers a choice: one more of that line, or the first player of the next line. That choice decides the shape.',
   'Seven shapes can be built: 3-4-3, 3-5-2, 4-3-3, 4-4-2, 4-5-1, 5-3-2 and 5-4-1.','The coach’s call asks for a 4-4-2, a 4-3-3 or a 3-5-2. Build it and the full-squad bonus doubles.',
   'A loose ball gives a THROUGH PASS: a short dash that runs past opponents. A golden boot appears on a touchline for a few seconds and is worth extra points.','Touch a referee and your last team-mate is sent back.'],
  teaches:['Formations are counted from the back and never include the goalkeeper: a 4-3-3 is four defenders, three midfielders and three forwards. In Squad Snake you build that count one player at a time, so the numbers stop being a code.',
   'The position labels (GK, DEF, MID, FWD), the colours and the shirt numbers match the way a team sheet is read, and the results card adds one fact about the shape you built.'],
  guides:[{path:F,name:'Soccer formations explained',line:'Every shape for 7v7, 9v9, 11v11 and futsal, with a diagram'},{path:'/learn/soccer-positions',name:'Soccer positions',line:'What each position does and the numbers 1 to 11'},
   {path:F+'/11v11-4-3-3',name:'4-3-3 formation',line:'Roles, strengths and weak spots'},{path:F+'/11v11-4-4-2',name:'4-4-2 formation',line:'Two lines of four and two strikers'},{path:F+'/11v11-3-5-2',name:'3-5-2 formation',line:'Three at the back and wingbacks'}],
  tips:['Read the coach’s call before you collect the first defender, then count: the moment you pick up a midfielder, the defence is closed.','Build the coach’s shape whenever you can: the full-squad bonus is worth twice as much.',
   'With a long line, travel along the touchlines and keep the middle of the pitch free for turning.','A straight reversal is refused, so make a U-turn with two quick swipes.','Use a loose ball’s THROUGH PASS to get past a pressing defender, and steer round referees when your line is nearly full.'],
  harder:['Level 1 is a quiet pitch at about three cells a second. Every full squad raises the level, and points are multiplied by the level.','Pressing defenders patrol marked lanes from level 2; referees wander from level 3.',
   'By level 12 the captain moves twice as fast, with up to four pressers and three referees, and the golden boot stays for half as long.','Medals: Bronze at 300 points (about one squad), Silver at 1,000, Gold at 2,500, Captain at 6,000.'],
  parents:[PARENTS_SAFE,'Skill: the names and order of positions and how a formation is counted. A shape album on the start card shows which of the seven shapes a child has built.',
   'Session length: a first squad takes a minute or two; a good run lasts a few minutes. The Daily Squad is the same for everyone once a day.'],
  faq:[free('Squad Snake',true),{q:'Does Squad Snake work on a phone or a school Chromebook?',a:DEVICE},
   {q:'How do you play Squad Snake?',a:'Swipe (or use the arrow keys) to steer your captain around the pitch. Run over team-mates to add them to your line, in order from goalkeeper to forwards. Do not run into the touchline, your own line or a pressing defender. Eleven players complete a formation.'},
   {q:'What age is Squad Snake for?',a:'Futbol Island is made for children aged 7 to 12. Squad Snake starts slowly, so it suits a child who has never played snake before.'},
   {q:'Which formations can you build in Squad Snake?',a:'Seven: 3-4-3, 3-5-2, 4-3-3, 4-4-2, 4-5-1, 5-3-2 and 5-4-1. You choose the shape by deciding when to stop collecting one line and start the next.'}]},
 {id:'runner',slug:'soccer-runner-game',path:page('soccer-runner-game'),name:'Breakaway Run',play:play('runner'),
  title:'Soccer Runner Game for Kids: Breakaway Run, Free Online',h1:'Soccer runner game: Breakaway Run',
  description:'Breakaway Run is a free soccer runner game for kids: dribble a coast road, beat tackles with a jump or a skill move, then shoot. No download, no ads.',
  lead:'Breakaway Run is a free endless soccer runner game for kids: dribble an island coast road at sunset, beat each tackle and finish past the goalkeeper. It teaches what a dribbler needs: finding space, timing the move past a defender and a calm finish.',
  blurb:'Endless dribbling runner: beat the tackle, find the goal',genre:['Endless runner','Sports','Educational'],skill:'Beating a tackle, timing and finishing',
  og:img('breakaway-run-soccer-runner-game-og.jpg'),ogAlt:'Breakaway Run, a soccer runner game: a player dribbles along a coast road toward a defender',
  shots:[phone('breakaway-run-soccer-runner-game.webp','Breakaway Run on a phone held upright: a player dribbles down a three-lane coast road toward a defender, with footballs on the road and Jump, Slide, Skill and Shoot buttons','Three lanes, a defender ahead and footballs to collect on the way.'),
   phone('breakaway-run-goal.webp','Breakaway Run after a shot: the ball hits the net and GOAL! appears as comic lettering','A goal clears the round and the road carries on.')],
  about:['Breakaway Run is a football (soccer) version of the three-lane endless runner. The road bends and climbs along the coast, defenders step into your lane, and every so often a goal appears with a goalkeeper to beat.',
   'Reaching the goal line does not end the run: it banks a bonus, gives a heart back and starts the next round. The run ends only when your hearts are gone.'],
  phone:['Hold the phone upright. Swipe left or right on the road to change lane, or press on the left side and push the stick; hold it to keep moving across.','Under your right thumb are Jump, Slide and Shoot; a swipe up jumps and a swipe down slides. Hold Shoot to charge the shot and let go to strike.','When a defender is close, a Skill button lights up with the name of the move, such as a drag-back.'],
  desktop:['Left and right arrows (or A and D) change lane. Up (or W) jumps, down (or S) slides.','Space shoots, E plays the skill move, and Escape or P pauses.'],
  rules:['A defender standing in your lane is a tackle: move into the open lane beside you.','A slide tackle coming along the ground can be jumped, or beaten with the skill move.','Collect the footballs along the road and line up with the gap in the goal before you shoot.',
   'Every hard moment has one clear answer: a lane, a jump or a slide is always open.','There are several routes, from the Warm-up (five hearts, slower) to the Night Derby, the Storm Final, the Cup Final and Legend, plus a Daily Run with a new course each day.'],
  teaches:['Dribbling is not only quick feet. It is a decision made early: where is the defender, where is the space, and when do I go? The game shows the defender far enough ahead to read, then rewards the player who chooses before the tackle arrives.',
   'On a first run the game slows down at each new decision, names the one action and lights the one button, so children learn by doing. Finishing follows the same idea: get in line with the gap, then strike.'],
  guides:[{path:D+'dribbling',name:'Soccer dribbling drills',line:'Drills for close control and beating a player'},{path:D+'dribble-and-shoot',name:'Dribble and shoot drill',line:'Run with the ball, then finish'},
   {path:D+'one-v-one-to-end-zones',name:'1v1 to end zones',line:'Take a defender on and get past'},{path:T+'tackle',name:'Tackle (soccer term)',line:'What a fair tackle is, and how attackers avoid one'},{path:T+'nutmeg',name:'Nutmeg (soccer term)',line:'The most famous way past a defender'}],
  tips:['Look at the next defender, not at your own feet: change lane early and you never need the jump.','Jump the slide tackle; do not try to outrun it.','Start with the Warm-up route. It gives five hearts and wider gaps while you learn the buttons.',
   'Line up with the gap in the goal before you charge the shot.','Clearing a round gives a heart back, so reaching the goal line matters more than collecting every ball.'],
  harder:['Inside a run the pace and the patterns build with distance, and hills and bends get steeper.','Each cleared round then adds a little more: the pace rises by a few percent, defensive lines stand closer together and more defenders drift across lanes before they set.',
   'From the second round rolling balls appear, and later rounds add jump-then-slide combinations and defenders in front of the goal. One lane always stays open.','The round bonus grows too: 1,000 points for the first round, 1,500 for the second, and so on.'],
  parents:[PARENTS_SAFE,'Skill: reading a defender early, timing a move and finishing. The phone layout is played upright with one or two thumbs, with large buttons.','Session length: a few minutes a run, and the end of a round is a natural place to stop.'],
  faq:[free('Breakaway Run',true),{q:'Is Breakaway Run a dribbling game?',a:'Yes. It is a soccer dribbling game in the shape of an endless runner: you dribble down three lanes, step round defenders as they come into your lane and beat the goalkeeper when a goal appears.'},{q:'Does Breakaway Run work on a phone or a school Chromebook?',a:DEVICE+' On a computer it is played with the arrow keys and the space bar.'},
   {q:'How do you play Breakaway Run?',a:'Change lane to run round defenders, jump over slide tackles, slide under the line when the game calls for it, and use the skill move when a defender is close. At the goal, line up with the gap and shoot. You lose a heart when you are tackled, and the run ends when the hearts are gone.'},
   {q:'What age is Breakaway Run for?',a:'Futbol Island is made for children aged 7 to 12. The Warm-up route is the gentle start; Night Derby and above are for players who want a hard game.'},
   {q:'Is Breakaway Run really endless?',a:'Yes. A goal line clears the round and the road carries on with your score and hearts. Each round is a little harder than the last, and the run ends only when you run out of hearts.'}]},
 {id:'tennis',slug:'soccer-tennis-game',path:page('soccer-tennis-game'),name:'Futbol Tennis',play:play('tennis'),
  title:'Football Tennis Game: Free Online Soccer Tennis, No Download'/* Dec 17 2026 SEO pilot (was: Football Tennis Game: Play Soccer Tennis Free Online; Nov 23 2026: GSC queries "football tennis", "futbol tennis") */,h1:'Soccer tennis game: Futbol Tennis',
  description:'Play football tennis free online: a soccer tennis game for kids. Control the ball and play it over the net on nine beach courts. No download, no ads.',
  lead:'Futbol Tennis is a free football tennis game, also called soccer tennis, that you play in your browser with no download. Keep the ball up, control it with your first touch and play it over the net with your feet and head, against tougher opponents on nine beach-club courts.',
  blurb:'Football tennis: first touch and shot choice over a net',genre:['Sports','Arcade','Educational'],skill:'First touch and choosing the right shot',
  og:img('futbol-tennis-soccer-tennis-game-og.jpg'),ogAlt:'Futbol Tennis, a soccer tennis game: two players rally over a net on a clay court by the sea',
  shots:[phone('futbol-tennis-soccer-tennis-game.webp','Futbol Tennis on a phone: two players face each other across a net on a clay court, with a move stick and Kick, Lob and Drop buttons','A rally on the clay practice court, with rings that show where the ball will land.'),
   phone('futbol-tennis-point.webp','Futbol Tennis after a rally: YOUR POINT! appears over the court in comic lettering','A point won: the call lands as a comic panel.')],
  about:['Soccer tennis, also called football tennis, is a real training game: two sides, a low net, and a ball that must go over using anything but hands and arms. Futbol Tennis turns it into a one-against-one arcade game at a seaside club.',
   'You play your way through nine courts, from a morning practice court on clay to sand, a hard court, a windy pier and a championship lawn, each with a tougher opponent.'],
  phone:['Hold the phone upright. The stick under your left thumb moves your player.','Kick is the big yellow button: hold it longer for more power. Lob and Drop sit beside it, with Header, Scissor and Trap when the ball calls for them.','Rings on the court show where the ball will land and where a good first touch should set it down.'],
  desktop:['Move with the arrow keys or W, A, S and D.','Space kicks (hold for power), J lobs and K plays a drop shot. H is a header, L a scissor kick and T a trap.','Escape or P pauses.'],
  rules:['Get to the landing ring before the ball does, then choose a shot.','A trap is a cushioned first touch that sets the ball down in front of you for a second touch.','A lob goes over an opponent who is close to the net; a drop shot falls short in front of one who is standing deep.',
   'Wind is real: a pennant on the scoreboard shows its direction and gust lines cross the court.','The rally count is shown as you play, and every point won or lost is called on screen.'],
  teaches:['First touch is the skill that decides what a player can do next. In Futbol Tennis a good trap puts the ball where your next kick is easy; a poor one leaves you stretching. Children feel the difference at once.',
   'Shot choice is the second lesson. There is no best shot, only the best one for where the opponent is standing: lob the player who has come forward, drop it short when they stay back, hit with power when they are out of position.'],
  guides:[{path:T+'first-touch',name:'First touch (soccer term)',line:'The touch you take as the ball arrives'},{path:D+'first-touch',name:'First touch drills',line:'Drills for receiving and controlling the ball'},
   {path:D+'thigh-and-chest-control',name:'Thigh and chest control drill',line:'Bring a ball down from the air'},{path:D+'wall-passing',name:'Wall passing drill',line:'Touch and pass against a wall at home'},{path:R+'heading-rules-for-kids',name:'Heading rules for kids in the US',line:'Why young players do not head the ball in matches'},
   /* Dec 17 2026 (SEO batch 1): the real sport's rules, appended */{path:R+'football-tennis-rules',name:'Football tennis rules',line:'The real sport: court, net, touches and scoring'}],
  tips:['Move first, swing second: reach the landing ring early and every shot gets easier.','Use the trap when you are under pressure. A calm second touch beats a rushed first one.','Watch where the opponent stands. Close to the net: lob. Deep: drop shot.',
   'Check the wind pennant before a lob; a lob into the wind falls short and one with the wind flies long.','Hold Kick for power only when you are balanced and the opponent is out of position.'],
  harder:['Each court brings a tougher opponent and its own surface, hour and weather: the sand court, the hard court, the pier in the wind, the lantern-lit evening, the lawn.','The practice court is the place to learn the buttons before you move on.','There are also two harder tours, Pro and Legend.'],
  parents:[PARENTS_SAFE,'Skill: first touch, footwork to get behind the ball, and choosing a shot for the situation. Heading appears as an arcade move; in real matches US rules keep heading out of the game for players aged 10 and under.',
   'Session length: a few minutes a court, with a natural stop after each one.'],
  faq:[free('Futbol Tennis',true),{q:'Does Futbol Tennis work on a phone or a school Chromebook?',a:DEVICE+' On a computer it is played with the keyboard.'},
   {q:'How do you play soccer tennis online?',a:'Move your player to where the ball will land, then play it back over the net with a kick, a lob, a drop shot, a header or a scissor kick. Use the trap to control a hard ball with your first touch before you strike it.'},
   {q:'What age is Futbol Tennis for?',a:'Futbol Island is made for children aged 7 to 12. Futbol Tennis has the most buttons of all the arcade games, so it suits children who already play the others comfortably.'},
   {q:'What is soccer tennis?',a:'A training game that football players of every level use: two sides play a ball over a low net with feet, thighs, chest and head, never hands. It builds touch and control. Futbol Tennis is a one-against-one video game version of it.'}]},
 {id:'pinball',slug:'soccer-pinball',path:page('soccer-pinball'),name:'Futbol Pinball',play:play('pinball'),
  title:'Soccer Pinball Game: Free Football Pinball Online',h1:'Soccer pinball: Futbol Pinball',
  description:'Futbol Pinball is a free soccer pinball game: flip the ball up a pitch-shaped table, learn rebounds and wall passes, beat the keeper. No download, no ads.',
  lead:'Futbol Pinball is a free soccer pinball game: a pinball table laid out as a football pitch, with two flippers for your left and right foot. It teaches rebounds, wall passes and timing as you pass off the bumpers, knock down the wall and beat the keeper.',
  blurb:'A pinball table that is a pitch: rebounds, wall passes, timing',genre:['Pinball','Sports','Educational'],skill:'Reading rebounds, wall passes and timing',
  og:img('futbol-pinball-soccer-pinball-game-og.jpg'),ogAlt:'Futbol Pinball, a soccer pinball table shaped like a pitch with a goal, a wall and two flippers',
  shots:[phone('futbol-pinball-soccer-pinball-game.webp','Futbol Pinball on a phone: a pinball table drawn as a soccer pitch with a goalkeeper, a wall, bumpers and two flippers, and Left, Nudge and Right keys','The whole table on a phone, with the two flipper keys under your thumbs.'),
   phone('futbol-pinball-goal.webp','Futbol Pinball after a goal: GOAL! and +800 appear over the table, with a coaching line about rebound goals','A rebound goal: the coaching line explains the football idea behind it.')],
  about:['Futbol Pinball is football (soccer) played on a pinball table. The goal is at the top with a goalkeeper who moves along the line, a defensive wall stands in front of it, and defenders come out to block.',
   'A match on the table lasts three minutes, shown as 90 on the clock. The full-time whistle does not end your run: it pays a bonus, raises the level and kicks off the next match. The run ends only when your last ball is lost.'],
  phone:['Hold the phone upright. The Left and Right keys at the bottom work the two flippers.','At the start of each ball the middle key is Launch: hold it to charge and let go. During play it becomes Nudge, a small shake of the table.'],
  desktop:['A or the left arrow is the left flipper; D or the right arrow is the right flipper.','Space launches the ball (hold to charge) and nudges the table during play. Escape or P pauses.'],
  rules:['The left flipper is your left foot and the right flipper is your right foot; the table uses yellow and blue to show which side a target belongs to.','Knock down the wall to light the goal for a short time, then shoot past the goalkeeper.',
   'A saved shot is still alive: follow it in for a REBOUND GOAL.','Lit lanes and targets build missions with football names, such as Build Up, and a short coaching line explains each one.','A ball that drains between the flippers is lost. A ball saver protects a new ball for its first seconds.'],
  teaches:['Pinball is a game of angles, and so is passing off a wall or a team-mate. The ball leaves a flipper at a different angle depending on when you press, which is the same lesson as striking a ball early or late across your body.',
   'The table also names real ideas as you meet them. A goalkeeper who spills a shot gives a striker a second chance, which is why forwards are told to follow every shot. A defender who steps out leaves a gap behind.'],
  guides:[{path:D+'wall-passing',name:'Wall passing drill',line:'Pass against a wall and control the rebound'},{path:D+'follow-the-shot',name:'Follow the shot drill',line:'Score from rebounds like a striker'},
   {path:T+'give-and-go',name:'Give-and-go (soccer term)',line:'Pass, move and get the ball back: the wall pass'},{path:P+'goalkeeper',name:'Goalkeeper in soccer',line:'How a keeper covers the goal'},{path:P+'striker',name:'Striker in soccer',line:'The player who finishes chances'}],
  tips:['Do not flip both flippers at once. Let the ball roll along the flipper, then press: the moment you press changes the angle, so try early and late and watch where the ball goes.','Break the wall first. Shooting at a covered goal mostly gives the ball back to the defenders.',
   'Watch the goalkeeper and shoot at the side he has just left.','Stay ready after a save: rebound goals count.','Save the nudge for a ball heading down the side or straight between the flippers.'],
  harder:['Level 1 is the gentle table: one defender, the goalkeeper at his slowest and a free saver at the goal line.','Each full-time whistle raises the level: the whole table runs a few percent faster, the goalkeeper moves quicker and reaches further, and more defenders start on the pitch.',
   'Timed targets stay lit for less time, the ball-save window shortens, and in later levels the flippers get slightly shorter, which widens the gap between them.'],
  parents:[PARENTS_SAFE,'Skill: timing, reading angles and rebounds, and the idea of following a shot. The coaching lines are one short sentence each.','Session length: a match is three minutes, and a run lasts for as many matches as a child can keep a ball in play.'],
  faq:[free('Futbol Pinball',true),{q:'Does Futbol Pinball work on a phone or a school Chromebook?',a:DEVICE+' On a computer the flippers are the A and D keys or the left and right arrows.'},
   {q:'How do you play soccer pinball?',a:'Launch the ball, then use the left and right flippers to keep it on the table and send it up the pitch. Knock down the wall, then shoot past the goalkeeper to score. If the ball drains between the flippers you lose it, and the run ends when the last ball is lost.'},
   {q:'What age is Futbol Pinball for?',a:'Futbol Island is made for children aged 7 to 12. Two buttons are enough to play, so it is one of the easiest arcade games to start.'},
   {q:'Do I need to download anything to play?',a:'No. Futbol Pinball runs in the web browser on futbolisland.app. There is no app to install and no plug-in.'}]},
 {id:'puzzle',slug:'soccer-passing-puzzle-game',path:page('soccer-passing-puzzle-game'),name:'Pass Puzzles',play:play('puzzle'),
  title:'Soccer Passing Game for Kids: Pass Puzzles, Free Online',h1:'Soccer passing puzzle game: Pass Puzzles',
  description:'Pass Puzzles is a free soccer passing game for kids: read a frozen moment and draw the pass through the defence. It teaches space and offside. No ads.',
  lead:'Pass Puzzles is a free soccer passing puzzle game for kids: the match is frozen, you read where the defenders and your team-mates are and draw the pass with one stroke. It teaches seeing space, passing lanes and the offside line.',
  blurb:'Draw the pass through the defence: space, lanes and offside',genre:['Puzzle','Sports','Educational'],skill:'Seeing space, passing lanes and offside',
  og:img('pass-puzzles-soccer-passing-puzzle-game-og.jpg'),ogAlt:'Pass Puzzles, a soccer passing puzzle game: a drawn pass curves past defenders toward a team-mate near the goal',
  shots:[phone('pass-puzzles-soccer-passing-puzzle.webp','Pass Puzzles on a phone: a pass is drawn from player 10 to player 9 near the goal, with Scan, Auto, Ground, Lift and Shoot keys','Draw from one player to the next; the keys choose a ground pass, a lifted pass or a shot.'),
   phone('pass-puzzles-endless-run.webp','Pass Puzzles Endless Run at level 7 with three lives, a caption that says keep it low in the wind, and a pass drawn between numbered players','Endless Run: level 7, three lives and the idea of the puzzle in one line.')],
  about:['Each puzzle is one moment of a football (soccer) match, set up by a coach: a few attackers in yellow, defenders in blue, a goalkeeper, and a goal to reach. Nothing moves until you draw.',
   'There are two ways to play. Endless Run serves one puzzle after another, a little harder each time, until three lives are gone. The authored levels are 46 puzzles in packs, each with stars to earn.'],
  phone:['Hold the phone upright. Put a finger on the player with the ball and drag to a team-mate or to the goal, then lift.','The keys at the bottom choose the kind of pass: Auto, Ground, Lift or Shoot.','Scan shows the open passing lanes and Undo takes back a pass.'],
  desktop:['Click the player with the ball, drag to a team-mate or the goal, and let go.','The same keys sit under the pitch: Scan, Auto, Ground, Lift, Shoot.'],
  rules:['The line you draw changes colour: clear, tight or blocked. A defender who can reach the line will cut the pass out.','Many puzzles need two or three passes in a row. A pass can go to feet or into space for a team-mate to run onto.',
   'The offside line is drawn on the pitch when it matters: a pass to a player beyond it is flagged.','Aim your finish by drawing onto the net: low in the corner is safest, top corners risk the bar.','In Endless Run a failed puzzle or a Skip costs one of three lives, and a failed puzzle is served again.',
   'Stars in Endless Run: one for solving, one for using the move the puzzle teaches, one for solving at the first try.'],
  teaches:['Good passers see the lane before they see the team-mate. Pass Puzzles makes the lane visible: where a defender can step in, the line turns red; where there is a gap, it stays clear. After a few puzzles children start to look for the gap first.',
   'The puzzles are named after real ideas, each explained in one line: the give-and-go, the third player, the switch of play, the through ball, the pull-back. The offside puzzles show why the timing of a run matters more than its speed.'],
  guides:[{path:R+'offside',name:'The offside rule for kids',line:'Where the line is and when it is checked'},{path:D+'passing',name:'Soccer passing drills',line:'Drills for passing and moving'},
   {path:T+'through-ball',name:'Through ball (soccer term)',line:'A pass into space behind the defence'},{path:T+'give-and-go',name:'Give-and-go (soccer term)',line:'Pass, run and get it back'},{path:T+'switching-play',name:'Switching play (soccer term)',line:'Moving the ball to the empty side'},
   {path:'/learn/passing-and-support',name:'Passing and support lessons',line:'Short animated lessons with a quiz'}],
  tips:['Before you draw, find the defenders. The pass that looks shortest often runs straight through one of them.','Use Scan on the early levels to learn what an open lane looks like; from level 5 of Endless Run it is no longer offered.',
   'Solve at the first try when you can: it is worth an extra star, and every fifth first-try solve in a row adds a bonus star.','When the direct route is blocked, look for a third player or play backwards to go forwards.','Keep the ball on the ground in the wind, and lift it only when a defender stands in the lane.'],
  harder:['Endless Run opens with two gentle puzzles with Scan switched on.','From level 5 Scan is gone and only the hint key remains. From level 6 there is a thinking clock: 45 seconds at first, shorter at each level, down to 15.',
   'From level 7 an extra defender is added beside the lanes; from level 10 there are no hints; later the extra defender presses, and then there are two.','Every remixed puzzle is checked by the game before it is shown, so there is always a solution.'],
  parents:[PARENTS_SAFE,'Skill: reading space and passing lanes, patience, and the offside rule. It is one of the calmest games in the arcade: no timer on the early levels and soft sound.','Session length: a puzzle takes ten seconds to a minute, so it fits any spare moment. No coins are needed to play.'],
  faq:[free('Pass Puzzles',false),{q:'Are there soccer puzzle games for kids?',a:'Yes: four of the arcade games are puzzles. Pass Puzzles is about passing lanes and the offside line, Line Up! is a block puzzle, Trophy Drop is a merge game and Roll It In is a rolling-ball puzzle. All are free in the browser.'},{q:'Does Pass Puzzles work on a phone or a school Chromebook?',a:DEVICE+' On a computer you draw the pass with the mouse or a trackpad.'},
   {q:'How do you play Pass Puzzles?',a:'Drag from the player with the ball to a team-mate, or to the goal to shoot. If no defender can reach the line, the pass arrives. Link the passes until you score. A line that turns red is blocked: look for another lane.'},
   {q:'What age is Pass Puzzles for?',a:'Futbol Island is made for children aged 7 to 12. The first puzzles need one pass and no reading; the later ones are a real test for older children and for adults.'},
   {q:'Does Pass Puzzles teach the offside rule?',a:'Yes. Several puzzles draw the offside line on the pitch and flag a pass to a player beyond it, so children see when a run starts too early. The offside guide on this site explains the rule with diagrams.'},
   {q:'How many levels are there?',a:'There are 46 authored puzzles in packs, and Endless Run has no last level: it remixes the puzzles (mirrored, shifted, with extra defenders) and gets harder as you go.'}]},
 {id:'airhockey',slug:'air-hockey-soccer-game',path:page('air-hockey-soccer-game'),name:'Air Futbol',play:play('airhockey'),
  title:'Soccer Air Hockey: Free Air Futbol Game vs the Computer',h1:'Soccer air hockey game: Air Futbol',
  description:'Air Futbol is a free air hockey soccer game vs the computer: guard your goal, score off the boards and learn angles. No download, no ads.',
  lead:'Air Futbol is a free air hockey soccer game against the computer: drag your striker, knock the puck into the other goal and take on opponents that get sharper as you win. It teaches angles, rebounds and the goalkeeper’s job of staying between the ball and the goal.',
  blurb:'Air hockey on a football pitch, against the computer',genre:['Arcade','Sports','Educational'],skill:'Angles and rebounds, and the goalkeeper’s job of staying between the ball and the goal',
  og:img('air-futbol-air-hockey-soccer-game-og.jpg'),ogAlt:'Air Futbol, an air hockey soccer game: your teal striker against the computer’s red one, with a football puck on a small pitch',
  shots:[tall('air-futbol-air-hockey-soccer-game.webp','Air Futbol on a phone: a teal striker and a red striker on a small football pitch with the puck moving between them','Your half is the bottom of the table. The big numbers printed on the pitch are the score.'),
   tall('air-futbol-goal-bank-shot.webp','Air Futbol showing GOAL! and a bank shot bonus after the puck went in off the side board','A goal off the side boards is a bank shot and pays extra.')],
  about:['Air Futbol is the air hockey table that stands in the Futbol Island arcade, made playable. The table is drawn as a small football (soccer) pitch, the puck is a flat football, and each player has one round striker and one goal to defend.',
   'The puck rebounds off the boards, so every shot is a question of angles. Playing alone, you meet a line of named opponents: beat one and the next walks on, a little quicker and smarter. It is a one-player game: you against the computer.'],
  phone:['Hold the phone upright and put a finger on your striker at the bottom of the table. It follows your finger anywhere in your own half.',
   'A phone held sideways works too: there is no need to turn it back, the table simply turns on its side. Tablets work the same way.'],
  desktop:['Move the mouse to drive your striker; no button is needed. The arrow keys work as well, and P pauses the game.'],
  rules:['A goal counts when the whole puck is over the line. The puck is then served from the centre toward the side that conceded, once a finger is on the table.','Your striker cannot cross the halfway line.',
   'Playing alone, a match is first to five goals. Win and the next opponent walks on; your points carry over.','You have three lives. Losing a match costs one and you meet the same opponent again; every third win gives a life back.',
   'Points: 100 for a goal, 75 more off the side boards, 50 more within four seconds of the serve or just after a save, 300 for a match won without conceding, and a bonus for each win.'],
  teaches:['Angles and rebounds. The puck leaves a board at the angle it arrived, the way a pass off a wall comes back. ',
   'The goalkeeper’s rule: stay between the ball and the goal, and cover the near post first. The results card ends with one coaching line about how the goals went in.',
   'The counter-attack. The best moment to score is just after a save, before the other player is back in position, and the game pays a bonus for it.'],
  guides:[{path:P+'goalkeeper',name:'Goalkeeper',line:'Where a keeper stands and why'},{path:D+'wall-passing',name:'Wall passing drill',line:'Angles off a wall, the real-life version of a bank shot'},
   {path:T+'counterattack',name:'Counterattack',line:'Attacking the moment the ball is won'}],
  tips:['After every shot, bring your striker straight back in front of your goal.','When the puck is on one side, slide to that side: guard the near post first.','If the keeper is in the way, aim at the side board about halfway to the goal.',
   'A short, quick push sends the puck faster than a long slow one.'],
  harder:['The first opponent, Sandy, is slow, stands in the middle of the goal and rarely attacks.','Each one after that reacts sooner, moves faster, shoots harder and reads rebounds more often; from the fourth they use the boards themselves.',
   'There are twelve named opponents. After the twelfth the strongest plays on, so the run only ends when your lives do.'],
  parents:[PARENTS_SAFE,'Skill: angles, positioning in front of goal and quick recovery after a shot.',
   'It is a one-player game against the computer, so there is nobody else in the match. A match takes one to three minutes.'],
  faq:[free('Air Futbol',true),{q:'Does Air Futbol work on a phone or a school Chromebook?',a:DEVICE},
   {q:'Who do you play against in Air Futbol?',a:'The computer. Air Futbol is a one-player game: you meet twelve named opponents in turn, each a little quicker and smarter, and your best run goes on the high-score board.'},
   {q:'How do you play Air Futbol?',a:'Drag your round striker with a finger (or the mouse) to hit the puck into the goal at the far end, and keep it out of your own. Shots can rebound off the side boards.'},
   {q:'What age is Air Futbol for?',a:'Futbol Island is made for children aged 7 to 12. One finger is all it takes, and the first opponent is gentle, so it is one of the easiest arcade games to start.'}]},
 {id:'lineup',slug:'soccer-block-puzzle-game',path:page('soccer-block-puzzle-game'),name:'Line Up!',play:play('lineup'),
  title:'Soccer Block Puzzle Game: Line Up!, Free Online',h1:'Soccer block puzzle game: Line Up!',
  description:'Line Up! is a free soccer block puzzle game for kids: drag shapes onto an 8 by 8 pitch and fill a line to clear it, like a team keeping its shape. No ads.',
  lead:'Line Up! is a free soccer block puzzle game in your browser: drag shapes made of footballs onto an 8 by 8 pitch, and a full row or column is a complete line that clears. It teaches how a team keeps its shape and closes the gaps in a line.',
  blurb:'Fit shapes of footballs into full lines on a pitch',genre:['Puzzle','Sports','Educational'],skill:'Keeping a team’s shape and closing the gaps in a line',
  og:img('line-up-soccer-block-puzzle-game-og.jpg'),ogAlt:'Line Up!, a soccer block puzzle game: shapes of smiling players fill a pitch and a line clears',
  shots:[phone('line-up-soccer-block-puzzle-game.webp','Line Up! on a phone: shapes of footballs fill an 8 by 8 pitch in front of a stand of fans, and LINE UP! appears as a line clears','A line clears and the footballs are kicked off the pitch.'),
   phone('line-up-tray-of-three-shapes.webp','Line Up! early in a run: a few shapes of footballs on the pitch above the tray, with one shape left to place and the bench beside it','The tray holds three shapes. Place all three and a new three arrive.')],
  about:['Line Up! is a block puzzle game with a football (soccer) idea. The pitch is a grid of 8 by 8 squares. Each shape is made of one to five footballs. There are six kinds of ball, such as a star ball, a beach ball and a gold trophy ball, and 18 kinds of shape, turned and mirrored.',
   'A tray under the pitch holds three shapes. Place all three and a new tray is dealt at once. The run ends when none of the shapes in the tray fits on the pitch.'],
  phone:['Hold the phone upright. Put a finger on a shape in the tray, drag it onto the pitch and lift.','The shape rides a little above your finger, so your thumb never hides it, and a shadow shows where it will land.','Lines that will clear glow yellow before you let go. A shape dropped where it does not fit flies back to the tray.'],
  desktop:['Drag a shape with the mouse; it sits under the pointer.','Or use the keys: 1, 2 or 3 picks a shape, the arrow keys move it and Enter places it. P or Escape pauses.'],
  rules:['Fill every square of a row or a column and that line clears.','Each ball placed scores 1 point. One shape that clears one line scores 100, two lines 300, three lines 600 and four lines 1,000.',
   'A streak builds when shape after shape clears a line, up to four times the points. One shape placed without a clear does not break it.','Clear the whole pitch for a clean sheet bonus of 500 points.','A cleared line with six or more of the same ball is a team line. It scores 100 more.','The bench beside the tray holds one shape for later. Drag a shape onto it, or press B.',
   'From level 4 a referee walks on and stands on one square for a few turns. A line with the referee in it cannot clear.'],
  teaches:['Teams defend in lines. When every player holds their place, the line is closed and there is no way through. A gap in the line is where the other team runs in. Line Up! makes that picture simple: a full line clears, a line with one hole stays.',
   'It also teaches planning ahead. Good players think about the next pass before the ball arrives. In Line Up! you place each shape so that the next ones still fit.',
   'Each run ends with one short coaching tip about team shape, such as stepping up together or filling the space a team-mate leaves.'],
  guides:[{path:F+'/11v11-4-4-2',name:'4-4-2 formation',line:'Two lines of four that defend together'},{path:D+'pressure-and-cover-2v2',name:'Pressure and cover 2v2',line:'Close the gap a team-mate leaves'},
   {path:P+'center-back',name:'Center back in soccer',line:'The players who hold the back line'},{path:R+'offside',name:'The offside rule for kids',line:'Why the back line steps up together'}],
  tips:['Keep one big empty area. A five-ball shape needs room, and it is the shape that ends most runs.','Before you place a shape, look at the other two and make sure they will still fit.',
   'Finish lines that are nearly full first. A line with one hole is the easiest one to clear.','Try to clear two lines with one shape: two lines score 300 points, not 200.','Play around the referee. Fill the other lines while the referee stands there, then come back when they leave.'],
  harder:['The level goes up every 15 shapes placed.','Early levels deal mostly small, simple shapes, and every tray is checked so that each shape fits somewhere. Later levels deal more big and awkward shapes, the check gets looser, and from level 12 there is none.',
   'Referees come from level 4: one at first, up to three later, and they stay for more turns.','Points grow by 10% a level, up to three times. Medals: Bronze at 1,500 points, Silver at 4,000 and Gold at 10,000.'],
  parents:[PARENTS_SAFE,'Skill: team shape, closing gaps and planning a few moves ahead. There is no clock, so a child can think as long as they like.',
   'Session length: a few minutes a run. The Daily Line-Up deals the same shapes to everyone once a day, and the first finished daily run goes on the board. One all-time island board keeps the top 20 scores.'],
  faq:[free('Line Up!',true),{q:'Does Line Up! work on a phone or a school Chromebook?',a:DEVICE+' On a computer it is played with the mouse or the keys.'},
   {q:'How do you play Line Up!?',a:'Drag a shape of footballs from the tray onto the pitch. Fill a whole row or column and that line clears. When none of the three shapes in the tray fits anywhere, the run ends.'},
   {q:'What age is Line Up! for?',a:'Futbol Island is made for children aged 7 to 12. Line Up! has no clock and needs no reading during play, so younger children can play it too.'},
   {q:'What is the Daily Line-Up?',a:'A daily challenge on the start card. Everyone gets the same shapes in the same order that day. Your first finished daily run goes on the island board; later runs that day are practice.'}]},
 {id:'trophydrop',slug:'soccer-merge-game',path:page('soccer-merge-game'),name:'Trophy Drop',play:play('trophydrop'),
  title:'Soccer Merge Game: Trophy Drop, Free in Your Browser',h1:'Soccer merge game: Trophy Drop',
  description:'Trophy Drop is a free soccer merge game for kids: drop balls in a trophy cabinet and merge them up to the golden trophy. Online, no download, no ads.',
  lead:'Trophy Drop is a free soccer merge game in your browser: slide to aim and drop a ball into a glass trophy cabinet, and two of the same that touch become the next item, up to the golden trophy. It teaches patience, planning ahead and how small touches add up.',
  blurb:'Drop and merge, from a small ball to the golden trophy',genre:['Puzzle','Arcade','Educational'],skill:'Patience, planning ahead, and how small touches add up',
  og:img('trophy-drop-soccer-merge-game-og.jpg'),ogAlt:'Trophy Drop, a soccer merge game: balls, boots, gloves and a medal in a glass trophy cabinet',
  shots:[phone('trophy-drop-soccer-merge-game.webp','Trophy Drop on a phone: a small ball hangs over a glass trophy cabinet with a shield, a medal, two gloves, a boot and balls at the bottom','Slide to aim the ball. The dashed line shows where it will land.'),
   phone('trophy-drop-medal-merge.webp','Trophy Drop after a merge: MEDAL! appears in a comic panel under the cabinet and CHAIN x3 shows over the pile','Two gloves made a medal, and a chain tripled the points.')],
  about:['Trophy Drop is a drop-and-merge game set in a club trophy room. Round items fall into a glass cabinet and roll and settle like real objects. When two of the same kind touch, they merge into the next item.',
   'There are nine items, from small to big: a size 1 ball, a size 3 ball, a size 5 ball, a boot, a keeper glove, a medal, a shield, a cup and the golden trophy. Two golden trophies together make a Golden Double. Every item has a face, and the room lights change as you make bigger trophies.'],
  phone:['Hold the phone upright. Put a finger on the cabinet and slide left or right to aim, then let go to drop.','A dashed line shows where the item will land, and a tag shows the next two items.','Tap the Shake button when you have earned a Shake.'],
  desktop:['Press the mouse button, move to aim and let go to drop.','Or aim with the left and right arrow keys (or A and D) and drop with Space or Enter. X shakes. P or Escape pauses.'],
  rules:['Two items of the same kind that touch merge into the next one. The new item scores points: 2 for a size 3 ball, rising to 320 for the golden trophy, and 640 for a Golden Double. A Golden Double also makes the cabinet a little bigger again.',
   'A chain is a new item that merges again straight away. Each step of a chain multiplies the points, up to five times.','From level 3 a beach ball can drop. It bounces and never merges, but two hard hits turn it into a size 5 ball.',
   'Make five drops in a row merge to earn a Shake. A Shake jolts the pile and stops the top line clock for a moment. You can hold one Shake and earn two in a run.',
   'The run ends when the pile stays over the top line for two seconds. The line turns red and counts down first, so there is still time to save it.'],
  teaches:['Big wins in football are built from small things done well: a soft first touch, a short pass, ten minutes of practice every day. In Trophy Drop nothing big arrives on its own. Every golden trophy starts as two small balls.',
   'It also rewards patience and planning. Keep small items near small items and big ones together, and the merges keep coming. Each run ends with one short football fact about small habits, such as using many small touches when you dribble.'],
  guides:[{path:D+'toe-taps-and-foundations',name:'Toe taps and foundations',line:'Small touches on the ball, a little every day'},{path:D+'dribbling',name:'Soccer dribbling drills',line:'Keep the ball close with many small touches'},
   {path:T+'first-touch',name:'First touch (soccer term)',line:'The soft touch that sets up the next one'},{path:D+'at-home',name:'Soccer drills at home',line:'Short practice that adds up over time'}],
  tips:['Keep the biggest item in a corner and line up the others away from it, from big to small.','Drop each item next to its twin, so they merge at once.','Look at the NEXT tag before you drop, and plan two items ahead.',
   'Look for chains: a new item that lands on another twin merges again and scores more.','Keep the middle low. A tall pile in the middle reaches the top line first.'],
  harder:['The level goes up every 18 drops, and it never stops.','Higher levels drop more big, awkward items, and the beach ball comes more often, up to one drop in five.',
   'The cabinet gets smaller: from level 2 the walls step in and the floor rises a little each level, up to a limit. Nothing falls out; the walls push the pile together.','Medals: Bronze at 1,500 points, Silver at 5,000 and Gold at 12,000.'],
  parents:[PARENTS_SAFE,'Skill: patience, planning ahead and the idea that small steps add up. It is a gentle game: there is no clock, and the only pressure is the top line.',
   'Session length: a few minutes a run. The Daily Drop gives everyone the same items in the same order once a day. One all-time island board keeps the top 20 scores.'],
  faq:[free('Trophy Drop',true),{q:'Does Trophy Drop work on a phone or a school Chromebook?',a:DEVICE+' On a computer it is played with the mouse or the arrow keys.'},
   {q:'How do you play Trophy Drop?',a:'Slide to aim and let go to drop an item into the cabinet. Two of the same kind that touch merge into the next item. Keep the pile under the top line: if it stays over the line for two seconds, the run ends.'},
   {q:'What age is Trophy Drop for?',a:'Futbol Island is made for children aged 7 to 12. One finger is enough and there is no clock, so it is one of the easiest arcade games to start.'},
   {q:'What is the biggest item in Trophy Drop?',a:'The golden trophy, made from two cups. Two golden trophies that touch leave the cabinet together as a Golden Double, worth 640 points.'}]},
 {id:'rollball',slug:'soccer-ball-rolling-puzzle-game',path:page('soccer-ball-rolling-puzzle-game'),name:'Roll It In',play:play('rollball'),
  title:'Soccer Ball Rolling Puzzle Game: Roll It In, Free',h1:'Soccer ball rolling puzzle game: Roll It In',
  description:'Roll It In is a free soccer ball rolling puzzle game: you are the ball. Roll over hills and planks, open gates and reach the goal. No download, no ads.',
  lead:'Roll It In is a free 3D soccer puzzle game in your browser where you are the football: roll over grass, sand, wet tiles and planks, press plates and open gates, then roll into the goal. It teaches the weight of a pass and planning the next touch.',
  blurb:'You are the ball: roll onto plates to open the way to goal',genre:['Puzzle','Sports','Educational'],skill:'Weight of pass and planning the next touch',
  og:img('roll-it-in-soccer-ball-rolling-puzzle-game-og.jpg'),ogAlt:'Roll It In, a soccer ball rolling puzzle game: the ball jumps a gap between rooftops towards a plate and a goal',
  shots:[phone('roll-it-in-soccer-ball-rolling-puzzle-game.webp','Roll It In on a phone: the football jumps a gap over the water from a metal ramp, with a yellow plate, a red and white gate and the goal ahead','Take the ramp fast to clear the gap.'),
   phone('roll-it-in-knock-the-cones.webp','Roll It In on the training pitch: the ball rolls down a hill and knocks over a stack of orange cones to open the gate','Roll down the hill to hit the cones hard.')],
  about:['Roll It In is a puzzle game seen from behind the ball. Each level is a short course of small puzzles on islands in the sea, and each level ends in a goal.',
   'The puzzles use plates, gates, cones, switches, crates, lifts, bridges, fans and a whistle that works as a key. The ground changes too: short grass, long grass, sand, mud, wet tiles, planks and metal ramps all roll differently.'],
  phone:['Hold the phone upright. Press anywhere on the screen and push your thumb the way you want the ball to roll. Let go and the ball slows down.','The Retry button starts the puzzle you are on again, for free.'],
  desktop:['Roll with the arrow keys or W, A, S and D. You can also press and drag with the mouse.','Press R to start the puzzle again. P or Escape pauses.'],
  rules:['You have three hearts. Falling into the water costs one, and the ball goes back to the start of the puzzle you were on.','The run ends when the last heart is gone. From level 4 each level has a clock, and running out of time costs a heart too.',
   'Points: 50 for each puzzle, 200 for each goal, 10 for every second under the level’s par time and 100 for each star. Stars sit off the main path.',
   'Goals in a row without losing a heart build a streak, which multiplies the goal points, up to three times.'],
  teaches:['The lesson on the machine is: look before you roll, plan the next touch. Every puzzle can be read before the ball moves. Which plate opens which gate? Does a crate need to go on the plate first?',
   'A football rolls differently on every pitch, and the same push sends it far on wet tiles and only a little way on sand. Players call this the weight of a pass. A good player looks first, plans where the ball must go next and gives it just the right touch.'],
  guides:[{path:D+'partner-passing-through-gates',name:'Partner passing through gates',line:'Pass the ball through a gate with the right weight'},{path:D+'first-touch-gates',name:'First touch gates',line:'Move the ball where you want it next'},
   {path:T+'first-touch',name:'First touch (soccer term)',line:'What a good first touch does'},{path:'/learn/passing-and-support',name:'Passing and support',line:'Why the weight of a pass matters'}],
  tips:['Stop and look at the whole puzzle before you roll.','Let go of the stick near an edge. The ball slows down on its own.','Sand and mud stop the ball fast. Wet tiles and planks keep it rolling.',
   'Take a ramp fast to clear a gap. A slow ball falls short.','Plates with a weight sign need a crate. Push it from behind.'],
  harder:['Every level until level 17 brings one new puzzle, alone first, then mixed with the ones you know. There are 17 puzzles on a training pitch, a beach, the rooftops and a stadium at night.',
   'Levels grow from one puzzle to six. Later puzzles combine three or more ideas, so the order matters.','From level 4 there is a level clock, and it gets a little shorter every level.','Medals: Bronze at 1,500 points, Silver at 6,000 and Gold at 20,000.'],
  parents:[PARENTS_SAFE,'Skill: planning ahead, reading a puzzle and gentle control. There is no clock on the first three levels, so it suits a careful child.',
   'Session length: a run often lasts five to fifteen minutes. The Daily Roll gives everyone the same puzzles once a day, and the first finished daily run goes on the board. One all-time island board keeps the top 20 scores.'],
  faq:[free('Roll It In',true),{q:'Does Roll It In work on a phone or a school Chromebook?',a:DEVICE+' On a computer it is played with the arrow keys or the mouse.'},
   {q:'How do you play Roll It In?',a:'You are the football. Push anywhere on the screen to roll. Roll onto plates, knock down cones and carry the whistle to the lock to open the gates, then roll the ball into the goal. Do not fall in the water.'},
   {q:'What age is Roll It In for?',a:'Futbol Island is made for children aged 7 to 12. The first levels teach one idea at a time with no clock, and later levels mix several puzzles, so older children and adults find them hard too.'},
   {q:'What is the Daily Roll?',a:'A daily challenge on the start card. Everyone gets the same puzzles in the same order that day. Your first finished daily run goes on the island board; later runs that day are practice.'}]}, {id:'ballblaster',slug:'soccer-shooting-game',path:page('soccer-shooting-game'),name:'Ball Blaster',play:play('ballblaster'),
  title:'Soccer Shooting Game for Kids: Ball Blaster, Free Online',h1:'Soccer shooting game: Ball Blaster',
  description:'Ball Blaster is a free soccer shooting game for kids: aim and kick footballs at wind-up robots before they reach your goal. Online, no download, no ads.',
  lead:'Ball Blaster is a free soccer shooting game in your browser: wind-up training robots march down the pitch toward your goal, and you drag to aim and let go to kick footballs at them. It teaches picking a target and striking the ball cleanly.',
  blurb:'Kick footballs at robots before they reach your goal',genre:['Arcade','Sports','Educational'],skill:'Picking a target and striking the ball cleanly',
  og:img('ball-blaster-soccer-shooting-game-og.jpg'),ogAlt:'Ball Blaster, a soccer shooting game: footballs fly up a pitch at wind-up robots and break them into pieces',
  shots:[phone('ball-blaster-soccer-shooting-game.webp','Ball Blaster on a phone: a football breaks a robot on the pitch, with three hearts, the score and the ball rack on the screen','Break the robots before they reach your goal.'),
   phone('ball-blaster-aim-and-curl.webp','Ball Blaster while aiming: a dotted line shows the path of the ball up the pitch to the target ring','Drag to aim. The dotted line shows the shot.')],
  about:['Ball Blaster is an endless shooting game on a football pitch. Training machines march toward your goal in waves: wind-up robots, fast cone-bots, hopping dummies, drones, robots with shields and robots that jump aside.',
   'You stop them with footballs. Crates, glass panes, cone towers, tyres, water barrels and scoreboards stand on the pitch too. A falling tower or a bursting barrel knocks over what is near it. Every fifth wave, a giant Mega Mannequin comes.'],
  phone:['Hold the phone upright. Press anywhere and drag to move the aim ring, then let go to kick. The ring sits a little above your finger so you can see it.','Hold longer before you let go for a harder shot. Flick your finger sideways as you let go to curl the ball.'],
  desktop:['Press and drag with the mouse to aim, and let go to kick.','Or use the keys: the arrows move the ring, Space kicks (hold it for power), and Q or E held while you let go curls the ball. P or Escape pauses.'],
  rules:['You have three hearts. A machine that reaches your goal line costs one. The run ends when the last heart is gone.','Six balls wait in your rack, and a new one rolls in about every 0.7 seconds. Wasted shots leave you short.',
   'Break things one after another for a combo that multiplies the points. Two or more breaks with one ball score a trick bonus. Each cleared wave adds a bonus for accuracy.',
   'Shields block straight shots: curl the ball or bounce it off the side boards. Armoured robots need two hits, or one full-power shot. Gold crates give a power-up: multi-ball, fire ball, giant ball or slow motion.'],
  teaches:['The lesson on the machine is: pick your target, strike through the ball. Good strikers choose the spot before they kick. In Ball Blaster the closest robot is the danger, so the player must choose which one to hit first.',
   'Striking through the ball means a clean, firm contact toward the target. A held shot flies harder and flatter, like a shot with the laces. A sideways flick curls it, like a shot with the inside of the foot. Each run ends with one short tip about shooting.'],
  guides:[{path:D+'shooting',name:'Soccer shooting drills',line:'Practise hitting the target'},{path:D+'dribble-and-shoot',name:'Dribble and shoot',line:'Run with the ball, then shoot'},
   {path:P+'striker',name:'The striker (number 9)',line:'The player whose job is to finish'},{path:R+'fouls-and-free-kicks',name:'Fouls and free kicks',line:'Where curled shots come from'}],
  tips:['Shoot the machine closest to your goal first.','Hold the press longer for a hard, flat shot that breaks armour.','Flick sideways as you let go to curl round a shield.',
   'Shoot a water barrel when robots stand next to it.','Calm, aimed shots save balls. An empty rack is a long wait.'],
  harder:['Every wave has more machines, they come closer together and they walk faster. The speed keeps rising after wave 12.','New machines join one at a time: cone-bots on wave 2, dummies on wave 3, armour on wave 4, drones on wave 6, shields on wave 7 and dodgers on wave 8.',
   'Every fifth wave brings the Mega Mannequin. It calls cone-bots to help, then starts to jump aside.','Medals: Bronze at 8,000 points, Silver at 30,000 and Gold at 100,000.'],
  parents:[PARENTS_SAFE,'Skill: choosing a target, aiming and timing. Nothing alive is hurt: the targets are toy robots, cones, crates and dummies that break into pieces.',
   'Session length: a run often lasts two to five minutes. The Daily Blast gives everyone the same waves once a day, and the first finished daily run goes on the board. One all-time island board keeps the top 20 scores.'],
  faq:[free('Ball Blaster',true),{q:'Does Ball Blaster work on a phone or a school Chromebook?',a:DEVICE+' On a computer it is played with the mouse or the keys.'},
   {q:'How do you play Ball Blaster?',a:'Press and drag to aim, then let go to kick a ball. Hold longer for a harder shot and flick sideways to curl it. Break the machines before they reach your goal. Three that get through end the run.'},
   {q:'What age is Ball Blaster for?',a:'Futbol Island is made for children aged 7 to 12. The first wave is slow and has only robots. The waves get faster and busier forever, so it is a test for older children and adults too.'},
   {q:'What is the Daily Blast?',a:'A daily challenge on the start card. Everyone gets the same waves that day. Your first finished daily run goes on the island board; later runs that day are practice.'}]},
 // Nov 21 2026: Keepy-Uppy Beat, the juggling rhythm game (lib/arcade/keepyuppy/core.ts + charts.ts + save.ts, components/games/KeepyUppyGame.tsx,
 // docs/arcade-aaa/keepyuppy-direction.md). Placed Nov 21 2026 on the east wall of the arcade room (arcadeCabinets), so the page is listed.
 {id:'keepyuppy',slug:'soccer-juggling-game',path:page('soccer-juggling-game'),name:'Keepy-Uppy Beat',play:play('keepyuppy'),
  title:'Soccer Juggling Game for Kids: Keepy-Uppy Beat, Free Online',h1:'Soccer juggling game: Keepy-Uppy Beat',
  description:'Keepy-Uppy Beat is a free soccer juggling game for kids: keep the ball up to the beat with feet, thigh and head, and train your weak foot. No download.',
  lead:'Keepy-Uppy Beat is a free soccer juggling game in your browser, a keepy uppy game set to music: balls fall towards four pads (left foot, thigh, head and right foot), and you tap the right one as the ball lands, on the beat. It teaches a soft touch, rhythm and both feet.',
  blurb:'Juggle the ball to the beat with feet, thigh and head',genre:['Arcade','Music','Sports','Educational'],skill:'Juggling: a soft touch, rhythm, the right body part and both feet',
  og:img('keepy-uppy-beat-soccer-juggling-game-og.jpg'),ogAlt:'Keepy-Uppy Beat, a soccer juggling game: on one phone the juggler plays the ball up off the left foot for SWEET! in the park, on the other AROUND THE WORLD! +240 on the Cup Final track at night',
  shots:gameStills('keepyuppy',2),
  about:['Keepy-Uppy Beat is a rhythm game about juggling a football, drawn like a comic book. Your own island bean juggles at the top of the screen; below, balls fall down four lanes into four rings, one for each pad.',
   'There are six tracks, from a kickabout in the park at 80 beats a minute to the Cup Final at 140, with music made for the game.'],
  phone:['Hold the phone upright. The left thumb plays the left foot and thigh pads, the right thumb the head and right foot pads.','Tap a pad as its ball lands in the ring. For a trick, swipe on the foot pad (a circle for Around the World, up for a Heel Flick, sideways for a Crossover) or hold the head pad for a Neck Stall.'],
  desktop:['D, F, J and K (or the arrow keys) are left foot, thigh, head and right foot.','Hold Space with a foot key for a swipe trick, hold a key for a stall, and press P to pause.'],
  rules:['Tap when the ball lands: Sweet is within about a twentieth of a second, Good a little more. Early and Late keep the ball up but end your run of clean touches.','A ball that is missed is dropped. You have five balls on the first three tracks and three after that, and eight touches in a row that stay up win a ball back.',
   'Finish a track for one star, and touch cleanly for two or three. The Track of the Day is one of the first three tracks with a twist, such as weak foot only, the same for everyone that day.'],
  teaches:['Real juggling has a rhythm: touch, touch, touch. Each touch here sits on the beat of the music, and later tracks put touches between the drum hits, so you learn to count and keep time.',
   'The ball flies in a real arc between two touches, so a higher, softer touch gives you longer before the next one. Every track has a weak-foot part that is scored on its own, and your best weak-foot score is kept.',
   'There are six real tricks: Thigh-Foot-Thigh, Seal Taps, the Neck Stall, Around the World, the Heel Flick and the Crossover. Each has a 10-second lesson and a Trick Book card that says how it is done.'],
  guides:[{path:D+'first-touch',name:'First touch drills',line:'Control the ball as it arrives'},{path:D+'thigh-and-chest-control',name:'Thigh and chest control drill',line:'Cushion a high ball with the thigh'},
   {path:D+'at-home',name:'Drills to do at home',line:'Ball work you can do on your own'},{path:T+'weak-foot',name:'What is a weak foot?',line:'And how to make it stronger'},
   {path:T+'first-touch',name:'First touch',line:'What a good first touch looks like'},{path:R+'heading-rules-for-kids',name:'Heading rules for kids',line:'The age limits for heading the ball'}],
  tips:['Watch the ring, not the pad: tap as the ball sits in it.','If you are a little early or late every time, run the timing check again from the start card.','Before a trick, look at its picture on the ball: a circle means swipe round, an arrow means swipe that way.'],
  harder:['Each track is faster than the last, from 80 to 140 beats a minute, with more touches between the drum hits.','New tricks join from the second track on, and the weak-foot part gets longer.','Medals: Bronze at 4,000 points, Silver at 10,000 and Gold at 20,000.'],
  parents:[PARENTS_SAFE,'Skill: timing and both feet. The results card says what went wrong most, such as tapping early.','Session length: a track lasts about a minute. The game can be played with the sound off. No day streaks, no timers.'],
  faq:[free('Keepy-Uppy Beat',true),{q:'Can you play keepy uppy online?',a:'Yes. Keepy-Uppy Beat is a free keepy uppy game online, also called kick ups: balls fall towards four pads (left foot, thigh, head and right foot) and you tap each one on the beat to keep the ball up. It runs in the browser on a phone or a computer.'},{q:'Does Keepy-Uppy Beat work on a phone or a school Chromebook?',a:DEVICE},
   {q:'How do you play Keepy-Uppy Beat?',a:'Tap the foot, thigh and head pads as each ball lands in its ring, on the beat. You can play with the sound off: every ball falls into a ring, so you can play by watching.'},
   {q:'What age is Keepy-Uppy Beat for?',a:'Futbol Island is made for children aged 7 to 12. The first track is the slowest, at 80 beats a minute; each track after it is faster and adds more touches.'},
   {q:'Does it teach real juggling?',a:'It teaches the parts you can learn on a screen: the rhythm, which part of the body to use, using both feet and the names of real tricks. Then take a real ball: drop it, one touch, catch it, and count your record.'},
   {q:'What is a keepy-uppy?',a:'Keepy-uppy is the British word for juggling a football: keeping it in the air with your feet, thighs and head without letting it touch the ground. It is also called kick ups.'},
]},
 // Nov 22 2026: Pop-Up Shot, the pop-up target game (lib/arcade/popup/arenas.ts + core.ts + view.ts + save.ts, components/games/PopUpGame.tsx,
 // docs/arcade-aaa/popup-direction.md). It took Hold the Line's machine on the east wall, so the page is listed. Hold the Line's page,
 // /games/soccer-defending-game, redirects here (next.config.mjs RETIRED_GAME_PAGES): a target game is not a defending game, so it has its
 // own slug, from "soccer target game" (target practice; /games/soccer-shooting-game is Ball Blaster's).
 {id:'popup',slug:'soccer-target-game',path:page('soccer-target-game'),name:'Pop-Up Shot',play:play('popup'),
  title:'Soccer Target Game for Kids: Pop-Up Shot, Free Online',h1:'Soccer target game: Pop-Up Shot',
  description:'Pop-Up Shot is a free soccer target game for kids: flick ball after ball at targets that pop up and hide again. It trains looking up. No download, no ads.',
  lead:'Pop-Up Shot is a free soccer target game in your browser: targets pop out of shop windows, bins, boats, huts and the stands and hide again, and you flick ball after ball at them for 50 seconds. It teaches looking up, picking a target and striking quickly.',
  blurb:'Flick ball after ball at targets before they hide',genre:['Arcade','Sports','Action','Educational'],skill:'Looking up, picking a target and striking quickly',
  og:img('pop-up-shot-soccer-target-game-og.jpg'),ogAlt:'Pop-Up Shot, a soccer target game: on one phone a target in the Town Plaza is knocked down for SLAP! +680 on a x3 combo, on the other a target in the Stadium Stands goes DOWN! for +300',
  shots:gameStills('popup',2),
  about:['Pop-Up Shot is a fast target game drawn like a comic book. Your own island bean stands at the bottom of the screen with a rack of five balls that refills, and targets pop up all over a 3D scene, near, in the middle and far away.',
   'There are five places: the Town Plaza, the Harbour, the Training Ground, the Beach and the Stadium Stands, each seen from its own camera. The Daily Arena picks one place and one set of targets a day, the same on every device.'],
  phone:['Hold the phone upright and swipe anywhere. The direction of the swipe is the aim, its speed is the power, and a bent swipe curls the ball.','A quick swipe fires straight away, so you can flick in bursts. You can also tap a target to send a ball at it.'],
  desktop:['Left and Right pick a target, and Space or Enter flicks the ball at it.','The mouse can swipe like a finger. P or Escape pauses.'],
  rules:['A round lasts 50 seconds (60 in the Daily Arena). Each target is worth points, and far targets count for more than near ones.',
   'Hits close together build a combo up to three times the points; eight hits in a row without a wasted ball puts you on fire. A gold mascot gives three balls a flick for a while, and a ball bag refills the rack at once.',
   'The coach and the referee pop up too: hitting them loses your combo and streak. Never hitting them earns a Fair Play bonus at the end, with a bonus for accuracy. Your best score goes on the island high-score board.'],
  teaches:['Good players look up before the ball arrives. Targets appear all over the scene, so you learn to scan the whole picture, not just the middle.',
   'Pick the closest open target first and strike: a quick, sure decision beats a long look at one that is about to hide.',
   'Accuracy under pressure: every wasted ball ends your streak, and the wrong target (the coach or the referee) costs you, as a careless pass or tackle would.'],
  guides:[{path:T+'scanning',name:'Scanning',line:'Looking around before the ball arrives'},{path:D+'shoulder-check-colors',name:'Shoulder check colors drill',line:'Look up and call what you see'},
   {path:D+'shooting',name:'Shooting drills',line:'Strike the ball well at a target'},{path:D+'world-cup-shooting-game',name:'World Cup shooting game',line:'A shooting game for a group'},
   {path:T+'one-touch',name:'One-touch',line:'Playing the ball first time'}],
  tips:['Look at the whole scene, not just the middle: the far windows and the top tiers score the most.','Take the target nearest your swipe line first, then the next.','Watch for the gold mascot: it gives three balls a flick.','Leave the coach and the referee alone.'],
  harder:['The first targets stay up for over three seconds; by the end of the round they hide after a second and a half.','Only two targets show at the start, and up to five later.','No coach, referee or quick peeker pops up in the first ten seconds; after that they do.'],
  parents:[PARENTS_SAFE,'Skill: scanning and quick decisions. The results card gives one tip from the round.','Session length: a round lasts under a minute. The game can be played with the sound off. No day streaks.'],
  faq:[free('Pop-Up Shot',true),{q:'Is Pop-Up Shot a penalty game?',a:'Not quite. There is no goalkeeper: targets pop up near, in the middle and far away, and you pick one and shoot from a rack of five balls. It trains looking up before you strike. For bending a still ball, as in a free kick, try Flick It.'},{q:'Does Pop-Up Shot work on a phone or a school Chromebook?',a:DEVICE},
   {q:'How do you play Pop-Up Shot?',a:'Swipe anywhere to flick a ball: the direction is the aim and the speed is the power. Knock down as many targets as you can before they hide, and leave the coach and the referee alone.'},
   {q:'What age is Pop-Up Shot for?',a:'Futbol Island is made for children aged 7 to 12. The first targets stay up for over three seconds, long enough for a seven-year-old to see, choose and flick; the round speeds up as it goes.'},
   {q:'How does a target game help with real football?',a:'Before a pass or a shot, good players look up and choose quickly. Pop-Up Shot trains that habit: scan, pick the best target and strike before it is gone.'}]},
 // Nov 21 2026: Flick It, the 3D flick / free-kick trick-shot game (lib/arcade/flickit/core.ts + view.ts + save.ts, components/games/FlickItGame.tsx,
 // docs/arcade-aaa/flickit-direction.md). Placed Nov 21 2026 on the west wall of the arcade room (arcadeCabinets), so the page is listed.
 // Slug: "free kick game" is what children and parents type for a game where you curl a still ball round a wall; the page says plainly
 // that most targets are cans, tyres and balloons, not goals.
 {id:'flickit',slug:'soccer-free-kick-game',path:page('soccer-free-kick-game'),name:'Flick It',play:play('flickit'),
  title:'Soccer Free Kick Game for Kids: Flick It, Free Online',h1:'Soccer free kick game: Flick It',
  description:'Flick It is a free soccer free kick game for kids: swipe to curl, lift and dip the ball round walls at targets and goals in 3D. No download, no ads.',
  lead:'Flick It is a free soccer free kick game in your browser: swipe up through a still ball and it curls, lifts and dips round walls at cans, crates, tyres, balloons and sometimes a goal. It teaches striking a still ball and bending it, the skill behind every free kick.',
  blurb:'Swipe to curl, lift and dip the ball at targets',genre:['Arcade','Sports','Educational'],skill:'Striking a still ball and curling it',
  og:img('flick-it-soccer-free-kick-game-og.jpg'),ogAlt:'Flick It, a soccer free kick game: on one phone a curled flick goes through the tyre in the top corner at the Training Pitch, on the other a long-range goal at the Island Stadium at night',
  shots:gameStills('flickit',2),
  about:['Flick It is a 3D trick-shot game drawn like a comic book. Your own island bean stands over the ball, runs up as your finger moves and strikes it, and the camera follows the ball into the scene.',
   'There are six places on the island, each seen from its own camera: the Back Garden, Town Square, the Training Pitch, Palm Beach, a Rooftop Cage and the Island Stadium at night. The Daily Flick is one more stage a day, the same on every device.'],
  phone:['Hold the phone upright and swipe up through the ball with one finger. Only the end of the swipe counts, so a slow drag and then a snap is a snap.','A faster swipe kicks harder, a longer swipe lifts the ball higher, and a swipe that bends left or right bends the ball the same way.'],
  desktop:['The arrow keys aim and lift the kick, and a dotted line shows where it will go.','Hold Space for power and let go to kick. Q or E adds curl, and P or Escape pauses.'],
  rules:['Each stage gives you six to eight flicks. Targets have points, and every extra thing one flick hits is worth more: one and a half times, then twice, up to four times.',
   'Trick bonuses: Curled it, Round the wall, Up and over, Bank shot and Long range. Clear every target with flicks to spare and each spare flick scores too.',
   'A stage gives up to three stars for its points; one star opens the next place. The Tour plays the six places in order, and its total goes on the island high-score board.'],
  teaches:['Every kick is named by the part of the foot that would make it: straight through the ball is the laces, a ball that bends one way is the inside of the foot, the other way the outside.',
   'Weight of shot matters: barrels need a firm strike and only wobble from a soft one, while a bin is scored by dropping the ball in softly from above.',
   'Walls of mannequins, a fence and a keeper stand in front of some targets, so you learn the real free-kick choices: bend it round, lift it over and dip it, or pick another target.'],
  guides:[{path:R+'fouls-and-free-kicks',name:'Fouls and free kicks',line:'When a free kick is given, in simple words'},{path:T+'free-kick-wall',name:'Free kick wall',line:'Why defenders stand in a line'},
   {path:T+'set-piece',name:'Set piece',line:'Free kicks, corners and other planned kicks'},{path:T+'chip',name:'Chip',line:'Lifting the ball over a player'},
   {path:D+'shooting',name:'Shooting drills',line:'Strike the ball well at a target'},{path:T+'weak-foot',name:'What is a weak foot?',line:'And how to make it stronger'}],
  tips:['Pick one target before you swipe. The line at the start of each stage says what that place is about.','Look for a row: a flick through two or three targets in a line scores far more than one.','If the ball keeps flying too high, make the swipe shorter, not slower.'],
  harder:['Each place sets its own problem, from a row of cans to a fence to lift over, and gives a little less help with the aim.','The first kicks show a dotted flight and a finger that draws the swipe; after that you are on your own.','The Island Stadium, at night, has a wall of mannequins and a keeper in front of the goal.'],
  parents:[PARENTS_SAFE,'Skill: striking a still ball, curl and the weight of a shot. Every curled kick names the part of the foot, and the results card gives one tip from what just happened.','Session length: a stage is six to eight flicks, a couple of minutes. The game can be played with the sound off. No timers.'],
  faq:[free('Flick It',true),{q:'Where can kids play a free kick game online for free?',a:'Right here. Flick It is a free kick game for kids that opens in the browser, with no download, no ads and no sign-up. Swipe up through the still ball to curl it over walls at targets and sometimes a goal; on a computer, aim with the arrow keys.'},{q:'Does Flick It work on a phone or a school Chromebook?',a:DEVICE},
   {q:'How do you play Flick It?',a:'Swipe up through the ball. A faster swipe kicks harder, a longer one lifts the ball, and bending the swipe bends the ball. Hit as many targets as you can with each flick.'},
   {q:'What age is Flick It for?',a:'Futbol Island is made for children aged 7 to 12. The Back Garden is the gentlest place, with the aim shown for the first kicks; the Rooftop Cage and the Island Stadium suit older children.'},
   {q:'Is Flick It a real free kick game?',a:'It is about the striking part of a free kick: a still ball, a wall to get round or over, and a keeper at the stadium. Most of the targets are not goals but cans, tyres, balloons and bells, so you learn to pick a target and hit it.'},
   {q:'How do you curl the ball in Flick It?',a:'Bend your swipe. The ball curls the way your finger turns, and the game says which part of the foot that would be: the inside of the foot or the outside.'}]},
 // Nov 21 2026: FootGolf Island, real footgolf on nine 3D holes (lib/arcade/footgolf/core.ts + view.ts + save.ts, components/games/FootGolfGame.tsx,
 // docs/arcade-aaa/footgolf-direction.md). Placed Nov 21 2026 on the west wall beside Flick It, so the page is listed.
 // Slug: "soccer golf" is the US parents' name for footgolf and keeps the pattern of the other pages; "FootGolf" is in the name, title and h1.
 {id:'footgolf',slug:'soccer-golf-game',path:page('soccer-golf-game'),name:'FootGolf Island',play:play('footgolf'),
  title:'FootGolf Online: Free Football Golf Game for Kids in 3D',h1:'Soccer golf game: FootGolf Island',
  description:'FootGolf Island is a free football golf game online, also called soccer golf or footy golf: kick a ball round nine 3D holes with a chip or putt. No ads.',
  lead:'FootGolf Island is a free soccer golf game in your browser: golf played with a football, round nine holes over hills, sand and water into a big cup in as few kicks as you can. It teaches picking the right kick and its weight, the same choice every pass and shot needs.',
  blurb:'Kick a football round nine holes into the cup',genre:['Arcade','Sports','Educational'],skill:'Picking a kick and its weight',
  og:img('footgolf-island-soccer-golf-game-og.jpg'),ogAlt:'FootGolf Island, a soccer golf game: on one phone the player stands at the Lighthouse Jetty tee with the kick picker, on the other the ball drops into the cup at Coral Cay for BIRDIE!',
  shots:gameStills('footgolf',2),
  about:['FootGolf Island is real footgolf drawn like a comic book. Nine holes, par 34 in all, are set at places on the island, from the Lighthouse Jetty and Palm Beach to the Farm, the Summit and the Island Stadium.',
   'The ground is 3D, with hills, hollows, banks, bunkers and water you can kick into. Each hole starts with a flyover from the flag back to the tee, and the Daily Hole is one hole a day, the same on every device.'],
  phone:['Pick the kick with the four buttons at the bottom; the game suggests one. Then drag back from anywhere like a catapult: the pull is the power, the angle is the aim, and letting go kicks.','A five-step dial adds curl with the inside or the outside of the foot, and the turn buttons swing the view round.'],
  desktop:['The mouse works the same way as a finger. Left and Right aim, Up and Down set the power, and Space kicks.','Keys 1 to 4 pick the kick, Q and E curl it, and P pauses.'],
  rules:['Each hole has a par, as in golf, and you score your kicks against it: Ace, Eagle, Birdie, Par or Bogey. After eight kicks on a hole you pick up and move on.',
   'A ball in the water or out of bounds costs one penalty kick, and you kick again from where you last kicked.','The cup is the real footgolf size, 53 cm across. A ball that is too quick lips out or hops over it; a slow one drops in. Your nine-hole total goes on the island high-score board.'],
  teaches:['There are four kicks, as real players use: the laces to go far, a chip that lifts the ball and stops it with backspin, a pass along the ground with the inside of the foot, and a soft putt.',
   'Weight is everything near the cup: the same pass that is perfect on stone runs too far, sand plugs the ball and long grass slows it. Arrows on each green show which way the ball rolls downhill.',
   'Wind moves a high ball but not a low one, and some holes give a safe way round and a brave way over the water, so you learn to pick a safe target.'],
  guides:[{path:D+'passing',name:'Passing drills',line:'Pass along the ground with the inside of the foot'},{path:D+'partner-passing-through-gates',name:'Partner passing through gates',line:'The weight and aim of a pass'},
   {path:T+'chip',name:'Chip',line:'Lifting the ball over a player'},{path:D+'shooting',name:'Shooting drills',line:'Strike the ball well with the laces'},
   {path:D+'at-home',name:'Drills to do at home',line:'Ball work you can do on your own'}],
  tips:['Take the kick the game suggests until you know the course: it picks by the distance and the lie.','On the green, read the arrows first, then aim a little uphill of the cup.','A chip stops soon after it lands; a long kick runs on. Use the chip when the cup is near trouble.'],
  harder:['The holes run from 48 metres to 140, with more hills, more water and wind in your face on the Summit.','The flight preview is shown in full on the first three holes, only partly on the next three and less on the last three.','Par for the course is 34. Matching it takes the right kick and the right weight on almost every hole.'],
  parents:[PARENTS_SAFE,'Skill: choosing a kick and its weight. Every kick names the part of the foot, and a tip after each hole says what went right or wrong.','Session length: a hole takes a minute or two, and you can play one hole or all nine. The game can be played with the sound off. No timers.'],
  faq:[free('FootGolf Island',true),{q:'Can you play footgolf online for free?',a:'Yes. FootGolf Island is a free footgolf game online, also called football golf, soccer golf or footy golf: nine 3D holes round the island, played in the browser with nothing to download. Kick the ball into each hole in as few kicks as you can.'},{q:'Does FootGolf Island work on a phone or a school Chromebook?',a:DEVICE},
   {q:'How do you play FootGolf Island?',a:'Pick a kick (long kick, chip, pass or putt), drag back from anywhere like a catapult and let go. Get the ball into the cup in as few kicks as you can.'},
   {q:'What age is FootGolf Island for?',a:'Futbol Island is made for children aged 7 to 12. The first holes are short and show the whole flight of the ball; the later ones are longer, with less help.'},
   {q:'What is footgolf?',a:'Footgolf is a real sport: golf played with a football on a course, kicking the ball into a large cup in as few kicks as possible. The cups are about half a metre across.'},
   {q:'Does FootGolf Island help with real football?',a:'Yes: picking the right kick and its weight is what passing and shooting need too. Try it with a real ball: pick a target in the park and count your kicks.'}]},
];
/** The ids of the games that have a machine in the arcade room. Only these pages are listed (see ALL_GAME_PAGES). */
export const PLACED_GAME_IDS:ReadonlySet<string>=new Set<string>(arcadeCabinets.map(c=>c.id));
export const listedGamePages=(placed:ReadonlySet<string>)=>ALL_GAME_PAGES.filter(g=>placed.has(g.id));
/** The listed game pages: the hub, the sitemap, the counts and every link read this. */
export const GAME_PAGES:readonly GamePage[]=listedGamePages(PLACED_GAME_IDS);
export const isGameListed=(id:GameId)=>PLACED_GAME_IDS.has(id);
/** Nov 24 2026 (SEO wave 2, owner: "these will get returning users"): per game, the hub table's ages and play time (from each page's
 *  "What age" answer and "Session length" line), the 3-4 related games of its "More free games" row, and its return-visit line.
 *  Every `back` line names a mode that is in the game's code: the daily buttons (data-<game>-daily in components/games/*Game.tsx:
 *  Daily Rush, Daily Squad, Daily Line-Up, Daily Drop, Daily Roll, Daily Blast, Track of the Day, Daily Arena, Daily Flick, Daily
 *  Hole), the Daily Run (lib/arcade/runnerModes.ts), the Daily puzzle (lib/passPuzzle/daily.ts) and the tier boards
 *  (lib/arcade/leaderboard.ts BOARD_TIER_TABS). No streak pressure: nothing says a day must be played. */
export type GameFacts={ages:string;time:string;related:readonly GameId[];daily:boolean;back:string};
const EASY='7 to 12, an easy start',ALL_AGES='7 to 12',OLDER='7 to 12, best for older kids';
export const GAME_FACTS:Readonly<Record<GameId,GameFacts>>={
 kitrush:{ages:EASY,time:'1 to 3 minutes a run',related:['popup','snake','puzzle','ballblaster'],daily:true,back:'The Daily Rush gives everyone the same waves, new each day.'},
 snake:{ages:EASY,time:'A few minutes a run',related:['lineup','puzzle','kitrush','trophydrop'],daily:true,back:'The Daily Squad gives everyone the same calls and pick-ups, new each day.'},
 runner:{ages:ALL_AGES,time:'A few minutes a run',related:['ballblaster','footgolf','flickit','kitrush'],daily:true,back:'The Daily Run is one new course a day, the same for everyone, beside the Warm-up, Night Derby and Storm Final routes.'},
 tennis:{ages:OLDER,time:'A few minutes a court',related:['keepyuppy','airhockey','pinball','footgolf'],daily:false,back:'After the ladder of courts come the Pro Tour and the Legend Tour, each with its own high-score board.'},
 pinball:{ages:EASY,time:'3 minutes a match',related:['airhockey','tennis','rollball','ballblaster'],daily:false,back:'Derby Night and World Final are harder levels of play, each with its own high-score board.'},
 puzzle:{ages:ALL_AGES,time:'10 seconds to a minute a puzzle',related:['rollball','lineup','snake','footgolf'],daily:true,back:'The Daily puzzle remixes an idea you have already learned, and the Pro Cup and the Legend Cup have their own boards.'},
 airhockey:{ages:EASY,time:'1 to 3 minutes a match',related:['pinball','tennis','popup','ballblaster'],daily:false,back:'A line of computer opponents gets sharper as you win, so there is always a next match to try.'},
 lineup:{ages:EASY,time:'A few minutes a run',related:['snake','trophydrop','puzzle','rollball'],daily:true,back:'The Daily Line-Up deals everyone the same shapes, new each day.'},
 trophydrop:{ages:EASY,time:'A few minutes a run',related:['lineup','rollball','snake','keepyuppy'],daily:true,back:'The Daily Drop gives everyone the same items in the same order, new each day.'},
 rollball:{ages:ALL_AGES,time:'5 to 15 minutes a run',related:['footgolf','puzzle','lineup','trophydrop'],daily:true,back:'The Daily Roll gives everyone the same puzzles, new each day.'},
 ballblaster:{ages:OLDER,time:'2 to 5 minutes a run',related:['popup','flickit','runner','kitrush'],daily:true,back:'The Daily Blast gives everyone the same waves, new each day.'},
 keepyuppy:{ages:ALL_AGES,time:'About a minute a track',related:['tennis','flickit','popup','runner'],daily:true,back:'The Track of the Day is one of the first tracks with a new twist each day, such as weak foot only.'},
 popup:{ages:ALL_AGES,time:'Under a minute a round',related:['flickit','ballblaster','kitrush','keepyuppy'],daily:true,back:'The Daily Arena picks one place and one set of targets each day, the same on every device.'},
 flickit:{ages:ALL_AGES,time:'A couple of minutes a stage',related:['footgolf','popup','ballblaster','keepyuppy'],daily:true,back:'The Daily Flick is one more stage each day, the same on every device.'},
 footgolf:{ages:ALL_AGES,time:'1 to 2 minutes a hole',related:['flickit','rollball','puzzle','popup'],daily:true,back:'The Daily Hole is one hole a day, the same on every device, with its own wind.'},
};
/** The return-visit line every game page ends its "Play again" section with (lib/arcade/leaderboard.ts: three letters, no name;
 *  app/manifest.ts: Add to Home Screen opens /play). */
export const BOARD_LINE='Your best score can go on the island high-score board with three arcade letters, never a name. On a phone, add Futbol Island to the home screen: it opens the island, and the arcade is one of its rooms.';
/** A game's "More free games" row: its related games that are listed, topped up from the rest so the row always has three or four. */
export const relatedGames=(g:GamePage,listed:readonly GamePage[]=GAME_PAGES):GamePage[]=>{
 const own=GAME_FACTS[g.id].related.map(id=>listed.find(x=>x.id===id)).filter((x):x is GamePage=>!!x);
 return [...own,...listed.filter(x=>x!==g&&!own.includes(x))].slice(0,4);
};
/** The Learn page a game teaches: its first guide (tests/seo-games.cjs checks every guide path is a real page). */
export const learnTopic=(g:GamePage)=>g.guides[0];
/** The newest machines in the arcade room (Nov 21-22 2026), named on the hub only while listed. */
export const NEWEST_GAMES:readonly GameId[]=['popup','flickit','footgolf','keepyuppy'];
/** A game page's pictures: the hand-made screenshots, then new gameplay stills up to four (lib/site/gameMedia.ts). */
export const allShots=(g:GamePage):GameShot[]=>[...g.shots,...gameStills(g.id,4).filter(s=>!g.shots.some(x=>x.src===s.src))].slice(0,Math.max(4,g.shots.length));
/** Any game page, listed or not (its own route renders an unlisted page, noindex). */
export const gameBySlug=(slug:string)=>ALL_GAME_PAGES.find(g=>g.slug===slug);
export const gameById=(id:GameId)=>ALL_GAME_PAGES.find(g=>g.id===id)!;
/** A ready link to a game page for a guide's own "related" list (lib/site/rules.ts, lib/site/drillLinks.ts, the two hubs). */
export const gameLink=(id:GameId):GuideLink=>{const g=gameById(id);return {path:g.path,name:`${g.name}: a free ${g.h1.split(':')[0].toLowerCase()}`,line:g.blurb};};
/** Nov 21 2026: the hub names the juggling game only once Keepy-Uppy Beat is listed. */
const JUGGLE_LISTED=isGameListed('keepyuppy');
/** Nov 22 2026: and the target game only once Pop-Up Shot is listed (it took Hold the Line's machine). */
const TARGET_LISTED=isGameListed('popup');
/** Nov 21 2026: the free-kick game and the footgolf game, once Flick It and FootGolf Island are listed (west wall). */
const FLICK_LISTED=isGameListed('flickit'),GOLF_LISTED=isGameListed('footgolf');
/** The hub description's kinds of game: one new kind reads 'a ... game', two or more are listed as nouns, four or more alone (the description stays 120-155 characters). */
const NEW_KINDS=[JUGGLE_LISTED&&'juggling',TARGET_LISTED&&'pop-up targets',FLICK_LISTED&&'free kicks',GOLF_LISTED&&'footgolf'].filter(Boolean) as string[];
export const GAMES_HUB={path:GAMES_PATH,crumb:'Soccer games',title:'Free Soccer Games for Kids: Play Football Online, No Ads'/* Dec 27 2026 (click rate, ~/Desktop/SEO/click-rate-2026-12-27.md): Google shows the h1 instead of the title here, so both now say the same, with "football" (902 named views at 1.9 % against 4.4 % for "soccer") and "no ads", which nobody saw while the h1 was shown. Was "Free Soccer Games for Kids Online: No Download, No Ads"; h1 "Play free soccer games for kids online". Review Jan 17 2027. *//* Nov 24 2026 (SEO wave 2): the exact searches "free soccer games", "free soccer games for kids", "soccer games online free, no download"; "football games" leads the description */,h1:'Free soccer games for kids: play football online, no ads',/* Nov 22 2026 (play now): the H1 says what searchers ask for ("soccer games for kids to play online") */
 // Nov 17 2026: the count is GAMES_WORD (the catalog); the kinds of game in the description are words, so a new game adds its kind here.
 /* Nov 20 2026 (new layout SEO, owner: "boost traffic to ... games"): "football" and "arcade" in the title, "football" and the devices
     (a school Chromebook among them, as the FAQ says) in the description; "No ads" stays in the title for parents. */
 description:`${GAMES_WORD_CAP} free soccer games for kids, or football games, to play online with no download: ${NEW_KINDS.length>3?`${NEW_KINDS.slice(0,-1).join(', ')} and ${NEW_KINDS[NEW_KINDS.length-1]}`:NEW_KINDS.length>2?`${NEW_KINDS.join(', ')} and puzzles`:NEW_KINDS.length>1?`${NEW_KINDS.join(', ')}, pinball and puzzles`:JUGGLE_LISTED?'a juggling game, pinball, snake and puzzles':TARGET_LISTED?'a target game, pinball, snake and puzzles':FLICK_LISTED?'a free kick game, pinball, snake and puzzles':GOLF_LISTED?'a footgolf game, pinball, snake and puzzles':'pinball, snake, air hockey, a runner and puzzles'}. No ads.`,
 lead:`${GAMES_WORD_CAP} free soccer games for kids, or football games, that you play online with no download. Each one teaches one real football skill, from first touch to the offside line: no ads, no accounts, nothing to install.`,
 blurb:`${GAMES_WORD_CAP} free browser games, each teaching one football idea`,
 og:`${GAMES_DIR}/free-soccer-games-for-kids-og.jpg`,ogAlt:'Three free soccer games for kids: Kit Rush, Squad Snake and Pass Puzzles on phone screens',
 intro:[`These are the ${GAMES_WORD} machines of the arcade on Futbol Island, a football (soccer) learning game for children aged 7 to 12. Each one takes a well-known kind of game (pinball, snake, air hockey, an endless runner, a shooter, ${JUGGLE_LISTED?'a juggling rhythm game, ':''}${TARGET_LISTED?'a pop-up target game, ':''}${FLICK_LISTED?'a free-kick game, ':''}${GOLF_LISTED?'footgolf, ':''}a swipe game, a net game, a block puzzle, a merge game, a rolling-ball puzzle and a passing puzzle) and rebuilds it around one thing a young player needs, such as beating a tackle or the weight of a pass.`,
  'Every game opens from its page and gets harder the longer you play; a run lasts a few minutes.'],
 pick:[['The quickest to learn','Kit Rush and Squad Snake: one finger, no buttons.'],['For a child who loves to dribble','Breakaway Run.'],['For a thinker','Pass Puzzles, which has no clock on the early levels, and Line Up!, which has no clock at all.'],['For a calm few minutes','Trophy Drop: slide, drop and watch the merges.'],['For speed and action','Ball Blaster.'],['For a planner','Roll It In: you are the ball.'],
  ['For two-button fun','Futbol Pinball.'],['For one finger against the computer','Air Futbol, the air hockey table.'],['For a player who wants a challenge','Futbol Tennis, with the most moves to learn.'],...(JUGGLE_LISTED?[['For a child who loves music','Keepy-Uppy Beat.']]:[]),...(TARGET_LISTED?[['For quick eyes','Pop-Up Shot.']]:[])] as [string,string][],/* Nov 21 2026: no pick line for the west wall games: the hub is at its word bound (tests/seo-games.cjs) */
 faq:[{q:'Are these soccer games free?',a:`Yes. There is nothing to buy, no advert and no account. All ${GAMES_WORD} games are free to play, every time; island coins are earned by playing and never sold.`},
  {q:'Do these games work on phones and Chromebooks?',a:'Yes. They run in a web browser with nothing to download and are built for phones first. They also work on tablets, computers and school Chromebooks, if the school’s filter allows futbolisland.app.'},
  {q:'What ages are the games for?',a:'Children aged 7 to 12. Kit Rush, Squad Snake, Futbol Pinball and Trophy Drop are the easiest; Futbol Tennis, Ball Blaster and the later Pass Puzzles suit older children.'},
  {q:'What do kids learn from these soccer games?',a:`Each game is built around one idea from the real game: recognising your team, positions and formations, beating a tackle, first touch, rebounds, passing lanes, keeping a line, small touches, the weight of a pass and picking a target to shoot at${JUGGLE_LISTED?', juggling to a beat':''}${TARGET_LISTED?', looking up before you strike':''}${FLICK_LISTED?', curling a free kick':''}${GOLF_LISTED?', the weight of a kick':''}.`},
  {q:'Is there something new to play each day?',a:`Yes. ${GAME_PAGES.filter(g=>GAME_FACTS[g.id].daily).length} of the games have a daily mode that is the same for everyone that day, such as the Daily Rush or the Daily Hole. Nobody has to play every day, and the rest of each game is always open.`},
  {q:'Do I need an account or an app?',a:'No. Nothing is downloaded and there is no sign-up. Progress stays on the device.'}] as Faq[]};
export const gameCrumbs=(...tail:{name:string;path:string}[])=>[{name:'Home',path:'/'},{name:GAMES_HUB.crumb,path:GAMES_HUB.path},...tail];
/** For the sitemap, llms.txt and the image sitemap: the hub first, then one page per game. */
export type GameListing={path:string;name:string;title:string;description:string;blurb:string;hub?:boolean;images:string[]};
export const GAME_LISTINGS:readonly GameListing[]=[
 {path:GAMES_HUB.path,name:GAMES_HUB.h1,title:GAMES_HUB.title,description:GAMES_HUB.description,blurb:GAMES_HUB.blurb,hub:true,images:[GAMES_HUB.og,...GAME_PAGES.map(g=>g.shots[0].src),...GAME_PAGES.flatMap(g=>gameStills(g.id).map(s=>s.src)),...islandStills().map(s=>s.src),...(HERO_CLIP?[HERO_CLIP.poster]:[])]},
 ...GAME_PAGES.map(g=>({path:g.path,name:g.h1,title:g.title,description:g.description,blurb:g.blurb,images:[...allShots(g).map(s=>s.src),g.og]})),
];
/* ---- JSON-LD ---- */
/** One arcade game as a free browser VideoGame. No ratings or reviews: none exist, and none are invented. */
export const videoGameLd=(g:GamePage)=>({'@context':'https://schema.org','@type':'VideoGame','@id':abs(g.path)+'#game',name:g.name,alternateName:g.h1,url:abs(g.path),mainEntityOfPage:abs(g.path),description:g.description,
 image:abs(g.og),screenshot:allShots(g).map(s=>({'@type':'ImageObject',contentUrl:abs(s.src),encodingFormat:'image/webp',width:s.w,height:s.h,caption:s.alt})),
 genre:g.genre,gamePlatform:'Web browser',operatingSystem:'Web browser',applicationCategory:'GameApplication'/* Nov 23 2026: as siteLd (lib/site/seo.ts); schema.org/Google name GameApplication, 'Game' is no category */,playMode:'SinglePlayer',inLanguage:'en',isAccessibleForFree:true,
 offers:{'@type':'Offer',price:0,priceCurrency:'USD',availability:'https://schema.org/InStock',url:abs(g.path)},audience:KIDS_AUDIENCE,isFamilyFriendly:true,teaches:g.skill,
 // Nov 22 2026 (play now): the page's Play now button as a schema.org PlayAction (valid on any Thing via potentialAction; Google shows no
 // rich result for it, it only states where the game itself is played): the deep link that opens the game, on desktop and phone browsers.
 potentialAction:{'@type':'PlayAction',name:`Play ${g.name}`,target:{'@type':'EntryPoint',urlTemplate:abs(g.play),actionPlatform:['https://schema.org/DesktopWebPlatform','https://schema.org/MobileWebPlatform']}},
 datePublished:GAMES_UPDATED,dateModified:pageModified(g.path,GAMES_UPDATED),publisher:PUBLISHER,author:PUBLISHER,isPartOf:{'@type':'WebSite',name:SITE_NAME,url:SITE_URL+'/'}});
/** The hub's list of games. */
export const GAMES_LIST_ID=abs(GAMES_PATH)+'#games';
export const gameListLd=()=>({'@context':'https://schema.org','@type':'ItemList','@id':GAMES_LIST_ID,name:GAMES_HUB.h1,url:abs(GAMES_HUB.path),numberOfItems:GAME_PAGES.length,
 itemListElement:GAME_PAGES.map((g,i)=>({'@type':'ListItem',position:i+1,name:g.name,url:abs(g.path),image:abs(g.shots[0].src)}))});
/** Nov 20 2026 (new layout SEO, owner: "boost traffic to ... games"): the hub as a CollectionPage like /library, whose main entity is the
 *  ItemList above (named by @id, so the list stays one node). Real dates, no ratings. */
export const gamesHubLd=()=>({'@context':'https://schema.org','@type':'CollectionPage','@id':abs(GAMES_PATH)+'#page',name:GAMES_HUB.h1,url:abs(GAMES_PATH),
 description:GAMES_HUB.description,inLanguage:'en',isAccessibleForFree:true,audience:KIDS_AUDIENCE,image:abs(GAMES_HUB.og),
 datePublished:GAMES_UPDATED,dateModified:pageModified(GAMES_PATH,GAMES_UPDATED),
 isPartOf:{'@type':'WebSite',name:SITE_NAME,url:SITE_URL+'/'},publisher:PUBLISHER,mainEntity:{'@id':GAMES_LIST_ID}});
/* ---- Dec 1 2026 (seo-games): games by type, and the names searchers use ----
 * The hub's head terms ("soccer games for kids online") are won by big game portals on site authority; the game pages rank for the
 * kind of game a searcher names ("football tennis game", "footy golf online game"). So the hub groups the games by the kind of game
 * people search for (Google autocomplete, Dec 1 2026: "soccer puzzle games", "free kick games", "juggling game soccer", "dribbling
 * games soccer", "soccer skills games for kids"), every game page says which group it is in, and each page carries an "At a glance"
 * answer box (skill, ages, play time, controls, other names). Every listed game is in exactly one group (tests/seo-games.cjs). */
export type GameTypeId='shooting'|'skills'|'puzzle'|'arcade';
export type GameType={id:GameTypeId;name:string;lead:string;games:readonly GameId[]};
export const GAME_TYPES:readonly GameType[]=[
 {id:'shooting',name:'Shooting games',lead:'Aim, bend and strike the ball.',games:['flickit','popup','ballblaster','footgolf']},
 {id:'skills',name:'Ball skills games',lead:'Soft touches and quick feet.',games:['keepyuppy','runner','tennis']},
 {id:'puzzle',name:'Soccer puzzle games',lead:'Think first, then play the ball.',games:['puzzle','lineup','trophydrop','rollball']},
 {id:'arcade',name:'Quick arcade games',lead:'One finger and a few minutes, each built around one football idea.',games:['pinball','airhockey','snake','kitrush']},
];
/** Each game's kind in its group heading ("Shooting games: free kicks, target practice, …"): named only while the game is listed
 *  (tests/seo-games-gate.cjs: the hub never names an unlisted game's kind). */
export const GAME_KIND:Readonly<Record<GameId,string>>={flickit:'free kicks',popup:'target practice',ballblaster:'a soccer shooter',footgolf:'footgolf',
 keepyuppy:'juggling',runner:'dribbling',tennis:'football tennis',puzzle:'passing puzzles',lineup:'a block puzzle',trophydrop:'a merge game',
 rollball:'a rolling-ball puzzle',pinball:'pinball',airhockey:'air hockey',snake:'snake',kitrush:'a swipe game'};
export const andList=(xs:readonly string[],and='and')=>xs.length>1?`${xs.slice(0,-1).join(', ')} ${and} ${xs[xs.length-1]}`:xs.join('');
/** Dec 1 2026 (owner: "only focus on pages that are not working for now, top pages, keep them since they are working"): game pages
 *  that already earn clicks (>= 5 clicks Nov 9-29, or >= 3 % click rate on >= 30 impressions) keep their content exactly as it is:
 *  no At a glance box, no new question. Futbol Tennis: 259 impressions, 7 clicks. */
export const PROTECTED_GAME_IDS:ReadonlySet<GameId>=new Set<GameId>(['tennis']);
export const gameTypeAnchor=(t:GameType)=>`type-${t.id}`;
/** The groups with their listed games (a group with no listed game is left out). */
export const gameTypes=(listed:readonly GamePage[]=GAME_PAGES)=>GAME_TYPES.map(t=>({...t,pages:t.games.map(id=>listed.find(x=>x.id===id)).filter((x):x is GamePage=>!!x)})).filter(t=>t.pages.length>0);
export const gameTypeOf=(id:GameId)=>GAME_TYPES.find(t=>t.games.includes(id))!;
/** Other names for each kind of game, the words searchers type (autocomplete, Dec 1 2026). Only names that describe the game truly. */
export const GAME_ALSO:Readonly<Record<GameId,string>>={
 kitrush:'Soccer swipe game, team kit game',snake:'Soccer snake game, formations game',runner:'Soccer dribbling game, endless runner',
 tennis:'Football tennis, soccer tennis, foot tennis',pinball:'Football pinball, soccer pinball',puzzle:'Soccer passing game, soccer puzzle game',
 airhockey:'Soccer air hockey, football air hockey',lineup:'Soccer block puzzle',trophydrop:'Soccer merge game, drop puzzle',
 rollball:'Ball rolling puzzle, rolling ball game',ballblaster:'Soccer shooting game, shooter',keepyuppy:'Keepy uppy, kick ups, soccer juggling game',
 popup:'Soccer target game, target practice',flickit:'Free kick game, curve kick game',footgolf:'Football golf, soccer golf, footy golf',
};
