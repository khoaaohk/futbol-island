// AI assistants as a source of visits (strategy part 5, Dec 1 2026; report: ~/Desktop/SEO/Futbol SEO AI assistants Dec 1.md).
// Data-level and fast (no build, no server). Checks:
//  1. robots.txt allows every documented SEARCH / CITATION / USER-FETCH agent (OpenAI OAI-SearchBot + ChatGPT-User, Bingbot,
//     PerplexityBot + Perplexity-User, Googlebot, Anthropic Claude-SearchBot + Claude-User, Applebot) and `*`; none of them is
//     shut out of a public section. Training-crawler policy (GPTBot, ClaudeBot, Google-Extended, Applebot-Extended, CCBot) is
//     the owner's decision: this test only records that the list is unchanged, it does not ask for either answer.
//  2. Answer-first leads on the pages this job changed: the first sentence names the page's subject, says soccer / futsal /
//     football (or fútbol), is at most 45 words and does not open with a word that needs context (It, This, These, Here).
//  3. llms.txt links only pages that are in the sitemap (EN sitePaths + ES_PAGES) or served files.
//  4. Organization JSON-LD: one @id, the real logo file, sameAs only from the verified list; /about and / both carry it.
//  5. AI / search arrival counters name Spanish landing pages too, and every key reads back to its path.
//  6. None of the pages changed here is protected (lib/site/protectedPages.ts + the Desktop list's extra paths).
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..');
const read=rel=>fs.readFileSync(path.join(root,rel),'utf8');
const SITE='https://futbolisland.app';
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
let n=0;const ok=(c,m)=>{n++;assert(c,m);};

// ---- 1. robots ----------------------------------------------------------------------------------------------------------------
const robots=L('app/robots.ts').default();
const SEARCH_AGENTS=['OAI-SearchBot','ChatGPT-User','Bingbot','PerplexityBot','Perplexity-User','Googlebot','Claude-SearchBot','Claude-User','Applebot','*'];
const TRAINING_AGENTS=['GPTBot','ClaudeBot','Google-Extended','Applebot-Extended','CCBot'];// owner's decision; all allowed on Dec 1 2026
const rule=ua=>robots.rules.find(r=>r.userAgent===ua);
for(const ua of SEARCH_AGENTS){const r=rule(ua);ok(r,`robots.txt names ${ua}`);ok(r.allow==='/',`${ua}: Allow: /`);
 const dis=[].concat(r.disallow||[]);ok(!dis.includes('/'),`${ua}: not shut out`);
 for(const pub of ['/learn','/tools','/games','/books','/es','/library','/play','/about','/llms.txt'])ok(!dis.some(d=>pub===d||pub.startsWith(d+'/')),`${ua}: ${pub} is open`);}
for(const ua of TRAINING_AGENTS)ok(rule(ua)&&rule(ua).allow==='/',`${ua}: unchanged (allowed): any change is the owner's call`);
ok([].concat(robots.sitemap).includes(SITE+'/sitemap.xml'),'robots.txt names the sitemap');

// ---- 2. answer-first leads --------------------------------------------------------------------------------------------------
const first=s=>s.replace(/\s+/g,' ').trim().split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡0-9“])/)[0];
const words=s=>s.split(' ').filter(Boolean).length;
const lead=(where,text,subject)=>{ok(typeof text==="string",`${where}: has a lead`);const f=first(text);
 ok(words(f)<=45,`${where}: first sentence is ${words(f)} words (<= 45): ${f}`);
 ok(/soccer|futsal|football|fútbol/i.test(f),`${where}: first sentence says soccer / futsal / football: ${f}`);
 ok(!/^(It|This|These|Here|Esto|Este|Aquí)\b/.test(f),`${where}: first sentence stands alone: ${f}`);
 ok(f.toLowerCase().includes(subject.toLowerCase()),`${where}: first sentence names "${subject}": ${f}`);};
const reg=L('lib/site/tools/registry.ts'),WORDS=[...L('lib/site/tools/newTools.ts').NEW_TOOLS_EN,...L('lib/site/tools/moreTools.ts').MORE_TOOLS_EN];
const tool=p=>[...reg.LINEUP_PAGES,...reg.PLANNER_PAGES].find(t=>t.path===p)||WORDS.find(w=>'/tools/'+w.slug===p);
const EN_TOOLS={/* Dec 1 2026: /tools/soccer-lineup-builder is protected (AI landing page, 8 sessions): its live lead stays */'/tools/7v7-lineup-builder':'7v7 soccer lineup builder','/tools/8v8-lineup-builder':'8v8 soccer lineup builder',
 '/tools/9v9-lineup-builder':'9v9 soccer lineup builder','/tools/futsal-lineup-builder':'futsal lineup builder','/tools/7v7-substitution-rotation':'7v7 substitution rotation',
 '/tools/9v9-substitution-rotation':'9v9 substitution rotation','/tools/soccer-match-timer':'soccer match timer','/tools/soccer-tournament-schedule-maker':'soccer tournament schedule maker',
 '/tools/soccer-team-name-generator':'soccer team name generator','/tools/soccer-practice-plan-generator':'soccer practice plan generator',
 '/tools/youth-soccer-field-size-guide':'youth soccer field size guide','/tools/youth-soccer-stats-tracker':'youth soccer stats tracker'};
