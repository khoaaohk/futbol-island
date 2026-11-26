import {SKILL_MOVES,type SkillMove,type SkillStep} from '../graphics/skillMoves';
import {MOVES_HUB_PATH} from './skillMovesPublic';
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
export type MoveGroupId='turns'|'feints'|'cuts'|'mastery'|'tricks'|'finishing';
export const MOVE_LEVELS:readonly {id:MoveLevel;en:string;es:string;line:readonly [string,string]}[]=[
 {id:'beginner',en:'Beginner',es:'Principiante',line:['The first moves to learn. Simple footwork that works in every game.','Los primeros movimientos. Pasos sencillos que sirven en cualquier partido.']},
 {id:'intermediate',en:'Intermediate',es:'Intermedio',line:['Once the beginner moves are easy at speed. More touches, better timing.','Cuando los de principiante salen rápido. Más toques y mejor momento.']},
 {id:'advanced',en:'Advanced',es:'Avanzado',line:['Quick feet and lots of practice. Learn them slowly first.','Pies rápidos y mucha práctica. Apréndelos primero despacio.']}];
export const MOVE_GROUPS:readonly {id:MoveGroupId;en:string;es:string;line:readonly [string,string]}[]=[
 {id:'turns',en:'Turns',es:'Giros',line:['Change direction and leave the defender facing the wrong way.','Cambia de dirección y deja al defensa mirando hacia el otro lado.']},
 {id:'feints',en:'Feints',es:'Fintas',line:['Fool the defender with your body or a fake touch, then go the other way.','Engaña al defensa con el cuerpo o un toque falso y sal por el otro lado.']},
 {id:'cuts',en:'Cuts',es:'Recortes',line:['One sharp touch across the defender to find space.','Un toque seco por delante del defensa para encontrar espacio.']},
 {id:'mastery',en:'Ball mastery',es:'Dominio del balón',line:['Keep the ball close and move it from foot to foot under pressure.','Lleva el balón pegado y pásalo de un pie al otro con presión.']},
 {id:'tricks',en:'Tricks',es:'Trucos',line:['Moves for the right moment, when the defender gives you the chance.','Movimientos para el momento justo, cuando el defensa te da la ocasión.']},
 {id:'finishing',en:'Finishing',es:'Definición',line:['Ways to strike the ball at goal.','Maneras de pegarle al balón hacia la portería.']}];
/** Queue status (for the authoring guide): built = has a page; next / later = keyframes exist; rig = needs new keyframes first. */
export type CatalogMove={slug:string;move:SkillMove|null;name:string;es:string;level:MoveLevel;group:MoveGroupId;use:readonly [string,string];status:'built'|'next'|'later'|'rig';note?:string};
export const MOVE_CATALOG:readonly CatalogMove[]=[
 {slug:'cruyff-turn',move:'cruyffTurn',name:'Cruyff turn',es:'Giro de Cruyff',level:'beginner',group:'turns',status:'built',
  use:['a defender is about to block your pass or cross.','un defensa está a punto de taparte el pase o el centro.']},
 {slug:'step-over',move:'stepover',name:'Step-over',es:'Bicicleta',level:'beginner',group:'feints',status:'next',
  use:['a defender stands square in front of you, waiting.','un defensa te espera de frente, quieto.']},
 {slug:'drag-back',move:'dragBack',name:'Drag-back',es:'Arrastre hacia atrás',level:'beginner',group:'turns',status:'next',
  use:['a defender blocks the way and you need to go back.','un defensa te cierra el camino y tienes que volver.']},
 {slug:'inside-cut',move:'insideCut',name:'Inside cut',es:'Recorte hacia dentro',level:'beginner',group:'cuts',status:'next',
  use:['a defender runs beside you and the middle is open.','un defensa corre a tu lado y el centro está libre.']},
 {slug:'body-feint',move:'bodyFeint',name:'Body feint',es:'Finta de cuerpo',level:'beginner',group:'feints',status:'next',
  use:['a defender waits for you to pick a side.','un defensa espera a ver por qué lado sales.']},
 {slug:'scissors',move:'scissors',name:'Scissors',es:'Tijera',level:'intermediate',group:'feints',status:'next',
  use:['you run at a defender who is backing off.','corres hacia un defensa que va retrocediendo.']},
 {slug:'fake-shot',move:'fakeShot',name:'Fake shot',es:'Amague de tiro',level:'intermediate',group:'feints',status:'later',
  use:['you are near goal and a defender dives in to block.','estás cerca del arco y un defensa se tira a tapar.']},
 {slug:'nutmeg',move:'nutmeg',name:'Nutmeg',es:'Caño',level:'intermediate',group:'tricks',status:'later',
  use:['a defender opens their legs as they reach for the ball.','un defensa abre las piernas al ir por el balón.']},
 {slug:'croqueta',move:'croqueta',name:'La croqueta',es:'La croqueta',level:'intermediate',group:'mastery',status:'later',note:'history needs a citable source (Laudrup "first")',
  use:['two defenders close the gap in front of you.','dos defensas cierran el hueco delante de ti.']},
 {slug:'roulette',move:'roulette',name:'Roulette',es:'Ruleta',level:'advanced',group:'turns',status:'later',
  use:['a defender presses you close from the front.','un defensa te presiona de cerca por delante.']},
 {slug:'elastico',move:'elastico',name:'Elastico',es:'Elástica',level:'advanced',group:'tricks',status:'later',note:'history needs a citable source (Echigo / Rivelino)',
  use:['a defender leans one way and you want the other.','un defensa se inclina hacia un lado y tú quieres el otro.']},
 {slug:'outside-cut',move:'outsideCut',name:'Outside cut',es:'Recorte hacia fuera',level:'intermediate',group:'cuts',status:'later',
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
  use:['you have no time to set up a shot.','no tienes tiempo para preparar el tiro.']}];
