import JsonLd from '@/components/seo/JsonLd';
import {LIBRARY_PATH} from '@/lib/site/libraryPath';
import LearnMedia from '@/components/learn/LearnMedia';
import {learnAsset} from '@/lib/site/learnMedia';
import LearnEnhance from '@/components/learn/LearnEnhance';
import LearnReel from '@/components/learn/LearnReel';
import LearnMontage from '@/components/learn/LearnMontage';
import LearnSlides from '@/components/learn/LearnSlides';
import FriendSteps from '@/components/learn/FriendSteps';
import LogoWord from '@/components/learn/LogoWord';
import HeroName from '@/components/learn/HeroName';
import NavPlay from '@/components/learn/NavPlay';
import FaqEnhance from '@/components/learn/FaqEnhance';
import MobileMenu from '@/components/learn/MobileMenu';
import PageStats from '@/components/learn/PageStats';
import {CONTACT_EMAIL,GROWN_UPS as G,WSV_LINKS} from '@/lib/site/aboutCopy';
import s from '@/components/learn/learn.module.css';
import {LEARN_FAQ,LEARN_FAQ_TOP,LEARN_FEATURES,LEARN_GROWNUP_LINE,LEARN_HERO,LEARN_HIGHLIGHTS,type LearnHighlight,type LearnHighlightId} from '@/lib/site/learnFeatures';
import {HOME_DESC,HOME_TITLE,organizationLd,pageMeta,PLAY_PATH,siteLd,SITE_NAME,websiteLd} from '@/lib/site/seo';

/**
 * The home page `/` (owner, Nov 3 2026: the feature tour moved here from /learn, which now 308-redirects here; the game moved
 * from `/` to /play). Nov 2 2026; Nov 3 restyle after apple.com/apple-vision-pro, owner). Full-viewport "chapters", one idea each, from
 * LEARN_HIGHLIGHTS in lib/site/learnFeatures.ts: hero, learn, explore, fuel up (Konbini food and fuel, Nov 3), play with friends (the one pinned feature chapter),
 * safe + 5 FAQs, then a closing Play chapter. Right after the hero: a full-bleed montage film (LearnMontage), then "See it in
 * action", a horizontal clip carousel (LearnReel); between Play with friends and Safe: "Even more to explore", a light
 * auto-advancing slideshow (LearnSlides). The sticky sub-nav turns dark over dark chapters ([data-nav-dark] markers, LearnEnhance). Each chapter: a huge tight headline, one line, one large media card, its 3 chips as a
 * quiet caption. Chapters alternate soft off-white and near-black (deep pitch green); gold is the only accent. Anything without a
 * real shot is text only (no drawn art). All words are prerendered; LearnEnhance only adds the one motion language (fade + scale
 * in, gentle hero zoom-out, a slight settle on the pinned media) and the lazy clips (visible + next only, max 2 playing).
 * Type: the system sans (no download); no IslandBrush on buttons, the Play buttons use the regular sans 800 (owner, Nov 4).
 * The full feature list (LEARN_FEATURES) stays as data; the lesson index lives at /learn/lessons.
 */
export const dynamic='force-static';
// Home SEO (owner, Nov 3 2026): title <= 60 and description <= 155 characters (tests/seo-pages.cjs), canonical `/`.
// Nov 8 2026 (SEO, organic discovery): "learn football (soccer) for kids, lessons and quizzes, fun and safe" (lib/site/seo.ts).
export const metadata=pageMeta(HOME_TITLE,HOME_DESC,'/',{whole:true,type:'website'});
// The section ids stay 'learn-*' (anchors, CSS and tests key on them).
const ROOT_ID='learn-root';
// Every Play goes to the game at /play. Same-origin path like /about: an absolute URL counts as leaving the site on www /
// preview hosts and hits the grown-up link gate.
const PLAY_URL=PLAY_PATH;

