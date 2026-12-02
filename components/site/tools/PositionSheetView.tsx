import KeepReading from '@/components/site/KeepReading';
import RailNav from '@/components/site/shell/RailNav';
import {pageRail,sec} from '@/lib/site/railNavMore';
import JsonLd from '@/components/seo/JsonLd';
import {Downloads,Licence,PrintStyle,Screen,SheetPreview,SheetThumb,ToolIntro} from './ToolParts';
import {DataTable,GuideEnd,Section} from '@/lib/site/GuideParts';
import {formationBySlug,formatGuidePath} from '@/lib/site/formations';
import {positionPath} from '@/lib/site/positions';
import {breadcrumbLd} from '@/lib/site/seo';
import {cheatSheetPath,PRINTABLES_HUB_PATH,type Printable} from '@/lib/site/tools/printables';
import type {PositionSheetPage} from '@/lib/site/tools/positionSheets';
import {lineupSheetPathFor} from '@/lib/site/tools/lineupSheets';
import {DEFAULT_FORMATION} from '@/lib/site/tools/lineup';
import {lineupLinkFor,PRINTABLES_HUB,printableLd,toolCrumbs} from '@/lib/site/tools/registry';
import site from '@/app/(site)/site.module.css';
import t from './tools.module.css';

/**
 * A field diagram with positions (SEO set 4, Dec 1 2026; lib/site/tools/positionSheets.ts), rendered by the printable route
 * app/(site)/tools/soccer-field-diagrams/[sheet]. Same print system as every sheet page: only the figure prints.
 */
export default function PositionSheetView({p}:{p:PositionSheetPage}){
 const fmt=p.format,f=formationBySlug(DEFAULT_FORMATION[fmt])!,main=p.files[0];
 const crumbs=toolCrumbs({name:PRINTABLES_HUB.crumb,path:PRINTABLES_HUB.path},{name:p.crumb,path:p.path});
 const blank=`${PRINTABLES_HUB_PATH}/blank-${fmt==='futsal'?'futsal-court':`${fmt}-soccer-field`}`,sheet=lineupSheetPathFor(fmt);
 const links=[{path:blank,name:`Blank ${fmt==='futsal'?'futsal court':`${fmt} field`} template`,line:'The same field with no players: plain, thirds and zones'},
  ...(sheet?[{path:sheet,name:`${fmt==='futsal'?'Futsal':fmt} lineup sheet`,line:'Name lines under every position and a playing-time grid'}]:[]),
  {path:cheatSheetPath(fmt),name:`${fmt==='futsal'?'Futsal':fmt} formations cheat sheet`,line:'Every shape of this game on one page'},
  {path:lineupLinkFor(f.slug).split('#')[0],name:`${fmt==='futsal'?'Futsal':fmt} lineup builder`,line:'Put your players’ names on these positions'},
  {path:formatGuidePath(fmt),name:fmt==='futsal'?'Futsal for kids':`${fmt} soccer formations`,line:'Each shape explained, with a diagram'},
  {path:'/tools/soccer-field-diagrams/soccer-positions-and-numbers',name:'11v11 positions and numbers chart',line:'The full game’s positions, 1 to 11'},
  {path:PRINTABLES_HUB.path,name:'All printable field diagrams',line:PRINTABLES_HUB.blurb}];
 return <>
  <JsonLd data={breadcrumbLd(crumbs)}/>
  <JsonLd data={printableLd(p as unknown as Printable)}/>
  <RailNav rail={pageRail('On this page',{href:PRINTABLES_HUB.path,name:'All field diagrams'},[sec('download','Print or download'),sec('positions','The positions'),sec('versions','Every version'),sec('use','How coaches use it'),sec('keep-reading','Go further')])} current="#top"/>
  <PrintStyle/>
  <Screen><ToolIntro crumbs={crumbs} h1={p.h1} lead={p.lead}/></Screen>
  <figure className={site.figure}>
   <SheetPreview id="main" file={main}/>
   <figcaption className={`${site.caption} ${t.noPrint}`}>{main.sheet().desc}</figcaption>
  </figure>
  <Screen>
   <Section id="download" title="Print or download">
    <p>To print, use your browser’s print command on this page: only the diagram prints, in black on white, on one page. Or download it as a picture (PNG) or as a drawing that stays sharp at any size (SVG). Want your players’ names on the dots? <a href={lineupLinkFor(f.slug)}>Open the {f.shape} in the lineup builder</a>.</p>
    <Downloads file={main}/>
    <Licence/>
   </Section>
   <Section id="positions" title={`The positions in the ${f.name}`}>
    <DataTable label={`Positions in the ${f.name}, ${fmt}`} head={['Position','Job']} rows={f.roles.map(r=>[r.pos?<a key={r.title} href={positionPath(r.pos)}>{r.title}</a>:r.title,r.job])}/>
    <p><a href={f.path}>The {f.shape} guide</a> explains how the shape attacks, defends and where its weak spots are.</p>
   </Section>
   <Section id="versions" title="Every version of this diagram">
    <ul className={t.thumbs}>{p.files.map(x=><li key={x.name}><SheetThumb file={x}/><b>{x.label}</b><span className={site.caption}>{x.note}</span><Downloads file={x}/></li>)}</ul>
   </Section>
   <Section id="use" title="How coaches use it">{p.use.map(x=><p key={x}>{x}</p>)}</Section>
   <KeepReading title="Go further" groups={[{id:'related',links}]}/>
   <GuideEnd sticky={false} path={p.path}/>
  </Screen>
 </>;
}
