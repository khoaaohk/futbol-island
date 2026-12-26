/**
 * TEACHERS ON THE SURF DECK (owner, night of Dec 25 2026: "also ad npcs to the surf platform to teach about surfing and how it relates to futbol. tie in concepts about balance,
 * patience, and things like that" + "tie in things like learning multiple sports is good for you"). Four people of The Point and every line they say. Data only; loaded with
 * deckPeople.ts when somebody comes near the deck, never in the first download. Each thing is told as surfing first, then as the football that is the same.
 *
 *  - Keola, an old surf coach by the boards: balance, falling and getting up, whose wave it is. Ziggy's grandpa.
 *  - Vasco, a young goalkeeper on a balance board: the ready stance, timing, breathing; gives the ten-second balance drill (deckBalance.ts).
 *  - Umi, who sits on the edge and watches waves: patience, choosing, reading the sea and the game, safety in the water.
 *  - Ziggy, a kid who plays every sport there is: why several sports are good for you.
 *
 * What is told as a fact was checked on Dec 25 2026: DECK_SOURCES. Health facts are "linked with", never a promise. The rest is these people's own story.
 */
import type {NpcDefinition} from '../town/npcDialogues';
import type {NpcChallenge,NpcFresh} from '../town/npcFreshTypes';
import type {NpcLookOverride} from '../town/beanLooks';
import type {BeanLook,Outfit} from '../graphics/beanLook';
import type {Visit} from './islandSeam';
import {DECK_SPOTS} from './deckSpots';
import {POINT} from './islandArea';

type Topic={id:string;question:string;answer:string;followUp:{question:string;answer:string}};
export type Hour='day'|'sunset'|'night';
export type SurfNews='first'|'tube'|'rode'|'none';
export type DeckPerson={id:string;name:string;role:string;pursuit:string;persona:string;character:'female'|'male';face:'light'|'warm'|'deep';clothing:'classic'|'coast'|'sunset';body?:'balanced'|'strong'|'slim';age?:'kid'|'teen'|'adult'|'elder';look:NpcLookOverride;/** their own colours, over what the island would pick; bare feet = socks and boots as the body */dress:{look:Partial<BeanLook>;outfit:Partial<Outfit>};
 greeting:string;lines:string[];/** one more line while the light is so */hour:Record<Hour,string>;/** the first words after you come back from the waves */surf:Record<SurfNews,string>;topics:Topic[];challenges:NpcChallenge[];returning:string[];/** said to themselves as you pass, and when alone */near:string[];idle:string[]};
const bare=(body:string,more:Partial<Outfit>):Partial<Outfit>=>({...more,socks:body,socks2:body,boots:body});
const T=(id:string,question:string,answer:string,q:string,a:string):Topic=>({id,question,answer,followUp:{question:q,answer:a}});
const C=(id:string,prompt:string,options:[string,string,string],correct:0|1|2,right:string,wrong:string):NpcChallenge=>({id,prompt,options,correct,right,wrong});

