# The sea book

Owner, Dec 25 2026: under water the Paths button is a book button. It opens a book of all the creatures that can be discovered. Once you see an animal, it is marked as seen. Each sea creature has a description about the animal and how it relates to football.

## What the texts must be

1. **True, and read at a source.** Every line about an animal and every football story stands in `lib/under/seaPages.ts` next to the page it was read on. If a line cannot be found at a source, it is not written.
2. **Three things kept apart.** A true story ("True story. Source: ..."), our comparison (the sentence above the story, `like`) and our own tip for the pitch ("Our own tip", `play`). A club's nickname or mascot is told as what it is: a name. Our game's own characters do not appear.
3. **A real football link first:** a crest, a nickname, a mascot, a record, a law of the game. Where there is none, a comparison that belongs to a real skill or tactic.
4. **For children from seven.** Short words, sentences of 23 words at most, no long dashes, no links. The credit is a plain name.
5. **Numbers and "first ever" claims only as strong as the source.** Where the source says "said to be" or "one of the first", so do we.
6. Things that change (records, titles, league places) carry their year, so that the line stays true.

## How an animal comes into the book

1. It swims in the sea: a `kind` in one of the cast's lists (`castList.ts` and what `around()` hands on), a shoal (`shoals.ts`) or a great one (`life/giants.ts`), and its maker stands in `life/index.ts` under its id.
2. `lib/under/seaIds.ts`: its id and how near you must be (`NEAR`); its name comes from the id, a longer one (14 letters at most) stands in `FULL`. If the cast calls it by another name, one line in `CALLED`. A page may be written ahead: then the id stands in `COMING`, and it is taken out of there as soon as the animal swims in the sea. That is all it takes: the book, the count, the badge and the seen rule follow.
3. `lib/under/seaPages.ts`: its page, and its id in one of the `PARTS` (below). Then `node scripts/under/sea-book-doc.cjs` writes the list below.
4. `lib/under/bookArt.ts`: the colours it is well seen on (`ON`), the best first, three if you can. The book takes one of them, and never the one its neighbour has, whatever the order. In the same file, only if the usual view does not suit it, a line in `VIEWS`.
5. `node tests/under-book.cjs` says what is missing: it fails when an animal swims in the sea while its id stands in `COMING`, and when an animal of the book cannot be met.

Its places ("Lives at ...", the hint on the dark card, "Show me the way") are read from the cast itself (`seaHomes.ts`). The great ones have no home; for them the book leads to deep, open water.

## The parts of the book

Owner, Dec 25 2026: "For the fish book under water. Need to have more creatures." 51 cards in one list are too many for a phone, so the book has five parts by where the animals live, with plain names: Coral reef, Sand and grass, Rocks and caves, Open blue, Dark deep (`PARTS` in `seaPages.ts`). One part is shown at a time; the others are one tap away, at the bottom under the thumb on a phone, at the left on wide screens. A swipe to the side, Page Up and Page Down do the same.

