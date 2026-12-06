/**
 * The 3D move viewer's own words (Nov 26 2026): its controls, menus, aria labels and the legend line, in English and in the site's
 * Spanish (the Spanish move pages pass lang 'es' through MoveViewerLauncher). The step words come from the page, not from here.
 */
export type ViewerLang='en'|'es';
const num=(v:number,lang:ViewerLang)=>lang==='es'?String(v).replace('.',','):String(v);
export const VIEWER_WORDS={
 en:{
  views:{front:'Front',side:'Side',behind:'Behind',top:'Top'},
  canvas:(n:string)=>`3D view: a bean player doing the ${n}. Drag to turn the camera, pinch or scroll to zoom.`,
  group:(n:string)=>`${n} in 3D`,
  fail:'The 3D view could not start on this device. The steps below show every part of the move.',
  close:'Close the move viewer',full:'Full screen',exitFull:'Exit full screen',
  play:'Play',pause:'Pause',replay:'Replay',steps:'Steps',prev:'Previous step',next:'Next step',timeline:'Move timeline',
  speed:(v:number)=>`Speed ${num(v,'en')}×`,speedItem:(v:number)=>`${num(v,'en')}×${v===1?' (match speed)':''}`,speedBtn:(v:number)=>`${num(v,'en')}×`,
  view:(v:string)=>`Camera view ${v}`,more:'More options',foot:'Kicking foot',right:'Right foot',left:'Left foot',
  show:'Show',defender:'Defender',feet:'Foot paths',ball:'Ball path',over:'Start over',
  air:'Ball height',glow:'Touch glow',mode:'Practice',modeRep:'One rep, step by step',modeLoop:'Keep-ups, count the touches',
  touches:'touches',touchCount:(n:number)=>`${n} ${n===1?'touch':'touches'}`,loopName:'Keep it up',loopSay:'Count each touch out loud. The player stops at about 20: how many can you do?',
  legendAir:'The cream line shows how high the ball goes, the bar marks its highest point and the gold glow shows what touches it. Drag to turn the camera, pinch or scroll to zoom.',
  own:'This is your own player from the island.',make:'Make your own player on the island and it shows up here.',
  legend:'Arrows: solid gold is the right foot, dashed mint the left, cream the ball. Drag to turn the camera, pinch or scroll to zoom.',
  keys:' Keys: Space plays, ← → step, [ ] speed, R replays, F full screen.',
 },
 es:{
  views:{front:'Frente',side:'Lado',behind:'Detrás',top:'Arriba'},
  canvas:(n:string)=>`Vista 3D de un jugador frijol: ${n}. Arrastra para girar la cámara; pellizca o usa la rueda para acercarte.`,
  group:(n:string)=>`${n} en 3D`,
  fail:'La vista 3D no pudo arrancar en este dispositivo. Los pasos de abajo muestran cada parte del movimiento.',
  close:'Cerrar el visor del movimiento',full:'Pantalla completa',exitFull:'Salir de pantalla completa',
  play:'Reproducir',pause:'Pausa',replay:'Repetir',steps:'Pasos',prev:'Paso anterior',next:'Paso siguiente',timeline:'Línea de tiempo del movimiento',
  speed:(v:number)=>`Velocidad ${num(v,'es')}×`,speedItem:(v:number)=>`${num(v,'es')}×${v===1?' (velocidad de partido)':''}`,speedBtn:(v:number)=>`${num(v,'es')}×`,
  view:(v:string)=>`Vista de la cámara: ${v}`,more:'Más opciones',foot:'Pie del movimiento',right:'Pie derecho',left:'Pie izquierdo',
  show:'Mostrar',defender:'Defensa',feet:'Recorrido de los pies',ball:'Recorrido del balón',over:'Empezar de nuevo',
  air:'Altura del balón',glow:'Brillo del toque',mode:'Práctica',modeRep:'Una repetición, paso a paso',modeLoop:'Dominadas, cuenta los toques',
  touches:'toques',touchCount:(n:number)=>`${n} ${n===1?'toque':'toques'}`,loopName:'Que no caiga',loopSay:'Cuenta cada toque en voz alta. El jugador para cerca de los 20: ¿cuántos haces tú?',
  legendAir:'La línea crema muestra hasta dónde sube el balón, la barra marca su punto más alto y el brillo dorado muestra qué lo toca. Arrastra para girar la cámara; pellizca o usa la rueda para acercarte.',
  own:'Este es tu propio jugador de la isla.',make:'Crea tu jugador en la isla y aparecerá aquí.',
  legend:'Flechas: el dorado continuo es el pie derecho, el menta discontinuo el izquierdo y el crema el balón. Arrastra para girar la cámara; pellizca o usa la rueda para acercarte.',
  keys:' Teclas: Espacio reproduce, ← → cambian de paso, [ ] la velocidad, R repite, F pantalla completa.',
 },
} as const;
export type ViewerWords=typeof VIEWER_WORDS[ViewerLang];
