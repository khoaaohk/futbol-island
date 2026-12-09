// night-trim (Dec 9 2026, bundle headroom): the light half of learningPass.ts, the part Town needs from its mount (lesson format,
// attempts, the stroke grab test, constants and types). The pass-puzzle engine half (lib/passPuzzle: ~40 KB raw) is in
// learningPass.ts, which Town loads with import() when the coach lesson starts (lib/town/learningPassLazy.ts).
// learningPass.ts re-exports everything here, so its other users and the tests see one module as before.
import {PASSER,type Point} from './learning';
import type {PuzzleSnapshot,PuzzleInput,Kick} from '../passPuzzle';
export type LessonFormat='7v7'|'9v9'|'11v11';
export const LESSON_FORMATS:LessonFormat[]=['7v7','9v9','11v11'];
export const LESSON_ATTEMPTS=3;
/** Slow-motion "Watch again" speed, shared with the pass-puzzle replay. */
export const REPLAY_SPEED=.38;
export const LESSON_FORMAT_KEY='fi2-lesson-format-v1',PATH_FORMAT_KEY='fi2-path-format-v1';
/** The passer faces down the court (-z, toward the receiver) before the pass. */
export const PASSER_FACING=Math.PI;
/** A stroke must begin this close to the ball (metres on the ground). */
export const STROKE_GRAB=2.2;

export type StrokePoint={x:number;z:number;t:number};
export type PathPoint={x:number;y:number;z:number;t:number};
export type LessonPrediction={
 path:PathPoint[];
 end:'receive'|'intercept'|'rest'|'out';
 /** Indices into the defender list whose reach beats the ball somewhere on the path. */
 threats:number[];
 interceptAt?:PathPoint;
 receiveAt?:PathPoint;
 /** Passer wind-up before the ball leaves the foot (windupSeconds). */
 windup:number;
 /** Seconds from the start of the wind-up until the ball settles. */
 duration:number;
};
/** Everything needed to re-run an attempt deterministically (engine replay at REPLAY_SPEED). */
export type AttemptRecord={kick:Kick;prediction:LessonPrediction;receiver:Point;defender:Point;start:PuzzleSnapshot;inputs:PuzzleInput[];outcome?:'receive'|'intercept'|'rest'|'out'};

export function lessonFormat(storage?:{getItem(key:string):string|null}|null):LessonFormat{
 try{const own=storage?.getItem(LESSON_FORMAT_KEY);if(own&&(LESSON_FORMATS as string[]).includes(own))return own as LessonFormat;
  const path=storage?.getItem(PATH_FORMAT_KEY);if(path&&(LESSON_FORMATS as string[]).includes(path))return path as LessonFormat;}catch{}
 return '7v7';
}

export const strokeStartsAtBall=(p:Point,ball:Point=PASSER,radius=STROKE_GRAB)=>Math.hypot(p.x-ball.x,p.z-ball.z)<=radius;

export type AttemptState={format:LessonFormat;used:number;hint:boolean;result:'aiming'|'success'|'miss'|'spent';last?:AttemptRecord};
export const newAttempts=(format:LessonFormat):AttemptState=>({format,used:0,hint:false,result:'aiming'});
export function recordAttempt(state:AttemptState,record:AttemptRecord):AttemptState{
 const used=state.used+1,success=(record.outcome??record.prediction.end)==='receive';
 return {...state,used,last:record,hint:state.hint||!success,result:success?'success':used>=LESSON_ATTEMPTS?'spent':'miss'};
}
export const attemptsLeft=(s:AttemptState)=>Math.max(0,LESSON_ATTEMPTS-s.used);
