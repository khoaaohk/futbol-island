import JsonLd from '@/components/seo/JsonLd';
import RailNav from '@/components/site/shell/RailNav';
import GuideQuiz from '@/components/site/GuideQuiz';
import KeepReading from '@/components/site/KeepReading';
import {Band,CardGrid,shirtBadge} from '@/components/site/HubParts';
import PitchDiagram from '@/lib/site/PitchDiagram';
import {DiagramPicture,diagramAlt} from '@/lib/site/DiagramPicture';
import {place,type GuideFormat} from '@/lib/site/pitch';
import {NUMBERS,POSITIONS} from '@/lib/site/positions';
import {formationBySlug,FORMATIONS} from '@/lib/site/formations';
import {diagramUrl,formationImage,positionImage} from '@/lib/site/guides';
import {FAMILY_CHECKED} from '@/lib/site/checked';
import {ANIMATED_RULES,ANIMATED_TERMS} from '@/lib/site/sceneMotion';
import {guideQuizPart} from '@/lib/site/learningLd';
import {abs,articleLd,breadcrumbLd,collectionLd,faqLd,firstSentence} from '@/lib/site/seo';
import {SITE_UPDATED} from '@/lib/site/updated';
import {anchor,sec} from '@/lib/site/railNavMore';
import type {Rail,RailItem} from '@/lib/site/railNav';
import {hasPt,toPt} from '@/lib/i18n/ptPaths';
import {PT_HUBS,PT_POSITIONS,PT_RULES,PT_TERMS,describePt,ptLines,ptOrder,type PtPosition,type PtRule,type PtTerm} from '@/lib/i18n/pt/registry';
import {positionQuizPt,ruleQuizPt,termQuizPt} from '@/lib/i18n/pt/quiz';
import {longDatePt} from '@/lib/i18n/pt/ui';
import {type Fact,Bullets,DataTable,PtCoachNotes,PtGuideEnd,PtIntro,PtPrintSheet,PtReadNext,PtSceneDiagram,QA,RuleExtraSection,Section,ptCrumbs} from '@/components/pt/PtParts';
import styles from '@/app/(site)/site.module.css';
/**
 * The pt-BR rules, terms and positions pages (pt-BR pilot, Dec 21 2026; docs/i18n/PT-PILOT.md): the Spanish pages' sections
 * (components/es/pages/GuidesEs.tsx) in the same order, with the pt-BR words (lib/i18n/pt/*.ts merged by registry.ts). Sections that
 * only list pages with no pt version yet (lessons, drills, books, game cards, card and rule decks) are left out; links go to the pt
 * page where one exists, else to the English page, marked “(em inglês)”.
 */
/** Every JSON-LD node on a pt page says inLanguage "pt-BR" (the English helpers write "en"). */
export const ptLd=<T,>(x:T):T=>JSON.parse(JSON.stringify(x),(k,v)=>k==='inLanguage'?'pt-BR':v);
const SUITS_OPEN=/^É ideal para\s+/;
const EN=' (em inglês)';
/** A link from a pt page to another pilot page, with its pt name; null when the page has no pt version. */
function ptLink(path:string):{path:string;name:string;line:string}|null{
 if(!hasPt(path))return null;
 const p=PT_POSITIONS().find(x=>x.path===path);if(p)return {path:p.ptPath,name:p.name,line:p.job};
 const r=PT_RULES().find(x=>x.path===path);if(r)return {path:r.ptPath,name:r.h1,line:`${r.law}, com diagrama`};
 const t=PT_TERMS().find(x=>x.path===path);if(t)return {path:t.ptPath,name:t.name,line:t.short};
 return null;
}
const ptLinks=(paths:readonly string[])=>paths.map(ptLink).filter((x):x is NonNullable<typeof x>=>!!x);
const uniq=<T extends {path:string},>(xs:readonly T[],not:string)=>xs.filter((x,i)=>x.path!==not&&xs.findIndex(y=>y.path===x.path)===i);
/** The rail of a pt guide page: back to the section hub, Overview, the page's sections, then the pilot's pages of the family. */
function ptRail(label:string,back:RailItem,sections:readonly RailItem[],pages:readonly RailItem[]):Rail{
 return {label,up:[back],groups:[{items:[{href:'#top',name:'Resumo'},...sections]},{title:'Em português',items:[...pages]}],pt:true};
}
const PT_POS_HUB={href:PT_HUBS.positions.path,name:'Posições do futebol'};

