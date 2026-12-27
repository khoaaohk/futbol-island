// The static reading pages and crawl plumbing (Oct 16 2026: "make the site easier to find through ChatGPT, Claude and search").
//  1. Sources: the pages are server components with force-static, no client code of their own, no env reads; the data views
//     (lib/site/*) load in Node and cover every lesson, fish, card and exhibit; lesson views never carry the correct answer.
//  2. A built site (NEXT_DIST_DIR or .next, when it holds these pages): every sitemap page has a title "… · Futbol Island",
//     a description, a canonical https://futbolisland.app URL and (generated pages) JSON-LD; lesson pages never reveal the
//     answer; no page carries personal-data strings; robots.txt allows the AI and search bots and blocks /admin and /api;
//     the sitemap lists every page; every llms.txt link resolves to a built page or file.
//  3. Home `/` and the game /play (Nov 3 2026, owner: the feature tour is the home page, the game moved to /play, /learn
//     redirects to `/`): title <= 60 and description <= 155 characters, one h1, canonical and og:url, JSON-LD that parses
//     (WebSite, Organization, WebApplication/VideoGame, FAQPage from the page's own FAQ), Play links go to /play, internal
//     links to /learn/lessons, /about and /privacy; /play is indexable with its own title and a real h1 and text.
// usage: node tests/seo-pages.cjs        (build first for part 2: NEXT_DIST_DIR=.next-agent-<port> npm run -s build:quiet)
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..');
const read=rel=>fs.readFileSync(path.join(root,rel),'utf8');
const SITE='https://futbolisland.app';

// ---- loader: the REAL modules, TypeScript transpiled into a vm ----------------------------------------------------------------
const cache=new Map();
function load(file){
 if(cache.has(file))return cache.get(file).exports;
 if(file.endsWith('.json'))return JSON.parse(fs.readFileSync(file,'utf8'));
 const mod={exports:{}};cache.set(file,mod);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true,resolveJsonModule:true,jsx:ts.JsxEmit.React}}).outputText;
 vm.runInNewContext(out,{Math,JSON,Set,Map,Object,Array,Number,String,Symbol,Promise,Error,RegExp,Date,Boolean,Infinity,NaN,isFinite,console,URL,URLSearchParams,
  setTimeout,clearTimeout,process:{env:{NODE_ENV:'production'},cwd:()=>root},exports:mod.exports,module:mod,require:id=>{
  if(id==='next/navigation')return {notFound:()=>{throw new Error('NEXT_NOT_FOUND');}};
  if(!id.startsWith('.')&&!id.startsWith('@/'))return require(id);
  const base=id.startsWith('@/')?path.join(root,id.slice(2)):path.resolve(path.dirname(file),id);
  for(const f of [base,base+'.ts',base+'.tsx',base+'.json'])if(fs.existsSync(f)&&fs.statSync(f).isFile())return load(f);
  throw new Error('Cannot resolve '+id+' from '+file);}});
 return mod.exports;
}
const L=rel=>load(path.join(root,rel));

// ---- 1. sources ---------------------------------------------------------------------------------------------------------------
const walk=d=>fs.readdirSync(path.join(root,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(`${d}/${e.name}`):[`${d}/${e.name}`]);
const SITE_FILES=[...walk('app/(site)'),...walk('lib/site'),'components/seo/JsonLd.tsx','components/site/Breadcrumbs.tsx','components/site/LessonHub.tsx','app/robots.ts','app/sitemap.xml/route.ts','app/sitemaps/[family]/route.ts','app/feed.xml/route.ts','app/manifest.ts','app/llms.txt/route.ts','app/llms-full.txt/route.ts'].filter(f=>/\.tsx?$/.test(f));
for(const f of SITE_FILES){const s=read(f);
 assert(!/^\s*['"]use client['"]/.test(s),`${f} is a server module`);
 assert(!/process\.env|supabase|stripe|from 'three'|@babylonjs/i.test(s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:])\/\/.*$/gm,'$1')),`${f} reads no env, server keys or 3D code`);}
for(const f of SITE_FILES.filter(f=>/\/page\.tsx$/.test(f)))assert.match(read(f),/export const dynamic='force-static';/,`${f} is force-static`);
for(const f of SITE_FILES.filter(f=>/\[[a-z]+\]\/page\.tsx$/.test(f))){const s=read(f);assert.match(s,/export const dynamicParams=false;/,`${f}: unknown ids 404`);assert.match(s,/generateStaticParams/,`${f} prerenders every id`);}
const lessons=L('lib/site/lessons.ts'),fish=L('lib/site/fish.ts'),cards=L('lib/site/cards.ts'),exhibits=L('lib/site/exhibits.ts'),paths=L('lib/site/paths.ts');
const TABLE=L('lib/analytics/learningIds.generated.ts').LESSON_TABLE;
assert.equal(lessons.LESSONS.length,TABLE.length,'one page per lesson in LESSON_TABLE');
assert.equal(new Set(lessons.LESSONS.map(l=>l.id)).size,lessons.LESSONS.length);
for(const l of lessons.LESSONS){
 assert(l.title&&l.concept&&l.steps.length>0,`${l.id} has a title, concept and teaching text`);
 for(const q of l.questions){
  /* Nov 23 2026: the page plays the quiz, so each question carries its right answer (owner overruled "never give it away") */
  assert(Number.isInteger(q.correct)&&q.correct>=0&&q.correct<q.options.length,`${l.id}: a right answer`);
  if(q.kind==='order')assert.deepEqual([...q.seq].sort(),q.options.map((_,j)=>j),`${l.id}: an order question orders every option`);
  assert(!lessons.VERDICT_OPENER.test(q.explain),`${l.id}: explanation opens without a verdict: ${q.explain.slice(0,40)}`);}}
