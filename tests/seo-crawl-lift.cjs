// Crawl lift (SEO, Dec 1 2026; lib/site/crawlLift.ts + lib/site/mesh.ts liftPlan/liftLinks/withMesh):
//  1. the 108 English "Discovered - not indexed" pages are sitemap pages with a lastmod; no fish or lesson is lifted;
//  2. every lifted page is linked from at least LIFT_PER_TARGET strong pages (lift links plus the strong pages' own mesh links);
//  3. no strong page carries more than LIFT_PER_SOURCE lift links; every source is a strong page that renders withMesh;
//  4. withMesh puts the lift links first (group crawl-lift), with words, no duplicate of a link the page already has; the Spanish
//     page links Spanish twins only, with Spanish words.
// usage: node tests/seo-crawl-lift.cjs
const assert=require('node:assert/strict');const {L}=require('./lib/tsLoad.cjs');
const mesh=L('lib/site/mesh.ts'),cl=L('lib/site/crawlLift.ts'),paths=L('lib/site/paths.ts'),ep=L('lib/i18n/esPaths.ts');
const lm=new Map(paths.sitePaths().map(p=>[p.path,p.lastmod]));
assert.equal(cl.CRAWL_DISCOVERED_EN.length,108,'108 pages');assert.equal(new Set(cl.CRAWL_DISCOVERED_EN).size,108,'none twice');
/* Dec 4 2026 (owner-delegated decision C): the 28 fish in the report are now noindex and out of the sitemap (lib/site/fish.ts
   NOINDEX_FISH_DEC4); they were never lifted. Every other page in the report stays a sitemap page with a lastmod. */
const noFish=new Set(paths.NOINDEX_FISH_PATHS);
for(const t of cl.CRAWL_DISCOVERED_EN)if(noFish.has(t))assert(!lm.has(t),`${t}: noindex fish, out of the sitemap`);else assert(/^\d{4}-\d{2}-\d{2}/.test(lm.get(t)||''),`${t}: in the sitemap with a lastmod`);
assert.equal(cl.CRAWL_DISCOVERED_EN.filter(t=>noFish.has(t)).length,28,'the 28 noindexed fish of the report');
const plan=mesh.liftPlan(),inn=new Map();
for(const [s,ts] of plan){assert(cl.STRONG_PAGES.includes(s),`${s}: a strong page`);assert(ts.length<=cl.LIFT_PER_SOURCE,`${s}: at most ${cl.LIFT_PER_SOURCE}`);
 for(const t of ts){assert(!cl.LIFT_SKIP(t),`${t}: not lifted`);inn.set(t,(inn.get(t)??0)+1);}}
const lifted=cl.CRAWL_DISCOVERED_EN.filter(t=>!cl.LIFT_SKIP(t));
for(const t of lifted){const own=cl.STRONG_PAGES.filter(s=>mesh.meshLinks(s).some(l=>l.path===t)).length;
 assert((inn.get(t)??0)+own>=cl.LIFT_PER_TARGET,`${t}: ${(inn.get(t)??0)+own} strong pages link it`);}
let n=0;for(const s of plan.keys()){
 const g=mesh.withMesh([{id:'related',links:[]}],s);assert.equal(g[g.length-1].id,'crawl-lift',`${s}: lift appended last`);
 assert(g[g.length-1].links.every(l=>l.name&&l.name.length>3&&!/read more|click here/i.test(l.name)),`${s}: descriptive words`);
 const all=g.flatMap(x=>x.links.map(l=>l.path));assert.equal(new Set(all).size,all.length,`${s}: no link twice`);n+=g[g.length-1].links.length;
 if(ep.hasEs(s)){const es=mesh.withMesh([{id:'related',links:[]}],ep.toEs(s),'es').find(x=>x.id==='crawl-lift');
  if(es)assert(es.links.every(l=>l.path.startsWith('/es/')&&ep.hasEs(ep.toEn(l.path))&&l.name),`${s}: Spanish twins only`);}}
console.log(`seo-crawl-lift: ${lifted.length} pages lifted with ${n} links from ${plan.size} strong pages — ok`);
