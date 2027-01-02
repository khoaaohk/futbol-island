/**
 * The animals of the sea book (seaBook.ts): one id each, shared by the cast, the seen rule (seen.ts), what is kept on the device (saves.ts) and
 * the pages (seaPages.ts). An id never changes. Pure data. This file comes with the dive (fetched when you get into the water), so only what the dive
 * itself needs stands here; pages, chapters, colours and drawings come with the book.
 *
 * A NEW ANIMAL: 1. its id here, its page and its place in PARTS in seaPages.ts. 2. As long as it does not swim in the sea, its id stands in COMING.
 * 3. Only if the cast calls it something else, add that name to CALLED. The book, the count, the badge, the seen rule and the drawing follow.
 */
/** The sea cave's own list (lib/cave/caveBook.ts): there only with its switch on, so without it nobody of them is counted. Its ids join at the end; the types know only the sea's. */
export const MORE=(globalThis as {__fiCave?:{book?:import('../cave/caveBook').CaveBook}}).__fiCave?.book;
const joined=<A extends readonly string[]>(a:A):A=>MORE?[...a,...MORE.ids] as unknown as A:a;
/** Everybody with a page. The book has its own order (seaHomes.ts: by where they live, who is near the first reef comes first). */
export const SEA_IDS=joined(['turtle','clownfish','angelfish','parrotfish','snapper','fusilier','seahorse','crab','starfish','octopus','cuttlefish','puffer','lionfish','lobster','moray','garden-eel','stingray','eagle-ray','manta',
 'reef-shark','hammerhead','barracuda','sailfish','dolphin','sunfish','whale-shark','humpback','jelly','nautilus','lanternfish','angler',
 'orca','manatee','sea-lion','flying-fish','tuna','grouper','blue-tang','boxfish','trumpetfish','sea-dragon','tiger-shark','sawfish','giant-squid','dumbo','mantis-shrimp','hermit-crab','sea-slug','giant-clam','sea-urchin','oarfish'] as const);
export type SeaId=(typeof SEA_IDS)[number];
/** Their pages are written, but nobody can meet them yet: not in the book, not in "Seen 7 of 31". Take an id out as soon as its animal swims in the sea. */
export const COMING:readonly SeaId[]=[];
/** Who swims in the sea today: the pages of the book. */
export const BOOK:readonly SeaId[]=SEA_IDS.filter(id=>!COMING.includes(id));
export const LIVING:ReadonlySet<SeaId>=new Set(BOOK);
/** Where the cast (castList.ts CastKind) has a shorter name. */
export const CALLED:Readonly<Record<string,SeaId>>={eagle:'eagle-ray',eel:'garden-eel',angel:'angelfish',parrot:'parrotfish',clown:'clownfish',lantern:'lanternfish'};
const KNOWN=new Set<string>(SEA_IDS);
/** The page of an animal by the name the cast, the shoals or the giants give it; null = it has none. */
export const idOf=(kind:string):SeaId|null=>KNOWN.has(kind)?kind as SeaId:Object.prototype.hasOwnProperty.call(CALLED,kind)?CALLED[kind]:null;
/** Its name, where that is more than its id with a capital letter. */
const FULL:Partial<Record<SeaId,string>>={...MORE?.names,turtle:'Sea turtle',puffer:'Pufferfish',moray:'Moray eel',manta:'Manta ray',jelly:'Jellyfish',angler:'Anglerfish',dumbo:'Dumbo octopus'};
/** One line on a card of a phone 320 wide: 14 letters at most. */
export const NAMES=Object.fromEntries(SEA_IDS.map(id=>[id,FULL[id]??id[0].toUpperCase()+id.slice(1).replace('-',' ')])) as Readonly<Record<SeaId,string>>;
/** How near it must be to know it (metres from the lens): about 40 points long on a phone's glass, a school a little sooner than one fish. Whoever swims right up to it has seen it anyway (seen.ts CLOSE). */
export const NEAR:Readonly<Record<SeaId,number>>={...MORE?.near,turtle:20,clownfish:6,angelfish:11,parrotfish:10,snapper:12,fusilier:12,seahorse:6,crab:7,starfish:7,octopus:12,cuttlefish:11,puffer:9,lionfish:10,lobster:9,moray:9,'garden-eel':12,stingray:12,'eagle-ray':22,manta:28,
 'reef-shark':24,hammerhead:28,barracuda:22,sailfish:28,dolphin:26,sunfish:28,'whale-shark':38,humpback:38,jelly:14,nautilus:11,lanternfish:9,angler:11,
 orca:34,manatee:26,'sea-lion':22,'flying-fish':12,tuna:22,grouper:18,'blue-tang':10,boxfish:8,trumpetfish:12,'sea-dragon':8,'tiger-shark':30,sawfish:26,'giant-squid':32,dumbo:10,'mantis-shrimp':13,'hermit-crab':7,'sea-slug':6,'giant-clam':14,'sea-urchin':7,oarfish:30};
