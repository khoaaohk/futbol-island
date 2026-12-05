import fs from 'node:fs';
import path from 'node:path';
import JsonLd from '@/components/seo/JsonLd';
import RailNav from '@/components/site/shell/RailNav';
import MoveViewerLauncher from './MoveViewerLauncher';
import DrillMap from './DrillMap';
import OnThisPage from '@/components/site/OnThisPage';
import MoveFilter from './MoveFilter';
import m from './moves.module.css';
import styles from '@/app/(site)/site.module.css';
import rt from '@/components/site/railTarget.module.css';
import {Bullets,GuideEnd,GuideIntro,LinkList,PlayEnd,Section,type Fact} from '@/lib/site/GuideParts';
import {EsGuideEnd,EsIntro,EsPlayEnd,esLibCrumbs} from '@/components/es/EsParts';
import {guideCrumbs} from '@/lib/site/guides';
import {LIBRARY_PATH} from '@/lib/site/libraryPath';
import {hubRail,pageRail,sec} from '@/lib/site/railNavMore';
import {PLAY_PATH,articleLd,breadcrumbLd,collectionLd} from '@/lib/site/seo';
import {toEs} from '@/lib/i18n/esPaths';
import {MOVES_HUB_ES,MOVE_PAGES_ES} from '@/lib/i18n/es/skillMoves';
import {SKILL_MOVES_UPDATED,hubPublic,movePublic} from '@/lib/site/skillMovesPublic';
import {MOVES_HUB_PATH,MOVE_BADGES,MOVE_GROUPS,MOVE_LEVELS,builtMoves,catalogMove,moveCardImage,moveNeighbours,movePageBySlug,movePath,moveSteps,type CatalogMove,type MoveBadge,type MovePage} from '@/lib/site/skillMovePages';
/**
 * The skill-moves library's two templates, English and Spanish (Nov 26 2026): the move page (any MOVE_PAGES entry; the Cruyff
 * turn prototype's layout) and the hub. Side nav per the site rule: Back + Overview + the page's own sections (pageRail / hubRail).
 * The hub shows no 3D (heat): each card has a still captured from the viewer. Indexing: lib/site/skillMovesPublic.ts.
 */
type Lang='en'|'es';
const T={
 en:{hub:'Skill moves',all:'All skill moves',onPage:(n:string)=>`${n}: on this page`,watch:(n:string)=>`Watch the ${mid(n)} in 3D`,railWatch:'See it in 3D',steps:'How to do it, step by step',railSteps:'Step by step',
  when:'When to use it',mistakes:'Common mistakes',railMistakes:'Mistakes',drill:(n:string)=>`Practice drill: ${n.toLowerCase()}`,railDrill:'Practice drill',history:(n:string)=>`Where the ${mid(n)} comes from`,railHistory:'History',
  related:'Keep learning',try:'Try it in the game',railTry:'Try it',more:'More skill moves',railMore:'More moves',prev:'Previous move',next:'Next move',like:'More moves like this',
  sources:'Sources',stepAlt:(s:string)=>`Step: ${s.toLowerCase()}`,steps_:'Steps',stepsV:(n:number)=>`${n} steps`,who:'Made famous by',foot:'Touch',best:'Use it when',level:'Level',group:'Type of move',
  playBar:(n:string)=>`Try the ${mid(n)} on the island`,useWhen:'Use it when',moves:'Moves',levels:'Levels',ages:'Ages',agesV:'7 to 12'},
 es:{hub:'Movimientos',all:'Todos los movimientos',onPage:(n:string)=>`${n}: en esta página`,watch:(n:string,a?:string)=>`Mira ${a??'el'} ${lc1(n)} en 3D`,railWatch:'Velo en 3D',steps:'Cómo hacerlo, paso a paso',railSteps:'Paso a paso',
  when:'Cuándo usarlo',mistakes:'Errores comunes',railMistakes:'Errores',drill:(n:string)=>`Ejercicio: ${n.toLowerCase()}`,railDrill:'Ejercicio',history:(n:string,a?:string)=>`De dónde viene ${a??'el'} ${lc1(n)}`,railHistory:'Historia',
  related:'Sigue aprendiendo',try:'Pruébalo en el juego',railTry:'Pruébalo',more:'Más movimientos',railMore:'Más movimientos',prev:'Movimiento anterior',next:'Movimiento siguiente',like:'Movimientos parecidos',
  sources:'Fuentes',stepAlt:(s:string)=>`Paso: ${s.toLowerCase()}`,steps_:'Pasos',stepsV:(n:number)=>`${n} pasos`,who:'Lo hizo famoso',foot:'Toque',best:'Úsalo cuando',level:'Nivel',group:'Tipo',
  playBar:(n:string,a?:string)=>`Prueba ${a??'el'} ${lc1(n)} en la isla`,useWhen:'Úsalo cuando',moves:'Movimientos',levels:'Niveles',ages:'Edades',agesV:'7 a 12 años'}};
