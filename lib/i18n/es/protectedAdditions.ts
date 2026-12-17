/**
 * Spanish ADDITIONS ONLY (owner decision, Dec 5 2026) for the two Spanish pages that lost their main query: the red card and the
 * false nine. Own Spanish text, not a translation of the English blocks (lib/site/protectedAdditions.ts). Rendered below the
 * page's existing sections and after its existing FAQ, inside `data-added` (tests/seo-protected-pages.cjs APPROVED_ADDITIONS).
 * Facts: IFAB Reglas de Juego (Regla 3, Regla 5, Regla 12, protocolo VAR); the formations drawn on this site. No statistics, no quotes.
 */
import type {RuleExtra} from '@/lib/site/rules';

type AddedFaq={q:string;a:string};
export const ADDED_ES:Record<string,{date:string;top?:readonly RuleExtra[];sections:readonly RuleExtra[];faq:readonly AddedFaq[]}>={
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

 '/es/learn/soccer-terms/false-nine':{date:'2026-12-05',
  sections:[{id:'falso-9-o-mediapunta',title:'Falso 9, nueve clásico y mediapunta: no son lo mismo',
   intro:'Los tres juegan cerca del arco rival, por eso se confunden. La diferencia está en dónde empiezan y hacia dónde se mueven.',
   head:['','Nueve clásico','Falso 9','Mediapunta (el 10)'],
   rows:[['Dónde empieza','Arriba, entre los dos centrales','Arriba, en el puesto del 9','Detrás del delantero, entre líneas'],
    ['Hacia dónde se mueve','Hacia el arco y a la espalda de los defensas','Hacia atrás, al mediocampo, a buscar el balón','Por todo el frente, para dar el último pase'],
    ['Quién llega al área','Él mismo, es el delantero fijo','Los extremos o un volante tienen que llegar al área','Llega desde atrás, detrás del delantero']],
   paras:['Cómo se defiende contra un falso 9: los dos centrales hablan antes del partido. Si el 9 baja, uno lo acompaña unos metros y el otro se queda cerca del compañero que cubre, para no dejar un hueco a su espalda. El mediocampista defensivo también ayuda, porque el falso 9 baja justo a su zona.',
    'Un ejemplo en fútbol 7: el equipo juega 2-3-1 y el delantero es el más técnico, pero no el más rápido. Cuando baja a recibir, los dos volantes de banda corren hacia el área. Si el central rival lo sigue, uno de ellos queda solo delante del arquero.'],
   links:[{path:'/es/learn/soccer-positions/attacking-midfielder',name:'Mediapunta: qué hace'},{path:'/es/learn/soccer-positions/striker',name:'Delantero centro: qué hace'},{path:'/es/learn/soccer-positions/center-back',name:'Defensa central: qué hace'}]}],
  faq:[{q:'¿Qué diferencia hay entre un falso 9 y un mediapunta?',a:'El falso 9 empieza como delantero centro y baja al mediocampo. El mediapunta ya empieza detrás del delantero. Con un falso 9 el equipo juega sin nueve fijo; con un mediapunta sigue teniendo un delantero arriba.'},
   {q:'¿Cómo se defiende contra un falso 9?',a:'Los centrales se reparten el trabajo: uno lo sigue unos metros cuando baja y el otro cubre el espacio de atrás. El mediocampista defensivo ayuda a cerrarle el paso para que no gire de cara al arco.'},
   {q:'¿Un niño puede jugar de falso 9?',a:'Sí. En fútbol 7 o fútbol 9 sirve para un delantero que toca bien y ve el juego, siempre que los compañeros de banda aprendan a correr al espacio que deja.'}]},
};
