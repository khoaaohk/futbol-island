import type {Metadata} from 'next';
import {hasEs,languageAlternates} from '../i18n/esPaths';
import {hasPt} from '../i18n/ptPaths';
import {pageModified,publishedBefore} from './lastmod';
/**
 * The static reading pages (Oct 16 2026, "make the site easier to find through ChatGPT, Claude and search"): shared metadata
 * and JSON-LD helpers for app/(site)/*, app/sitemap.ts, app/robots.ts and the llms files. Pure data: no env reads, no client
 * code, so the pages build with no secrets set. Nothing here may carry personal data (docs/accounts-design.md).
 */
import {SITE_URL} from './siteUrl';
export {SITE_URL};
export const SITE_NAME='Futbol Island';
export const abs=(path:string)=>SITE_URL+(path==='/'?'/':path);
/** The first sentence of a text (for meta descriptions; a very short one takes the next sentence too), trimmed to ~160
 *  characters on a word boundary. */
export function firstSentence(text:string,max=160):string{
 const clean=text.replace(/\s+/g,' ').trim();
 const parts=clean.split(/(?<=[.!?])\s+/);
 let s='';for(const p of parts){s=(s+' '+p.trim()).trim();if(s.length>=50)break;}
 if(s.length>max)s=s.slice(0,max-1).replace(/\s+\S*$/,'')+'…';
 return s;
}
/** Titles stay <= 60 characters (search snippets): drop " · Futbol Island", then a trailing "(…)" label, then cut on a word. */
export function fitTitle(title:string,whole?:boolean):string{
 const full=whole?title:`${title} · ${SITE_NAME}`;
 if(full.length<=60)return full;
 if(title.length<=60)return title;
 const bare=title.replace(/\s*\([^)]*\)\s*$/,'');
 if(bare.length>0&&bare.length<=60)return bare;
 return title.slice(0,59).replace(/\s+\S*$/,'')+'…';
}
/** Descriptions stay 70-155 characters (Nov 8 2026: 155, the snippet length): a very short one gets a plain tail, a long one
 *  is cut on a word. */
export function fitDescription(d:string):string{
 let s=d.replace(/\s+/g,' ').trim();
 if(s.length<70)s=`${s} A page of Futbol Island, a free football learning game for kids.`;
 if(s.length>155)s=s.slice(0,154).replace(/\s+\S*$/,'')+'…';
 return s;
}
/** A short first-sentence description made full (SEO foundation, Nov 20 2026: 35 fish, card and exhibit pages had 71 to 89
 *  characters). Under 120 characters, it takes the first of `tails` that brings it to 120-155; a full one is left alone. The
 *  tails are template sentences built from the page's own data, so no fact is added. */
export function fullDescription(base:string,tails:readonly string[]):string{
 const b=base.replace(/\s+/g,' ').trim();if(b.length>=120)return b;
 const fits=tails.map(t=>`${b} ${t}`).filter(x=>x.length<=155);
 return fits.find(x=>x.length>=120)??fits.sort((x,y)=>y.length-x.length)[0]??b;
}
/** The Atom feed of new and updated pages (lib/site/feed.ts, app/feed.xml/route.ts, Nov 21 2026), named in every page's <head>
 *  as rel=alternate type=application/atom+xml through `alternates.types`. */
export const FEED_PATH='/feed.xml',FEED_TITLE=`${SITE_NAME}: new and updated pages`;
export const FEED_TYPES={'application/atom+xml':[{url:FEED_PATH,title:FEED_TITLE}]};
/** Page metadata: "X · Futbol Island" (or the title as given with `whole`, for the home page), description, canonical, Open Graph. */
export function pageMeta(title:string,description:string,path:string,o:{whole?:boolean;type?:'article'|'website';image?:{url:string;alt:string}}={}):Metadata{
 const full=fitTitle(title,o.whole);description=fitDescription(description);
 // Nov 15 2026 (Spanish round 1): a page with a Spanish version names both (hreflang en / es / x-default; lib/i18n/esPaths.ts).
 const alternates=hasEs(path)||hasPt(path)/* Dec 21 2026: + pt-BR (lib/i18n/ptPaths.ts) */?{canonical:path,languages:languageAlternates(path),types:FEED_TYPES}:{canonical:path,types:FEED_TYPES};
 if(o.image)return {title:full,description,alternates,/* a page with its own picture (guide diagrams, lib/site/guides.ts) */
  openGraph:{title:full,description,url:path,siteName:SITE_NAME,type:o.type??'article',images:[{url:o.image.url,width:1200,height:630,alt:o.image.alt}]},
  twitter:{card:'summary_large_image',title:full,description,images:[o.image.url]}};
 return {title:full,description,alternates,
  openGraph:{title:full,description,url:path,siteName:SITE_NAME,type:o.type??'article',images:[{url:'/opengraph-image.png',width:1200,height:630,alt:SITE_NAME}]},
  twitter:{card:'summary_large_image',title:full,description,images:['/opengraph-image.png']}};
}
/** A page kept out of search (thin app screens: the game's rooms, the controller, the donation picker): its own canonical, never
 *  the root's, and robots noindex (links still followed). */
