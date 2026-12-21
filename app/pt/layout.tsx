import HtmlShell from '@/components/site/HtmlShell';
import SiteNavPt from '@/components/pt/SiteNavPt';
import FromCoachBar from '@/components/motion/FromCoachBar';
import LangSwitch from '@/components/site/LangSwitch';
import {preloadIslandBrush} from '@/lib/islandBrushPreload';
import {PT_PAGES,toPt} from '@/lib/i18n/ptPaths';
import styles from '../(site)/site.module.css';
/**
 * The pt-BR reading pages (/pt/…, pt-BR pilot, Dec 21 2026; docs/i18n/PT-PILOT.md): <html lang="pt-BR"> and the (site) layout's
 * header and footer in Brazilian Portuguese, as app/es/layout.tsx. Same stylesheet, same static markup. Pages: app/pt/[[...path]]/page.tsx.
 */
const FOOT:readonly [string,string][]=[['/learn/soccer-positions','Posições do futebol'],['/learn/soccer-rules/offside','Impedimento'],['/learn/soccer-rules/yellow-and-red-cards','Cartão amarelo e vermelho'],['/learn/soccer-terms/penalty-area','Grande área']];
export default function PtLayout({children}:{children:React.ReactNode}){
 preloadIslandBrush();
 return <HtmlShell lang="pt-BR"><div className={styles.page} data-reading-page="">
  <style>{'html,body{background:#fbf7ee;color-scheme:light}@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation-duration:.12s}::view-transition-group(fi-nav-chip){animation-duration:.3s;animation-timing-function:cubic-bezier(.34,1.56,.64,1)}}'}</style>
  <script dangerouslySetInnerHTML={{__html:"addEventListener('pageswap',function(e){var v=e.viewTransition,a=e.activation,u=a&&a.entry&&a.entry.url;if(v&&u){var p=new URL(u).pathname;if(/^\\/(play|arcade|coach|admin)(\\/|$)/.test(p))v.skipTransition()}})"}}/>
  <header className={styles.header}><div className={styles.headerInner}><SiteNavPt/></div></header>
  <main className={styles.main}>{children}</main>
  <FromCoachBar/>
  <footer className={styles.footer}>
  <div className={styles.footerInner}>
   <span>Futbol Island · um jogo grátis para aprender futebol, para crianças.</span>
   {FOOT.filter(([p])=>PT_PAGES.includes(p)).map(([p,n])=><a key={p} href={toPt(p)}>{n}</a>)}
   <a href="/about" hrefLang="en">Sobre (em inglês)</a>
   <a href="/privacy" hrefLang="en">Privacidade (em inglês)</a>
   <LangSwitch/>
  </div>
  </footer>
 </div></HtmlShell>;
}
