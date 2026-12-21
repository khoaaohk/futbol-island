import {LOGO_COLOURS} from '@/lib/site/marketing';
import {PLAY_PATH} from '@/lib/site/seo';
import LangSwitch from '@/components/site/LangSwitch';
import done from '@/components/DoneButton.module.css';
import styles from '@/app/(site)/site.module.css';
import {NAV_SLIDE,navChip,navLinks} from '@/components/site/SiteNav';
/** The pt-BR pages' top bar (pt-BR pilot, Dec 21 2026): components/es/SiteNavEs.tsx with pt-BR labels. Ilha, Jogos and Educação
 *  are the English pages for now (the pilot has guide pages only), and the bar says so with lang="en" on the links' targets. */
const NAV:readonly (readonly [string,string,('games'|'library'|'island')?])[]=[['/','Ilha','island'],['/games','Jogos','games'],['/library','Educação','library']];
const NAME='Futbol Island';
const links=()=>navLinks(NAV);
export default function SiteNavPt(){
 return <nav className={`${styles.nav} ${styles.navEs}`} aria-label="Site">
  <a className={styles.brand} href="/" aria-label={`${NAME}: início`}><span aria-hidden="true">{[...NAME].map((ch,i)=>ch===' '?' ':<span key={i} style={{color:LOGO_COLOURS[i%LOGO_COLOURS.length]}}>{ch}</span>)}</span></a>
  <ul className={styles.navLinks} data-nav-links="">{links()}<li><LangSwitch compact/></li>{navChip}</ul>
  <script dangerouslySetInnerHTML={{__html:NAV_SLIDE}}/>
  <details className={styles.menu}>
   <summary className={styles.menuBtn} aria-label="Menu"><span className={styles.menuIco} aria-hidden="true"><i/><i/></span></summary>
   <div className={styles.menuPanel}><ul className={styles.menuList}>{links()}<li><LangSwitch compact/></li></ul></div>
  </details>
  <a className={`${styles.play} ${done.button}`} href={PLAY_PATH} aria-label="Jogar"><span className={done.label} aria-hidden="true">Jogar</span></a>
 </nav>;
}
