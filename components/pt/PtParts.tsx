import PitchDiagram from '@/lib/site/PitchDiagram';
import {DiagramPicture,diagramAlt} from '@/lib/site/DiagramPicture';
import {esPageRef} from '@/components/es/esRequest';
import {pageModified} from '@/lib/site/lastmod';
import {sceneMotion} from '@/lib/site/sceneMotion';
import type {Scene} from '@/lib/site/scenes';
import MotionToggle from '@/components/site/MotionToggle';
import PlayBar from '@/components/site/PlayBar';
import PrintButton from '@/components/site/PrintButton';
import {abs,PLAY_PATH,type Crumb} from '@/lib/site/seo';
import {PT_UI,longDatePt} from '@/lib/i18n/pt/ui';
import {navSection} from '@/lib/site/navSection';
import type {CoachNotesEs} from '@/lib/i18n/es/types';
import p from '@/components/site/printSheet.module.css';
import rt from '@/components/site/railTarget.module.css';
import styles from '@/app/(site)/site.module.css';
import {QuickAnswer,type Fact} from '@/lib/site/GuideParts';
import {FactIcon} from '@/components/site/FactIcons';
import OnThisPage from '@/components/site/OnThisPage';
export {Bullets,DataTable,LinkList,QuickAnswer,Section,RuleExtraSection,type Fact} from '@/lib/site/GuideParts';
export {QA} from '@/components/site/LessonHub';
/**
 * The pt-BR versions of the guide pages' shared parts (pt-BR pilot, Dec 21 2026): the Spanish parts (components/es/EsParts.tsx)
 * with pt-BR words (lib/i18n/pt/ui.ts), the same markup and classes, so the English and Spanish output never changes.
 */
