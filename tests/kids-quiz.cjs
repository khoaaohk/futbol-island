// The mixed quiz on /learn/soccer-quiz-for-kids and its Spanish page (Dec 27 2026; lib/site/quizMix.ts, components/site/quiz/KidsQuiz.tsx):
//  1. twenty different questions that exist in both languages, of the same kind, none of them an "order" question (no one right option);
//  2. the two pages carry the quiz, every question and its right answer, and say the same number in title, h1 and first sentence.
//  3. "Striker or winger: which one are you?" (lib/site/comparisons.ts pick, components/site/WhichOne.tsx): an odd number of choices, two answers each, three ends with real pages.
// usage: node tests/kids-quiz.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.join(__dirname,'..'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const css=new Proxy({},{get:(_,k)=>typeof k==='string'?k:undefined}),cache=new Map();
function load(file){if(cache.has(file))return cache.get(file).exports;if(file.endsWith('.json'))return JSON.parse(fs.readFileSync(file,'utf8'));
 const mod={exports:{}};cache.set(file,mod);const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true,resolveJsonModule:true,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 new Function('exports','module','require',out)(mod.exports,mod,id=>{if(/\.css$/.test(id))return {__esModule:true,default:css};if(!id.startsWith('.')&&!id.startsWith('@/'))return require(id);
  const base=id.startsWith('@/')?path.join(root,id.slice(2)):path.resolve(path.dirname(file),id);for(const f of [base,base+'.ts',base+'.tsx',base+'.json'])if(fs.existsSync(f)&&fs.statSync(f).isFile())return load(f);throw new Error('Cannot resolve '+id);});return mod.exports;}
const L=r=>load(path.join(root,r)),{MIX_ROUNDS,MIX_COUNT}=L('lib/site/quizMix.ts'),Q=L('lib/site/quizzes.ts');
const ids=MIX_ROUNDS.flatMap(r=>r.from);assert.equal(ids.length,MIX_COUNT);assert.equal(MIX_COUNT,20);assert.equal(new Set(ids.map(String)).size,MIX_COUNT,'no question twice');
const pick=lang=>ids.map(([s,i])=>{const x=Q.quizBySlug(s,lang)?.questions[i];assert(x,`${s} #${i} ${lang}`);assert.notEqual(x.kind,'order');assert(x.options[x.correct],`${s} #${i} ${lang}: one right answer`);return x;});
const en=pick('en'),es=pick('es');en.forEach((x,i)=>assert.equal(x.kind,es[i].kind,`${ids[i]}: the same question in Spanish`));
const text=h=>h.replace(/<script[\s\S]*?<\/script>/g,' ').replace(/<[^>]+>/g,' ').replace(/&#x27;/g,"'").replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/\s+/g,' ');
const err=console.error;console.error=()=>{};
const EN=renderToStaticMarkup(React.createElement(L('app/(site)/learn/soccer-quiz-for-kids/page.tsx').default)),ES=renderToStaticMarkup(L('components/es/pages/HubsEs.tsx').hubsEsRoute('/learn/soccer-quiz-for-kids').render());console.error=err;
const hub=L('lib/site/hubs.ts').hubBySlug('soccer-quiz-for-kids'),hes=L('lib/i18n/es/hubs.ts').esHub('soccer-quiz-for-kids');
for(const [lang,html,list,h] of [['en',EN,en,hub],['es',ES,es,hes]]){const t=text(html);
 for(const x of list){assert(t.includes(x.q.replace(/\s+/g,' ')),`${lang}: asks "${x.q}"`);assert(t.includes(x.options[x.correct]),`${lang}: answers "${x.q}"`);}
 assert(html.includes('data-quiz-section=""')&&html.indexOf('id="play"')<html.indexOf('id="all-answers"')&&html.indexOf('id="all-answers"')<html.indexOf('id="g-0"'),`${lang}: quiz, answers, then the lesson quizzes`);
 for(const id of ['play','all-answers'])assert(html.includes(`href="#${id}"`),`${lang}: ${id} is in the side nav`);
 for(const k of ['title','h1','lead','description'])assert(h[k].includes(String(MIX_COUNT)),`${lang}: ${k} says ${MIX_COUNT}`);
 assert.equal(h.title,h.h1.replace(/^./,c=>c.toUpperCase()).replace(/ quiz for kids: play/i,m=>lang==='en'?' Quiz for Kids: Play':m).replace('questions, with answers',lang==='en'?'Questions, With Answers':'questions, with answers'),`${lang}: title and h1 are the same words`);
 assert(h.title.length<=60,`${lang}: ${h.title.length}`);assert(!/never marks|nunca marca/.test(t),`${lang}: the page no longer says the answers are hidden`);}
{const c=L('lib/site/comparisons.ts').COMPARISONS.find(x=>x.pick),paths=new Set(L('lib/site/paths.ts').sitePaths().map(x=>x.path));assert.equal(c.slug,'striker-vs-winger');assert.equal(c.pick.qs.length,5);
 for(const q of c.pick.qs)assert(q.q&&q.a&&q.b&&q.a!==q.b);for(const e of [c.pick.a,c.pick.b,c.pick.both])assert(e.name&&e.say&&paths.has(e.link.path),`${e.name}: ${e.link.path}`);
 const h=renderToStaticMarkup(React.createElement(L('app/(site)/learn/soccer-positions/striker-vs-winger/page.tsx').default));assert(h.includes('data-which-one=""')&&h.includes('href="#which-one"')&&text(h).includes('Question 1 of 5'));assert(h.indexOf('id="which-one"')<h.indexOf('id="side-by-side"'));}
console.log('kids-quiz: ok');