assert.equal(fish.SITE_FISH.length,L('lib/town/fishing/fishCatalog.ts').FISH.length,'every Fishbook species');
for(const f of fish.SITE_FISH){assert(f.club.fact&&fish.fishCredit(f),`${f.id} has a fact and a plain credit`);assert(!/^https?:/.test(fish.fishCredit(f)),`${f.id}: credit is plain text`);}
assert.equal(cards.SITE_CARDS.length,L('lib/town/cardCollection.ts').CARD_ENTRIES.length,'every card');
for(const c of cards.SITE_CARDS)assert(c.blurb&&c.roleLabel,`card ${c.number} has a blurb and position`);
assert.equal(exhibits.SITE_EXHIBITS.length,L('lib/endgame/museum.ts').EXHIBITS.length,'every exhibit');
const PATHS=paths.sitePaths().map(p=>p.path);
/* the card and fish collection hubs (seo-links) are search-titled whole too */
const WHOLE_HUBS=new Set(['/library'/* Nov 20 2026: a search title ("Learn Soccer for Kids: …", new layout SEO, owner: "boost traffic to these three main pages, Island, games, and library"), used whole */,...L('lib/site/collections.ts').COLLECTIONS.map(c=>c.path),'/about','/fish','/cards'/* Nov 20 2026 (SEO foundation 9): their fuller titles are whole titles */]);
// Nov 6 2026 (signature species, waves 1-2, parametric: no hard-coded count): every Fishbook species, the new waves included, has a
// sitemap page and a fish tale, and a fun fish fact is labelled as such on its public page.
{const SIG=L('lib/town/fishing/shoreSignatures.ts'),page=fs.readFileSync(path.join(__dirname,'../app/(site)/fish/[id]/page.tsx'),'utf8');
 for(const f of [...SIG.SIGNATURE_FISH_WAVE1,...SIG.SIGNATURE_FISH_WAVE2,...SIG.SIGNATURE_FISH_WAVE3]){assert(fish.SITE_FISH.includes(f),`${f.id}: on the site`);assert(PATHS.includes(fish.fishPath(f.id))||paths.NOINDEX_FISH_PATHS.includes(fish.fishPath(f.id)),`${f.id}: in the sitemap (or a noindex fish page, Nov 21 2026)`);}
 for(const f of fish.SITE_FISH)assert(typeof f.story==='string'&&f.story.length>=60,`${f.id}: has a fish tale for its page`);
 assert(/Fish tale/.test(page)&&/'Fun fish fact'\?'Fun fish fact \+ real football fact'/.test(page),'the fish page shows the tale and labels a fun fish fact');}
