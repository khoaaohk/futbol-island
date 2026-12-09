// The arcade games' search pages (Nov 10 2026, owner: "we also need separate SEO pages for these games"; lib/site/games.ts,
// app/(site)/games). Same method as tests/seo-tools.cjs: no build, the REAL page modules are transpiled and rendered to static
// HTML, then checked.
//  1. Registry: every cabinet of the arcade catalog has a page and nothing else does; one URL per game in the sitemap; unique titles
//     (30-60) and descriptions (120-155) across guides, tools and games; "soccer" in title and h1, "football" near the top.
//  2. Metadata: canonical is the page's own path, the share picture is the game's 1200x630 file.
//  3. Rendered HTML: one h1, JSON-LD that parses (BreadcrumbList; VideoGame: free, web browser, kids, publisher, screenshots, NO
//     ratings; FAQPage that matches the visible questions; ItemList on the hub), no script but JSON-LD, every picture exists with
//     its real width and height, alt text and loading=lazy, the Play button opens the deep link, links to the hub and the other
//     five games, every internal link resolves, 450-1250 words of visible text (lists and FAQ included), no Island Strikers.
//  4. The home page (except one body link to the /games hub, owner Nov 20 2026) and the game UI link none of them; guides, hubs, llms.txt and llms-full.txt do.
//  5. Sitemap, image sitemap, robots, redirects; /arcade stays noindex with the canonical /arcade for every ?game= link.
// usage: node tests/seo-games.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.join(__dirname,'..');process.chdir(root);
const read=rel=>fs.readFileSync(path.join(root,rel),'utf8');
const cache=new Map();
const cssProxy=new Proxy({},{get:(_,k)=>typeof k==='string'?k:undefined});
function load(file){
 if(cache.has(file))return cache.get(file).exports;
 if(file.endsWith('.json'))return JSON.parse(fs.readFileSync(file,'utf8'));
 const mod={exports:{}};cache.set(file,mod);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true,resolveJsonModule:true,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const req=id=>{
  if(id==='next/navigation')return {notFound:()=>{throw new Error('NEXT_NOT_FOUND');}};
  if(/\.css$/.test(id))return {__esModule:true,default:cssProxy};
  if(!id.startsWith('.')&&!id.startsWith('@/'))return require(id);
  const base=id.startsWith('@/')?path.join(root,id.slice(2)):path.resolve(path.dirname(file),id);
  for(const f of [base,base+'.ts',base+'.tsx',base+'.json'])if(fs.existsSync(f)&&fs.statSync(f).isFile())return load(f);
  throw new Error('Cannot resolve '+id+' from '+file);};
 new Function('exports','module','require',out)(mod.exports,mod,req);
 return mod.exports;
}
const L=rel=>load(path.join(root,rel));
const {renderToStaticMarkup}=require('react-dom/server'),React=require('react');
const games=L('lib/site/games.ts'),catalog=L('lib/arcade/arcadeCatalog.ts'),guides=L('lib/site/guides.ts'),tools=L('lib/site/tools/registry.ts'),paths=L('lib/site/paths.ts'),seo=L('lib/site/seo.ts'),gamePlay=L('lib/site/gamePlay.ts');
const PATHS=new Set(paths.sitePaths().map(p=>p.path)),G='app/(site)/games',PAGES=games.GAME_PAGES,HUB=games.GAMES_HUB,ALL=games.GAME_LISTINGS;
// Nov 21 2026: a page whose game has no machine in the room yet (arcadeUnplaced) is built but unlisted (lib/site/games.ts ALL_GAME_PAGES).
const ALLP=games.ALL_GAME_PAGES,UNLISTED=ALLP.filter(g=>!PAGES.includes(g));
// Nov 20 2026 (owner: every page's side nav "should list what's on that page"): the rail is navigation, so its words are not counted as page copy.
const text=h=>h.replace(/<nav[^>]*data-rail[\s\S]*?<\/nav>/g,' ').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/g,' ').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&#x27;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g,' ').trim();
/** Width and height of a WebP (lossy VP8, lossless VP8L or extended VP8X) or a JPEG, read from the file's own header. */
function size(file){
 const b=fs.readFileSync(file);
 if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'){const k=b.toString('ascii',12,16);
  if(k==='VP8 ')return {w:b.readUInt16LE(26)&0x3fff,h:b.readUInt16LE(28)&0x3fff};
  if(k==='VP8L'){const n=b.readUInt32LE(21);return {w:(n&0x3fff)+1,h:((n>>14)&0x3fff)+1};}
  if(k==='VP8X')return {w:b.readUIntLE(24,3)+1,h:b.readUIntLE(27,3)+1};}
 if(b[0]===0xff&&b[1]===0xd8){let i=2;while(i<b.length){if(b[i]!==0xff){i++;continue;}const m=b[i+1];if(m>=0xc0&&m<=0xcf&&m!==0xc4&&m!==0xc8&&m!==0xcc)return {w:b.readUInt16BE(i+7),h:b.readUInt16BE(i+5)};i+=2+b.readUInt16BE(i+2);}}
 throw new Error('unknown picture format: '+file);
}
const pub=p=>path.join(root,'public',p);

