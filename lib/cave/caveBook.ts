/**
 * The cave's own part of the sea book (lane C): twelve animals, their pages, their team photo. It reaches the book only through the cave's hub (`hub.book`, filled beside the plan when the switch is on,
 * BEFORE lib/under/seaIds.ts is evaluated), so without the cave nobody is counted as missing. Rules for the texts: docs/under/SEA-BOOK.md; for children, short, no dashes. `about` and `story` were read at the source that
 * stands behind them (Jan 1 2027); `like` and `play` are ours: a comparison and a tip.
 */
import type {Fact,Part,SeaPage} from '../under/seaPages';
import type {SeaId} from '../under/seaIds';
import {CAVE_IDS,type CaveId} from './caveIds';
import {PLAN} from './cavePlan';
import type {NodeId} from './types';
const wiki=(page:string)=>['Wikipedia','https://en.wikipedia.org/wiki/'+page] as const;
const PAGES:Readonly<Record<CaveId,SeaPage>>={
 'disco-clam':{about:[['This clam has no lamp of its own. Tiny silver balls in its lip throw the light back like a mirror. The lip folds out and in about twice a second. Why? Nobody is sure yet.','Berkeley News','https://news.berkeley.edu/2014/06/24/young-researcher-discovers-source-of-disco-clams-light-show/']],
  title:'Yellow and red',like:'The clam flashes, and everybody sees it. Referees needed a clear sign, too.',key:'Mexico 1970',story:[['English referee Ken Aston thought of the cards when he saw a traffic light: yellow for take care, red for stop. They were first used at the World Cup of 1970 in Mexico.',...wiki('Penalty_card')]],
  play:'Give a clear sign. Point to the place where you want the ball.'},
 'banded-shrimp':{about:[['Two of these shrimps live together as partners. They wave their long white feelers, and fish come to be cleaned. They hardly ever go far from home.',...wiki('Stenopus_hispidus')]],
  title:'The de Boer twins',like:'Two shrimps that stay together. These two players did the same.',key:'De Boer twins',story:[['Frank and Ronald de Boer are twin brothers. They played football side by side for Ajax, for Barcelona and for the Netherlands.',...wiki('Frank_de_Boer')]],
  play:'Defend as a pair. When your partner moves to one side, you move, too.'},
 'cleaner-shrimp':{about:[['This little shrimp lives in caves and under ledges. It eats the tiny pests that sit on fish. So the fish are clean, and the shrimp has had its lunch.',...wiki('Lysmata_amboinensis')]],
  title:'The kit manager',like:'The shrimp looks after the fish. Every football team has a helper like that.',key:'Kit manager',story:[['The kit manager looks after all the things the players need, like their shirts. They are washed, repaired and taken to every match. This helper is part of the team.',...wiki('Kit_manager')]],
  play:'Help a teammate who has lost the ball. Run back with them, and say well tried.'},
 pineapplefish:{about:[['By day it hides in caves. Shining bacteria live at its lower jaw, like two small lamps. Perhaps they help it to see or to find food. Nobody is sure.',...wiki('Monocentris_japonica')]],
  title:'The Yellow Wall',like:'Yellow with black lines: this fish wears the colours of a famous club.',key:'Dortmund',story:[['Borussia Dortmund play in yellow and black. Behind one goal nearly 25,000 fans stand close together. People call them the Yellow Wall.',...wiki('Westfalenstadion')]],
  play:'Shine your lamps around. Look left and right before the ball comes to you.'},
 sweeper:{about:[['Golden sweepers stay in caves and under ledges in big groups. A soft light shines in their bellies. What makes it shine comes from the tiny animals they eat.',...wiki('Parapriacanthus_ransonneti')]],
  title:'The sweeper',like:'In football there is a sweeper, too.',key:'The sweeper',story:[['A sweeper plays behind the other defenders and sweeps up every ball that gets through. Franz Beckenbauer of Germany was the most famous one. He also ran forward to attack.',...wiki('Franz_Beckenbauer')]],
  play:'Keep the shape of your team when the ball moves. Open up, and close the gap again.'},
 comet:{about:[['In danger the comet puts its head into a hole. Its tail stays outside. With the big spot above it, the tail looks like the head of a moray eel.',...wiki('Comet_(fish)')]],
  title:'The step over',like:'The comet shows one thing and is another. Players do that with their feet.',key:'The step over',story:[['The step over is a football trick: your foot goes round the ball and does not touch it. Pedro Calomino of Argentina is said to have invented it. Ronaldo of Brazil made it famous.',...wiki('Step_over')]],
  play:'Lean to one side as if you wanted to go there. Then take the ball the other way.'},
 soldierfish:{about:[['This soldierfish spends the day in caves and under ledges. It is awake mostly at night. That is why its eyes are so big. It eats tiny animals that drift in the water.',...wiki('Myripristis_berndti')]],
  title:'The offside trap',like:'The fish hang in one line and turn together. Defenders can do that as well.',key:'Offside trap',story:[['In the offside trap all defenders step forward at the same moment. The attacker behind them is suddenly offside. The teams of Arrigo Sacchi were famous for it.',...wiki('Offside_(association_football)')]],
  play:'Watch the line. Step forward together, and drop back together.'},
 cardinalfish:{about:[['This cardinalfish hides in caves by day. The father keeps the eggs in his mouth until the young hatch. Look for the one with the full mouth.',...wiki('Apogon_imberbis')]],
  title:'The best keeper',like:'The father guards the eggs. A goalkeeper guards the goal.',key:'Lev Yashin',story:[['Goalkeeper Lev Yashin won the Ballon d’Or in 1963, the prize for the best player in Europe. No other goalkeeper has ever won it.',...wiki('Lev_Yashin')]],
  play:'Is your keeper busy with the ball? Then cover the goal for a moment.'},
 'swell-shark':{about:[['A swell shark in danger bends into the shape of a U and gulps water. Then it is about twice as big. It hunts at night.','Florida Museum','https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/swell-shark/']],
  title:'A very big goal',like:'The shark makes itself big. That is just what a goalkeeper has to do.',key:'8 yards wide',story:[['A football goal is 7.32 metres wide and 2.44 metres high. It has been that wide since 1863. That is a lot of room for one goalkeeper.',...wiki('Football_pitch')]],
  play:'In goal, come out a few steps and spread your arms. Then the goal looks small.'},
 'epaulette-shark':{about:[['This shark can walk. It uses its fins like feet and creeps over the ground in very low water. The big black spot on its side looks like an eye.',...wiki('Epaulette_shark')]],
  title:'Walking football',like:'A shark that walks. There is football like that, too.',key:'No running',story:[['In walking football nobody may run. If you run, the other team gets a free kick. The game was invented in 2011 at the football club of Chesterfield in England.',...wiki('Walking_football')]],
  play:'Take small steps near the ball. Then you can turn to any side and you do not fall.'},
 'basket-star':{about:[['By day this star rolls up into a tight ball. At night it opens its arms. They fork again and again, until they look like a big net for catching food.',...wiki('Astrophyton')]],
  title:'The net in the goal',like:'The star catches its food with a net. Goals did not always have one.',key:'The goal net',story:[['In 1889 John Brodie, an engineer from Liverpool, invented the net for football goals. He also helped to plan a long tunnel under a river, but he was most proud of his net.',...wiki('John_Alexander_Brodie')]],
  play:'Spread out wide when your team has the ball. Close up when you have lost it.'},
 'comb-jelly':{about:[['A comb jelly swims with eight rows of tiny hairs that beat one after the other. Light breaks on them into all colours. That rainbow is not its own light.',...wiki('Ctenophora')]],
  title:'The rainbow flick',like:'A rainbow runs over the jelly. One football trick is a rainbow, too.',key:'Rainbow flick',story:[['In a rainbow flick you roll the ball up your own leg and flick it over your head. Jay Jay Okocha and Neymar have both used this trick in matches.',...wiki('Rainbow_kick')]],
  play:'Small touches, all in time: left, right, left, right. Count along until it feels easy.'}};