export function noindexMeta(title:string,description:string,path:string):Metadata{
 return {title,description,alternates:{canonical:path},robots:{index:false,follow:true}};
}
/** Home `/` (SEO, Nov 8 2026: "learn football (soccer) for kids, lessons and quizzes, fun and safe, free in your browser"). */
/* Nov 20 2026 (SEO foundation): the title starts with the brand ("futbol island" ranked 4.4 under a title that never said it). */
/* Nov 20 2026 (new layout SEO, owner: "boost traffic to these three main pages, Island, games, and library"; docs/seo/NEW-LAYOUT-SEO-PLAN-2026-11-20.md):
   the brand stays first, then the words parents search ("soccer game for kids"); "learn football" keeps the learning promise. The old
   title ("Free Football Game and Lessons for Kids") was nearly the /about title, so the two competed for the same searches. */
export const HOME_TITLE='Futbol Island: Free Soccer Game for Kids to Learn Football';
export const HOME_DESC='A free soccer (football) game for kids 7 to 12, in the browser: explore an island, learn the game in short lessons and quizzes. No pop-up ads, no accounts.';
/** FAQPage JSON-LD: pass exactly the questions and answers the page shows. */
export const faqLd=(faq:readonly {q:string;a:string}[])=>({'@context':'https://schema.org','@type':'FAQPage',mainEntity:faq.map(x=>({'@type':'Question',name:x.q,acceptedAnswer:{'@type':'Answer',text:x.a}}))});
/** A collection page (the topic hubs) with real content dates (lib/site/updated.ts). */
export const collectionLd=(o:{name:string;path:string;description:string;published:string;modified:string;items:{name:string;path:string}[]})=>({'@context':'https://schema.org','@type':'CollectionPage',
 name:o.name,url:abs(o.path),description:o.description,inLanguage:'en',datePublished:publishedBefore(o.published,pageModified(o.path,o.modified)),dateModified:pageModified(o.path,o.modified),isAccessibleForFree:true,audience:KIDS_AUDIENCE,
 isPartOf:{'@type':'WebSite',name:SITE_NAME,url:SITE_URL+'/'},publisher:PUBLISHER,
 mainEntity:{'@type':'ItemList',numberOfItems:o.items.length,itemListElement:o.items.map((x,i)=>({'@type':'ListItem',position:i+1,name:x.name,url:abs(x.path)}))}});
export type Crumb={name:string;path:string};
export const breadcrumbLd=(crumbs:readonly Crumb[])=>({'@context':'https://schema.org','@type':'BreadcrumbList',
 itemListElement:crumbs.map((c,i)=>({'@type':'ListItem',position:i+1,name:c.name,item:abs(c.path)}))});
export const KIDS_AUDIENCE={'@type':'PeopleAudience',suggestedMinAge:7,suggestedMaxAge:12};
/** Nov 14 2026 (seo-boost): one Organization and one WebSite entity, named by @id everywhere, with the logo Google's Article
 *  guidelines ask of a publisher. */
export const ORG_ID=SITE_URL+'/#organization',WEBSITE_ID=SITE_URL+'/#website';
export const PUBLISHER={'@type':'Organization','@id':ORG_ID,name:SITE_NAME,url:SITE_URL+'/',logo:{'@type':'ImageObject',url:SITE_URL+'/icon.png'}};
/** The game itself (it runs at /play since Nov 3 2026), as a web app and a video game: on `/`, /play and /about. */
export const PLAY_PATH='/play';
/** The game's own page on itch.io (owner's listing; also in ORG_SAME_AS). */
export const GAME_LISTING_ITCH='https://futbolisland.itch.io/futbol-island';
export const GAME_ID=abs(PLAY_PATH)+'#game';
/** Nov 14 2026 (seo-boost): operatingSystem "Web browser", applicationCategory GameApplication (Google's value for games),
 *  isFamilyFriendly, and the same @id on `/` and /play so both describe one game. */