/** lower-case the first letter only ("Giro de Cruyff" -> "giro de Cruyff") */
const lc1=(x:string)=>x?x[0].toLowerCase()+x.slice(1):x;
/** a move name inside an English sentence: sentence case ("Watch the body feint in 3D"), proper nouns and letter names kept
 *  ("Cruyff turn", "V-pull", "L-turn") */
const mid=(x:string)=>/^(Cruyff\b|[A-Z]-)/.test(x)?x:lc1(x);
const esLd=<X,>(x:X):X=>JSON.parse(JSON.stringify(x),(k,v)=>k==='inLanguage'?'es':v);
const inLang=(p:string,lang:Lang)=>lang==='es'?toEs(p):p;
const levelName=(id:string,lang:Lang)=>{const l=MOVE_LEVELS.find(x=>x.id===id)!;return lang==='es'?l.es:l.en;};
const groupName=(id:string,lang:Lang)=>{const g=MOVE_GROUPS.find(x=>x.id===id)!;return lang==='es'?g.es:g.en;};
const moveName=(c:CatalogMove,lang:Lang)=>lang==='es'?c.es:c.name;
/** The move's badges (data: MOVE_CATALOG `badges`): the level, then safety and age notes. `short` = the hub card's wording. */
export function MoveBadges({level,badges=[],lang,short}:{level:CatalogMove['level'];badges?:readonly MoveBadge[];lang:Lang;short?:boolean}){
 return <>
  <span className={m.chip} data-level={level}>{levelName(level,lang)}</span>
  {badges.map(b=><span key={b} className={m.chip} data-badge={b}>{short?MOVE_BADGES[b].short[lang==='es'?1:0]:MOVE_BADGES[b][lang]}</span>)}
 </>;
}
const hubCrumb=(lang:Lang)=>({name:T[lang].hub,path:inLang(MOVES_HUB_PATH,lang)});
const crumbsFor=(lang:Lang,...tail:{name:string;path:string}[])=>lang==='es'?esLibCrumbs(hubCrumb(lang),...tail):guideCrumbs(hubCrumb(lang),...tail);
/** The `types-of-dribbling` term page (another branch adds it): linked by path only when its route exists at build time. */
const DRIBBLING_TYPES='/learn/soccer-terms/types-of-dribbling';
const hasDribblingTypes=()=>fs.existsSync(path.join(process.cwd(),'app/(site)/learn/soccer-terms/types-of-dribbling/page.tsx'));

/** The words of a move page in a language (Spanish from lib/i18n/es/skillMoves.ts, the rest shared). */
export function movePageIn(page:MovePage,lang:Lang){
 const steps=moveSteps(page);if(lang==='en')return {...page,steps,labels:undefined as undefined|readonly string[],stepWords:undefined as undefined|readonly {name:string;say:string}[],posterAlt:page.poster.alt,drillAlt:page.drill.map.alt};
 const e=MOVE_PAGES_ES[page.slug];if(!e)throw new Error(`lib/i18n/es/skillMoves.ts: no Spanish page for ${page.slug}`);
 return {...page,...e,path:page.path,drill:{...page.drill,...e.drill,map:page.drill.map},steps:steps.map((x,i)=>({...x,...e.steps[i]})),labels:e.drill.labels,stepWords:e.steps,posterAlt:e.posterAlt,drillAlt:e.drill.alt};
}

