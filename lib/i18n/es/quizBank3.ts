import type {BankQuestion,BankQuiz} from '@/lib/site/quizBank';
/**
 * Cuatro quizzes de reglas en español (Dec 1 2026): el gemelo de lib/site/quizBank3.ts, pregunta por pregunta, con las mismas
 * respuestas en el mismo orden y las mismas páginas de "aprende más" (la española cuando existe). Palabras de las guías en
 * español: arco, cancha, penal, saque de meta, área chica; nunca "portería".
 */
const R=(s:string)=>`/learn/soccer-rules/${s}`;
const IFAB='https://www.theifab.com/laws/latest/';
const law=(n:string,page:string)=>({name:`Reglas de Juego de la IFAB: ${n} (en inglés)`,url:IFAB+page});
const USS={name:'U.S. Soccer: normas de fútbol reducido (en inglés)',url:'https://www.ussoccer.com/stories/2017/08/five-things-to-know-how-smallsided-standards-will-change-youth-soccer'};
const USYS={name:'US Youth Soccer: reglamento de jugadores y juego, regla 305, 2025 (en inglés)',url:'https://www.usyouthsoccer.org/wp-content/uploads/sites/160/2025/12/Policy-on-Players-and-Playing-Rules-_APP-12.05.2025.pdf'};
const USSH={name:'U.S. Soccer: programa de seguridad Recognize to Recover (en inglés)',url:'https://www.ussoccer.com/stories/2015/12/us-soccer-announces-recognize-to-recover-player-health-and-safety-program'};
const FA_MATCH={name:'England Football: nuevas reglas de cabeceo en partidos juveniles (en inglés)',url:'https://www.englandfootball.com/articles/2024/May/17/New-heading-rules-for-grassroots-football-youth-matches'};
const FA_TRAIN={name:'England Football: el cabeceo en los entrenamientos (en inglés)',url:'https://www.englandfootball.com/learn/Brain-Health/Heading-in-Football'};
const FUTSAL={name:'Reglas de Juego de Futsal de la FIFA 2025-26 (en inglés)',url:'https://the-aiff.com/media/uploads/2025/09/Futsal-Laws-of-the-Game-2025-2026_EN.pdf'};
const c=(q:string,options:string[],correct:number,explain:string,more:string):BankQuestion=>({kind:'choice',q,options,correct,explain,more});
const tf=(q:string,yes:boolean,explain:string,more:string):BankQuestion=>({kind:'truefalse',q,options:['Verdadero','Falso'],correct:yes?0:1,explain,more});
const ref=(q:string,options:[string,string],correct:0|1,explain:string,more:string):BankQuestion=>({kind:'ref',q,options,correct,explain,more});
const SCORE={q:'¿Se guarda mi puntuación?',a:'Solo tu mejor puntuación, en este dispositivo, para que intentes superarla. No se envía nada y no hace falta cuenta.'};
const HB=R('handball'),BP=R('back-pass-rule'),BO=R('build-out-line'),HD=R('heading-rules-for-kids');

