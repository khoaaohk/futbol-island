/**
 * Shared sellable-goods registry for the East Coast Farmers Market (island jobs + fishing agents).
 * Each agent owns its own section below; keep the other sections intact when editing.
 * Prices are in-game coins (never real money). Selling rules and the daily soft cap live in ./market.ts.
 * Economy reference: docs/economy.md. Since Oct 14 2026 every SELL VALUE comes from lib/economy.ts (fish: fishSellValue by rarity;
 * produce: PRODUCE_SELL, applied just below the produce list; beach finds: beachFindValue via BEACH_FINDS). A `price:` literal in the
 * produce list is only the fallback for a good not yet in PRODUCE_SELL: add new kinds there.
 */
import {PRODUCE_SELL,fishSellValue,produceSellValue,LADDER_EXEMPT_RARITY} from '../../economy';
export type GoodKind='produce'|'fish'|'beach';// 'beach': beachcombing finds (lib/town/beachcombing.ts, Oct 14 2026)
export type Good={
 id:string;kind:GoodKind;name:string;plural:string;
 /** Coins per item at full price. */
 price:number;
 /** Swatch for HUD chips and 3D instances (hex). */
 color:string;
 /** One-line football lesson shown when the good is gathered or sold (AGENTS.md: every feature teaches football). */
 lesson:string;
 source?:string;
 /** Fish and beach finds: their rarity. Rare and legendary goods are exempt from the market's same-kind ladder (lib/economy.ts). */
 rarity?:string;
};

// --- Produce (island jobs agent: lib/town/jobs/*, community garden) ---
export const PRODUCE_GOODS:Good[]=[
 {id:'orange',kind:'produce',name:'Orange',plural:'Oranges',price:3,color:'#f08a2c',
  lesson:'Half-time oranges are mostly water, so they rehydrate you, plus quick natural sugar for energy.'},
 {id:'cherry',kind:'produce',name:'Cherries',plural:'Cherries',price:3,color:'#b3263a',
  lesson:'Bournemouth are "the Cherries": cherry orchards grew beside their Dean Court ground.'},
 {id:'strawberry',kind:'produce',name:'Strawberry',plural:'Strawberries',price:2,color:'#e0413f',
  lesson:'Fruit is carbohydrate, your muscles\' main sprint fuel. Snack on it before training.'},
 {id:'tomato',kind:'produce',name:'Tomato',plural:'Tomatoes',price:2,color:'#d9502e',
  lesson:'Colourful veg gives vitamins and minerals that help you recover between matches.'},
 {id:'carrot',kind:'produce',name:'Carrot',plural:'Carrots',price:2,color:'#ee9a3a',
  lesson:'Recover after training with a real meal: veg, carbs, protein and water.'},
 // Coral Cay Farm (Sep 30 2026): the Harvest day crops; the farmer's share of each harvest goes to the basket (lib/town/jobs/harvestShare.ts). Lessons ≤ 85 chars, from the
 // FIFA nutrition guide the Harvest day job cites (carbohydrate = main fuel; fruit/veg = vitamins; drink water, more in the heat).
 {id:'banana',kind:'produce',name:'Banana',plural:'Bananas',price:2,color:'#f5d94a',
  lesson:'A banana is easy carbohydrate: a good small snack an hour or two before you play.'},
 {id:'mango',kind:'produce',name:'Mango',plural:'Mangoes',price:3,color:'#f0a23a',
  lesson:'Mango gives carbs for running and vitamin C, which helps keep you fit to play.'},
 {id:'pepper',kind:'produce',name:'Pepper',plural:'Peppers',price:2,color:'#d9534a',
  lesson:'Peppers are full of vitamin C, which helps keep your body healthy for training.'},
 {id:'greens',kind:'produce',name:'Leafy greens',plural:'Leafy greens',price:2,color:'#6fae4f',
  lesson:'Leafy greens give iron, which helps your blood carry oxygen to running muscles.'},
 {id:'sweet-potato',kind:'produce',name:'Sweet potato',plural:'Sweet potatoes',price:2,color:'#b9774a',
  lesson:'Sweet potatoes are starchy carbs: great in your pre-match meal 3–4 hours before.'}, // Summit Isle foraging (Oct 13 2026, lib/town/summitForage.ts): coconuts shaken down from the beach palms (mangoes and oranges
 // from its fruit trees are the goods above).
 {id:'coconut',kind:'produce',name:'Coconut',plural:'Coconuts',price:3,color:'#8b5a2b',
  lesson:'Coconut water has salts (electrolytes) that help you rehydrate after you sweat.'},
 // Summit Isle orchard (Oct 14 2026, lib/town/summitOrchard.ts): papaya plants, lime, guava and avocado trees (bananas from its
 // banana plants are the Harvest day good above). Lessons ≤ 85 chars.
 {id:'papaya',kind:'produce',name:'Papaya',plural:'Papayas',price:3,color:'#f29a3a',
  lesson:'Papaya is mostly water with vitamin C: a juicy way to recover after a hot match.'},
 {id:'lime',kind:'produce',name:'Lime',plural:'Limes',price:2,color:'#8cc63f',
  lesson:'A squeeze of lime makes water tastier, so drinking enough before a game is easier.'},
 {id:'guava',kind:'produce',name:'Guava',plural:'Guavas',price:3,color:'#b5cf5a',
  lesson:'One guava has more vitamin C than an orange: it helps you stay well all season.'},
 {id:'avocado',kind:'produce',name:'Avocado',plural:'Avocados',price:3,color:'#4f7a2a',
  lesson:'Avocado has healthy fats for steady energy through a busy training week.'},
];

