/**
 * "Para conversar y practicar" (SEO batch 1, Dec 17 2026; ~/Desktop/SEO/seo-ctr-and-es-books-2026-12-17.md part 3, drafts 20-24):
 * a Spanish-only block per book page, not in English: three questions to talk about the story at home or at practice, one short
 * practice idea tied to the player's position (with the Spanish drill page) and the football lesson (with the Spanish position
 * page). Five test books first (davies, rashford, zidane, son, buffon; review Jan 7: at least 3 of 5 indexed); the template renders
 * the block for any book listed here, so more books are added by adding entries.
 * Facts: only what each book's own story says (lib/i18n/es/books/<id>.json, sourced in lib/site/books.ts). Buffon: gentle wording,
 * as in the book; no medical advice.
 */
export type BookTalk={questions:readonly [string,string,string];practice:{title:string;text:string;link:{path:string;name:string}};lesson:{text:string;link:{path:string;name:string}}};
const D='/es/learn/soccer-drills/',P='/es/learn/soccer-positions/';
export const BOOK_TALK_ES:Readonly<Record<string,BookTalk>>={
 davies:{questions:[
  'Alphonso llegó a Canadá a los cinco años. ¿Qué te ayudaría a ti a sentirte en casa en un equipo nuevo?',
  'Su primera liga, Free Footie, era gratis y después de clases. ¿Cómo puede tu equipo hacer que todos jueguen?',
  'En el Mundial de 2022 le atajaron un penal contra Bélgica, y cuatro días después marcó contra Croacia. ¿Qué haces tú después de un error?'],
  practice:{title:'Para practicar (lateral)',text:'Jueguen un 1 contra 1 por la banda: el lateral defiende su lado y, si recupera el balón, sube corriendo y da un pase atrás a un compañero. Cambien de papel cada cinco intentos.',link:{path:D+'one-v-one-defending',name:'Ejercicio: defender el 1 contra 1'}},
  lesson:{text:'Un lateral tiene dos trabajos: defender su banda y subir a atacar. Si pierde el balón arriba, el primer trabajo vuelve a ser suyo.',link:{path:P+'fullback',name:'Qué hace un lateral'}}},
 rashford:{questions:[
  'La mamá de Marcus tenía más de un trabajo para sacar adelante a sus hijos. ¿Quién te ayuda a ti a poder jugar?',
  'En 2020 Marcus escribió una carta abierta para que los niños siguieran teniendo el almuerzo gratis de la escuela. ¿Para qué usarías tú tu voz?',
  'Su penal en la final de la Eurocopa pegó en el poste, y después la gente de su barrio llenó su mural de corazones. ¿Cómo apoyas a un compañero que falló?'],
  practice:{title:'Para practicar (extremo)',text:'Un compañero te pasa el balón a la banda. Controla hacia adentro y tira a la portería en dos toques. Haz cinco por la izquierda y cinco por la derecha.',link:{path:D+'crossing-and-finishing',name:'Ejercicio: centro y remate'}},
  lesson:{text:'Un extremo le da amplitud al equipo. Cuando entra hacia el centro, deja la banda libre para que suba el lateral.',link:{path:P+'winger',name:'Qué hace un extremo'}}},
 zidane:{questions:[
  'Zinedine creció en Marsella, hijo de padres de Cabilia, en Argelia: dos hogares, una historia. ¿De dónde viene tu familia?',
  'En el Mundial de 1998 lo expulsaron, y en la final volvió y marcó dos goles de cabeza. ¿Qué te ayuda a ti a volver después de un mal momento?',
  'De joven, en el Cannes, oyó insultos sobre su familia desde la grada. ¿Qué puedes decir en tu equipo para que nadie se sienta así?'],
  practice:{title:'Para practicar (mediocampista)',text:'Recibe de espaldas entre dos conos, gira con el primer toque y pasa a un compañero que corre. Diez veces girando a la izquierda y diez a la derecha.',link:{path:D+'triangle-passing',name:'Ejercicio: pases en triángulo'}},
  lesson:{text:'El mediocampista ofensivo, el 10, juega entre el mediocampo y el delantero. Su trabajo es el último pase.',link:{path:P+'attacking-midfielder',name:'Qué hace un mediocampista ofensivo'}}},
 son:{questions:[
  'Durante años Son practicó con su papá solo lo básico: control, regate y pase. ¿Qué cosa básica quieres mejorar tú?',
  'Se fue de casa a los dieciséis años, al Hamburgo, en Alemania. ¿Qué crees que fue lo más difícil?',
  'En 2019, contra el Burnley, recorrió casi toda la cancha con el balón y marcó. ¿Qué tuvo que practicar antes para poder hacerlo?'],
  practice:{title:'Para practicar (cinco minutos al día)',text:'Cincuenta toques con el pie derecho, cincuenta con el izquierdo y diez pases contra una pared con cada pie.',link:{path:D+'wall-passing',name:'Ejercicio: pases contra la pared'}},
  lesson:{text:'Un extremo que usa los dos pies es más difícil de defender, porque puede irse por fuera o hacia adentro.',link:{path:P+'winger',name:'Qué hace un extremo'}}},
 buffon:{questions:[
  'Buffon era uno de los mejores porteros del mundo y aun así tuvo depresión, una enfermedad que puede hacer sentir triste o vacío mucho tiempo. ¿Con quién puedes hablar tú cuando te sientes mal?',
  'Fue a ver a un psicólogo y se recuperó. ¿Por qué pedir ayuda es de valientes?',
  'En 2006 ganó el Mundial con Italia. ¿Cómo puede un equipo cuidar a un compañero que no está bien?'],
  practice:{title:'Para practicar (portero)',text:'Un compañero te lanza diez balones a la altura del pecho. Atrápalos con las manos en forma de W, los pulgares casi tocándose detrás del balón.',link:{path:D+'goalkeeper-catching-w-and-basket',name:'Ejercicio: atrapar en W y en cesta'}},
  lesson:{text:'El portero es el único jugador que puede usar las manos, y solo dentro de su propia área.',link:{path:P+'goalkeeper',name:'Qué hace un portero'}}},
};
export const bookTalkEs=(id:string):BookTalk|undefined=>BOOK_TALK_ES[id];
