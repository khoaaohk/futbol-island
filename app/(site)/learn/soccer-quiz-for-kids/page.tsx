import LessonHub from '@/components/site/LessonHub';
import KidsQuizAnswers,{KidsQuizPlay,KIDS_QUIZ_WORDS} from '@/components/site/quiz/KidsQuiz';
import {sec} from '@/lib/site/railNavMore';
import {hubBySlug} from '@/lib/site/hubs';
import {pageMeta} from '@/lib/site/seo';
/** Topic hub /learn/soccer-quiz-for-kids (SEO, Nov 8 2026): built from the lesson catalog only (lib/site/hubs.ts). Dec 27 2026: opens with a mixed quiz to play, right under the h1. */
export const dynamic='force-static';
const hub=hubBySlug('soccer-quiz-for-kids')!;
export const metadata=pageMeta(hub.title,hub.description,hub.path);
export default function Page(){return <LessonHub hub={hub} first={<KidsQuizPlay lang="en" path={hub.path}/>} extra={[sec('play',KIDS_QUIZ_WORDS.en.play),sec('all-answers',KIDS_QUIZ_WORDS.en.rail)]}><KidsQuizAnswers lang="en"/></LessonHub>;}
