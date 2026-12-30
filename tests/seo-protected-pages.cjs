// Protected pages (owner rule, Dec 1 2026): a page that already ranks or gets seen (lib/site/protectedPages.ts) must not change its
// title, description, H1, intro / answer text or section headings. This test renders every protected page from the working tree AND
// from origin/main (what is live: exported with `git archive`), and compares the two. Links appended to a related / keep-reading
// list are not part of the compared text. To change a protected page on purpose, remove it from the list first (the owner decides).
// Also: (--dups) no two sitemap pages share a title or a description in the working tree that did not share it live.
// APPROVED_ADDITIONS (Dec 5 2026, owner: protected pages that dropped > 5 positions may get ADDITIONS ONLY): for a listed path every
// element marked `data-added` is cut out of BOTH renders, and what is left must be IDENTICAL to live (title, description, H1, intro,
// headings, all non-link text); the cut-out blocks must be exactly the listed sections and FAQ questions, and new links only the listed ones.
// usage: node tests/seo-protected-pages.cjs [--ref origin/main] [--dups] [--table]
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),{execFileSync}=require('node:child_process');
const here=path.join(__dirname,'..');
const arg=n=>{const i=process.argv.indexOf(n);return i>=0?process.argv[i+1]:null;};
const REF=arg('--ref')||'origin/main';
const {renderToStaticMarkup}=require('react-dom/server'),React=require('react');
const realErr=console.error;console.error=()=>{};/* React dev warnings about img props */
const cssProxy=new Proxy({},{get:(_,k)=>typeof k==='string'?k:undefined});
function makeLoader(root){
 const cache=new Map();
 const load=file=>{
  if(cache.has(file))return cache.get(file).exports;
  if(file.endsWith('.json'))return JSON.parse(fs.readFileSync(file,'utf8'));
  const mod={exports:{}};cache.set(file,mod);
  const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true,resolveJsonModule:true,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  const req=id=>{
   if(id==='next/navigation')return {notFound:()=>{throw new Error('NEXT_NOT_FOUND');},usePathname:()=>'/',useSearchParams:()=>new URLSearchParams(),useRouter:()=>({push(){},replace(){}})};
   if(/\.css$/.test(id))return {__esModule:true,default:cssProxy};
   if(!id.startsWith('.')&&!id.startsWith('@/'))return require(require.resolve(id,{paths:[here]}));
   const base=id.startsWith('@/')?path.join(root,id.slice(2)):path.resolve(path.dirname(file),id);
   for(const f of [base,base+'.ts',base+'.tsx',base+'.json',path.join(base,'index.ts'),path.join(base,'index.tsx')])if(fs.existsSync(f)&&fs.statSync(f).isFile())return load(f);
   // binary-ish assets under public/ are not exported from REF; they never carry page text, so the working tree's copy stands in
   const alt=path.join(here,path.relative(root,base));
   if(root!==here&&/(^|[\\/])public[\\/]/.test(path.relative(root,base)))for(const f of [alt,alt+'.json'])if(fs.existsSync(f)&&fs.statSync(f).isFile())return load(f);
   throw new Error('Cannot resolve '+id+' from '+file);};
  new Function('exports','module','require',out)(mod.exports,mod,req);
  return mod.exports;
 };
 return {root,load,L:rel=>load(path.join(root,rel))};
}
/** The live tree: lib / components / app / data / public JSON of REF, exported once under .claude/worktrees/_seo-live-export/<sha>. */
function exportRef(){
 const sha=execFileSync('git',['rev-parse',REF],{cwd:here,encoding:'utf8'}).trim();
 const dir=path.join(here,'.claude/worktrees/_seo-live-export',sha.slice(0,10));
 if(!fs.existsSync(path.join(dir,'.done'))){
  fs.mkdirSync(dir,{recursive:true});
  execFileSync('sh',['-c',`git archive ${sha} app components lib data multiplayer vendor public/lessons | tar -x -C "${dir}"`],{cwd:here,stdio:'inherit'});
  fs.writeFileSync(path.join(dir,'.done'),sha);
 }
 return {dir,sha};
}
const strip=h=>h.replace(/<script[\s\S]*?<\/script>/g,' ').replace(/<style[\s\S]*?<\/style>/g,' ').replace(/<[^>]+>/g,' ').replace(/&#x27;|&#39;/g,'’').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
const norm=s=>strip(String(s||'')).replace(/'/g,'’');
function routeOf(root,p){
 if(p==='/es'||p.startsWith('/es/'))return {file:'app/es/[[...path]]/page.tsx',params:{path:p.split('/').filter(Boolean).slice(1)}};
 const tries=[`app/(site)${p==='/'?'':p}/page.tsx`,`app${p==='/'?'':p}/page.tsx`];
 for(const t of tries)if(fs.existsSync(path.join(root,t)))return {file:t,params:{}};
 const parts=p.split('/').filter(Boolean);
 for(let i=parts.length-1;i>=0;i--){
  for(const base of ['app/(site)','app']){
   const dir=path.join(base,...parts.slice(0,i)),abs=path.join(root,dir);
   if(!fs.existsSync(abs))continue;
   const dyn=fs.readdirSync(abs).find(d=>/^\[[^.\]]+\]$/.test(d));
   if(dyn&&i===parts.length-1)return {file:`${dir}/${dyn}/page.tsx`,params:{[dyn.slice(1,-1)]:parts[parts.length-1]}};
  }
 }
 return null;
}
/** Cut every element carrying data-added (balanced, same tag name) out of the HTML; returns the rest and the blocks cut. */
function cutAdded(html){
 const blocks=[];let out=html,m;const open=/<([a-z][a-z0-9]*)\b[^>]*\sdata-added="([^"]*)"[^>]*>/i;
 while((m=open.exec(out))){
  const tag=m[1],start=m.index,re=new RegExp(`<(/?)${tag}\\b[^>]*>`,'gi');re.lastIndex=start;let depth=0,end=-1,t;
  while((t=re.exec(out))){if(t[1])depth--;else depth++;if(depth===0){end=t.index+t[0].length;break;}}
  if(end<0)throw new Error('unbalanced data-added <'+tag+'>');
  const h=out.slice(start,end);blocks.push({id:m[2],html:h,heads:[...h.matchAll(/<h([23])\b[^>]*>([\s\S]*?)<\/h\1>/g)].map(x=>norm(x[2])),hrefs:[...h.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(x=>x[1]),words:strip(h).split(' ').filter(Boolean).length});
  out=out.slice(0,start)+out.slice(end);
 }
 return {html:out,blocks};
}
async function pageFacts(env,p,cut){
 const r=routeOf(env.root,p);if(!r)return {error:'no route'};
 const mod=env.L(r.file);let meta={};
 try{meta=(typeof mod.generateMetadata==='function'?await mod.generateMetadata({params:r.params}):mod.metadata)||{};}catch(e){return {error:'meta: '+e.message};}
 const t=meta.title;const title=typeof t==='string'?t:t&&(t.absolute||t.default)||'';
 let html;try{html=renderToStaticMarkup(React.createElement(mod.default,{params:r.params,searchParams:{}}));}catch(e){return {error:'render: '+e.message};}
 let body=html.replace(/<script[\s\S]*?<\/script>/g,''),added=[];
 if(cut){const c=cutAdded(body);body=c.html;added=c.blocks;}
 const h1=(body.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)||[])[1]||'';
 const after=body.slice(body.indexOf('</h1>')+5);
 const intro=[...after.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].slice(0,2).map(m=>norm(m[1]));
 const heads=[...body.matchAll(/<h([23])\b[^>]*>([\s\S]*?)<\/h\1>/g)].map(m=>norm(m[2]));
 // everything that is not a link: links appended to a related / keep-reading list are allowed, new text or sections are not
 const rest=norm(body.replace(/<style[\s\S]*?<\/style>/g,' ').replace(/<a\b[^>]*>[\s\S]*?<\/a>/g,' ')).replace(/ ?(Show|Ver) \d+ (more|más)/g,'').replace(/\d{4}-\d{2}-\d{2}/g,'D').replace(/(Dec|Nov|Oct)[a-z]*\.? \d{1,2},? 2026/g,'D').replace(/\d{1,2} de (dic|nov|oct)[a-z]* de 2026/g,'D');
 const hrefs=[...body.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(m=>m[1]);
 return {title:norm(title),desc:norm(meta.description),h1:norm(h1),intro,heads,rest,hrefs,added};
}
const firstDiff=(a,b)=>{let i=0;while(i<a.length&&a[i]===b[i])i++;return `...${a.slice(Math.max(0,i-40),i+90)} | NOW: ${b.slice(Math.max(0,i-40),i+90)}`;};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Owner-approved changes to a protected page (exact live -> new text, per field). Inert once live has the new text; delete after.
const OWNER_APPROVED={/* SEO batch 1, Dec 17 2026 (owner authority Dec 17: "you don't need my ok, from now on go ahead and make the best
 recommendations for SEO"; the five-page title + first-sentence pilot, log ~/Desktop/SEO/seo-change-log.md, review Jan 2, revert if the
 main queries lose > 3 positions). Each page: exact live -> new title and description. Delete an entry once live has it. */
 /* pilot 1: "football tennis" 4,594 impr at 7.4, 3 clicks: lead with the query, say free + no download */
 '/games/soccer-tennis-game':{title:['Football Tennis Game: Free Online Soccer Tennis, No Download','Football Tennis Game: Play Soccer Tennis Free Online']/* back Dec 29 2026: 25 -> 8 clicks a week */,
  desc:['Play football tennis free online: a soccer tennis game for kids. Control the ball and play it over the net on nine beach courts. No download, no ads.','Play football tennis free online: a soccer tennis game for kids. Control the ball and play it over the net on nine beach courts. No app, no ads.']},
 /* pilot 2: parents ask "what does getting marked mean" (137 + 96 + 43 impr, 0 clicks on 3,054) */
 '/learn/soccer-terms/marking':{title:['Marking in Soccer: What It Means to Mark a Player','What Does Getting Marked Mean in Soccer? Marking Explained'],
  desc:['What does marking mean in soccer? Staying close to an opponent, between them and your goal, so they cannot receive or turn. Man-to-man, zonal, how to mark.','What does getting marked mean in soccer? A defender stays close, between you and your goal, so you cannot receive or turn. Man-to-man, zonal, how to mark.']},
 /* pilot 3: "tap in game football" (89 impr at 5.9) wants a game; the page now links the shooting game */
 '/learn/soccer-terms/tap-in':{title:['Tap-In Goal in Football (Soccer): What It Means','Tap-In in Football: What It Means, With a Finishing Game'],
  desc:['A tap-in in football (soccer) is a goal from very close to the goal with a soft touch. Why the run is the hard part, with a diagram and drills for kids.','A tap-in in football (soccer) is a goal from right in front of the goal with a soft touch. Why the run matters, a diagram, drills and a free shooting game.']},
 /* pilot 4: "through ball" 339 impr at 10.0; the page has a passing game (Pass Puzzles) the AI answer cannot give */
 '/learn/soccer-terms/through-ball':{title:['Through Ball (Through Pass) in Soccer: 3 Types and Timing','Through Ball in Soccer: What It Is, With a Passing Game'],
  desc:['A through ball, or through pass, goes between or behind the defenders for a teammate to run on to. The 3 types, how to stay onside, a diagram and a quiz.','A through ball, or through pass, splits the defenders for a teammate to run on to. The 3 types, how to stay onside, a diagram and a free passing game.']},
 /* pilot 5: 14,833 impr / 5 clicks; Latin American searchers mean added time too ("cuánto tiempo se agrega") */
 '/es/learn/soccer-terms/extra-time':{title:['Tiempo extra en el fútbol: cómo funciona la prórroga','Tiempo extra en el fútbol: prórroga y tiempo añadido'],
  desc:['El tiempo extra en el fútbol son dos periodos más de hasta 15 minutos cada uno, si un partido que necesita ganador está empatado. Cómo funciona.','Tiempo extra en el fútbol: la prórroga son dos periodos de hasta 15 minutos si hay empate; el tiempo añadido se suma a cada tiempo. Cuánto dura cada uno.']},
 /* SEO batch 2, Dec 18 2026 (owner authority Dec 17): number queries lead the hub's impressions; review 14 days after live, revert if
  * "soccer positions" or "soccer position numbers" lose > 3 positions (~/Desktop/SEO/seo-pass-2026-12-18.md) */
 '/learn/soccer-positions':{title:['Soccer Positions: All 11 Positions and Numbers Explained','Soccer Positions 1–11: Numbers, Roles and a Field Diagram'],
  desc:['What are the 11 positions in soccer? All of them by number, 1 to 11, goalkeeper to striker, on one field diagram for kids and parents, plus 7v7 and 9v9.','All 11 soccer positions by number on one field diagram: 1 goalkeeper, 2–5 defenders, 6, 8, 10 midfielders, 7, 9, 11 forwards. For kids and parents.']},
 /* SEO Dec 21 2026 (CTR + football-wording pilot, ~/Desktop/SEO/seo-pass-2026-12-21.md): review Jan 11, revert if "red card" / "own goal" lose > 3 positions */
 '/learn/soccer-terms/red-card':{title:['Red Card in Soccer (Football): What It Means, Games Missed','Red Card in Soccer: What It Means and What Happens Next']}/* back Dec 29 2026: place 8.2 -> 12.3 */,
 '/learn/soccer-terms/own-goal':{title:['What Is an Own Goal (OG) in Soccer? How It Counts','What Is an Own Goal (OG) in Football (Soccer)? How It Counts']},
/* Dec 23 2026: title pilot, searches ask what happens when the keeper catches it (1,803 impressions at 7.9, 0 clicks); review Jan 12, revert if it loses > 3 positions */
 '/learn/soccer-rules/back-pass-rule':{title:['Back Pass Rule in Soccer: When Can the Keeper Pick It Up?','Back Pass Rule in Soccer: What If the Keeper Catches It?']},
 /* SEO Dec 27 2026 (click rate, ~/Desktop/SEO/click-rate-2026-12-27.md): title and h1 changed together (Google shows the h1 for about one result in five). Review Jan 17 2027,
    revert if the main queries lose > 3 positions. An `h1` pair is also applied to the page's running text (restPairs). */
 '/games':{desc:['Fifteen free soccer games for kids, or football games, to play online with no download: juggling, pop-up targets, free kicks and footgolf. No ads.','Fifteen free soccer games for kids, or football games, to play online with no app to download: juggling, pop-up targets, free kicks and footgolf. No ads.']},
 '/learn/soccer-terms/types-of-dribbling':{title:['Types of Dribbling in Soccer: the 5 Kinds, for Kids','5 Types of Dribbling in Football (Soccer), With Pictures'],h1:['Types of dribbling in soccer: the 5 kinds and when to use them','5 types of dribbling in football (soccer), and when to use them'],
  desc:['The types of dribbling in soccer for kids: close control, speed dribbling, shielding, turns and cuts, and feints, with pictures and when to use each one.','The 5 types of dribbling in football (soccer): close control, speed dribbling, shielding, turns and feints. A picture of each one and when to use it.']},
 '/learn/soccer-positions/striker-vs-winger':{title:['Striker vs Winger: What Is the Difference in Soccer?','Striker vs Winger: The Difference, and Which One Are You?'],h1:['Striker vs winger: what is the difference?','Striker vs winger: the difference, and which one are you?'],
  desc:['Striker vs winger in soccer: where each forward plays, the job with and without the ball, shirt numbers and which one suits you, side by side in one table.','Striker or winger? Answer five quick questions to see which one you are, then compare the two football (soccer) positions side by side.']}};
