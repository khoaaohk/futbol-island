import {GAMES_HERO_PHONE} from './gameMedia';
import {cardShot} from './gamePlay';
import {gameById,isGameListed,ALL_GAME_PAGES,type GameId} from './games';
import {esGame} from '../i18n/es/games';
import {playLessonHref} from './playLinks';
import {PLAY_PATH} from './seo';
/**
 * The game card on the term pages (SEO, Dec 1 2026; the owner's goal is traffic to the game). Under the answer, in place of the
 * small "Try it in the game" link: the arcade game that trains the same idea, a picture of it, one line, a Play button.
 * Which game, in order (first match wins):
 *  1. TERM_GAME_LINES: the 22 term pages with the most Google impressions (Nov 9-29 2026), game and line written by hand, EN + ES;
 *  2. RULE_GAMES: the Dec 1 analysis's mapping (volley / half-volley / weak foot -> Keepy-Uppy Beat; free kick, chip, wall ->
 *     Flick It; through ball, 2v1, give-and-go -> Pass Puzzles; dribble, step-over, nutmeg -> Breakaway Run; positions -> Squad Snake);
 *  3. a game whose own page names the term among its guides (lib/site/games.ts `guides`);
 *  4. Futbol Island itself: the term's lesson on the island (/play?go=lesson:…), else /play.
 * Every term page gets a card; a new term page gets one with no edit here. Only games with an arcade machine (isGameListed).
 * The button opens the game (/arcade?game=<id>, nofollow like every deep link); the game's name links its /games page.
 */
export type TermGameCard={kind:'game'|'island';id:GameId|'island';name:string;href:string;page?:string;line:string;button:string;
 img:{src:string;w:number;h:number;alt:string}};