export function MovePageView({slug,lang}:{slug:string;lang:Lang}){
 const base=movePageBySlug(slug)!,page=movePageIn(base,lang),t=T[lang],es=lang==='es',cat=catalogMove(slug)!;
 const steps=page.steps,url=inLang(page.path,lang),crumbs=crumbsFor(lang,{name:page.name,path:url});
 const nb=moveNeighbours(slug);
 // Spanish names that take "la" (la finta de cuerpo, la tijera) set `fem` in lib/i18n/es/skillMoves.ts; plural names
 // (las dominadas, los toques de punta) also set `pl`
 const er=es?MOVE_PAGES_ES[slug]:undefined,fem=er?(er.pl?(er.fem?'las':'los'):er.fem?'la':'el'):undefined;
 const rail=pageRail(t.onPage(page.name),{href:inLang(MOVES_HUB_PATH,lang),name:t.all},[sec('watch',t.railWatch),sec('steps',t.railSteps),sec('when',t.when),sec('mistakes',t.railMistakes),sec('drill',t.railDrill),...(page.history.length?[sec('history',t.railHistory)]:[]),sec('related',t.related),sec('try',t.railTry),sec('more-moves',t.railMore)],es);
 const facts:Fact[]=[{icon:'steps',label:t.steps_,value:t.stepsV(steps.length),href:'#steps'},...(page.history.length?[{icon:'tag' as const,label:t.who,value:page.facts.who,href:'#history'}]:[{icon:'tag' as const,label:t.level,value:levelName(cat.level,lang)}]),{icon:'link',label:t.foot,value:page.facts.foot},{icon:'diagram',label:t.best,value:page.facts.best,href:'#when'}];
 const ld=articleLd({headline:page.title,path:url,description:page.desc,published:SKILL_MOVES_UPDATED,modified:SKILL_MOVES_UPDATED,about:es?`${page.name} (movimiento de fútbol)`:`${page.name} (soccer skill move)`,teaches:page.answer});
 const Intro=es?EsIntro:GuideIntro;
 const card=(c:CatalogMove)=>({path:inLang(movePath(c.slug),lang),name:moveName(c,lang),line:`${levelName(c.level,lang)} · ${t.useWhen.toLowerCase()} ${c.use[es?1:0]}`});
 return <>
  <JsonLd data={es?esLd(ld):ld}/>
  {/* (dec4n, audit dec4c P1: on a phone the viewer started ~1080 px down) the 3D viewer is the page's hero, right under the h1 and
      above the answer; from 1100 px the steps sit beside it (m.moveTop). The rail and "On this page" ([data-toc]) stay direct
      children of .main: site.module.css hides [data-toc] on rail pages only as `.main>[data-toc]`. (The reverted 25c060f02 named
      its wrapper m.top, the viewer's own absolute top-right controls class in this module: the page head went position:absolute.) */}
  <RailNav rail={rail} current="#top"/>
  <div className={m.moveTop} data-move-top="">
   <Intro top toc={false} crumbs={crumbs} h1={page.h1} lead={page.answer} facts={facts} onward={{play:{href:PLAY_PATH,label:t.try},library:{href:inLang(LIBRARY_PATH,lang),name:es?'Todo en la Biblioteca':'Everything in the Library'}}}
    media={<div className={`${m.moveHero} ${rt.target}`} id="watch" data-solo={page.solo?'':undefined} role="region" aria-label={t.watch(page.name,fem)}>
     <MoveViewerLauncher move={page.move} solo={page.solo} poster={page.poster} alt={page.posterAlt} labels={page.stepWords} es={es} name={page.name}/>
     <div className={m.badges} data-move-badges=""><MoveBadges level={cat.level} badges={cat.badges} lang={lang}/></div>
    </div>}/>
   <div className={m.moveSteps}><Section id="steps" title={t.steps}>
    <ol className={m.steps}>{steps.map(x=><li key={x.name} className={m.step}>
     <img src={x.img} width={400} height={300} alt={t.stepAlt(x.name)} loading="lazy" decoding="async"/>
     <div><h3>{x.name}</h3><p>{x.say}</p></div>
    </li>)}</ol>
   </Section></div>
  </div>
  <OnThisPage lang={lang}/>
  <Section id="when" title={t.when}><p>{page.when.intro}</p><Bullets items={page.when.items}/></Section>
  <Section id="mistakes" title={t.mistakes}><Bullets items={page.mistakes}/></Section>
  <Section id="drill" title={t.drill(page.drill.name)}>
   <div className={m.drill}><DrillMap map={page.drill.map} id="drill-svg" labels={page.labels} alt={page.drillAlt}/><div><p>{page.drill.setup}</p><ol>{page.drill.steps.map(x=><li key={x}>{x}</li>)}</ol><p>{page.drill.coach}</p></div></div>
  </Section>
  {page.history.length>0&&<Section id="history" title={t.history(page.name,fem)}>
   {page.history.map(x=><p key={x.slice(0,20)}>{x}</p>)}
   <p className={m.note}>{t.sources}: {page.sources.map((x,i)=><span key={x.url}>{i>0?' · ':''}<a href={x.url}>{x.name}</a></span>)}</p>
  </Section>}
  <Section id="related" title={t.related}><LinkList links={page.links.map(l=>({...l,path:inLang(l.path,lang)}))}/></Section>
  <Section id="try" title={t.try}>
   <div className={m.tryBox}><p>{page.play.line}</p><p>{page.play.where}</p></div>
  </Section>
  <Section id="more-moves" title={t.more}>
   {(nb.prev||nb.next)&&<nav className={styles.pager} aria-label={es?'Movimiento anterior y siguiente':'Previous and next move'} data-move-pager="">
    {nb.prev&&<a rel="prev" href={inLang(movePath(nb.prev.slug),lang)}><span className={styles.pagerWord}>{t.prev}</span><span className={styles.pagerName}>{moveName(nb.prev,lang)}</span></a>}
    {nb.next&&<a rel="next" href={inLang(movePath(nb.next.slug),lang)}><span className={styles.pagerWord}>{t.next}</span><span className={styles.pagerName}>{moveName(nb.next,lang)}</span></a>}
   </nav>}
   {nb.like.length>0&&<><h3>{t.like}</h3><LinkList links={nb.like.map(card)}/></>}
   <LinkList links={[{path:inLang(MOVES_HUB_PATH,lang),name:t.all,line:es?`${groupName(cat.group,'es')}, fintas, recortes y más, por nivel.`:`${groupName(cat.group,'en')}, feints, cuts and more, by level.`}]}/>
  </Section>
  {movePublic(page.slug)&&(es?<EsGuideEnd cta={false}/>:<GuideEnd cta={false} path={page.path}/>)}
  {es?<EsPlayEnd label="Juega en la isla" bar={t.playBar(page.name,fem)}/>:<PlayEnd label="Play it on the island" bar={t.playBar(page.name)}/>}
 </>;
}