for(const [p,subj] of Object.entries(EN_TOOLS)){const t=tool(p);ok(t,`${p} is a tool page`);lead(p,t.lead,subj);}
const esT=L('lib/i18n/es/tools.ts'),esN=L('lib/i18n/es/newTools.ts'),esM=L('lib/i18n/es/moreTools.ts');
const ES_TOOLS=[/* rc-dark Dec 1 (coordinator): /es/tools/soccer-lineup-builder is protected too: its live lead stays (checked by seo-protected-pages) */['7v7-lineup-builder',esT.LINEUP_PAGES_ES,'creador de alineaciones de fútbol 7v7'],
 ['8v8-lineup-builder',esT.LINEUP_PAGES_ES,'creador de alineaciones de fútbol 8'],['9v9-lineup-builder',esT.LINEUP_PAGES_ES,'creador de alineaciones de fútbol 9v9'],
 ['7v7-substitution-rotation',esT.PLANNER_PAGES_ES,'rotación de cambios de fútbol 7v7'],['9v9-substitution-rotation',esT.PLANNER_PAGES_ES,'rotación de cambios de fútbol 9v9']];
for(const [slug,set,subj] of ES_TOOLS){const t=set[slug];ok(t&&t.lead,`ES ${slug}: has a lead`);lead(`/es/tools/${slug}`,t.lead,subj);}
for(const [w,subj] of [[esN.TIMER_ES,'reloj y marcador de fútbol'],[esN.SCHEDULE_ES,'creador de calendarios de torneos de fútbol'],[esM.TEAM_NAMES_ES,'generador de nombres de equipos de fútbol'],
 [esM.PRACTICE_PLAN_ES,'generador de planes de entrenamiento de fútbol'],[esM.FIELD_ES,'arco de fútbol para niños'/* Dec 27 2026: the page answers its searches (goal sizes) first; was 'guía de medidas de canchas de fútbol infantil' */],[esM.STATS_ES,'registro de estadísticas de fútbol infantil']])
 lead(`/es/tools/${w.slug}`,w.lead,subj);
const hubs=L('lib/site/hubs.ts');
for(const [slug,subj] of [['football-rules-for-kids','Football rules for kids'],['soccer-quiz-for-kids','soccer quiz for kids'/* Dec 27 2026: one quiz to play on the page; was 'soccer quizzes for kids' */],['passing-and-support','Passing and support for kids'],['futsal-for-kids','futsal lessons for kids'],['7v7-9v9-11v11','7v7, 9v9 and 11v11 lessons']])
 {const h=hubs.hubBySlug(slug);lead(h.path,h.lead,subj);ok(h.lead.includes(hubs.DEFINITION),`${h.path}: still says what Futbol Island is`);}
const esH=L('lib/i18n/es/hubs.ts').ES_LESSON_HUBS();
for(const [i,subj] of [[0,'reglas del fútbol para niños'],[1,'trivia de fútbol para niños'/* Dec 27 2026: "pruebas" also means try-outs */],[2,'pase y el apoyo para niños'],[3,'lecciones de futsal para niños'],[4,'lecciones de 7v7, 9v9 y 11v11']])
 lead(`ES hub ${i}`,esH[i].lead,subj);
const quizzes=L('lib/site/quizzes.ts').QUIZZES;
for(const [slug,subj] of [['offside-quiz','offside quiz'],['soccer-positions-quiz','soccer positions quiz'],['soccer-terms-quiz','soccer terms quiz'],['famous-soccer-players-quiz','famous soccer players quiz']])
 {const q=quizzes.find(x=>x.slug===slug);ok(q,`quiz ${slug}`);lead(q.path,q.intro,subj);}
const esQ=[...L('lib/i18n/es/quizBank.ts').QUIZ_BANK_ES,...L('lib/i18n/es/quizBank2.ts').NEW_QUIZZES_ES];
for(const [slug,subj] of [['offside-quiz','quiz del fuera de juego'],['soccer-positions-quiz','quiz de posiciones del fútbol'],['soccer-terms-quiz','quiz de términos del fútbol'],['famous-soccer-players-quiz','quiz de futbolistas famosos']])
 {const q=esQ.find(x=>x.slug===slug);ok(q,`ES quiz ${slug}`);lead(`ES ${slug}`,q.intro,subj);}