type Line={game?:GameId;en:string;es:string};
export const TERM_GAME_LINES:Readonly<Record<string,Line>>={
 'red-card':{en:'',es:''},'yellow-card':{en:'',es:''},'extra-time':{en:'',es:''},'stoppage-time':{en:'',es:''},
 'own-goal':{game:'airhockey',en:'Guard your goal in Air Futbol, where angles and rebounds decide who scores.',es:'Defiende tu portería en Air Futbol, donde los ángulos y los rebotes deciden quién marca.'},
 'goal-area':{game:'airhockey',en:'Stay between the ball and your goal in Air Futbol: the goalkeeper’s job in a fast arcade game.',es:'Quédate entre el balón y tu portería en Air Futbol: el trabajo del arquero en un juego rápido.'},
 'clearance':{game:'airhockey',en:'Knock the ball away from your goal in Air Futbol, a fast arcade game with two goals.',es:'Aleja el balón de tu portería en Air Futbol, un juego rápido con dos porterías.'},
 'cutback':{game:'puzzle',en:'Find the open passing lane, like a cutback from the goal line, in Pass Puzzles.',es:'Encuentra la línea de pase libre, como un pase atrás desde la línea de fondo, en Pass Puzzles.'},
 'jockeying':{game:'lineup',en:'Jockeying is patient defending. Line Up! trains the same patience: close the gaps in a line.',es:'Temporizar es defender con paciencia. Line Up! entrena lo mismo: cerrar los huecos de una línea.'},
 'weak-foot':{game:'keepyuppy',en:'Keepy-Uppy Beat has a left-foot pad and a right-foot pad: keep the ball up with both feet.',es:'Keepy-Uppy Beat tiene una zona para el pie izquierdo y otra para el derecho: haz dominadas con los dos.'},
 'possession':{game:'puzzle',en:'Keep the ball by finding the free teammate in Pass Puzzles.',es:'Conserva el balón encontrando al compañero libre en Pass Puzzles.'},
 'through-ball':{game:'puzzle',en:'Thread the pass into the space behind the defence in Pass Puzzles.',es:'Mete el pase al espacio detrás de la defensa en Pass Puzzles.'},
 'false-nine':{game:'snake',en:'Learn where every number plays in Squad Snake, the positions game.',es:'Aprende dónde juega cada número en Squad Snake, el juego de las posiciones.'},
 'pivot':{game:'snake',en:'Learn where each player stands in a formation in Squad Snake.',es:'Aprende dónde se coloca cada jugador en una formación en Squad Snake.'},
 'far-post':{game:'flickit',en:'Aim for the corners of the goal in Flick It, the free-kick game.',es:'Apunta a las esquinas de la portería en Flick It, el juego de tiros libres.'},
 'near-post':{game:'flickit',en:'Aim for the corners of the goal in Flick It, the free-kick game.',es:'Apunta a las esquinas de la portería en Flick It, el juego de tiros libres.'},
 'half-volley':{game:'keepyuppy',en:'Time your touch as the ball drops in Keepy-Uppy Beat, a juggling game played to music.',es:'Calcula el toque cuando cae el balón en Keepy-Uppy Beat, un juego de dominadas con música.'},
 'shielding':{game:'runner',en:'Keep the ball away from tacklers in Breakaway Run.',es:'Protege el balón de las entradas en Breakaway Run.'},
 'dummy':{game:'puzzle',en:'Let the ball run to the free teammate: spot the open lane in Pass Puzzles.',es:'Deja pasar el balón al compañero libre: busca la línea abierta en Pass Puzzles.'},
 'hat-trick':{game:'ballblaster',en:'Score again and again in Ball Blaster, the shooting game.',es:'Marca una y otra vez en Ball Blaster, el juego de tiros.'},
 'types-of-dribbling':{game:'runner',en:'Dribble past tackles down three lanes in Breakaway Run.',es:'Regatea entradas por tres carriles en Breakaway Run.'},
 'two-v-one':{game:'puzzle',en:'Draw the defender and pass to the free player in Pass Puzzles.',es:'Atrae al defensor y pasa al compañero libre en Pass Puzzles.'},
};
/** The terms of the top 20 (by impressions) whose game was written by hand: the card's coverage check reads it. */
export const TOP_TERM_SLUGS=Object.keys(TERM_GAME_LINES);
export const RULE_GAMES:Readonly<Record<string,GameId>>={
 volley:'keepyuppy','half-volley':'keepyuppy','weak-foot':'keepyuppy',
 'free-kick-wall':'flickit',chip:'flickit','set-piece':'flickit',
 'through-ball':'puzzle','two-v-one':'puzzle','give-and-go':'puzzle',
 dribble:'runner','step-over':'runner',nutmeg:'runner',
 'false-nine':'snake','box-to-box':'snake','sweeper-keeper':'snake',
};
const T='/learn/soccer-terms/';
const lowerFirst=(s:string)=>s.charAt(0).toLowerCase()+s.slice(1);
function pick(slug:string):GameId|undefined{
 const hand=TERM_GAME_LINES[slug];if(hand)return hand.game&&isGameListed(hand.game)?hand.game:undefined;
 const rule=RULE_GAMES[slug];if(rule&&isGameListed(rule))return rule;
 return ALL_GAME_PAGES.find(g=>isGameListed(g.id)&&g.guides.some(x=>x.path===T+slug))?.id;
}
import {isProtected} from './protectedPages';
/** undefined on a protected page (lib/site/protectedPages.ts): the page keeps its onward row. */
export function termGameCard(slug:string,lang:'en'|'es',lesson?:{id:string}|null):TermGameCard|undefined{
 if(isProtected((lang==='es'?'/es':'')+T+slug))return undefined;
 const id=pick(slug),es=lang==='es',hand=TERM_GAME_LINES[slug];
 if(id){const g=gameById(id),ge=esGame(id),shot=cardShot(g);
  const line=hand?.game?(es?hand.es:hand.en):es?`${ge.name}: ${lowerFirst(ge.skill)}. Gratis, en el navegador.`:`${g.name}: ${lowerFirst(g.skill)}. Free, in your browser.`;
  return {kind:'game',id,name:es?ge.name:g.name,href:g.play,page:(es?'/es':'')+g.path,line,button:es?`Jugar a ${ge.name} gratis`:`Play ${g.name} free`,
   img:{src:shot.full,w:shot.w,h:shot.h,alt:es?`Captura de ${ge.name} en un celular`:shot.alt}};}
 return {kind:'island',id:'island',name:'Futbol Island',href:lesson?playLessonHref(lesson.id):PLAY_PATH,
  line:es?'Un juego de fútbol en 3D gratis para niños: lecciones en la cancha, partidos y un arcade.':'A free 3D football game for kids: lessons on the pitch, matches and an arcade.',
  button:es?'Jugar a Futbol Island gratis':'Play Futbol Island free',img:{src:GAMES_HERO_PHONE.src,w:GAMES_HERO_PHONE.w,h:GAMES_HERO_PHONE.h,alt:es?'Futbol Island en un celular: un partido 7v7 en la isla':GAMES_HERO_PHONE.alt}};
}