export const catalogMove=(slug:string)=>MOVE_CATALOG.find(m=>m.slug===slug);

/** The drill's set-up picture as data (a 300 x 220 pitch seen from above): one generic SVG draws any move's drill. */
export type DrillMap={cones:readonly (readonly [number,number])[];defenders:readonly (readonly [number,number])[];player:readonly [number,number];ball:readonly [number,number];
 paths:readonly {d:string;kind:'dribble'|'fake'|'move';head?:string}[];labels:readonly {x:number;y:number;t:string;big?:boolean}[];alt:string};
export type MovePage={
 slug:string;move:SkillMove;path:string;name:string;title:string;h1:string;desc:string;answer:string;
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
 title:'How to Do the Cruyff Turn: Soccer Skill Move for Kids, Step by Step in 3D',
 h1:'How to do the Cruyff turn',
 desc:'The Cruyff turn for kids: fake a pass, drag the ball behind your standing leg and turn away. Six steps, a 3D player you can slow down, mistakes and a drill.',
 answer:'To do a Cruyff turn, pretend you are going to pass or shoot, but instead of kicking the ball, drag it back behind your standing leg with the inside of your foot. Then spin on your standing foot and run away the other way, while the defender is still blocking the kick that never came.',
 facts:{who:'Johan Cruyff, 1974',foot:'Inside of the foot',best:'A defender blocks your pass'},
 when:{intro:'Use the Cruyff turn when a defender is in front of you, blocking the pass or cross you want to make, and you need to go back the way you came.',
  items:['You are on the wing, running at the goal line, and a defender jumps in front of your cross.','A defender is chasing you from the side and is about to block your kick. They will stretch to block it, so you turn away from them.','You are trapped near the touchline and need space to pass back to a teammate.','Do not use it with a defender right behind you: you turn straight into them. Then shield the ball or pass it.']},
 mistakes:['The fake is too small. If you do not really swing your leg as if to kick, the defender does not move and the turn does nothing.','Kicking the ball too far. Drag it a short way behind your standing leg, about one step, so you can reach it after the turn.','Standing foot too far from the ball. Plant it beside the ball, so your other foot can reach round it.','Turning slowly. As soon as the ball is behind you, spin and take your first step fast.','Looking down the whole time. Look up before the move, so you know where the defender is and where the space is.'],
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
/** The built pages, in the library's teaching order (the catalog's order). */
export const MOVE_PAGES:readonly MovePage[]=[cruyff].sort((a,b)=>MOVE_CATALOG.findIndex(m=>m.slug===a.slug)-MOVE_CATALOG.findIndex(m=>m.slug===b.slug));
for(const p of MOVE_PAGES){const c=catalogMove(p.slug);if(!c||c.move!==p.move)throw new Error(`lib/site/skillMovePages.ts: ${p.slug} is not in MOVE_CATALOG with move ${p.move}`);}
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
 const steps=SKILL_MOVES[page.move].steps??[];
 return steps.map((x,i)=>({...x,img:`/moves/${page.slug}/step-${i+1}.webp`}));
}
/** Previous / next in teaching order (none past the ends), and up to 3 more moves of the same group, then of the same level. */
export function moveNeighbours(slug:string):{prev?:CatalogMove;next?:CatalogMove;like:CatalogMove[]}{
 const b=builtMoves(),i=b.findIndex(c=>c.slug===slug),me=b[i];if(i<0)return {like:[]};
 const others=b.filter(c=>c.slug!==slug);
 const like=[...others.filter(c=>c.group===me.group),...others.filter(c=>c.group!==me.group&&c.level===me.level)].slice(0,3);
 return {prev:b[i-1],next:b[i+1],like};
}
