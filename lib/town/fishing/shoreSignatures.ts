import type {FishSpecies} from './fishCatalog';

/**
 * Signature species, WAVE 1 of 3 (owner decision, 6 Nov 2026: grow the Fishbook from 73 to 150 species across all 18 spots, each
 * spot with about 4 signature species of its own, common to rare, so every area has an easy first catch and a goal to chase).
 * Wave 1 = the first six shore spots in FISH_SPOTS order: South Pier, Lifebuoy Point, Harbour Wall, North Beach Rocks, West Cove
 * and the East Jetty Spiral (24 species, 4 each). Waves 2 and 3 (the rest of the shore and the causeway; then Coral Cay, Summit
 * Isle, the boats and 4 new legends) add their own arrays the same way; nothing counts 73 or 97 anywhere (tests derive every
 * total from FISH).
 *
 * REAL football history: every `club.fact` was checked on 6 Nov 2026 against the pages in `source` / `sources` (listed again
 * with the fact in docs/fishing-content-sources.md). Review the same day (owner rule: a dish, a place name, a port or a national
 * fish is NOT a football fact): a fact either ties the animal to a real football thing (a nickname, a crest, a mascot, a club
 * name, fans' tradition) or, when no such link could be verified, is split and labelled 'Fun fish fact' ("Fun fish fact: …
 * Football: …") with a real fact about that place's club or team. Every fact names its `entity` word for word. When a nickname
 * names a boat or a family of animals rather than the exact species (Lowestoft's "Trawler Boys", Concarneau's "Thoniers", the
 * Kolkata prawn), the species is a TEACHING CHOICE and the fact never claims it.
 * ISLAND FICTION: which spot each animal lives at, and the playful half of each `story`.
 *
 * Economy (docs/fishing.md "Economy"): prices sit in their rarity's band and never depend on size. Each new species carries an
 * explicit internal `weight` (never shown) so every spot's mean catch stays within about 2 % of its old value and the legendary
 * sharks stay as hard to meet as before (tests/economy.cjs §12, tests/fishing-sell-pity.cjs, tests/fishing-signatures.cjs).
 */
