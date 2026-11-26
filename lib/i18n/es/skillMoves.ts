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
 /** the Spanish name takes "la" ("Mira la finta de cuerpo en 3D"); default "el" */
 fem?:boolean;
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
  desc:'El giro de Cruyff para niños: amaga un pase, arrastra el balón detrás del pie de apoyo y sal hacia el otro lado. Seis pasos, un jugador 3D y un ejercicio.',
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
 // Batch B (Nov 26 2026): body feint + scissors. Names: "finta de cuerpo" (the catalog's name; "amague" is the everyday word in
 // much of Latin America, said in the answer). "Tijera" is the catalog's name, but in Spanish football "tijera" also means the
 // overhead scissor kick and the site's own term page lists it as another name for the bicicleta, so the page says which tijera it
 // is (the bicicleta the other way round, "bicicleta inversa") and that the ball never leaves the ground.
 'body-feint':{
  name:'Finta de cuerpo',fem:true,
  title:'Cómo hacer la finta de cuerpo: regate para niños en 3D',
  h1:'Cómo hacer la finta de cuerpo',
  desc:'La finta de cuerpo para niños: baja el hombro, amaga hacia un lado y sal por el otro con el exterior del pie. Seis pasos y un jugador 3D.',
  answer:'Para hacer la finta de cuerpo, conduce hacia el defensa, baja el hombro y da un paso hacia un lado como si fueras a salir por ahí. Cuando el defensa se inclina contigo, empuja con ese pie y llévate el balón hacia el otro lado con el exterior del otro pie. Mientras amagas, el balón no se mueve: todo el engaño lo hace tu cuerpo. En muchos países a este regate también lo llaman amague.',
  facts:{who:'Stanley Matthews, años 30',foot:'Exterior del pie',best:'Un defensa espera a ver por dónde sales'},
  steps:[
   {name:'Conduce',say:'Conduce derecho hacia el defensa con el balón cerca. Levanta la cabeza y espera a estar a unos dos pasos largos de él.'},
   {name:'Baja el hombro y amaga',say:'Baja el hombro y saca tu pie bueno hacia un lado, junto al balón, como si fueras a salir por ahí.'},
   {name:'Que se lo crea',say:'Deja caer de verdad tu peso sobre ese pie e inclínate encima, con la cabeza y la mirada hacia ese lado. El defensa se inclina contigo.'},
   {name:'Empuja',say:'Empuja fuerte con ese pie hacia el otro lado. Tu otro pie se acerca al balón.'},
   {name:'Toque con el exterior',say:'Toca el balón hacia el otro lado con el exterior de tu otro pie, por el hueco que acaba de dejar el defensa.'},
   {name:'Arranca',say:'Corre detrás del balón con zancadas fuertes, antes de que el defensa recupere el equilibrio.'}],
  when:{intro:'Usa la finta de cuerpo cuando un defensa está delante de ti, esperando a ver por qué lado vas a salir. Necesitas un poco de espacio: unos dos pasos largos entre tú y él.',
   items:['Un defensa está de frente, quieto, listo para reaccionar a tu primer movimiento.','Vas por la banda y el defensa espera a que elijas: hacia dentro o pegado a la línea.','Estás en un uno contra uno cerca de la mitad de la cancha y quieres pasar rápido, sin trucos difíciles.','Tienes que superar a alguien a toda velocidad: la finta dura un momento y el balón sigue rodando.','No la uses cuando el defensa ya viene corriendo a por ti, o está tan cerca que puede tocar el balón. En ese caso, pasa o protege el balón con el cuerpo.']},
  mistakes:['Mover solo la cabeza o los brazos. El defensa mira el balón y tus caderas, así que las caderas y el hombro tienen que ir con el paso falso.','Amagar demasiado cerca del defensa. Si alcanza el balón, te lo quita. Empieza la finta a unos dos pasos largos.','Tocar el balón durante el amague. En la finta de cuerpo el balón se queda quieto; solo tu cuerpo va hacia un lado.','Tardar en tocar después del amague. En cuanto el defensa se inclina, saca el balón hacia el otro lado y corre.','Amagar siempre hacia el mismo lado. Un buen defensa lo aprende. Practica hacia los dos lados y con los dos pies.'],
  drill:{name:'Elige la puerta',setup:'Un cono en el medio hace de defensa. Detrás hay dos puertas de conos, una a la izquierda y otra a la derecha, a unos 10 metros de la salida. Cada jugador tiene un balón.',
   steps:['Conduce desde la salida derecho hacia el cono del medio.','Dos pasos largos antes del cono, baja el hombro y da un paso hacia la puerta derecha.','Empuja y llévate el balón a la izquierda con el exterior del pie izquierdo, y pasa por la puerta izquierda.','Haz cinco hacia cada lado. Después un compañero se pone en el cono del medio como defensa y dice en voz alta el lado que cree.'],
   coach:'Fíjate en las caderas. Si las caderas van con el paso falso, el defensa se lo cree. Si solo se mueve la cabeza, no engañas a nadie.',
   labels:['Puerta izquierda','Puerta derecha','Defensa','Amago a la','derecha','Toque de exterior','hacia la izquierda'],
   alt:'Montaje del ejercicio: un cono de defensa en el medio y una puerta detrás a cada lado. El jugador conduce, amaga hacia la puerta derecha y sale con el balón por la puerta izquierda.'},
  history:['Stanley Matthews, un extremo inglés que jugó en el Stoke City y en el Blackpool, fue uno de los regateadores más famosos de la historia. Lo apodaban el Mago del Regate.','De joven, en los años treinta, sumó a sus trucos un doble quiebro de cintura: inclinarse hacia un lado y después hacia el otro justo cuando el defensa se lanzaba a quitarle el balón. No inventó la idea de engañar con el cuerpo, y nadie sabe quién fue el primero, pero la hizo famosa. En 1965 fue el primer futbolista nombrado caballero, Sir Stanley Matthews.'],
  sources:[{name:'Wikipedia (inglés): Stanley Matthews',url:'https://en.wikipedia.org/wiki/Stanley_Matthews'}],
  links:[
   {path:'/learn/soccer-terms/dummy',name:'¿Qué es dejar pasar el balón?',line:'Un amague de pase o de tiro que manda al defensa hacia el lado equivocado.'},
   {path:'/learn/soccer-terms/dribble',name:'¿Qué es un regate?',line:'Avanzar con el balón controlado.'},
   {path:'/learn/soccer-terms/jockeying',name:'¿Qué es temporizar?',line:'Cómo espera un defensa, y por qué una finta lo supera.'},
   {path:'/learn/soccer-terms/step-over',name:'¿Qué es una bicicleta?',line:'Una finta en la que el pie rodea el balón.'},
   {path:'/learn/soccer-drills/sharks-and-minnows',name:'Ejercicio: tiburones y pececitos',line:'Conduce entre perseguidores: prueba una finta con cada tiburón.'},
   {path:'/games/soccer-runner-game',name:'Breakaway Run',line:'El juego de carreras de la sala de juegos, donde una finta de cuerpo supera a una línea de defensas.'}],
  play:{line:'En Futbol Island tu jugador usa la finta de cuerpo en los partidos de la isla para superar a un defensa que lo espera de frente, y en Breakaway Run una finta a tiempo supera a una línea de defensas.',
   where:'Entra en la sala de juegos de la isla y juega a Breakaway Run. Cuando una línea de defensas te cierre el paso, toca el botón de regate justo antes de llegar.'},
  posterAlt:'Un jugador frijol baja el hombro y da un paso hacia un lado en una finta de cuerpo'},
 'scissors':{
  name:'Tijera',fem:true,
  title:'Cómo hacer la tijera: regate para niños en 3D',
  h1:'Cómo hacer la tijera (regate)',
  desc:'La tijera para niños: cruza el pie por delante del balón, inclínate y sácalo hacia el otro lado. Siete pasos, un jugador 3D y un ejercicio.',
  answer:'Para hacer la tijera, saca tu pie bueno hacia fuera y crúzalo por delante del balón, de fuera hacia dentro, sin tocarlo, y apóyalo al otro lado. Inclínate hacia ese lado para que el defensa te siga; después vuelve a poner el peso en el otro pie y saca el balón hacia el otro lado con el exterior del mismo pie. Es como una bicicleta al revés, por eso también la llaman bicicleta inversa. No es la tijera de remate por el aire: aquí el balón nunca sale del suelo.',
  facts:{who:'Un regate clásico de extremo',foot:'Exterior del mismo pie',best:'Un defensa retrocede delante de ti'},
  steps:[
   {name:'Conduce',say:'Conduce hacia el defensa con el balón justo delante de ti y la cabeza levantada.'},
   {name:'Saca el pie',say:'Levanta tu pie bueno y llévalo hacia fuera, al lado de fuera del balón.'},
   {name:'Cruza por delante',say:'Pasa ese pie por delante del balón, de fuera hacia dentro, sin tocarlo.'},
   {name:'Apoya e inclínate',say:'Apoya el pie al otro lado del balón e inclínate hacia ahí, como si fueras a salir por ese lado. El defensa también se inclina.'},
   {name:'Cambia el peso',say:'Vuelve a poner el peso en tu otro pie y trae el pie bueno otra vez junto al balón.'},
   {name:'Toque con el exterior',say:'Saca el balón hacia el otro lado con el exterior del mismo pie.'},
   {name:'Arranca',say:'Corre detrás del balón por el lado que acaba de dejar el defensa.'}],
  when:{intro:'Usa la tijera cuando conduces hacia un defensa que va retrocediendo delante de ti, y quieres que se incline hacia un lado antes de salir por el otro.',
   items:['Un defensa retrocede mientras conduces hacia él, guardando la distancia y esperando.','El defensa ya vio tu bicicleta una vez. La tijera rodea el balón al revés, así que parece otra cosa.','Vas por la banda y quieres salir pegado a la línea, pero antes necesitas que el defensa se incline hacia dentro.','Tienes un poco de espacio y de tiempo: la tijera necesita un movimiento grande de la pierna.','No la uses cuando un defensa ya está tan cerca que te toca, o te persigue por detrás. En ese caso, haz un toque rápido o pasa.']},
  mistakes:['Tocar el balón con el pie que cruza. El pie pasa por delante del balón, cerca, pero nunca encima.','Un movimiento muy pequeño. Si el pie solo se menea, el defensa no se mueve. Hazlo grande, que parezca un toque de verdad.','No inclinarte. El pie solo no engaña: los hombros y las caderas tienen que ir con él.','Cruzar el pie por detrás del balón. En la tijera el pie pasa por DELANTE, entre el balón y el defensa.','Perder el equilibrio. Después de cruzar, pon el peso en el otro pie antes de sacar el balón, o te caes.'],
  drill:{name:'Eslalon de tijeras',setup:'Cuatro conos en fila, a 3 metros uno de otro, con una puerta de conos a cada lado al final. Cada jugador tiene un balón.',
   steps:['Lleva el balón caminando hasta el primer cono y haz una tijera lenta: saca el pie, cruza por delante, apoya y sácalo hacia el otro lado.','Conduce hasta el siguiente cono y haz otra con el otro pie.','Después del último cono, termina con una tijera y sal por la puerta del lado hacia el que sacaste el balón.','Cuando te salga fácil, ve más rápido. Después pruébala contra un compañero que camina hacia atrás delante de ti.'],
   coach:'Al principio dilo en voz alta: fuera, cruza, apoya, fuera. Decir el ritmo ayuda a los pies a aprender el orden.',
   labels:['Puerta','Puerta','Conos','Una tijera','en cada cono','La última:','sal por la puerta'],
   alt:'Montaje del ejercicio: cuatro conos en fila y una puerta a cada lado al final. El jugador conduce por la fila haciendo una tijera en cada cono y sale con el balón por una puerta.'},
  history:[],sources:[],
  links:[
   {path:'/learn/soccer-terms/step-over',name:'¿Qué es una bicicleta?',line:'La gemela de la tijera: el pie rodea el balón hacia el otro lado.'},
   {path:'/learn/soccer-terms/dummy',name:'¿Qué es dejar pasar el balón?',line:'Un amague que hace que el defensa se mueva hacia el lado equivocado.'},
   {path:'/learn/soccer-terms/jockeying',name:'¿Qué es temporizar?',line:'Por qué se puede engañar a un defensa que retrocede.'},
   {path:'/learn/soccer-terms/weak-foot',name:'¿Qué es la pierna menos hábil?',line:'Practica la tijera con los dos pies.'},
   {path:'/learn/soccer-drills/cone-weave-dribbling',name:'Ejercicio: zigzag entre conos',line:'Balón pegado entre conos, la base del eslalon.'}],
  play:{line:'En Futbol Island tu jugador usa la tijera en los partidos de la isla para superar a un defensa que lo espera de frente, y en la sala de juegos puedes hacer una con tu propio balón.',
   where:'Entra en la sala de juegos de la isla y toca Scissors (o pulsa C) para hacer una tijera con tu balón mientras caminas entre las máquinas.'},
  posterAlt:'Un jugador frijol cruza el pie por delante del balón en una tijera'},
};
