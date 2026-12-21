import JsonLd from '@/components/seo/JsonLd';
import RailNav from '@/components/site/shell/RailNav';
import KeepReading from '@/components/site/KeepReading';
import {chartBySlug} from '@/lib/site/sizes';
import {diagramUrl} from '@/lib/site/guides';
import {FAMILY_CHECKED} from '@/lib/site/checked';
import {scene} from '@/lib/site/scenes';
import {articleLd,breadcrumbLd,faqLd} from '@/lib/site/seo';
import {SITE_UPDATED} from '@/lib/site/updated';
import {sec} from '@/lib/site/railNavMore';
import {toPt} from '@/lib/i18n/ptPaths';
import {CHARTS_PT,CHART_FIELDS_PT} from '@/lib/i18n/pt/charts';
import {PT_HUBS,PT_RULES,PT_TERMS} from '@/lib/i18n/pt/registry';
import {Bullets,DataTable,PtGuideEnd,PtIntro,PtSceneDiagram,QA,Section,ptCrumbs} from '@/components/pt/PtParts';
import {ptLd} from './GuidesPt';
import styles from '@/app/(site)/site.module.css';
/** The pt-BR size charts (pt-BR pilot, Dec 21 2026): the Spanish chart page (components/es/pages/HubsEs.tsx ChartEsPage) in pt-BR. */
export function ChartPtPage({slug}:{slug:string}){
 const c=chartBySlug(slug)!,e=CHARTS_PT[slug],path=toPt(c.path),crumbs=ptCrumbs({name:e.crumb,path});
 const fields=CHART_FIELDS_PT.scenes.map((s,i)=>scene({format:i?'11v11':'7v7',title:s.title,who:'',caption:s.caption}));
 const other=Object.keys(CHARTS_PT).filter(k=>k!==slug).map(k=>({path:toPt(chartBySlug(k)!.path),name:CHARTS_PT[k].h1,line:CHARTS_PT[k].blurb}));
 const rules=PT_RULES().filter(r=>r.slug==='substitutions-and-game-length'||r.slug==='offside').map(r=>({path:r.ptPath,name:r.h1,line:`${r.law}, com diagrama`}));
 const terms=PT_TERMS().filter(t=>t.slug==='penalty-area'||t.slug==='goal-area').map(t=>({path:t.ptPath,name:t.name,line:t.short}));
 return <>
  <JsonLd data={breadcrumbLd(crumbs)}/>
  <JsonLd data={ptLd(articleLd({headline:e.title,path,description:e.description,published:SITE_UPDATED.guides,modified:SITE_UPDATED.guides,about:e.h1,teaches:e.lead,image:diagramUrl(c.picture)}))}/>
  <JsonLd data={faqLd(e.faq)}/>
  <PtIntro crumbs={crumbs} h1={e.h1} lead={e.lead} more={e.more} rail={<RailNav rail={{label:e.crumb,up:[{href:PT_HUBS.positions.path,name:'Posições do futebol'}],
   groups:[{items:[{href:'#top',name:'Resumo'},...c.tables.map((t,i)=>sec(t.id,e.tables[i].title)),...(c.fields?[sec('fields','Os campos')]:[]),...c.sections.map((x,i)=>sec(x.id,e.sections[i].title)),sec('faq','Perguntas')]},
   {title:'Em português',items:Object.keys(CHARTS_PT).map(k=>({href:toPt(chartBySlug(k)!.path),name:CHARTS_PT[k].crumb}))}],pt:true}} current={path}/>}/>
  {c.tables.map((t,i)=>{const x=e.tables[i];return <Section key={t.id} id={t.id} title={x.title}>
   {x.intro&&<p>{x.intro}</p>}
   <DataTable label={x.title} head={x.head} rows={x.rows}/>
   <p className={styles.caption}>{x.note}</p>
  </Section>;})}
  {c.fields&&<Section id="fields" title={CHART_FIELDS_PT.title}>
   <div className={styles.pair}>{fields.map((f,i)=><div key={f.title}><h3 className={styles.h3}>{f.title}</h3><PtSceneDiagram id={`f${i}`} scene={f} small/></div>)}</div>
  </Section>}
  {c.sections.map((s,i)=><Section key={s.id} id={s.id} title={e.sections[i].title}><Bullets items={e.sections[i].items}/></Section>)}
  <QA id="faq" title={`Perguntas sobre: ${e.crumb.toLowerCase()}`} faq={e.faq}/>
  <KeepReading lang="pt" groups={[{id:'related',links:[...other,...rules,...terms]}]}/>
  <PtGuideEnd checked={FAMILY_CHECKED.sizes}/>
 </>;
}
