import type {MovePage} from './skillMovePages';
import {MOVES_HUB_PATH} from './skillMovesPublic';
/**
 * Move pages on the air-ball foundation (Nov 26 2026): juggling and flick-ups. Solo ball skills: `move` is null and `solo` names
 * the clip in lib/graphics/soloSkills.ts (the freestyle-trick beats the island's freestylers already play). The steps come from
 * that clip, so the words and the bean never disagree. Kept in their own file so batches that add ground moves to
 * skillMovePages.ts merge without touching these. Spanish: lib/i18n/es/skillMovesAir.ts.
 * Honesty rule for this family: say what the skill trains (touch, balance, weak foot) and do not claim it beats defenders.
 */
const P=(slug:string)=>`${MOVES_HUB_PATH}/${slug}`;
/** A juggling square seen from above: four cones, the player in the middle, the ball in front, the lift drawn as the move. */
const square=(labels:MovePage['drill']['map']['labels'],alt:string):MovePage['drill']['map']=>({cones:[[100,60],[200,60],[100,160],[200,160]],defenders:[],player:[150,122],ball:[150,106],
 paths:[{d:'M150 98 L150 74',kind:'move',head:'M143 82 L150 68 L157 82'}],labels,alt});
const GAME={path:'/games/soccer-juggling-game',name:'Keepy-Uppy Beat (juggling game)',line:'Keep the ball up to the beat, in your browser.'};
const CHALLENGE={path:'/tools/soccer-juggling-challenge',name:'Juggling challenge',line:'Set a target, count your touches and track your best.'};
const FIRST_TOUCH={path:'/learn/soccer-terms/first-touch',name:'What is a first touch?',line:'The touch that decides what you can do next.'};
const WEAK={path:'/learn/soccer-terms/weak-foot',name:'What is a weak foot?',line:'Why you practise with both feet.'};

const laces:MovePage={
 slug:'laces-keep-ups',move:null,solo:'lacesKeepUps',path:P('laces-keep-ups'),name:'Laces keep-ups',
 title:'How to Juggle a Soccer Ball: Keep-Ups for Kids, Step by Step',
 h1:'How to do keep-ups with your laces',
 desc:'Soccer juggling for kids: keep the ball up with small touches on your laces. Six steps in 3D with a touch counter, common mistakes and a drill you can count.',
 answer:'To do keep-ups, lock your ankle, point your toes a little and tap the ball up with your laces, no higher than your waist. Let it drop, and tap it again with the same foot before it lands. Small, soft touches are the secret: the lower the ball goes, the easier the next touch is.',
 facts:{who:'',foot:'Laces, ankle locked',best:'You want a softer first touch'},
 when:{intro:'Keep-ups are practice, not a match move. You will almost never juggle in a game, but every touch teaches your foot how hard to meet the ball, and that is what makes your first touch soft when a pass arrives.',
  items:['At home or before training, with one ball and two steps of space. Five minutes a day beats one long session a week.','To warm up your touch before a game: ten small touches with each foot.','To train your weak foot. It will feel clumsy at first. Count its touches on their own and try to beat that number.','To learn balance: you stand on one leg for every touch, the same way you do when you pass or shoot.','Do not juggle in a match when a teammate is free or a defender is close. Control the ball and play.']},
 mistakes:['Kicking too high. A ball that flies over your head is hard to reach again. Keep it below your waist.','A floppy ankle. If your foot wobbles, the ball spins away. Lock the ankle and keep the foot still as the ball lands on it.','Using your toe. The ball flies forward off the toe end. Meet it on the flat of your laces.','Leaning back. Keep your chest over the ball and your knees a little bent, so you can step to it.','Only ever using your best foot. Count your weak foot too, even if the number is small.'],
 drill:{name:'Drop, touch, catch',setup:'One ball each and a square of four cones, about two big steps wide. Stand in the middle. A slightly soft ball is easier to start with.',
  steps:['Hold the ball in both hands and drop it onto your laces. One touch up, then catch it. Do five in a row.','Now two touches before you catch it. Then three. If the ball leaves the square, your touch was too big.','Let it bounce once between touches if you need to. Take the bounce away when you can.','Count your best run without a catch. Aim for 5 in a row, then 10, then 20, and write the number down.'],
  coach:'Listen to the touches. A good keep-up sounds soft and even, like a slow drum. A loud slap means the foot swung too hard.',
  map:square([{x:214,y:64,t:'Cone square',big:true},{x:214,y:80,t:'2 steps wide'},{x:166,y:126,t:'You',big:true},{x:30,y:84,t:'Small touch,'},{x:30,y:100,t:'below your waist'},{x:30,y:150,t:'5, then 10,'},{x:30,y:166,t:'then 20'}],
   'Drill set-up: a small square of four cones with the player in the middle and the ball in front. An arrow shows the ball going up a short way from the foot.')},
 history:[],sources:[],
 links:[
  {path:P('toe-flick-up'),name:'Pull-back toe flick',line:'Get the ball up without your hands.'},
  {path:P('alternating-keep-ups'),name:'Alternating-feet keep-ups',line:'The next rung: one touch on each foot.'},
  FIRST_TOUCH,WEAK,CHALLENGE,GAME],
 play:{line:'On Futbol Island your player does keep-ups when you walk with your ball and press Juggle ball, and the Keepy-Uppy Beat game in the arcade is all about keeping it up in rhythm.',
  where:'Walk with your ball and tap the Juggle ball button, and count the touches as your player keeps it up. Then find the arcade room and try to beat your number in Keepy-Uppy Beat.'},
 poster:{src:'/moves/laces-keep-ups/poster.webp',width:1280,height:800,alt:'A bean player taps the ball up with the laces, with a line showing how high the ball goes'},
};