export const DECK_CAST:readonly DeckPerson[]=[
 {id:'surf-keola',name:'Keola',role:'Surf coach at The Point',pursuit:'MINDING THE BOARDS',persona:'Has taught half the island to stand on a board, plays walking football on Sundays, and is Ziggy’s grandpa.',
  character:'male',face:'deep',clothing:'coast',body:'strong',age:'elder',look:{skin:5,hair:'bun',hairColor:'#e8e4da',headwear:'none',build:'wide',top:'#1f8f8a'},dress:{look:{body:'#d79a62',eyes:'happy',mouth:'smile'},outfit:bare('#d79a62',{shirt:'#1f8f8a',shirt2:'#fff2cd',shorts:'#f2dfae'})},
  greeting:'Welcome to The Point! I teach surfing here, and I borrow half my lessons from football. Want to hear what the two have in common?',
  lines:[
   'Feel how the deck moves? Bend your knees a little. There. You have started already.',
   'I still play football on Sundays. The walking kind! Nobody may run, so everybody has to think.',
   'Every board on this rack has thrown me in the sea at least once. We are still good friends.',
   'A good surfer and a good midfielder look the same from here: low, calm and looking around.',
   'Start on a long, wide board. It forgives you, the way a good team-mate forgives a bad pass.',
   'If you can wait for a wave, you can wait for a pass. It is the same muscle.'],
  hour:{day:'Good light and clean water. A fine day to fall in a few times.',sunset:'The sun goes down and nobody hurries. The best hour to try one thing slowly.',night:'At night I count the boards and tell stories. Rest is part of training too.'},
  surf:{first:'I saw it! Your first wave! Keep that feeling. It is the same one as your first goal.',tube:'You went inside the wave and came out again! You stayed low. I could tell from here.',rode:'Nice ride! Now tell me: were your knees bent, or was it luck? Next time, do it on purpose.',none:'The sea said no today? It says that to me all the time. Shake the water off and ask again.'},
  topics:[
   T('stand','How do I stay up on a board?','Low hips, bent knees, eyes up. Look at your feet, and that is where you will end up.','Is that football too?','The very same shape. Low and loose is how you turn with the ball at your first touch, and how a defender gets ready to go either way.'),
   T('fall','What if I keep falling off?','Then you are surfing! Go off to the side, away from the board, and keep your arms over your head till you know where it is.','How do footballers fall?','By losing the ball. The cure is the same: get up, look round, and run back into the game before you feel sorry for yourself.'),
   T('peak','Who gets to take the wave?','The surfer closest to the peak, the place where it breaks first. The rest of us wait and cheer.','What if I cut in by mistake?','Lift a hand, say sorry, and leave the next one for them. It is like a foul in football: own it, help them up, play on.'),
   T('origin','Where does surfing come from?','From the islands of the Pacific. In Hawaiʻi it is called heʻe nalu, and long ago everyone did it: young and old, chiefs and all the rest.','Who made it famous?','Duke Kahanamoku of Hawaiʻi did a lot of that. He won Olympic gold as a swimmer, and he showed people far away how to surf.'),
   T('feet','Which foot goes in front?','The one that feels right. Left foot in front is called regular, right foot in front is called goofy. Neither is better.','Should I learn both ways?','Later, yes! First make one way yours. The other way round is called switch. It is like your weaker foot in football: wobbly at first, then a secret door.'),
   T('dry','Why practise on the deck first?','Because a deck waits for you and a wave does not. Ten slow tries up here make the first wet one easier.','What is the football version?','A wall and a ball. The same pass, over and over, till your foot does it without asking your head.'),
   T('wax','What is the wax for?','Grip! A wet board is slippery, so we rub wax on top, where the feet go.','So it is like boots?','Just like boots. Look after the thing under your feet before the game, and it looks after you.')],
  challenges:[
   C('friend','A friend is nearer the peak and starts to paddle. You want that wave too. What do you do?',['Let it go and cheer','Paddle round them','Go at the same time'],0,'That is it. One wave, one surfer. Your turn comes, and people remember who was fair.','That spoils it for both of you. Who is closest to the place where the wave breaks?'),
   C('shake','You are up on the board and it starts to shake. What helps?',['Stand up tall','Sink your hips','Stare at your feet'],1,'Yes. Low is steady. Try it the next time a defender leans on you.','That makes you tip. Think of a keeper waiting for a shot.'),
   C('grass','You lose the ball and land on the grass. What comes first?',['See who was watching','Tell the grass off','Get up and get back'],2,'Good. The fall is over. The next play is not.','Funny, but the game has moved on. What would help your team right now?')],
  returning:['You came back! Did you get to try what we said about “{topic}”?','Ah, my student. Last time you asked me “{topic}”. Want another one?','Good to see dry hair. We talked about “{topic}”, remember?'],
  near:['Knees soft, eyes up.','That rack needs one more board.','Low is steady. Always was.','Salt in the hair, smile on the face.','Somebody is about to fall in. Good!','First lesson: wait your turn.'],
  idle:['Wax, wait, wave. In that order.','Walking football on Sunday. No running!','Ziggy left sand in the wax again.','The sea keeps no score.']},

 {id:'surf-vasco',name:'Vasco',role:'Goalkeeper who surfs',pursuit:'KEEPING HIS BALANCE',persona:'Keeps goal on Saturdays, surfs on Sundays, and trains for both on a balance board.',
  character:'male',face:'warm',clothing:'classic',body:'slim',age:'teen',look:{skin:3,hair:'curls',hairColor:'#3a2a22',headwear:'none',build:'tall',top:'#d3e04a'},dress:{look:{body:'#6cc0ee',eyes:'dots',mouth:'o',gloves:'#ff7a3c'},outfit:bare('#6cc0ee',{kind:'kit',shirt:'#d3e04a',shirt2:'#23315e',shorts:'#23315e',number:1})},
  greeting:'Hey! I keep goal on Saturdays and surf on Sundays. Both days I mostly try not to fall over. Want a go on the balance board?',
  lines:[
   'Don’t make me laugh, I’m balancing. Okay, you can make me laugh a little.',
   'Keepers and surfers do a lot of waiting. Then it all happens in one second.',
   'My gloves and salt water are not friends. I bring them anyway. Once a keeper, always a keeper.',
   'Watch my knees. If they stop bending, I stop standing.',
   'I let in three goals and fell off five waves last weekend. I learned eight things.',
   'Small steps, soft landings. That goes for boards and for my six-yard box.'],
  hour:{day:'Bright day, no excuses. Can you hold it for ten seconds?',sunset:'Low sun, long shadows. That is when a high ball is hardest to see, so I practise now.',night:'Night training! In the dark I have to feel the board, not look at it.'},
  surf:{first:'That was your first wave! I shouted so loud that Umi had to start counting again.',tube:'You were in the tunnel! It is like catching a cross in a crowd. Loud, wet, then suddenly quiet.',rode:'I saw you ride! Good timing. You stood up when the wave pushed, not before.',none:'No wave today? I have matches like that. Two breaths, then back on the board.'},
  topics:[
   T('why','Why do you train on a balance board?','My coach lent it to me for my ankles and knees. It turned out to be the best surf lesson I ever had.','Do football teams do this?','Standing on one leg with a ball is part of a well-known football warm-up. In a big study of girls’ teams, the ones who did that warm-up had fewer injuries.'),
   T('shot','How do you get ready for a shot?','Feet apart, knees bent, hands out, weight on my toes. Put a board under me and I would not have to change a thing.','And then you dive?','Not yet! If I go too soon, the striker rolls it where I was. First see it, then go.'),
   T('calm','How do you stay calm?','In through the nose, out through the mouth, nice and slow. I count to five each way.','Does that work for penalties?','It helps me. One slow breath, pick a plan, stick to it. That goes for the kicker too.'),
   T('when','When do you stand up on a wave?','When I feel it push. Too early, and it leaves without me. Too late, and I go over the front.','Is that like a striker’s run?','Exactly like it! Go as the pass is played. Too early and you are offside, too late and the defender is there.'),
   T('eyes','Where do you look when you balance?','At one thing, far away, that does not move. My feet sort themselves out.','And with the ball?','Little looks up, all the time. Ball, space, ball, runner. You steer with your eyes in both games.'),
   T('scared','Do big shots scare you?','A bit. So I begin with small ones and go up a size when it feels easy. I do waves the same way.','Who looks out for you?','A friend, always. I never surf alone, and I never face a striker without a defender to shout at.'),
   T('beaten','What do you do when a goal goes in?','Pick it out, throw it back, shake my arms. A wipeout is the same: breathe, grab the board, paddle out.','Do you think about it later?','After the match, yes. I choose one thing to do better. One is enough. Five is just worrying.')],
  challenges:[
   C('tip','The board starts to tip. Where do you look?',['At my toes','Far away, at one spot','At who is laughing'],1,'Right! Your head stays still, so the rest of you settles down.','Then your head drops, and the rest follows. Try the other way.'),
   C('penalty','Penalty against us. What do I do first?',['One slow breath','Shout at the kicker','Dive and hope'],0,'Yes. Calm first. Then I watch the run-up and the standing foot.','I have tried that. It did not go well. What does my chest need before my hands?'),
   C('run','When should a striker start the run behind the line?',['Long before the pass','After the defender','As the pass is played'],2,'Perfect. The same as standing up on a wave. Feel the push, then go.','That is the wave you miss. Think of the moment it pushes you.')],
  returning:['Hey, you asked me “{topic}” last time. Did it help?','Back for more? I was just thinking about “{topic}”.','My favourite student! We did “{topic}”. What is next?'],
  near:['Eight, nine… oh, hello! One, two…','Weight on the toes. Toes!','If I fall now, you saw nothing.','Breathe out. Slowly.','Big hands, quiet feet.','Look far, stand still.'],
  idle:['Penalty on Saturday. One breath.','Knees, do your job.','A wave is a cross you can ride.','My coach would laugh at this.']},

 {id:'surf-umi',name:'Umi',role:'Wave watcher',pursuit:'WAITING FOR THE RIGHT ONE',persona:'Sits on the edge of the deck with bare feet over the water and never takes the first wave.',
  character:'female',face:'light',clothing:'sunset',age:'adult',look:{skin:2,hair:'long',hairColor:'#2b2a33',headwear:'cap',headwearColor:'#fff2cd',build:'regular',top:'#e8674f'},dress:{look:{body:'#ffc48a',eyes:'dots',mouth:'smile',blush:'#ff9d86'},outfit:bare('#ffc48a',{shirt:'#e8674f',shirt2:'#fff2cd',shorts:'#35507a'})},
  greeting:'Shh. The big ones are still coming. Sit with me? I count waves the way a midfielder counts players.',
  lines:[
   'One small, two small, three… no. Not yet.',
   'People think I am doing nothing. I am choosing.',
   'The sea never makes the same wave twice, and no two passes are the same. So I keep looking.',
   'If you hurry, you see one wave. If you wait, you see the whole sea.',
   'My feet are in no rush. My eyes are busy.',
   'A gap in the waves is like a gap in the defence. It never stays open for long.'],
  hour:{day:'You can see far today. Look for the dark lines. Those are waves that have not arrived yet.',sunset:'When the sun is low, every wave gets a gold edge. Choosing is harder now.',night:'At night I listen instead. The big ones hum before they come.'},
  surf:{first:'Your first one. I counted it. It was wave number forty-one, and it was yours.',tube:'You were inside it. For a moment I could not see you at all. Then, there you were.',rode:'You let some go, and then you took a good one. That is the whole secret.',none:'You came back without a wave. Good. You did not take a bad one.'},
  topics:[
   T('wait','What are you waiting for?','The right one. Waves come in groups called sets. The small ones lead, and the biggest are in the middle.','What if I take the first one?','Then you are still paddling back when the good one comes. In football, too, the first pass you see is not always the best.'),
   T('sea','How do you read the sea?','I look far out, not at my feet. Where it lifts, where it breaks, where it stays flat.','Can you read a match like that?','Yes. Look past the ball. Who is running, who is free, where is the gap? Then the pass is easy.'),
   T('tackle','What does waiting teach a defender?','To stay standing. Stay close, show them the side, and wait for a heavy touch. Dive in, and one flick leaves you behind.','Isn’t waiting just being slow?','No. I am ready the whole time. Slow is late. Patient is on time.'),
   T('safe','Is the sea dangerous?','It can be. So I swim where lifeguards watch, between their flags, and never alone.','What if a current pulls me away?','Stay calm and float. Raise a hand and call. Never swim straight against it: go along the beach till it lets go, then come in.'),
   T('many','How many waves are in a set?','Nobody can promise you. Perhaps three, perhaps fifteen. So I watch instead of guessing.','Is there no magic number?','None. And no magic minute for a goal, either. Be ready in every one.'),
   T('miss','What if I miss a good one?','Wave at it. There is another behind it, and now you know what it looks like.','And a missed chance at goal?','The same. Make the run again. The ball likes to find the one who keeps coming.'),
   T('bored','Is waiting never boring?','Sometimes. Then I look harder and find something new. The quiet minutes of a match are for looking, too.','What is there to find?','Who stands too high, who looks tired, where the space is. When the ball comes, you already know.')],
  challenges:[
   C('three','Two small waves, then a tall dark line behind them. Which one is yours?',['The first one','The tall one behind','Any of them, just go'],1,'Yes. You let two go and you are still fresh. Well chosen.','You could. But then you are paddling back when the tall one breaks.'),
   C('attacker','A winger comes at you with the ball. How do you begin?',['Slide in at once','Turn and run away','Stay up, slow them'],2,'Good. Now they must decide, and help is on its way to you.','That opens the door. What keeps you between the ball and the goal?'),
   C('marked','Your team-mate is marked. The pass is not on. What now?',['Keep it, look again','Pass it anyway','Boot it far away'],0,'Yes. One second later, the picture is a new one.','That gives the ball away. What would a wave watcher do?')],
  returning:['You sat here before and asked “{topic}”. The sea has an answer too, if you listen.','Ah. “{topic}”. I have been thinking about that.','Same place, new waves. Last time it was “{topic}”.'],
  near:['Not that one.','Small. Small. Oh, maybe.','Do you see the dark line?','Waiting is also playing.','Listen. A set is coming.','That one was somebody else’s.'],
  idle:['Thirty-eight. Thirty-nine.','The gap opens if you let it.','No hurry. The sea has all day.','A good pass is worth the wait.']},

 {id:'surf-ziggy',name:'Ziggy',role:'Plays every sport there is',pursuit:'CHOOSING THE NEXT SPORT',persona:'Eight years old, Keola’s grandchild, with a bag full of balls and a different sport for every day of the week.',
  character:'female',face:'deep',clothing:'classic',age:'kid',look:{skin:6,hair:'puffs',hairColor:'#2a1d18',headwear:'headband',headwearColor:'#2f9fc4',build:'short',top:'#f0c04e'},dress:{look:{body:'#b795ec',eyes:'ovals',mouth:'grin'},outfit:{shirt:'#f0c04e',shirt2:'#294f43',shorts:'#294f43',socks:'#ffffff',socks2:'#ee7b52',boots:'#2f9fc4',number:4}},
  greeting:'Hi! Monday football, Wednesday swimming, Friday basketball, and SURFING at the weekend. My bag is bigger than me! What do you play?',
  lines:[
   'Guess what is in my bag. Nope! Guess again. It is everything.',
   'Our football coach says I turn like a surfer. Grandpa says I stand like a footballer. Ha!',
   'I am not the best at any of them. I am the happiest at all of them.',
   'Today I learned a new thing and sat down in the sea. Good day!',
   'Rule one of my bag: there is always a ball in it.',
   'On Tuesdays I do nothing at all. It is my second favourite sport.'],
  hour:{day:'The sun is up! That makes three sports before dinner.',sunset:'One more game before dark! That is what I always say. Then I say it again.',night:'Grandpa Keola says ten more minutes. He said that an hour ago.'},
  surf:{first:'YOUR FIRST WAVE! Quick, which foot was in front? Remember it for ever!',tube:'You were INSIDE a wave. I am going to tell everybody at swimming.',rode:'You did it! Are your legs like jelly? Mine always are. That is how you know they worked.',none:'No wave? I missed eleven shots at basketball on Friday. Then the twelfth went in!'},
  topics:[
   T('sports','Why do you play so many sports?','Because they are all fun, and they help each other! Surfing gives me balance, basketball gives me jumps, football gives me quick feet.','Is it good for you?','Children’s doctors say so! Playing several sports when you are young is linked with fewer injuries, less stress and less burn-out.'),
   T('stars','Do famous players do that?','Yes! Ellyse Perry played for Australia at World Cups in football AND in cricket.','Any more?','Erling Haaland did handball, athletics and cross-country skiing when he was a boy. Then football won!'),
   T('rest','Don’t you get tired?','I have lazy days! One or two every week with no training at all. I just play around.','Who told you that?','Children’s doctors in America. A day or two of rest every week, and a few months off in the year. Grown-ups forget that part.'),
   T('help','Can one sport help another?','Abby Wambach scored loads of headers for the USA. Going up for rebounds in basketball helped her read the ball in the air.','And what did surfing teach you?','Bend your knees and look up! Our football coach thinks that was her idea.'),
   T('pick','Do I have to choose just one?','No rush! Children’s doctors say it can wait until you are a much older teenager. And you never have to.','What if I only like football?','Then play football! And climb, swim, dance and chase your friends. Your body likes a mix.'),
   T('best','What is the best sport?','The one I am doing right now!','What if it stops being fun?','Tell a grown-up you trust. Have a rest, or try something new. Most of us play because it is fun, so fun matters.'),
   T('late','Am I too old to start?','Nobody is! Sam Kerr played Australian football until she was twelve. Then she switched, and she became one of the best strikers in the world.','Do I lose the old skills?','Nope. They just put on a new shirt.')],
  challenges:[
   C('knee','My knee hurts after six days of football. What should I do?',['Play through it','Tell a grown-up, rest','Train a bit more'],1,'Yes! Pain is a message. Rest it, and see a doctor if it does not go away.','Ouch, no. My knee is trying to tell me something. What does it want?'),
   C('high','Which sport helps a keeper with high balls?',['Basketball','Chess','Fishing'],0,'Jump, stretch, catch it at the top. It is the same move!','I like that one too, but nobody jumps! Where do you catch a ball up high?'),
   C('reason','What is the best reason to try a new sport?',['To skip homework','To beat everybody','To have fun and learn'],2,'Yes! And you find new friends in every one.','Hee hee. That is not it. Why do you run outside when the bell rings?')],
  returning:['You are back! I told my whole swimming class about “{topic}”.','Hi hi hi! Remember “{topic}”? I have more!','I kept your place on the bench. Last time it was “{topic}”.'],
  near:['Is it snack time or sport time?','Which sport is today? ALL of them.','I can hop on one leg. Watch!','My bag is heavy. It is full of games.','Race you to the steps!','New day, new ball.'],
  idle:['Swim, kick, jump, snack, repeat.','I have four team shirts. One is clean.','Lazy day tomorrow. Best training!','Grandpa wobbles less than me.']}];

