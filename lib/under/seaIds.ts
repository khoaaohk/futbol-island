/**
 * The animals of the sea book (seaBook.ts): one id each, shared by the cast, the seen rule (seen.ts), what is kept on the device (saves.ts) and
 * the pages (seaPages.ts). An id never changes. Pure data; the first download holds this file, the pages come with the book.
 *
 * A NEW ANIMAL: 1. its page stands in seaPages.ts (twelve are written ahead). 2. Add its id to LIVING below once it can really be met in the sea.
 * 3. Only if the cast calls it something else, add that name to CALLED. The book, the count, the badge, the seen rule and the drawing follow.
 */
/** Everybody with a page, in the book's order: from the first reef out into the deep. */
export const SEA_IDS=['turtle','clownfish','angelfish','parrotfish','snapper','fusilier','seahorse','crab','starfish','octopus','cuttlefish','puffer','lionfish','lobster','moray','garden-eel','stingray','eagle-ray','manta',
 'reef-shark','hammerhead','barracuda','sailfish','dolphin','sunfish','whale-shark','humpback','jelly','nautilus','lanternfish','angler'] as const;
export type SeaId=(typeof SEA_IDS)[number];
/** Who swims in the sea today. Only these are in the book and in "Seen 7 of 19". */
export const LIVING:ReadonlySet<SeaId>=new Set<SeaId>(['turtle','dolphin','octopus','jelly','eagle-ray','stingray','seahorse','garden-eel','moray','crab','angelfish','parrotfish','clownfish','lanternfish','snapper','fusilier','whale-shark','humpback','manta',
 'reef-shark','hammerhead','sunfish','puffer','lionfish','barracuda','cuttlefish','nautilus','lobster','starfish','angler','sailfish']);
/** The pages of the book. */
export const BOOK:readonly SeaId[]=SEA_IDS.filter(id=>LIVING.has(id));
/** Where the cast (castList.ts CastKind) has a shorter name. */
export const CALLED:Readonly<Record<string,SeaId>>={eagle:'eagle-ray',eel:'garden-eel',angel:'angelfish',parrot:'parrotfish',clown:'clownfish',lantern:'lanternfish'};
const KNOWN=new Set<string>(SEA_IDS);
/** The page of an animal by the name the cast, the shoals or the giants give it; null = it has none. */
export const idOf=(kind:string):SeaId|null=>KNOWN.has(kind)?kind as SeaId:Object.prototype.hasOwnProperty.call(CALLED,kind)?CALLED[kind]:null;
/** One line on a card of a phone 320 wide: 14 letters at most. */
export const NAMES:Readonly<Record<SeaId,string>>={turtle:'Sea turtle',clownfish:'Clownfish',angelfish:'Angelfish',parrotfish:'Parrotfish',snapper:'Snapper',fusilier:'Fusilier',seahorse:'Seahorse',crab:'Crab',starfish:'Starfish',octopus:'Octopus',cuttlefish:'Cuttlefish',puffer:'Pufferfish',lionfish:'Lionfish',lobster:'Lobster',
 moray:'Moray eel','garden-eel':'Garden eel',stingray:'Stingray','eagle-ray':'Eagle ray',manta:'Manta ray','reef-shark':'Reef shark',hammerhead:'Hammerhead',barracuda:'Barracuda',sailfish:'Sailfish',dolphin:'Dolphin',sunfish:'Sunfish','whale-shark':'Whale shark',humpback:'Humpback',jelly:'Jellyfish',nautilus:'Nautilus',lanternfish:'Lanternfish',angler:'Anglerfish'};
/** How near it must be to know it (metres from the lens): about 40 points long on a phone's glass, a school a little sooner than one fish. Whoever swims right up to it has seen it anyway (seen.ts CLOSE). */
export const NEAR:Readonly<Record<SeaId,number>>={turtle:20,clownfish:6,angelfish:11,parrotfish:10,snapper:12,fusilier:12,seahorse:6,crab:7,starfish:7,octopus:12,cuttlefish:11,puffer:9,lionfish:10,lobster:9,moray:9,'garden-eel':12,stingray:12,'eagle-ray':22,manta:28,
 'reef-shark':24,hammerhead:28,barracuda:22,sailfish:28,dolphin:26,sunfish:28,'whale-shark':38,humpback:38,jelly:14,nautilus:11,lanternfish:9,angler:11};