// ---- 1. registry, catalog, sitemap, titles --------------------------------------------------------------------------------
const WANT=['/games','/games/soccer-swipe-game','/games/soccer-snake-game','/games/soccer-runner-game','/games/soccer-tennis-game','/games/soccer-pinball','/games/soccer-passing-puzzle-game','/games/air-hockey-soccer-game',
 '/games/soccer-block-puzzle-game','/games/soccer-merge-game','/games/soccer-ball-rolling-puzzle-game','/games/soccer-shooting-game',
 '/games/soccer-juggling-game','/games/soccer-target-game'/* Nov 21 2026: placed on the east wall; Nov 22 2026: Pop-Up Shot took Hold the Line's machine (its page redirects, below) */,
 '/games/soccer-free-kick-game','/games/soccer-golf-game'/* Nov 21 2026: Flick It and FootGolf Island, placed on the west wall */];
assert.deepEqual(ALL.map(p=>p.path),WANT,'one URL per game, hub first');
const PAGE_PENDING=[];/* PENDING, not exempt: a cabinet that is in the arcade before its /games page is written goes here until the page lands (Nov 17 2026: Line Up! and Trophy Drop got theirs; Nov 18 2026: Roll It In and Ball Blaster too). */assert.deepEqual(PAGES.map(g=>g.id).sort(),catalog.arcadeCabinets.map(c=>c.id).filter(id=>!PAGE_PENDING.includes(id)).sort(),'every cabinet that stands in the arcade room has a page, and only those');
for(const g of PAGES){const c=catalog.arcadeCabinets.find(x=>x.id===g.id);
 assert.equal(g.name,c.name,`${g.path}: the cabinet's name`);assert.equal(g.play,`/arcade?game=${g.id}`,`${g.path}: the deep link`);assert.equal(g.path,`/games/${g.slug}`,`${g.path}: path`);}
{const all=[...guides.ALL_GUIDE_PAGES,...tools.TOOL_PAGES,...ALL];
 assert.equal(new Set(all.map(p=>p.title)).size,all.length,'titles are unique across guides, tools and games');assert.equal(new Set(all.map(p=>p.description)).size,all.length,'descriptions are unique');
 assert.equal(new Set(all.map(p=>p.path)).size,all.length,'no URL is used twice');}
for(const p of ALL){
 assert(PATHS.has(p.path),`${p.path} is in the sitemap`);
 assert(p.title.length>=30&&p.title.length<=60,`${p.path}: title length ${p.title.length}`);assert(p.description.length>=120&&p.description.length<=155,`${p.path}: description length ${p.description.length}`);
 assert(/soccer|football/i.test(p.title)&&/soccer/i.test(p.name)&&/free/i.test(p.title),`${p.path}: says soccer in the title and h1, free in the title`);
 assert.equal(seo.fitTitle(p.title,true),p.title,`${p.path}: the title is used whole`);assert.equal(seo.fitDescription(p.description),p.description,`${p.path}: the description is used whole`);
 assert(p.blurb&&p.images.length>=2,`${p.path}: a blurb and pictures`);
 for(const i of p.images)assert(fs.existsSync(pub(i)),`${p.path}: picture ${i} exists`);
}
for(const g of PAGES){assert(g.h1.startsWith('Soccer ')&&g.h1.endsWith(g.name),`${g.path}: the h1 says what the game is first, its name second`);
 for(const l of g.guides)assert(PATHS.has(l.path),`${g.path}: guide link ${l.path} is a real page`);
 assert(g.guides.length>=3&&g.tips.length>=3&&g.tips.length<=5&&g.faq.length>=4&&g.faq.length<=7/* Dec 1 2026 (seo-games): one search-led question added to seven games */&&g.shots.length>=2,`${g.path}: guides, 3-5 tips, 4-7 questions, screenshots`);
 assert(/free/i.test(g.faq[0].q)&&g.faq.some(f=>/phone/i.test(f.q)&&/Chromebook/i.test(f.q))&&g.faq.some(f=>/^How do you play/.test(f.q))&&g.faq.some(f=>/What age/.test(f.q)),`${g.path}: the four questions people search`);}
// Dec 1 2026 (seo-games): every game is in exactly one hub group (lib/site/games.ts GAME_TYPES), has its other names and an answer box on its page
for(const g of games.ALL_GAME_PAGES){assert.equal(games.GAME_TYPES.filter(t=>t.games.includes(g.id)).length,1,`${g.path}: in one game group`);assert(games.GAME_ALSO[g.id]&&games.GAME_ALSO[g.id].length>5,`${g.path}: other names`);}
// total weight of the pictures (brief: about 1.2 MB for all), and no stray file
{const dir=pub('games'),files=fs.readdirSync(dir).filter(f=>fs.statSync(path.join(dir,f)).isFile()),bytes=files.reduce((n,f)=>n+fs.statSync(path.join(dir,f)).size,0);/* Nov 22 2026 (games4 release; owner approved Nov 21 2026): 2.16 MB for fifteen games, the smallest cap that fits (2,205 KB): Flick It, FootGolf Island and Pop-Up Shot add one share picture each (54 + 48 + 59 KB, JPEG quality 50) and Hold the Line's (55 KB) is gone. Nov 21 2026: owner approved the release of Keepy-Uppy Beat and Hold the Line: 2.05 MB, the smallest cap that fits (2,098 KB: their two share pictures, 61 KB + 55 KB, are the only files they add here; the rejected goalkeeper game's picture is gone). Was 2.11 MB overnight (three new games, owner to confirm); Nov 17 2026: was 1.25 MB for seven games (about 175 KB a game: two stills and a share picture); three puzzle games added 430 KB (1.65 MB); Nov 18 2026: two games retired and two added, so 2.0 MB still covered eleven games */assert(bytes<2.16*1024*1024,`public/games weighs ${Math.round(bytes/1024)} KB`);
 const used=new Set([...ALL.flatMap(p=>p.images),...UNLISTED.flatMap(g=>[g.og,...games.allShots(g).map(s=>s.src)])].map(i=>path.basename(i)));for(const f of files)assert(used.has(f),`public/games/${f} is used by a page`);}
