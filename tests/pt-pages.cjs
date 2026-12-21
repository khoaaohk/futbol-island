// pt-BR pilot (Dec 21 2026; docs/i18n/PT-PILOT.md, lib/i18n/ptPaths.ts, lib/i18n/pt/*): the Brazilian Portuguese pages, checked the way
// tests/es-pages.cjs checks the Spanish ones:
//  1. Structure: every pt record is an English page's slug, arrays 1:1 with English, age labels and coach's-note mistakes 1:1, the
//     positions hub 1:1; every PT_PAGES path is an English sitemap page and renders.
//  2. SEO: titles <= 60 and descriptions 70-155 characters, unique (and not the Spanish twin's), no "3D" in titles, descriptions or
//     headings; self canonical; hreflang en / es / pt-BR / x-default on the pt page = on the English page = on the Spanish twin
//     (reciprocal, both ways); Open Graph pt_BR; JSON-LD inLanguage pt-BR; FAQPage = the questions shown; breadcrumbs stay in pt
//     or go to an English hub; every pt page in a pt-* family sitemap, listed in the sitemap index.
//  3. Words: no banned word (lib/i18n/pt-glossary.ts PT_BANNED: European Portuguese and Spanish leftovers), no English left on the page.
//  4. Facts parity: every number in an English answer, extra table / steps and game-size rows appears in its pt twin.
//  5. Document shell: <html lang="pt-BR">; /pt prerenders nothing at build (on demand, like /es).
// usage: node tests/pt-pages.cjs
const assert=require('node:assert/strict');
const {root,L,read,render,ldOf}=require('./lib/tsLoad.cjs');process.chdir(root);
const pp=L('lib/i18n/ptPaths.ts'),ep=L('lib/i18n/esPaths.ts'),routes=L('components/pt/routes.tsx'),esRoutes=L('components/es/routes.tsx'),seo=L('lib/site/seo.ts'),gl=L('lib/i18n/pt-glossary.ts');
const paths=L('lib/site/paths.ts').sitePaths().map(p=>p.path);
// ---- 1. structure ----
const fam=[['lib/site/rules.ts','ruleBySlug','lib/i18n/pt/rules.ts','RULES_PT','PT_RULE_SLUGS','RULE_NOTES'],['lib/site/terms.ts','termBySlug','lib/i18n/pt/terms.ts','TERMS_PT','PT_TERM_SLUGS','TERM_NOTES'],
 ['lib/site/positions.ts','positionBySlug','lib/i18n/pt/positions.ts','POSITIONS_PT','PT_POSITION_SLUGS','POSITION_NOTES']];
const ARR=['scenes','refs','mixups','formats','faq','how','mistakes','withBall','withoutBall','habits'];
const notesEn=L('lib/site/notesGuides.ts');
const pairs=[];/* [english record, pt record] for the facts check */
for(const [enF,by,ptF,ptK,slugK,notesK] of fam){
 const pt=L(ptF)[ptK];assert.deepEqual(Object.keys(pt).sort(),[...pp[slugK]].sort(),`${ptK}: exactly the slugs in ptPaths ${slugK}`);
 for(const slug of pp[slugK]){const en=L(enF)[by](slug),x=pt[slug];assert(en,`${slug}: an English page`);pairs.push([en,x,slug]);
  for(const k of ARR)if(Array.isArray(en[k]))assert.equal((x[k]||[]).length,en[k].length,`${ptK}.${slug}.${k}: 1:1 with English`);
  if(en.extra){assert(x.extra,`${slug}: extra section`);assert.equal((x.extra.steps||[]).length,(en.extra.steps||[]).length,`${slug}: extra steps 1:1`);assert.equal((x.extra.rows||[]).length,(en.extra.rows||[]).length,`${slug}: extra rows 1:1`);
   (en.extra.rows||[]).forEach((r,i)=>assert.equal(x.extra.rows[i].length,r.length,`${slug}: extra row ${i} cells`));}
  else assert(!x.extra,`${slug}: no extra section in English`);
  const n=notesEn[notesK][slug];assert.deepEqual(x.notes.ages.map(a=>a[0]),n.ages.map(a=>a[0]),`${slug}: age labels kept`);assert.equal((x.notes.mistakes||[]).length,(n.mistakes||[]).length,`${slug}: notes.mistakes 1:1`);
  if(ptK==='POSITIONS_PT')assert(/^É ideal para /.test(x.suits),`${slug}: suits opens with “É ideal para”`);}
}
{const P=L('lib/site/positions.ts'),h=L('lib/i18n/pt/positions.ts').POSITIONS_HUB_PT;
 for(const k of ['lines','numbers','formats','faq'])assert.equal(h[k].length,P.POSITIONS_HUB[k].length,`POSITIONS_HUB_PT.${k}: 1:1`);assert.equal(h.numberRows.length,P.NUMBERS.length,'numberRows 1:1 with NUMBERS');}
{/* the size charts: tables / rows / cells, sections, FAQ 1:1 with English, and every English number in the pt chart */
 const S=L('lib/site/sizes.ts'),C=L('lib/i18n/pt/charts.ts').CHARTS_PT;assert.deepEqual(Object.keys(C).sort(),pp.PT_CHART_PAGES.map(p=>S.CHARTS.find(c=>c.path===p).slug).sort(),'CHARTS_PT = PT_CHART_PAGES');
 for(const [slug,x] of Object.entries(C)){const c=S.chartBySlug(slug);assert.equal(x.tables.length,c.tables.length,`${slug}: tables 1:1`);
  c.tables.forEach((t,i)=>{assert.equal(x.tables[i].rows.length,t.rows.length,`${slug}.${t.id}: rows 1:1`);assert.equal(x.tables[i].head.length,t.head.length,`${slug}.${t.id}: columns 1:1`);t.rows.forEach((r,j)=>assert.equal(x.tables[i].rows[j].length,r.length,`${slug}.${t.id}[${j}]: cells 1:1`));});
  assert.equal(x.sections.length,c.sections.length);c.sections.forEach((s,i)=>assert.equal(x.sections[i].items.length,s.items.length,`${slug}.${s.id}: items 1:1`));assert.equal(x.faq.length,c.faq.length,`${slug}: faq 1:1`);
  const ptText=JSON.stringify(x).replace(/(\d)\.(\d)/g,'$1,$2');for(const n of (JSON.stringify([c.tables.map(t=>t.rows),c.faq]).match(/\d+(?:\.\d+)?/g)||[]))assert(ptText.includes(n.replace('.',','))||ptText.includes(n),`${slug}: the English number ${n} is missing from the pt chart`);}}