// Sell values (Oct 14 2026): lib/economy.ts PRODUCE_SELL is the one table; a kind missing there sells for about half its literal.
for(const g of PRODUCE_GOODS)g.price=produceSellValue(g.id,g.price);
/** Produce ids the economy table prices (a test checks every produce good is listed). */
export const PRICED_PRODUCE=Object.keys(PRODUCE_SELL);

// --- Fish (fishing agent: lib/town/fishing/*) ---
// Generated from the fishing catalogue (species, fixed prices and the verified club fact each catch teaches).
import {FISH} from '../fishing/fishCatalog';
export const FISH_GOODS:Good[]=FISH.map(f=>({id:f.id,kind:'fish',name:f.name,plural:f.plural,price:fishSellValue(f),rarity:f.rarity,color:f.color,lesson:`${f.club.name}: ${f.club.fact}`,source:f.club.source}));

// --- Beach finds (beachcombing agent: lib/town/beachcombing.ts, Oct 14 2026) ---
// Generated from BEACH_FINDS: only the sellable finds (empty shells, sea glass, driftwood). Living animals are never goods.
// Prices come from BEACH_FINDS[].value (the one table the economy agent tunes).
import {SELLABLE_FINDS} from '../beachcombing';
export const BEACH_GOODS:Good[]=SELLABLE_FINDS.map(f=>({id:f.id,kind:'beach',name:f.name,plural:f.plural,price:f.value,rarity:f.rarity,color:f.color,lesson:f.football}));

// --- Dug out of the sand (Jan 1 2027, lib/town/digging/digFinds.ts): things, sold as beach finds. The gold coin is money, never a good.
import {DIG_BASKET} from '../digging/digFinds';
export const DIG_GOODS:Good[]=DIG_BASKET.map(f=>({id:f.id,kind:'beach',name:f.name,plural:f.plural,price:f.value,rarity:f.rarity,color:f.color,lesson:f.football}));

export const GOODS:Good[]=[...PRODUCE_GOODS,...FISH_GOODS,...BEACH_GOODS,...DIG_GOODS];
export const goodById=(id:string)=>GOODS.find(g=>g.id===id);
export const isGood=(id:unknown):id is string=>typeof id==='string'&&GOODS.some(g=>g.id===id);
/** Rare and legendary catches and finds keep their full price however many were sold today (lib/economy.ts ladder). */
export const ladderExempt=(g:Pick<Good,'rarity'>|undefined)=>!!g?.rarity&&LADDER_EXEMPT_RARITY.includes(g.rarity);