const hl=(id:LearnHighlightId)=>LEARN_HIGHLIGHTS.find(h=>h.id===id)!;
const FAQ=LEARN_FAQ_TOP.map(q=>LEARN_FAQ.find(x=>x.q===q)!);
/* Nov 20 2026 evening (owner: "yes change the home page bar too"): the site's three links, Learn, Games, Library. Learn still
   scrolls to the Learn chapter; Explore, Friends, Safety and About left the bar (their chapters stay on the page, and About and
   Safety are in the footer). Games and Library are page links, not chapters: they never get the current chip. */
const NAV:[string,string][]=[];
const NAV_PAGES:[string,string][]=[['/','Island'],['/games','Games'],[LIBRARY_PATH,'Education']];

/** Wide (about square or wider) shots get the wide card; upright phone screens the tall one. */
const isWide=(k:string)=>{const im=learnAsset(k).image;return !!im&&im.width>im.height*.8;};
/** Landscape 16:9 screens (the desktop friend-step shots) keep their own 16:9 frame instead of the near-square crop. */
const frameOf=(k:string)=>{const im=learnAsset(k).image;return !im||im.width<=im.height*.8?s.frameTall:im.width>=im.height*1.5?s.frame169:s.frameWide;};

function Tags({tags,center}:{tags?:readonly string[];center?:boolean}){
 return tags?.length?<ul className={center?`${s.tags} ${s.tagsCenter}`:s.tags}>{tags.map(c=><li key={c}>{c}</li>)}</ul>:null;
}

/** The chapter's media: a real shot in a large rounded card (aspect-ratio box, object-fit: cover, so sharper captures drop in
 *  later), its chips as a quiet caption. No real shot = the caption alone. */
function Stage({k,label,eager,tags,hero}:{k:string;label:string;eager?:boolean;tags?:readonly string[];hero?:boolean}){
 const a=learnAsset(k);
 if(!a.image)return <Tags tags={tags} center/>;
 const wide=isWide(k),film=a.image.width>=a.image.height*1.5;// a landscape 16:9 clip (Fuel up) gets the large film frame
 return <figure className={hero?`${s.stage} ${s.heroStage}`:s.stage} data-reveal={hero?undefined:''}>
  <div className={[s.frame,film?s.frameFilm:wide?s.frameWide:s.frameTall,hero&&s.heroFrame].filter(Boolean).join(' ')}><LearnMedia imageKey={k} label={label} eager={eager} sizes={film?'(min-width: 1180px) 1180px, 92vw':undefined}/></div>
  {tags?.length?<figcaption><Tags tags={tags} center/></figcaption>:null}
 </figure>;
}

function Chapter({h,dark,more,children}:{h:LearnHighlight;dark?:boolean;more?:React.ReactNode;children?:React.ReactNode}){
 return <section className={`${s.ch} ${dark?s.dark:s.light}`} id={h.id} aria-labelledby={`${h.id}-h`}>
  {dark&&<NavMark/>}
  <div className={s.head} data-reveal="">
   <h2 className={s.h2} id={`${h.id}-h`}>{h.title}</h2>
   <p className={s.sub}>{h.line}{more&&<> {more}</>}</p>
  </div>
  {children??<Stage k={h.shot} label={h.title} tags={h.chips}/>}
 </section>;
}

/** Covers a dark chapter's near-black middle; the sticky sub-nav turns dark while one is under it (LearnEnhance). */
const NavMark=()=><span className={s.navMark} data-nav-dark="" aria-hidden="true"/>;

/** The hero title one sentence per line, "Futbol Island" never split (audit Nov 3: it wrapped "Explore Futbol | Island. Learn |
 *  the game."). The words and the plain text are unchanged. */
/* Owner Nov 3: colour only highlights the important part of the hero title: the name, one pink to orange sweep (static, no animation). */
const TitleLines=({t}:{t:string})=><>{t.split(/(?<=\.)\s+/).map((x,i)=><span key={i} className={s.h1Line}>{i?' ':''}{x.split(NAME_RE).map((p,j)=>j%2?<HeroName key={j} text={p}/>:p)}</span>)}</>;
const NAME_RE=new RegExp(`(${SITE_NAME}\\S*)`);

const Chevron=()=><svg className={s.chev} viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M4 2.5 7.5 6 4 9.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>;