assert.equal(new Set(PATHS).size,PATHS.length,'no duplicate paths');
for(const p of ['/','/about','/privacy','/play','/marketing','/learn/lessons','/fish','/cards','/exhibits'])assert(PATHS.includes(p),p+' in the sitemap');
assert(!PATHS.includes('/learn'),'/learn redirects to / (next.config.mjs), so it is not listed');
{const sp=paths.sitePaths(),pr=p=>sp.find(x=>x.path===p).priority;assert.equal(pr('/'),1,'/ is the main entry');/* Nov 20 2026, owner: "We need to boost traffic to these three main pages, Island, games, and library, these should get the most traffic", then "Also play": the four are the top entries (was: /play below /about, Nov 3) */for(const p of ['/play','/games','/library'])assert(pr(p)>=.9&&pr(p)<pr('/'),`${p}: a main page, priority .9`);assert(sp.find(x=>x.path==='/').lastmod,'/ has a lastmod');}
assert(!PATHS.some(p=>p==='/'+'start'),'the removed landing page is not listed');
const hubs=L('lib/site/hubs.ts'),GUIDES=paths.GUIDE_PATHS;
// Dec 24 2026: a title over 60 characters reached the live site cut to 'or Goal…' (lib/site/seo.ts fitTitle)
for(const g of L('lib/site/askPages.ts').ASK_PAGES)assert(g.title.length<=60,`${g.path}: title ${g.title.length} > 60, it would be cut with …`);
assert.equal(PATHS.length,11+/* Nov 23 2026: the quiz hub and its quizzes (lib/site/quizzes.ts) */1+L('lib/site/quizzes.ts').QUIZZES.length+/* / /about /about/how-we-check-facts /privacy /play /marketing /library (Nov 20 2026) + the 4 index pages */ GUIDES.length+L('lib/site/guides.ts').ALL_GUIDE_PAGES.length/* both guide clusters */+L('lib/site/tools/registry.ts').TOOL_PAGES.length/* coach tools and printables */+L('lib/site/games.ts').GAME_LISTINGS.length/* the arcade games' search pages (tests/seo-games.cjs) */+lessons.LESSONS.length+fish.INDEXED_FISH.length/* Nov 20 2026: no single card pages (noindex, out of the sitemap); Nov 21 2026: rare and legendary fish only */+exhibits.SITE_EXHIBITS.length+L('lib/site/collections.ts').COLLECTIONS.length/* card and Fishbook hubs */+L('lib/site/comparisons.ts').COMPARISONS.length/* A vs B guides */+L('lib/site/gapPages.ts').GAP_PAGES.length/* Nov 26 2026: the gap pages */+L('lib/site/agePages.ts').AGE_PAGES.length/* Dec 1 2026: the age-group game guides */+L('lib/site/explainPages.ts').EXPLAIN_PAGES.length/* Dec 4 2026: the explain pages */+L('lib/site/askPages.ts').ASK_PAGES.length/* Dec 5 2026: the question pages */+1+L('lib/site/books.ts').BUILT_BOOKS.length/* the books hub and built story pages */+1+L('lib/site/videos.ts').allWatchVideos().length/* /videos and one watch page per clip (tests/seo-video.cjs) */+L('lib/site/paths.ts').movePathsFor().length/* Dec 5 2026: the skill-moves hub + its public moves (lib/site/skillMovesPublic.ts PUBLIC_MOVES) */);
// robots.ts names every bot and closes the private routes (checked again on the built file below).
const robotsSrc=read('app/robots.ts');
// Nov 8 2026 (owner, AI search): every answer engine's search and user-fetch agent by name.
const BOTS=['GPTBot','OAI-SearchBot','ChatGPT-User','ClaudeBot','Claude-SearchBot','Claude-User','PerplexityBot','Perplexity-User','Google-Extended','Applebot','Applebot-Extended','CCBot','Bingbot','Googlebot'];
for(const b of BOTS)assert(robotsSrc.includes(`'${b}'`),`robots.ts names ${b}`);
/* Nov 20 2026: no undocumented agent names and no Host: line */
for(const b of ['Claude-Web','anthropic-ai'])assert(!robotsSrc.includes(`'${b}'`),`robots.ts no longer names ${b}`);assert(!/\bhost:/.test(robotsSrc),'robots.ts has no Host line');
// the game's routes are untouched by the group: no (site) page shadows a game route.
for(const r of ['museum','arcade','konbini','shop','privacy','admin','api','controller','coffee','plan'])assert(!fs.existsSync(path.join(root,'app/(site)',r)),`(site) leaves /${r} alone`);
// llms.txt: a title line, a summary, and the sections.
const llms=L('lib/site/llms.ts').llmsText();/* /llms.txt, app/llms.txt/route.ts (Nov 8 2026: built from data) */
assert.match(llms,/^# Futbol Island\n\n> .{200,}/,'title line and one-paragraph summary');
for(const s of ['About','Learn','Fish','Cards','Museum','Privacy'])assert(new RegExp(`^## ${s}$`,'m').test(llms),`llms.txt has ## ${s}`);
const llmsLinks=[...llms.matchAll(/\]\((https:\/\/futbolisland\.app[^)]*)\)/g)].map(m=>m[1].slice(SITE.length)||'/');
assert(llmsLinks.length>=8);
// Nov 8 2026: llms.txt links only live pages (sitemap) or the two served text files; it names every hub and the parents' guide.
for(const p of llmsLinks)assert(PATHS.includes(p)||['/llms-full.txt','/sitemap.xml'].includes(p),`llms.txt link ${p} is a sitemap page`);
for(const p of GUIDES)assert(llmsLinks.includes(p),`llms.txt lists ${p}`);
assert(!fs.existsSync(path.join(root,'public/llms.txt')),'no static public/llms.txt shadowing the route');

