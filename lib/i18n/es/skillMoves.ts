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
 'step-over':{
  name:'Bicicleta',
  title:'Cómo hacer la bicicleta: regate para niños en 3D',
  h1:'Cómo hacer la bicicleta',
  desc:'La bicicleta para niños: pasa el pie alrededor del balón, inclínate hacia un lado y sal por el otro. Seis pasos, un jugador 3D y un ejercicio.',
  answer:'Para hacer la bicicleta, conduce hacia el defensa y pasa un pie por encima y por delante del balón, sin tocarlo. Apoya ese pie abierto, al lado del balón, e inclina el cuerpo hacia ese lado para que el defensa se mueva. Después empuja el balón hacia el otro lado con la parte de afuera del otro pie y sal corriendo.',
  facts:{who:'Ronaldo Nazário, años 90',foot:'Exterior del otro pie',best:'Un defensa te espera de frente'},
  steps:[
   {name:'Ve hacia el defensa',say:'Conduce hacia el defensa trotando, con el balón justo delante, entre los pies. Acércate hasta unos dos pasos largos.'},
   {name:'Levanta el pie',say:'Levanta el pie que va a pasar y llévalo hacia la parte de adentro del balón. El otro pie aguanta todo tu peso.'},
   {name:'Pasa por encima',say:'Pasa el pie por encima y por delante del balón, de adentro hacia afuera. No toques el balón.'},
   {name:'Apoya e inclínate',say:'Apoya ese pie abierto, al lado del balón, e inclina el cuerpo y los hombros hacia ese lado. El defensa cree que vas por ahí.'},
   {name:'Sal por el otro lado',say:'Ahora empuja el balón hacia el otro lado con la parte de afuera del otro pie.'},
   {name:'Arranca',say:'Corre rápido detrás del balón, antes de que el defensa pueda volver. Dos toques rápidos y ya lo dejaste atrás.'}],
  when:{intro:'Usa la bicicleta cuando tienes un defensa delante, de frente, esperando a ver por qué lado sales. El amague le obliga a elegir un lado, y tú te vas por el otro.',
   items:['Un defensa está a unos dos pasos largos delante de ti, con los pies en paralelo y espacio a los dos lados.','Vas por la banda y el defensa va retrocediendo. Una bicicleta hacia la línea le hace cruzarse, y entonces tú te metes hacia el centro.','En un partido pequeño, con poco espacio, cuando quieres que el defensa cargue el peso en un pie antes de pasar o tirar.','No la uses si el defensa ya está encima de ti, o corre a tu lado a toda velocidad: no hay tiempo para rodear el balón. Mejor recorta, protege el balón o pásalo.']},
  mistakes:['Tocar el balón. El pie pasa alrededor del balón, no encima. Si le pegas sin querer, se va directo al defensa.','Mover solo el pie. El amague funciona cuando la cadera y los hombros se inclinan con el pie. Un pie solo no engaña a nadie.','Empezar demasiado lejos. Desde lejos, el defensa tiene tiempo de esperar y mirar. Hazla a unos dos pasos largos de él.','Demasiadas bicicletas. Con una o dos buenas basta. Cinco seguidas le dan tiempo al defensa para entrar y quitarte el balón.','Salir despacio después del amague. La bicicleta abre un hueco pequeño y por poco tiempo. Mete el balón ahí y acelera.'],
  drill:{name:'Elige una puerta',setup:'Un cono en el medio hace de defensa. Detrás hay dos puertas pequeñas de conos, una a la izquierda y otra a la derecha, a unos 5 metros del cono. Cada jugador tiene un balón.',
   steps:['Empieza a 10 metros del cono y conduce hacia él trotando.','Dos pasos largos antes del cono, haz la bicicleta hacia la puerta de la derecha e inclínate hacia ese lado.','Empuja el balón hacia el otro lado con la parte de afuera del otro pie y pasa por la puerta de la izquierda.','Haz cinco hacia cada lado, con los dos pies. Después un compañero se pone en el lugar del cono e intenta tocar el balón: si se inclina hacia el lado equivocado, marcas por la puerta libre.'],
   coach:'Mira los hombros, no los pies. Si los hombros no se inclinan con la bicicleta, el defensa no se la cree.',
   labels:['Puerta izquierda','Puerta derecha','Defensa','Bicicleta','a la derecha','Sal por la izquierda','y acelera'],
   alt:'Montaje del ejercicio: un cono de defensa en el medio, una puerta pequeña detrás a la izquierda y otra a la derecha. El jugador conduce hacia arriba, amaga hacia la puerta derecha con una bicicleta y se lleva el balón por la puerta izquierda.'},
  history:['En portugués este regate se llama pedalada, y en español, bicicleta. El delantero brasileño Ronaldo Nazário lo hizo famoso en todo el mundo a mediados de los años 90, y hoy lo usan atacantes de todas partes, entre ellos Cristiano Ronaldo y Neymar.','Nadie sabe con seguridad quién lo hizo primero. Algunas fuentes nombran al extremo argentino Pedro Calomino en los años 1910; otras, a jugadores de los años 20 y 30, como Luis Indaco en Argentina o Law Adam en Países Bajos. Es un regate antiguo, y sigue funcionando.'],
  sources:[{name:'Wikipedia (inglés): Step over',url:'https://en.wikipedia.org/wiki/Step_over'},{name:'Wikipedia (portugués): Pedalada',url:'https://pt.wikipedia.org/wiki/Pedalada'},{name:'Wikipedia: Bicicleta (fútbol)',url:'https://es.wikipedia.org/wiki/Bicicleta_(f%C3%BAtbol)'}],
  links:[
   {path:'/learn/soccer-terms/step-over',name:'¿Qué es una bicicleta?',line:'La palabra, sus otros nombres y cómo la defienden los defensas.'},
   {path:'/learn/soccer-terms/dummy',name:'¿Qué es dejar pasar el balón?',line:'Otra forma de engañar al defensa sin tocar el balón.'},
   {path:'/learn/soccer-terms/dribble',name:'¿Qué es un regate?',line:'Avanzar con el balón controlado.'},
   {path:'/learn/soccer-drills/one-v-one-two-goals',name:'Ejercicio: 1v1 a dos arcos pequeños',line:'Prueba tu bicicleta contra un defensa de verdad.'},
   {path:'/learn/soccer-drills/gates-dribbling',name:'Ejercicio: regate por las puertas',line:'Balón pegado y cambios de dirección rápidos.'},
   {path:'/books/ronaldo',name:'La historia de Ronaldo Nazário (libro desplegable)',line:'Cómo volvió después de dos lesiones de rodilla.'}],
  play:{line:'En Futbol Island tu jugador hace la bicicleta en los partidos en vivo de la isla, y los jugadores de la isla también la usan contra ti.',
   where:'Únete a un partido en vivo en una de las canchas de la isla, consigue el balón y ve hacia un defensa. Toca Trick (sin mantener Sprint): tu jugador hace una bicicleta. Vuelve a tocar para La Croqueta.'},
  posterAlt:'Un jugador frijol pasa un pie por encima del balón en una bicicleta'},
 'drag-back':{
  name:'Pisada hacia atrás',
  title:'Cómo hacer la pisada hacia atrás: regate para niños en 3D',
  h1:'Cómo hacer la pisada hacia atrás',
  desc:'La pisada hacia atrás para niños: apoya la suela en el balón, llévalo atrás cuando el defensa entra y gira. Seis pasos, un jugador 3D y un ejercicio.',
  answer:'Para hacer la pisada hacia atrás, frena el balón apoyando la suela del pie encima y hazlo rodar hacia ti, por debajo de tu cuerpo. La entrada del defensa llega adonde estaba el balón. Después gira y llévate el balón hacia el otro lado, al espacio que acabas de abrir.',
  facts:{who:'Ferenc Puskás, 1953',foot:'Suela del pie',best:'Un defensa se tira a quitarte el balón'},
  steps:[
   {name:'Conduce cerca',say:'Conduce hacia el defensa con toques cortos, el balón pegado al pie, para poder frenarlo en cualquier momento.'},
   {name:'Levanta el pie',say:'Deja de correr. El pie de apoyo aguanta todo tu peso mientras levantas el otro pie por encima del balón.'},
   {name:'Suela encima',say:'Apoya la suela encima del balón, con la punta un poco levantada. No lo pises fuerte: déjala ahí y empieza a rodarlo.'},
   {name:'Llévalo atrás',say:'Tira del balón hacia atrás con la suela, por debajo de tu cuerpo, y lleva el peso atrás sobre la pierna de apoyo. La entrada no toca nada.'},
   {name:'Gira',say:'Gira la cadera y la cabeza para alejarte del defensa y date la vuelta, con el balón siempre cerca.'},
   {name:'Sal por el otro lado',say:'Empuja el balón al espacio que tienes detrás y corre tras él, con tu cuerpo entre el defensa y el balón.'}],
  when:{intro:'Usa la pisada hacia atrás cuando un defensa se lanza a quitarte el balón, o cuando el camino está cerrado y tienes que cambiar de dirección sin perderlo.',
   items:['Un defensa estira la pierna para quitarte el balón. Llévalo atrás y su pie no encuentra nada.','Vas conduciendo hacia delante y el camino está cerrado. Pisa el balón hacia atrás, gira y pásale a un compañero que está detrás.','Cerca del arco, un defensa se tira delante de tu tiro. Lleva el balón atrás, deja que pase de largo y después patea.','En el futsal y en partidos pequeños en cancha dura, la suela es la forma más segura de guardar el balón con poco espacio.','No la uses si tienes un defensa justo detrás o a tu lado: al llevar el balón atrás se lo dejas a él. En ese caso, protege el balón.']},
  mistakes:['Pisar el balón con fuerza. Si aprietas demasiado, el balón se frena de golpe o se escapa. Apoya la suela y hazlo rodar.','Hacerla demasiado pronto. Si el defensa todavía está lejos, se para y espera. Hazla cuando ya se lanza a la entrada.','Llevarlo demasiado lejos. Rueda el balón más o menos un paso, para que quede debajo de ti y puedas volver a tocarlo.','Echarte hacia atrás. Deja el peso sobre el pie de apoyo, con la rodilla doblada, o te caes cuando el balón rueda.','No levantar la cabeza después. Ahora el espacio y tus compañeros están detrás de ti: mira antes de salir.'],
  drill:{name:'Supera la línea de entrada',setup:'Tres conos en fila forman la línea de entrada. Un compañero sin balón se pone justo detrás. Tú empiezas en una puerta de conos a 10 metros, con un balón.',
   steps:['Conduce hacia la línea de entrada con toques cortos.','Cuando tu compañero avanza y estira la pierna hacia el balón, apoya la suela encima y llévalo atrás.','Gira y vuelve rápido conduciendo por tu puerta de salida.','Al principio tu compañero solo hace como que entra. Cuando te salga fácil, intenta tocar el balón de verdad. Haz cinco con cada pie.'],
   coach:'Fíjate en el pie de apoyo. Si está flexionado y justo debajo del cuerpo, el jugador no pierde el equilibrio y gira rápido.',
   labels:['Línea de entrada','Compañero','Salida','El compañero','estira la pierna','Pisa atrás,','gira y sal'],
   alt:'Montaje del ejercicio: una puerta de salida abajo, una fila de tres conos en el medio y un compañero detrás. El jugador conduce hacia arriba, el compañero estira la pierna, el jugador lleva el balón atrás con la suela, gira y vuelve por la puerta de salida.'},
  history:['La pisada hacia atrás va unida a un gol famoso. El 25 de noviembre de 1953, Hungría jugó contra Inglaterra en el estadio de Wembley, en Londres. En el minuto 24, el capitán húngaro, Ferenc Puskás, tenía el balón cerca del arco cuando el capitán inglés, Billy Wright, fue a quitárselo.','Puskás llevó el balón hacia atrás con la suela de la bota, la entrada de Wright solo encontró el vacío y Puskás marcó. Hungría ganó el partido 6 a 3. Puskás no inventó la pisada hacia atrás, pero ese gol la hizo famosa.'],
  sources:[{name:'Wikipedia (inglés): el partido Inglaterra-Hungría de 1953',url:'https://en.wikipedia.org/wiki/Match_of_the_Century_(1953_England_v_Hungary_football_match)'}],
  links:[
   {path:'/learn/soccer-terms/shielding',name:'¿Qué es proteger el balón?',line:'Pon tu cuerpo entre el defensa y el balón.'},
   {path:'/learn/soccer-terms/tackle',name:'¿Qué es una entrada?',line:'Lo que intenta hacer el defensa, y cómo superarla.'},
   {path:'/learn/futsal-for-kids',name:'Futsal para niños',line:'El juego en cancha pequeña donde la suela se usa todo el tiempo.'},
   {path:'/learn/soccer-drills/turn-and-go',name:'Ejercicio: gira y sal',line:'Practica giros rápidos y la arrancada.'},
   {path:'/learn/soccer-drills/toe-taps-and-foundations',name:'Ejercicio: toques con la suela y de interior',line:'Toques con la suela que hacen fácil la pisada hacia atrás.'}],
  play:{line:'En Futbol Island tu jugador hace la pisada hacia atrás en los partidos en vivo de la isla, donde se llama pull-back.',
   where:'Únete a un partido en vivo en una de las canchas de la isla y consigue el balón. Cuando un defensa se acerque, mueve el stick hacia atrás, lejos del arco que atacas, y toca Trick: tu jugador lleva el balón atrás con la suela.'},
  posterAlt:'Un jugador frijol rueda el balón hacia atrás con la suela de la bota en una pisada hacia atrás'},
 'inside-cut':{
  name:'Recorte hacia dentro',
  title:'Cómo hacer el recorte hacia dentro: regate para niños en 3D',
  h1:'Cómo hacer el recorte hacia dentro',
  desc:'El recorte hacia dentro para niños: apoya junto al balón, crúzalo por delante de tu cuerpo con el interior del pie y arranca. Seis pasos y un ejercicio.',
  answer:'Para hacer el recorte hacia dentro, apoya el pie de apoyo al lado del balón, pasa el otro pie por la parte de afuera del balón y crúzalo de golpe por delante de tu cuerpo con la parte de adentro del pie. Después gira la cadera y corre detrás del balón, mientras el defensa sigue corriendo hacia el otro lado.',
  facts:{who:'',foot:'Interior del pie',best:'Un defensa corre a tu lado'},
  steps:[
   {name:'Conduce',say:'Corre con el balón justo delante del pie con el que vas a recortar, con la cabeza levantada para ver dónde está el defensa.'},
   {name:'Apoya',say:'Pon el otro pie al lado del balón y un poco por detrás, con la rodilla doblada. Te va a sostener durante el recorte.'},
   {name:'Rodea el balón',say:'Pasa el pie del recorte por delante del balón hasta su lado de afuera, con la punta un poco girada hacia dentro.'},
   {name:'Crúzalo',say:'Engancha el balón con la parte de adentro del pie y crúzalo de golpe por delante de tu cuerpo y de tu pie de apoyo.'},
   {name:'Gira con él',say:'La cadera, los hombros y la cabeza siguen al balón hacia su nuevo camino. Agáchate y empuja con el pie de apoyo.'},
   {name:'Acelera',say:'Corre rápido detrás del balón hacia el espacio libre. El defensa sigue corriendo hacia el otro lado.'}],
  when:{intro:'Usa el recorte hacia dentro cuando un defensa corre a tu lado o se te acerca de frente, y el espacio que necesitas está al otro lado de tu cuerpo. Es un solo toque seco, así que sirve a toda velocidad.',
   items:['Un defensa te persigue por la banda, corriendo por fuera. Recorta el balón hacia dentro y él sigue de largo.','Vas conduciendo hacia el córner y el camino está cerrado. Recorta hacia el centro, donde están tus compañeros.','Un defensa te sale de frente y se inclina hacia un lado. Cruza el balón por delante de él hacia el otro.','Quieres tirar con tu pierna buena. Recorta antes hacia dentro para dejarte el balón en ese pie y ver el arco.','No lo uses si el centro está lleno de defensas: al recortar hacia dentro te metes justo entre ellos. Sigue por la banda o pasa el balón.']},
  mistakes:['Recortar muy suave. Un toque flojo deja el balón cerca de los pies del defensa. Crúzalo fuerte, uno o dos pasos largos.','El pie de apoyo, lejos del balón. Ponlo cerca, al lado y un poco por detrás del balón, o no podrás rodearlo.','El cuerpo sigue hacia el otro lado. Agáchate y gira la cadera con el balón, o te resbalas y te caes.','Recortar demasiado pronto. Espera a que el defensa esté a tu altura y corriendo fuerte: así no puede frenar a tiempo.','Recortar solo con tu pierna buena. Los defensas aprenden enseguida hacia dónde vas siempre. Practícalo con los dos pies.'],
  drill:{name:'Recorta al perseguidor',setup:'Dos conos forman una puerta pequeña a la izquierda, a unos 15 metros por delante. Tú empiezas a la derecha con un balón. Un compañero sin balón se pone justo por fuera de ti, a tu altura.',
   steps:['Conduce recto hacia delante trotando. Tu compañero trota a tu lado, por fuera.','Cuando llegues a la altura de la puerta, apoya el pie de apoyo y cruza el balón por delante de tu cuerpo con la parte de adentro del otro pie.','Corre rápido y pasa por la puerta antes de que tu compañero pueda darse la vuelta.','Haz cinco recortando con el pie derecho hacia la izquierda. Después cambia de lado y recorta con el izquierdo hacia la derecha.'],
   coach:'Escucha el recorte: un toque seco, no un empujón suave. Después mira los dos primeros pasos: tienen que ser rápidos y bajos.',
   labels:['Puerta','Compañero','El compañero','sigue recto','Recorta hacia dentro,','por delante del cuerpo'],
   alt:'Montaje del ejercicio: una puerta pequeña arriba a la izquierda, el jugador con balón abajo a la derecha y un compañero justo por fuera. El jugador conduce hacia arriba, el compañero sigue recto y el jugador recorta el balón hacia dentro y pasa por la puerta.'},
  history:[],sources:[],
  links:[
   {path:'/learn/soccer-terms/dribble',name:'¿Qué es un regate?',line:'Avanzar con el balón controlado.'},
   {path:'/learn/soccer-terms/weak-foot',name:'¿Qué es la pierna menos hábil?',line:'Por qué el recorte tiene que salir con los dos pies.'},
   {path:'/learn/soccer-terms/jockeying',name:'¿Qué es temporizar?',line:'Cómo frena un defensa al que conduce, y por qué un recorte seco lo supera.'},
   {path:'/learn/soccer-drills/cone-weave-dribbling',name:'Ejercicio: zigzag entre conos',line:'Muchos recortes pequeños con el interior de los dos pies.'},
   {path:'/learn/soccer-drills/one-v-one-to-end-zones',name:'Ejercicio: 1v1 a las zonas finales',line:'Usa el recorte contra un defensa de verdad.'}],
  play:{line:'En Futbol Island los jugadores de la isla usan el recorte hacia dentro en los partidos en vivo cuando un defensa corre a su lado.',
   where:'Únete a un partido en vivo en una de las canchas de la isla y mira a los que conducen: cuando un defensa corre a su lado, muchas veces recortan el balón hacia dentro. Fíjate bien y después gira de golpe con el stick para cambiar de dirección igual.'},
  posterAlt:'Un jugador frijol cruza el balón por delante del cuerpo con el interior del pie en un recorte hacia dentro'},
};