const W='https://en.wikipedia.org/wiki/';
export const SIGNATURE_FISH_WAVE1:FishSpecies[]=[
 // ---- South Pier Fishing Station: open sea off the pier, fast ocean fish
 {id:'flying-fish',name:'Flying Fish',plural:'Flying Fish',rarity:'common',group:'fish',spots:['south-pier'],weight:22,price:3,size:[18,35],color:'#3f6f9e',belly:'#e6eef4',shape:'slim',shadow:'small',
  club:{name:'Flying Fish',country:'Cocos (Keeling) Islands',link:'Club name',entity:{kind:'club',name:'Flying Fish'},
   fact:'The Cocos (Keeling) Islands are tiny Australian islands in the Indian Ocean. One of the four teams in their 2003-04 football league was called Flying Fish.',
   source:'https://www.rsssf.org/tablesc/cocos04.html',sources:[W+'Soccer_in_the_Cocos_(Keeling)_Islands'],credit:'RSSSF'}},
 {id:'skipjack',name:'Skipjack Tuna',plural:'Skipjack Tuna',rarity:'uncommon',group:'fish',spots:['south-pier'],weight:5,price:5,size:[40,90],color:'#2c4a73',belly:'#dfe6ee',shape:'long',shadow:'large',
  club:{name:'Kochi United SC',country:'Japan',link:'Crest',entity:{kind:'club',name:'Kochi United'},
   fact:'Kochi United SC, from Kochi in Japan, have a leaping bonito, or skipjack tuna, drawn in the centre of their badge. In 2025 they played in the J3 League for the first time.',
   source:W+'Kochi_United_SC'}},
 {id:'white-grouper',name:'White Grouper',plural:'White Groupers',rarity:'uncommon',group:'fish',spots:['south-pier'],weight:4,price:6,size:[50,110],color:'#8a7a68',belly:'#ece4d6',shape:'round',shadow:'large',
  club:{name:'Senegal national team',country:'Senegal',link:'Fun fish fact',nickname:'Lions of Teranga',entity:{kind:'national-team',name:'Senegal'},
   fact:'Fun fish fact: thieboudienne, Senegal\'s national dish of fish and rice, is usually cooked with white grouper. Football: at their first World Cup, in 2002, Senegal reached the quarter-finals.',
   source:W+'Thieboudienne',sources:[W+'Senegal_national_football_team']}},
 {id:'albacore',name:'Albacore',plural:'Albacore',rarity:'rare',group:'fish',spots:['south-pier'],weight:2.6,price:8,size:[60,130],color:'#2b3f66',belly:'#e3e9ef',shape:'long',shadow:'huge',
  club:{name:'US Concarneau',country:'France',link:'Nickname',nickname:'Les Thoniers',entity:{kind:'club',name:'US Concarneau'},
   fact:'US Concarneau, from the fishing port of Concarneau in Brittany, France, are nicknamed "Les Thoniers", the tuna fishers. In 2023 they reached Ligue 2 for the first time.',
   source:'https://fr.wikipedia.org/wiki/US_Concarneau',sources:[W+'US_Concarneau','https://nwsport.co.uk/2022/07/15/from-sporting-cormorants-to-fish-and-rabbits-brittany-also-has-its-share-of-weird-and-wonderful-club-nicknames/'],credit:'Wikipedia (French and English)'}},

 // ---- Lifebuoy Point: warm, sandy shallows under the boardwalk
 {id:'queen-conch',name:'Queen Conch',plural:'Queen Conchs',rarity:'common',group:'shellfish',spots:['west-pier'],weight:14,price:3,size:[15,30],color:'#e0a27c',belly:'#f7d2c4',shape:'shell',shadow:'small',
  club:{name:'Bahamas national team',country:'Bahamas',link:'Fun fish fact',nickname:'Baha Boyz',entity:{kind:'national-team',name:'Baha Boyz'},
   fact:'Fun fish fact: conch, a big sea snail, is the national dish of the Bahamas. Football: the Bahamas team, the "Baha Boyz", won their first match in 1971, 4-2 against the Dominican Republic.',
   source:W+'Bahamian_cuisine',sources:[W+'Bahamas_national_football_team']}},
 {id:'cockle',name:'Common Cockle',plural:'Common Cockles',rarity:'common',group:'shellfish',spots:['west-pier'],weight:12,price:3,size:[3,6],color:'#cdb894',belly:'#f2e8d4',shape:'shell',shadow:'small',
  club:{name:'Swansea City',country:'Wales',link:'Fun fish fact',nickname:'The Swans',entity:{kind:'club',name:'Swansea City'},
   fact:'Fun fish fact: cockles from Penclawdd, a village near Swansea in Wales, are famous at Swansea Market. Football: in 2011 Swansea City became the first Welsh club to play in the Premier League.',
   source:W+'Penclawdd',sources:[W+'Swansea_City_A.F.C.']}},
 {id:'dover-sole',name:'Dover Sole',plural:'Dover Sole',rarity:'uncommon',group:'fish',spots:['west-pier'],weight:10,price:5,size:[25,50],color:'#8f7a5c',belly:'#efe6d2',shape:'round',shadow:'medium',
  club:{name:'Dover Athletic',country:'England',link:'Fun fish fact',nickname:'The Whites',entity:{kind:'club',name:'Dover Athletic'},
   fact:'Fun fish fact: the Dover sole is named after Dover, the English port that landed the most sole in the 1800s. Football: Dover Athletic, founded in 1983, play at the Crabble Athletic Ground.',
   source:W+'Common_sole',sources:[W+'Dover_Athletic_F.C.']}},
 {id:'mud-crab',name:'Mud Crab',plural:'Mud Crabs',rarity:'rare',group:'crab',spots:['west-pier'],weight:3,price:8,size:[12,25],color:'#5d6a4a',belly:'#e6d2a8',shape:'crab',shadow:'medium',
  club:{name:'Samut Prakan United',country:'Thailand',link:'Nickname',nickname:'The Crab Devils',entity:{kind:'club',name:'Samut Prakan United'},
   fact:'Samut Prakan United, a football club from Thailand, are nicknamed "The Crab Devils". The club was founded in 2009 and took the name Samut Prakan United in 2011.',
   source:W+'Samut_Prakan_United_F.C.'}},

 // ---- Harbour Wall: deep, cold harbour water
 {id:'pollock',name:'Pollock',plural:'Pollock',rarity:'common',group:'fish',spots:['harbour-wall'],weight:20,price:3,size:[30,80],color:'#5d6b52',belly:'#e8ead8',shape:'slim',shadow:'medium',
  club:{name:'Peterhead F.C.',country:'Scotland',link:'Fun fish fact',nickname:'The Blue Toon',entity:{kind:'club',name:'Peterhead F.C.'},
   fact:'Fun fish fact: Peterhead in Scotland is the busiest fishing port in the UK. Football: Peterhead F.C., "The Blue Toon", won Scottish League Two in 2024-25, their third title.',
   source:W+'Peterhead_F.C.',sources:[W+'Peterhead','https://spfl.co.uk/news/peterhead-secure-league-2-title']}},
 {id:'langoustine',name:'Langoustine',plural:'Langoustines',rarity:'uncommon',group:'lobster',spots:['harbour-wall'],weight:5,price:6,size:[10,24],color:'#e38a6c',belly:'#f6d2bd',shape:'lobster',shadow:'small',
  club:{name:'Fraserburgh F.C.',country:'Scotland',link:'Fun fish fact',nickname:'The Broch',entity:{kind:'club',name:'Fraserburgh F.C.'},
   fact:'Fun fish fact: Fraserburgh, in north-east Scotland, is the biggest shellfish port in Scotland. Football: Fraserburgh F.C., "The Broch", won the Highland League for the fourth time in 2021-22.',
   source:W+'Fraserburgh_F.C.',sources:[W+'Fraserburgh']}},
 {id:'flying-squid',name:'Flying Squid',plural:'Flying Squid',rarity:'uncommon',group:'squid',when:'night',spots:['harbour-wall'],price:5,size:[20,50],color:'#c76a6a',belly:'#f4d0c8',shape:'squid',shadow:'medium',
  club:{name:'Vanraure Hachinohe',country:'Japan',link:'Mascot',entity:{kind:'mascot',name:'Vanta'},
   fact:'Vanraure Hachinohe, from the port city of Hachinohe in northern Japan, have a squid mascot called Vanta. His J.League profile says he was signed after being landed at Hachinohe port.',
   source:W+'List_of_J.League_mascots',sources:['https://www.jleague.jp/mascot/2023/profile/hachinohe.html',W+'Vanraure_Hachinohe']}},
 {id:'greenland-shark',name:'Greenland Shark',plural:'Greenland Sharks',rarity:'legendary',group:'shark',spots:['harbour-wall'],weight:.8,price:15,size:[200,500],color:'#5a6066',belly:'#c9cdd0',shape:'shark',shadow:'giant',
  club:{name:'Iceland national team',country:'Iceland',link:'Fun fish fact',nickname:'Strákarnir okkar',entity:{kind:'tournament',name:'Euro 2016'},
   fact:'Fun fish fact: hákarl, fermented Greenland shark, is a national dish of Iceland. Football: at Euro 2016 Iceland, "Our Boys", beat England 2-1, and in 2018 they played their first World Cup.',
   source:W+'H%C3%A1karl',sources:[W+'Iceland_national_football_team'],credit:'Wikipedia'}},

 // ---- North Beach Rocks: tide pools and rocky ledges
 {id:'galjoen',name:'Galjoen',plural:'Galjoen',rarity:'common',group:'fish',spots:['north-rocks'],weight:12,price:3,size:[25,55],color:'#3c4046',belly:'#c9c2a8',shape:'round',shadow:'medium',
  club:{name:'South Africa national team',country:'South Africa',link:'Fun fish fact',nickname:'Bafana Bafana',entity:{kind:'national-team',name:'Bafana Bafana'},
   fact:'Fun fish fact: the galjoen is South Africa\'s national fish. Football: South Africa\'s team, "Bafana Bafana" ("the boys, the boys"), hosted and won the Africa Cup of Nations in 1996.',
   source:W+'Galjoen',sources:[W+'South_Africa_national_soccer_team']}},
 {id:'queen-scallop',name:'Queen Scallop',plural:'Queen Scallops',rarity:'common',group:'shellfish',spots:['north-rocks'],weight:12,price:2,size:[5,9],color:'#d27a5a',belly:'#f4dccb',shape:'shell',shadow:'small',
  club:{name:'F.C. Isle of Man',country:'Isle of Man',link:'Fun fish fact',nickname:'The Ravens',entity:{kind:'club',name:'F.C. Isle of Man'},
   fact:'Fun fish fact: the Isle of Man is famous for the queen scallop, the "Manx queenie". Football: F.C. Isle of Man, "The Ravens", were founded in 2019 and play at The Bowl in Douglas.',
   source:W+'Queen_scallop',sources:[W+'F.C._Isle_of_Man']}},
 {id:'red-scorpionfish',name:'Red Scorpionfish',plural:'Red Scorpionfish',rarity:'uncommon',group:'fish',spots:['north-rocks'],weight:6,price:5,size:[15,40],color:'#c4553e',belly:'#f0c09a',shape:'round',shadow:'small',
  club:{name:'Olympique de Marseille',country:'France',link:'Fun fish fact',entity:{kind:'stadium',name:'Stade Vélodrome'},
   fact:'Fun fish fact: a real Marseille bouillabaisse fish stew must include rascasse, a red scorpionfish. Football: Olympique de Marseille have played at the Stade Vélodrome since it opened in 1937.',
   source:W+'Bouillabaisse',sources:[W+'Stade_V%C3%A9lodrome']}},
 {id:'moray',name:'Moray Eel',plural:'Moray Eels',rarity:'rare',group:'eel',spots:['north-rocks'],weight:2.4,price:9,size:[60,150],color:'#4f6a3a',belly:'#c7c98a',shape:'eel',shadow:'large',
  club:{name:'Anguilla national team',country:'Anguilla',link:'Fun fish fact',entity:{kind:'federation',name:'FIFA'},
   fact:'Fun fish fact: Anguilla, a Caribbean island, is named after the Italian word for eel, because of its long, thin shape. Football: its national team has been a member of FIFA since 1996.',
   source:W+'Anguilla',sources:[W+'Anguilla_national_football_team']}},

 // ---- West Cove: where the little stream meets the sea
 {id:'river-prawn',name:'Giant River Prawn',plural:'Giant River Prawns',rarity:'common',group:'shellfish',spots:['west-cove'],weight:10,price:3,size:[12,30],color:'#6f8fa6',belly:'#e8eef2',shape:'shrimp',shadow:'small',
  club:{name:'Mohun Bagan',country:'India',link:'Fan culture',entity:{kind:'club',name:'Mohun Bagan'},
   fact:'In Kolkata, India, the prawn is the symbol of Mohun Bagan\'s fans. When Mohun Bagan beat their great rivals East Bengal in the Kolkata derby, prawn prices at the fish market shoot up.',
   source:'https://africa.espn.com/football/story/_/id/37467385/new-venue-same-menu-east-bengal-face-mohun-bagan-season-first-kolkata-derby',credit:'ESPN'}},
 {id:'hilsa',name:'Hilsa',plural:'Hilsa',rarity:'uncommon',group:'fish',spots:['west-cove'],weight:10,price:5,size:[30,55],color:'#6f8aa8',belly:'#eef1f4',shape:'slim',shadow:'medium',
  club:{name:'East Bengal',country:'India',link:'Fan culture',entity:{kind:'club',name:'East Bengal'},
   fact:'In Kolkata, India, the hilsa fish is a symbol of East Bengal\'s fans. When East Bengal beat their great rivals Mohun Bagan in the Kolkata derby, hilsa prices at the market shoot up.',
   source:'https://africa.espn.com/football/story/_/id/37467385/new-venue-same-menu-east-bengal-face-mohun-bagan-season-first-kolkata-derby',sources:[W+'Ilish'],credit:'ESPN'}},
 {id:'corvina',name:'Corvina',plural:'Corvina',rarity:'common',group:'fish',when:'sunset',spots:['west-cove'],price:3,size:[30,70],color:'#9aa0a6',belly:'#eef0ec',shape:'round',shadow:'medium',
  club:{name:'Peru national team',country:'Peru',link:'Fun fish fact',nickname:'La Blanquirroja',entity:{kind:'national-team',name:'Peru'},
   fact:'Fun fish fact: ceviche, the national dish of Peru, was traditionally made with corvina. Football: Peru wear a white shirt with a red diagonal sash, first worn at the 1936 Olympics.',
   source:W+'Ceviche',sources:[W+'Peru_national_football_team']}},
 {id:'pink-cusk-eel',name:'Pink Cusk-eel',plural:'Pink Cusk-eels',rarity:'rare',group:'fish',spots:['west-cove'],weight:3,price:8,size:[50,150],color:'#d38f84',belly:'#f4d8cf',shape:'eel',shadow:'large',
  club:{name:'Chile national team',country:'Chile',link:'Fun fish fact',nickname:'La Roja',entity:{kind:'tournament',name:'Copa América'},
   fact:'Fun fish fact: caldillo de congrio, a Chilean cusk-eel soup, is so loved that the poet Pablo Neruda wrote a poem about it. Football: Chile, "La Roja", won the Copa América in 2015 and 2016.',
   source:W+'Caldillo_de_congrio',sources:[W+'Chile_national_football_team']}},

 // ---- East Jetty Spiral: deeper water at the end of the long jetty
 {id:'sprat',name:'Sprat',plural:'Sprats',rarity:'common',group:'fish',spots:['east-pier'],weight:14,price:3,size:[8,15],color:'#5f7f96',belly:'#e9eef0',shape:'slim',shadow:'small',
  club:{name:'Holstein Kiel',country:'Germany',link:'Fun fish fact',entity:{kind:'club',name:'Holstein Kiel'},
   fact:'Fun fish fact: Kiel, on Germany\'s Baltic coast, gave its name to smoked "Kieler Sprotten" (Kiel sprats). Football: Holstein Kiel, the city\'s club, first played in the Bundesliga in 2024-25.',
   source:W+'Holstein_Kiel',sources:['https://de.wikipedia.org/wiki/Kieler_Sprotte'],credit:'Wikipedia (English and German)'}},
 {id:'plaice',name:'Plaice',plural:'Plaice',rarity:'common',group:'fish',when:'night',spots:['east-pier'],price:3,size:[25,60],color:'#7d6a4c',belly:'#f0e8d8',shape:'round',shadow:'medium',
  club:{name:'Lowestoft Town',country:'England',link:'Nickname',nickname:'Trawler Boys',entity:{kind:'club',name:'Lowestoft Town'},
   fact:'Lowestoft Town, from the seaside town of Lowestoft in Suffolk, England, are nicknamed the "Trawler Boys". A trawler is a fishing boat that pulls a big net. The club began in 1887.',
   source:W+'Lowestoft_Town_F.C.',sources:[W+'Fishing_trawler']}},
 {id:'ghost-crab',name:'Ghost Crab',plural:'Ghost Crabs',rarity:'uncommon',group:'crab',spots:['east-pier'],weight:5,price:5,size:[4,8],color:'#e0d2b0',belly:'#f4ecd8',shape:'crab',shadow:'small',
  club:{name:'Panamá Viejo F.C.',country:'Panama',link:'Nickname',nickname:'Los Cangrejeros',entity:{kind:'club',name:'Panamá Viejo F.C.'},
   fact:'Panamá Viejo F.C., nicknamed "Los Cangrejeros" (the Crabbers), won the Panamanian championship in 2000-01. It was their only title before the club closed in 2001.',
   source:W+'Panam%C3%A1_Viejo_F.C.'}},
 {id:'reef-squid',name:'Reef Squid',plural:'Reef Squid',rarity:'rare',group:'squid',spots:['east-pier'],weight:2.4,price:8,size:[15,38],color:'#b9a28a',belly:'#f2e4d6',shape:'squid',shadow:'medium',
  club:{name:'Club Atlético Platense',country:'Argentina',link:'Nickname',nickname:'Los Calamares',entity:{kind:'club',name:'Platense'},
   fact:'Platense from Argentina are "Los Calamares", the Squids: a journalist said they moved "like a squid in its ink". In 2025 they won their first league title, 1-0 against Huracán.',
   source:W+'Club_Atl%C3%A9tico_Platense'}},
];