// ---- Nov 8 2026 (SEO, organic discovery): topic hubs, the parents' guide, safety wording, counts, manifest ----------------------
{const safety=L('lib/site/safety.ts');
 for(const h of hubs.HUBS){
  assert(PATHS.includes(h.path)&&fs.existsSync(path.join(root,'app/(site)',h.path,'page.tsx')),`${h.path}: a page in the sitemap`);
  assert(h.groups.length>0&&h.groups.every(g=>g.lessons.length>0&&g.lessons.every(l=>lessons.lessonById(l.id))),`${h.path}: groups of real lessons`);
  assert(h.faq.length>=3&&h.faq.length<=6,`${h.path}: 3-6 FAQs`);
  assert((h.title.length+' · Futbol Island'.length<=60||h.slug==='soccer-quiz-for-kids'&&h.title.length<=60/* Dec 27 2026: the longer title is worth more than the site name, which Google prints above it */)&&h.description.length>=70&&h.description.length<=155,`${h.path}: title and description fit`);}
 assert(PATHS.includes(hubs.SAFE_GUIDE.path),'the parents\' guide is in the sitemap');
 const futsal=hubs.hubBySlug('futsal-for-kids');assert.equal(futsal.groups.reduce((a,g)=>a+g.lessons.length,0),lessons.LESSONS.filter(l=>l.format==='futsal').length,'the futsal hub lists every futsal lesson');
 const quiz=hubs.hubBySlug('soccer-quiz-for-kids');assert.equal(quiz.groups.reduce((a,g)=>a+g.lessons.length,0),lessons.LESSONS.filter(l=>l.questions.length).length,'the quiz hub lists every lesson quiz');
 const nQ=lessons.LESSONS.reduce((a,l)=>a+l.questions.length,0);assert(quiz.description.includes(String(nQ))&&quiz.lead.includes(String(nQ)),'the quiz count is the data\'s');
 // the old /learn/<id> redirect (next.config.mjs) leaves the hubs alone
 const red=read('next.config.mjs').match(/source: '\/learn\/:slug\((.*)\)', destination/);assert(red,'lesson redirect');const re=new RegExp('^/learn/(?:'+red[1]+')$');
 for(const h of hubs.HUBS)assert(!re.test(h.path),`${h.path} is not redirected to /learn/lessons`);
 for(const l of lessons.LESSONS)assert(re.test('/learn/'+l.id),`/learn/${l.id} still redirects`);
 // no hard-coded counts in the copy sources: every "N lessons / quizzes / questions" is computed
 for(const f of ['lib/site/hubs.ts','lib/site/llms.ts','lib/site/safety.ts','app/(site)/page.tsx','app/(site)/learn/lessons/page.tsx','app/(site)/learn/lessons/[slug]/page.tsx','components/site/LessonHub.tsx','app/(site)/safe-football-game-for-kids/page.tsx','app/llms-full.txt/route.ts'])
  assert(!/\b\d+ (?:futsal |football |lesson )?(?:lessons|quizzes|questions|sea animals|cards|exhibits)\b/.test(read(f).replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:])\/\/.*$/gm,'$1')),`${f}: no hard-coded count`);
 // safety wording (owner): never "COPPA compliant", "certified", "no data collected" or a bare "no chat"
 const llmsFull=read('app/llms-full.txt/route.ts');
 for(const [name,t] of [['llms.txt',llms],['llms-full source',llmsFull],...SITE_FILES.map(f=>[f,read(f)]),['Landing',read('components/landing/Landing.tsx')]])
  if(!/lib\/site\/safety\.ts$/.test(name))for(const b of safety.BANNED_CLAIMS)assert(!b.test(t.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:])\/\/.*$/gm,'$1')),`${name}: no "${b.source}" claim`);
 // the web manifest
 const m=L('app/manifest.ts').default();
 assert(m.name==='Futbol Island'&&m.short_name&&m.start_url==='/play'&&m.display==='standalone'&&/^#[0-9a-f]{6}$/i.test(m.theme_color)&&/^#[0-9a-f]{6}$/i.test(m.background_color),'manifest: name, start_url /play, standalone, colours');
 assert(m.icons.some(i=>i.sizes==='512x512'),'manifest: a 512 icon');for(const i of m.icons)assert(fs.existsSync(path.join(root,'app',i.src.slice(1))),`manifest icon ${i.src} exists`);
 // sitemap dates: every path has a real content date (lib/site/updated.ts), no build-time now, no changefreq
 for(const x of paths.sitePaths())assert(/^\d{4}-\d{2}-\d{2}$/.test(x.lastmod),`${x.path}: lastmod`);
 assert(!/changeFrequency|new Date\(/.test(read('lib/site/sitemaps.ts')+read('lib/site/paths.ts')+read('lib/site/updated.ts')),'no changefreq, no build-time date');
 // no page inherits the root canonical "/"
 assert(!/canonical/.test(read('app/layout.tsx').replace(/\/\/.*$/gm,'')),'the root layout sets no canonical');
 for(const r of ['arcade','shop','museum','konbini'])assert.match(read(`app/${r}/page.tsx`),new RegExp(`noindexMeta\\([^;]*'/${r}'\\)`),`/${r}: own canonical, noindex`);
 for(const r of ['controller','coffee'])assert.match(read(`app/${r}/page.tsx`),new RegExp(`canonical: "/${r}"[\\s\\S]*index: false`),`/${r}: own canonical, noindex`);}
// Nov 7 2026 audit: pageMeta keeps every title <= 60 and every description 70-160 characters.
{const seo=L('lib/site/seo.ts');
 assert(seo.fitTitle('A short one').length<=60&&seo.fitTitle('Quick football lesson about switching play (11v11 lesson)').length<=60,'fitTitle <= 60');
 assert.equal(seo.fitTitle('Home page',true),'Home page','whole titles stay as given');
 const long=seo.fitTitle('An extremely long lesson title that goes on and on and on without end (11v11 lesson)');assert(long.length<=60,'long title is cut: '+long);
 assert(seo.fitDescription('Too short.').length>=70,'short descriptions get a tail');
 assert(seo.fitDescription('word '.repeat(80)).length<=160,'long descriptions are cut');}
/* Nov 20 2026 (SEO foundation): single card pages are noindex,follow and in neither sitemap; /cards and the group pages stay. */
{const N=paths.NOINDEX_CARD_PATHS;assert.equal(N.length,cards.SITE_CARDS.length);for(const p of N)assert(!PATHS.includes(p),`${p} is not in the sitemap`);
 assert(PATHS.includes('/cards')&&L('lib/site/collections.ts').CARD_COLLECTIONS.every(c=>PATHS.includes(c.path)),'/cards and the card group pages stay in the sitemap');
 assert(/robots:\{index:false,follow:true\}/.test(fs.readFileSync(path.join(root,'app/(site)/cards/[number]/page.tsx'),'utf8')),'single card pages are noindex, follow');
 assert(!L('lib/site/tools/imageSitemap.ts').imageEntries().some(e=>/^\/cards\/\d+$/.test(e.path)),'no single card page in the image sitemap');}
/* Nov 21 2026 (thin-page cleanup, owner approved): common and uncommon fish pages are noindex,follow and in neither sitemap; the
   rare and legendary fish, /fish and the Fishbook hubs stay. */
{const N=paths.NOINDEX_FISH_PATHS,F=fish.SITE_FISH;assert.equal(N.length,F.filter(f=>((f.rarity==='common'||f.rarity==='uncommon')&&!fish.INDEXED_FISH_EXCEPTIONS.has(f.id))||fish.NOINDEX_FISH_DEC4.has(f.id)).length);/* Dec 4 2026 (owner-delegated decision C): the 28 rare / legendary fish Google had not indexed are noindex too */assert.equal(fish.NOINDEX_FISH_DEC4.size,28);for(const id of fish.NOINDEX_FISH_DEC4)assert(fish.fishById(id),`${id} is a real fish id`);/* Dec 1 2026: common-dab is back in the index (lib/site/fish.ts INDEXED_FISH_EXCEPTIONS) */assert.equal(N.length+fish.INDEXED_FISH.length,F.length);
 for(const p of N)assert(!PATHS.includes(p),`${p} is not in the sitemap`);for(const f of fish.INDEXED_FISH)assert(PATHS.includes(fish.fishPath(f.id)),`${f.id}: rare/legendary fish stays in the sitemap`);
 assert(PATHS.includes('/fish')&&L('lib/site/collections.ts').FISH_COLLECTIONS.every(c=>PATHS.includes(c.path)),'/fish and the Fishbook hubs stay in the sitemap');
 assert(/fishIndexed\(f\)\?\{\}:\{robots:\{index:false,follow:true\}\}/.test(fs.readFileSync(path.join(root,'app/(site)/fish/[id]/page.tsx'),'utf8')),'common and uncommon fish pages are noindex, follow');
 const img=new Set(L('lib/site/tools/imageSitemap.ts').imageEntries().map(e=>e.path));assert(N.every(p=>!img.has(p)),'no noindex fish page in the image sitemap');}
console.log(`seo sources ok: ${lessons.LESSONS.length} lessons, ${fish.SITE_FISH.length} fish, ${cards.SITE_CARDS.length} cards, ${exhibits.SITE_EXHIBITS.length} exhibits, ${PATHS.length} sitemap paths`);

// ---- 2. the built site --------------------------------------------------------------------------------------------------------
const dist=path.join(root,process.env.NEXT_DIST_DIR||'.next'),app=path.join(dist,'server/app');
if(!fs.existsSync(path.join(app,'about.html'))||!fs.existsSync(path.join(app,'robots.txt.body'))){console.log(`  SKIP built-site checks: no build with these pages in ${path.relative(root,dist)} (run a build, or set NEXT_DIST_DIR)`);process.exit(0);}
const fileFor=p=>p==='/'?path.join(app,'index.html'):path.join(app,p.slice(1)+'.html');
const html=p=>fs.readFileSync(fileFor(p),'utf8');
const text=h=>h.replace(/<script[\s\S]*?<\/script>/g,' ').replace(/<style[\s\S]*?<\/style>/g,' ').replace(/<[^>]+>/g,' ').replace(/&#x27;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/\s+/g,' ');
// Sitemap: every expected path, nothing else, and each one is built.
const sitemap=require('./lib/builtSitemap.cjs')(app);/* Nov 21 2026: /sitemap.xml is an index of family sitemaps */
const locs=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
/* Spanish pages (/es, docs/i18n/HANDOFF.md) render on demand, so they are not in the build output: the sitemap lists exactly ES_PAGES for them. */
const esP=L('lib/i18n/esPaths.ts'),ptP=L('lib/i18n/ptPaths.ts'),isEs=p=>p==='/es'||p.startsWith('/es/'),isPt=p=>p.startsWith('/pt/');/* Dec 27 2026: this built-site part did not know the Portuguese pages of Dec 21 */
assert.deepEqual(locs.map(u=>u.slice(SITE.length)||'/').filter(p=>!isEs(p)&&!isPt(p)).sort(),[...PATHS].sort(),'the sitemap lists every page');
assert.deepEqual(locs.map(u=>u.slice(SITE.length)).filter(isPt).sort(),[...ptP.PT_PAGES].map(p=>ptP.toPt(p)).sort(),'the sitemap lists every Portuguese page');
assert.deepEqual(locs.map(u=>u.slice(SITE.length)).filter(isEs).sort(),[...esP.ES_PAGES].filter(p=>!paths.noindexMovePaths().includes(p))/* Nov 26 2026: the noindex skill-moves pair is out until SKILL_MOVES_PUBLIC */.map(p=>esP.toEs(p)).sort(),'the sitemap lists every Spanish page');
assert(locs.every(u=>u.startsWith(SITE+'/')),'absolute https URLs');
// Personal data: emails, phone numbers, IPs, secrets, storage keys must never be in a page.
const PERSONAL=[/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/,/\b\d{3}[-. ]\d{3}[-. ]\d{4}\b/,/\b(?:\d{1,3}\.){3}\d{1,3}\b/,/sk_(live|test)_|service_role|SUPABASE|eyJhbGci/,/fi2-player-cards|localStorage/];
const GENERATED=PATHS.filter(p=>p!=='/privacy');
for(const p of PATHS){
 assert(fs.existsSync(fileFor(p)),`${p} is prerendered`);
 const h=html(p);
 assert.match(h,/<html lang="en"/,`${p}: lang="en"`);
 assert.match(h,/<title>[^<]+<\/title>/,`${p}: title`);
 const tt=(/<title>([^<]+)<\/title>/.exec(h)||[])[1]||'';assert(tt.replace(/&amp;/g,'&').replace(/&#x27;|&#39;/g,"'").length<=60,`${p}: title <= 60 (${tt})`);
 /* Search-worded pages (guides, comparisons, charts, tools, games, lessons, collection hubs) are titled whole (pageMeta {whole:true}, seo-content):
    their keyword title is the whole title, with no room for the suffix. Every other page is "X · Futbol Island". */
 if(!['/','/play','/privacy','/marketing'].includes(p)&&!/^\/(learn|tools|games)(\/|$)/.test(p)&&!WHOLE_HUBS.has(p)){
  /* Nov 20 2026: one rule, taken from lib/site/seo.ts fitTitle, not a list of paths: a page carries " · Futbol Island" unless its own
     title is too long for it (title + suffix > 60), in which case the title stands whole. The exhibit pages' search titles
     (lib/site/exhibits.ts, 44 to 57 characters) are the case that showed it; a short title without the suffix still fails. */
  const plain=tt.replace(/&amp;/g,'&').replace(/&#x27;|&#39;/g,"'").replace(/&quot;/g,'"'),SUF=' · Futbol Island';
  assert(plain.endsWith(SUF)||plain.length+SUF.length>60,`${p}: "X · Futbol Island", or a title too long to carry it (${plain})`);
  const og=(/<meta property="og:title" content="([^"]*)"/.exec(h)||[])[1];assert.equal(og,tt,`${p}: og:title is the page title`);}
 assert.match(h,/<meta name="description" content="[^"]{20,}"/,`${p}: description`);
 assert(h.includes(`<link rel="canonical" href="${p==='/'?SITE:SITE+p}"/>`),`${p}: canonical`);
 if(GENERATED.includes(p)){const ld=[...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
  assert(ld.length>0,`${p}: JSON-LD`);
  const types=ld.flatMap(x=>[].concat(x['@type']));
  if(p==='/'||p==='/about'||p==='/play')for(const t of ['WebApplication','VideoGame'])assert(types.includes(t),`${p}: ${t}`);
  if(p==='/'||p==='/about'){const g=ld.find(x=>[].concat(x['@type']).includes('VideoGame'));assert.equal(g.audience.suggestedMinAge,7);assert.equal(g.audience.suggestedMaxAge,12);assert.equal(g.isAccessibleForFree,true);assert.equal(g.applicationCategory,'GameApplication');assert(g.educationalUse&&g.publisher);}
  if(/^\/learn\/lessons\/./.test(p)){const r=ld.find(x=>x['@type']==='LearningResource');assert(r&&r.educationalLevel&&r.learningResourceType&&r.teaches&&r.audience,`${p}: LearningResource`);}
  /* detail pages: CreativeWork, or Article once they carry checked notes (cards-seo, lib/site/cardNotes.ts); the card and fish collection hubs (seo-links) are a CollectionPage */
  if(/^\/(fish|cards|exhibits)\/./.test(p)){const r=ld.find(x=>['CreativeWork','Article'].includes(x['@type']))??ld.find(x=>x['@type']==='CollectionPage'&&WHOLE_HUBS.has(p));assert(r&&(r.about||r['@type']==='CollectionPage'),`${p}: CreativeWork/Article with about, or a collection hub CollectionPage`);}
  if(['/learn/lessons','/fish','/cards','/exhibits','/about'].includes(p))assert(types.includes('BreadcrumbList'),`${p}: BreadcrumbList`);
  if(p!=='/'&&p!=='/play'&&p!=='/marketing')assert.match(h,/aria-label="Breadcrumb"/,`${p}: breadcrumbs`);}
 const t=text(h).split('jeremiah@whitesportventures.com').join('');/* the partnership's published business contact, shown on the main page About chapter (owner, Nov 4) */for(const re of PERSONAL)assert(!re.test(t),`${p}: no personal-data string (${re}): ${(t.match(re)||[])[0]}`);
}
// Lesson pages (Nov 23 2026): the quiz plays in place and the answer key is in the HTML: every question, its right answer marked,
// explanations without a verdict opener (the widget gives its own).
for(const l of lessons.LESSONS){const h=html(lessons.lessonPath(l.id));if(!l.questions.length)continue;
 assert(/data-quiz-play=""/.test(h)&&/data-answer-key=""/.test(h),`${l.id}: played quiz and answer key`);
 const key=h.slice(h.indexOf('data-answer-key=""'));
 assert.equal((key.match(/<h4 class="[^"]*keyQ[^"]*">/g)||[]).length,l.questions.length,`${l.id}: every question in the answer key`);
 for(const q of l.questions)assert(key.includes(q.seq?'data-order=""':`${q.options[q.correct].replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#x27;')}<b>`),`${l.id}: right answer marked for "${q.q.slice(0,40)}"`);
 for(const m of h.matchAll(/data-explain="">([^<]*)/g))assert(!lessons.VERDICT_OPENER.test(m[1]),`${l.id}: explanation opens with a verdict`);}
// robots.txt: the bots are allowed, the private routes are closed for each of them and for everyone.
const robots=fs.readFileSync(path.join(app,'robots.txt.body'),'utf8');
const groups=robots.split(/\n\s*\n/).map(g=>({ua:(g.match(/^User-Agent: (.+)$/mi)||[])[1],allow:[...g.matchAll(/^Allow: (.+)$/gm)].map(m=>m[1]),dis:[...g.matchAll(/^Disallow: (.+)$/gm)].map(m=>m[1])})).filter(g=>g.ua);
for(const b of [...BOTS,'*']){const g=groups.find(x=>x.ua===b);assert(g,`robots.txt has a group for ${b}`);assert(g.allow.includes('/'),`${b} allowed /`);
 for(const d of ['/admin','/api','/coffee/checkout',...L('lib/dev/labRoutes.ts').LAB_ROUTES])assert(g.dis.includes(d),`${b} disallowed ${d}`);
 for(const p of ['/','/play','/about','/learn/lessons','/fish','/cards','/exhibits'])assert(!g.dis.some(d=>p.startsWith(d)),`${b} may read ${p}`);}
assert.match(robots,new RegExp(`^Sitemap: ${SITE}/sitemap\\.xml$`,'m'),'robots.txt points at the sitemap');
// llms.txt links resolve to a built page or file.
for(const p of llmsLinks){const ok=PATHS.includes(p)||fs.existsSync(path.join(app,p.slice(1)+'.body'))||fs.existsSync(path.join(root,'public',p.slice(1)));assert(ok,`llms.txt link ${p} resolves`);}
assert(fs.existsSync(path.join(app,'llms-full.txt.body'))&&/## Lessons/.test(fs.readFileSync(path.join(app,'llms-full.txt.body'),'utf8')),'llms-full.txt is built with the lesson index');
// ---- 3. home `/` and the game /play ----
assert(html('/play').includes('data-root-landing')&&html('/play').includes('data-root-game'),'/play is the title screen and the game');
assert(!html('/').includes('data-root-game')&&html('/').includes('id="learn-root"'),'/ is the feature tour, not the game');
/* seo-extras: a built /learn is only the noindex guide search (/learn?q=); plain /learn redirects to / */
assert(!fs.existsSync(path.join(app,'learn.html'))||/<meta name="robots" content="noindex/.test(fs.readFileSync(path.join(app,'learn.html'),'utf8')),'no indexable /learn page (it redirects to /; ?q= is the noindex search)');
assert(!PATHS.includes('/learn'),'/learn is not in the sitemap');
const attr=(h,re)=>{const m=h.match(re);return m?m[1].replace(/&#x27;/g,"'").replace(/&amp;/g,'&').replace(/&quot;/g,'"'):'';};
for(const p of ['/','/play']){const h=html(p),title=attr(h,/<title>([^<]*)<\/title>/),desc=attr(h,/<meta name="description" content="([^"]*)"/);
 assert(title.length>0&&title.length<=60,`${p}: title <= 60 characters (${title.length}): ${title}`);
 assert(desc.length>=50&&desc.length<=155,`${p}: description 50-155 characters (${desc.length})`);
 assert.equal((h.match(/<h1[\s>]/g)||[]).length,1,`${p}: exactly one h1`);
 assert(h.includes(`<meta property="og:url" content="${p==='/'?SITE:SITE+p}"/>`),`${p}: og:url`);
 assert.match(h,/<meta name="twitter:card" content="summary_large_image"\/>/,`${p}: Twitter card`);
 assert(!/<meta name="robots" content="[^"]*noindex/.test(h),`${p}: indexable`);}
assert.notEqual(attr(html('/'),/<title>([^<]*)<\/title>/),attr(html('/play'),/<title>([^<]*)<\/title>/),'/ and /play have distinct titles');
{const h=html('/'),ld=[...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1])),types=ld.flatMap(x=>[].concat(x['@type']));
 for(const t of ['WebSite','Organization','WebApplication','VideoGame','FAQPage'])assert(types.includes(t),`/: ${t} JSON-LD`);
 const faq=ld.find(x=>x['@type']==='FAQPage'),shown=[...h.matchAll(/<details[^>]*><summary>([^<]+)</g)].map(m=>m[1].replace(/&#x27;/g,"'"));
 assert(faq.mainEntity.length>=3&&faq.mainEntity.length===shown.length,'FAQPage = the FAQs shown on the page');
 for(const q of faq.mainEntity)assert(shown.includes(q.name)&&q.acceptedAnswer.text.length>10,`FAQ "${q.name}" is on the page with its answer`);
 assert.equal(ld.find(x=>[].concat(x['@type']).includes('VideoGame')).url,SITE+'/play','the game JSON-LD points at /play');
 const hrefs=[...h.matchAll(/<a [^>]*href="([^"]*)"/g)].map(m=>m[1]);
 // Nov 3 (owner): no Lessons / About links in the footer; those pages are reached through the sitemap and llms.txt
 for(const l of ['/privacy','/play'])assert(hrefs.includes(l),`/ links to ${l}`);
 assert(!hrefs.includes('/learn'),'no link to the old /learn');
 assert(/<main[\s>]/.test(h)&&/<nav[^>]*aria-label="On this page"/.test(h)&&/<footer[\s>]/.test(h),'/: main, nav and footer landmarks');
 const heads=[...h.matchAll(/<h([1-6])[\s>]/g)].map(m=>+m[1]);assert.equal(heads[0],1,'/: the h1 comes first');
 for(let i=1;i<heads.length;i++)assert(heads[i]<=heads[i-1]+1,`/: headings never skip a level (h${heads[i-1]} then h${heads[i]})`);
 for(const m of h.matchAll(/<img [^>]*>/g))assert(/\balt="[^"]+"/.test(m[0])||/aria-hidden="true"|alt=""/.test(m[0]),`/: every image has alt text: ${m[0].slice(0,80)}`);}
{const t=text(html('/play'));assert(/free football learning game/i.test(t)&&/save code/i.test(t),'/play has crawlable text');}
// The reading pages' gold Play buttons (class "cta") go to the game at /play, or a /play?go= deep link (seo-design; the museum pages straight into the /museum room, the game pages into /arcade?game=).
{let ctas=0;for(const p of PATHS.filter(p=>p!=='/play'&&p!=='/marketing'&&!p.startsWith('/videos/')/* Nov 18 2026: a watch page's button opens the clip's own page or game (tests/seo-video.cjs) */))for(const m of html(p).matchAll(/<a class="[^"]*_cta__[^"]*" href="([^"]*)"/g)){ctas++;assert(/^\/play(\?(go|store)=[a-z]+(:[A-Za-z0-9_-]+)?)?$/.test(m[1])||(m[1]==='/museum'&&p.startsWith('/exhibits'))||(/^\/arcade\?game=[a-z]+$/.test(m[1])&&(p==='/games'||p.startsWith('/games/')))/* Nov 16 2026: the /games hub's Play buttons open each arcade game too */,`${p}: Play goes to /play (exhibits: straight into /museum), not ${m[1]}`);}
 assert(ctas>PATHS.length/2,`the gold Play buttons were found (${ctas})`);}
// Nov 7 2026 audit: every sitemap page (incl. the 150 fish) has a title <= 60 and a 70-160 character description; fish are distinct.
{const dec=x=>x.replace(/&#x27;/g,"'").replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>'),seen=new Map();
 for(const p of PATHS){const h=html(p),t=dec((h.match(/<title>([^<]*)<\/title>/)||[])[1]||''),d=dec((h.match(/<meta name="description" content="([^"]*)"/)||[])[1]||'');
  assert(t.length>0&&t.length<=60,`${p}: title <= 60 (${t.length}): ${t}`);assert(d.length>=70&&d.length<=155,`${p}: description 70-155 (${d.length}): ${d}`);
  assert.equal((h.match(/<h1[\s>]/g)||[]).length,1,`${p}: exactly one h1`);
  const tx=text(h);for(const b of L('lib/site/safety.ts').BANNED_CLAIMS)assert(!b.test(tx),`${p}: no "${b.source}" claim`);
  for(const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)){const x=JSON.parse(m[1]);if(x['@type']==='FAQPage')for(const q of x.mainEntity)assert(tx.includes(q.name)&&tx.includes(q.acceptedAnswer.text),`${p}: FAQ "${q.name}" is shown with its exact answer`);}
  assert(!seen.has(t),`${p}: title unique (also ${seen.get(t)})`);seen.set(t,p);
  assert(/<meta property="og:image" content="[^"]+"/.test(h)&&/<meta name="twitter:image"/.test(h),`${p}: social image`);}}
console.log(`seo built site ok: ${PATHS.length} pages checked in ${path.relative(root,dist)}`);