const NAMES:Readonly<Record<CaveId,string>>={'disco-clam':'Disco clam','banded-shrimp':'Banded shrimp','cleaner-shrimp':'Cleaner shrimp',pineapplefish:'Pineapplefish',sweeper:'Golden sweeper',comet:'Comet fish',soldierfish:'Soldierfish',cardinalfish:'Cardinalfish','swell-shark':'Swell shark','epaulette-shark':'Walking shark','basket-star':'Basket star','comb-jelly':'Comb jelly'};
const NEAR:Readonly<Record<CaveId,number>>={'disco-clam':7,'banded-shrimp':6,'cleaner-shrimp':6,pineapplefish:8,sweeper:11,comet:8,soldierfish:11,cardinalfish:8,'swell-shark':8,'epaulette-shark':8,'basket-star':9,'comb-jelly':10};
const HOME:Readonly<Record<CaveId,NodeId>>={'disco-clam':'C','banded-shrimp':'C','cleaner-shrimp':'A',pineapplefish:'B',sweeper:'A',comet:'D',soldierfish:'D',cardinalfish:'D','swell-shark':'S','epaulette-shark':'L','basket-star':'C','comb-jelly':'B'};
const PART:Part={tab:'Cave',name:'Sea cave',look:'Dive down in the pool. Go slowly, and wait a little: some come to you.',ids:CAVE_IDS as unknown as readonly SeaId[],title:'The twelfth player',key:'Twelfth player',story:[['Eleven players are on the pitch. The fans are often called the twelfth player of a football team. They sing and shout, and that can help the players on the pitch.',...wiki('12th_man_(football)')]],play:'Cheer for your team when you are not on the pitch. Call out good things only.'};
export type CaveBook={ids:readonly SeaId[];names:Readonly<Record<string,string>>;near:Readonly<Record<string,number>>;pages:Readonly<Record<string,SeaPage>>;part:Part;/** Island metres. */homes:readonly {id:SeaId;x:number;z:number;place:string}[]};
export const CAVE_BOOK:CaveBook={ids:PART.ids,names:NAMES,near:NEAR,pages:PAGES,part:PART,homes:CAVE_IDS.map(id=>({id:id as unknown as SeaId,x:PLAN.nodes[HOME[id]].x,z:PLAN.nodes[HOME[id]].z,place:'The Sea Cave'}))};
/** The two quiet finds: one line each, said once. The drawings are ours, and the card says so. */
export const FINDS={drawings:{line:'Somebody drew this long ago. Who is free?',card:'A picture we made up'},echo:{line:'Your voice reaches further than your pass.'}} as const;
export type {Fact};
