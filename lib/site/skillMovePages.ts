import {SKILL_MOVES,type SkillMove,type SkillStep} from '../graphics/librarySkillMoves';
import {MOVES_HUB_PATH,hubPublic,movePublic} from './skillMovesPublic';
import {SOLO_SKILLS,type SoloSkillId} from '../graphics/soloSkills';
import {AIR_MOVE_PAGES} from './skillMovePagesAir';
/**
 * The skill-moves library (Nov 26 2026: owner "teaching the moves with the bean character ... ties nicely to the game and drives
 * users to play"). Hub /learn/soccer-skill-moves, one page per move at /learn/soccer-skill-moves/<slug>, both from this file:
 *  - MOVE_CATALOG: every move the library plans, with its level, its group (its job on the pitch) and the hub's "use it when"
 *    line. A catalog move shows on the hub only once it has a page entry in MOVE_PAGES (no "coming soon" cards), so a new move
 *    appears on the hub, the Library count, the search box and prev / next links the moment its entry lands.
 *  - MOVE_PAGES: the page content (English; Spanish in lib/i18n/es/skillMoves.ts, keyed by slug). The numbered steps come from
 *    the move's own data (lib/graphics/skillMoves.ts `steps`), the same data the 3D viewer plays, so the words and the bean never
 *    disagree. The drill's set-up picture is drawn from `drill.map` by one generic SVG (components/site/moves/DrillMap.tsx).
 * Indexing: lib/site/skillMovesPublic.ts SKILL_MOVES_PUBLIC. How to add a move: _recovery-nov20/skill-moves/ADD-A-MOVE.md.
 */
export {MOVES_HUB_PATH};
export type MoveLevel='beginner'|'intermediate'|'advanced';
export type MoveGroupId='turns'|'feints'|'cuts'|'mastery'|'tricks'|'finishing'|'juggling'|'flickups';
export const MOVE_LEVELS:readonly {id:MoveLevel;en:string;es:string;line:readonly [string,string]}[]=[
 {id:'beginner',en:'Beginner',es:'Principiante',line:['The first moves to learn. Simple footwork that works in every game.','Los primeros movimientos. Pasos sencillos que sirven en cualquier partido.']},
 {id:'intermediate',en:'Intermediate',es:'Intermedio',line:['Once the beginner moves are easy at speed. More touches, better timing.','Cuando los de principiante salen rápido. Más toques y mejor momento.']},
 {id:'advanced',en:'Advanced',es:'Avanzado',line:['Quick feet and lots of practice. Learn them slowly first.','Pies rápidos y mucha práctica. Apréndelos primero despacio.']}];
/** `ladder`: the group is a learning ladder (its catalog order is the order to learn in); the hub shows a numbered "start here" list with this line. */
export const MOVE_GROUPS:readonly {id:MoveGroupId;en:string;es:string;line:readonly [string,string];ladder?:readonly [string,string]}[]=[
 {id:'turns',en:'Turns',es:'Giros',line:['Change direction and leave the defender facing the wrong way.','Cambia de dirección y deja al defensa mirando hacia el otro lado.']},
 {id:'feints',en:'Feints',es:'Fintas',line:['Fool the defender with your body or a fake touch, then go the other way.','Engaña al defensa con el cuerpo o un toque falso y sal por el otro lado.']},
 {id:'cuts',en:'Cuts',es:'Recortes',line:['One sharp touch across the defender to find space.','Un toque seco por delante del defensa para encontrar espacio.']},
 {id:'mastery',en:'Ball mastery',es:'Dominio del balón',line:['Keep the ball close and move it from foot to foot under pressure.','Lleva el balón pegado y pásalo de un pie al otro con presión.']},
 {id:'tricks',en:'Tricks',es:'Trucos',line:['Moves for the right moment, when the defender gives you the chance.','Movimientos para el momento justo, cuando el defensa te da la ocasión.']},
 {id:'finishing',en:'Finishing',es:'Definición',line:['Ways to strike the ball at goal.','Maneras de pegarle al balón hacia la portería.']},
 // Air-ball foundation (Nov 26 2026): solo ball skills, played in the viewer from the freestyle-trick format (lib/graphics/soloSkills.ts).
 {id:'juggling',en:'Juggling',es:'Dominadas',line:['Soft touches that keep the ball up: the base of every first touch.','Toques suaves para que el balón no caiga: la base de todo primer toque.'],
  ladder:['Learn them in this order. Each one uses the touch you learned in the one before.','Apréndelas en este orden. Cada una usa el toque que aprendiste en la anterior.']},
 {id:'flickups',en:'Flick-ups',es:'Levantadas',line:['Get the ball off the ground without your hands.','Levanta el balón del suelo sin usar las manos.'],
  ladder:['Start with the first one. It is how every keep-up begins.','Empieza por la primera. Así empiezan todas las dominadas.']}];
/** Badges (data-driven, on the move page and the hub card): `soft` = practise on grass or a soft surface first; `age11` = heading
 *  content, for players aged 11 and over (US Soccer and The FA limit heading for younger players: _recovery-nov20/skill-moves/more-moves/CATALOG.md). */
export type MoveBadge='soft'|'age11';
export const MOVE_BADGES:Readonly<Record<MoveBadge,{en:string;es:string;short:readonly [string,string]}>>={
 soft:{en:'Practise on grass or a soft surface first',es:'Practica primero en pasto o en una superficie blanda',short:['Grass first','Primero en pasto']},
 age11:{en:'Age 11+: this skill uses your head',es:'Desde los 11 años: se juega con la cabeza',short:['Age 11+','Desde 11 años']}};
/** Queue status (for the authoring guide): built = has a page; next / later = keyframes exist; rig = needs new keyframes first. */
/** `solo`: a solo ball skill the viewer plays (soloSkills.ts). `trick`: the freestyle trick (freestyleTricks.ts id) whose motion already
 *  exists for a move that has no page yet. A move with neither a `move`, a `solo` nor a `trick` needs rig work first. */
