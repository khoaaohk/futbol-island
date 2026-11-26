/**
 * The skill-moves library in Spanish (Nov 26 2026): the hub's words and one record per move page, keyed by the English slug
 * (lib/site/skillMovePages.ts MOVE_PAGES). Same URL pattern as the other learn families: /es + the English path, English slugs
 * kept (lib/i18n/esPaths.ts ES_MOVE_PAGES). Written in the site's Spanish (arco, cancha, defensa, pie de apoyo), not translated
 * word for word. `steps` follow the move's own steps one to one (tests/skill-move-pages.cjs checks the count); the drill's
 * `labels` follow the English map's labels one to one. Names: "giro de Cruyff" is the usual Spanish name (also "regate de Cruyff").
 */
export type MovePageEs={
 name:string;title:string;h1:string;desc:string;answer:string;facts:{who:string;foot:string;best:string};
 steps:readonly {name:string;say:string}[];
 when:{intro:string;items:string[]};mistakes:string[];
 drill:{name:string;setup:string;steps:string[];coach:string;labels:readonly string[];alt:string};
 history:string[];sources:{name:string;url:string}[];
 links:{path:string;name:string;line:string}[];
 play:{line:string;where:string};posterAlt:string;
};
export const MOVES_HUB_ES={
 title:'Movimientos de fútbol para niños: regates paso a paso en 3D',
 desc:'Movimientos de fútbol para niños de 7 a 12 años: giros, fintas y recortes paso a paso, con un jugador en 3D, errores comunes y un ejercicio para cada uno.',
 h1:'Movimientos de fútbol para niños',crumb:'Movimientos',
 lead:'Un movimiento de habilidad es una forma de mover el balón y el cuerpo para dejar atrás a un defensa: un giro, una finta o un recorte. Aquí cada movimiento tiene sus pasos, un jugador en 3D que puedes frenar y girar, los errores más comunes y un ejercicio para practicarlo.',
};
export const MOVE_PAGES_ES:Readonly<Record<string,MovePageEs>>={
 'cruyff-turn':{
  name:'Giro de Cruyff',
  title:'Cómo hacer el giro de Cruyff: regate para niños en 3D',
  h1:'Cómo hacer el giro de Cruyff',
  desc:'El giro de Cruyff para niños: amaga un pase, arrastra el balón por detrás del pie de apoyo y sal hacia el otro lado. Seis pasos, un jugador en 3D y un ejercicio.',
  answer:'Para hacer el giro de Cruyff, haz como si fueras a pasar o a tirar, pero en vez de pegarle al balón, arrástralo hacia atrás, por detrás de tu pie de apoyo, con la parte de adentro del pie. Después gira sobre el pie de apoyo y sal corriendo hacia el otro lado, mientras el defensa sigue tapando un pase que nunca llegó.',
  facts:{who:'Johan Cruyff, 1974',foot:'Interior del pie',best:'Un defensa te tapa el pase'},
  steps:[
   {name:'Conduce',say:'Lleva el balón cerca de tu pie bueno, con la cabeza levantada para ver al defensa.'},
   {name:'Apoya',say:'Pon el pie de apoyo al lado del balón, un poco por delante, con la rodilla doblada. Todo tu peso va sobre él.'},
   {name:'Amaga el pase o el tiro',say:'Lleva la pierna hacia atrás como si fueras a pasar o a tirar. Brazos abiertos, ojos en el balón. El defensa se lo tiene que creer.'},
   {name:'Arrástralo por detrás',say:'En vez de pegarle, pasa el pie por delante del balón y arrástralo hacia atrás, por detrás del pie de apoyo, con la parte de adentro.'},
   {name:'Gira',say:'Gira sobre el pie de apoyo. Primero giran las caderas y después los hombros, hacia el balón.'},
   {name:'Acelera',say:'Inclínate hacia delante, empuja fuerte y da pasos rápidos, cada vez más largos, detrás del balón. El defensa sigue mirando hacia el otro lado.'}],
  when:{intro:'Usa el giro de Cruyff cuando tienes un defensa delante que te tapa el pase o el centro que quieres hacer, y necesitas volver por donde viniste.',
   items:['Vas por la banda hacia la línea de fondo y un defensa se pone delante de tu centro.','Un defensa te persigue de lado y está a punto de taparte el tiro. Se va a estirar para bloquearlo, así que tú giras y te alejas.','Estás encerrado cerca de la línea de banda y necesitas espacio para pasarle atrás a un compañero.','No lo uses con un defensa justo detrás de ti: girarías directo hacia él. En ese caso, protege el balón o pásalo.']},
  mistakes:['El amague es muy pequeño. Si no llevas la pierna atrás de verdad, como para patear, el defensa no se mueve y el giro no sirve.','Llevarte el balón muy lejos. Arrástralo poco, más o menos un paso por detrás del pie de apoyo, para alcanzarlo después del giro.','El pie de apoyo, lejos del balón. Ponlo al lado del balón para que el otro pie pueda rodearlo.','Girar despacio. En cuanto el balón queda detrás, gira y da el primer paso rápido.','Mirar al suelo todo el tiempo. Levanta la cabeza antes del movimiento para saber dónde está el defensa y dónde está el espacio.'],
  drill:{name:'Puertas de amague y giro',setup:'Dos puertas de conos separadas por 10 metros. Un cono en el medio hace de defensa. Cada jugador tiene un balón.',
   steps:['Conduce desde la puerta A hacia el cono del medio.','Dos pasos antes del cono, lleva la pierna atrás como para pasar hacia la puerta B.','Arrastra el balón por detrás del pie de apoyo con la parte de adentro, gira y vuelve rápido por la puerta A.','Haz cinco con el pie derecho y cinco con el izquierdo. Después pon a un compañero de defensa de verdad, que intente tapar el pase falso.'],
   coach:'Fíjate en el primer paso después del giro. Un buen giro de Cruyff termina con una arrancada rápida, no caminando.',
   labels:['Puerta A','Puerta B','Defensa','Pase falso','hacia B','Arrastra, gira','y vuelve rápido'],
   alt:'Montaje del ejercicio: la puerta A abajo, un cono de defensa en el medio y la puerta B arriba. El jugador conduce hacia arriba, amaga un pase hacia la puerta B, gira junto al cono y vuelve por la puerta A.'},
  history:['El movimiento lleva el nombre de Johan Cruyff, el capitán de Países Bajos. En el Mundial de 1974, en Alemania Occidental, Países Bajos jugó contra Suecia el 19 de junio en Dortmund. En el primer tiempo, con el lateral derecho sueco Jan Olsson marcándolo de cerca, Cruyff hizo como que iba a centrar, arrastró el balón por detrás del pie de apoyo y se fue hacia el otro lado.','El partido terminó 0 a 0, pero el giro se vio en todo el mundo y desde entonces lleva su nombre. Cruyff no inventó la idea: otros jugadores ya habían girado así y nadie sabe quién fue el primero. Él lo hizo famoso, y sigue siendo uno de los primeros movimientos que enseñan los entrenadores.'],
  sources:[{name:'Wikipedia (inglés): Cruyff turn',url:'https://en.wikipedia.org/wiki/Cruyff_turn'},{name:'Wikipedia (inglés): Grupo 3 del Mundial de 1974',url:'https://en.wikipedia.org/wiki/1974_FIFA_World_Cup_Group_3'}],
  links:[
   {path:'/books/cruyff',name:'La historia de Johan Cruyff (libro desplegable)',line:'Del Ajax a las canchas que construyó para los niños.'},
   {path:'/learn/soccer-terms/dribble',name:'¿Qué es un regate?',line:'Avanzar con el balón controlado.'},
   {path:'/learn/soccer-terms/cutback',name:'¿Qué es un centro atrás?',line:'También se llama así a un giro que lleva el balón por detrás del pie de apoyo.'},
   {path:'/learn/soccer-terms/step-over',name:'¿Qué es una bicicleta?',line:'Otro regate para engañar al defensa.'},
   {path:'/learn/soccer-drills/turn-and-go',name:'Ejercicio: gira y sal',line:'Practica giros rápidos y la arrancada.'},
   {path:'/learn/soccer-drills/receive-and-turn',name:'Ejercicio: recibe y gira',line:'Gira con el balón cuando te llega.'}],
  play:{line:'En Futbol Island tu jugador hace el giro de Cruyff en los partidos de la isla para escaparse de un defensa, y una pelota escondida también lo enseña.',
   where:'Busca la boya roja en el mar del tiburón ballena, frente a la costa noroeste de Summit Isle. Abre el paracaídas encima de ella y baja planeando para recoger la pelota del giro de Cruyff.'},
  posterAlt:'Un jugador frijol arrastra el balón por detrás del pie de apoyo en un giro de Cruyff'},
};
