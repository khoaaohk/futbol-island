import RailNav from '@/components/site/shell/RailNav';
import tgt from '@/components/site/railTarget.module.css';
import {exhibitRail} from '@/lib/site/railNavCollections';
import {notFound} from 'next/navigation';
import JsonLd from '@/components/seo/JsonLd';
import Breadcrumbs from '@/components/site/Breadcrumbs';
import RelatedLinks from '@/components/site/RelatedLinks';
import {exhibitById,exhibitPath,SITE_EXHIBITS} from '@/lib/site/exhibits';
import {exhibitRelated} from '@/lib/site/related';
import {booksForExhibit,exhibitCrossLinks} from '@/lib/site/crossLinks';
import {breadcrumbLd,creativeWorkLd,firstSentence,ogPath,pageMeta,fullDescription} from '@/lib/site/seo';
import {ExhibitStamp,ExhibitTileGroup,Hero,isDated,StoryTimeline} from '@/components/site/cards/CardParts';
import styles from '../../site.module.css';
import {libraryCrumbs} from '@/lib/site/libraryPath';
import {RuleExtraSection} from '@/lib/site/GuideParts';
import {EXHIBIT_EXAMPLES} from '@/lib/site/exhibitExamples';

/** One museum case as plain text: era, facts, the experience's story text and the sources (titles only, no outside links).
 *  Nov 17 2026 (visual pass, AUDIT.md #8): the share picture as the hero <img>, a year / gallery stamp, the story as a vertical
 *  timeline when at least two, and half, of its steps are dated (its own words only), and related cases as year tiles. */
export const dynamic='force-static';
export const dynamicParams=false;
export const generateStaticParams=()=>SITE_EXHIBITS.map(e=>({id:e.id}));
export function generateMetadata({params}:{params:{id:string}}){
 const e=exhibitById(params.id);if(!e)return {};
 /* Nov 20 2026 (SEO phase 2): the title is the case's search title (lib/site/exhibits.ts SEARCH), used whole */
 return pageMeta(e.seoTitle,e.seoDescription??fullDescription(firstSentence(e.facts[0]??e.galleryBlurb),['Read the story of this case in the Futbol Island football history museum for kids.','A case in the Futbol Island football history museum for kids.','A case in the Futbol Island history museum.','From the Futbol Island museum.']),exhibitPath(e.id),
  {whole:true,image:{url:ogPath(exhibitPath(e.id)),alt:`${e.title} (${e.year}), a case in the Futbol Island history museum`}});
}
export default function ExhibitPage({params}:{params:{id:string}}){
 const e=exhibitById(params.id);if(!e)notFound();
 const crumbs=libraryCrumbs({name:'Museum',path:'/exhibits'},{name:e.title,path:exhibitPath(e.id)});/* Nov 20 2026: through the Library */
 const dated=e.story.filter(l=>isDated(l.head)).length,timeline=dated>=2&&dated*2>=e.story.length;
 const rel=exhibitRelated(e);
 return <>
  <JsonLd data={creativeWorkLd({name:e.h1,path:exhibitPath(e.id),description:e.facts.join(' '),image:ogPath(exhibitPath(e.id)),
   about:{'@type':'Thing',name:`${e.title} (${e.year})`,description:e.galleryTitle}})}/>
  <JsonLd data={breadcrumbLd(crumbs)}/>
  {/* layout batch 3 (Nov 20 2026; owner: "it should list what's on that page to smooth scroll down"): Back, Overview and this page's sections */}
  <RailNav rail={exhibitRail({story:e.story.length>0,sources:e.sources.length>0})} current="#top"/>
  <header className={styles.intro} id="top">
   <Breadcrumbs crumbs={crumbs}/>
   <p className={styles.eyebrow}>{e.galleryTitle} · {e.year}</p>
   <h1 className={styles.title}>{e.h1}</h1>
  </header>
  <Hero src={ogPath(exhibitPath(e.id))} alt={`${e.title} (${e.year}), a case in the Futbol Island history museum: ${e.galleryTitle}`}/>
  <ExhibitStamp year={e.year} gallery={e.galleryTitle}/>
  <section className={styles.card} aria-labelledby="facts"><span className={styles.label}>Real football fact</span><h2 className={`${styles.h2} ${tgt.target}`} id="facts">The facts</h2>
   <ul>{e.facts.map(f=><li key={f}>{f}</li>)}</ul>
  </section>
  {e.story.length>0&&<section className={styles.section} aria-labelledby="story"><h2 className={`${styles.h2} ${tgt.target}`} id="story">The story</h2>
   {timeline?<StoryTimeline lines={e.story}/>:<ul>{e.story.map((s,i)=><li key={i}>{s.head&&<b>{s.head}: </b>}{s.text}</li>)}</ul>}
  </section>}
  {EXHIBIT_EXAMPLES[e.id]&&<RuleExtraSection x={EXHIBIT_EXAMPLES[e.id]}/>/* Dec 4 2026 (owner-delegated decision A): this case's own section (lib/site/exhibitExamples.ts) */}
  <section className={styles.card} aria-labelledby="game"><h2 className={`${styles.h2} ${tgt.target}`} id="game">Take it to your game</h2><p>{e.forYourGame}</p></section>
  {e.sources.length>0&&<section className={styles.section} aria-labelledby="sources"><h2 className={`${styles.h3} ${tgt.target}`} id="sources">Sources</h2>
   <ul className={styles.caption}>{e.sources.map(s=><li key={s.url}>{s.title}</li>)}</ul>
  </section>}
 {/* Nov 20 2026 (SEO foundation): the pop-up books that name this case link back from it; (phase 2) first the rule, term,
     position and chart pages about the same thing (lib/site/crossLinks.ts exhibitCrossLinks) */}
  <RelatedLinks related={{...rel,read:[...[...exhibitCrossLinks(e.id),...booksForExhibit(e.id)].map(b=>({path:b.path,name:b.name,meta:b.line})),...rel.read].filter((x,i,a)=>a.findIndex(y=>y.path===x.path)===i)}} heading="More from the museum" readHeading="Learn it on the pitch" renderGroup={g=><ExhibitTileGroup g={g}/>}/>
  <p className={styles.end}><a className={styles.cta} href="/museum">See it in the museum on the island</a></p>
 </>;
}
