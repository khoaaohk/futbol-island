import KeepReading,{lessonLinks} from '@/components/site/KeepReading';
import RailNav from '@/components/site/shell/RailNav';
import {anchor,hubRail} from '@/lib/site/railNavMore';
import JsonLd from '@/components/seo/JsonLd';
import {QA} from '@/components/site/LessonHub';
import {FORMATIONS,FORMATIONS_HUB as HUB,formationsIn,formatGuide} from '@/lib/site/formations';
import {POSITIONS_HUB} from '@/lib/site/positions';
import {formationImage,guideCrumbs} from '@/lib/site/guides';
import {gameLink} from '@/lib/site/games';
import {Bullets,DataTable,Diagram,GuideEnd,GuideIntro,LinkList,Section} from '@/lib/site/GuideParts';
import {FORMATION_FORMATS} from '@/lib/site/pitch';
import {breadcrumbLd,collectionLd,faqLd,pageMeta} from '@/lib/site/seo';
import {SITE_UPDATED} from '@/lib/site/updated';
import {COMPARISONS} from '@/lib/site/comparisons';
import styles from '../../site.module.css';

/** /learn/soccer-formations: the formations hub (lib/site/formations.ts): what a formation is, then every shape by format. */
export const dynamic='force-static';
export const metadata=pageMeta(HUB.title,HUB.description,HUB.path,{whole:true,image:{url:formationImage('11v11-4-3-3'),alt:'Diagram of the 4-3-3 soccer formation'}});
const LABEL={'7v7':'7v7 soccer formations','8v8':'8v8 soccer formations (fútbol 8)','9v9':'9v9 soccer formations','11v11':'11v11 soccer formations',futsal:'Futsal formations'} as const;
export default function FormationsHub(){
 const crumbs=guideCrumbs({name:HUB.crumb,path:HUB.path});
 return <>
  <JsonLd data={breadcrumbLd(crumbs)}/>
  <JsonLd data={collectionLd({name:HUB.h1,path:HUB.path,description:HUB.description,published:SITE_UPDATED.guides,modified:SITE_UPDATED.guides,items:FORMATIONS.map(f=>({name:`${f.name} formation`,path:f.path}))})}/>
  <JsonLd data={faqLd(HUB.faq)}/>
  <GuideIntro top rail={<RailNav rail={hubRail('Soccer formations on this page',FORMATION_FORMATS.map(fmt=>({title:LABEL[fmt],items:formationsIn(fmt).map(f=>anchor('formation',f.path,f.name))})))} current="#top"/>} crumbs={crumbs} h1={HUB.h1} lead={HUB.lead} cta/>
  <Section id="what" title="What is a formation?"><Bullets items={HUB.what}/></Section>
  {/* SEO batch C, Nov 25 2026: the best formation by age, from each format's first formation and its own "best ages" line */}
  <Section id="by-age" title="The best soccer formation by age">
   <DataTable label="The best soccer formation by age" head={['Game','Ages','Start with','Then try']} rows={FORMATION_FORMATS.map(fmt=>{const [first,...rest]=formationsIn(fmt),g=formatGuide(fmt);
    return [g?<a key={fmt} href={g.path}>{fmt}</a>:<a key={fmt} href="/learn/futsal-for-kids">futsal</a>,first.ages,<a key="f" href={first.path}>{first.shape}</a>,<>{rest.map((x,i)=><span key={x.slug}>{i>0&&', '}<a href={x.path}>{x.shape}</a></span>)}</>];})}/>
  </Section>
  {FORMATION_FORMATS.map(fmt=>{const list=formationsIn(fmt),first=list[0],guide=formatGuide(fmt);
   return <Section key={fmt} id={`f-${fmt}`} title={LABEL[fmt]}>
    <p>{HUB.groups[fmt]} {guide&&<a href={guide.path}>Compare all {list.length} in the {fmt} guide</a>}{guide&&'.'}</p>
    <div className={styles.pair}>
     <Diagram id={`d-${fmt}`} format={fmt} lines={first.lines} what={`the ${first.name} formation`} small/>
     <LinkList ids="formation" links={list.map(f=>({path:f.path,name:`${f.name} formation`,line:f.best}))}/>
    </div>
   </Section>;})}
  <QA id="faq" title="Questions about formations" faq={HUB.faq}/>
  <KeepReading groups={[{id:'lessons',label:'Lesson',icon:'steps',links:lessonLinks(HUB.lessons)},{id:'compare',links:COMPARISONS.filter(c=>c.kind==='formation').map(c=>({path:c.path,name:c.h1,line:c.answer.split('. ')[0]+'.'}))},{id:'related',links:[gameLink('snake'),/* the arcade game that builds formations (lib/site/games.ts) */{path:'/tools/soccer-field-diagrams',name:'Formation cheat sheets and blank fields',line:'Every shape of a game on one printable page'},{path:'/tools/soccer-field-diagrams/futsal-formations-cheat-sheet',name:'Futsal formations cheat sheet',line:'3-1, 2-2 and 1-2-1 on one printable page'},{path:'/tools/soccer-field-diagrams/blank-futsal-court',name:'Blank futsal court',line:'A printable court to draw plays'},/* Nov 23 2026 (seo-unindexed): 3-5 inlinks each */{path:'/tools/soccer-lineup-builder',name:'Soccer lineup builder',line:'Put your players’ names on a formation and print it'},{path:POSITIONS_HUB.path,name:POSITIONS_HUB.h1,line:POSITIONS_HUB.blurb},{path:'/learn/7v7-9v9-11v11',name:'7v7, 9v9 and 11v11 lessons',line:'Every lesson by team size'},{path:'/learn/futsal-for-kids',name:'Futsal lessons for kids',line:'Every futsal lesson, grouped by topic'}]}]}/>
  <GuideEnd cta={false} path="/learn/soccer-formations"/>
 </>;
}
