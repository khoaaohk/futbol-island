/**
 * The Spanish pages' own worked examples (Dec 4 2026, not-indexed pass, batch 3). Each entry is written for ONE Spanish page, in
 * Spanish, and is not a translation of an English section (the English twins have their own, or none). Keyed by the page's slug
 * (its last path segment), so scripts/gen-lastmod.cjs sees the change in that page's fingerprint only. Rendered by the existing
 * GuideParts RuleExtraSection: paragraphs or steps or a table, then 2 to 3 specific next pages (Spanish paths only).
 * SOURCES: IFAB Laws of the Game (Law 3 substitutes, Law 7 duration, Law 11 offside, Law 15 throw-in, Law 16 goal kick), U.S. Soccer
 * small-sided standards and US Youth Soccer Rule 303 (formats, game length, ball sizes, return substitutions), the FIFA Futsal Laws
 * (futsal ball), all already listed in lib/site/rules.ts and lib/site/sizes.ts; age groups from lib/site/sizes.ts (August 1 cut-off).
 * Batch 4 (drills) adds: Law 12 (the goalkeeper may not handle a teammate's deliberate kick back), the U.S. Soccer 7v7 standards (no punt or
 * drop-kick: indirect free kick; the build-out line) and the FIFA Futsal Laws (the goalkeeper's 4 seconds in their own half, goal clearance
 * by hand), all already listed in lib/site/rules.ts.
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
 'winger':{id:'ejemplo',title:'Un ejemplo: el extremo del lado contrario en un 4-3-3',
  paras:['El balón está en la banda izquierda. Valeria juega de extremo derecho, en el otro lado de la cancha. ¿Qué hace mientras el balón no le llega?',
   'Se queda abierta, cerca de la línea de banda y a la altura del último defensa rival. Así el lateral izquierdo rival tiene que quedarse con ella, y en el centro hay un defensa menos para tapar a sus compañeros.',
   'Cuando su lateral llega a la línea de fondo por la izquierda, Valeria entra corriendo hacia el segundo palo. El pase raso cruza el área y ella llega sola, porque los defensas miraban el balón. Remata con el interior del pie, sin pensarlo.',
   'Si su equipo cambia el juego con un pase largo hacia su lado, ya está abierta y recibe con espacio para encarar al lateral uno contra uno. Y si su equipo pierde el balón, su primer trabajo es volver con el lateral rival que sube por su banda.'],
  links:[{path:T+'far-post',name:'El segundo palo'},{path:F+'11v11-4-3-3',name:'La formación 4-3-3 (fútbol 11)'},{path:D+'crossing-and-finishing',name:'Centros y definición: el ejercicio'}]},
 'striker':{id:'ejemplo',title:'Un ejemplo: un desmarque al espacio sin caer en fuera de juego',
  paras:['Minuto 20 de un partido de fútbol 11. El equipo de Samuel, el 9, recupera el balón en el centro de la cancha. Los defensas rivales están en línea, a unos 30 metros de su arco, con el portero detrás.',
   'Samuel no sale disparado hacia el arco. Primero se mueve de lado, a la misma altura que los centrales, donde no está en fuera de juego. Cuando su mediocentro levanta la cabeza para pasar, arranca en curva por la espalda del central derecho.',
   'Lo que cuenta es el momento del pase. Si Samuel ya había pasado la línea de los defensas cuando su compañero tocó el balón, es fuera de juego y tiro libre indirecto para el rival. Si estaba a la misma altura o por detrás, no lo es, aunque luego reciba el balón muy por delante de ellos.',
   'Esta vez sale bien: recibe solo y define cruzado y raso, lejos del portero. Si el pase no hubiera llegado, Samuel no se queda quieto lamentándose: el balón es del rival, y él es el primero que presiona.'],
  links:[{path:R+'offside',name:'La regla del fuera de juego'},{path:T+'through-ball',name:'El pase al hueco'},{path:T+'offside-trap',name:'La trampa del fuera de juego'}]},
 'fullback-vs-wingback':{id:'ejemplo',title:'Un ejemplo: Mateo pasa de lateral a carrilero',
  paras:['Mateo juega de lateral derecho en un 4-4-2. Un sábado su entrenador cambia a un 3-5-2 y Mateo pasa a ser carrilero derecho. Su banda es la misma, pero su partido cambia en tres momentos.',
   'Cuando su equipo tiene el balón: antes tenía un volante delante y subía por fuera de él solo de vez en cuando. Ahora nadie juega delante de él en esa banda, así que empieza más arriba, cerca de la mitad de la cancha, y es él quien da la amplitud por la derecha todo el partido.',
   'Cuando su equipo pierde el balón por la otra banda: antes se quedaba en una línea de cuatro. Ahora corre hacia atrás hasta la línea de los tres centrales, y con el carrilero izquierdo forman una defensa de cinco.',
   'Cuando el rival ataca por su banda: antes lo ayudaba su volante. Ahora, si el extremo rival lo supera, sale a cubrirlo el central del lado derecho. Al final del partido Mateo ha corrido más que nunca, y por eso un carrilero necesita mucho fondo.'],
  links:[{path:P+'fullback',name:'El lateral: qué hace'},{path:P+'wingback',name:'El carrilero: qué hace'},{path:F+'11v11-3-5-2',name:'La formación 3-5-2, con dos carrileros'}]},
 // ---- palabras ------------------------------------------------------------------------------------------------------------------
 'offside-trap':{id:'ejemplo',title:'Un ejemplo: la trampa en un tiro libre desde la banda',
  paras:['Tiro libre para el rival cerca de la banda, a unos 35 metros del arco. Los cuatro defensas forman una línea al borde del área, y los delanteros rivales se colocan a su altura, listos para correr.',
   'El central que manda grita «¡arriba!» justo cuando el lanzador echa la pierna atrás. Los cuatro dan dos pasos adelante a la vez. En el momento del golpeo, dos delanteros rivales se han quedado más cerca del arco que la línea. Uno de ellos remata y marca, pero el asistente levanta la bandera: fuera de juego. El gol no vale, y el equipo que defiende saca un tiro libre indirecto desde donde el delantero jugó el balón.',
   'La misma jugada, otro día: el lateral izquierdo no oye el grito y se queda atrás. Con él ahí, todos los delanteros están en posición correcta, y uno se queda solo delante del portero. Así sale mal una trampa.',
   'Por eso la trampa necesita una sola voz, un paso de todos a la vez y un portero atento por si falla.'],
  links:[{path:R+'offside',name:'La regla del fuera de juego'},{path:T+'high-line',name:'La línea alta'},{path:R+'fouls-and-free-kicks',name:'Faltas y tiros libres'}]},
 // ---- formaciones y comparaciones ---------------------------------------------------------------------------------------------
 '11v11-4-3-3':{id:'ejemplo',title:'Un ejemplo: tres contra dos en el centro ante un 4-4-2',
  paras:['El rival juega 4-4-2: dos delanteros y dos mediocentros. Tu equipo juega 4-3-3 y tiene un saque de meta.',
   'Los dos centrales se abren hasta las esquinas del área y el portero juega con ellos: son tres contra los dos delanteros rivales. El pivote, el mediocentro más defensivo, se coloca delante de ellos. Los dos mediocentros rivales no pueden tapar a tus tres centrocampistas a la vez.',
   'Si un mediocentro rival sale a por el pivote, se queda libre un interior. Si los dos se quedan atrás, el pivote recibe solo, se gira y pasa al interior. El interior busca al extremo, que está abierto y solo tiene delante al lateral rival: un uno contra uno en la banda.',
   'Sin balón es al revés: los extremos bajan junto a los centrocampistas para que el 4-4-2 rival no tenga ventaja por las bandas.'],
  links:[{path:F+'4-3-3-vs-4-4-2',name:'4-3-3 contra 4-4-2: la comparación'},{path:F+'11v11-4-4-2',name:'La formación 4-4-2'},{path:R+'goal-kick',name:'Saque de meta: la regla'}]},
 // ---- guía de ejercicios ---------------------------------------------------------------------------------------------------------
 'defending':{id:'ejemplo',title:'Qué ejercicio elegir: lo que ves el sábado y lo que entrenas el martes',
  intro:'Mira cómo pierde tu equipo los duelos en el partido y elige el ejercicio que ataca ese problema.',
  head:['Lo que ves en el partido','Ejercicio','Por qué ayuda'],
  rows:[['El defensa se lanza al balón y el atacante lo deja atrás con un toque','Defensa 1v1','Practica llegar rápido y frenar a dos o tres pasos'],
   ['Al defensa lo superan y se queda mirando','Recuperar el lado del arco','Enseña a volver corriendo entre el balón y el arco'],
   ['Dos defensas salen a por el mismo atacante','Presión y cobertura 2v2','Uno presiona y el otro cubre detrás'],
   ['Nadie reacciona cuando el equipo pierde el balón','El juego de los números','Hay que defender en cuanto se oye tu número'],
   ['Con dos atacantes contra uno, el defensa se lanza y pierde a los dos','3v2 al arco','Retrasar al atacante y esperar ayuda']],
  paras:['Un ejemplo: un equipo U10 recibe tres goles iguales en un partido. El defensa sale corriendo, se tira al suelo y el delantero lo esquiva. Ese martes, la entrenadora hace Defensa 1v1 durante 12 minutos y solo da el punto al defensa que frena antes de llegar y sigue de pie. Lo que busca para el sábado es un defensa que lleve al delantero hacia la banda en lugar de lanzarse.'],
  links:[{path:D+'one-v-one-defending',name:'Defensa 1v1: el ejercicio'},{path:D+'recover-goal-side',name:'Recuperar el lado del arco: el ejercicio'},{path:T+'goal-side',name:'Estar del lado del arco: qué significa'}]},
 // ---- ejercicios ---------------------------------------------------------------------------------------------------------------
 'gates-dribbling':{id:'ejemplo',title:'Un ejemplo: cuatro rondas con diez niños de U8',
  paras:['Diez jugadores, cada uno con su balón, y doce puertas repartidas por el cuadrado.',
   'Ronda 1, un minuto: Sara cuenta 9 puertas, pero casi todos se amontonan en las dos puertas del centro. La entrenadora para un momento y pregunta: «¿Dónde hay una puerta vacía?». Los niños miran hacia las esquinas.',
   'Ronda 2: ahora se reparten y Sara llega a 13. Ronda 3: solo vale el pie menos hábil, y baja a 6. Es normal. Lo que importa es que en la ronda 4, otra vez con ese pie, intente pasar de 6.',
   'Para terminar, dos niños con peto entran sin balón y se quedan de pie dentro de una puerta para cerrarla. Ya no sirve ir a la más cercana: antes de elegir hay que levantar la cabeza y ver cuál sigue abierta.'],
  links:[{path:D+'busy-square-dribbling',name:'Regate en el cuadro lleno'},{path:D+'partner-passing-through-gates',name:'Pases en pareja por las puertas'},{path:D+'sharks-and-minnows',name:'Tiburones y pececitos'}]},
 'one-v-one-to-end-zones':{id:'ejemplo',title:'Un ejemplo: doce jugadores en seis canchas pequeñas',
  paras:['Doce jugadores de U10 forman seis parejas, y cada pareja tiene su cancha con una zona en cada fondo. Seis duelos a la vez: nadie espera en una fila.',
   'En la primera ronda, Daniel corre recto hacia la defensora y frena delante de ella. Ella le quita el balón y ataca la otra zona. En el descanso de 30 segundos, su entrenadora le enseña una sola cosa: amagar hacia un lado a dos pasos de la defensora y salir rápido por el otro.',
   'Segunda ronda: Daniel amaga a la izquierda, sale por la derecha con un toque largo al espacio y frena el balón con la suela dentro de la zona. Punto. La defensora también aprende: la vez siguiente no se lanza, se queda entre él y la línea y lo lleva hacia la banda.',
   'Cada dos rondas, los que ganan suben una cancha y los que pierden bajan una. Así, al final, cada jugador se enfrenta a alguien de su nivel.'],
  links:[{path:D+'one-v-one-two-goals',name:'1v1 a dos arcos pequeños'},{path:D+'one-v-one-defending',name:'Defensa 1v1'},{path:P+'winger',name:'El extremo: el puesto del uno contra uno'}]},
 'red-light-green-light':{id:'ejemplo',title:'Un ejemplo: cuatro rondas con niños de 5 años',
  paras:['Ocho niños de U6 en la línea de salida, cada uno con su balón, y el entrenador a unos quince pasos grandes.',
   'Ronda 1: la luz verde dura bastante y la roja llega con aviso: «roja en tres, dos, uno». Casi todos frenan a tiempo. Ronda 2: sin aviso. Tres balones siguen rodando; esos niños dan cinco pasos grandes hacia atrás y siguen jugando.',
   'Ronda 3: el entrenador se pone de espaldas mientras dice «verde», así nadie puede adivinar cuándo viene la roja. Ronda 4: el que ganó la ronda 3 pasa a ser el semáforo y da las órdenes, y el entrenador juega con los demás.',
   'El entrenador no mira quién gana, sino quién frena con la suela sin mirar el suelo. Ese niño ya lleva el balón a un paso de su pie, que es justo lo que se busca a esta edad.'],
  links:[{path:D+'simon-says-soccer',name:'Simón dice con balón'},{path:D+'toe-taps-and-foundations',name:'Toques con la suela y de interior'},{path:D+'sharks-and-minnows',name:'Tiburones y pececitos'}]},
 'throw-in-game':{id:'ejemplo',title:'Un ejemplo: el 3v3 de saques de banda, saque a saque',
  paras:['Seis jugadores de U10 juegan 3v3. Cada vez que el balón sale, por cualquier línea, se sigue con un saque de banda.',
   'Primer saque: Nico levanta el pie de atrás al soltar el balón. El entrenador para y dice solo «los dos pies abajo», y el saque pasa al otro equipo, como en un partido.',
   'Segundo saque: Nico saca bien, pero sus dos compañeros están quietos y marcados. Lanza a los pies de uno y el rival se lo quita. Desde entonces, antes de cada saque, un compañero se acerca corriendo y el otro se aleja: uno corto y uno largo.',
   'Tercer saque: Nico lanza al corto, entra en la cancha y recibe la devolución. Ya son tres contra tres otra vez. Puede tocar el balón porque antes lo tocó su compañero; si lo hubiera tocado él dos veces seguidas, sería tiro libre indirecto para el rival.'],
  links:[{path:R+'throw-in',name:'Saque de banda: la regla'},{path:D+'thigh-and-chest-control',name:'Control con muslo y pecho'},{path:D+'give-and-go',name:'La pared: el ejercicio'}]},
 'dribble-tag':{id:'ejemplo',title:'Un ejemplo: una partida de atrapadas con doce niños',
  paras:['Doce jugadores de U8 en el cuadrado, todos con balón. Dos llevan peto: son los que atrapan.',
   'Primer minuto: un atrapador deja su balón atrás para correr más y toca a Emma. No vale, porque sin balón no se atrapa. Vuelve a por su balón y sigue.',
   'Segundo minuto: Emma ve venir al atrapador porque levanta la vista entre toque y toque. Frena el balón con la suela y sale hacia el otro lado, y el atrapador pasa de largo.',
   'Al final, el entrenador pregunta quién no fue atrapado ni una vez. Emma levanta la mano, y no es la más rápida del grupo: es la que más miró. Ese es el mensaje del juego.'],
  links:[{path:D+'busy-square-dribbling',name:'Regate en el cuadro lleno'},{path:D+'sharks-and-minnows',name:'Tiburones y pececitos'},{path:D+'simon-says-soccer',name:'Simón dice con balón'}]},
 'give-and-go':{id:'ejemplo',title:'Un ejemplo: la pared en un partido de fútbol 7, toque a toque',
  intro:'Minuto 15. Marta lleva el balón por el centro y un defensa le sale al paso. Su compañero Iker está a su derecha, a la altura del defensa.',
  steps:['Marta conduce hacia el defensa hasta que él da un paso hacia ella. Ese es el momento: ahora no puede girarse rápido.','Pasa raso a Iker y, sin quedarse a mirar el pase, corre por la izquierda del defensa, el lado contrario a Iker.',
   'Iker devuelve de primera al espacio que hay detrás del defensa, no a los pies de Marta.','Marta recibe de cara al arco, con el defensa a su espalda, y puede tirar o pasar.'],
  paras:['Si el defensa no sale a por ella, no hace falta la pared: el camino está libre y Marta sigue conduciendo.'],
  links:[{path:T+'give-and-go',name:'La pared: qué es'},{path:D+'two-v-one-to-goal',name:'2v1 al arco'},{path:D+'rondo-3v1',name:'Rondo 3v1'}]},
 'turn-and-go':{id:'ejemplo',title:'Un ejemplo: qué giro usar en cada caso',
  intro:'Para un jugador diestro. Con la izquierda, todo va al revés.',
  head:['Lo que pasa','Giro','Por qué'],
  rows:[['Un rival te espera de frente y te cierra el paso','Arrastre con la suela','El balón queda detrás de ti y sales en la dirección contraria'],
   ['El rival llega por tu derecha','Gancho con el interior del pie derecho','El balón gira hacia tu izquierda, lejos del rival'],
   ['El rival llega por tu izquierda','Gancho con el exterior del pie derecho','El balón gira hacia tu derecha, lejos del rival']],
  paras:['En un partido: Pablo conduce hacia la línea de fondo y un defensa se le planta delante. Pone la suela encima del balón, lo arrastra hacia atrás, se gira y acelera tres pasos. El defensa, que esperaba el centro, ya no llega, y Pablo tiene espacio para pasar atrás a un compañero.'],
  links:[{path:D+'receive-and-turn',name:'Recibir y girar'},{path:D+'cone-weave-dribbling',name:'Zigzag entre conos'},{path:D+'one-v-one-to-end-zones',name:'1v1 a las zonas finales'}]},
 // ---- tablas de medidas y formatos --------------------------------------------------------------------------------------------
 'soccer-ball-size-by-age':{id:'ejemplo',title:'Un ejemplo: dos hermanos y tres balones',
  paras:['Sofía nació en febrero de 2016. En la temporada 2026-27, con la fecha de corte del 1 de agosto, juega en U11: fútbol 9 con un balón número 4.',
   'Los martes, Sofía juega futsal. Ese balón no es un número 4: mide parecido, de 62 a 64 cm de contorno, pero pesa de 400 a 440 gramos y bota menos. Para practicar futsal en casa necesita un balón de futsal.',
   'Su hermano Diego nació en septiembre de 2018 y es U8, que juega con el número 3. Pero su club lo sube a jugar con el equipo U9, así que usa el balón de ese equipo: un número 4. Se compra el balón del equipo con el que se juega, no el de la edad.',
   'En total: un número 4 para los dos en el club, un balón de futsal para Sofía, y el número 3 de Diego se queda para jugar en casa con amigos de su edad.'],
  links:[{path:'/es/learn/soccer-age-groups',name:'Grupos de edad del fútbol juvenil'},{path:'/es/learn/futsal-for-kids',name:'Futsal para niños'},{path:'/es/learn/soccer-field-size-by-age',name:'Medidas de la cancha por edad'}]},
 '7v7-9v9-11v11':{id:'ejemplo',title:'Un ejemplo: el primer partido de fútbol 9 de Leo',
  intro:'Leo jugó dos temporadas de fútbol 7. Este año pasa a U11, que juega fútbol 9, y en su primer partido le sorprenden tres cosas.',
  steps:['Le pitan fuera de juego en un sitio donde antes no podía estarlo. En el fútbol 7 de EE. UU. no hay fuera de juego entre la mitad de la cancha y la línea de salida. En fútbol 9 no hay línea de salida, y el fuera de juego cuenta desde la mitad de la cancha.',
   'En el saque de meta, los rivales ya no se retiran detrás de una línea: solo tienen que estar fuera del área hasta que el balón está en juego. Sacar jugando desde atrás es más difícil y hay que pensarlo antes.',
   'La cancha es más larga, de 70 a 80 yardas en lugar de 55 a 65, y el partido también: dos tiempos de 30 minutos en lugar de 25. El balón sigue siendo el número 4.'],
  paras:['Su entrenador juega un 3-2-3. Leo, que jugaba por la banda en el 2-3-1, ahora es uno de los tres delanteros, con un compañero más en el centro para combinar.'],
  links:[{path:R+'build-out-line',name:'La línea de salida del fútbol 7'},{path:'/es/learn/9v9-soccer-formations',name:'Formaciones de fútbol 9'},{path:R+'offside',name:'La regla del fuera de juego'}]},
 // ---- ejercicios, lote 4 (Dec 4 2026) ----------------------------------------------------------------------------------------
 'build-out-game':{"id":"ejemplo","title":"Un ejemplo: el rival presiona con uno, con dos o con tres","intro":"En un saque de meta de fútbol 7, el rival espera detrás de la línea de salida. El balón está en juego en cuanto se patea y se mueve, y desde ese momento el rival puede presionar. Lo que conviene hacer depende de cuántos rivales cruzan la línea.","head":["Cuántos rivales presionan","Quién queda libre","Qué hace el equipo"],"rows":[["Uno","Casi siempre uno de los defensas","El portero le pasa al defensa que el delantero no tapa, y ese defensa conduce hacia delante"],["Dos","El mediocentro, en el hueco entre los dos","El defensa recibe y juega rápido por dentro al mediocentro, que se gira si nadie lo sigue"],["Tres o más","Un compañero lejos, más allá de la línea","Atrás quedan menos rivales: un pase largo a un compañero libre también es una buena salida"]],"paras":["Si el defensa que recibe tiene a un rival encima, puede devolverle el balón al portero. Ese pase con el pie el portero no lo puede agarrar con las manos: lo juega con el pie, hacia el lado contrario a la presión."],"links":[{"path":"/es/learn/soccer-rules/build-out-line","name":"La línea de salida del fútbol 7"},{"path":"/es/learn/soccer-rules/goal-kick","name":"El saque de meta: la regla"},{"path":"/es/learn/soccer-drills/goalkeeper-distribution","name":"Distribución del portero: rodar, lanzar, pasar"}]},/* batch 4 */
 'busy-square-dribbling':{"id":"ejemplo","title":"Un ejemplo: ocho minutos con diez niños de U6","paras":["Minutos 0 a 2: todos conducen dentro de un cuadro de unos 14 metros de lado, sin señales. El entrenador solo mira quién choca y quién busca los huecos.","Minutos 2 a 4: llega la primera señal, un cono rojo en alto, que quiere decir pie encima del balón y quietos. Al principio la mitad no lo ve, porque mira el balón. Nadie queda eliminado: el entrenador espera a que paren todos y sigue el juego.","Minutos 4 a 6: segunda señal, un cono azul, que quiere decir media vuelta y conducir hacia el otro lado. Ahora hay que estar atento a dos colores.","Minutos 6 a 8: el cuadro se hace más pequeño, dos pasos por cada lado. Al terminar, el entrenador pregunta: «¿Quién no chocó con nadie?». Esos son los que ganan, no los más rápidos.","Con niños de U6 basta con una señal nueva cada dos minutos. Si llegan varias a la vez, dejan de jugar para pensar."],"links":[{"path":"/es/learn/soccer-drills/dribble-tag","name":"Pilla-pilla con balón"},{"path":"/es/learn/soccer-drills/shoulder-check-colors","name":"Colores por encima del hombro: el siguiente paso para mirar"},{"path":"/es/learn/soccer-drills/gates-dribbling","name":"Regate por las puertas"}]},/* batch 4 */
 'first-touch-gates':{"id":"ejemplo","title":"Un ejemplo: el primer toque del lateral en fútbol 7","intro":"El lateral derecho recibe un pase del portero cerca de la banda. Hacia qué lado lleva el balón con el primer toque depende de por dónde llega el rival.","head":["Por dónde llega el rival","Hacia dónde va el primer toque","Con qué parte del pie"],"rows":[["Desde dentro, por el centro","Hacia fuera y hacia delante, pegado a la banda","El exterior del pie derecho"],["Desde fuera, por la banda","Hacia dentro, al espacio del centro","El interior del pie derecho"],["De frente, cerrándole el camino","Al lado, para ganar tiempo, o de vuelta al portero","El interior, o la suela"],["No hay nadie cerca","Hacia delante, un toque largo","Cualquiera: ahora puede conducir"]],"paras":["Las dos puertas del ejercicio son las dos primeras filas de la tabla. Por eso, a veces, el compañero que pasa señala un lado haciendo de rival: el que recibe aprende a decidir antes de que llegue el balón y a tocarlo lejos de la presión."],"links":[{"path":"/es/learn/soccer-positions/fullback","name":"El lateral: qué hace"},{"path":"/es/learn/soccer-drills/receive-across-the-body","name":"Recibir con el pie de atrás"},{"path":"/es/learn/soccer-terms/first-touch","name":"El primer toque"}]},/* batch 4 */
};
/** The Spanish page's own worked example, by its slug (last path segment), or null. */
export const esExample=(slug:string):ExampleEs|null=>EXAMPLES_ES[slug]??null;
