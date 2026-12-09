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
const OWNER_APPROVED={};/* empty since Dec 4 2026 (push 12): the /play entry (seo-play-title 6f8c859ff) is live now; add an entry here for the next approved change */
// Owner-approved link additions to a protected page (exact set of hrefs added vs live). Inert once live has them; delete after.
const APPROVED_LINKS={'/learn/soccer-positions':[/* owner-delegated decision D, Dec 4 2026 (seo-decisions-dec4): the four position explainers appended to the hub's Keep reading list */
 '/learn/soccer-positions/types-of-midfielders','/learn/soccer-positions/types-of-defenders','/learn/soccer-positions/types-of-forwards','/learn/soccer-positions/futsal-positions']};
/* Owner-approved TEXT changes on protected pages: path -> [exact old sentence(s), exact new sentence(s)]; the page's non-link text may differ from live ONLY by that replacement. Dec 5 2026 (owner: "yes"): the step-over term page's FAQ said a scissors goes inside to outside; the scissors move page (re-keyed as a different move) shows outside to inside. Delete the entry once it is live. */
const APPROVED_REST={/* Dec 8 2026: owner approved Dec 8 after reviewing the preview: captions follow their own pictures; words identical (order only) */'/games':["The town square Fly over it with the jetpack. 9 s, no sound. On the way to the arcade Visit the stadium on the west coast. 8 s, no sound. The stadium plaza Wait for the bite, reel in, win a trophy card. 10 s, no sound. The stands Join a live match on the beach. 8 s, no sound. A bite! Design your own kit in the Kit Shop. 8 s, no sound. Reeling in Explore the football museum. 8 s, no sound. A trophy card for the catch The arcade room, where these games live. 9 s, no sound. From the jetpack Meet friends in the plaza. 8 s, no sound. Out over the sea The arcade room", "The town square On the way to the arcade Fly over it with the jetpack. 9 s, no sound. From the jetpack Out over the sea Visit the stadium on the west coast. 8 s, no sound. The stadium plaza The stands Wait for the bite, reel in, win a trophy card. 10 s, no sound. A bite! Reeling in A trophy card for the catch Join a live match on the beach. 8 s, no sound. Design your own kit in the Kit Shop. 8 s, no sound. Explore the football museum. 8 s, no sound. The arcade room, where these games live. 9 s, no sound. The arcade room Meet friends in the plaza. 8 s, no sound."],'/learn/soccer-terms/step-over':['Most coaches use the two names for the same move. Some call it a scissors when the foot goes around the ball from the inside to the outside.','They are close cousins, and many coaches mix up the two names. In a step-over the foot goes around the front of the ball from the inside to the outside. In a scissors it goes the other way, from the outside to the inside.']};
const approvedRest=(p,a,b)=>{const o=APPROVED_REST[p];return !!o&&typeof a==='string'&&typeof b==='string'&&a.includes(o[0])&&a.split(o[0]).join(o[1])===b;};
// ADDITIONS ONLY on protected pages that dropped > 5 positions (owner, Dec 5 2026; ~/Desktop/SEO/Futbol SEO protected additions Dec 5.md,
// review Dec 19). Per path: the added section ids (lib/site/protectedAdditions.ts, lib/i18n/es/protectedAdditions.ts), the added FAQ
// questions, and the new link targets. Everything else on the page must equal live. Inert once live has them; delete the entry after.
// The two Spanish pages are not in PROTECTED_PAGES (that list drives other code) but qualify by their numbers, so they are checked here too.
const APPROVED_ADDITIONS={
 '/learn/soccer-positions':{date:'2026-12-05',sections:['positions-by-formation'],faq:['What are the 11 positions in soccer in order?','Are soccer positions called something different in British English?','Which formation should a youth team use?'],
  links:['/learn/soccer-formations/11v11-4-4-2','/learn/soccer-formations/11v11-4-2-3-1','/learn/soccer-formations/11v11-3-5-2']},
 '/learn/soccer-terms/red-card':{date:'2026-12-05',sections:['who-and-when'],faq:['Can a player get a red card at half-time?','Can VAR give a red card?','When were red cards first used?'],
  links:['/learn/soccer-rules/referee-signals','/learn/soccer-rules/substitutions-and-game-length']},
 '/learn/soccer-rules/back-pass-rule':{date:'2026-12-05',sections:['pass-back-safely'],faq:['Does the back pass rule apply to a free kick or goal kick?','Can the goalkeeper pick up a back pass outside the penalty area?','Can a goalkeeper catch a back pass that a teammate volleys?'],
  links:['/learn/soccer-rules/goalkeeper-rules','/learn/soccer-terms/penalty-area','/learn/soccer-positions/goalkeeper','/learn/soccer-rules/build-out-line']},
 '/learn/soccer-positions/center-back':{date:'2026-12-05',sections:['back-four-three-five'],faq:['How many center backs are on a soccer team?','What do LCB and RCB mean?','Do center backs go up for corners?'],
  links:['/learn/soccer-positions/types-of-defenders','/learn/soccer-positions/fullback','/learn/soccer-positions/wingback','/learn/soccer-formations/11v11-3-5-2']},
 '/es/learn/soccer-terms/red-card':{date:'2026-12-05',sections:['roja-directa-o-doble-amarilla'],faq:['¿Qué es una roja directa?','¿El VAR puede sacar una tarjeta roja?','¿Puede ver la roja un suplente o el entrenador?'],
  links:['/es/learn/soccer-rules/yellow-and-red-cards','/es/learn/soccer-terms/yellow-card']},
 '/es/learn/soccer-terms/false-nine':{date:'2026-12-05',sections:['falso-9-o-mediapunta'],faq:['¿Qué diferencia hay entre un falso 9 y un mediapunta?','¿Cómo se defiende contra un falso 9?','¿Un niño puede jugar de falso 9?'],
  links:['/es/learn/soccer-positions/attacking-midfielder','/es/learn/soccer-positions/striker','/es/learn/soccer-positions/center-back']},
 /* Dec 8 2026: owner approved one added section (penalty box wording for US searches); the page did not drop, so this is his explicit exception */
 '/learn/soccer-terms/penalty-area':{date:'2026-12-08',sections:['penalty-box-or-area'],faq:[],links:['/learn/soccer-rules/soccer-field-markings','/learn/soccer-terms/goal-area']}};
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
  const ok=['title','desc'].filter(k=>!same(a[k],b[k])&&approved(p,k,a[k],b[k]));if(!same(a.rest,b.rest)&&approvedRest(p,a.rest,b.rest))ok.push('rest');
  const diffs=['title','desc','h1','intro','heads','rest'].filter(k=>!same(a[k],b[k])&&!ok.includes(k));
  if(!diffs.length&&ok.length){rows.push([p,'identical (owner-approved change: '+ok.join(',')+')']);continue;}
  if(add&&!diffs.length){const c=checkAdded(p,a,b);if(c.errs.length){bad++;rows.push([p,'CHANGED additions','\n   '+c.errs.join('\n   ')]);}else rows.push([p,b.added.length?`identical to live + approved additions (${APPROVED_ADDITIONS[p].date}: ${b.added.length} blocks, ${c.words} words)`:'identical']);continue;}
  if(diffs.length){bad++;rows.push([p,'CHANGED '+diffs.join(','),diffs.map(k=>k==='rest'?`\n   rest (non-link text) differs: ${firstDiff(a.rest,b.rest)}`:`\n   ${k} live: ${JSON.stringify(a[k]).slice(0,300)}\n   ${k} now : ${JSON.stringify(b[k]).slice(0,300)}`).join('')]);}
  else if(APPROVED_LINKS[p]){const live=new Set(a.hrefs),add=[...new Set(b.hrefs.filter(h=>!live.has(h)))].sort(),want=[...APPROVED_LINKS[p]].sort();
   if(same(add,[])&&want.every(h=>live.has(h)))rows.push([p,'identical']);
   else if(same(add,want))rows.push([p,'identical (owner-approved links added: '+add.length+')']);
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
