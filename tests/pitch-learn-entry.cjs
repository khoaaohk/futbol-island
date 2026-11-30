// Learn at a pitch never opens a quiz in the middle (owner, Nov 29 2026, iPhone at the 7v7 field: "Learn" showed QUESTION 2 / 5
// with only Back). Cause (Nov 30): NOT multiplayer. The pitch card's Learn (components/FieldPathCard.tsx) resumes the player's OWN
// path lesson; pathLaunchDetail says quiz:true at the first unanswered question once any answer is saved (lib/paths/formatPaths.ts
// lessonEvidence), and FieldLearning opened that question straight away. Now a pitch launch OFFERS the quiz instead.
// usage: node tests/pitch-learn-entry.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),path=require('node:path');
const ROOT=path.join(__dirname,'..'),read=rel=>fs.readFileSync(path.join(ROOT,rel),'utf8');
const cache=new Map();
function load(file){
 if(cache.has(file))return cache.get(file).exports;
 if(file.endsWith('.json'))return JSON.parse(fs.readFileSync(file,'utf8'));
 const mod={exports:{}};cache.set(file,mod);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true,resolveJsonModule:true}}).outputText;
 new Function('exports','module','require',out)(mod.exports,mod,id=>{
  if(!id.startsWith('.')&&!id.startsWith('@/'))return require(id);
  const base=id.startsWith('@/')?path.join(ROOT,id.slice(2)):path.resolve(path.dirname(file),id);
  for(const f of [base,base+'.ts',base+'.tsx',base+'.json'])if(fs.existsSync(f)&&fs.statSync(f).isFile())return load(f);
  throw new Error('Cannot resolve '+id+' from '+file);});
 return mod.exports;
}
const lib=rel=>load(path.join(ROOT,rel));
const C=lib('lib/paths/pathContinue.ts'),F=lib('lib/paths/formatPaths.ts'),R=lib('lib/paths/lessonReturn.ts');
const none=new Set();
// What the pitch card's Learn dispatches (FieldPathCard: launchPathLesson(path,target.lesson,steps,answers,'pitch')).
const pitchLaunch=(steps,answers)=>{const t=C.pitchCardTarget('7v7',steps,answers,{});return R.withLaunchSource(C.pathLaunchDetail('7v7',t.lesson,steps,answers,false,1),'pitch');};

// 1. Newcomer at the field (nothing saved on this device; another player mid-quiz there changes nothing): lesson 1 plays from step 0.
{const d=pitchLaunch(none,none);assert.equal(d.quiz,false);assert.equal(d.step,0);assert.equal(R.pitchQuizOffer(d),null,'no offer, the lesson plays');}

// 2. The owner's case: his own lesson has question 1 answered right (saved progress, never expires). Before the fix this launch
//    opened QUESTION 2 / 5 straight away; now FieldLearning gets an offer for question index 1 instead.
{const t=C.pitchCardTarget('7v7',none,none,{}),lesson=t.lesson,answers=new Set([`7v7:${lesson.id}:0`]);
 assert.ok(lesson.questions>=2,'the 7v7 starter lesson has a quiz');
 const d=pitchLaunch(none,answers);
 assert.equal(d.lessonId,lesson.id);assert.equal(d.quiz,true,'REPRODUCED: the pitch Learn launch asks for the quiz');assert.equal(d.question,1,'REPRODUCED: at question 2');
 assert.equal(R.pitchQuizOffer(d),1,'offered, not opened');
 assert.equal(R.quizOfferLabel(1,lesson.questions),`Continue your quiz (question 2 of ${lesson.questions})`);
 // Watched every step but no answer yet: also offered (question 1).
 const watched=new Set(Array.from({length:lesson.steps},(_,i)=>`7v7:${lesson.id}:${i}`)),d2=pitchLaunch(watched,none);
 assert.equal(d2.quiz,true);assert.equal(R.pitchQuizOffer(d2),0);assert.equal(R.quizOfferLabel(0,5),'Take the quiz (question 1 of 5)');
 // 3. Paths (no pitch source) keeps resuming the quiz straight away.
 assert.equal(R.pitchQuizOffer(C.pathLaunchDetail('7v7',lesson,none,answers,false,2)),null,'Paths launch unchanged');
}
assert.equal(R.pitchQuizOffer(null),null);assert.equal(R.pitchQuizOffer({from:'pitch',quiz:false,question:0}),null);

// 4. Wiring: FieldLearning holds a pitch quiz as an offer (Continue + Watch the lesson), Choose plays always shown outside journeys.
const fl=read('components/FieldLearning.tsx');
assert.match(fl,/const offer=pitchQuizOffer\(pathRequest\)!==null&&lesson\.questions\.length>0,isQuiz=pathRequest\.quiz&&!offer/,'pitch quiz is not opened');
assert.match(fl,/data-quiz-offer=""><button onClick=\{continueQuiz\}>\{quizOfferLabel\(quizOffer,chosen\.questions\.length\)\}<\/button><button onClick=\{watchAgain\}>Watch the lesson<\/button>/);
assert.match(fl,/const continueQuiz=\(\)=>\{[^}]*backToQuestion\(n\);\};/,'Continue opens the saved question');
assert.match(fl,/\{!learningId&&\/\*[^*]*\*\/<NavigationButton[^>]*label="Choose plays"/,'Choose plays shown (also in a quiz)');

// 5. Not multiplayer: no presence / relay / live-join module touches lesson launch or the field session.
for(const f of ['lib/multiplayer/presence.ts','lib/multiplayer/townBridge.ts','lib/multiplayer/store.ts','multiplayer/protocol/presence.ts','lib/town/liveJoin.ts','lib/town/liveJoinRuntime.ts']){
 const s=read(f);for(const k of ['FORMAT_PATH_LAUNCH','launchPathLesson','fieldSession','setFieldCatalog','saveQuizRun','loadQuizRun'])assert.ok(!s.includes(k),`${f} does not use ${k}`);}
console.log('pitch-learn-entry ok');
