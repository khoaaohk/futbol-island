import KeepReading,{lessonLinks} from '@/components/site/KeepReading';
import RailNav from '@/components/site/shell/RailNav';
import {hubRail,sec} from '@/lib/site/railNavMore';
import JsonLd from '@/components/seo/JsonLd';
import {QA} from '@/components/site/LessonHub';
import {DRILLS,DRILLS_HUB as HUB,DRILL_SAFETY_LINE,SKILLS,drill,drillLine,drillsBySkill} from '@/lib/site/drills';
import {AGE_GUIDES,SKILL_GUIDES} from '@/lib/site/drillGuides';
import {PLANS_HUB} from '@/lib/site/plans';
import {diagramUrl,guideCrumbs} from '@/lib/site/guides';
import {Bullets,GuideEnd,GuideIntro,LinkList,Section} from '@/lib/site/GuideParts';
import {DrillList,GridFigure} from '@/lib/site/DrillParts';
import {breadcrumbLd,collectionLd,faqLd,pageMeta} from '@/lib/site/seo';
import {SITE_UPDATED} from '@/lib/site/updated';
import styles from '../../site.module.css';

/** /learn/soccer-drills: the drills hub (lib/site/drills.ts). No filters and no script: sections by age and by skill, with anchor links. */
export const dynamic='force-static';
const PICTURE=diagramUrl('sharks-and-minnows-drill.png');
export const metadata=pageMeta(HUB.title,HUB.description,HUB.path,{whole:true,image:{url:PICTURE,alt:'Setup diagram of the Sharks and Minnows soccer drill'}});
export default function DrillsHub(){
 const crumbs=guideCrumbs({name:HUB.crumb,path:HUB.path}),sharks=drill('sharks-and-minnows');
 return <>
  <JsonLd data={breadcrumbLd(crumbs)}/>
  <JsonLd data={collectionLd({name:HUB.h1,path:HUB.path,description:HUB.description,published:SITE_UPDATED.guides,modified:SITE_UPDATED.guides,items:[...AGE_GUIDES,...SKILL_GUIDES].map(g=>({name:g.h1,path:g.path})).concat(DRILLS.map(d=>({name:d.h1,path:d.path})))})}/>
  <JsonLd data={faqLd(HUB.faq)}/>
  <GuideIntro top rail={<RailNav rail={hubRail('Soccer drills on this page',[{items:[sec('by-age','By age'),sec('by-skill','By skill'),...SKILLS.map(s=>sec(s.id,s.name)),sec('picture','The diagram'),sec('how','How to use them'),sec('guides','Guides and plans'),sec('faq','Questions'),sec('keep-reading','Keep reading')]}])} current="#top"/>} crumbs={crumbs} h1={HUB.h1} lead={HUB.lead} more={HUB.more} cta/>
  <Section id="by-age" title="Soccer drills by age">
   <p>Each age page is a short guide: what players can do, how to group them, the best drills and what to avoid.</p>
   <LinkList ids="age" links={AGE_GUIDES.map(g=>({path:g.path,name:g.h1,line:g.blurb}))}/>
  </Section>
  <Section id="by-skill" title="Soccer drills by skill">
   <p>Jump to a skill on this page.</p>
   <LinkList links={SKILLS.map(s=>({path:`#${s.id}`,name:s.name,line:`${drillsBySkill(s.id).length} drills. ${s.line}`}))}/>
  </Section>
  {SKILLS.map(s=><Section key={s.id} id={s.id} title={s.name}>
   <p>{s.line}</p>
   <DrillList ids="drill" items={drillsBySkill(s.id).map(d=>({drill:d,line:drillLine(d)}))}/>
  </Section>)}
  <Section id="picture" title="Every drill has a setup diagram like this">
   <GridFigure id="hub" scene={sharks.scene} image={PICTURE}/>
   <p>The area is drawn in proportion with its size in yards and metres. <a href={sharks.path}>See how to play Sharks and Minnows</a>.</p>
  </Section>
  <Section id="how" title="How to use these drills">
   <Bullets items={HUB.how}/>
   <p className={styles.caption}>{DRILL_SAFETY_LINE}</p>
  </Section>
  <Section id="guides" title="Guides by skill and practice plans">
   <LinkList links={[...SKILL_GUIDES.map(g=>({path:g.path,name:g.h1,line:g.blurb})),{path:PLANS_HUB.path,name:PLANS_HUB.h1,line:PLANS_HUB.blurb},
    /* Nov 26 2026 (SEO lift): the two new drill guides (lib/site/gapPages.ts) */{path:'/learn/soccer-drills/solo-soccer-drills',name:'Soccer drills to do by yourself',line:'9 solo drills with a ball and a wall, by age'},{path:'/learn/soccer-drills/teaching-kids-possession',name:'Teaching kids possession',line:'A coach’s guide: 3 keep-away games and what to say'},
    /* Nov 27 2026 (ai-visibility) */{path:'/learn/soccer-drills/soccer-warm-up-for-kids',name:'Soccer warm-up for kids',line:'A 10-minute plan with a ball, and FIFA 11+ Kids'}]}/>
  </Section>
  <QA id="faq" title="Questions about soccer drills" faq={HUB.faq}/>
  <KeepReading groups={[{id:'lessons',label:'Lesson',icon:'steps',links:lessonLinks(HUB.lessons)},{id:'related',links:[{path:'/learn/soccer-rules',name:'Soccer rules for kids',line:'Every rule with a diagram'},{path:'/learn/soccer-positions',name:'Soccer positions for kids',line:'What each player does'},{path:'/tools/soccer-playing-time-calculator',name:'Soccer playing time calculator',line:'Plan fair playing time for every player on game day'},{path:'/tools/soccer-practice-plan-generator',name:'Soccer practice plan generator',line:'A timed practice built from these drills'},{path:'/tools/soccer-beep-test',name:'Soccer beep test for kids',line:'A 20 m shuttle run with gentler kids’ levels'},{path:'/tools/soccer-tournament-schedule-maker',name:'Soccer tournament schedule maker',line:'Round robin fixtures for a festival of short games'},
   {path:'/learn/soccer-age-groups',name:'Soccer age groups explained',line:'What U6, U8, U10 and U12 mean'},{path:'/learn/soccer-terms',name:'Soccer terms for kids',line:'The words coaches use, explained'}]}]}/>
  <GuideEnd cta={false} path="/learn/soccer-drills"/>
 </>;
}