/* Dec 27 2026: a protected page rewritten on purpose (owner authority Dec 17). Everything may differ while live still has the old title; once the new version is live the page is checked like
   the others. es playing-time calculator: 507 of its 590 named impressions ask how many minutes are left in a game, and it answered another question. Delete the entry once live. */
const APPROVED_REWRITE={'/es/tools/soccer-playing-time-calculator':{date:'2026-12-27',was:'Calculadora de minutos jugados en fútbol: gratis y justa'}};
// Owner-approved link additions to a protected page (exact set of hrefs added vs live). Inert once live has them; delete after.
const APPROVED_LINKS={/* SEO batch 1, Dec 17 2026: links appended to related lists (tap-in: the shooting game; the tennis game: the new rules page).
 The Spanish books appended to Sigue leyendo on es central midfielder are links only and need no entry (links are not compared). */
 '/learn/soccer-terms/tap-in':['/games/soccer-shooting-game','/learn/soccer-drills/shooting'/* mesh neighbour recomputed from the new title/description (lib/site/mesh.ts) */],'/games/soccer-tennis-game':['/learn/soccer-rules/football-tennis-rules'],
'/learn/soccer-positions':[/* owner-delegated decision D, Dec 4 2026 (seo-decisions-dec4): the four position explainers appended to the hub's Keep reading list */
 '/learn/soccer-positions/types-of-midfielders','/learn/soccer-positions/types-of-defenders','/learn/soccer-positions/types-of-forwards','/learn/soccer-positions/futsal-positions']};
