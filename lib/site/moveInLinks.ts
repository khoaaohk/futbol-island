/**
 * Links INTO the skill-move pages (push 17, Dec 5 2026: ten more moves went public) from the term, gap and drill pages that teach the
 * same thing. lib/site/mesh.ts withMesh APPENDS them as the last "Keep reading" group (`skill-moves`), after the page's own groups:
 * a protected page's text and existing links stay as they are (tests/seo-protected-pages.cjs ignores appended links). Only PUBLIC
 * moves are linked (lib/site/skillMovesPublic.ts movePublic): a hidden move is never linked, and a move that goes public later joins
 * here by itself. The Spanish twin of a source page links the Spanish move page (every move has one: lib/i18n/esPaths.ts).
 * Source English path -> move slugs, most fitting first (2-4 each). Not the thigh-and-chest-control drill: it sits at the 1250-word
 * cap of tests/seo-drills-plans.cjs (and its move pages already link it).
 */
import {movePublic} from './skillMovesPublic';

type MoveName={en:readonly [string,string];es:readonly [string,string]};
const N:Readonly<Record<string,MoveName>>={
 'step-over':{en:['Step-over: how to do it','Watch the move from any angle, step by step'],es:['Bicicleta: cómo hacerla','Mira el regate desde cualquier ángulo, paso a paso']},
 'body-feint':{en:['Body feint: how to do it','Dip one shoulder, go the other way'],es:['Finta de cuerpo: cómo hacerla','Baja un hombro y sal por el otro lado']},
 'cruyff-turn':{en:['Cruyff turn: how to do it','Fake the pass, drag it behind your standing leg'],es:['Giro de Cruyff: cómo hacerlo','Amaga el pase y llévalo por detrás de la pierna de apoyo']},
 'drag-back':{en:['Drag-back: how to do it','Roll the ball back with your sole and turn away'],es:['Pisada hacia atrás: cómo hacerla','Lleva el balón atrás con la planta y gira']},
 'scissors':{en:['Scissors: how to do it','Circle the ball, land across, take it the other way'],es:['Tijera: cómo hacerla','Rodea el balón, cae cruzado y sal por el otro lado']},
 'roulette':{en:['Roulette: how to do it','Spin over the ball with two sole touches'],es:['Ruleta: cómo hacerla','Gira sobre el balón con dos toques de planta']},
 'fake-shot':{en:['Fake shot: how to do it','Wind up to shoot, stop, cut across'],es:['Amague de tiro: cómo hacerlo','Arma el tiro, para y recorta']},
 'laces-keep-ups':{en:['Laces keep-ups: how to juggle','Small taps on the laces, no higher than your waist'],es:['Dominadas con el empeine','Toques pequeños con el empeine, sin pasar de la cintura']},
 'alternating-keep-ups':{en:['Alternating-feet keep-ups','One touch on each foot in turn'],es:['Dominadas alternando pies','Un toque con cada pie, por turnos']},
 'thigh-keep-ups':{en:['Thigh keep-ups: how to do them','A flat thigh and a soft bounce'],es:['Dominadas con el muslo','Muslo plano y rebote suave']},
 'foot-thigh-ladder':{en:['Foot-thigh juggling ladder','Thigh for a high ball, laces for a low one'],es:['Escalera pie-muslo','Muslo para el balón alto, empeine para el bajo']},
 'toe-bounce':{en:['Toe bounce: quick feet','Tiny touches from foot to foot, below the knee'],es:['Toques de punta','Toques pequeños de un pie al otro, bajo la rodilla']},
 'around-the-world':{en:['Around the world: the juggling trick','Circle your foot round the ball in the air'],es:['Vuelta al mundo','Rodea el balón con el pie en el aire']},
 /* Dec 6 2026 batch 3 (moves-pub3) */
 'elastico':{en:['Elastico: how to do it','Out with the outside, back with the inside'],es:['Elástica: cómo hacerla','Fuera con el exterior, dentro con el interior']},
 'toe-stall':{en:['Toe stall: stop the ball on your foot','Kill a dropping ball on your laces'],es:['Parada en el pie','Deja muerto en el empeine un balón que cae']},
 'crossover':{en:['Crossover: the juggling trick','Swing your other leg over the ball'],es:['Cruce','Pasa la otra pierna por encima del balón']},
};
const T='/learn/soccer-terms',D='/learn/soccer-drills';
export const MOVE_INLINKS:Readonly<Record<string,readonly string[]>>={
 [`${T}/dribble`]:['cruyff-turn','drag-back','scissors','roulette'],
 [`${T}/types-of-dribbling`]:['scissors','drag-back','roulette','elastico'],
 [`${T}/step-over`]:['step-over','scissors'],
 [`${T}/nutmeg`]:['drag-back','scissors'],
 [`${T}/dummy`]:['body-feint','fake-shot','scissors'],
 [`${T}/shielding`]:['drag-back','roulette','cruyff-turn'],
 [`${T}/first-touch`]:['thigh-keep-ups','laces-keep-ups','foot-thigh-ladder','toe-stall'],
 [`${T}/weak-foot`]:['alternating-keep-ups','toe-bounce','crossover'],
 [`${D}/dribbling`]:['cruyff-turn','drag-back','scissors','elastico'],
 [`${D}/first-touch`]:['laces-keep-ups','thigh-keep-ups','foot-thigh-ladder','toe-stall'],
};
const MV='/learn/soccer-skill-moves';
/** The move links for an English source path (public moves only), in English or Spanish (`esPath` turns a move path Spanish). */
export function moveInLinks(enPath:string,lang:'en'|'es',esPath:(p:string)=>string,taken:ReadonlySet<string>):{path:string;name:string;line:string}[]{
 return (MOVE_INLINKS[enPath]??[]).filter(s=>movePublic(s)&&N[s]).map(s=>{const p=`${MV}/${s}`,[name,line]=N[s][lang];return {path:lang==='en'?p:esPath(p),name,line};})
  .filter(l=>!taken.has(l.path));
}
