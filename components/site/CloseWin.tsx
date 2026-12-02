import {DataTable,Section} from '@/lib/site/GuideParts';
import {closeWin} from '@/lib/site/closeWins';
import styles from '@/app/(site)/site.module.css';
/** The "close to page one" section (Dec 1 2026, lib/site/closeWins.ts): a small side-by-side table, links to the pages it
 *  compares, and 2-3 short questions from the page's real searches. Renders nothing for a page without an entry. */
export default function CloseWin({path,lang='en'}:{path:string;lang?:'en'|'es'}){
 const c=closeWin(path,lang);if(!c)return null;
 return <Section id={c.id} title={c.title}>
  {c.intro&&<p>{c.intro}</p>}
  {c.head&&c.rows&&<DataTable label={c.title} head={c.head} rows={c.rows}/>}
  {c.note&&<p className={styles.caption}>{c.note}</p>}
  {c.links&&c.links.length>0&&<p>{lang==='es'?'Lee también: ':'Read next: '}{c.links.map((l,i)=><span key={l.path}>{i>0?' · ':''}<a href={l.path}>{l.name}</a></span>)}</p>}
  {c.qa.map(x=><div key={x.q} data-close-qa=""><h3 className={styles.h3}>{x.q}</h3><p>{x.a}</p></div>)}
 </Section>;
}
