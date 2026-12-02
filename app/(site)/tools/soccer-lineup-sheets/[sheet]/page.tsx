import KeepReading from '@/components/site/KeepReading';
import {notFound} from 'next/navigation';
import RailNav from '@/components/site/shell/RailNav';
import {pageRail,sec} from '@/lib/site/railNavMore';
import JsonLd from '@/components/seo/JsonLd';
import {Downloads,Licence,PrintStyle,Screen,SheetPreview,SheetThumb,ToolIntro} from '@/components/site/tools/ToolParts';
import {DataTable,GuideEnd,LinkList,Section} from '@/lib/site/GuideParts';
import {formationBySlug,formatGuidePath} from '@/lib/site/formations';
import {breadcrumbLd,pageMeta} from '@/lib/site/seo';
import {chartBySlug} from '@/lib/site/sizes';
import {cheatSheetPath,fileUrl,type Printable} from '@/lib/site/tools/printables';
import {LINEUP_SHEET_PAGES,LINEUP_SHEETS_HUB,lineupSheetPage,type SheetFormat} from '@/lib/site/tools/lineupSheets';
import {positionSheetPathFor} from '@/lib/site/tools/positionSheets';
import {lineupLinkFor,PLANNER_PATH,printableLd,toolCrumbs} from '@/lib/site/tools/registry';
import {DEFAULT_FORMATION} from '@/lib/site/tools/lineup';
import site from '../../../site.module.css';
import t from '@/components/site/tools/tools.module.css';

/**
 * One printable lineup sheet (SEO set 2, Dec 1 2026; lib/site/tools/lineupSheets.ts): 7v7, 9v9, 11v11 or futsal. The sheet is on
 * the page as inline SVG and printing the page prints that sheet alone (the field diagrams' print system: .screen parts drop out,
 * PrintStyle removes the footer, black on white, one US Letter / A4 page). "Fill it in online first" opens the lineup builder on
 * the same formation. Server-rendered, no client JavaScript.
 */