/** The hub's own words (English; Spanish lead and meta in lib/i18n/es/skillMoves.ts). */
export const MOVES_HUB_EN={
 title:'Soccer Skill Moves for Kids: Step by Step in 3D',
 desc:'Soccer skill moves for kids aged 7 to 12: turns, feints and cuts step by step, with a slow-motion 3D player, common mistakes and a drill for each.',
 h1:'Soccer skill moves for kids',
 lead:'A skill move is a way of moving the ball and your body to get past a defender: a turn, a feint or a cut. Each move here has its steps, a 3D player you can slow down and turn, the common mistakes and a drill to practise it.',
};
const WHAT={
 en:{title:'What skill moves are, and when to learn them',
  p:['Every move has a job. A turn changes direction and leaves the defender facing the wrong way. A feint fools the defender with your body or a fake touch. A cut takes the ball across the defender with one sharp touch. Pick the move for the problem in front of you, not the one that looks best.'],
  items:['Kids can start simple moves from their first practices. A turn like the Cruyff turn needs only a ball and a little space.','Learn one move at a time, slowly, with both feet. Speed comes after the footwork is right.','Close control comes first: a move only works when the ball stays near your feet.','Use a move when there is a defender to beat. With space ahead, just run with the ball. With a teammate free, pass.','Practise on grass or another soft surface first, and never try a move that could hurt another player.'],
  start:'Start here',startLine:'New to skill moves? Learn these in order. Each one teaches a piece the next one uses.',
  all:'All the moves',allLine:'Grouped by the job they do on the pitch. Tap a level to see only those moves.',byLevel:'Moves by level',filter:'Show moves by level',any:'All levels',
  island:'Try them on the island',islandLine:'Every move here is one your player does on Futbol Island, in island matches and in the lessons hidden around the island. Learn the steps on this page, then play and use them against real defenders.',islandBtn:'Play Futbol Island',
  related:'Keep learning',dribbling:{name:'Types of dribbling',line:'Close control, speed dribbling and the moves in between.'}},
 es:{title:'Qué son los movimientos y cuándo aprenderlos',
  p:['Cada movimiento tiene una función. Un giro cambia de dirección y deja al defensa mirando hacia el otro lado. Una finta engaña al defensa con el cuerpo o con un toque falso. Un recorte lleva el balón por delante del defensa con un toque seco. Elige el movimiento para el problema que tienes delante, no el que queda más bonito.'],
  items:['Los niños pueden empezar con movimientos sencillos desde los primeros entrenamientos. Un giro como el de Cruyff solo necesita un balón y un poco de espacio.','Aprende un movimiento cada vez, despacio y con los dos pies. La velocidad llega cuando el gesto sale bien.','Primero, el control: un movimiento solo funciona si el balón va pegado al pie.','Usa un movimiento cuando hay un defensa que superar. Si tienes espacio delante, conduce. Si un compañero está libre, pásala.','Practica primero en pasto o en una superficie blanda, y nunca intentes un movimiento que pueda lastimar a otro jugador.'],
  start:'Empieza aquí',startLine:'¿Eres nuevo en esto? Apréndelos en este orden. Cada uno enseña algo que usa el siguiente.',
  all:'Todos los movimientos',allLine:'Agrupados por lo que hacen en la cancha. Toca un nivel para ver solo esos movimientos.',byLevel:'Movimientos por nivel',filter:'Ver movimientos por nivel',any:'Todos los niveles',
  island:'Pruébalos en la isla',islandLine:'Cada movimiento de esta página lo hace tu jugador en Futbol Island, en los partidos de la isla y en las lecciones escondidas por la isla. Aprende los pasos aquí y después juega y úsalos contra defensas de verdad.',islandBtn:'Juega a Futbol Island',
  related:'Sigue aprendiendo',dribbling:{name:'Tipos de regate',line:'Conducción, regate en velocidad y los movimientos entre medias.'}}};