export default function Home(){
 const top=hl('top'),together=hl('together'),safe=hl('safe'),party=LEARN_FEATURES.find(f=>f.id==='party-start')!;
 const steps=party.steps??[];
 // The pinned friends media: the chapter's own shot, plus each step's real shot where one exists (no shot = the chapter's shot).
 const panelKeys=[together.shot];
 const panelOf=steps.map(x=>{if(!learnAsset(x.imageKey).image)return 0;if(!panelKeys.includes(x.imageKey))panelKeys.push(x.imageKey);return panelKeys.indexOf(x.imageKey);});
 const panelLabel=(i:number)=>{const st=panelOf.indexOf(i);return i&&st>=0?`Step ${st+1}: ${steps[st].line}`:together.title;};
 return <div id={ROOT_ID} className={s.root}>
  {/* the page has its own sticky bar with the logo, so the shared site header is hidden here (learn.module.css, not an inline
      <style>: React escapes its ">" and the hydration text check failed, re-rendering the whole document) */}
  <JsonLd data={websiteLd()}/>
  <JsonLd data={organizationLd()}/>
  <JsonLd data={siteLd()}/>
  <JsonLd data={{'@context':'https://schema.org','@type':'FAQPage',mainEntity:FAQ.map(q=>({'@type':'Question',name:q.q,acceptedAnswer:{'@type':'Answer',text:q.a}}))}}/>
  <LearnEnhance rootId={ROOT_ID}/>
  <FaqEnhance selector="[data-faq-list]"/>
  <PageStats rootId={ROOT_ID}/>{/* marketing page stats for /admin (lib/analytics/marketingIds.ts) */}

  {/* ---- sticky sub-nav: page name, 4 anchors, Play pill ---- */}
  <nav className={s.subnav} aria-label="On this page" data-subnav="">
   <span className={s.navDark} aria-hidden="true"/>
   <div className={s.subnavIn}>
    <a className={s.logo} href="/" aria-label="Futbol Island home"><LogoWord text="Futbol Island"/></a>
    <ul className={s.subLinks} data-sublinks="" data-nav-links="">{NAV.map(([id,label])=><li key={id}><a href={`#${id}`}>{label}</a></li>)}{NAV_PAGES.map(([href,label])=><li key={href}><a href={href} data-nav-link="" aria-current={href==='/'?'page':undefined}>{label}</a></li>)}<li className={s.subChip} aria-hidden="true" data-nav-chip=""/></ul>
    <MobileMenu links={NAV} pages={NAV_PAGES}/>
    <NavPlay className={s.pill} href={PLAY_URL}/>
   </div>
  </nav>

  {/* ---- 1. hero ---- */}
  <section className={`${s.ch} ${s.light} ${s.hero}`} id="top" data-par="hero" aria-labelledby="learn-title">
   <div className={s.head}>
    <h1 className={s.h1} id="learn-title"><TitleLines t={top.title}/></h1>
    <p className={s.sub}>{top.line.split(/\b(free)\b/).map((part,i)=>part==='free'?<strong key={i} className={s.bold}>free</strong>:part)}</p>
    <div className={s.ctaRow}>
     <a className={s.cta} href={PLAY_URL}>{LEARN_HERO.cta}</a>
     <a className={s.more} href="#in-action">Watch it<Chevron/></a>
    </div>
   </div>
   <Stage k={top.shot} label="Futbol Island from the air" eager hero/>
  </section>

  {/* ---- 1a. the full-bleed montage film (renders nothing until its clip and poster exist) ---- */}
  <LearnMontage/>

  {/* ---- 1b. See it in action: the horizontal clip carousel (renders nothing until its wide clips exist) ---- */}
  <LearnReel/>

  {/* ---- 2-3. learn, explore ---- */}
  {/* Nov 20 2026 (owner, on the SEO plan item "Add home-page body links to /library and /games inside the existing chapters":
      "decision for you, go with your recommendations"): one body link to each hub, the Library here and the games hub in
      "Even more to explore" (LearnSlides). Hubs only: the body still links no guide, tool, drill or /games/<slug> page. */}
  <Chapter h={hl('learn')} dark more={<><a className={s.bold} href={LIBRARY_PATH} data-hub-link="">Read the rules, positions and drills in our Education section</a>.</>}/>
  <Chapter h={hl('explore')}/>

  {/* ---- 3b. Fuel up: Konbini food refills the fuel bar, each item a sourced football-nutrition tip (docs/learn-konbini-facts.md) ---- */}
  <Chapter h={hl('fuel')}/>

  {/* ---- 4. play with friends: pinned media, the 3 steps scroll past, one grown-up line ---- */}
  <Chapter h={together} dark>
   <FriendSteps steps={steps.map(x=>x.line)} panelOf={panelOf} note={LEARN_GROWNUP_LINE}
    panels={panelKeys.map((k,i)=><div key={k} className={`${s.frame} ${frameOf(k)}`}><LearnMedia imageKey={k} label={panelLabel(i)} sizes="(min-width: 900px) 400px, 80vw"/></div>)}/>
   <Tags tags={together.chips} center/>
  </Chapter>

  {/* ---- 4b. Even more to explore: the light slideshow (renders nothing until its slides exist) ---- */}
  <LearnSlides/>

  {/* ---- 5. safe ---- */}
  <Chapter h={safe}/>

  {/* Nov 10 2026 (owner): the "For parents and coaches" and "Read the lessons first" sections were removed from the home page;
      the reading pages are for search and are not linked from here. */}
  {/* ---- 5b. about: the partnership, in the owner's words (lib/site/aboutCopy.ts, the same as /about) ---- */}
  <section className={`${s.ch} ${s.dark}`} id="about" aria-labelledby="about-h">
   <NavMark/>
   <div className={s.head} data-reveal="">
    <h2 className={s.h2} id="about-h">About</h2>
    <p className={s.sub}>{G.partnerLead}<a className={s.bold} href={WSV_LINKS[0].href} rel="noopener noreferrer" target="_blank">{G.partnerName}</a>{G.partnerRest}</p>
    <ul className={s.aboutBoxes}>
     <li><a href={`mailto:${CONTACT_EMAIL}`} target="_blank" rel="noopener noreferrer"><b>Email</b><span>{CONTACT_EMAIL.split('@')[0]}@<wbr/>{CONTACT_EMAIL.split('@')[1]}</span></a></li>
     <li><a href={WSV_LINKS[1].href} target="_blank" rel="noopener noreferrer"><b>Instagram</b><span>{WSV_LINKS[1].label.replace(' on Instagram','')}</span></a></li>
     <li><a href="/marketing"><b>Marketing</b><span>Overview and downloads</span></a></li>
     {/* the fourth box (owner, Nov 20 2026): the full About page */}
     <li><a href="/about"><b>About us</b><span>Who makes Futbol Island</span></a></li>
    </ul>
   </div>
  </section>

  {/* ---- 6. FAQ ---- */}
  <section className={`${s.ch} ${s.light}`} aria-labelledby="faq-h">
   <div className={s.faqWrap} id="faq" data-reveal="">
    <h3 className={s.faqTitle} id="faq-h">Questions grown-ups ask</h3>
    <div className={s.faqList} data-faq-list="">{FAQ.map(q=><details key={q.q} className={s.faq}><summary>{q.q}<span className={s.plus} aria-hidden="true"/></summary><div className={s.faqBody}><div className={s.faqIn}><p>{q.a}</p></div></div></details>)}</div>
   </div>
  </section>

  {/* ---- the end: one big Play ---- */}
  <section className={`${s.ch} ${s.dark} ${s.end}`} aria-labelledby="end-h">
   <NavMark/>
   <div className={s.head} data-reveal="">
    <h2 className={s.h2} id="end-h">Ready for the island?</h2>
    <p className={s.sub}>Free, with no pop-up or tracking ads and no open chat.</p>
    <div className={s.ctaRow}><a className={s.cta} href={PLAY_URL}>{LEARN_HERO.cta}</a></div>
   </div>
  </section>
 </div>;
}
