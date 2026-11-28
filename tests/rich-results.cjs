// Rich results (rich-results-images, Nov 27 2026): the structured data Google reads for practice problems (Quiz), videos and
// image metadata, checked against what each page shows.
//  1. Every quiz page (/learn/quizzes/<slug>, EN + ES), rendered in Node: one Article+LearningResource whose hasPart is a Quiz
//     with >= 1 Question; every Question has eduQuestionType, text, exactly one acceptedAnswer and >= 1 suggestedAnswer, and the
//     question AND its accepted answer appear in the page's own HTML (no hidden-only content). No @type twice on a page.
//  2. Every watch page's VideoObject has name, description, thumbnailUrl, uploadDate (ISO 8601), duration (PT…S), contentUrl,
//     creator; one VideoObject per watch page.
//  3. pictureLd: our own drawings (diagram PNGs, share pictures) carry contentUrl, creator, creditText and copyrightNotice; any
//     other picture carries no rights claim. Every guide page's Article image is an ImageObject for its diagram PNG.
//  4. Guide diagrams with a picture render the PNG as a lazy <img> with alt, width and height (Google Images cannot index inline
//     SVG), and the image sitemap lists each Spanish twin page with the same picture.
//  5. With a build (NEXT_DIST_DIR or .next), the prerendered guide pages with a nested Quiz pass the same visibility check.
// usage: node tests/rich-results.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {L,render,React,ldOf,root}=require('./lib/tsLoad.cjs');
const SITE='https://futbolisland.app';
const decode=s=>s.replace(/&#x27;|&#39;/g,'\'').replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;|&#160;/g,' ');
const norm=s=>decode(s).replace(/[’‘]/g,'\'').replace(/[“”]/g,'"').replace(/\s+/g,' ').trim().toLowerCase();
const visible=h=>norm(h.replace(/<script[\s\S]*?<\/script>/g,' ').replace(/<style[\s\S]*?<\/style>/g,' ').replace(/<[^>]+>/g,' '));
const walk=(x,f)=>{if(Array.isArray(x))x.forEach(y=>walk(y,f));else if(x&&typeof x==='object'){f(x);Object.values(x).forEach(y=>walk(y,f));}};
const isType=(x,t)=>[].concat(x['@type']).includes(t);
const quizNodes=lds=>{const out=[];walk(lds,x=>{if(isType(x,'Quiz'))out.push(x);});return out;};
/** Problems with every Quiz in `lds` against the page text `text`. */
function checkQuizzes(where,lds,text){
 const bad=[],quizzes=quizNodes(lds);
 for(const q of quizzes){
  const parts=[].concat(q.hasPart??[]).filter(x=>isType(x,'Question'));
  if(!parts.length)bad.push(`${where}: Quiz "${q.name}" has no Question`);
  for(const k of ['name','educationalLevel','about'])if(!q[k])bad.push(`${where}: Quiz without ${k}`);
  for(const x of parts){
   if(x.eduQuestionType!=='Multiple choice')bad.push(`${where}: "${x.name}" eduQuestionType ${x.eduQuestionType}`);
   if(!x.text)bad.push(`${where}: "${x.name}" without text`);
   const acc=[].concat(x.acceptedAnswer??[]);
   if(acc.length!==1||!acc[0].text)bad.push(`${where}: "${x.name}" needs exactly one acceptedAnswer`);
   if(![].concat(x.suggestedAnswer??[]).length)bad.push(`${where}: "${x.name}" has no suggestedAnswer`);
   if(!text.includes(norm(x.text)))bad.push(`${where}: question not on the page: "${x.text}"`);
   if(acc[0]&&!text.includes(norm(acc[0].text)))bad.push(`${where}: accepted answer not on the page: "${acc[0].text}"`);
  }
 }
 return {bad,count:quizzes.reduce((a,q)=>a+[].concat(q.hasPart??[]).length,0),quizzes:quizzes.length};
}
const dupTypes=lds=>{const t=lds.map(x=>[].concat(x['@type']).join('+'));return t.length!==new Set(t).size?t:null;};
const problems=[];

// ---- 1. quiz pages, EN + ES -----------------------------------------------------------------------------------------------
const Q=L('lib/site/quizzes.ts'),QP=L('components/site/quiz/QuizPages.tsx');
let qPages=0,qQuestions=0;
for(const [lang,list] of [['en',Q.QUIZZES],['es',Q.QUIZZES_ES]])for(const quiz of list){
 const h=render(React.createElement(QP.QuizPageView,{quiz,lang})),lds=ldOf(h),r=checkQuizzes(`${lang} ${quiz.path}`,lds,visible(h));
 if(r.quizzes!==1)problems.push(`${lang} ${quiz.path}: ${r.quizzes} Quiz nodes`);
 const d=dupTypes(lds);if(d)problems.push(`${lang} ${quiz.path}: duplicate JSON-LD ${d}`);
 const art=lds.find(x=>isType(x,'Article'));
 if(!art||!art.image||!art.image.contentUrl)problems.push(`${lang} ${quiz.path}: Article without an ImageObject image`);
 problems.push(...r.bad);qPages++;qQuestions+=r.count;
}
assert(qPages>=40,`quiz pages rendered: ${qPages}`);

// ---- 2. VideoObject --------------------------------------------------------------------------------------------------------
const V=L('lib/site/videos.ts');
const vids=V.allWatchVideos();assert(vids.length>=20,'watch pages');
for(const v of vids){
 const ld=V.watchVideoLd(v);
 for(const k of ['name','description','thumbnailUrl','uploadDate','duration','contentUrl','creator'])if(!ld[k]||(Array.isArray(ld[k])&&!ld[k].length))problems.push(`${v.path}: VideoObject without ${k}`);
 if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?([+-]\d\d:\d\d|Z)$/.test(ld.uploadDate))problems.push(`${v.path}: uploadDate ${ld.uploadDate} is not ISO 8601 with a time zone`);
 if(!/^PT\d+(\.\d+)?S$/.test(ld.duration))problems.push(`${v.path}: duration ${ld.duration}`);
 for(const u of [ld.contentUrl,...[].concat(ld.thumbnailUrl)])if(!/^https:\/\//.test(u))problems.push(`${v.path}: ${u} is not absolute`);
}

// ---- 3. ImageObject ----------------------------------------------------------------------------------------------------------
const S=L('lib/site/seo.ts'),G=L('lib/site/guides.ts');
const own=S.pictureLd('/learn/diagrams/7v7-2-3-1-formation.png','x');
for(const k of ['contentUrl','creator','creditText','copyrightNotice'])assert(own[k],`own diagram ImageObject has ${k}`);
assert.equal(own.width,1200);assert.equal(own.height,630);assert.equal(own.encodingFormat,'image/png');
assert.equal(own.contentUrl,SITE+'/learn/diagrams/7v7-2-3-1-formation.png');
const other=S.pictureLd('/learn/quiz/photo.webp');assert(!other.creditText&&!other.copyrightNotice&&!other.license,'no rights claim on a picture that is not ours');
for(const g of G.ALL_GUIDE_PAGES){const a=S.articleLd({headline:g.title,path:g.path,description:g.description,published:'2026-11-01',modified:'2026-11-01',about:g.name,image:g.image});
 if(!a.image||a.image['@type']!=='ImageObject'||!a.image.creditText)problems.push(`${g.path}: Article image is not a credited ImageObject`);}

// ---- 4. diagram pictures on the page + image sitemap ---------------------------------------------------------------------------
const GP=L('lib/site/GuideParts.tsx'),F=L('lib/site/formations.ts');
const f=F.FORMATIONS[0];
const fig=render(React.createElement(GP.Diagram,{id:'t',format:f.format,lines:f.lines,what:`the ${f.name} formation`,image:'/learn/diagrams/x-formation.png'}));
const img=(fig.match(/<img [^>]*>/)||[''])[0];
for(const re of [/src="\/learn\/diagrams\/x-formation\.png"/,/alt="Soccer diagram: [^"]+"/,/width="1200"/,/height="630"/,/loading="lazy"/])assert.match(img,re,`diagram picture: ${re}`);
assert.match(fig,/<svg/,'the inline SVG stays the diagram readers see');
const IS=L('lib/site/tools/imageSitemap.ts'),ES=L('lib/i18n/esPaths.ts');
const entries=new Map(IS.imageEntries().map(e=>[e.path,e.images]));
for(const g of G.ALL_GUIDE_PAGES.filter(x=>x.image&&ES.hasEs(x.path)))if(!(entries.get(ES.toEs(g.path))??[]).includes(g.image))problems.push(`${ES.toEs(g.path)}: not in the image sitemap with ${g.image}`);

// ---- 5. built guide pages with a nested Quiz -----------------------------------------------------------------------------------
const app=path.join(root,process.env.NEXT_DIST_DIR||'.next','server/app');let built=0,builtQ=0;
if(fs.existsSync(path.join(app,'learn/soccer-drills.html'))){
 const files=[];const scan=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())scan(p);else if(e.name.endsWith('.html'))files.push(p);}};
 scan(path.join(app,'learn'));
 for(const file of files){const h=fs.readFileSync(file,'utf8');if(!h.includes('"Quiz"'))continue;
  const lds=[...h.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
  const r=checkQuizzes(path.relative(app,file),lds,visible(h));problems.push(...r.bad);built++;builtQ+=r.count;}
 assert(built>=50,`built pages with a Quiz: ${built}`);
}else console.log('  SKIP built-page checks: no build');

if(problems.length){console.error(problems.slice(0,40).join('\n'));console.error(`rich-results: ${problems.length} problems`);process.exit(1);}
console.log(`rich-results: ok (${qPages} quiz pages EN+ES, ${qQuestions} questions; ${vids.length} VideoObjects; ${G.ALL_GUIDE_PAGES.length} credited guide images${built?`; ${built} built pages with a Quiz, ${builtQ} questions`:''})`);
