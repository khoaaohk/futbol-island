import {Section} from '@/lib/site/GuideParts';
import {abs} from '@/lib/site/seo';
import {quizBySlug,type Lang} from '@/lib/site/quizzes';
import {MIX_COUNT,MIX_ROUNDS} from '@/lib/site/quizMix';
import QuizPlay from './QuizPlay';
import styles from '@/app/(site)/site.module.css';
import q from './quizPages.module.css';
/**
 * /learn/soccer-quiz-for-kids and its Spanish page (Dec 27 2026; data: lib/site/quizMix.ts): the mixed quiz, played in place with the
 * quiz pages' widget, then the same questions with their answers in the open, so a coach, teacher or parent can read them aloud.
 */
export const KIDS_QUIZ_WORDS={
 en:{play:'Play the quiz',name:'soccer quiz for kids',all:`All ${MIX_COUNT} questions and answers`,rail:'All the answers',line:'For a car ride, a class or a team night: read a question aloud, give everybody ten seconds, then read the answer.',answer:'Answer:'},
 es:{play:'Juega el quiz',name:'quiz de fútbol para niños',all:`Las ${MIX_COUNT} preguntas con sus respuestas`,rail:'Todas las respuestas',line:'Para el auto, la clase o una noche en equipo: lee una pregunta en voz alta, da diez segundos a todos y lee la respuesta.',answer:'Respuesta:'}} as const;
export default function KidsQuiz({lang,path}:{lang:Lang;path:string}){
 const w=KIDS_QUIZ_WORDS[lang];let n=0;
 const rounds=MIX_ROUNDS.map(r=>({name:r[lang],start:n+1,list:r.from.map(([slug,i])=>{const x=quizBySlug(slug,lang)?.questions[i];if(!x)throw new Error(`lib/site/quizMix.ts: ${slug} #${i} (${lang})`);n+=1;return x;})}));
 return <>
  <section className={styles.section} aria-labelledby="play" data-quiz-section="">
   <h2 className={styles.h2} id="play">{w.play}</h2>
   <QuizPlay slug="kids-mix" name={w.name} lang={lang} questions={rounds.flatMap(r=>r.list)} url={abs(path)}/>
  </section>
  <Section id="all-answers" title={w.all}><p>{w.line}</p>
   {rounds.map(r=><div key={r.name} className={q.round}><h3 className={q.keyQ}>{r.name}</h3>
    <ol className={q.readList} start={r.start}>{r.list.map(x=><li key={x.q}><b>{x.q}</b> {w.answer} <span className={q.readAnswer}>{x.options[x.correct]}{/[.!?]$/.test(x.options[x.correct])?'':'.'}</span> {x.explain}</li>)}</ol></div>)}
  </Section>
 </>;
}