// ---- rules ------------------------------------------------------------------------------------------------------------------
export function RulePtPage({r}:{r:PtRule}){
 const crumbs=ptCrumbs({name:PT_HUBS.rules.crumb,path:PT_HUBS.rules.path},{name:r.name,path:r.ptPath}),quiz=ruleQuizPt(r);
 const moving=(ANIMATED_RULES as readonly string[]).includes(r.slug),pair=r.scenes.length>1,last=r.scenes.length-1;
 const facts:Fact[]=[{icon:'law',label:'Regra',value:r.law},{icon:'steps',label:'Confusões comuns',value:`${r.mixups.length} esclarecidas`,href:'#mixups'},
  {icon:'diagram',label:'Diagrama',value:moving?'Um desenho que se move':'Um desenho do campo',href:'#diagram'},{icon:'quiz',label:'Quiz rápido',value:`${quiz.length} perguntas`,href:'#quiz'}];
 const related=uniq([...ptLinks((r.links??[]).map(l=>l.path)),...PT_RULES().filter(x=>x.slug!==r.slug).map(x=>({path:x.ptPath,name:x.h1,line:`${x.law}, com diagrama`})),
  ...(r.slug==='yellow-and-red-cards'?ptLinks(['/learn/soccer-terms/yellow-card','/learn/soccer-terms/red-card']):[]),
  {path:PT_HUBS.rules.path,name:'Todas as regras do futebol'+EN,line:'As regras do jogo para crianças, cada uma com um diagrama'}],r.ptPath);
 return <>
  <JsonLd data={breadcrumbLd(crumbs)}/>
  <JsonLd data={ptLd({...articleLd({headline:r.title,path:r.ptPath,description:r.desc,published:SITE_UPDATED.guides,modified:SITE_UPDATED.guides,about:`${r.name} (regra do futebol)`,teaches:r.answer,image:diagramUrl(r.picture)}),hasPart:guideQuizPart({path:r.ptPath,name:`Quiz: ${r.name}`,questions:quiz})})}/>
  <JsonLd data={faqLd(r.faq)}/>
  <PtIntro rail={<RailNav rail={ptRail(r.name,{href:PT_HUBS.rules.path,name:'Regras do futebol'},[sec('diagram','Diagrama'),...(r.extra?[sec(r.extra.id,r.extra.title)]:[]),sec('referee','O que o árbitro olha'),sec('mixups','Confusões'),sec('formats','Por tamanho de jogo'),sec('faq','Perguntas')],
   PT_RULES().map(x=>({href:x.ptPath,name:x.name})))} current={r.ptPath}/>} crumbs={crumbs} h1={r.h1} lead={r.answer} facts={facts}/>
  <PtPrintSheet path={r.ptPath} what="folha da regra"/>
  <Section id="diagram" title={`${r.name}: diagrama`}>
   {pair
    ?<div className={styles.pair}>{r.scenes.map((s,j)=><div key={s.title}><h3 className={styles.h3}>{s.title}</h3><PtSceneDiagram id={`s${j}`} scene={s} small image={j===last?diagramUrl(r.picture):undefined} animate={moving?`passe: ${s.title.toLowerCase()}`:undefined}/></div>)}</div>
    :<PtSceneDiagram id="s0" scene={r.scenes[0]} image={diagramUrl(r.picture)} animate={moving?r.name.toLowerCase():undefined}/>}
  </Section>
  {r.extra&&<RuleExtraSection x={r.extra}/>}
  <Section id="referee" title="O que o árbitro olha">
   <Bullets items={r.refs}/>
   <p className={styles.caption}>Regra: {r.law}. <a href={r.lawUrl} rel="noopener" hrefLang="en">Leia nas Regras do Jogo (IFAB, em inglês)</a>.</p>
  </Section>
  <Section id="mixups" title="Confusões comuns">
   <ul className={styles.stack}>{r.mixups.map(m=><li key={m.said} className={styles.card}><h3 className={styles.h3}>{m.said}</h3><p>{m.truth}</p></li>)}</ul>
  </Section>
  <Section id="formats" title="No 7v7, 9v9, 11v11 e futsal" fold>
   <DataTable label={`${r.name} por tipo de jogo`} head={['Jogo','Como a regra funciona']} rows={r.formats}/>
   <p className={styles.caption}>As ligas de base definem as próprias regras para os jogos reduzidos, então confira as da sua liga. Fonte: IFAB, Regras do Jogo, revisadas em {longDatePt(FAMILY_CHECKED.rules)}.</p>
  </Section>
  <QA id="faq" title={`Perguntas sobre: ${r.name.toLowerCase()}`} faq={r.faq}/>
  <PtCoachNotes name={r.name} notes={r.notes}/>
  <GuideQuiz id="quiz" name={r.name.toLowerCase()} questions={quiz} lang="pt"/>
  <KeepReading lang="pt" groups={[{id:'related',links:related}]}/>
  <PtGuideEnd checked={FAMILY_CHECKED.rules}/>
  <PtReadNext order={ptOrder('rules')} path={r.ptPath}/>
 </>;
}

