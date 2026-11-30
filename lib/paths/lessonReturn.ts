/**
 * Where a closed Paths lesson goes back to (Oct 26 2026, owner): a lesson started from a pitch card (components/FieldPathCard.tsx)
 * returns to that pitch on the island; every other launch (Paths, onboarding, the IDP, a learning stage) reopens the Paths sheet.
 * A "Next lesson" chained from a pitch lesson keeps the pitch as its way back. Pure: no React, no browser globals.
 */
export type LessonSource={from?:'pitch'}|null|undefined;
export const lessonCloseTarget=(req:LessonSource):'pitch'|'paths'=>req?.from==='pitch'?'pitch':'paths';
/** The close button's title ('save') or the quiz end's quieter second button ('back'). */
export function lessonCloseLabel(req:LessonSource,kind:'save'|'back'):string{
 const pitch=lessonCloseTarget(req)==='pitch';
 return kind==='save'?(pitch?'Save and return to the pitch':'Save and return to Paths'):(pitch?'Back to the pitch':'Back to Paths');
}
/** Adds the launch source to a FORMAT_PATH_LAUNCH detail (left off entirely when there is none, so old details stay identical). */
export function withLaunchSource<T extends object>(detail:T,from?:'pitch'):T&{from?:'pitch'}{return from==='pitch'?{...detail,from}:detail;}
/**
 * Learn at a pitch never drops the player into a quiz question (owner, Nov 29 2026 iPhone bug, fixed Nov 30): the pitch card's
 * Learn resumes this pitch's path lesson, and once the player has one right answer saved the launch says quiz:true at the first
 * unanswered question, so FieldLearning used to open straight on "QUESTION 2 / 5". A pitch launch with quiz:true now opens the
 * lesson paused with an OFFER: this returns the question to offer (null = no offer: Paths, onboarding and IDP launches still
 * resume the quiz straight away; a pitch lesson that is not at its quiz plays as before).
 */
export function pitchQuizOffer(req:{from?:'pitch';quiz?:boolean;question?:number}|null|undefined):number|null{
 return req?.from==='pitch'&&req.quiz===true?Math.max(0,req.question??0):null;
}
/** The offer's button: "Continue your quiz (question 2 of 5)", or "Take the quiz (question 1 of 5)" before any answer. */
export function quizOfferLabel(question:number,total:number):string{
 return `${question>0?'Continue your quiz':'Take the quiz'} (question ${question+1} of ${total})`;
}