export type CatalogMove={slug:string;move:SkillMove|null;solo?:SoloSkillId;trick?:string;badges?:readonly MoveBadge[];name:string;es:string;level:MoveLevel;group:MoveGroupId;use:readonly [string,string];status:'built'|'next'|'later'|'rig';note?:string};
export const MOVE_CATALOG:readonly CatalogMove[]=[
 {slug:'cruyff-turn',move:'cruyffTurn',name:'Cruyff turn',es:'Giro de Cruyff',level:'beginner',group:'turns',status:'built',
  use:['a defender is about to block your pass or cross.','un defensa está a punto de taparte el pase o el centro.']},
 {slug:'step-over',move:'stepover',name:'Step-over',es:'Bicicleta',level:'beginner',group:'feints',status:'built',
  use:['a defender stands square in front of you, waiting.','un defensa te espera de frente, quieto.']},
 {slug:'drag-back',move:'dragBack',name:'Drag-back',es:'Pisada hacia atrás',level:'beginner',group:'turns',status:'built',
  use:['a defender blocks the way and you need to go back.','un defensa te cierra el camino y tienes que volver.']},
 {slug:'inside-cut',move:'insideCut',name:'Inside cut',es:'Recorte hacia dentro',level:'beginner',group:'cuts',status:'built',
  use:['a defender runs beside you and the middle is open.','un defensa corre a tu lado y el centro está libre.']},
 {slug:'body-feint',move:'bodyFeint',name:'Body feint',es:'Finta de cuerpo',level:'beginner',group:'feints',status:'built',
  use:['a defender waits for you to pick a side.','un defensa espera a ver por qué lado sales.']},
 {slug:'scissors',move:'scissors',name:'Scissors',es:'Tijera',level:'intermediate',group:'feints',status:'built',
  use:['you run at a defender who is backing off.','corres hacia un defensa que va retrocediendo.']},
 {slug:'fake-shot',move:'fakeShot',name:'Fake shot',es:'Amague de tiro',level:'intermediate',group:'feints',status:'built',
  use:['you are near goal and a defender dives in to block.','estás cerca del arco y un defensa se tira a tapar.']},
 {slug:'nutmeg',move:'nutmeg',name:'Nutmeg',es:'Caño',level:'intermediate',group:'tricks',status:'built',
  use:['a defender opens their legs as they reach for the ball.','un defensa abre las piernas al ir por el balón.']},
 {slug:'croqueta',move:'croqueta',name:'Croqueta',es:'Croqueta',level:'intermediate',group:'mastery',status:'built',
  use:['two defenders close the gap in front of you.','dos defensas cierran el hueco delante de ti.']},
 {slug:'roulette',move:'roulette',name:'Roulette',es:'Ruleta',level:'advanced',group:'turns',status:'built',
  use:['a defender presses you close from the front.','un defensa te presiona de cerca por delante.']},
 {slug:'elastico',move:'elastico',name:'Elastico',es:'Elástica',level:'advanced',group:'tricks',status:'built',
  use:['a defender leans one way and you want the other.','un defensa se inclina hacia un lado y tú quieres el otro.']},
 {slug:'outside-cut',move:'outsideCut',name:'Outside cut',es:'Recorte hacia fuera',level:'intermediate',group:'cuts',status:'built',
  use:['a defender shows you inside and the wing is open.','un defensa te deja el centro y la banda está libre.']},
 {slug:'stop-and-go',move:null,name:'Stop and go',es:'Pausa y arranque',level:'beginner',group:'mastery',status:'rig',note:'needs keyframes (rig work)',
  use:['a defender runs with you and slows when you slow.','un defensa corre contigo y frena cuando frenas.']},
 {slug:'v-pull',move:null,name:'V pull',es:'Giro en V',level:'beginner',group:'turns',status:'rig',note:'needs keyframes (rig work)',
  use:['a defender closes you down from the front.','un defensa sale a cerrarte de frente.']},
 {slug:'l-turn',move:null,name:'L turn',es:'Giro en L',level:'intermediate',group:'turns',status:'rig',note:'needs keyframes (rig work)',
  use:['you need to go sideways past a defender.','tienes que salir de lado ante un defensa.']},
 {slug:'rainbow-flick',move:'rainbowFlick',name:'Rainbow flick',es:'Lambretta',level:'advanced',group:'tricks',status:'later',note:'practise on grass first',
  use:['a defender slides in low and you lift it over.','un defensa se tira al suelo y tú la levantas por encima.']},
 {slug:'chip-shot',move:'chipShot',name:'Chip shot',es:'Vaselina',level:'intermediate',group:'finishing',status:'later',
  use:['the goalkeeper comes off the line early.','el portero sale pronto de la línea.']},
 {slug:'toe-poke',move:'toePoke',name:'Toe poke',es:'Puntazo',level:'beginner',group:'finishing',status:'later',
  use:['you have no time to set up a shot.','no tienes tiempo para preparar el tiro.']},
 // ---- Juggling ladder (CATALOG.md §3 order). Unbuilt entries stay hidden, as above.
 {slug:'bounce-juggling',move:null,trick:'keepUps',name:'Bounce juggling',es:'Dominadas con bote',level:'beginner',group:'juggling',status:'later',note:'drop, bounce, one touch, catch: lives first as the drill inside laces-keep-ups',
  use:['you are just starting to juggle.','estás empezando con las dominadas.']},
 {slug:'laces-keep-ups',move:null,solo:'lacesKeepUps',name:'Laces keep-ups',es:'Dominadas con el empeine',level:'beginner',group:'juggling',status:'built',
  use:['you want a softer, surer first touch.','quieres un primer toque más suave y seguro.']},
 {slug:'alternating-keep-ups',move:null,solo:'alternatingKeepUps',name:'Alternating-feet keep-ups',es:'Dominadas alternando pies',level:'beginner',group:'juggling',status:'built',
  use:['you want your weak foot to catch up.','quieres que tu pierna menos hábil mejore.']},
 {slug:'thigh-keep-ups',move:null,solo:'thighKeepUps',name:'Thigh keep-ups',es:'Dominadas con el muslo',level:'beginner',group:'juggling',status:'built',
  use:['a ball drops to you at waist height.','te cae un balón a la altura de la cintura.']},
 {slug:'foot-thigh-ladder',move:null,solo:'footThighLadder',name:'Foot-thigh ladder',es:'Escalera pie-muslo',level:'intermediate',group:'juggling',status:'built',
  use:['you want to pick the right surface for the height.','quieres elegir la superficie según la altura.']},
 {slug:'toe-stall',move:null,solo:'toeStall',name:'Toe stall',es:'Parada en el pie',level:'intermediate',group:'juggling',status:'built',
  use:['you want to kill a dropping ball dead.','quieres dejar muerto un balón que cae.']},
 {slug:'toe-bounce',move:null,solo:'toeBounce',name:'Toe bounce',es:'Toques de punta',level:'intermediate',group:'juggling',status:'built',
  use:['you want quicker, lighter feet.','quieres pies más rápidos y ligeros.']},
 {slug:'around-the-world',move:null,solo:'aroundWorld',badges:['soft'],name:'Around the world',es:'Vuelta al mundo',level:'advanced',group:'juggling',status:'built',
  use:['your keep-ups are steady and you want a challenge.','tus dominadas ya salen y quieres un reto.']},
 {slug:'crossover',move:null,solo:'crossover',badges:['soft'],name:'Crossover',es:'Cruce',level:'advanced',group:'juggling',status:'built',note:'rig: the knee points forward (L4), small circle (L6); the circle reads from Front',
  use:['around the world is easy with both feet.','la vuelta al mundo ya te sale con los dos pies.']},
 {slug:'neck-stall',move:null,trick:'neckStall',badges:['soft'],name:'Neck stall',es:'Balón en la nuca',level:'advanced',group:'juggling',status:'later',note:'soft ball first',
  use:['you want to test your balance and soft control.','quieres probar tu equilibrio y tu control.']},
 {slug:'hop-the-world',move:null,badges:['soft'],name:'Hop the world',es:'Vuelta al mundo con salto',level:'advanced',group:'juggling',status:'rig',note:'needs a jump inside a trick beat (rig work)',
  use:['around the world is easy and you want the next one.','la vuelta al mundo ya es fácil y quieres más.']},
 {slug:'head-keep-ups',move:null,trick:'headJuggles',badges:['age11'],name:'Head keep-ups',es:'Dominadas de cabeza',level:'intermediate',group:'juggling',status:'later',note:'age 11+ only (heading rules); do not build before the age gate is agreed',
  use:['you are 11 or older and want cleaner headers.','tienes 11 años o más y quieres cabecear mejor.']},
 // ---- Flick-ups ladder
 {slug:'toe-flick-up',move:null,solo:'toeFlick',name:'Pull-back toe flick',es:'Levantar con la punta',level:'beginner',group:'flickups',status:'built',
  use:['you want to start juggling without your hands.','quieres empezar las dominadas sin usar las manos.']},
 {slug:'instep-lift',move:null,name:'Instep lift',es:'Levantada con el empeine',level:'intermediate',group:'flickups',status:'rig',note:'needs a short clip: one laces contact under a still ball',
  use:['the ball is still and you want to lift and volley.','el balón está quieto y quieres levantarlo y volear.']},
 {slug:'roll-on-flick',move:null,name:'Roll-on flick',es:'Pisada y levantada',level:'intermediate',group:'flickups',status:'rig',note:'compose the rig sole roll with a toe lift',
  use:['the toe flick is easy and you want a smoother one.','la punta ya te sale y quieres una más fina.']},
 {slug:'side-foot-scoop',move:null,name:'Side-foot scoop',es:'Cuchara con el interior',level:'intermediate',group:'flickups',status:'rig',note:'needs keyframes (foot yaw + roll)',
  use:['you want the feel of a chipped pass.','quieres sentir el toque de un pase picado.']},
 {slug:'heel-flick-up',move:null,solo:'heelFlick',badges:['soft'],name:'Heel flick-up',es:'Levantada de talón',level:'intermediate',group:'flickups',status:'built',note:'soft ball: it can come down on the back of the head',
  use:['the ball is behind you and you want it in front.','el balón está detrás de ti y lo quieres delante.']},
 {slug:'outside-flick-up',move:null,name:'Outside flick-up',es:'Levantada con el exterior',level:'advanced',group:'flickups',status:'rig',note:'rig limit L3: the outside cannot point the toe down',
  use:['you want to link a flick into around the world.','quieres unir una levantada con la vuelta al mundo.']},
 {slug:'jump-up',move:null,badges:['soft'],name:'Jump-up',es:'Levantada con los dos pies',level:'intermediate',group:'flickups',status:'rig',note:'needs two-foot contact keyframes; go / no-go still from Front first',
  use:['you want a two-footed way to lift the ball.','quieres levantar el balón con los dos pies.']}];
export const catalogMove=(slug:string)=>MOVE_CATALOG.find(m=>m.slug===slug);

/** The drill's set-up picture as data (a 300 x 220 pitch seen from above): one generic SVG draws any move's drill. */
export type DrillMap={cones:readonly (readonly [number,number])[];defenders:readonly (readonly [number,number])[];player:readonly [number,number];ball:readonly [number,number];
 paths:readonly {d:string;kind:'dribble'|'fake'|'move';head?:string}[];labels:readonly {x:number;y:number;t:string;big?:boolean}[];alt:string};