// ---- terms ------------------------------------------------------------------------------------------------------------------
export function TermPtPage({t}:{t:PtTerm}){
 const all=PT_TERMS(),crumbs=ptCrumbs({name:PT_HUBS.terms.crumb,path:PT_HUBS.terms.path},{name:t.name,path:t.ptPath}),quiz=termQuizPt(t,all);
 const rel=t.related.map(s=>all.find(x=>x.slug===s)).find(Boolean);
 const facts:Fact[]=[t.also?{icon:'tag',label:'Outros nomes',value:t.also}:{icon:'diagram',label:'Diagrama',value:'Um desenho do campo',href:'#diagram'},
  t.howFact?{icon:'steps',label:t.howFact.label,value:t.howFact.value,href:'#how'}:{icon:'steps',label:'Como funciona',value:`${t.how.length} passos`,href:'#how'},
  ...(rel?[{icon:'link' as const,label:'Termo relacionado',value:rel.name,href:rel.ptPath}]:[]),{icon:'quiz',label:'Quiz rápido',value:`${quiz.length} perguntas`,href:'#quiz'}];
 const related=uniq([...ptLinks((t.links??[]).map(l=>l.path)),...t.related.map(s=>all.find(x=>x.slug===s)).filter((x):x is PtTerm=>!!x).map(x=>({path:x.ptPath,name:x.name,line:x.short})),
  ...all.filter(x=>x.slug!==t.slug).map(x=>({path:x.ptPath,name:x.name,line:x.short})),
  {path:PT_HUBS.terms.path,name:'Todos os termos do futebol, de A a Z'+EN,line:'O glossário completo, com diagramas'}],t.ptPath);
 return <>
  <JsonLd data={breadcrumbLd(crumbs)}/>
  <JsonLd data={ptLd({...articleLd({headline:t.title,path:t.ptPath,description:t.desc,published:SITE_UPDATED.guides,modified:SITE_UPDATED.guides,about:`${t.name} (termo do futebol)`,teaches:t.answer,image:diagramUrl(t.picture)}),hasPart:guideQuizPart({path:t.ptPath,name:`Quiz: ${t.name}`,questions:quiz})})}/>
  <JsonLd data={{'@context':'https://schema.org','@type':'DefinedTerm',name:t.name,description:t.short,url:abs(t.ptPath),inLanguage:'pt-BR',...(t.also?{alternateName:t.also.split(', ')}:{})}}/>
  <JsonLd data={faqLd(t.faq)}/>
  <PtIntro rail={<RailNav rail={ptRail(t.name,{href:PT_HUBS.terms.path,name:'Termos do futebol'},[sec('diagram','Diagrama'),sec('how',t.howTitle),...(t.extra?[sec(t.extra.id,t.extra.title)]:[]),sec('mistakes','Erros'),sec('faq','Perguntas')],
   all.map(x=>({href:x.ptPath,name:x.name})))} current={t.ptPath}/>} crumbs={crumbs} h1={t.h1} lead={t.answer} facts={facts}/>
  <Section id="diagram" title={`${t.name}: diagrama`}><PtSceneDiagram id="s0" scene={t.scene} image={diagramUrl(t.picture)} animate={(ANIMATED_TERMS as readonly string[]).includes(t.slug)?t.name.toLowerCase():undefined}/></Section>
  <Section id="how" title={t.howTitle}><ol>{t.how.map(h=><li key={h}>{h}</li>)}</ol></Section>
  {t.extra&&<RuleExtraSection x={t.extra}/>}
  <Section id="mistakes" title="Erros comuns"><Bullets items={t.mistakes}/></Section>
  <Section id="formats" title="No 7v7, 9v9, 11v11 e futsal" fold><p>{t.formats}</p></Section>
  <QA id="faq" title={`Perguntas sobre: ${/^\d/.test(t.name)?t.name:t.name.toLowerCase()}`} faq={t.faq}/>
  <PtCoachNotes name={t.name} notes={t.notes}/>
  <GuideQuiz id="quiz" name={/^\d/.test(t.name)?t.name:t.name.toLowerCase()} questions={quiz} lang="pt"/>
  <KeepReading lang="pt" groups={[{id:'related',links:related}]}/>
  <PtGuideEnd checked={FAMILY_CHECKED.terms}/>
  <PtReadNext order={ptOrder('terms')} path={t.ptPath}/>
 </>;
}

