// The skill-moves library pages (Nov 26 2026): lib/site/skillMovePages.ts, lib/i18n/es/skillMoves.ts, components/site/moves/MovePages.tsx.
// Every page entry: a catalog move with >= 5 `steps`, unique title / description within the caps, >= 450 words of its own,
// sources for its history, its stills on disk, the side nav, the ES twin with its hreflang pair; the hub; the Library entry;
// and the indexing switch (lib/site/skillMovesPublic.ts SKILL_MOVES_PUBLIC): noindex + out of sitemaps now, and both states.
// Run: node tests/skill-move-pages.cjs
const assert=require('assert'),fs=require('fs'),path=require('path');
const {root,L,read,render,React,ldOf}=require('./lib/tsLoad.cjs');process.chdir(root);
const SP=L('lib/site/skillMovePages.ts'),PUB=L('lib/site/skillMovesPublic.ts'),ES=L('lib/i18n/es/skillMoves.ts'),EP=L('lib/i18n/esPaths.ts');
const SOLO=L('lib/graphics/soloSkills.ts'),FT=L('lib/graphics/freestyleTricks.ts');
const SM=L('lib/graphics/librarySkillMoves.ts'),V=L('components/site/moves/MovePages.tsx'),routes=L('components/es/routes.tsx'),paths=L('lib/site/paths.ts');
const seo=L('lib/site/seo.ts'),sitemaps=L('lib/site/sitemaps.ts'),lib=L('lib/site/library.ts'),search=L('lib/site/searchIndex.ts');
const EnPage=L('app/(site)/learn/soccer-skill-moves/[slug]/page.tsx'),EnHub=L('app/(site)/learn/soccer-skill-moves/page.tsx');
const words=s=>(s.toLowerCase().match(/[\p{L}’'-]+/gu)||[]);
const ownText=p=>[p.answer,...p.when.items,p.when.intro,...p.mistakes,p.drill.setup,...p.drill.steps,p.drill.coach,...p.history,p.play.line,p.play.where].join(' ');
assert(SP.MOVE_PAGES.length>=1,'at least one move page');
const titles=new Set(),descs=new Set();
for(const p of SP.MOVE_PAGES){
 // a page plays a keyframed move, or a solo ball skill (lib/graphics/soloSkills.ts: `solo`, with `move` null)
 const c=SP.catalogMove(p.slug),spec=p.solo?{steps:SOLO.SOLO_SKILLS[p.solo]?.rep.steps}:SM.SKILL_MOVES[p.move],tag=p.slug;
 assert(c&&c.move===p.move&&c.solo===p.solo&&(p.move||p.solo),`${tag}: in the catalog with its move`);assert(['beginner','intermediate','advanced'].includes(c.level)&&SP.MOVE_GROUPS.some(g=>g.id===c.group),`${tag}: level and group`);
 assert.equal(p.path,`${SP.MOVES_HUB_PATH}/${p.slug}`,`${tag}: path`);
 assert(spec&&spec.steps&&spec.steps.length>=5,`${tag}: the move has >= 5 steps in lib/graphics/skillMoves.ts`);
 assert(new Set(spec.steps.map(s=>s.name)).size===spec.steps.length,`${tag}: step names unique`);
 // titles and descriptions: unique, within the caps (the meta's fitted title <= 70, description 70-160; Spanish <= 60, 70-155 as tests/es-pages.cjs)
 const meta=EnPage.generateMetadata({params:{slug:p.slug}}),t=typeof meta.title==='string'?meta.title:meta.title.absolute;
 assert(t.length<=70&&meta.description.length>=70&&meta.description.length<=160,`${tag}: title ${t.length}, description ${meta.description.length}`);
 assert(!titles.has(t)&&!descs.has(meta.description),`${tag}: unique title and description`);titles.add(t);descs.add(meta.description);
 // >= 450 words of its own (the page's own fields, not the template), and >= 180 different words
 const own=words(ownText(p)),own2=[...own,...words(spec.steps.map(s=>s.say).join(' '))];
 if(process.env.VERBOSE)console.log(tag,own2.length,new Set(own2).size);assert(own2.length>=450,`${tag}: ${own2.length} words of its own (>= 450)`);assert(new Set(own2).size>=180,`${tag}: ${new Set(own2).size} different words`);
 // history is sourced
 if(p.history.length)assert(p.sources.length>=1&&p.sources.every(s=>/^https:\/\//.test(s.url)&&s.name),`${tag}: every history claim has a source`);
 // stills from the viewer: one per step, the poster and the hub card, small WebP
 for(const f of [...spec.steps.map((_,i)=>`step-${i+1}`),'poster','card']){const file=path.join(root,'public/moves',p.slug,f+'.webp');
  assert(fs.existsSync(file),`${tag}: ${f}.webp exists`);const b=fs.readFileSync(file);assert(b.slice(8,12).toString()==='WEBP'&&b.length<120e3,`${tag}: ${f}.webp is a small WebP`);}
 assert.equal(p.poster.src,`/moves/${p.slug}/poster.webp`);
 // the drill picture is drawn from data
 assert(p.drill.map.labels.length>0&&p.drill.map.paths.some(x=>x.kind==='move'),`${tag}: drill map with the move's path`);
 // rendered English page: H1, the side nav (Back to the hub), the viewer block, steps with their stills, the robots state
 const html=render(React.createElement(V.MovePageView,{slug:p.slug,lang:'en'}));
 assert(html.includes(`<h1`)&&html.includes(p.h1),`${tag}: H1`);
 assert(html.includes(`href="${SP.MOVES_HUB_PATH}"`)&&/All skill moves/.test(html)&&html.includes('href="#steps"'),`${tag}: side nav with Back to the hub and the page's sections`);
 assert(html.includes('data-move-3d="poster"')&&spec.steps.every((_,i)=>html.includes(`/moves/${p.slug}/step-${i+1}.webp`)),`${tag}: viewer block and every step still`);
 assert(ldOf(html).some(x=>[].concat(x['@type']).includes('LearningResource')),`${tag}: Article / LearningResource JSON-LD`);
 assert(html.includes('id="more-moves"'),`${tag}: more moves at the end`);
 // the Spanish twin
 const e=ES.MOVE_PAGES_ES[p.slug];assert(e,`${tag}: a Spanish record`);assert.equal(e.steps.length,spec.steps.length,`${tag}: Spanish steps one for one`);
 assert.equal(e.drill.labels.length,p.drill.map.labels.length,`${tag}: Spanish drill labels one for one`);
 assert(EP.hasEs(p.path)&&EP.ES_MOVE_SLUGS.includes(p.slug),`${tag}: listed in lib/i18n/esPaths.ts`);
 const r=routes.esRoute(p.path);assert(r,`${tag}: Spanish route`);const em=r.meta(),eh=render(r.render());
 assert(em.title.absolute.length<=60&&em.description.length>=70&&em.description.length<=155,`${tag}: Spanish title ${em.title.absolute.length}, description ${em.description.length}`);
 assert.deepEqual(em.alternates.languages,meta.alternates.languages,`${tag}: the same hreflang pair on both`);assert.equal(meta.alternates.languages.es,`/es${p.path}`);
 assert(eh.includes(e.h1)&&eh.includes(`href="/es${SP.MOVES_HUB_PATH}"`)&&eh.includes('Todos los movimientos'),`${tag}: Spanish page with its side nav`);
 assert(!/\b(the|and|with|your)\b/.test(e.steps.map(s=>s.say).join(' ')+e.answer),`${tag}: Spanish words are Spanish`);
 // robots follow the switch, on both languages
 assert.deepEqual(meta.robots,PUB.moveRobots(p.slug),`${tag}: EN robots from the switch`);assert.deepEqual(em.robots,PUB.moveRobots(p.slug),`${tag}: ES robots from the switch`);
 assert(!/…$/.test(meta.title.absolute??meta.title)&&!/…$/.test(meta.description)&&!/…$/.test(em.title.absolute)&&!/…$/.test(em.description),`${tag}: titles and descriptions fit without a clip (Dec 4 2026)`);
}
assert.deepEqual([...EP.ES_MOVE_SLUGS].sort(),SP.MOVE_PAGES.map(p=>p.slug).filter(s=>ES.MOVE_PAGES_ES[s]).sort(),'ES_MOVE_SLUGS = the pages with a Spanish record');
// the catalog: unique slugs, moves exist, rig moves have no move id, pages only for keyframed moves
assert.equal(new Set(SP.MOVE_CATALOG.map(c=>c.slug)).size,SP.MOVE_CATALOG.length,'catalog slugs unique');
for(const c of SP.MOVE_CATALOG){assert(c.solo?!!SOLO.SOLO_SKILLS[c.solo]&&c.move===null:c.trick?!!FT.trickById(c.trick)&&c.status!=='built':c.move===null?c.status==='rig':!!SM.SKILL_MOVES[c.move],`${c.slug}: a keyframed move, a solo skill, an existing freestyle trick, or flagged as rig work`);
 for(const b of c.badges||[])assert(SP.MOVE_BADGES[b],`${c.slug}: badge ${b} exists`);
 if(c.status==='built'&&!c.solo)assert(SM.SKILL_MOVES[c.move].defender?.keys.length,`${c.slug}: a built move has a ghost defender track (skillMoves.ts DEFENDERS)`);assert(c.use[0].length<=70&&c.use[1].length<=80,`${c.slug}: one-line "use it when"`);}
// solo ball skills (air-ball foundation): no defender on the page data, badges from the catalog on the page and the hub card
{const solo=SP.MOVE_PAGES.filter(p=>p.solo);assert(solo.length>=2,'at least the keep-ups and the flick-up pages');
 for(const p of solo){assert.equal(p.move,null,`${p.slug}: a solo page has no keyframed move (so no defender track)`);
  const html=render(React.createElement(V.MovePageView,{slug:p.slug,lang:'en'})),c=SP.catalogMove(p.slug);
  assert(html.includes('data-move-badges=""')&&html.includes(`data-level="${c.level}"`),`${p.slug}: the level badge on the page`);
  for(const b of c.badges||[])assert(html.includes(`data-badge="${b}"`)&&html.includes(SP.MOVE_BADGES[b].en),`${p.slug}: badge ${b} on the page`);}
 const atw=render(React.createElement(V.MovePageView,{slug:'around-the-world',lang:'es'}));assert(atw.includes('data-badge="soft"')&&atw.includes(SP.MOVE_BADGES.soft.es),'around the world: the soft-surface badge in Spanish');
 // the age badge is supported (no heading page is built yet): it renders from data in both languages, long and short
 const age=render(React.createElement(V.MoveBadges,{level:'intermediate',badges:['age11','soft'],lang:'en'})),ageEs=render(React.createElement(V.MoveBadges,{level:'intermediate',badges:['age11'],lang:'es',short:true}));
 assert(age.includes('data-badge="age11"')&&age.includes('Age 11+')&&age.includes('grass or a soft surface')&&ageEs.includes('Desde 11 años'),'badges: age 11+ and soft surface render from data');
 assert(!SP.MOVE_PAGES.some(p=>(SP.catalogMove(p.slug).badges||[]).includes('age11')),'no heading page is built in this session');
 // the hub's ladders: Juggling and Flick-ups, each a numbered start-here list in catalog order, both languages
 const hub=render(React.createElement(V.MovesHubView,{lang:'en'})),hubEs=render(React.createElement(V.MovesHubView,{lang:'es'}));
 // Dec 5 2026: the ladders show only when their moves are listed (public); while hidden, the hub has no juggling / flick-up group
 if(!SP.listedMoves().some(c=>c.group==='juggling'||c.group==='flickups'))assert(!hub.includes('data-move-ladder=')&&!hub.includes('id="juggling"'),'hub: no hidden ladder');
 else{for(const g of ['juggling','flickups'].filter(g=>SP.listedMoves().some(c=>c.group===g))/* push 17: juggling public, flick-ups still hidden */){const order=SP.listedMoves().filter(c=>c.group===g).map(c=>c.slug),m=hub.match(new RegExp(`data-move-ladder="${g}">(.*?)</ol>`,'s'));
  assert(m&&order.length>=1,`hub: the ${g} ladder`);const at=order.map(s=>m[1].indexOf(`/learn/soccer-skill-moves/${s}"`));assert(at.every((x,i)=>x>=0&&(i===0||x>at[i-1])),`hub: the ${g} ladder lists its built moves in catalog order`);}
 {const fl=SP.listedMoves().some(c=>c.group==='flickups');/* push 17: juggling public, flick-ups hidden */assert(hub.includes('id="juggling"')&&hub.includes('href="#juggling"')&&hubEs.includes('Dominadas')&&(fl?hub.includes('id="flickups"')&&hubEs.includes('Levantadas'):!hub.includes('id="flickups"')),'hub: the listed ladder groups, in the side nav, in Spanish too');}
 assert(hub.includes('data-badge="soft"')&&hub.includes('Grass first'),'hub: the short badge on the card');}
 const ladder=SP.MOVE_CATALOG.filter(c=>c.group==='juggling').map(c=>c.slug);assert.deepEqual(ladder.slice(0,4),['bounce-juggling','laces-keep-ups','alternating-keep-ups','thigh-keep-ups'],'catalog: the juggling ladder order');
 assert.equal(SP.MOVE_CATALOG.find(c=>c.group==='flickups').slug,'toe-flick-up','catalog: the flick-up ladder starts with the toe flick');}
// the hub: only built moves, both languages, side nav, filters as anchors
{const html=render(React.createElement(V.MovesHubView,{lang:'en'})),built=SP.listedMoves();
 assert.equal((html.match(/data-move-card=""/g)||[]).length,built.length,'hub: one card per listed move, no coming-soon cards');
 // Dec 5 2026: once a move is public the hub lists ONLY the public moves (no link to a hidden page)
 if(PUB.hubPublic()&&!PUB.SKILL_MOVES_PUBLIC)for(const c of SP.builtMoves().filter(c=>!PUB.movePublic(c.slug)))assert(!html.includes(`/learn/soccer-skill-moves/${c.slug}"`),`hub: no link to hidden ${c.slug}`);
 for(const c of SP.MOVE_CATALOG.filter(c=>!SP.movePageBySlug(c.slug)))assert(!html.includes(`/learn/soccer-skill-moves/${c.slug}"`),`hub: no card for unbuilt ${c.slug}`);
 assert(html.includes(`href="/library"`)&&html.includes('href="#start-here"')&&html.includes('href="#level-beginner"')&&html.includes('id="level-beginner"'),'hub: side nav, start here, level anchors');
 assert(html.includes(`/moves/${built[0].slug}/card.webp`)&&!/<canvas/.test(html),'hub: stills, no 3D');
 assert(html.includes('href="/play"'),'hub: into the game');
 const dt=fs.existsSync(path.join(root,'app/(site)/learn/soccer-terms/types-of-dribbling/page.tsx'));assert.equal(html.includes('/learn/soccer-terms/types-of-dribbling'),dt,'hub: types-of-dribbling linked only when it exists');
 const r=routes.esRoute(SP.MOVES_HUB_PATH),eh=render(r.render()),em=r.meta();assert(eh.includes('Movimientos de fútbol para niños')&&em.title.absolute.length<=60&&em.description.length<=155,'hub: Spanish');
 assert.deepEqual(EnHub.metadata.robots,PUB.hubRobots(),'hub: EN robots');assert.deepEqual(em.robots,PUB.hubRobots(),'hub: ES robots');assert(!/…$/.test(EnHub.metadata.title.absolute??EnHub.metadata.title)&&!/…$/.test(EnHub.metadata.description)&&!/…$/.test(em.description),'hub: no clip');
 assert.deepEqual(em.alternates.languages,EnHub.metadata.alternates.languages,'hub: hreflang pair');}
// the Library entry: a section with the count from the data, footer, rail, search
{const s=lib.librarySections().find(x=>x.href===SP.MOVES_HUB_PATH);assert(s&&s.id==='skill-moves',`Library: the Skill moves section`);
 assert.equal(lib.LIBRARY_COUNTS[SP.MOVES_HUB_PATH],SP.listedMoves().length,'Library: count from the listed pages');
 assert(s.examples.every(x=>SP.moveLinkOk(x.href.split('#')[0])),'Library: examples link listed moves only');assert(s.examples.length>=3,'Library: examples');
 assert(L('lib/site/railNav.ts').RAIL_ORDER.includes(SP.MOVES_HUB_PATH),'Library side nav order');
 {const ix=search.buildSearchIndex().filter(x=>x.t==='Move').map(x=>x.p);assert.deepEqual(ix.sort(),SP.listedMoves().map(c=>SP.movePath(c.slug)).sort(),'search: the listed move pages only');}}
// indexing switch: current state, and both states through the same functions the sitemap and robots use
{const sm=sitemaps.sitemapEntries().map(x=>x.url),site=paths.sitePaths().map(x=>x.path);
 for(const p of SP.MOVE_SITE_PATHS){
  const pub=PUB.movePathPublic(p);
  assert.equal(site.includes(p),pub,`${p}: in sitePaths only when public`);
  assert.equal(sm.includes(seo.abs(p)),pub,`${p}: EN sitemap entry only when public`);assert.equal(sm.includes(seo.abs(EP.toEs(p))),pub,`${p}: ES sitemap entry only when public`);
  assert.equal(paths.NOINDEX_PATHS.includes(p),!pub,`${p}: in the noindex list only when not public`);}
 assert.deepEqual(PUB.movesRobots(false),{index:false,follow:true});assert.deepEqual(PUB.movesRobots(true),{index:true,follow:true});
 assert.deepEqual(paths.movePathsFor(false),[]);assert.deepEqual(paths.movePathsFor(true).map(x=>x.path),[...SP.MOVE_SITE_PATHS]);
 assert(paths.movePathsFor(true).every(x=>x.lastmod===PUB.SKILL_MOVES_UPDATED),'public: lastmod from the library date');
 assert.deepEqual(paths.noindexMovePaths(true),[]);assert.deepEqual([...paths.noindexMovePaths(false)],[...SP.MOVE_SITE_PATHS]);
 for(const p of SP.MOVE_PAGES)assert.equal(sitemaps.familyOf(p.path),'moves',`${p.slug}: sitemap family moves`);
 // per-move switch (Dec 4 2026): one public slug opens that page and the hub only
 {const one={all:false,slugs:['inside-cut']},ic=SP.movePath('inside-cut');
  assert.deepEqual(paths.movePathsFor(one).map(x=>x.path),[SP.MOVES_HUB_PATH,ic],'one public move: hub + that move in the sitemap rows');
  assert.deepEqual([...paths.noindexMovePaths(one)],SP.MOVE_SITE_PATHS.filter(p=>p!==SP.MOVES_HUB_PATH&&p!==ic),'one public move: the rest stay noindex');
  assert(PUB.movePublic('inside-cut',one)&&!PUB.movePublic('roulette',one)&&PUB.hubPublic(one)&&!PUB.hubPublic({all:false,slugs:[]}),'movePublic / hubPublic');
  assert.deepEqual(paths.movePathsFor({all:true,slugs:[]}).map(x=>x.path),[...SP.MOVE_SITE_PATHS],'all: everything');
  // Dec 5 2026 (owner: "just ship the skills move"): the five audited moves are public, every other move stays hidden
  const FIVE=['step-over','inside-cut','body-feint','outside-cut','croqueta','cruyff-turn','drag-back','scissors','roulette','fake-shot','laces-keep-ups','around-the-world','alternating-keep-ups','toe-bounce','thigh-keep-ups','foot-thigh-ladder','crossover','elastico','toe-stall'];/* the public set (name kept): push 16's five + push 17's ten */
  assert.deepEqual([...PUB.PUBLIC_MOVES].sort(),[...FIVE].sort(),'public: exactly the audited moves (audit-dec4f + dec4h; dec5d + dec5e)');
  assert(!PUB.SKILL_MOVES_PUBLIC,'the all-moves switch stays off');
  for(const p of SP.MOVE_PAGES)assert.deepEqual(PUB.moveRobots(p.slug),{index:FIVE.includes(p.slug),follow:true},`${p.slug}: ${FIVE.includes(p.slug)?'public':'hidden'} now`);
  assert.deepEqual(PUB.hubRobots(),{index:true,follow:true},'hub: public');
  // a public page links no hidden move (its own links, prev / next, "more like this")
  for(const slug of FIVE){const h=render(React.createElement(V.MovePageView,{slug,lang:'en'}))+render(React.createElement(V.MovePageView,{slug,lang:'es'}));
   for(const c of SP.builtMoves().filter(c=>!FIVE.includes(c.slug)))assert(!h.includes(`/learn/soccer-skill-moves/${c.slug}"`),`${slug}: links hidden ${c.slug}`);}}
 // one switch: the routes and sitemap read only the constant (no second flag)
 assert(/movePathsFor\(\)/.test(read('lib/site/paths.ts'))&&/robots:moveRobots\(p\.slug\)/.test(read('app/(site)/learn/soccer-skill-moves/[slug]/page.tsx'))&&/robots:moveRobots\(slug\)/.test(read('components/es/pages/MovesEs.tsx'))&&/robots:hubRobots\(\)/.test(read('components/es/pages/MovesEs.tsx')),'one switch drives robots and sitemaps');}
console.log(`skill-move-pages: ${SP.MOVE_PAGES.length} move page(s) of ${SP.MOVE_CATALOG.length} in the catalog, hub, Library entry, ES twins, indexing ${PUB.SKILL_MOVES_PUBLIC?"all public":`${PUB.PUBLIC_MOVES.length} public + hub, the rest noindex`} — all passed`);