export const dynamic='force-static';
export const dynamicParams=false;
export const generateStaticParams=()=>LINEUP_SHEET_PAGES.map(p=>({sheet:p.slug}));
export function generateMetadata({params}:{params:{sheet:string}}){
 const p=lineupSheetPage(params.sheet);if(!p)return {};
 const s=p.files[0].sheet(),url=fileUrl(p.files[0].name,'png'),m=pageMeta(p.title,p.description,p.path,{whole:true,image:{url,alt:s.title}});
 return {...m,openGraph:{...m.openGraph,images:[{url,width:s.w*1.5,height:s.h*1.5,alt:s.title}]}};
}
/** The format's game facts, from the field size chart (lib/site/sizes.ts, sourced per row) or the FIFA Futsal Laws. */
function glance(fmt:SheetFormat):{head:string[];rows:string[][];note:string}{
 if(fmt==='futsal')return {head:['Rule','Futsal'],rows:[['Players','5 a side: a goalkeeper and 4 court players'],['Substitutions','Unlimited and rolling, through the substitution zone'],
  ['Court','25 to 42 m long, 16 to 25 m wide (38 to 42 m by 20 to 25 m for international games)'],['Goal','3 m wide, 2 m high'],['Game length','Two periods of 20 minutes for adults; youth leagues set their own'],['Ball','Size 4 futsal ball, with a low bounce']],
  note:'Source: FIFA Futsal Laws of the Game 2025-26, Laws 1, 2, 3 and 7. Youth futsal leagues often play shorter periods on smaller courts.'};
 const c=chartBySlug('soccer-field-size-by-age')!.tables[0],i=(h:string)=>c.head.indexOf(h);
 return {head:['Age group','Players','Field','Biggest goal','Game length','Ball','Source'],
  rows:c.rows.filter(r=>r[i('Game')]===fmt).map(r=>[r[i('Age group')],r[i('Players')],`${r[i('Field length')]} by ${r[i('Field width')]}`,r[i('Biggest goal')],r[i('Game length')],`Size ${r[i('Ball')]}`,r[i('Source')]]),
  note:fmt==='11v11'?'Sources for the 11v11 rows: IFAB Laws of the Game, Law 1 (the full-size field and goal) and the US Youth Soccer playing rules (game length and ball from U13). Halves grow by five minutes every two years.'
   :`Source for the ${fmt} row: U.S. Soccer small-sided standards (field, goal, players and game length). The field is a range because parks differ; U.S. Soccer recommends a ${fmt==='7v7'?'6.5 x 12 ft':'6.5 x 18.5 ft'} goal, smaller than the biggest allowed. Your league picks inside the range.`};
}
export default function LineupSheetPage({params}:{params:{sheet:string}}){
 const p=lineupSheetPage(params.sheet);if(!p)notFound();
 const fmt=p.format,word=fmt==='futsal'?'futsal':fmt,def=DEFAULT_FORMATION[fmt],f=formationBySlug(def)!,g=glance(fmt);
 const crumbs=toolCrumbs({name:LINEUP_SHEETS_HUB.crumb,path:LINEUP_SHEETS_HUB.path},{name:p.crumb,path:p.path}),main=p.files[0];
 const builder=lineupLinkFor(def),posPage=positionSheetPathFor(fmt);
 const rotation=fmt==='7v7'||fmt==='9v9'?{path:`/tools/${fmt}-substitution-rotation`,name:`${fmt} substitution rotation`,line:'A rotation table that gives every player equal minutes'}:null;
 const related=[{path:builder.split('#')[0],name:`${fmt==='futsal'?'Futsal':fmt} lineup builder`,line:'Type the names online, then print the filled-in sheet'},
  ...(posPage?[{path:posPage,name:`${fmt==='futsal'?'Futsal court':`${fmt} field`} diagram with positions`,line:'Every position named on the field, to print'}]:[{path:'/tools/soccer-field-diagrams/soccer-positions-and-numbers',name:'Soccer positions and numbers chart',line:'The numbers 1 to 11 on a field'}]),
  {path:cheatSheetPath(fmt),name:`${fmt==='futsal'?'Futsal':fmt} formations cheat sheet`,line:'Every shape of this game on one page'},
  {path:formatGuidePath(fmt),name:fmt==='futsal'?'Futsal for kids':`${fmt} soccer formations`,line:fmt==='futsal'?'Every futsal lesson, grouped by topic':'Each shape explained, with a diagram'},
  ...LINEUP_SHEET_PAGES.filter(x=>x!==p).map(x=>({path:x.path,name:x.h1,line:x.blurb})),{path:LINEUP_SHEETS_HUB.path,name:'All lineup sheets',line:LINEUP_SHEETS_HUB.blurb}];
 return <>
  <JsonLd data={breadcrumbLd(crumbs)}/>
  <JsonLd data={printableLd(p as unknown as Printable)}/>
  <RailNav rail={pageRail('On this page',{href:LINEUP_SHEETS_HUB.path,name:'All lineup sheets'},[sec('download','Print or fill in'),sec('versions','Every formation'),sec('formations','Which formation'),sec('glance',`${word} at a glance`),sec('subs','Fair minutes'),sec('use','How coaches use it'),sec('keep-reading','Go further')])} current="#top"/>
  <PrintStyle/>
  <Screen><ToolIntro crumbs={crumbs} h1={p.h1} lead={p.lead}/></Screen>
  <figure className={site.figure}>
   <SheetPreview id="main" file={main}/>
   <figcaption className={`${site.caption} ${t.noPrint}`}>{main.sheet().desc}</figcaption>
  </figure>
  <Screen>
   <Section id="download" title="Print it, or fill it in online first">
    <p>To print, use your browser’s print command on this page: only the sheet prints, in black on white, on one page (US Letter, and A4 with “fit to page”). Or download it as a picture (PNG) or a drawing that stays sharp at any size (SVG).</p>
    <Downloads file={main}/>
    <p><a href={builder}><b>Fill it in online first</b></a>: the {fmt==='futsal'?'futsal':fmt} lineup builder opens on the {f.shape}. Type the names, swap players with a tap, then print a filled-in sheet or share it as a link. Names stay on your device.</p>
    <Licence/>
   </Section>
   <Section id="versions" title={`The same sheet in every ${word} formation`}>
    <ul className={t.thumbs}>{p.files.map(x=><li key={x.name}><SheetThumb file={x}/><b>{x.label}</b><span className={site.caption}>{x.note}</span><Downloads file={x}/></li>)}</ul>
   </Section>
   <Section id="formations" title={`Which ${word} formation to print`}>
    <DataTable label={`${word} formations and when each one suits`} head={['Formation','When it suits','Watch out for','Ages']}
     rows={p.files.map(x=>{const fx=formationBySlug(x.name.replace(/^lineup-sheet-/,''))!;return [<a key={fx.slug} href={fx.path}>{fx.name}</a>,fx.best,fx.watch,fx.ages];})}/>
   </Section>
   <Section id="glance" title={`${fmt==='futsal'?'Futsal':fmt} at a glance`}>
    <p>{fmt==='futsal'?'Futsal is played by every age group.':`In the US, ${p.ages} teams play ${fmt}.`} These are the numbers to check before game day.</p>
    <DataTable label={`${word} game facts`} head={g.head} rows={g.rows}/>
    <p className={site.caption}>{g.note}</p>
   </Section>
   <Section id="subs" title="Substitutions and equal playing time">
    <p>{p.subs}</p>
    <LinkList links={[{path:PLANNER_PATH,name:'Soccer playing time calculator',line:'Type the squad and the game length: get a sub plan with equal minutes'},...(rotation?[rotation]:[])]}/>
   </Section>
   <Section id="use" title="How coaches use this sheet">{p.about.map(x=><p key={x}>{x}</p>)}</Section>
   <KeepReading title="Go further" groups={[{id:'related',links:related}]}/>
   <GuideEnd sticky={false} path={p.path}/>
  </Screen>
 </>;
}