// Nov 16 2026: gameplay footage (lib/site/gameMedia.ts). Every clip and still is used, and the whole set stays under 21 MB (Nov 20 2026: was 20 MB; four stills per game added ~0.5 MB).
{const gm=L('lib/site/gameMedia.ts'),clips=[gm.HERO_CLIP,...gm.islandClips(),...ALLP.map(g=>gm.gameClip(g.id))].filter(Boolean);
 const usedC=new Set(clips.flatMap(c=>[c.mp4,c.webm,c.poster,c.mp4s]).filter(Boolean).map(f=>path.basename(f))),usedS=new Set([...ALLP.flatMap(g=>games.allShots(g)),...ALLP.flatMap(g=>gm.gameStills(g.id,4)),...gm.islandStills(),gm.GAMES_HERO_PHONE].map(s=>path.basename(s.src)));
 // Nov 20 2026 (owner: the /games lead clip must be sharp, "make sure the quality is high and not blurry"): the lead clip's own files
 // (GAMES_LEAD_CLIP: 1280 px mp4 + webm + poster) are weighed apart, under 8 MB, so the 21 MB cap still catches growth everywhere else.
 const lead=new RegExp('^'+gm.GAMES_LEAD_CLIP+'(-s)?\\.');let total=0,leadTotal=0;for(const [d,used] of [['games/clips',usedC],['games/shots',usedS]])for(const f of fs.readdirSync(pub(d)).filter(f=>fs.statSync(pub(d+'/'+f)).isFile())){const n=fs.statSync(pub(d+'/'+f)).size;if(d==='games/clips'&&lead.test(f))leadTotal+=n;else total+=n;assert(used.has(f),`public/${d}/${f} is used by a page`);}
 // Nov 23 2026 (seo-ai-speed): public/games/clips/sm holds 1080 px phone copies of big posters (lib/site/learnMedia.ts posterSrcSet);
 // each must be the copy of a used poster, and they count toward the cap.
 if(fs.existsSync(pub('games/clips/sm')))for(const f of fs.readdirSync(pub('games/clips/sm'))){assert(usedC.has(f),`public/games/clips/sm/${f} is the copy of a used poster`);total+=fs.statSync(pub('games/clips/sm/'+f)).size;}
 assert(leadTotal>0&&leadTotal<8*1024*1024,`the lead clip weighs ${Math.round(leadTotal/1024)} KB`);
 assert(clips.length===ALLP.length+1+gm.islandClips().length&&clips.length>=14,`a clip for every game, the hero and the island (${clips.length})`);
 /* Nov 22 2026 (games4 release; owner approved Nov 21 2026): 23 MB, the smallest whole cap that fits (22.85 MB). Flick It, FootGolf Island and Pop-Up Shot are 3D games with moving cameras, so their clips cost about 1.0, 0.8 and 1.0 MB (H.264 CRF 34 / 29 / 31, VP9 capped at 360k / 320k / 330k: any lower and the ball blurs); Hold the Line's 0.45 MB is gone. Was 21 MB. */
 /* Dec 8 2026 (games-media-A): 24 MB. The island clips fishing / match / museum / plaza were re-cut from the approved new-look home takes at the OLD quality (H.264 CRF 29, VP9 CRF 38, same 720x406 / 30 fps) with q85 first-frame posters: the new look has more detail, so they weigh about 0.1 MB more than the 23 MB cap (23.1 MB measured). Was 23 MB. */
 /* Dec 8 2026 (games-media-B): 26 MB, pending the owner's OK. The last island clips (walk, fly, stadium, room, fishing back at 10 s) and the hero matchmix were re-recorded in the new look at the OLD settings (CRF 29 / VP9 CRF 38; matchmix two-pass 2200k / 450k, VP9 CRF 36 capped 1500k) with q85 first-frame posters: the busier new look costs about 1.4 MB more (25.0 MB measured), mostly the walk webm (+0.47 MB), the matchmix webm (+0.65 MB) and the posters. Was 24 MB. */
 /* Dec 8 2026: the owner accepted ~25 MB on Dec 8 (25.3 MB after the retakes, listed to him before his OK); cap stays 26 MB. */assert(total<26*1024*1024,`gameplay media weighs ${Math.round(total/1024)} KB`);}