Each part is a football team: eleven animals, the most a team may have on the pitch, and seven in the deep, the fewest a match can start with ([Law 3](https://www.theifab.com/laws/latest/the-players/)). A part never has more than eleven; a twelfth animal means another part, not a longer list.

Inside a part, whoever is nearest to the first reef comes first (`team()` in `seaHomes.ts` reads the real homes), and the great ones that only pass by now and then come last: what you can find soon stands on top. The book opens at the animal you met last, and when nobody new was met, where you were.

The reward: every part has a team photo, a card like the others, with a page of its own. It is put together from the drawings that are already there. Dark shapes as long as somebody is missing; when the whole team has been met it turns gold, moves to the front, and its page tells something true about football teams.

Only the open part exists, and only what is on the screen and a little below is drawn. The drawings of two parts at most are kept (0.4 MB each); when the book shuts, only those of the part you were in.

## When an animal counts as seen

`lib/under/seen.ts`, asked every 150 ms while you are under water, only over animals that are awake: inside the picture (not at its very edge), within `NEAR` of the lens or within 4 metres of you (the lens hangs some 5 m behind a swimmer: whoever has swum up to a clownfish has seen it), no land in between, for half a second. A stingray under the sand and a garden eel down its hole do not count. It is the lens that sees, so it is the same swimming, in the submarine, with the racer and inside the Current (there: the two turtles that travel along).

What is seen, and whose page you have looked at, is kept on the device under `fi2-under-book`. It does not travel with the save code yet (`fi2-under-sea`, the found footballs, does not either).

## The drawings

No pictures are downloaded and none are from other people: `lib/under/bookArt.ts` draws the game's own models once, alone in clear water, when the book is open. A new animal has its picture as soon as its maker is there.

## All facts and their sources

Read in December 2026.

<!-- facts: written by scripts/under/sea-book-doc.cjs -->

### Sea turtle (`turtle`)

The animal:
- Sea turtles breathe air, so they come up to the top again and again. A green turtle eats mostly seagrass and algae. Mothers lay their eggs near the beach where they hatched. [NOAA Fisheries](https://www.fisheries.noaa.gov/species/green-turtle)

Football, "The Terrapins":
- A terrapin is a kind of turtle, and it is the mascot of the University of Maryland in the USA. [Wikipedia](https://en.wikipedia.org/wiki/Testudo_(mascot))
- So its men’s football team is called the Terrapins. They were college champions in 2005, 2008 and 2018. [Wikipedia](https://en.wikipedia.org/wiki/Maryland_Terrapins_men%27s_soccer)

Our tip: Save your strength. Jog while the ball is far away, and sprint when it counts.

### Clownfish (`clownfish`)

The animal:
- A clownfish lives between the stinging arms of an anemone. A slimy coat keeps it safe. When the biggest fish of the group is gone, the next one moves up. [Wikipedia](https://en.wikipedia.org/wiki/Amphiprioninae)

Football, "Total Football":
- In the 1970s the Netherlands played Total Football. Any player but the goalkeeper could take over the job of a teammate. [Wikipedia](https://en.wikipedia.org/wiki/Total_Football)
- In their orange shirts they reached the World Cup final of 1974. [Wikipedia](https://en.wikipedia.org/wiki/Netherlands_national_football_team)

Our comparison: When a place is free, the next clownfish takes it. One famous team played like that.

Our tip: A teammate runs forward? Move up and fill the empty place, so that the team keeps its shape.

### Angelfish (`angelfish`)

The animal:
- This is an emperor angelfish. A young one is dark blue with curved lines. When it grows up, it gets blue and yellow stripes. It can make a knocking sound when it is afraid. [Wikipedia](https://en.wikipedia.org/wiki/Emperor_angelfish)

Football, "Two teams, two colours":
- Law 4 of football says that the two teams must wear different colours, and the referee must stand out from both. So you can see in one look who is with you. [IFAB, Laws of the Game](https://www.theifab.com/laws/latest/the-players-equipment/)

Our comparison: You know an angelfish by its colours. You know a team by them, too.

Our tip: Know your colours. Look up, find a shirt like yours, and then pass.

### Parrotfish (`parrotfish`)

The animal:
- A parrotfish scrapes algae off the rock with its beak. The rock it swallows comes out as sand. One big parrotfish can make 90 kilos of sand in a year. [Wikipedia](https://en.wikipedia.org/wiki/Parrotfish)

Football, "Small island, big cup":
- Parrotfish swim on the reefs of Curaçao, an island in the Caribbean Sea. [Curaçao Chronicle](https://www.curacaochronicle.com/post/local/parrotfish-the-unsung-guardians-of-curacaos-coral-reefs/)
- In 2025 it became the smallest country ever to reach a men’s World Cup. There it won its first point, 0-0 against Ecuador. [Wikipedia](https://en.wikipedia.org/wiki/Cura%C3%A7ao_national_football_team)

Our tip: A small team can hold a big one. Stay close together and leave no gaps.

### Snapper (`snapper`)

The animal:
- There are more than a hundred kinds of snapper. Most of them live near coral reefs. [Wikipedia](https://en.wikipedia.org/wiki/Lutjanidae)
- Some swim in big groups round corals, caves and wrecks. [Wikipedia](https://en.wikipedia.org/wiki/Lutjanus_kasmira)

Football, "The Red Snappers":
- The Maldives are islands in the Indian Ocean, and their national team is called the Red Snappers. In 2008 and 2018 they won the championship of South Asia. Both times they beat India in the final. [Wikipedia](https://en.wikipedia.org/wiki/Maldives_national_football_team)

Our tip: Move like a school. When one of you goes to the ball, everybody shifts a little.

### Fusilier (`fusilier`)

The animal:
- By day fusiliers swim over the reef in large schools and eat plankton, tiny life that drifts in the water. At night they hide between the corals. [Wikipedia](https://en.wikipedia.org/wiki/Caesionidae)

Football, "No more than 25 metres":
- Coach Arrigo Sacchi wanted AC Milan to move like one body. From the defence to the attack there should be no more than 25 metres. Milan won the European Cup in 1989 and 1990. [Wikipedia](https://en.wikipedia.org/wiki/Arrigo_Sacchi)

Our comparison: Fusiliers stay close together, and so did this team.

Our tip: Go up together and come back together. Do not let your lines drift apart.

### Seahorse (`seahorse`)

The animal:
- With seahorses it is the father who carries the eggs, in a pouch on his belly. A seahorse is a poor swimmer. It holds on to a plant with its tail. [Wikipedia](https://en.wikipedia.org/wiki/Seahorse)

Football, "Two seahorses on a crest":
- Look at the crest of Newcastle United, a football club in England. A seahorse stands on each side. They show how close the city is to the sea. [Wikipedia](https://en.wikipedia.org/wiki/Newcastle_United_F.C.)

Our tip: Hold your position like a seahorse holds its plant. Do not run after every ball.

### Crab (`crab`)

The animal:
- Most crabs walk sideways. [Wikipedia](https://en.wikipedia.org/wiki/Crab)
- A crab’s shell does not grow. The crab climbs out of it and gets a bigger one. A lost leg can grow back, too. [NOAA Fisheries](https://www.fisheries.noaa.gov/alaska/science-data/alaska-shellfish-growth-research)

Football, "The Brave Crab":
- Tampico Madero is a football club in Mexico. Its nickname is La Jaiba Brava. That is Spanish for the Brave Crab. [Wikipedia](https://en.wikipedia.org/wiki/Tampico_Madero_F.C.)

Our tip: Defend like a crab. Bend your knees, step sideways, and never cross your feet.

### Starfish (`starfish`)

The animal:
- A starfish is not a fish. Most have five arms, and they walk on tiny tube feet. [NOAA Ocean Service](https://oceanservice.noaa.gov/facts/starfish.html)
- Some can grow a lost arm again. [Wikipedia](https://en.wikipedia.org/wiki/Starfish)

Football, "Five stars on a shirt":
- Brazil wears five stars, one for each World Cup it has won. [Wikipedia](https://en.wikipedia.org/wiki/Star_(football_badge))
- The years were 1958, 1962, 1970, 1994 and 2002. No other country has won so many. [Wikipedia](https://en.wikipedia.org/wiki/Brazil_national_football_team)

Our comparison: Most starfish have five arms. One famous shirt has five stars.

Our tip: Five arms, one body. Open out when your team has the ball, and close together when it does not.

### Octopus (`octopus`)

The animal:
- An octopus has three hearts. [Wikipedia](https://en.wikipedia.org/wiki/Common_octopus)
- It can change its colour until it looks like the rock it sits on. It can squeeze through very small holes, too. [National Geographic](https://www.nationalgeographic.com/animals/invertebrates/facts/common-octopus)

Football, "Paul picks the winner":
- Paul the octopus lived in a sea centre in Oberhausen, Germany. Before matches of the 2010 World Cup he chose between two boxes of food, each with a flag. Eight times he chose, and eight times that team won. What luck! [Wikipedia](https://en.wikipedia.org/wiki/Paul_the_Octopus)

Our tip: Change to lose your marker. Go slowly, and then suddenly fast.

### Cuttlefish (`cuttlefish`)

The animal:
- A cuttlefish can change its colours in a second, but it cannot see colours itself. The black part of its eye looks like the letter W. It has three hearts. [Wikipedia](https://en.wikipedia.org/wiki/Cuttlefish)

Football, "The oldest club in Spain":
- Recreativo de Huelva began in 1889. No football club in Spain is older. [LaLiga](https://www.laliga.com/en-ES/news/recreativo-125-years-of-history)
- People from Huelva are called choqueros, after choco, their word for cuttlefish. [Barceló travel guide](https://www.barcelo.com/guia-turismo/es/espana/huelva/que-ver/comida-tipica-de-huelva/)

Our tip: Learn the feint. Show one way with your body, and then go the other way.

### Pufferfish (`puffer`)

The animal:
- A pufferfish is slow. In danger it fills its stomach with water and turns into a ball. Most pufferfish are very poisonous to eat. [Wikipedia](https://en.wikipedia.org/wiki/Tetraodontidae)

Football, "A player called Pufferfish":
- Baiaco was a star of the club Bahia in Brazil. The name came from his grandmother. Baiacu is a Portuguese word for pufferfish. Ten times he won the championship of his state. [Correio, Bahia](https://www.correio24horas.com.br/noticia/nid/baiaco-alma-tricolor-e-amor-por-sao-francisco-do-conde/)

Our tip: Make yourself big. A goalkeeper who comes out with arms and legs wide leaves little goal to aim at.

### Lionfish (`lionfish`)

The animal:
- A lionfish has 18 spines with venom, so look and do not touch. When it hunts, it spreads its fins wide. Then it swallows a small fish in one quick move. [Wikipedia](https://en.wikipedia.org/wiki/Pterois)

Football, "The Three Lions":
- England’s players wear three lions on their shirt. They have done so since 1872, when they played the first match between two countries. So the team is called the Three Lions. [Wikipedia](https://en.wikipedia.org/wiki/England_national_football_team)

Our comparison: There are lions in football, too.

Our tip: Do not dive in. Stand side on, spread out, and slow the attacker down until help comes.

### Lobster (`lobster`)

The animal:
- A lobster walks slowly over the sea floor. When it wants to get away, it curls its tail and shoots off backwards. Its blood is blue. [Wikipedia](https://en.wikipedia.org/wiki/Lobster)

Football, "The Lobsters":
- Redhill is a small football club in the south of England. In 1994 it held a contest for a new nickname. The winner had a toy lobster called Clawdius, and so the team became the Lobsters. [Wikipedia](https://en.wikipedia.org/wiki/Redhill_F.C.)

Our tip: Go back with your face to the ball, like a lobster. Then you see everything.

### Moray eel (`moray`)

The animal:
- A moray eel opens and closes its mouth again and again. It is not angry, that is how it breathes. Deep in its throat it has a second pair of jaws. [Wikipedia](https://en.wikipedia.org/wiki/Moray_eel)

Football, "Wait on your line":
- At a penalty the goalkeeper has to wait on the goal line. Until the ball is kicked, at least part of one foot must be on the line, over it or behind it. That is Law 14. [IFAB, Laws of the Game](https://www.theifab.com/laws/latest/the-penalty-kick/)

Our comparison: A moray knows how to wait. A goalkeeper needs that, too.

Our tip: Be patient like a moray. Come out of your goal only when you are sure to reach the ball.

### Garden eel (`garden-eel`)

The animal:
- Garden eels live in holes in the sand, close together. They all look into the current, because it brings their food. [Wikipedia](https://en.wikipedia.org/wiki/Spotted_garden_eel)
- If you come too close, they slip back into the sand. [Oceana](https://oceana.org/marine-life/spotted-garden-eel/)

Football, "The Eel Farmers":
- Volendam is a fishing village in the Netherlands. The nickname of its club, FC Volendam, is de Palingboeren. That is Dutch for the Eel Farmers. [Wikipedia](https://en.wikipedia.org/wiki/FC_Volendam)

Our tip: Be like a garden of eels. Everybody keeps a place, and all eyes are on the ball.

### Stingray (`stingray`)

The animal:
- A stingray hides under the sand, and only its eyes look out. Its mouth is on the other side, under its body. It can even feel the electricity of the animals it hunts. [Wikipedia](https://en.wikipedia.org/wiki/Stingray)

Football, "The Stingrays":
- The Illawarra Stingrays are a women’s football club in Australia. On their crest is a stingray with a football. Mary Fowler of the Australian national team was once a Stingray. [Wikipedia](https://en.wikipedia.org/wiki/Illawarra_Stingrays_FC)

Our tip: Hide between the lines. Stand where no defender looks, and come out when a pass is on.

### Eagle ray (`eagle-ray`)

The animal:
- The spotted eagle ray has a nose like a duck’s bill. It digs in the sand with it for shells and crabs. Sometimes it jumps right out of the water. [Wikipedia](https://en.wikipedia.org/wiki/Spotted_eagle_ray)

Football, "The Eagles of Lisbon":
- Benfica is a famous club in Lisbon, Portugal. There is an eagle on its crest, and the team is called As Águias. That is Portuguese for the Eagles. [Wikipedia](https://en.wikipedia.org/wiki/S.L._Benfica)

Our comparison: There are eagles in football, too.

Our tip: Use the wings of the pitch. Stay wide, ask for the ball, and fly past your defender.

### Manta ray (`manta`)

The animal:
- A giant manta can be seven metres wide. No other fish has such a big brain. When a manta finds a lot of food, it turns somersaults. [Wikipedia](https://en.wikipedia.org/wiki/Manta_ray)

Football, "The bicycle kick":
- You lie in the air and kick the ball back over your own head. Players in the ports of Chile and Peru did it first. Gareth Bale scored like that in the Champions League final of 2018. [Wikipedia](https://en.wikipedia.org/wiki/Bicycle_kick)

Our comparison: A manta turns somersaults. Football has a trick like that.

Our tip: Leave the somersaults to the manta. Learn this kick only with a coach, on soft ground.

### Reef shark (`reef-shark`)

The animal:
- The blacktip reef shark has black tips on its fins. It is shy. It lives in shallow water and often stays in the same small part of the reef for years. [Wikipedia](https://en.wikipedia.org/wiki/Blacktip_reef_shark)

Football, "The Blue Sharks":
- Cape Verde is a small country of islands in the Atlantic Ocean. Its team is called the Blue Sharks. [Wikipedia](https://en.wikipedia.org/wiki/Cape_Verde_national_football_team)
- In 2026 it played its first World Cup. It lost no match in its group and reached the next round. [Wikipedia](https://en.wikipedia.org/wiki/2026_FIFA_World_Cup_Group_H)

Our tip: Guard your zone. A holding midfielder stays in front of the defence and is always there.

### Hammerhead (`hammerhead`)

The animal:
- The eyes of a hammerhead sit far out at the ends of its head. It can see above and below at the same time. By day many swim together in large schools. [Wikipedia](https://en.wikipedia.org/wiki/Hammerhead_shark)

Football, "Look around first":
- Scientists watched 27 players of the English Premier League in 21 matches. Players who looked around more before the ball came also found a teammate a little more often. [Frontiers in Psychology](https://pmc.ncbi.nlm.nih.gov/articles/PMC7573254)

Our comparison: A hammerhead sees a lot at once. Good players look around, too.

Our tip: Look left and look right before the ball comes. Then you already know where to go.

### Barracuda (`barracuda`)

The animal:
- A great barracuda can shoot forward at up to 58 kilometres an hour. Its teeth are long and sharp. It likes to go for things that shine. [Wikipedia](https://en.wikipedia.org/wiki/Great_barracuda)

Football, "A team far from home":
- Antigua Barracuda was a club from an island in the Caribbean Sea. From 2011 to 2013 it played in a league of the USA. In its last season it had to play every match over there, far from its own fans. [Wikipedia](https://en.wikipedia.org/wiki/Antigua_Barracuda_FC)

Our tip: Step up on one signal. When the whole back line moves together, attackers end up offside.

### Sailfish (`sailfish`)

The animal:
- The sailfish is one of the fastest fish in the sea. It hunts in a group and raises the fin on its back like a sail. Mostly one attacks while the others wait. [Wikipedia](https://en.wikipedia.org/wiki/Sailfish)

Football, "Goal after 11 seconds":
- No goal at a men’s World Cup came faster. Hakan Şükür of Turkey scored it in 2002 against South Korea, 11 seconds after the start. [Wikipedia](https://en.wikipedia.org/wiki/List_of_FIFA_World_Cup_records_and_statistics)

Our comparison: A sailfish is fast, and so was this goal.

Our tip: Change your pace. Slow down until your defender slows down too, and then sprint past.

### Dolphin (`dolphin`)

The animal:
- Every dolphin has its own whistle, a bit like a name. The others can call it that way. Dolphins live in groups and often hunt as a team. [Wikipedia](https://en.wikipedia.org/wiki/Common_bottlenose_dolphin)

Football, "The Dolphins of Pescara":
- Pescara is a football club in Italy. Its full name is Delfino Pescara 1936, and delfino is Italian for dolphin. So the team is called the Dolphins. [Wikipedia](https://en.wikipedia.org/wiki/Delfino_Pescara_1936)

Our tip: Talk to your team. Call a name before you pass, and the right player is ready.

### Sunfish (`sunfish`)

The animal:
- The ocean sunfish often lies on its side at the top of the sea. One mother can carry 300 million eggs. [Wikipedia](https://en.wikipedia.org/wiki/Ocean_sunfish)

Football, "The biggest crowd of all":
- In 1950 Uruguay beat Brazil 2-1 in the Maracanã stadium in Rio de Janeiro. 173,850 people had bought a ticket. No football match has ever had more. [Wikipedia](https://en.wikipedia.org/wiki/Uruguay_v_Brazil_(1950_FIFA_World_Cup))

Our comparison: 300 million eggs, what a crowd! Here is the biggest crowd in football.

Our tip: Stay calm in a big match. When your team needs a rest, keep the ball and slow the game down.

### Whale shark (`whale-shark`)

The animal:
- The whale shark is the biggest fish in the world. The longest one was almost 19 metres long. It eats tiny plankton. The spots are different on every one. [Wikipedia](https://en.wikipedia.org/wiki/Whale_shark)

Football, "Numbers on the shirts":
- On 25 August 1928 Arsenal and Chelsea wore numbers on their shirts. It was one of the first times in Europe. Numbers help everybody to tell the players apart. [Wikipedia](https://en.wikipedia.org/wiki/Squad_number_(association_football))

Our comparison: Every whale shark has its own spots. Every player has a number.

Our tip: Know your place in the team and what it has to do. Then the others know where to find you.

### Humpback (`humpback`)

The animal:
- Male humpback whales sing, and one song can last half an hour. Some humpbacks hunt together. They blow a ring of bubbles round the fish, and then they come up inside it. [Wikipedia](https://en.wikipedia.org/wiki/Humpback_whale)

Football, "The oldest football song":
- Fans of Norwich City in England sing On the Ball, City. The song is probably from the 1890s. It is said to be the oldest football song that fans still sing. [Wikipedia](https://en.wikipedia.org/wiki/On_the_Ball,_City)

Our comparison: Whales sing, and so do football fans.

Our tip: Press like the whales. Close in from all sides at the same time, so that the ball cannot get out.

### Jellyfish (`jelly`)

The animal:
- A jellyfish has no real brain, and almost all of its body is water. There were jellyfish in the sea 500 million years ago. No other animal swims with so little effort. [Wikipedia](https://en.wikipedia.org/wiki/Jellyfish)

Football, "Tiki-taka":
- Short pass, move, short pass, move. Spain’s way to play got the name tiki-taka. With it Spain won the Euros in 2008 and 2012 and the World Cup in 2010. [Wikipedia](https://en.wikipedia.org/wiki/Tiki-taka)

Our comparison: A jellyfish pushes and glides, again and again. This team found its rhythm, too.

Our tip: Find a rhythm like a jellyfish. Pass, move, rest for a moment, and pass again.

### Nautilus (`nautilus`)

The animal:
- A nautilus lives in the last room of its shell. When it grows, it builds a new and bigger one. It swims by pushing out water, like a jet. [Wikipedia](https://en.wikipedia.org/wiki/Nautilus)

Football, "Colours from a ship":
- Boca Juniors is a club from La Boca, the old port of Buenos Aires in Argentina. The club tells this story: it took its blue and yellow from the flag of a ship. The ship had come from Sweden. [Wikipedia](https://en.wikipedia.org/wiki/Boca_Juniors)

Our comparison: A nautilus carries its stripes through the sea. These colours came by sea, too.

Our tip: Grow room by room. Learn one move well, and then start with the next one.

### Lanternfish (`lanternfish`)

The animal:
- Lanternfish carry rows of small lights on their bodies. By day they stay deep down in the dark. At night they swim up to eat. [Wikipedia](https://en.wikipedia.org/wiki/Lanternfish)

Football, "The first floodlights":
- On 14 October 1878 two teams played under lamps at Bramall Lane in Sheffield, England. It was the first football match with floodlights. More than 20,000 people came to see it. [Wikipedia](https://en.wikipedia.org/wiki/Bramall_Lane)

Our comparison: Lanternfish bring their own lamps. One day football got lamps, too.

Our tip: Show yourself. Step out from behind your marker, so that a teammate can see you.

### Anglerfish (`angler`)

The animal:
- An anglerfish carries a rod with a small light on its head. Tiny bacteria make the light. It can swallow a fish twice as big as itself. [Wikipedia](https://en.wikipedia.org/wiki/Anglerfish)

Football, "The Cruyff turn":
- At the World Cup of 1974 Johan Cruyff looked as if he would pass. Then he pulled the ball back behind his leg and turned away. The defender ran the wrong way. Today the trick has his name. [Wikipedia](https://en.wikipedia.org/wiki/Cruyff_turn)

Our comparison: An anglerfish shows you one thing and does another. So does a good trick.

Our tip: Show the ball, wait until the defender comes for it, and then take it away.

### Orca (`orca`): not in the sea yet

The animal:
- The orca is the largest dolphin of all. Orcas live in groups called pods, and they work as a team to catch their food. [NOAA Fisheries](https://www.fisheries.noaa.gov/species/killer-whale)
- The fin on a male’s back stands about 1.8 metres high. [Wikipedia](https://en.wikipedia.org/wiki/Orca)

Football, "The orca of Nagoya":
- Nagoya Grampus is a club in Japan. Grampus is an old word for orca. The golden creatures on the roof of Nagoya Castle are called shachi, and in Japanese that means orca, too. The mascot Grampus-kun is one. [Wikipedia](https://en.wikipedia.org/wiki/Nagoya_Grampus)

Our tip: Hunt the ball as a pod. One goes to the player who has it, and the others close the ways out.

### Manatee (`manatee`): not in the sea yet

The animal:
- A manatee eats plants for up to eight hours a day. That wears its teeth down, so new ones keep moving up from the back. It is related to the elephant. [Wikipedia](https://en.wikipedia.org/wiki/West_Indian_manatee)

Football, "Marta and her 17 goals":
- The manatee is a symbol of the state of Florida in the USA. [Wikipedia](https://en.wikipedia.org/wiki/List_of_Florida_state_symbols)
- With Orlando Pride, a team from Florida, the Brazilian Marta won the American league in 2024. In 2019 she had scored her 17th goal at Women’s World Cups, the record. [Wikipedia](https://en.wikipedia.org/wiki/Marta_(footballer))

Our tip: Be as calm as a manatee. When nobody is near you, you have time to look up with the ball.

### Sea lion (`sea-lion`): not in the sea yet

The animal:
- Sea lions are playful and clever, and the males bark like dogs. You can see their ears, two small flaps. [NOAA Fisheries](https://www.fisheries.noaa.gov/species/california-sea-lion)
- On land they walk on their flippers. [Wikipedia](https://en.wikipedia.org/wiki/Sea_lion)

Football, "The seal dribble":
- Kerlon played for Cruzeiro in Brazil, and he had a trick of his own. He bounced the ball on his forehead again and again while he ran. It is called the seal dribble. [Wikipedia](https://en.wikipedia.org/wiki/Kerlon)

Our comparison: This trick looks as if a sea lion had taught it.

Our tip: Juggle with your foot, your thigh and your head. How many touches can you do?

### Flying fish (`flying-fish`): not in the sea yet

The animal:
- A flying fish shoots out of the water and glides on its wide fins. Most flights are about 50 metres long. The longest one on film lasted 45 seconds. [Wikipedia](https://en.wikipedia.org/wiki/Flying_fish)

Football, "An own goal on purpose":
- Barbados is called the land of the flying fish. [Wikipedia](https://en.wikipedia.org/wiki/Flying_fish)
- In 1994 its team had to beat Grenada by two goals. It was only 2-1, but a goal in extra time counted double. So Barbados scored an own goal to get there, and won 4-2. [Wikipedia](https://en.wikipedia.org/wiki/Barbados_4%E2%80%932_Grenada_(1994_Caribbean_Cup_qualification))

Our tip: Time your jump. Take off just before the ball is there, and the header is yours.

### Tuna (`tuna`): not in the sea yet

The animal:
- The yellowfin tuna has two long yellow fins, curved like sickles. Unlike most fish it has warm blood. When it swims fast, its fins fold away into grooves. It even catches flying fish. [Wikipedia](https://en.wikipedia.org/wiki/Yellowfin_tuna)

Football, "The Tuna Fishers":
- Manta is a port in Ecuador where a lot of tuna is caught. [Wikipedia](https://es.wikipedia.org/wiki/Manta_(Ecuador))
- So the players of its football club are called the Atuneros, the tuna fishers. In 2024 they came back up to the first league. [Wikipedia](https://es.wikipedia.org/wiki/Manta_F%C3%BAtbol_Club)

Our tip: Pass, and swim on at once. Whoever stands still after a pass is easy to mark.

### Grouper (`grouper`): not in the sea yet

The animal:
- When a grouper opens its mouth, its prey is sucked in. [Wikipedia](https://en.wikipedia.org/wiki/Grouper)
- Some groupers shake their head in front of a moray eel. It means: come hunting! The eel looks in the holes, the grouper waits outside. [PLoS Biology](https://journals.plos.org/plosbiology/article?id=10.1371/journal.pbio.0040431)

Football, "Pelé and Coutinho":
- At the club Santos in Brazil, Pelé and Coutinho loved the one-two: pass, run, get the ball back. Once they went all the way to the box with their heads alone. The ball never touched the ground. [Wikipedia](https://en.wikipedia.org/wiki/Coutinho_(footballer,_born_1943))

Our comparison: A grouper and an eel hunt as a pair. So did two famous strikers.

Our tip: Pass to a teammate, run past the defender, and ask for the ball back.

### Blue tang (`blue-tang`): not in the sea yet

The animal:
- The blue tang is a surgeonfish. On each side of its tail it has a sharp spine, like a surgeon’s knife. At night its blue gets a little paler. [Wikipedia](https://en.wikipedia.org/wiki/Paracanthurus)

Football, "The striker and doctor":
- Nadia Nadim was 11 when she had to flee from Afghanistan. In Denmark she became a striker of the national team. She studied as well, and in 2022 she became a doctor. She speaks eight languages. [Wikipedia](https://en.wikipedia.org/wiki/Nadia_Nadim)

Our comparison: A surgeon is a doctor who operates. One striker wants to be one.

Our tip: Learn something new every week: a turn, a trick, a pass with your weaker foot.

### Boxfish (`boxfish`): not in the sea yet

The animal:
- The yellow boxfish really is a box: hard armour covers its head and its body. Young ones are bright yellow with black spots. In danger it lets out a poison. [Wikipedia](https://en.wikipedia.org/wiki/Yellow_boxfish)

Football, "Into the box!":
- The box is the penalty area. It reaches 16.5 metres out from the goal. In there, and nowhere else, the goalkeeper may use the hands. Very many goals are scored from inside it. [Wikipedia](https://en.wikipedia.org/wiki/Penalty_area)

Our comparison: Football has a box, too.

Our tip: In the box you have little time. Shoot early, and aim for a corner of the goal.

### Trumpetfish (`trumpetfish`): not in the sea yet

The animal:
- A trumpetfish stands upright in the water, so it looks like a part of the coral. Or it swims along with big fish that eat plants, until it is close to its prey. [Wikipedia](https://en.wikipedia.org/wiki/Aulostomus_maculatus)

Football, "The sound of 2010":
- The vuvuzela is a plastic horn, about 65 centimetres long. Football fans in South Africa blow it at the matches. In 2010 the World Cup was played there, and the whole world heard it. [Wikipedia](https://en.wikipedia.org/wiki/Vuvuzela)

Our tip: Let your team hear you. Call “Mine!” or “Time!”, short and loud.

### Sea dragon (`sea-dragon`): not in the sea yet

The animal:
- The leafy seadragon lives off the south and west of Australia. With its leaves of skin it looks like seaweed. The father carries the eggs, up to 250, on his tail. [Wikipedia](https://en.wikipedia.org/wiki/Leafy_seadragon)

Football, "The red dragon":
- The team of Wales has a dragon on its shirt. In December 2024 the women of Wales beat Ireland 2-1. So they went to the Euro of 2025, their first big tournament ever. [Wikipedia](https://en.wikipedia.org/wiki/Wales_women%27s_national_football_team)

Our tip: Be hard to see. Start behind the defender’s back, and then run into the free space.

### Tiger shark (`tiger-shark`): not in the sea yet

The animal:
- A young tiger shark has dark stripes, and they fade when it grows up. It hunts alone, mostly at night, and it eats almost anything. A big one is over five metres long. [Wikipedia](https://en.wikipedia.org/wiki/Tiger_shark)

Football, "The Bengal Tigresses":
- The women of Bangladesh are called the Bengal Tigresses. In 2022 they were football champions of South Asia for the first time: 3-1 against Nepal. In 2024 they beat Nepal in the final again. [Wikipedia](https://en.wikipedia.org/wiki/Bangladesh_women%27s_national_football_team)

Our tip: Be hungry for the second ball. Follow every shot, because the keeper may drop it.

### Sawfish (`sawfish`): not in the sea yet

The animal:
- A sawfish is a ray, and it can grow six metres long. Its saw feels the weak electricity that other animals give off. All five kinds are in great danger of dying out. [Wikipedia](https://en.wikipedia.org/wiki/Sawfish)

Football, "A slice for every goal":
- When the Portland Timbers in the USA score, their mascot Timber Joey saws a slice off a big log. After the match the scorer gets it. If the team let no goal in, the keeper gets one, too. [Wikipedia](https://en.wikipedia.org/wiki/Portland_Timbers)

Our tip: Cut inside. Run along the line, turn sharply to the middle, and shoot.

### Giant squid (`giant-squid`): not in the sea yet

The animal:
- The giant squid has eight arms and two long tentacles. Its eyes are up to 27 centimetres wide. Only in 2004 was a living one photographed at home in the deep. [Wikipedia](https://en.wikipedia.org/wiki/Giant_squid)

Football, "As big as a football":
- Law 2 says what a ball must be like. It is round, and it measures 68 to 70 centimetres round the middle. At the start of a match it weighs 410 to 450 grams. [IFAB, Laws of the Game](https://www.theifab.com/laws/latest/the-ball/)

Our comparison: A football is about 22 centimetres wide. The eye of a giant squid is bigger!

Our tip: Make big eyes. Watch the ball until your foot touches it.

### Dumbo octopus (`dumbo`): not in the sea yet

The animal:
- Its name comes from Dumbo, the elephant with the big ears. The two fins on its head look just like them, and it swims with them. No other octopus lives so deep. [Wikipedia](https://en.wikipedia.org/wiki/Grimpoteuthis)

Football, "The Elephants":
- The team of Ivory Coast is called the Elephants. At home in the Africa Cup of 2024 they lost 0-4 and had to change their coach. [Wikipedia](https://en.wikipedia.org/wiki/Ivory_Coast_national_football_team)
- Then they won the final, 2-1 against Nigeria. [Wikipedia](https://en.wikipedia.org/wiki/2023_Africa_Cup_of_Nations)

Our tip: A bad match is over when the whistle blows. The next one starts at 0-0.

### Mantis shrimp (`mantis-shrimp`): not in the sea yet

The animal:
- A mantis shrimp hits with two clubs, and they are as fast as a car: more than 80 kilometres an hour. So it cracks the shells of crabs and snails. [Wikipedia](https://en.wikipedia.org/wiki/Mantis_shrimp)

Football, "The country of shrimps":
- Cameroon got its name from a river that sailors called the river of shrimps. [Wikipedia](https://en.wikipedia.org/wiki/Cameroon)
- At the World Cup of 1990 its striker Roger Milla was 38 years old. He scored four goals, and after each one he danced at the corner flag. [Wikipedia](https://en.wikipedia.org/wiki/Roger_Milla)

Our tip: A short, quick swing of the leg is enough. Then the keeper sees the shot too late.

### Hermit crab (`hermit-crab`): not in the sea yet

The animal:
- The back of a hermit crab is soft, so it lives in an empty snail shell. When it grows, it needs a bigger one. Sometimes many of them stand in a row and all swap shells. [Wikipedia](https://en.wikipedia.org/wiki/Hermit_crab)

Football, "A new shirt, 31 times":
- In May 2021 Sebastián Abreu of Uruguay held the world record: he had played for 31 professional clubs. [Guinness World Records](https://www.guinnessworldrecords.com/world-records/480644-most-professional-football-soccer-teams-played-for-by-an-individual)
- At the World Cup of 2010 his soft penalty took Uruguay to the semi-final. [Wikipedia](https://en.wikipedia.org/wiki/Sebasti%C3%A1n_Abreu)

Our comparison: A hermit crab moves into a new shell. A footballer moves to a new club.

Our tip: Try another position now and then. You will understand your teammates better.

### Sea slug (`sea-slug`): not in the sea yet

The animal:
- There are about 3,000 kinds of these sea slugs, in wonderful colours. When they are grown up, they have no shell. Some take the stings of what they eat and use them themselves. [Wikipedia](https://en.wikipedia.org/wiki/Nudibranch)

Football, "The brightest shirts":
- Jorge Campos from Mexico was a goalkeeper, and he designed his own bright shirts. Sometimes he left his goal during the match and played as a striker. He scored 38 goals. [Wikipedia](https://en.wikipedia.org/wiki/Jorge_Campos)

Our tip: Play in your own style. Be brave, and try the trick you have practised.

### Giant clam (`giant-clam`): not in the sea yet

The animal:
- A giant clam can weigh more than 200 kilos and live for more than 100 years. A grown one never moves away. By day it opens, so that the sun shines on the tiny algae that feed it. [Wikipedia](https://en.wikipedia.org/wiki/Giant_clam)

Football, "Not one goal let in":
- Germany won the Women’s World Cup of 2007 and did not let in a single goal. [Wikipedia](https://en.wikipedia.org/wiki/2007_FIFA_Women%27s_World_Cup)
- In the final Brazil had a penalty. Marta took it, and goalkeeper Nadine Angerer saved it. Germany won 2-0. [Wikipedia](https://en.wikipedia.org/wiki/Nadine_Angerer)

Our comparison: This team shut its goal better than a giant clam shuts its shell.

Our tip: Goalkeepers, come out a few steps. Then the goal looks small to the striker.

### Sea urchin (`sea-urchin`): not in the sea yet

The animal:
- A sea urchin is a ball full of spines, and it walks on hundreds of tiny tube feet. It eats mostly algae. There are about 950 kinds. [Wikipedia](https://en.wikipedia.org/wiki/Sea_urchin)

Football, "Boots for the rain":
- It rained hard at the World Cup final of 1954. West Germany had new boots with studs that could be changed for any weather. They beat the great team of Hungary 3-2. [Wikipedia](https://en.wikipedia.org/wiki/1954_FIFA_World_Cup_final)

Our comparison: Spines under your feet? Football has them, too: the studs.

Our tip: Check your boots before you play: the right studs for the grass, and both laces tied.

### Oarfish (`oarfish`): not in the sea yet

The animal:
- The giant oarfish is the longest bony fish in the world, seven to eight metres and perhaps more. Sometimes it swims upright. Another name for it is king of herrings. [Wikipedia](https://en.wikipedia.org/wiki/Giant_oarfish)

Football, "Seven World Cups":
- Formiga of Brazil is the only football player, woman or man, who has been at seven World Cups. The first was in 1995. She was in the national team for 26 years. Her name means ant. [Wikipedia](https://en.wikipedia.org/wiki/Formiga_(footballer,_born_1978))

Our comparison: The longest bony fish, and one of the longest careers.

Our tip: Ten minutes with the ball every day bring you further than one long day a week.

### Team photo: Coral reef

Football, "Eleven and no more":
- A football team has eleven players on the pitch at most, and one of them must be the goalkeeper. That is Law 3. [IFAB, Laws of the Game](https://www.theifab.com/laws/latest/the-players/)

Our tip: Look at the team photo. Who of them would you put in goal, and why?

### Team photo: Sand and grass

Football, "Ready on the bench":
- In a big competition a team may use up to five substitutes. A new player waits until the game has stopped and the other one has left the pitch. When the referee gives a sign, they come in at the halfway line. [IFAB, Laws of the Game](https://www.theifab.com/laws/latest/the-players/)

Our tip: Play along with your eyes when you sit on the bench. Then you are in the match at once.

### Team photo: Rocks and caves

Football, "What 4-4-2 means":
- A formation is counted from the back to the front, and the goalkeeper does not count. So 4-4-2 means four defenders, four midfielders and two forwards. [Wikipedia](https://en.wikipedia.org/wiki/Formation_(association_football))

Our tip: Line them up as a 4-4-2. Who of them defends, and who plays up front?

### Team photo: Open blue

Football, "The band on the arm":
- Each team must have a captain on the pitch. You know the captain by the band round the arm. That is written in Law 3. [IFAB, Laws of the Game](https://www.theifab.com/laws/latest/the-players/)

Our tip: Everybody can help like a captain. Say something kind to a teammate after a mistake.

### Team photo: Dark deep

Football, "Seven are enough":
- A match can only start when both teams have at least seven players. If one team has fewer than that, the game cannot go on. That is Law 3. [IFAB, Laws of the Game](https://www.theifab.com/laws/latest/the-players/)

Our tip: Not enough friends for a big match? Play on a small pitch, and everybody gets the ball more often.
<!-- end of facts -->
