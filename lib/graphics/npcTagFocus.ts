/**
 * One name tag at a time (user, Oct 1 2026): only the townsperson closest to the player shows a tag, the one "Talk to …" would
 * open. Pure and allocation-free so `islandNpcs.update` can call it every frame.
 *
 * Hysteresis like the HUD arbiter (lib/ui/hudStack.ts createFocusArbiter, docs/ui/HUD_STACK.md): the current choice keeps its tag
 * until it leaves the range or stops being eligible, or a challenger is at least NPC_TAG_MARGIN metres closer, so two people
 * standing side by side never flicker between tags as the player walks past.
 */
export const NPC_TAG_MARGIN=1.5;
/** Is the person at (x, y, z) (their feet) behind a train or a pickup, seen from the camera? movingCover.ts, put here by rowSlide.ts's chunk after the first load. */
export const tagCover:{f:((x:number,y:number,z:number,cx:number,cy:number,cz:number)=>boolean)|null}={f:null};
export type TagCandidate={distance:number};
/**
 * The tag focus for this frame. `current` is last frame's choice (or null); `eligible` says whether a candidate may hold a tag
 * at all (drawn, not knocked over…); `range` is the tag's show range (a candidate at or beyond it never shows).
 */
export function pickTagFocus<T extends TagCandidate>(current:T|null,items:readonly T[],eligible:(item:T)=>boolean,range:number,margin=NPC_TAG_MARGIN):T|null{
 let best:T|null=null;
 for(let i=0;i<items.length;i++){const item=items[i];if(item.distance>=range||!eligible(item))continue;if(best===null||item.distance<best.distance)best=item;}
 if(current!==null&&best!==null&&current!==best&&current.distance<range&&eligible(current)&&best.distance>current.distance-margin)return current;
 return best;
}
/**
 * X5 (Dec 15 2026, WEEK-AUDIT-2 #9): a townsperson standing between the camera and the player drew their name tag + speech bubble
 * giant and cut by the screen edges. Island-wide clamp for both: a plate `w` metres wide is shrunk so it never covers more than
 * TAG_SCREEN of the screen's width (a 3.5 m tag: from about 17 m on a portrait phone, so the island's 43 m camera never changes it),
 * and the tag fades out between 3 m and 1.5 m from the camera (islandNpcs.ts: `Math.max(0,Math.min(1,d/1.5-1))`). Pure, per shown plate (one tag + a few bubbles).
 */
export const tagFit=(d:number,c:{fov:number;aspect:number},w:number)=>Math.min(1,1.2/* 2 x TAG_SCREEN .6 */*d*Math.tan(c.fov*.00873)*c.aspect/w)||1;