export const NEW_QUIZZES3_ES:readonly BankQuiz[]=[
 {slug:'handball-quiz',topic:'rules',name:'Quiz de la mano',title:'Quiz de la mano: ¿es mano en el fútbol?',
  desc:'Un quiz gratis de la regla de la mano para niños: dónde empieza el brazo, brazos que agrandan el cuerpo, goles con la mano, penales y tarjeta roja.',
  h1:'Quiz de la mano: ¿es mano o no?',intro:'¿Es mano si el balón te pega en el hombro? ¿Y si un atacante marca con el brazo sin querer? Diez preguntas sobre la regla de la mano en el fútbol.',
  sources:[law('Regla 12','fouls-and-misconduct/'),law('Regla 13','free-kicks/'),law('Regla 14','the-penalty-kick/')],
  faq:[{q:'¿Qué cuenta como mano en el fútbol?',a:'Tocar el balón con la mano o el brazo a propósito, o con un brazo que agranda el cuerpo de forma antinatural. Un gol con la mano o el brazo del goleador no vale, aunque sea sin querer.'},
   {q:'¿De dónde salen las respuestas?',a:'De la Regla 12 de las Reglas de Juego de la IFAB, a través de nuestra página de la mano, que tiene una tabla de jugadas comunes.'},SCORE],
  questions:[
   c('¿Dónde empieza el brazo, para la regla de la mano?',['En la parte de abajo de la axila','En el codo','En la parte de arriba del cuello'],0,'La Regla 12 de la IFAB pone el límite del brazo a la altura de la parte de abajo de la axila. Por encima está el hombro.',HB),
   ref('Decisión del árbitro: el balón le pega a un jugador en el hombro. ¿Mano o no?',['Mano','No es mano'],1,'No es mano. El hombro no es parte del brazo en la Regla 12 de la IFAB.',HB),
   c('Un defensa salta para tapar un centro con los dos brazos bien abiertos. ¿Qué es, normalmente?',['Mano: los brazos agrandaron el cuerpo','No es mano: fue sin querer','Un balón a tierra'],0,'Normalmente es mano. La Regla 12 de la IFAB dice que un brazo que agranda el cuerpo de forma antinatural es infracción.',HB),
   ref('Decisión del árbitro: el balón rebota sin querer en el brazo de un atacante y entra directo al arco. ¿Gol o no?',['Gol','No es gol'],1,'No es gol. Regla 12 de la IFAB: un gol directo con la mano o el brazo del goleador nunca vale, aunque sea sin querer. Los defensores reciben un tiro libre directo.',HB),
   tf('El balón pega sin querer en el brazo de un atacante y luego un compañero marca. El gol puede valer.',true,'Sí. La regla de “no es gol” es solo para el jugador al que el balón tocó en el brazo (Regla 12 de la IFAB).',HB),
   c('Un defensa toca el balón con la mano a propósito dentro de su propia área penal. ¿Qué recibe el otro equipo?',['Un penal','Un saque de esquina','Un saque de meta'],0,'Un penal (Reglas 12 y 14 de la IFAB). La mano es una falta de tiro libre directo, y fue en la propia área penal del defensa.',HB),
   c('Un atacante toca el balón con la mano dentro del área penal rival. ¿Qué reciben los defensores?',['Un tiro libre directo','Un penal','Un saque de banda'],0,'Un tiro libre directo. El penal es solo para una falta de un defensa dentro de su propia área penal.',HB),
   c('¿Con qué se reanuda el juego tras una mano en el medio de la cancha?',['Un tiro libre directo','Un tiro libre indirecto','Un saque de banda'],0,'Un tiro libre directo desde donde ocurrió, así que se puede tirar directo al arco (Reglas 12 y 13 de la IFAB).',HB),
   c('Un defensa evita un gol seguro sacando el balón con la mano a propósito. ¿Qué tarjeta ve?',['Tarjeta roja','Ninguna tarjeta','Tarjeta amarilla'],0,'Tarjeta roja. La Regla 12 de la IFAB expulsa a quien evita un gol o una ocasión clara con una mano a propósito. La excepción es el portero dentro de su área.',HB),
   c('¿Qué Regla de Juego trata la mano?',['La Regla 12, faltas y conducta incorrecta','La Regla 11, fuera de juego','La Regla 15, saque de banda'],0,'La Regla 12. La mano es una de las faltas que incluye.',HB)]},
 {slug:'back-pass-rule-quiz',topic:'rules',name:'Quiz del pase atrás',title:'Quiz del pase atrás: ¿puede agarrarlo el portero?',
  desc:'Un quiz gratis de la regla del pase atrás para niños: patadas fallidas, pases del rival, trucos con la cabeza, dónde va el tiro libre, futsal y su origen.',
  h1:'Quiz de la regla del pase atrás',intro:'La regla del pase atrás impide que el portero agarre algunos pases de sus compañeros. Pero ¿cuáles, y por qué? Nueve preguntas sobre lo más difícil de la regla.',
  sources:[law('Regla 12','fouls-and-misconduct/'),law('Regla 13','free-kicks/'),FUTSAL,{name:'Wikipedia: Back-pass rule (en inglés)',url:'https://en.wikipedia.org/wiki/Back-pass_rule'}],
  faq:[{q:'¿Se puede pasar el balón atrás al portero?',a:'Sí. Pasar atrás está permitido y los buenos equipos lo hacen todo el tiempo. El portero solo no puede usar las manos tras una patada a propósito o un saque de banda de un compañero.'},
   {q:'¿De dónde salen las respuestas?',a:'De las Reglas 12 y 13 de las Reglas de Juego de la IFAB y de las Reglas de Futsal de la FIFA, a través de nuestra página del pase atrás.'},SCORE],
  questions:[
   ref('Decisión del árbitro: un defensa intenta despejar, le pega mal y el balón le cae a su portero, que lo agarra. ¿Sigue el juego o tiro libre?',['Sigue el juego','Tiro libre indirecto'],0,'Sigue el juego. Una patada fallida no es un pase a propósito al portero, así que puede agarrarlo (Regla 12 de la IFAB).',BP),
   tf('Un rival pasa el balón directo al portero. El portero puede agarrarlo.',true,'Sí. La regla del pase atrás es solo para los pases de los compañeros del portero.',BP),
   c('Un defensa levanta el balón con el pie y se lo pasa de cabeza al portero, para burlar la regla. ¿Qué pasa?',['Tiro libre indirecto y tarjeta amarilla para el defensa','Nada: de cabeza siempre vale','Un penal'],0,'La Regla 12 de la IFAB lo considera un truco para burlar la regla: tiro libre indirecto y tarjeta amarilla para el defensa.',BP),
   c('El portero agarra un pase atrás dentro de su área chica. ¿Desde dónde se patea el tiro libre indirecto?',['Desde la línea del área chica, en el punto más cercano','Desde el punto penal','Desde el borde del área penal'],0,'Desde la línea del área chica, en el punto más cercano a donde ocurrió (Regla 13 de la IFAB).',BP),
   c('¿En qué año entró la regla del pase atrás en las Reglas de Juego?',['1992','1912','1863'],0,'En 1992. Los saques de banda al portero se añadieron a la regla en 1997.',BP),
   c('¿Por qué se creó la regla del pase atrás?',['Para que los equipos no perdieran tiempo','Para que los porteros descansaran','Para que hubiera más penales'],0,'Antes los equipos pasaban atrás una y otra vez para que el portero agarrara el balón y lo retuviera, solo para perder tiempo.',BP),
   c('El portero tiene el balón en las manos más de ocho segundos. ¿Qué recibe el otro equipo?',['Un saque de esquina','Un penal','Un saque de banda'],0,'Un saque de esquina, según la Regla 12 actual de la IFAB.',BP),
   tf('Está prohibido pasarle el balón atrás con el pie a tu propio portero.',false,'Falso. Puedes pasar atrás con el pie. El portero solo tiene que jugar ese balón con los pies, no con las manos.',BP),
   c('En futsal, el portero juega el balón y un compañero se lo devuelve directo en su propia mitad. ¿Puede el portero volver a tocarlo?',['No, hasta que lo toque un rival','Sí, pero solo con las manos','Sí, todas las veces que quiera'],0,'Las Reglas de Futsal de la FIFA son más estrictas que las del fútbol 11: no hasta que un rival haya tocado el balón.',BP)]},
 {slug:'build-out-line-quiz',topic:'rules',name:'Quiz de la línea de salida',title:'Quiz de la línea de salida: reglas del fútbol 7',
  desc:'Un quiz gratis de la línea de salida para niños y familias: el portero con el balón, saques rápidos, despejes, el saque de meta en 9v9, futsal y su porqué.',
  h1:'Quiz de la línea de salida',intro:'La línea de salida les da espacio a los equipos jóvenes de 7v7 para salir jugando desde atrás. Diez preguntas sobre cómo funciona, y qué pasa en 9v9 y en futsal.',
  sources:[USS,law('Regla 16','the-goal-kick/'),FUTSAL],
  faq:[{q:'¿Quién usa la línea de salida?',a:'Los equipos de menores de 9 y de 10 años que juegan 7v7 en Estados Unidos, en las normas de U.S. Soccer y en AYSO. Tu liga puede ser distinta, así que revisa sus reglas.'},
   {q:'¿Hay línea de salida en 9v9?',a:'No en las normas de U.S. Soccer. En un saque de meta de 9v9, el otro equipo solo tiene que estar fuera del área penal.'},SCORE],
  questions:[
   c('En un partido de 7v7, tu portero agarra el balón. ¿Qué debe hacer el otro equipo?',['Retroceder detrás de la línea de salida','Quedarse quieto donde está','Salir de la cancha'],0,'En las normas 7v7 de U.S. Soccer, el otro equipo se va detrás de la línea de salida cuando el portero tiene el balón en las manos.',BO),
   ref('Decisión del árbitro: el portero saca rápido rodando el balón, antes de que el otro equipo haya retrocedido. ¿Se permite o no?',['Se permite','No se permite'],0,'Se permite. El portero puede sacar rápido, y entonces el otro equipo puede presionar enseguida.',BO),
   tf('Una cancha de 7v7 tiene una línea de salida en cada mitad.',true,'Sí, una en cada mitad, para que los dos equipos tengan espacio para salir jugando (normas de U.S. Soccer).',BO),
   c('¿Por qué U.S. Soccer usa una línea de salida en 7v7?',['Para darle espacio al equipo con el balón para salir jugando desde atrás','Para achicar la cancha a los atacantes','Para marcar dónde se sacan los saques de banda'],0,'Para que los jugadores jóvenes aprendan a pasar y conducir desde su arco en vez de pegarle largo.',BO),
   c('Un portero de 7v7 despeja de volea. ¿Qué recibe el otro equipo?',['Un tiro libre indirecto','Un penal','Un saque de esquina'],0,'Un tiro libre indirecto. En las normas 7v7 de U.S. Soccer no se permite despejar de volea ni de bote pronto.',BO),
   tf('AYSO también usa una línea de salida en sus partidos de 7v7.',true,'Sí. AYSO la usa además de las normas de U.S. Soccer, y nuestras lecciones toman como ejemplo las reglas de AYSO.',BO),
   c('En 9v9, ¿dónde debe estar el otro equipo en un saque de meta?',['Fuera del área penal','Detrás de la línea de salida','En la línea media'],0,'Fuera del área penal hasta que el balón está en juego, como en la Regla 16 de la IFAB. El 9v9 no tiene línea de salida.',R('goal-kick')),
   tf('La línea de salida está a la misma distancia del arco en todas las canchas de 7v7.',false,'Falso. Está a medio camino entre el área penal y la línea media, y las canchas tienen tamaños distintos.',BO),
   tf('El futsal usa una línea de salida.',false,'Falso. En futsal el otro equipo sale del área penal en un saque de portero (Reglas de Futsal de la FIFA).',R('futsal-rules')),
   tf('Los partidos juveniles en Inglaterra usan la misma línea de salida de U.S. Soccer.',false,'Falso. Los formatos juveniles de la FA son diferentes, así que revisa las reglas de la FA para tu grupo de edad.',BO)]},
 {slug:'heading-rules-quiz',topic:'rules',name:'Quiz del cabeceo',title:'Quiz del cabeceo: ¿a qué edad pueden cabecear?',
  desc:'Un quiz gratis de las reglas de cabeceo para niños y familias: U.S. Soccer y US Youth Soccer por edad, la práctica, Inglaterra y golpes en la cabeza.',
  h1:'Quiz de las reglas de cabeceo para niños',intro:'¿Quién decide cuándo pueden cabecear los niños, y cuenta un cabezazo sin querer? Diez preguntas sobre las reglas de cabeceo en Estados Unidos y en Inglaterra.',
  sources:[USSH,USYS,FA_MATCH,FA_TRAIN],
  faq:[{q:'¿A qué edad pueden cabecear los niños?',a:'En el fútbol juvenil de Estados Unidos, no a los 10 años o menos. Nuestra página de reglas de cabeceo muestra cada edad, para Estados Unidos y para Inglaterra.'},
   {q:'¿De dónde salen las respuestas?',a:'Del programa Recognize to Recover de U.S. Soccer (2015), la regla 305 de US Youth Soccer y las páginas de la FA, a través de nuestra página de cabeceo. Las reglas cambian, así que pregunta en tu liga.'},SCORE],
  questions:[
   tf('Según la regla 305 de US Youth Soccer, los jugadores de 10 años o menos pueden practicar el cabeceo con su equipo.',false,'Falso. No cabecean en los partidos y no practican el cabeceo en entrenamientos organizados del equipo.',HD),
   c('¿Qué decía el consejo de U.S. Soccer de 2015 sobre el cabeceo de 11 a 13 años?',['Cabeceo solo en la práctica, con límites','Nada de cabeceo','Cabecear todo lo que quieran'],0,'El programa Recognize to Recover de U.S. Soccer (2015) decía que de 11 a 13 años el cabeceo debía limitarse a la práctica.',HD),
   ref('Decisión del árbitro: en un partido de menores de 9, el balón le pega sin querer en la cabeza a un jugador. ¿Sigue el juego o tiro libre?',['Sigue el juego','Tiro libre indirecto'],0,'Sigue el juego. La regla es sobre los cabezazos a propósito, así que un accidente no es falta.',HD),
   tf('Las Reglas de Juego de la IFAB ponen una edad mínima para cabecear.',false,'Falso. Los límites de cabeceo vienen de organizaciones juveniles como U.S. Soccer, US Youth Soccer y la FA.',HD),
   tf('La regla de cabeceo para niños en Estados Unidos es una ley del país.',false,'Falso. Es una regla de las organizaciones de fútbol. U.S. Soccer la trajo con su programa de seguridad de 2015.',HD),
   c('Un niño de 10 años juega en un equipo U12. Según la regla 305 de US Youth Soccer, ¿puede cabecear?',['No: la regla va por la edad del jugador','Sí: decide la categoría del equipo','Solo en el segundo tiempo'],0,'La regla 305 va por la edad del jugador, así que uno de 10 años o menos no cabecea. Pregunta en tu liga por los jugadores que juegan en una categoría mayor.',HD),
   c('Según la regla 305 de US Youth Soccer, ¿quiénes pueden cabecear en partidos y prácticas sin límites especiales?',['Desde los 13 años','De 11 y 12 años','De 10 años o menos'],0,'Los jugadores de 13 años o más. Los de 11 y 12 tienen un límite en la práctica, y los de 10 o menos no cabecean.',HD),
   c('En Inglaterra, ¿de qué categorías está quitando la FA el cabeceo a propósito en los partidos de base?',['De U7 a U11','De U13 a U16','Solo de los equipos adultos'],0,'De U7 a U11, unas categorías cada temporada desde 2024-25 (la FA).',HD),
   c('Según la guía de entrenamiento de la FA, ¿cuántos cabezazos como máximo hacen los U12 y U13 en su única sesión de cabeceo semanal?',['Cinco','Cincuenta','Veinticinco'],0,'Cinco como máximo, con balones ligeros (la FA).',HD),
   c('Un jugador recibe un golpe en la cabeza en un partido. ¿Qué debe pasar?',['Sale para que lo revisen, y puede entrar un suplente','Sigue jugando','Patea un tiro libre'],0,'Sale para que lo revisen, y puede entrar un suplente. De eso trata el programa Recognize to Recover de U.S. Soccer.',HD)]}];
