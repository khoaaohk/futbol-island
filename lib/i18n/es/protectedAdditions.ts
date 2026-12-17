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

 /* Dec 17 2026 (SEO batch 1; ~/Desktop/SEO/drafts-2026-12-17/02-es-false-nine.md; review Jan 2): a quick answer under the opening,
  * "Falsos 9 famosos" and two more FAQ. Facts, two sources each: Sindelar as a 1930s forerunner (Irish Times "Austria's forgotten
  * Wunderteam"; Wikipedia "Matthias Sindelar"); Firmino's false 9 for Klopp's Liverpool, dropping deep and leading the press so
  * Salah and Mané ran in behind (FourFourTwo, Michael Cox; Sky Sports); Messi 73 goals in 2011-12 (FC Barcelona; The Analyst).
  * Hidegkuti and Messi 2009 were already on the page (Jonathan Wilson, Inverting the Pyramid). The date moves to Dec 17 (sitemap);
  * the Dec 5 and Dec 17 blocks are both listed in tests/seo-protected-pages.cjs APPROVED_ADDITIONS. */
 '/es/learn/soccer-terms/false-nine':{date:'2026-12-17',
  top:[{id:'falso-9-respuesta-corta',title:'Qué es un falso 9, en una frase',
   intro:'Un falso 9 es un delantero centro que no se queda arriba: baja al mediocampo a recibir, arrastra a un central y deja espacio para que entren los extremos o los volantes.',
   head:['Si el central…','Entonces…'],
   rows:[['lo sigue al mediocampo','queda un hueco en la defensa para un compañero que corre'],['se queda atrás','el falso 9 recibe solo, gira y encara a la defensa']]}],
  sections:[{id:'falso-9-o-mediapunta',title:'Falso 9, nueve clásico y mediapunta: no son lo mismo',
   intro:'Los tres juegan cerca del arco rival, por eso se confunden. La diferencia está en dónde empiezan y hacia dónde se mueven.',
   head:['','Nueve clásico','Falso 9','Mediapunta (el 10)'],
   rows:[['Dónde empieza','Arriba, entre los dos centrales','Arriba, en el puesto del 9','Detrás del delantero, entre líneas'],
    ['Hacia dónde se mueve','Hacia el arco y a la espalda de los defensas','Hacia atrás, al mediocampo, a buscar el balón','Por todo el frente, para dar el último pase'],
    ['Quién llega al área','Él mismo, es el delantero fijo','Los extremos o un volante tienen que llegar al área','Llega desde atrás, detrás del delantero']],
   paras:['Cómo se defiende contra un falso 9: los dos centrales hablan antes del partido. Si el 9 baja, uno lo acompaña unos metros y el otro se queda cerca del compañero que cubre, para no dejar un hueco a su espalda. El mediocampista defensivo también ayuda, porque el falso 9 baja justo a su zona.',
    'Un ejemplo en fútbol 7: el equipo juega 2-3-1 y el delantero es el más técnico, pero no el más rápido. Cuando baja a recibir, los dos volantes de banda corren hacia el área. Si el central rival lo sigue, uno de ellos queda solo delante del arquero.'],
   links:[{path:'/es/learn/soccer-positions/attacking-midfielder',name:'Mediapunta: qué hace'},{path:'/es/learn/soccer-positions/striker',name:'Delantero centro: qué hace'},{path:'/es/learn/soccer-positions/center-back',name:'Defensa central: qué hace'}]},
   {id:'falsos-9-famosos',title:'Falsos 9 famosos: de Sindelar a Firmino',
    intro:'La idea no tiene un solo inventor. Estos son los ejemplos que más se citan.',
    head:['Quién','Equipo y época','Qué hacía'],
    rows:[['Matthias Sindelar','Austria, años 30','Era el delantero centro, pero bajaba a combinar con los volantes. Hoy se le cita como un precursor del falso 9.'],
     ['Nándor Hidegkuti','Hungría, 1953','Llevaba el 9 y jugaba retrasado. En el 6-3 a Inglaterra en Wembley, los centrales ingleses no sabían a quién marcar.'],
     ['Lionel Messi','Barcelona de Guardiola, desde 2009','Empezaba en el centro del ataque y bajaba al mediocampo, y los extremos entraban al espacio que dejaban los centrales.'],
     ['Roberto Firmino','Liverpool de Klopp','Bajaba a combinar y era el primero en presionar, para que Salah y Mané atacaran a la espalda de la defensa.']],
    paras:['Qué tienen en común: buen primer toque, mirar antes de recibir y pases para los compañeros que corren. No hace falta ser el más rápido.']}],
  faq:[{q:'¿Qué diferencia hay entre un falso 9 y un mediapunta?',a:'El falso 9 empieza como delantero centro y baja al mediocampo. El mediapunta ya empieza detrás del delantero. Con un falso 9 el equipo juega sin nueve fijo; con un mediapunta sigue teniendo un delantero arriba.'},
   {q:'¿Cómo se defiende contra un falso 9?',a:'Los centrales se reparten el trabajo: uno lo sigue unos metros cuando baja y el otro cubre el espacio de atrás. El mediocampista defensivo ayuda a cerrarle el paso para que no gire de cara al arco.'},
   {q:'¿Un niño puede jugar de falso 9?',a:'Sí. En fútbol 7 o fútbol 9 sirve para un delantero que toca bien y ve el juego, siempre que los compañeros de banda aprendan a correr al espacio que deja.'},
   {q:'¿Quién inventó el falso 9?',a:'Nadie en particular: la idea fue apareciendo. Al austriaco Matthias Sindelar, en los años 30, se le cita como un precursor, y el húngaro Nándor Hidegkuti la hizo famosa en 1953.'},
   {q:'¿Un falso 9 marca goles?',a:'Sí, aunque su trabajo principal es crear espacio y dar pases. Messi jugaba muchas veces de falso 9 en el Barcelona y en la temporada 2011-12 marcó 73 goles en todas las competiciones.'}]},
 /* Dec 17 2026 (SEO batch 1; drafts-2026-12-17/04-es-extra-time.md; review Jan 2): in Latin America "tiempo extra" also means
  * added time ("cuánto tiempo se agrega"), so the quick answer gives both meanings, each with its page. Facts: IFAB Law 7 (additional
  * time decided by the referee, the minimum shown at the end of each half) and Law 10 (extra time: two periods of no more than 15
  * minutes; then kicks from the penalty mark). */
 '/es/learn/soccer-terms/extra-time':{date:'2026-12-17',
  top:[{id:'tiempo-extra-o-anadido',title:'¿Tiempo extra o tiempo añadido? Las dos respuestas',
   intro:'En muchos países se dice “tiempo extra” para dos cosas distintas. Esta es la respuesta corta para cada una.',
   head:['Si buscas…','Qué es','Cuánto dura'],
   rows:[['La prórroga','Dos tiempos más cuando un partido que necesita un ganador termina empatado','Dos periodos de hasta 15 minutos: hasta 30 minutos en total'],
    ['El tiempo añadido (de reposición o de descuento)','Los minutos que el árbitro suma al final de cada tiempo por cambios, lesiones, el VAR y otras demoras','No hay un número fijo: lo decide el árbitro, y al final de cada tiempo se muestra el mínimo que se va a jugar']],
   paras:['¿Cuántos tiempos extras hay? En la prórroga, dos. Si después sigue el empate, el partido se decide por penales.'],
   links:[{path:'/es/learn/soccer-terms/stoppage-time',name:'Tiempo añadido: quién lo decide y cuánto se agrega'},{path:'/es/learn/soccer-rules/substitutions-and-game-length',name:'Cuánto dura un partido de fútbol'}]}],
  sections:[],faq:[]},

 /* Dec 17 2026 (SEO batch 1; review Jan 2): "qué es una asistencia" / "qué son las asistencias". Plain meaning only: the Laws of the
  * Game do not define an assist (said on the page); what counts is hedged, as stats keepers differ. */
 '/es/learn/soccer-terms/assist':{date:'2026-12-17',
  top:[{id:'asistencia-respuesta-corta',title:'Qué es una asistencia, en una frase',
   intro:'Una asistencia es el último pase antes de un gol: si un compañero recibe tu pase y marca, la asistencia es tuya.',
   head:['¿Cuenta como asistencia?','Respuesta'],
   rows:[['Un centro que un compañero cabecea a gol','Sí'],['Un pase y el compañero regatea a un rival y marca','Normalmente sí: tu pase fue el último antes del gol'],['Un pase que toca claramente a un rival antes de llegar','Normalmente no'],['El pase anterior al último pase','No: solo cuenta el último']]}],
  sections:[],
  faq:[{q:'¿Qué son las asistencias en el fútbol?',a:'Son los pases de gol que se cuentan en las estadísticas de un jugador: cada vez que su último pase termina en gol de un compañero, suma una asistencia.'},
   {q:'¿Puede haber dos asistencias en un mismo gol?',a:'Por lo general se anota una sola, la del último pase. Las Reglas de Juego no hablan de asistencias: las cuentan las ligas y quienes llevan las estadísticas.'}]},
};
