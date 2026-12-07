/**
 * Walking start (owner, Dec 7 2026): "when loading the player for the first time, don't have them flying. have them at the same
 * spot, but walking instead." A device's FIRST-EVER session starts on the ground in walk mode at the town-square spawn, the ball
 * at the feet, facing Elena and the Arcade. The jetpack is available from the first second exactly as before (owner ruling: no
 * lock). Returning players keep the jetpack arrival.
 *
 * First-ever = the welcome walkthrough has never been finished or skipped on this device (`fi2-welcome-v1` absent: the same rule
 * that opens the welcome) AND the device has no saved progress (lib/saves/snapshot.ts hasProgress: quizzes, quests, cards, coin
 * runs, fish, toys). Finishing / skipping the welcome, or restoring a save code (it writes `fi2-welcome-v1`), makes the next load
 * a returning one. Storage blocked (private mode that throws) = first-ever: the welcome opens there too.
 * `&walkstart=0` restores today's jetpack start for testing; `&walkstart=1` forces the walking start (any profile).
 * Pure: tests/walk-start.cjs.
 */
export const WELCOME_KEY='fi2-welcome-v1';
/** The town-square spawn (Town.tsx INITIAL_SPAWN) and the facing: toward Elena (89,-39) and the Arcade door (103,-48). */
export const WALK_START={x:103,z:-20} as const;
export const WALK_START_YAW=Math.atan2(-7,-24);
/** `walkstart` query: 0 = off (today's start), 1 = forced on, null = default (first-ever only). */
export function walkStartParam(search:string):0|1|null{
 const m=/[?&]walkstart=([01])(?:&|$)/.exec(search||'');return m?(m[1]==='1'?1:0):null;
}
/** First-ever session on this device: no welcome record and no saved progress. A throwing storage counts as first-ever. */
export function isFirstEverSession(getItem:(k:string)=>string|null,hasProgress:()=>boolean):boolean{
 try{if(getItem(WELCOME_KEY)!==null)return false;}catch{return true;}
 try{return !hasProgress();}catch{return true;}
}
/** Does this load start on the ground? Never for an Arcade / room return (it has its own walking start at the door). */
export function shouldWalkStart(o:{search:string;returning:boolean;firstEver:()=>boolean}):boolean{
 if(o.returning)return false;
 const p=walkStartParam(o.search);if(p!==null)return p===1;
 return o.firstEver();
}