export function PtBreadcrumbs({crumbs}:{crumbs:readonly Crumb[]}){
 return <nav aria-label={PT_UI.crumbNav} className={styles.crumbs} data-nav-section={navSection(crumbs.map(c=>c.path.replace(/^\/pt(?=\/)/,'')))}><ol>{crumbs.map((c,i)=><li key={c.path}>{i<crumbs.length-1?<a href={c.path}>{c.name}</a>:<span aria-current="page">{c.name}</span>}</li>)}</ol></nav>;
}
/** pt-BR breadcrumbs: Início (the island's home, English for now) › the section › the page. */
export const ptCrumbs=(...tail:Crumb[]):Crumb[]=>[{name:PT_UI.home,path:'/'},...tail];
const noBreak=(s:string)=>s.split(/(\d+(?:-\d+)+)/).map((x,i)=>i%2?<span key={i} style={{whiteSpace:'nowrap'}}>{x}</span>:x);
export function PtIntro({crumbs,h1,lead,more,cta,facts,toc=!cta,rail,names=true}:{crumbs:readonly Crumb[];h1:string;lead:string;more?:React.ReactNode;cta?:boolean;facts?:readonly Fact[];toc?:boolean;rail?:React.ReactNode;names?:boolean}){
 return <>{rail}<header className={`${styles.intro} ${rt.target}`} id="top">
  <PtBreadcrumbs crumbs={crumbs}/>
  <h1 className={styles.title}>{noBreak(h1)}</h1>
  <QuickAnswer lead={lead} facts={facts}/>
  {more&&<p>{more}</p>}
  {names&&<p className={styles.caption}>{PT_UI.guideNames}</p>}
  {cta&&<a className={styles.cta} href={PLAY_PATH}>{PT_UI.playIsland}</a>}
 </header>{toc&&<OnThisPage lang="pt"/>}</>;
}
export const sceneDescPt=(s:Scene)=>PT_UI.sceneDesc(s.format,s.caption);
export function PtSceneDiagram({id,scene,small,image,animate}:{id:string;scene:Scene;small?:boolean;image?:string;animate?:string}){
 const desc=sceneDescPt(scene),root=`${id}-anim`,motion=animate?sceneMotion(scene,root):null;
 const art=<PitchDiagram id={id} format={scene.format} spots={scene.spots} arrows={scene.runs} title={scene.title} desc={desc} small={small} scene={{ball:scene.ball,lineY:scene.lineY,lineWord:scene.lineWord,zone:scene.zone,passes:scene.passes}}/>;
 return <figure className={styles.figure}>
  {motion
   ?<div className={`${styles.art} ${styles.anim}`} id={root} data-anim=""><style dangerouslySetInnerHTML={{__html:motion.css}}/>{art}<MotionToggle name={animate!} lang="pt"/></div>
   :<div className={styles.art}>{art}</div>}
  <figcaption className={styles.caption}>{scene.caption}{image&&<DiagramPicture image={image} alt={diagramAlt(scene.title,'pt')} label={PT_UI.openPicture}/>}</figcaption>
 </figure>;
}
export function PtGuideEnd({checked}:{checked?:string}){
 const en=esPageRef().en,date=en?pageModified(en,''):'';
 return <><div className={styles.endNote}><p className={styles.caption}>{PT_UI.guideFoot}</p>
  {checked&&<p className={styles.caption} data-checked={checked}>{PT_UI.lastChecked}: <time dateTime={checked}>{longDatePt(checked)}</time>. <a href="/about/how-we-check-facts" hrefLang="en">{PT_UI.howWeCheck}</a>.</p>}
  {date&&<p className={styles.caption} data-updated={date}>{PT_UI.lastUpdated}: <time dateTime={date}>{longDatePt(date)}</time>.</p>}</div>
  <p className={styles.end}><a className={styles.cta} href={PLAY_PATH} data-play-cta="">{PT_UI.playIsland}</a></p><PlayBar href={PLAY_PATH} text={PT_UI.learnIsland} lang="pt"/></>;
}
/** The English data keeps US age labels (U10); Brazil says sub-10. */
export const ageLabelPt=(l:string)=>l==='U13 and up'?'Sub-13 em diante':l.replace(/^U(\d+)$/,'Sub-$1');
export function PtCoachNotes({name,notes}:{name:string;notes:CoachNotesEs}){
 return <section className={`${styles.section} ${styles.panel}`} aria-labelledby="coach-notes"><h2 className={`${styles.h2} ${styles.notesH} ${rt.target}`} id="coach-notes"><FactIcon kind="whistle" size={28}/><span>{PT_UI.coachNotes}: {name}</span></h2>
  {notes.coach&&<p><b>{PT_UI.coachPoint}:</b> {notes.coach}</p>}
  {notes.match&&<p><b>{PT_UI.inMatch}:</b> {notes.match}</p>}
  {notes.mistakes&&notes.mistakes.length>0&&<><h3 className={styles.h3}>{PT_UI.mistakes}</h3><ul>{notes.mistakes.map(t=><li key={t}>{t}</li>)}</ul></>}
  <h3 className={styles.h3}>{PT_UI.byAge}</h3>
  <ul>{notes.ages.map(([l,t])=><li key={l}><b>{ageLabelPt(l)}:</b> {t}</li>)}</ul>
 </section>;
}
export function PtPrintSheet({path,what='folha'}:{path:string;what?:string}){
 const url=abs(path);
 return <div className={p.sheet} data-print-sheet="">
  <div className={p.screen}><PrintButton label={PT_UI.print}/> <span className={p.hint}>{PT_UI.printHint(what)}</span></div>
  <p className={p.url}>{PT_UI.printUrl} · {url.replace(/^https:\/\//,'')}</p>
 </div>;
}
/** "Leia depois": the next and previous pt page in a family's order. */
export function PtReadNext({order,path}:{order:readonly {path:string;name:string}[];path:string}){
 const i=order.findIndex(x=>x.path===path);if(i<0||order.length<2)return null;
 const prev=order[(i-1+order.length)%order.length],next=order[(i+1)%order.length];
 return <nav className={styles.pager} aria-label={PT_UI.readNext} data-read-next="">
  <a rel="prev" href={prev.path}><span className={styles.pagerWord}>{PT_UI.previous}</span><span className={styles.pagerName}>{prev.name}</span></a>
  <a rel="next" href={next.path}><span className={styles.pagerWord}>{PT_UI.readNext}</span><span className={styles.pagerName}>{next.name}</span></a>
 </nav>;
}