// ---- 2 + 3. metadata and rendered HTML -------------------------------------------------------------------------------------
const hubMod=L(`${G}/page.tsx`),pageMod=L(`${G}/[slug]/page.tsx`);
assert.equal(hubMod.dynamic,'force-static');assert.equal(pageMod.dynamic,'force-static');assert.equal(pageMod.dynamicParams,false);
assert.deepEqual(pageMod.generateStaticParams().map(x=>x.slug),ALLP.map(g=>g.slug),'game slugs: every page is built, listed or not');
const html=new Map();
function check(p,meta,el,game){
 const where=p.path;
 assert.equal(meta.title,p.title,`${where}: title`);assert.equal(meta.description,p.description,`${where}: description`);assert.equal(meta.alternates.canonical,p.path,`${where}: canonical`);
 const og=meta.openGraph.images[0];assert(og.url.endsWith('-og.jpg')&&og.alt.length>20&&meta.twitter.images[0]===og.url,`${where}: share picture`);
 assert.deepEqual(size(pub(og.url)),{w:1200,h:630},`${where}: the share picture is 1200x630`);assert(!meta.robots,`${where}: indexable`);
 const h=renderToStaticMarkup(el);html.set(p.path,h);
 assert.equal((h.match(/<h1[ >]/g)||[]).length,1,`${where}: one h1`);assert(h.includes(`>${p.name}</h1>`),`${where}: the h1 is the registry's`);
 const t=text(h);assert(/football/i.test(t.slice(0,700)),`${where}: "football" near the top`);
 const n=t.split(" ").length;if(process.env.WORDS)console.log(where,n);assert(n>=450&&n<=1300+(game?4+30/* Nov 20 2026: the "Play the whole island" section, about 30 words */+40/* Nov 22 2026: the play stage's button, how to play and where it runs */:4*L('lib/site/videos.ts').allWatchVideos().filter(v=>v.group!=='lessons').length+15+12*PAGES.length/* Nov 22 2026 (play now): the quick-play grid, a name, a skill line and Play now per game */)/* Nov 18 2026: each clip's "Watch the full clip" link to its watch page (4 words; every games clip is on the hub) and the hub's line to /videos */+(game?0:100/* +25: the matchmix lead clip's longer caption (lead-clip merge) */)/* Nov 20 2026 batch 3 (owner: "these should be their own space ... it's too tight and wall of text"): the lower bands each get a one-line lede, the parents' points short bold labels and the guide cards their names as headings, about 70 words */+(game?0:60+60+33*PAGES.length)/* Nov 24 2026 (SEO wave 2, owner: a games table and return hooks): the hub table (name, skill, ages, play time, Learn link: about 33 words a game) and the New every day section (about 60 words) *//* Nov 20 2026: the hub opens with Futbol Island itself (title, two lines, Play button: about 55 words) */+(game?15+100:0)/* Nov 24 2026 (SEO wave 2): the Play again section (about 70 words), the Learn the idea card (about 15) and the answer-first leads (about 15) *//* Nov 20 2026 (new layout SEO, owner: "boost traffic to these three main pages, Island, games, and library"): Keep reading's Library card, about 10 words */+(game?150:40+8*PAGES.length)/* Dec 1 2026 (seo-games): a game page's At a glance box (about 60 words) and its search-led question (about 50); the hub's Games by type section (about 40 words of intro and group lines, 8 a game) */+(game?15:40)*Math.max(0,PAGES.length-7)/* Nov 17 2026: every game past seven adds one entry (about 15 words) to each page's list of the other games and one block (clip, name, what it teaches, three stills: about 40 words) to the hub, so the ceilings grow with the catalog;  Nov 16 2026: was 1270 (gameplay clip and still captions add about 30 words); Nov 11 2026: was 1250; the seventh game adds one entry (about 15 words) to every page's list of the other games */,`${where}: ${n} words`);
 assert(!/Strikers/.test(h),`${where}: Island Strikers is not an arcade game any more`);if(game&&!games.PROTECTED_GAME_IDS.has(PAGES.find(x=>x.path===where).id))assert(h.includes(`id="glance"`)&&h.includes(`href="/games"`),`${where}: the At a glance box links the games hub`);/* Dec 1 2026: /games is protected, so it has no by-type section */
 assert(!/aggregateRating|ratingValue|reviewCount|millions? of players/i.test(h),`${where}: no ratings, no invented numbers`);
 // Nov 16 2026 (owner: videos of the game on these pages): the clips are LoopClip islands that create their <video> on the client
 // only when they may play, so the server HTML still has no <video>, and never a canvas, frame or audio (phone heat).
 assert(!/<(canvas|video|iframe|audio)\b/.test(h),`${where}: no game canvas, video or frame in the HTML (phone heat)`);
 const scripts=[...h.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];assert(scripts.every(s=>/application\/ld\+json/.test(s[1])),`${where}: no script but JSON-LD`);
 const ld=scripts.map(s=>JSON.parse(s[2]));const by=k=>ld.find(x=>x['@type']===k);
 const crumbs=by('BreadcrumbList');assert(crumbs&&crumbs.itemListElement.length===(game?3:2),`${where}: BreadcrumbList`);
 crumbs.itemListElement.forEach((c,i)=>{assert.equal(c.position,i+1);assert(PATHS.has(c.item.replace(seo.SITE_URL,'')||'/'),`${where}: crumb ${c.item} exists`);});
 assert.equal(crumbs.itemListElement.at(-1).item,seo.abs(p.path),`${where}: the last crumb is the page`);
 const faq=by('FAQPage'),src=game?game.faq:HUB.faq;assert(faq&&faq.mainEntity.length===src.length,`${where}: FAQPage`);
 faq.mainEntity.forEach((q,i)=>{assert.equal(q['@type'],'Question');assert.equal(q.name,src[i].q);assert.equal(q.acceptedAnswer.text,src[i].a);assert(t.includes(src[i].q)&&t.includes(src[i].a),`${where}: the question is on the page: ${src[i].q}`);});
 // pictures
 const imgs=[...h.matchAll(/<img\b([^>]*)>/g)].map(m=>Object.fromEntries([...m[1].matchAll(/([a-z-]+)="([^"]*)"/g)].map(a=>[a[1],a[2].replace(/&#x27;/g,"'").replace(/&amp;/g,'&')])));
 assert(imgs.length>=(game?2:6),`${where}: pictures`);
 /* Nov 20 2026 batch 3 (owner: "if we need to add imagery to both"): the hub's lower bands reuse the Library's optimised pictures
    (/learn/..., lib/site/library.ts LIBRARY_HERO, LIBRARY_PICS and GUIDE_PICS, some with a ?v= cache key); since Nov 20 2026 night the
    guide cards show text-free 480x360 webp diagrams (public/learn/sections/*-card.webp) measured like any file; a /learn/diagrams
    share card (1200x630, no file) is still allowed */
 for(const i of imgs){const file=i.src.split('?')[0];if(!game&&file.startsWith('/learn/diagrams/')){assert(i.width==='1200'&&i.height==='630'&&i.loading==='lazy'&&i.alt.length>=30,`${where}: ${i.src} is a lazy 1200x630 diagram with alt text`);continue;}assert((file.startsWith('/games/')||(!game&&file.startsWith('/learn/')))&&fs.existsSync(pub(file)),`${where}: ${i.src} exists`);const s=size(pub(file));
  assert(Number(i.width)===s.w&&Number(i.height)===s.h,`${where}: ${i.src} states its real size ${s.w}x${s.h}`);/* Nov 22 2026 (play now, lib/site/gamePlay.ts): a play poster is a small copy of a still described elsewhere on the page, inside an aria-hidden link to the game: empty alt, eager only on a game page's stage or the hub's first two cards */
  if(file.startsWith('/games/play/')){assert.equal(i.alt,'',`${where}: ${i.src} is a decorative poster`);assert(i.loading==='lazy'||i.loading==='eager',`${where}: ${i.src} loading`);continue;}
  assert(i.alt&&i.alt.length>=30,`${where}: ${i.src} has alt text`);assert(i.loading==='lazy'||(i.loading==='eager'&&i.src===(game?`/games/clips/${game.id}.webp`:L('lib/site/gameMedia.ts').islandClips().find(c=>c.key===L('lib/site/gameMedia.ts').GAMES_LEAD_CLIP).poster/* Nov 20 2026 batch 3 (owner: "i like the way the overview looks on library, can we match that for games?"): the eager poster is the lead clip's (GAMES_LEAD_CLIP, the hero's large media), whatever clip that key names */)),`${where}: ${i.src} is lazy (only the first clip's poster, the LCP, loads at once)`);}
 {const alts=imgs.filter(i=>!i.src.startsWith('/games/play/')).map(i=>i.alt);assert.equal(new Set(alts).size,alts.length,`${where}: every alt text is its own`);}
 // links
 const links=[...h.matchAll(/href="([^"]+)"/g)].map(m=>m[1].replace(/&amp;/g,'&'));
 for(const l of links){if(/^\/arcade\?game=/.test(l)){assert(PAGES.some(g=>g.play===l),`${where}: deep link ${l}`);continue;}
  if(l.startsWith('#')){assert(h.includes(` id="${l.slice(1)}"`),`${where}: ${l} jumps to something on the page`);continue;}/* Nov 20 2026: the hub's left menu */
  assert(l.startsWith('/'),`${where}: ${l} is an internal link`);assert(PATHS.has(l.split('#')[0])||l==='/safe-football-game-for-kids',`${where}: link target ${l} exists`);}
 /* Nov 20 2026 (SEO foundation, owner approved): the gold buttons still open the game; a game page also has ONE plain text link
    "Play the whole island" to /play in its content (the hub has none). */
 {const toIsland=(h.match(/<a [^>]*href="\/play"[^>]*>/g)||[]).filter(a=>/class="[^"]*cta/.test(a));/* Nov 20 2026 (owner): the hub leads with Futbol Island, so its one island button goes to /play; a game page's buttons open its game */
  /* Nov 20 2026 batch 3 (owner: "i like the way the overview looks on library, can we match that for games?"): the hub's one gold
     /play button is the hero's, next to the H1, as on the Library */
  /* Nov 20 2026 batch 3 (owner: "each game is alternating, can we keep the main video on the left and screenshots on the right?"):
     no flipped card on the hub, in the markup or the styles */
  if(!game){assert(!/class="[^"]*\bflip\b/.test(h),`${where}: no flipped game card`);assert(!/\.flip\b/.test(read('components/site/games/games.module.css')),'games.module.css: no .flip variant');}
  if(!game)assert(/data-games-hero=""[\s\S]*?<h1[\s\S]*?<a class="cta" href="\/play" data-play="island">/.test(h),`${where}: the gold Play button sits in the hero`);
  if(game)assert(!toIsland.length,`${where}: the buttons open the games, not the island`);else assert(toIsland.length===1&&/data-play="island"/.test(toIsland[0]),`${where}: one button opens the island (the lead), the rest open games`);}
 {const n=links.filter(l=>l==='/play').length,isGame=PAGES.some(g=>g.path===where);assert.equal(n,1,`${where}: one link to the island (a game page's text link; the hub's lead button, Nov 20 2026)`);if(isGame)assert(/<a href="\/play" data-island-link="">Play the whole island<\/a>/.test(h),`${where}: the island link says what it is`);}
 return {h,t,ld,links,by};
}
{const r=check(ALL[0],hubMod.metadata,React.createElement(hubMod.default),null);
 const list=r.by('ItemList');assert(list&&list.numberOfItems===PAGES.length&&list.itemListElement.length===PAGES.length,'hub: ItemList of every game');
 list.itemListElement.forEach((x,i)=>{assert.equal(x.position,i+1);assert.equal(x.url,seo.abs(PAGES[i].path));assert.equal(x.name,PAGES[i].name);});
 for(const g of PAGES){assert(r.links.includes(g.path)&&r.links.includes(g.play),`hub links ${g.path} and its deep link`);assert(r.t.includes(g.name),`hub names ${g.name}`);}
 assert(/free soccer games for kids/i.test(r.t)&&/no ads/i.test(r.t)&&/no accounts?/i.test(r.t),'hub: the free / no ads / no account promise');}
