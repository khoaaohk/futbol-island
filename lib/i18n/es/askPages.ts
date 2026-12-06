import type {QuizQuestion} from '@/lib/site/guideQuiz';
import type {Words} from './gapPages';
/**
 * The question pages in Spanish (Dec 5 2026; English, drawings and sources: lib/site/askPages.ts). Same keys and block ids; the
 * words are written for Spanish speakers, not translated line by line: the positions page becomes "las posiciones en inglés",
 * the U-number page explains "Sub-17" and the regional category names, the lineup page is "el once inicial".
 */
const q=(qq:string,options:string[],correct:number,explain:string):QuizQuestion=>{
 let h=7;for(const c of qq+explain)h=(h*31+c.charCodeAt(0))>>>0;
 const right=options[correct],rest=options.filter((_,i)=>i!==correct),at=h%options.length;rest.splice(at,0,right);
 return {q:qq,options:rest,correct:at,explain};};
const QUIZ={label:'Quiz rápido',value:'3 preguntas'};

export const ASK_ES:Record<string,Words>={
 'direct-vs-indirect':{hubName:'Reglas del fútbol',crumb:'Tiro libre directo e indirecto',rail:'Directo o indirecto',
  title:'Tiro libre directo e indirecto: la diferencia, para niños',
  desc:'Tiro libre directo e indirecto: qué faltas dan cada uno, por qué el indirecto necesita un segundo toque para ser gol y qué significa el brazo en alto.',
  h1:'Tiro libre directo e indirecto: ¿en qué se diferencian?',
  answer:'Con un tiro libre directo puedes meter gol de un solo disparo en la portería rival. Con uno indirecto, el gol solo vale si otro jugador, de cualquier equipo, toca el balón antes. El árbitro avisa que es indirecto levantando un brazo bien recto, y no lo baja hasta que llega ese segundo toque o el balón sale.',
  facts:[{label:'Directo',value:'Vale el gol de un disparo'},{label:'Indirecto',value:'Necesita un segundo toque'},{label:'Brazo arriba',value:'Es indirecto'},QUIZ],
  blocks:{
   'compare':{title:'Directo e indirecto, lado a lado',head:['','Tiro libre directo','Tiro libre indirecto'],rows:[
    ['¿Gol de un disparo?','Sí, en el arco rival','No: otro jugador tiene que tocarlo antes'],
    ['El brazo del árbitro','Señala hacia dónde va el tiro','Arriba, recto, hasta el segundo toque o hasta que el balón sale'],
    ['Se pita por','Faltas sobre un jugador (zancadilla, empujón, agarrón) y mano','Juego peligroso, obstruir sin contacto, protestar, fuera de juego y algunas faltas del portero'],
    ['Falta dentro del área propia','Penal','Tiro libre indirecto desde el lugar de la falta'],
    ['Entra directo en el arco rival','Gol','Saque de meta para el rival'],
    ['Entra directo en el arco propio','Córner para el rival','Córner para el rival']],
    note:'En los dos: el balón quieto, los rivales a 9,15 m como mínimo y quien patea no puede volver a tocarlo hasta que lo toque otro.'},
   'referee':{title:'Mira el brazo del árbitro',intro:'Antes de que nadie patee, el brazo del árbitro ya dice qué tipo de tiro libre es.',caption:'La señal clave es la del indirecto: mientras el brazo está arriba, un disparo directo al arco no vale.',
    signals:{direct:{name:'Tiro libre directo',who:'Árbitro',means:'Señala con un brazo hacia dónde va el tiro.',next:'Quien patea puede tirar directo al arco.'},
     indirect:{name:'Tiro libre indirecto',who:'Árbitro',means:'Levanta un brazo bien recto y lo mantiene arriba.',next:'Lo baja cuando otro jugador toca el balón o cuando sale. Un gol directo no valdría.'},
     advantage:{name:'Ventaja (siga, siga)',who:'Árbitro',means:'Extiende los dos brazos hacia delante.',next:'No hay tiro libre: parar el juego ayudaría al equipo que hizo la falta.'}}},
   'direct-fouls':{title:'Faltas de tiro libre directo',items:[
    'Cargar, saltar sobre, patear, empujar, golpear, entrar o poner la zancadilla a un rival de forma imprudente, temeraria o con fuerza excesiva. Intentarlo también cuenta.',
    'Agarrar a un rival o frenarlo con el cuerpo.','La mano, salvo el portero dentro de su propia área.','Morder o escupir a alguien.',
    'Lanzar un objeto al balón, a un rival o al árbitro, o tocar el balón con un objeto en la mano.']},
   'indirect-calls':{title:'Cuándo es indirecto',items:[
    'Jugar de forma peligrosa sin tocar al rival, por ejemplo levantar el pie a la altura de su cabeza.','Cortarle el paso a un rival sin contacto.',
    'Protestar o decir palabras o hacer gestos ofensivos.','No dejar que el portero suelte el balón, o patearlo mientras lo suelta.','Estar en fuera de juego.',
    'El portero que agarra con las manos un pase con el pie de un compañero o un saque de banda suyo, o que vuelve a tocarlo con las manos después de soltarlo.',
    'En el fútbol 7 de Estados Unidos (U9 y U10), que el portero despeje de volea o de bote pronto.']},
   'tip':{title:'Consejo del entrenador',text:'Cerca del arco, el indirecto necesita dos toques. Lo más sencillo: un pase corto a un compañero que dispara de primera. Los defensores pueden ponerse sobre su línea de gol entre los postes, aunque estén a menos de 9,15 m.'}},
  faq:[{q:'¿Se puede hacer gol directo de un tiro libre indirecto?',a:'No. Si entra directo en el arco rival, el árbitro da saque de meta. Otro jugador, de cualquier equipo, tiene que tocar el balón antes.'},
   {q:'¿La mano es tiro libre directo o indirecto?',a:'Directo, o penal si ocurre dentro del área del jugador que la hace. Solo el portero puede tocarla con la mano dentro de su propia área.'},
   {q:'¿Por qué el árbitro levanta el brazo en un tiro libre?',a:'Porque es indirecto. El brazo sigue arriba hasta que otro jugador toca el balón o sale, así todos saben que un disparo directo no valdría.'},
   {q:'¿Desde dónde se saca un indirecto dentro del área chica?',a:'Si el equipo atacante lo recibe dentro del área chica rival, se saca desde la línea del área chica, en el punto más cercano a la falta.'}],
  quizName:'tiro libre directo e indirecto',quiz:[
   q('Un jugador pone la zancadilla a un rival en el centro de la cancha. ¿Qué pita el árbitro?',['Tiro libre directo','Tiro libre indirecto','Saque de banda'],0,'La zancadilla es una falta sobre un jugador: tiro libre directo.'),
   q('Un tiro libre indirecto entra directo al arco sin que nadie lo toque. ¿Qué pasa?',['Saque de meta para el rival','Gol','Se repite'],0,'El indirecto necesita el toque de otro jugador; directo al arco es saque de meta.'),
   q('El árbitro mantiene un brazo arriba. ¿Qué significa?',['Que el tiro libre es indirecto','Que fue gol','Que siga el juego'],0,'El brazo en alto indica indirecto y se queda arriba hasta el segundo toque.')],
  tryIt:[{name:'Quiz del tiro libre',line:'Pon a prueba lo que sabes del tiro libre y la barrera'},{name:'Señales del árbitro',line:'Cada señal con el brazo y la bandera, dibujada'},{name:'Saca un tiro libre corto',line:'Una lección gratis del juego: pásala corta y dispara'}],
  links:[{name:'Faltas y tiros libres',line:'Cada falta y cómo se reanuda'},{name:'La barrera',line:'Dónde se pone y por qué'},{name:'El penal',line:'Una falta de directo en el área'},{name:'La mano',line:'Cuándo es mano'},{name:'El fuera de juego',line:'Se castiga con indirecto'},{name:'¿Se puede marcar directo?',line:'Saque de banda, córner, saque de meta y más'}],
  about:'Tiro libre directo e indirecto en el fútbol',imageAlt:'Diagrama de un tiro libre con la barrera a 9,15 m',
  sources:'Fuentes: Reglas de Juego de la IFAB, Regla 5 (señales del árbitro), Regla 11 (fuera de juego), Regla 12 (qué faltas dan tiro libre directo o indirecto) y Regla 13 (tiros libres: los 9,15 m, la excepción de la línea de gol, el área chica, un tiro que entra directo en cualquier arco); normas de fútbol reducido de U.S. Soccer (fútbol 7: sin despejes de volea).'},

 'score-directly':{hubName:'Reglas del fútbol',crumb:'Gol directo de una reanudación',rail:'¿Gol directo?',
  title:'¿Se puede hacer gol directo de saque de banda o de córner?',
  desc:'Qué reanudaciones pueden ser gol directo: saque inicial, de meta, córner, tiro libre directo y penal sí; saque de banda, indirecto y balón a tierra no.',
  h1:'¿Se puede hacer gol directo de un saque de banda, un córner o un saque de meta?',
  answer:'Sí se puede marcar directo de un saque inicial, un saque de meta, un córner, un tiro libre directo y un penal, pero solo en el arco rival. No se puede de un saque de banda, de un tiro libre indirecto ni de un balón a tierra: si uno de ellos entra directo en el arco rival, el árbitro da saque de meta.',
  facts:[{label:'Pueden ser gol',value:'5 reanudaciones'},{label:'No pueden',value:'Banda, indirecto, balón a tierra'},{label:'Cancha',value:'Toca una reanudación'},QUIZ],
  blocks:{
   'restart-map':{title:'Las reanudaciones en la cancha',intro:'Nuestro equipo ataca hacia arriba. Toca una reanudación para ver si puede entrar directo.',
    pitchTitle:'Dónde se saca cada reanudación y si puede ser gol directo',pitchDesc:'Cancha de 11v11 atacando hacia arriba. Saque inicial en el centro, saque de meta en nuestra área chica, córner en la esquina contraria, saque de banda en la banda izquierda, un tiro libre directo y uno indirecto fuera del área, el punto penal y un balón a tierra en nuestro campo.',
    more:'Directo quiere decir que nadie más tocó el balón. Si otro jugador lo toca en el camino, de cualquier equipo, el gol vale (el balón a tierra necesita dos jugadores).',
    spots:{ko:{abbr:'SI',name:'Saque inicial',job:'Sí. Puede entrar directo en el arco rival. En el arco propio: córner para el rival.'},
     gk:{abbr:'SM',name:'Saque de meta',job:'Sí, en el arco rival (tiene que cruzar toda la cancha, así que casi nunca pasa). En el arco propio: córner para el rival.'},
     ck:{abbr:'CK',name:'Córner',job:'Sí. Un córner que entra directo vale: es el famoso gol olímpico.'},
     ti:{abbr:'SB',name:'Saque de banda',job:'No. Directo al arco rival: saque de meta. Directo al arco propio: córner para el rival.'},
     df:{abbr:'TD',name:'Tiro libre directo',job:'Sí, en el arco rival. En el propio: córner para el rival.'},
     if:{abbr:'TI',name:'Tiro libre indirecto',job:'No, hasta que lo toque otro jugador. Directo al arco: saque de meta.'},
     pk:{abbr:'P',name:'Penal',job:'Sí. El penal es un disparo directo desde 11 m.'},
     db:{abbr:'BT',name:'Balón a tierra',job:'No. Tienen que tocarlo al menos dos jugadores antes del gol. Directo: saque de meta (o córner si es en el arco propio).'}}},
   'restarts':{title:'Cada reanudación: ¿puede entrar directo?',head:['Reanudación','¿Gol directo?','Directo al arco rival','Directo al arco propio'],rows:[
    ['Saque inicial','Sí','Gol','Córner para el rival'],['Saque de meta','Sí','Gol','Córner para el rival'],['Córner','Sí','Gol (gol olímpico)','Córner para el rival'],
    ['Tiro libre directo','Sí','Gol','Córner para el rival'],['Penal','Sí','Gol','No puede pasar'],
    ['Saque de banda','No','Saque de meta','Córner para el rival'],['Tiro libre indirecto','No','Saque de meta','Córner para el rival'],['Balón a tierra','No','Saque de meta','Córner para el rival']],
    note:'Un equipo nunca se mete un autogol directo de su propia reanudación: el rival recibe un córner.'},
   'more-rules':{title:'Más reglas',items:[
    'El portero puede marcar con el pie desde cualquier lugar, incluso desde su área. Si lanza el balón con la mano directo al arco rival, no es gol: es saque de meta.',
    'Para que sea gol, el balón entero tiene que pasar entero la línea de gol, entre los postes y debajo del travesaño.',
    'En el futsal el balón vuelve con un saque de banda con el pie, y tampoco se puede marcar directo de ese saque.']},
   'tip':{title:'Consejo del entrenador',text:'Los niños cerca del arco rival a menudo intentan meter el saque de banda directo. Explícales que solo le regala un saque de meta al rival: mejor lanzarlo a los pies de un compañero para que dispare.'}},
  faq:[{q:'¿Se puede hacer gol de saque de banda?',a:'No. Si entra directo en el arco rival es saque de meta; si entra en el propio, córner para el rival.'},
   {q:'¿Vale el gol olímpico?',a:'Sí. Un córner que entra directo en el arco vale. Pasa poco porque el ángulo desde la esquina es muy cerrado.'},
   {q:'¿Se puede hacer gol de saque de meta?',a:'Sí, en el arco rival. El balón tiene que recorrer casi toda la cancha, así que es rarísimo.'},
   {q:'¿Se puede hacer gol desde el saque inicial?',a:'Sí. El saque inicial puede entrar directo en el arco rival. En el propio, el rival saca de córner.'}],
  quizName:'goles de reanudaciones',quiz:[
   q('Un saque de banda entra directo en el arco rival. ¿Qué pasa?',['Saque de meta para el rival','Gol','Córner'],0,'No se puede marcar directo de saque de banda: es saque de meta.'),
   q('Un córner entra directo en el arco. ¿Vale?',['Sí, es gol olímpico','No','Solo en fútbol infantil'],0,'Se puede marcar directo de córner contra el rival.'),
   q('¿Cuál de estos puede ser gol directo?',['Un saque de meta','Un saque de banda','Un tiro libre indirecto'],0,'El saque de meta puede entrar directo en el arco rival; los otros dos no.')],
  tryIt:[{name:'Quiz del córner y el saque de meta',line:'Diez preguntas sobre las dos reanudaciones'},{name:'Quiz del saque de banda',line:'Pies, manos y desde dónde sacar'},{name:'Reanudaciones en el juego',line:'Una lección gratis del juego: dale dos opciones al portero'}],
  links:[{name:'El saque inicial',line:'Cómo empieza cada tiempo'},{name:'El córner',line:'Desde el arco de esquina'},{name:'El saque de banda',line:'Los dos pies, las dos manos'},{name:'El saque de meta',line:'Desde el área chica'},{name:'El balón a tierra',line:'Para quién y dónde'},{name:'Tiro libre directo e indirecto',line:'Qué faltas dan cada uno'}],
  about:'Goles directos de las reanudaciones del fútbol',imageAlt:'Diagrama del saque inicial en el centro de la cancha',
  sources:'Fuentes: Reglas de Juego de la IFAB, Regla 8 (saque inicial y balón a tierra), Regla 10 (el gol; no vale un lanzamiento con la mano del portero), Regla 13 (tiros libres), Regla 14 (penal), Regla 15 (saque de banda), Regla 16 (saque de meta) y Regla 17 (córner); Reglas de Juego del Futsal de la FIFA, Regla 15 (saque de banda).'},

 'explain-offside':{hubName:'Reglas del fútbol',crumb:'Explicar el fuera de juego',rail:'Explicar el fuera de juego',
  title:'Cómo explicar el fuera de juego a niños: guía para padres',
  desc:'Cómo explicar el fuera de juego a un niño en cinco pasos: para qué sirve, los dos rivales en el pase, cuándo no existe y un juego para practicarlo.',
  h1:'Cómo explicar el fuera de juego a los niños',
  answer:'Dile esto: cuando un compañero te pasa el balón hacia delante, tiene que haber al menos dos rivales (casi siempre el portero y un defensa) a tu altura o entre tú y su línea de gol. Si no los hay, y estás en su campo y por delante del balón, estás en fuera de juego en cuanto juegas el balón o participas en la jugada.',
  facts:[{label:'Cuenta',value:'2 rivales'},{label:'Se mira',value:'En el pase'},{label:'Nunca hay fuera de juego',value:'Banda, córner, saque de meta'},QUIZ],
  blocks:{
   'steps':{title:'Explícalo en cinco pasos',steps:[
    {t:'Empieza por el porqué',d:'Sin esta regla, un jugador podría esperar todo el partido junto al arco rival a que le llegue un pelotazo. La regla obliga a jugar en equipo.'},
    {t:'Congela el momento del pase',d:'El fuera de juego se mira cuando el compañero toca el balón, no cuando te llega. Correr y pasar a los defensas después del pase está permitido.'},
    {t:'Cuenta dos rivales',d:'En ese instante, dos rivales tienen que estar a tu altura o más cerca de su línea de gol. El portero suele ser uno de ellos. A la misma altura es posición correcta.'},
    {t:'Añade las salidas fáciles',d:'No hay fuera de juego en tu propio campo, si estás a la altura del balón o detrás, ni directo de un saque de banda, un córner o un saque de meta.'},
    {t:'Solo si participas',d:'Estar en fuera de juego no es falta. Se pita si juegas el balón, tapas la vista al portero o disputas el balón. El rival saca un tiro libre indirecto.'}]},
   'who-is-offside':{title:'¿Quién está en fuera de juego?',intro:'Nuestro equipo ataca hacia arriba y P está a punto de pasar. Toca un jugador para ver si está en fuera de juego o no.',
    pitchTitle:'Quién está en fuera de juego: tres atacantes en el momento del pase',pitchDesc:'Cancha de 11v11 atacando hacia arriba. P con el balón en el medio. Su portero en la línea de gol y su último defensa D delante del área. El atacante A pasado de D y por delante del balón; B a la altura de D; C en nuestro campo.',
    more:'Imagina una línea a lo ancho de la cancha que pasa por el penúltimo rival. En su campo, quien esté más allá de esa línea y por delante del balón está en posición de fuera de juego.',
    spots:{passer:{name:'El pasador',job:'Nuestro jugador con el balón. El fuera de juego se mira en el momento en que pasa.'},
     keeper:{abbr:'POR',name:'Su portero',job:'Casi siempre es el último rival, así que el defensa que tiene delante es el penúltimo, el que cuenta.'},
     defender:{name:'Su último defensa',job:'El penúltimo rival. Imagina una línea a lo ancho de la cancha que pasa por él.'},
     a:{name:'Atacante A: fuera de juego',job:'Más allá de la línea del defensa y por delante del balón, en su campo. Si juega el balón o molesta, es fuera de juego.'},
     b:{name:'Atacante B: habilitado',job:'A la misma altura que el defensa. A la misma altura está habilitado.'},
     c:{name:'Atacante C: habilitado',job:'En nuestro propio campo. Nadie está en fuera de juego en su campo.'}}},
   'never':{title:'Cuándo no existe',items:[
    'En tu propio campo. Quien pisa la línea de medio campo sin pasar la cabeza, el cuerpo o los pies al otro lado sigue en su campo.',
    'Si estás a la altura del balón o detrás de él.','Directo de un saque de banda, un córner o un saque de meta.',
    'Si el balón te llega de un rival que lo jugó a propósito (una parada del portero no cuenta como jugada a propósito).',
    'En el 4 contra 4 de U.S. Soccer (U6 a U8) no hay fuera de juego, y en el fútbol 7 (U9 y U10) solo se pita entre la línea de salida y la línea de gol.']},
   'try-at-practice':{title:'Un juego para practicarlo',steps:[
    {t:'Prepara',d:'Media cancha. Tres atacantes contra dos defensas y un portero. El entrenador en el medio con los balones.'},
    {t:'Juega',d:'El entrenador pasa a un atacante, que va al arco. Los defensas suben y bajan para dejar a los atacantes en fuera de juego.'},
    {t:'Congela',d:'De vez en cuando, pita justo en el pase. Todos se quedan quietos y los niños gritan “dentro” o “fuera” para cada atacante.'},
    {t:'Cuenta',d:'Un gol tras un desmarque bien hecho vale doble. Cambien los papeles cada cinco jugadas.'}]},
   'mistakes':{title:'Errores al explicarlo',items:[
    'Decir “pasado el último defensa”: el portero suele contar, así que es el penúltimo rival.','Mirar cuando llega el balón en vez de cuando sale el pase.',
    'Pitarlo a un jugador que no participa en la jugada.','Enseñarlo a niños de 5 y 6 años, que juegan 4 contra 4 sin fuera de juego.']}},
  faq:[{q:'¿Cómo se le explica el fuera de juego a un niño?',a:'Cuando un compañero te pasa hacia delante, tiene que haber dos rivales a tu altura o entre tú y su arco. El portero suele contar como uno.'},
   {q:'¿A qué edad se pita el fuera de juego?',a:'En los partidos reducidos de U.S. Soccer, desde el fútbol 7 (U9 y U10), y solo entre la línea de salida y la línea de gol. El 4 contra 4 de los más pequeños no tiene fuera de juego. Desde el 9 contra 9 se juega con la regla normal.'},
   {q:'¿Los brazos cuentan para el fuera de juego?',a:'No. Solo cuentan la cabeza, el cuerpo y los pies. Las manos y los brazos no cuentan para ningún jugador, tampoco para los porteros.'},
   {q:'¿A la misma altura es fuera de juego?',a:'No. A la misma altura que el penúltimo rival, o que el balón, estás habilitado.'}],
  quizName:'explicar el fuera de juego',quiz:[
   q('¿En qué momento se mira el fuera de juego?',['Cuando el compañero juega el balón','Cuando te llega el balón','Cuando disparas'],0,'Se mira en el instante en que un compañero juega o toca el balón.'),
   q('Estás a la misma altura que el penúltimo defensa cuando sale el pase. ¿Estás en fuera de juego?',['No, estás habilitado','Sí','Solo si marcas'],0,'A la misma altura estás habilitado.'),
   q('¿Puede haber fuera de juego directo de un saque de banda?',['No','Sí','Solo dentro del área'],0,'No hay fuera de juego directo de un saque de banda, un córner ni un saque de meta.')],
  tryIt:[{name:'Quiz del fuera de juego',line:'Diez preguntas sobre la regla'},{name:'La regla del fuera de juego',line:'La regla completa, dibujo a dibujo'},{name:'No te quedes en fuera de juego',line:'Una lección gratis del juego: elige el momento de tu carrera'}],
  links:[{name:'La trampa del fuera de juego',line:'Cómo suben juntos los defensas'},{name:'La línea de salida',line:'Dónde empieza el fuera de juego en fútbol 7'},{name:'La defensa adelantada',line:'Defender lejos del arco'},{name:'Señales del árbitro',line:'La bandera del asistente'},{name:'Tiro libre directo e indirecto',line:'El fuera de juego da un indirecto'},{name:'Quiz del fuera de juego',line:'Comprueba lo que aprendió el equipo'}],
  about:'Cómo explicar el fuera de juego a los niños',imageAlt:'Diagrama del fuera de juego con un atacante pasado del penúltimo defensa',
  sources:'Fuentes: Reglas de Juego de la IFAB, Regla 11 (posición de fuera de juego; las manos y los brazos no cuentan; no hay infracción directa de saque de meta, saque de banda o córner, ni con un balón jugado a propósito por un rival; el tiro libre indirecto); normas de fútbol reducido de U.S. Soccer (sin fuera de juego en 4 contra 4; en fútbol 7 solo entre la línea de salida y la línea de gol). Los cinco pasos y el juego son consejos de entrenamiento escritos para esta página.'},

 'positions-spanish':{hubName:'Posiciones del fútbol',crumb:'Posiciones en inglés',rail:'Posiciones en inglés',
  title:'Posiciones del fútbol en inglés: goalkeeper, winger, striker',
  desc:'Las posiciones del fútbol en inglés para niños y entrenadores: goalkeeper, center back, fullback, midfielder, winger y striker, con sus letras.',
  h1:'Las posiciones del fútbol en inglés',
  answer:'En inglés el portero es el goalkeeper (o goalie, o keeper), el defensa central es el center back, el lateral es el fullback, el mediocampista es el midfielder, el extremo es el winger y el delantero centro es el striker. En Estados Unidos se dice soccer y en Inglaterra football, y algunas palabras cambian de un país a otro.',
  facts:[{label:'Cancha',value:'Toca una posición'},{label:'Nombres',value:'14 en una tabla'},{label:'EE. UU. y Reino Unido',value:'Las dos formas'},QUIZ],
  blocks:{
   'pitch':{title:'Toca una posición para ver su nombre en inglés',intro:'Un 4-3-3 atacando hacia arriba, con las letras que usa una alineación en inglés. Toca una posición para ver cómo se dice.',
    pitchTitle:'Las posiciones del fútbol en inglés en una cancha',pitchDesc:'Cancha de 11v11 atacando hacia arriba. GK en el arco; dos CB y los laterales LB y RB atrás; CDM delante; CM y CAM en el medio; los extremos LW y RW abiertos; ST arriba.',
    more:'Las letras son las abreviaturas en inglés; las españolas (DFC, MCD, MCO) están en la página de abreviaturas.',
    spots:{gk:{abbr:'GK',name:'Goalkeeper (portero)',job:'También goalie o keeper. Es la única posición que nombran las Reglas de Juego.',also:'Dorsal 1.'},
     cb:{abbr:'CB',name:'Center back (defensa central)',job:'En Inglaterra se escribe centre-back. También centre-half en el inglés de las islas.',also:'Dorsales 4 y 5 en muchos equipos.'},cb2:{abbr:'CB',name:'Center back',job:''},
     lb:{abbr:'LB',name:'Left back / right back (lateral izquierdo / derecho)',job:'Los laterales son fullbacks. El carrilero es el wingback.',also:'LB es izquierdo, RB derecho.'},rb:{abbr:'RB',name:'Right back',job:''},
     cdm:{abbr:'CDM',name:'Defensive midfielder (mediocentro defensivo, pivote)',job:'CDM son las siglas de central defensive midfielder. También holding midfielder.'},
     cm:{abbr:'CM',name:'Central midfielder (mediocampista central)',job:'El que va de área a área es el box-to-box midfielder.'},
     cam:{abbr:'CAM',name:'Attacking midfielder (mediapunta, enganche)',job:'CAM es central attacking midfielder. También playmaker o number 10.'},
     lw:{abbr:'LW',name:'Left winger / right winger (extremo)',job:'Winger viene de wing, la banda.',also:'LW es izquierdo, RW derecho.'},rw:{abbr:'RW',name:'Right winger',job:''},
     st:{abbr:'ST',name:'Striker (delantero centro)',job:'También center forward (CF) o number 9. Cualquier delantero es un forward.'}}},
   'names':{title:'Las posiciones en español y en inglés',head:['Español','Inglés','Letras'],rows:[
    ['Portero, arquero','Goalkeeper, goalie, keeper','GK'],['Defensa, defensor','Defender','DF'],['Defensa central, zaguero','Center back (EE. UU.), centre-back (Reino Unido)','CB'],
    ['Lateral','Fullback, left back / right back','LB / RB'],['Carrilero','Wingback','LWB / RWB'],['Líbero','Sweeper','SW'],
    ['Mediocentro defensivo, pivote, volante de contención','Defensive midfielder, holding midfielder','CDM / DM'],['Mediocampista, centrocampista, volante','Central midfielder','CM'],
    ['Medio por la banda','Wide midfielder, left / right midfielder','LM / RM'],['Mediapunta, enganche','Attacking midfielder, playmaker','CAM / AM'],
    ['Extremo, puntero','Winger','LW / RW'],['Segundo delantero','Second striker','SS'],['Delantero centro, centrodelantero, ariete','Striker, center forward','ST / CF'],['Delantero','Forward','FW']],
    note:'No hay una lista oficial: las Reglas de Juego solo nombran al portero. Estas son las palabras más usadas en Estados Unidos y en Inglaterra.'},
   'team-words':{title:'Palabras del equipo en inglés',intro:'Alrededor de las posiciones también hay palabras que cambian entre Estados Unidos y el Reino Unido.',head:['Español','Inglés (EE. UU.)','Inglés (Reino Unido)'],rows:[
    ['Cancha, campo','Field','Pitch'],['Botines, tacos','Cleats','Boots'],['Uniforme','Uniform','Kit'],['Partido','Game','Match'],['Entrenador','Coach','Coach, manager'],
    ['Titular','Starter','Starter'],['Suplente','Substitute, sub','Substitute, sub'],['Banca, banquillo','Bench','Bench'],['Empate','Tie','Draw'],['Cero (en el marcador)','Zero','Nil']]},
   'tip':{title:'Consejo del entrenador',text:'¿Tu equipo mezcla niños que hablan español e inglés? Pon los dos nombres en la hoja de alineación. Nuestro creador de alineaciones está en los dos idiomas.'}},
  faq:[{q:'¿Cómo se dice portero en inglés?',a:'Goalkeeper. En la cancha también se oye goalie (sobre todo en Estados Unidos) o keeper.'},
   {q:'¿Qué significa striker?',a:'Delantero centro: el jugador más adelantado, el que más goles busca. También se le llama center forward o number 9.'},
   {q:'¿Qué es un fullback?',a:'El lateral: el defensa de la banda, izquierdo (left back) o derecho (right back).'},
   {q:'¿Qué significa CB en fútbol?',a:'Center back, el defensa central. CDM es el mediocentro defensivo y CAM el mediapunta.'}],
  quizName:'posiciones en inglés',quiz:[
   q('¿Qué es un winger?',['Un extremo','Un portero','Un árbitro'],0,'Winger viene de wing, la banda: es el extremo.'),
   q('¿Cómo se dice lateral en inglés?',['Fullback','Striker','Goalie'],0,'El lateral es el fullback: left back o right back.'),
   q('En el Reino Unido, ¿qué es el pitch?',['La cancha','El balón','El silbato'],0,'Pitch es la cancha en el inglés del Reino Unido; en Estados Unidos se dice field.')],
  tryIt:[{name:'Creador de alineaciones',line:'Planea la alineación e imprímela'},{name:'Quiz de las posiciones',line:'Diez preguntas sobre quién juega dónde'},{name:'Aprende los puestos en el juego',line:'Una lección gratis del juego: qué hace cada posición'}],
  links:[{name:'Abreviaturas de posiciones',line:'DFC, MCD, MCO y sus letras en inglés'},{name:'Portero',line:'Qué hace un goalkeeper'},{name:'Lateral',line:'El trabajo del fullback'},{name:'Extremo',line:'El trabajo del winger'},{name:'Delantero centro',line:'El trabajo del striker'},{name:'Tipos de mediocampistas',line:'CDM, CM y CAM'}],
  about:'Las posiciones del fútbol en inglés',imageAlt:'Diagrama de las 11 posiciones del fútbol en un 4-3-3',
  sources:'Fuentes: las Reglas de Juego solo nombran al portero; el resto de los nombres son costumbre. Los nombres en inglés son los habituales en Estados Unidos y el Reino Unido, y las letras, las de las alineaciones y los videojuegos en inglés (como en nuestra página de abreviaturas). Las palabras regionales cambian de un país a otro: aquí están las más comunes, no todas.'}
};