export const siteLd=()=>({'@context':'https://schema.org','@type':['WebApplication','VideoGame'],'@id':GAME_ID,
 name:SITE_NAME,url:abs(PLAY_PATH),
 description:'Futbol Island is a free football (soccer) learning game for kids aged 7 to 12. Explore an island, learn positions, tactics and the rules of 7v7, 9v9, 11v11 and futsal through short lessons and quizzes, and discover football history and culture.',
 applicationCategory:'GameApplication',operatingSystem:'Web browser',genre:['Educational','Sports'],isFamilyFriendly:true,
 gamePlatform:'Web browser',playMode:'SinglePlayer',
 inLanguage:'en',isAccessibleForFree:true,offers:{'@type':'Offer',price:0,priceCurrency:'USD'},
 audience:KIDS_AUDIENCE,educationalUse:['Self-directed learning','Practice','Quiz'],
 learningResourceType:'Educational game',teaches:['Football positions','Team shape','Tactics','Laws of the Game','Football history','Futsal'],
 publisher:PUBLISHER,image:SITE_URL+'/opengraph-image.png',
 /* Nov 20 2026 (new layout SEO, owner: "Also play"): the same game's own listing elsewhere (it is in ORG_SAME_AS below too) */
 sameAs:[GAME_LISTING_ITCH]});
/** The home page `/` (the feature tour, Nov 3 2026): the site and its publisher. */
export const websiteLd=()=>({'@context':'https://schema.org','@type':'WebSite','@id':WEBSITE_ID,name:SITE_NAME,url:SITE_URL+'/',inLanguage:'en',
 description:'Futbol Island is a free football (soccer) learning game for kids aged 7 to 12, played in the web browser.',publisher:PUBLISHER,
 // seo-extras (Nov 15 2026): the guide search at /learn?q= (app/(site)/learn/page.tsx reads q on load).
 potentialAction:{'@type':'SearchAction',target:{'@type':'EntryPoint',urlTemplate:SITE_URL+'/learn?q={search_term_string}'},'query-input':'required name=search_term_string'}});
/** No sameAs: Futbol Island has no social profile of its own yet (the Instagram on `/` is the partner founder's personal
 *  account, not the game's), and sameAs must name the same entity. Add its own profiles here when they exist. */
/** TODO(owner): put Futbol Island's OWN public profile URLs here (its own Instagram, YouTube, TikTok, LinkedIn page) when they
 *  exist. Left empty on purpose (Nov 20 2026): a sameAs that names another entity is a false statement, so none is invented. */
export const ORG_SAME_AS:readonly string[]=['https://itch.io/profile/futbolisland',GAME_LISTING_ITCH,
 /* Nov 22 2026: the owner's own LinkedIn company page (slug given by the owner) */
 'https://www.linkedin.com/company/futbol-island'];
export const organizationLd=()=>({'@context':'https://schema.org',...PUBLISHER,logo:SITE_URL+'/icon.png',...(ORG_SAME_AS.length>0?{sameAs:[...ORG_SAME_AS]}:{}),
 description:'Futbol Island makes a free football (soccer) learning game for kids aged 7 to 12, built in San Diego with White Sports Ventures.'});
/**
 * A page's picture as an ImageObject (rich-results-images, Nov 27 2026; Google image metadata: creator, creditText,
 * copyrightNotice). Futbol Island's OWN drawings (the guide diagram PNGs, the generated share pictures, the fish drawings) carry
 * the credit and the copyright line; any other picture is a plain ImageObject with no rights claim. No `license` /
 * acquireLicensePage: the site has no licence page for these pictures (the printables' licence, lib/site/tools/registry.ts,
 * covers the printable sheets only), so only the guide diagrams (owner, Nov 27) claim the printables' free licence.
 */
export const OWN_PICTURE=/^\/learn\/diagrams\/[\w-]+\.png$|\/og\.png$|\/art\.png$|^\/og\/[\w-]+\.(png|jpe?g|webp)$|^\/opengraph-image\.png$/;
const FULL_SIZE=/^\/learn\/diagrams\/|\/og\.png$|^\/og\/|^\/opengraph-image\.png$/;/* all drawn at 1200 x 630 */
/** Owner, Nov 27 2026: the guide diagram pictures are free to print and share, on the same terms as the printables
 *  (lib/site/tools/sheet.ts LICENCE, shown at /tools/soccer-field-diagrams#licence): they carry license + acquireLicensePage. */