/* Owner-approved TEXT changes on protected pages: path -> [exact old sentence(s), exact new sentence(s)]; the page's non-link text may differ from live ONLY by that replacement. Dec 5 2026 (owner: "yes"): the step-over term page's FAQ said a scissors goes inside to outside; the scissors move page (re-keyed as a different move) shows outside to inside. Delete the entry once it is live. */
const APPROVED_REST={/* SEO batch 1, Dec 17 2026 (owner authority Dec 17): the pilot's new first sentences, [[old,new],...] applied to the intro and the
 page's non-link text; nothing else may differ. Delete an entry once live has it. */
 /* Dec 29 2026 (owner: there is a download, so never say "no download") */
 '/games/soccer-tennis-game':[['with no download','with no app to download']],
 '/games':[['no download','no app to download'],['nothing to download','no app to download']],
 '/learn/soccer-terms/marking':[['Marking in soccer means staying close to an opponent so that it is hard for them to receive the ball or to turn with it.','Marking in soccer means staying close to an opponent so they cannot easily get the ball or turn; “getting marked” means a defender is doing that to you.']],
 '/learn/soccer-terms/tap-in':[['A tap-in in soccer (football) is a goal scored from very close to the goal with a soft touch, often into an open goal.','A tap-in in football (soccer) is a goal scored with a soft touch from right in front of the goal, often into an open net.']],
 '/learn/soccer-terms/through-ball':[['A through ball in soccer (football) is a pass played between or behind the defenders into open space, for a teammate to run on to.','A through ball in soccer (football) is a forward pass between or behind the defenders into open space, timed so a teammate can run on to it.']],
 /* SEO batch 2, Dec 18 2026: the hub's first sentence names the numbers (Google shows this sentence as the snippet) */
 '/learn/soccer-positions':[['A soccer team has 11 positions on the field: one goalkeeper, then defenders, midfielders and forwards, each with its own job.','A soccer team has 11 positions: number 1 is the goalkeeper, 2 to 5 are the defenders, 6, 8 and 10 are the midfielders, and 7, 9 and 11 are the forwards.']],
 '/es/learn/soccer-terms/extra-time':[['El tiempo extra en el fútbol son dos periodos más, de no más de 15 minutos cada uno, que se juegan si un partido que necesita un ganador termina empatado. En muchos países se le llama prórroga.','El tiempo extra (la prórroga) son dos periodos de hasta 15 minutos si un partido que necesita ganador termina empatado; no es el tiempo añadido.']],
'/learn/soccer-terms/step-over':['Most coaches use the two names for the same move. Some call it a scissors when the foot goes around the ball from the inside to the outside.','They are close cousins, and many coaches mix up the two names. In a step-over the foot goes around the front of the ball from the inside to the outside. In a scissors it goes the other way, from the outside to the inside.']};
/* an entry is one [old,new] pair (Dec 8 style) or a list of pairs (Dec 17) */
const restPairs=p=>{const o=APPROVED_REST[p],h=OWNER_APPROVED[p]&&OWNER_APPROVED[p].h1;if(!o&&!h)return null;return [...(h?[h]:[]),...(!o?[]:typeof o[0]==='string'?[o]:o)].map(([x,y])=>[norm(x),norm(y)]);};
const applyPairs=(p,v)=>{const ps=restPairs(p);const f=t=>ps.reduce((acc,[x,y])=>acc.split(x).join(y),t);return Array.isArray(v)?v.map(f):f(v);};
const approvedRest=(p,a,b)=>{const ps=restPairs(p);return !!ps&&typeof a==='string'&&typeof b==='string'&&ps.every(([x])=>a.includes(x))&&applyPairs(p,a)===b;};
// ADDITIONS ONLY on protected pages that dropped > 5 positions (owner, Dec 5 2026; ~/Desktop/SEO/Futbol SEO protected additions Dec 5.md,
// review Dec 19). Per path: the added section ids (lib/site/protectedAdditions.ts, lib/i18n/es/protectedAdditions.ts), the added FAQ
// questions, and the new link targets. Everything else on the page must equal live. Inert once live has them; delete the entry after.
// The two Spanish pages are not in PROTECTED_PAGES (that list drives other code) but qualify by their numbers, so they are checked here too.
const APPROVED_ADDITIONS={
 '/learn/soccer-positions':{date:'2026-12-18',sections:['positions-by-formation',/* SEO batch 2, Dec 18 2026: quick answers under the opening */'which-position-does-what'],faq:['What are the 11 positions in soccer in order?','Are soccer positions called something different in British English?','Which formation should a youth team use?',
   /* SEO batch 2, Dec 18 2026 */'What is the 9 position in soccer?','What is the 10 position in soccer?','What is the 7 position in soccer?','What is the 11 position in soccer?','What position is 17 in soccer?'],
  links:['/learn/soccer-formations/11v11-4-4-2','/learn/soccer-formations/11v11-4-2-3-1','/learn/soccer-formations/11v11-3-5-2','/learn/soccer-positions/numbers','/learn/soccer-positions/abbreviations','/tools/soccer-field-diagrams/soccer-positions-and-numbers']},
 '/learn/soccer-terms/red-card':{date:'2026-12-05',sections:['who-and-when'],faq:['Can a player get a red card at half-time?','Can VAR give a red card?','When were red cards first used?'],
  links:['/learn/soccer-rules/referee-signals','/learn/soccer-rules/substitutions-and-game-length']},
 '/learn/soccer-rules/back-pass-rule':{date:'2026-12-05',sections:['pass-back-safely'],faq:['Does the back pass rule apply to a free kick or goal kick?','Can the goalkeeper pick up a back pass outside the penalty area?','Can a goalkeeper catch a back pass that a teammate volleys?'],
  links:['/learn/soccer-rules/goalkeeper-rules','/learn/soccer-terms/penalty-area','/learn/soccer-positions/goalkeeper','/learn/soccer-rules/build-out-line']},
 '/es/learn/soccer-terms/red-card':{date:'2026-12-05',sections:['roja-directa-o-doble-amarilla'],faq:['¿Qué es una roja directa?','¿El VAR puede sacar una tarjeta roja?','¿Puede ver la roja un suplente o el entrenador?'],
  links:['/es/learn/soccer-rules/yellow-and-red-cards','/es/learn/soccer-terms/yellow-card']},
 /* Dec 17 2026 (SEO batch 1, owner authority Dec 17): + a quick answer and "Falsos 9 famosos" (Sindelar, Hidegkuti, Messi, Firmino) and 2 FAQ */
 '/es/learn/soccer-terms/false-nine':{date:'2026-12-17',sections:['falso-9-o-mediapunta','falso-9-respuesta-corta','falsos-9-famosos'],faq:['¿Qué diferencia hay entre un falso 9 y un mediapunta?','¿Cómo se defiende contra un falso 9?','¿Un niño puede jugar de falso 9?','¿Quién inventó el falso 9?','¿Un falso 9 marca goles?'],
  links:['/es/learn/soccer-positions/attacking-midfielder','/es/learn/soccer-positions/striker','/es/learn/soccer-positions/center-back']},
 /* Dec 8 2026: owner approved one added section (penalty box wording for US searches); the page did not drop, so this is his explicit exception */
 '/learn/soccer-terms/penalty-area':{date:'2026-12-08',sections:['penalty-box-or-area'],faq:[],links:['/learn/soccer-rules/soccer-field-markings','/learn/soccer-terms/goal-area']},
 /* SEO batch 1, Dec 17 2026 (owner authority Dec 17: protected pages may change, on my judgement; ~/Desktop/SEO/seo-change-log.md, review
  * Jan 2): a quick answer under the opening (`top`) and People-also-ask FAQ. Pages not in PROTECTED_PAGES but over 200 impressions are
  * listed here so the check covers them too. marking, through-ball and es extra-time also carry the pilot's text change (OWNER_APPROVED). */
 '/es/learn/soccer-terms/extra-time':{date:'2026-12-17',sections:['tiempo-extra-o-anadido'],faq:[],links:['/es/learn/soccer-terms/stoppage-time','/es/learn/soccer-rules/substitutions-and-game-length']},
 '/es/learn/soccer-terms/assist':{date:'2026-12-17',sections:['asistencia-respuesta-corta'],faq:['¿Qué son las asistencias en el fútbol?','¿Puede haber dos asistencias en un mismo gol?'],links:[]},
 '/learn/soccer-terms/marking':{date:'2026-12-17',sections:['getting-marked'],faq:['My child was told they got marked: what does that mean?','Is being marked a bad thing?','What does unmarked mean in soccer?'],links:[]},
 '/learn/soccer-terms/through-ball':{date:'2026-12-17',sections:['through-ball-quick'],faq:['Which positions play the most through balls?','How do you practice through balls?'],links:[/* mesh neighbours recomputed from the new title/description (lib/site/mesh.ts) */'/learn/soccer-terms/underlap','/learn/soccer-drills/passing','/learn/lessons/exp11_secondball']},
 '/learn/soccer-terms/two-v-one':{date:'2026-12-17',sections:['two-v-one-quick'],faq:['What do 3v2 and 4v3 mean in soccer?','Who should shoot in a 2v1?'],links:[/* mesh neighbour shifted by the through-ball description change (lib/site/mesh.ts) */'/learn/soccer-terms/cutback']},
 '/learn/soccer-positions/types-of-midfielders':{date:'2026-12-17',sections:['midfielders-at-a-glance'],faq:['What number is a CDM in soccer?','What is a number 8 in soccer?'],links:[]},
 /* SEO batch 2, Dec 18 2026 (1,373 impr / 0 clicks; center back vs fullback searches): a comparison under the opening + 2 FAQ */
 '/learn/soccer-positions/types-of-defenders':{date:'2026-12-18',sections:['center-back-vs-fullback'],faq:['What is a CB in soccer?','Can a fullback play center back?'],links:[]},
 /* Dec 27 2026: "which one are you?", five quick choices (components/site/WhichOne.tsx) */
 '/learn/soccer-positions/striker-vs-winger':{date:'2026-12-27',sections:['which-one'],faq:[],links:['#which-one'/* its line in the side nav */]}};