// ---- positions --------------------------------------------------------------------------------------------------------------
/** The two positions without a pt page in the pilot: pt names for the hub's cards (they link to the English pages). */
const OTHER_POS:Readonly<Record<string,{name:string;short:string;job:string}>>={
 'wingback':{name:'Ala',short:'AE / AD',job:'O ala cobre um lado inteiro do campo: ataca como um ponta e defende como um lateral.'},
 'attacking-midfielder':{name:'Meia ofensivo',short:'MEI',job:'O meia ofensivo joga entre o meio de campo e o centroavante, e a função dele é criar chances de gol.'}};
const posCard=(slug:string)=>{const p=PT_POSITIONS().find(x=>x.slug===slug);if(p)return {path:p.ptPath,name:p.name,short:p.short,job:p.job};
 const en=POSITIONS.find(x=>x.slug===slug)!,o=OTHER_POS[slug];return {path:en.path,name:o.name+EN,short:o.short,job:o.job};};
function PtDiagram({id,format,lines,what,mark,markName,image}:{id:string;format:GuideFormat;lines:Parameters<typeof ptLines>[0];what:string;mark?:string;markName?:string;image?:string}){
 const pt=ptLines(lines),desc=describePt({format,what,lines:pt,highlight:markName});
 return <figure className={styles.figure}>
  <div className={styles.art}><PitchDiagram id={id} format={format} spots={place(pt,'base')} arrows={[]} title={what[0].toUpperCase()+what.slice(1)} desc={desc} mark={mark}/></div>
  <figcaption className={styles.caption}>{desc}{image&&<DiagramPicture image={image} alt={diagramAlt(what,'pt')} label="Abra este diagrama como imagem"/>}</figcaption>
 </figure>;
}
export function PositionsHubPtPage(){
 const H=PT_HUBS.positions,crumbs=ptCrumbs({name:H.crumb,path:H.path}),all=PT_POSITIONS(),full=formationBySlug('11v11-4-3-3')!;
 const cards=POSITIONS.map(p=>posCard(p.slug)),badge=(slug:string)=>shirtBadge(POSITIONS.find(x=>x.slug===slug)!.numbers);
 return <>
  <JsonLd data={breadcrumbLd(crumbs)}/>
  <JsonLd data={ptLd(collectionLd({name:H.h1,path:H.path,description:H.description,published:SITE_UPDATED.guides,modified:SITE_UPDATED.guides,items:all.map(p=>({name:p.name,path:p.ptPath}))}))}/>
  <JsonLd data={faqLd(H.faq)}/>
  <PtIntro rail={<RailNav rail={{label:'Posições nesta página',up:[],groups:[{items:[{href:'#top',name:'Resumo'},sec('pitch','No campo'),sec('jobs','Ataque e defesa'),sec('numbers','Números de 1 a 11'),sec('formats','7v7, 9v9 e 11v11'),sec('faq','Perguntas')]},
   {title:'Cada posição',items:all.map(p=>anchor('position',p.ptPath,p.name))}],pt:true}} current="#top"/>} crumbs={crumbs} h1={H.h1} lead={H.lead} cta/>
  <Section id="pitch" title="As onze posições num só campo">
   <PtDiagram id="all" format="11v11" lines={full.lines} what="as onze posições do futebol numa formação 4-3-3" image={formationImage(full.slug)}/>
   <ul>{H.lines.map(l=><li key={l.name}><b>{l.name}.</b> {l.text}</li>)}</ul>
  </Section>
  <Band id="each" title="Cada posição explicada" tone="tint" icon="shirt" count={`${cards.length} posições`}>
   <CardGrid lang="pt" ids="position" show={cards.length} cards={POSITIONS.map((p,i)=>({path:cards[i].path,name:`${cards[i].name} (${cards[i].short})`,line:cards[i].job,icon:'shirt' as const,badge:badge(p.slug)}))}/>
  </Band>
  <Section id="jobs" title="O que cada posição faz no ataque e na defesa">
   <DataTable label="O que cada posição do futebol faz" head={['Posição','No ataque','Na defesa']} rows={all.map(p=>[<a key={p.slug} href={p.ptPath}>{p.name}</a>,p.glance.attack,p.glance.defend])}/>
  </Section>
  <Section id="numbers" title="Os números das posições, de 1 a 11">
   <Bullets items={H.numbers}/>
   <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Números das posições"><table className={styles.table}>
    <thead><tr><th scope="col">Número</th><th scope="col">Posição</th><th scope="col">Função</th></tr></thead>
    <tbody>{NUMBERS.map((n,i)=><tr key={n.n} data-number={n.n}><th scope="row">{n.n}</th><td><a href={posCard(n.slug).path}>{H.numberRows[i].name}</a></td><td>{H.numberRows[i].line}</td></tr>)}</tbody>
   </table></div>
  </Section>
  <Section id="formats" title="Como as posições mudam no 7v7, 9v9 e 11v11">
   <ul className={styles.stack}>{(['7v7','9v9','11v11'] as const).map((f,i)=>{const fm=FORMATIONS.find(x=>x.slug===['7v7-2-3-1','9v9-3-2-3','11v11-4-3-3'][i])!;return <li key={f} className={styles.card}><h3 className={styles.h3}>{f}</h3><p>{H.formats[i].text}</p>
    <p><a href={fm.path} hrefLang="en">Veja a formação {fm.shape}{EN}</a>.</p></li>;})}</ul>
   <p>{H.futsal}</p>
  </Section>
  <QA id="faq" title="Perguntas sobre as posições" faq={H.faq}/>
  <KeepReading lang="pt" groups={[{id:'related',links:[...PT_TERMS().slice(0,4).map(x=>({path:x.ptPath,name:x.name,line:x.short})),...PT_RULES().slice(0,2).map(x=>({path:x.ptPath,name:x.h1,line:`${x.law}, com diagrama`}))]}]}/>
  <PtGuideEnd checked={FAMILY_CHECKED.positions}/>
 </>;
}
export function PositionPtPage({p}:{p:PtPosition}){
 const H=PT_HUBS.positions,all=PT_POSITIONS(),f=formationBySlug(p.diagram)!,lower=p.name.toLowerCase();
 const crumbs=ptCrumbs({name:H.crumb,path:H.path},{name:p.name,path:p.ptPath}),quiz=positionQuizPt(p,all,SUITS_OPEN);
 const used=FORMATIONS.filter(x=>x.lines.some(l=>l.spots.some(s=>s.pos===p.slug)));
 const facts:Fact[]=[{icon:'shirt',label:'Número da camisa',value:p.numbers,href:'#number'},{icon:'tag',label:'Abreviação',value:p.short},
  {icon:'lineup',label:'Onde',value:`Diagrama ${f.shape}`,href:'#where'},{icon:'quiz',label:'Quiz rápido',value:`${quiz.length} perguntas`,href:'#quiz'}];
 return <>
  <JsonLd data={breadcrumbLd(crumbs)}/>
  <JsonLd data={ptLd({...articleLd({headline:p.title,path:p.ptPath,description:p.desc,published:SITE_UPDATED.guides,modified:SITE_UPDATED.guides,about:`${p.name} (posição do futebol)`,teaches:p.job,image:positionImage(p.slug)}),hasPart:guideQuizPart({path:p.ptPath,name:`Quiz: ${p.name}`,questions:quiz})})}/>
  <JsonLd data={faqLd(p.faq)}/>
  <PtIntro rail={<RailNav rail={ptRail(p.name,PT_POS_HUB,[sec('where','Onde joga'),sec('glance','Num relance'),sec('with','Com a bola'),sec('without','Sem a bola'),sec('habits','Hábitos'),sec('number','Número da camisa'),sec('faq','Perguntas')],
   all.map(x=>({href:x.ptPath,name:x.name})))} current={p.ptPath}/>} crumbs={crumbs} h1={p.h1} lead={p.answer} more={p.suits} facts={facts}/>
  <Section id="where" title={`Onde joga: ${lower}`}>
   <PtDiagram id="where-d" format={f.format} lines={f.lines} what={`a posição de ${lower} numa formação ${f.shape}`} mark={p.slug} markName={lower} image={positionImage(p.slug)}/>
   <p>{p.where}</p>
  </Section>
  <Section id="glance" title={`${p.name}: a função num relance`}>
   <DataTable label={`${p.name}: num relance`} head={['',p.name]} rows={[['No ataque',p.glance.attack],['Na defesa',p.glance.defend],['Qualidades',p.glance.skills],['Número da camisa',p.numbers],
    ['Formações',<>{used.slice(0,4).map((x,i)=><span key={x.slug}>{i>0&&', '}<a href={x.path} hrefLang="en">{x.shape} ({x.format})</a></span>)}{used.length>0&&` (páginas em inglês). `}</>]]}/>
  </Section>
  <Section id="with" title="Com a bola"><Bullets items={p.withBall}/></Section>
  <Section id="without" title="Sem a bola"><Bullets items={p.withoutBall}/></Section>
  <Section id="habits" title="Três hábitos para treinar">
   <ol className={styles.stack}>{p.habits.map(h=><li key={h.name} className={styles.card}><h3 className={styles.h3}>{h.name}</h3><p>{h.how}</p></li>)}</ol>
  </Section>
  <Section id="number" title={`Número da camisa: ${p.numbers}`}>
   <p>{p.numberLine} Os números são um costume da época em que os titulares usavam do 1 ao 11. Hoje os jogadores podem usar qualquer número.</p>
  </Section>
  <Section id="small" title="No 7v7, 9v9 e futsal" fold><p>{p.small}</p></Section>
  <QA id="faq" title={`Perguntas sobre: ${lower}`} faq={p.faq}/>
  <PtCoachNotes name={p.name} notes={p.notes}/>
  <GuideQuiz id="quiz" name={lower} questions={quiz} lang="pt"/>
  <KeepReading lang="pt" groups={[{id:'related',label:'Posição',icon:'shirt',links:[...all.filter(x=>x.slug!==p.slug).map(x=>({path:x.ptPath,name:x.name,line:`Número ${x.numbers}`})),{path:H.path,name:'Todas as posições do futebol',line:H.blurb}]},
   {id:'rules',links:ptLinks(['/learn/soccer-rules/offside','/learn/soccer-rules/handball','/learn/soccer-rules/back-pass-rule'].filter(()=>['goalkeeper','center-back','striker'].includes(p.slug)))}]}/>
  <PtGuideEnd checked={FAMILY_CHECKED.positions}/>
  <PtReadNext order={ptOrder('positions')} path={p.ptPath}/>
 </>;
}