/** What is told as a fact, and where it was read (Dec 25 2026). */
export const DECK_SOURCES:readonly {about:string;title:string;url:string}[]=[
 {about:'several sports: fewer injuries, less stress and burn-out; choosing one sport can wait until late in the teens',title:'American Academy of Pediatrics, clinical report “Sports Specialization and Intensive Training in Young Athletes” (2016), as told by Contemporary Pediatrics',url:'https://contemporarypediatrics.com/view/how-sports-specialization-can-hurt'},
 {about:'rest days: 1 to 2 a week, at least 2 to 3 months off in the year; a variety of sports; fun is the first reason to play',title:'American Academy of Pediatrics, HealthyChildren.org, “Burnout in Young Athletes: How to Keep the Fun in Sports”',url:'https://www.healthychildren.org/English/health-issues/injuries-emergencies/sports-injuries/Pages/Too-Much-Too-Soon-Overtraining.aspx'},
 {about:'one-leg balance is part of the football warm-up; the teams who did it had fewer injuries overall',title:'Soligard and others, BMJ 2008, cluster randomised trial with girls’ teams',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC2600961'},
 {about:'Ellyse Perry: World Cups for Australia in football and cricket',title:'Australian Institute of Sport, speaker page',url:'https://www.ausport.gov.au/events/2026-tid-conference/presenters/ellyse-perry'},
 {about:'Erling Haaland: handball, athletics and cross-country skiing as a boy',title:'GOAL, facts about Erling Haaland (his father in Dagbladet); The Wall Street Journal via To Vima',url:'https://www.goal.com/en/lists/15-fun-facts-about-erling-haaland/bltafd1c3ba5da62deb'},
 {about:'Abby Wambach: reading the ball in the air, from rebounds in basketball',title:'Sports Illustrated, June 3 2015',url:'https://www.si.com/soccer/2015/06/03/abby-wambach-usa-womens-world-cup-uswnt'},
 {about:'Sam Kerr: Australian football until she was twelve',title:'Football Australia, matildas.com.au: “I played with the boys until I was 12”',url:'https://matildas.com.au/news/i-had-a-black-eye-and-bloody-lip-dad-couldnt-watch-me-get-roughed-anymore'},
 {about:'Duke Kahanamoku: Olympic swimming gold, spread surfing',title:'Team USA Hall of Fame',url:'https://www.teamusa.com/hall-of-fame/hall-of-fame-members/duke-kahanamoku'},
 {about:'heʻe nalu: everyone surfed, young and old, chiefs and commoners',title:'Kumukahi, Kamehameha Schools',url:'https://kumukahi.org/units/na-kanaka/mauli-ola/hee-nalu'},
 {about:'sets of waves: 3 to 15 or more, the small ones lead, the largest in the middle, the number is chance',title:'Scientific American, a meteorologist of the National Weather Service',url:'https://www.scientificamerican.com/article/why-do-waves-always-break'},
 {about:'the peak: who is closest has the right of way; say sorry after dropping in',title:'City of Gold Coast, surfing',url:'https://www.goldcoast.qld.gov.au/Things-to-do/Gold-Coast-beaches/Surfing'},
 {about:'currents: stay calm, float, hand up and shout, never straight against it, along the beach, between the flags',title:'Met Office with the RNLI, “Understanding rip currents”',url:'https://weather.metoffice.gov.uk/warnings-and-advice/seasonal-advice/travel/out-and-about/understanding-rip-currents'},
 {about:'slow breathing: in through the nose, out through the mouth, counting to five',title:'NHS, breathing exercises for stress',url:'https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/'},
 {about:'falling off a board: to the side, away from it, arms over the head',title:'Rapture Surfcamps, “How to fall safely while surfing”',url:'https://www.rapturecamps.com/learn-to-surf/surf-fundamentals/falling-safely'},
 {about:'regular, goofy, neither better; switch comes later',title:'Rapture Surfcamps, “Surf stance”',url:'https://www.rapturecamps.com/learn-to-surf/surf-fundamentals/stance'}];

/** News of a ride is told once by each of them, within three minutes of coming back. */
const NEWS_MS=180000,/** ... and stays the same while one chat opens (it is read several times) */HOLD_MS=6000;
/** The four as the island's own people system wants them. `greeting` and `lines` are asked when a chat opens: they know the hour and your last surf. */
export function deckTalkers(o:{now:()=>number;hour:()=>Hour;floor?:(id:string)=>number;actions?:Record<string,NpcDefinition['actions']>}){
 let news:{kind:SurfNews;at:number;told:Map<string,number>}|null=null;
 const fresh=(id:string):SurfNews|null=>{if(!news)return null;const t=o.now();if(t-news.at>NEWS_MS){news=null;return null;}let at=news.told.get(id);if(at===undefined)news.told.set(id,at=t);return t-at<HOLD_MS?news.kind:null;};
 const npcs:NpcDefinition[]=DECK_CAST.map(c=>{const s=DECK_SPOTS[c.id],pool:NpcFresh={topics:c.topics.slice(3),challenges:c.challenges,openers:[],returning:c.returning};
  return {id:c.id,name:c.name,role:c.role,pursuit:c.pursuit,persona:c.persona,character:c.character,face:c.face,clothing:c.clothing,...(c.body?{body:c.body}:{}),...(c.age?{age:c.age}:{}),look:c.look,x:POINT.x+s.x,z:POINT.z+s.z,workYaw:s.yaw,...(s.pose?{pose:s.pose}:{}),area:'beach' as const,
   floor:()=>o.floor?.(c.id)??POINT.y,topics:c.topics.slice(0,3),fresh:pool,thoughts:{near:c.near,idle:c.idle},...(o.actions?.[c.id]?{actions:o.actions[c.id]}:{}),
   get greeting(){const k=fresh(c.id);return k?c.surf[k]:c.greeting;},get lines(){return fresh(c.id)?[]:[...c.lines,c.hour[o.hour()]];}} as NpcDefinition;});
 return {npcs,/** Back from the waves: `v` = what the ride counted (null: no wave), `first` = the first wave ever. */surfed(v:Visit|null,first:boolean){news={kind:!v||v.rides<1?'none':first?'first':v.tunnel>=.5?'tube':'rode',at:o.now(),told:new Map()};}};
}
