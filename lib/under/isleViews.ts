/**
 * The island's own camera views, as numbers for the sea. COPIES of lib/town/camViews/core.ts (that chunk is large and stays out of the sea's),
 * pinned to it by tests/under-eye.cjs. The player stands in the middle; m, rad, degrees.
 */
export type EyeView='behind'|'close'|'classic'|'eye';
/** The button's order and the list's names. */
export const VIEWS:readonly EyeView[]=['behind','close','classic','eye'];
export const VIEW_LABEL:Readonly<Record<EyeView,string>>={behind:'Behind you',close:'Close',classic:'Original',eye:'Eye level'};
export const BEHIND={back:6.5,up:3,look:1.5,ahead:2.5,fov:55,fovPortrait:66};
export const PORTRAIT_DROP={behind:1.2,side:.9};
export const EYE={ahead:10,down:1.1,fov:62,fovPortrait:65};
export const TURN={rate:3.2,max:Math.PI/.8};
export const ORBIT={max:Math.PI*.75,back:2.2};
export const CLOSE_K=.5;
/** The island's follow camera: the line it looks down (Original; Close is half the way). */
export const FOLLOW={x:16,y:23,z:33,fov:40};
/** 0 on a wide screen .. 1 on a phone held upright. */
export const portraitK=(aspect:number)=>Math.max(0,Math.min(1,(1.3-aspect)/.5));
/** A finger's way across the screen (px) as a turn. */
export const perPx=(width:number)=>Math.PI/Math.max(320,width);
/** Where the player's saved choice lives. */
export const CAM_VIEW_KEY='fi2-camview-v1';