export type MovePage={
 slug:string;/** the keyframed move, or null for a solo ball skill (then `solo` names it) */move:SkillMove|null;solo?:SoloSkillId;path:string;name:string;title:string;h1:string;desc:string;answer:string;
 facts:{who:string;foot:string;best:string};
 when:{intro:string;items:string[]};mistakes:string[];
 drill:{name:string;setup:string;steps:string[];coach:string;map:DrillMap};
 /** Every paragraph of history is backed by the sources below (tests: a page with history has sources). */
 history:string[];sources:{name:string;url:string}[];
 links:{path:string;name:string;line:string}[];
 play:{line:string;where:string};
 /** Stills captured from the viewer (public/moves/<slug>/, tools/stills.cjs): the poster, one per step and the hub card. */
 poster:{src:string;width:number;height:number;alt:string};
};
const cruyff:MovePage={
 slug:'cruyff-turn',move:'cruyffTurn',path:`${MOVES_HUB_PATH}/cruyff-turn`,name:'Cruyff turn',
 title:'How to Do the Cruyff Turn: Kids Soccer Skill',
 h1:'How to do the Cruyff turn',
 desc:'How to do a Cruyff turn: fake a pass, drag the ball behind your standing leg with the inside of your foot and turn away. Six slow steps and a drill.',
 answer:'To do a Cruyff turn, pretend you are going to pass or shoot, but instead of kicking the ball, drag it back behind your standing leg with the inside of your foot. Then spin on your standing foot and run away the other way, while the defender is still blocking the kick that never came.',
 facts:{who:'Johan Cruyff, 1974',foot:'Inside of the foot',best:'A defender blocks your pass'},
 when:{intro:'Use the Cruyff turn when a defender is in front of you, blocking the pass or cross you want to make, and you need to go back the way you came.',
  items:['You are on the wing, running at the goal line, and a defender jumps in front of your cross.','A defender is chasing you from the side and is about to block your kick. They will stretch to block it, so you turn away from them.','You are near the touchline with a defender closing you down, and you need to change direction to find space or pass back to a teammate.','Do not use it with a defender right behind you: you turn straight into them. Then shield the ball or pass it.']},
 mistakes:['The fake is too small. If you do not really swing your leg as if to kick, the defender does not move and the turn does nothing.','Kicking the ball too far. Drag it a short way behind your standing leg, about one step, so you can reach it after the turn.','Standing foot too far from the ball. Plant it beside the ball, so your other foot can reach round it.','Turning slowly. As soon as the ball is behind you, spin and take your first step fast.','Turning into the defender. Turn the same way the ball goes, away from the defender, so your body ends up between them and the ball.'],
 drill:{name:'Fake and turn gates',setup:'Two cone gates 10 yards apart. One cone in the middle is the defender. Each player has a ball.',
  steps:['Dribble from gate A toward the middle cone.','Two steps before the cone, swing your leg as if to pass to gate B.','Drag the ball behind your standing leg with the inside of your foot, turn, and dribble back through gate A fast.','Do five with your right foot and five with your left. Then add a partner as a real defender who tries to block the fake pass.'],
  coach:'Watch the first step after the turn. A good Cruyff turn ends with a quick burst, not a slow walk away.',
  map:{cones:[[118,188],[182,188],[118,32],[182,32]],defenders:[[150,108]],player:[150,190],ball:[150,176],
   paths:[{d:'M150 182 L150 132',kind:'dribble'},{d:'M150 132 L150 84',kind:'fake'},{d:'M141 130 C128 140 126 160 132 182',kind:'move',head:'M126 176 L132 188 L139 177'}],
   labels:[{x:200,y:193,t:'Gate A',big:true},{x:200,y:37,t:'Gate B',big:true},{x:166,y:113,t:'Defender',big:true},{x:30,y:80,t:'Fake pass'},{x:30,y:96,t:'toward B'},{x:30,y:150,t:'Drag, turn,'},{x:30,y:166,t:'go back fast'}],
   alt:'Drill set-up: gate A at the bottom, a cone defender in the middle, gate B at the top. The player dribbles up, fakes a pass toward gate B, turns at the cone and dribbles back through gate A.'}},
 history:['The move is named after Johan Cruyff, the Dutch captain. At the 1974 World Cup in West Germany, the Netherlands played Sweden on 19 June in Dortmund. In the first half, with Swedish right back Jan Olsson guarding him closely, Cruyff shaped to cross, dragged the ball behind his standing leg and turned away the other way.','The game ended 0 to 0, but the turn was shown around the world and has carried his name ever since. Cruyff did not invent the idea: players had turned this way before, and nobody can say who was first. He made it famous, and it is still one of the moves coaches teach first.'],
 sources:[{name:'Wikipedia: Cruyff turn',url:'https://en.wikipedia.org/wiki/Cruyff_turn'},{name:'Wikipedia: 1974 FIFA World Cup Group 3',url:'https://en.wikipedia.org/wiki/1974_FIFA_World_Cup_Group_3'}],
 links:[
  {path:'/books/cruyff',name:'Johan Cruyff’s story (pop-up book)',line:'From Ajax to the pitches he built for children.'},
  {path:'/learn/soccer-terms/dribble',name:'What is a dribble?',line:'Running with the ball under control.'},
  {path:'/learn/soccer-terms/cutback',name:'What is a cutback?',line:'It also means a turn that pulls the ball behind your standing leg.'},
  {path:'/learn/soccer-terms/step-over',name:'What is a step-over?',line:'Another dribbling move that fools a defender.'},
  {path:'/learn/soccer-drills/turn-and-go',name:'Turn and go drill',line:'Practise sharp turns and the burst away.'},
  {path:'/learn/soccer-drills/receive-and-turn',name:'Receive and turn drill',line:'Turn with the ball when it comes to you.'},
 ],
 play:{line:'On Futbol Island your player does the Cruyff turn in island matches to get away from a defender, and a hidden ball teaches it too.',
  where:'Find the red buoy in the whale shark’s sea off the north-west coast of Summit Isle, open your parachute above it and glide down to collect the Cruyff turn ball.'},
 poster:{src:'/moves/cruyff-turn/poster.webp',width:1280,height:800,alt:'A bean player drags the ball behind the standing leg in a Cruyff turn'},
};
const stepOver:MovePage={
 slug:'step-over',move:'stepover',path:`${MOVES_HUB_PATH}/step-over`,name:'Step-over',
 title:'How to Do a Step-Over: Soccer Skill for Kids',
 h1:'How to do a step-over',
 desc:'The step-over for kids: swing your foot round the ball, lean one way, then take it the other. Six steps you can slow down and turn, mistakes and a drill.',
 answer:'To do a step-over, dribble at the defender, then swing one foot over the top and round the front of the ball without touching it. Put that foot down wide and lean your body the same way, so the defender moves. Then push the ball the other way with the outside of your other foot and run.',
 facts:{who:'Ronaldo Nazário, 1990s',foot:'Outside of the other foot',best:'A defender waits square on'},
 when:{intro:'Use the step-over when a defender stands in front of you, square on, waiting to see which way you will go. The fake asks them to choose a side, and you take the other one.',
  items:['A defender is about two big steps in front of you, feet side by side, with space on both sides of them.','You are dribbling down the wing and the defender keeps backing off. A step-over toward the line makes them step across, and then you cut inside.','In a small game in a crowded space, when you want the defender to shift their weight before you pass or shoot.','Do not use it when the defender is already right on top of you, or running beside you at full speed: there is no time to step round the ball. Cut, shield or pass instead.']},
 mistakes:['Touching the ball. The stepping foot goes round the ball, not on it. If you kick it by accident, it rolls straight to the defender.','Only moving the foot. The fake works when your hips and shoulders lean with the foot. A foot on its own fools nobody.','Starting too far away. From far off, the defender has time to wait and watch. Do it about two big steps from them.','Too many step-overs. One or two good ones are enough. Five in a row gives the defender time to step in and take the ball.','Slow after the fake. The step-over only opens a small gap for a moment. Push the ball into it and sprint.'],
 drill:{name:'Pick a gate',setup:'One cone in the middle is the defender. Two small gates of cones sit behind it, one to the left and one to the right, about 5 yards past the cone. Each player has a ball.',
  steps:['Start 10 yards from the cone and dribble at it at jogging speed.','Two big steps before the cone, step over the ball toward the right gate and lean that way.','Push the ball the other way with the outside of your other foot and dribble through the left gate.','Do five each way, with both feet. Then a partner takes the cone’s place and tries to touch the ball: if they lean the wrong way, you score through the open gate.'],
  coach:'Watch the shoulders, not the feet. If the shoulders do not lean with the step-over, the defender will not believe it.',
  map:{cones:[[56,42],[96,42],[204,42],[244,42]],defenders:[[150,104]],player:[150,196],ball:[150,182],
   paths:[{d:'M150 178 L150 130',kind:'dribble'},{d:'M152 128 L190 106',kind:'fake'},{d:'M146 128 C126 118 96 88 78 58',kind:'move',head:'M70 68 L77 54 L89 64'}],
   labels:[{x:44,y:30,t:'Left gate',big:true},{x:194,y:30,t:'Right gate',big:true},{x:166,y:110,t:'Defender',big:true},{x:196,y:136,t:'Step over'},{x:196,y:152,t:'to the right'},{x:26,y:132,t:'Take it left,'},{x:26,y:148,t:'then sprint'}],
   alt:'Drill set-up: a cone defender in the middle, a small gate behind it on the left and another on the right. The player dribbles up, fakes toward the right gate with a step-over and takes the ball through the left gate.'}},
 history:['In Portuguese the step-over is called the pedalada, and in Spanish the bicicleta. The Brazilian striker Ronaldo Nazário made it famous around the world in the mid-1990s, and today it is used by attackers everywhere, Cristiano Ronaldo and Neymar among them.','Nobody can say for sure who did it first. Some sources name the Argentine winger Pedro Calomino in the 1910s; others name players of the 1920s and 1930s, such as Luis Indaco in Argentina and Law Adam in the Netherlands. It is an old move, and it still works.'],
 sources:[{name:'Wikipedia: Step over',url:'https://en.wikipedia.org/wiki/Step_over'},{name:'Wikipedia (Portuguese): Pedalada',url:'https://pt.wikipedia.org/wiki/Pedalada'},{name:'Wikipedia (Spanish): Bicicleta (fútbol)',url:'https://es.wikipedia.org/wiki/Bicicleta_(f%C3%BAtbol)'}],
 links:[
  {path:'/learn/soccer-terms/step-over',name:'What is a step-over?',line:'The word, its other names, and how defenders deal with it.'},
  {path:'/learn/soccer-terms/dummy',name:'What is a dummy?',line:'Another way to fool a defender without touching the ball.'},
  {path:'/learn/soccer-terms/dribble',name:'What is a dribble?',line:'Running with the ball under control.'},
  {path:'/learn/soccer-drills/one-v-one-two-goals',name:'1v1 to two goals drill',line:'Try your step-over against a real defender.'},
  {path:'/learn/soccer-drills/gates-dribbling',name:'Gates dribbling drill',line:'Close control and quick changes of direction.'},
  {path:'/books/ronaldo',name:'Ronaldo Nazário’s story (pop-up book)',line:'How he came back from two knee injuries.'},
 ],
 play:{line:'On Futbol Island your player does the step-over in live island matches, and the island’s own players use it to beat you, too.',
  where:'Join a live game on one of the island’s pitches, get the ball and run at a defender, then tap Trick (without holding Sprint): your player does a step-over. Tap again for La Croqueta.'},
 poster:{src:'/moves/step-over/poster.webp',width:1280,height:800,alt:'A bean player swings one foot over the ball in a step-over'},
};
const dragBack:MovePage={
 slug:'drag-back',move:'dragBack',path:`${MOVES_HUB_PATH}/drag-back`,name:'Drag-back',
 title:'How to Do a Drag-Back: Soccer Skill for Kids',
 h1:'How to do a drag-back',
 desc:'How to do a drag back (pull back turn) in soccer: sole on top, roll the ball back, spin on your standing foot and play it the other way, step by step.',
 answer:'To do a drag back, rest the sole of your foot on top of the ball and roll it back toward you, keeping your foot on it. The defender’s tackle lands where the ball used to be. Then spin on your standing foot, push the ball the other way with the outside of your other foot and run after it.',
 facts:{who:'Ferenc Puskás, 1953',foot:'Sole of the foot',best:'A defender lunges in'},
 when:{intro:'Use the drag-back when a defender rushes in to tackle you, or when the way ahead is blocked and you need to change direction without losing the ball.',
  items:['A defender stretches a leg in to win the ball. Pull it back and their foot meets thin air.','You are dribbling forward and the way ahead is closed. Drag it back, turn, and pass to a teammate behind you.','Near goal, a defender throws themselves in front of your shot. Drag the ball back, let them slide past, then shoot.','In futsal and small games on a hard court, the sole is the safest way to keep the ball when space is tight.','Do not use it when a defender is right behind you or at your side: pulling the ball back rolls it straight to them. Shield the ball instead.']},
 mistakes:['Stamping on the ball. Press too hard and the ball stops dead or squirts out. Rest the sole on top and roll it.','Doing it too early. If the defender is still far away, they just stop and wait. Do it when they commit to the tackle.','Pulling it too far. Roll it back about one step, so it stays close beside your standing foot and you can reach it again after the turn.','Leaning back. Keep your weight over your standing foot, knee bent, or you fall over as the ball rolls.','Not looking up after it. The space and your teammates are behind you now, so look before you go.'],
 drill:{name:'Beat the tackle line',setup:'Three cones in a row make a tackle line. A partner with no ball stands just behind it. You start at a cone gate 10 yards away, with a ball.',
  steps:['Dribble toward the tackle line with small touches.','When your partner steps forward and reaches for the ball, put your sole on top and roll it back.','Turn away and dribble back through your start gate, fast.','Start with your partner only pretending to tackle. When it feels easy, they really try to touch the ball. Do five with each foot.'],
  coach:'Look at the standing foot. If it is bent and right under the body, the player stays balanced and turns quickly.',
  map:{cones:[[110,94],[150,94],[190,94],[118,200],[182,200]],defenders:[[150,62]],player:[150,188],ball:[150,174],
   paths:[{d:'M150 170 L150 124',kind:'dribble'},{d:'M150 74 L150 104',kind:'fake'},{d:'M146 122 C132 128 126 152 134 180',kind:'move',head:'M127 172 L134 186 L142 173'}],
   labels:[{x:202,y:99,t:'Tackle line',big:true},{x:166,y:58,t:'Partner',big:true},{x:194,y:206,t:'Start',big:true},{x:24,y:66,t:'Partner'},{x:24,y:82,t:'reaches in'},{x:24,y:146,t:'Drag back,'},{x:24,y:162,t:'turn and go'}],
   alt:'Drill set-up: a start gate at the bottom, a line of three cones in the middle and a partner behind it. The player dribbles up, the partner reaches in, the player drags the ball back, turns and dribbles back through the start gate.'}},
 history:['The drag-back is tied to one famous goal. On 25 November 1953 Hungary played England at Wembley Stadium in London. In the 24th minute the Hungarian captain, Ferenc Puskás, had the ball close to goal when the England captain, Billy Wright, came in to tackle him.','Puskás pulled the ball back with the sole of his boot, so Wright’s tackle found only empty space, and then Puskás scored. Hungary won the match 6 to 3. Puskás did not invent the drag-back, but that goal made it famous.'],
 sources:[{name:'Wikipedia: Match of the Century (1953 England v Hungary)',url:'https://en.wikipedia.org/wiki/Match_of_the_Century_(1953_England_v_Hungary_football_match)'}],
 links:[
  {path:'/learn/soccer-terms/shielding',name:'What is shielding?',line:'Keep your body between the defender and the ball.'},
  {path:'/learn/soccer-terms/tackle',name:'What is a tackle?',line:'What the defender is trying to do, and how to beat it.'},
  {path:'/learn/futsal-for-kids',name:'Futsal for kids',line:'The small-court game where the sole of the foot is used all the time.'},
  {path:'/learn/soccer-drills/turn-and-go',name:'Turn and go drill',line:'Practise sharp turns and the burst away.'},
  {path:'/learn/soccer-drills/toe-taps-and-foundations',name:'Toe taps and foundations',line:'Sole touches that make the drag-back easy.'},
 ],
 play:{line:'On Futbol Island your player does the drag-back in live island matches, where it is called the pull-back.',
  where:'Join a live game on one of the island’s pitches and get the ball. As a defender comes in, hold the stick back, away from the goal you are attacking, and tap Trick: your player pulls the ball back with the sole.'},
 poster:{src:'/moves/drag-back/poster.webp',width:1280,height:800,alt:'A bean player rolls the ball back with the sole of the boot in a drag-back'},
};
const insideCut:MovePage={
 slug:'inside-cut',move:'insideCut',path:`${MOVES_HUB_PATH}/inside-cut`,name:'Inside cut',
 title:'How to Do an Inside Cut: Soccer Skill for Kids',
 h1:'How to do an inside cut',
 desc:'The inside cut for kids: plant beside the ball, hook it across your body with the inside of your foot and burst away. Six steps from any angle and a drill.',
 answer:'To do an inside cut, plant your standing foot beside the ball, reach your other foot round the outside of the ball and hook it sharply across your body with the inside of your foot. Then turn your hips and sprint after it, while the defender is still running the old way.',
 facts:{who:'',foot:'Inside of the foot',best:'A defender runs beside you'},
 when:{intro:'Use the inside cut when a defender is running beside you or closing in from the front, and the space you need is on the other side of your body. It is one sharp touch, so it works at speed.',
  items:['A defender chases you down the wing on your outside. Cut the ball inside and they run straight on past it.','You are dribbling toward the corner and the way is closed. Cut back inside toward the middle, where your teammates are.','A defender comes at you from the front and leans one way. Cut the ball across them the other way.','You want to shoot with your stronger foot. Cut inside first to bring the ball onto it and open up the goal.','Do not use it when the middle is full of defenders: cutting inside takes you straight into them. Keep going down the line, or pass.']},
 mistakes:['Cutting too softly. A gentle touch leaves the ball near the defender’s feet. Cut it hard enough to move one or two big steps across.','Standing foot too far from the ball. Plant it close, beside and a little behind the ball, or you cannot reach round it.','The body keeps going the old way. Bend low and turn your hips with the ball, or you slip and fall over.','Cutting too early. Wait until the defender is level with you and running hard; then they cannot stop in time.','Only cutting with your best foot. Defenders soon learn which way you always go. Practise it with both feet.'],
 drill:{name:'Cut inside the chaser',setup:'Two cones make a small goal gate on the left, about 15 yards ahead. You start on the right with a ball. A partner without a ball stands just outside you, level with you.',
  steps:['Dribble straight up the field at jogging speed. Your partner jogs beside you, on your outside.','When you are level with the goal gate, plant your standing foot and cut the ball across your body with the inside of your other foot.','Sprint through the goal gate before your partner can turn round.','Do five cutting with your right foot to the left. Then switch sides and cut with your left foot to the right.'],
  coach:'Listen for the cut: one sharp touch, not a soft push. Then watch the first two steps after it. They should be quick and low.',
  map:{cones:[[64,48],[104,48]],defenders:[[246,176]],player:[212,196],ball:[212,182],
   paths:[{d:'M212 178 L212 128',kind:'dribble'},{d:'M246 162 L246 86',kind:'fake'},{d:'M208 126 C190 104 142 80 96 64',kind:'move',head:'M104 54 L90 62 L102 74'}],
   labels:[{x:50,y:36,t:'Goal gate',big:true},{x:186,y:212,t:'Partner',big:true},{x:200,y:58,t:'Partner runs'},{x:200,y:74,t:'straight on'},{x:24,y:150,t:'Cut inside,'},{x:24,y:166,t:'across your body'}],
   alt:'Drill set-up: a small goal gate at the top left, the player with a ball at the bottom right and a partner just outside. The player dribbles up, the partner keeps running straight, and the player cuts the ball inside and dribbles through the gate.'}},
 history:[],sources:[],
 links:[
  {path:'/learn/soccer-terms/dribble',name:'What is a dribble?',line:'Running with the ball under control.'},
  {path:'/learn/soccer-terms/weak-foot',name:'What is your weak foot?',line:'Why the cut should work with both feet.'},
  {path:'/learn/soccer-terms/jockeying',name:'What is jockeying?',line:'How defenders slow a dribbler down, and why a sharp cut beats them.'},
  {path:'/learn/soccer-drills/cone-weave-dribbling',name:'Cone weave dribbling',line:'Lots of small cuts with the inside of both feet.'},
  {path:'/learn/soccer-drills/one-v-one-to-end-zones',name:'1v1 to end zones drill',line:'Use the cut against a real defender.'},
 ],
 play:{line:'On Futbol Island the island’s players use the inside cut in live matches when a defender runs beside them.',
  where:'Join a live game on one of the island’s pitches and watch the dribblers: when a defender runs alongside, they often cut the ball inside across their body. Spot it, then turn sharply with the stick to change direction the same way.'},
 poster:{src:'/moves/inside-cut/poster.webp',width:1280,height:800,alt:'A bean player hooks the ball across the body with the inside of the foot in an inside cut'},
};
// Batch B (Nov 26 2026): body feint + scissors, one block in catalog order (the step-over / drag-back / inside cut batch merges above it).
const bodyFeint:MovePage={
 slug:'body-feint',move:'bodyFeint',path:`${MOVES_HUB_PATH}/body-feint`,name:'Body feint',
 title:'How to Do the Body Feint: Soccer Skill for Kids',
 h1:'How to do the body feint',
 desc:'The body feint for kids: dip your shoulder, step one way, then take the ball the other way with the outside of your foot. Six slow steps and a drill.',
 answer:'To do a body feint, dribble at the defender, then drop your shoulder and step out to one side as if you are going that way. When the defender leans with you, push off that foot and take the ball the other way with the outside of your other foot. The ball does not move during the fake: your body does all the fooling.',
 facts:{who:'Stanley Matthews, 1930s',foot:'Outside of the foot',best:'A defender waits for you to pick a side'},
 when:{intro:'Use the body feint when a defender stands in front of you, waiting to see which way you will go. You need a little space: about two big steps between you and them.',
  items:['A defender is square on in front of you and has stopped, ready to react to your first move.','You are dribbling down the wing and the defender is waiting for you to choose: inside or down the line.','You are in a 1v1 near the halfway line and want a quick, simple way past without tricks.','You need to beat someone fast, at speed: the body feint takes only a moment, and the ball keeps rolling.','Do not use it when the defender is already running at you full speed, or is so close they can touch the ball. Then pass, or protect the ball with your body.']},
 mistakes:['Only moving your head or arms. The defender reads the ball and your hips, so your hips and shoulder have to go with the fake step.','Faking too close to the defender. If they can reach the ball, they just take it. Start the feint about two big steps away.','Touching the ball during the fake. In a body feint the ball stays still; only your body goes one way.','A slow touch after the fake. As soon as the defender leans, push the ball away the other way and sprint.','Always faking to the same side. A good defender learns it. Practise faking both ways, with both feet.'],
 drill:{name:'Pick-a-gate feint',setup:'One cone in the middle is the defender. Two cone gates sit behind it, one on the left and one on the right, about 10 yards from the start. Each player has a ball.',
  steps:['Dribble from the start straight at the middle cone.','Two big steps before the cone, dip your shoulder and step out toward the right gate.','Push off and take the ball left with the outside of your left foot, then dribble through the left gate.','Do five each way. Then a partner stands at the middle cone as a defender and calls the side they guess.'],
  coach:'Watch the hips. If the hips go with the fake step, the defender believes it. If only the head moves, nobody is fooled.',
  map:{cones:[[50,40],[100,40],[200,40],[250,40]],defenders:[[150,100]],player:[150,192],ball:[150,178],
   paths:[{d:'M150 184 L150 136',kind:'dribble'},{d:'M150 136 L184 112',kind:'fake'},{d:'M146 132 C122 112 90 86 76 54',kind:'move',head:'M66 62 L75 50 L86 59'}],
   labels:[{x:48,y:28,t:'Left gate',big:true},{x:180,y:28,t:'Right gate',big:true},{x:166,y:105,t:'Defender',big:true},{x:194,y:132,t:'Dip right'},{x:194,y:148,t:'(the fake)'},{x:20,y:150,t:'Outside touch,'},{x:20,y:166,t:'go left'}],
   alt:'Drill set-up: a cone defender in the middle with a gate behind it on each side. The player dribbles up, fakes toward the right gate, then takes the ball left through the left gate.'}},
 history:['Stanley Matthews, an English winger who played for Stoke City and Blackpool, was one of the most famous dribblers of all time. His nickname was the Wizard of Dribble.','As a young player in the 1930s he added a double body swerve to his tricks: leaning one way and then the other as the defender committed to a tackle. He did not invent fooling a defender with the body, and nobody knows who did first, but he made it famous. In 1965 he became the first footballer to be knighted, as Sir Stanley Matthews.'],
 sources:[{name:'Wikipedia: Stanley Matthews',url:'https://en.wikipedia.org/wiki/Stanley_Matthews'}],
 links:[
  {path:'/learn/soccer-terms/dummy',name:'What is a dummy?',line:'A pretend pass or shot that sends a defender the wrong way.'},
  {path:'/learn/soccer-terms/dribble',name:'What is a dribble?',line:'Running with the ball under control.'},
  {path:'/learn/soccer-terms/jockeying',name:'What is jockeying?',line:'How a defender waits, and why a feint beats them.'},
  {path:'/learn/soccer-terms/step-over',name:'What is a step-over?',line:'A feint where your foot goes round the ball.'},
  {path:'/learn/soccer-drills/sharks-and-minnows',name:'Sharks and Minnows drill',line:'Dribble past chasers: try a feint on every shark.'},
  {path:'/games/soccer-runner-game',name:'Breakaway Run',line:'The arcade running game where a body feint beats a line of defenders.'},
 ],
 play:{line:'On Futbol Island your player uses the body feint in island matches to get past a defender who is waiting square on, and in Breakaway Run a well-timed body feint beats a line of defenders.',
  where:'Walk into the arcade on the island and play Breakaway Run. When a line of defenders blocks the way, tap the skill button just before you reach them.'},
 poster:{src:'/moves/body-feint/poster.webp',width:1280,height:800,alt:'A bean player dips a shoulder and steps one way in a body feint'},
};
const scissors:MovePage={
 slug:'scissors',move:'scissors',path:`${MOVES_HUB_PATH}/scissors`,name:'Scissors',
 title:'How to Do Scissors: Soccer Skill for Kids',
 h1:'How to do the scissors',
 desc:'How to do scissors in soccer (a reverse step-over): circle your foot round the front of the ball from the outside in, then take it out with the same foot.',
 answer:'To do the scissors, dribble at the defender with the ball rolling just in front of you. Take your kicking foot out past the outside of the ball, then sweep it round the front of the ball, from the outside to the inside, without touching it. Put it down across your body, on the far side of the ball, and drop your shoulder that way so the defender leans with you. Then push the ball back out the other way with the outside of that same foot and sprint after it. It is also called a reverse step-over: in the step-over your foot circles the other way, from the inside out, and your other foot takes the ball.',
 facts:{who:'A classic wing move',foot:'Outside of the same foot',best:'A defender backs off in front of you'},
 when:{intro:'Use the scissors when you are running at a defender who is backing off in front of you, and you want to make them lean one way before you go the other.',
  items:['A defender is backing off as you dribble at them, keeping their distance and waiting.','The defender has already seen your step-over once. The scissors circles the ball the other way and you go out the opposite side, so the same defender bites again.','You are on the wing and want to go down the line: fake across to the inside first, then take it out down the line with the outside of the same foot.','You have a little space and time: the scissors needs one big circle of the leg round the front of the ball.','Do not use it when a defender is already touching distance away, or chasing you from behind. Then use a quick touch or pass instead.']},
 mistakes:['Touching the ball with the circling foot. The foot goes round the front of the ball, close to it but never on it.','A tiny circle. If the foot only wiggles, the defender does not move. Make it big and clear, out wide and round the front.','Circling the wrong way. In the scissors the foot goes from the outside of the ball to the inside, across your body. From the inside out is the step-over.','Not dropping your shoulder. The circle alone is not the fake: your shoulders and hips have to go across with the foot.','Stopping after the take-away. Sprint after the ball and touch it on again, or the defender gets back.'],
 drill:{name:'Scissors slalom',setup:'Four cones in a line, 3 yards apart, with a cone gate on each side at the end. Each player has a ball.',
  steps:['Walk the ball up to the first cone and do a slow scissors: foot out past the ball, round the front, land across your body, then take it back out with the outside of the same foot.','Dribble to the next cone and do one with the other foot.','After the last cone, finish with a scissors and go out through the gate on the side you took the ball, not the side you faked.','When it feels easy, speed up. Then try it against a partner who walks backward in front of you.'],
  coach:'Say it out loud at first: out, round, across, go. Saying the rhythm helps the feet learn the order.',
  map:{cones:[[150,160],[150,130],[150,100],[150,70],[70,36],[110,36],[190,36],[230,36]],defenders:[],player:[150,200],ball:[150,186],
   paths:[{d:'M150 180 Q124 170 130 160 T150 145 T170 130 T150 115 T130 100 T150 85 T170 70 T150 56',kind:'dribble'},{d:'M150 56 L124 46',kind:'fake'},{d:'M150 56 C172 52 192 48 206 42',kind:'move',head:'M195 35 L208 41 L198 50'}],
   labels:[{x:70,y:22,t:'Gate',big:true},{x:190,y:22,t:'Gate',big:true},{x:184,y:154,t:'Cones',big:true},{x:14,y:120,t:'One scissors'},{x:14,y:136,t:'at every cone'},{x:184,y:84,t:'Last one:'},{x:184,y:100,t:'out the gate'}],
   alt:'Drill set-up: a line of four cones with a gate on each side at the end. The player dribbles up the line doing a scissors at each cone, then takes the ball out through a gate.'}},
 history:[],sources:[],
 links:[
  {path:'/learn/soccer-terms/step-over',name:'What is a step-over?',line:'The scissors’ twin: the foot circles the ball the other way, from the inside out, and the other foot takes it.'},
  {path:'/learn/soccer-terms/dummy',name:'What is a dummy?',line:'A fake that makes a defender move the wrong way.'},
  {path:'/learn/soccer-terms/jockeying',name:'What is jockeying?',line:'Why a defender who backs off can be fooled.'},
  {path:'/learn/soccer-terms/weak-foot',name:'What is your weak foot?',line:'Practise the scissors with both feet.'},
  {path:'/learn/soccer-drills/cone-weave-dribbling',name:'Cone weave dribbling drill',line:'Close control around cones, the base for the slalom.'},
 ],
 play:{line:'On Futbol Island your player uses the scissors in island matches to beat a defender who is waiting square on, and in the arcade room you can do one with your own ball.',
  where:'Walk into the arcade on the island, then tap Scissors (or press C) to do one with your ball while you walk between the machines.'},
 poster:{src:'/moves/scissors/poster.webp',width:1280,height:800,alt:'A bean player circles a foot round the front of the ball, from the outside in, in a scissors'},
};
// Batch C (Nov 26 2026): fake shot.
const fakeShot:MovePage={
 slug:'fake-shot',move:'fakeShot',path:`${MOVES_HUB_PATH}/fake-shot`,name:'Fake shot',
 title:'How to Do a Fake Shot: Soccer Skill for Kids',
 h1:'How to do a fake shot',
 desc:'How to do a fake shot in soccer: plant, swing back like a real shot, stop just short of the ball, cut it inside and go. Six slow steps and a drill.',
 answer:'To do a fake shot, plant your standing foot beside the ball and swing your kicking leg back as if you are going to shoot hard. Swing it down fast, but do not strike: stop your foot just short of the ball, a little to its outside. As the defender throws out a leg or turns away to block, the same foot goes straight round the outside of the ball and its inside pulls the ball across your body. Push off and shoot or pass from the new spot.',
 facts:{who:'',foot:'Inside of the same foot',best:'A defender rushes out to block your shot'},
 when:{intro:'Use the fake shot near goal, when a defender is between you and the goal and is ready to block. A defender who is sure a shot is coming will stick out a leg, slide, or turn their back to protect their face. That is your moment.',
  items:['You are in shooting range and a defender runs out at you to block the shot.','A defender has already blocked one of your shots, so they will believe the next one too.','You are on the edge of the box and the goalkeeper and the defender are both set for a shot to one side. The cut moves the ball to a new angle.','A defender is chasing you from the side and dives in as you shape to shoot.','Do not use it when the goal is open and nobody can block you: then just shoot. And do not fake when you are far from goal: nobody believes a shot from there.']},
 mistakes:['A small backswing. If your leg only twitches, the defender does not move. Swing it back as far as a real shot.','Touching the ball on the swing. The foot stops just short of the ball, close to it but never on it.','Waiting after the fake. If your foot rests beside the ball, the defender has time to get back. Stop and cut in one movement.','Looking at the defender instead of the ball. A real shooter looks at the ball, so the fake must look the same.','Cutting the ball too far. One sharp touch across your body is enough; a long touch runs into the goalkeeper or another defender.','Faking every time. If you never shoot, defenders stop believing it. Mix real shots and fake shots.'],
 drill:{name:'Fake and finish',setup:'Set up a goal with two cones or a small goal. A partner stands about 5 yards in front of it as the blocker. You start 15 yards out with a ball.',
  steps:['Dribble straight at the blocker. At about two big steps away, plant and swing back for a big shot.','Your partner sticks out a leg to block. Swing down, stop your foot just short of the ball and, straight away, cut it to the left with the inside of your right foot.','Take one more touch and shoot into the goal from the new spot.','Do five, then cut the other way with your left foot. Then your partner may choose to block or not: if they do not move, shoot for real.'],
  coach:'Ask the blocker: did you believe it? If they say no, the backswing was too small. Make it look exactly like a real shot.',
  map:{cones:[[110,40],[190,40]],defenders:[[150,92]],player:[150,198],ball:[150,184],
   paths:[{d:'M150 180 L150 132',kind:'dribble'},{d:'M152 128 L162 64',kind:'fake'},{d:'M146 128 C128 128 106 126 92 122',kind:'move',head:'M100 114 L88 122 L100 131'},{d:'M90 116 L128 54',kind:'move',head:'M118 58 L130 50 L132 64'}],
   labels:[{x:136,y:28,t:'Goal',big:true},{x:170,y:96,t:'Blocker',big:true},{x:176,y:60,t:'Fake the'},{x:176,y:76,t:'shot'},{x:14,y:150,t:'Cut it across,'},{x:14,y:166,t:'then shoot'}],
   alt:'Drill set-up: a small goal at the top with a partner blocking in front of it. The player dribbles up, fakes a shot at the goal, cuts the ball across to the left and shoots from there.'}},
 history:[],sources:[],
 links:[
  {path:'/learn/soccer-terms/dummy',name:'What is a dummy?',line:'Pretending to pass or shoot to send a defender the wrong way.'},
  {path:'/learn/soccer-terms/penalty-area',name:'What is the penalty area?',line:'The box where most fake shots happen.'},
  {path:'/learn/soccer-terms/weak-foot',name:'What is your weak foot?',line:'Cut onto your other foot and still be able to shoot.'},
  {path:'/learn/soccer-drills/dribble-and-shoot',name:'Dribble and shoot drill',line:'Run at goal and finish: add a fake shot before the real one.'},
  {path:'/learn/soccer-drills/shooting',name:'Shooting drills for kids',line:'A real shot first: the fake only works if your real shot is a threat.'},
 ],
 play:{line:'On Futbol Island the island’s players use the fake shot in live matches when they are in shooting range with a defender between them and goal.',
  where:'Join a live game on one of the island’s pitches and watch the attackers near the box: when a defender comes out to block, they often swing as if to shoot, stop, and cut the ball inside. Spot it, then try your own shot from the new angle.'},
 poster:{src:'/moves/fake-shot/poster.webp',width:1280,height:800,alt:'A bean player swings a leg back as if to shoot in a fake shot'},
};
// Batch C (Nov 26 2026): nutmeg. The term page /learn/soccer-terms/nutmeg says what a nutmeg is; this page is how to do one.
const nutmeg:MovePage={
 slug:'nutmeg',move:'nutmeg',path:`${MOVES_HUB_PATH}/nutmeg`,name:'Nutmeg',
 title:'How to Do a Nutmeg: Soccer Skill for Kids',
 h1:'How to do a nutmeg',
 desc:'How to nutmeg for kids: read the defender’s feet, sell a small dip, slide the ball through the gap and run round to collect it. Six steps and a drill.',
 answer:'To do a nutmeg, dribble close to a defender who stands square on with their feet wide apart. Dip your shoulder a little so they stay rooted, then push the ball low and firm with the inside of your foot straight through the gap between their feet. Step out wide on your kicking-foot side, go round them in two quick steps and run straight back onto the ball behind them. It is a pass to yourself through the legs, not a trick to show someone up. In street football and futsal a nutmeg is also called a panna.',
 facts:{who:'',foot:'Inside of the foot',best:'A defender stands square with feet wide apart'},
 when:{intro:'Use the nutmeg when a defender is close, faces you flat on, and has their feet wide apart: the gap between their feet is the shortest way past them. You also need space behind them, so you can get to the ball first.',
  items:['A defender stands square in front of you, feet wide, and is too close to close the gap in time.','A defender stretches a leg out to reach for the ball: as the leg goes out, the gap opens.','You are in a tight space near the touchline and there is no room to go round. The legs are the only way through.','You want to pass to a teammate behind the defender and the gap between the feet is the clear line. A nutmeg can be a pass, too.','Do not use it when the defender stands side-on, one foot in front of the other: there is no gap. Do not try it near your own goal, where losing the ball costs a goal, or when a teammate is free for an easy pass.']},
 mistakes:['Trying it from too far away. From three or four steps out the defender has time to close the feet. Get close, about one big step, then push.','Hitting it too hard, or too soft. Too soft and it sticks between the feet; too hard and it runs away from you. Push it low and firm, like a short pass you can still catch up with.','Watching the ball instead of the gap. Look at the defender’s feet just before you push: the gap tells you when to go.','Trying it when the gap is closed. If the feet are not side by side and apart, go round, or pass.','Lifting the ball. A bouncing ball hits the shins. Keep it on the grass with the inside of your foot over the middle of the ball.','Stopping to watch, or to celebrate. The defender turns and wins it back. Run round straight away and collect it.','Doing it to show someone up. A nutmeg is a pass or a dribble like any other. Respect the player you beat, and look for the next pass.'],
 drill:{name:'Feet gate nutmegs',setup:'A partner stands still with feet wide apart, about 10 yards in front of you. Put two cones just outside their feet so they do not move. You start with a ball.',
  steps:['Dribble up to your partner slowly, with your head up to look at their feet.','About one big step away, push the ball through the gap with the inside of your foot.','Run round your partner on the side away from your kicking foot and collect the ball behind them.','Do five each, then swap. Next round, the partner may close their feet on one go in three: only push it through when the gap is open.'],
  coach:'Ask where the eyes were. The best nutmegs come from looking at the defender’s feet, not at the ball, just before the push.',
  map:{cones:[[126,98],[174,98]],defenders:[[150,92]],player:[150,198],ball:[150,184],
   paths:[{d:'M150 180 L150 132',kind:'dribble'},{d:'M150 128 L150 50',kind:'move',head:'M141 60 L150 46 L159 60'},{d:'M142 132 C100 120 96 64 140 44',kind:'fake'}],
   labels:[{x:186,y:96,t:'Partner',big:true},{x:186,y:114,t:'(feet apart)'},{x:160,y:40,t:'Ball through'},{x:160,y:56,t:'the gap'},{x:14,y:150,t:'You run'},{x:14,y:166,t:'round'}],
   alt:'Drill set-up: a partner stands with feet apart between two cones. The player dribbles up, pushes the ball through the gap between the partner’s feet and runs round to collect it behind them.'}},
 history:[],sources:[],
 links:[
  {path:'/learn/soccer-terms/nutmeg',name:'What is a nutmeg?',line:'What the word means, why it is also called megs, and how defenders stop one.'},
  {path:'/learn/soccer-terms/jockeying',name:'What is jockeying?',line:'Why a defender who stands side-on leaves no gap.'},
  {path:'/learn/soccer-terms/dribble',name:'What is a dribble?',line:'Running with the ball under control.'},
  {path:'/learn/soccer-drills/one-v-one-to-end-zones',name:'1v1 to end zones drill',line:'Spot when a defender’s feet open, then go through.'},
  {path:'/learn/soccer-drills/one-v-one-defending',name:'1v1 defending drill',line:'The other side: how to stand so nobody nutmegs you.'},
  {path:'/games/soccer-runner-game',name:'Breakaway Run',line:'The arcade game where a nutmeg beats the defender who stands with feet apart.'},
 ],
 play:{line:'On Futbol Island the island’s players nutmeg a close defender who stands square in their way in live matches, and in Breakaway Run the nutmeg is the move that beats the defender with feet wide apart.',
  where:'Walk into the arcade on the island and play Breakaway Run. When a defender stands square with their feet apart, tap the skill button just before you reach them.'},
 poster:{src:'/moves/nutmeg/poster.webp',width:1280,height:800,alt:'A bean player slides the ball through a defender’s feet in a nutmeg'},
};
// Batch C (Nov 26 2026): outside cut (after the croqueta / roulette / elastico block in catalog order).
const outsideCut:MovePage={
 slug:'outside-cut',move:'outsideCut',path:`${MOVES_HUB_PATH}/outside-cut`,name:'Outside cut',
 title:'How to Do an Outside Cut: Soccer Skill for Kids',
 h1:'How to do an outside cut',
 desc:'The outside cut for kids: bring your foot inside the ball, push it away with the outside of your boot and burst into space. Five steps and a drill.',
 answer:'To do an outside cut, bring your kicking foot to the inside of the ball with your toe pointed down, then push the ball away from the defender with the outside of your foot. Lean the same way, push off and sprint after it. It is the mirror of the inside cut: the inside cut takes the ball across your body, the outside cut takes it away from your body, to the side of your kicking foot.',
 facts:{who:'',foot:'Outside of the foot',best:'A defender closes you from the inside'},
 when:{intro:'Use the outside cut when a defender comes at you from your inside, the side of your other foot, and the open space is on the side of your kicking foot. Because you never reach round the ball, it is one quick touch, and your body ends up between the defender and the ball.',
  items:['A defender runs in from the middle to close you down, and the wing beside you is empty. Cut it out to the wing.','A defender reaches in for the ball from your inside. Push it away from the reaching foot with the outside of yours.','You have just done an inside cut, and the defender expects another. Cut the other way with the outside.','You want to stay on your strong foot: the outside cut keeps the ball on that side, ready to cross or shoot.','Do not use it when the defender is already on your outside: you would push the ball straight to them. Then cut inside instead, with the inside of your foot.']},
 mistakes:['Using the inside of the foot. The outside cut is struck with the little-toe side of the boot, toe pointed down and turned in, or the ball goes the wrong way.','Pushing it too far. One firm touch of a few steps, not a long kick: the ball must stay yours.','Not leaning. If your body stays upright and still, the defender just follows. Lean low and push off after the ball.','Cutting too late. If the defender can already touch the ball, it is too late. Cut just before they arrive.','Never using the inside cut. A defender who only ever sees the outside cut will wait for it. Learn both and mix them.'],
 drill:{name:'Out to the wing gate',setup:'A cone gate sits on the right, about 12 yards ahead. A partner without a ball starts on your left, a few yards ahead of you. You start in the middle with a ball.',
  steps:['Dribble straight up the field. Your partner jogs in from the left to close down the middle.','When your partner is two big steps away, bring your right foot inside the ball and push it to the right with the outside of your boot.','Lean, push off and dribble through the gate before your partner can turn round.','Do five, then put the gate on the left and the partner on the right, and cut with the outside of your left foot.'],
  coach:'Watch the boot at the touch: toe pointed down, little toe on the ball. If the laces or the inside touch it, slow it down and try again.',
  map:{cones:[[198,48],[238,48]],defenders:[[70,148]],player:[150,198],ball:[150,184],
   paths:[{d:'M150 180 L150 132',kind:'dribble'},{d:'M82 140 L126 118',kind:'fake'},{d:'M154 128 C176 106 200 82 216 62',kind:'move',head:'M206 64 L218 56 L218 72'}],
   labels:[{x:180,y:36,t:'Wing gate',big:true},{x:30,y:176,t:'Partner',big:true},{x:14,y:110,t:'Partner closes'},{x:14,y:126,t:'the middle'},{x:200,y:128,t:'Outside cut,'},{x:200,y:144,t:'go wide'}],
   alt:'Drill set-up: a gate on the right, the player with a ball in the middle and a partner coming in from the left. The player dribbles up and cuts the ball to the right with the outside of the right foot, through the gate.'}},
 history:[],sources:[],
 links:[
  {path:'/learn/soccer-skill-moves/inside-cut',name:'How to do an inside cut',line:'The same idea the other way: the inside of the foot takes it across your body.'},
  {path:'/learn/soccer-terms/shielding',name:'What is shielding?',line:'Keeping your body between the defender and the ball, like after an outside cut.'},
  {path:'/learn/soccer-terms/width',name:'What is width?',line:'Why the open space on the wing is worth cutting into.'},
  {path:'/learn/soccer-terms/weak-foot',name:'What is your weak foot?',line:'Practise the outside cut with both feet.'},
  {path:'/learn/soccer-drills/gates-dribbling',name:'Gates dribbling drill',line:'Lots of quick cuts through small gates, both ways.'},
 ],
 play:{line:'On Futbol Island the island’s players use the outside cut in live matches: about half their cuts are taken with the outside of the foot.',
  where:'Join a live game on one of the island’s pitches and watch the dribblers when a defender comes in from the middle: they push the ball out wide with the outside of the foot and race after it. Spot it, then try the same turn with the stick.'},
 poster:{src:'/moves/outside-cut/poster.webp',width:1280,height:800,alt:'A bean player pushes the ball away with the outside of the foot in an outside cut'},
};
/** The built pages, in the library's teaching order (the catalog's order). */
const croqueta:MovePage={
 slug:'croqueta',move:'croqueta',path:`${MOVES_HUB_PATH}/croqueta`,name:'Croqueta',
 title:'La Croqueta Soccer Move: How to Do Iniesta’s Skill, for Kids',/* SEO Dec 19 2026 pilot (was 'How to Do La Croqueta: Soccer Skill for Kids'): "la croqueta" 569 impr / 0 clicks at 8.8 in 28 d; review Jan 9 */
 h1:'How to do la croqueta',
 desc:'La croqueta for kids: slide the ball from the inside of one foot to the other, past the tackle, then burst away. Six steps from any angle, plus a drill.',
 answer:'To do la croqueta, use the inside of your kicking foot to push the ball sideways across your body, then meet it straight away with the inside of your other foot and push it forward, past the defender. It is two quick touches, one with each foot, while you shuffle sideways with the ball. The defender’s foot comes in where the ball was a moment ago.',
 facts:{who:'Michael Laudrup, Andrés Iniesta',foot:'Inside of both feet',best:'A defender steps in to tackle'},
 when:{intro:'Use la croqueta in tight spaces, when a defender steps in close to take the ball and you want to keep going forward, not turn back. It is an intermediate move: before you try it, you should be happy with the inside cut and with fast inside-to-inside taps standing still. If those feel easy, you are ready.',
  items:['A defender steps in and reaches for the ball. Slide it across, out of their reach, and go past the foot they put in.','Two defenders close the gap between them. A quick sideways shift lets you slip through before the gap shuts.','In futsal and small games on a crowded court, where there is no room for a big trick but one sideways touch is enough.','You want to keep the ball moving forward. A drag-back or a Cruyff turn takes you away from goal; la croqueta goes round the tackle and on.','Do not use it when the defender is standing off a few steps away, just waiting. There is no tackle to slide past, so you only move the ball sideways into their path. Make them move first with a step-over or a body feint.']},
 mistakes:['Pushing the first touch too hard. The ball runs past your other foot and away. Move it about one ball-width, soft, so your other foot is right there.','Standing tall with straight legs. Bend your knees and stay low, so your feet can move quickly and your body can shuffle sideways.','Doing it too early. If the defender has not stepped in yet, they just slide across with you. Wait until they reach for the ball.','Stopping after the second touch. The move only works if you burst away at once, before the defender can turn.','Always going the same way. Practise leading with each foot, so the defender cannot guess which way you will slide.'],
 drill:{name:'Croqueta slalom',setup:'Two cones in a line, about 4 yards apart, and a partner with no ball standing a few yards past the second cone. You start at the bottom with a ball.',
  steps:['Dribble at the first cone. Just before you reach it, slide the ball across with the inside of one foot and push it on with the inside of the other, so you pass the cone on one side.','Dribble at the second cone and slide past it the other way, leading with your other foot.','Last, dribble at your partner. When they step in to reach for the ball, do la croqueta past them and dribble on.','Walk it first, then jog, then go at match speed. Do three runs leading with each foot.'],
  coach:'Watch the first touch. If the ball stops right in front of the other foot, the player can do the second touch without reaching and burst away.',
  map:{cones:[[150,150],[150,98]],defenders:[[150,46]],player:[150,206],ball:[150,192],
   paths:[{d:'M150 188 L150 170',kind:'dribble'},{d:'M150 170 L174 166 L176 124',kind:'move',head:'M169 134 L176 122 L183 134'},{d:'M176 120 L128 114 L126 72',kind:'move',head:'M119 82 L126 70 L133 82'},{d:'M150 58 L136 66',kind:'fake'},{d:'M126 68 L170 62 L172 22',kind:'move',head:'M165 32 L172 20 L179 32'}],
   labels:[{x:162,y:154,t:'Cone',big:true},{x:162,y:102,t:'Cone',big:true},{x:192,y:50,t:'Partner',big:true},{x:194,y:210,t:'Start',big:true},{x:16,y:140,t:'Slide across,'},{x:16,y:156,t:'then push on'},{x:200,y:120,t:'Other foot'},{x:200,y:136,t:'leads'}],
   alt:'Drill set-up: two cones in a line and a partner at the top. The player dribbles up, slides past the first cone on one side and the second cone on the other, then does la croqueta past the partner, who reaches in.'}},
 history:['La croqueta is tied to Michael Laudrup, a Danish attacking midfielder who played for Barcelona from 1989 to 1994 and then for Real Madrid. Moving the ball from one foot to the other past a defender was one of the best-known parts of his game, and it was known as the Laudrup dribble. ESPN calls Laudrup the move’s originator.','Years later Andrés Iniesta, a Barcelona midfielder who looked up to Laudrup, used the same dribble so often that it became his trademark. Iniesta made la croqueta famous all over the world. In Spanish, a croqueta is a croquette, a small fried snack.'],
 sources:[{name:'Wikipedia: Michael Laudrup',url:'https://en.wikipedia.org/wiki/Michael_Laudrup'},{name:'ESPN: From Iniesta’s croqueta to the Kroos shuffle, modern football’s best signature moves',url:'https://www.espn.com/soccer/story/_/id/37506736/iniesta-croqueta-kroos-shuffle-modern-football-best-signature-moves'}],
 links:[
  {path:'/learn/soccer-skill-moves/inside-cut',name:'How to do the inside cut',line:'The beginner move to learn first: one inside touch to change direction.'},
  {path:'/learn/soccer-drills/toe-taps-and-foundations',name:'Toe taps and foundations',line:'Inside-to-inside taps, the fast feet la croqueta is made of.'},
  {path:'/learn/soccer-terms/dribble',name:'What is a dribble?',line:'Keeping the ball close while you move with it.'},
  {path:'/learn/soccer-terms/tackle',name:'What is a tackle?',line:'What the defender is trying to do when they step in.'},
  {path:'/learn/futsal-for-kids',name:'Futsal for kids',line:'The small-court game where quick touches like this win the ball every day.'},
 ],
 play:{line:'On Futbol Island your player does la croqueta in Breakaway Run to split a pair of defenders, and the island’s players use it in futsal matches when a defender steps in close.',
  where:'Walk into the arcade on the island and play Breakaway Run. In the later stages two defenders stand side by side to close the gap: tap the skill button just before you reach them and your player slides the ball through.'},
 poster:{src:'/moves/croqueta/poster.webp',width:1280,height:800,alt:'A bean player slides the ball from the inside of one foot to the other in la croqueta'},
};
const roulette:MovePage={
 slug:'roulette',move:'roulette',path:`${MOVES_HUB_PATH}/roulette`,name:'Roulette',
 title:'How to Do a Roulette: Soccer Skill for Kids',
 h1:'How to do the roulette',
 desc:'How to do a roulette, also called the Marseille turn or 360: sole on the ball, spin with your back to the defender, roll it on with the other sole, go.',
 answer:'To do the roulette, stop the ball with the sole of the foot nearest the defender and drag it back as you start to spin away from them. Step that foot down on the far side of the ball, so your back is to the defender. Then the sole of your other foot rolls the ball on as you finish the full circle. You come out facing forward again, on the other side of the defender, with your body between them and the ball all the way round. It is also called the Marseille turn or the 360, and is often called the Zidane turn or the Maradona turn.',
 facts:{who:'Diego Maradona, Zinedine Zidane',foot:'Sole of both feet',best:'A defender presses you close'},
 when:{intro:'Use the roulette when a defender presses you close from the front and you want to go past them, not away from them. It is an advanced move, so learn the drag-back and the Cruyff turn first, and practise rolling the ball with your sole. Every great roulette started as a slow, wobbly one, so take your time.',
  items:['A defender closes you down from the front and stabs a foot at the ball. Spin round the tackle and go on.','A defender comes at you a little from one side. Spin away from that side, so your back is between them and the ball.','You want to keep going forward. A drag-back or a Cruyff turn sends you back the way you came; the roulette spins you all the way round and on, past the defender.','In tight spaces, like futsal or a crowded midfield, when there is no room to knock the ball past and run.','Do not use it when a second player is close behind you or on the side you spin toward. For a moment you cannot see, and you spin straight into them. Look over your shoulder first.']},
 mistakes:['Spinning on flat feet or straight legs. You turn slowly and wobble. Stay on the front of your feet, knees bent, low over the ball.','Kicking the ball with the sole. Rest the sole on top and roll it, so the ball stays close and keeps turning with you.','Spinning away from the ball. Your feet should stay right next to it the whole way round, or the defender just steps in and takes it.','Not looking before you spin. Halfway round you cannot see the pitch, so check what is behind you before you start.','Doing it when the defender is still far away. They wait for you to finish the spin. Do it when they come in close to tackle.'],
 drill:{name:'Spin past the partner',setup:'A partner with no ball stands in the middle. Put a cone gate about 5 yards behind them. You start 10 yards in front of your partner with a ball.',
  steps:['Walk the ball to your partner, then do a slow roulette: sole on top, spin, other sole, finish facing forward.','Dribble on through the gate behind your partner.','When the spin feels smooth, jog at your partner. They step in and reach for the ball as you arrive.','Spin to one side, then the other: do five each way.'],
  coach:'Watch the feet during the spin. If they stay right beside the ball, the player keeps it; if the ball drifts away, slow the spin down.',
  map:{cones:[[124,38],[176,38]],defenders:[[150,108]],player:[150,204],ball:[150,190],
   paths:[{d:'M150 186 L150 146',kind:'dribble'},{d:'M150 120 L150 132',kind:'fake'},{d:'M150 144 C166 152 186 140 180 124 C176 112 168 104 162 92 L158 58',kind:'move',head:'M151 70 L158 56 L165 70'}],
   labels:[{x:188,y:42,t:'Gate',big:true},{x:94,y:112,t:'Partner',big:true},{x:166,y:208,t:'Start',big:true},{x:196,y:138,t:'Spin round,'},{x:196,y:154,t:'then go'}],
   alt:'Drill set-up: a partner in the middle and a cone gate behind them. The player dribbles up to the partner, spins round in a roulette on one side and dribbles through the gate.'}},
 history:['The roulette has many names, among them the Marseille turn, the 360, the spin and the double drag-back.','It is often called the Zidane turn or the Maradona turn, after Zinedine Zidane of France and Diego Maradona of Argentina, two of the best-known players who used it.'],
 sources:[{name:'Wikipedia: Marseille turn',url:'https://en.wikipedia.org/wiki/Marseille_turn'}],
 links:[
  {path:'/learn/soccer-skill-moves/drag-back',name:'How to do the drag-back',line:'The first sole touch of the roulette, as a beginner move on its own.'},
  {path:'/learn/soccer-skill-moves/cruyff-turn',name:'How to do the Cruyff turn',line:'A beginner turn that goes away from the defender instead of past.'},
  {path:'/learn/soccer-terms/shielding',name:'What is shielding?',line:'Keeping your body between the defender and the ball, as in the spin.'},
  {path:'/learn/soccer-terms/scanning',name:'What is scanning?',line:'Looking over your shoulder before you spin.'},
  {path:'/learn/soccer-drills/turn-and-go',name:'Turn and go drill',line:'Practise sharp turns and the burst away.'},
 ],
 play:{line:'On Futbol Island your player spins a roulette in Breakaway Run to beat a defender who rushes in, and the island’s players use it in futsal matches when a defender closes them down.',
  where:'Walk into the arcade on the island and play Breakaway Run. From stage 3 a presser runs at you: tap the skill button just before they reach you and your player spins round them.'},
 poster:{src:'/moves/roulette/poster.webp',width:1280,height:800,alt:'A bean player spins with the sole on the ball in a roulette'},
};
const elastico:MovePage={
 slug:'elastico',move:'elastico',path:`${MOVES_HUB_PATH}/elastico`,name:'Elastico',
 title:'How to Do an Elastico (Flip Flap): Soccer Skill for Kids',
 h1:'How to do the elastico',
 desc:'How to do an elastico (the flip flap): out with the outside of your foot, back across with the inside of the same foot. Steps and a drill for kids.',
 answer:'To do the elastico, push the ball out to the side with the outside of your kicking foot, then, in the same movement, turn your toes out round the ball and snap it back the other way with the inside of the same foot. Your foot stays right behind the ball the whole time and your knees stay bent. In a match the first touch makes a defender lean that way, and you go the other way. It is also called the flip flap.',
 facts:{who:'Roberto Rivellino, 1970',foot:'Outside, then inside of the same foot',best:'A defender leans one way'},
 when:{intro:'Use the elastico when a defender stands close and square on and follows the ball with their weight. It is an advanced move that needs soft, quick ankles, so learn the body feint and the inside cut first. Even the best players needed thousands of slow ones before it looked easy, so be patient with yourself.',
  items:['A defender is close and square on, and leans toward the ball. The first touch really moves the ball, so they lean with it; then it is gone the other way.','A body feint is not working because the defender watches the ball, not your shoulders. The elastico fools them with the ball itself.','You want to change direction in one movement. An inside cut needs a step and a touch; the elastico does out and back in with one foot, so it is quicker in a small space.','One against one on the wing or in futsal, when the defender is standing still in front of you and waiting.','Do not use it when you are sprinting or the defender is running beside you. At speed the outside touch runs away from you and you cannot snap it back. Use an inside cut there.']},
 mistakes:['Pushing the first touch too far. If the ball rolls away you cannot reach round it. Move it only a little, about half a step.','Two separate touches with a stop in between. The elastico is one movement: out and back in, like a snake, with no pause.','A floppy or stiff ankle. Keep the ankle firm but loose, so the foot can turn quickly from the outside to the inside.','Not selling it. If only the foot moves, the defender stays put. Let your hips and shoulders go the way of the first touch.','Using two feet. Both touches are made by the same foot: the outside pushes the ball out and the inside of that foot brings it back. If your other foot takes the second touch, it is a different move.','Trying it at full speed in a game first. Do it standing still, then walking, then jogging, and only use it in games once it feels easy.'],
 drill:{name:'Snake touches',setup:'One ball each and a cone as the defender in the middle, with a cone gate up and to one side of it. Start 10 yards from the cone.',
  steps:['Standing still, do slow elastico touches: out with the outside, back in with the inside. Ten with each foot.','Walk the ball to the cone and do an elastico: push it out toward one side of the cone, then snap it back and go round the other side.','Dribble through the gate on that side, then jog back to the start.','When it feels smooth, jog at the cone. Do five with each foot, going both ways.'],
  coach:'Listen to the touches. When the two touches sound almost like one, the ankle is loose and the move is quick enough for a game.',
  map:{cones:[[96,40],[136,40]],defenders:[[150,104]],player:[150,204],ball:[150,190],
   paths:[{d:'M150 186 L150 146',kind:'dribble'},{d:'M150 146 L182 134',kind:'fake'},{d:'M176 134 C158 132 128 128 120 112 L116 56',kind:'move',head:'M109 68 L116 54 L123 68'}],
   labels:[{x:166,y:108,t:'Cone defender',big:true},{x:144,y:44,t:'Gate',big:true},{x:166,y:208,t:'Start',big:true},{x:192,y:154,t:'Out with the outside,'},{x:192,y:170,t:'back with the inside'}],
   alt:'Drill set-up: a cone defender in the middle and a cone gate up and to one side. The player dribbles up, pushes the ball out with the outside of the foot, snaps it back with the inside and dribbles round the other side of the cone and through the gate.'}},
 history:['The elastico was invented by Sérgio Echigo, a Brazilian-Japanese player. Roberto Rivellino learned it from Echigo in 1964, when they were teammates in the Corinthians youth team in Brazil. Rivellino later said that he had perfected it.','Rivellino showed the move to the whole world at the 1970 World Cup. In the late 1990s and the 2000s, Romário, Ronaldo and Ronaldinho made it popular again. In parts of Africa it is called the Gaúcho, after Ronaldinho.'],
 sources:[{name:'Wikipedia: Flip flap (association football)',url:'https://en.wikipedia.org/wiki/Flip_flap_(association_football)'}],
 links:[
  {path:'/learn/soccer-skill-moves/body-feint',name:'How to do the body feint',line:'A beginner fake to learn first: the body sells it, the ball stays still.'},
  {path:'/learn/soccer-skill-moves/inside-cut',name:'How to do the inside cut',line:'The inside touch of the elastico, as a beginner move on its own.'},
  {path:'/learn/soccer-drills/toe-taps-and-foundations',name:'Toe taps and foundations',line:'Quick touches that make your ankles soft.'},
  {path:'/learn/soccer-drills/one-v-one-two-goals',name:'One v one to two goals',line:'A game to try the elastico against a real defender.'},
  {path:'/learn/soccer-terms/weak-foot',name:'What is the weak foot?',line:'Practise the elastico with both feet.'},
 ],
 play:{line:'On Futbol Island the island’s players use the elastico in futsal matches, when they take on a defender who is square on.',
  where:'Join a live futsal game on one of the island’s courts and watch the player on the ball when a defender stands in front of them: out with the outside, back with the inside, and away.'},
 poster:{src:'/moves/elastico/poster.webp',width:1280,height:800,alt:'A bean player snaps the ball back with the inside of the foot in an elastico'},
};
export const MOVE_PAGES:readonly MovePage[]=[cruyff,stepOver,dragBack,insideCut,bodyFeint,scissors,fakeShot,nutmeg,outsideCut,croqueta,roulette,elastico,...AIR_MOVE_PAGES].sort((a,b)=>MOVE_CATALOG.findIndex(m=>m.slug===a.slug)-MOVE_CATALOG.findIndex(m=>m.slug===b.slug));
for(const p of MOVE_PAGES){const c=catalogMove(p.slug);if(!c||c.move!==p.move||c.solo!==p.solo||(!p.move&&!p.solo))throw new Error(`lib/site/skillMovePages.ts: ${p.slug} is not in MOVE_CATALOG with move ${p.move}`);}
export const movePageBySlug=(slug:string)=>MOVE_PAGES.find(m=>m.slug===slug);
export const movePath=(slug:string)=>`${MOVES_HUB_PATH}/${slug}`;
/** Every path of the library (hub first), for the sitemap switch and the noindex list. */
export const MOVE_SITE_PATHS:readonly string[]=[MOVES_HUB_PATH,...MOVE_PAGES.map(p=>p.path)];
/** The catalog moves that have a page (what the hub, the Library count and search show). */
export const builtMoves=()=>MOVE_CATALOG.filter(c=>MOVE_PAGES.some(p=>p.slug===c.slug));
/** The hub card still (480 x 360) of a built move. */
export const moveCardImage=(slug:string)=>`/moves/${slug}/card.webp`;
/** The move's teaching steps (the viewer's step list) with their still pictures. */
export function moveSteps(page:MovePage):(SkillStep&{img:string})[]{
 const steps=(page.solo?SOLO_SKILLS[page.solo].rep.steps:page.move?SKILL_MOVES[page.move].steps:undefined)??[];
 return steps.map((x,i)=>({...x,img:`/moves/${page.slug}/step-${i+1}.webp`}));
}
/** The moves the site LISTS and links (Dec 5 2026): once any move is public, only the public ones (hub, Library card, search,
 *  llms.txt, the feed, prev / next and "more like this"); before that (preview) every built move, as the hub always did. */
