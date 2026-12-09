/**
 * The coach lesson's words (brief / hint / feedback per format) and the attempt message.
 * Tests-triage (Dec 9): split out of learningPass.ts so the CoachLesson panel's chunk does not wait for the
 * pass-lesson engine chunk (lib/passPuzzle): on a slow network the panel now opens at once and the
 * "call for the ball" waits for the engine as before (learningPassLazy.ts). No engine import here.
 */
import type {AttemptState,LessonFormat} from './learningPassLite';

/** Kid wording scaled 7v7 → 9v9 → 11v11 (AGENTS.md; docs/quiz-design.md). */
export const PASS_COPY:Record<LessonFormat,{brief:string;hint:string;threat:string;clear:string;miss:string;rest:string;success:string}>={
 '7v7':{
  brief:'Draw the pass. Put your finger on the ball and drag it to your teammate.',
  hint:'See a red ring? That defender can steal it. Take two big steps sideways, then draw again.',
  threat:'Red ring: that defender can reach your pass.',
  clear:'Clear line. Let go to pass!',
  miss:'The defender got there first. Move to a new angle and try again.',
  rest:'Nobody was there to get it. Draw the pass right to your teammate.',
  success:'It got through! Moving sideways made a clear line.',
 },
 '9v9':{
  brief:'Draw the pass from the ball to the receiver. A red ring means a defender can reach the line before the ball does.',
  hint:'Check the gap between the defender and your line. Move until the gap is big, then pass with pace so they can’t close it.',
  threat:'Red ring: the defender can step into this lane in time.',
  clear:'The lane is clear of the defender’s reach. Release to pass.',
  miss:'Intercepted. The lane was inside the defender’s reach. Change your angle, then play it again.',
  rest:'That pass ran into empty space. Aim for the receiver’s feet.',
  success:'Through the lane. Your angle kept the ball away from the defender’s reach.',
 },
 '11v11':{
  brief:'Play the pass along a lane the defender can’t close. Red means they reach the line before the ball. Angle and pace both matter.',
  hint:'Make a diagonal: step off the defender’s shoulder so the lane opens, then play it firm to the receiver’s far foot, away from pressure.',
  threat:'Red: the defender closes this lane before the ball arrives.',
  clear:'Lane open: no defender can reach it in time. Release to play it.',
  miss:'Cut out. The defender closed the lane in time. Improve the receiving angle, then pass again.',
  rest:'Nobody arrived, so the pass died in space. Play to the receiver or just ahead of them.',
  success:'Clean pass. Your angle and the pace beat the defender’s recovery.',
 },
};

/** Brief → hint → 3 attempts. The hint unlocks after the first miss (or on request). */
export function attemptMessage(s:AttemptState){const copy=PASS_COPY[s.format],p=s.last?.prediction;
 if(!p)return copy.brief;const end=s.last?.outcome??p.end;if(end==='receive')return copy.success;return end==='intercept'?copy.miss:copy.rest;}
