/**
 * What lies under the sand and the grass (owner, Jan 1 2027: "dig up items ... from gold coins to items that can be sold to the market"). Only the table: no
 * three.js, no beaches, so the market's goods list can read it cheaply. Prices: lib/economy.ts DIG_FIND_VALUE. Buried things are things,
 * never animals. Every one teaches one true fact and one football tip (AGENTS.md); copy has no dashes and no emoji.
 */
import {DIG_FIND_VALUE} from '../../economy';
export type DigRarity='common'|'uncommon'|'rare'|'legendary';
export type DigShape='bottle'|'key'|'spade'|'stud'|'whistle'|'badge'|'silver'|'medal'|'compass'|'gold'|'trophy';
export type DigFind={id:string;name:string;plural:string;/** "a", "an": the line on the screen */a:string;rarity:DigRarity;shape:DigShape;color:string;
 /** coins: what Rosa pays at full price; `purse`: it is money already and goes straight into the wallet */
 value:number;purse?:true;/** lies only there; without it in sand and in grass */only?:'sand'|'grass';fact:string;football:string;source:string};
type Row=Omit<DigFind,'value'>;
const ROWS:readonly Row[]=[
 {id:'old-bottle',name:'Old bottle',plural:'Old bottles',a:'an',rarity:'common',shape:'bottle',color:'#5f9f86',
  fact:'Glass is made by melting sand, so this bottle was once sand too.',
  football:'Drink water before you play, and take small sips in every break.',
  source:'https://en.wikipedia.org/wiki/Glass'},
 {id:'rusty-key',name:'Rusty key',plural:'Rusty keys',a:'a',rarity:'common',shape:'key',color:'#a8603a',
  fact:'Iron rusts when it meets water and air. Salty water makes it rust faster.',
  football:'A good pass is a key. Look for the gap between two defenders before the ball comes to you.',
  source:'https://en.wikipedia.org/wiki/Rust'},
 {id:'toy-spade',only:'sand',name:'Toy spade',plural:'Toy spades',a:'a',rarity:'common',shape:'spade',color:'#e2574a',
  fact:'Damp sand sticks together because a little water pulls the grains close. Dry sand just runs away.',
  football:'On sand the ball stops quickly, so lift your passes a little. Beach players do this all the time.',
  source:'https://en.wikipedia.org/wiki/Sandcastle'},
 {id:'boot-stud',name:'Worn boot stud',plural:'Worn boot studs',a:'a',rarity:'common',shape:'stud',color:'#8f979c',
  fact:'In the rainy World Cup final of 1954, West Germany wore boots with studs that could be changed for longer ones.',
  football:'Check your studs before every match. Sharp or broken ones are not allowed, because they can hurt somebody (Law 4).',
  source:'https://www.dpma.de/en/explore/milestones/inventions-that-made-history/screw-stud-football-shoe ; https://www.theifab.com/laws/latest/the-players-equipment/'},
 {id:'referee-whistle',name:'Referee’s whistle',plural:'Referee’s whistles',a:'a',rarity:'uncommon',shape:'whistle',color:'#d9a441',
  fact:'The Acme Thunderer, a famous whistle with a small ball inside, was first made in Birmingham, England, in 1884.',
  football:'Play to the whistle. Keep going until the referee blows, even if you think it was a foul.',
  source:'https://www.acmewhistles.co.uk/a-century-of-innovation ; https://gracesguide.co.uk/J._Hudson_and_Co'},
 {id:'captains-badge',name:'Captain’s badge',plural:'Captain’s badges',a:'a',rarity:'uncommon',shape:'badge',color:'#2f6fb0',
  fact:'A captain has no special rights in the Laws of the Game, but helps the whole team to behave well (Law 3).',
  football:'Be a captain without a badge: when a teammate makes a mistake, be the first to say something kind.',
  source:'https://www.theifab.com/laws/latest/the-players/'},
 {id:'silver-coin',name:'Silver coin',plural:'Silver coins',a:'a',rarity:'uncommon',shape:'silver',color:'#d3dade',
  fact:'No other metal carries electricity as well as silver.',
  football:'The referee tosses a coin before the match. The winner picks a goal to attack, or takes the first kick (Law 8).',
  source:'https://en.wikipedia.org/wiki/Silver ; https://www.theifab.com/laws/latest/the-start-and-restart-of-play/'},
 {id:'old-medal',name:'Old medal',plural:'Old medals',a:'an',rarity:'rare',shape:'medal',color:'#c98f4a',
  fact:'At the first modern Olympic Games, in Athens in 1896, the winners got a silver medal. Gold came later.',
  football:'Shake hands after every match, if you won or lost. People remember how you played with them.',
  source:'https://olympics.com/en/olympic-games/athens-1896/medal-design'},
 {id:'brass-compass',name:'Brass compass',plural:'Brass compasses',a:'a',rarity:'rare',shape:'compass',color:'#c9a24a',
  fact:'A compass needle is a small magnet. It points north because the Earth is a giant magnet.',
  football:'Look over each shoulder before the ball comes. Then you already know which way to turn.',
  source:'https://en.wikipedia.org/wiki/Compass'},
 {id:'gold-coin',name:'Gold coin',plural:'Gold coins',a:'a',rarity:'rare',shape:'gold',color:'#f2c13c',purse:true,
  fact:'Gold does not rust, so a gold coin can lie in the sand for hundreds of years and still shine.',
  football:'Your weaker foot is buried treasure. Use it for ten passes every day and it will start to shine.',
  source:'https://en.wikipedia.org/wiki/Gold'},
 {id:'gold-trophy',name:'Small gold trophy',plural:'Small gold trophies',a:'a',rarity:'legendary',shape:'trophy',color:'#f5c542',
  fact:'The World Cup trophy shows two people who hold up the whole Earth.',
  football:'Every trophy starts at training. Pick one thing to get better at this week.',
  source:'https://en.wikipedia.org/wiki/FIFA_World_Cup_Trophy'},
];
export const DIG_FINDS:readonly DigFind[]=ROWS.map(r=>({...r,value:DIG_FIND_VALUE[r.id]}));
export const digFindById=(id:string)=>DIG_FINDS.find(f=>f.id===id);
/** What goes in the basket (the gold coin does not: it is money already). */
export const DIG_BASKET=DIG_FINDS.filter(f=>!f.purse);
export const DIG_RARITY_LABEL:Record<DigRarity,string>={common:'Often in the sand',uncommon:'Sometimes in the sand',rare:'Seldom in the sand',legendary:'Very seldom in the sand'};
/** How often a find is picked, for each thing of that rarity (never shown). The trophy is not picked here: TROPHY_DAYS. */
export const DIG_WEIGHT:Record<DigRarity,number>={common:9,uncommon:1.9,rare:.35,legendary:0};