for(const p of pp.PT_PAGES){assert(paths.includes(p),`${p}: a pt page must have an English sitemap page`);assert(ep.hasEs(p),`${p}: the pilot only translates pages that have a Spanish twin (hreflang set)`);}
// ---- 4. facts parity ----
const nums=s=>(String(s).match(/\d+(?:[.,]\d+)?/g)||[]).map(n=>n.replace('.',','));
const textOf=x=>JSON.stringify(x),miss=[];
for(const [en,x,slug] of pairs){
 const ptText=textOf([x.answer,x.extra,x.formats,x.faq,x.how,x.small,x.numberLine,x.refs,x.mixups,x.scenes,x.scene]);
 for(const [what,src] of [['answer',en.answer],['extra',en.extra&&[en.extra.rows,en.extra.steps,en.extra.note]],['formats',en.formats]]){
  for(const n of nums(textOf(src||'')))if(!ptText.includes(n))miss.push(`${slug} ${what}: ${n}`);}
}
assert.deepEqual(miss,[],'numbers in the English page missing from its pt twin');
// ---- 2 + 3. every pt page ----
const STOP=/\b(the|and|with|your|you|when|which|this|that|player|players|ball|kick|team|from|have)\b/i;
const strings=(x,out=[])=>{if(typeof x==='string')out.push(x);else if(Array.isArray(x))x.forEach(y=>strings(y,out));else if(x&&typeof x==='object')Object.values(x).forEach(y=>strings(y,out));return out;};
const ALLOWED=/U\.S\. Soccer|US Youth Soccer|build-out line|Laws of the Game|Futbol Island|yellow card|red card|sending-off|booking|own goal|soccer|“[A-Z][^”]*” \([^)]*\)|\(em inglês\)|English/g;
for(const f of ['lib/i18n/pt/charts.ts','lib/i18n/pt/rules.ts','lib/i18n/pt/terms.ts','lib/i18n/pt/positions.ts','lib/i18n/pt/ui.ts'])for(const s of strings(L(f))){
 if(s==='U13 and up'||/^U\d+$/.test(s)||/^\/[\w\/#-]*$/.test(s))continue;
 for(const re of gl.PT_BANNED)assert(!re.test(s),`${f}: banned word ${re} in “${s.slice(0,80)}”`);
 assert(!STOP.test(s.replace(ALLOWED,'')),`${f}: English left? “${s.slice(0,120)}”`);
}
const titles=new Set(),descs=new Set(),h1s=new Set();
for(const enPath of pp.PT_PAGES){
 const r=routes.ptRoute(enPath);assert(r,`${enPath}: a pt route`);const m=r.meta(),ptPath=pp.toPt(enPath);
 const title=m.title.absolute;assert(title.length<=60,`${ptPath}: title ${title.length} > 60: ${title}`);
 assert(m.description.length>=70&&m.description.length<=155,`${ptPath}: description ${m.description.length} chars`);
 assert(!/\b3D\b/i.test(title+' '+m.description),`${ptPath}: no "3D" in title / description`);
 assert(!titles.has(title),`${ptPath}: duplicate title`);titles.add(title);assert(!descs.has(m.description),`${ptPath}: duplicate description`);descs.add(m.description);
 assert.equal(m.alternates.canonical,ptPath,`${ptPath}: self canonical`);
 const want={en:enPath,es:ep.toEs(enPath),'pt-BR':ptPath,'x-default':enPath};
 assert.deepEqual(m.alternates.languages,want,`${ptPath}: hreflang set en / es / pt-BR / x-default`);
 assert.equal(m.openGraph.locale,'pt_BR');assert.equal(m.openGraph.url,ptPath);
 const enMeta=seo.pageMeta('X','A description that is long enough to be kept exactly as it is, for this test only.',enPath);
 assert.deepEqual(enMeta.alternates.languages,want,`${enPath}: the English page names the pt page (reciprocal)`);
 const es=esRoutes.esRoute(enPath);assert(es,`${enPath}: the Spanish twin`);const em=es.meta();
 assert.deepEqual(em.alternates.languages,want,`${ep.toEs(enPath)}: the Spanish twin names the pt page (reciprocal)`);
 assert.notEqual(em.title.absolute,title,`${ptPath}: not the Spanish title`);
 const html=render(r.render());
 const h1=/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1];assert(h1,`${ptPath}: an h1`);assert(!h1s.has(h1),`${ptPath}: duplicate h1`);h1s.add(h1);
 for(const h of html.match(/<h[1-3][^>]*>[\s\S]*?<\/h[1-3]>/g)||[])assert(!/\b3D\b/.test(h.replace(/<[^>]+>/g,'')),`${ptPath}: "3D" in a heading`);
 assert(/data-answer=""/.test(html),`${ptPath}: answer-first lead`);
 for(const ld of ldOf(html)){
  if('inLanguage' in ld)assert.equal(ld.inLanguage,'pt-BR',`${ptPath}: JSON-LD ${ld['@type']} inLanguage pt-BR`);
  assert(!/"inLanguage":"(en|es)"/.test(JSON.stringify(ld)),`${ptPath}: no nested inLanguage en / es`);
  if(ld['@type']==='FAQPage'){assert(ld.mainEntity.length>0);for(const q of ld.mainEntity)assert(html.includes(q.name.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')),`${ptPath}: FAQ "${q.name}" is shown`);}
  if(ld['@type']==='BreadcrumbList'){const items=ld.itemListElement.map(c=>c.item.replace('https://futbolisland.app',''));assert.equal(items[items.length-1],ptPath,`${ptPath}: breadcrumb ends on the page`);}
 }
 const text=html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,' ').replace(/<[^>]+>/g,' ').replace(/&[a-z#0-9]+;/g,' ').replace(/\S*futbolisland\.app\S*/g,' ').replace(ALLOWED,'');
 const hits=text.match(new RegExp(STOP.source,'gi'))||[];assert(hits.length===0,`${ptPath}: English words on the page: ${[...new Set(hits)].join(', ')}`);
 for(const re of gl.PT_BANNED)assert(!re.test(text),`${ptPath}: banned word ${re}`);
}
// sitemap: every pt page in a pt-* family sitemap, the index lists those families, both language entries share one hreflang set
{const S=L('lib/site/sitemaps.ts'),sm=S.sitemapEntries(),byUrl=new Map(sm.map(x=>[x.url,x]));
 for(const p of pp.PT_PAGES){const t=byUrl.get(seo.abs(pp.toPt(p))),n=byUrl.get(seo.abs(p)),e=byUrl.get(seo.abs(ep.toEs(p)));assert(t&&n&&e,`${p}: en, es and pt in the sitemap`);
  assert.deepEqual(t.alternates,n.alternates,`${p}: pt and en sitemap entries share the hreflang set`);assert.deepEqual(e.alternates,n.alternates,`${p}: es too`);
  assert.equal(t.alternates.languages['pt-BR'],seo.abs(pp.toPt(p)));assert.equal(t.lastModified,n.lastModified,`${p}: pt lastmod = the English page's`);
  assert(/^pt-/.test(S.familyOf(pp.toPt(p))),`${p}: a pt-* family`);}
 const fams=S.sitemapFamilies().map(f=>f.family).filter(f=>f.startsWith('pt-'));assert(fams.length>=3,`pt families: ${fams}`);
 const idx=S.sitemapIndexXml();for(const f of fams)assert(idx.includes(`/sitemaps/${f}.xml`),`the sitemap index lists ${f}`);
 assert(S.familySitemapXml(fams[0]).includes('hreflang="pt-BR"'),'a pt sitemap carries hreflang pt-BR');
 assert.equal(sm.filter(x=>/\/pt\//.test(x.url)).length,pp.PT_PAGES.length,'exactly the pt pages in the sitemaps');}
// ---- 5. document shell and build cost ----
assert.match(read('app/pt/layout.tsx'),/<HtmlShell lang="pt-BR">/,'pt pages: <html lang="pt-BR">');
const page=read('app/pt/[[...path]]/page.tsx');
assert.match(page,/export const generateStaticParams=\(\)=>\[\]/,'/pt prerenders nothing at build time');assert.match(page,/export const dynamicParams=true/,'and renders on demand');
assert.equal(routes.ptRoute('/learn/soccer-rules/throw-in'),null,'a page outside the pilot is not a pt page');
console.log(`PASS pt pages: ${pp.PT_PAGES.length} pt-BR pages (positions ${pp.PT_POSITION_SLUGS.length + 1}, rules ${pp.PT_RULE_SLUGS.length}, terms ${pp.PT_TERM_SLUGS.length}, size charts ${pp.PT_CHART_PAGES.length})`);
