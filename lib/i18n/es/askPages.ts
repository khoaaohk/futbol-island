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
  sources:'Fuentes: Reglas de Juego de la IFAB, Regla 5 (señales del árbitro), Regla 11 (fuera de juego), Regla 12 (qué faltas dan tiro libre directo o indirecto) y Regla 13 (tiros libres: los 9,15 m, la excepción de la línea de gol, el área chica, un tiro que entra directo en cualquier arco); normas de fútbol reducido de U.S. Soccer (fútbol 7: sin despejes de volea).'}
};