/**
 * Signature species, WAVE 2 of 3 (6 Nov 2026): the next six shore spots in FISH_SPOTS order, the three causeway posts (Seawall
 * Gate Sands, Channel Bend, Turtle Bank) and the three Coral Cay beaches (Coral Garden Beach, Sharks Beach Point, Farm Beach),
 * 4 each. Same rules as wave 1 after its review: every fact names a real football entity word for word with a source that states
 * it; STRONG links (the animal itself is the football link: a player's nickname, a club nickname, a mascot) where one could be
 * verified, otherwise a labelled "Fun fish fact: … Football: …". When a nickname only says "shark", "crab", "octopus" or
 * "lobster", the exact species is a TEACHING CHOICE and the fact never claims it. Sources and the cut list:
 * docs/fishing-content-sources.md ("Wave 2"). Which spot each animal lives at, and the playful half of each story, are island fiction.
 */
export const SIGNATURE_FISH_WAVE2:FishSpecies[]=[
 // ---- Seawall Gate Sands: warm sandy shallows by the seawall stones
 {id:'green-shore-crab',name:'Green Shore Crab',plural:'Green Shore Crabs',rarity:'common',group:'crab',spots:['causeway-gate'],weight:22,price:3,size:[5,9],color:'#4f6a3c',belly:'#d9cf96',shape:'crab',shadow:'small',
  club:{name:'Ray Wilkins',country:'England',link:'Nickname',nickname:'The Crab',entity:{kind:'player',name:'Ray Wilkins'},
   fact:'England midfielder Ray Wilkins was nicknamed "The Crab" by his manager Ron Atkinson, because he was said to pass the ball sideways so often.',
   source:'https://www.irishtimes.com/sport/soccer/english-soccer/1.3450328',credit:'The Irish Times'}},
 {id:'stone-crab',name:'Stone Crab',plural:'Stone Crabs',rarity:'uncommon',group:'crab',spots:['causeway-gate'],weight:6,price:5,size:[8,14],color:'#8a5a3a',belly:'#efd8b8',shape:'crab',shadow:'small',
  club:{name:'Inter Miami CF',country:'United States',link:'Fun fish fact',entity:{kind:'club',name:'Inter Miami CF'},
   fact:'Fun fish fact: Florida\'s stone crab hides in holes by dock pilings and can grow back a lost claw. Football: in 2023 Lionel Messi joined Inter Miami CF, the club from Miami, Florida.',
   source:'https://en.wikipedia.org/wiki/Inter_Miami_CF',sources:[W+'Florida_stone_crab','https://myfwc.com/fishing/saltwater/recreational/stone-crab/']}},
 {id:'cuttlefish',name:'Common Cuttlefish',plural:'Common Cuttlefish',rarity:'uncommon',group:'squid',when:'sunset',spots:['causeway-gate'],price:5,size:[15,35],color:'#8c7a62',belly:'#efe4d2',shape:'squid',shadow:'medium',
  club:{name:'Recreativo de Huelva',country:'Spain',link:'Fun fish fact',entity:{kind:'club',name:'Recreativo de Huelva'},
   fact:'Fun fish fact: cuttlefish change colour in a flash, and they are a famous catch in Huelva, Spain, whose people are nicknamed "choqueros". Football: Recreativo de Huelva, founded in 1889, is Spain\'s oldest club.',
   source:'https://www.laliga.com/en-ES/news/recreativo-125-years-of-history',sources:[W+'Common_cuttlefish','https://www.barcelo.com/guia-turismo/en/spain/huelva/things-to-do/cuisine-of-huelva/'],credit:'LaLiga'}},
 {id:'red-lipped-batfish',name:'Red-lipped Batfish',plural:'Red-lipped Batfish',rarity:'rare',group:'fish',spots:['causeway-gate'],weight:2.6,price:8,size:[15,25],color:'#8a7a6a',belly:'#e9ddc9',shape:'angler',shadow:'small',
  club:{name:'Ecuador national team',country:'Ecuador',link:'Fun fish fact',nickname:'La Tri',entity:{kind:'national-team',name:'Ecuador'},
   fact:'Fun fish fact: the red-lipped batfish of the Galápagos Islands has bright red lips and walks on the sand with its fins. Football: Ecuador, "La Tri", played their first World Cup in 2002.',
   source:W+'Ecuador_national_football_team',sources:[W+'Red-lipped_batfish']}},

 // ---- Channel Bend: the deep open channel under the causeway
 {id:'tarpon',name:'Tarpon',plural:'Tarpon',rarity:'common',group:'fish',spots:['causeway-channel'],weight:20,price:3,size:[60,150],color:'#5f7f96',belly:'#eef2f4',shape:'long',shadow:'large',
  club:{name:'Tampa Bay Rowdies',country:'United States',link:'Fun fish fact',entity:{kind:'club',name:'Tampa Bay Rowdies'},
   fact:'Fun fish fact: the tarpon of Florida\'s coasts can grow over 2 m long and gulps air at the surface. Football: the Tampa Bay Rowdies from Florida won the 1975 Soccer Bowl in their very first season.',
   source:W+'Tampa_Bay_Rowdies_(1975%E2%80%931993)',sources:['https://myfwc.com/wildlifehabitats/profiles/saltwater/tarpon/tarpon/']}},
 {id:'european-lobster',name:'European Lobster',plural:'European Lobsters',rarity:'uncommon',group:'lobster',spots:['causeway-channel'],weight:4,price:5,size:[25,50],color:'#2f4f7a',belly:'#d9c69a',shape:'lobster',shadow:'medium',
  club:{name:'Redhill F.C.',country:'England',link:'Nickname',nickname:'The Lobsters',entity:{kind:'club',name:'Redhill F.C.'},
   fact:'Redhill F.C., from Surrey in England, are nicknamed "the Lobsters", and their youth teams are the "Little Lobsters". The nickname came from a competition to replace their old one, "The Reds".',
   source:'https://redhillfc.com',sources:['https://worldgroundhop.blogspot.com/2012/12/redhill.html',W+'Homarus_gammarus'],credit:'Redhill F.C.'}},
 {id:'silky-shark',name:'Silky Shark',plural:'Silky Sharks',rarity:'rare',group:'shark',spots:['causeway-channel'],weight:2.4,price:9,size:[80,200],color:'#6e7f8c',belly:'#eef0f0',shape:'shark',shadow:'huge',
  club:{name:'Joel Sánchez',country:'Mexico',link:'Nickname',nickname:'Tiburón',entity:{kind:'player',name:'Joel Sánchez'},
   fact:'Chivas defender Joel Sánchez got the nickname "Tiburón", the Shark, at a youth trial, when another boy said he looked like a shark. In 1997 he won the Mexican league with Chivas.',
   source:'https://chivasdecorazon.com.mx/en/noticias/41284/TOP-5-momentos-de-Joel-Tiburn-Snchez-con-Chivas',sources:['https://espndeportes.espn.com/futbol/mexico/nota/_/id/6919064'],credit:'Chivas'}},
 {id:'spider-crab',name:'Japanese Spider Crab',plural:'Japanese Spider Crabs',rarity:'rare',group:'crab',spots:['causeway-channel'],weight:2.4,price:8,size:[40,250],color:'#d0743f',belly:'#f4d8b8',shape:'crab',shadow:'huge',
  club:{name:'Shimizu S-Pulse',country:'Japan',link:'Fun fish fact',entity:{kind:'club',name:'Shimizu S-Pulse'},
   fact:'Fun fish fact: the Japanese spider crab of Suruga Bay, in Shizuoka, has the longest legs of any crab. Football: Shizuoka\'s club Shimizu S-Pulse was a founding member of the J.League.',
   source:W+'Shimizu_S-Pulse',sources:['https://www.nationalgeographic.com/photo-of-the-day/photo/japan-giant-crab-diving',W+'Suruga_Bay']}},

 // ---- Turtle Bank: clear sandy shallows and sea grass
 {id:'checkered-puffer',name:'Checkered Puffer',plural:'Checkered Puffers',rarity:'common',group:'fish',spots:['turtle-bank'],weight:22,price:3,size:[10,25],color:'#6f6a42',belly:'#f2eed8',shape:'round',shadow:'small',
  club:{name:'Baiaco',country:'Brazil',link:'Nickname',nickname:'Baiacu',entity:{kind:'player',name:'Baiaco'},
   fact:'Bahia star Edvaldo dos Santos was nicknamed "Baiacu", Brazilian for pufferfish, by his grandma. A coach changed it to Baiaco, and Baiaco won 10 titles with Bahia.',
   source:'https://www.correio24horas.com.br/noticia/nid/baiaco-alma-tricolor-e-amor-por-sao-francisco-do-conde/',sources:['https://ecoregistros.org/site_en/especie.php?id=5757'],credit:'Correio (Brazil)'}},
 {id:'southern-stingray',name:'Southern Stingray',plural:'Southern Stingrays',rarity:'uncommon',group:'ray',spots:['turtle-bank'],weight:5,price:5,size:[50,150],color:'#7a6e58',belly:'#f2ecdc',shape:'ray',shadow:'large',
  club:{name:'Cayman Islands national team',country:'Cayman Islands',link:'Fun fish fact',entity:{kind:'national-team',name:'Cayman Islands'},
   fact:'Fun fish fact: at Stingray City in the Cayman Islands, southern stingrays learned that the sound of a boat engine means food. Football: the Cayman Islands have been FIFA members since 1992.',
   source:W+'Cayman_Islands_national_football_team',sources:[W+'Stingray_City,_Grand_Cayman']}},
 {id:'moreton-bay-bug',name:'Moreton Bay Bug',plural:'Moreton Bay Bugs',rarity:'uncommon',group:'lobster',when:'night',spots:['turtle-bank'],price:5,size:[10,20],color:'#9a6a46',belly:'#f0d8b8',shape:'lobster',shadow:'small',
  club:{name:'Brisbane Roar',country:'Australia',link:'Fun fish fact',entity:{kind:'club',name:'Brisbane Roar'},
   fact:'Fun fish fact: the Moreton Bay bug is a flat lobster that buries itself in the sand by day, caught mostly off Queensland. Football: Queensland\'s Brisbane Roar went a record 36 A-League games unbeaten.',
   source:W+'Brisbane_Roar_FC',sources:['https://www.sydneyfishmarket.com.au/species/moreton-bay-bug/']}},

 {id:'bonefish',name:'Bonefish',plural:'Bonefish',rarity:'rare',group:'fish',spots:['turtle-bank'],weight:2.4,price:8,size:[30,75],color:'#9fb0b8',belly:'#f2f5f4',shape:'slim',shadow:'medium',
  club:{name:'Belize national team',country:'Belize',link:'Fun fish fact',nickname:'The Jaguars',entity:{kind:'national-team',name:'Belize'},
   fact:'Fun fish fact: bonefish cruise the clear, shallow flats of Belize looking for crabs and shrimps. Football: Belize, "the Jaguars", reached their first big tournament at the 2013 Gold Cup.',
   source:W+'Belize_national_football_team',sources:['https://www.bonefishtarpontrust.org/blog/2020-04-27-a-summary-of-btts-conservation-work-in-belize-and-mexico/']}},

 // ---- Coral Garden Beach: the coral just offshore
 {id:'clownfish',name:'Red Sea Clownfish',plural:'Red Sea Clownfish',rarity:'common',group:'fish',spots:['coral-garden'],weight:20,price:3,size:[8,14],color:'#e0742a',belly:'#f6c08a',shape:'round',shadow:'small',
  club:{name:'Egypt national team',country:'Egypt',link:'Fun fish fact',nickname:'The Pharaohs',entity:{kind:'national-team',name:'Egypt'},
   fact:'Fun fish fact: Red Sea clownfish live among stinging sea anemones, and fish and anemone look after each other. Football: Egypt, on the Red Sea, have won the Africa Cup of Nations a record 7 times.',
   source:W+'Egypt_national_football_team',sources:[W+'Red_Sea_clownfish']}},
 {id:'disc-abalone',name:'Disc Abalone',plural:'Disc Abalones',rarity:'uncommon',group:'shellfish',spots:['coral-garden'],weight:6,price:5,size:[8,20],color:'#7a6a5a',belly:'#cfe0e0',shape:'shell',shadow:'small',
  club:{name:'Jeju SK FC',country:'South Korea',link:'Fun fish fact',entity:{kind:'club',name:'Jeju SK FC'},
   fact:'Fun fish fact: the haenyeo women divers of Jeju Island, in Korea, dive 10 m without air tanks to gather abalone. Football: Jeju SK FC, the island\'s club, play in Korea\'s top league, the K League 1.',
   source:W+'Jeju_SK_FC',sources:['https://ich.unesco.org/en/RL/culture-of-jeju-haenyeo-women-divers-01068']}},
 {id:'humphead-wrasse',name:'Humphead Wrasse',plural:'Humphead Wrasse',rarity:'rare',group:'fish',spots:['coral-garden'],weight:2.6,price:8,size:[60,200],color:'#3f8a7a',belly:'#bfe0cf',shape:'round',shadow:'huge',
  club:{name:'North Queensland Fury',country:'Australia',link:'Fun fish fact',entity:{kind:'club',name:'North Queensland Fury'},
   fact:'Fun fish fact: the giant humphead wrasse lives all along the Great Barrier Reef and is now protected. Football: North Queensland Fury, from Townsville on the reef\'s coast, played in the A-League from 2009 to 2011.',
   source:W+'North_Queensland_Fury_FC',sources:['https://australian.museum/learn/animals/fishes/humphead-maori-wrasse-cheilinus-undulatus/']}},
 {id:'reef-octopus',name:'Caribbean Reef Octopus',plural:'Caribbean Reef Octopuses',rarity:'rare',group:'octopus',when:'night',spots:['coral-garden'],price:9,size:[30,60],color:'#4f8a8a',belly:'#cfe8e0',shape:'octopus',shadow:'medium',
  club:{name:'Luis Arconada',country:'Spain',link:'Nickname',nickname:'El Pulpo',entity:{kind:'player',name:'Luis Arconada'},
   fact:'Real Sociedad and Spain goalkeeper Luis Arconada was known as "El Pulpo", the Octopus, because he seemed to have arms everywhere. He won two Spanish league titles with Real Sociedad.',
   source:W+'Luis_Arconada',sources:['https://www.cfclassics.co/players/lists/keepersspain/greatest-spanish-goalkeepers.htm']}},

 // ---- Sharks Beach Point: the open sea starts here
 {id:'tiger-shark',name:'Tiger Shark',plural:'Tiger Sharks',rarity:'rare',group:'shark',spots:['sharks-beach'],weight:2.4,price:9,size:[100,300],color:'#7a7466',belly:'#efece2',shape:'shark',shadow:'huge',
  club:{name:'Ferran Torres',country:'Spain',link:'Nickname',nickname:'El Tiburón',entity:{kind:'player',name:'Ferran Torres'},
   fact:'Spain striker Ferran Torres was nicknamed "tiburón", the Shark, by his teammates in 2023. It started as a joke with Eric García and Iñigo Martínez.',
   source:'https://rfef.es/es/noticias/la-dentellada-perfecta-del-tiburon-ferran',credit:'RFEF (Spanish football federation)'}},
 {id:'whitetip-reef-shark',name:'Whitetip Reef Shark',plural:'Whitetip Reef Sharks',rarity:'rare',group:'shark',when:'night',spots:['sharks-beach'],price:9,size:[80,160],color:'#6f7678',belly:'#eef0ee',shape:'shark',shadow:'large',
  club:{name:'Persebaya Surabaya',country:'Indonesia',link:'Mascot',entity:{kind:'mascot',name:'Zoro'},
   fact:'Persebaya Surabaya, from Indonesia, have a shark mascot called Zoro and a crocodile called Jojo: both animals are on the club badge, and the city\'s name is said to come from them.',
   source:'https://www.bola.com/indonesia/read/4108637/',sources:['https://shopee.co.id/inspirasi-shopee/lucu-dan-menggemaskan-yuk-kenalan-dengan-5-maskot-klub-sepakbola-shopee-liga-1-2019/'],credit:'Bola.com'}},
 {id:'parrotfish',name:'Stoplight Parrotfish',plural:'Stoplight Parrotfish',rarity:'common',group:'fish',spots:['sharks-beach'],weight:22,price:3,size:[25,50],color:'#2f9a7a',belly:'#e8c070',shape:'round',shadow:'medium',
  club:{name:'Curaçao national team',country:'Curaçao',link:'Fun fish fact',entity:{kind:'national-team',name:'Curaçao'},
   fact:'Fun fish fact: parrotfish nibble coral, and the bits they leave behind help make Curaçao\'s white sandy beaches. Football: in 2025 Curaçao became the smallest nation ever to qualify for a World Cup.',
   source:'https://www.clickondetroit.com/sports/2025/11/19/curacao-makes-history-as-smallest-nation-by-population-to-qualify-for-a-world-cup/',sources:['https://www.curacaochronicle.com/post/main/parrotfish-the-unsung-guardians-of-curacaos-coral-reefs'],credit:'AP News'}},
 {id:'wahoo',name:'Wahoo',plural:'Wahoo',rarity:'uncommon',group:'fish',spots:['sharks-beach'],weight:6,price:5,size:[90,200],color:'#2f5a86',belly:'#e4ecf2',shape:'long',shadow:'large',
  club:{name:'Bermuda national team',country:'Bermuda',link:'Fun fish fact',entity:{kind:'national-team',name:'Bermuda'},
   fact:'Fun fish fact: wahoo are among the fastest fish in the sea, and Bermuda\'s reefs are famous for them. Football: in 2019 Bermuda played at the Gold Cup for the very first time.',
   source:'https://inside.fifa.com/news/debutants-bermuda-guyana-break-new-ground',sources:['https://www.saltwatersportsman.com/wahoo-fishing-bermuda-bahamas/'],credit:'FIFA'}},

 // ---- Farm Beach: the sunny sandy bottom below Coral Cay Farm
 {id:'lebranche-mullet',name:'Lebranche Mullet',plural:'Lebranche Mullet',rarity:'common',group:'fish',spots:['farm-beach'],weight:22,price:3,size:[30,60],color:'#6f7f86',belly:'#eef0ee',shape:'slim',shadow:'medium',
  club:{name:'Avaí FC',country:'Brazil',link:'Fun fish fact',entity:{kind:'club',name:'Avaí'},
   fact:'Fun fish fact: every winter, big shoals of mullet swim up Brazil\'s coast to Florianópolis to lay their eggs. Football: the Florianópolis club Avaí have a lion mascot, the "Leão da Ilha", Lion of the Island.',
   source:'https://maquinadoesporte.com.br/futebol/umbro-homenageia-mascote-em-nova-camisa-2-do-avai',sources:['https://www.brasildefato.com.br/2021/06/25/pesca-da-tainha-a-tradicao-que-inspirou-exupery-em-florianopolis-e-ainda-resiste'],credit:'Máquina do Esporte (Brazil)'}},
 {id:'john-dory',name:'John Dory',plural:'John Dory',rarity:'uncommon',group:'fish',spots:['farm-beach'],weight:7,price:5,size:[25,60],color:'#a8a08a',belly:'#e8e2d0',shape:'round',shadow:'medium',
  club:{name:'New Zealand national team',country:'New Zealand',link:'Fun fish fact',entity:{kind:'national-team',name:'New Zealand'},
   fact:'Fun fish fact: the John Dory has a big dark spot on each side, like an eye, and lives around New Zealand\'s North Island. Football: New Zealand left the 2010 World Cup unbeaten, after three draws.',
   source:'https://stabroeknews.com/2010/06/25/sports/paraguay-progress-nz-exit-unbeaten',sources:[W+'John_Dory'],credit:'Stabroek News'}},
 {id:'snook',name:'Common Snook',plural:'Common Snook',rarity:'uncommon',group:'fish',when:'sunset',spots:['farm-beach'],price:6,size:[40,100],color:'#8a8a6a',belly:'#eeeee2',shape:'long',shadow:'large',
  club:{name:'Costa Rica national team',country:'Costa Rica',link:'Fun fish fact',entity:{kind:'national-team',name:'Costa Rica'},
   fact:'Fun fish fact: common snook hunt where rivers meet the sea on Costa Rica\'s Caribbean coast. Football: at the 2014 World Cup, Costa Rica reached the quarter-finals for the first time.',
   source:'https://www.thestar.com.my/sport/football/2014/06/30/costa-rica-beat-greece-on-penalties-to-make-last-eight-debut',sources:['https://ticotravel.com/costa-rica-snook-fishing/'],credit:'The Star'}},
 {id:'mantis-shrimp',name:'Japanese Mantis Shrimp',plural:'Japanese Mantis Shrimps',rarity:'rare',group:'shellfish',spots:['farm-beach'],weight:2.4,price:8,size:[10,20],color:'#8a9a6a',belly:'#e8eccf',shape:'shrimp',shadow:'small',
  club:{name:'Japan national team',country:'Japan',link:'Fun fish fact',nickname:'Samurai Blue',entity:{kind:'national-team',name:'Japan'},
   fact:'Fun fish fact: mantis shrimps dig long U-shaped burrows in the soft seabed, and in Japan they are a sushi called shako. Football: Japan, the "Samurai Blue", co-hosted the 2002 World Cup with South Korea.',
   source:W+'Japan_national_football_team',sources:[W+'Oratosquilla_oratoria']}},
];

