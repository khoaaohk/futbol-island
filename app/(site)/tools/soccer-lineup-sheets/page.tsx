import RailNav from '@/components/site/shell/RailNav';
import {pageRail,sec} from '@/lib/site/railNavMore';
import JsonLd from '@/components/seo/JsonLd';
import {Licence,SheetThumb,ToolIntro} from '@/components/site/tools/ToolParts';
import {GuideEnd,LinkList,Section} from '@/lib/site/GuideParts';
import {breadcrumbLd,collectionLd,pageMeta} from '@/lib/site/seo';
import {fileUrl} from '@/lib/site/tools/printables';
import {LINEUP_SHEET_PAGES,LINEUP_SHEETS_HUB as H} from '@/lib/site/tools/lineupSheets';
import {LINEUP_PATH,PLANNER_PATH,PRINTABLES_HUB,TOOLS_UPDATED,toolCrumbs} from '@/lib/site/tools/registry';
import site from '../../site.module.css';
import t from '@/components/site/tools/tools.module.css';

/** The lineup sheets hub (SEO set 2, Dec 1 2026; lib/site/tools/lineupSheets.ts): one card per game. Static, no client code. */
export const dynamic='force-static';
export const metadata=pageMeta(H.title,H.description,H.path,{whole:true,type:'website',image:{url:fileUrl(LINEUP_SHEET_PAGES[1].files[0].name,'png'),alt:'A printable 9v9 soccer lineup sheet'}});
export default function LineupSheetsHub(){
 const crumbs=toolCrumbs({name:H.crumb,path:H.path});
 return <>
  <JsonLd data={breadcrumbLd(crumbs)}/>
  <JsonLd data={collectionLd({name:H.h1,path:H.path,description:H.description,published:TOOLS_UPDATED,modified:TOOLS_UPDATED,items:LINEUP_SHEET_PAGES.map(p=>({name:p.h1,path:p.path}))})}/>
  <RailNav rail={pageRail('On this page',{href:'/tools',name:'All coach tools'},[sec('sheets','Pick your game'),sec('which','Which sheet'),sec('related','Fill it in online')])} current="#top"/>
  <ToolIntro crumbs={crumbs} h1={H.h1} lead={H.lead}/>
  <Section id="sheets" title="Pick your game">
   <ul className={t.thumbs}>{LINEUP_SHEET_PAGES.map(p=><li key={p.slug}><a href={p.path} aria-label={p.h1}><SheetThumb file={p.files[0]}/></a><b><a href={p.path}>{p.crumb}</a></b><span className={site.caption}>{p.blurb}</span></li>)}</ul>
  </Section>
  <Section id="which" title="Which sheet do I need?">
   <p>Pick the game your team plays, not the age: leagues move up at different times. In the U.S. Soccer small-sided standards, U9 and U10 play 7v7, U11 and U12 play 9v9 and from U13 teams play 11v11. Futsal is the five-a-side indoor game. Each sheet comes in every formation of its game, with a playing-time grid sized for that squad.</p>
   <Licence/>
  </Section>
  <Section id="related" title="Fill it in online, then print">
   <LinkList links={[{path:LINEUP_PATH,name:'Soccer lineup builder',line:'Type the names, swap players, print or share'},{path:PLANNER_PATH,name:'Soccer playing time calculator',line:'A fair substitution plan with equal minutes'},
    {path:PRINTABLES_HUB.path,name:'Blank soccer field diagrams',line:PRINTABLES_HUB.blurb}]}/>
  </Section>
  <GuideEnd sticky={false} path={H.path}/>
 </>;
}