export const listedMoves=()=>hubPublic()?builtMoves().filter(c=>movePublic(c.slug)):builtMoves();
/** A path a page may link to: anything outside the library, or a library page that is listed (no link from a public page to a
 *  hidden move). */
export const moveLinkOk=(path:string)=>!path.startsWith(MOVES_HUB_PATH+'/')||listedMoves().some(c=>movePath(c.slug)===path);
/** The hub's own words (English; Spanish lead and meta in lib/i18n/es/skillMoves.ts). */
export const MOVES_HUB_EN={
 title:'Soccer Skill Moves for Kids: Step by Step',
 desc:'Soccer skill moves for kids aged 7 to 12: feints, cuts and la croqueta step by step, with a slow-motion 3D player, common mistakes and a drill for each.',
 h1:'Soccer skill moves for kids',
 lead:'A skill move is a way of moving the ball and your body to get past a defender: a turn, a feint or a cut. Each move here has its steps, a 3D player you can slow down and turn, the common mistakes and a drill to practise it.',
};
/** Previous / next in teaching order (none past the ends), and up to 3 more moves of the same group, then of the same level.
 *  A public move's neighbours are public moves only; a hidden page (reached by URL) keeps the whole built list. */
export function moveNeighbours(slug:string):{prev?:CatalogMove;next?:CatalogMove;like:CatalogMove[]}{
 const b=listedMoves().some(c=>c.slug===slug)?listedMoves():builtMoves(),i=b.findIndex(c=>c.slug===slug),me=b[i];if(i<0)return {like:[]};
 const others=b.filter(c=>c.slug!==slug);
 const like=[...others.filter(c=>c.group===me.group),...others.filter(c=>c.group!==me.group&&c.level===me.level)].slice(0,3);
 return {prev:b[i-1],next:b[i+1],like};
}