const flick:MovePage={
 slug:'toe-flick-up',move:null,solo:'toeFlick',path:P('toe-flick-up'),name:'Pull-back toe flick',
 title:'How to Flick a Soccer Ball Up: The Toe Flick for Kids in 3D',
 h1:'How to flick the ball up with your toe',
 desc:'The pull-back toe flick for kids: roll the ball back with your sole, slide your toe under it and lift. Six steps in 3D, common mistakes and a counting drill.',
 answer:'To flick the ball up, put your sole on top of it and roll it back toward you. As it rolls, drop your foot behind it, slide your toe under the ball and lift your foot. The ball rolls up onto your foot and pops into the air, ready for your first keep-up.',
 facts:{who:'',foot:'Sole, then the toe',best:'You want to start juggling without your hands'},
 when:{intro:'The toe flick is how players get the ball off the ground to start juggling. It is practice for your sole and your timing, not a way to beat a defender.',
  items:['Every time you start keep-ups. Picking the ball up with your hands is fine at first, but the flick is the real start.','To train your sole: the roll back is the same touch as a drag-back, just smaller.','To train your weak foot. The flick needs a soft, exact touch, so it is good practice for the foot you trust less.','In a kick-about, to lift the ball for a volley to a friend.','Do not try it in a match with a defender close. The ball is still for a moment and easy to steal.']},
 mistakes:['Rolling the ball too hard. It runs past your standing foot and you cannot get under it. A slow roll of one ball-width is enough.','Stabbing at the ball. The toe slides under while the ball is still rolling toward you. It does not kick it.','Foot flat on the ground. Point your toe down so it fits under the ball like a ramp.','Lifting only the toe. Lift your whole foot and your knee, and the ball comes up with it.','Flicking it too high. Just above the knee is plenty for the first touch.'],
 drill:{name:'Flick and catch',setup:'One ball each on flat grass, inside a small square of four cones. Stand with the ball one short step in front of you.',
  steps:['Sole on the ball. Roll it back and let it stop against your toe. Do this five times with no lift, just to feel the roll.','Now roll, slide your toe under and lift. Catch the ball in your hands. Count how many of 10 you catch.','When you catch 5 of 10, swap the catch for one touch on your laces, then catch.','Then flick, two touches, three touches. Do the same with your other foot.'],
  coach:'Watch the roll, not the lift. If the ball rolls slowly back to the toe, the lift is easy. Most misses start with a roll that is too fast.',
  map:square([{x:214,y:64,t:'Cone square',big:true},{x:166,y:126,t:'You',big:true},{x:30,y:84,t:'Roll it back,'},{x:30,y:100,t:'toe under, lift'},{x:30,y:150,t:'Catch 5 of 10,'},{x:30,y:166,t:'then add a touch'}],
   'Drill set-up: a small square of four cones with the player in the middle and the ball in front. An arrow shows the ball lifting off the ground from the toe.')},
 history:[],sources:[],
 links:[
  {path:P('laces-keep-ups'),name:'Laces keep-ups',line:'What to do once the ball is in the air.'},
  {path:P('drag-back'),name:'Drag-back',line:'The same sole roll, used to escape a defender.'},
  FIRST_TOUCH,WEAK,CHALLENGE,GAME],
 play:{line:'On Futbol Island most tricks the freestylers play on the court start with this flick, and you can watch a flick-up in the Make it yours preview.',
  where:'Open Make it yours and use the arrows under the preview to reach Flick-up, in Ball mastery. Then walk to the freestyle court and watch Teo start his tricks with the flick.'},
 poster:{src:'/moves/toe-flick-up/poster.webp',width:1280,height:800,alt:'A bean player lifts the ball off the ground with the toe, with a line showing the ball rising'},
};

