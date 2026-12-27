/**
 * The mixed quiz on /learn/soccer-quiz-for-kids and its Spanish page (Dec 27 2026): twenty questions from the quiz bank in five rounds.
 * Why: people who search "soccer quiz for kids" want questions with answers now; the page only listed the lesson quizzes, with none to play.
 * Import-free (ids only), so lib/site/hubs.ts can say how many there are; components/site/quiz/KidsQuiz.tsx looks the questions up.
 * [quiz slug, question number from 0]: the same numbers in English and Spanish (tests/kids-quiz.cjs).
 */
export type MixRound={en:string;es:string;from:readonly (readonly [string,number])[]};
const R='soccer-rules-quiz',P='soccer-positions-quiz',W='soccer-terms-quiz',H='world-cup-quiz',F='famous-soccer-players-quiz';
export const MIX_ROUNDS:readonly MixRound[]=[
 {en:'Round 1: rules',es:'Ronda 1: reglas',from:[[R,9],[R,1],[R,2],[R,4],[R,5]]},
 {en:'Round 2: positions',es:'Ronda 2: posiciones',from:[[P,1],[P,2],[P,3],[P,8]]},
 {en:'Round 3: football words',es:'Ronda 3: palabras del fútbol',from:[[W,0],[W,1],[W,3],[W,16]]},
 {en:'Round 4: World Cup and history',es:'Ronda 4: Mundial e historia',from:[[H,0],[H,2],[H,4],[H,8]]},
 {en:'Round 5: famous players',es:'Ronda 5: jugadores famosos',from:[[F,3],[F,6],[F,4]]}];
export const MIX_COUNT=MIX_ROUNDS.reduce((n,r)=>n+r.from.length,0);
