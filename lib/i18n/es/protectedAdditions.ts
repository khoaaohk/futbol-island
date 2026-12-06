/**
 * Spanish ADDITIONS ONLY (owner decision, Dec 5 2026) for the two Spanish pages that lost their main query: the red card and the
 * false nine. Own Spanish text, not a translation of the English blocks (lib/site/protectedAdditions.ts). Rendered below the
 * page's existing sections and after its existing FAQ, inside `data-added` (tests/seo-protected-pages.cjs APPROVED_ADDITIONS).
 * Facts: IFAB Reglas de Juego (Regla 3, Regla 5, Regla 12, protocolo VAR); the formations drawn on this site. No statistics, no quotes.
 */
import type {RuleExtra} from '@/lib/site/rules';

type AddedFaq={q:string;a:string};
export const ADDED_ES:Record<string,{date:string;sections:readonly RuleExtra[];faq:readonly AddedFaq[]}>={
 '/es/learn/soccer-terms/red-card':{date:'2026-12-05',
  sections:[{id:'roja-directa-o-doble-amarilla',title:'Roja directa o doble amarilla: en qué se diferencian',
   intro:'En el fútbol de habla hispana se oye mucho “roja directa” y “doble amarilla”. Las dos terminan igual, con el jugador expulsado, pero no llegan por el mismo camino.',
   head:['','Roja directa','Doble amarilla'],
   rows:[['Cómo llega','El árbitro saca la roja de una vez, sin amarilla antes.','El jugador ya tenía una amarilla y ve la segunda en el mismo partido. El árbitro muestra la amarilla y enseguida la roja.'],
    ['Por qué','Una falta grave: juego brusco grave, conducta violenta, escupir, insultar, o cortar con la mano o con una falta una ocasión clara de gol.','Dos faltas o conductas que solo merecían amonestación, como protestar o cortar un ataque prometedor.'],
    ['En el partido','Expulsado. El equipo sigue con uno menos.','Expulsado. El equipo sigue con uno menos.'],
    ['Después','La liga o el torneo decide cuántos partidos se pierde; una falta grave puede costar varios.','La liga o el torneo decide; lo común es perderse al menos el partido siguiente.']],
   paras:['Un ejemplo de partido: un lateral recibe amarilla en el minuto 20 por agarrar de la camiseta a un extremo. En el minuto 70 vuelve a frenar al mismo extremo con un empujón. El árbitro le muestra la segunda amarilla y luego la roja. No fue una falta violenta, pero dos amonestaciones en un partido valen una expulsión.',
    'Las tarjetas se usaron por primera vez en el Mundial de México 1970. La idea era que todos, jugadores y público, entendieran la decisión del árbitro sin importar el idioma.'],
   links:[{path:'/es/learn/soccer-rules/yellow-and-red-cards',name:'Tarjetas amarillas y rojas: el reglamento completo'},{path:'/es/learn/soccer-terms/yellow-card',name:'Tarjeta amarilla'}],
   note:'Fuente: IFAB, Reglas de Juego, Regla 3 (Los jugadores) y Regla 12 (Faltas e incorrecciones). Cada liga fija sus propias suspensiones.'}],
  faq:[{q:'¿Qué es una roja directa?',a:'Es la tarjeta roja que el árbitro muestra sin amarilla previa, por una falta grave como una entrada que pone en peligro al rival o una mano que evita un gol. El jugador sale y el equipo sigue con uno menos.'},
   {q:'¿El VAR puede sacar una tarjeta roja?',a:'No la saca el VAR: avisa al árbitro si cree que hubo un error claro en una posible roja directa, y el árbitro decide, muchas veces después de ver la repetición. La segunda amarilla no se revisa con el VAR.'},
   {q:'¿Puede ver la roja un suplente o el entrenador?',a:'Sí. Un suplente expulsado ya no puede entrar, aunque su equipo sigue con once en la cancha. Un entrenador expulsado tiene que dejar el banco y la zona técnica.'}]},

};
