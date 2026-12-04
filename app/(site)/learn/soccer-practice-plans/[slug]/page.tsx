import KeepReading,{lessonLinks} from '@/components/site/KeepReading';
import {withMesh} from '@/lib/site/mesh';
import ReadNext from '@/components/site/ReadNext';
import {notFound} from 'next/navigation';
import JsonLd from '@/components/seo/JsonLd';
import {QA} from '@/components/site/LessonHub';
import {AGE_YEARS,DRILLS_HUB,drillLine} from '@/lib/site/drills';
import {ageGuide} from '@/lib/site/drillGuides';
import {G} from '@/lib/site/drillLinks';
import {PLANS,PLANS_HUB,PLAN_SAFETY_LINE,PPP_LINE,PRACTICE_RANGE,clock,planBySlug,plansForAge} from '@/lib/site/plans';
import {GUIDE_FOOT,diagramUrl,guideCrumbs} from '@/lib/site/guides';
import {FAMILY_CHECKED} from '@/lib/site/checked';
import {CheckedLine,Bullets,DataTable,GuideIntro,PlayEnd,RuleExtraSection,Section} from '@/lib/site/GuideParts';
import {Checklist,Glance} from '@/components/site/PageParts';
import {DrillList,GridFigure} from '@/lib/site/DrillParts';
import {AppLink} from '@/components/site/tools/ToolParts';
import {articleLd,breadcrumbLd,faqLd,pageMeta} from '@/lib/site/seo';
import {SITE_UPDATED} from '@/lib/site/updated';
import styles from '../../../site.module.css';
import RailNav from '@/components/site/shell/RailNav';
import {planRail} from '@/lib/site/railNavMore';

/**
 * /learn/soccer-practice-plans/<slug>: one practice plan (lib/site/plans.ts): the clock table (each activity links to its
 * drill page), equipment, coach notes and a swap. The part inside `printPage` prints on one page; the rest is `noPrint`
 * (print rules at the end of site.module.css). No script: the reader prints with the browser's own Print command.
 */
export const dynamic='force-static';
export const dynamicParams=false;
export const generateStaticParams=()=>PLANS.map(p=>({slug:p.slug}));
export function generateMetadata({params}:{params:{slug:string}}){
 const p=planBySlug(params.slug);if(!p)return {};
 return pageMeta(p.title,p.desc,p.path,{whole:true,image:{url:diagramUrl(p.picture),alt:`Setup diagram of a drill from the ${p.h1}`}});
}
export default function PlanPage({params}:{params:{slug:string}}){
 const p=planBySlug(params.slug);if(!p)notFound();
 const crumbs=guideCrumbs({name:PLANS_HUB.crumb,path:PLANS_HUB.path},{name:p.name,path:p.path}),guide=ageGuide(p.age),shown=p.drills.find(d=>d.picture===p.picture)!;
 const related=[...plansForAge(p.age).filter(x=>x!==p).map(x=>({path:x.path,name:x.h1,line:`${x.minutes} minutes: ${x.goal.toLowerCase()}`})),{path:guide.path,name:guide.h1,line:guide.blurb},...p.links,G.calc,
  {path:PLANS_HUB.path,name:'All soccer practice plans',line:PLANS_HUB.blurb},{path:DRILLS_HUB.path,name:'All soccer drills for kids',line:DRILLS_HUB.blurb}];
 return <>
  <JsonLd data={breadcrumbLd(crumbs)}/>
  <JsonLd data={articleLd({headline:p.title,path:p.path,description:p.desc,published:SITE_UPDATED.guides,modified:SITE_UPDATED.guides,about:`${p.h1} (youth soccer coaching)`,teaches:p.goal,image:diagramUrl(p.picture)})}/>
  <JsonLd data={faqLd(p.faq)}/>
  <RailNav rail={planRail()} current="#top"/>{/* outside .printPage: the shell keys on a direct child of main; print hides it */}
  <div className={styles.printPage}>
   <GuideIntro top crumbs={crumbs} h1={p.h1} lead={p.lead}/>
   {/* round 4A (Nov 22 2026): the same plan inside the coach app, with a session timer */}
   <div className={styles.noPrint}><AppLink href={`/coach#tool=plans&plan=${p.slug}`} label="Open in the Coach app" line="The same plan in the free coach app: a step timer for each part, every drill with its diagram, works offline."/></div>
   <Section id="facts" title="At a glance">
    <Glance label={`${p.h1}: at a glance`} items={[{icon:'kid',label:'Age group',value:`${p.age} (${AGE_YEARS[p.age]})`},{icon:'clock',label:'Length',value:`${p.minutes} minutes (guidance for ${p.age}: ${PRACTICE_RANGE[p.age]})`},{icon:'people',label:'Players',value:p.players},{icon:'flag',label:'Goal for the day',value:p.goal},{icon:'court',label:'Final game',value:p.field}]}/>
   </Section>
   <Section id="clock" title={`The ${p.minutes}-minute plan`}>
    <DataTable label={`${p.h1}: clock table`} head={['Time','Activity','Stage','What it is for']}
     rows={p.rows.map(r=>[`${clock(r.start)} to ${clock(r.end)}`,r.drill?<a key="a" href={r.drill.path}>{r.activity}</a>:r.activity,r.stage,r.purpose])}/>
    <p className={styles.caption}>Times are minutes from the start of practice. Tap an activity for its setup diagram and coaching points.</p>
   </Section>
   <div className={styles.printCols}>
    <Section id="equipment" title="Equipment"><Bullets items={p.equipment}/></Section>
    <Section id="notes" title="Coach notes"><Checklist items={p.notes}/></Section>
   </div>
   <Section id="swap" title="If it is going badly">
    <ul className={styles.stack}><li className={styles.card}><h3 className={styles.h3}>{p.swap.sign}</h3><p>{p.swap.instead}</p></li></ul>
    <p className={styles.caption}>{PLAN_SAFETY_LINE}</p>
   </Section>
  </div>
  <div className={styles.noPrint}>
   {p.example&&<RuleExtraSection x={p.example}/>/* Dec 4 2026 (not-indexed pass): the page's own worked example */}
   <Section id="structure" title="How this plan is built"><p>{PPP_LINE}</p><p>To print this plan on one page, use your browser’s Print command.</p></Section>
   <Section id="drills" title="Drills in this plan">
    <GridFigure id="s0" scene={shown.scene} image={diagramUrl(shown.picture)}/>
    <DrillList items={p.drills.map(d=>({drill:d,line:drillLine(d)}))}/>
   </Section>
   <QA id="faq" title={`Questions about this ${p.age} practice`} faq={p.faq}/>
   <KeepReading groups={withMesh([{id:'lessons',label:'Lesson',icon:'steps',links:lessonLinks(p.lessons)},{id:'related',links:related}],p.path)}/>
   <p className={styles.caption}>{GUIDE_FOOT}</p>
   <CheckedLine date={FAMILY_CHECKED.plans}/>
   <PlayEnd/>
  </div>
  <ReadNext path={p.path}/>
 </>;
}
