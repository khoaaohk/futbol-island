/**
 * The Spanish pages' own worked examples (Dec 4 2026, not-indexed pass, batch 3). Each entry is written for ONE Spanish page, in
 * Spanish, and is not a translation of an English section (the English twins have their own, or none). Keyed by the page's slug
 * (its last path segment), so scripts/gen-lastmod.cjs sees the change in that page's fingerprint only. Rendered by the existing
 * GuideParts RuleExtraSection: paragraphs or steps or a table, then 2 to 3 specific next pages (Spanish paths only).
 * SOURCES: IFAB Laws of the Game (Law 3 substitutes, Law 7 duration, Law 11 offside, Law 15 throw-in, Law 16 goal kick), U.S. Soccer
 * small-sided standards and US Youth Soccer Rule 303 (formats, game length, ball sizes, return substitutions), the FIFA Futsal Laws
 * (futsal ball), all already listed in lib/site/rules.ts and lib/site/sizes.ts; age groups from lib/site/sizes.ts (August 1 cut-off).
 */
export type ExampleEs={id:string;title:string;intro?:string;steps?:string[];head?:string[];rows?:string[][];paras?:string[];links?:{path:string;name:string}[];note?:string};
const D='/es/learn/soccer-drills/',R='/es/learn/soccer-rules/',T='/es/learn/soccer-terms/',P='/es/learn/soccer-positions/',F='/es/learn/soccer-formations/';

export const EXAMPLES_ES:Readonly<Record<string,ExampleEs>>={
 // ---- reglas -------------------------------------------------------------------------------------------------------------------
 'throw-in':{id:'ejemplo',title:'Un ejemplo: cuatro saques de banda en un partido de fútbol 7',
  paras:['Así se juzgan cuatro saques de banda de un mismo partido de U10. En todos, el árbitro mira lo mismo: los pies, las dos manos y que el balón salga desde detrás de la cabeza.',
   'Primero: Lucía saca con el pie derecho sobre la línea y el izquierdo fuera de la cancha. Es correcto. Un rival se le planta a un metro para taparla, y eso no se puede: tiene que estar al menos a 2 metros del punto del saque. Si no se aparta, el árbitro puede mostrarle la tarjeta amarilla.',
   'Segundo: Tomás levanta el pie de atrás justo al soltar el balón. El balón entra en la cancha, así que el saque pasa al otro equipo, desde el mismo sitio.',
   'Tercero: el saque de Ana bota fuera y el balón nunca entra en la cancha. Ese saque se repite, y lo vuelve a hacer su equipo.',
   'Cuarto: Mateo lanza fuerte hacia el área rival y el balón entra directo en el arco sin que nadie lo toque. No es gol: es saque de meta para el otro equipo. Si entrara directo en su propio arco, sería saque de esquina para el rival.'],
  links:[{path:D+'throw-in-game',name:'El juego del saque de banda: practicarlo en parejas y en un 3v3'},{path:R+'goal-kick',name:'Saque de meta: la regla'},{path:R+'corner-kick',name:'Saque de esquina: la regla'}]},
 'substitutions-and-game-length':{id:'ejemplo',title:'Un ejemplo: repartir 60 minutos de fútbol 9 entre 13 jugadores',
  paras:['Un equipo U12 juega fútbol 9: dos tiempos de 30 minutos, 60 minutos de juego. Llegan 13 jugadores y uno de ellos es el portero, que juega el partido entero.',
   'Quedan 8 puestos de campo durante 60 minutos: 8 × 60 = 480 minutos para repartir. Entre 12 jugadores de campo, tocan 40 minutos a cada uno.',
   'La entrenadora divide el partido en seis bloques de 10 minutos, tres en cada tiempo. En cada bloque juegan 8 y descansan 4, y cada jugador juega cuatro bloques de los seis. Cambia en la primera parada después de los minutos 10, 20, 40 y 50, como un saque de banda o de meta, y en el descanso.',
   'Un jugador que sale en el minuto 10 puede volver a entrar en el 20: en el fútbol juvenil se permiten los cambios de ida y vuelta, y en el de adultos no. El reloj no se para durante los cambios, así que cada bloque dura un poco más o un poco menos según cuándo salga el balón.'],
  links:[{path:'/es/tools/soccer-playing-time-calculator',name:'Calculadora de minutos de juego'},{path:'/es/tools/9v9-substitution-rotation',name:'Rotación de cambios en fútbol 9'},{path:'/es/learn/9v9-soccer-formations',name:'Formaciones de fútbol 9'}]},
 // ---- posiciones ---------------------------------------------------------------------------------------------------------------
 // ---- palabras ------------------------------------------------------------------------------------------------------------------
 // ---- formaciones y comparaciones ---------------------------------------------------------------------------------------------
 // ---- guía de ejercicios ---------------------------------------------------------------------------------------------------------
 // ---- ejercicios ---------------------------------------------------------------------------------------------------------------
 'throw-in-game':{id:'ejemplo',title:'Un ejemplo: el 3v3 de saques de banda, saque a saque',
  paras:['Seis jugadores de U10 juegan 3v3. Cada vez que el balón sale, por cualquier línea, se sigue con un saque de banda.',
   'Primer saque: Nico levanta el pie de atrás al soltar el balón. El entrenador para y dice solo «los dos pies abajo», y el saque pasa al otro equipo, como en un partido.',
   'Segundo saque: Nico saca bien, pero sus dos compañeros están quietos y marcados. Lanza a los pies de uno y el rival se lo quita. Desde entonces, antes de cada saque, un compañero se acerca corriendo y el otro se aleja: uno corto y uno largo.',
   'Tercer saque: Nico lanza al corto, entra en la cancha y recibe la devolución. Ya son tres contra tres otra vez. Puede tocar el balón porque antes lo tocó su compañero; si lo hubiera tocado él dos veces seguidas, sería tiro libre indirecto para el rival.'],
  links:[{path:R+'throw-in',name:'Saque de banda: la regla'},{path:D+'thigh-and-chest-control',name:'Control con muslo y pecho'},{path:D+'give-and-go',name:'La pared: el ejercicio'}]},
 // ---- tablas de medidas y formatos --------------------------------------------------------------------------------------------

};
/** The Spanish page's own worked example, by its slug (last path segment), or null. */
export const esExample=(slug:string):ExampleEs|null=>EXAMPLES_ES[slug]??null;