function MoveCard({c,lang}:{c:CatalogMove;lang:Lang}){
 const es=lang==='es';
 return <li className={m.moveCard} data-move-card="" data-level={c.level}>
  <a href={inLang(movePath(c.slug),lang)} className={m.moveLink}>
   <img src={moveCardImage(c.slug)} width={480} height={360} alt="" loading="lazy" decoding="async"/>
   <span className={m.moveName}>{moveName(c,lang)}</span>
   <span className={m.cardChips}><MoveBadges level={c.level} badges={c.badges} lang={lang} short/></span>
   <span className={m.moveUse}>{T[lang].useWhen} {c.use[es?1:0]}</span>
  </a>
 </li>;
}

export function MovesHubView({lang}:{lang:Lang}){
 const es=lang==='es',t=T[lang],w=WHAT[lang],H=es?MOVES_HUB_ES:MOVES_HUB_EN,url=inLang(MOVES_HUB_PATH,lang),crumbs=crumbsFor(lang);
 const built=builtMoves(),groups=MOVE_GROUPS.filter(g=>built.some(c=>c.group===g.id)),levels=MOVE_LEVELS.filter(l=>built.some(c=>c.level===l.id));
 // the main "start here" list is the ground moves; a ladder group (juggling, flick-ups) carries its own numbered list
 const ladders=new Set(MOVE_GROUPS.filter(g=>g.ladder).map(g=>g.id)),start=built.filter(c=>c.level==='beginner'&&!ladders.has(c.group));
 const rail=<RailNav rail={hubRail(es?'Movimientos de fútbol':'Skill moves',[{items:[sec('what',es?'Qué son':'What they are'),...(start.length?[sec('start-here',w.start)]:[]),...groups.map(g=>sec(g.id,es?g.es:g.en)),sec('by-level',es?'Por nivel':'By level'),sec('island',es?'En la isla':'On the island'),sec('related',w.related)]}],es)} current="#top"/>;
 const facts:Fact[]=[{icon:'steps',label:t.moves,value:String(built.length),href:'#all-moves'},{icon:'tag',label:t.levels,value:levels.map(l=>es?l.es:l.en).join(', '),href:'#by-level'},{icon:'kid',label:t.ages,value:t.agesV}];
 const ld=collectionLd({name:H.h1,path:url,description:H.desc,published:SKILL_MOVES_UPDATED,modified:SKILL_MOVES_UPDATED,items:built.map(c=>({name:moveName(c,lang),path:inLang(movePath(c.slug),lang)}))});
 const Intro=es?EsIntro:GuideIntro;
 const related=[...(hasDribblingTypes()?[{path:DRIBBLING_TYPES,...w.dribbling}]:[]),
  {path:inLang('/learn/soccer-terms/dribble',lang),name:es?'¿Qué es un regate?':'What is a dribble?',line:es?'Avanzar con el balón controlado.':'Running with the ball under control.'},
  {path:inLang('/learn/soccer-drills/dribbling',lang),name:es?'Ejercicios de regate':'Dribbling drills',line:es?'Ejercicios para conducir y superar rivales.':'Drills to run with the ball and beat players.'},
  {path:inLang(LIBRARY_PATH,lang),name:es?'La Biblioteca':'The Library',line:es?'Reglas, posiciones, ejercicios y más.':'Rules, positions, drills and more.'}];
 return <>
  <JsonLd data={breadcrumbLd(crumbs)}/>
  <JsonLd data={es?esLd(ld):ld}/>
  <Intro top cta={false} toc={false} names={false} rail={rail} onward={{play:{href:PLAY_PATH,label:es?'Pruébalos en el juego':'Try them in the game'}}} crumbs={crumbs} h1={H.h1} lead={H.lead} facts={facts}/>
  <Section id="what" title={w.title}>{w.p.map(x=><p key={x.slice(0,16)}>{x}</p>)}<Bullets items={w.items}/></Section>
  {start.length>0&&<Section id="start-here" title={w.start}><p>{w.startLine}</p>
   <ol className={m.path}>{start.map(c=><li key={c.slug}><a href={inLang(movePath(c.slug),lang)}><span className={m.moveName}>{moveName(c,lang)}</span><span className={m.moveUse}>{t.useWhen} {c.use[es?1:0]}</span></a></li>)}</ol></Section>}
  <Section id="all-moves" title={w.all}><div data-moves-all="">
   <p>{w.allLine}</p>
   <MoveFilter label={w.filter} any={w.any} levels={levels.map(l=>({id:l.id,name:es?l.es:l.en}))}/>
   {groups.map(g=><div key={g.id} className={m.group} data-move-group="">
    <h3 id={g.id} className={`${m.groupTitle} ${rt.target}`}>{es?g.es:g.en}</h3><p className={m.groupLine}>{g.line[es?1:0]}</p>
    {g.ladder&&<><p className={m.groupLine}><strong>{w.start}.</strong> {g.ladder[es?1:0]}</p>
     <ol className={m.path} data-move-ladder={g.id}>{built.filter(c=>c.group===g.id).map(c=><li key={c.slug}><a href={inLang(movePath(c.slug),lang)}><span className={m.moveName}>{moveName(c,lang)}</span><span className={m.moveUse}>{levelName(c.level,lang)} · {t.useWhen.toLowerCase()} {c.use[es?1:0]}</span></a></li>)}</ol></>}
    <ul className={m.moveGrid}>{built.filter(c=>c.group===g.id).map(c=><MoveCard key={c.slug} c={c} lang={lang}/>)}</ul>
   </div>)}
  </div></Section>
  <Section id="by-level" title={w.byLevel}>
   <div className={m.levels}>{levels.map(l=><div key={l.id} id={`level-${l.id}`} className={m.level}>
    <h3><span className={m.chip} data-level={l.id}>{es?l.es:l.en}</span></h3><p>{l.line[es?1:0]}</p>
    <LinkList links={built.filter(c=>c.level===l.id).map(c=>({path:inLang(movePath(c.slug),lang),name:moveName(c,lang),line:`${groupName(c.group,lang)} · ${t.useWhen.toLowerCase()} ${c.use[es?1:0]}`}))}/>
   </div>)}</div>
  </Section>
  <Section id="island" title={w.island}><div className={m.tryBox}><p>{w.islandLine}</p><p><a href={PLAY_PATH}>{w.islandBtn} ›</a></p></div></Section>
  <Section id="related" title={w.related}><LinkList links={related}/></Section>
  {hubPublic()&&(es?<EsGuideEnd cta={false}/>:<GuideEnd cta={false} path={MOVES_HUB_PATH}/>)}
  {es?<EsPlayEnd/>:<PlayEnd/>}
 </>;
}