export const DIAGRAM_PICTURE=/^\/learn\/diagrams\/[\w-]+\.png$/;
export const DIAGRAM_LICENCE_PATH='/tools/soccer-field-diagrams#licence';
export const COPYRIGHT_NOTICE=`© ${SITE_NAME}. All rights reserved.`;
export const pictureLd=(src:string,caption?:string)=>{
 const own=OWN_PICTURE.test(src),ext=/\.(png|jpe?g|webp|gif|svg)$/i.exec(src)?.[1].toLowerCase();
 return {'@type':'ImageObject',url:abs(src),contentUrl:abs(src),...(ext?{encodingFormat:ext==='svg'?'image/svg+xml':`image/${ext==='jpg'?'jpeg':ext}`}:{}),
  ...(FULL_SIZE.test(src)?{width:1200,height:630}:{}),...(caption?{caption}:{}),
  ...(own?{creator:{'@type':'Organization','@id':ORG_ID,name:SITE_NAME},creditText:SITE_NAME,copyrightNotice:COPYRIGHT_NOTICE,copyrightHolder:{'@id':ORG_ID}}:{}),
  ...(DIAGRAM_PICTURE.test(src)?{license:abs(DIAGRAM_LICENCE_PATH),acquireLicensePage:abs(DIAGRAM_LICENCE_PATH)}:{})};
};
/** Who the learning pages are for (seo-extras, Nov 15 2026): kids 7 to 12 and the grown-ups who coach them. */
export const COACH_AUDIENCE={'@type':'EducationalAudience',educationalRole:'coach',audienceType:'Youth soccer coaches and parents'};
export const LEARN_AUDIENCE=[KIDS_AUDIENCE,COACH_AUDIENCE];
/** schema.org learningResourceType for a guide, from its path (drills, practice plans, rules and terms, or a plain guide). */
export const resourceTypeFor=(path:string)=>/^\/learn\/soccer-drills\/./.test(path)?'Drill':/^\/learn\/soccer-practice-plans\/./.test(path)?'Lesson plan'
 :/^\/learn\/soccer-(rules|terms)\/./.test(path)?'Reference':'Guide';
/** A guide page (formations, positions, drills, rules, plans, charts): an Article that is also a LearningResource (seo-extras,
 *  Nov 15 2026: one entity with both types, never a second node), for kids and coaches, with real content dates. */
export const articleLd=(o:{headline:string;path:string;description:string;published:string;modified:string;about:string;teaches?:string;image?:string;imageCaption?:string})=>({'@context':'https://schema.org','@type':['Article','LearningResource'],
 headline:o.headline,name:o.headline,url:abs(o.path),mainEntityOfPage:abs(o.path),description:o.description,inLanguage:'en',isAccessibleForFree:true,
 datePublished:publishedBefore(o.published,pageModified(o.path,o.modified)),dateModified:pageModified(o.path,o.modified),learningResourceType:resourceTypeFor(o.path),educationalLevel:'Beginner',audience:LEARN_AUDIENCE,
 about:{'@type':'Thing',name:o.about},...(o.teaches?{teaches:o.teaches}:{}),...(o.image?{image:pictureLd(o.image,o.imageCaption)}:{}),
 author:PUBLISHER,publisher:PUBLISHER,isPartOf:{'@type':'WebSite',name:SITE_NAME,url:SITE_URL+'/'}});
/** A plain-text page about one thing (a fish, a card, an exhibit). */
/** A long-tail page's own 1200×630 share picture (/cards/<n>/og.png, /exhibits/<id>/og.png, /fish/<id>/og.png; lib/site/ogImage.tsx, built statically). */
export const ogPath=(pagePath:string)=>`${pagePath}/og.png`;
export const creativeWorkLd=(o:{name:string;path:string;description:string;about:Record<string,unknown>|Record<string,unknown>[];image?:string})=>({'@context':'https://schema.org','@type':'CreativeWork',
 name:o.name,url:abs(o.path),description:o.description,...(o.image?{image:pictureLd(o.image)}:{}),inLanguage:'en',isAccessibleForFree:true,audience:KIDS_AUDIENCE,
 isPartOf:{'@type':'WebSite',name:SITE_NAME,url:SITE_URL+'/'},publisher:PUBLISHER,about:o.about});
/** /play (Nov 10 2026): the same game entity with its own @id, the page it is the main thing of, and real screenshots (the
 *  home page's captures, public/learn). No ratings and no reviews: none exist, so none are stated. */
/** /play's 1200x630 share picture (Nov 20 2026, SEO plan): a match frame (the /games lead clip poster) with the wordmark and
 *  "Free 3D soccer game in your browser", drawn by scripts/render-hub-og.cjs. */
export const PLAY_OG={url:'/og/free-3d-soccer-game-og.jpg',alt:'Futbol Island, a free soccer game in your browser: kids play a match on an island pitch'} as const;
export const PLAY_SCREENSHOTS=['/learn/town_overview.webp','/learn/lesson_field.webp','/learn/quiz_question.webp'] as const;
export const playLd=()=>({...siteLd(),mainEntityOfPage:abs(PLAY_PATH),
 screenshot:PLAY_SCREENSHOTS.map(s=>({'@type':'ImageObject',contentUrl:SITE_URL+s,encodingFormat:'image/webp'}))});