/** Check the cut-out blocks of an approved page: exactly the approved sections + FAQ questions, new links only from the approved list. */
function checkAdded(p,a,b){
 const o=APPROVED_ADDITIONS[p],errs=[];
 const secs=b.added.filter(x=>x.id!=='faq').map(x=>x.id),faqs=b.added.filter(x=>x.id==='faq').map(x=>x.heads[0]);
 if(!same([...secs].sort(),[...o.sections].sort()))errs.push(`added sections ${JSON.stringify(secs)} != approved ${JSON.stringify(o.sections)}`);
 if(!same([...faqs].sort(),o.faq.map(norm).sort()))errs.push(`added FAQ ${JSON.stringify(faqs)} != approved`);
 const live=new Set(a.hrefs),now=[...b.hrefs,...b.added.flatMap(x=>x.hrefs)],ok=new Set([...o.links,...(APPROVED_LINKS[p]||[])]);
 const extra=[...new Set(now.filter(h=>!live.has(h)&&!ok.has(h)))];if(extra.length)errs.push('unapproved new links: '+extra.join(' '));
 return {errs,words:b.added.reduce((n,x)=>n+x.words,0)};
}
const approved=(p,k,a,b)=>{const o=OWNER_APPROVED[p]&&OWNER_APPROVED[p][k];return !!o&&a===o[0]&&b===o[1];};
(async()=>{
 const live=exportRef(),envLive=makeLoader(live.dir),envNow=makeLoader(here);
 const prot=[...new Set([...envNow.L('lib/site/protectedPages.ts').PROTECTED_PAGES,...Object.keys(APPROVED_ADDITIONS)])].sort();
 const rows=[];let bad=0,skipped=0;
 for(const p of prot){
  const add=!!APPROVED_ADDITIONS[p],a=await pageFacts(envLive,p,add),b=await pageFacts(envNow,p,add);
  if(a.error&&b.error){rows.push([p,'skip ('+b.error+')']);skipped++;continue;}
  if(a.error||b.error){rows.push([p,'MISMATCH',`live: ${a.error||'ok'} / now: ${b.error||'ok'}`]);bad++;continue;}
  const rw=APPROVED_REWRITE[p];if(rw&&a.title===rw.was&&b.title!==a.title){rows.push([p,`rewritten on purpose (${rw.date})`]);continue;}
  const ok=['title','desc','h1'].filter(k=>!same(a[k],b[k])&&approved(p,k,a[k],b[k]));if(!same(a.intro,b.intro)&&restPairs(p)&&same(applyPairs(p,a.intro),b.intro))ok.push('intro');if(!same(a.rest,b.rest)&&approvedRest(p,a.rest,b.rest))ok.push('rest');
  const diffs=['title','desc','h1','intro','heads','rest'].filter(k=>!same(a[k],b[k])&&!ok.includes(k));
  if(!diffs.length&&ok.length&&!add&&!APPROVED_LINKS[p]){rows.push([p,'identical (owner-approved change: '+ok.join(',')+')']);continue;}
  if(add&&!diffs.length){const c=checkAdded(p,a,b);if(c.errs.length){bad++;rows.push([p,'CHANGED additions','\n   '+c.errs.join('\n   ')]);}else rows.push([p,b.added.length?`identical to live + approved additions (${APPROVED_ADDITIONS[p].date}: ${b.added.length} blocks, ${c.words} words)${ok.length?' + approved text change: '+ok.join(','):''}`:'identical']);continue;}
  if(diffs.length){bad++;rows.push([p,'CHANGED '+diffs.join(','),diffs.map(k=>k==='rest'?`\n   rest (non-link text) differs: ${firstDiff(a.rest,b.rest)}`:`\n   ${k} live: ${JSON.stringify(a[k]).slice(0,300)}\n   ${k} now : ${JSON.stringify(b[k]).slice(0,300)}`).join('')]);}
  else if(APPROVED_LINKS[p]){const live=new Set(a.hrefs),add=[...new Set(b.hrefs.filter(h=>!live.has(h)))].sort(),want=[...APPROVED_LINKS[p]].sort();
   if(same(add,[])&&want.every(h=>live.has(h)))rows.push([p,'identical']);
   else if(same(add,want))rows.push([p,'identical (owner-approved links added: '+add.length+')'+(ok.length?' + approved text change: '+ok.join(','):'')]);
   else{bad++;rows.push([p,'CHANGED links','\n   added: '+add.join(' ')+'\n   approved: '+want.join(' ')]);}}
  else rows.push([p,'identical']);
 }
 if(process.argv.includes('--table')||bad)for(const r of rows)console.log(r.join('  '));
 console.log(`seo-protected-pages: ${prot.length} protected pages checked against ${REF} (${live.sha.slice(0,8)}): ${prot.length-bad-skipped} identical, ${skipped} skipped (not renderable here), ${bad} changed`);
 if(process.argv.includes('--dups')){
  const paths=envNow.L('lib/site/paths.ts').sitePaths().map(x=>x.path);let n=0;
  const seen={t:new Map(),d:new Map()},dup=[];
  for(const p of paths){const f=await pageFacts(envNow,p);if(f.error){continue;}n++;
   const lang=p.startsWith('/es')?'es':'en';
   for(const [k,v] of [['t',f.title],['d',f.desc]]){if(!v)continue;const key=lang+'|'+v;if(seen[k].has(key))dup.push(`${k==='t'?'title':'description'} repeats: ${p} = ${seen[k].get(key)}: ${v.slice(0,90)}`);else seen[k].set(key,p);}}
  console.log(`dups: ${n}/${paths.length} sitemap pages rendered; ${dup.length} repeated title/description pairs`);dup.slice(0,40).forEach(d=>console.log(' '+d));
  if(dup.length)bad++;
 }
 process.exit(bad?1:0);
})().catch(e=>{realErr(e);process.exit(2);});