// ---- 3. llms.txt links only real pages --------------------------------------------------------------------------------------
const paths=L('lib/site/paths.ts'),esP=L('lib/i18n/esPaths.ts');
const PAGES=new Set([...paths.sitePaths().map(p=>p.path),...esP.ES_PAGES.map(p=>esP.toEs(p))]);
const FILES=new Set(['/llms-full.txt','/sitemap.xml']);
const llms=L('lib/site/llms.ts').llmsText();
const links=[...llms.matchAll(/\]\((https:\/\/futbolisland\.app[^)#]*)(?:#[^)]*)?\)/g)].map(m=>m[1].slice(SITE.length)||'/');
ok(links.length>100,'llms.txt links the site');
const plain=[...llms.matchAll(/https:\/\/futbolisland\.app(\/[^\s),:]*)?/g)].map(m=>(m[1]||'/').replace(/\.$/,'').replace(/#.*$/,''));
for(const l of plain)ok(PAGES.has(l)||FILES.has(l)||['/scan','/coach'].includes(l)/* the two noindex app shells, named but not linked */,`llms.txt names ${l}: a real page`);
for(const l of links)ok(PAGES.has(l)||FILES.has(l),`llms.txt links ${l}: in the sitemap or a served file`);
ok(llms.indexOf('## Free soccer games')<llms.indexOf('## Learn')&&llms.indexOf('## Free tools for coaches')<llms.indexOf('## Learn'),'llms.txt: pages to visit (games, tools) come before the reading pages');
ok(/^## En español$/m.test(llms),'llms.txt: Spanish front doors');
const seo=L('lib/site/seo.ts'),org=seo.organizationLd();
ok(llms.includes(org.description),'llms.txt: the same publisher line as the Organization JSON-LD');

// ---- 4. Organization JSON-LD -------------------------------------------------------------------------------------------------
const VERIFIED_SAME_AS=['https://itch.io/profile/futbolisland','https://futbolisland.itch.io/futbol-island','https://www.linkedin.com/company/futbol-island'];// each answered 200 with the Futbol Island name on Dec 1 2026
ok(org['@type']==='Organization'&&org['@id']===SITE+'/#organization'&&org.name==='Futbol Island','one Organization entity');
ok(fs.existsSync(path.join(root,'app/icon.png'))&&org.logo===SITE+'/icon.png','the logo is a real file');
for(const s of org.sameAs||[])ok(VERIFIED_SAME_AS.includes(s),`sameAs ${s} is a verified profile`);
ok(/organizationLd\(\)/.test(read('app/(site)/page.tsx'))&&/organizationLd\(\)/.test(read('app/(site)/about/page.tsx')),'/ and /about carry the Organization');
ok(/websiteLd\(\)/.test(read('app/(site)/page.tsx')),'/ carries the WebSite');

// ---- 5. AI arrival counters: Spanish landings --------------------------------------------------------------------------------
const si=L('lib/analytics/searchIds.ts'),ids=L('lib/analytics/countIds.ts');
for(const p of [...PAGES].filter(p=>p==='/es'||p.startsWith('/es/'))){const k=si.landingKey(p);
 ok(k!=='other',`${p}: a Spanish page gets its own landing key`);ok(si.landingPath(k)===p,`${p}: the key reads back (${k})`);
 const id=si.searchId(p,'chatgpt');ok(ids.isCountId(id),`${id} is on the counter allowlist`);}
for(const p of ['/es/admin','/es/api/visit','/es/learn/a/b/c','/es/'+'a'.repeat(60)])ok(si.landingKey(p)==='other',`${p} is never named`);

// ---- 6. nothing protected was changed ----------------------------------------------------------------------------------------
const prot=L('lib/site/protectedPages.ts').PROTECTED_PAGES;
const EXTRA=['/es','/es/tools/futsal-lineup-builder','/es/tools/soccer-playing-time-calculator','/tools/11v11-lineup-builder','/learn/quizzes/penalty-kick-quiz','/learn/quizzes/fouls-and-cards-quiz'];
const CHANGED=[...Object.keys(EN_TOOLS),...ES_TOOLS.map(([s])=>'/es/tools/'+s),...hubs.HUB_PATHS,...hubs.HUB_PATHS.map(p=>'/es'+p),'/about',
 ...['offside-quiz','soccer-positions-quiz','soccer-terms-quiz','famous-soccer-players-quiz'].map(s=>'/learn/quizzes/'+s)];
for(const p of CHANGED){ok(!prot.has(p)&&!EXTRA.includes(p),`${p}: not a protected page`);/* Dec 1 2026: an ES twin is protected only when its own path is listed */ ok(!prot.has(p.replace(/^\/es(?=\/)/,'')),`${p}: its English twin is not protected`);}
console.log(`seo-ai-access: ${n} checks passed`);