for(const g of PAGES){
 const p=ALL.find(x=>x.path===g.path),r=check(p,pageMod.generateMetadata({params:{slug:g.slug}}),pageMod.default({params:{slug:g.slug}}),g);
 const v=r.by('VideoGame');assert(v,`${g.path}: VideoGame`);
 assert.equal(v.name,g.name);assert.equal(v.url,seo.abs(g.path));assert.equal(v.description,g.description);assert.equal(v.image,seo.abs(g.og));
 assert(Array.isArray(v.genre)&&v.genre.length>=2&&v.gamePlatform==='Web browser'&&/web browser/i.test(v.operatingSystem)&&v.applicationCategory==='GameApplication',`${g.path}: genre, platform, category`);
 assert(v.offers['@type']==='Offer'&&v.offers.price===0&&v.offers.priceCurrency==='USD'&&v.isAccessibleForFree===true,`${g.path}: free`);
 assert.deepEqual(v.audience,seo.KIDS_AUDIENCE,`${g.path}: audience`);assert.deepEqual(v.publisher,seo.PUBLISHER,`${g.path}: publisher`);assert.equal(v.isFamilyFriendly,true);
 {const all=games.allShots(g);assert(all.length>=g.shots.length&&all.length<=4&&v.screenshot.length===all.length&&v.screenshot.every((s,i)=>s.contentUrl===seo.abs(all[i].src)),`${g.path}: screenshots`);}
 assert(!('aggregateRating' in v)&&!('review' in v),`${g.path}: no ratings`);
 // the button, the hub and the other five
 const play=[...r.h.matchAll(/<a class="cta[^"]*" href="([^"]+)"[^>]*>([^<]+)<\/a>/g)];assert(play.length===2&&play.every(m=>m[1].replace(/&amp;/g,'&')===g.play)&&play[0][2]===gamePlay.PLAY_NOW&&play[1][2]===`Play ${g.name}`,`${g.path}: the Play button (Play now at the top, Play <name> at the end) opens ${g.play}`);
 /* Nov 22 2026 (play now): the first thing under the H1 is the play stage: its pictures and the Play now button open the game, then how to play and where it runs */
 {const top=r.h.slice(r.h.indexOf('</h1>'),r.h.indexOf('</header>'));assert(/^<\/h1><div class="[^"]*" data-play-stage=/.test(top),`${g.path}: the play stage follows the H1`);
  assert(top.includes(gamePlay.howToPlay(g).replace(/’/g,'’'))&&top.includes(gamePlay.PLAY_WORKS),`${g.path}: how to play and where it runs on the first screen`);}
 assert.equal(v.potentialAction['@type'],'PlayAction');assert.equal(v.potentialAction.target.urlTemplate,seo.abs(g.play),`${g.path}: PlayAction opens the game`);
 assert(r.links.includes(HUB.path),`${g.path}: links the hub`);for(const o of PAGES)if(o!==g)assert(r.links.includes(o.path),`${g.path}: links ${o.path}`);
 for(const l of g.guides)assert(r.links.includes(l.path),`${g.path}: links its guide ${l.path}`);
 for(const k of ['How to play','What it teaches','Tips to score higher','How the difficulty grows','For parents and coaches','On a phone','On a computer'])assert(r.t.includes(k),`${g.path}: section "${k}"`);
 assert(/no ads/i.test(r.t)&&/no account/i.test(r.t)&&/no open chat/i.test(r.t)&&!/\bno chat\b/i.test(r.t),`${g.path}: the parents' promise`);
}
// Nov 21 2026: an unlisted page (its game is not in the room yet) is complete but noindex, out of the sitemap and linked by nothing
for(const g of UNLISTED){const meta=pageMod.generateMetadata({params:{slug:g.slug}});
 assert(meta.robots&&meta.robots.index===false&&meta.robots.follow===true,`${g.path}: noindex while unlisted`);assert.equal(meta.alternates.canonical,g.path);assert.equal(meta.title,g.title);
 assert(g.title.length>=30&&g.title.length<=60&&g.description.length>=120&&g.description.length<=155,`${g.path}: title ${g.title.length}, description ${g.description.length}`);
 assert.deepEqual(size(pub(meta.openGraph.images[0].url)),{w:1200,h:630},`${g.path}: share picture 1200x630`);
 assert(!PATHS.has(g.path)&&!ALL.some(p=>p.path===g.path),`${g.path}: not in the sitemap or the listings`);
 const h=renderToStaticMarkup(pageMod.default({params:{slug:g.slug}})),t=text(h),n=t.split(' ').length;
 assert.equal((h.match(/<h1[ >]/g)||[]).length,1);assert(/football/i.test(t.slice(0,700))&&/soccer/i.test(g.h1),`${g.path}: soccer and football`);assert(n>=450&&n<=1334+100/* Nov 24 2026: Play again, Learn the idea, answer-first lead */,`${g.path}: ${n} words`);
 const ld=[...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));const by=k=>ld.find(x=>x['@type']===k);
 assert(by('VideoGame')&&by('BreadcrumbList')&&by('FAQPage'),`${g.path}: VideoGame, BreadcrumbList, FAQPage`);assert.deepEqual(by('BreadcrumbList').itemListElement.map(x=>x.name),['Home','Soccer games',g.name]);
 assert.equal(by('FAQPage').mainEntity.length,g.faq.length);for(const q of g.faq)assert(h.includes(q.q.replace(/'/g,'&#x27;')),`${g.path}: the FAQ is on the page`);
 for(const l of g.guides)assert(PATHS.has(l.path),`${g.path}: guide ${l.path} is a real page`);
 for(const [where,other] of html)assert(!other.includes(`href="${g.path}"`),`${where} does not link the unlisted ${g.path}`);
 assert(!JSON.stringify(HUB).includes(g.name)&&!L('lib/site/llms.ts').llmsText().includes(g.path),`${g.name} is not named on the hub or in llms.txt while unlisted`);}
// tennis is described without match-length rules (its endless mode was built the same day)
assert(!/first to \d|best of (three|five|\d)|\d+ points? (wins?|to win)|sets? to \d|\d+ (sets?|games) /i.test(text(html.get('/games/soccer-tennis-game'))),'tennis: no exact match-length rule');
assert(/nine/.test(text(html.get('/games/soccer-tennis-game'))),'tennis: nine courts');
// no paragraph is repeated across the six pages
{const seen=new Map();for(const g of PAGES)for(const x of [...g.about,...g.teaches,...g.tips,...g.harder,...g.rules]){assert(!seen.has(x),`"${x.slice(0,40)}…" is on ${seen.get(x)} and ${g.path}`);seen.set(x,g.path);}}

// ---- 4. who links them ------------------------------------------------------------------------------------------------------
{const home=read('app/(site)/page.tsx')+fs.readdirSync(path.join(root,'components/learn')).filter(f=>/\.tsx?$/.test(f)).map(f=>read('components/learn/'+f)).join('\n');
 /* Nov 20 2026 evening (owner: "yes change the home page bar too"): the home bar is Learn, Games, Library like every other page, so
    exactly one link to the /games hub is allowed, in the bar's NAV_PAGES. The body still never links /games or a /games/<slug>
    page (owner, Nov 10 2026: SEO-only pages). */
 const bar=/const NAV_PAGES:\[string,string\]\[\]=\[[^;\n]*\['\/games','Games'\][^;\n]*\];/;
 assert(bar.test(home),'the home bar links the games hub once, in NAV_PAGES');
 /* Nov 20 2026 (owner, on the SEO plan item "Add home-page body links to /library and /games inside the existing chapters":
    "decision for you, go with your recommendations"): ONE body link to the /games hub is allowed too, in "Even more to explore"
    (LearnSlides, marked data-hub-link). Still no /games/<slug> page. */
 const hub=/<a className=\{s\.bold\} href="\/games" data-hub-link="">[^<]+<\/a>/g;
 assert.equal((home.match(hub)||[]).length,1,'the home body links the games hub exactly once (owner, Nov 20 2026)');
 assert(!/['"`]\/games|GAME_PAGES|GAMES_HUB|GAME_LISTINGS|site\/games/.test(home.replace(bar,'').replace(hub,'')),'the home page body does NOT link the game pages (owner, Nov 10 2026: SEO-only pages)');
 const ui=['components/ArcadeRoom.tsx',...fs.readdirSync(path.join(root,'components/games')).filter(f=>/\.tsx?$/.test(f)).map(f=>'components/games/'+f)].map(read).join('\n');
 assert(!/['"`]\/games[\/'"`]|site\/games/.test(ui),'the game UI does not link the game pages');}
{const A='app/(site)/learn',R=(file,params)=>{const m=L(file);return renderToStaticMarkup(params?m.default({params}):React.createElement(m.default));};
 const inbound=[[`${A}/soccer-positions/page.tsx`,null,'airhockey'],[`${A}/soccer-formations/page.tsx`,null,'snake'],[`${A}/soccer-positions/page.tsx`,null,'snake'],[`${A}/soccer-rules/[slug]/page.tsx`,{slug:'offside'},'puzzle'],
  [`${A}/soccer-drills/[slug]/page.tsx`,{slug:'shoulder-check-colors'},'kitrush'],[`${A}/soccer-drills/[slug]/page.tsx`,{slug:'wall-passing'},'pinball'],[`${A}/soccer-drills/[slug]/page.tsx`,{slug:'first-touch-gates'},'tennis'],[`${A}/soccer-drills/[slug]/page.tsx`,{slug:'dribble-and-shoot'},'runner'],
  [`${A}/soccer-drills/[slug]/page.tsx`,{slug:'pressure-and-cover-2v2'},'lineup'],[`${A}/soccer-drills/[slug]/page.tsx`,{slug:'toe-taps-and-foundations'},'trophydrop'],[`${A}/soccer-drills/[slug]/page.tsx`,{slug:'partner-passing-through-gates'},'rollball'],[`${A}/soccer-drills/[slug]/page.tsx`,{slug:'world-cup-shooting-game'},'ballblaster'],
  [`${A}/soccer-drills/[slug]/page.tsx`,{slug:'thigh-and-chest-control'},'keepyuppy'],[`${A}/soccer-drills/[slug]/page.tsx`,{slug:'shoulder-check-colors'},'popup']/* Nov 21 2026: the two east wall games' drill links (lib/site/drillLinks.ts); Nov 22 2026: Pop-Up Shot in Hold the Line's place */,
  [`${A}/soccer-drills/[slug]/page.tsx`,{slug:'world-cup-shooting-game'},'flickit'],[`${A}/soccer-rules/[slug]/page.tsx`,{slug:'fouls-and-free-kicks'},'flickit'],[`${A}/soccer-drills/[slug]/page.tsx`,{slug:'partner-passing-through-gates'},'footgolf']/* Nov 21 2026: the two west wall games */];
 const reached=new Set();for(const [file,params,id] of inbound){const g=games.gameById(id);assert(R(file,params).includes(`href="${g.path}"`),`${file} ${params?params.slug:''} links ${g.path}`);reached.add(id);}
 assert.equal(reached.size,PAGES.length,'every game page has a link from a guide page (no orphans)');
 const more=renderToStaticMarkup(React.createElement(L('components/site/LessonHub.tsx').MoreToLearn,{}));assert(more.includes('href="/games"'),'"More to learn" links the games hub');}
{const llms=L('lib/site/llms.ts').llmsText();for(const p of ALL)assert(llms.includes(`(https://futbolisland.app${p.path})`),`llms.txt lists ${p.path}`);
 assert(/GAME_LISTINGS\.map/.test(read('app/llms-full.txt/route.ts')),'llms-full.txt lists the game pages');}

// ---- 5. sitemaps, robots, redirects, /arcade ----------------------------------------------------------------------------------
{const sm=L('lib/site/sitemaps.ts').sitemapEntries().map(x=>x.url);for(const p of ALL)assert(sm.includes(seo.abs(p.path)),`sitemap.xml has ${p.path}`);
 const im=L('lib/site/tools/imageSitemap.ts'),xml=im.imageSitemapXml(),entries=im.imageEntries();
 for(const p of ALL){const e=entries.find(x=>x.path===p.path);assert(e&&e.images.length===p.images.length,`image sitemap has ${p.path}`);assert(xml.includes(`<loc>${seo.abs(p.path)}</loc>`));
  for(const i of e.images){assert(fs.existsSync(pub(i)),`image sitemap: ${i} exists`);assert(xml.includes(`<image:loc>${seo.abs(i)}</image:loc>`),`image sitemap lists ${i}`);}}
 const robots=L('app/robots.ts').default();for(const r of robots.rules)for(const d of [].concat(r.disallow||[]))assert(!'/games'.startsWith(d)&&!d.startsWith('/games'),`robots.txt leaves /games open (${d})`);
 assert(!fs.existsSync(path.join(root,'app/games')),'no second /games route outside (site)');
 const arcade=read('app/arcade/page.tsx');assert(/noindexMeta\([^;]*'\/arcade'\)/.test(arcade),'/arcade: noindex, canonical /arcade (so ?game= deep links are never indexable copies)');assert(!/Strikers/.test(arcade),'/arcade metadata names no retired game');}
(async()=>{
 const cfg=(await import(require('node:url').pathToFileURL(path.join(root,'next.config.mjs')).href)).default('phase-production-build');
 const RETIRED={'/games/soccer-tap-puzzle-game':'/games/soccer-ball-rolling-puzzle-game','/games/soccer-side-scroller-game':'/games/soccer-shooting-game','/games/soccer-defending-game':'/games/soccer-target-game'/* Nov 22 2026: Hold the Line -> Pop-Up Shot */};
 /* Nov 22 2026: and Hold the Line's watch page goes to Pop-Up Shot's (a live watch page, tests/seo-video.cjs) */
 const RETIRED_WATCH={'/videos/hold-the-line-gameplay':'/videos/pop-up-shot-gameplay'};
 for(const r of await cfg.redirects()){const hostOnly=(r.has||[]).some(h=>h.type==='host');assert(hostOnly||r.source==='/'||r.source==='/learn'||r.source==='/es/learn'/* Spanish search: /es/learn without ?q= -> /es */||r.source.startsWith('/learn/')||RETIRED[r.source]===r.destination||RETIRED_WATCH[r.source]===r.destination,`redirect ${r.source} cannot swallow /games`);}
 for(const [from,to] of Object.entries(RETIRED_WATCH)){const r=(await cfg.redirects()).find(x=>x.source===from);assert(r&&r.destination===to&&r.permanent===true,'permanent redirect '+from+' -> '+to);const v=L('lib/site/videos.ts').allWatchVideos();assert(v.some(x=>x.path===to)&&!v.some(x=>x.path===from),to+' is a live watch page, '+from+' is not');}
 /* Nov 18 2026: the two retired games' pages redirect permanently to the game that took their cabinet's place (and to a live page) */
 for(const [from,to] of Object.entries(RETIRED)){const r=(await cfg.redirects()).find(x=>x.source===from);assert(r&&r.destination===to&&r.permanent===true,'permanent redirect '+from+' -> '+to);assert(PAGES.some(g=>g.path===to),to+' is a live game page');assert(!ALL.some(p=>p.path===from),from+' is no longer a page');}
 for(const r of [].concat((await cfg.rewrites()).beforeFiles||[]))assert(!r.source.startsWith('/games'),'no rewrite on /games');
 // Nov 16 2026: a bare `shots` line in .vercelignore dropped public/games/shots from the deploy (screenshots 404'd live). Every
 // ignore pattern must be root-anchored or must not match a folder the pages serve from public/.
 const ign=read('.vercelignore').split('\n').map(l=>l.trim()).filter(l=>l&&!l.startsWith('#'));
 for(const d of ['games','games/shots','games/clips'])for(const seg of d.split('/'))assert(!ign.includes(seg),`.vercelignore "${seg}" would drop public/${d} from the deploy (anchor it with a leading /)`);
 console.log(`seo-games: ${ALL.length} pages, ${PAGES.reduce((n,g)=>n+g.faq.length,0)+HUB.faq.length} questions, ${fs.readdirSync(pub('games')).length} pictures ok`);
})().catch(e=>{console.error(e);process.exit(1);});