/**
 * Signature species, WAVE 3 of 3 (6 Nov 2026): Summit Isle's four shore spots (Boulder Cove, Palm Point, Lookout Rocks, Drop-off
 * Ledge: 4 new each) and the two deep-sea boats (13 new deep-sea specials, shared by both boats like the old ones, since they fish
 * the same deep water). Same rules as waves 1 and 2: every fact names a real football entity word for word, with a source that
 * states it. Only one STRONG link could be verified in this wave (Aldosivi, "Tiburón"); every other fact is a labelled "Fun fish
 * fact: … Football: …" (owner approved, 6 Nov 2026). When a nickname only says "shark", the species is a TEACHING CHOICE and the
 * fact never claims it. Sources, verdicts and the cut list: docs/fishing-content-sources.md ("Wave 3"). Which spot each animal
 * lives at, and the playful half of each story, are island fiction.
 */
const BOATS:FishSpecies['spots']=['deep-sea-boat','deep-sea-boat-west'];
export const SIGNATURE_FISH_WAVE3:FishSpecies[]=[
 // ---- Boulder Cove: shy animals in the cracks between the boulders
 {id:'garibaldi',name:'Garibaldi',plural:'Garibaldis',rarity:'common',group:'fish',spots:['summit-cove'],weight:14,price:3,size:[15,30],color:'#f07a1e',belly:'#f6a050',shape:'round',shadow:'small',
  club:{name:'LA Galaxy',country:'United States',link:'Fun fish fact',entity:{kind:'club',name:'LA Galaxy'},
   fact:'Fun fish fact: the bright orange garibaldi is California\'s state marine fish, and the male guards his nest on the rocks. Football: in 2007 LA Galaxy, from the Los Angeles area, signed David Beckham.',
   source:W+'LA_Galaxy',sources:[W+'Garibaldi_(fish)']}},
 {id:'goose-barnacle',name:'Goose Barnacle',plural:'Goose Barnacles',rarity:'common',group:'shellfish',spots:['summit-cove'],weight:24,price:2,size:[3,8],color:'#5a4a3e',belly:'#e8c8a8',shape:'shell',shadow:'small',
  club:{name:'Deportivo de La Coruña',country:'Spain',link:'Fun fish fact',entity:{kind:'club',name:'Deportivo de La Coruña'},
   fact:'Fun fish fact: goose barnacles cling in clumps to rocks on the north-east Atlantic coast, and in Galicia, Spain, they are a prized catch. Football: Deportivo de La Coruña, from Galicia, won La Liga in 1999-2000.',
   source:W+'Deportivo_de_La_Coru%C3%B1a',sources:[W+'Pollicipes_pollicipes']}},
 {id:'wolf-eel',name:'Wolf Eel',plural:'Wolf Eels',rarity:'uncommon',group:'fish',spots:['summit-cove'],weight:4,price:5,size:[60,200],color:'#7a7f7a',belly:'#c8c4b0',shape:'eel',shadow:'large',
  club:{name:'San Jose Earthquakes',country:'United States',link:'Fun fish fact',entity:{kind:'club',name:'San Jose Earthquakes'},
   fact:'Fun fish fact: the wolf eel is really a wolffish, and a pair shares one rocky cave for life, from Japan to Northern California. Football: the San Jose Earthquakes from California won the MLS Cup in 2001 and 2003.',
   source:W+'San_Jose_Earthquakes',sources:[W+'Wolf_eel']}},
 {id:'sarcastic-fringehead',name:'Sarcastic Fringehead',plural:'Sarcastic Fringeheads',rarity:'rare',group:'fish',spots:['summit-cove'],weight:2.4,price:8,size:[10,30],color:'#7a6a4a',belly:'#d8c8a0',shape:'slim',shadow:'small',
  club:{name:'Club Tijuana',country:'Mexico',link:'Fun fish fact',nickname:'Xolos',entity:{kind:'club',name:'Club Tijuana'},
   fact:'Fun fish fact: the sarcastic fringehead hides in shells and holes from California to Baja California, and opens a huge mouth to warn off rivals. Football: Club Tijuana, from Baja California, won Liga MX in Apertura 2012.',
   source:W+'Club_Tijuana',sources:[W+'Sarcastic_fringehead']}},

 // ---- Palm Point: the sandy beach round the lone palm
 {id:'sand-bubbler-crab',name:'Sand Bubbler Crab',plural:'Sand Bubbler Crabs',rarity:'common',group:'crab',spots:['summit-palm'],weight:10,price:2,size:[1,2],color:'#d8c8a0',belly:'#f2e8d0',shape:'crab',shadow:'small',
  club:{name:'Singapore national team',country:'Singapore',link:'Fun fish fact',nickname:'The Lions',entity:{kind:'national-team',name:'Singapore'},
   fact:'Fun fish fact: sand bubbler crabs sift the beach for food and leave rows of tiny sand balls; Singapore\'s shores have their own kind. Football: Singapore, "the Lions", won their first major title, the AFF Championship, in 1998.',
   source:W+'Singapore_national_football_team',sources:[W+'Sand_bubbler_crab','https://tidechaser.blogspot.com/2013/07/soldier-sandbubbler-crabs-dotillidae.html']}},
 {id:'milkfish',name:'Milkfish',plural:'Milkfish',rarity:'common',group:'fish',when:'sunset',spots:['summit-palm'],price:4,size:[50,100],color:'#8aa0aa',belly:'#eef2f2',shape:'slim',shadow:'medium',
  club:{name:'Philippines national team',country:'Philippines',link:'Fun fish fact',entity:{kind:'national-team',name:'Philippines'},
   fact:'Fun fish fact: the milkfish, or bangus, is popularly called the national fish of the Philippines, and young ones grow up among mangroves. Football: the Philippines played at their first AFC Asian Cup in 2019.',
   source:W+'Philippines_national_football_team',sources:[W+'Milkfish']}},
 {id:'ribbontail-ray',name:'Bluespotted Ribbontail Ray',plural:'Bluespotted Ribbontail Rays',rarity:'uncommon',group:'ray',spots:['summit-palm'],weight:4,price:5,size:[20,35],color:'#b8a060',belly:'#f2ecd8',shape:'ray',shadow:'medium',
  club:{name:'Maldives national team',country:'Maldives',link:'Fun fish fact',entity:{kind:'national-team',name:'Maldives'},
   fact:'Fun fish fact: the bluespotted ribbontail ray has neon-blue spots and hides under ledges by day, in seas that include the Maldives. Football: the Maldives won the SAFF Championship in 2008 and again in 2018.',
   source:W+'Maldives_national_football_team',sources:[W+'Bluespotted_ribbontail_ray']}},
 {id:'zebra-shark',name:'Zebra Shark',plural:'Zebra Sharks',rarity:'rare',group:'shark',spots:['summit-palm'],weight:2,price:9,size:[80,250],color:'#c8b070',belly:'#f2e8c8',shape:'shark',shadow:'huge',
  club:{name:'Australia women\'s national team',country:'Australia',link:'Fun fish fact',nickname:'Matildas',entity:{kind:'national-team',name:'Matildas'},
   fact:'Fun fish fact: young zebra sharks are striped, but the stripes break up into spots as they grow; they live as far south as northern Australia. Football: the Matildas reached the semi-finals of the 2023 Women\'s World Cup.',
   source:W+'Australia_women%27s_national_soccer_team',sources:[W+'Zebra_shark']}},

 // ---- Lookout Rocks: silvery shoals passing the stepping-stone boulders
 {id:'smelt',name:'European Smelt',plural:'European Smelt',rarity:'common',group:'fish',spots:['summit-lookout'],weight:12,price:2,size:[10,25],color:'#8aa8a0',belly:'#eef2ee',shape:'slim',shadow:'small',
  club:{name:'Zenit Saint Petersburg',country:'Russia',link:'Fun fish fact',entity:{kind:'club',name:'Zenit'},
   fact:'Fun fish fact: European smelt smell of fresh cucumber, and every spring St Petersburg celebrates their arrival. Football: Zenit, the city\'s club, won the UEFA Cup in 2008, beating Rangers 2-0 in the final.',
   source:W+'FC_Zenit_Saint_Petersburg',sources:[W+'European_smelt','https://news.itmo.ru/en/news/13767/']}},
 {id:'capelin',name:'Capelin',plural:'Capelin',rarity:'common',group:'fish',when:'night',spots:['summit-lookout'],price:3,size:[12,20],color:'#5f8a8a',belly:'#e8eeea',shape:'slim',shadow:'small',
  club:{name:'Norway national team',country:'Norway',link:'Fun fish fact',entity:{kind:'national-team',name:'Norway'},
   fact:'Fun fish fact: huge shoals of capelin swim to the coast of northern Norway to spawn, and they are a key food for cod. Football: at the 1998 World Cup, Norway beat Brazil 2-1 in Marseille.',
   source:W+'1998_FIFA_World_Cup_Group_A',sources:[W+'Capelin']}},
 {id:'garfish',name:'Garfish',plural:'Garfish',rarity:'uncommon',group:'fish',spots:['summit-lookout'],weight:5,price:4,size:[40,90],color:'#3f7a6a',belly:'#e8f0ea',shape:'long',shadow:'medium',
  club:{name:'Denmark national team',country:'Denmark',link:'Fun fish fact',entity:{kind:'national-team',name:'Denmark'},
   fact:'Fun fish fact: the garfish has long, toothy jaws and green bones, and it is a very popular food in Denmark. Football: Denmark won Euro 1992 after being invited in to replace Yugoslavia, beating Germany 2-0 in the final.',
   source:W+'UEFA_Euro_1992',sources:[W+'Garfish']}},
 {id:'atlantic-salmon',name:'Atlantic Salmon',plural:'Atlantic Salmon',rarity:'rare',group:'fish',spots:['summit-lookout'],weight:2.4,price:8,size:[50,120],color:'#6f7f8a',belly:'#eef0ee',shape:'long',shadow:'large',
  club:{name:'Scotland national team',country:'Scotland',link:'Fun fish fact',entity:{kind:'national-team',name:'Scotland'},
   fact:'Fun fish fact: an Atlantic salmon hatches in a river, grows up at sea, then swims back to its home river; medieval Scotland valued it greatly. Football: Scotland and England played the first international match in 1872.',
   source:W+'1872_Scotland_v_England_football_match',sources:[W+'Atlantic_salmon']}},

 // ---- Drop-off Ledge: the rocky edge where the sea drops into deep blue
 {id:'bluefish',name:'Bluefish',plural:'Bluefish',rarity:'common',group:'fish',spots:['summit-ledge'],weight:22,price:4,size:[30,90],color:'#3f6f8f',belly:'#e8eef0',shape:'slim',shadow:'medium',
  club:{name:'Galatasaray',country:'Turkey',link:'Fun fish fact',entity:{kind:'club',name:'Galatasaray'},
   fact:'Fun fish fact: each autumn, bluefish from the Black Sea swim south through Istanbul to warmer water. Football: in 2000 Istanbul\'s Galatasaray beat Arsenal on penalties to win the UEFA Cup, a first for a Turkish club.',
   source:W+'2000_UEFA_Cup_final',sources:[W+'Bluefish']}},
 {id:'lingcod',name:'Lingcod',plural:'Lingcod',rarity:'uncommon',group:'fish',spots:['summit-ledge'],weight:5,price:5,size:[50,150],color:'#6a6a4a',belly:'#d8d0b0',shape:'long',shadow:'large',
  club:{name:'Seattle Sounders FC',country:'United States',link:'Fun fish fact',entity:{kind:'club',name:'Seattle Sounders'},
   fact:'Fun fish fact: the lingcod is neither a ling nor a cod, and it is most common near British Columbia and Washington. Football: in 2022 the Seattle Sounders became the first MLS team to win the CONCACAF Champions League.',
   source:W+'Seattle_Sounders_FC',sources:[W+'Lingcod']}},
 {id:'amberjack',name:'Japanese Amberjack',plural:'Japanese Amberjacks',rarity:'uncommon',group:'fish',spots:['summit-ledge'],weight:4,price:6,size:[40,120],color:'#6a7a8a',belly:'#eef0e8',shape:'long',shadow:'large',
  club:{name:'Kashima Antlers',country:'Japan',link:'Fun fish fact',entity:{kind:'club',name:'Kashima Antlers'},
   fact:'Fun fish fact: in Japan the amberjack gets a new name as it grows: young fish are hamachi and adults are buri. Football: in 2016 Kashima Antlers became the first Asian club to reach the Club World Cup final.',
   source:W+'Kashima_Antlers',sources:[W+'Japanese_amberjack']}},
 {id:'sixgill-shark',name:'Bluntnose Sixgill Shark',plural:'Bluntnose Sixgill Sharks',rarity:'rare',group:'shark',when:'night',spots:['summit-ledge'],price:10,size:[150,400],color:'#5a5550',belly:'#b8b4ae',shape:'shark',shadow:'huge',
  club:{name:'Aldosivi',country:'Argentina',link:'Nickname',nickname:'Tiburón',entity:{kind:'club',name:'Aldosivi'},
   fact:'Aldosivi, a football club founded in 1913 in the port city of Mar del Plata, Argentina, are nicknamed "Tiburón", the Shark.',
   source:W+'Club_Atl%C3%A9tico_Aldosivi',sources:['https://www.elmarplatense.com/no-se-olviden-del-tiburon-que-siempre-esta-llegando'],credit:'Wikipedia'}},

 // ---- The deep-sea boats (both): deep-water creatures far below the hull
 {id:'giant-red-shrimp',name:'Giant Red Shrimp',plural:'Giant Red Shrimps',rarity:'common',group:'shellfish',deepSea:true,spots:BOATS,weight:10,price:3,size:[12,22],color:'#c8342a',belly:'#f2b0a0',shape:'shrimp',shadow:'small',
  club:{name:'Tunisia national team',country:'Tunisia',link:'Fun fish fact',nickname:'Eagles of Carthage',entity:{kind:'national-team',name:'Tunisia'},
   fact:'Fun fish fact: the giant red shrimp lives 500-800 m deep in the Mediterranean, and boats from Tunisia, Malta and Sicily fish for it. Football: in 1978 Tunisia beat Mexico 3-1, the first World Cup win by an African team.',
   source:W+'Tunisia_national_football_team',sources:[W+'Aristaeomorpha_foliacea']}},
 {id:'firefly-squid',name:'Firefly Squid',plural:'Firefly Squid',rarity:'common',group:'squid',deepSea:true,spots:BOATS,weight:10,price:2,size:[5,8],color:'#3f5aa8',belly:'#a8c8f0',shape:'squid',shadow:'small',
  club:{name:'Kataller Toyama',country:'Japan',link:'Fun fish fact',entity:{kind:'club',name:'Kataller Toyama'},
   fact:'Fun fish fact: firefly squid glow with tiny blue lights, and from February to July they gather in Japan\'s Toyama Bay to spawn. Football: Kataller Toyama, from the city of Toyama, won promotion to J2 in 2024 after ten years in J3.',
   source:W+'Kataller_Toyama',sources:[W+'Firefly_squid']}},
 {id:'blue-whiting',name:'Blue Whiting',plural:'Blue Whiting',rarity:'common',group:'fish',deepSea:true,spots:BOATS,weight:10,price:2,size:[20,40],color:'#6f8aa8',belly:'#e8eef2',shape:'slim',shadow:'small',
  club:{name:'Faroe Islands national team',country:'Faroe Islands',link:'Fun fish fact',entity:{kind:'national-team',name:'Faroe Islands'},
   fact:'Fun fish fact: blue whiting live in the north-east Atlantic from Morocco to Iceland, including the waters of the Faroe Islands. Football: in their first competitive match, in 1990, the Faroe Islands beat Austria 1-0.',
   source:W+'Faroe_Islands_national_football_team',sources:[W+'Blue_whiting']}},
 {id:'humboldt-squid',name:'Humboldt Squid',plural:'Humboldt Squid',rarity:'uncommon',group:'squid',deepSea:true,spots:BOATS,weight:4,price:5,size:[50,150],color:'#b8483a',belly:'#f2c8c0',shape:'squid',shadow:'large',
  club:{name:'Mexico national team',country:'Mexico',link:'Fun fish fact',entity:{kind:'national-team',name:'Mexico'},
   fact:'Fun fish fact: Humboldt squid flash red and white, and fishers in Baja California, Mexico, call them "diablo rojo", the red devil. Football: Mexico hosted the World Cup in 1970 and again in 1986.',
   source:W+'Mexico_national_football_team',sources:[W+'Humboldt_squid']}},
 {id:'orange-roughy',name:'Orange Roughy',plural:'Orange Roughy',rarity:'uncommon',group:'fish',deepSea:true,spots:BOATS,weight:3,price:5,size:[30,60],color:'#e0603a',belly:'#f2b090',shape:'round',shadow:'medium',
  club:{name:'New Zealand women\'s national team',country:'New Zealand',link:'Fun fish fact',nickname:'Football Ferns',entity:{kind:'national-team',name:'Football Ferns'},
   fact:'Fun fish fact: orange roughy can live for over 200 years, and New Zealand has the biggest orange roughy fishery in the world. Football: New Zealand\'s Football Ferns beat Norway in the opening match of the 2023 Women\'s World Cup.',
   source:W+'New_Zealand_women%27s_national_football_team',sources:[W+'Orange_roughy']}},
 {id:'opah',name:'Opah',plural:'Opahs',rarity:'uncommon',group:'fish',deepSea:true,spots:BOATS,weight:3,price:6,size:[80,180],color:'#c8505a',belly:'#f2c8a0',shape:'round',shadow:'large',
  club:{name:'United States national team',country:'United States',link:'Fun fish fact',entity:{kind:'national-team',name:'United States'},
   fact:'Fun fish fact: scientists at NOAA, a United States agency, found that the opah is the first fully warm-blooded fish. Football: the United States reached the semi-finals of the first World Cup, in 1930.',
   source:W+'1930_FIFA_World_Cup',sources:[W+'Opah']}},
 {id:'spotted-ratfish',name:'Spotted Ratfish',plural:'Spotted Ratfish',rarity:'uncommon',group:'fish',deepSea:true,spots:BOATS,weight:4,price:4,size:[40,97],color:'#8a7a6a',belly:'#d8d0c8',shape:'slim',shadow:'medium',
  club:{name:'Vancouver Whitecaps',country:'Canada',link:'Fun fish fact',entity:{kind:'club',name:'Vancouver Whitecaps'},
   fact:'Fun fish fact: the spotted ratfish, a cousin of sharks, has big green eyes and a rabbit-like face; it is most common off the Pacific Northwest. Football: the Vancouver Whitecaps won the 1979 NASL championship.',
   source:W+'Vancouver_Whitecaps_(1974%E2%80%931984)',sources:[W+'Spotted_ratfish']}},
 {id:'red-king-crab',name:'Red King Crab',plural:'Red King Crabs',rarity:'uncommon',group:'crab',deepSea:true,spots:BOATS,weight:3,price:6,size:[15,30],color:'#a8382a',belly:'#f2c0a0',shape:'crab',shadow:'large',
  club:{name:'Norway women\'s national team',country:'Norway',link:'Fun fish fact',entity:{kind:'national-team',name:'Norway'},
   fact:'Fun fish fact: the red king crab can reach a leg span of 1.8 m, and it has spread along the coast of northern Norway. Football: Norway won the 1995 Women\'s World Cup, beating Germany 2-0 in the final.',
   source:W+'Norway_women%27s_national_football_team',sources:[W+'Red_king_crab']}},
 {id:'footballfish',name:'Atlantic Footballfish',plural:'Atlantic Footballfish',rarity:'rare',group:'fish',deepSea:true,spots:BOATS,weight:1.5,price:9,size:[5,60],color:'#3a3230',belly:'#6a5a50',shape:'angler',shadow:'small',
  club:{name:'Adidas Telstar',country:'Mexico',link:'Fun fish fact',entity:{kind:'tournament',name:'1970 World Cup'},
   fact:'Fun fish fact: the Atlantic footballfish is a round deep-sea anglerfish with a glowing lure. Football: the 1970 World Cup ball, the Adidas Telstar, had black-and-white panels that showed up well on black-and-white TV.',
   source:W+'Adidas_Telstar',sources:[W+'Himantolophus']}},
 {id:'oarfish',name:'Giant Oarfish',plural:'Giant Oarfish',rarity:'rare',group:'fish',deepSea:true,spots:BOATS,weight:1.2,price:10,size:[200,800],color:'#c8ccd4',belly:'#eef0f4',shape:'eel',shadow:'giant',
  club:{name:'Japan women\'s national team',country:'Japan',link:'Fun fish fact',nickname:'Nadeshiko Japan',entity:{kind:'national-team',name:'Japan'},
   fact:'Fun fish fact: the giant oarfish is the longest bony fish in the world, with a bright red crest, and it turns up in Japanese folklore. Football: in 2011 Japan became the first Asian team to win a World Cup final.',
   source:W+'2011_FIFA_Women%27s_World_Cup_final',sources:[W+'Giant_oarfish']}},
 {id:'black-scabbardfish',name:'Black Scabbardfish',plural:'Black Scabbardfish',rarity:'rare',group:'fish',deepSea:true,spots:BOATS,weight:1.5,price:8,size:[80,150],color:'#2a2a2e',belly:'#5a5a60',shape:'eel',shadow:'large',
  club:{name:'Cristiano Ronaldo',country:'Portugal',link:'Fun fish fact',entity:{kind:'player',name:'Cristiano Ronaldo'},
   fact:'Fun fish fact: the black scabbardfish lives 180-1,700 m deep and is a prized catch in Madeira, Portugal. Football: since 2017 Madeira\'s airport has been named after Cristiano Ronaldo, who comes from the island.',
   source:W+'Cristiano_Ronaldo_International_Airport',sources:[W+'Black_scabbardfish']}},
 {id:'patagonian-toothfish',name:'Patagonian Toothfish',plural:'Patagonian Toothfish',rarity:'rare',group:'fish',deepSea:true,spots:BOATS,weight:1.5,price:9,size:[70,230],color:'#4a4a40',belly:'#b8b4a8',shape:'round',shadow:'huge',
  club:{name:'Argentina national team',country:'Argentina',link:'Fun fish fact',entity:{kind:'national-team',name:'Argentina'},
   fact:'Fun fish fact: the Patagonian toothfish lives in icy water, 1-4 °C, off the south of Chile and Argentina, and is sold as "Chilean sea bass". Football: Argentina won their third World Cup in 2022, on penalties against France.',
   source:W+'2022_FIFA_World_Cup_final',sources:[W+'Patagonian_toothfish']}},
 {id:'bigeye-tuna',name:'Bigeye Tuna',plural:'Bigeye Tuna',rarity:'rare',group:'fish',deepSea:true,spots:BOATS,weight:1.5,price:9,size:[80,200],color:'#2a3f6a',belly:'#e0e6ee',shape:'long',shadow:'huge',
  club:{name:'LDU Quito',country:'Ecuador',link:'Fun fish fact',entity:{kind:'club',name:'LDU Quito'},
   fact:'Fun fish fact: bigeye tuna have big eyes for seeing in dim water 300-500 m deep, and Ecuador has one of the world\'s biggest tuna fleets. Football: in 2008 LDU Quito became the first Ecuadorian club to win the Copa Libertadores.',
   source:W+'L.D.U._Quito',sources:[W+'Bigeye_tuna','https://cuencahighlife.com/ecuadors-tuna-fleet-is-worlds-second-largest-but-aging-ships-need-to-be-replaced/']}},
];