const thigh:MovePage={
 slug:'thigh-keep-ups',move:null,solo:'thighKeepUps',path:P('thigh-keep-ups'),name:'Thigh keep-ups',
 title:'Thigh Keep-Ups: How to Juggle With Your Thigh, for Kids in 3D',
 h1:'How to do keep-ups with your thigh',
 desc:'Thigh juggling for kids: lift your knee so your thigh is flat and let the ball bounce softly off the middle. Six steps in 3D, mistakes and a counting drill.',
 answer:'To do thigh keep-ups, lift your knee until your thigh is flat like a table and let the ball land in the middle of it. Do not swing up at the ball: the thigh is big and soft, so a small lift is enough to send it back up in front of your face. Put your foot down, then lift again for the next one.',
 facts:{who:'',foot:'Flat top of the thigh',best:'A ball drops to you at waist height'},
 when:{intro:'Thigh keep-ups are practice for one real job: taking a ball that drops out of the air at waist height and making it fall at your feet. It is the same soft give you use for thigh control in a match.',
  items:['After you can do five keep-ups with your laces. The thigh is a bigger target, but the timing is new.','To practise for high passes, throw-ins and goal kicks that drop toward you.','To train both legs: one thigh, then the other, is the first easy way to switch sides.','To link surfaces: thigh, then foot, then thigh. Choosing the right surface for the height is a real match skill.','In a match, use your thigh once to bring the ball down, not to juggle. One touch, then play.']},
 mistakes:['Hitting it with your knee. The knee is hard and round, so the ball flies away. Meet it on the flat middle of your thigh.','Thigh pointing down. If your knee is too low, the ball runs off the end. Lift until the thigh is level.','Swinging up hard. The ball goes over your head. Lift gently and let the ball do the bouncing.','Leaning back. Stay tall, with your arms out for balance and your standing knee a little bent.','Leaving your leg in the air. Put your foot down between touches so you are balanced for the next one.'],
 drill:{name:'Thigh table',setup:'One ball each inside a square of four cones, about two big steps wide. Start with the ball in your hands.',
  steps:['Drop the ball onto your thigh, one touch, and catch it. Five on your right thigh, five on your left.','Two touches on the same thigh before you catch. Then three.','Now one thigh, then the other: right, left, catch. Count how many you can link.','Aim for 5 in a row, then 10. Then finish each run with one touch on your laces before you catch.'],
  coach:'Look at the height. A good thigh touch goes up no higher than the head and comes straight back down. If the player has to chase it, the thigh was not flat.',
  map:square([{x:214,y:64,t:'Cone square',big:true},{x:166,y:126,t:'You',big:true},{x:30,y:84,t:'Flat thigh,'},{x:30,y:100,t:'soft bounce'},{x:30,y:150,t:'Right, left:'},{x:30,y:166,t:'5, then 10'}],
   'Drill set-up: a small square of four cones with the player in the middle and the ball in front. An arrow shows the ball bouncing straight up from the thigh.')},
 history:[],sources:[],
 links:[
  {path:P('alternating-keep-ups'),name:'Alternating-feet keep-ups',line:'The rung before: one touch on each foot.'},
  {path:P('foot-thigh-ladder'),name:'Foot-thigh ladder',line:'The next rung: thigh, then foot, on both legs.'},
  {path:'/learn/soccer-drills/thigh-and-chest-control',name:'Thigh and chest control drill',line:'Use the same touch to bring a high ball down.'},
  FIRST_TOUCH,CHALLENGE,GAME],
 play:{line:'On Futbol Island your player traps a dropping ball on the thigh in sky keep-ups, and the Juggle with me emote has a knee count you play with a friend.',
  where:'While you juggle, hold Juggle ball to kick the ball high. Let go and stand on the landing mark: if it drops at about waist height, your player takes it on the thigh. Then try Juggle with me beside another player.'},
 poster:{src:'/moves/thigh-keep-ups/poster.webp',width:1280,height:800,alt:'A bean player bounces the ball on a flat thigh, with a line showing how high the ball goes'},
};

