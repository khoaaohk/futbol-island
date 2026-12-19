import HtmlShell from '@/components/site/HtmlShell';
import {preloadIslandBrush} from '@/lib/islandBrushPreload';
import FromCoachBar from '@/components/motion/FromCoachBar';
import SiteNav from '@/components/site/SiteNav';
import LangSwitch from '@/components/site/LangSwitch';
import FooterHubs from '@/components/site/FooterHubs';
import {SAFE_GUIDE} from '@/lib/site/hubs';
import styles from './site.module.css';
/**
 * The static reading pages (Oct 16 2026: "make the site easier to find through ChatGPT, Claude and search"): `/` (home), /about,
 * /learn/lessons, /fish, /cards and /exhibits. Plain prerendered HTML with one small stylesheet: no three.js, no game code, no client
 * components of their own (AGENTS.md, phone heat). One exception (Nov 2 2026, owner): the home page `/` (the feature tour, at /learn until Nov 3), adds small client islands
 * from components/learn for motion, clips and filters; its words are still all prerendered. The game itself is at /play (Nov 3 2026; it was `/`): each page has one gold "Play" button (near the
 * top of index pages, at the end of detail pages). Shared type and spacing scale: site.module.css and docs/seo/DESIGN.md.
 */
/* the footer's links live in lib/site/footerHubs.ts (Nov 20 2026): the Library at /library shows the same items as cards */
export default function SiteLayout({children}:{children:React.ReactNode}){
 preloadIslandBrush();
 return <HtmlShell lang="en"><div className={styles.page} data-reading-page="">
  {/* Layout batch 3, Nov 20 2026 (owner: the header chip should "animate and move over" between Island, Games and Library):
      cross-document view transitions for the site's pages only (this layout; /play, /coach and /admin have their own and never opt
      in), with motion allowed. The pink chip glides to its new link (view-transition-name in site.module.css / learn.module.css),
      the bar, wordmark and Play hold still, and the page itself cross-fades in 120 ms. Browsers without them just load the page. */}
  <style>{'html,body{background:#fbf7ee;color-scheme:light}@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}::view-transition-old(root),::view-transition-new(root){animation-duration:.12s}::view-transition-group(fi-nav-chip){animation-duration:.3s;animation-timing-function:cubic-bezier(.34,1.56,.64,1)}}'}</style>
  {/* release check, Nov 20 2026: the game routes never opt in (above), so Chrome aborted this page's transition into them and
      logged "Transition was aborted because of invalid state" on /play and /arcade; the page skips it itself before it leaves */}
  <script dangerouslySetInnerHTML={{__html:"addEventListener('pageswap',function(e){var v=e.viewTransition,a=e.activation,u=a&&a.entry&&a.entry.url;if(v&&u){var p=new URL(u).pathname;if(/^\\/(play|arcade|coach|admin)(\\/|$)/.test(p)){var n=function(){};v.ready&&v.ready.catch(n);v.finished&&v.finished.catch(n);v.updateCallbackDone&&v.updateCallbackDone.catch(n);v.skipTransition()}}})"}}/>
  {/* Nov 10 2026 (owner: "fix all these pages to match more with the main site"): the home page's bar, static (SiteNav). This
      replaces the Oct 16 "brand only, no section navigation" header. It stays a direct <header> child: the home page and
      /marketing bring their own bar and hide this one (learn.module.css / marketing.module.css, `>header`). */}
  <header className={styles.header}><div className={styles.headerInner}><SiteNav/></div></header>
  <main className={styles.main}>{children}</main>
  {/* a site page opened from the coach app's Home (?from=coach) shows a way back to it (Nov 22 2026) */}
  <FromCoachBar/>
  <footer className={styles.footer}>
  {/* Nov 14 2026 (seo-boost, owner-approved: "the home page links to the main hubs"): the guide hubs on every reading page and the
      home page, so each hub is one click from anywhere. Nov 20 2026: four labelled columns in the Library's groups (FooterHubs). */}
  <FooterHubs/>
  <div className={styles.footerInner}>
   <span>Futbol Island · a free football learning game for kids.</span>
   <a href="/">What’s inside</a>
   <a href="/privacy">Privacy</a>
   <a href="/about">About</a>{/* Nov 20 2026: About and Safety left the header (SiteNav.tsx); they live here now */}
   <a href={SAFE_GUIDE.path}>Safety</a>
   {/* Dec 18 2026 (owner): WSV Labs, the soccer marketplace, links to Futbol Island; the same in return, in the site footer */}
   <a href="https://wsvlabs.com/" rel="noopener">WSV Labs</a>
   <LangSwitch/>{/* EN | ES where the page has a Spanish version (Nov 15 2026) */}
  </div>
  </footer>
 </div></HtmlShell>;
}