const atw:MovePage={
 slug:'around-the-world',move:null,solo:'aroundWorld',path:P('around-the-world'),name:'Around the world',
 title:'Around the World Soccer Trick: How to Do It, Step by Step in 3D',
 h1:'How to do around the world',
 desc:'Around the world for kids: kick the ball up, circle your foot around it and touch it again before it lands. Six steps in slow-motion 3D, mistakes and a drill.',
 answer:'To do around the world, tap the ball up to about waist height, then swing the same foot in one quick circle around the ball while it is in the air, and bring it back underneath to touch the ball again before it lands. It is a hard trick. Learn steady keep-ups first, and expect it to take many days of practice.',
 facts:{who:'Freestyle footballers',foot:'Laces, the same foot circles',best:'Your keep-ups are steady'},
 when:{intro:'Around the world is a freestyle trick. Be honest about what it is for: it will not beat a defender, and you will not use it in a match. What it trains is quick feet, balance on one leg and exact control of how high you kick the ball.',
  items:['When you can do 20 keep-ups with your laces without thinking. Before that, the trick is only frustrating.','As a challenge at the end of your juggling practice, when your touch is already warm.','To train quick feet: the circle has to finish in less than half a second.','To train balance: your standing leg holds you still while the other leg moves fast.','Do not practise it on concrete or when your legs are tired. You stand on one leg and can slip. Use grass or another soft surface.']},
 mistakes:['Kicking the set-up touch forward. If the ball moves away from you, your foot cannot get round it. Send it straight up.','Kicking it too high to buy time. A high ball drops fast and is hard to touch softly. Waist height is enough when the circle is quick.','A big, slow circle. Keep the circle small and close to the ball, led by your knee.','Looking at your foot. Watch the ball the whole time: your foot knows where it is.','Trying it before your keep-ups are ready. Steady touches first, then the trick.'],
 drill:{name:'Circle without the ball',setup:'Grass or a soft surface, one ball each, inside a square of four cones. Start with no ball at all.',
  steps:['Stand on one leg and draw five quick circles in the air with your other foot, knee high. Swap legs.','Hold the ball in your hands, drop it, circle your foot around it as it falls and let it bounce. No touch yet.','Now drop it, one touch up, circle, and catch the ball in your hands.','Last, one touch, circle, and touch it again. Count clean ones: 1 in 10 tries is a good first day, then 3, then 5.'],
  coach:'Praise the set-up touch, not the circle. When the ball goes straight up to waist height, the circle nearly always works.',
  map:square([{x:214,y:64,t:'Cone square',big:true},{x:214,y:80,t:'on grass'},{x:166,y:126,t:'You',big:true},{x:30,y:84,t:'Straight up,'},{x:30,y:100,t:'waist height'},{x:30,y:150,t:'Circle, touch:'},{x:30,y:166,t:'1 in 10, then 3'}],
   'Drill set-up: a small square of four cones on grass with the player in the middle and the ball in front. An arrow shows the ball going straight up before the foot circles it.')},
 history:['Around the world is one of the basic lower-body tricks of freestyle football, the sport of doing tricks with a ball, and freestylers often shorten its name to ATW.','Freestyle teachers tell beginners to learn steady kick-ups and stalls before they try it.'],
 sources:[{name:'Wikipedia: Freestyle football',url:'https://en.wikipedia.org/wiki/Freestyle_football'},{name:'SkillAddicts: easy freestyle football tricks',url:'https://skilladdicts.com/freestyle-football-tricks-easy/'}],
 links:[
  {path:P('laces-keep-ups'),name:'Laces keep-ups',line:'Get to 20 of these first.'},
  {path:P('toe-bounce'),name:'Toe bounce',line:'The rung before: quick, low touches.'},
  {path:P('toe-flick-up'),name:'Pull-back toe flick',line:'Start the trick without your hands.'},
  WEAK,CHALLENGE,GAME],
 play:{line:'On Futbol Island the freestyler Teo does around the world on the court, and your own player circles the ball once near the end of a juggling run when you use the Juggle ball button.',
  where:'Walk to the freestyle court and watch Teo from a few steps away: the line under his name shows the trick he is doing. Then walk with your ball, press Juggle ball and keep going until your player circles the ball.'},
 poster:{src:'/moves/around-the-world/poster.webp',width:1280,height:800,alt:'A bean player swings a foot around the ball in the air in an around the world, with a line showing how high the ball goes'},
};
const alt:MovePage={
 slug:'alternating-keep-ups',move:null,solo:'alternatingKeepUps',path:P('alternating-keep-ups'),name:'Alternating-feet keep-ups',
 title:'Alternating Feet Keep-Ups: Juggle With Both Feet, for Kids',
 h1:'How to do keep-ups with both feet',
 desc:'Alternating-feet keep-ups for kids: one touch on each foot, first foot then the other. Six steps in 3D with a touch counter, mistakes and a weak-foot drill.',
 answer:'To juggle with both feet, tap the ball up on the laces of one foot so it rises no higher than your waist and drifts a little toward your other foot. Then touch it up with the other foot, and keep swapping: one touch each. Put each foot back down after its touch, so you always have a leg to stand on.',
 facts:{who:'',foot:'Laces, one touch each foot',best:'Your weaker foot needs work'},
 when:{intro:'Alternating keep-ups are practice for your weaker foot. Every second touch is on the foot you trust less, so it gets as many touches as your best one. That is the honest value: a calmer weak foot when a pass arrives on that side in a match. It is not a way past a defender.',
  items:['When you can do about 10 laces keep-ups on your best foot. Then the swap is the next rung of the ladder.','To even out your feet. Most kids find one foot easy and the other clumsy. Here the clumsy one cannot hide.','To train balance on both legs: you stand on your left leg, then your right, many times in a row.','As a warm-up before training or a game: 20 touches, one each foot, wakes up both ankles.','In a match you will not juggle, but the same soft ankle on your weaker foot helps you control a bouncing ball on either side.']},
 mistakes:['Kicking across too hard. The ball should drift only a little toward the other foot. A big sideways kick sends it away from both feet.','Weak foot swinging harder. A foot you trust less often stabs at the ball. Make its touch smaller, not bigger.','Staying on one leg. Put each foot down after its touch, or you will have nothing to stand on for the next one.','Floppy ankle on the second foot. Lock the ankle on both feet, toes pointed a little, so both touches feel the same.','Going back to one foot when it gets hard. If you lose the rhythm, catch the ball and start again with the swap.'],
 drill:{name:'Swap and catch',setup:'One ball each and a square of four cones, about two big steps wide, on flat grass. Stand in the middle with the ball in your hands.',
  steps:['Drop the ball onto your best foot, one touch up, then catch it. Now drop it onto your weaker foot, one touch, catch. Five of each.','Drop, touch with your best foot, touch with the other foot, catch. That is one swap. Do five swaps.','Now three touches, then four, always swapping feet. If the ball leaves the square, make the touches smaller.','Count your best run of swaps without a catch. Aim for 4 in a row, then 10, then 20, and write the number down each week.'],
  coach:'Watch the weaker foot, not the ball. If that foot swings back before it touches, it is kicking. Ask for a still foot that waits for the ball.',
  map:square([{x:214,y:64,t:'Cone square',big:true},{x:214,y:80,t:'2 steps wide'},{x:166,y:126,t:'You',big:true},{x:30,y:84,t:'One touch'},{x:30,y:100,t:'each foot'},{x:30,y:150,t:'4, then 10,'},{x:30,y:166,t:'then 20'}],
   'Drill set-up: a small square of four cones with the player in the middle and the ball in front. An arrow shows the ball going up a short way between the feet.')},
 history:[],sources:[],
 links:[
  {path:P('laces-keep-ups'),name:'Laces keep-ups',line:'The rung before: one foot only.'},
  {path:P('thigh-keep-ups'),name:'Thigh keep-ups',line:'The next rung on the juggling ladder.'},
  WEAK,FIRST_TOUCH,CHALLENGE,GAME],
 play:{line:'On Futbol Island your player swaps feet too: the Juggle ball button starts with one touch on each foot. On the freestyle court, Zuri plays keep-ups that swap feet every touch.',
  where:'Walk with your ball and press Juggle ball: watch your player touch with one foot, then the other. Then walk to the freestyle court and watch Zuri. The line under her name says KEEP-UPS while she swaps feet.'},
 poster:{src:'/moves/alternating-keep-ups/poster.webp',width:1280,height:800,alt:'A bean player taps the ball up with one foot and then the other, with a line showing how high the ball goes'},
};
const ladder:MovePage={
 slug:'foot-thigh-ladder',move:null,solo:'footThighLadder',path:P('foot-thigh-ladder'),name:'Foot-thigh ladder',
 title:'Foot-Thigh Juggling Ladder: Pick the Right Surface, for Kids',
 h1:'How to juggle foot to thigh',
 desc:'The foot-thigh juggling ladder for kids: thigh for a high ball, laces for a low one, then switch legs. Seven steps in 3D, a touch counter and a counting drill.',
 answer:'To juggle foot to thigh, meet a ball that drops at waist height on the flat top of your thigh, and a ball that drops below your knee on your laces. Give the laces touch a little more lift so the ball rises high enough for a thigh touch, then switch legs: thigh, foot, other thigh, other foot. The height of the ball tells you which surface to use.',
 facts:{who:'',foot:'Thigh and laces, both legs',best:'Your laces and thigh keep-ups are steady'},
 when:{intro:'The ladder trains one real match decision: which part of your body should meet this ball? A pass that drops at waist height is a thigh ball; one that drops near your feet is a foot ball. Here you make that choice many times a minute. It is control practice, not a trick to beat a defender.',
  items:['When you can do about 10 laces keep-ups and 5 thigh keep-ups. The ladder joins them.','To practise for passes that arrive at different heights, like goal kicks, throw-ins and long balls that bounce.','To train both legs. The ladder goes thigh, foot on one leg, then thigh, foot on the other.','To learn to change the strength of a touch: the thigh only needs a small lift, the foot a slightly bigger one.','Coaches keep heading out of practice until about age 11, so this ladder stops at the thigh. Older players can add the head later.']},
 mistakes:['Using the foot for every ball. If the ball is at waist height, your foot has to reach too high. Lift the thigh instead.','Using the knee for a low ball. A ball below your knee belongs to the foot. Do not bend down to reach it with the thigh.','The same touch on both surfaces. The thigh needs a small lift; the laces need a bit more to send the ball back up to thigh height.','Forgetting to switch legs. Thigh and foot on one side, then the other. Count each side so the weaker one gets its turn.','Thigh pointing down. Lift the knee until the thigh is flat, or the ball rolls off toward your knee.'],
 drill:{name:'Call the surface',setup:'Two players and one ball inside a square of four cones, about three big steps wide. One player throws, the other juggles.',
  steps:['The thrower tosses the ball gently, sometimes to waist height, sometimes to knee height. The juggler calls "thigh" or "foot" before touching it.','One touch on the surface you called, then catch. Ten throws each, then swap jobs.','Now no thrower: start with a flick or a drop, then thigh, foot, catch. Then thigh, foot, other thigh, other foot, catch.','Count your best ladder without a catch. Aim for 4 touches, then 8, then 12, and write the number down.'],
  coach:'Listen for the call before the touch. A player who calls early has read the height of the ball, which is the real skill here.',
  map:square([{x:214,y:64,t:'Cone square',big:true},{x:214,y:80,t:'3 steps wide'},{x:166,y:126,t:'You',big:true},{x:30,y:84,t:'Waist: thigh'},{x:30,y:100,t:'Low: foot'},{x:30,y:150,t:'4, then 8,'},{x:30,y:166,t:'then 12'}],
   'Drill set-up: a square of four cones with the player in the middle and the ball in front. An arrow shows the ball going up from the foot to thigh height.')},
 history:[],sources:[],
 links:[
  {path:P('thigh-keep-ups'),name:'Thigh keep-ups',line:'The rung before: the thigh on its own.'},
  {path:P('toe-stall'),name:'Toe stall',line:'The next rung: stop the ball on your foot.'},
  {path:'/learn/soccer-drills/thigh-and-chest-control',name:'Thigh and chest control drill',line:'Bring a high ball down with the same touch.'},
  FIRST_TOUCH,CHALLENGE,GAME],
 play:{line:'On Futbol Island the Juggle ball button climbs the same ladder: two touches on the feet, then two on the thighs. On the freestyle court, Kei plays a thigh-and-foot trick.',
  where:'Walk with your ball and press Juggle ball, and watch your player go from the feet to the thighs. Then walk to the freestyle court and watch Kei. The line under his name says THIGH–FOOT COMBO while he plays it.'},
 poster:{src:'/moves/foot-thigh-ladder/poster.webp',width:1280,height:800,alt:'A bean player bounces the ball off a flat thigh and then the laces, with a line showing how high the ball goes'},
};
const stall:MovePage={
 slug:'toe-stall',move:null,solo:'toeStall',path:P('toe-stall'),name:'Toe stall',
 title:'Toe Stall: How to Stop the Ball on Your Foot, for Kids in 3D',
 h1:'How to do a toe stall',
 desc:'The toe stall for kids: lift your foot under a dropping ball and let it stop dead on top of your foot. Six steps in 3D, mistakes and a drill you can count.',
 answer:'To do a toe stall, take a couple of small keep-ups, then lift your foot a little under the falling ball with your toes slightly up. Keep the foot still and let it give a tiny bit as the ball lands, so the ball stops on top of your foot instead of bouncing off. Hold it for a count of three, then pop it up and play on.',
 facts:{who:'',foot:'Top of the foot, near the toes',best:'You want to kill a dropping ball'},
 when:{intro:'A stall is the softest touch there is: the ball arrives and stops. That is exactly what a good first touch does with a high ball in a match, when you want it dead at your feet instead of bouncing away. The stall itself is practice; the soft foot is what you take into a game.',
  items:['When you can do about 10 keep-ups. Two easy touches before each stall make the drop gentle.','To practise killing a dropping ball, like a long pass or a goal kick that comes down near you.','To train balance: you stand still on one leg with the ball on the other foot.','To train your weaker foot: a stall on the foot you trust less is a great test of a soft touch.','Start with the ball low, just off the ground, as the player in the 3D view does. Hold it higher as you get better.']},
 mistakes:['A stiff foot that does not give. The ball bounces off. Let the foot drop a tiny bit as the ball lands, then hold it still.','Foot too flat or toes pointed down. The ball rolls off the front. Toes up a little make a small dip for the ball to sit in.','Reaching for a ball that is too high. Make the touch before the stall small, so the ball drops gently onto the foot.','Looking at your foot. Watch the ball until it lands, then keep your eyes on it while you hold it.','Locking the standing knee. A straight standing leg wobbles. Bend it a little and hold your arms out.'],
 drill:{name:'Drop and stall',setup:'One ball each, on grass or a flat floor, inside a small square of four cones. Start with the ball in your hands.',
  steps:['Drop the ball from your hands straight onto your raised foot and try to stop it there. Count how many of 10 drops stay on the foot.','When 3 of 10 stay, take one touch first, then the stall. Then two touches, then the stall.','Hold each stall for a count of three before you pop the ball up again. Then stall on the other foot.','Count stalls in a row, each held for three. Aim for 1, then 3, then 5, and keep your best number.'],
  coach:'Watch the moment the ball lands. If the foot moves down with it for a split second, the ball stops. If the foot stays rigid, it bounces.',
  map:square([{x:214,y:64,t:'Cone square',big:true},{x:166,y:126,t:'You',big:true},{x:30,y:84,t:'Small touch,'},{x:30,y:100,t:'then stop it'},{x:30,y:150,t:'Hold for 3:'},{x:30,y:166,t:'1, then 3, then 5'}],
   'Drill set-up: a small square of four cones with the player in the middle and the ball in front. An arrow shows the ball going up a short way before it stops on the foot.')},
 history:[],sources:[],
 links:[
  {path:P('foot-thigh-ladder'),name:'Foot-thigh ladder',line:'The rung before: thigh, then foot.'},
  {path:P('toe-bounce'),name:'Toe bounce',line:'The next rung: tiny, quick touches.'},
  {path:'/learn/soccer-drills/thigh-and-chest-control',name:'Thigh and chest control drill',line:'Kill a high ball with other parts of your body.'},
  FIRST_TOUCH,CHALLENGE,GAME],
 play:{line:'On Futbol Island a low ball that drops back to you in sky keep-ups is trapped dead on your foot. Teo on the freestyle court and Ollie on the East Pier both play toe stalls.',
  where:'While you juggle, hold Juggle ball to kick the ball high, then let go: if it reaches you low, your player stops it with the foot. Watch Teo or Ollie too: the line under the name says TOE STALL while they hold the ball.'},
 poster:{src:'/moves/toe-stall/poster.webp',width:1280,height:800,alt:'A bean player holds the ball still on top of the foot, with a line showing the ball dropping onto it'},
};
const bounce:MovePage={
 slug:'toe-bounce',move:null,solo:'toeBounce',path:P('toe-bounce'),name:'Toe bounce',
 title:'Toe Bounce Juggling: Quick, Low Touches Foot to Foot, for Kids',
 h1:'How to do a toe bounce',
 desc:'The toe bounce for kids: tiny, quick keep-ups from foot to foot, below knee height. Six steps in 3D with a touch counter, mistakes and a rhythm drill.',
 answer:'To do a toe bounce, stand light on the balls of your feet and tap the ball up with the front of one foot, no higher than your knee. Before it drops far, tap it with the other foot. Keep swapping feet with tiny, quick touches. The lower the ball stays, the faster your feet have to move.',
 facts:{who:'',foot:'Front of the foot, both feet',best:'You want quicker, lighter feet'},
 when:{intro:'The toe bounce is a freestyle trick that trains quick, light feet and a soft ankle. Be honest about it: you will not toe bounce in a match, and it does not beat anyone. What carries over is speed of feet and the habit of touching the ball gently many times in a row.',
  items:['When alternating keep-ups are steady, about 10 in a row. The toe bounce is the same swap, much lower and faster.','As a fast warm-up: 20 quick touches wake up both feet before a game.','To train rhythm: every touch should sound the same, like a quick clock.','To make your weaker foot quicker: it gets every second touch, with no time to think.','Practise on grass or a flat floor in trainers, never in socks on a slippery floor.']},
 mistakes:['Touching too high. Then it is just ordinary keep-ups. Keep the ball below your knee.','Flat feet. If your heels are down, your feet are slow. Stay on the balls of your feet with your knees bent.','Stabbing with the toe end. Use the top of the foot near the toes with a soft ankle, or the ball shoots forward.','Leaning back. Keep your head and chest over the ball so it stays under you.','Rushing before the rhythm is there. Start slow and a little higher, then make it lower and faster.'],
 drill:{name:'Low and fast',setup:'One ball each on flat grass, inside a small square of four cones. A slightly soft ball bounces less and is easier.',
  steps:['Do alternating keep-ups at knee height: 6 touches, one each foot. Then catch.','Make them lower, about shin height: 6 touches, then catch.','Now lower still, as quick as you can: count the touches before the ball hits the ground.','Count your best run. Aim for 6, then 12, then 20, and write the number down each week.'],
  coach:'Listen to the rhythm. Quick, even taps mean light feet. A gap and a loud slap mean the player waited flat-footed and kicked.',
  map:square([{x:214,y:64,t:'Cone square',big:true},{x:166,y:126,t:'You',big:true},{x:30,y:84,t:'Below the knee,'},{x:30,y:100,t:'foot to foot'},{x:30,y:150,t:'6, then 12,'},{x:30,y:166,t:'then 20'}],
   'Drill set-up: a small square of four cones with the player in the middle and the ball in front. A short arrow shows the ball going up only a little from the foot.')},
 history:[],sources:[],
 links:[
  {path:P('toe-stall'),name:'Toe stall',line:'The rung before: stop the ball on your foot.'},
  {path:P('around-the-world'),name:'Around the world',line:'The next rung: circle the ball in the air.'},
  {path:P('alternating-keep-ups'),name:'Alternating-feet keep-ups',line:'The same swap, higher and slower.'},
  WEAK,CHALLENGE,GAME],
 play:{line:'On Futbol Island the Keepy-Uppy Beat game in the arcade is about soft touches with both feet in rhythm, and Zuri on the freestyle court plays toe taps, the same quick feet with the ball on the ground.',
  where:'Find the arcade room and play Keepy-Uppy Beat: keep to the beat with both feet. Then walk to the freestyle court and watch Zuri. The line under her name says TOE TAPS when she plays them.'},
 poster:{src:'/moves/toe-bounce/poster.webp',width:1280,height:800,alt:'A bean player taps the ball below knee height from one foot to the other, with a line showing how high the ball goes'},
};
export const AIR_MOVE_PAGES:readonly MovePage[]=[laces,flick,thigh,atw,alt,ladder,stall,bounce];
